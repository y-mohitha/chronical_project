// The rules that decide which figures can be trusted. Every company here is made up inside the test.
import test from 'node:test'; import assert from 'node:assert/strict';
import { readFile, readNumber } from '../site/js/read.js'; import { buildStory, money } from '../site/js/story.js';
import { cover, insights, margin } from '../site/js/chronicle.js'; import { bigger } from '../site/js/bigger.js'; import { STATUSES } from '../site/js/validate.js';
const T = '2026-12-25', from = (filings) => buildStory(readFile(JSON.stringify({ company: 'X', filings })), T);
const acc = (y, revenue, profit, x = {}) => ({ id: `A${y}`, form: 'Accounts', filed: `${y + 1}-10-30`, financial_year: `${y}-${String((y + 1) % 100).padStart(2, '0')}`, unit: 'lakh', revenue, profit, ...x });
const yr = (s, fy) => s.years.find((y) => y.fy === fy), rec = (s, id) => s.records.find((r) => r.name === id), plain = (t) => t.replace(/\u00a0/g, ' ');
const said = (s) => { const t = insights(s); return plain(JSON.stringify([cover(s), s.headline, s.summary, t, s.years.map((y) => [y.title, y.rev, y.pro, y.growth]), bigger(s, t).filter((c) => c.id !== 'ask').map((c) => [c.figure, c.say, c.line, c.sums])], (k, v) => (k === 'recs' ? undefined : v))); };

test('a stress file: only the settled years reach the story', () => {
  const s = from([
    acc(2017, 900, 75), acc(2018, 1100, 90), acc(2018, 1200, 100, { id: 'X01', filed: '31/02/2020' }), acc(2019, 8, -2.5, { unit: 'crore' }), acc(2020, 0, -12000000, { unit: 'rupees' }), acc(2021, null, 40),
    acc(2022, 850, 55), acc(2022, 920, 72, { id: 'A2022R', filed: '2023-12-15', supersedes: 'A2022', note: 'Revised' }),
    acc(2023, 15, 1.2, { unit: 'crore' }), acc(2023, 15, 1.2, { id: 'A2023B' }), acc(2023, 15000, 1200, { id: 'X02', unit: 'thousands', financial_year: '2023/24' }),
    acc(2024, 100, 250, { id: 'X08' }), acc(2024, '1,250.50', '(25.75)', { id: 'X05' }), acc(2024, true, false, { id: 'X07' }), acc(2024, 1e15, 1e14, { id: 'X09' }), acc(2024, -5, 1, { id: 'X06' }), acc(2024, 5, 1, { id: 'X03', unit: 'unknown' }),
    acc(2025, 42.75, 3.42, { unit: 'crore' }), acc(2026, 99999, 9999, { filed: '2026-12-01' })]);
  assert.deepEqual(s.years.map((y) => y.status), ['Accepted', 'Accepted', 'Accepted', 'Accepted', 'Unavailable', 'Revised', 'Under Review', 'Under Review', 'Accepted', 'Excluded']);
  const last = s.withFigures.at(-1);
  assert.equal(last.label, '2025-26'); assert.equal(plain(money(last.rev)), '₹42.75 crore'); assert.equal(plain(money(last.pro)), '₹3.42 crore'); assert.ok(Math.abs(margin(last) - 8) < 1e-9);
  assert.equal(last.growth, null, 'no growth from a disputed year');
  assert.doesNotMatch(said(s), /15 crore|12\.51|999\.99|15 lakh/);
  assert.deepEqual(s.checks.filter((c) => /^(jump|unit|doubt)-/.test(c.id)).map((c) => c.id), [], 'bad records raise no further alarms');
  assert.equal(rec(s, 'X05').pro, -2575000); assert.equal(rec(s, 'X05').raw.profit, '(25.75)', 'the filed value is kept');
  for (const r of s.records) { assert.ok(STATUSES.includes(r.status)); if (['Excluded', 'Unavailable', 'Under Review'].includes(r.status)) assert.ok(r.why, r.name); }
  for (const c of s.checks) { assert.ok(STATUSES.includes(c.status)); assert.doesNotMatch(c.shown, /as filed/i); }
});
test('being filed later is not proof; saying so is', () => {
  assert.equal(yr(from([acc(2020, 5, 1), acc(2020, 6, 1, { id: 'B', filed: '2022-01-01' })]), 2020).status, 'Under Review');
  assert.equal(yr(from([acc(2020, 5, 1), acc(2020, 6, 1, { id: 'B', filed: '2022-01-01', note: 'Not revised' })]), 2020).status, 'Under Review');
  assert.equal(yr(from([acc(2020, 5, 1), acc(2020, 6, 1, { id: 'B', filed: '2022-01-01', supersedes: 'elsewhere' })]), 2020).status, 'Under Review');
  assert.equal(yr(from([acc(2020, 5, 1), acc(2020, 6, 1, { id: 'B', filed: '2021-09-01', note: 'Revised' })]), 2020).status, 'Under Review', 'a revision filed before the other set replaces nothing');
  const s = from([acc(2020, 5, 1), acc(2020, 6, 2, { id: 'B', filed: '2022-01-01', note: 'Revised' })]);
  assert.equal(yr(s, 2020).status, 'Revised'); assert.equal(yr(s, 2020).rev, 600000); assert.equal(rec(s, 'A2020').status, 'Excluded'); assert.match(rec(s, 'A2020').why, /Replaced by B/);
});
test('the same figures in two filings or two units agree', () => {
  const s = from([acc(2020, 5, 1), acc(2020, 0.05, 0.01, { id: 'B', unit: 'crore' })]); assert.equal(yr(s, 2020).status, 'Accepted'); assert.equal(s.open, 0);
});
test('extreme is not the same as invalid', () => {
  const s = from([acc(2019, 100, 10), acc(2020, 0, -900), acc(2021, 5, -4000), acc(2022, 900000, 1000, { unit: 'crore' })]);
  assert.deepEqual(s.years.map((y) => y.status), ['Accepted', 'Accepted', 'Accepted', 'Accepted']); assert.equal(yr(s, 2022).rev, 9e12);
  assert.equal(yr(from([acc(2020, 5, 9)]), 2020).status, 'Under Review'); assert.equal(yr(from([acc(2020, 2e7, 9, { unit: 'crore' })]), 2020).status, 'Under Review'); assert.equal(yr(from([acc(2020, 2e9, 9, { unit: 'crore' })]), 2020).status, 'Excluded');
});
test('one bad year does not raise doubts about its neighbours', () => {
  const s = from([acc(2019, 500, 5), acc(2020, 5.5, 0.05), acc(2021, 600, 6), acc(2022, 700, 7)]);
  assert.deepEqual(s.checks.filter((c) => c.level === 'check').map((c) => c.id), ['unit-2020']); assert.equal(yr(s, 2021).growth, null); assert.equal(yr(s, 2022).growth, 17);
});
test('nothing that can be confirmed: the page says so and shows no figure', () => {
  const s = from([acc(2020, 5, 1), acc(2020, 6, 1, { id: 'B' })]); assert.equal(s.withFigures.length, 0); assert.match(cover(s).headline, /none we can confirm/); assert.doesNotMatch(said(s), /₹\d/); assert.equal(bigger(s, insights(s)).length, 5);
});
test('impossible events are kept as evidence but never told as facts', () => {
  const s = from([{ id: 'N', form: 'Incorporation', filed: '2019-05-01', directors: ['Asha Rao', ' Dev  Sen '] }, { id: 'S1', form: 'Share allotment', filed: '2020-01-01', shares: 0, raised_inr: 5e6 }, { id: 'S2', form: 'Share allotment', filed: '2020-01-01', shares: 5, raised_inr: -5 }, { id: 'D1', form: 'Director joined', filed: '2020-02-01', name: 'Dev Sen' }, { id: 'D2', form: 'Director left', filed: '2020-02-01', name: 'Nobody' }, { id: 'L', form: 'Loan repaid', filed: '2020-03-01', lender: 'B', amount_inr: 100 }, acc(2019, 5, 1)]);
  assert.deepEqual(s.board.map((p) => p.name), ['Asha Rao', 'Dev Sen']); assert.equal(s.funding.filter((e) => e.form === 'share allotment').length, 0);
  assert.deepEqual(['S1', 'S2', 'D1', 'D2', 'L'].map((i) => rec(s, i).status), ['Excluded', 'Excluded', 'Under Review', 'Under Review', 'Under Review']);
});
test('numbers as accountants write them', () => { assert.equal(readNumber('(25.75)'), -25.75); assert.equal(readNumber('1,250.50'), 1250.5); assert.equal(readNumber('(-5)'), null); assert.equal(readNumber(true), null); assert.equal(readNumber([]), null); });

test('each kind of file that cannot be read gets its own answer', () => {
  const kind = (t) => { const f = readFile(t); return f.ok ? 'ok' : f.kind; };
  assert.equal(kind(''), 'empty'); assert.equal(kind('  \n '), 'empty');
  assert.equal(kind('%PDF-1.7 abc'), 'unsupported');
  assert.equal(kind('{"company":"X","filings":[{"id":1}'), 'invalid'); assert.equal(kind('{"company":"X"}'), 'invalid');
  const line = readFile('{\n "company": "X"\n "filings": []\n}'); assert.equal(line.kind, 'invalid'); assert.match(line.title, /line 3/);
  for (const t of ['[]', '{"company":"X","filings":[]}']) { assert.equal(kind(t), 'ok'); assert.equal(buildStory(readFile(t)).years.length, 0); } // readable, with nothing to tell
});
