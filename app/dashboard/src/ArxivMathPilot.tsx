import { useState } from 'react';
import { Alert, Box, Button, Chip, Table, TableBody, TableCell, TableHead, TableRow, ToggleButton, ToggleButtonGroup } from '@mui/material';
import { ArrowLeft } from 'lucide-react';
import { median } from './data';

export const arxivMathItem = { id: 'arxivmath-trilingual', name: '中英日提示词对照' };

const languages = [['zh', '中文'], ['en', '英文'], ['ja', '日语']] as const;
type Language = typeof languages[number][0];
const seconds = (value: number | null) => value == null ? '未记录' : `${value.toFixed(1)} 秒`;
const verdict = (value: boolean | null, answer: string | null) =>
  value === null ? answer === null ? '缺测' : '待判分' : value ? '正确' : '错误';

type Response = { answer: string | null; correct: boolean | null; seconds: number | null; note: string };
type PilotResults = { answer_count: number; planned_count: number; cases: {
  id: number; source: string; reference: string; prompts: Record<Language, string>; responses: Record<Language, Response>;
}[] };
const result = import.meta.glob<PilotResults>('./arxivmath-trilingual-results.json', { eager: true, import: 'default' })['./arxivmath-trilingual-results.json'];

export function ArxivMathPilot({ onBack }: { onBack: () => void }) {
  return result?.cases.length ? <ArxivMathResults result={result} onBack={onBack} /> : <>
    <div className="page-heading"><h1>中英日提示词对照</h1><Button onClick={onBack}>返回提示词策略</Button></div>
    <Alert severity="info">此工作区尚未导入三语作答数据。</Alert>
  </>;
}

function ArxivMathResults({ result, onBack }: { result: PilotResults; onBack: () => void }) {
  const [selectedId, setSelectedId] = useState(result.cases[0].id);
  const [language, setLanguage] = useState<Language>('zh');
  const selected = result.cases.find(task => task.id === selectedId) ?? result.cases[0];
  const selectedRow = selected.responses[language];
  const paired = result.cases.filter(task => languages.every(([key]) => task.responses[key].correct !== null));
  const changes = paired.filter(task => new Set(languages.map(([key]) => task.responses[key].correct)).size > 1);

  return <>
    <div className="page-heading">
      <div><h1>中英日提示词对照</h1><p>ArXivMath 2026 年 9 月版 · GPT 6.1 Sol High</p></div>
      <Button startIcon={<ArrowLeft size={17} />} onClick={onBack}>返回提示词策略</Button>
    </div>
    <section className="panel">
      <div className="panel-heading">
        <div><h3>三语同题结果</h3><p>英文原题配助手翻译的简体中文和日语。每次独立作答，按题库参考答案复核。</p></div>
      </div>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mb: 2 }}>
        {languages.map(([key, label]) => {
          const rows = paired.map(task => task.responses[key]);
          return <Chip key={key} label={`${label} ${rows.filter(row => row.correct).length}/${rows.length} · 耗时中位数 ${seconds(median(rows.map(row => row.seconds)))}`} />;
        })}
        <Chip variant="outlined" label={`${changes.length} 题的判分随语言变化`} />
        <Chip variant="outlined" label={`${result.answer_count}/${result.planned_count} 次作答已取得`} />
      </Box>
      <Table size="small" aria-label="按题比较中英日作答" sx={{ '& th, & td': { px: { xs: 0.5, sm: 2 } } }}>
        <TableHead><TableRow>
          <TableCell>题号</TableCell>
          {languages.map(([key, label]) => <TableCell key={key} align="center">{label}</TableCell>)}
        </TableRow></TableHead>
        <TableBody>{result.cases.map(task => <TableRow key={task.id} selected={task.id === selected.id}>
          <TableCell><Button size="small" aria-pressed={task.id === selected.id}
            onClick={() => setSelectedId(task.id)}>第 {task.id} 题</Button></TableCell>
          {languages.map(([key]) => {
            const { correct, answer } = task.responses[key];
            return <TableCell key={key} align="center">
              <Chip size="small" variant="outlined" color={correct === null ? 'default' : correct ? 'success' : 'error'}
                label={verdict(correct, answer)} />
            </TableCell>;
          })}
        </TableRow>)}</TableBody>
      </Table>
    </section>
    <section className="panel" aria-label="题目与答案">
      <div className="panel-heading">
        <div><h3>第 {selected.id} 题</h3><a href={`https://arxiv.org/abs/${selected.source}`} target="_blank" rel="noreferrer">来源论文 ↗</a></div>
        <ToggleButtonGroup size="small" exclusive value={language} aria-label="显示的语言"
          onChange={(_, key: Language | null) => key && setLanguage(key)}>
          {languages.map(([key, label]) => <ToggleButton key={key} value={key}>{label}</ToggleButton>)}
        </ToggleButtonGroup>
      </div>
      <Box lang={language} sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', mb: 2 }}>{selected.prompts[language]}</Box>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2,minmax(0,1fr))' }, gap: 2 }}>
        <Box><strong>模型作答</strong><Box sx={{ overflowWrap: 'anywhere' }}>{selectedRow.answer || '缺测'}</Box></Box>
        <Box><strong>题库参考答案</strong><Box sx={{ overflowWrap: 'anywhere' }}>{selected.reference}</Box></Box>
      </Box>
      <Box sx={{ mt: 2, color: 'text.secondary' }}>{verdict(selectedRow.correct, selectedRow.answer)} · {seconds(selectedRow.seconds)}</Box>
      {selectedRow.note && <Box sx={{ color: 'text.secondary' }}>{selectedRow.note}</Box>}
    </section>
  </>;
}
