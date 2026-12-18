// Node tests (node:test) for the sliders (2026-12-17): the anchor values in SLIDE must equal Livsmedelsverket's data.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SLIDE, curveN, minceN } from '../../store.js';

const LV = new Map(JSON.parse(readFileSync(new URL('../../data/indata/livsmedelsverket.json', import.meta.url), 'utf8')).livsmedel.map((x) => [x.id, x]));

test('reglage: mätpunkterna är Livsmedelsverkets egna värden, fetthalten på förpackningen ur postens namn, stigande', () => {
  for (const [name, sp] of Object.entries(SLIDE)) {
    if (!sp.pts) continue;
    sp.pts.forEach(([id, label, k, p, c, fat], i) => {
      const x = LV.get(id);
      assert.ok(x, `${name}: ${id} finns`);
      assert.deepEqual([k, p, c, fat], [x.kcal, x.prot, x.kolh, x.fett], `${name}: ${x.namn}`);
      const m = /fett (?:< |ca )?(\d+(?:,\d+)?)%/.exec(x.namn);
      assert.ok(m && Number(m[1].replace(',', '.')) === label, `${name}: ${label} % står i namnet "${x.namn}"`);
      if (i) assert.ok(label > sp.pts[i - 1][1], `${name}: stigande fetthalt`);
    });
    assert.ok(sp.fat[0] < sp.fat[1] && sp.fat[2] > 0, `${name}: skala`);
  }
});
test('reglage: curveN ger exakta värden på mätpunkterna, linjärt mellan, fettjustering utanför', () => {
  const pts = SLIDE['Grädde'].pts;
  assert.deepEqual(curveN(pts, 15), [162, 3, 4.2, 15]);
  assert.deepEqual(curveN(pts, 21), [213, 2.8, 3.9, 21]);
  assert.deepEqual(curveN(pts, 5), [74, 3.1, 4.4, 5]);
  assert.deepEqual(curveN(SLIDE['Yoghurt'].pts, 3), [56, 3.4, 4.5, 2.7], 'förpackningens 3 % = uppmätt 2,7 g fett');
  assert.deepEqual(curveN(SLIDE['Smör'].pts, 70), [617, 0, 0.2, 69.8], 'mellan 60 % och 75 %');
  assert.deepEqual(curveN(SLIDE['Keso'].pts, 1.5), [78, 13.4, 1.9, 1.8]);
});
test('reglage: färsmodellen följer Livsmedelsverkets rå färser (±2 kcal, ±0,1 g protein)', () => {
  for (const [id, beef] of [[951, 100], [963, 100], [980, 0], [992, 0], [4583, 0], [2492, 70], [2499, 50]]) {
    const x = LV.get(id), n = minceN(beef, x.fett);
    assert.ok(Math.abs(n[0] - x.kcal) <= 2 && Math.abs(n[1] - x.prot) <= 0.1, `${x.namn}: ${n}`);
  }
});
