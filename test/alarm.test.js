import assert from "node:assert/strict";
import { test } from "node:test";
import { dueAlarms, dueRepeat, nextAlarms, nextRepeats, readRepeat, readSettings, repeatRingMinutes } from "../public/alarm-times.js";
import { EVENT_NAMES, LAST_DAY, allStarts, eventsOn } from "../public/schedule.js";

const at = (text) => Date.parse(`${text}:00+09:00`);
const starts = allStarts("2026-12-18");
const only = (changes) => {
  const settings = readSettings(null);
  for (const name of EVENT_NAMES) settings[name] = { on: false, minutes: [5], ...changes[name] };
  return settings;
};
const names = (alarms) => alarms.map(({ name }) => name).sort();

test("lists every calendar event at its Korean start time", () => {
  let count = 0;
  for (let day = 1; day <= LAST_DAY; day++) count += eventsOn(day).length + 8;
  assert.equal(starts.length, count);
  assert.deepEqual(new Set(starts.map(({ name }) => name)), new Set(EVENT_NAMES));
  const socks = starts.filter(({ name }) => name === "양말 이벤트").map((e) => e.at);
  assert.deepEqual(socks, [at("2026-12-20T23:00"), at("2026-12-27T23:00"), at("2027-01-03T23:00")]);
  assert.deepEqual(allStarts(null), []);
});

test("rings once, the chosen minutes before, only for checked events", () => {
  const settings = only({ 공성: { on: true, minutes: [10] } });
  const ringAt = at("2026-12-23T20:50");
  assert.deepEqual(dueAlarms(settings, ringAt - 2000, ringAt - 1000, starts), []);
  assert.deepEqual(names(dueAlarms(settings, ringAt - 1000, ringAt, starts)), ["공성"]);
  assert.deepEqual(dueAlarms(settings, ringAt, ringAt + 1000, starts), []);
});

test("groups events that ring together and crosses midnight", () => {
  const evening = only({ 공성: { on: true }, 잊혀진섬: { on: true } });
  assert.deepEqual(names(nextAlarms(evening, at("2026-12-23T20:00"), starts)), ["공성", "잊혀진섬"]);
  const pumpkin = only({ "할로윈 호박": { on: true } });
  assert.equal(nextAlarms(pumpkin, at("2026-12-23T23:00"), starts)[0].ringAt, at("2026-12-23T23:55"));
  assert.deepEqual(nextAlarms(pumpkin, at("2027-01-06T00:00"), starts), []);
});

test("after sleep, skips events that already started", () => {
  const settings = only({ 공성: { on: true } });
  const asleep = at("2026-12-23T20:00");
  assert.equal(dueAlarms(settings, asleep, at("2026-12-23T20:58"), starts).length, 1);
  assert.equal(dueAlarms(settings, asleep, at("2026-12-23T21:30"), starts).length, 0);
  const onTime = only({ 공성: { on: true, minutes: [0] } });
  assert.equal(dueAlarms(onTime, asleep, at("2026-12-23T21:00") + 500, starts).length, 1);
});

test("rings several times for one event", () => {
  const settings = only({ 공성: { on: true, minutes: [10, 3, 0] } });
  const ringAts = ["20:50", "20:57", "21:00"].map((time) => at(`2026-12-23T${time}`));
  for (const ringAt of ringAts) {
    assert.equal(nextAlarms(settings, ringAt - 1, starts)[0].ringAt, ringAt);
    assert.deepEqual(names(dueAlarms(settings, ringAt - 1000, ringAt, starts)), ["공성"]);
  }
  assert.equal(dueAlarms(settings, ringAts[0] - 1, ringAts[1], starts).length, 1);
});

test("fills missing or broken settings with defaults", () => {
  assert.deepEqual(readSettings("oops").공성, { on: true, minutes: [5] });
  const saved = JSON.stringify({ 공성: { on: false, minutes: [3, 999, 10, 3] }, 배틀존: { on: true, minutes: [] } });
  assert.deepEqual(readSettings(saved).공성, { on: false, minutes: [10, 3] });
  assert.deepEqual(readSettings(saved).배틀존, { on: true, minutes: [] });
});

const repeatRings = (repeat, from, hours) => {
  const rings = [];
  for (let now = from; now < from + hours * 3_600_000; now += 1000) {
    rings.push(...dueRepeat(repeat, now - 1000, now));
  }
  return rings;
};

test("repeats every 30 minutes at the chosen minute", () => {
  const from = at("2027-01-10T23:00");
  const times = ["10T23:12", "10T23:42", "11T00:12", "11T00:42"].map((time) => at(`2027-01-${time}`));
  for (const minute of [12, 42]) {
    const repeat = { on: true, minute, before: [0] };
    assert.deepEqual(repeatRingMinutes(repeat), [12, 42]);
    assert.deepEqual(repeatRings(repeat, from, 2).map(({ ringAt }) => ringAt), times);
    assert.equal(nextRepeats(repeat, times[0])[0].ringAt, times[1]);
    // 잠들어 있던 사이에 지난 차례는 울리지 않습니다.
    assert.deepEqual(dueRepeat(repeat, from, times[1] + 5 * 60_000), []);
  }
  assert.deepEqual(dueRepeat({ on: false, minute: 12, before: [0] }, 0, times[0]), []);
});

test("repeats a few minutes before the chosen minute, across the hour", () => {
  const from = at("2027-01-10T22:30");
  const early = repeatRings({ on: true, minute: 12, before: [1, 3] }, from, 1);
  assert.deepEqual(
    early.map(({ ringAt, at: base }) => [ringAt, base]),
    [["22:39", "22:42"], ["22:41", "22:42"], ["23:09", "23:12"], ["23:11", "23:12"]].map((pair) =>
      pair.map((time) => at(`2027-01-10T${time}`)),
    ),
  );
  const crossing = { on: true, minute: 2, before: [5] };
  assert.deepEqual(repeatRingMinutes(crossing), [27, 57]);
  assert.deepEqual(repeatRings(crossing, from, 1).map(({ ringAt }) => ringAt), [at("2027-01-10T22:57"), at("2027-01-10T23:27")]);
});

test("reads saved repeat settings", () => {
  assert.deepEqual(readRepeat(null), { on: false, minute: 0, before: [0] });
  assert.deepEqual(readRepeat('{"on":true,"minute":75,"before":[3,9,1]}'), { on: true, minute: 0, before: [1, 3] });
});
