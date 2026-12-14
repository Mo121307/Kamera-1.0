import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import vm from 'node:vm';
const read = path => readFileSync(path, 'utf8');
const html = read('index.html');
const album = read('album.js');
const detector = read('vogeldetektor.js');
const worker = read('sw.js');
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
for (const art of species) {
  assert.equal(art.length, 8, 'Jede Art braucht genau acht Felder: ' + art[0]);
  assert.equal(art[4].split(',').filter(value => value.trim()).length, 3, 'Jede Art braucht drei Merkmale: ' + art[0]);
  const slug = art[0].toLocaleLowerCase('de').replace(/ä/g,'ae').replace(/ö/g,'oe').replace(/ü/g,'ue').replace(/ß/g,'ss').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
  assert.ok(readdirSync('assets').includes(slug + '.png'), 'PNG-Fallback fehlt: ' + art[0]);
}
for (const [, script] of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)) if (script.trim()) new vm.Script(script);
new vm.Script(album); new vm.Script(detector); new vm.Script(worker);
assert.equal(manifest.display, 'standalone');
assert.ok(manifest.icons.some(icon => icon.sizes === '192x192'));
assert.ok(manifest.icons.some(icon => icon.sizes === '512x512'));
assert.match(html, /rel="manifest" href="\.\/manifest\.json"/);
assert.match(html, /indexedDB\.open\('vogel',1\)/);
assert.match(html, /createObjectStore\('f'\)/);
assert.match(html, /vogelbuch-live-beta/);
assert.match(html, /id="installApp"/);
assert.ok(worker.includes('vogelbuch-shell-v1'));
console.log('Vogelbuch-Check bestanden: 104 Arten, drei Merkmale, 104 PNG-Fallbacks, IDs, Skripte, Manifest, Offline-App und Foto-Schema.');
