// Zeitraffer der Trachtkarte: Blüte, Mahd und Nachblüte je Fläche Tag für Tag (Satellit über den Stockwaage-Server).
// Wird vor anpassen.js und app.js geladen (nach ertrag.js und satellit.js) und nutzt deren Hilfsfunktionen erst zur Laufzeit.
// Kein DOM beim Laden (nur der Hörer für visibilitychange am Ende, wenn es ein document gibt).

// ---------- Gruppenlisten ----------
// Kopie aus Stockwaage-Server lib/satellit_felder.js, Gleichlauf-Test test_gruppen_gleich.js
const ZR_SAT_GRUPPEN = ['raps', 'sonnenblume', 'phacelia', 'obst', 'wiese_ext', 'wiese_2', 'wiese_int', 'klee', 'kleegras', 'luzerne', 'esparsette', 'feldfutter'];
const ZR_MAHD = ['wiese_ext', 'wiese_2', 'wiese_int', 'klee', 'kleegras', 'luzerne', 'esparsette', 'feldfutter'];
const ZR_GELB = ['raps', 'sonnenblume', 'phacelia'];
const ZR_FRUCHTFOLGE = ['klee', 'kleegras', 'feldfutter'];
// Grünland, Gehölze, Dauerkulturen – kein Acker.
// 'robinie': Dauerkultur, Spec 7.4.6 – am Server gleich (seit dem Sammel-Lauf S2)
const ZR_KEIN_ACKER_GRUPPE = ['hecke', 'brache', 'wiese_ext', 'wiese_2', 'wiese_int', 'kastanie', 'beeren', 'robinie'];
const ZR_KEIN_ACKER_NAME = /WIESE|WEIDE|(?:^|[^A-ZÄÖÜ])ALM|GRÜNLAND|WALD|FORST|WEIN|HOPFEN|OBST|GEHÖLZ|LANDSCHAFTSELEMENT|CHRISTBAUM|ENERGIEHOLZ|GLÖZ|GRABEN|TEICH|GEWÄCHSHAUS|FOLIENTUNNEL/;

// ---------- Regel-Zahlen an einer Stelle ----------
// Nachblüte nach dem Schnitt (Spec 7.7.1). menge × Tageswert der ersten Blüte (Tageswert = Saisonwert der Tabelle NEKTAR,
// z. B. wiese_int Mitte 2,5 kg/ha je Saison, geteilt durch T = Tage der Blütemonate); ab = frühestens nach Tagen ab Schnitt;
// max = höchstens Tage (null = bis zum nächsten Schnitt); ende = spätestens MM-TT; jeder = nach jedem Schnitt (sonst nur nach dem ersten)
const NACHBLUETE = {
  wiese_2:    { menge: 0.5, ab: 28, max: 42,   ende: '08-31', jeder: false },   // Frage 10.8: nur nach dem ersten
  wiese_ext:  { menge: 0.5, ab: 35, max: 42,   ende: '08-31', jeder: false },   // Frage 10.10: 35 Tage
  klee:       { menge: 1.0, ab: 28, max: null, ende: '09-30', jeder: true },    // Frage 10.9: ohne Deckel
  kleegras:   { menge: 1.0, ab: 28, max: null, ende: '09-30', jeder: true },
  luzerne:    { menge: 1.0, ab: 28, max: null, ende: '09-30', jeder: true },
  esparsette: { menge: 1.0, ab: 28, max: null, ende: '09-30', jeder: true },
  weide:      { menge: 0.5, ab: 35, max: 42,   ende: '08-31', jeder: false },   // Frage 10.10; Stufe 1: nur nach erkanntem Schnitt
};                                                                              // wiese_int, feldfutter: keine Zeile = keine Nachblüte
const ZR = { von: '03-01', bis: '09-30', tage: 214, gemaeht_tage: 7, gelb_min_tage: 14, stufen: [0.3, 2], ha_toleranz: 0.01,
  annahme_nach_t1: 7, spei_sperre: -1.5, spei_luecke: 7, tempo: [1, 3, 7, 14], tempo_standard: 7, takt_ms: 250, antworten_max: 2,
  fuellung: 0.75, rand: 2,
  einlauf_tage: 7,                                     // Spec 2026-11-30 N3: bestätigte Nachblüte läuft in höchstens 7 Schritten ein
  auslauf_tage: 14, auslauf_fuellung: [0.6, 0.45] };   // Spec 2026-11-26: Blüte läuft in den letzten 14 Tagen aus; Füllung Stufe 2 und 3

// Weide (Spec 7.7.1): AMA-Codes Hutweide, Dauerweide, Almweidefläche oder passender Name – nur innerhalb der Wiesen-Gruppen
const ZR_WEIDE_CODES = [707, 715, 992];
const ZR_WEIDE_NAME = /DAUERWEIDE|ACKERWEIDE|HUTWEIDE|(?:^|[^A-ZÄÖÜ])ALM/;

// Art der Nachblüte einer Fläche: 'weide' oder die Gruppe (n.key)
function nachbluetArt(n) {
  const key = String(n?.key ?? '');
  if (key.startsWith('wiese_') && (ZR_WEIDE_CODES.includes(Number(n.code)) || ZR_WEIDE_NAME.test(String(n.name ?? '').toUpperCase()))) return 'weide';
  return n?.key;
}

// ---------- Tage im Jahr ohne Jahreszahl (MM-TT) ----------
// 1.3.–30.9. hat kein Schaltjahr-Problem; gerechnet in einem festen Nicht-Schaltjahr
const ZR_MMTT = /^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const ZR_TAG_MS = 86400000, ZR_NULL_MS = Date.UTC(2001, 2, 1);
function zrMmtt(x) { return typeof x === 'string' && ZR_MMTT.test(x); }
// Tage ab 1.3. (null bei ungültigem Datum)
function zrIndex(mmtt) {
  if (!zrMmtt(mmtt)) return null;
  return Math.round((Date.UTC(2001, Number(mmtt.slice(0, 2)) - 1, Number(mmtt.slice(3, 5))) - ZR_NULL_MS) / ZR_TAG_MS);
}
// MM-TT zum Tag i ab 1.3. (null, wenn i keine Zahl ist)
function zrTagVon(i) {
  if (!Number.isFinite(i)) return null;
  const d = new Date(ZR_NULL_MS + Math.round(i) * ZR_TAG_MS);
  return String(d.getUTCMonth() + 1).padStart(2, '0') + '-' + String(d.getUTCDate()).padStart(2, '0');
}
// MM-TT plus n Tage (null bei ungültigem Datum oder wenn n keine Zahl ist)
function zrPlus(mmtt, n) {
  const i = zrIndex(mmtt);
  return i == null || !Number.isFinite(n) ? null : zrTagVon(i + n);
}

// ---------- Strenge Zuordnung der Server-Ergebnisse zu den Flächen der App (Spec 7.5) ----------
const ZR_QUELLEN = ['S2', 'S2+S1', 'S1'];
const zrZahl = x => typeof x === 'number' && Number.isFinite(x);
// Einen Eintrag der Server-Antwort prüfen und nur mit bekannten Feldern neu bauen; kaputt → null
function zrEintragPruefen(e) {
  if (!e || typeof e !== 'object' || Array.isArray(e)) return null;
  if (!Number.isInteger(e.i) || typeof e.g !== 'string' || !zrZahl(e.h)) return null;
  const neuE = { i: e.i, g: e.g, h: e.h };
  if (e.t !== undefined) {
    if (!Array.isArray(e.t) || e.t.length !== 2 || !zrMmtt(e.t[0]) || !zrMmtt(e.t[1])) return null;
    neuE.t = [e.t[0], e.t[1]];
  }
  if (e.s !== undefined) {
    if (!Array.isArray(e.s)) return null;
    const s = [];
    for (const x of e.s) {
      if (!Array.isArray(x) || x.length !== 5 || !zrMmtt(x[0]) || !zrZahl(x[1]) || x[1] < 0 || !ZR_QUELLEN.includes(x[2])
        || (x[3] !== 0 && x[3] !== 1) || !(x[4] === null || zrMmtt(x[4]))) return null;
      s.push([x[0], x[1], x[2], x[3], x[4]]);
    }
    neuE.s = s;
  }
  if (e.u !== undefined) { if (!zrMmtt(e.u)) return null; neuE.u = e.u; }
  if (e.b !== undefined) {
    const b = e.b;
    if (!Array.isArray(b) || b.length !== 4 || !zrMmtt(b[0]) || !zrMmtt(b[1]) || !(b[2] === null || zrMmtt(b[2])) || !zrZahl(b[3])) return null;
    neuE.b = [b[0], b[1], b[2], b[3]];
  }
  if (e.v !== undefined) { if (typeof e.v !== 'string') return null; neuE.v = e.v; }
  // Weide-Durchgänge (Teil B): [hoch, tief, ±, aufwuchs | null, ohne_vergleich 0|1, z 0–3]; z fehlt → 0 (offen)
  if (e.w !== undefined) {
    if (!Array.isArray(e.w)) return null;
    const w = [];
    for (const x of e.w) {
      if (!Array.isArray(x) || (x.length !== 5 && x.length !== 6) || !zrHochVorTief(x[0], x[1]) || !zrZahl(x[2]) || x[2] < 0
        || !(x[3] === null || zrMmtt(x[3])) || (x[4] !== 0 && x[4] !== 1)) return null;
      const z = x.length === 6 ? x[5] : 0;
      if (!Number.isInteger(z) || z < 0 || z > 3) return null;
      w.push([x[0], x[1], x[2], x[3], x[4], z]);
    }
    neuE.w = w;
  }
  // frühere Antworten des Kontos: [hoch, tief, antwort 0|1|3]
  if (e.wv !== undefined) {
    if (!Array.isArray(e.wv)) return null;
    const wv = [];
    for (const x of e.wv) {
      if (!Array.isArray(x) || x.length !== 3 || !zrHochVorTief(x[0], x[1]) || ![0, 1, 3].includes(x[2])) return null;
      wv.push([x[0], x[1], x[2]]);
    }
    neuE.wv = wv;
  }
  return neuE;
}
// zwei gültige MM-TT, der erste echt vor dem zweiten
function zrHochVorTief(hoch, tief) {
  const h = zrIndex(hoch), t = zrIndex(tief);
  return h != null && t != null && h < t;
}
// Weide-Klasse einer Fläche (nur Gruppen wiese_*): 'weide' (Weide-Kennzeichen 707/715/992 oder Name), 'mahd' (Code 716/717
// oder Name mit WEIDE), sonst null
function zrWeideKlasse(n) {
  if (!String(n?.key ?? '').startsWith('wiese_')) return null;
  if (nachbluetArt(n) === 'weide') return 'weide';
  if ([716, 717].includes(Number(n.code)) || /WEIDE/.test(String(n.name ?? '').toUpperCase())) return 'mahd';
  return null;
}
// Server-Ergebnis nur bei eindeutiger Nummer (aus geo_id), gleicher Gruppe und gleichen ha (± ZR.ha_toleranz);
// 'acker' nur im Jahr ohne Liste (vorjahr) und nur für Gelb-Gruppen oder Acker ohne Gruppe.
// → { je: Map(Fläche → Eintrag), zugeordnet, von } (von = Flächen der Mahd- und Gelbgruppen)
function zrZuordnen(flaechen, antwort, vorjahr) {
  const je = new Map(), liste = Array.isArray(flaechen) ? flaechen : [];
  const von = liste.filter(n => ZR_MAHD.includes(n?.key) || ZR_GELB.includes(n?.key)).length;
  if (antwort?.fassung !== 1 || !Array.isArray(antwort.flaechen)) return { je, zugeordnet: 0, von };
  const anzahl = new Map();
  for (const n of liste) if (n?.amaId != null) anzahl.set(n.amaId, (anzahl.get(n.amaId) ?? 0) + 1);
  // doppelte Nummern schon vor der Prüfung zählen: ab 2 gesperrt, auch wenn einer der Einträge kaputt ist
  const roheAnzahl = new Map();
  for (const roh of antwort.flaechen) if (Number.isInteger(roh?.i)) roheAnzahl.set(roh.i, (roheAnzahl.get(roh.i) ?? 0) + 1);
  const server = new Map(), doppelt = new Set([...roheAnzahl].filter(([, z]) => z > 1).map(([i]) => i));
  for (const roh of antwort.flaechen) {
    const e = zrEintragPruefen(roh); if (e && !doppelt.has(e.i)) server.set(e.i, e);
  }
  for (const n of liste) {
    if (!n?.amaGeo || n.amaId == null || anzahl.get(n.amaId) !== 1 || doppelt.has(n.amaId)) continue;
    const e = server.get(n.amaId); if (!e) continue;
    const gruppeOk = e.g === n.key || (e.g === 'acker' && vorjahr && (ZR_GELB.includes(n.key) || zrIstAcker(n.name, n.code)));
    if (!gruppeOk || !(Math.abs(Number(n.ha) - e.h) <= ZR.ha_toleranz + 1e-9)) continue;
    je.set(n, e);
  }
  // zugeordnet zählt dieselbe Menge wie von (Mahd- und Gelbflächen) – zugeordnete Äcker im Jahr ohne Liste zählen nicht mit
  const zugeordnet = [...je.keys()].filter(n => ZR_MAHD.includes(n?.key) || ZR_GELB.includes(n?.key)).length;
  return { je, zugeordnet, von };
}

// Ackerfläche ohne Satelliten-Gruppe (wie istAcker am Server, über nektarGruppe der App); ohne Namen kein Acker
function zrIstAcker(name, code) {
  const text = String(name ?? '');
  if (!text.trim()) return false;
  const c = code == null || code === '' ? null : Number(code);
  const g = nektarGruppe(text, c)?.[0];
  if (g && (ZR_SAT_GRUPPEN.includes(g) || ZR_KEIN_ACKER_GRUPPE.includes(g))) return false;
  return !ZR_KEIN_ACKER_NAME.test(text.toUpperCase());
}

// ---------- Rechen-Kontext ----------
// Rechen-Kontext k für zrPlan / zrInfoZeilen – rein, kein Abruf, kein DOM
// sat = Antwort von satHolen (bluete ist eine LISTE mit gruppe, beginn, hoehepunkt, ende, plusminus als JJJJ-MM-TT)
// antwort = d aus satFlaechenHolen (oder null), wetter = trockenheitHolen (oder null), spei = gsSpeiReihe (oder null)
function zrK({ jahr, heuteIso, sat = null, antwort = null, wetter = null, spei = null, vorjahr = false }) {
  const mmtt = d => (/^\d{4}-\d{2}-\d{2}/.test(String(d ?? '')) ? String(d).slice(5, 10) : null);
  const gruppen = {}, wf = {};
  for (const b of Array.isArray(sat?.bluete) ? sat.bluete : [])
    if (b?.gruppe && mmtt(b.hoehepunkt)) gruppen[String(b.gruppe)] = { beginn: mmtt(b.beginn), hoehepunkt: mmtt(b.hoehepunkt), ende: mmtt(b.ende), plusminus: Number(b.plusminus) || 0 };
  for (const [g, w] of Object.entries(sat?.wiesenfaktor ?? {})) if (typeof w?.faktor === 'number' && Number.isFinite(w.faktor)) wf[g] = w.faktor;
  const veg = antwort?.veg && typeof antwort.veg === 'object' ? antwort.veg : {};
  return { jahr: Number(jahr), laufend: Number(jahr) === Number(String(heuteIso).slice(0, 4)), heute: String(heuteIso).slice(5, 10),
    bis: antwort?.bis ?? null, veg, wf, gruppen, f: wetter?.faktor ?? 1, spei: spei ?? null, vorjahr: !!vorjahr, mitSat: !!antwort,
    weide: antwort?.weide === 1 };                                                  // Weide-Rechnung des Servers lief (Teil B)
}

// ---------- Rechenkern je Tag (Spec 6.3–6.5, 7.6; Plan E10–E12, E22) ----------
// Farben an einer Stelle; die Helligkeit steigt bzw. fällt mit der Stufe (Farbschwäche, Sonne)
// graubraun = abgeweidet bzw. Grün weg (Weide-Rückmeldung), nur bei Tageswert 0
// vorbei = Blüte vorbei, noch nicht gemäht (Spec 2026-11-26 R9)
const ZR_FARBEN = { grau: '#9e9e9e', hellgelb: '#f6e58d', orange: '#f0932b', kraeftig: '#b33c00', braun: '#6d4c2f', hellgrau: '#e0e0e0', graubraun: '#8d7b6a',
  vorbei: '#b0bb84' };

// Blütemonate einer NEKTAR-Zeile als Tag-Index ab 1.3.: vom 1. des ersten bis zum letzten Tag des letzten Monats;
// T = Tage dazwischen, beide Tage eingeschlossen (wie bluetemonatTage am Server). Ohne Zeile → null
function zrBluetemonate(zeile) {
  const m = zeile?.[5];
  if (!Array.isArray(m) || m.length !== 2) return null;
  const letzter = new Date(Date.UTC(2001, Number(m[1]), 0)).getUTCDate();   // Tag 0 des Folgemonats = Monatsende
  const von = zrIndex(String(m[0]).padStart(2, '0') + '-01'), bis = zrIndex(String(m[1]).padStart(2, '0') + '-' + String(letzter).padStart(2, '0'));
  return von == null || bis == null || bis < von ? null : { von, bis, T: bis - von + 1 };
}

// Länge des Auslaufens bei T Tagen Blütemonate: L = min(14, ⌊T ÷ 2⌋) – mindestens die Hälfte bleibt voll (Spec 2026-11-26 R3)
function zrAuslaufLaenge(T) {
  return Number.isFinite(T) && T > 0 ? Math.min(ZR.auslauf_tage, Math.floor(T / 2)) : 0;
}
// Auslauf am Tag i → { a, s }: a = Faktor (r ÷ (L + 1)), s = Helligkeits-Stufe 1–3 (R5, ganze Zahlen); sonst null
// (Spec 2026-11-26 R4, R5; r = verbleibende Tage bis zum Ende der Blütemonate, 1…L).
// p = { auslauf: { ab, L }, bis: letzter Tag } – der Plan (erste Blüte) oder ein Nachblüte-Fenster ({ auslauf, bis: ende })
function zrAuslauf(p, i) {
  const x = p?.auslauf;
  if (!x || !Number.isFinite(i) || p.bis == null || i < x.ab || i > p.bis) return null;
  const r = p.bis + 1 - i, n = x.L + 1;
  return { a: r / n, s: 3 * r > 2 * n ? 1 : 3 * r > n ? 2 : 3 };
}
// Auslauf eines Nachblüte-Fensters beginn…ende (Spec Nachblüte 2026-11-26 N2, N3): nur, wenn es von selbst endet (Höchstdauer
// oder festes Enddatum, nicht am nächsten Schnitt, Durchgang oder Umbruch); L wie bei der ersten Blüte = min(14, ⌊Länge ÷ 2⌋)
// → { ab, L } oder null (auch bei L < 1, also Fenster unter 2 Tagen, und bei geschlossenem Fenster)
function zrNbAuslauf(beginn, ende, selbst) {
  const L = selbst && ende >= beginn ? zrAuslaufLaenge(ende - beginn + 1) : 0;
  return L >= 1 ? { ab: ende - L + 1, L } : null;
}
// Dürre-Sperre der Nachblüte: s aus zrSpeiAm – nur ein echter Tageswert sperrt, Ausblick-Werte der Reihe nie
function zrGesperrt(s) {
  return !!s && !s.ausblick && s.wert <= ZR.spei_sperre;
}
// Einlaufen eines Nachblüte-Fensters beginn…ende (Spec 2026-11-30 N3, N8): nur mit gemessenem Aufwuchs (mitA),
// E = min(7, ⌊Länge ÷ 3⌋) Schritte; tage = Tag-Index der ersten E nicht gesperrten Tage (in der Dürre ruht die Zählung),
// weniger als E, wenn das Fenster vorher endet. → { E, tage } oder null
function zrNbEinlauf(beginn, ende, mitA, spei) {
  const E = mitA && ende >= beginn ? Math.min(ZR.einlauf_tage, Math.floor((ende - beginn + 1) / 3)) : 0;
  if (E < 1) return null;
  const tage = [];
  for (let i = beginn; i <= ende && tage.length < E; i++) if (!zrGesperrt(zrSpeiAm(spei, zrTagVon(i)))) tage.push(i);
  return { E, tage };
}
// Faktor und Helligkeits-Stufe eines Nachblüte-Tags i aus Ein- und Auslaufen (Spec 2026-11-30 N4, N5, N7): Schritt k = Stelle in
// einlauf.tage (ab 1), Faktor k ÷ (E + 1), Stufen wie beim Auslaufen. al = Ergebnis von zrAuslauf (oder null). Der kleinere Faktor
// gilt, bei Gleichstand das Auslaufen. → { a, extra: { einlauf } oder { auslauf } } (nie beide), voller Tag → null
function zrNbStufe(einlauf, al, i) {
  const k = einlauf ? einlauf.tage.indexOf(i) + 1 : 0, n = k ? einlauf.E + 1 : 1, a = k / n;
  if (k && !(al && al.a <= a)) return { a, extra: { einlauf: 3 * k > 2 * n ? 1 : 3 * k > n ? 2 : 3 } };
  return al ? { a: al.a, extra: { auslauf: al.s } } : null;
}

// Einmal je Fläche festlegen, wie sie im Zeitraffer rechnet. n = Fläche der App, e = zugeordneter Server-Eintrag (oder null),
// k = Rechen-Kontext aus zrK. Art: 'unbekannt' | 'tabelle' | 'ohneMessung' | 'mahd' | 'gelb'.
function zrPlan(n, eRoh, k) {
  const e = k?.mitSat && eRoh && typeof eRoh === 'object' ? eRoh : null;   // ohne Server zählt kein Eintrag
  // Server vermutet Raps auf einem Acker (Jahr ohne AMA-Liste): Grundwert, Blütezeit und Farbe aus der Zeile raps
  const vRaps = e?.g === 'acker' && e.v === 'raps';
  const key = vRaps ? 'raps' : String(n?.key ?? '');
  const zeile = NEKTAR.find(g => g[0] === key) ?? null;
  const w = zeile ? nektarWert(zeile) : [0, 0];
  const f = typeof k?.f === 'number' && Number.isFinite(k.f) ? k.f : 1;
  // Grundwert G (kg/ha und Saison) = Mitte × bodenFaktor – bodenFaktor enthält f schon, nie zusätzlich × f
  const G = zeile ? (Number(w[0]) + Number(w[1])) / 2 * bodenFaktor(f, n?.boden ?? 'mittel') : 0;
  const tracht = !!zeile && Number(w[1]) > 0;
  const bm = zrBluetemonate(zeile);
  const mahdGr = ZR_MAHD.includes(key), gelbGr = ZR_GELB.includes(key);
  const mitT = Array.isArray(e?.t) && zrMmtt(e.t[0]) && zrMmtt(e.t[1]);
  // Jahr ohne AMA-Liste: mit Eintrag entscheidet der Server (acker ohne Raps-Vermutung), sonst die Acker-Regel der App.
  // Robinie ist nach zrIstAcker kein Acker → läuft wie im Vorjahr nach Tabelle.
  const unbekannt = !!k?.vorjahr && (e
    ? (e.g === 'acker' && !vRaps) || ZR_FRUCHTFOLGE.includes(n?.key)
    : zrIstAcker(n?.name, n?.code) || ZR_GELB.includes(n?.key) || ZR_FRUCHTFOLGE.includes(n?.key));
  const art = unbekannt ? 'unbekannt' : !k?.mitSat || (!mahdGr && !gelbGr) ? 'tabelle' : !mitT ? 'ohneMessung' : mahdGr ? 'mahd' : 'gelb';
  // Wiesenfaktor nur bei Mahd-Gruppen ohne Messung (auch ohne Flächen-Antwort des Servers, falls es einen gibt – Spec 7.6), Gelb immer 1
  const wv = k?.wf?.[key];
  const wf = (art === 'ohneMessung' || (art === 'tabelle' && !k?.mitSat)) && mahdGr && typeof wv === 'number' && Number.isFinite(wv) ? wv : 1;
  const schnitte = art === 'mahd' && Array.isArray(e.s)
    ? e.s.filter(x => Array.isArray(x) && zrMmtt(x[0]))
      .map(x => ({ i: zrIndex(x[0]), d: x[0], aufwuchs: zrMmtt(x[4]) ? x[4] : null, pm: zrZahl(x[1]) && x[1] > 0 ? x[1] : 0 })).sort((a, b) => a.i - b.i)
    : [];
  // Weiches Auslaufen (Spec 2026-11-26 R1–R3): Mahd-Gruppe mit Tracht, kein Schnitt am oder vor dem Ende der Blütemonate
  const aL = bm ? zrAuslaufLaenge(bm.T) : 0;
  const auslauf = mahdGr && tracht && bm && aL > 0 && art !== 'unbekannt' && !schnitte.some(s => s.i <= bm.bis)
    ? { ab: bm.bis - aL + 1, L: aL } : null;
  const vegI = zrMmtt(k?.veg?.[key]) ? zrIndex(k.veg[key]) : null;
  // Gelb-Fenster: eigenes e.b, sonst Gruppenfenster – nur bei zugeordneter Fläche (art gelb); Ende ausschließlich,
  // Ende fehlt → Ende der Blütemonate; kürzer als 14 Tage → um das Fenster verlängert (links ⌊(14 − L) / 2⌋, rechts der Rest, E10)
  let fenster = null;
  if (art === 'gelb' && bm) {
    const q = Array.isArray(e.b) ? { beginn: e.b[0], ende: e.b[2] } : (k?.gruppen?.[key] ?? null);
    const von = zrMmtt(q?.beginn) ? zrIndex(q.beginn) : null;
    const endeI = zrMmtt(q?.ende) ? zrIndex(q.ende) : null;
    if (von != null && !(endeI != null && endeI < von)) {   // Ende vor Beginn (kaputt) → kein Fenster, nach Tabelle
      let bis = endeI != null ? endeI - 1 : bm.bis;
      if (bis < von) bis = von;                              // Ende = Beginn → Kern 1 Tag
      const L = bis - von + 1, fehlt = Math.max(0, ZR.gelb_min_tage - L), links = Math.floor(fehlt / 2);
      fenster = { kernVon: von, kernBis: bis, von: von - links, bis: bis + fehlt - links, L: L + fehlt };
    }
  }
  // Ausblick nur im laufenden Jahr: jeder Tag nach bis des Servers, ohne bis nach heute (E12)
  const ausblickAb = k?.laufend ? (zrMmtt(k.bis) ? zrIndex(k.bis) : zrMmtt(k.heute) ? zrIndex(k.heute) : null) : null;
  const t = mitT ? [zrIndex(e.t[0]), zrIndex(e.t[1])] : null;
  const u = art === 'mahd' && zrMmtt(e.u) ? zrIndex(e.u) : null;
  // Fenster der Nachblüte je Schnitt (Spec 7.7.2): nur mit Zeile in NACHBLUETE, bei jeder: false nur nach dem ersten Schnitt.
  // grenze = Tag vor dem nächsten Schnitt bzw. vor dem Umbruch, sonst 30.9.; Beginn = später von (Schnitt + ab) und
  // Aufwuchs A, ohne A angenommen ab t[1] + ZR.annahme_nach_t1; Ende = frühestes von (Beginn + max − 1), nb.ende, grenze.
  // Beginn nach Ende → kein Fenster (beginn > ende), mindest bleibt für „kein Aufwuchs nachgewiesen“.
  // auslauf (Spec Nachblüte N2): nur, wenn das Ende von selbst kommt – ende < grenze (Höchstdauer oder nb.ende) oder kein nächster
  // Schnitt und kein Umbruch (grenze = 30.9., dann ist das feste Enddatum maßgeblich). Grenze genau auf ende → hartes Ende.
  const nb = NACHBLUETE[nachbluetArt(n)] ?? null;
  if (nb && tracht && bm && t) {
    const endeNb = zrIndex(nb.ende), endeJahr = zrIndex(ZR.bis);
    schnitte.forEach((s, j) => {
      if (!nb.jeder && j > 0) return;
      const naechster = schnitte[j + 1];
      const grenze = Math.min(naechster ? naechster.i - 1 : endeJahr, u != null ? u - 1 : endeJahr);
      const mindest = s.i + nb.ab, A = s.aufwuchs ? zrIndex(s.aufwuchs) : null;
      const beginn = A != null ? Math.max(mindest, A) : Math.max(mindest, t[1] + ZR.annahme_nach_t1);
      const ende = Math.min(nb.max != null ? beginn + nb.max - 1 : Infinity, endeNb, grenze);
      s.nachbluete = { mindest, beginn, ende, mitA: A != null, auslauf: zrNbAuslauf(beginn, ende, ende < grenze || grenze === endeJahr),
        einlauf: zrNbEinlauf(beginn, ende, A != null, k?.spei ?? null) };
    });
  }
  // Weide-Durchgänge (Teil B, Spec Rückmeldung 4.1/4.4): nur Mahd mit Messung, Server-Weide-Rechnung gelaufen, Klasse weide/mahd
  const klasse = zrWeideKlasse(n);
  const mitWeide = art === 'mahd' && !!k?.weide && klasse != null;
  const durchgaenge = mitWeide && Array.isArray(e.w) ? zrDurchgaenge(e.w, schnitte, k?.spei ?? null) : [];
  const wvListe = mitWeide && Array.isArray(e.wv)
    ? e.wv.filter(x => Array.isArray(x) && zrHochVorTief(x[0], x[1]) && [0, 1, 3].includes(x[2])).map(x => [x[0], x[1], x[2]])
    : [];
  // M: alle wirkenden (offen und bestätigt, ohne verworfene und ohne offene im Dürre-Fall); O: nur die bestätigten
  const varM = durchgaenge.filter(d => d.gezeigt && d.z !== 2 && !(d.z === 0 && d.duerre));
  const varO = durchgaenge.filter(d => d.z === 1 || d.z === 3);
  // „erster Durchgang“ einmal über alle wirkenden – gilt in M und O gleich (Nachblüte nur nach dem ersten Abweiden)
  const erster = varM[0] ?? null;
  // Nachblüte nach dem Abweiden mit der Weide-Zeile (auch bei 716/717): wie beim Schnitt, mit Tiefpunkt T statt Schnitt-Tag
  // und Aufwuchs A; Grenze = Hochpunkt des nächsten Durchgangs der Variante bzw. Tag vor dem nächsten Schnitt oder Umbruch, sonst 30.9.
  // auslauf wie beim Schnitt (Spec Nachblüte N2): nur, wenn das Ende von selbst kommt
  const nbNach = V => {
    if (!erster || !V.includes(erster) || !tracht || !bm || !t) return null;
    const nbW = NACHBLUETE.weide, endeJahr = zrIndex(ZR.bis);
    const naechster = V.find(d => d.H > erster.H), s = schnitte.find(x => x.i > erster.H);
    const grenze = Math.min(naechster ? naechster.H : endeJahr, s ? s.i - 1 : endeJahr, u != null ? u - 1 : endeJahr);
    const mindest = erster.T + nbW.ab;
    const beginn = erster.A != null ? Math.max(mindest, erster.A) : Math.max(mindest, t[1] + ZR.annahme_nach_t1);
    const ende = Math.min(nbW.max != null ? beginn + nbW.max - 1 : Infinity, zrIndex(nbW.ende), grenze);
    return { mindest, beginn, ende, mitA: erster.A != null, auslauf: zrNbAuslauf(beginn, ende, ende < grenze || grenze === endeJahr),
      einlauf: zrNbEinlauf(beginn, ende, erster.A != null, k?.spei ?? null) };
  };
  return {
    n, e, art, key, vRaps, G, tracht, wf, fenster, schnitte, ausblickAb,
    auslauf,                                                           // { ab, L } oder null (Spec 2026-11-26)
    T: bm?.T ?? null, von: bm?.von ?? null, bis: bm?.bis ?? null,
    start: bm ? Math.max(vegI ?? bm.von, bm.von) : null,              // erste Blüte gemessener Wiesen
    t, u,
    weide: nachbluetArt(n) === 'weide',
    nb,                                                                // Zeile der Nachblüte (oder null)
    mitte: zeile ? (Number(w[0]) + Number(w[1])) / 2 : 0,              // Mitte der Richtwert-Spanne (für die Nachblüte)
    f, spei: k?.spei ?? null,                                          // Jahresfaktor und SPEI-Reihe für die Nachblüte
    laufend: !!k?.laufend,
    klasse, durchgaenge, wv: wvListe, varM, varO, erster,              // Weide (Teil B)
    nbM: nbNach(varM), nbO: nbNach(varO),
  };
}

// Weide-Durchgänge eines Eintrags → [{ hoch, tief, H, T, pm, aufwuchs, A, ov, z, schnittNah, duerre, gezeigt, offen }], nach H.
// w = geprüfte Liste [hoch, tief, ±, aufwuchs | null, ov 0|1, z 0–3]; Unbrauchbares wird übergangen.
// schnittNah: [H, T] berührt das Fenster eines Schnitts [s.i − ±, s.i + max(±, gemähte Tage − 1)] (Schnitt-Datum ist die Mitte
// zwischen zwei Bildern). duerre: echter Tageswert des Dürre-Index am Tiefpunkt ≤ ZR.spei_sperre.
// gezeigt: beantwortet immer; offen nur ohne Schnitt-Nähe und (mit Vergleich oder Index über −1 als echter Tageswert).
// Hoch- oder Tiefpunkt kein echter Tag oder außerhalb 1.3.–30.9. → Durchgang übergangen; Aufwuchs kein echter Tag oder nicht
// nach dem Tiefpunkt → kein Aufwuchs (null).
function zrDurchgaenge(w, schnitte, spei) {
  const echterTag = x => { const j = zrIndex(x); return j != null && zrTagVon(j) === x ? j : null; };
  const liste = [];
  for (const x of w) {
    if (!Array.isArray(x) || !zrHochVorTief(x[0], x[1]) || !zrZahl(x[2]) || x[2] < 0 || !(x[3] === null || zrMmtt(x[3]))
      || (x[4] !== 0 && x[4] !== 1)) continue;
    const z = x[5] === undefined ? 0 : x[5];
    if (!Number.isInteger(z) || z < 0 || z > 3) continue;
    const H = echterTag(x[0]), T = echterTag(x[1]);
    if (H == null || T == null || H < 0 || T > ZR.tage - 1 || H >= T) continue;
    const a = x[3] === null ? null : echterTag(x[3]), A = a != null && a > T ? a : null;
    const schnittNah = schnitte.some(s => H <= s.i + Math.max(s.pm, ZR.gemaeht_tage - 1) && T >= s.i - s.pm);
    const sT = zrSpeiAm(spei, x[1]), echt = !!sT && !sT.ausblick;
    const duerre = echt && sT.wert <= ZR.spei_sperre;
    const gezeigt = z !== 0 || (!schnittNah && (x[4] === 0 || (echt && sT.wert > -1)));
    liste.push({ hoch: x[0], tief: x[1], H, T, pm: x[2], aufwuchs: A != null ? x[3] : null, A, ov: x[4], z, schnittNah, duerre, gezeigt,
      offen: gezeigt && z === 0 && !duerre });
  }
  return liste.sort((a, b) => a.H - b.H);
}

// Dürre-Index (SPEI30) eines Tages aus der Reihe { tage: { 'MM-TT': Zahl }, ende } (Spec 7.7.3):
// Wert des Tages, sonst der letzte bis ZR.spei_luecke Tage davor; nach dem Ende der Reihe der letzte Wert mit ausblick: true.
// Keiner → null („ohne Index“: Jahresfaktor, keine Sperre). Ohne gültiges ende ist die Reihe unbrauchbar → null
function zrSpeiAm(reihe, tag) {
  const i = zrIndex(tag);
  if (i == null || !reihe || typeof reihe !== 'object' || !reihe.tage || typeof reihe.tage !== 'object') return null;
  const endeI = zrIndex(reihe.ende);
  if (endeI == null) return null;
  const ausblick = i > endeI;
  const ab = ausblick ? endeI : i;
  for (let j = ab; j >= ab - ZR.spei_luecke; j--) {
    const d = zrTagVon(j), v = reihe.tage[d];
    if (zrZahl(v)) return { wert: v, datum: d, ausblick };
  }
  return null;
}

// SPEI-Reihe nur holen, wenn eine zugeordnete Fläche einen Schnitt und eine Nachblüte-Zeile hat (Spec 7.7.3)
// oder einen Weide-Durchgang (Dürre am Tiefpunkt, Plan A5)
function zrSpeiNoetig(je) {
  if (!je || typeof je.entries !== 'function') return false;   // kein instanceof: die Map kann aus einem anderen Kontext stammen
  for (const [n, e] of je.entries()) {
    if (Array.isArray(e?.s) && e.s.length > 0 && NACHBLUETE[nachbluetArt(n)]) return true;
    if (Array.isArray(e?.w) && e.w.length > 0) return true;
  }
  return false;
}

// Zustand einer Fläche an einem Tag (MM-TT) → { z, kg (kg/ha und Tag, ohne Entfernung), gemessen, ausblick, annahme?, spei?, grund?, auslauf?, einlauf? }
// annahme: true = Nachblüte ohne gemessenen Aufwuchs (angenommen); spei = Dürre-Wert des Tages aus zrSpeiAm (nur an Nachblüte-Tagen)
// auslauf: Helligkeits-Stufe 1–3 an Auslauf-Tagen (Wert schon gekürzt) – erste Blüte und Ende der Nachblüte (Spec Nachblüte N4, N5);
// einlauf: ebenso Stufe 1–3 an den ersten Tagen einer bestätigten Nachblüte (Spec 2026-11-30 N4, N5), nie zusammen mit auslauf oder annahme;
// z 'vorbei' = Blüte vorbei, noch kein Schnitt (Spec 2026-11-26)
// Bei vermutetem Raps zusätzlich key: 'raps' (Farbe in zrStil aus der Zeile raps)
function zrTag(p, tag) {
  const i = zrIndex(tag);
  const ausblick = i != null && p.ausblickAb != null && i > p.ausblickAb;
  const inT = i != null && p.t != null && i >= p.t[0] && i <= p.t[1];
  const aus = (z, kg, gemessen, extra) => Object.assign({ z, kg, gemessen: !!gemessen && !ausblick, ausblick }, p.vRaps ? { key: 'raps' } : null, extra);
  if (i == null) return aus('nicht', 0, false);
  const inBm = p.T != null && i >= p.von && i <= p.bis;
  // 1. unbekannt
  if (p.art === 'unbekannt') return aus('unbekannt', 0, false);
  // 2. nur Tabelle bzw. ohne Messung: Blütemonate laut Tabelle, nie gemessen
  // Mahd-Gruppe: in den letzten Tagen weiches Auslaufen, danach grau wie bisher (Spec 2026-11-26 R4, R7)
  if (p.art === 'tabelle' || p.art === 'ohneMessung') {
    const al = zrAuslauf(p, i);
    return p.tracht && inBm
      ? aus('blueht', p.G * p.wf / p.T * (al ? al.a : 1), false, Object.assign({ grund: p.art }, al ? { auslauf: al.s } : null))
      : aus('nicht', 0, false);
  }
  // 3. Mahd – ohne wirkenden Weide-Durchgang genau wie Stufe 1
  if (p.art === 'mahd') {
    const varM = Array.isArray(p.varM) ? p.varM : [];
    if (!varM.length) return zrTagMahd(p, [], i, tag);
    // Halb-Regel (Spec Rückmeldung 4.4): Tageswert = ½ · M (alle wirkenden) + ½ · O (nur bestätigte); Zustand, Rand, Zusätze aus M
    const M = zrTagMahd(p, varM, i, tag), O = zrTagMahd(p, Array.isArray(p.varO) ? p.varO : [], i, tag);
    const kg = (M.kg + O.kg) / 2;
    const dM = zrDurchgangAm(p, varM, i);
    // Wirkbereich eines offenen Durchgangs: Tag nach H bis einschließlich H des nächsten Durchgangs aus M (E21),
    // bzw. Tag vor dem nächsten Schnitt oder Umbruch, sonst 30.9.
    const o = varM.find(d => d.offen && i > d.H && i <= zrWirkBis(p, d));
    // wz 'bestaetigt' nie an Umbruch-Tagen (kein Weide-Rand auf umgebrochenem Acker; Prüfung A2, K2)
    const zusatz = { kg, wz: o ? 'offen' : M.z !== 'umbruch' && dM && (dM.z === 1 || dM.z === 3) ? 'bestaetigt' : '', phase: o ? (i <= o.T ? 'vor' : 'ab') : '',
      mNb: M.z === 'nachbluete' };
    if (o) Object.assign(zusatz, { z: kg > 0 ? 'weide_halb' : 'weide_offen', gemessen: false });
    const erg = Object.assign({}, M, zusatz);
    if (!o && M.z === 'nachbluete' && !M.auslauf && O.z === 'nachbluete') {
      // Weiches Ende der Nachblüte (Korrekturrunde W1): kürzt ein offener Durchgang die Nachblüte nur in M (hart), während sie in O
      // ausläuft, übernimmt der Tag vor dem Wirkbereich die Stufe aus O – damit Füllung und „…, Nachblüte läuft aus“ zum sinkenden Wert passen
      if (O.auslauf) { erg.auslauf = O.auslauf; delete erg.einlauf; }
      // Weicher Beginn (Spec 2026-11-30 N9; Plan, Frage 2): verschieden lange Einläufe in M und O → immer die hellere Stufe
      else if (M.einlauf || O.einlauf) erg.einlauf = Math.max(M.einlauf ?? 0, O.einlauf ?? 0);
    }
    return erg;
  }
  // 4. Gelb
  const f = p.fenster;
  if (f) return p.tracht && i >= f.von && i <= f.bis ? aus('blueht', p.G / f.L, inT && i >= f.kernVon && i <= f.kernBis) : aus('nicht', 0, inT);
  if (p.key === 'raps' && p.laufend && inBm && p.t && i <= p.t[1]) return aus('nochNicht', 0, inT);
  return p.tracht && inBm ? aus('blueht', p.G / p.T, false, { grund: 'keineBluete' }) : aus('nicht', 0, false);
}

// Letzter Durchgang aus V, der am Tag i den Zustand bestimmt (gilt ab H + 1); ein Schnitt danach (oder am selben Tag) gewinnt → null
function zrDurchgangAm(p, V, i) {
  let letzter = null, dz = null;
  for (const s of p.schnitte) if (s.i <= i) letzter = s;
  for (const d of V) if (d.H + 1 <= i) dz = d;
  return dz && !(letzter && letzter.i >= dz.H + 1) ? dz : null;
}
// Letzter Tag des Wirkbereichs eines Durchgangs d: H des nächsten Durchgangs aus M (einschließlich), Tag vor dem nächsten
// Schnitt bzw. vor dem Umbruch, sonst 30.9. – das früheste davon
function zrWirkBis(p, d) {
  const endeJahr = zrIndex(ZR.bis);
  const naechster = (p.varM ?? []).find(x => x.H > d.H), s = p.schnitte.find(x => x.i > d.H);
  return Math.min(naechster ? naechster.H : endeJahr, s ? s.i - 1 : endeJahr, p.u != null ? p.u - 1 : endeJahr);
}

// Tag einer Mahd-Fläche für eine Variante V (Liste wirkender Durchgänge; [] = genau Stufe 1). Das letzte Ereignis bis i bestimmt
// den Zustand: Schnitt s ab s.i, Durchgang d ab d.H + 1. Durchgang bis T „abweiden“ (linear von kg(H) auf 0), danach
// „abgeweidet“ – nach dem ersten Durchgang (p.erster) im Fenster nbM (M) bzw. nbO (O) Nachblüte mit der Weide-Zeile.
// gemessen bei Durchgangs-Zuständen nur, wenn der Durchgang bestätigt ist (z 1/3), der Tag in t liegt (Nachblüte: mit Aufwuchs).
function zrTagMahd(p, V, i, tag) {
  const ausblick = i != null && p.ausblickAb != null && i > p.ausblickAb;
  const inT = i != null && p.t != null && i >= p.t[0] && i <= p.t[1];
  const aus = (z, kg, gemessen, extra) => Object.assign({ z, kg, gemessen: !!gemessen && !ausblick, ausblick }, p.vRaps ? { key: 'raps' } : null, extra);
  if (i == null) return aus('nicht', 0, false);
  const inBm = p.T != null && i >= p.von && i <= p.bis;
  if (p.u != null && i >= p.u) return aus('umbruch', 0, inT);
  const dz = V.length ? zrDurchgangAm(p, V, i) : null;
  if (dz) {
    const best = dz.z === 1 || dz.z === 3;
    if (i <= dz.T) {
      const kgH = zrTagMahd(p, V, dz.H, zrTagVon(dz.H)).kg;   // Wert derselben Variante am Hochpunkt (dort wirkt dz noch nicht)
      return aus('abweiden', kgH * (dz.T - i) / (dz.T - dz.H), best && inT);
    }
    const nfW = dz === p.erster ? (V === p.varO ? p.nbO : V === p.varM ? p.nbM : null) : null;
    if (nfW && i >= nfW.beginn && i <= nfW.ende) {
      const spei = zrSpeiAm(p.spei, tag);
      const extra = Object.assign({ nachWeide: true }, nfW.mitA ? null : { annahme: true }, spei ? { spei } : null);
      const rand = best && nfW.mitA && inT;
      // Dürre sperrt nur mit echtem Tageswert; Trockenheit sonst nur über bodenFaktor (nie zusätzlich × f)
      if (zrGesperrt(spei)) return aus('trocken', 0, rand, extra);
      const fTag = spei ? speiFaktor(spei.wert) : p.f;
      // weicher Beginn und weiches Ende (Spec 2026-11-30 N4, Spec Nachblüte N4); Dürre-Sperre geht vor (oben)
      const x = zrNbStufe(nfW.einlauf, zrAuslauf({ auslauf: nfW.auslauf, bis: nfW.ende }, i), i);
      return aus('nachbluete', NACHBLUETE.weide.menge * p.mitte * bodenFaktor(fTag, p.n?.boden ?? 'mittel') / p.T * (x ? x.a : 1), rand,
        Object.assign(extra, x?.extra));
    }
    return aus('abgeweidet', 0, best && inT);
  }
  let letzter = null;
  for (const s of p.schnitte) if (s.i <= i) letzter = s;
  if (!letzter) {
    // Spec 2026-11-26 R4, R6: in den letzten Tagen der Blütemonate weiches Auslaufen (Faktor al.a, Stufe al.s);
    // nach bis ohne Schnitt bis zu diesem Tag „vorbei“ (Wert 0) statt „nicht“ – vor dem Blühbeginn bleibt „nicht“.
    // „vorbei“ nur, wenn die Fläche geblüht haben kann (Prüfung K3): gemessene Wiese mit Blühbeginn start ≤ bis
    const al = zrAuslauf(p, i), kgB = p.G / p.T * (al ? al.a : 1), extra = al ? { auslauf: al.s } : null;
    const nachBis = p.tracht && p.T != null && i > p.bis;
    // Weide ohne einen Schnitt im Jahr: erste Blüte wie Tabelle (ganze Blütemonate), nie gemessen
    if (p.weide && !p.schnitte.length) return p.tracht && inBm ? aus('blueht', kgB, false, extra) : nachBis ? aus('vorbei', 0, false) : aus('nicht', 0, false);
    if (p.tracht && p.T != null && i >= p.start && i <= p.bis) return aus('blueht', kgB, inT, extra);
    return nachBis && p.start <= p.bis ? aus('vorbei', 0, inT) : aus('nicht', 0, inT);
  }
  if (i <= letzter.i + ZR.gemaeht_tage - 1) return aus('gemaeht', 0, inT);
  // Nachblüte im Fenster des letzten Schnitts (Spec 7.7.2–7.7.4). Rand durchgezogen nur mit gemessenem Aufwuchs bis t[1].
  // Ein späterer Durchgang der Variante beendet sie höchstens an seinem Hochpunkt (nimmt sie nie weg, verschiebt sie nicht).
  // Weiches Ende (Spec Nachblüte N2): nur, wenn kein Durchgang sie kürzt – Hochpunkt am oder vor dem Ende → hart (wie die Grenze
  // beim Bau des Fensters: Grenze genau auf dem Ende gilt als hart)
  const nf = letzter.nachbluete;
  const dNach = V.find(d => d.H >= letzter.i), nfEnde = nf ? (dNach ? Math.min(nf.ende, dNach.H) : nf.ende) : null;
  const nfAuslauf = nf && !(dNach && dNach.H <= nf.ende) ? nf.auslauf : null;
  if (nf && i >= nf.beginn && i <= nfEnde) {
    const spei = zrSpeiAm(p.spei, tag);
    const extra = Object.assign({}, nf.mitA ? null : { annahme: true }, spei ? { spei } : null);
    const rand = nf.mitA && inT;
    // Dürre sperrt nur mit echtem Tageswert; im Ausblick der Reihe nur gemindert
    if (zrGesperrt(spei)) return aus('trocken', 0, rand, extra);
    // f = speiFaktor des Tages statt Jahresfaktor – bodenFaktor enthält f schon, nie zusätzlich × f
    const fTag = spei ? speiFaktor(spei.wert) : p.f;
    // weicher Beginn und weiches Ende (Spec 2026-11-30 N4, Spec Nachblüte N4); Dürre-Sperre geht vor (oben).
    // Kürzt ein Durchgang das Fenster, fällt nur das Auslaufen weg – das Einlaufen gilt trotzdem
    const x = zrNbStufe(nf.einlauf, zrAuslauf({ auslauf: nfAuslauf, bis: nf.ende }, i), i);
    return aus('nachbluete', p.nb.menge * p.mitte * bodenFaktor(fTag, p.n?.boden ?? 'mittel') / p.T * (x ? x.a : 1), rand,
      Object.assign(extra, x?.extra));
  }
  // gemessener Zeitraum, Mindestzeit um, aber kein Aufwuchs gemeldet → „kein Aufwuchs nachgewiesen“ (grau, gemessen)
  if (nf && !nf.mitA && i >= nf.mindest && p.t && i <= p.t[1]) return aus('nichts', 0, inT, { grund: 'keinAufwuchs' });
  return aus(p.tracht ? 'nichts' : 'nicht', 0, inT);
}

// Abschnitte 1.3.–30.9.: gleiche Tage (z, kg, gemessen) zusammengefasst → [{ von, bis, z, kg, gemessen }]
function zrAbschnitte(p) {
  const liste = [];
  for (let i = 0; i < ZR.tage; i++) {
    const d = zrTagVon(i), t = zrTag(p, d), letzt = liste[liste.length - 1];
    if (letzt && letzt.z === t.z && letzt.kg === t.kg && letzt.gemessen === t.gemessen) letzt.bis = d;
    else liste.push({ von: d, bis: d, z: t.z, kg: t.kg, gemessen: t.gemessen });
  }
  return liste;
}

// Leaflet-Stil eines Tages. art 'menge': Farbe nach kg/ha und Tag (Stufen ZR.stufen); 'was': Kulturfarbe, wenn sie blüht.
// Gemäht immer braun mit dickem gepunktetem Rand, unbekannt hellgrau mit eigenem Muster; sonst Rand gemessen durchgezogen, angenommen gestrichelt
// Weide-Durchgang: Tageswert 0 bei abweiden/abgeweidet/weide_offen → graubraun; halbe Tage (weide_halb, abweiden mit kg > 0)
// zählen bei „Was blüht“ als blühend (Kulturfarbe). Der Rand kommt wie immer aus gemessen (offen nie gemessen → gestrichelt).
// Spec 2026-11-26: Auslauf-Tage mit dünnerer Füllung je Stufe (0,75 / 0,6 / 0,45); 'vorbei' in beiden Arten Olivgrün, Rand immer gestrichelt.
// „Was blüht“: zählt der Tag als blühend (Kulturfarbe und Eintrag in der Blüh-Liste der Legende)? blueht, nachbluete und die
// Weide-Tage weide_halb/abweiden mit Wert > 0 (Spec Rückmeldung 4.4, Zeile „Was blüht“). zrStil und zrLegendeHtml nutzen beide diese
// Regel, damit Füllfarbe und Legende nie verschieden sagen.
function zrBlueht(st) {
  const z = st?.z, kg = Number(st?.kg) || 0;
  return z === 'blueht' || z === 'nachbluete' || (kg > 0 && (z === 'weide_halb' || z === 'abweiden'));
}
function zrStil(st, n, art) {
  const z = st?.z, kg = Number(st?.kg) || 0, F = ZR_FARBEN;
  const weg = kg <= 0 && (z === 'abweiden' || z === 'abgeweidet' || z === 'weide_offen');
  const bluehtWas = zrBlueht(st);
  const fillColor = art === 'was'
    ? (bluehtWas ? feldFarbe(st?.key ?? n?.key) : weg ? F.graubraun : F.grau)
    : (weg ? F.graubraun : kg <= 0 ? F.grau : kg < ZR.stufen[0] ? F.hellgelb : kg < ZR.stufen[1] ? F.orange : F.kraeftig);
  // Auslauf- und Einlauf-Tage in Stufen heller (Spec 2026-11-26 R5, Spec 2026-11-30 N5): Stufe 1 = ZR.fuellung, 2 und 3 aus ZR.auslauf_fuellung
  const hell = st?.auslauf ?? st?.einlauf;
  const fillOpacity = hell === 2 ? ZR.auslauf_fuellung[0] : hell === 3 ? ZR.auslauf_fuellung[1] : ZR.fuellung;
  const stil = { weight: ZR.rand, color: '#333', opacity: 1, fillColor, fillOpacity, dashArray: st?.gemessen ? null : '6 4', lineCap: 'round' };
  if (z === 'gemaeht') Object.assign(stil, { fillColor: F.braun, dashArray: '1 6', weight: 4, lineCap: 'round' });
  else if (z === 'vorbei') Object.assign(stil, { fillColor: F.vorbei, dashArray: '6 4' });   // Rand immer gestrichelt (Entscheidung 11)
  else if (z === 'unbekannt') Object.assign(stil, { fillColor: F.hellgrau, dashArray: '10 3 2 3' });
  return stil;
}

// ---------- Texte der Infobox (Spec 6.6; Plan E13, E14, E21) ----------
// Reiner Text für textContent – nie HTML, nie esc(). Daten nur aus geprüften MM-TT-Texten, Zahlen nur über Number().
// Texte des Servers (Gruppe, Vermutung, Quelle) werden nur über feste Tabellen in eigene Wörter übersetzt, nie übernommen.
const ZR_MONAT_KURZ = ['Jän.', 'Feb.', 'März', 'Apr.', 'Mai', 'Juni', 'Juli', 'Aug.', 'Sept.', 'Okt.', 'Nov.', 'Dez.'];
const ZR_MONAT_LANG = ['Jänner', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const ZR_QUELLE_TEXT = { 'S2': '', 'S2+S1': 'Bild und Radar', 'S1': 'nur Radar' };
const ZR_VERMUTUNG_TEXT = { sommerkultur: 'Sommerkultur', wintergetreide: 'Wintergetreide' };
const ZR_GELB_NAME = { raps: 'Raps', sonnenblume: 'Sonnenblumen', phacelia: 'Phacelia' };
// Wert aus einer festen Tabelle, nur eigene Schlüssel (nie 'constructor' o. Ä.) → sonst null
const zrAusTabelle = (tab, key) => (typeof key === 'string' && Object.prototype.hasOwnProperty.call(tab, key) ? tab[key] : null);

// '05-21' → '21. Mai' (kurz, E21); ungültig → '–'
function zrDatum(mmtt) {
  return zrMmtt(mmtt) ? `${Number(mmtt.slice(3, 5))}. ${ZR_MONAT_KURZ[Number(mmtt.slice(0, 2)) - 1]}` : '–';
}
// '08-12', 2026 → '12. August 2026' (lang, für die Leiste); ungültig → '–'
function zrDatumLang(mmtt, jahr) {
  if (!zrMmtt(mmtt)) return '–';
  const j = Number(jahr);
  return `${Number(mmtt.slice(3, 5))}. ${ZR_MONAT_LANG[Number(mmtt.slice(0, 2)) - 1]}${Number.isInteger(j) ? ' ' + j : ''}`;
}
// kg Honig je Tag: unter 0,1 → „unter 0,1 kg“, sonst „etwa …“ mit höchstens einer Nachkommastelle
function zrKgText(kg) {
  const x = Number(kg);
  return Number.isFinite(x) && x >= 0.1 ? `etwa ${zahl(x, 1)} kg` : 'unter 0,1 kg';
}
// „± 3 Tage“ (Zahl über Number, gerundet); keine Zahl oder ≤ 0 → null (dann keine Klammer, nie „± 0 Tage“)
function zrPlusMinus(x) {
  const v = Math.round(Number(x));
  return Number.isFinite(v) && v > 0 ? `± ${v} Tag${v === 1 ? '' : 'e'}` : null;
}
// Blütemonate einer NEKTAR-Zeile mit MONAT aus ertrag.js: „Mai–Jun“ bzw. „Jul“
function zrMonate(zeile) {
  const m = zeile?.[5];
  if (!Array.isArray(m)) return '';
  return m[0] === m[1] ? MONAT[m[0]] : `${MONAT[m[0]]}–${MONAT[m[1]]}`;
}
// „Schnitte 2026: um 21. Mai (± 3 Tage) – wieder grün ab 25. Juni; um 9. Juli (± 5 Tage, Bild und Radar)“ (E13: immer „; “)
function zrSchnittZeile(p, jahr) {
  const liste = (Array.isArray(p.e?.s) ? p.e.s : []).filter(x => Array.isArray(x) && zrMmtt(x[0]))
    .map(x => ({ i: zrIndex(x[0]), x })).sort((a, b) => a.i - b.i);   // gleiche Reihenfolge wie p.schnitte in zrPlan
  if (!liste.length) return 'noch kein Schnitt erkannt';
  const teile = liste.map(({ x, i }, j) => {
    const q = zrAusTabelle(ZR_QUELLE_TEXT, x[2]);
    const quelle = x[2] === 'S1' && x[3] === 1 ? `${q}, unsicher – noch ohne Blattgrün-Kontrolle` : q;
    const zusatz = [zrPlusMinus(x[1]), quelle].filter(Boolean).join(', ');
    let t = `um ${zrDatum(x[0])}${zusatz ? ` (${zusatz})` : ''}`;
    const nf = p.schnitte?.[j]?.nachbluete;
    if (zrMmtt(x[4])) t += ` – wieder grün ab ${zrDatum(x[4])}`;
    else if (nf && !nf.mitA && p.t) {
      // ohne Aufwuchs, mit Nachblüte-Zeile: gesucht wird nur bis zum letzten Satelliten-Tag, zum Tag vor dem nächsten Schnitt
      // bzw. vor dem Umbruch – Zusatz nur, wenn diese Grenze nach der Mindestzeit liegt
      const naechster = liste[j + 1]?.i;
      const bis = Math.min(p.t[1], naechster != null ? naechster - 1 : Infinity, p.u != null && p.u > i ? p.u - 1 : Infinity);
      if (bis >= nf.mindest) t += ` – bis ${zrDatum(zrTagVon(bis))} kein neuer Aufwuchs gesehen`;
    }
    return t;
  });
  return `${teile.length === 1 ? 'Schnitt' : 'Schnitte'}${jahr}: ${teile.join('; ')}`;
}
// Text des Zustands an einem Tag (ohne „Am …: “); kg × ha × Entfernung
function zrTagText(n, p, tag) {
  const st = zrTag(p, tag), i = zrIndex(tag);
  const kg = () => zrKgText(Number(st.kg) * (Number(n?.ha) || 0) * entfFaktor(n?.km));
  const stufe = w => speiStufe(Number(w.wert));
  switch (st.z) {
    case 'nicht': return p.tracht ? 'blüht nicht' : 'kein Nektar';
    case 'gemaeht': return 'frisch gemäht';
    case 'umbruch': return 'umgebrochen – zählt nicht mehr';
    case 'nochNicht': return 'blüht noch nicht (Satellit)';
    case 'unbekannt': return 'unbekannt';
    // Weide-Durchgang (Spec Rückmeldung 4.4, Tabelle „Tag-Zeile“): Weide mit eigenen Wörtern, Mähwiese/-weide neutral (E26)
    case 'weide_halb': {
      const w = p.klasse !== 'mahd';
      if (st.phase === 'vor') return `${w ? 'wird vermutlich abgeweidet' : 'Grün nimmt ab'} (Versuch) – ${kg()} Honig je Tag, halb gezählt`;
      if (st.mNb) return `${w ? 'Nachblüte nach dem Abweiden' : 'Nachblüte danach'} (Versuch) – ${kg()} Honig je Tag, halb gezählt`
        + (st.auslauf ? ', Nachblüte läuft aus' : st.einlauf ? ', Nachblüte beginnt' : '');   // Spec Nachblüte N6, N7; Spec 2026-11-30 N6
      return `${w ? 'vermutlich abgeweidet' : 'Grün weg'} (Versuch) – halb gezählt: ${kg()} Honig je Tag`;
    }
    case 'weide_offen': {
      const w = p.klasse !== 'mahd';
      if (st.phase === 'vor') return `${w ? 'wird vermutlich abgeweidet' : 'Grün nimmt ab'} (Versuch) – bringt nichts`;
      return `bringt nichts – ${w ? 'vermutlich abgeweidet' : 'Grün weg'} (Versuch)`;
    }
    case 'abweiden': return `${p.klasse !== 'mahd' ? 'wird abgeweidet' : 'Grün nimmt ab'} – ${kg()} Honig je Tag, abnehmend (von dir bestätigt)`;
    case 'abgeweidet': {
      // nach dem Ende der Weide-Nachblüte (nur nach dem ersten Durchgang, Fenster nbM) → „Nachblüte vorbei“
      const d = Array.isArray(p.varM) ? zrDurchgangAm(p, p.varM, i) : null, nf = p.nbM;
      if (d && d === p.erster && nf && nf.beginn <= nf.ende && i > nf.ende) return 'bringt nichts – Nachblüte vorbei';
      return `bringt nichts – ${p.klasse !== 'mahd' ? 'abgeweidet' : 'Grün weg'} (von dir bestätigt)`;
    }
    case 'blueht': {
      const text = st.grund ? `blüht laut Tabelle – ${kg()} Honig je Tag`
        : p.art === 'mahd' && p.weide && !p.schnitte.length ? `blüht vermutlich – ${kg()} Honig je Tag (nach Tabelle, nicht gemessen)`
        : st.gemessen ? `blüht – ${kg()} Honig je Tag (Richtwert)` : `blüht vermutlich – ${kg()} Honig je Tag (nicht gemessen)`;
      return text + (st.auslauf ? ', Blüte läuft aus' : '');   // Spec 2026-11-26 R10
    }
    // Blüte vorbei, noch kein Schnitt (Spec 2026-11-26 R10). Weide ohne Schnitt im Jahr: eine Standweide wird nie gemäht →
    // „kein Schnitt erkannt“ in allen drei Fällen; eine Weide mit (späterem) Schnitt bekommt den allgemeinen Satz (Prüfung W1)
    case 'vorbei': {
      const wo = p.weide && !p.schnitte.length;
      if (st.ausblick) return wo ? 'Blüte vorbei – kein Schnitt erkannt (Ausblick)' : 'Blüte vorbei – Schnitt noch nicht gesehen (Ausblick)';
      if (p.t && i > p.t[1]) return `Blüte vorbei – bis ${zrDatum(zrTagVon(p.t[1]))} ${wo ? 'kein Schnitt erkannt' : 'nicht gemäht'} (danach kein Satellit)`;
      return wo ? 'Blüte vorbei – kein Schnitt erkannt' : 'Blüte vorbei – noch nicht gemäht';
    }
    case 'nachbluete': {
      const w = st.spei ?? null;
      // Dürre-Wert aus dem Ausblick der Reihe: unter 0 mindert er, ab 0 wird nur mit ihm gerechnet
      const minder = w?.ausblick ? `, ${Number(w.wert) < 0 ? 'gemindert nach' : 'gerechnet mit'} dem letzten Dürre-Stand (${stufe(w)}, ${zrDatum(w.datum)})` : '';
      const index = w ? (w.ausblick ? null : `Dürre-Index 30 Tage: ${stufe(w)}`) : 'ohne Dürre-Index';
      // Nachblüte nach einem Weide-Durchgang: nur das erste Wort ändert sich; Menge aus der Zeile NACHBLUETE.weide
      const wort = st.nachWeide ? (p.klasse !== 'mahd' ? 'Nachblüte nach dem Abweiden' : 'Nachblüte danach') : 'Nachblüte';
      const ausl = st.auslauf ? ', Nachblüte läuft aus' : st.einlauf ? ', Nachblüte beginnt' : '';   // Spec Nachblüte N6; Spec 2026-11-30 N6
      if (st.annahme) return `${wort} angenommen (nach Wochen, nicht gemessen) – ${kg()} Honig je Tag${minder || ` (${index})`}${ausl}`;
      const m = Number(st.nachWeide ? NACHBLUETE.weide.menge : p.nb?.menge);
      const menge = m === 1 ? null : m === 0.5 ? 'halbe Menge' : Number.isFinite(m) ? `${zahl(m * 100, 0)} % der Menge` : null;
      const nachT = p.t && i > p.t[1] ? 'nach dem letzten Satelliten-Tag' : null;   // Aufwuchs gemessen, der Tag selbst nicht mehr
      const klammer = [menge, index, nachT].filter(Boolean).join('; ');
      return `${wort} – ${kg()} Honig je Tag${klammer ? ` (${klammer})` : ''}${minder}${ausl}`;
    }
    case 'trocken': {
      const w = st.spei, duerre = w ? `Dürre-Index 30 Tage ${stufe(w)}, ${vzZahl(Number(w.wert))}` : null;
      // angenommene Nachblüte: der Aufwuchs ist nicht gemessen – also nie „wieder grün“
      if (st.annahme) return `bringt nichts – zu trocken zum Blühen (${[duerre, 'Aufwuchs angenommen, nicht gemessen'].filter(Boolean).join('; ')})`;
      return `bringt nichts – wieder grün, aber zu trocken zum Blühen${duerre ? ` (${duerre})` : ''}`;
    }
    case 'nichts': {
      if (st.grund === 'keinAufwuchs') {
        const w = zrSpeiAm(p.spei, tag);
        return w && !w.ausblick && w.wert <= ZR.spei_sperre ? `bringt nichts – Dürre-Index 30 Tage ${stufe(w)} (${vzZahl(Number(w.wert))})` : 'bringt nichts – noch kein neuer Aufwuchs';
      }
      let letzter = null;
      for (const s of p.schnitte ?? []) if (s.i <= i) letzter = s;
      const nf = letzter?.nachbluete, kommt = nf && nf.beginn <= nf.ende;
      if (kommt && i < nf.mindest) return `bringt nichts – nach dem Schnitt (Nachblüte frühestens ab ${zrDatum(zrTagVon(nf.mindest))})`;
      if (kommt && i < nf.beginn) return 'bringt nichts – noch kein neuer Aufwuchs';
      if (kommt && i > nf.ende) return 'bringt nichts – Nachblüte vorbei';
      return 'bringt nichts – nach dem Schnitt';
    }
    default: return 'unbekannt';
  }
}
// Hat die Fläche einen Weide-Treffer? Im Zeitraffer (mit Tag): ein gezeigter Durchgang. Im Potenzial (ohne Tag) gibt es keinen
// Dürre-Index (Spec Rückmeldung 4.2) – dort zählt jeder Durchgang, der beantwortet ist oder nicht am Schnitt liegt; sonst würde
// ein Durchgang „ohne Vergleich“ (ov 1) nie zählen, obwohl ihn der Zeitraffer zeigt (Prüfung A4, W2).
function zrWeideTreffer(p, tag) {
  const ds = Array.isArray(p?.durchgaenge) ? p.durchgaenge : [];
  return zrMmtt(tag) ? ds.some(d => d.gezeigt) : ds.some(d => d.gezeigt || !d.schnittNah);
}
// Zeilen der Infobox unter Zeile 1 (rein, ohne DOM) → string[]. tag = gezeigter Tag (MM-TT) im Zeitraffer, sonst null (keine Tag-Zeile).
// Die Tag-Zeile steht immer an zweiter Stelle (nach der ersten Satelliten-Zeile). Maßgeblich ist der Eintrag im Plan (p.e,
// ohne Server null) – e steht nur für die gemeinsame Schnittstelle da.
function zrInfoZeilen(n, e, p, k, tag) {
  if (!p || typeof p !== 'object') return [];
  const zeilen = [], zeile = NEKTAR.find(g => g[0] === p.key) ?? null, monate = zrMonate(zeile);
  const j = Number(k?.jahr), jahr = Number.isInteger(j) ? ' ' + j : '';
  if (p.art === 'unbekannt') {
    const v = zrAusTabelle(ZR_VERMUTUNG_TEXT, p.e?.v);
    zeilen.push(`Heuer unbekannt – die AMA-Liste${jahr} fehlt noch${v ? ` (Satellit: ${v})` : ''}`);
  } else if (p.art === 'tabelle') {
    if (zeile && p.tracht) zeilen.push(`Blütezeit nach Tabelle: ${monate}${k?.mitSat ? ' (diese Kultur erkennt der Satellit nicht)' : ''}`);
  } else if (p.art === 'ohneMessung') {
    zeilen.push('Satellit: keine Messung für diese Fläche (Wolken, sehr klein, oder AMA-Nummer passt nicht)');
  } else if (p.art === 'mahd') {
    // Weide ohne erkannten Schnitt (Stufe 1): nur der Weide-Satz. Lief die Weide-Rechnung des Servers (k.weide) und gibt es
    // keinen Treffer: „kein Abweide-Muster“; mit Treffer kein Satz (das sagen die Bausteine bzw. die Hinweis-Zeile unten).
    const weideOhne = p.weide && !p.schnitte.length;
    const gezeigte = zrWeideTreffer(p, tag);
    if (!weideOhne) zeilen.push(zrSchnittZeile(p, jahr));
    else if (!gezeigte) zeilen.push(k?.weide && p.klasse === 'weide'
      ? 'Weide – kein Abweide-Muster erkannt (Standweide, nicht beweidet oder zu wenige Bilder)'
      : 'Weide – ob sie abgeweidet ist, erkennt der Satellit noch nicht.');
    if (p.u != null) zeilen.push(`Umbruch um ${zrDatum(p.e.u)} – zählt danach nicht mehr`);
    if (!weideOhne) {
      const sah = `Satellit sah die Fläche ${zrDatum(p.e.t[0])} – ${zrDatum(p.e.t[1])}`;
      zeilen.push(zeile && p.tracht ? `Blütezeit nach Tabelle ${monate} · ${sah}` : sah);
    }
  } else if (p.art === 'gelb') {
    if (p.vRaps) zeilen.push('heuer vermutet der Satellit Raps (noch unbestätigt)');
    const eigen = Array.isArray(p.e?.b), f = p.fenster;
    const q = eigen ? { hoehepunkt: p.e.b[1], ende: p.e.b[2], plusminus: p.e.b[3] } : (k?.gruppen?.[p.key] ?? null);
    const name = zrAusTabelle(ZR_GELB_NAME, p.key);
    if (f && q && (eigen || name)) {
      // Ende ausschließlich (wie im Rechenkern): gezeigt wird der letzte Blühtag; ohne Ende „ab …“
      const zeit = zrMmtt(q.ende) ? `${zrDatum(zrTagVon(f.kernVon))} – ${zrDatum(zrTagVon(f.kernBis))}` : `ab ${zrDatum(zrTagVon(f.kernVon))}`;
      const pm = zrPlusMinus(q.plusminus);
      const hoch = zrMmtt(q.hoehepunkt) ? `, Höhepunkt um ${zrDatum(q.hoehepunkt)}${pm ? ` (${pm})` : ''}` : '';
      zeilen.push(`${eigen ? `Blüte${jahr} (Satellit)` : `Blüte aller ${name}flächen zusammen (Satellit)`}: ${zeit}${hoch}`);
    } else zeilen.push(`Satellit hat keine Blüte erkannt – Blütezeit nach Tabelle: ${monate}`);
  }
  // Potenzial (ohne Tag): bei gezeigtem Durchgang nur eine Hinweis-Zeile – geantwortet wird nur im Zeitraffer (Spec Rückmeldung 4.2)
  if (!zrMmtt(tag) && zrWeideTreffer(p, tag)) zeilen.push('Weide-Erkennung: Treffer im Zeitraffer ansehen (dort mit Antwort).');
  if (zrMmtt(tag)) zeilen.splice(Math.min(1, zeilen.length), 0, `Am ${zrDatum(tag)}: ${zrTagText(n, p, tag)}`);
  return zeilen;
}

// ---------- Weide-Rückmeldung: Bausteine der Infobox (Spec Rückmeldung 4.3; Plan A4, E27, E28, E31) ----------
// Monats-Angabe statt Datum: gleicher Monat „im Mai“, zwei Monate „im Mai und Juni“, drei und mehr „von April bis Juni“
function zrWeideMonate(hoch, tief) {
  if (!zrMmtt(hoch) || !zrMmtt(tief)) return '';
  const a = Number(hoch.slice(0, 2)), b = Number(tief.slice(0, 2)), L = ZR_MONAT_LANG;
  if (b <= a) return `im ${L[a - 1]}`;
  if (b === a + 1) return `im ${L[a - 1]} und ${L[b - 1]}`;
  return `von ${L[a - 1]} bis ${L[b - 1]}`;
}
// zwei Zeiträume (MM-TT, beide Tage eingeschlossen) haben mindestens einen Tag gemeinsam
const zrWeideBeruehrt = (h1, t1, h2, t2) => zrIndex(h1) <= zrIndex(t2) && zrIndex(h2) <= zrIndex(t1);
// Weide-Bausteine der Fläche: je gezeigtem Durchgang einer (nach hoch), danach je verwaister Antwort (wv) ohne berührten
// gezeigten Durchgang einer. Nur Werte und feste Texte – gebaut werden die Elemente in feldInfoSchreiben (ertrag.js).
// → [{ art: 'weide', feld, jahr, hoch, tief, z, duerre, klasse, text, hinweis, frage, knoepfe: [{ wort, antwort }] }]
function zrWeideBausteine(n, p, k) {
  if (!p || typeof p !== 'object' || !Array.isArray(p.durchgaenge)) return [];
  const feld = p.e?.i ?? null, jahr = Number(k?.jahr), mahd = p.klasse === 'mahd';
  const jaNein = a => (a === 1 || a === 3 ? 'Ja' : 'Nein');
  const wv = Array.isArray(p.wv) ? p.wv : [];
  const gezeigt = p.durchgaenge.filter(d => d.gezeigt);
  const zurueck = [{ wort: 'Zurücknehmen', antwort: 'offen' }];
  const aus = gezeigt.map(d => {
    const M = zrWeideMonate(d.hoch, d.tief), b = { art: 'weide', feld, jahr, hoch: d.hoch, tief: d.tief, z: d.z, duerre: d.z === 0 && !!d.duerre,
      klasse: p.klasse, text: '', hinweis: null, frage: null, knoepfe: zurueck };
    if (d.z === 0) {
      if (b.duerre) {
        b.text = `Das Grün nahm ${M} ab. Der Satellit hält das eher für Trockenheit (Dürre-Index 30 Tage: sehr trocken) – nicht gezählt.`;
        b.frage = `Wurde diese Fläche ${M} trotzdem beweidet?`;
        b.knoepfe = [{ wort: 'Ja, trotzdem beweidet', antwort: 'ja' }, { wort: 'Nein, nicht beweidet', antwort: 'nein' }];
      } else {
        const versuch = d.ov === 1 ? '(Versuch, ohne Vergleich mit Nachbar-Wiesen)' : '(Versuch)';
        const sT = zrSpeiAm(p.spei, d.tief), ohneIndex = !sT || sT.ausblick ? ' (ohne Dürre-Index)' : '';
        if (mahd) {
          b.text = `Grün nimmt langsam ab – vermutlich abgeweidet oder in Teilen gemäht ${versuch}: ${M}${ohneIndex}. Zählt halb, bis du antwortest.`;
          b.frage = `Ging das Grün hier ${M} weg?`;
          b.knoepfe = [{ wort: 'Ja, beweidet', antwort: 'ja' }, { wort: 'Ja, in Teilen gemäht', antwort: 'gemaeht' }, { wort: 'Nein, nichts davon', antwort: 'nein' }];
        } else {
          b.text = `Vermutlich abgeweidet ${versuch}: Das Grün nahm ${M} langsam ab${ohneIndex}. Zählt halb, bis du antwortest.`;
          b.frage = `Wurde diese Fläche ${M} beweidet?`;
          b.knoepfe = [{ wort: 'Ja, hier wurde beweidet', antwort: 'ja' }, { wort: 'Nein, nicht beweidet', antwort: 'nein' }];
        }
      }
      // neu zu prüfen: eine frühere Antwort berührt diesen offenen Durchgang
      const alt = wv.find(a => zrWeideBeruehrt(a[0], a[1], d.hoch, d.tief));
      if (alt) b.hinweis = `Du hattest hier früher geantwortet (${zrWeideMonate(alt[0], alt[1])}: ${jaNein(alt[2])}). Nach neuem Rechnen passt der Zeitraum nicht mehr sicher – bitte noch einmal ansehen.`;
    } else if (d.z === 2) b.text = `Weide-Treffer ${M}: von dir verworfen – zählt nicht.`;
    else if (mahd) b.text = `Grün ging ${M} weg – von dir bestätigt (${d.z === 3 ? 'in Teilen gemäht' : 'beweidet'}).`;
    else b.text = `Beweidet ${M} – von dir bestätigt.`;
    return b;
  });
  // Antworten ohne Treffer (E31): z = null (keine Durchgangs-Lage), Knopf löscht die Antwort mit ihrem Zeitraum
  for (const a of wv) {
    if (gezeigt.some(d => zrWeideBeruehrt(a[0], a[1], d.hoch, d.tief))) continue;
    aus.push({ art: 'weide', feld, jahr, hoch: a[0], tief: a[1], z: null, duerre: false, klasse: p.klasse,
      text: `Frühere Antwort ${zrWeideMonate(a[0], a[1])}: ${jaNein(a[2])} – passt zu keinem Treffer mehr.`, hinweis: null, frage: null,
      knoepfe: [{ wort: 'Antwort löschen', antwort: 'offen' }] });
  }
  return aus;
}
// Infobox im Zeitraffer: Text-Zeilen wie bisher, dahinter die Weide-Bausteine (Objekte)
function zrInfoBausteine(n, e, p, k, tag) {
  return [...zrInfoZeilen(n, e, p, k, tag), ...zrWeideBausteine(n, p, k)];
}
// Tipp auf einen Weide-Knopf: erst anhalten (Start-Knopf der Leiste nachziehen), dann senden (Promise zurück, damit Aufrufer warten können)
function zrWeideTippen(b, antwort) {
  zrPause(); zrLeisteTag();
  return zrWeideSenden(b, antwort);
}
// Fläche gewählt (feldWaehlen): läuft der Zeitraffer und hat die Fläche einen Weide-Baustein → anhalten, Start-Knopf nachziehen
function zrWeideAnhalten(n) {
  if (!zr.an || !zr.laeuft || !zr.k) return;
  const p = zr.plaene?.get?.(n);
  if (p && zrWeideBausteine(n, p, zr.k).length) { zrPause(); zrLeisteTag(); }
}

// ---------- Weide-Rückmeldung: Antwort senden (Plan A5, E29; Spec Rückmeldung 4.5) ----------
// Nur Arbeitsspeicher: nie localStorage, keine Warteschlange – ohne Netz bleibt alles, wie es war.
// Schlüssel des Sende-Zustands eines Bausteins: 'feld|jahr|hoch|tief'
const zrWeideSchluessel = b => [b?.feld, b?.jahr, b?.hoch, b?.tief].join('|');
// Zeitgrenze für die ganze Sendung samt Inhalt der Antwort (swAbruf begrenzt nur bis zu den Kopfzeilen, wie SAT_FL_ZEIT)
const ZR_WEIDE_ZEIT = 30e3;
// gesendete Antwort → z, das der Server dafür zurückgeben muss (Spec 3.5)
const ZR_WEIDE_Z = { ja: 1, gemaeht: 3, nein: 2, offen: 0 };
// zählt Sendungen: eine alte Sendung ändert den Sende-Zustand einer neueren nie
let zrWeideNr = 0;
// Schlüssel der Flächen-Antwort in SAT_FL wie in satFlaechenHolen (Konto von jetzt)
function zrWeideFlSchluessel(sid, jahr) {
  let k = {};
  try { k = (typeof swKonto === 'function' ? swKonto() : null) || {}; } catch { k = {}; }
  return [k.server ?? '', k.benutzer ?? '', sid, jahr].join('|');
}
// Der Server hat vielleicht gespeichert, die App weiß es nicht sicher (Prüfung A5, W2): den einen Flächen-Stand in SAT_FL weg
// (läuft dafür gerade ein Abruf, alles vergessen – sonst legte er womöglich den alten Stand ab) und den Potenzial-Stand weg.
// Der nächste Abruf holt dann den echten Stand; nichts wird geraten.
function zrWeideVeraltet(flSchl, sid, jahr) {
  if (typeof SAT_FL !== 'undefined') {
    if (SAT_FL.get(flSchl)?.laeuft) { if (typeof satFlaechenVergessen === 'function') satFlaechenVergessen(); }
    else SAT_FL.delete(flSchl);
  }
  if (zrInfoStand && zrInfoStand.sid === sid && Number(zrInfoStand.jahr) === Number(jahr)) zrInfoStand = null;
}
// Der Zeitraffer zeigt gerade dieses Jahr an diesem Standplatz
function zrWeideZeigt(sid, jahr) {
  const pl = typeof potLetzt !== 'undefined' ? potLetzt : null;
  return !!zr.an && Number(zr.jahr) === Number(jahr) && pl?.sid === sid;
}
// Infobox der gewählten Fläche neu (wie in zrZeichnen); dazu Leisten-Knopf „Weide-Treffer“ und die offene Liste (Plan A6)
function zrWeideNeuZeigen() {
  const g = typeof feldGewaehlt !== 'undefined' ? feldGewaehlt : null;
  if (g && zr.an && zr.plaene?.has?.(g.n) && typeof feldInfoSchreiben === 'function') feldInfoSchreiben(g.n);
  zrWeideLeisteNeu();
  if (zr.weideListe) zrWeideListeZeigen();
}
// Flächen-Antworten vergessen und das Zeitraffer-Jahr neu holen (zrLaden fängt seine Fehler selbst ab)
function zrWeideNeuLaden() {
  if (typeof satFlaechenVergessen === 'function') satFlaechenVergessen();
  try { const r = zrLaden(zr.jahr); if (r && typeof r.catch === 'function') r.catch(() => {}); } catch { /* nichts */ }
}
// Zahl der lokalen Antworten, die [hoch, tief] berühren: beantwortete Durchgänge (z ≠ 0) derselben Fläche und frühere Antworten (wv)
function zrWeideErwartet(feld, hoch, tief) {
  let zahl = 0;
  const gesehen = new Set();
  for (const e of zr.je?.values?.() ?? []) {
    if (!e || e.i !== feld || gesehen.has(e)) continue;
    gesehen.add(e);
    for (const x of Array.isArray(e.w) ? e.w : []) if (Array.isArray(x) && x[5] > 0 && zrWeideBeruehrt(x[0], x[1], hoch, tief)) zahl++;
    for (const x of Array.isArray(e.wv) ? e.wv : []) if (Array.isArray(x) && zrWeideBeruehrt(x[0], x[1], hoch, tief)) zahl++;
  }
  return zahl;
}
// Antwort ('ja' | 'gemaeht' | 'nein' | 'offen') zum Baustein b an den Server senden. Läuft schon eine Sendung → nichts.
// Nur im offenen Zeitraffer, nicht während des Ladens und nur für das gezeigte Jahr (Prüfung A5, K1).
// Antworten nach einem Jahr-Wechsel, „✕ Ende“ oder Kontowechsel werden verworfen (wie in zrLaden).
// Die Sperre „läuft“ bleibt nie hängen: Zeitgrenze für die ganze Sendung, am Ende (finally) frei und Infobox neu (W3).
// Wirft nie (der Klick-Lauscher wartet nicht).
async function zrWeideSenden(b, antwort) {
  if (zr.weideSenden?.zustand === 'laeuft') return;
  const pl = typeof potLetzt !== 'undefined' ? potLetzt : null;
  if (!b || typeof b !== 'object' || !pl?.sid) return;
  if (!zr.an || zr.laden || Number(b.jahr) !== Number(zr.jahr)) return;
  const schluessel = zrWeideSchluessel(b), { jahr, feld, hoch, tief } = b;
  const lauf = zr.lauf, konto = zrKontoSchluessel(), sid = pl.sid, flSchl = zrWeideFlSchluessel(sid, jahr), nr = ++zrWeideNr;
  const status = (zustand, text) => { if (nr === zrWeideNr) zr.weideSenden = { schluessel, zustand, text }; };
  const frei = () => { if (nr === zrWeideNr) zr.weideSenden = null; };
  status('laeuft', 'Speichere …');
  try {
    try { zrWeideNeuZeigen(); } catch { /* ein Fehler beim Anzeigen hält das Senden nicht auf */ }
    let r = null, fehler = null, uhr = null;
    try {
      const grenze = new Promise((_, nein) => { uhr = setTimeout(() => nein(Object.assign(new Error('Zeitüberlauf'), { zeit: true })), ZR_WEIDE_ZEIT); });
      const abruf = swAbruf('/api/app/standplatz/' + encodeURIComponent(sid) + '/satellit/weide',
        { method: 'POST', body: JSON.stringify({ jahr, feld, hoch, tief, antwort, duerre: b.duerre === true }) });
      r = await Promise.race([abruf, grenze]);
    } catch (e) { fehler = e || new Error(''); }
    finally { clearTimeout(uhr); }
    // nur der echte Netzfehler (fetch scheiterte) oder die Zeitgrenze: kein status und der Satz von swAbruf. 401 und 402 werfen
    // auch ohne status, ihre fertigen Sätze zeigt die App unverändert (K9).
    const text = String(fehler?.message ?? '');
    const netz = !!fehler && (fehler.zeit === true || (fehler.status == null && text.startsWith('Server nicht erreichbar')));
    // Server hat vielleicht gespeichert: Erfolg, Netzfehler/Zeitgrenze (nach dem Absenden?), Serverfehler, kaputte 200-Antwort
    const vielleicht = !fehler || netz || (fehler.status != null && (fehler.status >= 500 || fehler.status < 400));
    // inzwischen anderes Jahr, Ende oder anderes Konto → nichts eintragen; der gemerkte Flächen-Stand gilt nicht mehr sicher (W2)
    if (lauf !== zr.lauf || konto !== zrKontoSchluessel()) {
      frei();
      if (vielleicht) {
        // gleiches Konto: nur Server und Benutzer vergleichen (Speicher-Schlüssel), nicht die Runde von satFlaechenVergessen (N2)
        const gleichesKonto = flSchl === zrWeideFlSchluessel(sid, jahr);
        zrWeideVeraltet(flSchl, sid, jahr);
        if (gleichesKonto && zrWeideZeigt(sid, jahr)) zrWeideNeuLaden();
      }
      return;
    }
    if (fehler) {
      if (netz) status('fehler', 'Nicht gespeichert – kein Netz. Bitte später noch einmal.');
      else if (fehler.status === 409) { status('hinweis', text); zrWeideNeuLaden(); }
      else status('fehler', text || 'Nicht gespeichert.');
      if (vielleicht) zrWeideVeraltet(flSchl, sid, jahr);
      return;
    }
    const z = r?.z, ersetzt = r?.ersetzt;
    if (!Number.isInteger(z) || z !== ZR_WEIDE_Z[antwort] || !Number.isInteger(ersetzt) || ersetzt < 0) {
      // ok, aber z fehlt, ist kaputt oder passt nicht zur gesendeten Antwort (K3): nichts raten, den Stand des Servers neu holen
      frei(); zrWeideNeuLaden();
      return;
    }
    // E29: mehr als eine oder eine andere Zahl ersetzter Antworten als erwartet → ein Nachbar war betroffen, neu holen
    if (ersetzt >= 2 || ersetzt !== zrWeideErwartet(feld, hoch, tief)) {
      status('hinweis', 'Eine frühere Antwort auf dieser Fläche wurde dabei ersetzt.');
      zrWeideNeuLaden();
    } else {
      frei();
      zrWeideZustandSetzen(sid, jahr, feld, hoch, tief, z);
    }
  } catch {
    // unerwarteter Fehler (Rechnen, Zeichnen): der Stand gilt nicht mehr sicher → vergessen und, falls gezeigt, neu holen
    try { zrWeideVeraltet(flSchl, sid, jahr); if (zrWeideZeigt(sid, jahr)) zrWeideNeuLaden(); } catch { /* nichts */ }
  } finally {
    if (nr === zrWeideNr && zr.weideSenden?.zustand === 'laeuft') zr.weideSenden = null;
    try { zrWeideNeuZeigen(); } catch { /* nichts */ }
  }
}
// Neuen Zustand z eines Durchgangs ohne neuen Abruf eintragen: in der rohen Antwort in SAT_FL (Konto von jetzt), in zr.je und
// in zrInfoStand.je. Berührte frühere Antworten (wv) fallen weg, ebenso der Zustand anderer berührter Durchgänge – der Server hat
// alle berührten Antworten gelöscht. Danach Plan der Fläche neu, Stil vergessen, neu zeichnen.
function zrWeideZustandSetzen(sid, jahr, feld, hoch, tief, z) {
  const aendern = (e) => {
    if (!e || typeof e !== 'object' || e.i !== feld) return false;
    for (const x of Array.isArray(e.w) ? e.w : []) {
      if (!Array.isArray(x)) continue;
      if (x[0] === hoch && x[1] === tief) x[5] = z;
      else if (zrWeideBeruehrt(x[0], x[1], hoch, tief)) x[5] = 0;
    }
    if (Array.isArray(e.wv)) {
      const rest = e.wv.filter(a => !(Array.isArray(a) && zrWeideBeruehrt(a[0], a[1], hoch, tief)));
      if (rest.length) e.wv = rest; else delete e.wv;   // keine frühere Antwort mehr → Feld weg (wie in einer Antwort ohne wv)
    }
    return true;
  };
  // 1. rohe Antwort im Speicher der Flächen-Antworten (Schlüssel wie in satFlaechenHolen)
  if (typeof SAT_FL !== 'undefined') {
    const roh = SAT_FL.get(zrWeideFlSchluessel(sid, jahr))?.wert?.d?.flaechen;
    if (Array.isArray(roh)) for (const f of roh) aendern(f);
  }
  // 2. Potenzial-Stand derselben Fläche
  const st = zrInfoStand;
  if (st && st.sid === sid && Number(st.jahr) === Number(jahr) && typeof st.je?.values === 'function') for (const e of st.je.values()) aendern(e);
  // 3. Zeitraffer: nur, wenn er dasselbe Jahr am selben Standplatz zeigt
  const pl = typeof potLetzt !== 'undefined' ? potLetzt : null;
  if (!zr.an || Number(zr.jahr) !== Number(jahr) || pl?.sid !== sid || typeof zr.je?.entries !== 'function') return;
  const neu = [];
  for (const [n, e] of zr.je.entries()) if (aendern(e)) neu.push([n, e]);
  if (!zr.k) return;
  for (const [n, e] of neu) { zr.plaene.set(n, zrPlan(n, e, zr.k)); zr.stile.delete(n); }
  zr.vorbei = zrVorbeiMoeglich(zr.plaene);   // vor dem Zeichnen: die Legende fragt zr.vorbei (Prüfung K1)
  zrZeichnen(true);
  // Fußzeile „Nachblüte nur im Zeitraffer …“ nachziehen (eine Antwort kann eine Nachblüte nach dem Abweiden bringen oder wegnehmen)
  const nb = zrNachblueteMoeglich(zr.plaene);
  if (nb !== zr.nachbluete) { zr.nachbluete = nb; zrLeiste(); }
}
// Ist im Zeitraffer-Jahr eine Nachblüte möglich – nach einem Schnitt oder nach dem Abweiden (Fenster nbM oder nbO, Spec Rückmeldung 4.4:
// „die Fußzeile ‚Nachblüte nur im Zeitraffer‘ bleibt“)?
function zrNachblueteMoeglich(plaene) {
  const offen = f => !!f && f.beginn <= f.ende;
  // nbO dazu: erster Durchgang bestätigt, ein späterer offen → in M zu, in O offen; die halbe Nachblüte zählt mit (Nachprüfung N1)
  return [...(plaene?.values?.() ?? [])].some(p => (p.schnitte ?? []).some(x => offen(x.nachbluete)) || offen(p.nbM) || offen(p.nbO));
}
// Wird im Zeitraffer-Jahr eine Fläche wirklich „Blüte vorbei – noch nicht gemäht“? (Spec 2026-11-26 R11, Prüfung K1)
// Wenn „vorbei“ vorkommt, dann immer am Tag nach bis (es endet nur an Schnitt oder Umbruch). Einmal beim Laden und nach einer
// Weide-Antwort gerechnet (zr.vorbei), nicht bei jedem Tag-Schritt.
function zrVorbeiMoeglich(plaene) {
  return [...(plaene?.values?.() ?? [])].some(p => p?.art === 'mahd' && !!p.auslauf && Number.isInteger(p.bis) && p.bis < ZR.tage - 1
    && zrTag(p, zrTagVon(p.bis + 1)).z === 'vorbei');
}

// ---------- Weide-Rückmeldung: Liste „Weide-Treffer“, Leisten-Knopf, Hinweis unter der Karte (Plan A6; Spec Rückmeldung 4.2, 4.6) ----------
// Gruppen der Liste in fester Reihenfolge
const ZR_WEIDE_GRUPPEN = ['Neu zu prüfen', 'Offen', 'Bestätigt', 'Verworfen', 'Antworten ohne Treffer'];
// Alle Weide-Bausteine des Zeitraffer-Jahrs als Liste → [{ titel, zeilen: [{ n, text, b }] }], nur Gruppen mit Zeilen;
// innerhalb einer Gruppe nach Name, dann Hochpunkt. Zeile: „<Name> · <ha> ha · <Monate> · <Zustand>“ (nur Text, nie HTML)
function zrWeideListeDaten() {
  if (!zr.an || !zr.k || zr.laden) return [];
  const gruppen = ZR_WEIDE_GRUPPEN.map(titel => ({ titel, zeilen: [] }));
  for (const n of zr.felder ?? []) {
    const p = zr.plaene?.get?.(n);
    if (!p) continue;
    const name = String(n?.name || n?.gruppe || 'Fläche');
    for (const b of zrWeideBausteine(n, p, zr.k)) {
      let g, zustand;
      if (b.z === null) {
        // Antwort ohne Treffer: Ja/Nein aus der früheren Antwort (1 und 3 → Ja)
        const a = (Array.isArray(p.wv) ? p.wv : []).find(x => x[0] === b.hoch && x[1] === b.tief);
        g = 4; zustand = `frühere Antwort: ${a && (a[2] === 1 || a[2] === 3) ? 'Ja' : 'Nein'}`;
      } else if (b.z === 0 && b.hinweis) { g = 0; zustand = 'neu zu prüfen'; }
      else if (b.z === 0) { g = 1; zustand = b.duerre ? 'offen (eher Trockenheit)' : 'offen'; }
      else if (b.z === 2) { g = 3; zustand = 'verworfen'; }
      else { g = 2; zustand = 'bestätigt'; }
      gruppen[g].zeilen.push({ n, b, name, text: `${name} · ${zahl(Number(n?.ha) || 0, 1)} ha · ${zrWeideMonate(b.hoch, b.tief)} · ${zustand}` });
    }
  }
  for (const g of gruppen) g.zeilen.sort((x, y) => x.name.localeCompare(y.name, 'de') || zrIndex(x.b.hoch) - zrIndex(y.b.hoch));
  return gruppen.filter(g => g.zeilen.length).map(g => ({ titel: g.titel, zeilen: g.zeilen.map(({ n, text, b }) => ({ n, text, b })) }));
}
// Zahl der Treffer, auf die eine Antwort wartet: „neu zu prüfen“ + „offen“
function zrWeideOffen(daten = zrWeideListeDaten()) {
  return daten.filter(g => g.titel === 'Neu zu prüfen' || g.titel === 'Offen').reduce((s, g) => s + g.zeilen.length, 0);
}
// Teil der Leiste: Knopf „Weide-Treffer: <n> offen“ (nur, wenn es im Jahr einen gezeigten Durchgang oder eine Antwort gibt) und
// der Satz „nachgestellt“ (nur bei „neu zu prüfen“ > 0). Nur feste Texte, Zahlen über Number()
// Solange die Liste offen ist, bleibt der Knopf da (sonst stünde sie ohne Knopf zum Schließen offen; Prüfung A6, K1) – während des
// Ladens mit der zuletzt gezeigten Zahl.
let zrWeideLetzteZahl = 0;
function zrWeideLeisteHtml() {
  const daten = zrWeideListeDaten();
  if (!daten.length && !(zr.an && zr.weideListe)) return '';
  const neu = daten.find(g => g.titel === 'Neu zu prüfen')?.zeilen.length ?? 0;
  if (!zr.laden) zrWeideLetzteZahl = zrWeideOffen(daten);
  return `<button id="zr-weide-knopf" class="klein" type="button" aria-controls="zr-weide-liste" aria-expanded="${zr.weideListe ? 'true' : 'false'}" onclick="zrWeideListeUmschalten()">Weide-Treffer: ${Number(zrWeideLetzteZahl)} offen</button>`
    + (neu > 0 ? `<span class="leise klein-t">Die Erkennung wurde nachgestellt – ${Number(neu)} Treffer bitte neu ansehen.</span>` : '');
}
// Leisten-Teil nachziehen (nach einer Antwort, beim Auf- und Zuklappen), ohne die ganze Leiste neu zu schreiben; hatte der Knopf den
// Fokus, bekommt der neue Knopf ihn wieder
function zrWeideLeisteNeu() {
  const el = typeof $ === 'function' ? $('#zr-weide-leiste') : null;
  if (!el) return;
  let fokus = null;
  try { fokus = typeof document !== 'undefined' ? document?.activeElement?.id ?? null : null; } catch { fokus = null; }
  const html = zr.an ? zrWeideLeisteHtml() : '';
  el.innerHTML = html; el.hidden = !html;
  if (fokus === 'zr-weide-knopf') { const k = $('#zr-weide-knopf'); if (k && typeof k.focus === 'function') k.focus(); }
}
// Liste #zr-weide-liste: Rolle und Name, darin ein Teil mit den Zeilen (wird neu gebaut) und eine Status-Zeile (role="status"), die
// immer da ist und nur ihren Text wechselt (Vorleser sagen sie dann an; Prüfung A6, W1/K6).
let zrWeideListeStand = null;   // { el, inhalt, status }
// Schlüssel des Bausteins, dessen Antwort zuletzt aus der Liste gesendet wurde – nur dessen Sende-Satz steht in der Liste
let zrWeideListeQuelle = null;
// Liste neu füllen – nur Elemente und textContent (Namen der Flächen sind fremde Texte), Knöpfe mit addEventListener.
// Zu oder Zeitraffer zu → leer und versteckt. Während des Ladens keine (alten, tippbaren) Zeilen, nur die Status-Zeile.
// Während des Sendens sind alle Knöpfe der Liste gesperrt; der Sende-Satz (Speichere …, Fehler, Hinweis) steht in der Status-Zeile.
function zrWeideListeZeigen() {
  const el = typeof $ === 'function' ? $('#zr-weide-liste') : null;
  if (!el) return;
  const an = !!(zr.an && zr.weideListe);
  el.hidden = !an;
  if (!an || typeof document === 'undefined' || typeof document?.createElement !== 'function') {
    el.textContent = ''; zrWeideListeStand = null;
    if (!an) zrWeideListeQuelle = null;
    return;
  }
  let st = zrWeideListeStand;
  if (!st || st.el !== el) {
    el.textContent = '';
    if (typeof el.setAttribute === 'function') { el.setAttribute('role', 'region'); el.setAttribute('aria-label', 'Weide-Treffer'); }
    st = zrWeideListeStand = { el, inhalt: document.createElement('div'), status: document.createElement('p') };
    st.status.className = 'zr-weide-status'; st.status.setAttribute('role', 'status');
    el.appendChild(st.inhalt); el.appendChild(st.status);
  }
  const senden = zr.weideSenden;
  st.status.textContent = senden && zrWeideListeQuelle && senden.schluessel === zrWeideListeQuelle && senden.text ? String(senden.text) : '';
  const inhalt = st.inhalt;
  inhalt.textContent = '';
  if (zr.laden) return;
  const sperre = senden?.zustand === 'laeuft';
  const daten = zrWeideListeDaten();
  for (const g of daten) {
    const h = document.createElement('h4'); h.textContent = g.titel; inhalt.appendChild(h);
    for (const z of g.zeilen) {
      const zeile = document.createElement('button');
      zeile.className = 'zr-weide-zeile'; zeile.setAttribute('type', 'button'); zeile.textContent = z.text; zeile.disabled = sperre;
      zeile.addEventListener('click', () => zrWeideSpringen(z.n, z.b));
      inhalt.appendChild(zeile);
      if (g.titel === 'Antworten ohne Treffer') {
        const weg = document.createElement('button');
        weg.className = 'klein'; weg.setAttribute('type', 'button'); weg.textContent = 'Antwort löschen';
        weg.setAttribute('aria-label', `Antwort löschen: ${z.text}`); weg.disabled = sperre;
        weg.addEventListener('click', () => {
          zrWeideListeQuelle = zrWeideSchluessel(z.b);
          try { const r = zrWeideTippen(z.b, 'offen'); if (r && typeof r.catch === 'function') r.catch(() => {}); return r; } catch { return undefined; }
        });   // Promise zurück (Aufrufer können warten), Ablehnungen abgefangen
        inhalt.appendChild(weg);
      }
    }
  }
  if (!daten.length) { const p = document.createElement('p'); p.className = 'leise'; p.textContent = 'Keine Weide-Treffer in diesem Jahr.'; inhalt.appendChild(p); }
}
// Knopf „Weide-Treffer“: Liste auf/zu
function zrWeideListeUmschalten() {
  if (!zr.an) return;
  zr.weideListe = !zr.weideListe;
  zrWeideListeZeigen();
  zrWeideLeisteNeu();   // aria-expanded; ohne Treffer verschwindet der Knopf beim Zuklappen
}
// Zeile der Liste angetippt: anhalten, Liste zu, auf den Tiefpunkt springen, Karte auf die Fläche, Fläche wählen, Infobox zeigen
function zrWeideSpringen(n, b) {
  if (!zr.an || !n || !b) return;
  zrPause(); zr.rest = 0;
  zr.weideListe = false; zrWeideListeZeigen();
  const i = zrIndex(b.tief);
  if (i != null) zr.tag = zrGrenze(i);
  const lage = zr.lagen?.get?.(n);
  if (lage && typeof karte !== 'undefined' && karte && typeof lage.getBounds === 'function') karte.fitBounds(lage.getBounds(), { maxZoom: 16 });
  if (lage && typeof feldWaehlen === 'function') feldWaehlen(lage, n);
  const fi = typeof $ === 'function' ? $('#feld-info') : null;
  fi?.scrollIntoView?.({ block: 'nearest' });
  zrZeichnen(true); zrLeisteTag();
  zrWeideLeisteNeu();   // aria-expanded="false"; ohne Treffer kein Knopf mehr
}
// Satz unter der Karte außerhalb des Zeitraffers: aus der Flächen-Antwort des Potenzial-Jahrs in SAT_FL (kein Abruf).
// Gezählt werden Durchgänge mit z = 0 und ov = 0 auf Flächen mit Weide-Klasse, nur bei weide: 1. Keiner → ''
function zrWeideHinweis() {
  if (zr.an) return '';
  const pl = typeof potLetzt !== 'undefined' ? potLetzt : null;
  if (!pl?.sid || !Array.isArray(pl?.felder?.flaechen) || typeof SAT_FL === 'undefined') return '';
  let k = {};
  try { k = (typeof swKonto === 'function' ? swKonto() : null) || {}; } catch { k = {}; }
  const d = SAT_FL.get([k.server ?? '', k.benutzer ?? '', pl.sid, pl.jahr].join('|'))?.wert?.d;
  if (!d || typeof d !== 'object' || d.weide !== 1 || !Array.isArray(d.flaechen)) return '';
  let zahlT = 0;
  const gesehen = new Set();
  for (const [n, e] of zrZuordnen(pl.felder.flaechen, d, false).je.entries()) {
    if (!e || gesehen.has(e) || zrWeideKlasse(n) == null) continue;
    gesehen.add(e);
    for (const x of Array.isArray(e.w) ? e.w : []) if (Array.isArray(x) && x[4] === 0 && (x[5] ?? 0) === 0) zahlT++;
  }
  return zahlT > 0 ? `${Number(zahlT)} Weide-Treffer offen – im Zeitraffer ansehen` : '';
}
// #weide-hinweis schreiben (textContent) und nur mit Text zeigen
function zrWeideHinweisZeigen() {
  const el = typeof $ === 'function' ? $('#weide-hinweis') : null;
  if (!el) return;
  let t = '';
  try { t = zrWeideHinweis(); } catch { t = ''; }
  el.textContent = t; el.hidden = !t;
}

// ---------- Zustand des Zeitraffers ----------
// an: Zeitraffer offen; lauf: Laufzähler (neues Jahr, Ende → später eintreffende Antworten verwerfen); jahr: Zeitraffer-Jahr;
// tag: gezeigter Tag als Index ab 1.3.; rest: aufsummierte Bruchteile von Tagen aus dem Takt; tempo: Tage je Sekunde;
// laeuft: Zeitgeber an; art: Farbart 'menge' | 'was'; felder: gezeigte Flächen; je: Fläche → Server-Eintrag;
// plaene: Fläche → zrPlan; k: Rechen-Kontext aus zrK; vorjahr: die gezeigte AMA-Liste ist älter als das Jahr;
// lagen: Fläche → Leaflet-Ebene (eigene Ebene oder feldLagen der Potenzial-Karte); ebene: eigene Leaflet-Ebene oder null;
// potWeg: die Ebene des Potenzials ist gerade ausgeblendet; stile: Fläche → Schlüssel des zuletzt gesetzten Stils;
// uhr: Zeitgeber; laden/meldung: Abruf läuft, Ladetext; sat: Ergebnis von satFlaechenHolen (oder null);
// felderId/serverId/felderJahr: gezeigte Collection, Collection des Servers, Jahrgang der gezeigten Liste;
// felderFehler: eigener Hinweis zur Liste; kopfGrund: 'fehlt' | 'nicht' | 'server' | '' für die Kopfzeile; zugeordnet/von: Zähler aus zrZuordnen; nachbluete: eine Nachblüte ist möglich;
// vorbei: eine Fläche wird im Jahr wirklich „Blüte vorbei – noch nicht gemäht“ (Legenden-Chip, Spec 2026-11-26 R11);
// legende: zuletzt geschriebenes HTML der Legende;
// weideSenden: Sende-Zustand einer Weide-Antwort { schluessel: 'feld|jahr|hoch|tief', zustand: 'laeuft' | 'fehler' | 'hinweis', text } oder null;
// weideListe: Liste „Weide-Treffer“ offen
let zr = { an: false, lauf: 0, jahr: null, tag: 0, rest: 0, tempo: ZR.tempo_standard, laeuft: false, art: 'menge',
  felder: [], je: new Map(), plaene: new Map(), k: null, vorjahr: false,
  lagen: null, ebene: null, potWeg: false, stile: new Map(), uhr: null, laden: false, meldung: '', sat: null,
  felderId: null, serverId: null, felderJahr: null, felderFehler: '', kopfGrund: '', zugeordnet: 0, von: 0, nachbluete: false, vorbei: false, legende: '',
  weideSenden: null, weideListe: false };
// Leaflet-Stil der Fläche am gezeigten Tag; nicht im Zeitraffer (oder Fläche ohne Plan) → null
function zrStilFuer(n) {
  if (!zr.an) return null;
  const p = zr.plaene?.get?.(n);
  return p ? zrStil(zrTag(p, zrTagVon(zr.tag)), n, zr.art) : null;
}
// true, wenn der Zeitraffer die AMA-Liste des Vorjahrs zeigt – dann steht „Vorjahr: “ vor Zeile 1
function zrVorjahrFuer(n) { return !!(zr.an && zr.vorjahr); }

// Zuletzt geholte Flächen-Antwort für das Potenzial-Jahr (nur Arbeitsspeicher): { sid, jahr, flaechen, runde, t, laeuft, fuer, wert, je }
let zrInfoStand = null;
// Zeilen der Infobox für die Fläche n. Im Zeitraffer zum gezeigten Tag; sonst aus der Flächen-Antwort des Potenzial-Jahrs
// (ohne Tag-Zeile). Noch nichts geholt → Abruf starten und [] liefern; kommt die Antwort und ist dieselbe Fläche noch gewählt,
// wird die Infobox neu geschrieben. Ohne Satellit (Antwort „tabelle“) immer [] – die Infobox bleibt dann genau wie bisher;
// danach frühestens nach 1 Minute ein neuer Versuch (die Gültigkeit der Antworten regelt satFlaechenHolen).
function zrInfoFuer(n) {
  if (zr.an) {
    if (!zr.k || zr.laden) return [];   // während des Ladens nie mit dem alten Rechen-Kontext (die Infobox wartet)
    const e = zr.je?.get?.(n) ?? null, p = zr.plaene?.get?.(n) ?? zrPlan(n, e, zr.k);
    return zrInfoBausteine(n, e, p, zr.k, zrTagVon(zr.tag));   // Texte und Weide-Bausteine (nur im Zeitraffer)
  }
  const pl = typeof potLetzt !== 'undefined' ? potLetzt : null;
  if (!pl?.felder?.flaechen || typeof satFlaechenHolen !== 'function') return [];
  // satFlaechenVergessen (Abmelden, „Raps ja/nein“) zählt satFlRunde hoch – dann gilt der gemerkte Stand nicht mehr
  const runde = typeof satFlRunde !== 'undefined' ? satFlRunde : 0;
  // dazu das Konto (Server|Benutzer samt Runde): nie der Stand eines anderen Kontos, auch nicht mit derselben Flächen-Liste
  const konto = zrKontoSchluessel();
  const alt = zrInfoStand, passt = !!alt && alt.sid === pl.sid && alt.jahr === pl.jahr && alt.flaechen === pl.felder.flaechen && alt.runde === runde && alt.konto === konto;
  if (passt && alt.wert?.art === 'ok') {
    // k je Aufruf: Gruppenfenster und Wiesenfaktor aus satHolen können nach dem ersten Tippen nachkommen (potLetzt.sat)
    const sat = pl.sat ?? (typeof satLetzt === 'function' ? satLetzt(pl.sid, pl.jahr) : null);
    const k = zrK({ jahr: pl.jahr, heuteIso: heute(), sat, antwort: alt.wert.d }), e = alt.je.get(n) ?? null;
    return zrInfoZeilen(n, e, zrPlan(n, e, k), k, null);
  }
  if (passt && alt.laeuft) { alt.fuer = n; return []; }
  if (passt && Date.now() - alt.t < 6e4) return [];
  const st = zrInfoStand = { sid: pl.sid, jahr: pl.jahr, flaechen: pl.felder.flaechen, runde, konto, t: Date.now(), laeuft: true, fuer: n };
  Promise.resolve().then(() => satFlaechenHolen(pl.sid, pl.jahr)).catch(() => null).then(w => {
    if (zrInfoStand !== st) return;   // inzwischen ein neues Potenzial
    st.laeuft = false; st.t = Date.now();
    if (w?.art !== 'ok') { st.wert = w ?? null; return; }
    st.je = zrZuordnen(pl.felder.flaechen, w.d, false).je;
    st.wert = w;
    // Flächen-Antwort jetzt in SAT_FL → Satz „Weide-Treffer offen“ unter der Karte (nur schreiben, wenn es einen Satz gibt)
    if (!zr.an) { let t = ''; try { t = zrWeideHinweis(); } catch { t = ''; } if (t) zrWeideHinweisZeigen(); }
    // nur neu schreiben, wenn dieselbe Fläche noch gewählt und die Infobox zu sehen ist
    const g = typeof feldGewaehlt !== 'undefined' ? feldGewaehlt : null;
    if (!zr.an && g?.n === st.fuer && typeof $ === 'function' && !$('#feld-info')?.hidden && typeof feldInfoSchreiben === 'function') feldInfoSchreiben(g.n);
  }).catch(() => { if (zrInfoStand === st) st.laeuft = false; });
  return [];
}

// ---------- Bedienung: Leiste, Takt, Jahr-Wahl, eigene Ebene (Spec 6.1, 6.2, 6.7, 6.8, 7.9; Plan E15, E17, E20, E23) ----------
// Nie speichern(), nie s.potenzial ändern, nie localStorage beschreiben – alles nur im Arbeitsspeicher.
const ZR_JAHR_AB = 2015;
const ZR_STAND_TEXT = { '_1': 'Sommerstand', '_2': 'Winterstand', '': '' };
// Collection-Name → „2026 Winterstand“ (ohne Stand nur das Jahr); unbekannt oder leer → ''
function zrAmaText(id) {
  const m = /invekos_schlaege_(\d{4})(_[12])?_polygon$/.exec(String(id ?? ''));
  return m ? [m[1], ZR_STAND_TEXT[m[2] ?? '']].filter(Boolean).join(' ') : '';
}
// Collection, mit der der Server gerechnet hat (felder_jahr, felder_stand); fehlt oder ungültig (auch null) → null
function zrServerId(d) {
  const j = d?.felder_jahr, st = d?.felder_stand;
  if (!Number.isInteger(j) || j < ZR_JAHR_AB || j > 2100 || !(st === '_1' || st === '_2' || st === '')) return null;
  return `i009501:invekos_schlaege_${j}${st}_polygon`;
}
// Startjahr: das laufende Jahr, im Jänner und Februar das Vorjahr (Saison noch nicht begonnen)
function zrStartjahr(heuteIso) {
  const j = Number(String(heuteIso).slice(0, 4)), m = Number(String(heuteIso).slice(5, 7));
  return m <= 2 ? j - 1 : j;
}
// Starttag als Index ab 1.3.: im laufenden Jahr heute (vor dem 1.3. oder nach dem 30.9. der 1.3.), frühere Jahre der 1.3.
function zrStarttag(jahr, heuteIso) {
  if (Number(jahr) !== Number(String(heuteIso).slice(0, 4))) return 0;
  const i = zrIndex(String(heuteIso).slice(5, 10));
  return i == null || i < 0 || i > ZR.tage - 1 ? 0 : i;
}
// Erster Tag des Ausblicks (Index; Tage danach sind Ausblick, E12) und sein Datum; nicht im laufenden Jahr → null
function zrAusblickAb(k) {
  if (!k?.laufend) return null;
  return zrMmtt(k.bis) ? zrIndex(k.bis) : zrMmtt(k.heute) ? zrIndex(k.heute) : null;
}
function zrAusblickTag(k) { return !k?.laufend ? null : zrMmtt(k.bis) ? k.bis : zrMmtt(k.heute) ? k.heute : null; }
// Konto und Runde der Flächen-Antworten: ändert sich das während eines Abrufs, gilt die Antwort nicht mehr
function zrKontoSchluessel() {
  const runde = typeof satFlRunde !== 'undefined' ? satFlRunde : 0;
  let k = {};
  try { k = (typeof swKonto === 'function' ? swKonto() : null) || {}; } catch { k = {}; }
  return [runde, k.server ?? '', k.benutzer ?? ''].join('|');
}
// Boden je Fläche aus dem Potenzial über die AMA-Nummer (nur Trachtflächen, wie bodenHolen), sonst mittel.
// Dieselbe Nummer mit verschiedenem Boden → mittel
function zrBodenUebernehmen(felder, alt) {
  const boden = new Map();
  for (const n of Array.isArray(alt) ? alt : []) {
    if (n?.amaId == null || !n.boden) continue;
    boden.set(n.amaId, boden.has(n.amaId) && boden.get(n.amaId) !== n.boden ? null : n.boden);
  }
  for (const n of felder) if (n?.tracht) n.boden = (n.amaId != null ? boden.get(n.amaId) : null) || 'mittel';
}

// Knopf „▶ Zeitraffer“: Leiste öffnen und das Startjahr laden (erst jetzt holt die App die Satellitenwerte)
async function zrOeffnen() {
  const pl = typeof potLetzt !== 'undefined' ? potLetzt : null;
  if (zr.an || !pl?.felder?.flaechen?.length || !standort(pl.sid)) return;
  const h = heute(), J = zrStartjahr(h);
  Object.assign(zr, { an: true, jahr: J, tag: zrStarttag(J, h), rest: 0, tempo: ZR.tempo_standard, laeuft: false, art: 'menge',
    felder: [], je: new Map(), plaene: new Map(), k: null, vorjahr: false, stile: new Map(), sat: null, legende: '',
    felderId: null, serverId: null, felderJahr: null, felderFehler: '', kopfGrund: '', zugeordnet: 0, von: 0, nachbluete: false, vorbei: false, weideListe: false,
    // kein alter Sende-Satz (Prüfung A5, K2/W3); eine laufende Sendung bleibt gesperrt – Zeitgrenze und finally geben sie frei (N1)
    weideSenden: zr.weideSenden?.zustand === 'laeuft' ? zr.weideSenden : null });
  zrLegende();   // Umschalter und Kultur-Chips sofort weg
  const el = $('#zeitraffer'); if (el) el.hidden = false;
  return zrLaden(J);
}

// Alles für das Zeitraffer-Jahr J holen und rechnen (Spec 6.8). Antworten nach einem Jahr-, Standplatz- oder Kontowechsel
// oder nach „✕ Ende“ werden verworfen (Laufzähler zr.lauf wie potLauf).
async function zrLaden(jahr) {
  const pl = typeof potLetzt !== 'undefined' ? potLetzt : null, s = pl ? standort(pl.sid) : null;
  if (!zr.an || !pl?.felder?.flaechen || !s) return;
  const J = Number(jahr), lauf = ++zr.lauf, konto = zrKontoSchluessel(), h = heute(), sid = pl.sid;
  const gleich = () => lauf === zr.lauf && zr.an && potLetzt === pl;
  const aktuell = () => gleich() && zrKontoSchluessel() === konto;
  Object.assign(zr, { jahr: J, laden: true, meldung: `Lade Satellitenwerte und Felder ${J} …` });
  zrLeiste(); zrHinweis();
  // gewählte Fläche: Infobox sofort ohne die Zeilen des alten Jahrs (zrInfoFuer liefert beim Laden nichts, Zeile 1 bleibt)
  const gew = typeof feldGewaehlt !== 'undefined' ? feldGewaehlt : null;
  if (gew?.n && typeof feldInfoSchreiben === 'function') { try { feldInfoSchreiben(gew.n); } catch { /* Infobox kommt nach dem Laden */ } }
  const [sat, fl, wetter] = await Promise.all([
    Promise.resolve().then(() => (typeof satHolen === 'function' ? satHolen(sid, J) : null)).catch(() => null),
    Promise.resolve().then(() => (typeof satFlaechenHolen === 'function' ? satFlaechenHolen(sid, J) : { art: 'tabelle', grund: '' }))
      .catch(() => ({ art: 'tabelle', grund: 'Satellitenwerte gerade nicht abrufbar' })),
    Promise.resolve().then(() => trockenheitHolen(s, J)).catch(() => null)]);
  if (!aktuell()) return gleich() ? zrLaden(J) : undefined;   // nur das Konto hat gewechselt → mit dem neuen neu holen
  const d = fl?.art === 'ok' && fl.d && typeof fl.d === 'object' ? fl.d : null;
  // Felder: die Collection des Servers, sonst die AMA-Liste von J, im laufenden Jahr ohne Liste die neueste
  const serverId = d ? zrServerId(d) : null;
  const potId = typeof invekosIds !== 'undefined' ? invekosIds[pl.jahr] ?? null : null;
  let id = serverId, felderJahr = serverId ? d.felder_jahr : J, fehler = '';
  if (!id) {
    id = await Promise.resolve().then(() => invekosId(String(J))).catch(() => null);
    if (!id && J === Number(h.slice(0, 4))) {
      const neuestes = await Promise.resolve().then(() => invekosNeuestes()).catch(() => null);
      if (neuestes && Number(neuestes) < J) { id = invekosIds[neuestes] ?? null; felderJahr = Number(neuestes); }
    }
    if (!aktuell()) return gleich() ? zrLaden(J) : undefined;
  }
  // Filter der Karte an („Nur Trachtfelder“ oder ausgeblendete Gruppen) → alle Flächen in eine eigene Ebene, ohne Abruf (E17)
  const filter = (typeof nurTrachtAktiv === 'function' && nurTrachtAktiv()) || (typeof feldAus !== 'undefined' && feldAus.size > 0);
  let felder = pl.felder.flaechen, eigene = filter, felderId = potId;
  if (id && id !== potId) {
    try {
      const f = await felderHolen(s, felderJahr, pl.r, t => zrMeldung(lauf, t), id);
      if (!aktuell()) return gleich() ? zrLaden(J) : undefined;
      felder = Array.isArray(f?.flaechen) ? f.flaechen : []; eigene = true; felderId = id;
      // Hecken (Landschaftselemente) dazu wie in potenzial(); scheitert das, weiter ohne Hecken
      const lse = typeof lseHolen === 'function'
        ? await Promise.resolve().then(() => lseHolen(s, String(felderJahr), pl.r, Array.isArray(f?.nektarFlaechen) ? f.nektarFlaechen : [])).catch(() => [])
        : [];
      if (!aktuell()) return gleich() ? zrLaden(J) : undefined;
      if (Array.isArray(lse) && lse.length) felder = [...felder, ...lse];
      zrBodenUebernehmen(felder, pl.felder.flaechen);
    } catch {
      if (!aktuell()) return gleich() ? zrLaden(J) : undefined;
      // Liste nicht ladbar: die Liste der Karte (Statuszeile nennt dann beide Jahrgänge bzw. den Grund)
      if (!serverId) fehler = `AMA-Liste ${J} gerade nicht erreichbar – gezeigt wird die Liste der Karte`;
    }
  } else if (!id) fehler = `AMA-Liste ${J} nicht gefunden oder gerade nicht erreichbar – gezeigt wird die Liste der Karte`;
  if (felderId === potId) felderJahr = Number(pl.jahr);
  // Jahr ohne eigene AMA-Liste: Kulturen, die mit der Fruchtfolge wechseln, gelten als unbekannt (Spec 7.4 Punkt 6)
  const vorjahr = Number.isInteger(felderJahr) && felderJahr < J;
  // Grund für die Kopfzeile „Felder von …“: Liste nicht erreichbar, im laufenden Jahr noch nicht da, sonst rechnete der Server so
  const kopfGrund = !vorjahr ? '' : fehler || (serverId && felderId !== serverId) ? 'nicht' : J === Number(h.slice(0, 4)) ? 'fehlt' : 'server';
  try {
    const z = zrZuordnen(felder, d, vorjahr);
    // Dürre-Tagesreihe nur mit Satellit und nur, wenn eine Nachblüte möglich ist (Spec 7.7.3)
    let spei = null;
    if (d && zrSpeiNoetig(z.je) && typeof gsSpeiReihe === 'function') {
      spei = await Promise.resolve().then(() => gsSpeiReihe(s.lat, s.lon, J)).catch(() => null);
      if (!aktuell()) return gleich() ? zrLaden(J) : undefined;
    }
    const k = zrK({ jahr: J, heuteIso: h, sat, antwort: d, wetter, spei, vorjahr });
    const plaene = new Map(felder.map(n => [n, zrPlan(n, z.je.get(n) ?? null, k)]));
    const nachbluete = zrNachblueteMoeglich(plaene), vorbei = zrVorbeiMoeglich(plaene);
    Object.assign(zr, { laden: false, meldung: '', felder, je: z.je, plaene, k, vorjahr, sat: fl ?? null, felderId, serverId,
      felderJahr: Number.isInteger(felderJahr) ? felderJahr : null, felderFehler: fehler, kopfGrund, zugeordnet: z.zugeordnet, von: z.von, nachbluete, vorbei, stile: new Map() });
    // frischer Stand des Servers: ein alter Fehler-Satz („Nicht gespeichert …“) gilt nicht mehr; ein Hinweis (409, ersetzt) bleibt (N3)
    if (zr.weideSenden?.zustand === 'fehler') zr.weideSenden = null;
    zrEbene(eigene);
    zrZeichnen(true); zrLeiste(); zrHinweis();
  } catch {
    // unerwarteter Fehler beim Rechnen oder Zeichnen: nie ewiges „Lade …“
    if (lauf !== zr.lauf || !zr.an) return;
    Object.assign(zr, { laden: false, meldung: '', felderFehler: `Zeitraffer ${J} konnte nicht rechnen – bitte das Jahr neu wählen` });
    zrLeiste();
  }
}
// Boden des Potenzials kam nach (bodenHolen): Boden übernehmen, Pläne neu, alle Stile neu – Zeile 1 und kg nutzen denselben Boden
function zrBodenNeu() {
  const pl = typeof potLetzt !== 'undefined' ? potLetzt : null;
  if (!zr.an || !zr.k || !pl?.felder?.flaechen) return;
  if (zr.felder !== pl.felder.flaechen) zrBodenUebernehmen(zr.felder, pl.felder.flaechen);
  zr.plaene = new Map(zr.felder.map(n => [n, zrPlan(n, zr.je.get(n) ?? null, zr.k)]));
  zr.stile = new Map();
  zrZeichnen(true);
}
// Ladetext von felderHolen in die Statuszeile (nur solange der Abruf gilt)
function zrMeldung(lauf, text) {
  if (lauf !== zr.lauf || !zr.an) return;
  zr.meldung = String(text ?? '');
  const el = typeof $ === 'function' ? $('#zr-status') : null; if (el) el.innerHTML = zrStatus();
}
// Ebenen: dieselbe Liste wie die Potenzial-Karte und kein Filter → deren Ebenen (feldLagen), nur der Stil ändert sich;
// sonst eine eigene Ebene, die Ebene des Potenzials ist solange ausgeblendet
function zrEbene(eigene) {
  zr.ebene?.remove(); zr.ebene = null;
  const mitKarte = typeof karte !== 'undefined' && !!karte && typeof L !== 'undefined';
  if (!eigene) {
    if (zr.potWeg && mitKarte) { potEbene?.addTo(karte); potNamen?.addTo(karte); }
    zr.potWeg = false;
    zr.lagen = typeof feldLagen !== 'undefined' ? feldLagen : new Map();
  } else if (!mitKarte) zr.lagen = new Map();
  else {
    if (!zr.potWeg) { potEbene?.remove(); potNamen?.remove(); zr.potWeg = true; }
    const lagen = new Map();
    zr.ebene = L.layerGroup(zr.felder.filter(n => n?.g).map(n => {
      const lage = L.geoJSON(n.g, { style: zrStilFuer(n) || feldStil(n) }).bindTooltip(() => esc(feldInfoText(n)), { sticky: true });
      lage.on('click', () => feldWaehlen(lage, n));
      lagen.set(n, lage);
      return lage;
    })).addTo(karte);
    zr.lagen = lagen;
  }
  // gewähltes Feld gehört nicht mehr zur gezeigten Ebene → Auswahl weg, Infobox wie nach dem Zeichnen
  if (typeof feldGewaehlt !== 'undefined' && feldGewaehlt && !zr.lagen.has(feldGewaehlt.n)) {
    feldGewaehlt = null;
    const fi = typeof $ === 'function' ? $('#feld-info') : null;
    // über feldInfoHinweis (ertrag.js): vergisst auch den Merker des Element-Wegs (Prüfung A4, W1)
    if (fi && !fi.hidden) { if (typeof feldInfoHinweis === 'function') feldInfoHinweis(fi); else fi.textContent = 'Feld antippen: Kultur, Fläche und Gruppe erscheinen hier.'; }
  }
}

// Stile des gezeigten Tags setzen – nur, wo sich Zustand, Stufe, Rand, Farbart oder Auswahl geändert haben (alle = jede Fläche).
// Danach Infobox der gewählten Fläche und Legende neu.
function zrZeichnen(alle = false) {
  if (!zr.an || !zr.k) return;
  const tag = zrTagVon(zr.tag), gew = typeof feldGewaehlt !== 'undefined' ? feldGewaehlt : null;
  for (const n of zr.felder) {
    const p = zr.plaene.get(n), lage = zr.lagen?.get?.(n);
    if (!p || !lage) continue;
    const st = zrTag(p, tag), kg = Number(st.kg) || 0;
    const stufe = kg <= 0 ? 0 : kg < ZR.stufen[0] ? 1 : kg < ZR.stufen[1] ? 2 : 3;
    const schluessel = [st.z, stufe, st.auslauf ?? st.einlauf ?? 0, st.gemessen ? 1 : 0, zr.art, st.key ?? p.key, gew?.n === n ? 1 : 0, st.wz ?? ''].join('|');
    if (!alle && zr.stile.get(n) === schluessel) continue;
    zr.stile.set(n, schluessel);
    const stil = zrStil(st, n, zr.art);
    lage.setStyle(gew?.n === n && typeof FELD_GEWAEHLT !== 'undefined' ? Object.assign({}, stil, FELD_GEWAEHLT) : stil);
  }
  if (gew && zr.plaene.has(gew.n) && typeof feldInfoSchreiben === 'function') feldInfoSchreiben(gew.n);
  zrLegende();
}
// Legende unter der Karte (ersetzt die Kultur-Chips, solange der Zeitraffer offen ist)
function zrLegende() {
  const el = typeof $ === 'function' ? $('#feld-legende') : null;
  if (!el || !zr.an) return;
  zrWeideHinweisZeigen();   // Zeitraffer offen → der Satz unter der Karte ist leer und versteckt
  const html = zrLegendeHtml();
  if (html === zr.legende && !el.hidden) return;
  el.innerHTML = html; el.hidden = false; zr.legende = html;
}
// Legende: „Nektar-Menge“ = Stufen-Chips; „Was blüht“ = Kulturen, die an diesem Tag blühen, mit Hektar. Darunter der Rand-Satz.
function zrLegendeHtml() {
  const F = ZR_FARBEN, chip = (farbe, text, extra = '') => `<span class="chip zr-chip${extra}"><span class="farbe" style="background:${esc(farbe)}"></span>${text}</span>`;
  const tag = zrTagVon(zr.tag), unbekannt = [...zr.plaene.values()].some(p => p.art === 'unbekannt');
  const s0 = zahl(ZR.stufen[0], 1), s1 = zahl(ZR.stufen[1], 1);
  let chips = '';
  if (zr.art === 'was') {
    const je = new Map();
    for (const n of zr.felder) {
      const p = zr.plaene.get(n); if (!p) continue;
      const t = zrTag(p, tag); if (!zrBlueht(t)) continue;   // gleiche Regel wie die Füllfarbe in zrStil
      const key = t.key ?? p.key, x = je.get(key) ?? { key, name: NEKTAR.find(g => g[0] === key)?.[1] ?? n.gruppe ?? key, ha: 0 };
      x.ha += Number(n.ha) || 0; je.set(key, x);
    }
    const liste = [...je.values()].sort((a, b) => b.ha - a.ha);
    chips = liste.map(x => chip(feldFarbe(x.key), `${esc(x.name)} <span class="leise">${zahl(x.ha, 1)} ha</span>`)).join('')
      || '<span class="leise klein-t">An diesem Tag blüht nichts.</span>';
    chips += chip(F.grau, 'blüht nicht') + chip(F.braun, 'frisch gemäht', ' zr-gemaeht');
  } else {
    chips = chip(F.grau, 'blüht nicht') + chip(F.hellgelb, `unter ${s0} kg/ha und Tag`) + chip(F.orange, `${s0} bis unter ${s1} kg/ha und Tag`)
      + chip(F.kraeftig, `ab ${s1} kg/ha und Tag`) + chip(F.braun, `frisch gemäht (${Number(ZR.gemaeht_tage)} Tage)`, ' zr-gemaeht');
  }
  // Spec 2026-11-26 R11: fester Text, in beiden Farb-Arten, nur wenn eine Fläche wirklich „vorbei“ werden kann
  if (zr.vorbei) chips += chip(F.vorbei, 'Blüte vorbei – noch nicht gemäht', ' zr-vorbei');
  if (unbekannt) chips += chip(F.hellgrau, 'unbekannt (Acker ohne AMA-Liste)', ' zr-unbekannt');
  // Weide (Plan A6, Spec Rückmeldung 4.6): Chips nur, wenn es im Jahr einen offenen bzw. bestätigten gezeigten Durchgang gibt;
  // mit gezeigtem Durchgang der neue Rand-Satz. Nur feste Texte.
  let wOffen = false, wBest = false, wGezeigt = false;
  for (const p of zr.plaene.values()) for (const d of Array.isArray(p.durchgaenge) ? p.durchgaenge : []) {
    if (!d.gezeigt) continue;
    wGezeigt = true;
    if (d.offen) wOffen = true;
    if (d.z === 1 || d.z === 3) wBest = true;
  }
  if (wOffen) chips += chip(F.graubraun, 'abgeweidet? (Versuch)', ' zr-weide-offen');
  if (wBest) chips += chip(F.graubraun, 'abgeweidet (bestätigt)', ' zr-weide-best');
  const satz = wOffen ? '<p class="leise klein-t">? = Versuch, zählt halb, bis du antwortest</p>' : '';
  const rand = wGezeigt ? 'durchgezogen = gemessen oder von dir bestätigt · gestrichelt = angenommen oder Versuch'
    : 'durchgezogen = vom Satelliten gemessen · gestrichelt = nach Tabelle angenommen';
  return `<div class="chips">${chips}</div>${satz}<p class="leise klein-t">${rand}</p>`;
}

// Statuszeile als HTML: Texte des Servers über esc(), satHinweis() als festes HTML; nie „null“
function zrStatus() {
  if (zr.laden) return esc(zr.meldung || 'Lade …');
  const teile = [], d = zr.sat?.art === 'ok' && zr.sat.d && typeof zr.sat.d === 'object' ? zr.sat.d : null;
  const server = zrAmaText(zr.serverId), karteT = zrAmaText(zr.felderId);
  if (d) {
    if (zrMmtt(d.bis)) teile.push(`Satellit: Stand ${zrDatum(d.bis)}`);
    if (server && karteT && zr.serverId !== zr.felderId) teile.push(`AMA Server ${server} · Karte ${karteT}`);
    else if (server || karteT) teile.push(`AMA ${server || karteT}`);
    teile.push(`${Number(zr.zugeordnet)} von ${Number(zr.von)} Mahd- und Gelbflächen zugeordnet`);
    if (d.gekuerzt === true && Array.isArray(d.flaechen)) teile.push(`Satellit: nur die nächsten ${Number(d.flaechen.length)} Flächen – die übrigen „keine Messung“`);
  } else {
    teile.push(zr.sat?.html ? String(zr.sat.html) : zr.sat?.grund ? esc(zr.sat.grund) : 'Satellit: nur nach Tabelle');
    if (karteT) teile.push(`AMA ${karteT}`);
  }
  if (zr.felderFehler) teile.push(esc(zr.felderFehler));
  return teile.join(' · ');
}
// Datumszeile der Leiste: „12. August 2026“, im Ausblick „ · Ausblick“ dahinter
function zrLeisteDatum() {
  const ab = zrAusblickAb(zr.k);
  return zrDatumLang(zrTagVon(zr.tag), zr.jahr ?? undefined) + (ab != null && zr.tag > ab ? ' · Ausblick' : '');
}
function zrTempoText(t) { return t === 7 ? '1 Woche/s' : t === 14 ? '2 Wochen/s' : `${Number(t)} Tag${t === 1 ? '' : 'e'}/s`; }
// HTML der Leiste. In on…-Attributen stehen nur feste Aufrufe (F-37); Zahlen über Number(), Texte über esc()
function zrLeisteHtml() {
  const J = Number(zr.jahr), jetzt = Number(heute().slice(0, 4)), datum = zrLeisteDatum();
  const opt = (wert, text, an) => `<option value="${Number(wert)}"${an ? ' selected' : ''}>${esc(text)}</option>`;
  const jahre = []; for (let j = jetzt; j >= ZR_JAHR_AB; j--) jahre.push(opt(j, String(j), j === J));
  const tempo = ZR.tempo.map(t => opt(t, zrTempoText(t), t === zr.tempo)).join('');
  const grund = zr.kopfGrund === 'fehlt' ? `AMA-Liste ${J} fehlt noch` : zr.kopfGrund === 'nicht' ? `AMA-Liste ${J} gerade nicht erreichbar`
    : 'mit dieser Liste hat der Satellit gerechnet';
  const kopf = zr.vorjahr && Number.isInteger(zr.felderJahr) ? `<div class="zr-kopf">${J} · Felder von ${Number(zr.felderJahr)} (${grund})</div>` : '';
  const ab = zrAusblickAb(zr.k), abTag = zrAusblickTag(zr.k);
  const links = ab != null && ab < ZR.tage - 1 ? Math.min(100, Math.max(0, ab / (ZR.tage - 1) * 100)) : null;
  const schraffur = links != null ? `<div class="zr-ausblick" style="left:${links.toFixed(1)}%"></div>` : '';
  const abText = links != null ? `<span class="zr-ausblick-text">▒ = Ausblick ab ${zrDatum(abTag)}</span>` : '';
  const menge = zr.art !== 'was';
  const weide = zrWeideLeisteHtml();   // Knopf „Weide-Treffer“ und Satz „nachgestellt“ (Plan A6), sonst ''
  return `${kopf}<div class="zr-zeile">
  <button id="zr-start" class="haupt zr-start" onclick="zrStartPause()">${zr.laeuft ? '⏸ Pause' : '▶ Start'}</button>
  <button id="zr-zurueck" class="zr-schritt" onclick="zrSchritt(-1)" aria-label="einen Tag zurück">◀ 1 Tag</button>
  <button id="zr-vor" class="zr-schritt" onclick="zrSchritt(1)" aria-label="einen Tag vor">1 Tag ▶</button>
  <b id="zr-datum" class="zr-datum">${esc(datum)}</b></div>
<div class="zr-zeile" role="group" aria-label="Farbe">Farbe:
  <button id="zr-farbe-menge" class="klein zr-farbe${menge ? ' aktiv' : ''}" aria-pressed="${menge}" onclick="zrFarbe('menge')">Nektar-Menge</button>
  <button id="zr-farbe-was" class="klein zr-farbe${menge ? '' : ' aktiv'}" aria-pressed="${!menge}" onclick="zrFarbe('was')">Was blüht</button></div>
<div id="zr-weide-leiste" class="zr-zeile"${weide ? '' : ' hidden'}>${weide}</div>
<div class="zr-skala">${schraffur}<input id="zr-schieber" class="zr-schieber" type="range" min="0" max="${ZR.tage - 1}" step="1" value="${Number(zr.tag)}" aria-label="Tag im Zeitraffer" aria-valuetext="${esc(datum)}" oninput="zrSchieben(this.value)"></div>
<div class="zr-monate leise klein-t"><span>März</span><span>Mai</span><span>Juli</span><span>Sept.</span>${abText}</div>
<div class="zr-zeile">
  <label class="zr-wahl">Jahr <select id="zr-jahr" onchange="zrJahr(this.value)">${jahre.join('')}</select></label>
  <label class="zr-wahl">Tempo <select id="zr-tempo" onchange="zrTempo(this.value)">${tempo}</select></label>
  <button id="zr-ende" class="zr-ende" onclick="zrBeenden()" aria-label="Zeitraffer beenden">✕ Ende</button></div>
<p id="zr-status" class="leise klein-t zr-status">${zrStatus()}</p>${zr.nachbluete ? '<p class="leise klein-t">Nachblüte nur im Zeitraffer, nicht im Potenzial</p>' : ''}`;
}
// Leiste neu schreiben (ganz); Zeitraffer zu → versteckt. Der Fokus (Tastatur, Vorlesehilfe) bleibt auf demselben Bedienelement.
function zrLeiste() {
  const el = typeof $ === 'function' ? $('#zeitraffer') : null; if (!el) return;
  if (!zr.an) { el.hidden = true; el.innerHTML = ''; zrWeideListeZeigen(); return; }
  let fokus = null;
  try { fokus = typeof document !== 'undefined' ? document?.activeElement?.id ?? null : null; } catch { fokus = null; }
  el.innerHTML = zrLeisteHtml(); el.hidden = false;
  zrWeideListeZeigen();   // offene Liste „Weide-Treffer“ mit dem neuen Stand füllen (z. B. nach dem Laden)
  if (typeof fokus === 'string' && /^zr-[a-z-]+$/.test(fokus)) { const f = $('#' + fokus); if (f && typeof f.focus === 'function') f.focus(); }
}
// Nur Datumszeile, Schieber, Start-Knopf und Farb-Knöpfe nachziehen – ein ganzes Neuschreiben würde das Ziehen am Schieber
// und den Fokus abbrechen
function zrLeisteTag() {
  if (typeof $ !== 'function') return;
  const text = zrLeisteDatum(), d = $('#zr-datum'), r = $('#zr-schieber'), b = $('#zr-start');
  if (d) d.textContent = text;
  if (r) { if (Number(r.value) !== zr.tag) r.value = String(zr.tag); if (typeof r.setAttribute === 'function') r.setAttribute('aria-valuetext', text); }
  if (b) b.textContent = zr.laeuft ? '⏸ Pause' : '▶ Start';
  for (const [id, an] of [['#zr-farbe-menge', zr.art !== 'was'], ['#zr-farbe-was', zr.art === 'was']]) {
    const k = $(id); if (!k) continue;
    k.className = 'klein zr-farbe' + (an ? ' aktiv' : '');
    if (typeof k.setAttribute === 'function') k.setAttribute('aria-pressed', String(an));
  }
}
// Hinweis über der Potenzial-Tabelle, nur wenn Zeitraffer-Jahr und Potenzial-Jahr verschieden sind (E19)
function zrHinweis() {
  const el = typeof $ === 'function' ? $('#zr-hinweis') : null; if (!el) return;
  const pj = typeof potLetzt !== 'undefined' && potLetzt ? Number(potLetzt.jahr) : null;
  const an = zr.an && Number.isInteger(zr.jahr) && Number.isInteger(pj) && zr.jahr !== pj;
  el.textContent = an ? `Die Karte zeigt gerade den Zeitraffer ${zr.jahr} – die Tabelle gilt für ${pj}` : '';
  el.hidden = !an;
}

// ---------- Takt ----------
function zrUhrAus() { if (zr.uhr != null) clearInterval(zr.uhr); zr.uhr = null; }
function zrPause() { zr.laeuft = false; zrUhrAus(); }
function zrGrenze(i) { return Math.min(ZR.tage - 1, Math.max(0, i)); }
// Ein Takt alle ZR.takt_ms (höchstens 4 Bilder je Sekunde, E20): Tempo in Tagen je Sekunde, Bruchteile aufsummiert; hält am 30.9.
function zrTakt() {
  if (!zr.an || !zr.laeuft) return;
  zr.rest += zr.tempo * ZR.takt_ms / 1000;
  const ganz = Math.floor(zr.rest);
  if (ganz < 1) return;
  zr.rest -= ganz;
  zr.tag = zrGrenze(zr.tag + ganz);
  const ende = zr.tag >= ZR.tage - 1;
  if (ende) { zrPause(); zr.rest = 0; }
  zrZeichnen(); zrLeisteTag();
}
// Start/Pause: am 30.9. angehalten → Start beginnt wieder am 1.3. Während des Ladens kein Start (nie mit altem Rechen-Kontext).
function zrStartPause() {
  if (!zr.an || (zr.laden && !zr.laeuft)) return;
  if (zr.laeuft) zrPause();
  else {
    if (zr.tag >= ZR.tage - 1) { zr.tag = 0; zrZeichnen(); }
    zr.rest = 0; zr.laeuft = true; zrUhrAus();
    zr.uhr = setInterval(zrTakt, ZR.takt_ms);
  }
  zrLeisteTag();
}
// ◀ / ▶: einen Tag zurück bzw. vor (hält an)
function zrSchritt(d) {
  const n = Number(d);
  if (!zr.an || !Number.isFinite(n)) return;
  zrPause(); zr.rest = 0; zr.tag = zrGrenze(zr.tag + Math.round(n));
  zrZeichnen(); zrLeisteTag();
}
// Schieber: Ziehen hält an und zeigt den Tag sofort
function zrSchieben(v) {
  const i = Math.round(Number(v));
  if (!zr.an || !Number.isFinite(i)) return;
  zrPause(); zr.rest = 0; zr.tag = zrGrenze(i);
  zrZeichnen(); zrLeisteTag();
}
function zrTempo(v) { const t = Number(v); if (ZR.tempo.includes(t)) zr.tempo = t; }
function zrFarbe(art) {
  if (!zr.an || (art !== 'menge' && art !== 'was')) return;
  zr.art = art; zr.legende = '';
  zrZeichnen(true); zrLeisteTag();
}
// Jahr in der Leiste (2015 bis heute): beendet den Zeitraffer nicht, Starttag des Jahres (Spec 6.2, 6.8)
function zrJahr(v) {
  const J = Number(v), jetzt = Number(heute().slice(0, 4));
  if (!zr.an || !Number.isInteger(J) || J < ZR_JAHR_AB || J > jetzt) return Promise.resolve();
  zrPause(); zr.rest = 0; zr.tag = zrStarttag(J, heute());
  return zrLaden(J);
}
// „✕ Ende“ (wiederherstellen = true: Karte, Kulturfarben und Legende des Potenzials neu) bzw. Seiten-, Standplatz- oder
// Potenzial-Jahr-Wechsel (false: die Seite zeichnet ohnehin neu). Takt aus, eigene Ebene weg, Leiste versteckt, Hinweis leer.
// Neu gezeichnet wird nur, wenn schon umgefärbt wurde (Rechen-Kontext da oder Potenzial-Ebene ausgeblendet); die gewählte
// Fläche bleibt gewählt. → true, wenn der Zeitraffer offen war
function zrBeenden(wiederherstellen = true) {
  const war = zr.an, umgefaerbt = zr.k != null || zr.potWeg;
  const gewN = typeof feldGewaehlt !== 'undefined' ? feldGewaehlt?.n ?? null : null;
  zr.lauf++; zrPause();
  zr.ebene?.remove();
  Object.assign(zr, { an: false, ebene: null, lagen: null, potWeg: false, felder: [], je: new Map(), plaene: new Map(), k: null,
    stile: new Map(), laden: false, meldung: '', legende: '', weideListe: false,
    weideSenden: zr.weideSenden?.zustand === 'laeuft' ? zr.weideSenden : null });   // Sende-Satz leer (A5, K2/W3), laufende Sendung bleibt gesperrt (N1)
  if (typeof $ === 'function') {
    const el = $('#zeitraffer'); if (el) { el.hidden = true; el.innerHTML = ''; }
    const wl = $('#zr-weide-liste'); if (wl) { wl.hidden = true; wl.textContent = ''; }
    zrWeideListeStand = null; zrWeideListeQuelle = null;
    const h = $('#zr-hinweis'); if (h) { h.hidden = true; h.textContent = ''; }
  }
  if (wiederherstellen && war && umgefaerbt && typeof felderNeuZeichnen === 'function') {
    felderNeuZeichnen();
    const lage = gewN && typeof feldLagen !== 'undefined' ? feldLagen.get(gewN) : null;
    if (lage && typeof feldWaehlen === 'function') feldWaehlen(lage, gewN);
  } else if (wiederherstellen && war) {
    // noch nicht umgefärbt: nur die Legende des Potenzials zurück (der Zeitraffer hatte sie schon ersetzt)
    const pl = typeof potLetzt !== 'undefined' ? potLetzt : null;
    if (pl?.felder?.flaechen && typeof feldLegende === 'function') feldLegende(pl.felder.flaechen);
  }
  return war;
}
// App in den Hintergrund → Pause; läuft nicht von selbst weiter (Spec 6.2). Nur wenn es ein document gibt (Tests ohne DOM).
if (typeof document !== 'undefined' && document && typeof document.addEventListener === 'function') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && zr.laeuft) { zrPause(); zrLeisteTag(); }
  });
}
