import { escapeHtml } from "../metrics.js";

const TOUR_STEPS = [
  {
    selector: ".side-nav",
    title: "导航与关注流",
    body: "在这里切换「发现」「关注（作者）」「赞过」「收藏」和「浏览记录」。所有数据默认保存在当前浏览器本地。"
  },
  {
    selector: "#searchInput",
    title: "搜索与 #标签 检索",
    body: "按 / 快速聚焦搜索框，输入关键词或 #diffusion 精确过滤主题；本地结果较少时会自动触发 HuggingFace 实时检索。"
  },
  {
    selector: "#addChannelBtn",
    title: "自定义频道与热榜",
    body: "点击「＋」创建属于你的论文频道或评分榜单，支持自然语言 AI 生成规则并一键导出独立 .mjs 脚本。"
  },
  {
    selector: "#refreshBatchBtn",
    title: "换一批真实论文",
    body: "点击「换一批」从 HuggingFace Daily Papers 拉取最新批次，新旧内容之间会用分隔线标出，方便续刷。"
  },
  {
    selector: "#aiExploreBtn",
    title: "AI 探索与设置",
    body: "用自然语言描述你想找的研究方向；没有填写 API Key 时也能自动走本地语义 + 实时检索兜底。"
  }
];

export function startOnboardingTour({ onComplete } = {}) {
  const existing = document.getElementById("tourOverlay");
  if (existing) existing.remove();

  const overlay = document.createElement("div");
  overlay.id = "tourOverlay";
  overlay.className = "tour-overlay";

  const ring = document.createElement("div");
  ring.className = "tour-ring";

  const popover = document.createElement("div");
  popover.className = "tour-popover";

  overlay.appendChild(ring);
  overlay.appendChild(popover);
  document.body.appendChild(overlay);

  let idx = 0;

  function cleanup(completed = true) {
    overlay.remove();
    document.removeEventListener("keydown", onKey);
    if (completed) onComplete?.();
  }

  function onKey(e) {
    if (e.key === "Escape") cleanup(true);
    if (e.key === "ArrowRight" || e.key === "Enter") next();
    if (e.key === "ArrowLeft") prev();
  }

  function positionStep() {
    const step = TOUR_STEPS[idx];
    const target = document.querySelector(step.selector);

    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "nearest" });
      const rect = target.getBoundingClientRect();
      const pad = 6;
      ring.style.display = "block";
      ring.style.top = `${Math.max(4, rect.top - pad)}px`;
      ring.style.left = `${Math.max(4, rect.left - pad)}px`;
      ring.style.width = `${rect.width + pad * 2}px`;
      ring.style.height = `${rect.height + pad * 2}px`;

      const popW = Math.min(320, window.innerWidth - 24);
      const left = Math.max(12, Math.min(window.innerWidth - popW - 12, rect.left));
      const preferBelow = rect.bottom + 180 < window.innerHeight;
      const top = preferBelow ? rect.bottom + 14 : Math.max(12, rect.top - 168);

      popover.style.width = `${popW}px`;
      popover.style.left = `${left}px`;
      popover.style.top = `${top}px`;
    } else {
      ring.style.display = "none";
      popover.style.width = "320px";
      popover.style.left = "50%";
      popover.style.top = "50%";
      popover.style.transform = "translate(-50%, -50%)";
    }

    popover.innerHTML = `
      <div class="tour-step-badge">新手引导 ${idx + 1} / ${TOUR_STEPS.length}</div>
      <h4 class="tour-title">${escapeHtml(step.title)}</h4>
      <p class="tour-body">${escapeHtml(step.body)}</p>
      <div class="tour-actions">
        <button type="button" class="link-btn" id="tourSkip">跳过</button>
        <div class="tour-nav-btns">
          ${idx > 0 ? `<button type="button" class="ghost-btn-sm" id="tourPrev">上一步</button>` : ""}
          <button type="button" class="primary-btn-sm" id="tourNext">${idx === TOUR_STEPS.length - 1 ? "完成" : "下一步"}</button>
        </div>
      </div>
    `;

    popover.querySelector("#tourSkip")?.addEventListener("click", () => cleanup(true));
    popover.querySelector("#tourPrev")?.addEventListener("click", prev);
    popover.querySelector("#tourNext")?.addEventListener("click", next);
  }

  function prev() {
    if (idx > 0) {
      idx -= 1;
      positionStep();
    }
  }

  function next() {
    if (idx < TOUR_STEPS.length - 1) {
      idx += 1;
      positionStep();
    } else {
      cleanup(true);
    }
  }

  document.addEventListener("keydown", onKey);
  positionStep();
}
