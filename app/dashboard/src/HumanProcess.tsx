import { useEffect, useState } from 'react';
import { Alert, Button, Chip, Drawer, FormControl, IconButton, InputLabel, MenuItem, Select, Slider, TextField, ToggleButton, ToggleButtonGroup, Tooltip } from '@mui/material';
import { AlertTriangle, ChevronLeft, ChevronRight, FilePenLine, FileSearch, Terminal, Wrench, X } from 'lucide-react';
import { format } from './data';
import type { Group, Mode, Row, ToolEvent } from './data';
import { behavior, byCondition, taskMatches, trace } from './humaneval-data';

const icons = { read: FileSearch, write: FilePenLine, command: Terminal, other: Wrench };
const flags = [['all', '全部题目'], ['errors', '发生工具异常'], ['writes', '多次写入'], ['commands', '多次执行'], ['failed', '官方未通过']];

export function HumanTimeline({ rows, mode, groups, selectedTask, onTask }: { rows: Row[]; mode: Mode; groups: Group[]; selectedTask: string; onTask: (task: string) => void }) {
  const [query, setQuery] = useState('');
  const [flag, setFlag] = useState('all');
  const [layout, setLayout] = useState('order');
  const [scale, setScale] = useState(12);
  const [detail, setDetail] = useState<{ row: Row; event: ToolEvent } | null>(null);
  const tasks = [...new Set(rows.filter(r => taskMatches(r, flag) && r.task.toLowerCase().includes(query.trim().toLowerCase())).map(r => r.task))].sort();
  const actualTask = tasks.includes(selectedTask) ? selectedTask : tasks[0] ?? '';
  useEffect(() => { if (actualTask && actualTask !== selectedTask) onTask(actualTask); }, [actualTask, selectedTask, onTask]);
  useEffect(() => { setDetail(null); }, [actualTask, mode]);
  // External scatter selection should remain visible even after a local task search.
  useEffect(() => { if (selectedTask && rows.some(r => r.task === selectedTask) && !tasks.includes(selectedTask)) { setQuery(''); setFlag('all'); } }, [selectedTask]);
  const index = tasks.indexOf(actualTask);
  const lanes = byCondition(rows.filter(r => r.task === actualTask), mode, groups);
  const timeAvailable = lanes.length > 0 && lanes.every(l => l.rows.length === 1 && l.rows[0].toolTimeValid === true);
  const timed = layout === 'time' && timeAvailable;
  const horizon = Math.max(1, ...lanes.flatMap(l => l.rows.map(r => Math.max(r.seconds ?? 0, ...trace(r).map(e => (e.at ?? 0) + (e.seconds ?? 0))))));
  const maxCalls = Math.max(1, ...lanes.flatMap(l => l.rows.map(r => trace(r).length)));
  const trackWidth = timed ? Math.max(680, horizon * scale + 35) : Math.max(560, maxCalls * 102 + 25);
  const examples = [
    rows.find(r => r.score === 100 && trace(r).some((e, i, es) => e.error === true && es.slice(i + 1).some(next => next.kind === 'write'))),
    [...rows].filter(r => r.score === 0).sort((a, b) => trace(b).length - trace(a).length)[0],
  ].filter((r): r is Row => !!r);
  function choose(task: string) { setQuery(''); setFlag('all'); onTask(task); }
  const eventButton = (row: Row, e: ToolEvent, style?: React.CSSProperties) => {
    const Icon = icons[e.kind], color = e.error === true ? behavior.error.color : behavior[e.kind].color;
    return <Tooltip key={e.order} title={`第 ${e.order} 次 · ${behavior[e.kind].label} · ${e.error === null ? '异常状态未记录' : e.error ? '工具执行异常' : '未标记工具异常'}`}>
      <button type="button" className={`he-event ${e.error === true ? 'he-event-error' : ''} ${timed ? 'he-time-event' : ''}`}
        style={{ '--event-color': color, ...style } as React.CSSProperties}
        aria-label={`${actualTask} ${row.effort} ${row.model} 第${e.order}次 ${behavior[e.kind].label}${e.error === true ? ' 工具异常' : ''}`}
        onClick={() => setDetail({ row, event: e })}>
        {timed ? <span>{e.order}</span> : <><span className="he-event-number">{String(e.order).padStart(2, '0')}</span><Icon size={18} aria-hidden="true" /><strong>{behavior[e.kind].label}</strong><small>{e.seconds === null ? '耗时未记录' : `${format(e.seconds, 2)} s`}</small></>}
        {e.error === true && <AlertTriangle className="he-event-alert" size={12} aria-hidden="true" />}
      </button>
    </Tooltip>;
  };
  return <>
    <div className="he-timeline-controls">
      <TextField size="small" label="搜索题号" value={query} onChange={e => setQuery(e.target.value)} />
      <FormControl size="small"><InputLabel id="he-pattern-label">典型任务</InputLabel><Select labelId="he-pattern-label" label="典型任务" value={flag} onChange={e => setFlag(e.target.value)}>{flags.map(([v, l]) => <MenuItem key={v} value={v}>{l}</MenuItem>)}</Select></FormControl>
      <FormControl size="small"><InputLabel id="he-task-label">题号</InputLabel><Select labelId="he-task-label" label="题号" value={actualTask} onChange={e => onTask(e.target.value)}>{tasks.length ? tasks.map(task => <MenuItem key={task} value={task}>{task}</MenuItem>) : <MenuItem value="">无匹配题目</MenuItem>}</Select></FormControl>
      <div className="he-task-nav"><IconButton aria-label="上一题" disabled={index <= 0} onClick={() => onTask(tasks[index - 1])}><ChevronLeft size={18} /></IconButton><span>{index < 0 ? 0 : index + 1}/{tasks.length}</span><IconButton aria-label="下一题" disabled={index < 0 || index >= tasks.length - 1} onClick={() => onTask(tasks[index + 1])}><ChevronRight size={18} /></IconButton></div>
      <ToggleButtonGroup size="small" exclusive value={layout} onChange={(_, value: string | null) => value && setLayout(value)} aria-label="调用过程展示模式"><ToggleButton value="order">调用顺序</ToggleButton><ToggleButton value="time" disabled={!timeAvailable}>真实时间</ToggleButton></ToggleButtonGroup>
    </div>
    <div className="he-example-row">{examples.map((r, i) => <Button key={r.id} size="small" variant="outlined" onClick={() => choose(r.task)}>{r.task} · {i === 0 ? '异常后再次写入' : '长路径未通过'}</Button>)}<span>典型任务筛选按任一当前条件匹配；保留同题的全部可见条件。</span></div>
    {timed && <div className="he-time-zoom"><span>时间缩放</span><Slider aria-label="真实时间缩放" size="small" min={6} max={40} value={scale} onChange={(_, value) => setScale(value as number)} /><span>{scale} px/s</span></div>}
    {!tasks.length ? <Alert severity="info" sx={{ m: 2 }}>没有匹配题目，请调整题号或典型任务筛选。</Alert> : <div className="he-lanes-scroll" role="region" aria-label="同题三条件工具调用泳道，可横向滚动">
      <div className="he-lanes-content" style={{ minWidth: trackWidth + 170 }}>
        {timed && <div className="he-time-axis" style={{ marginLeft: 170, width: trackWidth }}>{Array.from({ length: Math.floor(horizon / 10) + 1 }, (_, i) => <span key={i} style={{ left: i * 10 * scale }}>{i * 10}s</span>)}</div>}
        {lanes.map(({ group, rows }) => {
          const row = rows[0];
          if (!row) return <div key={group.key} className="he-lane"><div className="he-lane-label">{group.label}</div><Alert severity="info">该条件缺少同题记录。</Alert></div>;
          const es = trace(row), ends: number[] = [], slots = es.map(e => { const x = (e.at ?? 0) * scale; let slot = ends.findIndex(end => x >= end); if (slot < 0) slot = ends.length; ends[slot] = x + 28; return slot; });
          return <div key={group.key} className="he-lane">
            <div className="he-lane-label"><strong><i style={{ background: group.color }} />{group.label}</strong><Chip size="small" variant="outlined" color={row.score === 100 ? 'success' : row.score === 0 ? 'error' : 'default'} label={row.score === 100 ? '官方通过' : row.score === 0 ? '官方未通过' : '官方判定缺失'} /><span>{format(row.toolCalls ?? null, 0)} 次调用 · {format(row.seconds, 1)} s</span><span>{format(row.total, 0)} 总 Token</span></div>
            {row.toolTraceComplete !== true && <Alert severity="warning">工具日志不完整，以下仅展示已记录事件。</Alert>}
            {timed ? <div className="he-time-track" style={{ width: trackWidth, height: Math.max(88, ends.length * 42 + 24) }}>{es.map((e, i) => <div key={e.order}>
              {eventButton(row, e, { position: 'absolute', left: (e.at ?? 0) * scale, top: slots[i] * 42 + 8 })}
              <div className="he-time-duration" style={{ left: (e.at ?? 0) * scale, top: slots[i] * 42 + 36, width: Math.max(1, (e.seconds ?? 0) * scale), background: e.error ? behavior.error.color : behavior[e.kind].color }} />
            </div>)}</div> : <div className="he-order-track" style={{ width: trackWidth }}>{es.map((e, i) => <div className="he-order-event" key={e.order}>{i > 0 && <span className="he-event-connector" aria-hidden="true" />} {eventButton(row, e)}</div>)}{!es.length && <span>没有可展示的调用事件。</span>}</div>}
          </div>;
        })}
      </div>
    </div>}
    <p className="he-caption">{timed ? '相对时间基于日志时间戳与运行起点；色条长度为工具执行耗时，编号标记保证短调用可选。空白区间未归因，不标作思考时间。' : '按真实调用顺序排列，长路径横向滚动；点击事件查看脱敏详情。'} 单次运行内再次操作不等于独立修复实验轮次；命令执行不自动归为测试。</p>
    {!timeAvailable && actualTask && <p className="he-caption">当前同题存在缺失或无法校验的时间字段，真实时间模式不可用。</p>}
    <Drawer anchor="right" open={!!detail} onClose={() => setDetail(null)} slotProps={{ paper: { sx: { width: { xs: '100%', sm: 420 }, p: 3 } } }}>
      {detail && <><div className="drawer-title"><h2>工具事件详情</h2><IconButton aria-label="关闭工具事件详情" onClick={() => setDetail(null)}><X size={20} /></IconButton></div>
        <p className="he-detail-task">{detail.row.task} · {detail.row.model} · {detail.row.effort}</p>
        <dl className="record-detail">{Object.entries({
          工具类型: behavior[detail.event.kind].label, 调用顺序: detail.event.order,
          相对运行起点: detail.event.at === null ? '未记录／无法校验' : `+${format(detail.event.at, 3)} 秒`,
          工具耗时: detail.event.seconds === null ? '未记录' : `${format(detail.event.seconds, 3)} 秒`,
          工具异常: detail.event.error === null ? '未记录' : detail.event.error ? '是' : '否',
          退出码: detail.event.exitCode ?? '未记录／不适用', 超时标记: detail.event.timedOut === null ? '未记录／不适用' : detail.event.timedOut ? '是' : '否',
          操作摘要: detail.event.operation, 反馈摘要: detail.event.feedback,
          官方评测: detail.row.score === 100 ? '通过' : detail.row.score === 0 ? '未通过' : '缺测',
        }).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
        <Alert severity="info" sx={{ mt: 2 }}>操作与反馈仅发布规则生成的摘要；完整命令、文件路径、代码及原始输出不进入前端。</Alert>
      </>}
    </Drawer>
  </>;
}
