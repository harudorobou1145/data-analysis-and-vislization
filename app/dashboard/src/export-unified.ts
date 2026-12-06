import type { Row } from './data';
import type { TopData, TopRun } from './topbench-data';
import gomokuMatchups from '../../../data/processed/gomoku/matchups/results.json';
import gomokuEffort from '../../../data/processed/gomoku/gpt-6.1-sol/results.json';
import connectFour from '../../../data/processed/connect-four/matchups/results.json';
import collaborative from '../../../data/processed/collaborative/mixed-models/results.json';
import video from '../../../data/processed/video-mme-v2/gpt-6.1-sol/results.json';
import arxiv from '../../../data/processed/arxivmath/gpt-6.1-sol/results.json';
import bilingual from '../../../data/processed/bilingual-math/gpt-6.1-sol/results.json';

const FORMAL = new Set(['subjective_60', 'wildbench', 'hss', 'humanevalplus', 'alfworld']);
const MODELS = new Set(['gpt-6.1-sol', 'gpt-6-luna', 'deepseek-flash']);

export const unionColumns = [
  'module', 'dataset', 'model', 'effort', 'task', 'strategy', 'difficulty', 'language',
  'condition', 'score', 'completed', 'leaked', 'seconds', 'input', 'output', 'total',
  'tool_calls', 'status', 'run_id', 'detail',
] as const;

type UnionRow = Record<(typeof unionColumns)[number], string | number>;

const emptyRow = (): UnionRow => Object.fromEntries(unionColumns.map(key => [key, ''])) as UnionRow;

const num = (value: number | null | undefined) => (value === null || value === undefined ? '' : value);
const bool = (value: boolean | null | undefined) => (value === true ? 'true' : value === false ? 'false' : '');

function fromRow(row: Row, module: string): UnionRow {
  const out = emptyRow();
  out.module = module;
  out.dataset = row.dataset;
  out.model = row.model;
  out.effort = row.effort;
  out.task = row.task;
  out.score = num(row.score);
  out.completed = bool(row.status === 'completed');
  out.seconds = num(row.seconds);
  out.input = num(row.input);
  out.output = num(row.output);
  out.total = num(row.total);
  out.tool_calls = num(row.toolCalls);
  out.status = row.status;
  out.run_id = row.id;
  out.detail = JSON.stringify({
    phase: row.phase, type: row.type, rawEffort: row.rawEffort, timestamp: row.timestamp,
    reasoning: row.reasoning, environmentSteps: row.environmentSteps, baseStatus: row.baseStatus,
    plusStatus: row.plusStatus,
  });
  return out;
}

type Game = {
  id: string | number; models: Record<string, string>; status: string; winner: string | null;
  line?: number[][]; issue?: string | null;
  turns: { seconds?: number; inputTokens?: number; outputTokens?: number }[];
};

function gameRows(games: Game[], module: string, dataset: string): UnionRow[] {
  return games.map(game => {
    const out = emptyRow();
    const turns = game.turns ?? [];
    const input = turns.reduce((sum, turn) => sum + (turn.inputTokens ?? 0), 0);
    const output = turns.reduce((sum, turn) => sum + (turn.outputTokens ?? 0), 0);
    out.module = module;
    out.dataset = dataset;
    out.model = Object.entries(game.models ?? {}).map(([side, model]) => `${side}:${model}`).join(' vs ');
    out.task = String(game.id);
    out.score = '';
    out.completed = 'true';
    out.seconds = turns.reduce((sum, turn) => sum + (turn.seconds ?? 0), 0).toFixed(3);
    out.input = input;
    out.output = output;
    out.total = input + output;
    out.status = game.status;
    out.run_id = `${dataset}:${game.id}`;
    out.detail = JSON.stringify({ winner: game.winner, line: game.line, turns: turns.length, issue: game.issue ?? null });
    return out;
  });
}

function topRows(data: TopData): UnionRow[] {
  return data.runs.map((run: TopRun) => {
    const out = emptyRow();
    out.module = '提示词策略';
    out.dataset = 'topbench3';
    out.model = run.model;
    out.effort = run.reasoning_effort;
    out.task = run.task_id;
    out.strategy = run.strategy;
    out.difficulty = run.difficulty;
    out.completed = bool(run.task_completed);
    out.leaked = bool(run.privacy_leaked);
    out.seconds = num(run.solver_duration_seconds);
    out.input = num(run.solver_input_tokens);
    out.output = num(run.solver_output_tokens);
    out.total = num(run.solver_total_tokens);
    out.tool_calls = num(run.tool_call_count);
    out.status = run.outcome;
    out.run_id = run.run_id;
    out.detail = JSON.stringify({
      domain: run.privacy_domain, judge_tokens: run.judge_total_tokens,
      judge_seconds: run.judge_duration_seconds, native_tool_calls: run.native_tool_call_count,
    });
    return out;
  });
}

function videoRows(): UnionRow[] {
  const out: UnionRow[] = [];
  for (const item of video.cases) {
    for (const [condition, run] of Object.entries(item.runs ?? {})) {
      const row = emptyRow();
      row.module = 'Video-MME';
      row.dataset = 'video-mme-v2';
      row.model = video.model;
      row.effort = video.effort;
      row.task = item.id;
      row.condition = condition;
      row.score = num(run.score);
      row.completed = 'true';
      row.seconds = num(run.seconds);
      row.input = num(run.input);
      row.output = num(run.output);
      row.total = num(run.total);
      row.status = 'scored';
      row.run_id = `${item.id}-${condition}`;
      row.detail = JSON.stringify({
        category: item.category, skill: item.skill, expected: item.expected,
        prediction: run.prediction, frames: (item.frames ?? []).length,
      });
      out.push(row);
    }
  }
  return out;
}

function arxivRows(): UnionRow[] {
  const out: UnionRow[] = [];
  for (const item of arxiv.cases) {
    for (const [language, response] of Object.entries(item.responses ?? {})) {
      const row = emptyRow();
      row.module = '语言对照';
      row.dataset = 'arxivmath';
      row.model = arxiv.model;
      row.effort = arxiv.effort;
      row.task = String(item.id);
      row.language = language;
      row.score = response.correct ? '1' : '0';
      row.completed = bool(response.answered);
      row.seconds = num(response.seconds);
      row.input = num(response.input_tokens);
      row.output = num(response.output_tokens);
      row.total = (response.input_tokens ?? 0) + (response.output_tokens ?? 0);
      row.status = 'scored';
      row.run_id = `${item.id}-${language}`;
      row.detail = JSON.stringify({ source: item.source });
      out.push(row);
    }
  }
  return out;
}

function bilingualRows(): UnionRow[] {
  return bilingual.map(item => {
    const row = emptyRow();
    row.module = '语言对照';
    row.dataset = 'bilingual-math';
    row.model = 'gpt-6.1-sol';
    row.effort = 'high';
    row.task = String(item.id);
    row.language = item.language;
    row.score = item.correct ? '1' : '0';
    row.completed = 'true';
    row.seconds = num(item.seconds);
    row.input = num(item.inputTokens);
    row.output = num(item.outputTokens);
    row.total = (item.inputTokens ?? 0) + (item.outputTokens ?? 0);
    row.status = item.status;
    row.run_id = `${item.id}-${item.language}`;
    row.detail = JSON.stringify({ category: item.category, expected: item.expected, prediction: item.prediction });
    return row;
  });
}

export function buildDepthRows(rows: Row[]): UnionRow[] {
  const base = rows.filter(row => row.model === 'gpt-6.1-sol'
    && ['low', 'high', 'ultra'].includes(row.effort) && FORMAL.has(row.dataset));
  const pilot = rows.filter(row => row.dataset === 'gsm8k' || row.dataset === 'mt_bench');
  return [
    ...base.map(row => fromRow(row, '思考深度')),
    ...pilot.map(row => fromRow(row, '思考深度')),
    ...gameRows(gomokuEffort.games as Game[], '五子棋', 'gomoku-effort-duel'),
  ];
}

export function buildModelRows(rows: Row[]): UnionRow[] {
  const base = rows.filter(row => row.effort === 'high' && MODELS.has(row.model) && FORMAL.has(row.dataset));
  const collabRows: UnionRow[] = [];
  for (const [candidate, items] of Object.entries(collaborative)) {
    for (const item of items) {
      const row = emptyRow();
      row.module = '协作实验';
      row.dataset = 'collaborative';
      row.model = candidate;
      row.task = item.id;
      row.score = item.test ? '1' : '0';
      row.completed = bool(item.eligible);
      row.status = item.eligible ? 'eligible' : 'ineligible';
      row.run_id = `${candidate}:${item.id}`;
      row.detail = JSON.stringify({ dimension: item.dimension, solo: item.solo, control: item.control, test: item.test });
      collabRows.push(row);
    }
  }
  return [
    ...base.map(row => fromRow(row, '不同模型')),
    ...gameRows(gomokuMatchups.games as Game[], '五子棋', 'gomoku'),
    ...gameRows(connectFour as Game[], '四子棋', 'connect-four'),
    ...collabRows,
  ];
}

export function buildPromptRows(top: TopData): UnionRow[] {
  return [...topRows(top), ...videoRows(), ...arxivRows(), ...bilingualRows()];
}

export function downloadUnion(rows: UnionRow[], name: string) {
  const escape = (value: unknown) => `"${String(value ?? '').replaceAll('"', '""')}"`;
  const csv = '\uFEFF' + [unionColumns.join(','), ...rows.map(row => unionColumns.map(key => escape(row[key])).join(','))].join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `${name}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}
