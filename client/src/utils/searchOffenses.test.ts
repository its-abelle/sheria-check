import { describe, it, expect } from "@jest/globals";
import { searchOffenses, commonOffenses } from "./searchOffenses";
import type { OffenseSummary } from "../types";
const offense = (
  id: string,
  name: string,
  aliases: string[] = [],
  common_rank: number | null = null,
): OffenseSummary => ({
  id,
  name,
  aliases,
  category: "test",
  citation: "TEST ONLY Rules, 1",
  instant_fine_kes: null,
  common_rank,
});
const all = [
  offense("jacket", "Failing to wear reflective jacket"),
  offense("cover", "Driving an uninsured vehicle", ["insurance", "no cover"]),
  offense("licence", "Failing to carry driving licence", ["license"], 1),
  offense("insurance-sticker", "Insurance sticker not displayed", [], 0),
];
const ids = (results: OffenseSummary[]): string[] =>
  results.map((item: OffenseSummary): string => item.id);
describe("On-device offense search", (): void => {
  it("ignores case and surrounding spaces and matches aliases", (): void => {
    expect(ids(searchOffenses(all, "  INSURANCE"))).toContain("cover");
  });
  it("matches a partial word", (): void => {
    expect(ids(searchOffenses(all, "reflect"))).toEqual(["jacket"]);
  });
  it("requires every word of a multi-word query", (): void => {
    expect(ids(searchOffenses(all, "carry licence"))).toEqual(["licence"]);
    expect(searchOffenses(all, "carry jacket")).toEqual([]);
  });
  it("ranks a name prefix above an alias match", (): void => {
    expect(ids(searchOffenses(all, "insurance"))).toEqual([
      "insurance-sticker",
      "cover",
    ]);
  });
  it("ignores punctuation", (): void => {
    expect(ids(searchOffenses(all, "licence!"))).toEqual(["licence"]);
  });
  it("returns nothing for an empty query", (): void => {
    expect(searchOffenses(all, "   ")).toEqual([]);
  });
  it("lists common offenses by rank and drops unranked ones", (): void => {
    expect(ids(commonOffenses(all))).toEqual(["insurance-sticker", "licence"]);
  });
});
