import assert from "node:assert/strict";
import { visibleSearchTurn } from "./searchTurn.ts";

const bank = "배당을 많이 주는 은행주";
const semiconductor = "외국인이 5일 연속 사는 반도체 종목";

const turns = [
  { userText: bank, source: "chat" as const, assistantText: "조건에 맞는 종목을 고르지 못했습니다." },
  { userText: semiconductor, source: "search" as const, assistantText: "조건에 맞는 종목을 골랐습니다." },
];

assert.equal(visibleSearchTurn(turns, "005930"), null);
assert.equal(visibleSearchTurn(turns, bank), null);
assert.equal(visibleSearchTurn(turns, ""), null);
assert.equal(visibleSearchTurn(turns, "   "), null);

const opened = visibleSearchTurn(turns, `  ${semiconductor}  `);
assert.ok(opened);
assert.equal(opened.userText, semiconductor);
assert.equal(opened.source, "search");

const later = visibleSearchTurn(
  [...turns, { userText: semiconductor, source: "chat" as const, assistantText: "나중 대화" }],
  semiconductor,
);
assert.equal(later?.source, "search");
assert.equal(later?.assistantText, "조건에 맞는 종목을 골랐습니다.");
