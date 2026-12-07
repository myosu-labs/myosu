import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { AsOfDateLabel } from "../../src/AsOfDateLabel";
import { ApiError, Candle, Filing, Flow, Home, Indicator, Stock, TagDetail, addWatchItem, candles, filings, flows, home, indicators, removeWatchItem, stock, tags } from "../../src/api";
import { onOrBeforePublished, sameCalendarDate } from "../../src/asOf";
import { useAuth } from "../../src/auth";
import { changeRatio, direction, investorLabel, money, quoteChange } from "../../src/format";
import { IconStar, MiniChart } from "../../src/icons";
import { css, px } from "../../src/theme";
import { Card, ChangeText, Chip, Empty, ErrorText, GlassTrack, IconButton, Loading, Period, Phone, PushHeader, SectionRow, T } from "../../src/ui";

const evidenceLabels: Record<string, string> = {
  streakDays: "연속 일수",
  streakWeeks: "연속 주",
  lastTradeDate: "마지막 거래일",
};

function TagBasis({ tag }: { tag: TagDetail }) {
  const lines = Object.entries(tag.evidence);
  return (
    <View style={{ marginTop: px("--chip-expl-gap"), gap: px("--space-1") }}>
      {tag.explanation ? (
        <T size={px("--font-size-body-sm")} weight={400} color={css["--text-secondary"]}>
          {tag.explanation}
        </T>
      ) : null}
      {lines.map(([key, value]) => (
        <T key={key} size={px("--font-size-body-sm")} weight={500} color={css["--text-primary"]}>
          {`${evidenceLabels[key] ?? key} ${value == null ? "—" : String(value)}`}
        </T>
      ))}
      {tag.corrected ? (
        <T size={px("--font-size-body-sm")} weight={500} color={css["--text-tertiary"]}>
          정정된 스냅샷
        </T>
      ) : null}
      <T size={px("--font-size-body-sm")} weight={500} color={css["--text-tertiary"]}>
        {`규칙 버전 ${tag.ruleVersion}`}
      </T>
    </View>
  );
}

function param(value: string | string[] | undefined): string {
  if (typeof value === "string") return value;
  if (Array.isArray(value) && typeof value[0] === "string") return value[0];
  return "";
}

const ranges = [
  { label: "1D", range: "1D" },
  { label: "1W", range: "5D" },
  { label: "1M", range: "1M" },
  { label: "3M", range: "3M" },
  { label: "1Y", range: "1Y" },
];

export default function StockScreen() {
  const { token } = useAuth();
  const id = param(useLocalSearchParams().id);
  const [header, setHeader] = useState<Stock | null>(null);
  const [series, setSeries] = useState<Candle[]>([]);
  const [seriesDate, setSeriesDate] = useState<string | null>(null);
  const [averages, setAverages] = useState<Indicator | null>(null);
  const [range, setRange] = useState("3M");
  const [interval, setInterval] = useState<"1d" | "1w">("1d");
  const [tagItems, setTagItems] = useState<TagDetail[]>([]);
  const [tagDate, setTagDate] = useState<string | null>(null);
  const [openTag, setOpenTag] = useState<string | null>(null);
  const [flowItems, setFlowItems] = useState<Flow[]>([]);
  const [filingItems, setFilingItems] = useState<Filing[]>([]);
  const [watch, setWatch] = useState<Home | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!token || !id) return;
    setLoading(true);
    Promise.all([stock(token, id), tags(token, id), flows(token, id), filings(token, id), home(token)])
      .then(([nextHeader, nextTags, nextFlows, nextFilings, nextHome]) => {
        setHeader(nextHeader);
        setTagItems(nextTags.items);
        setTagDate(nextTags.tradeDate);
        setOpenTag(nextTags.items[0]?.tagCode ?? null);
        setFlowItems(nextFlows);
        setFilingItems(nextFilings);
        setWatch(nextHome);
        setError(null);
      })
      .catch((caught: unknown) => setError(caught instanceof ApiError ? caught.message : "종목을 불러오지 못했습니다."))
      .finally(() => setLoading(false));
  }, [token, id]);

  useEffect(() => {
    if (!token || !id) return;
    candles(token, id, range, interval)
      .then((next) => {
        setSeries(next.rows);
        setSeriesDate(next.tradeDate);
      })
      .catch((caught: unknown) => setError(caught instanceof ApiError ? caught.message : "차트를 불러오지 못했습니다."));
    indicators(token, id, interval)
      .then(setAverages)
      .catch(() => setAverages(null));
  }, [token, id, range, interval]);

  const publishedDay = watch?.tradeDate ?? header?.tradeDate;
  const plotted = series.filter((row) => onOrBeforePublished(row.date, publishedDay));
  const pct = header ? changeRatio(header.lastClose, header.previousClose) : null;
  const tone = direction(pct);
  const visibleFlows = flowItems.filter((item) => onOrBeforePublished(item.tradeDate, publishedDay));
  const latestFlowDate = visibleFlows[visibleFlows.length - 1]?.tradeDate;
  const dayFlows = visibleFlows.filter((item) => item.tradeDate === latestFlowDate);
  const maxFlow = Math.max(...dayFlows.map((item) => Math.abs(Number(item.netAmount))), 1);
  const watched = watch?.items.some((item) => item.stockId === id) ?? false;
  const selectedTag = tagItems.find((tag) => tag.tagCode === openTag) ?? null;

  async function toggleWatch() {
    if (!token || !watch) return;
    if (watched) await removeWatchItem(token, watch.watchlistId, id);
    else await addWatchItem(token, watch.watchlistId, id);
    setWatch(await home(token));
  }

  return (
    <Phone
      header={
        header ? (
          <PushHeader
            title={header.name}
            sub={header.symbol}
            onBack={() => router.back()}
            trailing={
              <IconButton
                label="관심"
                icon={<IconStar color={watched ? css["--text-brand"] : css["--icon-default"]} />}
                onPress={() => void toggleWatch()}
              />
            }
          />
        ) : (
          <PushHeader title="종목" onBack={() => router.back()} />
        )
      }
    >
      <View style={{ paddingHorizontal: px("--phone-body-pad-x") }}>
        <ErrorText message={error} />
        {loading && !header ? <Loading /> : null}
        {header ? (
          <>
            <T size={px("--font-size-display-lg")} weight={700} color={tone === "down" ? css["--price-down"] : css["--price-up"]}>
              {money(header.lastClose)}
            </T>
            <View style={{ marginTop: px("--space-1") }}>
              <AsOfDateLabel date={header.tradeDate ?? seriesDate} publishedAsOf={publishedDay} align="start" />
            </View>
            <View style={{ flexDirection: "row", alignItems: "baseline", gap: px("--space-2"), marginTop: px("--space-1") }}>
              <ChangeText text={quoteChange(header.lastClose, pct)} tone={tone} size="md" />
            </View>
            <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: px("--chip-gap"), marginTop: px("--space-2") }}>
              {tagItems.map((tag) => (
                <View key={tag.tagCode} style={{ flexDirection: "row", alignItems: "center", gap: px("--space-1") }}>
                  <Chip label={tag.label} selected={openTag === tag.tagCode} onPress={() => setOpenTag(tag.tagCode)} />
                  {tag.corrected ? (
                    <T size={px("--font-size-body-sm")} weight={500} color={css["--text-tertiary"]}>
                      정정
                    </T>
                  ) : null}
                </View>
              ))}
              {tagDate && (!header.tradeDate || !sameCalendarDate(tagDate, header.tradeDate)) ? (
                <AsOfDateLabel date={tagDate} publishedAsOf={publishedDay} align="start" />
              ) : null}
            </View>
            {selectedTag ? <TagBasis tag={selectedTag} /> : null}
            <Pressable onPress={() => router.push("/chat")} style={{ marginTop: px("--space-3") }}>
              <T size={px("--font-size-body-sm")} weight={500} color={css["--text-brand"]}>
                이 종목, 묘수에게 물어보기
              </T>
            </Pressable>
          </>
        ) : null}
        {header && !loading && plotted.length === 0 ? (
          <View style={{ marginTop: px("--space-3") }}>
            <AsOfDateLabel date={publishedDay} publishedAsOf={publishedDay} align="start" />
            <Empty title="이 기간의 확정 캔들이 없습니다" body="공개 기준일보다 뒤는 잘리고, 남은 캔들이 없으면 차트를 그리지 않습니다." />
          </View>
        ) : null}
      </View>
      <View style={{ paddingHorizontal: px("--phone-body-pad-x"), paddingVertical: px("--space-3") }}>
        <GlassTrack>
          {ranges.map((item) => (
            <Period key={item.range} label={item.label} active={range === item.range} onPress={() => setRange(item.range)} />
          ))}
        </GlassTrack>
      </View>
      <View style={{ flexDirection: "row", gap: px("--chip-gap"), paddingHorizontal: px("--phone-body-pad-x"), marginBottom: px("--space-3") }}>
        <Chip label="일봉" selected={interval === "1d"} onPress={() => setInterval("1d")} />
        <Chip label="주봉" selected={interval === "1w"} onPress={() => setInterval("1w")} />
      </View>
      <View style={{ paddingHorizontal: px("--chart-padding-x") }}>
        <MiniChart
          movingAverages={interval === "1d"}
          rows={plotted.map((row) => ({
            date: row.date,
            open: Number(row.open),
            high: Number(row.high),
            low: Number(row.low),
            close: Number(row.close),
          }))}
        />
        <View style={{ flexDirection: "row", gap: px("--space-3"), marginTop: px("--space-2") }}>
          <T size={px("--font-size-body-sm")} weight={500} color={css["--chart-ma20"]}>
            {`MA20 ${money(averages?.ma20 ?? null)}`}
          </T>
          <T size={px("--font-size-body-sm")} weight={500} color={css["--chart-ma60"]}>
            {`MA60 ${money(averages?.ma60 ?? null)}`}
          </T>
        </View>
      </View>
      {header ? <View style={{ height: px("--section-divider-height"), backgroundColor: css["--section-divider"], marginVertical: px("--section-gap-around") }} /> : null}
      {header ? (
        <>
      <View style={{ paddingHorizontal: px("--phone-body-pad-x") }}>
        <SectionRow title="투자자별 매매동향" first side={<AsOfDateLabel date={latestFlowDate} publishedAsOf={publishedDay} />} />
        {dayFlows.length === 0 ? <Empty title="수급이 없습니다" body="이 종목의 확정 수급이 아직 없어요." /> : null}
        {dayFlows.map((flow) => {
          const amount = Number(flow.netAmount);
          const toneFlow = amount > 0 ? "up" : amount < 0 ? "down" : "flat";
          return (
            <View key={flow.investorType} style={{ flexDirection: "row", alignItems: "center", gap: px("--space-3"), marginBottom: px("--space-3") }}>
              <T size={px("--font-size-body-md")} weight={500} style={{ width: 48 }}>
                {investorLabel(flow.investorType)}
              </T>
              <View style={{ flex: 1, height: px("--flow-track-height"), backgroundColor: css["--flow-track-bg"], borderRadius: px("--radius-full") }}>
                <View
                  style={{
                    width: `${Math.max(6, (Math.abs(amount) / maxFlow) * 100)}%`,
                    height: "100%",
                    borderRadius: px("--radius-full"),
                    backgroundColor: amount >= 0 ? css["--chart-flow-in"] : css["--chart-flow-out"],
                  }}
                />
              </View>
              <ChangeText text={money(flow.netAmount)} tone={toneFlow} />
            </View>
          );
        })}
      </View>
      <View style={{ height: px("--section-divider-height"), backgroundColor: css["--section-divider"], marginVertical: px("--section-gap-around") }} />
      <View style={{ paddingHorizontal: px("--phone-body-pad-x") }}>
        <T size={px("--section-title-size")} weight={700} style={{ marginBottom: px("--space-4") }}>
          공시
        </T>
        {filingItems.length === 0 ? <Empty title="공시가 없습니다" body="저장된 공시 요약이 없어요." /> : null}
        {filingItems.map((filing) => (
          <Card key={filing.title}>
            <View style={{ paddingVertical: px("--filing-padding-y"), paddingHorizontal: px("--space-4"), gap: px("--space-1") }}>
              <T size={px("--font-size-title-sm")} weight={600}>
                {filing.title}
              </T>
              {filing.summary ? (
                <T size={px("--font-size-body-sm")} weight={400} color={css["--text-secondary"]}>
                  {filing.summary}
                </T>
              ) : null}
            </View>
          </Card>
        ))}
      </View>
        </>
      ) : null}
    </Phone>
  );
}

