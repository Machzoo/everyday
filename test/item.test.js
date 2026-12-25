import assert from "node:assert/strict";
import { test } from "node:test";
import {
  HOUR,
  alignToItem,
  disconnect,
  expected,
  formatSpan,
  isRun,
  nextItemAt,
  parseCount,
  recentTime,
  reconnect,
  shift,
  startRun,
} from "../public/item-time.js";

const MIN = HOUR / 60;
const T = Date.UTC(2026, 11, 25, 3, 0); // 한국 시각 12:00

test("adds one item for each full hour", () => {
  const run = startRun(5, T, T);
  assert.equal(expected(run, T + HOUR - 1), 5);
  assert.equal(expected(run, T + HOUR), 6);
  assert.equal(expected(run, T + 3.5 * HOUR), 8);
  assert.equal(nextItemAt(run, T + 3.5 * HOUR), T + 4 * HOUR);
});

test("does not count items received before the start again", () => {
  const run = startRun(5, T - 150 * MIN, T);
  assert.equal(expected(run, T), 5);
  assert.equal(expected(run, T + 30 * MIN), 6);
});

test("reconnecting keeps items and drops the unfinished hour", () => {
  const run = reconnect(startRun(5, T, T), T + 110 * MIN);
  assert.equal(expected(run, T + 169 * MIN), 6);
  assert.equal(expected(run, T + 170 * MIN), 7);
});

test("time offline does not count", () => {
  const stopped = disconnect(startRun(5, T, T), T + 70 * MIN);
  assert.equal(expected(stopped, T + 10 * HOUR), 6);
  assert.equal(nextItemAt(stopped, T + 10 * HOUR), null);
  assert.equal(expected(reconnect(stopped, T + 10 * HOUR), T + 11 * HOUR), 7);
});

test("aligns to an item that just arrived", () => {
  const run = startRun(5, T, T);
  for (const minutes of [20, 57, 63]) {
    const now = T + minutes * MIN;
    const aligned = alignToItem(run, now);
    assert.equal(expected(aligned, now), 6);
    assert.equal(nextItemAt(aligned, now), now + HOUR);
  }
  // 재접속 뒤에 맞춰도 앞 접속에서 받은 개수는 그대로입니다.
  const again = reconnect(run, T + 110 * MIN);
  assert.equal(expected(alignToItem(again, T + 120 * MIN), T + 120 * MIN), 7);
});

test("shifts the start within its limits", () => {
  const run = startRun(5, T, T);
  assert.equal(expected(shift(run, -10 * MIN, T), T + 50 * MIN), 6);
  assert.equal(shift(run, MIN, T), null);
  assert.equal(shift(run, -HOUR, T), null);

  // 재접속을 늦게 눌렀으면 앞 접속도 그 시각에 끝납니다.
  const late = reconnect(run, T + 65 * MIN);
  assert.equal(expected(late, T + 65 * MIN), 6);
  assert.equal(expected(shift(late, -10 * MIN, T + 65 * MIN), T + 65 * MIN), 5);
  assert.equal(shift(late, -70 * MIN, T + 65 * MIN), null);
});

test("reads inputs and saved runs", () => {
  assert.equal(recentTime("11:30", T), T - 30 * MIN);
  assert.equal(recentTime("23:00", T), T - 13 * HOUR);
  assert.equal(recentTime("", T), null);
  assert.equal(parseCount("1,234개"), 1234);
  assert.equal(parseCount("0"), 0);
  assert.equal(parseCount(""), null);
  assert.equal(formatSpan(3661000), "01:01:01");
  assert.ok(isRun(JSON.parse(JSON.stringify(startRun(5, T, T)))));
  assert.ok(!isRun(null));
  assert.ok(!isRun({ count: 1, startedAt: T, sessions: [] }));
});
