import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { readFile } from '../site/js/read.js'; import { buildStory, money, trim } from '../site/js/story.js'; import { cover, chapters, insights } from '../site/js/chronicle.js'; import { bigger } from '../site/js/bigger.js';
const T = '2026-12-25', tell = (n) => buildStory(readFile(readFileSync(new URL(`../site/data/${n}.json`, import.meta.url), 'utf8')), T);
const from = (filings) => buildStory(readFile(JSON.stringify({ company: 'X', filings })), T), acc = (y, revenue, profit, unit = 'lakhs') => ({ id: `A${y}`, form: 'Accounts', filed: `${y + 1}-10-30`, financial_year: `${y}-${String((y + 1) % 100).padStart(2, '0')}`, unit, revenue, profit });
const plain = (s) => s.replace(/\u00a0/g, ' ');
test('chapters follow the figures', () => {
  assert.deepEqual(chapters(tell('tarangini-packaging')).list.map((c) => c.kind), ['beginning', 'early', 'setback', 'gap', 'recovery', 'expansion', 'gap', 'latest']);
  const l = chapters(tell('tests/very-long')); assert.ok(l.list.length <= 8); assert.equal(l.list.at(-1).kind, 'latest');
  assert.deepEqual(chapters(from([acc(2020, 5, 1), acc(2021, 6, 2), acc(2022, 8, 3)])).list.map((c) => c.kind), ['beginning', 'early', 'latest']);
});
test('cover lines', () => {
  const c = cover(tell('tarangini-packaging')); assert.equal(plain(c.headline), '₹18 lakh became ₹11 crore'); assert.match(c.line, /61 times in eight years, with one setback/);
  assert.match(cover(tell('coral-bay-logistics')).line, /profit fell 17% in the latest/);
  assert.match(cover(from([acc(2020, 90, 1), acc(2021, 40, -2)])).headline, /shrank/); assert.match(cover(from([acc(2020, 0, -1), acc(2021, 0, -2)])).headline, /No revenue/);
  assert.match(plain(cover(from([acc(2020, 90000, 1, 'crore'), acc(2021, 240000, 2, 'crore')])).headline), /₹2\.4.lakh crore/);
});
test('every finding about a record can show it, and no text breaks', () => {
  for (const n of ['tarangini-packaging', 'coral-bay-logistics', 'tests/bad-records', 'tests/very-long']) {
    const s = tell(n); for (const c of s.checks) if (!/^gap/.test(c.id)) assert.ok(c.recs?.length, c.id);
    for (const i of Object.values(insights(s)).flat()) { assert.doesNotMatch(i.text, /undefined|NaN|Infinity|null/); assert.ok(['reported', 'calculated', 'reading', 'missing'].includes(i.kind)); }
  }
  assert.ok(insights(from([{ form: 'Director left', filed: '2020-01-01', name: 'A' }])));
});

test('every flag on a year leads to a finding that exists', () => {
  for (const n of ['tarangini-packaging', 'coral-bay-logistics', 'tests/bad-records', 'sample-filings']) {
    const s = tell(n), ids = new Set(s.checks.map((c) => c.id));
    for (const y of s.years) for (const t of y.tags) assert.ok(ids.has(t.ref), `${n} ${y.label}: ${t.text}`);
  }
  assert.equal(tell('sample-filings').left.length, 0);
});

test('the bigger picture has five honest cards for any file', () => {
  const see = (s) => bigger(s, insights(s)), files = ['tarangini-packaging', 'coral-bay-logistics', 'sample-filings', 'tests/bad-records', 'tests/very-long'].map(tell);
  const odd = [from([acc(2020, 5, 1)]), from([acc(2020, 5, -1), acc(2021, 4, -2)]), from([acc(2020, 0, 0), acc(2021, 0, 0)]), from([acc(2020, 5, 1), acc(2021, 6, 2)]), from([acc(2020, 5, 1), acc(2021, 500, 2)]), from([acc(2020, 90, 9), acc(2021, 80, 7)]), from([{ form: 'Director left', filed: '2020-01-01', name: 'A' }])];
  for (const s of [...files, ...odd]) {
    const c = see(s); assert.deepEqual(c.map((x) => x.id), ['rise', 'fall', 'trend', 'edge', 'ask']);
    for (const x of c) { assert.doesNotMatch(JSON.stringify([x.figure, x.say ?? '', x.line, x.figures, x.sums, x.pair ?? '', x.limits]), /undefined|NaN|Infinity|null,|null\]/); assert.ok(['reported', 'calculated', 'reading', 'missing'].includes(x.kind)); assert.ok(x.figure && x.line); }
  }
  const [t, c] = files.map(see); assert.equal(plain(t[1].figure), '₹22.6 lakh'); assert.deepEqual(t[4].pair.map((p) => plain(p[1])), ['₹8.91 lakh', '₹8.91 crore']); assert.deepEqual(c[4].pair.map((p) => plain(p[1])), ['₹3 crore', '₹3.2 crore']);
  assert.match(see(odd[1])[0].figure, /No profit/); assert.equal(see(odd[3])[1].figure, 'None on file'); assert.equal(plain(see(odd[5])[1].figure), '₹2 lakh');
});

test('a file whose filings have no readable date still makes a story, and an unnamed file is not called a company', () => {
  const f = readFile(JSON.stringify({ filings: [{ id: 'A', form: 'Accounts', filed: '31/02/2023', financial_year: '2022-23', unit: 'lakhs', revenue: 5, profit: 1 }] }));
  assert.equal(f.unnamed, true);
  const s = buildStory(f, T); assert.equal(s.usedCount, 1); assert.equal(s.records.filter((r) => r.date).length, 0);
  cover(s); chapters(s); insights(s); assert.equal(bigger(s, insights(s)).length, 5);
});

test('huge amounts are said in words, never as a row of zeros', () => {
  const say = (v) => money(v).replace(/\u00a0/g, ' ');
  assert.deepEqual([9.99e11, 1e12, 3.3e15, 1e17, 1e20, -1e19, 1e300].map(say), ['₹99,900 crore', '₹1 lakh crore', '₹3,300 lakh crore', '₹1,000 crore crore', '₹10 lakh crore crore', '−₹1 lakh crore crore', '₹99,999 lakh crore crore+']);
  for (let e = 0; e < 300; e++) for (const m of [1, 9.9999]) { assert.ok(money(m * 10 ** e).length < 27, money(m * 10 ** e)); assert.ok(trim(m * 10 ** e, 1).length < 27); }
});
