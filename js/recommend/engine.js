import { getHotScore } from "../metrics.js";

const DAY_MS = 24 * 60 * 60 * 1000;
const HALF_LIFE_DAYS = 7;

function normTopic(raw = "") {
  return String(raw || "").trim().replace(/^#/, "").toLowerCase();
}

function getPaperTopics(paper) {
  const set = new Set();
  if (paper?.domain) set.add(normTopic(paper.domain));
  for (const kw of paper?.keywords || []) {
    const t = normTopic(kw);
    if (t) set.add(t);
  }
  return [...set].slice(0, 6);
}

function decayWeight(ts, now = Date.now()) {
  if (!ts) return 1;
  const ageDays = Math.max(0, (now - ts) / DAY_MS);
  return Math.pow(0.5, ageDays / HALF_LIFE_DAYS);
}

export function buildInterestProfile({
  papers = [],
  likes = [],
  saves = [],
  follows = [],
  savedTopics = [],
  events = [],
  removedTopics = [],
  now = Date.now()
} = {}) {
  const paperMap = new Map(papers.map((p) => [p.id, p]));
  const removedSet = new Set(removedTopics.map(normTopic));
  const stats = new Map();

  const ensure = (topic) => {
    const key = normTopic(topic);
    if (!key) return null;
    if (!stats.has(key)) {
      stats.set(key, {
        topic: key,
        score: 0,
        evidence: {
          likes: 0,
          saves: 0,
          savedTopics: 0,
          deepReads: 0,
          follows: 0
        }
      });
    }
    return stats.get(key);
  };

  for (const t of savedTopics) {
    const entry = ensure(t);
    if (!entry) continue;
    entry.score += 5;
    entry.evidence.savedTopics += 1;
  }

  for (const id of likes) {
    const p = paperMap.get(id);
    if (!p) continue;
    for (const t of getPaperTopics(p)) {
      const entry = ensure(t);
      if (!entry) continue;
      entry.score += 3;
      entry.evidence.likes += 1;
    }
  }

  for (const id of saves) {
    const p = paperMap.get(id);
    if (!p) continue;
    for (const t of getPaperTopics(p)) {
      const entry = ensure(t);
      if (!entry) continue;
      entry.score += 4;
      entry.evidence.saves += 1;
    }
  }

  if (follows.length) {
    const followSet = new Set(follows.map((a) => String(a).toLowerCase()));
    for (const p of papers) {
      if ((p.authors || []).some((a) => followSet.has(String(a).toLowerCase()))) {
        for (const t of getPaperTopics(p)) {
          const entry = ensure(t);
          if (!entry) continue;
          entry.score += 2.2;
          entry.evidence.follows += 1;
        }
      }
    }
  }

  // Only meaningful behavioral events count: deep dwell (>= 10s), outbound click, tag click, like/save
  for (const ev of events.slice(0, 500)) {
    const w = decayWeight(ev.ts, now);
    let boost = 0;
    let bucket = null;
    if (ev.type === "dwell" && ev.dwellMs >= 10000) {
      boost = 2.5 * w;
      bucket = "deepReads";
    } else if (ev.type === "outbound") {
      boost = 3.0 * w;
      bucket = "deepReads";
    } else if (ev.type === "tag_click") {
      boost = 1.6 * w;
    } else if (ev.type === "hide") {
      boost = -2.2 * w;
    }
    if (!boost) continue;
    for (const rawTopic of ev.topics || []) {
      const entry = ensure(rawTopic);
      if (!entry) continue;
      entry.score += boost;
      if (bucket) entry.evidence[bucket] += 1;
    }
  }

  const active = [];
  const removed = [];
  for (const entry of stats.values()) {
    const rounded = {
      ...entry,
      score: Math.round(Math.max(-6, Math.min(24, entry.score)) * 100) / 100
    };
    if (removedSet.has(entry.topic)) {
      removed.push(rounded);
    } else if (rounded.score !== 0) {
      active.push(rounded);
    }
  }

  active.sort((a, b) => b.score - a.score);
  removed.sort((a, b) => b.score - a.score);

  const weights = {};
  for (const item of active) {
    weights[item.topic] = item.score;
  }

  return {
    topics: active,
    removed,
    weights,
    updatedAt: new Date(now).toISOString()
  };
}

export function scorePaperForUser(paper, profile, exploreBalance = 0.35) {
  const hot = getHotScore(paper);
  const weights = profile?.weights || {};
  const paperTopics = getPaperTopics(paper);

  let affinity = 0;
  for (const t of paperTopics) {
    if (weights[t] != null) affinity += weights[t];
  }

  // Clamp affinity boost so popular papers aren't completely drowned
  const clampedAffinity = Math.max(-18, Math.min(36, affinity * 3.5));
  const balance = Math.max(0, Math.min(1, Number(exploreBalance ?? 0.35)));
  const freshnessBonus = paper?.date >= "2026-01-01" ? 8 : 0;

  return hot * (0.55 + balance * 0.45) + clampedAffinity * (1 - balance * 0.65) + freshnessBonus * balance;
}

export function rankPapersPersonalized(papers = [], profile = null, exploreBalance = 0.35) {
  if (!profile || !Object.keys(profile.weights || {}).length) {
    return [...papers].sort((a, b) => getHotScore(b) - getHotScore(a));
  }
  return [...papers].sort(
    (a, b) => scorePaperForUser(b, profile, exploreBalance) - scorePaperForUser(a, profile, exploreBalance)
  );
}

export function generateRecommendScript(profile = { weights: {} }, exploreBalance = 0.35) {
  const snapshotWeights = {};
  const entries = Object.entries(profile.weights || {})
    .sort((a, b) => b[1] - a[1])
    .slice(0, 24);
  for (const [k, v] of entries) {
    snapshotWeights[k] = Number(v.toFixed(2));
  }

  return `// 小论书 · 导出推荐脚本（仅含脱敏主题权重快照，不含任何密钥或浏览日志）
export const TOPIC_WEIGHTS = ${JSON.stringify(snapshotWeights, null, 2)};
export const EXPLORE_BALANCE = ${Number(exploreBalance.toFixed(2))};

export default function recommend(papers = []) {
  return [...papers]
    .map((paper) => {
      const topics = [
        paper.domain || "",
        ...(Array.isArray(paper.keywords) ? paper.keywords : [])
      ]
        .map((t) => String(t).trim().toLowerCase())
        .filter(Boolean);

      let affinity = 0;
      for (const t of new Set(topics)) {
        if (TOPIC_WEIGHTS[t] != null) affinity += TOPIC_WEIGHTS[t];
      }

      const upvotes = Number(paper.upvotes || 0);
      const hot = Math.log10(upvotes + 1) * 18 + (Array.isArray(paper.ratings) && paper.ratings.length
        ? (paper.ratings.reduce((a, b) => a + b, 0) / paper.ratings.length) * 9
        : 40);

      const score = hot * (0.55 + EXPLORE_BALANCE * 0.45) + affinity * 3.5 * (1 - EXPLORE_BALANCE * 0.65);
      return { ...paper, _score: Number(score.toFixed(2)) };
    })
    .sort((a, b) => b._score - a._score);
}
`;
}

export function generateCustomChannelScript(channel) {
  const safeChannel = {
    name: channel.name,
    keywords: channel.keywords || "",
    venue: channel.venue || "",
    domain: channel.domain || "",
    minUpvotes: Number(channel.minUpvotes || 0),
    minRating: Number(channel.minRating || 0),
    sortBy: channel.sortBy || "hot"
  };

  return `// 小论书 · 自定义频道脚本：${safeChannel.name}
export const CHANNEL_RULE = ${JSON.stringify(safeChannel, null, 2)};

export function query(papers = []) {
  const kws = CHANNEL_RULE.keywords
    .split(/[,，\\s]+/)
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);

  return papers.filter((p) => {
    if (CHANNEL_RULE.venue && !String(p.venue || "").toLowerCase().includes(CHANNEL_RULE.venue.toLowerCase())) return false;
    if (CHANNEL_RULE.domain && String(p.domain || "").toLowerCase() !== CHANNEL_RULE.domain.toLowerCase()) return false;
    if (Number(p.upvotes || 0) < CHANNEL_RULE.minUpvotes) return false;
    if (CHANNEL_RULE.minRating > 0) {
      const ratings = Array.isArray(p.ratings) ? p.ratings : [];
      const avg = ratings.length ? ratings.reduce((a, b) => a + b, 0) / ratings.length : 0;
      if (avg < CHANNEL_RULE.minRating) return false;
    }
    if (kws.length) {
      const hay = [p.title, p.abstract, p.tldr, ...(p.keywords || [])].join(" ").toLowerCase();
      if (!kws.some((kw) => hay.includes(kw))) return false;
    }
    return true;
  });
}

export default function rank(papers = []) {
  const list = query(papers);
  if (CHANNEL_RULE.sortBy === "recent") return list.sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
  if (CHANNEL_RULE.sortBy === "upvotes_desc") return list.sort((a, b) => (b.upvotes || 0) - (a.upvotes || 0));
  return list.sort((a, b) => (b.upvotes || 0) + (b.githubStars || 0) - ((a.upvotes || 0) + (a.githubStars || 0)));
}
`;
}
