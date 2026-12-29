import { fetchOpenReviewSubmissions } from "./api/openreview.js";
import { createPaperCard } from "./components/card.js";
import { createNoteModal } from "./components/modal.js";
import { SAMPLE_PAPERS } from "./data/samples.js";
import { getAverageRating, getHotScore, getRatingSpread } from "./metrics.js";
import { store } from "./store.js";

const PAGE_SIZE = 10;

const els = {
  brandHome: document.getElementById("brandHome"),
  searchInput: document.getElementById("searchInput"),
  searchClear: document.getElementById("searchClear"),
  sourceToggle: document.getElementById("sourceToggle"),
  sourceDot: document.getElementById("sourceDot"),
  sourceLabel: document.getElementById("sourceLabel"),
  themeToggle: document.getElementById("themeToggle"),
  themeIcon: document.getElementById("themeIcon"),
  sideItems: document.querySelectorAll(".side-item"),
  likedCount: document.getElementById("likedCount"),
  savedCount: document.getElementById("savedCount"),
  channelTabs: document.getElementById("channelTabs"),
  sortSelect: document.getElementById("sortSelect"),
  viewBanner: document.getElementById("viewBanner"),
  viewBannerText: document.getElementById("viewBannerText"),
  viewBannerReset: document.getElementById("viewBannerReset"),
  masonryGrid: document.getElementById("masonryGrid"),
  emptyState: document.getElementById("emptyState"),
  resetFiltersBtn: document.getElementById("resetFiltersBtn"),
  loadMoreBtn: document.getElementById("loadMoreBtn"),
  feedStats: document.getElementById("feedStats"),
  toast: document.getElementById("toast")
};

let allPapers = [...SAMPLE_PAPERS];
let livePapers = [];
let mode = "sample"; // "sample" | "live"
let activeView = "explore"; // "explore" | "liked" | "saved" | "history"
let activeChannel = "all";
let searchQuery = "";
let sortBy = "hot";
let visibleLimit = PAGE_SIZE;
let toastTimer = null;

function showToast(msg) {
  els.toast.textContent = msg;
  els.toast.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => els.toast.classList.add("hidden"), 2200);
}

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  els.themeIcon.textContent = theme === "dark" ? "☀️" : "🌙";
}

function updateCounts() {
  els.likedCount.textContent = String(store.getLikes().length);
  els.savedCount.textContent = String(store.getSaves().length);
}

function getFilteredPapers() {
  let list = [...allPapers];

  if (activeView === "liked") {
    const ids = store.getLikes();
    list = ids.map((id) => list.find((p) => p.id === id)).filter(Boolean);
  } else if (activeView === "saved") {
    const ids = store.getSaves();
    list = ids.map((id) => list.find((p) => p.id === id)).filter(Boolean);
  } else if (activeView === "history") {
    const ids = store.getHistory();
    list = ids.map((id) => list.find((p) => p.id === id)).filter(Boolean);
  }

  if (activeChannel !== "all" && activeView === "explore") {
    list = list.filter((p) => {
      if (activeChannel === "high") return (getAverageRating(p) ?? 0) >= 7.5;
      if (activeChannel === "controversial") return getRatingSpread(p) >= 3;
      if (activeChannel === "oral") return p.decision.toLowerCase().includes("oral");
      if (["LLM", "Agent", "Vision", "RL"].includes(activeChannel)) return p.domain === activeChannel;
      return p.venue === activeChannel;
    });
  }

  if (searchQuery.trim()) {
    const q = searchQuery.trim().toLowerCase();
    list = list.filter((p) =>
      [p.title, p.hook, p.tldr, p.abstract, p.venue, p.domain, ...(p.authors || []), ...(p.keywords || [])]
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }

  if (activeView === "explore") {
    list.sort((a, b) => {
      if (sortBy === "rating_desc") return (getAverageRating(b) ?? -1) - (getAverageRating(a) ?? -1);
      if (sortBy === "rating_asc") return (getAverageRating(a) ?? 99) - (getAverageRating(b) ?? 99);
      if (sortBy === "variance_desc") return getRatingSpread(b) - getRatingSpread(a);
      if (sortBy === "reviews_desc") return (b.reviews?.length || 0) - (a.reviews?.length || 0);
      if (sortBy === "recent") return (b.date || "").localeCompare(a.date || "");
      return getHotScore(b) - getHotScore(a);
    });
  }

  return list;
}

const modal = createNoteModal({
  onToggleLike(paper) {
    const liked = store.toggleLike(paper.id);
    updateCounts();
    renderFeed();
    showToast(liked ? "已加入赞同列表" : "已取消赞同");
    return liked;
  },
  onToggleSave(paper) {
    const saved = store.toggleSave(paper.id);
    updateCounts();
    if (activeView === "saved") renderFeed();
    showToast(saved ? "已收藏到本地书架" : "已取消收藏");
    return saved;
  },
  onToast: showToast
});

function openPaper(paper) {
  store.recordHistory(paper.id);
  modal.open(paper, {
    liked: store.isLiked(paper.id),
    saved: store.isSaved(paper.id)
  });
}

function renderFeed() {
  const filtered = getFilteredPapers();
  const slice = filtered.slice(0, visibleLimit);

  if (activeView === "explore") {
    els.viewBanner.classList.add("hidden");
  } else {
    const labels = {
      liked: `❤️ 你赞同过的论文（共 ${filtered.length} 篇）`,
      saved: `⭐ 你的本地收藏夹（共 ${filtered.length} 篇）`,
      history: `🕒 最近浏览记录（共 ${filtered.length} 篇）`
    };
    els.viewBannerText.textContent = labels[activeView] || "";
    els.viewBanner.classList.remove("hidden");
  }

  els.masonryGrid.innerHTML = "";
  slice.forEach((paper) => {
    const card = createPaperCard(paper, {
      liked: store.isLiked(paper.id),
      onOpen: openPaper,
      onToggleLike(p) {
        const liked = store.toggleLike(p.id);
        updateCounts();
        renderFeed();
        showToast(liked ? "已赞同" : "已取消赞同");
      }
    });
    els.masonryGrid.appendChild(card);
  });

  els.emptyState.classList.toggle("hidden", filtered.length > 0);
  els.loadMoreBtn.classList.toggle("hidden", filtered.length <= visibleLimit);
  els.feedStats.textContent =
    filtered.length > 0
      ? `当前显示 ${slice.length} / ${filtered.length} 篇 · 数据源：${mode === "live" ? "OpenReview API v2" : "精选论文库"}`
      : "";
}

function resetFilters() {
  activeView = "explore";
  activeChannel = "all";
  searchQuery = "";
  sortBy = "hot";
  visibleLimit = PAGE_SIZE;

  els.searchInput.value = "";
  els.searchClear.classList.add("hidden");
  els.sortSelect.value = "hot";

  els.sideItems.forEach((btn) => btn.classList.toggle("active", btn.dataset.view === "explore"));
  els.channelTabs.querySelectorAll(".tab-pill").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.channel === "all");
  });

  renderFeed();
}

async function toggleDataSource() {
  if (mode === "live") {
    mode = "sample";
    allPapers = [...SAMPLE_PAPERS];
    els.sourceDot.className = "dot";
    els.sourceLabel.textContent = "精选库";
    visibleLimit = PAGE_SIZE;
    renderFeed();
    showToast("已切换回内置精选论文库");
    return;
  }

  els.sourceLabel.textContent = "拉取中...";
  try {
    if (!livePapers.length) {
      livePapers = await fetchOpenReviewSubmissions({ limit: 24 });
    }
    if (!livePapers.length) throw new Error("Empty response");
    mode = "live";
    allPapers = [...livePapers, ...SAMPLE_PAPERS];
    els.sourceDot.className = "dot live";
    els.sourceLabel.textContent = "在线实时";
    visibleLimit = PAGE_SIZE;
    renderFeed();
    showToast(`已从 OpenReview 拉取 ${livePapers.length} 篇投稿`);
  } catch {
    els.sourceDot.className = "dot offline";
    els.sourceLabel.textContent = "精选库";
    showToast("OpenReview 在线接口受限，已保留精选论文库");
  }
}

function bindEvents() {
  els.brandHome.addEventListener("click", resetFilters);
  els.resetFiltersBtn.addEventListener("click", resetFilters);
  els.viewBannerReset.addEventListener("click", resetFilters);
  els.sourceToggle.addEventListener("click", toggleDataSource);

  els.themeToggle.addEventListener("click", () => {
    const next = store.setTheme(store.getTheme() === "dark" ? "light" : "dark");
    applyTheme(next);
  });

  els.searchInput.addEventListener("input", () => {
    searchQuery = els.searchInput.value;
    els.searchClear.classList.toggle("hidden", !searchQuery);
    visibleLimit = PAGE_SIZE;
    renderFeed();
  });

  els.searchClear.addEventListener("click", () => {
    searchQuery = "";
    els.searchInput.value = "";
    els.searchClear.classList.add("hidden");
    renderFeed();
  });

  els.sortSelect.addEventListener("change", () => {
    sortBy = els.sortSelect.value;
    renderFeed();
  });

  els.channelTabs.addEventListener("click", (e) => {
    const btn = e.target.closest(".tab-pill");
    if (!btn) return;
    activeView = "explore";
    activeChannel = btn.dataset.channel;
    visibleLimit = PAGE_SIZE;
    els.sideItems.forEach((b) => b.classList.toggle("active", b.dataset.view === "explore"));
    els.channelTabs.querySelectorAll(".tab-pill").forEach((b) => b.classList.toggle("active", b === btn));
    renderFeed();
  });

  els.sideItems.forEach((btn) => {
    btn.addEventListener("click", () => {
      activeView = btn.dataset.view;
      visibleLimit = PAGE_SIZE;
      els.sideItems.forEach((b) => b.classList.toggle("active", b === btn));
      renderFeed();
    });
  });

  els.loadMoreBtn.addEventListener("click", () => {
    visibleLimit += PAGE_SIZE;
    renderFeed();
  });

  document.addEventListener("keydown", (e) => {
    const inInput = ["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName);
    if (e.key === "Escape" && modal.isOpen()) {
      modal.close();
      return;
    }
    if (inInput) return;

    if (e.key === "/") {
      e.preventDefault();
      els.searchInput.focus();
    } else if (e.key.toLowerCase() === "d") {
      const next = store.setTheme(store.getTheme() === "dark" ? "light" : "dark");
      applyTheme(next);
      showToast(next === "dark" ? "已切换深色模式" : "已切换浅色模式");
    } else if (e.key.toLowerCase() === "r") {
      const pool = getFilteredPapers();
      if (pool.length) {
        const pick = pool[Math.floor(Math.random() * pool.length)];
        openPaper(pick);
      }
    }
  });
}

applyTheme(store.getTheme());
updateCounts();
bindEvents();
renderFeed();
