import { analyzePaperWithAI } from "../ai/client.js";
import {
  buildAgentPrompt,
  buildBibTeX,
  buildCitation,
  buildMarkdownNote,
  escapeHtml,
  formatCompactCount,
  formatScore,
  getAverageRating,
  getRatingSpread,
  safeUrl
} from "../metrics.js";
import { renderCommentsSection } from "./comments.js";
import { renderScoreChartSvg } from "./visuals.js";

function buildSlides(paper) {
  const avg = getAverageRating(paper);
  const spread = getRatingSpread(paper);
  const slides = [];

  // Slide 1: real thumbnail (zoomable) or stylized cover
  if (paper.thumbnail && safeUrl(paper.thumbnail) !== "#") {
    slides.push({
      type: "image",
      tag: `${paper.venue} · 论文图预览（点击切换缩放）`,
      src: safeUrl(paper.thumbnail),
      alt: paper.title,
      caption: paper.hook || paper.title
    });
  } else {
    slides.push({
      type: "cover",
      tag: `${paper.venue} · 速读封面`,
      title: paper.hook || paper.title,
      text: paper.tldr || ""
    });
  }

  // Slide 2: interactive SVG score / community metrics chart
  slides.push({
    type: "chart",
    tag: avg != null ? "评审打分分布" : "社区热度与活跃度",
    title:
      avg != null
        ? `均分 ${formatScore(avg)} / 10（分差 ${spread}）`
        : `${formatCompactCount(paper.upvotes || 0)} upvotes${paper.githubStars ? ` · ★ ${formatCompactCount(paper.githubStars)}` : ""}`,
    svg: renderScoreChartSvg(paper)
  });

  // Slide 3: Abstract reading card
  slides.push({
    type: "cover",
    tag: `核心摘要 · ${paper.domain || "LLM"}`,
    title: paper.title,
    text: paper.abstract || "暂无摘要"
  });

  return slides;
}

function renderAiBreakdownHtml(summary) {
  if (!summary) return "";
  const rows = [
    ["核心问题", summary.problem],
    ["方法亮点", summary.method],
    ["主要结论", summary.results],
    ["局限与质疑", summary.limitations],
    ["复现建议", summary.reproTip]
  ].filter(([, v]) => Boolean(v));

  return rows
    .map(
      ([label, value]) => `
      <div class="ai-row">
        <span class="ai-row-label">${escapeHtml(label)}</span>
        <span class="ai-row-val">${escapeHtml(value)}</span>
      </div>
    `
    )
    .join("");
}

export function createNoteModal({
  store,
  onToggleLike,
  onToggleSave,
  onToggleFollow,
  onToggleTopic,
  onClickTag,
  onOpenAuthor,
  onOutbound,
  onOpenSettings,
  onNavigatePaper,
  onClose,
  onToast
} = {}) {
  const backdrop = document.getElementById("noteModal");
  const closeBtn = document.getElementById("modalClose");
  const stage = document.getElementById("carouselStage");
  const prevBtn = document.getElementById("carouselPrev");
  const nextBtn = document.getElementById("carouselNext");
  const dotsWrap = document.getElementById("carouselDots");

  const avatar = document.getElementById("modalAvatar");
  const authorBtn = document.getElementById("modalAuthorBtn");
  const authors = document.getElementById("modalAuthors");
  const venueMeta = document.getElementById("modalVenueMeta");
  const followBtn = document.getElementById("modalFollowBtn");
  const externalLink = document.getElementById("modalExternalLink");
  const pdfLink = document.getElementById("modalPdfLink");
  const repoLink = document.getElementById("modalRepoLink");

  const titleEl = document.getElementById("modalTitle");
  const tldrEl = document.getElementById("modalTldr");
  const abstractEl = document.getElementById("modalAbstract");
  const tagsEl = document.getElementById("modalTags");
  const scoreStripEl = document.getElementById("modalScoreStrip");
  const aiBoxEl = document.getElementById("modalAiBox");
  const commentsContainer = document.getElementById("modalCommentsContainer");

  const likeBtn = document.getElementById("modalLikeBtn");
  const likeLabel = document.getElementById("modalLikeLabel");
  const saveBtn = document.getElementById("modalSaveBtn");
  const saveLabel = document.getElementById("modalSaveLabel");
  const shareBtn = document.getElementById("modalShareBtn");
  const shareMenu = document.getElementById("modalShareMenu");
  const prevPaperBtn = document.getElementById("modalPrevPaper");
  const nextPaperBtn = document.getElementById("modalNextPaper");

  let activePaper = null;
  let slides = [];
  let slideIdx = 0;
  let fitMode = true;

  function renderSlide() {
    if (!activePaper || !slides.length) return;
    const [c1, c2] = activePaper.palette || ["#ff416c", "#ff4b2b"];
    const slide = slides[slideIdx];
    stage.style.background = `linear-gradient(150deg, ${c1}, ${c2})`;

    if (slide.type === "image") {
      stage.innerHTML = `
        <span class="slide-tag">${escapeHtml(slide.tag)}</span>
        <div class="carousel-img-wrap">
          <img
            class="carousel-img ${fitMode ? "fit-mode" : "cover-mode"}"
            src="${escapeHtml(slide.src)}"
            alt="${escapeHtml(slide.alt)}"
            referrerpolicy="no-referrer"
          />
        </div>
        <div class="slide-foot">
          <span>${escapeHtml(fitMode ? "完整适应预览（点击放大裁切）" : "铺满裁切预览（点击完整适应）")}</span>
          <span>${slideIdx + 1} / ${slides.length}</span>
        </div>
      `;
      const img = stage.querySelector(".carousel-img");
      img?.addEventListener("click", () => {
        fitMode = !fitMode;
        renderSlide();
      });
      img?.addEventListener("error", () => {
        slides[slideIdx] = {
          type: "cover",
          tag: `${activePaper.venue} · 速读封面`,
          title: activePaper.hook || activePaper.title,
          text: activePaper.tldr || ""
        };
        renderSlide();
      });
    } else if (slide.type === "chart") {
      stage.innerHTML = `
        <span class="slide-tag">${escapeHtml(slide.tag)}</span>
        <div class="slide-main slide-chart-main">
          <h3 class="slide-title slide-chart-title">${escapeHtml(slide.title)}</h3>
          <div class="score-chart-wrap">${slide.svg}</div>
        </div>
        <div class="slide-foot">
          <span>${escapeHtml(activePaper.decision || "")}</span>
          <span>${slideIdx + 1} / ${slides.length}</span>
        </div>
      `;
    } else {
      stage.innerHTML = `
        <span class="slide-tag">${escapeHtml(slide.tag)}</span>
        <div class="slide-main">
          <h3 class="slide-title">${escapeHtml(slide.title)}</h3>
          <p class="slide-text">${escapeHtml(slide.text)}</p>
        </div>
        <div class="slide-foot">
          <span>${escapeHtml(activePaper.decision || "")}</span>
          <span>${slideIdx + 1} / ${slides.length}</span>
        </div>
      `;
    }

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

  function renderTags(paper) {
    const kws = paper.keywords || [];
    tagsEl.innerHTML = kws
      .map((kw) => {
        const saved = store.isTopicSaved(kw);
        return `
          <span class="modal-tag-chip">
            <button type="button" class="tag-text-btn" data-tag="${escapeHtml(kw)}">#${escapeHtml(kw)}</button>
            <button type="button" class="tag-star-btn ${saved ? "saved" : ""}" data-tag="${escapeHtml(kw)}" title="${saved ? "取消收藏标签" : "收藏此标签"}">${saved ? "★" : "☆"}</button>
          </span>
        `;
      })
      .join("");

    tagsEl.querySelectorAll(".tag-text-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const tag = btn.dataset.tag;
        if (tag) {
          close();
          onClickTag?.(tag);
        }
      });
    });
    tagsEl.querySelectorAll(".tag-star-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const tag = btn.dataset.tag;
        if (!tag) return;
        const saved = onToggleTopic?.(tag);
        btn.classList.toggle("saved", saved);
        btn.textContent = saved ? "★" : "☆";
      });
    });
  }

  function renderAiBox(paper) {
    if (!aiBoxEl) return;
    const cached = store.getAiBreakdown(paper.id);
    if (cached?.summary) {
      aiBoxEl.innerHTML = `
        <div class="ai-box-head">
          <span>✨ AI 论文精读</span>
          <button type="button" class="ai-regen-btn" id="aiAnalyzeBtn">重新解读</button>
        </div>
        <div class="ai-box-body">${renderAiBreakdownHtml(cached.summary)}</div>
      `;
    } else {
      aiBoxEl.innerHTML = `
        <div class="ai-box-head">
          <span>✨ AI 论文精读</span>
          <button type="button" class="ai-gen-btn" id="aiAnalyzeBtn">一键生成中文拆解</button>
        </div>
        <p class="ai-box-hint">基于论文标题、摘要与审稿意见提炼核心机制、结果与复现切入点（需配置 DeepSeek / OpenAI 兼容密钥或启用本地代理）。</p>
      `;
    }

    aiBoxEl.querySelector("#aiAnalyzeBtn")?.addEventListener("click", async (e) => {
      const btn = e.currentTarget;
      const config = store.getAiSettings();
      const apiKey = store.getRuntimeApiKey();
      if (!config.useLocalProxy && !apiKey) {
        onToast?.("请先填写 API Key 或开启本地代理");
        onOpenSettings?.("ai");
        return;
      }
      btn.disabled = true;
      btn.textContent = "解析中...";
      try {
        const summary = await analyzePaperWithAI(paper, { config, apiKey });
        if (activePaper?.id === paper.id) {
          renderAiBox(paper);
        }
        onToast?.("AI 精读已生成并缓存到本地");
      } catch (err) {
        btn.disabled = false;
        btn.textContent = "重试解读";
        onToast?.(err?.message || "AI 解读失败");
      }
    });
  }

  function renderComments(paper) {
    renderCommentsSection(commentsContainer, paper, {
      userNotes: store.getNotes(paper.id),
      onAddNote(p, payload) {
        store.addNote(p.id, payload);
        renderComments(p);
        onToast?.("已发布本地笔记");
      },
      onDeleteNote(p, noteId) {
        store.deleteNote(p.id, noteId);
        renderComments(p);
        onToast?.("已删除笔记");
      }
    });
  }

  function syncActionButtons(liked, saved, following) {
    likeBtn.classList.toggle("active", liked);
    likeLabel.textContent = liked ? "已赞同" : "赞同";
    saveBtn.classList.toggle("active", saved);
    saveLabel.textContent = saved ? "已收藏" : "收藏";
    if (followBtn) {
      followBtn.classList.toggle("following", following);
      followBtn.textContent = following ? "已关注" : "+ 关注";
    }
  }

  function open(paper, { liked = false, saved = false } = {}) {
    activePaper = paper;
    slides = buildSlides(paper);
    slideIdx = 0;
    fitMode = true;
    shareMenu?.classList.add("hidden");

    const [c1, c2] = paper.palette || ["#ff416c", "#ff4b2b"];
    const firstAuthor = (paper.authors && paper.authors[0]) || "Anonymous";
    const authorText = (paper.authors || ["Anonymous"]).join(", ");
    avatar.textContent = firstAuthor.charAt(0).toUpperCase();
    avatar.style.background = `linear-gradient(135deg, ${c1}, ${c2})`;
    authors.textContent = authorText;
    venueMeta.textContent = `${paper.venue} · ${paper.date || ""} · ${paper.decision || ""}${paper.sourceLabel ? ` · ${paper.sourceLabel}` : ""}`;

    externalLink.href = safeUrl(paper.openreviewSearchUrl || paper.url);
    externalLink.textContent = paper.source === "curated-review" ? "OpenReview ↗" : "HF / 原帖 ↗";
    pdfLink.href = safeUrl(paper.pdfUrl || paper.url);
    if (repoLink) {
      const safeRepo = safeUrl(paper.githubRepo);
      if (safeRepo !== "#") {
        repoLink.href = safeRepo;
        repoLink.classList.remove("hidden");
      } else {
        repoLink.classList.add("hidden");
      }
    }

    titleEl.textContent = paper.title;
    tldrEl.textContent = `TL;DR：${paper.tldr}`;
    abstractEl.textContent = paper.abstract;

    const avg = getAverageRating(paper);
    if (avg != null) {
      const chips = (paper.ratings || [])
        .map((r, i) => `<span class="reviewer-chip">R${i + 1}: ${escapeHtml(String(r))}</span>`)
        .join("");
      scoreStripEl.innerHTML = `
        <div>
          <div class="score-strip-label">平均评分</div>
          <div class="score-big">${formatScore(avg)}</div>
        </div>
        <div class="score-pills">${chips}</div>
      `;
    } else {
      scoreStripEl.innerHTML = `
        <div>
          <div class="score-strip-label">HF Upvotes</div>
          <div class="score-big">▲ ${formatCompactCount(paper.upvotes || 0)}</div>
        </div>
        <div class="score-pills">
          ${paper.githubStars > 0 ? `<span class="reviewer-chip">GitHub ★ ${formatCompactCount(paper.githubStars)}</span>` : ""}
          ${paper.arxivId ? `<span class="reviewer-chip">arXiv:${escapeHtml(paper.arxivId)}</span>` : ""}
          <span class="reviewer-chip">${escapeHtml(paper.venue)}</span>
        </div>
      `;
    }

    renderTags(paper);
    renderAiBox(paper);
    renderComments(paper);
    syncActionButtons(liked, saved, store.isFollowing(firstAuthor));
    renderSlide();

    backdrop.classList.remove("hidden");
    document.body.style.overflow = "hidden";
  }

  function close() {
    if (backdrop.classList.contains("hidden")) return;
    const closedPaper = activePaper;
    backdrop.classList.add("hidden");
    shareMenu?.classList.add("hidden");
    document.body.style.overflow = "";
    activePaper = null;
    if (closedPaper) onClose?.(closedPaper);
  }

  function prevSlide() {
    if (!slides.length) return;
    slideIdx = (slideIdx - 1 + slides.length) % slides.length;
    renderSlide();
  }

  function nextSlide() {
    if (!slides.length) return;
    slideIdx = (slideIdx + 1) % slides.length;
    renderSlide();
  }

  async function copyText(text, successMsg) {
    try {
      await navigator.clipboard.writeText(text);
      onToast?.(successMsg);
    } catch {
      onToast?.("复制失败，请检查浏览器剪贴板权限");
    }
    shareMenu?.classList.add("hidden");
  }

  prevBtn?.addEventListener("click", prevSlide);
  nextBtn?.addEventListener("click", nextSlide);
  prevPaperBtn?.addEventListener("click", () => onNavigatePaper?.(-1));
  nextPaperBtn?.addEventListener("click", () => onNavigatePaper?.(1));

  closeBtn?.addEventListener("click", close);
  backdrop?.addEventListener("click", (e) => {
    if (e.target === backdrop) close();
    if (!e.target.closest(".share-menu-wrap")) shareMenu?.classList.add("hidden");
  });

  authorBtn?.addEventListener("click", () => {
    if (!activePaper) return;
    const firstAuthor = (activePaper.authors && activePaper.authors[0]) || "Anonymous";
    onOpenAuthor?.(firstAuthor);
  });

  followBtn?.addEventListener("click", () => {
    if (!activePaper) return;
    const firstAuthor = (activePaper.authors && activePaper.authors[0]) || "Anonymous";
    const following = onToggleFollow?.(firstAuthor);
    followBtn.classList.toggle("following", following);
    followBtn.textContent = following ? "已关注" : "+ 关注";
  });

  externalLink?.addEventListener("click", () => activePaper && onOutbound?.(activePaper, "external"));
  pdfLink?.addEventListener("click", () => activePaper && onOutbound?.(activePaper, "pdf"));
  repoLink?.addEventListener("click", () => activePaper && onOutbound?.(activePaper, "github"));

  likeBtn?.addEventListener("click", () => {
    if (!activePaper) return;
    const liked = onToggleLike?.(activePaper);
    likeBtn.classList.toggle("active", liked);
    likeLabel.textContent = liked ? "已赞同" : "赞同";
  });

  saveBtn?.addEventListener("click", () => {
    if (!activePaper) return;
    const saved = onToggleSave?.(activePaper);
    saveBtn.classList.toggle("active", saved);
    saveLabel.textContent = saved ? "已收藏" : "收藏";
  });

  shareBtn?.addEventListener("click", (e) => {
    e.stopPropagation();
    shareMenu?.classList.toggle("hidden");
  });

  shareMenu?.querySelectorAll("[data-share]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (!activePaper) return;
      const mode = btn.dataset.share;
      if (mode === "link") copyText(safeUrl(activePaper.arxivUrl || activePaper.url), "已复制论文链接");
      if (mode === "citation") copyText(buildCitation(activePaper), "已复制纯文本引用");
      if (mode === "bibtex") copyText(buildBibTeX(activePaper), "已复制 BibTeX");
      if (mode === "markdown") copyText(buildMarkdownNote(activePaper, store.getNotes(activePaper.id)), "已复制 Markdown 笔记");
      if (mode === "agent") copyText(buildAgentPrompt(activePaper), "已复制 AI 精读提示词");
    });
  });

  return {
    open,
    close,
    prevSlide,
    nextSlide,
    getActivePaper: () => activePaper,
    isOpen: () => !backdrop.classList.contains("hidden")
  };
}
