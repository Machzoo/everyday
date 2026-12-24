import assert from "node:assert/strict";
import { test } from "node:test";
import { ATTEND_WAIT_MS, SITES, buildMessage, countdown, findPosts, koreanDate, nextSite } from "../public/post.js";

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

const POSTS = [
  "https://freebene.com/lineage/1166493",
  "https://linfree.net/01/840374",
  "https://uami7.net/bbs/board.php?bo_table=manu5_51&wr_id=416",
  "https://www.pageon.xyz/community/promotion?post=ccc8be6f-a3d1-4c52-9f0e-2b7d61c0e8aa",
];

test("puts each post address in its own site's slot", () => {
  POSTS.forEach((url, index) => {
    assert.deepEqual(findPosts(` ${url}\n`), { found: [{ index, url }], error: null });
  });
  assert.equal(findPosts(POSTS.join("\n")).found.length, 4);
  assert.equal(findPosts("https://www.pageon.xyz/community/promotion?id=7").found[0].index, 3);
});

test("refuses addresses that are not posts", () => {
  const refused = [
    ...SITES.flatMap(({ writeUrl, attendUrl }) => [writeUrl, attendUrl ?? writeUrl]),
    "https://freebene.com/lineage",
    "https://freebene.com/",
    "https://linfree.net/01?page=2",
    "https://uami7.net/bbs/board.php?bo_table=manu5_51",
    "https://linfree.net/bbs/board.php?bo_table=attendance&wr_id=3",
    "https://example.com/1",
    "https://notlinfree.net/01/5",
    "그냥 글",
  ];
  for (const url of refused) {
    const { found, error } = findPosts(url);
    assert.deepEqual(found, [], url);
    assert.ok(error, url);
  }
});

test("builds the message only when all four addresses are there", () => {
  assert.equal(buildMessage(POSTS.slice(0, 3)), null);
  assert.equal(buildMessage(["a", null, "c", "d"]), null);
  assert.equal(buildMessage(POSTS), `닉네임 '종료' 홍보이벤트\n${POSTS.join("\n")}`);
  assert.equal(buildMessage(POSTS, " 새 문구 "), `새 문구\n${POSTS.join("\n")}`);
  assert.equal(buildMessage(POSTS, " "), POSTS.join("\n"));
});

test("moves to the next unfinished site, leaving a running countdown for last", () => {
  assert.equal(nextSite([], {}, 0), 0);
  assert.equal(nextSite(["a"], {}, 0), 1);
  assert.equal(nextSite(["a"], { 1: 5000 }, 0), 2);
  assert.equal(nextSite(["a"], { 1: 5000 }, 6000), 1);
  assert.equal(nextSite(["a", null, "c", "d"], { 1: 5000 }, 0), 1);
  assert.equal(nextSite(["a", "b", "c", "d"], {}, 0), -1);
});
