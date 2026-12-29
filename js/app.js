import { searchHFPapers } from "./api/hf-papers.js";
import { fetchAuthorWorks, fetchNextBatch, loadInitialFeed } from "./api/provider.js";
import { createAiDrawer } from "./components/ai-drawer.js";
import { createAuthorDrawer } from "./components/author-drawer.js";
import { createPaperCard } from "./components/card.js";
import { createCustomChannelModal } from "./components/custom-channel-modal.js";
import { createNoteModal } from "./components/modal.js";
import { startOnboardingTour } from "./components/onboarding.js";
import { createSettingsModal, showPrivacyNoticeIfNeeded } from "./components/settings-modal.js";
import { escapeHtml, getAverageRating, getHotScore, getRatingSpread } from "./metrics.js";
import { buildInterestProfile, rankPapersPersonalized } from "./recommend/engine.js";
import { getRecentEvents, logActivity } from "./storage/activity-db.js";
import { store } from "./store.js";

const PAGE_SIZE = 15;

const BASE_CHANNELS = [
  { id: "all", label: "推荐" },
  { id: "reviews", label: "审稿剧场" },
  { id: "ICLR", label: "ICLR" },
  { id: "NeurIPS", label: "NeurIPS" },
  { id: "ICML", label: "ICML" },
  { id: "HF Daily", label: "HF Daily" },
  { id: "high", label: "8+ 神作" },
  { id: "controversial", label: "争议超大" },
  { id: "oral", label: "Oral" },
  { id: "LLM", label: "LLM" },
  { id: "Agent", label: "Agent" },
  { id: "Vision", label: "CV/扩散" },
  { id: "Multimodal", label: "多模态" },
  { id: "RL", label: "RL" },
  { id: "Systems", label: "Systems" }
];

const els = {
  brandHome: document.getElementById("brandHome"),
  searchInput: document.getElementById("searchInput"),
  searchClear: document.getElementById("searchClear"),
  aiExploreBtn: document.getElementById("aiExploreBtn"),
  refreshBatchBtn: document.getElementById("refreshBatchBtn"),
  sourceToggle: document.getElementById("sourceToggle"),
  sourceDot: document.getElementById("sourceDot"),
  sourceLabel: document.getElementById("sourceLabel"),
  settingsBtn: document.getElementById("settingsBtn"),
  themeToggle: document.getElementById("themeToggle"),
  themeIcon: document.getElementById("themeIcon"),
  sideItems: document.querySelectorAll(".side-item[data-view]"),
  mobileTabs: document.querySelectorAll(".mobile-tab[data-view]"),
  mobileAiBtn: document.getElementById("mobileAiBtn"),
  mobileSettingsBtn: document.getElementById("mobileSettingsBtn"),
  sidebarProfileBtn: document.getElementById("sidebarProfileBtn"),
  followingCount: document.getElementById("followingCount"),
  likedCount: document.getElementById("likedCount"),
  savedCount: document.getElementById("savedCount"),
  channelTabs: document.getElementById("channelTabs"),
  sortSelect: document.getElementById("sortSelect"),
  viewBanner: document.getElementById("viewBanner"),
  viewBannerText: document.getElementById("viewBannerText"),
  viewBannerSubscribe: document.getElementById("viewBannerSubscribe"),
  viewBannerReset: document.getElementById("viewBannerReset"),
  masonryGrid: document.getElementById("masonryGrid"),
  batchDivider: document.getElementById("batchDivider"),
  batchDividerText: document.getElementById("batchDividerText"),
  masonryGridPrev: document.getElementById("masonryGridPrev"),
  emptyState: document.getElementById("emptyState"),
  emptyLiveSearchBtn: document.getElementById("emptyLiveSearchBtn"),
  resetFiltersBtn: document.getElementById("resetFiltersBtn"),
  loadMoreBtn: document.getElementById("loadMoreBtn"),
  fetchMoreRemoteBtn: document.getElementById("fetchMoreRemoteBtn"),
  feedStats: document.getElementById("feedStats"),
  toast: document.getElementById("toast")
};

let allPapers = [];
let freshBatchIds = null; // Set<string> when user clicks "换一批"
let aiPickedPapers = null; // Optional array applied from AI drawer
let lastRenderedList = [];
let currentSourceLabel = "真实快照";
let snapshotDate = "";
let activeView = "explore"; // explore | following | liked | saved | history | ai-picks
let activeChannel = "all";
let searchQuery = "";
let sortBy = "hot";
let visibleLimit = PAGE_SIZE;
let remotePage = 1;
let toastTimer = null;
let modalOpenTs = 0;
let currentProfile = { topics: [], removed: [], weights: {} };
const seenImpressions = new Set();

function showToast(msg) {
  if (!els.toast) return;
  els.toast.textContent = msg;
  els.toast.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => els.toast.classList.add("hidden"), 2600);
}

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  if (els.themeIcon) els.themeIcon.textContent = theme === "dark" ? "☀️" : "🌙";
}

function updateCounts() {
  if (els.followingCount) els.followingCount.textContent = String(store.getFollows().length);
  if (els.likedCount) els.likedCount.textContent = String(store.getLikes().length);
  if (els.savedCount) els.savedCount.textContent = String(store.getSaves().length);
}

function trackEvent(event) {
  const enabled = Boolean(store.getPrivacy().trackingEnabled);
  if (!enabled) return;
  logActivity(event, true);
}

async function refreshInterestProfile() {
  const events = store.getPrivacy().trackingEnabled ? await getRecentEvents(500) : [];
  currentProfile = buildInterestProfile({
    papers: allPapers,
    likes: store.getLikes(),
    saves: store.getSaves(),
    follows: store.getFollows(),
    savedTopics: store.getSavedTopics(),
    events,
    removedTopics: store.getRemovedProfileTopics()
  });
  return currentProfile;
}

function paperTopics(paper) {
  return [paper?.domain || "", ...(paper?.keywords || [])].filter(Boolean).slice(0, 6);
}

function renderChannelTabs() {
  if (!els.channelTabs) return;
  const customChannels = store.getCustomChannels();
  const baseHtml = BASE_CHANNELS.map(
    (ch) =>
      `<button class="tab-pill ${activeView === "explore" && activeChannel === ch.id ? "active" : ""}" data-channel="${escapeHtml(ch.id)}">${escapeHtml(ch.label)}</button>`
  ).join("");

  const customHtml = customChannels
    .map(
      (cc) => `
      <button class="tab-pill custom ${activeView === "explore" && activeChannel === cc.id ? "active" : ""}" data-channel="${escapeHtml(cc.id)}" data-custom="1" title="自定义频道（点右侧图标编辑）">
        <span>${escapeHtml(cc.name)}</span>
        <span class="tab-edit-dot" data-edit-cc="${escapeHtml(cc.id)}" title="编辑/导出">✎</span>
      </button>
    `
    )
    .join("");

  els.channelTabs.innerHTML = `${baseHtml}${customHtml}<button type="button" id="addChannelBtn" class="tab-pill add-channel" title="新建自定义频道 / 热榜">＋</button>`;

  els.channelTabs.querySelector("#addChannelBtn")?.addEventListener("click", () => {
    customChannelModal.open(null);
  });

  els.channelTabs.querySelectorAll("[data-edit-cc]").forEach((icon) => {
    icon.addEventListener("click", (e) => {
      e.stopPropagation();
      const target = customChannels.find((c) => c.id === icon.dataset.editCc);
      if (target) customChannelModal.open(target);
    });
  });

  els.channelTabs.querySelectorAll(".tab-pill[data-channel]").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeView = "explore";
      activeChannel = btn.dataset.channel;
      aiPickedPapers = null;
      freshBatchIds = null;
      visibleLimit = PAGE_SIZE;
      const cc = customChannels.find((c) => c.id === activeChannel);
      if (cc && cc.sortBy) {
        sortBy = cc.sortBy;
        if (els.sortSelect) els.sortSelect.value = sortBy;
      }
      syncNavActive();
      renderChannelTabs();
      renderFeed();
      saveSessionIfEnabled();
    });
  });
}

function syncNavActive() {
  els.sideItems.forEach((btn) => btn.classList.toggle("active", btn.dataset.view === activeView));
  els.mobileTabs.forEach((btn) => btn.classList.toggle("active", btn.dataset.view === activeView));
}

function matchesCustomChannel(paper, cc) {
  if (cc.venue && !String(paper.venue || "").toLowerCase().includes(cc.venue.toLowerCase())) return false;
  if (cc.domain && String(paper.domain || "").toLowerCase() !== cc.domain.toLowerCase()) return false;
  if ((paper.upvotes || 0) < (cc.minUpvotes || 0)) return false;
  if ((cc.minRating || 0) > 0 && (getAverageRating(paper) ?? 0) < cc.minRating) return false;
  if (cc.keywords) {
    const kws = cc.keywords.split(/[,，\s]+/).map((s) => s.trim().toLowerCase()).filter(Boolean);
    if (kws.length) {
      const hay = [paper.title, paper.hook, paper.tldr, paper.abstract, ...(paper.keywords || [])]
        .join(" ")
        .toLowerCase();
      if (!kws.some((k) => hay.includes(k))) return false;
    }
  }
  return true;
}

function getFilteredPapers() {
  const hiddenSet = new Set(store.getHiddenIds());
  let list = allPapers.filter((p) => !hiddenSet.has(p.id));

  if (activeView === "ai-picks" && Array.isArray(aiPickedPapers)) {
    return aiPickedPapers.filter((p) => !hiddenSet.has(p.id));
  }

  if (activeView === "following") {
    const follows = store.getFollows().map((a) => a.toLowerCase());
    if (!follows.length) return [];
    list = list.filter((p) => (p.authors || []).some((a) => follows.some((f) => String(a).toLowerCase().includes(f))));
  } else if (activeView === "liked") {
    const ids = store.getLikes();
    list = ids.map((id) => list.find((p) => p.id === id)).filter(Boolean);
  } else if (activeView === "saved") {
    const ids = store.getSaves();
    list = ids.map((id) => list.find((p) => p.id === id)).filter(Boolean);
  } else if (activeView === "history") {
    const ids = store.getHistory();
    list = ids.map((id) => list.find((p) => p.id === id)).filter(Boolean);
  }

  if (activeView === "explore" && activeChannel !== "all") {
    const customChannel = store.getCustomChannels().find((c) => c.id === activeChannel);
    if (customChannel) {
      list = list.filter((p) => matchesCustomChannel(p, customChannel));
    } else {
      list = list.filter((p) => {
        if (activeChannel === "reviews") return p.source === "curated-review" || (p.reviews?.length || 0) > 0;
        if (activeChannel === "high") return (getAverageRating(p) ?? 0) >= 7.5 || (p.upvotes || 0) >= 120;
        if (activeChannel === "controversial") return getRatingSpread(p) >= 3;
        if (activeChannel === "oral") return String(p.decision || "").toLowerCase().includes("oral");
        if (["LLM", "Agent", "Vision", "Multimodal", "RL", "Systems"].includes(activeChannel)) {
          return p.domain === activeChannel;
        }
        return String(p.venue || "").includes(activeChannel);
      });
    }
  }

  const rawQ = searchQuery.trim();
  if (rawQ) {
    const isTopicQuery = rawQ.startsWith("#");
    const q = rawQ.replace(/^#/, "").toLowerCase();
    list = list.filter((p) => {
      if (isTopicQuery) {
        return [p.domain, ...(p.keywords || [])].some((t) => String(t || "").toLowerCase().includes(q));
      }
      return [p.title, p.hook, p.tldr, p.abstract, p.venue, p.domain, ...(p.authors || []), ...(p.keywords || [])]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }

  if (activeView === "explore" || activeView === "following") {
    const usePersonal =
      activeView === "explore" &&
      sortBy === "hot" &&
      Boolean(store.getPrivacy().personalizationEnabled) &&
      Object.keys(currentProfile.weights || {}).length > 0;

    if (usePersonal) {
      list = rankPapersPersonalized(list, currentProfile, store.getPrefs().exploreBalance);
    } else {
      list.sort((a, b) => {
        if (sortBy === "upvotes_desc") return (b.upvotes || 0) - (a.upvotes || 0);
        if (sortBy === "rating_desc") return (getAverageRating(b) ?? -1) - (getAverageRating(a) ?? -1);
        if (sortBy === "rating_asc") return (getAverageRating(a) ?? 99) - (getAverageRating(b) ?? 99);
        if (sortBy === "variance_desc") return getRatingSpread(b) - getRatingSpread(a);
        if (sortBy === "reviews_desc") return (b.reviews?.length || 0) - (a.reviews?.length || 0);
        if (sortBy === "recent") return String(b.date || "").localeCompare(String(a.date || ""));
        return getHotScore(b) - getHotScore(a);
      });
    }
  }

  return list;
}

const impressionObserver =
  typeof IntersectionObserver !== "undefined"
    ? new IntersectionObserver(
        (entries) => {
          if (!store.getPrivacy().trackingEnabled) return;
          for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            const id = entry.target.dataset.id;
            if (!id || seenImpressions.has(id)) continue;
            seenImpressions.add(id);
            const p = allPapers.find((x) => x.id === id);
            if (p) trackEvent({ type: "impression", paperId: id, topics: paperTopics(p) });
          }
        },
        { threshold: 0.35 }
      )
    : null;

function createCardEl(paper) {
  const card = createPaperCard(paper, {
    liked: store.isLiked(paper.id),
    onOpen: openPaper,
    onToggleLike(p) {
      const liked = store.toggleLike(p.id);
      trackEvent({ type: "like", paperId: p.id, topics: paperTopics(p) });
      updateCounts();
      refreshInterestProfile();
      renderFeed();
      showToast(liked ? "已赞同" : "已取消赞同");
    },
    onOpenAuthor(authorName) {
      authorDrawer.open(authorName);
    },
    onHide(p) {
      store.hidePaper(p.id);
      trackEvent({ type: "hide", paperId: p.id, topics: paperTopics(p) });
      refreshInterestProfile();
      renderFeed();
      showToast("已隐藏该论文（可在设置中恢复）");
    },
    onClickTag(tag) {
      applyTopicSearch(tag);
    }
  });
  impressionObserver?.observe(card);
  return card;
}

function renderBanner(filtered) {
  const isTopic = searchQuery.trim().startsWith("#");
  const topicText = searchQuery.trim().replace(/^#/, "");

  if (activeView === "explore" && !isTopic) {
    els.viewBanner?.classList.add("hidden");
    return;
  }

  let text = "";
  if (activeView === "following") {
    text = `👥 你关注的作者论文（关注 ${store.getFollows().length} 位 · 匹配 ${filtered.length} 篇）`;
  } else if (activeView === "liked") {
    text = `❤️ 你赞同过的论文（共 ${filtered.length} 篇）`;
  } else if (activeView === "saved") {
    text = `⭐ 你的本地收藏夹（共 ${filtered.length} 篇）`;
  } else if (activeView === "history") {
    text = `🕒 最近浏览记录（共 ${filtered.length} 篇）`;
  } else if (activeView === "ai-picks") {
    text = `✨ AI 探索筛选结果（共 ${filtered.length} 篇）`;
  } else if (isTopic) {
    text = `🏷️ 标签筛选：#${topicText}（共 ${filtered.length} 篇）`;
  }

  if (els.viewBannerText) els.viewBannerText.textContent = text;
  if (els.viewBannerSubscribe) {
    if (isTopic && topicText) {
      const saved = store.isTopicSaved(topicText);
      els.viewBannerSubscribe.classList.remove("hidden");
      els.viewBannerSubscribe.textContent = saved ? "★ 已订阅标签" : "☆ 订阅此标签";
    } else {
      els.viewBannerSubscribe.classList.add("hidden");
    }
  }
  els.viewBanner?.classList.remove("hidden");
}

function renderFeed() {
  const filtered = getFilteredPapers();
  lastRenderedList = filtered;
  renderBanner(filtered);

  els.masonryGrid.innerHTML = "";
  els.masonryGridPrev.innerHTML = "";

  if (freshBatchIds && freshBatchIds.size > 0 && activeView === "explore" && !searchQuery.trim()) {
    const fresh = filtered.filter((p) => freshBatchIds.has(p.id));
    const older = filtered.filter((p) => !freshBatchIds.has(p.id));
    fresh.forEach((p) => els.masonryGrid.appendChild(createCardEl(p)));

    if (older.length > 0) {
      const sliceOld = older.slice(0, visibleLimit);
      sliceOld.forEach((p) => els.masonryGridPrev.appendChild(createCardEl(p)));
      els.batchDividerText.textContent = `上方为刚拉取的 ${fresh.length} 篇新论文 · 以下为此前内容`;
      els.batchDivider.classList.remove("hidden");
      els.masonryGridPrev.classList.remove("hidden");
      els.loadMoreBtn.classList.toggle("hidden", older.length <= visibleLimit);
    } else {
      els.batchDivider.classList.add("hidden");
      els.masonryGridPrev.classList.add("hidden");
      els.loadMoreBtn.classList.add("hidden");
    }
  } else {
    els.batchDivider.classList.add("hidden");
    els.masonryGridPrev.classList.add("hidden");
    const slice = filtered.slice(0, visibleLimit);
    slice.forEach((p) => els.masonryGrid.appendChild(createCardEl(p)));
    els.loadMoreBtn.classList.toggle("hidden", filtered.length <= visibleLimit);
  }

  els.emptyState.classList.toggle("hidden", filtered.length > 0);
  els.emptyLiveSearchBtn?.classList.toggle("hidden", !searchQuery.trim());

  const shownCount = els.masonryGrid.children.length + els.masonryGridPrev.children.length;
  const personalTag = store.getPrivacy().personalizationEnabled && Object.keys(currentProfile.weights || {}).length ? " · 个性化已开启" : "";
  const snapTag = snapshotDate ? ` · 快照 ${snapshotDate.slice(0, 10)}` : "";
  els.feedStats.textContent = filtered.length
    ? `当前显示 ${shownCount} / ${filtered.length} 篇 · 数据源：${currentSourceLabel}${snapTag}${personalTag}`
    : "";
}

function applyTopicSearch(tag) {
  const clean = String(tag || "").trim().replace(/^#/, "");
  if (!clean) return;
  activeView = "explore";
  aiPickedPapers = null;
  searchQuery = `#${clean}`;
  els.searchInput.value = searchQuery;
  els.searchClear.classList.remove("hidden");
  visibleLimit = PAGE_SIZE;
  trackEvent({ type: "tag_click", topics: [clean] });
  syncNavActive();
  renderFeed();
}

function resetFilters() {
  activeView = "explore";
  activeChannel = "all";
  aiPickedPapers = null;
  freshBatchIds = null;
  searchQuery = "";
  sortBy = "hot";
  visibleLimit = PAGE_SIZE;

  els.searchInput.value = "";
  els.searchClear.classList.add("hidden");
  els.sortSelect.value = "hot";

  syncNavActive();
  renderChannelTabs();
  renderFeed();
  saveSessionIfEnabled();
}

function openPaper(paper) {
  store.recordHistory(paper.id);
  modalOpenTs = Date.now();
  trackEvent({ type: "open", paperId: paper.id, topics: paperTopics(paper), author: paper.authors?.[0] || "" });
  modal.open(paper, {
    liked: store.isLiked(paper.id),
    saved: store.isSaved(paper.id)
  });
}

function navigateModalPaper(delta) {
  const active = modal.getActivePaper();
  if (!active || !lastRenderedList.length) return;
  const idx = lastRenderedList.findIndex((p) => p.id === active.id);
  if (idx < 0) return;
  const nextIdx = (idx + delta + lastRenderedList.length) % lastRenderedList.length;
  openPaper(lastRenderedList[nextIdx]);
}

function saveSessionIfEnabled() {
  if (!store.getPrefs().restoreSession) return;
  store.saveSessionSnapshot({
    activeView: activeView === "ai-picks" ? "explore" : activeView,
    activeChannel,
    sortBy
  });
}

function updateSourceIndicator(mode) {
  if (mode === "live-hf") {
    els.sourceDot.className = "dot live";
    els.sourceLabel.textContent = "HF 实时";
  } else if (mode === "openreview") {
    els.sourceDot.className = "dot live";
    els.sourceLabel.textContent = "OpenReview";
  } else {
    els.sourceDot.className = "dot";
    els.sourceLabel.textContent = "真实快照";
  }
}

async function initDataSource(mode = store.getPrefs().sourceMode || "hybrid") {
  updateSourceIndicator(mode);
  const aiSettings = store.getAiSettings();
  const res = await loadInitialFeed({
    sourceMode: mode,
    openreviewConfig: {
      proxyUrl: aiSettings.openreviewProxy,
      token: store.getRuntimeOpenReviewToken()
    }
  });

  allPapers = res.papers || [];
  currentSourceLabel = res.sourceLabel || "真实快照";
  snapshotDate = res.generatedAt || "";

  if (res.error) {
    els.sourceDot.className = "dot offline";
    els.sourceLabel.textContent = "已回退快照";
    showToast(res.error.message || "OpenReview 接口受限，已回退到本地真实快照。");
  } else if (res.warning) {
    els.sourceDot.className = "dot offline";
    showToast(res.warning);
  }

  await refreshInterestProfile();
  renderFeed();
}

async function handleRefreshBatch() {
  const btns = [els.refreshBatchBtn, els.fetchMoreRemoteBtn].filter(Boolean);
  btns.forEach((b) => {
    b.disabled = true;
  });
  if (els.refreshBatchBtn) els.refreshBatchBtn.innerHTML = `<span>↻</span><span>拉取中...</span>`;

  try {
    const seenIds = new Set(allPapers.map((p) => p.id));
    const { papers: fresh, queryUsed } = await fetchNextBatch({
      channel: activeChannel,
      query: searchQuery,
      page: remotePage,
      seenIds
    });
    remotePage += 1;

    if (!fresh.length) {
      showToast(`「${queryUsed}」暂无更多新论文，保留当前列表`);
      return;
    }

    allPapers = [...fresh, ...allPapers];
    freshBatchIds = new Set(fresh.map((p) => p.id));
    activeView = "explore";
    syncNavActive();
    renderFeed();
    window.scrollTo({ top: 0, behavior: "smooth" });
    showToast(`已拉取 ${fresh.length} 篇新论文（${queryUsed}）`);
  } catch (err) {
    showToast(`在线拉取失败：${err?.message || "请检查网络"}`);
  } finally {
    btns.forEach((b) => {
      b.disabled = false;
    });
    if (els.refreshBatchBtn) els.refreshBatchBtn.innerHTML = `<span>↻</span><span>换一批</span>`;
  }
}

async function handleLiveSearchFallback() {
  const q = searchQuery.trim().replace(/^#/, "");
  if (!q) return;
  showToast(`正在从 HuggingFace 搜索「${q}」...`);
  try {
    const hits = await searchHFPapers(q, { limit: 24 });
    if (!hits.length) {
      showToast("HuggingFace 上也没找到匹配论文");
      return;
    }
    const existing = new Set(allPapers.map((p) => p.id));
    const added = hits.filter((p) => !existing.has(p.id));
    if (added.length) allPapers = [...added, ...allPapers];
    renderFeed();
    showToast(`已从 HuggingFace 补充 ${added.length || hits.length} 篇论文`);
  } catch (err) {
    showToast(`在线搜索失败：${err?.message || "网络异常"}`);
  }
}

const modal = createNoteModal({
  store,
  onToggleLike(paper) {
    const liked = store.toggleLike(paper.id);
    trackEvent({ type: "like", paperId: paper.id, topics: paperTopics(paper) });
    updateCounts();
    refreshInterestProfile();
    renderFeed();
    showToast(liked ? "已加入赞同列表" : "已取消赞同");
    return liked;
  },
  onToggleSave(paper) {
    const saved = store.toggleSave(paper.id);
    trackEvent({ type: "save", paperId: paper.id, topics: paperTopics(paper) });
    updateCounts();
    refreshInterestProfile();
    if (activeView === "saved") renderFeed();
    showToast(saved ? "已收藏到本地书架" : "已取消收藏");
    return saved;
  },
  onToggleFollow(author) {
    const following = store.toggleFollow(author);
    trackEvent({ type: "follow", author, topics: [] });
    updateCounts();
    refreshInterestProfile();
    if (activeView === "following") renderFeed();
    showToast(following ? `已关注 ${author}` : `已取消关注 ${author}`);
    return following;
  },
  onToggleTopic(topic) {
    const saved = store.toggleSavedTopic(topic);
    refreshInterestProfile();
    showToast(saved ? `已订阅标签 #${topic}` : `已取消订阅 #${topic}`);
    return saved;
  },
  onClickTag: applyTopicSearch,
  onOpenAuthor(authorName) {
    authorDrawer.open(authorName);
  },
  onOutbound(paper) {
    trackEvent({ type: "outbound", paperId: paper.id, topics: paperTopics(paper), author: paper.authors?.[0] || "" });
    refreshInterestProfile();
  },
  onOpenSettings(tab) {
    settingsModal.open(tab);
  },
  onNavigatePaper: navigateModalPaper,
  onClose(paper) {
    const dwellMs = Date.now() - modalOpenTs;
    if (dwellMs >= 3000) {
      trackEvent({ type: "dwell", paperId: paper.id, topics: paperTopics(paper), dwellMs });
      refreshInterestProfile();
    }
  },
  onToast: showToast
});

const authorDrawer = createAuthorDrawer({
  isFollowing: (name) => store.isFollowing(name),
  onToggleFollow(name) {
    const following = store.toggleFollow(name);
    updateCounts();
    refreshInterestProfile();
    if (activeView === "following") renderFeed();
    showToast(following ? `已关注 ${name}` : `已取消关注 ${name}`);
  },
  fetchAuthorWorks: (name) => fetchAuthorWorks(name, allPapers),
  onSelectPaper: openPaper
});

const aiDrawer = createAiDrawer({
  getCandidates: () => allPapers,
  getProfile: () => currentProfile,
  getAiConfig: () => store.getAiSettings(),
  getApiKey: () => store.getRuntimeApiKey(),
  onOpenSettings: (tab) => settingsModal.open(tab),
  onApplyResults(papers) {
    aiPickedPapers = papers;
    activeView = "ai-picks";
    syncNavActive();
    renderFeed();
  },
  onOpenPaper: openPaper,
  onToast: showToast
});

const customChannelModal = createCustomChannelModal({
  getAiConfig: () => store.getAiSettings(),
  getApiKey: () => store.getRuntimeApiKey(),
  onOpenSettings: (tab) => settingsModal.open(tab),
  onSave(channel) {
    const saved = store.saveCustomChannel(channel);
    activeView = "explore";
    activeChannel = saved.id;
    renderChannelTabs();
    renderFeed();
    showToast(`已保存自定义频道「${saved.name}」`);
  },
  onDelete(id) {
    store.deleteCustomChannel(id);
    if (activeChannel === id) activeChannel = "all";
    renderChannelTabs();
    renderFeed();
    showToast("已删除自定义频道");
  },
  onToast: showToast
});

const settingsModal = createSettingsModal({
  store,
  getPapers: () => allPapers,
  getEvents: () => getRecentEvents(500),
  async onSettingsChanged(opts = {}) {
    await refreshInterestProfile();
    if (opts.reloadSource) {
      await initDataSource(store.getPrefs().sourceMode);
    } else {
      renderFeed();
    }
  },
  onReplayOnboarding() {
    startOnboardingTour({
      onComplete() {
        store.setOnboardingDone(true);
      }
    });
  },
  onClearData() {
    updateCounts();
    applyTheme(store.getTheme());
    currentProfile = { topics: [], removed: [], weights: {} };
    renderChannelTabs();
    renderFeed();
  },
  onToast: showToast
});

function cycleDataSource() {
  const order = ["hybrid", "live-hf", "openreview"];
  const cur = store.getPrefs().sourceMode || "hybrid";
  const next = order[(order.indexOf(cur) + 1) % order.length];
  store.updatePrefs({ sourceMode: next });
  initDataSource(next);
  const names = { hybrid: "真实快照 + 审稿精选", "live-hf": "HF Daily Papers 实时", openreview: "OpenReview API v2" };
  showToast(`已切换数据源：${names[next]}`);
}

function bindEvents() {
  els.brandHome?.addEventListener("click", resetFilters);
  els.resetFiltersBtn?.addEventListener("click", resetFilters);
  els.viewBannerReset?.addEventListener("click", resetFilters);
  els.emptyLiveSearchBtn?.addEventListener("click", handleLiveSearchFallback);

  els.viewBannerSubscribe?.addEventListener("click", () => {
    const topic = searchQuery.trim().replace(/^#/, "");
    if (!topic) return;
    const saved = store.toggleSavedTopic(topic);
    refreshInterestProfile();
    renderFeed();
    showToast(saved ? `已订阅标签 #${topic}` : `已取消订阅 #${topic}`);
  });

  els.sourceToggle?.addEventListener("click", cycleDataSource);
  els.refreshBatchBtn?.addEventListener("click", handleRefreshBatch);
  els.fetchMoreRemoteBtn?.addEventListener("click", handleRefreshBatch);
  els.aiExploreBtn?.addEventListener("click", () => aiDrawer.open());
  els.mobileAiBtn?.addEventListener("click", () => aiDrawer.open());
  els.settingsBtn?.addEventListener("click", () => settingsModal.open("profile"));
  els.mobileSettingsBtn?.addEventListener("click", () => settingsModal.open("profile"));
  els.sidebarProfileBtn?.addEventListener("click", () => settingsModal.open("profile"));

  els.themeToggle?.addEventListener("click", () => {
    const next = store.setTheme(store.getTheme() === "dark" ? "light" : "dark");
    applyTheme(next);
  });

  els.searchInput?.addEventListener("input", () => {
    searchQuery = els.searchInput.value;
    els.searchClear?.classList.toggle("hidden", !searchQuery);
    aiPickedPapers = null;
    visibleLimit = PAGE_SIZE;
    renderFeed();
  });

  els.searchInput?.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && getFilteredPapers().length === 0 && searchQuery.trim()) {
      handleLiveSearchFallback();
    }
  });

  els.searchClear?.addEventListener("click", () => {
    searchQuery = "";
    els.searchInput.value = "";
    els.searchClear.classList.add("hidden");
    renderFeed();
  });

  els.sortSelect?.addEventListener("change", () => {
    sortBy = els.sortSelect.value;
    renderFeed();
    saveSessionIfEnabled();
  });

  const switchView = (view) => {
    activeView = view;
    aiPickedPapers = null;
    visibleLimit = PAGE_SIZE;
    syncNavActive();
    renderChannelTabs();
    renderFeed();
    saveSessionIfEnabled();
  };

  els.sideItems.forEach((btn) => btn.addEventListener("click", () => switchView(btn.dataset.view)));
  els.mobileTabs.forEach((btn) => btn.addEventListener("click", () => switchView(btn.dataset.view)));

  els.loadMoreBtn?.addEventListener("click", () => {
    visibleLimit += PAGE_SIZE;
    renderFeed();
  });

  document.addEventListener("keydown", (e) => {
    const inInput = ["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName);

    if (e.key === "Escape") {
      if (settingsModal.isOpen()) return settingsModal.close();
      if (customChannelModal.isOpen()) return customChannelModal.close();
      if (aiDrawer.isOpen()) return aiDrawer.close();
      if (authorDrawer.isOpen()) return authorDrawer.close();
      if (modal.isOpen()) return modal.close();
      return;
    }

    if (modal.isOpen() && !inInput) {
      if (e.key === "ArrowLeft") return modal.prevSlide();
      if (e.key === "ArrowRight") return modal.nextSlide();
      if (e.key === "ArrowUp") {
        e.preventDefault();
        return navigateModalPaper(-1);
      }
      if (e.key === "ArrowDown") {
        e.preventDefault();
        return navigateModalPaper(1);
      }
    }

    if (inInput) return;

    if (e.key === "/") {
      e.preventDefault();
      els.searchInput?.focus();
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

async function bootstrap() {
  applyTheme(store.getTheme());
  updateCounts();

  if (store.getPrefs().restoreSession) {
    const snap = store.getSessionSnapshot();
    if (snap) {
      activeView = snap.activeView || "explore";
      activeChannel = snap.activeChannel || "all";
      sortBy = snap.sortBy || "hot";
      if (els.sortSelect) els.sortSelect.value = sortBy;
    }
  }

  syncNavActive();
  renderChannelTabs();
  bindEvents();
  await initDataSource(store.getPrefs().sourceMode || "hybrid");

  showPrivacyNoticeIfNeeded({
    store,
    onAccepted() {
      if (!store.isOnboardingDone()) {
        startOnboardingTour({
          onComplete() {
            store.setOnboardingDone(true);
          }
        });
      }
    }
  });
}

bootstrap();
