import { useFonts } from "expo-font";
import { Stack, usePathname } from "expo-router";
import { View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AuthProvider } from "../src/auth";
import { ScreenerProvider } from "../src/screener";
import { css } from "../src/theme";
import { MorphDock, dockMode, tabFromPath } from "../src/ui";

export default function RootLayout() {
  const [ready] = useFonts({
    "Pretendard-Regular": require("../assets/fonts/Pretendard-Regular.woff2"),
    "Pretendard-Medium": require("../assets/fonts/Pretendard-Medium.woff2"),
    "Pretendard-SemiBold": require("../assets/fonts/Pretendard-SemiBold.woff2"),
    "Pretendard-Bold": require("../assets/fonts/Pretendard-Bold.woff2"),
  });
  if (!ready) return <View style={{ flex: 1, backgroundColor: css["--bg-default"] }} />;
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <ScreenerProvider>
          <AppShell />
        </ScreenerProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}

function AppShell() {
  const path = usePathname();
  const mode = dockMode(path);
  return (
    <View style={{ flex: 1 }}>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: css["--bg-default"] } }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="login" />
        <Stack.Screen name="onboarding" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="stock/[id]" />
        <Stack.Screen name="search" />
      </Stack>
      {mode === "hidden" ? null : <MorphDock mode={mode} tab={tabFromPath(path)} />}
    </View>
  );
}
