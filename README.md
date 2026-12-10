# Vogelbuch

Vogelbuch ist ein digitales Sammelalbum für Gartenvögel. Das blätterbare Buch und die kompakte Liste zeigen dieselbe Sammlung. Eine manuelle Sichtung oder ein zugeordnetes Kamerafoto schaltet die Karte einer Art frei. Die Karten zeigen Steckbriefe, eigene Fotos und persönliche Notizen.

Die Website verwendet HTML, CSS und JavaScript ohne Build-Schritt. Netlify veröffentlicht `public/` und optimiert das Titelbild über sein Image CDN. Die Vogelkamera verwendet die Kamera des Geräts; Fotos, Sichtungen und Notizen bleiben im Browser. Bei einem Wechsel von Browser, Gerät oder Domain stehen die bisherigen lokalen Einträge nicht automatisch zur Verfügung.

## Vögel erkennen

„Vogelerkennung laden“ startet den Download von Modell und Laufzeit (zusammen etwa 25 MB) und prüft bisher nicht zugeordnete Fotos im Archiv. Alternativ lässt sich ein einzelnes Archivfoto über „Foto prüfen“ bestimmen. Neu aufgenommene Fotos werden bei aktiver Erkennung aus bis zu drei Bildern gemeinsam bewertet; im Archiv bleibt nur das schärfste. Eindeutige Treffer landen im Sammelalbum. Unsichere Treffer sind Vorschläge, und manuelle Zuordnungen haben Vorrang.

Die Erkennung nutzt Google AIY Birds V1 (Apache-2.0, als ONNX-Modell von Dominevo) und ONNX Runtime Web. Das Modell wird aus dem Internet geladen, die Auswertung findet im Browser statt; Fotos werden dafür nicht hochgeladen. Die Pause nach einer Bewegung lässt sich einstellen. Erkennt das Modell sehr deutlich nur Hintergrund, verkürzt sich eine längere Pause auf etwa zehn Sekunden.

## Lokal öffnen

Mit installiertem Netlify CLI im Projektordner `netlify dev --port 8889` starten und `http://localhost:8889/` öffnen. Außerhalb von localhost braucht der Kamerazugriff HTTPS und die Freigabe im Browser.
