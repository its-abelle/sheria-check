import { useState } from "react";
import { useLocalSearchParams } from "expo-router";
import { Text, Pressable } from "react-native";
import { Page } from "../../src/components/Page";
import { RequestState } from "../../src/components/RequestState";
import { SourceLink } from "../../src/components/SourceLink";
import { FineSummary } from "../../src/components/FineSummary";
import { useResource } from "../../src/hooks/useResource";
import { useShare } from "../../src/hooks/useShare";
import { getOffenseById } from "../../src/services/api";
import type { Offense } from "../../src/types";
import { en } from "../../src/i18n/en";
export default function OffenseDetailScreen(): React.JSX.Element {
  const { id = "" } = useLocalSearchParams<{ id: string }>();
  const resource = useResource<Offense>(
    `offense:${id}`,
    (signal: AbortSignal): Promise<Offense> => getOffenseById(id, signal),
  );
  const offense = resource.data;
  const [expanded, setExpanded] = useState(false);
  const { share, message } = useShare();
  return (
    <Page>
      <RequestState {...resource} />
      {offense && (
        <>
          <Text
            accessibilityRole="header"
            className="text-2xl font-bold leading-9 text-primary-900"
          >
            {offense.name}
          </Text>
          <Text className="text-base text-primary-700">{offense.citation}</Text>
          <Text className="text-sm leading-6 text-gray-700">
            {`Checked ${new Date(offense.verified_at).toLocaleDateString("en-KE")} · later changes may apply.`}
          </Text>
          <FineSummary offense={offense} />
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded }}
            onPress={(): void => setExpanded((value: boolean): boolean => !value)}
            className="min-h-12 justify-center"
          >
            <Text className="text-base font-semibold text-primary-600 underline">
              {expanded ? "Hide the offense wording" : "Show the offense wording"}
            </Text>
          </Pressable>
          {expanded && (
            <>
              <Text selectable className="text-base leading-8 text-primary-900">
                {offense.defining_text}
              </Text>
              <SourceLink
                url={offense.source_url}
                label="Read the official offense provision"
              />
            </>
          )}
          <Pressable
            accessibilityRole="button"
            onPress={(): void => {
              void share({
                title: offense.name,
                message: `${offense.name}\n${offense.citation}\n${en.disclaimer}`,
                url: offense.source_url,
              });
            }}
            className="min-h-12 justify-center rounded-lg bg-primary-500 px-5"
          >
            <Text className="text-center font-semibold text-white">
              Share official reference
            </Text>
          </Pressable>
          {message && (
            <Text accessibilityRole="alert" className="text-sm text-primary-800">
              {message}
            </Text>
          )}
        </>
      )}
    </Page>
  );
}
