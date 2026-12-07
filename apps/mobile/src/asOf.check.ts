import assert from "node:assert/strict";
import { asOfCopy, earliestDate, onOrBeforePublished, sameCalendarDate } from "./asOf.ts";

const published = "2026-11-27T07:30:00+09:00";

const close = asOfCopy("2026-11-27");
assert.ok(close);
assert.equal(close.text, "11/27 종가 기준");
assert.equal(close.accessibilityLabel, "11월 27일 종가 기준");
assert.equal(close.delayed, false);

const sameDay = asOfCopy("2026-11-27", published);
assert.ok(sameDay);
assert.equal(sameDay.delayed, false);
assert.equal(sameDay.text, "11/27 종가 기준");

const delayed = asOfCopy("2026-11-25", published);
assert.ok(delayed);
assert.equal(delayed.delayed, true);
assert.equal(delayed.text, "11/25 종가 기준 · 업데이트 지연");
assert.equal(delayed.accessibilityLabel, "11월 25일 종가 기준, 업데이트 지연");

const seoul = asOfCopy("2026-11-26T16:00:00.000Z");
assert.ok(seoul);
assert.equal(seoul.text, "11/27 종가 기준");

const nextSeoulDay = asOfCopy("2026-11-27T15:30:00.000Z");
assert.ok(nextSeoulDay);
assert.equal(nextSeoulDay.text, "11/28 종가 기준");

assert.equal(asOfCopy("2026-02-31"), null);
assert.equal(asOfCopy("not-a-date"), null);
assert.equal(asOfCopy("2026-11-28", published)?.delayed, false);

assert.equal(earliestDate([null, "2026-11-27", "2026-11-25T00:00:00+09:00"]), "2026-11-25T00:00:00+09:00");
assert.equal(earliestDate([undefined, "nope"]), null);
assert.equal(sameCalendarDate("2026-11-27", "2026-11-27T15:00:00+09:00"), true);
assert.equal(sameCalendarDate("2026-11-27", "2026-11-26"), false);

assert.equal(onOrBeforePublished("2026-11-27", "2026-11-27T07:30:00Z"), true);
assert.equal(onOrBeforePublished("2026-11-28", "2026-11-27T07:30:00Z"), false);
assert.equal(onOrBeforePublished("2026-11-27", "2026-11-26T15:30:00Z"), true);
assert.equal(onOrBeforePublished("2026-11-27", null), true);
