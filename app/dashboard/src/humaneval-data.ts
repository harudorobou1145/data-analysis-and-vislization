import { groupKey, mean } from './data.ts';
import type { Group, Mode, Row } from './data';

export const behavior = {
  read: { label: '读取', short: '读取', color: '#1877F2' },
  write: { label: '写入', short: '写入', color: '#8B5CC8' },
  command: { label: '执行命令', short: '命令', color: '#008A91' },
  other: { label: '其他工具', short: '其他', color: '#7A8897' },
  error: { label: '工具执行异常', short: '异常', color: '#D34558' },
};
export const trace = (row: Row) => row.toolTrace ?? [];
export const taskMatches = (row: Row, flag: string) => flag === 'all' || (flag === 'errors' ? trace(row).some(e => e.error === true)
  : flag === 'writes' ? trace(row).filter(e => e.kind === 'write').length > 1
    : flag === 'commands' ? trace(row).filter(e => e.kind === 'command').length > 1 : flag === 'failed' && row.score === 0);

export function distribution(values: (number | null | undefined)[]) {
  const sorted = values.filter((v): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0).sort((a, b) => a - b);
  if (!sorted.length) return null;
  const q = (p: number) => { const i = (sorted.length - 1) * p, lo = Math.floor(i); return sorted[lo] + (sorted[Math.ceil(i)] - sorted[lo]) * (i - lo); };
  const q1 = q(.25), median = q(.5), q3 = q(.75), iqr = q3 - q1;
  const inside = sorted.filter(v => v >= q1 - 1.5 * iqr && v <= q3 + 1.5 * iqr);
  return { n: sorted.length, mean: mean(sorted)!, q1, median, q3, low: inside[0], high: inside.at(-1)!, min: sorted[0], max: sorted.at(-1)!,
    outliers: sorted.filter(v => v < q1 - 1.5 * iqr || v > q3 + 1.5 * iqr) };
}

export function tokenComposition(rows: Row[]) {
  const paired = rows.filter(r => r.input !== null && r.output !== null && r.input >= 0 && r.output >= 0 && Number.isFinite(r.input) && Number.isFinite(r.output));
  const complete = paired.filter(r => r.reasoning !== null && Number.isFinite(r.reasoning) && r.reasoning >= 0 && r.reasoning <= r.output!);
  const split = paired.length > 0 && complete.length === paired.length;
  return { n: paired.length, reasoningKnown: complete.length, split,
    input: mean(paired.map(r => r.input)),
    reasoning: split ? mean(paired.map(r => r.reasoning)) : null,
    nonReasoning: split ? mean(paired.map(r => r.output! - r.reasoning!)) : null,
    output: split ? null : mean(paired.map(r => r.output)),
    total: mean(paired.map(r => r.input! + r.output!)),
  };
}

export function byCondition(rows: Row[], mode: Mode, groups: Group[]) {
  return groups.map(group => ({ group, rows: rows.filter(row => groupKey(row, mode) === group.key) }));
}

export const humanChartId = (id: string | null) => id && ['score', 'resources', 'process'].includes(id) ? id : undefined;
