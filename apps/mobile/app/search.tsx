import { router } from "expo-router";
import { useState } from "react";
import { TextInput, View } from "react-native";
import { ApiError, stockBySymbol } from "../src/api";
import { useAuth } from "../src/auth";
import { IconSearch } from "../src/icons";
import { css, fontFamily, px } from "../src/theme";
import { BackButton, Chip, ErrorText, Phone, T } from "../src/ui";

const recent = [
  { label: "삼성전자", symbol: "005930" },
  { label: "SK하이닉스", symbol: "000660" },
];

const questions = ["외국인이 5일 연속 사는 반도체 종목", "오늘은 왜 주식과 금으로 돈이 몰렸어요?"];

export default function SearchScreen() {
  const { token } = useAuth();
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function find(symbol: string) {
    if (!token || !symbol.trim()) return;
    setPending(true);
    setError(null);
    const text = symbol.trim();
    const market = /^[A-Za-z]/.test(text) ? "US" : "KR";
    try {
      const found = await stockBySymbol(token, market, text);
      router.replace(`/stock/${found.id}`);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "종목을 찾지 못했습니다.");
    } finally {
      setPending(false);
    }
  }

  return (
    <Phone
      header={
        <View style={{ height: px("--phone-header-height"), paddingHorizontal: px("--phone-header-pad-x"), flexDirection: "row", alignItems: "center", gap: px("--space-2") }}>
          <BackButton onPress={() => router.back()} />
          <View
            style={{
              flex: 1,
              height: px("--search-height-nav"),
              borderRadius: px("--search-radius"),
              backgroundColor: css["--search-bg"],
              flexDirection: "row",
              alignItems: "center",
              gap: px("--search-gap"),
              paddingHorizontal: px("--search-padding-x"),
            }}
          >
            <IconSearch color={css["--search-icon"]} size={px("--search-icon-size")} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              onSubmitEditing={() => void find(query)}
              placeholder="종목명이나 궁금한 걸 물어보세요"
              placeholderTextColor={css["--search-placeholder"]}
              autoCapitalize="none"
              style={{
                flex: 1,
                fontFamily: fontFamily(400),
                fontWeight: "normal",
                fontSize: px("--field-font-size"),
                color: css["--search-text"],
                padding: 0,
              }}
            />
          </View>
        </View>
      }
    >
      <View style={{ paddingHorizontal: px("--phone-body-pad-x"), paddingTop: px("--space-4") }}>
        <ErrorText message={error} />
        <T size={px("--stock-list-title-size")} weight={600} style={{ marginBottom: px("--space-3") }}>
          {pending ? "찾는 중" : "최근 검색"}
        </T>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: px("--chip-gap") }}>
          {recent.map((item) => (
            <Chip key={item.symbol} label={item.label} onPress={() => void find(item.symbol)} />
          ))}
        </View>
        <T size={px("--stock-list-title-size")} weight={600} style={{ marginTop: px("--section-gap"), marginBottom: px("--space-3") }}>
          이런 질문도 할 수 있어요
        </T>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: px("--chip-gap") }}>
          {questions.map((question) => (
            <Chip key={question} label={question} onPress={() => router.push("/chat")} />
          ))}
        </View>
      </View>
    </Phone>
  );
}
