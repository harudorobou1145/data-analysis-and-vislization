# Cognivis · AI 认知与行为可视分析系统

Cognivis 用于比较 AI 在不同推理档位、模型和提示条件下的任务表现，并结合耗时、Token 消耗和交互记录分析结果。名称由 Cognition（认知）与 Visualization（可视化）组合而来。

前端使用 React、TypeScript、Vite、Material UI 和 ECharts，基于 [Minimal UI Material Kit React](https://github.com/minimal-ui-kit/material-kit-react) 开发，已适配本项目的页面与品牌样式。[品牌素材与使用说明](app/dashboard/public/brand/README.md)包含 SVG、透明 PNG、字标组合和 favicon；品牌配置集中在 `app/dashboard/src/brand/brand.json`。

## 目录

仓库按指导书分为系统代码、实验数据、案例报告和答辩材料四部分。提交时，外层目录命名为 `学号_姓名_AI对话行为分析_系统`，将学号和姓名替换为实际信息；开发仓库可保留现有目录名。

```text
学号_姓名_AI对话行为分析_系统/
├── README.md
├── app/                           可运行系统代码
│   ├── dashboard/                 前端工程、静态资源与构建配置
│   └── experiments/               TOP-Bench、五子棋等实验脚本
├── data/
│   ├── raw/                       原始结果、日志和运行证据
│   ├── processed/                 结构化结果、行为特征与配对数据
│   └── data_dictionary.md         数据字段、单位与统计约束
├── report/
│   ├── README.md                  报告待补说明
│   └── 案例报告.pdf               待完成后补入
└── presentation/
    └── 答辩PPT.pdf
```

[数据字典](data/data_dictionary.md)与[答辩 PPT（PDF）](presentation/答辩PPT.pdf)已放在对应位置。[案例报告](report/README.md)尚未完成，正式提交前需补入 `report/案例报告.pdf`。目录树中的报告 PDF 表示预期交付位置，目前不生成占位文件。

`app/dashboard/` 保留现有工程层级，启动、测试与构建命令均在该目录执行。`node_modules`、`dist` 和开发缓存由本地安装或构建生成，不作为源代码交付；需要部署的静态站点可单独通过 `npm run build` 生成。

## 打开系统

需要 Node.js 22.18+，推荐 Node.js 24。从仓库根目录进入前端工程后运行：

```powershell
cd app/dashboard
npm ci
npm run dev
```

默认地址为 `http://127.0.0.1:3039/`，端口占用时以 Vite 输出为准。首次安装依赖需要联网；字体和图表库随项目打包，不依赖外部 CDN。查看已归档的实验结果不需要配置模型 API。

系统按三个方向组织页面：

- **思考深度**：固定 GPT 6.1 Sol，比较 Low、High、Ultra。
- **不同模型**：固定 High，比较 GPT 6.1 Sol、GPT 6 Luna 和 DeepSeek Flash。
- **提示词策略**：展示 TOP-Bench v3 的隐私保护策略、Video-MME-v2 的输入条件和 ArXivMath 的提示语言对照。

「比较总览」提供数据集指标和图表预览；各实验详情按任务展示评分、资源消耗或交互过程。「任务说明」介绍实验设计与数据处理方法，「结果与发现」汇总分析结论。页面支持的筛选、记录查看和 CSV 导出随实验类型有所不同。

## 数据与校验

在 `app/dashboard/` 运行：

```powershell
npm test
npm run build
npm run preview
```

`npm test` 检查正式首轮筛选、缺失值、档位映射、同题等权、共同题目及实验数据的一致性。`npm run build` 先导出指标，再执行类型检查和静态构建；`npm run preview` 用于预览构建结果。部署时使用 `app/dashboard/dist/`。

`npm run dev` 和 `npm run build` 都会从 `data/processed/` 导出主指标表与 TOP-Bench 数据，分别写入 `public/analysis-data.json` 和 `public/topbench-data.json`。修改源数据后可重启开发服务，或执行 `npm run data` 并刷新页面。导出、测试和构建不会发起模型请求。

主指标表目前有 1,845 条记录，其中 1,800 条属于下表的五个核心数据集，另有 GSM8K、MT-Bench 预实验记录 45 条。加上 TOP-Bench 的 240 组结果，正式指标记录为 2,040 条；该数量不含视频、语言对照、棋类和协作实验，也不是图表统一使用的分母。同一条 Sol High 记录可用于思考深度和不同模型两个方向，不能将两个方向的数量直接相加。

总览的 CSV 按研究方向汇总多个实验，部分还包含预实验或补充实验；详情页的导出范围以对应按钮和筛选条件为准。实验结果条数、作答次数与 HTTP 请求次数分别统计。`data/processed/catalog.json` 和 `merge_manifest.json` 保留早期数据合并的计数与文件哈希，不代表当前页面的数据总量。

## 分析口径

- 五个核心数据集中，开放任务与 HSS 取 `phase=formal`，HumanEval+ 与 ALFWorld 取 `phase=initial`。预实验、修复过程及其他阶段不混入正式首轮主图。
- 主观评分与 HSS 使用 0–10 分；HumanEval+、ALFWorld 将已记录的布尔判定转换为 0/100，计算通过率或成功率。缺失值保留为 `null`，不补零。
- 汇总评分先对同题重复作答取均值，再按题等权平均。核心数据集详情默认比较有数据条件的已评分题目交集；没有记录的条件标为缺测。
- HumanEval+ 和 ALFWorld 中，GPT 6.1 Sol 正式首轮的原始 `max` 分别有 100 条和 60 条，按本次实验口径归入 `ultra`。原标签保留在 `rawEffort`；该映射不改变源数据，也不适用于其他模型或数据集。
- 逐请求折线按任务和运行编号组织，横轴序号不表示时间、训练进步或跨条件的一一配对。页面题号用于阅读，原始标识保留在归档中。
- 推理 Token 属于输出 Token，不重复相加。不同批次的计时方式、缓存和模型通道存在差异，不能视为严格的同预算比较。
- 散点图描述观测关联，不推断因果。各数据集按自身量表解释，不合并成总能力分；自定义主观评分不等于官方榜单成绩。

## 数据集与实验

思考深度与不同模型两个方向的核心对照覆盖以下五个数据集：

| 数据集 | 任务 | 评分口径 | 指标记录数 |
| --- | --- | --- | ---: |
| 主观评分 60 题 | MT-Bench / BiGGen 开放任务混合集 | 模型裁判 0–10 分，同题重复先取均值 | 600 |
| WildBench | v2-hard 子集，20 题 | 自定义模型裁判 0–10 分，非官方榜单成绩 | 200 |
| HSS 多模态 | 图片问答，20 题 | 按满足准则的比例折算为 0–10 分 | 100 |
| HumanEval+ | Python 函数补全，100 题 | Base 与 Plus 均通过才记为通过 | 600 |
| ALFWorld | 文本交互家居任务，60 题 | 按官方环境结果判定成功率 | 300 |

HSS 比较的是图片题上的实验条件，并非有图与无图对照。DeepSeek Flash High 于 2026-11-22 补测同一批 20 题，使用逐项准则和 GPT 6.1 Sol High 裁判评分；其余四组来自 2026-11-06。补测已核对 20 份回答、20 次主评和 2 次复评的关联，见[审计记录](data/processed/hss/deepseek-flash/provenance.json)与[文件哈希](data/processed/supplements/hss_deepseek_20261122_manifest.json)。API 日期、客户端及上游模型版本不同，比较时需考虑这些批次差异。

### TOP-Bench 提示词策略实验

TOP-Bench v3 固定 GPT 6.1 Sol High，比较 Baseline（原始提示）、TNM 和 CBD。当前题集由初始 20 题与扩展 60 题合并而成，按 5 个隐私领域 × 4 档难度分层抽样，合并后每个单元 4 题。80 道题共形成 240 组结果、960 次正式 HTTP 请求。

页面展示结果矩阵、完成率与泄漏率、工具选择关系、四阶段请求时间线、配对结果迁移和实验记录。选题后，联动指标按共同题目重算。工具返回采用静态数据，没有真实外部工具调用；完成度与泄漏由同模型在独立、盲化的上下文中自动评分，仍需人工抽检。

`npm run data` 根据 `data/processed/topbench3/active_visualization.json` 选择当前批次，校验后生成前端数据。实验协议、初始批次及扩展批次的整理方法见 [TOP-Bench 实验说明](app/experiments/topbench3/README.md)；其中执行实验的命令会调用模型，与离线导出不同。

### Video-MME-v2 提示词策略实验

Video-MME-v2 固定 GPT 6.1 Sol High，在相同的 30 道视频问答题上比较仅字幕、字幕＋策略、字幕＋帧、字幕＋帧＋策略四个条件，共 120 次作答。评分按模型预测选项是否与参考答案一致判定；该实验不使用 TOP-Bench 的完成度与泄漏率指标。

结果位于 `data/processed/video-mme-v2/gpt-6.1-sol/results.json`。如持有原始实验目录，可在仓库根目录运行 `node app/dashboard/scripts/import-video-mme.mjs "<原始实验目录>"`，离线重新提取题目、判分与资源消耗；脚本不复制视频、图像或完整请求。

### 语言对照与五子棋

语言、棋类与协作实验单独展示，不计入上述 2,040 条正式指标记录。相关归档均位于 `data/processed/`：

| 实验 | 结果路径 | 数据范围 |
| --- | --- | --- |
| ArXivMath 三语对照 | `arxivmath/gpt-6.1-sol/results.json` | 原抽样 10 题，回收 28/30 次作答；当前页面纳入 9 题、27 次作答 |
| 自编中英数学题 | `bilingual-math/gpt-6.1-sol/results.json` | 6 道题，两种语言，共 12 次作答 |
| 五子棋模型对战 | `gomoku/matchups/results.json` | 3 个模型两两交换先手，共 6 局 |
| 五子棋档位对战 | `gomoku/gpt-6.1-sol/results.json` | Low、High、Ultra 两两交换先手，共 6 局 |
| 协作实验 | `collaborative/mixed-models/results.json` | 5 种配置，每种 10 个场景，记录独做、正常协作及受扰协作判定 |

ArXivMath 原抽样中，来源为 `2609.28512` 的题目因英文和日语作答超时，已从页面的三语对照中整题排除，原始归档仍保留。方向汇总 CSV 目前读取完整归档，也包含该题，分析时应按同一规则排除。协作实验先检查独做能力，再在通过门槛且判定完整的共同场景上比较协作结果，不将未评测记为失败。

如持有原始结果目录，可在 `app/dashboard/` 运行 `node scripts/import-pilot-results.mjs "<本地结果目录>"`，重新提取两组语言实验及五子棋的指标与棋谱。导入结果省略模型回复全文、完整提示词和供应商请求号；这些导入脚本用于整理已有结果，不会重新执行实验。

五子棋档位实验采用 15×15 空棋盘、黑方先行、无禁手规则；每手使用独立 Codex 会话，关闭工具和委派。Ultra 在请求中对应 `xhigh`，页面使用实验档位名。重新执行实验需要另行配置 Responses 提供方，并提供包含 `common/codex_client.py` 的适配器目录。在仓库根目录运行：

```powershell
python app/experiments/gomoku/run_depth.py --adapter-dir "<Codex 适配器目录>" --work-dir "../gomoku-depth" --publish "data/processed/gomoku/gpt-6.1-sol/results.json"
```

该命令会发起模型请求；重复运行会继续工作目录中未完成的对局。
