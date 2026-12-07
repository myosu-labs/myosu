import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, TextInput, View } from "react-native";
import { ApiError, Member, rotation, sectorMembers, stockBySymbol, themeMembers, themes } from "../src/api";
import { useAuth } from "../src/auth";
import { IconSearch } from "../src/icons";
import { useScreener } from "../src/screener";
import { css, fontFamily, px } from "../src/theme";
import { TurnList } from "../src/turns";
import { BackButton, Chip, Empty, ErrorText, Phone, T } from "../src/ui";

const recent = [
  { label: "삼성전자", symbol: "005930" },
  { label: "SK하이닉스", symbol: "000660" },
];

const questions = ["외국인이 5일 연속 사는 반도체 종목", "오늘은 왜 주식과 금으로 돈이 몰렸어요?"];

type Hit = { stockId: string; symbol: string; name: string };

function symbolMarket(text: string): "KR" | "US" | null {
  if (/^\d{6}$/.test(text)) return "KR";
  if (/^[A-Za-z][A-Za-z.]{0,9}$/.test(text)) return "US";
  return null;
}

function isSentence(text: string, catalog: Member[]): boolean {
  if (symbolMarket(text)) return false;
  if (catalog.some((member) => member.name === text)) return false;
  return text.includes(" ") || [...text].length >= 8;
}

export default function SearchScreen() {
  const { token } = useAuth();
  const { turns, ask } = useScreener();
  const [query, setQuery] = useState("");
  const [catalog, setCatalog] = useState<Member[]>([]);
  const [hits, setHits] = useState<Hit[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    Promise.all([themes(token), rotation(token)])
      .then(async ([themeList, sectors]) => {
        const pages = await Promise.all([
          ...themeList.map((item) => themeMembers(token, item.id)),
          ...sectors.points.map((point) => sectorMembers(token, point.sectorId)),
        ]);
        const byId = new Map<string, Member>();
        for (const page of pages) {
          for (const member of page) byId.set(member.stockId, member);
        }
        if (!cancelled) setCatalog([...byId.values()]);
      })
      .catch(() => {
        if (!cancelled) setCatalog([]);
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  useEffect(() => {
    if (!token) return;
    const text = query.trim();
    if (!text) {
      setHits([]);
      setError(null);
      setPending(false);
      return;
    }
    if (isSentence(text, catalog)) {
      setHits([]);
      setError(null);
      setPending(false);
      return;
    }
    const q = text.toLowerCase();
    const local = catalog.filter((member) => member.name.toLowerCase().includes(q) || member.symbol.toLowerCase().includes(q));
    const market = symbolMarket(text);
    if (!market) {
      setHits(local);
      setError(local.length === 0 ? "종목명 일부나 종목 코드로 찾아 주세요." : null);
      return;
    }
    let cancelled = false;
    setPending(true);
    stockBySymbol(token, market, text)
      .then((found) => {
        if (cancelled) return;
        const exact: Hit = { stockId: found.id, symbol: found.symbol, name: found.name };
        const rest = local.filter((member) => member.stockId !== exact.stockId);
        setHits([exact, ...rest]);
        setError(null);
      })
      .catch((caught: unknown) => {
        if (cancelled) return;
        setHits(local);
        setError(local.length === 0 && caught instanceof ApiError ? caught.message : null);
      })
      .finally(() => {
        if (!cancelled) setPending(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token, query, catalog]);

  const showingResults = query.trim().length > 0;
  const sentence = isSentence(query.trim(), catalog);

  function submitSentence() {
    const text = query.trim();
    if (!text) return;
    const exact = catalog.find((member) => member.name === text);
    if (symbolMarket(text)) {
      void findSymbol(text);
      return;
    }
    if (exact) {
      router.push(`/stock/${exact.stockId}`);
      return;
    }
    if (isSentence(text, catalog)) void ask(text);
  }

  async function findSymbol(symbol: string) {
    if (!token) return;
    const market = symbolMarket(symbol);
    if (!market) return;
    setPending(true);
    setError(null);
    try {
      const found = await stockBySymbol(token, market, symbol);
      router.push(`/stock/${found.id}`);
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
              onSubmitEditing={submitSentence}
              placeholder="종목명, 코드, 또는 조건"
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
        {sentence ? (
          <T size={px("--font-size-body-md")} weight={400} color={css["--text-secondary"]}>
            키보드에서 검색을 누르면 이 문장으로 종목을 고릅니다. 결과는 이 화면에 남습니다.
          </T>
        ) : showingResults ? (
          <>
            <T size={px("--stock-list-title-size")} weight={600} style={{ marginBottom: px("--space-3") }}>
              {pending ? "찾는 중" : "검색 결과"}
            </T>
            {hits.length === 0 && !pending ? <Empty title="종목을 찾지 못했습니다" body="이름 일부나 종목 코드를 다시 확인해 주세요." /> : null}
            {hits.map((hit) => (
              <Pressable key={hit.stockId} onPress={() => router.push(`/stock/${hit.stockId}`)} style={{ paddingVertical: px("--space-3") }}>
                <T size={px("--font-size-title-sm")} weight={600}>
                  {hit.name}
                </T>
                <T size={px("--font-size-body-sm")} weight={500} color={css["--text-tertiary"]}>
                  {hit.symbol}
                </T>
              </Pressable>
            ))}
          </>
        ) : (
          <>
            <T size={px("--stock-list-title-size")} weight={600} style={{ marginBottom: px("--space-3") }}>
              최근 검색
            </T>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: px("--chip-gap") }}>
              {recent.map((item) => (
                <Chip key={item.symbol} label={item.label} onPress={() => setQuery(item.symbol)} />
              ))}
            </View>
            <T size={px("--stock-list-title-size")} weight={600} style={{ marginTop: px("--section-gap"), marginBottom: px("--space-3") }}>
              이런 질문도 할 수 있어요
            </T>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: px("--chip-gap") }}>
              {questions.map((question) => (
                <Chip
                  key={question}
                  label={question}
                  onPress={() => {
                    setQuery(question);
                    void ask(question);
                  }}
                />
              ))}
            </View>
          </>
        )}
        {turns.length > 0 ? <TurnList turns={[turns[turns.length - 1]]} /> : null}
      </View>
    </Phone>
  );
}
