import { decisionClass, escapeHtml, formatScore, getAverageRating, getRatingSpread } from "../metrics.js";

export function createPaperCard(paper, { liked, onOpen, onToggleLike }) {
  const card = document.createElement("article");
  card.className = "note-card";
  card.dataset.id = paper.id;

  const avg = getAverageRating(paper);
  const spread = getRatingSpread(paper);
  const [c1, c2] = paper.palette || ["#ff416c", "#ff4b2b"];
  const authorLabel = paper.authors && paper.authors.length ? paper.authors[0] : "Anonymous";
  const avatarChar = authorLabel.charAt(0).toUpperCase();
  const baseLikes = Math.round((avg ?? 6) * 28 + (paper.reviews?.length || 0) * 19);
  const displayLikes = baseLikes + (liked ? 1 : 0);

  card.innerHTML = `
    <div class="card-cover" style="min-height:${paper.coverHeight || 240}px;background:linear-gradient(145deg, ${c1}, ${c2});">
      <div class="cover-top">
        <span class="venue-badge">${escapeHtml(paper.venue)}</span>
        <span class="decision-badge ${decisionClass(paper.decision)}">${escapeHtml(paper.decision)}</span>
      </div>
      <div class="cover-body">
        <div class="cover-hook">${escapeHtml(paper.hook)}</div>
        <div class="cover-tldr">${escapeHtml(paper.tldr)}</div>
      </div>
      <div class="cover-bottom">
        <span class="score-pill">
          ${avg != null ? `★ ${formatScore(avg)}` : "◎ 评审中"}
          ${spread >= 3 ? " · 🔥" : ""}
        </span>
        <span class="cover-domain">#${escapeHtml(paper.domain)}</span>
      </div>
    </div>
    <div class="card-info">
      <h3 class="card-title">${escapeHtml(paper.title)}</h3>
      <div class="card-meta">
        <div class="card-author">
          <span class="mini-avatar" style="background:linear-gradient(135deg, ${c1}, ${c2});">${escapeHtml(avatarChar)}</span>
          <span class="author-ellipsis">${escapeHtml(authorLabel)}</span>
        </div>
        <button class="card-like-btn ${liked ? "liked" : ""}" type="button" aria-label="赞同">
          <span>${liked ? "❤️" : "🤍"}</span>
          <span>${displayLikes}</span>
        </button>
      </div>
    </div>
  `;

  card.addEventListener("click", (e) => {
    if (e.target.closest(".card-like-btn")) return;
    onOpen(paper);
  });

  const likeBtn = card.querySelector(".card-like-btn");
  likeBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    onToggleLike(paper);
  });

  return card;
}
