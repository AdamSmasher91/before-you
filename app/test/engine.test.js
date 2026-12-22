// Local check of the engine with the sample pages: node test/engine.test.js
import assert from 'node:assert/strict';
import { blocksOf } from '../src/engine/blocks.js';
import { buildSummary } from '../src/engine/diff.js';
import { computeHints, publicHint } from '../src/engine/hints.js';
import { applyHint } from '../src/engine/apply.js';
import { MASTER_BODY, COPIES, versionsFor, copyTitle } from '../src/sample-data.js';

const summaries = COPIES.map((c, k) => {
  const versions = versionsFor(c);
  return buildSummary({ pageId: String(100 + k), title: copyTitle(c.customer), version: versions.length, versions });
});

// A fresh copy of the master sees five hints.
let page = MASTER_BODY;
let hints = computeHints(blocksOf(page), summaries);
console.log(hints.map((h) => `${h.kind} ${h.n}/${h.count}: ${h.text.slice(0, 60)}${h.to ? ` -> ${h.to}` : ''} | ${h.reasons.map((r) => r.text).join(' / ')}`).join('\n'));
const kinds = hints.map((h) => h.kind).sort();
assert.deepEqual(kinds, ['add', 'change', 'change', 'fill', 'remove']);
const esc = hints.find((h) => h.kind === 'remove');
assert.equal(esc.n, 5);
assert.equal(esc.count, 6);
assert.ok(esc.reasons.length >= 1);
const sla = hints.find((h) => h.kind === 'change' && h.text.includes('48'));
assert.equal(sla.n, 4);
assert.match(sla.to, /24 hours/);
const add = hints.find((h) => h.kind === 'add');
assert.equal(add.n, 4);
assert.match(add.text, /Data and security/);
assert.ok(!hints.some((h) => /12-week/.test(h.text)), 'pilot length should not be a hint (only 2 of 6)');

// Apply everything that can be applied; the hints go away one by one.
for (const h of hints.filter((x) => x.kind !== 'fill')) page = applyHint(page, h);
assert.ok(!page.includes('escrow'));
assert.ok(page.includes('24 hours'));
assert.ok(page.includes('2026 partner rate card'));
assert.ok(page.includes('<h2>Data and security</h2>'));
assert.ok(page.indexOf('Data and security') > page.indexOf('Quarterly business review'));
assert.ok(page.indexOf('Data and security') < page.indexOf('Commercial terms'));
hints = computeHints(blocksOf(page), summaries);
assert.deepEqual(hints.map((h) => h.kind), ['fill']);

// The master sees the same changes when all copies are compared to it.
const master = computeHints(blocksOf(MASTER_BODY), summaries);
assert.equal(master.length, 5);
assert.ok(!('html' in publicHint(add)));
console.log('\nOK: engine test passed. Page after applying:\n', page);
