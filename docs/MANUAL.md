# Fitness buddy – så använder du appen

Samma text finns i appen under **Inställningar → Allmänt → Hjälp och manual**. Hjälp byggs från den här filen med `tools/build-help.ps1` – ändra bara här.

## Kom igång
- Vanorna är huvudsaken: tryck ✅ Enligt plan, 🍰 Fusk eller ⏭️ Hoppade över på varje måltid i Idag. Kalorierna är ett stöd när du vill räkna på dina basmåltider.
- Under **Inställningar → Vanor** skriver du din plan (visas överst i Idag), sätter gränsen för en lyckad dag och ändrar måltider och orsaker.
- Flyttar du från Följ planen: se **Flytta från Följ planen** nedan.

## Varför din data är säker här
- Här finns vikt, vanor, vad du äter och hur ofta du fuskar. Sådant ska inte hamna hos ett företag, en annonsör eller en hackare.
- **Ingen server att hacka.** De flesta stora läckor sker när ett företags databas med miljontals användares uppgifter hackas. Här finns ingen sådan databas: din data finns bara i din telefon. Den som vill åt den måste komma åt just din telefon.
- **Inget att sälja.** Många gratisappar – och även betalappar – tjänar pengar på din data eller delar den med partner för annonser och analys. Den här appen har inget konto, ingen analys, ingen reklam och inga spårare. Webbläsaren spärrar dessutom tekniskt alla anrop ut, så datan kan inte skickas iväg ens av misstag.
- **Låst backup.** Backup-filen krypteras med AES-256 och ditt lösenord. Lägger du den i molnet ser molntjänsten bara obegriplig data.
- **Öppen kod.** All kod ligger öppet på GitHub och kan granskas av vem som helst.
- **Ärligt: inget är 100 % säkert.** Det som återstår är din egen telefon – lås den med kod och håll den uppdaterad – ett svagt backup-lösenord, och att appens kod på GitHub Pages inte ändras av någon obehörig. Men för den här sortens uppgifter finns inget säkrare praktiskt sätt än att de aldrig lämnar telefonen.

## Vanor
- Tomma måltider visas som en rad – tryck på raden för att se knapparna och Mat. Tryck på utfallet för måltiden. Tryck igen på samma för att ta bort det.
- Vid 🍰 Fusk: välj en orsak (t.ex. Utemat eller Sug) och skriv gärna en kort anteckning. Vid Snacks eller Utemat kan du välja hur mycket (t.ex. Lite ≈ 250, en Magnum) – då loggas kcal i måltiden. Tryck igen för att ta bort.
- Ifyllda måltider visas hopfällda som en rad (val, rätt och kcal) – tryck på raden för att ändra. 🍰 Fusk utan orsak hålls öppen tills orsaken är vald.
- **+ Extra fusk** loggar snacks mellan måltiderna. Välj direkt hur mycket: Lite ≈ 250 · Mellan ≈ 500 · Mycket ≈ 950 – då sparas det och kortet fälls ihop. Vill du ange exakt vad det var trycker du på **+ Välj vara eller rätt** och väljer i samma meny som för mat (t.ex. chips eller en kanelbulle). Tryck på raden för att ändra.
- Följsamhet = följda måltider delat med följda + fusk. Hoppade över räknas inte. En dag är lyckad när den når din gräns (80 % från start). 🔥 visar lyckade dagar i rad.

## Träning
- Tryck **+ Träningspass** och välj typ. Push, Pull och Ben kan kombineras – Push + Pull räknas som ett pass. Löpning och Intervaller loggas med sträcka (km) och tid (t.ex. 28:30).
- Ett sparat pass visas som en rad. Tryck på den för att ta bort passet.
- Under **Inställningar → Träning** ändrar du passtyperna och sätter mål per vecka. Målen syns på knappen i Idag och i Vecka.

## Mat och kalorier
- Tryck på kalorikortet överst i Idag för att se **allt du ätit i dag**: en rad per vara eller rätt med mängd, måltider, kcal och protein/kolhydrater/fett. Samma sak från flera måltider slås ihop, t.ex. *Proteinpudding ×2 · frukost, mellanmål*. En rätt (▾) fälls ut till sina ingredienser med mängd och kcal för det du ätit. **📋 Kopiera för kontroll med AI** längst ner delar dagen som text (eller kopierar den) – klistra in i t.ex. Gemini, så räknar den på samma dag och jämför med appens siffror.
- Under varje måltid finns raden **🥗 Mat**. Är måltiden tom öppnar ett tryck på raden Lägg till direkt; har den mat fäller raden ut maten och **+ Lägg till mat**. När mat är loggad visar raden **✅ Mat** och dagens kcal för måltiden.
- Svep åt vänster eller höger för att byta mellan **Senaste**, **Varor**, **Rätter** och **Snabbval**.
- Under **Varor** söker du, t.ex. mjölk. Välj variant (Lätt, Mellan …) och mängd. Den naturliga enheten är förvald (st, skiva, bit eller dl); fasta varor kan också anges i gram och drycker i dl eller ml. Byter du enhet räknas talet om, och raden visar t.ex. "2 st (90 g) · 150 kcal". Mått är ungefärliga. Visa fler söker i hela Livsmedelsverkets lista.
- **Färs, mejeri och matfett** har snabbval för de vanliga fetthalterna i butiken, t.ex. Lätt 0,5 % / Mellan 1,5 % / Standard 3 % för mjölk och Lätt 40 % / Mellan 60 % / Normal 75 % / Hushåll 80 % / Smör 80 % för smör och margarin. Under knapparna står exempel (t.ex. Bregott). Vill du välja exakt: tryck **Ange exakt fetthalt** så fälls ett reglage ut (för blandfärs också andelen nöt och gris), med kcal, protein, kolhydrater och fett per 100 g. Vanliga fetthalter har Livsmedelsverkets egna värden; mellan dem räknas värdena fram. Ett exakt val som du loggat kommer ihåg till nästa gång.
- Har du ätit varan eller rätten förut är mängden redan ifylld med det du valde senast (står under Senast) – oftast räcker det att trycka Lägg till.
- **Snabbval:** när du inte vet exakt. Hemmagjort: Lätt ≈ 450, Standard ≈ 650, Tung ≈ 850 kcal. Utemat: Lätt ≈ 700, Standard ≈ 1 000, Tung ≈ 1 400 kcal. Frukost: Lätt ≈ 250, Standard ≈ 400, Tung ≈ 650 kcal. Ett tryck loggar. Tar du Lätt när du äter ute kan måltiden ändå vara ✅ enligt plan – du väljer själv. Egen uppskattning: fyll i kcal, och gärna protein, kolhydrater och fett, när du redan vet ungefär vad rätten innehåller. Den sparas under Senaste. Tips: fotografera tallriken och be AI:n i telefonen (t.ex. Gemini eller Apple Intelligence) uppskatta värdena. Det blir aldrig exakt från en bild, men ofta nära nog – och närmare än en schablon, eftersom det gäller just din tallrik.
- **Schabloner:** vanliga varor och rätter har ett ungefärligt värde. Ange antal eller vikt. Vill du ha exakta värden lägger du in varan under Egna produkter.
- **burk avr.** betyder avrunnen vikt: en burk kidneybönor är 400 g med spad men ca 230 g bönor – det är bönorna som räknas.
- Under **Senaste** loggar du något du ätit förut med ett tryck, eller bockar i flera och trycker **Lägg till**. Har en måltid exakt samma varor som senast den var ✅ enligt plan (mängden spelar ingen roll) och du inte valt något än, fylls ✅ i direkt. Bockar du i en eller flera kan du i fältet längst ner välja **Lägg till**, **✅ Enligt plan** eller **🍰 Fusk**: maten läggs till, måltiden får valet och fälls ihop. Vid 🍰 används orsaken från förra gången om varorna hade samma orsak, annars väljer du den på måltiden. **Kopiera maten från igår** fyller en tom dag med gårdagens mat.
- **Markera flera:** håll fingret på en matpost tills den blir markerad och tryck på fler. **Kopiera** lägger in dem på en dag du väljer, i samma måltid eller en annan (t.ex. idag till lunch), med samma mängd, **Radera** tar bort dem. Ångra finns direkt efteråt. ✕ eller Bakåt avslutar.
- Tryck på en post för att ändra mängd, flytta den till en annan måltid eller ta bort den.
- Det finns inget kalorimål från start – appen visar bara dagens summa. Vill du ha ett mål sätter du det under **Inställningar → Kalorier → Kalorimål** (tomt = inget mål), och likaså valfria mål för protein och kolhydrater.

## Rätter
- Bygg dina egna rätter under **Inställningar → Kalorier → Mina rätter → + Ny rätt**. Lägg till ingredienserna i gram (råvikt).
- Välj **Per portion** om receptet gäller en portion, eller **Hel sats** och antal portioner, t.ex. köttfärssås på 500 g nötfärs delat på 5.
- Väg gärna hela den färdiga rätten och fyll i **färdig vikt** – då kan du logga i gram, det blir exaktast.
- Logga under **Lägg till mat → Rätter**: portioner (½, 1, 2 …), andel av satsen (t.ex. 1/5) eller gram av färdig rätt.
- **Spara en måltid som rätt:** fäll ut 🍽 Mat och tryck **+🍲 Spara som rätt**, t.ex. frukost med 100 g yoghurt och 100 g granola. Ge rätten ett namn och spara.
- Ändrar du en rätt senare påverkas inte dagar som redan är loggade.
- **🛒 Kopiera som inköpslista** i en rätt delar eller kopierar ingredienserna, en per rad (t.ex. 500 g Nötfärs). Klistra in dem under Importera text i Shopping buddy.

## Egna produkter och sökord
- Saknas en vara: lägg in den under **Egna produkter** med kcal, protein, kolhydrater och fett per 100 g från förpackningen, och gärna ett mått (t.ex. 1 st = 40 g).
- Ändra en produkt med ✎. Dagar som redan är loggade påverkas inte.
- Hittar sökningen inte det du menar: välj varan och tryck **Spara eget sökord**. Ordet visar sedan varan först.
- Sökningen tål små stavfel (t.ex. kyckilng) och visar varor du loggat nyligen först.

## Byta dag
- Använd ◀ ▶ eller svep åt vänster/höger. Tryck på datumet, ↩ Till idag eller fliken Idag för att gå tillbaka till idag.
- Bakåt stänger det som är öppet (Lägg till, en rätt, en dialog) och går sedan tillbaka genom flikarna du besökt. Appen stängs först där du började. Bakåt byter inte dag.
- 🗑 Rensa dagen tar bort dagens vanor, mat, pass och vikt. Ångra finns några sekunder efteråt.

## Vikt
- Tryck **+ Vikt** längst ner i Idag och dra reglaget (± 0,1 per steg), gärna på morgonen. Tryck på vikten igen för att ändra den, eller **Ta bort** för att ta bort den (Ångra finns några sekunder). Trenden räknas på 7-dagars medel, så enskilda dagar spelar liten roll.
- **Viktmål:** under **Inställningar → Kalorier → Viktmål** fyller du i **takt per vecka** (krävs) och om du vill en **målvikt**, t.ex. 0,5 kg/vecka mot 95 kg. Takten anges i kg eller i procent av vikten (procent följer vikten när den sjunker). Kalorimålet är det du faktiskt gör av med – räknat ur maten du loggar och hur vikten ändras över tid – minus underskottet för takten, så det justeras efter hur det går i praktiken. Prognosen visar när du når målvikten. Takten får vara högst 1 % av din vikt per vecka (vid 80 kg alltså 0,8 kg). Gränsen räknar med att vikten sjunker, så 1 % blir lite mindre för varje vecka. Målet, takten och takten de senaste 4 veckorna visas i Historik och i Vecka. **Prognosen** räknar ut från din faktiska vikttrend (senaste 4 veckorna, minst 4 vägningar under 10 dagar) när du sannolikt når målet, visar målets takt och ditt utfall i kg per vecka, och säger om du är ✅ i fas (inom en vecka), 🚀 före, ⚠️ efter eller om trenden går åt fel håll. Takten räknas också om till ungefär kcal per dag (1 kg ≈ 7 700 kcal). Samma räkning visas i grönt under vikten i Vecka, Månad och Historik: viktförändringen som ungefärligt kaloriunderskott (eller överskott) per dag.
- **Vecka och Månad – perioden mot perioden innan:** under vikten står hur mycket vikten ändrats under veckan eller månaden och under den förra, t.ex. "december −1,2 kg · november −2,0 kg" eller "v49 −0,5 kg · v48 −0,8 kg". En period räknas från den sista vägningen före perioden till den sista i perioden. Den stora siffran till höger är den här periodens ändring.
- **Rutorna under datumet (Dag):** 🔥 lyckade dagar i rad, 🏁 ändringen sedan startvägningen och ⚖️ ändringen mot samma dag veckan innan med ✅ om veckomålet nås eller 🟠 och hur mycket som saknas.
- **Startvägning:** under **Inställningar → Kalorier → Startvägning** väljer du i listan över dina vägningar (nyast först) den du började med. Sedan visar Dag en ruta under datumet, t.ex. "−3,4 kg 🏁 sedan 1/11", och Vikt-kortet i Vecka och Månad raden "🏁 −3,4 kg sedan start 1/11" – räknat till den senaste vägningen i den dag, vecka eller månad du tittar på. I Historik börjar viktkurvan vid startvägningen.
- **Historik – veckorna mot takten:** med ett viktmål visar Historik målets takt (t.ex. 🎯 −0,5 kg/v mot 95 kg) och en ruta per vecka för de senaste 6 veckorna (sedan start om du valt en startvägning): veckans ändring mot veckan innan, räknad per vecka som i Vecka, med ✅ om takten hölls och 🟠 om inte. Under rutorna står hur många veckor som höll takten, trenden i kg per vecka och när du når målvikten med trenden jämfört med planen.
- **Total förbrukning** (Historik): appen räknar ut hur mycket du gör av med per dag, från vad du loggat och hur vikten ändrats de senaste 4 veckorna. De 3 första dagarna efter att du började logga räknas inte, eftersom vikten då mest faller av vätska. Den räknas annars från första dagen men visas som ett intervall tills datan räcker. **Kvaliteten** (0–100 %) avgörs av datan själv: hur mycket vikten brusar, hur många dagar du loggat, om resultatet är rimligt och om veckorna stämmer med varandra. Loggar du all mat och väger dig minst 3 gånger i veckan når den 100 % efter 2–4 veckor; slarvar du sjunker den, och appen säger vad som drar ner. Med ett viktmål visas också ungefär hur mycket du ska äta per dag för takten.
- **Idag** visar dagens kalorier mot kalorimålet (ditt sparade mål, annars det appen räknar fram när förbrukningen är säker) och protein och kolhydrater mot målen om du sparat sådana. Kalorimål, viktmål, prognos och förbrukning finns under **Vecka**, **Historik** och **Inställningar**. Där står också vad ditt kalorimål betyder: hur mycket du gör av med och ungefär hur många kg i veckan du går ner eller upp med målet.
- **Utan viktmål** visar Idag under dagens kalorier (när kvaliteten är minst 25 %) vad som håller vikten och knappar för att välja mål direkt: gå ner 0,25, 0,5 eller 1 kg eller 1 % per vecka (bara val som är högst 1 % av din vikt). Tryck på valt mål igen för att ta bort det.
- **Bara vanor:** under **Inställningar → Vanor → Vad följer du?** väljer du **Vanor och kalorier** (standard) eller **Bara vanor**. Med Bara vanor visar Idag bara ✅ 🍰 ⏭️ för varje måltid, utan mat och kalorier, och en måltid räknas som ifylld när du valt vana. Maten du redan loggat finns kvar.
- **Komplett dag:** bara kompletta dagar räknas i förbrukning och kalorisummor. En dag är komplett när varje måltid har mat eller är markerad ⏭️ Hoppade över, den har minst 800 kcal och är slut (idag räknas inte). ✅ eller 🍰 utan mat räcker inte – då har du ätit men inte loggat. Under **Inställningar → Vanor → Måltider** väljer du för varje måltid **Krävs** eller **Valfri**. En valfri måltid, t.ex. Mellanmål, behöver inte fyllas i. I Idag har den första krävda måltiden som behöver fyllas i en orange ram (bara en åt gången); det gäller måltider som saknar mat och ⏭️, Har du valt vana men inte lagt till mat står **○ Lägg till mat (kcal)** – vanan är ifylld, men maten behövs för kalorierna. **Valfri** står på tomma valfria. Lägger du till en ny måltid krävs den bara från dagen du börjar använda den. Alla kalorisnitt i appen räknar bara kompletta dagar. Använd snabbvalen när du inte vet exakt. Idag säger vad som saknas, och i Vecka markeras dagar som inte räknas med ○ (dagar med vanor men utan mat visas som "ingen mat ○"). Har du inte vägt dig på 4 dagar påminner Idag om det.
- **Vecka:** viktkortet har ett diagram över förra och denna vecka: staplar för kcal per dag (ljusare = räknas inte), vikten som linje och en streckad linje för vad som håller vikten (och kalorimålet om du har ett). Kalorisnittet räknar bara kompletta dagar, och bredvid står hur många av dagarna med mat som var kompletta. Under kalorierna står veckans summa mot kalorimålet och mot förbrukningen.
- **Staplar i diagrammet (Vecka och Månad):** en stapel per dag med kcal; en ljusare stapel är en dag som inte är klar (idag, eller en måltid saknar mat) och räknas inte i snittet. Under diagrammet står också hur mycket av snittet som var 🍰 extra fusk (kcal per dag och andel), räknat på samma klara dagar.
- **Prognos i diagrammet (Vecka och Månad):** från senaste vägningen går en streckad linje till periodens slut med vikten du väntas ha, t.ex. "vikt 29/11 om trenden håller: 111,0 kg". Den räknas bara ur hur det har gått: trenden i dina vägningar de senaste 14 dagarna (28 dagar om du väger dig glest, minst 3 vägningar), plus hur varje veckodag brukar ligga över eller under trenden (t.ex. högre på måndagar). Veckodagsmönstret tas ur de senaste 6 veckorna och dämpas när en veckodag har få vägningar. Trenden räknas som högst 1 % av vikten per vecka, upp eller ner, så att några snabba dagar i början (ofta vätska) inte ger en orimlig prognos. Maten du loggar och ditt mål påverkar inte prognosen.
- **Kalorisumma:** Vecka och Månad (kortet Träning och kcal) visar veckans och månadens summa mot kalorimålet, mot förbrukningen och vad vikten säger (minus = underskott).

## Flikarna Dag, Vecka, Månad och Historik
- **Vecka:** vikten (senaste vägningen mot samma veckodag veckan innan, på Dag den visade dagen mot samma dag veckan innan, med minikurva; utfall mot veckomålet – "✅ nått" eller t.ex. "🟠 0,2 kg kvar" – visas bara på Dag och i Historik), följsamhet, fusk och vanligaste orsak, dag för dag (vanor, pass, kcal, vikt – tryck för att öppna dagen), träning mot målen och kalorisnitt.
- **Historik** (historik och mål över hela tiden): vikten (7-dagars medel) och förändringen senaste 4 veckorna, en större viktkurva, viktmålet med prognos och **Om trenden håller**: vikten om 1, 3 och 6 månader räknat på utfallet de senaste 4 veckorna (🎯 = målvikten nådd). Har du målvikt utan datum står det tydligt när du når den, t.ex. "🎯 100 kg ≈ 13 maj 2027". Kortet Total förbrukning visar förbrukningen och kcal för viktmålet bredvid varandra. Viktkortet visar också följsamhet 7 och 30 dagar och streaks.
- **Månad:** senaste vägningen i månaden mot samma veckodag 4 veckor (28 dagar) innan, som Vecka (tisdag mot tisdag; saknas vägning den dagen används den närmaste inom tre dagar, annars den närmaste förra månaden) (med minikurva), sedan månadskalendern färgad efter följsamhet med markering för vägning och träning, sedan månadens vanor som i Vecka (följsamhet, 🍰 fusk, vanligaste orsak), och sist träning mot målen för månaden (veckomålet räknat på månadens dagar, t.ex. 14/17), kcal-snitt (kompletta dagar) med ändringen mot förra månaden (mer i rött) och kalorisumma. Sist en tabell vecka för vecka med månadens veckor med senaste veckan överst (senaste vägningen och ändringen mot samma veckodag veckan innan, följsamhet, fusk, pass, kcal/dag med ändringen mot veckan innan – mer i rött; tryck för att öppna veckan).
- Vecka och Månad har ett diagram för perioden: kcal per dag som staplar och vikten som linje. Vecka jämför enskilda vägningar, Historik 7-dagars medel. Kcal/dag under vikten i Vecka räknas bara på veckans egna vägningar.

## Kortordning
- Under **Inställningar → Utseende → Kortordning** väljer du ordningen på korten i Dag, Vecka, Månad och Historik. ↑ ↓ flyttar, ● visas, ○ döljer. **Återställ** ger standardordningen tillbaka, för en vy eller för alla vyer längst ner.

## Språk och mått
- Appen är på svenska från början. Byt språk under **Inställningar → Allmänt → Språk**. Din data är densamma på båda språken.
- **Måttsystem:** metriskt (g, dl, kg, km) eller imperial (oz, cup, fl oz, lb, mi). Metriskt är förvalt; byt under **Inställningar → Allmänt → Språk och mått**. Bara visningen ändras; allt sparas som förut. Matskedar, teskedar och styck är desamma i båda.
- Livsmedelsnamn från Livsmedelsverkets hela lista (Visa fler) är alltid på svenska; vanliga varor, snabbval och hela appen är översatta.

## Flytta från Följ planen
- Öppna Följ planen → Inställningar → Data → **Spara backup-fil**.
- Öppna Fitness buddy → Inställningar → Allmänt → Data → **Läs in backup-fil** och välj filen (eller klistra in filens innehåll under Klistra in text).
- Kontrollera sammanfattningen och tryck **Lägg till**. Vanor, orsaker, anteckningar, vägningar, träningspass, plan och mål följer med. Måltider med samma namn slås ihop. Inget du redan har i Fitness buddy tas bort – Ångra finns direkt efteråt.

## Backup och flytt
- Under **Data**: tryck **Spara backup-fil**. Filen heter t.ex. simple-nutrition-2026-11-09.txt och hamnar bland hämtade filer.
- Appen påminner om backup varje månad (eller vecka). Ändra under **Data → Påminn om backup**.
- För att läsa tillbaka: tryck **Läs in backup-fil**, kontrollera sammanfattningen och tryck **Ersätt**. All nuvarande data ersätts – Ångra finns direkt efteråt.
- Går det inte att välja filen: öppna **Klistra in text** och klistra in filens innehåll.
- Filen innehåller all din data och låses alltid med din kod (se nedan).
- Backup-filen låses alltid med **din kod**: 16 slumpade tecken som appen skapar åt dig första gången den startas och sparar på enheten. Vill du hellre använda en egen kod (t.ex. samma i alla dina appar) trycker du **Välj egen kod** – den måste ha minst 16 tecken med stor och liten bokstav, siffra och specialtecken, samma krav som den skapade. Backup sparas med ett tryck. Under Inställningar → Data finns Din kod: **Visa**, **Kopiera** och **Ny kod**. Spara koden i din lösenordshanterare – på en ny telefon (eller efter Radera all data) behöver du den för att öppna en backup. Läser du in en backup med en annan kod används den koden sedan för nya backuper. Ny kod gör att gamla backup-filer bara öppnas med den gamla koden (Ångra finns). Appen samlar ingen data – koden är bara en nyckel som skyddar dina backuper.
- Filen beskriver sitt eget format och har ett exempel, så den går att ändra för hand och läsa in igen.

## Installera som app

![Android: Chrome-menyn ⋮ → Installera app](manual/install-android.webp)
- **Android (Chrome):** öppna appens länk, tryck ⋮ uppe till höger och välj **Installera app**.

![iPhone: Safari → Dela → Lägg till på hemskärmen](manual/install-ios.webp)
- **iPhone (Safari):** öppna länken i Safari, tryck **Dela** (rutan med pilen) och välj **Lägg till på hemskärmen** → **Lägg till**.
- Installerad fungerar appen som en vanlig app, även utan nät.

## Integritet och källa
- Appen gör inga anrop – ingen server, ingen analys, inget konto. All data finns bara i den här webbläsaren.
- Näringsvärdena kommer från Livsmedelsverkets livsmedelsdatabas och finns inbyggda i appen.
