import type { OffenseSummary } from "../types";

function normalise(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}
function rank(offense: OffenseSummary, query: string): number {
  const name = normalise(offense.name);
  if (name.startsWith(query)) return 0;
  if (name.includes(query)) return 1;
  if (offense.aliases.some((alias: string): boolean => normalise(alias).includes(query)))
    return 2;
  return 3;
}
/** Every query word must appear in the name, an alias or the citation. */
export function searchOffenses(
  offenses: OffenseSummary[],
  query: string,
): OffenseSummary[] {
  const q = normalise(query);
  if (!q) return [];
  const words = q.split(" ");
  return offenses
    .filter((offense: OffenseSummary): boolean => {
      const haystack = normalise(
        [offense.name, ...offense.aliases, offense.citation].join(" "),
      );
      return words.every((word: string): boolean => haystack.includes(word));
    })
    .map((offense: OffenseSummary): { offense: OffenseSummary; score: number } => ({
      offense,
      score: rank(offense, q),
    }))
    .sort(
      (a, b): number =>
        a.score - b.score || a.offense.name.localeCompare(b.offense.name),
    )
    .map(({ offense }): OffenseSummary => offense);
}
export function commonOffenses(offenses: OffenseSummary[]): OffenseSummary[] {
  return offenses
    .filter((offense: OffenseSummary): boolean => offense.common_rank !== null)
    .sort((a, b): number => (a.common_rank ?? 0) - (b.common_rank ?? 0));
}
