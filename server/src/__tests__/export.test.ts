import { describe, it, expect } from "vitest";
import { mkdtemp, readFile, writeFile, mkdir, readdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import request from "supertest";
import app from "../app.js";
import { buildSnapshot, writeSnapshot } from "../export/exportContent.js";
const API = "/api/v1";
const agent = request(app);
const token = "Bearer test_admin";
const verified_at = "2024-01-01T00:00:00.000Z";
const url = "https://new.kenyalaw.org/akn/ke/act/test-only/eng@2024-01-01";
// Synthetic fixtures never represent real Kenyan law.
const instrument = {
  id: "export-law",
  title: "TEST ONLY rules",
  source_url: url,
  version: "2024-01-01",
  retrieved_at: verified_at,
  verified_at,
  rights_basis: "Synthetic test fixture",
};
const provision = (id: string, number: string): object => ({
  id,
  instrument_id: instrument.id,
  number,
  position: Number(number),
  heading: `TEST ONLY ${id}`,
  text: `TEST ONLY ${id} wording, not Kenyan law.`,
  topics: [],
  source_url: url,
  verified_at,
});
const published = {
  id: "export-published",
  name: "TEST ONLY published offense",
  aliases: ["insurance"],
  category: "license-documents",
  defining_provision_id: "export-def",
  penalty_provision_id: "export-pen",
  instant_fine_kes: 1000,
  instant_fine_provision_id: "export-fine",
  verified_at,
};
const draft = { ...published, id: "export-draft", name: "TEST ONLY draft" };
async function publish(kind: string, id: string): Promise<void> {
  const response = await agent
    .post(`${API}/admin/content/${kind}/${id}/publish`)
    .set("Authorization", token)
    .send({});
  expect(response.status).toBe(200);
}
async function tempDir(): Promise<string> {
  return join(await mkdtemp(join(tmpdir(), "sheria-export-")), "content");
}
describe("Static content export", (): void => {
  it("writes an empty but valid index when nothing is published", async (): Promise<void> => {
    const out = await tempDir();
    const snapshot = await buildSnapshot([]);
    await writeSnapshot(snapshot, out);
    const index = JSON.parse(await readFile(join(out, "index.json"), "utf8"));
    expect(index.schema).toBe(1);
    expect(index.offenses).toEqual([]);
  });
  it("exports only published offenses with their fine and common rank", async (): Promise<void> => {
    const imported = await agent
      .post(`${API}/admin/content/import`)
      .set("Authorization", token)
      .send({
        instruments: [instrument],
        provisions: [
          provision("export-def", "1"),
          provision("export-pen", "2"),
          provision("export-fine", "3"),
        ],
        offenses: [published, draft],
      });
    expect(imported.status).toBe(201);
    await publish("instruments", instrument.id);
    for (const id of ["export-def", "export-pen", "export-fine"])
      await publish("provisions", id);
    await publish("offenses", published.id);
    const snapshot = await buildSnapshot([published.id, "missing"]);
    expect(snapshot.index.offenses).toHaveLength(1);
    expect(snapshot.index.offenses[0]).toEqual({
      id: published.id,
      name: published.name,
      aliases: ["insurance"],
      category: "license-documents",
      citation: "TEST ONLY rules, 1",
      instant_fine_kes: 1000,
      common_rank: 0,
    });
    expect(snapshot.details).toHaveLength(1);
    expect(snapshot.details[0].instant_fine_section).toBe("3");
    const out = await tempDir();
    await writeSnapshot(snapshot, out);
    expect(await readdir(join(out, "offenses"))).toEqual([
      `${published.id}.json`,
    ]);
    const detail = JSON.parse(
      await readFile(join(out, "offenses", `${published.id}.json`), "utf8"),
    );
    expect(detail.instant_fine_kes).toBe(1000);
  });
  it("is deterministic", async (): Promise<void> => {
    const first = await buildSnapshot([published.id]);
    const second = await buildSnapshot([published.id]);
    expect(first.index.content_version).toMatch(/^[0-9a-f]{16}$/);
    expect(second.index.content_version).toBe(first.index.content_version);
  });
  it("refuses to write when a source URL is not official", async (): Promise<void> => {
    const out = await tempDir();
    const snapshot = await buildSnapshot([]);
    await writeSnapshot(snapshot, out);
    const valid = await buildSnapshot([published.id]);
    const bad = {
      ...valid,
      details: [{ ...valid.details[0], source_url: "https://example.com/x" }],
    };
    const before = await readFile(join(out, "index.json"), "utf8");
    await expect(writeSnapshot(bad, out)).rejects.toThrow(/official/i);
    expect(await readFile(join(out, "index.json"), "utf8")).toBe(before);
  });
  it("preserves source-check.json", async (): Promise<void> => {
    const out = await tempDir();
    await mkdir(out, { recursive: true });
    await writeFile(
      join(out, "source-check.json"),
      '{"checked_at":"2026-12-01T00:00:00Z"}\n',
    );
    await writeSnapshot(await buildSnapshot([]), out);
    expect(
      JSON.parse(await readFile(join(out, "source-check.json"), "utf8"))
        .checked_at,
    ).toBe("2026-12-01T00:00:00Z");
  });
});
