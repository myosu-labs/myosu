import { router } from "expo-router";
import { useEffect, useState } from "react";
import { View } from "react-native";
import { ApiError, saveOnboarding, ThemeCard, themes } from "../src/api";
import { useAuth } from "../src/auth";
import { css, px } from "../src/theme";
import { BrandHeader, Button, Chip, ErrorText, Field, Loading, Phone, T } from "../src/ui";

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
    <Phone header={<BrandHeader trailing={<View style={{ width: px("--icon-btn-size") }} />} />}>
      <View style={{ paddingHorizontal: px("--phone-body-pad-x") }}>
        <T size={px("--section-title-size")} weight={700} style={{ marginBottom: px("--space-2") }}>
          관심 테마
        </T>
        <T size={px("--font-size-body-md")} weight={500} color={css["--text-secondary"]} style={{ marginBottom: px("--space-5") }}>
          고른 테마는 프로필에 남습니다. 투자 성향의 보기는 아직 정해지지 않았습니다.
        </T>
        <Field label="투자 성향 (선택)" value={style} onChangeText={setStyle} placeholder="예: 새로 배움" />
        {items.length === 0 && !error ? <Loading /> : null}
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: px("--chip-gap"), marginBottom: px("--space-6") }}>
          {items.map((item) => (
            <Chip key={item.id} label={item.name} selected={picked.includes(item.id)} onPress={() => toggle(item.id)} />
          ))}
        </View>
        <ErrorText message={error} />
        <Button label={pending ? "저장 중" : "시작하기"} onPress={() => void save()} disabled={pending} />
      </View>
    </Phone>
  );
}
