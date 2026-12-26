// Writes the deliberately difficult files offered in the "Open a company" window.
import { writeFileSync, readFileSync } from 'node:fs';
const dir = new URL('../site/data/tests/', import.meta.url), put = (n, d) => writeFileSync(new URL(n, dir), typeof d === 'string' ? d : JSON.stringify(d, null, 1));
const base = JSON.parse(readFileSync(new URL('../site/data/tarangini-packaging.json', import.meta.url)));
put('empty.json', { note: base.note, company: 'Nilgiri Paper Works Private Limited', filings: [] });
put('broken.json', JSON.stringify(base, null, 2).replace('"revenue": 214.7,', '"revenue": 214.7'));
const bad = structuredClone(base); bad.company = 'Meghna Cartons Private Limited';
bad.filings[15].revenue = 'abc'; bad.filings[13].unit = 'dozens'; bad.filings[5].filed = '2019-02-31'; bad.filings.push('oops');
put('bad-records.json', bad);
const long = { note: base.note, company: 'Shree Venkateshwara Lakshminarasimha Agricultural Implements, Precision Packaging Machinery and Allied Industrial Exports (India) Private Limited', filings: [{ id: 'V1', form: 'Incorporation', filed: '1987-05-04', financial_year: null, directors: ['Lakshminarasimhan Venkatasubramanian Iyer', 'Padmavathi Krishnamoorthy'], capital_inr: 200000 }] };
let r = 12, n = 2;
for (let y = 1987; y <= 2024; y++) {
  r *= 1 + 0.13 + 0.17 * Math.sin(y * 1.7); const fy = `${y}-${String((y + 1) % 100).padStart(2, '0')}`;
  long.filings.push({ id: `V${n++}`, form: 'Accounts', filed: `${y + 1}-10-28`, financial_year: fy, unit: 'lakhs', revenue: +r.toFixed(1), profit: +(r * (0.05 + 0.07 * Math.sin(y * 0.9))).toFixed(1) });
  long.filings.push({ id: `V${n++}`, form: 'Annual return', filed: `${y + 1}-11-27`, financial_year: fy, shareholders: 2 + Math.floor((y - 1987) / 6) });
}
put('very-long.json', long);
