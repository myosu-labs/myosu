export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const baseUrl = process.env.EXPO_PUBLIC_API_BASE_URL ?? "http://localhost:8080";
const stockIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isStockId(id: string): boolean {
  return stockIdPattern.test(id);
}

export function requireStockId(id: string): string {
  if (!isStockId(id)) throw new ApiError(422, "validation", "종목 id는 UUID입니다.");
  return id;
}

type Refresh = () => Promise<string | null>;
let refresh: Refresh | null = null;

export function setRefreshHandler(next: Refresh | null) {
  refresh = next;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requiredString(record: Record<string, unknown>, key: string): string {
  const value = record[key];
  if (typeof value !== "string") {
    throw new ApiError(500, "invalid", "응답 형식이 올바르지 않습니다.");
  }
  return value;
}

function nullableString(record: Record<string, unknown>, key: string): string | null {
  if (!Object.prototype.hasOwnProperty.call(record, key)) {
    throw new ApiError(500, "invalid", "응답 형식이 올바르지 않습니다.");
  }
  return optionalString(record, key);
}

function optionalString(record: Record<string, unknown>, key: string): string | null {
  const value = record[key];
  if (value == null) return null;
  if (typeof value !== "string") {
    throw new ApiError(500, "invalid", "응답 형식이 올바르지 않습니다.");
  }
  return value;
}

function requiredNumber(record: Record<string, unknown>, key: string): number {
  const value = record[key];
  if (typeof value !== "number") {
    throw new ApiError(500, "invalid", "응답 형식이 올바르지 않습니다.");
  }
  return value;
}

function stringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string");
}

function records(value: unknown): Record<string, unknown>[] {
  if (!Array.isArray(value)) throw new ApiError(500, "invalid", "응답 형식이 올바르지 않습니다.");
  return value.map((item) => {
    if (!isRecord(item)) throw new ApiError(500, "invalid", "응답 형식이 올바르지 않습니다.");
    return item;
  });
}

async function request(path: string, init: RequestInit, token: string | null, allowRefresh: boolean): Promise<unknown> {
  const headers = new Headers(init.headers);
  headers.set("Accept", "application/json");
  if (init.body != null) headers.set("Content-Type", "application/json");
  if (token) headers.set("Authorization", `Bearer ${token}`);
  const response = await fetch(`${baseUrl}${path}`, { ...init, headers });
  if (response.status === 401 && allowRefresh && token && refresh) {
    const next = await refresh();
    if (next) return request(path, init, next, false);
  }
  if (response.status === 204) return null;
  const text = await response.text();
  let body: unknown = null;
  if (text) {
    try {
      body = JSON.parse(text) as unknown;
    } catch {
      throw new ApiError(response.status, "invalid", "응답을 읽지 못했습니다.");
    }
  }
  if (!response.ok) {
    const code = isRecord(body) && typeof body.code === "string" ? body.code : "error";
    const message = isRecord(body) && typeof body.message === "string" ? body.message : "요청에 실패했습니다.";
    throw new ApiError(response.status, code, message);
  }
  return body;
}

export type Session = {
  accessToken: string;
  refreshToken: string;
  sessionId: string;
};

export type Me = {
  id: string;
  email: string;
  displayName: string | null;
  onboarded: boolean;
  investmentStyle: string | null;
  themeIds: string[];
};

export type MarketCard = {
  assetCode: string;
  name: string;
  value: string | null;
  changePct: string | null;
};

export type WatchItem = {
  stockId: string;
  symbol: string;
  market: string;
  name: string;
  lastClose: string | null;
  changePct: string | null;
  tradeDate: string | null;
};

export type TagChip = {
  stockId: string;
  symbol: string;
  name: string;
  label: string;
  tradeDate: string;
  explanation: string | null;
  corrected: boolean;
};

export type Home = {
  asOf: string;
  tradeDate: string;
  marketSummary: MarketCard[];
  watchlistId: string;
  items: WatchItem[];
  newTags: TagChip[];
};

export type Stock = {
  id: string;
  market: string;
  symbol: string;
  name: string;
  currency: string;
  quoteDelaySeconds: number;
  tradeDate: string | null;
  lastClose: string | null;
  previousClose: string | null;
};

export type StockSearchHit = {
  id: string;
  market: string;
  symbol: string;
  name: string;
  tradeDate: string | null;
  lastClose: string | null;
};

export type Candle = { date: string; open: string; high: string; low: string; close: string };

export type TagEvidence = {
  streakDays?: number | null;
  streakWeeks?: number | null;
  lastTradeDate?: string | null;
};

export type TagDetail = {
  tagCode: string;
  label: string;
  tradeDate: string;
  ruleVersion: number;
  explanation: string | null;
  corrected: boolean;
  evidence: TagEvidence;
};

export type TagList = { tradeDate: string; items: TagDetail[] };

export type Flow = { tradeDate: string; investorType: string; netAmount: string };

export type Filing = { title: string; summary: string | null };

export type Indicator = {
  tradeDate: string;
  ma20: string | null;
  ma60: string | null;
  foreignNetBuyStreak: number | null;
  downWeekStreak: number | null;
};

export type ThemePeriod = "1D" | "1W" | "1M" | "3M" | "6M" | "1Y";

export type ThemeCard = {
  id: string;
  code: string;
  name: string;
  tradeDate: string;
  flowAmount: string | null;
  totalAmount: string | null;
  memberCount: number;
};

export type ThemeDetail = ThemeCard & { description: string | null; tradeDate: string };

export type Member = { stockId: string; symbol: string; name: string };

export type RotationPoint = {
  sectorId: string;
  name: string;
  quadrant: string | null;
  rsRatio: string | null;
  rsMomentum: string | null;
};

export type Rotation = {
  tradeDate: string;
  points: RotationPoint[];
};

function parseSession(body: unknown): Session {
  if (!isRecord(body)) throw new ApiError(500, "invalid", "응답 형식이 올바르지 않습니다.");
  return {
    accessToken: requiredString(body, "accessToken"),
    refreshToken: requiredString(body, "refreshToken"),
    sessionId: requiredString(body, "sessionId"),
  };
}

export function signup(email: string, password: string, displayName: string) {
  return request(
    "/v1/auth/signups",
    { method: "POST", body: JSON.stringify({ email, password, displayName: displayName || undefined }) },
    null,
    false,
  ).then(parseSession);
}

export function login(email: string, password: string) {
  return request("/v1/auth/sessions", { method: "POST", body: JSON.stringify({ email, password }) }, null, false).then(parseSession);
}

export function refreshSession(refreshToken: string) {
  return request("/v1/auth/sessions/refresh", { method: "POST", body: JSON.stringify({ refreshToken }) }, null, false).then(
    parseSession,
  );
}

export function logout(token: string) {
  return request("/v1/auth/sessions/current", { method: "DELETE" }, token, false);
}

export type ChatStatus = "pending" | "completed" | "failed";

export type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  status: ChatStatus;
  text: string;
  components: unknown[];
  createdAt: string;
};

export type ChatAccepted = {
  userMessage: ChatMessage;
  assistantMessage: ChatMessage;
};

export async function createChatSession(token: string): Promise<string> {
  const body = await request("/v1/chat/sessions", { method: "POST", body: JSON.stringify({}) }, token, true);
  if (!isRecord(body)) throw new ApiError(500, "invalid", "응답 형식이 올바르지 않습니다.");
  return requiredString(body, "id");
}

export async function sendChatMessage(token: string, sessionId: string, text: string, idempotencyKey: string): Promise<ChatAccepted> {
  const body = await request(
    `/v1/chat/sessions/${sessionId}/messages`,
    { method: "POST", body: JSON.stringify({ text }), headers: { "Idempotency-Key": idempotencyKey } },
    token,
    true,
  );
  if (!isRecord(body)) throw new ApiError(500, "invalid", "응답 형식이 올바르지 않습니다.");
  return {
    userMessage: parseChatMessage(body.userMessage),
    assistantMessage: parseChatMessage(body.assistantMessage),
  };
}

export async function getChatMessage(token: string, sessionId: string, messageId: string): Promise<ChatMessage> {
  const body = await request(`/v1/chat/sessions/${sessionId}/messages/${messageId}`, { method: "GET" }, token, true);
  return parseChatMessage(body);
}

function parseChatMessage(value: unknown): ChatMessage {
  if (!isRecord(value)) throw new ApiError(500, "invalid", "응답 형식이 올바르지 않습니다.");
  const status = requiredString(value, "status");
  if (status !== "pending" && status !== "completed" && status !== "failed") {
    throw new ApiError(500, "invalid", "응답 형식이 올바르지 않습니다.");
  }
  const role = requiredString(value, "role") === "user" ? "user" : "assistant";
  return {
    id: requiredString(value, "id"),
    role,
    status,
    text: typeof value.text === "string" ? value.text : "",
    components: Array.isArray(value.components) ? value.components : [],
    createdAt: requiredString(value, "createdAt"),
  };
}

export async function me(token: string): Promise<Me> {
  const body = await request("/v1/me", { method: "GET" }, token, true);
  if (!isRecord(body)) throw new ApiError(500, "invalid", "응답 형식이 올바르지 않습니다.");
  return {
    id: requiredString(body, "id"),
    email: requiredString(body, "email"),
    displayName: optionalString(body, "displayName"),
    onboarded: body.onboarded === true,
    investmentStyle: optionalString(body, "investmentStyle"),
    themeIds: stringList(body.themeIds),
  };
}

export async function saveOnboarding(token: string, investmentStyle: string, themeIds: string[]): Promise<Me> {
  const body = await request(
    "/v1/me/onboarding",
    { method: "PUT", body: JSON.stringify({ investmentStyle: investmentStyle || undefined, themeIds }) },
    token,
    true,
  );
  if (!isRecord(body)) throw new ApiError(500, "invalid", "응답 형식이 올바르지 않습니다.");
  return {
    id: requiredString(body, "id"),
    email: requiredString(body, "email"),
    displayName: optionalString(body, "displayName"),
    onboarded: body.onboarded === true,
    investmentStyle: optionalString(body, "investmentStyle"),
    themeIds,
  };
}

export async function home(token: string): Promise<Home> {
  const body = await request("/v1/home", { method: "GET" }, token, true);
  if (!isRecord(body) || !isRecord(body.watchlist)) throw new ApiError(500, "invalid", "응답 형식이 올바르지 않습니다.");
  return {
    asOf: requiredString(body, "asOf"),
    tradeDate: requiredString(body, "tradeDate"),
    marketSummary: records(body.marketSummary).map((card) => ({
      assetCode: requiredString(card, "assetCode"),
      name: requiredString(card, "name"),
      value: optionalString(card, "value"),
      changePct: optionalString(card, "changePct"),
    })),
    watchlistId: requiredString(body.watchlist, "id"),
    items: records(body.watchlist.items).map(parseWatchItem),
    newTags: records(body.newTags).map((tag) => ({
      stockId: requiredString(tag, "stockId"),
      symbol: requiredString(tag, "symbol"),
      name: requiredString(tag, "name"),
      label: requiredString(tag, "label"),
      tradeDate: requiredString(tag, "tradeDate"),
      explanation: optionalString(tag, "explanation"),
      corrected: requiredBoolean(tag, "corrected"),
    })),
  };
}

function parseWatchItem(item: Record<string, unknown>): WatchItem {
  return {
    stockId: requiredString(item, "stockId"),
    symbol: requiredString(item, "symbol"),
    market: requiredString(item, "market"),
    name: requiredString(item, "name"),
    lastClose: optionalString(item, "lastClose"),
    changePct: optionalString(item, "changePct"),
    tradeDate: nullableString(item, "tradeDate"),
  };
}

function requiredBoolean(record: Record<string, unknown>, key: string): boolean {
  const value = record[key];
  if (typeof value !== "boolean") throw new ApiError(500, "invalid", "응답 형식이 올바르지 않습니다.");
  return value;
}

export async function addWatchItem(token: string, watchlistId: string, stockId: string) {
  await request(`/v1/watchlists/${watchlistId}/items`, { method: "POST", body: JSON.stringify({ stockId }) }, token, true);
}

export async function removeWatchItem(token: string, watchlistId: string, stockId: string) {
  await request(`/v1/watchlists/${watchlistId}/items/${stockId}`, { method: "DELETE" }, token, true);
}

export async function stockBySymbol(token: string, market: string, symbol: string): Promise<Stock> {
  const body = await request(`/v1/markets/${market}/stocks/${encodeURIComponent(symbol)}`, { method: "GET" }, token, true);
  return parseStock(body);
}

export async function stock(token: string, id: string): Promise<Stock> {
  const body = await request(`/v1/stocks/${requireStockId(id)}`, { method: "GET" }, token, true);
  return parseStock(body);
}

function parseStock(body: unknown): Stock {
  if (!isRecord(body)) throw new ApiError(500, "invalid", "응답 형식이 올바르지 않습니다.");
  return {
    id: requiredString(body, "id"),
    market: requiredString(body, "market"),
    symbol: requiredString(body, "symbol"),
    name: requiredString(body, "name"),
    currency: requiredString(body, "currency"),
    quoteDelaySeconds: requiredNumber(body, "quoteDelaySeconds"),
    tradeDate: nullableString(body, "tradeDate"),
    lastClose: nullableString(body, "lastClose"),
    previousClose: nullableString(body, "previousClose"),
  };
}

export async function searchStocks(token: string, query: string): Promise<StockSearchHit[]> {
  const body = await request(`/v1/stocks/search?q=${encodeURIComponent(query)}`, { method: "GET" }, token, true);
  if (!isRecord(body)) throw new ApiError(500, "invalid", "응답 형식이 올바르지 않습니다.");
  return records(body.items).slice(0, 20).map((item) => ({
    id: requiredString(item, "id"),
    market: requiredString(item, "market"),
    symbol: requiredString(item, "symbol"),
    name: requiredString(item, "name"),
    tradeDate: nullableString(item, "tradeDate"),
    lastClose: nullableString(item, "lastClose"),
  }));
}

export async function candles(
  token: string,
  id: string,
  range = "3M",
  interval: "1d" | "1w" = "1d",
): Promise<{ rows: Candle[]; tradeDate: string | null }> {
  const body = await request(`/v1/stocks/${requireStockId(id)}/candles?interval=${interval}&range=${range}`, { method: "GET" }, token, true);
  if (!isRecord(body)) throw new ApiError(500, "invalid", "응답 형식이 올바르지 않습니다.");
  const rows = records(body.candles).map((row) => ({
    date: requiredString(row, "date"),
    open: requiredString(row, "open"),
    high: requiredString(row, "high"),
    low: requiredString(row, "low"),
    close: requiredString(row, "close"),
  }));
  return { rows, tradeDate: nullableString(body, "tradeDate") };
}

export async function tags(token: string, id: string): Promise<TagList> {
  const body = await request(`/v1/stocks/${requireStockId(id)}/tags`, { method: "GET" }, token, true);
  if (!isRecord(body)) throw new ApiError(500, "invalid", "응답 형식이 올바르지 않습니다.");
  return {
    tradeDate: requiredString(body, "tradeDate"),
    items: records(body.items).map((item) => ({
      tagCode: requiredString(item, "tagCode"),
      label: requiredString(item, "label"),
      tradeDate: requiredString(item, "tradeDate"),
      ruleVersion: requiredNumber(item, "ruleVersion"),
      explanation: optionalString(item, "explanation"),
      corrected: item.corrected === true,
      evidence: parseEvidence(item.evidence),
    })),
  };
}

function parseEvidence(value: unknown): TagEvidence {
  if (!isRecord(value)) return {};
  const evidence: TagEvidence = {};
  if ("streakDays" in value) evidence.streakDays = value.streakDays === null || typeof value.streakDays === "number" ? value.streakDays : null;
  if ("streakWeeks" in value) evidence.streakWeeks = value.streakWeeks === null || typeof value.streakWeeks === "number" ? value.streakWeeks : null;
  if ("lastTradeDate" in value) {
    evidence.lastTradeDate = value.lastTradeDate === null || typeof value.lastTradeDate === "string" ? value.lastTradeDate : null;
  }
  return evidence;
}

export async function flows(token: string, id: string): Promise<Flow[]> {
  const body = await request(`/v1/stocks/${requireStockId(id)}/investor-flows`, { method: "GET" }, token, true);
  if (!isRecord(body)) throw new ApiError(500, "invalid", "응답 형식이 올바르지 않습니다.");
  return records(body.items).map((item) => ({
    tradeDate: requiredString(item, "tradeDate"),
    investorType: requiredString(item, "investorType"),
    netAmount: requiredString(item, "netAmount"),
  }));
}

export async function filings(token: string, id: string): Promise<Filing[]> {
  const body = await request(`/v1/stocks/${requireStockId(id)}/filings`, { method: "GET" }, token, true);
  if (!isRecord(body)) throw new ApiError(500, "invalid", "응답 형식이 올바르지 않습니다.");
  return records(body.items).map((item) => ({
    title: requiredString(item, "title"),
    summary: optionalString(item, "summary"),
  }));
}

export async function indicators(token: string, id: string, interval: "1d" | "1w" = "1d"): Promise<Indicator | null> {
  const body = await request(`/v1/stocks/${requireStockId(id)}/indicators?interval=${interval}`, { method: "GET" }, token, true);
  if (!isRecord(body)) throw new ApiError(500, "invalid", "응답 형식이 올바르지 않습니다.");
  const rows = records(body.items);
  const last = rows[rows.length - 1];
  if (!last) return null;
  return {
    tradeDate: requiredString(last, "tradeDate"),
    ma20: optionalString(last, "ma20"),
    ma60: optionalString(last, "ma60"),
    foreignNetBuyStreak: typeof last.foreignNetBuyStreak === "number" ? last.foreignNetBuyStreak : null,
    downWeekStreak: typeof last.downWeekStreak === "number" ? last.downWeekStreak : null,
  };
}

export async function themes(token: string, period: ThemePeriod = "1M"): Promise<ThemeCard[]> {
  const body = await request(`/v1/themes?market=KR&period=${period}`, { method: "GET" }, token, true);
  if (!isRecord(body)) throw new ApiError(500, "invalid", "응답 형식이 올바르지 않습니다.");
  return records(body.items).map(parseTheme);
}

export async function theme(token: string, id: string, period: ThemePeriod = "1M"): Promise<ThemeDetail> {
  const body = await request(`/v1/themes/${id}?period=${period}`, { method: "GET" }, token, true);
  if (!isRecord(body)) throw new ApiError(500, "invalid", "응답 형식이 올바르지 않습니다.");
  return { ...parseTheme(body), description: optionalString(body, "description"), tradeDate: requiredString(body, "tradeDate") };
}

function parseTheme(item: Record<string, unknown>): ThemeCard {
  return {
    id: requiredString(item, "id"),
    code: requiredString(item, "code"),
    name: requiredString(item, "name"),
    tradeDate: requiredString(item, "tradeDate"),
    flowAmount: optionalString(item, "flowAmount"),
    totalAmount: optionalString(item, "totalAmount"),
    memberCount: requiredNumber(item, "memberCount"),
  };
}

export async function themeMembers(token: string, id: string): Promise<Member[]> {
  const body = await request(`/v1/themes/${id}/members`, { method: "GET" }, token, true);
  if (!isRecord(body)) throw new ApiError(500, "invalid", "응답 형식이 올바르지 않습니다.");
  return records(body.items).map(parseMember);
}

export async function rotation(token: string): Promise<Rotation> {
  const body = await request("/v1/rotation?universe=KR&period=1M", { method: "GET" }, token, true);
  if (!isRecord(body)) throw new ApiError(500, "invalid", "응답 형식이 올바르지 않습니다.");
  return {
    tradeDate: requiredString(body, "tradeDate"),
    points: records(body.points).map((point) => ({
      sectorId: requiredString(point, "sectorId"),
      name: requiredString(point, "name"),
      quadrant: optionalString(point, "quadrant"),
      rsRatio: optionalString(point, "rsRatio"),
      rsMomentum: optionalString(point, "rsMomentum"),
    })),
  };
}

export async function sectorMembers(token: string, id: string): Promise<Member[]> {
  const body = await request(`/v1/sectors/${id}/members`, { method: "GET" }, token, true);
  if (!isRecord(body)) throw new ApiError(500, "invalid", "응답 형식이 올바르지 않습니다.");
  return records(body.items).map(parseMember);
}

function parseMember(item: Record<string, unknown>): Member {
  return {
    stockId: requiredString(item, "stockId"),
    symbol: requiredString(item, "symbol"),
    name: requiredString(item, "name"),
  };
}
