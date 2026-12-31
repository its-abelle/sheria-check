import { describe, it, expect, jest, beforeEach } from "@jest/globals";
import { renderHook, waitFor, act } from "@testing-library/react-native";
import { getContentIndex } from "../services/api";
import { useOffenseSearch } from "./useOffenseSearch";
import type { ContentIndex } from "../types";
jest.mock("../services/api", (): object => ({ getContentIndex: jest.fn() }));
const mock = jest.mocked(getContentIndex);
const index: ContentIndex = {
  schema: 1,
  content_version: "v",
  content_updated_at: null,
  offenses: [
    {
      id: "licence",
      name: "Failing to carry driving licence",
      aliases: [],
      category: "test",
      citation: "TEST ONLY",
      instant_fine_kes: null,
      common_rank: 0,
    },
  ],
};
beforeEach((): void => {
  mock.mockReset();
});
describe("Offense search hook", (): void => {
  it("loads the index once and filters as the user types", async (): Promise<void> => {
    mock.mockResolvedValue(index);
    const { result } = renderHook(() => useOffenseSearch());
    await waitFor((): void => {
      expect(result.current.total).toBe(1);
    });
    expect(result.current.common).toHaveLength(1);
    expect(result.current.results).toEqual([]);
    act((): void => result.current.setQuery("licence"));
    expect(result.current.results).toHaveLength(1);
    expect(mock).toHaveBeenCalledTimes(1);
  });
  it("reports a load error and recovers on retry", async (): Promise<void> => {
    mock
      .mockRejectedValueOnce(new Error("Unable to connect."))
      .mockResolvedValue(index);
    const { result } = renderHook(() => useOffenseSearch());
    await waitFor((): void => {
      expect(result.current.index.error).toBe("Unable to connect.");
    });
    act((): void => result.current.index.retry());
    await waitFor((): void => {
      expect(result.current.total).toBe(1);
    });
  });
});
