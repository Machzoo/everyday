import assert from "node:assert/strict";
import { test } from "node:test";
import {
  LAST_DAY,
  LAST_WEEK,
  OPEN_DATE,
  clock,
  dateOf,
  dayNumber,
  daysIn,
  eventsOn,
  nearHours,
  visibleOn,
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

const see = (day, hours) => {
  const { battles, events } = visibleOn(day, hours);
  return [...battles.map((b) => b.time), ...events.map((e) => `${e.name} ${e.side}`)];
};

test("shows every event and battle zone over the full day", () => {
  for (let day = 1; day <= LAST_DAY; day++) {
    const { battles, events } = visibleOn(day, { from: 0, to: 24 });
    assert.equal(battles.length, 8);
    assert.equal(events.length, eventsOn(day).length);
    for (const e of events) {
      const overlapping = events.filter((o) => o !== e && o.at < e.until && o.until > e.at);
      assert.ok(overlapping.length <= 1);
      assert.equal(overlapping.length === 0, e.side === "full");
      for (const o of overlapping) assert.notEqual(o.side, e.side);
    }
  }
});

test("follows the Korean clock from one hour before to two hours after", () => {
  assert.equal(clock(Date.parse("2026-12-24T10:05:59+09:00")), 605);
  assert.equal(clock(Date.parse("2026-12-24T00:30:00+09:00")), 30);
  assert.deepEqual(nearHours(605), { from: 9, to: 13 });
  assert.deepEqual(see(6, nearHours(605)), ["11:30", "할로윈 호박 full"]);
  assert.deepEqual(see(6, nearHours(14 * 60)), ["13:30", "할로윈 호박 left", "잊혀진섬 right"]);
});

test("reaches into the next and previous day around midnight", () => {
  // 5일차 화요일 밤 23시대: 수요일 0시 할로윈 호박까지
  assert.deepEqual(see(5, nearHours(23 * 60)), ["23:30", "01:30", "테베라스 full", "할로윈 호박 full"]);
  // 11일차 월요일 0시대: 일요일 23시 양말 이벤트부터
  assert.deepEqual(see(11, nearHours(10)), ["23:30", "01:30", "양말 이벤트 full", "테베라스 full"]);
  // 시간표가 없는 20일차는 비워 둡니다.
  assert.deepEqual(see(19, { from: 24, to: 26 }), []);
});

test("counts days from the opening date, which is a Friday", () => {
  assert.equal(dayNumber("2027-01-01", "2027-01-01"), 1);
  assert.equal(dayNumber("2026-12-31", "2027-01-01"), 0);
  assert.equal(dateOf(19, "2027-01-01"), "1/19");
  assert.equal(dayNumber("2027-01-01", null), null);
  if (OPEN_DATE) assert.equal(new Date(OPEN_DATE).getUTCDay(), 5);
});
