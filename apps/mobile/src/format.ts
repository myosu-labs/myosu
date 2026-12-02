export function asOfLabel(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "종가 기준";
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Seoul",
    month: "numeric",
    day: "numeric",
  }).formatToParts(date);
  const month = parts.find((part) => part.type === "month")?.value ?? "";
  const day = parts.find((part) => part.type === "day")?.value ?? "";
  return `${month}/${day} 종가 기준`;
}

export function tradeDateLabel(isoDate: string): string {
  const [year, month, day] = isoDate.split("-");
  if (!year || !month || !day) return "종가 기준";
  return `${Number(month)}/${Number(day)} 종가 기준`;
}

export function percentLabel(raw: string | null): string {
  if (raw == null) return "—";
  const value = Number(raw);
  if (!Number.isFinite(value)) return raw;
  const points = value * 100;
  const sign = points > 0 ? "+" : "";
  return `${sign}${points.toFixed(2)}%`;
}

export function direction(raw: string | null): "up" | "down" | "flat" {
  if (raw == null) return "flat";
  const value = Number(raw);
  if (!Number.isFinite(value) || value === 0) return "flat";
  return value > 0 ? "up" : "down";
}

export function money(raw: string | null): string {
  if (raw == null) return "—";
  const value = Number(raw);
  if (!Number.isFinite(value)) return raw;
  return new Intl.NumberFormat("ko-KR", { maximumFractionDigits: 2 }).format(value);
}

function absDelta(value: string | null, pct: string | null): number | null {
  if (value == null || pct == null) return null;
  const latest = Number(value);
  const ratio = Number(pct);
  if (!Number.isFinite(latest) || !Number.isFinite(ratio) || ratio === -1) return null;
  return latest - latest / (1 + ratio);
}

export function marketChange(value: string | null, pct: string | null): string {
  const delta = absDelta(value, pct);
  const ratio = pct == null ? null : Number(pct);
  if (delta == null || ratio == null || !Number.isFinite(ratio)) return percentLabel(pct);
  const sign = delta > 0 ? "+" : delta < 0 ? "−" : "";
  const pctSign = ratio > 0 ? "+" : ratio < 0 ? "−" : "";
  const amount = new Intl.NumberFormat("ko-KR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Math.abs(delta));
  return `${sign}${amount} · ${pctSign}${Math.abs(ratio * 100).toFixed(2)}%`;
}

export function quoteChange(close: string | null, pct: string | null): string {
  const tone = direction(pct);
  const arrow = tone === "up" ? "▲ " : tone === "down" ? "▼ " : "";
  const delta = absDelta(close, pct);
  const ratio = pct == null ? null : Number(pct);
  if (delta == null || ratio == null || !Number.isFinite(ratio)) return `${arrow}${percentLabel(pct)}`;
  return `${arrow}${money(String(Math.abs(delta)))} (${Math.abs(ratio * 100).toFixed(2)}%)`;
}

export function investorLabel(type: string): string {
  if (type === "individual") return "개인";
  if (type === "foreign") return "외국인";
  if (type === "institution") return "기관";
  return type;
}

export function quadrantLabel(code: string | null): string {
  if (code === "leading") return "선도";
  if (code === "weakening") return "약화";
  if (code === "lagging") return "침체";
  if (code === "improving") return "개선";
  return "—";
}
