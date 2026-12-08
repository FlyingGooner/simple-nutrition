# Fitness buddy (tidigare Simple nutrition)

Mobil-först PWA. Spec: `docs/SPEC.md` (läs bara berört avsnitt). Arbetsflöde, säkerhet och artifact: `../CLAUDE.md`. Standard: `../STANDARD.md`. Stil: `../STIL.md`.

## Projektets regler
- Publicering: GitHub Pages byggs från `master`. Ändringar gjorda härifrån (Claude Code) committas och pushas direkt till `master`, med höjd version, så att de syns i appen.
- Grenar: arbeta lokalt direkt på `master`. Skapa eller pusha aldrig `ccr-`-grenar eller andra arbetsgrenar, även om sessionen föreslår det.
- Svar till användaren efter en ändring: skriv alltid den nya versionen sist (t.ex. "Version: 0.2.18").
- Helt lokalt: inga nätverksanrop, ingen extern data, inga nycklar (`connect-src 'none'`). Data bara i `localStorage`, nycklar `sn.*`; cache-prefix `sn-`. Undantag (2026-11-22): `sessionStorage` bara för startskyddets flagga `sn.bootfix` (`boot-guard.js`, ingen data; försvinner när appen stängs så att skyddet får försöka igen nästa start).
- Inga beroenden, inget byggsteg; ES-moduler (`app.js`, `ui.js`, `views/` – export/import/backup i `views/data.js`, som får app.js-hjälpare via `initData()`, aldrig cirkulära importer; `build-single.ps1` paketerar dem); `habit-store.js` = oförändrad kopia av follow-diet-trackers store.js (import + vanberäkningar); `data/foods.js` är ett vanligt skript. `CONFIG` överst i `app.js`. Rendering med `textContent`/`el()`, aldrig HTML. Aldrig blank skärm vid fel.
- Språk (2026-11-15): källtexten i koden är svenska; `i18n.js` (samma fil i alla appar, vanligt skript) översätter allt som ritas med ordlistan i `i18n-en.js` (nyckel = svensk text, mönster för texter med tal). Ny text i UI → lägg till den i `i18n-en.js`. Valt språk i `sn.lang`, väljs i välkomstrutan och under Inställningar → Allmänt → Språk. Manualen finns också på engelska (`docs/MANUAL.en.md` → `help-tpl-en`).
- Måttsystem (2026-11-15): `sn.units` (metric/imperial), förval metriskt. Data sparas alltid metriskt; visning och inmatning via `wOut`/`wIn`/`dOut`/`dIn`/`imperial()` i `ui.js` och `unitsOf` i `views/add.js` (oz, cup, fl oz, lb, mi).
- UI på svenska (källa) och engelska. Kod och variabelnamn på engelska. Nyckelfärg `#2f7d5b` (som follow-diet-tracker).
- Ny fil som appen behöver → `ASSETS` i `sw.js`. Version bara i `version.js` (sätts av `release.ps1`). Relativa sökvägar.
- Har appen användardata: bygg kortet Data enligt `../STANDARD.md` punkt 5 (undantag U5) – kopiera mönstret från budget-buddy (`packData`/`unpackData`/`exportText`/`importText` i `store.js`, `backup.js`). **Radera all data** (`#reset`) flyttas då sist i kortet Data. Ritar appen om vid `visibilitychange`: hoppa över den omritningen efter tryck på filfältet (se `follow-diet-tracker/app.js`, `filePick`).
- Manualen: skriv bara i `docs/MANUAL.md`; Hjälp i `index.html` byggs från den med `tools/build-help.ps1`.
- Livsmedelsdata: redigera bara `data/indata/` (varugrupper.csv, matt.csv). `tools\data.ps1` bygger `data/foods.js` och jämför mot standardvärden och Livsmedelsverkets rätter; den körs också av `tools\test.ps1` (och därmed release). `data/byggt/` är mellanfiler, inte i git.
- HTML-fil (2026-11-15): `simple-nutrition.html` = hela appen i en fil (länken Ladda ner (HTML) under Inställningar). Byggs av `tools/build-single.mjs` (Node, samma regler som `build-single.ps1`). Ingen GitHub Action (avstängd 2026-12-08, som i Shopping buddy) – bygg om den själv i varje commit: `node tools/build-single.mjs --out simple-nutrition.html`.
