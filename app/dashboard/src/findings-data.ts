import type { Data, Mode, Row } from './data';

type Metric = 'score' | 'seconds' | 'total';
const valid = (value: number | null): value is number => value !== null && Number.isFinite(value) && value >= 0;
const average = (values: number[]) => values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;

// Keep initial outcomes separate from pilots and later repair attempts.
export function formalRows(data: Data, dataset: string) {
  const phase = ['humanevalplus', 'alfworld'].includes(dataset) ? 'initial' : 'formal';
  return data.rows.filter(row => row.dataset === dataset && row.phase === phase);
}

export function summarizeComparison(rows: Row[], mode: Mode, keys: string[]) {
  const selected = rows.filter(row => mode === 'depth'
    ? row.model === 'gpt-6.1-sol' && keys.includes(row.effort)
    : row.effort === 'high' && keys.includes(row.model));
  const byGroup = new Map(keys.map(key => [key, new Map<string, Row[]>()]));
  for (const row of selected) {
    const tasks = byGroup.get(mode === 'depth' ? row.effort : row.model)!;
    tasks.set(row.task, [...(tasks.get(row.task) ?? []), row]);
  }
  const available = (key: string, task: string, metric: Metric) =>
    (byGroup.get(key)?.get(task) ?? []).map(row => row[metric]).filter(valid);
  const scoreTasks = keys.length ? [...(byGroup.get(keys[0])?.keys() ?? [])]
    .filter(task => keys.every(key => available(key, task, 'score').length > 0)) : [];
  // Resource comparisons use their own complete cohort within the scored tasks.
  const cohorts = Object.fromEntries((['score', 'seconds', 'total'] as const).map(metric => [metric,
    scoreTasks.filter(task => keys.every(key => available(key, task, metric).length > 0)),
  ])) as Record<Metric, string[]>;
  return {
    counts: { score: cohorts.score.length, seconds: cohorts.seconds.length, total: cohorts.total.length },
    groups: keys.map(key => ({ key, ...Object.fromEntries((['score', 'seconds', 'total'] as const).map(metric => [metric,
      average(cohorts[metric].map(task => average(available(key, task, metric))!)),
    ])) as Record<Metric, number | null> })),
  };
}
