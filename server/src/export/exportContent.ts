import { createHash } from "node:crypto";
import { copyFile, mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { query, initDb, closeDb } from "../db/index.js";
import type { OffenseRow } from "../models/offense.js";
import { officialUrl } from "../utils/contentSchema.js";

/** Shared static-content contract; mirrored by client/src/types. */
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
export interface ContentSnapshot {
  index: ContentIndex;
  details: OffenseRow[];
}
const SAFE_ID = /^[a-z0-9][a-z0-9._-]*$/;

function toIso(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  return value instanceof Date ? value.toISOString() : String(value);
}
function normalise(row: OffenseRow): OffenseRow {
  return {
    ...row,
    verified_at: toIso(row.verified_at) ?? "",
    updated_at: toIso(row.updated_at) ?? "",
  };
}
/** Reads only the public view, so drafts and withdrawn records never leave the private core. */
export async function buildSnapshot(
  commonIds: string[],
): Promise<ContentSnapshot> {
  const { rows } = await query<OffenseRow>(
    "SELECT * FROM public_offenses ORDER BY name, id",
  );
  const details = rows.map(normalise);
  const status = await query<{ last_updated: Date | null }>(
    "SELECT last_updated FROM status WHERE id = 1",
  );
  const offenses = details.map(
    (row: OffenseRow): OffenseSummary => {
      const rank = commonIds.indexOf(row.id);
      return {
        id: row.id,
        name: row.name,
        aliases: row.aliases,
        category: row.category,
        citation: row.citation,
        instant_fine_kes: row.instant_fine_kes,
        common_rank: rank === -1 ? null : rank,
      };
    },
  );
  const content_version = createHash("sha256")
    .update(JSON.stringify(details))
    .digest("hex")
    .slice(0, 16);
  return {
    index: {
      schema: 1,
      content_version,
      content_updated_at: toIso(status.rows[0]?.last_updated ?? null),
      offenses,
    },
    details,
  };
}
function assertPublishable(row: OffenseRow): void {
  const urls = [row.source_url, row.penalty_source_url];
  if (row.instant_fine_kes !== null) {
    if (!row.instant_fine_source_url || !row.instant_fine_provision_id)
      throw new Error(`Offense ${row.id} has an amount without its schedule source`);
    urls.push(row.instant_fine_source_url);
  }
  if (!SAFE_ID.test(row.id)) throw new Error(`Offense ${row.id} has an unsafe ID`);
  if (!row.verified_at) throw new Error(`Offense ${row.id} is not verified`);
  for (const url of urls)
    if (!officialUrl.safeParse(url).success)
      throw new Error(`Offense ${row.id} cites a source that is not an official HTTPS URL`);
}
function json(value: unknown): string {
  return `${JSON.stringify(value, null, 2)}\n`;
}
/** Validates everything first, then replaces the output directory as a whole. */
export async function writeSnapshot(
  snapshot: ContentSnapshot,
  outDir: string,
): Promise<void> {
  snapshot.details.forEach(assertPublishable);
  const staging = `${outDir}.tmp`;
  await rm(staging, { recursive: true, force: true });
  await mkdir(join(staging, "offenses"), { recursive: true });
  await writeFile(join(staging, "index.json"), json(snapshot.index));
  for (const row of snapshot.details)
    await writeFile(join(staging, "offenses", `${row.id}.json`), json(row));
  try {
    await copyFile(join(outDir, "source-check.json"), join(staging, "source-check.json"));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
  await rm(outDir, { recursive: true, force: true });
  await rename(staging, outDir);
}
async function main(): Promise<void> {
  const outDir = process.argv[2];
  if (!outDir) throw new Error("Usage: export:content -- <output directory>");
  const common = JSON.parse(
    await readFile(new URL("../../data/common-offenses.json", import.meta.url), "utf8"),
  ) as { ids: string[] };
  await initDb();
  try {
    const snapshot = await buildSnapshot(common.ids);
    await writeSnapshot(snapshot, resolve(outDir));
    console.log(
      `Exported ${snapshot.details.length} published offenses (version ${snapshot.index.content_version}).`,
    );
  } finally {
    await closeDb();
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  main().catch((error: unknown): void => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
