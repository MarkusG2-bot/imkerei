// Behandlungs-Wecker (Bestandsbuch → ⏱ Behandlungs-Wecker): zwei einstellbare Abschnitte, nach Abschnitt 1 läutet Ton 1 dreimal,
// nach Abschnitt 2 Ton 2 einmal; Durchgänge werden gezählt, „Stand fertig“ trägt je angehaktem Volk eine Zeile ins Bestandsbuch ein.
// Gemerkt: db.einstellungen.wecker { a, b (Sekunden), tonA, tonB } und db.einstellungen.weckerLauf { start (ms oder null), lA, lB, durchgaenge }.
// Die Zeit wird am gemerkten Startzeitpunkt gemessen – so stimmt sie auch nach Sperre oder Neuladen. Läutet nur, solange die App offen ist.

// ---------- Ablauf ----------
const WK_STANDARD = { a: 150, b: 150, tonA: 'piep', tonB: 'gong' };
function wkEinst() { return { ...WK_STANDARD, ...(db.einstellungen?.wecker || {}) }; }
function wkLauf() {
  const e = (db.einstellungen ??= {});
  return (e.weckerLauf ??= { start: null, lA: 0, lB: 0, durchgaenge: 0 });
}
// „2,5“ → 150 Sekunden; erlaubt 0,5 bis 30 Minuten, sonst null
function wkMinuten(text) {
  const t = String(text ?? '').trim().replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(t)) return null;
  const m = parseFloat(t);
  return m >= 0.5 && m <= 30 ? Math.round(m * 60) : null;
}
function wkZustand(jetztMs) {
  const l = wkLauf(), e = wkEinst();
  if (l.start == null) return { phase: 'bereit', rest: e.a };
  const s = (jetztMs - l.start) / 1000;
  if (s < e.a) return { phase: 'a', rest: Math.ceil(e.a - s) };
  if (s < e.a + e.b) return { phase: 'b', rest: Math.ceil(e.a + e.b - s) };
  return { phase: 'bereit', rest: e.a };
}
function wkStarten(jetztMs) {
  const l = wkLauf();
  if (l.start != null) return false;
  Object.assign(l, { start: jetztMs, lA: 0, lB: 0, meld: null, meldZeit: null }); speichern();
  return true;
}
function wkAbbrechen() { wkLauf().start = null; speichern(); }
// Was jetzt läuten muss: 'A', 'B' oder null. Sind beide fällig (Handy war gesperrt), nur 'B'.
function wkPruefen(jetztMs) {
  const l = wkLauf(), e = wkEinst();
  if (l.start == null) return null;
  const s = (jetztMs - l.start) / 1000;
  if (s >= e.a + e.b && !l.lB) { Object.assign(l, { lA: 1, lB: 1, meld: 'B', meldZeit: l.start + (e.a + e.b) * 1000, start: null }); l.durchgaenge = (l.durchgaenge || 0) + 1; speichern(); return 'B'; }
  if (s >= e.a && !l.lA) { Object.assign(l, { lA: 1, meld: 'A', meldZeit: l.start + e.a * 1000 }); speichern(); return 'A'; }
  return null;
}
// sichtbare Meldung, falls der Ton nicht zu hören war: „Abschnitt 1 vorbei um 14:32“
function wkMeldText() {
  const l = wkLauf(); if (!l.meld || l.meldZeit == null) return '';
  const d = new Date(l.meldZeit);
  return `Abschnitt ${l.meld === 'A' ? 1 : 2} vorbei um ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}
function wkHinweis(d, n) { return !d || d === n ? '' : `${d} ${d === 1 ? 'Durchgang' : 'Durchgänge'}, ${n} ${n === 1 ? 'Volk' : 'Völker'} angehakt`; }
// Sammelmeldung → je Volk eine Bestandsbuch-Zeile (speichert nicht)
function wkSammel(f, volkIds) {
  if (!String(f.mittel ?? '').trim()) return { fehler: 'Bitte ein Mittel eintragen.' };
  if (!volkIds?.length) return { fehler: 'Bitte mindestens ein Volk anhaken.' };
  const basis = {};
  for (const k of ['datum', 'mittel', 'menge', 'charge', 'ende', 'anwender', 'notiz']) { const w = String(f[k] ?? '').trim(); if (w) basis[k] = w; }
  basis.datum ??= heute();
  const wz = String(f.wartezeit ?? '').trim();
  if (wz !== '' && !isNaN(parseFloat(wz))) basis.wartezeit = parseFloat(wz);
  return { zeilen: volkIds.map(volkId => ({ id: uid(), volkId, ...basis })) };
}

// ---------- Töne, Vibrieren, Bildschirm wach ----------
// klang: ein Ton mit sanftem Ein- und Ausklang (ohne Knacken)
function wkKlang(ac, t0, frq, typ, dauer, laut = 0.4) {
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = typ; o.frequency.setValueAtTime(frq, t0);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(laut, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dauer);
  o.connect(g).connect(ac.destination);
  o.start(t0); o.stop(t0 + dauer + 0.05);
}
const TOENE = {
  piep: { name: 'Piepen', dauer: 0.25, spiel: (ac, t) => wkKlang(ac, t, 1760, 'square', 0.22, 0.25) },
  glocke: { name: 'Glocke', dauer: 1.2, spiel: (ac, t) => { wkKlang(ac, t, 880, 'sine', 1.2, 0.5); wkKlang(ac, t, 2640, 'sine', 0.8, 0.15); } },
  gong: { name: 'Gong', dauer: 2, spiel: (ac, t) => { wkKlang(ac, t, 392, 'sine', 2, 0.5); wkKlang(ac, t, 588, 'sine', 1.6, 0.3); wkKlang(ac, t, 784, 'triangle', 1.2, 0.2); } },
  hupe: { name: 'Hupe', dauer: 0.6, spiel: (ac, t) => wkKlang(ac, t, 440, 'sawtooth', 0.6, 0.3) },
  doppel: { name: 'Doppel-Piep', dauer: 0.34, spiel: (ac, t) => { wkKlang(ac, t, 1320, 'square', 0.12, 0.25); wkKlang(ac, t + 0.22, 1320, 'square', 0.12, 0.25); } },
};
let wkAc = null;
// nur aus einem Tastendruck aufrufen (Start, ▶ anhören) – sonst lässt das Handy keinen Ton zu
function wkAudio() {
  try {
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AC) return null;
    wkAc ??= new AC();
    if (wkAc.state === 'suspended' || wkAc.state === 'interrupted') wkAc.resume?.()?.catch?.(() => {});
  } catch { wkAc = null; }
  return wkAc;
}
// schläft der Ton-Kontext (nach Sperre oder App-Wechsel), erst wecken und dann zur aktuellen Zeit planen
function wkTon(schluessel, mal = 1) {
  const ac = wkAudio(); if (!ac) return;
  const t = TOENE[schluessel] || TOENE.piep;
  const spiel = () => { try { for (let i = 0; i < mal; i++) t.spiel(ac, ac.currentTime + 0.05 + i * (t.dauer + 0.25)); } catch { /* ohne Ton weiter */ } };
  if (ac.state === 'running' || !ac.resume) spiel();
  else Promise.resolve(ac.resume()).then(spiel, () => {});
}
function wkVibrieren(mal = 1) {
  try { navigator.vibrate?.(Array.from({ length: mal * 2 - 1 }, (_, i) => i % 2 ? 200 : 300)); } catch { /* iPhone kann nicht vibrieren */ }
}
let wkSperre = null, wkSperreVersuch = 0;
// Bildschirm wach halten, solange ein Lauf da ist. Der Browser gibt die Sperre bei App-Wechsel selbst frei → dann neu holen.
async function wkWach(an) {
  try {
    if (!an) { const s = wkSperre; wkSperre = null; await s?.release?.(); return; }
    if (wkSperre && !wkSperre.released) return;
    if (!globalThis.navigator?.wakeLock) return;
    wkSperreVersuch = Date.now();
    const s = await navigator.wakeLock.request('screen');
    if (wkLauf().start == null) { await s.release?.(); return; }   // inzwischen abgebrochen oder fertig
    wkSperre = s;
  } catch { wkSperre = null; }
}

// ---------- Seite ----------
let wkSammelOffen = false, wkStand = null;
const wkZeit = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const wkMinText = s => String(s / 60).replace('.', ',');
function zeigeWecker() {
  wkSammelOffen = false;
  const e = wkEinst(), l = wkLauf();
  const tonWahl = (n, w) => `<select id="wk-ton${n}">${Object.entries(TOENE).map(([k, t]) => `<option value="${k}" ${k === w ? 'selected' : ''}>${t.name}</option>`).join('')}</select>
    <button type="button" onclick="wkAnhoeren(${n})">▶ anhören</button>`;
  main().innerHTML = kopf('⏱ Behandlungs-Wecker', `<button onclick="gehe('behandlungen')">← Bestandsbuch</button>`) +
    `<div class="karte wk-karte" style="text-align:center">
      <div id="wk-meld" style="font-weight:600;color:#92400e;min-height:1.2em"></div>
      <div id="wk-phase" class="leise">Bereit</div>
      <div id="wk-zeit" style="font-size:64px;font-weight:700;font-variant-numeric:tabular-nums;line-height:1.1">${wkZeit(e.a)}</div>
      <div class="zeile" style="justify-content:center;margin-top:10px">
        <button id="wk-start" class="haupt" style="font-size:20px;padding:12px 32px" onclick="wkStartKnopf()">Start</button>
        <button id="wk-ab" onclick="wkAbbrechenKnopf()">Abbrechen</button></div>
      <div style="margin-top:12px">Durchgänge: <b id="wk-n">${l.durchgaenge || 0}</b> <button class="klein" onclick="wkNullKnopf()">Zähler auf 0</button></div>
      <div style="margin-top:12px"><button onclick="wkStandFertig()">✔ Stand fertig</button></div>
    </div>
    <details class="karte" style="margin-top:12px"><summary>Einstellungen</summary>
      <div class="felder" style="margin-top:8px">
        <label>Länge Abschnitt 1 (Minuten)<input id="wk-a" inputmode="decimal" value="${wkMinText(e.a)}"></label>
        <label>Ton 1 (läutet 3-mal)<span class="zeile">${tonWahl(1, e.tonA)}</span></label>
        <label>Länge Abschnitt 2 (Minuten)<input id="wk-b" inputmode="decimal" value="${wkMinText(e.b)}"></label>
        <label>Ton 2 (läutet 1-mal)<span class="zeile">${tonWahl(2, e.tonB)}</span></label>
      </div>
      <div class="zeile" style="margin-top:8px"><button class="haupt" onclick="wkEinstSpeichern()">Speichern</button></div>
    </details>
    <p class="leise klein-t">Läutet nur, solange die App offen ist – der Bildschirm bleibt dafür an. Am iPhone kein Vibrieren; Stumm-Schalter aus und Lautstärke hoch.</p>`;
  wkAnzeige();
}
// erneuert nur Zeit und Knöpfe – Eingaben bleiben erhalten
function wkAnzeige() {
  const z = $('#wk-zeit'); if (!z || wkSammelOffen) return;
  const s = wkZustand(Date.now()), laeuft = wkLauf().start != null;
  z.textContent = wkZeit(s.rest);
  $('#wk-phase').textContent = { bereit: 'Bereit', a: 'Abschnitt 1', b: 'Abschnitt 2' }[s.phase];
  $('#wk-start').disabled = laeuft;
  $('#wk-ab').style.display = laeuft ? '' : 'none';
  $('#wk-n').textContent = wkLauf().durchgaenge || 0;
  const m = $('#wk-meld'); if (m) m.textContent = wkMeldText();
}
function wkStartKnopf() { wkAudio(); if (wkStarten(Date.now())) wkWach(true); wkAnzeige(); }
function wkAbbrechenKnopf() { wkAbbrechen(); wkWach(false); wkAnzeige(); }
function wkNullKnopf() { if (confirm('Durchgänge auf 0 stellen?')) { wkLauf().durchgaenge = 0; speichern(); wkAnzeige(); } }
function wkAnhoeren(n) { wkAudio(); wkTon($('#wk-ton' + n).value, 1); }
function wkEinstSpeichern() {
  const a = wkMinuten($('#wk-a').value), b = wkMinuten($('#wk-b').value);
  if (a == null || b == null) { alert('Bitte 0,5 bis 30 Minuten eingeben.'); return; }
  db.einstellungen.wecker = { a, b, tonA: $('#wk-ton1').value, tonB: $('#wk-ton2').value };
  speichern(); zeigeWecker();
}
// Takt: läuft auf jeder Seite, damit es auch läutet, wenn gerade etwas anderes offen ist
function wkTakt() {
  const r = wkPruefen(Date.now()), e = wkEinst();
  if (r === 'A') { wkTon(e.tonA, 3); wkVibrieren(3); }
  if (r === 'B') { wkTon(e.tonB, 1); wkVibrieren(1); wkWach(false); }
  if (r == null && wkLauf().start != null && globalThis.document?.visibilityState === 'visible' && (!wkSperre || wkSperre.released) && Date.now() - wkSperreVersuch > 5000) wkWach(true);
  wkAnzeige();
}

// ---------- Sammelmeldung „Stand fertig“ ----------
const wkAktive = sid => db.voelker.filter(v => v.standortId === sid && v.status !== 'aufgelöst');
function wkStandFertig() {
  wkSammelOffen = true;
  const st = db.standorte;
  wkStand = [...st].sort((x, y) => wkAktive(y.id).length - wkAktive(x.id).length)[0]?.id ?? null;
  const felder = DEF.behandlungen.felder().filter(f => f.k !== 'volkId');
  main().innerHTML = kopf('✔ Stand fertig', `<button onclick="zeigeWecker()">← Wecker</button>`) +
    `<form id="wk-form" class="karte" onsubmit="event.preventDefault();wkSammelSpeichern()">
      <label>Standplatz<select onchange="wkStandWahl(this.value)">${st.map(s => `<option value="${esc(s.id)}" ${s.id === wkStand ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>
      <div id="wk-voelker" style="margin:10px 0"></div>
      <div id="wk-hinweis" style="display:none;background:#fef3c7;color:#713f12;padding:6px 10px;border-radius:6px;margin-bottom:8px"></div>
      <div class="felder">${felder.map(f => feldHtml(f, f.k === 'datum' ? heute() : '')).join('')}</div>
      <div class="zeile" style="margin-top:10px"><button id="wk-speichern" class="haupt">Ins Bestandsbuch</button></div>
    </form>`;
  wkStandWahl(wkStand);
}
function wkStandWahl(sid) {
  wkStand = sid;
  const vs = wkAktive(sid);
  $('#wk-voelker').innerHTML = vs.length
    ? vs.map(v => `<label class="check"><input type="checkbox" class="wk-volk" value="${esc(v.id)}" checked onchange="wkHinweisZeigen()"> ${esc(v.name)}</label>`).join('')
    : '<p class="leer">Keine Völker an diesem Standplatz.</p>';
  wkHinweisZeigen(vs.length);
}
// Formular lesen (eigene Funktionen, damit der Test sie ersetzen kann)
function wkAngehakt() { return [...(document.querySelectorAll?.('.wk-volk:checked') || [])].map(c => c.value); }
function wkFormWerte() {
  const f = $('#wk-form'); const w = {};
  for (const k of ['datum', 'mittel', 'menge', 'charge', 'ende', 'wartezeit', 'anwender', 'notiz']) w[k] = f?.elements?.[k]?.value ?? '';
  return w;
}
function wkHinweisZeigen(n = wkAngehakt().length) {
  const h = $('#wk-hinweis'), t = wkHinweis(wkLauf().durchgaenge || 0, n);
  h.textContent = t; if (h.style) h.style.display = t ? '' : 'none';
  const k = $('#wk-speichern'); k.textContent = `Ins Bestandsbuch (${n} ${n === 1 ? 'Zeile' : 'Zeilen'})`; k.disabled = !n;
}
function wkSammelSpeichern() {
  const r = wkSammel(wkFormWerte(), wkAngehakt());
  if (r.fehler) { alert(r.fehler); return; }
  const n = r.zeilen.length;
  if (!confirm(`${n} ${n === 1 ? 'Zeile' : 'Zeilen'} ins Bestandsbuch eintragen?`)) return;
  db.behandlungen.push(...r.zeilen);
  wkLauf().durchgaenge = 0;
  speichern(); gehe('behandlungen');
}

// Takt nur im Browser starten (nicht im Service Worker oder in Tests ohne Seite)
if (typeof document !== 'undefined' && typeof window !== 'undefined') {
  setInterval(() => { try { wkTakt(); } catch (e) { console.error(e); } }, 250);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && wkLauf().start != null) { wkAc?.resume?.()?.catch?.(() => {}); wkWach(true); } });
  // nach Neuladen mitten im Lauf erlaubt das Handy Ton erst nach einem Tastendruck – irgendein Tippen genügt
  document.addEventListener('pointerdown', () => { if (wkLauf().start != null) wkAudio(); }, true);
}
