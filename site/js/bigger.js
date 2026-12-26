// The five closing insights, worked out from any company's story. Nothing here knows a company, and a missing figure stays missing.
import { each, money, words, cap, pct, trim, joinAnd } from './story.js';
import { showDate } from './read.js';
import { margin } from './chronicle.js';
import { REVIEW, doubted } from './validate.js';

const one = (n) => trim(n, 1).replace(/^-0$/, '0').replace('-', '−');
const times = (n) => (n >= 10 ? trim(n, 0) : one(n));
const recsOf = (...ys) => [...new Set(ys.filter(Boolean).map((y) => y.rec).filter(Boolean))];
const result = (y) => (y.pro < 0 ? `a loss of ${money(-y.pro)}` : y.pro ? `a profit of ${money(y.pro)}` : 'neither profit nor loss');
const NOWHY = 'The accounts give the figure, not the reason for it.';

export function bigger(s, tell) {
  const w = s.withFigures, last = w.at(-1), before = (y) => s.years.find((x) => x.fy === y.fy - 1 && x.rev != null);
  const gaps = s.years.filter((y) => y.missing), gapNote = gaps.length ? [`Accounts for ${gaps.length > 4 ? `${words(gaps.length)} years` : joinAnd(gaps.map((y) => y.label))} ${doubted(s) ? 'are missing, under review or not valid' : 'are missing'}, so this may not be the whole picture.`] : [];
const known = doubted(s) ? 'we can confirm' : 'on file', noAccounts = doubted(s) ? 'No accounts on file can be confirmed' : 'There are no accounts on file';
  const yearFigures = (y) => { const p = before(y), m = margin(y); return [['Revenue', money(y.rev)], [y.pro < 0 ? 'Loss' : 'Profit', money(Math.abs(y.pro))], ...(m == null ? [] : [[m < 0 ? 'Lost from each ₹100' : 'Kept from each ₹100', each(m)]]), ...(p ? [[`Profit or loss in ${p.label}`, money(p.pro)]] : [])]; };
  const yearSums = (y) => { const p = before(y), m = margin(y), out = []; if (m != null) out.push([`Margin in ${y.label}`, `${money(y.pro)} ÷ ${money(y.rev)}`, `${one(m)}%`]); if (p) out.push([`Change in profit from ${p.label}`, `${money(y.pro)} less ${money(p.pro)}`, money(y.pro - p.pro)]); if (p?.rev > 0) out.push([`Change in revenue from ${p.label}`, `${money(p.rev)} to ${money(y.rev)}`, `${pct(y.rev, p.rev) > 0 ? '+' : ''}${one(pct(y.rev, p.rev))}%`]); return out; };
  const none = { figures: [], sums: [], recs: [], limits: [], kind: 'missing', run: [] };
  const cards = [];

  /* The best profit on file */
  const best = w.reduce((x, y) => (y.pro > 0 && (!x || y.pro > x.pro) ? y : x), null), first = w.find((y) => y.pro > 0);
  if (best) {
    const x = best.pro / first.pro, lostFirst = w[0].pro < 0;
    const more = w.length === 1 ? 'It is the only year on file.' : best === first ? (lostFirst && w.indexOf(first) > 0 ? 'It is also the first profit on file, after a loss.' : 'No other year ${known} made more.') : x >= 1.5 ? `That is ${times(x)} times its first profit on file, in ${first.label}.` : `Its first profit on file came in ${first.label}.`;
    cards.push({ value: best.pro, figure: money(best.pro), say: w.length === 1 ? `Profit in ${best.label}` : `Profit in ${best.label}, the highest ${known}`, line: more, kind: 'reported', run: s.years.filter((y) => y.fy >= w[0].fy && y.fy <= best.fy), points: tell.well, figures: yearFigures(best), sums: [...yearSums(best), ...(best !== first && x >= 1.5 ? [['Compared with its first profit', `${money(best.pro)} ÷ ${money(first.pro)}`, `${times(x)} times`]] : [])], recs: recsOf(best, best === first ? null : first), limits: [NOWHY, ...gapNote] });
  } else cards.push({ ...none, figure: 'No profit yet', say: w.length ? 'No accounts on file show a profit' : noAccounts, line: w.length ? `The latest, for ${last.label}, show ${result(last)}.` : 'Profit can only be read from accounts.', points: tell.well, figures: w.length ? yearFigures(last) : [], sums: w.length ? yearSums(last) : [], recs: recsOf(last), limits: gapNote });

  /* The largest loss, or failing that the largest fall */
  const worst = w.reduce((x, y) => (y.pro < 0 && (!x || y.pro < x.pro) ? y : x), null);
  const drops = (k) => w.map((y) => ({ y, p: before(y) })).filter((d) => d.p && d.y[k] < d.p[k]).sort((a, b) => b.p[k] - b.y[k] - (a.p[k] - a.y[k]))[0];
  const drop = worst ? null : drops('pro') ?? drops('rev'), key = drop && drop.y.pro < drop.p.pro ? 'pro' : 'rev', bad = worst ?? drop?.y;
  if (bad) {
    const p = before(bad), next = w[w.indexOf(bad) + 1], bits = [];
    if (worst && p?.rev > 0 && pct(bad.rev, p.rev) !== 0) bits.push(`Revenue ${bad.rev < p.rev ? 'fell' : 'rose'} ${trim(Math.abs(pct(bad.rev, p.rev)), 0)}% that year.`);
    if (!worst) bits.push(key === 'pro' ? `Revenue ${bad.rev > p.rev ? 'rose' : bad.rev < p.rev ? 'fell' : 'held level'} that year.` : 'It still made no loss.');
    bits.push(next ? `The next accounts on file, for ${next.label}, show ${result(next)}.` : 'No later accounts are on file.');
    const run = [bad]; for (let q = p; q && run.length < 4; q = before(q)) run.unshift(q);
    cards.push({ value: worst ? -bad.pro : p[key] - bad[key], figure: money(worst ? -bad.pro : p[key] - bad[key]), say: worst ? `Lost in ${bad.label}${w.filter((y) => y.pro < 0).length > 1 ? `, the largest loss ${known}` : ''}` : `Less ${key === 'pro' ? 'profit' : 'revenue'} in ${bad.label} than the year before`, line: bits.join(' '), kind: worst ? 'reported' : 'calculated', run, measure: worst ? 'pro' : key, points: tell.badly, figures: yearFigures(bad), sums: yearSums(bad), recs: recsOf(bad, p, next), limits: [NOWHY, ...gapNote] });
  } else cards.push({ ...none, figure: 'None on file', say: w.length > 1 ? 'No loss, and no fall between neighbouring years' : w.length ? 'One year can’t show a fall' : noAccounts, line: w.length ? 'That is only as complete as the accounts we were given.' : 'A loss can only be read from accounts.', kind: w.length > 1 ? 'calculated' : 'missing', points: tell.badly, recs: recsOf(...w.slice(-6)), limits: gapNote });

  /* Revenue across every year */
  if (w.length) {
    const a = w[0], span = s.years.filter((y) => y.fy >= a.fy && y.fy <= last.fy), p = before(last), sums = [];
    if (a !== last && a.rev > 0) sums.push([`${a.label} to ${last.label}`, `${money(last.rev)} ÷ ${money(a.rev)}`, `${times(last.rev / a.rev)} times`]);
    if (p?.rev > 0) sums.push([`Latest year, from ${p.label}`, `${money(p.rev)} to ${money(last.rev)}`, `${pct(last.rev, p.rev) > 0 ? '+' : ''}${one(pct(last.rev, p.rev))}%`]);
    cards.push({ value: last.rev, figure: money(last.rev), say: `Revenue in ${last.label}`, line: tell.trend[0]?.text ?? (w.length === 1 ? 'One set of accounts can’t show a trend.' : a.rev > 0 ? `Revenue was ${money(a.rev)} in ${a.label}, the first year on file.` : 'The first year on file shows no revenue.'), kind: 'reported', run: span, points: tell.trend, table: true, figures: [], sums, recs: recsOf(...w), limits: ['Growth is only measured between years that sit side by side.', ...gapNote] });
  } else cards.push({ ...none, figure: 'No revenue to show', say: noAccounts, line: 'Without accounts we can’t draw a trend, so we leave it blank.', points: tell.trend, limits: ['We don’t estimate revenue from other filings.'] });

  /* Where the record stops */
  const newest = s.records.filter((r) => !r.bad && r.date).sort((x, y) => x.date.localeCompare(y.date)).at(-1);
  cards.push({ ...none, figure: last ? `March ${last.fy + 1}` : newest ? showDate(newest.date) : 'No date on file', say: last ? 'The latest accounts stop here' : 'The newest filing we can read', line: last ? 'The filings can’t say how the business is doing now, or why any figure changed.' : `${doubted(s) ? 'None of the accounts can be confirmed' : 'There are no accounts'}, so the filings can’t say what the business earns.`, pages: s.years.filter((y) => !w.length || y.fy >= w[0].fy && y.fy <= last.fy).slice(-7), points: tell.limits,
    figures: [...(last ? [['Latest accounts', `Year to March ${last.fy + 1}`]] : []), ...(newest ? [['Newest filing of any kind', `${newest.form}, ${showDate(newest.date)}`]] : []), ['Years with accounts we use', `${w.length} of ${w.length + gaps.length}`], ...(s.left.length ? [['Entries set aside', String(s.left.length)]] : [])],
    recs: [...new Set([last?.rec, newest].filter(Boolean))], limits: ['We read only revenue and profit from each set of accounts. Cash, assets and total debt aren’t shown.', 'We make no forecast. Later filings could change this picture.', ...gapNote] });

  /* The question the filings raise */
  cards.push(question(s, tell, none));
  const NAMES = ['The Breakthrough', 'The Setback', 'The Momentum', 'Beyond the Available Data', 'A Question Worth Asking'], IDS = ['rise', 'fall', 'trend', 'edge', 'ask'];
  return cards.map((c, i) => ({ id: IDS[i], title: NAMES[i], ...c }));
}

function question(s, tell, none) {
  const find = (k) => s.checks.find((c) => c.id.split('-')[0] === k), label = (c) => s.years.find((y) => y.fy === c.fy)?.label;
  const base = { ...none, points: tell.ask, limits: ['Only the company, or the original form, can settle this.'] };
  // The newest year in dispute matters most, because it is closest to today.
  const held = s.checks.filter((c) => c.status === REVIEW && c.sets).sort((a, b) => b.fy - a.fy)[0];
  if (held) {
    const y = label(held), more = { ...base, kind: 'missing', why: held.why, recs: held.recs, evidence: held.recs, limits: [`To settle this: ${held.settle[0].toLowerCase()}${held.settle.slice(1)}`, 'Until then, no figure from this year is used.'], figures: held.recs.filter((r) => r.rev != null).slice(0, 6).flatMap((r) => [[`Revenue in ${r.name}`, money(r.rev)], [`Profit or loss in ${r.name}`, money(r.pro)]]) };
    if (held.id.startsWith('conflict')) {
      const k = held.differ === 'revenue' ? 'rev' : 'pro', v = held.recs.map((r) => r[k]).sort((a, b) => a - b), lo = v[0], hi = v.at(-1);
      return { ...more, figure: `Was ${y} ${held.differ} ${money(lo)} or ${money(hi)}?`, pair: [['Lowest on file', money(lo)], ['Highest on file', money(hi)]], line: 'The accounts on file disagree, so we use none of them.', sums: [['How far apart they are', lo > 0 ? `${money(hi)} ÷ ${money(lo)}` : `${money(hi)} less ${money(lo)}`, lo > 0 ? `${times(hi / lo)} times` : money(hi - lo)]] };
    }
    if (held.alt) return { ...more, figure: `Is ${y} revenue ${held.filed} or ${money(held.alt.rev)}?`, pair: [['In the filing', held.filed], [`If it meant ${held.alt.unit}`, money(held.alt.rev)]], line: 'The unit looks wrong, so we use neither figure.' };
    return { ...more, figure: `Can the company confirm its ${y} accounts?`, line: 'The figures on file don’t hold up, so we don’t use them.' };
  }
  for (const c of s.checks.filter((c) => c.id.startsWith('twice-'))) {
    const [a, b] = c.recs.slice(-2), k = a.rev !== b.rev ? 'rev' : a.pro !== b.pro ? 'pro' : null; if (!k) continue;
    const what = k === 'rev' ? 'revenue' : 'profit';
    return { ...base, figure: `Why did ${label(c)} ${what} change from ${money(a[k])} to ${money(b[k])}?`, pair: [['Filed first', money(a[k])], [b.revised ? 'Revised, and used here' : 'Filed later, and used here', money(b[k])]], line: 'The company filed two sets of accounts for the same year.', kind: 'reported', why: c.why, recs: c.recs, evidence: c.recs, figures: [['Revenue, first set', money(a.rev)], ['Revenue, later set', money(b.rev)], ['Profit, first set', money(a.pro)], ['Profit, later set', money(b.pro)]], sums: [[`Change in ${what}`, `${money(b[k])} less ${money(a[k])}`, money(b[k] - a[k])]] };
  }
  const jump = find('jump');
  if (jump) { const y = s.years.find((x) => x.fy === jump.fy), w = s.withFigures, p = w[w.indexOf(y) - 1]; return { ...base, figure: `Did revenue really go from ${money(p.rev)} to ${money(y.rev)}?`, pair: [[p.label, money(p.rev)], [y.label, money(y.rev)]], line: 'Each year has one clear set of accounts, so we accept both.', kind: 'reported', why: jump.why, recs: jump.recs, evidence: jump.recs, sums: [['Size of the change', `${money(Math.max(y.rev, p.rev))} ÷ ${money(Math.min(y.rev, p.rev))}`, `${times(Math.max(y.rev / p.rev, p.rev / y.rev))} times`]] }; }
  const loan = find('loan');
  if (loan) return { ...base, figure: 'When was the loan really repaid?', pair: [['In the filing', loan.filed], ['On this page', loan.shown]], line: 'The dates on file are out of order.', kind: 'reading', why: loan.why, recs: loan.recs, evidence: loan.recs };
  const ask = tell.ask[0];
  if (ask) return { ...base, figure: cap(ask.text.split('? ')[0].replace(/\??$/, '?')), line: ask.text.includes('? ') ? ask.text.split('? ').slice(1).join('? ') : 'The filings raise this, and don’t answer it.', kind: ask.kind, recs: ask.recs ?? [], evidence: ask.recs };
  return { ...base, figure: 'Do these filings tell the whole story?', line: 'We found no figures that conflict with each other.', kind: 'calculated', limits: ['We can only compare the filings in this file with each other.'], recs: recsOf(s.withFigures.at(-1)) };
}
