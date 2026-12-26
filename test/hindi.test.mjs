import test from 'node:test'; import assert from 'node:assert/strict'; import { runs, wrap, letters } from '../site/js/hindi.js';
test('Hindi and English are told apart, with nothing lost', () => {
  const s = 'राजेश कुमार joins as director, 5% हिस्सा'; assert.deepEqual(runs(s), ['राजेश कुमार', ' joins as director, 5% ', 'हिस्सा']); assert.equal(runs(s).join(''), s);
});
test('long Hindi breaks between letters, never inside one', () => {
  const s = 'तरंगिणी पैकेजिंग', wide = (x) => letters(x).length, out = wrap(s, 3, wide);
  assert.ok(out.every((l) => wide(l) <= 3)); assert.equal(out.join(''), s.replace(' ', '')); assert.ok(out.every((l) => !/^\p{M}/u.test(l)));
});
