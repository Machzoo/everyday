// 띄어쓰기와 줄바꿈까지 그대로 복사되는 고정 문구입니다.
export const TITLE = "♥ 리니지 2.7 반하자 반놀자 에코서버 악세인첸X 순정 버전 ♥";

export const BODY = `♥ 에코서버는 2.7 반하자 반놀자 3주 운영합니다 ♥

♥ 텔레그램 ecoserver7 ♥

♥ 옛날 리니지의 향수를 느끼고 싶은분 ♥

♥ 직장인 , 라이트 유저 대환영 ♥

♥ 미니맵 , 파티창 , ATS 구현 ♥

♥ 2.7 버전의 모든 몬스터  , 사냥터 , 아이템 활용 ♥

♥ 한차수만 해도 다음차 고정되는 매력있는 서버 ♥

♥ 사냥 및 전투가 재밌는 서버 ♥

♥ 오픈동접 800명 돌파 ♥

♥ 활발한 뎅거래 뎅게시판 배치 ♥

♥ 매주 수요일 , 일요일 공성 ♥

♥ 밸런스 최고 , 전투 꿀잼 ♥

♥ 소통이 부재하여 , 힘드셨던 분들 ♥

♥ 솔로플레이 , 혈맹플레이 , 중립혈맹 모두 입맛을 맞췄습니다 ♥

♥ 오래오래 가실 고정 혈원분들 환영 ♥

♥ 그때그시절 15년전 2.7 순정버전을 느껴보세요 ♥

♥   서버주소 ecoserver2.net   ♥

♥   서버주소 ecoserver2.net   ♥

♥   서버주소 ecoserver2.net   ♥`;

export const DEFAULT_TIME = "09:00";

const site = (name, writeUrl = "", attendUrl = "") => ({ name, writeUrl, attendUrl });

export const DEFAULT_SITES = [
  site("프리베네", "https://freebene.com/lineage/write"),
  site(
    "린프리",
    "https://linfree.net/01/write?sca=",
    "https://linfree.net/bbs/board.php?bo_table=attendance",
  ),
  site("우아미 (채팅3개)", "https://uami7.net/bbs/write.php?bo_table=manu5_51"),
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
