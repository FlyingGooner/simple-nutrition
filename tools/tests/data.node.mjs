// Node tests (node:test) for the food data (2026-12-17, replaced tools/data.ps1 and the PowerShell data tests).
// Builds data/foods.js in memory from data/indata/ and runs every data test in tools/data.mjs. No network.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { build, runAll } from '../data.mjs';

const b = build();
test('data/foods.js är byggd ur data/indata/ (inte handändrad) – annars: node tools/data.mjs', () => {
  assert.equal(readFileSync(new URL('../../data/foods.js', import.meta.url), 'utf8'), b.foodsJs);
});
for (const [label, r] of runAll(b)) {
  test(`data: ${label}`, () => {
    assert.equal(r.fel, 0, [r.sum, ...r.out.filter((l) => /AVVIKER|SAKNAS|^MÅTT/.test(l))].join('\n'));
  });
}
