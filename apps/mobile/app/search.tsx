import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, TextInput, View } from "react-native";
import { ApiError, StockSearchHit, searchStocks } from "../src/api";
import { AsOfDateLabel } from "../src/AsOfDateLabel";
import { earliestDate } from "../src/asOf";
import { useAuth } from "../src/auth";
import { money } from "../src/format";
import { IconSearch } from "../src/icons";
import { useScreener } from "../src/screener";
import { visibleSearchTurn } from "../src/searchTurn";
import { css, fontFamily, px } from "../src/theme";
import { TurnList } from "../src/turns";
import { BackButton, Chip, Empty, ErrorText, Phone, T } from "../src/ui";

const recent = ["005930", "000660", "삼성전자"];

const questions = ["외국인이 5일 연속 사는 반도체 종목", "오늘은 왜 주식과 금으로 돈이 몰렸어요?"];

function blockedQuery(text: string): boolean {
  return text.length > 40 || text.includes("%") || text.includes("_");
}

function looksLikeSentence(text: string): boolean {
  return text.includes(" ") || [...text].length >= 12;
}

export default function SearchScreen() {
  const { token } = useAuth();
  const { turns, ask } = useScreener();
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<StockSearchHit[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    const text = query.trim();
    if (!token || !text || looksLikeSentence(text)) {
      setHits([]);
      setPending(false);
      if (!text) setError(null);
      return;
    }
    if (blockedQuery(text)) {
      setHits([]);
      setError("검색어는 40자 이하이고 % 와 _ 를 넣을 수 없습니다.");
      return;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      setPending(true);
      searchStocks(token, text)
        .then((items) => {
          if (cancelled) return;
          setHits(items);
          setError(items.length === 0 ? "종목을 찾지 못했습니다." : null);
        })
        .catch((caught: unknown) => {
          if (cancelled) return;
          setHits([]);
          setError(caught instanceof ApiError ? caught.message : "종목을 찾지 못했습니다.");
        })
        .finally(() => {
          if (!cancelled) setPending(false);
        });
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [token, query]);

  const text = query.trim();
  const sentence = looksLikeSentence(text);
  const exact =
    text.length > 0 &&
    !text.includes(" ") &&
    hits.some((hit) => hit.symbol.toLowerCase() === text.toLowerCase() || hit.name === text);
  const opened = exact ? null : visibleSearchTurn(turns, text);
  const listDate = earliestDate(hits.map((hit) => hit.tradeDate));

  function submit() {
    const text = query.trim();
    if (!text || !token) return;
    const exact = hits.filter((hit) => hit.symbol.toLowerCase() === text.toLowerCase() || hit.name === text);
    if (exact.length === 1 && exact[0] && !text.includes(" ")) {
      router.push(`/stock/${exact[0].id}`);
      return;
    }
    if (sentence) void ask(text, "search");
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
              onSubmitEditing={submit}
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
          opened ? (
            <TurnList turns={[opened]} />
          ) : (
            <T size={px("--font-size-body-md")} weight={400} color={css["--text-secondary"]}>
              키보드에서 검색을 누르면 이 문장으로 종목을 고릅니다. 결과는 이 화면에 남습니다.
            </T>
          )
        ) : query.trim() ? (
          <>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", marginBottom: px("--space-3") }}>
              <T size={px("--stock-list-title-size")} weight={600}>
                {pending ? "찾는 중" : "검색 결과"}
              </T>
              <AsOfDateLabel date={listDate} publishedAsOf={listDate} />
            </View>
            {hits.length === 0 && !pending ? <Empty title="종목을 찾지 못했습니다" body="이름 일부나 종목 코드를 다시 확인해 주세요." /> : null}
            {hits.map((hit) => (
              <Pressable key={hit.id} onPress={() => router.push(`/stock/${hit.id}`)} style={{ paddingVertical: px("--space-3") }}>
                <T size={px("--font-size-title-sm")} weight={600}>
                  {hit.name}
                </T>
                <T size={px("--font-size-body-sm")} weight={500} color={css["--text-tertiary"]}>
                  {`${hit.symbol} · ${money(hit.lastClose)}`}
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
                <Chip key={item} label={item} onPress={() => setQuery(item)} />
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
                    void ask(question, "search");
                  }}
                />
              ))}
            </View>
          </>
        )}
      </View>
    </Phone>
  );
}
