# Imkerei-App – Änderungen

Neueste Version oben. Die Version steht in der App oben neben „Imkerei“.

## Version 1.13.0 · 27.12.2026 · Was blüht gerade, weicher Beginn der Nachblüte, Wächter
Geänderte Dateien: app.js, ertrag.js, zeitraffer.js, stockwaage.js, sw.js. Stand vor der Änderung: Ordner sicherung-1.12.0 (in Imkerei-sicherungen).

| Wunsch | Umsetzung |
|--------|-----------|
| Auf der Übersicht sehen, was gerade im Flugradius blüht, wie viele Hektar es sind und wie viel Honig es bringt | Übersicht → „Was blüht gerade“: je Standplatz mit Völkern (höchstens 3) die bis zu 4 stärksten Trachten mit Hektar und Honig je Tag, z. B. „Raps / Rübsen · 42 ha · etwa 126 kg Honig je Tag“. Die Kilo gelten für alle Völker im Flugradius zusammen. Antippen öffnet das 🍯 Potenzial des Standplatzes. |
| Wissen, ob es gemessen oder nur gerechnet ist | Unter jeder Tracht steht die Quelle: „gemessen (Satellit)“ mit grünem Punkt, „angenommen (Wärmesumme …)“, „Beginn von dir beobachtet“ oder „angenommen (Tabelle)“. |
| Sehen, was als Nächstes kommt | Zeile „Bald: Robinie ab etwa 28. Mai“ für die nächsten 14 Tage. |
| Handy-Daten sparen | Der Baustein holt nichts aus dem Internet, er liest nur, was die App schon gemerkt hat. Holt „Wetter am Stand“ frisches Wetter, zeichnet er sich einmal neu. |
| Ein- und ausblenden, verschieben | ⚙ Anpassen → Übersicht → „Was blüht gerade“ (anfangs sichtbar). |
| Nachblüte springt am Anfang nicht mehr auf voll | ▶ Zeitraffer: Hat der Satellit den neuen Aufwuchs gesehen („wieder grün ab …“), beginnt die Nachblüte mit wenig Honig je Tag und steigt über 7 Tage auf den vollen Wert (bei kurzer Nachblüte entsprechend schneller). Die Fläche ist zuerst sehr hell und wird in Stufen kräftiger; beim Antippen steht „…, Nachblüte beginnt“. Das gilt nach dem Schnitt und nach dem Abweiden. |
| Am Handy sehen, ob am Stockwaage-Server alles läuft | Stockwaage → Betrieb (nur Betreiber): Die erste Karte heißt „Wächter“. Sie zeigt Nachtlauf, Sicherung, Platte, Kontingent, Neustarts, Funk und Bilderordner, jede Zeile mit Zeichen und Text. Oben steht das Wichtigste: zuerst Warnungen, dann „Wächter prüft nicht mehr“ (letzte Prüfung vor 45 Minuten oder länger), dann „wird noch geprüft“, sonst „alles in Ordnung“. |
| Eine bekannte Warnung soll nicht jeden Tag wieder kommen | Bei jeder Warnung gibt es den Knopf „nicht mehr erinnern“, danach „wieder erinnern“. |

Hinweise zu „Was blüht gerade“: Nach dem Update einmal je Standplatz 🍯 Potenzial öffnen, erst dann ist der Baustein gefüllt; ebenso, wenn ein Standplatz um mehr als 500 m verschoben wurde. Der Tageswert ist der Honig der Saison geteilt durch die Dauer der Blüte (z. B. Raps 21 Tage). Gilt nur die Tabelle, wird durch die Tage der Blütemonate geteilt – deshalb kann die Zahl springen, wenn kein frisches Wetter gemerkt ist. Schnitte und Nachblüte zeigt nur der Zeitraffer. Die Satellitenwerte holt der Baustein nicht selbst: Nach 10 Tagen ohne neue Aufnahme steht „angenommen“ statt „gemessen“. Wer „kein Raps“ geantwortet hat, sieht Raps nicht, solange die gemerkten Felder aus einem anderen Jahr stammen.

Hinweise zur Nachblüte: Der weiche Beginn gilt nur für Flächen mit „wieder grün ab …“; ohne gemessenen Aufwuchs bleibt es wie bisher (sofort voll, gestrichelt, „angenommen“). Dürre hält den Anstieg an, danach geht es dort weiter. Bestätigte Nachblüten zählen im Zeitraffer etwa 3,5 Tageswerte weniger, das 🍯 Potenzial bleibt gleich. Klee, Luzerne und Esparsette wechseln in „Nektar-Menge“ in diesen Tagen auch die Farbe.

Hinweise zum Wächter: Die Karte sieht nur der Betreiber, und nur, wenn der Server den Wächter hat.

Geprüft: 52 neue Tests, alle App-Tests 670 grün; unabhängig geprüft (keine kritischen Funde); „Was blüht gerade“ und Nachblüte im Vorschau-Browser in Handybreite mit erfundenen Daten angesehen, die Wächter-Karte als Bild.
Nicht geprüft: am echten Handy, mit echter Blüte und echten Satellitenwerten, Wächter-Karte am echten Server.

## Version 1.12.0 · 09.12.2026 · Behandlungs-Wecker mit Sammelmeldung
Geänderte Dateien: wecker.js (neu), app.js, index.html, sw.js. Stand vor der Änderung: Ordner sicherung-1.11.0 (in Imkerei-sicherungen).

| Wunsch | Umsetzung |
|--------|-----------|
| Beim Behandeln einen Wecker mit 2 einstellbaren Abschnitten, z. B. 2,5 Minuten: nach dem ersten 3-mal läuten, nach dem zweiten noch einmal läuten, dann wieder nur Start drücken | Bestandsbuch → ⏱ Behandlungs-Wecker: große Zeitanzeige, Start. Nach Abschnitt 1 läutet Ton 1 dreimal, nach Abschnitt 2 Ton 2 einmal, danach steht der Wecker wieder auf „Bereit“. Start ist gesperrt, solange er läuft; „Abbrechen“ stoppt ohne zu zählen. |
| Verschiedene Läut-Töne | Unter „Einstellungen“ für jeden Abschnitt einen von fünf Tönen wählen (Piepen, Glocke, Gong, Hupe, Doppel-Piep), mit „▶ anhören“. Längen 0,5 bis 30 Minuten, Komma oder Punkt. |
| Ein Volk nach dem anderen behandeln, nicht jedes Mal das Volk auswählen, am Ende eine Sammelmeldung für den ganzen Stand | Der Wecker zählt die Durchgänge. „✔ Stand fertig“: Standplatz wählen, alle Völker dort sind angehakt, Mittel, Menge, Charge usw. einmal eintragen → je angehaktem Volk eine Zeile im Bestandsbuch. Passt die Zahl der Durchgänge nicht zu den angehakten Völkern, steht ein gelber Hinweis da. Danach steht der Zähler wieder auf 0. |
| (dazu) Nichts verpassen, wenn der Ton nicht zu hören war | Über der Zeit steht „Abschnitt 1 vorbei um 14:32“ bzw. „Abschnitt 2 vorbei um …“, bis zum nächsten Start. |

Hinweise: Der Wecker läutet nur, solange die App offen ist – der Bildschirm bleibt dafür an. Wird das Handy doch gesperrt, läuft die Zeit richtig weiter, geläutet wird aber erst beim Entsperren (dann nur einmal der Schluss-Ton). Wurde die App mitten im Lauf neu geöffnet, kommt der Ton erst, nachdem man einmal irgendwo auf den Bildschirm getippt hat. Am iPhone gibt es kein Vibrieren, und der Stumm-Schalter muss aus sein. Aus dem Lager wird nichts abgebucht.

Geprüft: 14 neue Tests (Ablauf, gesperrtes Handy, Eingaben, Töne, Sammelmeldung, Einbindung, Bildschirm-Sperre neu holen, Ton nach Sperre wecken, Meldung „vorbei um“), alle App-Tests 618 grün; unabhängig geprüft (0 kritisch, 4 wichtige Punkte behoben); im Vorschau-Browser am PC: Längen 0,5 Minuten, Glocke dreimal nach 30 s, Gong nach 60 s, auch nach Seitenwechsel und Neuladen mitten im Lauf; Start während des Laufs startet nicht neu; „Stand fertig“ trägt zwei Zeilen ein, aufgelöste Völker fehlen; Handyansicht; Konsole ohne Fehler.
Nicht geprüft: am echten Handy – Lautstärke draußen, Vibrieren, ob der Bildschirm wirklich anbleibt.

## Version 1.11.0 · 09.12.2026 · Ernte gegen Potenzial – je Volk, mit Stockwaage
Geänderte Dateien: ertrag.js, stockwaage.js, app.js, style.css, sw.js. Stand vor der Änderung: Ordner sicherung-1.10.0 (in Imkerei-sicherungen).

| Wunsch | Umsetzung |
|--------|-----------|
| Sehen, wie viel vom gerechneten Potenzial ich wirklich ernte | Standplätze → 🍯 Potenzial: Der alte „Abgleich mit deinen Ernten“ ist ersetzt durch die Tabelle „Ernte gegen Potenzial – je Volk“: je Jahr Potenzial je Volk, Ernte je Volk, Anteil in % mit Balken. Gezählt wird die Honigernte am Standplatz, an dem das Volk am Erntetag stand (Wanderungen werden rückwärts gerechnet). Waldhonig zählt nicht mit, er steht als Hinweis dabei. Höchstens 8 Jahre, darunter „ältere Jahre zeigen“. |
| Die Völkerzahl je Jahr selbst richtigstellen | In der Tabelle unter der Ernte: Knopf „5 Völker ✎“. Leer lassen = Vorschlag der App (Völker am 15.6. des Jahres am Standplatz). |
| Hinweise, wenn ein Jahr nicht sauber vergleichbar ist | Unter jedem Jahr eine Hinweiszeile, z. B. „Völker im Jahr umgestellt – zählt nicht für die Erfahrung“, „mit 2 km gerechnet – oben 2023 wählen, dann stimmt es“, „Völkerzahl von heute geraten – zählt nicht für die Erfahrung; ✎ eintragen, dann zählt es“, „mehr als gerechnet – Gärten, Linden, Straßenbäume sind nicht im Potenzial“, „für 2014 gibt es keine Felddaten der AMA“. |
| Erfahrung für die Schätzung | Kachel „… kg je Volk nach deiner Erfahrung (Ø … % des Potenzials je Volk aus … Jahren)“. Sie rechnet nur mit vergleichbaren Jahren (Jahre mit Hinweis wie „umgestellt“, „mit 2 km gerechnet“ oder geratener Völkerzahl zählen nicht) und nur mit der Ernte, nicht mit der Waage. |
| Wenn eine Stockwaage da ist, soll sie mit hinein | Hat der Standplatz eine Stockwaage, kommt die Spalte „laut Waage je Volk“ dazu: Zunahme laut Waage im Jahr je Volk, mit grauem Balken. Darunter: „Die Waage misst die ganze Zunahme – auch Futter für Brut und Waldtracht. Sie liegt meist über der Ernte.“ Die Werte holt die App beim Öffnen vom Stockwaage-Server (mit Anmeldung) und merkt sie sich am Standplatz. Ohne Netz bleibt der gemerkte Wert. |
| Auf einen Blick auf der Übersicht | Neuer Baustein „Ernte gegen Potenzial“ auf der Übersicht (unter ⚙ Anpassen ein- und ausschaltbar): bis zu 3 Standplätze mit dem letzten vergleichbaren Jahr, kg je Volk, Prozent, Balken, Ø aus mehreren Jahren und, wenn vorhanden, der gemerkte Waagen-Wert. Antippen öffnet das Potenzial dieses Standplatzes und rollt zur Tabelle. Der Baustein fragt beim Öffnen nichts ab. Fehlt die Völkerzahl eines Jahres, steht dort „Völkerzahl fehlt – unter Potenzial ✎ eintragen“. |
| Honig ohne Standplatz soll nicht einfach verschwinden | Unter der Tabelle: „2025: 8 kg Honig ohne Standplatz und ohne Volk – zählt nirgends (unter Ernte ✎ den Standplatz eintragen).“ |

Hinweise: Das Potenzial merkt sich jetzt je Jahr die Völker im Umkreis, wenn du die Zahl selbst eingetragen hast (für „Potenzial je Volk“). Jahre mit der geschätzten Zahl oder ohne Zahl rechnen mit der Zahl von heute und sagen das dazu („Völker im Umkreis von heute“). Beim Ernte-Senden an den Stockwaage-Server zählt jetzt der Standplatz am Erntetag (vorher der heutige Standplatz des Volkes); eine Menge, die keine Zahl ist, zählt 0. Bekannte Grenze: Wird eine Waage an einen anderen Standplatz gehängt, erscheinen ihre alten Jahre beim neuen Standplatz (die App kennt nur den Standplatz der Waage von heute); für die Erfahrung zählt die Waage nie.

Geprüft: App-Tests 604 grün (56 neue für Ernte gegen Potenzial), Vorschau-Browser in Handybreite: Baustein, Tabelle mit Waage-Spalte, ✎ Völker ändern, ⚙ Baustein aus/ein. Nicht geprüft: am Handy, mit einer echten Waage am echten Server.

## Version 1.10.0 · 08.12.2026 · Waldanteil aus der BFW-Baumartenkarte
Geänderte Dateien: waldtracht.js, ertrag.js, quellen.js, app.js, sw.js. Stand vor der Änderung: Ordner sicherung-1.9.1 (in Imkerei-sicherungen).

| Wunsch | Umsetzung |
|--------|-----------|
| Waldanteil im Flugradius genauer und mit Quelle | Standplätze → 🍯 Potenzial, Waldtracht-Kachel: Waldanteil im Flugradius aus der BFW-Baumartenkarte, wenn der Stockwaage-Server sie hat – mit Fläche, Anteil und Nadelholz / Mischwald / Laubholz, Quellenangabe © BFW, CC BY 4.0 (Link auf den Lizenztext) und Stand. Hat der Server die BFW-Zahl für einen Standplatz geliefert (ab dem nächsten Öffnen nach der gespeicherten Antwort), fragt das Potenzial die EEA-Waldkarte für diesen Standplatz nicht mehr ab und die EEA-Zeile entfällt – solange die Waldtracht-Kachel freigegeben ist (Stufe Pro, Freigabe „Satellit“). Die Standortsuche fragt die EEA-Waldkarte weiter. |
| Knopf „🌲 Beobachtung“ und Erinnerung „Zweige auf Läuse prüfen“ nach dem besten Wert | Beide richten sich jetzt nach dem Nadelwald-Wert des Servers (laufendes Jahr, sonst Vorjahr); ohne Server-Wert wie bisher nach der Waldkarte am Handy. |

Hinweise: Ohne die Waldkarte am Server (oder bei älterem Server) zeigt die App genau das Bisherige. In der Sammel-Quellenzeile steht zusätzlich „Baumarten: BFW (CC BY 4.0)“. Die Karte unterscheidet Fichte, Tanne und Kiefer nicht. Ohne Stufe Pro erscheint die EEA-Zeile erst nach dem Nachladen (steht auf der Arbeitsliste).

Geprüft: App-Tests grün, Kurztest im Vorschau-Browser. Nicht geprüft: am Handy (Fußzeile, Link, EEA-Abfrage).

## Version 1.9.1 · 07.12.2026 · Drei kleine Fehler bei Waldtracht und Konto behoben
Geänderte Dateien: waldtracht.js, stockwaage.js, app.js, sw.js. Stand vor der Änderung: Ordner sicherung-1.9.0 (in Imkerei-sicherungen).

| Wunsch | Umsetzung |
|--------|-----------|
| Waldtracht: Erntemenge soll auch ankommen, wenn das Handy beim Öffnen kein Netz hatte | Potenzial → Waldtracht-Kachel: Ging das Nachsenden der Menge mangels Netz nicht, versucht die App es beim nächsten Öffnen der Kachel wieder (vorher erst nach einem Neustart der App). |
| Waldtracht: Eine Ernte mit unlesbarer Menge darf die Menge am Server nicht löschen | Ist bei einer Honig-Ernte zur Waldtracht-Phase die Menge keine Zahl (z. B. aus alten Daten), schickt die App keine Menge; nach „In Ernte übernehmen“ erscheint ein Hinweis. |
| Konto & Stufe: Keine Registrieren-Karte mit dem Text einer falschen Adresse | Die Karte „Registrieren“ erscheint nur, wenn die Server-Adresse gültig ist – beim Tippen und beim Öffnen der Seite. |

Geprüft: App-Tests 541 grün (je Fehler ein neuer Test), Kurztest im Vorschau-Browser. Nicht geprüft: am Handy.

## Version 1.9.0 · 29.11.2026 · Zeitraffer läuft weich aus, Waldtracht-Ernte, Probezeit vom Server, gemerkte Werte je Konto
Geänderte Dateien: app.js, ertrag.js, satellit.js, stockwaage.js, stufe.js, suche.js, waldtracht.js, zeitraffer.js, style.css, sw.js. Stand vor der Änderung: Ordner sicherung-1.8.0 (in Imkerei-sicherungen).

**Zeitraffer und Potenzial (Standplätze → 🍯 Potenzial)**

| Wunsch | Umsetzung |
|--------|-----------|
| Wiesen springen im Zeitraffer nicht mehr hart auf grau | ▶ Zeitraffer: Wiesen, Weiden, Klee, Luzerne und die anderen Mähflächen laufen in den letzten 14 Tagen ihrer Blütezeit langsam aus – weniger Honig je Tag, die Fläche wird heller. Danach hell olivgrün mit gestricheltem Rand: „Blüte vorbei – noch nicht gemäht“. Erkennt der Satellit später einen Schnitt, zeigt der Zeitraffer ihn wie gewohnt. |
| Auch das Ende der Nachblüte soll weich auslaufen | ▶ Zeitraffer: Endet eine Nachblüte von selbst (nach 42 Tagen oder am festen Enddatum), läuft sie in den letzten 14 Tagen genauso aus; beim Antippen „…, Nachblüte läuft aus“. Kommt ein neuer Schnitt, endet sie wie bisher sofort. |
| Felder wie „Halmfrucht“ oder „Palmkohl“ sind keine Almen | HALMFRUCHT und PALMKOHL gelten nicht mehr als extensive Wiese bzw. Weide. Echte Alm-Namen der AMA zählen weiter als Alm. |
| „Sonstige Grünlandflächen“ der AMA mitzählen | Diese Flächen (AMA-Code 710) zählen jetzt als extensive Wiese – im Potenzial, auf der Karte und im Zeitraffer. |
| Bei „Standplatz suchen“ sehen, dass die Entfernung mitgerechnet ist | Standplätze → Standplatz suchen → Punkt prüfen: In der Kachel „Honigpotenzial im Flugradius“ steht klein darunter „Entfernung eingerechnet (ohne: … kg)“ – wie unter 🍯 Potenzial. |
| Beim Jahrwechsel im Zeitraffer keine alten Zeilen in der Feld-Info | Ist ein Feld angetippt, zeigt die Zeile unter der Karte nach dem Jahrwechsel sofort nur Kultur, Fläche und Gruppe; die Satelliten-Zeilen kommen, sobald das neue Jahr geladen ist. |

**Waldtracht**

| Wunsch | Umsetzung |
|--------|-----------|
| Klarer Text, wenn die Waage Tracht meldet und gerade die Linde blüht | Die Kachel Waldtracht zeigt dann z. B. „Tracht … – evtl. Linde (Vorjahr), bitte prüfen“, solange noch keine Antwort gegeben ist; der Grund steht nur einmal da. |
| Die Ernte soll beim Server ankommen | Nach dem Buchen und nach dem Löschen einer Ernte meldet die App die Menge der Waldtracht-Phase dem Stockwaage-Server nach – auch später, wenn gerade kein Netz da war. Eine Ernte ohne Menge wird als „geerntet, Menge unbekannt“ gemeldet. |
| Richtiger Name bei Tracht-Meldungen | Stockwaage: Eine Tracht-Meldung trägt den Namen, den der Server mitschickt (Titel, Tabelle, Stockführung). |

**Stockwaage → Konto**

| Wunsch | Umsetzung |
|--------|-----------|
| Nach einem Kontowechsel am selben Handy nie die Werte des Vorgängers sehen | Die gemerkten Satelliten- und Waldtracht-Werte je Standplatz und Jahr gehören jetzt zum angemeldeten Konto. Nach dem Anmelden räumt die App fremde und alte gemerkte Werte weg; die eigenen werden einmal neu geholt. |
| Die Länge der Probezeit soll vom Server kommen | 👤 Konto & Stufe und der Hinweis bei gesperrten Funktionen: Die App fragt den eingetragenen Stockwaage-Server, wie lang die Probezeit ist (bisher fest „30 Tage“). Nimmt der Server gerade keine neuen Konten an, steht das dort, und „Registrieren“ wird nicht angeboten. Ist der Server nicht erreichbar, steht „mit einer Probezeit“. |

Hinweise: Die Saison-Menge im Zeitraffer wird für auslaufende Flächen etwas kleiner (etwa eine Woche Blüte); 🍯 Potenzial und seine Tabelle bleiben gleich. Im laufenden Jahr können schon gezeigte Auslauf-Tage wieder auf voll springen, wenn kurz vor dem Ende doch noch ein Schnitt erkannt wird. Die Probezeit-Auskunft braucht den Stockwaage-Server ab dem Stand vom 29.11.2026.

Geprüft: alle 539 Tests der App am PC grün, Syntax und Dateiliste mit dem Prüfskript, Kurztest im Vorschau-Browser am PC (Version oben, Stockwaage-Anmeldeseite mit Registrieren-Karte, Standplätze; keine Fehler der App in der Konsole). Unabhängige Prüfungen je Bau, keine offenen wichtigen Funde. Nicht geprüft: echtes Handy, Farbeindruck in der Sonne (Olivgrün hebt sich in „Was blüht“ von Wiesen-Grün nur schwach ab), Probezeit-Auskunft vom Handy aus gegen den echten Server.

## Version 1.8.0 · 25.11.2026 · Zeitraffer der Trachtkarte mit Schnitten und Weide-Treffern, Entfernung zum Stock, Winterbehandlung nach Frost
Geänderte Dateien: zeitraffer.js (neu), ertrag.js, app.js, fachlogik.js, anpassen.js, stockwaage.js, satellit.js, quellen.js, rechnung.js, index.html, style.css, sw.js. Stand vor der Änderung: Ordner sicherung-1.7.0 (in Imkerei-sicherungen).

**Zeitraffer und Schnitte (Standplätze → 🍯 Potenzial)**

| Wunsch | Umsetzung |
|--------|-----------|
| Schnitte sehen, wenn ich auf eine Fläche tippe | Fläche auf der Karte antippen: In der Zeile darunter stehen die Schnitte, die der Satellit erkannt hat, z. B. „Schnitte 2026: um 21. Mai (± 3 Tage) – wieder grün ab 25. Juni“. Bei Raps steht die gemessene Blütezeit. Ohne sichere Zuordnung steht „keine Messung“. |
| Zeitraffer über das Jahr | Unter der Karte „▶ Zeitraffer“: Leiste mit **Start/Pause**, **◀ 1 Tag**, **1 Tag ▶**, Schieber (März bis September), **Jahr**, **Tempo** und **✕ Ende**. Die Felder färben sich Tag für Tag. |
| Sehen, wie viel Nektar es gibt und was blüht | In der Leiste unter „Farbe:“ **„Nektar-Menge“** (grau = blüht nicht, hellgelb bis orange = wenig bis viel, frisch gemäht = braun) oder **„Was blüht“** (jede Kultur in ihrer Farbe, solange sie blüht; Legende mit Hektar). |
| Gemessen und angenommen unterscheiden | Vom Satelliten gemessen = durchgezogener Rand. Nur nach der Tabelle angenommen = gestrichelter Rand. Im laufenden Jahr ist alles nach dem letzten Satelliten-Tag „Ausblick“. |
| Nachblüte nach dem Schnitt | Eine gemähte Wiese oder ein Kleefeld blüht im Zeitraffer erst wieder, wenn die Mindestzeit um ist, der Satellit sie wieder grün gesehen hat und es nicht zu trocken ist. Die Zeile unter der Karte sagt, warum („wieder grün ab …“, „bringt nichts – zu trocken zum Blühen“ …). |
| Weide-Erkennung in der App angeben, bestätigen oder verwerfen | Erkennt der Server, dass eine Wiese vermutlich abgeweidet wurde, zeigt der Zeitraffer das mit gestricheltem Rand als „Versuch“; die Fläche zählt dann nur **halb**. Fläche antippen und antworten: „Ja, beweidet“ (bei Mähwiesen auch „in Teilen gemäht“) oder „Nein“; „Zurücknehmen“ macht es rückgängig. Bestätigt = durchgezogener Rand, „Nein“ = der Treffer verschwindet von der Karte. Alle Treffer eines Jahres stehen in der Liste „Weide-Treffer“. **Eine Antwort gilt nur für diesen einen Durchgang**, nicht für die ganze Wiese. |

**Entfernung zum Stock im Potenzial**

| Wunsch | Umsetzung |
|--------|-----------|
| Die Distanz zum Stock soll mitgerechnet werden | Ein Feld zählt bis 500 m voll, dann gleichmäßig weniger, bei 3 km noch 50 %. Die Kachel „Honigpotenzial im Flugradius“ zeigt den Wert mit Entfernung und klein darunter „ohne: … kg“. In der Tabelle „Trachtflächen“ und beim Antippen eines Feldes steht, wie viel es zählt. |
| Stärke selbst einstellen | ⚙ Anpassen → „Honig-Richtwerte je Hektar“, ganz unten: „Feld in 3 km Entfernung zählt [50] %“. Mit 100 % ist alles wie vorher. |

**Winterbehandlung nach Frost (Vegetation → „Wichtige Arbeiten im Jahreslauf“)**

| Wunsch | Umsetzung |
|--------|-----------|
| Frost zählen statt Kalender | Sobald „Einwintern“ am Standplatz abgehakt ist (spätestens ab 15.11.), zeigt die Zeile „Winterbehandlung (Oxalsäure)“ den Stand, z. B. „Frost zählt: 2 von 3 Frostnächten“. Nach einer Kälteperiode (3 Frostnächte in 7 Tagen) laufen 21 Tage bis „brutfrei voraussichtlich ab …“. Drei warme Tage über 12 °C starten die Zählung neu. |
| Arbeitsauftrag mit bestem Tag | Sind die 21 Tage um, steht „jetzt fällig“ mit dem empfohlenen Tag der nächsten 7 Tage; bei Aufgaben kommt der Vorschlag, dazu einmal eine Benachrichtigung. Im milden Winter kommt der Auftrag am Stichtag (20.12.) mit dem Hinweis „Brutfreiheit unsicher“. |
| Alles einstellbar | ⚙ Anpassen → „Winterbehandlung“: Frostnächte, warme Tage, Wartezeit, Warm-Grenze, frühestes Datum und Stichtag. |

**Stockwaage und Kleines**

| Wunsch | Umsetzung |
|--------|-----------|
| Drohnen-Anteil am Flugloch sehen | Karte „🐝 Flugloch-Zähler“: neue Spalten „Drohnen“ und „nicht bestimmt“ in Prozent. Erscheint nur mit der neuen Zählleiste (4 Sensoren); sonst bleibt die Karte wie bisher. |
| Volk-Frage nur einmal | Stockwaage → Stand: „Welches Volk steht auf dieser Waage?“ kommt je Stand nur noch einmal. |
| Sicherheit | PDF-Leser, Texterkennung und QR-Leser werden mit Prüfsumme geladen; ein seltsames Datum vom Server wird nicht mehr doppelt umgewandelt. |

Hinweise:
- **Die Nachblüte gilt nur im Zeitraffer, nicht im Potenzial.** Die Kilo-Zahlen im Potenzial sind durch die Entfernung kleiner als früher; früher berechnete Jahre stimmen erst, wenn man das Jahr oben neu wählt.
- Schnitte, „wieder grün ab“, Nachblüte und Weide-Treffer brauchen Stufe Pro, die Freigabe „Satellit“ und einen Standplatz mit Satellitenwerten. Ohne das läuft der Zeitraffer nur nach der Tabelle.
- Weide-Treffer sind ein Versuch. Man sieht sie nur, wenn der Betreiber sie für das Konto freigeschaltet hat, und erst, nachdem der Server eine Nacht gerechnet hat.
- Die Winterbehandlung schätzt nur aus dem Wetter. Ob das Volk wirklich brutfrei ist, zeigt nur der Blick ins Volk. Stand-Temperaturen der Waage wirken erst, wenn der Stockwaage-Server sie liefert.

Geprüft: 487 Tests am PC bestanden; jede Aufgabe von einem zweiten Prüfer durchgesehen; Zeitraffer, Weide-Antworten, Winterbehandlung und Entfernung im Vorschau-Browser mit nachgemachten Daten bei 375 Pixel Breite. Nicht geprüft: echtes Handy, Weide-Treffer und Schnitte mit dem echten Server und echten Wiesen, Flugloch-Spalten mit echter Zählleiste, Benachrichtigung im Hintergrund.

## Version 1.7.0 · 16.11.2026 · Stockwaage sicherer: Freischaltung, Löschfrist, Anmeldungen, Archiv, Master neu koppeln
Geänderte Dateien: stockwaage.js, satellit.js, waldtracht.js, fuetter.js, app.js, zusatz.js, index.html, sw.js, server.js. Stand vor der Änderung: Ordner sicherung-1.6.0 (in Imkerei-sicherungen).

| Wunsch | Umsetzung |
|--------|-----------|
| Neue Konten schalte nur ich frei | Nach dem Registrieren steht unter Stockwaage → 👤 Konto & Stufe „Dein Konto wartet auf die Freischaltung durch den Betreiber.“ mit „↻ Beim Server nachfragen“. Was bis dahin gesperrt ist, zeigt diesen Satz gelb statt einer roten Fehlermeldung; man bleibt angemeldet. Alles, was nur am Handy läuft, geht wie bisher. |
| Zu viele falsche Anmeldungen bremsen | Anmelden sagt „Zu viele Versuche – bitte in N Minuten wieder.“ (gelb). Ein Konto in der Löschfrist sagt „Dieses Konto wird am … gelöscht. Der Betreiber kann es zurückholen.“ |
| Konto löschen mit 30 Tagen Wartefrist | Konto & Stufe → Konto löschen: „Dein Konto wird gesperrt und in 30 Tagen gelöscht. Bis dahin kann es der Betreiber zurückholen.“ Danach steht das Datum der Löschung da. |
| Sehen, wo ich angemeldet bin | Konto & Stufe → „Meine Anmeldungen“ mit „Alle anderen abmelden“. Bei einem älteren Server ohne Liste steht ein ruhiger Satz. |
| Alte Daten bleiben beim alten Konto | Ein Archiv-Stand steht in der Liste mit „Archiv – nur zum Ansehen“ und dem Datum; dort gibt es keine Befehle, kein Füttern, kein Koppeln. |
| Eigenen Master selbst neu koppeln | Stockwaage → Stand → „🔗 Master neu koppeln“: Passwort eingeben, Code holen, dann wie beim Einrichten am Master eintragen. Das Passwort wird am Handy nicht gespeichert. |
| App härten (Sicherheitstest) | Werte vom Server (Stockwaage, Satellit, Waldtracht) werden überall nur als Text angezeigt – auch Datum und Jahr in Kurven und in der Stockkarte – und können keinen Code mehr in Knöpfe oder Seiten schmuggeln. Die Kartenbibliothek (Leaflet) wird nur mit passender Prüfsumme geladen. Die Vorschau am PC liefert nur Dateien aus dem App-Ordner. |
| Keine Dauer-Abfragen bei Fehlern | „Daten teilen“, „Karte“, „Betrieb“ und „Meldungen“ fragen bei einer Fehlerantwort (z. B. Konto wartet) nur einmal je Öffnen, statt den Server ständig neu zu fragen. |
| Meldungen kommen nach dem Neu-Anmelden weiter | Nach dem Anmelden und beim Öffnen von Stockwaage → 🔔 Meldungen meldet die App das Meldungs-Abo dieses Handys von selbst wieder am Server an (ohne neue Rückfrage). Gehört es einem anderen Konto, richtet sie es neu ein; geht das nicht, steht „Meldungen bitte aus- und wieder einschalten.“ |
| Bluetooth-Abholung | Bestätigt der Server ein Stück nicht, schickt die App nichts an die Waage und sagt „Der Server hat dieses Stück nicht bestätigt – bitte über den Handy-Hotspot abgleichen (📶 Stand verbinden).“ |

Hinweise: Mit einem älteren Stockwaage-Server geht alles wie bisher (ohne Freischaltung, ohne Liste der Anmeldungen, ohne Archiv). Die neuen Sätze gelten, sobald der Server auf dem Stand vom 16.11.2026 läuft. Nach einem Passwortwechsel oder „Alle anderen abmelden“ enden am Server auch die Meldungs-Abos der anderen Geräte.

Geprüft: alle 294 Tests am PC (27 neu). Im Vorschau-Browser gegen einen Test-Server (16.11.): Karte lädt mit Prüfsumme; Registrieren → „Konto wartet“, bleibt angemeldet, „Meine Anmeldungen“ zeigt dieses Gerät; gesperrte Ansichten zeigen den gelben Satz mit nur einem Abruf; nach der Freigabe „Pro bis …“; Text bei Konto löschen; Handybreite 375 px; keine Skript-Fehler. Nicht geprüft: echtes Handy, echter Server, Stand-Seite mit „Master neu koppeln“ und Archiv-Stand im Browser (nur in den Tests), Meldungen mit einem echten Push-Dienst, Bluetooth-Abholung.

## Version 1.6.0 · 15.11.2026 · Karte mit allen Feldern und Farben, Waage hinzufügen
Geänderte Dateien: ertrag.js, anpassen.js, stockwaage.js, app.js, style.css, sw.js. Stand vor der Änderung: Ordner sicherung-1.5.0 (in Imkerei-sicherungen).

**Karte: alle Felder, Farben je Gruppe**

| Wunsch | Umsetzung |
|--------|-----------|
| Auf der Karte alle Felder sehen, nicht nur die Trachtfelder | Standplätze → 🍯 Potenzial zeigt jetzt alle Feldstücke der AMA im Flugradius – auch Getreide, Mais, Kartoffeln und Rüben, Gemüse, Wein und sonstige Flächen. Felder ohne Tracht sind blasser, die Trachtfelder fallen weiter auf. |
| Jede Gruppe in ihrer Farbe (Weide anders als Klee) | Jede Feldgruppe hat eine eigene Farbe: Raps gelb, Sonnenblume orange, Phacelia violett, Klee rosa, Wiesen grün, Getreide beige und so weiter. Unter der Karte steht die Legende mit Farbe, Name und Hektar je Gruppe. |
| Gruppen aus- und einblenden | Eine Gruppe in der Legende antippen blendet sie auf der Karte aus (durchgestrichen), nochmal antippen blendet sie wieder ein. |
| Zurück auf nur Trachtfelder | Über der Legende der Umschalter „Alle Felder“ / „Nur Trachtfelder“. Die Wahl bleibt gespeichert. |
| Farben selbst wählen | ⚙ Anpassen → Karte „Kartenfarben“: je Gruppe ein Farbfeld. Eine geänderte Farbe ist mit „eigene Farbe“ markiert; „Standardfarben“ setzt alles zurück. |
| Feld antippen | Die Zeile unter der Karte nennt jetzt auch die Gruppe, z. B. „Wintertriticale · 0,37 ha · Getreide (ohne Tracht)“ oder „Sonnenblumen · 1,6 ha · Sonnenblume · Boden: gering“. |

Hinweis: Am Honigpotenzial ändert sich nichts – gerechnet wird weiter nur mit den Trachtflächen.

**Stockwaage: fertige Waage hinzufügen**

| Wunsch | Umsetzung |
|--------|-----------|
| Eine fertig eingerichtete Waage ohne Einrichten übernehmen | Stockwaage → „📷 Waage hinzufügen“: den QR-Code auf dem Etikett der Waage mit der Kamera scannen. Geht die Kamera nicht, „⌨ Code eintippen“: Nummer (z. B. W-0001) und Nachweis (16 Zeichen) vom Etikett. Danach steht „Waage W-0001 ist jetzt dein Stand“ mit den Knöpfen „Zum Stand“ und „Noch eine Waage hinzufügen“. |
| Klare Antwort, wenn es nicht geht | Die App sagt in einem Satz, warum: die Waage gehört dir schon, sie gehört einem anderen Konto, sie ist ein Knoten oder ein Slave (wird am Stand angelernt), sie ist noch nicht fertig eingerichtet, der Code stimmt nicht, oder zu viele Versuche (10 Minuten warten). |
| Kamera-Etikett gescannt | Bei einem Kamera-Etikett (C-0001) steht: „Das ist eine Kamera. Sie gehört zu der Waage, an der sie hängt. Hier ist nichts zu tun.“ |
| Gleich das Volk zuordnen | Nach dem Hinzufügen und beim ersten Öffnen eines Stands fragt die App einmal: „Welches Volk steht auf dieser Waage?“ (Waage Nr. 1). „Später“ merkt sich, dass gefragt wurde. |
| Notiz vom Betreiber sehen | Hat der Betreiber beim Einrichten eine Notiz zum Stand geschrieben, steht sie mit 📝 in der Liste der Stände und oben am Stand. |
| Stand ohne Master erkennen | Fehlt einem Stand der Master, steht dort rot: „Kein Master – Ersatz beim Betreiber einrichten lassen oder eine Waage dieses Stands als Master koppeln.“ |

Hinweise: „Waage hinzufügen“ braucht einen Stockwaage-Server ab dem Stand vom 11.11.2026 (Reiter „🆕 Neue Waage“). Der Nachweis vom Etikett wird nicht am Handy gespeichert. Die Kamera-Erkennung (jsQR) wird erst beim Antippen von „📷 Kamera“ aus dem Internet geladen.

Geprüft: alle 267 Tests am PC; Karte im Vorschau-Browser mit einem Teststand (9.11.: 1.896 Felder, 18 Gruppen, Legende, Umschalter, Farben, Handybreite 375 px); am 15.11. im Vorschau-Browser: Version oben, ⚙ Anpassen mit 30 Farbfeldern, Standplätze, „Waage hinzufügen“ mit Eintippen gegen einen nachgemachten Server (Waage geholt, Kamera-Etikett, falsche Eingabe), keine Konsolenfehler. Nicht geprüft: echtes Handy, Scannen eines echten Etiketts mit der Handy-Kamera, echte Waage am echten Server.

## Version 1.5.0 · 09.11.2026 · Stufen, Waldtracht, Karte, Flugradius 3 km
Geänderte Dateien: stufe.js (neu), waldtracht.js (neu), stockwaage.js, satellit.js, ertrag.js, app.js, anpassen.js, zusatz.js, suche.js, sperrzonen.js, fuetter.js, index.html, sw.js, style.css. Stand vor der Änderung: Ordner sicherung-1.4.0 (in Imkerei-sicherungen).

**Karte und Flugradius**

| Wunsch | Umsetzung |
|--------|-----------|
| Die Zoom-Knöpfe der Karte schieben sich beim Rollen über die Menüleiste | Die Karte ist eine eigene Ebene: Beim Rollen verschwinden „+“ und „−“ unter der Kopfzeile. Popups und Beschriftungen liegen weiter über der Karte. |
| Nicht bei jedem Tippen auf die Karte ein neuer Standplatz | Standplätze → Knopf „📍 Auf der Karte setzen“ (neben „+ Standplatz“). Erst danach öffnet ein Tippen auf die Karte das Formular „Standplatz eintragen“; der Knopf ist solange gelb, ein zweiter Druck bricht ab. Ohne den Knopf passiert beim Tippen nichts. „⚠ Sperrzone“ geht wie bisher, es ist immer nur einer der beiden Knöpfe aktiv. |
| Feldangaben am Handy lesbar | Nach 🍯 Potenzial steht unter der Karte eine Zeile: Tippt man ein gelbes Feld an, steht dort z. B. „Winterraps · 2,35 ha · Boden: hoch“. Das angetippte Feld bekommt einen dunklen Rand. |
| Felder genauer sehen | Die Felder haben einen dünnen braunen Rand. Nach 🍯 Potenzial füllt der Flugkreis die Karte. Ab dem näheren Heranzoomen steht in jedem Feld ab 0,5 ha der Name der Kultur (z. B. „Sonnenblumen“, „Hecke“) – nur im sichtbaren Ausschnitt, damit die App flüssig bleibt. |
| Flugradius höchstens 3 km | Das Feld „Flugradius … km“ (Standplätze und ⚙ Anpassen) geht nur noch von 0,5 bis 3 km; eine größere Eingabe wird auf 3 gesetzt. War früher mehr gespeichert, rechnet die App ab jetzt mit 3 km (Kreis, Trachtkarte, Potenzial, Satellit, 🔍 Standplatz suchen). |

**Stufen Normal / Pro / Waage / Max** (gilt für die Funktionen des Stockwaage-Servers – alles, was nur am Handy läuft, bleibt frei)

| Wunsch | Umsetzung |
|--------|-----------|
| Sehen, welche Stufe gilt | Oben neben der Versionsnummer steht klein die Stufe: „Normal“, „Pro bis 3.12.“, „Max bis 8.11.2027“, „Waage“ oder „Max · eigener Server“. Ohne Anmeldung am Stockwaage-Server steht „Normal“. |
| Ohne Internet weiterarbeiten | Die App merkt sich die letzte Stufe vom Server (je Server und Benutzer) und fragt höchstens einmal je Stunde nach. Nach 7 Tagen ohne Antwort zeigt sie „Normal“ – am Handy Gespeichertes bleibt, nur Server-Funktionen sind dann gesperrt. |
| Gesperrte Funktion erkennen statt Fehlermeldung | Braucht eine Funktion eine höhere Stufe, steht ein graues Schloss „🔒 Pro“ bzw. „🔒 Waage“ da (bei „📶 Stand verbinden“, „🔔 Meldungen“, „🗺 Karte“, den Ständen, beim Füttern und beim Satellit). Man bleibt angemeldet. Antippen erklärt die Wege: registrieren (30 Tage Pro zum Probieren), Stockwaage koppeln (1 Jahr Max inklusive), Betreiber fragen. „＋ Waage einrichten“ bleibt immer frei. |
| Eine Seite für Anmelden und meine Stufe | Stockwaage → 👤 Konto & Stufe ersetzt die bisherige Anmelde- und Konto-Seite: Karte „Deine Stufe“ mit „gültig bis …“ und woher sie kommt („Probezeit“, „vom Betreiber gesetzt“, „1 Jahr durch deine Waage“), Knopf „↻ Beim Server nachfragen“, darunter Konto, Passwort ändern, Meine Daten, Konto löschen wie bisher. |
| Selbst ein Konto anlegen | Auf „Konto & Stufe“ die Karte „Registrieren“: Benutzername, E-Mail, Passwort (mindestens 10 Zeichen), zwei Häkchen für Nutzungsbedingungen und Datenschutzerklärung (verlinkt auf die Seiten des Servers). Danach ist man gleich angemeldet mit 30 Tagen Pro. Bei einem Fehler bleiben die Eingaben stehen, nur das Passwort muss neu hinein. |
| Rechtzeitig wissen, wann die Stufe abläuft | 14 Tage vorher steht oben auf der Stockwaage-Seite einmal am Tag eine gelbe Leiste „Deine Stufe Pro läuft am 3.12. ab“. |
| Probezeit beim Satellit | In der Probezeit wertet der Server einen Standplatz aus; bei den übrigen steht „Satellit: In der Probezeit 1 Standplatz – mit Pro alle“. |
| Eigener Server | In „Deine Stufe“ steht „Eigener Server – lizenziert für <Name>“ mit Link „Lizenz“; dort zeigt die App keine Schlösser. Ist der eigene Server noch nicht frei (z. B. „Waage meldet sich nicht“), steht der Text des Servers als gelber Hinweis da. |

**Waldtracht erkennen und bestätigen** (braucht Anmeldung, Freigabe „Satellit“ und Stufe Pro)

| Wunsch | Umsetzung |
|--------|-----------|
| Sehen, ob es eine Waldtracht geben kann | Standplätze → 🍯 Potenzial: Kachel „Waldtracht“ mit Wetter-Ampel („Wetter-Rahmen günstig“, „offen“ oder „ungünstig“) und den fünf Wetter-Punkten als Kreise. Grün wird die Ampel nur, wenn für das Jahr Läuse am Baum eingetragen sind; sonst „Wetter-Rahmen günstig – Läuse am Baum prüfen“. Quelle: GeoSphere Austria (CC BY 4.0). |
| Erkannte Waldtracht sehen | Die Kachel zeigt jede Phase, die die Waagen am Stand erkannt haben: „Waldtracht seit 24.6., bisher 18 kg je Volk (Massentracht)“ bzw. „Waldtracht 24.6.–12.7., 31 kg je Volk“. Zunahmen, die der Satellit erklärt (Raps, Wiesen), stehen klein dabei; bei einer Tracht wie im Vorjahr „evtl. Linde (Vorjahr)“. Zu wenig Nadelwald oder keine Waage am Standplatz: eine Zeile mit dem Grund. |
| Bestätigen, ob es Waldtracht war | Bei jeder Phase drei Knöpfe: „Ja, Waldtracht“, „Nein“, „Andere Tracht“ (fragt nach der Tracht). Die Antwort geht an den Server, er lernt daraus; sie lässt sich bis Jahresende ändern. |
| Nach „Ja“ nichts vergessen | „Ja, Waldtracht“ trägt bei jedem Volk mit Waage am Stand in die Stockkarte „Waldtracht ab 24.06.2026“ ein (ohne Doppel, zählt nicht als Durchsicht) und legt einmal die Aufgabe „Waldhonig prüfen – <Standplatz>“ an. |
| Zementhonig rechtzeitig erkennen | Nehmen zwei Völker an einem Tag stark zu (oder bei Hitze und Trockenheit), steht „Zementhonig-Verdacht seit 28.6. (6,5 kg) – jetzt schleudern prüfen“ mit „Ja, Melezitose“ / „Nein“. |
| Ernte eintragen | Nach „Ja“ öffnet „In Ernte übernehmen“ das Ernte-Formular mit Sorte „Waldhonig“ (bzw. „Melezitosehonig“), Standplatz, heute und kg je Volk × Völker als Vorschlag. Die Menge geht nur mit Freigabe „Ertragsdaten“ an den Server; sonst steht „Freigabe Ertragsdaten nötig“ und die Ernte bleibt am Handy. |
| Läuse und Honigtau festhalten | Standplätze → „🌲 Beobachtung“: Läuse (keine / wenige / viele), Baum, Ameisenstraßen, Honigtau, schwarze Kolonien, Notiz. Bleibt am Handy; nur die Zusammenfassung des Jahres geht an den Server. |
| Ans Läuse-Prüfen erinnert werden | Für Standplätze mit Waage und mindestens 20 % Nadelwald legt die App je Jahr die Aufgabe „Zweige auf Läuse prüfen – <Standplatz>“ zum 25.4. und 10.12. an (je nur einmal). Abschaltbar unter ⚙ Anpassen. |
| Push-Meldungen verstehen | Stockwaage → Meldungen kennt „Waldtracht erkannt“, „Waldtracht zu Ende“ und „Zementhonig-Verdacht“. |
| Wissen, was beim Widerruf bleibt | Die Rückfragen beim Widerrufen von „Satellit“ und „Ertragsdaten“ sagen jetzt, dass die Datensammlung vergröbert (Lage auf 1 km, ohne Name und Konto) bleibt. |

**Satellit (Nachtrag)**

| Wunsch | Umsetzung |
|--------|-----------|
| Weniger Fehlalarme ohne AMA-Liste | Im Jahr ohne AMA-Feldliste vermutet der Server nur noch **Raps**, und nur bei Äckern, die im März schon grün waren (bei Sonnenblume und Phacelia waren fast 9 von 10 Treffern falsch). Neu unter dem Potenzial: ab 1. Mai „Sommerkulturen: … ha – Art erst mit der AMA-Liste“ (zählen mit 0 kg/ha) und ab 1. August „Wintergetreide: … ha“, beide „(Satellit, vermutet)“. |
| Standplatz-Meldung für die Waldtracht | Die App meldet je Standplatz jetzt auch den Waagen-Stand, den Waldanteil, die Beobachtungen des Jahres und die Höhe. Steht dieselbe Waage bei zwei Standplätzen, sagt die Kachel das. |

Hinweise:
- **Nach dem Update neu bestätigen:** Stockwaage → Daten teilen: „Satellit“ hat Fassung 3 (nennt GeoSphere und die Waldtracht-Erkennung), „Ertragsdaten“ Fassung 2. Bis zur neuen Bestätigung steht „Neue Fassung – bitte lesen und neu bestätigen“, und Satellit bzw. Waldtracht ruhen für dein Konto.
- Stufen, Registrieren und Waldtracht brauchen den neuen Stand am Stockwaage-Server. Läuft dort noch der alte, zeigt die App überall „Normal“ ohne Schlösser und die Waldtracht-Kachel meldet den Fehler des Servers.
- Der Server entscheidet über die Stufe, die App zeigt nur an. Ohne Anmeldung („Normal“) bleibt die App wie bisher; beim Abmelden oder wenn eine Stufe abläuft, verschwindet am Handy nichts.
- Abmelden oder Widerruf „Satellit“ löscht am Handy auch die gemerkten Waldtracht-Werte; die Beobachtungen bleiben.
- Die Läuse-Erinnerung braucht die Waldkarte am Handy: einmal Standplätze → 🍯 Potenzial öffnen.

Geprüft: alle 220 App-Tests am PC grün (neu u. a. `test_flugradius.js`, `test_karte_punkte.js`, `test_stufe.js`, `test_konto_stufe.js`, `test_waldtracht_app.js`), Server-Teil 390 Tests. Im Vorschau-Browser mit Test-Servern: Karte (Rollen, Knopf „📍“, Feld antippen, Namen ab Zoom 15), Stufen (Registrieren, Schlösser, Betreiber setzt Stufe, Waage → Max 1 Jahr, Ablauf-Leiste, eigener Server, Waage 61 Tage still), Waldtracht (Kachel, Ampel, Phase, Melezitose, „Ja“ → Stockkarte und Aufgabe, Ernte-Formular Waldhonig, Beobachtung), Handyansicht 375 px ohne seitliches Rollen, keine Konsolenfehler.
Nicht geprüft: echtes Handy; gegen den echten Stockwaage-Server (läuft noch mit dem alten Stand); echte GeoSphere-Daten und eine echte Waldtracht-Saison.

## Version 1.4.0 · 08.11.2026 · Satellit über den Stockwaage-Server, Standplatz suchen
Geänderte Dateien: satellit.js (neu), suche.js (neu), ertrag.js, zusatz.js, stockwaage.js, app.js, index.html, sw.js. Stand vor der Änderung: Ordner sicherung-1.3.0 (in Imkerei-sicherungen).


| Wunsch | Umsetzung |
|--------|-----------|
| Echte Blühzeit statt fester Blütemonate | Standplätze → 🍯 Potenzial: In der Spalte „Blüte“ steht bei Raps, Sonnenblume und Phacelia das Fenster, das der Satellit gesehen hat („24.4.–12.5., Höhepunkt 3.5. ±2“), samt „Satellit“. Ohne Satellitenwerte bleibt es wie bisher. |
| Wissen, wann die Wiesen gemäht wurden | Standplätze → 🍯 Potenzial → Kachel „Satellit“: je Wiesengruppe erster und mittlerer Schnitt und wie viel Prozent der Wiesen an einem Tag schon geschnitten waren. Bei Wolken hilft Radar (Sentinel-1); dann steht „teils Radar“ dabei. |
| Wiesenpotenzial mit der echten Blühdauer | Im Potenzial steht pro Wiesengruppe eine Zeile wie „Wiesen: mittlere Blühdauer 31 Tage statt 61 (Satellit, 4 Jahre) → × 0,51“. Das Potenzial rechnet damit. Der Faktor kommt erst ab 2 abgeschlossenen Jahren; bei 1 Jahr steht „vorläufig … noch nicht eingerechnet“. |
| Raps erkennen, auch wenn die AMA das Jahr noch nicht hat | Im laufenden Jahr fehlt die AMA-Feldliste oft bis in den Sommer. Dann rät der Server aus dem Satellitenbild, welche Äcker gelb blühen, und die Kachel „Satellit“ schreibt „vermutet – die AMA-Felder für <Jahr> fehlen noch“. Mit den Knöpfen „Raps blüht hier“ / „kein Raps“ sagst du es ihm; er lernt daraus. Deine Aussage lässt sich umkehren („… blüht doch hier“). |
| Trachtkarte im Potenzial | Standplätze → 🍯 Potenzial → eigene Kachel „Trachtkarte“ mit Knopf „Trachtkarte laden“ (Flächen auf der Karte und Diagramm). Der Knopf „Trachtkarte“ am Standplatz entfällt. Boden und Wald laden danach nach, ohne die Trachtkarte zu überschreiben. |
| Standplatz finden, bevor ich ihn habe | Standplätze → 🔍 Standplatz suchen: Klick auf die Karte oder Koordinaten eingeben, Flugradius wählen, „Punkt prüfen“. Je Punkt Potenzial, Boden, Wald, Dürre und Trachtkarte; bis zu 3 Punkte stehen in einer Vergleichstabelle. „Als Standplatz anlegen“ öffnet das Formular mit den Koordinaten (den gemeinsamen Flugradius ändert es nur nach Rückfrage). Es wird nichts gespeichert, kein Satellit, keine Anmeldung nötig. |
| Wissen, wie grün es im Flugradius ist | Vegetation & Wetter → Kachel „Grün im Flugradius“: Kurve dieses und des Vorjahres. Bei Meilensteinen mit Raps steht „laut Satellit seit 28.4.“, wenn ein Beginn vorliegt. |
| Satellit nur, wenn ich es erlaube | Stockwaage → Daten teilen → „Satellit“ erlauben. Erst dann meldet die App ihre Standplätze (Koordinaten und Flugradius) an den Server, höchstens einmal je Stunde. Der Text der Freigabe nennt Copernicus und die AMA. Widerruf löscht die Standplätze und alle Satellitenwerte am Server. |
| Datenschutz: keine genaue Lage an Copernicus | Der Server fragt Copernicus nicht mit einem Rechteck um den Standplatz ab, sondern mit einem Rechteck auf einem festen 1-km-Raster. Die Lage ist daraus nur auf etwa 1 km schätzbar. Kostet etwa ein Drittel mehr Rechen-Einheiten bei 3 km Radius. |
| Betreiber: Verbrauch im Blick und sparen können | Stockwaage → Betrieb → Karte „Satellit“ (ohne Koordinaten): Verbrauch des Monats, Stufe (frei / sparen / stopp), Standplätze, letzte Fehler, „Geschichte neu“ je Standplatz (mit Rückfrage), je Konto Grenze der Standplätze und Jahre der Geschichte. Sentinel-1 (Radar) ist standardmäßig vollständig an und lässt sich unter „Sentinel-1 sparen“ einschränken: eine Bahn statt alle, Höchstzahl Bilder je Jahr, Zahl der Jahre, nur Mahdsaison, Bestätigung nur für unscharfe Schnitte. |
| Mahd aus Radar nicht durch Regen oder anderen Blickwinkel täuschen lassen | Der Server vergleicht Radarbilder nur aus derselben Bahn (gleicher Blickwinkel). Eine Mahd nur aus Radar steht zuerst mit „(unsicher)“ da; das nächste wolkenfreie Bild bestätigt sie (Blattgrün gefallen) oder verwirft sie. Fiel vor der Aufnahme viel Regen (≥ 10 mm in 48 h), zählt der Radar-Sprung nicht – Kachel „Satellit“: „1 Radar-Hinweis verworfen (Regen)“. |
| Regen auch von meiner Waage | Regen kommt von Open-Meteo (nur der Mittelpunkt des 1-km-Rasters wird gesendet); steht eine eigene Waage mit Regenmesser höchstens 2 km entfernt (Freigabe „GPS-Standort“), ergänzt sie Open-Meteo – es zählt der größere Wert. Quelle unten: „Regen: Open-Meteo (CC BY 4.0)“. |
| Umbruch erkennen | Bleibt eine Fläche nach einem Schnitt 30 Tage fast ohne Grün, steht in der Kachel „Umbruch erkannt am … (x ha, zählt nicht mehr als …)“ – ab da zählt sie nicht mehr. Schnitte nach dem 31.8. gelten nie als Umbruch. |
| Mahd auch bei Klee, Kleegras, Luzerne, Weidelgras | Kachel „Satellit“ zeigt die Mahd je Gruppe (Klee, Kleegras, Luzerne, Esparsette, Feldfutter (Gräser)). Im Potenzial wirkt ein **Futterfaktor** wie der Wiesenfaktor („Luzerne: mittlere Blühdauer 16 Tage statt 92 (Satellit, 3 Jahre) → × 0,17“). Feldfutter (Gräser) hat keinen Nektar und zählt nicht ins Potenzial. |
| Neuer Freigabetext | Stockwaage → Daten teilen → „Satellit“: Fassung 2 nennt Open-Meteo. Wer die alte Fassung erlaubt hatte, sieht „Neue Fassung – bitte lesen und neu bestätigen“ (oder „Widerrufen“). |

Hinweise:
- Satellitenwerte gibt es nur mit Anmeldung am Stockwaage-Server **und** Freigabe „Satellit“. Ohne beides läuft die App genau wie in 1.3.0 (kein Abruf, keine Kachel, ein kleiner Hinweis „Satellitenwerte gibt es mit Anmeldung am Stockwaage-Server“).
- Die Werte erscheinen erst nach den ersten Nächten. Der Server holt nachts zwischen 1 und 5 Uhr die laufende Saison und danach Nacht für Nacht ein Stück der Geschichte (die letzten 5 abgeschlossenen Saisons). Für einen neuen Standplatz dauert das mehrere Nächte. Der Wiesenfaktor braucht mindestens 2 vollständig geholte Jahre.
- Pro Konto sind 3 Standplätze mit Satellit eingestellt; weitere warten, bis der Betreiber die Grenze erhöht.
- Alle Schwellen (z. B. wie stark der Gelbwert steigen muss, wie stark das Grün beim Mähen fällt) sind Startwerte aus der Literatur. Nach der Saison 2027 werden sie gegen deine Beobachtungen und die Waagen-Daten nachgezogen.
- Obstblüte ist ein Versuch (Kachel „Satellit“ nennt sie „Versuch – noch unbestätigt“) und fließt in nichts ein.
- Ein „kein Raps“ von dir wirkt für den ganzen Standplatz: die Erkennungsschwelle steigt (Beispiel 0,15 → 0,29), das gilt für alle gelben Gruppen. Ob jede Gruppe ihre eigene Schwelle bekommen soll, ist offen (siehe `ARBEITSPUNKTE.md`).
- Verschiebst du einen Standplatz um höchstens 500 m, bleiben die Werte; Randfelder haben dann für frühere Tage keine Daten bis zur nächsten Saison. Bei mehr Verschiebung oder größerem Radius holt der Server die Geschichte neu.
- Der gemeinsame Flugradius gilt weiter für alle Standplätze (an den Server gehen 1–5 km). Ein eigener Radius je Standplatz ist ein späterer Umbau.
- Die Satellitenwerte kommen vom Server, die Felder von der AMA (INVEKOS, CC BY 4.0) und die Bilder von Copernicus (Sentinel-2, bei Bedarf Sentinel-1). Die Quellenangabe steht unter dem Potenzial.

Geprüft: automatisch (7.11.2026) – Server-Tests 150 von 150 bestanden (vorher 42); alle 19 App-Testdateien ohne Fehler (u. a. Potenzial mit Wiesenfaktor, Satellit-Kachel, Standplatz suchen ohne Speichern, Betrieb-Karte, Freigabe und Widerruf); Syntaxprüfung der geänderten App-Dateien ohne Fehler. Alles mit einer nachgebauten Copernicus-Attrappe, nicht mit dem echten Dienst.
Browser-Prüfung (7.11.2026, Vorschau mit Test-Server und Copernicus-/AMA-Attrappe): Anmelden, Freigabe „Satellit“ erlauben und widerrufen, Standplatz anlegen und an den Server melden, 🍯 Potenzial mit Raps-Fenster „vermutet“, Wiesenfaktor × 0,39, Mahd „teils Radar“, Knöpfe „kein Raps“ / „Raps blüht doch hier“ / „von dir bestätigt“, Trachtkarte in eigener Kachel (Boden und Wald überschreiben sie nicht), Vegetation & Wetter mit „Grün im Flugradius“ und „laut Satellit seit 12.4.“, 🔍 Standplatz suchen mit 2 Punkten (Eingabe und Kartenklick), Vergleichstabelle, „Als Standplatz anlegen“ ohne Speichern, Server nicht erreichbar → zwischengespeicherte Auswertung, Abmelden → Hinweis einmal, Widerruf → Kachel weg und am Server alles gelöscht, Betrieb → Satellit mit Verbrauch und „Sentinel-1 sparen“ ohne Koordinaten, Handyansicht ohne seitliches Rollen. Dabei geändert: Hinweistext nennt jetzt auch die Freigabe „Satellit“ (Stockwaage → Daten teilen).
Browser-Prüfung Nachtrag 8a/8b (7.11.2026): Freigabetext Fassung 2, Futterfaktoren Luzerne/Kleegras, „Radar-Hinweis verworfen (Regen)“, Umbruch Kleegras, Feldfutter „(unsicher)“, Quelle Open-Meteo, Handyansicht.
Echtlauf am echten Copernicus-Dienst (8.11.2026, mit deinem Zugang): Katalog brauchte eine andere Antwortart (Fehler 406, am Server behoben, 151 Server-Tests); Bild für 1 km = 303 × 301 Pixel, 0,58 Rechen-Einheiten, der eigene Bildleser liest es (Grünwert 0,595 am 28.4.2025, plausibel); Sentinel-1-Feldnamen stimmen (Bahnen alle 6 Tage). Server läuft neu und ist über Tailscale Funnel erreichbar.
Nicht geprüft: echtes Handy; Probelauf mit deinem echten Standplatz über mehrere Nächte (kommt jetzt nach dem Update); Genauigkeit der Erkennung (zeigt sich erst nach einer Saison).

## Version 1.3.0 · 05.11.2026 · Wetter, Boden und Wald; Füttern und mehr Stockwaage
Geänderte Dateien: app.js, arbeit.js, ertrag.js, fachlogik.js, stockwaage.js, index.html, sw.js, quellen.js (neu), fuetter.js (neu). Unverändert: zusatz.js, rechnung.js, verkauf.js, sperrzonen.js, anpassen.js, style.css, Manifest. Stand vor der Änderung: Ordner sicherung-1.2.0 (in Imkerei-sicherungen).

| Wunsch | Umsetzung |
|--------|-----------|
| Genauere Wärmesumme für den eigenen Ort | Vegetation & Wetter: Die Grünlandtemperatursumme kommt jetzt aus den GeoSphere-Wetterdaten im 1-km-Raster. Unter der Zahl steht, woher sie kommt („Wärmesumme: GeoSphere 1 km“, sonst „Open-Meteo“). Steht eine Stockwaage mit Wettereinheit am Stand, wird die Wärmesumme mit den gemessenen Temperaturen abgeglichen („mit Stationsabgleich +0,8 °C“). |
| Wissen, wann die Bienen fliegen – bester Tag für die Durchsicht | Vegetation & Wetter → Flugwetter – 7 Tage: Für heute und die nächsten 1–2 Tage steht in der Kachel, von wann bis wann Flugwetter ist („10–16 Uhr · 6 Flugstunden“ oder „keine Flugstunden“). In „Wichtige Arbeiten im Jahreslauf“ nennt die App bei einer fälligen Durchsicht den besten Tag mit Uhrzeit („Freitag, 10–15 Uhr gut, 17 °C“). Für die Ameisensäure-Behandlung werden zu starke Böen ausgeschlossen. |
| Werte vom Stand nutzen, wenn eine Waage dort steht | Übersicht → Wetter am Stand: Mit Stockwaage steht „Flugwetter jetzt“ mit den gemessenen Werten (Temperatur, Wind, Regen) und eine Warnung „Wetterumschwung, Durchsicht heute früh erledigen“, wenn der Luftdruck in 3 Stunden um mehr als 3 hPa fällt. Ohne Waage bleibt die Kachel wie bisher („Flugwetter heute“). |
| Trockenheit besser einschätzen | Standplätze → 🍯 Potenzial: Der Nektarfaktor kommt jetzt aus dem Dürreindex SPEI von GeoSphere („Dürreindex SPEI 90 Tage: −2,2 (extrem trocken) → Nektarfaktor 0,46“, dazu 30 und 365 Tage). Für vergangene Jahre gilt der Stand Ende August. Ist der Dienst nicht erreichbar, rechnet die App wie bisher mit dem Niederschlag. |
| Boden berücksichtigen | Standplätze → 🍯 Potenzial: Nach den Feldern lädt die App die Bodenkarte (eBOD) nach („Bodenkarte wird geladen …“), dann steht dort „Boden-Wasserspeicher im Flugradius: 63 % gering, 33 % mittel, 4 % hoch“. In trockenen Jahren zählen Flächen mit wenig Wasserspeicher weniger, gut speichernde Böden mehr. Auf der Karte zeigt jede gelbe Fläche im Hinweisfeld (Maus darüber bzw. antippen) auch „Boden: gering/mittel/hoch“. |
| Wald und Hecken im Flugradius | Standplätze → 🍯 Potenzial: Nach etwa 20 Sekunden erscheint der Waldanteil („Wald im Flugradius: 27 %, davon 80 % Nadelwald – Waldtracht (Honigtau) möglich, nicht vorhersagbar“). Hecken, Feldgehölze und Landschaftselemente aus den AMA-Daten zählen jetzt als eigene Tracht „Hecken und Feldgehölze“; Hutweiden, Almweiden, Dauerweiden und Grünlandbrachen werden über die AMA-Nummern sicher zugeordnet. |
| Quellen nennen | Vegetation & Wetter und 🍯 Potenzial nennen unten alle Datenquellen mit Lizenz. |
| Futtermenge mitzählen, Rest bis zum Wintervorrat | Volk → Stockkarte: Fütterungen je Volk (kg, Zuckerwasser 3:2 / 1:1 / Fertigfutter), der Zucker geht aus dem Lager ab. Die Stockkarte zeigt, wie viel bis zum Ziel der Saison (1.7.–30.6., Standard 15 kg Zucker, je Volk änderbar) noch fehlt. |
| Ganzen Stand auf einmal füttern | Stockwaage → Stand → 🍯 Füttern: Menge je Volk vorbuchen (Vorschlag = Rest), Futtergeschirr abziehbar, kurzer Messtakt. Ohne Erkennung: Knopf „Fertig gefüttert“ verengt die Fluglöcher; mit Erkennung bemerkt die Waage die Fütterung selbst. Die gemessenen Mengen erscheinen vor dem Buchen zur Prüfung. |
| Flugloch-Schieber steuern | Stockwaage → Stand: Karte „Flugloch-Schieber“ mit „Wieder öffnen“ und „Jetzt verengen“; nach dem Füttern wird verengt (Einstellung unter Kameras und Schwarmvorhersage). |
| Arbeitszeit und Besuch am Stand verbinden, NFC-Aufkleber | Arbeitszeit-Uhr am Standplatz mit Waage startet einen Besuch (Waage still, keine Meldungen); mit dem NFC-Aufkleber am Stand beginnt der Besuch auch ohne App, die Arbeitszeit wird danach gebucht. Karte „NFC-Aufkleber“ zum Beschreiben. |
| Mehr aus dem Gewicht lesen | Stockwaage → Stand: Tracht je Tag, Rangliste der Völker, Jahresvergleich (auf Knopf), Akku und Funk, Ernte-Hinweis mit Aufgabe „Ernte prüfen“; in der Durchsicht der Kurztext der Waage („→ in die Notiz“). |
| Meldungen und Zusammenfassung | 🔔 Meldungen: Push ein/aus und Zeitplan der Zusammenfassung (Hauptsaison täglich, sonst wöchentlich); Hinweise der Erweiterungen wahlweise gesammelt, Alarme immer sofort. |
| Sensor-Erweiterungen, Zählleiste, Rähmchen-Modul | Volk → Erweiterungen (nur vorhandene), Gewicht ohne Futter, Flugzähler zuordnen, Zählleiste (Gassen, Sonne im Sensor, gestörte Gassen), Karten „Rähmchen-Modul“ und „Wabe entlang“. |
| Steht die Waage gerade? | Stockwaage → Stand: Karte „Steht die Waage waagrecht?“, beim Volk „Lage der Waage“ mit Knopf „Jetzt ist sie waagrecht“. |
| Wetter der Waage, Diebstahl, Befehle | Wetterkachel mit Böe, Luftdruck und Tendenz; „📍 Karte“ bei einem Diebstahl-Alarm mit GNSS-Position; abgelaufene Befehle („Waage nicht erreicht“) am Stand; Anleitung „Waage einrichten“ um Master/Slave ergänzt; Bluetooth-Abholung verschlüsselt. |

Hinweise: Alle neuen Quellen sind freiwillig – fällt eine aus, rechnet die App wie bisher (Open-Meteo, Niederschlag, ohne Boden, ohne Wald). Fragt die App GeoSphere zu oft oder ist es nicht erreichbar, wartet sie eine Stunde, bevor sie es wieder versucht. Die Adresse der Bodenkarte (eBOD) ist nicht offiziell beschrieben und kann sich ändern; dann fehlt nur die Bodenzeile. Die Waldtracht (Honigtau) lässt sich nicht vorhersagen – der Waldanteil dient nur zur Einordnung und ist im Potenzial nicht eingerechnet. Der Stationsabgleich der Wärmesumme funktioniert erst, wenn der Stockwaage-Server die Tageswerte liefert (Abfrage `wetter-tage`, noch nicht gebaut). Die Meldungen im Hintergrund (Benachrichtigungen) rechnen weiter mit Open-Meteo. Die AMA liefert höchstens 100 Felder je Abruf und die App holt höchstens 60 Seiten – bei sehr großem Flugradius kann das zu wenig sein. Die Stockwaage-Teile brauchen einen angemeldeten Stockwaage-Server; ohne ihn bleibt alles andere wie bisher.

Geprüft: alle Logik-Tests in Node (10 Testdateien, alle bestanden, darunter ein Test, der alle Dateien der App gemeinsam lädt), Syntax der geänderten Dateien. Im Vorschau-Browser mit dem fertigen Stand: App startet ohne Fehler, Standplatz über die Knöpfe angelegt, Vegetation & Wetter mit „Wärmesumme: GeoSphere 1 km“, 🍯 Potenzial mit Dürreindex-, Boden- und Waldzeile (nach gut 20 Sekunden). Davor ausführlich (mit einem Zwischenstand): Standplatz Ternitz angelegt, Vegetation & Wetter mit „Wärmesumme: GeoSphere 1 km“ und Flugstunden in den ersten zwei Tageskacheln, 🍯 Potenzial mit SPEI-, Boden- und Waldzeile, Hecken in der Tabelle, „Boden: …“ im Tooltip, Jahreswechsel während des Ladens (keine Zeile vom alten Jahr), Übersicht-Kachel wie bisher, Ausfall GeoSphere (zurück auf Open-Meteo und Niederschlag) und Ausfall aller Dienste (bisherige Meldungen), Handyansicht ohne seitliches Rollen. Nachlauf nach dem Gesamt-Review (4.11.): alle 10 Testdateien wieder bestanden (neue Tests für Trachtkarte gegen nachgeladenen Boden/Wald, Übersicht ohne Antwort der Waage, 4-s-Frist für den Stationsabgleich, Boden-Kachel 404, Ladeanzeige der Felder, Waldsatz nur mit Wald). Im Vorschau-Browser mit Standplatz mit Waage und nicht erreichbarem Server: Übersicht-Kachel nach 4,1 s statt bis zu 20 s (mit Zwischenspeicher sofort), 🍯 Potenzial mit Boden-/Waldzeile, danach Trachtkarte angetippt: sie blieb 40 s stehen, der nachgeladene Boden hat sie nicht ersetzt. Nicht geprüft: echtes Handy, echte Waage mit Wettereinheit („Flugwetter jetzt“, Luftdruck-Warnung, Stationsabgleich), Server-Abfrage `wetter-tage`, Empfehlung „… Uhr gut“ in „Wichtige Arbeiten“ bei wirklich fälliger Durchsicht (im November keine fällig; nur die Rechnung dahinter mit Beispielwerten geprüft), Hintergrundmeldungen. Stockwaage-Teile (Füttern, Flugloch, Besuche/NFC, Auswertungen, Meldungen, Lage): je im Vorschau-Browser mit Test-Server bzw. Server-Attrappe beim Bau (29.–30.10.); nicht mit echter Waage, nicht mit echtem NFC-Aufkleber, Push nicht am Gerät.

## Version 1.2.0 · 26.10.2026 · Stockwaage
Geänderte Dateien: app.js, arbeit.js, ertrag.js, index.html, style.css, sw.js, stockwaage.js (neu). Unverändert: fachlogik.js, zusatz.js, rechnung.js, verkauf.js, sperrzonen.js, anpassen.js, Manifest. Stand vor der Änderung: Ordner sicherung-1.1.0 (in Imkerei-sicherungen).

| Wunsch | Umsetzung |
|--------|-----------|
| Stockwaage in der App: Waage einrichten und Stand verbinden | Neuer Menüpunkt **Stockwaage**. Anmelden mit Server-Adresse, Benutzername und Passwort. „＋ Waage einrichten“ holt den Kopplungscode und führt durch das Einrichtungs-WLAN der Waage; „📶 Stand verbinden“ zeigt, wie der Abgleich über den Handy-Hotspot vorangeht, oder holt die Daten über Bluetooth ab. |
| Gewicht und Werte je Stand und Volk sehen | Stockwaage → Stand: Gesamtgewicht, Zunahme heute, Temperatur, Akku, Wetter; Tabelle der Völker mit Gewicht, Tageszunahme, Innentemperatur, Varroa. 📈 zeigt den Verlauf je Volk. Waagen-Nummer und Volk der Stockführung werden zugeordnet; die Stockkarte eines Volks zeigt dann die Waage. |
| Ereignisse, Videos, Meldungen | Ereignisse der letzten Tage (Schwarm, Räuberei, Eingriff …) mit ▶ für die Videos der Übersichts- und Fluglochkamera, „in die Stockführung übernehmen“. 🔔 Meldungen schaltet Push-Nachrichten fürs Handy ein. |
| Waage aus der App einstellen | Befehle: Bearbeitung 2 h (ruhig stellen beim Arbeiten), Mess- und Sendetakt (mit Grenze der Sendezeit), Kameras, Varroa-Aufnahme (Serie oder durchgehend), Schwarmvorhersage (Empfindlichkeit, Dauerbetrieb), Waage kalibrieren mit Prüfgewicht (⚖). Startet die Arbeitszeit-Uhr an einem Standplatz mit Waage, geht der Stand selbst in den Bearbeitungsmodus. |
| Firmware nur nach Start aus der App | Stand → Firmware: „Übernehmen“ stellt eine Version nur bereit, erst **▶ Update starten** spielt sie ein – egal ob die Waage über LoRaWAN, Modem, WLAN oder Hotspot verbunden ist. Anzeige: bereitgestellt / gestartet / beim Master angekommen. |
| Trachtpotenzial mit echten Messwerten | Standplätze → 🍯 Potenzial zeigt bei einem Standplatz mit Waage die gemessene Zunahme dazu. |
| Server für mehrere Imker, Daten teilen, Karte | Eigene Konten je Imker. **🔒 Daten teilen**: einzelne Freigaben (Trainingsdaten, Ertrag, Sensordaten, Standort, Karte), jede mit Häkchen „gelesen und einverstanden“ und jederzeit widerrufbar. **🗺 Karte**: Stände anderer Teilnehmer, nur ungefähr (einige hundert Meter verschoben) mit vereinfachten Werten. **👤 Konto**: Passwort ändern, eigene Daten herunterladen, Konto löschen. **🛠 Betrieb** (nur Betreiber): Konten anlegen/sperren/löschen, Karte und Unschärfe, Auswertung, Angaben für die Datenschutzerklärung, Nachweise gelöschter Konten. Link zur Datenschutzerklärung bei der Anmeldung. |

Hinweise: Ohne Stockwaage-Server bleibt der Menüpunkt bei der Anmeldung stehen – alles andere in der App funktioniert wie bisher. Die Anmeldung zum Server wird nicht mit der Datensicherung gespeichert, sondern nur im Browser des Handys. Die Waagen-Zuordnung der Völker und Standplätze ist Teil der Imkerei-Daten.

Geprüft: Syntax aller Dateien. Im Vorschau-Browser gegen einen Test-Server: Anmeldung mit Benutzername, Daten teilen (Häkchen, Erlauben, Standort und Ertrag übertragen), Karte mit verschobenem Stand, Betrieb (Konto anlegen, sperren, Karte einstellen, Auswertung), Firmware-Karte mit „Update starten“, Handyansicht ohne seitliches Rollen. Nicht geprüft: am echten Handy, mit echten Waagen (gibt es noch nicht), Push-Meldungen und Bluetooth-Abholung am Gerät.

## Version 1.1.0 · 15.10.2026 · Sperrzonen und Völkerdichte
Geänderte Dateien: app.js, ertrag.js, anpassen.js, index.html, sw.js, sperrzonen.js (neu). Unverändert: fachlogik.js, zusatz.js, rechnung.js, verkauf.js, arbeit.js, style.css, Manifest. Stand vor der Änderung: Ordner sicherung-1.0.0 (in Imkerei-sicherungen).

| Wunsch | Umsetzung |
|--------|-----------|
| Bestehende Bienenstände im Umkreis berücksichtigen (VIS-Daten sind nicht öffentlich) – ja zur Völkerdichte | Standplätze → 🍯 Potenzial: Das Potenzial wird jetzt auf alle Völker im Flugradius aufgeteilt. Geschätzt mit 5,4 Völkern je km² (Österreich-Schnitt), bei 3 km rund 153 Völker. Die echte Zahl, z. B. von der Ortsgruppe, lässt sich direkt in der Kachel eintragen; die Dichte unter ⚙ Anpassen. |
| Aktuelle Sperrzonen anzeigen | Standplätze → ⚠ Sperrzone → auf der Karte den Ausbruchsort antippen, Radius (3 km vorbelegt), Datum, Geschäftszahl und Link eintragen. Aktive Zonen sind rote Kreise auf der Karte. Liegt ein eigener Standplatz darin, steht eine rote Warnung in der Übersicht und über der Karte; beim Umstellen eines Volkes in eine Zone oder aus einer Zone fragt die App nach. Liste mit „Aufgehoben“-Knopf und Links zu den Listen der Landesverbände (OÖ, Tirol, Kärnten) und zum VIS. |

Hinweise: Eine öffentliche Datenquelle für Sperrzonen gibt es nicht – die Bezirkshauptmannschaften erlassen sie per Verordnung, die Landesverbände führen Listen ohne Koordinaten. Deshalb werden die Zonen selbst eingetragen. Einzelne Bienenstände anderer Imker sind nicht öffentlich (VIS, Datenschutz).

Geändertes Verhalten: Die Kachel „je Volk“ im Trachtpotenzial zeigt jetzt den Anteil bei allen Völkern im Umkreis statt nur bei den eigenen. Fehlen Wetterdaten länger als 20 Sekunden, rechnet die App ohne Trockenheitsfaktor weiter.

Geprüft: Syntax aller Dateien. Im Vorschau-Browser: Sperrzone über den Knopf und Klick auf die Karte eingetragen (Koordinaten, 3 km und Datum vorbelegt), roter Kreis, Warnung über der Karte und in der Übersicht, Rückfrage beim Umstellen verhindert die Wanderung, „Aufgehoben“ beendet die Warnung noch am selben Tag. Trachtpotenzial mit echten Daten: 153 geschätzte Völker → 8–41 kg je Volk, eigene Angabe 60 → 21–105 kg, Leeren kehrt zur Schätzung zurück, ohne die Felder neu zu laden. Nicht geprüft: am echten Handy.

## Version 1.0.0 · 15.10.2026 · Trachtpotenzial, Anpassen, Arbeitszeit, Flugradius, Versionsnummer
Geänderte Dateien: app.js, zusatz.js, rechnung.js, index.html, sw.js, style.css, arbeit.js (neu), anpassen.js (neu), ertrag.js (neu), CHANGELOG.md (neu). Unverändert: fachlogik.js, verkauf.js, Manifest. Stand vor der Änderung: Ordner sicherung-imkerei-v6 (in Imkerei-sicherungen).

| Wunsch | Umsetzung |
|--------|-----------|
| Bei „update“ soll die Version hochgezählt und vorher der alte Stand gesichert werden | Die App trägt jetzt eine Versionsnummer, sichtbar oben neben „Imkerei“. Vor jedem Update wird der Stand, der gerade online ist, nach `Claud_Work/Imkerei-sicherungen/sicherung-<alte Version>` kopiert. |
| Flugradius in der Karte selbst verändern | Standplätze → Feld „Flugradius … km“ über der Karte (0,5 bis 10 km). Die Kreise und die Trachtkarte rechnen mit diesem Radius, auch die Hektar-Angaben. Auch unter ⚙ Anpassen einstellbar. |
| Die App selbst anpassen: Schnellauswahl oben, Reihenfolge, was angezeigt wird, was in welcher Kategorie steht | Neuer Menüpunkt ⚙ Anpassen: Menü oben und Übersicht mit Häkchen ein-/ausblenden und mit ▲▼ sortieren (Daten und Anpassen bleiben immer sichtbar). Für die Übersicht gibt es zusätzlich Kacheln für volle Gläser, Einnahmen, Arbeitszeit und Lagerwert. Eigene Listen für Lager-Kategorien, Finanz-Kategorien, Honigsorten, Behandlungsmittel und Tätigkeiten: hinzufügen, umbenennen (gespeicherte Einträge ziehen mit), löschen (Lagerartikel kommen nach „Sonstiges“), sortieren. Das Lager zeigt die Kategorien in dieser Reihenfolge. |
| Auf Ertrags- bzw. Potenzialkarten zurückgreifen und daraus einen möglichen Honigertrag ableiten – mit dem Wetter der letzten Zeit (z. B. ein halbes Jahr trocken) | Standplätze → „🍯 Potenzial“: Die App holt alle Felder im Flugradius aus den Felddaten der AMA (INVEKOS, 2015 bis heute, Jahr oben wählbar), markiert die Trachtflächen gelb auf der Karte und rechnet Fläche × Honig-Richtwert je Hektar. Dazu der Niederschlag der letzten 6 Monate gegenüber dem Mittel der 10 Jahre davor (bei früheren Jahren März bis August) als Nektarfaktor: 100 % Regen = 1,0, die Hälfte = 0,65. Ergebnis als Spanne für den Flugradius und je Volk am Stand. Sind Honigernten mit diesem Standplatz eingetragen, vergleicht die App sie mit dem Potenzial des Jahres und schätzt daraus den Ertrag „nach deiner Erfahrung“. Die Richtwerte je Kultur lassen sich unter ⚙ Anpassen ändern. |
| Arbeitszeit am Stand mit Start und Ende erfassen, mit Stundenlohn | Start über die Übersicht, über ⏱ Start beim Standplatz oder unter Arbeitszeit. Solange sie läuft, steht oben eine orange Leiste mit der Zeit; „■ Beenden“ öffnet die Buchung mit Beginn, Ende, Pause, Tätigkeit, Volk und Notiz. Neuer Menüpunkt Arbeitszeit: Stunden je Jahr, je Volk, nach Standplatz und Tätigkeit, Stundenlohn und Wert der Arbeit. Unter Finanzen zusätzlich „Ergebnis inkl. Arbeitszeit“ und „Kosten je kg Honig inkl. Arbeit“. |

Hinweise: Das Trachtpotenzial ist die Menge, die die Felder bestenfalls liefern – die Richtwerte sind Faustzahlen und schwanken stark; was die Völker selbst brauchen und was fremde Völker holen, ist nicht abgezogen. Brauchbar wird die Schätzung erst mit dem Abgleich eigener Ernten. Wald (Honigtau), Gärten und Straßenbäume sind nicht enthalten. Die Felder eines Jahres veröffentlicht die AMA erst ab dem Sommer; braucht Internet. Die Arbeitszeit ist kein Geldfluss und erscheint nicht als Ausgabe. Der Stundenlohn wird mit jedem neuen Eintrag gespeichert; Einträge ohne Stundenlohn rechnen mit dem aktuellen. Die Zeitmessung läuft weiter, auch wenn die App geschlossen wird. Anpassungen gelten je Gerät und sind in der Daten-Sicherung enthalten.

Geändertes Verhalten: Die Trachtkarte steht nicht mehr im Feld „Trachtangebot“ – dort stand nach dem Erstellen einer Trachtkarte „[object Object]“ und ein eingetragener Text ging verloren. Vorhandene Trachtkarten werden beim Öffnen übernommen.

Geprüft: Syntax aller Dateien, Versionsnummer in app.js und sw.js gleich, App lädt im Vorschau-Browser mit „v1.0.0“ im Kopf. Im Vorschau-Browser: Übernahme einer alten Trachtkarte, Flugradius 5 km (Kreis 5000 m, Grenzen 0,5/10 km), echte Trachtkarte mit 5 km (OpenStreetMap, 19 s), Zeitmessung über ⏱ am Standplatz und Beenden mit Pause (75 − 10 = 65 min, 16,25 € bei 15 €/h, auch unter Finanzen), Menü ausblenden und umsortieren, Übersicht-Kacheln an/aus und Reihenfolge, Kategorie anlegen/umbenennen/löschen mit Lagerartikeln, Handyansicht 375 px, keine Konsolenfehler. Trachtpotenzial mit echten Daten für einen Standplatz bei St. Pölten (3 km): 2026 → 331 Trachtflächen in 7 s, Niederschlag 58 % des Mittels → Faktor 0,71, 1.259–6.290 kg; 2025 → Faktor 1,07, Abgleich mit einer Test-Ernte; Richtwerte unter Anpassen ändern; Zuordnung der Kulturarten stichprobenartig. Nicht geprüft: am echten Handy, Zeitmessung über mehrere Stunden mit geschlossener App, Trachtpotenzial bei 10 km Flugradius und in Gegenden mit viel Grünland.

## Frühere Stände (vor Einführung der Versionsnummern)

- **14.10.2026** · Rechnung erfassen (PDF oder Foto, Positionen erkennen, Zugang ins Lager, Ausgabe in Finanzen), Menüpunkt Verkauf mit Abfüllung (Honig, leere Gläser, Deckel, Etiketten → volle Gläser) und Verkauf (Gläser vom Lager, Einnahme „Honigverkauf“), Mindestbestand und Verkaufspreis je Sorte, Ernte bucht als loser Honig ins Lager. Zwischenspeicher imkerei-v6.
- **12.10.2026** · Finanzen mit Investitionen und Abschreibung, Bestandsbuch als PDF, Trachtkarte im 3-km-Flugradius, eigene Blühbeobachtungen, Verlaufskurven je Volk, Spracheingabe bei der Durchsicht.
- **12.10.2026** · VIS-Erinnerung mit Link, Bestätigung und täglicher Wiederholung.
- **12.10.2026** · Flachzargen, Arbeiten im Jahreslauf je Beutentyp, Vorschläge aus dem Wetter, Benachrichtigungen.
- **12.10.2026** · Erste Fassung: Stockführung, Lager, Standplätze, Vegetation und Varroa-Zähler.
