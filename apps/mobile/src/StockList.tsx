import { router } from "expo-router";
import { useEffect, useState } from "react";
import { View } from "react-native";
import { AsOfDateLabel } from "./AsOfDateLabel";
import { candles, home, stock } from "./api";
import { earliestDate, onOrBeforePublished } from "./asOf";
import { useAuth } from "./auth";
import { direction, money, quoteChange } from "./format";
import { css, px } from "./theme";
import { Card, ChangeText, Skeleton, T } from "./ui";

type Quote = {
  name: string;
  symbol: string;
  close: string | null;
  pct: string | null;
  tradeDate: string | null;
};

const cache = new Map<string, Quote>();

async function loadQuote(token: string, id: string, publishedAsOf: string | null): Promise<Quote> {
  const key = `${id}:${publishedAsOf ?? ""}`;
  const cached = cache.get(key);
  if (cached) return cached;
  const [header, series] = await Promise.all([stock(token, id), candles(token, id, "5D")]);
  const rows = series.rows.filter((row) => onOrBeforePublished(row.date, publishedAsOf));
  const last = rows[rows.length - 1];
  const previous = rows[rows.length - 2];
  const pct =
    last && previous && Number(previous.close) !== 0
      ? String((Number(last.close) - Number(previous.close)) / Number(previous.close))
      : null;
  const quote: Quote = {
    name: header.name,
    symbol: header.symbol,
    close: last?.close ?? null,
    pct,
    tradeDate: last?.date ?? null,
  };
  cache.set(key, quote);
  return quote;
}

async function mapPool<T, R>(items: T[], limit: number, worker: (item: T) => Promise<R>): Promise<R[]> {
  const results = new Array<R>(items.length);
  let cursor = 0;
  async function run() {
    for (;;) {
      const index = cursor;
      cursor += 1;
      const item = items[index];
      if (item === undefined) return;
      results[index] = await worker(item);
    }
  }
  const workers = Math.min(limit, items.length);
  await Promise.all(Array.from({ length: workers }, () => run()));
  return results;
}

export function StockListCard({ stockIds }: { stockIds: string[] }) {
  const { token } = useAuth();
  const [quotes, setQuotes] = useState<Record<string, Quote | null>>({});
  const [publishedAsOf, setPublishedAsOf] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  const idsKey = stockIds.join(",");
  useEffect(() => {
    const ids = idsKey.split(",").filter((id) => id.length > 0);
    if (!token || ids.length === 0) return;
    let cancelled = false;
    setReady(false);
    home(token)
      .then((snapshot) => loadAll(token, ids, snapshot.asOf))
      .catch(() => loadAll(token, ids, null))
      .then((loaded) => {
        if (cancelled || !loaded) return;
        setPublishedAsOf(loaded.publishedAsOf);
        setQuotes(loaded.quotes);
        setReady(true);
      })
      .catch(() => {
        if (!cancelled) setReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, [token, idsKey]);

  const dates = stockIds.map((id) => {
    const quote = quotes[id];
    return quote ? quote.tradeDate : null;
  });

  return (
    <View style={{ gap: px("--space-2") }}>
      <AsOfDateLabel date={earliestDate(dates) ?? publishedAsOf} publishedAsOf={publishedAsOf} align="start" />
      {!ready ? <Skeleton height={72} /> : null}
      {stockIds.map((id) => {
        const quote = quotes[id];
        if (!quote) {
          return ready ? (
            <T key={id} size={px("--font-size-body-sm")} weight={500} color={css["--text-tertiary"]}>
              종목을 불러오지 못했습니다
            </T>
          ) : null;
        }
        const tone = direction(quote.pct);
        return (
          <Card key={id} onPress={() => router.push(`/stock/${id}`)}>
            <View style={{ padding: px("--watchlist-padding-x"), flexDirection: "row", justifyContent: "space-between", gap: px("--space-3") }}>
              <View style={{ flex: 1 }}>
                <T size={px("--font-size-title-sm")} weight={600}>
                  {quote.name}
                </T>
                <T size={px("--font-size-body-sm")} weight={500} color={css["--text-tertiary"]}>
                  {quote.symbol}
                </T>
              </View>
              <View style={{ alignItems: "flex-end" }}>
                <T size={px("--font-size-title-sm")} weight={600} color={tone === "down" ? css["--price-down"] : css["--price-up"]}>
                  {money(quote.close)}
                </T>
                <ChangeText text={quoteChange(quote.close, quote.pct)} tone={tone} />
              </View>
            </View>
          </Card>
        );
      })}
    </View>
  );
}

async function loadAll(token: string, stockIds: string[], publishedAsOf: string | null) {
  const pairs = await mapPool(stockIds, 4, async (id) => {
    try {
      return [id, await loadQuote(token, id, publishedAsOf)] as const;
    } catch {
      return [id, null] as const;
    }
  });
  return { publishedAsOf, quotes: Object.fromEntries(pairs) };
}
