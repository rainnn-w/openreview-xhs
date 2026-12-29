const KEY = "openreview_xhs_state_v2";
const LEGACY_KEY = "openreview_xhs_state_v1";

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

function defaultState() {
  return {
    likes: [],
    saves: [],
    history: [],
    follows: [],
    savedTopics: [],
    hiddenIds: [],
    userNotes: {},
    customChannels: [],
    theme: "light",
    privacy: {
      noticeAccepted: false,
      trackingEnabled: false,
      personalizationEnabled: false,
      autoAiEnabled: false
    },
    prefs: {
      exploreBalance: 0.35,
      restoreSession: true,
      sourceMode: "hybrid"
    },
    removedProfileTopics: [],
    aiSettings: {
      baseUrl: "https://api.deepseek.com/v1",
      model: "deepseek-chat",
      dailyBudget: 20,
      useLocalProxy: false,
      openreviewProxy: ""
    },
    aiUsage: {
      date: todayStr(),
      count: 0
    },
    aiCache: {},
    onboardingDone: false,
    sessionSnapshot: null
  };
}

function safeStorage() {
  try {
    if (typeof localStorage !== "undefined") return localStorage;
  } catch {
    return null;
  }
  return null;
}

function normalizeState(parsed = {}) {
  const base = defaultState();
  return {
    ...base,
    likes: Array.isArray(parsed.likes) ? parsed.likes : [],
    saves: Array.isArray(parsed.saves) ? parsed.saves : [],
    history: Array.isArray(parsed.history) ? parsed.history : [],
    follows: Array.isArray(parsed.follows) ? parsed.follows : [],
    savedTopics: Array.isArray(parsed.savedTopics) ? parsed.savedTopics : [],
    hiddenIds: Array.isArray(parsed.hiddenIds) ? parsed.hiddenIds : [],
    userNotes: parsed.userNotes && typeof parsed.userNotes === "object" ? parsed.userNotes : {},
    customChannels: Array.isArray(parsed.customChannels) ? parsed.customChannels : [],
    theme: parsed.theme === "dark" ? "dark" : "light",
    privacy: {
      ...base.privacy,
      ...(parsed.privacy && typeof parsed.privacy === "object" ? parsed.privacy : {})
    },
    prefs: {
      ...base.prefs,
      ...(parsed.prefs && typeof parsed.prefs === "object" ? parsed.prefs : {})
    },
    removedProfileTopics: Array.isArray(parsed.removedProfileTopics) ? parsed.removedProfileTopics : [],
    aiSettings: {
      ...base.aiSettings,
      ...(parsed.aiSettings && typeof parsed.aiSettings === "object" ? parsed.aiSettings : {})
    },
    aiUsage:
      parsed.aiUsage && parsed.aiUsage.date === todayStr()
        ? { date: parsed.aiUsage.date, count: Number(parsed.aiUsage.count || 0) }
        : { date: todayStr(), count: 0 },
    aiCache: parsed.aiCache && typeof parsed.aiCache === "object" ? parsed.aiCache : {},
    onboardingDone: Boolean(parsed.onboardingDone),
    sessionSnapshot: parsed.sessionSnapshot && typeof parsed.sessionSnapshot === "object" ? parsed.sessionSnapshot : null
  };
}

function loadRaw() {
  const ls = safeStorage();
  if (!ls) return defaultState();
  try {
    const raw = ls.getItem(KEY) || ls.getItem(LEGACY_KEY);
    if (!raw) return defaultState();
    return normalizeState(JSON.parse(raw));
  } catch {
    return defaultState();
  }
}

function persist(nextState) {
  const ls = safeStorage();
  if (!ls) return;
  try {
    // API key is intentionally kept only in memory and never serialized here
    ls.setItem(KEY, JSON.stringify(nextState));
  } catch {
    // Ignore storage quota errors
  }
}

let state = loadRaw();
// Runtime-only sensitive credentials (cleared on refresh)
let runtimeApiKey = "";
let runtimeOpenReviewToken = "";

function toggleInList(list, value) {
  const idx = list.indexOf(value);
  if (idx >= 0) {
    list.splice(idx, 1);
    persist(state);
    return false;
  }
  list.unshift(value);
  persist(state);
  return true;
}

export const store = {
  // Theme
  getTheme() {
    return state.theme;
  },
  setTheme(theme) {
    state.theme = theme === "dark" ? "dark" : "light";
    persist(state);
    return state.theme;
  },

  // Likes
  isLiked(id) {
    return state.likes.includes(id);
  },
  toggleLike(id) {
    return toggleInList(state.likes, id);
  },
  getLikes() {
    return [...state.likes];
  },

  // Saves
  isSaved(id) {
    return state.saves.includes(id);
  },
  toggleSave(id) {
    return toggleInList(state.saves, id);
  },
  getSaves() {
    return [...state.saves];
  },

  // History
  recordHistory(id) {
    if (!id) return;
    state.history = [id, ...state.history.filter((x) => x !== id)].slice(0, 120);
    persist(state);
  },
  getHistory() {
    return [...state.history];
  },

  // Author follows
  isFollowing(author) {
    return state.follows.includes(author);
  },
  toggleFollow(author) {
    if (!author) return false;
    return toggleInList(state.follows, author);
  },
  getFollows() {
    return [...state.follows];
  },

  // Saved #topics
  isTopicSaved(topic) {
    const t = String(topic || "").trim().toLowerCase();
    return state.savedTopics.some((x) => x.toLowerCase() === t);
  },
  toggleSavedTopic(topic) {
    const clean = String(topic || "").trim().replace(/^#/, "");
    if (!clean) return false;
    const idx = state.savedTopics.findIndex((x) => x.toLowerCase() === clean.toLowerCase());
    if (idx >= 0) {
      state.savedTopics.splice(idx, 1);
      persist(state);
      return false;
    }
    state.savedTopics.unshift(clean);
    state.savedTopics = state.savedTopics.slice(0, 40);
    persist(state);
    return true;
  },
  getSavedTopics() {
    return [...state.savedTopics];
  },

  // Hidden papers ("not interested")
  isHidden(id) {
    return state.hiddenIds.includes(id);
  },
  hidePaper(id) {
    if (!id || state.hiddenIds.includes(id)) return;
    state.hiddenIds.unshift(id);
    state.hiddenIds = state.hiddenIds.slice(0, 300);
    persist(state);
  },
  unhideAll() {
    state.hiddenIds = [];
    persist(state);
  },
  getHiddenIds() {
    return [...state.hiddenIds];
  },

  // Local user notes / personal ratings per paper
  getNotes(paperId) {
    return [...(state.userNotes[paperId] || [])];
  },
  addNote(paperId, { rating = null, text = "" } = {}) {
    const clean = String(text || "").trim();
    if (!paperId || !clean) return null;
    const note = {
      id: `n-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      rating: rating != null && Number.isFinite(Number(rating)) ? Number(rating) : null,
      text: clean.slice(0, 1000),
      createdAt: new Date().toISOString()
    };
    if (!Array.isArray(state.userNotes[paperId])) state.userNotes[paperId] = [];
    state.userNotes[paperId].unshift(note);
    persist(state);
    return note;
  },
  deleteNote(paperId, noteId) {
    if (!Array.isArray(state.userNotes[paperId])) return;
    state.userNotes[paperId] = state.userNotes[paperId].filter((n) => n.id !== noteId);
    if (!state.userNotes[paperId].length) delete state.userNotes[paperId];
    persist(state);
  },

  // Custom channels / rankings
  getCustomChannels() {
    return state.customChannels.map((c) => ({ ...c }));
  },
  saveCustomChannel(channel) {
    const id = channel.id || `cc-${Date.now()}`;
    const next = {
      id,
      name: String(channel.name || "自定义频道").trim().slice(0, 24),
      keywords: String(channel.keywords || "").trim(),
      venue: String(channel.venue || "").trim(),
      domain: String(channel.domain || "").trim(),
      minUpvotes: Math.max(0, Number(channel.minUpvotes || 0)),
      minRating: Math.max(0, Math.min(10, Number(channel.minRating || 0))),
      sortBy: String(channel.sortBy || "hot")
    };
    const idx = state.customChannels.findIndex((c) => c.id === id);
    if (idx >= 0) state.customChannels[idx] = next;
    else state.customChannels.push(next);
    persist(state);
    return next;
  },
  deleteCustomChannel(id) {
    state.customChannels = state.customChannels.filter((c) => c.id !== id);
    persist(state);
  },

  // Privacy
  getPrivacy() {
    return { ...state.privacy };
  },
  updatePrivacy(patch = {}) {
    state.privacy = { ...state.privacy, ...patch };
    persist(state);
    return { ...state.privacy };
  },

  // Preferences
  getPrefs() {
    return { ...state.prefs };
  },
  updatePrefs(patch = {}) {
    state.prefs = { ...state.prefs, ...patch };
    persist(state);
    return { ...state.prefs };
  },

  // Removed profile topics
  getRemovedProfileTopics() {
    return [...state.removedProfileTopics];
  },
  removeProfileTopic(topic) {
    const clean = String(topic || "").trim().toLowerCase();
    if (!clean || state.removedProfileTopics.includes(clean)) return;
    state.removedProfileTopics.push(clean);
    persist(state);
  },
  restoreProfileTopic(topic) {
    const clean = String(topic || "").trim().toLowerCase();
    state.removedProfileTopics = state.removedProfileTopics.filter((t) => t !== clean);
    persist(state);
  },

  // AI settings (non-secret) & runtime-only keys
  getAiSettings() {
    return { ...state.aiSettings };
  },
  updateAiSettings(patch = {}) {
    state.aiSettings = {
      ...state.aiSettings,
      baseUrl: patch.baseUrl != null ? String(patch.baseUrl).trim() : state.aiSettings.baseUrl,
      model: patch.model != null ? String(patch.model).trim() : state.aiSettings.model,
      dailyBudget: patch.dailyBudget != null ? Math.max(1, Math.min(200, Number(patch.dailyBudget) || 20)) : state.aiSettings.dailyBudget,
      useLocalProxy: patch.useLocalProxy != null ? Boolean(patch.useLocalProxy) : state.aiSettings.useLocalProxy,
      openreviewProxy: patch.openreviewProxy != null ? String(patch.openreviewProxy).trim() : state.aiSettings.openreviewProxy
    };
    persist(state);
    return { ...state.aiSettings };
  },
  getRuntimeApiKey() {
    return runtimeApiKey;
  },
  setRuntimeApiKey(key) {
    runtimeApiKey = String(key || "").trim();
  },
  getRuntimeOpenReviewToken() {
    return runtimeOpenReviewToken;
  },
  setRuntimeOpenReviewToken(token) {
    runtimeOpenReviewToken = String(token || "").trim();
  },

  // AI daily usage
  getAiUsage() {
    const today = todayStr();
    if (state.aiUsage.date !== today) {
      state.aiUsage = { date: today, count: 0 };
      persist(state);
    }
    return { ...state.aiUsage };
  },
  recordAiCall() {
    const usage = this.getAiUsage();
    state.aiUsage = { date: usage.date, count: usage.count + 1 };
    persist(state);
    return { ...state.aiUsage };
  },

  // AI breakdown cache
  getAiBreakdown(paperId) {
    return state.aiCache[paperId] || null;
  },
  setAiBreakdown(paperId, summary) {
    if (!paperId || !summary) return;
    state.aiCache[paperId] = { summary, createdAt: new Date().toISOString() };
    const keys = Object.keys(state.aiCache);
    if (keys.length > 80) {
      delete state.aiCache[keys[0]];
    }
    persist(state);
  },

  // Onboarding
  isOnboardingDone() {
    return Boolean(state.onboardingDone);
  },
  setOnboardingDone(val = true) {
    state.onboardingDone = Boolean(val);
    persist(state);
  },

  // Session snapshot
  getSessionSnapshot() {
    return state.sessionSnapshot ? { ...state.sessionSnapshot } : null;
  },
  saveSessionSnapshot(snap) {
    state.sessionSnapshot = snap ? { ...snap, savedAt: Date.now() } : null;
    persist(state);
  },

  // Export / Clear
  exportSnapshot() {
    return {
      exportedAt: new Date().toISOString(),
      likes: [...state.likes],
      saves: [...state.saves],
      follows: [...state.follows],
      savedTopics: [...state.savedTopics],
      customChannels: [...state.customChannels],
      userNotes: { ...state.userNotes },
      prefs: { ...state.prefs }
    };
  },
  clearAllUserData() {
    runtimeApiKey = "";
    runtimeOpenReviewToken = "";
    state = defaultState();
    const ls = safeStorage();
    if (ls) {
      try {
        ls.removeItem(KEY);
        ls.removeItem(LEGACY_KEY);
      } catch {
        // Ignore
      }
    }
  }
};
