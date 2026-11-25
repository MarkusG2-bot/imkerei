// Fachlogik für Seite und Service Worker: Wetter, Vegetationsstand, Arbeiten im Jahreslauf.
// Kein Zugriff auf DOM oder localStorage, damit sie auch im Hintergrund läuft.
const iso = d => d.toLocaleDateString('sv');
const heute = () => iso(new Date());
const tagText = datum => new Date(datum + 'T12:00').toLocaleDateString('de-AT', { weekday: 'short', day: 'numeric', month: 'numeric' });

const BEUTEN = ['Zander', 'Einheitsmaß', 'Dadant', 'Langstroth', 'Deutsch Normal', 'Flachzargen', 'Kuntzsch', 'Sonstige'];
const beuteGruppe = b => b === 'Dadant' ? 'dadant' : b === 'Flachzargen' ? 'flach' : ['Zander', 'Einheitsmaß', 'Langstroth', 'Deutsch Normal'].includes(b) ? 'magazin' : 'sonst';

// ---------- Wetter (Open-Meteo, ortsbezogen) ----------
const WETTERCODE = [[0, '☀️ klar'], [2, '🌤️ heiter'], [3, '☁️ bedeckt'], [48, '🌫️ Nebel'], [57, '🌦️ Niesel'], [67, '🌧️ Regen'], [77, '🌨️ Schnee'], [82, '🌧️ Schauer'], [86, '🌨️ Schneeschauer'], [99, '⛈️ Gewitter']];
const wetterText = c => (WETTERCODE.find(([max]) => c <= max) || WETTERCODE[0])[1];
const flug = t => t.tmax >= 14 && t.regen < 1 && t.wind < 25 ? ['gruen', 'gut'] : t.tmax >= 10 && t.regen < 5 && t.wind < 40 ? ['gelb', 'mäßig'] : ['rot', 'kein Flug'];
// Grünlandtemperatursumme: positive Tagesmittel ab 1.1., Jänner ×0,5, Februar ×0,75
const gtsAnteil = (datum, t) => t > 0 ? t * (datum.slice(5, 7) === '01' ? 0.5 : datum.slice(5, 7) === '02' ? 0.75 : 1) : 0;

// Flugstunden je Tag aus der Stundenvorhersage. Fenster 8–19 Uhr = Zeitstempel 9 bis 19 (Wert gilt für die Stunde davor).
// Andere Tage als `tag` nur mit vollständigem Fenster; boe = größte Böe im Fenster in km/h.
function flugstunden(stunden, tag = heute()) {
  const je = {}, gut = h => h.t >= 15 && h.regen != null && h.regen < 0.2 && h.wind != null && h.wind < 5 && h.boe != null && h.boe < 10 && (h.strahlung > 150 || h.sonne > 1200);
  for (const h of stunden || []) {
    const std = +h.zeit.slice(11, 13);
    if (std >= 9 && std <= 19) (je[h.zeit.slice(0, 10)] ||= []).push(h);
  }
  const aus = {};
  for (const [datum, hs] of Object.entries(je)) {
    if (datum !== tag && hs.length < 11) continue;
    const gute = hs.filter(gut).map(h => +h.zeit.slice(11, 13)), boen = hs.map(h => h.boe).filter(b => b != null);
    aus[datum] = { flugstunden: gute.length, von: gute.length ? Math.min(...gute) - 1 : null, bis: gute.length ? Math.max(...gute) : null,
      boe: boen.length ? Math.round(Math.max(...boen) * 36) / 10 : null };
  }
  return aus;
}
// Kurztext für die Tageskachel: „10–16 Uhr · 6 Flugstunden“; Tag ohne Stundendaten → ''
function flugstundenText(t) {
  if (t.flugstunden == null) return '';
  if (!t.flugstunden) return 'keine Flugstunden';
  return `${t.von}–${t.bis} Uhr · ${t.flugstunden} Flugstunde${t.flugstunden === 1 ? '' : 'n'}`;
}

// Tageswerte vom Stand (Stockwaage/Wetterstation) als Karte { 'JJJJ-MM-TT': [tmin, tmax] } ab dem Tag ab;
// nur glaubhafte Werte: beide Zahlen da, −40 bis +50 °C, tiefste nicht über höchster
const standWertOk = (n, x) => Number.isFinite(n) && Number.isFinite(x) && n >= -40 && n <= x && x <= 50;
function standTageKarte(tage, ab) {
  const karte = {};
  if (Array.isArray(tage)) for (const t of tage) {
    if (!t || typeof t.tag !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(t.tag) || !(t.tag >= ab)) continue;
    if (standWertOk(t.t_min, t.t_max)) karte[t.tag] = [t.t_min, t.t_max];
  }
  return karte;
}

// zusatz = { gs: { datum: [tn, tx, rr] }, versatz, stunden, stand }: GeoSphere-Tage ersetzen das Open-Meteo-Archiv, Stunden liefern Flugstunden,
// stand = standTageKarte(…) ersetzt in d.frost die Open-Meteo-Werte der gemessenen Tage.
async function holeWetter(lat, lon, zusatz = {}) {
  const hole = async url => { const r = await fetch(url); if (!r.ok) throw new Error(r.status); return r.json(); };
  const gs = zusatz.gs || null, versatz = gs ? zusatz.versatz ?? null : null;
  const jahr = new Date().getFullYear(), ende = iso(new Date(Date.now() - 6 * 864e5)), q = `latitude=${lat}&longitude=${lon}&timezone=auto`;
  // Oktober–Dezember: Tiefst-/Höchstwerte seit 1.10. für die Winterbehandlung (92 Tage reichen vom 31.12. bis 30.9.)
  const herbst = `${jahr}-10-01`, saison = heute() >= herbst;
  const [fc, ar, aq, fr] = await Promise.all([
    hole(`https://api.open-meteo.com/v1/forecast?${q}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,temperature_2m_mean,precipitation_sum,wind_speed_10m_max&past_days=14&forecast_days=7`),
    !gs && ende > `${jahr}-01-01` ? hole(`https://archive-api.open-meteo.com/v1/archive?${q}&start_date=${jahr}-01-01&end_date=${ende}&daily=temperature_2m_mean`).catch(() => null) : null,
    hole(`https://air-quality-api.open-meteo.com/v1/air-quality?${q}&current=alder_pollen,birch_pollen,grass_pollen,mugwort_pollen,ragweed_pollen`).catch(() => null),
    saison ? hole(`https://api.open-meteo.com/v1/forecast?${q}&daily=temperature_2m_max,temperature_2m_min&past_days=92&forecast_days=1`).catch(() => null) : null]);
  // Frost aus Open-Meteo, je Tag ersetzt durch Stand-Werte aus zusatz.stand (unten); GeoSphere zählt für den Frost nicht
  // (wie im Service Worker, der kein GeoSphere kennt). Lücken bleiben null.
  // Abruf gescheitert → null (unbekannt), außerhalb der Saison → []
  const frost = !saison ? [] : !fr?.daily ? null : (fr.daily.time || []).map((datum, i) => ({ datum, tmin: fr.daily.temperature_2m_min?.[i] ?? null, tmax: fr.daily.temperature_2m_max?.[i] ?? null }))
    .filter(t => t.datum >= herbst && t.datum <= heute());
  // Werte vom Stand nur für vorhandene Tage; die Karte kann aus dem gespiegelten Zustand kommen, darum jeden Eintrag prüfen
  const stand = zusatz.stand && typeof zusatz.stand === 'object' ? zusatz.stand : {};
  let frostStand = 0;
  for (const t of frost || []) {
    const w = Object.prototype.hasOwnProperty.call(stand, t.datum) ? stand[t.datum] : null;
    if (Array.isArray(w) && w.length === 2 && standWertOk(w[0], w[1])) { [t.tmin, t.tmax] = w; t.stand = true; frostStand++; }
  }
  const mittel = {};
  ar?.daily.time.forEach((d, i) => { if (ar.daily.temperature_2m_mean[i] != null) mittel[d] = ar.daily.temperature_2m_mean[i]; });
  fc.daily.time.forEach((d, i) => { if (fc.daily.temperature_2m_mean[i] != null) mittel[d] = fc.daily.temperature_2m_mean[i]; });
  if (gs) Object.entries(gs).forEach(([d, [tn, tx]]) => { mittel[d] = (tn + tx) / 2 + (versatz ?? 0); });
  let gts = 0, fehlend = 0, beginn = null; const verlauf = [];
  for (let d = new Date(jahr, 0, 1); iso(d) <= heute(); d.setDate(d.getDate() + 1)) {
    const t = mittel[iso(d)];
    if (t == null) fehlend++; else gts += gtsAnteil(iso(d), t);
    if (!beginn && gts >= 200) beginn = iso(d);
    verlauf.push(Math.round(gts));
  }
  const tage = fc.daily.time.map((d, i) => ({ datum: d, code: fc.daily.weather_code[i], tmax: fc.daily.temperature_2m_max[i], tmin: fc.daily.temperature_2m_min[i], tmittel: fc.daily.temperature_2m_mean[i], regen: fc.daily.precipitation_sum[i] ?? 0, wind: fc.daily.wind_speed_10m_max[i] ?? 0 })).filter(t => t.datum >= heute() && t.tmax != null);
  if (zusatz.stunden) { const fl = flugstunden(zusatz.stunden); tage.forEach(t => Object.assign(t, fl[t.datum])); }
  // Voraussichtliche Wärmesumme der nächsten Tage laut Vorhersage
  let g = gts; const prognose = tage.filter(t => t.datum > heute()).map(t => ({ datum: t.datum, gts: g += gtsAnteil(t.datum, t.tmittel ?? 0) }));
  return { gts, fehlend, beginn, quelle: gs ? 'GeoSphere 1 km' : 'Open-Meteo', versatz, verlauf, tage, prognose, frost, frostStand, pollen: aq?.current || null,
    jetzt: { temp: fc.current.temperature_2m, feuchte: fc.current.relative_humidity_2m, wind: fc.current.wind_speed_10m, code: fc.current.weather_code } };
}

// ---------- Phänologie ----------
const PHASEN = [
  [30, 'Winter', 'Vegetationsruhe', 'Völker in Ruhe lassen, Fluglöcher und Futtervorrat (Gewicht) kontrollieren. Restentmilbung bei Brutfreiheit.'],
  [200, 'Vorfrühling', 'Hasel, Erle, Schneeglöckchen, Salweide', 'Reinigungsflug beobachten, Futterkontrolle, Böden reinigen, Tränke aufstellen.'],
  [430, 'Erstfrühling', 'Forsythie, Kirsche, Schlehe, Löwenzahn', 'Frühjahrsdurchsicht, Brutnest prüfen, Baurahmen geben, Honigraum zur Kirschblüte aufsetzen.'],
  [800, 'Vollfrühling', 'Apfel, Raps, Rosskastanie', 'Schwarmkontrolle alle 7–9 Tage, erweitern, Ableger bilden, Drohnenbrut schneiden.'],
  [1200, 'Frühsommer', 'Robinie, Holunder, Himbeere', 'Frühtracht schleudern, Schwarmkontrolle fortsetzen, Königinnenzucht.'],
  [1900, 'Hochsommer', 'Linde, Edelkastanie, Waldtracht', 'Sommertracht ernten, Varroabefall messen, nach Abschleudern behandeln.'],
  [2500, 'Spätsommer', 'Heide, Sonnenblume, Phacelia', 'Sommerbehandlung, Auffütterung, Völker auf Weiselrichtigkeit prüfen und vereinigen.'],
];
const HERBST = { 9: ['Frühherbst', 'Efeu, Herbstzeitlose, Holunderreife', 'Einfütterung abschließen, Fluglöcher einengen, Varroakontrolle (Windel).'],
  10: ['Vollherbst', 'Efeu, Laubverfärbung', 'Mäusegitter anbringen, Futtervorrat prüfen, Beuten sturmfest machen.'],
  11: ['Spätherbst', 'Laubfall', 'Brutfreiheit abwarten, Winterbehandlung (Oxalsäure) vorbereiten, Material pflegen.'] };
function phase(gts, datum) {
  const m = +datum.slice(5, 7);
  const [name, zeiger, tipp] = m === 12 ? PHASEN[0].slice(1) : HERBST[m] && (m > 9 || gts >= 2500) ? HERBST[m] : (PHASEN.find(p => gts < p[0]) || PHASEN[6]).slice(1);
  return { name, zeiger, tipp };
}
// Geschätzte Blühfenster nach Grünlandtemperatursumme (Richtwerte)
const TRACHTEN = [['Hasel', 30, 150, 'Pollen'], ['Erle', 50, 170, 'Pollen'], ['Salweide', 150, 300, 'Nektar + Pollen'], ['Kirsche / Schlehe', 300, 420, 'Nektar + Pollen'], ['Löwenzahn', 360, 560, 'Nektar + Pollen'],
  ['Apfel / Obstblüte', 430, 560, 'Nektar + Pollen'], ['Raps', 450, 720, 'Nektar + Pollen'], ['Rosskastanie', 520, 700, 'Nektar + Pollen'], ['Robinie (Akazie)', 800, 980, 'Nektar'], ['Himbeere / Brombeere', 900, 1500, 'Nektar + Pollen'],
  ['Linde', 1200, 1650, 'Nektar + Honigtau'], ['Edelkastanie', 1350, 1700, 'Nektar + Pollen'], ['Sonnenblume', 1700, 2300, 'Nektar + Pollen'], ['Phacelia / Buchweizen', 1900, 2900, 'Nektar'], ['Heide', 2300, 2900, 'Nektar'], ['Efeu', 2900, 4200, 'Nektar + Pollen']];
// Eigene Blühbeobachtungen [{pflanze, gts}] → Standortfaktor k und beobachteter Blühbeginn je Pflanze
function standortFaktor(beob) {
  const je = {}; let ist = 0, soll = 0;
  for (const [name, von] of TRACHTEN) {
    const g = beob.filter(b => b.pflanze === name && b.gts > 0).map(b => b.gts);
    if (g.length) { je[name] = g.reduce((a, b) => a + b) / g.length; ist += je[name]; soll += von; }
  }
  return { k: soll ? Math.min(1.6, Math.max(0.6, ist / soll)) : 1, je, n: Object.keys(je).length };
}
const POLLEN = { alder_pollen: 'Erle', birch_pollen: 'Birke', grass_pollen: 'Gräser', mugwort_pollen: 'Beifuß', ragweed_pollen: 'Ragweed' };

// ---------- Arbeiten im Jahreslauf ----------
// von/bis = Grünlandtemperatursumme, ab/bisTag = Kalenderfenster 'MM-TT'. Texte je Beutengruppe unter beute.
// wetter: welcher Tag passt (durchsicht = warm und trocken, as = 15–25 °C, kalt = Frostwetter)
const MEILENSTEINE = [
  { id: 'reinigung', von: 60, bis: 200, pflanze: 'Hasel und Erle blühen', titel: 'Reinigungsflug und Futterkontrolle', wetter: 'durchsicht',
    text: 'Flugloch beobachten, Beute anheben und Gewicht prüfen. Bei knappem Vorrat Futterwabe oder Futterteig geben, Boden reinigen.' },
  { id: 'fruehjahr', von: 200, bis: 300, pflanze: 'Forsythie und Salweide blühen', titel: 'Frühjahrsdurchsicht', wetter: 'durchsicht',
    text: 'Weiselrichtigkeit, Brutnest, Futter (mind. 5 kg) und Volksstärke prüfen. Schwache Völker vereinigen, alte Waben entnehmen.' },
  { id: 'erw1', von: 250, bis: 330, pflanze: 'Salweide in Vollblüte', wetter: 'durchsicht', beute: {
    magazin: ['1. Erweitern: zweite Brutraumzarge', 'Sind alle Wabengassen der ersten Zarge besetzt, zweite Zarge mit ausgebauten Waben und Mittelwänden aufsetzen.'],
    dadant: ['1. Erweitern: Brutraum am Schied', 'Schied versetzen und 1–2 Waben oder Mittelwände ans Brutnest geben, sobald die Randwabe besetzt ist.'],
    flach: ['1. Erweitern: weitere Brut-Flachzarge', 'Flachzargen sind schneller voll: Sobald die oberste Zarge zu zwei Dritteln besetzt ist, die nächste Flachzarge aufsetzen.'],
    sonst: ['1. Erweitern: Brutraum', 'Brutraum um Waben oder Mittelwände erweitern, sobald alle Gassen besetzt sind.'] } },
  { id: 'erw2', von: 300, bis: 430, pflanze: 'Kirschblüte beginnt', wetter: 'durchsicht', beute: {
    magazin: ['2. Erweitern: erster Honigraum', 'Honigraum über dem Absperrgitter aufsetzen, wenn der Brutraum gut besetzt ist. Baurahmen einhängen.'],
    dadant: ['2. Erweitern: erster Honigraum', 'Halbzarge über dem Absperrgitter aufsetzen, Brutraum weiter mit dem Schied anpassen. Baurahmen einhängen.'],
    flach: ['2. Erweitern: erste Honig-Flachzarge', 'Erste Honig-Flachzarge über dem Absperrgitter aufsetzen. Baurahmen einhängen.'],
    sonst: ['2. Erweitern: Honigraum freigeben', 'Honigraum freigeben oder aufsetzen, wenn der Brutraum gut besetzt ist. Baurahmen einhängen.'] } },
  { id: 'schwarm', von: 430, bis: 1200, pflanze: 'Apfelblüte beginnt', titel: 'Schwarmkontrolle alle 7 Tage', wetter: 'durchsicht',
    text: 'Auf bestiftete Weiselzellen achten, Zellen brechen oder Zwischenableger bilden. Drohnenbrut im Baurahmen regelmäßig schneiden.' },
  { id: 'erw3', von: 450, bis: 720, pflanze: 'Rapsblüte beginnt', wetter: 'durchsicht', beute: {
    magazin: ['3. Erweitern: zweiter Honigraum', 'Ist der erste Honigraum zu zwei Dritteln gefüllt, zweiten Honigraum aufsetzen.'],
    dadant: ['3. Erweitern: zweiter Honigraum', 'Ist die erste Halbzarge zu zwei Dritteln gefüllt, die zweite darunter setzen.'],
    flach: ['3. Erweitern: weitere Honig-Flachzargen', 'Eine Flachzarge fasst nur etwa zwei Drittel einer Normalzarge. In guter Tracht früh nachgeben, lieber eine Zarge zu früh als zu spät.'],
    sonst: ['3. Erweitern: Honigraum vergrößern', 'Bei guter Tracht rechtzeitig weiteren Honigraum geben.'] } },
  { id: 'ableger', von: 500, bis: 1100, pflanze: 'Raps in Vollblüte', titel: 'Ableger bilden', wetter: 'durchsicht',
    text: 'Aus starken Völkern Brutwaben mit ansitzenden Bienen entnehmen. Dämpft den Schwarmtrieb und schafft Jungvölker für das nächste Jahr.' },
  { id: 'ernte1', von: 720, bis: 950, pflanze: 'Raps verblüht', titel: 'Frühtracht ernten', wetter: 'durchsicht',
    text: 'Waben ernten, wenn sie zu zwei Dritteln verdeckelt sind und die Spritzprobe besteht (Wassergehalt unter 18 %). Danach Futter prüfen – Trachtlücke.' },
  { id: 'ernte2', von: 1650, bis: 1900, ab: '07-10', bisTag: '07-31', pflanze: 'Linde verblüht', titel: 'Sommertracht ernten (Abschleudern)', wetter: 'durchsicht',
    text: 'Letzte Ernte des Jahres. Honigräume abnehmen, Fluglöcher einengen (Räuberei), sofort eine Futtergabe als Überbrückung.' },
  { id: 'varroa1', von: 1750, bis: 2300, ab: '07-20', bisTag: '08-31', pflanze: 'nach dem Abschleudern', titel: 'Varroa: Befall messen und Sommerbehandlung', wetter: 'as',
    text: 'Windel 3 Tage einlegen und Milbenfall zählen. Behandlung nach Befall, z. B. Ameisensäure bei 15–25 °C und trockenem Wetter.' },
  { id: 'fuettern', von: 1900, bis: 2700, ab: '08-01', bisTag: '09-20', pflanze: 'Spätsommer', titel: 'Auffüttern', beute: {
    magazin: ['Auffüttern', 'Abends füttern, bis der Wintervorrat erreicht ist: rund 18–22 kg zweizargig, 12–15 kg einzargig. Bis Mitte September abschließen.'],
    dadant: ['Auffüttern', 'Abends füttern, bis rund 18–22 kg im Brutraum sind. Volk mit dem Schied auf die besetzten Waben einengen. Bis Mitte September abschließen.'],
    flach: ['Auffüttern', 'Abends füttern, bis rund 18–22 kg erreicht sind. Auf zwei bis drei Flachzargen einwintern. Bis Mitte September abschließen.'],
    sonst: ['Auffüttern', 'Abends füttern, bis rund 15–20 kg Wintervorrat erreicht sind. Bis Mitte September abschließen.'] } },
  { id: 'varroa2', ab: '09-10', bisTag: '10-05', pflanze: 'Frühherbst', titel: 'Varroa-Nachkontrolle', wetter: 'as',
    text: 'Milbenfall erneut messen. Bei mehr als 5 Milben pro Tag zweite Behandlung. Weiselrichtigkeit prüfen, schwache Völker vereinigen.' },
  { id: 'maus', ab: '10-01', bisTag: '11-15', pflanze: 'Laubverfärbung', titel: 'Einwintern: Mäusegitter und Sturmsicherung',
    text: 'Mäusegitter anbringen, Beuten sichern, Futtervorrat am Gewicht prüfen. Völker ab jetzt nicht mehr öffnen.' },
  { id: 'winterfrost', ab: '10-01', bisTag: '12-31', pflanze: 'etwa 3 Wochen nach einer Kälteperiode', titel: 'Winterbehandlung (Oxalsäure)', wetter: 'kalt',
    text: 'Bei Brutfreiheit einmalig behandeln. Für das Träufeln sollte das Volk eng in der Traube sitzen, also bei Temperaturen um den Gefrierpunkt.' },
];

function besterTag(tage, art) {
  const wie = t => `${tagText(t.datum)}, ${Math.round(t.tmax)} °C, ${t.regen < 1 ? 'trocken' : t.regen.toFixed(1).replace('.', ',') + ' mm Regen'}`;
  let t, vorwort = 'Empfohlener Tag';
  if (art === 'kalt') { t = tage.find(t => t.tmax <= 5 && t.regen < 2); if (!t) { t = [...tage].sort((a, b) => a.tmax - b.tmax)[0]; vorwort = 'Noch zu warm, kältester Tag'; } }
  else if (art === 'as') t = tage.find(t => t.tmax >= 15 && t.tmax <= 25 && t.regen < 2 && !(t.boe > 43.2));   // Böen über 12 m/s
  else if (art === 'durchsicht') {
    // Tage mit Stundenvorhersage zählen nur über die Flugstunden, die übrigen nach der Tagesregel
    t = tage.find(t => t.flugstunden != null ? t.flugstunden >= 4 : t.tmax >= 15 && t.regen < 1 && t.wind < 30);
    if (t?.flugstunden != null) return { datum: t.datum, text: `${vorwort}: ${new Date(t.datum + 'T12:00').toLocaleDateString('de-AT', { weekday: 'long' })}, ${t.von}–${t.bis} Uhr gut, ${Math.round(t.tmax)} °C` };
    if (!t) { t = tage.find(t => t.tmax >= 12 && t.regen < 3); vorwort = 'Bedingt geeignet (kurz halten)'; }
  }
  else return null;
  return t ? { datum: t.datum, text: `${vorwort}: ${wie(t)}` } : { datum: null, text: 'In den nächsten 7 Tagen kein passendes Wetter' };
}

// Liefert alle Arbeiten für einen Beutentyp mit Stand (kommt / jetzt / vorbei), Zeitprognose und Wetterempfehlung
// k = Standortfaktor aus eigenen Blühbeobachtungen (1 = Richtwert); winter = { ein: Einwintern abgehakt, regeln, fest: schon fällig seit }
function meilensteine(beute, d, tag, k = 1, winter = {}) {
  const md = tag.slice(5), monat = +tag.slice(5, 7), gruppe = beuteGruppe(beute);
  return MEILENSTEINE.map(m0 => {
    if (m0.id === 'winterfrost') return winterArbeit(m0, d, tag, winter || {});
    const m = m0.von != null ? { ...m0, von: Math.round(m0.von * k), bis: Math.round(m0.bis * k) } : m0;
    const [titel, text] = m.beute ? m.beute[gruppe] : [m.titel, m.text];
    const imGts = m.von != null && d.gts >= m.von && d.gts <= m.bis && monat < 11, imDatum = m.ab != null && md >= m.ab && md <= m.bisTag;
    let stand = 'vorbei', wann = '', empf = null;
    if (imGts || imDatum) { stand = 'jetzt'; empf = besterTag(d.tage, m.wetter); }
    else if (m.von != null ? d.gts < m.von && monat < 10 && !(m.ab && md > m.bisTag) : md < m.ab) {
      stand = 'kommt';
      if (m.von != null) {
        const p = d.prognose.find(p => p.gts >= m.von), schnitt = d.prognose.length ? (d.prognose[d.prognose.length - 1].gts - d.gts) / d.prognose.length : 0;
        const tage = schnitt > 0.5 ? Math.round((m.von - d.gts) / schnitt) : null;
        wann = p ? `voraussichtlich ab ${tagText(p.datum)}` : tage && tage < 90 ? `in etwa ${tage} Tagen` : `ab Wärmesumme ${m.von}`;
      } else wann = `ab ${m.ab.slice(3)}.${m.ab.slice(0, 2)}.`;
    }
    return { id: m.id, titel, text, pflanze: m.pflanze, stand, wann, empf, allgemein: !m.beute };
  });
}

// ---------- Winterbehandlung nach Frost ----------
// Kälteperiode (frost Frostnächte in 7 Tagen) startet die Uhr; nach warte Tagen ohne Warmphase (warm Tage tmax > grenze) ist sie fällig,
// aber nicht vor dem frühesten Datum frueh (MM-TT), weil die Völker davor meist noch brüten
const WINTER_STANDARD = { frost: 3, warm: 3, warte: 21, grenze: 12, stichtag: '12-20', frueh: '11-15' };
function winterRegeln(r) {
  r = r || {};
  const ganz = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;
  // Stichtag und frühestes Datum müssen echte Tage sein (kein 31.11.) und im Bereich von–bis liegen
  const echt = s => /^\d\d-\d\d$/.test(s) && +s.slice(3) >= 1 && +s.slice(3) <= new Date(2000, +s.slice(0, 2), 0).getDate();
  const tagIn = (v, a, b) => typeof v === 'string' && echt(v) && v >= a && v <= b;
  return {
    frost: ganz(r.frost, 1, 7) ? r.frost : WINTER_STANDARD.frost,
    warm: ganz(r.warm, 1, 14) ? r.warm : WINTER_STANDARD.warm,
    warte: ganz(r.warte, 7, 42) ? r.warte : WINTER_STANDARD.warte,
    grenze: typeof r.grenze === 'number' && r.grenze >= 5 && r.grenze <= 20 ? r.grenze : WINTER_STANDARD.grenze,
    stichtag: tagIn(r.stichtag, '11-15', '12-31') ? r.stichtag : WINTER_STANDARD.stichtag,
    frueh: tagIn(r.frueh, '10-01', '12-31') ? r.frueh : WINTER_STANDARD.frueh,
  };
}
const plusTage = (datum, n) => { const d = new Date(datum + 'T12:00'); d.setDate(d.getDate() + n); return iso(d); };
// Zustand nur aus der Tagesliste gerechnet (kein gespeicherter Zähler): tage = [{ datum, tmin, tmax }] seit 1.10., Lücken und null erlaubt
function winterStand(tage, tag, regeln) {
  const r = winterRegeln(regeln), jahr = tag.slice(0, 4);
  // doppelte Tage nur einmal (der erste Eintrag gilt)
  const gesehen = new Set(), liste = (tage || []).filter(t => t.datum >= jahr + '-10-01' && t.datum <= tag && !gesehen.has(t.datum) && gesehen.add(t.datum)).sort((a, b) => a.datum < b.datum ? -1 : 1);
  let start = null, nachte = [], warmTage = 0, neu = false, seit = null, grund = null;
  const inWoche = d => { const von = plusTage(d, -6); return nachte.filter(n => n >= von && n <= d).length; };
  // brutfrei ab dem späteren Tag von „start + Wartezeit“ und frühestem Datum
  const frueh = jahr + '-' + r.frueh, abTag = s => { const a = plusTage(s, r.warte); return a > frueh ? a : frueh; };
  for (const t of liste) {
    if (start && t.datum >= abTag(start)) { seit = abTag(start); grund = 'brutfrei'; break; }
    if (t.tmax != null) warmTage = t.tmax > r.grenze ? warmTage + 1 : 0;
    // neu nur bei laufender Uhr oder Frostnacht in den 7 Tagen davor; gelöscht wird immer
    if (warmTage >= r.warm && (start || nachte.length)) { neu = !!start || inWoche(t.datum) > 0; start = null; nachte = []; }
    if (t.tmin != null && t.tmin < 0) nachte.push(t.datum);
    if (!start && inWoche(t.datum) >= r.frost) { start = t.datum; neu = false; }
  }
  if (!seit && start && tag >= abTag(start)) { seit = abTag(start); grund = 'brutfrei'; }
  else if (!seit && tag.slice(5) >= r.stichtag) { seit = jahr + '-' + r.stichtag; grund = 'stichtag'; }
  return { stand: seit ? 'faellig' : start ? 'laeuft' : 'zaehlt', frost: inWoche(tag), start, ab: start ? abTag(start) : null, seit, grund, neu };
}
// Arbeit „Winterbehandlung“ nach Zustand: sichtbar 1.10.–31.12. ab abgehaktem Einwintern, spätestens 15.11.
// w.fest = Datum, an dem die App die Fälligkeit dieses Jahr schon festgestellt hat: dann bleibt sie fällig (auch ohne Einwintern)
const kurzDatum = datum => `${+datum.slice(8)}.${+datum.slice(5, 7)}.`;
function winterArbeit(m, d, tag, w) {
  const md = tag.slice(5), aus = (stand, wann, empf = null, seit = null) => ({ id: m.id, titel: m.titel, text: m.text, pflanze: m.pflanze, stand, wann, empf, allgemein: true, seit });
  if (md < m.ab || md > m.bisTag) return aus('kommt', 'nach dem Einwintern');
  // nur ein echtes Datum JJJJ-MM-TT aus diesem Jahr zählt (Sicherungen können Unsinn enthalten)
  const fest = typeof w.fest === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(w.fest) && w.fest.slice(0, 4) === tag.slice(0, 4) ? w.fest : null;
  if (!fest && !w.ein && md < '11-15') return aus('kommt', 'nach dem Einwintern');
  // d.frost null = Abruf gescheitert; fehlt es ganz (alter Zwischenspeicher), gilt die leere Liste
  const r = winterRegeln(w.regeln), s = winterStand(d.frost || [], tag, r);
  if (!fest && s.stand !== 'faellig') {
    if (d.frost === null) return aus('kommt', 'Wetterdaten für die Frostzählung fehlen');
    // Zählstand mit Hinweis, wenn Tage der Zählung am Stand gemessen wurden
    const vom = d.frostStand > 0 ? ' · Temperatur vom Stand' : '';
    if (s.stand === 'zaehlt') return aus('kommt', (s.neu ? `Wieder warm – Zählung beginnt neu (${s.frost} von ${r.frost} Frostnächten)` : `Frost zählt: ${s.frost} von ${r.frost} Frostnächten`) + vom);
    return aus('kommt', `Kälteperiode seit ${kurzDatum(s.start)} – brutfrei voraussichtlich ab ${kurzDatum(s.ab)}` + vom);
  }
  const e = besterTag(d.tage, 'kalt');
  const vor = s.stand !== 'faellig' || s.grund !== 'stichtag' ? '' : s.start ? `Stichtag erreicht – Wartezeit noch nicht um (brutfrei voraussichtlich ab ${kurzDatum(s.ab)}), bitte am Volk prüfen. `
    : 'Keine Kälteperiode – Brutfreiheit unsicher, bitte am Volk prüfen. ';
  return aus('jetzt', '', { ...e, text: vor + e.text }, fest || s.seit);
}

// ---------- Benachrichtigungen ----------
// Zustand liegt im Cache-Speicher, weil der Service Worker localStorage nicht lesen kann
async function statusLesen(name) { const r = await (await caches.open('imkerei-status')).match('status/' + name); return r ? r.json() : null; }
async function statusSchreiben(name, wert) { await (await caches.open('imkerei-status')).put('status/' + name, new Response(JSON.stringify(wert))); }

// VIS-Meldung (Österreich): Stichtage 30.4. und 31.10., zu melden bis 30.6. bzw. 31.12.
const VIS_LINK = 'https://vis.statistik.at/';
function visFenster(tag) {
  const j = tag.slice(0, 4), md = tag.slice(5);
  return md >= '04-30' && md <= '06-30' ? { id: j + '-F', stichtag: `30.04.${j}`, frist: `30.06.${j}` }
    : md >= '10-31' ? { id: j + '-H', stichtag: `31.10.${j}`, frist: `31.12.${j}` } : null;
}
const meldungOptionen = h => ({ body: h.text, icon: 'icon-192.png', badge: 'icon-192.png', tag: h.ersetzt || h.key, data: { url: h.url || null },
  actions: h.url ? [{ action: 'link', title: 'Zum VIS anmelden' }, { action: 'app', title: 'App öffnen' }] : [] });

// Arbeiten ohne beutenspezifischen Text zählen je Standplatz nur einmal
const hinweisKey = (tag, standortId, gruppe, m) => `${tag.slice(0, 4)}|${standortId}|${m.allgemein ? '*' : gruppe}|${m.id}`;
async function sammleHinweise(st) {
  const tag = heute(), liste = [], vis = visFenster(tag);
  // Mit Bestätigungspflicht enthält der Schlüssel das Datum: Erinnerung kommt täglich, bis bestätigt wurde
  if (vis && st.vis && !st.vis.aus && !st.vis.bestaetigt[vis.id]) liste.push({ key: st.vis.ohneBestaetigung ? `vis|${vis.id}` : `vis|${vis.id}|${tag}`, ersetzt: `vis|${vis.id}`, url: VIS_LINK,
    titel: 'VIS-Meldung fällig', text: `Stichtag ${vis.stichtag}: ${st.vis.voelker} Völker an ${st.vis.standorte} Standplätzen melden, Frist ${vis.frist}.${st.vis.ohneBestaetigung ? '' : ' Danach in der App bestätigen.'}` });
  for (const a of st.aufgaben) if (a.faellig <= tag) liste.push({ key: `a|${a.id}|${a.faellig}`, titel: a.faellig < tag ? 'Aufgabe überfällig' : 'Aufgabe heute fällig', text: a.titel });
  for (const s of st.standorte) {
    if (!s.beuten.length) continue;
    // standTage: von der App gespiegelte Werte vom Stand (fehlt im alten Zustand → nur Open-Meteo)
    let d; try { d = await holeWetter(s.lat, s.lon, { stand: s.standTage }); } catch { continue; }
    for (const [gruppe, beute] of new Map(s.beuten.map(b => [beuteGruppe(b), b])))
      for (const m of meilensteine(beute, d, tag, s.k || 1, { ein: s.ein, regeln: st.winter, fest: s.fest })) if (m.stand === 'jetzt' && !liste.some(h => h.key === hinweisKey(tag, s.id, gruppe, m)))
        liste.push({ key: hinweisKey(tag, s.id, gruppe, m), titel: `${s.name}: ${m.titel}`, text: `${m.pflanze[0].toUpperCase() + m.pflanze.slice(1)}. ${m.text}${m.empf ? ' ' + m.empf.text + '.' : ''}` });
  }
  return liste;
}
// Zeigt jeden Hinweis genau einmal
async function benachrichtige(zeigen) {
  const st = await statusLesen('daten');
  if (!st?.push) return 0;
  const gemeldet = await statusLesen('gemeldet') || {};
  let n = 0;
  for (const h of await sammleHinweise(st)) if (!gemeldet[h.key]) { await zeigen(h); gemeldet[h.key] = 1; n++; }
  await statusSchreiben('gemeldet', gemeldet);
  return n;
}
