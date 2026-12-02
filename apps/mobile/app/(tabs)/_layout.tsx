import { Tabs, usePathname } from "expo-router";
import { useMemo } from "react";
import { Animated, Easing, View } from "react-native";
import { css } from "../../src/theme";
import { TabDock, tabFromPath, usePrefersReducedMotion } from "../../src/ui";

export default function TabLayout() {
  const reduced = usePrefersReducedMotion();
  const current = tabFromPath(usePathname());
  const screenOptions = useMemo(
    () => ({
      headerShown: false,
      tabBarStyle: { display: "none" as const },
      sceneStyle: { backgroundColor: css["--bg-default"] },
      animation: reduced ? ("none" as const) : ("shift" as const),
      transitionSpec: {
        animation: "timing" as const,
        config: {
          duration: 240,
          easing: Easing.out(Easing.cubic),
        },
      },
      sceneStyleInterpolator: ({ current: scene }: { current: { progress: Animated.Value } }) => ({
        sceneStyle: {
          opacity: scene.progress.interpolate({
            inputRange: [-1, 0, 1],
            outputRange: [0, 1, 0],
          }),
          transform: [
            {
              translateX: scene.progress.interpolate({
                inputRange: [-1, 0, 1],
                outputRange: reduced ? [0, 0, 0] : [-16, 0, 16],
              }),
            },
          ],
        },
      }),
    }),
    [reduced],
  );

  return (
    <View style={{ flex: 1, backgroundColor: css["--bg-default"] }}>
      <Tabs screenOptions={screenOptions} tabBar={() => null}>
        <Tabs.Screen name="home" options={{ title: "홈" }} />
        <Tabs.Screen name="explore" options={{ title: "탐색" }} />
        <Tabs.Screen name="chat" options={{ title: "묘수" }} />
        <Tabs.Screen name="hypothesis" options={{ title: "내 가설" }} />
      </Tabs>
      <TabDock current={current} />
    </View>
  );
}
