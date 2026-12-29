const DEFAULT_API_BASE = "https://api2.openreview.net/notes";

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
  if (/(multimodal|vlm|vision-language|omni)/.test(s)) return "Multimodal";
  if (/(vision|image|video|diffusion|ocr|3d)/.test(s)) return "Vision";
  if (/(reinforcement|policy|rl|reward|self-play|ppo|grpo)/.test(s)) return "RL";
  if (/(kernel|cuda|distributed|inference engine|quantization)/.test(s)) return "Systems";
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
  if (field == null) return fallback;
  if (typeof field === "object" && "value" in field) return field.value ?? fallback;
  return field;
}

function parseLeadingNumber(raw) {
  if (typeof raw === "number" && Number.isFinite(raw)) return raw;
  const s = String(raw || "").trim();
  const m = s.match(/^(\d+(?:\.\d+)?)/);
  return m ? Number(m[1]) : null;
}

function isOfficialReview(reply) {
  const invs = [
    ...(Array.isArray(reply?.invitations) ? reply.invitations : []),
    reply?.invitation || ""
  ].join(" ");
  if (/Official_Review/i.test(invs)) return true;
  const c = reply?.content || {};
  return Boolean(c.rating && (c.summary || c.strengths || c.weaknesses || c.review));
}

function isRebuttal(reply) {
  const invs = [
    ...(Array.isArray(reply?.invitations) ? reply.invitations : []),
    reply?.invitation || ""
  ].join(" ");
  return /Rebuttal|Author_Response|Official_Comment/i.test(invs);
}

function formatReviewerName(reply, idx) {
  const sig = Array.isArray(reply?.signatures) ? reply.signatures[0] : "";
  if (sig) {
    const tail = sig.split("/").pop() || "";
    if (tail) return tail.replaceAll("_", " ");
  }
  return `Reviewer ${idx + 1}`;
}

export function extractReviewsFromReplies(note) {
  const replies = Array.isArray(note?.details?.directReplies) ? note.details.directReplies : [];
  if (!replies.length) {
    return { reviews: [], ratings: [], confidences: [] };
  }

  const rebuttalsByParent = new Map();
  for (const r of replies) {
    if (isRebuttal(r) && r.replyto && r.replyto !== note.id) {
      const c = r.content || {};
      const text = String(valueOf(c.comment || c.rebuttal || c.response || "")).trim();
      if (text) rebuttalsByParent.set(r.replyto, text);
    }
  }

  const reviews = [];
  const ratings = [];
  const confidences = [];

  replies.forEach((r, idx) => {
    if (!isOfficialReview(r)) return;
    const c = r.content || {};
    const rating = parseLeadingNumber(valueOf(c.rating, null));
    const confidence = parseLeadingNumber(valueOf(c.confidence, null));

    const parts = [];
    const summary = String(valueOf(c.summary || c.review, "")).trim();
    const strengths = String(valueOf(c.strengths, "")).trim();
    const weaknesses = String(valueOf(c.weaknesses, "")).trim();
    const questions = String(valueOf(c.questions, "")).trim();

    if (summary) parts.push(summary);
    if (strengths) parts.push(`【优点】${strengths}`);
    if (weaknesses) parts.push(`【不足】${weaknesses}`);
    if (questions) parts.push(`【问题】${questions}`);

    const text = parts.join("\n").trim() || "（无文字评审内容）";
    const reply = rebuttalsByParent.get(r.id) || "";

    if (rating != null) ratings.push(rating);
    if (confidence != null) confidences.push(confidence);

    reviews.push({
      reviewer: formatReviewerName(r, idx),
      role: "Reviewer",
      rating,
      confidence,
      text: text.slice(0, 1800),
      reply: reply.slice(0, 1200)
    });
  });

  // Top-level general comments / author responses if no per-review rebuttal
  for (const r of replies) {
    if (isOfficialReview(r)) continue;
    if (r.replyto !== note.id || !isRebuttal(r)) continue;
    const c = r.content || {};
    const text = String(valueOf(c.comment || c.rebuttal || c.response || "")).trim();
    if (!text) continue;
    const sig = Array.isArray(r.signatures) ? r.signatures[0] || "" : "";
    const isAuthor = /Authors/i.test(sig);
    reviews.push({
      reviewer: isAuthor ? "Authors" : formatReviewerName(r, reviews.length),
      role: isAuthor ? "Rebuttal" : "Comment",
      rating: null,
      confidence: null,
      text: text.slice(0, 1200),
      reply: ""
    });
  }

  return { reviews, ratings, confidences };
}

export function normalizeNote(note, venueLabel = "ICLR 2025") {
  const content = note?.content || {};
  const title = String(valueOf(content.title, "Untitled Submission")).trim();
  const abstract = String(valueOf(content.abstract, "暂无摘要")).trim();
  const rawTldr = valueOf(content.TLDR || content.one_sentence_summary, "");
  const tldr = String(rawTldr || (abstract.length > 150 ? `${abstract.slice(0, 148)}…` : abstract)).trim();
  const rawAuthors = valueOf(content.authors, []);
  const authors = Array.isArray(rawAuthors) && rawAuthors.length ? rawAuthors : ["Anonymous Authors"];
  const rawKeywords = valueOf(content.keywords, []);
  const keywords = Array.isArray(rawKeywords) ? rawKeywords.slice(0, 5) : [];
  const palette = PALETTES[hashIndex((note?.id || "") + title, PALETTES.length)];
  const height = 215 + hashIndex(title, 5) * 18;
  const dateMs = note?.cdate || note?.pdate || Date.now();
  const date = new Date(dateMs).toISOString().slice(0, 10);
  const venueRaw = String(valueOf(content.venue, "Under Review"));
  const decision = /oral/i.test(venueRaw)
    ? "Oral"
    : /spotlight/i.test(venueRaw)
      ? "Spotlight"
      : /poster/i.test(venueRaw)
        ? "Poster"
        : /reject/i.test(venueRaw)
          ? "Reject"
          : /withdraw/i.test(venueRaw)
            ? "Withdrawn"
            : "Submission";

  const { reviews, ratings, confidences } = extractReviewsFromReplies(note);
  const forumId = note?.id || "";
  const url = `https://openreview.net/forum?id=${encodeURIComponent(forumId)}`;

  return {
    id: `or-${forumId}`,
    source: "openreview-live",
    sourceLabel: "OpenReview API v2",
    venue: venueLabel,
    decision,
    domain: inferDomain(`${title} ${keywords.join(" ")}`),
    title,
    hook: title.length > 54 ? `${title.slice(0, 52)}…` : title,
    tldr,
    abstract,
    authors,
    organization: venueLabel,
    keywords: keywords.length ? keywords : [inferDomain(title)],
    date,
    upvotes: 0,
    githubRepo: "",
    githubStars: 0,
    projectPage: "",
    thumbnail: "",
    mediaUrls: [],
    numComments: reviews.length,
    ratings,
    confidences,
    palette,
    coverHeight: height,
    url,
    pdfUrl: `https://openreview.net/pdf?id=${encodeURIComponent(forumId)}`,
    openreviewSearchUrl: url,
    reviews
  };
}

export async function fetchOpenReviewSubmissions({
  invitation = "ICLR.cc/2025/Conference/-/Submission",
  venueLabel = "ICLR 2025",
  limit = 20,
  offset = 0,
  baseUrl = "",
  token = ""
} = {}) {
  const params = new URLSearchParams({
    invitation,
    limit: String(limit),
    offset: String(offset),
    details: "directReplies"
  });

  const targetBase = (baseUrl || "").trim() || DEFAULT_API_BASE;
  const sep = targetBase.includes("?") ? "&" : "?";
  const endpoint = `${targetBase}${sep}${params.toString()}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);

  try {
    const headers = { Accept: "application/json" };
    if (token && token.trim()) {
      headers.Authorization = `Bearer ${token.trim()}`;
    }

    const res = await fetch(endpoint, { signal: controller.signal, headers });
    let body = null;
    try {
      body = await res.json();
    } catch {
      body = null;
    }

    if (res.status === 403 && body?.name === "ChallengeRequiredError") {
      const err = new Error("OpenReview 匿名接口当前触发了验证挑战（403 ChallengeRequiredError），请配置代理/Token 或使用 HF Papers 实时源。");
      err.code = "CHALLENGE_REQUIRED";
      err.status = 403;
      err.challengeUrl = body?.details?.challengeUrl || "https://openreview.net/";
      throw err;
    }

    if (!res.ok) {
      const err = new Error(body?.message || `OpenReview 请求失败（HTTP ${res.status}）`);
      err.code = "HTTP_ERROR";
      err.status = res.status;
      throw err;
    }

    const notes = Array.isArray(body?.notes) ? body.notes : [];
    return notes.map((n) => normalizeNote(n, venueLabel));
  } finally {
    clearTimeout(timer);
  }
}
