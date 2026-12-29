import { generateCustomChannelRule } from "../ai/client.js";
import { generateCustomChannelScript } from "../recommend/engine.js";

function downloadTextFile(filename, content) {
  const blob = new Blob([content], { type: "text/javascript;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function createCustomChannelModal({
  onSave,
  onDelete,
  getAiConfig,
  getApiKey,
  onOpenSettings,
  onToast
} = {}) {
  const backdrop = document.getElementById("customChannelModal");
  const closeBtn = document.getElementById("ccClose");
  const form = document.getElementById("ccForm");
  const aiPromptInput = document.getElementById("ccAiPrompt");
  const aiGenBtn = document.getElementById("ccAiGenBtn");
  const nameInput = document.getElementById("ccName");
  const keywordsInput = document.getElementById("ccKeywords");
  const venueInput = document.getElementById("ccVenue");
  const domainInput = document.getElementById("ccDomain");
  const minUpvotesInput = document.getElementById("ccMinUpvotes");
  const minRatingInput = document.getElementById("ccMinRating");
  const sortByInput = document.getElementById("ccSortBy");
  const exportBtn = document.getElementById("ccExportBtn");
  const deleteBtn = document.getElementById("ccDeleteBtn");
  const titleEl = document.getElementById("ccModalTitle");

  let editingId = null;

  function readFormValues() {
    return {
      id: editingId || undefined,
      name: String(nameInput?.value || "").trim(),
      keywords: String(keywordsInput?.value || "").trim(),
      venue: String(venueInput?.value || "").trim(),
      domain: String(domainInput?.value || "").trim(),
      minUpvotes: Math.max(0, Number(minUpvotesInput?.value || 0)),
      minRating: Math.max(0, Math.min(10, Number(minRatingInput?.value || 0))),
      sortBy: sortByInput?.value || "hot"
    };
  }

  function fillForm(channel = null) {
    editingId = channel?.id || null;
    if (titleEl) titleEl.textContent = editingId ? "编辑自定义频道" : "新建自定义频道 / 热榜";
    if (nameInput) nameInput.value = channel?.name || "";
    if (keywordsInput) keywordsInput.value = channel?.keywords || "";
    if (venueInput) venueInput.value = channel?.venue || "";
    if (domainInput) domainInput.value = channel?.domain || "";
    if (minUpvotesInput) minUpvotesInput.value = String(channel?.minUpvotes ?? 0);
    if (minRatingInput) minRatingInput.value = String(channel?.minRating ?? 0);
    if (sortByInput) sortByInput.value = channel?.sortBy || "hot";
    if (deleteBtn) deleteBtn.classList.toggle("hidden", !editingId);
  }

  aiGenBtn?.addEventListener("click", async () => {
    const prompt = String(aiPromptInput?.value || "").trim();
    if (!prompt) {
      onToast?.("请先输入你想创建的频道描述");
      return;
    }
    const config = getAiConfig?.() || {};
    const apiKey = getApiKey?.() || "";
    if (!config.useLocalProxy && !apiKey) {
      onToast?.("AI 生成规则需要 API Key 或本地代理，也可以直接手动填写");
      onOpenSettings?.("ai");
      return;
    }
    aiGenBtn.disabled = true;
    aiGenBtn.textContent = "生成中...";
    try {
      const rule = await generateCustomChannelRule(prompt, { config, apiKey });
      fillForm({ ...rule, id: editingId });
      onToast?.("已生成频道规则，确认后点击保存");
    } catch (err) {
      onToast?.(err?.message || "规则生成失败");
    } finally {
      aiGenBtn.disabled = false;
      aiGenBtn.textContent = "✨ AI 生成规则";
    }
  });

  exportBtn?.addEventListener("click", () => {
    const rule = readFormValues();
    if (!rule.name) rule.name = "custom-channel";
    const script = generateCustomChannelScript(rule);
    const safeName = rule.name.toLowerCase().replace(/[^a-z0-9\u4e00-\u9fa5_-]+/g, "-");
    downloadTextFile(`channel-${safeName || "custom"}.mjs`, script);
    onToast?.("已导出自定义频道脚本 (.mjs)");
  });

  deleteBtn?.addEventListener("click", () => {
    if (!editingId) return;
    onDelete?.(editingId);
    close();
  });

  form?.addEventListener("submit", (e) => {
    e.preventDefault();
    const rule = readFormValues();
    if (!rule.name) {
      onToast?.("请输入频道名称");
      nameInput?.focus();
      return;
    }
    onSave?.(rule);
    close();
  });

  function open(channel = null) {
    fillForm(channel);
    if (aiPromptInput) aiPromptInput.value = "";
    backdrop?.classList.remove("hidden");
    setTimeout(() => nameInput?.focus(), 60);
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
