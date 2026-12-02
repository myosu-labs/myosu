import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import { View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AuthProvider } from "../src/auth";
import { css } from "../src/theme";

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
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: css["--bg-default"] } }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="login" />
          <Stack.Screen name="onboarding" />
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="stock/[id]" />
          <Stack.Screen name="search" />
        </Stack>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
