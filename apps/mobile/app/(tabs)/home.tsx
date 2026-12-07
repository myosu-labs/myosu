import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, View } from "react-native";
import { AsOfDateLabel } from "../../src/AsOfDateLabel";
import { ApiError, candles, Home, home, logout, tags } from "../../src/api";
import { earliestDate } from "../../src/asOf";
import { useAuth } from "../../src/auth";
import { direction, marketChange, money, quoteChange } from "../../src/format";
import { Sparkline } from "../../src/icons";
import { css, px } from "../../src/theme";
import { BrandHeader, Card, ChangeText, Chip, Empty, ErrorText, Phone, SectionRow, Skeleton, T } from "../../src/ui";

type Extra = { closes: number[]; labels: string[] };

export default function HomeScreen() {
  const { token, signOut } = useAuth();
  const [data, setData] = useState<Home | null>(null);
  const [extra, setExtra] = useState<Record<string, Extra>>({});
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    if (!token) return;
    setLoading(true);
    home(token)
      .then(async (next) => {
        setData(next);
        setError(null);
        const pairs = await Promise.all(
          next.items.map(async (item) => {
            const [series, tagList] = await Promise.all([candles(token, item.stockId, "1M"), tags(token, item.stockId)]);
            return [item.stockId, { closes: series.rows.map((row) => Number(row.close)), labels: tagList.items.map((tag) => tag.label) }] as const;
          }),
        );
        setExtra(Object.fromEntries(pairs));
      })
      .catch((caught: unknown) => setError(caught instanceof ApiError ? caught.message : "홈을 불러오지 못했습니다."))
      .finally(() => setLoading(false));
  }, [token]);

  async function leave() {
    if (token) {
      try {
        await logout(token);
      } catch {
        // The server session may already be gone. The phone still drops its copy.
      }
    }
    signOut();
    router.replace("/login");
  }

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  return (
    <Phone header={<BrandHeader />}>
      <View style={{ paddingHorizontal: px("--phone-body-pad-x") }}>
        <ErrorText message={error} />
        {loading && !data ? (
          <>
            <Skeleton height={28} />
            <Skeleton height={140} />
            <Skeleton height={96} />
          </>
        ) : null}
        {data ? (
          <>
            <SectionRow title="오늘의 시장" first side={<AsOfDateLabel date={data.tradeDate} publishedAsOf={data.tradeDate} />} />
            <Card>
              <View style={{ paddingHorizontal: px("--market-padding-x"), paddingVertical: px("--market-padding-y") }}>
                {data.marketSummary.map((card, index) => (
                  <View key={card.assetCode}>
                    {index > 0 ? <View style={{ height: 1, backgroundColor: css["--border-subtle"], marginVertical: px("--market-footer-gap") }} /> : null}
                    <View style={{ height: px("--market-row-height"), flexDirection: "row", alignItems: "center", gap: px("--space-2") }}>
                      <T size={px("--font-size-body-sm")} weight={500} color={css["--text-secondary"]} style={{ width: px("--market-name-width") }}>
                        {card.name}
                      </T>
                      <T size={px("--market-value-size")} weight={600} style={{ flex: 1, textAlign: "right" }}>
                        {money(card.value)}
                      </T>
                      <View style={{ width: px("--market-change-width"), alignItems: "flex-end" }}>
                        <ChangeText text={marketChange(card.value, card.changePct)} tone={direction(card.changePct)} />
                      </View>
                    </View>
                  </View>
                ))}
              </View>
            </Card>
            <SectionRow
              title="관심종목"
              side={<AsOfDateLabel date={earliestDate(data.items.map((item) => item.tradeDate)) ?? data.tradeDate} publishedAsOf={data.tradeDate} />}
            />
            {data.items.length === 0 ? (
              <Empty title="아직 담은 종목이 없습니다" body="탐색의 검색에서 종목 코드를 찾으면 관심에 넣을 수 있어요." />
            ) : (
              <View style={{ gap: px("--watchlist-gap") }}>
                {data.items.map((item) => {
                  const info = extra[item.stockId];
                  const tone = direction(item.changePct);
                  return (
                    <Card key={item.stockId} onPress={() => router.push(`/stock/${item.stockId}`)}>
                      <View style={{ flexDirection: "row", justifyContent: "space-between", padding: px("--watchlist-padding-x"), gap: px("--space-3") }}>
                        <View style={{ flex: 1 }}>
                          <View style={{ flexDirection: "row", alignItems: "baseline" }}>
                            <T size={px("--font-size-title-sm")} weight={600}>
                              {item.name}
                            </T>
                            <T size={px("--font-size-body-sm")} weight={500} color={css["--text-tertiary"]} style={{ marginLeft: px("--space-1") }}>
                              {item.symbol}
                            </T>
                          </View>
                          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: px("--chip-gap"), marginTop: px("--space-2") }}>
                            {(info?.labels ?? []).slice(0, 1).map((label) => (
                              <Chip key={label} label={label} />
                            ))}
                          </View>
                        </View>
                        <View style={{ alignItems: "flex-end", gap: px("--space-1") }}>
                          <Sparkline values={(info?.closes ?? []).slice(-12)} up={tone !== "down"} />
                          <T size={px("--font-size-title-sm")} weight={600} color={tone === "down" ? css["--price-down"] : css["--price-up"]}>
                            {money(item.lastClose)}
                          </T>
                          <ChangeText text={quoteChange(item.lastClose, item.changePct)} tone={tone} />
                        </View>
                      </View>
                    </Card>
                  );
                })}
              </View>
            )}
            <SectionRow
              title="오늘 새로 붙음"
              side={<AsOfDateLabel date={earliestDate(data.newTags.map((tag) => tag.tradeDate)) ?? data.tradeDate} publishedAsOf={data.tradeDate} />}
            />
            {data.newTags.length === 0 ? <Empty title="새로 붙은 태그가 없습니다" body="직전 거래일과 같은 태그만 있으면 여기가 비어요." /> : null}
            <View style={{ gap: px("--watchlist-gap") }}>
              {data.newTags.map((tag) => (
                <Card key={`${tag.stockId}-${tag.label}`} onPress={() => router.push(`/stock/${tag.stockId}`)}>
                  <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: px("--watchlist-padding-x"), gap: px("--space-3") }}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: px("--space-2"), flexShrink: 1 }}>
                      <T size={px("--font-size-title-sm")} weight={600}>
                        {tag.name}
                      </T>
                      {tag.corrected ? (
                        <T size={px("--font-size-body-sm")} weight={500} color={css["--text-tertiary"]}>
                          정정
                        </T>
                      ) : null}
                    </View>
                    <Chip label={tag.label} />
                  </View>
                </Card>
              ))}
            </View>
          </>
        ) : null}
        <Pressable onPress={() => void leave()} style={{ marginTop: px("--space-8"), marginBottom: px("--space-4") }}>
          <T size={px("--font-size-body-md")} weight={600} color={css["--text-brand"]}>
            로그아웃
          </T>
        </Pressable>
      </View>
    </Phone>
  );
}
