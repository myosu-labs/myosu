import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { ApiError, Member, theme, themeMembers } from "../../src/api";
import { useAuth } from "../../src/auth";
import { css, px } from "../../src/theme";
import { Empty, ErrorText, Loading, Phone, PushHeader, T } from "../../src/ui";

function param(value: string | string[] | undefined): string {
  if (typeof value === "string") return value;
  if (Array.isArray(value) && typeof value[0] === "string") return value[0];
  return "";
}

export default function ThemeScreen() {
  const { token } = useAuth();
  const id = param(useLocalSearchParams().id);
  const [name, setName] = useState("테마");
  const [members, setMembers] = useState<Member[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!token || !id) return;
    Promise.all([theme(token, id), themeMembers(token, id)])
      .then(([detail, next]) => {
        setName(detail.name);
        setMembers(next);
      })
      .catch((caught: unknown) => setError(caught instanceof ApiError ? caught.message : "테마를 불러오지 못했습니다."))
      .finally(() => setLoading(false));
  }, [token, id]);

  return (
    <Phone header={<PushHeader title={name} onBack={() => router.back()} />}>
      <View style={{ paddingHorizontal: px("--phone-body-pad-x") }}>
        <ErrorText message={error} />
        {loading ? <Loading /> : null}
        {members.length === 0 && !loading ? <Empty title="소속 종목이 없습니다" body="이 테마에 지금 유효한 종목이 없어요." /> : null}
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
