import assert from "node:assert/strict";
import { test } from "node:test";
import {
  LAST_DAY,
  LAST_WEEK,
  OPEN_DATE,
  dateOf,
  dayNumber,
  daysIn,
  eventsOn,
  rows,
  weekdayOf,
} from "../public/schedule.js";

const on = (day) => eventsOn(day).map((e) => `${e.start}-${e.end} ${e.name}`).sort();

test("splits the 19 days into Monday to Sunday weeks", () => {
  assert.deepEqual(daysIn(0), [1, 2, 3]);
  assert.deepEqual(daysIn(1), [4, 5, 6, 7, 8, 9, 10]);
  assert.deepEqual(daysIn(2), [11, 12, 13, 14, 15, 16, 17]);
  assert.deepEqual(daysIn(LAST_WEEK), [18, 19]);
  assert.equal(daysIn(2).map(weekdayOf).join(""), "월화수목금토일");
});

test("lists every event on its own day", () => {
  assert.deepEqual(on(1), ["21:00-23:00 잊혀진섬"]);
  assert.deepEqual(on(6), [
    "00:00-02:00 할로윈 호박",
    "02:00-04:00 잊혀진섬",
    "12:00-14:00 할로윈 호박",
    "13:00-15:00 잊혀진섬",
    "21:00-21:30 공성",
    "21:00-23:00 잊혀진섬",
  ]);
  assert.deepEqual(on(14), [
    "00:00-02:00 할로윈 호박",
    "02:00-04:00 테베라스",
    "13:00-15:00 테베라스",
    "19:00-21:00 할로윈 호박",
    "21:00-23:00 테베라스",
  ]);
  assert.deepEqual(on(17), [
    "02:00-04:00 잊혀진섬",
    "13:00-15:00 잊혀진섬",
    "21:00-21:30 공성",
    "21:00-23:00 잊혀진섬",
    "23:00-00:00 양말 이벤트",
  ]);
});

test("shows the battle zone eight times and drops no event", () => {
  for (let day = 1; day <= LAST_DAY; day++) {
    const table = rows([day]);
    assert.equal(table.filter((row) => row.battle).length, 8);
    // 배틀존 줄은 요일 칸이 없으므로 같은 시각에 다른 이벤트가 있으면 안 보입니다.
    const visible = table.filter((row) => !row.battle).flatMap((row) => row.cells.flat());
    assert.equal(visible.length, eventsOn(day).length);
  }
});

test("counts days from the opening date, which is a Friday", () => {
  assert.equal(dayNumber("2027-01-01", "2027-01-01"), 1);
  assert.equal(dayNumber("2026-12-31", "2027-01-01"), 0);
  assert.equal(dateOf(19, "2027-01-01"), "1/19");
  assert.equal(dayNumber("2027-01-01", null), null);
  if (OPEN_DATE) assert.equal(new Date(OPEN_DATE).getUTCDay(), 5);
});
