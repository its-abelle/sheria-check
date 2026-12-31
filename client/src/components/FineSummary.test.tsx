import { describe, it, expect } from "@jest/globals";
import { render, screen } from "@testing-library/react-native";
import { FineSummary } from "./FineSummary";
import type { Offense } from "../types";
const base: Offense = {
  id: "test",
  name: "TEST ONLY offense",
  aliases: [],
  category: "test",
  citation: "TEST ONLY Act, 1",
  act: "TEST ONLY Act",
  section: "1",
  law_version: "2024",
  defining_provision_id: "d",
  penalty_provision_id: "p",
  defining_text: "TEST ONLY definition",
  penalty_text: "TEST ONLY liable to a fine not exceeding ten thousand shillings",
  source_url: "https://new.kenyalaw.org/a",
  penalty_source_url: "https://new.kenyalaw.org/p",
  penalty_act: "TEST ONLY Act",
  penalty_section: "2",
  penalty_source_version: "2024",
  source_version: "2024",
  verified_at: "2024-01-01T00:00:00.000Z",
  updated_at: "2024-01-01T00:00:00.000Z",
  instant_fine_kes: null,
  instant_fine_provision_id: null,
  instant_fine_text: null,
  instant_fine_source_url: null,
  instant_fine_act: null,
  instant_fine_section: null,
  instant_fine_source_version: null,
};
describe("Penalty summary", (): void => {
  it("shows a reviewed instant fine with its schedule source", (): void => {
    render(
      <FineSummary
        offense={{
          ...base,
          instant_fine_kes: 1000,
          instant_fine_provision_id: "f",
          instant_fine_text: "TEST ONLY schedule entry",
          instant_fine_source_url: "https://new.kenyalaw.org/f",
          instant_fine_act: "TEST ONLY Rules",
          instant_fine_section: "7",
        }}
      />,
    );
    expect(screen.getByText("Fine set in law")).toBeTruthy();
    expect(screen.getByText("KSh 1,000")).toBeTruthy();
    expect(screen.getByText("TEST ONLY Rules, 7")).toBeTruthy();
  });
  it("shows only the penalty wording, never an amount, when no instant fine is set", (): void => {
    render(<FineSummary offense={base} />);
    expect(screen.getByText(base.penalty_text)).toBeTruthy();
    expect(screen.queryByText(/KSh/)).toBeNull();
  });
});
