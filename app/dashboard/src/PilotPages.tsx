import { DatasetSourceReference } from './DatasetSourceReference';
import { Alert, Box, Button } from '@mui/material';
import { ArrowDownToLine, ArrowLeft } from 'lucide-react';
import { Chart } from './Chart';
import { FootnoteReference } from './PageFootnotes';
import { downloadCsv } from './csv';
import { median } from './data';
import { taskNumbers } from './task-numbers';
import publishedRows from '../../../data/processed/bilingual-math/gpt-6.1-sol/results.json';

export const languageItem = { id: 'language-prompts', name: '中英提示词对照' };

const languages = [['zh', '中文'], ['en', '英文']] as const;
const seconds = (value: number | null | undefined) => value == null ? '未记录' : `${value.toFixed(1)} 秒`;
type LanguageRow = {
  id: string; language: string; category: string; prompt?: string; expected: number;
  prediction: number | null; correct: boolean; status: string; seconds: number | null; inputTokens: number | null;
};
const localResults = import.meta.env.DEV
  ? import.meta.glob<{ language: LanguageRow[] }>('./language-duel-results.json', { eager: true, import: 'default' })['./language-duel-results.json']
  : undefined;
const languageRows: LanguageRow[] = localResults?.language ?? publishedRows;
const numbers = taskNumbers(languageRows.map(row => row.id));
const verdictLabel = (row: LanguageRow) => row.status === 'request_error' ? '缺测' : row.correct ? '✓' : '✗';
function exportLanguageRows(rows: LanguageRow[]) {
  downloadCsv(rows.map(({ id, language, category, expected, prediction, correct, status, seconds, inputTokens }) => ({
    task_id: id,
    language,
    category,
    expected,
    prediction,
    correct,
    status,
    seconds,
    input_tokens: inputTokens,
  })), `bilingual-math-${rows.length}-runs`);
}

export function LanguagePilot({ onBack }: { onBack: () => void }) {
  const pairs = [...new Set(languageRows.map(row => row.id))].flatMap(id => {
    const zh = languageRows.find(row => row.id === id && row.language === 'zh');
    const en = languageRows.find(row => row.id === id && row.language === 'en');
    return zh && en ? [{ id, zh, en }] : [];
  });
  if (!pairs.length) return <>
    <div className="page-heading"><h1>中英提示词对照<DatasetSourceReference datasetId={languageItem.id} /></h1><Button onClick={onBack}>返回提示词策略</Button></div>
    <Alert severity="info">此工作区尚未导入中英作答数据。</Alert>
  </>;
  const comparable = pairs.filter(({ zh, en }) => zh.status !== 'request_error' && en.status !== 'request_error');
  const totals = languages.map(([key]) => comparable.filter(pair => pair[key].correct).length);
  const flips = comparable.filter(pair => pair.zh.correct !== pair.en.correct).length;

  return <>
    <div className="page-heading"><div><h1>中英提示词对照<DatasetSourceReference datasetId={languageItem.id} /></h1><p>GPT 6.1 Sol · High · 自编组合数学题</p></div>
      <Button variant="outlined" className="export-button" startIcon={<ArrowDownToLine size={17} />} onClick={() => exportLanguageRows(languageRows)}>导出数据</Button>
    </div>
    <div className="detail-controls">
      <Button startIcon={<ArrowLeft size={16} />} onClick={onBack}>返回提示词策略</Button>
    </div>
    <div className="summary-strip detail-summary" aria-label="中英提示词对照数据摘要">
      {languages.map(([key, label], index) => <div key={key}><span>{label}正确数</span><strong>{totals[index]}<small>/ {comparable.length} 题</small></strong></div>)}
      <div><span>同题判分发生变化</span><strong>{flips}<small>道题</small></strong></div>
      <div><span>共同有效 / 题目总数</span><strong>{comparable.length}<small>/ {pairs.length} 题</small></strong></div>
    </div>
    <section className="panel">
      <div className="panel-heading"><div><h3>同题正确数<FootnoteReference text="每题每种语言各答一次，独立上下文，按最终整数判分。" /></h3></div></div>
      <Chart label="中文和英文提示的同题正确数" height={230} option={{
        grid: { left: 45, top: 30, right: 22, bottom: 30 },
        xAxis: { type: 'category', data: languages.map(([, label]) => label) },
        yAxis: { type: 'value', name: '题数', minInterval: 1, max: Math.max(1, comparable.length) },
        series: [{ type: 'bar', data: totals, barMaxWidth: 72, itemStyle: { color: '#008c78' },
          label: { show: true, position: 'top', fontWeight: 600 } }],
      }} />
      <Box sx={{ color: 'text.secondary' }}>
        作答耗时中位数　{languages.map(([key, label]) =>
          `${label} ${seconds(median(comparable.flatMap(pair => pair[key].seconds ?? [])))}`).join(' · ')}
      </Box>
    </section>
    <section className="panel">
      <div className="panel-heading"><div><h3>逐题对照</h3><p>展开可查看答案与作答耗时。</p></div></div>
      {pairs.map(({ id, zh, en }) => <Box component="details" key={id} sx={{ py: 1.5, borderTop: '1px solid', borderColor: 'divider' }}>
        <Box component="summary" sx={{ cursor: 'pointer', fontWeight: 600 }}>
          第 {numbers.get(id)} 题 · {zh.category}　 中文 {verdictLabel(zh)}　英文 {verdictLabel(en)}
        </Box>
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))' }, gap: 2, mt: 1.5 }}>
          {languages.map(([key, label]) => {
            const row = key === 'zh' ? zh : en;
            return <Box key={key} sx={{ bgcolor: 'action.hover', p: 2, borderRadius: 1.5 }}>
              <strong>{label}</strong>
              {row.prompt && <Box component="p" sx={{ whiteSpace: 'pre-wrap', my: 1, overflowWrap: 'anywhere' }}>{row.prompt}</Box>}
              <Box sx={{ color: 'text.secondary' }}>
                作答 {row.prediction ?? '未识别'} · 标准答案 {row.expected} · {seconds(row.seconds)}
                {row.inputTokens == null ? null : ` · 输入 ${row.inputTokens} Token`}
              </Box>
            </Box>;
          })}
        </Box>
      </Box>)}
    </section>
  </>;
}
