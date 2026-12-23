import { ATTEND_WAIT_MS, BODY, SITES, TITLE, countdown, koreanDate } from "./post.js";

const $ = (id) => document.getElementById(id);

function read(key) {
  try {
    return localStorage.getItem(`everyday.${key}`);
  } catch {
    return null;
  }
}

function write(key, value) {
  try {
    localStorage.setItem(`everyday.${key}`, value);
  } catch {
    $("message").textContent = "이 브라우저에는 저장할 수 없습니다.";
  }
}

function element(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

// 오늘 연 사이트 번호. 날짜가 바뀌면 비웁니다.
let opened = { date: "", sites: [] };
try {
  opened = JSON.parse(read("opened")) ?? opened;
} catch {
  // 저장된 값이 깨졌으면 새로 시작합니다.
}
// 사이트 번호별 카운트다운이 끝나는 시각. 새로고침해도 이어집니다.
let timers = {};
try {
  timers = JSON.parse(read("timers")) ?? {};
} catch {
  // 저장된 값이 깨졌으면 새로 시작합니다.
}

async function copy(text, name) {
  try {
    await navigator.clipboard.writeText(text);
    $("message").textContent = `${name}을 복사했습니다.`;
  } catch {
    $("message").textContent = `복사하지 못했습니다. ${name}을 길게 눌러 직접 복사해 주세요.`;
  }
}

function markOpened(index) {
  const { date } = koreanDate();
  const before = opened.date === date ? opened.sites : [];
  opened = { date, sites: [...new Set([...before, index])] };
  write("opened", JSON.stringify(opened));
  render();
}

function link(url, className, ...children) {
  return element("a", { href: url, className, target: "_blank", rel: "noreferrer" }, ...children);
}

function attendRow(site, index, isOpened) {
  const title = element("strong", { textContent: `${site.name} 출석체크` });
  const text = element("div", {}, title);
  if (isOpened) text.append(element("small", { textContent: "오늘 열었음" }));
  const go = link(site.attendUrl, "button primary", "이동");
  go.setAttribute("aria-label", `${site.name} 출석체크로 이동`);
  go.addEventListener("click", () => {
    timers[index] = Date.now() + ATTEND_WAIT_MS;
    write("timers", JSON.stringify(timers));
    markOpened(`attend-${index}`);
  });
  return element("li", {}, text, go);
}

function siteRow(site, index, isOpened, attended) {
  const status = element("small", { id: `status-${index}` });
  status.dataset.idle = isOpened ? "오늘 열었음" : attended ? "카운트 끝" : "";
  const open = link(site.writeUrl, "button primary open", site.name, status);
  // 새 탭이 열리기 전에 제목을 복사해 두어 바로 붙여 넣을 수 있게 합니다.
  open.addEventListener("click", () => {
    copy(TITLE, "제목");
    markOpened(index);
  });
  return element("li", {}, open);
}

// 버튼을 다시 만들지 않고 글자만 바꿔, 세는 동안에도 누를 수 있게 합니다.
function tick() {
  SITES.forEach((_, index) => {
    const status = $(`status-${index}`);
    const left = countdown(timers[index] ?? 0);
    status.textContent = left ?? status.dataset.idle;
    status.classList.toggle("timer", left !== null);
  });
}

function render() {
  const { date, weekday } = koreanDate();
  const today = opened.date === date ? opened.sites : [];
  const count = SITES.filter((_, i) => today.includes(i)).length;
  $("today").textContent = `${date} ${weekday}`;
  $("state").textContent = `오늘 ${count}/${SITES.length}곳 열었음`;
  $("state").dataset.done = count === SITES.length;
  $("attend").replaceChildren(
    ...SITES.flatMap((site, i) =>
      site.attendUrl ? [attendRow(site, i, today.includes(`attend-${i}`))] : [],
    ),
  );
  $("sites").replaceChildren(
    ...SITES.map((site, i) =>
      siteRow(site, i, today.includes(i), today.includes(`attend-${i}`)),
    ),
  );
  tick();
}

$("title").textContent = TITLE;
$("body").textContent = BODY;

$("copy-title").addEventListener("click", () => copy(TITLE, "제목"));
$("copy-body").addEventListener("click", () => copy(BODY, "내용"));
// 페이지를 열어 둔 채 날짜가 바뀌어도 오늘 글로 갱신합니다.
document.addEventListener("visibilitychange", render);
setInterval(render, 60_000);
setInterval(tick, 250);

render();
