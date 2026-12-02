import { Redirect } from "expo-router";
import { ActivityIndicator, View } from "react-native";
import { useAuth } from "../src/auth";
import { colors } from "../src/ui";

export default function Index() {
  const { ready, token } = useAuth();
  if (!ready) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator color={colors.teal} />
      </View>
    );
  }
  return <Redirect href={token ? "/home" : "/login"} />;
}
