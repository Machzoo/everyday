import {
  CYCLE_MINUTES,
  addLog,
  canShift,
  current,
  disconnect,
  forecast,
  formatRange,
  formatSpan,
  isRun,
  parseCount,
  recentTime,
  reconnect,
  recordCheck,
  removeCheck,
  removeReconnect,
  reviewChecks,
  shift,
  startRun,
  upgradeRun,
} from "./item-time.js";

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
const shortFormat = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
const between = ({ from, to }) => `${shortFormat.format(from)}~${shortFormat.format(to)} 사이`;
const format = (number) => number.toLocaleString("ko-KR");

function read(key) {
  try {
    const run = JSON.parse(localStorage.getItem(key));
    return isRun(run) ? upgradeRun(run) : null;
  } catch {
    return null;
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // 저장할 수 없어도 탭이 열려 있는 동안은 계산됩니다.
  }
}

function removeButton(label, onClick) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "remove";
  button.textContent = "삭제";
  button.setAttribute("aria-label", `${label} 삭제`);
  button.addEventListener("click", onClick);
  return button;
}

// 캐릭터 한 명의 칸. 기록과 계산이 서로 섞이지 않습니다.
function addPanel(number) {
  const root = document.querySelector("#panel").content.cloneNode(true).firstElementChild;
  document.querySelector("#panels").append(root);
  const $ = (selector) => root.querySelector(selector);
  // 첫 캐릭터는 한 캐릭터만 있던 때의 기록을 이어 씁니다.
  const suffix = number === 1 ? "" : `-${number}`;
  const RUN_KEY = `everyday.item-run${suffix}`;
  const UNDO_KEY = `everyday.item-undo${suffix}`;
  const NAME_KEY = `everyday.item-name${suffix}`;
  // 게임을 본 시각. 개수를 적는 동안 바뀌지 않고, 탭이 다시 열려도 남습니다.
  const LOOK_KEY = `everyday.item-look${suffix}`;
  const defaultName = `캐릭터 ${number}`;

  let run = read(RUN_KEY);
  let undo = read(UNDO_KEY);
  let lookedAt = readLook();

  function readName() {
    try {
      return localStorage.getItem(NAME_KEY) ?? "";
    } catch {
      return "";
    }
  }

  const name = () => $(".name").value.trim() || defaultName;

  function readLook() {
    try {
      return Number(localStorage.getItem(LOOK_KEY)) || null;
    } catch {
      return null;
    }
  }

  function setLook(time) {
    lookedAt = time;
    write(LOOK_KEY, time);
    $(".start-count").value = "";
    $(".actual").value = "";
  }

  function change(next, message) {
    undo = run;
    run = next;
    write(UNDO_KEY, undo);
    write(RUN_KEY, run);
    $(".notice").textContent = message;
    render();
  }

  // 매초 다시 만들면 누르는 중에 버튼이 사라지므로, 기록이 바뀔 때만 만들고 시간만 고칩니다.
  let listed = null;

  function renderLists(now) {
    if (listed !== run) {
      listed = run;
      renderSessions();
      renderChecks(now);
    }
    const { at, end } = current(run);
    $(".sessions strong").textContent = formatSpan((end ?? now) - at);
  }

  function renderSessions() {
    const rows = run.sessions.map(({ at, end }, index) => {
      const row = document.createElement("li");
      const text = document.createElement("span");
      const label = `${index === 0 ? "시작" : "재접속"} ${timeFormat.format(at)}`;
      text.textContent = `${label} ~ ${end === null ? "접속 중" : timeFormat.format(end)}`;
      const span = document.createElement("strong");
      if (end !== null) span.textContent = formatSpan(end - at);
      row.append(text, span);
      if (index > 0) {
        row.append(
          removeButton(label, () => {
            const next = addLog(removeReconnect(run, index), `${label} 기록 삭제`, Date.now());
            change(next, "재접속 기록을 지웠습니다. 계속 접속해 있던 것으로 계산합니다.");
          }),
        );
      }
      return row;
    });
    $(".sessions").replaceChildren(...rows.reverse());
  }

  function nextText({ low, high, next }, now) {
    if (current(run).end !== null) return "접속이 끊겨 멈춤";
    if (low !== high) return "하나 더 받았을 수 있음";
    if (next.from === next.to) return `다음까지 ${formatSpan(next.to - now + 999)}`;
    return `다음은 ${between(next)}`;
  }

  function renderCount(selector, result, now) {
    $(`${selector} .count`).textContent = formatRange(result);
    $(`${selector} .next-item`).textContent = nextText(result, now);
    const misses = result.checks.filter(({ fits }) => !fits).length;
    $(`${selector} .misses`).textContent = misses ? `안 맞은 기록 ${misses}번` : "";
  }

  function renderChecks(now) {
    const rows = reviewChecks(run, now).map(({ at, actual, result }, index) => {
      const row = document.createElement("li");
      const text = document.createElement("span");
      const label = `${timeFormat.format(at)} ${format(actual)}개`;
      text.textContent = label;
      const verdict = document.createElement("strong");
      verdict.textContent = result;
      const remove = removeButton(label, () => {
        const next = addLog(removeCheck(run, index), `실제 개수 ${label} 기록 삭제`, Date.now());
        change(next, "적은 개수를 지웠습니다.");
      });
      row.append(text, verdict, remove);
      return row;
    });
    $(".checks").replaceChildren(...rows.reverse());
  }

  // 55분을 세기 시작한 시각. 모르면 가능한 범위를 보여 줍니다.
  function anchorText({ passed }) {
    const { anchor } = run.sessions[0];
    if (run.start !== "unknown") return timeFormat.format(anchor);
    return between({ from: anchor - passed.to, to: anchor - passed.from });
  }

  function reportText(now) {
    const time = (ms) => timeFormat.format(ms);
    const carried = forecast(run, true, now);
    const restarted = forecast(run, false, now);
    const summary = (result) => `${formatRange(result)}, ${nextText(result, now)}`;
    return [
      `[아이템 시간 테스트 기록] ${name()}`,
      `복사한 시각: ${time(now)}, 계산 기준: ${CYCLE_MINUTES}분`,
      `시작: ${time(run.startedAt)}, ${run.count}개`,
      `재접속해도 이어지면: ${summary(carried)}, 세기 시작 ${anchorText(carried)}`,
      `재접속하면 처음부터면: ${summary(restarted)}, 세기 시작 ${anchorText(restarted)}`,
      "",
      "[접속]",
      ...run.sessions.map(({ at, end }) => `${time(at)} ~ ${end === null ? "접속 중" : time(end)}`),
      "",
      "[실제 개수]",
      ...reviewChecks(run, now).map(
        (check) =>
          `${time(check.at)} 실제 ${check.actual}개, 이어지면 ${formatRange(check.carried)}, 처음부터면 ${formatRange(check.restarted)}: ${check.result}`,
      ),
      "",
      "[누른 순서]",
      ...run.log.map(({ at, text }) => `${time(at)} ${text}`),
    ].join("\n");
  }

  function render() {
    const now = Date.now();
    const looking = lookedAt !== null;
    const lookLabel = looking ? `${timeFormat.format(lookedAt)}에 본 개수` : "";
    $(".look").hidden = looking;
    $(".setup").hidden = run !== null || !looking;
    $(".check").hidden = !looking;
    $(".start-count-label").textContent = lookLabel;
    $(".actual-label").textContent = lookLabel;
    $(".running").hidden = run === null;
    $(".restart").hidden = run === null;
    $(".undo").hidden = undo === null;
    if (run === null) return;

    const online = current(run).end === null;
    const reconnected = run.sessions.length > 1;
    const carried = forecast(run, true, now);
    renderCount(".carried", carried, now);
    renderCount(".restarted", forecast(run, false, now), now);
    $(".carried h3").hidden = !reconnected;
    $(".restarted").hidden = !reconnected;
    $(".initial").textContent = `시작할 때 ${format(run.count)}개`;
    $(".anchor").textContent = reconnected
      ? `재접속한 시각: ${timeFormat.format(current(run).at)}`
      : `${CYCLE_MINUTES}분을 세기 시작한 시각: ${anchorText(carried)}`;
    $(".shifts").hidden = !canShift(run);
    $(".adjust-hint").textContent = canShift(run)
      ? "시각이 틀렸으면 고쳐 주세요."
      : "가끔 지금 확인을 눌러 개수를 적으면, 개수가 바뀐 때를 보고 범위를 좁힙니다. 다음 아이템이 올 무렵에 자주 적을수록 정확해집니다.";
    $(".disconnect").disabled = !online;
    $(".adjust").hidden = !online;
    renderLists(now);
  }

  $(".look-now").addEventListener("click", () => {
    setLook(Date.now());
    $(".notice").textContent = "";
    render();
    $(run === null ? ".start-count" : ".actual").focus();
  });

  for (const button of root.querySelectorAll(".cancel")) {
    button.addEventListener("click", () => {
      setLook(null);
      $(".notice").textContent = "";
      render();
    });
  }

  $(".setup").addEventListener("submit", (event) => {
    event.preventDefault();
    const count = parseCount($(".start-count").value);
    if (count === null) {
      $(".notice").textContent = "가지고 있는 개수를 숫자로 적어 주세요.";
      $(".start-count").focus();
      return;
    }
    const now = lookedAt;
    setLook(null);
    const typed = $(".connected").value;
    const started = startRun(count, recentTime(typed, now), now);
    change(addLog(started, `시작 ${count}개, 접속한 시각 ${typed || "모름"}`, now), "시작했습니다.");
  });

  $(".reconnect").addEventListener("click", () => {
    const now = Date.now();
    change(addLog(reconnect(run, now), "재접속했음", now), "재접속한 시각을 기록했습니다.");
  });

  $(".disconnect").addEventListener("click", () => {
    const now = Date.now();
    change(addLog(disconnect(run, now), "접속 끊김", now), "멈췄습니다. 다시 접속하면 재접속했음을 눌러 주세요.");
  });

  $(".shifts").addEventListener("click", (event) => {
    const minutes = Number(event.target.dataset.minutes);
    if (!minutes) return;
    const now = Date.now();
    const next = shift(run, minutes * MINUTE, now);
    if (next === null) $(".notice").textContent = "그 시각으로는 옮길 수 없습니다.";
    else change(addLog(next, `시각 보정 ${minutes > 0 ? "+" : ""}${minutes}분`, now), `시각을 ${Math.abs(minutes)}분 ${minutes < 0 ? "앞당겼습니다" : "늦췄습니다"}.`);
  });

  $(".check").addEventListener("submit", (event) => {
    event.preventDefault();
    const actual = parseCount($(".actual").value);
    if (actual === null) {
      $(".notice").textContent = "실제 개수를 숫자로 적어 주세요.";
      $(".actual").focus();
      return;
    }
    const next = recordCheck(run, actual, lookedAt);
    setLook(null);
    change(next, `실제 ${format(actual)}개: ${reviewChecks(next, Date.now()).at(-1).result}`);
  });

  $(".copy").addEventListener("click", async () => {
    const text = reportText(Date.now());
    try {
      await navigator.clipboard.writeText(text);
      $(".report").hidden = true;
      $(".notice").textContent = "전체 기록을 복사했습니다.";
    } catch {
      $(".report").value = text;
      $(".report").hidden = false;
      $(".report").select();
      $(".notice").textContent = "자동으로 복사하지 못했습니다. 위의 기록을 직접 복사해 주세요.";
    }
  });

  $(".restart").addEventListener("click", () => {
    setLook(null);
    change(null, "기록을 지웠습니다. 잘못 눌렀으면 되돌리기를 눌러 주세요.");
  });

  $(".undo").addEventListener("click", () => {
    setLook(null);
    change(undo, "되돌렸습니다.");
    undo = null;
    write(UNDO_KEY, undo);
    render();
  });

  // 다른 탭에서 바꾼 기록을 따라갑니다.
  window.addEventListener("storage", () => {
    run = read(RUN_KEY);
    undo = read(UNDO_KEY);
    lookedAt = readLook();
    if (document.activeElement !== $(".name")) $(".name").value = readName();
    render();
  });

  for (const field of ["start-count", "connected", "actual"]) {
    $(`.${field}`).id = `${field}-${number}`;
    $(`.${field}-label`).htmlFor = `${field}-${number}`;
  }
  $(".name").placeholder = `${defaultName} (눌러서 이름 적기)`;
  $(".name").setAttribute("aria-label", `${defaultName} 이름`);
  $(".name").value = readName();
  $(".name").addEventListener("input", () => {
    try {
      localStorage.setItem(NAME_KEY, $(".name").value);
    } catch {
      // 저장할 수 없으면 이 탭에서만 씁니다.
    }
  });

  render();
  return render;
}

const panels = [1, 2].map(addPanel);
const renderAll = () => panels.forEach((render) => render());
document.addEventListener("visibilitychange", renderAll);
setInterval(renderAll, 1000);
