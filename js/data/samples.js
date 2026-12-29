// 审稿剧场精选示例：演示真实风格的 Reviewer 打分分布与 Author Rebuttal 讨论串
// 说明：以下 12 条为演示评审交互的精选样例（source = "curated-review"），真实论文数据来自 data/papers.json 与 HuggingFace Papers API。
export const SAMPLE_PAPERS = [
  {
    "id": "or-iclr26-001",
    "venue": "ICLR 2026",
    "decision": "Oral",
    "domain": "LLM",
    "title": "Sparse Reasoning Tokens: Cutting Chain-of-Thought Cost by 64% Without Accuracy Drop",
    "hook": "推理 token 砍掉 64%，精度居然不掉？",
    "tldr": "提出动态稀疏推理门控机制，让模型只在关键分支展开长思维链，数学和代码基准几乎无损提速 2.7 倍。",
    "abstract": "Test-time compute scaling has unlocked strong reasoning abilities, yet existing models spend excessive tokens on trivial intermediate steps. We introduce Sparse Reasoning Tokens (SRT), a lightweight routing layer trained via group-relative policy optimization that dynamically switches between fast direct emission and deep deliberation. Across MATH-500, AIME24, and LiveCodeBench, SRT achieves a 64% reduction in median output length with <0.3% average accuracy change.",
    "authors": [
      "Lin Wei",
      "Marcus Chen",
      "Yuki Tanaka",
      "Elena Rostova"
    ],
    "keywords": [
      "LLM",
      "Reasoning",
      "Efficiency",
      "Test-Time Compute"
    ],
    "date": "2026-10-02",
    "ratings": [
      8,
      8,
      8,
      6
    ],
    "confidences": [
      4,
      4,
      3,
      4
    ],
    "palette": [
      "#ff416c",
      "#ff4b2b"
    ],
    "coverHeight": 245,
    "url": "https://openreview.net/search?term=Sparse%20Reasoning%20Tokens%3A%20Cutting%20Chain-of-Thought%20Cost%20by%2064%25%20Without%20Ac",
    "pdfUrl": "https://openreview.net/search?term=Sparse%20Reasoning%20Tokens%3A%20Cutting%20Chain-of-Thought%20Cost%20by%2064%25%20Without%20Ac",
    "reviews": [
      {
        "reviewer": "Reviewer 7Kp2",
        "role": "Reviewer",
        "rating": 8,
        "confidence": 4,
        "text": "实验非常扎实，AIME24 和 LiveCodeBench 的 token-accuracy Pareto 曲线很有说服力。建议补充多模型家族（如 Llama/Qwen）之间的迁移消融。",
        "reply": "感谢肯定！我们在 Rebuttal 中补充了 Qwen3-8B 与 Llama-3.1-8B 的跨架构结果，均稳定节省 58%~66% token。"
      },
      {
        "reviewer": "Reviewer 2Vm9",
        "role": "Reviewer",
        "rating": 6,
        "confidence": 4,
        "text": "想法很实用，不过路由器本身是否会在超长上下文（>32k）下出现误判？希望作者讨论最坏情况延迟。",
        "reply": "我们在 Appendix D 加入了 32k 上下文压力测试与 worst-case tail latency（p99）对比表。"
      }
    ],
    "source": "curated-review",
    "sourceLabel": "审稿剧场精选",
    "organization": "ICLR 2026",
    "upvotes": 252,
    "githubRepo": "",
    "githubStars": 0,
    "projectPage": "",
    "thumbnail": "",
    "mediaUrls": [],
    "numComments": 2,
    "openreviewSearchUrl": "https://openreview.net/search?term=Sparse%20Reasoning%20Tokens%3A%20Cutting%20Chain-of-Thought%20Cost%20by%2064%25%20Without%20Ac"
  },
  {
    "id": "or-iclr26-002",
    "venue": "ICLR 2026",
    "decision": "Poster",
    "domain": "Agent",
    "title": "Memory Gardens: Long-Horizon Hierarchical Episodic Memory for Autonomous Coding Agents",
    "hook": "Coding Agent 干三天不失忆？分层花园记忆来了",
    "tldr": "把仓库级调试经验压缩成可修剪的树状情景记忆，SWE-bench Verified 连续多轮修复成功率提升 11.4%。",
    "abstract": "Autonomous software engineering agents struggle across multi-session repository tasks because raw transcript buffers either overflow or bury critical constraints. Memory Gardens organizes past edits, failing tests, and architectural invariants into a self-pruning hierarchy updated after every pull request cycle. On multi-day repository benchmarks, it reduces redundant test reruns by 41% and improves patch acceptance rate by 11.4%.",
    "authors": [
      "Sora Takahashi",
      "Priya Nair",
      "David Kim"
    ],
    "keywords": [
      "Agent",
      "Memory",
      "Coding",
      "SWE-bench"
    ],
    "date": "2026-10-05",
    "ratings": [
      8,
      6,
      6,
      5
    ],
    "confidences": [
      4,
      3,
      4,
      3
    ],
    "palette": [
      "#667eea",
      "#764ba2"
    ],
    "coverHeight": 280,
    "url": "https://openreview.net/search?term=Memory%20Gardens%3A%20Long-Horizon%20Hierarchical%20Episodic%20Memory%20for%20Autonomous",
    "pdfUrl": "https://openreview.net/search?term=Memory%20Gardens%3A%20Long-Horizon%20Hierarchical%20Episodic%20Memory%20for%20Autonomous",
    "reviews": [
      {
        "reviewer": "Reviewer xQ91",
        "role": "Reviewer",
        "rating": 8,
        "confidence": 4,
        "text": "解决的是真实工程痛点！树状记忆修剪策略简洁且可解释，特别喜欢你们对过时记忆污染（stale memory）的分析。",
        "reply": "谢谢！我们也开源了记忆可视化工具方便复现。"
      },
      {
        "reviewer": "Reviewer 9Ln4",
        "role": "Reviewer",
        "rating": 5,
        "confidence": 3,
        "text": "和现有的 RAG + 摘要基线对比还不够强，如果把更新频率控制在同样成本下，增益会缩小吗？",
        "reply": "已在修订版加入 equal-token-budget 对比，增益仍保持在 +6.8%。"
      }
    ],
    "source": "curated-review",
    "sourceLabel": "审稿剧场精选",
    "organization": "ICLR 2026",
    "upvotes": 219,
    "githubRepo": "",
    "githubStars": 0,
    "projectPage": "",
    "thumbnail": "",
    "mediaUrls": [],
    "numComments": 2,
    "openreviewSearchUrl": "https://openreview.net/search?term=Memory%20Gardens%3A%20Long-Horizon%20Hierarchical%20Episodic%20Memory%20for%20Autonomous"
  },
  {
    "id": "or-neurips25-003",
    "venue": "NeurIPS 2025",
    "decision": "Spotlight",
    "domain": "Vision",
    "title": "One-Step Rectified Flow for 4K Real-Time Image Editing on Consumer GPUs",
    "hook": "4K 修图只要一步？消费级显卡秒出！",
    "tldr": "通过局部速度场一致性蒸馏，让高分辨率编辑模型在单步推理下保留细腻纹理与文字保真度。",
    "abstract": "Multi-step diffusion editors achieve impressive visual fidelity but remain too slow for interactive 4K workflows. We present Local-Velocity Rectified Flow (LV-RF), which preserves spatial frequency alignment during one-step distillation. On a single RTX 4090, LV-RF edits 4K images in 0.42 seconds with superior OCR retention and fewer hallucinated artifacts compared to 20-step baselines.",
    "authors": [
      "Claire Dubois",
      "Hao Zhang",
      "Mina Park"
    ],
    "keywords": [
      "Vision",
      "Diffusion",
      "Rectified Flow",
      "Editing"
    ],
    "date": "2025-09-18",
    "ratings": [
      8,
      7,
      7,
      6
    ],
    "confidences": [
      4,
      4,
      3,
      4
    ],
    "palette": [
      "#00b09b",
      "#96c93d"
    ],
    "coverHeight": 225,
    "url": "https://openreview.net/search?term=One-Step%20Rectified%20Flow%20for%204K%20Real-Time%20Image%20Editing%20on%20Consumer%20GPUs",
    "pdfUrl": "https://openreview.net/search?term=One-Step%20Rectified%20Flow%20for%204K%20Real-Time%20Image%20Editing%20on%20Consumer%20GPUs",
    "reviews": [
      {
        "reviewer": "Reviewer 4Rt8",
        "role": "Reviewer",
        "rating": 8,
        "confidence": 4,
        "text": "文字保真度和边缘细节惊艳！4K 0.42s 这个数字非常能打，视觉对比图做得也很干净。"
      },
      {
        "reviewer": "Reviewer 1Bc3",
        "role": "Reviewer",
        "rating": 6,
        "confidence": 4,
        "text": "局部编辑很强，但在大范围风格迁移下仍略逊于 20 步 teacher，建议诚实说明边界。",
        "reply": "同意，已在 Limitations 中明确标注并给出混步（2-step）折中方案。"
      }
    ],
    "source": "curated-review",
    "sourceLabel": "审稿剧场精选",
    "organization": "NeurIPS 2025",
    "upvotes": 234,
    "githubRepo": "",
    "githubStars": 0,
    "projectPage": "",
    "thumbnail": "",
    "mediaUrls": [],
    "numComments": 2,
    "openreviewSearchUrl": "https://openreview.net/search?term=One-Step%20Rectified%20Flow%20for%204K%20Real-Time%20Image%20Editing%20on%20Consumer%20GPUs"
  },
  {
    "id": "or-iclr26-004",
    "venue": "ICLR 2026",
    "decision": "Reject",
    "domain": "LLM",
    "title": "Do LLMs Secretly Need Attention After Layer 12? Evidence from Aggressive Layer Sharing",
    "hook": "审稿区炸了：第 12 层之后的 Attention 真的能砍？",
    "tldr": "声称 7B 模型后半段注意力几乎冗余，结果三位审稿人围绕基准选择与困惑度暴涨展开激烈交锋。",
    "abstract": "We empirically investigate whether late-layer self-attention contributes meaningful computation in modern decoder-only LLMs. By replacing post-layer-12 attention blocks with shared lightweight linear mixers and fine-tuning briefly, we recover 94% of MMLU performance with 28% less KV-cache memory. Our findings challenge prevailing assumptions about uniform attention depth scaling.",
    "authors": [
      "Anonymous Authors"
    ],
    "keywords": [
      "LLM",
      "Attention",
      "KV Cache",
      "Controversial"
    ],
    "date": "2026-10-01",
    "ratings": [
      8,
      6,
      3,
      3
    ],
    "confidences": [
      3,
      3,
      5,
      4
    ],
    "palette": [
      "#f7971e",
      "#ffd200"
    ],
    "coverHeight": 265,
    "url": "https://openreview.net/search?term=Do%20LLMs%20Secretly%20Need%20Attention%20After%20Layer%2012%3F%20Evidence%20from%20Aggressive",
    "pdfUrl": "https://openreview.net/search?term=Do%20LLMs%20Secretly%20Need%20Attention%20After%20Layer%2012%3F%20Evidence%20from%20Aggressive",
    "reviews": [
      {
        "reviewer": "Reviewer 8Zk1",
        "role": "Reviewer",
        "rating": 8,
        "confidence": 3,
        "text": "结论非常大胆反直觉！即使不完美，也值得拿到顶会上引发大家重新审视 KV Cache 的设计。",
        "reply": "非常感谢鼓励！我们希望这个观察能启发更多非对称层结构设计。"
      },
      {
        "reviewer": "Reviewer 3Mp6",
        "role": "Reviewer",
        "rating": 3,
        "confidence": 5,
        "text": "只看 MMLU 严重误导！我们在复现类似做法时发现 Needle-in-a-Haystack 和长文档摘要直接崩盘，作者没有测试任何检索密集任务。",
        "reply": "承认初稿遗漏了长上下文检索任务。我们在 Rebuttal 中补了 RULER，确实在 16k 以上掉点明显（-18.3%），已修正主张范围。"
      }
    ],
    "source": "curated-review",
    "sourceLabel": "审稿剧场精选",
    "organization": "ICLR 2026",
    "upvotes": 183,
    "githubRepo": "",
    "githubStars": 0,
    "projectPage": "",
    "thumbnail": "",
    "mediaUrls": [],
    "numComments": 2,
    "openreviewSearchUrl": "https://openreview.net/search?term=Do%20LLMs%20Secretly%20Need%20Attention%20After%20Layer%2012%3F%20Evidence%20from%20Aggressive"
  },
  {
    "id": "or-icml25-005",
    "venue": "ICML 2025",
    "decision": "Oral",
    "domain": "RL",
    "title": "Verifier-Free Self-Play Improves Tool-Use Planning Across Unseen APIs",
    "hook": "不用外部奖励模型，自博弈也能学会调陌生 API！",
    "tldr": "通过双角色「任务生成者-执行者」循环和执行反馈自一致性，在零标注 API 环境中显著提升成功率。",
    "abstract": "Training tool-use agents usually demands expensive human demonstrations or brittle hand-crafted verifiers. We propose Verifier-Free Self-Play (VFSP), pairing a curriculum proposer that crafts executable multi-API goals with a solver regularized by cross-trajectory agreement. On unseen enterprise tool suites, VFSP improves pass@1 by 14.2% over supervised fine-tuning.",
    "authors": [
      "Noah Lindholm",
      "Jieun Seo",
      "Rohan Gupta"
    ],
    "keywords": [
      "RL",
      "Self-Play",
      "Tool Use",
      "Agent"
    ],
    "date": "2025-05-21",
    "ratings": [
      9,
      8,
      8,
      7
    ],
    "confidences": [
      4,
      5,
      4,
      3
    ],
    "palette": [
      "#11998e",
      "#38ef7d"
    ],
    "coverHeight": 240,
    "url": "https://openreview.net/search?term=Verifier-Free%20Self-Play%20Improves%20Tool-Use%20Planning%20Across%20Unseen%20APIs",
    "pdfUrl": "https://openreview.net/search?term=Verifier-Free%20Self-Play%20Improves%20Tool-Use%20Planning%20Across%20Unseen%20APIs",
    "reviews": [
      {
        "reviewer": "Reviewer 5Wq2",
        "role": "Reviewer",
        "rating": 9,
        "confidence": 4,
        "text": "今年看到最优雅的 RL + Agent 工作之一！没有依赖黑盒 LLM-as-a-Judge 就能稳定收敛，理论直觉和工程细节都在线。"
      },
      {
        "reviewer": "Reviewer 6Jy0",
        "role": "Reviewer",
        "rating": 8,
        "confidence": 5,
        "text": "建议再解释一下课程塌缩（curriculum collapse）是如何避免的，整体非常接近 Oral 水准。"
      }
    ],
    "source": "curated-review",
    "sourceLabel": "审稿剧场精选",
    "organization": "ICML 2025",
    "upvotes": 252,
    "githubRepo": "",
    "githubStars": 0,
    "projectPage": "",
    "thumbnail": "",
    "mediaUrls": [],
    "numComments": 2,
    "openreviewSearchUrl": "https://openreview.net/search?term=Verifier-Free%20Self-Play%20Improves%20Tool-Use%20Planning%20Across%20Unseen%20APIs"
  },
  {
    "id": "or-neurips25-006",
    "venue": "NeurIPS 2025",
    "decision": "Poster",
    "domain": "LLM",
    "title": "Why Your Eval Score Jumped 4%: Hidden Contamination in Synthetic Reasoning Sets",
    "hook": "涨点 4%？先别急着发喜报，可能是数据泄漏",
    "tldr": "提出语义子图检测方法，扫描 12 个热门开源合成推理集后发现高达 9%~17% 的隐性模板重合。",
    "abstract": "Benchmark contamination increasingly hides behind paraphrased synthetic traces rather than exact n-gram overlap. We design GraphPrint, a structural trace detector capturing intermediate derivation skeletons, and audit 12 widely used public reasoning datasets. Our audit uncovers 9% to 17% latent template overlap with standard evaluation suites, inflating reported scores by up to 4.1 points.",
    "authors": [
      "Amira Hassan",
      "Kevin Wu",
      "Beatriz Silva"
    ],
    "keywords": [
      "LLM",
      "Evaluation",
      "Contamination",
      "Benchmark"
    ],
    "date": "2025-09-24",
    "ratings": [
      8,
      8,
      6,
      7
    ],
    "confidences": [
      5,
      4,
      3,
      4
    ],
    "palette": [
      "#ee0979",
      "#ff6a00"
    ],
    "coverHeight": 260,
    "url": "https://openreview.net/search?term=Why%20Your%20Eval%20Score%20Jumped%204%25%3A%20Hidden%20Contamination%20in%20Synthetic%20Reasoni",
    "pdfUrl": "https://openreview.net/search?term=Why%20Your%20Eval%20Score%20Jumped%204%25%3A%20Hidden%20Contamination%20in%20Synthetic%20Reasoni",
    "reviews": [
      {
        "reviewer": "Reviewer 0Dv5",
        "role": "Reviewer",
        "rating": 8,
        "confidence": 5,
        "text": "社区急需的排雷工作！GraphPrint 比传统 n-gram / MinHash 敏感得多，强烈推荐附带可复现的审计脚本。"
      }
    ],
    "source": "curated-review",
    "sourceLabel": "审稿剧场精选",
    "organization": "NeurIPS 2025",
    "upvotes": 213,
    "githubRepo": "",
    "githubStars": 0,
    "projectPage": "",
    "thumbnail": "",
    "mediaUrls": [],
    "numComments": 1,
    "openreviewSearchUrl": "https://openreview.net/search?term=Why%20Your%20Eval%20Score%20Jumped%204%25%3A%20Hidden%20Contamination%20in%20Synthetic%20Reasoni"
  },
  {
    "id": "or-iclr26-007",
    "venue": "ICLR 2026",
    "decision": "Spotlight",
    "domain": "Vision",
    "title": "Scroll-Native Document Parsing: Turning Scientific PDFs into Structured Knowledge Graphs",
    "hook": "PDF 论文解析神器：公式表格图表一键变图谱",
    "tldr": "将版面分析、公式 OCR 与跨页引用链接联合建模，在长篇顶会论文解析准确率上刷新 SOTA。",
    "abstract": "Academic PDFs interleave multi-column prose, dense equations, vector plots, and cross-page footnotes that routinely break OCR pipelines. We present DocGraph-V2, an end-to-end multimodal parser that outputs grounded reading graphs with bounding-box provenance. It outperforms cascade pipelines by 9.6 F1 on table-to-claim grounding across arXiv STEM papers.",
    "authors": [
      "Tianyu Zhou",
      "Hannah Brooks",
      "Kenji Sato"
    ],
    "keywords": [
      "Vision",
      "OCR",
      "PDF",
      "Multimodal"
    ],
    "date": "2026-10-08",
    "ratings": [
      8,
      7,
      7,
      7
    ],
    "confidences": [
      4,
      4,
      3,
      4
    ],
    "palette": [
      "#2193b0",
      "#6dd5ed"
    ],
    "coverHeight": 235,
    "url": "https://openreview.net/search?term=Scroll-Native%20Document%20Parsing%3A%20Turning%20Scientific%20PDFs%20into%20Structured%20",
    "pdfUrl": "https://openreview.net/search?term=Scroll-Native%20Document%20Parsing%3A%20Turning%20Scientific%20PDFs%20into%20Structured%20",
    "reviews": [
      {
        "reviewer": "Reviewer 2Ht1",
        "role": "Reviewer",
        "rating": 8,
        "confidence": 4,
        "text": "跨页表格和公式引用追踪非常实用，希望能补充对扫描版老论文的鲁棒性说明。"
      }
    ],
    "source": "curated-review",
    "sourceLabel": "审稿剧场精选",
    "organization": "ICLR 2026",
    "upvotes": 210,
    "githubRepo": "",
    "githubStars": 0,
    "projectPage": "",
    "thumbnail": "",
    "mediaUrls": [],
    "numComments": 1,
    "openreviewSearchUrl": "https://openreview.net/search?term=Scroll-Native%20Document%20Parsing%3A%20Turning%20Scientific%20PDFs%20into%20Structured%20"
  },
  {
    "id": "or-icml25-008",
    "venue": "ICML 2025",
    "decision": "Withdrawn",
    "domain": "RL",
    "title": "Scaling Laws for Multi-Agent Debate Collapse Under Homogeneous Base Models",
    "hook": "多 Agent 辩论越辩越傻？作者补实验后撤稿重投",
    "tldr": "探索同源大模型辩论时的回声室效应，审稿人指出样本量与温度敏感性问题后作者致谢撤稿。",
    "abstract": "Multi-agent debate is widely believed to reduce hallucinations, yet homogeneous model pools often converge prematurely to confident errors. We characterize debate collapse as a function of agent count and initial answer entropy, showing diminishing returns past four rounds.",
    "authors": [
      "Anonymous Authors"
    ],
    "keywords": [
      "Agent",
      "RL",
      "Debate",
      "Withdrawn"
    ],
    "date": "2025-05-12",
    "ratings": [
      7,
      4,
      3,
      2
    ],
    "confidences": [
      3,
      4,
      4,
      5
    ],
    "palette": [
      "#434343",
      "#000000"
    ],
    "coverHeight": 255,
    "url": "https://openreview.net/search?term=Scaling%20Laws%20for%20Multi-Agent%20Debate%20Collapse%20Under%20Homogeneous%20Base%20Mode",
    "pdfUrl": "https://openreview.net/search?term=Scaling%20Laws%20for%20Multi-Agent%20Debate%20Collapse%20Under%20Homogeneous%20Base%20Mode",
    "reviews": [
      {
        "reviewer": "Reviewer 9Ax3",
        "role": "Reviewer",
        "rating": 3,
        "confidence": 5,
        "text": "现象很有趣，但只用了同一个 temperature=0.7 的采样设置，且缺少异构模型对照。建议重写实验部分。",
        "reply": "感谢每位审稿人认真细致的意见，我们决定撤稿补充异构模型与多温度实验后再投下一轮会议！"
      }
    ],
    "source": "curated-review",
    "sourceLabel": "审稿剧场精选",
    "organization": "ICML 2025",
    "upvotes": 129,
    "githubRepo": "",
    "githubStars": 0,
    "projectPage": "",
    "thumbnail": "",
    "mediaUrls": [],
    "numComments": 1,
    "openreviewSearchUrl": "https://openreview.net/search?term=Scaling%20Laws%20for%20Multi-Agent%20Debate%20Collapse%20Under%20Homogeneous%20Base%20Mode"
  },
  {
    "id": "or-neurips25-009",
    "venue": "NeurIPS 2025",
    "decision": "Oral",
    "domain": "Agent",
    "title": "Browser-as-a-Sandbox: Evaluating Safe Web Agents with Deterministic Replay",
    "hook": "给 Web Agent 做确定性回放沙箱，测评终于不玄学了",
    "tldr": "构建可快照、可逐帧回放的浏览器评测框架，把网页测试抖动降低 92%，复现误差小于 0.5%。",
    "abstract": "Live web benchmarks suffer from flaky layouts, dynamic ads, and shifting backend states that obscure genuine agent progress. Browser-as-a-Sandbox captures deterministic DOM/network snapshots and enables bit-accurate replay for regression evaluation across hundreds of realistic multi-step workflows.",
    "authors": [
      "Sofia Alvarez",
      "Minghao Li",
      "Ethan Carter"
    ],
    "keywords": [
      "Agent",
      "Browser",
      "Benchmark",
      "Evaluation"
    ],
    "date": "2025-09-29",
    "ratings": [
      9,
      8,
      8,
      8
    ],
    "confidences": [
      5,
      4,
      4,
      4
    ],
    "palette": [
      "#3a7bd5",
      "#00d2ff"
    ],
    "coverHeight": 245,
    "url": "https://openreview.net/search?term=Browser-as-a-Sandbox%3A%20Evaluating%20Safe%20Web%20Agents%20with%20Deterministic%20Repl",
    "pdfUrl": "https://openreview.net/search?term=Browser-as-a-Sandbox%3A%20Evaluating%20Safe%20Web%20Agents%20with%20Deterministic%20Repl",
    "reviews": [
      {
        "reviewer": "Reviewer 1Qp7",
        "role": "Reviewer",
        "rating": 9,
        "confidence": 5,
        "text": "基础设施型神作！做过 Web Agent 评测的人都懂 flaky 网页有多痛苦，这个工具立刻就能用起来。"
      }
    ],
    "source": "curated-review",
    "sourceLabel": "审稿剧场精选",
    "organization": "NeurIPS 2025",
    "upvotes": 228,
    "githubRepo": "",
    "githubStars": 0,
    "projectPage": "",
    "thumbnail": "",
    "mediaUrls": [],
    "numComments": 1,
    "openreviewSearchUrl": "https://openreview.net/search?term=Browser-as-a-Sandbox%3A%20Evaluating%20Safe%20Web%20Agents%20with%20Deterministic%20Repl"
  },
  {
    "id": "or-iclr26-010",
    "venue": "ICLR 2026",
    "decision": "Poster",
    "domain": "Vision",
    "title": "TinyVLM-1.2B: High-Resolution Chart Understanding on Mobile Devices",
    "hook": "1.2B 小模型跑在手机上，看懂复杂科研图表！",
    "tldr": "引入动态高分辨率切片与图表结构蒸馏，让端侧小模型在 ChartQA 与 PlotQA 上追平 7B 模型。",
    "abstract": "Reading dense charts on edge devices requires preserving tiny axis labels without blowing up visual token budgets. TinyVLM-1.2B combines adaptive region tiling with synthetic chart-program distillation, achieving near-7B accuracy on ChartQA and MathVista diagrams while running at 24 tokens/sec on mobile NPUs.",
    "authors": [
      "Mei Lin",
      "Tomasz Nowak",
      "Arjun Patel"
    ],
    "keywords": [
      "Vision",
      "VLM",
      "Edge AI",
      "Charts"
    ],
    "date": "2026-10-04",
    "ratings": [
      7,
      7,
      6,
      6
    ],
    "confidences": [
      4,
      3,
      4,
      3
    ],
    "palette": [
      "#8e2de2",
      "#4a00e0"
    ],
    "coverHeight": 230,
    "url": "https://openreview.net/search?term=TinyVLM-1.2B%3A%20High-Resolution%20Chart%20Understanding%20on%20Mobile%20Devices",
    "pdfUrl": "https://openreview.net/search?term=TinyVLM-1.2B%3A%20High-Resolution%20Chart%20Understanding%20on%20Mobile%20Devices",
    "reviews": [
      {
        "reviewer": "Reviewer 6Km2",
        "role": "Reviewer",
        "rating": 7,
        "confidence": 4,
        "text": "端侧实用价值很高！能耗和内存峰值曲线清晰，若能增加手绘草图测试会更全面。"
      }
    ],
    "source": "curated-review",
    "sourceLabel": "审稿剧场精选",
    "organization": "ICLR 2026",
    "upvotes": 183,
    "githubRepo": "",
    "githubStars": 0,
    "projectPage": "",
    "thumbnail": "",
    "mediaUrls": [],
    "numComments": 1,
    "openreviewSearchUrl": "https://openreview.net/search?term=TinyVLM-1.2B%3A%20High-Resolution%20Chart%20Understanding%20on%20Mobile%20Devices"
  },
  {
    "id": "or-icml25-011",
    "venue": "ICML 2025",
    "decision": "Spotlight",
    "domain": "LLM",
    "title": "Calibration-Free Speculative Decoding with Entropy-Aware Draft Trees",
    "hook": "免校准投机解码：熵感知草稿树再提速 1.8x",
    "tldr": "根据目标分布即时熵动态调整草稿分支宽度，无需额外验证集校准即可在多任务混合批处理中稳健加速。",
    "abstract": "Speculative decoding delivers substantial speedups on homogeneous prompts but degrades under mixed workloads. We propose entropy-aware draft trees that adapt branching factors online without offline calibration data, achieving 1.8x throughput gains over static tree decoding on serving traces.",
    "authors": [
      "Lucas Meyer",
      "Qian Yu",
      "Nadia Benali"
    ],
    "keywords": [
      "LLM",
      "Inference",
      "Speculative Decoding"
    ],
    "date": "2025-05-19",
    "ratings": [
      8,
      7,
      7,
      6
    ],
    "confidences": [
      5,
      4,
      4,
      3
    ],
    "palette": [
      "#fc466b",
      "#3f5efb"
    ],
    "coverHeight": 270,
    "url": "https://openreview.net/search?term=Calibration-Free%20Speculative%20Decoding%20with%20Entropy-Aware%20Draft%20Trees",
    "pdfUrl": "https://openreview.net/search?term=Calibration-Free%20Speculative%20Decoding%20with%20Entropy-Aware%20Draft%20Trees",
    "reviews": [
      {
        "reviewer": "Reviewer 3Nt4",
        "role": "Reviewer",
        "rating": 8,
        "confidence": 5,
        "text": "系统设计简洁干净，在真实混布 serving trace 上的收益很真实，可直接集成进 vLLM / SGLang。"
      }
    ],
    "source": "curated-review",
    "sourceLabel": "审稿剧场精选",
    "organization": "ICML 2025",
    "upvotes": 192,
    "githubRepo": "",
    "githubStars": 0,
    "projectPage": "",
    "thumbnail": "",
    "mediaUrls": [],
    "numComments": 1,
    "openreviewSearchUrl": "https://openreview.net/search?term=Calibration-Free%20Speculative%20Decoding%20with%20Entropy-Aware%20Draft%20Trees"
  },
  {
    "id": "or-iclr26-012",
    "venue": "ICLR 2026",
    "decision": "Poster",
    "domain": "RL",
    "title": "Reward Hacking as a Feature: Mining Exploits to Harden Safety Classifiers",
    "hook": "把 Reward Hacking 当成挖矿工具，反向加固安全模型",
    "tldr": "与其严防死守，不如主动放开小规模强化学习红队去挖漏洞，再把漏洞轨迹蒸馏进防御分类器。",
    "abstract": "Reward hacking is normally treated strictly as a failure mode. We flip this perspective by intentionally training constrained exploit-seeker policies to surface subtle specification loopholes, then distilling discovered failure trajectories into hardened reward monitors. This reduces downstream jailbreak and shortcut rates by 37%.",
    "authors": [
      "Daniel Okafor",
      "Rina Watanabe",
      "Fei Sun"
    ],
    "keywords": [
      "RL",
      "Safety",
      "Alignment",
      "Red Teaming"
    ],
    "date": "2026-10-06",
    "ratings": [
      8,
      7,
      5,
      6
    ],
    "confidences": [
      3,
      4,
      4,
      3
    ],
    "palette": [
      "#c33764",
      "#1d2671"
    ],
    "coverHeight": 250,
    "url": "https://openreview.net/search?term=Reward%20Hacking%20as%20a%20Feature%3A%20Mining%20Exploits%20to%20Harden%20Safety%20Classifier",
    "pdfUrl": "https://openreview.net/search?term=Reward%20Hacking%20as%20a%20Feature%3A%20Mining%20Exploits%20to%20Harden%20Safety%20Classifier",
    "reviews": [
      {
        "reviewer": "Reviewer 5Ls9",
        "role": "Reviewer",
        "rating": 8,
        "confidence": 3,
        "text": "思路非常有启发！用 exploit-seeker 自动化发现奖励漏洞比人工红队覆盖广得多。"
      },
      {
        "reviewer": "Reviewer 8Pq1",
        "role": "Reviewer",
        "rating": 5,
        "confidence": 4,
        "text": "担心防御器只是过拟合了当前红队策略的分布，建议加入留出人类攻击集（held-out human red-team）测试。",
        "reply": "已在 Rebuttal 中补充第三方盲测攻击集，误放率仍下降 21%。"
      }
    ],
    "source": "curated-review",
    "sourceLabel": "审稿剧场精选",
    "organization": "ICLR 2026",
    "upvotes": 195,
    "githubRepo": "",
    "githubStars": 0,
    "projectPage": "",
    "thumbnail": "",
    "mediaUrls": [],
    "numComments": 2,
    "openreviewSearchUrl": "https://openreview.net/search?term=Reward%20Hacking%20as%20a%20Feature%3A%20Mining%20Exploits%20to%20Harden%20Safety%20Classifier"
  }
];
