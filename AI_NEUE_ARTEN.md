# KI-Erweiterung für neue Vogelarten

## Bestand bleibt unangetastet

Der Startkatalog mit 104 Arten und seinen vorhandenen Illustrationen ist abgeschlossen. Die KI-Bildgenerierung darf **nicht** beim normalen Laden, Anzeigen oder Aktualisieren des Albums laufen und darf keine dieser 104 Illustrationen ersetzen.

## Wann die KI eingesetzt wird

Nur wenn eine Person ausdrücklich eine Art ergänzt, die noch nicht im Katalog und noch nicht in den lokal gespeicherten Zusatzarten vorhanden ist:

1. Namen und wissenschaftlichen Namen gegen den bestehenden Katalog und die gespeicherten Zusatzarten prüfen.
2. Metadaten über `POST /api/enrich-species` ergänzen.
3. Feldmerkmale und Lebensraum prüfen; unsichere oder widersprüchliche Ergebnisse nicht automatisch übernehmen.
4. Über `POST /api/compose-plate` eine individuelle Illustrationsbeschreibung erstellen.
5. Das eigentliche Bild separat generieren und als neues Art-Asset speichern.
6. Erst nach erfolgreicher Prüfung die neue Art und ihr Bild dem Album hinzufügen.

Bereits vorhandene Arten werden übersprungen. Wiederholte Anfragen für dieselbe neue Art sollen vorhandene Ergebnisse wiederverwenden.

## Vorhandene AI-Studio-Anbindung

Das hochgeladene AI-Studio-Projekt enthält bereits zwei Express-Endpunkte:

- `/api/enrich-species`: liefert strukturierte Artdaten.
- `/api/compose-plate`: liefert ein strukturiertes Prompt-Blueprint für eine individuelle Illustration.

Wichtig: `/api/compose-plate` generiert aktuell **noch keine Bilddatei**. Es erstellt nur die Bildbeschreibung. Der Server erwartet `GEMINI_API_KEY` als serverseitiges Secret. Der Schlüssel darf niemals in Browser-JavaScript, GitHub Pages oder öffentliche Dateien gelangen.

## Hosting und Kosten

Das bestehende Vogelbuch ist eine statische GitHub-Pages-Web-App. GitHub Pages kann `server.ts` nicht ausführen. Die Express-/Gemini-Endpunkte benötigen einen separaten Server-Host. Ein KI-API-Aufruf kann Kosten verursachen; deshalb nur bei bewusst angeforderten neuen Arten aufrufen, nicht im Hintergrund für die 104 fertigen Arten.

## Abzeichen

Abzeichen werden vorab als festes, lokales Designsystem gestaltet. Das Freischalten ist reine lokale Anwendungslogik und benötigt weder Gemini noch Bildgenerierung. Neue Abzeichen werden nur durch eine bewusste Produktänderung ergänzt, nicht spontan von der KI erzeugt.
