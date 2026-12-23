import { DEFAULTS, calendarUrl, fill, koreanDate, webUrl } from "./post.js";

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

const settings = Object.fromEntries(
  Object.entries(DEFAULTS).map(([key, value]) => [key, read(key) ?? value]),
);

function setLink(id, value) {
  const url = webUrl(value);
  $(id).hidden = url === null;
  if (url) $(id).href = url;
}

function render() {
  const { date, weekday } = koreanDate();
  const done = read("doneOn") === date;
  $("today").textContent = `${date} ${weekday}`;
  $("title").textContent = fill(settings.title);
  $("body").textContent = fill(settings.body);
  $("state").textContent = done ? "오늘 출석 완료" : "오늘 출석 전";
  $("state").dataset.done = done;
  $("done").textContent = done ? "완료 취소" : "올렸어요";
  setLink("open", settings.writeUrl);
  setLink("attend", settings.attendUrl);
  $("attend-missing").hidden = webUrl(settings.attendUrl) !== null;
  $("calendar").href = calendarUrl(settings.time, location.origin);
}

async function copy(id, name) {
  try {
    await navigator.clipboard.writeText($(id).textContent);
    $("message").textContent = `${name}을 복사했습니다.`;
  } catch {
    $("message").textContent = `복사하지 못했습니다. ${name}을 길게 눌러 직접 복사해 주세요.`;
  }
}

for (const key of Object.keys(DEFAULTS)) {
  const input = $(`${key}-input`);
  input.value = settings[key];
  input.addEventListener("input", () => {
    settings[key] = input.value || DEFAULTS[key];
    write(key, settings[key]);
    render();
  });
}

// 새 탭이 열리기 전에 제목을 복사해 두어 바로 붙여 넣을 수 있게 합니다.
$("open").addEventListener("click", () => copy("title", "제목"));
$("copy-title").addEventListener("click", () => copy("title", "제목"));
$("copy-body").addEventListener("click", () => copy("body", "내용"));
$("done").addEventListener("click", () => {
  const { date } = koreanDate();
  write("doneOn", read("doneOn") === date ? "" : date);
  render();
});
// 페이지를 열어 둔 채 날짜가 바뀌어도 오늘 글로 갱신합니다.
document.addEventListener("visibilitychange", render);
setInterval(render, 60_000);

render();
