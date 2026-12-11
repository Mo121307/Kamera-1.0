# Vogelbuch

Mobile-firstes, digitales Vogelsammelalbum mit Kamera, Archiv und KI-Erkennung. Die Oberfläche verbindet ein warmes Feldbuch-Design mit klaren, großen Bedienelementen für Smartphones. Album, Entdecken, Fundnotiz und Profil sind über die feste Tab-Leiste erreichbar. Diese Kopie ist für GitHub Pages vorbereitet: alle eigenen Dateien werden relativ geladen und funktionieren auch unter einer Projektadresse wie `https://BENUTZER.github.io/REPOSITORY/`.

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

## Bedienung

- Im Album lassen sich Arten suchen und nach Entdeckungen, Wald oder Garten filtern. Auch unentdeckte Arten haben farbige Feldbuchzeichnungen mit je nach Vogelgruppe eigener Körperform und Merkmalen. Jeder Steckbrief zeigt Größe, Lebensraum, Nahrung, Erkennungsmerkmale und einen passenden Naturtipp. Das blätterbare Sammelbuch bleibt zusätzlich verfügbar.
- Das Artenbuch enthält jetzt 104 benannte Arten aus Garten, Wald, Offenland und Gewässern. Das Erkennungsmodell kann insgesamt 964 Vogelklassen vorschlagen; die zusätzlichen lokalen Karten sind auf häufige mitteleuropäische Besucher ausgerichtet.
- Die Kamera fordert bis zu 4K an, nutzt den Autofokus und passt die Belichtung bei erkannter Bewegung nach Möglichkeit an. Die Zahl der Serienbilder lässt sich auf 1, 3, 5 oder 8 einstellen. Die App vergleicht die Aufnahmen auf Schärfe und verwendet auf unterstützten Handys `ImageCapture` für native Fotos. Bei älteren Browsern oder fehlender Unterstützung bleibt der hochauflösende Videobild-Fallback verfügbar. Eine feste Halterung und gutes Licht helfen bei scharfen Aufnahmen.
- Über das Plus oder „Sichtung eintragen“ erfasst du Art, Datum, Notizfoto und optional einen Ort. Die App merkt sich grob gerundete GPS-Koordinaten nur nach deiner ausdrücklichen Eingabe über „Standort ergänzen“; es werden keine Kartenkacheln oder Standortdaten an einen Kartendienst übertragen.
- Das Familienprofil zeigt den Fortschritt, Aufnahmen, die letzten Beobachtungen, Abzeichen und eingetragene Fundorte. Der Hilfebereich erklärt Kamera, Erkennung, Benachrichtigungen und Sicherung in kurzen, übersichtlichen Schritten.
- Ein Fund bleibt auch dann erhalten, wenn das zugehörige optionale Foto nicht gespeichert werden kann.
- Jede Vogelkarte hat eine Play-Taste: Sie sucht eine frei verfügbare Aufnahme in Wikimedia Commons und spielt sie direkt in der App ab. Ein Quellenlink nennt Aufnahme und Urheber; weitere Hörproben lassen sich bei Xeno-canto öffnen. Internet ist nötig.

## Hinweise

Die Vogelerkennung läuft auf dem Gerät und startet beim Beginn der Überwachung automatisch. Sie prüft auch bereits bekannte Arten bei neuen Besuchen; eine einstellbare Pause überspringt nur nahezu gleiche Fotos derselben Art. Neue Arten werden unabhängig davon gespeichert. Unsichere Vorschläge lassen sich manuell korrigieren und als Lernbeispiele speichern. Kamerafotos werden vor dem Speichern verkleinert, damit sie auf Smartphones weniger Gerätespeicher belegen. Ohne Kamera oder Internet für den ersten Modell-Download bleiben manuelle Sichtungen und Fotozuordnungen verfügbar.
