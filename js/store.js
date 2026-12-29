const KEY = "openreview_xhs_state_v1";

function loadRaw() {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) || "{}");
    return {
      likes: Array.isArray(parsed.likes) ? parsed.likes : [],
      saves: Array.isArray(parsed.saves) ? parsed.saves : [],
      history: Array.isArray(parsed.history) ? parsed.history : [],
      theme: parsed.theme === "dark" ? "dark" : "light"
    };
  } catch {
    return { likes: [], saves: [], history: [], theme: "light" };
  }
}

function persist(state) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

const state = loadRaw();

export const store = {
  getTheme() {
    return state.theme;
  },
  setTheme(theme) {
    state.theme = theme === "dark" ? "dark" : "light";
    persist(state);
    return state.theme;
  },
  isLiked(id) {
    return state.likes.includes(id);
  },
  toggleLike(id) {
    const idx = state.likes.indexOf(id);
    if (idx >= 0) {
      state.likes.splice(idx, 1);
      persist(state);
      return false;
    }
    state.likes.unshift(id);
    persist(state);
    return true;
  },
  getLikes() {
    return [...state.likes];
  },
  isSaved(id) {
    return state.saves.includes(id);
  },
  toggleSave(id) {
    const idx = state.saves.indexOf(id);
    if (idx >= 0) {
      state.saves.splice(idx, 1);
      persist(state);
      return false;
    }
    state.saves.unshift(id);
    persist(state);
    return true;
  },
  getSaves() {
    return [...state.saves];
  },
  recordHistory(id) {
    state.history = [id, ...state.history.filter((x) => x !== id)].slice(0, 60);
    persist(state);
  },
  getHistory() {
    return [...state.history];
  }
};
