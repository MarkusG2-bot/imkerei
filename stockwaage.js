// Stockwaage: Verbindung zum Stockwaage-Server (Projekt Claud_Work/Stockwaage, server/server.js)
// • Waage einrichten (Kopplungscode, Einrichtungs-WLAN am Master) und Stand verbinden (Fortschritt, Bluetooth-Abholung)
// • Stand: Völker mit Gewicht, Zuordnung Waagen-Nummer ↔ Volk der Stockführung, Standplatz, Ereignisse, Befehle
// • Ereignis-Videos der Übersichts- und Fluglochkamera (▶ beim Ereignis und beim Volk)
// • Einstellungen: Varroa-Aufnahme (Serie/durchgehend), Schwarmvorhersage über den Summton (Empfindlichkeit, Dauerbetrieb)
// • Mess-/Sendetakt (mit Grenze der Sendezeit), Waage kalibrieren mit Prüfgewicht, Firmware-Update
// • Verlauf je Volk, Waagen-Karte in der Stockkarte, Ereignis → Stockführung, Push-Meldungen
// • Arbeitszeit-Start → Bearbeitungsmodus am Stand; NFC-Aufkleber am Stand → Arbeitszeit; gemessene Zunahme im Trachtpotenzial
// • Konten mit Benutzername, Daten teilen (Einwilligungen je Stufe), Karte der Stände, Konto, Betreiber-Seite
// Wird vor app.js geladen und nutzt dessen Hilfsfunktionen erst zur Laufzeit.
// Server-Adresse und Anmeldung liegen bewusst NICHT in db (nicht in der JSON-Sicherung), sondern eigen im Browser.
// Zuordnungen liegen in db (sind Teil der Imkerei-Daten): volk.waage = {stand, nr}, standort.waageStand.

const SW_KONTO = 'imkerei-stockwaage';
let swAnsicht = 'liste', swStaende = null, swFehler = '', swSchloss = null, swEin = null, swVerb = null, swTimer = null;
let swStandAktiv = null, swStandDaten = null, swVolkAktiv = null, swVolkTage = 30, swVolkDaten = null;
const SW_ARTEN = { 1: 'Schwarm', 2: 'Bewegung', 3: 'Umsturz', 4: 'Räuberei-Verdacht', 5: 'Slave fehlt', 6: 'Akku', 7: 'Lastabwurf',
  8: 'Gewichtssprung (Eingriff?)', 9: 'Brut-Temperatur', 10: 'Volk still', 11: 'Diebstahl (Waage leer)', 12: 'Eingriff erkannt',
  13: 'Flugbeginn ungewöhnlich', 14: 'Tageszunahme ungewöhnlich', 15: 'Nachtabnahme ungewöhnlich', 16: 'Innentemperatur ungewöhnlich',
  17: 'Summen ungewöhnlich', 18: 'Funk-Knoten fehlt', 19: 'Speicherkarte fast voll', 20: 'Schwarmstimmung (Summton)',
  21: 'Hornisse am Flugloch', 22: 'Wintertraube am Rand – Futter prüfen', 23: 'Futter wird knapp', 24: 'Flugbienen-Verlust',
  25: 'Summen-Muster verändert', 26: 'Akku Rähmchen-Modul schwach', 27: 'Flugloch verengt', 28: 'Flugloch wieder geöffnet',
  29: 'Flugloch-Schieber blockiert', 30: 'Räuberei (Kamera)', 31: 'Hitze im Stock', 32: 'Traube am Wabenende – Futter prüfen',
  33: 'Gefüttert – Flugloch verengt', 34: 'Schieber-Position korrigiert', 35: 'Schieberstellung passt nicht zur Kamera',
  36: 'Waage fehlt – Diebstahl?', 37: 'Waldtracht erkannt', 38: 'Waldtracht zu Ende', 39: 'Zementhonig-Verdacht' };
// Name einer Meldung: bei Art 37 zählt der Name des Servers (Linde-Treffer: „… – evtl. Linde (Vorjahr), bitte prüfen“, Plan 2026-11-29 Punkt 5)
function swArtName(e) {
  return e.art === 37 && typeof e.artname === 'string' && e.artname ? e.artname : SW_ARTEN[e.art] || e.artname || '';
}
const SW_BLE = { dienst: '5f6d0001-5a3c-4b8e-9c1a-7c2d3e4f5a6b', info: '5f6d0002-5a3c-4b8e-9c1a-7c2d3e4f5a6b', anfrage: '5f6d0003-5a3c-4b8e-9c1a-7c2d3e4f5a6b',
  daten: '5f6d0004-5a3c-4b8e-9c1a-7c2d3e4f5a6b', status: '5f6d0005-5a3c-4b8e-9c1a-7c2d3e4f5a6b', best: '5f6d0006-5a3c-4b8e-9c1a-7c2d3e4f5a6b' };

const swKonto = () => { try { return JSON.parse(localStorage.getItem(SW_KONTO)) || {}; } catch { return {}; } };
const swKontoSetzen = k => localStorage.setItem(SW_KONTO, JSON.stringify(k));

// Wert sicher in ein onclick="…" (oder anderes on…-Attribut) setzen: als JS-Zeichenkette in '…', alles außer Buchstaben, Ziffern
// und „ .:/_-“ als \uXXXX. Dann bleibt nichts, was das Attribut (" & < >) oder die Zeichenkette (' \ Zeilenumbruch) beenden kann.
// esc() reicht dort nicht: der Browser macht aus &#39; vor dem Ausführen wieder ein '. Zahlen statt dessen mit Number() (F-37).
function jsText(w) { return `'${String(w ?? '').replace(/[^\w .:\/-]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'))}'`; }
// Zustand des Kontos am Server: aktiv, wartet (auf die Freischaltung durch den Betreiber) oder loeschung. Älterer Server ohne Feld: aktiv.
function swZustand() { return swKonto().konto?.zustand || 'aktiv'; }
function swZustandMerken(zustand) { const k = swKonto(); if (k.token && k.konto?.zustand !== zustand) swKontoSetzen({ ...k, konto: { ...(k.konto || {}), zustand } }); }
// Unix-Sekunden → 15.12.2026
const swTag = unix => Number(unix) > 0 ? new Date(Number(unix) * 1000).toLocaleDateString('de-AT', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '';
const swWartenText = s => { const m = Math.max(1, Math.ceil(Number(s) / 60)); return `Zu viele Versuche – bitte in ${m} ${m === 1 ? 'Minute' : 'Minuten'} wieder.`; };
// Sätze für Kurzwörter des Servers, falls er keinen eigenen Satz (text) mitschickt
const SW_FEHLER_TEXT = {
  freischaltung: 'Dein Konto wartet auf die Freischaltung durch den Betreiber.',
  archiv: 'Dieser Stand ist ein Archiv – nur zum Ansehen.',
  passwort: 'Passwort falsch.',
  schon_gekoppelt: 'Diese Waage ist schon an einem Stand gekoppelt – für einen neuen Master am Stand „Master neu koppeln“ nehmen.',
  grenze: 'Eine Grenze am Server ist erreicht – bitte später noch einmal oder den Betreiber fragen.',
  platz: 'Am Server ist gerade kein Platz mehr frei – bitte später noch einmal.',
  zurueckstufen: 'Eine ältere Firmware kann nur der Betreiber einspielen.',
};
// Diese Antworten sind kein Fehler der Eingabe: ruhiger gelber Hinweis statt roter Zeile, angemeldet bleiben
const SW_RUHIG = ['freischaltung', 'loeschung', 'warten', 'archiv'];
function swFehlerText(status, j) {
  if (typeof j.text === 'string' && j.text) return j.text;
  if (j.fehler === 'warten' && Number(j.warten_s) > 0) return swWartenText(j.warten_s);
  if (typeof j.fehler === 'string' && Object.hasOwn(SW_FEHLER_TEXT, j.fehler)) return SW_FEHLER_TEXT[j.fehler];
  return j.fehler || `Server antwortet ${status}`;
}

async function swAbruf(pfad, opt = {}) {
  const k = swKonto(), h = { 'Content-Type': 'application/json', ...(opt.kopf || {}) };
  if (k.token) h.Authorization = 'Bearer ' + k.token;
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 20000);
  let r;
  try { r = await fetch(k.server + pfad, { ...opt, headers: h, signal: ctl.signal }); }
  catch { throw new Error('Server nicht erreichbar – Internet am Handy? Läuft der Server am PC?'); }
  finally { clearTimeout(t); }
  const j = await r.json().catch(() => ({}));
  if (r.status === 401 && pfad !== '/api/anmelden') { swKontoSetzen({ server: k.server, benutzer: k.benutzer }); throw new Error('Anmeldung abgelaufen – bitte neu anmelden.'); }
  // 402: Stufe reicht nicht (Schloss, kein Abmelden) bzw. eigener Server im Einrichtungs-Modus (gelber Hinweis, Stufe bleibt)
  if (r.status === 402 && j.fehler === 'stufe') {
    stufeMerken({ jetzt: j.jetzt, lizenz: stufeStand().lizenz ?? null });   // 402: nur die Stufe des Servers, kein altes bis/quelle
    throw Object.assign(new Error('Diese Funktion braucht die Stufe ' + stufeName(j.noetig) + '.'), { stufe: j.noetig });
  }
  if (r.status === 402 && j.fehler === 'lizenz') throw Object.assign(new Error(j.text || 'Eigener Server: noch in der Einrichtung.'), { stufe: 'lizenz' });
  // 403 freischaltung: Konto wartet auf den Betreiber – merken (Konto-Seite zeigt es), nicht abmelden
  if (r.status === 403 && j.fehler === 'freischaltung') swZustandMerken('wartet');
  // Server hat die Sitzung beendet (z. B. 5-mal falsches Passwort beim Neu-Koppeln) → hier auch abmelden
  if (j.abgemeldet === true) swKontoSetzen({ server: k.server, benutzer: k.benutzer });
  // status und fehler mitgeben: Aufrufer erkennen Fälle am Feld (z. B. 403 fehler „freigabe“ mit Satz in text), nicht am Text
  if (!r.ok || !j.ok) throw Object.assign(new Error(swFehlerText(r.status, j)), { status: r.status, fehler: j.fehler ?? null,
    warten_s: Number(j.warten_s) > 0 ? Number(j.warten_s) : null, loeschung_am: Number(j.loeschung_am) > 0 ? Number(j.loeschung_am) : null });
  return j;
}

function swStopp() { clearInterval(swTimer); swTimer = null; }
// Läuft nur, solange die Seite Stockwaage offen ist
function swAlle(ms, fn) {
  swStopp();
  swTimer = setInterval(() => { if (ansicht !== 'stockwaage') return swStopp(); fn(); }, ms);
}
const swVor = ms => { if (!ms) return 'nie'; const m = Math.round((Date.now() - ms) / 6e4); return m < 1 ? 'gerade eben' : m < 60 ? `vor ${m} min` : m < 1440 ? `vor ${Math.round(m / 60)} h` : `vor ${Math.round(m / 1440)} Tagen`; };
const swName = s => esc(s.name || 'Stand ' + s.stand);
const swZurueck = (wohin = 'liste') => `<button onclick="swAnsicht=${jsText(wohin)};swStaende=null;render()">← Zurück</button>`;
const swDatum = unix => new Date(unix * 1000).toISOString();
const swVolkVon = (stand, nr) => db.voelker.find(v => v.waage?.stand === stand && v.waage?.nr === nr);
// Archiv-Stand (Server ab Aufgabe 4): alte Daten nach einem Besitzerwechsel, ohne Gerät, nur zum Ansehen. Älterer Server ohne Feld: kein Archiv.
function swNurLesen(stand) { return !!(swStaende || []).find(x => x.stand === stand)?.archiv; }
const swArchivText = s => `Archiv – nur zum Ansehen${swTag(s.archiv_bis) ? ' · Messwerte bis ' + swTag(s.archiv_bis) : ''}`;

// ---------- Seite ----------
function zeigeStockwaage() {
  const k = swKonto();
  if (!k.token) return swKontoSeite();                               // ohne Anmeldung: Konto & Stufe (anmelden oder registrieren)
  if (swAnsicht === 'einrichten') return swEinrichtenSeite();
  if (swAnsicht === 'holen') return swHolenSeite();
  if (swAnsicht === 'verbinden') return swVerbindenSeite();
  if (swAnsicht === 'stand') return swStandSeite();
  if (swAnsicht === 'volk') return swVolkSeite();
  if (swAnsicht === 'kalib') return swKalibSeite();
  if (swAnsicht === 'fuettern') return fuStandSeite();
  if (swAnsicht === 'teilen') return swTeilenSeite();
  if (swAnsicht === 'karte') return swKarteSeite();
  if (swAnsicht === 'konto') return swKontoSeite();
  if (swAnsicht === 'betrieb') return swBetriebSeite();
  if (swAnsicht === 'meldungen') return swMeldungenSeite();
  swStopp();
  // Waage einrichten bleibt frei (Koppeln → 1 Jahr Max); Stände und Meldungen brauchen Waage, die Karte Pro
  const stand = swStufeFrei('waage');
  main().innerHTML = kopf('Stockwaage', `<button class="haupt" onclick="swEinrichtenStart()">＋ Waage einrichten</button>
      <button onclick="swHolenStart()">📷 Waage hinzufügen</button>
      ${swStufeKnopf('waage', 'Stand verbinden: Fortschritt der Waage und Abholen per Bluetooth', '📶 Stand verbinden', 'swVerbindenStart()')}${swStufeKnopf('waage', 'Meldungen der Waage aufs Handy und Zusammenfassung', '🔔 Meldungen', "swZus=null;swSeite('meldungen')")}
      <button onclick="swSeite('teilen')">🔒 Daten teilen</button>${swStufeKnopf('pro', 'Karte der Stände anderer Teilnehmer', '🗺 Karte', "swSeite('karte')")}
      <button onclick="swSeite('konto')">👤 Konto &amp; Stufe</button>${k.konto?.rolle === 'betreiber' ? `<button onclick="swSeite('betrieb')">🛠 Betrieb</button>` : ''}`) +
    swAblaufLeiste() + swFehlerZeile() +
    (swStaende == null ? '<p class="leise">Lade …</p>' : swStaende.length === 0
      ? (swSchloss === 'freischaltung' ? '' : '<div class="karte">Noch keine Waage eingerichtet. Mit „＋ Waage einrichten“ beginnen – oder eine fertig eingerichtete Waage mit „📷 Waage hinzufügen“ (Etikett scannen) übernehmen.</div>')
      : `<div class="raster">${swStaende.map(s => `<div class="karte" style="cursor:pointer" onclick="${stand ? `swStandOeffnen(${jsText(s.stand)})` : swHinweisAufruf('waage', 'Stand mit Gewicht, Ereignissen, Videos und Befehlen')}"><h4>${swName(s)}${s.archiv ? ' ' + marke('Archiv') : ''}${stand ? '' : ' ' + swSchlossMarke('waage')}</h4>
          <div class="klein-t leise">Stand ${esc(s.stand)}${s.firmware ? ' · Firmware ' + esc(s.firmware) : ''}</div>
          ${s.archiv ? `<div class="klein-t leise" style="margin-top:4px">${swArchivText(s)}</div>` : ''}
          ${s.hinweis ? `<div class="klein-t" style="margin-top:4px">📝 ${esc(s.hinweis)}</div>` : ''}${s.ohne_master && !s.archiv ? `<div class="klein-t rot-t" style="margin-top:4px">⚠ ${SW_OHNE_MASTER}</div>` : ''}
          ${s.archiv ? '' : `<div style="margin-top:6px">Funk: <b>${swVor(s.letzter_funk)}</b> · hochgeladen: <b>${swVor(s.letzter_upload)}</b></div>`}
          <div class="klein-t">${zahl(s.messungen)} Messwerte von ${esc(s.voelker)} ${s.voelker === 1 ? 'Volk' : 'Völkern'}${s.letzte_messung ? ' · jüngster ' + fmtD(swDatum(s.letzte_messung).slice(0, 10)) : ''}</div>
        </div>`).join('')}</div>`) +
    `<p class="leise klein-t" style="margin-top:16px">Server: ${esc(k.server)}${k.konto ? ' · angemeldet als ' + esc(k.konto.benutzer) : ''} · <a href="#" onclick="swAbmelden();return false">abmelden</a>
      · <a href="${esc(k.server)}/markieren" target="_blank" rel="noopener">Varroa-Bilder markieren</a></p>`;
  if (swStaende == null) swLaden();
}
async function swLaden() {
  try {
    // Konto (Anmeldung aus 1.1) und Stufe höchstens stündlich neu; solange das Konto wartet, jedes Mal (Freischaltung gleich sehen)
    if (!swKonto().konto || !stufeFrisch() || swZustand() === 'wartet') {
      const j = await swAbruf('/api/app/ich');
      swKontoSetzen({ ...swKonto(), konto: j.konto || swKonto().konto }); stufeMerken(j.stufe, j.lizenz);
    }
    swStaende = swBleMerken((await swAbruf('/api/app/staende')).staende); swFehler = ''; swSchloss = null;
    swErntePruefen(swStaende);                                      // Trachtende → Aufgabe „Ernte prüfen“ (einmal je Stand und Trachtende)
  }
  catch (e) { swStaende = swStaende || []; swFehlerVon(e); }
  if (ansicht === 'stockwaage') render();
}

// ---------- Waage hinzufügen: Etikett scannen oder Code eintippen (Stockwaage Spec E2, 3.3) ----------
// Auf dem Etikett steht der QR-Code „SWG1;<Nummer>;<Nachweis>“ (Nachweis 16 Zeichen Base32, darunter lesbar ABCD-EFGH-…).
// Der Server prüft den Nachweis; ist die Waage ein eingerichteter Master ohne Kunde, gehört ihr Stand danach diesem Konto.
// Der Nachweis bleibt nur im Speicher dieser Seite (nie in localStorage, nie in db). jsQR wird erst beim Antippen von „Kamera“ geladen.
const SW_JSQR = 'https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.min.js';
const SW_OHNE_MASTER = 'Kein Master – Ersatz beim Betreiber einrichten lassen oder eine Waage dieses Stands als Master koppeln.';
// Texte der Spec-Tabelle 3.3 wörtlich; Schlüssel = art der Antwort bzw. Status (403/409/429)
const SW_HOLEN_TEXT = {
  geholt: nr => `Waage ${nr} ist jetzt dein Stand.`,
  schon_deins: 'Die Waage gehört dir schon.',
  knoten: 'Das ist ein Knoten (Rähmchen). Er gehört zum Stand seines Masters und wird dort angelernt. Hier ist nichts zu tun.',
  kein_master: 'Diese Waage ist kein eingerichteter Master. Ist sie ein Slave, gehört sie zum Stand ihres Masters und wird dort angelernt. Soll sie Master werden, bitte den Betreiber fragen.',
  nicht_fertig: 'Diese Waage ist noch nicht fertig eingerichtet – bitte den Betreiber fragen.',
  kamera: 'Das ist eine Kamera. Sie gehört zu der Waage, an der sie hängt. Hier ist nichts zu tun.', // Stockwaage E3, Spec 3.7
  409: 'Diese Waage gehört einem anderen Konto – bitte den Betreiber fragen.',
  403: 'Code stimmt nicht.',
  429: 'Zu viele Versuche – bitte 10 Minuten warten.',
};
let swHolen = null;     // { modus: 'wahl'|'kamera'|'tippen', nummer, nachweis, hinweis, laeuft, ergebnis, strom, timer, startet, leinwand }
// wie der Server (master_pc.js holenEingabe): Leerzeichen und Bindestriche weg, groß
const swHolenSauber = x => typeof x === 'string' ? x.replace(/[\s-]/g, '').toUpperCase() : '';
// QR-Inhalt vom Etikett → { nummer: 'W-0001', nachweis } oder null
function swQrLesen(text) {
  const m = /^SWG1;([WKRC])(\d{4});([A-Z2-7]{16})$/.exec(swHolenSauber(text));
  return m ? { nummer: `${m[1]}-${m[2]}`, nachweis: m[3] } : null;
}
// Eingetippt: Nummer und Nachweis; der ganze QR-Text (Zwischenablage) in einem Feld geht auch, das andere ist dann leer oder passt
function swEingabeLesen(nummer, nachweis) {
  let n = swHolenSauber(nummer), w = swHolenSauber(nachweis);
  const qr = t => { const m = /^SWG1;([^;]*);([^;]*)$/.exec(t); return m ? { n: m[1], w: m[2] } : null; };
  const qn = qr(n), qw = qr(w);
  if (qn && qw) return null;
  if (qw) { if (n && n !== qw.n) return null; n = qw.n; w = qw.w; }
  else if (qn) { if (w && w !== qn.w) return null; n = qn.n; w = qn.w; }
  const m = /^([WKRC])(\d{4})$/.exec(n);
  return m && /^[A-Z2-7]{16}$/.test(w) ? { nummer: `${m[1]}-${m[2]}`, nachweis: w } : null;
}
const swKameraDa = () => typeof navigator !== 'undefined' && typeof navigator.mediaDevices?.getUserMedia === 'function';
const swHolenNeu = () => ({ modus: swKameraDa() ? 'wahl' : 'tippen', nummer: '', nachweis: '', hinweis: '', laeuft: false, ergebnis: null, strom: null, timer: null, startet: false });

function swHolenStart() {
  swKameraAus();
  swHolen = swHolenNeu(); swAnsicht = 'holen'; swFehler = ''; swSchloss = null; swStopp(); render();
}
function swHolenZu() { swKameraAus(); swHolen = null; swAnsicht = 'liste'; swStaende = null; render(); }
function swHolenZumStand(stand) { swKameraAus(); swHolen = null; swStandOeffnen(stand); }   // Stände-Liste bleibt (Name, Notiz)
function swHolenModus(modus) { if (!swHolen) return; swKameraAus(); swHolen.modus = modus; swHolen.hinweis = ''; render(); }
function swHolenAbbrechen() { swHolenModus(swKameraDa() ? 'wahl' : 'tippen'); }
// Kamera aus: Bildprüfung anhalten, alle Spuren stoppen (sonst bleibt die Kamera-Anzeige am Handy an)
function swKameraAus() {
  const h = swHolen;
  if (!h) return;
  clearInterval(h.timer); h.timer = null;
  if (h.strom) { for (const t of h.strom.getTracks()) { try { t.stop(); } catch {} } h.strom = null; }
  const v = $('#sw-holen-video');
  if (v) v.srcObject = null;
}
// Kamerabild an das (nach jedem render neue) Video-Element hängen
function swHolenVideo() {
  const h = swHolen, v = $('#sw-holen-video');
  if (!h?.strom || !v || v.srcObject === h.strom) return;
  v.srcObject = h.strom;
  try { v.play?.()?.catch?.(() => {}); } catch {}
}
// Nur ein offener Start je Holen (h.startet): „Kamera“ während eines laufenden Starts zeigt nur wieder die Kamera-Karte, der laufende
// Start hängt das Bild an, wenn er fertig ist – sonst blieb bei Kamera → Abbrechen → Kamera ein zweiter Strom offen.
async function swHolenKamera() {
  const h = swHolen;
  if (!h || h.laeuft || h.strom) return;
  h.modus = 'kamera'; h.hinweis = ''; h.ergebnis = null;
  if (h.startet) return render();
  h.startet = true; render();                                        // erst merken, dann zeichnen (swHolenSeite prüft h.startet)
  const zumTippen = text => { if (swHolen === h) { h.modus = 'tippen'; h.hinweis = text; render(); } };
  let strom;
  try {
    try {
      await ladeSkript(SW_JSQR);
      if (typeof globalThis.jsQR !== 'function') throw new Error('jsQR fehlt');
    } catch { return zumTippen('Die Kamera-Erkennung konnte nicht geladen werden (kein Internet?) – bitte den Code eintippen.'); }
    try { strom = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }); }
    catch { return h.modus === 'kamera' ? zumTippen('Keine Kamera oder keine Erlaubnis – bitte den Code eintippen.') : undefined; }
  } finally { h.startet = false; }
  // inzwischen abgebrochen, neues Holen, Seite verlassen oder schon ein Strom da → diese Kamera gleich wieder aus
  if (swHolen !== h || h.modus !== 'kamera' || h.strom || ansicht !== 'stockwaage' || swAnsicht !== 'holen') {
    for (const t of strom.getTracks()) { try { t.stop(); } catch {} }
    return;
  }
  clearInterval(h.timer);
  h.strom = strom; render(); swHolenVideo();
  h.timer = setInterval(swHolenBild, 250);                           // etwa 4 Bilder je Sekunde prüfen
}
// Ein Bild prüfen: verkleinert (höchstens 640 px breit) in ein canvas, jsQR sucht den Code
async function swHolenBild() {
  const h = swHolen;
  if (!h?.strom) return;
  if (ansicht !== 'stockwaage' || swAnsicht !== 'holen') return swKameraAus();
  if (h.laeuft) return;
  const v = $('#sw-holen-video');
  if (!v || !(v.readyState >= 2) || !v.videoWidth) return;
  const f = Math.min(1, 640 / v.videoWidth), b = Math.round(v.videoWidth * f), hoe = Math.round(v.videoHeight * f);
  const c = h.leinwand || (h.leinwand = document.createElement('canvas'));
  c.width = b; c.height = hoe;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(v, 0, 0, b, hoe);
  const r = globalThis.jsQR(g.getImageData(0, 0, b, hoe).data, b, hoe, { inversionAttempts: 'dontInvert' });
  if (!r?.data) return;
  const d = swQrLesen(r.data);
  if (!d) { const i = $('#sw-holen-info'); if (i) i.textContent = 'Kein Stockwaage-Etikett erkannt – den QR-Code auf dem Etikett der Waage zeigen.'; return; }
  swKameraAus();
  h.modus = swKameraDa() ? 'wahl' : 'tippen';
  return swHolenSenden(d);
}
function swHolenTippen() {
  const h = swHolen;
  if (!h) return;
  h.nummer = $('#sw-holen-nr')?.value || ''; h.nachweis = $('#sw-holen-nw')?.value || '';
  const d = swEingabeLesen(h.nummer, h.nachweis);
  if (!d) { h.hinweis = 'Nummer (z. B. W-0001) und Nachweis (16 Zeichen vom Etikett) prüfen.'; h.ergebnis = null; return render(); }
  return swHolenSenden(d);
}
async function swHolenSenden(daten) {
  const h = swHolen;
  if (!h || h.laeuft || !daten) return;                              // Doppelklick: nur ein Aufruf
  h.laeuft = true; h.ergebnis = null; h.hinweis = ''; render();
  let erg;
  try {
    const j = await swAbruf('/api/app/waage-holen', { method: 'POST', body: JSON.stringify({ nummer: daten.nummer, nachweis: daten.nachweis }) });
    const t = SW_HOLEN_TEXT[j.art];
    erg = { art: j.art, stand: j.stand || null, erfolg: j.art === 'geholt' || j.art === 'schon_deins',
      text: typeof t === 'function' ? t(daten.nummer) : t || 'Unerwartete Antwort vom Server.' };
    if (j.stand) {                                                   // Stände neu, damit Name und Notiz des Stands da sind
      try { swStaende = swBleMerken((await swAbruf('/api/app/staende')).staende); } catch { /* Liste lädt beim Zurückgehen neu */ }
    }
    if (j.art === 'geholt') {                                        // Waage mit Nachweis → evtl. Max-Jahr: Stufe gleich neu, nicht erst in 1 h
      try { const i = await swAbruf('/api/app/ich'); stufeMerken(i.stufe, i.lizenz); } catch { /* bleibt bis zum nächsten Auffrischen */ }
    }
  } catch (e) {                                                      // Freischaltung, Warten …: der Satz des Servers, ruhig
    const ruhig = SW_RUHIG.includes(e.fehler);
    erg = { art: null, stand: null, erfolg: false, ruhig, text: (ruhig ? '' : SW_HOLEN_TEXT[e.status]) || e.message };
  }
  h.laeuft = false; h.ergebnis = erg;
  if (erg.erfolg) { h.nummer = ''; h.nachweis = ''; }
  if (swHolen === h && ansicht === 'stockwaage') render();
}
function swHolenSeite() {
  if (!swHolen) swHolen = swHolenNeu();
  const h = swHolen, e = h.ergebnis, kamera = swKameraDa();
  // Kamera-Karte ohne Bild und ohne laufenden Start (Seite verlassen, Kamera gestoppt) → zurück zur Wahl bzw. zum Eintippen
  if (h.modus === 'kamera' && !h.strom && !h.startet) h.modus = kamera ? 'wahl' : 'tippen';
  const st = e?.stand ? (swStaende || []).find(x => x.stand === e.stand) || { stand: e.stand } : null;
  const ergebnis = !e ? '' : `<div class="karte" style="max-width:520px;margin-bottom:12px">
      <p ${e.erfolg ? 'style="color:var(--gruen)"' : e.art || e.ruhig ? '' : 'class="rot-t"'}><b>${e.erfolg ? '✓ ' : ''}${esc(e.text)}</b></p>
      ${st ? `<p><b>${swName(st)}</b> <span class="leise klein-t">Stand ${esc(st.stand)}</span></p>${st.hinweis ? `<p class="klein-t">📝 ${esc(st.hinweis)}</p>` : ''}
        ${st.ohne_master ? `<p class="klein-t rot-t">⚠ ${SW_OHNE_MASTER}</p>` : ''}` : ''}
      ${e.erfolg ? `<div class="zeile"><button class="haupt" onclick="swHolenZumStand(${jsText(e.stand)})">Zum Stand</button>
        <button onclick="swHolenStart()">Noch eine Waage hinzufügen</button></div>` : ''}</div>
    ${e.art === 'geholt' ? swVolkFrage(e.stand) : ''}`;
  const hinweis = h.hinweis ? `<p class="rot-t klein-t">${esc(h.hinweis)}</p>` : '';
  const tippen = `<div class="karte" style="max-width:520px">
      <h4>⌨ Code eintippen</h4>
      <div class="klein-t leise">Steht auf dem Etikett der Waage: Nummer und darunter der Nachweis (16 Zeichen). Leerzeichen und Bindestriche sind egal.</div>
      <label>Nummer<input id="sw-holen-nr" value="${esc(h.nummer)}" placeholder="W-0001" autocomplete="off" autocapitalize="characters" spellcheck="false"></label>
      <label>Nachweis<input id="sw-holen-nw" value="${esc(h.nachweis)}" placeholder="ABCD-EFGH-JKLM-NPQR" autocomplete="off" autocapitalize="characters" spellcheck="false"></label>
      ${hinweis}
      <div class="zeile" style="margin-top:10px"><button class="haupt" onclick="swHolenTippen()" ${h.laeuft ? 'disabled' : ''}>Waage holen</button>
        ${kamera ? '<button onclick="swHolenKamera()">📷 Kamera</button>' : ''}</div></div>`;
  const wahl = `<div class="karte" style="max-width:520px">
      <p>Den QR-Code auf dem Etikett der Waage scannen. Geht die Kamera nicht, den Code vom Etikett eintippen.</p>
      ${hinweis}
      <div class="zeile"><button class="haupt" onclick="swHolenKamera()" ${h.laeuft ? 'disabled' : ''}>📷 Kamera</button>
        <button onclick="swHolenModus('tippen')">⌨ Code eintippen</button></div></div>`;
  const kameraKarte = `<div class="karte" style="max-width:520px">
      <video id="sw-holen-video" autoplay muted playsinline style="width:100%;max-height:60vh;background:#000;border-radius:6px"></video>
      <p id="sw-holen-info" class="klein-t leise">${h.strom ? 'QR-Code auf dem Etikett ins Bild halten …' : 'Kamera wird gestartet …'}</p>
      <div class="zeile"><button onclick="swHolenAbbrechen()">Abbrechen</button><button onclick="swHolenModus('tippen')">⌨ Code eintippen</button></div></div>`;
  const eingabe = e?.erfolg ? '' : h.laeuft ? '<p class="leise">Frage den Server …</p>'
    : h.modus === 'kamera' ? kameraKarte : h.modus === 'tippen' || !kamera ? tippen : wahl;
  main().innerHTML = kopf('📷 Waage hinzufügen', '<button onclick="swHolenZu()">← Zurück</button>') + ergebnis + eingabe;
  swHolenVideo();
}

// ---------- Volk-Frage: welches Volk steht auf Waage Nr. 1 (Master)? ----------
// Nach dem Holen und beim ersten Öffnen eines Stands, dessen Master noch keinem Volk zugeordnet ist. Einmal je Stand
// (db.einstellungen.swVolkGefragt[stand], gemerkt schon beim ersten Zeigen – Spec E2 3.3 „einmal“). Bis die App neu geladen
// wird, bleibt die Frage trotzdem stehen (swVolkJetzt), damit sie beim nächsten Zeichnen nicht verschwindet. Ohne aktive Völker keine Frage.
const swVolkJetzt = {};
function swVolkFrage(stand) {
  const aktiv = db.voelker.filter(v => v.status !== 'aufgelöst');
  if (!stand || swNurLesen(stand) || (db.einstellungen.swVolkGefragt?.[stand] && !swVolkJetzt[stand]) || swVolkVon(stand, 1) || !aktiv.length) return '';
  if (!swVolkJetzt[stand]) { swVolkJetzt[stand] = true; swVolkMerken(stand); speichern(); }
  return `<div class="karte" style="max-width:520px;margin:12px 0"><h4>Welches Volk steht auf dieser Waage?</h4>
    <div class="klein-t leise">Waage Nr. 1 (Master) dieses Stands. Weitere Waagen ordnest du am Stand unter „Völker“ zu.</div>
    <div class="zeile" style="margin-top:8px"><select onchange="swVolkAntwort(${jsText(stand)},this.value)"><option value="">– Volk wählen –</option>${aktiv
      .map(v => `<option value="${esc(v.id)}">${esc(v.name)}</option>`).join('')}</select>
      <button onclick="swVolkSpaeter(${jsText(stand)})">Später</button></div></div>`;
}
const swVolkMerken = stand => { (db.einstellungen.swVolkGefragt ||= {})[stand] = true; };
function swVolkAntwort(stand, volkId) { if (!volkId) return; delete swVolkJetzt[stand]; swVolkMerken(stand); swZuordnen(stand, 1, volkId); }
function swVolkSpaeter(stand) { delete swVolkJetzt[stand]; swVolkMerken(stand); speichern(); render(); }

// ---------- Stufe: Schlösser und Ablauf-Leiste (stufe.js liefert Stand, Namen und Hinweis) ----------
// Reicht die Stufe? Eigener Server: alles frei (Max für alle). Noch nie vom Server gehört (gerade angemeldet, noch nicht geladen):
// kein Schloss – der Server entscheidet ohnehin (402). Ohne stufe.js (Tests älterer Teile) frei.
function swStufeFrei(noetig) {
  if (typeof stufeStand !== 'function') return true;
  const s = stufeStand();
  if (s.lizenz) return true;
  if (!s.veraltet && !stufeGespeichert()) return true;
  return stufeDeckt(noetig, s.jetzt);
}
// Wie schloss(), aber ohne eigenes onclick – für Knöpfe und Kacheln, die selbst den Hinweis öffnen (sonst ginge er zweimal auf)
const swSchlossMarke = noetig => `<span class="schloss-marke">🔒 <span class="schloss">${stufeName(noetig)}</span></span>`;
const swHinweisAufruf = (noetig, was) => esc(`stufeHinweis(${JSON.stringify(noetig)},${JSON.stringify(was)})`);
// Knopf, der eine Stufe braucht: reicht sie nicht, trägt er das Schloss und erklärt die Wege, statt die Seite zu öffnen
function swStufeKnopf(noetig, was, inhalt, aufruf) {
  return swStufeFrei(noetig) ? `<button onclick="${aufruf}">${inhalt}</button>`
    : `<button title="Braucht die Stufe ${stufeName(noetig)}" onclick="${swHinweisAufruf(noetig, was)}">${inhalt} ${swSchlossMarke(noetig)}</button>`;
}
// 14 Tage vor Ablauf: Leiste oben, einmal je Tag (gemerkt in imkerei-stufe-leiste); bleibt stehen, bis man die Seite wechselt
const SW_LEISTE = 'imkerei-stufe-leiste';
let swLeiste = null;
const swAblaufText = s => `Deine Stufe ${stufeName(s.jetzt)} läuft am ${stufeDatum(s.bis)} ab`;
function swAblaufLeiste() {
  const s = stufeStand();
  if (!s.hinweis_ablauf || !stufeDatum(s.bis)) return '';
  if (swLeiste !== heute()) {
    let zuletzt = null;
    try { zuletzt = localStorage.getItem(SW_LEISTE); } catch { /* ohne Speicher: jedes Mal zeigen */ }
    if (zuletzt === heute()) return '';
    try { localStorage.setItem(SW_LEISTE, heute()); } catch { /* egal */ }
    swLeiste = heute();
  }
  return `<ul class="hinweise"><li>${esc(swAblaufText(s))} – <a href="#" onclick="swSeite('konto');return false">Konto &amp; Stufe</a></li></ul>`;
}
// Woher die Stufe kommt, in Worten
const SW_QUELLE = { probe: 'Probezeit', betreiber: 'vom Betreiber gesetzt', uebergang: 'vom Betreiber gesetzt', waage_jahr: '1 Jahr durch deine Waage', rueckfall: '' };
function swQuelleText(quelle, rueckfall) {
  const t = SW_QUELLE[quelle] || '';
  return !rueckfall ? t : t ? `${t} · dazu Waage ohne Ablauf` : 'Waage ohne Ablauf';
}

async function swAnmelden() {
  const server = $('#sw-server').value.trim().replace(/\/+$/, ''), pw = $('#sw-pw').value, benutzer = $('#sw-benutzer').value.trim();
  if (!/^https?:\/\//.test(server)) { swFehler = 'Server-Adresse beginnt mit https://'; swSchloss = null; return render(); }
  swKontoSetzen({ server, benutzer });
  try {
    const j = await swAbruf('/api/anmelden', { method: 'POST', body: JSON.stringify({ benutzer: benutzer || null, passwort: pw }) });
    swKontoSetzen({ server, benutzer, token: j.token, konto: j.konto }); swReg = null; swFehler = ''; swSchloss = null; swStaende = null;
    if (typeof satFlaechenVergessen === 'function') satFlaechenVergessen();   // Flächen-Antworten eines früheren Kontos nie weiter nutzen
    if (typeof satFremdeVergessen === 'function') satFremdeVergessen();       // gemerkte Satelliten-Stände anderer bzw. ohne Konto weg
    swAnsicht = swZustand() === 'wartet' ? 'konto' : 'liste';       // wartet auf die Freischaltung: gleich der Satz auf Konto & Stufe
    swPushHinweis = ''; swPushAnmelden().catch(() => {});            // vorhandenes Browser-Abo an die neue Anmeldung hängen (einmal)
  } catch (e) {
    swFehlerVon(e);
    // gebremst (429 warten): Minuten selbst aus warten_s; Konto in der Löschfrist (403 loeschung): Datum aus loeschung_am
    if (e.fehler === 'warten' && e.warten_s) swFehler = swWartenText(e.warten_s);
    if (e.fehler === 'loeschung' && e.loeschung_am) swFehler = `Dieses Konto wird am ${swTag(e.loeschung_am)} gelöscht. Der Betreiber kann es zurückholen.`;
  }
  render();
}
// Selbst registrieren (Server-Adresse aus dem Anmelde-Feld): Konto mit Probezeit, danach gleich angemeldet
// swReg: Eingaben fürs Neuzeichnen nach einem Fehler (Adresse, Benutzername, E-Mail – nie das Passwort)
let swReg = null;
async function swRegistrieren() {
  const server = $('#sw-server').value.trim().replace(/\/+$/, ''), benutzer = $('#sw-rb').value.trim(), email = $('#sw-re').value.trim(), pw = $('#sw-rpw').value;
  swReg = { server, benutzer, email };
  const fehler = t => { swFehler = t; swSchloss = null; render(); };
  if (!/^https?:\/\//.test(server)) return fehler('Server-Adresse beginnt mit https://');
  if (!benutzer) return fehler('Benutzername fehlt.');
  if (pw.length < 10) return fehler('Passwort: mindestens 10 Zeichen');
  if (!$('#sw-rn').checked || !$('#sw-rd').checked) return fehler('Bitte Nutzungsbedingungen und Datenschutz bestätigen');
  swKontoSetzen({ server, benutzer });                               // ohne Token: die Anfrage geht ohne Anmeldung
  try {
    const j = await swAbruf('/api/registrieren', { method: 'POST', body: JSON.stringify({ benutzer, email, passwort: pw, nutzung: true, datenschutz: true }) });
    // neuer Server: Konto wartet auf die Freischaltung durch den Betreiber (wartet:true bzw. konto.zustand)
    const wartet = j.wartet === true || j.konto?.zustand === 'wartet';
    swKontoSetzen({ server, benutzer, token: j.token, konto: wartet ? { ...(j.konto || {}), zustand: 'wartet' } : j.konto });
    if (typeof satFlaechenVergessen === 'function') satFlaechenVergessen();   // Flächen-Antworten eines früheren Kontos nie weiter nutzen
    if (typeof satFremdeVergessen === 'function') satFremdeVergessen();       // gemerkte Satelliten-Stände anderer bzw. ohne Konto weg
    // Stufe samt Lizenz (eigener Server) gleich aus ich – die Registrier-Antwort kennt keine Lizenz; geht das nicht, ihre Stufe
    try { const i = await swAbruf('/api/app/ich'); stufeMerken(i.stufe, i.lizenz); if (i.konto) swKontoSetzen({ ...swKonto(), konto: i.konto }); } catch { stufeMerken(j.stufe); }
    swReg = null; swFehler = ''; swSchloss = null; swStaende = null; swAnsicht = swZustand() === 'wartet' ? 'konto' : 'liste';
    swPushHinweis = ''; swPushAnmelden().catch(() => {});            // Browser-Abo eines früheren Kontos an diesem Handy → push_fremd → neu
  } catch (e) { swFehlerVon(e); }
  render();
}
// Beim Tippen der Server-Adresse: Registrieren zeigen und die Links der Häkchen auf diesen Server stellen
function swServerTippen(wert) {
  const srv = String(wert).trim().replace(/\/+$/, ''), reg = $('#sw-reg'), a = swAdresse(wert);
  if (reg) reg.hidden = !a;                                               // F4-N1: dieselbe Regel wie die Abfrage – nie der Text einer anderen Adresse
  const n = $('#sw-ln'), d = $('#sw-ld');
  if (n) n.href = srv + '/nutzungsbedingungen';
  if (d) d.href = srv + '/datenschutz';
  if (a) swRegKarteNeu(a);                                                // Text aus dem Merker dieser Adresse – Tippen fragt nie
}
// Plan 2026-11-29 kleine Funktionen (Spec 2.4): Probezeit und Registrierung aus /api/status (ohne Token, ohne eigene Kopfzeilen,
// höchstens einmal am Tag je Adresse). Merker imkerei-sw-probe = { "<Adresse>": { probe_tage, registrierung, t } }, höchstens 10 Adressen.
// Korrekturrunde 1: ein Tag gilt nur ein gemerktes „an“ mit gültiger Zahl; „aus“ und „unbekannt“ nur 5 Minuten (W2). Nach jedem
// Abruf 5 Minuten Ruhe je Adresse; ohne beschreibbaren Speicher bleibt der Merker im Arbeitsspeicher (K5).
const SW_PROBE_SPEICHER = 'imkerei-sw-probe', SW_PROBE_FRAGEN_MS = 864e5, SW_PROBE_GUELTIG_MS = 7 * 864e5, SW_PROBE_FRIST_MS = 5000,
  SW_PROBE_PAUSE_MS = 5 * 60e3, SW_PROBE_MAX = 10, SW_ADRESSE_MAX = 200;
const swProbePause = new Map(), swProbeLaeuft = new Set();             // Ruhe nach einem Abruf (bis Zeitpunkt) und laufende Abfragen – nur im Speicher
let swProbeRam = {};                                                     // Ersatz, wenn localStorage nicht schreibt
let swRegGezeigt = { srv: '', aus: false };                              // was die Karte #sw-reg gerade zeigt
// Server-Adresse für die Abfrage: http(s)://, höchstens 200 Zeichen, ohne Zugangsdaten, ohne ? und # (K3); sonst ''
function swAdresse(wert) {
  const a = String(wert ?? '').trim().replace(/\/+$/, '');
  if (a.length > SW_ADRESSE_MAX || !/^https?:\/\/[^\s/?#@]+(\/[^\s?#]*)?$/.test(a)) return '';
  if (typeof URL === 'function') {
    try { const u = new URL(a); if (!u.hostname || u.username || u.password || u.search || u.hash) return ''; } catch { return ''; }
  }
  return a;
}
// Ein Merker-Eintrag geprüft (K4): probe_tage ganze Zahl 0–365, registrierung true/false, sonst je null; t eine Zahl – sonst null
function swProbeEintrag(m) {
  if (!m || typeof m !== 'object' || typeof m.t !== 'number' || !Number.isFinite(m.t)) return null;
  const p = m.probe_tage, r = m.registrierung;
  return { probe_tage: Number.isInteger(p) && p >= 0 && p <= 365 ? p : null, registrierung: r === true || r === false ? r : null, t: m.t };
}
function swProbeAlle() {
  let o = {};
  try { const s = JSON.parse(localStorage.getItem(SW_PROBE_SPEICHER)); if (s && typeof s === 'object' && !Array.isArray(s)) o = s; } catch { o = {}; }
  const alle = { ...o };
  for (const [k, m] of Object.entries(swProbeRam)) if (!alle[k] || !(alle[k].t >= m.t)) alle[k] = m;   // der jüngere gilt
  return alle;
}
// Merker einer Adresse (geprüft) oder null (keiner, ungültig, älter als 7 Tage, t in der Zukunft)
function swProbeLesen(srv) {
  const m = srv ? swProbeEintrag(swProbeAlle()[srv]) : null;
  if (!m) return null;
  const alter = Date.now() - m.t;
  return alter >= 0 && alter <= SW_PROBE_GUELTIG_MS ? m : null;
}
function swProbeMerken(srv, j) {
  const jetzt = Date.now(), eintrag = swProbeEintrag({ probe_tage: j.probe_tage, registrierung: j.registrierung, t: jetzt });
  // Einträge mit Zeit in der Zukunft gelten nicht und fallen beim Merken heraus (K5); dann die jüngsten 10
  const alle = Object.entries({ ...swProbeAlle(), [srv]: eintrag }).map(([k, m]) => [k, swProbeEintrag(m)])
    .filter(([, m]) => m && m.t <= jetzt).sort((x, y) => y[1].t - x[1].t).slice(0, SW_PROBE_MAX);
  const neu = Object.fromEntries(alle);
  try { localStorage.setItem(SW_PROBE_SPEICHER, JSON.stringify(neu)); swProbeRam = {}; }
  catch { swProbeRam = neu; /* Speicher voll oder gesperrt: im Arbeitsspeicher merken */ }
}
// Wie lange ein Merker gilt: „an“ mit gültiger Zahl einen Tag, sonst („aus“, „unbekannt“) 5 Minuten (W2)
const swProbeGiltMs = m => (m.registrierung === true && Number.isInteger(m.probe_tage) ? SW_PROBE_FRAGEN_MS : SW_PROBE_PAUSE_MS);
// Fragt /api/status, wenn nötig: Merker abgelaufen, keine laufende Abfrage, keine Ruhe. Nie mit Kopfzeilen oder Token.
function swProbeVielleicht(srv) {
  if (!srv || swProbeLaeuft.has(srv) || Date.now() < (swProbePause.get(srv) || 0)) return;
  const m = swProbeLesen(srv);
  if (m && Date.now() - m.t < swProbeGiltMs(m)) return;
  swProbeLaeuft.add(srv);
  const ab = typeof AbortController === 'function' ? new AbortController() : null;
  let uhr = null;
  (async () => {
    try {
      const antwort = fetch(srv + '/api/status', ab ? { signal: ab.signal } : undefined);
      if (ab) uhr = setTimeout(() => ab.abort(), SW_PROBE_FRIST_MS);
      const r = await antwort;
      if (!r || r.status !== 200) throw new Error('kein 200');
      const j = await r.json();
      if (!j || typeof j !== 'object' || Array.isArray(j)) throw new Error('kein JSON-Objekt');
      swProbeMerken(srv, j);
      swRegKarteNeu(srv);
    } catch { /* kein Netz, Frist, kein 200, kein JSON: nichts merken */ }
    finally { if (uhr != null) clearTimeout(uhr); swProbePause.set(srv, Date.now() + SW_PROBE_PAUSE_MS); swProbeLaeuft.delete(srv); }
  })();
}
function swRegText(m) {
  const n = m ? m.probe_tage : null;
  const ende = 'Die Server-Adresse oben gilt auch hier.';
  if (n === 0) return `Noch kein Konto? Selbst anlegen: registrieren. Ein neues Konto schaltet der Betreiber frei. ${ende}`;
  if (n === 1) return `Noch kein Konto? Selbst anlegen: registrieren – 1 Tag Pro zum Probieren. Ein neues Konto schaltet der Betreiber frei, der Tag beginnt dann. ${ende}`;
  if (Number.isInteger(n) && n > 1) return `Noch kein Konto? Selbst anlegen: registrieren – ${n} Tage Pro zum Probieren. Ein neues Konto schaltet der Betreiber frei, die ${n} Tage beginnen dann. ${ende}`;
  return `Noch kein Konto? Selbst anlegen: registrieren – mit einer Probezeit Pro zum Probieren. Ein neues Konto schaltet der Betreiber frei, die Probezeit beginnt dann. ${ende}`;
}
// Text für den Schloss-Hinweis oder '' (Probezeit 0, Registrierung aus)
function swRegWeg(m) {
  if (m && (m.registrierung === false || m.probe_tage === 0)) return '';
  const n = m ? m.probe_tage : null;
  if (n === 1) return 'registrieren – 1 Tag Pro zum Probieren';
  if (Number.isInteger(n) && n > 1) return `registrieren – ${Number(n)} Tage Pro zum Probieren`;
  return 'registrieren – mit einer Probezeit Pro zum Probieren';
}
const swRegAus = m => !!m && m.registrierung === false;
// Inhalt der Karte #sw-reg: Registrierung aus → nur der Satz; sonst Text, Felder, Häkchen, Knopf (Links auf diese Adresse)
function swRegInnen(srv, r = {}) {
  const m = swProbeLesen(swAdresse(srv));
  if (swRegAus(m)) return '<p class="klein-t leise">Dieser Server nimmt keine neuen Konten an – bitte den Betreiber fragen.</p>';
  return `<h4>Registrieren</h4>
      <p class="klein-t leise" id="sw-reg-text">${esc(swRegText(m))}</p>
      <label>Benutzername<input id="sw-rb" value="${esc(r.benutzer || '')}" autocomplete="username" autocapitalize="none"></label>
      <label>E-Mail<input id="sw-re" type="email" value="${esc(r.email || '')}" autocomplete="email"></label>
      <label>Passwort (mind. 10 Zeichen)<input id="sw-rpw" type="password" autocomplete="new-password"></label>
      <label class="check"><input type="checkbox" id="sw-rn"> Ich stimme den <a id="sw-ln" href="${esc(srv)}/nutzungsbedingungen" target="_blank" rel="noopener">Nutzungsbedingungen</a> zu.</label>
      <label class="check"><input type="checkbox" id="sw-rd"> Ich habe die <a id="sw-ld" href="${esc(srv)}/datenschutz" target="_blank" rel="noopener">Datenschutzerklärung</a> gelesen.</label>
      <button class="haupt" style="margin-top:10px" onclick="swRegistrieren()">Registrieren</button>`;
}
// Nur die Karte neu – und nur, wenn das Adressfeld noch diese Adresse zeigt (getippte Eingaben in anderen Feldern bleiben)
function swRegKarteNeu(srv) {
  const feld = $('#sw-server'), reg = $('#sw-reg');
  if (!srv || !feld || !reg || swAdresse(feld.value) !== srv) return;
  const m = swProbeLesen(srv), aus = swRegAus(m);
  if (aus !== swRegGezeigt.aus) reg.innerHTML = swRegInnen(srv, swReg || {});
  else if (!aus) { const t = $('#sw-reg-text'); if (t) t.textContent = swRegText(m); }
  swRegGezeigt = { srv, aus };
}
// Adressfeld verlassen (onchange): einmal fragen, wenn nötig
function swServerVerlassen(wert) { swProbeVielleicht(swAdresse(wert)); }
function swAbmelden() {
  if (!confirm('Vom Stockwaage-Server abmelden? Die Daten am Server bleiben.')) return;
  const k = swKonto();
  swAbruf('/api/app/abmelden', { method: 'POST' }).catch(() => {});
  swKontoSetzen({ server: k.server, benutzer: k.benutzer }); satVergessen(false); swStaende = null; swAnsicht = 'liste'; render();
}

// ---------- Waage einrichten ----------
function swEinrichtenStart() {
  swEin = { schritt: 1, name: db.standorte.length === 1 ? db.standorte[0].name : '', code: null, ablauf: 0, start: Date.now() };
  swAnsicht = 'einrichten'; render();
}
// Master neu koppeln (Server ab Aufgabe 4): ein bestehender eigener Stand bekommt einen Kopplungscode nur mit dem Passwort des Kontos.
// Danach derselbe Ablauf wie beim Einrichten (Code am Master eintragen, die App wartet). Das Passwort bleibt nur im Eingabefeld,
// geht einmal an den Server und wird gleich danach geleert – nie in localStorage, nie in db, nie in swEin.
function swNeuKoppelnStart(stand) {
  const s = (swStaende || []).find(x => x.stand === stand);
  if (!s || s.archiv) return;
  swEin = { schritt: 1, neu: stand, name: s.name || '', code: null, ablauf: 0, start: Date.now() };
  swAnsicht = 'einrichten'; swFehler = ''; swSchloss = null; swStopp(); render();
}
async function swCodeHolen() {
  const e = swEin;
  let body;
  if (e.neu) {
    const feld = $('#sw-nk-pw');
    let pw = feld?.value || '';
    if (feld) feld.value = '';
    if (!pw) { swFehler = 'Bitte dein Passwort eingeben.'; swSchloss = null; return render(); }
    body = JSON.stringify({ name: e.name, neu_koppeln: e.neu, passwort: pw });
    pw = '';
  } else {
    e.name = $('#sw-name').value.trim();
    body = JSON.stringify({ name: e.name });
  }
  try {
    const j = await swAbruf('/api/app/kopplungscode', { method: 'POST', body });
    Object.assign(e, { code: String(j.code ?? ''), ablauf: Number(j.ablauf) || 0, schritt: 2, start: Date.now() }); swFehler = ''; swSchloss = null;
  } catch (err) { swFehlerVon(err); }
  body = null;
  render();
}
// Fehlerzeile der Einrichten-, Verbinden-, Kalibrier- und Volk-Seite: ruhige Antworten (Freischaltung, Archiv, Warten) gelb, sonst rot
const swFehlerKurz = () => !swFehler ? '' : ['freischaltung', 'hinweis', 'lizenz'].includes(swSchloss)
  ? `<ul class="hinweise"><li>${esc(swFehler)}</li></ul>` : `<p class="rot-t">${esc(swFehler)}</p>`;
function swEinrichtenSeite() {
  const e = swEin, neu = e.neu, titel = neu ? 'Master neu koppeln' : 'Waage einrichten';
  const zurueck = neu ? `<button onclick="swStandOeffnen(${jsText(neu)})">← Zurück</button>` : swZurueck();
  if (e.schritt === 1) {
    swStopp();
    main().innerHTML = kopf(titel, zurueck) + (neu ? `<div class="karte" style="max-width:520px">
      <h4>1 · Mit deinem Passwort bestätigen</h4>
      <p><b>${esc(e.name || 'Stand ' + neu)}</b> <span class="leise klein-t">Stand ${esc(neu)}</span></p>
      <p class="klein-t">Für einen neuen oder getauschten Master an diesem Stand. Messwerte, Völker und Zuordnungen bleiben.
        Der bisherige Master kann danach nicht mehr hochladen; die Kameras bekommen über den Master neue Schlüssel.</p>
      <label>Dein Passwort<input id="sw-nk-pw" type="password" autocomplete="current-password"></label>
      <div class="klein-t leise">Das Passwort geht nur an den Server und wird am Handy nicht gespeichert.</div>
      ${swFehlerKurz()}
      <button class="haupt" style="margin-top:10px" onclick="swCodeHolen()">Kopplungscode holen</button></div>`
      : `<div class="karte" style="max-width:520px">
      <h4>1 · Name für die Waage bzw. den Stand</h4>
      <label>Name<input id="sw-name" value="${esc(e.name)}" placeholder="z. B. Stand Hausgarten" list="sw-orte"></label>
      <datalist id="sw-orte">${db.standorte.map(s => `<option value="${esc(s.name)}">`).join('')}</datalist>
      ${swFehlerKurz()}
      <button class="haupt" style="margin-top:10px" onclick="swCodeHolen()">Kopplungscode holen</button></div>`);
    return;
  }
  const rest = Math.max(0, Math.round((e.ablauf - Date.now()) / 6e4));
  main().innerHTML = kopf(titel, zurueck) + (e.schritt === 3
    ? `<div class="karte" style="max-width:520px"><h4>✓ ${neu ? 'Master neu gekoppelt' : 'Waage verbunden'}</h4><p><b>${swName(e.stand)}</b> (Stand ${esc(e.stand.stand)}) ist mit dem Server ${neu ? 'neu ' : ''}gekoppelt.</p>
        <p class="klein-t leise">Ab jetzt lädt der Master die Messwerte selbst hoch, sobald dein Handy-Hotspot in der Nähe ist.
        Unter dem Stand die Waagen-Nummern deinen Völkern zuordnen.</p>
        <button class="haupt" onclick="swStandOeffnen(${jsText(e.stand.stand)})">Zum Stand</button></div>`
    : `<div class="karte" style="max-width:520px">
      <h4>2 · Kopplungscode</h4>
      <div style="font-size:40px;font-weight:700;letter-spacing:6px;text-align:center;margin:8px 0">${esc(e.code.slice(0, 3))} ${esc(e.code.slice(3))}</div>
      <div class="klein-t leise" style="text-align:center">gilt noch ${rest} min, nur einmal</div>
      <h4 style="margin-top:16px">3 · Am Master</h4>
      <ol class="klein-t" style="padding-left:20px;line-height:1.6">
        <li><b>Taster 6 Sekunden halten</b>, bis die LED schnell blinkt.</li>
        <li>Am Handy das WLAN <b>„Stockwaage-Einrichtung“</b> (neue Waage) bzw. <b>„Stockwaage-…“</b> wählen. Die Einrichtungsseite öffnet sich von selbst (sonst im Browser <b>192.168.4.1</b> aufrufen).</li>
        <li>Bei einer neuen Waage zuerst <b>Master</b> wählen (die Firmware ist für Master und Slave gleich).</li>
        <li>Dort eintragen: <b>Name und Passwort deines Handy-Hotspots</b>, den <b>Kopplungscode</b> oben und – falls leer – die Server-Adresse <b>${esc(swKonto().server)}</b>. Speichern.</li>
        <li>Das WLAN „Stockwaage-…“ verlassen und den <b>Handy-Hotspot einschalten</b>.<br>
          <span class="leise">iPhone: Einstellungen → Persönlicher Hotspot → „Zugriff für andere erlauben“ und <b>„Kompatibilität maximieren“</b> ein.
          Android: Hotspot-Band <b>2,4 GHz</b>.</span></li>
        <li>Zurück in diese App – sie meldet sich, sobald die Waage verbunden ist (1–3 min).</li>
      </ol>
      ${neu ? '' : `<p class="klein-t leise">Gehört die Waage schon zu einem deiner Stände (z. B. Master getauscht oder zurückgesetzt), meldet sie
        „schon gekoppelt“ – dann am Stand „🔗 Master neu koppeln“ nehmen.</p>`}
      <h4 style="margin-top:16px">Weitere Waagen (Slaves)</h4>
      <ol class="klein-t" style="padding-left:20px;line-height:1.6">
        <li>Am Slave <b>Taster 6 Sekunden</b> → WLAN <b>„Stockwaage-Einrichtung“</b> → <b>Slave</b> wählen.</li>
        <li>Am Master <b>Taster 3 Sekunden</b> (Anlernmodus), dann am Handy <b>„Verbindung zum Master prüfen“</b>. Nach bis zu 60 s zeigt die Seite die Waagen-Nummer – oder dass kein Master gefunden wurde.</li>
        <li>Hier unter dem Stand die neue Waagen-Nummer dem Volk zuordnen.</li>
      </ol>
      <p class="klein-t">⏳ Warte auf die Waage … <span class="leise">(prüft alle 10 s)</span></p>
      ${swFehlerKurz()}</div>`);
  if (e.schritt === 2 && !swTimer) swAlle(10000, swEinrichtenPruefen);
}
async function swEinrichtenPruefen() {
  try {
    const st = swBleMerken((await swAbruf('/api/app/staende')).staende).filter(s => !s.archiv);   // ein Archiv hat kein Gerät
    // neu gekoppelt: Gerät, das seit dem Code-Holen angelegt bzw. neu gekoppelt wurde; beim Neu-Koppeln nur dieser Stand
    const neu = swEin.neu
      ? ((await swAbruf(`/api/app/stand/${swEin.neu}/neu?seit=${swEin.start}`)).gekoppelt >= swEin.start ? st.find(s => s.stand === swEin.neu) || { stand: swEin.neu } : null)
      : st.find(s => s.angelegt >= swEin.start - 1000 && (s.name || '') === swEin.name)
      || (await Promise.all(st.map(async s => ({ s, n: await swAbruf(`/api/app/stand/${s.stand}/neu?seit=${swEin.start}`) }))))
        .find(x => x.n.gekoppelt >= swEin.start)?.s;
    swFehler = ''; swSchloss = null;
    if (neu) { swStopp(); swEin.schritt = 3; swEin.stand = neu; swStaende = null; }
  } catch (e) { swFehlerVon(e); }
  if (Date.now() > swEin.ablauf) { swStopp(); swFehler = 'Der Code ist abgelaufen – zurück und einen neuen holen.'; swSchloss = null; }
  if (ansicht === 'stockwaage' && swAnsicht === 'einrichten') render();
}

// ---------- Stand verbinden (Handy-Hotspot oder Bluetooth) ----------
async function swVerbindenStart(stand) {
  if (!swStaende) try { swStaende = swBleMerken((await swAbruf('/api/app/staende')).staende); } catch (e) { swFehlerVon(e); return render(); }
  const echt = swStaende.filter(s => !s.archiv);                    // ein Archiv-Stand hat kein Gerät mehr
  if (!echt.length) { swFehler = 'Noch keine Waage eingerichtet.'; swSchloss = null; return render(); }
  swVerb = { stand: stand || (echt.length === 1 ? echt[0].stand : null), start: Date.now(), uploads: 0, neu: 0, zuletzt: null, ble: '' };
  swAnsicht = 'verbinden'; render();
}
function swVerbindenSeite() {
  const v = swVerb, echt = swStaende.filter(x => !x.archiv), s = echt.find(x => x.stand === v.stand);
  if (!s) {
    swStopp();
    main().innerHTML = kopf('Stand verbinden', swZurueck()) + `<div class="karte" style="max-width:520px"><h4>Welcher Stand?</h4>
      ${echt.map(x => `<button style="display:block;width:100%;margin-top:8px" onclick="swVerb.stand=${jsText(x.stand)};swVerb.start=Date.now();render()">${swName(x)}</button>`).join('')}</div>`;
    return;
  }
  const minuten = Math.round((Date.now() - v.start) / 6e4), bt = typeof navigator !== 'undefined' && 'bluetooth' in navigator;
  main().innerHTML = kopf('Stand verbinden', swZurueck()) + `<div class="karte" style="max-width:520px">
      <h4>${swName(s)}</h4>
      <ol class="klein-t" style="padding-left:20px;line-height:1.6">
        <li><b>Handy-Hotspot einschalten</b> (2,4 GHz; iPhone: „Kompatibilität maximieren“).</li>
        <li>Für sofort: <b>Taster am Master kurz drücken</b>. Sonst meldet sich der Master spätestens mit der nächsten Viertelstunde.</li>
        <li>Hotspot eingeschaltet lassen, bis hier „fertig“ steht.</li>
      </ol>
      <div class="raster" style="margin-top:10px">
        <div class="karte kachel"><b>${zahl(v.neu)}</b>neue Messwerte</div>
        <div class="karte kachel"><b>${esc(v.uploads)}</b>Pakete angekommen</div>
      </div>
      <p class="klein-t" style="margin-top:10px">${v.zuletzt
        ? (Date.now() - v.zuletzt > 60000 ? `✓ <b>fertig</b> – letztes Paket ${swVor(v.zuletzt)}. Hotspot kann aus.` : `📶 Master lädt hoch … letztes Paket ${swVor(v.zuletzt)}`)
        : `⏳ Warte auf den Master … (seit ${minuten} min, prüft alle 10 s)`}</p>
      <p class="klein-t leise">Zuletzt vor diesem Besuch: ${swVor(s.letzter_upload)}</p>
      ${swFehlerKurz()}</div>
    <div class="karte" style="max-width:520px;margin-top:12px"><h4>Kein Hotspot möglich? Über Bluetooth abholen</h4>
      <p class="klein-t leise">Findet der Master nach einem kurzen Tastendruck 1 min lang keinen Hotspot, wartet er 10 min auf Bluetooth.
      ${bt ? '' : 'Dieser Browser kann kein Bluetooth – am iPhone mit der App „Bluefy“ öffnen, am Android mit Chrome.'}</p>
      <button ${bt ? '' : 'disabled'} onclick="swBluetooth(${jsText(s.stand)})">🔵 Über Bluetooth abholen</button>
      ${v.ble ? `<p class="klein-t" style="margin-top:8px">${esc(v.ble)}</p>` : ''}</div>`;
  if (!swTimer) swAlle(10000, swVerbindenPruefen);
}
async function swVerbindenPruefen() {
  try {
    const n = await swAbruf(`/api/app/stand/${swVerb.stand}/neu?seit=${swVerb.start}`);
    Object.assign(swVerb, { uploads: n.uploads, neu: n.neu, zuletzt: n.zuletzt }); swFehler = ''; swSchloss = null;
  } catch (e) { swFehlerVon(e); }
  if (Date.now() - swVerb.start > 20 * 6e4) swStopp();      // nach 20 min nicht mehr nachfragen
  if (ansicht === 'stockwaage' && swAnsicht === 'verbinden') render();
}

// CRC32 wie zlib (gleich wie Master und Server)
const swCrcTafel = (() => { const t = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function swCrc32(bytes) { let c = 0xFFFFFFFF; for (const b of bytes) c = swCrcTafel[(c ^ b) & 0xFF] ^ (c >>> 8); return ((c ^ 0xFFFFFFFF) >>> 0); }

// ---------- Bluetooth-Schlüssel (Stockwaage firmware/src/ble_logik.h) ----------
// Der Server gibt je Stand die gültigen Schlüssel (aktuelle und, 7 Tage lang, die alte Generation). Sie liegen nur am
// Handy (localStorage 'sw-ble'), nicht in der JSON-Sicherung; fehlen sie, holt die App sie beim nächsten Laden neu.
function swBleMerken(staende) {
  try {
    const alt = JSON.parse(localStorage.getItem('sw-ble') || '{}');
    for (const s of staende || []) if (s.ble) alt[s.stand] = s.ble;
    localStorage.setItem('sw-ble', JSON.stringify(alt));
  } catch {}
  return staende;
}
function swBleSchluesselHex(stand, gen) {
  try { return (JSON.parse(localStorage.getItem('sw-ble') || '{}')[stand] || []).find(x => x.gen === gen)?.schluessel || null; }
  catch { return null; }
}
const swHex = h => new Uint8Array(h.match(/../g).map(x => parseInt(x, 16)));
// Paket [nr 2][Daten AES-128-CTR][Code 8] prüfen und entschlüsseln; null bei falschem Code
async function swBleAuspacken(schluesselHex, start, paket) {
  if (paket.length < 10) return null;
  const roh = swHex(schluesselHex), nr = paket[0] << 8 | paket[1], l = paket.length - 10;
  const iv = new Uint8Array(16);
  new DataView(iv.buffer).setUint32(0, start >>> 0);
  iv[4] = nr >> 8; iv[5] = nr & 255;
  const chiffre = paket.slice(2, 2 + l);
  const hk = await crypto.subtle.importKey('raw', roh, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const code = new Uint8Array(await crypto.subtle.sign('HMAC', hk, new Uint8Array([...iv, ...chiffre]))).slice(0, 8);
  if (code.some((b, i) => b !== paket[2 + l + i])) return null;
  const ak = await crypto.subtle.importKey('raw', roh, 'AES-CTR', false, ['decrypt']);
  return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-CTR', counter: iv, length: 64 }, ak, chiffre));
}

// Rohdaten per Bluetooth vom Master holen und zum Server weiterreichen; der Server unterschreibt, der Master prüft
async function swBluetooth(stand) {
  const melde = t => { swVerb.ble = t; if (swAnsicht === 'verbinden') render(); };
  let gerät;
  try {
    gerät = await navigator.bluetooth.requestDevice({ filters: [{ services: [SW_BLE.dienst] }] });
    melde('Verbinde …');
    const g = await gerät.gatt.connect(), d = await g.getPrimaryService(SW_BLE.dienst);
    const c = { info: await d.getCharacteristic(SW_BLE.info), anfrage: await d.getCharacteristic(SW_BLE.anfrage),
      daten: await d.getCharacteristic(SW_BLE.daten), status: await d.getCharacteristic(SW_BLE.status), best: await d.getCharacteristic(SW_BLE.best) };
    const text = async ch => new TextDecoder().decode(await ch.readValue());
    const info = Object.fromEntries((await text(c.info)).split(';').map(x => x.split('=')));
    if (info.stand !== stand) throw new Error(`Das ist Stand ${info.stand}, nicht ${stand}.`);
    // verschlüsselt? (Master ab Firmware mit Bluetooth-Schlüssel meldet gen und start)
    const gen = Number(info.gen) || 0, start = parseInt(info.start || '0', 16);
    const key = gen ? swBleSchluesselHex(stand, gen) : null;
    if (gen && !key) throw new Error('Der Bluetooth-Schlüssel fehlt am Handy – App einmal mit Internet öffnen (Stände laden), dann nochmal.');
    if (!gen) melde('⚠ Bluetooth ohne Schutz – Firmware des Masters aktualisieren. Verbinde …');
    const klar = async u => key ? swBleAuspacken(key, start, u) : u;
    let teile = [], ende = null, ok = null, gestoert = false;
    c.daten.addEventListener('characteristicvaluechanged', e => teile.push(new Uint8Array(e.target.value.buffer.slice(0))));
    c.status.addEventListener('characteristicvaluechanged', async e => {
      const k = await klar(new Uint8Array(e.target.value.buffer.slice(0)));
      if (!k) { gestoert = true; ende = 'ENDE;-1;0'; return; }
      const t = new TextDecoder().decode(k); if (t.startsWith('ENDE')) ende = t; else ok = t;
    });
    await c.daten.startNotifications(); await c.status.startNotifications();
    const warte = async (f, ms) => { const t0 = Date.now(); while (!f() && Date.now() - t0 < ms) await new Promise(r => setTimeout(r, 50)); return f(); };
    let gesamt = 0, fehlversuche = 0;
    for (const datei of ['roh', 'sensor']) {
      let pos = Number(info[datei + 'pos']) || 0;
      const groesse = Number(info[datei]) || 0;
      while (pos < groesse) {
        teile = []; ende = null;
        await c.anfrage.writeValue(new TextEncoder().encode(`${datei};${pos};8192`));
        if (!await warte(() => ende, 30000)) throw new Error('Master antwortet nicht');
        const [, laenge, crc] = ende.split(';');
        const offen = [];
        for (const t of teile) { const k = await klar(t); if (!k) gestoert = true; else offen.push(k); }
        if (gestoert) { gestoert = false; if (++fehlversuche > 3) throw new Error('Übertragung mehrmals gestört (falscher Schlüssel?)'); melde('Übertragung gestört – nochmal …'); continue; }
        const stueck = new Uint8Array(offen.reduce((n, t) => n + t.length, 0));
        let o = 0; for (const t of offen) { stueck.set(t, o); o += t.length; }
        if (stueck.length !== Number(laenge) || swCrc32(stueck).toString(16).padStart(8, '0').toUpperCase() !== crc.toUpperCase()) continue;   // nochmal
        if (!stueck.length) break;
        const j = await swAbruf(`/api/app/stand/${stand}/rohdaten?datei=${datei}&von=${pos}&crc=${crc}`, { method: 'POST', body: stueck, kopf: { 'Content-Type': 'text/csv' } });
        // Server ab Aufgabe 4: quittung null = Stück leer oder schließt nicht an → nichts an die Waage schicken
        if (j.quittung == null) throw new Error('Der Server hat dieses Stück nicht bestätigt – bitte über den Handy-Hotspot abgleichen (📶 Stand verbinden).');
        ok = null;
        await c.best.writeValue(new TextEncoder().encode(`${datei};${j.bis};${j.quittung}`));
        await warte(() => ok, 10000);
        if (ok !== 'OK') throw new Error('Master lehnt die Bestätigung ab (' + ok + ')');
        pos = j.bis; gesamt += j.neu;
        melde(`📥 ${datei === 'roh' ? 'Völker' : 'Funk-Knoten'}: ${zahl(pos)} von ${zahl(groesse)} Byte · ${zahl(gesamt)} neue Werte`);
      }
    }
    melde(`✓ Fertig – ${zahl(gesamt)} neue Werte über Bluetooth.`);
  } catch (e) { melde('Bluetooth: ' + e.message); }
  finally { try { gerät?.gatt.disconnect(); } catch {} }
}

// ---------- Stand ----------
function swStandOeffnen(stand) { swStandAktiv = stand; swStandDaten = null; swAnsicht = 'stand'; swStopp(); render(); swStandLaden(); }
async function swStandLaden() {
  try {
    swStandDaten = (await swAbruf(`/api/app/stand/${swStandAktiv}/uebersicht`));
    swStandDaten.befehle = (await swAbruf(`/api/app/stand/${swStandAktiv}/befehle`)).befehle;
    swStandDaten.fw = await swAbruf(`/api/app/stand/${swStandAktiv}/firmware`).catch(() => null);
    swStandDaten.pakete = (await swAbruf('/api/app/firmware').catch(() => ({ firmware: [] }))).firmware;
    swStandDaten.flugzaehler = (await swAbruf(`/api/app/stand/${swStandAktiv}/erweiterungen?volk=1`).catch(() => ({}))).flugzaehler || [];
    swStandDaten.tracht = await swAbruf(`/api/app/stand/${swStandAktiv}/tracht?tage=7`).catch(() => null);      // älterer Server: keine
    swStandDaten.akkus = await swAbruf(`/api/app/stand/${swStandAktiv}/akkus`).catch(() => null);
    swStandDaten.lage = (await swAbruf(`/api/app/stand/${swStandAktiv}/lage`).catch(() => ({}))).waagen || [];
    if (swStandDaten.tracht) swErnteAufgabe(swStandAktiv, swStandDaten.tracht.ernte, (swStaende || []).find(x => x.stand === swStandAktiv)?.name || 'Stand ' + swStandAktiv);
    swFehler = ''; swSchloss = null;
  }
  catch (e) { swFehlerVon(e); swStandDaten = swStandDaten || { voelker: [], ereignisse: [], befehle: [] }; }
  if (ansicht === 'stockwaage' && swAnsicht === 'stand') render();
}
function swStandSeite() {
  const s = (swStaende || []).find(x => x.stand === swStandAktiv) || { stand: swStandAktiv };
  const d = swStandDaten, platz = db.standorte.find(o => o.waageStand === swStandAktiv);
  if (!d) { main().innerHTML = kopf(swName(s), swZurueck()) + '<p class="leise">Lade …</p>'; return; }
  const b = d.bericht, w = d.wetter, nur = !!s.archiv, st = jsText(s.stand);   // Archiv: nur ansehen, keine Befehle, kein Koppeln
  const optVolk = nr => nur ? esc(swVolkVon(s.stand, nr)?.name || '–')
    : `<select onchange="swZuordnen(${st},${Number(nr)},this.value)"><option value="">– Volk wählen –</option>${db.voelker.filter(v => v.status !== 'aufgelöst')
    .map(v => `<option value="${esc(v.id)}" ${v.waage?.stand === s.stand && v.waage?.nr === nr ? 'selected' : ''}>${esc(v.name)}</option>`).join('')}</select>`;
  const offen = (d.befehle || []).filter(x => !x.erledigt);
  const abgelaufen = (d.befehle || []).filter(x => x.erledigt && (x.text || '').includes('abgelaufen'));
  main().innerHTML = kopf(swName(s), nur ? swZurueck() : `${swZurueck()}<button onclick="swVerbindenStart(${st})">📶 Verbinden</button>
      <button onclick="swBefehl('bearbeitung',0,120,'Stand 2 h in Bearbeitung')">🛠 Bearbeitung 2 h</button>
      <button onclick="fuStart(${st})">🍯 Füttern</button><button onclick="swBefehlFragen()">⚙ Befehl</button>`) +
    swFehlerZeile() +                                                // 402 → Schloss statt roter Zeile, angemeldet bleiben
    (nur ? `<ul class="hinweise"><li>${esc(swArchivText(s))}. Hier liegen die Messwerte und Ereignisse aus der Zeit vor dem Wechsel der Waage;
      Befehle, Füttern und Koppeln gehen hier nicht.</li></ul>` : s.ohne_master ? `<ul class="hinweise"><li>${SW_OHNE_MASTER}</li></ul>` : '') +
    (s.hinweis ? `<p class="klein-t">📝 Notiz vom Betreiber: ${esc(s.hinweis)}</p>` : '') +
    swVolkFrage(s.stand) +                                           // vom Betreiber zugeordnet: einmal fragen, welches Volk auf Waage 1 steht
    `<div class="raster">
      <div class="karte kachel"><b>${b?.gesamt_kg != null ? zahl(b.gesamt_kg, 1) + ' kg' : '–'}</b>Stand gesamt${b ? ' · ' + swVor(b.zeit) : ''}</div>
      <div class="karte kachel"><b>${b?.median_heute_kg != null ? (b.median_heute_kg > 0 ? '+' : '') + zahl(b.median_heute_kg, 2) + ' kg' : '–'}</b>heute je Volk (Mittel)${b?.voelker_im_flug != null ? ` · ${esc(b.voelker_im_flug)} fliegen` : ''}</div>
      <div class="karte kachel"><b>${b?.aussen_temp_c != null ? zahl(b.aussen_temp_c, 1) + ' °C' : '–'}</b>außen${b?.aussen_feuchte_pct != null ? ` · ${esc(b.aussen_feuchte_pct)} %` : ''}</div>
      <div class="karte kachel"><b>${b?.akku_v != null ? zahl(b.akku_v, 2) + ' V' : '–'}</b>Akku${b?.status?.lastabwurf ? ' · <span class="rot-t">Lastabwurf</span>' : ''}${b?.status?.bearbeitung ? ' · in Bearbeitung' : ''}</div>
      ${w ? `<div class="karte kachel"><b>${w.wind_ms != null ? zahl(w.wind_ms, 1) + ' m/s' : '–'}</b>Wind${w.richtung_grad != null ? ' aus ' + esc(w.richtung_grad) + '°' : ''}${w.boe_ms != null ? ', Böe ' + zahl(w.boe_ms, 1) : ''} · Regen heute ${zahl(w.regen_heute_mm ?? 0, 1)} mm${swLuftdruck(w, d.wetter_vor3h)}</div>` : ''}
    </div>
    ${nur ? '' : `<div class="karte" style="margin-top:12px"><label>Standplatz in der App
      <select onchange="swPlatz(${st},this.value)"><option value="">– keiner –</option>${db.standorte.map(o => `<option value="${esc(o.id)}" ${platz?.id === o.id ? 'selected' : ''}>${esc(o.name)}</option>`).join('')}</select></label>
      <div class="klein-t leise">Mit Standplatz: Arbeitszeit-Start schaltet den Bearbeitungsmodus ein; das Trachtpotenzial zeigt die gemessene Zunahme.</div></div>
    ${swNfcKarte(s.stand)}
    ${swFlugzaehlerKarte(d)}
    ${swTaktKarte(d)}
    ${swEinstellKarte(d)}`}
    ${swAkkuKarte(d)}
    ${swLageKarte(d)}
    <h3>Völker</h3>` +
    tabelle(['Waage', 'Volk', 'Gewicht', 'Heute', 'Innen', 'Varroa', 'Messung', ''], d.voelker.map(v => [
      '<b>' + esc(v.volk) + '</b>' + (v.volk === 1 ? ' <span class="leise klein-t">Master</span>' : ''), optVolk(v.volk),
      v.gewicht_g != null ? zahl(v.gewicht_g / 1000, 1) + ' kg' : '–',
      v.heute_kg != null ? marke((v.heute_kg > 0 ? '+' : '') + zahl(v.heute_kg, 2) + ' kg', v.heute_kg < -0.8 ? 'rot' : v.heute_kg > 0.3 ? 'gruen' : '') : '–',
      v.t_innen != null ? zahl(v.t_innen, 1) + ' °C' : '–', v.bienen ? zahl(v.varroa / v.bienen * 1000, 1) + ' ‰' : '–',
      swVor(v.zeit * 1000), `<button class="klein" title="Verlauf" onclick="swVolkOeffnen(${st},${Number(v.volk)})">📈</button>
        ${nur ? '' : `<button class="klein" title="Kalibrieren" onclick="swKalibStart(${st},${Number(v.volk)})">⚖</button>`}`])) +
    (d.tracht ? '<h3>Tracht</h3><div class="raster">' + swTrachtKarten(d) + '</div>' : '') +
    '<h3>Ereignisse (3 Tage)</h3>' + swEreignisTabelle(d.ereignisse, s.stand) +
    (offen.length ? '<h3>Offene Befehle</h3>' + tabelle(['Seit', 'Befehl', 'Weg'], offen.map(x => [swVor(x.angelegt), esc(x.text || swBefehlText(x)), x.downlink ? 'Funk' : x.abgeholt ? 'abgeholt' : 'wartet auf Abgleich'])) : '') +
    (abgelaufen.length ? '<h3>Abgelaufen (7 Tage nicht ausgeführt)</h3><p class="klein-t leise">Die Waage hat den Befehl eine Woche lang nicht bestätigt – ist sie abgebaut, ohne Strom oder außer Funkreichweite? Bei Bedarf neu stellen.</p>' +
      tabelle(['Gestellt', 'Befehl'], abgelaufen.map(x => [swVor(x.angelegt), esc((x.text || swBefehlText(x)).replace(' (abgelaufen – Waage nicht erreicht)', ''))])) : '') +
    (nur ? '' : swFirmwareKarte(d) + swNeuKoppelnKarte(s)) +
    (d.status ? `<p class="leise klein-t">Gerät: Firmware ${esc(d.status.firmware)} · SF ${esc(d.status.spreizfaktor ?? '–')} · SD ${esc(d.status.sd_belegt_pct ?? '–')} % · Handy-Abgleich vor ${esc(d.status.tage_seit_abgleich ?? '–')} Tagen</p>` : '');
}
// Karte am Stand: eigenen Master neu koppeln (mit Passwort) – nicht bei einem Archiv-Stand
const swNeuKoppelnKarte = s => `<div class="karte" style="margin-top:12px"><h4>🔗 Master neu koppeln</h4>
    <div class="klein-t">Neuer oder getauschter Master, oder der Master wurde zurückgesetzt: mit deinem Passwort einen Kopplungscode für
      diesen Stand holen. Messwerte und Zuordnungen bleiben.</div>
    <button class="klein" style="margin-top:6px" onclick="swNeuKoppelnStart(${jsText(s.stand)})">🔗 Master neu koppeln</button></div>`;
// Luftdruck mit Tendenz der letzten 3 Stunden (Wetter-Einheit mit BME280): ↗ steigend ab +1,5 hPa, ↘ fallend ab −1,5 hPa
function swLuftdruck(w, vor3h) {
  if (w.luftdruck_hpa == null) return '';
  const d = vor3h?.luftdruck_hpa != null ? w.luftdruck_hpa - vor3h.luftdruck_hpa : null;
  const pfeil = d == null ? '' : d >= 1.5 ? ' ↗ steigend' : d <= -1.5 ? ' ↘ fallend' : ' → gleichbleibend';
  return ` · ${zahl(w.luftdruck_hpa)} hPa${pfeil}`;
}
const swBefehlText = x => ({ 1: x.wert ? `Bearbeitung ${x.wert} min` : 'Bearbeitung beenden', 2: x.wert ? `Messtakt ${x.wert} min` : 'Messtakt automatisch', 3: ['Kameras aus', 'Kameras an', 'Kameras automatisch'][x.wert],
  4: 'Tara', 5: 'Schwelle', 6: 'Neustart', 7: x.wert ? `Sendetakt ${x.wert} min` : 'Sendetakt automatisch',
  8: x.wert ? `Kalibrieren mit ${zahl(x.wert / 1000, 2)} kg` : 'Kalibrieren: Bezug',
  9: x.wert ? 'Varroa: durchgehend bei Flugbetrieb' : 'Varroa: Serie alle 5 min', 10: `Update starten (Paket ${x.wert})`,
  14: x.volk ? 'Fütterung erwartet' : 'Gefüttert – Schieber verengen' })[x.art] + (x.volk && x.art !== 5 && x.art !== 14 ? ` (Volk ${x.volk})` : '');

// ---------- Kameras und Schwarmvorhersage ----------
// Varroa-Kamera: Serie alle 5 min oder bei Flugbetrieb durchgehend (Befehl VARROA, ganzer Stand).
// Schwarmstimmung: der Master vergleicht den Summton (400–600 Hz) mit dem gelernten Normalwert des Volks; ist er mehrere
// Runden deutlich höher, meldet er „Schwarm in den nächsten Stunden möglich“ und schaltet das Volk in den Dauerbetrieb
// (jede Minute wiegen, Fluglochkamera durchgehend) – Empfindlichkeit und Dauer hier einstellbar (Schwellen 7 und 8).
const SW_TON = [[0, 'aus'], [130, 'empfindlich (+30 %)'], [150, 'normal (+50 %)'], [180, 'vorsichtig (+80 %)']];
function swLetzterWert(d, art, volk, standard) {     // zuletzt eingestellter Wert (neuester Befehl dieser Art)
  const b = (d.befehle || []).filter(x => x.art === art && (volk == null || x.volk === volk)).sort((a, b) => b.angelegt - a.angelegt)[0];
  return b ? { wert: b.wert, offen: !b.erledigt } : { wert: standard, offen: false };
}
function swEinstellKarte(d) {
  const va = swLetzterWert(d, 9, 0, 0), ton = swLetzterWert(d, 5, 7, 150), wache = swLetzterWert(d, 5, 8, 12), fu = swLetzterWert(d, 5, 9, 1);
  const offen = [va, ton, wache, fu].some(x => x.offen) ? ' <span class="leise klein-t">(wartet auf den Master)</span>' : '';
  return `<div class="karte" style="margin-top:12px"><h4>🎥 Kameras und Schwarmvorhersage${offen}</h4>
    <div class="zeile"><label>Varroa-Aufnahme<select id="sw-varroa">
        <option value="0" ${va.wert === 0 ? 'selected' : ''}>Serie alle 5 min</option>
        <option value="1" ${va.wert === 1 ? 'selected' : ''}>durchgehend bei Flugbetrieb</option></select></label>
      <label>Schwarmvorhersage (Summton)<select id="sw-ton">${SW_TON.map(([w, t]) => `<option value="${w}" ${w === ton.wert ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      <label>danach Dauerbetrieb<select id="sw-wache">${[6, 12, 24].map(h => `<option value="${h}" ${h === wache.wert ? 'selected' : ''}>${h} Stunden</option>`).join('')}</select></label>
      <label>Flugloch nach dem Füttern verengt<select id="sw-fuetter">${[1, 2, 3].map(t => `<option value="${t}" ${t === fu.wert ? 'selected' : ''}>noch ${t} ${t === 1 ? 'Tag' : 'Tage'} danach</option>`).join('')}</select></label>
      <button onclick="swEinstellSetzen()">Übernehmen</button></div>
    <div class="klein-t leise">Durchgehend: die Fluglochkamera nimmt Serie an Serie auf, solange geflogen wird (genauere Varroa-Zahlen,
      mehr Strom, mehr Speicher). Schwarmvorhersage: steigt der Summton eines Volks mehrere Runden deutlich über seinen Normalwert,
      kommt die Meldung „Schwarmstimmung“ und das Volk wird so lange jede Minute gewogen, die Fluglochkamera läuft durchgehend.
      Das Volk lernt seinen Normalwert in den ersten Tagen. Der Summton ist ein Hinweis, keine sichere Vorhersage.
      Kameras: Ereignis-Clips bleiben am Pi, bis sie hochgeladen sind; ab 80 % voller Speicherkarte kommt eine Meldung.
      Füttern: Sieht die Waage Juli–Oktober oder März/April 2 kg oder mehr dazu, verengt der Flugloch-Schieber auf 4 Gassen –
      am Fütterungstag und so viele Tage danach (gegen Räuberei). Hitze und Stau öffnen trotzdem.</div></div>`;
}
async function swEinstellSetzen() {
  const va = Number($('#sw-varroa').value), ton = Number($('#sw-ton').value), wache = Number($('#sw-wache').value), fu = Number($('#sw-fuetter').value), d = swStandDaten;
  const neu = [];
  if (va !== swLetzterWert(d, 9, 0, 0).wert) neu.push({ art: 'varroa', volk: 0, wert: va, text: va ? 'Varroa durchgehend bei Flugbetrieb' : 'Varroa Serie alle 5 min' });
  if (ton !== swLetzterWert(d, 5, 7, 150).wert) neu.push({ art: 'schwelle', volk: 7, wert: ton, text: ton ? `Schwarmvorhersage ${SW_TON.find(x => x[0] === ton)[1]}` : 'Schwarmvorhersage aus' });
  if (wache !== swLetzterWert(d, 5, 8, 12).wert) neu.push({ art: 'schwelle', volk: 8, wert: wache, text: `Dauerbetrieb ${wache} h` });
  if (fu !== swLetzterWert(d, 5, 9, 1).wert) neu.push({ art: 'schwelle', volk: 9, wert: fu, text: `Flugloch nach dem Füttern noch ${fu} ${fu === 1 ? 'Tag' : 'Tage'} verengt` });
  if (!neu.length) { alert('Nichts geändert.'); return; }
  if (!confirm(neu.map(x => x.text).join('\n') + '\n\nÜbernehmen?')) return;
  try {
    for (const b of neu) await swAbruf(`/api/app/stand/${swStandAktiv}/befehl`, { method: 'POST', body: JSON.stringify(b) });
    alert('Gespeichert. Der Master übernimmt es beim nächsten Handy-Abgleich oder per Funk nach dem nächsten Bericht.');
  } catch (e) { alert('Nicht gespeichert: ' + e.message); }
  swStandLaden();
}

// ---------- Mess- und Sendetakt ----------
// Messtakt = wie oft gewogen wird (Rohdaten, Auswertung), Sendetakt = wie oft der Standbericht über Funk geht.
// Der Sendetakt hat eine Untergrenze: TTN erlaubt 30 s Sendezeit am Tag; wie viel ein Bericht braucht, hängt vom
// Spreizfaktor (SF) ab, den das Netz wählt. Der Master hält die Grenze selbst ein – die App zeigt sie nur an.
const SW_MESS = [5, 10, 15, 20, 30, 60], SW_SENDE = [5, 10, 15, 20, 30, 40, 45, 60, 90, 120, 180, 240];
const swMin = x => { const m = Number(x); return m >= 60 && m % 60 === 0 ? `${m / 60} h` : `${m} min`; };   // Zahl auch vom Server: nie roh
function swTaktKarte(d) {
  const st = d.status || {}, g = d.sendegrenze || { kuerzester: {} };
  const mess = Number($('#sw-mess')?.value) || st.mess_takt_min || 15;
  const grenze = g.kuerzester[mess] || 240;
  const sende = SW_SENDE.filter(x => x % mess === 0 && x >= mess);
  const wahlS = Number($('#sw-sende')?.value) || st.sende_takt_min || grenze;
  return `<div class="karte" style="margin-top:12px"><h4>⏱ Mess- und Sendetakt</h4>
    <div class="zeile"><label>Messen alle<select id="sw-mess" onchange="render()">${SW_MESS.map(m => `<option value="${m}" ${m === mess ? 'selected' : ''}>${swMin(m)}</option>`).join('')}</select></label>
      <label>Bericht senden alle<select id="sw-sende">${sende.map(x => `<option value="${x}" ${x < grenze ? 'disabled' : ''} ${x === Math.max(wahlS, grenze) ? 'selected' : ''}>${swMin(x)}${x < grenze ? ' (zu oft)' : ''}</option>`).join('')}</select></label>
      <button onclick="swTaktSetzen()">Übernehmen</button></div>
    <div class="klein-t leise">Jetzt: messen ${st.mess_takt_min ? swMin(st.mess_takt_min) : '–'}, senden ${st.sende_takt_min ? swMin(st.sende_takt_min) : '–'} (laut Gerätestatus).
      Grenze bei ${g.sf ? 'SF ' + esc(g.sf) : 'unbekanntem SF (gerechnet mit SF 12)'}: höchstens alle <b>${swMin(grenze)}</b> ein Bericht
      – TTN erlaubt 30 s Sendezeit am Tag. Wird der Empfang schlechter (höherer SF), verlängert der Master den Sendetakt selbst.
      Alarme gehen immer sofort. Der Messtakt wechselt zur nächsten vollen Stunde; kürzer messen braucht mehr Strom.</div></div>`;
}
async function swTaktSetzen() {
  const mess = Number($('#sw-mess').value), sende = Number($('#sw-sende').value);
  if (!confirm(`Messen alle ${swMin(mess)}, Bericht alle ${swMin(sende)}?`)) return;
  try {
    await swAbruf(`/api/app/stand/${swStandAktiv}/befehl`, { method: 'POST', body: JSON.stringify({ art: 'takt', volk: 0, wert: mess, text: `Messtakt ${swMin(mess)}` }) });
    await swAbruf(`/api/app/stand/${swStandAktiv}/befehl`, { method: 'POST', body: JSON.stringify({ art: 'sendetakt', volk: 0, wert: sende, text: `Sendetakt ${swMin(sende)}` }) });
    swFehler = ''; swSchloss = null;
    alert('Gespeichert. Der Master übernimmt es beim nächsten Handy-Abgleich oder per Funk nach dem nächsten Bericht.');
  } catch (e) { swFehlerVon(e); }
  swStandLaden();
}

// ---------- Firmware-Update ----------
// Pakete (.swfw) entstehen am PC (firmware/werkzeuge/fw-paket.js packen) und sind dort unterschrieben – der Server und
// jede Waage nehmen nur Pakete mit der eigenen Unterschrift an. Ablauf am Stand: Master holt die freigegebene Version
// beim Handy-Abgleich, verteilt sie nach den Runden an je 8 Slaves/Knoten/Kameras, zuletzt an sich selbst. Läuft eine neue
// Version nicht, starten die Geräte von selbst wieder die alte. Pakete können auf Platinen-Revisionen begrenzt sein
// (z. B. „ab Rev C“); jede Waage kennt ihre Revision selbst (Kennungs-Teiler) und bekommt nur passende Pakete.
const SW_FW_ARTEN = { 1: 'Waage', 2: 'Knoten Wetter', 3: 'Knoten Mikrofon', 4: 'Kamera (Pi)' };
const swRevPasst = (rev, ab, bis) => (!ab && !bis) || (rev && (!ab || rev >= ab) && (!bis || rev <= bis));
const swVerZahl = v => { const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(v || ''); return m ? (+m[1] << 16) + (+m[2] << 8) + +m[3] : 0; };
function swFirmwareKarte(d) {
  const f = d.fw;
  if (!f) return '';
  const pakete = d.pakete || [];
  const zeilen = [1, 2, 3, 4].map(art => {
    const ziel = f.ziele.find(z => z.art === art), geraete = f.versionen.filter(v => v.art === art);
    const auswahl = pakete.filter(p => p.art === art);
    if (!geraete.length && !ziel && !auswahl.length) return '';
    const betroffen = ziel ? geraete.filter(v => swRevPasst(v.rev, ziel.ab, ziel.bis)) : [];
    const fertig = betroffen.filter(v => swVerZahl(v.version) >= swVerZahl(ziel.version)).length;
    const revs = art === 1 ? [...new Set(geraete.map(v => v.revText || 'Rev ?'))].join(', ') : '';
    return `<tr><td><b>${SW_FW_ARTEN[art]}</b>${revs ? `<div class="klein-t leise">${esc(revs)}</div>` : ''}</td>
      <td>${geraete.length ? [...new Set(geraete.map(v => v.version))].map(v => `${esc(v)} (${geraete.filter(x => x.version === v).length})`).join(', ') : '–'}</td>
      <td>${ziel ? `${esc(ziel.version)} · ${fertig}/${betroffen.length} fertig${ziel.ab || ziel.bis ? `<div class="klein-t leise">${esc(ziel.platinen)}</div>` : ''}
          <div class="klein-t">${ziel.gestartet ? (ziel.startAngekommen ? '▶ gestartet, Master hat es' : '▶ gestartet – wartet auf den Master') : '⏸ bereitgestellt, nicht gestartet'}</div>
          ${!ziel.gestartet && fertig < betroffen.length ? `<button class="klein haupt" onclick="swFwStarten(${art})">▶ Update starten</button>` : ''}` : '–'}</td>
      <td><select id="sw-fw-${art}"><option value="0">– keine bereitstellen –</option>${auswahl.map(p => `<option value="${esc(p.id)}" ${ziel?.id === p.id ? 'selected' : ''}>${esc(p.version)}${p.ab || p.bis ? ' · ' + esc(p.platinen) : ''} (${zahl(p.groesse / 1024, 0)} KB)</option>`).join('')}</select>
        <button class="klein" onclick="swFwFreigeben(${art})">Übernehmen</button></td></tr>`;
  }).join('');
  const wer = v => v.nr > 100 ? `Kamera an ${v.nr === 101 ? 'Master' : 'Waage ' + (v.nr - 100)}` : v.nr === 1 ? 'Master' : 'Nr. ' + esc(v.nr);
  const meldungen = f.versionen.filter(v => v.meldung || v.gesperrt)
    .map(v => `<li>${wer(v)}: ${esc(v.meldung || '')}${v.gesperrt ? ` (Version ${esc(v.gesperrt)} gesperrt – lief dort nicht)` : ''}</li>`).join('');
  return `<h3>Firmware</h3><div class="karte"><div class="tw"><table><tr><th>Gerät</th><th>läuft (Anzahl)</th><th>bereitgestellt</th><th>Version wählen</th></tr>${zeilen ||
      '<tr><td colspan="4" class="leise">Noch keine Versionen gemeldet (kommen beim nächsten Handy-Abgleich).</td></tr>'}</table></div>
    ${meldungen ? `<ul class="klein-t">${meldungen}</ul>` : ''}
    ${swZugangZeile(f.versionen)}
    <div class="zeile" style="margin-top:8px"><label>Neues Paket (.swfw)<input type="file" accept=".swfw" id="sw-fw-datei"></label>
      <button onclick="swFwHochladen()">⬆ Hochladen</button></div>
    <div class="klein-t leise">Zwei Schritte: <b>Übernehmen</b> stellt die Version bereit – der Master lädt sie beim nächsten Abgleich
      (Handy-Hotspot, festes WLAN oder Modem) auf seine Speicherkarte, spielt aber nichts ein. Erst <b>▶ Update starten</b> gibt sie frei
      – egal, ob die Waage über LoRaWAN, Modem, WLAN oder Hotspot verbunden ist. Dann je Runde bis zu 8 Geräte, der Master zuletzt.
      Nur bei vollem Akku (kein Lastabwurf). Läuft eine Version nicht, schalten die Geräte selbst zurück.</div></div>`;
}
// Kameras bekommen Hotspots, Server-Adresse und ihren Schlüssel vom Master (über das Kabel ihrer Waage)
function swZugangZeile(versionen) {
  const kam = versionen.filter(v => v.nr > 100 && v.zugang != null);
  if (!kam.length) return '';
  const alt = kam.filter(v => v.zugang !== 1).map(v => v.nr === 101 ? 'Master' : 'Waage ' + (v.nr - 100));
  return `<div class="klein-t" style="margin-top:6px">📶 Kamera-Zugang (Hotspots, Server, Schlüssel): <b>${kam.length - alt.length} von ${kam.length}</b> aktuell${alt.length
    ? ` – noch offen: ${esc(alt.join(', '))} <span class="leise">(kommt automatisch mit den nächsten Runden, solange die Kamera Strom hat)</span>` : ''}</div>`;
}
async function swFwHochladen() {
  const datei = $('#sw-fw-datei')?.files?.[0];
  if (!datei) { alert('Zuerst eine .swfw-Datei wählen (firmware/pakete am PC).'); return; }
  try {
    const r = await swAbruf(`/api/app/firmware?name=${encodeURIComponent(datei.name)}`, { method: 'POST', body: await datei.arrayBuffer(), kopf: { 'Content-Type': 'application/octet-stream' } });
    alert(`${SW_FW_ARTEN[r.art]} ${r.version} (${r.platinen}) ${r.schon ? 'war schon da' : 'hochgeladen'} – Unterschrift gültig. Jetzt bei „Version wählen“ übernehmen.`);
  } catch (e) { alert('Nicht angenommen: ' + e.message); }
  swStandLaden();
}
// Update starten: Befehl an den Master – erst dann verteilt er das bereitgestellte Paket
async function swFwStarten(art) {
  const ziel = swStandDaten.fw?.ziele.find(z => z.art === art);
  if (!ziel || !confirm(`${SW_FW_ARTEN[art]}: Update auf ${ziel.version} jetzt starten?\nDie Geräte spielen es in den nächsten Runden ein.`)) return;
  try {
    const r = await swAbruf(`/api/app/stand/${swStandAktiv}/fwstart`, { method: 'POST', body: JSON.stringify({ art }) });
    alert(r.ttn ? 'Gestartet – der Befehl geht über LoRaWAN zum Master.' : 'Gestartet – der Master holt den Befehl beim nächsten Abgleich (Modem, WLAN oder Hotspot).');
  } catch (e) { alert('Nicht gestartet: ' + e.message); }
  swStandLaden();
}
async function swFwFreigeben(art) {
  const id = Number($('#sw-fw-' + art).value), p = (swStandDaten.pakete || []).find(x => x.id === id);
  let frage = p ? `${SW_FW_ARTEN[art]}: Version ${p.version} an diesem Stand bereitstellen?\n(Eingespielt wird erst nach „Update starten“.)`
                : `${SW_FW_ARTEN[art]}: keine Version mehr bereitstellen?`;
  if (p && (p.ab || p.bis)) {
    const geraete = (swStandDaten.fw?.versionen || []).filter(v => v.art === art), passend = geraete.filter(v => swRevPasst(v.rev, p.ab, p.bis));
    frage += `\nGilt für ${p.platinen}: ${passend.length} von ${geraete.length} Geräten passen.`;
    if (!passend.length) frage = `⚠ Version ${p.version} gilt für ${p.platinen} – keine Waage an diesem Stand passt dazu, sie wird nirgends eingespielt.\nTrotzdem freigeben?`;
  }
  if (!confirm(frage)) return;
  try { await swAbruf(`/api/app/stand/${swStandAktiv}/firmware`, { method: 'POST', body: JSON.stringify({ art, id }) }); }
  catch (e) { alert('Nicht übernommen: ' + e.message); }
  swStandLaden();
}

// ---------- Waage kalibrieren (mit Prüfgewicht, das Volk darf daraufbleiben) ----------
// Schritt 1: Bearbeitung für das Volk + Bezug merken · Schritt 2: Prüfgewicht auflegen, Gewicht eingeben ·
// Ergebnis kommt mit dem nächsten Datensatz (Status-Bit) über den Handy-Abgleich. Je Schritt bis zu einer Messrunde.
let swKal = null;
function swKalibStart(stand, nr) {
  swKal = { stand, nr, schritt: 0, gramm: '' };
  swAnsicht = 'kalib'; render();
}
function swKalibSeite() {
  const k = swKal, v = swVolkVon(k.stand, k.nr);
  const titel = `Waage ${k.nr}${v ? ' · ' + esc(v.name) : ''} kalibrieren`;
  const zurueck = `<button onclick="swKalibAbbrechen()">← Zurück</button>`;
  const fehler = swFehlerKurz();
  let inhalt;
  if (k.schritt === 0) inhalt = `<div class="karte"><h4>Vorbereiten</h4><ol>
      <li>Ein <b>genau bekanntes Prüfgewicht</b> bereitlegen: mindestens 2 kg, besser 10–20 kg (z. B. Wasserkanister, vorher auf einer guten Waage gewogen).</li>
      <li>Am besten am Abend, wenn kaum Bienen fliegen – sonst verfälscht der Flug das Ergebnis.</li>
      <li><b>Handy-Hotspot einschalten</b> und beim Stand bleiben: der Master gleicht dann jede Runde ab (bis zu ${swMin(swStandDaten?.status?.mess_takt_min || 15)} je Schritt).</li>
      <li>Am Volk nichts verändern, bis „Fertig“ kommt. Das Volk bekommt dafür 60 min Bearbeitungsmodus (keine Fehlalarme).</li></ol>
      <button class="haupt" onclick="swKalibSchritt1()">Schritt 1: Bezug messen</button></div>`;
  else if (k.schritt === 1) inhalt = `<div class="karte"><h4>Schritt 1 läuft</h4>${k.erledigt ? '✅ Bezug gemessen.' : '⏳ Warte, bis der Master den Befehl abholt und die Waage misst …'}
      ${k.erledigt ? `<p>Jetzt das <b>Prüfgewicht auflegen</b> (gut mittig auf den Deckel) und sein Gewicht eingeben:</p>
      <div class="zeile"><label>Prüfgewicht (g)<input id="sw-kal-g" type="number" min="2000" max="200000" step="1" value="${esc(k.gramm)}" placeholder="z. B. 20000"></label>
      <button class="haupt" onclick="swKalibSchritt2()">Schritt 2: mit Prüfgewicht messen</button></div>` : ''}</div>`;
  else if (k.schritt === 2) inhalt = `<div class="karte"><h4>Schritt 2 läuft</h4>${k.ergebnis === 'ok'
      ? `✅ <b>Kalibrierung übernommen.</b> Die Waage zeigt jetzt ${k.gewicht != null ? zahl(k.gewicht / 1000, 2) + ' kg' : '–'} (mit Prüfgewicht).
         <p>Prüfgewicht wieder abnehmen, dann „Fertig“.</p><button class="haupt" onclick="swKalibFertig()">Fertig</button>`
      : k.ergebnis === 'abgelehnt'
      ? `❌ <b>Abgelehnt</b> – der gemessene Unterschied passt nicht zum Prüfgewicht (nicht aufgelegt, Waage bewegt, Gewicht falsch eingegeben oder mehr als 6 h seit Schritt 1). Der alte Wert bleibt.
         <div class="zeile" style="margin-top:8px"><button onclick="swKal.schritt=0;swKal.erledigt=false;render()">Neu beginnen</button><button onclick="swKalibFertig()">Abbrechen</button></div>`
      : '⏳ Warte auf die Messung mit Prüfgewicht und das Ergebnis vom Master …'}</div>`;
  main().innerHTML = kopf(titel, zurueck) + fehler + inhalt +
    '<p class="leise klein-t">Die Tara (Nullpunkt) bleibt dabei unverändert. Nur bei leerer Waage: „⚙ Befehl → Tara“.</p>';
  if (k.schritt === 1 && !k.erledigt || k.schritt === 2 && !k.ergebnis) swAlle(20000, swKalibPruefen);
  else swStopp();
}
async function swKalibBefehl(art, wert, text) {
  return (await swAbruf(`/api/app/stand/${swKal.stand}/befehl`, { method: 'POST', body: JSON.stringify({ art, volk: swKal.nr, wert, text }) })).id;
}
async function swKalibSchritt1() {
  try {
    await swKalibBefehl('bearbeitung', 60, `Volk ${swKal.nr}: Kalibrieren`);
    swKal.id1 = await swKalibBefehl('kalibrieren', 0, `Kalibrieren Waage ${swKal.nr}: Bezug`);
    swKal.schritt = 1; swKal.erledigt = false; swFehler = ''; swSchloss = null;
  } catch (e) { swFehlerVon(e); }
  render();
}
async function swKalibSchritt2() {
  const g = Math.round(Number($('#sw-kal-g').value));
  swKal.gramm = g || '';
  if (!(g >= 2000 && g <= 200000)) { alert('Prüfgewicht zwischen 2 000 und 200 000 g eingeben.'); return; }
  if (!confirm(`Liegt das Prüfgewicht (${zahl(g / 1000, 3)} kg) jetzt auf Waage ${swKal.nr}?`)) return;
  try {
    swKal.seit = Math.floor(Date.now() / 1000);
    await swKalibBefehl('kalibrieren', g, `Kalibrieren Waage ${swKal.nr}: ${zahl(g / 1000, 3)} kg`);
    swKal.schritt = 2; swKal.ergebnis = null; swFehler = ''; swSchloss = null;
  } catch (e) { swFehlerVon(e); }
  render();
}
async function swKalibPruefen() {
  const k = swKal;
  try {
    if (k.schritt === 1) {
      const b = (await swAbruf(`/api/app/stand/${k.stand}/befehle`)).befehle;
      k.erledigt = !!b.find(x => x.id === k.id1)?.erledigt;
    } else if (k.schritt === 2) {
      const r = await swAbruf(`/api/app/stand/${k.stand}/kalibrierung?volk=${k.nr}&seit=${k.seit - 60}`);
      k.ergebnis = r.ergebnis; k.gewicht = r.letzte?.gewicht_g;
    }
    swFehler = ''; swSchloss = null;
  } catch (e) { swFehlerVon(e); }
  if (ansicht === 'stockwaage' && swAnsicht === 'kalib') render();
}
async function swKalibFertig() {
  try { await swKalibBefehl('bearbeitung', 0, `Volk ${swKal.nr}: Kalibrieren fertig`); } catch {}
  swKalibAbbrechen();
}
function swKalibAbbrechen() { swStopp(); const st = swKal?.stand; swKal = null; swStandOeffnen(st || swStandAktiv); }

function swEreignisTabelle(liste, stand) {
  if (!liste?.length) return '<p class="leise klein-t">Keine.</p>';
  return tabelle(['Zeit', 'Volk', 'Ereignis', ''], liste.map(e => {
    const v = swVolkVon(stand, e.volk);
    const titel = `${swArtName(e)} ${e.volk ? 'Volk ' + e.volk : ''}`;
    const clips = e.clips || (e.clip ? [e.clip] : []);
    const video = clips.length ? clips.map(c => `<button class="klein" title="Video ${c.quelle === 'flugloch' ? 'vom Flugloch' : 'der Übersichtskamera'}" onclick="swVideo(${jsText(c.url)},${jsText(titel)},${Number(e.zeit)},${jsText(c.quelle || '')})">▶ ${c.quelle === 'flugloch' ? 'Flugloch' : 'Übersicht'}</button> `).join('')
      : e.clip_erwartet ? '<span class="leise klein-t" title="Die Kameras laden beim nächsten Handy-Abgleich am Stand hoch">🎥 beim nächsten Besuch</span> ' : '';
    return [new Date(e.zeit * 1000).toLocaleString('de-AT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }),
      e.volk ? (v ? esc(v.name) : esc(e.volk)) : 'Stand', (e.alarm ? '🚨 ' : '') + esc(swArtName(e) || e.art) + (e.wert === 0 && !e.alarm ? ' <span class="leise">– vorbei</span>' : '')
        + (e.lat != null && e.lon != null ? ` <a href="https://www.openstreetmap.org/?mlat=${Number(e.lat)}&amp;mlon=${Number(e.lon)}#map=17/${Number(e.lat)}/${Number(e.lon)}" target="_blank" rel="noopener" title="Position des Masters beim Alarm (GNSS des Modems)">📍 Karte</a>` : ''),
      video + (v && !e.uebernommen ? `<button class="klein" onclick="swUebernehmen(${Number(e.id)},${jsText(stand)})">→ Stockführung</button>` : e.uebernommen ? '<span class="leise klein-t">übernommen</span>' : '')];
  }));
}

// Video der Übersichtskamera (Ereignis-Clip: 30 s vor bis 60 s nach dem Ereignis) in einem eigenen Fenster.
// Der Link ist vom Server unterschrieben und einige Stunden gültig – deshalb ohne Anmeldung abspielbar.
function swVideo(url, titel, zeit, quelle) {
  swVideoZu();
  const w = document.createElement('div');
  w.id = 'sw-video';
  w.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.85);z-index:1000;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:12px';
  w.onclick = ev => { if (ev.target === w) swVideoZu(); };
  w.innerHTML = `<div style="width:100%;max-width:900px;display:flex;justify-content:space-between;align-items:center;color:#fff;margin-bottom:8px;gap:8px">
      <span>${esc(titel)} · ${new Date(zeit * 1000).toLocaleString('de-AT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>
      <button class="klein" onclick="swVideoZu()">✕ Schließen</button></div>
    <video controls playsinline autoplay preload="metadata" style="width:100%;max-width:900px;max-height:80vh;background:#000" src="${esc(swKonto().server + url)}"></video>
    <div class="klein-t" style="color:#ccc;margin-top:6px">${quelle === 'flugloch' ? 'Fluglochkamera: ab dem Alarm, 90 s' : 'Übersichtskamera: 30 s vor dem Ereignis bis 60 s danach'}</div>`;
  w.querySelector('video').onerror = () => { w.querySelector('.klein-t').textContent = 'Video nicht abspielbar – Link abgelaufen oder Server nicht erreichbar. Seite neu laden.'; };
  document.body.appendChild(w);
}
function swVideoZu() { document.getElementById('sw-video')?.remove(); }

function swZuordnen(stand, nr, volkId) {
  for (const v of db.voelker) if (v.waage?.stand === stand && v.waage?.nr === nr) delete v.waage;
  const v = volk(volkId);
  if (v) v.waage = { stand, nr };
  speichern(); render();
}
function swPlatz(stand, standortId) {
  for (const o of db.standorte) if (o.waageStand === stand) delete o.waageStand;
  const o = db.standorte.find(x => x.id === standortId);
  if (o) o.waageStand = stand;
  speichern(); render();
  // mit Einwilligung „GPS-Standort“ die Lage gleich an den Server (ohne Einwilligung lehnt er ab – dann still nichts)
  if (o && hatKoord(o)) swAbruf(`/api/app/stand/${stand}/ort`, { method: 'POST', body: JSON.stringify({ lat: o.lat, lon: o.lon }) }).catch(() => {});
}

async function swBefehl(art, volkNr, wert, text, stand = swStandAktiv) {
  try {
    const j = await swAbruf(`/api/app/stand/${stand}/befehl`, { method: 'POST', body: JSON.stringify({ art, volk: volkNr, wert, text }) });
    swFehler = ''; swSchloss = null;
    if (ansicht === 'stockwaage') alert(`Befehl gespeichert. Er geht ${j.ttn ? 'per Funk nach dem nächsten Bericht oder ' : ''}beim nächsten Handy-Abgleich an den Master.`);
  } catch (e) { swFehlerVon(e); }
  if (ansicht === 'stockwaage' && swAnsicht === 'stand') swStandLaden();
}
function swBefehlFragen() {
  const w = prompt('Befehl an den Stand:\n1 = Bearbeitung beenden\n2 = Kameras aus\n3 = Kameras an\n4 = Kameras automatisch\n5 = Takt automatisch (messen 15 min, senden so oft wie erlaubt)\n6 = Waage kalibrieren (Nummer folgt)\n7 = Volk leer → Tara (Nummer folgt)');
  if (!w) return;
  if (w === '1') swBefehl('bearbeitung', 0, 0, 'Bearbeitung beenden');
  if (w === '2') swBefehl('kamera', 0, 0, 'Kameras aus');
  if (w === '3') swBefehl('kamera', 0, 1, 'Kameras an');
  if (w === '4') swBefehl('kamera', 0, 2, 'Kameras automatisch');
  if (w === '5') { swBefehl('takt', 0, 0, 'Messtakt automatisch'); swBefehl('sendetakt', 0, 0, 'Sendetakt automatisch'); }
  if (w === '6') { const nr = Number(prompt('Waagen-Nummer:')); if (nr >= 1 && nr <= 30) swKalibStart(swStandAktiv, nr); }
  if (w === '7') {
    const nr = Number(prompt('Waagen-Nummer (nur wenn die Waage gerade LEER ist!):'));
    if (nr >= 1 && nr <= 30 && confirm(`Waage ${nr} wirklich auf 0 setzen? Nur wenn nichts darauf steht.`)) swBefehl('tara', nr, 0, `Tara Waage ${nr}`);
  }
}

// Ereignis als Eintrag in die Stockführung (zählt nicht als Durchsicht)
async function swUebernehmen(id, stand) {
  const e = (swStandDaten?.ereignisse || []).concat(swVolkDaten?.ereignisse || []).find(x => x.id === id);
  const v = e && swVolkVon(stand, e.volk);
  if (!v) return;
  const text = `Waage: ${swArtName(e)}${e.art === 1 && e.wert ? ` (${zahl(e.wert / 10, 1)} kg)` : ''}`;
  if (!confirm(`In die Stockführung von ${v.name} eintragen?\n„${text}“`)) return;
  db.durchsichten.push({ id: uid(), volkId: v.id, datum: swDatum(e.zeit).slice(0, 10), notiz: text, quelle: 'waage' });
  speichern();
  try { await swAbruf(`/api/app/ereignis/${id}/uebernommen`, { method: 'POST', body: '{}' }); e.uebernommen = Date.now(); } catch {}
  render();
}

// Kurve wie kurve() in zusatz.js, aber mit Uhrzeit (Punkte {t: ms, wert}) – für den Stundenverlauf
function swKurve(titel, punkte, farbe, einheit, abNull) {
  punkte = punkte.filter(p => p.wert != null && p.t).sort((a, b) => a.t - b.t);
  if (punkte.length < 2) return '';
  const t0 = punkte[0].t, t1 = punkte[punkte.length - 1].t, werte = punkte.map(p => p.wert);
  let lo = abNull ? 0 : Math.min(...werte), hi = Math.max(...werte); if (hi === lo) hi = lo + 1;
  const xy = p => [(12 + (p.t - t0) / (t1 - t0 || 1) * 276).toFixed(1), (92 - (p.wert - lo) / (hi - lo) * 72).toFixed(1)];
  const tag = t => new Date(t).toLocaleDateString('de-AT', { day: '2-digit', month: '2-digit' });
  const wann = t => new Date(t).toLocaleString('de-AT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  return `<div class="karte"><h4>${titel}</h4><svg viewBox="0 0 300 112" style="width:100%">
    <line x1="12" x2="288" y1="92" y2="92" stroke="#e6dcc4"/><line x1="12" x2="288" y1="20" y2="20" stroke="#e6dcc4" stroke-dasharray="3 3"/>
    <polyline fill="none" stroke="${farbe}" stroke-width="2" points="${punkte.map(p => xy(p).join(',')).join(' ')}"/>
    ${punkte.length <= 60 ? punkte.map(p => { const [x, y] = xy(p); return `<circle cx="${x}" cy="${y}" r="2.2" fill="${farbe}"><title>${wann(p.t)}: ${zahl(p.wert)} ${einheit}</title></circle>`; }).join('') : ''}
    <text x="12" y="14" font-size="9" fill="#7a6f5a">${zahl(hi)} ${einheit}</text><text x="12" y="88" font-size="9" fill="#7a6f5a">${zahl(lo)}</text>
    <text x="12" y="106" font-size="9" fill="#7a6f5a">${tag(t0)}</text><text x="288" y="106" font-size="9" fill="#7a6f5a" text-anchor="end">${tag(t1)}</text></svg>
    <div class="klein-t">Zuletzt: <b>${zahl(werte[werte.length - 1])} ${einheit}</b></div></div>`;
}

// ---------- Verlauf je Volk ----------
function swVolkOeffnen(stand, nr) { swStandAktiv = stand; swVolkAktiv = nr; swVolkDaten = null; swAnsicht = 'volk'; render(); swVolkLaden(); }
async function swVolkLaden() {
  const jetzt = Math.floor(Date.now() / 1000), von = jetzt - swVolkTage * 86400, st = swStandAktiv, nr = swVolkAktiv;
  try {
    const stufe = swVolkTage <= 7 ? 'stunde' : 'tag';
    const [v, t, e, c] = await Promise.all([
      swAbruf(`/api/app/stand/${st}/verlauf?volk=${nr}&von=${von}&bis=${jetzt}&stufe=${stufe}`),
      swAbruf(`/api/app/stand/${st}/tageswerte?volk=${nr}&von=${swDatum(von).slice(0, 10)}&bis=${swDatum(jetzt).slice(0, 10)}`),
      swAbruf(`/api/app/stand/${st}/ereignisse?volk=${nr}&seit=${von}`),
      swAbruf(`/api/app/stand/${st}/clips?volk=${nr}&seit=${von}`).catch(() => ({ clips: [] }))]);
    const x = await swAbruf(`/api/app/stand/${st}/erweiterungen?volk=${nr}`).catch(() => ({}));   // älterer Server: keine
    swVolkDaten = { werte: v.werte, tage: t.tage, ereignisse: e.ereignisse, clips: c.clips, erw: x }; swFehler = ''; swSchloss = null;
  } catch (e) { swFehlerVon(e); swVolkDaten = { werte: [], tage: [], ereignisse: [], clips: [], erw: {} }; }
  if (ansicht === 'stockwaage' && swAnsicht === 'volk') render();
}
function swVolkSeite() {
  const v = swVolkVon(swStandAktiv, swVolkAktiv), d = swVolkDaten;
  const titel = `Waage ${esc(swVolkAktiv)}${v ? ' · ' + esc(v.name) : ''}`, nr = Number(swVolkAktiv), nur = swNurLesen(swStandAktiv);
  const auswahl = [7, 30, 90, 365].map(t => `<button class="${t === swVolkTage ? 'haupt' : ''}" onclick="swVolkTage=${t};swVolkLaden()">${t === 365 ? '1 Jahr' : t + ' Tage'}</button>`).join('');
  if (!d) { main().innerHTML = kopf(titel, swZurueck('stand')) + '<p class="leise">Lade …</p>'; return; }
  const p = k => d.werte.map(w => ({ t: w.zeit * 1000, wert: w[k] == null ? null : (k === 'gewicht_g' ? w[k] / 1000 : w[k]) }));
  main().innerHTML = kopf(titel, swZurueck('stand') + (v ? `<button onclick="detailVolk=${jsText(v.id)};gehe('voelker')">Stockkarte</button>` : '') +
      (nur ? '' : `<button onclick="swBefehl('bearbeitung',${nr},120,${jsText(`Volk ${nr} 2 h in Bearbeitung`)})">🛠 Bearbeitung 2 h</button>
       <button onclick="swKalibStart(swStandAktiv,swVolkAktiv)">⚖ Kalibrieren</button>`)) +
    `<div class="zeile" style="margin-bottom:10px">${auswahl}</div>` + swFehlerKurz() +
    `<div class="raster">${swKurve('Gewicht', p('gewicht_g'), '#a87400', 'kg') || '<div class="karte leise">Noch zu wenig Werte.</div>'}
      ${kurve('Zunahme je Tag', d.tage.map(t => ({ datum: t.tag, wert: t.aenderung_kg })), '#3d8b40', 'kg')}
      ${swKurve('Innentemperatur', p('t_innen'), '#c0392b', '°C')}${swKurve('Brut-Temperatur', p('t_brut'), '#e67e22', '°C')}
      ${swKurve('Summen', p('summ_hz'), '#2563eb', 'Hz')}
      ${kurve('Milben je 1000 Bienen', d.tage.map(t => ({ datum: t.tag, wert: t.milben_je_1000 })), '#8e2318', '‰', true)}</div>
    ${swErweiterungen(d.erw || {})}
    <h3>Ereignisse</h3>${swEreignisTabelle(d.ereignisse, swStandAktiv)}` +
    (d.clips?.length ? '<h3>Videos der Übersichtskamera</h3>' + tabelle(['Zeit', 'Ereignis', ''], d.clips.map(c => [
      new Date((c.ereignis_zeit || c.zeit) * 1000).toLocaleString('de-AT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }),
      esc(SW_ARTEN[c.ereignis_art] || 'Aufnahme') + ` <span class="leise klein-t">${c.quelle === 'flugloch' ? 'Flugloch' : 'Übersicht'}</span>`,
      `<button class="klein" onclick="swVideo(${jsText(c.url)},${jsText(`${SW_ARTEN[c.ereignis_art] || 'Aufnahme'} Volk ${nr}`)},${Number(c.ereignis_zeit || c.zeit)},${jsText(c.quelle || '')})">▶ Video</button>`])) : '');
}

// ---------- Sensor-Erweiterungen je Volk (Server: lib/erweiterungen.js) ----------
const swTagKurz = t => esc(String(t ?? '').slice(8, 10) + '.' + String(t ?? '').slice(5, 7) + '.');
// Tabelle der Karte Flugloch-Zähler: höchstens die letzten 7 Tage, neuester zuerst. Hat einer davon Art-Zahlen der neuen
// Zählleiste (arten), kommen „Drohnen“ und „nicht bestimmt“ dazu; sonst bleibt die Tabelle wie bei der alten Leiste.
// Alle Zellen fertig maskiert (esc/Number). hinweis: unsicherer Hinweis auf sehr lange Bienen, sonst ''.
function flugTabelle(tage) {
  const gezeigt = (tage || []).slice(-7), mitArt = gezeigt.some(x => x.arten && typeof x.arten === 'object');
  const zahlOk = v => v == null || v === '' ? NaN : Number(v);
  const prozent = v => { const n = zahlOk(v); return Number.isFinite(n) ? Math.round(n) + ' %' : '–'; };
  const kopf = ['Tag', 'hinein', 'hinaus', 'Bilanz', ...(mitArt ? ['Drohnen', 'nicht bestimmt'] : [])];
  const zeilen = gezeigt.slice().reverse().map(x => [swTagKurz(x.tag), esc(x.hinein), esc(x.hinaus),
    marke((x.bilanz > 0 ? '+' : '') + x.bilanz, x.hinaus >= 500 && x.hinaus - x.hinein > 0.3 * x.hinaus ? 'rot' : ''),
    ...(mitArt ? [prozent(x.arten?.drohnProzent), prozent(x.arten?.unbestimmtProzent)] : [])]);
  const lang = gezeigt.map(x => [x.tag, zahlOk(x.arten?.sehrLang)]).filter(([, n]) => Number.isFinite(n) && n > 0)
    .map(([t, n]) => `${swTagKurz(t)} ${Math.round(n)} ×`);
  return { kopf, zeilen, hinweis: lang.length ? `sehr lange Biene (vielleicht Königin): ${lang.join(' · ')} – unsicher` : '' };
}

// Jede Karte erscheint nur, wenn es dazu Daten gibt – ohne Sensor fehlt sie einfach.
function swErweiterungen(x) {
  const k = [], nur = swNurLesen(swStandAktiv);                     // Archiv: nur ansehen (keine Flugloch-Befehle, kein Mindestgewicht)
  const tagKurz = swTagKurz;
  if (x.lage) k.push(swLageVolk(x.lage, swStandAktiv, swVolkAktiv));
  if (x.traube) {
    const j = x.traube.jetzt, n = j.temps.length;
    const balken = j.temps.map((t, i) => `<div style="flex:1;text-align:center;padding:6px 0;border-radius:6px;background:${t == null ? '#ddd'
      : `hsl(${Math.max(0, 220 - Math.max(0, t) * 6)},70%,${j.lage === i + 1 ? 45 : 70}%)`};color:${j.lage === i + 1 ? '#fff' : '#222'}">
      <b>${t == null ? '–' : zahl(t, 1)}</b><div class="klein-t">${i + 1}</div></div>`).join('');
    k.push(`<div class="karte"><h4>🌡 Wintertraube (${n} Fühler)</h4><div style="display:flex;gap:3px">${balken}</div>
      <div class="klein-t" style="margin-top:6px">${j.lage ? `Traube bei Fühler ${esc(j.lage)} (${zahl(j.maxC, 1)} °C)` + (j.amRand ? ' – <span class="rot-t">am Rand: Futter auf dieser Seite prüfen</span>' : '') : 'Keine Traube erkannt (alle Fühler unter 15 °C).'}
      · ${swVor(j.zeit * 1000)}</div>
      <div class="klein-t leise">Lage je Tag: ${x.traube.tage.slice(-7).map(t => `${tagKurz(t.tag)} ${esc(t.lage ?? '–')}${t.amRand ? '!' : ''}`).join(' · ')}</div></div>`);
  }
  if (x.co2) {
    const j = x.co2.jetzt;
    k.push(kurve(`CO₂ im Stock – jetzt ${esc(j.ppm)} ppm`, x.co2.tage.map(t => ({ datum: t.tag, wert: t.mittel })), '#556b2f', 'ppm'));
  }
  if (x.flug) {
    const t = x.flug.tage, l = t[t.length - 1], ft = flugTabelle(t);
    k.push(`<div class="karte"><h4>🐝 Flugloch-Zähler</h4>
      <div class="klein-t">Heute ${esc(l.hinein)} hinein · ${esc(l.hinaus)} hinaus · Bilanz ${l.bilanz > 0 ? '+' : ''}${esc(l.bilanz)}</div>
      ${l.gassen ? `<div class="klein-t leise">${esc(l.gassen)} Gassen · ${esc(l.doppelt || 0)} × zwei Bienen erkannt${l.sonne != null ? ` · Sonne im Sensor ${esc(l.sonne)} %` : ''}</div>` : ''}
      ${l.gestoerteGassen ? `<div class="klein-t rot-t">${esc(l.gestoerteGassen)} ${l.gestoerteGassen === 1 ? 'Gasse' : 'Gassen'} gestört – reinigen (Biene sitzt, Schmutz, Propolis)</div>`
        : l.gestoert ? '<div class="klein-t rot-t">Lichtschranke gestört (verschmutzt?)</div>' : ''}
      ${tabelle(ft.kopf, ft.zeilen)}
      ${ft.hinweis ? `<div class="klein-t">${ft.hinweis}</div>` : ''}
      ${ft.kopf.length > 4 ? '<div class="klein-t leise">Art aus der geschätzten Körperlänge – Schätzung, keine Zählung nach Augenschein.</div>' : ''}</div>`);
  }
  if (x.flugloch) {
    const f = x.flugloch, eng = [1, 2, 3, 5].includes(f.zustand);   // 4 = blockiert
    k.push(`<div class="karte"><h4>🚪 Flugloch-Schieber</h4>
      <div class="klein-t">${f.zustand === 4 ? '<b class="rot-t">Schieber blockiert</b> – bitte nachsehen (Hindernis, Propolis)'
        : eng ? `<b class="rot-t">Verengt (${esc(f.zustandText || '')})</b> auf ${esc(f.offen)} von ${esc(f.gassen)} Gassen (${swVor(f.seit * 1000)})`
        : `Ganz offen (${esc(f.offen)} Gassen)${f.aufGrund ? ` · zuletzt geöffnet: ${esc(f.aufGrund)}` : ''}`}</div>
      ${f.kameraProzent != null ? `<div class="klein-t leise">Kamera sieht den Schieber zu ${esc(f.kameraProzent)} % geschlossen</div>` : ''}
      ${f.korrekturen ? `<div class="klein-t leise">Position ${esc(f.korrekturen)}× neu abgeglichen</div>` : ''}
      ${nur ? '' : `<div class="zeile" style="margin-top:6px">${eng || f.zustand === 4 ? '<button onclick="swFlugloch(false)">Wieder öffnen</button>' : ''}
        ${!eng ? '<button class="klein" onclick="swFlugloch(true)">Jetzt verengen</button>' : ''}
        ${f.zustand !== 5 ? '<button class="klein" onclick="swFlugloch(true, true)">Gefüttert</button>' : ''}</div>
      <div class="klein-t leise">Bei Räuberei oder Hornissen verengt der Zähler selbst. „Wieder öffnen“ hält ihn 24 Stunden davon ab
        (Hornissen ausgenommen). Der Befehl kommt mit der nächsten Runde an (bis 15 min).</div>`}</div>`);
  }
  if (x.hornisse) {
    const mit = x.hornisse.tage.filter(t => t.max > 0);
    k.push(`<div class="karte"><h4>🐝 Hornissen am Flugloch</h4><div class="klein-t">${mit.length ? `An ${mit.length} der letzten ${x.hornisse.tage.length} Tage gesehen, zuletzt ${tagKurz(mit[mit.length - 1].tag)} (bis ${esc(mit[mit.length - 1].max)} gleichzeitig).`
      : 'In den letzten 14 Tagen keine gesehen.'}</div></div>`);
  }
  if (x.futter) {
    const f = x.futter;
    k.push(`<div class="karte"><h4>🍯 Futter (Winter)</h4>
      <div class="klein-t">Verbrauch ${esc(f.verbrauch_g_tag)} g/Tag · Gewicht nachts ${zahl(f.aktuell_kg, 1)} kg${f.reicht_tage != null
        ? ` · reicht etwa <b class="${f.reicht_tage < 21 ? 'rot-t' : ''}">${esc(Math.max(0, f.reicht_tage))} Tage (bis ${fmtD(f.reicht_bis)})</b>` : ''}</div>
      ${nur ? (f.mindest_kg != null ? `<div class="klein-t">Gewicht ohne Futter: ${esc(f.mindest_kg)} kg</div>` : '') : `<div class="zeile" style="margin-top:6px"><label style="flex:1">Gewicht ohne Futter (Beute + Volk + leere Waben), kg
        <input id="sw-mindest" type="number" step="0.5" min="0" value="${esc(f.mindest_kg ?? '')}" placeholder="z. B. 22"></label>
        <button onclick="swMindest()">Speichern</button></div>
      <div class="klein-t leise">Mit diesem Wert rechnet die App, wie lange das Futter reicht, und meldet, wenn es unter 3 Wochen sind.</div>`}</div>`);
  }
  if (x.modul) {
    const m = x.modul;
    k.push(`<div class="karte"><h4>🖼 ${m.raehmchen ? 'Rähmchen-Modul' : 'Stockmodul'} (${m.funk ? 'Funk' : 'Kabel'})${m.rev ? ' · Rev ' + esc(String.fromCharCode(64 + Number(m.rev))) : ''}</h4>
      <div class="klein-t">${esc(m.stufe)}${m.plaetze ? ` · ${esc(m.plaetze)} Fühler` : ''} · ${swVor(m.zeit * 1000)}</div>
      ${m.funk ? `<div class="klein-t">Akku <b class="${m.akkuProzent != null && m.akkuProzent < 15 ? 'rot-t' : ''}">${m.akkuMv != null ? zahl(m.akkuMv / 1000, 2) + ' V (etwa ' + esc(m.akkuProzent) + ' %)' : '–'}</b>${m.rssi != null ? ` · Funk ${esc(m.rssi)} dBm${m.rssi < -85 ? ' <span class="rot-t">(schwach)</span>' : ''}` : ''}</div>` : ''}
      <div class="klein-t leise">Firmware ${esc(m.fw || '?')}</div></div>`);
  }
  if (x.raehmchen) {
    const j = x.raehmchen.jetzt, n = j.temps.length;
    const balken = j.temps.map((t, i) => `<div style="flex:1;text-align:center;padding:6px 0;border-radius:6px;background:${t == null ? '#ddd'
      : `hsl(${Math.max(0, 220 - Math.max(0, t) * 6)},70%,${j.warm === i + 1 ? 45 : 70}%)`};color:${j.warm === i + 1 ? '#fff' : '#222'}">
      <b>${t == null ? '–' : zahl(t, 1)}</b><div class="klein-t">${i + 1}</div></div>`).join('');
    k.push(`<div class="karte"><h4>🌡 Wabe entlang (vorne → hinten)</h4><div style="display:flex;gap:3px">${balken}</div>
      <div class="klein-t" style="margin-top:6px">${j.warm ? `Wärmster Platz ${esc(j.warm)}${j.maxC != null ? ` (${zahl(j.maxC, 1)} °C)` : ''} · Brutnest ca. ${esc(j.brutCm)} cm`
        + (j.ende ? ` – <span class="rot-t">Traube am Wabenende (${j.seite === 1 ? 'vorne' : 'hinten'})</span>` : '') : 'Zu wenige Fühler für die Lage.'} · ${swVor(j.zeit * 1000)}</div></div>`);
    k.push(kurve('Brutnest-Breite (cm)', x.raehmchen.tage.map(t => ({ datum: t.tag, wert: t.brutCm })), '#b45309', 'cm'));
  }
  if (x.summen) {
    const s = x.summen;
    k.push(kurve('Summen-Muster: Abstand zum eigenen Normal' + (s.auffaellig ? ' – auffällig' : ''), s.tage.map(t => ({ datum: t.tag, wert: t.abstand })), s.auffaellig ? '#b42318' : '#2563eb', ''));
  }
  if (!k.length) return '';
  return `<h3>Erweiterungen</h3><div class="raster">${k.join('')}</div>
    <p class="klein-t leise">Nur angeschlossene Sensoren erscheinen hier. Das Summen-Muster zeigt eine Veränderung gegen die eigenen letzten zwei Wochen – das kann
    eine fehlende Königin sein, aber auch Schwarmstimmung, Räuberei oder eine Störung. Hinsehen statt verlassen.</p>`;
}
async function swMindest() {
  const v = document.getElementById('sw-mindest').value;
  try {
    await swAbruf(`/api/app/stand/${swStandAktiv}/mindestgewicht`, { method: 'POST', body: JSON.stringify({ volk: swVolkAktiv, kg: v === '' ? null : Number(v) }) });
    swVolkLaden();
  } catch (e) { alert(e.message); }
}
async function swFlugloch(verengen, gefuettert = false) {
  if (!confirm(gefuettert ? 'Gefüttert: Flugloch auf 4 Gassen verengen und über den eingestellten Tag hinaus verengt lassen?'
    : verengen ? 'Flugloch jetzt auf 4 Gassen verengen?' : 'Flugloch wieder ganz öffnen? Die Automatik pausiert dann 24 Stunden.')) return;
  try {
    await swAbruf(`/api/app/stand/${swStandAktiv}/flugloch`, { method: 'POST', body: JSON.stringify({ volk: swVolkAktiv, verengen, gefuettert }) });
    alert('Befehl ist unterwegs – der Zähler bekommt ihn mit der nächsten Runde.');
  } catch (e) { alert(e.message); }
}
// Funk-Knoten „Flugzähler“ einem Volk zuordnen (Stand-Seite)
function swFlugzaehlerKarte(d) {
  const l = d.flugzaehler || [];
  if (!l.length) return '';
  return `<div class="karte" style="margin-top:12px"><h4>🐝 Flugloch-Zähler</h4>` + l.map(z => `<div class="zeile">Knoten ${esc(z.knoten)}
    <span class="leise klein-t">${swVor(z.zuletzt * 1000)}</span>
    <select onchange="swFlugzaehler(${Number(z.knoten)},this.value)"><option value="">– Volk wählen –</option>${(d.voelker || []).map(v =>
      `<option value="${esc(v.volk)}" ${z.volk === v.volk ? 'selected' : ''}>Waage ${esc(v.volk)}${swVolkVon(swStandAktiv, v.volk) ? ' · ' + esc(swVolkVon(swStandAktiv, v.volk).name) : ''}</option>`).join('')}</select></div>`).join('') +
    '<div class="klein-t leise">An welchem Flugloch sitzt der Zähler? Erst dann laufen seine Zahlen in die Auswertung des Volks.</div></div>';
}
async function swFlugzaehler(knoten, volk) {
  try { await swAbruf(`/api/app/stand/${swStandAktiv}/flugzaehler`, { method: 'POST', body: JSON.stringify({ knoten, volk: volk === '' ? null : Number(volk) }) }); }
  catch (e) { alert(e.message); }
}

// Waagen-Karte in der Stockkarte (zeigeVolk in app.js): Platzhalter, wird nachgeladen
function swStockkarte(v) {
  if (!v.waage || !swKonto().token) return '';
  setTimeout(async () => {
    const el = document.getElementById('sw-stockkarte');
    if (!el) return;
    try {
      const heute = new Date().toISOString().slice(0, 10), von = new Date(Date.now() - 60 * 864e5).toISOString().slice(0, 10);
      const [t, e] = await Promise.all([swAbruf(`/api/app/stand/${v.waage.stand}/tageswerte?volk=${v.waage.nr}&von=${von}&bis=${heute}`),
        swAbruf(`/api/app/stand/${v.waage.stand}/ereignisse?volk=${v.waage.nr}&seit=${Math.floor(Date.now() / 1000) - 60 * 86400}`)]);
      swVolkDaten = { werte: [], tage: t.tage, ereignisse: e.ereignisse };
      const neu = e.ereignisse.filter(x => !x.uebernommen && x.wert !== 0).slice(0, 5);
      el.innerHTML = '<h3>Waage (60 Tage)</h3><div class="raster">' +
        (kurve('Gewicht', t.tage.map(x => ({ datum: x.tag, wert: x.gewicht_kg })), '#a87400', 'kg') || '<div class="karte leise">Noch zu wenig Werte.</div>') +
        kurve('Zunahme je Tag', t.tage.map(x => ({ datum: x.tag, wert: x.aenderung_kg })), '#3d8b40', 'kg') +
        kurve('Milben je 1000 Bienen', t.tage.map(x => ({ datum: x.tag, wert: x.milben_je_1000 })), '#8e2318', '‰', true) + '</div>' +
        (neu.length ? '<h4>Neue Ereignisse der Waage</h4>' + swEreignisTabelle(neu, v.waage.stand) : '') +
        `<button class="klein" onclick="swVolkOeffnen(${jsText(v.waage.stand)},${Number(v.waage.nr)});gehe('stockwaage')">Mehr …</button>`;
    } catch (err) { el.innerHTML = `<p class="leise klein-t">Waage: ${esc(err.message)}</p>`; }
  });
  return '<div id="sw-stockkarte"><p class="leise klein-t">Waage wird geladen …</p></div>';
}

// Trachtpotenzial (ertrag.js): gemessene Zunahme der Saison an diesem Standplatz (Mittel der zugeordneten Völker)
function swTracht(standort, jahr) {
  if (!standort?.waageStand || !swKonto().token) return '';
  const voelker = db.voelker.filter(v => v.waage?.stand === standort.waageStand);
  if (!voelker.length) return '';
  setTimeout(async () => {
    const el = document.getElementById('sw-tracht');
    if (!el) return;
    try {
      const summen = await Promise.all(voelker.map(async v => (await swAbruf(`/api/app/stand/${standort.waageStand}/tageswerte?volk=${v.waage.nr}&von=${jahr}-03-01&bis=${jahr}-09-30`))
        .tage.reduce((s, t) => s + Math.max(0, t.aenderung_kg || 0), 0)));
      const mittel = summen.reduce((a, b) => a + b, 0) / summen.length;
      el.innerHTML = `<div class="karte kachel"><b>${zahl(mittel, 1)} kg</b>gemessene Tageszunahmen ${jahr} je Volk (Waage, März–September, ${voelker.length} ${voelker.length === 1 ? 'Volk' : 'Völker'})</div>`;
    } catch { el.innerHTML = ''; }
  });
  return '<div id="sw-tracht"></div>';
}
// Ernte gegen Potenzial (ertrag.js, Spec 3.6 W1): Zunahme je Volk im Jahr (1.3.–30.9., nur positive Tage), gemittelt über die
// Völker mit Tageswerten → { kg, voelker }. false = Server hat geantwortet, aber kein Volk hat Tage (oder keine Völker an der
// Waage); null = nicht gefragt oder gescheitert (ohne Waage, ohne Anmeldung, Netz, 401, Server-Fehler). Abrufe nacheinander.
async function swJahresZunahme(s, jahr) {
  try {
    if (!s?.waageStand || !swKonto().token) return null;
    const voelker = (db.voelker ?? []).filter(v => v.waage?.stand === s.waageStand), summen = [];
    for (const v of voelker) {
      const tage = (await swAbruf(`/api/app/stand/${encodeURIComponent(s.waageStand)}/tageswerte?volk=${encodeURIComponent(v.waage.nr)}&von=${jahr}-03-01&bis=${jahr}-09-30`)).tage;
      if (Array.isArray(tage) && tage.length) summen.push(tage.reduce((a, t) => a + Math.max(0, Number(t?.aenderung_kg) || 0), 0));
    }
    return summen.length ? { kg: summen.reduce((a, b) => a + b, 0) / summen.length, voelker: summen.length } : false;
  } catch { return null; }
}

// Übersicht (app.js): frische Messwerte der Waage am Standplatz, sonst null – ohne Meldung
async function swMesswerte(o) {
  if (!o?.waageStand || !swKonto().token) return null;
  try { return standMesswerte(await swAbruf(`/api/app/stand/${o.waageStand}/uebersicht`)); } catch { return null; }
}
// Stationsabgleich (app.js wetter): Tageswerte der Waage { tag, t_min, t_max | t_mittel }, älterer Server (404) oder Fehler → null
async function swWetterTage(o, von, bis) {
  if (!o?.waageStand || !swKonto().token) return null;
  try { return (await swAbruf(`/api/app/stand/${o.waageStand}/wetter-tage?von=${von}&bis=${bis}`)).tage || null; } catch { return null; }
}

// Arbeitszeit (arbeit.js): Start am Standplatz mit Waage → Bearbeitungsmodus 2 h, Ende → beenden
// Arbeitszeit-Uhr ↔ Besuch am Stand (Server: lib/besuche.js). Beginn = Bearbeitungsmodus + keine Meldungen, Ende = aus.
// Gibt den Besuch zurück (oder null ohne Waage/Anmeldung/Netz).
async function swArbeit(standortId, an) {
  const o = db.standorte.find(x => x.id === standortId);
  if (!o?.waageStand || !swKonto().token) return null;
  try { return (await swAbruf(`/api/app/stand/${o.waageStand}/besuch`, { method: 'POST', body: JSON.stringify({ an }) })).besuch; }
  catch { return null; }
}
async function swBesuchGebucht(id) {
  try { return (await swAbruf(`/api/app/besuch/${id}/gebucht`, { method: 'POST', body: '{}' })).neu; } catch { return false; }
}

// ---------- Besuche am Stand (NFC-Aufkleber) → Arbeitszeit ----------
// Läuft beim Öffnen der App und jede Minute: ein mit NFC begonnener Besuch zeigt die Uhr-Leiste; ein beendeter Besuch
// (zweiter Scan oder nach 4 h) wird als Arbeitszeit gebucht – genau einmal, auch wenn mehrere Handys die App haben.
let swAbgleichLaeuft = false, swAbgleichZuletzt = 0;
async function swBesucheAbgleich(sofort) {
  if (!swKonto().token || !db.standorte.some(o => o.waageStand) || swAbgleichLaeuft) return;
  if (!sofort && Date.now() - swAbgleichZuletzt < 55000) return;
  swAbgleichLaeuft = true; swAbgleichZuletzt = Date.now();
  try {
    const liste = (await swAbruf('/api/app/besuche?seit=' + (Math.floor(Date.now() / 1000) - 30 * 86400))).besuche;
    let geaendert = false;
    for (const b of liste) {
      const ort = db.standorte.find(o => o.waageStand === b.stand), u = db.einstellungen.uhr;
      if (!ort) continue;
      if (b.ende == null) {                                   // läuft (z. B. per NFC begonnen) → Uhr-Leiste zeigen
        if (!u) { db.einstellungen.uhr = { start: b.start * 1000, standortId: ort.id, besuchId: b.id, quelle: b.quelle }; geaendert = true; }
        else if (u.standortId === ort.id && !u.besuchId) { u.besuchId = b.id; geaendert = true; }
        continue;
      }
      if (b.gebucht || (u?.besuchId === b.id && u.beendet)) continue;   // schon gebucht bzw. Buchung in der App offen
      if (db.arbeitszeiten.some(a => a.besuchId === b.id)) { swBesuchGebucht(b.id); continue; }
      if (!(await swBesuchGebucht(b.id))) continue;            // ein anderes Handy hat ihn schon gebucht
      const hinweis = [b.quelle === 'nfc' ? 'NFC-Aufkleber' : 'Arbeitszeit-Uhr', b.auto_ende ? 'nach 4 h von selbst beendet – bitte Ende prüfen' : ''].filter(Boolean).join(', ');
      db.arbeitszeiten.push({ id: uid(), lohn: lohn(), standortId: ort.id, taetigkeit: 'Durchsicht', start: lokal(b.start * 1000), ende: lokal(b.ende * 1000),
        minuten: Math.max(1, Math.round((b.ende - b.start) / 60)), datum: lokal(b.start * 1000).slice(0, 10), notiz: hinweis, besuchId: b.id });
      if (u?.besuchId === b.id) delete db.einstellungen.uhr;
      geaendert = true;
    }
    if (geaendert) { speichern(); render(); }
  } catch { /* kein Netz: beim nächsten Mal */ }
  finally { swAbgleichLaeuft = false; }
}
setInterval(() => { if (document.visibilityState === 'visible') swBesucheAbgleich(); }, 60000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') swBesucheAbgleich(); });
setTimeout(() => swBesucheAbgleich(true), 1500);

// Karte am Stand: Adresse für den Aufkleber, auf Android direkt beschreiben (Web NFC)
function swNfcKarte(stand) {
  const url = String(swKonto().server || '').replace(/\/$/, '') + '/nfc/' + stand, web = 'NDEFReader' in window;
  return `<div class="karte" style="margin-top:12px"><h4>📲 NFC-Aufkleber am Stand</h4>
    <div class="klein-t">Handy an den Aufkleber halten: Arbeit beginnt (Waage im Bearbeitungsmodus, keine Meldungen).
      Nochmal halten: Ende – die Zeit kommt unter Arbeitszeit an. Nach 4 h endet es von selbst. Beim ersten Mal einmal anmelden.</div>
    <div style="margin:6px 0;word-break:break-all"><code>${esc(url)}</code></div>
    <div class="zeile">${web ? `<button onclick="swNfcSchreiben(${jsText(url)})">📲 Aufkleber beschreiben</button>` : ''}
      <button onclick="navigator.clipboard?.writeText(${jsText(url)}).then(()=>alert('Adresse kopiert'))">📋 Adresse kopieren</button></div>
    <div class="klein-t leise">${web ? 'Nach dem Drücken einen leeren Aufkleber (NTAG213/215) an die Rückseite des Handys halten.'
      : 'iPhone: Aufkleber mit der App „NFC Tools“ beschreiben (Datensatz „URL“, Adresse oben einfügen).'}
      Der Server muss von außen erreichbar sein (https-Adresse, nicht localhost). Wetterfesten Aufkleber nehmen, nicht direkt auf Metall.</div></div>`;
}
async function swNfcSchreiben(url) {
  try { await new NDEFReader().write({ records: [{ recordType: 'url', data: url }] }); alert('Aufkleber beschrieben.'); }
  catch (e) { alert('Hat nicht geklappt: ' + e.message); }
}

// ---------- Push ----------
const swPushDa = () => typeof navigator !== 'undefined' && 'serviceWorker' in navigator && typeof window !== 'undefined' && 'PushManager' in window;
// Neues Browser-Abo mit dem Schlüssel des Servers (Erlaubnis muss schon da sein)
async function swPushNeu(reg) {
  const k = (await swAbruf('/api/app/push/schluessel')).schluessel;
  const roh = atob(k.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - k.length % 4) % 4));
  return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: Uint8Array.from(roh, c => c.charCodeAt(0)) });
}
async function swPush() {
  if (!swPushDa()) return alert('Dieser Browser kann keine Push-Meldungen. iPhone: die App zum Home-Bildschirm hinzufügen und von dort öffnen (iOS 16.4+).');
  try {
    const reg = await navigator.serviceWorker.ready;
    const alt = await reg.pushManager.getSubscription();
    if (alt && !confirm('Meldungen sind eingeschaltet. Test senden? (Abbrechen = ausschalten)')) {
      await swAbruf('/api/app/push/abbestellen', { method: 'POST', body: JSON.stringify({ endpoint: alt.endpoint }) });
      await alt.unsubscribe();
      swPushHinweis = '';
      return alert('Meldungen ausgeschaltet.');
    }
    if (!alt) {
      if (await Notification.requestPermission() !== 'granted') return alert('Ohne Erlaubnis keine Meldungen.');
      await swAbruf('/api/app/push/abo', { method: 'POST', body: JSON.stringify(await swPushNeu(reg)) });
    } else {                                                         // Abo im Browser: am Server (wieder) an diese Anmeldung hängen
      const satz = await swPushAnmelden();
      if (satz !== 'ok' && satz !== 'neu') return alert(satz === 'aus' ? 'Meldungen bitte aus- und wieder einschalten.' : satz);
    }
    const r = await swAbruf('/api/app/push/test', { method: 'POST', body: '{}' });
    // Server ab Aufgabe 7: abos = Abos dieses Kontos für diese Anmeldung; älterer Server ohne Feld: wie bisher
    if (r.abos === 0) { swPushHinweis = 'Meldungen bitte aus- und wieder einschalten.'; return alert(swPushHinweis); }
    swPushHinweis = '';
    alert('Meldungen eingeschaltet – eine Testmeldung ist unterwegs.');
  } catch (e) { alert('Meldungen: ' + e.message); }
}
// Server ab Aufgabe 7: ein Push-Abo hängt an der Anmeldung und ist nach Abmelden/Passwortwechsel/Ablauf am Server weg, im Browser aber
// noch da – dann kämen still keine Meldungen. Darum: hat der Browser ein Abo und gilt die Erlaubnis (= Meldungen in der App eingeschaltet),
// das vorhandene Abo noch einmal an push/abo schicken – ohne Erlaubnis-Dialog. Gehört es am Server einem anderen Konto (409 push_fremd,
// z. B. zweites Konto am Handy): abbestellen, neu abonnieren, anmelden. 400/403 (z. B. Push-Dienst nicht erlaubt): ruhiger Satz.
// Rückgabe: 'ok' | 'neu' | 'aus' (kein Abo) | Satz für den Menschen. swPushHinweis steht gelb auf der Seite „Meldungen“.
let swPushHinweis = '', swPushLaeuft = null;
function swPushAnmelden() {
  if (swPushLaeuft) return swPushLaeuft;
  swPushLaeuft = (async () => {
    if (!swKonto().token || !swPushDa()) return 'aus';
    if (typeof Notification !== 'undefined' && Notification.permission !== 'granted') return 'aus';
    let reg, alt;
    try { reg = await navigator.serviceWorker.ready; alt = await reg.pushManager.getSubscription(); } catch { return 'aus'; }
    if (!alt) return 'aus';
    try {
      await swAbruf('/api/app/push/abo', { method: 'POST', body: JSON.stringify(alt) });
      swPushHinweis = ''; return 'ok';
    } catch (e) {
      if (e.fehler === 'push_fremd') {
        try {
          await alt.unsubscribe();
          await swAbruf('/api/app/push/abo', { method: 'POST', body: JSON.stringify(await swPushNeu(reg)) });
          swPushHinweis = ''; return 'neu';
        } catch { swPushHinweis = 'Meldungen bitte aus- und wieder einschalten.'; return swPushHinweis; }
      }
      if (e.status === 400 || e.status === 403) { swPushHinweis = e.message || 'Meldungen bitte aus- und wieder einschalten.'; return swPushHinweis; }
      return 'ok';                                                   // kein Netz, Server kurz weg: beim nächsten Mal (keine Meldung)
    }
  })().finally(() => { swPushLaeuft = null; });
  return swPushLaeuft;
}

// Aus einer Push-Meldung geöffnet (./#stockwaage) → gleich auf die Seite
window.addEventListener('load', () => { if (location.hash === '#stockwaage' && typeof gehe === 'function') { history.replaceState(null, '', location.pathname); gehe('stockwaage'); } });

// ---------- Daten teilen, Karte, Konto, Betreiber (Server für viele Kunden) ----------
// Jede Stufe ist eine eigene Einwilligung: Text lesen, Häkchen „gelesen und einverstanden“, dann Erlauben. Widerruf jederzeit.
// Standort und Ertrag schickt die App nur mit der jeweiligen Einwilligung an den Server (Standplätze mit Waage).
let swTeilen = null, swKarteDaten = null, swBetrieb = null, swKarteObj = null;
const swSeite = was => { swAnsicht = was; swFehler = ''; swSchloss = null; swLeiste = null; swTeilen = swKarteDaten = swBetrieb = swSitz = null; swGeladen = {}; swStopp(); render(); };
// Einmal laden je Öffnen einer Seite: während des Ladens und nach einem Fehler nicht neu fragen – sonst fragt jedes Zeichnen wieder
// (z. B. 403 „freischaltung“ bei „Daten teilen“ → Abfrage ohne Ende). swSeite (neues Öffnen) setzt es zurück.
let swGeladen = {};
function swEinmal(was, fn) { if (swGeladen[was]) return; swGeladen[was] = true; return swNeuLaden(fn); }
// Fehler aus swAbruf merken: Text und – bei 402 – die nötige Stufe (sonst bliebe ein altes Schloss stehen);
// Freischaltung, Löschfrist, Warten und Archiv als ruhiger Hinweis (wie das Stufen-Schloss kein Grund zum Abmelden)
function swFehlerVon(e) {
  swFehler = e.message;
  swSchloss = e.stufe || (e.fehler === 'freischaltung' ? 'freischaltung' : SW_RUHIG.includes(e.fehler) ? 'hinweis' : null);
}
// swSchloss: nötige Stufe aus einer 402-Antwort → Schloss statt roter Zeile; 'lizenz' = eigener Server in der Einrichtung, 'freischaltung'
// = Konto wartet auf den Betreiber, 'hinweis' = andere ruhige Antwort → gelber Hinweis
const swFehlerZeile = () => !swFehler ? '' : swSchloss === 'lizenz' || swSchloss === 'hinweis' ? `<ul class="hinweise"><li>${esc(swFehler)}</li></ul>`
  : swSchloss === 'freischaltung' ? `<ul class="hinweise"><li>${esc(swFehler)}${swAnsicht === 'konto' ? ''
    : ' – <a href="#" onclick="swSeite(\'konto\');return false">Konto &amp; Stufe</a>'}</li></ul>`
  : swSchloss ? `<ul class="hinweise"><li class="schloss-zeile">${schloss(swSchloss, swFehler)} ${esc(swFehler)}</li></ul>`
  : `<ul class="hinweise"><li class="rot">${esc(swFehler)}</li></ul>`;
const swZeit = ms => ms ? new Date(ms).toLocaleString('de-AT', { dateStyle: 'medium', timeStyle: 'short' }) : '';

async function swNeuLaden(fn) {
  try { await fn(); swFehler = ''; swSchloss = null; } catch (e) { swFehlerVon(e); }
  if (ansicht === 'stockwaage') render();
}

function swTeilenSeite() {
  main().innerHTML = kopf('Daten teilen', swZurueck()) + swFehlerZeile() +
    `<p class="klein-t leise" style="max-width:680px">Freiwillig und jederzeit widerrufbar. Ohne Freigabe funktioniert die Waage genauso.
      Deine Daten sieht sonst niemand – auch der Betreiber des Servers nicht. Genaueres:
      <a href="#" onclick="swDatenschutz();return false">Datenschutzerklärung</a>.</p>` +
    (swTeilen == null ? (swGeladen.teilen && swFehler ? '' : '<p class="leise">Lade …</p>') : swTeilen.map(f => {
      const fehlt = f.braucht.filter(b => !swTeilen.find(x => x.stufe === b)?.aktiv).map(b => swTeilen.find(x => x.stufe === b)?.titel);
      return `<div class="karte" style="max-width:680px;margin-bottom:10px"><h4>${f.aktiv ? '✅' : '⬜'} ${esc(f.titel)}</h4>
        <p class="klein-t">${esc(f.text)}</p>
        ${f.aktiv ? `<div class="klein-t leise">Erlaubt am ${swZeit(f.erteilt)}</div>
            <button style="margin-top:6px" onclick="swFreigabe(${jsText(f.stufe)},false)">Widerrufen</button>
            ${f.stufe === 'standort' ? `<button style="margin-top:6px" onclick="swOrteSenden(true)">📍 Standorte jetzt übertragen</button>` : ''}
            ${f.stufe === 'ertrag' ? `<button style="margin-top:6px" onclick="swErtragSenden(true)">🍯 Ertragsdaten jetzt übertragen</button>` : ''}`
          : fehlt.length ? `<div class="klein-t leise">Zuerst „${esc(fehlt.join('“, „'))}“ erlauben.</div>`
          : `${f.veraltet ? '<div class="klein-t"><b>Neue Fassung – bitte lesen und neu bestätigen</b></div>' : ''}
            <label class="klein-t" style="display:flex;gap:8px;align-items:flex-start;margin-top:6px"><input type="checkbox" id="sw-ok-${esc(f.stufe)}" style="width:auto">
              Ich habe den Text gelesen und bin einverstanden, dass diese Daten gespeichert und so verwendet werden.</label>
            <button class="haupt" style="margin-top:6px" onclick="swFreigabe(${jsText(f.stufe)},true,${Number(f.version)})">Erlauben</button>
            ${f.veraltet ? `<button style="margin-top:6px" onclick="swFreigabe(${jsText(f.stufe)},false)">Widerrufen</button>` : ''}
            ${f.widerrufen ? `<div class="klein-t leise">Widerrufen am ${swZeit(f.widerrufen)}</div>` : ''}`}
      </div>`; }).join(''));
  if (swTeilen == null) swEinmal('teilen', async () => { swTeilen = (await swAbruf('/api/app/freigaben')).freigaben; });
}

async function swFreigabe(stufe, an, version) {
  if (an && !$('#sw-ok-' + stufe)?.checked) { swFehler = 'Bitte zuerst das Häkchen „gelesen und einverstanden“ setzen.'; swSchloss = null; return render(); }
  const titel = swTeilen.find(x => x.stufe === stufe)?.titel;
  if (!an && !confirm(`„${titel}“ widerrufen?` + (stufe === 'standort' ? ' Die gespeicherten Standorte werden gelöscht, die Karte wird mit widerrufen.' :
    stufe === 'ertrag' ? ' Die gespeicherten Ertragsdaten werden gelöscht. Die Datensammlung bleibt ohne Bezug zu dir: Lage auf 1 km vergröbert, Name und Konto nicht enthalten.' :
    stufe === 'satellit' ? ' Die gemeldeten Standplätze und alle Satelliten- und Waldtracht-Werte deiner Standplätze werden gelöscht; die Datensammlung (Ertragsdaten) bleibt vergröbert ohne Bezug zu dir.' : ''))) return;
  await swNeuLaden(async () => {
    swTeilen = (await swAbruf('/api/app/freigaben', { method: 'POST', body: JSON.stringify({ stufe, an, version }) })).freigaben;
    if (an && stufe === 'standort') await swOrteSenden();
    if (an && stufe === 'ertrag') await swErtragSenden();
    if (an && stufe === 'satellit') { satSchreiben({ ...satStand(), frei: true, veraltet: false, ft: Date.now() }, satWiderrufe); await satMelden(true); }
    if (!an && stufe === 'satellit') satVergessen();
  });
}

// Standplätze mit Waage und Koordinaten → Server (nur mit Einwilligung „GPS-Standort“; der Server lehnt sonst ab)
async function swOrteSenden(melden) {
  const orte = db.standorte.filter(o => o.waageStand && hatKoord(o));
  for (const o of orte) await swAbruf(`/api/app/stand/${o.waageStand}/ort`, { method: 'POST', body: JSON.stringify({ lat: o.lat, lon: o.lon }) });
  if (melden) alert(orte.length ? `${orte.length} Standort(e) übertragen.` : 'Kein Standplatz mit Waage und Koordinaten – zuerst beim Stand den Standplatz wählen und am Standplatz die Lage eintragen.');
}
// Ertrag je Jahr: Honigernte am Standplatz, Mitte des Trachtpotenzials, Völker; entf: Randwert der Entfernung, mit dem das
// Potenzial gerechnet ist (1 = ohne Entfernung, auch alte Jahre ohne Angabe; ohne Potenzial null) – alte und neue Zahlen trennbar
async function swErtragSenden(melden) {
  let n = 0;
  for (const o of db.standorte.filter(o => o.waageStand)) {
    const jahre = [...new Set([...Object.keys(o.potenzial || {}), ...db.ernten.map(e => e.datum?.slice(0, 4)).filter(Boolean)])].map(jahr => {
      const p = o.potenzial?.[jahr], kg = ernteAm(o, jahr);
      return { jahr: +jahr, ernte_kg: kg || null, potenzial_kg: p ? Math.round((p.min + p.max) / 2) : null,
        voelker: db.voelker.filter(v => v.standortId === o.id && v.status !== 'aufgelöst').length, entf: p ? Number(p.entf ?? 1) : null };
    }).filter(j => j.ernte_kg || j.potenzial_kg);
    if (jahre.length) { await swAbruf(`/api/app/stand/${o.waageStand}/ertrag`, { method: 'POST', body: JSON.stringify({ jahre }) }); n += jahre.length; }
  }
  if (melden) alert(n ? `${n} Jahreswert(e) übertragen.` : 'Keine Ernte oder kein Trachtpotenzial an Standplätzen mit Waage gefunden.');
}

// Karte: Stände anderer Teilnehmer, nur ungefähr (Kreis = Unschärfe), mit vereinfachten Werten
function swKarteSeite() {
  const d = swKarteDaten;
  main().innerHTML = kopf('Karte der Stände', swZurueck()) + swFehlerZeile() +
    (d == null ? (swGeladen.karte && swFehler ? '' : '<p class="leise">Lade …</p>') : !d.aktiv ? `<div class="karte">${esc(d.grund)}</div>` :
      `<p class="klein-t leise">${d.staende.length} Stände · Lage absichtlich ungenau (bis ${zahl(d.unschaerfe_m)} m verschoben), auch dein eigener. Werte der letzten 7 Tage.</p>
       <div id="sw-karte" style="height:62vh;border-radius:10px"></div>`);
  if (d == null) return swEinmal('karte', async () => { swKarteDaten = await swAbruf('/api/app/karte'); });
  if (!d.aktiv || typeof L === 'undefined') return;
  swKarteObj?.remove();
  swKarteObj = L.map('sw-karte').setView([47.6, 14.1], 7);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 15, attribution: '© OpenStreetMap' }).addTo(swKarteObj);
  const w = (x, e, n = 1) => x == null ? '–' : zahl(x, n) + ' ' + e, punkte = [];
  for (const s of d.staende) {
    const farbe = s.eigener ? '#1f6feb' : '#e0a100', v = s.werte;
    L.circle([s.lat, s.lon], { radius: d.unschaerfe_m, color: farbe, weight: 1, fillOpacity: 0.15 }).addTo(swKarteObj)
      .bindPopup(`<b>${s.eigener ? 'Dein Stand' : 'Stand ' + esc(String(s.id ?? '').slice(0, 4))}</b><br>${esc(v.voelker)} Völker · gesamt ${w(v.gesamt_kg, 'kg', 0)}<br>
        Tageszunahme Ø ${v.tageszunahme_kg == null ? '–' : (v.tageszunahme_kg > 0 ? '+' : '') + zahl(v.tageszunahme_kg, 2) + ' kg'} je Volk<br>
        Varroa ${w(v.varroa_je_1000, '‰')} · ${w(v.temperatur_c, '°C')}<br>Wind ${w(v.wind_ms, 'm/s')} · Regen ${w(v.regen_mm, 'mm')}`);
    punkte.push([s.lat, s.lon]);
  }
  if (punkte.length) swKarteObj.fitBounds(punkte, { padding: [30, 30], maxZoom: 14 });
}

// Konto & Stufe: ohne Anmeldung Anmelden und Registrieren; angemeldet Deine Stufe, Konto, Passwort, eigene Daten, Konto löschen
function swKontoSeite() {
  const a = swKonto(), k = a.konto || {};
  if (!a.token) return swEinstiegSeite(a);
  main().innerHTML = kopf('Konto &amp; Stufe', swZurueck()) + swFehlerZeile() + swZustandKarte(k) + `<div class="raster">
    ${swStufeKarte(a)}
    <div class="karte"><h4>${esc(k.name || k.benutzer || '')}</h4><div class="klein-t">Benutzer ${esc(k.benutzer || '–')}${k.email ? ' · ' + esc(k.email) : ''}<br>
      ${k.rolle === 'betreiber' ? 'Betreiber des Servers' : 'Kunde'}<br>Server ${esc(a.server)} · <a href="#" onclick="swAbmelden();return false">abmelden</a></div></div>
    <div class="karte"><h4>Passwort ändern</h4>
      <label>Altes Passwort<input id="sw-pa" type="password" autocomplete="current-password"></label>
      <label>Neues Passwort (mind. 8 Zeichen)<input id="sw-pn" type="password" autocomplete="new-password"></label>
      <button class="haupt" style="margin-top:8px" onclick="swPasswort()">Ändern</button>
      <div class="klein-t leise">Danach ist das Konto auf allen Geräten abgemeldet.</div></div>
    ${swSitzungenKarte()}
    <div class="karte"><h4>Meine Daten</h4><p class="klein-t">Alles, was der Server über dich speichert, als ZIP (Konto, Einwilligungen, Messwerte als CSV).</p>
      <button onclick="swMeineDaten()">⬇ Herunterladen</button></div>
    <div class="karte"><h4>Konto löschen</h4><p class="klein-t">Dein Konto wird gesperrt und in 30 Tagen gelöscht. Bis dahin kann es der Betreiber zurückholen.
      Danach sind Konto, alle Stände, Messwerte, Bilder und Freigaben am Server weg. Die Daten in dieser App bleiben.</p>
      <label>Passwort zur Bestätigung<input id="sw-pl" type="password" autocomplete="current-password"></label>
      <button style="margin-top:8px" onclick="swKontoLoeschen()">🗑 Konto löschen</button></div></div>`;
  if (swSitz?.token !== a.token) swSitzungenLaden();
}
// Zustand des Kontos (Server ab Aufgabe 3): wartet auf die Freischaltung bzw. wird gelöscht – mit Knopf zum Nachfragen
function swZustandKarte(k) {
  const z = k.zustand;
  if (z !== 'wartet' && z !== 'loeschung') return '';
  const text = z === 'wartet' ? SW_FEHLER_TEXT.freischaltung
    : `Dieses Konto wird ${swTag(k.loeschung_am) ? 'am ' + swTag(k.loeschung_am) : 'bald'} gelöscht. Der Betreiber kann es zurückholen.`;
  return `<ul class="hinweise"><li>${esc(text)}${z === 'wartet' ? ' Bis dahin gehen nur Konto ansehen, Passwort ändern, abmelden und Konto löschen; die App am Handy geht wie bisher.' : ''}
    <div style="margin-top:6px"><button class="klein" onclick="swStufeNeu()">↻ Beim Server nachfragen</button></div></li></ul>`;
}
// Meine Anmeldungen (Server ab Aufgabe 3): jedes Gerät mit eigener Anmeldung; „Alle anderen abmelden“ beendet alle außer diesem.
// swSitz gehört zur Anmeldung (token), damit nach einem Wechsel des Kontos neu geladen wird. Älterer Server ohne Liste (404): ruhiger Satz.
let swSitz = null;     // { token, laedt } | { token, liste } | { token, fehlt } | { token, fehler }
async function swSitzungenLaden() {
  const token = swKonto().token;
  swSitz = { token, laedt: true };
  let neu;
  try { const j = await swAbruf('/api/app/sitzungen'); neu = { token, liste: Array.isArray(j.sitzungen) ? j.sitzungen : [] }; }
  catch (e) { neu = { token, ...(e.status === 404 ? { fehlt: true } : { fehler: e.message }) }; }
  if (swSitz?.token === token) swSitz = neu;
  if (ansicht === 'stockwaage' && swAnsicht === 'konto') render();
}
function swSitzungenKarte() {
  const s = swSitz, liste = s?.liste || [], andere = liste.filter(x => !x.diese).length;
  const zeit = unix => Number(unix) > 0 ? swZeit(Number(unix) * 1000) : '–';
  const inhalt = !s || s.laedt ? '<p class="leise klein-t">Lade …</p>'
    : s.fehlt ? '<p class="klein-t leise">Dieser Server zeigt die Anmeldungen noch nicht an.</p>'
    : s.fehler ? `<p class="klein-t leise">Liste gerade nicht abrufbar: ${esc(s.fehler)}</p>`
    : tabelle(['Gerät', 'angemeldet seit', 'zuletzt'], liste.map(x => [x.diese ? '<b>dieses Gerät</b>' : 'anderes Gerät', zeit(x.erstellt),
      Number(x.zuletzt) > 0 ? swVor(Number(x.zuletzt) * 1000) : '–']));
  return `<div class="karte"><h4>Meine Anmeldungen</h4>${inhalt}
    ${andere ? `<button style="margin-top:8px" onclick="swAndereAbmelden()">Alle anderen abmelden</button>` : ''}
    <div class="klein-t leise">Jedes Handy und jeder Browser, mit dem du dich angemeldet hast. Kennst du eine Anmeldung nicht: alle anderen abmelden und das Passwort ändern.</div></div>`;
}
async function swAndereAbmelden() {
  if (!confirm('Alle anderen Anmeldungen beenden? Dieses Handy bleibt angemeldet.')) return;
  try {
    const j = await swAbruf('/api/app/sitzungen/abmelden', { method: 'POST' });
    const n = Number(j.beendet) || 0;
    alert(n === 1 ? '1 andere Anmeldung beendet.' : `${n} andere Anmeldungen beendet.`);
  } catch (e) { alert('Nicht abgemeldet: ' + e.message); }
  await swSitzungenLaden();
}
// Karte „Deine Stufe“: Name, bis, Quelle in Worten, Ablauf-Hinweis, eigener Server mit Lizenz
function swStufeKarte(a) {
  const s = stufeStand(), lz = s.lizenz, q = swQuelleText(s.quelle, s.rueckfall_waage);
  const datum = stufeDatum(s.bis), bis = s.jetzt === 'normal' ? '' : datum ? 'gültig bis ' + datum : 'ohne Ablauf';
  return `<div class="karte"><h4>Deine Stufe: ${esc(stufeName(s.jetzt))}</h4>
    ${bis || q ? `<div class="klein-t">${esc([bis, q].filter(Boolean).join(' · '))}</div>` : ''}
    ${s.hinweis_ablauf && datum ? `<ul class="hinweise" style="margin-top:8px"><li>${esc(swAblaufText(s))}</li></ul>` : ''}
    ${s.veraltet ? '<p class="klein-t">Seit über 7 Tagen keine Antwort vom Server – bis dahin gilt Normal. Alles am Handy bleibt.</p>' : ''}
    ${lz ? `<p class="klein-t">${lz.name ? 'Eigener Server – lizenziert für ' + esc(lz.name) : 'Eigener Server'}${lz.text ? ' – ' + esc(lz.text) : ''}
      · <a href="${esc(a.server)}/lizenz" target="_blank" rel="noopener">Lizenz</a></p>`
      : s.jetzt === 'normal' ? '<p class="klein-t leise">Mehr mit dem Server: Stockwaage koppeln – 1 Jahr Max inklusive · Betreiber fragen</p>' : ''}
    <button class="klein" style="margin-top:6px" onclick="swStufeNeu()">↻ Beim Server nachfragen</button></div>`;
}
async function swStufeNeu() {
  await swNeuLaden(async () => {
    const j = await swAbruf('/api/app/ich');
    swKontoSetzen({ ...swKonto(), konto: j.konto || swKonto().konto }); stufeMerken(j.stufe, j.lizenz);
  });
}
// Ohne Anmeldung: Anmelden und – sobald eine Server-Adresse dasteht – Registrieren (gleiches Adressfeld)
// Nach einem Fehler beim Registrieren stehen Adresse, Benutzername und E-Mail wieder da (swReg), das Passwort nicht
function swEinstiegSeite(a) {
  const r = swReg || {}, adresse = r.server || a.server || '';
  const srv = String(adresse).replace(/\/+$/, ''), regDa = !!swAdresse(srv);   // F4-N1: dieselbe Regel wie beim Tippen
  main().innerHTML = kopf('Konto &amp; Stufe') + swFehlerZeile() + `<div class="raster">
    <div class="karte"><h4>Anmelden</h4>
      <p class="klein-t leise">Einmal je Handy. Die Adresse ist die des Servers (eigener PC über Tailscale Funnel oder die Web-Adresse
        des Anbieters). Benutzername und Passwort: bei der Installation festgelegt oder vom Betreiber erhalten.</p>
      <label>Server-Adresse<input id="sw-server" value="${esc(adresse)}" placeholder="https://…" oninput="swServerTippen(this.value)" onchange="swServerVerlassen(this.value)"></label>
      <label>Benutzername<input id="sw-benutzer" value="${esc(a.benutzer || '')}" autocomplete="username" autocapitalize="none"></label>
      <label>Passwort <input id="sw-pw" type="password" autocomplete="current-password" onkeydown="if(event.key==='Enter')swAnmelden()"></label>
      <p class="klein-t leise">Mit der Anmeldung gilt die <a href="#" onclick="swDatenschutz();return false">Datenschutzerklärung</a> des Servers.</p>
      <button class="haupt" style="margin-top:10px" onclick="swAnmelden()">Anmelden</button></div>
    <div class="karte" id="sw-reg"${regDa ? '' : ' hidden'}>${swRegInnen(srv, r)}</div></div>`;
  // Plan 2026-11-29 kleine Funktionen (Spec 2.4): Text der Karte aus dem Merker; ist er älter als ein Tag oder fehlt, einmal fragen
  swRegGezeigt = { srv: swAdresse(srv), aus: swRegAus(swProbeLesen(swAdresse(srv))) };
  if (regDa) swProbeVielleicht(swAdresse(srv));
}
async function swPasswort() {
  const alt = $('#sw-pa').value, neu = $('#sw-pn').value;
  if (neu.length < 8) { swFehler = 'Das neue Passwort braucht mindestens 8 Zeichen.'; swSchloss = null; return render(); }
  try { await swAbruf('/api/app/passwort', { method: 'POST', body: JSON.stringify({ alt, neu }) }); }
  catch (e) { swFehlerVon(e); return render(); }
  alert('Passwort geändert – bitte mit dem neuen Passwort anmelden.');
  const k = swKonto(); swKontoSetzen({ server: k.server, benutzer: k.benutzer }); swAnsicht = 'liste'; swFehler = ''; swSchloss = null; render();
}
// Herunterladen mit Anmeldung im Kopf (nicht in der Adresse)
async function swDatei(pfad, name) {
  const k = swKonto();
  try {
    const r = await fetch(k.server + pfad, { headers: { Authorization: 'Bearer ' + k.token } });
    if (!r.ok) throw new Error(`Server antwortet ${r.status}`);
    const a = document.createElement('a'); a.href = URL.createObjectURL(await r.blob()); a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  } catch (e) { swFehlerVon(e); render(); }
}
const swMeineDaten = () => swDatei('/api/app/meine-daten', `stockwaage-${swKonto().konto?.benutzer || 'daten'}.zip`);
async function swKontoLoeschen() {
  const pw = $('#sw-pl').value;
  if (!pw) { swFehler = 'Bitte das Passwort eingeben.'; swSchloss = null; return render(); }
  if (!confirm('Konto wirklich löschen? Es wird sofort gesperrt und in 30 Tagen mit allen Daten am Server gelöscht. Bis dahin kann es der Betreiber zurückholen.')) return;
  let j;
  try { j = await swAbruf('/api/app/konto-loeschen', { method: 'POST', body: JSON.stringify({ passwort: pw }) }); }
  catch (e) { swFehlerVon(e); return render(); }
  // Server ab Aufgabe 3: loeschung_am = Tag der endgültigen Löschung; älterer Server oder wartendes Konto (sofort): gleich gelöscht
  const am = !j.sofort && swTag(j.loeschung_am);
  swKontoSetzen({ server: swKonto().server }); satVergessen(false); swAnsicht = 'liste'; swStaende = null; swSitz = null; swSchloss = 'hinweis';
  swFehler = am ? `Dein Konto ist gesperrt und wird am ${am} gelöscht. Bis dahin kann es der Betreiber zurückholen.` : 'Dein Konto ist gelöscht.';
  render();
}

// Betreiber: Konten verwalten, Karte ein/aus und Unschärfe, Auswertung der geteilten Daten
function swBetriebSeite() {
  const b = swBetrieb;
  main().innerHTML = kopf('Betrieb', swZurueck()) + swFehlerZeile() + (b == null ? (swGeladen.betrieb && swFehler ? '' : '<p class="leise">Lade …</p>') : `
    <div class="raster">
      ${swWaechterKarte(b.waechter, b.geladen)}
      <div class="karte"><h4>Neues Kundenkonto</h4>
        <label>Benutzername<input id="sw-kb" autocapitalize="none"></label><label>Name<input id="sw-kn"></label><label>E-Mail<input id="sw-ke" type="email"></label>
        <button class="haupt" style="margin-top:8px" onclick="swKundeNeu()">Anlegen</button>
        <div class="klein-t leise">Das Passwort wird einmal angezeigt – dem Kunden weitergeben, er ändert es dann selbst.</div></div>
      <div class="karte"><h4>Karte</h4>
        <label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="sw-ka" style="width:auto" ${b.karte.aktiv ? 'checked' : ''}> Karte für Teilnehmer freigeben</label>
        <label>Unschärfe der Lage (m, 50–5000)<input id="sw-ku" type="number" min="50" max="5000" step="50" value="${esc(b.karte.unschaerfe_m)}"></label>
        <button style="margin-top:8px" onclick="swKarteEinst()">Speichern</button>
        <div class="klein-t leise">Jeder Stand wird fest um 60–100 % dieses Werts verschoben angezeigt.</div></div>
      <div class="karte"><h4>Auswertung</h4><p class="klein-t">Nur Stände, deren Besitzer „Sensordaten“ oder „Ertragsdaten“ erlaubt haben – ohne Namen, Stand-Nummer und Standort.</p>
        <button onclick="swDatei('/api/app/betrieb/auswertung.csv','auswertung.csv')">⬇ auswertung.csv</button></div>
      <div class="karte"><h4>Angaben für die Datenschutzerklärung</h4>
        <label>Name / Firma<input id="sw-an" value="${esc(b.angaben?.name || '')}"></label>
        <label>Anschrift<textarea id="sw-aa" rows="2">${esc(b.angaben?.anschrift || '')}</textarea></label>
        <label>E-Mail<input id="sw-ae" type="email" value="${esc(b.angaben?.email || '')}"></label>
        <button style="margin-top:8px" onclick="swAngabenSpeichern()">Speichern</button>
        <a href="#" class="klein-t" style="margin-left:8px" onclick="swDatenschutz();return false">Erklärung ansehen</a></div>
      <div class="karte"><h4>Nachweise gelöschter Konten</h4>
        <p class="klein-t">Im Streitfall: Benutzername und E-Mail, wie der frühere Kunde sie nennt. Aufbewahrt 3 Jahre, ohne Namen.</p>
        <label>Benutzername<input id="sw-nb" autocapitalize="none"></label><label>E-Mail<input id="sw-ne" type="email"></label>
        <button style="margin-top:8px" onclick="swNachweiseSuchen()">Suchen</button><div id="sw-nachweise" class="klein-t"></div></div>
      ${swSatKarte(b.satellit)}
    </div>
    <h3>Konten</h3>` + tabelle(['Benutzer', 'Name', 'Rolle', 'Stände', 'Satellit', 'Seit', ''], b.kunden.map(x => [
      esc(x.benutzer) + (x.gesperrt ? ' ' + marke('gesperrt', 'rot') : ''), esc(x.name || '') + (x.email ? `<div class="klein-t leise">${esc(x.email)}</div>` : ''),
      x.rolle === 'betreiber' ? 'Betreiber' : 'Kunde', esc(x.staende), swSatKunde(b.satellit, x.id), x.angelegt ? fmtD(new Date(x.angelegt).toISOString().slice(0, 10)) : '',
      x.id === swKonto().konto?.id ? '<span class="leise klein-t">du</span>' :
        `<button class="klein" onclick="swKundeTun(${Number(x.id)},'passwort')">🔑 neues Passwort</button>
         <button class="klein" onclick="swKundeTun(${Number(x.id)},${jsText(x.gesperrt ? 'freigeben' : 'sperren')})">${x.gesperrt ? '🔓 freigeben' : '🔒 sperren'}</button>
         <button class="klein" onclick="swKundeTun(${Number(x.id)},'loeschen')">🗑</button>`])));
  if (b == null) swEinmal('betrieb', swBetriebLaden);
}
async function swBetriebLaden() {
  swBetrieb = { kunden: (await swAbruf('/api/app/betrieb/kunden')).kunden, karte: await swAbruf('/api/app/betrieb/karte'),
    angaben: (await swAbruf('/api/app/betrieb/angaben').catch(() => ({}))).angaben,
    satellit: await swAbruf('/api/app/betrieb/satellit').catch(() => null),
    waechter: await swAbruf('/api/app/betrieb/waechter').catch(() => null), geladen: Date.now() };   // alter Server ohne Wächter: 404 → keine Karte
}
// Plan 2026-12-27 Wächter (Spec 5): Der Server prüft sich selbst. Zeichen und Wörter wie auf der Betreiber-Seite; „seit“ und Knopf nur bei
// Warnung. '' = der Server kennt den Wächter noch nicht. jetzt = Zeitpunkt des Ladens, sonst würde eine offen liegende Seite „prüft nicht mehr“ melden
const SW_WAECHTER_ALT = 45 * 6e4;   // geprüft wird alle 15 min
const SW_WAECHTER = { ok: ['●', 'in Ordnung', ''], warnung: ['▲', 'Warnung', 'rot-t'], hinweis: ['○', 'Hinweis', 'leise'], aus: ['–', 'aus', 'leise'], unbekannt: ['?', 'unbekannt', 'leise'] };
function swWaechterZeile(p) {
  const [zeichen, wort, klasse] = Object.hasOwn(SW_WAECHTER, p.zustand) ? SW_WAECHTER[p.zustand] : SW_WAECHTER.unbekannt;
  const mehr = p.zustand !== 'warnung' ? '' : `<div class="klein-t leise">seit ${esc(swZeit(p.seit) || '–')}</div>
    ${p.stumm ? `<button class="klein" onclick="swWaechterStumm(${jsText(p.name)},false)">wieder erinnern</button>`
      : `<button class="klein" onclick="swWaechterStumm(${jsText(p.name)},true)">nicht mehr erinnern</button>`}`;
  return [`<span class="${klasse}" role="img" title="${wort}" aria-label="${wort}">${zeichen}</span>`, esc(p.titel), esc(p.text) + mehr];
}
function swWaechterKarte(w, jetzt = Date.now()) {
  if (!w || w.waechter !== 1 || !Array.isArray(w.pruefungen)) return '';
  const pr = w.pruefungen, n = pr.filter(p => p.zustand === 'warnung').length, zeit = swZeit(w.geprueft) || '–';
  // Rangfolge: Warnungen, prüft nicht mehr, wird noch geprüft, in Ordnung
  const stand = n ? `<p class="rot-t">⚠ ${n} ${n === 1 ? 'Warnung' : 'Warnungen'}</p>`
    : !(jetzt - w.geprueft < SW_WAECHTER_ALT) ? `<p class="rot-t">⚠ Wächter prüft nicht mehr – letzte Prüfung ${esc(zeit)}</p>`
    : pr.some(p => !Object.hasOwn(SW_WAECHTER, p.zustand) || p.zustand === 'unbekannt') ? '<p class="leise">wird noch geprüft</p>'
    : '<p>alles in Ordnung</p>';
  return `<div class="karte" style="grid-column:1/-1"><h4>Wächter</h4>${!pr.length ? '<p class="klein-t leise">Die erste Prüfung läuft 2 Minuten nach dem Start.</p>'
    : `<div class="klein-t leise">geprüft ${esc(zeit)}</div>${stand}${tabelle(['', 'Prüfung', 'Ergebnis'], pr.map(swWaechterZeile))}`}</div>`;
}
function swWaechterStumm(name, wert) {
  return swNeuLaden(async () => {
    try { await swAbruf('/api/app/betrieb/waechter', { method: 'POST', body: JSON.stringify({ pruefung: name, stumm: wert }) }); }
    catch (e) { if (e.status !== 409) throw e; }   // 409: Die Warnung ist schon zu Ende – kein Fehler, die neu geladene Karte zeigt es
    await swBetriebLaden();
  });
}
// Satellit (Betreiber): Verbrauch, Stufe, Standplätze ohne Koordinaten, Sentinel-1, Geschichte neu
const SW_SAT_STUFE = { frei: 'frei – alles wird geholt', sparen: 'sparen – nur noch die laufende Saison, keine Geschichte und kein Sentinel-1',
  stopp: 'stopp – nichts mehr bis zum 1. des nächsten Monats' };
const SW_SAT_STATUS = { aktiv: 'fertig', geschichte: 'in Geschichte', wartet: 'wartet', fehler: 'Fehler' };
function swSatKarte(d) {
  if (d == null) return `<div class="karte"><h4>Satellit</h4><p class="klein-t leise">Satellit am Server nicht verfügbar.</p></div>`;
  const v = d.verbrauch || {}, s = d.standplaetze || {}, proz = Math.round((v.anteil || 0) * 100);
  const [j, m] = String(v.monat || '').split('-');
  return `<div class="karte"><h4>Satellit</h4>
    <div class="klein-t">Verbrauch ${m ? esc(+m + '/' + j) : ''}: ${zahl(v.pu || 0, 0)} PU von ${zahl(v.pu_monat || 0, 0)} (${esc(proz)} %), ${zahl(v.abfragen || 0)} Abfragen</div>
    <div class="klein-t">Stufe: ${esc(SW_SAT_STUFE[d.stufe] || d.stufe || '–')}</div>
    ${v.voll ? `<div class="klein-t rot">Kontingent erschöpft gemeldet</div>` : ''}
    <div class="klein-t">Standplätze: ${esc(s.gesamt || 0)} gesamt · ${esc(s.geschichte || 0)} in Geschichte · ${esc(s.fertig || 0)} fertig · ${esc(s.wartet || 0)} wartet${s.fehler ? ` · ${esc(s.fehler)} Fehler` : ''}</div>
    ${(d.fehler || []).length ? `<ul class="hinweise klein-t">${d.fehler.slice(0, 5).map(f => `<li>${swZeit(f.zeit)}: ${esc(f.text)}</li>`).join('')}</ul>` : ''}
    <label style="display:flex;gap:8px;align-items:center"><input type="checkbox" style="width:auto" ${d.sentinel1 ? 'checked' : ''} onchange="swSatS1(this.checked)"> Sentinel-1 (Radar) nutzen</label>
    ${swSatS1Felder(d.s1)}
    ${(d.liste || []).length ? tabelle(['Benutzer', 'Status', 'Radius', 'Geschichte bis', ''], d.liste.map(x => [esc(x.benutzer || '–'),
      esc(SW_SAT_STATUS[x.status] || x.status), esc(x.r_km) + ' km', x.geschichte_bis ? fmtD(x.geschichte_bis) : '–',
      `<button class="klein" onclick="swSatGeschichte(${Number(x.nr)})">Geschichte neu</button>`])) : '<div class="klein-t leise">Noch keine Standplätze gemeldet.</div>'}
  </div>`;
}
// Zelle in der Konten-Tabelle: Grenze (Standplätze) und Geschichte-Jahre je Kunde
function swSatKunde(d, id) {
  const k = d?.kunden?.find(x => x.id === id);
  if (!k) return '–';
  return `<label class="klein-t">Standplätze<input type="number" min="0" max="100" step="1" style="width:60px" value="${esc(k.grenze)}" onchange="swSatGrenze(${Number(id)},this.value)"></label>
    <label class="klein-t">Jahre<input type="number" min="0" max="5" step="1" style="width:50px" value="${esc(k.geschichte_jahre)}" onchange="swSatJahre(${Number(id)},this.value)"></label>
    <span class="klein-t leise">${esc(k.anzahl)} gemeldet</span>`;
}
const swSatKundeSetzen = (id, wert) => swNeuLaden(async () => { await swAbruf(`/api/app/betrieb/kunde/${id}/satellit`, { method: 'POST', body: JSON.stringify(wert) }); await swBetriebLaden(); });
// Nur ganze Zahlen ab 0 senden; leer oder ungültig → nichts senden, Hinweis, der bisherige Wert bleibt (leer ≠ 0)
function swSatKundeZahl(id, name, wert) {
  const roh = String(wert ?? '').trim();
  if (!/^\d+$/.test(roh)) { swFehler = 'Bitte eine ganze Zahl ab 0 eingeben – der bisherige Wert bleibt.'; swSchloss = null; render(); return; }
  return swSatKundeSetzen(id, { [name]: Number(roh) });
}
function swSatGrenze(id, wert) { return swSatKundeZahl(id, 'grenze', wert); }
function swSatJahre(id, wert) { return swSatKundeZahl(id, 'geschichte_jahre', wert); }
function swSatS1(an) {
  return swNeuLaden(async () => { await swAbruf('/api/app/betrieb/satellit', { method: 'POST', body: JSON.stringify({ sentinel1: an }) }); await swBetriebLaden(); });
}
// Sentinel-1 sparen (Betreiber): jede Einstellung kann die Zahl der Radarbilder nur senken; Standard = alles wie geplant
function swSatS1Felder(s) {
  if (!s) return '';
  const wahl = (n, opt) => `<select onchange="swSatS1Setzen(${jsText(n)},this.value)">${opt.map(([w, t]) => `<option value="${w}"${s[n] === w ? ' selected' : ''}>${t}</option>`).join('')}</select>`;
  return `<details class="klein-t"><summary>Sentinel-1 sparen</summary>
    <label>Bahn ${wahl('s1_bahn', [['alle', 'alle Überflüge'], ['eine', 'nur eine Bahnrichtung']])}</label>
    <div class="leise">Eine Bahnrichtung: etwa halb so viele Bilder, die Radarwerte sind besser vergleichbar.</div>
    <label>Höchstens <input type="number" min="0" max="1000" step="1" style="width:70px" value="${esc(s.s1_max_jahr)}" onchange="swSatS1Setzen('s1_max_jahr',this.value)"> Bilder je Standplatz und Jahr</label>
    <div class="leise">0 = unbegrenzt; nur gespeicherte Bilder zählen, Fehlversuche nicht.</div>
    <label>Geschichte <input type="number" min="0" max="5" step="1" style="width:50px" value="${esc(s.s1_jahre)}" onchange="swSatS1Setzen('s1_jahre',this.value)"> Jahre</label>
    <div class="leise">Wie viele vergangene Saisonen Radar bekommen; die laufende Saison immer.</div>
    <label style="display:flex;gap:8px;align-items:center"><input type="checkbox" style="width:auto" ${s.s1_nur_mahdsaison ? 'checked' : ''} onchange="swSatS1Setzen('s1_nur_mahdsaison',this.checked)"> Lücken nur Mai–September füllen</label>
    <label>Schnitte bestätigen ${wahl('s1_bestaetigung', [['alle', 'alle'], ['unscharf', 'nur unscharfe']])}</label>
    <div class="leise">Nur unscharfe: nur Schnitte, deren Datum um mehr als 4 Tage unsicher ist, und dann je ein Bild davor und danach.</div>
    <div class="leise">Wer eine Einstellung später lockert, holt schon erledigte Zeiträume nicht nach – das geht nur über „Geschichte neu“ (kostet Kontingent). Ausnahme: „Jahre“ vergrößern holt nach.</div>
  </details>`;
}
function swSatS1Setzen(name, wert) {
  const zahlFeld = name === 's1_max_jahr' || name === 's1_jahre', roh = String(wert ?? '').trim();
  if (zahlFeld && !/^\d+$/.test(roh)) { swFehler = 'Bitte eine ganze Zahl ab 0 eingeben – der bisherige Wert bleibt.'; swSchloss = null; render(); return; }   // leer ≠ 0 (unbegrenzt)
  const w = zahlFeld ? Number(roh) : wert;
  return swNeuLaden(async () => { await swAbruf('/api/app/betrieb/satellit', { method: 'POST', body: JSON.stringify({ [name]: w }) }); await swBetriebLaden(); });
}
async function swSatGeschichte(nr) {
  if (!confirm('Alle Satellitenwerte dieses Standplatzes löschen und die ganze Geschichte neu holen? Das kostet Kontingent (Rechen-Einheiten).')) return;
  await swNeuLaden(async () => { await swAbruf('/api/app/betrieb/satellit/geschichte', { method: 'POST', body: JSON.stringify({ nr, bestaetigt: true }) }); await swBetriebLaden(); });
}
async function swKundeNeu() {
  const benutzer = $('#sw-kb').value.trim(), name = $('#sw-kn').value.trim(), email = $('#sw-ke').value.trim();
  if (!benutzer) { swFehler = 'Benutzername fehlt.'; swSchloss = null; return render(); }
  await swNeuLaden(async () => {
    const j = await swAbruf('/api/app/betrieb/kunden', { method: 'POST', body: JSON.stringify({ benutzer, name, email }) });
    alert(`Konto „${benutzer}“ angelegt.\n\nPasswort (nur jetzt sichtbar): ${j.passwort}\n\nServer-Adresse: ${swKonto().server}`);
    await swBetriebLaden();
  });
}
async function swKundeTun(id, was) {
  const x = swBetrieb.kunden.find(k => k.id === id);
  const frage = { loeschen: `Konto „${x.benutzer}“ mit allen Ständen, Messwerten und Bildern endgültig löschen?`,
    sperren: `„${x.benutzer}“ sperren? Er wird sofort abgemeldet, die Daten bleiben.`, passwort: `Für „${x.benutzer}“ ein neues Passwort erzeugen? Das alte gilt dann nicht mehr.` }[was];
  if (frage && !confirm(frage)) return;
  await swNeuLaden(async () => {
    const j = await swAbruf(`/api/app/betrieb/kunde/${id}/${was}`, { method: 'POST' });
    if (j.passwort) alert(`Neues Passwort für „${x.benutzer}“ (nur jetzt sichtbar): ${j.passwort}`);
    await swBetriebLaden();
  });
}
async function swKarteEinst() {
  const aktiv = $('#sw-ka').checked, unschaerfe_m = Number($('#sw-ku').value);
  await swNeuLaden(async () => {
    swBetrieb.karte = await swAbruf('/api/app/betrieb/karte', { method: 'POST', body: JSON.stringify({ aktiv, unschaerfe_m }) });
  });
}

// Datenschutzerklärung des Servers (GET /datenschutz, ohne Anmeldung) in einem neuen Fenster
function swDatenschutz() {
  const k = swKonto(), srv = (k.server || ($('#sw-server')?.value || '')).trim().replace(/\/+$/, '');
  if (!/^https?:\/\//.test(srv)) return alert('Erst die Server-Adresse eintragen.');
  window.open(srv + '/datenschutz', '_blank', 'noopener');
}
async function swAngabenSpeichern() {
  const b = { name: $('#sw-an').value, anschrift: $('#sw-aa').value, email: $('#sw-ae').value };
  await swNeuLaden(async () => { swBetrieb.angaben = (await swAbruf('/api/app/betrieb/angaben', { method: 'POST', body: JSON.stringify(b) })).angaben; });
}
async function swNachweiseSuchen() {
  const ziel = $('#sw-nachweise');
  try {
    const n = (await swAbruf('/api/app/betrieb/nachweise', { method: 'POST', body: JSON.stringify({ benutzer: $('#sw-nb').value.trim(), email: $('#sw-ne').value.trim() }) })).nachweise;
    const d = ms => ms ? fmtD(new Date(ms).toISOString().slice(0, 10)) : '–';
    ziel.innerHTML = n.length ? tabelle(['Freigabe', 'Fassung', 'erteilt', 'widerrufen', 'Konto gelöscht', 'aufbewahrt bis'],
      n.map(x => [esc(x.stufe), esc(x.version), d(x.erteilt), d(x.widerrufen), d(x.geloescht), d(x.aufbewahren_bis)])) : '<p class="leise">Keine Nachweise zu diesen Angaben.</p>';
  } catch (e) { ziel.textContent = e.message; }
}

// ---------- Auswertungen ohne neue Sensoren (Server: lib/auswertung.js, Gedächtnisprotokoll 52) ----------
// Trachtverlauf und Rangliste der Völker, Ernte-Hinweis als Aufgabe, Jahresvergleich, Akku- und Funk-Übersicht,
// Kurztext in der Durchsicht, Zusammenfassung als Push nach Zeitplan (Seite „Meldungen“).
let swJahre = null;
const swKg = (x, n = 1) => (x >= 0 ? '+' : '') + zahl(x, n) + ' kg';
function swTrachtKarten(d) {
  const t = d.tracht;
  if (!t) return '';
  const r = t.rangliste, mit = (r?.voelker || []).filter(v => v.summe_kg != null);
  const k = [];
  if (t.ernte) k.push(`<div class="karte" style="border-left:4px solid #b45309"><h4>🍯 Tracht klingt ab – Ernte prüfen</h4>
    <div class="klein-t">Seit ${fmtD(t.ernte.trachtende)} kaum noch Zunahme (bester Tag davor ${swKg(t.ernte.bester_tag_kg)}, zusammen ${swKg(t.ernte.summe_kg)} je Volk in 3 Wochen).
      Eine Aufgabe „Ernte prüfen“ ist angelegt.</div></div>`);
  k.push(kurve('Tracht je Tag (Stand, Mittel je Volk)', (t.tage || []).map(x => ({ datum: x.tag, wert: x.eintrag_kg })), '#3d8b40', 'kg'));
  if (mit.length) k.push(`<div class="karte"><h4>🏆 Rangliste ${fmtD(r.von)}–${fmtD(r.bis)}</h4>
    <div class="klein-t leise">Tageseinträge (abends minus morgens) zusammengezählt, Tage mit Eingriff ausgelassen. Standmittel ${swKg(r.stand_mittel_kg)}.</div>
    ${tabelle(['Waage', 'Volk', 'Zunahme', 'zum Stand', 'nachts'], mit.map(v => { const vo = swVolkVon(swStandAktiv, v.volk); return [
      `<b>${esc(v.volk)}</b>`, vo ? esc(vo.name) : '–', swKg(v.summe_kg), marke(swKg(v.abweichung_kg), v.abweichung_kg < -0.5 ? 'rot' : v.abweichung_kg > 0.5 ? 'gruen' : ''),
      v.nacht_kg != null ? swKg(v.nacht_kg, 2) : '–']; }))}</div>`);
  k.push(`<div class="karte"><h4>📅 Jahresvergleich</h4>${swJahre && swJahre.stand === swStandAktiv ? swJahreSvg(swJahre.jahre)
    : `<button onclick="swJahreLaden()">Gewichtskurven der letzten Jahre laden</button>`}
    <div class="klein-t leise">Nachtgewicht je Tag, Mittel je Volk, eine Linie je Jahr.</div></div>`);
  return k.join('');
}
async function swJahreLaden() {
  try { swJahre = { stand: swStandAktiv, jahre: (await swAbruf(`/api/app/stand/${swStandAktiv}/jahresvergleich?jahre=4`)).jahre }; }
  catch (e) { swJahre = { stand: swStandAktiv, jahre: [], fehler: e.message }; }
  render();
}
function swJahreSvg(jahre) {
  const FARBEN = ['#a87400', '#2563eb', '#3d8b40', '#b42318'];
  const mit = jahre.filter(j => j.tage.length >= 2);
  if (!mit.length) return '<p class="leise klein-t">Noch keine Nachtgewichte.</p>';
  const werte = mit.flatMap(j => j.tage.map(t => t.kg));
  let lo = Math.min(...werte), hi = Math.max(...werte); if (hi === lo) hi = lo + 1;
  const mm = m => String(m).padStart(2, '0') + '-01';
  const x = t => (12 + (Date.parse('2001-' + t) - Date.parse('2001-01-01')) / (365 * 864e5) * 276).toFixed(1), y = kg => (92 - (kg - lo) / (hi - lo) * 72).toFixed(1);
  return `<svg viewBox="0 0 300 112" style="width:100%"><line x1="12" x2="288" y1="92" y2="92" stroke="#e6dcc4"/>
    ${[4, 7, 10].map(m => `<line x1="${x(mm(m))}" x2="${x(mm(m))}" y1="20" y2="92" stroke="#e6dcc4" stroke-dasharray="3 3"/>`).join('')}
    ${mit.map((j, i) => `<polyline fill="none" stroke="${FARBEN[i % 4]}" stroke-width="${j === mit[mit.length - 1] ? 2.4 : 1.4}" points="${j.tage.map(t => x(t.tag) + ',' + y(t.kg)).join(' ')}"/>`).join('')}
    <text x="12" y="14" font-size="9" fill="#7a6f5a">${zahl(hi, 1)} kg</text><text x="12" y="88" font-size="9" fill="#7a6f5a">${zahl(lo, 1)}</text>
    ${['Jän', 'Apr', 'Jul', 'Okt'].map((m, i) => `<text x="${x(mm(i * 3 + 1))}" y="106" font-size="9" fill="#7a6f5a">${m}</text>`).join('')}</svg>
    <div class="klein-t">${mit.map((j, i) => `<span style="color:${FARBEN[i % 4]}">■</span> ${esc(j.jahr)}`).join(' &nbsp; ')}</div>`;
}
function swAkkuKarte(d) {
  const a = d.akkus;
  if (!a) return '';
  const winter = [10, 11, 0, 1, 2].includes(new Date().getMonth());      // November–März: Akkus schwächeln in der Kälte
  const zeile = (name, wert, zeit, extra, warn) => [name, warn ? marke(wert, 'rot') : wert, zeit ? swVor(zeit * 1000) : '–', extra || ''];
  const zeilen = [];
  if (a.master) zeilen.push(zeile('Master', a.master.akku_v != null ? zahl(a.master.akku_v, 2) + ' V' : '–', a.master.zeit, a.master.lastabwurf ? 'Lastabwurf' : '', a.master.warnung));
  for (const s of a.slaves) zeilen.push(zeile(`Waage ${esc(s.volk)}`, s.spannung_v != null ? zahl(s.spannung_v, 2) + ' V' : '–', s.zeit, `${esc(s.messungen)} Messungen${s.fehlrunden ? `, <b>${esc(s.fehlrunden)} fehlen</b>` : ''}`, s.warnung));
  for (const k of a.knoten) zeilen.push(zeile(`${esc(k.art)} ${esc(k.knoten)}`, k.akku_mv != null ? zahl(k.akku_mv / 1000, 2) + ' V' : k.akku_prozent != null ? esc(k.akku_prozent) + ' %' : '–', k.zeit, `${esc(k.messungen)} Messungen`, k.warnung));
  for (const m of a.module) zeilen.push(zeile(`Rähmchen-Modul Volk ${esc(m.volk)}`, m.funk ? zahl(m.akku_mv / 1000, 2) + ' V' : 'Kabel', m.zeit, '', m.warnung));
  if (!zeilen.length) return '';
  return `<div class="karte" style="margin-top:12px${a.warnungen && winter ? ';border-left:4px solid #b42318' : ''}"><h4>🔋 Akku und Funk (7 Tage)${a.warnungen ? ` · <span class="rot-t">${esc(a.warnungen)} prüfen</span>` : ''}</h4>
    ${tabelle(['Gerät', 'Akku', 'zuletzt', ''], zeilen)}
    <div class="klein-t leise">Rot: Spannung unter 11,8 V (Waagen) bzw. 3,55 V / 20 % (Funk-Knoten, Module) oder länger als einen Tag nichts gehört.
      „fehlen“: weniger Messungen als die Waage mit den meisten – der Slave hat Runden verpasst (Funk, Strom).${winter ? ' Vor dem Winter schwache Akkus laden oder tauschen.' : ''}</div></div>`;
}
// Ernte-Hinweis → einmal je Trachtende eine Aufgabe „Ernte prüfen“ (gemerkt in einstellungen.swErnte[stand])
function swErnteAufgabe(stand, ernte, name) {
  if (!ernte) return;
  const merk = db.einstellungen.swErnte || (db.einstellungen.swErnte = {});
  if (merk[stand] === ernte.trachtende) return;
  merk[stand] = ernte.trachtende;
  const platz = db.standorte.find(o => o.waageStand === stand);
  db.aufgaben.push({ id: uid(), titel: `Ernte prüfen – ${name}`, faellig: heute(), standortId: platz?.id || '', volkId: '',
    notiz: `Die Waagen zeigen seit ${fmtD(ernte.trachtende)} kaum noch Zunahme (zusammen ${swKg(ernte.summe_kg)} je Volk in 3 Wochen). Honigräume ansehen, Reife prüfen.` });
  speichern();
}
async function swErntePruefen(staende) {
  for (const s of (staende || []).filter(s => !s.archiv)) {          // ein Archiv hat keine laufende Tracht
    try { const t = await swAbruf(`/api/app/stand/${s.stand}/tracht?tage=7`); swErnteAufgabe(s.stand, t.ernte, s.name || 'Stand ' + s.stand); } catch {}
  }
}
// Durchsicht: Kurztext der Waage (letzte 7 Tage) über dem Formular, mit einem Tipp in die Notiz
function swDurchsichtKurz() {
  const form = $('#dlg form'); if (!form || !swKonto().token) return;
  const box = document.createElement('div'); box.id = 'sw-kurz'; box.className = 'leise klein-t'; box.style.margin = '0 0 10px';
  form.querySelector('.felder').before(box);
  const laden = async () => {
    const v = db.voelker.find(x => x.id === form.querySelector('[name=volkId]')?.value);
    if (!v?.waage) { box.innerHTML = ''; return; }
    box.textContent = 'Waage wird geladen …';
    try {
      const k = await swAbruf(`/api/app/stand/${v.waage.stand}/kurz?volk=${v.waage.nr}`);
      box.innerHTML = k.text ? `${esc(k.text)} <button type="button" class="klein" id="sw-kurz-ok">→ in die Notiz</button>` : '';
      box.querySelector('#sw-kurz-ok')?.addEventListener('click', () => { const n = form.querySelector('[name=notiz]'); n.value = (n.value ? n.value + '\n' : '') + k.text; });
    } catch (e) { box.textContent = 'Waage: ' + e.message; }
  };
  form.querySelector('[name=volkId]')?.addEventListener('change', laden);
  laden();
}
// Seite „Meldungen“: Push ein/aus und die Zusammenfassung nach Zeitplan
let swZus = null;
const SW_WTAGE = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
async function swZusLaden() {
  const standard = { aus: true, uhr: 20, saison_von: '04-01', saison_bis: '08-31', saison_alle: 1, winter_art: 'woche', winter_tag: 0, winter_alle: 7, hinweise_sammeln: false };
  try { swZus = (await swAbruf('/api/app/zusammenfassung')).einstellung || standard; swFehler = ''; swSchloss = null; }            // älterer Server: Standard, Speichern meldet den Fehler
  catch (e) { swZus = standard; swFehlerVon(e); }
  if (ansicht === 'stockwaage' && swAnsicht === 'meldungen') render();
}
function swMeldungenSeite() {
  const z = swZus;
  const kopfHtml = kopf('Meldungen', swZurueck() + `<button onclick="swPush()">🔔 Push ein/aus/testen</button>`);
  // je Öffnen einmal: vorhandenes Browser-Abo am Server wieder anmelden (Satz nur, wenn es nicht geht)
  if (!swGeladen.push) { swGeladen.push = true; swPushAnmelden().then(s => { if (s !== 'ok' && s !== 'aus' && ansicht === 'stockwaage' && swAnsicht === 'meldungen') render(); }).catch(() => {}); }
  if (!z) { main().innerHTML = kopfHtml + '<p class="leise">Lade …</p>'; if (!swGeladen.zus) { swGeladen.zus = true; swZusLaden(); } return; }
  const md = s => { const [m, t] = String(s || '').split('-'); return `${Number(t)}.${Number(m)}.`; };
  const opt = (liste, wert) => liste.map(([v, l]) => `<option value="${v}" ${String(v) === String(wert) ? 'selected' : ''}>${l}</option>`).join('');
  const alle = [[1, 'jeden Tag'], [2, 'alle 2 Tage'], [3, 'alle 3 Tage'], [7, 'jede Woche']];
  main().innerHTML = kopfHtml + swFehlerZeile() + (swPushHinweis ? `<ul class="hinweise"><li>🔔 ${esc(swPushHinweis)}</li></ul>` : '') +
    `<div class="karte"><h4>Was kommt wann</h4><div class="klein-t">
      <b>Alarme</b> (Schwarm, Umsturz, Diebstahl, Räuberei …) kommen immer sofort aufs Handy.<br>
      <b>Hinweise</b> (Futter knapp, Flugloch verengt, Summen verändert, Akku …) kommen sofort – oder gesammelt in der Zusammenfassung, siehe unten.<br>
      <b>Zusammenfassung</b> je Stand: Zunahme heute, auffällige Völker, Akkus, Trachtende – zur eingestellten Uhrzeit nach dem Zeitplan. Während eines Besuchs am Stand nicht.</div></div>
    <div class="karte" style="margin-top:12px"><h4>📬 Zusammenfassung ${z.aus ? '<span class="leise klein-t">(aus)</span>' : ''}</h4>
      <div class="zeile"><label>Uhrzeit<select id="zs-uhr">${opt([...Array(24).keys()].map(h => [h, `${h}:00 Uhr`]), z.uhr)}</select></label>
        <label>Hauptsaison von<input id="zs-von" type="text" value="${md(z.saison_von)}" placeholder="1.4." size="6"></label>
        <label>bis<input id="zs-bis" type="text" value="${md(z.saison_bis)}" placeholder="31.8." size="6"></label>
        <label>in der Saison<select id="zs-salle">${opt(alle, z.saison_alle)}</select></label></div>
      <div class="zeile"><label>außerhalb (Winter)<select id="zs-wart" onchange="$('#zs-wtag').style.display=this.value==='woche'?'':'none';$('#zs-walle').style.display=this.value==='tage'?'':'none'">${opt([['woche', 'einmal in der Woche'], ['tage', 'alle X Tage'], ['aus', 'keine']], z.winter_art)}</select></label>
        <label id="zs-wtag" style="${z.winter_art === 'woche' ? '' : 'display:none'}">Wochentag<select id="zs-wtag-s">${opt(SW_WTAGE.map((t, i) => [i, t]), z.winter_tag)}</select></label>
        <label id="zs-walle" style="${z.winter_art === 'tage' ? '' : 'display:none'}">alle<select id="zs-walle-s">${opt([[2, '2 Tage'], [3, '3 Tage'], [5, '5 Tage'], [7, '7 Tage'], [14, '14 Tage'], [30, '30 Tage']], z.winter_alle)}</select></label></div>
      <label class="check"><input type="checkbox" id="zs-sammeln" ${z.hinweise_sammeln ? 'checked' : ''}> Hinweise nicht sofort, sondern gesammelt in der Zusammenfassung (Alarme trotzdem sofort)</label>
      <div class="zeile" style="margin-top:8px"><button class="haupt" onclick="swZusSpeichern(false)">Speichern</button>
        ${z.aus ? '' : '<button onclick="swZusSpeichern(true)">Zusammenfassung aus</button>'}<button onclick="swZusTest()">Jetzt eine schicken (Test)</button></div>
      <div class="klein-t leise" style="margin-top:6px">${z.aus ? 'Noch keine Zusammenfassung eingestellt – Speichern schaltet sie ein.' : `Zuletzt geschickt: ${z.zuletzt ? fmtD(z.zuletzt) : 'noch nie'}.`}
        Datum als Tag.Monat. eingeben (z. B. 1.4.). Die Saison darf über den Jahreswechsel gehen (z. B. 1.10. bis 28.2.).</div></div>`;
}
async function swZusSpeichern(aus) {
  const md = s => { const m = String(s).trim().match(/^(\d{1,2})\.(\d{1,2})\.?$/); return m ? `${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : null; };
  const von = md($('#zs-von').value), bis = md($('#zs-bis').value);
  if (!aus && (!von || !bis)) return alert('Saison bitte als Tag.Monat. eingeben, z. B. 1.4. und 31.8.');
  const b = aus ? { aus: true } : { uhr: Number($('#zs-uhr').value), saison_von: von, saison_bis: bis, saison_alle: Number($('#zs-salle').value), winter_art: $('#zs-wart').value,
    winter_tag: Number($('#zs-wtag-s').value), winter_alle: Number($('#zs-walle-s').value), hinweise_sammeln: $('#zs-sammeln').checked };
  try { swZus = (await swAbruf('/api/app/zusammenfassung', { method: 'POST', body: JSON.stringify(b) })).einstellung; swFehler = ''; swSchloss = null; alert(aus ? 'Zusammenfassung ausgeschaltet.' : 'Gespeichert.'); }
  catch (e) { swFehlerVon(e); }
  render();
}
async function swZusTest() {
  try { const r = await swAbruf('/api/app/zusammenfassung/test', { method: 'POST', body: '{}' }); alert(`${r.gesendet ? 'Geschickt an ' + r.gesendet + ' Gerät(e).' : 'Kein Gerät für Push angemeldet (🔔 Push einschalten).'}\n\n${r.texte.map(t => t.name + ': ' + t.text).join('\n')}`); }
  catch (e) { alert('Test: ' + e.message); }
}

// ---------- Lage der Waage (Lagesensor LIS3DH auf der Platine, Server: lib/erweiterungen.js lageStand) ----------
// Neigung gegen die Senkrechte; mit Bezug („Jetzt ist sie waagrecht“, mit der Wasserwaage geprüft) die Abweichung davon.
const SW_LAGE_FARBE = { 'waagrecht': 'gruen', 'leicht schief': 'gelb', 'schief': 'rot' };
function swLageText(l) {
  return `${marke(zahl(l.gesamt_grad, 1) + '°', SW_LAGE_FARBE[l.bewertung] || '')} ${esc(l.bewertung)} · ${esc(l.mm_auf_50cm)} mm auf 50 cm`;
}
function swLageKarte(d) {
  const w = (d.lage || []).filter(x => x.gesamt_grad != null);
  if (!w.length) return '';
  const schief = w.filter(x => x.bewertung !== 'waagrecht').length;
  return `<div class="karte" style="margin-top:12px"><h4>📐 Steht die Waage waagrecht?${schief ? ` · <span class="rot-t">${schief} prüfen</span>` : ''}</h4>
    ${tabelle(['Waage', 'Volk', 'Neigung', 'Bezug', 'gemessen'], w.map(x => { const v = swVolkVon(swStandAktiv, x.volk); return [
      `<b>${esc(x.volk)}</b>`, v ? esc(v.name) : '–', swLageText(x), x.bezug ? 'mit Wasserwaage' : '<span class="leise">Platine flach angenommen</span>',
      swVor(x.zeit * 1000)]; }))}
    <div class="klein-t leise">Aus dem Lagesensor auf der Platine, stündlich bzw. sofort bei Änderung. Bis 0,5° gilt als waagrecht.
      Genau wird es mit Bezug: Waage einmal mit der Wasserwaage ausrichten und beim Volk „Jetzt ist sie waagrecht“ drücken.</div></div>`;
}
function swLageVolk(l, stand, nr) {
  const achse = (g, a, b) => Math.abs(g) < 0.2 ? '' : ` · ${g > 0 ? a : b} ${zahl(Math.abs(g), 1)}°`;
  return `<div class="karte"><h4>📐 Lage der Waage</h4>
    <div style="font-size:1.1em">${swLageText(l)}</div>
    <div class="klein-t">Platine: um die Querachse${achse(l.kipp_x_grad, 'vorne höher', 'hinten höher')}, um die Längsachse${achse(l.kipp_y_grad, 'links höher', 'rechts höher')}
      ${l.bezug ? '· gegen den Bezug (Wasserwaage)' : '· Platine flach angenommen'} · ${swVor(l.zeit * 1000)}</div>
    ${swNurLesen(stand) ? '' : `<div class="zeile" style="margin-top:6px"><button class="klein" onclick="swLageBezug(${jsText(stand)},${Number(nr)},false)">Jetzt ist sie waagrecht (Wasserwaage)</button>
      ${l.bezug ? `<button class="klein" onclick="swLageBezug(${jsText(stand)},${Number(nr)},true)">Bezug löschen</button>` : ''}</div>
    <div class="klein-t leise">„Vorne/hinten, links/rechts“ bezieht sich auf die Platine im Gehäuse; welche Seite der Beute das ist, hängt vom Einbau ab.
      Der Bezug gilt ab dem letzten Messwert – vorher die Waage ausrichten und eine Runde (bis 15 min) warten.</div>`}</div>`;
}
async function swLageBezug(stand, nr, loeschen) {
  if (!loeschen && !confirm('Steht die Waage jetzt genau waagrecht (mit der Wasserwaage geprüft) und ist seit dem Ausrichten eine Messrunde vergangen?')) return;
  try { await swAbruf(`/api/app/stand/${stand}/lagebezug`, { method: 'POST', body: JSON.stringify({ volk: nr, loeschen }) }); }
  catch (e) { alert('Lage: ' + e.message); }
  swVolkLaden();
}
