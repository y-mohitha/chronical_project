// Works out the years, the problems and the words. Everything is derived from the file; nothing here knows a company.
import { readDate, readFY, readUnit, readNumber, showDate, fyLabel, fyOfDate } from './read.js';

const NB = '\u00a0';
const trim = (n, d) => Number(n.toFixed(d)).toLocaleString('en-IN', { maximumFractionDigits: d });
/** Rupees to words: ₹18.4 lakh, ₹2.15 crore. */
export function money(v) {
  const a = Math.abs(v), s = v < 0 ? '−₹' : '₹';
  if (a >= 9.995e6) return `${s}${trim(a / 1e7, 2)}${NB}crore`;
  if (a >= 1e5) return `${s}${trim(a / 1e5, a < 1e6 ? 2 : 1)}${NB}lakh`;
  return s + trim(a, 0);
}
export function roughMoney(v) {
  const a = Math.abs(v), s = v < 0 ? '−₹' : '₹';
  const f = (n, u) => `${s}${trim(n, n < 10 ? 1 : 0)}${NB}${u}`;
  return a >= 9.95e6 ? f(a / 1e7, 'crore') : a >= 1e5 ? f(a / 1e5, 'lakh') : s + trim(a, 0);
}
const SMALL = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
export const words = (n) => SMALL[n] ?? String(n);
export const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
export const joinAnd = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`);
const pct = (now, was) => Math.round((now / was - 1) * 100);
const ratio = (a, b) => Math.max(a / b, b / a);

function readRecord(row, i) {
  const name = row && typeof row === 'object' && row.id != null ? String(row.id) : `Filing ${i + 1}`;
  const out = { i, name, raw: row, status: 'Used', form: null };
  const skip = (why) => ({ ...out, status: 'Left out', why });
  if (!row || typeof row !== 'object' || Array.isArray(row)) return skip('This entry isn’t a filing');
  if (typeof row.form !== 'string' || !row.form.trim()) return skip('It doesn’t say which form it is');
  out.form = row.form.trim();
  const kind = out.form.toLowerCase();
  const date = readDate(row.filed);
  out.date = date?.iso ?? null; out.odd = date?.odd; out.unsure = date?.unsure;
  if (row.financial_year != null) {
    out.fy = readFY(row.financial_year);
    if (out.fy == null) return skip(`“${String(row.financial_year).slice(0, 30)}” isn’t a financial year`);
  }
  if (kind === 'accounts') {
    if (out.fy == null) return skip('It doesn’t say which year it covers');
    const unit = readUnit(row.unit);
    if (!unit) return skip(row.unit ? `We don’t know the unit “${String(row.unit).slice(0, 30)}”` : 'It doesn’t say rupees, lakh or crore');
    const r = readNumber(row.revenue), p = readNumber(row.profit);
    if (r == null) return skip(row.revenue == null ? 'Revenue is missing' : `Revenue is “${String(row.revenue).slice(0, 30)}”, not a number`);
    if (p == null) return skip(row.profit == null ? 'Profit is missing' : `Profit is “${String(row.profit).slice(0, 30)}”, not a number`);
    if (r < 0) return skip('Revenue is below zero');
    Object.assign(out, { unit, unitName: String(row.unit).toLowerCase(), rev: Math.round(r * unit), pro: Math.round(p * unit), revised: /revis/i.test(row.note ?? '') });
  } else if (!out.date) return skip(row.filed ? `“${String(row.filed).slice(0, 30)}” isn’t a date we can read` : 'It has no filing date');
  return out;
}
const content = (r) => JSON.stringify(Object.entries(r.raw).filter(([k]) => k !== 'filed').sort());
const idNumber = (r) => Number(/(\d+)\D*$/.exec(r.name)?.[1] ?? NaN);

function eventText(r, seen) {
  const x = r.raw, amt = readNumber(x.amount_inr), who = typeof x.name === 'string' ? x.name : 'A director';
  switch (r.form.toLowerCase()) {
    case 'incorporation': {
      const d = Array.isArray(x.directors) ? x.directors.filter((n) => typeof n === 'string') : [];
      const c = readNumber(x.capital_inr);
      return `Company set up${d.length ? ` by ${joinAnd(d)}` : ''}${c ? ` with ${money(c)} of capital` : ''}`;
    }
    case 'share allotment': {
      const n = readNumber(x.shares), m = readNumber(x.raised_inr);
      return `${n ? `${n.toLocaleString('en-IN')} new shares` : 'New shares'}${m ? ` raise ${money(m)}` : ' issued'}`;
    }
    case 'loan registered': return `${amt ? money(amt) : 'A'} loan registered${x.lender ? ` from ${x.lender}` : ''}`;
    case 'loan repaid': return `${amt ? money(amt) : 'A'} loan repaid${x.lender ? ` to ${x.lender}` : ''}`;
    case 'director joined': return `${who} joins as director`;
    case 'director left': return `${who} leaves as director`;
    case 'annual return': {
      const n = readNumber(x.shareholders);
      if (n == null || n === seen.holders) return null;
      const t = seen.holders == null ? `${n} shareholders on record` : `${n} shareholders, ${n > seen.holders ? 'up' : 'down'} from ${seen.holders}`;
      seen.holders = n; return t;
    }
    default: return r.form;
  }
}

export function buildStory(file, today = new Date().toISOString().slice(0, 10)) {
  const recs = file.rows.map(readRecord);
  const checks = [];
  const add = (level, id, title, filed, shown, why, extra = {}) => checks.push({ level, id, title, filed, shown, why, ...extra });

  for (const r of recs) if (r.date && r.date > today && r.status === 'Used') { r.status = 'Left out'; r.why = 'Its filing date is in the future'; }

  // Same filing sent more than once; same number on different filings.
  const byId = new Map();
  for (const r of recs) {
    if (r.status !== 'Used' || r.raw.id == null) continue;
    const first = byId.get(r.name);
    if (!first) { byId.set(r.name, r); continue; }
    if (content(first) === content(r) && (first.date === r.date || !r.date || !first.date)) {
      r.status = 'Duplicate';
      add('settled', `dup-${r.name}`, `Filing ${r.name} appears twice`, 'Two copies', 'Counted once', `The figures match exactly.${first.raw.filed !== r.raw.filed ? ' Only the way the date is written differs.' : ''}`);
    } else if (!first.clash) {
      first.clash = true;
      add('check', `clash-${r.name}`, `Two different filings share the number ${r.name}`, 'Same number', 'Both kept', 'Their details don’t match, so one of the numbers may be mistyped.');
    }
  }
  const used = () => recs.filter((r) => r.status === 'Used');

  // One set of accounts per year.
  const accounts = new Map();
  for (const r of used().filter((r) => r.rev != null)) accounts.set(r.fy, [...(accounts.get(r.fy) ?? []), r]);
  const fig = new Map();
  for (const [fy, set] of accounts) {
    const order = [...set].sort((a, b) => a.revised - b.revised || (a.date ?? '').localeCompare(b.date ?? '') || a.i - b.i);
    const pick = order.at(-1), prev = order.at(-2);
    for (const r of order.slice(0, -1)) r.status = 'Replaced';
    fig.set(fy, { rev: pick.rev, pro: pick.pro, rec: pick, tags: [] });
    if (prev) {
      const diff = [['Revenue', pick.rev - prev.rev], ['profit', pick.pro - prev.pro]].filter(([, d]) => d)
        .map(([n, d]) => `${n} ${d > 0 ? 'rose' : 'fell'} by ${money(Math.abs(d))}`);
      fig.get(fy).tags.push({ level: pick.revised ? 'settled' : 'check', text: pick.revised ? 'These accounts were revised. We use the revised set.' : 'Two sets of accounts disagree. We use the later one.' });
      add(pick.revised ? 'settled' : 'check', `twice-${fy}`, `The ${fyLabel(fy)} accounts were filed ${set.length === 2 ? 'twice' : `${words(set.length)} times`}`,
        money(prev.rev), money(pick.rev), `${pick.revised ? 'We use the set marked “Revised”.' : 'Neither is marked as revised, so we use the later one.'} ${diff.length ? `${cap(joinAnd(diff))}.` : 'The figures are the same.'}`, { strike: true, fy });
    }
  }

  // A year that only makes sense in another unit. Both neighbours must agree before we change anything.
  const ys = [...fig.keys()].sort((a, b) => a - b);
  for (let k = 1; k < ys.length - 1; k++) {
    const [a, f, b] = [fig.get(ys[k - 1]), fig.get(ys[k]), fig.get(ys[k + 1])];
    if (!(a.rev > 0 && f.rev > 0 && b.rev > 0)) continue;
    const low = a.rev / f.rev > 20 && b.rev / f.rev > 20, high = f.rev / a.rev > 20 && f.rev / b.rev > 20;
    if (!low && !high) continue;
    const by = [100, 1000, 1e5, 1e7].map((m) => (low ? m : 1 / m)).find((m) => ratio(f.rev * m, a.rev) <= 3 && ratio(f.rev * m, b.rev) <= 3);
    if (!by) continue;
    const was = { rev: f.rev, pro: f.pro };
    Object.assign(f, { rev: Math.round(f.rev * by), pro: Math.round(f.pro * by), was });
    f.tags.push({ level: 'check', text: `Filed as ${money(was.rev)}. We read it as ${money(f.rev)}.` });
    add('check', `unit-${ys[k]}`, `The ${fyLabel(ys[k])} accounts look like the wrong unit`, money(was.rev), money(f.rev),
      `As filed, revenue would ${low ? 'drop' : 'jump'} ${low ? `${Math.round((1 - was.rev / a.rev) * 100)}%` : `${Math.round(was.rev / a.rev)} times over`} in a year and then ${low ? 'recover' : 'fall back'}. Our reading fits the years on both sides.`,
      { strike: true, fy: ys[k], compare: [ys[k - 1], ys[k], ys[k + 1]].map((y) => ({ y: fyLabel(y), rev: fig.get(y).rev, was: y === ys[k] ? was.rev : null })) });
  }
  for (let k = 1; k < ys.length; k++) {
    const a = fig.get(ys[k - 1]), b = fig.get(ys[k]);
    if (a.rev > 0 && b.rev > 0 && ratio(a.rev, b.rev) > 20) add('check', `jump-${ys[k]}`, `Revenue changes very sharply in ${fyLabel(ys[k])}`, `${money(a.rev)} to ${money(b.rev)}`, 'Shown as filed', 'That is more than 20 times in one step. It may be real, or one year may be in the wrong unit.', { fy: ys[k] });
  }

  // Events, with loans matched to their repayments.
  const seen = { holders: null };
  const events = [];
  const others = used().filter((r) => r.rev == null).sort((a, b) => a.date.localeCompare(b.date) || a.i - b.i);
  const loans = others.filter((r) => r.form.toLowerCase() === 'loan registered').map((r) => ({ lender: r.raw.lender ?? 'Unnamed lender', amount: readNumber(r.raw.amount_inr), from: r.date, to: null, unclear: false }));
  const ordered = used().concat(recs.filter((r) => r.status === 'Replaced')).filter((r) => r.date && !Number.isNaN(idNumber(r))).sort((a, b) => idNumber(a) - idNumber(b));
  for (const r of others) {
    const form = r.form.toLowerCase();
    if (form === 'loan repaid') {
      const amt = readNumber(r.raw.amount_inr);
      const l = loans.find((l) => !l.to && !l.unclear && l.amount === amt && l.lender === (r.raw.lender ?? 'Unnamed lender'));
      if (!l) add('check', `orphan-${r.name}`, 'A loan was repaid that we never saw taken', `Repaid ${showDate(r.date)}`, 'Shown as filed', 'There is no matching loan in this file. The filing for it may be missing.');
      else if (r.date < l.from) {
        l.unclear = true; r.floating = true;
        const at = ordered.indexOf(r), lo = ordered[at - 1]?.date, hi = ordered[at + 1]?.date;
        let hint = '';
        if (lo && hi) for (let y = +lo.slice(0, 4); y <= +hi.slice(0, 4); y++) { const d = y + r.date.slice(4); if (d > l.from && d >= lo && d <= hi) { hint = ` Its filing number sits among ${y} filings, so the year may be mistyped.`; break; } }
        add('check', `loan-${r.name}`, 'A loan was repaid before it was taken', `Repaid ${showDate(r.date)}`, 'Repaid, date unclear', `The same loan was only registered on ${showDate(l.from)}.${hint}`, { strike: true });
        continue;
      } else l.to = r.date;
    }
    const text = eventText(r, seen);
    if (text) events.push({ fy: form === 'annual return' && r.fy != null ? r.fy : fyOfDate(r.date), date: r.date, form, text, raw: r.raw });
  }

  // The run of years.
  const inc = others.find((r) => r.form.toLowerCase() === 'incorporation');
  // A company set up in January to March closes its first accounts the following March.
  const born = inc ? fyOfDate(inc.date) + (+inc.date.slice(5, 7) <= 3 ? 1 : 0) : null;
  const starts = [...ys, ...events.map((e) => e.fy)];
  const from = Math.min(...starts), to = Math.max(...starts);
  const firstDue = ys.length ? Math.min(ys[0], born ?? ys[0]) : Infinity, lastDue = ys.at(-1) ?? -Infinity;
  const years = [], gaps = [];
  if (starts.length) for (let y = from; y <= to; y++) {
    const f = fig.get(y);
    const missing = !f && y >= firstDue && y <= lastDue;
    const unread = missing && recs.some((r) => r.status === 'Left out' && r.fy === y && r.form?.toLowerCase() === 'accounts');
    if (missing) gaps.push({ y, unread });
    years.push({ unread, fy: y, label: fyLabel(y), rev: f?.rev ?? null, pro: f?.pro ?? null, was: f?.was ?? null, tags: f?.tags ?? [], missing,
      events: events.filter((e) => e.fy === y),
      filings: recs.filter((r) => r.status !== 'Left out' && (r.fy ?? (r.date && fyOfDate(r.date))) === y) });
  }
  for (let g = 0; g < gaps.length;) {
    let h = g; while (gaps[h + 1]?.y === gaps[h].y + 1 && gaps[h + 1].unread === gaps[g].unread) h++;
    const n = h - g + 1, un = gaps[g].unread, span = n === 1 ? fyLabel(gaps[g].y) : `${fyLabel(gaps[g].y)} to ${fyLabel(gaps[h].y)}`;
    add('check', `gap-${gaps[g].y}`, `The ${span} accounts ${un ? 'can’t be read' : 'are missing'}`, un ? 'Unreadable figures' : 'Not in the file', 'Left blank', `We don’t guess missing figures or measure growth across ${n === 1 ? 'the gap' : `these ${words(n)} years`}.`, { fy: gaps[g].y });
    g = h + 1;
  }

  const live = used();
  const units = [...new Set([...accounts.values()].flat().map((r) => r.unit))];
  if (units.length > 1) {
    const names = { 1: 'rupees', 1e3: 'thousands', 1e5: 'lakh', 1e6: 'millions', 1e7: 'crore' };
    add('settled', 'units', 'Amounts are written in different units', cap(joinAnd(units.sort((a, b) => a - b).map((u) => names[u]))), 'One scale', 'We convert everything, so every bar on this page can be compared.');
  }
  const odd = recs.filter((r) => r.odd && r.status !== 'Left out');
  if (odd.length) {
    const unsure = odd.some((r) => r.unsure);
    add(unsure ? 'check' : 'settled', 'dates', odd.length === 1 ? 'One date is written differently' : `${cap(words(odd.length))} dates are written differently`, String(odd[0].raw.filed), showDate(odd[0].date), unsure ? 'We read these as day first, the Indian way. Some could also be read month first.' : 'We read these as day first.');
  }
  const returns = new Set(live.filter((r) => r.form.toLowerCase() === 'annual return' && r.fy != null).map((r) => r.fy));
  if (ys.length > 1) {
    const need = years.filter((y) => y.fy >= firstDue && y.fy <= lastDue).length;
    if (returns.size < need) add('settled', 'returns', 'Some annual returns aren’t here', `${returns.size} of ${need} years`, 'Shown where filed', 'So we can’t follow the number of shareholders through every year.');
  }
  const out = recs.filter((r) => r.status === 'Left out');
  checks.sort((a, b) => (a.level === 'check' ? 0 : 1) - (b.level === 'check' ? 0 : 1) || rank(a.id) - rank(b.id));

  years.forEach((y, k) => tell(y, k, years, inc, ys));
  const story = { company: file.company, industry: file.industry, note: file.note, today, years, checks, open: checks.filter((c) => c.level === 'check').length, left: out, records: recs, usedCount: recs.length - out.length, withFigures: years.filter((y) => y.rev != null), loans, board: board(others), funding: events.filter((e) => e.form === 'share allotment' || e.form === 'incorporation'), end: recs.reduce((m, r) => (r.status !== 'Left out' && r.date > m ? r.date : m), '') };
  return Object.assign(story, opening(story), { keeps: margins(story) });
}
const rank = (id) => ['unit', 'jump', 'loan', 'orphan', 'gap', 'twice', 'clash', 'dates', 'dup', 'units', 'returns'].indexOf(id.split('-')[0]);

function board(recs) {
  const people = [];
  const find = (n) => people.find((p) => p.name === n && !p.to);
  for (const r of recs) {
    const f = r.form.toLowerCase();
    if (f === 'incorporation') for (const n of Array.isArray(r.raw.directors) ? r.raw.directors : []) if (typeof n === 'string' && !find(n)) people.push({ name: n, from: r.date, to: null });
    if (f === 'director joined' && r.raw.name && !find(r.raw.name)) people.push({ name: String(r.raw.name), from: r.date, to: null });
    if (f === 'director left' && r.raw.name) { const p = find(r.raw.name); if (p) p.to = r.date; else people.push({ name: String(r.raw.name), from: null, to: r.date }); }
  }
  return people;
}

function tell(y, k, years, inc, ys) {
  const prev = years[k - 1]?.rev != null ? years[k - 1] : null;
  const before = years.slice(0, k).filter((x) => x.rev != null);
  const last = before.at(-1);
  const opens = inc && y.events.some((e) => e.form === 'incorporation');
  const raise = y.events.find((e) => e.form === 'share allotment' && readNumber(e.raw.raised_inr));
  const made = y.pro > 0 ? `makes ${money(y.pro)} profit` : y.pro < 0 ? `loses ${money(-y.pro)}` : 'breaks even';
  if (y.rev == null) {
    y.title = opens ? 'Opens for business' : y.unread ? 'Accounts we can’t read' : y.missing ? 'No accounts on file' : 'No accounts yet';
    y.text = y.missing ? 'We can’t tell how the business did this year, so we leave it blank.' : ys.length ? 'There are no accounts for this year in the file.' : 'This file has no accounts, only the events below.';
    if (y.missing) y.tags.push({ level: 'check', text: y.unread ? 'The accounts were filed, but their figures can’t be read.' : 'The accounts for this year are missing.' });
    return;
  }
  const g = prev && prev.rev > 0 ? pct(y.rev, prev.rev) : null;
  y.growth = g;
  const isLast = y.fy === ys.at(-1);
  const all = years.filter((x) => x.rev != null);
  const move = g == null ? null : g >= 100 ? `Revenue grows ${trim(y.rev / prev.rev, 1)} times` : g > 0 ? `Revenue up ${g}%` : g < 0 ? `Revenue down ${-g}%` : 'Revenue holds steady';
  if (opens) y.title = 'Opens for business';
  else if (!last) y.title = 'The first accounts on file';
  else if (y.pro < 0) y.title = last.pro < 0 ? 'Still losing money' : 'Falls into loss';
  else if (y.pro > 0 && before.every((x) => x.pro <= 0)) y.title = 'First profit';
  else if (y.pro > 0 && last.pro < 0) y.title = 'Back in profit';
  else if (prev && y.rev > prev.rev && y.pro < prev.pro) y.title = 'More revenue, less profit';
  else if (isLast && all.length > 2 && all.every((x) => x === y || (x.rev < y.rev && x.pro < y.pro))) y.title = 'Best year yet';
  else if (raise) y.title = `Raises ${money(readNumber(raise.raw.raised_inr))}`;
  else y.title = move ?? 'Trading again';
  const a = move && y.title !== move ? `${move}, to ${money(y.rev)}.` : move ? `Revenue reaches ${money(y.rev)}.` : `Revenue is ${money(y.rev)}.`;
  const p = prev && y.pro > 0 && prev.pro > 0 && y.pro !== prev.pro ? `Profit ${y.pro > prev.pro ? 'rises' : 'falls'} ${Math.abs(pct(y.pro, prev.pro))}% to ${money(y.pro)}.` : `The company ${made}.`;
  y.text = `${move && y.title === move && g < 0 ? `Revenue falls to ${money(y.rev)}.` : a} ${p}`;
}

function opening(s) {
  const w = s.withFigures;
  if (!w.length) return { headline: s.usedCount ? `${cap(words(s.usedCount))} ${s.usedCount === 1 ? 'filing' : 'filings'}, but no accounts to read` : 'No filings yet', summary: s.usedCount ? 'We can show what happened and when, but not how the business did.' : '' };
  const a = w[0], b = w.at(-1);
  if (w.length === 1) return { headline: `${roughMoney(a.rev)} in revenue in its only year on file`, summary: `In ${a.label} it ${a.pro > 0 ? `made ${money(a.pro)} profit` : a.pro < 0 ? `lost ${money(-a.pro)}` : 'broke even'}. One year is too little to show a trend.` };
  const back = w.slice(1).filter((y) => y.pro < 0 || y.growth <= -5).length;
  const tail = back ? `, with ${words(back)} ${back === 1 ? 'setback' : 'setbacks'}` : '';
  const headline = b.rev > a.rev * 1.1 ? `From ${roughMoney(a.rev)} to ${roughMoney(b.rev)} in revenue${tail}` : b.rev < a.rev * 0.9 ? `Revenue has fallen from ${roughMoney(a.rev)} to ${roughMoney(b.rev)}` : b.rev ? `Revenue has held near ${roughMoney(b.rev)}` : 'No revenue in the latest accounts';
  const prev = s.years.find((y) => y.fy === b.fy - 1 && y.rev != null);
  const summary = prev && b.rev > prev.rev && b.pro < prev.pro && b.pro > 0
    ? `In ${b.label} revenue rose ${b.growth}% but profit fell ${-pct(b.pro, prev.pro)}%, to ${money(b.pro)}.`
    : `In ${b.label} it ${b.pro > 0 ? `made ${money(b.pro)} profit` : b.pro < 0 ? `lost ${money(-b.pro)}` : 'broke even'} on ${money(b.rev)} of revenue.`;
  return { headline, summary };
}

function margins(s) {
  const m = s.withFigures.filter((y) => y.rev > 0).map((y) => ({ label: y.label, fy: y.fy, value: (y.pro / y.rev) * 100 }));
  if (m.length < 2) return null;
  const b = m.at(-1), a = m.at(-2), r = (n) => Math.round(n);
  const v = r(b.value), u = r(a.value);
  const now = v > 0 ? `It keeps ₹${v} of every ₹100 it earns` : v < 0 ? `It loses ₹${-v} on every ₹100 it earns` : 'It roughly breaks even';
  const worst = m.reduce((x, y) => (y.value < x.value ? y : x));
  const was = v > 0 && u > 0 && u !== v ? `, ${v > u ? 'up' : 'down'} from ₹${u}` : '';
  return { list: m, headline: now + was, text: worst.value < 0 && worst !== b ? `At its lowest, in ${worst.label}, it lost ₹${trim(-worst.value, 0)} on every ₹100.` : `This is what is left as profit after costs, for each year with accounts.` };
}
