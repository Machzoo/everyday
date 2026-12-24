import { koreanDate } from "./post.js";
import {
  LAST_DAY,
  LAST_WEEK,
  clock,
  dateOf,
  dayNumber,
  daysIn,
  nearHours,
  visibleOn,
  weekOf,
  weekdayOf,
} from "./schedule.js";

const $ = (selector) => document.querySelector(selector);
// 좁은 화면에서는 하루씩, 넓은 화면에서는 일주일을 한꺼번에 보여 줍니다.
const narrow = matchMedia("(max-width: 70rem)");

// 직접 고르기 전에는 오늘을 따라갑니다.
let picked = null;
let fullDay = false;
let hours;
let drawn = "";

// 오픈일을 모르면 일주일이 꽉 찬 첫 주의 같은 요일을, 기간 밖이면 가까운 끝을 보여 줍니다.
function defaultDay(today, weekday) {
  if (today === null) return daysIn(1).find((day) => weekdayOf(day) === weekday);
  return Math.min(Math.max(today, 1), LAST_DAY);
}

function element(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

const two = (number) => String(number).padStart(2, "0");
const hourText = (hour) => `${two((hour + 24) % 24)}:00`;

// 시간축에서의 위치. 한 시간의 높이는 calendar.css의 --hour입니다.
function place(node, at, until) {
  node.style.setProperty("--at", (at - hours.from * 60) / 60);
  if (until) node.style.setProperty("--long", (until - at) / 60);
  return node;
}

function eventBlock({ name, kind, start, end, at, until, side }) {
  const time = element("span", {}, start, element("wbr"), `~${end}`);
  const block = element(
    "div",
    { className: `event ${kind} ${side}` },
    element("strong", { textContent: name }),
    time,
  );
  return place(block, Math.max(at, hours.from * 60), Math.min(until, hours.to * 60));
}

function battleBlock({ time, at }) {
  const block = element("div", { className: "battle" }, element("strong", { textContent: time }), " 배틀존");
  return place(block, at);
}

function heading(day, today) {
  const label = [`${day}일차`, dateOf(day), day === today && "오늘"].filter(Boolean).join(" · ");
  return element("h2", {}, weekdayOf(day), element("small", { textContent: label }));
}

function column(day, today) {
  const { battles, events } = visibleOn(day, hours);
  const items = [...events.map((e) => [e.at, eventBlock(e)]), ...battles.map((b) => [b.at, battleBlock(b)])];
  items.sort(([a], [b]) => a - b);
  return element(
    "section",
    { className: day === today ? "day now" : "day" },
    heading(day, today),
    element("div", { className: "track" }, ...items.map(([, node]) => node)),
  );
}

function axis() {
  const labels = [];
  for (let hour = hours.from; hour < hours.to; hour++) {
    const label = element("div", { className: "hour" }, hourText(hour));
    if (hour < 0) label.append(element("small", { textContent: "전날" }));
    if (hour >= 24) label.append(element("small", { textContent: "다음날" }));
    labels.push(place(label, hour * 60));
  }
  return element(
    "div",
    { className: "axis" },
    element("div", { className: "corner" }),
    element("div", { className: "track" }, ...labels),
  );
}

function pick(day) {
  picked = day;
  redraw();
}

function dayButton(day, shown, today) {
  const button = element("button", { textContent: weekdayOf(day) });
  button.setAttribute("aria-pressed", day === shown);
  button.setAttribute("aria-label", `${day}일차 ${weekdayOf(day)}요일`);
  button.classList.toggle("now", day === today);
  button.addEventListener("click", () => {
    pick(day);
    document.querySelector('#days [aria-pressed="true"]').focus();
  });
  return button;
}

function render() {
  const { date, weekday } = koreanDate();
  const today = dayNumber(date);
  const shown = picked ?? defaultDay(today, weekday[0]);
  const week = weekOf(shown);
  const inWeek = daysIn(week);
  const days = narrow.matches ? [shown] : inWeek;
  hours = fullDay ? { from: 0, to: 24 } : nearHours(clock());

  $("#today").textContent = `오늘 ${date} ${weekday}${today === null ? " · 오픈일 미정" : ""}`;
  $("#week").textContent = `${inWeek[0]}~${inWeek.at(-1)}일차`;
  $("#previous").disabled = week === 0;
  $("#following").disabled = week === LAST_WEEK;
  $("#previous").onclick = () => pick(daysIn(week - 1)[0]);
  $("#following").onclick = () => pick(daysIn(week + 1)[0]);
  $("#days").replaceChildren(...inWeek.map((day) => dayButton(day, shown, today)));
  $("#toggle").textContent = fullDay ? "지금 4시간만 보기" : "24시간 보기";

  $("#grid").style.setProperty("--hours", hours.to - hours.from);
  $("#grid").replaceChildren(
    axis(),
    ...days.map((day) => column(day, today)),
    element("div", { id: "now-line" }),
  );
}

// 시간이 바뀔 때만 다시 그려, 고르던 버튼의 포커스를 잃지 않게 합니다.
function tick() {
  const minute = clock();
  const hour = Math.floor(minute / 60);
  const key = `${koreanDate().date} ${hour}`;
  if (key !== drawn) {
    drawn = key;
    render();
  }
  const range = fullDay ? "" : ` · ${hourText(hours.from)}~${hourText(hours.to)}`;
  $("#now-text").textContent = `지금 ${two(hour)}:${two(minute % 60)}${range}`;
  place($("#now-line"), minute);
}

function redraw() {
  drawn = "";
  tick();
}

$("#toggle").addEventListener("click", () => {
  fullDay = !fullDay;
  redraw();
});
narrow.addEventListener("change", redraw);
document.addEventListener("visibilitychange", tick);
setInterval(tick, 5_000);
tick();
