import assert from "node:assert/strict";
import { test } from "node:test";
import { ATTEND_WAIT_MS, calendarUrl, countdown, koreanDate, loadSites, saveSites, webUrl } from "../public/post.js";

// UTC로는 23일이지만 한국은 이미 24일인 시각
const now = new Date("2026-12-23T15:30:00Z");

test("knows the Korean date and weekday", () => {
  assert.deepEqual(koreanDate(now), { date: "2026-12-24", weekday: "목요일" });
});

test("builds a daily reminder in Korean time", () => {
  const params = new URL(calendarUrl("09:05", "https://example.com", now)).searchParams;
  assert.equal(params.get("dates"), "20261224T090500/20261224T090500");
  assert.equal(params.get("ctz"), "Asia/Seoul");
  assert.equal(params.get("recur"), "RRULE:FREQ=DAILY");
});

test("only links to web addresses", () => {
  assert.equal(webUrl(" https://example.com/a "), "https://example.com/a");
  assert.equal(webUrl("javascript:alert(1)"), null);
  assert.equal(webUrl(""), null);
});

test("keeps default sites for missing, empty or broken saved values", () => {
  assert.equal(loadSites(null).length, 4);
  assert.deepEqual(loadSites("{broken"), loadSites(null));
  const sites = loadSites(JSON.stringify([{ writeUrl: "" }, { name: "둘째" }]));
  assert.equal(sites[0].writeUrl, "https://freebene.com/lineage/write");
  assert.equal(sites[1].name, "둘째");
});

test("saves only what differs from the defaults", () => {
  const sites = loadSites(null);
  sites[2].writeUrl = "https://example.com/w";
  assert.equal(saveSites(sites), '[{},{},{"writeUrl":"https://example.com/w"},{}]');
  assert.deepEqual(loadSites(saveSites(sites)), sites);
});

test("counts down from 1:10 and ends at zero", () => {
  assert.equal(countdown(ATTEND_WAIT_MS, 0), "1:10");
  assert.equal(countdown(ATTEND_WAIT_MS, 10_500), "1:00");
  assert.equal(countdown(ATTEND_WAIT_MS, 69_999), "0:01");
  assert.equal(countdown(ATTEND_WAIT_MS, ATTEND_WAIT_MS), null);
});
