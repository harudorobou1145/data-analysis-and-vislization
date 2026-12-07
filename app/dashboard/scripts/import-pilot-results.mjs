import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const source = process.argv[2];
const arxivOnly = process.argv[3] === '--arxiv-only';
if (!source) throw new Error('Usage: node scripts/import-pilot-results.mjs <local results directory> [--arxiv-only]');

const read = async (filename) => JSON.parse(await readFile(join(source, filename), 'utf8'));
const arxiv = await read('arxivmath-trilingual-results.json');

const languages = ['zh', 'ja', 'en'];
const trilingual = {
  dataset: arxiv.dataset,
  model: arxiv.model,
  effort: arxiv.effort,
  seed: arxiv.seed,
  answer_count: arxiv.answer_count,
  planned_count: arxiv.planned_count,
  cases: arxiv.cases.map(({ id, source, responses }, index) => {
    if (!/^\d{4}\.\d+(?:v\d+)?$/.test(source)) throw new Error(`Unexpected arXiv identifier for case ${id}`);
    return {
      id: index + 1,
      source,
      responses: Object.fromEntries(languages.map(language => {
        const row = responses[language];
        return [language, {
          answered: row.answer != null,
          correct: row.correct,
          seconds: row.seconds,
          input_tokens: row.input_tokens ?? null,
          output_tokens: row.output_tokens ?? null,
        }];
      })),
    };
  }),
};

const processed = new URL('../../../data/processed/', import.meta.url);
async function writeResult(path, result) {
  const folder = new URL(path, processed);
  await mkdir(folder, { recursive: true });
  await writeFile(new URL('results.json', folder), `${JSON.stringify(result, null, 2)}\n`, 'utf8');
}

if (arxivOnly) {
  await writeResult('arxivmath/gpt-6.1-sol/', trilingual);
} else {
  const [legacy, gomoku] = await Promise.all([read('language-duel-results.json'), read('gomoku-results.json')]);
  const bilingual = legacy.language.map(({ id, category, language, expected, prediction, correct, status, seconds, inputTokens, outputTokens }) => ({
    id, category, language, expected, prediction, correct, status, seconds, inputTokens, outputTokens,
  }));
  const connectFour = legacy.duel.map(({ id, models, opening, turns, status, winner }) => ({
    id, models, opening, status, winner,
    turns: turns.map(({ player, column, row, board, win, seconds, inputTokens, outputTokens }) => ({
      player, column, row, board, win, seconds, inputTokens, outputTokens,
    })),
  }));
  const replay = {
    boardSize: gomoku.boardSize,
    effort: gomoku.effort,
    models: gomoku.models,
    games: gomoku.games.map(({ id, models, turns, status, winner, line, issue }) => ({
      id, models, status, winner, line,
      issue: issue && { side: issue.side, reason: issue.reason === 'insufficient_balance' ? issue.reason : 'request_failed' },
      turns: turns.map(({ side, row, col, seconds, inputTokens, outputTokens }) => ({
        side, row, col, seconds, inputTokens, outputTokens,
      })),
    })),
  };

  await Promise.all([
    ['arxivmath/gpt-6.1-sol/', trilingual],
    ['bilingual-math/gpt-6.1-sol/', bilingual],
    ['connect-four/matchups/', connectFour],
    ['gomoku/matchups/', replay],
  ].map(([path, result]) => writeResult(path, result)));
}
