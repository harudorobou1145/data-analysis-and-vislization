import { useState } from 'react';
import { Alert, FormControl, InputLabel, MenuItem, Select, Tab, Tabs, ToggleButton, ToggleButtonGroup, useMediaQuery } from '@mui/material';
import type { EChartsOption } from 'echarts';
import { Chart } from './Chart';
import { format } from './data';
import type { Group, Mode, Row } from './data';
import { byCondition, distribution, tokenComposition } from './humaneval-data';

type Metric = 'total' | 'reasoning' | 'output';
const metricLabels = { total: '总 Token', reasoning: '推理 Token', output: '输出 Token' };
const base = {
  animationDuration: 220,
  textStyle: { fontFamily: 'DM Sans Variable, Microsoft YaHei, sans-serif', color: '#637381', fontSize: 11 },
  tooltip: { trigger: 'item', confine: true, renderMode: 'richText' },
} satisfies EChartsOption;
const compact = (n: number) => new Intl.NumberFormat('zh-CN', { notation: 'compact', maximumFractionDigits: 1 }).format(n);
const conditionName = (g: Group) => g.label.replace('GPT 6.1 Sol', 'Sol High').replace('GPT 6 Luna', 'Luna High').replace('DeepSeek Flash', 'DeepSeek High');

function boxes(rows: Row[], mode: Mode, groups: Group[], metric: Metric | 'seconds', log: boolean, showLabels: boolean): EChartsOption {
  const conditions = byCondition(rows, mode, groups);
  const stats = conditions.map(({ rows }) => distribution(rows.map(r => log && r[metric] !== null && r[metric]! <= 0 ? null : r[metric])));
  const items = stats.flatMap((s, i) => s ? [{ value: [i, s.low, s.q1, s.median, s.q3, s.high], stats: s, condition: conditionName(groups[i]), itemStyle: { color: groups[i].color + '38', borderColor: groups[i].color, borderWidth: 1.6 } }] : []);
  const outliers = conditions.flatMap(({ group, rows }, i) => rows.flatMap(row => {
    const value = row[metric], s = stats[i];
    return value !== null && s && (!log || value > 0) && (value < s.low || value > s.high) ? [{ value: [value, i], row, condition: conditionName(group), itemStyle: { color: group.color, opacity: .65 } }] : [];
  }));
  const unit = metric === 'seconds' ? '秒' : 'Token';
  return {
    ...base,
    grid: { left: showLabels ? 82 : 12, right: 18, top: 17, bottom: 43 },
    xAxis: { type: log ? 'log' : 'value', ...(log ? {} : { min: 0 }), name: unit, nameLocation: 'middle', nameGap: 27, splitNumber: 3, axisLabel: { formatter: compact }, splitLine: { lineStyle: { color: '#E9EDF3', type: 'dashed' } } },
    yAxis: { type: 'category', inverse: true, data: groups.map(conditionName), axisLabel: { show: showLabels, fontSize: 11 }, axisTick: { show: false }, axisLine: { show: false } },
    tooltip: { ...base.tooltip, formatter: value => {
      const p = value as unknown as { data: { stats?: NonNullable<ReturnType<typeof distribution>>; row?: Row; condition: string } };
      const { stats: s, row, condition } = p.data;
      return s ? `${condition}\n有效样本 n=${s.n}\n均值 ${format(s.mean)} ${unit}\n中位数 ${format(s.median)} ${unit}\nQ1 / Q3：${format(s.q1)} / ${format(s.q3)}\n须：${format(s.low)} — ${format(s.high)}\n离群观测 ${s.outliers.length} 条`
        : `${row?.task} · ${condition}\n真实离群观测：${format(row?.[metric] ?? null)} ${unit}`;
    } },
    series: [
      { type: 'boxplot', layout: 'horizontal', dimensions: ['condition', 'low', 'q1', 'median', 'q3', 'high'], encode: { y: 0, x: [1, 2, 3, 4, 5] }, boxWidth: [13, 25], data: items },
      { type: 'scatter', symbolSize: 5, data: outliers },
    ],
  };
}

export function HumanResources({ rows, mode, groups, onTask }: { rows: Row[]; mode: Mode; groups: Group[]; onTask: (task: string) => void }) {
  const [tab, setTab] = useState(0);
  const [metric, setMetric] = useState<Metric>('total');
  const [log, setLog] = useState(false);
  const smallScreen = useMediaQuery('(max-width:600px)');
  const conditions = byCondition(rows, mode, groups);
  const omitted = rows.filter(r => r[metric] === null || r.seconds === null || (log && (r[metric]! <= 0 || r.seconds <= 0))).length;
  const scatter: EChartsOption = {
    ...base,
    grid: { left: 63, right: 22, top: 24, bottom: 54 },
    xAxis: { type: log ? 'log' : 'value', ...(log ? {} : { min: 0 }), name: metricLabels[metric], nameLocation: 'middle', nameGap: 32, axisLabel: { formatter: compact }, splitLine: { lineStyle: { color: '#EDF0F4', type: 'dashed' } } },
    yAxis: { type: log ? 'log' : 'value', ...(log ? {} : { min: 0 }), name: '耗时（秒）', axisLabel: { formatter: compact }, splitLine: { lineStyle: { color: '#EDF0F4', type: 'dashed' } } },
    tooltip: { ...base.tooltip, formatter: p => {
      const d = (p as unknown as { data: { row: Row; condition: string } }).data;
      return `${d.row.task} · ${d.condition}\n${metricLabels[metric]}：${format(d.row[metric], 0)}\n耗时：${format(d.row.seconds)} 秒\n工具调用：${format(d.row.toolCalls ?? null, 0)} 次\n官方评测：${d.row.score === 100 ? '通过' : d.row.score === 0 ? '未通过' : '缺测'}\n点击查看同题过程`;
    } },
    series: conditions.map(({ group, rows }) => ({
      type: 'scatter', name: group.label, symbolSize: (_value, p) => Math.min(18, 6 + Math.sqrt((p.data as unknown as { row: Row }).row.toolCalls ?? 0) * 2.2),
      data: rows.flatMap(row => row[metric] === null || row.seconds === null || (log && (row[metric]! <= 0 || row.seconds <= 0)) ? [] : [{
        value: [row[metric], row.seconds], row, condition: conditionName(group), itemStyle: { color: group.color, opacity: .63, borderColor: row.score === 0 ? '#D34558' : group.color, borderWidth: row.score === 0 ? 2 : 0 },
      }]),
      emphasis: { itemStyle: { opacity: 1, borderWidth: 2 } },
    })),
  };
  const composition = conditions.map(c => ({ ...c, stats: tokenComposition(c.rows) }));
  const parts = [
    { key: 'input', label: '输入', color: '#1877F2' }, { key: 'reasoning', label: '推理输出', color: '#8B5CC8' },
    { key: 'nonReasoning', label: '非推理输出', color: '#008A91' }, { key: 'output', label: '整体输出（未拆分）', color: '#7A8897' },
  ] as const;
  const compositionOption: EChartsOption = {
    ...base,
    grid: { left: 82, right: 28, top: 20, bottom: 40 },
    xAxis: { type: 'value', name: '平均 Token', nameLocation: 'middle', nameGap: 27, axisLabel: { formatter: compact }, splitLine: { lineStyle: { color: '#EDF0F4', type: 'dashed' } } },
    yAxis: { type: 'category', inverse: true, data: groups.map(conditionName), axisTick: { show: false }, axisLine: { show: false } },
    tooltip: { ...base.tooltip, formatter: p => {
      const i = (p as { dataIndex: number }).dataIndex, c = composition[i];
      return `${conditionName(c.group)}\n共同有效输入／输出样本 n=${c.stats.n}\n${parts.filter(part => c.stats[part.key] !== null).map(part => `${part.label}：${format(c.stats[part.key], 0)}`).join('\n')}\n合计：${format(c.stats.total, 0)} Token\n推理用量可拆分：${c.stats.reasoningKnown}/${c.stats.n}`;
    } },
    series: parts.map(part => ({ type: 'bar', stack: 'tokens', name: part.label, barMaxWidth: 25, itemStyle: { color: part.color }, data: composition.map(c => c.stats[part.key]) })),
  };
  return <>
    <Tabs value={tab} onChange={(_, value: number) => setTab(value)} variant="scrollable" scrollButtons="auto" aria-label="资源分析视图" className="he-resource-tabs">
      {['消耗分布', '多维关联', 'Token 构成'].map(label => <Tab key={label} label={label} />)}
    </Tabs>
    {tab !== 2 && <div className="toolbar-controls he-resource-controls">
      <FormControl size="small"><InputLabel id="he-token-label">Token 指标</InputLabel><Select labelId="he-token-label" label="Token 指标" value={metric} onChange={e => setMetric(e.target.value)}>
        {Object.entries(metricLabels).map(([key, label]) => <MenuItem key={key} value={key}>{label}</MenuItem>)}
      </Select></FormControl>
      <ToggleButtonGroup className="chart-view-toggle" size="small" exclusive value={log ? 'log' : 'linear'} onChange={(_, value: string | null) => value && setLog(value === 'log')} aria-label="资源坐标尺度"><ToggleButton value="linear">线性</ToggleButton><ToggleButton value="log">对数</ToggleButton></ToggleButtonGroup>
    </div>}
    {!rows.length ? <Alert severity="info" sx={{ m: 2 }}>当前没有可比较的实验记录。</Alert> : tab === 0 ? <>
      <div className="he-box-grid"><div><h4>{metricLabels[metric]}</h4><Chart option={boxes(rows, mode, groups, metric, log, true)} label={`${metricLabels[metric]}横向箱线图`} height={240} /></div><div><h4>任务耗时</h4><Chart option={boxes(rows, mode, groups, 'seconds', log, smallScreen)} label="任务耗时横向箱线图" height={240} /></div></div>
      <p className="he-caption">箱体为 Q1—Q3；中线为中位数；须止于 1.5×IQR 内的实际观测，圆点为真实离群值。</p>
      <div className="he-sample-list">{conditions.map(c => <span key={c.group.key}>{conditionName(c.group)}：Token n={c.rows.filter(r => r[metric] !== null && (!log || r[metric]! > 0)).length} / 耗时 n={c.rows.filter(r => r.seconds !== null && (!log || r.seconds > 0)).length}</span>)}</div>
      {log && <p className="he-caption">对数坐标仅绘制正值；零值与缺失值不替换为任意小数。</p>}
    </> : tab === 1 ? <>
      <div className="he-mini-legend">{groups.map(g => <span key={g.key}><i style={{ background: g.color }} />{conditionName(g)}</span>)}<span><i className="he-failed-point" />官方未通过</span></div>
      <Chart option={scatter} label="Token、耗时与工具调用次数联合散点图" height={280} onEvents={{ click: event => {
        const row = (event as { data?: { row?: Row } }).data?.row; if (row) onTask(row.task);
      } }} />
      <p className="he-caption">每点一次真实运行，大小编码工具调用次数。有效点 {rows.length - omitted}/{rows.length}；点击选题联动过程图。</p>
    </> : <>
      <div className="he-mini-legend">{parts.filter(p => composition.some(c => c.stats[p.key] !== null)).map(p => <span key={p.key}><i style={{ background: p.color }} />{p.label}</span>)}</div>
      <Chart option={compositionOption} label="平均 Token 消耗构成" height={240} />
      <div className="he-sample-list">{composition.map(c => <span key={c.group.key}>{conditionName(c.group)}：同一分母 n={c.stats.n}；推理可拆分 {c.stats.reasoningKnown}/{c.stats.n}{c.stats.split ? '' : '（不补零，展示整体输出）'}</span>)}</div>
      <p className="he-caption">非推理输出＝输出−推理；总量不再次叠加推理。各条件内部所有组成均基于相同输入／输出有效样本。</p>
    </>}
  </>;
}
