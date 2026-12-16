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
  for (const [deutsch, wissenschaftlich, englisch] of arten) {
    const taxon = normalisiere(wissenschaftlich);
    katalog.set(taxon, deutsch);
    katalog.set(taxon.split(' ').slice(0, 2).join(' '), deutsch);
    if (englisch) katalog.set(normalisiere(englisch), deutsch);
  }
  if (katalog.has('curruca communis')) katalog.set('sylvia communis', katalog.get('curruca communis'));
  // NRW-Gartenprofil: häufige Brutvögel erhalten einen kleinen Prioritätsvorteil.
  // Grundlage: NWO-Brutvogelatlas und Artenliste NRW; ein Habitat-/Saisonmodell wäre präziser.
  const deutschlandArten = new Set(arten.map(([name]) => name));
  let regionProfil=null;try{regionProfil=JSON.parse(localStorage.getItem('vogelbuch-regionprofil-v1')||'null')}catch{}
  const monat=new Date().getMonth()+1;
  const saisonPrior=new Map([
    ...['Mauersegler','Rauchschwalbe','Mehlschwalbe','Nachtigall','Kuckuck','Gartenrotschwanz','Fitis','Zilpzalp','Mönchsgrasmücke','Gartengrasmücke','Neuntöter'].map(name=>[name,{monate:[5,6,7,8],faktor:1.07}]),
    ...['Bergfink','Erlenzeisig','Rotdrossel','Wacholderdrossel','Seidenschwanz'].map(name=>[name,{monate:[11,12,1,2],faktor:1.06}])
  ]);
  const nrwPrior = new Map([
    ...['Amsel','Blaumeise','Buchfink','Haussperling','Kohlmeise','Mönchsgrasmücke','Ringeltaube','Rotkehlchen','Zaunkönig','Zilpzalp'].map(name => [name, 1.18]),
    ...['Buntspecht','Elster','Eichelhäher','Feldsperling','Grünfink','Kleiber','Rabenkrähe','Singdrossel','Star','Stieglitz','Türkentaube','Mauersegler','Rauchschwalbe','Mehlschwalbe','Graureiher','Mäusebussard','Turmfalke','Rotmilan'].map(name => [name, 1.10]),
    ...['Bachstelze','Gimpel','Heckenbraunelle','Hausrotschwanz','Kernbeißer','Schwanzmeise','Sumpfmeise','Tannenmeise','Fitis','Gartengrasmücke','Kleinspecht','Grünspecht'].map(name => [name, 1.04])
  ]);
  const eingabe = document.createElement('canvas');
  eingabe.width = eingabe.height = groesse;
  const kontext = eingabe.getContext('2d', { willReadFrequently: true });

  async function bewerten(blob) {
    try{regionProfil=JSON.parse(localStorage.getItem('vogelbuch-regionprofil-v1')||'null')}catch{regionProfil=null}
    const bild = await createImageBitmap(blob);
    try {
      // Kleine Vögel werden in überlappenden Detailkacheln größer dargestellt.
      const kante = Math.min(bild.width, bild.height) * 0.46;
      const positionen = laenge => {
        const maximum = Math.max(0, laenge - kante);
        const anzahl = Math.max(2, Math.ceil(maximum / (kante * 0.95)) + 1);
        return Array.from({length: anzahl}, (_, i) => maximum * i / (anzahl - 1));
      };
      const startX = positionen(bild.width);
      const startY = positionen(bild.height);
      const crops = [];
      for(const y of startY)for(const x of startX)crops.push({x,y,size:kante});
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
    const besterVogelwert = Math.max(...mittel.filter((_, index) => index !== hintergrund));
    if ((mittel[hintergrund] || 0) >= besterVogelwert) {
      const p = Math.round((mittel[hintergrund] || 0) * 100);
      return { art: '', p, leer: true, leerSicher: p >= 80 };
    }
    const rang = Array.from(mittel, (wert, index) => {
      const modellname = namen[index];
      const taxon = normalisiere(modellname);
      const deutsch = katalog.get(taxon) || katalog.get(taxon.split(' ').slice(0, 2).join(' '));
      const region=regionProfil?.region;
      const regional=region==='nrw'?(nrwPrior.get(deutsch)||1):(region==='de'&&deutschlandArten.has(deutsch)?1.02:1);
      const saison=saisonPrior.get(deutsch);
      const saisonFaktor=saison&&['de','nrw','west','uk','iberia'].includes(region)&&saison.monate.includes(monat)?saison.faktor:1;
      const prior=deutsch?regional*saisonFaktor:.96;
      return { index, wert, deutsch, prior, gewichtet: wert * prior };
    }).filter(e => e.index !== hintergrund).sort((a, b) => b.gewichtet - a.gewichtet);
    const top = rang[0];
    const zweitwert = rang[1]?.gewichtet || 0;
    const sicherheit = top?.wert || 0;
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
    if (!top || top.index === hintergrund) return { art: '', p, leer: true, leerSicher: sicherheit >= 0.8 };

    const direkt = top.deutsch;
    const art = gelernt || (direkt && sicherheit >= 0.32 && top.gewichtet - zweitwert >= 0.08 ? direkt : '');
    const alternativen = rang.slice(0, 3).map(e => ({
      name: e.deutsch || 'Unbekannte Vogelart',
      punkte: Math.round(e.wert * 100),
      nrw: e.prior > 1.04
    }));
    return {
      art,
      vorschlag: gelernt || direkt || 'Unbekannte Vogelart',
      modellname: direkt ? '' : namen[top.index],
      p,
      abstand: Math.round((top.gewichtet - zweitwert) * 100),
      alternativen,
      ausserhalb: !direkt,
      gelernt: !!gelernt,
      nrwProfil: regionProfil?.region==='nrw',
      regionProfil: regionProfil?.region||'nicht freigegeben',
      saisonProfil: Boolean(regionProfil&&saisonPrior.has(direkt))
    };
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
