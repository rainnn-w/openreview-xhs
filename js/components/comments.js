import { escapeHtml } from "../metrics.js";

function formatRelativeDate(iso = "") {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleDateString("zh-CN", { month: "short", day: "numeric" });
  } catch {
    return String(iso).slice(0, 10);
  }
}

export function renderCommentsSection(
  containerEl,
  paper,
  { userNotes = [], onAddNote, onDeleteNote } = {}
) {
  if (!containerEl) return;

  const reviews = Array.isArray(paper?.reviews) ? paper.reviews : [];
  const totalCount = reviews.length + userNotes.length;

  const userNotesHtml = userNotes.length
    ? `
      <div class="local-notes-group">
        <div class="comments-subhead">我的本地笔记（仅保存在当前浏览器）</div>
        ${userNotes
          .map(
            (n) => `
          <div class="comment-item local-note-item" data-note-id="${escapeHtml(n.id)}">
            <div class="comment-top">
              <span class="comment-author">我</span>
              <span class="comment-role local">本地笔记</span>
              <span class="comment-date">${escapeHtml(formatRelativeDate(n.createdAt))}</span>
              ${n.rating != null ? `<span class="comment-score">个人打分 ${escapeHtml(String(n.rating))}/10</span>` : ""}
              <button class="note-del-btn" type="button" data-note-id="${escapeHtml(n.id)}" title="删除笔记">删除</button>
            </div>
            <div class="comment-body">${escapeHtml(n.text)}</div>
          </div>
        `
          )
          .join("")}
      </div>
    `
    : "";

  const reviewsHtml = reviews.length
    ? reviews
        .map(
          (rv) => `
        <div class="comment-item">
          <div class="comment-top">
            <span class="comment-author">${escapeHtml(rv.reviewer)}</span>
            <span class="comment-role ${String(rv.role || "").toLowerCase() === "rebuttal" ? "rebuttal" : ""}">${escapeHtml(rv.role || "Reviewer")}</span>
            ${
              rv.rating != null
                ? `<span class="comment-score">Rating ${escapeHtml(String(rv.rating))}${rv.confidence != null ? ` / Conf ${escapeHtml(String(rv.confidence))}` : ""}</span>`
                : ""
            }
          </div>
          <div class="comment-body">${escapeHtml(rv.text)}</div>
          ${
            rv.reply
              ? `<div class="comment-reply"><strong>作者 Rebuttal：</strong>${escapeHtml(rv.reply)}</div>`
              : ""
          }
        </div>
      `
        )
        .join("")
    : `<div class="comment-empty">${
        paper?.source === "curated-review"
          ? "暂无评审讨论。"
          : "该论文为真实 HF/arXiv 论文快照，暂未拉取到公开 OpenReview 评审串。你可以点击右上角检索原帖，或在下方记录自己的读后感与打分。"
      }</div>`;

  containerEl.innerHTML = `
    <div class="comments-head">
      <span>共 ${totalCount} 条评审 / 笔记</span>
      ${paper?.numComments > 0 && !reviews.length ? `<span class="comments-hint">HF 讨论区 ${paper.numComments} 条</span>` : ""}
    </div>

    <form class="note-composer" id="noteComposerForm">
      <div class="composer-row">
        <label class="composer-rating-label">
          <span>打分</span>
          <select id="noteRatingInput" aria-label="个人打分">
            <option value="">不打分</option>
            ${[10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map((s) => `<option value="${s}">${s} 分</option>`).join("")}
          </select>
        </label>
        <input
          id="noteTextInput"
          type="text"
          maxlength="800"
          placeholder="写下你的锐评、复现思路或待验证疑问..."
          autocomplete="off"
        />
        <button type="submit" class="composer-submit-btn">发布</button>
      </div>
    </form>

    ${userNotesHtml}
    <div class="comments-list">${reviewsHtml}</div>
  `;

  const form = containerEl.querySelector("#noteComposerForm");
  form?.addEventListener("submit", (e) => {
    e.preventDefault();
    const textInput = form.querySelector("#noteTextInput");
    const ratingInput = form.querySelector("#noteRatingInput");
    const text = String(textInput?.value || "").trim();
    if (!text) return;
    const rating = ratingInput?.value ? Number(ratingInput.value) : null;
    onAddNote?.(paper, { rating, text });
    textInput.value = "";
    if (ratingInput) ratingInput.value = "";
  });

  containerEl.querySelectorAll(".note-del-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const noteId = btn.dataset.noteId;
      if (noteId) onDeleteNote?.(paper, noteId);
    });
  });
}
