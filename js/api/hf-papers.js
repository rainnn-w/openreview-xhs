const HF_API_BASE = "https://huggingface.co/api";
const CACHE_TTL_MS = 10 * 60 * 1000;
const cache = new Map();

const PALETTES = [
  ["#ff416c", "#ff4b2b"],
  ["#667eea", "#764ba2"],
  ["#00b09b", "#96c93d"],
  ["#2193b0", "#6dd5ed"],
  ["#8e2de2", "#4a00e0"],
  ["#ee0979", "#ff6a00"],
  ["#11998e", "#38ef7d"],
  ["#3a7bd5", "#00d2ff"],
  ["#fc466b", "#3f5efb"],
  ["#f7971e", "#ffd200"],
  ["#4f46e5", "#06b6d4"],
  ["#be123c", "#f43f5e"]
];

const KEYWORD_PATTERNS = [
  ["Reasoning", /\b(reason(?:ing)?|chain-of-thought|cot|thinking)\b/i],
  ["Coding", /\b(code|coding|software engineering|swe-bench|kernel|cuda)\b/i],
  ["Agent", /\b(agent(?:ic|s)?|tool[- ]use|workflow|browser)\b/i],
  ["Memory", /\b(memory|episodic|long[- ]context|kv[- ]cache)\b/i],
  ["Diffusion", /\b(diffusion|rectified flow|flow matching)\b/i],
  ["Video", /\b(video|world model|motion)\b/i],
  ["Vision", /\b(vision|image|3d|segmentation|ocr|visual)\b/i],
  ["Multimodal", /\b(multimodal|vlm|vision-language|audio-visual|omni)\b/i],
  ["RL", /\b(reinforcement learning|rlhf|grpo|ppo|reward|policy optimization)\b/i],
  ["Alignment", /\b(alignment|safety|jailbreak|hallucination|red-teaming)\b/i],
  ["Efficiency", /\b(efficien(?:t|cy)|quantiz|sparse|distill|prun|fast|latency)\b/i],
  ["Benchmark", /\b(benchmark|evaluation|evals|dataset)\b/i],
  ["Robotics", /\b(robot(?:ic|s)?|embodied|manipulation|control)\b/i],
  ["LLM", /\b(llm|language model|transformer|moe|mixture-of-experts)\b/i]
];

function hashIndex(str, mod) {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (h * 31 + str.charCodeAt(i)) >>> 0;
  }
  return h % mod;
}

function cleanText(raw = "") {
  return String(raw).replace(/\s+/g, " ").trim();
}

function inferVenue(text = "", fallback = "HF Daily") {
  const m = text.match(/\b(ICLR|NeurIPS|ICML|CVPR|ACL|EMNLP|AAAI|RSS|CoRL)\s*(202[4-7])\b/i);
  if (m) {
    const map = {
      iclr: "ICLR",
      neurips: "NeurIPS",
      icml: "ICML",
      cvpr: "CVPR",
      acl: "ACL",
      emnlp: "EMNLP",
      aaai: "AAAI",
      rss: "RSS",
      corl: "CoRL"
    };
    return `${map[m[1].toLowerCase()] || m[1].toUpperCase()} ${m[2]}`;
  }
  return fallback;
}

function inferDecision(text = "", venue = "") {
  if (/\boral\b/i.test(text)) return "Oral";
  if (/\bspotlight\b/i.test(text)) return "Spotlight";
  if (venue !== "HF Daily" && venue !== "arXiv") return "Poster";
  return "Preprint";
}

function inferDomain(text = "") {
  if (/(agent|tool[- ]use|swe-bench|coding agent|autonomous|workflow)/i.test(text)) return "Agent";
  if (/(multimodal|vlm|vision-language|audio-visual|omni)/i.test(text)) return "Multimodal";
  if (/(vision|image|video|diffusion|3d|ocr|rectified flow|rendering)/i.test(text)) return "Vision";
  if (/(reinforcement|policy optimization|grpo|ppo|reward model|rlhf|self-play)/i.test(text)) return "RL";
  if (/(kernel|cuda|ascend|distributed training|inference engine|quantization|serving)/i.test(text)) return "Systems";
  return "LLM";
}

function extractKeywords(text = "", aiKeywords = [], domain = "LLM") {
  const out = [];
  const seen = new Set();
  const push = (kw) => {
    const clean = cleanText(kw);
    const key = clean.toLowerCase();
    if (!clean || clean.length < 2 || clean.length > 28 || seen.has(key)) return;
    seen.add(key);
    out.push(clean);
  };
  if (Array.isArray(aiKeywords)) aiKeywords.forEach(push);
  for (const [label, regex] of KEYWORD_PATTERNS) {
    if (regex.test(text)) push(label);
    if (out.length >= 5) break;
  }
  if (!out.length) push(domain);
  return out.slice(0, 5);
}

function buildHook(title = "") {
  const idx = title.indexOf(":");
  if (idx > 6 && idx < 42) {
    const left = title.slice(0, idx).trim();
    const right = title.slice(idx + 1).trim();
    return right.length <= 42 ? `${left}：${right}` : `${left}：${right.slice(0, 38)}…`;
  }
  return title.length > 56 ? `${title.slice(0, 54)}…` : title;
}

function buildTldr(summary = "", aiSummary = "") {
  const base = cleanText(aiSummary || summary);
  if (!base) return "点击查看完整摘要与 arXiv 原文。";
  const firstSentence = base.split(/(?<=[.!?])\s+/)[0] || base;
  return firstSentence.length > 165 ? `${firstSentence.slice(0, 163)}…` : firstSentence;
}

function isLocalOrigin() {
  if (typeof window === "undefined") return false;
  const host = window.location?.hostname || "";
  return host === "127.0.0.1" || host === "localhost";
}

function getCached(key) {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.ts > CACHE_TTL_MS) {
    cache.delete(key);
    return null;
  }
  return entry.value;
}

function setCached(key, value) {
  if (cache.size > 60) {
    const oldest = cache.keys().next().value;
    if (oldest) cache.delete(oldest);
  }
  cache.set(key, { ts: Date.now(), value });
}

export function clearHFCache() {
  cache.clear();
}

export function normalizeHFPaper(item, { sourceLabel = "HF Papers 实时", fallbackVenue = "HF Daily" } = {}) {
  const p = item?.paper || item || {};
  const arxivId = cleanText(p.id || item?.id);
  const title = cleanText(item?.title || p.title);
  const abstract = cleanText(item?.summary || p.summary);
  if (!arxivId || !title) return null;

  const combinedText = `${title} ${abstract}`;
  const venue = inferVenue(combinedText, fallbackVenue);
  const decision = inferDecision(combinedText, venue);
  const domain = inferDomain(combinedText);
  const keywords = extractKeywords(combinedText, p.ai_keywords, domain);
  const authors = Array.isArray(p.authors)
    ? p.authors.map((a) => cleanText(typeof a === "string" ? a : a?.name)).filter(Boolean)
    : [];

  const publishedRaw = p.publishedAt || item?.publishedAt || "";
  const date = publishedRaw ? String(publishedRaw).slice(0, 10) : new Date().toISOString().slice(0, 10);
  const palette = PALETTES[hashIndex(arxivId + title, PALETTES.length)];
  const thumbnail =
    typeof item?.thumbnail === "string" && /^https?:\/\//.test(item.thumbnail)
      ? item.thumbnail
      : `https://cdn-thumbnails.huggingface.co/social-thumbnails/papers/${encodeURIComponent(arxivId)}.png`;

  const mediaUrls = Array.isArray(p.mediaUrls || item?.mediaUrls)
    ? (p.mediaUrls || item.mediaUrls).filter((u) => typeof u === "string" && /^https?:\/\//.test(u))
    : [];

  const githubRepo = typeof p.githubRepo === "string" && /^https?:\/\//.test(p.githubRepo) ? p.githubRepo : "";
  const projectPage = typeof p.projectPage === "string" && /^https?:\/\//.test(p.projectPage) ? p.projectPage : "";
  const organization = cleanText(
    p.organization?.fullname || p.organization?.name || item?.organization?.fullname || item?.organization?.name || ""
  );

  return {
    id: `hf-${arxivId}`,
    arxivId,
    source: "hf-live",
    sourceLabel,
    venue,
    decision,
    domain,
    title,
    hook: buildHook(title),
    tldr: buildTldr(abstract, p.ai_summary),
    abstract: abstract || "暂无摘要",
    authors: authors.length ? authors.slice(0, 12) : ["Anonymous Authors"],
    organization,
    keywords,
    date,
    upvotes: Number.isFinite(p.upvotes) ? p.upvotes : 0,
    githubRepo,
    githubStars: Number.isFinite(p.githubStars) ? p.githubStars : 0,
    projectPage,
    thumbnail,
    mediaUrls,
    numComments: Number.isFinite(item?.numComments) ? item.numComments : 0,
    ratings: [],
    confidences: [],
    palette,
    coverHeight: 205 + hashIndex(title, 5) * 18,
    url: `https://huggingface.co/papers/${encodeURIComponent(arxivId)}`,
    hfUrl: `https://huggingface.co/papers/${encodeURIComponent(arxivId)}`,
    arxivUrl: `https://arxiv.org/abs/${encodeURIComponent(arxivId)}`,
    pdfUrl: `https://arxiv.org/pdf/${encodeURIComponent(arxivId)}.pdf`,
    openreviewSearchUrl: `https://openreview.net/search?term=${encodeURIComponent(title.slice(0, 80))}`,
    reviews: []
  };
}

async function requestHF(pathAndQuery, { timeoutMs = 10000 } = {}) {
  const cached = getCached(pathAndQuery);
  if (cached) return cached;

  const fetchWithTimeout = async (url) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        signal: controller.signal,
        headers: { Accept: "application/json" }
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } finally {
      clearTimeout(timer);
    }
  };

  let data;
  try {
    data = await fetchWithTimeout(`${HF_API_BASE}${pathAndQuery}`);
  } catch (err) {
    if (isLocalOrigin()) {
      data = await fetchWithTimeout(`./api/hf${pathAndQuery}`);
    } else {
      throw err;
    }
  }

  setCached(pathAndQuery, data);
  return data;
}

export async function fetchHFDailyPapers({ limit = 24, date = "", page = 0 } = {}) {
  const params = new URLSearchParams({ limit: String(limit) });
  if (date) params.set("date", date);
  if (page > 0) params.set("p", String(page));

  const data = await requestHF(`/daily_papers?${params.toString()}`);
  const list = Array.isArray(data) ? data : [];
  return list
    .map((item) => normalizeHFPaper(item, { sourceLabel: "HF Daily 实时", fallbackVenue: "HF Daily" }))
    .filter(Boolean);
}

export async function searchHFPapers(query, { limit = 24 } = {}) {
  const q = cleanText(query);
  if (!q) return [];
  const params = new URLSearchParams({ q });
  const data = await requestHF(`/papers/search?${params.toString()}`);
  const list = Array.isArray(data) ? data : [];
  return list
    .slice(0, limit)
    .map((item) => normalizeHFPaper(item, { sourceLabel: "HF Papers 搜索", fallbackVenue: "arXiv" }))
    .filter(Boolean);
}

export async function fetchAuthorPapers(authorName, { limit = 16 } = {}) {
  const name = cleanText(authorName);
  if (!name || name === "Anonymous Authors") return [];
  const hits = await searchHFPapers(name, { limit: Math.max(limit * 2, 24) });
  const lower = name.toLowerCase();
  const matched = hits.filter((p) => (p.authors || []).some((a) => a.toLowerCase().includes(lower)));
  return (matched.length ? matched : hits).slice(0, limit);
}
