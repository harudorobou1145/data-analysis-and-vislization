import { DatasetSourceReference } from './DatasetSourceReference';
import { useEffect, useRef, useState } from 'react';
import { Box, Button, IconButton, ListItemButton, MenuItem, Select, ToggleButton, ToggleButtonGroup, Tooltip, Table, TableBody, TableCell, TableContainer, TableHead, TableRow } from '@mui/material';
import { ArrowDownToLine, ArrowLeft, ArrowRight, ArrowUpRight, BarChart3, ChevronRight, Clock3, Film, Grid2X2, Hash, RotateCcw, SlidersHorizontal } from 'lucide-react';
import type { EChartsOption } from 'echarts';
import { Chart } from './Chart';
import { FootnoteReference } from './PageFootnotes';
import { ChartLegend, followChartCard } from './DetailCharts';
import { ChartTaskSelect } from './ChartTaskSelect';
import { ContextSection } from './ContextSection';
import { downloadCsv } from './csv';
import { mean, median, modelNames } from './data';
import sourceData from '../../../data/processed/video-mme-v2/gpt-6.1-sol/results.json';

const data = { ...sourceData, cases: sourceData.cases.map((item, index) => ({ ...item, id: String(index + 1) })) };

export const videoMmeItem = { id: 'video-mme-v2', name: 'Video-MME-v2' };
const conditions = ['A', 'B', 'C', 'D'] as const;
const conditionLabels = { A: '仅字幕', B: '字幕＋策略', C: '字幕＋帧', D: '字幕＋帧＋策略' };
const colors = ['#1877F2', '#118D57', '#D47716', '#8E5CD9'];
const pairs = [['A', 'C'], ['B', 'D']] as const;
const charts = [['score', '四条件正确率', BarChart3], ['time', '加帧后的耗时变化', Clock3], ['token', '加帧后的 Token 变化', Hash]] as const;
const categoryLabels: Record<string, string> = { 'Frame-Only': '画面细节', Change: '状态变化', 'Action & Motion': '动作与运动' };
const format = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 2 });
const signed = (value: number | null) => value === null ? '缺测' : `${value > 0 ? '+' : ''}${format.format(value)}`;
const href = (chart?: string) => `#${new URLSearchParams({ mode: 'prompts', dataset: videoMmeItem.id, ...(chart && { chart }) })}`;
const conditionLegend = conditions.map((condition, index) => ({ name: `${condition} · ${conditionLabels[condition]}`, color: colors[index] }));
const pairLegend = pairs.map(([before, after], index) => ({ name: `${before} → ${after} · ${index === 0 ? '无策略' : '有策略'}`, color: colors[index] }));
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

function exportVideoMme(cases: Case[], label: string) {
  downloadCsv(cases.flatMap(item => conditions.map(condition => {
    const run = item.runs[condition];
    return {
      task_id: item.id,
      batch: item.batch,
      category: item.category,
      skill: item.skill,
      condition,
      condition_label: conditionLabels[condition],
      prediction: run.prediction,
      score: run.score,
      seconds: run.seconds,
      input_tokens: run.input,
      output_tokens: run.output,
      total_tokens: run.total,
      frame_count: item.frames.length,
    };
  })), `video-mme-v2-${label}-${cases.length}-cases`);
}

function bar(labels: readonly string[], values: (number | null)[], palette: string[], unit: string, percent = false): EChartsOption {
  return {
    aria: { enabled: true },
    textStyle: { fontFamily: 'DM Sans Variable, Microsoft YaHei, sans-serif', color: '#637381', fontSize: 11 },
    grid: { left: 48, right: 24, top: 28, bottom: 40 },
    tooltip: { trigger: 'axis', confine: true, renderMode: 'richText', valueFormatter: value => value == null ? '缺测' : `${format.format(Number(value))}${unit}` },
    xAxis: { type: 'category', data: [...labels], axisLabel: { interval: 0, fontSize: 11 }, axisTick: { show: false }, axisLine: { lineStyle: { color: '#DFE5EC' } } },
    yAxis: { type: 'value', ...(percent && { min: 0, max: 100 }), splitLine: { lineStyle: { type: 'dashed', color: '#EDF0F3' } }, axisLabel: { formatter: `{value}${unit}` } },
    series: [{ type: 'bar', barMaxWidth: 34, itemStyle: { borderRadius: [4, 4, 0, 0] },
      label: { show: true, position: 'top', color: '#1c252e', fontSize: 12, formatter: params => params.value == null ? '' : `${format.format(Number(params.value))}${unit}` },
      data: values.map((value, index) => ({ value, label: { position: value !== null && value < 0 ? 'bottom' : 'top' }, itemStyle: { color: palette[index % palette.length], borderRadius: value !== null && value < 0 ? [0, 0, 4, 4] : [4, 4, 0, 0] } })) }],
  };
}

export function VideoMmeOverview() {
  return <section className="dataset-card chart-panel" data-navigable onClick={event => followChartCard(event, href())}>
    <div className="dataset-card-heading"><div className="dataset-icon"><Film size={20} aria-hidden="true" /></div>
      <div><h3><a href={href()}>Video-MME-v2</a><FootnoteReference text="视频问答 · 字幕、帧与策略提示" /></h3></div>
      <Tooltip title="查看视频问答"><IconButton component="a" href={href()} aria-label="查看视频问答"><ArrowRight size={19} /></IconButton></Tooltip>
    </div>
    <ChartLegend title="视频问答实验条件" shape="bar" items={conditionLegend} />
    <Chart label="Video-MME-v2 四条件正确率" height={218} option={bar(conditions, conditions.map(condition => data.cases.filter(item => item.runs[condition].score === 1).length / data.cases.length * 100), colors, '%', true)} />
    <div className="dataset-card-footer"><span>{data.cases.length} 道同题 · {data.cases.length * conditions.length} 次作答</span><span className="complete-text">四条件配对完整</span></div>
  </section>;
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
  const runs = cases.flatMap(item => conditions.map(condition => item.runs[condition]));
  const example = cases.find(item => item.id === selectedId) ?? cases.find(item => item.runs.A.score < item.runs.C.score) ?? cases[0];
  const correct = conditions.map(condition => cases.filter(item => item.runs[condition].score === 1).length);
  const detail = charts.find(([id]) => id === chartId);
  const tokenLabels = { input: '输入 Token', output: '输出 Token', total: '总 Token' };
  const title = records ? 'Video-MME-v2 · 数据详情' : detail ? detail[1] : 'Video-MME-v2';
  const medianTime = median(runs.map(run => run.seconds));
  const averageTokens = mean(runs.map(run => run.total));
  const reset = () => { setBatch('all'); setCategory('all'); setSelectedId(''); setToken('input'); };
  const exportLabel = [batch, category].filter(value => value !== 'all').join('-') || 'all';

  return <div className="video-mme-page">
    <div className="page-heading video-mme-heading"><div><h1>{title}<DatasetSourceReference datasetId="video-mme-v2" /></h1><p>{modelNames[data.model] ?? data.model} · {data.effort === 'high' ? 'High' : data.effort} · 字幕、帧与策略提示</p></div>
      <Button variant="outlined" className="export-button" startIcon={<ArrowDownToLine size={17} />} onClick={() => exportVideoMme(cases, exportLabel)} disabled={!cases.length}>导出当前数据</Button>
    </div>
    {!records && <ContextSection title="实验内容说明">
      <p>在同一批视频问答题上比较四种条件：A 仅字幕，B 字幕＋策略，C 字幕＋采样帧，D 字幕＋采样帧＋策略，观察正确率、请求耗时和 Token 消耗的变化。</p>
      <p>四组使用相同字幕。策略提示要求先定位证据，核对事件顺序、人物、物体及含糊细节，再对照选项，只输出答案字母。加帧变化分别按 A → C、B → D 同题作差，缺测配对不计入均值。</p>
    </ContextSection>}
    <div className="detail-controls">
      {(detail || records) ? <Button ref={detailBack} component="a" href={href()} startIcon={<ArrowLeft size={16} />}>返回视频问答</Button>
        : <Button onClick={onBack} startIcon={<ArrowLeft size={16} />}>比较总览</Button>}
      <div className="toolbar-controls" aria-label="视频问答筛选">
        <SlidersHorizontal size={17} aria-hidden="true" />
        <Select size="small" value={batch} onChange={event => { setBatch(event.target.value); setCategory('all'); }} inputProps={{ 'aria-label': '实验批次' }}>
          <MenuItem value="all">全部批次 · 30 题</MenuItem><MenuItem value="pilot">首批 20 题</MenuItem><MenuItem value="extension">新增 10 题</MenuItem>
        </Select>
        <Select size="small" value={category} onChange={event => setCategory(event.target.value)} inputProps={{ 'aria-label': '题型' }}>
          <MenuItem value="all">全部题型</MenuItem>{categories.map(name => <MenuItem key={name} value={name}>{categoryLabels[name] ?? name}</MenuItem>)}
        </Select>
        <Tooltip title="重置筛选"><IconButton className="reset-button" aria-label="重置筛选" onClick={reset} size="small"><RotateCcw size={17} /></IconButton></Tooltip>
      </div>
    </div>
    <div className="summary-strip detail-summary" aria-label="视频问答当前数据摘要">
      <div><span>当前同题 / 题目总数</span><strong>{cases.length}<small>/ {data.cases.length}</small></strong></div>
      <div><span>有效评分 / 请求</span><strong>{runs.length}<small>/ {runs.length}</small></strong></div>
      <div><span>响应耗时中位数</span><strong>{medianTime === null ? '—' : medianTime.toFixed(1)}<small>秒</small></strong></div>
      <div><span>平均总 Token</span><strong>{averageTokens === null ? '—' : Math.round(averageTokens).toLocaleString('zh-CN')}<small>tokens</small></strong></div>
    </div>
    <div className={records ? 'chart-workspace chart-workspace-detail' : 'chart-workspace'}>
      {!records && <nav className="chart-navigation" aria-label="图表视图">
        <h2>图表视图</h2>
        <ListItemButton component="a" href={href()} className="chart-nav-item" selected={!detail} aria-current={!detail ? 'page' : undefined}><Grid2X2 size={17} aria-hidden="true" /><span>总览</span></ListItemButton>
        {charts.map(([id, label, Icon]) => <ListItemButton component="a" key={id} href={href(id)} className="chart-nav-item" selected={detail?.[0] === id} aria-current={detail?.[0] === id ? 'page' : undefined}><Icon size={17} aria-hidden="true" /><span>{label}</span></ListItemButton>)}
      </nav>}
      <div className="chart-results">
      <div className={detail || records ? 'video-mme-chart-detail' : 'detail-chart-grid chart-preview-grid'}>
      {!records && (detail ? [detail] : charts).map(([id, label]) => {
        const metric = id === 'time' ? 'seconds' : token;
        const costs = pairs.map(([before, after]) => cost(cases, before, after, metric));
        const unit = id === 'time' ? ' 秒' : '';
        return <section className="panel chart-panel" data-chart-section={id} data-navigable={detail ? undefined : ''} tabIndex={-1} key={id}
          aria-labelledby={`video-mme-${id}`} onClick={detail ? undefined : event => followChartCard(event, href(id))}>
          <div className="panel-heading"><div>
            <h3 id={`video-mme-${id}`}>{detail ? label : <a className="chart-card-link" href={href(id)}>{label}<ArrowUpRight size={16} aria-hidden="true" /></a>}<FootnoteReference text={id === 'score' ? '同题配对 · 正确题数 / 作答题数' : `同题作差：加帧条件 − 无帧条件 · ${id === 'time' ? '请求耗时（秒）' : tokenLabels[token]}`} /></h3></div>
          </div>
          <ChartLegend title={label} shape="bar" items={id === 'score' ? conditionLegend : pairLegend} />
          {detail && id === 'token' && <ToggleButtonGroup className="chart-view-toggle" sx={{ mx: 'var(--chart-inline-inset)', mt: 1 }} size="small" exclusive value={token} aria-label="Token 口径" onChange={(_, value: typeof token | null) => { if (value) setToken(value); }}>
            {Object.entries(tokenLabels).map(([value, text]) => <ToggleButton key={value} value={value}>{text}</ToggleButton>)}
          </ToggleButtonGroup>}
          {!cases.length ? <p className="chart-empty">当前筛选条件下没有可绘制的记录。</p> : <Chart label={label} height={detail ? 420 : 192} option={id === 'score'
            ? bar(conditions, correct.map(count => count / cases.length * 100), colors, '%', true)
            : bar(['A → C', 'B → D'], costs.map(item => item.mean), colors, unit)} />}
          {detail && cases.length > 0 && <div className="chart-analysis"><h4>图表分析</h4>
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
      {records && (example ? <section className="panel chart-panel" data-chart-section="evidence" tabIndex={-1}>
        <div className="panel-heading"><div><h3>画面线索与逐题对照<FootnoteReference text="画面细节、状态变化、动作与运动是题目标签；采样帧不一定覆盖关键事件。" /></h3></div></div>
        <div className="video-mme-record-content">
          <ChartTaskSelect tasks={cases.map(item => item.id)} value={example.id} onChange={setSelectedId} label="查看视频题目" />
          <p lang="en">{example.question}</p>
          <p>题目标签：{categoryLabels[example.category] ?? example.category} / {example.skill}。参考答案：{example.expected}。</p>
          <p>C／D 实际提供 {example.frames.length} 帧，采样时间（秒）：{example.frames.map(value => format.format(value)).join('、')}。A／B 未收到画面。</p>
          <TableContainer><Table size="small" aria-label="四条件逐题作答"><TableHead><TableRow>
            {['条件', '选项', '判分', '耗时 (s)', '输入 Token', '总 Token'].map(text => <TableCell key={text}>{text}</TableCell>)}
          </TableRow></TableHead><TableBody>{conditions.map(condition => {
            const run = example.runs[condition];
            return <TableRow key={condition}><TableCell>{condition} · {conditionLabels[condition]}</TableCell><TableCell>{run.prediction}</TableCell><TableCell><span className={`video-mme-result ${run.score ? 'is-correct' : 'is-incorrect'}`}>{run.score ? '正确' : '错误'}</span></TableCell>
              {[run.seconds, run.input, run.total].map((value, index) => <TableCell key={index}>{value === null ? '缺测' : format.format(value)}</TableCell>)}
            </TableRow>;
          })}</TableBody></Table></TableContainer>
          <p>实验只记录选项字母，没有标注模型实际用了哪一帧、哪条视觉证据。由错变对也不能直接归因于某个画面。</p>
        </div>
      </section> : <p className="chart-empty">当前筛选条件下没有题目。</p>)}
      </div>
      </div>
    </div>
    {!detail && !records && <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 2 }}><Button component="a" href={`${href()}&view=records`} variant="outlined" endIcon={<ChevronRight size={16} />}>数据详情</Button></Box>}
  </div>;
}
