# Vogelbuch

Mobile-firstes, digitales Vogelsammelalbum mit Kamera, Archiv und KI-Erkennung. Die Oberfläche verbindet ein warmes Feldbuch-Design mit klaren, großen Bedienelementen für Smartphones. Album, Entdecken, Fundnotiz und Profil sind über die feste Tab-Leiste erreichbar. Diese Kopie ist für GitHub Pages vorbereitet: alle eigenen Dateien werden relativ geladen und funktionieren auch unter einer Projektadresse wie `https://BENUTZER.github.io/REPOSITORY/`.

## Auf GitHub veröffentlichen

1. Erstelle auf GitHub ein Repository.
2. Lade den Inhalt dieses Ordners in den obersten Ordner des Repositorys hoch (einschließlich `.nojekyll`).
3. Öffne im Repository **Settings → Pages**.
4. Wähle **Deploy from a branch**, dann den Branch `main` und den Ordner `/(root)`, und speichere.
5. Nach der Veröffentlichung findest du die Webadresse im selben Pages-Bereich.

Es gibt keinen Build-Schritt und keine Paketabhängigkeiten. Die App kann über das Web-App-Manifest auf unterstützten Geräten installiert werden. Ein Service Worker hält die App-Oberfläche und zuletzt geöffnete Vogelbilder für den Offline-Aufruf bereit; KI-Modelle und ntfy benötigen weiterhin Internet. Kamera und Wake Lock benötigen HTTPS sowie eine Browserfreigabe.

## Datenübernahme

Fotos, Sichtungen und Einstellungen werden lokal im Browser gespeichert. GitHub Pages hat eine andere Website-Adresse als Netlify oder localhost, daher erscheinen vorhandene lokale Daten dort nicht automatisch. Vor dem Wechsel in der bisherigen App **Sicherung speichern** und anschließend auf der GitHub-Pages-Seite **Sicherung laden** verwenden.

Die GitHub-Pages-Kopie behält das Sicherungsformat und die bisherigen Speicherschlüssel bei. Die Sicherung ergänzt vorhandene Einträge und löscht sie nicht. Große Fotoarchive erzeugen große JSON-Dateien.

## Bedienung

- Im Album lassen sich Arten suchen und nach Entdeckungen, Wald oder Garten filtern. Auch unentdeckte Arten haben farbige Feldbuchzeichnungen mit je nach Vogelgruppe eigener Körperform und Merkmalen. Jeder Steckbrief zeigt Größe, Lebensraum, Nahrung, Erkennungsmerkmale und einen passenden Naturtipp. Das blätterbare Sammelbuch bleibt zusätzlich verfügbar.
- Das Artenbuch enthält jetzt 104 benannte Arten aus Garten, Wald, Offenland und Gewässern. Das lokale Bildmodell basiert auf [Google AIY Vision Birds V1](https://github.com/google-coral/test_data) (Apache-2.0) und unterscheidet 964 Vogelklassen plus Hintergrund. Es prüft mehrere Ausschnitte eines Fotos, damit ein Vogel nicht exakt in der Bildmitte sitzen muss. Die 104 Arten des ursprünglichen Albums bleiben enthalten; weitere vom Modell erkannte Arten können über die iNaturalist-Taxonomie mit deutschem Namen ergänzt und lokal gespeichert werden.
- Die Kamera nimmt hochauflösende Fotos auf, prüft zusätzlich die Bildschärfe und startet die Artbestimmung nach dem Speichern automatisch. Auch importierte Fotos werden automatisch geprüft. Das erste Laden des lokalen Vogelmodells und der Laufzeit benötigt Internet; die Modellgewichte werden anschließend im Browser-Cache gehalten. Der Service Worker merkt sich nach dem ersten Laden auch die ONNX-Laufzeitdateien; nach einem vollständigen ersten Download kann die lokale Erkennung daher auch ohne Netz funktionieren. Unbekannte wissenschaftliche Namen können über die öffentliche iNaturalist-Taxonomie in deutsche Artnamen aufgelöst werden; dabei wird nur der Name, niemals das Foto, an iNaturalist gesendet. Die Kamera lässt sich unabhängig von der KI manuell verwenden. Die automatische Live-Ortung mit COCO-SSD/MobileNet-V2 ist ein optionaler Beta-Modus und muss ausdrücklich eingeschaltet werden. Wenn aktiv, sucht das lokale Modell nach Vögeln; mehrere Treffer stabilisieren die Erkennung. Wenn der Objektdetektor einen kleinen Vogel übersieht, prüft das vorhandene Vogelartenmodell gelegentlich zusätzlich das Livebild. Während eines Besuchs nimmt die App standardmäßig höchstens acht Fotos im Abstand von fünf Sekunden auf und zeigt den Aufnahmefortschritt. Alle Momentaufnahmen bleiben standardmäßig erhalten. Nach neun Sekunden ohne neue Vogelanzeige endet der Besuch; anschließend wird die Arterkennung über die Momentaufnahmen ausgeführt. Bei sicherer Zuordnung werden die Originalfotos automatisch auf der passenden, direkt antippbaren Art-Karte im Sammelbuch gesammelt. Die Karte zeigt die Illustration, schaltbare Originalfotos, Fakten und eine nach Besuchen gruppierte Beobachtungshistorie. Im Profil erscheinen außerdem konkrete Tipps zu noch fehlenden Arten. Unsichere Vorschläge werden nicht automatisch als richtige Art eingetragen, sondern bleiben im Archiv zur manuellen Prüfung. Die eingestellte Wiederholungspause wird nur auf nahezu identische Bilder derselben sicher erkannten Art angewandt. Optional lassen sich alle Momentaufnahmen behalten. Auf unterstützten Handys nutzt sie `ImageCapture` für hochauflösende Fotos; ältere Browser verwenden den Videobild-Fallback. Eine saubere Linse, eine feste Halterung und gutes Licht helfen ebenfalls.
- Über das Plus oder „Sichtung eintragen“ erfasst du Art, Datum, Notizfoto und optional einen Ort. Die App merkt sich grob gerundete GPS-Koordinaten nur nach deiner ausdrücklichen Eingabe über „Standort ergänzen“; es werden keine Kartenkacheln oder Standortdaten an einen Kartendienst übertragen.
- Das Familienprofil zeigt den Fortschritt, Aufnahmen, die letzten Beobachtungen, Abzeichen und eingetragene Fundorte. Der Hilfebereich erklärt Kamera, Erkennung, Benachrichtigungen und Sicherung in kurzen, übersichtlichen Schritten.
- Ein Fund bleibt auch dann erhalten, wenn das zugehörige optionale Foto nicht gespeichert werden kann.
- Jede Vogelkarte hat eine Play-Taste: Sie sucht eine frei verfügbare Aufnahme in Wikimedia Commons und spielt sie direkt in der App ab. Ein Quellenlink nennt Aufnahme und Urheber; weitere Hörproben lassen sich bei Xeno-canto öffnen. Internet ist nötig.
- Die Vogelsilhouetten unterscheiden unter anderem Eulen, Reiher, Watvögel, Wasservögel, Spechte, Greifvögel, Schwalben, Tauben und Rabenvögel in Körperform, Flügeln, Kopf, Schnabel, Schwanz und Beinen. Die Kartenfarben nehmen die individuelle Gefiederfarbe auf.
- Über **App teilen** öffnet sich die Teilen-Funktion des Geräts; falls sie fehlt, wird der Link kopiert. Ein freiwilliger Link führt direkt zum NABU-Spendenprojekt Vogelschutz. Spenden gehen ausschließlich an den NABU, nicht an das Vogelbuch.

## Hinweise

Die Live-Vogelerkennung läuft nur nach ausdrücklicher Aktivierung des Beta-Schalters und nur während der Überwachung. Manuelle Kameraaufnahmen und Feldnotizen funktionieren ohne KI. Das optionale COCO-SSD-Modell erkennt die allgemeine Klasse „bird“ und lokalisiert sie im Livebild mit einer Bounding Box. Es ist kein Vogelartenmodell: Die Art wird anschließend weiterhin vom vorhandenen Bildklassifikator bestimmt. COCO-SSD kennt nur die 80 COCO-Klassen; kleine oder weit entfernte Vögel können übersehen werden. Wenn der Detektor nicht geladen werden kann oder ein älteres Gerät zu langsam ist, verwendet die Kamera die bisherige Bewegungserkennung. Die Besuchslogik sammelt Momentaufnahmen mit einstellbarem Abstand und beendet den Besuch nach neun Sekunden ohne neue Erkennung oder Bewegung. Alle Inferenz läuft im Browser; nur beim ersten Laden werden Bibliothek und Modell aus einem CDN geladen. Die Fotos selbst werden nicht hochgeladen. Neue Arten werden unabhängig davon gespeichert. Unsichere Vorschläge lassen sich manuell korrigieren und als Lernbeispiele speichern. Kamerafotos werden vor dem Speichern verkleinert, damit sie auf Smartphones weniger Gerätespeicher belegen. Ohne Kamera oder Internet für den ersten Modell-Download bleiben manuelle Sichtungen und Fotozuordnungen verfügbar.


## App-Installation und Offline-Nutzung

Auf unterstützten Browsern erscheint im Kopfbereich **App installieren**, sobald der Browser die Installation anbietet. Auf iPhone und iPad öffnest du das Teilen-Menü in Safari und wählst **Zum Home-Bildschirm**. Die App-Oberfläche, Styles, Skripte und zuletzt verwendete Vogelbilder werden über einen Service Worker zwischengespeichert. Der erste Modell-Download, Wikimedia-Gesänge und ntfy-Mitteilungen benötigen weiterhin eine Verbindung.

## Bildqualität und Geschwindigkeit

Alle 104 Vogelbilder liegen jetzt zusätzlich als WebP vor: Die Bilddaten sinken von 32,6 MB PNG auf 12,1 MB WebP (rund 63 % weniger). Die PNG-Originale bleiben als Rückfall erhalten. Bilder werden verzögert geladen und asynchron decodiert. Ein automatischer Qualitätscheck prüft Katalog, Bild-Fallbacks, IDs, Skripte, Manifest und das bestehende Fotospeicher-Schema.


### Mobile Feldfotografie und neue Arten
- Die Live-Erkennung prüft jetzt ein 3×3-Raster über das gesamte Kamerabild, einschließlich aller Ecken.
- Bei stabiler Vogelortung nimmt die App bis zu fünf schnelle Bilder auf, bewertet die Schärfe und behält nur ausreichend klare Aufnahmen. Ohne Serien-Speicherung wird das schärfste Bild gewählt.
- Die Kamera fordert eine höhere, aber weiterhin adaptive Stream-Auflösung an. Der Browser entscheidet, welche Auflösung das Gerät tatsächlich freigibt.
- Neue Arten außerhalb des Startkatalogs werden ab 38 % Modellkonfidenz und mindestens 8 Prozentpunkten Abstand zum Zweitvorschlag über die iNaturalist-Taxonomie aufgelöst, lokal gespeichert und direkt in Album, Sammelbuch und Artenauswahl ergänzt. Unsichere Treffer bleiben Vorschläge. Eine unbekannte Art wird nicht mehr durch eine nur ähnliche Albumart ersetzt.
- Auf kleinen Displays sind Sucher, Kameraaktionen und Einstellungen für einhändige Bedienung optimiert.
- iOS Safari gibt Web-Apps nicht die native 48-MP-Fotokamera des iPhone 17 frei; die App nutzt dort den vom Browser bereitgestellten Kamerastream.


### Betriebsarten für unterwegs und Vogelhaus
- **Unterwegs:** Einzelaufnahme, Fotoerkennung und lokale Sammlung – ohne dauerhafte Überwachung.
- **Vogelhaus:** stellt automatische Erkennung, bis zu acht Aufnahmen pro Besuch, kurze Serienabstände und das Behalten scharfer Serienbilder ein. Kontinuierliche Kamera-Autobelichtung wird nicht zusätzlich durch eine konkurrierende manuelle Belichtungskorrektur gestört.
- Korrigierst du eine falsche Artzuordnung im Fotoarchiv, wird das bestätigte Beispiel lokal als Lernbeispiel gespeichert und bei späteren Erkennungen berücksichtigt.
- **Wichtige Betriebsgrenze:** Eine Browser-Web-App kann auf iPhone/iPad oder Android nicht zuverlässig im Hintergrund dauerhaft Kamera und KI ausführen. Für einen Vogelhaus-Dauerbetrieb muss die Seite sichtbar geöffnet bleiben; Bildschirm-Wachhalten wird, sofern der Browser es erlaubt, angefordert. Für echten unbeaufsichtigten 24/7-Betrieb ist eine dauerhaft versorgte Kamera mit lokalem Rechner bzw. nativer Kamera-Software die zuverlässigere Architektur. Ein Browsermodus allein kann das Betriebssystem nicht am Pausieren oder Beenden hindern.
- Wetter- und Lichtwechsel werden zunächst über den kontinuierlichen Autofokus sowie die automatische Belichtung der Kamera abgefangen. Die App bewertet zusätzlich Schärfe und speichert unsichere Artbestimmungen nicht ungeprüft als sichere Treffer.


### Premium-Kamera, Artenwelt und NABU-Wissen
- Die Kamera fordert bevorzugt einen 4K-Livestream an und nutzt – wenn vom Browser angeboten – die separate hochauflösende Fotoaufnahme. Originale bis 8192 Pixel Kantenlänge bleiben unangetastet.
- Automatischer Zoom wird so begrenzt, dass ein Vogel am Bildrand nicht aus dem mittig zoomenden Kamerabild fällt. Das Sucherbild zeigt den vollständigen Kamerarahmen.
- Serienbilder werden nach Schärfe und Belichtung bewertet; unscharfe Bilder werden weiterhin verworfen.
- Der weltweite Artenfinder nutzt die iNaturalist-Taxonomie für die manuelle Ergänzung. Das lokale Bildmodell erkennt weiterhin nur seine trainierten Klassen; unbekannte oder unsichere Vorschläge werden nicht als sichere Bestimmung ausgegeben.
- Artendetails können freie, korrekt attribuierte Fotos aus Wikimedia Commons anzeigen. NABU-Hilfen verlinken auf die Originalquellen zu Vogelporträts, Fütterung, Fensterschutz und Nistkästen.
- Das Design wurde mit einem klaren, touchfreundlichen Premium-System überarbeitet. Physische Kameraleistung und iPhone-Hardware müssen weiterhin auf echten Geräten geprüft werden.


### Akustische Vogelbestimmung
- Der Bereich **Vogelstimmen erkennen** verknüpft das Vogelbuch mit **BirdNET Live** für iPhone/iPad und Android. Die offizielle App bietet Echtzeit-Erkennung direkt auf dem Gerät, Offline-Nutzung, Datei-Analyse und einen ARU-Modus für geplante Langzeit-Aufnahmen.
- Als installationsfreie Alternative ist die offizielle BirdNET-Browserdemo verlinkt. Sie kann über das Mikrofon aufnehmen und die Audiodaten lokal im Browser analysieren.
- Die akustische Erkennung ist bewusst ein separates Fachwerkzeug: Das Bildmodell des Vogelbuchs wird dadurch nicht künstlich als Audio-KI ausgegeben. Bestätigte Arten lassen sich anschließend als Sichtung im Sammelalbum festhalten.
