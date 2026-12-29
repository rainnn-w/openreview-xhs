export function escapeHtml(str = "") {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function safeUrl(raw = "") {
  if (!raw) return "#";
  try {
    const parsed = new URL(String(raw));
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.href;
    }
  } catch {
    return "#";
  }
  return "#";
}

export function getAverageRating(paper) {
  const ratings = paper?.ratings || [];
  if (!ratings.length) return null;
  return ratings.reduce((sum, n) => sum + Number(n || 0), 0) / ratings.length;
}

export function getRatingSpread(paper) {
  const ratings = paper?.ratings || [];
  if (ratings.length < 2) return 0;
  return Math.max(...ratings) - Math.min(...ratings);
}

export function getScoreDistribution(paper) {
  const ratings = (paper?.ratings || []).filter((n) => Number.isFinite(n));
  if (!ratings.length) {
    return { count: 0, avg: null, min: null, max: null, spread: 0, std: 0, bars: [] };
  }
  const avg = ratings.reduce((s, n) => s + n, 0) / ratings.length;
  const min = Math.min(...ratings);
  const max = Math.max(...ratings);
  const spread = max - min;
  const variance = ratings.reduce((s, n) => s + (n - avg) ** 2, 0) / ratings.length;
  const std = Math.sqrt(variance);
  const bars = ratings.map((score, i) => ({
    label: `R${i + 1}`,
    score,
    confidence: paper?.confidences?.[i] ?? null
  }));
  return { count: ratings.length, avg, min, max, spread, std, bars };
}

export function getEngagementScore(paper) {
  const upvotes = Math.max(0, Number(paper?.upvotes || 0));
  const stars = Math.max(0, Number(paper?.githubStars || 0));
  const comments = Math.max(0, Number(paper?.numComments || paper?.reviews?.length || 0));
  return Math.log10(upvotes + 1) * 18 + Math.log10(stars + 1) * 10 + comments * 2.5;
}

export function getHotScore(paper) {
  const avg = getAverageRating(paper);
  const spread = getRatingSpread(paper);
  const reviewCount = (paper?.reviews || []).length;
  const engagement = getEngagementScore(paper);
  const baseRating = avg != null ? avg * 9.5 + spread * 3.5 + reviewCount * 3 : 42;
  const recentBonus = paper?.date >= "2026-06-01" ? 10 : paper?.date >= "2025-01-01" ? 5 : 0;
  return baseRating + engagement + recentBonus;
}

export function decisionClass(decision = "") {
  const d = String(decision).toLowerCase();
  if (d.includes("oral")) return "oral";
  if (d.includes("spotlight")) return "spotlight";
  if (d.includes("reject")) return "reject";
  if (d.includes("withdraw")) return "withdrawn";
  if (d.includes("preprint")) return "preprint";
  return "";
}

export function formatScore(val) {
  return val == null || !Number.isFinite(Number(val)) ? "N/A" : Number(val).toFixed(1);
}

export function formatCompactCount(num = 0) {
  const n = Number(num || 0);
  if (n >= 1000) return `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k`;
  return String(Math.round(n));
}

export function buildCitation(paper) {
  const firstAuthor = (paper?.authors && paper.authors[0]) || "Anonymous";
  const year = (paper?.date || "2026").slice(0, 4);
  const link = safeUrl(paper?.arxivUrl || paper?.url);
  return `${firstAuthor} et al. "${paper?.title}". ${paper?.venue} (${year}). ${link}`;
}

export function buildBibTeX(paper) {
  const authors = (paper?.authors && paper.authors.length ? paper.authors : ["Anonymous"]).join(" and ");
  const year = (paper?.date || "2026").slice(0, 4);
  const slug = String((paper?.authors?.[0] || "paper").split(/\s+/).pop() || "paper")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
  const titleWord = String(paper?.title || "work")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, "")
    .split(/\s+/)
    .find((w) => w.length > 3) || "study";
  const key = `${slug}${year}${titleWord}`;
  const isArxiv = Boolean(paper?.arxivId);
  const lines = [
    isArxiv ? `@article{${key},` : `@inproceedings{${key},`,
    `  title     = {${paper?.title || "Untitled"}},`,
    `  author    = {${authors}},`,
    isArxiv ? `  journal   = {arXiv preprint arXiv:${paper.arxivId}},` : `  booktitle = {${paper?.venue || "OpenReview"}},`,
    `  year      = {${year}},`,
    `  url       = {${safeUrl(paper?.arxivUrl || paper?.url)}}`
  ];
  lines.push("}");
  return lines.join("\n");
}

export function buildMarkdownNote(paper, userNotes = []) {
  const avg = getAverageRating(paper);
  const tags = (paper?.keywords || []).map((k) => `#${k.replace(/\s+/g, "_")}`).join(" ");
  const lines = [
    `# ${paper?.title || "Untitled"}`,
    "",
    `- **会议/来源**：${paper?.venue || "Unknown"} · ${paper?.decision || ""} (${paper?.date || ""})`,
    `- **作者**：${(paper?.authors || ["Anonymous"]).join(", ")}`,
    avg != null ? `- **评审均分**：${formatScore(avg)} / 10（分差 ${getRatingSpread(paper)}）` : `- **社区热度**：${paper?.upvotes || 0} upvotes${paper?.githubStars ? ` · ★ ${paper.githubStars}` : ""}`,
    `- **原文链接**：${safeUrl(paper?.url)}`,
    `- **PDF**：${safeUrl(paper?.pdfUrl)}`,
    paper?.githubRepo ? `- **代码仓库**：${safeUrl(paper.githubRepo)}` : "",
    tags ? `- **标签**：${tags}` : "",
    "",
    "## TL;DR",
    paper?.tldr || "",
    "",
    "## Abstract",
    paper?.abstract || ""
  ].filter((l) => l !== null && l !== undefined);

  if (paper?.reviews?.length) {
    lines.push("", "## 同行评审摘录");
    for (const rv of paper.reviews) {
      lines.push(`- **${rv.reviewer}**${rv.rating != null ? ` (Rating ${rv.rating})` : ""}: ${rv.text}`);
      if (rv.reply) lines.push(`  - *Rebuttal*: ${rv.reply}`);
    }
  }

  if (Array.isArray(userNotes) && userNotes.length) {
    lines.push("", "## 我的笔记");
    for (const n of userNotes) {
      lines.push(`- ${n.rating != null ? `[${n.rating}/10] ` : ""}${n.text}`);
    }
  }

  return lines.join("\n");
}

export function buildAgentPrompt(paper) {
  const lines = [
    `请帮我精读并拆解这篇论文：`,
    `- 标题：${paper?.title || ""}`,
    `- 会议/日期：${paper?.venue || ""} (${paper?.date || ""})`,
    `- 作者：${(paper?.authors || []).slice(0, 6).join(", ")}`,
    `- 论文页：${safeUrl(paper?.arxivUrl || paper?.url)}`,
    `- PDF：${safeUrl(paper?.pdfUrl)}`,
    paper?.githubRepo ? `- 代码仓库：${safeUrl(paper.githubRepo)}` : "",
    "",
    "请按以下结构输出中文阅读笔记：",
    "1. 一句话总结 & 核心动机（解决什么痛点）",
    "2. 方法架构与关键创新点（列出 3 条以内核心机制）",
    "3. 实验设置、主结果与对比基线",
    "4. 局限性 / 审稿人可能质疑的点",
    "5. 如果我要复现或基于它做二次开发，第一步该做什么"
  ];
  return lines.filter(Boolean).join("\n");
}
