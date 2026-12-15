import { createContext, ReactNode, useCallback, useContext, useMemo, useRef, useState } from "react";
import { router } from "expo-router";
import { ApiError, ChatMessage, createChatSession, getChatMessage, searchStocks, sendChatMessage } from "./api";
import { useAuth } from "./auth";
import { type TurnSource } from "./searchTurn";

const sessionKey = "myosu.chatSession";
const pollIntervalMs = 1000;
const pollLimitMs = 75_000;

export type Turn = {
  localId: string;
  source: TurnSource;
  userText: string;
  status: "pending" | "completed" | "failed";
  assistantText: string;
  components: unknown[];
  error: string | null;
};

type ScreenerValue = {
  turns: Turn[];
  pending: boolean;
  draft: string;
  setDraft: (value: string) => void;
  ask: (text: string, source?: TurnSource) => Promise<void>;
};

const ScreenerContext = createContext<ScreenerValue | null>(null);

function readSession(): string | null {
  if (typeof localStorage === "undefined") return null;
  const value = localStorage.getItem(sessionKey);
  return value && value.length > 0 ? value : null;
}

function writeSession(id: string | null) {
  if (typeof localStorage === "undefined") return;
  if (id == null) localStorage.removeItem(sessionKey);
  else localStorage.setItem(sessionKey, id);
}

function idempotencyKey(): string {
  const bytes = new Uint8Array(8);
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") crypto.getRandomValues(bytes);
  else for (let index = 0; index < bytes.length; index += 1) bytes[index] = Math.floor(Math.random() * 256);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

async function waitForAnswer(token: string, sessionId: string, messageId: string): Promise<ChatMessage> {
  const started = Date.now();
  for (;;) {
    const message = await getChatMessage(token, sessionId, messageId);
    if (message.status !== "pending") return message;
    if (Date.now() - started >= pollLimitMs) {
      const last = await getChatMessage(token, sessionId, messageId);
      if (last.status !== "pending") return last;
      throw new ApiError(408, "timeout", "답 대기 시간이 지났습니다. 다시 보내 주세요.");
    }
    await delay(pollIntervalMs);
  }
}

export function ScreenerProvider({ children }: { children: ReactNode }) {
  const { token } = useAuth();
  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState(false);
  const sessionRef = useRef<string | null>(readSession());
  const busy = useRef(false);

  const ask = useCallback(
    async (text: string, source: TurnSource = "chat") => {
      const trimmed = text.trim();
      if (!token || !trimmed || busy.current) return;
      busy.current = true;
      if (await openExactStock(token, trimmed)) {
        busy.current = false;
        setDraft("");
        return;
      }
      const localId = idempotencyKey();
      setDraft("");
      setPending(true);
      setTurns((current) => [
        ...current,
        { localId, source, userText: trimmed, status: "pending", assistantText: "", components: [], error: null },
      ]);
      const finish = (patch: Partial<Turn>) => {
        setTurns((current) => current.map((turn) => (turn.localId === localId ? { ...turn, ...patch } : turn)));
      };
      try {
        const accepted = await sendWithSession(token, sessionRef, trimmed, localId);
        const answer = await waitForAnswer(token, sessionRef.current ?? "", accepted.assistantMessage.id);
        finish({
          status: answer.status === "failed" ? "failed" : "completed",
          assistantText: answer.text,
          components: answer.components,
          error: answer.status === "failed" ? answer.text || "답을 만들지 못했습니다." : null,
        });
      } catch (caught) {
        finish({
          status: "failed",
          error: caught instanceof ApiError ? caught.message : "답을 만들지 못했습니다.",
        });
      } finally {
        busy.current = false;
        setPending(false);
      }
    },
    [token],
  );

  const value = useMemo<ScreenerValue>(
    () => ({ turns, pending, draft, setDraft, ask }),
    [ask, draft, pending, turns],
  );

  return <ScreenerContext.Provider value={value}>{children}</ScreenerContext.Provider>;
}

async function openExactStock(token: string, text: string): Promise<boolean> {
  if (text.length > 40 || text.includes("%") || text.includes("_") || text.includes(" ")) return false;
  try {
    const hits = await searchStocks(token, text);
    const exact = hits.filter((hit) => hit.symbol.toLowerCase() === text.toLowerCase() || hit.name === text);
    const match = exact.length === 1 ? exact[0] : null;
    if (!match) return false;
    router.push(`/stock/${match.id}`);
    return true;
  } catch {
    return false;
  }
}

async function sendWithSession(
  token: string,
  sessionRef: { current: string | null },
  text: string,
  key: string,
) {
  const send = (sessionId: string) => sendChatMessage(token, sessionId, text, key);
  if (!sessionRef.current) {
    sessionRef.current = await createChatSession(token);
    writeSession(sessionRef.current);
  }
  try {
    return await send(sessionRef.current);
  } catch (caught) {
    if (!(caught instanceof ApiError) || caught.status !== 404) throw caught;
    writeSession(null);
    sessionRef.current = await createChatSession(token);
    writeSession(sessionRef.current);
    return send(sessionRef.current);
  }
}

export function useScreener(): ScreenerValue {
  const value = useContext(ScreenerContext);
  if (!value) throw new Error("ScreenerProvider가 없습니다.");
  return value;
}
