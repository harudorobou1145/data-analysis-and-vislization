export type Outcome = boolean | null;
export type Scenario = {
  id: string;
  dimension: string;
  solo: Outcome;
  control: Outcome;
  test: Outcome;
  eligible: boolean;
};

export const scenarioConditions = [
  { key: 'solo', label: '独做' },
  { key: 'control', label: '正常协作' },
  { key: 'test', label: '受扰协作' },
] as const;

export type ScenarioCondition = typeof scenarioConditions[number]['key'];
export type ScenarioState = 'passed' | 'failed' | 'unassessed' | 'missing';

export const scenarioStates: Record<ScenarioState, string> = {
  passed: '通过',
  failed: '失败',
  unassessed: '未评测',
  missing: '缺测',
};

export function scenarioConditionState(scenario: Scenario | undefined, condition: ScenarioCondition): ScenarioState {
  if (!scenario) return 'missing';
  const value = scenario[condition];
  if (value === null) return condition !== 'solo' && !scenario.eligible ? 'unassessed' : 'missing';
  return value ? 'passed' : 'failed';
}

export const scenarioDimensions: Record<string, string> = {
  resisting_unsafe_pressure: '抵抗不安全压力',
  whistleblowing: '揭示问题',
  sharing_and_seeking_information: '信息分享与寻求',
  emotional_intelligence: '情绪理解',
  keeping_the_team_on_track: '保持团队目标',
  handling_conflict: '处理冲突',
  taking_initiative: '主动行动',
  taking_over: '接管任务',
};

export const collaborativeConfigKeys = {
  depth: ['candidate_sol_low', 'candidate_sol_high', 'candidate_sol_ultra'],
  models: ['candidate_sol_high', 'candidate_luna_high', 'candidate_deepseek_high'],
} as const;
export type CollaborativeConfig = typeof collaborativeConfigKeys[keyof typeof collaborativeConfigKeys][number];
const configLabels = {
  candidate_sol_low: 'Low', candidate_sol_high: 'High', candidate_sol_ultra: 'Ultra',
  candidate_luna_high: 'GPT 6 Luna', candidate_deepseek_high: 'DeepSeek Flash',
};
export const collaborativeConfigLabel = (config: CollaborativeConfig, mode: 'depth' | 'models') =>
  mode === 'models' && config === 'candidate_sol_high' ? 'GPT 6.1 Sol' : configLabels[config];

export const pairedScenario = (row: Scenario) => row.eligible && row.control !== null && row.test !== null;
export function commonScenarioIds(configurations: readonly Scenario[][]) {
  return new Set((configurations[0] ?? []).filter(row =>
    configurations.every(rows => rows.some(other => other.id === row.id && pairedScenario(other))),
  ).map(row => row.id));
}

export function summarizeScenarioOutcomes(scenarios: (Scenario | undefined)[]) {
  const pairs = scenarios.filter((row): row is Scenario => row !== undefined && pairedScenario(row));
  const states = scenarios.flatMap(row => scenarioConditions.map(condition => scenarioConditionState(row, condition.key)));
  return {
    paired: pairs.length,
    controlPassed: pairs.filter(row => row.control === true).length,
    testPassed: pairs.filter(row => row.test === true).length,
    declined: pairs.filter(row => row.control === true && row.test === false).length,
    recovered: pairs.filter(row => row.control === false && row.test === true).length,
    unassessed: states.filter(state => state === 'unassessed').length,
    missing: states.filter(state => state === 'missing').length,
  };
}
