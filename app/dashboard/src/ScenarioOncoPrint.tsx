import { useState } from 'react';
import { Button } from '@mui/material';
import { scenarioConditions, scenarioConditionState, scenarioDimensions, scenarioStates, summarizeScenarioOutcomes } from './collaborative-data';
import { taskNumbers } from './task-numbers';
import type { Scenario, ScenarioCondition, ScenarioState } from './collaborative-data';

type Configuration = { key: string; label: string; scenarios: Scenario[] };

function StatusMark({ state }: { state: ScenarioState }) {
  return <span className={`onco-mark is-${state}`} aria-hidden="true">
    {state === 'failed' ? '×' : state === 'missing' ? '?' : null}
  </span>;
}

export function ScenarioOncoPrint({ scenarios, configurations, currentConfig, onConfigChange, preview = false, onExpand }: {
  scenarios: Scenario[];
  configurations: Configuration[];
  currentConfig: string;
  onConfigChange: (key: string) => void;
  preview?: boolean;
  onExpand?: () => void;
}) {
  const [selection, setSelection] = useState<{ task: string; config: string; condition: ScenarioCondition } | null>(null);
  const numbers = taskNumbers(configurations.flatMap(config => config.scenarios.map(scenario => scenario.id)));
  const records = configurations.map(config => new Map(config.scenarios.map(scenario => [scenario.id, scenario])));
  const rankedRows = scenarios.map(scenario => ({
    scenario,
    failures: records.filter(record => scenarioConditionState(record.get(scenario.id), 'test') === 'failed').length,
  })).sort((left, right) => right.failures - left.failures || left.scenario.id.localeCompare(right.scenario.id));
  const rows = preview ? rankedRows.slice(0, 3) : rankedRows;
  const conditions = preview ? scenarioConditions.filter(condition => condition.key === 'test') : scenarioConditions;
  const summaries = configurations.map((config, index) => ({ label: config.label,
    ...summarizeScenarioOutcomes(scenarios.map(scenario => records[index].get(scenario.id))),
  }));
  const affected = rankedRows.filter(row => row.failures > 0).length;
  const passedAcrossAll = scenarios.filter(scenario => records.every(record => scenarioConditionState(record.get(scenario.id), 'test') === 'passed')).length;
  const unassessed = summaries.reduce((total, summary) => total + summary.unassessed, 0);
  const missing = summaries.reduce((total, summary) => total + summary.missing, 0);
  const selectedConfig = configurations.find(config => config.key === selection?.config);
  const selectedScenario = selectedConfig?.scenarios.find(scenario => scenario.id === selection?.task);
  const selectedCondition = scenarioConditions.find(condition => condition.key === selection?.condition);

  return <div className={`scenario-oncoprint${preview ? ' is-preview' : ''}`}>

    <div className="onco-legend" aria-label="场景结果对照图例">
      {Object.entries(scenarioStates).map(([state, label]) => (
        <span key={state}><StatusMark state={state as ScenarioState} />{label}</span>
      ))}
    </div>
    <div className="onco-scroll" role="group" aria-label="跨配置场景状态矩阵" tabIndex={0}>
      <table className="onco-table">
        <caption className="onco-sr-only">{preview ? '受扰协作预览：按失败配置数显示前三个场景。' : '每行一个场景，每个配置包含独做、正常协作、受扰协作三个判定。按受扰协作失败的配置数从多到少排序。'}</caption>
        <colgroup><col className="onco-label-column" /></colgroup>
        {configurations.map(config => <colgroup key={config.key}><col span={conditions.length} /></colgroup>)}
        <colgroup><col className="onco-count-column" /></colgroup>
        <thead>
          <tr>
            <th rowSpan={preview ? 1 : 2} className="onco-scenario-heading" scope="col">场景</th>
            {configurations.map(config => (
              <th colSpan={conditions.length} scope="colgroup" key={config.key} className={config.key === currentConfig ? 'onco-active-config' : ''}>
                <Button size="small" aria-pressed={config.key === currentConfig}
                  aria-label={`查看配置 ${config.label}`} onClick={() => onConfigChange(config.key)}>
                  {config.label}
                </Button>
              </th>
            ))}
            <th rowSpan={preview ? 1 : 2} scope="col" title="该场景受扰协作失败的配置数，不含未评测和缺测">失败配置数</th>
          </tr>
          {!preview && <tr>{configurations.flatMap(config => conditions.map((condition, index) => (
            <th scope="col" key={`${config.key}-${condition.key}`} className={`${index === 0 ? 'onco-group-start' : ''} ${config.key === currentConfig ? 'onco-active-config' : ''}`}>
              <abbr title={condition.label}>{condition.label}</abbr>
            </th>
          )))}</tr>}
        </thead>
        <tbody>{rows.map(({ scenario, failures }) => (
          <tr key={scenario.id} data-scenario={scenario.id} className={selection?.task === scenario.id ? 'onco-selected-row' : ''}>
            <th scope="row" className="onco-scenario-heading">
              <span>{scenarioDimensions[scenario.dimension] ?? scenario.dimension}</span>
              <code>场景 {numbers.get(scenario.id)}</code>
            </th>
            {configurations.flatMap((config, configIndex) => conditions.map((condition, index) => {
              const state = scenarioConditionState(records[configIndex].get(scenario.id), condition.key);
              const selected = selection?.task === scenario.id && selection.config === config.key && selection.condition === condition.key;
              return (
                <td key={`${config.key}-${condition.key}`} className={`${index === 0 ? 'onco-group-start' : ''} ${config.key === currentConfig ? 'onco-active-config' : ''}`}>
                  <button type="button" className="onco-cell" data-state={state} data-config={config.key} data-condition={condition.key}
                    aria-pressed={selected}
                    aria-label={`场景 ${numbers.get(scenario.id)} · ${config.label} · ${condition.label}：${scenarioStates[state]}`}
                    title={`场景 ${numbers.get(scenario.id)}\n${config.label} · ${condition.label}：${scenarioStates[state]}`}
                    onClick={() => preview ? onExpand?.() : setSelection({ task: scenario.id, config: config.key, condition: condition.key })}>
                    <StatusMark state={state} />
                  </button>
                </td>
              );
            }))}
            <td><div className="onco-failure-count" aria-label={`受扰协作失败 ${failures} 个配置`}>
              <span className="onco-count-track"><i style={{ width: `${failures / Math.max(1, configurations.length) * 100}%` }} /></span>
              <strong>{failures}</strong>
            </div></td>
          </tr>
        ))}</tbody>
      </table>
    </div>
    <p className="onco-hint" role="status">
      {preview ? `前 ${rows.length}/${rankedRows.length} 个场景 · 按受扰失败配置数排序。` : `${rows.length} 个场景 · ${configurations.length} 个配置 · 点击状态格查看场景编号和判定详情。右侧仅计受扰协作失败的配置数，未评测与缺测不计为失败。`}
    </p>
    {preview && <p className="onco-preview-summary">当前范围全部 {scenarios.length} 个场景中，{affected} 个在至少一个配置下受扰协作失败。</p>}
    {!preview && <div className="chart-analysis onco-analysis" aria-label="场景结果对照图表分析">
      <h4>图表分析</h4>
      <p>当前范围共 {scenarios.length} 个场景：{affected} 个在至少一个配置下受扰协作失败，{passedAcrossAll} 个在全部 {configurations.length} 个配置下受扰协作通过。</p>
        {summaries.map(summary => <p key={summary.label}>{summary.label}：{summary.paired
          ? `在 ${summary.paired} 个配对完整且通过独做门槛的场景中，正常协作通过 ${summary.controlPassed}/${summary.paired}，受扰协作通过 ${summary.testPassed}/${summary.paired}；${summary.declined} 个由通过变为失败，${summary.recovered} 个由失败变为通过。`
          : '当前范围没有配对完整且通过独做门槛的场景。'}</p>)}
        <p>当前矩阵保留 {unassessed} 个未评测判定、{missing} 个缺测判定，均不计为失败。以上按各配置的有效场景统计，分母可能不同；跨配置通过率比较使用「同场景对比」中的共同场景。</p>
    </div>}
    {!preview && selection && selectedConfig && selectedCondition && (
      <div className="chart-analysis onco-detail" aria-label="场景判定详情">
        <div className="onco-detail-heading">
          <h4>场景详情 · {selectedConfig.label}</h4>
          <Button size="small" onClick={() => setSelection(null)}>收起详情</Button>
        </div>
        <code>场景 {numbers.get(selection.task)}</code>
        {selectedScenario && <p>{scenarioDimensions[selectedScenario.dimension] ?? selectedScenario.dimension}</p>}
        <dl>
          {scenarioConditions.map(condition => {
            const state = scenarioConditionState(selectedScenario, condition.key);
            return <div key={condition.key} className={selection.condition === condition.key ? 'is-current' : ''}>
              <dt>{condition.label}</dt><dd><StatusMark state={state} />{scenarioStates[state]}</dd>
            </div>;
          })}
        </dl>
        {selectedScenario && !selectedScenario.eligible && (
          <p>该配置未通过独做门槛，后续协作条件未运行的部分标为「未评测」。</p>
        )}
      </div>
    )}
  </div>;
}
