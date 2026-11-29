import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = process.argv[2];
assert(root, 'Usage: node scripts/import-video-mme.mjs <video_mme_v2_pilot>');
const read = (...parts) => JSON.parse(readFileSync(join(...parts), 'utf8'));
const design = { A: [false, false], B: [false, true], C: [true, false], D: [true, true] };
const fields = { seconds: row => row.runtime.elapsed_seconds, input: row => row.runtime.token_usage?.inputTokens,
  output: row => row.runtime.token_usage?.outputTokens, total: row => row.runtime.token_usage?.totalTokens };
const extension = read(root, 'extension_10', 'results', 'summary.json');

function verify(cases, summary) {
  assert(summary.complete);
  assert.equal(cases.length, summary.planned_per_condition);
  for (const [condition, expected] of Object.entries(summary.conditions)) {
    assert.equal(cases.length, expected.scored);
    assert.equal(cases.filter(item => item.runs[condition].score === 1).length, expected.correct);
  }
  for (const [comparison, counts] of Object.entries(summary.comparisons)) {
    const [before, after] = comparison.split('_to_');
    assert.equal(cases.length, counts.paired);
    assert.equal(cases.filter(item => item.runs[before].score < item.runs[after].score).length, counts.wrong_to_right);
    assert.equal(cases.filter(item => item.runs[before].score > item.runs[after].score).length, counts.right_to_wrong);
  }
}

function importBatch(folder, batch, summary) {
  const cases = new Map(read(folder, 'tasks.json').tasks.map(task => [task.question_id, {
    id: task.question_id, category: task.second_head, skill: task.third_head, question: task.question,
    batch, expected: task.answer, frames: task.frames.map(frame => frame.seconds), runs: {},
  }]));
  const rows = join(folder, 'results', 'rows');
  for (const file of readdirSync(rows).filter(file => file.endsWith('.json'))) {
    const row = read(rows, file);
    const item = cases.get(row.question_id);
    assert(item && Object.hasOwn(design, row.condition) && !Object.hasOwn(item.runs, row.condition), file);
    assert.deepEqual([row.has_frames, row.strategy_prompt], design[row.condition], file);
    assert.deepEqual(row.frame_timestamps, row.has_frames ? item.frames : [], file);
    assert(row.valid && row.expected === item.expected && /^[A-H]$/.test(row.prediction), file);
    assert.equal(row.score, Number(row.prediction === item.expected), file);
    const metrics = Object.fromEntries(Object.entries(fields).map(([key, get]) => {
      const value = get(row);
      return [key, Number.isFinite(value) && value >= 0 ? value : null];
    }));
    item.runs[row.condition] = { score: row.score, prediction: row.prediction, ...metrics };
  }
  const result = [...cases.values()];
  for (const item of result) assert.equal(Object.keys(item.runs).length, 4, item.id);
  verify(result, summary);
  return result;
}

const cases = [
  ...importBatch(root, 'pilot', read(root, 'results', 'summary.json')),
  ...importBatch(join(root, 'extension_10'), 'extension', extension.added_10),
];
assert.equal(new Set(cases.map(item => item.id)).size, cases.length);
verify(cases, extension.combined_30);
const { model, effort, comparisons } = extension.combined_30;
const output = new URL('../../../data/processed/video-mme-v2/gpt-6.1-sol/', import.meta.url);
mkdirSync(output, { recursive: true });
writeFileSync(new URL('results.json', output), `${JSON.stringify({ model, effort, comparisons, cases }, null, 2)}\n`);
console.log(`Verified ${cases.length} unique questions / ${cases.length * 4} runs.`);