import {
  MAX_MINUTES,
  REPEAT_BEFORE,
  REPEAT_NAME,
  cleanMinutes,
  dueAlarms,
  dueRepeat,
  nextAlarms,
  nextRepeats,
  otherHalf,
  readRepeat,
  readSettings,
  repeatRingMinutes,
  validRepeatMinute,
} from "./alarm-times.js";
import { koreanDate } from "./post.js";
import { EVENT_NAMES, LAST_DAY, allStarts, clock, dayNumber, visibleOn } from "./schedule.js";
import { loadSound, removeSound, saveSound } from "./sound-store.js";

const $ = (selector) => document.querySelector(selector);
const SETTINGS_KEY = "everyday.alarm";
const REPEAT_KEY = "everyday.alarm-repeat";
const VOLUME_KEY = "everyday.alarm-volume";
const DEFAULT_VOLUME = 80;
const DEFAULT_SOUND = "alarm.m4a";
// 고른 소리를 재생할 수 없을 때 대신 울립니다.
const BACKUP_SOUND = "alarm-backup.wav";
const MAX_FILE_MB = 20;

const starts = allStarts();
const rows = new Map();
let settings = readSettings(read(SETTINGS_KEY));
let repeat = readRepeat(read(REPEAT_KEY));
let on = false;
let lastCheck = 0;
let audio = new Audio(DEFAULT_SOUND);
const backup = new Audio(BACKUP_SOUND);

function read(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // 저장할 수 없어도 이 페이지에서는 바꾼 설정으로 울립니다.
  }
}

const save = () => write(SETTINGS_KEY, JSON.stringify(settings));

const format = (options) => new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", ...options });
const timeFormat = format({ hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const dayFormat = format({ month: "numeric", day: "numeric", weekday: "short" });

function when(ms, now) {
  const day = dayFormat.format(ms);
  const label = day === dayFormat.format(now) ? "오늘" : day;
  return `${label} ${timeFormat.format(ms)}`;
}

const namesOf = (alarms) => alarms.map(({ name }) => name).join(", ");

function element(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

// 일정표. 지금 시각의 1시간 전부터 시간 칸 여덟 개를 보여 주고 시간마다 넘어갑니다.

const HOURS_SHOWN = 8;
let view;
let drawn;

function place(node, at, until) {
  node.style.setProperty("--at", at / 60 - view.from);
  if (until) node.style.setProperty("--long", (until - at) / 60);
  return node;
}

function hourLabel(hour) {
  const label = element("li", { className: "hour" }, `${String((hour + 24) % 24).padStart(2, "0")}:00`);
  if (hour < 0) label.append(element("small", {}, "전날"));
  if (hour >= 24) label.append(element("small", {}, "다음날"));
  return place(label, hour * 60);
}

function drawTimetable(day) {
  const { battles, events } = visibleOn(day, view);
  const hours = Array.from({ length: HOURS_SHOWN }, (_, i) => hourLabel(view.from + i));
  const blocks = events.map(({ name, kind, start, end, at, until, side }) => {
    const block = element(
      "li",
      { className: `block ${kind} ${side}` },
      element("strong", {}, name),
      " ",
      element("span", {}, `${start}~${end}`),
    );
    block.dataset.name = name;
    return place(block, Math.max(at, view.from * 60), Math.min(until, view.to * 60));
  });
  const zones = battles.map(({ time, at }) => {
    const zone = element("li", { className: "zone" }, element("strong", {}, time), " 배틀존");
    zone.dataset.name = "배틀존";
    return place(zone, at);
  });
  $("#hours").replaceChildren(...hours);
  $("#blocks").replaceChildren(...blocks);
  $("#zones").replaceChildren(...zones);
  $("#no-events").hidden = events.length + battles.length > 0;
}

function renderDay(now) {
  const { date } = koreanDate(new Date(now));
  const hour = Math.floor(clock(now) / 60);
  const key = `${date} ${hour}`;
  if (key !== drawn) {
    drawn = key;
    view = { from: hour - 1, to: hour - 1 + HOURS_SHOWN };
    const day = dayNumber(date);
    drawTimetable(day);
    const label = day >= 1 && day <= LAST_DAY ? ` · ${day}일차` : "";
    $("#day-title").textContent = `오늘 ${dayFormat.format(now)}${label}`;
  }
  for (const node of document.querySelectorAll("#day [data-name]")) {
    node.classList.toggle("off", !settings[node.dataset.name].on);
  }
  $("#now-time").textContent = timeFormat.format(now);
  place($("#now-line"), clock(now));
}

// 이벤트 목록. names에 있는 이벤트를 한꺼번에 바꿉니다.

const PRESETS = [0, 1, 3, 5, 10, 30];
const beforeText = (minutes) => (minutes === 0 ? "정각" : `${minutes}분`);

function timeButton(label, value, pressed, onClick) {
  const button = element("button", { type: "button", className: "time" }, beforeText(value));
  button.setAttribute("aria-pressed", pressed);
  button.setAttribute("aria-label", `${label} ${beforeText(value)}${value ? " 전" : ""} 알람`);
  button.dataset.minutes = value;
  button.addEventListener("click", onClick);
  return button;
}

function row(label, names, className = "") {
  const check = element("input", { type: "checkbox" });
  const next = element("small");
  const times = element("span", { className: "times" });
  const input = element("input", {
    type: "number",
    min: 0,
    max: MAX_MINUTES,
    step: 1,
    required: true,
    inputMode: "numeric",
  });
  input.setAttribute("aria-label", `${label} 몇 분 전에 울릴지 직접 입력`);
  const form = element("form", { hidden: true }, input, "분 전", element("button", {}, "추가"));
  const open = element("button", { type: "button", className: "custom" }, "직접 입력");
  open.setAttribute("aria-label", `${label} 알람 시간 직접 입력`);
  $("#events").append(
    element(
      "li",
      { className },
      element("label", { className: "check" }, check, element("span", {}, label, next)),
      element("div", { className: "before" }, times, open, form),
    ),
  );

  const change = (update) => {
    for (const name of names) update(settings[name]);
    save();
    renderSettings();
    render();
  };
  const isOn = (value) => names.every((name) => settings[name].minutes.includes(value));
  const setTime = (value, wanted) =>
    change((setting) => {
      const others = setting.minutes.filter((other) => other !== value);
      setting.minutes = cleanMinutes(wanted ? [...others, value] : others);
      // 꺼 둔 이벤트의 시간을 고르면 그 이벤트도 켭니다.
      if (wanted && names.length === 1) setting.on = true;
    });
  const showForm = (shown) => {
    form.hidden = !shown;
    open.hidden = shown;
    input.value = "";
  };

  check.addEventListener("change", () => change((setting) => (setting.on = check.checked)));
  open.addEventListener("click", () => {
    showForm(true);
    input.focus();
  });
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    setTime(Number(input.value), true);
    showForm(false);
    open.focus();
  });
  form.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    showForm(false);
    open.focus();
  });

  // 직접 입력한 시간은 켜져 있는 동안 버튼으로 함께 나옵니다. "전체"는 모든 이벤트에 있을 때 켜진 것으로 봅니다.
  const showTimes = () => {
    const values = [...new Set([...PRESETS, ...settings[names[0]].minutes.filter(isOn)])];
    values.sort((x, y) => x - y);
    times.replaceChildren(
      ...values.map((value) =>
        timeButton(label, value, isOn(value), () => {
          setTime(value, !isOn(value));
          (times.querySelector(`[data-minutes="${value}"]`) ?? open).focus();
        }),
      ),
    );
  };
  return { check, next, showTimes };
}

const all = row("전체", EVENT_NAMES, "all");
for (const name of EVENT_NAMES) rows.set(name, row(name, [name]));

function renderSettings() {
  for (const [name, { check, showTimes }] of rows) {
    check.checked = settings[name].on;
    check.closest("li").classList.toggle("disabled", !settings[name].on);
    showTimes();
  }
  const active = EVENT_NAMES.filter((name) => settings[name].on).length;
  all.check.checked = active === EVENT_NAMES.length;
  all.check.indeterminate = active > 0 && active < EVENT_NAMES.length;
  all.showTimes();
}

// 30분마다 반복

function renderRepeat() {
  $("#repeat-on").checked = repeat.on;
  $("#repeat").classList.toggle("disabled", !repeat.on);
  $("#repeat-other").textContent = `${otherHalf(repeat.minute)}분`;
  const rings = repeatRingMinutes(repeat).map((minute) => `${minute}분`);
  let text = "꺼져 있어요";
  if (repeat.on) text = rings.length ? `매시 ${rings.join(", ")}에 울려요` : "몇 분 전에 울릴지 골라 주세요";
  $("#repeat-text").textContent = text;
  $("#repeat-before").replaceChildren(
    ...REPEAT_BEFORE.map((value) => {
      const pressed = repeat.before.includes(value);
      return timeButton(REPEAT_NAME, value, pressed, () => {
        const before = REPEAT_BEFORE.filter((other) => (other === value ? !pressed : repeat.before.includes(other)));
        // 꺼 둔 반복 알람의 시간을 고르면 반복 알람도 켭니다.
        changeRepeat({ before, on: repeat.on || !pressed });
        $(`#repeat-before [data-minutes="${value}"]`).focus();
      });
    }),
  );
}

function changeRepeat(values) {
  repeat = { ...repeat, ...values };
  write(REPEAT_KEY, JSON.stringify(repeat));
  renderRepeat();
  render();
}

$("#repeat-minute").value = repeat.minute;
$("#repeat-on").addEventListener("change", () => changeRepeat({ on: $("#repeat-on").checked }));
$("#repeat-minute").addEventListener("input", () => {
  const { value } = $("#repeat-minute");
  // 분을 정하면 반복 알람도 켭니다.
  if (value !== "" && validRepeatMinute(Number(value))) changeRepeat({ minute: Number(value), on: true });
});
// 잘못된 값을 쓰고 나가면 저장된 값으로 되돌립니다.
$("#repeat-minute").addEventListener("blur", () => ($("#repeat-minute").value = repeat.minute));

// 1초마다 바뀔 수 있는 것들

function comingAlarms(now) {
  const coming = [...nextAlarms(settings, now, starts), ...nextRepeats(repeat, now)];
  const first = Math.min(...coming.map(({ ringAt }) => ringAt));
  return coming.filter(({ ringAt }) => ringAt === first);
}

function render() {
  const now = Date.now();
  renderDay(now);
  for (const [name, { next }] of rows) {
    const event = starts.find((e) => e.name === name && e.at > now);
    next.textContent = event ? `다음 ${when(event.at, now)}` : "남은 일정 없음";
  }

  const next = comingAlarms(now);
  const nextText = next.length ? `${when(next[0].ringAt, now)} ${namesOf(next)}` : "";
  const chosen = EVENT_NAMES.some((name) => settings[name].on && settings[name].minutes.length);
  let upcoming = "켜기를 눌러야 울려요.";
  if (on && nextText) upcoming = `다음 알람 ${nextText}`;
  else if (on) upcoming = chosen ? "남은 일정이 없어요." : "울릴 알람이 없어요. 이벤트를 체크하고 시간을 골라 주세요.";
  $("#power").dataset.on = on;
  $("#power-state").textContent = on ? "알람 켜짐" : "알람 꺼짐";
  $("#power-button").textContent = on ? "알람 끄기" : "알람 켜기";
  $("#power-button").classList.toggle("primary", !on);
  $("#upcoming").textContent = upcoming;
  document.title = on ? `켜짐 · ${nextText || "예정 없음"} | 이벤트 알람` : "꺼짐 | 이벤트 알람";
  // 켜 둔 동안 메인으로 가면 새 탭으로 열어 알람을 지킵니다.
  $(".back").target = on ? "_blank" : "";
}

// 울리기

function stopSound() {
  audio.pause();
  audio.currentTime = 0;
}

async function playSound() {
  audio.currentTime = 0;
  try {
    await audio.play();
    $("#sound-message").textContent = "";
  } catch (error) {
    // 재생 중에 멈추거나 소리를 바꾼 경우는 오류가 아닙니다.
    if (error.name === "AbortError") return;
    if (error.name === "NotSupportedError" && audio !== backup) {
      useSound(backup, "예비 소리");
      await playSound();
      $("#sound-message").textContent = "알람 소리를 재생할 수 없어 예비 소리로 울려요.";
      return;
    }
    $("#sound-message").textContent = "소리를 재생하지 못했어요. 들어보기를 눌러 확인해 주세요.";
  }
}

function notify(text) {
  try {
    if (Notification.permission === "granted") new Notification("이벤트 알람", { body: text });
  } catch {
    // 화면 알림을 지원하지 않는 브라우저에서는 소리만 냅니다.
  }
}

function ring(alarms, now) {
  const text = alarms
    .map(({ name, at }) => {
      const left = Math.ceil((at - now) / 60_000);
      const state = left > 0 ? `${left}분 전` : name === REPEAT_NAME ? "정각" : "시작";
      return `${name} ${state} (${timeFormat.format(at)})`;
    })
    .join(", ");
  $("#ringing-text").textContent = text;
  $("#ringing").hidden = false;
  playSound();
  notify(text);
}

function tick() {
  const now = Date.now();
  if (on) {
    const due = [...dueAlarms(settings, lastCheck, now, starts), ...dueRepeat(repeat, lastCheck, now)];
    lastCheck = now;
    if (due.length) ring(due, now);
  }
  render();
}

$("#power-button").addEventListener("click", () => {
  on = !on;
  lastCheck = Date.now();
  if (on) {
    // 화면 알림을 허용하면 어떤 이벤트인지 보이고, 크롬이 쉬는 탭을 닫아 버리지 않습니다.
    if ("Notification" in window && Notification.permission === "default") {
      Notification.requestPermission();
    }
  } else {
    stopSound();
    $("#ringing").hidden = true;
  }
  render();
});

$("#ringing-close").addEventListener("click", () => {
  stopSound();
  $("#ringing").hidden = true;
});

addEventListener("beforeunload", (event) => {
  if (on) event.preventDefault();
});

// 소리

function showVolume() {
  audio.volume = $("#volume").value / 100;
  $("#volume-text").textContent = `${$("#volume").value}%`;
}

$("#volume").value = read(VOLUME_KEY) ?? DEFAULT_VOLUME;
$("#volume").addEventListener("input", () => {
  showVolume();
  write(VOLUME_KEY, $("#volume").value);
});

function useSound(next, name) {
  stopSound();
  if (audio.src.startsWith("blob:")) URL.revokeObjectURL(audio.src);
  audio = next;
  for (const type of ["onplay", "onpause", "onended"]) {
    audio[type] = () => {
      $("#preview").textContent = audio.paused || audio.ended ? "들어보기" : "멈추기";
    };
  }
  showVolume();
  $("#preview").textContent = "들어보기";
  $("#sound-name").textContent = name ?? "기본 소리";
  $("#reset").hidden = !name;
}

// 재생할 수 있는 파일인지 확인한 뒤에 돌려줍니다.
function openSound(file) {
  return new Promise((resolve, reject) => {
    const next = new Audio(URL.createObjectURL(file));
    next.addEventListener("canplay", () => resolve(next), { once: true });
    next.addEventListener(
      "error",
      () => {
        URL.revokeObjectURL(next.src);
        reject(next.error);
      },
      { once: true },
    );
  });
}

$("#preview").addEventListener("click", () => (audio.paused ? playSound() : stopSound()));
$("#choose").addEventListener("click", () => $("#file").click());

$("#file").addEventListener("change", async () => {
  const [file] = $("#file").files;
  $("#file").value = "";
  if (!file) return;
  const message = $("#sound-message");
  if (file.size > MAX_FILE_MB * 1024 * 1024) {
    message.textContent = `${MAX_FILE_MB}MB보다 작은 파일을 골라 주세요.`;
    return;
  }
  message.textContent = "소리를 불러오는 중이에요.";
  try {
    useSound(await openSound(file), file.name);
  } catch {
    message.textContent = "재생할 수 없는 파일이에요. mp3, m4a, wav 파일을 골라 주세요.";
    return;
  }
  try {
    await saveSound(file);
    message.textContent = "이 소리로 바꿨어요.";
  } catch {
    message.textContent = "소리를 바꿨지만 저장하지 못했어요. 페이지를 새로 열면 기본 소리로 돌아가요.";
  }
});

$("#reset").addEventListener("click", async () => {
  useSound(new Audio(DEFAULT_SOUND));
  try {
    await removeSound();
    $("#sound-message").textContent = "기본 소리로 되돌렸어요.";
  } catch {
    $("#sound-message").textContent = "저장된 소리를 지우지 못했어요. 다시 눌러 주세요.";
    $("#reset").hidden = false;
  }
});

useSound(audio);
$("#choose").disabled = true;
loadSound()
  .then(async (file) => file && useSound(await openSound(file), file.name))
  .catch(() => {
    $("#sound-message").textContent = "저장한 소리를 불러오지 못해 기본 소리로 울려요.";
  })
  .finally(() => {
    $("#choose").disabled = false;
  });

// 가려진 탭에서는 페이지 타이머가 느려지므로 워커가 1초마다 깨웁니다.
const worker = new Worker("alarm-worker.js");
worker.addEventListener("message", tick);
document.addEventListener("visibilitychange", tick);
renderSettings();
renderRepeat();
tick();
