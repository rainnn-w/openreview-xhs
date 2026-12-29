import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_FILE = path.resolve(__dirname, "../data/papers.json");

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

const SOURCES = [
  { key: "daily", label: "HF Daily Papers", url: "https://huggingface.co/api/daily_papers?limit=30" },
  { key: "iclr", label: "HF Search: ICLR", url: "https://huggingface.co/api/papers/search?q=ICLR" },
  { key: "neurips", label: "HF Search: NeurIPS", url: "https://huggingface.co/api/papers/search?q=NeurIPS" },
  { key: "icml", label: "HF Search: ICML", url: "https://huggingface.co/api/papers/search?q=ICML" },
  { key: "agent", label: "HF Search: Agent LLM", url: "https://huggingface.co/api/papers/search?q=Agent+LLM" }
];

const STOP_TERMS = new Set([
  "the", "and", "for", "with", "from", "that", "this", "using", "into", "over", "via"
]);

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
  ["Training", /\b(pretrain|fine-tun|sft|post-training|optimizer|adamw)\b/i],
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

function inferVenue(text = "", sourceKey = "daily") {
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
  if (sourceKey === "daily") return "HF Daily";
  return "arXiv";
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
    if (!clean || clean.length < 2 || clean.length > 28 || STOP_TERMS.has(key) || seen.has(key)) return;
    seen.add(key);
    out.push(clean);
  };

  if (Array.isArray(aiKeywords)) {
    aiKeywords.forEach(push);
  }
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
    if (right.length <= 42) return `${left}：${right}`;
    return `${left}：${right.slice(0, 38)}…`;
  }
  return title.length > 56 ? `${title.slice(0, 54)}…` : title;
}

function buildTldr(summary = "", aiSummary = "") {
  const base = cleanText(aiSummary || summary);
  if (!base) return "点击查看完整摘要与 arXiv 原文。";
  const firstSentence = base.split(/(?<=[.!?])\s+/)[0] || base;
  return firstSentence.length > 165 ? `${firstSentence.slice(0, 163)}…` : firstSentence;
}

function normalizeItem(item, sourceKey) {
  const p = item?.paper || item || {};
  const arxivId = cleanText(p.id || item?.id);
  const title = cleanText(item?.title || p.title);
  const abstract = cleanText(item?.summary || p.summary);
  if (!arxivId || !title || !abstract) return null;

  const combinedText = `${title} ${abstract}`;
  const venue = inferVenue(combinedText, sourceKey);
  const decision = inferDecision(combinedText, venue);
  const domain = inferDomain(combinedText);
  const keywords = extractKeywords(combinedText, p.ai_keywords, domain);

  const authors = Array.isArray(p.authors)
    ? p.authors.map((a) => cleanText(typeof a === "string" ? a : a?.name)).filter(Boolean)
    : [];

  const publishedRaw = p.publishedAt || item?.publishedAt || "";
  const date = publishedRaw ? String(publishedRaw).slice(0, 10) : new Date().toISOString().slice(0, 10);
  const palette = PALETTES[hashIndex(arxivId + title, PALETTES.length)];
  const coverHeight = 205 + hashIndex(title, 5) * 18;
  const thumbnail = typeof item?.thumbnail === "string" && /^https?:\/\//.test(item.thumbnail)
    ? item.thumbnail
    : `https://cdn-thumbnails.huggingface.co/social-thumbnails/papers/${encodeURIComponent(arxivId)}.png`;

  const mediaUrls = Array.isArray(p.mediaUrls || item?.mediaUrls)
    ? (p.mediaUrls || item.mediaUrls).filter((u) => typeof u === "string" && /^https?:\/\//.test(u))
    : [];

  const githubRepo = typeof p.githubRepo === "string" && /^https?:\/\//.test(p.githubRepo) ? p.githubRepo : "";
  const projectPage = typeof p.projectPage === "string" && /^https?:\/\//.test(p.projectPage) ? p.projectPage : "";
  const organization = cleanText(p.organization?.fullname || p.organization?.name || item?.organization?.fullname || item?.organization?.name || "");

  return {
    id: `hf-${arxivId}`,
    arxivId,
    source: "hf-snapshot",
    sourceLabel: sourceKey === "daily" ? "HF Daily 真实论文" : "HF Papers 真实论文",
    venue,
    decision,
    domain,
    title,
    hook: buildHook(title),
    tldr: buildTldr(abstract, p.ai_summary),
    abstract,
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
    coverHeight,
    url: `https://huggingface.co/papers/${encodeURIComponent(arxivId)}`,
    hfUrl: `https://huggingface.co/papers/${encodeURIComponent(arxivId)}`,
    arxivUrl: `https://arxiv.org/abs/${encodeURIComponent(arxivId)}`,
    pdfUrl: `https://arxiv.org/pdf/${encodeURIComponent(arxivId)}.pdf`,
    openreviewSearchUrl: `https://openreview.net/search?term=${encodeURIComponent(title.slice(0, 80))}`,
    reviews: []
  };
}

function signalScore(paper) {
  let score = 0;
  if (paper.sourceLabel.includes("Daily")) score += 25;
  if (paper.venue !== "HF Daily" && paper.venue !== "arXiv") score += 22;
  if (paper.githubRepo) score += 12;
  if (paper.projectPage) score += 6;
  score += Math.min(paper.upvotes, 200) * 0.6;
  score += Math.min(paper.githubStars, 500) * 0.08;
  score += Math.min(paper.numComments, 40) * 0.8;
  if (paper.date >= "2026-01-01") score += 18;
  else if (paper.date >= "2025-01-01") score += 10;
  return score;
}

async function fetchJson(url, timeoutMs = 15000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: "application/json",
        "User-Agent": "openreview-xhs-sync/2.0"
      }
    });
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function main() {
  const byId = new Map();
  const sourceStats = [];

  for (const src of SOURCES) {
    try {
      const data = await fetchJson(src.url);
      const list = Array.isArray(data) ? data : [];
      let added = 0;
      for (const item of list) {
        const norm = normalizeItem(item, src.key);
        if (!norm) continue;
        const prev = byId.get(norm.id);
        if (!prev) {
          byId.set(norm.id, norm);
          added++;
        } else {
          if (norm.upvotes > prev.upvotes) prev.upvotes = norm.upvotes;
          if (norm.githubStars > prev.githubStars) prev.githubStars = norm.githubStars;
          if (!prev.githubRepo && norm.githubRepo) prev.githubRepo = norm.githubRepo;
          if (!prev.projectPage && norm.projectPage) prev.projectPage = norm.projectPage;
          if ((prev.venue === "arXiv" || prev.venue === "HF Daily") && norm.venue !== "arXiv" && norm.venue !== "HF Daily") {
            prev.venue = norm.venue;
            prev.decision = norm.decision;
          }
          if (src.key === "daily") prev.sourceLabel = norm.sourceLabel;
        }
      }
      sourceStats.push({ key: src.key, label: src.label, fetched: list.length, added });
      console.log(`[sync] ${src.label}: fetched=${list.length}, new=${added}`);
    } catch (err) {
      sourceStats.push({ key: src.key, label: src.label, error: String(err?.message || err) });
      console.warn(`[sync] Failed ${src.label}:`, err?.message || err);
    }
  }

  const papers = [...byId.values()]
    .sort((a, b) => signalScore(b) - signalScore(a))
    .slice(0, 60);

  if (papers.length === 0) {
    throw new Error("No papers fetched from HuggingFace APIs.");
  }

  const payload = {
    generatedAt: new Date().toISOString(),
    total: papers.length,
    sources: sourceStats,
    papers
  };

  await mkdir(path.dirname(OUT_FILE), { recursive: true });
  await writeFile(OUT_FILE, JSON.stringify(payload, null, 2) + "\n", "utf8");
  console.log(`[sync] Wrote ${papers.length} real papers to ${OUT_FILE}`);
}

const isCli = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isCli) {
  main().catch((err) => {
    console.error("[sync] Fatal:", err);
    process.exit(1);
  });
}
