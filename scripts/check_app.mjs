import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import vm from 'node:vm';
const read = path => readFileSync(path, 'utf8');
const assets = new Set(readdirSync('assets'));
const icons = new Set(readdirSync('img'));
const html = read('index.html');
const album = read('album.js');
const detector = read('vogeldetektor.js');
const recognition = read('vogelerkennung.js');
const worker = read('sw.js');
const css = read('design.css');
const manifest = JSON.parse(read('manifest.json'));
const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
assert.equal(new Set(ids).size, ids.length, 'HTML enthält doppelte IDs');
const start = html.indexOf('const ARTEN=[');
const end = html.indexOf('const ERSTBESCHREIBUNG', start);
assert.ok(start >= 0 && end > start, 'Artenkatalog nicht gefunden');
const catalogue = html.slice(start, end);
const arrayStart = catalogue.indexOf('[');
const arrayEnd = catalogue.indexOf('];', arrayStart) + 1;
const species = vm.runInNewContext('(' + catalogue.slice(arrayStart, arrayEnd) + ')');
const tick = String.fromCharCode(96);
for (const part of catalogue.split('ARTEN.push(...' + tick).slice(1)) {
  const marker = part.indexOf(tick + '.split');
  assert.ok(marker > 0, 'Artendatenblock nicht abgeschlossen');
  for (const line of part.slice(0, marker).split('\n').filter(Boolean)) species.push(line.split('|'));
}
assert.equal(species.length, 104, 'Katalog muss 104 Arten enthalten');
assert.equal(new Set(species.map(art => art[0])).size, 104, 'Artnamen müssen eindeutig sein');
let webpCount = 0;
for (const art of species) {
  assert.equal(art.length, 8, 'Jede Art braucht genau acht Felder: ' + art[0]);
  assert.equal(art[4].split(',').filter(value => value.trim()).length, 3, 'Jede Art braucht drei Merkmale: ' + art[0]);
  const slug = art[0].toLocaleLowerCase('de').replace(/ä/g,'ae').replace(/ö/g,'oe').replace(/ü/g,'ue').replace(/ß/g,'ss').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
  assert.ok(assets.has(slug + '.png'), 'PNG-Fallback fehlt: ' + art[0]);
  if (assets.has(slug + '.webp')) webpCount++;
}
assert.ok(webpCount === 0 || webpCount === 104, 'WebP-Bilder müssen vollständig oder noch nicht vorhanden sein');
if (webpCount === 104) {
  assert.ok(icons.has('app-icon-192.png') && icons.has('app-icon-512.png'), 'PWA-App-Symbole fehlen');
}
for (const [, script] of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)) if (script.trim()) new vm.Script(script);
new vm.Script(album); new vm.Script(detector); new vm.Script(worker);
new vm.Script(recognition.replace('export async function ladeVogelerkennung', 'async function ladeVogelerkennung'));
assert.match(html, /erkennen\(id,\[!manuell&&ausschnitt\?ausschnitt:original\]\)/, 'Manuelle Kamerafotos müssen automatisch bestimmt werden');
assert.match(html, /erkennen\(id,\[blob\]\)/, 'Importierte Fotos müssen automatisch bestimmt werden');
assert.match(html, /EIGENE_ARTEN_KEY/, 'Reisearten müssen lokal gespeichert werden');
assert.match(html, /ergaenzeReiseArt/, 'Unbekannte Arten müssen auflösbar sein');
assert.ok(recognition.includes('const crops = []'), 'Mehrere Bildausschnitte müssen geprüft werden');
assert.ok(recognition.includes('const alternativen = rang.slice(0, 3)'), 'Die Erkennung muss deutsche Alternativen anzeigen');
assert.ok(recognition.includes('nrwPrior') && recognition.includes('NRW-Gartenprofil') && recognition.includes('deutschlandArten'), 'NRW-Häufigkeit muss in die Rangfolge einfließen');
assert.ok(recognition.includes('for(const y of startY)for(const x of startX)'), 'Überlappende Detailkacheln müssen das gesamte Bild prüfen');
assert.ok(recognition.includes('const kante = Math.min(bild.width, bild.height) * 0.46'), 'Kleine Vögel müssen in vergrößerten Ausschnitten geprüft werden');
assert.ok(detector.includes('const tileW = width * .68') && detector.includes('model.detect(canvas'), 'Entfernte Vögel brauchen zusätzliche Live-Detailkacheln');
assert.match(album, /Kalifornienhäher/,'Der Kalifornienhäher braucht eine eigene passende Illustration');
assert.ok(!recognition.includes('besteKat') && !recognition.includes('zuArt'), 'Unbekannte Arten dürfen nicht durch ähnliche Katalogarten ersetzt werden');
assert.match(html, /ergebnis\.art=reiseArt/, 'Neue erkannte Arten müssen direkt ins Album übernommen werden');
assert.match(html, /ergebnis\.modellname\|\|ergebnis\.vorschlag/, 'Unbekannte Arten behalten den Modellnamen für die deutsche Taxonomieauflösung');
assert.match(html, /abstand<8/, 'Neue Arten benötigen einen ausreichenden Konfidenzabstand');
assert.ok(recognition.includes('abstand: Math.round((top.gewichtet - zweitwert) * 100)'), 'Regional gewichteter Abstand muss in die Rangfolge einfließen');
assert.ok(recognition.includes('besterVogelwert') && recognition.includes('mittel[hintergrund]'), 'Hintergrundklasse muss weiterhin sicher erkannt werden');
assert.ok(recognition.includes('if (englisch) katalog.set') && recognition.includes("vorschlag: gelernt || direkt || 'Unbekannte Vogelart'"), 'Modellvorschläge müssen deutsche Artnamen verwenden');
assert.match(html, /i<5&&sitzung\.serie\.length\+burst\.length/, 'Automatische Serien müssen fünf schnelle Momente vergleichen');
assert.match(html, /width:\{ideal:3840,max:4096\}/, 'Kamera soll 4K-Stream bevorzugen');
assert.match(html, /setTimeout\(resolve,900\)/, 'Die Kamera soll vor der Aufnahme Fokus und Belichtung stabilisieren');
assert.match(html, /flaeche>=\.0003/, 'Kleine Vögel müssen als Motiv zugelassen werden');
assert.ok(html.includes('detect(video,12,.12'), 'Die Live-Erkennung muss auch sehr kleine Vögel prüfen');
assert.match(html, /autoZoom/,'Automatischer Zoom muss bedienbar sein');
assert.match(html, /bewerteFoto\(frame\.blob,frame\.feld\)/,'Serienbilder müssen Schärfe und Belichtung bewerten');
assert.match(html, /canvas\.width=480;canvas\.height=360/, 'Schärfe wird mit mehr Bilddetails gemessen');
assert.ok(html.includes('context.drawImage(bitmap,sx,sy,sw,sh,0,0,480,360)'), 'Der hochauflösende Schärfe-Ausschnitt muss vollständig ausgewertet werden');
assert.match(html, /for\(let i=0;i<\(manuell\?3:1\);i\+\+\)/, 'Manuelle Fotos wählen das schärfste aus drei Aufnahmen');
assert.match(html, /kandidaten\.sort\(\(a,b\)=>b\.qualitaet-a\.qualitaet\)/, 'Die beste manuelle Aufnahme wird nach Schärfe und Belichtung gewählt');
assert.match(album, /erzeugeArtPNG\(art\)\.then\(png => \{ if \(bild\.isConnected\) bild\.src = png; \}\)/, 'Jede neu ergänzte Art erhält ihre passende PNG-Karte');
assert.match(album, /frisch-entdeckt/, 'Neue Entdeckungen erhalten einen kurzen Schimmereffekt');
assert.doesNotMatch(album, /if \(titelFoto\) bild\.append\(element\('span', 'marken-fotolabel'/, 'Automatisch ergänzte Arten dürfen ihre Illustration nicht als Foto markieren');
assert.match(css, /vogelkarte-glanz/, 'Entdeckungskarten erhalten einen dezenten Glanz');
assert.match(html, /setTimeout\(resolve,420\)/,'Automatische Serienbilder brauchen Zeit für Fokus und Belichtung');
assert.match(html, /await optimiereZoom\(box\)/, 'Der automatische Zoom muss vor der Aufnahme angewendet werden');
assert.match(html, /kameraWackeltBis/,'Automatische Aufnahmen warten auf eine ruhige Kamera');
assert.match(html, /maxKante=8192/,'Hochauflösende Originalfotos dürfen nicht unnötig verkleinert werden');
assert.match(html, /ergaenzeReiseArt\(wissenschaftlich,ergebnis\.p,ergebnis\.abstand\)/,'Neue Arten brauchen den Abstand zum Zweitvorschlag');
assert.match(html, /artenweltEingabe/,'Weltweite Arten müssen suchbar sein');
assert.match(html, /nabu-wissen/,'NABU-Hilfen müssen sichtbar sein');
assert.match(html, /aktualisiereArtenAuswahl\(\)/, 'Neue Arten müssen sofort in der Artenauswahl erscheinen');
assert.match(album, /if \(katalogGroesse !== ARTEN\.length\) baueKatalog\(\)/, 'Reisearten müssen im Sammelbuch erscheinen');
assert.match(html, /const original=beste\.blob,qualitaet=beste,schaerfe=qualitaet\.schaerfe/, 'Die ausgewählte Aufnahme muss mit ihrer Schärfe- und Belichtungsbewertung gespeichert werden');
assert.equal(manifest.display, 'standalone');
assert.ok(manifest.icons.some(icon => icon.sizes === '192x192'));
assert.ok(manifest.icons.some(icon => icon.sizes === '512x512'));
assert.match(html, /rel="manifest" href="\.\/manifest\.json"/);
assert.match(html, /indexedDB\.open\('vogel',1\)/);
assert.match(html, /createObjectStore\('f'\)/);
assert.match(html, /vogelbuch-live-beta/);
assert.match(html, /id="installApp"/);
assert.ok(worker.includes('vogelbuch-shell-v21'));
assert.match(html,/modusVogelhaus/,'Vogelhausmodus muss auswählbar sein');
assert.match(html,/Vogelhausmodus pausiert möglicherweise/,'Hintergrundbetrieb muss ehrlich als eingeschränkt angezeigt werden');
assert.ok(worker.includes('vogelerkennung.js?v=14'));
assert.ok(worker.includes('album.js?v=48') && worker.includes('design.css?v=20'));
assert.ok(worker.includes('vogelbuch-runtime-v1'));
assert.ok(worker.includes('onnxruntime-web@1.20.1/dist/'));
assert.ok(worker.includes('app-icon-512.png'));
for (const file of ['album.css','design.css','familie.css']) {
  const css = read(file).replace(/\/\*[\s\S]*?\*\//g, '').replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, '');
  let depth = 0;
  for (const char of css) { if (char === '{') depth++; else if (char === '}') depth--; }
  assert.equal(depth, 0, 'CSS-Klammern fehlerhaft: ' + file);
}
console.log('Vogelbuch-Check bestanden: 104 Arten, drei Merkmale, ' + webpCount + ' WebP-Bilder, PNG-Fallbacks, IDs, Skripte, Manifest, Offline-App und Foto-Schema.');

assert.match(html, /id="vogelstimmen"/, 'Akustische Bestimmung muss erreichbar sein');
assert.match(html, /birdnet-live\/id6776168518/, 'BirdNET Live muss auf iOS verlinkt sein');
assert.match(html, /de\.tu_chemnitz\.mi\.kahst\.birdnet_live/, 'BirdNET Live muss auf Android verlinkt sein');
assert.match(html, /birdnet\.cornell\.edu\/demo/, 'Browserbasierte Tonerkennung muss verlinkt sein');
assert.ok(worker.includes('vogelbuch-shell-v21'));

assert.match(album, /vogelbuchErzeugeArtPNG/, 'Neue Arten müssen eine eigene PNG-Karte erhalten');
assert.match(album, /image\/png/, 'Artenkarten müssen als PNG erzeugt werden');
assert.match(album, /ROTE_LISTE\[art\[0\]\]/, 'Rote-Liste-Arten müssen im Sammelbuch markiert werden');
assert.doesNotMatch(html, /navigator\.geolocation|fundortGPS|erfasseFundort|ortAutomatisch/, 'Die App darf keinen Gerätestandort abfragen');
assert.match(html, /Ortsangabe freiwillig/, 'Orte dürfen nur manuell und freiwillig notiert werden');
assert.match(html, /id="roteFundortpunkte"/, 'Gefährdete Arten brauchen eine eigene Kartenebene');
assert.match(html, /id="roteFundortliste"/, 'Rote-Liste-Sichtungen müssen separat auffindbar sein');
assert.match(html, /Rote-Liste-Sichtung/, 'Vogelschutz-Beobachtungen müssen belohnt werden');

assert.match(html, /Rücksichtsvoll beobachten/, 'Vogelschonendes Verhalten muss als Mission belohnt werden');
assert.match(html, /Leiser Naturfreund/, 'Vogelschonende Beobachtung muss ein Abzeichen verdienen');
