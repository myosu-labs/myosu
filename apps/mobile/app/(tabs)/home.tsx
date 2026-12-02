import { router } from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { addWatchItem, ApiError, Home, home, logout, removeWatchItem, stockBySymbol } from "../../src/api";
import { useAuth } from "../../src/auth";
import { asOfLabel, direction, money, percentLabel } from "../../src/format";
import { Button, ErrorText, Field, Muted, Price, Screen, Title, colors } from "../../src/ui";

export default function HomeScreen() {
  const { token, signOut } = useAuth();
  const [data, setData] = useState<Home | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [market, setMarket] = useState<"KR" | "US">("KR");
  const [symbol, setSymbol] = useState("");
  const [openTag, setOpenTag] = useState<string | null>(null);

  const load = useCallback(() => {
    if (!token) return;
    home(token)
      .then((next) => {
        setData(next);
        setError(null);
      })
      .catch((caught: unknown) => setError(caught instanceof ApiError ? caught.message : "홈을 불러오지 못했습니다."));
  }, [token]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  async function addSymbol() {
    if (!token || !data || !symbol.trim()) return;
    setError(null);
    try {
      const found = await stockBySymbol(token, market, symbol.trim());
      await addWatchItem(token, data.watchlistId, found.id);
      setSymbol("");
      load();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "종목을 추가하지 못했습니다.");
    }
  }

  async function remove(stockId: string) {
    if (!token || !data) return;
    await removeWatchItem(token, data.watchlistId, stockId);
    load();
  }

  async function signOutNow() {
    if (token) {
      try {
        await logout(token);
      } catch {
        // 액세스 토큰은 만료 전까지 남지만, 이 화면의 세션은 지운다.
      }
    }
    signOut();
    router.replace("/login");
  }

  if (!data) {
    return (
      <Screen>
        {error ? <ErrorText message={error} /> : <ActivityIndicator color={colors.teal} />}
      </Screen>
    );
  }

  return (
    <Screen>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
        <Title>오늘</Title>
        <Pressable onPress={() => void signOutNow()}>
          <Text style={{ color: colors.muted }}>로그아웃</Text>
        </Pressable>
      </View>
      <Muted>{asOfLabel(data.asOf)}</Muted>
      <View style={{ gap: 8 }}>
        {data.marketSummary.map((card) => (
          <View key={card.assetCode} style={{ backgroundColor: colors.surface, borderRadius: 16, padding: 16, gap: 4 }}>
            <Text style={{ color: colors.muted }}>{card.name}</Text>
            <Text style={{ fontSize: 22, fontWeight: "700", color: colors.text }}>{money(card.value)}</Text>
            <Text
              style={{
                color:
                  direction(card.changePct) === "up" ? colors.up : direction(card.changePct) === "down" ? colors.down : colors.flat,
              }}
            >
              {direction(card.changePct) === "up" ? "▲ " : direction(card.changePct) === "down" ? "▼ " : ""}
              {percentLabel(card.changePct)}
            </Text>
          </View>
        ))}
      </View>
      <Text style={{ fontSize: 18, fontWeight: "700", color: colors.text }}>관심종목</Text>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Pressable onPress={() => setMarket("KR")}>
          <Text style={{ color: market === "KR" ? colors.teal : colors.muted }}>국내</Text>
        </Pressable>
        <Pressable onPress={() => setMarket("US")}>
          <Text style={{ color: market === "US" ? colors.teal : colors.muted }}>미국</Text>
        </Pressable>
      </View>
      <Field label="종목코드" value={symbol} onChangeText={setSymbol} />
      <Button label="관심종목에 추가" onPress={() => void addSymbol()} />
      <ErrorText message={error} />
      {data.items.length === 0 ? <Muted>아직 담은 종목이 없습니다.</Muted> : null}
      {data.items.map((item) => (
        <Pressable key={item.stockId} onPress={() => router.push(`/stock/${item.stockId}`)} style={{ gap: 4 }}>
          <Text style={{ fontSize: 16, fontWeight: "600", color: colors.text }}>
            {item.name} {item.symbol}
          </Text>
          <Price value={money(item.lastClose)} change={item.changePct} />
          <Pressable onPress={() => void remove(item.stockId)}>
            <Text style={{ color: colors.muted, fontSize: 13 }}>빼기</Text>
          </Pressable>
        </Pressable>
      ))}
      <Text style={{ fontSize: 18, fontWeight: "700", color: colors.text }}>오늘 새로 붙은 태그</Text>
      {data.newTags.map((tag) => (
        <Pressable key={`${tag.stockId}-${tag.label}`} onPress={() => setOpenTag(openTag === tag.label ? null : tag.label)}>
          <Text style={{ color: colors.teal }}>{tag.name}</Text>
          <Text style={{ color: colors.text }}>{tag.label}</Text>
          {openTag === tag.label && tag.explanation ? <Muted>{tag.explanation}</Muted> : null}
        </Pressable>
      ))}
    </Screen>
  );
}
