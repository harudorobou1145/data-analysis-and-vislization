import type { FootnoteLink } from './PageFootnotes';

type DatasetSource = { description: string; links: readonly FootnoteLink[] };
const projectData = 'https://github.com/harudorobou1145/data-analysis-and-vislization/blob/v1/data/processed';

// Source metadata is kept separate from experimental records and scoring logic.
export const datasetSources: Record<string, DatasetSource> = {
  subjective_60: {
    description: '本项目从 MT-Bench 与 BiGGen-Bench 选题并适配为 60 题主观评分实验。',
    links: [
      { label: 'MT-Bench（FastChat）', href: 'https://github.com/lm-sys/FastChat/tree/main/fastchat/llm_judge' },
      { label: 'BiGGen-Bench', href: 'https://huggingface.co/datasets/prometheus-eval/BiGGen-Bench' },
    ],
  },
  wildbench: {
    description: '本项目使用 WildBench v2-hard 的抽样题目。',
    links: [{ label: 'WildBench', href: 'https://huggingface.co/datasets/allenai/WildBench' }],
  },
  hss: {
    description: '本项目使用 HSS 的图片题子集。',
    links: [{ label: 'HSS（Humanity’s Sixth Sense）', href: 'https://huggingface.co/datasets/ScaleAI/HSS' }],
  },
  humanevalplus: {
    description: '本项目使用 HumanEval+ 的代码任务与测试判定。',
    links: [{ label: 'HumanEval+', href: 'https://huggingface.co/datasets/evalplus/humanevalplus' }],
  },
  alfworld: {
    description: '本项目使用 ALFWorld 交互环境。',
    links: [{ label: 'ALFWorld 官方项目', href: 'https://github.com/alfworld/alfworld' }],
  },
  topbench3: {
    description: '本实验使用 TOP-R 官方发布的 TOP-Bench v3 题目。',
    links: [{ label: 'TOP-Bench v3（TOP-R）', href: 'https://github.com/1Ponder/TOP-R' }],
  },
  'video-mme-v2': {
    description: '本实验使用 Video-MME-v2 的抽样题目。',
    links: [{ label: 'Video-MME-v2 官方项目', href: 'https://github.com/MME-Benchmarks/Video-MME-v2' }],
  },
  'arxivmath-trilingual': {
    description: '本实验使用 ArXivMath 2026 年 9 月版，开展中、日、英三语对照。',
    links: [{ label: 'ArXivMath · 2026 年 9 月', href: 'https://huggingface.co/datasets/MathArena/arxivmath-0926' }],
  },
  collaborative: {
    description: '来源：collaborative10 批次评分报告。只展示场景标识与评测判定。',
    links: [{ label: '本项目协作实验归档', href: `${projectData}/collaborative/mixed-models/results.json` }],
  },
  'model-duel': {
    description: '本项目按 15×15 空棋盘规则生成模型对战棋谱。',
    links: [{ label: '本项目模型对战棋谱', href: `${projectData}/gomoku/matchups/results.json` }],
  },
  'effort-duel': {
    description: '本项目固定 GPT 6.1 Sol，生成 Low、High、Ultra 两两对战棋谱。',
    links: [{ label: '本项目思考深度对战棋谱', href: `${projectData}/gomoku/gpt-6.1-sol/results.json` }],
  },
  'language-prompts': {
    description: '本实验使用项目自编的中英组合数学题。',
    links: [{ label: '本项目中英数学题实验归档', href: `${projectData}/bilingual-math/gpt-6.1-sol/results.json` }],
  },
};
