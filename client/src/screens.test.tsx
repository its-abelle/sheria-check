import { describe, it, expect, jest, beforeEach } from "@jest/globals";
import type { PropsWithChildren } from "react";
import {
  render,
  screen,
  fireEvent,
  waitFor,
} from "@testing-library/react-native";
import { getContentIndex } from "./services/api";
import HomeScreen from "../app/(tabs)/index";
import { en } from "./i18n/en";
import type { ContentIndex } from "./types";
jest.mock("./services/api", (): object => ({ getContentIndex: jest.fn() }));
jest.mock("expo-router", (): object => {
  const { Text } = jest.requireActual<typeof import("react-native")>(
    "react-native",
  );
  return {
    Link: ({
      children,
      asChild,
    }: PropsWithChildren<{ asChild?: boolean }>): React.ReactNode =>
      asChild ? children : <Text>{children}</Text>,
  };
});
jest.mock("lucide-react-native", (): object => ({
  Search: (): null => null,
}));
const mock = jest.mocked(getContentIndex);
const index = (offenses: ContentIndex["offenses"]): ContentIndex => ({
  schema: 1,
  content_version: "v",
  content_updated_at: null,
  offenses,
});
const licence = {
  id: "licence",
  name: "Failing to carry driving licence",
  aliases: ["license"],
  category: "test",
  citation: "TEST ONLY Rules, 1",
  instant_fine_kes: 1000,
  common_rank: 0,
};
const jacket = {
  ...licence,
  id: "jacket",
  name: "Failing to wear reflective jacket",
  aliases: [],
  instant_fine_kes: null,
  common_rank: null,
};
beforeEach((): void => {
  mock.mockReset();
});
describe("Home screen", (): void => {
  it("explains that nothing is published yet", async (): Promise<void> => {
    mock.mockResolvedValue(index([]));
    render(<HomeScreen />);
    expect(await screen.findByText(en.noOffenses)).toBeTruthy();
  });
  it("lists common stops and finds an offense by search", async (): Promise<void> => {
    mock.mockResolvedValue(index([licence, jacket]));
    render(<HomeScreen />);
    expect(await screen.findByText(en.commonHeading)).toBeTruthy();
    expect(screen.getByText(licence.name)).toBeTruthy();
    expect(screen.queryByText(jacket.name)).toBeNull();
    fireEvent.changeText(
      screen.getByLabelText("Search traffic offenses"),
      "reflective",
    );
    await waitFor((): void => {
      expect(screen.getByText(`${jacket.name} →`)).toBeTruthy();
    });
  });
  it("says when a search has no match", async (): Promise<void> => {
    mock.mockResolvedValue(index([licence]));
    render(<HomeScreen />);
    await screen.findByText(en.commonHeading);
    fireEvent.changeText(
      screen.getByLabelText("Search traffic offenses"),
      "parking",
    );
    expect(await screen.findByText(en.noResults)).toBeTruthy();
  });
});
