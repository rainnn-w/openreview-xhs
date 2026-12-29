import { decisionClass, escapeHtml, formatCompactCount, formatScore, getScoreDistribution } from "../metrics.js";

export function renderCoverPosterHtml(paper) {
  const [c1, c2] = paper.palette || ["#ff416c", "#ff4b2b"];
  const dist = getScoreDistribution(paper);
  const badgeText = paper.decision || (paper.source === "curated-review" ? "审稿剧场" : "Preprint");
  const bottomMetric =
    dist.avg != null
      ? `★ ${formatScore(dist.avg)}${dist.spread >= 3 ? " · 🔥 争议" : ""}`
      : paper.upvotes > 0
        ? `▲ ${formatCompactCount(paper.upvotes)} upvotes`
        : "◎ 最新预印本";

  return `
    <div class="card-cover" style="min-height:${paper.coverHeight || 235}px;background:linear-gradient(145deg, ${escapeHtml(c1)}, ${escapeHtml(c2)});">
      <div class="cover-top">
        <span class="venue-badge">${escapeHtml(paper.venue)}</span>
        <span class="decision-badge ${decisionClass(badgeText)}">${escapeHtml(badgeText)}</span>
      </div>
      <div class="cover-body">
        <div class="cover-hook">${escapeHtml(paper.hook || paper.title)}</div>
        <div class="cover-tldr">${escapeHtml(paper.tldr || "")}</div>
      </div>
      <div class="cover-bottom">
        <span class="score-pill">${escapeHtml(bottomMetric)}</span>
        <span class="cover-domain">#${escapeHtml(paper.domain || "LLM")}</span>
      </div>
    </div>
  `;
}

export function renderScoreChartSvg(paper) {
  const dist = getScoreDistribution(paper);
  const W = 420;

  if (dist.count > 0) {
    const rowH = 34;
    const padTop = 36;
    const padLeft = 46;
    const padRight = 64;
    const barW = W - padLeft - padRight;
    const H = padTop + dist.bars.length * rowH + 34;
    const avgX = padLeft + (dist.avg / 10) * barW;

    const barsSvg = dist.bars
      .map((b, i) => {
        const y = padTop + i * rowH;
        const w = Math.max(4, (Math.min(10, Math.max(0, b.score)) / 10) * barW);
        const fill = b.score >= 8 ? "#22c55e" : b.score >= 6 ? "#f59e0b" : "#ef4444";
        const confText = b.confidence != null ? ` · C${b.confidence}` : "";
        return `
          <g>
            <text x="10" y="${y + 17}" fill="rgba(255,255,255,0.9)" font-size="12" font-weight="700">${escapeHtml(b.label)}</text>
            <rect x="${padLeft}" y="${y + 5}" width="${barW}" height="16" rx="8" fill="rgba(255,255,255,0.16)" />
            <rect x="${padLeft}" y="${y + 5}" width="${w.toFixed(1)}" height="16" rx="8" fill="${fill}" />
            <text x="${W - 10}" y="${y + 17}" text-anchor="end" fill="#fff" font-size="11" font-family="ui-monospace, monospace" font-weight="700">${escapeHtml(String(b.score))}${escapeHtml(confText)}</text>
          </g>
        `;
      })
      .join("");

    return `
      <svg class="score-chart-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="评审打分分布图">
        <text x="10" y="20" fill="rgba(255,255,255,0.85)" font-size="12" font-weight="700">各 Reviewer 评分分布（满分 10）</text>
        ${barsSvg}
        <line x1="${avgX.toFixed(1)}" y1="${padTop - 4}" x2="${avgX.toFixed(1)}" y2="${H - 28}" stroke="#ffffff" stroke-dasharray="4 3" stroke-width="1.5" opacity="0.85" />
        <text x="${avgX.toFixed(1)}" y="${H - 10}" text-anchor="middle" fill="rgba(255,255,255,0.95)" font-size="11" font-weight="700">均分 ${formatScore(dist.avg)} · 分差 ${dist.spread} · σ=${dist.std.toFixed(2)}</text>
      </svg>
    `;
  }

  // Community metrics bar chart for real HF / arXiv papers without OpenReview ratings
  const metrics = [
    { label: "Upvotes", value: Number(paper.upvotes || 0), max: Math.max(50, Number(paper.upvotes || 0) * 1.2), color: "#ff6b6b" },
    { label: "GitHub ★", value: Number(paper.githubStars || 0), max: Math.max(50, Number(paper.githubStars || 0) * 1.2), color: "#facc15" },
    { label: "讨论数", value: Number(paper.numComments || 0), max: Math.max(10, Number(paper.numComments || 0) * 1.2), color: "#38bdf8" }
  ];
  const padLeft = 78;
  const padRight = 56;
  const barW = W - padLeft - padRight;
  const rows = metrics
    .map((m, i) => {
      const y = 42 + i * 42;
      const ratio = Math.min(1, m.value / m.max);
      const w = m.value > 0 ? Math.max(8, ratio * barW) : 4;
      return `
        <g>
          <text x="10" y="${y + 16}" fill="rgba(255,255,255,0.9)" font-size="12" font-weight="700">${escapeHtml(m.label)}</text>
          <rect x="${padLeft}" y="${y + 4}" width="${barW}" height="16" rx="8" fill="rgba(255,255,255,0.16)" />
          <rect x="${padLeft}" y="${y + 4}" width="${w.toFixed(1)}" height="16" rx="8" fill="${m.color}" />
          <text x="${W - 10}" y="${y + 16}" text-anchor="end" fill="#fff" font-size="12" font-family="ui-monospace, monospace" font-weight="700">${escapeHtml(formatCompactCount(m.value))}</text>
        </g>
      `;
    })
    .join("");

  return `
    <svg class="score-chart-svg" viewBox="0 0 ${W} 182" role="img" aria-label="社区热度指标图">
      <text x="10" y="22" fill="rgba(255,255,255,0.88)" font-size="12" font-weight="700">社区热度与开源活跃度（HuggingFace / GitHub）</text>
      ${rows}
      <text x="${W / 2}" y="170" text-anchor="middle" fill="rgba(255,255,255,0.75)" font-size="11">如需查看同行评审打分，可点击右上角跳转 OpenReview 检索</text>
    </svg>
  `;
}
