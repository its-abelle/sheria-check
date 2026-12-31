import { Link } from "expo-router";
import { Text, Pressable } from "react-native";
import { formatShillings } from "./FineSummary";
import type { OffenseSummary } from "../types";
interface OffenseCardProps {
  offense: OffenseSummary;
}
export function OffenseCard({ offense }: OffenseCardProps): React.JSX.Element {
  return (
    <Link
      href={{ pathname: "/offense/[id]", params: { id: offense.id } }}
      asChild
    >
      <Pressable
        accessibilityRole="link"
        className="min-h-12 gap-1 border-b border-primary-100 py-4 active:bg-primary-50"
      >
        <Text className="text-lg font-semibold text-primary-900">
          {offense.name} →
        </Text>
        <Text className="text-sm text-primary-700">{offense.citation}</Text>
        {offense.instant_fine_kes !== null && (
          <Text className="text-sm font-semibold text-primary-800">
            {`Fine set in law: ${formatShillings(offense.instant_fine_kes)}`}
          </Text>
        )}
      </Pressable>
    </Link>
  );
}
