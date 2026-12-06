import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import { appRoot, exportData } from './export-data.mjs';
import { groupsFor, inMode, taskMean } from '../src/data.ts';
import { byCondition, distribution, humanChartId, taskMatches, tokenComposition } from '../src/humaneval-data.ts';

const root = path.resolve(appRoot, '../../data/processed');
let cache;
const data = () => cache ??= exportData(root);
const row = extra => ({ input: 100, output: 40, reasoning: 10, ...extra });

test('HumanEval quartiles use linear interpolation and Tukey whiskers use real observations', () => {
  const s = distribution([0, 1, 2, 3, 100, null, undefined, -1, Infinity]);
  assert.equal(s.n, 5);
  assert.deepEqual([s.low, s.q1, s.median, s.q3, s.high], [0, 1, 2, 3, 3]);
  assert.deepEqual(s.outliers, [100]);
  assert.equal(s.mean, 21.2);
  assert.equal(distribution([null, undefined]), null);
  assert.deepEqual(distribution([3, 3, 3, 3, 3, 9]).outliers, [9]);
  const even = distribution([1, 2, 3, 4, 5, 6, 7, 8]);
  assert.deepEqual([even.q1, even.median, even.q3], [2.75, 4.5, 6.25]);
});

test('Token stack uses one denominator, subtracts reasoning, and falls back without zero-imputing', () => {
  const complete = tokenComposition([row({}), row({ input: 200, output: 60, reasoning: 20 })]);
  assert.equal(complete.n, 2);
  assert.deepEqual([complete.input, complete.reasoning, complete.nonReasoning, complete.total], [150, 15, 35, 200]);
  assert.equal(complete.input + complete.reasoning + complete.nonReasoning, complete.total);
  const missing = tokenComposition([row({}), row({ input: 200, output: 60, reasoning: null })]);
  assert.equal(missing.n, 2);
  assert.equal(missing.reasoningKnown, 1);
  assert.equal(missing.split, false);
  assert.equal(missing.reasoning, null);
  assert.equal(missing.nonReasoning, null);
  assert.equal(missing.input + missing.output, missing.total);
  assert.equal(tokenComposition([row({ input: null }), row({})]).n, 1);
  assert.equal(tokenComposition([row({ reasoning: 41 })]).split, false);
  assert.equal(tokenComposition([row({ input: 0, output: 0, reasoning: 0 })]).split, true);
});

test('real HumanEval cohorts retain their original pass rates and tool counts', () => {
  const expected = { depth: [[96, 93, 3.07], [96, 95, 3.08], [95, 96, 3.07]], models: [[96, 95, 3.08], [93, 89, 3.23], [96, 32, 3.85]] };
  for (const mode of ['depth', 'models']) {
    const groups = groupsFor(mode), rows = data().rows.filter(r => r.dataset === 'humanevalplus' && inMode(r, mode));
    assert.equal(rows.length, 300);
    byCondition(rows, mode, groups).forEach(({ rows }, i) => {
      assert.equal(rows.length, 100);
      assert.equal(new Set(rows.map(r => r.task)).size, 100);
      const standard = rows.filter(r => r.toolTraceComplete && r.toolTrace.map(e => e.kind).join(',') === 'read,write,command').length;
      assert.deepEqual([taskMean(rows), standard, Math.round(rows.reduce((s, r) => s + r.toolCalls, 0)) / rows.length], expected[mode][i]);
    });
  }
});

test('published traces match structured initial events and private audit coverage without leaking payloads', () => {
  const selected = data().rows.filter(r => r.dataset === 'humanevalplus' && (inMode(r, 'depth') || inMode(r, 'models')));
  assert.equal(selected.length, 500);
  assert.equal(selected.reduce((a, r) => a + r.toolTrace.length, 0), 1630);
  for (const model of new Set(selected.map(r => r.model))) {
    const source = JSON.parse(fs.readFileSync(path.join(root, 'humanevalplus', model, 'tool_events.json'), 'utf8'));
    for (const r of selected.filter(r => r.model === model)) {
      const original = source.filter(e => e.run_id === r.id.split(':').at(-1)).sort((a, b) => a.event_index - b.event_index);
      assert.equal(r.toolAuditVerified, true);
      assert.equal(r.toolTraceComplete, true);
      assert.equal(r.toolTrace.length, r.toolCalls);
      assert.equal(r.toolTrace.length, original.length);
      r.toolTrace.forEach((event, i) => {
        assert.equal(event.order, original[i].event_index);
        assert.equal(event.error, original[i].is_error);
        assert.equal(event.seconds, original[i].duration_seconds);
        assert.equal(event.exitCode, original[i].exit_code);
      });
      const serialized = JSON.stringify(r.toolTrace);
      assert.ok(!/sk-[a-zA-Z0-9_-]{20,}|[A-Z]:[\\/]|"(?:content|arguments|stdout|stderr|path|command|call_id)":/.test(serialized));
    }
  }
  assert.ok(data().rows.filter(r => r.dataset !== 'humanevalplus').every(r => !('toolTrace' in r)));
});

test('EP047 and EP032 preserve actual first-run paths, independent of their official verdict', () => {
  const rows = data().rows.filter(r => r.dataset === 'humanevalplus' && inMode(r, 'models'));
  const sol = rows.find(r => r.model === 'gpt-6.1-sol' && r.task === 'EP047');
  assert.deepEqual(sol.toolTrace.map(e => [e.kind, e.error]), [['read', false], ['write', false], ['command', true], ['write', false], ['command', false]]);
  assert.equal(sol.score, 100);
  const ds = rows.find(r => r.model === 'deepseek-flash' && r.task === 'EP032');
  assert.equal(ds.toolTrace.length, 12);
  assert.ok(ds.toolTrace.every(e => e.error === false));
  assert.equal(ds.score, 0);
  assert.ok(rows.filter(r => r.task === 'EP047' || r.task === 'EP032').every(r => r.toolTimeValid));
});

test('HumanEval routes expose only the retained three views', () => {
  for (const id of ['score', 'resources', 'process']) assert.equal(humanChartId(id), id);
  for (const id of [null, '', 'flows', 'he-flows', 'behavior', 'test-results', 'cost-quality', 'requests']) assert.equal(humanChartId(id), undefined);
});

test('timeline filters retain actual exceptions, repeated actions and official failures', () => {
  const rows = data().rows.filter(r => r.dataset === 'humanevalplus' && inMode(r, 'models'));
  const sol = rows.find(r => r.model === 'gpt-6.1-sol' && r.task === 'EP047');
  assert.ok(taskMatches(sol, 'errors') && taskMatches(sol, 'writes') && taskMatches(sol, 'commands'));
  assert.equal(taskMatches(sol, 'failed'), false);
  const ds = rows.find(r => r.model === 'deepseek-flash' && r.task === 'EP032');
  assert.equal(taskMatches(ds, 'errors'), false);
  assert.equal(taskMatches(ds, 'failed'), true);
});
