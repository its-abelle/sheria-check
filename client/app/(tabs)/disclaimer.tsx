import { Text } from "react-native";
import { Page } from "../../src/components/Page";
import { useResource } from "../../src/hooks/useResource";
import { getSourceCheck } from "../../src/services/api";
import { en } from "../../src/i18n/en";
export default function DisclaimerScreen(): React.JSX.Element {
  const check = useResource("source-check", getSourceCheck);
  const checkedAt = check.data?.checked_at;
  return (
    <Page>
      <Text
        accessibilityRole="header"
        className="text-2xl font-bold text-primary-900"
      >
        About Sheria Check
      </Text>
      <Text className="text-base leading-8 text-primary-900">
        {en.disclaimer}
      </Text>
      <Text
        accessibilityRole="header"
        className="text-xl font-semibold text-primary-900"
      >
        Sources and limits
      </Text>
      <Text className="text-base leading-8 text-gray-700">
        Sheria Check covers selected Kenyan traffic offenses. Each one is
        checked against the official source by a lawyer before it is
        published. Coverage is selective, and source versions and check dates
        do not guarantee that no later amendments or court decisions exist.
        Always check the official text.
      </Text>
      {checkedAt && (
        <Text className="text-base leading-8 text-gray-700">
          {`Sources last checked: ${new Date(checkedAt).toLocaleDateString("en-KE")}.`}
        </Text>
      )}
      <Text
        accessibilityRole="header"
        className="text-xl font-semibold text-primary-900"
      >
        Penalties
      </Text>
      <Text className="text-base leading-8 text-gray-700">
        {en.penaltyNotice}
      </Text>
      <Text
        accessibilityRole="header"
        className="text-xl font-semibold text-primary-900"
      >
        Privacy
      </Text>
      <Text className="text-base leading-8 text-gray-700">
        No account is required. Search happens on your phone, so what you type
        is not sent to us. The hosting service processes network connections
        to serve the app. Internet access is required.
      </Text>
      <Text
        accessibilityRole="header"
        className="text-xl font-semibold text-primary-900"
      >
        Language
      </Text>
      <Text className="text-base leading-8 text-gray-700">
        English is currently supported. Future translations will be reviewed and
        clearly separated from original legal texts.
      </Text>
    </Page>
  );
}
