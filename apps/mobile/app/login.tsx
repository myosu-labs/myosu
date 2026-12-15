import { router } from "expo-router";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { ApiError, login, me, signup } from "../src/api";
import { useAuth } from "../src/auth";
import { css, px } from "../src/theme";
import { BrandHeader, Button, ErrorText, Field, Phone, T } from "../src/ui";

export default function LoginScreen() {
  const { signIn } = useAuth();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function submit() {
    setPending(true);
    setError(null);
    try {
      const session = mode === "signup" ? await signup(email.trim(), password, displayName.trim()) : await login(email.trim(), password);
      signIn(session);
      const profile = await me(session.accessToken);
      router.replace(profile.onboarded ? "/home" : "/onboarding");
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "로그인하지 못했습니다.");
    } finally {
      setPending(false);
    }
  }

  return (
    <Phone header={<BrandHeader trailing={<View style={{ width: px("--icon-btn-size") }} />} />}>
      <View style={{ paddingHorizontal: px("--phone-body-pad-x") }}>
        <T size={px("--font-size-display-sm")} weight={700} style={{ marginBottom: px("--space-2") }}>
          {mode === "signup" ? "시작하기" : "다시 만나서 반가워요"}
        </T>
        <T size={px("--font-size-body-md")} weight={500} color={css["--text-secondary"]} style={{ marginBottom: px("--space-6") }}>
          돈이 어디로 이동하는지 봅니다.
        </T>
        {mode === "signup" ? <Field label="이름" value={displayName} onChangeText={setDisplayName} placeholder="시현" /> : null}
        <Field label="이메일" value={email} onChangeText={setEmail} placeholder="you@example.com" />
        <Field label="비밀번호" value={password} onChangeText={setPassword} secure placeholder="8자 이상" />
        <ErrorText message={error} />
        <Button label={pending ? "잠시만요" : mode === "signup" ? "가입하기" : "로그인"} onPress={() => void submit()} disabled={pending} />
        <Pressable onPress={() => setMode(mode === "login" ? "signup" : "login")} style={{ marginTop: px("--space-4") }}>
          <T size={px("--font-size-body-md")} weight={600} color={css["--text-brand"]}>
            {mode === "login" ? "처음이면 가입하기" : "이미 계정이 있어요"}
          </T>
        </Pressable>
      </View>
    </Phone>
  );
}
