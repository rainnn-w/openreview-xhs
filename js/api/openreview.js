const API_BASE = "https://api2.openreview.net/notes";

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
  ["#f7971e", "#ffd200"]
];

function inferDomain(text = "") {
  const s = text.toLowerCase();
  if (/(agent|tool|browser|coding|swe-bench|workflow)/.test(s)) return "Agent";
  if (/(vision|image|video|diffusion|multimodal|vlm|ocr|3d)/.test(s)) return "Vision";
  if (/(reinforcement|policy|rl|reward|self-play|ppo|grpo)/.test(s)) return "RL";
  return "LLM";
}

function hashIndex(str, mod) {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (h * 31 + str.charCodeAt(i)) >>> 0;
  }
  return h % mod;
}

function valueOf(field, fallback = "") {
  if (!field) return fallback;
  if (typeof field === "object" && "value" in field) return field.value ?? fallback;
  return field;
}

export function normalizeNote(note, venueLabel = "ICLR 2026") {
  const content = note.content || {};
  const title = String(valueOf(content.title, "Untitled Submission")).trim();
  const abstract = String(valueOf(content.abstract, "暂无摘要")).trim();
  const tldr = String(valueOf(content.TLDR || content.one_sentence_summary, abstract.slice(0, 140) + "...")).trim();
  const authors = Array.isArray(valueOf(content.authors)) ? valueOf(content.authors) : ["Anonymous Authors"];
  const keywords = Array.isArray(valueOf(content.keywords)) ? valueOf(content.keywords).slice(0, 4) : [];
  const palette = PALETTES[hashIndex(note.id || title, PALETTES.length)];
  const height = 215 + (hashIndex(title, 5) * 18);
  const dateMs = note.cdate || note.pdate || Date.now();
  const date = new Date(dateMs).toISOString().slice(0, 10);

  return {
    id: note.id,
    venue: venueLabel,
    decision: String(valueOf(content.venue, "Under Review")).includes("Oral")
      ? "Oral"
      : String(valueOf(content.venue, "Under Review")).includes("Spotlight")
      ? "Spotlight"
      : String(valueOf(content.venue, "Under Review")).includes("Poster")
      ? "Poster"
      : "Submission",
    domain: inferDomain(`${title} ${keywords.join(" ")}`),
    title,
    hook: title.length > 52 ? `${title.slice(0, 52)}...` : title,
    tldr,
    abstract,
    authors,
    keywords: keywords.length ? keywords : [inferDomain(title)],
    date,
    ratings: [],
    confidences: [],
    palette,
    coverHeight: height,
    url: `https://openreview.net/forum?id=${encodeURIComponent(note.id)}`,
    pdfUrl: `https://openreview.net/pdf?id=${encodeURIComponent(note.id)}`,
    reviews: []
  };
}

export async function fetchOpenReviewSubmissions({
  invitation = "ICLR.cc/2025/Conference/-/Submission",
  venueLabel = "ICLR 2025",
  limit = 20
} = {}) {
  const params = new URLSearchParams({
    invitation,
    limit: String(limit)
  });

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);

  try {
    const res = await fetch(`${API_BASE}?${params.toString()}`, {
      signal: controller.signal,
      headers: { Accept: "application/json" }
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const notes = Array.isArray(data.notes) ? data.notes : [];
    return notes.map((n) => normalizeNote(n, venueLabel));
  } finally {
    clearTimeout(timer);
  }
}
