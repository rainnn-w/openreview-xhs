import {
  decisionClass,
  escapeHtml,
  formatCompactCount,
  formatScore,
  getAverageRating,
  getRatingSpread,
  safeUrl
} from "../metrics.js";
import { renderCoverPosterHtml } from "./visuals.js";

export function createPaperCard(
  paper,
  { liked = false, onOpen, onToggleLike, onOpenAuthor, onHide, onClickTag } = {}
) {
  const card = document.createElement("article");
  card.className = "note-card";
  card.dataset.id = paper.id;

  const avg = getAverageRating(paper);
  const spread = getRatingSpread(paper);
  const [c1, c2] = paper.palette || ["#ff416c", "#ff4b2b"];
  const authorLabel = paper.authors && paper.authors.length ? paper.authors[0] : "Anonymous";
  const avatarChar = authorLabel.charAt(0).toUpperCase();
  const baseLikes = avg != null
    ? Math.round(avg * 28 + (paper.reviews?.length || 0) * 19)
    : Number(paper.upvotes || 0);
  const displayLikes = baseLikes + (liked ? 1 : 0);
  const hasThumb = Boolean(paper.thumbnail && safeUrl(paper.thumbnail) !== "#");

  const mediaHtml = hasThumb
    ? `
      <div class="card-thumb-wrap">
        <img
          class="card-thumb-img"
          src="${escapeHtml(safeUrl(paper.thumbnail))}"
          alt="${escapeHtml(paper.title)}"
          loading="lazy"
          referrerpolicy="no-referrer"
        />
        <div class="card-thumb-overlay">
          <span class="venue-badge">${escapeHtml(paper.venue)}</span>
          <span class="decision-badge ${decisionClass(paper.decision)}">${escapeHtml(paper.decision)}</span>
        </div>
        <div class="card-thumb-bottom">
          <span class="score-pill">${avg != null ? `★ ${formatScore(avg)}${spread >= 3 ? " · 🔥" : ""}` : `▲ ${formatCompactCount(paper.upvotes || 0)}`}</span>
          ${paper.githubStars > 0 ? `<span class="score-pill star-pill">⭐ ${escapeHtml(formatCompactCount(paper.githubStars))}</span>` : ""}
        </div>
      </div>
    `
    : renderCoverPosterHtml(paper);

  card.innerHTML = `
    <div class="card-media-slot">
      ${mediaHtml}
      <button class="card-hide-btn" type="button" title="不感兴趣 / 隐藏" aria-label="隐藏该论文">×</button>
    </div>
    <div class="card-info">
      <h3 class="card-title">${escapeHtml(paper.title)}</h3>
      <div class="card-metric-row">
        <button class="card-tag-btn" type="button">#${escapeHtml(paper.domain || "LLM")}</button>
        ${paper.source === "curated-review" ? `<span class="source-chip review">审稿精选</span>` : ""}
        ${paper.githubRepo ? `<span class="source-chip code">开源</span>` : ""}
        ${paper.numComments > 0 && paper.source !== "curated-review" ? `<span class="metric-mini">💬 ${paper.numComments}</span>` : ""}
      </div>
      <div class="card-meta">
        <button class="card-author" type="button" title="查看作者 ${escapeHtml(authorLabel)} 的论文">
          <span class="mini-avatar" style="background:linear-gradient(135deg, ${escapeHtml(c1)}, ${escapeHtml(c2)});">${escapeHtml(avatarChar)}</span>
          <span class="author-ellipsis">${escapeHtml(authorLabel)}</span>
        </button>
        <button class="card-like-btn ${liked ? "liked" : ""}" type="button" aria-label="赞同">
          <span>${liked ? "❤️" : "🤍"}</span>
          <span>${formatCompactCount(displayLikes)}</span>
        </button>
      </div>
    </div>
  `;

  // Graceful fallback to stylized poster if remote thumbnail fails
  const img = card.querySelector(".card-thumb-img");
  if (img) {
    img.addEventListener("error", () => {
      const slot = card.querySelector(".card-media-slot");
      if (!slot) return;
      const hideBtn = slot.querySelector(".card-hide-btn");
      slot.innerHTML = renderCoverPosterHtml(paper);
      if (hideBtn) slot.appendChild(hideBtn);
    });
  }

  card.addEventListener("click", (e) => {
    if (
      e.target.closest(".card-like-btn") ||
      e.target.closest(".card-author") ||
      e.target.closest(".card-hide-btn") ||
      e.target.closest(".card-tag-btn")
    ) {
      return;
    }
    onOpen?.(paper);
  });

  card.querySelector(".card-like-btn")?.addEventListener("click", (e) => {
    e.stopPropagation();
    onToggleLike?.(paper);
  });

  card.querySelector(".card-author")?.addEventListener("click", (e) => {
    e.stopPropagation();
    onOpenAuthor?.(authorLabel);
  });

  card.querySelector(".card-hide-btn")?.addEventListener("click", (e) => {
    e.stopPropagation();
    onHide?.(paper);
  });

  card.querySelector(".card-tag-btn")?.addEventListener("click", (e) => {
    e.stopPropagation();
    onClickTag?.(paper.domain || "LLM");
  });

  return card;
}
