import assert from "node:assert/strict";
import { test } from "node:test";
import {
  HOUR,
  addLog,
  disconnect,
  forecast,
  formatRange,
  formatSpan,
  isRun,
  parseCount,
  recentTime,
  reconnect,
  recordCheck,
  removeCheck,
  removeReconnect,
  reviewChecks,
  shift,
  startRun,
  upgradeRun,
} from "../public/item-time.js";

const MIN = HOUR / 60;
const T = Date.UTC(2026, 11, 25, 3, 0); // 한국 시각 12:00
const at = (minutes) => T + minutes * MIN;
const carried = (run, minutes) => formatRange(forecast(run, true, at(minutes)));
const restarted = (run, minutes) => formatRange(forecast(run, false, at(minutes)));
const next = (run, carries, minutes) => forecast(run, carries, at(minutes)).next;
const exactly = (minutes) => ({ from: at(minutes), to: at(minutes) });
const result = (run, minutes) => reviewChecks(run, at(minutes)).at(-1).result;

const known = startRun(5, T, T);
const unknown = startRun(5, null, T);

test("adds one item for each full hour from a known time", () => {
  assert.equal(carried(known, 59), "5개");
  assert.equal(carried(known, 60), "6개");
  assert.equal(carried(known, 210), "8개");
  assert.deepEqual(next(known, true, 210), exactly(240));
});

test("does not count items received before the start again", () => {
  const run = startRun(5, at(-150), T);
  assert.equal(carried(run, 0), "5개");
  assert.equal(carried(run, 30), "6개");
});

test("shows a range while the minutes already passed are unknown", () => {
  assert.equal(carried(unknown, 0), "5개");
  assert.equal(carried(unknown, 1), "5~6개");
  assert.equal(carried(unknown, 60), "6개");
  assert.equal(carried(unknown, 61), "6~7개");
  assert.equal(next(unknown, true, 1), null);
});

test("narrows the range from the real counts", () => {
  let run = recordCheck(unknown, 5, at(10));
  assert.equal(carried(run, 10), "5개");
  run = recordCheck(run, 6, at(30));
  assert.equal(carried(run, 30), "6개");
  const window = next(run, true, 30);
  assert.ok(window.from > at(70) && window.from < at(71));
  assert.equal(window.to, at(90));
  assert.equal(carried(run, 70), "6개");
  assert.equal(carried(run, 80), "6~7개");
  assert.equal(carried(run, 90), "7개");
});

test("marks real counts that one item an hour cannot explain", () => {
  let run = recordCheck(recordCheck(unknown, 5, at(10)), 6, at(30));
  run = recordCheck(run, 6, at(95));
  assert.equal(result(run, 95), "예상보다 1개 적음");
  assert.equal(carried(run, 95), "7개");
  assert.equal(result(recordCheck(unknown, 7, at(30)), 30), "예상보다 1개 많음");
});

test("a reconnect either carries the hour on or starts it over", () => {
  const run = reconnect(known, at(110));
  assert.deepEqual(next(run, true, 110), exactly(120));
  assert.deepEqual(next(run, false, 110), exactly(170));
  assert.equal(carried(run, 120), "7개");
  assert.equal(restarted(run, 120), "6개");
  assert.equal(restarted(run, 170), "7개");
});

test("a reconnect fixes the minute only when the hour starts over", () => {
  const run = reconnect(unknown, at(30));
  assert.equal(carried(run, 40), "5~6개");
  assert.equal(carried(run, 70), "6~7개");
  assert.equal(restarted(run, 89), "5~6개");
  assert.deepEqual(next(run, false, 40), exactly(90));
  // 재접속하기 전에 받은 개수를 알게 되면 처음부터 쪽은 정확해집니다.
  assert.equal(restarted(recordCheck(run, 5, at(31)), 90), "6개");
});

test("time offline does not count either way", () => {
  const stopped = disconnect(known, at(70));
  assert.equal(carried(stopped, 600), "6개");
  assert.equal(restarted(stopped, 600), "6개");
  assert.equal(next(stopped, true, 600), null);
  const again = reconnect(stopped, at(600));
  assert.deepEqual(next(again, true, 600), exactly(650));
  assert.deepEqual(next(again, false, 600), exactly(660));
});

test("says which count the real one matches", () => {
  const run = reconnect(known, at(110));
  const check = (actual, minutes) => result(recordCheck(run, actual, at(minutes)), minutes);
  assert.equal(check(6, 115), "둘 다 맞음");
  assert.equal(check(7, 125), "시간이 이어지는 쪽과 맞음");
  assert.equal(check(6, 125), "시간이 처음부터인 쪽과 맞음");
  assert.equal(check(4, 125), "둘 다 안 맞음 (이어지면 3개 적음, 처음부터면 2개 적음)");
  // 재접속하기 전에 적은 개수는 나중에도 그때까지의 접속으로 비교합니다.
  assert.equal(result(reconnect(recordCheck(known, 6, at(70)), at(110)), 300), "예상과 맞음");
});

test("removes a mistaken reconnect or count on its own", () => {
  const mistaken = reconnect(recordCheck(unknown, 5, at(5)), at(10));
  assert.deepEqual(removeReconnect(mistaken, 1), recordCheck(unknown, 5, at(5)));
  assert.deepEqual(removeCheck(mistaken, 0).checks, []);
  assert.equal(removeCheck(mistaken, 0).sessions.length, 2);

  const twice = reconnect(mistaken, at(80));
  const middle = removeReconnect(twice, 1);
  assert.deepEqual(middle.sessions, [
    { at: T, anchor: T, end: at(80) },
    { at: at(80), anchor: at(80), end: null },
  ]);
});

test("shifts the connection time within its limits", () => {
  assert.equal(carried(shift(known, -10 * MIN, T), 50), "6개");
  assert.equal(shift(known, MIN, T), null);
  assert.equal(shift(known, -HOUR, T), null);
  assert.equal(shift(unknown, -MIN, at(10)), null);

  // 재접속을 늦게 눌렀으면 앞 접속도 그 시각에 끝납니다.
  const late = reconnect(known, at(65));
  const earlier = shift(late, -10 * MIN, at(65));
  assert.equal(restarted(late, 65), "6개");
  assert.equal(restarted(earlier, 65), "5개");
  assert.equal(carried(earlier, 65), "6개");
  assert.equal(shift(late, -70 * MIN, at(65)), null);
});

test("recalculates runs saved by the first version", () => {
  const session = (from, anchor, end) => ({ at: at(from), anchor: at(anchor), end });
  const old = upgradeRun({
    count: 5,
    startedAt: T,
    sessions: [session(0, 0, at(30)), session(30, -20, null)],
  });
  assert.equal(carried(old, 45), "5~6개");
  assert.equal(carried(old, 60), "6개");
  assert.deepEqual(next(old, false, 45), exactly(90));
  assert.deepEqual(addLog(old, "재접속했음", T).log, [{ at: T, text: "재접속했음" }]);
  // 예전에 "방금 받음"을 누른 시각은 정확하지 않으므로 범위로 돌아갑니다.
  const aligned = upgradeRun({ count: 5, startedAt: T, sessions: [session(0, -40, null)] });
  assert.equal(carried(aligned, 21), "5~6개");
  const typed = upgradeRun({ count: 5, startedAt: T, sessions: [session(-40, -40, null)] });
  assert.equal(carried(typed, 20), "6개");
  assert.equal(upgradeRun(unknown), unknown);
});

test("reads inputs and saved runs", () => {
  assert.equal(recentTime("11:30", T), at(-30));
  assert.equal(recentTime("23:00", T), at(-13 * 60));
  assert.equal(recentTime("", T), null);
  assert.equal(parseCount("1,234개"), 1234);
  assert.equal(parseCount("0"), 0);
  assert.equal(parseCount(""), null);
  assert.equal(formatSpan(3661000), "01:01:01");
  assert.ok(isRun(JSON.parse(JSON.stringify(unknown))));
  assert.ok(!isRun(null));
  assert.ok(!isRun({ count: 1, startedAt: T, sessions: [] }));
});
