import assert from "node:assert/strict";
import test from "node:test";
import {
  buildAgentPrompt,
  buildBibTeX,
  buildCitation,
  buildMarkdownNote,
  escapeHtml,
  getAverageRating,
  getEngagementScore,
  getHotScore,
  getRatingSpread,
  getScoreDistribution,
  safeUrl
} from "../js/metrics.js";

const SAMPLE = {
  id: "test-1",
  arxivId: "2601.12345",
  venue: "ICLR 2026",
  decision: "Oral",
  domain: "LLM",
  title: "Test Sparse Reasoning <Script>",
  tldr: "Saves tokens cleanly.",
  abstract: "We reduce tokens by 50%.",
  authors: ["Lin Wei", "Alex Kim"],
  keywords: ["Reasoning", "LLM"],
  date: "2026-01-15",
  upvotes: 120,
  githubRepo: "https://github.com/example/repo",
  githubStars: 350,
  ratings: [8, 6, 9, 5],
  confidences: [4, 3, 5, 4],
  url: "https://arxiv.org/abs/2601.12345",
  arxivUrl: "https://arxiv.org/abs/2601.12345",
  pdfUrl: "https://arxiv.org/pdf/2601.12345.pdf",
  reviews: [{ reviewer: "R1", rating: 8, text: "Solid work", reply: "Thanks!" }]
};

test("escapeHtml neutralizes HTML metacharacters", () => {
  assert.equal(escapeHtml(`<img src=x onerror="alert('1')">&`), "&lt;img src=x onerror=&quot;alert(&#39;1&#39;)&quot;&gt;&amp;");
});

test("safeUrl allows http/https and rejects javascript/data URLs", () => {
  assert.equal(safeUrl("https://arxiv.org/abs/1234"), "https://arxiv.org/abs/1234");
  assert.equal(safeUrl("http://127.0.0.1:5178/"), "http://127.0.0.1:5178/");
  assert.equal(safeUrl("javascript:alert(1)"), "#");
  assert.equal(safeUrl("data:text/html,hi"), "#");
  assert.equal(safeUrl(""), "#");
});

test("rating helpers compute average, spread, and distribution", () => {
  assert.equal(getAverageRating(SAMPLE), 7);
  assert.equal(getRatingSpread(SAMPLE), 4);
  assert.equal(getAverageRating({ ratings: [] }), null);
  assert.equal(getRatingSpread({ ratings: [7] }), 0);

  const dist = getScoreDistribution(SAMPLE);
  assert.equal(dist.count, 4);
  assert.equal(dist.min, 5);
  assert.equal(dist.max, 9);
  assert.equal(dist.bars.length, 4);
  assert.equal(dist.bars[0].confidence, 4);
});

test("engagement and hot score respond to ratings, upvotes, and stars", () => {
  assert.ok(getEngagementScore(SAMPLE) > getEngagementScore({ upvotes: 0, githubStars: 0 }));
  assert.ok(getHotScore(SAMPLE) > getHotScore({ ratings: [4, 4], upvotes: 0 }));
});

test("citation, BibTeX, Markdown, and Agent prompt format cleanly", () => {
  assert.match(buildCitation(SAMPLE), /Lin Wei et al\./);
  const bib = buildBibTeX(SAMPLE);
  assert.match(bib, /^@article\{wei2026test,/);
  assert.match(bib, /arXiv:2601\.12345/);

  const md = buildMarkdownNote(SAMPLE, [{ rating: 9, text: "Great idea" }]);
  assert.match(md, /## 同行评审摘录/);
  assert.match(md, /\[9\/10\] Great idea/);

  const prompt = buildAgentPrompt(SAMPLE);
  assert.match(prompt, /请帮我精读并拆解这篇论文/);
  assert.match(prompt, /https:\/\/arxiv\.org\/pdf\/2601\.12345\.pdf/);
});
