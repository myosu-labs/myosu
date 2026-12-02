import { Tabs } from "expo-router";
import { colors } from "../../src/ui";

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.teal,
        tabBarInactiveTintColor: colors.muted,
        tabBarIcon: () => null,
        tabBarStyle: {
          backgroundColor: colors.island,
          borderTopWidth: 0,
          marginHorizontal: 24,
          marginBottom: 16,
          borderRadius: 20,
          height: 64,
          paddingBottom: 8,
          position: "absolute",
        },
      }}
    >
      <Tabs.Screen name="home" options={{ title: "홈" }} />
      <Tabs.Screen name="explore" options={{ title: "탐색" }} />
    </Tabs>
  );
}
