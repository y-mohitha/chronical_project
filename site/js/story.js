// Works out the years, the problems and the words. Everything is derived from the file; nothing here knows a company.
import { readNumber, showDate, fyLabel, fyOfDate } from './read.js';
import { readRecord, sameFilings, judgeYears, setAside, people, personOf, counts, unitName, REVIEW, EXCLUDED, UNAVAILABLE, ACCEPTED } from './validate.js';

const NB = '\u00a0';
const plain = (n, d) => Number(n.toFixed(d)).toLocaleString('en-IN', { maximumFractionDigits: d });
/** Past a lakh crore the zeros stop meaning anything, so the size goes into words: 10 lakh crore, 100 crore crore. */
const vast = (a) => (a >= 1e24 ? `99,999${NB}lakh crore crore+` : a >= 1e19 ? `${plain(a / 1e19, 2)}${NB}lakh crore crore` : a >= 1e16 ? `${plain(a / 1e14, 2)}${NB}crore crore` : a >= 1e12 ? `${plain(a / 1e12, 2)}${NB}lakh crore` : null);
/** A number for reading. Anything past a crore is said in words. */
export const trim = (n, d) => { const a = Math.abs(n); return a < 1e7 ? plain(n, d) : (n < 0 ? '-' : '') + (vast(a) ?? `${plain(a / 1e7, 1)}${NB}crore`); };
/** What is kept or lost from each ₹100, always to one decimal. */
export const each = (v) => `₹${Math.abs(v) < 1e7 ? Math.abs(v).toLocaleString('en-IN', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : trim(Math.abs(v), 1)}`;
/** Rupees to words: ₹18.4 lakh, ₹2.15 crore. */
export function money(v) {
  const a = Math.abs(v), s = v < 0 ? '−₹' : '₹';
  if (a >= 1e12) return s + vast(a);
  if (a >= 9.995e6) return `${s}${trim(a / 1e7, 2)}${NB}crore`;
  if (a >= 1e5) return `${s}${trim(a / 1e5, a < 1e6 ? 2 : 1)}${NB}lakh`;
  return s + trim(a, 0);
}
export function roughMoney(v) {
  const a = Math.abs(v), s = v < 0 ? '−₹' : '₹';
  const f = (n, u) => `${s}${trim(n, n < 10 ? 1 : 0)}${NB}${u}`;
  return a >= 1e12 ? s + vast(a) : a >= 9.95e6 ? f(a / 1e7, 'crore') : a >= 1e5 ? f(a / 1e5, 'lakh') : s + trim(a, 0);
}
const SMALL = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
export const words = (n) => SMALL[n] ?? String(n);
export const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
export const joinAnd = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`);
export const pct = (now, was) => Math.round((now / was - 1) * 100);
const idNumber = (r) => Number(/(\d+)\D*$/.exec(r.name)?.[1] ?? NaN);

function eventText(r, seen) {
  const x = r.raw, amt = readNumber(x.amount_inr), who = personOf(x) ?? 'A director';
  switch (r.form.toLowerCase()) {
    case 'incorporation': {
      const d = people(x);
      const c = readNumber(x.capital_inr);
      return `Company set up${d.length ? ` by ${joinAnd(d)}` : ''}${c > 0 ? ` with ${money(c)} of capital` : ''}`;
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
  const recs = file.rows.map(readRecord), checks = [], used = () => recs.filter((r) => r.live);
  const add = (level, status, id, title, filed, shown, why, extra = {}) => checks.push({ level, status, id, title, filed, shown, why, ...extra });
  for (const r of recs) if (r.date && r.date > today && r.live) setAside(r, EXCLUDED, 'Its filing date is in the future', true);
  sameFilings(recs, add);
  const inc = used().find((r) => r.kind === 'incorporation');
  // A company set up in January to March closes its first accounts the following March.
  const born = inc ? fyOfDate(inc.date) + (+inc.date.slice(5, 7) <= 3 ? 1 : 0) : null;
  const verdicts = judgeYears(recs, { today, born }, { money, add, words });
  const ys = [...verdicts].filter(([, v]) => counts(v.status)).map(([y]) => y).sort((a, b) => a - b);

  // Events, with loans matched to their repayments.
  const seen = { holders: null };
  const events = [];
  const others = used().filter((r) => r.kind !== 'accounts').sort((a, b) => a.date.localeCompare(b.date) || a.i - b.i);
  const loans = others.filter((r) => r.form.toLowerCase() === 'loan registered').map((r) => ({ lender: r.raw.lender ?? 'Unnamed lender', amount: readNumber(r.raw.amount_inr), rec: r, from: r.date, to: null, unclear: false }));
  const ordered = recs.filter((r) => !r.bad && r.date && !Number.isNaN(idNumber(r))).sort((a, b) => idNumber(a) - idNumber(b));
  for (const r of others) {
    const form = r.form.toLowerCase();
    if (form === 'loan repaid') {
      const amt = readNumber(r.raw.amount_inr);
      const l = loans.find((l) => !l.to && !l.unclear && l.amount === amt && l.lender === (r.raw.lender ?? 'Unnamed lender'));
      if (!l) { r.status = REVIEW; r.why = 'No matching loan is on file'; add('check', REVIEW, `orphan-${r.name}`, 'A loan was repaid that we never saw taken', `Repaid ${showDate(r.date)}`, 'Listed, not matched', 'There is no matching loan in this file. The filing for it may be missing.', { recs: [r] }); }
      else if (r.date < l.from) {
        l.unclear = true; r.floating = true;
        const at = ordered.indexOf(r), lo = ordered[at - 1]?.date, hi = ordered[at + 1]?.date;
        let hint = '';
        if (lo && hi) for (let y = +lo.slice(0, 4); y <= +hi.slice(0, 4); y++) { const d = y + r.date.slice(4); if (d > l.from && d >= lo && d <= hi) { hint = ` Its filing number sits among ${y} filings, so the year may be mistyped.`; break; } }
        r.status = REVIEW; r.why = 'The repayment is dated before the loan';
        add('check', REVIEW, `loan-${r.name}`, 'A loan was repaid before it was taken', `Repaid ${showDate(r.date)}`, 'Repaid, date unclear', `The same loan was only registered on ${showDate(l.from)}.${hint}`, { strike: true, recs: [l.rec, r] });
        continue;
      } else { l.to = r.date; l.end = r; }
    }
    const text = eventText(r, seen);
    if (text) events.push({ fy: form === 'annual return' && r.fy != null ? r.fy : fyOfDate(r.date), date: r.date, form, text, raw: r.raw, rec: r });
  }

  const team = board(others, inc, add);

  // The run of years. A year whose accounts were all set aside is still shown, as long as it touches the years we can place.
  const held = [...verdicts].filter(([, v]) => v.status === REVIEW).map(([y]) => y), core = [...ys, ...held], loose = [...verdicts.keys()].filter((y) => !core.includes(y)).sort((a, b) => a - b);
  let firstDue = Math.min(...core, ...(core.length ? [] : loose)), lastDue = Math.max(...core, ...(core.length ? [] : loose));
  if (lastDue - firstDue > 60 && !core.length) firstDue = lastDue;
  for (const y of loose) if (y === lastDue + 1) lastDue = y;
  for (const y of [...loose].reverse()) if (y === firstDue - 1) firstDue = y;
  if (born != null && born < firstDue && core.length) firstDue = born;
  const starts = [firstDue, lastDue, ...events.map((e) => e.fy)].filter(Number.isFinite), from = Math.min(...starts), to = Math.max(...starts);
  const years = [];
  if (starts.length) for (let y = from; y <= to; y++) {
    const v = verdicts.get(y), ok = v && counts(v.status), due = y >= firstDue && y <= lastDue;
    years.push({ fy: y, label: fyLabel(y), status: v && due ? v.status : due ? UNAVAILABLE : null, rev: ok ? v.rec.rev : null, pro: ok ? v.rec.pro : null, rec: ok ? v.rec : null, missing: due && !ok, onFile: !!v, sets: v?.sets ?? [], ref: v?.ref ?? null, reason: v?.reason ?? null,
      tags: ok ? [...(v.ref ? [{ level: 'settled', status: v.status, text: 'These accounts were revised. We use the revised set.', ref: v.ref }] : []), ...(v.jump ? [{ level: 'check', status: v.status, text: 'A very sharp change. Worth confirming.', ref: v.jump }] : [])] : [],
      events: events.filter((e) => e.fy === y),
      filings: recs.filter((r) => (r.fy ?? (r.date && fyOfDate(r.date))) === y) });
  }
  // Years with nothing usable, told as one finding for each unbroken run
  const blank = years.filter((y) => y.missing && !y.ref), runs = [];
  for (const y of blank) { const r = runs.at(-1); if (r && r.at(-1).fy === y.fy - 1 && r[0].onFile === y.onFile && r[0].status === y.status) r.push(y); else runs.push([y]); }
  for (const r of runs) {
    const n = r.length, span = n === 1 ? r[0].label : `${r[0].label} to ${r.at(-1).label}`, recsOf = r.flatMap((y) => y.sets), why = recsOf.length === 1 ? `${recsOf[0].why}. ` : '';
    add('check', r[0].status, `gap-${r[0].fy}`, `The ${span} accounts ${!r[0].onFile ? 'are missing' : r[0].status === EXCLUDED ? 'aren’t valid' : 'can’t be read'}`, r[0].onFile ? (r[0].status === EXCLUDED ? 'Invalid figures' : 'Unreadable figures') : 'Not in the file', 'Left blank', `${why}We don’t guess missing figures or measure growth across ${n === 1 ? 'the gap' : `these ${words(n)} years`}.`, { fy: r[0].fy, recs: recsOf, settle: `The signed ${span} accounts.` });
    for (const y of r) y.ref = `gap-${r[0].fy}`;
  }

  const live = used();
  const read = recs.filter((r) => r.rev != null && !r.bad), units = [...new Set(read.map((r) => r.unit))];
  if (units.length > 1) {
    add('settled', ACCEPTED, 'units', 'Amounts are written in different units', cap(joinAnd(units.sort((a, b) => a - b).map(unitName))), 'One scale', 'We convert everything, so every bar on this page can be compared.', { recs: read });
  }
  const odd = recs.filter((r) => r.odd && !r.bad);
  if (odd.length) {
    const unsure = odd.some((r) => r.unsure);
    add(unsure ? 'check' : 'settled', ACCEPTED, 'dates', odd.length === 1 ? 'One date is written differently' : `${cap(words(odd.length))} dates are written differently`, String(odd[0].raw.filed), showDate(odd[0].date), unsure ? 'We read these as day first, the Indian way. Some could also be read month first.' : 'We read these as day first.', { recs: odd });
  }
  const returns = new Set(live.filter((r) => r.form.toLowerCase() === 'annual return' && r.fy != null).map((r) => r.fy));
  if (ys.length > 1) {
    const need = years.filter((y) => y.fy >= firstDue && y.fy <= lastDue).length;
    if (returns.size < need) add('settled', UNAVAILABLE, 'returns', 'Some annual returns aren’t here', `${returns.size} of ${need} years`, 'Listed where we have them', 'So we can’t follow the number of shareholders through every year.', { recs: live.filter((r) => r.form.toLowerCase() === 'annual return') });
  }
  const out = recs.filter((r) => r.bad);
  checks.sort((a, b) => (a.level === 'check' ? 0 : 1) - (b.level === 'check' ? 0 : 1) || rank(a.id) - rank(b.id));

  years.forEach((y, k) => tell(y, k, years, inc, ys));
  const story = { company: file.company, industry: file.industry, note: file.note, today, years, checks, open: checks.filter((c) => c.level === 'check').length, left: out, records: recs, usedCount: live.filter((r) => counts(r.status)).length, withFigures: years.filter((y) => y.rev != null), loans, board: team, funding: events.filter((e) => e.form === 'share allotment' || e.form === 'incorporation'), end: recs.reduce((m, r) => (!r.bad && r.date > m ? r.date : m), '') };
  return Object.assign(story, opening(story), { keeps: margins(story) });
}
const rank = (id) => ['conflict', 'revision', 'unit', 'doubt', 'part', 'gap', 'jump', 'loan', 'orphan', 'board', 'twice', 'clash', 'dates', 'dup', 'units', 'returns'].indexOf(id.split('-')[0]);

function board(recs, inc, add) {
  const list = [], odd = [], find = (n) => list.find((p) => p.name === n && !p.to);
  const doubt = (r, why) => { r.status = REVIEW; r.why = why; odd.push(r); };
  for (const r of recs) {
    const n = personOf(r.raw);
    if (r.kind === 'incorporation') for (const d of people(r.raw)) if (!find(d)) list.push({ name: d, from: r.date, to: null });
    if (r.kind === 'director joined' && n) { if (find(n)) doubt(r, `${n} was already a director`); else list.push({ name: n, from: r.date, to: null }); }
    if (r.kind === 'director left' && n) { const p = find(n); if (p) p.to = r.date; else if (inc) doubt(r, `Nothing on file shows ${n} joining before this`); else list.push({ name: n, from: null, to: r.date }); } // without the founding papers, earlier directors are simply unknown
  }
  if (odd.length) add('check', REVIEW, 'board', odd.length === 1 ? 'One change of director doesn’t add up' : `${cap(words(odd.length))} changes of director don’t add up`, `${odd.length} ${odd.length === 1 ? 'filing' : 'filings'}`, 'Not counted on the board', `${odd.slice(0, 4).map((r) => r.why).join('. ')}.`, { recs: odd });
  return list;
}

function tell(y, k, years, inc, ys) {
  const prev = years[k - 1]?.rev != null ? years[k - 1] : null;
  const before = years.slice(0, k).filter((x) => x.rev != null);
  const last = before.at(-1);
  const opens = inc && y.events.some((e) => e.form === 'incorporation');
  const raise = y.events.find((e) => e.form === 'share allotment' && readNumber(e.raw.raised_inr));
  const made = y.pro > 0 ? `makes ${money(y.pro)} profit` : y.pro < 0 ? `loses ${money(-y.pro)}` : 'breaks even';
  if (y.rev == null) {
    y.title = opens ? 'Opens for business' : y.missing ? (y.status === REVIEW ? 'Accounts under review' : !y.onFile ? 'No accounts on file' : y.status === EXCLUDED ? 'Accounts we can’t accept' : 'Accounts we can’t read') : 'No accounts yet';
    y.text = y.status === REVIEW ? `${y.reason} Until that is settled, we leave this year out of every figure.` : y.missing ? 'We can’t tell how the business did this year, so we leave it blank.' : ys.length ? 'There are no accounts for this year in the file.' : 'This file has no accounts, only the events below.';
    if (y.missing) y.tags.push({ level: 'check', status: y.status, text: y.status === REVIEW ? 'See what would settle it' : y.onFile ? 'See why it can’t be used' : 'See what is missing', ref: y.ref });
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
  else if (isLast && all.length > 2 && all.every((x) => x === y || (x.rev < y.rev && x.pro < y.pro))) y.title = years.some((x) => x.missing) ? 'The best year we can confirm' : 'Best year yet';
  else if (raise) y.title = `Raises ${money(readNumber(raise.raw.raised_inr))}`;
  else y.title = move ?? 'Trading again';
  const a = move && y.title !== move ? `${move}, to ${money(y.rev)}.` : move ? `Revenue reaches ${money(y.rev)}.` : `Revenue is ${money(y.rev)}.`;
  const p = prev && y.pro > 0 && prev.pro > 0 && y.pro !== prev.pro ? `Profit ${y.pro > prev.pro ? 'rises' : 'falls'} ${y.pro / prev.pro >= 11 ? `${trim(y.pro / prev.pro, 0)} times,` : `${trim(Math.abs(pct(y.pro, prev.pro)), 0)}%`} to ${money(y.pro)}.` : `The company ${made}.`;
  y.text = `${move && y.title === move && g < 0 ? `Revenue falls to ${money(y.rev)}.` : a} ${p}`;
}

function opening(s) {
  const w = s.withFigures;
  if (!w.length) return { headline: s.usedCount ? `${cap(words(s.usedCount))} ${s.usedCount === 1 ? 'filing' : 'filings'}, but no accounts we can use` : 'No filings yet', summary: s.usedCount ? 'We can show what happened and when, but not how the business did.' : '' };
  const a = w[0], b = w.at(-1);
  if (w.length === 1) return { headline: `${roughMoney(a.rev)} in revenue in ${s.years.some((y) => y.missing && y.onFile) ? 'the one year we can confirm' : 'its only year on file'}`, summary: `In ${a.label} it ${a.pro > 0 ? `made ${money(a.pro)} profit` : a.pro < 0 ? `lost ${money(-a.pro)}` : 'broke even'}. One year is too little to show a trend.` };
  const back = w.slice(1).filter((y) => y.pro < 0 || y.growth <= -5).length;
  const tail = back ? `, with ${words(back)} ${back === 1 ? 'setback' : 'setbacks'}` : '';
  const headline = b.rev > a.rev * 1.1 ? `From ${roughMoney(a.rev)} to ${roughMoney(b.rev)} in revenue${tail}` : b.rev < a.rev * 0.9 ? `Revenue has fallen from ${roughMoney(a.rev)} to ${roughMoney(b.rev)}` : b.rev ? `Revenue has held near ${roughMoney(b.rev)}` : 'No revenue in the latest accounts';
  const prev = s.years.find((y) => y.fy === b.fy - 1 && y.rev != null);
  const summary = prev && b.rev > prev.rev && b.pro < prev.pro && b.pro > 0
    ? `In ${b.label} revenue rose ${trim(b.growth, 0)}% but profit fell ${trim(-pct(b.pro, prev.pro), 0)}%, to ${money(b.pro)}.`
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
