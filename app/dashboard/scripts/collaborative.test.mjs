import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { scenarioConditions, scenarioConditionState, commonScenarioIds, summarizeScenarioOutcomes } from '../src/collaborative-data.ts';

const results = JSON.parse(readFileSync(new URL('../../../data/processed/collaborative/mixed-models/results.json', import.meta.url), 'utf8'));

test('OncoPrint preserves all three outcomes for every scenario in all configurations', () => {
  for (const scenarios of Object.values(results)) {
    assert.equal(scenarios.length, 10);
    for (const scenario of scenarios) {
      for (const condition of scenarioConditions) {
        const value = scenario[condition.key];
        const expected = value === null
          ? condition.key !== 'solo' && !scenario.eligible ? 'unassessed' : 'missing'
          : value ? 'passed' : 'failed';
        assert.equal(scenarioConditionState(scenario, condition.key), expected);
      }
    }
  }
});

test('OncoPrint distinguishes gate-skipped, missing, and failed collaboration outcomes', () => {
  const skipped = { solo: false, control: null, test: null, eligible: false };
  const missing = { solo: true, control: true, test: null, eligible: true };
  assert.equal(scenarioConditionState(skipped, 'solo'), 'failed');
  assert.equal(scenarioConditionState(skipped, 'control'), 'unassessed');
  assert.equal(scenarioConditionState(missing, 'test'), 'missing');
  assert.equal(scenarioConditionState({ ...missing, test: false }, 'test'), 'failed');
  assert.equal(scenarioConditionState({ ...missing, solo: null }, 'solo'), 'missing');
  assert.equal(scenarioConditionState(undefined, 'test'), 'missing');
});


test('preview and detail comparisons use the same complete, gate-passed scene cohort', () => {
  const row = (id, values = {}) => ({ id, dimension: 'test', solo: true, control: true, test: true, eligible: true, ...values });
  const first = [row('shared'), row('skipped'), row('missing'), row('absent'), row('failed')];
  const second = [row('shared'), row('skipped', { solo: false, eligible: false }), row('missing', { test: null }), row('failed', { control: false, test: false })];
  assert.deepEqual([...commonScenarioIds([first, second])], ['shared', 'failed']);
  assert.equal(commonScenarioIds([first, []]).size, 0);
  assert.equal(commonScenarioIds([]).size, 0);
});


test('matrix analysis separates paired changes from skipped and missing outcomes', () => {
  const row = values => ({ id: 'test', dimension: 'test', solo: true, control: true, test: true, eligible: true, ...values });
  const summary = summarizeScenarioOutcomes([
    row({}), row({ test: false }), row({ control: false }), row({ control: false, test: false }),
    row({ solo: false, eligible: false, control: null, test: null }), row({ test: null }), undefined,
  ]);
  assert.deepEqual(summary, { paired: 4, controlPassed: 2, testPassed: 2, declined: 1, recovered: 1, unassessed: 2, missing: 4 });
  assert.deepEqual(summarizeScenarioOutcomes([]), { paired: 0, controlPassed: 0, testPassed: 0, declined: 0, recovered: 0, unassessed: 0, missing: 0 });
});
