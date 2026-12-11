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
- Die Kamera fordert bis zu 4K für die Liveansicht an und nutzt kontinuierlichen Autofokus sowie automatische Belichtung, wenn das Gerät diese Funktionen anbietet. Ein lokales COCO-SSD-Modell mit MobileNet-V2-Backbone sucht im Livebild nach Vögeln; mehrere Treffer innerhalb eines kurzen Zeitfensters stabilisieren die Erkennung. Wenn der Objektdetektor einen kleinen Vogel übersieht, prüft das vorhandene Vogelartenmodell gelegentlich zusätzlich das Livebild. Während eines Besuchs nimmt die App standardmäßig höchstens acht Fotos im Abstand von fünf Sekunden auf und zeigt den Aufnahmefortschritt. Alle Momentaufnahmen bleiben standardmäßig erhalten. Nach neun Sekunden ohne neue Vogelanzeige endet der Besuch; anschließend wird die Arterkennung über die Momentaufnahmen ausgeführt. Bei sicherer Zuordnung werden die Originalfotos automatisch auf der passenden, direkt antippbaren Art-Karte im Sammelbuch gesammelt. Die Karte zeigt die Illustration, schaltbare Originalfotos, Fakten und eine nach Besuchen gruppierte Beobachtungshistorie. Im Profil erscheinen außerdem konkrete Tipps zu noch fehlenden Arten. Unsichere Vorschläge werden nicht automatisch als richtige Art eingetragen, sondern bleiben im Archiv zur manuellen Prüfung. Die eingestellte Wiederholungspause wird nur auf nahezu identische Bilder derselben sicher erkannten Art angewandt. Optional lassen sich alle Momentaufnahmen behalten. Auf unterstützten Handys nutzt sie `ImageCapture` für hochauflösende Fotos; ältere Browser verwenden den Videobild-Fallback. Eine saubere Linse, eine feste Halterung und gutes Licht helfen ebenfalls.
- Über das Plus oder „Sichtung eintragen“ erfasst du Art, Datum, Notizfoto und optional einen Ort. Die App merkt sich grob gerundete GPS-Koordinaten nur nach deiner ausdrücklichen Eingabe über „Standort ergänzen“; es werden keine Kartenkacheln oder Standortdaten an einen Kartendienst übertragen.
- Das Familienprofil zeigt den Fortschritt, Aufnahmen, die letzten Beobachtungen, Abzeichen und eingetragene Fundorte. Der Hilfebereich erklärt Kamera, Erkennung, Benachrichtigungen und Sicherung in kurzen, übersichtlichen Schritten.
- Ein Fund bleibt auch dann erhalten, wenn das zugehörige optionale Foto nicht gespeichert werden kann.
- Jede Vogelkarte hat eine Play-Taste: Sie sucht eine frei verfügbare Aufnahme in Wikimedia Commons und spielt sie direkt in der App ab. Ein Quellenlink nennt Aufnahme und Urheber; weitere Hörproben lassen sich bei Xeno-canto öffnen. Internet ist nötig.
- Die Vogelsilhouetten unterscheiden unter anderem Eulen, Reiher, Watvögel, Wasservögel, Spechte, Greifvögel, Schwalben, Tauben und Rabenvögel in Körperform, Flügeln, Kopf, Schnabel, Schwanz und Beinen. Die Kartenfarben nehmen die individuelle Gefiederfarbe auf.
- Über **App teilen** öffnet sich die Teilen-Funktion des Geräts; falls sie fehlt, wird der Link kopiert. Ein freiwilliger Link führt direkt zum NABU-Spendenprojekt Vogelschutz. Spenden gehen ausschließlich an den NABU, nicht an das Vogelbuch.

## Hinweise

Die Vogelerkennung läuft auf dem Gerät und startet beim Beginn der Überwachung automatisch. Das optionale COCO-SSD-Modell erkennt die allgemeine Klasse „bird“ und lokalisiert sie im Livebild mit einer Bounding Box. Es ist kein Vogelartenmodell: Die Art wird anschließend weiterhin vom vorhandenen Bildklassifikator bestimmt. COCO-SSD kennt nur die 80 COCO-Klassen; kleine oder weit entfernte Vögel können übersehen werden. Wenn der Detektor nicht geladen werden kann oder ein älteres Gerät zu langsam ist, verwendet die Kamera die bisherige Bewegungserkennung. Die Besuchslogik sammelt Momentaufnahmen mit einstellbarem Abstand und beendet den Besuch nach neun Sekunden ohne neue Erkennung oder Bewegung. Alle Inferenz läuft im Browser; nur beim ersten Laden werden Bibliothek und Modell aus einem CDN geladen. Die Fotos selbst werden nicht hochgeladen. Neue Arten werden unabhängig davon gespeichert. Unsichere Vorschläge lassen sich manuell korrigieren und als Lernbeispiele speichern. Kamerafotos werden vor dem Speichern verkleinert, damit sie auf Smartphones weniger Gerätespeicher belegen. Ohne Kamera oder Internet für den ersten Modell-Download bleiben manuelle Sichtungen und Fotozuordnungen verfügbar.
