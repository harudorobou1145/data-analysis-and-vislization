import type { FootnoteLink } from './PageFootnotes';

type DatasetSourceLink = FootnoteLink & Required<Pick<FootnoteLink, 'publication'>>;
type DatasetSource = { description: string; links: readonly DatasetSourceLink[] };
const projectData = 'https://github.com/harudorobou1145/data-analysis-and-vislization/blob/v1/data/processed';
const mtBench = {
  label: 'MT-Bench（FastChat）',
  href: 'https://github.com/lm-sys/FastChat/tree/main/fastchat/llm_judge',
  publication: { date: '2023-06-16', label: '题目公开' },
};

// Source metadata is kept separate from experimental records and scoring logic.
export const datasetSources: Record<string, DatasetSource> = {
  subjective_60: {
    description: '本项目从 MT-Bench 与 BiGGen-Bench 选题并适配为 60 题主观评分实验。',
    links: [
      mtBench,
      {
        label: 'BiGGen-Bench',
        href: 'https://huggingface.co/datasets/prometheus-eval/BiGGen-Bench',
        publication: { date: '2024-06-09', label: '论文首发' },
      },
    ],
  },
  wildbench: {
    description: '本项目使用 WildBench v2-hard 的抽样题目。',
    links: [{
      label: 'WildBench v2-hard',
      href: 'https://huggingface.co/datasets/allenai/WildBench',
      publication: { date: '2024-11-03', label: '版本公开' },
    }],
  },
  hss: {
    description: '本项目使用 HSS 的图片题子集。',
    links: [{
      label: 'HSS（Humanity’s Sixth Sense）',
      href: 'https://huggingface.co/datasets/ScaleAI/HSS',
      publication: { date: '2026-10-06', label: '论文首发' },
    }],
  },
  humanevalplus: {
    description: '本项目使用 HumanEval+ 的代码任务与测试判定。',
    links: [{
      label: 'HumanEval+',
      href: 'https://huggingface.co/datasets/evalplus/humanevalplus',
      publication: { date: '2023-05-03', label: '项目首发' },
    }],
  },
  alfworld: {
    description: '本项目使用 ALFWorld 交互环境。',
    links: [{
      label: 'ALFWorld 官方项目',
      href: 'https://github.com/alfworld/alfworld',
      publication: { date: '2020-10-08', label: '论文首发' },
    }],
  },
  topbench3: {
    description: '本实验使用 TOP-R 官方发布的 TOP-Bench v3 题目。',
    links: [{
      label: 'TOP-Bench v3（TOP-R）',
      href: 'https://github.com/1Ponder/TOP-R/tree/main/TOP-Bench-v3',
      publication: { date: '2026-06-01', label: '版本公开' },
    }],
  },
  'video-mme-v2': {
    description: '本实验使用 Video-MME-v2 的抽样题目。',
    links: [{
      label: 'Video-MME-v2 官方数据集',
      href: 'https://huggingface.co/datasets/MME-Benchmarks/Video-MME-v2',
      publication: { date: '2026-04-07', label: '官方发布' },
    }],
  },
  'arxivmath-trilingual': {
    description: '本实验使用 ArXivMath 2026 年 9 月版，开展中、日、英三语对照。',
    links: [{
      label: 'ArXivMath · 2026 年 9 月版',
      href: 'https://huggingface.co/datasets/MathArena/arxivmath-0926',
      publication: { date: '2026-10-16', label: '数据发布' },
    }],
  },
  collaborative: {
    description: '本实验从 Collaborative Intelligence 公开场景中抽取 10 个场景，结果来自 collaborative10 批次评分报告。',
    links: [
      {
        label: 'Collaborative Intelligence 官方数据集',
        href: 'https://github.com/zou-group/collaborative-intelligence/tree/3de5f7d0a652c0b393342b4fbae59b78034034ea/benchmark/scenarios',
        publication: { date: '2026-11-02', label: '论文首发' },
      },
      {
        label: '本项目协作实验归档',
        href: `${projectData}/collaborative/mixed-models/results.json`,
        publication: { date: '2026-12-06', label: '项目归档' },
      },
    ],
  },
  'model-duel': {
    description: '本项目按 15×15 空棋盘规则生成模型对战棋谱。',
    links: [{
      label: '本项目模型对战棋谱',
      href: `${projectData}/gomoku/matchups/results.json`,
      publication: { date: '2026-12-06', label: '项目归档' },
    }],
  },
  'effort-duel': {
    description: '本项目固定 GPT 6.1 Sol，生成 Low、High、Ultra 两两对战棋谱。',
    links: [{
      label: '本项目思考深度对战棋谱',
      href: `${projectData}/gomoku/gpt-6.1-sol/results.json`,
      publication: { date: '2026-12-06', label: '项目归档' },
    }],
  },
  'language-prompts': {
    description: '本实验使用项目自编的中英组合数学题。',
    links: [{
      label: '本项目中英数学题实验归档',
      href: `${projectData}/bilingual-math/gpt-6.1-sol/results.json`,
      publication: { date: '2026-12-06', label: '项目归档' },
    }],
  },
  gsm8k: {
    description: '本项目使用 GSM8K 的数学应用题做预实验。',
    links: [{
      label: 'GSM8K 官方项目',
      href: 'https://github.com/openai/grade-school-math',
      publication: { date: '2021-10-27', label: '论文首发' },
    }],
  },
  mt_bench: {
    description: '本项目使用 MT-Bench 的开放式对话任务做预实验。',
    links: [mtBench],
  },
};
