const LAUFZEIT = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.20.1/dist/';
const MODELL = 'https://huggingface.co/Dominevo/dominevo-models/resolve/ca50e617e30b0ffe1b904e487a788cd6ecdc4b8f/animalClassification/bird-classifier/onnx/bird-classifier';

async function herunterladen(datei) {
  const url = MODELL + datei;
  let speicher;
  try {
    speicher = await caches.open('vogelmodell');
    const vorhanden = await speicher.match(url);
    if (vorhanden) return vorhanden;
  } catch {}
  const antwort = await fetch(url);
  if (!antwort.ok) throw new Error('Modelldatei nicht verfügbar');
  try { await speicher?.put(url, antwort.clone()); } catch {}
  return antwort;
}

export async function ladeVogelerkennung(arten) {
  const [ort, { labels: namen, input_size: groesse, background_class_index: hintergrund }, modell] = await Promise.all([
    import(LAUFZEIT + 'ort.wasm.min.mjs'),
    herunterladen('-labels.json').then(antwort => antwort.json()),
    herunterladen('.onnx?download=true').then(antwort => antwort.arrayBuffer()),
  ]);
  if (namen[hintergrund] !== 'background' || groesse !== 224) throw new Error('Unerwartetes Modellformat');

  ort.env.wasm.wasmPaths = LAUFZEIT;
  ort.env.wasm.numThreads = 1;
  const netz = await ort.InferenceSession.create(modell, { executionProviders: ['wasm'] });
  const normalisiere = name => name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();
  const katalog = new Map();
  for (const [deutsch, wissenschaftlich] of arten) {
    const taxon = normalisiere(wissenschaftlich);
    katalog.set(taxon, deutsch);
    katalog.set(taxon.split(' ').slice(0, 2).join(' '), deutsch);
  }
  const katalogNamen = new Set(katalog.values());
  if (katalog.has('curruca communis')) katalog.set('sylvia communis', katalog.get('curruca communis'));
  const zuArt = Array.from(namen, name => { const t = normalisiere(name); return katalog.get(t) || katalog.get(t.split(' ').slice(0, 2).join(' ')) || ''; });
  const eingabe = document.createElement('canvas');
  eingabe.width = eingabe.height = groesse;
  const kontext = eingabe.getContext('2d', { willReadFrequently: true });

  async function bewerten(blob) {
    const bild = await createImageBitmap(blob);
    try {
      const seite = Math.min(bild.width, bild.height);
      kontext.drawImage(bild, (bild.width - seite) / 2, (bild.height - seite) / 2, seite, seite, 0, 0, groesse, groesse);
    } finally {
      bild.close();
    }
    const bild = await createImageBitmap(blob);
  try {
    const seite = Math.min(bild.width, bild.height);
    const kante = seite * 0.72;
    const startX = bild.width >= bild.height ? [0, (bild.width-kante)/2, bild.width-kante] : [(bild.width-kante)/2];
    const startY = bild.height > bild.width ? [0, (bild.height-kante)/2, bild.height-kante] : [(bild.height-kante)/2];
    const crops = [];
    for (const y of startY) for (const x of startX) crops.push({x,y,size:kante});
    crops.push({x:(bild.width-seite)/2,y:(bild.height-seite)/2,size:seite});
    let beste=null,besteVogelWahrscheinlichkeit=-1;
    for (const crop of crops) {
      kontext.drawImage(bild,crop.x,crop.y,crop.size,crop.size,0,0,groesse,groesse);
      const pixel=kontext.getImageData(0,0,groesse,groesse).data;
      const farben=new Float32Array(groesse*groesse*3);
      for(let quelle=0,ziel=0;quelle<pixel.length;quelle+=4){
        farben[ziel++]=pixel[quelle]/255;
        farben[ziel++]=pixel[quelle+1]/255;
        farben[ziel++]=pixel[quelle+2]/255;
      }
      const ausgabe=await netz.run({[netz.inputNames[0]]:new ort.Tensor('float32',farben,[1,groesse,groesse,3])});
      const ergebnis=ausgabe[netz.outputNames[0]].data;
      if(ergebnis.length!==namen.length)throw new Error('Unerwartete Anzahl an Modellklassen');
      const vogelWahrscheinlichkeit=1-(Number(ergebnis[hintergrund])||0);
      if(vogelWahrscheinlichkeit>besteVogelWahrscheinlichkeit){besteVogelWahrscheinlichkeit=vogelWahrscheinlichkeit;beste=Float32Array.from(ergebnis)}
    }
    return beste;
  } finally { bild.close(); }
  }

  let beispiele = [];
  try {
    const gespeichert = JSON.parse(localStorage.getItem('vt'));
    if (Array.isArray(gespeichert)) beispiele = gespeichert.filter(e => e && typeof e.art === 'string' && Array.isArray(e.v) && e.v.every(p => Array.isArray(p) && Number.isInteger(p[0]) && p[0] >= 0 && p[0] < namen.length && Number.isFinite(p[1])));
  } catch {}
  const klassifizieren = async bilder => {
    const mittel = new Float32Array(namen.length);
    for (const bild of bilder) {
      const werte = await bewerten(bild);
      werte.forEach((wert, index) => { mittel[index] += wert / bilder.length; });
    }
    let top = 0;
    for (let index = 1; index < mittel.length; index++) if (mittel[index] > mittel[top]) top = index;
    let zweitwert = 0;
    mittel.forEach((wert, index) => { if (index !== top) zweitwert = Math.max(zweitwert, wert); });
    const sicherheit = mittel[top];
    let gelernt = '';
    const norm = Math.hypot(...mittel);
    let besterAbstand = .9;
    if (norm) for (const beispiel of beispiele) {
      const skalar = beispiel.v.reduce((summe, [index, wert]) => summe + wert * mittel[index], 0);
      const beispielNorm = Math.hypot(...beispiel.v.map(([, wert]) => wert));
      const aehnlichkeit = beispielNorm ? skalar / (norm * beispielNorm) : 0;
      if (aehnlichkeit > besterAbstand) { besterAbstand = aehnlichkeit; gelernt = beispiel.art; }
    }
    const p = Math.round(sicherheit * 100);
    if (top === hintergrund) return { art: '', p, leer: true, leerSicher: sicherheit >= 0.8 };

    const name = namen[top];
    const taxon = normalisiere(name);
    const direkt = katalog.get(taxon) || katalog.get(taxon.split(' ').slice(0, 2).join(' '));
    const art = gelernt || (direkt && sicherheit >= 0.32 && sicherheit - zweitwert >= 0.08 ? direkt : '');
    // Gartenvögel bevorzugen: Liegt die beste Art deines Albums knapp hinter einer fremden Art, wird sie als (unsicherer) Vorschlag angeboten
    let besteKat = -1;
    mittel.forEach((wert, index) => { if (zuArt[index] && (besteKat < 0 || wert > mittel[besteKat])) besteKat = index; });
    const katWert = besteKat >= 0 ? mittel[besteKat] : 0;
    if (!direkt && besteKat >= 0 && katWert >= 0.05 && katWert >= sicherheit * 0.35) {
      return { art: gelernt || '', vorschlag: zuArt[besteKat], p: Math.round(katWert * 100), ausserhalb: false, gelernt: !!gelernt };
    }
    return { art, vorschlag: direkt || name, p, ausserhalb: !direkt, gelernt: !!gelernt };
  };

  klassifizieren.lernen = async (blob, art, id) => {
    if (!art) return;
    const werte = await bewerten(blob);
    const top = Array.from(werte, (wert, index) => [index, wert]).sort((a, b) => b[1] - a[1]).slice(0, 15);
    beispiele = [...beispiele.filter(beispiel => beispiel.id !== id), { id, art, v: top }].slice(-150);
    try { localStorage.setItem('vt', JSON.stringify(beispiele)); } catch {}
  };
  return klassifizieren;
}
