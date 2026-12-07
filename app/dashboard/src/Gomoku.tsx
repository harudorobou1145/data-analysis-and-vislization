import { DatasetSourceReference } from './DatasetSourceReference';
import { useEffect, useMemo, useState } from 'react';
import { Alert, Box, Button, IconButton, MenuItem, Select, Slider, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Tooltip } from '@mui/material';
import { ArrowLeft, ArrowRight, Grid2X2, Pause, Play, SkipBack, SkipForward } from 'lucide-react';
import type { EChartsOption } from 'echarts';
import { Chart } from './Chart';
import { FootnoteReference } from './PageFootnotes';
import { ChartLegend, followChartCard } from './DetailCharts';
import { ContextSection } from './ContextSection';
import { format, groupsFor, median, modelNames } from './data';
import type { Mode } from './data';
import replayResults from '../../../data/processed/gomoku/matchups/results.json';
import effortResults from '../../../data/processed/gomoku/gpt-6.1-sol/results.json';

export const duelItem = { id: 'model-duel', name: '五子棋对战' };
export const effortDuelItem = { id: 'effort-duel', name: '五子棋对战' };

const names: Record<string, string> = {
  ...modelNames,
  low: 'Low',
  high: 'High',
  ultra: 'Ultra',
};
const sides = ['X', 'O'] as const;
type Side = (typeof sides)[number];
type Move = { side: Side; row: number; col: number; seconds: number | null; inputTokens?: number | null; outputTokens?: number | null };
type Game = { id: number; models: Record<Side, string>; turns: Move[]; line: number[][]; winner: Side | null;
  status: 'queued' | 'playing' | 'win' | 'draw' | 'forfeit' | 'paused';
  issue: { side: Side; reason: string } | null };
type ReplayResults = { games: Game[]; boardSize: number; models: string[] };
const resultsByMode: Record<Mode, ReplayResults> = { models: replayResults as ReplayResults, depth: effortResults as ReplayResults };
const ended = (game: Game) => ['win', 'draw', 'forfeit'].includes(game.status);
function standings(data: ReplayResults, mode: Mode) {
  const completed = data.games.filter(ended);
  return groupsFor(mode).filter(group => data.models.includes(group.key)).map(group => {
    const played = completed.filter(game => sides.some(side => game.models[side] === group.key));
    return { ...group, played: played.length,
      wins: played.filter(game => game.winner && game.models[game.winner] === group.key).length,
      draws: played.filter(game => game.status === 'draw').length,
    };
  });
}
export function GomokuOverview({ mode }: { mode: Mode }) {
  const results = resultsByMode[mode];
  const isDepth = mode === 'depth';
  const duelHref = `#${new URLSearchParams({ mode, dataset: (isDepth ? effortDuelItem : duelItem).id })}`;
  const completed = results.games.filter(ended);
  const stats = standings(results, mode);
  const option: EChartsOption = {
    aria: { enabled: true }, textStyle: { fontFamily: 'DM Sans Variable, Microsoft YaHei, sans-serif', color: '#637381', fontSize: 11 },
    grid: { left: 42, right: 24, top: 28, bottom: 42 },
    tooltip: { trigger: 'axis', confine: true, renderMode: 'richText', formatter: params => { const index = (Array.isArray(params) ? params[0] : params).dataIndex; return `${stats[index].label}：获胜 ${stats[index].wins} / 参赛 ${stats[index].played} 局`; } },
    xAxis: { type: 'category', data: stats.map(row => row.label.replace(/ (Sol|Luna|Flash)$/, '\n$1')), axisTick: { show: false }, axisLine: { show: false }, axisLabel: { interval: 0, lineHeight: 14 } },
    yAxis: { type: 'value', name: '胜局', min: 0, max: Math.max(1, ...stats.map(row => row.played)), minInterval: 1, splitLine: { lineStyle: { type: 'dashed', color: '#e3eaf1' } } },
    series: [{ type: 'bar', barMaxWidth: 34, label: { show: true, position: 'top', color: '#1c252e' }, data: stats.map(row => ({ value: row.wins, itemStyle: { color: row.color, borderRadius: [4, 4, 0, 0] } })) }],
  };
  return <section className="dataset-card chart-panel" data-navigable onClick={event => followChartCard(event, duelHref)}>
    <div className="dataset-card-heading"><div className="dataset-icon"><Grid2X2 size={20} aria-hidden="true" /></div>
      <div><h3><a href={duelHref}>五子棋对战</a><FootnoteReference text={`${results.boardSize}×${results.boardSize} 棋盘 · ${isDepth ? 'GPT 6.1 Sol 三档两两换手' : '三模型两两交换先手'}`} /></h3></div>
      <Tooltip title="查看五子棋对战"><IconButton component="a" href={duelHref} aria-label="查看五子棋对战"><ArrowRight size={19} /></IconButton></Tooltip>
    </div>
    <ChartLegend title={isDepth ? '对战档位' : '对战模型'} shape="bar" items={stats.map(row => ({ name: row.label, color: row.color }))} />
    <Chart option={option} label={isDepth ? '五子棋各思考档位获胜局数' : '五子棋对战各模型获胜局数'} height={218} />
    <div className="dataset-card-footer"><span>{completed.length}/{results.games.length} 局结束</span><span>{completed.filter(game => game.status === 'draw').length} 平局</span></div>
  </section>;
}

const column = (index: number) => String.fromCharCode(65 + index);
const coord = (move: Move) => column(move.col) + (move.row + 1);
const sideName = { X: '黑方', O: '白方' };
const duration = (seconds: number | null) => seconds === null ? '未记录' : `${seconds.toFixed(1)} 秒`;

function verdict(game: Game) {
  switch (game.status) {
    case 'win': return `${names[game.models[game.winner!]]} 五子连线获胜`;
    case 'forfeit': return `${names[game.models[game.winner!]]} 获胜 · 对手两次无效落子`;
    case 'draw': return '平局';
    case 'paused': return game.issue?.reason === 'insufficient_balance' ? '接口余额不足，等待续跑' : '请求失败，等待续跑';
    case 'playing': return '进行中';
    default: return '等待开局';
  }
}

export function ModelDuel({ mode, onBack }: { mode: Mode; onBack: () => void }) {
  const results = resultsByMode[mode];
  return results.games.length ? <GomokuReplay results={results} mode={mode} onBack={onBack} /> : <>
    <div className="page-heading"><h1>五子棋对战<DatasetSourceReference datasetId={mode === 'depth' ? effortDuelItem.id : duelItem.id} /></h1><Button onClick={onBack}>比较总览</Button></div>
    <Alert severity="info">此工作区尚未导入五子棋棋谱。</Alert>
  </>;
}

function GomokuReplay({ results, mode, onBack }: { results: ReplayResults; mode: Mode; onBack: () => void }) {
  const { games, boardSize: size } = results;
  const axis = Array.from({ length: size }, (_, index) => index);
  const finished = games.filter(ended);
  const stats = standings(results, mode);
  const isDepth = mode === 'depth';
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }); }, []);
  const [gameIndex, setGameIndex] = useState(0);
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const game = games[gameIndex];
  const length = game.turns.length;
  const move = game.turns[step - 1];
  const line = step === length ? game.line : [];
  const stones = useMemo(() => game.turns.slice(0, step), [game, step]);

  useEffect(() => {
    if (!playing || step >= length) return;
    const timer = window.setTimeout(() => {
      setStep(step + 1);
      if (step + 1 === length) setPlaying(false);
    }, 650);
    return () => window.clearTimeout(timer);
  }, [length, playing, step]);

  function jump(next: number) {
    setPlaying(false);
    setStep(next);
  }

  return <div className="gomoku-page">
    <div className="page-heading"><div><h1>五子棋对战<DatasetSourceReference datasetId={mode === 'depth' ? effortDuelItem.id : duelItem.id} /></h1><p>{size}×{size} 棋盘 · {
      isDepth ? 'GPT 6.1 Sol · Low、High、Ultra' : '三模型两两交换先手 · High'
    }</p></div></div>
    <ContextSection title="实验内容说明">
      <p>{isDepth
        ? '固定 GPT 6.1 Sol，Low、High 和 Ultra 两两对战。'
        : '让 GPT 6.1 Sol、GPT 6 Luna 和 DeepSeek Flash 两两对战。'}
        每组交换先手各进行一局。黑方先行，无禁手，同色连续五子或更多即胜。</p>
      <p>胜负按整局结果统计，逐手回放展示落子位置、耗时与最终连线。切换对局后从空棋盘开始回放。</p>
    </ContextSection>
    <div className="detail-controls"><Button startIcon={<ArrowLeft size={16} />} onClick={onBack}>比较总览</Button></div>
    <div className="summary-strip detail-summary" aria-label="五子棋对战结果摘要">
      {stats.map(row => <div key={row.key}><span>{row.label}</span><strong>{row.wins}<small>胜 / {row.played} 局</small></strong></div>)}
      <div><span>对局完成 / 总数</span><strong>{finished.length}<small>/ {games.length} 局 · {finished.filter(game => game.status === 'draw').length} 平局</small></strong></div>
    </div>
    {isDepth && <section className="panel chart-panel" aria-labelledby="gomoku-depth-results">
      <div className="panel-heading"><div><h2 id="gomoku-depth-results">档位对比<FootnoteReference text="耗时和总 Token 按有效落子取中位数。总 Token 为输入与输出之和。" /></h2></div></div>
      <TableContainer><Table size="small" aria-label="五子棋思考档位对比">
        <TableHead><TableRow>
          {['档位', '胜／负／平', '有效落子', '单手耗时（秒）', '单手总 Token'].map(label => <TableCell key={label}>{label}</TableCell>)}
        </TableRow></TableHead>
        <TableBody>{stats.map(({ key, label, played, wins, draws }) => {
          const turns = games.flatMap(game => game.turns.filter(turn => game.models[turn.side] === key));
          const tokens = turns.map(turn => turn.inputTokens == null || turn.outputTokens == null ? null : turn.inputTokens + turn.outputTokens);
          return <TableRow key={key}>
            <TableCell component="th" scope="row">{label}</TableCell>
            <TableCell>{wins} / {played - wins - draws} / {draws}</TableCell>
            <TableCell>{turns.length}</TableCell>
            <TableCell>{format(median(turns.map(turn => turn.seconds)), 1)}</TableCell>
            <TableCell>{format(median(tokens), 0)}</TableCell>
          </TableRow>;
        })}</TableBody>
      </Table></TableContainer>
    </section>}
    <section className="panel chart-panel gomoku-replay" aria-labelledby="gomoku-replay-title">
      <div className="panel-heading"><div><h3 id="gomoku-replay-title">逐手回放</h3><p>第 {game.id} 局 · 黑方先行 · 点击记录或拖动滑条查看对应局面</p></div>
        <div className="toolbar-controls gomoku-game-select"><span>当前对局</span>
          <Select size="small" value={gameIndex} inputProps={{ 'aria-label': '对局' }} onChange={event => { setGameIndex(Number(event.target.value)); jump(0); }}>
            {games.map((item, index) => <MenuItem key={item.id} value={index}>{item.id}. {names[item.models.X]} 执黑 · {names[item.models.O]} 执白</MenuItem>)}
          </Select>
        </div>
      </div>
      <div className="gomoku-replay-body"><div className="gomoku-layout">
        <div><div className="gomoku-players">{sides.map(side => <span key={side}><i className={side === 'X' ? 'black' : 'white'} aria-hidden="true" />{sideName[side]} · {names[game.models[side]]}</span>)}</div>
          <Box className="gomoku-board" role="img" aria-label={`第 ${step} 手，${move ? `${sideName[move.side]}落在 ${coord(move)}` : '空棋盘'}`}
            sx={{ aspectRatio: '1', position: 'relative', bgcolor: '#e9bd81', border: '1px solid #9f713e', borderRadius: '8px', color: '#53391f' }}>
            <Box sx={{ position: 'absolute', inset: '7%' }}>
              {axis.map(index => {
                const offset = `${index * 100 / (size - 1)}%`;
                return <Box key={index}>
                  <Box sx={{ position: 'absolute', left: offset, top: 0, bottom: 0, width: '1px', bgcolor: '#8b6239' }} />
                  <Box sx={{ position: 'absolute', top: offset, left: 0, right: 0, height: '1px', bgcolor: '#8b6239' }} />
                  <Box sx={{ position: 'absolute', left: offset, bottom: '102%', transform: 'translateX(-50%)', fontSize: '0.68rem' }}>{column(index)}</Box>
                  <Box sx={{ position: 'absolute', top: offset, right: '102%', transform: 'translateY(-50%)', fontSize: '0.68rem' }}>{index + 1}</Box>
                </Box>;
              })}
              {stones.map((stone, index) => {
                const wins = line.some(([row, col]) => row === stone.row && col === stone.col);
                return <Box key={coord(stone)} sx={{
                  position: 'absolute', left: `${stone.col * 100 / (size - 1)}%`, top: `${stone.row * 100 / (size - 1)}%`,
                  transform: 'translate(-50%, -50%)', width: '6%', aspectRatio: '1', borderRadius: '50%',
                  display: 'grid', placeItems: 'center', background: stone.side === 'X' ? 'radial-gradient(at 32% 25%,#5b5c64,#17181d 67%)' : 'radial-gradient(at 32% 25%,#fff,#e5dfd5 72%)',
                  color: stone.side === 'X' ? '#fff' : '#29231d', fontSize: 'clamp(7px, 1.2vw, 12px)',
                  boxShadow: wins ? '0 0 0 2px #008062' : index === step - 1 ? '0 0 0 2px #a64532' : '0 1px 3px #4f371966',
                }}>{index + 1}</Box>;
              })}
            </Box>
          </Box>
        </div>
        <div className="gomoku-turn-detail">
          <h4>{verdict(game)} · {length} 手</h4>
          <p className="gomoku-current-turn" aria-live="polite">{move ? `第 ${step} 手 · ${names[game.models[move.side]]} · ${coord(move)} · ${duration(move.seconds)}` : '初始空棋盘'}</p>
          <div className="gomoku-playback"><Slider aria-label="回放手数" disabled={!length} min={0} max={Math.max(1, length)} value={step} valueLabelDisplay="auto" onChange={(_, value) => jump(Number(value))} /></div>
          <div className="gomoku-actions">
            <Button size="small" variant="outlined" startIcon={<SkipBack size={15} />} disabled={!step} onClick={() => jump(step - 1)}>上一步</Button>
            <Button size="small" variant="outlined" startIcon={playing ? <Pause size={15} /> : <Play size={15} />} disabled={!length} onClick={() => { if (step === length) setStep(0); setPlaying(!playing); }}>{playing ? '暂停' : '播放'}</Button>
            <Button size="small" variant="outlined" startIcon={<SkipForward size={15} />} disabled={step === length} onClick={() => jump(step + 1)}>下一步</Button>
          </div>
          <ol className="gomoku-moves" aria-label="逐手落子记录">{game.turns.map((turn, index) => <li key={index}>
            <Button fullWidth size="small" aria-pressed={step === index + 1} onClick={() => jump(index + 1)}>
              <span>{index + 1}. {sideName[turn.side]} · {coord(turn)}</span><span>{duration(turn.seconds)}</span>
            </Button>
          </li>)}</ol>
        </div>
      </div></div>
    </section>
  </div>;
}
