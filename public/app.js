import {
  ATTEND_WAIT_MS,
  BODY,
  SITES,
  TITLE,
  buildMessage,
  countdown,
  findPosts,
  koreanDate,
  nextSite,
} from "./post.js";
import { bookmarklet } from "./helper.js";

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

function load(key, fallback) {
  try {
    return JSON.parse(read(key)) ?? fallback;
  } catch {
    return fallback;
  }
}

// opened: 오늘 연 사이트 번호. 날짜가 바뀌면 비웁니다.
// timers: 사이트 번호별 카운트다운이 끝나는 시각. 새로고침해도 이어집니다.
// posts: 오늘 올린 글의 주소를 사이트 순서대로 담습니다. 날짜가 바뀌면 비웁니다.
let opened = { date: "", sites: [] };
let timers = {};
let posts = { date: "", urls: [] };
// 다른 탭이 먼저 저장한 내용을 덮어쓰지 않도록, 값을 바꾸기 직전에도 부릅니다.
function loadAll() {
  opened = load("opened", opened);
  timers = load("timers", timers);
  posts = load("posts", posts);
}
loadAll();

async function copy(text, name) {
  try {
    await navigator.clipboard.writeText(text);
    $("message").textContent = `${name}을 복사했습니다.`;
  } catch {
    $("message").textContent = `복사하지 못했습니다. ${name}을 길게 눌러 직접 복사해 주세요.`;
  }
}

function markOpened(index) {
  loadAll();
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
    loadAll();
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
  const onOpen = () => {
    copy(TITLE, "제목");
    markOpened(index);
  };
  open.addEventListener("click", onOpen);
  // 마우스 휠 버튼으로 열면 click 대신 auxclick이 옵니다.
  open.addEventListener("auxclick", (event) => {
    if (event.button === 1) onOpen();
  });
  return element("li", {}, open);
}

function todayUrls() {
  return posts.date === koreanDate().date ? posts.urls : [];
}

function savePost(index, url) {
  loadAll();
  const urls = [...todayUrls()];
  urls[index] = url;
  posts = { date: koreanDate().date, urls };
  write("posts", JSON.stringify(posts));
}

function renderShare({ force = false } = {}) {
  const urls = todayUrls();
  SITES.forEach((_, i) => {
    const input = $(`address-${i}`);
    // 직접 입력 중인 칸은 건드리지 않습니다.
    if (!force && input === document.activeElement) return;
    input.value = urls[i] ?? "";
    input.removeAttribute("aria-invalid");
  });
  if ($("message-title") !== document.activeElement) {
    $("message-title").value = read("messageTitle") ?? "";
  }
  const missing = SITES.filter((_, i) => !urls[i]).length;
  $("copy-message").disabled = missing > 0;
  $("copy-message").textContent = missing ? `메시지 복사 (주소 ${missing}개 남음)` : "메시지 복사";
}

function say(text) {
  $("share-message").textContent = text;
}

async function pasteAddress() {
  let text;
  try {
    text = await navigator.clipboard.readText();
  } catch {
    say("붙여넣기가 허용되지 않았습니다. 아래 칸을 길게 눌러 직접 붙여 넣어 주세요.");
    return;
  }
  const { found, error } = findPosts(text);
  for (const { index, url } of found) savePost(index, url);
  render();
  renderShare({ force: true });
  say(error ?? `${found.map(({ index }) => SITES[index].name).join(", ")} 주소를 넣었습니다.`);
}

function typeAddress(index, input) {
  const { found, error } = findPosts(input.value);
  const match = found.find((post) => post.index === index);
  savePost(index, match?.url ?? null);
  const wrong = input.value.trim() !== "" && !match;
  input.setAttribute("aria-invalid", wrong);
  say(wrong ? (error ?? `${SITES[index].name} 주소가 아닙니다.`) : "");
  render();
}

async function copyMessage() {
  const message = buildMessage(todayUrls(), $("message-title").value);
  // 자정이 지나 주소가 비워졌으면 버튼 상태부터 맞춥니다.
  if (!message) return renderShare();
  try {
    await navigator.clipboard.writeText(message);
    say("메시지를 복사했습니다. 보낼 곳에 붙여 넣어 주세요.");
  } catch {
    say("메시지를 복사하지 못했습니다. 다시 눌러 주세요.");
  }
}

// 북마크 버튼이 올린 글의 주소를 #post= 뒤에 붙여 이 페이지를 엽니다.
function receivePost() {
  const address = new URLSearchParams(location.hash.slice(1)).get("post");
  if (!address) return;
  history.replaceState(null, "", location.pathname);
  const { found, error } = findPosts(address);
  if (error) {
    say(error);
    return;
  }
  const [{ index, url }] = found;
  savePost(index, url);
  render();
  moveOn(index);
}

function moveOn(savedIndex) {
  const saved = `${SITES[savedIndex].name} 주소를 저장했습니다.`;
  const startsAt = Date.now() + 1500;
  $("next").hidden = false;
  const timer = setInterval(step, 250);
  $("next-stop").onclick = () => {
    clearInterval(timer);
    $("next").hidden = true;
  };
  step();

  function step() {
    const next = nextSite(todayUrls(), timers);
    if (next === -1) {
      clearInterval(timer);
      $("next-message").textContent = `${saved} 네 곳을 모두 마쳤습니다. 맨 아래에서 메시지를 복사하세요.`;
      $("next-stop").hidden = true;
      $("copy-message").scrollIntoView({ block: "end" });
      return;
    }
    const left = countdown(timers[next] ?? 0);
    $("next-message").textContent = left
      ? `${saved} ${left} 뒤 다음 사이트(${SITES[next].name})로 이동합니다.`
      : `${saved} 다음 사이트(${SITES[next].name})로 이동합니다.`;
    if (left || Date.now() < startsAt) return;
    clearInterval(timer);
    markOpened(next);
    location.href = SITES[next].writeUrl;
  }
}

// 다른 사이트를 새로고침해도 남아 있도록, 복사 버튼을 이 탭에 딸린 작은 창에 띄웁니다.
async function openCopyWindow() {
  const size = { width: 300, height: 220 };
  const floating = window.documentPictureInPicture;
  let popup;
  try {
    popup = floating
      ? await floating.requestWindow(size)
      : window.open("", "everyday-copy", `popup,width=${size.width},height=${size.height}`);
  } catch {
    // 아래에서 열지 못했다고 알립니다.
  }
  if (!popup) {
    $("copy-window-message").textContent = "창을 열지 못했습니다. 팝업 차단을 확인해 주세요.";
    return;
  }
  $("copy-window-message").textContent = floating
    ? ""
    : "이 브라우저에서는 창이 항상 위에 있지 않습니다. 크롬이나 엣지에서는 항상 위에 뜹니다.";

  const status = element("p", { className: "hint", role: "status" });
  const copyButton = (name, text) => {
    const button = element("button", { className: "primary", textContent: `${name} 복사` });
    button.addEventListener("click", async () => {
      try {
        await popup.navigator.clipboard.writeText(text);
        status.textContent = `${name}을 복사했습니다.`;
      } catch {
        status.textContent = "복사하지 못했습니다. 다시 눌러 주세요.";
      }
    });
    return button;
  };
  popup.document.title = "홍보 이벤트 복사";
  popup.document.documentElement.lang = "ko";
  const css = [...document.styleSheets].flatMap((sheet) => [...sheet.cssRules]);
  popup.document.head.append(
    element("style", { textContent: css.map((rule) => rule.cssText).join("\n") }),
  );
  popup.document.body.replaceChildren(
    element("div", { className: "copy-panel" }, copyButton("제목", TITLE), copyButton("본문", BODY), status),
  );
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
  // 글 주소까지 저장했으면 버튼으로 열지 않았어도 연 것으로 봅니다.
  const urls = todayUrls();
  const isOpened = (i) => today.includes(i) || Boolean(urls[i]);
  const count = SITES.filter((_, i) => isOpened(i)).length;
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
      siteRow(site, i, isOpened(i), today.includes(`attend-${i}`)),
    ),
  );
  tick();
  renderShare();
}

$("title").textContent = TITLE;
$("body").textContent = BODY;
SITES.forEach((site, index) => {
  const id = `address-${index}`;
  const input = element("input", { id, type: "url", placeholder: "https://", autocomplete: "off" });
  input.addEventListener("input", () => typeAddress(index, input));
  $("addresses").append(element("label", { htmlFor: id, textContent: site.name }), input);
});

// 같이 복사할 문구는 날짜가 바뀌어도 그대로 둡니다.
$("message-title").addEventListener("input", (event) => {
  write("messageTitle", event.target.value);
});
$("copy-title").addEventListener("click", () => copy(TITLE, "제목"));
$("copy-body").addEventListener("click", () => copy(BODY, "내용"));
$("open-copy").addEventListener("click", openCopyWindow);
// 휴대폰에서는 작은 창을 띄울 수 없습니다.
$("copy-window").hidden =
  !window.documentPictureInPicture && matchMedia("(pointer: coarse)").matches;
$("paste").addEventListener("click", pasteAddress);
$("copy-message").addEventListener("click", copyMessage);
$("bookmarklet").href = bookmarklet(location.origin);
$("bookmarklet").addEventListener("click", (event) => {
  event.preventDefault();
  $("helper-message").textContent = "누르지 말고 북마크바로 끌어다 놓아 주세요.";
});
// 다른 탭에서 저장한 주소와 카운트다운을 바로 반영합니다.
window.addEventListener("storage", () => {
  loadAll();
  render();
});
// 뒤로 가기로 되살아난 화면은 storage 이벤트를 받지 못했을 수 있습니다.
window.addEventListener("pageshow", (event) => {
  if (!event.persisted) return;
  loadAll();
  render();
});
window.addEventListener("hashchange", receivePost);
// 페이지를 열어 둔 채 날짜가 바뀌어도 오늘 글로 갱신합니다.
document.addEventListener("visibilitychange", render);
setInterval(render, 60_000);
setInterval(tick, 250);

render();
receivePost();
