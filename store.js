// Simple nutrition – data model, validation, food search, export/import. ES module; localStorage only (key sn.data).
// Food data comes from data/foods.js (classic script: FOODS_CORE, FOODS_MORE, FOODS_SOURCE), never from the network.
const KEY = 'sn.data';
import { validate as fdtValidate, defaults as fdtDefaults, importText as fdtImportText, OUTCOMES, dayResult, streak as fdtStreak, weekStats as fdtWeekStats, rangeRatio, longestStreak } from './habit-store.js';
export { OUTCOMES };
const FDT_APP = 'follow-diet-tracker';
// Settings for habits and training (same fields as follow-diet-tracker, minus slots = meals and weighDay).
const habitSettings = (x) => ({ reasons: x.reasons, successThreshold: x.successThreshold, planText: x.planText, workoutTypes: x.workoutTypes, workoutGoal: x.workoutGoal, gymGoal: x.gymGoal, cardioGoal: x.cardioGoal });
export const EXPORT_APP = 'simple-nutrition', EXPORT_FORMAT = 1;
export const MAX_IMPORT_CHARS = 2000000;
const LIM = { perDay: 100, days: 3650, dishes: 500, ingr: 50, foods: 1000, aliases: 1000, weights: 3650, meals: 10, goals: 100 };
const ID_RE = /^[A-Za-z0-9_-]{1,40}$/, DATE_RE = /^\d{4}-\d{2}-\d{2}$/, REF_RE = /^[lburqp]:[A-Za-z0-9_.-]{1,40}$/;
const BAD_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const num = (v, lo, hi) => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;
// Text from data or input: trim, strip control and bidi characters, cut to max length.
export function cleanText(v, max = 60) {
  if (typeof v !== 'string') return '';
  return v.replace(/[\u0000-\u001f\u007f-\u009f‎‏‪-‮⁦-⁩]/g, '').trim().slice(0, max);
}
export function validDate(k) {
  if (typeof k !== 'string' || !DATE_RE.test(k) || k < '2000-01-01' || k > '2100-12-31') return false;
  const d = parseKey(k);
  return dateKey(d) === k;
}
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

export function defaults() {
  return {
    version: 1,
    goals: [{ from: '2000-01-01' }],                    // inget kalorimål från start (beslut 2026-11-10)
    meals: [{ id: 'm1', name: 'Frukost' }, { id: 'm2', name: 'Lunch' }, { id: 'm3', name: 'Mellanmål', opt: true }, { id: 'm4', name: 'Middag' }],
    log: {}, dishes: [], foods: [], aliases: Object.create(null), weights: {}, layout: {},
    backup: { remind: 'month', last: null, asked: null },   // v0.7.0: påminnelse om backup
    habits: {}, workouts: {}, settings: habitSettings(fdtDefaults().settings),
  };
}

// n = [kcal, prot, kolh, fett]. Foods: per 100 g (kcal ≤ 950, g ≤ 105 each and together; own products in the form: 900 and 100). Dish posts: total for the share (kcal ≤ 20000, g ≤ 2000, 3 decimals so edits do not drift).
function cleanN(n, dish = false) {
  if (!Array.isArray(n) || n.length !== 4) return null;
  if (!num(n[0], 0, dish ? 20000 : 950) || !n.slice(1).every((x) => num(x, 0, dish ? 2000 : 105))) return null;
  if (!dish && n[1] + n[2] + n[3] > 105) return null;   // margin: Livsmedelsverket has Matolja 902 kcal, 102 g
  return n.map((x) => Math.round(x * (dish ? 1000 : 10)) / (dish ? 1000 : 10));
}
function cleanUnit(u) {   // [unit name ≤ 10 chars, number]
  if (!Array.isArray(u) || u.length !== 2) return undefined;
  const name = cleanText(u[0], 10);
  return name && num(u[1], 0.01, 10000) ? [name, Math.round(u[1] * 100) / 100] : undefined;
}
// v0.14: egen uppskattning i Snabbval – q:est-<läge> (Frukost, Hemmagjort, Utemat).
export const EST_RE = /^q:est-(bf|home|out)$/, EST_MAX = { kcal: 5000, g: 500 };
function cleanPost(p) {
  if (!isObj(p) || !ID_RE.test(p.id) || !REF_RE.test(p.ref) || !ID_RE.test(p.m)) return null;
  const dish = p.ref.startsWith('r:') || p.ref.startsWith('q:');   // q: = Utemat (F3), n totalt som rätt-post
  const name = cleanText(p.name), n = cleanN(p.n, dish);
  if (!name || !n) return null;
  const out = { id: p.id, m: p.m, ref: p.ref, name, n };
  if (EST_RE.test(p.ref)) {   // v0.14: egen uppskattning, egna värden i n
    if (String(p.name).length > 60 || !(n[0] >= 1 && n[0] <= EST_MAX.kcal) || n.slice(1).some((x) => x > EST_MAX.g)) return null;
  } else if (p.ref.startsWith('q:') && !QUICK_ADD.some((x) => 'q:' + x.id === p.ref)) return null;
  if (dish) { if (num(p.q, 0.0001, 50)) out.q = Math.round(p.q * 10000) / 10000; else return null; }
  else if (num(p.g, 0, 10000)) out.g = Math.round(p.g * 10) / 10;
  else return null;
  const u = cleanUnit(p.u);
  if (u) out.u = u;
  return out;
}
function cleanDish(d) {
  if (!isObj(d) || !ID_RE.test(d.id)) return null;
  const name = cleanText(d.name);
  if (!name || !num(d.portions, 1, 50) || !Array.isArray(d.items)) return null;
  const items = d.items.slice(0, LIM.ingr).map((it) => {
    if (!isObj(it) || !REF_RE.test(it.ref) || !num(it.g, 0, 10000)) return null;
    const nm = cleanText(it.name), n = cleanN(it.n);
    return nm && n ? { ref: it.ref, name: nm, g: it.g, n } : null;
  }).filter(Boolean);
  const out = { id: d.id, name, portions: d.portions, items };
  if (num(d.cooked, 1, 20000)) out.cooked = d.cooked;
  return out;
}
function cleanFood(f) {
  if (!isObj(f) || !ID_RE.test(f.id)) return null;
  const name = cleanText(f.name), n = cleanN(f.n);
  if (!name || !n) return null;
  const out = { id: f.id, name, n };
  const u = cleanUnit(f.u);
  if (u) out.u = u;
  return out;
}

// Untrusted object → valid state. Invalid parts are skipped, never thrown.
export function validate(raw) {
  const s = defaults();
  if (!isObj(raw)) return s;
  if (Array.isArray(raw.goals)) {
    // Kalorimålet är valfritt (beslut 2026-11-10): ett mål utan kcal = inget mål från det datumet.
    const g = raw.goals.filter((x) => isObj(x) && validDate(x.from)).slice(0, LIM.goals).map((x) => {
      const o = { from: x.from };
      if (num(x.kcal, 500, 10000)) o.kcal = Math.round(x.kcal);
      if (num(x.prot, 10, 500)) o.prot = Math.round(x.prot);
      if (num(x.kolh, 10, 1000)) o.kolh = Math.round(x.kolh);
      return o;
    }).sort((a, b) => (a.from < b.from ? -1 : 1));
    if (g.length) s.goals = g;
  }
  if (Array.isArray(raw.meals)) {
    const seen = new Set();
    const m = raw.meals.filter((x) => isObj(x) && ID_RE.test(x.id) && !seen.has(x.id) && seen.add(x.id) && cleanText(x.name, 40))
      .slice(0, LIM.meals).map((x) => (x.opt === true ? { id: x.id, name: cleanText(x.name, 40), opt: true } : { id: x.id, name: cleanText(x.name, 40) }));   // opt: valfri måltid (2026-11-21)
    if (m.length) s.meals = m;
  }
  if (isObj(raw.log)) {
    for (const k of Object.keys(raw.log).filter(validDate).sort().slice(-LIM.days)) {
      if (!Array.isArray(raw.log[k])) continue;
      const day = raw.log[k].map(cleanPost).filter(Boolean).slice(0, LIM.perDay);
      if (day.length) s.log[k] = day;
    }
  }
  if (Array.isArray(raw.dishes)) s.dishes = raw.dishes.map(cleanDish).filter(Boolean).slice(0, LIM.dishes);
  if (Array.isArray(raw.foods)) s.foods = raw.foods.map(cleanFood).filter(Boolean).slice(0, LIM.foods);
  if (isObj(raw.aliases)) {
    let n = 0;
    for (const k of Object.keys(raw.aliases)) {
      const w = cleanText(k, 40).toLowerCase();
      if (!w || BAD_KEYS.has(w) || !REF_RE.test(raw.aliases[k]) || n >= LIM.aliases) continue;
      s.aliases[w] = raw.aliases[k]; n++;
    }
  }
  if (isObj(raw.backup)) {
    if (['week', 'month', 'off'].includes(raw.backup.remind)) s.backup.remind = raw.backup.remind;
    if (validDate(raw.backup.last)) s.backup.last = raw.backup.last;
    if (validDate(raw.backup.asked)) s.backup.asked = raw.backup.asked;
  }
  // Kortordning (v0.6.0): bara struktur valideras här; ui.js layoutOf() filtrerar mot kända kort-id:n.
  if (isObj(raw.layout)) {
    const ids = (a) => (Array.isArray(a) ? a.filter((x) => typeof x === 'string' && /^[a-z]{1,20}$/.test(x)).slice(0, 20) : []);
    for (const v of ['today', 'week', 'trend', 'history']) {
      if (isObj(raw.layout[v])) s.layout[v] = { order: ids(raw.layout[v].order), hidden: ids(raw.layout[v].hidden) };
    }
  }
  if (validDate(raw.wstart)) s.wstart = raw.wstart;   // startvägning (2026-12-03)
  const wg = cleanWgoal(raw.wgoal);
  if (wg) s.wgoal = wg;
  if (isObj(raw.weights)) {
    for (const k of Object.keys(raw.weights).filter(validDate).sort().slice(-LIM.weights)) {
      if (num(raw.weights[k], 20, 400)) s.weights[k] = Math.round(raw.weights[k] * 10) / 10;
    }
  }
  // Vanor, träning och deras inställningar: samma validering som i follow-diet-tracker (habit-store.js).
  const f = fdtValidate({ settings: { ...(isObj(raw.settings) ? raw.settings : {}), slots: s.meals }, days: raw.habits, weighIns: {}, workouts: raw.workouts });
  s.habits = f.days; s.workouts = f.workouts; s.settings = habitSettings(f.settings);
  return s;
}

export function load() {
  try { const t = localStorage.getItem(KEY); return t ? validate(JSON.parse(t)) : defaults(); } catch { return defaults(); }
}
export function save(state) {
  try { localStorage.setItem(KEY, JSON.stringify(state)); return true; } catch { return false; }
}

/* ---------- Dates ---------- */
const p2 = (n) => String(n).padStart(2, '0');
export const dateKey = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
export function parseKey(k) { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12); }
export function addDays(k, n) { const d = parseKey(k); d.setDate(d.getDate() + n); return dateKey(d); }
export function weekStart(k) { const d = parseKey(k); return addDays(k, -((d.getDay() + 6) % 7)); }
export function isoWeek(k) {
  const d = parseKey(k); d.setDate(d.getDate() + 3 - ((d.getDay() + 6) % 7));
  const y1 = new Date(d.getFullYear(), 0, 4, 12);
  return 1 + Math.round(((d - y1) / 864e5 - 3 + ((y1.getDay() + 6) % 7)) / 7);
}

/* ---------- Nutrition ---------- */
// Nutrients of a post: [kcal, prot, kolh, fett]. Food: n per 100 g × g. Dish share: n is the total for the share.
export function postN(p) {
  const f = p.g != null && !p.ref.startsWith('r:') && !p.ref.startsWith('q:') ? p.g / 100 : 1;
  return p.n.map((x) => x * f);
}
export function sumN(posts) {
  return posts.reduce((a, p) => { const n = postN(p); return a.map((x, i) => x + n[i]); }, [0, 0, 0, 0]);
}
export function goalFor(state, k) {
  let g = { from: '2000-01-01' };   // 2026-11-27: före första målet = inget mål (förut gällde det första målet bakåt i tiden)
  for (const x of state.goals) if (x.from <= k) g = x;
  return g;
}
// Goal change from a day: replaces a goal starting the same day, keeps history.
export function setGoal(state, k, patch) {
  const cur = { ...goalFor(state, k) };
  const next = { ...cur, ...patch, from: k };
  for (const f of Object.keys(next)) if (next[f] === undefined) delete next[f];
  state.goals = state.goals.filter((g) => g.from !== k).concat(next).sort((a, b) => (a.from < b.from ? -1 : 1));
}
/* ---------- Startvägning (2026-12-03) ---------- */
// wstart = datum för en vägning. sinceStart: senaste vägningen till och med upto (efter starten) mot startvägningen. null utan start eller vägning.
export function sinceStart(state, upto) {
  const s = state.wstart, w0 = s ? state.weights[s] : null;
  if (w0 == null || upto <= s) return null;
  const k = Object.keys(state.weights).filter((x) => x > s && x <= upto).sort().pop();
  return k ? { s, w0, k, w: state.weights[k], d: Math.round((state.weights[k] - w0) * 10) / 10 } : null;
}
/* ---------- Viktmål (2026-11-21) ---------- */
// wgoal = { target: kg, date: datum } eller { target: kg, rate: kg/vecka }. Takten får vara högst 1 % av kroppsvikten per vecka.
export const WGOAL_MAX = 0.01;
export const KCAL_PER_KG = 7700;
// 2026-11-22: vad ett kalorimål betyder – förbrukning och kg per vecka (negativt = ner). null utan säker förbrukning.
export function goalMeaning(state, goal, k) {
  if (goal == null) return null;
  const e = energyEstimate(state, k);
  if (!e || !e.ready || e.quality < 0.25) return null;
  const tdee = Math.round(e.tdee / 50) * 50;
  return { tdee, kgWeek: Math.round((goal - tdee) * 7 / KCAL_PER_KG * 100) / 100 };
}
// Utan target (2026-11-21, snabbval i Idag): { rate } = gå ner rate kg/vecka tills vidare.
// pct (2026-11-21): takt i procent av nuvarande vikt per vecka (0,05–1), i stället för rate i kg.
function cleanWgoal(x) {
  if (isObj(x) && num(x.pct, 0.05, 1) && !validDate(x.date)) {
    const o = { pct: Math.round(x.pct * 100) / 100 };
    if (num(x.target, 20, 400)) o.target = Math.round(x.target * 10) / 10;
    return o;
  }
  if (isObj(x) && x.target == null && num(x.rate, 0.05, 4)) return { rate: Math.round(x.rate * 100) / 100 };
  if (!isObj(x) || !num(x.target, 20, 400)) return null;
  const o = { target: Math.round(x.target * 10) / 10 };
  if (validDate(x.date)) o.date = x.date;
  else if (num(x.rate, 0.05, 4)) o.rate = Math.round(x.rate * 100) / 100;
  return o;   // bara target (2026-11-21): målvikt utan datum – appen visar prognos, kaloriråd räknas på 0,5 %/v
}
// 7-dagars medel av vägningarna i [k-6, k], eller null.
export function avg7Of(weights, k) {
  const v = [];
  for (let i = 0; i < 7; i++) { const w = weights[addDays(k, -i)]; if (w != null) v.push(w); }
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
}
// Nuvarande vikt = 7-dagars medel kring senaste vägningen (null utan vägning).
export function currentWeight(state) {
  const keys = Object.keys(state.weights).sort();
  return keys.length ? avg7Of(state.weights, keys[keys.length - 1]) : null;
}
const daysTo = (a, b) => Math.round((parseKey(b) - parseKey(a)) / 864e5);
// Plan från vikten cur idag: takt som behövs (kg/v, med tecken), högsta takt (1 %), tidigaste datum och ungefärligt kcal/dag.
export function weightPlan(g, cur, todayK) {
  if (!g || cur == null) return null;
  const auto = g.target != null && !g.date && g.rate == null && g.pct == null;   // målvikt utan datum eller takt
  if (auto) g = { ...g, pct: 0.5 };
  if (g.pct != null) g = { ...g, rate: cur * g.pct / 100 };
  if (g.target == null) {
    const max = cur * WGOAL_MAX, rate = Math.min(g.rate, max);
    return { reached: false, open: true, cur, max, tooFast: g.rate > max + 1e-9, rate: -rate, need: -g.rate, kcalDay: Math.round(-rate * KCAL_PER_KG / 7) };
  }
  const diff = g.target - cur, dir = Math.sign(diff), max = cur * WGOAL_MAX;
  if (Math.abs(diff) < 0.1) return { reached: true, target: g.target, cur };
  // Gränsen räknar med att vikten ändras (2026-11-21): högst 1 % av vikten varje vecka, så vid 1 % tar det ln(mål/nu)/ln(1 ∓ 0,01) veckor.
  const minWeeks = Math.log(g.target / cur) / Math.log(dir < 0 ? 1 - WGOAL_MAX : 1 + WGOAL_MAX), minDays = Math.ceil(minWeeks * 7);
  const days = g.date ? daysTo(todayK, g.date) : null;
  const need = g.date ? (days > 0 ? Math.abs(diff) / (days / 7) : Infinity) : g.rate;
  const tooFast = g.date ? days < minDays : need > max + 1e-9;
  const rate = g.date ? (tooFast ? Math.abs(diff) / minWeeks : need) : Math.min(need, max);
  return {
    reached: false, auto, target: g.target, cur, diff, max, tooFast, rate: dir * rate, need: dir * need,
    earliest: addDays(todayK, minDays),
    eta: g.date && !tooFast ? g.date : addDays(todayK, Math.ceil(Math.abs(diff) / rate * 7)),
    kcalDay: Math.round(dir * rate * KCAL_PER_KG / 7),
  };
}

// Prognos (2026-11-21): faktisk trend (minsta kvadrat över vägningarna de senaste 28 dagarna, minst 4 vägningar över ≥ 10 dagar)
// → när målvikten nås, och jämfört med planen: i fas (±7 dagar eller ±25 % av takten), före, efter eller fel håll.
// Vikttrend (2026-11-21): lutning genom vägningarna de senaste 28 dagarna (minst 4 vägningar över ≥ 10 dagar) och
// prognos om 1, 3 och 6 månader (30, 91, 182 dagar) om trenden håller – stannar vid målvikten om en sådan finns.
export function weightTrend(state, todayK) {
  const from = addDays(todayK, -27), ws = Object.keys(state.weights).filter((k) => k >= from && k <= todayK).sort()
    .map((k) => [daysTo(from, k), state.weights[k]]);
  if (ws.length < 4 || ws[ws.length - 1][0] - ws[0][0] < 10) return { ready: false, weighs: ws.length };
  const mx = ws.reduce((a, w) => a + w[0], 0) / ws.length, my = ws.reduce((a, w) => a + w[1], 0) / ws.length;
  const slope = ws.reduce((a, w) => a + (w[0] - mx) * (w[1] - my), 0) / ws.reduce((a, w) => a + (w[0] - mx) ** 2, 0);   // kg/dag
  const cur = currentWeight(state), target = state.wgoal?.target;
  const at = (d) => {
    let v = cur + slope * d;
    if (target != null && (slope < 0 ? v < target && cur >= target : v > target && cur <= target)) v = target;
    return Math.max(20, Math.min(400, v));
  };
  return { ready: true, slope, week: slope * 7, cur, ahead: [[1, at(30)], [3, at(91)], [6, at(182)]], target };
}
export function weightForecast(state, todayK) {
  const g = state.wgoal, cur = currentWeight(state), p = weightPlan(g, cur, todayK);
  if (!p || p.reached) return null;
  const t = weightTrend(state, todayK);
  if (!t.ready) return t;
  const slope = t.slope, week = t.week;
  if (p.open) {
    const ratio = week / p.rate;   // båda negativa vid nedgång
    return { ready: true, week, status: ratio <= 0 ? 'wrong' : ratio >= 0.75 && ratio <= 1.25 ? 'on' : ratio > 1.25 ? 'ahead' : 'behind' };
  }
  const diff = p.target - cur;
  if (Math.sign(slope) !== Math.sign(diff) || Math.abs(slope) < 1e-4) return { ready: true, week, status: 'wrong' };
  const date = addDays(todayK, Math.ceil(diff / slope));
  if (p.auto) return { ready: true, week, date, status: 'none' };   // inget datum valt: bara prognosen
  const planned = p.tooFast ? p.earliest : g.date || p.eta, gap = daysTo(planned, date);   // för snabbt datum flyttas ändå till tidigaste
  return { ready: true, week, date, planned, gap, status: Math.abs(gap) <= 7 ? 'on' : gap < 0 ? 'ahead' : 'behind' };
}

/* ---------- Energi: summering och förbrukning (2026-11-21) ---------- */
// Komplett dag (beslut 2026-11-21): varje måltid har mat eller är markerad ⏭️ Hoppade över, minst 800 kcal, och dagen är slut.
// Bara kompletta dagar räknas i förbrukning och kalorisummor. ✅/🍰 utan mat = man åt men loggade inte.
export const DAY_MIN_KCAL = 800;
// En måltid krävs från dagen den första gången användes (post eller vana) – en ny måltid gör inte gamla dagar ofullständiga.
// Aldrig använd måltid krävs bara på senaste dagen och framåt (så att Idag säger till). Cache per datamängd.
let useCache = { sig: '', first: {}, last: '' };
function mealFirstUse(state) {
  // Effektivare (2026-12-05): inom samma ritning (synkront) räknas nyckeln bara en gång – den kostade lika mycket som resten.
  if (useCache.state === state && useCache.fresh) return useCache;
  const days = Object.keys(state.log), hd = Object.keys(state.habits);
  const fresh = () => { useCache.fresh = true; queueMicrotask(() => { useCache.fresh = false; }); };
  const sig = `${days.length}|${hd.length}|${state.meals.map((m) => m.id).join(',')}|${days.reduce((n, k) => n + state.log[k].length, 0)}`;
  if (useCache.state === state && useCache.sig === sig) { fresh(); return useCache; }
  const first = {};
  const mark = (id, k) => { if (!first[id] || k < first[id]) first[id] = k; };
  for (const k of days) for (const p of state.log[k]) mark(p.m, k);
  for (const k of hd) for (const id of Object.keys(state.habits[k] || {})) mark(id, k);
  useCache = { state, sig, first, last: days.sort().pop() || '' };
  fresh(); return useCache;
}
export function dayCheck(state, k, todayK) {
  const posts = state.log[k] || [], h = state.habits[k] || {};
  const kcal = Math.round(sumN(posts)[0]), use = mealFirstUse(state);
  const skipped = (id) => { const x = h[id]; return (x && typeof x === 'object' ? x.outcome : x) === 'skipped'; };
  const required = (m) => !m.opt && (use.first[m.id] ? use.first[m.id] <= k : k >= use.last);
  const missing = state.meals.filter((m) => required(m) && !skipped(m.id) && !posts.some((p) => p.m === m.id)).map((m) => m.name);
  const reason = todayK && k >= todayK ? 'today' : !posts.length ? 'empty' : missing.length ? 'missing' : kcal < DAY_MIN_KCAL ? 'low' : null;
  return { ok: !reason, reason, missing, kcal, hasFood: posts.length > 0 };
}
// Summering för [from, to] (bara kompletta dagar): loggade dagar och kcal, mot kalorimålet (bara dagar med mål) och vikten (7-d medel) omräknad till kcal.
export function periodEnergy(state, from, to, todayK = null) {
  let kcal = 0, logged = 0, gK = 0, gSum = 0, gDays = 0, days = 0, partial = 0;
  for (let k = from; k <= to; k = addDays(k, 1)) {
    days++;
    const d = dayCheck(state, k, todayK);
    if (!d.ok) { if (d.hasFood && d.reason !== 'today') partial++; continue; }
    const c = d.kcal, g = goalFor(state, k).kcal;
    kcal += c; logged++;
    if (g != null) { gK += c; gSum += g; gDays++; }
  }
  const a = avg7Of(state.weights, addDays(from, -1)), b = avg7Of(state.weights, to);
  const dw = a != null && b != null ? b - a : null;
  return { days, logged, partial, kcal: Math.round(kcal), vsGoal: gDays ? Math.round(gK - gSum) : null, gDays, dw, wKcal: dw == null ? null : Math.round(dw * KCAL_PER_KG) };
}
const clamp01 = (x) => Math.max(0, Math.min(1, x));
// Förbrukning (kcal/dag) över de senaste 28 dagarna t.o.m. igår: snitt loggat − viktens lutning × 7 700.
// Kvaliteten bedöms av datan själv: precision (viktens brus och antal dagar), loggning, stabilitet vecka för vecka och en golvspärr.
// Ingen profil behövs (beslut 2026-11-21): loggar man ärligt syns det i vikten; konsekvent glömska ger förbrukning enligt ens loggning, vilket räcker för målet.
export function energyEstimate(state, todayK) {
  // Fönstret börjar vid första loggade dagen (högst 28 dagar bakåt): vägningar innan man började logga säger inget om intaget.
  const end = addDays(todayK, -1), keys = Object.keys(state.log).filter((k) => k <= end && k >= addDays(end, -27)).sort();
  if (!keys.length) return Object.keys(state.weights).length ? { ready: false, logged: 0, weighs: 0, span: 0 } : null;
  // Uppstarten (2026-11-21): de första 3 dagarna efter att loggningen började hoppas över – vikten faller då mest av vätska
  // och glykogen, vilket annars ger för hög förbrukning. Bara när det finns minst 7 dagar kvar efter dem.
  const first = Object.keys(state.log).sort()[0];
  const start = keys[0] === first && Math.round((parseKey(end) - parseKey(first)) / 864e5) + 1 >= 10 ? addDays(first, 3) : keys[0];
  const span = Math.round((parseKey(end) - parseKey(start)) / 864e5) + 1;
  const pe = periodEnergy(state, start, end);
  const ws = [];
  for (let k = start; k <= end; k = addDays(k, 1)) if (state.weights[k] != null) ws.push([Math.round((parseKey(k) - parseKey(start)) / 864e5), state.weights[k]]);
  if (!pe.logged || ws.length < 2 || ws[ws.length - 1][0] - ws[0][0] < 2) return { ready: false, logged: pe.logged, weighs: ws.length, span };
  const mx = ws.reduce((a, w) => a + w[0], 0) / ws.length, my = ws.reduce((a, w) => a + w[1], 0) / ws.length;
  const sxx = ws.reduce((a, w) => a + (w[0] - mx) ** 2, 0), slope = ws.reduce((a, w) => a + (w[0] - mx) * (w[1] - my), 0) / sxx;
  const res = ws.length > 2 ? Math.sqrt(ws.reduce((a, w) => a + (w[1] - my - slope * (w[0] - mx)) ** 2, 0) / (ws.length - 2)) : 0;
  const se = Math.max(res, 0.4) / Math.sqrt(sxx) * KCAL_PER_KG;            // osäkerhet i kcal/dag, vätskebrus minst 0,4 kg
  const tdee = pe.kcal / pe.logged - slope * KCAL_PER_KG;
  // Stabilitet: samma uträkning per 7-dagarsperiod (≥ 5 loggade dagar och vikt i båda ändar).
  const weekly = [];
  for (let e = end; addDays(e, -6) >= start; e = addDays(e, -7)) {
    const w = periodEnergy(state, addDays(e, -6), e);
    if (w.logged >= 5 && w.dw != null) weekly.push(w.kcal / w.logged - w.dw * KCAL_PER_KG / 7);
  }
  const sd = weekly.length >= 2 ? Math.sqrt(weekly.reduce((a, x, _, l) => a + (x - l.reduce((p, q) => p + q, 0) / l.length) ** 2, 0) / (weekly.length - 1)) : null;
  const f = {
    precision: clamp01(1 - (se - 75) / 425),                                 // ≤ 75 kcal → 100 %, ≥ 500 → 0
    logging: clamp01((pe.logged / span - 0.5) / 0.4),                        // ≥ 90 % av dagarna loggade → 100 %
    plausible: tdee < 1300 ? clamp01((tdee - 900) / 400) : clamp01((6000 - tdee) / 1500),   // under ~1 300 kcal/dag förbrukar ingen vuxen – då saknas mat i loggen
    stable: sd == null ? 1 : clamp01(1 - (sd - 350) / 650),                 // vecka för vecka är brusigare; ≤ 350 kcal spridning → 100 %
  };
  const quality = f.precision * f.logging * f.plausible * f.stable;
  const weakest = Object.keys(f).reduce((a, b) => (f[b] < f[a] ? b : a));
  return { ready: true, tdee: Math.round(tdee), se: Math.round(se), quality, f, weakest, low: tdee < 1300, span, logged: pe.logged, weighs: ws.length, weekly: weekly.map(Math.round) };
}

export function weekStats(state, ws) {
  const days = [];
  let sum = 0, logged = 0, within = 0;
  for (let i = 0; i < 7; i++) {
    const k = addDays(ws, i), posts = state.log[k] || [];
    const kcal = Math.round(sumN(posts)[0]), goal = goalFor(state, k).kcal ?? null;
    days.push({ k, kcal, goal, logged: posts.length > 0 });
    if (posts.length) { sum += kcal; logged++; if (goal != null && kcal <= goal * 1.05) within++; }
  }
  // hasGoal: some day this week has a kcal goal – otherwise no "inom mål" is shown.
  return { days, logged, within, hasGoal: days.some((d) => d.goal != null), avg: logged ? Math.round(sum / logged) : null };
}

/* ---------- Food search (data/foods.js) ---------- */
let INDEX = null;
// Engelska (2026-11-15): med engelska valt går det också att söka på de engelska namnen och etiketterna.
const enWords = (names) => (globalThis.I18N && globalThis.I18N.lang() === 'en' ? names.filter(Boolean).map((n) => globalThis.I18N.tr(n).toLowerCase()) : []);
const refOf = (id) => (id.startsWith('b') ? 'b:' : 'l:') + id;
function index() {
  if (INDEX) return INDEX;
  const core = (typeof FOODS_CORE !== 'undefined' ? FOODS_CORE : []).map((f) => ({
    name: f.name, words: [f.name.toLowerCase(), ...(f.q || []), ...enWords([f.name, ...f.v.map((v) => v.l)])],
    v: f.v.filter((v) => !v.hide).map((v) => ({ label: v.l, ex: v.ex, ref: refOf(v.id), n: v.n, u: v.u, u2: v.u2, d: v.d })),
    // Dolda varianter (hide:1): inte i sökning eller chips, men findRef hittar dem för gamla loggar och backuper.
    hv: f.v.filter((v) => v.hide).map((v) => ({ label: v.l, ref: refOf(v.id), n: v.n, u: v.u, u2: v.u2, d: v.d })),
  }));
  // Schabloner (Del 2): ref p:<id>, undertext sub; visas före LV, ett exakt sökord döljer LV-raderna.
  const products = (typeof FOODS_PRODUCTS !== 'undefined' ? FOODS_PRODUCTS : []).map((f) => ({
    name: f.name, sub: f.sub, words: [f.name.toLowerCase(), ...(f.q || []), ...enWords([f.name])],
    v: f.v.map((v) => ({ label: v.l, ref: 'p:' + v.id, n: v.n, u: v.u, u2: v.u2, d: v.d })), product: true,
  }));
  const more = (typeof FOODS_MORE !== 'undefined' ? FOODS_MORE : []).map((r) => genericName(r[1])).map((nm, i) => [nm, FOODS_MORE[i]]).map(([nm, r]) => ({ name: nm, words: [nm.toLowerCase()], v: [{ label: '', ref: 'l:' + r[0], n: r.slice(2, 6) }], more: true }));
  return (INDEX = { core, products, more });
}
// Own products as foods (ref u:id).
const ownFoods = (state) => state.foods.map((f) => ({ name: f.name, words: [f.name.toLowerCase()], v: [{ label: '', ref: 'u:' + f.id, n: f.n, u: f.u }], own: true }));
// Stavfel (2026-12-08): ord med högst 1 fel (2 från 8 tecken) mot ordets början ger en svag träff (0,5).
export function nearWord(w, q) {
  if (q.length < 4) return false;
  const max = q.length >= 8 ? 2 : 1, a = w.slice(0, q.length + max);
  let prev = Array.from({ length: q.length + 1 }, (_, j) => j);
  let best = Infinity;
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= q.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === q[j - 1] ? 0 : 1));
    if (i >= q.length - max) best = Math.min(best, cur[q.length]);
    prev = cur;
  }
  return best <= max;
}
function score(f, q) {
  let best = 0;
  for (const w of f.words) {
    if (w === q) return 3;
    if (w.startsWith(q)) best = Math.max(best, 2);
    else if (w.includes(q)) best = Math.max(best, 1);
  }
  if (!best && q.length >= 4 && f.words.some((w) => w.split(/[\s,]+/).some((x) => nearWord(x, q)))) best = 0.5;
  return best;
}
// Generiska namn (2026-11-28): Livsmedelsverkets namn nämner ibland märken ("typ Bregott", "typ Oumph®") eller "mormors".
// Märket och resten av namnet efter det tas bort i visning och sökning; näringsvärden och ref (l:<id>) är oförändrade,
// så gamla loggar och backuper påverkas inte. Sorter som Madeira, Portvin, Grana Padano och Hönökaka är inga märken och står kvar.
const BRANDS = ['Bregott', 'Milda', 'Melba', 'Becel', 'Lätt & lagom', 'Husman', 'Ryvita', 'Vika', 'Finn crisp', 'Weetabix', 'Specialflingor',
  'Lätta', 'Mini Lätta', 'Carlshamn', 'Havrefras', 'Rågi', 'Ica', 'Arla', 'Flora', 'Tzay', 'Oumph', 'Plant b\\*tter', 'BreOliv'];
const BRAND_RE = new RegExp('\\s+typ\\s+(?:' + BRANDS.join('|') + ')(?![a-zåäö]).*$');
export function genericName(n) {
  return String(n).replace(BRAND_RE, '').replace(/[®™]/g, '').replace(/^Gryta mormors (\S)/, (_, c) => c.toUpperCase()).replace(/\s*\b(?:mor|far)mors\s+/gi, ' ').replace(/\s{2,}/g, ' ').trim();
}
// → { hits: [food], more: n } – core and own first; FOODS_MORE only when `all` (or no core hit).
const GENERIC = /^(lätt|mellan|normal|standard|fet|mager|rå|kokt|stekt|okokt|färsk|i )/;   // variant labels that are grades, not names
export function searchFoods(state, text, all = false, max = 30) {
  const q = cleanText(text, 40).toLowerCase();
  if (!q) return { hits: [], more: 0 };
  const { core, products, more } = index();
  // Senast använda först (2026-12-08): vid lika träff går en vara som loggats nyligen före.
  const used = new Map(); recent(state, 60).forEach((p, i) => { if (!used.has(p.ref)) used.set(p.ref, i); });
  const age = (f) => Math.min(...f.v.map((v) => used.get(v.ref) ?? 99));
  const rank = (list) => list.map((f) => [score(f, q), f]).filter(([s]) => s > 0)
    .sort((a, b) => b[0] - a[0] || age(a[1]) - age(b[1]) || a[1].name.length - b[1].name.length).map(([, f]) => f);
  // Ordning: egna sökord och produkter, schablon, LV. Schablon och LV visas båda; schablonen först.
  const first = [...rank(ownFoods(state)), ...rank(products), ...rank(core)];
  const alias = state.aliases[q] ? findRef(state, state.aliases[q]) : null;
  if (alias) { const i = first.indexOf(alias); if (i >= 0) first.splice(i, 1); first.unshift(alias); }
  const rest = rank(more);
  // Steg B: rubrik efter träff – sökordet träffar en variants namn i en samlingspost → kopia med hit = variantens index.
  // Inte när sökordet är varans eget namn (2026-12-18: "smör" ger Smör med förval Normal 75 %, inte varianten Smör 80 %).
  const tag = (f) => { if (f.product || f.own || f.v.length < 2) return f; const i = q.length < 3 || GENERIC.test(q) || q === f.name.toLowerCase() ? -1 : f.v.findIndex((v) => v.label.toLowerCase().startsWith(q)); return i >= 0 ? { ...f, hit: i } : f; };
  for (let i = 0; i < first.length; i++) first[i] = tag(first[i]);
  if (all || !first.length) return { hits: [...first, ...rest].slice(0, max), more: 0 };
  return { hits: first.slice(0, max), more: rest.length };
}
// Reglage (2026-12-17) i stället för fasta varianter: fetthalt för färs, mejeri och matfett, och andel nöt för blandfärs.
// fat = [min, max, steg] som i butiken; reglaget visar fetthalten på förpackningen. pts = Livsmedelsverkets poster
// [id, fetthalt på förpackningen, kcal, protein, kolh, uppmätt fett] (test jämför med livsmedelsverket.json och postens namn);
// mellan två poster linjärt, utanför dem fettjustering (9 kcal/g, övrigt lika). other = varianter som inte ligger på skalan
// (Mozzarella, Gräddfil, riktigt smör). Varornas varianter blir snabbval ovanför reglaget (2026-12-18).
export const SLIDE = {
  'Mjölk': { key: 'mj', fat: [0.1, 4.2, 0.1], pts: [[5727, 0.1, 35, 3.6, 4.8, 0], [151, 0.5, 39, 3.6, 4.8, 0.5], [150, 1.5, 47, 3.6, 4.7, 1.5], [123, 3, 60, 3.6, 4.6, 3], [127, 4.2, 70, 3.5, 4.7, 4.2]] },
  'Filmjölk': { key: 'fi', fat: [0.5, 4.2, 0.1], pts: [[120, 0.5, 39, 3.5, 5, 0.5], [130, 1.5, 48, 3.5, 5, 1.5], [114, 3, 57, 3.3, 4.6, 2.8], [2048, 4.2, 68, 3.5, 4.2, 4.1]] },
  'Yoghurt': { key: 'yo', fat: [0.5, 10, 0.5], pts: [[135, 0.5, 39, 3.6, 5, 0.5], [124, 3, 56, 3.4, 4.5, 2.7], [6113, 10, 109, 3.6, 5.2, 8.3]] },
  'Grädde': { key: 'gr', fat: [5, 40, 1], pts: [[1714, 12, 137, 3.1, 4.4, 12], [1717, 15, 162, 3, 4.2, 15], [1716, 27, 264, 2.6, 3.6, 27], [1715, 40, 374, 2.1, 3, 40]] },
  'Crème fraiche': { key: 'cf', fat: [10, 34, 1], pts: [[7139, 13, 138, 2.9, 5.2, 11.9], [1719, 34, 323, 2.3, 3.3, 34]], other: ['Gräddfil 12 %'] },
  'Kvarg': { key: 'kv', fat: [0.2, 10, 0.1], pts: [[3243, 0.2, 64, 10, 5.2, 0.2], [75, 1, 75, 12.7, 3.6, 1], [76, 10, 152, 12.7, 2.9, 10]] },
  'Keso': { key: 'ke', fat: [0.5, 4.5, 0.5], pts: [[70, 4, 100, 13.4, 1.9, 4.3]] },
  'Färskost': { key: 'fa', fat: [3, 30, 1], pts: [[109, 5, 116, 12.2, 4.7, 5.3], [108, 15, 187, 7.8, 3.4, 16], [107, 27, 276, 6.1, 2.4, 27.3]] },
  'Ost': { key: 'os', fat: [10, 38, 1], pts: [[77, 10, 226, 32.4, 1.5, 10], [95, 17, 287, 30.4, 1.7, 17.7], [96, 28, 358, 26.2, 3, 27.1], [97, 31, 392, 25.2, 3.3, 31.2], [80, 38, 420, 19.2, 1, 38.2]], other: ['Mozzarella'] },
  'Kokosmjölk': { key: 'ko', fat: [5, 24, 1], pts: [[1566, 6, 80, 0.6, 3, 7.1], [1590, 24, 239, 2.3, 3.5, 24]] },
  'Havredryck': { key: 'ha', fat: [0.5, 3, 0.1], pts: [[700, 1.5, 48, 1, 7.1, 1.5]] },
  // Matfett (2026-12-18): margarin och matfettsblandningar på skalan; riktigt smör (766 kcal hos Livsmedelsverket) är en egen knapp.
  'Smör': { key: 'sm', fat: [30, 80, 1], pts: [[2472, 30, 295, 0, 0, 33.4], [4663, 40, 386, 0, 1.8, 42.8], [6, 60, 512, 0, 0.5, 57.7], [2190, 75, 670, 0, 0, 75.8], [12, 80, 710, 0.1, 0.4, 80]], other: ['Smör 80 %'] },
  'Majonnäs': { key: 'ma', fat: [25, 80, 1], pts: [[53, 30, 323, 1.5, 10.7, 30.9], [50, 80, 666, 1.3, 5, 72.4]] },
  // Färs: protein linjärt mot fett per djurslag (anpassat till Livsmedelsverkets sju rå färser: nöt 10/15 %, gris 8/15/20 %,
  // blandfärs 70/30 och 50/50 – alla inom 2 kcal och 0,1 g protein), energi = 9·fett + 4·protein. beef null = andel väljs.
  'Nötfärs': { key: 'nf', fat: [3, 25, 1], beef: 100 },
  'Fläskfärs': { key: 'ff', fat: [3, 25, 1], beef: 0 },
  'Blandfärs': { key: 'bf', fat: [3, 25, 1], beef: null },
};
export const MINCE_BEEF = [10, 90];
const r1 = (x) => Math.round(x * 10) / 10;
export function minceN(beef, fat) {
  const b = beef / 100, p = b * (22.24 - 0.19 * fat) + (1 - b) * (19.33 - 0.167 * fat);
  return [Math.round(9 * fat + 4 * p), r1(p), 0, fat];
}
// Näring per 100 g ur Livsmedelsverkets poster vid en fetthalt.
// Näring per 100 g vid en fetthalt på förpackningen: mellan två poster linjärt, utanför fettjustering från närmaste.
export function curveN(pts, fat) {
  const i = pts.findIndex((x) => x[1] >= fat);
  if (i === 0 || i < 0) { const b = pts[i === 0 ? 0 : pts.length - 1], dx = fat - b[1]; return [Math.round(b[2] + dx * 9), b[3], b[4], r1(Math.max(0, b[5] + dx))]; }
  const a = pts[i - 1], b = pts[i], k = (fat - a[1]) / (b[1] - a[1]), iv = (j) => a[j] + (b[j] - a[j]) * k;
  return [Math.round(iv(2)), r1(iv(3)), r1(iv(4)), r1(iv(5))];
}
const MIX_RE = /^b:mix-(\d{1,3})-(\d{1,2})$/, FAT_RE = /^b:fat-([a-z]{2})-(\d{1,2}(?:\.\d)?)$/;
const fatTxt = (f) => String(f).replace('.', ',');
const onStep = (sp, fat) => fat >= sp.fat[0] - 1e-9 && fat <= sp.fat[1] + 1e-9 && Math.abs(Math.round((fat - sp.fat[0]) / sp.fat[2]) * sp.fat[2] - (fat - sp.fat[0])) < 1e-6;
const mixFood = (beef) => (beef === 100 ? 'Nötfärs' : beef === 0 ? 'Fläskfärs' : 'Blandfärs');
// Fetthalten i en variants namn ("Mellan 1,5 %" → 1.5), eller null.
const nominal = (label) => { const m = /(\d+(?:,\d+)?) %$/.exec(label || ''); return m ? Number(m[1].replace(',', '.')) : null; };
// Kärnvaran som ett reglage-ref pekar på, eller null (okänt ref eller utanför skalan).
export function slideFoodOf(ref) {
  const m = MIX_RE.exec(ref);
  if (m) { const beef = +m[1], fat = +m[2]; return onStep(SLIDE['Nötfärs'], fat) && (beef === 0 || beef === 100 || (beef >= MINCE_BEEF[0] && beef <= MINCE_BEEF[1] && beef % 5 === 0)) ? mixFood(beef) : null; }
  const f = FAT_RE.exec(ref), name = f && Object.keys(SLIDE).find((k) => SLIDE[k].key === f[1] && SLIDE[k].pts);
  return name && onStep(SLIDE[name], +f[2]) ? name : null;
}
const refMix = (ref) => { const m = MIX_RE.exec(ref); if (m) return { beef: +m[1], fat: +m[2] }; const f = FAT_RE.exec(ref); return { fat: +f[2] }; };
// Variant för ett reglageläge. Ligger fetthalten på en befintlig variant (t.ex. Mellan 1,5 %) används den, med Livsmedelsverkets
// egna värden; annars ref b:fat-<vara>-<fett> (mejeri) eller b:mix-<nöt>-<fett> (färs) och framräknade värden.
export function slideVariant(food, mix) {
  const sp = SLIDE[food.name], vs = food.v.filter((v) => !v.mix && !(sp.other || []).includes(v.label));
  const same = sp.beef !== null && vs.find((v) => nominal(v.label) === mix.fat);
  if (same) return { ...same, mix: { ...mix } };
  const base = vs[0] || food.v[0], units = { u: base.u, u2: base.u2, d: base.d };
  if (!sp.pts) {
    const beef = sp.beef ?? mix.beef, mixed = beef > 0 && beef < 100;
    return { ...units, label: mixed ? `Nöt ${beef} / gris ${100 - beef}, fett ${mix.fat} %` : `Fett ${mix.fat} %`, ref: `b:mix-${beef}-${mix.fat}`, n: minceN(beef, mix.fat), mix: { beef, fat: mix.fat } };
  }
  return { ...units, label: `Fett ${fatTxt(mix.fat)} %`, ref: `b:fat-${sp.key}-${mix.fat}`, n: curveN(sp.pts, mix.fat), mix: { fat: mix.fat } };
}
// Startläge för reglagen ur en variant: egen blandning, annars fetthalten i namnet (eller värdet, avrundat till steget) och
// andel nöt ur namnet ("Nöt 70 / gris 30"). null = varianten ligger inte på skalan (t.ex. Mozzarella).
export function mixOf(foodName, v) {
  const sp = SLIDE[foodName];
  if (!sp || (sp.other || []).includes(v.label)) return null;
  if (v.mix) return { ...v.mix };
  const [lo, hi, st] = sp.fat, nm = sp.beef === null ? null : nominal(v.label);
  const fat = Math.min(hi, Math.max(lo, r1(Math.round((nm ?? v.n[3]) / st) * st)));
  return sp.pts ? { fat } : { beef: sp.beef ?? Number((/Nöt (\d+)/.exec(v.label) || [])[1] ?? 70), fat };
}
export function findRef(state, ref) {
  const sn = slideFoodOf(ref);
  if (sn) { const f = index().core.find((x) => x.name === sn); return f ? { ...f, v: [slideVariant(f, refMix(ref)), ...f.v] } : null; }
  if (ref.startsWith('u:')) return ownFoods(state).find((f) => f.v[0].ref === ref) || null;
  const { core, products, more } = index();
  if (ref.startsWith('p:')) return products.find((f) => f.v.some((v) => v.ref === ref)) || null;
  const c = core.find((f) => f.v.some((v) => v.ref === ref)); if (c) return c;
  const h = core.find((f) => f.hv.some((v) => v.ref === ref)); if (h) return { ...h, v: [...h.v, ...h.hv] };
  return more.find((f) => f.v[0].ref === ref) || null;
}
// Recently logged (newest first), unique on ref + amount.
// Meal group for Senaste: Lunch and Middag share one list, every other meal has its own.
const MAIN_MEALS = ['lunch', 'middag', 'dinner'];
function mealGroup(state, id) {
  const m = state.meals.find((x) => x.id === id);
  return m && MAIN_MEALS.includes(m.name.trim().toLowerCase()) ? 'main' : id;
}
// meal = meal id: only posts from meals in the same group (no meal = all).
export function recent(state, max = 20, meal = null) {
  const out = [], seen = new Set(), g = meal ? mealGroup(state, meal) : null;
  for (const k of Object.keys(state.log).sort().reverse()) {
    for (const p of [...state.log[k]].reverse()) {
      if (g && mealGroup(state, p.m) !== g) continue;
      const key = p.ref + '|' + (p.g ?? p.q) + (EST_RE.test(p.ref) ? '|' + p.name + '|' + p.n.join(',') : '');
      if (seen.has(key)) continue;
      seen.add(key); out.push(p);
      if (out.length >= max) return out;
    }
  }
  return out;
}

// Senaste (2026-12-06): utfallet (Enligt plan / Fusk + orsak) på måltiden där posten loggades, eller null.
export function pastOutcome(state, postId) {
  for (const k of Object.keys(state.log)) {
    const p = state.log[k].find((x) => x.id === postId);
    if (!p) continue;
    const e = state.habits[k]?.[p.m];
    return e && (e.outcome === 'followed' || e.outcome === 'cheat') ? { outcome: e.outcome, reason: e.outcome === 'cheat' && state.settings.reasons?.some((r) => r.id === e.reason) ? e.reason : undefined } : null;
  }
  return null;
}

/* ---------- Export / import (U5, STANDARD 5) ---------- */
// Text → { data, posts, weights, dishes, first, last, skipped, exported } or { error }. Saves nothing.
export function importText(text) {
  if (typeof text !== 'string' || !text.trim()) return { error: 'Klistra in en exporterad text först.' };
  if (text.length > MAX_IMPORT_CHARS) return { error: 'Texten är för lång (max 2 MB).' };
  let env;
  try { env = JSON.parse(text.replace(/^﻿/, '')); } catch { return { error: 'Texten är inte en giltig export (trasig JSON). Kopiera hela texten igen.' }; }
  if (isObj(env) && env.app === FDT_APP) return importFdt(text);
  if (!isObj(env) || env.app !== EXPORT_APP) return { error: 'Texten kommer inte från Fitness buddy eller Följ planen.' };
  if (env.format !== EXPORT_FORMAT) return { error: 'Okänt exportformat – uppdatera appen och försök igen.' };
  if (!isObj(env.data)) return { error: 'Exporten saknar data.' };
  const data = validate(env.data);
  const rawPosts = isObj(env.data.log) ? Object.values(env.data.log).reduce((n, d) => n + (Array.isArray(d) ? d.length : 0), 0) : 0;
  const posts = Object.values(data.log).reduce((n, d) => n + d.length, 0);
  const keys = [...Object.keys(data.log), ...Object.keys(data.weights)].sort();
  return { data, posts, weights: Object.keys(data.weights).length, dishes: data.dishes.length,
    first: keys[0] ?? null, last: keys[keys.length - 1] ?? null, skipped: Math.max(0, rawPosts - posts),
    exported: typeof env.exported === 'string' && DATE_RE.test(env.exported) ? env.exported : '' };
}

/* ---------- Dishes ---------- */
// Whole recipe: sum of ingredients (n per 100 g × g).
export const dishTotal = (d) => d.items.reduce((a, it) => a.map((x, i) => x + it.n[i] * it.g / 100), [0, 0, 0, 0]);
export function searchDishes(state, text) {
  const q = cleanText(text, 40).toLowerCase();
  return state.dishes.filter((d) => !q || d.name.toLowerCase().includes(q)).sort((a, b) => a.name.localeCompare(b.name, 'sv'));
}

/* ---------- Vanor (follow-diet-tracker's calculations on a view of this state) ---------- */
// The fdt functions read { settings: { slots, successThreshold, weighDay }, days, weighIns, workouts }.
export const habitView = (s) => ({ settings: { ...s.settings, slots: s.meals, weighDay: 1 }, days: s.habits, weighIns: s.weights, workouts: s.workouts });
export const habitDay = (s, k) => dayResult(habitView(s), k);
export const habitStreak = (s, k) => fdtStreak(habitView(s), k);
export const habitWeek = (s, ws) => fdtWeekStats(habitView(s), ws);
export const habitRange = (s, k, n) => rangeRatio(habitView(s), k, n);
export const habitLongest = (s) => longestStreak(habitView(s));

/* ---------- Import from follow-diet-tracker (Följ planen) ---------- */
// Text → { fdt: validated fdt state, meals, sessions, weighIns, first, last, skipped, exported } or { error }. Saves nothing.
function importFdt(text) {
  const r = fdtImportText(text);
  if (r.error) return r;
  return { ...r, fdt: r.data, data: null };
}
// Merges a validated fdt state into a copy of this app's state. Meals are matched by name (Frukost = Frukost);
// unknown meals are added (max 10). This app's own entries win on the same day; fdt fills the rest.
export function mergeFdt(state, f) {
  const s = validate(JSON.parse(JSON.stringify(state)));
  const map = new Map();
  for (const slot of f.settings.slots) {
    let m = s.meals.find((x) => x.name.toLowerCase() === slot.name.toLowerCase());
    if (!m && s.meals.length < 10 && !s.meals.some((x) => x.id === slot.id)) { m = { id: slot.id, name: cleanText(slot.name, 40) || 'Måltid' }; s.meals.push(m); }
    if (m) map.set(slot.id, m.id);
  }
  for (const [k, day] of Object.entries(f.days)) {
    const out = { ...(s.habits[k] || {}) };
    for (const [id, e] of Object.entries(day)) {
      const key = map.get(id) || id;
      if (!(key in out)) out[key] = e;
    }
    s.habits[k] = out;
  }
  for (const [k, w] of Object.entries(f.weighIns)) if (s.weights[k] == null) s.weights[k] = w;
  for (const [k, l] of Object.entries(f.workouts)) if (!s.workouts[k]) s.workouts[k] = l;
  s.settings = habitSettings(f.settings);
  return validate(s);
}

// Utemat (F3, 2026-11-10): tre snabbval när man äter ute och inte vet exakt. n = [kcal, protein, kolhydrater, fett] totalt (≈).
// v0.9 (2026-11-11): grupper Hemmagjort (home), Utemat (out) och Snacks (snack – bara i fusk). g = grupp, label = nivå.
export const QUICK_ADD = [
  { id: 'bf-light', g: 'bf', label: 'Lätt', name: 'Frukost – Lätt', n: [250, 12, 32, 8], ex: '1 smörgås, fil eller yoghurt med müsli, gröt med mjölk, 2 knäcke med ost' },
  { id: 'bf-std', g: 'bf', label: 'Standard', name: 'Frukost – Standard', n: [400, 18, 45, 16], ex: '2 smörgåsar med pålägg och kaffe med mjölk, gröt med mjölk och bär, fil med granola och frukt' },
  { id: 'bf-heavy', g: 'bf', label: 'Tung', name: 'Frukost – Tung', n: [650, 28, 70, 28], ex: 'Äggröra med bacon och bröd, hotellfrukost, 2 smörgåsar med ägg och juice, pannkakor med sylt' },
  { id: 'home-light', g: 'home', label: 'Lätt', name: 'Hemmagjort – Lätt', n: [450, 35, 35, 18], ex: 'Mager fisk/kyckling med grönt, omelett, tonfisksallad, mager färs, soppa, wok med grönsaker' },
  { id: 'home-std', g: 'home', label: 'Standard', name: 'Hemmagjort – Standard', n: [650, 35, 70, 22], ex: 'Köttfärssås med pasta, lax med potatis/sås, kycklinggryta med ris, köttbullar med potatis, fiskgratäng, kalops, curry med ris, thaiwok, pokebowl' },
  { id: 'home-heavy', g: 'home', label: 'Tung', name: 'Hemmagjort – Tung', n: [850, 40, 95, 32], ex: 'Stor portion pasta/färs, hemmagjord burgare m. klyftpotatis, lasagne, carbonara, makaronilåda, fläskpannkaka, schnitzel med pommes' },
  { id: 'out-light', g: 'out', label: 'Lätt', name: 'Utemat – Lätt', n: [700, 30, 75, 30], ex: 'Halv pizza + sallad, burgare utan strips, sushi 10–12 bitar, matig sallad' },
  { id: 'out-std', g: 'out', label: 'Standard', name: 'Utemat – Standard', n: [1000, 40, 105, 45], ex: 'Hel hamburgermeny, dagens lunch, thaimat med ris, kebab i bröd' },
  { id: 'out-heavy', g: 'out', label: 'Tung', name: 'Utemat – Tung', n: [1400, 55, 140, 65], ex: 'Hel pizzeriapizza, kebabtallrik, dubbelburgare med strips, två rätter' },
  { id: 'snack-s', g: 'snack', label: 'Lite', name: 'Snacks – Lite', n: [250, 3, 27, 14], ex: 'En Magnum, en kanelbulle, Marabou 45 g (en rad), lösgodis 60 g, en näve nötter, två kakor' },
  { id: 'snack-m', g: 'snack', label: 'Mellan', name: 'Snacks – Mellan', n: [500, 6, 50, 30], ex: 'Halv chipspåse (175 g), Marabou 100 g, lösgodis 125 g, wienerbröd + läsk, halv glasskartong' },
  { id: 'snack-l', g: 'snack', label: 'Mycket', name: 'Snacks – Mycket', n: [950, 11, 95, 58], ex: 'Hel chipspåse (175 g), Marabou 175 g, lösgodis 250 g, chips + dipp, hel glasskartong' },
];
export const quickById = (ref) => QUICK_ADD.find((x) => 'q:' + x.id === ref);
// Nivåer i fusk styrs av orsaken: Snacks → snack, Utemat → out; i extra fusk annars home, på en måltid annars ingen.
export function quickGroup(reason, extra) {
  if (extra) return 'snack';   // v0.9.1: extra fusk = alltid snacks
  if (reason === 'snacks') return 'snack';
  if (reason === 'out-lunch') return 'out';
  return extra && reason ? 'home' : null;
}
// Fusknivå (v0.9) på måltid/extra `key`: samma nivå igen = ta bort, annan i gruppen = byt. Returnerar true om posten lades till.
export function setLevel(state, day, key, qid, newId) {
  const x = QUICK_ADD.find((o) => o.id === qid);
  if (!x) return false;
  const list = state.log[day] || [], had = list.some((p) => p.m === key && p.ref === 'q:' + x.id);
  const rest = list.filter((p) => !(p.m === key && quickById(p.ref)?.g === x.g));
  if (!had) {
    if (rest.length >= 100) return false;
    rest.push({ id: newId, m: key, ref: 'q:' + x.id, name: x.name, q: 1, n: [...x.n], u: ['st', 1] });
  }
  if (rest.length) state.log[day] = rest; else delete state.log[day];
  return !had;
}
// Tar bort fusknivåer på `key` som inte längre gäller: snacks på en måltid när orsaken inte är Snacks/fusket är borta;
// i extra fusk allt utom gruppen `keep` (null = allt). Utemat på en måltid tas aldrig bort (kan vara enligt plan).
export function dropLevels(state, day, key, keep) {
  const list = state.log[day];
  if (!list) return;
  const extra = key.startsWith('extra-');
  const rest = list.filter((p) => {
    if (p.m !== key) return true;
    const g = quickById(p.ref)?.g;
    if (!g) return true;
    return extra ? g === keep : g !== 'snack' || keep === 'snack';
  });
  if (rest.length) state.log[day] = rest; else delete state.log[day];
}

// Senast loggade post vars ref matchar (F1: förifyll mängd), eller null.
export function lastPost(state, match) {
  for (const k of Object.keys(state.log).sort().reverse()) {
    const list = state.log[k];
    for (let i = list.length - 1; i >= 0; i--) if (match(list[i].ref)) return list[i];
  }
  return null;
}

// F2 (2026-11-10): varje exportfil beskriver sitt format, så att någon annan (eller en AI) kan ändra filen och läsa in den igen.
// Samma regler som validate() ovan – ändras validate(), ändra här och i docs/DATA.md.
export const EXPORT_README = 'Backup från Fitness buddy. Ändra bara inom "data". Fältbeskrivningar i "schema", ett minimalt giltigt exempel i "example" (går att lägga i "data" och läsa in för sig). Ogiltiga poster hoppas över vid import, inget kraschar. Datum: ÅÅÅÅ-MM-DD. Näringsvärden n = [kcal, protein g, kolhydrater g, fett g]. id: A–Z a–z 0–9 _ -, högst 40 tecken.';
export const EXPORT_SCHEMA = {
  version: 'tal, 1',
  goals: 'lista { from: datum, kcal?: 500–10000, prot?: 10–500, kolh?: 10–1000 }, sorteras på from, mål utan kcal = inget kalorimål från det datumet, max 100',
  meals: 'lista { id, name ≤ 60 tecken, opt?: true = valfri (krävs inte för att dagen ska räknas i statistiken) }, 1–10 st',
  log: 'objekt datum → lista av poster, max 100 poster per dag och 3650 dagar',
  'post (vara)': '{ id, m: måltids-id, ref: "l:<livsmedel>" | "b:<beräknad>" | "u:<egen produkt-id>" | "p:<schablon-id>", name, g: gram 0–10000, n: per 100 g (kcal ≤ 950, övriga ≤ 105 var och tillsammans), u?: [mått, antal] }',
  'post (rätt)': '{ id, m, ref: "r:<rätt-id>", name, q: andel av satsen 0,0001–50, n: totalt för andelen (kcal ≤ 20000, gram ≤ 2000), u?: ["port." | "av satsen" | "g", mängd] }',
  'post (snabbval)': '{ id, m: måltids-id eller "extra-<n>" (extra fusk), ref: "q:<id i snabbval>", name, q: antal, n: totalt, u?: ["st", antal] }',
  'post (egen uppskattning)': '{ id, m, ref: "q:est-bf" | "q:est-home" | "q:est-out", name ≤ 60 tecken, q: 1, n: [kcal 1–5000, protein, kolh, fett 0–500 g], u?: ["st", 1] }',
  dishes: 'lista { id, name, portions: 1–50, items: [{ ref, name, g, n per 100 g }] (max 50), cooked?: färdig vikt i gram 1–20000 }, max 500',
  foods: 'lista { id, name, n per 100 g, u?: [mått, gram per mått] }, egna produkter, max 1000',
  aliases: 'objekt sökord (gemener, ≤ 40 tecken) → ref, max 1000',
  weights: 'objekt datum → kg 20–400 (en decimal)',
  wstart: 'valfritt datum för startvägningen (en vägning i weights); Dag, Vecka och Månad visar ändringen sedan dess',
  wgoal: 'valfritt { target: målvikt kg 20–400, date: datum } eller { target, rate: kg per vecka 0,05–4 } eller { rate } (gå ner rate kg/vecka utan målvikt) eller { pct, target? } (takt i % av nuvarande vikt per vecka, 0,05–1) eller { target } (målvikt utan datum: prognos visas, kaloriråd på 0,5 %/v); appen tillåter högst 1 % av kroppsvikten per vecka',
  habits: 'objekt datum → { måltids-id | "extra-<n>": { outcome: "followed" | "cheat" | "skipped", reason?: orsaks-id, note?: ≤ 140 tecken } }',
  workouts: 'objekt datum → lista { types: [passtyp-id], km?, sec? }',
  settings: '{ reasons: [{ id, name }], successThreshold: 0,5–1, planText ≤ 300, workoutTypes: [{ id, name, kind: "gym" | "cardio" }], workoutGoal, gymGoal, cardioGoal }',
  layout: '{ today | week | trend | history: { order: [kort-id], hidden: [kort-id] } }, okända kort-id ignoreras',
  backup: '{ remind: "week" | "month" | "off", last?: datum, asked?: datum }',
  snabbval: QUICK_ADD.map((x) => `${x.id}: ${x.name}, ≈ ${x.n[0]} kcal`).join('; '),
};
export const EXPORT_EXAMPLE = {
  version: 1,
  goals: [{ from: '2026-11-01' }],
  meals: [{ id: 'm1', name: 'Frukost' }, { id: 'm2', name: 'Lunch' }],
  log: { '2026-11-10': [
    { id: 'p1', m: 'm1', ref: 'u:f1', name: 'Proteinbar X', g: 55, n: [380, 30, 35, 12], u: ['st', 1] },
    { id: 'p2', m: 'm2', ref: 'r:d1', name: 'Chili con carne', q: 0.2, n: [410, 32, 30, 16], u: ['av satsen', 0.2] },
    { id: 'p3', m: 'm2', ref: 'q:out-std', name: 'Utemat – Standard', q: 1, n: [1000, 40, 105, 45], u: ['st', 1] },
  ] },
  dishes: [{ id: 'd1', name: 'Chili con carne', portions: 5, items: [{ ref: 'u:f1', name: 'Proteinbar X', g: 500, n: [380, 30, 35, 12] }] }],
  foods: [{ id: 'f1', name: 'Proteinbar X', n: [380, 30, 35, 12], u: ['st', 55] }],
  aliases: { bar: 'u:f1' },
  weights: { '2026-11-10': 113 },
  wgoal: { target: 105, date: '2027-05-01' },
  habits: { '2026-11-10': { m1: { outcome: 'followed' }, m2: { outcome: 'cheat', reason: 'out-lunch', note: 'Jobbmiddag' } } },
  workouts: { '2026-11-10': [{ types: ['push', 'pull'] }] },
  layout: { week: { order: ['weight', 'habits', 'days', 'training'], hidden: [] } },
  backup: { remind: 'month', last: '2026-11-10' },
};
export function exportText(state, today) {
  const J = JSON.stringify;
  return `{\n "app": ${J(EXPORT_APP)},\n "format": ${EXPORT_FORMAT},\n "exported": ${J(today)},\n "appVersion": ${J(globalThis.APP_VERSION ?? null)},\n` +
    ` "readme": ${J(EXPORT_README)},\n "schema": ${J(EXPORT_SCHEMA, null, 1).replace(/\n/g, '\n ')},\n "example": ${J(EXPORT_EXAMPLE)},\n "data": ${J(state)}\n}\n`;
}
