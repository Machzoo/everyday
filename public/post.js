export const DEFAULTS = {
  title: "{date} 출석합니다",
  body: "{date} {weekday} 출석체크합니다.",
  time: "09:00",
  writeUrl: "https://freebene.com/lineage/write",
  attendUrl: "",
};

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
