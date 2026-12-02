import { router } from "expo-router";
import { useState } from "react";
import { TextInput, View } from "react-native";
import { ApiError, stockBySymbol } from "../src/api";
import { useAuth } from "../src/auth";
import { css, fontFamily, px } from "../src/theme";
import { Chip, Empty, ErrorText, Phone, PushHeader, T } from "../src/ui";

const examples = ["005930", "000660", "AAPL"];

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
    <Phone>
      <PushHeader title="검색" onBack={() => router.back()} />
      <View style={{ paddingHorizontal: px("--phone-body-pad-x") }}>
        <TextInput
          value={query}
          onChangeText={setQuery}
          onSubmitEditing={() => void find(query)}
          placeholder="종목 코드를 입력하세요"
          placeholderTextColor={css["--field-placeholder"]}
          autoCapitalize="characters"
          style={{
            height: px("--field-height"),
            borderRadius: px("--radius-full"),
            backgroundColor: css["--bg-muted"],
            paddingHorizontal: px("--space-4"),
            marginBottom: px("--space-4"),
            fontFamily: fontFamily(400),
            fontSize: px("--field-font-size"),
            color: css["--field-text"],
          }}
        />
        <T size={px("--font-size-body-md")} weight={600} color={css["--text-brand"]} style={{ marginBottom: px("--space-4") }} >
          {pending ? "찾는 중" : ""}
        </T>
        <ErrorText message={error} />
        <T size={px("--font-size-title-sm")} weight={600} style={{ marginBottom: px("--space-3") }}>
          코드로 찾기
        </T>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: px("--chip-gap") }}>
          {examples.map((symbol) => (
            <Chip key={symbol} label={symbol} onPress={() => void find(symbol)} />
          ))}
        </View>
        <View style={{ marginTop: px("--space-6") }}>
          <Empty title="자연어 검색은 대화로 둡니다" body="초안은 별도 검색 API를 두지 않습니다. 지금은 종목 코드만 찾습니다." />
        </View>
      </View>
    </Phone>
  );
}
