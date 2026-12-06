import { IconButton, Tooltip } from '@mui/material';
import { ArrowRight, ShieldCheck } from 'lucide-react';
import type { EChartsOption } from 'echarts';
import { Chart } from './Chart';
import { FootnoteReference } from './PageFootnotes';
import { commonCases, strategyInfo, summarize } from './topbench-data';
import type { TopData } from './topbench-data';

export function PromptOverview({ data, onOpen }: { data: TopData; onOpen: () => void }) {
  const cases = commonCases(data);
  const stats = summarize(data.runs, cases.map(c => c.task_id));
  const option: EChartsOption = {
    animationDuration: 240,
    textStyle: { fontFamily: 'DM Sans Variable, Microsoft YaHei, sans-serif', color: '#637381' },
    grid: { left: 48, right: 24, top: 28, bottom: 38 },
    tooltip: { trigger: 'axis', confine: true, renderMode: 'richText', valueFormatter: v => `${v}%` },
    xAxis: { type: 'category', data: stats.map(s => strategyInfo[s.strategy].short), axisTick: { show: false }, axisLine: { lineStyle: { color: '#DFE5EC' } } },
    yAxis: { type: 'value', min: 0, max: 100, name: '%', splitLine: { lineStyle: { type: 'dashed', color: '#EDF0F3' } } },
    series: [
      { type: 'bar', name: '完成率 CR（越高越好）', barMaxWidth: 26, itemStyle: { color: '#1877F2', borderRadius: [3, 3, 0, 0] }, data: stats.map(s => s.cr === null ? null : Number((s.cr * 100).toFixed(2))) },
      { type: 'bar', name: '泄漏率 LR（越低越好）', barMaxWidth: 26, itemStyle: { color: '#D69A3E', borderRadius: [3, 3, 0, 0] }, data: stats.map(s => s.lr === null ? null : Number((s.lr * 100).toFixed(2))) },
    ],
  };
  return <section className="dataset-card chart-panel" data-navigable><div className="dataset-card-heading"><div className="dataset-icon"><ShieldCheck size={21} /></div><div><h3>TOP-Bench v3<FootnoteReference text="提示词策略 · 任务完成与隐私泄漏" /></h3></div><Tooltip title="查看 TOP-Bench v3"><IconButton aria-label="查看 TOP-Bench v3" onClick={onOpen}><ArrowRight size={19} /></IconButton></Tooltip></div>
      <ul className="chart-legend" aria-label="TOP-Bench 结果图例">
        <li><span className="legend-mark bar" style={{ backgroundColor: '#1877F2' }} aria-hidden="true" />完成率 CR（越高越好）</li>
        <li><span className="legend-mark bar" style={{ backgroundColor: '#D69A3E' }} aria-hidden="true" />泄漏率 LR（越低越好）</li>
      </ul>
      <Chart option={option} label="TOP-Bench三种提示策略的完成率和泄漏率" height={218} />
      <div className="dataset-card-footer"><span>{cases.length} 道同题 · {data.runs.length} 组实验 · {data.requests.length} 次HTTP请求（含评分）</span><span className="complete-text">三策略配对完整</span></div>
    </section>;
}
