# 数据采集说明

小组使用公开题库、环境任务及自行设置的棋局，由实验脚本请求模型并记录结果。正式对照按题目、运行和模型配置对齐，保留原始档位标签、耗时、Token、环境反馈及评分状态。相同题目的重复作答先在题内汇总，缺失记录按各图所用指标处理。

提交数据使用字段白名单。原始对话、完整提示词、工具参数和输出、凭据及机器路径由小组内部保管。源服务的请求与会话标识已移除，评测关联使用包内编号。HumanEval+的工具操作与反馈使用从已核验日志中提取的分类摘要。TOP-Bench保留策略、工具类别、请求阶段与判定指标。可复现输入位于 `../processed/`，字段说明见 [数据字典](../data_dictionary.md)。

| 实验 | 公开题源或任务定义 |
| --- | --- |
| 主观评分60题 | [MT-Bench](https://github.com/lm-sys/FastChat/tree/main/fastchat/llm_judge)与[BiGGen-Bench](https://huggingface.co/datasets/prometheus-eval/BiGGen-Bench) |
| WildBench | [WildBench v2-hard](https://huggingface.co/datasets/allenai/WildBench) |
| HSS | [HSS多模态题库](https://huggingface.co/datasets/ScaleAI/HSS) |
| HumanEval+ | [EvalPlus](https://github.com/evalplus/evalplus) |
| ALFWorld | [ALFWorld环境](https://github.com/alfworld/alfworld) |
| 多智能体协作 | [Collaborative Intelligence](https://github.com/zou-group/collaborative-intelligence) |
| TOP-Bench v3 | [TOP-R TOP-Bench v3](https://github.com/1Ponder/TOP-R/tree/main/TOP-Bench-v3) |
| Video-MME-v2 | [Video-MME-v2](https://huggingface.co/datasets/MME-Benchmarks/Video-MME-v2) |
| 三语数学 | [ArXivMath 0926](https://huggingface.co/datasets/MathArena/arxivmath-0926) |
| 五子棋 | 小组按15×15棋盘和两两换手协议采集棋谱 |
| 预实验 | [GSM8K](https://github.com/openai/grade-school-math)、MT-Bench及小组自编题目 |

各链接用于获取公开题库或环境。包内指标可直接重建图表，重新运行模型实验需另行配置服务并按各数据源许可获取输入。
