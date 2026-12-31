-- Reviewed instant-fine amounts from the Traffic (Minor Offences) Rules schedule.
-- An amount is only valid with the schedule provision it comes from.
ALTER TABLE offenses ADD COLUMN instant_fine_kes INTEGER CHECK (instant_fine_kes > 0);
ALTER TABLE offenses ADD COLUMN instant_fine_provision_id TEXT REFERENCES legal_provisions(id);
ALTER TABLE offenses ADD CONSTRAINT offenses_instant_fine_pair
  CHECK ((instant_fine_kes IS NULL) = (instant_fine_provision_id IS NULL));

CREATE OR REPLACE VIEW public_offenses AS
SELECT o.id, o.name, o.aliases, o.category, d.text AS description,
  i.title AS act, d.number AS section, i.title || ', ' || d.number AS citation,
  i.version AS law_version, o.defining_provision_id, o.penalty_provision_id,
  d.text AS defining_text, p.text AS penalty_text, d.source_url,
  p.source_url AS penalty_source_url, pi.title AS penalty_act, p.number AS penalty_section,
  pi.version AS penalty_source_version, o.verified_at, o.updated_at,
  i.version AS source_version,
  o.instant_fine_kes, o.instant_fine_provision_id,
  f.text AS instant_fine_text, f.source_url AS instant_fine_source_url,
  fi.title AS instant_fine_act, f.number AS instant_fine_section,
  fi.version AS instant_fine_source_version
FROM offenses o
JOIN legal_provisions d ON d.id = o.defining_provision_id
JOIN legal_provisions p ON p.id = o.penalty_provision_id
JOIN legal_instruments i ON i.id = d.instrument_id
JOIN legal_instruments pi ON pi.id = p.instrument_id
LEFT JOIN legal_provisions f ON f.id = o.instant_fine_provision_id
LEFT JOIN legal_instruments fi ON fi.id = f.instrument_id
WHERE o.publication_status = 'published' AND o.verified_at IS NOT NULL
  AND d.publication_status = 'published' AND p.publication_status = 'published'
  AND i.publication_status = 'published' AND pi.publication_status = 'published'
  AND (o.instant_fine_provision_id IS NULL
    OR (f.publication_status = 'published' AND fi.publication_status = 'published'));
