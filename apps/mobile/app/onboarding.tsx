import { router } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { ApiError, saveOnboarding, ThemeCard, themes } from "../src/api";
import { useAuth } from "../src/auth";
import { Button, ErrorText, Field, Muted, Screen, colors } from "../src/ui";

export default function OnboardingScreen() {
  const { token } = useAuth();
  const [items, setItems] = useState<ThemeCard[]>([]);
  const [picked, setPicked] = useState<string[]>([]);
  const [style, setStyle] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (!token) return;
    themes(token)
      .then(setItems)
      .catch((caught: unknown) => setError(caught instanceof ApiError ? caught.message : "테마를 불러오지 못했습니다."));
  }, [token]);

  function toggle(id: string) {
    setPicked((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  }

  async function save() {
    if (!token) return;
    setPending(true);
    setError(null);
    try {
      await saveOnboarding(token, style.trim(), picked);
      router.replace("/home");
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "저장하지 못했습니다.");
    } finally {
      setPending(false);
    }
  }

  return (
    <Screen>
      <Muted>관심 테마를 고르면 홈이 그쪽으로 기울어집니다. 투자 성향 보기는 아직 정해지지 않았습니다.</Muted>
      <Field label="투자 성향 (선택)" value={style} onChangeText={setStyle} />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {items.length === 0 ? <ActivityIndicator color={colors.teal} /> : null}
        {items.map((item) => {
          const on = picked.includes(item.id);
          return (
            <Pressable
              key={item.id}
              onPress={() => toggle(item.id)}
              style={{
                paddingHorizontal: 14,
                paddingVertical: 10,
                borderRadius: 999,
                backgroundColor: on ? colors.tealSoft : colors.surface,
              }}
            >
              <Text style={{ color: on ? colors.teal : colors.text }}>{item.name}</Text>
            </Pressable>
          );
        })}
      </View>
      <ErrorText message={error} />
      <Button label={pending ? "저장 중" : "시작하기"} onPress={() => void save()} disabled={pending} />
    </Screen>
  );
}
