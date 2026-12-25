import {
  alignToItem,
  current,
  disconnect,
  earned,
  expected,
  formatSpan,
  isRun,
  nextItemAt,
  parseCount,
  recentTime,
  reconnect,
  shift,
  startRun,
} from "./item-time.js";

const $ = (selector) => document.querySelector(selector);
const RUN_KEY = "everyday.item-run";
const UNDO_KEY = "everyday.item-undo";
const MINUTE = 60 * 1000;

const timeFormat = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul",
  month: "numeric",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});
const format = (number) => number.toLocaleString("ko-KR");

function read(key) {
  try {
    const run = JSON.parse(localStorage.getItem(key));
    return isRun(run) ? run : null;
  } catch {
    return null;
  }
}

function write(key, run) {
  try {
    localStorage.setItem(key, JSON.stringify(run));
  } catch {
    // 저장할 수 없어도 탭이 열려 있는 동안은 계산됩니다.
  }
}

let run = read(RUN_KEY);
let undo = read(UNDO_KEY);

function change(next, message) {
  undo = run;
  run = next;
  write(UNDO_KEY, undo);
  write(RUN_KEY, run);
  $("#notice").textContent = message;
  render();
}

function renderSessions(now) {
  const rows = run.sessions.map((session, index) => {
    const row = document.createElement("li");
    const text = document.createElement("span");
    const end = session.end === null ? "접속 중" : timeFormat.format(session.end);
    text.textContent = `${index === 0 ? "시작" : "재접속"} ${timeFormat.format(session.at)} ~ ${end}`;
    const count = document.createElement("strong");
    count.textContent = `+${format(earned(session, now))}개`;
    row.append(text, count);
    return row;
  });
  $("#sessions").replaceChildren(...rows.reverse());
}

function render() {
  const now = Date.now();
  $("#setup").hidden = run !== null;
  $("#running").hidden = run === null;
  $("#restart").hidden = run === null;
  $("#undo").hidden = undo === null;
  if (run === null) return;

  const total = expected(run, now);
  const next = nextItemAt(run, now);
  const online = next !== null;
  $("#expected").textContent = `${format(total)}개`;
  $("#gain").textContent = `시작할 때 ${format(run.count)}개 + 받은 것 ${format(total - run.count)}개`;
  $("#next-item").textContent = online
    ? `다음 아이템까지 ${formatSpan(next - now + 999)}`
    : "접속이 끊겨 멈춰 있습니다";
  $("#anchor").textContent = `1시간을 세기 시작한 시각: ${timeFormat.format(current(run).anchor)}`;
  $("#disconnect").disabled = !online;
  $("#adjust").hidden = !online;
  renderSessions(now);
}

$("#setup").addEventListener("submit", (event) => {
  event.preventDefault();
  const now = Date.now();
  const count = parseCount($("#count").value);
  if (count === null) {
    $("#notice").textContent = "가지고 있는 개수를 숫자로 적어 주세요.";
    $("#count").focus();
    return;
  }
  change(startRun(count, recentTime($("#connected").value, now) ?? now, now), "시작했습니다.");
});

$("#reconnect").addEventListener("click", () => {
  change(reconnect(run, Date.now()), "재접속 시각부터 1시간을 다시 셉니다.");
});

$("#disconnect").addEventListener("click", () => {
  change(disconnect(run, Date.now()), "멈췄습니다. 다시 접속하면 재접속했음을 눌러 주세요.");
});

$("#align").addEventListener("click", () => {
  change(alignToItem(run, Date.now()), "방금 받은 시각에 맞췄습니다.");
});

$("#shifts").addEventListener("click", (event) => {
  const minutes = Number(event.target.dataset.minutes);
  if (!minutes) return;
  const next = shift(run, minutes * MINUTE, Date.now());
  if (next === null) $("#notice").textContent = "그 시각으로는 옮길 수 없습니다.";
  else change(next, `세기 시작한 시각을 ${Math.abs(minutes)}분 ${minutes < 0 ? "앞당겼습니다" : "늦췄습니다"}.`);
});

$("#restart").addEventListener("click", () => {
  change(null, "기록을 지웠습니다. 잘못 눌렀으면 되돌리기를 눌러 주세요.");
});

$("#undo").addEventListener("click", () => {
  change(undo, "되돌렸습니다.");
  undo = null;
  write(UNDO_KEY, undo);
  render();
});

// 다른 탭에서 바꾼 기록을 따라갑니다.
window.addEventListener("storage", () => {
  run = read(RUN_KEY);
  undo = read(UNDO_KEY);
  render();
});
document.addEventListener("visibilitychange", render);
setInterval(render, 1000);
render();
