import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { ApiError, Member, sectorMembers } from "../../src/api";
import { useAuth } from "../../src/auth";
import { css, px } from "../../src/theme";
import { Empty, ErrorText, Loading, Phone, PushHeader, T } from "../../src/ui";

function param(value: string | string[] | undefined): string {
  if (typeof value === "string") return value;
  if (Array.isArray(value) && typeof value[0] === "string") return value[0];
  return "";
}

export default function SectorScreen() {
  const { token } = useAuth();
  const params = useLocalSearchParams();
  const id = param(params.id);
  const name = param(params.name) || "섹터";
  const [members, setMembers] = useState<Member[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!token || !id) return;
    sectorMembers(token, id)
      .then(setMembers)
      .catch((caught: unknown) => setError(caught instanceof ApiError ? caught.message : "섹터를 불러오지 못했습니다."))
      .finally(() => setLoading(false));
  }, [token, id]);

  return (
    <Phone header={<PushHeader title={name} onBack={() => router.back()} />}>
      <View style={{ paddingHorizontal: px("--phone-body-pad-x") }}>
        <ErrorText message={error} />
        {loading ? <Loading /> : null}
        {members.length === 0 && !loading ? <Empty title="소속 종목이 없습니다" body="이 섹터에 지금 유효한 종목이 없어요." /> : null}
        {members.map((member) => (
          <Pressable key={member.stockId} onPress={() => router.push(`/stock/${member.stockId}`)} style={{ paddingVertical: px("--space-3") }}>
            <T size={px("--font-size-title-sm")} weight={600} color={css["--text-primary"]}>
              {member.name} {member.symbol}
            </T>
          </Pressable>
        ))}
      </View>
    </Phone>
  );
}
