# Cognivis · AI 认知与行为可视分析系统

Cognivis 由 Cognition（认知）与 Visualization（可视化）组合而来，面向 AI 任务表现、推理效率及交互行为的多维可视化分析。

前端使用 React、TypeScript、Vite、Material UI 和 ECharts，界面沿用 [Minimal UI Material Kit React](https://github.com/minimal-ui-kit/material-kit-react) 的主题、字体、配色与导航风格。

## 目录

```text
Cognivis/
├── README.md
├── app/
│   └── dashboard/              前端工程与构建配置
│       ├── src/                React 页面、统计工具、模板主题
│       ├── scripts/            指标导出及测试
│       ├── public/analysis-data.json 脱离原始对话的指标表
│       └── dist/               构建产物（npm run build 生成）
├── data/
│   ├── raw/                    采集说明和公开题源
│   ├── processed/<数据集>/<模型>/ 结构化结果与行为特征
│   ├── processed/<数据集>/_shared/ 共享题号与元数据
│   ├── processed/catalog.json  源归档记录数
│   └── data_dictionary.md
├── report/                    案例报告目录
└── presentation/              答辩材料
```

## 打开系统

需要 Node.js 22.18+，推荐 Node.js 24。在本目录运行：

```powershell
cd app/dashboard
npm ci
npm run dev
```

默认访问 `http://127.0.0.1:3039/`，端口占用时以 Vite 输出为准。首次安装依赖需要联网；字体和图表库随构建打包，不使用外部 CDN。

提交包内带有已构建的系统。在项目根目录执行 `python -m http.server 8080 --bind 127.0.0.1 --directory app/dashboard/dist`，即可通过 `http://127.0.0.1:8080/` 离线浏览。也可以按下文命令重新导出、验证及构建。

系统按三个方向组织比较：思考深度（GPT 6.1 Sol 的 low/high/ultra）、不同模型（GPT 6.1 Sol、GPT 6 Luna、DeepSeek Flash 的 high 档）和提示词策略（TOP-Bench v3、Video-MME-v2、ArXivMath）。总览按数据集展示评分；详情包含评分比较、逐请求折线、评分与耗时/Token 散点、条件统计和请求明细，支持任务类型、共同题目、Token 口径、图例筛选、搜索、CSV 导出和记录抽屉。

## 数据与校验

数据来自 WTY 与 XWB 两组实验记录。源归档中，前者有 965 条结果索引和 1,974 条请求索引，后者有 1,047 条主体记录。XWB 原始表另含恢复副本。提交包提供正式图表所需的结构化结果、行为事件和评分指标。采集方式、匿名化处理与公开题源见 [数据采集说明](data/raw/README.md)，字段口径与缺失处理见 [数据字典](data/data_dictionary.md)。

在 `app/dashboard/` 运行：

```powershell
npm test
npm run build
npm run preview
```

开发和构建前会自动从 `data/processed/<数据集>/<模型>/` 导出指标；源数据改变后重启开发服务，或执行 `npm run data` 并刷新。正式数据集的候选池共 1,800 条记录：主观 60 题 600 条、WildBench 200 条、HSS 100 条、HumanEval+ 600 条、ALFWorld 300 条。页面按方向再次筛选，不把候选池总量当作单张图的分母。测试覆盖正式首轮计数、空值、档位、模型名、题目等权和共同题目交集。

HSS 的 DeepSeek Flash High 结果沿用逐项 rubric 与 GPT 6.1 Sol High 裁判评分，已完成 20 份回答、20 次主评和 2 次复评的关联审计。前端输入位于 `data/processed/hss/deepseek-flash/`，审计摘要见 `data/processed/hss/deepseek-flash/provenance.json`。该批次的官方模型别名、API 日期和客户端版本与其他批次不同，比较时保留这一限制。

## 分析口径

- 正式分析取 WTY 的 `phase=formal` 与 XWB 的 `phase=initial`，其余阶段不进入正式主图。
- 主观分及 HSS 使用原始 0–10 分；客观任务使用已记录的布尔判定折算为 0/100 后计算正确率或成功率。null 不补零。
- 柱图先将同题重复评分取均值，再按题等权平均。详情默认比较有数据条件的已评分题目交集；未出现的条件仍标为缺测。
- 按实验口径，HumanEval+ 和 ALFWorld 的 GPT 6.1 Sol 正式首轮 `max` 归入 `ultra`，分别为 100 条和 60 条。原始标签保留在 `rawEffort`，不改源数据，也不推广到其他模型或数据集。
- 逐请求折线按任务编号、运行编号排序，序号不是时间或训练进步，也不代表各条件的请求一一配对。
- 输出 Token 已含推理 Token，两者不相加；不同数据源的计时、缓存及模型通道不同，不作为严格同预算比较。
- 散点表示观测关联，不推断因果。不同数据集不合并为总能力分；主观评分不是官方榜单成绩。

## 数据集与实验

系统使用 5 个正式数据集：

| 数据集 | 任务 | 评分口径 |
| --- | --- | --- |
| 主观评分 60 题 | 开放任务，60 题混合集 | 模型裁判 0–10 分，同题重复先取均值 |
| WildBench | 开放任务，v2-hard 20 题 | 自定义模型裁判 0–10 分，非官方榜单 |
| HSS 多模态 | 图片问答 20 题 | 按准则满足比例折算 0–10 分 |
| HumanEval+ | Python 函数补全 | Base 与 Plus 均通过记为通过 |
| ALFWorld | 文本交互家居任务 | 官方环境判定成功率 |

思考深度与不同模型两个方向都覆盖这 5 个数据集。提示词策略方向另有 TOP-Bench v3、Video-MME-v2、ArXivMath 三个独立实验，五子棋与协作实验也单独展示。运行记录标为「实验记录」，不与 HTTP 请求数混同；总览统计的正式指标记录共 2,040 条（5 个正式数据集 1,800 条、TOP-Bench 240 条），按源记录计数，同一条 Sol High 记录可能被两个方向引用。

### TOP-Bench 提示词策略实验

TOP-Bench v3 固定 GPT 6.1 Sol High，比较原始提示、TNM 和 CBD 三种策略。题集共 80 道，其中 60 道按 5 个隐私领域 × 4 个难度、每单元 3 题抽取，其余 20 道为基准原始题目；合计 240 组结果、960 次正式 HTTP 请求，全部完成。侧栏路由为 `#mode=prompts&dataset=topbench3`。

页面在同一题集上联动展示结果矩阵、完成率—泄漏率散点、工具选择关系图、四阶段请求时间线、配对结果桑基图和指标抽屉；矩阵支持多选，散点和策略指标按共同题目重算。`npm run data` 读取 `data/processed/topbench3/active_visualization.json`，校验后导出到 `public/topbench-data.json`，整理命令见 [实验 README](app/experiments/topbench3/README.md)。导出和构建均为离线操作，不会发起模型请求。

TOP-Bench 的任务完成与泄漏判定由同模型在独立盲化上下文中自动评分。人工抽检尚未完成。工具使用预先固定的返回数据，真实外部工具调用数为0。

### Video-MME-v2 提示词策略实验

Video-MME-v2 固定 High 档，在 30 道视频问答题上比较仅字幕、字幕＋策略、字幕＋帧、字幕＋帧＋策略四个条件，共 120 次作答。数据归档在 `data/processed/video-mme-v2/gpt-6.1-sol/results.json`。该实验独立展示，不进入思考深度或不同模型的正式统计。

视频问答按模型所选选项与参考选项是否一致判分。提交包保留题目标识、题目文本、选项判定、采样帧索引及资源指标。具备组内实验归档时，可运行 `node app/dashboard/scripts/import-video-mme.mjs "<原始实验目录>"` 重新导入结果。

### 语言对照与五子棋

语言对照、五子棋与协作实验的结果归档于 `data/processed/`：

| 数据集 | 结果路径 | 数据内容 |
| --- | --- | --- |
| ArXivMath | `arxivmath/gpt-6.1-sol/results.json` | 10 道三语数学题，28 次作答 |
| 自编中英数学题 | `bilingual-math/gpt-6.1-sol/results.json` | 6 道题，两种语言的答案判定和开销 |
| 五子棋 | `gomoku/matchups/results.json` | 3 个模型两两换手 6 局 |
| 五子棋思考深度 | `gomoku/gpt-6.1-sol/results.json` | Low、High、Ultra 两两换手 6 局 |
| 协作 | `collaborative/mixed-models/results.json` | 5 种配置 × 10 个场景的二元判定 |

从 `app/dashboard/` 运行 `node scripts/import-pilot-results.mjs "<本地结果目录>"` 可重新提取两组语言实验及五子棋的公开指标；脚本保留评分、耗时、Token 和棋谱，省略模型回复全文、完整提示词与供应商请求号。

五子棋思考深度实验沿用 15×15 空棋盘、黑方先行、无禁手规则，每手使用独立 Codex 会话，工具及委派均关闭；选择 Ultra 时实际发送 `xhigh`，页面沿用 UI 档位名。重复运行会继续未完成的对局。在仓库根目录配置好 Responses 提供方，并把 `<Codex 适配器目录>` 指向包含 `common/codex_client.py` 的目录后运行：

```powershell
python app/experiments/gomoku/run_depth.py --adapter-dir "<Codex 适配器目录>" --work-dir "../gomoku-depth" --publish "data/processed/gomoku/gpt-6.1-sol/results.json"
```

## 生成式AI使用说明

GPT 6.1 Sol、GPT 6 Luna与DeepSeek Flash用于执行对照实验。部分开放式任务、图片问答与TOP-Bench使用模型裁判，其评分口径及局限随数据集记录。团队在代码实现、调试、图表迭代和报告表述中使用Codex辅助。报告中的统计量可从提交包内的实验结果与代码复现。

采集代码中的服务地址使用占位值。使用包内数据复现图表只需运行前端命令。重新采集TOP-Bench结果时，先按实验说明配置服务并生成对应采集计划。
