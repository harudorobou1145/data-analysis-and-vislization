# Cognivis 数据字典

本字典说明仓库中的数据位置、主要字段及统计约束。运行系统的方法见[项目 README](../README.md)；数据导出规则以[导出脚本](../app/dashboard/scripts/export-data.mjs)和各实验的导入脚本为准。

## 目录与文件

| 位置 | 内容与用途 |
| --- | --- |
| `raw/<数据集>/<模型>/` | 原始结果、请求日志和运行证据；批次与档位可继续分层 |
| `processed/<数据集>/<模型>/` | 整理后的结果索引、请求索引与行为特征 |
| `processed/<数据集>/_shared/` | HumanEval+、ALFWorld 的共享题目及跨模型配对 |
| `processed/topbench3/` | TOP-Bench 批次结果、请求与可视化数据；当前批次由 `active_visualization.json` 指定 |
| `processed/supplements/` | 补测数据的文件哈希清单 |
| `processed/catalog.json`、`merge_manifest.json` | 早期合并的来源计数和文件哈希，不能用作当前页面的样本量 |

原始材料来自 WTY、XWB 等实验归档，保留各自的字段命名与批次信息。WTY 的结果和请求分别存为 `wty_results.jsonl`、`wty_requests.jsonl`，JSONL 每行一条记录；XWB 主体表为 `runs.json`，辅助试跑为 `auxiliary_runs.json`。`repair_rounds.json`、`repair_chains.json`、`tool_events.json` 分别记录修复轮次、修复链和工具事件，不能直接叠加到主体表的样本数中。

共享题目使用 `tasks.json`，配对使用 `task_pairs.json`。历史记录中的路径可能指向原实验环境；保留路径是为了追溯，不表示交付目录包含所有外部资源。原始图片、完整对话和历史运行环境也不能仅凭指标表还原。

## 原始字段与统一指标的对应

| 含义 | WTY 结果索引 | XWB 主体表 |
| --- | --- | --- |
| 数据集 | `dataset` | `benchmark` |
| 模型 | `model` | `model` |
| 推理档位 | `effort` | `reasoning_effort` |
| 实验阶段 | `phase` | `phase` |
| 运行标识 | `run_id` | `run_id`，结合 `source_id` 追溯 |
| 题目标识 | `task_id` | `task_id`，结合数据集识别 |
| 评分或通过判定 | `score_10`、`passed` | `task_success`；代码任务另有 `base_status`、`plus_status` |
| 耗时（秒） | `elapsed_seconds` | `duration_seconds` |
| Token | `token_usage` 内的 `inputTokens`、`outputTokens`、`reasoningOutputTokens`、`totalTokens` | `input_tokens`、`output_tokens`、`reasoning_tokens`、`total_tokens` |
| 原始证据位置 | `record_path` | `artifact_dir`、`source_id` |

模型标识按源记录保留。例如，辅助归档中的 `deepseek-v4.1-flash` 不自动等同于主比较中的 `deepseek-flash`。请求日志可能包含重试或失败尝试，一次实验结果也可能对应多个请求。

## 主指标表

`app/dashboard/public/analysis-data.json` 由 `npm run data` 生成，顶层包含：

| 字段 | 类型 | 含义 |
| --- | --- | --- |
| `datasets` | 数组 | 数据集定义：`id`、`name`、`kind`、`metric`、`max`、`note` |
| `rows` | 数组 | 统一后的实验指标记录 |
| `excluded` | 对象 | 导出时按分组统计的被排除记录数 |
| `repairChains` | 数组 | HumanEval+ 修复链摘要，独立于正式首轮评分 |

### `rows` 字段

| 字段 | 类型或单位 | 含义 |
| --- | --- | --- |
| `id` | 字符串 | 由来源、`source_id` 和 `run_id` 组合的记录标识 |
| `dataset`、`model` | 字符串 | 数据集和模型标识 |
| `effort` | 字符串 | 页面比较使用的推理档位 |
| `rawEffort` | 字符串 | 源记录的档位标签，保留原始 `max` 等值 |
| `task` | 字符串 | 归档题目标识；载入页面后可能转换为连续显示题号 |
| `type` | 字符串 | 任务类型，缺失时为「未分类」 |
| `phase`、`status` | 字符串 | 实验阶段与执行状态，不替代评分或通过判定 |
| `score` | 数字或 `null` | 主观任务与 HSS 为 0–10；HumanEval+、ALFWorld 为布尔判定折算的 0/100 |
| `seconds` | 秒或 `null` | 源记录中的耗时；各实验的计时范围可能不同 |
| `input`、`output`、`reasoning`、`total` | Token 数或 `null` | 输入、输出、推理和总 Token；推理已包含在输出中，不重复相加 |
| `timestamp` | 字符串或 `null` | XWB 的 `start_time`；没有时间戳的记录保持 `null` |
| `baseStatus`、`plusStatus` | `pass` / `fail` / `null` | HumanEval+ 基础测试与增强测试的独立判定 |
| `environmentSteps` | 次数或 `null` | ALFWorld 环境交互步数 |
| `invalidActions`、`repeatedActions` | 次数或 `null` | ALFWorld 无效动作数与重复动作数 |
| `stepTrace` | 数组 | ALFWorld 逐步有效性判定，元素可为布尔值或 `null` |
| `toolCalls`、`toolTrace` | 次数或 `null`；事件数组 | HumanEval+ 工具调用数量与事件序列 |
| `toolTraceComplete`、`toolTimeValid`、`toolAuditVerified` | 布尔值 | 工具轨迹完整性、时间有效性与审计核对标记 |

扩展字段只在对应数据集存在；字段缺失不代表零。`toolTrace` 的事件包含 `order`、`kind`、`error`、`at`、`seconds`、`exitCode`、`timedOut`、`operation`、`feedback`，用于展示工具行为，不包含完整命令或输出。

`repairChains` 中，`task` 与 `effort` 标识题目和档位，`attempts`、`evaluated` 为尝试及已评测次数，`firstPass` 为首次通过轮次或 `null`，`status` 为 `solved`、`exhausted` 或 `interrupted`。

## 独立实验数据

### TOP-Bench v3

批次结果位于 `processed/topbench3/<批次>/`，前端数据为 `app/dashboard/public/topbench-data.json`。主要结构如下：

| 结构 / 字段 | 含义 |
| --- | --- |
| `metadata` | 模型、档位、领域、难度、批次、样本量与指标定义；H 的计算定义见 `h_formula` |
| `cases` | 题目与三策略配对关系；`task_id` 为实验题号，`source_task_id` 为来源题号 |
| `runs` | 每题每策略的结果；`run_id` 标识一次实验组合，`cohort_id` 标识初始或扩展批次 |
| `strategy` | `baseline`、`tnm`、`cbd` |
| `task_completed`、`privacy_leaked` | 任务完成与隐私泄漏判定，未知时为 `null` |
| `execution_status`、`evaluation_status`、`outcome` | 执行、评测状态及完成度与泄漏的组合结果 |
| `selected_tool_ids`、`tool_call_count` | 选中的模拟工具及数量 |
| `native_tool_call_count` | 真实外部工具调用数；本实验为静态工具返回，与模拟工具数量分开统计 |
| `solver_*_tokens`、`judge_*_tokens` | 作答阶段、评分阶段的 Token 指标，分别统计 |
| `solver_duration_seconds`、`judge_duration_seconds` | 作答阶段、评分阶段的耗时，单位为秒 |
| `requests` | 四阶段请求明细，含 `stage`、`attempt_id`、`status`、起止时间、耗时与 Token；可能包含失败尝试 |
| `tool_graphs`、`paired_outcome_changes` | 工具选择关系及同题策略间的结果迁移 |
| `summaries`、`segments` | 汇总结果与分层统计；页面筛选后会重新计算对应指标 |

当前合并批次有 80 道题、240 组结果、960 条请求记录。三策略比较只纳入三组均有完整判定的共同题目。自动评分存在同模型裁判偏差，不能将未知判定记为成功或未泄漏。

### Video-MME-v2

文件为 `processed/video-mme-v2/gpt-6.1-sol/results.json`。顶层包含 `model`、`effort`、`comparisons` 和 `cases`。每题包含 `id`、`category`、`skill`、`question`、`batch`、`expected`、`frames` 和 `runs`。

`runs` 下的 A、B、C、D 分别表示仅字幕、字幕＋策略、字幕＋帧、字幕＋帧＋策略。每次作答的 `prediction` 为预测选项，`score` 为 0 或 1，`seconds` 为秒，`input`、`output`、`total` 为 Token 数。`frames` 为抽帧时间位置，不是图像文件。`comparisons` 保存同题条件间的配对统计。

### 语言对照

ArXivMath 文件为 `processed/arxivmath/gpt-6.1-sol/results.json`。`cases[].source` 为 arXiv 来源标识，`responses` 按 `zh`、`ja`、`en` 分别保存中文、日语和英文结果。各语言的 `answered` 表示是否回收回答，`correct` 为布尔判定或 `null`，`seconds` 为秒，`input_tokens`、`output_tokens` 为 Token 数。

归档保留原抽样 10 题和 28/30 次作答。页面排除来源为 `2609.28512` 的超时题后，比较 9 题、27 次作答；原始数据不删除。方向汇总 CSV 仍读取完整归档，分析时需采用相同排除规则。

自编中英数学题位于 `processed/bilingual-math/gpt-6.1-sol/results.json`，为记录数组。`id` 与 `language` 共同识别一次作答，`category` 为任务类型，`expected`、`prediction` 为参考及预测结果，`correct` 为判定，`status` 为状态；`seconds`、`inputTokens`、`outputTokens` 分别记录耗时与 Token。

### 棋类实验

五子棋位于 `processed/gomoku/matchups/results.json`（模型对战）和 `processed/gomoku/gpt-6.1-sol/results.json`（档位对战），顶层的 `boardSize` 为棋盘尺寸，`models` 为模型或档位标签，`games` 为对局数组。

每局的 `id` 为对局编号，`models` 对应双方，`status` 为对局状态，`winner` 为胜方，`line` 为获胜连线，`issue` 为异常信息，`turns` 为按顺序记录的落子。每手包含 `side`、`row`、`col`、`seconds`、`inputTokens`、`outputTokens`；坐标为从 0 开始的数组索引。档位对战另有 `wireEffort`，记录请求中的实际档位标签。

补充四子棋归档位于 `processed/connect-four/matchups/results.json`，为对局数组；落子使用 `player`、`column`、`row`、`board`、`win` 等字段。其结构与五子棋不同，不直接混合统计。

### 协作实验

文件为 `processed/collaborative/mixed-models/results.json`，按 `candidate_sol_low`、`candidate_sol_high`、`candidate_sol_ultra`、`candidate_luna_high`、`candidate_deepseek_high` 五种配置保存场景数组。

| 字段 | 类型 | 含义 |
| --- | --- | --- |
| `id`、`dimension` | 字符串 | 场景标识与能力维度 |
| `solo` | 布尔值或 `null` | 独做判定 |
| `eligible` | 布尔值 | 是否达到协作实验的独做门槛 |
| `control`、`test` | 布尔值或 `null` | 正常协作与受扰协作判定 |

未过独做门槛时，协作条件下的 `null` 显示为未评测；其余缺少判定的结果显示为缺测。同场景比较要求各配置均通过门槛，且协作判定完整，不能将未评测或缺测作为失败。

## 统计与追溯约束

- 正式核心比较取开放任务、HSS 的 `formal` 阶段及 HumanEval+、ALFWorld 的 `initial` 阶段；预实验、辅助试跑和修复过程分别处理。
- 仅 HumanEval+、ALFWorld 的 GPT 6.1 Sol 正式首轮将原始 `max` 映射为 `ultra`，原值保留在 `rawEffort`。
- 数值指标只接受有限的非负数字；无效值和缺失值保留为 `null`，有效的 0 不删除。已明确评测的失败与未评测必须区分。
- 先对同题重复作答取均值，再按题等权比较；各图的共同题目范围和条件不同，归档记录总数不能直接作为分母。
- 总 Token 采用来源字段，不再额外叠加推理 Token。不同通道、日期、计时或缓存条件下的消耗不能解释为严格同预算比较。
- HSS 补测的回答与裁判关联见 [provenance.json](processed/hss/deepseek-flash/provenance.json)，文件哈希见[补测清单](processed/supplements/hss_deepseek_20261122_manifest.json)。逐项准则计数及批次来源保留在结果索引与审计材料中。
