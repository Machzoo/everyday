// 이벤트 시간표. 날짜나 시간을 바꾸려면 이 파일만 고치면 됩니다.

// 1일차(금요일)의 날짜. 예: "2027-01-01". 정해지기 전에는 null.
export const OPEN_DATE = null;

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
  // 1일차는 오픈하는 날이라 밤 던전만 있습니다.
  const times = day === 1 ? DUNGEON_TIMES.slice(-1) : DUNGEON_TIMES;
  return [
    ...times.map(([start, end]) => ({ name, kind: DUNGEON_KINDS[name], start, end })),
    ...WEEKLY.filter(({ days }) => days.includes(weekdayOf(day))),
  ];
}

// 시작 시각마다 한 줄. 배틀존은 매일 같으므로 요일을 나누지 않습니다.
export function rows(days) {
  const events = days.map(eventsOn);
  const times = new Set([...BATTLE_TIMES, ...events.flat().map(({ start }) => start)]);
  return [...times].sort().map((time) => ({
    time,
    battle: BATTLE_TIMES.includes(time),
    cells: events.map((list) => list.filter(({ start }) => start === time)),
  }));
}
