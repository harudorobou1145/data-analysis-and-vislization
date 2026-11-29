import { useEffect, useRef, useState } from 'react';
import { Box, Button, MenuItem, TextField, ToggleButton, ToggleButtonGroup, Table, TableBody, TableCell, TableContainer, TableHead, TableRow } from '@mui/material';
import { ArrowLeft, ArrowUpRight, ChevronRight } from 'lucide-react';
import type { EChartsOption } from 'echarts';
import { Chart } from './Chart';
import { followChartCard, PageSections } from './DetailCharts';
import data from '../../../data/processed/video-mme-v2/gpt-6.1-sol/results.json';

export const videoMmeItem = { id: 'video-mme-v2', name: 'Video-MME-v2' };
const conditions = ['A', 'B', 'C', 'D'] as const;
const conditionLabels = { A: '仅字幕', B: '字幕＋策略', C: '字幕＋帧', D: '字幕＋帧＋策略' };
const colors = ['#547190', '#3C8B82', '#B46635', '#7469A1'];
const pairs = [['A', 'C'], ['B', 'D']] as const;
const charts = [['score', '四条件正确率'], ['time', '加帧后的耗时变化'], ['token', '加帧后的 Token 变化']] as const;
const categoryLabels: Record<string, string> = { 'Frame-Only': '画面细节', Change: '状态变化', 'Action & Motion': '动作与运动' };
const format = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 2 });
const signed = (value: number | null) => value === null ? '缺测' : `${value > 0 ? '+' : ''}${format.format(value)}`;
type Case = typeof data.cases[number];
type Metric = 'seconds' | 'input' | 'output' | 'total';

function cost(cases: Case[], before: 'A' | 'B', after: 'C' | 'D', metric: Metric) {
  const deltas = cases.flatMap(({ runs }) => {
    const base = runs[before][metric];
    const withFrames = runs[after][metric];
    return base === null || withFrames === null ? [] : [withFrames - base];
  });
  return { count: deltas.length, mean: deltas.length ? deltas.reduce((sum, delta) => sum + delta, 0) / deltas.length : null };
}

function bar(labels: readonly string[], values: (number | null)[], palette: string[], unit: string, percent = false): EChartsOption {
  return {
    aria: { enabled: true }, grid: { left: 16, right: 18, top: 28, bottom: 20, containLabel: true },
    tooltip: { trigger: 'axis', valueFormatter: value => value == null ? '缺测' : `${format.format(Number(value))}${unit}` },
    xAxis: { type: 'category', data: [...labels], axisLabel: { interval: 0 } },
    yAxis: { type: 'value', ...(percent && { min: 0, max: 100 }), axisLabel: { formatter: `{value}${unit}` } },
    series: [{ type: 'bar', barMaxWidth: 42, data: values.map((value, index) => ({ value, itemStyle: { color: palette[index % palette.length] } })) }],
  };
}

export default function VideoMmePage({ chartId, records, onBack }: { chartId?: string; records: boolean; onBack: () => void }) {
  const [batch, setBatch] = useState('all');
  const [category, setCategory] = useState('all');
  const [selectedId, setSelectedId] = useState('');
  const [token, setToken] = useState<Exclude<Metric, 'seconds'>>('input');
  const detailBack = useRef<HTMLAnchorElement>(null);
  const view = records ? 'records' : chartId;
  const lastChart = useRef(view);
  useEffect(() => {
    if (lastChart.current === view) return;
    lastChart.current = view;
    window.scrollTo({ top: 0, behavior: 'instant' });
    detailBack.current?.focus({ preventScroll: true });
  }, [view]);
  const categories = [...new Set(data.cases.map(item => item.category))];
  const batchCases = data.cases.filter(item => batch === 'all' || item.batch === batch);
  const cases = batchCases.filter(item => category === 'all' || item.category === category);
  const example = cases.find(item => item.id === selectedId) ?? cases.find(item => item.runs.A.score < item.runs.C.score) ?? cases[0];
  const correct = conditions.map(condition => cases.filter(item => item.runs[condition].score === 1).length);
  const detail = charts.find(([id]) => id === chartId);
  const href = (chart?: string) => `#${new URLSearchParams({ mode: 'prompts', dataset: videoMmeItem.id, ...(chart && { chart }) })}`;
  const tokenLabels = { input: '输入 Token', output: '输出 Token', total: '总 Token' };
  const title = records ? 'Video-MME-v2 · 数据详情' : detail ? detail[1] : 'Video-MME-v2 · 视频问答';

  return <>
    {(detail || records) && <Button ref={detailBack} className="video-mme-detail-back" component="a" href={href()} startIcon={<ArrowLeft size={16} />}>返回视频问答</Button>}
    <div className="page-heading video-mme-heading"><div><div className="eyebrow">VIDEO-MME-V2</div><h1>{title}</h1><p>{data.model} · {data.effort} · {cases.length} 道同题 / {cases.length * 4} 次作答</p></div>
      {!detail && !records && <Button onClick={onBack} startIcon={<ArrowLeft size={16} />}>返回策略总览</Button>}
    </div>
    <Box className="toolbar-controls" sx={{ mb: 2, flexWrap: 'wrap' }}>
      <TextField select size="small" label="实验批次" value={batch} onChange={event => { setBatch(event.target.value); setCategory('all'); }} sx={{ minWidth: 135 }}>
        <MenuItem value="all">合并 30 题</MenuItem><MenuItem value="pilot">首批 20 题</MenuItem><MenuItem value="extension">新增 10 题</MenuItem>
      </TextField>
      <TextField select size="small" label="题型" value={category} onChange={event => setCategory(event.target.value)} sx={{ minWidth: 135 }}>
        <MenuItem value="all">全部题型</MenuItem>{categories.map(name => <MenuItem key={name} value={name}>{categoryLabels[name] ?? name}</MenuItem>)}
      </TextField>
    </Box>
    {!detail && !records && <div className="method-note"><p>四组都看同一份字幕。C／D 另外获得视频采样帧；B／D 另外收到策略提示：先定位相关证据，核对事件顺序、人物或物体及含糊细节，再对照选项，只输出答案字母。</p></div>}
    <VideoMmeSections detail={Boolean(detail) || records}>
      {!records && (detail ? [detail] : charts).map(([id, label]) => {
        const metric = id === 'time' ? 'seconds' : token;
        const costs = pairs.map(([before, after]) => cost(cases, before, after, metric));
        const unit = id === 'time' ? ' 秒' : '';
        return <section className="panel chart-panel" data-chart-section={id} data-navigable={detail ? undefined : ''} tabIndex={-1} key={id}
          onClick={detail ? undefined : event => followChartCard(event, href(id))}>
          <div className="panel-heading"><div>
            {detail ? null : <h2><a className="video-mme-chart-link" href={href(id)}>{label}<ArrowUpRight size={16} aria-hidden="true" /></a></h2>}
            <p>{id === 'score' ? '固定同一批题，按正确题数 / 作答题数计分' : `同题作差：加帧条件 − 无帧条件 · ${id === 'time' ? '请求耗时（秒）' : tokenLabels[token]}`}</p></div>
          </div>
          {detail && id === 'token' && <ToggleButtonGroup sx={{ mx: 'var(--chart-inline-inset)', mb: 1 }} size="small" exclusive value={token} aria-label="Token 口径" onChange={(_, value: typeof token | null) => { if (value) setToken(value); }}>
            {Object.entries(tokenLabels).map(([value, text]) => <ToggleButton key={value} value={value}>{text}</ToggleButton>)}
          </ToggleButtonGroup>}
          <Chart label={label} height={detail ? 420 : 192} option={id === 'score'
            ? bar(conditions, correct.map(count => count / cases.length * 100), colors, '%', true)
            : bar(['A → C', 'B → D'], costs.map(item => item.mean), colors.slice(1), unit)} />
          {detail && <div className="chart-analysis">
            {id === 'score' ? <><p>{conditions.map((condition, index) => `${condition} ${conditionLabels[condition]}：${correct[index]}/${cases.length}（${format.format(correct[index] / cases.length * 100)}%）`).join('；')}。</p>
              {pairs.map(([before, after]) => {
                const gains = cases.filter(item => item.runs[after].score > item.runs[before].score).length;
                const losses = cases.filter(item => item.runs[after].score < item.runs[before].score).length;
                const test = data.comparisons[`${before}_to_${after}` as 'A_to_C' | 'B_to_D'];
                return <p key={before}>{before} → {after}：{gains} 道由错变对，{losses} 道由对变错，净变化 {signed((gains - losses) / cases.length * 100)} 个百分点{batch === 'all' && category === 'all' && `；McNemar 双侧精确检验 p = ${test.mcnemar_exact_two_sided_p.toFixed(3)}`}。</p>;
              })}</> : <><p>{pairs.map(([before, after], index) => `${before} → ${after}：${signed(costs[index].mean)}${unit}（${costs[index].count}/${cases.length} 对）`).join('；')}。</p>
              <p>{id === 'time' ? '采用运行记录中的请求耗时，差值也包含推理与运行波动，不是单独的图像处理计时。' : '采用 API 记录的 Token，差值反映加帧后的整体请求变化，不等同于单独计量的图片 Token。'}缺测的配对不参与对应均值。</p></>}
          </div>}
        </section>;
      })}
      {records && example && <section className="panel chart-panel" data-chart-section="evidence" tabIndex={-1}>
        <div className="panel-heading"><div><h2>画面线索与逐题对照</h2><p>画面细节、状态变化、动作与运动是题目标签；采样帧不一定覆盖关键事件。</p></div></div>
        <Box sx={{ mx: 'var(--chart-inline-inset)', mb: 2 }}>
          <TextField select size="small" label="题目" value={example.id} onChange={event => setSelectedId(event.target.value)} sx={{ minWidth: 180 }}>
            {cases.map(item => <MenuItem key={item.id} value={item.id}>{item.id} · {categoryLabels[item.category] ?? item.category}</MenuItem>)}
          </TextField>
          <p lang="en">{example.question}</p>
          <p>题目标签：{categoryLabels[example.category] ?? example.category} / {example.skill}。参考答案：{example.expected}。</p>
          <p>C／D 实际提供 {example.frames.length} 帧，采样时间（秒）：{example.frames.map(value => format.format(value)).join('、')}。A／B 未收到画面。</p>
          <TableContainer><Table size="small" aria-label="四条件逐题作答"><TableHead><TableRow>
            {['条件', '选项', '判分', '耗时 (s)', '输入 Token', '总 Token'].map(text => <TableCell key={text}>{text}</TableCell>)}
          </TableRow></TableHead><TableBody>{conditions.map(condition => {
            const run = example.runs[condition];
            return <TableRow key={condition}><TableCell>{condition} · {conditionLabels[condition]}</TableCell><TableCell>{run.prediction}</TableCell><TableCell>{run.score ? '正确' : '错误'}</TableCell>
              {[run.seconds, run.input, run.total].map((value, index) => <TableCell key={index}>{value === null ? '缺测' : format.format(value)}</TableCell>)}
            </TableRow>;
          })}</TableBody></Table></TableContainer>
          <p>实验只记录选项字母，没有标注模型实际用了哪一帧、哪条视觉证据。由错变对也不能直接归因于某个画面。</p>
        </Box>
      </section>}
    </VideoMmeSections>
    {!detail && !records && <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 2 }}><Button component="a" href={`${href()}&view=records`} variant="outlined" endIcon={<ChevronRight size={16} />}>数据详情</Button></Box>}
  </>;
}

function VideoMmeSections({ detail, children }: { detail: boolean; children: import('react').ReactNode }) {
  return detail ? <div className="video-mme-chart-detail">{children}</div>
    : <PageSections items={charts}><div className="detail-chart-grid chart-preview-grid video-mme-chart-grid">{children}</div></PageSections>;
}