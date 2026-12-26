import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { readFile, readDate, readFY, findJsonError } from '../site/js/read.js'; import { buildStory, money } from '../site/js/story.js';
const T = '2026-12-25', load = (n) => readFileSync(new URL(`../site/data/${n}.json`, import.meta.url), 'utf8');
const tell = (n) => buildStory(readFile(load(n)), T), from = (filings, x = {}) => buildStory(readFile(JSON.stringify({ company: 'X', filings, ...x })), T);
const acc = (y, revenue, profit, x = {}) => ({ id: `A${y}`, form: 'Accounts', filed: `${y + 1}-10-30`, financial_year: `${y}-${String((y + 1) % 100).padStart(2, '0')}`, unit: 'lakhs', revenue, profit, ...x });
const ids = (s, l) => s.checks.filter((c) => c.level === l).map((c) => c.id), yr = (s, l) => s.years.find((y) => y.label === l);

test('Tarangini: figures', () => {
  const s = tell('tarangini-packaging');
  assert.deepEqual(s.years.map((y) => y.rev && y.rev / 1e5), [18.4, 96.4, 214.7, 198.3, null, 412.9, 638, null, 1124.6]);
  assert.deepEqual(s.years.map((y) => y.pro && y.pro / 1e5), [-3.1, 4.1, 18.2, -22.6, null, 29.8, 54, null, 102.3]);
  assert.equal(yr(s, '2023-24').status, 'Under Review'); assert.equal(s.checks[0].alt.rev, 89100000); // the likely reading is offered, never used
});
test('Tarangini: problems', () => {
  const s = tell('tarangini-packaging');
  assert.deepEqual(ids(s, 'check'), ['unit-2023', 'gap-2020', 'loan-S1190']);
  assert.deepEqual(ids(s, 'settled'), ['twice-2021', 'dates', 'dup-S1081', 'units', 'returns']);
  assert.match(s.checks[2].why, /2023 filings/); assert.equal(s.left.length, 0);
});
test('Tarangini: words', () => {
  const s = tell('tarangini-packaging'), t = s.headline.replace(/\u00a0/g, ' ');
  assert.equal(t, 'From ₹18 lakh to ₹11 crore in revenue, with one setback');
  assert.equal(yr(s, '2024-25').title, 'The best year we can confirm'); assert.equal(yr(s, '2017-18').title, 'First profit');
  assert.equal(yr(s, '2021-22').title, 'Back in profit'); assert.doesNotMatch(yr(s, '2021-22').text, /%|times/);
});
test('Coral Bay: no unit warning, honest last year', () => {
  const s = tell('coral-bay-logistics');
  assert.deepEqual(ids(s, 'check'), ['gap-2020', 'loan-L1190']);
  assert.equal(yr(s, '2024-25').title, 'More revenue, less profit'); assert.match(s.summary, /rose 25% but profit fell 17%/);
  assert.equal(yr(s, '2021-22').rev, 32000000);
});
test('difficult sample files', () => {
  assert.equal(tell('tests/empty').years.length, 0);
  const b = readFile(load('tests/broken')); assert.equal(b.ok, false); assert.match(b.title, /line \d+/); assert.ok(b.snippet);
  const s = tell('tests/bad-records'); assert.equal(s.left.length, 4); assert.ok(s.years.length);
  assert.equal(yr(s, '2022-23').title, 'Accounts we can’t read');
  const l = tell('tests/very-long'); assert.equal(l.years.length, 38); assert.equal(ids(l, 'check').length, 0);
});
test('unreadable input never throws', () => {
  for (const t of ['', '   ', null, 'hello', '{', '[1,2', '{"a":1}', 'null', '42', '"x"', '{"filings":{}}', '%PDF-1.4']) { const r = readFile(t); assert.equal(r.ok, false, String(t)); assert.ok(r.title && r.body); }
  for (const f of [[null, 3, [], {}, { form: 'Accounts' }], [{ form: 'Director left', filed: '2020-01-01' }], [{ form: 'Incorporation', filed: '2020-02-10', directors: 'x' }], [{ form: 'Loan repaid', filed: '2020-01-01', amount_inr: 5 }]]) assert.ok(from(f).headline);
});
test('dates and years', () => {
  assert.equal(readDate('29/10/2019').iso, '2019-10-29'); assert.equal(readDate('2019-02-30'), null); assert.equal(readDate('05/04/2020').unsure, true);
  assert.equal(readFY('1999-00'), 1999); assert.equal(readFY('2019-21'), null);
  assert.equal(findJsonError('{"a":1}'), null);
});
test('edges: one year, zero revenue, end-of-run unit slip, steady growth', () => {
  assert.match(from([acc(2020, 50, 5)]).headline, /only year/);
  const z = from([acc(2020, 0, -5), acc(2021, 0, -6)]); assert.equal(z.keeps, null); assert.doesNotMatch(z.headline + z.summary, /NaN|Infinity/);
  const e = from([acc(2020, 400, 5), acc(2021, 500, 6), acc(2022, 6, 0.1)]); assert.deepEqual(ids(e, 'check'), ['jump-2022']); assert.equal(e.years[2].status, 'Accepted');
  assert.equal(from([acc(2020, 10, 1), acc(2021, 40, 2), acc(2022, 200, 9), acc(2023, 900, 30)]).open, 0);
  assert.equal(from([acc(2020, 5, 1), acc(2020, 6, 1, { id: 'B' })]).checks[0].level, 'check');
});
test('set up in March: first accounts are due the next year', () => {
  const s = from([{ id: 1, form: 'Incorporation', filed: '2020-03-05' }, acc(2020, 5, 1), acc(2021, 6, 1)]); assert.equal(s.open, 0); assert.equal(s.years[0].missing, false);
});
test('money', () => { assert.equal(money(1840000), '₹18.4\u00a0lakh'); assert.equal(money(-2260000), '−₹22.6\u00a0lakh'); assert.equal(money(112460000), '₹11.25\u00a0crore'); assert.equal(money(500), '₹500'); });
