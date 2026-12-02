import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, Text } from "react-native";
import { ApiError, Member, ThemeDetail, theme, themeMembers } from "../../src/api";
import { useAuth } from "../../src/auth";
import { direction, money, tradeDateLabel } from "../../src/format";
import { ErrorText, Muted, Screen, Title, colors } from "../../src/ui";

function param(value: string | string[] | undefined): string {
  if (typeof value === "string") return value;
  if (Array.isArray(value) && typeof value[0] === "string") return value[0];
  return "";
}

export default function ThemeScreen() {
  const { token } = useAuth();
  const id = param(useLocalSearchParams().id);
  const [detail, setDetail] = useState<ThemeDetail | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token || !id) return;
    Promise.all([theme(token, id), themeMembers(token, id)])
      .then(([nextDetail, nextMembers]) => {
        setDetail(nextDetail);
        setMembers(nextMembers);
      })
      .catch((caught: unknown) => setError(caught instanceof ApiError ? caught.message : "테마를 불러오지 못했습니다."));
  }, [token, id]);

  const tone = direction(detail?.flowAmount ?? null);
  return (
    <Screen>
      <ErrorText message={error} />
      {detail ? (
        <>
          <Title>{detail.name}</Title>
          <Muted>{tradeDateLabel(detail.tradeDate)} · 1개월 자금 흐름</Muted>
          {detail.description ? <Muted>{detail.description}</Muted> : null}
          <Text style={{ color: tone === "up" ? colors.up : tone === "down" ? colors.down : colors.flat, fontSize: 22 }}>
            {tone === "up" ? "▲ " : tone === "down" ? "▼ " : ""}
            {money(detail.flowAmount)}
          </Text>
          {members.map((member) => (
            <Pressable key={member.stockId} onPress={() => router.push(`/stock/${member.stockId}`)}>
              <Text style={{ fontSize: 16, color: colors.text }}>
                {member.name} {member.symbol}
              </Text>
            </Pressable>
          ))}
        </>
      ) : null}
    </Screen>
  );
}
