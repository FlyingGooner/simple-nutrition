// View: Lägg till – shown in place of Idag (or of the dish editor when adding an ingredient: S.add.target === 'dish').
// Tabs Senaste, Varor, Rätter. Search results are redrawn into #add-results on input, so the search field keeps focus.
import { searchFoods, recent, findRef, postN, QUICK_ADD, OUTCOMES, SLIDE, MINCE_BEEF, slideVariant, mixOf } from '../store.js';
import { S, el, kcal, fmtNum, amountText, mealName, parseNum, imperial, OZ, FLOZ, CUP } from '../ui.js';
import { dishResults, dishPickCard } from './dishes.js';

// Steg B: units for a variant as [name, grams per unit], natural unit first.
// Liquids (d = g per ml) get dl and ml instead of g; solids always have g.
export function unitsOf(v) {
  const out = v.u ? [[v.u[0], v.u[1]]] : [];
  if (v.u2) out.push([v.u2[0], v.u2[1]]);   // second natural unit, e.g. Smör: smörgås + msk
  // Imperial (2026-11-15): cup och fl oz i stället för dl och ml, oz i stället för g. Gram sparas som förut.
  if (v.d) {
    if (imperial()) {   // dl som naturlig enhet ersätts av cup (först)
      const i = out.findIndex((x) => x[0] === 'dl');
      const cup = ['cup', Math.round(v.d * CUP * 10) / 10];
      if (i >= 0) out.splice(i, 1, cup); else out.push(cup);
      out.push(['fl oz', v.d * FLOZ]);
    }
    else {
      if (!out.some((x) => x[0] === 'dl')) out.push(['dl', Math.round(v.d * 1000) / 10]);
      out.push(['ml', v.d]);
    }
  } else out.push(imperial() ? ['oz', OZ] : ['g', 1]);
  return out;
}
export const isBulk = (unit) => unit === 'g' || unit === 'ml' || unit === 'oz' || unit === 'fl oz';   // sista enheten (vikt/volym)
export const bulkDefault = (unit) => (unit === 'g' || unit === 'ml' ? '100' : unit === 'oz' || unit === 'fl oz' ? '4' : '1');
// Vald variant: med reglage (pick.mix, färs och mejeri) räknas den fram, annars den valda varianten.
export const pickV = (pick) => (pick.mix ? slideVariant(pick.food, pick.mix) : pick.food.v[pick.vi]);
// Texterna vid reglagen (uppdateras också medan man drar, app.js).
export const mixText = (n) => `Per 100 g: ${kcal(n[0])} kcal · ${fmtNum(n[1], 1)} g protein · ${fmtNum(n[2], 1)} g kolh. · ${fmtNum(n[3], 1)} g fett`;
// Raden under snabbvalen: exemplen för det valda (t.ex. "T.ex. Bregott, bordsmargarin"), eller det exakta valet när inget snabbval passar.
export function mixEx(p) {
  if (!p.mix) return p.food.v[p.vi]?.ex ? `T.ex. ${p.food.v[p.vi].ex}` : '';
  const hit = p.food.v.find((v) => !v.mix && (mixOf(p.food.name, v) || {}).fat === p.mix.fat && sameMix(mixOf(p.food.name, v), p.mix));
  return hit ? (hit.ex ? `T.ex. ${hit.ex}` : '') : `Exakt: ${pickV(p).label}`;
}
export const sameMix = (a, b) => a.fat === b.fat && (a.beef ?? null) === (b.beef ?? null);
export const beefText = (m) => `Nöt ${m.beef} % · gris ${100 - m.beef} %`;
export const fatText = (m) => `Fetthalt ${String(m.fat).replace('.', ',')} %`;
// Grams for the current pick, or NaN.
export function pickGrams(pick) {
  const a = parseNum(pick.amount);
  if (!(a > 0)) return NaN;
  const x = unitsOf(pickV(pick)).find((u) => u[0] === pick.unit);
  return x ? a * x[1] : NaN;
}
// "2 st (90 g) · 150 kcal", "150 g · 200 kcal", or "Ange mängd".
export function pickSum(pick) {
  const v = pickV(pick), g = pickGrams(pick);
  if (!Number.isFinite(g)) return 'Ange mängd';
  const a = fmtNum(parseNum(pick.amount), 2);
  const w = imperial() ? `${fmtNum(g / OZ, 1)} oz` : `${fmtNum(g, 0)} g`;
  return `${a} ${pick.unit}${pick.unit === 'g' || pick.unit === 'oz' ? '' : ` (${w})`} · ${kcal(v.n[0] * g / 100)} kcal`;
}

function foodRow(f) {
  const hv = f.hit != null ? f.v[f.hit] : null, v = hv || f.v[0];   // Steg B: träffad variant blir rubrik och förval
  return el('li', {}, el('button', { class: 'food-row', 'data-act': 'pick', 'data-ref': v.ref, ...(hv ? { 'data-vi': f.hit } : {}) },
    el('span', { class: 'post-name' }, hv ? hv.label : f.name, hv ? el('small', { text: f.name }) : f.product ? el('small', { text: f.sub }) : f.v.length > 1 ? el('small', { text: `${f.v.length} varianter` }) : f.more ? el('small', { text: 'Livsmedelsverket' }) : f.own ? el('small', { text: 'Egen produkt' }) : null),
    el('span', { class: 'post-kcal', text: f.product && v.u ? `${kcal(v.n[0] * v.u[1] / 100)} kcal/${v.u[0]}` : `${kcal(v.n[0])} kcal/100 g` })));
}

export function resultsList() {
  const a = S.add;
  if (a.tab === 'dishes') return dishResults(a.q);
  if (a.tab === 'out') {   // Snabbval (v0.9, v0.14): Frukost | Hemmagjort | Utemat, sist Egen uppskattning
    const g = a.qg || 'home', seg = (id, label) => el('button', { class: 'seg' + (g === id ? ' on' : ''), 'data-act': 'quickg', 'data-val': id, 'aria-pressed': String(g === id), text: label });
    return [el('div', { class: 'segs segs3 qsegs', role: 'group', 'aria-label': 'Frukost, hemmagjort eller utemat' }, seg('bf', 'Frukost'), seg('home', 'Hemmagjort'), seg('out', 'Utemat')),
      el('ul', { class: 'posts' }, QUICK_ADD.filter((x) => x.g === g).map((x) => el('li', {}, el('button', { class: 'food-row', 'data-act': 'quick', 'data-id': x.id },
        el('span', { class: 'post-name' }, x.label, el('small', { text: x.ex + (x.id === 'out-light' ? ' · kan vara enligt plan' : '') })),
        el('span', { class: 'post-kcal', text: `≈ ${kcal(x.n[0])} kcal` })))),
        el('li', {}, el('button', { class: 'food-row', 'data-act': 'estopen', 'data-val': g },
          el('span', { class: 'post-name' }, 'Egen uppskattning', el('small', { text: 'Fyll i kcal, och gärna protein, kolhydrater och fett' })))))];
  }
  if (a.tab === 'recent') {
    const list = recent(S.state, 20, a.meal);
    if (!list.length) return [el('p', { class: 'muted small', text: 'Inget loggat ännu. Sök under Varor.' })];
    // Flera åt gången (2026-11-23): bocka i rutan till vänster, sedan Lägg till; tryck på raden = lägg till bara den.
    const sel = a.sel || [], chosen = list.filter((p) => sel.includes(p.id));
    return [el('ul', { class: 'posts' }, list.map((p) => { const on = sel.includes(p.id);
      return el('li', { class: 'pick-li' + (on ? ' on' : '') },
        el('button', { class: 'pick-box', 'data-act': 'relogsel', 'data-id': p.id, role: 'checkbox', 'aria-checked': String(on), 'aria-label': 'Markera ' + p.name, text: on ? '✓' : '' }),
        el('button', { class: 'food-row', 'data-act': 'relog', 'data-id': p.id },
          el('span', { class: 'post-name' }, p.name, el('small', { text: amountText(p) })),
          el('span', { class: 'post-kcal', text: kcal(postN(p)[0]) })), ); })),
      // 2026-12-07: bocka i en eller flera, lägg till och välj gärna ✅/🍰 samtidigt (inte i extra fusk).
      chosen.length ? el('div', { class: 'pick-bar' },
        el('div', { class: 'pick-bar-top' },
          el('span', { class: 'pick-bar-sum', text: `${chosen.length} ${chosen.length === 1 ? 'vald' : 'valda'} · ${kcal(chosen.reduce((x, p) => x + postN(p)[0], 0))} kcal` }),
          el('button', { class: 'btn btn-text', 'data-act': 'relogclear', text: 'Avmarkera' })),
        el('div', { class: 'pick-bar-btns' },
          el('button', { class: 'btn btn-text pick-plain', 'data-act': 'relogmany', text: 'Lägg till' }),
          String(a.meal).startsWith('extra-') ? null : [
            el('button', { class: 'btn btn-filled pick-oc', 'data-act': 'relogmany', 'data-val': 'followed' }, `${OUTCOMES.followed.icon} `, el('span', { text: OUTCOMES.followed.label })),
            el('button', { class: 'btn btn-filled pick-oc', 'data-act': 'relogmany', 'data-val': 'cheat' }, `${OUTCOMES.cheat.icon} `, el('span', { text: OUTCOMES.cheat.label }))])) : null];
  }
  if (!a.q.trim()) return [el('p', { class: 'muted small', text: 'Skriv t.ex. mjölk, kyckling eller havregryn.' })];
  const r = searchFoods(S.state, a.q, a.all);
  return [
    r.hits.length ? el('ul', { class: 'posts' }, r.hits.map(foodRow)) : el('p', { class: 'muted small', text: 'Ingen träff.' }),
    r.more ? el('button', { class: 'link', 'data-act': 'showall', text: `Visa fler (${r.more})` }) : null,
  ];
}

// Snabbval och reglage (2026-12-18): varornas varianter är snabbval (efter fetthalt; utanför skalan, t.ex. Mozzarella, sist).
// "Ange exakt fetthalt" fäller ut reglaget (fetthalt, för Blandfärs också andel nöt) – appen ska vara enkel, reglaget är för
// den som vill välja exakt. Ett snabbval ställer reglaget och lyser när reglaget står på det. Texterna, knapparna och
// exempelraden uppdateras medan man drar (app.js, input).
function mixSliders(p) {
  const f = p.food, sp = SLIDE[f.name], m = p.mix;
  const list = f.v.map((v, i) => ({ v, i, mx: v.mix ? null : mixOf(f.name, v) })).filter((x) => !x.v.mix);
  const on = list.filter((x) => x.mx).sort((a, b) => a.mx.fat - b.mx.fat), off = list.filter((x) => !x.mx);
  const chip = (x) => { const lit = x.mx ? !!m && sameMix(x.mx, m) : !m && p.vi === x.i;
    return el('button', { class: 'chip' + (lit ? ' on' : ''), 'data-act': 'variant', 'data-val': x.i, 'aria-pressed': String(lit), text: x.v.label,
      ...(x.mx ? { 'data-fat': x.mx.fat, 'data-beef': x.mx.beef ?? '' } : {}) }); };
  return [
    list.length > 1 ? el('div', { class: 'chips', role: 'group', 'aria-label': 'Snabbval' }, [...on, ...off].map(chip)) : null,
    el('p', { class: 'muted small mix-ex', id: 'mix-ex', text: mixEx(p) }),
    m ? el('button', { class: 'link small-link', 'data-act': 'mixopen', 'aria-expanded': String(!!p.exact),
      text: `${sp.beef === null ? 'Ange exakt blandning' : 'Ange exakt fetthalt'} ${p.exact ? '▴' : '▾'}` }) : null,
    m && p.exact ? el('div', { class: 'mix' },
      sp.beef === null ? el('label', { class: 'range' }, el('span', { id: 'mix-beef-t', text: beefText(m) }),
        el('input', { type: 'range', min: MINCE_BEEF[0], max: MINCE_BEEF[1], step: 5, value: m.beef, 'data-act': 'mixbeef', 'aria-label': 'Andel nöt' })) : null,
      el('label', { class: 'range' }, el('span', { id: 'mix-fat-t', text: fatText(m) }),
        el('input', { type: 'range', min: sp.fat[0], max: sp.fat[1], step: sp.fat[2], value: m.fat, 'data-act': 'mixfat', 'aria-label': 'Fetthalt' })),
      el('p', { class: 'muted small', id: 'mix-n', text: mixText(pickV(p).n) })) : null];
}

function pickCard() {
  const p = S.add.pick, f = p.food, v = pickV(p);
  const units = unitsOf(v).map((x) => x[0]);
  const forDish = S.add.target === 'dish';
  return el('section', { class: 'card pick' },
    el('h2', { text: f.name }),
    p.slide ? mixSliders(p) : f.v.length > 1 ? el('div', { class: 'chips', role: 'group', 'aria-label': 'Variant' }, f.v.map((x, i) =>
      el('button', { class: 'chip' + (i === p.vi ? ' on' : ''), 'data-act': 'variant', 'data-val': i, 'aria-pressed': i === p.vi ? 'true' : 'false', text: x.label }))) : null,
    el('div', { class: 'pick-row' },
      el('input', { type: 'text', inputmode: 'decimal', id: 'amount', value: p.amount, 'aria-label': 'Mängd', autocomplete: 'off' }),
      units.length > 1 ? el('div', { class: 'chips unit-chips', role: 'group', 'aria-label': 'Enhet' }, units.map((u) =>
        el('button', { class: 'chip' + (u === p.unit ? ' on' : ''), 'data-act': 'unit', 'data-val': u, 'aria-pressed': u === p.unit ? 'true' : 'false', text: u }))) : el('span', { text: units[0] })),
    el('p', { class: 'pick-sum', id: 'pick-sum', text: pickSum(p) }),
    v.u && p.unit === v.u[0] ? el('p', { class: 'muted small', text: `≈ ${v.u[1]} g per ${v.u[0]} (uppskattning)` }) : null,
    p.last ? el('p', { class: 'muted small', text: `Senast: ${p.last}` }) : null,
    el('div', { class: 'row-actions' },
      el('button', { class: 'link', 'data-act': 'unpick', text: 'Tillbaka' }),
      el('button', { class: 'weigh-save', 'data-act': 'addsave', text: forDish ? 'Lägg till i rätten' : `Lägg till i ${mealName(S.add.meal)}` })),
    forDish ? null : el('button', { class: 'link small-link', 'data-act': 'aliasopen', text: 'Spara eget sökord för den här varan' }),
    S.add.alias ? el('div', { class: 'pick-row' },
      el('input', { type: 'text', id: 'alias-word', maxlength: 40, placeholder: 'T.ex. fil', 'aria-label': 'Eget sökord', autocomplete: 'off' }),
      el('button', { class: 'weigh-save', 'data-act': 'aliassave', text: 'Spara sökord' })) : null,
    el('p', { class: 'import-error small', id: 'add-error', role: 'alert' }));
}

// v0.14: Egen uppskattning – namn (valfritt), kcal (krävs), makron (valfria). Ett lager: bakåt stänger det.
export const EST_GROUP = { bf: 'Frukost', home: 'Hemmagjort', out: 'Utemat' };
function estCard() {
  const num = (id, label, ph) => el('label', { class: 'est-field' }, label,
    el('input', { type: 'text', inputmode: 'decimal', id, placeholder: ph, autocomplete: 'off' }));
  return el('section', { class: 'card pick' },
    el('h2', { text: `${EST_GROUP[S.add.est.g]} – egen uppskattning` }),
    el('p', { class: 'muted small est-tip', text: 'Tips: fotografera tallriken och be AI:n i telefonen (t.ex. Gemini eller Apple Intelligence) uppskatta kcal, protein, kolhydrater och fett. Det blir aldrig exakt från en bild, men ofta nära nog – och närmare än en schablon, eftersom det gäller just din tallrik.' }),
    el('input', { type: 'text', id: 'est-name', class: 'search', maxlength: 60, placeholder: `Namn (valfritt), t.ex. Lax med ris`, 'aria-label': 'Namn', autocomplete: 'off' }),
    el('div', { class: 'est-grid' }, num('est-kcal', 'kcal', 't.ex. 650'), num('est-p', 'Protein (g)', '0'), num('est-k', 'Kolh. (g)', '0'), num('est-f', 'Fett (g)', '0')),
    el('div', { class: 'row-actions' },
      el('button', { class: 'link', 'data-act': 'unpick', text: 'Tillbaka' }),
      el('button', { class: 'weigh-save', 'data-act': 'estsave', text: `Lägg till i ${mealName(S.add.meal)}` })),
    el('p', { class: 'import-error small', id: 'add-error', role: 'alert' }));
}

export function viewAdd() {
  const a = S.add, forDish = a.target === 'dish';
  const tabBtn = (id, label) => el('button', { class: 'seg' + (a.tab === id ? ' on' : ''), 'data-act': 'addtab', 'data-val': id, 'aria-pressed': a.tab === id ? 'true' : 'false', text: label });
  const searchable = a.tab === 'foods' || a.tab === 'dishes';
  return [
    el('div', { class: 'add-top' },
      el('button', { class: 'icon', 'data-act': 'addclose', 'aria-label': 'Stäng', text: '✕' }),
      el('h1', { class: 'add-title', text: forDish ? 'Lägg till ingrediens' : `Lägg till i ${mealName(a.meal)}` })),
    a.pick ? pickCard() : a.dpick ? dishPickCard() : a.est ? estCard() : [
      forDish ? null : el('div', { class: 'segs segs4', role: 'group', 'aria-label': 'Välj lista' }, tabBtn('recent', 'Senaste'), tabBtn('foods', 'Varor'), tabBtn('dishes', 'Rätter'), tabBtn('out', 'Snabbval')),
      searchable ? el('input', { type: 'search', id: 'add-q', class: 'search', value: a.q, placeholder: a.tab === 'dishes' ? 'Sök bland dina rätter' : 'Sök livsmedel', 'aria-label': 'Sök', autocomplete: 'off', 'data-act': 'search' }) : null,
      el('div', { id: 'add-results', class: 'card results' }, resultsList()),
    ],
  ];
}
export { findRef };
