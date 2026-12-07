// react-native-svg's class components do not match this app's React 19 JSX types.
// @ts-nocheck
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from "react-native-svg";
import { css, px } from "./theme";

type IconProps = { color?: string; size?: number };

export function IconHome({ color = css["--icon-default"], size = px("--icon-xl") }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 22 22" fill="none">
      <Path d="M3.5 10.2 11 3.8l7.5 6.4V18a1.2 1.2 0 0 1-1.2 1.2H4.7A1.2 1.2 0 0 1 3.5 18V10.2Z" stroke={color} strokeWidth={1.5} strokeLinejoin="round" />
      <Path d="M8.5 19.2v-5.2h5v5.2" stroke={color} strokeWidth={1.5} strokeLinejoin="round" />
    </Svg>
  );
}

export function IconExplore({ color = css["--icon-default"], size = px("--icon-xl") }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 22 22" fill="none">
      <Circle cx="11" cy="11" r="7.2" stroke={color} strokeWidth={1.5} />
      <Path d="M11 3.8v14.4M3.8 11h14.4" stroke={color} strokeWidth={1.5} />
      <Path d="M5.6 6.8c1.6 1.2 3.4 1.8 5.4 1.8s3.8-.6 5.4-1.8M5.6 15.2c1.6-1.2 3.4-1.8 5.4-1.8s3.8.6 5.4 1.8" stroke={color} strokeWidth={1.5} />
    </Svg>
  );
}

export function IconChat({ color = css["--icon-default"], size = px("--icon-xl") }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 22 22" fill="none">
      <Path d="M5 16.5 3.8 19l3.2-.8" stroke={color} strokeWidth={1.5} strokeLinejoin="round" />
      <Path d="M6.4 15.7A6.8 6.8 0 1 1 16 16.4l2.2 2.1-3-.6" stroke={color} strokeWidth={1.5} strokeLinejoin="round" />
    </Svg>
  );
}

export function IconStar({ color = css["--icon-default"], size = px("--icon-xl") }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 22 22" fill="none">
      <Path d="M11 3.5 12.4 8h4.8l-3.9 3 1.5 4.6L11 13.3 7.2 15.6 8.7 11l-3.9-3h4.8L11 3.5Z" stroke={color} strokeWidth={1.5} strokeLinejoin="round" />
    </Svg>
  );
}

export function IconBell({ color = css["--icon-default"], size = px("--icon-sm") }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 16 16" fill="none">
      <Path d="M8 1.8c-2.2 0-4 1.7-4 4.1v1.4c0 .5-.2 1-.6 1.4L2.3 10c-.4.4-.1 1.1.5 1.1h10.4c.6 0 .9-.7.5-1.1l-1.1-1.3c-.4-.4-.6-.9-.6-1.4V5.9c0-2.4-1.8-4.1-4-4.1Z" stroke={color} strokeWidth={1.3} strokeLinejoin="round" />
      <Path d="M6.4 11.1c.3 1 1.2 1.6 1.6 1.6s1.3-.6 1.6-1.6" stroke={color} strokeWidth={1.3} strokeLinecap="round" />
    </Svg>
  );
}

export function IconSearch({ color = css["--icon-default"], size = px("--icon-sm") }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 16 16" fill="none">
      <Circle cx="7" cy="7" r="4.4" stroke={color} strokeWidth={1.4} />
      <Path d="M10.4 10.4 13.2 13.2" stroke={color} strokeWidth={1.4} strokeLinecap="round" />
    </Svg>
  );
}

export function IconBack({ color = css["--fab-icon"], size = px("--fab-icon-size") }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 18 18" fill="none">
      <Path d="M11.5 3.5 6 9l5.5 5.5" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function IconPlus({ color = css["--icon-default"], size = px("--icon-sm") }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 16 16" fill="none">
      <Path d="M8 3.5v9M3.5 8h9" stroke={color} strokeWidth={1.6} strokeLinecap="round" />
    </Svg>
  );
}

export function IconArrow({ color = css["--island-cta-text"], size = px("--icon-md") }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 18 18" fill="none">
      <Path d="M3.5 9h11M10 5l4.5 4-4.5 4" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function Sparkline({ values, up }: { values: number[]; up: boolean }) {
  const width = px("--spark-width");
  const height = px("--spark-height");
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const coords = values.map((value, index) => {
    const x = (index / (values.length - 1)) * (width - 3) + 1.5;
    const y = height - 3 - ((value - min) / span) * (height - 6);
    return `${x.toFixed(2)} ${y.toFixed(2)}`;
  });
  const split = Math.max(1, coords.length - 3);
  const color = up ? css["--price-up"] : css["--price-down"];
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
      <Path d={`M${coords.slice(0, split).join(" L")}`} stroke={color} strokeWidth={1.5} fill="none" opacity={0.45} />
      <Path d={`M${coords.slice(split - 1).join(" L")}`} stroke={color} strokeWidth={1.5} fill="none" />
    </Svg>
  );
}

const overlays = [
  { window: 20, color: "--chart-ma20" as const },
  { window: 60, color: "--chart-ma60" as const },
];

export function MiniChart({
  rows,
  movingAverages = true,
}: {
  rows: { date: string; open: number; high: number; low: number; close: number }[];
  movingAverages?: boolean;
}) {
  const width = 358;
  const height = px("--chart-plot-height");
  if (rows.length === 0) return null;
  const lows = rows.map((row) => row.low);
  const highs = rows.map((row) => row.high);
  const min = Math.min(...lows);
  const max = Math.max(...highs);
  const span = max - min || 1;
  const plotTop = 12;
  const plotBottom = height - 28;
  const yOf = (value: number) => plotTop + (1 - (value - min) / span) * (plotBottom - plotTop);
  const slot = (width - 56) / rows.length;
  const bodyWidth = Math.max(3, Math.min(8, slot * 0.62));
  const closes = rows.map((row) => row.close);
  const closePath = rows
    .map((row, index) => `${index === 0 ? "M" : "L"}${(48 + index * slot).toFixed(2)} ${yOf(row.close).toFixed(2)}`)
    .join(" ");
  const lastUp = rows[rows.length - 1].close >= rows[0].close;
  const maPaths = movingAverages ? overlays.map((overlay) => {
    const ma = movingAverage(closes, overlay.window);
    return {
      color: css[overlay.color],
      d: ma
        .map((value, index) => (value == null ? null : `${index === 0 || ma[index - 1] == null ? "M" : "L"}${(48 + index * slot).toFixed(2)} ${yOf(value).toFixed(2)}`))
        .filter((part): part is string => part != null)
        .join(" "),
    };
  }) : [];
  const months: { label: string; index: number }[] = [];
  rows.forEach((row, index) => {
    const month = Number(row.date.slice(5, 7));
    const label = `${month}월`;
    if (!Number.isFinite(month) || months.some((item) => item.label === label)) return;
    months.push({ label, index });
  });
  return (
    <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`}>
      {[0, 0.5, 1].map((step) => {
        const y = plotTop + step * (plotBottom - plotTop);
        const label = Math.round(max - span * step).toLocaleString("ko-KR");
        return (
          <G key={step}>
            <Line x1={44} y1={y} x2={width - 8} y2={y} stroke={css["--chart-grid"]} strokeWidth={1} />
            <SvgText x={2} y={y + 4} fill={css["--chart-axis"]} fontSize={11} fontFamily="Pretendard-Regular">
              {label}
            </SvgText>
          </G>
        );
      })}
      <Path d={closePath} stroke={lastUp ? css["--chart-up-body"] : css["--chart-down-body"]} strokeWidth={1.75} fill="none" />
      {maPaths.map((path) => (
        <Path key={path.color} d={path.d} stroke={path.color} strokeWidth={1.25} fill="none" />
      ))}
      {rows.map((row, index) => {
        const x = 48 + index * slot;
        const up = row.close >= row.open;
        const color = up ? css["--chart-up-body"] : css["--chart-down-body"];
        const top = yOf(Math.max(row.open, row.close));
        const body = Math.abs(yOf(row.open) - yOf(row.close));
        const wick = Math.abs(yOf(row.high) - yOf(row.low));
        if (rows.length > 4 && body < 5 && wick < 8) return null;
        return <Candle key={index} x={x} color={color} high={yOf(row.high)} low={yOf(row.low)} top={top} body={Math.max(body, 2)} bodyWidth={bodyWidth} />;
      })}
      {months.map((month) => (
        <SvgText
          key={month.label}
          x={48 + month.index * slot}
          y={height - 6}
          fill={css["--chart-axis"]}
          fontSize={11}
          fontFamily="Pretendard-Regular"
          textAnchor="middle"
        >
          {month.label}
        </SvgText>
      ))}
    </Svg>
  );
}

export function StatusGlyphs() {
  const color = css["--text-primary"];
  return (
    <Svg width={72} height={14} viewBox="0 0 68 14">
      <Rect x="0" y="8" width="3" height="5" rx="0.6" fill={color} />
      <Rect x="4.5" y="5.5" width="3" height="7.5" rx="0.6" fill={color} />
      <Rect x="9" y="3" width="3" height="10" rx="0.6" fill={color} />
      <Rect x="13.5" y="1" width="3" height="12" rx="0.6" fill={color} />
      <Path d="M24 9.2a6.2 6.2 0 0 1 6.2-3.2 6.2 6.2 0 0 1 6.2 3.2" stroke={color} strokeWidth={1.4} fill="none" strokeLinecap="round" />
      <Path d="M26.6 10.6a3.8 3.8 0 0 1 3.6-2.2 3.8 3.8 0 0 1 3.6 2.2" stroke={color} strokeWidth={1.4} fill="none" strokeLinecap="round" />
      <Circle cx="30.2" cy="12.2" r="1.1" fill={color} />
      <Rect x="42.5" y="2" width="21" height="10" rx="2.2" stroke={color} strokeWidth={1} fill="none" />
      <Rect x="44.5" y="3.6" width="15" height="6.8" rx="1.2" fill={color} />
      <Path d="M65 5.2v3.6c.9-.4.9-3.2 0-3.6Z" fill={color} />
    </Svg>
  );
}

function Candle({
  x,
  color,
  high,
  low,
  top,
  body,
  bodyWidth,
}: {
  x: number;
  color: string;
  high: number;
  low: number;
  top: number;
  body: number;
  bodyWidth: number;
}) {
  return (
    <>
      <Path d={`M${x} ${high} L${x} ${low}`} stroke={color} strokeWidth={1.25} />
      <Rect x={x - bodyWidth / 2} y={top} width={bodyWidth} height={body} fill={color} />
    </>
  );
}

function movingAverage(values: number[], window: number): Array<number | null> {
  return values.map((_, index) => {
    if (index + 1 < window) return null;
    const slice = values.slice(index + 1 - window, index + 1);
    return slice.reduce((sum, value) => sum + value, 0) / window;
  });
}
