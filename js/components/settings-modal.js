import { escapeHtml } from "../metrics.js";
import { buildInterestProfile, generateRecommendScript } from "../recommend/engine.js";
import { clearActivityDB, getActivityStats } from "../storage/activity-db.js";

function downloadFile(filename, content, type = "text/javascript;charset=utf-8") {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function showPrivacyNoticeIfNeeded({ store, onAccepted } = {}) {
  const backdrop = document.getElementById("privacyNoticeModal");
  const acceptBtn = document.getElementById("privacyAcceptBtn");
  const trackingChk = document.getElementById("privacyInitTracking");
  const personalChk = document.getElementById("privacyInitPersonal");
  if (!backdrop) return;

  const privacy = store.getPrivacy();
  if (privacy.noticeAccepted) return;

  if (trackingChk) trackingChk.checked = false;
  if (personalChk) personalChk.checked = false;
  backdrop.classList.remove("hidden");

  const handler = () => {
    store.updatePrivacy({
      noticeAccepted: true,
      trackingEnabled: Boolean(trackingChk?.checked),
      personalizationEnabled: Boolean(personalChk?.checked)
    });
    backdrop.classList.add("hidden");
    acceptBtn?.removeEventListener("click", handler);
    onAccepted?.();
  };
  acceptBtn?.addEventListener("click", handler);
}

export function createSettingsModal({
  store,
  getPapers,
  getEvents,
  onSettingsChanged,
  onReplayOnboarding,
  onClearData,
  onToast
} = {}) {
  const backdrop = document.getElementById("settingsModal");
  const closeBtn = document.getElementById("settingsClose");
  const tabBtns = backdrop?.querySelectorAll(".settings-tab-btn") || [];
  const panes = backdrop?.querySelectorAll(".settings-pane") || [];

  function switchTab(name = "profile") {
    tabBtns.forEach((b) => b.classList.toggle("active", b.dataset.tab === name));
    panes.forEach((p) => p.classList.toggle("hidden", p.dataset.pane !== name));
    if (name === "profile") renderProfilePane();
    if (name === "prefs") renderPrefsPane();
    if (name === "ai") renderAiPane();
    if (name === "privacy") renderPrivacyPane();
  }

  async function renderProfilePane() {
    const pane = backdrop?.querySelector('[data-pane="profile"]');
    if (!pane) return;
    const events = (await getEvents?.()) || [];
    const profile = buildInterestProfile({
      papers: getPapers?.() || [],
      likes: store.getLikes(),
      saves: store.getSaves(),
      follows: store.getFollows(),
      savedTopics: store.getSavedTopics(),
      events,
      removedTopics: store.getRemovedProfileTopics()
    });

    const activeHtml = profile.topics.length
      ? profile.topics
          .map((t) => {
            const ev = [];
            if (t.evidence.likes) ev.push(`赞${t.evidence.likes}`);
            if (t.evidence.saves) ev.push(`藏${t.evidence.saves}`);
            if (t.evidence.savedTopics) ev.push(`订阅`);
            if (t.evidence.deepReads) ev.push(`深读${t.evidence.deepReads}`);
            if (t.evidence.follows) ev.push(`关注${t.evidence.follows}`);
            return `
              <span class="profile-topic-chip">
                <strong>#${escapeHtml(t.topic)}</strong>
                <span class="topic-weight">${t.score > 0 ? "+" : ""}${t.score.toFixed(1)}</span>
                ${ev.length ? `<span class="topic-ev">${escapeHtml(ev.join("·"))}</span>` : ""}
                <button type="button" class="topic-remove-btn" data-remove="${escapeHtml(t.topic)}" title="移除此主题">×</button>
              </span>
            `;
          })
          .join("")
      : `<div class="drawer-empty">还没有形成兴趣画像。赞同/收藏论文、订阅 #标签 或开启浏览记录深读后会自动汇总。</div>`;

    const removedHtml = profile.removed.length
      ? `
        <div class="removed-topics-wrap">
          <div class="settings-label">已移除的主题（点击恢复）</div>
          <div class="profile-chip-list">
            ${profile.removed
              .map(
                (t) =>
                  `<button type="button" class="profile-topic-chip removed" data-restore="${escapeHtml(t.topic)}">#${escapeHtml(t.topic)} ↺</button>`
              )
              .join("")}
          </div>
        </div>
      `
      : "";

    const followedAuthors = store.getFollows();
    const followsHtml = followedAuthors.length
      ? followedAuthors
          .map(
            (a) =>
              `<span class="profile-topic-chip follow">${escapeHtml(a)} <button type="button" class="topic-remove-btn" data-unfollow="${escapeHtml(a)}" title="取消关注">×</button></span>`
          )
          .join("")
      : `<span class="settings-hint">暂无关注作者，点击任意论文卡片上的作者名即可关注。</span>`;

    pane.innerHTML = `
      <div class="settings-block">
        <div class="settings-row-between">
          <div>
            <div class="settings-label">我的兴趣主题权重</div>
            <div class="settings-hint">按 7 天半衰期计算，仅保留在当前浏览器本地。删除后不再参与推荐排序。</div>
          </div>
          <button type="button" class="ghost-btn-sm" id="exportRecScriptBtn">导出推荐脚本 (.mjs)</button>
        </div>
        <div class="profile-chip-list">${activeHtml}</div>
        ${removedHtml}
      </div>
      <div class="settings-block">
        <div class="settings-label">已关注作者 (${followedAuthors.length})</div>
        <div class="profile-chip-list">${followsHtml}</div>
      </div>
    `;

    pane.querySelectorAll("[data-remove]").forEach((btn) => {
      btn.addEventListener("click", () => {
        store.removeProfileTopic(btn.dataset.remove);
        renderProfilePane();
        onSettingsChanged?.();
      });
    });
    pane.querySelectorAll("[data-restore]").forEach((btn) => {
      btn.addEventListener("click", () => {
        store.restoreProfileTopic(btn.dataset.restore);
        renderProfilePane();
        onSettingsChanged?.();
      });
    });
    pane.querySelectorAll("[data-unfollow]").forEach((btn) => {
      btn.addEventListener("click", () => {
        store.toggleFollow(btn.dataset.unfollow);
        renderProfilePane();
        onSettingsChanged?.();
      });
    });
    pane.querySelector("#exportRecScriptBtn")?.addEventListener("click", () => {
      const code = generateRecommendScript(profile, store.getPrefs().exploreBalance);
      downloadFile("openreview-recommend.mjs", code);
      onToast?.("已导出脱敏推荐脚本 openreview-recommend.mjs");
    });
  }

  function renderPrefsPane() {
    const pane = backdrop?.querySelector('[data-pane="prefs"]');
    if (!pane) return;
    const privacy = store.getPrivacy();
    const prefs = store.getPrefs();
    const hiddenCount = store.getHiddenIds().length;

    pane.innerHTML = `
      <label class="settings-toggle-row">
        <div>
          <div class="settings-label">启用本地个性化排序</div>
          <div class="settings-hint">根据你的点赞、收藏、关注和（若开启）深读行为调整发现页顺序。默认关闭。</div>
        </div>
        <input type="checkbox" id="prefPersonal" ${privacy.personalizationEnabled ? "checked" : ""} />
      </label>

      <div class="settings-block">
        <div class="settings-label">推荐探索偏好：<span id="prefExploreVal">${Math.round((prefs.exploreBalance ?? 0.35) * 100)}%</span> 探索新领域</div>
        <div class="slider-row">
          <span>紧贴兴趣</span>
          <input type="range" id="prefExploreSlider" min="0" max="100" value="${Math.round((prefs.exploreBalance ?? 0.35) * 100)}" />
          <span>热门/探索</span>
        </div>
      </div>

      <label class="settings-toggle-row">
        <div>
          <div class="settings-label">记住上次视图与筛选条件</div>
          <div class="settings-hint">重新打开页面时自动恢复之前的频道和排序方式。</div>
        </div>
        <input type="checkbox" id="prefRestore" ${prefs.restoreSession ? "checked" : ""} />
      </label>

      <div class="settings-block">
        <div class="settings-label">默认数据源</div>
        <select id="prefSourceMode" class="settings-select">
          <option value="hybrid" ${prefs.sourceMode === "hybrid" ? "selected" : ""}>混合推荐（真实 HF 快照 + 审稿剧场精选）</option>
          <option value="live-hf" ${prefs.sourceMode === "live-hf" ? "selected" : ""}>HuggingFace Daily Papers 实时拉取</option>
          <option value="openreview" ${prefs.sourceMode === "openreview" ? "selected" : ""}>OpenReview API v2（需可用代理或 Token）</option>
        </select>
      </div>

      <div class="settings-row-between">
        <span class="settings-hint">当前已隐藏 ${hiddenCount} 篇不感兴趣论文</span>
        <button type="button" class="ghost-btn-sm" id="prefUnhideBtn" ${hiddenCount ? "" : "disabled"}>恢复已隐藏论文</button>
      </div>
    `;

    pane.querySelector("#prefPersonal")?.addEventListener("change", (e) => {
      store.updatePrivacy({ personalizationEnabled: e.target.checked });
      onSettingsChanged?.();
      onToast?.(e.target.checked ? "已开启本地个性化推荐" : "已关闭个性化推荐");
    });
    const slider = pane.querySelector("#prefExploreSlider");
    const valEl = pane.querySelector("#prefExploreVal");
    slider?.addEventListener("input", () => {
      if (valEl) valEl.textContent = `${slider.value}%`;
    });
    slider?.addEventListener("change", () => {
      store.updatePrefs({ exploreBalance: Number(slider.value) / 100 });
      onSettingsChanged?.();
    });
    pane.querySelector("#prefRestore")?.addEventListener("change", (e) => {
      store.updatePrefs({ restoreSession: e.target.checked });
    });
    pane.querySelector("#prefSourceMode")?.addEventListener("change", (e) => {
      store.updatePrefs({ sourceMode: e.target.value });
      onSettingsChanged?.({ reloadSource: true });
    });
    pane.querySelector("#prefUnhideBtn")?.addEventListener("click", () => {
      store.unhideAll();
      renderPrefsPane();
      onSettingsChanged?.();
      onToast?.("已恢复所有隐藏论文");
    });
  }

  function renderAiPane() {
    const pane = backdrop?.querySelector('[data-pane="ai"]');
    if (!pane) return;
    const ai = store.getAiSettings();
    const usage = store.getAiUsage();
    const hasKey = Boolean(store.getRuntimeApiKey());

    pane.innerHTML = `
      <div class="settings-callout">
        密钥仅保存在当前标签页<strong>内存</strong>中，刷新页面即清除，<strong>不会</strong>写入 localStorage 或上传到第三方。使用本地 Node 服务（<code>npm start</code>）时，也可通过环境变量 <code>DEEPSEEK_API_KEY</code> 启用代理。
      </div>

      <form id="aiSettingsForm" class="settings-form">
        <label class="settings-field">
          <span>API Base URL（OpenAI 兼容）</span>
          <input type="url" id="aiBaseUrl" value="${escapeHtml(ai.baseUrl)}" placeholder="https://api.deepseek.com/v1" />
        </label>
        <label class="settings-field">
          <span>模型名称</span>
          <input type="text" id="aiModel" value="${escapeHtml(ai.model)}" placeholder="deepseek-chat" />
        </label>
        <label class="settings-field">
          <span>API Key（仅本次会话生效${hasKey ? " · 已填入" : ""}）</span>
          <input type="password" id="aiApiKey" value="${escapeHtml(store.getRuntimeApiKey())}" placeholder="sk-...（留空保持不变/使用本地代理）" autocomplete="off" />
        </label>
        <label class="settings-field">
          <span>每日调用预算上限（今日已用 ${usage.count} / ${ai.dailyBudget}）</span>
          <input type="number" id="aiBudget" min="1" max="200" value="${ai.dailyBudget}" />
        </label>
        <label class="settings-toggle-row compact">
          <span>优先走本地 Node 代理（<code>./api/ai/chat</code>）</span>
          <input type="checkbox" id="aiUseProxy" ${ai.useLocalProxy ? "checked" : ""} />
        </label>
        <label class="settings-field">
          <span>OpenReview v2 自定义代理 URL（可选）</span>
          <input type="url" id="orProxyUrl" value="${escapeHtml(ai.openreviewProxy)}" placeholder="例如 ./api/openreview 或自建反代地址" />
        </label>
        <div class="settings-actions">
          <button type="submit" class="primary-btn-sm">保存接口设置</button>
        </div>
      </form>
    `;

    pane.querySelector("#aiSettingsForm")?.addEventListener("submit", (e) => {
      e.preventDefault();
      store.updateAiSettings({
        baseUrl: pane.querySelector("#aiBaseUrl")?.value || "https://api.deepseek.com/v1",
        model: pane.querySelector("#aiModel")?.value || "deepseek-chat",
        dailyBudget: Number(pane.querySelector("#aiBudget")?.value || 20),
        useLocalProxy: Boolean(pane.querySelector("#aiUseProxy")?.checked),
        openreviewProxy: pane.querySelector("#orProxyUrl")?.value || ""
      });
      const keyVal = pane.querySelector("#aiApiKey")?.value || "";
      store.setRuntimeApiKey(keyVal);
      onToast?.("已保存 AI 与接口配置");
      renderAiPane();
    });
  }

  async function renderPrivacyPane() {
    const pane = backdrop?.querySelector('[data-pane="privacy"]');
    if (!pane) return;
    const privacy = store.getPrivacy();
    const stats = await getActivityStats();

    pane.innerHTML = `
      <label class="settings-toggle-row">
        <div>
          <div class="settings-label">记录本地浏览行为（IndexedDB）</div>
          <div class="settings-hint">仅在当前浏览器记录曝光、停留时长、标签点击与外链跳转，默认关闭。</div>
        </div>
        <input type="checkbox" id="privTrack" ${privacy.trackingEnabled ? "checked" : ""} />
      </label>

      <div class="settings-block">
        <div class="settings-label">本地数据概览</div>
        <div class="settings-hint">
          赞同 ${store.getLikes().length} 篇 · 收藏 ${store.getSaves().length} 篇 · 关注 ${store.getFollows().length} 位作者 · 自定义频道 ${store.getCustomChannels().length} 个 · 行为事件 ${stats.total} 条
        </div>
      </div>

      <div class="settings-actions row">
        <button type="button" class="ghost-btn-sm" id="privReplayTour">重看新手引导</button>
        <button type="button" class="ghost-btn-sm" id="privExportJson">导出我的收藏与设置 (.json)</button>
        <button type="button" class="danger-btn-sm" id="privClearAll">清除全部本地数据</button>
      </div>
    `;

    pane.querySelector("#privTrack")?.addEventListener("change", (e) => {
      store.updatePrivacy({ trackingEnabled: e.target.checked });
      onToast?.(e.target.checked ? "已开启本地行为记录" : "已暂停记录浏览行为");
    });
    pane.querySelector("#privReplayTour")?.addEventListener("click", () => {
      close();
      onReplayOnboarding?.();
    });
    pane.querySelector("#privExportJson")?.addEventListener("click", () => {
      downloadFile(
        "openreview-xhs-backup.json",
        JSON.stringify(store.exportSnapshot(), null, 2),
        "application/json;charset=utf-8"
      );
      onToast?.("已导出本地收藏与设置备份");
    });
    pane.querySelector("#privClearAll")?.addEventListener("click", async () => {
      await clearActivityDB();
      store.clearAllUserData();
      onClearData?.();
      close();
      onToast?.("已清除全部本地数据");
    });
  }

  tabBtns.forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
  });

  function open(tab = "profile") {
    backdrop?.classList.remove("hidden");
    switchTab(tab);
  }

  function close() {
    backdrop?.classList.add("hidden");
  }

  closeBtn?.addEventListener("click", close);
  backdrop?.addEventListener("click", (e) => {
    if (e.target === backdrop) close();
  });

  return {
    open,
    close,
    isOpen: () => Boolean(backdrop && !backdrop.classList.contains("hidden"))
  };
}
