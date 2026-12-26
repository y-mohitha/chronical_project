// Turns a finished story into a cover line, chapters and conclusions. Every sentence comes from the figures; nothing here knows a company.
import { money, roughMoney, words, cap, pct, trim, joinAnd } from './story.js';
import { showDate } from './read.js';
import { REVIEW, EXCLUDED, doubted } from './validate.js';

const trim1 = (n) => trim(n, 1).replace('-', '−');
export const margin = (y) => (y?.rev > 0 ? (y.pro / y.rev) * 100 : null);
const times = (n) => trim(n, n >= 10 ? 0 : 1);
const span = (a, b) => (a.fy === b.fy ? a.label : `${a.label} to ${b.label}`);
const plural = (n, one, many = `${one}s`) => `${words(n)} ${n === 1 ? one : many}`;
const setback = (y) => y.rev != null && (y.pro < 0 || y.growth <= -5);

export function cover(s) {
  const w = s.withFigures, a = w[0], b = w.at(-1), name = s.company;
  if (!w.length && doubted(s)) { const n = s.years.filter((y) => y.missing && y.onFile).length; return { headline: 'Accounts on file, but none we can confirm', line: `${name} has accounts for ${plural(n, 'year')}. They disagree, look wrong or can’t be read, so we show no figures.` }; }
  if (!w.length) return { headline: 'Filings, but no accounts yet', line: `${name} has ${plural(s.usedCount, 'filing')} we can read. ${s.usedCount === 1 ? 'It isn’t a set of accounts' : 'None of them holds accounts'}, so there are no figures to show.` };
  if (w.length === 1) return { headline: `One year, ${roughMoney(b.rev)} in revenue`, line: `${name} has one ${doubted(s) ? 'year of accounts we can confirm' : 'set of accounts on file'}. ${b.pro < 0 ? `It lost ${money(-b.pro)}.` : `It made ${money(b.pro)} profit.`}` };
  const n = b.fy - a.fy, yrs = plural(n, 'year'), bad = w.slice(1).filter(setback).length;
  const prev = s.years.find((y) => y.fy === b.fy - 1 && y.rev != null);
  const twist = b.pro < 0 ? `, but lost ${money(-b.pro)} in the latest` : prev && prev.pro > 0 && b.pro < prev.pro ? `, but profit fell ${trim(-pct(b.pro, prev.pro), 0)}% in the latest` : bad ? `, with ${plural(bad, 'setback')} on the way` : '';
  if (!(a.rev > 0)) return { headline: b.rev > 0 ? `From nothing to ${roughMoney(b.rev)}` : 'No revenue on record', line: `${name} filed ${plural(w.length, 'set')} of accounts over ${yrs}.` };
  const x = b.rev / a.rev;
  if (x >= 1.1) return { headline: `${roughMoney(a.rev)} became ${roughMoney(b.rev)}`, line: `${name} grew its revenue ${x >= 2 ? `${times(x)} times` : `by ${pct(b.rev, a.rev)}%`} in ${yrs}${twist}.` };
  if (x <= 0.9) return { headline: `${roughMoney(a.rev)} shrank to ${roughMoney(b.rev)}`, line: `${name} lost ${-pct(b.rev, a.rev)}% of its revenue in ${yrs}${twist}.` };
  return { headline: `Holding near ${roughMoney(b.rev)}`, line: `${name} has kept revenue level over ${yrs}${twist}.` };
}

const NAMES = { beginning: 'The beginning', early: 'Early growth', setback: 'A setback', gap: 'A gap in the record', recovery: 'Recovery', expansion: 'Expansion', steady: 'Holding steady', latest: 'The latest position', quiet: 'Before the accounts', after: 'Since the accounts', events: 'What was filed' };
export function chapters(s, most = 8) {
  const w = s.withFigures, out = []; let bad = false, last = null;
  s.years.forEach((y) => {
    const i = w.indexOf(y); let kind;
    if (!w.length) kind = 'events';
    else if (y.missing) kind = 'gap';
    else if (i < 0) kind = y.fy < w[0].fy ? 'quiet' : 'after';
    else if (i === 0) kind = 'beginning';
    else if (i === w.length - 1) kind = 'latest';
    else if (setback(y)) kind = w.slice(0, i).every((x) => x.pro < 0) && !(y.growth <= -5) ? 'beginning' : 'setback';
    else if (last === 'setback') kind = 'recovery';
    else if (y.growth != null && y.growth < 5) kind = 'steady';
    else kind = bad || i > Math.max(2, w.length / 3) ? 'expansion' : 'early';
    if (kind === 'setback') bad = true;
    if (kind !== 'gap') last = kind;
    const c = out.at(-1);
    if (c && c.kind === kind && kind !== 'events') c.years.push(y); else out.push({ kind, years: [y] });
  });
  const all = out.length;
  let keep = out;
  if (all > most) {
    const top = Math.max(...w.map((y) => y.rev), 1);
    const weight = (c) => (c.kind === 'beginning' || c.kind === 'latest' ? 9 : c.kind === 'gap' ? 5 : Math.max(...c.years.map((y) => Math.max(Math.abs(y.growth ?? 0) / 100, (y.pro < 0 ? -y.pro / top : 0) * 20))));
    const best = new Set([...out].sort((a, b) => weight(b) - weight(a)).slice(0, most)); keep = out.filter((c) => best.has(c));
  }
  const seen = {};
  for (const c of keep) { seen[c.kind] = (seen[c.kind] ?? 0) + 1; c.name = seen[c.kind] > 1 && c.kind === 'setback' ? 'Another setback' : c.kind === 'gap' && c.years.every((y) => y.status === REVIEW) ? 'Under review' : c.kind === 'gap' && c.years.every((y) => y.status === EXCLUDED) ? 'Not counted' : NAMES[c.kind]; c.span = span(c.years[0], c.years.at(-1)); if (c.years.length > 3) { c.more = c.years.length - 3; c.show = [c.years[0], c.years[Math.floor(c.years.length / 2)], c.years.at(-1)]; } else c.show = c.years; }
  const n = s.years.length;
  return { list: keep, whole: all === keep.length, title: `${cap(words(n))} ${n === 1 ? 'year' : 'years'}, ${all > keep.length ? `${words(keep.length)} turning points` : plural(keep.length, 'chapter')}` };
}

/** Works only from years that were accepted or revised.
    Kinds: reported (as filed), calculated (our arithmetic), reading (our judgement), missing (not available). */
export function insights(s) {
  const w = s.withFigures, a = w[0], b = w.at(-1), out = { well: [], badly: [], trend: [], limits: [], ask: [] };
  const src = (...ys) => ys.filter(Boolean).map((y) => y.rec).filter(Boolean);
  const kindOf = () => 'reported', known = doubted(s) ? ' of the years we can confirm' : '';
  if (w.length) {
    const first = w.find((y) => y.pro > 0), fi = w.indexOf(first);
    if (fi > 0) out.well.push({ text: `It made its first profit in ${first.label}: ${money(first.pro)}.`, kind: kindOf(first), recs: src(first) });
    if (w.length > 1 && a.rev > 0 && b.rev >= a.rev * 1.5) out.well.push({ text: `Revenue in ${b.label} was ${times(b.rev / a.rev)} times what it was in ${a.label}.`, kind: 'calculated', recs: src(a, b) });
    w.forEach((y, i) => { if (i && y.pro > 0 && w[i - 1].pro < 0 && y !== first) out.well.push({ text: `It returned to profit in ${y.label}, after a loss in ${w[i - 1].label}.`, kind: kindOf(y), recs: src(w[i - 1], y) }); });
    const top = w.reduce((x, y) => (y.pro > x.pro ? y : x));
    if (w.length > 2 && top.pro > 0) out.well.push({ text: `Its best profit${known} was ${money(top.pro)}, in ${top.label}.`, kind: kindOf(top), recs: src(top) });
    for (const y of w.filter((y) => y.pro < 0)) out.badly.push({ text: `It lost ${money(-y.pro)} in ${y.label}.`, kind: kindOf(y), recs: src(y), size: -y.pro });
    for (const y of w.filter((y) => y.growth <= -5)) out.badly.push({ text: `Revenue fell ${-y.growth}% in ${y.label}, to ${money(y.rev)}.`, kind: 'calculated', recs: src(s.years[s.years.indexOf(y) - 1], y), size: 0 });
    const prev = s.years.find((y) => y.fy === b.fy - 1 && y.rev != null);
    if (prev && prev.pro > 0 && b.pro > 0 && b.pro < prev.pro) {
      out.badly.unshift({ text: `Profit fell ${trim(-pct(b.pro, prev.pro), 0)}% in ${b.label}${b.rev > prev.rev ? ', even though revenue rose' : ''}.`, kind: 'calculated', recs: src(prev, b), size: 1e18 });
      if (b.rev > prev.rev) out.ask.push({ text: `What pushed costs up in ${b.label}? Revenue rose and profit fell.`, kind: 'calculated', recs: src(prev, b) });
    }
    let run = 0; for (let i = w.length - 1; i > 0 && w[i].growth > 0; i--) run++;
    let down = 0; for (let i = w.length - 1; i > 0 && w[i].growth < 0; i--) down++;
    if (run > 1) out.trend.push({ text: `Revenue has risen in each of the last ${words(run)} years we can compare.`, kind: 'calculated', recs: src(...w.slice(-run - 1)) });
    if (down > 1) out.trend.push({ text: `Revenue has fallen in each of the last ${words(down)} years we can compare.`, kind: 'calculated', recs: src(...w.slice(-down - 1)) });
    if (prev && b.rev > 0 && prev.rev > 0) {
      const m = margin(b), p = margin(prev), d = m - p;
      out.trend.push({ text: Math.abs(d) < 0.5 ? `Its profit margin held near ${trim1(m)}%.` : `Its profit margin ${d > 0 ? 'rose' : 'fell'} from ${trim1(p)}% to ${trim1(m)}% in the latest year.`, kind: 'calculated', recs: src(prev, b) });
    }
    out.limits.push({ text: `The latest accounts cover the year to March ${b.fy + 1}. Nothing here says how the business is doing now.`, kind: 'missing', recs: src(b) });
  }
  const raised = s.funding.filter((e) => e.form === 'share allotment').at(-1);
  if (raised) out.well.push({ text: `${raised.text}, filed on ${showDate(raised.date)}.`, kind: 'reported', recs: [raised.rec] });
  const held = s.years.filter((y) => y.status === REVIEW), label = (c) => s.years.find((y) => y.fy === c.fy)?.label;
  if (held.length) out.limits.push({ text: `${held.length > 3 ? cap(words(held.length)) + ' years are' : `${joinAnd(held.map((y) => y.label))} ${held.length === 1 ? 'is' : 'are'}`} under review, so no figure from ${held.length === 1 ? 'that year' : 'those years'} is used.`, kind: 'missing', recs: held.flatMap((y) => y.sets) });
  for (const c of s.checks) {
    const id = c.id.split('-')[0];
    if (id === 'gap') { out.limits.push({ text: `${c.title}, so growth can’t be measured across the gap.`, kind: 'missing', recs: c.recs }); out.ask.push({ text: `Can the company share the ${c.title.replace(/^The | accounts.*$/g, '')} accounts?`, kind: 'missing', recs: c.recs }); }
    if (id === 'conflict') out.ask.push({ text: `Which set of ${label(c)} accounts is right? They disagree on ${c.differ}.`, kind: 'missing', recs: c.recs });
    if (id === 'unit') out.ask.push({ text: `Which unit are the ${label(c)} accounts in? As filed, revenue is ${c.filed}.`, kind: 'missing', recs: c.recs });
    if (id === 'doubt' || id === 'revision') out.ask.push({ text: `Can the company share the signed ${label(c)} accounts? The ones on file are under review.`, kind: 'missing', recs: c.recs });
    if (id === 'board') out.ask.push({ text: 'Who are the directors today? Some changes on file don’t add up.', kind: 'missing', recs: c.recs });
    if (id === 'loan') out.ask.push({ text: 'When was the loan really repaid? The dates on file are out of order.', kind: 'reading', recs: c.recs });
    if (id === 'orphan') out.ask.push({ text: 'Which loan was repaid? The filing that opened it isn’t here.', kind: 'missing', recs: c.recs });
    if (id === 'returns') out.limits.push({ text: `Annual returns cover ${c.filed.toLowerCase()}.`, kind: 'missing', recs: c.recs });
  }
  if (s.left.length) out.limits.push({ text: `We set aside ${plural(s.left.length, 'entry', 'entries')} that can’t be right or can’t be read.`, kind: 'missing', recs: s.left });
  const open = s.loans.filter((l) => !l.to && !l.unclear);
  if (open.length) out.ask.push({ text: `Is the ${open.at(-1).amount ? money(open.at(-1).amount) : ''} loan from ${open.at(-1).lender} still owed? No repayment is on file.`, kind: 'missing', recs: [open.at(-1).rec] });
  out.badly.sort((x, y) => y.size - x.size);
  for (const k of Object.keys(out)) out[k] = out[k].slice(0, 5);
  return out;
}
