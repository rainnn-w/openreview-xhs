import {
  buildCitation,
  escapeHtml,
  formatScore,
  getAverageRating,
  getRatingSpread
} from "../metrics.js";

function buildSlides(paper) {
  const avg = getAverageRating(paper);
  const spread = getRatingSpread(paper);
  const confAvg =
    paper.confidences && paper.confidences.length
      ? paper.confidences.reduce((a, b) => a + b, 0) / paper.confidences.length
      : null;

  return [
    {
      tag: `${paper.venue} · 速读封面`,
      title: paper.hook,
      text: paper.tldr,
      extra: ""
    },
    {
      tag: "评审打分总览",
      title: avg != null ? `均分 ${formatScore(avg)} / 10` : "暂未公开评审分数",
      text:
        avg != null
          ? `当前共收集 ${(paper.ratings || []).length} 个公开评分，最大分差 ${spread} 分。`
          : "该论文为实时拉取的 OpenReview 投稿，可点击右侧链接查看最新状态。",
      extra: `
        <div class="slide-scores">
          <div class="slide-score-box">
            <div class="slide-score-val">${formatScore(avg)}</div>
            <div class="slide-score-lbl">平均 Rating</div>
          </div>
          <div class="slide-score-box">
            <div class="slide-score-val">${spread}</div>
            <div class="slide-score-lbl">最大分差</div>
          </div>
          <div class="slide-score-box">
            <div class="slide-score-val">${formatScore(confAvg)}</div>
            <div class="slide-score-lbl">平均 Confidence</div>
          </div>
        </div>
      `
    },
    {
      tag: "核心摘要 · Abstract",
      title: paper.domain + " 研究速览",
      text: paper.abstract,
      extra: ""
    }
  ];
}

export function createNoteModal({ onToggleLike, onToggleSave, onToast }) {
  const backdrop = document.getElementById("noteModal");
  const closeBtn = document.getElementById("modalClose");
  const stage = document.getElementById("carouselStage");
  const prevBtn = document.getElementById("carouselPrev");
  const nextBtn = document.getElementById("carouselNext");
  const dotsWrap = document.getElementById("carouselDots");

  const avatar = document.getElementById("modalAvatar");
  const authors = document.getElementById("modalAuthors");
  const venueMeta = document.getElementById("modalVenueMeta");
  const externalLink = document.getElementById("modalExternalLink");
  const pdfLink = document.getElementById("modalPdfLink");

  const titleEl = document.getElementById("modalTitle");
  const tldrEl = document.getElementById("modalTldr");
  const abstractEl = document.getElementById("modalAbstract");
  const tagsEl = document.getElementById("modalTags");
  const scoreStripEl = document.getElementById("modalScoreStrip");
  const commentCountEl = document.getElementById("modalCommentCount");
  const commentsEl = document.getElementById("modalComments");

  const likeBtn = document.getElementById("modalLikeBtn");
  const likeLabel = document.getElementById("modalLikeLabel");
  const saveBtn = document.getElementById("modalSaveBtn");
  const saveLabel = document.getElementById("modalSaveLabel");
  const copyBtn = document.getElementById("modalCopyBtn");

  let activePaper = null;
  let slides = [];
  let slideIdx = 0;

  function renderSlide() {
    if (!activePaper || !slides.length) return;
    const [c1, c2] = activePaper.palette || ["#ff416c", "#ff4b2b"];
    const slide = slides[slideIdx];
    stage.style.background = `linear-gradient(150deg, ${c1}, ${c2})`;
    stage.innerHTML = `
      <span class="slide-tag">${escapeHtml(slide.tag)}</span>
      <div class="slide-main">
        <h3 class="slide-title">${escapeHtml(slide.title)}</h3>
        <p class="slide-text">${escapeHtml(slide.text)}</p>
        ${slide.extra}
      </div>
      <div class="slide-foot">
        <span>${escapeHtml(activePaper.decision)}</span>
        <span>${slideIdx + 1} / ${slides.length}</span>
      </div>
    `;

    dotsWrap.innerHTML = slides
      .map(
        (_, i) =>
          `<button class="carousel-dot ${i === slideIdx ? "active" : ""}" data-idx="${i}" aria-label="第 ${i + 1} 张"></button>`
      )
      .join("");
    dotsWrap.querySelectorAll(".carousel-dot").forEach((dot) => {
      dot.addEventListener("click", () => {
        slideIdx = Number(dot.dataset.idx);
        renderSlide();
      });
    });
  }

  function syncActionButtons(liked, saved) {
    likeBtn.classList.toggle("active", liked);
    likeLabel.textContent = liked ? "已赞同" : "赞同";
    saveBtn.classList.toggle("active", saved);
    saveLabel.textContent = saved ? "已收藏" : "收藏";
  }

  function open(paper, { liked, saved }) {
    activePaper = paper;
    slides = buildSlides(paper);
    slideIdx = 0;

    const [c1, c2] = paper.palette || ["#ff416c", "#ff4b2b"];
    const authorText = (paper.authors || ["Anonymous"]).join(", ");
    avatar.textContent = authorText.charAt(0).toUpperCase();
    avatar.style.background = `linear-gradient(135deg, ${c1}, ${c2})`;
    authors.textContent = authorText;
    venueMeta.textContent = `${paper.venue} · ${paper.date || ""} · ${paper.decision}`;
    externalLink.href = paper.url || "https://openreview.net/";
    pdfLink.href = paper.pdfUrl || paper.url || "https://openreview.net/";

    titleEl.textContent = paper.title;
    tldrEl.textContent = `TL;DR：${paper.tldr}`;
    abstractEl.textContent = paper.abstract;

    tagsEl.innerHTML = (paper.keywords || [])
      .map((kw) => `<span class="modal-tag">#${escapeHtml(kw)}</span>`)
      .join("");

    const avg = getAverageRating(paper);
    const chips = (paper.ratings || [])
      .map((r, i) => `<span class="reviewer-chip">R${i + 1}: ${r}</span>`)
      .join("");
    scoreStripEl.innerHTML = `
      <div>
        <div style="font-size:11px;color:var(--text-tertiary);">平均评分</div>
        <div class="score-big">${avg != null ? formatScore(avg) : "N/A"}</div>
      </div>
      <div class="score-pills">${chips || `<span class="reviewer-chip">待公开评分</span>`}</div>
    `;

    const reviews = paper.reviews || [];
    commentCountEl.textContent = `共 ${reviews.length} 条评审 / Rebuttal`;
    commentsEl.innerHTML = reviews.length
      ? reviews
          .map(
            (rv) => `
        <div class="comment-item">
          <div class="comment-top">
            <span class="comment-author">${escapeHtml(rv.reviewer)}</span>
            <span class="comment-role">${escapeHtml(rv.role || "Reviewer")}</span>
            ${
              rv.rating != null
                ? `<span class="comment-score">Rating ${rv.rating}${rv.confidence ? ` / Conf ${rv.confidence}` : ""}</span>`
                : ""
            }
          </div>
          <div class="comment-body">${escapeHtml(rv.text)}</div>
          ${
            rv.reply
              ? `<div class="comment-reply"><strong>作者 Rebuttal：</strong>${escapeHtml(rv.reply)}</div>`
              : ""
          }
        </div>
      `
          )
          .join("")
      : `<div class="comment-body">暂无本地缓存的审稿评论，可点击右上角前往 OpenReview 原帖围观。</div>`;

    syncActionButtons(liked, saved);
    renderSlide();
    backdrop.classList.remove("hidden");
    document.body.style.overflow = "hidden";
  }

  function close() {
    backdrop.classList.add("hidden");
    document.body.style.overflow = "";
    activePaper = null;
  }

  prevBtn.addEventListener("click", () => {
    if (!slides.length) return;
    slideIdx = (slideIdx - 1 + slides.length) % slides.length;
    renderSlide();
  });

  nextBtn.addEventListener("click", () => {
    if (!slides.length) return;
    slideIdx = (slideIdx + 1) % slides.length;
    renderSlide();
  });

  closeBtn.addEventListener("click", close);
  backdrop.addEventListener("click", (e) => {
    if (e.target === backdrop) close();
  });

  likeBtn.addEventListener("click", () => {
    if (!activePaper) return;
    const liked = onToggleLike(activePaper);
    likeBtn.classList.toggle("active", liked);
    likeLabel.textContent = liked ? "已赞同" : "赞同";
  });

  saveBtn.addEventListener("click", () => {
    if (!activePaper) return;
    const saved = onToggleSave(activePaper);
    saveBtn.classList.toggle("active", saved);
    saveLabel.textContent = saved ? "已收藏" : "收藏";
  });

  copyBtn.addEventListener("click", async () => {
    if (!activePaper) return;
    try {
      await navigator.clipboard.writeText(buildCitation(activePaper));
      onToast("已复制论文引用信息");
    } catch {
      onToast("复制失败，请手动复制链接");
    }
  });

  return {
    open,
    close,
    isOpen: () => !backdrop.classList.contains("hidden")
  };
}
