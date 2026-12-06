import test from 'node:test';
import assert from 'node:assert/strict';
import { efficiencyFrontier, groupsFor, inMode, matchingTasks, mean, median, overviewStats, pairedMetrics, taskMean } from '../src/data.ts';

test('task averaging does not overweight repeats or replace missing values', () => {
  assert.equal(taskMean([{ task: 'A', score: 10 }, { task: 'A', score: 10 }, { task: 'B', score: 0 }]), 5);
  assert.equal(mean([0, null, 10]), 5);
  assert.equal(mean([null]), null);
  assert.equal(median([null, 0, 10]), 5);
});

test('common tasks intersect valid scores of observed conditions', () => {
  const rows = [
    { task: 'A', effort: 'low', score: 10 },
    { task: 'A', effort: 'high', score: 8 },
    { task: 'B', effort: 'low', score: 9 },
    { task: 'B', effort: 'high', score: null },
  ];
  assert.deepEqual(matchingTasks(rows, 'depth', groupsFor('depth')).map(row => row.task), ['A', 'A']);
});

test('paired metrics compare the same tasks and requests and give repeats equal task weight', () => {
  const rows = [
    { task: 'A', effort: 'low', score: 10, seconds: 0 },
    { task: 'A', effort: 'low', score: 10, seconds: 4 },
    { task: 'A', effort: 'low', score: 0, seconds: null },
    { task: 'B', effort: 'low', score: 0, seconds: 8 },
    { task: 'A', effort: 'high', score: 7, seconds: 14 },
    { task: 'B', effort: 'high', score: 8, seconds: 18 },
    { task: 'C', effort: 'high', score: 8, seconds: 100 },
    { task: 'B', effort: 'ultra', score: 8, seconds: null },
  ];
  const { taskCount, conditions } = pairedMetrics(rows, 'depth', groupsFor('depth'), ['score', 'seconds']);
  assert.equal(taskCount, 2);
  assert.deepEqual(conditions.map(({ group, score, seconds }) => [group.key, score, seconds]), [
    ['low', 5, 5], ['high', 7.5, 16],
  ]);
});

test('efficiency frontier keeps exact ties and removes points that cost more for the same score', () => {
  const points = [
    { id: '1', cost: 5, score: 8 },
    { id: '2', cost: 8, score: 8 },
    { id: '3', cost: 9, score: 10 },
    { id: '4', cost: 5, score: 8 },
  ];
  assert.deepEqual(efficiencyFrontier(points).map(point => point.id), ['1', '4', '3']);
});

test('selection preserves exact model names and max is not ultra', () => {
  assert.equal(inMode({ model: 'gpt-6.1-sol', effort: 'max' }, 'depth'), false);
  assert.equal(inMode({ model: 'gpt-6.1-sol', effort: 'ultra' }, 'depth'), true);
  assert.equal(inMode({ model: 'deepseek-v4.1-flash', effort: 'high' }, 'models'), false);
  assert.equal(inMode({ model: 'deepseek-flash', effort: 'high' }, 'models'), true);
});

test('overview counts strategies separately from model/effort conditions and excludes pilots', () => {
  const data = { datasets: [{ id: 'formal', kind: '代码任务' }, { id: 'pilot', kind: '预实验' }], rows: [
    { dataset: 'formal', model: 'gpt-6.1-sol', effort: 'high' },
    { dataset: 'formal', model: 'gpt-6.1-sol', effort: 'low' },
    { dataset: 'formal', model: 'deepseek-flash', effort: 'high' },
    { dataset: 'pilot', model: 'gpt-6.1-sol', effort: 'high' },
  ] };
  const top = { cases: Array(80), runs: Array(240) };
  assert.deepEqual(overviewStats(data, top, 'prompts'), { datasetsTotal: 2, datasetsCurrent: 1, recordsCurrent: 240, recordsTotal: 243 });
  assert.equal(overviewStats(data, top, 'depth').recordsCurrent, 2);
  assert.equal(overviewStats(data, top, 'models').recordsCurrent, 2);
  assert.equal(overviewStats(data, null, 'prompts').recordsCurrent, null);
});
