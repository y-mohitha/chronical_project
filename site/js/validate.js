// Decides what can be trusted. Every record and every year of accounts gets one status, and only Accepted and Revised years reach
// the chart, the growth figures and the conclusions. Nothing is corrected by guesswork and nothing here knows a company.
import { readDate, readFY, readUnit, readNumber, showDate, fyLabel } from './read.js';

export const ACCEPTED = 'Accepted', REVISED = 'Revised', REVIEW = 'Under Review', EXCLUDED = 'Excluded', UNAVAILABLE = 'Unavailable';
export const STATUSES = [ACCEPTED, REVISED, REVIEW, EXCLUDED, UNAVAILABLE];
export const counts = (s) => s === ACCEPTED || s === REVISED;

/* Size alone never makes a figure wrong. Two limits, in rupees a year: the largest companies in the world stay below the first,
   and the output of the whole world is about the second. */
const VAST = 1e14, IMPOSSIBLE = 1e16;
const UNIT = { 1: 'rupees', 1e3: 'thousands', 1e5: 'lakh', 1e6: 'millions', 1e7: 'crore' };
export const unitName = (u) => UNIT[u];
const quote = (v) => `“${(typeof v === 'object' ? JSON.stringify(v) : String(v)).slice(0, 30)}”`;
const ratio = (a, b) => Math.max(a / b, b / a);
const tidyName = (v) => (typeof v === 'string' && v.trim() ? v.trim().replace(/\s+/g, ' ') : null);
export const people = (raw) => (Array.isArray(raw?.directors) ? raw.directors.map(tidyName).filter(Boolean) : []);
export const personOf = (raw) => tidyName(raw?.name);

/** Takes a record out of the story, keeping what was filed and saying why. `bad` marks a fault in the record itself, not a copy or an older version. */
export function setAside(r, status, why, bad = false) { r.live = false; r.status = status; r.why = why; r.bad = bad; return r; }

/** One record, read on its own terms. Zero revenue, large losses and large sums are all allowed. */
export function readRecord(row, i) {
  const name = row && typeof row === 'object' && row.id != null ? String(row.id) : `Filing ${i + 1}`;
  const out = { i, name, raw: row, status: ACCEPTED, live: true, bad: false, form: null };
  const invalid = (why) => setAside(out, EXCLUDED, why, true), unreadable = (why) => setAside(out, UNAVAILABLE, why, true);
  if (!row || typeof row !== 'object' || Array.isArray(row)) return invalid('This entry isn’t a filing');
  if (typeof row.form !== 'string' || !row.form.trim()) return invalid('It doesn’t say which form it is');
  out.form = row.form.trim(); out.kind = out.form.toLowerCase();
  const date = readDate(row.filed);
  out.date = date?.iso ?? null; out.odd = date?.odd; out.unsure = date?.unsure;
  if (row.financial_year != null) {
    out.fy = readFY(row.financial_year);
    if (out.fy == null) return invalid(`${quote(row.financial_year)} isn’t a financial year`);
  }
  if (out.kind === 'accounts') {
    if (out.fy == null) return invalid('It doesn’t say which year it covers');
    out.evidence = revision(row);
    const unit = readUnit(row.unit), r = readNumber(row.revenue), p = readNumber(row.profit);
    const lost = (v) => v == null || typeof v === 'string';
    for (const [n, v, raw] of [['Revenue', r, row.revenue], ['Profit', p, row.profit]]) if (v == null) return lost(raw) ? unreadable(raw == null || raw === '' ? `${n} is missing` : `${n} is ${quote(raw)}, not a number`) : invalid(`${n} is ${quote(raw)}, not an amount`);
    if (!unit) return invalid(row.unit ? `We don’t know the unit ${quote(row.unit)}` : 'It doesn’t say rupees, lakh or crore');
    Object.assign(out, { unit, rev: Math.round(r * unit), pro: Math.round(p * unit) });
    if (r < 0) return invalid('Revenue can’t be below zero');
    if (Math.max(out.rev, Math.abs(out.pro)) >= IMPOSSIBLE) return invalid('The amount is more than the whole world produces in a year');
    return out;
  }
  if (!out.date) return invalid(row.filed ? `${quote(row.filed)} isn’t a date we can read` : 'It has no filing date');
  const below = (k, least) => { const n = readNumber(row[k]); return n != null && n < least; };
  if (out.kind === 'share allotment' && (below('shares', 1) || below('raised_inr', 0))) return invalid(below('shares', 1) ? `It issues ${String(readNumber(row.shares)).replace('-', '−')} shares, which isn’t possible` : 'Money raised can’t be below zero');
  if (out.kind === 'annual return' && below('shareholders', 1)) return invalid(`It lists ${String(readNumber(row.shareholders)).replace('-', '−')} shareholders, which isn’t possible`);
  if (/^loan/.test(out.kind) && below('amount_inr', 1)) return invalid('A loan can’t be for nothing or less');
  if (/^director/.test(out.kind) && 'name' in row && !personOf(row)) return invalid('It doesn’t name the director');
  return out;
}

/** What a filing itself offers as proof that it replaces another: the number it replaces, or the word “revised”. */
function revision(row) {
  const names = ['supersedes', 'replaces', 'revises', 'amends'].flatMap((k) => row[k] ?? []).filter((v) => typeof v === 'string' || typeof v === 'number').map((v) => String(v).trim());
  if (names.length) return { names };
  const said = [row.note, row.form, row.status].filter((v) => typeof v === 'string').join(' ');
  return row.revised === true || (/\brevised?\b|\brevision\b/i.test(said) && !/\b(not|never|un)[ -]?(been )?revis/i.test(said)) ? { names: [] } : null;
}

/** Exact copies are counted once. Two different filings under one number are both questioned. */
export function sameFilings(recs, add) {
  const content = (r) => JSON.stringify(Object.entries(r.raw).filter(([k]) => k !== 'filed').sort()), byId = new Map();
  for (const r of recs) if (r.live && r.raw.id != null) byId.set(r.name, [...(byId.get(r.name) ?? []), r]);
  for (const [id, set] of byId) {
    const kinds = [];
    for (const r of set) {
      const same = kinds.find(([f]) => content(f) === content(r) && (f.date === r.date || !r.date || !f.date));
      if (same) { same.push(r); setAside(r, EXCLUDED, `An exact copy of ${id}, so it is counted once`); } else kinds.push([r]);
    }
    for (const k of kinds.filter((k) => k.length > 1)) add('settled', EXCLUDED, `dup-${id}`, `Filing ${id} appears ${k.length === 2 ? 'twice' : `${k.length} times`}`, `${k.length} copies`, 'Counted once', `The figures match exactly.${k.some((r) => r.raw.filed !== k[0].raw.filed) ? ' Only the way the date is written differs.' : ''}`, { recs: k });
    const accounts = kinds.every(([r]) => r.kind === 'accounts' && r.fy === kinds[0][0].fy); // the year itself is then in dispute, which says more
    if (kinds.length > 1 && !accounts) add('check', REVIEW, `clash-${id}`, `Different filings share the number ${id}`, 'Same number', 'Both kept, number unclear', 'Their details don’t match, so one of the numbers may be mistyped.', { recs: kinds.map(([r]) => r) });
  }
}

/** One verdict for each financial year. Returns year → { status, rec, sets, reason }. */
export function judgeYears(recs, { today, born }, say) {
  const { money, add, words } = say, years = new Map();
  const ends = (fy) => `${fy + 1}-03-31`;
  const all = recs.filter((r) => r.kind === 'accounts' && r.fy != null);
  for (const r of all) if (r.live && ((r.date && r.date <= ends(r.fy)) || today <= ends(r.fy))) { setAside(r, EXCLUDED, `The year ends on ${showDate(ends(r.fy))}${r.date ? `, after these accounts were filed on ${showDate(r.date)}` : ''}, so they can’t cover all of it`, true); r.part = true; }
  for (const fy of [...new Set(all.map((r) => r.fy))].sort((a, b) => a - b)) {
    const filed = all.filter((r) => r.fy === fy), live = filed.filter((r) => r.live);
    years.set(fy, live.length ? oneYear(fy, live, filed) : { status: filed.some((r) => r.status === EXCLUDED && r.bad) ? EXCLUDED : UNAVAILABLE, rec: null, sets: filed, part: filed.some((r) => r.part) });
  }

  function hold(fy, sets, id, title, filed, reason, extra) {
    for (const r of sets) if (r.live) setAside(r, REVIEW, extra.each ?? 'It disagrees with another set of accounts for the same year');
    add('check', REVIEW, id, title, filed, 'Not used in any figure', reason, { fy, recs: sets, sets, ...extra });
    return { status: REVIEW, rec: null, sets, reason, ref: id };
  }

  function oneYear(fy, live, filed) {
    const label = fyLabel(fy), revised = [];
    // A set with no date we can read can't be shown to have been filed, so it never outweighs one that can.
    if (live.some((r) => r.date) && live.some((r) => !r.date)) for (const r of live) if (!r.date) setAside(r, EXCLUDED, `${r.raw.filed ? `Its filing date, ${quote(r.raw.filed)}, doesn’t exist` : 'It has no filing date'}, and another set for ${label} is properly dated`, true);
    let sets = live.filter((r) => r.live).sort((a, b) => (a.date ?? '').localeCompare(b.date ?? '') || a.i - b.i);
    // Revision evidence: it names the filing it replaces, or says it is revised and was filed after the others.
    for (const r of sets.filter((r) => r.evidence && r.date)) for (const o of sets) {
      if (o === r || !o.live || !o.date || o.date > r.date) continue;
      if (r.evidence.names.length ? r.evidence.names.includes(o.name) : o.date < r.date || !o.evidence) { setAside(o, EXCLUDED, `Replaced by ${r.name}, the revised accounts`); revised.push([o, r]); }
    }
    const left = sets.filter((r) => r.live), key = (r) => `${r.rev}/${r.pro}`, kinds = [...new Set(left.map(key))];
    const lost = filed.find((r) => r.evidence && r.bad && !left.some((l) => l.evidence && l.date > (r.date ?? '')));
    if (kinds.length > 1) return conflict(fy, label, sets, left);
    const pick = left.find((r) => r.evidence) ?? left[0];
    for (const r of left) if (r !== pick) setAside(r, EXCLUDED, `It repeats the figures in ${pick.name}, so it is counted once`);
    if (lost) return hold(fy, [pick, lost], `revision-${fy}`, `The revised ${label} accounts can’t be used`, `${pick.name} and ${lost.name}`, `${lost.name} is marked as a revision, but ${lost.why[0].toLowerCase()}${lost.why.slice(1)}. The first accounts may no longer be right.`, { each: 'A later revision exists, but it can’t be read', settle: `A readable copy of ${lost.name}.` });
    if (Math.max(pick.rev, Math.abs(pick.pro)) >= VAST) return hold(fy, [pick], `doubt-${fy}`, `The ${label} figures are larger than any company has reported`, money(pick.rev), 'It may be the wrong unit or extra zeros. We need more than one filing to believe it.', { each: 'Larger than any company has reported', settle: `The signed ${label} accounts, or a corrected filing.` });
    if (pick.pro > pick.rev) return hold(fy, [pick], `doubt-${fy}`, `Profit is higher than revenue in ${label}`, `${money(pick.pro)} profit on ${money(pick.rev)}`, 'That can happen after a one-off gain, but nothing in the filing explains it.', { each: 'Profit is higher than revenue, with nothing to explain it', settle: `The ${label} profit and loss statement, showing where the extra income came from.` });
    if (born != null && fy < born - 1) return hold(fy, [pick], `doubt-${fy}`, `The ${label} accounts end before the company was set up`, label, 'The year or the date the company was set up may be mistyped.', { each: 'The year ends before the company was set up', settle: 'The certificate of incorporation, which gives the date it was set up.' });
    const from = revised.filter(([, r]) => r === pick || !r.live).map(([o]) => o).filter((o) => key(o) !== key(pick));
    if (!from.length) return { status: ACCEPTED, rec: pick, sets: filed };
    pick.status = REVISED; const prev = from.at(-1);
    const diff = [['Revenue', pick.rev - prev.rev], ['profit', pick.pro - prev.pro]].filter(([, d]) => d).map(([n, d]) => `${n} ${d > 0 ? 'rose' : 'fell'} by ${money(Math.abs(d))}`).join(' and ');
    const why = `${pick.evidence.names.length ? `${pick.name} says it replaces ${prev.name}` : `${pick.name} is marked “Revised” and was filed later`}. ${diff[0].toUpperCase()}${diff.slice(1)}.`;
    add('settled', REVISED, `twice-${fy}`, `The ${label} accounts were revised`, money(prev.rev), money(pick.rev), why, { strike: true, fy, recs: [...from, pick], sets: [...from, pick] });
    return { status: REVISED, rec: pick, sets: filed, ref: `twice-${fy}` };
  }

  function conflict(fy, label, sets, left) {
    const revs = [...new Set(left.map((r) => r.rev))], pros = [...new Set(left.map((r) => r.pro))], differ = revs.length > 1 ? 'revenue' : 'profit';
    const same = left.some((a) => left.some((b) => a.unit !== b.unit && a.rev && a.rev / a.unit === b.rev / b.unit));
    const range = (revs.length > 1 ? revs : pros).sort((a, b) => a - b), agree = revs.length === 1 ? `They agree on ${money(revs[0])} of revenue. ` : '';
    const reason = `${agree}${same ? 'The same digits appear in two different units, so one unit is probably wrong. ' : ''}${left.some((r) => r.evidence) ? 'A revision is on file, but it doesn’t cover all of them.' : 'None says it replaces another, and being filed later isn’t proof.'}`;
    return hold(fy, left, `conflict-${fy}`, `${left.length === 2 ? 'Two' : words(left.length)[0].toUpperCase() + words(left.length).slice(1)} sets of ${label} accounts disagree`, `${money(range[0])} to ${money(range.at(-1))} ${differ}`, reason, { differ, settle: `The signed ${label} accounts, or a filing that says which one it replaces.` });
  }

  // A year that sits far from both its neighbours. Neighbours must be settled themselves, so one bad year can't raise doubts about the next.
  const good = () => [...years].filter(([, y]) => counts(y.status)).sort((a, b) => a[0] - b[0]);
  const base = good();
  for (let k = 1; k < base.length - 1; k++) {
    const [[pf, p], [fy, v], [nf, n]] = [base[k - 1], base[k], base[k + 1]], a = p.rec, f = v.rec, b = n.rec;
    if (!(a.rev > 0 && f.rev > 0 && b.rev > 0)) continue;
    const low = a.rev / f.rev > 20 && b.rev / f.rev > 20, high = f.rev / a.rev > 20 && f.rev / b.rev > 20; if (!low && !high) continue;
    const near = (m, r, gap) => ratio(f.rev * m, r) <= (gap > 1 ? 6 : 3), label = fyLabel(fy);
    const other = Object.keys(UNIT).map(Number).find((u) => u !== f.unit && near(u / f.unit, a.rev, fy - pf) && near(u / f.unit, b.rev, nf - fy));
    if (!other && Math.min(ratio(f.rev, a.rev), ratio(f.rev, b.rev)) < 1000) continue; // a wild year can be real: noted below, not held
    const alt = other && { unit: UNIT[other], rev: Math.round((f.rev / f.unit) * other), pro: Math.round((f.pro / f.unit) * other) };
    const held = hold(fy, [f], `${other ? 'unit' : 'doubt'}-${fy}`, other ? `The ${label} accounts look like the wrong unit` : `The ${label} revenue doesn’t fit the years around it`, money(f.rev),
      `As filed, revenue would ${low ? 'drop' : 'jump'} from ${money(a.rev)} to ${money(f.rev)} and then ${low ? 'recover' : 'fall back'} to ${money(b.rev)}. ${alt ? `If the form meant ${alt.unit}, it would be ${money(alt.rev)}, which fits. But nothing on file says so.` : 'The amount may have been mistyped.'}`,
      { alt, each: other ? 'The unit looks wrong, and nothing on file corrects it' : 'It is far from the years on both sides', settle: `The signed ${label} accounts, which state the unit.`, ...(alt ? { compare: [[pf, a], [fy, f], [nf, b]].map(([y, r]) => ({ y: fyLabel(y), rev: r.rev, alt: y === fy ? alt.rev : null })) } : {}) });
    years.set(fy, held);
  }
  // A sharp move between two settled years is unusual, not invalid.
  const end = good();
  for (let k = 1; k < end.length; k++) {
    const [[pf, p], [fy, v]] = [end[k - 1], end[k]], a = p.rec, b = v.rec; if (fy - pf > 1 || !(a.rev > 0 && b.rev > 0) || ratio(a.rev, b.rev) <= 20) continue;
    add('check', v.status, `jump-${fy}`, `Revenue changes very sharply in ${fyLabel(fy)}`, `${money(a.rev)} to ${money(b.rev)}`, 'Counted, worth confirming', 'It moved more than 20 times in one year. Each year has one clear set of accounts, so we accept both. Ask the company what changed.', { fy, recs: [a, b] });
    v.jump = `jump-${fy}`;
  }
  for (const [fy, y] of years) if (y.part && y.status === EXCLUDED) { const r = y.sets.filter((r) => r.part); y.ref = `part-${fy}`; add('check', EXCLUDED, y.ref, `The ${fyLabel(fy)} accounts don’t cover a full year`, r[0].date ? `Filed ${showDate(r[0].date)}` : 'Year not over', 'Not used in any figure', `${r[0].why}. A part year can’t be compared with full ones.`, { fy, recs: r, sets: r, settle: `The full-year accounts, filed after ${showDate(ends(fy))}.` }); }
  return years;
}

/* The words every page part and the PDF use for a year without figures */
export const sayGap = (y) => (y.status === REVIEW ? 'Accounts under review' : y.status === EXCLUDED ? 'Accounts excluded' : y.status === UNAVAILABLE ? (y.onFile ? 'Accounts can’t be read' : 'No accounts on file') : 'No accounts for this year');
export const doubted = (s) => s.years.some((y) => y.missing && y.onFile);
export const MEANING = { [ACCEPTED]: 'One clear set of accounts. Used.', [REVISED]: 'A newer set replaces the first. Used.', [REVIEW]: 'The filings disagree or look wrong. Not used.', [EXCLUDED]: 'It can’t be right, or something replaces it. Not used.', [UNAVAILABLE]: 'Not in the file, or can’t be read. Left blank.' };
