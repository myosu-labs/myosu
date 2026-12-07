import { router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { AsOfDateLabel } from "../../src/AsOfDateLabel";
import { ApiError, Member, RotationPoint, ThemeCard, ThemePeriod, candles, home, rotation, sectorMembers, tags, themeMembers, themes } from "../../src/api";
import { earliestDate } from "../../src/asOf";
import { useAuth } from "../../src/auth";
import { direction, money, percentLabel, quadrantLabel, signedFlow } from "../../src/format";
import { css, px } from "../../src/theme";
import { Card, Chip, Empty, ErrorText, GlassTrack, IconButton, IconSearch, Loading, Period, Phone, SectionRow, Segment, T } from "../../src/ui";

type SegmentId = "asset" | "theme" | "sector";

const themePeriods: { id: ThemePeriod; label: string }[] = [
  { id: "1W", label: "1주" },
  { id: "1M", label: "1개월" },
  { id: "6M", label: "6개월" },
  { id: "1Y", label: "1년" },
];

export default function ExploreScreen() {
  const { token } = useAuth();
  const [segment, setSegment] = useState<SegmentId>("theme");
  const [period, setPeriod] = useState<ThemePeriod>("1M");
  const [themeItems, setThemeItems] = useState<ThemeCard[]>([]);
  const [points, setPoints] = useState<RotationPoint[]>([]);
  const [selectedTheme, setSelectedTheme] = useState<string | null>(null);
  const [selectedSector, setSelectedSector] = useState<string | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [quotes, setQuotes] = useState<Record<string, { close: string | null; pct: string | null; label: string | null; tradeDate: string | null }>>({});
  const [publishedAsOf, setPublishedAsOf] = useState<string | null>(null);
  const [sectorDate, setSectorDate] = useState<string | null>(null);
  const [membersReady, setMembersReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    if (!token) return;
    setLoading(true);
    Promise.all([themes(token, period), rotation(token), home(token)])
      .then(([nextThemes, nextRotation, nextHome]) => {
        setThemeItems(nextThemes);
        setPoints(nextRotation.points);
        setSectorDate(nextRotation.tradeDate);
        setPublishedAsOf(nextHome.tradeDate);
        setSelectedTheme((current) => current ?? nextThemes.find((item) => item.code === "ai")?.id ?? nextThemes[0]?.id ?? null);
        setSelectedSector((current) => current ?? nextRotation.points[0]?.sectorId ?? null);
        setError(null);
      })
      .catch((caught: unknown) => setError(caught instanceof ApiError ? caught.message : "탐색을 불러오지 못했습니다."))
      .finally(() => setLoading(false));
  }, [token, period]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  useFocusEffect(
    useCallback(() => {
      if (!token) return;
      setMembersReady(false);
      const task =
        segment === "theme" && selectedTheme
          ? themeMembers(token, selectedTheme)
          : segment === "sector" && selectedSector
            ? sectorMembers(token, selectedSector)
            : Promise.resolve([]);
      task
      .then(setMembers)
      .catch(() => setMembers([]))
      .finally(() => setMembersReady(true));
    }, [token, segment, selectedTheme, selectedSector]),
  );

  useEffect(() => {
    if (!token || members.length === 0) return;
    let cancelled = false;
    Promise.all(
      members.slice(0, 8).map(async (member) => {
        try {
          const [series, tagList] = await Promise.all([candles(token, member.stockId, "5D"), tags(token, member.stockId)]);
          const rows = series.rows;
          const last = rows[rows.length - 1];
          const prev = rows[rows.length - 2];
          const pct = last && prev && Number(prev.close) !== 0 ? String((Number(last.close) - Number(prev.close)) / Number(prev.close)) : null;
          return [member.stockId, { close: last?.close ?? null, pct, label: tagList.items[0]?.label ?? null, tradeDate: series.tradeDate }] as const;
        } catch {
          return [member.stockId, { close: null, pct: null, label: null, tradeDate: null }] as const;
        }
      }),
    ).then((pairs) => {
      if (!cancelled) setQuotes(Object.fromEntries(pairs));
    });
    return () => {
      cancelled = true;
    };
  }, [token, members]);

  const selectedName =
    segment === "theme" ? themeItems.find((item) => item.id === selectedTheme)?.name : points.find((point) => point.sectorId === selectedSector)?.name;

  return (
    <Phone
      header={
        <View style={headerStyle}>
        <Segment
          value={segment}
          onChange={(id) => setSegment(id === "asset" || id === "theme" || id === "sector" ? id : "theme")}
          items={[
            { id: "asset", label: "자산" },
            { id: "theme", label: "테마" },
            { id: "sector", label: "섹터" },
          ]}
        />
        <IconButton label="검색" icon={<IconSearch />} onPress={() => router.push("/search")} />
        </View>
      }
    >
      <View style={{ paddingHorizontal: px("--phone-body-pad-x") }}>
        <ErrorText message={error} />
        {loading ? <Loading /> : null}
        {segment === "asset" ? <AssetNote /> : null}
        {segment === "theme" ? (
          <>
            <SectionRow
              title="테마 자금 흐름"
              first
              side={<AsOfDateLabel date={earliestDate(themeItems.map((item) => item.tradeDate))} publishedAsOf={publishedAsOf} />}
            />
            <T size={px("--font-size-body-md")} weight={400} color={css["--text-primary"]} style={{ marginBottom: px("--space-3") }}>
              칸 넓이는 거래대금 비중이고, 색과 숫자는 순유입·순유출입니다.
            </T>
            <View style={{ marginBottom: px("--space-4") }}>
              <GlassTrack>
                {themePeriods.map((item) => (
                  <Period key={item.id} label={item.label} active={period === item.id} onPress={() => setPeriod(item.id)} />
                ))}
              </GlassTrack>
            </View>
            <Treemap items={themeItems} selected={selectedTheme} onSelect={setSelectedTheme} />
          </>
        ) : null}
        {segment === "sector" ? (
          <>
            <SectionRow title="섹터 로테이션" first side={<AsOfDateLabel date={sectorDate} publishedAsOf={publishedAsOf} />} />
            <T size={px("--font-size-body-md")} weight={400} style={{ marginBottom: px("--space-4") }}>
              점은 섹터입니다. 궤적은 아직 없고, 좌표는 최신 행입니다.
            </T>
            <Rrg points={points} selected={selectedSector} onSelect={setSelectedSector} />
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: px("--chip-gap"), marginTop: px("--space-4") }}>
              {points.map((point) => (
                <Chip key={point.sectorId} label={point.name} selected={point.sectorId === selectedSector} onPress={() => setSelectedSector(point.sectorId)} />
              ))}
            </View>
          </>
        ) : null}
        {segment !== "asset" ? (
          <>
            <SectionRow
              title={selectedName ? `${selectedName} · 관련 종목` : "관련 종목"}
              side={<AsOfDateLabel date={earliestDate(members.map((member) => quotes[member.stockId]?.tradeDate))} publishedAsOf={publishedAsOf} />}
            />
            {membersReady && members.length === 0 ? <Empty title="소속 종목이 없습니다" body="이 묶음에 지금 유효한 종목이 없어요." /> : null}
            <Card>
              {members.map((member, index) => {
                const quote = quotes[member.stockId];
                const tone = direction(quote?.pct ?? null);
                const priceColor = tone === "down" ? css["--price-down"] : tone === "up" ? css["--price-up"] : css["--text-primary"];
                return (
                <Pressable
                  key={member.stockId}
                  onPress={() => router.push(`/stock/${member.stockId}`)}
                  style={{
                    minHeight: px("--list-row-min-height"),
                    paddingHorizontal: px("--list-row-padding-x"),
                    paddingVertical: px("--list-row-padding-y"),
                    borderBottomWidth: index === members.length - 1 ? 0 : 1,
                    borderBottomColor: css["--list-row-divider"],
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: px("--list-row-gap"),
                  }}
                >
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: "row", alignItems: "baseline" }}>
                      <T size={px("--font-size-title-sm")} weight={600}>
                        {member.name}
                      </T>
                      <T size={px("--font-size-body-sm")} weight={500} color={css["--text-tertiary"]} style={{ marginLeft: px("--space-1") }}>
                        {member.symbol}
                      </T>
                    </View>
                    {quote?.label ? (
                      <View style={{ marginTop: px("--space-2"), alignSelf: "flex-start" }}>
                        <Chip label={quote.label} />
                      </View>
                    ) : null}
                  </View>
                  {quote?.close ? (
                    <View style={{ alignItems: "flex-end" }}>
                      <T size={px("--font-size-title-sm")} weight={600} color={priceColor}>
                        {money(quote.close)}
                      </T>
                      <T size={px("--font-size-body-sm")} weight={600} color={priceColor}>
                        {percentLabel(quote.pct)}
                      </T>
                    </View>
                  ) : null}
                </Pressable>
                );
              })}
            </Card>
          </>
        ) : null}
      </View>
    </Phone>
  );
}

function AssetNote() {
  return (
    <View>
      <SectionRow title="자산" side="확정 종가" first />
      <T size={px("--font-size-body-md")} weight={400} style={{ marginBottom: px("--space-4") }}>
        금과 비트코인은 출처가 정해지기 전에는 홈 카드에도 없습니다. 코스피, 코스닥, 원/달러는 홈의 오늘 시장에 있습니다.
      </T>
    </View>
  );
}

function Treemap({ items, selected, onSelect }: { items: ThemeCard[]; selected: string | null; onSelect: (id: string) => void }) {
  const weights = items.map((item) => ({ item, weight: Math.max(Number(item.totalAmount ?? item.memberCount) || 1, 1) }));
  const boxes = slice(weights, 0, 0, 100, 100, true);
  const maxFlow = Math.max(...items.map((item) => Math.abs(Number(item.flowAmount ?? 0))), 1);
  return (
    <View style={{ height: px("--theme-map-height-lg"), borderRadius: px("--theme-map-radius"), overflow: "hidden" }}>
      {boxes.map((box) => {
        const flow = Number(box.item.flowAmount ?? 0);
        const strong = Math.abs(flow) / maxFlow > 0.66;
        const mid = Math.abs(flow) / maxFlow > 0.33;
        const background =
          flow > 0 ? (strong ? css["--theme-map-bg-in-strong"] : mid ? css["--theme-map-bg-in-mid"] : css["--theme-map-bg-in-weak"]) : flow < 0 ? (strong ? css["--theme-map-bg-out-strong"] : mid ? css["--theme-map-bg-out-mid"] : css["--theme-map-bg-out-weak"]) : css["--theme-map-bg-flat"];
        const share = box.weight / weights.reduce((sum, row) => sum + row.weight, 0);
        return (
          <Pressable
            key={box.item.id}
            onPress={() => onSelect(box.item.id)}
            style={{
              position: "absolute",
              left: `${box.x}%`,
              top: `${box.y}%`,
              width: `${box.w}%`,
              height: `${box.h}%`,
              backgroundColor: background,
              padding: px("--theme-map-padding"),
              borderWidth: box.item.id === selected ? px("--theme-map-selected-width") : 0,
              borderColor: css["--theme-map-selected"],
            }}
          >
            <T size={px("--font-size-body-sm")} weight={600}>
              {box.item.name}
            </T>
            <T size={px("--font-size-body-sm")} weight={600}>
              {Math.round(share * 100)}%
            </T>
            <T size={px("--font-size-body-sm")} weight={600} color={flow > 0 ? css["--price-up"] : flow < 0 ? css["--price-down"] : css["--text-secondary"]}>
              {signedFlow(box.item.flowAmount)}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

type Box = { item: ThemeCard; weight: number; x: number; y: number; w: number; h: number };

function slice(rows: { item: ThemeCard; weight: number }[], x: number, y: number, w: number, h: number, vertical: boolean): Box[] {
  if (rows.length === 0) return [];
  if (rows.length === 1) {
    const only = rows[0];
    if (!only) return [];
    return [{ ...only, x, y, w, h }];
  }
  const total = rows.reduce((sum, row) => sum + row.weight, 0);
  let acc = 0;
  let index = 1;
  for (let cursor = 0; cursor < rows.length - 1; cursor += 1) {
    acc += rows[cursor]?.weight ?? 0;
    index = cursor + 1;
    if (acc >= total / 2) break;
  }
  const left = rows.slice(0, index);
  const right = rows.slice(index);
  const ratio = left.reduce((sum, row) => sum + row.weight, 0) / total;
  if (vertical) {
    return [...slice(left, x, y, w * ratio, h, false), ...slice(right, x + w * ratio, y, w * (1 - ratio), h, false)];
  }
  return [...slice(left, x, y, w, h * ratio, true), ...slice(right, x, y + h * ratio, w, h * (1 - ratio), true)];
}

function Rrg({ points, selected, onSelect }: { points: RotationPoint[]; selected: string | null; onSelect: (id: string) => void }) {
  return (
    <View style={{ height: px("--rrg-height-lg"), borderRadius: px("--rrg-radius"), overflow: "hidden" }}>
      <View style={{ flex: 1, flexDirection: "row" }}>
        <Quadrant label="개선" color={css["--rrg-improving-bg"]} />
        <Quadrant label="선도" color={css["--rrg-leading-bg"]} />
      </View>
      <View style={{ flex: 1, flexDirection: "row" }}>
        <Quadrant label="침체" color={css["--rrg-lagging-bg"]} />
        <Quadrant label="약화" color={css["--rrg-weakening-bg"]} />
      </View>
      {points.map((point) => {
        const x = clamp(((Number(point.rsRatio ?? 100) - 90) / 20) * 100);
        const y = clamp(100 - ((Number(point.rsMomentum ?? 100) - 90) / 20) * 100);
        return (
          <Pressable key={point.sectorId} onPress={() => onSelect(point.sectorId)} style={{ position: "absolute", left: `${x}%`, top: `${y}%` }}>
            <View style={{ width: px("--rrg-head-size"), height: px("--rrg-head-size"), borderRadius: px("--rrg-head-size"), backgroundColor: point.sectorId === selected ? css["--brand-default"] : css["--rrg-dot"] }} />
            <T size={px("--font-size-body-sm")} weight={600} color={css["--text-primary"]}>
              {point.name} · {quadrantLabel(point.quadrant)}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

function Quadrant({ label, color }: { label: string; color: string }) {
  return (
    <View style={{ flex: 1, backgroundColor: color, padding: px("--space-2") }}>
      <T size={px("--font-size-body-sm")} weight={500} color={css["--rrg-label"]}>
        {label}
      </T>
    </View>
  );
}

function clamp(value: number): number {
  return Math.min(92, Math.max(4, value));
}

const headerStyle = {
  height: px("--phone-header-height"),
  paddingHorizontal: px("--phone-header-pad-x"),
  flexDirection: "row" as const,
  alignItems: "center" as const,
  gap: px("--space-3"),
};
