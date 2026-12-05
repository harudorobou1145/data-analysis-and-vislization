import { useEffect, useMemo, useState } from 'react';
import { Alert, Box, Button, Chip, MenuItem, Slider, TextField } from '@mui/material';
import { ArrowLeft, Pause, Play, SkipBack, SkipForward } from 'lucide-react';

export const duelItem = { id: 'model-duel', name: '五子棋对战' };

const names: Record<string, string> = {
  'gpt-6-luna': 'GPT 6 Luna',
  'deepseek-flash': 'DeepSeek Flash',
  'gpt-6.1-sol': 'GPT 6.1 Sol',
};
const sides = ['X', 'O'] as const;
type Side = (typeof sides)[number];
type Move = { side: Side; row: number; col: number; requestId: string; seconds: number | null };
type Game = { id: number; models: Record<Side, string>; turns: Move[]; line: number[][]; winner: Side | null;
  status: 'queued' | 'playing' | 'win' | 'draw' | 'forfeit' | 'paused';
  issue: { side: Side; reason: string } | null };
type ReplayResults = { games: Game[]; boardSize: number; models: string[] };
const results = import.meta.glob<ReplayResults>('./gomoku-results.json', { eager: true, import: 'default' })['./gomoku-results.json'];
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

export function ModelDuel({ onBack }: { onBack: () => void }) {
  return results?.games.length ? <GomokuReplay results={results} onBack={onBack} /> : <>
    <div className="page-heading"><h1>五子棋对战</h1><Button onClick={onBack}>返回不同模型</Button></div>
    <Alert severity="info">此工作区尚未导入五子棋棋谱。</Alert>
  </>;
}

function GomokuReplay({ results, onBack }: { results: ReplayResults; onBack: () => void }) {
  const { games, boardSize: size } = results;
  const axis = Array.from({ length: size }, (_, index) => index);
  const finished = games.filter(game => ['win', 'draw', 'forfeit'].includes(game.status));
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

  return <>
    <div className="page-heading"><div><h1>五子棋对战</h1><p>15×15 空棋盘 · 三模型两两交换先手 · High</p></div>
      <Button startIcon={<ArrowLeft size={17} />} onClick={onBack}>返回不同模型</Button>
    </div>
    <section className="panel">
      <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mb: 2 }}>
        {results.models.map(id => <Chip key={id}
          label={`${names[id]} · ${finished.filter(game => game.winner && game.models[game.winner] === id).length} 胜`} />)}
        <Chip variant="outlined" label={`${finished.length}/${games.length} 局完成 · ${finished.filter(game => game.status === 'draw').length} 平局`} />
      </Box>
      <div className="panel-heading">
        <div><h3>逐手回放</h3><p>黑方先行，无禁手，同色连续五子或更多即胜。</p></div>
        <TextField select size="small" label="对局" value={gameIndex} sx={{ width: { xs: '100%', sm: 335 } }}
          onChange={event => { setGameIndex(Number(event.target.value)); jump(0); }}>
          {games.map((item, index) => <MenuItem key={item.id} value={index}>
            {item.id}. {names[item.models.X]} 执黑 · {names[item.models.O]} 执白
          </MenuItem>)}
        </TextField>
      </div>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0,1fr)', lg: 'minmax(0,540px) minmax(0,1fr)' }, gap: 3 }}>
        <Box>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mb: 1.5 }}>
            {sides.map(side => <Chip key={side} variant={side === 'X' ? 'filled' : 'outlined'}
              label={`${sideName[side]} · ${names[game.models[side]]}`} />)}
          </Box>
          <Box role="img" aria-label={`第 ${step} 手，${move ? `${sideName[move.side]}落在 ${coord(move)}` : '空棋盘'}`}
            sx={{ aspectRatio: '1', position: 'relative', bgcolor: '#e9bd81', border: '1px solid #9f713e', borderRadius: 2, color: '#53391f' }}>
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
                return <Box key={stone.requestId} sx={{
                  position: 'absolute', left: `${stone.col * 100 / (size - 1)}%`, top: `${stone.row * 100 / (size - 1)}%`,
                  transform: 'translate(-50%, -50%)', width: '6%', aspectRatio: '1', borderRadius: '50%',
                  display: 'grid', placeItems: 'center', background: stone.side === 'X' ? 'radial-gradient(at 32% 25%,#5b5c64,#17181d 67%)' : 'radial-gradient(at 32% 25%,#fff,#e5dfd5 72%)',
                  color: stone.side === 'X' ? '#fff' : '#29231d', fontSize: 'clamp(7px, 1.2vw, 12px)',
                  boxShadow: wins ? '0 0 0 2px #008062' : index === step - 1 ? '0 0 0 2px #a64532' : '0 1px 3px #4f371966',
                }}>{index + 1}</Box>;
              })}
            </Box>
          </Box>
        </Box>
        <Box>
          <strong>{verdict(game)} · {length} 手</strong>
          <Box aria-live="polite" sx={{ color: 'text.secondary', mt: 1 }}>
            {move ? `第 ${step} 手 · ${names[game.models[move.side]]} · ${coord(move)} · ${duration(move.seconds)}` : '初始空棋盘'}
          </Box>
          <Slider aria-label="回放手数" disabled={!length} min={0} max={Math.max(1, length)}
            value={step} valueLabelDisplay="auto" onChange={(_, value) => jump(Number(value))} />
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
            <Button size="small" startIcon={<SkipBack size={15} />} disabled={!step} onClick={() => jump(step - 1)}>上一步</Button>
            <Button size="small" startIcon={playing ? <Pause size={15} /> : <Play size={15} />} disabled={!length}
              onClick={() => { if (step === length) setStep(0); setPlaying(!playing); }}>{playing ? '暂停' : '播放'}</Button>
            <Button size="small" startIcon={<SkipForward size={15} />} disabled={step === length} onClick={() => jump(step + 1)}>下一步</Button>
          </Box>
          <Box component="ol" sx={{ listStyle: 'none', p: 0, mt: 2, maxHeight: 350, overflowY: 'auto' }}>
            {game.turns.map((turn, index) => <li key={turn.requestId}>
              <Button fullWidth size="small" aria-pressed={step === index + 1} variant={step === index + 1 ? 'outlined' : 'text'}
                onClick={() => jump(index + 1)} sx={{ justifyContent: 'space-between' }}>
                <span>{index + 1}. {sideName[turn.side]} · {coord(turn)}</span><span>{duration(turn.seconds)}</span>
              </Button>
            </li>)}
          </Box>
        </Box>
      </Box>
    </section>
  </>;
}
