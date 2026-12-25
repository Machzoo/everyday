import { ITEMS, parseAdena, toAdena } from "./berry-prices.js";

const TARGET_KEY = "berry-target";
const input = document.querySelector("#target");
const format = (number) => number.toLocaleString("ko-KR");

function readTarget() {
  try {
    return localStorage.getItem(TARGET_KEY) ?? "";
  } catch {
    return "";
  }
}

function writeTarget(value) {
  try {
    localStorage.setItem(TARGET_KEY, value);
  } catch {
    // 저장할 수 없어도 계산은 그대로 됩니다.
  }
}

const results = ITEMS.map(({ name, berries }) => {
  const row = document.createElement("tr");
  const title = document.createElement("th");
  title.scope = "row";
  title.textContent = name;
  const price = document.createElement("td");
  price.textContent = berries === null ? "가격 미정" : format(berries);
  const result = document.createElement("td");
  row.append(title, price, result);
  document.querySelector("#items").append(row);
  return { berries, result };
});

function render() {
  const target = parseAdena(input.value);
  for (const { berries, result } of results) {
    const adena = toAdena(berries, target);
    result.textContent = adena === null ? "-" : format(adena);
  }
}

// 쉼표를 다시 넣어도 커서가 같은 숫자 뒤에 있게 합니다.
function addCommas() {
  const after = input.value.slice(input.selectionEnd).replace(/\D/g, "").length;
  const target = parseAdena(input.value);
  input.value = target === null ? "" : format(target);
  let caret = input.value.length;
  for (let left = after; left > 0 && caret > 0; caret -= 1) {
    if (/\d/.test(input.value[caret - 1])) left -= 1;
  }
  input.setSelectionRange(caret, caret);
}

input.addEventListener("input", (event) => {
  if (event.isComposing) return;
  addCommas();
  writeTarget(input.value);
  render();
});
input.addEventListener("compositionend", () => {
  addCommas();
  writeTarget(input.value);
  render();
});

const saved = parseAdena(readTarget());
if (saved !== null) input.value = format(saved);
render();
