const sammelbuch = (() => {
  const proBogen = 6;
  const svgNS = 'http://www.w3.org/2000/svg';
  let kapitel = [], boegen = [], seite = 0, ansicht = 'buch', daten = new Map();

  const nummer = wert => String(wert).padStart(2, '0');

  function element(tag, klasse, text) {
    const knoten = document.createElement(tag);
    if (klasse) knoten.className = klasse;
    if (text !== undefined) knoten.textContent = text;
    return knoten;
  }

  function icon(name, klasse = 'icon') {
    const svg = document.createElementNS(svgNS, 'svg');
    const use = document.createElementNS(svgNS, 'use');
    svg.setAttribute('class', klasse);
    svg.setAttribute('aria-hidden', 'true');
    use.setAttribute('href', `#i-${name}`);
    svg.append(use);
    return svg;
  }

  function start() {
    let laufnummer = 0;
    kapitel = Object.keys(GRUPPEN).map((name, index) => ({
      name, index, anfang: 0,
      karten: ARTEN.filter(art => gruppe(art[0]) === name).map(art => ({ art, id: ++laufnummer }))
    })).filter(abschnitt => abschnitt.karten.length);
    boegen = kapitel.flatMap(abschnitt => {
      const anzahl = Math.ceil(abschnitt.karten.length / proBogen);
      return Array.from({ length: anzahl }, (_, index) => ({
        abschnitt, index, karten: abschnitt.karten.slice(index * proBogen, (index + 1) * proBogen)
      }));
    });
    for (const abschnitt of kapitel) {
      abschnitt.anfang = boegen.findIndex(bogen => bogen.abschnitt === abschnitt);
      $('#kapitel').add(new Option(`${nummer(abschnitt.index + 1)} · ${abschnitt.name}`, abschnitt.anfang));
    }
    const sichtungswahl = [...ARTEN].sort(([links], [rechts]) => links.localeCompare(rechts, 'de'));
    for (const [name] of sichtungswahl) $('#gesehen').add(new Option(name, name));

    $('#kapitel').addEventListener('change', event => blaettere(Number(event.target.value)));
    $('#zurueck').addEventListener('click', () => blaettere(seite - 1));
    $('#weiter').addEventListener('click', () => blaettere(seite + 1));
    $('#sammelbuch').addEventListener('keydown', event => {
      if (event.target.closest('select') || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
      event.preventDefault();
      const aufKarte = event.target.closest('[data-kartennummer]');
      const vorher = seite;
      blaettere(seite + (event.key === 'ArrowRight' ? 1 : -1));
      if (aufKarte && vorher !== seite) $('#doppelseite [data-kartennummer]')?.focus({ preventScroll: true });
    });
    $('#buchansicht').addEventListener('click', () => ansichtWechseln('buch'));
    $('#listenansicht').addEventListener('click', () => ansichtWechseln('liste'));

    for (const taste of document.querySelectorAll('[data-sichtung]')) taste.addEventListener('click', sichtungsdialogOeffnen);
    for (const taste of document.querySelectorAll('[data-schliessen]')) taste.addEventListener('click', () => taste.closest('dialog').close());
    $('#abzeichentaste').addEventListener('click', () => $('#abzeichendialog').showModal());
    $('#profilAbzeichenTaste').addEventListener('click', () => $('#abzeichendialog').showModal());
    $('#sichtungsformular').addEventListener('submit', event => {
      event.preventDefault();
      const name = $('#gesehen').value;
      if (!name) return;
      const bogen = boegen.findIndex(eintrag => eintrag.karten.some(({ art }) => art[0] === name));
      if (bogen === -1) return;
      const eingabeDatum = $('#sichtungsdatum')?.value;
      let zeit = eingabeDatum ? new Date(eingabeDatum).getTime() : Date.now();
      if (!Number.isFinite(zeit)) zeit = Date.now();
      while (meta[zeit] || fotos.has(zeit)) zeit++;
      const datei = $('#sichtungsfoto')?.files?.[0] || null;
      const ort = $('#sichtungsort')?.value.trim() || '';
      const latText = $('#sichtungsLat')?.value, lonText = $('#sichtungsLon')?.value;
      const lat = latText ? Number(latText) : NaN, lon = lonText ? Number(lonText) : NaN;
      meta[zeit] = { art: name, hand: true, ohne: true, ort, ...(Number.isFinite(lat) && Number.isFinite(lon) ? { lat, lon } : {}) };
      speichern();
      if (datei) window.dispatchEvent(new CustomEvent('vogelbuch:foto-feldnotiz', { detail: { id: zeit, datei } }));
      seite = bogen;
      $('#sichtungsdialog').close();
      album();
      meldung(`${name} wurde in dein Album geklebt.`);
      const karte = boegen[bogen].karten.find(({ art }) => art[0] === name);
      const eingetragen = $(`${ansicht === 'buch' ? '#sammelbuch' : '#album'} [data-kartennummer="${karte.id}"]`);
      eingetragen?.focus({ preventScroll: true });
      $('#sammelalbum').scrollIntoView({ block: 'start' });
    });

    const illustration = $('.titelillustration img');
    const originalbild = () => {
      illustration.parentElement.querySelector('source')?.remove();
      illustration.src = './img/waldvogel.webp';
    };
    if (illustration.complete && !illustration.naturalWidth) originalbild();
    else illustration.addEventListener('error', originalbild, { once: true });
  }

  function sichtungsdialogOeffnen() {
    $('#sichtungsformular').reset();
    const jetzt = new Date();
    jetzt.setMinutes(jetzt.getMinutes() - jetzt.getTimezoneOffset());
    $('#sichtungsdatum').value = jetzt.toISOString().slice(0, 16);
    $('#sichtungsfotoName').innerHTML = 'Foto hinzufügen <small>JPG, PNG oder HEIC</small>';
    $('#ortstatus').textContent = 'Der Standort wird nur auf Wunsch und grob gerundet gespeichert.';
    $('#sichtungsdialog').showModal();
    $('#sichtungssuche').focus();
  }

  function meldung(text) {
    $('#neu').textContent = text;
  }

  function aktualisiere(neueDaten, besuche, abzeichen) {
    daten = neueDaten;
    $('#artenstand').textContent = `${daten.size} / ${ARTEN.length}`;
    $('#besuchstand').textContent = besuche;
    $('#abzeichenstand').textContent = abzeichen.filter(([, verdient]) => verdient).length;
    $('#prozent').textContent = `${Math.round(daten.size / ARTEN.length * 100)} %`;
    const balken = $('#sammelfortschritt');
    balken.max = ARTEN.length;
    balken.value = daten.size;
    balken.setAttribute('aria-valuetext', `${daten.size} von ${ARTEN.length} Arten entdeckt`);
    $('#abzeichen').replaceChildren(...abzeichen.map(([name, verdient]) => {
      const eintrag = element('li', verdient ? 'verdient' : '');
      eintrag.append(icon(verdient ? 'abzeichen' : 'schloss'), element('span', '', name), element('small', '', verdient ? 'Erreicht' : 'Offen'));
      return eintrag;
    }));
    zeigeAnsicht(true);
  }

  function ansichtWechseln(neu) {
    if (ansicht === neu) return;
    ansicht = neu;
    $('#buchansicht').setAttribute('aria-pressed', String(neu === 'buch'));
    $('#listenansicht').setAttribute('aria-pressed', String(neu === 'liste'));
    $('#sammelbuch').hidden = neu !== 'buch';
    $('#album').hidden = neu !== 'liste';
    zeigeAnsicht();
  }

  function zeigeAnsicht(fokusBehalten = false) {
    const fokus = fokusBehalten ? document.activeElement?.dataset.kartennummer : null;
    if (ansicht === 'buch') rendereBuch();
    else rendereListe();
    if (fokus) $(`${ansicht === 'buch' ? '#sammelbuch' : '#album'} [data-kartennummer="${fokus}"]`)?.focus({ preventScroll: true });
  }

  function blaettere(neu) {
    if (neu === seite || neu < 0 || neu >= boegen.length) return;
    const fokus = document.activeElement;
    seite = neu;
    rendereBuch();
    if (fokus === $('#weiter') && fokus.disabled) $('#zurueck').focus();
    if (fokus === $('#zurueck') && fokus.disabled) $('#weiter').focus();
    $('#doppelseite').animate?.([{ opacity: .62, transform: 'translateY(3px)' }, { opacity: 1, transform: 'translateY(0)' }], {
      duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 200,
      easing: 'ease-out'
    });
  }

  const entdeckt = abschnitt => abschnitt.karten.filter(({ art }) => daten.has(art[0])).length;

  function rendereBuch() {
    const { abschnitt, index, karten } = boegen[seite];
    const mitte = Math.ceil(karten.length / 2);
    const ueber = index ? `Kapitel ${nummer(abschnitt.index + 1)} · Fortsetzung` : `Kapitel ${nummer(abschnitt.index + 1)}`;
    const links = buchseite(karten.slice(0, mitte), ueber, abschnitt.name, seite * 2 + 1, false, abschnitt);
    const rechts = buchseite(karten.slice(mitte), 'Sammlungsstand', `${entdeckt(abschnitt)} von ${abschnitt.karten.length} entdeckt`, seite * 2 + 2, true, abschnitt);
    $('#doppelseite').replaceChildren(links, rechts);
    $('#kapitel').value = abschnitt.anfang;
    $('#zurueck').disabled = seite === 0;
    $('#weiter').disabled = seite === boegen.length - 1;
    const stand = `Doppelseite ${nummer(seite + 1)} / ${nummer(boegen.length)}`;
    if ($('#seitenstand').textContent !== stand) $('#seitenstand').textContent = stand;
    $('#seitenstand').setAttribute('aria-label', `${abschnitt.name} · ${stand}`);
  }

  function buchseite(karten, rubrik, titel, zahl, rechts, abschnitt) {
    const blatt = element('div', `buchseite ${rechts ? 'buchseite-rechts' : 'buchseite-links'}`);
    const kopf = element('div', 'blattkopf');
    const text = element('div');
    text.append(element('p', 'blatt-rubrik', rubrik), element(rechts ? 'p' : 'h3', 'blatttitel', titel));
    const folio = element('span', 'folio', nummer(zahl));
    folio.setAttribute('aria-hidden', 'true');
    kopf.append(text, folio);
    blatt.append(kopf);
    if (karten.length) {
      const raster = element('div', 'kartenraster');
      raster.append(...karten.map(karte => sammelkarte(karte, abschnitt)));
      blatt.append(raster);
    } else {
      const leer = element('div', 'blattstempel');
      leer.append(icon('vogel', 'silhouette'));
      leer.setAttribute('aria-hidden', 'true');
      blatt.append(leer);
    }
    return blatt;
  }

  const federfarben = {
    'Blaumeise':['#5d7d9d','#345b82','#efd36d','#dce9ec','#4777a4','#405c67'],
    'Kohlmeise':['#2d3431','#59675e','#e7c84d','#f0ead8','#171b19','#bf8a43'],
    'Rotkehlchen':['#8c7862','#5b5148','#d4774c','#dbc3a4','#bd593b','#55483a'],
    'Amsel':['#282c2a','#171a19','#242725','#2b2e2b','#111413','#d7ad48'],
    'Stieglitz':['#7b5541','#373b37','#eee6d0','#eee5d2','#bd4d3e','#d1a936'],
    'Buntspecht':['#f3eee1','#292e2d','#eee8d8','#fffdf4','#cf5140','#30302b'],
    'Grünspecht':['#758b4c','#677b42','#d5d3a0','#d5d4a0','#bf493d','#33332e'],
    'Eichelhäher':['#9b8261','#554f43','#c9a783','#d8c8a9','#5183a0','#514737'],
    'Kleiber':['#718795','#465e6a','#d7b986','#eee0c5','#6a8292','#554638'],
    'Gimpel':['#53535a','#383a40','#c56e67','#d9867d','#25272c','#3e3530'],
    'Grünfink':['#82905b','#687a48','#c7b96a','#c9bd76','#819050','#353b2e'],
    'Buchfink':['#9a6546','#55585b','#bf8060','#d7a07c','#5a6264','#49443a'],
    'Haussperling':['#947357','#625d51','#c9a67c','#d2b88e','#715d48','#37342d'],
    'Feldsperling':['#9d7050','#685749','#d5b08a','#dfc59e','#714c3b','#40372f'],
    'Star':['#363a3c','#292e32','#343a3b','#383e3d','#30383b','#39342d'],
    'Ringeltaube':['#85847c','#646760','#b6aa91','#c6bda8','#667f80','#a79878'],
    'Türkentaube':['#a99a80','#766d5c','#d5c4a4','#d8cbb1','#746e61','#514940'],
    'Dohle':['#5f686a','#444a4a','#9a9b91','#aaa99c','#485258','#343333'],
    'Saatkrähe':['#303638','#202426','#323738','#373b3a','#23292b','#40413e'],
    'Kolkrabe':['#262b2c','#171c1e','#262b2c','#282e30','#1f2425','#282827'],
    'Goldammer':['#b19b54','#70664a','#dcc76d','#e2cf70','#a8914e','#514536'],
    'Bluthänfling':['#9a7252','#555754','#c27668','#d58d79','#5a5a54','#423a31'],
    'Birkenzeisig':['#a4896b','#695f54','#d4c2a8','#d9c8b0','#a95043','#474039'],
    'Fichtenkreuzschnabel':['#b36d52','#6d744e','#c37c5f','#c88164','#a95542','#7c5140'],
    'Seidenschwanz':['#9c8872','#6e6257','#c5a889','#d0b99b','#8b5960','#53493e'],
    'Eisvogel':['#287c88','#185d68','#d27642','#e08a4d','#26758b','#473c32'],
    'Sommergoldhähnchen':['#829477','#566953','#e7db9a','#e8d991','#c8ae42','#483e32'],
    'Wintergoldhähnchen':['#81917a','#596a59','#d7cc8e','#dfd396','#c5a83c','#473e32'],
    'Bachstelze':['#555b5e','#303638','#eee9dc','#f3eee3','#252b2d','#34312c'],
    'Gebirgsstelze':['#6a7470','#444c49','#e5c852','#ebd45f','#4b5550','#3d382f'],
    'Mauersegler':['#302f2c','#1f2020','#343331','#3b3a36','#292b2a','#242321'],
    'Stockente':['#8b806d','#5f635f','#c8b08a','#d5c29d','#417566','#39362e'],
    'Fasan':['#9a7048','#4d4b43','#b68155','#c78e5b','#9c463c','#b47a3f'],
    'Graureiher':['#8d9291','#6f7778','#b6b8b2','#c6c6bd','#606b70','#c6a85b'],
    'Sperber':['#8b8170','#4b4f4d','#eee0c9','#efe4d2','#5e6260','#474039'],
    'Tannenmeise':['#454c49','#59655d','#d5d0c0','#e3dfd1','#333a37','#41382e'],
    'Haubenmeise':['#9a8265','#716653','#d7c3a2','#dfcfb4','#766c5c','#51483d'],
    'Sumpfmeise':['#887a66','#685f52','#ded3c0','#e1d8c8','#342f2b','#493e34'],
    'Schwanzmeise':['#b6b0a1','#777b79','#ece5d7','#f2ecdf','#272c2d','#524a3d'],
    'Zaunkönig':['#8a6547','#6d503a','#bd9a75','#c8a47a','#75533d','#45382d'],
    'Heckenbraunelle':['#8a725c','#615b51','#b3a18a','#c5b39a','#5b5952','#493d33'],
    'Mönchsgrasmücke':['#87715c','#615f55','#d2c2aa','#d9cbb5','#313330','#514338'],
    'Zilpzalp':['#89906b','#66714d','#d6cba8','#ded5b8','#717b57','#54483a'],
    'Hausrotschwanz':['#5d6160','#393f40','#b9563e','#c35f45','#303536','#494039'],
    'Singdrossel':['#9b7959','#695646','#e0d0b1','#e6d7bd','#745b45','#514337'],
    'Wacholderdrossel':['#786b5d','#656867','#c6a584','#d0b18e','#575e61','#504338'],
    'Erlenzeisig':['#8b9954','#596640','#c5c44f','#d3cf68','#3e4233','#3c352c'],
    'Bergfink':['#714d3d','#303235','#c77c55','#d9936c','#35383c','#44372f'],
    'Kernbeißer':['#997352','#5d4d40','#d0a570','#dab47e','#595047','#392e25'],
    'Gartenbaumläufer':['#9b7951','#6b5b43','#c9ad82','#d6bd94','#6a593f','#55483a']
  };

  function vogelillustration(art) {
    const [name] = art, palette = federfarben[name] || ['#879078','#596858','#d6c6a5','#e2d7bf','#66705b','#55483a'];
    const [koerper,fluegel,brust,kopf,akzent,schnabel]=palette;
    const svg=document.createElementNS(svgNS,'svg');svg.setAttribute('viewBox','0 0 240 160');svg.setAttribute('class','artenillustration');svg.setAttribute('role','img');svg.setAttribute('aria-label',`Illustration: ${name}`);
    const defs=document.createElementNS(svgNS,'defs'),gradient=document.createElementNS(svgNS,'linearGradient');gradient.id=`gefieder-${Math.random().toString(36).slice(2)}`;gradient.setAttribute('x1','0');gradient.setAttribute('y1','0');gradient.setAttribute('x2','1');gradient.setAttribute('y2','1');
    for(const [offset,color] of [['0%',kopf],['100%',koerper]]){const stop=document.createElementNS(svgNS,'stop');stop.setAttribute('offset',offset);stop.setAttribute('stop-color',color);gradient.append(stop)}defs.append(gradient);svg.append(defs);
    const add=(tag,attrs)=>{const e=document.createElementNS(svgNS,tag);for(const[k,v]of Object.entries(attrs))e.setAttribute(k,v);svg.append(e);return e};
    add('path',{d:'M48 124 Q64 117 79 105 M139 126 Q147 133 156 137 M153 125 Q162 132 171 136',fill:'none',stroke:'#746d59','stroke-width':'2','stroke-linecap':'round'});
    add('path',{d:'M73 87 C78 62 100 44 128 43 C146 42 161 52 165 67 C181 69 192 76 202 82 L179 90 C174 109 155 122 129 125 C105 128 85 116 76 103 L46 123 L54 101 L43 96 Z',fill:`url(#${gradient.id})`,stroke:'#544f43','stroke-width':'2','stroke-linejoin':'round'});
    add('path',{d:'M85 91 C101 68 129 64 153 77 C151 95 137 108 113 111 C101 108 91 101 85 91 Z',fill:fluegel,stroke:'#544f43','stroke-width':'1.4'});
    add('path',{d:'M110 91 C123 81 140 81 153 88 C150 104 138 114 121 117 C113 110 110 100 110 91 Z',fill:brust,opacity:'.96'});
    add('path',{d:'M122 47 C136 38 151 43 160 54 C165 62 164 72 159 79 C145 78 132 72 123 61 Z',fill:akzent,stroke:'#544f43','stroke-width':'1.2'});
    add('path',{d:'M147 59 C154 54 160 57 164 63 C160 69 153 70 147 66 Z',fill:'#f2eadc',opacity:'.9'});
    add('path',{d:'M170 68 L201 81 L170 83 Z',fill:schnabel,stroke:'#544f43','stroke-width':'1'});
    add('circle',{cx:'155',cy:'56',r:'3.2',fill:'#232925'});add('circle',{cx:'156',cy:'55',r:'1',fill:'#fffdf7'});
    add('path',{d:'M58 103 L46 123 M67 107 L57 127',fill:'none',stroke:'#544f43','stroke-width':'1.3'});
    for(let i=0;i<3;i++)add('path',{d:`M${100+i*9} ${83+i*2} q12 3 19 10`,fill:'none',stroke:'#ffffff','stroke-width':'1.5',opacity:'.46','stroke-linecap':'round'});
    add('path',{d:'M74 89 Q78 67 97 55',fill:'none',stroke:'#fff8e9','stroke-width':'2',opacity:'.42','stroke-linecap':'round'});
    return svg;
  }

  function artbild(eintrag, art) {
    const fenster = element('span', 'kartenbild');
    if (eintrag?.foto) {
      const foto = element('img');
      foto.src = eintrag.foto;
      foto.alt = '';
      fenster.append(foto);
    } else if (eintrag) {
      fenster.append(vogelillustration(art));
    } else {
      fenster.append(element('span', 'zielkreis'), icon('vogel', 'silhouette'));
    }
    return fenster;
  }

  function sammelkarte(karte, abschnitt) {
    const { art, id } = karte;
    const eintrag = daten.get(art[0]);
    const taste = element('button', `sammelkarte ${eintrag ? 'entdeckt' : 'verdeckt'}`);
    taste.type = 'button';
    taste.dataset.kartennummer = id;
    taste.dataset.vogelname = art[0].toLocaleLowerCase('de');
    taste.dataset.lebensraum = art[5].toLocaleLowerCase('de');
    taste.dataset.entdeckt = String(Boolean(eintrag));
    const kopf = element('span', 'kartenkopf');
    kopf.append(element('span', '', `#${nummer(id)}`), icon(eintrag ? 'haken' : 'schloss'));
    const fuss = element('span', 'kartenfuss');
    fuss.append(element('strong', '', eintrag ? art[0] : 'Unentdeckt'), element('small', '', eintrag ? `${eintrag.besuche} ${eintrag.besuche === 1 ? 'Besuch' : 'Besuche'}` : 'Kartenplatz'));
    taste.append(kopf, artbild(eintrag, art), fuss);
    taste.addEventListener('click', () => oeffneKarte(karte, abschnitt));
    return taste;
  }

  function rendereListe() {
    $('#album').replaceChildren(...kapitel.map(abschnitt => {
      const block = element('section', 'listengruppe');
      const kopf = element('div', 'listenkopf');
      kopf.append(element('h3', '', abschnitt.name), element('span', '', `${entdeckt(abschnitt)} / ${abschnitt.karten.length}`));
      const raster = element('div', 'kartenraster album-raster');
      for (const karte of abschnitt.karten) raster.append(sammelkarte(karte, abschnitt));
      block.append(kopf, raster);
      return block;
    }));
  }

  function oeffneKarte({ art, id }, abschnitt) {
    const [name, wissenschaftlich, , groesse, merkmale, lebensraum, nahrung, tipp] = art;
    const eintrag = daten.get(name);
    const inhalt = $('#karteninhalt');
    const label = element('p', 'rubrik', `Karte #${nummer(id)} · ${abschnitt.name}`);
    const titel = element('h2', '', eintrag ? name : 'Noch unentdeckt');
    titel.id = 'kartentitel';
    inhalt.className = eintrag ? 'entdeckt' : 'verdeckt';
    inhalt.replaceChildren(label, titel);
    const bildbereich = element('div', 'detail-bildbereich');
    const illustration = artbild(eintrag ? { foto: null } : null, art);
    illustration.classList.add('detailbild');
    bildbereich.append(illustration);
    if (eintrag?.foto) {
      const foto = artbild(eintrag);
      foto.classList.add('detailbild', 'detailfoto');
      foto.hidden = true;
      bildbereich.append(foto);
      const umschalter = element('div', 'detail-umschalter');
      const illTaste = element('button', 'aktiv', 'Illustration');
      const fotoTaste = element('button', '', 'Foto');
      illTaste.type = fotoTaste.type = 'button';
      illTaste.setAttribute('aria-pressed', 'true');fotoTaste.setAttribute('aria-pressed', 'false');
      illTaste.onclick = () => { illustration.hidden = false;foto.hidden = true;illTaste.classList.add('aktiv');fotoTaste.classList.remove('aktiv');illTaste.setAttribute('aria-pressed','true');fotoTaste.setAttribute('aria-pressed','false') };
      fotoTaste.onclick = () => { illustration.hidden = true;foto.hidden = false;fotoTaste.classList.add('aktiv');illTaste.classList.remove('aktiv');fotoTaste.setAttribute('aria-pressed','true');illTaste.setAttribute('aria-pressed','false') };
      umschalter.append(illTaste, fotoTaste);bildbereich.append(umschalter);
    }
    inhalt.append(bildbereich);
    if (eintrag) {
      const fakten = element('div', 'detail-fakten');
      for (const [schluessel, wert] of [['Größe', groesse], ['Lebensraum', lebensraum], ['Beobachtet', `${eintrag.besuche} ${eintrag.besuche === 1 ? 'Mal' : 'Mal'}`]]) {
        const kachel = element('article', 'faktenkachel');
        kachel.append(element('span', '', schluessel), element('strong', '', wert));fakten.append(kachel);
      }
      const kennzeichen = element('p', 'wissenschaftlich', wissenschaftlich);
      const notizen = element('div', 'detail-notizen');
      const notizlabel = element('label', 'notizlabel', 'Deine Notiz');
      notizlabel.htmlFor = 'kartennotiz';
      const notiz = element('textarea');
      notiz.id = 'kartennotiz';
      notiz.rows = 3;
      try { notiz.value = localStorage.getItem(`vn${name}`) || ''; } catch {}
      notiz.addEventListener('change', () => { try { localStorage.setItem(`vn${name}`, notiz.value); } catch {} });
      notizen.append(notizlabel, notiz);
      const gesang = element('a', 'gesang-link');
      gesang.href = `https://xeno-canto.org/species/${encodeURIComponent(wissenschaftlich.replaceAll(' ', '-'))}`;
      gesang.target = '_blank';gesang.rel = 'noopener noreferrer';
      gesang.append(icon('sichtung'), element('span', '', 'Gesang abspielen'), element('span', 'gesang-symbol', '〰'));
      inhalt.append(kennzeichen, fakten, gesang, notizen);
      if (eintrag.ort) inhalt.append(element('p', 'fundort-detail', `Zuletzt gesehen: ${eintrag.ort}`));
    } else {
      const taste = element('button', 'haupt', 'Fund eintragen');
      taste.type = 'button';
      taste.prepend(icon('plus'));
      taste.addEventListener('click', () => { $('#kartendialog').close(); sichtungsdialogOeffnen(); });
      inhalt.append(element('p', 'detail-hinweis', 'Diese Karte füllt sich, sobald du die Art beobachtest oder einem Foto zuordnest.'), taste);
    }
    $('#kartendialog').showModal();
  }

  return { start, aktualisiere, meldung };
})();
