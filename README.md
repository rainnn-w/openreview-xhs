# 小论书 · OpenReview XHS

> 把 **OpenReview** 顶会论文与 Peer Review 变成**小红书双列瀑布流**来刷。

像刷小红书一样刷 ICLR / NeurIPS / ICML 的最新论文、审稿人锐评（Reviewers）和作者 Rebuttal 现场。

## 为什么做这个？

OpenReview API 公开可读，且天然和小红书的社区形态高度契合：

| 小红书 | OpenReview XHS |
| --- | --- |
| 双列瀑布流卡片 | 顶会论文卡片（AI/方法摘要封面 + 会议徽章 + 均分） |
| 笔记正文 & 轮播图 | 论文 Abstract、TL;DR、核心贡献与图表信息卡 |
| 点赞 / 收藏 | 均分 Rating、本地赞同 / 收藏夹（`localStorage`） |
| 评论区吵架现场 | 真实风格 **Reviewer 打分 & Author Rebuttal** 串 |
| 频道筛选 | 按会议（ICLR / NeurIPS / ICML）、分数段（8+ 神作 / 高争议 / 撤稿）筛选 |

## 特性

- **双列/多列瀑布流**（PC 最多 5 列，平板 3 列，移动端 2 列）
- **实时 OpenReview API v2 接入**（支持在线拉取会议论文，网络/CORS 受限时自动优雅降级到内置精选论文库）
- **笔记详情弹窗**：左侧论文信息可视化轮播卡片，右侧正文 + 审稿意见评论区
- **搜索 / 频道 / 排序 / 暗黑模式 / 本地收藏与点赞**
- **纯前端零构建**：可直接部署到 **GitHub Pages**

## 本地运行

```bash
git clone https://github.com/<your-username>/openreview-xhs.git
cd openreview-xhs
python3 -m http.server 8080
```

打开 `http://localhost:8080` 即可体验。
