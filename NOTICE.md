# 使用与隐私声明（NOTICE）

欢迎使用 **小论书 · OpenReview XHS**。在使用前请了解以下说明：

## 1. 数据来源与版权归属

- **真实论文快照与实时检索**：来自 HuggingFace Daily Papers / Papers Search API 与 arXiv 公开元数据；论文标题、摘要、缩略图、PDF 与开源仓库链接归原作者及相应平台所有。
- **审稿剧场精选（12 篇）**：`js/data/samples.js` 中标有 `审稿剧场精选`（`source = "curated-review"`）的条目仅用于演示 Peer Review 打分分布、分歧指标与 Author Rebuttal 讨论交互，跳转链接指向 OpenReview 搜索页。
- **OpenReview API v2**：默认不绕过任何访问验证；若匿名接口返回 `403 ChallengeRequiredError`，请改用 HF Papers 实时源或通过个人授权代理/Token 访问。

## 2. 本地存储与隐私默认值

- 点赞、收藏、关注作者、订阅 `#标签`、自定义频道、本地笔记与 AI 精读缓存均保存在当前浏览器 `localStorage` 中，不同浏览器或域名之间不共享。
- **浏览行为记录**（IndexedDB `xpaper-activity`）与**本地个性化排序**默认**关闭**，可随时在「设置 → 隐私与数据」和「设置 → 启动与推荐」中开启或关闭。
- 可随时在「设置 → 隐私与数据」导出本地数据或一键清除全部记录。

## 3. AI 密钥安全

- 在前端「设置 → AI 与接口」填写的 API Key **仅保存在当前标签页内存中**，刷新页面即清除，**不会**写入 `localStorage`。
- 使用本地 Node 服务（`npm start`）时，环境变量 `DEEPSEEK_API_KEY` 只会发送到 `https://api.deepseek.com/v1/chat/completions`，不会发送给自定义第三方地址。
- 请勿将本地服务暴露到公网，也不要在不信任的站点填写密钥。

## 4. 开源许可

本项目原创代码遵循 MIT 许可；第三方论文数据、配图、引用与外部服务各自遵循其原始许可条款。
