# 小论书 · OpenReview XHS v2

> 把顶会论文、每日热门 **arXiv / HuggingFace Daily Papers** 与 **Peer Review** 变成**小红书多列瀑布流**来刷。

零依赖纯原生 ES Modules + Node 22+ 本地服务，既可一键部署到 **GitHub Pages**，也可本机运行 `npm start` 获得 API 缓存代理与安全 AI 代理。

## 小红书 ↔ 小论书

| 小红书 | 小论书 · OpenReview XHS |
| --- | --- |
| 双列/多列瀑布流卡片 | 顶会 & HF Daily 真实论文卡片（缩略图 + 会议/状态徽章 + Upvotes / GitHub ★ / 均分） |
| 笔记图文轮播 | 可缩放论文缩略图 + SVG 评分分布/社区热度图 + Abstract 速读卡 |
| 评论区与点赞收藏 | 同行评审 + Author Rebuttal 讨论串 + **本地笔记/个人打分发布器** |
| 关注流 & `#话题` | 关注作者主页抽屉、`#标签` 精确检索与订阅 |
| 频道与个性化推荐 | 15+ 预设频道、**自定义频道/热榜（可导出 `.mjs`）**、兴趣画像（可删/可恢复/可导出推荐脚本） |
| 快捷操作 | `/` 搜索、`←/→` 切图、`↑/↓` 切换上下篇、`Esc` 关闭、`R` 随机一篇、`D` 深浅主题 |

## 核心功能（v2 完整版）

- **真实论文数据管道**：
  - [scripts/sync-papers.mjs](scripts/sync-papers.mjs) 从 HuggingFace Daily Papers 与 Papers Search（ICLR / NeurIPS / ICML / Agent LLM）同步并去重生成 [data/papers.json](data/papers.json)（内置 60 篇真实论文，含 arXiv PDF、缩略图、GitHub 仓库与 Stars）。
  - [.github/workflows/sync-papers.yml](.github/workflows/sync-papers.yml) 每日定时自动更新快照。
  - 前端「换一批」支持实时拉取新批次，并用分隔线区分新旧内容；空结果时支持一键去 HuggingFace 实时检索。
  - 保留 12 篇明确标注为「审稿剧场精选」的 Peer Review / Rebuttal 演示样例，以及完整的 **OpenReview API v2** 客户端（支持解析 `details=directReplies` 官方评审与 Rebuttal，并在匿名接口返回 `403 ChallengeRequiredError` 时给出清晰提示与优雅回退）。
- **AI 探索 & 论文精读（BYOK）**：
  - 兼容 DeepSeek / OpenAI Chat Completions 接口，带每日调用预算上限。
  - API Key **仅保存在当前标签页内存**中，不写入 `localStorage`。
  - 未填写密钥时，「AI 探索」自动回退到本地中英关键词 + HuggingFace 实时检索。
- **兴趣画像与隐私控制**：
  - 首次访问弹出 [使用与隐私声明](NOTICE.md)；行为记录（IndexedDB `xpaper-activity`）与个性化排序默认关闭。
  - 支持查看兴趣主题权重与证据来源、移除/恢复主题，以及导出脱敏独立推荐脚本 `openreview-recommend.mjs`。
- **自定义频道 / 热榜 & 分享引用**：
  - 点击频道栏「＋」创建自定义筛选/排序频道（支持手动或 AI 生成规则），可一键导出 `.mjs` 脚本。
  - 详情页支持一键复制：链接、纯文本引用、BibTeX、Markdown 笔记、AI 精读提示词。
- **响应式与引导**：
  - PC 最多 5 列瀑布流、平板 3 列、移动端 2 列 + 底部导航栏。
  - 首次进入隐私确认后提供 5 步互动新手引导，可在设置中随时重看。

## 本地运行

零第三方依赖，需要 **Node.js 22+**：

```bash
git clone https://github.com/rainnn-w/openreview-xhs.git
cd openreview-xhs
npm start
```

打开 `http://127.0.0.1:5178` 即可使用。如需启用服务端 AI 代理或 OpenReview Token 代理，可在启动前设置环境变量：

```bash
DEEPSEEK_API_KEY=sk-xxx npm start
# 可选：OPENREVIEW_TOKEN=xxx
```

> 也可以不启 Node 服务，直接 `python3 -m http.server 8080` 或部署到 GitHub Pages（项目全部使用相对路径，兼容子路径发布）。

## 常用命令

| 命令 | 说明 |
| --- | --- |
| `npm start` | 启动本地服务（`127.0.0.1:5178`），提供 `/api/health`、`/api/hf/*` 缓存代理、`/api/openreview` 与 `/api/ai/chat` 代理 |
| `npm run sync` | 从 HuggingFace Papers API 重新同步并生成 `data/papers.json` |
| `npm test` | 运行 `node:test` 单元与集成测试（覆盖指标、推荐引擎、数据解析、快照 Schema 与本地服务安全检查） |
| `npm run check` | 对全部 `.js` / `.mjs` 执行 `node --check` 语法检查 |

## 目录结构

```text
openreview-xhs/
├── index.html                    # 主页面与全部弹窗/抽屉骨架
├── server.mjs                    # 零依赖 Node 本地服务与代理
├── package.json                  # scripts 与 Node >= 22 配置
├── NOTICE.md                     # 使用与隐私声明
├── data/papers.json              # 真实论文快照（60 篇）
├── scripts/sync-papers.mjs       # 快照同步脚本
├── css/
│   ├── tokens.css                # 浅色/深色设计令牌
│   ├── layout.css                # 顶栏、侧栏、批次分隔、移动端底栏
│   ├── cards.css                 # 真实缩略图与海报兜底瀑布流卡片
│   ├── modal.css                 # 详情弹窗、轮播缩放、图表、AI 栏、评论框
│   └── panels.css                # 作者/AI 抽屉、设置、自定义频道、新手引导
├── js/
│   ├── app.js                    # 主控制器与快捷键/埋点串联
│   ├── store.js                  # localStorage + 内存密钥状态存储
│   ├── metrics.js                # 评分、热度、BibTeX/MD/Prompt、URL 安全清洗
│   ├── api/                      # hf-papers / openreview / provider
│   ├── ai/client.js              # BYOK LLM 客户端与预算守卫
│   ├── recommend/engine.js       # 兴趣画像引擎与 .mjs 导出
│   ├── storage/activity-db.js    # IndexedDB 可选行为追踪
│   ├── data/samples.js           # 12 篇审稿剧场精选样例
│   └── components/               # card / modal / comments / visuals / drawers / settings / onboarding
├── tests/                        # node:test 测试套件
└── .github/workflows/
    ├── pages.yml                 # GitHub Pages 自动部署
    └── sync-papers.yml           # 每日定时同步论文快照
```
