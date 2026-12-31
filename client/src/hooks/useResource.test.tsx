import { describe, it, expect, jest } from "@jest/globals";
import { renderHook, waitFor, act } from "@testing-library/react-native";
import { useResource } from "./useResource";
describe("Resource lifecycle", (): void => {
  it("retries a failure and displays the successful result", async (): Promise<void> => {
    const load = jest
      .fn<(signal: AbortSignal) => Promise<string[]>>()
      .mockRejectedValueOnce(new Error("Unable to connect."))
      .mockResolvedValue(["source"]);
    const { result } = renderHook(() => useResource("index", load));
    await waitFor((): void => {
      expect(result.current.error).toBe("Unable to connect.");
    });
    act((): void => result.current.retry());
    await waitFor((): void => {
      expect(result.current.data).toEqual(["source"]);
    });
  });
  it("aborts an old key and never presents its result as the new record", async (): Promise<void> => {
    let resolveOld: ((value: string) => void) | undefined;
    const signals: AbortSignal[] = [];
    const load = (key: string) =>
      (signal: AbortSignal): Promise<string> => {
        signals.push(signal);
        return key === "old"
          ? new Promise((resolve): void => {
              resolveOld = resolve;
            })
          : Promise.resolve("new");
      };
    const { result, rerender, unmount } = renderHook(
      (key: string) => useResource(key, load(key)),
      { initialProps: "old" },
    );
    rerender("new");
    await waitFor((): void => {
      expect(result.current.data).toBe("new");
    });
    expect(signals[0].aborted).toBe(true);
    await act(async (): Promise<void> => {
      resolveOld?.("old");
    });
    expect(result.current.data).toBe("new");
    unmount();
    expect(signals[signals.length - 1].aborted).toBe(true);
  });
  it("stays idle without a key", (): void => {
    const load = jest.fn<(signal: AbortSignal) => Promise<string>>();
    const { result } = renderHook(() => useResource(null, load));
    expect(result.current.loading).toBe(false);
    expect(load).not.toHaveBeenCalled();
  });
});
