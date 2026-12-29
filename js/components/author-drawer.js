import { escapeHtml, formatCompactCount, formatScore, getAverageRating } from "../metrics.js";

export function createAuthorDrawer({
  onSelectPaper,
  onToggleFollow,
  isFollowing,
  fetchAuthorWorks
} = {}) {
  const backdrop = document.getElementById("authorDrawer");
  const closeBtn = document.getElementById("authorDrawerClose");
  const avatarEl = document.getElementById("authorDrawerAvatar");
  const nameEl = document.getElementById("authorDrawerName");
  const metaEl = document.getElementById("authorDrawerMeta");
  const followBtn = document.getElementById("authorDrawerFollow");
  const listEl = document.getElementById("authorDrawerList");

  let activeAuthor = "";
  let loadToken = 0;

  function syncFollow() {
    if (!followBtn || !activeAuthor) return;
    const following = Boolean(isFollowing?.(activeAuthor));
    followBtn.classList.toggle("following", following);
    followBtn.textContent = following ? "已关注" : "+ 关注作者";
  }

  async function open(authorName) {
    if (!backdrop || !authorName) return;
    activeAuthor = String(authorName).trim();
    const myToken = ++loadToken;

    if (avatarEl) avatarEl.textContent = activeAuthor.charAt(0).toUpperCase();
    if (nameEl) nameEl.textContent = activeAuthor;
    if (metaEl) metaEl.textContent = "正在检索该作者的相关论文...";
    syncFollow();

    if (listEl) {
      listEl.innerHTML = `<div class="drawer-loading">正在从本地论文库与 HuggingFace Papers 拉取...</div>`;
    }

    backdrop.classList.remove("hidden");

    let papers = [];
    try {
      papers = (await fetchAuthorWorks?.(activeAuthor)) || [];
    } catch {
      papers = [];
    }
    if (myToken !== loadToken) return;

    if (metaEl) metaEl.textContent = `共找到 ${papers.length} 篇相关论文`;
    if (!listEl) return;

    if (!papers.length) {
      listEl.innerHTML = `<div class="drawer-empty">暂未找到该作者的更多公开论文，可以点击右上角关注，后续刷新时会在「关注」页优先展示。</div>`;
      return;
    }

    listEl.innerHTML = papers
      .map((p) => {
        const avg = getAverageRating(p);
        const stat = avg != null ? `★ ${formatScore(avg)}` : `▲ ${formatCompactCount(p.upvotes || 0)}`;
        return `
          <button type="button" class="drawer-paper-item" data-paper-id="${escapeHtml(p.id)}">
            <div class="drawer-paper-top">
              <span class="venue-mini">${escapeHtml(p.venue)}</span>
              <span class="stat-mini">${escapeHtml(stat)}</span>
              <span class="date-mini">${escapeHtml(p.date || "")}</span>
            </div>
            <div class="drawer-paper-title">${escapeHtml(p.title)}</div>
            <div class="drawer-paper-tldr">${escapeHtml(p.tldr || "")}</div>
          </button>
        `;
      })
      .join("");

    const paperMap = new Map(papers.map((p) => [p.id, p]));
    listEl.querySelectorAll(".drawer-paper-item").forEach((btn) => {
      btn.addEventListener("click", () => {
        const p = paperMap.get(btn.dataset.paperId);
        if (p) {
          close();
          onSelectPaper?.(p);
        }
      });
    });
  }

  function close() {
    backdrop?.classList.add("hidden");
  }

  closeBtn?.addEventListener("click", close);
  backdrop?.addEventListener("click", (e) => {
    if (e.target === backdrop) close();
  });
  followBtn?.addEventListener("click", () => {
    if (!activeAuthor) return;
    onToggleFollow?.(activeAuthor);
    syncFollow();
  });

  return {
    open,
    close,
    isOpen: () => Boolean(backdrop && !backdrop.classList.contains("hidden"))
  };
}
