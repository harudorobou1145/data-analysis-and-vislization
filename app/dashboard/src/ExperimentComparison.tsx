import { useMemo, useState } from 'react';
import { ToggleButton, ToggleButtonGroup } from '@mui/material';
import { ArrowUpRight, Clock3, Hash, Layers3 } from 'lucide-react';
import type { EChartsOption } from 'echarts';
import { Chart } from './Chart';
import { efficiencyFrontier, format, pairedMetrics } from './data';
import type { ComparisonMetric, Dataset, Group, Mode, Row } from './data';

const metricOptions = [
  { id: 'score', label: '评分', icon: Layers3 },
  { id: 'seconds', label: '耗时', icon: Clock3 },
  { id: 'total', label: '总 Token', icon: Hash },
] as const;
type Resource = Exclude<ComparisonMetric, 'score'>;

function displayMetric(value: number, metric: ComparisonMetric, dataset: Dataset) {
  if (metric === 'score') return dataset.max === 100 ? `${format(value, 1)}%` : `${format(value, 2)} 分`;
  if (metric === 'seconds') return `${format(value, 1)} 秒`;
  return format(value, 0);
}

export function ComparisonMatrix({ datasets, rows, mode, groups }: {
  datasets: Dataset[]; rows: Row[]; mode: Mode; groups: Group[];
}) {
  const [metric, setMetric] = useState<ComparisonMetric>('score');
  const matrices = useMemo(() => datasets.map(dataset => ({
    dataset,
    ...pairedMetrics(rows.filter(row => row.dataset === dataset.id), mode, groups, [metric]),
  })), [datasets, rows, mode, groups, metric]);

  return (
    <section className="panel comparison-stack" aria-labelledby="comparison-matrix-heading">
      <div className="panel-heading">
        <div>
          <h2 id="comparison-matrix-heading">数据集指标比较</h2>
          <p>各行按同题比较，显示有记录的条件。点击数据集查看图表。</p>
        </div>
        <ToggleButtonGroup className="metric-switch" size="small" exclusive value={metric} aria-label="比较矩阵指标"
          onChange={(_, value: ComparisonMetric | null) => { if (value) setMetric(value); }}>
          {metricOptions.map(({ id, label, icon: Icon }) => (
            <ToggleButton key={id} value={id}><Icon size={14} aria-hidden="true" />{label}</ToggleButton>
          ))}
        </ToggleButtonGroup>
      </div>
      <div className="matrix-scroll" tabIndex={0} role="region" aria-labelledby="comparison-matrix-heading">
        <table className="comparison-matrix">
          <thead><tr>
            <th scope="col">数据集</th>
            {groups.map(group => <th key={group.key} scope="col"><i style={{ background: group.color }} />{group.label}</th>)}
          </tr></thead>
          <tbody>{matrices.map(({ dataset, conditions, taskCount }) => {
            const scale = metric === 'score' ? dataset.max : Math.max(1, ...conditions.map(condition => condition[metric] ?? 0));
            return (
              <tr key={dataset.id}>
                <th scope="row">
                  <a href={`#${new URLSearchParams({ mode, dataset: dataset.id })}`}>{dataset.name}<ArrowUpRight size={14} aria-hidden="true" /></a>
                  <small>{taskCount ? `${taskCount} 道题 · ${conditions.length}/${groups.length} 条件` : '暂无共同题目'}</small>
                </th>
                {groups.map(group => {
                  const value = conditions.find(condition => condition.group.key === group.key)?.[metric];
                  return (
                    <td key={group.key}>
                      {value == null ? <span className="matrix-missing">缺测</span> : <div className="matrix-value">
                        <strong>{displayMetric(value, metric, dataset)}</strong>
                        <div className="matrix-meter" aria-hidden="true">
                          <span style={{ width: `${Math.max(0, Math.min(1, value / scale)) * 100}%`, background: group.color }} />
                        </div>
                      </div>}
                    </td>
                  );
                })}
              </tr>
            );
          })}</tbody>
        </table>
      </div>
      <p className="comparison-caption" aria-live="polite">
        {metric === 'score' ? '每题先汇总重复作答，再对共同题目取平均。条长按该数据集满分计算。'
          : '每题先汇总重复作答，再对共同题目取中位数。每行最长的条代表该行最高消耗。'}
      </p>
    </section>
  );
}

export function CostQualityChart({ rows, dataset, mode, groups, preview }: {
  rows: Row[]; dataset: Dataset; mode: Mode; groups: Group[]; preview: boolean;
}) {
  const [metric, setMetric] = useState<Resource>('seconds');
  const { taskCount, conditions } = pairedMetrics(rows, mode, groups, ['score', metric]);
  const points = conditions.flatMap(({ group, score, [metric]: cost }) =>
    cost === null || score === null ? [] : [{ group, cost, score }]);
  const frontier = efficiencyFrontier(points);
  const axisName = metric === 'seconds' ? '耗时（秒）' : '总 Token';
  const scoreUnit = dataset.max === 100 ? '%' : ' 分';
  const option: EChartsOption = {
    grid: { top: 24, right: 25, bottom: 52, left: 55 },
    animationDuration: 260,
    tooltip: { trigger: 'item', confine: true, renderMode: 'richText' },
    xAxis: {
      type: 'value', name: axisName, nameLocation: 'middle', nameGap: 32, min: 0, splitNumber: 4,
      axisLabel: { color: '#495970', hideOverlap: true, formatter: value => Intl.NumberFormat('zh-CN', { notation: 'compact' }).format(value) },
      splitLine: { show: true, lineStyle: { color: '#e2e8f1', type: 'dashed' } },
    },
    yAxis: {
      type: 'value', name: dataset.metric, min: 0, max: dataset.max, splitNumber: 4,
      axisLabel: { color: '#495970', formatter: value => `${value}${dataset.max === 100 ? '%' : ''}` },
      splitLine: { lineStyle: { color: '#e2e8f1' } },
    },
    series: [
      {
        type: 'line', name: '效率前沿', silent: true, symbol: 'none',
        lineStyle: { color: '#596c85', width: 2, type: 'dashed' },
        data: frontier.map(({ cost, score }) => [cost, score]),
      },
      ...points.map(({ group, cost, score }, index) => ({
        type: 'scatter' as const, name: group.label, z: 3,
        symbol: ['circle', 'diamond', 'triangle'][index % 3], symbolSize: preview ? 12 : 19,
        itemStyle: { color: group.color, borderWidth: 2, borderColor: '#fff', opacity: 1 },
        tooltip: { formatter: () => `${group.label}\n${axisName} ${format(cost, metric === 'seconds' ? 1 : 0)}\n${dataset.metric} ${format(score)}${scoreUnit}` },
        data: [[cost, score]],
      })),
    ],
  };

  return <div className="cost-quality">
    {!preview && <ToggleButtonGroup className="metric-switch" size="small" exclusive value={metric} aria-label="成本指标"
      onChange={(_, value: Resource | null) => { if (value) setMetric(value); }}>
      {metricOptions.slice(1).map(({ id, label, icon: Icon }) => (
        <ToggleButton key={id} value={id}><Icon size={14} aria-hidden="true" />{label}</ToggleButton>
      ))}
    </ToggleButtonGroup>}
    {points.length ? <>
      <Chart option={option} label={`${dataset.metric}与${axisName}，${taskCount} 道匹配题目`} height={preview ? 185 : 320} />
      <div className="cost-condition-list" aria-label="成本与评分数值">
        {points.map(point => (
          <div key={point.group.key}>
            <strong><i style={{ background: point.group.color }} />{point.group.label}</strong>
            <span>{displayMetric(point.score, 'score', dataset)} · {displayMetric(point.cost, metric, dataset)}{metric === 'total' ? ' Token' : ''}</span>
            {!preview && points.length > 1 && frontier.includes(point) && <small>效率前沿</small>}
          </div>
        ))}
      </div>
      <p className="comparison-caption">{taskCount} 道共同题目 · {points.length}/{groups.length} 个条件有可比记录</p>
    </> : <p className="chart-empty">当前筛选没有同时记录评分与此项成本的匹配题目。</p>}
  </div>;
}
