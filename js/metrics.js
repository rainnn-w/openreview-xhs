export function escapeHtml(str = "") {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function getAverageRating(paper) {
  const ratings = paper.ratings || [];
  if (!ratings.length) return null;
  return ratings.reduce((sum, n) => sum + n, 0) / ratings.length;
}

export function getRatingSpread(paper) {
  const ratings = paper.ratings || [];
  if (ratings.length < 2) return 0;
  return Math.max(...ratings) - Math.min(...ratings);
}

export function getHotScore(paper) {
  const avg = getAverageRating(paper) ?? 6.2;
  const spread = getRatingSpread(paper);
  const reviewCount = (paper.reviews || []).length;
  return avg * 10 + spread * 4 + reviewCount * 3;
}

export function decisionClass(decision = "") {
  const d = decision.toLowerCase();
  if (d.includes("oral")) return "oral";
  if (d.includes("spotlight")) return "spotlight";
  if (d.includes("reject")) return "reject";
  if (d.includes("withdraw")) return "withdrawn";
  return "";
}

export function formatScore(val) {
  return val == null ? "N/A" : val.toFixed(1);
}

export function buildCitation(paper) {
  const firstAuthor = (paper.authors && paper.authors[0]) || "Anonymous";
  const year = (paper.date || "2026").slice(0, 4);
  return `${firstAuthor} et al. "${paper.title}". ${paper.venue} (${year}). ${paper.url}`;
}
