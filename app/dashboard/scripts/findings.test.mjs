import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { formalRows, summarizeComparison } from '../src/findings-data.ts';
const row = (task, effort, score, more = {}) => ({ task, effort, score, seconds: null, total: null, model: 'gpt-6.1-sol', ...more });

test('findings use all required groups and equal task weights, preserving zero scores', () => {
  const summary = summarizeComparison([
    row('a', 'low', 0), row('a', 'low', 10), row('a', 'high', 10), row('a', 'ultra', 10),
    row('b', 'low', 0), row('b', 'high', 0), row('b', 'ultra', 0),
    row('incomplete', 'low', 100), row('incomplete', 'high', 100), row('incomplete', 'ultra', null),
  ], 'depth', ['low', 'high', 'ultra']);
  assert.equal(summary.counts.score, 2);
  assert.deepEqual(summary.groups.map(group => group.score), [2.5, 5, 5]);
  assert.equal(summarizeComparison([row('a', 'low', 10)], 'depth', ['low', 'high', 'ultra']).counts.score, 0);
});

test('resource summaries require complete metric pairs within the scored cohort', () => {
  const rows = ['low', 'high', 'ultra'].flatMap(effort => [
    row('score-only', effort, 5, { seconds: effort === 'ultra' ? null : 100, total: 0 }),
    row('complete', effort, 5, { seconds: 2, total: 10 }),
    row('unscored', effort, null, { seconds: 500, total: 500 }),
  ]);
  const summary = summarizeComparison(rows, 'depth', ['low', 'high', 'ultra']);
  assert.deepEqual(summary.counts, { score: 2, seconds: 1, total: 2 });
  assert.deepEqual(summary.groups.map(group => group.seconds), [2, 2, 2]);
  assert.deepEqual(summary.groups.map(group => group.total), [5, 5, 5]);
});

test('model comparison fixes High and formal results exclude repairs and pilots', () => {
  const data = { rows: [
    row('a', 'high', 100, { dataset: 'humanevalplus', phase: 'initial' }),
    row('b', 'high', 0, { dataset: 'humanevalplus', phase: 'repair' }),
    row('c', 'high', 100, { dataset: 'subjective_60', phase: 'formal' }),
    row('d', 'high', 0, { dataset: 'subjective_60', phase: 'pilot' }),
  ] };
  assert.equal(formalRows(data, 'humanevalplus').length, 1);
  assert.equal(formalRows(data, 'subjective_60').length, 1);
  assert.equal(summarizeComparison([row('a', 'low', 100)], 'models', ['gpt-6.1-sol']).counts.score, 0);
});

test('published findings reproduce the current HumanEval+ and HSS task aggregates', () => {
  const data = JSON.parse(readFileSync(new URL('../public/analysis-data.json', import.meta.url), 'utf8'));
  const code = summarizeComparison(formalRows(data, 'humanevalplus'), 'depth', ['low', 'high', 'ultra']);
  assert.equal(code.counts.score, 100);
  assert.deepEqual(code.groups.map(group => group.score), [96, 96, 95]);
  const hss = summarizeComparison(formalRows(data, 'hss'), 'models', ['gpt-6.1-sol', 'gpt-6-luna', 'deepseek-flash']);
  assert.equal(hss.counts.score, 20);
  assert.deepEqual(hss.groups.map(group => Math.round(group.score * 100) / 100), [4.42, 2.75, 3.92]);
});
