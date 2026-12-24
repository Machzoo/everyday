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

const site = (name, writeUrl, attendUrl = null) => ({ name, writeUrl, attendUrl });

export const SITES = [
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

export const MESSAGE_TITLE = "닉네임 '종료' 홍보이벤트";

export const host = (url) => url.hostname.replace(/^www\./, "");
export const path = (url) => url.pathname.replace(/\/+$/, "");

/** 글쓰기, 목록, 출석체크 페이지처럼 올린 글이 아닌 주소인지 확인합니다. */
export function isNotPost(url, site) {
  const write = new URL(site.writeUrl);
  const last = path(url).split("/").pop();
  if (/^(|write|write\.php|new|create|edit)$/.test(last)) return true;
  if (last === "board.php") {
    const table = url.searchParams.get("bo_table");
    const attend = site.attendUrl && new URL(site.attendUrl).searchParams.get("bo_table");
    return !url.searchParams.get("wr_id") || table === attend;
  }
  const list = path(write).replace(/\/write$/, "");
  const hasId = [...url.searchParams].some(([key, value]) => key !== "page" && /\d/.test(value));
  return path(url) === list && !hasId;
}

/**
 * 복사한 글에서 주소를 찾아 어느 사이트의 글인지 알려 줍니다.
 * 결과는 { found: [{ index, url }], error }이고, 쓸 수 있는 주소가 없을 때만 error가 있습니다.
 */
export function findPosts(text) {
  const found = [];
  let error = "복사한 내용에 주소가 없습니다. 올린 글의 주소를 먼저 복사해 주세요.";
  for (const raw of text.match(/https?:\/\/\S+/g) ?? []) {
    if (!URL.canParse(raw)) continue;
    const url = new URL(raw);
    const index = SITES.findIndex((site) => host(new URL(site.writeUrl)) === host(url));
    if (index === -1) {
      error = "네 사이트의 주소가 아닙니다.";
    } else if (isNotPost(url, SITES[index])) {
      error = `${SITES[index].name}의 글쓰기나 목록 주소입니다. 올린 글을 열고 그 주소를 복사해 주세요.`;
    } else {
      found.push({ index, url: raw });
    }
  }
  return { found, error: found.length ? null : error };
}

/** 주소가 아직 없는 다음 사이트 번호. 카운트다운 중인 사이트는 뒤로 미룹니다. 없으면 -1 */
export function nextSite(urls, timers, now = Date.now()) {
  const left = SITES.map((_, i) => i).filter((i) => !urls[i]);
  return left.find((i) => !countdown(timers[i] ?? 0, now)) ?? left[0] ?? -1;
}

/** 네 주소가 모두 있을 때만 보낼 메시지를 만듭니다. 첫 줄이 비어 있으면 주소만 넣습니다. */
export function buildMessage(urls, title = MESSAGE_TITLE) {
  if (!SITES.every((_, i) => urls[i])) return null;
  const first = title.trim();
  return [...(first ? [first] : []), ...SITES.map((_, i) => urls[i])].join("\n");
}
