// Livsmedelsdata (2026-12-17, ersätter PowerShell-skripten build-data.ps1, data.ps1, test-maltider.ps1, test-data.ps1,
// tests/schabloner.ps1, tests/app-data.ps1, compare-schabloner.ps1, lv-varianter.ps1). Bara Node, inga beroenden, inga nätverksanrop.
//   node tools/data.mjs            bygger data/foods.js (+ data/byggt/karna.json, kandidater.csv) och kör alla datatester
//   node tools/data.mjs --check    bygger i minnet: fel om data/foods.js inte är det byggda (handändrad eller inte ombyggd)
//   node tools/data.mjs --full     som utan flagga, men visar alla rader
//   node tools/data.mjs jamfor     schabloner mot referenser → tools/data/jämförelse.csv (förr compare-schabloner.ps1)
//   node tools/data.mjs lv <ord>   Livsmedelsverkets rader som innehåller ordet (förr lv-varianter.ps1)
// Testerna (samma regler och toleranser som PowerShell-versionen):
//   1 bygg: varugrupper.csv och matt.csv mot Livsmedelsverket (saknade poster, okända mått, högst 5 varianter)
//   2 data/test/test-maltider.csv  30 rätter med allmänna standardvärden per ingrediens, ±10 % kcal per portion
//   3 data/test/test-dag.csv       en hel dag på samma sätt, ±10 %
//   4 data/test/test-ratter.csv    typiska recept mot Livsmedelsverkets färdiga rätter, kcal/100 g ±20 %
//   5 data/test/test-ratter50.csv  61 blandade rätter med grova standardvärden, ±20 %
//   6 tools/data/schabloner.csv    schabloner mot referenser (format, sökord, märken, makron, densitet …)
//   7 tools/data/scenarier.csv + recept.csv  loggningar som användaren gör (sökord → träff, mängd + enhet → kcal)
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import vm from 'node:vm';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const P = (...a) => join(ROOT, ...a);
const read = (f) => readFileSync(f, 'utf8').replace(/^\uFEFF/, '');

// ---- hjälpare (PowerShell-semantik där den spelar roll) ----
// CSV med semikolon, första raden rubriker (som Import-Csv; filerna har inga citattecken). Saknade kolumner = ''.
export function csv(file) {
  const lines = read(file).split(/\r?\n/).filter((l) => l !== '');
  const head = lines[0].split(';');
  return lines.slice(1).map((l) => { const c = l.split(';'), o = {}; head.forEach((h, i) => { o[h] = c[i] ?? ''; }); return o; });
}
const lc = (s) => String(s ?? '').toLowerCase();
// Math.Round i .NET: till jämnt vid exakt halva (banker's rounding).
export function round(x, d = 0) {
  const m = 10 ** d, y = x * m, f = Math.floor(y), r = y - f;
  const e = 1e-9 * Math.max(1, Math.abs(y));
  const v = Math.abs(r - 0.5) < e ? (f % 2 === 0 ? f : f + 1) : Math.round(y);
  return v / m;
}
const num = (s) => { const t = String(s ?? '').trim(); return t === '' ? null : Number(t.replace(',', '.')); };
const isNum = (s) => /^\s*[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?\s*$/.test(String(s ?? '').replace(',', '.')) && num(s) >= 0;
// Grupp efter kolumn som Group-Object i Windows PowerShell: skiftlägesokänslig, i ordningen de först förekommer.
function group(rows, key) {
  const m = new Map();
  for (const r of rows) { const k = lc(r[key]); if (!m.has(k)) m.set(k, { name: r[key], group: [] }); m.get(k).group.push(r); }
  return [...m.values()];
}
const uniq = (a) => [...new Set(a)];
const W = '[^\\p{L}\\p{M}\\p{N}\\p{Pc}]';   // \W som i .NET (Unicode)
const wordRe = (alt) => new RegExp(`(^|${W})(${alt})(${W}|$)`, 'iu');
const like = (s, pat) => new RegExp('^' + pat.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$', 'is').test(s);
const N = (x) => (x == null ? '0' : String(Number(x)));
const Dn = (s) => String(num(s));
const Js = (s) => '"' + String(s ?? '').replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"';
const LV = () => JSON.parse(read(P('data/indata/livsmedelsverket.json')));

// ---- 1. bygg ----
export function build() {
  const db = LV(), all = db.livsmedel, out = [], fel = [];
  const byName = new Map(); for (const x of all) byName.set(lc(x.namn.trim()), x);
  const bort = /rätt|Sås i|Soppa|Dessert|pizza|Barnmat|Choklad|Bageriprodukter|Godis|Glass|Cerealierätter|Matpaj|Smörgås/i;
  const kand = all.filter((x) => !bort.test(x.grupp) && !/hemlagad|restaurang|smaksatt|m\. socker/i.test(x.namn));
  const varor = new Map();
  for (const r of csv(P('data/indata/varugrupper.csv'))) {
    if (!varor.has(r.vara)) varor.set(r.vara, { vara: r.vara, sok: [], varianter: [] });
    const v = varor.get(r.vara);
    if (r.sokord) v.sok.push(...r.sokord.split(',').map((w) => w.trim().toLowerCase()));
    let hit = null; const ln = r.lmv_namn;
    if (ln.startsWith('=')) {
      // Beräknad variant: '=mål-fett|post A|post B' linjärt efter fetthalt; '=mål-fett|post A' fettjustering (9 kcal/g)
      const pp = ln.slice(1).split('|'), mal = Number(pp[0].replace(',', '.'));
      const a = byName.get(lc(pp[1].trim())), b = pp.length > 2 ? byName.get(lc(pp[2].trim())) : null;
      if (a && pp.length === 2) hit = { id: `b${a.id}-${mal}`, namn: `Fettjusterad: ${a.namn}`, beraknad: true, kcal: round(a.kcal - (a.fett - mal) * 9), prot: a.prot, kolh: a.kolh, fett: mal };
      else if (a && b) {
        const k = (mal - a.fett) / (b.fett - a.fett), iv = (x, y) => round(x + (y - x) * k, 1);
        hit = { id: `b${a.id}-${b.id}-${mal}`, namn: `Beräknad ur: ${a.namn} + ${b.namn}`, beraknad: true, kcal: round(iv(a.kcal, b.kcal)), prot: iv(a.prot, b.prot), kolh: iv(a.kolh, b.kolh), fett: mal };
      }
      if (hit) out.push(`  = ${r.vara} / ${r.etikett} -> ${hit.kcal} kcal, ${hit.prot} prot, ${hit.fett} fett`);
    } else if (ln.startsWith('~')) { const re = new RegExp(ln.slice(1), 'iu'); hit = all.find((x) => re.test(x.namn)) || null; }
    else if (ln) hit = byName.get(lc(ln.trim())) || null;
    if (!hit) {
      const q = ln ? ln.replace(/^[~^]+/, '').split(' ')[0] : r.vara;
      const f = kand.filter((x) => like(x.namn, `${q} *`)).slice(0, 6).map((x) => x.namn);
      fel.push(`SAKNAS: ${r.vara} / ${r.etikett} -> '${ln}'. Kandidater: ${f.join(' | ')}`);
      continue;
    }
    if (ln.startsWith('~')) out.push(`  ~ ${r.vara} / ${r.etikett} -> ${hit.namn} (${hit.kcal})`);
    v.varianter.push({ etikett: r.etikett, exempel: r.exempel, id: hit.id, lmv: hit.namn, dold: !!r.dold, beraknad: !!hit.beraknad, kcal: hit.kcal, prot: hit.prot, kolh: hit.kolh, fett: hit.fett });
  }
  // Mått (styckvikt, dl, msk) – egna uppskattningar. Tom variant = alla varianter; första måttet = u, andra = u2.
  // Ett andra mått med samma enhet som det första hoppas över (2026-12-17: annars två "skiva" på Mjuk kaka).
  for (const m of csv(P('data/indata/matt.csv'))) {
    const v = [...varor.values()].find((x) => lc(x.vara) === lc(m.vara));
    if (!v) { fel.push(`MÅTT: okänd vara '${m.vara}'`); continue; }
    const traff = v.varianter.filter((x) => !m.variant || lc(x.etikett) === lc(m.variant));
    if (!traff.length) { fel.push(`MÅTT: okänd variant '${m.vara} / ${m.variant}'`); continue; }
    for (const x of traff) {
      if (!x.matt) x.matt = { e: m.enhet, g: Number(m.gram), d: m.densitet };
      else if (!x.matt2 && lc(x.matt.e) !== lc(m.enhet)) x.matt2 = { e: m.enhet, g: Number(m.gram) };
    }
  }
  const over = [...varor.values()].filter((v) => v.varianter.length > 5).map((v) => v.vara);
  // Som i PowerShell-versionen en varning, inget fel (Bröd har 6 sedan Hamburgerbröd lades till).
  if (over.length) out.push(`VARNING: fler än 5 varianter: ${over.join(', ')}`);
  const karna = { kalla: db.meta, varor: [...varor.values()] };

  // Kandidater till Excel (fetthalt och tillagning utlästa ur namnet)
  const iKarna = new Map(); for (const v of varor.values()) for (const x of v.varianter) iKarna.set(String(x.id), v.vara);
  const q = (s) => '"' + String(s ?? '').replace(/"/g, '""') + '"';
  const kandCsv = ['\uFEFF' + ['id', 'namn', 'grupp', 'kcal', 'prot', 'kolh', 'fett', 'fetthalt', 'tillagning', 'i_karna', 'ta_med', 'vardagsnamn'].map(q).join(';'),
    ...kand.map((x) => { const m = /fett (ca )?(\d+(,\d+)?)\s?%/i.exec(x.namn);
      const till = new RegExp(`(^|${W})(rå|okokt)(${W}|$)`, 'iu').test(x.namn) ? 'rå' : /kokt|stekt|ugnsstekt|grillad|bakad/i.test(x.namn) ? 'tillagad' : '';
      return [x.id, x.namn, x.grupp, x.kcal, x.prot, x.kolh, x.fett, m ? m[2] : '', till, iKarna.get(String(x.id)) ?? '', '', ''].map(q).join(';'); })].join('\r\n') + '\r\n';

  // foods.js för appen: kärna (med varianter) + övriga råvaror (skarpare filter, ej redan i kärnan) + schabloner
  const skarp = /hemlagad|restaurang|tillagad på|värmd|smaksatt|sötningsm|m\. socker|m\. sås|m\. dressing|Barnmat|konc\. drickf|typ .*(burgare|nugget)/i;
  const bortGrupp = /Kötträtt|Fisk- och skaldjursrätt|Grönsaksrätt|Potatisrätt|Baljväxträtt|Äggrätt|Soppa|Sås i|Dessert|Matpaj|pizza|Cerealierätter|Bageriprodukter|Choklad|Godis|Glass|Alkohol|Kosttillskott|Barn|Snacks|Sylt|Smörgås|Sallad/i;
  const ovr = kand.filter((x) => !iKarna.has(String(x.id)) && !skarp.test(x.namn) && !bortGrupp.test(x.grupp));
  const L = [];
  L.push(`// Genererad av tools/data.mjs – redigera inte. Källa: Livsmedelsverkets livsmedelsdatabas (hämtad ${db.meta.hamtad}). Värden per 100 g: [kcal, protein, kolhydrater, fett].`);
  L.push(`const FOODS_SOURCE = { name: 'Livsmedelsverkets livsmedelsdatabas', fetched: '${db.meta.hamtad}' };`);
  L.push('const FOODS_CORE = [');
  for (const v of varor.values()) {
    const vs = v.varianter.map((x) => `{l:${Js(x.etikett)}${x.exempel ? `,ex:${Js(x.exempel)}` : ''},id:${Js(String(x.id))},n:[${N(x.kcal)},${N(x.prot)},${N(x.kolh)},${N(x.fett)}]`
      + `${x.beraknad ? ',calc:1' : ''}${x.dold ? ',hide:1' : ''}${x.matt2 ? `,u2:[${Js(x.matt2.e)},${N(x.matt2.g)}]` : ''}`
      + `${x.matt ? `,u:[${Js(x.matt.e)},${N(x.matt.g)}]${x.matt.d ? `,d:${Dn(x.matt.d)}` : ''}` : ''}}`).join(',');
    L.push(`{name:${Js(v.vara)},q:[${uniq(v.sok).map(Js).join(',')}],v:[${vs}]},`);
  }
  L.push('];', 'const FOODS_MORE = [');
  for (const x of ovr) L.push(`[${x.id},${Js(x.namn.trim())},${N(x.kcal)},${N(x.prot)},${N(x.kolh)},${N(x.fett)}],`);
  L.push('];');
  // Schabloner: tools/data/schabloner.csv → FOODS_PRODUCTS, en post per namn, val som varianter, ref p:<id>. Enhet g visas som portion.
  L.push('const FOODS_PRODUCTS = [');
  for (const g of group(csv(P('tools/data/schabloner.csv')), 'namn')) {
    const r0 = g.group[0], qw = uniq(r0['sökord'].split(',').map((w) => w.trim().toLowerCase()).filter(Boolean));
    const vs = g.group.map((s) => `{l:${Js(s.val)},id:${Js(s.id)},n:[${Dn(s.kcal)},${Dn(s.P)},${Dn(s.K)},${Dn(s.F)}],u:[${Js(lc(s.enhet) === 'g' ? 'portion' : s.enhet)},${Dn(s.g_per_enhet)}]${s.densitet ? `,d:${Dn(s.densitet)}` : ''}}`).join(',');
    L.push(`{name:${Js(r0.namn)},sub:${Js(r0.undertext)},q:[${qw.map(Js).join(',')}],v:[${vs}]},`);
  }
  L.push('];');
  const foodsJs = L.join('\n') + '\n';
  out.push(`foods.js: kärna ${varor.size} | övriga ${ovr.length} | ${Math.round(Buffer.byteLength(foodsJs) / 1024)} KB`);
  out.push(`Totalt ${all.length} | efter filter ${kand.length} | kärnvaror ${varor.size} med ${karna.varor.reduce((a, v) => a + v.varianter.length, 0)} varianter | saknas ${fel.length}`);
  return { karna, foodsJs, kandCsv, fel, out };
}

// ---- gemensamt för testerna: varianter (karna) och Livsmedelsverket per id ----
function lookups(karna) {
  const byId = new Map(LV().livsmedel.map((x) => [String(x.id), x]));
  const idx = new Map(); for (const v of karna.varor) for (const x of v.varianter) idx.set(lc(`${v.vara}|${x.etikett}`), x);
  return { byId, idx };
}
const NUT = ['kcal', 'prot', 'kolh', 'fett'];
// Utskrift som .NET (N0/N1): talets exakta värde avrundat till d decimaler, exakt halva till jämnt (22,25 → 22,2; 0,45 → 0,5).
const fix = (x, d) => {
  const [ip, fp] = Math.abs(x).toFixed(60).split('.'), rest = fp.slice(d);
  let n = BigInt(ip + fp.slice(0, d));
  if (rest[0] > '5' || (rest[0] === '5' && (/[1-9]/.test(rest.slice(1)) || n % 2n === 1n))) n += 1n;
  const t = n.toString().padStart(d + 1, '0'), out = d ? `${t.slice(0, -d)}.${t.slice(-d)}` : t;
  return (x < 0 && /[1-9]/.test(out) ? '-' : '') + out;
};
const f0 = (x) => fix(x, 0), f1 = (x) => fix(x, 1);
// Som .NET "+0.0;-0.0": ett negativt tal som avrundas till noll får +.
const pct = (x, d = 1) => { const t = fix(Math.abs(x), d); return (x < 0 && /[1-9]/.test(t) ? '-' : '+') + t; };
const dstr = (x) => (Object.is(x, -0) ? '-0' : String(x));   // .NET skriver -0

// 2, 3, 5: allmän uppskattning (est_*) mot databanken per portion
export function maltider(karna, fil = 'test-maltider.csv', tol = 10) {
  const { byId, idx } = lookups(karna), out = []; let fel = 0, sumE = 0, sumD = 0;
  for (const g of group(csv(P('data/test', fil)), 'ratt')) {
    const e = { kcal: 0, prot: 0, kolh: 0, fett: 0 }, d = { kcal: 0, prot: 0, kolh: 0, fett: 0 };
    for (const r of g.group) {
      const f = Number(r.gram) / 100;
      e.kcal += Number(r.est_kcal) * f; e.prot += Number(r.est_p) * f; e.kolh += Number(r.est_k) * f; e.fett += Number(r.est_f) * f;
      const x = r.db === '-' ? { kcal: 0, prot: 0, kolh: 0, fett: 0 } : like(r.db, 'lmv:*') ? byId.get(r.db.slice(4)) : idx.get(lc(r.db));
      if (!x) { out.push(`SAKNAS i databanken: ${r.db}`); fel++; continue; }
      for (const n of NUT) d[n] += Number(x[n]) * f;
    }
    const p = Number(g.group[0].portioner); sumE += e.kcal / p; sumD += d.kcal / p;
    const diff = (d.kcal - e.kcal) / e.kcal * 100, ok = Math.abs(diff) <= tol; if (!ok) fel++;
    out.push(`${g.name} (${p} port)`, `  Uppskattning: ${f0(e.kcal / p)} kcal  P ${f1(e.prot / p)}  K ${f1(e.kolh / p)}  F ${f1(e.fett / p)}`,
      `  Databanken:   ${f0(d.kcal / p)} kcal  P ${f1(d.prot / p)}  K ${f1(d.kolh / p)}  F ${f1(d.fett / p)}   ${pct(diff)}%  ${ok ? 'OK' : 'AVVIKER'}`);
  }
  out.push(`Summa (1 portion av varje): uppskattning ${f0(sumE)} kcal, databanken ${f0(sumD)} kcal`);
  return { fel, out, sum: `Tolerans ±${tol} % kcal per portion. Avvikelser: ${fel}` };
}

// 4: typiska recept mot Livsmedelsverkets färdiga rätter (kcal/100 g)
// Kända avvikelser: vattnet som kokar bort finns i Livsmedelsverkets färdiga rätt men inte i vårt recept (råvikt).
const KANDA = ['Spagetti och köttfärssås', 'Kycklinggryta med grädde'];
export function ratter(karna, tol = 20) {
  const { byId, idx } = lookups(karna), out = []; let fel = 0;
  for (const g of group(csv(P('data/test/test-ratter.csv')), 'ratt')) {
    const t = { g: 0, kcal: 0, prot: 0, kolh: 0, fett: 0 };
    for (const r of g.group) {
      const x = lc(r.vara) === 'vatten' ? { kcal: 0, prot: 0, kolh: 0, fett: 0 } : like(r.variant, 'lmv:*') ? byId.get(r.variant.slice(4)) : idx.get(lc(`${r.vara}|${r.variant}`));
      if (!x) { out.push(`SAKNAS: ${g.name}: ${r.vara} / ${r.variant}`); fel++; continue; }
      const f = Number(r.gram) / 100; t.g += Number(r.gram);
      for (const n of NUT) t[n] += Number(x[n]) * f;
    }
    const per = Object.fromEntries(NUT.map((n) => [n, t[n] / t.g * 100])), lv = byId.get(String(g.group[0].lmv_ratt));
    const diff = (per.kcal - lv.kcal) / lv.kcal * 100, ok = Math.abs(diff) <= tol, known = !ok && KANDA.some((k) => lc(k) === lc(g.name));
    if (!ok && !known) fel++;
    out.push(`${g.name.padEnd(28)} ${[per.kcal, per.prot, per.kolh, per.fett].map((x, k) => (k ? f1 : f0)(x)).join('/').padStart(15)} ${[lv.kcal, lv.prot, lv.kolh, lv.fett].map((x, k) => (k ? f1 : f0)(x)).join('/').padStart(15)} ${(pct(diff, 0) + '%').padStart(7)}  ${ok ? 'OK' : known ? 'KÄND (vattenförlust)' : 'AVVIKER'}`);
  }
  return { fel, out, sum: `Tolerans ±${tol} % på kcal/100 g. Avvikelser: ${fel}` };
}

// Schabloner mot referenser per portion (förr compare-schabloner.ps1). Rader per schablon + detaljrader.
export function jamfor(tol = 10, maxKcal = 100) {
  const sch = csv(P('tools/data/schabloner.csv')), ref = csv(P('tools/data/referens.csv')), sum = [], detail = [];
  const median = (a) => { const s = [...a].sort((x, y) => x - y), n = s.length; return !n ? null : n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
  for (const s of sch) {
    const g = num(s.g_per_enhet), skcal = num(s.kcal) * g / 100, rs = ref.filter((r) => lc(r.schablon_id) === lc(s.id)), port = [];
    for (const r of rs) {
      const pg = num(r.portion_g) ?? g, pk = num(r.kcal) * pg / 100; port.push(pk);
      detail.push({ schablon_id: s.id, referens: r.namn, portion_g: pg, portion_kcal: round(pk), schablon_kcal: round(skcal), diff_kcal: round(pk - skcal), 'säker': r['säker'], 'källa': r['källa'] });
    }
    const grams = rs.map((r) => num(r.portion_g)).filter((x) => x != null), med = median(port);
    const medDiff = med ? (skcal - med) / med * 100 : null, maxAbs = port.length ? Math.max(...port.map((x) => Math.abs(x - skcal))) : null;
    const gOk = !grams.length || (g >= Math.min(...grams) && g <= Math.max(...grams));
    const mOk = med == null || (Math.abs(medDiff ?? 0) <= tol && maxAbs <= maxKcal);
    sum.push({ id: s.id, namn: s.namn + (s.val ? ` (${s.val})` : ''), refs: rs.length, schablon_kcal: round(skcal), median_kcal: med != null ? round(med) : '', diff_pct: medDiff != null ? round(medDiff, 1) : '',
      max_avvik_kcal: maxAbs != null ? round(maxAbs) : '', g_ok: gOk, median_ok: mOk, status: gOk && mOk ? 'OK' : 'VARNING', 'föreslaget_kcal_100g': med && g ? round(med / g * 100) : '' });
  }
  return { sum, detail };
}

// 6: schabloner.csv och referens.csv (1 format, 2 sökord, 3 enhet/densitet, 4 märken, 5 makron, 6 antal referenser,
// 7 g per enhet (varning), 8 median (varning), 9 val, 10 densitet, A1 FOODS_PRODUCTS = schabloner.csv)
export function schabloner(foodsJs) {
  const out = []; let fel = 0, varn = 0;
  const F = (t) => { out.push(`AVVIKER: ${t}`); fel++; }, V = (t) => { out.push(`VARNING: ${t}`); varn++; };
  const d = P('tools/data'), header = (f) => read(f).split(/\r?\n/)[0];
  if (header(join(d, 'schabloner.csv')) !== 'id;typ;namn;val;undertext;sökord;enhet;g_per_enhet;densitet;kcal;P;K;F;källa') F('schabloner.csv: fel kolumner');
  if (header(join(d, 'referens.csv')) !== 'schablon_id;namn;kcal;P;K;F;portion_g;källa;säker') F('referens.csv: fel kolumner');
  const sch = csv(join(d, 'schabloner.csv')), ref = csv(join(d, 'referens.csv')), ids = new Map();
  for (const s of sch) {
    if (!s.id || ids.has(lc(s.id))) F(`schablon-id saknas/dubblett: '${s.id}'`); ids.set(lc(s.id), s);
    if (!['produkt', 'rätt'].includes(lc(s.typ))) F(`${s.id}: typ '${s.typ}'`);
    if (!s.namn) F(`${s.id}: namn saknas`);
    for (const c of ['g_per_enhet', 'kcal', 'P', 'K', 'F']) if (!isNum(s[c])) F(`${s.id}: ${c} '${s[c]}' är inte ett tal`);
    if (s.densitet && !isNum(s.densitet)) F(`${s.id}: densitet '${s.densitet}'`);
    if (isNum(s.g_per_enhet) && num(s.g_per_enhet) <= 0) F(`${s.id}: g_per_enhet måste vara > 0`);
  }
  for (const r of ref) {
    if (!ids.has(lc(r.schablon_id))) F(`referens '${r.namn}': okänt schablon_id '${r.schablon_id}'`);
    for (const c of ['kcal', 'P', 'K', 'F']) if (!isNum(r[c])) F(`referens '${r.namn}': ${c} '${r[c]}'`);
    if (r.portion_g && !isNum(r.portion_g)) F(`referens '${r.namn}': portion_g '${r.portion_g}'`);
    if (!['ja', 'nej'].includes(lc(r['säker']))) F(`referens '${r.namn}': säker måste vara ja/nej`);
  }
  // 2 sökord: inga dubbletter, ingen krock med FOODS_CORE
  const st = foodsJs.indexOf('const FOODS_CORE'), coreJs = foodsJs.slice(st, foodsJs.indexOf('];', st)), core = new Set();
  for (const m of coreJs.matchAll(/q:\[([^\]]*)\]/g)) for (const w of m[1].matchAll(/"([^"]*)"/g)) core.add(lc(w[1]));
  if (core.size < 50) F(`FOODS_CORE-sökord kunde inte läsas (${core.size})`);
  const seen = new Map();
  for (const s of sch) {
    const own = new Set();
    for (const w of s['sökord'].split(',').map((x) => x.trim().toLowerCase()).filter(Boolean)) {
      if (own.has(w)) F(`${s.id}: sökord '${w}' två gånger`); own.add(w);
      if (seen.has(w) && lc(ids.get(lc(seen.get(w)))?.namn) !== lc(s.namn)) F(`sökord '${w}' i både ${seen.get(w)} och ${s.id}`); seen.set(w, s.id);
      if (core.has(w)) F(`${s.id}: sökord '${w}' krockar med FOODS_CORE`);
    }
  }
  // 3 enhet tillåten; flytande har densitet
  for (const s of sch) {
    if (!['g', 'ml', 'st', 'skiva', 'bit', 'dl', 'glas', 'kopp', 'tsk'].includes(lc(s.enhet))) F(`${s.id}: enhet '${s.enhet}' inte tillåten`);
    else if (['ml', 'glas', 'kopp'].includes(lc(s.enhet)) && !s.densitet) F(`${s.id}: flytande (${s.enhet}) utan densitet`);
  }
  // 4 märken: första ordet i en förpackningsreferens får inte stå i namn/undertext
  const marken = uniq(ref.filter((r) => /^förpackning/i.test(r['källa'])).map((r) => r.namn.trim().split(/\s+/)[0]).filter((m) => m.length >= 3));
  for (const s of sch) for (const m of marken) if (wordRe(m.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).test(`${s.namn} ${s.undertext}`)) F(`${s.id}: märket '${m}' i namn/undertext`);
  // 5 makron: 4P+4K+9F inom 10 % av kcal (alkohol undantas)
  for (const s of sch) {
    if (wordRe('öl|vin').test(`${s.namn} ${s.val}`)) continue;
    if (![s.kcal, s.P, s.K, s.F].every(isNum)) continue;
    const k = num(s.kcal), c = 4 * num(s.P) + 4 * num(s.K) + 9 * num(s.F);
    if (k > 0 && Math.abs(c - k) / k > 0.10) F(`${s.id}: makron ger ${Math.round(c)} kcal, angivet ${k}`);
  }
  // 6 minst 4 referenser per produktval, 2 per rätt
  for (const s of sch) { const n = ref.filter((r) => lc(r.schablon_id) === lc(s.id)).length, min = lc(s.typ) === 'produkt' ? 4 : 2; if (n < min) F(`${s.id}: ${n} referenser, minst ${min}`); }
  // 9 fler än ett val bara för läsk och öl/vin
  for (const g of group(sch, 'namn')) if (g.group.length > 1 && !/^(läsk|öl)/i.test(g.name)) F(`${g.name}: ${g.group.length} val, bara läsk och öl/vin får ha flera`);
  // 7, 8 varningar via jämförelsen (bara när formatet är rätt)
  if (!fel) for (const r of jamfor().sum) {
    if (!r.g_ok) V(`${r.id}: g per enhet utanför referensernas min–max`);
    if (!r.median_ok) V(`${r.id}: median ${r.median_kcal} kcal mot ${r.schablon_kcal} (${dstr(r.diff_pct)} %), max avvikelse ${r.max_avvik_kcal} kcal`);
  }
  // A1 FOODS_PRODUCTS i foods.js stämmer med schabloner.csv (id, namn, kcal, gram per enhet – ingen handändring)
  const ps = foodsJs.indexOf('const FOODS_PRODUCTS');
  if (ps < 0) F('FOODS_PRODUCTS saknas i foods.js – kör node tools/data.mjs');
  else {
    const pjs = foodsJs.slice(ps, foodsJs.indexOf('];', ps));
    const got = [...pjs.matchAll(/\{l:"[^"]*",id:"([^"]+)",n:\[([^,\]]+),[^\]]*\],u:\["[^"]+",([^\]]+)\](,d:[^}]+)?\}/g)].map((m) => lc(`${m[1]}|${m[2]}|${m[3]}`));
    const want = sch.map((s) => lc(`${s.id}|${num(s.kcal)}|${num(s.g_per_enhet)}`));
    const diff = [...want.filter((x) => !got.includes(x)), ...got.filter((x) => !want.includes(x))];
    if (diff.length || got.length !== want.length) F(`FOODS_PRODUCTS skiljer sig från schabloner.csv: ${diff.slice(0, 3).join(', ')}`);
    for (const g of group(sch, 'namn')) if (!pjs.toLowerCase().includes(lc(`{name:"${g.name}"`))) F(`FOODS_PRODUCTS saknar ${g.name}`);
  }
  // 10 densitet: varje flytande vara (schabloner.csv och data/indata/matt.csv) har referens i densitet.csv, inom 3 %
  const dref = new Map(csv(join(d, 'densitet.csv')).map((x) => [lc(x.nyckel), num(x.densitet)]));
  const liq = [...sch.filter((s) => s.densitet).map((s) => ({ k: s.id, d: num(s.densitet) })),
    ...csv(P('data/indata/matt.csv')).filter((m) => m.densitet).map((m) => ({ k: m.variant ? `${m.vara}|${m.variant}` : m.vara, d: num(m.densitet) }))];
  for (const x of liq) {
    if (!dref.has(lc(x.k))) F(`densitet: ${x.k} saknar referens i densitet.csv`);
    else if (Math.abs(x.d - dref.get(lc(x.k))) / dref.get(lc(x.k)) > 0.03) F(`densitet: ${x.k} ${x.d} mot referens ${dref.get(lc(x.k))}`);
  }
  return { fel, out, sum: `${sch.length} schabloner, ${ref.length} referenser, ${liq.length} densiteter. Avvikelser: ${fel} fel, ${varn} varningar` };
}

// 7: appens data som användaren möter den: söker som appen (exakt sökord: schablon före kärna, sedan början av ord,
// sist Livsmedelsverket), räknar enheter som views/add.js unitsOf och jämför mot oberoende referenser.
export function appData(foodsJs) {
  const ctx = {}; vm.runInNewContext(foodsJs + '\n;this.P = FOODS_PRODUCTS; this.C = FOODS_CORE; this.M = FOODS_MORE;', ctx);
  const foods = [...ctx.P.map((f) => ({ name: f.name, words: [lc(f.name), ...f.q], v: f.v, src: 'schablon' })),
    ...ctx.C.map((f) => ({ name: f.name, words: [lc(f.name), ...f.q], v: f.v, src: 'kärna' })),
    ...ctx.M.map((r) => ({ name: r[1], words: [lc(r[1])], v: [{ l: '', n: r.slice(2, 6) }], src: 'LV' }))];
  const out = []; let fel = 0; const F = (t) => { out.push(`AVVIKER: ${t}`); fel++; };
  const find = (q) => { q = lc(q);
    return foods.find((f) => f.src !== 'LV' && f.words.some((w) => lc(w) === q)) || foods.find((f) => f.src !== 'LV' && f.words.some((w) => w.startsWith(q))) || foods.find((f) => lc(f.words[0]).includes(q)); };
  const units = (v) => { const o = new Map(), set = (k, g) => { const e = [...o.keys()].find((x) => lc(x) === lc(k)); o.set(e ?? k, g); };
    if (v.u) set(v.u[0], Number(v.u[1])); if (v.u2) set(v.u2[0], Number(v.u2[1]));
    if (v.d) { if (![...o.keys()].some((k) => lc(k) === 'dl')) set('dl', v.d * 100); set('ml', Number(v.d)); } else set('g', 1);
    return o; };
  const log = (sok, val, mangd, enhet) => {
    if (sok === '-') return { g: num(mangd), kcal: 0, food: { name: 'vatten', src: '-' } };
    const f = find(sok); if (!f) return `'${sok}' ger ingen träff`;
    const v = val ? f.v.find((x) => like(x.l, `${val}*`)) : f.v[0]; if (!v) return `'${sok}' (${f.name}) saknar varianten '${val}'`;
    const u = units(v), k = [...u.keys()].find((x) => lc(x) === lc(enhet));
    if (!k) return `'${sok}' (${f.name}) saknar enheten ${enhet} (har ${[...u.keys()].join(', ')})`;
    const g = num(mangd) * u.get(k); return { g, kcal: Number(v.n[0]) * g / 100, food: f, v };
  };
  const d = P('tools/data'); let n1 = 0, n2 = 0;
  for (const s of csv(join(d, 'scenarier.csv'))) {
    n1++; const r = log(s['sök'], s.val, s['mängd'], s.enhet);
    if (typeof r === 'string') { F(`${s.id}: ${r}`); continue; }
    if (s['väntad'] && lc(r.food.name) !== lc(s['väntad'])) F(`${s.id}: '${s['sök']}' ger ${r.food.name} (${r.food.src}), väntat ${s['väntad']}`);
    const ref = num(s.ref_kcal), tol = num(s.tolerans), diff = r.kcal - ref, p = ref ? diff / ref * 100 : 0;
    const line = `${s.id.padEnd(22)} ${s['mängd'].padStart(6)} ${s.enhet.padEnd(6)} -> ${`${r.food.name} [${r.food.src}]`.padEnd(28)} ${f0(r.g)} g ${f0(r.kcal)} kcal  ref ${f0(ref)} (${pct(p, 0)} %)  ${s['källa']}`;
    if (Math.abs(diff) <= Math.max(ref * tol / 100, 10)) out.push(`  ok  ${line}`); else F(line);
  }
  const lvAll = new Map(LV().livsmedel.map((x) => [String(x.id), x]));
  for (const grp of group(csv(join(d, 'recept.csv')), 'rätt')) {
    n2++; let kcal = 0, raw = 0, bad = false;
    for (const x of grp.group) { const r = log(x['sök'], x.val, x['mängd'], x.enhet); if (typeof r === 'string') { F(`${grp.name}: ${r}`); bad = true; continue; } kcal += r.kcal; raw += r.g; }
    if (bad) continue;
    const h = grp.group[0], cooked = num(h.tillagad_g), per100 = kcal / cooked * 100;
    out.push(`  ${grp.name}: ${f0(raw)} g råvaror, ${f0(cooked)} g tillagat, ${f0(kcal)} kcal = ${f0(per100)} kcal/100 g`);
    for (let j of h['jämför'].split(',')) {
      j = j.trim(); const tol = num(h.tolerans); let refK, nm;
      if (like(j, 'lv:*')) { const id = j.slice(3), m = ctx.M.find((r) => String(r[0]) === id); if (m) { refK = Number(m[2]); nm = m[1]; } else { const x = lvAll.get(id); refK = Number(x?.kcal); nm = x?.namn ?? id; } }
      else if (like(j, 'p:*')) { const id = j.slice(2), v = ctx.P.flatMap((f) => f.v).find((x) => lc(x.id) === lc(id)); refK = Number(v?.n[0]); nm = `schablon ${id}`; }
      else { F(`${grp.name}: okänd jämförelse '${j}'`); continue; }
      const p = (per100 - refK) / refK * 100, line = `      mot ${String(nm).padEnd(55)} ${f0(refK)} kcal/100 g (${pct(p, 0)} %)`;
      if (Math.abs(p) <= tol) out.push(`  ok${line}`); else F(`${grp.name}${line}`);
    }
  }
  return { fel, out, sum: `${n1} loggningar, ${n2} rätter byggda. Avvikelser: ${fel}` };
}

// Alla datatester på en byggd data (används av CLI:t och tools/tests/data.node.mjs).
export function runAll(b = build()) {
  return [
    ['Bygg datan', { fel: b.fel.length, out: [...b.out, ...b.fel], sum: b.out.find((l) => l.startsWith('foods.js:')) }],
    ['Rätter mot standardvärden', maltider(b.karna)],
    ['En hel dag mot standardvärden', maltider(b.karna, 'test-dag.csv')],
    ['Recept mot Livsmedelsverkets rätter', ratter(b.karna)],
    ['61 blandade rätter mot standardvärden (bred, ±20 %)', maltider(b.karna, 'test-ratter50.csv', 20)],
    ['Schabloner mot referenser (tools/data)', schabloner(b.foodsJs)],
    ['Appens data som användaren loggar (sökord, enheter, rätter) mot referenser', appData(b.foodsJs)],
  ];
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [cmd, arg] = process.argv.slice(2), full = process.argv.includes('--full');
  if (cmd === 'lv') {
    const hit = LV().livsmedel.filter((x) => lc(x.namn).includes(lc(arg)));
    console.log('    id  kcal     P     K     F  namn');
    for (const x of hit) console.log(`${String(x.id).padStart(6)} ${[x.kcal, x.prot, x.kolh, x.fett].map((v) => String(v).padStart(5)).join(' ')}  ${x.namn}`);
    console.log(`${hit.length} träffar`);
  } else if (cmd === 'jamfor') {
    const { sum, detail } = jamfor(), keys = Object.keys(detail[0] || {});
    writeFileSync(P('tools/data/jämförelse.csv'), '\uFEFF' + [keys.join(';'), ...detail.map((r) => keys.map((k) => r[k]).join(';'))].join('\r\n') + '\r\n');
    for (const r of sum) console.log(`${r.status.padEnd(7)} ${r.id.padEnd(24)} ${String(r.schablon_kcal).padStart(5)} kcal  median ${String(r.median_kcal).padStart(5)} (${r.diff_pct} %)  ${r.namn}`);
    console.log(`${sum.length} schabloner, ${sum.filter((r) => r.status !== 'OK').length} varningar. Detaljer: tools/data/jämförelse.csv`);
  } else {
    const b = build(), check = cmd === '--check';
    if (check) {
      let cur = ''; try { cur = readFileSync(P('data/foods.js'), 'utf8'); } catch { /* saknas */ }
      if (cur !== b.foodsJs) { console.log('FEL  data/foods.js är inte byggd ur data/indata/ – kör node tools/data.mjs'); process.exitCode = 1; }
    } else {
      mkdirSync(P('data/byggt'), { recursive: true });
      writeFileSync(P('data/byggt/karna.json'), JSON.stringify(b.karna, null, 2));
      writeFileSync(P('data/byggt/kandidater.csv'), b.kandCsv);
      writeFileSync(P('data/foods.js'), b.foodsJs);
    }
    let failed = 0;
    for (const [label, r] of runAll(b)) {
      if (full) for (const l of r.out) console.log('    ' + l); else for (const l of r.out) if (/AVVIKER|SAKNAS|VARNING: fler|^MÅTT/.test(l)) console.log('    ' + l);
      console.log(`  ${r.fel ? 'FEL ' : 'ok  '} ${label} – ${r.sum}`); if (r.fel) failed++;
    }
    console.log(`=== Data: ${failed ? `${failed} FEL` : 'allt ok'}`);
    if (failed) process.exitCode = 1;
  }
}
