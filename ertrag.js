// Trachtpotenzial: Felder im Flugradius (AMA INVEKOS) × Honig-Richtwerte je Hektar × Trockenheitsfaktor,
// abgeglichen mit den eigenen Ernten am Standplatz. Wird vor app.js geladen und nutzt dessen Hilfsfunktionen erst zur Laufzeit.

const INVEKOS = 'https://gis.lfrz.gv.at/api/geodata/i009501/ogc/features/v1';
// Gruppen: Muster auf die AMA-Kulturbezeichnung, Honig-Richtwert kg/ha (von–bis), Blütemonate. Reihenfolge zählt (erster Treffer).
const NEKTAR = [
  ['robinie', 'Robinie', n => /ROBINIE/.test(n) && !/OHNE ROBINIE/.test(n), 200, 600, [5, 6]],
  ['raps', 'Raps / Rübsen', n => /RAPS|RÜBSEN/.test(n), 30, 100, [4, 5]],
  ['sonnenblume', 'Sonnenblume', n => /SONNENBLUME/.test(n), 10, 40, [7, 8]],
  ['kuerbis', 'Kürbis', n => /KÜRBIS/.test(n), 10, 40, [6, 8]],
  ['phacelia', 'Phacelia', n => /PHACELIA/.test(n), 150, 500, [6, 8]],
  ['buchweizen', 'Buchweizen', n => /BUCHWEIZEN/.test(n), 50, 150, [7, 8]],
  ['senf', 'Senf, Ölrettich, Leindotter', n => /SENF|ÖLRETTICH|LEINDOTTER/.test(n), 20, 80, [5, 9]],
  ['kleegras', 'Kleegras', n => /KLEEGRAS/.test(n), 10, 40, [5, 9]],
  ['klee', 'Klee', n => /KLEE/.test(n), 30, 100, [5, 9]],
  ['luzerne', 'Luzerne', n => /LUZERNE/.test(n), 20, 80, [6, 8]],
  ['esparsette', 'Esparsette', n => /ESPARSETTE/.test(n), 100, 200, [5, 6]],
  ['feldfutter', 'Feldfutter (Gräser)', n => /FELDFUTTER|ACKERGRAS|WEIDELGRAS|FUTTERGRAS/.test(n), 0, 0, [5, 9]],
  ['ackerbohne', 'Ackerbohne', n => /ACKERBOHNE|PFERDEBOHNE/.test(n), 10, 30, [5, 6]],
  ['soja', 'Sojabohne', n => /SOJA/.test(n), 0, 10, [7, 7]],
  ['lein', 'Lein', n => /LEIN/.test(n), 5, 20, [6, 7]],
  ['heil', 'Heil- und Gewürzpflanzen', n => /HEILPFLANZE|GEWÜRZ|MARIENDISTEL|KORIANDER|FENCHEL|KÜMMEL|LAVENDEL/.test(n), 10, 50, [6, 8]],
  ['kastanie', 'Edelkastanie', n => /EDELKASTANIE/.test(n), 50, 150, [6, 7]],
  ['obst', 'Obst', n => /ÄPFEL|BIRNEN|KIRSCHEN|ZWETSCHKEN|PFLAUMEN|MARILLEN|PFIRSICHE|OBST/.test(n), 20, 50, [4, 5]],
  ['beeren', 'Strauchbeeren', n => /STRAUCHBEEREN|HIMBEER|BROMBEER|HOLUNDER|APFELBEERE|ARONIA/.test(n), 50, 150, [5, 7]],
  ['hecke', 'Hecken und Feldgehölze', n => /HECKE|FELDGEHÖLZ|GEBÜSCH|UFERGEHÖLZ/.test(n), 20, 80, [4, 6]],
  ['brache', 'Brachen und Blühflächen', n => /BRACHE|BLÜHFLÄCHE|BIODIVERSITÄT/.test(n), 10, 50, [5, 9]],
  ['wiese_ext', 'Extensive Wiesen und Hutweiden', n => /EINMÄHDIG|HUTWEIDE|STREUWIESE|BERGMÄHDER|(?:^|[^A-ZÄÖÜ])ALM/.test(n), 10, 40, [5, 7]],
  ['wiese_2', 'Wiesen mit zwei Nutzungen', n => /ZWEI NUTZUNGEN/.test(n), 5, 20, [5, 6]],
  ['wiese_int', 'Intensive Wiesen und Weiden', n => /DREI UND MEHR|WECHSELWIESE|DAUERWEIDE|ACKERWEIDE/.test(n), 0, 5, [4, 5]],
];
const MONAT = ['', 'Jän', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
// Eigene Richtwerte (unter Anpassen) gehen vor
const nektarWert = g => db.einstellungen.nektar?.[g[0]] || [g[3], g[4]];
// AMA-Codes (snar_code) gehen vor dem Namen; am Dienst bestätigt (Raum Ternitz und Semmering, INVEKOS 2025_2)
// 710 „Sonstige Grünlandflächen“: extensive Wiese (29.11.2026; vorher ohne Gruppe)
const SNAR_CODES = { 359: 'hecke', 360: 'hecke', 701: 'wiese_ext', 707: 'wiese_ext', 710: 'wiese_ext', 715: 'wiese_int', 716: 'wiese_2', 717: 'wiese_int', 721: 'brache', 771: 'brache', 992: 'wiese_ext' };
function nektarGruppe(name, code) {
  const k = SNAR_CODES[code];
  return k ? NEKTAR.find(g => g[0] === k) : NEKTAR.find(g => g[2](String(name).toUpperCase()));
}
// Gruppen ohne Tracht (nur für die Karte): Muster auf Großbuchstaben, erster Treffer
const OHNE_TRACHT = [
  ['getreide', 'Getreide', n => /WEIZEN|GERSTE|ROGGEN|HAFER|TRITICALE|DINKEL|EMMER|EINKORN|HIRSE|GETREIDE/.test(n)],
  ['mais', 'Mais', n => /MAIS/.test(n)],
  ['hackfrucht', 'Kartoffeln und Rüben', n => /KARTOFFEL|ERDÄPFEL|RÜBE/.test(n)],
  ['gemuese', 'Gemüse und Erdbeeren', n => /GEMÜSE|SALAT|KRAUT|ZWIEBEL|KAROTTE|SPARGEL|ERDBEER/.test(n)],
  ['wein', 'Wein', n => /WEIN|REBEN|REBFL/.test(n)],
];
const OT_SONST = ['sonstige', 'Sonstige Flächen'];
// Gruppe eines Feldes; tracht = Richtwert bis > 0
function feldGruppe(name, code) {
  const g = nektarGruppe(name, code);
  if (g) return { key: g[0], name: g[1], tracht: nektarWert(g)[1] > 0 };
  const u = String(name).toUpperCase(), t = OHNE_TRACHT.find(x => x[2](u));
  return { key: (t || OT_SONST)[0], name: (t || OT_SONST)[1], tracht: false };
}
// Standardfarben je Gruppe (Gelb = Raps); eigene Farben unter db.einstellungen.feldFarben gehen vor
const FARBEN_STANDARD = {
  robinie:'#efe9b0', raps:'#e0a100', sonnenblume:'#f59000', kuerbis:'#d98a3d', phacelia:'#8a5cc8',
  buchweizen:'#d98aa8', senf:'#e6d24a', kleegras:'#f0a8cc', klee:'#e24e98', luzerne:'#7a5ad0',
  esparsette:'#c85a98', feldfutter:'#9aa87a', ackerbohne:'#c3b35e', soja:'#aeb84a', lein:'#7f9bd6',
  heil:'#b588c8', kastanie:'#c89a5a', obst:'#f08a8a', beeren:'#c04e74', hecke:'#2e7d32',
  brache:'#b4d44a', wiese_ext:'#3f9a3f', wiese_2:'#6bb26b', wiese_int:'#a2d6a2',
  getreide:'#e8dcc0', mais:'#d8c090', hackfrucht:'#c6afa0', gemuese:'#bfccb0', wein:'#9a4a5a', sonstige:'#c9c9c9',
};
const istHex = v => /^#[0-9a-fA-F]{6}$/.test(v);
const feldFarbe = key => { const e = db.einstellungen.feldFarben?.[key]; return istHex(e) ? e : (FARBEN_STANDARD[key] || FARBEN_STANDARD.sonstige); };
// Leaflet-Stil: Trachtflächen kräftiger gefüllt, Rand dünn
const feldStil = n => ({ weight:1, color:'#444', opacity:0.6, fillColor: feldFarbe(n.key), fillOpacity: n.tracht ? 0.55 : 0.35 });

// ---------- Felder aus INVEKOS ----------
// Die Liste der Datensätze (/collections) darf der Browser nicht lesen, die Felder selbst schon.
// Deshalb je Jahr die möglichen Namen probieren: ab 2022 erst die Winterrevision (_2), dann den Sommerstand (_1).
const invekosIds = {}, INVEKOS_AB = 2015;
const invekosJahre = () => Array.from({ length: +heute().slice(0, 4) - INVEKOS_AB + 1 }, (_, i) => String(+heute().slice(0, 4) - i));
async function invekosId(jahr) {
  if (jahr in invekosIds) return invekosIds[jahr];
  for (const n of +jahr >= 2022 ? [`${jahr}_2`, `${jahr}_1`] : [jahr]) {
    const id = `i009501:invekos_schlaege_${n}_polygon`;
    try { if ((await fetch(`${INVEKOS}/collections/${encodeURIComponent(id)}/items?limit=1&f=json`)).ok) return invekosIds[jahr] = id; } catch { /* gibt es nicht */ }
  }
  return invekosIds[jahr] = null;
}
// Neuestes Jahr mit Felddaten
async function invekosNeuestes() { for (const j of invekosJahre()) if (await invekosId(j)) return j; return null; }
// Mittel der Punkte des ersten Außenrings → [lon, lat]
function mitte(g) {
  const ring = g.type === 'Polygon' ? g.coordinates[0] : g.coordinates[0][0];
  return [ring.reduce((a, p) => a + p[0], 0) / ring.length, ring.reduce((a, p) => a + p[1], 0) / ring.length];
}
// Fläche in ha aus der Geometrie (Gauß'sche Flächenformel in km, Löcher abgezogen, MultiPolygon summiert)
function flaecheHa(g) {
  const kx = 111.32 * Math.cos(mitte(g)[1] * Math.PI / 180);
  const ringKm2 = ring => Math.abs(ring.reduce((a, p, i) => { const q = ring[(i + 1) % ring.length]; return a + p[0] * kx * q[1] * 111.32 - q[0] * kx * p[1] * 111.32; }, 0)) / 2;
  const polygone = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
  return polygone.reduce((a, [aussen, ...loecher]) => a + ringKm2(aussen) - loecher.reduce((b, l) => b + ringKm2(l), 0), 0) * 100;
}
// Alle Seiten einer INVEKOS-Collection im Rechteck (der Dienst liefert höchstens 100 je Seite); zeit = Zeitgrenze je Seite in ms
async function invekosItems(id, bbox, beiSeite, { zeit } = {}) {
  let url = `${INVEKOS}/collections/${encodeURIComponent(id)}/items?bbox=${bbox}&limit=1000&f=json`, seite = 0;
  while (url && seite < 60) {
    const res = await fetch(url, zeit ? { signal: AbortSignal.timeout(zeit) } : undefined); if (!res.ok) throw Object.assign(new Error('HTTP ' + res.status), { status: res.status });
    const j = await res.json(); seite++;
    beiSeite(j.features || [], seite, j.numberMatched);
    url = j.links?.find(l => l.rel === 'next')?.href;
  }
}
// Alle Schläge, deren Mitte im Flugradius liegt; liefert Fläche je Kulturart, den AMA-Code je Kulturart,
// alle Flächen für die Karte (flaechen) und davon die Trachtflächen (nektarFlaechen, dieselben Objekte).
// id: genau diese Collection (sonst die des Jahres). Je Fläche amaId wie am Server (geo_id, sonst fs_kennung, leer → null)
// und amaGeo (Nummer kommt aus geo_id).
async function felderHolen(s, jahr, r, info, id = null) {
  id ??= await invekosId(jahr); if (!id) throw new Error('Für ' + jahr + ' gibt es noch keine Felddaten');
  const dLat = r / 111.32, kx = Math.cos(s.lat * Math.PI / 180), dLon = dLat / kx;
  const bbox = [s.lon - dLon, s.lat - dLat, s.lon + dLon, s.lat + dLat].map(x => x.toFixed(5)).join(',');
  const kulturen = {}, codes = {}, nektarFlaechen = [], flaechen = [];
  let geladen = 0;
  await invekosItems(id, bbox, (features, seite, gesamt) => {
    geladen += features.length;
    info(`Lade Felder ${jahr} … ${zahl(geladen, 0)}${gesamt ? ' von ' + zahl(gesamt, 0) : ''}`);
    for (const f of features) {
      const g = f.geometry; if (!g) continue;
      const [x, y] = mitte(g);
      const d2 = ((y - s.lat) * 111.32) ** 2 + ((x - s.lon) * 111.32 * kx) ** 2;
      if (d2 > r * r) continue;
      const name = f.properties.snar_bezeichnung || 'unbekannt', ha = f.properties.sl_flaeche_brutto_ha || 0, code = f.properties.snar_code ?? null;
      kulturen[name] = (kulturen[name] || 0) + ha;
      if (code != null) codes[name] = code;
      const gr = feldGruppe(name, code), n = { g, key: gr.key, gruppe: gr.name, name, ha, code, tracht: gr.tracht, km: Math.sqrt(d2) };   // km: Standplatz → Feldmitte
      const p = f.properties, roh = p.geo_id ?? p.fs_kennung, zahlId = roh == null || roh === '' ? NaN : Number(roh);
      n.amaId = Number.isFinite(zahlId) ? zahlId : null;
      n.amaGeo = p.geo_id != null && p.geo_id !== '' && n.amaId != null;
      flaechen.push(n); if (n.tracht) nektarFlaechen.push(n);
    }
  });
  return { kulturen, codes, nektarFlaechen, flaechen };
}
// Landschaftselemente (Hecken, Feldgehölze) aus den INVEKOS-Referenzen; der Dienst filtert ref_art nicht, die Fläche steht dort als 0
const LSE_NAME = 'LANDSCHAFTSELEMENT HECKE / FELDGEHÖLZ';
async function lseHolen(s, jahr, r, nektarFlaechen) {
  try {
    const id = (await invekosId(jahr))?.replace('schlaege', 'referenzen'), gr = nektarGruppe(LSE_NAME);
    if (!id || !(nektarWert(gr)[1] > 0)) return [];
    const dLat = r / 111.32, kx = Math.cos(s.lat * Math.PI / 180), dLon = dLat / kx;
    const bbox = [s.lon - dLon, s.lat - dLat, s.lon + dLon, s.lat + dLat].map(x => x.toFixed(5)).join(',');
    // Schon als Schlag mit Code 359/360 gemeldete Hecken nicht doppelt zählen
    const hecken = nektarFlaechen.filter(n => n.code === 359 || n.code === 360).map(n => n.g.type === 'Polygon' ? [n.g.coordinates] : n.g.coordinates);
    const liste = [];
    await invekosItems(id, bbox, features => {
      for (const f of features) {
        const g = f.geometry; if (!g || f.properties.ref_art !== 'LSE_FL') continue;
        const m = mitte(g);
        const d2 = ((m[1] - s.lat) * 111.32) ** 2 + ((m[0] - s.lon) * 111.32 * kx) ** 2;
        if (d2 > r * r) continue;
        if (hecken.some(polygone => polygone.some(ringe => punktInRingen(m, ringe)))) continue;
        liste.push({ g, gruppe: gr[1], key: gr[0], name: LSE_NAME, ha: flaecheHa(g), code: null, tracht: true, km: Math.sqrt(d2) });
      }
    }, { zeit: 20000 });
    return liste;
  } catch { return []; }
}

// ---------- Niederschlag: letzte 6 Monate gegenüber den Vorjahren ----------
async function niederschlag(s) {
  const key = 'imkerei-nd-' + s.lat.toFixed(3) + ',' + s.lon.toFixed(3), c = JSON.parse(localStorage.getItem(key) || 'null');
  if (c && Date.now() - c.t < 864e5) return c.d;
  const ende = iso(new Date(Date.now() - 6 * 864e5));
  const j = await (await fetch(`https://archive-api.open-meteo.com/v1/archive?latitude=${s.lat}&longitude=${s.lon}&start_date=2010-01-01&end_date=${ende}&daily=precipitation_sum&timezone=auto`, { signal: AbortSignal.timeout(20000) })).json();
  const d = { time: j.daily.time, p: j.daily.precipitation_sum };
  try { localStorage.setItem(key, JSON.stringify({ t: Date.now(), d })); } catch { /* Speicher voll: ohne Zwischenspeicher weiter */ }
  return d;
}
// Laufendes Jahr: die letzten 180 Tage bis heute. Frühere Jahre: 180 Tage bis Ende August (die Tracht-Saison).
function trockenheit(d, jahr) {
  const letzter = d.time[d.time.length - 1], bis = jahr === +heute().slice(0, 4) ? letzter : `${jahr}-08-31` < letzter ? `${jahr}-08-31` : letzter;
  const fenster = k => { const e = new Date(bis); e.setFullYear(e.getFullYear() - k); const a = new Date(e.getTime() - 179 * 864e5); return [iso(a), iso(e)]; };
  const summe = ([a, e]) => { let s = 0, n = 0; d.time.forEach((t, i) => { if (t >= a && t <= e && d.p[i] != null) { s += d.p[i]; n++; } }); return n > 170 ? s : null; };
  const jetzt = summe(fenster(0)), frueher = [];
  for (let k = 1; k <= 10; k++) { const v = summe(fenster(k)); if (v != null) frueher.push(v); }
  if (jetzt == null || frueher.length < 3) return null;
  const mittel = frueher.reduce((a, b) => a + b, 0) / frueher.length, anteil = jetzt / mittel;
  // Faustregel: Nektar geht bei Trockenheit zurück. 100 % Regen → Faktor 1, 50 % → 0,65, Untergrenze 0,3, nasser als üblich höchstens 1,15
  const faktor = Math.min(1.15, Math.max(0.3, 0.3 + 0.7 * anteil));
  return { von: fenster(0)[0], bis, jetzt, mittel, anteil, faktor, jahre: frueher.length };
}

// ---------- Dürreindex SPEI (90 Tage) als Nektarfaktor, sonst die Regenrechnung ----------
function speiFaktor(spei) { return spei >= 0 ? Math.min(1.15, 1 + 0.15 * spei) : spei >= -2 ? 1 + 0.25 * spei : Math.max(0.3, 0.5 + 0.2 * (spei + 2)); }
function speiStufe(spei) { return spei >= 1 ? 'nass' : spei > -1 ? 'normal' : spei > -1.5 ? 'trocken' : spei >= -2 ? 'sehr trocken' : 'extrem trocken'; }
function speiText(w) { return `Dürreindex SPEI 90 Tage: ${vzZahl(w.spei90)} (${speiStufe(w.spei90)}) → Nektarfaktor ${w.faktor.toFixed(2).replace('.', ',')}; Quelle GeoSphere WINFORE`; }
// Stichtag: laufendes Jahr gestern, frühere Jahre der 31. August (Ende der Tracht-Saison)
async function trockenheitHolen(s, jahr) {
  const stichtag = jahr === +heute().slice(0, 4) ? iso(new Date(Date.now() - 864e5)) : `${jahr}-08-31`;
  const w = await gsSpei(s.lat, s.lon, stichtag).catch(() => null);
  if (w) return { art: 'spei', ...w, faktor: speiFaktor(w.spei90) };
  const t = trockenheit(await niederschlag(s), jahr);
  return t ? { art: 'regen', ...t } : null;
}

// ---------- Boden-Wasserspeicher (eBOD) verändert den Trockenheitsfaktor je Fläche ----------
// Wenig Speicher verstärkt die Trockenheit (× 1,3), viel Speicher puffert sie (× 0,7); in nassen Jahren (f ≥ 1) bleibt f
const BODEN_GEWICHT = { gering: 1.3, mittel: 1, hoch: 0.7 };
function bodenFaktor(f, klasse) { return f >= 1 ? f : Math.max(0.3, 1 - (1 - f) * (BODEN_GEWICHT[klasse] ?? 1)); }
// ---------- Entfernung zum Stock: weite Felder zählen weniger (Flugenergie und Flugzeit, Faustregel) ----------
// Bis 500 m zählt ein Feld voll, dann gleichmäßig fallend auf den Randwert bei 3 km. Die Kurve hängt an 3 km, nicht am Flugradius.
const ENTF_NAH = 0.5, ENTF_WEIT = 3, ENTF_STANDARD = 0.5;
// Randwert 0,1 … 1 (einstellungen.entfRand, unter ⚙ Anpassen); 1 = Entfernung nicht einrechnen; fehlt oder unlesbar → 0,5
function entfRand() { const v = db.einstellungen.entfRand; return typeof v === 'number' && isFinite(v) ? Math.min(1, Math.max(0.1, v)) : ENTF_STANDARD; }
// Feld ohne km (alte Daten) zählt voll
function entfFaktor(km, rand = entfRand()) {
  return km == null ? 1 : Math.min(1, Math.max(rand, 1 - (1 - rand) * (km - ENTF_NAH) / (ENTF_WEIT - ENTF_NAH)));
}
// Flächengewichtetes Mittel über die Flächen einer Trachtgruppe; Fläche ohne Bodenangabe zählt als mittel, keine Fläche → f
// mitEntf: je Fläche zusätzlich × Entfernungsfaktor
function gruppenFaktor(flaechen, key, f, mitEntf = true) {
  const rand = entfRand(); let ha = 0, summe = 0;
  for (const n of flaechen) if (n.key === key) { ha += n.ha; summe += n.ha * bodenFaktor(f, n.boden ?? 'mittel') * (mitEntf ? entfFaktor(n.km, rand) : 1); }
  return ha > 0 ? summe / ha : f;
}
// Mittlere Entfernung (km) und mittlerer Entfernungsfaktor (fe) einer Gruppe, flächengewichtet; ohne Fläche mit km → beides null
function gruppenEntf(flaechen, key) {
  const rand = entfRand(); let ha = 0, km = 0, fe = 0;
  for (const n of flaechen) if (n.key === key && n.km != null) { ha += n.ha; km += n.ha * n.km; fe += n.ha * entfFaktor(n.km, rand); }
  return ha > 0 ? { km: km / ha, fe: fe / ha } : { km: null, fe: null };
}
// Setzt n.boden je Fläche (an ihrer Mitte nachgeschlagen) und liefert die Anteile nach Hektar; Bodenkarte nicht erreichbar → alle mittel, null
async function bodenHolen(flaechen) {
  const kacheln = new Map(), ha = { gering: 0, mittel: 0, hoch: 0 };
  try {
    const klassen = await Promise.all(flaechen.map(n => { const [lon, lat] = mitte(n.g); return bodenAmPunkt(lat, lon, kacheln).then(bodenKlasse); }));
    flaechen.forEach((n, i) => n.boden = klassen[i]);
  } catch {
    for (const n of flaechen) n.boden = 'mittel';
    return null;
  }
  for (const n of flaechen) ha[n.boden] += n.ha;
  const summe = ha.gering + ha.mittel + ha.hoch;
  return summe > 0 ? { gering: ha.gering / summe, mittel: ha.mittel / summe, hoch: ha.hoch / summe } : { gering: 0, mittel: 0, hoch: 0 };
}
function bodenText(b) {
  if (!b) return 'Bodenkarte nicht erreichbar';
  const p = x => Math.round(x * 100) + ' %';
  return `Boden-Wasserspeicher im Flugradius: ${p(b.gering)} gering, ${p(b.mittel)} mittel, ${p(b.hoch)} hoch (eBOD, BFW)`;
}
function waldText(w) {
  const p = x => Math.round(x * 100) + ' %';
  return `Wald im Flugradius: ${p(w.anteil)}${w.nadel === null ? '' : `, davon ${p(w.nadel)} Nadelwald – Waldtracht (Honigtau) möglich, nicht vorhersagbar`} (EEA Copernicus 2018)`;
}

// ---------- Felder auf der Karte ----------
// Zeichenstil je Feld kommt aus feldStil(n) (Farbe je Gruppe); hervorgehoben wird das angetippte Feld
const FELD_GEWAEHLT = { weight: 3, color: '#3d2a00', opacity: 1 };
// „WINTERRAPS“ → „Winterraps“
const kulturName = name => name ? name.charAt(0) + name.slice(1).toLowerCase() : 'Unbekannt';
// Kurzname für die Beschriftung im Feld: erstes Wort, höchstens 16 Zeichen
function kulturKurz(name) {
  if (name === LSE_NAME) return 'Hecke';
  const w = kulturName((name || '').split(/[\s,(/]+/).find(Boolean) || name);
  return w.length > 16 ? w.slice(0, 15) + '…' : w;
}
// Text der Zeile unter der Karte (reiner Text, nicht HTML)
// z. B. „Winterraps · 4,1 ha · Raps / Rübsen · Boden: mittel“ oder „Winterweizen · 2,3 ha · Getreide (ohne Tracht)“
function feldInfoText(n) {
  let t = `${kulturName(n.name)} · ${zahl(n.ha, 2)} ha`;
  if (n.gruppe) t += ` · ${n.gruppe}${n.tracht ? '' : ' (ohne Tracht)'}`;
  if (n.boden) t += ` · Boden: ${n.boden}`;   // Boden gibt es nur bei Trachtflächen
  if (n.tracht && n.km != null && entfRand() < 1) t += ` · ${zahl(n.km, 1)} km, zählt ${zahl(entfFaktor(n.km) * 100, 0)} %`;
  return t;
}
// Kulturname im Feld erst ab Zoomstufe 15 und nur für Felder ab 0,5 ha – sonst zu voll
const feldNameZeigen = (zoom, ha) => zoom >= 15 && ha >= 0.5;
// feldGewaehlt: { lage, n } des angetippten Felds oder null
let potNamen = null, feldGewaehlt = null;
// Ebene je gezeichneter Fläche (Fläche → Leaflet-Ebene), neu gefüllt in feldEbene; der Zeitraffer stellt darüber nur den Stil um
const feldLagen = new Map();
// Stil einer Fläche jetzt: im Zeitraffer der Stil des gezeigten Tags, sonst die Gruppenfarbe
function feldStilJetzt(n) { return (typeof zrStilFuer === 'function' && zrStilFuer(n)) || feldStil(n); }
// Einstellung „Nur Trachtfelder“ – fehlt sie (alte Daten), werden alle Felder gezeigt
const nurTrachtAktiv = () => db.einstellungen.felderAlle === false;
// Welche Namen gerade gezeigt werden: Zoom und Größe passen, Feldmitte im sichtbaren Ausschnitt (liste: [tooltip, ha, [lat, lon]])
const feldNamenImAusschnitt = (liste, bounds, zoom) => liste.filter(([, ha, p]) => feldNameZeigen(zoom, ha) && bounds.contains(p));
function feldNamen() {
  if (!potNamen || !karte) return;
  const zeigen = new Set(feldNamenImAusschnitt(potNamen.liste, karte.getBounds(), karte.getZoom()).map(e => e[0]));
  for (const [t] of potNamen.liste) { const an = zeigen.has(t); if (an && !potNamen.hasLayer(t)) potNamen.addLayer(t); else if (!an && potNamen.hasLayer(t)) potNamen.removeLayer(t); }
}
// Zeichnet die Felder neu (Farbe je Gruppe, dünner Rand, Antippen → Zeile unter der Karte, Namen ab Zoom 15) und zoomt auf den Flugkreis.
// Bei „Nur Trachtfelder“ fallen die Flächen ohne Tracht weg, ausgeblendete Gruppen (feldAus) ebenso.
// zoomen = false: Ausschnitt bleibt (beim Umschalten in der Legende)
function feldEbene(s, flaechen, r, zoomen = true) {
  potEbene?.remove(); potNamen?.remove(); feldGewaehlt = null; feldLagen.clear();
  const namen = [], nurT = nurTrachtAktiv();
  const zeigen = flaechen.filter(n => (!nurT || n.tracht) && !feldAus.has(n.key));
  potEbene = L.layerGroup(zeigen.map(n => {
    const lage = L.geoJSON(n.g, { style: feldStil(n) }).bindTooltip(() => esc(feldInfoText(n)), { sticky: true });
    lage.on('click', () => feldWaehlen(lage, n));
    feldLagen.set(n, lage);
    if (feldNameZeigen(99, n.ha)) { const [lon, lat] = mitte(n.g); namen.push([L.tooltip({ permanent: true, direction: 'center', className: 'feld-name', interactive: false }).setLatLng([lat, lon]).setContent(esc(kulturKurz(n.name))), n.ha, [lat, lon]]); }
    return lage;
  })).addTo(karte);
  potNamen = L.layerGroup().addTo(karte); potNamen.liste = namen;
  karte.off('zoomend moveend', feldNamen).on('zoomend moveend', feldNamen);
  if (zoomen) karte.fitBounds(L.latLng(s.lat, s.lon).toBounds(r * 2000), { maxZoom: 15 });
  feldNamen();
  const fi = $('#feld-info'); if (fi) { fi.hidden = false; feldInfoHinweis(fi); }
  feldLegende(flaechen);   // Legende immer aus der vollen Liste: ausgeblendete Gruppen bleiben als blasser Chip sichtbar
}
// ---------- Legende unter der Karte ----------
// Gruppen, die nur für diese Sitzung ausgeblendet sind (nicht gespeichert; beim nächsten Laden wieder alle an)
const feldAus = new Set();
// Je vorkommender Gruppe die Hektar zusammenzählen: zuerst Trachtgruppen, dann ohne Tracht, jeweils nach ha absteigend
function legende(flaechen, nurTracht) {
  const je = new Map();
  for (const n of flaechen) {
    if (nurTracht && !n.tracht) continue;
    const z = je.get(n.key) ?? { key: n.key, name: n.gruppe ?? n.key, ha: 0, farbe: feldFarbe(n.key), tracht: !!n.tracht };
    z.ha += n.ha || 0; je.set(n.key, z);
  }
  return [...je.values()].sort((a, b) => (b.tracht - a.tracht) || (b.ha - a.ha));
}
// Schlüssel für das onclick: nur Buchstaben, Ziffern, _ und - (die Schlüssel kommen aus festen Listen)
const legKey = k => String(k ?? '').replace(/[^\w-]/g, '');
// Zeichnet #feld-legende: zwei Knöpfe „Alle Felder“/„Nur Trachtfelder“, darunter je Gruppe ein Chip zum Aus- und Einblenden
// Zeitraffer offen: seine Legende statt der Chips, der Umschalter ist ausgeblendet. Sonst Knopf „▶ Zeitraffer“ (nur mit Feldern).
function feldLegende(flaechen) {
  // Satz unter der Karte „<n> Weide-Treffer offen – im Zeitraffer ansehen“ (zeitraffer.js, nur außerhalb des Zeitraffers)
  if (typeof zrWeideHinweisZeigen === 'function') zrWeideHinweisZeigen();
  const el = $('#feld-legende'); if (!el) return;
  if (typeof zrLegendeHtml === 'function' && typeof zr !== 'undefined' && zr.an) { el.innerHTML = zrLegendeHtml(); el.hidden = false; return; }
  const nurT = nurTrachtAktiv();
  const zrKnopf = typeof zrOeffnen === 'function' && flaechen.length ? '<button class="klein" onclick="zrOeffnen()">▶ Zeitraffer</button>' : '';
  const knopf = (an, text) => { const aktiv = nurT !== an;
    return `<button class="klein${aktiv ? ' aktiv' : ''}" aria-pressed="${aktiv}" onclick="felderAlleSetzen(${an})">${text}</button>`; };
  const chips = legende(flaechen, nurT).map(z => { const aus = feldAus.has(z.key);
    return `<button class="chip${aus ? ' aus' : ''}" aria-pressed="${!aus}" onclick="gruppeUmschalten('${legKey(z.key)}')"><span class="farbe" style="background:${esc(z.farbe)}"></span>${esc(z.name)} <span class="leise">${zahl(z.ha, 1)} ha</span></button>`; });
  el.innerHTML = `<div class="umschalter">${knopf(true, 'Alle Felder')}${knopf(false, 'Nur Trachtfelder')}${zrKnopf}</div>`
    + (chips.length ? `<div class="chips">${chips.join('')}</div>`
      : `<p class="leise klein-t">${nurT && flaechen.length ? 'Keine Trachtfelder im Flugradius – „Alle Felder“ zeigt die übrigen.' : 'Keine Felder im Flugradius.'}</p>`);
  el.hidden = false;
}
// Felder ohne Netz neu zeichnen – aus dem zuletzt geladenen Stand (potLetzt), Ausschnitt bleibt
function felderNeuZeichnen() {
  if (!potLetzt?.felder?.flaechen || !karte || !window.L) return;
  const s = standort(potLetzt.sid); if (!s) return;
  feldEbene(s, potLetzt.felder.flaechen, potLetzt.r, false);
}
// Umschalter „Alle Felder“ (an = true) / „Nur Trachtfelder“ (an = false): wird gespeichert
function felderAlleSetzen(an) {
  db.einstellungen.felderAlle = !!an; speichern();
  felderNeuZeichnen();
}
// Chip antippen: Gruppe aus- bzw. wieder einblenden (nur diese Sitzung)
function gruppeUmschalten(key) {
  if (feldAus.has(key)) feldAus.delete(key); else feldAus.add(key);
  felderNeuZeichnen();
}
function feldWaehlen(lage, n) {
  feldGewaehlt?.lage.setStyle(feldStilJetzt(feldGewaehlt.n));   // vorheriges Feld wieder in seinem Stil (Gruppenfarbe bzw. Zeitraffer)
  feldGewaehlt = { lage, n }; lage.setStyle(FELD_GEWAEHLT); lage.bringToFront();
  feldInfoSchreiben(n);
  if (typeof zrWeideAnhalten === 'function') zrWeideAnhalten(n);   // Fläche mit Weide-Baustein im Lauf gewählt → anhalten
}
// Infobox unter der Karte – nur Elemente und textContent, nie HTML: Zeile 1 wie bisher, darunter die Satelliten-Zeilen
// aus zeitraffer.js (falls geladen und vorhanden), im Zeitraffer mit der AMA-Liste des Vorjahrs „Vorjahr: “ davor.
// Nur Texte → wie bisher ein Text (fi.textContent). Mit Weide-Bausteinen (Objekte aus zrInfoFuer): ein div.feld-info-text und
// je Baustein ein div.zr-weide mit Text, Hinweis, Frage, Knöpfen (addEventListener, keine Daten im HTML) und Sende-Zustand.
// Zwei Schlüssel (Text-Teil, Baustein-Teil samt zr.weideSenden): nur der geänderte Teil wird neu gebaut (Takt 250 ms).
let feldInfoStand = null;   // { fi, text, teil, textEl, teilEl } des Element-Wegs, sonst null
// Satz „Feld antippen …“ in die Infobox – vergisst dabei den Merker des Element-Wegs, sonst schriebe feldInfoSchreiben danach
// in Unter-Elemente, die nicht mehr in der Seite hängen (Prüfung A4, W1). Jede Stelle, die diesen Satz schreibt, nutzt das hier.
function feldInfoHinweis(fi = $('#feld-info')) {
  feldInfoStand = null;
  if (fi) fi.textContent = 'Feld antippen: Kultur, Fläche und Gruppe erscheinen hier.';
}
function feldInfoSchreiben(n) {
  const fi = $('#feld-info'); if (!fi) return;
  let zeilen = [];
  try { if (typeof zrInfoFuer === 'function') zeilen = zrInfoFuer(n) || []; } catch { zeilen = []; }   // Fehler dort: Zeile 1 bleibt
  fi.hidden = false;
  const texte = zeilen.filter(z => typeof z === 'string'), bausteine = zeilen.filter(z => z && typeof z === 'object' && z.art === 'weide');
  const text = (typeof zrVorjahrFuer === 'function' && zrVorjahrFuer(n) ? 'Vorjahr: ' : '') + feldInfoText(n)
    + (texte.length ? '\n' + texte.join('\n') : '');
  const senden = typeof zr !== 'undefined' ? zr.weideSenden ?? null : null;
  const sendeText = feldInfoSendeText(n, bausteine, senden);
  if (!bausteine.length) { feldInfoStand = null; fi.textContent = text + (sendeText ? '\n' + sendeText : ''); return; }   // Text-Weg: beide Schlüssel vergessen
  // Drei Schlüssel: Text-Teil, Bausteine (Neubau der Knöpfe) und Sende-Zustand (nur Sperre und Status-Zeilen ändern, kein Neubau –
  // so sind die Status-Zeilen mit role="status" schon leer da, bevor Text hineinkommt; Prüfung A6, K6)
  const kText = JSON.stringify([text]), kTeil = JSON.stringify(bausteine), kSend = JSON.stringify([senden, sendeText]);
  let st = feldInfoStand;
  if (!st || st.fi !== fi) {
    fi.textContent = '';
    st = feldInfoStand = { fi, text: null, teil: null, send: null, textEl: document.createElement('div'), teilEl: document.createElement('div') };
    st.textEl.className = 'feld-info-text'; st.teilEl.className = 'zr-weide-teil';
    fi.appendChild(st.textEl); fi.appendChild(st.teilEl);
  }
  if (st.text !== kText) { st.textEl.textContent = text; st.text = kText; }
  const neuBau = st.teil !== kTeil;
  if (neuBau || st.send !== kSend) {
    feldInfoFokusMerken();
    if (neuBau) { feldInfoBausteine(st.teilEl, bausteine, null); st.teil = kTeil; }
    feldInfoSendenSetzen(senden, sendeText);
    st.send = kSend;
    feldInfoFokusHolen(senden?.zustand === 'laeuft');
  }
}
// Sende-Zustand (Fehler oder Hinweis, z. B. 409 nach dem Neu-Laden) ohne Baustein mit genau diesem Schlüssel: als eigene Zeile an
// der Fläche zeigen – sonst sähe ihn niemand (Spec Rückmeldung 4.5 „Text zeigen“; Prüfung A5, W1). Nur im Zeitraffer, nur für
// dieselbe Fläche (AMA-Nummer) und dasselbe Jahr. → Text oder ''
function feldInfoSendeText(n, bausteine, senden) {
  if (!senden || senden.zustand === 'laeuft' || !senden.text || typeof zr === 'undefined' || !zr.an) return '';
  const [feld, jahr] = String(senden.schluessel ?? '').split('|');
  if (n?.amaId == null || String(n.amaId) !== feld || String(zr.jahr) !== jahr) return '';
  return bausteine.some(b => `${b.feld}|${b.jahr}|${b.hoch}|${b.tief}` === senden.schluessel) ? '' : String(senden.text);
}
// Baustein-Teil der Infobox neu bauen (nur createElement/textContent/addEventListener/setAttribute). Je Baustein eine leere
// Status-Zeile (role="status"), am Ende eine für den Satz an der Fläche (feldInfoSendeText); Sperre und Texte setzt
// feldInfoSendenSetzen. Während „Speichere …“ sind alle Weide-Knöpfe gesperrt; der Sende-Text steht nur beim passenden Baustein.
// Bedienung mit Tastatur und Vorleser (Prüfung A4, K3; A6, K6): Knöpfe mit type="button", je Baustein role="group" mit Namen
// (aria-labelledby auf seinen Text), gleich lautende Knöpfe mehrerer Bausteine mit aria-label samt Zeitraum. Der Fokus springt nach
// dem Neubau bzw. nach der Sperre auf denselben Knopf (bzw. den ersten freien Knopf desselben Bausteins).
let feldInfoKnoepfe = [], feldInfoFokus = null;   // [{ schluessel, bs, el }] der zuletzt gebauten Knöpfe; gemerkter Fokus-Schlüssel
let feldInfoStatus = [], feldInfoStatusExtra = null;   // [{ bs, el }] Status-Zeile je Baustein; Status-Zeile für den Satz an der Fläche
function feldInfoFokusMerken() {
  let aktiv = null;
  try { aktiv = typeof document !== 'undefined' ? document.activeElement ?? null : null; } catch { aktiv = null; }
  const vorher = aktiv ? feldInfoKnoepfe.find(x => x.el === aktiv) : null;
  if (vorher) feldInfoFokus = vorher.schluessel;
  else if (aktiv && aktiv !== document.body) feldInfoFokus = null;   // der Fokus ist woanders → nichts zurückholen
}
function feldInfoFokusHolen(sperre) {
  if (feldInfoFokus) {
    let aktiv = null;
    try { aktiv = typeof document !== 'undefined' ? document.activeElement ?? null : null; } catch { aktiv = null; }
    const bs = feldInfoFokus.split('|').slice(0, 4).join('|');
    const ziel = feldInfoKnoepfe.find(x => x.schluessel === feldInfoFokus && !x.el.disabled) ?? feldInfoKnoepfe.find(x => x.bs === bs && !x.el.disabled);
    if (ziel && ziel.el !== aktiv && typeof ziel.el.focus === 'function') ziel.el.focus();
  }
  if (!sperre) feldInfoFokus = null;   // gemerkt wird nur über die Sperre hinweg
}
// Sende-Zustand in die gebauten Elemente: Sperre der Knöpfe, Text der Status-Zeilen (leer, wenn nichts zu sagen ist)
function feldInfoSendenSetzen(senden, sendeText) {
  const sperre = senden?.zustand === 'laeuft';
  for (const k of feldInfoKnoepfe) k.el.disabled = sperre;
  for (const s of feldInfoStatus) s.el.textContent = senden && senden.schluessel === s.bs && senden.text ? String(senden.text) : '';
  if (feldInfoStatusExtra) feldInfoStatusExtra.textContent = sendeText ? String(sendeText) : '';
}
function feldInfoBausteine(teilEl, bausteine, senden) {
  teilEl.textContent = '';
  const p = (text, klasse) => { const e = document.createElement('p'); if (klasse) e.className = klasse; e.textContent = text; return e; };
  const leerStatus = () => { const e = p('', 'zr-weide-status'); e.setAttribute('role', 'status'); return e; };
  const zaehl = new Map();
  for (const b of bausteine) for (const kn of Array.isArray(b.knoepfe) ? b.knoepfe : []) zaehl.set(kn.wort, (zaehl.get(kn.wort) ?? 0) + 1);
  const neu = [], status = [];
  for (const b of bausteine) {
    const box = document.createElement('div'); box.className = 'zr-weide';
    const bs = `${b.feld}|${b.jahr}|${b.hoch}|${b.tief}`;
    // Name der Gruppe = Text des Bausteins (id nur aus Buchstaben, Ziffern, _ und -)
    const tid = 'zr-weide-t-' + bs.replace(/[^\w-]/g, '-');
    const textP = p(b.text); textP.setAttribute('id', tid);
    box.setAttribute('role', 'group'); box.setAttribute('aria-labelledby', tid);
    box.appendChild(textP);
    if (b.hinweis) box.appendChild(p(b.hinweis, 'zr-weide-hinweis'));
    if (b.frage) box.appendChild(p(b.frage));
    const reihe = document.createElement('div'); reihe.className = 'zr-weide-knoepfe';
    for (const kn of Array.isArray(b.knoepfe) ? b.knoepfe : []) {
      const knopf = document.createElement('button'); knopf.className = 'klein'; knopf.setAttribute('type', 'button');
      knopf.textContent = kn.wort;
      if (zaehl.get(kn.wort) > 1 && typeof zrWeideMonate === 'function') knopf.setAttribute('aria-label', `${kn.wort} (${zrWeideMonate(b.hoch, b.tief)})`);
      const antwort = kn.antwort;
      // Promise weitergeben (zum Warten) und Ablehnungen abfangen – nie ein ungefangener Fehler aus dem Klick
      knopf.addEventListener('click', () => {
        if (typeof zrWeideTippen !== 'function') return undefined;
        try { const r = zrWeideTippen(b, antwort); if (r && typeof r.catch === 'function') r.catch(() => {}); return r; } catch { return undefined; }
      });
      reihe.appendChild(knopf);
      neu.push({ schluessel: bs + '|' + antwort, bs, el: knopf });
    }
    box.appendChild(reihe);
    if (b.frage) box.appendChild(p('Weißt du es für diese Zeit nicht sicher – einfach offen lassen.', 'leise'));
    const stEl = leerStatus(); box.appendChild(stEl); status.push({ bs, el: stEl });
    teilEl.appendChild(box);
  }
  feldInfoStatusExtra = leerStatus(); teilEl.appendChild(feldInfoStatusExtra);
  feldInfoKnoepfe = neu; feldInfoStatus = status;
  feldInfoSendenSetzen(senden, '');
}

// ---------- Berechnung und Anzeige ----------
let potEbene = null;
// Laufzähler: Nachgeladenes (Boden, Wald) gilt nur, solange kein neuer Lauf (anderer Standplatz oder anderes Jahr) gestartet ist
// und die Potenzial-Karte noch zu sehen ist (nicht von einer anderen Seite ersetzt; die Trachtkarte hat ihre eigene Kachel)
let potLauf = 0;
function potNachladen(lauf, feld, wert) {
  if (lauf !== potLauf || !$('#pot-karte')) return false;
  potLetzt[feld] = wert; potZeigen(false);
  if (feld === 'boden' && typeof zrBodenNeu === 'function') zrBodenNeu();   // Zeitraffer rechnet mit demselben Boden wie Zeile 1
  return true;
}
// Ernte gegen Potenzial (Spec 2026-11-30, E1–E3): Wald/Feld, Standplatz am Erntetag, Völker im Jahr
function istWaldhonig(e) { return !!e.wtPhase || /wald|melezitose|honigtau|tanne|fichte/i.test(e.sorte ?? ''); }
function ernteKg(e) { return typeof e.kg === 'number' && Number.isFinite(e.kg) ? e.kg : 0; }   // „12“ als Text oder fehlend → 0
// E2: Standplatz des Volks am Tag – „von“ der frühesten Umstellung nach dem Tag, sonst der heutige; Umstellung am Tag gilt schon
function standAm(v, datum) {
  if (!v) return undefined;
  let erste = null;   // bei gleichem Datum gilt die frühere Array-Stelle (bei „hin und gleich weiter“ der erste Schritt)
  for (const w of db.wanderungen ?? []) if (w.volkId === v.id && w.datum > datum && !(erste && erste.datum <= w.datum)) erste = w;
  return (erste ? erste.von : v.standortId) || undefined;
}
// M-5: Standplatz an der Ernte nur, wenn es ihn noch gibt – sonst über das Volk bzw. ohne Ort
function ernteStandplatz(e) { return (e.standortId && standort(e.standortId) ? e.standortId : null) || standAm(volk(e.volkId), e.datum) || null; }
const honigImJahr = jahr => (db.ernten ?? []).filter(e => e.produkt === 'Honig' && e.datum?.startsWith(jahr));
function honigAm(sid, jahr) {
  const h = { feld: 0, wald: 0 };
  for (const e of honigImJahr(jahr)) if (ernteStandplatz(e) === sid) h[istWaldhonig(e) ? 'wald' : 'feld'] += ernteKg(e);
  return h;
}
function honigOhneOrt(jahr) { return honigImJahr(jahr).filter(e => ernteStandplatz(e) == null).reduce((a, e) => a + ernteKg(e), 0); }
// Hülle für stockwaage.js (swErtragSenden): an den Server geht weiter aller Honig (Feld + Wald)
function ernteAm(s, jahr) { const h = honigAm(s.id, jahr); return h.feld + h.wald; }
const eigeneVoelker = s => s.id ? (db.voelker ?? []).filter(v => v.standortId === s.id && v.status !== 'aufgelöst').length : 0;
// E3: eigene Zahl (✎) → Völker am 15. Juni mit Eintrag im Jahr → Völker mit Honigernte dort → Völker von heute
function voelkerImJahr(s, jahr) {
  const x = s.ernteVoelker?.[jahr];
  if (typeof x === 'number' && Number.isFinite(x) && Math.round(x) >= 1) return { n: Math.round(x), quelle: 'eigen' };
  const aktiv = new Set(['durchsichten', 'ernten', 'behandlungen', 'fuetterungen'].flatMap(l => (db[l] ?? []).filter(e => e.datum?.startsWith(jahr)).map(e => e.volkId)));
  const stich = (db.voelker ?? []).filter(v => aktiv.has(v.id) && standAm(v, `${jahr}-06-15`) === s.id).length;
  if (stich) return { n: stich, quelle: 'stichtag' };
  const ernte = new Set(honigImJahr(jahr).filter(e => e.volkId && ernteStandplatz(e) === s.id).map(e => e.volkId)).size;
  if (ernte) return { n: ernte, quelle: 'ernte' };
  return { n: Math.max(eigeneVoelker(s), 1), quelle: 'heute' };
}
// E4–E8: je Jahr mit Honig am Standplatz eine Zeile (Zahlen und Gründe), dazu Erfahrung und letztes vergleichbares Jahr
const honigJahre = () => [...new Set((db.ernten ?? []).filter(e => e.produkt === 'Honig').map(e => e.datum?.slice(0, 4)).filter(j => /^\d{4}$/.test(j ?? '')))].sort().reverse();
// W1/W5: gemerkter Waagen-Wert des Jahres { kg, voelker, datum } – nur mit Waage am Standplatz und echter Zahl, sonst null
function waageAm(s, jahr) {
  const w = s.waageStand ? s.waageJahr?.[jahr] : null;
  return w && typeof w.kg === 'number' && Number.isFinite(w.kg) ? { kg: w.kg, voelker: w.voelker, datum: w.datum } : null;
}
function ernteVergleich(s) {
  const r = flugradius(), rand = entfRand(), tag = heute();
  // W4: zu den Honig-Jahren kommen Jahre mit gemerktem Waagen-Wert über 0
  const jahre = [...new Set([...honigJahre(), ...Object.keys(s.waageJahr ?? {}).filter(j => /^\d{4}$/.test(j) && waageAm(s, j)?.kg > 0)])].sort().reverse();
  const zeilen = jahre.map(jahr => ({ jahr, ...honigAm(s.id, jahr), waage: waageAm(s, jahr) })).filter(z => z.feld + z.wald > 0 || z.waage?.kg > 0).map(({ jahr, feld, wald, waage }) => {
    const vj = voelkerImJahr(s, jahr), jeVolk = feld / vj.n, p = s.potenzial?.[jahr], gruende = [];
    let potMin = null, potMax = null, mitte = null;
    // I-1: gemerkter Umkreis nur als eigene Angabe; Schätzung, fehlende Art, 0, Text, negativ → Umkreis von heute
    const uGut = p && p.umkreisArt === 'eigen' && typeof p.umkreis === 'number' && Number.isFinite(p.umkreis) && p.umkreis >= 1;
    if (p) {
      const u = uGut ? p.umkreis : umkreisHeute(s, p.radius ?? r);
      potMin = (p.min ?? 0) / u; potMax = (p.max ?? 0) / u; mitte = (potMin + potMax) / 2;
    }
    if (jahr < '2015') gruende.push('vor2015'); else if (!p) gruende.push('kein_pot');
    if (p && p.radius != null && p.radius !== r) gruende.push('radius');
    if (p && (p.entf ?? 1) !== rand) gruende.push('entf');
    if (s.id && (db.wanderungen ?? []).some(w => (w.von === s.id || w.nach === s.id) && (w.datum?.slice(0, 10) ?? '') >= `${jahr}-03-01` && w.datum.slice(0, 10) <= `${jahr}-09-30`)) gruende.push('wanderung');
    if (jahr === tag.slice(0, 4) && tag < `${jahr}-10-01`) gruende.push('laeuft');
    if (p && mitte === 0) gruende.push('pot0');
    if (feld === 0) gruende.push(wald === 0 ? 'nurWaage' : 'nurWald');
    // Markus 9.12.2026: geratene Völkerzahl (Völker von heute) zählt nicht für Erfahrung und Baustein
    if (vj.quelle === 'heute' && feld > 0) gruende.push('geraten');
    const anteil = p && mitte !== 0 && feld !== 0 ? jeVolk / mitte : null;
    // W2/W3: eigener Anteil der Waage am Potenzial je Volk – zählt nie für zaehlt und Erfahrung
    const waageAnteil = waage && p && mitte !== 0 ? waage.kg / mitte : null;
    return { jahr, feld, wald, voelker: vj.n, voelkerQuelle: vj.quelle, jeVolk, potMin, potMax, umkreisHeute: !!p && !uGut,
      anteil, gruende, zaehlt: gruende.length === 0 && anteil != null, waage, waageAnteil };
  });
  const zaehlen = zeilen.filter(z => z.zaehlt);
  const erfahrung = zaehlen.length ? { anteil: zaehlen.reduce((a, z) => a + z.anteil, 0) / zaehlen.length, jahre: zaehlen.length } : null;
  const ohneOrt = honigJahre().map(jahr => ({ jahr, kg: honigOhneOrt(jahr) })).filter(o => o.kg > 0);
  return { zeilen, ohneOrt, erfahrung, letzte: zaehlen[0] ?? null };
}
// Balken 0–100 % (E6); über 100 % (gerundet) voll mit „+“; art 'grau' = Balken der Waage
const ueber100 = anteil => Math.round(anteil * 100) > 100;
function balkenHtml(anteil, art) { return `<span class="balken${art === 'grau' ? ' grau' : ''}"><i style="width:${Math.min(100, Math.round(anteil * 100))}%"></i></span>${ueber100(anteil) ? '+' : ''}`; }
// kg in der Tabelle mit genau einer Nachkommastelle („18,0 kg“)
const kg1 = x => Number(x).toLocaleString('de-AT', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
// gezeigte Zeilen der Tabelle: die neuesten 8, mit „ältere Jahre zeigen“ alle
const ernteGezeigt = (v, alle) => alle ? v.zeilen : v.zeilen.slice(0, 8);
// Tabelle „Ernte gegen Potenzial – je Volk“ (Spec 3.3/3.4) aus ernteVergleich(s); alle = auch ältere Jahre als die neuesten 8
let potAlle = null;   // Standplatz-ID, bei der „ältere Jahre zeigen“ angetippt wurde
function ernteTabelleHtml(s, v, alle = false) {
  const ohneOrt = v.ohneOrt.map(o => `<p class="leise klein-t">${o.jahr}: ${zahl(o.kg, 1)} kg Honig ohne Standplatz und ohne Volk – zählt nirgends (unter Ernte ✎ den Standplatz eintragen).</p>`).join('');
  if (!v.zeilen.length) return '<p class="leise klein-t">Sobald Honigernten mit diesem Standplatz eingetragen sind, vergleicht die App sie mit dem Potenzial des jeweiligen Jahres (Jahr oben wählen und berechnen) und schätzt daraus deinen Ertrag.</p>' + ohneOrt;
  const leise = t => `<div class="leise klein-t">${t}</div>`;
  const hinweise = z => { const p = s.potenzial?.[z.jahr], g = new Set(z.gruende), h = [];
    if (g.has('vor2015')) h.push(`für ${z.jahr} gibt es keine Felddaten der AMA`);
    if (g.has('kein_pot')) h.push(`Potenzial ${z.jahr} noch nicht gerechnet – oben ${z.jahr} wählen`);
    if (g.has('radius')) h.push(`mit ${zahl(p.radius)} km gerechnet – oben ${z.jahr} wählen, dann stimmt es`);
    if (g.has('entf')) h.push(`${(p.entf ?? 1) === 1 ? 'ohne' : 'mit anderer'} Entfernung gerechnet – Jahr oben wählen, dann stimmt es`);
    if (g.has('wanderung')) h.push('⚠ Völker im Jahr umgestellt – zählt nicht für die Erfahrung');
    const nurWaage = z.gruende.includes('nurWaage');
    if (z.voelkerQuelle === 'heute' && !nurWaage) h.push('Völkerzahl von heute geraten – zählt nicht für die Erfahrung; ✎ eintragen, dann zählt es');
    if (z.umkreisHeute) h.push('Völker im Umkreis von heute');
    if (z.wald > 0) h.push(`dazu ${zahl(z.wald, 1)} kg Waldhonig (zählt nicht mit)`);
    if (z.anteil != null && ueber100(z.anteil)) h.push('mehr als gerechnet – Gärten, Linden, Straßenbäume sind nicht im Potenzial');
    return h.map(leise).join(''); };
  // Spalten als Liste: die Waage (W2) kommt nur mit Waage am Standplatz hinten dazu
  const mitWaage = !!s.waageStand;
  const kopf = ['Jahr', 'Potenzial je Volk', 'Ernte je Volk', 'Anteil', ...(mitWaage ? ['laut Waage je Volk'] : [])];
  const zellen = z => [z.jahr,
    (z.potMin == null ? '–' : `${zahl(z.potMin, 0)}–${zahl(z.potMax, 0)} kg`) + (z.gruende.includes('laeuft') ? leise('läuft noch') : ''),
    z.gruende.includes('nurWaage') ? '–'
      : `${z.gruende.includes('nurWald') ? '0' : kg1(z.jeVolk)} kg<div><button class="klein" onclick="ernteVoelkerAendern(${jsText(s.id)},${jsText(z.jahr)})">${z.voelker} ${z.voelker === 1 ? 'Volk' : 'Völker'} ✎</button></div>`,
    z.anteil == null ? '–' : `${zahl(z.anteil * 100, 0)} %<div>${balkenHtml(z.anteil)}</div>`,
    ...(mitWaage ? [!z.waage ? '–' : `${kg1(z.waage.kg)} kg` + (z.waageAnteil == null ? '' : `<div>${zahl(z.waageAnteil * 100, 0)} %</div><div>${balkenHtml(z.waageAnteil, 'grau')}</div>`)] : [])];
  const zeigen = ernteGezeigt(v, alle);
  // eigene Tabelle statt tabelle(): Hinweise je Jahr in einer Zeile über die ganze Breite (Handy: sonst eine schmale Spalte)
  const zeile = z => { const h = hinweise(z), c = zellen(z);
    return `<tr>${c.map(x => `<td>${x}</td>`).join('')}</tr>` + (h ? `<tr class="hinweis"><td colspan="${c.length}">${h}</td></tr>` : ''); };
  return `<div class="tw"><table class="ernte-tab"><thead><tr>${kopf.map(k => `<th>${k}</th>`).join('')}</tr></thead><tbody>${zeigen.map(zeile).join('')}</tbody></table></div>`
    + (mitWaage ? '<p class="leise klein-t">Die Waage misst die ganze Zunahme – auch Futter für Brut und Waldtracht. Sie liegt meist über der Ernte.</p>' : '')
    + (zeigen.length < v.zeilen.length ? `<button class="klein" style="margin-top:6px" onclick="ernteAlleZeigen(${jsText(s.id)})">ältere Jahre zeigen</button>` : '') + ohneOrt;
}
function ernteAlleZeigen(sid) { potAlle = sid; potLetzt?.sid === sid ? potZeigen(false) : render(); }
// E3 ✎: eigene Zahl der Erntevölker je Jahr; leer oder unter 1 → zurück zum Vorschlag der App
function ernteVoelkerAendern(sid, jahr) {
  const s = standort(sid); if (!s) return;
  const n = voelkerImJahr({ ...s, ernteVoelker: undefined }, jahr).n;
  formular('Völker, die ' + jahr + ' an ' + (s.name ?? '') + ' geerntet wurden', [{ k: 'n', label: `Völker (leer lassen = Vorschlag der App: ${n})`, typ: 'number', step: 1 }],   // kein min: 0 gilt wie leer und muss absendbar sein
    { n: s.ernteVoelker?.[jahr] ?? '' }, w => {
      const x = reZahl(w.n);
      if (Number.isFinite(x) && Math.round(x) >= 1) (s.ernteVoelker ??= {})[jahr] = Math.round(x);
      else if (s.ernteVoelker) { delete s.ernteVoelker[jahr]; if (!Object.keys(s.ernteVoelker).length) delete s.ernteVoelker; }
      speichern();
      potLetzt?.sid === sid ? potZeigen(false) : render();
    });
}
// Baustein „Ernte gegen Potenzial“ auf der Übersicht (Spec 3.5 Ü1–Ü7, W6): rechnet nur aus db – kein Abruf, auch nicht die Waage
function ernteBaustein() {
  try {
    const liste = (db.standorte ?? []).map(s => { const v = ernteVergleich(s), honig = v.zeilen.filter(z => z.feld + z.wald > 0);
      return { s, v, neu: honig[0], jahr: v.letzte?.jahr ?? honig[0]?.jahr }; }).filter(x => x.neu)
      // Ü3: erst alle mit Vergleich (nach letzte.jahr), dann die ohne (nach neuestem Ernte-Jahr); je neueste oben, dann Name
      .sort((a, b) => !a.v.letzte - !b.v.letzte || b.jahr.localeCompare(a.jahr) ||String(a.s.name ?? '').localeCompare(String(b.s.name ?? ''), 'de'));
    if (!liste.length) return '<h3>Ernte gegen Potenzial</h3><p class="leise">Noch nichts zu vergleichen: Trag Honigernten mit Standplatz ein und rechne unter Standplätze → 🍯 Potenzial das Jahr.</p>';
    const leise = t => `<div class="leise klein-t">${t}</div>`;
    const zeile = ({ s, v, neu }) => { const name = esc(s.name ?? ''), z = v.letzte, w = z?.waage;
      let inhalt;
      if (z) {
        const stand = typeof w?.datum === 'string' && /^\d{4}-\d\d-\d\d/.test(w.datum) ? ` (Stand ${fmtD(w.datum.slice(5, 10))}.)` : '';
        inhalt = `<b>${name} · ${z.jahr}</b><div>${kg1(z.jeVolk)} kg je Volk von ${zahl(z.potMin, 0)}–${zahl(z.potMax, 0)} kg  ${zahl(z.anteil * 100, 0)} %</div>`
          + `<div>${balkenHtml(z.anteil)}${v.erfahrung?.jahre > 1 ? ` <span class="leise klein-t">Ø ${zahl(v.erfahrung.anteil * 100, 0)} % aus ${v.erfahrung.jahre} Jahren</span>` : ''}</div>`
          + (w ? leise(`laut Waage ${kg1(w.kg)} kg je Volk${stand}`) : '');
      } else {
        // Ü6: Grund vom neuesten Jahr mit Ernte; läuft es noch, gilt das vor der Wanderung
        const g = neu.gruende;
        inhalt = g.includes('laeuft') ? `${name}: ${neu.jahr} läuft noch` : g.includes('wanderung') ? `${name}: ${neu.jahr} mit Wanderung – zählt nicht`
          : g.includes('geraten') && !g.includes('kein_pot') && !g.includes('vor2015') ? `${name}: ${neu.jahr} Völkerzahl fehlt – unter Potenzial ✎ eintragen`
          : `${name}: noch kein vergleichbares Jahr – Potenzial ${neu.jahr} rechnen`;
      }
      return `<div class="karte klick" style="margin-bottom:8px" onclick="potOeffnen(${jsText(s.id)})">${inhalt}</div>`; };
    const rest = liste.length - 3;
    return '<h3>Ernte gegen Potenzial</h3>' + liste.slice(0, 3).map(zeile).join('')
      + (rest > 0 ? `<p class="leise klein-t" style="cursor:pointer;margin-top:0" onclick="gehe('standorte')">+ ${rest} ${rest === 1 ? 'weiterer Standplatz' : 'weitere Standplätze'}</p>` : '');
  } catch (e) {   // M-8: wirft die Rechnung (z. B. Datum als Zahl), bleibt der Baustein leer statt der ganzen Übersicht
    console.warn('Ernte gegen Potenzial:', e); return '';
  }
}
// Ü4: Antippen → Standplätze, dort 🍯 Potenzial dieses Standplatzes (nur mit Koordinaten möglich)
// ziel 'bluete' (Was blüht gerade, B7): immer das neueste AMA-Jahr, rollt zur Potenzial-Karte
function potOeffnen(sid, ziel = 'ernte') {
  gehe('standorte'); const s = standort(sid); if (!s || !hatKoord(s)) return;
  // M-3: sagt der Baustein „Potenzial JJJJ rechnen“ (kein_pot, ab 2015), gleich dieses Jahr öffnen; sonst das neueste AMA-Jahr
  let jahr;
  if (ziel !== 'bluete') try {
    const v = ernteVergleich(s), neu = v.zeilen.find(z => z.feld + z.wald > 0), g = neu?.gruende ?? [];
    if (!v.letzte && g.includes('kein_pot') && !g.includes('laeuft') && !g.includes('wanderung') && neu.jahr >= String(INVEKOS_AB)) jahr = neu.jahr;
  } catch (e) { console.warn('Ernte gegen Potenzial:', e); }
  // nach dem Zeichnen zur Tabelle rollen – fehlt sie (ohne Netz, keine Ernte) oder kam ein neuer Lauf, passiert nichts
  const p = potenzial(sid, jahr), lauf = potLauf;
  Promise.resolve(p).then(() => { if (lauf === potLauf && potLetzt?.sid === sid) $(ziel === 'bluete' ? '#pot-karte' : '#pot-ernte')?.scrollIntoView?.({ block: 'start' }); });
}
// ---------- „Was blüht gerade“ (Übersicht, Spec 2026-11-30) ----------
// Liest nur db und localStorage: kein Abruf, kein Speichern (B8). Gefüllt wird es beim Rechnen des Potenzials (potZeigen).
// Je Gruppe mit Tracht Fläche und Mitte des Honigs der Saison, wie in der Potenzial-Tabelle (auf 0,01 gerundet, damit die Summe stimmt)
function potGruppen(zeilen) {
  const r2 = x => Math.round(x * 100) / 100;
  return Object.fromEntries(zeilen.map(z => [z.g[0], { ha: r2(z.ha), kg: r2((z.min + z.max) / 2 * z.fb) }]));
}
// B2: laufendes Jahr, wenn es gruppen hat (auch leere), sonst das neueste Jahr mit gruppen; seither um mehr als 500 m verschoben → zählt nicht
function wbJahr(s) {
  const gut = p => p?.gruppen && typeof p.gruppen === 'object' && !Array.isArray(p.gruppen)
    && !(p.lat != null && p.lon != null && typeof satAbstandM === 'function' && satAbstandM(p.lat, p.lon, s.lat, s.lon) > SAT_VERSCHOBEN_M);
  const pot = s.potenzial ?? {}, jahre = Object.keys(pot).filter(j => /^\d{4}$/.test(j) && gut(pot[j])).sort().reverse(), jetzt = heute().slice(0, 4);
  const jahr = jahre.includes(jetzt) ? jetzt : jahre[0];
  return jahr ? { jahr, p: pot[jahr] } : null;
}
// B3 Quelle 1: gemerkter Stand des Satelliten, nur mit Konto, Stufe Pro und Freigabe
function wbSat(s, jahr) { return typeof satLetzt === 'function' && satAktiv() && !satStufeFehlt() ? satLetzt(s.id, jahr) : null; }
// Eigene Antwort „kein Raps“ – kein Messwert, gilt deshalb auch ohne Stufe; nach Abmelden oder Widerruf ist sie gelöscht (satVergessen)
function wbAbgelehnt(s, jahr) { const a = typeof satLetzt === 'function' ? satLetzt(s.id, jahr)?.abgelehnt : null; return Array.isArray(a) ? a : []; }
// Übliche Blühdauer in Tagen (Plan 2026-12-27, Frage 1 B): Fenster aus TRACHTEN mit dem Wetter in Wien 2016–2025, mindestens 14
const WB_TAGE = { obst: 14, robinie: 14, kastanie: 17, raps: 21, sonnenblume: 27, beeren: 33, phacelia: 45, buchweizen: 45 };
// Gruppen mit Blühfenster nach Wärmesumme → Name in TRACHTEN (fachlogik.js)
const WB_TRACHT = { robinie: 'Robinie (Akazie)', raps: 'Raps', obst: 'Apfel / Obstblüte', kastanie: 'Edelkastanie', beeren: 'Himbeere / Brombeere',
  sonnenblume: 'Sonnenblume', phacelia: 'Phacelia / Buchweizen', buchweizen: 'Phacelia / Buchweizen' };
const WB_WX_V = 4;   // Fassung des Wetter-Speichers, wie in wetter() in app.js
const wbZahlOk = x => typeof x === 'number' && Number.isFinite(x);
const wbTageDazwischen = (von, bis) => Math.round((Date.parse(bis) - Date.parse(von)) / 864e5);
// Blühfenster des Satelliten für die Gruppe { b, beginn, ende|null } oder null (dann gelten Wärmesumme oder Tabelle)
function wbSatFenster(sat, key, tag) {
  const b = ZR_GELB.includes(key) && Array.isArray(sat?.bluete) ? sat.bluete.find(b => b?.gruppe === key && b.hoehepunkt) : null;
  const gut = d => typeof d === 'string' && d.slice(0, 5) === tag.slice(0, 5) && zrMmtt(d.slice(5));
  if (!b || !gut(b.beginn) || !gut(b.hoehepunkt)) return null;
  if (b.ende) return gut(b.ende) && b.ende >= b.beginn ? { b, beginn: b.beginn, ende: b.ende } : null;
  // Frage 2: ohne Ende nur, solange die letzte Aufnahme keine 10 Tage alt ist (luecke_tage ist vom Tag des Abrufs)
  const letzter = sat.stand?.letzter_tag;
  return typeof letzter === 'string' && wbTageDazwischen(letzter, tag) < SAT_LUECKE ? { b, beginn: b.beginn, ende: null } : null;
}
// Gemerktes Wetter, höchstens 7 Tage alt und vom selben Ort: { gts (heute), prognose (ab morgen) } oder null. Ist es einige Tage alt,
// zählt die gemerkte Vorhersage bis heute weiter
function wbWetter(s) {
  let c = null;
  try { c = JSON.parse(localStorage.getItem('imkerei-wx-' + s.id)); } catch { return null; }
  if (c?.v !== WB_WX_V || c.lat !== s.lat || c.lon !== s.lon || !wbZahlOk(c.t) || Math.abs(Date.now() - c.t) > 7 * 864e5 || !wbZahlOk(c.d?.gts)) return null;
  const tag = heute(), p = (Array.isArray(c.d.prognose) ? c.d.prognose : []).filter(x => typeof x?.datum === 'string' && wbZahlOk(x.gts));
  return { gts: p.filter(x => x.datum <= tag).at(-1)?.gts ?? c.d.gts, prognose: p.filter(x => x.datum > tag) };
}
// Tag, an dem die Wärmesumme ziel erreicht wird: laut Vorhersage, danach mit ihrem mittleren Zuwachs je Tag weiter; sonst null
function wbGtsDatum(wx, ziel) {
  const p = wx.prognose.find(x => x.gts >= ziel), letzter = wx.prognose.at(-1);
  if (p || !letzter) return p?.datum ?? null;
  const jeTag = (letzter.gts - wx.gts) / wbTageDazwischen(heute(), letzter.datum);
  return jeTag > 0.5 ? plusTage(letzter.datum, Math.ceil((ziel - letzter.gts) / jeTag - 1e-9)) : null;
}
// Quelle 2: Blühfenster nach Wärmesumme, angepasst mit den eigenen Beobachtungen (wie trachtTabelle); die von heuer setzt den Beginn
function wbWaerme(s, key, k) {
  const name = WB_TRACHT[key], [, von, bis] = TRACHTEN.find(t => t[0] === name), liste = (db.beobachtungen ?? []).filter(b => b.standortId === s.id), f = standortFaktor(liste);
  const heuer = liste.find(b => b.pflanze === name && b.datum?.startsWith(k.tag.slice(0, 4))), beobachtet = !!heuer && heuer.datum <= k.tag;
  const start = (heuer?.gts > 0 ? heuer.gts : null) ?? f.je[name] ?? von * f.k, ende = start + (bis - von) * f.k, da = beobachtet || k.wx.gts >= start;
  return { blueht: da && k.wx.gts <= ende, beobachtet, ab: da ? null : wbGtsDatum(k.wx, start) };
}
// B3: Blüht die Gruppe (Zeile aus NEKTAR) am Tag? Die erste passende Quelle entscheidet allein. k = { tag, sat, wx }
function wbGruppe(s, zeile, k) {
  const key = zeile[0], tag = k.tag, monat = +tag.slice(5, 7), saison = monat > 2 && monat < 11, bm = zrBluetemonate(zeile), i = zrIndex(tag.slice(5));
  const aus = { blueht: false, tage: 0, quelle: 'tabelle', vermutet: false, beobachtet: false, gts: null, ab: null };
  if (!bm) return aus;
  const f = wbSatFenster(k.sat, key, tag);
  if (f) {
    const lang = f.ende ? wbTageDazwischen(f.beginn, f.ende) : bm.bis - zrIndex(f.beginn.slice(5)) + 1;   // Ende ausschließlich wie im Zeitraffer
    const bis = f.ende ? tag < f.ende || tag === f.beginn : i <= bm.bis;
    return { ...aus, quelle: 'satellit', blueht: saison && tag >= f.beginn && bis, tage: (!f.ende && WB_TAGE[key]) || Math.max(14, lang),
      vermutet: !!f.b.vermutet && !f.b.bestaetigt, ab: f.beginn > tag ? f.beginn : null };
  }
  if (k.wx && WB_TRACHT[key]) {
    const w = wbWaerme(s, key, k);
    return { ...aus, ...w, quelle: 'waerme', blueht: saison && w.blueht, tage: WB_TAGE[key] || bm.T, gts: k.wx.gts };
  }
  return { ...aus, blueht: saison && i >= bm.von && i <= bm.bis, tage: bm.T };
}
// Was blüht heute an diesem Standplatz: { jahr, radius, zeilen (nach Honig je Tag), bald } oder null ohne gerechnetes Potenzial
function wbStand(s) {
  const j = wbJahr(s); if (!j) return null;
  const tag = heute(), jahr = tag.slice(0, 4), k = { tag, sat: wbSat(s, jahr), wx: wbWetter(s) }, weg = j.jahr === jahr ? [] : wbAbgelehnt(s, jahr);   // Frage 3
  const zeilen = [], bald = [], bis = plusTage(tag, 14);
  for (const [key, x] of Object.entries(j.p.gruppen)) {
    const z = NEKTAR.find(g => g[0] === key);
    if (!z || !wbZahlOk(x?.ha) || !wbZahlOk(x.kg) || x.kg <= 0 || weg.includes(key)) continue;
    const g = wbGruppe(s, z, k);
    if (g.blueht) zeilen.push({ key, name: z[1], ha: x.ha, kgTag: x.kg / g.tage, quelle: g.quelle, vermutet: g.vermutet, beobachtet: g.beobachtet, gts: g.gts });
    else if (g.ab > tag && g.ab <= bis && +g.ab.slice(5, 7) > 2 && +g.ab.slice(5, 7) < 11) bald.push({ key, name: z[1], datum: g.ab });   // B6
  }
  zeilen.sort((a, b) => b.kgTag - a.kgTag); bald.sort((a, b) => a.datum.localeCompare(b.datum));
  return { jahr: j.jahr, radius: j.p.radius ?? null, zeilen, bald };
}
// ab 10 kg ohne Nachkommastelle, darunter wie im Zeitraffer („etwa 1,2 kg“, „unter 0,1 kg“)
function wbKgText(kg) { return kg >= 10 ? `etwa ${zahl(kg, 0)} kg` : zrKgText(kg); }
function wbQuelle(z) {
  return z.quelle === 'satellit' ? `<span class="ampel-punkt ampel-g"></span> gemessen (Satellit${z.vermutet ? ', vermutet' : ''})`
    : z.quelle === 'waerme' ? (z.beobachtet ? 'Beginn von dir beobachtet' : `angenommen (Wärmesumme ${zahl(z.gts, 0)})`)
    : `angenommen (Tabelle${ZR_MAHD.includes(z.key) ? ', ohne Schnitte – genauer im Zeitraffer' : ''})`;
}
// Grauer Satz, warum der Satellit fehlt (Spec 3.4): ohne Konto oder Stufe, sonst ohne Freigabe; '' wenn nichts zu sagen ist
function wbSatSatz() {
  if (typeof satStand !== 'function') return '';
  if (!swKonto().token || satStufeFehlt()) return 'Raps, Sonnenblume und Phacelia misst der Satellit mit Konto und Stufe Pro (👤 Konto &amp; Stufe).';
  const st = satStand();
  return st.frei !== false ? '' : st.veraltet ? SAT_NEUE_FASSUNG + '.'
    : 'Raps, Sonnenblume und Phacelia misst der Satellit erst mit der Freigabe „Satellit“ (Stockwaage → Daten teilen).';
}
// Inhalt des Bausteins (ohne Überschrift); wirft nie – bei einem Fehler bleibt nur dieser Baustein leer
function wbInhalt() {
  try {
    const plaetze = (db.standorte ?? []).filter(s => hatKoord(s) && eigeneVoelker(s) > 0), rest = plaetze.length - 3;
    if (!plaetze.length) return '<p class="leise">Trag einen Standplatz mit Koordinaten und Völkern ein – dann steht hier, was im Flugradius blüht.</p>';
    const leise = t => `<div class="leise klein-t">${t}</div>`;
    let gerechnet = false;
    const karten = plaetze.slice(0, 3).map(s => { const st = wbStand(s), name = esc(s.name ?? '');
      let inhalt = `${name}: einmal das Potenzial rechnen (Standplätze → 🍯 Potenzial), dann steht hier, was blüht.`;
      if (st) {
        gerechnet = true;
        const anders = st.radius != null && st.radius !== flugradius() ? `mit ${zahl(st.radius)} km gerechnet` : '', alt = st.jahr !== heute().slice(0, 4) ? `Felder und Wetter von ${st.jahr}` : '';
        const mehr = st.zeilen.length - 4;
        inhalt = (st.zeilen.length ? `<div><b>${name} · ${anders || zahl(flugradius()) + ' km'}</b></div>${alt && leise(alt)}`
            : `<div>${name}: im Flugradius blüht gerade nichts, was Honig bringt.</div>${anders || alt ? leise([anders, alt].filter(Boolean).join(' · ')) : ''}`)
          + st.zeilen.slice(0, 4).map((z, i) => `<div style="margin-top:4px">${esc(z.name)} · ${z.ha < 0.05 ? 'unter 0,1' : zahl(z.ha, z.ha < 1 ? 1 : 0)} ha · ${wbKgText(z.kgTag)}${i ? '' : ' Honig'} je Tag</div>${leise(wbQuelle(z))}`).join('')
          + (mehr > 0 ? leise(`+ ${mehr} weitere`) : '')
          + (st.bald.length ? `<div class="klein-t" style="margin-top:4px">Bald: ${st.bald.map(b => `${esc(b.name)} ab etwa ${zrDatum(b.datum.slice(5))}`).join(', ')}</div>` : '');
      }
      return `<div class="karte klick" style="margin-bottom:8px" onclick="potOeffnen(${jsText(s.id)},'bluete')">${inhalt}</div>`; });
    const satz = gerechnet ? wbSatSatz() : '';
    return karten.join('') + (rest > 0 ? `<p class="leise klein-t" style="cursor:pointer;margin-top:0" onclick="gehe('standorte')">+ ${rest} ${rest === 1 ? 'weiterer Standplatz' : 'weitere Standplätze'}</p>` : '')
      + (gerechnet ? '<p class="leise klein-t" style="margin-top:0">kg = alle Völker im Flugradius zusammen</p>' : '') + (satz ? `<p class="leise klein-t">${satz}</p>` : '');
  } catch (e) { console.warn('Was blüht gerade:', e); return ''; }
}
function wbBaustein() { return `<h3>Was blüht gerade</h3><div id="start-bluete">${wbInhalt()}</div>`; }
// W5: Waagen-Werte holen und am Standplatz merken – nur Jahre, die fehlen oder vor dem 1.10. des Jahres geholt wurden (dann
// unvollständig). Abrufe nacheinander; ein neuer Lauf (anderer Standplatz oder anderes Jahr) beendet die alte Kette.
// false (Server sagt: keine Tage) → Jahr in dieser Sitzung nicht mehr fragen (Server schonen). null (abgemeldet, Netz weg,
// Fehler) → nichts merken, Rest abbrechen, beim nächsten Öffnen wieder fragen. Der gemerkte Wert bleibt immer, ohne Meldung.
// Neu gezeichnet wird nur, wenn noch derselbe Lauf an diesem Standplatz offen ist.
let waageLaeuft = null;   // sid:Lauf(:alle) – potZeigen stößt den Abruf je Lauf nur einmal an
const waageOhne = new Set();   // waageStand:jahr, für die der Server keine Tage hat – nur im Speicher, nicht in db
async function waageHolen(sid, jahre, lauf) {
  if (typeof swJahresZunahme !== 'function') return;
  const stand = standort(sid)?.waageStand; if (!stand) return;
  let neu = false;
  for (const jahr of [...new Set(jahre)]) {
    if (lauf !== potLauf) break;
    const s = standort(sid); if (s?.waageStand !== stand) break;
    const alt = waageAm(s, jahr);   // kaputter gemerkter Wert (z. B. kg als Text) gilt als fehlend
    if (alt && String(alt.datum ?? '') >= `${jahr}-10-01`) continue;
    if (waageOhne.has(stand + ':' + jahr)) continue;
    const w = await swJahresZunahme(s, jahr);
    const st = standort(sid);   // nach dem Warten neu nachsehen (Standplatz gelöscht, Waage gewechselt oder Daten neu geladen)
    if (st?.waageStand !== stand) break;
    if (w === false) { waageOhne.add(stand + ':' + jahr); continue; }
    if (!w || !Number.isFinite(w.kg)) break;   // null: ohne Netz oder Anmeldung nicht alle Jahre einzeln durchprobieren
    (st.waageJahr ??= {})[jahr] = { kg: Math.round(w.kg * 10) / 10, voelker: w.voelker, datum: heute() };
    neu = true;
  }
  if (!neu) return;
  speichern();
  if (lauf === potLauf && potLetzt?.sid === sid && $('#pot-karte')) potZeigen(false);
}
async function potenzial(sid, jahr) {
  // Standplatz- oder Jahr-Wechsel im Potenzial beendet den Zeitraffer; scheitert das neue Potenzial, kommt die alte Karte wieder
  const zrWar = typeof zrBeenden === 'function' && zrBeenden(false);
  const lauf = ++potLauf, s = standort(sid), info = $('#tracht-info'), r = flugradius();
  if (!s || !hatKoord(s)) return;
  const { lat, lon } = s, ort = { ...s };   // Ort der Felder (Was blüht gerade): bleibt, auch wenn der Marker inzwischen gezogen wird
  const tk = $('#tracht-karte'); if (tk) tk.innerHTML = trachtKachel(s);
  const meldung = t => { const el = lauf === potLauf && $('#pot-info'); if (el) el.textContent = t; };
  info.innerHTML = '<div class="karte" style="margin-bottom:12px"><h4>Trachtpotenzial ' + esc(s.name) + '</h4><div class="leise" id="pot-info">Suche die neuesten Felddaten …</div></div>';
  const jahre = invekosJahre();
  jahr = String(jahr || await invekosNeuestes() || '');
  if (lauf !== potLauf) return;   // inzwischen neuer Lauf: nichts mehr anzeigen
  if (!jahr && zrWar) felderNeuZeichnen();
  if (!jahr) return info.innerHTML = '<p class="leer">Die Felddaten der AMA sind gerade nicht erreichbar (keine Internetverbindung?).</p>';
  let felder, wetter;
  try {
    [felder, wetter] = await Promise.all([felderHolen(ort, jahr, r, meldung), trockenheitHolen(s, +jahr).catch(() => null)]);
  } catch (e) { if (lauf !== potLauf) return; if (zrWar) felderNeuZeichnen(); return info.innerHTML = `<p class="leer">Felder konnten nicht geladen werden (${esc(e.message)}). Bei großem Flugradius dauert es länger – später nochmal versuchen.</p>`; }
  if (lauf !== potLauf) return;
  meldung('Lade Landschaftselemente …');
  const lse = await lseHolen(ort, jahr, r, felder.nektarFlaechen);
  if (lauf !== potLauf) return;
  if (lse.length) { felder.kulturen[LSE_NAME] = lse.reduce((a, n) => a + n.ha, 0); felder.nektarFlaechen.push(...lse); felder.flaechen.push(...lse); }   // Hecken in beide Listen (dieselben Objekte)
  // Satellit: zuerst der letzte Stand aus dem Zwischenspeicher (gleich welchen Alters), dann frisch vom Server
  const satDa = typeof satAktiv === 'function' && satAktiv();
  // Waldtracht (waldtracht.js) genauso: letzter Stand sofort, dann frisch (1 h Zwischenspeicher)
  const mitWt = satDa && typeof wtHolen === 'function';
  feldAus.clear();   // neu geladen: alle Gruppen wieder sichtbar
  potLetzt = { sid, jahr, r, lat, lon, felder, wetter, jahre, sat: satDa ? satLetzt(sid, jahr) : null, wt: mitWt ? wtLetzt(sid, jahr) : null };
  potZeigen(true);
  // Stand der Freigabe unbekannt: erst fragen; ist sie aus, gleich neu zeichnen (Hinweis statt Kachel)
  const frei = satDa ? satPruefen() : null;
  if (frei) frei.then(an => an ? satHolen(sid, jahr) : null)
    .then(a => (a || potLetzt?.sat || !satAktiv()) && potNachladen(lauf, 'sat', a));
  // Waldtracht: immer neu zeichnen – ohne Antwort zeigt die Kachel Hinweis, Schloss oder Fehler
  if (frei && mitWt) frei.then(an => an ? wtHolen(sid, jahr) : null).then(d => potNachladen(lauf, 'wt', d));
  bodenHolen(felder.nektarFlaechen).then(b => potNachladen(lauf, 'boden', b));
  // Plan 2026-11-30 (Spec 6.6, F4): mit BFW-Zahl vom Server keine Punkte mehr an die EEA
  const bfwDa = typeof wtBfwDa === 'function' && wtBfwDa(sid);
  if (!bfwDa) waldHolen(s.lat, s.lon, r).catch(() => null).then(w => potNachladen(lauf, 'wald', w));
}
// Völkerdichte Österreich: rund 456.000 Völker (2021, BMLUK) auf 83.879 km² ≈ 5,4 Völker je km²; unter Anpassen änderbar
const voelkerdichte = () => db.einstellungen.voelkerdichte ?? 5.4;
// Alle Völker im Flugradius heute (deine eingeschlossen): eigene Angabe oder Schätzung aus der Völkerdichte
function umkreisHeute(s, r) { return Math.max(eigeneVoelker(s), s.voelkerUmkreis ?? Math.round(voelkerdichte() * Math.PI * r * r), 1); }
function umkreisSetzen(v) {
  const s = standort(potLetzt.sid), n = reZahl(v);
  if (n > 0) s.voelkerUmkreis = Math.round(n); else delete s.voelkerUmkreis;
  speichern(); potZeigen(false);
}
// Rechnet mit den zuletzt geladenen Feldern; neueKarte = alle Felder neu einzeichnen
let potLetzt = null;
// Reiner Rechenkern (kein Speichern, kein DOM) – auch für Punkte ohne Standplatz (ohne s.id: keine eigenen Völker).
// sat (Satellit-Auswertung): Wiesen- und Futter-Gruppen mit Faktor in sat.wiesenfaktor (ab 2 Jahren) → fb × wf; rest = Kulturen ohne nennenswerten Nektar
function potRechnen(s, felder, wetter, r, sat = null) {
  const gruppen = {}, rest = {};
  for (const [name, ha] of Object.entries(felder.kulturen)) {
    const g = nektarGruppe(name, felder.codes?.[name]), [lo, hi] = g ? nektarWert(g) : [0, 0];
    if (!g || hi <= 0) { rest[name] = (rest[name] || 0) + ha; continue; }
    const x = gruppen[g[0]] ??= { g, ha: 0, namen: new Set() }; x.ha += ha; x.namen.add(name);
  }
  // Nektarfaktor je Gruppe: Trockenheit, je Fläche angepasst an den Boden-Wasserspeicher
  const f = wetter?.faktor ?? 1;
  const zeilen = Object.values(gruppen).map(x => {
    const [lo, hi] = nektarWert(x.g), z = { ...x, lo, hi, min: x.ha * lo, max: x.ha * hi, fb: gruppenFaktor(felder.nektarFlaechen, x.g[0], f),
      fbOhne: gruppenFaktor(felder.nektarFlaechen, x.g[0], f, false), ...gruppenEntf(felder.nektarFlaechen, x.g[0]) };   // fbOhne: ohne Entfernung; km, fe: Mittel der Gruppe
    const wf = sat?.wiesenfaktor?.[x.g[0]]?.faktor;   // Wiesen- bzw. Futterfaktor (Spec 8b), der Server liefert ihn nur für Mahd-Gruppen mit Nektar
    if (z.km != null && z.fbOhne > 0) z.fe = z.fb / z.fbOhne;   // „zählt X %“ = echte Minderung (bei Trockenheit zählt der Boden je Feld mit)
    if (typeof wf === 'number') { z.fb *= wf; z.fbOhne *= wf; z.wf = wf; }
    return z;
  }).sort((a, b) => b.max - a.max);
  const min = zeilen.reduce((a, z) => a + z.min * z.fb, 0), max = zeilen.reduce((a, z) => a + z.max * z.fb, 0);
  const ohneMin = zeilen.reduce((a, z) => a + z.min * z.fbOhne, 0), ohneMax = zeilen.reduce((a, z) => a + z.max * z.fbOhne, 0), entf = entfRand();
  // E13: flächengewichtetes Mittel der angewandten Wiesen- und Futterfaktoren
  const mitWf = zeilen.filter(z => z.wf != null), wfHa = mitWf.reduce((a, z) => a + z.ha, 0);
  const wiesenfaktor = wfHa > 0 ? Math.round(mitWf.reduce((a, z) => a + z.ha * z.wf, 0) / wfHa * 100) / 100 : null;
  const voelker = eigeneVoelker(s), schaetzung = Math.round(voelkerdichte() * Math.PI * r * r), umkreis = umkreisHeute(s, r);
  return { zeilen, rest, min, max, ohneMin, ohneMax, entf, f, voelker, schaetzung, umkreis, wiesenfaktor };
}
// Kachel unter dem Potenzial: gespeicherte Trachtkarte oder Knopf zum Laden (OpenStreetMap). Braucht trachtInfo aus zusatz.js (zur Laufzeit).
function trachtKachel(s) {
  const knopf = text => `<button class="klein" onclick="trachtkarte('${s.id}')">${text}</button>`;
  return s.trachtkarte ? trachtInfo(s, `<div class="zeile" style="margin-top:6px">${knopf('Trachtkarte neu laden')}</div>`)
    : `<div class="karte" style="margin-bottom:12px"><h4>Trachtkarte ${esc(s.name)}</h4><p class="leise klein-t">Flächenanteile aus OpenStreetMap im Flugradius</p>${knopf('Trachtkarte laden')}</div>`;
}
function potZeigen(neueKarte) {
  const { sid, jahr, r, felder, wetter, jahre, boden, wald, sat = null, wt = null } = potLetzt, s = standort(sid), info = $('#tracht-info');
  if (!s || !info) return;
  const { zeilen, rest, min, max, ohneMin, ohneMax, entf, f, voelker, schaetzung, umkreis, wiesenfaktor } = potRechnen(s, felder, wetter, r, sat), mitte = (min + max) / 2;
  (s.potenzial ??= {})[jahr] = { min: Math.round(min), max: Math.round(max), faktor: +f.toFixed(2), spei: wetter?.art === 'spei' ? Math.round(wetter.spei90 * 10) / 10 : null, radius: r, datum: heute(), wiesenfaktor, entf, umkreis, umkreisArt: s.voelkerUmkreis ? 'eigen' : 'schaetzung',
    gruppen: potGruppen(zeilen), lat: potLetzt.lat ?? s.lat, lon: potLetzt.lon ?? s.lon }; speichern();   // entf: Randwert der Entfernung (fehlt bei alten Jahren = ohne Entfernung); umkreis: Völker im Umkreis (E5), umkreisArt: eigene Angabe oder Schätzung (I-1)
  // Satellit: echtes Blühfenster der Gelb-Gruppen, Wiesenzeilen (Faktor oder vorläufig); ohne Anmeldung einmal der Hinweis
  // (satHinweis ist HTML aus festen Texten, bei fehlender Stufe Pro mit Schloss – deshalb hier ohne esc)
  const SAT_GELB = ['raps', 'sonnenblume', 'phacelia'], mitSat = typeof satAktiv === 'function';
  const fenster = g => SAT_GELB.includes(g) ? sat?.bluete?.find(b => b.gruppe === g && b.hoehepunkt) : null;
  // Wiesen: „Wiesen: …“ mit dem Gruppennamen dahinter; Futter-Gruppen mit ihrem Namen vorn (Futterfaktor)
  const wiesen = zeilen.filter(z => sat?.wiesenfaktor?.[z.g[0]]).map(z => z.g[0].startsWith('wiese')
    ? `<li>${wiesenText(sat.wiesenfaktor[z.g[0]])} <span class="leise klein-t">(${esc(z.g[1])})</span></li>` : `<li>${wiesenText(sat.wiesenfaktor[z.g[0]], esc(z.g[1]))}</li>`);
  // Spec 8e: Äcker im Jahr ohne AMA-Liste (Vermutung des Servers) – Sommerkulturen zählen mit 0 kg/ha, bis die AMA-Liste kommt
  const acker = sat?.acker_vermutung, vermutet = '<span class="leise klein-t">(Satellit, vermutet)</span>';
  // Wintergetreide ohne die als Raps vermuteten Äcker (die stehen schon als Raps im Potenzial), nie unter 0
  const winter = Math.max(0, (acker?.wintergetreide_ha || 0) - (acker?.raps_vermutet_ha || 0));
  const hinweise = [...wiesen,
    ...(acker?.sommerkultur_ha > 0 ? [`<li>Sommerkulturen: ${zahl(acker.sommerkultur_ha, 1)} ha – Art erst mit der AMA-Liste ${vermutet}</li>`] : []),
    ...(winter >= 0.05 ? [`<li>Wintergetreide: ${zahl(winter, 1)} ha ${vermutet}</li>`] : [])];
  const blueteText = z => { const b = fenster(z.g[0]); return b ? `${satFensterText(b)}<div class="leise klein-t">Satellit${b.vermutet ? ', vermutet' : ''}</div>`
    : z.g[5][0] === z.g[5][1] ? MONAT[z.g[5][0]] : `${MONAT[z.g[5][0]]}–${MONAT[z.g[5][1]]}`; };
  // Ernte gegen Potenzial an diesem Standplatz (nach dem Speichern, damit das Jahr oben mitzählt); Erfahrung nur aus passenden Jahren (E8)
  // M-8: wirft die Rechnung (z. B. Datum als Zahl), entfällt nur die Tabelle, der Rest der Karte bleibt
  let v = null; try { v = ernteVergleich(s); } catch (e) { console.warn('Ernte gegen Potenzial:', e); }
  const erf = v?.erfahrung;
  // Alle Felder auf der Karte (Farbe je Gruppe, dünner Rand): Antippen zeigt die Feld-Info unter der Karte, ab Zoom 15 Kulturname im Feld
  if (neueKarte && karte && window.L) feldEbene(s, felder.flaechen, r);
  const restHa = Object.values(rest).reduce((a, b) => a + b, 0), restTop = Object.entries(rest).sort((a, b) => b[1] - a[1]).slice(0, 6);
  // Plan 2026-11-30 Waldkarte BFW (Spec 6.6): mit BFW-Zahl in der Waldtracht-Kachel keine EEA-Zeile und kein Halbsatz dazu
  const eea = wald && !(typeof wtBfw === 'function' && wtBfw(wt));
  info.innerHTML = `<div class="karte" id="pot-karte" style="margin-bottom:12px"><p class="leise klein-t" id="zr-hinweis" hidden></p><div class="kopf" style="margin-bottom:6px"><h4 style="margin:0">Trachtpotenzial ${esc(s.name)} · ${zahl(r)} km</h4>
      <select style="width:auto" onchange="potenzial('${sid}',this.value)">${jahre.map(j => `<option ${j === jahr ? 'selected' : ''}>${j}</option>`).join('')}</select></div>
    <div class="raster">
      <div class="karte kachel"><b>${zahl(min, 0)}–${zahl(max, 0)} kg</b>Honigpotenzial im Flugradius${entf < 1 && ohneMax > max ?`<div class="leise klein-t">Entfernung eingerechnet (ohne: ${zahl(ohneMin, 0)}–${zahl(ohneMax, 0)} kg)</div>` : ''}</div>
      <div class="karte kachel"><b>${zahl(min / umkreis, 0)}–${zahl(max / umkreis, 0)} kg</b>je Volk, geteilt auf ${zahl(umkreis, 0)} Völker im Umkreis (davon ${voelker} deine)
        <label class="klein-t" style="display:flex;gap:6px;align-items:center;margin-top:6px">Völker im Umkreis <input type="number" min="1" step="1" value="${s.voelkerUmkreis ?? ''}" placeholder="${schaetzung}" onchange="umkreisSetzen(this.value)" style="width:80px"></label>
        <span class="leise klein-t">${s.voelkerUmkreis ? 'deine Angabe' : `Schätzung aus ${zahl(voelkerdichte())} Völkern je km² – trag die Zahl ein, wenn du sie z. B. von der Ortsgruppe kennst`}</span></div>
      ${erf ? `<div class="karte kachel"><b>${zahl(mitte / umkreis * erf.anteil, 0)} kg</b>je Volk nach deiner Erfahrung (Ø ${zahl(erf.anteil * 100, 0)} % des Potenzials je Volk aus ${erf.jahre} ${erf.jahre === 1 ? 'Jahr' : 'Jahren'})</div>` : ''}</div>
    ${wetter?.art === 'spei' ? `<ul class="hinweise" style="margin-top:10px"><li class="${/sehr|extrem/.test(speiStufe(wetter.spei90)) ? 'rot' : speiStufe(wetter.spei90) === 'trocken' ? '' : 'gruen'}">${speiText(wetter)} <span class="leise klein-t">(30 Tage: ${wetter.spei30 == null ? '–' : vzZahl(wetter.spei30)} · 365 Tage: ${wetter.spei365 == null ? '–' : vzZahl(wetter.spei365)}, Stand ${fmtD(wetter.datum)})</span></li></ul>`
      : wetter ? `<ul class="hinweise" style="margin-top:10px"><li class="${wetter.anteil < 0.7 ? 'rot' : wetter.anteil < 0.9 ? '' : 'gruen'}">Niederschlag ${fmtD(wetter.von)} bis ${fmtD(wetter.bis)}: <b>${zahl(wetter.jetzt, 0)} mm</b> = <b>${zahl(wetter.anteil * 100, 0)} %</b> des Mittels der ${wetter.jahre} Jahre davor (${zahl(wetter.mittel, 0)} mm) → Nektarfaktor <b>${zahl(wetter.faktor, 2)}</b>${wetter.anteil < 0.7 ? ' – deutlich zu trocken' : wetter.anteil > 1.2 ? ' – nasser als üblich' : ''}.</li></ul>`
      : '<p class="leise klein-t">Weder Dürreindex noch Niederschlagsdaten erreichbar – ohne Trockenheitsfaktor gerechnet.</p>'}
    <h4 style="margin-top:12px">Trachtflächen laut AMA ${jahr}</h4>` +
    tabelle(['Tracht', 'Fläche', 'Blüte', 'Richtwert', 'Potenzial'], zeilen.map(z => [`<b>${esc(z.g[1])}</b><div class="leise klein-t">${esc([...z.namen].join(', ').toLowerCase())}</div>`, zahl(z.ha, 1) + ' ha' + (z.fe != null && entf < 1 ? `<div class="leise klein-t" style="white-space:nowrap">Ø ${zahl(z.km, 1)} km → zählt ${zahl(z.fe * 100, 0)} %</div>` : ''),
      blueteText(z), `${z.lo}–${z.hi} kg/ha`, `${zahl(z.min * z.fb, 0)}–${zahl(z.max * z.fb, 0)} kg`])) +
    `${hinweise.length ? `<ul class="hinweise" style="margin-top:10px">${hinweise.join('')}</ul>` : ''}
    ${mitSat ? (satAktiv() && !satStufeFehlt() ? satKachel(sat, sid, r) : `<p class="leise klein-t">${satHinweis()}.</p>`) : ''}
    ${typeof wtKachel === 'function' ? wtKachel(s, jahr, wald, wt) : ''}
    ${felder.nektarFlaechen.length ? `<p class="leise klein-t">${boden === undefined ? 'Bodenkarte wird geladen …' : bodenText(boden)}</p>` : ''}
    ${eea ? `<p class="leise klein-t">${waldText(wald)}</p>` : ''}
    <p class="klein-t">Ohne nennenswerten Nektar: ${zahl(restHa, 0)} ha${restTop.length ? ` (${restTop.map(([n, ha]) => `${n.toLowerCase()} ${zahl(ha, 0)} ha`).join(', ')} …)` : ''}. Auf der Karte sind alle Felder eingezeichnet, Farben siehe Legende.</p>
    ${swTracht(s, jahr)}${v?.zeilen.length ? '<h4 id="pot-ernte">Ernte gegen Potenzial – je Volk</h4>' : ''}${v ? ernteTabelleHtml(s, v, potAlle === sid) : ''}
    <p class="leise klein-t">So ist gerechnet: Fläche je Kultur × Honig-Richtwert je Hektar × Nektarfaktor aus der Trockenheit (Dürreindex SPEI, sonst Niederschlag), je Fläche angepasst an den Wasserspeicher des Bodens.${entf < 1 ? ` Weit entfernte Felder zählen weniger (bis 500 m voll, bei 3 km ${zahl(entf * 100, 0)} % – Faustregel für Flugenergie und Flugzeit, einstellbar unter ⚙ Anpassen).` : ''} Die Richtwerte sind Faustzahlen aus der Literatur und schwanken stark nach Sorte, Boden und Jahr – unter ⚙ Anpassen kannst du sie ändern. Das Potenzial ist die Menge, die die Flächen bestenfalls liefern; was die Völker selbst brauchen und was fremde Völker holen, ist nicht abgezogen. Wald (Honigtau), Gärten und Straßenbäume sind nicht enthalten${eea ? ' – der Waldanteil steht oben nur zur Einordnung, dazu die Trachtkarte' : ''}. INVEKOS Schläge ${jahr} (CC BY 4.0). ${QUELLEN}.${sat ? ' ' + satQuelle(sat) + '.' : ''}</p></div>`;
  if (typeof zrHinweis === 'function') zrHinweis();   // Satz über der Tabelle, wenn der Zeitraffer ein anderes Jahr zeigt
  // W5: Waagen-Werte für die gezeigten Jahre und das laufende Jahr nachholen – je Lauf einmal (nicht beim eigenen Neuzeichnen)
  const alle = potAlle === sid, merker = `${sid}:${potLauf}${alle ? ':alle' : ''}`;
  if (s.waageStand && waageLaeuft !== merker) {
    waageLaeuft = merker;
    waageHolen(sid, [...(v ? ernteGezeigt(v, alle).map(z => z.jahr) : []), heute().slice(0, 4)], potLauf).catch(() => {});
  }
}

// ---------- Richtwerte unter „Anpassen“ ----------
function nektarSetzen(k, i, v) {
  const g = NEKTAR.find(x => x[0] === k), w = [...nektarWert(g)]; w[i] = Math.max(0, reZahl(v) ?? 0);
  if (w[1] < w[0]) w[1] = w[0];
  (db.einstellungen.nektar ??= {})[k] = w; speichern(); render();
}
// Eingabe in Prozent (10–100); leer oder unlesbar → zurück auf den Standard
function entfSetzen(v) {
  const p = reZahl(v);
  if (p == null || !isFinite(p)) delete db.einstellungen.entfRand; else db.einstellungen.entfRand = Math.min(1, Math.max(0.1, p / 100));
  speichern(); render();
}
function nektarHtml() {
  return `<div class="karte"><h4>Honig-Richtwerte je Hektar (Trachtpotenzial)</h4>${NEKTAR.map(g => { const [lo, hi] = nektarWert(g), eigen = db.einstellungen.nektar?.[g[0]]; return `<div class="ord-zeile">
      <span style="flex:1">${esc(g[1])}${eigen ? ' <span class="leise klein-t">· eigener Wert</span>' : ''}</span>
      <input type="number" min="0" step="5" value="${lo}" style="width:68px" onchange="nektarSetzen('${g[0]}',0,this.value)">–<input type="number" min="0" step="5" value="${hi}" style="width:68px" onchange="nektarSetzen('${g[0]}',1,this.value)"> kg</div>`; }).join('')}
    ${db.einstellungen.nektar ? '<button class="klein" style="margin-top:8px" onclick="delete db.einstellungen.nektar;speichern();render()">Ursprüngliche Richtwerte</button>' : ''}
    <div class="ord-zeile" style="margin-top:10px"><span style="flex:1">Feld in 3 km Entfernung zählt</span>
      <input type="number" min="10" max="100" step="5" value="${Math.round(entfRand() * 100)}" style="width:68px" onchange="entfSetzen(this.value)"> %</div>
    <p class="leise klein-t">Bis 500 m zählt ein Feld voll, dann immer weniger (langer Flug kostet Energie und Zeit). 100 % = Entfernung nicht einrechnen.</p></div>`;
}
