# 提交版数据字典

data/processed/<数据集>/<模型>/按数据集和模型分组。wty_results.jsonl为开放式任务的结果表，runs.json为代码和环境任务的运行表，tool_events.json为按运行编号关联的行为事件。_shared保留共享题目标识，catalog.json记录源归档口径。数据处理步骤和公开题源见[数据采集说明](raw/README.md)。

| 字段 | 含义和来源 | 缺失处理 |
| --- | --- | --- |
| dataset、benchmark、task_id | 数据集与任务编号，前端另按题目顺序显示编号 | 按实验范围保留 |
| source_id、run_id | 源批次与运行编号，用于关联评测及工具事件 | 以数据集、批次和运行组合区分 |
| model、effort、reasoning_effort | 模型与采集档位。HumanEval+与ALFWorld的Sol正式首轮max展示为Ultra，原始标签保留 | 未记录标为unknown |
| phase、status、execution_status | 执行阶段与运行状态 | 正式图表按阶段筛选 |
| score_10、passed、task_success | 十分制裁判评分或客观任务判定。HumanEval+需通过Base和Plus两套测试 | 未评分保留null |
| criteria_met、criteria_total | HSS补测中命中的准则数和准则总数 | 未记录准则计数时留空 |
| elapsed_seconds、duration_seconds | 运行与事件耗时，单位为秒 | 未记录留空 |
| ttft_seconds、tpot_seconds | 部分流式实验记录的首Token及每输出Token耗时，单位为秒 | 上游或客户端未提供时留空 |
| token_usage、*_tokens | 输入、输出、推理及总Token。输出已含推理Token | 未上报留空 |
| start_time、timestamp、event_index | 运行起点、事件时间和顺序。相对时间为事件时间减运行起点 | 缺时间的事件仍按顺序展示 |
| tool_name、is_error、audit_summary | 工具类别、错误状态及预先核验的操作和反馈摘要 | 缺失的摘要不标为已核验 |
| environment_steps、invalid_action_count、repeated_action_count、action_admissible | ALFWorld环境步数、无效动作、重复动作及逐步接受状态 | 未记录的反馈保留null |
| request_id、judge_request_id、answer_hash | 包内的请求与评测关联编号及回答哈希 | 缺失留空 |

专题results.json包含五子棋棋谱、多智能体协作判定、三语实验及Video-MME-v2的选项判分和资源指标。TOP-Bench的dashboard_data.json保留按题配对的三策略结果、请求阶段和工具关系。npm run data生成前端指标文件，其中常规候选池有1800条正式记录和45条预实验记录。图表对同题重复作答取均值后再按题等权，null不计为零。不同服务的Token和计时分别按采集口径解释。
