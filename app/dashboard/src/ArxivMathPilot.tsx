import { DatasetSourceReference } from './DatasetSourceReference';
import { useEffect, useRef, useState } from 'react';
import { Alert, Box, Button, Chip, IconButton, Tooltip, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, ToggleButton, ToggleButtonGroup } from '@mui/material';
import { ArrowDownToLine, ArrowLeft, ArrowRight, ArrowUpRight, ChevronRight, Clock3, Languages, Layers3 } from 'lucide-react';
import type { EChartsOption } from 'echarts';
import { Chart } from './Chart';
import { FootnoteReference } from './PageFootnotes';
import { ChartLegend, followChartCard } from './DetailCharts';
import { ContextSection } from './ContextSection';
import { downloadCsv } from './csv';
import { format, median } from './data';
import publishedResults from '../../../data/processed/arxivmath/gpt-6.1-sol/results.json';

export const arxivMathItem = { id: 'arxivmath-trilingual', name: '语言对照' };
export const arxivMathExclusionNote = '原抽样 10 道题，其中 1 道因英文和日语作答超时，已从三语对照中排除。';

const languages = [
  { key: 'zh', label: '中文', color: '#1757aa', tint: '#eaf2fd' },
  { key: 'ja', label: '日语', color: '#087167', tint: '#e5f5f0' },
  { key: 'en', label: '英文', color: '#69429a', tint: '#f1e9fa' },
] as const;
const tokenOptions = [
  ['total', '总量'], ['input', '输入'], ['output', '输出'],
] as const;
type Language = typeof languages[number]['key'];
type TokenMetric = typeof tokenOptions[number][0];
type Metric = 'seconds' | TokenMetric;
type Response = {
  answer?: string | null;
  answered?: boolean;
  correct: boolean | null;
  seconds: number | null;
  input_tokens?: number | null;
  output_tokens?: number | null;
  request_id?: string;
  note?: string;
};
type Task = {
  id: number;
  source: string;
  reference?: string;
  prompts?: Record<Language, string>;
  responses: Record<Language, Response>;
};
type PilotResults = { answer_count: number; planned_count: number; cases: Task[] };
const localResult = import.meta.env.DEV
  ? import.meta.glob<PilotResults>('./arxivmath-trilingual-results.json', { eager: true, import: 'default' })['./arxivmath-trilingual-results.json']
  : undefined;
const sourceResults = localResult?.cases.length ? localResult : publishedResults;

function hasAnswer({ answer, answered }: Response) {
  return answered ?? (answer != null);
}

// 原始第 35 题的英文和日语请求超时。按来源识别，兼容开发和发布数据的不同题号。
const includedCases = sourceResults.cases
  .filter(task => task.source !== '2609.28512')
  .map((task, index) => ({ ...task, id: index + 1 }));
const result: PilotResults = {
  cases: includedCases,
  answer_count: includedCases.flatMap(task => languages.filter(({ key }) => hasAnswer(task.responses[key]))).length,
  planned_count: includedCases.length * languages.length,
};

const overviewHref = `#${new URLSearchParams({ mode: 'prompts', dataset: arxivMathItem.id })}`;
const recordsHref = `${overviewHref}&view=records`;
const languageLegend = languages.map(({ label, color }) => ({ name: label, color }));

function languageScores(data: PilotResults) {
  const matched = data.cases.filter(task => languages.every(({ key }) => typeof task.responses[key].correct === 'boolean'));
  return { matched, correct: languages.map(({ key }) => matched.filter(task => task.responses[key].correct).length) };
}
function exportArxivMath(data: PilotResults) {
  downloadCsv(data.cases.flatMap(task => languages.map(({ key, label }) => {
    const response = task.responses[key];
    const input = response.input_tokens ?? null;
    const output = response.output_tokens ?? null;
    return {
      task_id: task.id,
      paper: task.source,
      language: key,
      language_label: label,
      answered: hasAnswer(response),
      correct: response.correct,
      seconds: response.seconds,
      input_tokens: input,
      output_tokens: output,
      total_tokens: input === null || output === null ? null : input + output,
    };
  })), `arxivmath-trilingual-${data.cases.length}-cases`);
}
function accuracyOption(data: PilotResults): EChartsOption {
  const { matched, correct } = languageScores(data);
  return {
    aria: { enabled: true },
    textStyle: { fontFamily: 'DM Sans Variable, Microsoft YaHei, sans-serif', color: '#637381', fontSize: 11 },
    grid: { left: 48, right: 24, top: 28, bottom: 38 },
    tooltip: { trigger: 'axis', confine: true, renderMode: 'richText', formatter: params => {
      const item = (Array.isArray(params) ? params[0] : params);
      return `${languages[item.dataIndex].label}：${correct[item.dataIndex]}/${matched.length} 题正确（${matched.length ? format(correct[item.dataIndex] / matched.length * 100) : '—'}%）`;
    } },
    xAxis: { type: 'category', data: languages.map(item => item.label), axisTick: { show: false }, axisLine: { show: false } },
    yAxis: { type: 'value', min: 0, max: 100, axisLabel: { formatter: '{value}%' }, splitLine: { lineStyle: { type: 'dashed', color: '#e3eaf1' } } },
    series: [{ type: 'bar', barMaxWidth: 34, label: { show: true, position: 'top', color: '#1c252e', formatter: params => `${correct[params.dataIndex]}/${matched.length}` },
      data: languages.map((item, index) => ({ value: matched.length ? correct[index] / matched.length * 100 : null, itemStyle: { color: item.color, borderRadius: [4, 4, 0, 0] } })) }],
  };
}

export function ArxivMathOverview() {
  const { matched } = languageScores(result);
  return <section className="dataset-card chart-panel" data-navigable onClick={event => followChartCard(event, overviewHref)}>
    <div className="dataset-card-heading"><div className="dataset-icon"><Languages size={20} aria-hidden="true" /></div>
      <div><h3><a href={overviewHref}>语言对照 · ArXivMath</a><FootnoteReference text={arxivMathExclusionNote} /></h3></div>
      <Tooltip title="查看语言对照"><IconButton component="a" href={overviewHref} aria-label="查看语言对照"><ArrowRight size={19} /></IconButton></Tooltip>
    </div>
    <ChartLegend title="提示语言" shape="bar" items={languageLegend} />
    <Chart option={accuracyOption(result)} label="三语共同判分题目的正确率" height={218} />
    <div className="dataset-card-footer"><span>{result.cases.length} 道题 · {result.answer_count}/{result.planned_count} 次作答</span><span>{matched.length} 道三语共同判分题目</span></div>
  </section>;
}

const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });

function metricValue(row: Response, metric: Metric): number | null {
  const input = row.input_tokens ?? null;
  const output = row.output_tokens ?? null;
  if (metric === 'seconds') return row.seconds;
  if (metric === 'input') return input;
  if (metric === 'output') return output;
  return input == null || output == null ? null : input + output;
}

function languageResources(cases: Task[], metric: Metric) {
  const rows = cases.map(task => ({
    id: String(task.id),
    values: languages.map(({ key }) => metricValue(task.responses[key], metric)),
  }));
  const matched = rows.filter(row => row.values.every(value => value !== null));
  return {
    rows,
    count: matched.length,
    medians: languages.map((_, index) => median(matched.map(row => row.values[index]))),
  };
}

export function summarizeArxivMath() {
  const { matched, correct } = languageScores(result);
  const time = languageResources(result.cases, 'seconds');
  const tokens = languageResources(result.cases, 'total');
  return {
    questions: result.cases.length,
    answered: result.answer_count,
    planned: result.planned_count,
    gradedQuestions: matched.length,
    changedQuestions: matched.filter(task => new Set(languages.map(({ key }) => task.responses[key].correct)).size > 1).length,
    timeQuestions: time.count,
    tokenQuestions: tokens.count,
    languages: languages.map(({ label }, index) => ({
      label,
      correct: correct[index],
      seconds: time.medians[index],
      tokens: tokens.medians[index],
    })),
  };
}

function metricLabel(value: number | null, metric: Metric) {
  if (value === null) return '缺测';
  return metric === 'seconds' ? `${format(value, 1)} 秒` : `${format(value, 0)} Token`;
}

function verdict(row: Response) {
  if (row.correct !== null) return row.correct ? '正确' : '错误';
  return hasAnswer(row) ? '待判分' : '缺测';
}

function ResourceChart({ cases, metric, title }: { cases: Task[]; metric: Metric; title: string }) {
  const { rows, count, medians } = languageResources(cases, metric);
  const isTime = metric === 'seconds';
  const unit = isTime ? '秒' : 'Token';
  const option: EChartsOption = {
    aria: { enabled: true },
    animationDuration: 400,
    grid: { left: 12, right: 18, top: 40, bottom: 34, containLabel: true },
    color: languages.map(({ color }) => color),
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow', shadowStyle: { color: 'rgba(23,87,170,0.06)' } },
      valueFormatter: value => value == null || value === '-' ? '缺测' : metricLabel(Number(value), metric),
    },
    xAxis: {
      type: 'category',
      name: '题号',
      nameLocation: 'middle',
      nameGap: 28,
      nameTextStyle: { color: '#506178' },
      data: rows.map(row => row.id),
      axisTick: { show: false },
      axisLine: { lineStyle: { color: '#aab9c9' } },
      axisLabel: { interval: 0, color: '#435469', fontSize: 11 },
    },
    yAxis: {
      type: 'value',
      min: 0,
      name: unit,
      nameGap: 12,
      nameTextStyle: { color: '#506178', fontSize: 11, lineHeight: 16 },
      splitNumber: 4,
      axisLabel: { color: '#435469', formatter: value => isTime ? format(Number(value), 0) : compact.format(Number(value)) },
      splitLine: { lineStyle: { color: '#d9e2ed', type: 'dashed' } },
    },
    series: languages.map(({ label, color }, index) => ({
      name: label,
      type: 'bar',
      barMaxWidth: 18,
      itemStyle: { color, borderRadius: [3, 3, 0, 0] },
      emphasis: { focus: 'series' },
      data: rows.map(row => row.values[index]),
    })),
  };

  return <Box>
    <Chart option={option} label={`${title}，按题号比较中文、日语和英文`} height={254} />
    <Box sx={{ mx: { xs: 1, sm: 2 }, p: 1.25, borderRadius: 1.25, bgcolor: '#f1f5fa' }}>
      <Box sx={{ color: 'text.secondary', fontSize: '0.75rem', mb: 0.75 }}>三语均有记录的 {count} 题 · 中位数</Box>
      <Box sx={{ display: 'flex', gap: '4px 16px', flexWrap: 'wrap', fontSize: '0.8rem' }}>
        {languages.map(({ key, label, color }, index) =>
          <Box key={key} component="span" sx={{ color, fontVariantNumeric: 'tabular-nums' }}>
            {label} <strong>{metricLabel(medians[index], metric)}</strong>
          </Box>
        )}
      </Box>
    </Box>
  </Box>;
}

function LanguageOverview({ result, entry, visible }: { result: PilotResults; entry: React.Ref<HTMLAnchorElement>; visible: boolean }) {
  const [token, setToken] = useState<TokenMetric>('total');
  const tokenName = tokenOptions.find(([key]) => key === token)?.[1];
  const matchedScores = result.cases.filter(task => languages.every(({ key }) => typeof task.responses[key].correct === 'boolean'));
  const changes = matchedScores.filter(task => new Set(languages.map(({ key }) => task.responses[key].correct)).size > 1);

  return <>
    <Box component="section" className="panel chart-panel" aria-labelledby="language-comparison-title">
      <div className="panel-heading">
        <div>
          <h2 id="language-comparison-title">中日英同题对照<FootnoteReference enabled={visible} text="每种提示语言独立作答。缺测留空，总 Token 为接口记录的输入与输出之和。" /></h2>
          <p>{result.cases.length} 道题 · 已回收 {result.answer_count}/{result.planned_count} 次作答 · {changes.length} 道同题的判分随语言变化</p>
        </div>
      </div>
      <Box sx={{ px: 'var(--chart-inline-inset)', pb: 2.5 }}>
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: { xs: 0.75, sm: 1.5 }, mb: 2.5 }}
          role="group" aria-label={`三语均已判分的 ${matchedScores.length} 题正确数`}>
          {languages.map(({ key, label, color, tint }) => <Box key={key}
            sx={{ p: { xs: 1, sm: 1.5 }, minWidth: 0, borderRadius: 1.5, border: '1px solid', borderColor: tint, bgcolor: tint }}>
            <Box sx={{ display: 'flex', gap: 0.75, alignItems: 'center', color, fontSize: '0.8rem', fontWeight: 700 }}>
              <Box aria-hidden="true" sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: color }} />
              {label}
            </Box>
            <Box sx={{ mt: 0.5, color, fontWeight: 700, fontSize: { xs: '1.15rem', sm: '1.4rem' }, fontVariantNumeric: 'tabular-nums' }}>
              {matchedScores.filter(task => task.responses[key].correct).length}/{matchedScores.length}
            </Box>
            <Box sx={{ color: 'text.secondary', fontSize: '0.72rem' }}>同题答对数</Box>
          </Box>)}
        </Box>

        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'repeat(2, minmax(0, 1fr))' }, gap: 1.75 }}>
          <Box sx={chartCard}>
            <Box sx={chartHeading}>
              <Box component="h3" sx={chartTitle}><Clock3 size={17} aria-hidden="true" />逐题作答耗时</Box>
            </Box>
            <ResourceChart cases={result.cases} metric="seconds" title="逐题作答耗时" />
          </Box>
          <Box sx={chartCard}>
            <Box sx={chartHeading}>
              <Box component="h3" sx={chartTitle}><Layers3 size={17} aria-hidden="true" />逐题 Token 消耗</Box>
              <ToggleButtonGroup size="small" exclusive value={token} aria-label="Token 统计口径"
                onChange={(_, value: TokenMetric | null) => { if (value) setToken(value); }}>
                {tokenOptions.map(([key, label]) => <ToggleButton key={key} value={key}
                  sx={{ px: 1, py: 0.4, fontSize: '0.75rem' }}>{label}</ToggleButton>)}
              </ToggleButtonGroup>
            </Box>
            <ResourceChart cases={result.cases} metric={token} title={`逐题 Token 消耗（${tokenName}）`} />
          </Box>
        </Box>
      </Box>
    </Box>
    <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 2 }}>
      <Button component="a" href={recordsHref} ref={entry} variant="outlined" endIcon={<ChevronRight size={16} />}>数据详情</Button>
    </Box>
  </>;
}

const chartCard = { minWidth: 0, p: { xs: 0.75, sm: 1.25 }, pb: 1.25, bgcolor: '#fff', border: '1px solid #dee7f0', borderRadius: 1.5 };
const chartHeading = { display: 'flex', gap: 1, alignItems: 'center', justifyContent: 'space-between',
  flexWrap: 'wrap', px: { xs: 1, sm: 2 }, minHeight: 40 };
const chartTitle = { display: 'flex', gap: 0.75, alignItems: 'center', fontSize: '0.95rem', color: '#263952', m: 0 };

function LanguageRecords({ result }: { result: PilotResults }) {
  const [selectedId, setSelectedId] = useState(result.cases[0].id);
  const [language, setLanguage] = useState<Language>('zh');
  const selected = result.cases.find(task => task.id === selectedId) ?? result.cases[0];
  const row = selected.responses[language];

  return <>
    <section className="panel chart-panel" aria-labelledby="language-records-title">
      <div className="panel-heading">
        <div><h3 id="language-records-title">逐题判分</h3><p>点击题号查看来源、判分、耗时与 Token 明细。</p></div>
      </div>
      <TableContainer sx={{ px: 'var(--chart-inline-inset)', pb: 2 }}>
        <Table size="small" aria-label="按题比较中日英作答" sx={{ '& th, & td': { px: { xs: 0.5, sm: 2 } } }}>
          <TableHead><TableRow>
            <TableCell>题号</TableCell>
            {languages.map(({ key, label }) => <TableCell key={key} align="center">{label}</TableCell>)}
          </TableRow></TableHead>
          <TableBody>{result.cases.map(task => <TableRow key={task.id} selected={task.id === selected.id}>
            <TableCell><Button size="small" aria-pressed={task.id === selected.id}
              onClick={() => setSelectedId(task.id)}>第 {task.id} 题</Button></TableCell>
            {languages.map(({ key }) => {
              const response = task.responses[key];
              return <TableCell key={key} align="center">
                <Chip size="small" variant="outlined" color={response.correct === null ? 'default' : response.correct ? 'success' : 'error'}
                  label={verdict(response)} />
              </TableCell>;
            })}
          </TableRow>)}</TableBody>
        </Table>
      </TableContainer>
    </section>
    <section className="panel chart-panel" aria-labelledby="language-question-title">
      <div className="panel-heading">
        <div><h3 id="language-question-title">第 {selected.id} 题</h3>
          <Button size="small" component="a" href={`https://arxiv.org/abs/${selected.source}`} target="_blank"
            rel="noreferrer" endIcon={<ArrowUpRight size={14} />}>来源论文</Button>
        </div>
        <ToggleButtonGroup size="small" exclusive value={language} aria-label="显示的语言"
          onChange={(_, key: Language | null) => { if (key) setLanguage(key); }}>
          {languages.map(({ key, label }) => <ToggleButton key={key} value={key}>{label}</ToggleButton>)}
        </ToggleButtonGroup>
      </div>
      <Box sx={{ px: 'var(--chart-inline-inset)', pb: 2.5 }}>
        {selected.prompts && <Box lang={language} sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', lineHeight: 1.65, mb: 2 }}>{selected.prompts[language]}</Box>}
        {selected.reference && <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2,minmax(0,1fr))' }, gap: 1.5 }}>
          {([['模型作答', row.answer ?? '缺测'], ['题库参考答案', selected.reference]] as const).map(([label, answer]) =>
            <Box key={label} sx={{ bgcolor: '#f3f6fa', p: 1.5, borderRadius: 1 }}>
              <strong>{label}</strong><Box sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{answer}</Box>
            </Box>
          )}
        </Box>}
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75, mt: 2 }}>
          <Chip size="small" label={verdict(row)} />
          <Chip size="small" label={`耗时 ${metricLabel(row.seconds, 'seconds')}`} />
          {tokenOptions.map(([key, label]) => <Chip size="small" key={key} label={`${label} ${metricLabel(metricValue(row, key), key)}`} />)}
        </Box>
        {row.note && <Box sx={{ mt: 1.5, color: 'text.secondary' }}>{row.note}</Box>}
        {row.request_id && <Box sx={{ mt: 0.75, fontSize: '0.75rem', color: 'text.secondary', overflowWrap: 'anywhere' }}>
          请求编号 {row.request_id}
        </Box>}
      </Box>
    </section>
  </>;
}

export function ArxivMathPilot({ records, onBack }: { records: boolean; onBack: () => void }) {
  return result?.cases.length ? <ArxivMathResults result={result} records={records} onBack={onBack} /> : <>
    <div className="page-heading">
      <h1>语言对照<DatasetSourceReference datasetId={arxivMathItem.id} /></h1>
      <Button startIcon={<ArrowLeft size={17} />} onClick={onBack}>返回提示词策略</Button>
    </div>
    <Alert severity="info">此工作区尚未导入三语作答数据。</Alert>
  </>;
}

function ArxivMathResults({ result, records, onBack }: { result: PilotResults; records: boolean; onBack: () => void }) {
  const back = useRef<HTMLAnchorElement>(null);
  const entry = useRef<HTMLAnchorElement>(null);
  const lastView = useRef(records);
  const { matched } = languageScores(result);
  const changed = matched.filter(task => new Set(languages.map(({ key }) => task.responses[key].correct)).size > 1).length;
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }); }, []);


  useEffect(() => {
    if (records) {
      window.scrollTo({ top: 0, behavior: 'instant' });
      back.current?.focus({ preventScroll: true });
    } else if (lastView.current) {
      entry.current?.focus({ preventScroll: true });
      entry.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    }
    lastView.current = records;
  }, [records]);

  return <div className="language-page">
    <div className="page-heading"><div><h1>{records ? '语言对照 · 数据详情' : '语言对照'}<DatasetSourceReference datasetId={arxivMathItem.id} /><FootnoteReference text={arxivMathExclusionNote} /></h1><p>ArXivMath 2026 年 9 月版 · GPT 6.1 Sol · High</p></div>
      <Button variant="outlined" className="export-button" startIcon={<ArrowDownToLine size={17} />} onClick={() => exportArxivMath(result)}>导出数据</Button>
    </div>
    {!records && <ContextSection title="实验内容说明">
      <p>在同一批数学推理题上，用中文、日语和英文分别独立作答，比较正确率、请求耗时和 Token 消耗。</p>
      <p>正确率使用三语均已判分的共同题目；资源中位数使用三语对应指标均有效的题目。缺测留空，逐题判分与记录可在数据详情中核查。</p>
    </ContextSection>}
    <div className="detail-controls">
      {records ? <Button component="a" href={overviewHref} ref={back} startIcon={<ArrowLeft size={16} />}>返回语言对照</Button>
        : <Button startIcon={<ArrowLeft size={16} />} onClick={onBack}>比较总览</Button>}
    </div>
    <div className="summary-strip detail-summary" aria-label="语言对照数据摘要">
      <div><span>纳入题目的作答覆盖</span><strong>{result.answer_count}<small>/ {result.planned_count}</small></strong></div>
      <div><span>共同判分 / 题目总数</span><strong>{matched.length}<small>/ {result.cases.length} 题</small></strong></div>
      <div><span>同题判分发生变化</span><strong>{changed}<small>道题</small></strong></div>
      <div><span>提示语言</span><strong>{languages.length}<small>种 · 独立作答</small></strong></div>
    </div>
    <Box hidden={records}><LanguageOverview result={result} entry={entry} visible={!records} /></Box>
    {records && <LanguageRecords result={result} />}
  </div>;
}
