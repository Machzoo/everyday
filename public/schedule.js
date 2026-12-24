// 이벤트 시간표. 날짜나 시간을 바꾸려면 이 파일만 고치면 됩니다.

// 1일차(금요일)의 날짜. 정해지기 전에는 null.
export const OPEN_DATE = "2026-12-18";

const DAYS = ["월", "화", "수", "목", "금", "토", "일"];

// 1일차부터 차례대로. 던전은 요일이 아니라 일차를 따릅니다.
const DUNGEONS = [
  "잊혀진섬", // 1일차 금
  "잊혀진섬",
  "테베라스",
  "테베라스", // 4일차 월
  "테베라스",
  "잊혀진섬",
  "악마왕",
  "잊혀진섬",
  "악마왕",
  "악마왕",
  "테베라스", // 11일차 월
  "악마왕",
  "악마왕",
  "테베라스",
  "잊혀진섬",
  "악마왕",
  "잊혀진섬",
  "악마왕", // 18일차 월
  "잊혀진섬",
];
const DUNGEON_TIMES = [
  ["02:00", "04:00"],
  ["13:00", "15:00"],
  ["21:00", "23:00"],
];
const DUNGEON_KINDS = { 테베라스: "thebes", 잊혀진섬: "island", 악마왕: "demon" };

const BATTLE_TIMES = ["01:30", "05:30", "07:30", "11:30", "13:30", "17:30", "19:30", "23:30"];

const WEEKLY = [
  { days: "수일", name: "공성", kind: "siege", start: "21:00", end: "21:30" },
  { days: "일", name: "양말 이벤트", kind: "sock", start: "23:00", end: "00:00" },
  { days: "수목", name: "할로윈 호박", kind: "pumpkin", start: "00:00", end: "02:00" },
  { days: "수", name: "할로윈 호박", kind: "pumpkin", start: "12:00", end: "14:00" },
  { days: "목", name: "할로윈 호박", kind: "pumpkin", start: "19:00", end: "21:00" },
];

export const LAST_DAY = DUNGEONS.length;

// 1일차가 금요일이므로 월요일부터 세면 네 칸 뒤에서 시작합니다.
export const weekOf = (day) => Math.floor((day + 3) / 7);
export const weekdayOf = (day) => DAYS[(day + 3) % 7];
export const LAST_WEEK = weekOf(LAST_DAY);

export function daysIn(week) {
  return DUNGEONS.map((_, i) => i + 1).filter((day) => weekOf(day) === week);
}

const DAY_MS = 86_400_000;

// 날짜("2026-12-24")가 며칠차인지. 오픈일이 없으면 null, 오픈 전이면 0 이하.
export function dayNumber(date, openDate = OPEN_DATE) {
  return openDate ? (Date.parse(date) - Date.parse(openDate)) / DAY_MS + 1 : null;
}

export function dateOf(day, openDate = OPEN_DATE) {
  if (!openDate) return null;
  const date = new Date(Date.parse(openDate) + (day - 1) * DAY_MS);
  return `${date.getUTCMonth() + 1}/${date.getUTCDate()}`;
}

export function eventsOn(day) {
  const name = DUNGEONS[day - 1];
  if (!name) return [];
  // 1일차는 오픈하는 날이라 밤 던전만 있습니다.
  const times = day === 1 ? DUNGEON_TIMES.slice(-1) : DUNGEON_TIMES;
  return [
    ...times.map(([start, end]) => ({ name, kind: DUNGEON_KINDS[name], start, end })),
    ...WEEKLY.filter(({ days }) => days.includes(weekdayOf(day))),
  ];
}

const DAY_MINUTES = 1440;
const minutes = (time) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));

// 알람에서 하나씩 켜고 끄는 이벤트 이름.
export const EVENT_NAMES = [
  ...new Set([...Object.keys(DUNGEON_KINDS), "배틀존", ...WEEKLY.map(({ name }) => name)]),
];

// 시간표에 있는 모든 이벤트의 시작 시각(밀리초). 빠른 것부터.
export function allStarts(openDate = OPEN_DATE) {
  if (!openDate) return [];
  const opening = Date.parse(`${openDate}T00:00:00+09:00`);
  return DUNGEONS.flatMap((_, i) => {
    const events = [
      ...eventsOn(i + 1),
      ...BATTLE_TIMES.map((start) => ({ name: "배틀존", start })),
    ];
    return events.map(({ name, start }) => ({
      name,
      at: opening + i * DAY_MS + minutes(start) * 60_000,
    }));
  }).sort((a, b) => a.at - b.at);
}

// 한국 시각으로 자정부터 지난 분.
export const clock = (now = Date.now()) => (Math.floor(now / 60_000) + 9 * 60) % DAY_MINUTES;

// 지금 시각의 1시간 전부터 2시간 뒤까지, 시간 칸 네 개.
// 자정 근처에서는 -1시(전날 23시)나 24시(다음날 0시)가 들어갑니다.
export function nearHours(minute) {
  const hour = Math.floor(minute / 60);
  return { from: hour - 1, to: hour + 3 };
}

// 그날 칸에서 from시부터 to시 사이에 보이는 것. at과 until은 그날 0시부터의 분입니다.
export function visibleOn(day, { from, to }) {
  const battles = [];
  const events = [];
  for (const shift of [-1, 0, 1]) {
    if (!DUNGEONS[day + shift - 1]) continue;
    const base = shift * DAY_MINUTES;
    battles.push(...BATTLE_TIMES.map((time) => ({ time, at: base + minutes(time) })));
    for (const event of eventsOn(day + shift)) {
      const at = base + minutes(event.start);
      const until = base + (minutes(event.end) || DAY_MINUTES);
      events.push({ ...event, at, until });
    }
  }
  return {
    battles: battles.filter(({ at }) => at >= from * 60 && at < to * 60),
    events: events
      .filter(({ at, until }) => until > from * 60 && at < to * 60)
      .sort((a, b) => a.at - b.at)
      // 겹치는 이벤트는 둘까지이므로 먼저 나온 것을 왼쪽, 나중 것을 오른쪽 반에 둡니다.
      .map((event, i, all) => {
        const other = all.findIndex((e, j) => j !== i && e.at < event.until && e.until > event.at);
        return { ...event, side: other === -1 ? "full" : i < other ? "left" : "right" };
      }),
  };
}
