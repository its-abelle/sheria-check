import { View, Text } from "react-native";
import { Link } from "expo-router";
import { Page } from "../../src/components/Page";
import { SearchBar } from "../../src/components/SearchBar";
import { OffenseCard } from "../../src/components/OffenseCard";
import { RequestState } from "../../src/components/RequestState";
import { useOffenseSearch } from "../../src/hooks/useOffenseSearch";
import { en } from "../../src/i18n/en";
import type { OffenseSummary } from "../../src/types";
export default function HomeScreen(): React.JSX.Element {
  const search = useOffenseSearch();
  const { index } = search;
  const ready = !index.loading && !index.error && index.data !== undefined;
  return (
    <Page>
      <Text
        accessibilityRole="header"
        className="text-3xl font-bold leading-10 text-primary-900"
      >
        {en.heading}
      </Text>
      <Text className="text-lg leading-7 text-gray-700">{en.introduction}</Text>
      <SearchBar
        value={search.query}
        onChangeText={search.setQuery}
        placeholder={en.searchPlaceholder}
      />
      <RequestState
        loading={index.loading}
        error={index.error}
        retry={index.retry}
      />
      {ready && search.total === 0 && (
        <Text className="text-base leading-7 text-primary-900">
          {en.noOffenses}
        </Text>
      )}
      {ready && !search.query.trim() && search.common.length > 0 && (
        <View className="gap-3">
          <Text
            accessibilityRole="header"
            className="text-xl font-semibold text-primary-900"
          >
            {en.commonHeading}
          </Text>
          <View className="flex-row flex-wrap gap-3">
            {search.common.map(
              (offense: OffenseSummary): React.JSX.Element => (
                <Link
                  key={offense.id}
                  href={{ pathname: "/offense/[id]", params: { id: offense.id } }}
                  accessibilityRole="link"
                  className="min-h-12 rounded-lg border border-primary-200 bg-white px-4 py-3 text-base text-primary-700"
                >
                  {offense.name}
                </Link>
              ),
            )}
          </View>
        </View>
      )}
      {ready &&
        search.results.map(
          (offense: OffenseSummary): React.JSX.Element => (
            <OffenseCard key={offense.id} offense={offense} />
          ),
        )}
      {ready &&
        search.total > 0 &&
        search.query.trim() !== "" &&
        search.results.length === 0 && (
          <Text className="text-base leading-7 text-primary-900">
            {en.noResults}
          </Text>
        )}
      <Text className="text-sm leading-6 text-primary-700">{en.coverage}</Text>
    </Page>
  );
}
