import assert from "node:assert/strict";
import test from "node:test";
import {
  buildInterestProfile,
  generateCustomChannelScript,
  generateRecommendScript,
  rankPapersPersonalized
} from "../js/recommend/engine.js";

const NOW = Date.parse("2026-12-29T12:00:00Z");
const DAY = 24 * 60 * 60 * 1000;

const PAPERS = [
  { id: "p1", domain: "Agent", keywords: ["Memory", "Coding"], authors: ["Alice"], upvotes: 30, date: "2026-11-01" },
  { id: "p2", domain: "Vision", keywords: ["Diffusion", "Editing"], authors: ["Bob"], upvotes: 60, date: "2026-10-01" },
  { id: "p3", domain: "RL", keywords: ["Safety", "Alignment"], authors: ["Carol"], upvotes: 20, date: "2026-12-01" }
];

test("buildInterestProfile weights likes, saves, deep reads, and decays old events", () => {
  const profile = buildInterestProfile({
    papers: PAPERS,
    likes: ["p1"],
    saves: ["p1"],
    follows: ["Alice"],
    savedTopics: ["Coding"],
    events: [
      { type: "dwell", dwellMs: 12000, topics: ["Memory"], ts: NOW },
      { type: "dwell", dwellMs: 2000, topics: ["Diffusion"], ts: NOW }, // below 10s threshold
      { type: "outbound", topics: ["Memory"], ts: NOW - 14 * DAY } // decayed by 2 half-lives
    ],
    removedTopics: [],
    now: NOW
  });

  assert.ok(profile.weights.coding > profile.weights.agent);
  assert.ok(profile.weights.memory > 0);
  assert.equal(profile.weights.diffusion, undefined);
  const memTopic = profile.topics.find((t) => t.topic === "memory");
  assert.equal(memTopic.evidence.deepReads, 2);
});

test("buildInterestProfile respects removedTopics for opt-out and restore", () => {
  const profile = buildInterestProfile({
    papers: PAPERS,
    likes: ["p1"],
    removedTopics: ["coding"],
    now: NOW
  });

  assert.equal(profile.weights.coding, undefined);
  assert.ok(profile.removed.some((t) => t.topic === "coding"));
});

test("rankPapersPersonalized boosts matching interest topics", () => {
  const profile = { weights: { agent: 12, memory: 10, coding: 10 } };
  const ranked = rankPapersPersonalized(PAPERS, profile, 0.2);
  assert.equal(ranked[0].id, "p1");
});

test("generated recommendation and channel scripts are valid JS without secrets", async () => {
  const recCode = generateRecommendScript({ weights: { agent: 5.5, llm: 3.2 } }, 0.35);
  assert.doesNotMatch(recCode, /sk-|apiKey|Authorization/i);
  const recMod = await import(`data:text/javascript;base64,${Buffer.from(recCode).toString("base64")}`);
  const out = recMod.default(PAPERS);
  assert.equal(out[0].id, "p1");

  const chCode = generateCustomChannelScript({
    name: "扩散测试",
    keywords: "diffusion",
    domain: "Vision",
    sortBy: "upvotes_desc"
  });
  const chMod = await import(`data:text/javascript;base64,${Buffer.from(chCode).toString("base64")}`);
  const filtered = chMod.default(PAPERS);
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].id, "p2");
});
