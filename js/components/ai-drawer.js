import { explorePapersWithAI } from "../ai/client.js";
import { searchHFPapers } from "../api/hf-papers.js";
import { escapeHtml, formatCompactCount } from "../metrics.js";

const QUICK_PROMPTS = [
  "高效长上下文推理与 KV Cache 压缩",
  "Coding Agent 记忆与多轮调试",
  "单步扩散模型与实时图像编辑",
  "无需外部奖励模型的 RL / 自博弈"
];

function localSmartMatch(query, candidates) {
  const tokens = String(query || "")
    .toLowerCase()
    .split(/[\s,，/、]+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 2);

  // Simple Chinese-to-English topic hints so local fallback stays helpful
  const aliasMap = [
    ["推理", ["reason", "cot", "thinking", "inference", "speculative"]],
    ["长上下文", ["long-context", "context", "kv", "memory", "sparse"]],
    ["记忆", ["memory", "episodic", "rag", "hierarchy"]],
    ["代码", ["code", "coding", "swe-bench", "kernel", "cuda"]],
    ["扩散", ["diffusion", "rectified flow", "flow matching", "image"]],
    ["编辑", ["edit", "editing", "image", "4k"]],
    ["多模态", ["multimodal", "vlm", "vision-language", "chart", "video"]],
    ["强化学习", ["rl", "reinforcement", "self-play", "grpo", "ppo", "reward"]],
    ["安全", ["safety", "alignment", "red", "jailbreak", "contamination"]],
    ["评测", ["benchmark", "eval", "contamination", "sandbox"]]
  ];

  const expanded = new Set(tokens);
  for (const [zh, ens] of aliasMap) {
    if (query.includes(zh)) ens.forEach((w) => expanded.add(w));
  }

  return [...candidates]
    .map((p) => {
      const hay = [p.title, p.hook, p.tldr, p.abstract, p.domain, ...(p.keywords || [])].join(" ").toLowerCase();
      let hits = 0;
      const matchedTerms = [];
      for (const term of expanded) {
        if (hay.includes(term)) {
          hits += term.length > 3 ? 2 : 1;
          matchedTerms.push(term);
        }
      }
      return { paper: p, score: hits + Math.log10((p.upvotes || 0) + 1) * 0.4, matchedTerms };
    })
    .filter((x) => x.score > 0.8 && x.matchedTerms.length > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 8)
    .map((x) => ({
      paper: x.paper,
      reason: `命中关键词：${x.matchedTerms.slice(0, 3).join(" / ")}`
    }));
}

export function createAiDrawer({
  getCandidates,
  getProfile,
  getAiConfig,
  getApiKey,
  onOpenSettings,
  onApplyResults,
  onOpenPaper,
  onToast
} = {}) {
  const backdrop = document.getElementById("aiDrawer");
  const closeBtn = document.getElementById("aiDrawerClose");
  const form = document.getElementById("aiExploreForm");
  const input = document.getElementById("aiExploreInput");
  const submitBtn = document.getElementById("aiExploreSubmit");
  const chipsWrap = document.getElementById("aiQuickChips");
  const statusEl = document.getElementById("aiExploreStatus");
  const resultsEl = document.getElementById("aiExploreResults");
  const configBtn = document.getElementById("aiOpenSettingsBtn");

  if (chipsWrap) {
    chipsWrap.innerHTML = QUICK_PROMPTS.map(
      (txt) => `<button type="button" class="ai-chip" data-prompt="${escapeHtml(txt)}">${escapeHtml(txt)}</button>`
    ).join("");
    chipsWrap.querySelectorAll(".ai-chip").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (input) input.value = btn.dataset.prompt || "";
        form?.requestSubmit();
      });
    });
  }

  function renderResults(picks, summaryText, modeLabel) {
    if (!statusEl || !resultsEl) return;
    statusEl.innerHTML = `
      <div class="ai-status-line">
        <span class="source-chip">${escapeHtml(modeLabel)}</span>
        <span>${escapeHtml(summaryText)}</span>
      </div>
    `;

    if (!picks.length) {
      resultsEl.innerHTML = `<div class="drawer-empty">暂未匹配到合适论文，可以换个更宽泛的研究方向或配置 AI 密钥获得语义检索。</div>`;
      return;
    }

    resultsEl.innerHTML = `
      <div class="ai-apply-bar">
        <span>推荐 ${picks.length} 篇相关论文</span>
        <button type="button" class="link-btn" id="aiApplyToFeed">在主信息流中打开</button>
      </div>
      ${picks
        .map(
          ({ paper, reason }) => `
        <button type="button" class="drawer-paper-item" data-paper-id="${escapeHtml(paper.id)}">
          <div class="drawer-paper-top">
            <span class="venue-mini">${escapeHtml(paper.venue)}</span>
            <span class="stat-mini">▲ ${escapeHtml(formatCompactCount(paper.upvotes || 0))}</span>
            <span class="date-mini">${escapeHtml(paper.domain || "")}</span>
          </div>
          <div class="drawer-paper-title">${escapeHtml(paper.title)}</div>
          <div class="ai-pick-reason">💡 ${escapeHtml(reason || paper.tldr || "")}</div>
        </button>
      `
        )
        .join("")}
    `;

    const map = new Map(picks.map((x) => [x.paper.id, x.paper]));
    resultsEl.querySelectorAll(".drawer-paper-item").forEach((btn) => {
      btn.addEventListener("click", () => {
        const p = map.get(btn.dataset.paperId);
        if (p) {
          close();
          onOpenPaper?.(p);
        }
      });
    });

    resultsEl.querySelector("#aiApplyToFeed")?.addEventListener("click", () => {
      onApplyResults?.(picks.map((x) => x.paper));
      close();
    });
  }

  async function runExplore(prompt) {
    const clean = String(prompt || "").trim();
    if (!clean) return;
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = "检索中...";
    }
    if (statusEl) statusEl.textContent = "正在分析你的研究需求并筛选候选论文...";
    if (resultsEl) resultsEl.innerHTML = "";

    const candidates = (await getCandidates?.()) || [];
    const config = getAiConfig?.() || {};
    const apiKey = getApiKey?.() || "";
    const canUseAI = Boolean(config.useLocalProxy || apiKey);

    try {
      if (canUseAI) {
        const aiRes = await explorePapersWithAI(clean, candidates, getProfile?.(), { config, apiKey });
        const byId = new Map(candidates.map((p) => [p.id, p]));
        const picks = aiRes.picks.map((x) => ({ paper: byId.get(x.id), reason: x.reason })).filter((x) => x.paper);
        renderResults(picks, aiRes.summary || `AI 推荐查询：${aiRes.searchQuery}`, `AI 探索 · ${config.model || "LLM"}`);
        return;
      }

      // Smart local + live HF search fallback when user hasn't added a key
      let picks = localSmartMatch(clean, candidates);
      if (picks.length < 4 && /[a-zA-Z]{2,}/.test(clean)) {
        try {
          const remote = await searchHFPapers(clean, { limit: 12 });
          const seen = new Set(picks.map((x) => x.paper.id));
          for (const rp of remote) {
            if (seen.has(rp.id)) continue;
            picks.push({ paper: rp, reason: "来自 HuggingFace Papers 实时检索" });
            seen.add(rp.id);
            if (picks.length >= 8) break;
          }
        } catch {
          // ignore network errors in fallback
        }
      }
      renderResults(
        picks,
        "未配置 API Key，已使用本地语义关键词 + 实时论文检索。填入 DeepSeek 密钥可启用 AI 深度筛选。",
        "本地智能检索"
      );
    } catch (err) {
      const picks = localSmartMatch(clean, candidates);
      renderResults(picks, `AI 调用失败（${err?.message || "未知错误"}），已回退到本地检索。`, "本地回退");
      onToast?.(err?.message || "AI 探索失败");
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = "开始探索";
      }
    }
  }

  form?.addEventListener("submit", (e) => {
    e.preventDefault();
    runExplore(input?.value || "");
  });

  configBtn?.addEventListener("click", () => {
    close();
    onOpenSettings?.("ai");
  });

  function open() {
    backdrop?.classList.remove("hidden");
    setTimeout(() => input?.focus(), 60);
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
