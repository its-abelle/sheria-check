import { useMemo, useState } from "react";
import { getContentIndex } from "../services/api";
import { commonOffenses, searchOffenses } from "../utils/searchOffenses";
import { useResource, type Resource } from "./useResource";
import type { ContentIndex, OffenseSummary } from "../types";
export interface OffenseSearch {
  query: string;
  setQuery: (value: string) => void;
  results: OffenseSummary[];
  common: OffenseSummary[];
  total: number;
  index: Resource<ContentIndex>;
}
/** The published index is small, so search runs on the device with no further requests. */
export function useOffenseSearch(): OffenseSearch {
  const [query, setQuery] = useState("");
  const index = useResource("index", getContentIndex);
  const offenses = useMemo(
    (): OffenseSummary[] => index.data?.offenses ?? [],
    [index.data],
  );
  const results = useMemo(
    (): OffenseSummary[] => searchOffenses(offenses, query),
    [offenses, query],
  );
  const common = useMemo(
    (): OffenseSummary[] => commonOffenses(offenses),
    [offenses],
  );
  return { query, setQuery, results, common, total: offenses.length, index };
}
