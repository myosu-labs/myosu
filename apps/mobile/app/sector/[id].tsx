import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, Text } from "react-native";
import { ApiError, Member, sectorMembers } from "../../src/api";
import { useAuth } from "../../src/auth";
import { ErrorText, Muted, Screen, Title, colors } from "../../src/ui";

function param(value: string | string[] | undefined): string {
  if (typeof value === "string") return value;
  if (Array.isArray(value) && typeof value[0] === "string") return value[0];
  return "";
}

export default function SectorScreen() {
  const { token } = useAuth();
  const params = useLocalSearchParams();
  const id = param(params.id);
  const name = param(params.name);
  const [members, setMembers] = useState<Member[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token || !id) return;
    sectorMembers(token, id)
      .then(setMembers)
      .catch((caught: unknown) => setError(caught instanceof ApiError ? caught.message : "섹터를 불러오지 못했습니다."));
  }, [token, id]);

  return (
    <Screen>
      <Title>{name || "섹터"}</Title>
      <Muted>지금 이 업종에 들어 있는 종목입니다.</Muted>
      <ErrorText message={error} />
      {members.map((member) => (
        <Pressable key={member.stockId} onPress={() => router.push(`/stock/${member.stockId}`)}>
          <Text style={{ fontSize: 16, color: colors.text }}>
            {member.name} {member.symbol}
          </Text>
        </Pressable>
      ))}
    </Screen>
  );
}
