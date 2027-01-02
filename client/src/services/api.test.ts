import {
  describe,
  it,
  expect,
  beforeEach,
  afterEach,
  jest,
} from "@jest/globals";
import {
  getContentIndex,
  getOffenseById,
  getSourceCheck,
  ApiError,
} from "./api";
const originalFetch = global.fetch;
const ok = (body: unknown): Response =>
  ({ ok: true, status: 200, json: async (): Promise<unknown> => body }) as Response;
const index = {
  schema: 1,
  content_version: "abc",
  content_updated_at: null,
  offenses: [],
};
beforeEach((): void => {
  global.fetch = jest.fn<typeof fetch>();
});
afterEach((): void => {
  global.fetch = originalFetch;
});
describe("Static content data layer", (): void => {
  it("reads the index without credentials or a persistent cache", async (): Promise<void> => {
    jest.mocked(global.fetch).mockResolvedValue(ok(index));
    expect(await getContentIndex()).toEqual(index);
    expect(global.fetch).toHaveBeenCalledWith(
      "/content/index.json",
      expect.objectContaining({ cache: "no-store", credentials: "omit" }),
    );
  });
  it("reads an offense detail file by id", async (): Promise<void> => {
    jest.mocked(global.fetch).mockResolvedValue(
      ok({ id: "test-offense", name: "TEST ONLY", penalty_text: "x" }),
    );
    expect((await getOffenseById("test-offense")).id).toBe("test-offense");
    expect(global.fetch).toHaveBeenCalledWith(
      "/content/offenses/test-offense.json",
      expect.any(Object),
    );
  });
  it("never fetches outside the offenses folder for an unsafe id", async (): Promise<void> => {
    await expect(getOffenseById("../admin")).rejects.toThrow(
      "could not be found",
    );
    await expect(getOffenseById("")).rejects.toBeInstanceOf(ApiError);
    expect(global.fetch).not.toHaveBeenCalled();
  });
  it("reports a missing record and an HTML fallback page clearly", async (): Promise<void> => {
    jest
      .mocked(global.fetch)
      .mockResolvedValue({ ok: false, status: 404 } as Response);
    await expect(getOffenseById("gone")).rejects.toThrow("could not be found");
    jest.mocked(global.fetch).mockResolvedValue({
      ok: true,
      status: 200,
      json: async (): Promise<unknown> => {
        throw new SyntaxError("Unexpected token <");
      },
    } as Response);
    await expect(getContentIndex()).rejects.toThrow("unexpected response");
  });
  it("rejects a body that does not match the contract", async (): Promise<void> => {
    jest.mocked(global.fetch).mockResolvedValue(ok({ offenses: "nope" }));
    await expect(getContentIndex()).rejects.toThrow("unexpected response");
  });
  it("gives a connection error when offline", async (): Promise<void> => {
    jest
      .mocked(global.fetch)
      .mockRejectedValue(new TypeError("Failed to fetch"));
    await expect(getContentIndex()).rejects.toThrow(
      "Check your internet connection",
    );
  });
  it("treats a missing source-check file as never checked", async (): Promise<void> => {
    jest
      .mocked(global.fetch)
      .mockResolvedValue({ ok: false, status: 404 } as Response);
    expect(await getSourceCheck()).toEqual({ checked_at: null });
    jest
      .mocked(global.fetch)
      .mockResolvedValue(ok({ checked_at: "2026-12-01T00:00:00Z" }));
    expect((await getSourceCheck()).checked_at).toBe("2026-12-01T00:00:00Z");
  });
});
