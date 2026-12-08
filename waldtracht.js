// Waldtracht über den Stockwaage-Server: Kachel im Potenzial (Wetter-Ampel, erkannte Phasen), Antworten, Stockkarte, Aufgabe, Ernte.
// Nur mit Anmeldung, Freigabe „Satellit“ und Stufe Pro (wie der Satellit). Wird nach satellit.js und stufe.js geladen und nutzt
// swAbruf, quelleCache, satAktiv, satStufeFehlt, satTag, schloss sowie die Helfer aus app.js erst zur Laufzeit.

const WT_STUNDE = 36e5;
const WT_NADEL_MIN = 20;              // Nadelwald im Flugradius in % (Server: nadelwald_min)
const WT_HINWEIS = 'Waldtracht-Erkennung gibt es mit Anmeldung am Stockwaage-Server und Freigabe „Satellit“ (Stockwaage → Daten teilen)';
const WT_SCHLOSS = 'Waldtracht: Erkennung aus der Stockwaage, Wetter-Ampel und Bestätigen';
const WT_ERFAHRUNG = 'Erfahrungsregel der Waldtrachtbeobachter, nicht geprüft';
const WT_QUELLE = 'Wetter: GeoSphere Austria (CC BY 4.0)';
const WT_ERTRAG_FREIGABE = 'Freigabe Ertragsdaten nötig – die Ernte ist am Handy gespeichert, an den Server ging keine Menge (Stockwaage → Daten teilen)';
const WT_ANTWORT = { ja: 'Ja, Waldtracht', nein: 'Nein', andere: 'Andere Tracht', melezitose_ja: 'Ja, Melezitose', melezitose_nein: 'Nein' };

// Schlüssel je Standplatz, Jahr und Konto ('imkerei-wt-<sid>-<jahr>|<server>|<benutzer>', wie satSchluessel): nach einem Kontowechsel
// nie die Antwort des Vorgängers. Die alte Form ohne Konto wird nie gelesen; wtHolen und satFremdeVergessen räumen sie weg.
const wtSchluessel = (sid, jahr) => 'imkerei-wt-' + sid + '-' + jahr + satKontoTeil();
// Letzter Fehler je Standplatz und Jahr ({ text, stufe }) – stufe aus einer 402-Antwort → Schloss statt Text (wie swFehlerVon)
let wtFehler = {};

// Antwort von GET …/waldtracht oder null. Zwischenspeicher 1 h; scheitert der Abruf (kein Netz), gilt die letzte Antwort gleich welchen Alters.
async function wtHolen(sid, jahr) {
  if (!satAktiv()) return null;
  await satStufeAuffrischen();
  if (satStufeFehlt()) return null;                          // Stufe bekannt ohne Pro: gar nicht erst fragen
  try { localStorage.removeItem('imkerei-wt-' + sid + '-' + jahr); } catch {}   // alte Form ohne Konto
  const start = satWiderrufe, k = wtSchluessel(sid, jahr);
  try {
    const d = await quelleCache(k, WT_STUNDE, () => swAbruf(`/api/app/standplatz/${encodeURIComponent(sid)}/waldtracht?jahr=${jahr}`));
    delete wtFehler[k];
    if (d) wtAbgleich(sid, d).catch(() => {});                // Ernte-Mengen still abgleichen, ohne darauf zu warten (Plan 2026-11-29, Punkt 6)
    return d || null;
  } catch (e) {
    wtFehler[k] = { text: e.message, stufe: e.stufe || null };
    if (/Freigabe/.test(e.message)) satGesperrt(start);
    return null;
  }
}
// Nur aus dem Zwischenspeicher, gleich welchen Alters
function wtLetzt(sid, jahr) {
  try { return JSON.parse(localStorage.getItem(wtSchluessel(sid, jahr)))?.d || null; } catch { return null; }
}
// Phase aus dem Zwischenspeicher (alle Jahre des Standplatzes, nur das Konto von jetzt): { k, eintrag, p } oder null
function wtPhaseSuchen(sid, id) {
  const vorne = 'imkerei-wt-' + sid + '-', eigen = satKontoTeil();
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    // genau 'imkerei-wt-<sid>-<jahr>' + Konto-Teil: keine alte Form, kein anderes Konto, kein Standplatz mit ähnlicher Kennung
    if (!k?.startsWith(vorne) || !k.endsWith(eigen) || !/^\d{4}$/.test(k.slice(vorne.length, k.length - eigen.length))) continue;
    try { const eintrag = JSON.parse(localStorage.getItem(k)), p = eintrag?.d?.phasen?.find(x => x.id === id); if (p) return { k, eintrag, p }; } catch {}
  }
  return null;
}
// Neue Werte einer Phase in den Zwischenspeicher zurückschreiben (Alter bleibt) → die zusammengeführte Phase
function wtPhaseMerken(sid, id, neu) {
  const f = wtPhaseSuchen(sid, id);
  if (!f) return { id, ...neu };
  Object.assign(f.p, neu);
  try { localStorage.setItem(f.k, JSON.stringify(f.eintrag)); } catch {}
  return f.p;
}
// Potenzial-Kachel neu zeichnen, wenn sie gerade diesen Standplatz zeigt (ertrag.js); sonst false
function wtNeuZeigen(sid) {
  if (typeof potNachladen !== 'function' || typeof potLetzt === 'undefined' || potLetzt?.sid !== sid) return false;
  return potNachladen(potLauf, 'wt', wtLetzt(sid, potLetzt.jahr));
}
const wtStandort = sid => db.standorte.find(o => o.id === sid);

// ---------- Plan 2026-11-30 Waldkarte BFW (Spec 6.6) ----------
// Der Stockwaage-Server zählt den Wald im Flugradius aus der BFW-Baumartenkarte und schickt ihn als Feld wald
// ({ quelle: 'bfw', wald_ha, wald_pct, nadel_pct, misch_pct, laub_pct, stand } oder null). Ohne wald (älterer Server) bleibt alles wie bisher.
// Lizenz- und Quellentext der App nur hier (W2)
const WT_BFW_LIZENZ = 'https://creativecommons.org/licenses/by/4.0/deed.de';
const WT_BFW_QUELLE = `Datenquelle: © BFW, Baumartenkarte 4 Klassen, <a href="${WT_BFW_LIZENZ}" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>, im Flugradius ausgezählt`;
// BFW-Teil einer Antwort → { ha, pct, anteile: [nadel, misch, laub] | null, stand } oder null. Server-Werte nur über Number(), stand nur als Text
function wtBfw(a) {
  const w = a && a.wald;
  if (!w || w.quelle !== 'bfw') return null;
  const zahl = x => (x == null || x === '' ? NaN : Number(x));
  const ha = zahl(w.wald_ha), pct = zahl(w.wald_pct);
  if (!Number.isFinite(ha) || !Number.isFinite(pct)) return null;
  const teile = [w.nadel_pct, w.misch_pct, w.laub_pct].map(zahl);
  return { ha, pct, anteile: teile.every(Number.isFinite) ? teile : null, stand: typeof w.stand === 'string' && w.stand ? w.stand : '2017–2021' };
}
// Fußzeile der Kachel mit Quelle und Lizenz-Link (ohne gültige drei Anteile entfällt der Teil ab dem Doppelpunkt)
function wtBfwText(b) {
  const anteile = b.anteile ? `: ${zahl(b.anteile[0], 0)} % Nadelholz, ${zahl(b.anteile[1], 0)} % Mischwald, ${zahl(b.anteile[2], 0)} % Laubholz` : '';
  return `Wald im Flugradius ${zahl(b.ha, 0)} ha (${zahl(b.pct, 0)} % der Fläche)${anteile} · ${WT_BFW_QUELLE} · Stand ${esc(b.stand)} · Fichte, Tanne, Kiefer nicht unterschieden`;
}
// Letzte Waldtracht-Antwort des Standplatzes: laufendes Jahr, sonst Vorjahr – gleich welchen Alters (nur Zwischenspeicher)
function wtServerAntwort(sid) {
  const j = +heute().slice(0, 4);
  return wtLetzt(sid, j) || wtLetzt(sid, j - 1);
}
// Nadelwald in % laut Server (BFW oder Handy-Wert, den der Server kennt) oder null; nur über Number()
function wtNadelServer(sid) {
  const a = wtServerAntwort(sid), n = a?.nadelwald;
  if (n == null || n === '') return null;
  return Number.isFinite(Number(n)) ? Number(n) : null;
}
// Hat der Server die BFW-Zahl für diesen Standplatz? Dann fragt das Potenzial die EEA-Waldkarte nicht mehr (ertrag.js).
// Nur, wenn die Waldtracht-Kachel sie auch zeigen darf (Freigabe nicht gesperrt, Stufe Pro da) – sonst alles wie heute (Prüfung Aufgabe 10, K1)
function wtBfwDa(sid) {
  if (typeof satAktiv !== 'function' || !satAktiv()) return false;
  if (typeof satStufeFehlt === 'function' && satStufeFehlt()) return false;
  return !!wtBfw(wtServerAntwort(sid));
}

// ---------- Texte ----------
// „24.6.–12.7.“, im selben Monat „12.–20.5.“, ohne Ende „seit 24.6.“
function wtZeitraum(von, bis) {
  if (!bis) return 'seit ' + satTag(von);
  return String(von).slice(0, 7) === String(bis).slice(0, 7) ? `${+String(von).slice(8, 10)}.–${satTag(bis)}` : `${satTag(von)}–${satTag(bis)}`;
}
// Gruppe aus dem Grund des Servers: „Raps bis 10.6.“ / „Sonnenblume blüht“ → „Raps“ / „Sonnenblume“
const wtGruppe = grund => (grund || '').replace(/^teilweise\s+/, '').replace(/\s+(bis\s.*|blüht.*)$/, '').trim() || 'Blüte';
const wtWald = p => p.zuordnung === 'wald' || p.zuordnung === 'wald_ungeprueft';
// Linde-Treffer (Server-Grund „evtl. …“) ohne Tracht-Antwort: die Kachel sagt „Tracht … – evtl. Linde (Vorjahr), bitte prüfen“ (Plan 2026-11-29, Punkt 5)
const wtLindeOffen = p => wtWald(p) && !p.antwort && typeof p.zuordnung_grund === 'string' && p.zuordnung_grund.startsWith('evtl. ');
function wtPhaseText(p) {
  const kg = zahl(p.kg_je_volk, 1), masse = p.massentracht ? ' (Massentracht)' : '';
  if (wtLindeOffen(p)) return p.bis ? `Tracht ${wtZeitraum(p.von, p.bis)}, ${kg} kg je Volk${masse} – ${p.zuordnung_grund}, bitte prüfen`
    : `Tracht seit ${satTag(p.von)}, bisher ${kg} kg je Volk${masse} – ${p.zuordnung_grund}, bitte prüfen`;
  if (wtWald(p)) return p.bis ? `Waldtracht ${wtZeitraum(p.von, p.bis)}, ${kg} kg je Volk${masse}` : `Waldtracht seit ${satTag(p.von)}, bisher ${kg} kg je Volk${masse}`;
  const zunahme = `Zunahme ${wtZeitraum(p.von, p.bis)}`;
  if (p.zuordnung === 'bluete') return `${zunahme}: ${wtGruppe(p.zuordnung_grund)} blüht – keine Waldtracht`;
  if (p.zuordnung === 'wiese') return `${zunahme}: ${p.zuordnung_grund || 'Wiesen ungemäht'} – keine Waldtracht`;
  return `${zunahme}: Zu wenig Nadelwald im Flugradius für Waldtracht`;
}

// ---------- Anzeige ----------
// Ampel: grün nur bei günstigem Wetter-Rahmen UND Läusen (wenige/viele) im Jahr, sonst bei günstig gelb mit Läuse-Text (Spec 5)
function wtAmpelHtml(a) {
  if (!a) return '';
  const laeuse = a.laeuse === 'wenige' || a.laeuse === 'viele';
  const farbe = a.stufe === 'guenstig' ? (laeuse ? 'g' : 'o') : a.stufe === 'offen' ? 'o' : a.stufe === 'unguenstig' ? 'r' : '';
  const text = a.stufe === 'guenstig' ? (laeuse ? 'Wetter-Rahmen günstig' : 'Wetter-Rahmen günstig – Läuse am Baum prüfen') : a.text || 'Noch zu wenige Monate für die Ampel';
  const kreis = (f, gross) => `<span class="ampel-punkt${gross ? ' gross' : ''}${f ? ' ampel-' + f : ''}"></span>`;
  // Punkt: ja grün, nein rot, vorläufig (Starkregen vor dem 15.7.) gelb, noch offen grau
  const punkte = (a.punkte || []).map(p => `<li>${kreis(p.wert == null ? '' : p.vorlaeufig ? 'o' : p.wert ? 'g' : 'r')} ${esc(p.name)} ${p.wert === true ? '✓' : p.wert === false ? '✗' : 'offen'}${p.vorlaeufig && p.wert != null ? ' (bisher)' : ''}</li>`);
  return `<p style="margin:4px 0">${kreis(farbe, true)} <b>${esc(text)}</b></p>${punkte.length ? `<ul class="ampel-liste klein-t">${punkte.join('')}</ul>` : ''}
    <p class="leise klein-t">${esc(a.hinweis || WT_ERFAHRUNG)}</p>`;
}
// Eine Phase: Wald (auch ungeprüft) mit Grund, Antwort-Knöpfen (änderbar), Ernte-Knopf nach „Ja“ und Melezitose-Zeile;
// Blüte, Wiese, kein Wald nur klein ohne Knöpfe
function wtPhaseHtml(p, sid) {
  if (!wtWald(p)) return `<li class="leise klein-t">${esc(wtPhaseText(p))}</li>`;
  const knopf = (antwort, aktiv) => `<button class="klein${aktiv ? ' haupt' : ''}" onclick="wtAntwort(${jsText(sid)},${+p.id},${jsText(antwort)})">${WT_ANTWORT[antwort]}</button>`;
  const ernte = sorte => `<button class="klein" onclick="wtErnte(${jsText(sid)},${+p.id},${jsText(sorte)})">In Ernte übernehmen</button>`;
  // beim offenen Linde-Treffer steht der Grund schon in der Zeile – nicht noch einmal klein dahinter
  const grund = wtLindeOffen(p) ? '' : p.zuordnung_grund || (p.zuordnung === 'wald_ungeprueft' ? 'Wald (ungeprüft – keine Satellitenwerte)' : '');
  const deine = (a, t) => a ? `<div class="leise klein-t">Deine Antwort: ${WT_ANTWORT[a] || esc(a)}${t ? ' – ' + esc(t) : ''}</div>` : '';
  const mel = !p.melezitose_tag ? '' : `<div style="margin-top:6px">Zementhonig-Verdacht seit ${satTag(p.melezitose_tag)}${p.melezitose_kg != null ? ` (${zahl(p.melezitose_kg, 1)} kg)` : ''} – jetzt schleudern prüfen
      ${deine(p.melezitose_antwort)}
      <div class="zeile" style="margin-top:4px">${knopf('melezitose_ja', p.melezitose_antwort === 'melezitose_ja')} ${knopf('melezitose_nein', p.melezitose_antwort === 'melezitose_nein')}${p.melezitose_antwort === 'melezitose_ja' ? ' ' + ernte('Melezitosehonig') : ''}</div></div>`;
  return `<li class="${p.antwort === 'ja' ? 'gruen' : ''}"><b>${esc(wtPhaseText(p))}</b>${grund ? ` <span class="leise klein-t">· ${esc(grund)}</span>` : ''}
    ${deine(p.antwort, p.antwort === 'andere' ? p.antwort_text : '')}${p.ernte_kg != null ? `<div class="leise klein-t">Ernte gemeldet: ${zahl(p.ernte_kg, 1)} kg</div>` : ''}
    <div class="zeile" style="margin-top:4px">${knopf('ja', p.antwort === 'ja')} ${knopf('nein', p.antwort === 'nein')} ${knopf('andere', p.antwort === 'andere')}${p.antwort === 'ja' ? ' ' + ernte('Waldhonig') : ''}</div>${mel}</li>`;
}
// Kachel „Waldtracht“ unter der Satellit-Kachel. wald: Waldanteil der App (EEA, Anteile 0–1) – nur, wenn der Server den Nadelwald nicht kennt.
// a: Antwort des Servers (Standard: letzter Stand aus dem Zwischenspeicher).
// Plan 2026-11-30 Waldkarte BFW (Spec 6.6): Nadelwald des Servers nur über Number(); schickt der Server wald.quelle 'bfw', steht in der
// Fußzeile der Wald aus der BFW-Baumartenkarte mit Quelle und Lizenz-Link (statt „Nadelwald im Flugradius …“), auch im Zweig „Zu wenig“.
function wtKachel(s, jahr, wald, a = wtLetzt(s.id, jahr)) {
  if (!satAktiv()) return `<p class="leise klein-t">${WT_HINWEIS}.</p>`;
  if (satStufeFehlt()) return `<p class="leise klein-t">${schloss('pro', WT_SCHLOSS)} Waldtracht gibt es ab Stufe Pro.</p>`;
  // Waage bei zwei Standplätzen oder vom Server nicht zugeordnet (letzte Standplatz-Meldung, satellit.js)
  const w = typeof satStandWarnung === 'function' ? satStandWarnung(s.id) : '', warnung = w ? `<ul class="hinweise"><li>${esc(w)}</li></ul>` : '';
  const f = wtFehler[wtSchluessel(s.id, jahr)];
  if (!a) {
    if (f?.stufe === 'lizenz') return `${warnung}<ul class="hinweise"><li>${esc(f.text)}</li></ul>`;
    if (f?.stufe) return `${warnung}<p class="leise klein-t">${schloss(f.stufe, WT_SCHLOSS)} ${esc(f.text)}</p>`;
    return `${warnung}<p class="leise klein-t">Waldtracht: ${f ? esc(f.text) : 'Werte werden geladen …'}</p>`;
  }
  const min = a.nadelwald_min ?? WT_NADEL_MIN;
  const nServer = a.nadelwald != null && a.nadelwald !== '' && Number.isFinite(Number(a.nadelwald)) ? Number(a.nadelwald) : null;
  const nadel = nServer ?? (wald?.anteil != null && wald?.nadel != null ? wald.anteil * wald.nadel * 100 : null);
  const bfw = wtBfw(a);
  if (nadel != null && nadel < min) return `${warnung}<p class="leise klein-t">Zu wenig Nadelwald im Flugradius für Waldtracht (${zahl(nadel, 0)} %, ab ${zahl(min, 0)} %).${bfw ? ` ${WT_BFW_QUELLE} · Stand ${esc(bfw.stand)}` : ''}</p>`;
  const phasen = a.phasen || [];
  const inhalt = phasen.length ? `<ul class="hinweise">${phasen.map(p => wtPhaseHtml(p, s.id)).join('')}</ul>`
    : !a.stand ? '<p class="leise klein-t">Erkennung braucht eine Stockwaage am Standplatz.</p>'
    : '<p class="leise klein-t">Noch keine Tracht erkannt.</p>';
  const fuss = [bfw ? wtBfwText(bfw) : nadel != null ? `Nadelwald im Flugradius ${zahl(nadel, 0)} %` : '',a.wetter_stand ? `Wetter bis ${satTag(a.wetter_stand)}` : '', esc(a.quelle || WT_QUELLE)].filter(Boolean);
  // Grün braucht Läuse im Jahr: die eigene Beobachtung am Handy zählt sofort, sonst die, die der Server schon kennt
  const laeuse = wtBeobachtungZusammenfassung(s.id, a.jahr ?? jahr)?.laeuse;
  const ampel = a.ampel && laeuse ? { ...a.ampel, laeuse } : a.ampel;
  return `${warnung}<div class="karte" style="margin:12px 0"><h4>Waldtracht ${esc(a.jahr ?? jahr)}</h4>${wtAmpelHtml(ampel)}${inhalt}
    <p class="leise klein-t">${fuss.join(' · ')}</p></div>`;
}

// ---------- Antworten ----------
// Sendet sofort und schreibt den Zwischenspeicher zurück. „ja“: Stockkarte jedes Volks am Stand und Aufgabe „Waldhonig prüfen“.
async function wtAntwort(sid, id, antwort, text) {
  if (antwort === 'andere' && text == null) {
    text = prompt('Welche Tracht war es? (z. B. Linde, Edelkastanie)', '');
    if (text == null) return;                                // abgebrochen: nichts senden
  }
  text = typeof text === 'string' ? text.trim() : '';
  let j;
  try {
    j = await swAbruf(`/api/app/standplatz/${encodeURIComponent(sid)}/waldtracht/antwort`,
      { method: 'POST', body: JSON.stringify({ phase_id: id, antwort, ...(text ? { text } : {}) }) });
  } catch (e) { alert(e.message); return; }
  const p = wtPhaseMerken(sid, id, j.phase || (antwort.startsWith('melezitose_') ? { melezitose_antwort: antwort } : { antwort, antwort_text: text || null }));
  const s = wtStandort(sid);
  if (antwort === 'ja' && s && p.von) { wtStockkarte(s, p); wtAufgabe(s, p); speichern(); }
  wtNeuZeigen(sid);
}
// Je Volk mit Waage an diesem Stand ein Eintrag der Waage (zählt nicht als Durchsicht), gekennzeichnet mit wtPhase = Phasen-id;
// schon da (auch wenn der Server Beginn oder Ende verschoben hat) → Datum und Notiz aktualisieren statt neu anlegen
function wtStockkarte(s, p) {
  if (!s.waageStand) return 0;
  const notiz = 'Waldtracht ab ' + fmtD(p.von) + (p.bis ? ' bis ' + fmtD(p.bis) : '');
  let neu = 0;
  for (const v of db.voelker.filter(v => v.waage?.stand === s.waageStand && v.status !== 'aufgelöst')) {
    const da = db.durchsichten.find(d => d.volkId === v.id && d.quelle === 'waage' && d.wtPhase === p.id);
    if (da) { da.datum = p.von; da.notiz = notiz; continue; }
    db.durchsichten.push({ id: uid(), volkId: v.id, datum: p.von, notiz, quelle: 'waage', wtPhase: p.id });
    neu++;
  }
  return neu;
}
// Einmal je Standplatz und Phasen-id (Feld wtPhase „<sid>:<id>“ in der Aufgabe), Muster swErnteAufgabe
function wtAufgabe(s, p) {
  const kennung = s.id + ':' + p.id;
  if (db.aufgaben.some(a => a.wtPhase === kennung)) return;
  db.aufgaben.push({ id: uid(), wtPhase: kennung, titel: `Waldhonig prüfen – ${s.name || 'Standplatz'}`, faellig: heute(), standortId: s.id, volkId: '',
    notiz: `Die Waagen zeigen Waldtracht ${wtZeitraum(p.von, p.bis)} (${p.bis ? '' : 'bisher '}${zahl(p.kg_je_volk, 1)} kg je Volk). Honigräume ansehen, Reife prüfen.` });
}

// ---------- Ernte ----------
// Plan 2026-11-29 (Punkt 6): eine Ernte aus „In Ernte übernehmen“ trägt den Merker wtPhase = '<sid>:<Phasen-id>' + Konto-Teil
// (z. B. 'S1:7|<server>|<benutzer>'). Gesendet wird nur über wtErnteSenden: die Summe aller Honig-Ernten mit genau diesem Merker
// (keine mehr → kg: null), nur zum Konto von jetzt. Ein Fenster gibt es nur direkt nach „In Ernte übernehmen“, sonst still.
// Ernte-Formular mit Vorschlag (kg je Volk × Völker am Standplatz, änderbar); nach dem Speichern bekommt die Ernte den Merker, die Menge geht an den Server
function wtErnte(sid, id, sorte) {
  const p = wtPhaseSuchen(sid, id)?.p;
  if (!p) { alert('Die Waldtracht-Werte fehlen am Handy – bitte Potenzial neu laden.'); return; }
  // Vorschlag kg je Volk × Völker am Standplatz; ohne eingetragene Völker nur kg je Volk
  const voelker = db.voelker.filter(v => v.standortId === sid && v.status !== 'aufgelöst').length;
  const kg = Math.round((p.kg_je_volk || 0) * (voelker || 1) * 10) / 10, jeVolk = `${zahl(p.kg_je_volk, 1)} kg je Volk`;
  const rechnung = voelker ? `${jeVolk} × ${voelker} ${voelker === 1 ? 'Volk' : 'Völker'}` : 'keine Völker am Standplatz eingetragen';
  const merker = sid + ':' + id + satKontoTeil();
  bearbeiten('ernten', null, { produkt: 'Honig', sorte, standortId: sid, kg, datum: heute(),
    notiz: `${sorte} – Waldtracht ${wtZeitraum(p.von, p.bis)} laut Waage (${rechnung})` },
  e => {
    e.wtPhase = merker;                                       // erst hier: der Haken nachher (vor diesem Rückruf) sendet so nichts doppelt
    speichern();
    if (!wtNeuZeigen(sid)) render();
    return wtErnteSenden(merker, { fenster: true });
  });
}
// Merker zerlegen → { sid, id, konto } oder null (kaputt): Konto-Teil ab dem ersten „|“, davor <sid>:<id> am letzten „:“ getrennt
function wtMerkerTeile(merker) {
  if (typeof merker !== 'string') return null;
  const i = merker.indexOf('|');
  if (i < 0) return null;
  const vorne = merker.slice(0, i), j = vorne.lastIndexOf(':');
  if (j < 0) return null;
  const sid = vorne.slice(0, j), id = vorne.slice(j + 1);
  return sid && /^\d+$/.test(id) ? { sid, id: Number(id), konto: merker.slice(i) } : null;
}
// Honig-Ernten am Handy mit diesem Merker; Summe der Mengen (nur Zahlen) auf 2 Stellen, ohne Menge → null
const wtHonigMit = merker => (db.ernten || []).filter(e => e && e.wtPhase === merker && e.produkt === 'Honig');
// W-K8: Menge da, aber keine Zahl (Text aus eingespielten oder alten Daten) → die Summe wäre falsch, nichts senden
const wtMengeKaputt = merker => wtHonigMit(merker).some(e => e.kg != null && !(typeof e.kg === 'number' && isFinite(e.kg)));
function wtErnteSumme(merker) {
  const l = wtHonigMit(merker).filter(e => typeof e.kg === 'number' && isFinite(e.kg));
  return l.length ? Math.round(l.reduce((s, e) => s + e.kg, 0) * 100) / 100 : null;
}
// Menge der Phase senden (wirft nie) → true, wenn der Server sie angenommen hat; null, wenn er nicht erreichbar war (W-K7), sonst false.
// fenster: Fehler als Fenster (nur nach „In Ernte übernehmen“)
async function wtErnteSenden(merker, { fenster = false } = {}) {
  const t = wtMerkerTeile(merker);
  try {
    if (!t || t.konto !== satKontoTeil()) return false;       // anderes Konto (oder kaputter Merker): nie an eine fremde Phase
    if (!satAktiv() || satStufeFehlt()) return false;         // abgemeldet, ohne Freigabe „Satellit“ oder ohne Pro: wie wtHolen
    if (wtMengeKaputt(merker)) {
      if (fenster) try { alert('Menge einer Ernte ist keine Zahl – an den Server ging keine Menge'); } catch {}
      return false;
    }
    const kg = wtErnteSumme(merker);
    const j = await swAbruf(`/api/app/standplatz/${encodeURIComponent(t.sid)}/waldtracht/ernte`, { method: 'POST', body: JSON.stringify({ phase_id: t.id, kg }) });
    wtPhaseMerken(t.sid, t.id, { ernte_kg: j && typeof j === 'object' && 'ernte_kg' in j ? j.ernte_kg : kg });
    wtNeuZeigen(t.sid);
    return true;
  } catch (e) {
    // 403 ohne Freigabe „Ertragsdaten“ – am Feld erkannt; Konto wartet: dessen Satz
    if (fenster) try { alert(e?.fehler === 'freigabe' || (e?.status === 403 && e?.fehler !== 'freischaltung') ? WT_ERTRAG_FREIGABE : e?.message); } catch {}
    return e?.status == null && e?.stufe == null ? null : false;   // ohne status/stufe: kein Netz (401 meldet ab, ein neuer Versuch sendet dann nichts)
  }
}
// Abgleich beim Laden der Kachel (statt Warteschlange): weicht die Summe am Handy von ernte_kg des Servers ab, einmal still nachsenden –
// höchstens einmal je Phase und App-Start (ohne Netz bleibt der Versuch fürs nächste Laden offen, W-K7), nur wenn am Handy eine Honig-Ernte mit dem Merker liegt (sonst bliebe eine Menge eines
// anderen Geräts unangetastet). → Zahl der Sendungen
const wtAbgeglichen = new Set();
async function wtAbgleich(sid, d) {
  let n = 0;
  for (const p of (d && Array.isArray(d.phasen) ? d.phasen : [])) {
    const merker = sid + ':' + p.id + satKontoTeil();
    if (wtAbgeglichen.has(merker) || !wtHonigMit(merker).length) continue;
    const dort = typeof p.ernte_kg === 'number' && isFinite(p.ernte_kg) ? Math.round(p.ernte_kg * 100) / 100 : null;
    if (wtErnteSumme(merker) === dort) continue;
    wtAbgeglichen.add(merker);                                // schon vor dem Senden: zwei Ladevorgänge zugleich senden nicht doppelt
    n++;
    if (await wtErnteSenden(merker) === null) wtAbgeglichen.delete(merker);
  }
  return n;
}

// ---------- Beobachtungen am Baum (Spec 6.3) ----------
// db.waldbeobachtungen: { id, standortId, datum, laeuse, baum, ameisen, tropfen, kolonien, notiz } – bleiben am Handy,
// nur die Zusammenfassung des Jahres geht mit der Standplatz-Meldung an den Server (satEintrag)
const WT_LAEUSE = [['', '– nicht geschaut'], ['keine', 'keine'], ['wenige', 'wenige'], ['viele', 'viele']];
const WT_BAUM = [['', 'weiß nicht'], ['fichte', 'Fichte'], ['tanne', 'Tanne']];
// Drei Stufen, damit „nicht geschaut“ (null) eine frühere Angabe nicht überschreibt; alte Einträge mit true/false bleiben gültig
const WT_JANEIN = [['', '– nicht geschaut'], ['ja', 'ja'], ['nein', 'nein']];
const wtJaNein = w => w === 'ja' || w === true ? true : w === 'nein' || w === false ? false : null;
const WT_FELDER = { laeuse: ['keine', 'wenige', 'viele'], baum: ['fichte', 'tanne'], ameisen: 'bool', tropfen: 'bool', kolonien: 'bool' };

// Nadelwald im Flugradius in % aus der Waldkarte am Handy (satWald, nur Zwischenspeicher) oder null (unbekannt)
function wtNadel(s) {
  const w = hatKoord(s) ? satWald(s) : null;
  return w && w.anteil != null && w.nadel != null ? w.anteil * w.nadel / 100 : null;
}
// Knopf in der Standplatz-Liste – dort, wo die Waldtracht-Kachel kommt (angemeldet, Freigabe, Pro) und der Nadelwald nicht bekannt zu klein ist
function wtBeobachtungKnopf(s) {
  if (!hatKoord(s) || !satAktiv() || satStufeFehlt()) return '';
  const nadel = wtNadelServer(s.id) ?? wtNadel(s);            // Server-Wert (BFW oder Handy), sonst Waldkarte am Handy – Spec 6.6
  if (nadel != null && nadel < WT_NADEL_MIN) return '';
  return `<button class="klein" title="Läuse, Ameisen, Honigtau am Baum eintragen" onclick="wtBeobachtung(${jsText(s.id)})">🌲 Beobachtung</button>`;
}
function wtBeobachtung(sid) {
  const s = wtStandort(sid);
  if (!s) return;
  formular(`Beobachtung am Baum – ${s.name || 'Standplatz'}`, [
    { k: 'laeuse', label: 'Läuse gefunden', typ: 'select', opts: WT_LAEUSE },
    { k: 'baum', label: 'Baum', typ: 'select', opts: WT_BAUM },
    { k: 'ameisen', label: 'Ameisenstraßen', typ: 'select', opts: WT_JANEIN },
    { k: 'tropfen', label: 'Honigtautropfen / Glanz auf den Nadeln', typ: 'select', opts: WT_JANEIN },
    { k: 'kolonien', label: 'Schwarze Kolonien am Stamm (Zementhonig-Verdacht)', typ: 'select', opts: WT_JANEIN },
    { k: 'notiz', label: 'Notiz', typ: 'textarea', breit: 1 }], {}, w => wtBeobachtungSpeichern(sid, w));
}
// Speichert mit Datum heute, meldet gleich an den Server (Signatur ändert sich) und verwirft die Waldtracht-Antwort des Jahres,
// damit die Ampel beim nächsten Laden die Läuse kennt (vor und nach der Meldung, falls inzwischen jemand lädt)
function wtBeobachtungSpeichern(sid, w) {
  const b = { id: uid(), standortId: sid, datum: heute(), laeuse: WT_FELDER.laeuse.includes(w.laeuse) ? w.laeuse : null,
    baum: WT_FELDER.baum.includes(w.baum) ? w.baum : null, ameisen: wtJaNein(w.ameisen), tropfen: wtJaNein(w.tropfen), kolonien: wtJaNein(w.kolonien), notiz: w.notiz || '' };
  (db.waldbeobachtungen ??= []).push(b);
  speichern();
  const weg = () => { try { localStorage.removeItem(wtSchluessel(sid, b.datum.slice(0, 4))); } catch {} };
  weg();
  if (typeof satMelden === 'function') satMelden().catch(() => null).then(weg);
  render();
  return b;
}
// Je Feld der letzte gültige Wert ≠ null im Jahr (nach Datum, bei gleichem Datum der später eingetragene); keine Beobachtung → null
function wtBeobachtungZusammenfassung(sid, jahr) {
  const j = String(jahr);
  const liste = (db.waldbeobachtungen || []).filter(b => b.standortId === sid && typeof b.datum === 'string' && b.datum.slice(0, 4) === j)
    .sort((a, b) => a.datum.localeCompare(b.datum));
  if (!liste.length) return null;
  const z = {};
  for (const [k, erlaubt] of Object.entries(WT_FELDER))
    z[k] = liste.reduce((w, b) => (erlaubt === 'bool' ? typeof b[k] === 'boolean' : erlaubt.includes(b[k])) ? b[k] : w, null);
  z.jahr = +j;
  return z;
}

// ---------- Erinnerung „Zweige auf Läuse prüfen“ ----------
// Je Standplatz mit Waage und Nadelwald ≥ 20 % (Wert des Servers, sonst Waldkarte am Handy) am 25.4. und am 10.12.; angelegt ab 14 Tage vorher (bis 30 Tage danach,
// falls die App so lange zu war), einmal je Jahr und Termin – Merker db.einstellungen.wtErinnert[sid] = ['2026-04-25', …], auch nach Löschen der Aufgabe.
// Abschaltbar unter ⚙ Anpassen (einstellungen.wtErinnerung). Rückgabe: Zahl neuer Aufgaben
const WT_ERINNERUNG = ['04-25', '12-10'];
const wtTagPlus = (d, n) => new Date(Date.parse(d + 'T00:00Z') + n * 864e5).toISOString().slice(0, 10);
function wtErinnerungen() {
  if (db.einstellungen.wtErinnerung === false) return 0;
  const tag = heute(), jahr = +tag.slice(0, 4);
  // Termine dieses Jahres und der 10.12. des Vorjahres (Nachhol-Fenster reicht bis 9.1.); Merker je Terminjahr
  const termine = [`${jahr - 1}-${WT_ERINNERUNG[1]}`, ...WT_ERINNERUNG.map(mt => `${jahr}-${mt}`)];
  let neu = 0;
  for (const s of db.standorte) {
    if (!s.waageStand) continue;
    const nadel = wtNadelServer(s.id) ?? wtNadel(s);          // Server-Wert (BFW oder Handy), sonst Waldkarte am Handy – Spec 6.6
    if (nadel == null || nadel < WT_NADEL_MIN) continue;
    for (const termin of termine) {
      if (tag < wtTagPlus(termin, -14) || tag > wtTagPlus(termin, 30)) continue;
      const merker = ((db.einstellungen.wtErinnert ??= {})[s.id] ??= []);
      if (merker.includes(termin)) continue;
      merker.push(termin);
      db.aufgaben.push({ id: uid(), titel: `Zweige auf Läuse prüfen – ${s.name || 'Standplatz'}`, faellig: termin, standortId: s.id, volkId: '', wtErinnerung: termin,
        notiz: 'Ein paar Fichten- und Tannenzweige am Waldrand abklopfen (z. B. über ein helles Tuch): Läuse? Ameisenstraßen? Honigtau-Glanz? Danach unter Standplätze → 🌲 Beobachtung eintragen.' });
      neu++;
    }
  }
  if (neu) speichern();
  return neu;
}
