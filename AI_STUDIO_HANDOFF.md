# Übergabe an Google AI Studio – Vogelbuch

Stand: 16. Dezember 2026

## 1. Projekt und Einstieg

- Projekt: **Vogelbuch – Mein Vogelsammelbuch**
- GitHub-Repository: https://github.com/Mo121307/Kamera-1.0
- Produktive/öffentliche GitHub-Pages-Adresse: https://mo121307.github.io/Kamera-1.0/
- Arbeitsbranch: `main`
- Aktueller bekannter Ausgangscommit vor dieser Übergabedatei: `004f16431a00c7bd01b2e1ba0ed28dac38ea5411`
- Primäre Sprache und Oberfläche: Deutsch
- Zielgeräte: Smartphones zuerst, danach Tablet/Desktop
- Technische Basis: Vanilla HTML, CSS und JavaScript; statische PWA ohne Build-Schritt und ohne npm-Abhängigkeiten.

**Wichtig:** Das Repository ist die maßgebliche Quelle. Die GitHub-Pages-Seite ist nur die veröffentlichte Web-App. Nicht aus dem Live-Frontend nachbauen, wenn der Quellcode im Repository vorhanden ist.

## 2. Import in Google AI Studio

1. Öffne https://aistudio.google.com/ und wechsle in **Build**.
2. Öffne im Eingabebereich das **Plus / Add files**-Menü.
3. Wähle **Import from GitHub**.
4. Verbinde GitHub und erlaube den Zugriff auf das Repository `Mo121307/Kamera-1.0` (bei privatem Repository muss es in den freigegebenen Repositories enthalten sein).
5. Importiere das bestehende Repository, nicht ein leeres Starterprojekt.
6. Warte, bis AI Studio die Dateien geladen und die Vorschau gestartet hat.
7. Öffne die Code-Ansicht und prüfe, ob die bestehenden Dateien und Ordner vollständig vorhanden sind, bevor du Änderungen beauftragst.
8. Füge den Auftrag aus Abschnitt 8 als erste Nachricht in Build ein.

AI Studio Build kann bestehende GitHub-Projekte importieren und später über die GitHub-Einstellungen synchronisieren. Prüfe vor jedem Push die angezeigte Dateiliste und den Diff. Behalte GitHub als maßgebliche Versionshistorie.

## 3. Was die App bereits ist

Ein mobiles, digitales Vogelsammelalbum mit:

- Kamera, Fotoarchiv und automatischer Bild-Artbestimmung.
- Sammelalbum mit **104 kuratierten Arten** aus Garten, Wald, Offenland und Gewässern.
- Artkarten, Steckbriefen, Lebensraum-/Nahrungsinformationen, Erkennungsmerkmalen und Naturtipps.
- Automatischer Ergänzung weiterer erkannter Arten über die iNaturalist-Taxonomie; unsichere Vorschläge bleiben überprüfbar.
- Lokaler Bildklassifikation im Browser über ONNX Runtime Web und ein Vogelbildmodell. Laut Projekt-README: 964 Vogelklassen plus Hintergrund. Das Modell ist kein allwissender Artenerkenner.
- Mehreren Bildausschnitten/Detailkacheln zur Prüfung kleiner oder nicht mittig sitzender Vögel.
- Optionalem COCO-SSD/MobileNet-V2-Live-Detektor für die allgemeine Klasse „bird“; er lokalisiert Vögel, bestimmt aber nicht selbst die Art.
- Fotoqualitätsbewertung, Serienbildvergleich, Autofokus-/Belichtungswartezeiten und automatischem Zoom innerhalb der Gerätefähigkeiten.
- Optionalem, ausdrücklich freizugebendem grobem Standortprofil für regionale/saisonale Hinweise.
- Lokal gespeicherten Korrekturbeispielen; das ist kein echtes Retraining der Modellgewichte.
- Fotoarchiv, manueller Sichtung, Notizen, Profil, Fortschritt, Abzeichen und NABU-Hilfen.
- Vogelstimmen-Verweisen zu BirdNET Live und einer Browserdemo; Bild- und Audioerkennung sind getrennte Systeme.
- PWA-Manifest, Service Worker und begrenzter Offline-Unterstützung.
- Backup-/Restore-Funktion für lokale Nutzerdaten.

## 4. Architektur und wichtige Dateien

- `index.html`: Hauptoberfläche, Kamera-/Aufnahmelogik, Navigation, lokale Datenhaltung, Dialoge und Interaktionen.
- `album.js`: Artenkarten, Album-/Sammelbuchdarstellung, Illustrationserzeugung und lokale PNG-Erzeugung.
- `vogelerkennung.js`: ONNX-Bildklassifikation, Ausschnitte, Rangfolge und weiche Regions-/Saisonhinweise.
- `vogeldetektor.js`: optionaler Live-Objektdetektor für Vogelpositionen.
- `album.css`, `familie.css`, `design.css`, `vogelbuch-revolut.css`: Layout und visuelles Design.
- `sw.js`: Offline-/Runtime-/Bildcache; Cache- und Asset-Versionen müssen bei Änderungen konsistent bleiben.
- `manifest.json`: PWA-Name, Icons, Start-URL und Anzeigeeinstellungen.
- `assets/`: Vogelabbildungen (PNG und WebP).
- `img/`: App-Symbole und UI-Grafiken.
- `scripts/check_app.mjs`: automatisierte Qualitätsprüfung für Artenkatalog, Assets, IDs, Skripte, Manifest, Cache-Versionen und Daten-Schema.
- `README.md`: bisherige Bedienungs-, Architektur- und Einschränkungsdokumentation.

Das Projekt hat aktuell keinen `package.json`-Buildprozess und keine npm-Abhängigkeiten. Die Seite lädt ihre eigenen Dateien relativ, damit sie unter einer GitHub-Pages-Projektadresse funktioniert. Ein automatischer Umbau in React/Vite/Next.js wäre eine Architekturänderung und ist ausdrücklich nicht gewünscht, solange sie nicht technisch zwingend und vorher begründet ist.

## 5. Nutzerfotos, Daten und Datenschutz – unbedingt bewahren

- Fotos, Sichtungen und Einstellungen werden lokal im Browser gespeichert (IndexedDB/localStorage).
- Die Sicherungsfunktion ist für Geräte-/Origin-Wechsel wichtig. Backup-Dateiformat und bestehende Speicherschlüssel müssen kompatibel bleiben.
- GitHub Pages, AI-Studio-Vorschau, Cloud-Run-Domain und lokale Entwicklungsadresse sind unterschiedliche Website-Ursprünge. Browserdaten werden zwischen diesen Ursprüngen **nicht automatisch geteilt**.
- Vor Wechsel oder Migration: in der alten App **Sicherung speichern**, in der neuen App **Sicherung laden**. Niemals stillschweigend vorhandene Daten überschreiben oder löschen.
- Die Bildklassifikation läuft lokal im Browser. Nutzerfotos dürfen nicht ungefragt an Gemini, iNaturalist, Wikimedia oder andere Dienste übertragen werden.
- Für die iNaturalist-Taxonomie wird nur der wissenschaftliche Name/Taxonbezug angefragt, nicht das Foto.
- Standort nur nach ausdrücklicher Nutzeraktion und klarer Erklärung anfordern. So wenig genau wie möglich speichern; das vorhandene grobe Profil nicht durch permanentes GPS-Tracking ersetzen.
- Keine API-Schlüssel, Zugangsdaten oder privaten Tokens im Frontend, in GitHub oder in öffentlichen Dateien hinterlegen.

## 6. Kamera- und Erkennungsgrenzen – nicht falsch versprechen

- Die App fordert eine hohe, adaptive Kamerastream-Auflösung an; der Browser und das Gerät entscheiden, was tatsächlich verfügbar ist.
- Browser-Web-Apps bekommen nicht auf jedem Smartphone den nativen maximalen Foto-Sensorpfad. Insbesondere darf keine garantierte native 48-MP-Aufnahme versprochen werden.
- Mehrere schnell aufeinanderfolgende Aufnahmen sind sequenzielle Frames, nicht zwingend ein nativer Hardware-Burst.
- Automatischer Zoom, Autofokus und Belichtung sind durch die tatsächlich unterstützten Kamera-Constraints begrenzt.
- Schärfebewertung kann unscharfe Bilder aussortieren, aber keine optischen Details rekonstruieren.
- Tonwert-/Farb-Nachbearbeitung kann das Erscheinungsbild verbessern, aber keine verlorenen Bilddetails wiederherstellen.
- Der Artenklassifikator kennt nur seine gelernten Klassen. Regionale und saisonale Priors sind weiche Hinweise, keine verlässliche Echtzeit-Verbreitungskarte.
- Gespeicherte Korrekturbeispiele können künftige Vorschläge beeinflussen, trainieren aber nicht die neuronalen Modellgewichte neu.
- Browser-Kamera und KI laufen nicht zuverlässig unbeaufsichtigt 24/7 im Hintergrund. Für einen echten Dauerbetrieb ist eine separate, dauerhaft laufende Kamera-/Rechnerlösung nötig.

## 7. Designziel

Das Produkt soll sich wie eine hochwertige, ruhige, präzise Natur-App anfühlen – mit der Klarheit, Touch-Qualität und visuellen Konsequenz einer Premium-Fintech-App wie Revolut, aber eigener Vogelbuch-Identität:

- Fokus auf Vogel und Foto, nicht auf dekorative UI.
- Kameraansicht aufgeräumt: Sucher und Auslöser zuerst; sekundäre Einstellungen in kompakte, aufklappbare Bereiche.
- Große, klar priorisierte Touch-Ziele, eindeutige Zustände und verständliche Rückmeldungen.
- Hochwertige Typografie, großzügige Abstände, ruhige Flächen, konsequentes Farb-/Radius-/Schatten-System.
- Mobile zuerst, einhändige Bedienbarkeit, gute Kontraste, Tastatur-/Screenreader-Bedienbarkeit und reduzierte Bewegung berücksichtigen.
- Sammelbuch-Illustrationen als zusammenhängende geometrische Low-Poly-/Briefmarkenserie. Keine zufälligen, voneinander abweichenden Bildstile. Artenanatomie muss je nach Vogelgruppe plausibel sein.
- Referenz für die gewünschte Briefmarken-/Low-Poly-Anmutung: https://www.thisiscolossal.com/2024/09/tung-nam-endangered-stamps/
- Illustrationen sind keine Belegfotos. Originalfotos müssen als Originale erkennbar bleiben.

## 8. Hauptauftrag zum Einfügen in Google AI Studio

Du bist ein sehr erfahrener Senior Engineer für mobile Web-Apps, Computer Vision, Kamera-Workflows, UX und Datenschutz. Übernimm das bestehende Projekt **Vogelbuch – Mein Vogelsammelbuch** aus diesem importierten Repository und entwickle es behutsam weiter.

**Arbeitsregel Nummer eins: Bestehendes verstehen und bewahren.** Lies zuerst README.md, index.html, album.js, vogelerkennung.js, vogeldetektor.js, alle CSS-Dateien, sw.js, manifest.json und scripts/check_app.mjs vollständig. Erstelle eine kurze Bestandsaufnahme der Architektur und der kritischen Datenflüsse, bevor du Code änderst.

### Nicht verhandelbare Regeln
1. Behalte Vanilla HTML/CSS/JS und die bestehende statische PWA-Architektur bei. Keine pauschale React-/Next-/Vite-Neuerstellung und keine unnötigen Abhängigkeiten.
2. Keine vorhandene Funktion, Art, Sichtung, Foto, Backup-Kompatibilität, Datenstruktur, Speicherschlüssel oder NABU-Information entfernen.
3. Keine destruktiven Datenmigrationen. Bei Schemaänderungen Rückwärtskompatibilität, Migration und Tests ergänzen.
4. Keine API-Schlüssel im Browser oder Repository. Gemini-Aufrufe – falls wirklich benötigt – nur über sichere serverseitige Endpunkte/Secrets.
5. Nutzerfotos niemals ohne ausdrückliche Einwilligung hochladen. Standard bleibt lokale Bildverarbeitung.
6. Standortabfrage nur nach bewusster Nutzeraktion. Keine dauerhafte Ortung.
7. Keine erfundenen Erkennungsquoten, Fotoauflösungen, Hardwarefähigkeiten oder KI-Funktionen behaupten.
8. Unsichere Artbestimmungen nicht automatisch als sichere Funde speichern. Alternativen und manuelle Korrektur ermöglichen.
9. Verwende den Ponytail-Grundsatz: die einfachste Lösung, die zuverlässig funktioniert; keine unnötigen Frameworks, Abstraktionen oder Komplexität.
10. Ändere nur, was durch einen konkreten Fehler, messbaren Nutzen oder klare UX-Verbesserung begründet ist.

### Priorisierte Ziele
**P0 – Sicherheit und Stabilität**
- Backup/Restore, IndexedDB/localStorage, bestehende Datenformate und Fotoverknüpfungen vollständig erhalten.
- Kamera-Berechtigungen, Fehlerfälle, Offlinezustand, langsame Geräte und Speichermangel sauber behandeln.
- Service-Worker-Precache und Versionsnummern nach Änderungen synchron halten.
- Bestehende Qualitätsprüfung ausführen und sinnvoll erweitern.

**P1 – Kamera und Fotoqualität**
- Kameraoberfläche übersichtlich halten: großes Sucherbild, klarer Auslöser, wenige primäre Aktionen; alle seltenen Optionen in einklappbaren Einstellungen.
- Kamera-Constraints und tatsächliche Fähigkeiten des Geräts prüfen, statt fixe Werte vorauszusetzen.
- Vogel im Sucher zuverlässig lokalisieren, bei kleinem/entferntem Motiv gezielt Detailausschnitte prüfen und Zoom nur innerhalb sicherer Hardwaregrenzen anpassen.
- Autofokus/Belichtung vor Auslösung ausreichend stabilisieren; unnötige Wartezeiten vermeiden.
- Den besten Frame anhand sinnvoller Schärfe-, Belichtungs- und Verwacklungsindikatoren auswählen. Schlechte Bilder nicht als gute Fotos ausgeben.
- Originaldatei immer erhalten. Optionale Bearbeitung nur als neue Variante speichern; niemals das Original überschreiben.
- Keine künstliche Schärfung als echte Detailverbesserung verkaufen.

**P2 – Vogelbestimmung**
- Den vorhandenen Klassifikator und die 964 Klassen plus Hintergrund zunächst technisch verifizieren. Ersetze das Modell nicht blind.
- Modellpunkte, Top-Alternativen und Abstand transparent behandeln; keine nicht kalibrierten Prozentwerte als echte Wahrscheinlichkeit bezeichnen.
- Region/Saison nur als kleine, nachvollziehbare Zusatzhinweise verwenden. Keine Art aufgrund des Standortes erzwingen.
- Korrekturen als nachvollziehbare lokale Beispiele speichern. Nicht behaupten, dass dadurch Modellgewichte trainiert werden.
- Neue Arten korrekt taxonomisch ergänzen und in allen relevanten Ansichten konsistent anzeigen.

**P3 – Sammelbuch und Illustrationen**
- Ein einheitliches, hochwertiges Briefmarken-/Low-Poly-Illustrationssystem für alle Arten aufbauen.
- Jede Art muss erkennbare, plausible Körperform, Schnabel, Flügel, Schwanz, Beine und Gefiederfarben ihrer Vogelgruppe erhalten.
- Besonders Kolibris dürfen nicht wie generische Singvögel aussehen: kompakter Körper, langer schmaler Schnabel, passende Flügel-/Schwanzform.
- Vorhandene Artbilder nicht blind ersetzen. Zuerst Bildinventar, Stilabweichungen und fehlende Motive prüfen.
- Wenn ein echter Bildgenerator verwendet wird, nur serverseitig und mit sicherem Secret. Ergebnisse auf Stil, Anatomie, Lizenz und Dateigröße prüfen. Kein Fake-AI-Fallback.
- Originalfotos und Illustrationen visuell eindeutig trennen.

**P4 – Premium-UX**
- Jede App-Ansicht (Album, Kamera, Archiv, Entdecken, Fundnotiz, Profil, Hilfe) auf ein konsistentes Designsystem prüfen.
- Keine überladene Kamera-Seite. Progressive Disclosure statt immer mehr Schalter.
- Interaktionen sichtbar und zuverlässig klickbar machen; Lade-, Leer-, Fehler- und Erfolgszustände gestalten.
- Barrierefreiheit, Kontrast, große Touchflächen und responsive Layouts prüfen.

### Vorgehensweise
1. Zuerst Audit liefern: Architektur, Datenhaltung, Kameraablauf, Modellpipeline, Schwachstellen und Risiken. Noch keine große Neuentwicklung.
2. Danach kleine, klar abgegrenzte Änderungen in sinnvoller Reihenfolge umsetzen.
3. Nach jedem Arbeitspaket automatisierte Tests ausführen, JavaScript-Syntax prüfen und betroffene Funktionen in der Vorschau testen.
4. Vor jedem GitHub-Push Diff kontrollieren; niemals ungeprüft bestehende Dateien überschreiben.
5. Änderungen mit kurzen Commit-Nachrichten sichern. GitHub bleibt die maßgebliche Quelle.
6. Am Ende exakt berichten: geänderte Dateien, durchgeführte Tests, offene Fehler, nicht getestete Gerätefunktionen und ob tatsächlich deployed wurde.

Beginne jetzt mit Schritt 1: vollständige Bestandsaufnahme und Audit. Verändere noch keinen Code, bis du die vorhandene Architektur und die Risiken beschrieben hast.

## 9. Vor dem ersten Test

- In der bisherigen App ein vollständiges Backup exportieren und sicher aufbewahren.
- AI Studio zunächst nur importieren und analysieren lassen; noch keine großen Änderungen bestätigen.
- Kamera mit HTTPS in echter Vorschau und anschließend auf echten Geräten testen. Eine reine Desktop-Vorschau beweist keine Smartphone-Kamerafunktion.
- Nach Import prüfen, ob alle Ordner und Binärdateien (insbesondere `assets/` und `img/`) mitgekommen sind.
- Nach jeder Änderung Qualitätscheck, Kamera, Fotoimport, Fotoerkennung, manuelle Korrektur, Backup/Restore und Offline-Verhalten prüfen.
- Vor Deployment Diff und GitHub-Sync kontrollieren.
- Bei Cloud Run können Google-Cloud-Kosten entstehen. Vor Veröffentlichung Abrechnung, Zugriffsschutz, Logs und Secrets prüfen.

## 10. Offizielle Google-Dokumentation

- AI Studio Build Mode und GitHub-Import/-Sync: https://ai.google.dev/gemini-api/docs/aistudio-build-mode
- AI Studio Einstieg: https://aistudio.google.com/docs/get-started
- Gemini API Schlüssel und Sicherheit: https://ai.google.dev/gemini-api/docs/api-key

