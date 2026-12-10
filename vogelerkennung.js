const LAUFZEIT = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.20.1/dist/';
const MODELL = 'https://huggingface.co/Dominevo/dominevo-models/resolve/ca50e617e30b0ffe1b904e487a788cd6ecdc4b8f/animalClassification/bird-classifier/onnx/bird-classifier';

async function herunterladen(datei) {
  const antwort = await fetch(MODELL + datei);
  if (!antwort.ok) throw new Error('Modelldatei nicht verfügbar');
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
  const katalog = new Map(arten.map(([deutsch, wissenschaftlich]) => [wissenschaftlich, deutsch]));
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
    const pixel = kontext.getImageData(0, 0, groesse, groesse).data;
    const farben = new Float32Array(groesse * groesse * 3);
    for (let quelle = 0, ziel = 0; quelle < pixel.length; quelle += 4) {
      farben[ziel++] = pixel[quelle] / 255;
      farben[ziel++] = pixel[quelle + 1] / 255;
      farben[ziel++] = pixel[quelle + 2] / 255;
    }
    const ausgabe = await netz.run({ [netz.inputNames[0]]: new ort.Tensor('float32', farben, [1, groesse, groesse, 3]) });
    const ergebnis = ausgabe[netz.outputNames[0]].data;
    if (ergebnis.length !== namen.length) throw new Error('Unerwartete Anzahl an Modellklassen');
    return ergebnis;
  }

  return async bilder => {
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
    const p = Math.round(sicherheit * 100);
    if (top === hintergrund) return { art: '', p, leer: true, leerSicher: sicherheit >= 0.8 };

    const name = namen[top];
    const vorschlag = katalog.get(name) || katalog.get(name.split(' ').slice(0, 2).join(' '));
    const art = vorschlag && sicherheit >= 0.6 && sicherheit - zweitwert >= 0.15 ? vorschlag : '';
    return { art, vorschlag: vorschlag || name, p, ausserhalb: !vorschlag };
  };
}
