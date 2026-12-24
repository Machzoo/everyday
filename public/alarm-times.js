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
