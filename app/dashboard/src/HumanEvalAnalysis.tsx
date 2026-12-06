import { useCallback, useState } from 'react';
import { ArrowUpRight, BarChart3, Route, SlidersHorizontal } from 'lucide-react';
import { Chart } from './Chart';
import { FootnoteReference } from './PageFootnotes';
import { ChartWorkspace, chartHref, followChartCard, scoreOption } from './DetailCharts';
import { format, groupKey, taskMean } from './data';
import type { Dataset, Group, Mode, Row } from './data';
import { HumanResources } from './HumanResources';
import { HumanTimeline } from './HumanProcess';
import './humaneval.css';

const views = [
  { id: 'score', title: '通过率比较', icon: BarChart3, subtitle: '正式首轮 · 沿用整体通过判定与按题等权口径' },
  { id: 'resources', title: '资源消耗与执行效率', icon: SlidersHorizontal, subtitle: '真实运行 · 分布、联合关联与 Token 构成' },
  { id: 'process', title: '同题工具调用过程', icon: Route, subtitle: '同题三条泳道 · 工具执行状态与官方评测分别标注' },
];

export function HumanEvalAnalysis({ dataset, rows, mode, groups, hidden, detailId, taskAliases }: {
  dataset: Dataset; rows: Row[]; mode: Mode; groups: Group[]; hidden: string[]; detailId?: string;
  taskAliases?: ReadonlyMap<string, string>;
}) {
  const activeGroups = groups.filter(group => !hidden.includes(group.key));
  const scoreGroups = activeGroups.map(group => ({ ...group, label: mode === 'models' ? group.label.replace('GPT 6.1 Sol', 'Sol\nHigh').replace('GPT 6 Luna', 'Luna\nHigh').replace('DeepSeek Flash', 'DeepSeek\nHigh') : group.label }));
  const baseRows = rows.filter(row => !hidden.includes(groupKey(row, mode)));
  const [selectedTask, setSelectedTask] = useState(() => {
    const task = new URLSearchParams(location.hash.slice(1)).get('task') || 'EP047';
    return taskAliases?.get(task) ?? task;
  });
  const selectTask = useCallback((task: string) => {
    setSelectedTask(task);
    const hash = new URLSearchParams(location.hash.slice(1));
    hash.set('task', task);
    history.replaceState(null, '', `#${hash}`);
  }, []);
  const focusTask = useCallback((task: string) => {
    selectTask(task);
    location.hash = chartHref('process', task);
  }, [selectTask]);
  const activeView = views.find(view => view.id === detailId);
  const visible = activeView ? [activeView] : views;
  return <ChartWorkspace views={views} detailId={detailId} className="he-analysis">
    <div className={`detail-chart-grid ${activeView ? 'single-chart' : 'chart-preview-grid he-overview-grid'}`}>
      {visible.map(view => {
        const href = activeView ? undefined : chartHref(view.id);
        return <section className="panel chart-panel" key={view.id} id={`chart-${view.id}`} data-chart-section={view.id} tabIndex={-1} aria-labelledby={`chart-${view.id}-title`}
          data-navigable={href ? '' : undefined} onClick={href ? event => {
            if (event.target instanceof Element && event.target.closest('[data-he-interactive]')) return;
            followChartCard(event, href);
          } : undefined}>
          <div className="panel-heading"><div>
            <h3 id={`chart-${view.id}-title`}>{href ? <a className="chart-card-link" href={href}>{view.title}<ArrowUpRight size={16} aria-hidden="true" /></a> : view.title}<FootnoteReference text={view.subtitle} /></h3>
          </div></div>
          {view.id === 'score' ? <>
            <div className="he-mini-legend">{activeGroups.map(g => <span key={g.key}><i style={{ background: g.color }} />{g.label}</span>)}</div>
            <Chart option={scoreOption(baseRows, dataset, mode, scoreGroups)} label="HumanEval+ 正式首轮通过率比较" height={activeView ? 440 : 280} />
            <div className="he-score-summary">{activeGroups.map(g => { const samples = baseRows.filter(r => groupKey(r, mode) === g.key); return <div key={g.key}><span>{g.label}</span><strong>{format(taskMean(samples), 1)}{samples.some(r => r.score !== null) ? '%' : ''}</strong><small>{samples.filter(r => r.score === 100).length}/{samples.filter(r => r.score !== null).length} 次通过</small></div>; })}</div>
            <p className="he-caption">全部 {new Set(baseRows.map(r => r.task)).size} 道共同题目 · 正式首轮基准</p>
          </> : <div data-he-interactive>
            {view.id === 'resources' ? <HumanResources rows={baseRows} mode={mode} groups={activeGroups} onTask={focusTask} />
              : <HumanTimeline rows={baseRows} mode={mode} groups={activeGroups} selectedTask={selectedTask} onTask={selectTask} />}
          </div>}
        </section>;
      })}
    </div>
  </ChartWorkspace>;
}
