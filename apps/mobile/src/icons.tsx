// react-native-svg's class components do not match this app's React 19 JSX types.
// @ts-nocheck
import Svg, { Circle, Path, Rect } from "react-native-svg";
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

export function MiniChart({ rows }: { rows: { open: number; high: number; low: number; close: number }[] }) {
  const width = 358;
  const height = px("--chart-plot-height");
  if (rows.length === 0) return null;
  const lows = rows.map((row) => row.low);
  const highs = rows.map((row) => row.high);
  const min = Math.min(...lows);
  const max = Math.max(...highs);
  const span = max - min || 1;
  const yOf = (value: number) => 12 + (1 - (value - min) / span) * (height - 28);
  const slot = (width - 48) / rows.length;
  const bodyWidth = Math.max(4, Math.min(10, slot * 0.62));
  const ma = movingAverage(rows.map((row) => row.close), 20);
  const maPath = ma
    .map((value, index) => (value == null ? null : `${index === 0 ? "M" : "L"}${(48 + index * slot).toFixed(2)} ${yOf(value).toFixed(2)}`))
    .filter((part): part is string => part != null)
    .join(" ");
  return (
    <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`}>
      <Path d={maPath} stroke={css["--chart-ma20"]} strokeWidth={1.25} fill="none" />
      {rows.map((row, index) => {
        const x = 48 + index * slot;
        const up = row.close >= row.open;
        const color = up ? css["--chart-up-body"] : css["--chart-down-body"];
        const top = yOf(Math.max(row.open, row.close));
        const body = Math.max(7, Math.abs(yOf(row.open) - yOf(row.close)));
        return (
          <ReactFragment key={index} x={x} color={color} high={yOf(row.high)} low={yOf(row.low)} top={top} body={body} bodyWidth={bodyWidth} />
        );
      })}
    </Svg>
  );
}

function ReactFragment({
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
