import { koreanDate } from "./post.js";
import {
  LAST_DAY,
  LAST_WEEK,
  dateOf,
  dayNumber,
  daysIn,
  rows,
  weekOf,
  weekdayOf,
} from "./schedule.js";

const $ = (selector) => document.querySelector(selector);
// 좁은 화면에서는 하루씩, 넓은 화면에서는 일주일을 한꺼번에 보여 줍니다.
const narrow = matchMedia("(max-width: 60rem)");

// 직접 고르기 전에는 오늘을 따라갑니다.
let picked = null;

// 오픈일을 모르면 일주일이 꽉 찬 첫 주(4일차)부터, 기간 밖이면 가까운 끝을 보여 줍니다.
function defaultDay(today) {
  return today === null ? 4 : Math.min(Math.max(today, 1), LAST_DAY);
}

function element(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

function chip({ name, kind, start, end }) {
  return element(
    "div",
    { className: `event ${kind}` },
    element("strong", { textContent: name }),
    element("span", { textContent: `${start}~${end}` }),
  );
}

function row({ time, battle, cells }, days, today) {
  const line = element("tr", {}, element("th", { scope: "row", textContent: time }));
  if (battle) {
    line.className = "battle";
    line.append(element("td", { colSpan: days.length, textContent: "배틀존" }));
  } else {
    cells.forEach((events, i) =>
      line.append(
        element("td", { className: days[i] === today ? "now" : "" }, ...events.map(chip)),
      ),
    );
  }
  return line;
}

function pick(day) {
  picked = day;
  render();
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

function heading(day, today) {
  const label = [`${day}일차`, dateOf(day), day === today && "오늘"].filter(Boolean).join(" · ");
  return element(
    "th",
    { scope: "col", className: day === today ? "now" : "" },
    weekdayOf(day),
    element("small", { textContent: label }),
  );
}

function render() {
  const { date, weekday } = koreanDate();
  const today = dayNumber(date);
  const shown = picked ?? defaultDay(today);
  const week = weekOf(shown);
  const inWeek = daysIn(week);
  const days = narrow.matches ? [shown] : inWeek;

  $("#today").textContent = `오늘 ${date} ${weekday}${today === null ? " · 오픈일 미정" : ""}`;
  $("#week").textContent = `${inWeek[0]}~${inWeek.at(-1)}일차`;
  $("#previous").disabled = week === 0;
  $("#following").disabled = week === LAST_WEEK;
  $("#previous").onclick = () => pick(daysIn(week - 1)[0]);
  $("#following").onclick = () => pick(daysIn(week + 1)[0]);
  $("#days").replaceChildren(...inWeek.map((day) => dayButton(day, shown, today)));
  $("thead").replaceChildren(
    element(
      "tr",
      {},
      element("th", { scope: "col", textContent: "시작" }),
      ...days.map((day) => heading(day, today)),
    ),
  );
  $("tbody").replaceChildren(...rows(days).map((item) => row(item, days, today)));
}

narrow.addEventListener("change", render);
document.addEventListener("visibilitychange", render);
// 날짜가 바뀔 때만 다시 그려, 고르던 버튼의 포커스를 잃지 않게 합니다.
let drawnDate = koreanDate().date;
setInterval(() => {
  const { date } = koreanDate();
  if (date === drawnDate) return;
  drawnDate = date;
  render();
}, 60_000);
render();
