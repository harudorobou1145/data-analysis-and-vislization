import { IconButton, Tooltip } from '@mui/material';
import { ArrowRight, UsersRound } from 'lucide-react';
import type { EChartsOption } from 'echarts';
import { Chart } from './Chart';
import { FootnoteReference } from './PageFootnotes';
import { ChartLegend, followChartCard } from './DetailCharts';
import { collaborativeConfigKeys, collaborativeConfigLabel, commonScenarioIds } from './collaborative-data';
import type { Mode } from './data';
import results from '../../../data/processed/collaborative/mixed-models/results.json';

export function CollaborativeOverview({ mode }: { mode: Mode }) {
  const configs = collaborativeConfigKeys[mode];
  const common = commonScenarioIds(configs.map(key => results[key]));
  const href = `#${new URLSearchParams({ mode, dataset: 'collaborative' })}`;
  const conditions = [
    { key: 'control', name: '正常协作', color: '#1877F2' },
    { key: 'test', name: '受扰协作', color: '#D47716' },
  ] as const;
  const option: EChartsOption = {
    textStyle: { fontFamily: 'DM Sans Variable, Microsoft YaHei, sans-serif', color: '#637381', fontSize: 11 },
    grid: { left: 48, right: 24, top: 28, bottom: 42 },
    tooltip: { trigger: 'axis', confine: true, renderMode: 'richText', valueFormatter: value => `${Number(value).toFixed(1)}%` },
    xAxis: { type: 'category', data: configs.map(key => collaborativeConfigLabel(key, mode).replace(/ (Sol|Luna|Flash)$/, '\n$1')), axisTick: { show: false }, axisLabel: { interval: 0, fontSize: 11 }, axisLine: { lineStyle: { color: '#DFE5EC' } } },
    yAxis: { type: 'value', min: 0, max: 100, interval: 25, name: '%', splitLine: { lineStyle: { type: 'dashed', color: '#EDF0F3' } } },
    series: conditions.map(condition => ({
      name: condition.name, type: 'bar', barMaxWidth: 24,
      itemStyle: { color: condition.color, borderRadius: [3, 3, 0, 0] },
      data: configs.map(key => common.size ? results[key].filter(row => common.has(row.id) && row[condition.key]).length * 100 / common.size : null),
    })),
  };
  return <section className="dataset-card chart-panel" data-navigable onClick={event => followChartCard(event, href)}>
    <div className="dataset-card-heading">
      <div className="dataset-icon"><UsersRound size={20} aria-hidden="true" /></div>
      <div><h3><a href={href}>协作实验</a><FootnoteReference text="交互协作 · 共同场景通过率 (%)" /></h3></div>
      <Tooltip title="查看协作实验"><IconButton component="a" href={href} aria-label="查看协作实验"><ArrowRight size={19} /></IconButton></Tooltip>
    </div>
    <ChartLegend title="协作实验" shape="bar" items={conditions} />
    <Chart option={option} label="协作实验正常与受扰协作的通过率比较" height={218} />
    <div className="dataset-card-footer"><span>{results[configs[0]].length} 个场景 · {common.size} 个三组共同有效场景</span><span>先通过独做门槛</span></div>
  </section>;
}
