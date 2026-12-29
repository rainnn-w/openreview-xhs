import { SAMPLE_PAPERS } from "../data/samples.js";
import { fetchAuthorPapers, fetchHFDailyPapers, searchHFPapers } from "./hf-papers.js";
import { fetchOpenReviewSubmissions } from "./openreview.js";

const SNAPSHOT_URL = "./data/papers.json";

let snapshotCache = null;

function mergeUnique(...lists) {
  const seen = new Set();
  const out = [];
  for (const list of lists) {
    if (!Array.isArray(list)) continue;
    for (const item of list) {
      if (!item || !item.id || seen.has(item.id)) continue;
      seen.add(item.id);
      out.push(item);
    }
  }
  return out;
}

export async function loadSnapshotPapers() {
  if (snapshotCache) return snapshotCache;
  try {
    const res = await fetch(SNAPSHOT_URL, { headers: { Accept: "application/json" } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const papers = Array.isArray(data?.papers) ? data.papers : [];
    snapshotCache = {
      generatedAt: data?.generatedAt || "",
      papers
    };
    return snapshotCache;
  } catch {
    return { generatedAt: "", papers: [] };
  }
}

export async function loadInitialFeed({ sourceMode = "hybrid", openreviewConfig = {} } = {}) {
  const snapshot = await loadSnapshotPapers();

  if (sourceMode === "live-hf") {
    try {
      const daily = await fetchHFDailyPapers({ limit: 30, page: 0 });
      return {
        papers: mergeUnique(daily, snapshot.papers, SAMPLE_PAPERS),
        liveCount: daily.length,
        generatedAt: snapshot.generatedAt,
        sourceLabel: "HF Papers 实时"
      };
    } catch (err) {
      return {
        papers: mergeUnique(snapshot.papers, SAMPLE_PAPERS),
        liveCount: 0,
        generatedAt: snapshot.generatedAt,
        sourceLabel: "快照 + 审稿精选",
        warning: `HF 实时接口暂不可用（${err?.message || "网络异常"}），已回退到本地真实快照。`
      };
    }
  }

  if (sourceMode === "openreview") {
    try {
      const notes = await fetchOpenReviewSubmissions({
        invitation: openreviewConfig.invitation || "ICLR.cc/2025/Conference/-/Submission",
        venueLabel: openreviewConfig.venueLabel || "ICLR 2025",
        limit: 24,
        baseUrl: openreviewConfig.proxyUrl || "",
        token: openreviewConfig.token || ""
      });
      return {
        papers: mergeUnique(notes, SAMPLE_PAPERS, snapshot.papers),
        liveCount: notes.length,
        generatedAt: snapshot.generatedAt,
        sourceLabel: "OpenReview API v2"
      };
    } catch (err) {
      return {
        papers: mergeUnique(SAMPLE_PAPERS, snapshot.papers),
        liveCount: 0,
        generatedAt: snapshot.generatedAt,
        sourceLabel: "快照 + 审稿精选",
        error: err
      };
    }
  }

  // Default "hybrid": real snapshot papers + curated peer-review theater
  return {
    papers: mergeUnique(snapshot.papers, SAMPLE_PAPERS),
    liveCount: snapshot.papers.length,
    generatedAt: snapshot.generatedAt,
    sourceLabel: snapshot.papers.length ? "真实论文快照 + 审稿精选" : "审稿剧场精选"
  };
}

function channelToSearchQuery(channel = "") {
  if (!channel || channel === "all" || channel === "reviews") return "";
  if (channel === "high" || channel === "controversial" || channel === "oral") return "ICLR";
  if (channel === "ICLR") return "ICLR";
  if (channel === "NeurIPS") return "NeurIPS";
  if (channel === "ICML") return "ICML";
  if (channel === "Vision") return "diffusion vision image";
  if (channel === "Multimodal") return "multimodal VLM";
  if (channel === "RL") return "reinforcement learning RLHF";
  if (channel === "Systems") return "CUDA kernel inference";
  return channel;
}

export async function fetchNextBatch({
  channel = "all",
  query = "",
  page = 1,
  seenIds = new Set()
} = {}) {
  const effectiveQuery = query.trim().replace(/^#/, "") || channelToSearchQuery(channel);
  let incoming = [];

  if (effectiveQuery) {
    const searchHits = await searchHFPapers(effectiveQuery, { limit: 36 });
    incoming = searchHits;
  } else {
    incoming = await fetchHFDailyPapers({ limit: 24, page });
    if (!incoming.length) {
      // Fall back to rotating topic search for endless refresh feel
      const fallbacks = ["LLM reasoning", "autonomous agent", "multimodal video", "reinforcement learning", "diffusion"];
      const topic = fallbacks[page % fallbacks.length];
      incoming = await searchHFPapers(topic, { limit: 24 });
    }
  }

  const fresh = incoming.filter((p) => p && !seenIds.has(p.id));
  return {
    papers: fresh,
    totalFetched: incoming.length,
    queryUsed: effectiveQuery || `HF Daily (p=${page})`
  };
}

export async function fetchAuthorWorks(authorName, localPool = []) {
  const name = String(authorName || "").trim();
  const lower = name.toLowerCase();
  const localMatches = localPool.filter((p) =>
    (p.authors || []).some((a) => String(a).toLowerCase().includes(lower))
  );

  let remoteMatches = [];
  if (name && name !== "Anonymous Authors") {
    try {
      remoteMatches = await fetchAuthorPapers(name, { limit: 16 });
    } catch {
      remoteMatches = [];
    }
  }

  return mergeUnique(localMatches, remoteMatches).sort((a, b) => (b.upvotes || 0) - (a.upvotes || 0));
}
