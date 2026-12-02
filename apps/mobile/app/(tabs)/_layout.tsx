import { Tabs } from "expo-router";

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: { display: "none" },
      }}
    >
      <Tabs.Screen name="home" options={{ title: "홈" }} />
      <Tabs.Screen name="explore" options={{ title: "탐색" }} />
      <Tabs.Screen name="chat" options={{ title: "묘수" }} />
      <Tabs.Screen name="hypothesis" options={{ title: "내 가설" }} />
    </Tabs>
  );
}
