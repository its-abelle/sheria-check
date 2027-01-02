/** Full published offense record, as exported to content/offenses/<id>.json. */
export interface Offense {
  id: string;
  name: string;
  aliases: string[];
  category: string;
  citation: string;
  act: string;
  section: string;
  law_version: string;
  defining_provision_id: string;
  penalty_provision_id: string;
  defining_text: string;
  penalty_text: string;
  source_url: string;
  penalty_source_url: string;
  penalty_act: string;
  penalty_section: string;
  penalty_source_version: string;
  source_version: string;
  verified_at: string;
  updated_at: string;
  instant_fine_kes: number | null;
  instant_fine_provision_id: string | null;
  instant_fine_text: string | null;
  instant_fine_source_url: string | null;
  instant_fine_act: string | null;
  instant_fine_section: string | null;
  instant_fine_source_version: string | null;
}
/** Search/list entry from content/index.json. */
export interface OffenseSummary {
  id: string;
  name: string;
  aliases: string[];
  category: string;
  citation: string;
  instant_fine_kes: number | null;
  common_rank: number | null;
}
export interface ContentIndex {
  schema: 1;
  content_version: string;
  content_updated_at: string | null;
  offenses: OffenseSummary[];
}
export interface SourceCheck {
  checked_at: string | null;
}
