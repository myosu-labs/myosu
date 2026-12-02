import { useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import {
  ApiError,
  Candle,
  Filing,
  Flow,
  Indicator,
  Stock,
  TagDetail,
  candles,
  filings,
  flows,
  indicators,
  stock,
  tags,
} from "../../src/api";
import { useAuth } from "../../src/auth";
import { direction, investorLabel, money, percentLabel, tradeDateLabel } from "../../src/format";
import { ErrorText, Muted, Screen, Title, colors } from "../../src/ui";

function param(value: string | string[] | undefined): string {
  if (typeof value === "string") return value;
  if (Array.isArray(value) && typeof value[0] === "string") return value[0];
  return "";
}

export default function StockScreen() {
  const { token } = useAuth();
  const id = param(useLocalSearchParams().id);
  const [header, setHeader] = useState<Stock | null>(null);
  const [series, setSeries] = useState<Candle[]>([]);
  const [tradeDate, setTradeDate] = useState<string | null>(null);
  const [tagItems, setTagItems] = useState<TagDetail[]>([]);
  const [flowItems, setFlowItems] = useState<Flow[]>([]);
  const [filingItems, setFilingItems] = useState<Filing[]>([]);
  const [indicator, setIndicator] = useState<Indicator | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token || !id) return;
    Promise.all([stock(token, id), candles(token, id), tags(token, id), flows(token, id), filings(token, id), indicators(token, id)])
      .then(([nextHeader, nextCandles, nextTags, nextFlows, nextFilings, nextIndicator]) => {
        setHeader(nextHeader);
        setSeries(nextCandles.closes.slice(-40));
        setTradeDate(nextCandles.tradeDate);
        setTagItems(nextTags);
        setFlowItems(nextFlows.slice(-6));
        setFilingItems(nextFilings);
        setIndicator(nextIndicator);
      })
      .catch((caught: unknown) => setError(caught instanceof ApiError ? caught.message : "종목을 불러오지 못했습니다."));
  }, [token, id]);

  const last = series[series.length - 1];
  const previous = series[series.length - 2];
  const change = last && previous ? String((Number(last.close) - Number(previous.close)) / Number(previous.close)) : null;

  return (
    <Screen>
      <ErrorText message={error} />
      {header ? (
        <>
          <Title>{header.name}</Title>
          <Muted>
            {header.symbol} · {header.market}
            {header.quoteDelaySeconds > 0 ? ` · 무료 시세 ${header.quoteDelaySeconds / 60}분 지연` : ""}
          </Muted>
          <Text style={{ fontSize: 28, fontWeight: "700", color: colors.text }}>{last ? money(last.close) : "—"}</Text>
          <Muted>{tradeDate ? tradeDateLabel(tradeDate) : "종가 기준"}</Muted>
          <Text style={{ color: direction(change) === "up" ? colors.up : direction(change) === "down" ? colors.down : colors.flat }}>
            {direction(change) === "up" ? "▲ " : direction(change) === "down" ? "▼ " : ""}
            {percentLabel(change)}
          </Text>
          <Bars candles={series} />
          <Text style={{ fontSize: 18, fontWeight: "700" }}>태그</Text>
          {tagItems.length === 0 ? <Muted>이 날 붙은 태그가 없습니다.</Muted> : null}
          {tagItems.map((tag) => (
            <View key={tag.label} style={{ gap: 4 }}>
              <Text style={{ color: colors.teal }}>{tag.label}</Text>
              {tag.explanation ? <Muted>{tag.explanation}</Muted> : null}
            </View>
          ))}
          <Text style={{ fontSize: 18, fontWeight: "700" }}>투자자별 순매수</Text>
          {flowItems.map((flow) => (
            <Text key={`${flow.tradeDate}-${flow.investorType}`} style={{ color: colors.text }}>
              {flow.tradeDate} {investorLabel(flow.investorType)} {money(flow.netAmount)}
            </Text>
          ))}
          <Text style={{ fontSize: 18, fontWeight: "700" }}>지표</Text>
          {indicator ? (
            <Muted>
              {tradeDateLabel(indicator.tradeDate)} · MA20 {money(indicator.ma20)} · MA60 {money(indicator.ma60)}
              {indicator.foreignNetBuyStreak != null ? ` · 외국인 순매수 ${indicator.foreignNetBuyStreak}일` : ""}
              {indicator.downWeekStreak != null ? ` · 하락 ${indicator.downWeekStreak}주` : ""}
            </Muted>
          ) : (
            <Muted>지표가 없습니다.</Muted>
          )}
          <Text style={{ fontSize: 18, fontWeight: "700" }}>공시</Text>
          {filingItems.map((filing) => (
            <View key={filing.title} style={{ gap: 4 }}>
              <Text style={{ color: colors.text }}>{filing.title}</Text>
              {filing.summary ? <Muted>{filing.summary}</Muted> : null}
            </View>
          ))}
        </>
      ) : null}
    </Screen>
  );
}

function Bars({ candles }: { candles: Candle[] }) {
  const values = candles.map((candle) => Number(candle.close)).filter((value) => Number.isFinite(value));
  if (values.length === 0) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  return (
    <View style={{ flexDirection: "row", alignItems: "flex-end", height: 120, gap: 2 }}>
      {candles.map((candle) => {
        const height = 16 + ((Number(candle.close) - min) / span) * 100;
        return <View key={candle.date} style={{ flex: 1, height, backgroundColor: colors.teal, borderRadius: 2 }} />;
      })}
    </View>
  );
}
