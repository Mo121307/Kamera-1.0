# Vogelbuch

Mobile-firstes, digitales Vogelsammelalbum mit Kamera, Archiv und KI-Erkennung. Diese Kopie ist für GitHub Pages vorbereitet: alle eigenen Dateien werden relativ geladen und funktionieren auch unter einer Projektadresse wie `https://BENUTZER.github.io/REPOSITORY/`.

## Auf GitHub veröffentlichen

1. Erstelle auf GitHub ein Repository.
2. Lade den Inhalt dieses Ordners in den obersten Ordner des Repositorys hoch (einschließlich `.nojekyll`).
3. Öffne im Repository **Settings → Pages**.
4. Wähle **Deploy from a branch**, dann den Branch `main` und den Ordner `/(root)`, und speichere.
5. Nach der Veröffentlichung findest du die Webadresse im selben Pages-Bereich.

Es gibt keinen Build-Schritt und keine Paketabhängigkeiten. Die Kamera und Wake Lock benötigen die HTTPS-Adresse von GitHub Pages sowie eine Browserfreigabe. Die KI lädt ihr Modell beim ersten Start aus dem Internet; nach Möglichkeit wird es im Browser zwischengespeichert. ntfy-Mitteilungen benötigen ebenfalls Internet.

## Datenübernahme

Fotos, Sichtungen und Einstellungen werden lokal im Browser gespeichert. GitHub Pages hat eine andere Website-Adresse als Netlify oder localhost, daher erscheinen vorhandene lokale Daten dort nicht automatisch. Vor dem Wechsel in der bisherigen App **Sicherung speichern** und anschließend auf der GitHub-Pages-Seite **Sicherung laden** verwenden.

Die GitHub-Pages-Kopie behält das Sicherungsformat und die bisherigen Speicherschlüssel bei. Die Sicherung ergänzt vorhandene Einträge und löscht sie nicht. Große Fotoarchive erzeugen große JSON-Dateien.

## Hinweise

Die Vogelerkennung läuft auf dem Gerät und startet beim Beginn der Überwachung automatisch. Sie zeigt auch unsichere Vorschläge an; Bestimmungen lassen sich manuell korrigieren und als Lernbeispiele speichern. Während der Aufnahme-Pause prüft die Kamera erkannte Bewegungen auf Arten, die noch nicht im Album sind. Kamerafotos werden vor dem Speichern verkleinert, damit sie auf Smartphones weniger Gerätespeicher belegen. Ohne Kamera oder Internet für den ersten Modell-Download bleiben manuelle Sichtungen und Fotozuordnungen verfügbar.
