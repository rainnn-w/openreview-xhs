import { store } from "../store.js";

function extractJsonBlock(text = "") {
  const raw = String(text || "").trim();
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    // Strip markdown code fence if present
    const fence = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fence) {
      try {
        return JSON.parse(fence[1].trim());
      } catch {
        // continue
      }
    }
    const start = raw.indexOf("{");
    const end = raw.lastIndexOf("}");
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(raw.slice(start, end + 1));
      } catch {
        return null;
      }
    }
  }
  return null;
}

function assertBudget(config) {
  const budget = Math.max(1, Number(config?.dailyBudget || 20));
  const usage = store.getAiUsage();
  if (usage.count >= budget) {
    const err = new Error(`已达到今日 AI 调用预算（${usage.count}/${budget}），可在「设置 → AI 与接口」调整。`);
    err.code = "BUDGET_EXCEEDED";
    throw err;
  }
}

export async function callLLM({ messages, config = {}, apiKey = "", maxTokens = 900, temperature = 0.3 } = {}) {
  assertBudget(config);

  const useProxy = Boolean(config.useLocalProxy);
  const key = String(apiKey || "").trim();
  if (!useProxy && !key) {
    const err = new Error("尚未填写 API Key，请先在「设置 → AI 与接口」填写密钥或启用本地代理。");
    err.code = "NO_API_KEY";
    throw err;
  }

  const baseUrl = String(config.baseUrl || "https://api.deepseek.com/v1").replace(/\/+$/, "");
  const model = String(config.model || "deepseek-chat").trim();
  const payload = {
    model,
    messages,
    temperature,
    max_tokens: maxTokens
  };

  const endpoint = useProxy ? "./api/ai/chat" : `${baseUrl}/chat/completions`;
  const headers = { "Content-Type": "application/json" };
  if (!useProxy && key) {
    headers.Authorization = `Bearer ${key}`;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30000);

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
      signal: controller.signal
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = data?.error?.message || data?.error || `AI 接口请求失败（HTTP ${res.status}）`;
      throw new Error(msg);
    }
    store.recordAiCall();
    const content = data?.choices?.[0]?.message?.content || "";
    return String(content).trim();
  } finally {
    clearTimeout(timer);
  }
}

export async function analyzePaperWithAI(paper, { config, apiKey } = {}) {
  const cached = store.getAiBreakdown(paper.id);
  if (cached?.summary) return cached.summary;

  const reviewSnippet = (paper.reviews || [])
    .slice(0, 3)
    .map((r) => `- ${r.reviewer} (Rating ${r.rating ?? "N/A"}): ${String(r.text || "").slice(0, 220)}`)
    .join("\n");

  const content = await callLLM({
    config,
    apiKey,
    maxTokens: 900,
    messages: [
      {
        role: "system",
        content:
          "你是顶会科研论文精读助手，请基于给定标题、摘要与审稿信息输出简洁可靠的中文 JSON。不要编造未出现的实验数值。"
      },
      {
        role: "user",
        content: [
          `标题：${paper.title}`,
          `会议/来源：${paper.venue} (${paper.date})`,
          `摘要：${paper.abstract}`,
          reviewSnippet ? `评审摘录：\n${reviewSnippet}` : "",
          "",
          '请严格输出 JSON：{"problem":"核心问题（1-2句）","method":"方法亮点（2-3点用分号分隔）","results":"主要结论/指标（若摘要无数字请如实说明）","limitations":"潜在局限或审稿关注点","reproTip":"复现或跟进建议（1句）"}'
        ]
          .filter(Boolean)
          .join("\n")
      }
    ]
  });

  const parsed = extractJsonBlock(content);
  const normalized = parsed
    ? {
        problem: String(parsed.problem || ""),
        method: String(parsed.method || ""),
        results: String(parsed.results || ""),
        limitations: String(parsed.limitations || ""),
        reproTip: String(parsed.reproTip || "")
      }
    : {
        problem: content.slice(0, 500),
        method: "",
        results: "",
        limitations: "",
        reproTip: ""
      };

  store.setAiBreakdown(paper.id, normalized);
  return normalized;
}

export async function explorePapersWithAI(prompt, candidates = [], profile = null, { config, apiKey } = {}) {
  const pool = candidates.slice(0, 40).map((p) => ({
    id: p.id,
    title: p.title,
    venue: p.venue,
    domain: p.domain,
    keywords: (p.keywords || []).slice(0, 4),
    tldr: String(p.tldr || "").slice(0, 120),
    upvotes: p.upvotes || 0
  }));

  const interestSummary = profile?.topics?.length
    ? profile.topics.slice(0, 6).map((t) => t.topic).join(", ")
    : "无";

  const content = await callLLM({
    config,
    apiKey,
    maxTokens: 900,
    messages: [
      {
        role: "system",
        content:
          "你是顶会论文推荐助手。只能从给定候选列表里挑选论文 ID，并给出简短中文推荐理由。严格返回 JSON。"
      },
      {
        role: "user",
        content: [
          `研究需求：${prompt}`,
          `用户兴趣标签：${interestSummary}`,
          `候选论文：${JSON.stringify(pool)}`,
          "",
          '请输出 JSON：{"searchQuery":"英文检索词(2-4词)","summary":"一句话检索思路","picks":[{"id":"候选id","reason":"中文推荐理由(<=40字)"}]}，最多返回 8 篇。'
        ].join("\n")
      }
    ]
  });

  const parsed = extractJsonBlock(content);
  if (!parsed) throw new Error("AI 返回格式无法解析，请重试。");

  const validIds = new Set(candidates.map((c) => c.id));
  const picks = Array.isArray(parsed.picks)
    ? parsed.picks.filter((x) => x && validIds.has(x.id)).slice(0, 8)
    : [];

  return {
    searchQuery: String(parsed.searchQuery || "").trim(),
    summary: String(parsed.summary || "").trim(),
    picks
  };
}

export async function generateCustomChannelRule(prompt, { config, apiKey } = {}) {
  const content = await callLLM({
    config,
    apiKey,
    maxTokens: 450,
    messages: [
      {
        role: "system",
        content: "你是一个论文频道规则生成器。只输出 JSON 对象，不要附加解释。"
      },
      {
        role: "user",
        content: [
          `需求描述：${prompt}`,
          '输出 JSON 字段：{"name":"短频道名(<=10字)","keywords":"英文关键词逗号分隔","venue":"ICLR|NeurIPS|ICML|HF Daily|空字符串","domain":"LLM|Agent|Vision|Multimodal|RL|Systems|空字符串","minUpvotes":0,"minRating":0,"sortBy":"hot|upvotes_desc|recent|rating_desc"}'
        ].join("\n")
      }
    ]
  });

  const parsed = extractJsonBlock(content);
  if (!parsed) throw new Error("无法解析 AI 生成的频道规则。");
  return {
    name: String(parsed.name || "AI 频道").trim().slice(0, 18),
    keywords: String(parsed.keywords || "").trim(),
    venue: String(parsed.venue || "").trim(),
    domain: String(parsed.domain || "").trim(),
    minUpvotes: Math.max(0, Number(parsed.minUpvotes || 0)),
    minRating: Math.max(0, Math.min(10, Number(parsed.minRating || 0))),
    sortBy: ["hot", "upvotes_desc", "recent", "rating_desc"].includes(parsed.sortBy) ? parsed.sortBy : "hot"
  };
}
