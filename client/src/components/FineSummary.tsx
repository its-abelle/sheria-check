import { Text, View } from "react-native";
import { SourceLink } from "./SourceLink";
import { en } from "../i18n/en";
import type { Offense } from "../types";
interface FineSummaryProps {
  offense: Offense;
}
export function formatShillings(amount: number): string {
  return `KSh ${amount.toLocaleString("en-KE")}`;
}
/** Shows a reviewed schedule amount, or otherwise only the penalty wording: never a derived number. */
export function FineSummary({ offense }: FineSummaryProps): React.JSX.Element {
  if (offense.instant_fine_kes !== null && offense.instant_fine_source_url)
    return (
      <View className="gap-2 rounded-xl border border-primary-200 bg-white p-4">
        <Text
          accessibilityRole="header"
          className="text-lg font-semibold text-primary-900"
        >
          {en.fineHeading}
        </Text>
        <Text className="text-3xl font-bold text-primary-900">
          {formatShillings(offense.instant_fine_kes)}
        </Text>
        <Text className="text-sm text-primary-700">
          {`${offense.instant_fine_act}, ${offense.instant_fine_section}`}
        </Text>
        <Text className="text-sm leading-6 text-gray-700">
          {en.instantFineNotice}
        </Text>
        <SourceLink
          url={offense.instant_fine_source_url}
          label="Read the official schedule"
        />
      </View>
    );
  return (
    <View className="gap-2 rounded-xl border border-primary-200 bg-white p-4">
      <Text
        accessibilityRole="header"
        className="text-lg font-semibold text-primary-900"
      >
        {en.penalties}
      </Text>
      <Text className="text-sm text-primary-700">
        {`${offense.penalty_act}, ${offense.penalty_section}`}
      </Text>
      <Text selectable className="text-base leading-8 text-primary-900">
        {offense.penalty_text}
      </Text>
      <Text className="text-sm leading-6 text-gray-700">
        {en.penaltyNotice}
      </Text>
      <SourceLink
        url={offense.penalty_source_url}
        label="Read the official penalty provision"
      />
    </View>
  );
}
