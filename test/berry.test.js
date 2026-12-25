import assert from "node:assert/strict";
import { test } from "node:test";
import { ITEMS, parseAdena, toAdena } from "../public/berry-prices.js";

test("converts berry prices at the target adena per 10,000 berries", () => {
  assert.equal(toAdena(10000, 1000000), 1000000);
  assert.equal(toAdena(350, 1000000), 35000);
  assert.equal(toAdena(20, 1234567), 2469);
  assert.equal(toAdena(350, 0), 0);
});

test("gives no result without a price or a target", () => {
  assert.equal(toAdena(null, 1000000), null);
  assert.equal(toAdena(350, null), null);
});

test("reads adena typed with commas or other text", () => {
  assert.equal(parseAdena("1,000,000"), 1000000);
  assert.equal(parseAdena("아데나"), null);
  assert.equal(parseAdena(""), null);
  assert.ok(Number.isSafeInteger(3000 * parseAdena("9".repeat(20))));
});

test("lists the twelve items", () => {
  assert.equal(ITEMS.length, 12);
  assert.deepEqual(ITEMS.filter((item) => item.berries === null).map((item) => item.name), ["빈 주문서 [레벨 4]"]);
});
