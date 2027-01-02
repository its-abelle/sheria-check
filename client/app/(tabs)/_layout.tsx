import { Tabs } from "expo-router";
import { Scale, Info } from "lucide-react-native";
export default function TabsLayout(): React.JSX.Element {
  return (
    <Tabs
      screenOptions={{
        headerTintColor: "#6B3A2A",
        tabBarActiveTintColor: "#6B3A2A",
        tabBarInactiveTintColor: "#562F22",
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Sheria Check",
          tabBarLabel: "Check",
          tabBarIcon: ({ color, size }): React.JSX.Element => (
            <Scale color={color} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="disclaimer"
        options={{
          title: "About & limitations",
          tabBarLabel: "About",
          tabBarIcon: ({ color, size }): React.JSX.Element => (
            <Info color={color} size={size} />
          ),
        }}
      />
    </Tabs>
  );
}
