import { router } from "expo-router";
import { useState } from "react";
import { Pressable, Text } from "react-native";
import { ApiError, login, me, signup } from "../src/api";
import { useAuth } from "../src/auth";
import { Button, ErrorText, Field, Screen, Title, colors } from "../src/ui";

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
      const session =
        mode === "signup" ? await signup(email.trim(), password, displayName.trim()) : await login(email.trim(), password);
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
    <Screen>
      <Title>묘수</Title>
      <Text style={{ color: colors.muted, fontSize: 16 }}>돈이 어디로 이동하는지 봅니다.</Text>
      {mode === "signup" ? <Field label="이름" value={displayName} onChangeText={setDisplayName} /> : null}
      <Field label="이메일" value={email} onChangeText={setEmail} />
      <Field label="비밀번호" value={password} onChangeText={setPassword} secure />
      <ErrorText message={error} />
      <Button label={pending ? "잠시만요" : mode === "signup" ? "가입하기" : "로그인"} onPress={() => void submit()} disabled={pending} />
      <Pressable onPress={() => setMode(mode === "login" ? "signup" : "login")}>
        <Text style={{ color: colors.teal, fontSize: 15 }}>
          {mode === "login" ? "처음이면 가입하기" : "이미 계정이 있어요"}
        </Text>
      </Pressable>
    </Screen>
  );
}
