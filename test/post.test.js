import assert from "node:assert/strict";
import { test } from "node:test";
import { ATTEND_WAIT_MS, SITES, countdown, koreanDate } from "../public/post.js";

// UTC로는 23일이지만 한국은 이미 24일인 시각
const now = new Date("2026-12-23T15:30:00Z");

test("knows the Korean date and weekday", () => {
  assert.deepEqual(koreanDate(now), { date: "2026-12-24", weekday: "목요일" });
});

test("every site has valid addresses", () => {
  assert.equal(SITES.length, 4);
  for (const { writeUrl, attendUrl } of SITES) {
    assert.ok(URL.canParse(writeUrl));
    if (attendUrl) assert.ok(URL.canParse(attendUrl));
  }
});

test("counts down from 1:10 and ends at zero", () => {
  assert.equal(countdown(ATTEND_WAIT_MS, 0), "1:10");
  assert.equal(countdown(ATTEND_WAIT_MS, 10_500), "1:00");
  assert.equal(countdown(ATTEND_WAIT_MS, 69_999), "0:01");
  assert.equal(countdown(ATTEND_WAIT_MS, ATTEND_WAIT_MS), null);
});
