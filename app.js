// Simple nutrition – no external calls, localStorage only. See CLAUDE.md. Views in views/*.js, shared state in ui.js.
import { load, save, validate, validDate, currentWeight, weightPlan, addDays, weekStart, setGoal, findRef, cleanText, uid, dishTotal } from './store.js';
import { numFmt, today, S, setOpen, kcal, dateTitle, parseNum, wType, isCardio, parseDur, fmtNum, amountText, layoutOf, LAYOUT_VIEWS } from './ui.js';
import { lastPost, pastOutcome, QUICK_ADD, setLevel, dropLevels, quickGroup, EST_MAX, SLIDE, mixOf, slideFoodOf } from './store.js';
import { mealName, wIn, wOut, wUnit, shortDate, dIn, dUnit, setUnits, setTrack } from './ui.js';
import { topLayer, layerDepth, closeTop, dishDirty, defaultQuickG, syncDialogs } from './nav.js';
import { viewToday, dayPosts, dayText, openWeightDialog } from './views/today.js';
import { resultsList, pickGrams, pickSum, unitsOf, isBulk, bulkDefault, EST_GROUP, pickV, mixText, beefText, fatText, mixEx, sameMix } from './views/add.js';
import { viewWeek } from './views/week.js';
import { viewTrend } from './views/trend.js';
import { viewHistory } from './views/history.js';
import { viewSettings, wstartOptions } from './views/settings.js';
import { PLAN_MAX } from './habit-store.js';
import { newDraft, draftFrom, dishQ, dishUnit, dishShopText, dishSum } from './views/dishes.js';
import { initData, saveBackup, maybeAskBackup, readBackup, openImport, rememberPassword, copyPassword, ownPassword, exportCsv } from './views/data.js';

document.getElementById('version').textContent = 'v' + self.APP_VERSION;

let view = 'today';
const app = document.getElementById('app');
const tabbar = document.querySelector('.tabbar');
const buzz = () => navigator.vibrate?.(10);
const LONG_PRESS_MS = 450;   // Idag: hold a post this long to start markeringsläge
const errText = (id, t) => { const e = document.getElementById(id); if (e) e.textContent = t; };

const cleanPlan = (v) => v.replace(/[\u0000-\u0009\u000B-\u001F\u007F-\u009F‎‏‪-‮⁦-⁩]/g, '').trim().slice(0, PLAN_MAX);
function persist() {
  if (!save(S.state)) status('Kunde inte spara – lagringen är full eller blockerad.', true);
  else if (saveFailed) updateOnline();
}

/* ---------- Status line (#status) – fixed texts only ---------- */
let saveFailed = false;
function status(text, isError = false) {
  const s = document.getElementById('status');
  s.textContent = text;
  s.classList.toggle('error', isError);
  saveFailed = isError;
}
function updateOnline() { status(navigator.onLine ? '' : 'Offline – allt fungerar ändå, data finns på enheten.'); }
addEventListener('online', updateOnline);
addEventListener('offline', updateOnline);
updateOnline();

/* ---------- Snackbar (undo, update) ---------- */
let snackTimer = null;
// Takt utan datum (snabbval eller Inställningar utan målvikt); behåller målvikten om en finns. Högst 1 % av vikten per vecka.
function quickGoal(r, keepTarget = true) {
  if (!(r >= 0.05 && r <= 4)) { snackbar('Fyll i datum eller takt per vecka', null, null, 3000); return; }
  const cur = currentWeight(S.state);
  if (cur != null && r > cur * 0.01 + 1e-9) { snackbar(`För snabbt – högst ${fmtNum(Math.round(wOut(cur * 0.01) * 10) / 10)} ${wUnit()} per vecka (1 %)`, null, null, 4000); return; }
  const g = S.state.wgoal, rate = Math.round(r * 100) / 100;
  S.state.wgoal = keepTarget && g?.target != null && (cur == null || g.target < cur) ? { target: g.target, rate } : { rate };
  persist(); render(); snackbar('Viktmålet sparat', null, null, 2500);
}

function snackbar(text, actionText, action, ms = 5000) {
  const bar = document.getElementById('snackbar'), btn = document.getElementById('snack-action');
  document.getElementById('snack-text').textContent = text;
  btn.hidden = !actionText;
  btn.textContent = actionText || '';
  btn.onclick = () => { bar.hidden = true; if (action) action(); };
  bar.hidden = false;
  clearTimeout(snackTimer);
  if (ms) snackTimer = setTimeout(() => { bar.hidden = true; }, ms);
}
function withUndo(label, change) {
  const before = JSON.stringify(S.state);
  change();
  persist();
  render();
  snackbar(label, 'Ångra', () => { S.state = validate(JSON.parse(before)); persist(); render(); });
}

/* ---------- Router (mobile only, see ../STIL.md) ---------- */
const VIEWS = { today: viewToday, week: () => viewWeek(), trend: viewTrend, history: viewHistory, settings: viewSettings };
// Ett viktmål med datum får aldrig kräva mer än 1 % per vecka (2026-11-21): halkar man efter flyttas datumet till det tidigaste möjliga.
function keepGoalPossible() {
  const g = S.state.wgoal;
  if (!g?.date) return;
  const p = weightPlan(g, currentWeight(S.state), today());
  if (!p?.tooFast) return;
  g.date = p.earliest; persist();
  setTimeout(() => snackbar(`Viktmålet flyttat till ${shortDate(p.earliest)} – högst 1 % per vecka`, null, null, 5000), 0);
}
function render() {
  keepGoalPossible();
  app.dataset.view = view;
  const nodes = [VIEWS[view]()];   // städning 2026-11-21: inget rubrikkort i Trend – fliken säger redan var man är
  app.replaceChildren(...nodes.flat(Infinity).filter(Boolean));
  for (const t of tabbar.querySelectorAll('[data-view]')) {
    const on = t.dataset.view === view;
    t.classList.toggle('on', on);
    if (on) t.setAttribute('aria-current', 'page'); else t.removeAttribute('aria-current');
  }
  syncHistory();
}
/* ---------- Bakåt (v0.14.0): flikar och lager i historiken, popstate stänger det översta ---------- */
// histDepth = open layers that have a history step. A layer that opens gets pushState; one closed by a button
// (or by logging) goes back with history.go(), so no step points at a closed layer. While our own history.go()
// runs (ownNav) nothing is pushed: tab changes wait in pendingView and new layers are pushed when popstate comes.
let histDepth = 0, navTimer = 0, discardDish = false, pendingView = null, ownNav = false;
function syncHistory() {
  if (ownNav) return;
  const d = layerDepth(S);
  if (d > histDepth) { for (let i = histDepth + 1; i <= d; i++) history.pushState({ sn: 1, layer: topLayer(S), depth: i }, '', location.hash); histDepth = d; }
  else if (d < histDepth) {
    const k = histDepth - d; histDepth = d; ownNav = true;
    S.navPending = true; clearTimeout(navTimer);   // double-tap guard: real taps ignored until popstate, at most 400 ms
    navTimer = setTimeout(() => { S.navPending = false; }, 400);
    history.go(-k);
  }
}
function go(v, push = true) {
  if (!Object.hasOwn(VIEWS, v)) v = 'today';
  S.showPwd = false;   // the backup password never stays shown after a tab change
  if (push && ownNav) { pendingView = v; return; }
  // Layers closed by a tab change keep their steps; back skips them (popstate: step deeper than open layers → back again).
  if (push) histDepth = Math.min(histDepth, layerDepth(S));
  // Leaving Inställningar folds its sections again (meal-/food- keys belong to Idag).
  if (view === 'settings' && v !== 'settings') for (const k of [...setOpen]) if (!k.startsWith('meal-') && !k.startsWith('food-')) setOpen.delete(k);
  view = v;
  if (location.hash !== '#' + v) {
    if (push) history.pushState({ sn: 1, depth: histDepth }, '', '#' + v); else history.replaceState({ sn: 1, depth: histDepth }, '', '#' + v);
  }
  render();
  scrollTo(0, 0);
}
// Dialogrutor som lager (2026-11-27, som budget-buddy): varje öppen <dialog> med id är ett Bakåt-steg. Släng-rutan
// (discard-dialog) hör till rätt-editorns steg och räknas inte.
const layerDialogs = () => [...document.querySelectorAll('dialog[id]:not([data-nolayer])')];
new MutationObserver(() => {
  const before = S.dlg?.length || 0;
  if (syncDialogs(S, layerDialogs().filter((d) => d.open).map((d) => d.id)) !== before) syncHistory();
}).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['open'] });
addEventListener('popstate', (e) => {
  S.navPending = false; clearTimeout(navTimer);
  const target = e.state?.depth ?? 0;
  if (ownNav) {   // our own history.go() arrived: catch up on what happened meanwhile
    ownNav = false; histDepth = target;
    if (pendingView) { const v = pendingView; pendingView = null; go(v); } else syncHistory();
    return;
  }
  if (layerDepth(S) > target) {
    if (topLayer(S) === 'dish' && !discardDish && dishDirty(S.dish, S.dishOrig)) {
      history.pushState({ sn: 1, layer: 'dish', depth: histDepth }, '', location.hash);
      document.getElementById('discard-dialog').showModal();
      return;
    }
    discardDish = false;
    const wasPick = topLayer(S) === 'pick', y = S.add?.scroll || 0;
    while (layerDepth(S) > target && closeTop(S));
    histDepth = layerDepth(S);
    for (const d of layerDialogs()) if (!(S.dlg || []).includes(d.id)) d.close();   // rutor som Bakåt stängde (S.dlg saknas om ingen ruta öppnats än)
    render();
    scrollTo(0, wasPick && S.add ? y : 0);
    return;
  }
  histDepth = target;
  const v = location.hash.slice(1);
  if (Object.hasOwn(VIEWS, v) && v !== view) {
    if (S.add?.target === 'dish') S.add = null;
    S.sel = null; S.selCopy = false;
    if (v !== 'settings') S.dish = null;
    go(v, false);
  } else syncHistory();   // a stale layer step: go back past it
});
// "Släng" on the button itself (not the close event): two quick closes must never go back twice.
document.getElementById('dd-ok').addEventListener('click', () => { discardDish = true; history.back(); });
// v0.6.4: vid dagbyte glöms utfällda måltider och 🍽 Mat – ifyllda måltider visas alltid hopfällda när man kommer till en dag.
const resetDay = () => {
  S.open = null; S.add = null; S.sel = null; S.selCopy = false;
  for (const k of [...setOpen]) if (k.startsWith('meal-') || k.startsWith('food-')) setOpen.delete(k);
};
tabbar.addEventListener('click', (ev) => {
  const t = ev.target.closest('[data-view]');
  if (!t) return;
  ev.preventDefault();
  if (t.dataset.view === 'today') { S.current = today(); resetDay(); }
  if (t.dataset.view === 'week') S.week = weekStart(today());
  if (t.dataset.view === 'history') S.month = today().slice(0, 7);
  if (S.add?.target === 'dish') S.add = null;
  S.sel = null; S.selCopy = false;
  if (t.dataset.view !== 'settings') S.dish = null;
  go(t.dataset.view);
});

/* ---------- Editable lists in Inställningar ---------- */
const LIST_MAX = { meals: 10, reasons: 60, workoutTypes: 60 };
const listOf = (kind) => (kind === 'meals' ? S.state.meals : kind === 'reasons' || kind === 'workoutTypes' ? S.state.settings[kind] : null);
app.addEventListener('input', (ev) => {
  if (ev.target.dataset.act === 'threshold') { const o = document.getElementById('thr'); if (o) o.textContent = ev.target.value + ' %'; }
});

/* ---------- Posts ---------- */
const dayList = () => (S.state.log[S.current] ??= []);
function cleanupDay() { if (!dayPosts().length) delete S.state.log[S.current]; }
function addPost(p) {
  const l = dayList();
  if (l.length >= 100) { snackbar('Max 100 poster per dag', null, null, 3000); return false; }
  l.push(p); return true;
}
function logged(name) {
  const meal = S.add?.meal;
  if (String(meal).startsWith('extra-')) S.xopen = null;
  const e = S.state.habits[S.current]?.[meal];   // 2026-12-07: ifylld måltid fälls ihop när maten lagts till
  if (e && (e.outcome !== 'cheat' || e.reason)) { setOpen.delete(`meal-${S.current}-${meal}`); setOpen.delete(`food-${S.current}-${meal}`); }
  S.add = null; buzz(); persist(); render();
  snackbar(`${name} lades till`, null, null, 2500);
}
function openAdd(target, meal) {
  // 2026-12-11: öppnas alltid på Senaste (inte senast valda flik). Bakåt inne i vyn öppnar den inte på nytt, så där är fliken kvar.
  const tab = target === 'dish' ? 'foods' : Object.keys(S.state.log).length ? 'recent' : 'foods';
  S.add = { target, meal, tab, q: '', all: false, pick: null, dpick: null, est: null, alias: false, scroll: 0, qg: defaultQuickG(mealName(meal), S.quickG) };
  render(); scrollTo(0, 0);
  document.getElementById('add-q')?.focus();
}
// F1: tal som går att skriva tillbaka i mängdfältet (komma, ingen tusenavgränsare).
const amt = (x) => numFmt(x, { maximumFractionDigits: 2, useGrouping: false });
function openPick(food, hit = null) {   // hit: variant index the search word matched (Steg B, rubrik efter träff)
  const v0 = hit ?? 0, u0 = unitsOf(food.v[v0])[0][0];
  S.add.pick = { food, vi: v0, unit: u0, amount: bulkDefault(u0), last: null };
  // F1: förifyll med senast loggade mängd för samma vara (någon av dess varianter).
  // Reglage (2026-12-17, färs och mejeri): senast loggade läge (b:mix-…, b:fat-… eller variant) eller vald variant ger startläget.
  const slide = SLIDE[food.name] && !food.product && !food.own && !food.more;
  const refs = food.v.map((v) => v.ref), lp = lastPost(S.state, (r) => (hit == null ? refs.includes(r) || (slide && slideFoodOf(r) === food.name) : r === refs[hit]));
  if (slide) Object.assign(S.add.pick, { slide: true, mix: mixOf(food.name, food.v[v0]) });
  if (lp && lp.g > 0) {
    const vi = Math.max(0, refs.indexOf(lp.ref)), us = unitsOf(food.v[vi]), byUnit = lp.u && us.find((x) => x[0] === lp.u[0]);
    if (slide) { S.add.pick.mix = mixOf(food.name, refs.includes(lp.ref) ? food.v[vi] : findRef(S.state, lp.ref).v[0]); if (!S.add.pick.mix) S.add.pick.vi = vi; }
    // Senast loggat ett exakt val som inget snabbval har → reglaget utfällt direkt.
    const m = S.add.pick.mix; if (m && !food.v.some((v) => !v.mix && mixOf(food.name, v) && sameMix(mixOf(food.name, v), m))) S.add.pick.exact = true;
    const bulk = us[us.length - 1];   // g, or ml for liquids
    Object.assign(S.add.pick, { vi, unit: byUnit ? byUnit[0] : bulk[0], amount: amt(byUnit ? lp.u[1] : bulk[1] === 1 ? Math.round(lp.g) : Math.round(lp.g / bulk[1] * 10) / 10), last: amountText(lp) });
  }
}
// F1: rätt förifylls med senaste sättet den loggades på (portioner, andel eller gram).
function openDishPick(d) {
  S.add.dpick = { dish: d, mode: 'port', amount: '1', last: null };
  const lp = lastPost(S.state, (r) => r === 'r:' + d.id);
  if (!lp) return;
  const mode = { 'port.': 'port', 'av satsen': 'andel', g: 'g' }[lp.u?.[0]] || null;
  const ok = mode === 'port' || (mode === 'andel' && d.portions > 1) || (mode === 'g' && d.cooked);
  if (!ok) return;
  const a = lp.u[1], inv = mode === 'andel' ? Math.round(1 / a) : 0;
  Object.assign(S.add.dpick, { mode, amount: mode === 'andel' && inv > 1 && Math.abs(1 / inv - a) < 0.001 ? '1/' + inv : amt(a), last: amountText(lp) });
}
function pickSumText() {
  const a = S.add;
  if (a.dpick) return dishSum(a.dpick);
  return pickSum(a.pick);
}

/* ---------- Dishes ---------- */
function saveDish() {
  const d = S.dish, name = cleanText(d.name);
  const portions = d.batch ? Math.round(parseNum(d.portions)) : 1, cooked = d.cooked.trim() ? Math.round(parseNum(d.cooked)) : null;
  const err = !name ? 'Ge rätten ett namn.' : !d.items.length ? 'Lägg till minst en ingrediens.'
    : !(portions >= 1 && portions <= 50) ? 'Ange 2–50 portioner.' : cooked != null && !(cooked >= 1 && cooked <= 20000) ? 'Färdig vikt: 1–20 000 g, eller tomt.' : '';
  if (err) { errText('d-error', err); return; }
  const dish = { id: d.id || uid(), name, portions, items: d.items };
  if (cooked) dish.cooked = cooked;
  const i = S.state.dishes.findIndex((x) => x.id === dish.id);
  if (i >= 0) S.state.dishes[i] = dish; else S.state.dishes.push(dish);
  S.dish = null; persist(); render();
  snackbar(`${name} sparad`, null, null, 2500);
}

app.addEventListener('click', (ev) => {
  const t = ev.target.closest('[data-act]');
  if (!t || (S.navPending && ev.isTrusted)) return;   // double-tap guard for real taps only
  const { act, id, val } = t.dataset;
  if (['pick', 'dpick', 'estopen'].includes(act) && S.add) S.add.scroll = scrollY;   // v0.14: back restores the list position
  switch (act) {
    case 'prev': S.current = addDays(S.current, -1); resetDay(); break;
    case 'next': if (S.current < today()) S.current = addDays(S.current, 1); resetDay(); break;
    case 'today': S.current = today(); resetDay(); break;
    case 'popen': S.open = S.open === id ? null : id; break;
    case 'dshop': {   // 2026-12-08: rättens ingredienser som inköpslista (dela eller kopiera)
      if (!S.dish?.items?.length) return;
      const text = dishShopText(S.dish), copy = () => (navigator.clipboard ? navigator.clipboard.writeText(text).then(() => snackbar('Kopierad – klistra in under Importera text i Shopping buddy', null, null, 3500), () => snackbar('Kunde inte kopiera', null, null, 3000)) : snackbar('Kunde inte kopiera', null, null, 3000));
      if (navigator.share) navigator.share({ text }).catch((e) => { if (e?.name !== 'AbortError') copy(); }); else copy();
      return;
    }
    case 'dayai': {   // 2026-11-18: dela (telefonens delameny, t.ex. till Gemini) eller kopiera dagen som text
      const text = dayText(), copy = () => (navigator.clipboard ? navigator.clipboard.writeText(text).then(() => snackbar('Dagen är kopierad – klistra in den i Gemini', null, null, 3500), () => snackbar('Kunde inte kopiera', null, null, 3000)) : snackbar('Kunde inte kopiera', null, null, 3000));
      if (navigator.share) navigator.share({ text }).catch((e) => { if (e?.name !== 'AbortError') copy(); }); else copy();
      return;
    }
    case 'psel': {   // markeringsläge: tap toggles; the last one unmarked ends the mode
      const i = S.sel.indexOf(id);
      if (i < 0) S.sel.push(id); else S.sel.splice(i, 1);
      if (!S.sel.length) { S.sel = null; S.selCopy = false; }
      break;
    }
    case 'selclose': S.sel = null; S.selCopy = false; break;
    case 'selcopy': S.selCopy = !S.selCopy; break;
    case 'seldel': {
      const ids = S.sel, n = ids.length, one = dayPosts().find((p) => p.id === ids[0]);
      S.sel = null; S.selCopy = false;
      withUndo(n === 1 ? `${one?.name ?? 'Posten'} togs bort` : `${n} poster togs bort`, () => { S.state.log[S.current] = dayPosts().filter((p) => !ids.includes(p.id)); cleanupDay(); });
      return;
    }
    case 'selcopyok': {   // copies keep meal, amount and values; new ids. Max 100 posts per day.
      const to = document.getElementById('sel-date')?.value;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(to || '') || to > today()) { snackbar('Välj en dag, senast idag', null, null, 3000); return; }
      const src = dayPosts().filter((p) => S.sel.includes(p.id)), dst = S.state.log[to] || [];
      const toMeal = document.getElementById('sel-meal')?.value || '';
      if (toMeal && !S.state.meals.some((m) => m.id === toMeal)) return;
      if (dst.length + src.length > 100) { snackbar('Max 100 poster per dag', null, null, 3000); return; }
      S.sel = null; S.selCopy = false;
      withUndo(`${src.length === 1 ? src[0].name : src.length + ' poster'} kopierad${src.length === 1 ? '' : 'e'} till ${to === today() ? 'idag' : to === addDays(today(), -1) ? 'igår' : dateTitle(to).toLowerCase()}${toMeal ? ', ' + mealName(toMeal).toLowerCase() : ''}`, () => {
        S.state.log[to] = [...dst, ...src.map((p) => ({ ...p, ...(toMeal ? { m: toMeal } : {}), id: uid() + Math.random().toString(36).slice(2, 5), n: [...p.n], ...(p.u ? { u: [...p.u] } : {}) }))];
      });
      buzz();
      return;
    }
    case 'psave': {
      const p = dayPosts().find((x) => x.id === id);
      if (!p) return;
      const v = parseNum(document.getElementById('p-amount')?.value);
      if (p.q != null) {
        const base = p.u ? p.u[1] : p.q, q = p.q * v / base;
        if (!(v > 0 && q > 0 && q <= 50)) { errText('p-error', 'Ange en mängd större än 0.'); return; }
        p.n = p.n.map((x) => Math.round(x * q / p.q * 1000) / 1000); p.q = Math.round(q * 10000) / 10000;
        if (p.u) p.u = [p.u[0], Math.round(v * 100) / 100];
      } else {
        const g = p.u ? v * p.g / p.u[1] : v;   // measured posts (2 dl) keep their unit
        if (!(v > 0 && g > 0 && g <= 10000)) { errText('p-error', p.u ? 'Ange en mängd större än 0.' : 'Ange gram, t.ex. 150.'); return; }
        p.g = Math.round(g * 10) / 10;
        if (p.u) p.u = [p.u[0], Math.round(v * 100) / 100];
      }
      const m = document.getElementById('p-meal')?.value;
      if (S.state.meals.some((x) => x.id === m)) p.m = m;
      S.open = null; buzz(); persist(); break;
    }
    case 'pdel': {
      const p = dayPosts().find((x) => x.id === id);
      if (!p) return;
      withUndo(`${p.name} togs bort`, () => { S.state.log[S.current] = dayPosts().filter((x) => x.id !== id); cleanupDay(); S.open = null; });
      return;
    }
    case 'clearday':
      withUndo(`${dateTitle(S.current).replace(/^Igår · /, '')} rensad`, () => {
        for (const k of ['log', 'weights', 'habits', 'workouts']) delete S.state[k][S.current];
        S.open = null; S.wdraft = null;
      });
      return;
    // Vanor (som i follow-diet-tracker): tryck på valt utfall igen för att ta bort det.
    case 'outcome': {
      const day = (S.state.habits[S.current] ??= {}), prev = day[id];
      if (prev?.outcome === val && !id.startsWith('extra-')) { delete day[id]; if (!Object.keys(day).length) delete S.state.habits[S.current]; }
      else {
        const name = S.state.meals.find((m) => m.id === id)?.name ?? prev?.name;
        day[id] = { ...prev, outcome: val, ...(name ? { name } : {}) };
        if (val !== 'cheat') delete day[id].reason;
      }
      const e = S.state.habits[S.current]?.[id];
      dropLevels(S.state, S.current, id, e?.outcome === 'cheat' ? quickGroup(e.reason, id.startsWith('extra-')) : null);
      S.folded = e && (e.outcome !== 'cheat' || e.reason) ? id : null;   // kortet fälls ihop: raden tonar in (views/today.js)
      buzz(); persist(); break;
    }
    case 'reason': {
      const e = S.state.habits[S.current]?.[id];
      if (!e) return;
      if (e.reason === val) delete e.reason; else e.reason = val;
      dropLevels(S.state, S.current, id, quickGroup(e.reason, id.startsWith('extra-')));
      S.folded = e.reason ? id : null; buzz(); persist(); break;
    }
    case 'level': {   // v0.9: kcal-nivå för fusk
      if (!S.state.habits[S.current]?.[id]) return;
      const added = setLevel(S.state, S.current, id, val, uid());
      if (id.startsWith('extra-')) S.xopen = added ? null : id;
      buzz(); persist(); break;
    }
    case 'remove': {
      const day = S.state.habits[S.current];
      if (!day?.[id]) return;
      withUndo('Extra fusk togs bort', () => { delete day[id]; if (!Object.keys(day).length) delete S.state.habits[S.current]; dropLevels(S.state, S.current, id, null); S.state.log[S.current] = dayPosts().filter((p) => p.m !== id); cleanupDay(); });
      return;
    }
    case 'extra': {
      const day = (S.state.habits[S.current] ??= {});
      if (Object.keys(day).length >= 20) { snackbar('Max 20 per dag', null, null, 3000); return; }
      const key = 'extra-' + Date.now();
      day[key] = { outcome: 'cheat', reason: 'snacks' };
      S.xopen = key;
      buzz(); persist(); break;
    }
    case 'xopen': S.xopen = S.xopen === id ? null : id; break;
    // Träning (som i follow-diet-tracker)
    case 'wnew': S.wdraft = { types: [] }; break;
    case 'wcancel': S.wdraft = null; break;
    case 'wtype': {
      if (!S.wdraft) return;
      const on = S.wdraft.types.includes(val), cardio = wType(val)?.kind === 'cardio';
      if (on) S.wdraft.types = S.wdraft.types.filter((x) => x !== val);
      else S.wdraft.types = cardio ? [val] : [...S.wdraft.types.filter((x) => !isCardio([x])), val];
      buzz(); break;
    }
    case 'wsave': {
      if (!S.wdraft?.types.length) return;
      const w = { types: [...S.wdraft.types] };
      if (isCardio(w.types)) {
        const kmRaw = document.getElementById('w-km')?.value.trim() ?? '', tRaw = document.getElementById('w-time')?.value.trim() ?? '';
        const km = dIn(parseNum(kmRaw)), sec = tRaw ? parseDur(tRaw) : null;
        const err = (kmRaw && !(km > 0 && km <= 500)) ? `Ange sträckan i ${dUnit()}, t.ex. 5,2.` : (tRaw && sec == null) ? 'Ange tiden som min:sek, t.ex. 28:30.' : '';
        if (err) { errText('w-error', err); return; }
        if (kmRaw) w.km = Math.round(km * 100) / 100;
        if (sec != null) w.sec = sec;
      }
      const l = (S.state.workouts[S.current] ??= []);
      if (l.length >= 10) { errText('w-error', 'Max 10 pass per dag.'); return; }
      l.push(w); S.wdraft = null; buzz(); persist(); break;
    }
    case 'wdel': {
      const i = Number(val);
      withUndo('Träningspasset togs bort', () => {
        const l = S.state.workouts[S.current];
        if (!l) return;
        l.splice(i, 1);
        if (!l.length) delete S.state.workouts[S.current];
      });
      return;
    }
    case 'copyprev': {
      const src = S.state.log[addDays(S.current, -1)] || [];
      S.state.log[S.current] = src.slice(0, 100).map((p) => ({ ...p, id: uid() + Math.random().toString(36).slice(2, 5), n: [...p.n], ...(p.u ? { u: [...p.u] } : {}) }));
      buzz(); persist(); render(); snackbar(`${src.length} poster kopierade från igår`, 'Ångra', () => { delete S.state.log[S.current]; persist(); render(); });
      return;
    }
    case 'weighopen': {   // 2026-11-21: vikt-popupen; 2026-11-27: Ta bort med Ångra (fältet med tomt = ta bort fanns inte längre)
      const day = S.current;
      openWeightDialog((kg) => {
        if (kg == null) { if (S.state.weights[day] != null) withUndo('Vikten togs bort', () => { delete S.state.weights[day]; }); return; }
        if (kg >= 20 && kg <= 400) { S.state.weights[day] = kg; persist(); render(); }
      });
      return;
    }
    // Lägg till
    case 'addopen': S.open = null; openAdd('meal', id); return;
    case 'addclose': S.add = null; break;
    case 'addtab': S.add.tab = S.lastTab = val; S.add.q = ''; S.add.pick = S.add.dpick = S.add.est = null; render(); document.getElementById('add-q')?.focus(); return;
    case 'showall': S.add.all = true; redrawResults(); return;
    case 'pick': { const f = findRef(S.state, t.dataset.ref); if (!f) return; const vi = Number(t.dataset.vi); openPick(f, t.dataset.vi && vi >= 0 && vi < f.v.length ? vi : null); render(); return; }   // F1: inget tangentbord
    case 'mixopen': S.add.pick.exact = !S.add.pick.exact; break;   // fäll ut/in reglaget
    case 'variant': {   // vanlig variant, eller snabbval som ställer reglaget (2026-12-18; null = utanför skalan, t.ex. Mozzarella)
      const p = S.add.pick; p.vi = Number(val); p.mix = p.slide ? mixOf(p.food.name, p.food.v[p.vi]) : null; const us = unitsOf(pickV(p));
      if (!us.some((x) => x[0] === p.unit)) { p.unit = us[0][0]; p.amount = isBulk(p.unit) ? '100' : '1'; } break; }
    case 'unit': {   // Steg B: byte av enhet räknar om talet
      const p = S.add.pick, x = unitsOf(pickV(p)).find((u) => u[0] === val);
      if (!x || p.unit === val) break;
      const g = pickGrams(p); p.unit = val;
      p.amount = Number.isFinite(g) ? amt(isBulk(val) ? Math.round(g / x[1]) : Math.round(g / x[1] * 10) / 10) : isBulk(val) ? '100' : '1';
      break; }
    case 'unpick': { const y = S.add.scroll || 0; closeTop(S); render(); scrollTo(0, y); return; }   // no focus: keyboard would hide the list
    case 'addsave': {
      const p = S.add.pick, v = pickV(p), g = pickGrams(p);
      if (!(g > 0 && g <= 10000)) { errText('add-error', 'Ange en mängd, t.ex. 150 g eller 2 dl.'); return; }
      const name = cleanText(v.label ? `${p.food.name}, ${v.label}` : p.food.name);
      if (S.add.target === 'dish') {
        if (S.dish.items.length >= 50) { errText('add-error', 'Max 50 ingredienser.'); return; }
        S.dish.items.push({ ref: v.ref, name, g: Math.round(g * 10) / 10, n: [...v.n] });
        S.add = null; render(); return;
      }
      const post = { id: uid(), m: S.add.meal, ref: v.ref, name, g: Math.round(g * 10) / 10, n: [...v.n] };
      if (p.unit !== 'g') post.u = [p.unit,Math.round(parseNum(p.amount) * 100) / 100];
      if (addPost(post)) logged(name);
      return;
    }
    case 'quickg': S.quickG = S.add.qg = val; redrawResults(); return;
    case 'estopen': if (!EST_GROUP[val]) return; S.add.est = { g: val }; render(); scrollTo(0, 0); return;
    case 'estsave': {   // v0.14: egen uppskattning → q:est-<läge>, egna värden i n
      const v = (i) => document.getElementById(i)?.value.trim() ?? '';
      const k = parseNum(v('est-kcal')), m = ['est-p', 'est-k', 'est-f'].map((i) => (v(i) ? parseNum(v(i)) : 0));
      if (!(k >= 1 && k <= EST_MAX.kcal)) { errText('add-error', 'Ange kcal, t.ex. 650.'); return; }
      if (m.some((x) => !(x >= 0 && x <= EST_MAX.g))) { errText('add-error', 'Protein, kolhydrater och fett: 0–500 g, eller tomt.'); return; }
      const g = S.add.est.g, name = cleanText(v('est-name')) || `${EST_GROUP[g]} – egen`;
      const post = { id: uid(), m: S.add.meal, ref: 'q:est-' + g, name, q: 1, n: [Math.round(k), ...m.map((x) => Math.round(x * 10) / 10)], u: ['st', 1] };
      if (addPost(post)) logged(name);
      return;
    }
    case 'quick': {   // F3: Utemat loggas direkt, n totalt som en rätt-post
      const x = QUICK_ADD.find((o) => o.id === id);
      if (!x || !S.add) return;
      const post = { id: uid(), m: S.add.meal, ref: 'q:' + x.id, name: x.name, q: 1, n: [...x.n], u: ['st', 1] };
      if (addPost(post)) logged(post.name);
      return;
    }
    case 'relog': {
      const src = Object.values(S.state.log).flat().find((x) => x.id === id);
      if (!src) return;
      const post = { ...src, id: uid(), m: S.add.meal, n: [...src.n], ...(src.u ? { u: [...src.u] } : {}) };
      if (addPost(post)) logged(post.name);
      return;
    }
    case 'relogsel': {
      const sel = S.add.sel || (S.add.sel = []), i = sel.indexOf(id);
      if (i >= 0) sel.splice(i, 1); else sel.push(id);
      const y = scrollY; render(); scrollTo(0, y); return;
    }
    case 'relogclear': { S.add.sel = []; const y = scrollY; render(); scrollTo(0, y); return; }
    case 'relogmany': {
      const all = Object.values(S.state.log).flat(), names = [], meal = S.add.meal, srcs = [];
      for (const sid of S.add.sel || []) {
        const src = all.find((x) => x.id === sid);
        if (!src) continue;
        const post = { ...src, id: uid(), m: meal, n: [...src.n], ...(src.u ? { u: [...src.u] } : {}) };
        if (!addPost(post)) break;
        names.push(post.name); srcs.push(sid);
      }
      if (names.length && (val === 'followed' || val === 'cheat') && !String(meal).startsWith('extra-')) {
        // Fusk: orsaken från förra gången om de valda varorna hade samma orsak, annars väljs den på måltiden.
        const rs = [...new Set(srcs.map((sid) => pastOutcome(S.state, sid)).filter((o) => o?.outcome === 'cheat').map((o) => o.reason))];
        const reason = val === 'cheat' && rs.length === 1 ? rs[0] : undefined;
        const day = (S.state.habits[S.current] ??= {}), name = S.state.meals.find((m) => m.id === meal)?.name ?? day[meal]?.name;
        day[meal] = { ...day[meal], outcome: val, ...(name ? { name } : {}) };
        if (reason) day[meal].reason = reason; else if (val !== 'cheat' || day[meal].reason == null) delete day[meal].reason;
        dropLevels(S.state, S.current, meal, val === 'cheat' ? quickGroup(day[meal].reason, false) : null);
      }
      if (names.length) logged(names.length === 1 ? names[0] : `${names.length} poster`);
      return;
    }
    case 'aliasopen': S.add.alias = !S.add.alias; render(); document.getElementById('alias-word')?.focus(); return;
    case 'aliassave': {
      const w = cleanText(document.getElementById('alias-word')?.value, 40).toLowerCase();
      if (!w || ['__proto__', 'constructor', 'prototype'].includes(w)) { errText('add-error', 'Skriv ett sökord.'); return; }
      if (Object.keys(S.state.aliases).length >= 1000 && !(w in S.state.aliases)) { errText('add-error', 'Max 1 000 sökord.'); return; }
      const p = S.add.pick;
      S.state.aliases[w] = pickV(p).ref; S.add.alias = false; persist(); render();
      snackbar(`Sökordet "${w}" sparat`, null, null, 2500);
      return;
    }
    // Rätter: logga
    case 'dpick': {
      const d = S.state.dishes.find((x) => x.id === id);
      if (!d) return;
      openDishPick(d);
      render(); return;
    }
    case 'dmode': { const p = S.add.dpick; p.mode = val; p.amount = val === 'andel' ? '1/' + p.dish.portions : val === 'g' ? '300' : '1'; break; }
    case 'dquick': S.add.dpick.amount = val; break;
    case 'daddsave': {
      const p = S.add.dpick, q = dishQ(p);
      if (!Number.isFinite(q)) { errText('add-error', p.mode === 'andel' ? 'Ange en andel, t.ex. 1/5 eller 0,2.' : 'Ange en mängd större än 0.'); return; }
      const amount = p.mode === 'andel' ? q : parseNum(p.amount);
      const post = { id: uid(), m: S.add.meal, ref: 'r:' + p.dish.id, name: p.dish.name, q: Math.round(q * 10000) / 10000,
        n: dishTotal(p.dish).map((x) => Math.round(x * q * 1000) / 1000), u: [dishUnit(p), Math.round(amount * 100) / 100] };
      if (addPost(post)) logged(p.dish.name);
      return;
    }
    // Rätter: editor
    case 'dnew': S.dish = newDraft(); S.dishOrig = JSON.stringify(S.dish); render(); scrollTo(0, 0); document.getElementById('d-name')?.focus(); return;
    // Spara en måltid som rätt: varorna (i gram) blir ingredienser i en ny rätt "per portion" som öppnas i editorn.
    case 'mealdish': {
      const posts = dayPosts().filter((p) => p.m === id), foods = posts.filter((p) => p.g != null).slice(0, 50);
      if (!foods.length) return;
      const meal = S.state.meals.find((x) => x.id === id);
      S.dish = { ...newDraft(), batch: false, name: meal ? meal.name : '', items: foods.map((p) => ({ ref: p.ref, name: p.name, g: p.g, n: [...p.n] })) };
      S.dishOrig = JSON.stringify(S.dish);
      S.open = null; go('settings');
      document.getElementById('d-name')?.select();
      if (foods.length < posts.length) snackbar('Rätter i måltiden kan inte ingå i en ny rätt och togs inte med', null, null, 4000);
      return;
    }
    case 'dedit': { const d = S.state.dishes.find((x) => x.id === id); if (!d) return; S.dish = draftFrom(d); S.dishOrig = JSON.stringify(S.dish); render(); scrollTo(0, 0); return; }
    case 'dcancel': S.dish = null; break;
    case 'dper': S.dish.batch = false; break;
    case 'dbatch': S.dish.batch = true; break;
    case 'diadd': openAdd('dish', null); return;
    case 'didel': {   // 2026-11-23: Ångra – ingrediensen tillbaka på samma plats
      const i = Number(val), [it] = S.dish.items.splice(i, 1), dish = S.dish;
      if (it) snackbar(`${it.name} togs bort`, 'Ångra', () => { if (S.dish === dish) { dish.items.splice(i, 0, it); render(); } });
      break;
    }
    case 'dsave': saveDish(); return;
    case 'ddel': {
      const d = S.state.dishes.find((x) => x.id === S.dish.id);
      if (!d) return;
      withUndo(`${d.name} togs bort – loggade dagar finns kvar`, () => { S.state.dishes = S.state.dishes.filter((x) => x.id !== d.id); S.dish = null; });
      return;
    }
    // Egna produkter och sökord
    case 'fadd': {
      const name = cleanText(document.getElementById('f-name').value);
      const n = ['f-kcal', 'f-p', 'f-k', 'f-f'].map((i) => parseNum(document.getElementById(i).value));
      const unit = cleanText(document.getElementById('f-unit').value, 10), ug = parseNum(document.getElementById('f-ug').value);
      const err = !name ? 'Ange ett namn.' : !(n[0] >= 0 && n[0] <= 900) ? 'kcal per 100 g: 0–900.'
        : n.slice(1).some((x) => !(x >= 0 && x <= 100)) ? 'Protein, kolhydrater och fett: 0–100 g per 100 g.'
        : n[1] + n[2] + n[3] > 100.05 ? 'Protein, kolhydrater och fett får tillsammans vara högst 100 g.'
        : unit && !(ug > 0 && ug <= 10000) ? 'Ange gram per mått, eller lämna måttet tomt.' : '';
      if (err) { errText('f-error', err); return; }
      const f = { id: uid(), name, n: n.map((x) => Math.round(x * 10) / 10) };
      if (unit) f.u = [unit, Math.round(ug * 100) / 100];
      const i = S.state.foods.findIndex((x) => x.id === S.foodEdit);
      if (i >= 0) { f.id = S.foodEdit; S.state.foods[i] = f; } else S.state.foods.push(f);
      S.foodEdit = null; S.foodForm = false; persist(); render(); snackbar(`${name} sparad`, null, null, 2500);
      return;
    }
    case 'fedit': {
      S.foodEdit = id; render();
      document.getElementById('f-name')?.focus();
      return;
    }
    case 'fcancel': S.foodEdit = null; S.foodForm = false; render(); return;
    case 'fnew': S.foodForm = true; render(); document.getElementById('f-name')?.focus(); return;
    case 'fdel': {
      const f = S.state.foods.find((x) => x.id === id);
      if (!f) return;
      withUndo(`${f.name} togs bort – loggade dagar finns kvar`, () => { S.state.foods = S.state.foods.filter((x) => x.id !== id); });
      return;
    }
    case 'adel': withUndo(`Sökordet "${val}" togs bort`, () => { delete S.state.aliases[val]; }); return;
    // Vecka, Trend, Historik
    case 'goto': S.current = val; resetDay(); go('today'); return;
    case 'openweek': S.week = val; go('week'); return;
    case 'wprev': S.week = addDays(S.week, -7); break;
    case 'wnext': if (S.week < weekStart(today())) S.week = addDays(S.week, 7); break;
    case 'wnow': S.week = weekStart(today()); break;
    case 'mprev': case 'mnext': {
      const [y, m] = S.month.split('-').map(Number);
      const d = new Date(y, m - 1 + (act === 'mprev' ? -1 : 1), 1, 12);
      const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      if (k <= today().slice(0, 7)) S.month = k;
      break;
    }
    case 'mnow': S.month = today().slice(0, 7); break;
    // Inställningar: meals
    case 'add': {
      const kind = t.dataset.kind, l = listOf(kind);
      if (!l || l.length >= LIST_MAX[kind]) return;
      l.push(kind === 'workoutTypes' ? { id: 'wt' + uid(), name: 'Nytt pass', kind: 'gym' }
        : kind === 'reasons' ? { id: 'r' + uid(), name: 'Ny orsak' } : { id: 'm' + uid(), name: 'Ny måltid' });
      persist(); render();
      const inputs = app.querySelectorAll(`[data-act="rename"][data-kind="${kind}"]`);
      inputs[inputs.length - 1]?.select();
      return;
    }
    // Kortordning (v0.6.0)
    case 'lup': case 'ldown': {
      const v = t.dataset.kind, L = layoutOf(v), i = L.order.indexOf(id), j = act === 'lup' ? i - 1 : i + 1;
      if (i < 0 || j < 0 || j >= L.order.length) return;
      [L.order[i], L.order[j]] = [L.order[j], L.order[i]];
      (S.state.layout ||= {})[v] = L; persist(); break;
    }
    case 'lhide': {
      const v = t.dataset.kind, L = layoutOf(v), off = L.hidden.includes(id);
      if (!off && L.order.length - L.hidden.length <= 1) return;   // minst ett kort synligt
      L.hidden = off ? L.hidden.filter((x) => x !== id) : [...L.hidden, id];
      (S.state.layout ||= {})[v] = L; persist(); break;
    }
    case 'lresetall':
      withUndo('Standardordning återställd i alla vyer', () => { S.state.layout = {}; });
      return;
    case 'lreset': {
      const v = t.dataset.kind;
      withUndo(`Standardordning för ${LAYOUT_VIEWS[v]} återställd`, () => { if (S.state.layout) delete S.state.layout[v]; });
      return;
    }
    case 'mealopt': {   // 2026-11-21: valfri måltid krävs inte för komplett dag
      const m = S.state.meals.find((x) => x.id === t.dataset.id);
      if (!m) return;
      if (m.opt) delete m.opt; else m.opt = true;
      persist(); render(); snackbar(m.opt ? `${m.name} är valfri` : `${m.name} krävs`, null, null, 2500); return;
    }
    case 'up': {
      const l = listOf(t.dataset.kind), i = l ? l.findIndex((x) => x.id === id) : -1;
      if (i > 0) [l[i - 1], l[i]] = [l[i], l[i - 1]];
      persist(); break;
    }
    case 'del': {
      const kind = t.dataset.kind, l = listOf(kind), it = l?.find((x) => x.id === id);
      if (!it || (kind === 'meals' && l.length <= 1)) return;
      withUndo(`${it.name} togs bort – tidigare loggningar finns kvar`, () => {
        const ll = listOf(kind); ll.splice(ll.findIndex((x) => x.id === id), 1);
      });
      return;
    }
    // Spara-knappar i Inställningar (beslut 2026-11-10): kalorimål, protein/kolhydrater och Min plan sparas bara på knappen.
    case 'goalsave': {
      const raw = document.getElementById('g-kcal')?.value.trim() ?? '';
      if (!raw) { setGoal(S.state, today(), { kcal: undefined }); persist(); render(); snackbar('Inget kalorimål från idag', null, null, 3000); return; }
      const v = Math.round(parseNum(raw));
      if (!(v >= 500 && v <= 10000)) { snackbar('Ange ett mål mellan 500 och 10 000 kcal, eller tomt för inget mål', null, null, 3000); return; }
      setGoal(S.state, today(), { kcal: v }); persist(); render(); snackbar(`Kalorimål ${kcal(v)} kcal sparat från idag`, null, null, 3000);
      return;
    }
    case 'tdeegoal': {   // 2026-11-21: kalorimålet från förbrukning + viktmål
      const v = Math.round(Number(t.dataset.val));
      if (!(v >= 500 && v <= 10000)) return;
      setGoal(S.state, today(), { kcal: v }); persist(); render(); snackbar(`Kalorimål ${kcal(v)} kcal sparat från idag`, null, null, 3000);
      return;
    }
    case 'wgquick': {   // 2026-11-21: snabbval av takt i Idag; samma val igen = av
      const r = Number(t.dataset.val), g = S.state.wgoal;
      if (t.dataset.pct) {
        if (g && g.pct === 1) { delete S.state.wgoal; persist(); render(); snackbar('Inget viktmål', null, null, 2500); return; }
        S.state.wgoal = g?.target != null && !g.date ? { target: g.target, pct: 1 } : { pct: 1 }; persist(); render(); snackbar('Viktmålet sparat', null, null, 2500); return;
      }
      if (g && !g.date && g.pct == null && Math.abs(g.rate - r) < 0.005) { delete S.state.wgoal; persist(); render(); snackbar('Inget viktmål', null, null, 2500); return; }
      quickGoal(r); return;
    }
    case 'wstartoff': withUndo('Startvägningen togs bort', () => { delete S.state.wstart; }); return;
    case 'wgoaloff': withUndo('Viktmålet togs bort', () => { delete S.state.wgoal; }); return;
    case 'wgoalsave': {   // Viktmål (2026-11-21): Målvikt (valfritt datum) eller Takt (kg/%), högst 1 % av vikten per vecka
      const v = (i) => document.getElementById(i)?.value.trim() ?? '';
      // Takt krävs (2026-11-22): inget datum, ingen automatisk takt.
      const tRaw = v('wg-target'), rRaw = v('wg-rate'), dRaw = '', pctU = v('wg-unit') === '%';
      if (!rRaw) { snackbar('Fyll i takt per vecka', null, null, 3000); return; }
      const g = {};
      if (tRaw) {
        const target = wIn(parseNum(tRaw));
        if (!(target >= 20 && target <= 400)) { snackbar('Ange en målvikt', null, null, 3000); return; }
        g.target = Math.round(target * 10) / 10;
      }
      if (dRaw) {
        if (!g.target) { snackbar('Datum kräver en målvikt', null, null, 3000); return; }
        if (rRaw) { snackbar('Välj takt eller datum, inte båda', null, null, 3000); return; }
        if (!(validDate(dRaw) && dRaw > today())) { snackbar('Datumet måste vara efter idag', null, null, 3000); return; }
        g.date = dRaw;
      } else if (rRaw) {
        const n = parseNum(rRaw);
        if (pctU) {
          if (!(n >= 0.05 && n <= 1)) { snackbar('Ange 0,05–1 % per vecka', null, null, 3000); return; }
          g.pct = Math.round(n * 100) / 100;
        } else {
          const r = wIn(n);
          if (!(r >= 0.05 && r <= 4)) { snackbar('Ange takt per vecka', null, null, 3000); return; }
          g.rate = Math.round(r * 100) / 100;
        }
      }
      const p = weightPlan(g, currentWeight(S.state), today());
      if (p?.tooFast) { snackbar(g.date ? `För snabbt – högst 1 % per vecka. Tidigast ${shortDate(p.earliest)}` : `För snabbt – högst ${fmtNum(Math.round(wOut(p.max) * 10) / 10)} ${wUnit()} per vecka (1 %)`, null, null, 4000); return; }
      S.state.wgoal = g; persist(); render(); snackbar('Viktmålet sparat', null, null, 2500);
      return;
    }
    case 'macrosave': {
      const patch = {};
      for (const [k, max] of [['prot', 500], ['kolh', 1000]]) {
        const raw = document.getElementById('g-' + k)?.value.trim() ?? '', v = Math.round(parseNum(raw));
        if (raw && !(v >= 10 && v <= max)) { snackbar(`Ange 10–${max} g, eller tomt för av`, null, null, 3000); return; }
        patch[k] = raw ? v : undefined;
      }
      setGoal(S.state, today(), patch); persist(); render(); snackbar('Målen sparade från idag', null, null, 3000);
      return;
    }
    case 'plansave': {
      S.state.settings.planText = cleanPlan(document.getElementById('plan-text')?.value ?? '');
      persist(); render(); snackbar('Planen sparad', null, null, 2500);
      return;
    }
    case 'install':
      S.installPrompt?.prompt();
      S.installPrompt?.userChoice.finally(() => { S.installPrompt = null; render(); });
      return;
    case 'wipe': document.getElementById('confirm-dialog').showModal(); return;
    case 'import': openImport(document.getElementById('import-text').value); return;
    case 'backupsave': saveBackup(); return;
    case 'csv': exportCsv(); return;
    case 'pwdset': rememberPassword(); return;
    case 'pwdcopy': copyPassword(); return;
    case 'pwdown': ownPassword(); return;
    case 'pwdshow': S.showPwd = !S.showPwd; break;
    default: return;
  }
  render();
});

function redrawResults() {
  const box = document.getElementById('add-results');
  if (box) box.replaceChildren(...resultsList().filter(Boolean));
}
app.addEventListener('input', (ev) => {
  const t = ev.target;
  if (t.id === 'add-q' && S.add) { S.add.q = t.value; S.add.all = false; redrawResults(); }
  if (t.id === 'amount' && (S.add?.pick || S.add?.dpick)) {
    (S.add.pick || S.add.dpick).amount = t.value;
    document.getElementById('pick-sum').textContent = pickSumText();
    if (S.add.dpick) for (const c of app.querySelectorAll('.pick .chip[data-act="dquick"]')) {   // snabbvalet lyser bara när det stämmer med det inskrivna
      const lit = c.dataset.val === t.value.trim(); c.classList.toggle('on', lit); c.setAttribute('aria-pressed', String(lit));
    }
  }
  if (t.dataset.act === 'dname' && S.dish) S.dish.name = t.value;
  if ((t.dataset.act === 'mixbeef' || t.dataset.act === 'mixfat') && S.add?.pick?.mix) {   // färsreglagen: bara texterna, inte hela vyn
    const m = S.add.pick.mix; m[t.dataset.act === 'mixbeef' ? 'beef' : 'fat'] = Number(t.value);
    const set = (id, s) => { const o = document.getElementById(id); if (o) o.textContent = s; };
    set('mix-beef-t', beefText(m)); set('mix-fat-t', fatText(m));
    set('mix-n', mixText(pickV(S.add.pick).n)); set('pick-sum', pickSumText()); set('mix-ex', mixEx(S.add.pick));
    for (const c of app.querySelectorAll('.pick .chip[data-act="variant"]')) {   // snabbvalen lyser när reglaget står på dem
      const lit = c.dataset.fat != null && Number(c.dataset.fat) === m.fat && (c.dataset.beef === '' || Number(c.dataset.beef) === m.beef);
      c.classList.toggle('on', lit); c.setAttribute('aria-pressed', String(lit));
    }
  }
});
// v0.12.0: note and plan also save while typing (500 ms), since change may never fire when the phone is locked.
const typing = new Map();
app.addEventListener('input', (ev) => {
  const t = ev.target;
  if (t.dataset.act !== 'note' && t.id !== 'plan-text') return;
  clearTimeout(typing.get(t));
  typing.set(t, setTimeout(() => {
    typing.delete(t);
    if (t.id === 'plan-text') { S.state.settings.planText = cleanPlan(t.value); persist(); return; }
    const e = S.state.habits[t.dataset.day || S.current]?.[t.dataset.id];
    if (!e) return;
    const v = cleanText(t.value, 140);
    if (v) e.note = v; else delete e.note;
    persist();
  }, 500));
});
app.addEventListener('keydown', (ev) => {
  // 2026-11-23: tabellrader med data-act (Vecka, Trend) öppnas med Enter/mellanslag som en knapp.
  if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.matches?.('tr[data-act][tabindex]')) { ev.preventDefault(); ev.target.click(); return; }
  if (ev.key !== 'Enter') return;
  if (ev.target.id === 'amount') { ev.preventDefault(); app.querySelector('[data-act="addsave"], [data-act="daddsave"]')?.click(); }
  if (ev.target.id === 'add-q') { ev.preventDefault(); app.querySelector('#add-results [data-act="pick"], #add-results [data-act="dpick"]')?.click(); }
});
app.addEventListener('toggle', (ev) => {
  const d = ev.target;
  if (d instanceof HTMLDetailsElement && d.dataset.sec) { if (d.open) setOpen.add(d.dataset.sec); else setOpen.delete(d.dataset.sec); }
  const lazy = d instanceof HTMLDetailsElement && d.open && d.dataset.sec === 'wstart' && d.querySelector('select[data-lazy]');   // Startvägning: alla vägningar först när den öppnas
  if (lazy) { lazy.removeAttribute('data-lazy'); lazy.replaceChildren(...wstartOptions()); }
}, true);

app.addEventListener('change', (ev) => {
  const t = ev.target;
  switch (t.dataset.act) {
    case 'importfile': readBackup(t); return;
    case 'rename': {
      const it = listOf(t.dataset.kind)?.find((x) => x.id === t.dataset.id);
      const v = cleanText(t.value, 40);
      if (it && v) it.name = v; else t.value = it?.name ?? '';
      persist(); return;
    }
    case 'note': {
      const e = S.state.habits[t.dataset.day || S.current]?.[t.dataset.id];
      if (!e) return;
      const v = cleanText(t.value, 140);
      if (v) e.note = v; else delete e.note;
      persist(); return;
    }
    case 'wstart': {   // Startvägning (2026-12-03): vald i listan med tidigare vägningar
      const k = t.value;
      if (!k) { withUndo('Startvägningen togs bort', () => { delete S.state.wstart; }); return; }
      if (!validDate(k) || S.state.weights[k] == null) return;
      S.state.wstart = k; persist(); render(); snackbar(`Start ${shortDate(k)} sparad`, null, null, 2500);
      return;
    }
    case 'lang': self.I18N.setLang(t.value); return;
    case 'theme': self.THEME.set(t.value); render(); return;
    case 'glass': self.Glass?.set(t.checked); return;   // Design v6
    case 'units': setUnits(t.value); S.add = null; render(); return;
    case 'track': setTrack(t.value); render(); return;
    case 'bkremind': if (['week', 'month', 'off'].includes(t.value)) { S.state.backup.remind = t.value; S.state.backup.asked = null; persist(); } return;
    case 'threshold': S.state.settings.successThreshold = Number(t.value) / 100; persist(); return;
    case 'wgoal': {
      const k = t.dataset.val, v = Number(t.value);
      if (['workoutGoal', 'gymGoal', 'cardioGoal'].includes(k) && Number.isInteger(v) && v >= 0 && v <= 14) S.state.settings[k] = v;
      persist(); return;
    }
    case 'wkind': {
      const it = S.state.settings.workoutTypes.find((x) => x.id === t.dataset.id);
      if (it && (t.value === 'gym' || t.value === 'cardio')) it.kind = t.value;
      persist(); return;
    }
    case 'dname': if (S.dish) S.dish.name = t.value; return;
    case 'dport': if (S.dish) { S.dish.portions = t.value; render(); } return;
    case 'dcooked': if (S.dish) { S.dish.cooked = t.value; render(); } return;
    case 'dig': {
      const it = S.dish?.items[Number(t.dataset.val)], v = parseNum(t.value);
      if (it && v > 0 && v <= 10000) it.g = Math.round(v * 10) / 10;
      render(); return;
    }
  }
});


/* ---------- Long press on a post in Idag: markeringsläge (sel layer). The click after it is swallowed. ---------- */
let press = null, pressFired = false;
const endPress = () => { if (press) clearTimeout(press.timer); press = null; };
app.addEventListener('pointerdown', (ev) => {
  const row = ev.target.closest('[data-act="popen"]');
  endPress(); pressFired = false;   // the row is redrawn during a long press, so its click may never come
  if (!row || view !== 'today' || topLayer(S) || ev.button > 0) return;
  press = { x: ev.clientX, y: ev.clientY, timer: setTimeout(() => {
    press = null; pressFired = true;
    getSelection()?.removeAllRanges(); S.open = null; S.sel = [row.dataset.id]; S.selCopy = false; buzz(); render();
  }, LONG_PRESS_MS) };
});
app.addEventListener('pointermove', (ev) => { if (press && Math.hypot(ev.clientX - press.x, ev.clientY - press.y) > 10) endPress(); });
for (const t of ['pointerup', 'pointercancel', 'scroll']) addEventListener(t, endPress, { passive: true, capture: true });
app.addEventListener('click', (ev) => { if (pressFired) { pressFired = false; ev.stopImmediatePropagation(); ev.preventDefault(); } }, true);
app.addEventListener('contextmenu', (ev) => { if (ev.target.closest('.post-head')) ev.preventDefault(); });

// Android starts its own text selection on a long press (on the text next to the row too): clear it while marking.
document.addEventListener('selectionchange', () => { if ((press || S.sel) && !document.activeElement?.matches?.('input, textarea')) getSelection()?.removeAllRanges(); });

/* ---------- Swipe, install, refresh, service worker ---------- */
const SWIPE = { today: ['prev', 'next'], week: ['wprev', 'wnext'], history: ['mprev', 'mnext'] };
let touchX = null, touchY = null;
document.addEventListener('touchstart', (e) => {
  const t = e.target.closest('input, textarea, select, .tabbar, dialog');
  touchX = t || e.touches.length > 1 ? null : e.touches[0].clientX;
  touchY = e.touches[0].clientY;
}, { passive: true });
document.addEventListener('touchend', (e) => {
  if (touchX == null || S.sel) return;
  const dx = e.changedTouches[0].clientX - touchX, dy = e.changedTouches[0].clientY - touchY;
  touchX = null;
  if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
  // v0.14.45: in Lägg till, a swipe moves between Senaste | Varor | Rätter | Snabbval.
  if (S.add) {
    if (S.add.pick || S.add.dpick || S.add.est || S.add.target === 'dish') return;
    const tabs = ['recent', 'foods', 'dishes', 'out'], i = tabs.indexOf(S.add.tab) + (dx < 0 ? 1 : -1);
    if (i < 0 || i >= tabs.length) return;
    S.add.tab = S.lastTab = tabs[i]; S.add.q = ''; render();   // no focus on the search field: no keyboard popping up
    return;
  }
  if (!SWIPE[view]) return;
  app.querySelector(`[data-act="${SWIPE[view][dx < 0 ? 1 : 0]}"]`)?.click();
});
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); S.installPrompt = e; if (view === 'settings') render(); });

// Hidden: blur the text field so change saves it. Visible: move to the new day after midnight, reload (not after the file
// picker, while adding/editing or while a text field still has focus), then ask about backup.
let filePick = false;
app.addEventListener('click', (ev) => { if (ev.target.id === 'import-file') filePick = true; }, true);
// 2026-12-17: utfällt innehåll tonar in bara när användaren själv fäller ut – aldrig vid omritning (styles.css, d-in).
app.addEventListener('click', (ev) => {
  const d = ev.target.closest?.('summary')?.parentElement;
  if (!(d instanceof HTMLDetailsElement) || d.open) return;
  // I nästa bildruta, när den är öppen: Chrome startar inte animeringen om klassen sätts medan innehållet är dolt.
  requestAnimationFrame(() => { if (!d.open) return; d.classList.add('d-in'); setTimeout(() => d.classList.remove('d-in'), 420); });
}, true);
const typingField = () => document.activeElement?.matches?.('textarea, input:is([type=text], [type=search], :not([type]))') ? document.activeElement : null;
S.lastToday = today();
// v0.12.0: the open day/week/month follows today past midnight, unless the user has browsed elsewhere.
function rollDay() {
  const now = today(), was = S.lastToday;
  if (now === was) return false;
  if (S.current === was) { S.current = now; resetDay(); }
  if (S.week === weekStart(was)) S.week = weekStart(now);
  if (S.month === was.slice(0, 7)) S.month = now.slice(0, 7);
  S.lastToday = now;
  return true;
}
// D66 (2026-12-16): rita om när appen visas igen bara om dagen eller appens sparade data ändrats medan den var dold.
const shownSig = () => { let s = today(); try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith('sn.')) s += '|' + k + '=' + localStorage.getItem(k); } } catch { return Math.random(); } return s; };
let hiddenSig = null;
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') { typingField()?.blur(); hiddenSig = shownSig(); return; }
  if (filePick) { filePick = false; return; }
  const same = hiddenSig !== null && hiddenSig === shownSig(); hiddenSig = null;
  if (!typingField()) {
    const rolled = rollDay();
    if (!S.add && !S.dish) { if (!same || rolled) { S.state = load(); render(); } } else if (rolled) render();
  }
  setTimeout(maybeAskBackup, 300);
});
setInterval(() => {
  if (document.visibilityState !== 'visible' || typingField() || today() === S.lastToday) return;
  rollDay(); render();
}, 60000);

go((performance.getEntriesByType('navigation')[0]?.type === 'reload') ? location.hash.slice(1) : 'today', false);   // 2026-12-01: ny start → alltid vänstra fliken; bara omladdning (språkbyte, ny version) behåller fliken
initData({ persist, render, status, snackbar, resetDay, view: () => view });
setTimeout(maybeAskBackup, 800);

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  const hadController = !!navigator.serviceWorker.controller;
  // 2026-12-16: CSP kräver Trusted Types (require-trusted-types-for) – register('sw.js') med vanlig text stoppades tyst i Chrome,
  // så service workern registrerades aldrig (ingen offline-cache, alla filer hämtades vid varje start). Samma policy som Task buddy.
  navigator.serviceWorker.register(window.trustedTypes ? trustedTypes.createPolicy('sw', { createScriptURL: (u) => (u === 'sw.js' ? u : '') }).createScriptURL('sw.js') : 'sw.js', { updateViaCache: 'none' }).catch(() => { /* app still works */ });
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController) snackbar('Ny version finns', 'Ladda om', () => location.reload(), 0);
  });
}

// Swipe sideways on the bottom menu → the next/previous view (2026-11-17, same in all apps).
(function navSwipe(nav, item, on) {
  if (!nav) return;
  let t0 = null;
  nav.addEventListener('touchstart', (e) => { const t = e.touches[0]; t0 = e.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null; }, { passive: true });
  nav.addEventListener('touchend', (e) => {
    if (!t0) return;
    const t = e.changedTouches[0], dx = t.clientX - t0.x, dy = t.clientY - t0.y;
    t0 = null;
    if (Math.abs(dx) < 40 || Math.abs(dx) < 1.5 * Math.abs(dy)) return;
    const items = [...nav.querySelectorAll(item)].filter((x) => !x.hidden && x.offsetParent);
    // 2026-11-18: svep i menyn dit du vill gå – åt höger = fliken till höger (som att dra markeringen).
    const next = items[items.findIndex((x) => x.matches(on)) + (dx > 0 ? 1 : -1)];
    if (next) next.click();
  }, { passive: true });
})(document.querySelector('.tabbar'), '.tab', '.on');
