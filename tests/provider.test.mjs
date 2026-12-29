import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { normalizeHFPaper } from "../js/api/hf-papers.js";
import { extractReviewsFromReplies, normalizeNote } from "../js/api/openreview.js";

test("normalizeHFPaper maps real HuggingFace payload to unified schema", () => {
  const raw = {
    title: "WeTrain: Decoupling an Agent-Native Training Control Plane",
    summary: "We evaluate the contract across 19 adapter targets for ICLR 2026 Oral.",
    thumbnail: "https://cdn-thumbnails.huggingface.co/social-thumbnails/papers/2612.45090.png",
    numComments: 3,
    paper: {
      id: "2612.45090",
      authors: [{ name: "Xu Lin" }, { name: "Jane Doe" }],
      publishedAt: "2026-12-28T00:00:00.000Z",
      upvotes: 42,
      githubRepo: "https://github.com/example/wetrain",
      githubStars: 88
    }
  };

  const p = normalizeHFPaper(raw);
  assert.equal(p.id, "hf-2612.45090");
  assert.equal(p.arxivId, "2612.45090");
  assert.equal(p.venue, "ICLR 2026");
  assert.equal(p.decision, "Oral");
  assert.equal(p.domain, "Agent");
  assert.equal(p.upvotes, 42);
  assert.equal(p.githubStars, 88);
  assert.equal(p.pdfUrl, "https://arxiv.org/pdf/2612.45090.pdf");
  assert.ok(p.openreviewSearchUrl.startsWith("https://openreview.net/search?term="));
});

test("extractReviewsFromReplies and normalizeNote parse OpenReview directReplies", () => {
  const note = {
    id: "abc123",
    cdate: Date.parse("2025-10-01T00:00:00Z"),
    content: {
      title: { value: "Fast Sparse Attention for Agents" },
      abstract: { value: "Abstract body text." },
      authors: { value: ["Alice", "Bob"] },
      keywords: { value: ["agent", "sparse"] },
      venue: { value: "ICLR 2025 Spotlight" }
    },
    details: {
      directReplies: [
        {
          id: "rev1",
          replyto: "abc123",
          invitations: ["ICLR.cc/2025/Conference/Submission1/-/Official_Review"],
          signatures: ["ICLR.cc/2025/Conference/Submission1/Reviewer_X1"],
          content: {
            rating: { value: "8: accept, good paper" },
            confidence: { value: "4: confident" },
            summary: { value: "Very solid work." },
            strengths: { value: "Clear gains." },
            weaknesses: { value: "Needs more ablations." }
          }
        },
        {
          id: "reb1",
          replyto: "rev1",
          invitations: ["ICLR.cc/2025/Conference/Submission1/-/Official_Comment"],
          signatures: ["ICLR.cc/2025/Conference/Submission1/Authors"],
          content: {
            comment: { value: "We added ablations in Appendix C." }
          }
        }
      ]
    }
  };

  const parsed = extractReviewsFromReplies(note);
  assert.deepEqual(parsed.ratings, [8]);
  assert.deepEqual(parsed.confidences, [4]);
  assert.equal(parsed.reviews.length, 1);
  assert.match(parsed.reviews[0].text, /Very solid work/);
  assert.match(parsed.reviews[0].reply, /Appendix C/);

  const norm = normalizeNote(note, "ICLR 2025");
  assert.equal(norm.id, "or-abc123");
  assert.equal(norm.decision, "Spotlight");
  assert.equal(norm.ratings[0], 8);
  assert.equal(norm.url, "https://openreview.net/forum?id=abc123");
});

test("data/papers.json snapshot exists and satisfies schema", async () => {
  const raw = await readFile(new URL("../data/papers.json", import.meta.url), "utf8");
  const snap = JSON.parse(raw);
  assert.ok(Array.isArray(snap.papers));
  assert.ok(snap.papers.length >= 35, `Expected >= 35 real papers, got ${snap.papers.length}`);
  const first = snap.papers[0];
  assert.ok(first.id && first.title && first.pdfUrl.startsWith("https://arxiv.org/pdf/"));
  assert.ok(first.thumbnail.startsWith("https://"));
  assert.ok(Array.isArray(first.authors) && first.authors.length > 0);
});
