import { router } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { ApiError, RotationPoint, stockBySymbol, ThemeCard, rotation, themes } from "../../src/api";
import { useAuth } from "../../src/auth";
import { direction, money, quadrantLabel } from "../../src/format";
import { Button, ErrorText, Field, Muted, Screen, Title, colors } from "../../src/ui";

export default function ExploreScreen() {
  const { token } = useAuth();
  const [segment, setSegment] = useState<"theme" | "sector">("theme");
  const [themeItems, setThemeItems] = useState<ThemeCard[]>([]);
  const [points, setPoints] = useState<RotationPoint[]>([]);
  const [symbol, setSymbol] = useState("");
  const [market, setMarket] = useState<"KR" | "US">("KR");
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    if (!token) return;
    Promise.all([themes(token), rotation(token)])
      .then(([nextThemes, nextPoints]) => {
        setThemeItems(nextThemes);
        setPoints(nextPoints);
      })
      .catch((caught: unknown) => setError(caught instanceof ApiError ? caught.message : "탐색을 불러오지 못했습니다."));
  }, [token]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  async function find() {
    if (!token || !symbol.trim()) return;
    setError(null);
    try {
      const found = await stockBySymbol(token, market, symbol.trim());
      router.push(`/stock/${found.id}`);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "종목을 찾지 못했습니다.");
    }
  }

  return (
    <Screen>
      <Title>탐색</Title>
      <Muted>테마는 이야기 묶음이고, 섹터는 업종입니다. 1개월 기준입니다.</Muted>
      <View style={{ flexDirection: "row", gap: 12 }}>
        <Pressable onPress={() => setMarket("KR")}>
          <Text style={{ color: market === "KR" ? colors.teal : colors.muted }}>국내</Text>
        </Pressable>
        <Pressable onPress={() => setMarket("US")}>
          <Text style={{ color: market === "US" ? colors.teal : colors.muted }}>미국</Text>
        </Pressable>
      </View>
      <Field label="종목코드" value={symbol} onChangeText={setSymbol} />
      <Button label="종목 찾기" onPress={() => void find()} />
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Pressable onPress={() => setSegment("theme")} style={chip(segment === "theme")}>
          <Text style={{ color: segment === "theme" ? colors.teal : colors.text }}>테마</Text>
        </Pressable>
        <Pressable onPress={() => setSegment("sector")} style={chip(segment === "sector")}>
          <Text style={{ color: segment === "sector" ? colors.teal : colors.text }}>섹터</Text>
        </Pressable>
      </View>
      <ErrorText message={error} />
      {segment === "theme"
        ? themeItems.map((item) => (
            <Pressable key={item.id} onPress={() => router.push(`/theme/${item.id}`)} style={{ gap: 4 }}>
              <Text style={{ fontSize: 16, fontWeight: "600", color: colors.text }}>{item.name}</Text>
              <Text style={{ color: flowColor(item.flowAmount) }}>
                {flowArrow(item.flowAmount)}
                {money(item.flowAmount)} · {item.memberCount}종목
              </Text>
            </Pressable>
          ))
        : points.map((point) => (
            <Pressable
              key={point.sectorId}
              onPress={() => router.push(`/sector/${point.sectorId}?name=${encodeURIComponent(point.name)}`)}
              style={{ gap: 4 }}
            >
              <Text style={{ fontSize: 16, fontWeight: "600", color: colors.text }}>{point.name}</Text>
              <Muted>
                {quadrantLabel(point.quadrant)} · RS {point.rsRatio ?? "—"}
              </Muted>
            </Pressable>
          ))}
    </Screen>
  );
}

function chip(on: boolean) {
  return {
    backgroundColor: on ? colors.tealSoft : colors.surface,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  };
}

function flowColor(raw: string | null) {
  const tone = direction(raw);
  if (tone === "up") return colors.up;
  if (tone === "down") return colors.down;
  return colors.flat;
}

function flowArrow(raw: string | null) {
  const tone = direction(raw);
  if (tone === "up") return "▲ ";
  if (tone === "down") return "▼ ";
  return "";
}
