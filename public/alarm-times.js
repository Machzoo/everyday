import { EVENT_NAMES, allStarts } from "./schedule.js";

export const MAX_MINUTES = 60;
const DEFAULT = { on: true, minutes: [5] };
const MINUTE = 60_000;

export const validMinutes = (value) =>
  Number.isInteger(value) && value >= 0 && value <= MAX_MINUTES;

// 중복을 없애고 먼저 울리는 것부터 놓습니다.
export const cleanMinutes = (list) => [...new Set(list.filter(validMinutes))].sort((a, b) => b - a);

// 저장된 설정을 읽습니다. 없거나 잘못된 값은 기본값으로 채웁니다.
export function readSettings(text) {
  let saved = {};
  try {
    saved = JSON.parse(text) ?? {};
  } catch {
    // 읽을 수 없으면 기본값을 씁니다.
  }
  return Object.fromEntries(
    EVENT_NAMES.map((name) => {
      const { on, minutes } = saved[name] ?? {};
      return [
        name,
        {
          on: typeof on === "boolean" ? on : DEFAULT.on,
          minutes: Array.isArray(minutes) ? cleanMinutes(minutes) : [...DEFAULT.minutes],
        },
      ];
    }),
  );
}

// 켜 둔 이벤트의 알람. 한 이벤트에 여러 개일 수 있고 ringAt에 울립니다.
function alarms(settings, starts) {
  return starts
    .filter(({ name }) => settings[name].on)
    .flatMap((event) =>
      settings[event.name].minutes.map((before) => ({ ...event, ringAt: event.at - before * MINUTE })),
    );
}

// 마지막 확인 뒤로 울릴 때가 된 알람. 컴퓨터가 잠들었다 깨어나면 이미 시작한 이벤트는 건너뜁니다.
export function dueAlarms(settings, last, now, starts = allStarts()) {
  const due = alarms(settings, starts).filter(
    ({ at, ringAt }) => ringAt > last && ringAt <= now && (at > now || now - ringAt < MINUTE),
  );
  // 잠든 사이 한 이벤트의 알람이 여러 번 지났어도 한 번만 알립니다.
  return due.filter((alarm, i) => due.findIndex(({ name, at }) => name === alarm.name && at === alarm.at) === i);
}

// 다음에 함께 울릴 알람들. 없으면 빈 배열.
export function nextAlarms(settings, now, starts = allStarts()) {
  const coming = alarms(settings, starts).filter(({ ringAt }) => ringAt > now);
  const first = Math.min(...coming.map(({ ringAt }) => ringAt));
  return coming.filter(({ ringAt }) => ringAt === first);
}

// 이벤트와 상관없이 30분마다 돌아오는 반복 알람. 12분으로 정하면 매시 12분과 42분이 기준이고,
// before에 있는 만큼 먼저 울립니다. 3분 전이면 9분과 39분입니다.
export const REPEAT_NAME = "반복 알람";
export const REPEAT_BEFORE = [0, 1, 2, 3, 4, 5];
const REPEAT_EVERY = 30;

export const validRepeatMinute = (value) => Number.isInteger(value) && value >= 0 && value < 60;

export function readRepeat(text) {
  let saved = null;
  try {
    saved = JSON.parse(text);
  } catch {
    // 읽을 수 없으면 기본값을 씁니다.
  }
  const { on, minute, before } = saved ?? {};
  return {
    on: on === true,
    minute: validRepeatMinute(minute) ? minute : 0,
    before: Array.isArray(before) ? REPEAT_BEFORE.filter((value) => before.includes(value)) : [0],
  };
}

export const otherHalf = (minute) => (minute + REPEAT_EVERY) % 60;

// 한 시간 안에서 울리는 분. 작은 것부터.
export function repeatRingMinutes({ minute, before }) {
  return before
    .flatMap((value) => [minute, otherHalf(minute)].map((base) => (base - value + 60) % 60))
    .sort((a, b) => a - b);
}

// before마다 now까지 가장 최근에 울릴 차례였던 알람. 이벤트 알람과 같은 모양입니다.
// 한국 시각과 UTC는 분이 같아 그대로 계산합니다.
function lastRepeats({ on, minute, before }, now) {
  if (!on) return [];
  const every = REPEAT_EVERY * MINUTE;
  return before.map((value) => {
    const offset = (minute - value) * MINUTE;
    const ringAt = Math.floor((now - offset) / every) * every + offset;
    return { name: REPEAT_NAME, at: ringAt + value * MINUTE, ringAt };
  });
}

// 컴퓨터가 잠들어 1분 넘게 지난 차례는 건너뜁니다.
export function dueRepeat(repeat, last, now) {
  return lastRepeats(repeat, now).filter(({ ringAt }) => ringAt > last && now - ringAt < MINUTE);
}

export function nextRepeats(repeat, now) {
  const every = REPEAT_EVERY * MINUTE;
  return lastRepeats(repeat, now).map((alarm) => ({
    ...alarm,
    at: alarm.at + every,
    ringAt: alarm.ringAt + every,
  }));
}
