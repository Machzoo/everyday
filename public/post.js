export const DEFAULTS = {
  title: "{date} 출석합니다",
  body: "{date} {weekday} 출석체크합니다.",
  time: "09:00",
};

const site = (name, writeUrl = "", attendUrl = "") => ({ name, writeUrl, attendUrl });

export const DEFAULT_SITES = [
  site("프리베네", "https://freebene.com/lineage/write"),
  site(
    "린프리",
    "https://linfree.net/01/write?sca=",
    "https://linfree.net/bbs/board.php?bo_table=attendance",
  ),
  site("우아미", "https://uami7.net/bbs/write.php?bo_table=manu5_51"),
  site("서버픽", "https://www.pageon.xyz/community/promotion"),
];

/** 출석체크 페이지를 연 뒤 그 사이트 칸에서 세는 시간 */
export const ATTEND_WAIT_MS = 70_000;

/** 남은 시간을 1:10 형식으로. 끝났으면 null */
export function countdown(endsAt, now = Date.now()) {
  const seconds = Math.ceil((endsAt - now) / 1000);
  if (seconds <= 0) return null;
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

/** 저장된 값이 있으면 쓰고, 비어 있는 항목은 기본값으로 채웁니다. */
export function loadSites(json) {
  let saved = [];
  try {
    saved = JSON.parse(json) ?? [];
  } catch {
    // 저장된 값이 깨졌으면 기본값을 씁니다.
  }
  return DEFAULT_SITES.map((defaults, i) =>
    Object.fromEntries(
      Object.entries(defaults).map(([key, value]) => [key, saved[i]?.[key] || value]),
    ),
  );
}

/** 한국 시간 기준 날짜와 요일 */
export function koreanDate(now = new Date()) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("ko-KR", {
      timeZone: "Asia/Seoul",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      weekday: "long",
    })
      .formatToParts(now)
      .map((part) => [part.type, part.value]),
  );
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    weekday: parts.weekday,
  };
}

export function fill(template, now = new Date()) {
  const { date, weekday } = koreanDate(now);
  return template.replaceAll("{date}", date).replaceAll("{weekday}", weekday);
}

/** 기본값과 다른 항목만 저장해, 나중에 바뀐 기본값이 반영되게 합니다. */
export function saveSites(sites) {
  return JSON.stringify(
    sites.map((current, i) =>
      Object.fromEntries(
        Object.entries(current).filter(([key, value]) => value !== DEFAULT_SITES[i][key]),
      ),
    ),
  );
}

/** 웹 주소이면 그대로, 아니면 null */
export function webUrl(value) {
  try {
    const url = new URL(value.trim());
    return ["https:", "http:"].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

/** 매일 반복 알림을 추가하는 Google 캘린더 주소 */
export function calendarUrl(time, pageUrl, now = new Date()) {
  const day = koreanDate(now).date.replaceAll("-", "");
  const start = `${day}T${time.replace(":", "")}00`;
  const url = new URL("https://calendar.google.com/calendar/render");
  url.search = new URLSearchParams({
    action: "TEMPLATE",
    text: "출석 글 올리기",
    details: pageUrl,
    dates: `${start}/${start}`,
    ctz: "Asia/Seoul",
    recur: "RRULE:FREQ=DAILY",
  });
  return url.href;
}
