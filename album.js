const sammelbuch = (() => {
  const proBogen = 8;
  const svgNS = 'http://www.w3.org/2000/svg';
  let kapitel = [], boegen = [], seite = 0, ansicht = 'buch', daten = new Map();
  let illustrationsnummer = 0;

  const nummer = wert => String(wert).padStart(2, '0');
  const artSlug = name => name.toLocaleLowerCase('de').replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

  function element(tag, klasse, text) {
    const knoten = document.createElement(tag);
    if (klasse) knoten.className = klasse;
    if (text !== undefined) knoten.textContent = text;
    return knoten;
  }

  function zeigeDialog(dialog) {
    if (typeof dialog.showModal === 'function') {
      dialog.showModal();
      return;
    }
    dialog.classList.add('dialog-fallback');
    dialog.setAttribute('open', '');
    document.body.classList.add('dialog-fallback-open');
  }

  function schliesseDialog(dialog) {
    if (dialog.classList.contains('dialog-fallback')) {
      dialog.removeAttribute('open');
      dialog.classList.remove('dialog-fallback');
      if (!document.querySelector('dialog.dialog-fallback[open]')) document.body.classList.remove('dialog-fallback-open');
      dialog.dispatchEvent(new Event('close'));
    } else if (typeof dialog.close === 'function') {
      dialog.close();
    } else {
      dialog.removeAttribute('open');
    }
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

  let katalogGroesse = 0;
  function baueKatalog() {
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
    const kapitelwahl = $('#kapitel');
    kapitelwahl.replaceChildren();
    for (const abschnitt of kapitel) {
      abschnitt.anfang = boegen.findIndex(bogen => bogen.abschnitt === abschnitt);
      kapitelwahl.add(new Option(`${nummer(abschnitt.index + 1)} · ${abschnitt.name}`, abschnitt.anfang));
    }
    const gesehen = $('#gesehen');
    const bekannteArten = new Set([...gesehen.options].map(option => option.value));
    const sichtungswahl = [...ARTEN].sort(([links], [rechts]) => links.localeCompare(rechts, 'de'));
    for (const [name] of sichtungswahl) if (!bekannteArten.has(name)) gesehen.add(new Option(name, name));
    seite = Math.max(0, Math.min(seite, boegen.length - 1));
    katalogGroesse = ARTEN.length;
  }

  function start() {
    baueKatalog();

    $('#kapitel').addEventListener('change', event => blaettere(Number(event.target.value)));
    $('#zurueck').addEventListener('click', () => blaettere(seite - 1));
    $('#weiter').addEventListener('click', () => blaettere(seite + 1));
    let wischStart = null;
    $('#doppelseite').addEventListener('pointerdown', event => {
      if (event.pointerType !== 'mouse') wischStart = event.clientX;
    }, { passive: true });
    $('#doppelseite').addEventListener('pointerup', event => {
      if (wischStart === null) return;
      const delta = event.clientX - wischStart;
      wischStart = null;
      if (Math.abs(delta) > 55) blaettere(seite + (delta < 0 ? 1 : -1));
    }, { passive: true });
    $('#sammelbuch').addEventListener('keydown', event => {
      if (event.target.closest('select') || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
      event.preventDefault();
      const aufKarte = event.target.closest('[data-kartennummer]');
      const vorher = seite;
      blaettere(seite + (event.key === 'ArrowRight' ? 1 : -1));
      if (aufKarte && vorher !== seite) $('#doppelseite [data-kartennummer]')?.focus({ preventScroll: true });
    });
    $('#buchansicht').addEventListener('click', () => ansichtWechseln('buch'));
    const kartenOeffnen = event => {
      const taste = event.target.closest('button.sammelkarte[data-kartennummer]');
      if (!taste) return;
      const id = Number(taste.dataset.kartennummer);
      const karte = boegen.flatMap(bogen => bogen.karten).find(eintrag => eintrag.id === id);
      const abschnitt = kapitel.find(eintrag => eintrag.karten.some(k => k.id === id));
      if (!karte || !abschnitt) return;
      event.preventDefault();event.stopPropagation();
      try { oeffneKarte(karte, abschnitt); }
      catch (fehler) {
        console.error('Kartenansicht', fehler);
        const inhalt = $('#karteninhalt');
        inhalt.replaceChildren(
          element('h2', '', karte.art[0]),
          element('p', '', karte.art[1] + ' · ' + karte.art[3] + '\n' + karte.art[7])
        );
        if (!$('#kartendialog').open) zeigeDialog($('#kartendialog'));
      }
    };
    // Capture-Phase: Karten bleiben auch auf Mobilgeräten antippbar, wenn ein Kind-Element den Klick abfängt.
    document.addEventListener('click', kartenOeffnen, true);
    $('#listenansicht').addEventListener('click', () => ansichtWechseln('liste'));

    for (const taste of document.querySelectorAll('[data-sichtung]')) taste.addEventListener('click', sichtungsdialogOeffnen);
    for (const taste of document.querySelectorAll('[data-schliessen]')) taste.addEventListener('click', () => schliesseDialog(taste.closest('dialog')));
    $('#profilAbzeichenTaste')?.addEventListener('click', () => $('#abzeichendialog').showModal());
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
      meta[zeit] = { art: name, hand: true, ohne: true, ort };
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
    if (katalogGroesse !== ARTEN.length) baueKatalog();
    daten = neueDaten;
    $('#artenstand').textContent = `${daten.size} / ${ARTEN.length} Arten`;
    $('#besuchstand').textContent = besuche;
    const badgeStand = $('#abzeichenstand');
    if (badgeStand) badgeStand.textContent = abzeichen.filter(([, verdient]) => verdient).length;
    $('#prozent').textContent = `${Math.round(daten.size / ARTEN.length * 100)} %`;
    const balken = $('#sammelfortschritt');
    balken.max = ARTEN.length;
    balken.value = daten.size;
    balken.setAttribute('aria-valuetext', `${daten.size} von ${ARTEN.length} Arten entdeckt`);
    const fehlende=$('#fehlendeArtenTipps');
    if(fehlende){
      const vorschlaege=ARTEN.filter(([name])=>!daten.has(name)).slice(0,3);
      fehlende.replaceChildren(...vorschlaege.map(([name,, ,groesse,merkmale,lebensraum,nahrung,tipp])=>{
        const karte=element('article','fehlende-art');
        karte.append(element('strong','',name),element('p','',`${lebensraum} · Nahrung: ${nahrung}`),element('small','',tipp));
        return karte;
      }));
      if(!vorschlaege.length)fehlende.append(element('p','','Du hast alle Arten entdeckt – großartig!'));
    }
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

  let buchFlip = null, buchAnimation = null, buchFlipStart = null, buchFlipObserver = null, buchFlipResize = null;
  function bereinigeFlipKlon(kopie) {
    kopie.removeAttribute('id');
    kopie.removeAttribute('data-kartennummer');
    kopie.querySelectorAll('[id], [data-kartennummer]').forEach(knoten => {
      knoten.removeAttribute('id');
      knoten.removeAttribute('data-kartennummer');
    });
    kopie.setAttribute('aria-hidden', 'true');
    kopie.inert = true;
    return kopie;
  }
  function entferneBuchFlip() {
    if (buchAnimation) { buchAnimation.onfinish = null; buchAnimation.cancel(); }
    buchFlipObserver?.disconnect();
    if (buchFlipResize) window.removeEventListener('resize', buchFlipResize);
    buchFlip?.remove();
    buchFlip = null; buchAnimation = null; buchFlipStart = null; buchFlipObserver = null; buchFlipResize = null;
  }
  function blaettere(neu) {
    if (neu === seite || neu < 0 || neu >= boegen.length) return;
    const fokus = document.activeElement;
    if (buchFlip) {
      const start = buchFlipStart;
      entferneBuchFlip();
      if (neu === start) { seite = neu; rendereBuch(); return; }
      rendereBuch();
    }
    const vorher = seite;
    const parent = $('#sammelbuch');
    const spread = $('#doppelseite');
    buchFlipStart = vorher;
    buchFlip = element('div', 'buch-flipblatt');
    const vorderseite = element('div', 'buch-flipseite buch-flip-vorn');
    const rueckseite = element('div', 'buch-flipseite buch-flip-hinten');
    vorderseite.append(bereinigeFlipKlon(spread.cloneNode(true)));
    buchFlip.append(vorderseite, rueckseite);
    parent.append(buchFlip);
    const messen = () => {
      const ziel = $('#doppelseite');
      if (!ziel || !buchFlip) return;
      const r = ziel.getBoundingClientRect(), p = parent.getBoundingClientRect();
      Object.assign(buchFlip.style, { left: (r.left-p.left-parent.clientLeft+parent.scrollLeft)+'px', top: (r.top-p.top-parent.clientTop+parent.scrollTop)+'px', width: r.width+'px', height: r.height+'px' });
    };
    messen();
    if (typeof ResizeObserver === 'function') { buchFlipObserver = new ResizeObserver(messen); buchFlipObserver.observe(parent); }
    buchFlipResize = messen;
    window.addEventListener('resize', buchFlipResize, { passive: true });
    seite = neu;
    rendereBuch();
    rueckseite.replaceChildren(bereinigeFlipKlon($('#doppelseite').cloneNode(true)));
    requestAnimationFrame(messen);
    const reduziert = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const dreid = CSS.supports('transform-style', 'preserve-3d');
    const animation = buchFlip.animate(
      reduziert || !dreid
        ? [{ opacity: .45 }, { opacity: 1 }]
        : [{ transform: 'rotateY(0deg)', opacity: 1 }, { transform: `rotateY(${neu > vorher ? -180 : 180}deg)`, opacity: 1 }],
      { duration: reduziert || !dreid ? 120 : 620, easing: 'cubic-bezier(.32,.72,0,1)', fill: 'forwards' }
    );
    buchAnimation = animation;
    animation.onfinish = () => {
      if (buchAnimation !== animation) return;
      entferneBuchFlip();
      if (fokus === $('#weiter') && $('#weiter').disabled) $('#zurueck').focus();
      if (fokus === $('#zurueck') && $('#zurueck').disabled) $('#weiter').focus();
    };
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
    'Elster':['#1c2224','#1f5a78','#f4f1ea','#f4f1ea','#1b4f62','#1a1a1a'],
    'Rabenkrähe':['#1e2124','#15181b','#23272a','#2a2e31','#101214','#222426'],
    'Nebelkrähe':['#303336','#1f2225','#a6a9ac','#a0a3a6','#1a1c1e','#222426'],
    'Rohrammer':['#2b2724','#7a5238','#e3d6bd','#f4f0e6','#5a3d2b','#4a4540'],
    'Turteltaube':['#9a8a7c','#6a553e','#d9a9a0','#a9b2b9','#2b2b2b','#4a4a4a'],
    'Tannenhäher':['#5a4334','#2b2623','#6b5040','#e9e2d6','#f3f0ea','#2b2b2b'],
    'Mäusebussard':['#6a4f3a','#4a3628','#e6dccb','#d9cdb8','#3a2a20','#46433b'],
    'Turmfalke':['#b46a3c','#6b4a35','#e6c9a0','#aab0b7','#222222','#3c3c3a'],
    'Habicht':['#5b5f66','#40444b','#e4e0da','#f0ece6','#2b2d31','#3a3a38'],
    'Rotmilan':['#9a5a32','#4a3a30','#c98a5e','#cfd0cc','#1f1f1f','#c9aa45'],
    'Waldkauz':['#8a6f55','#5e4a38','#bfa88c','#cdb89d','#2e2622','#e2c35a'],
    'Schleiereule':['#c7955a','#9c9aa0','#fbf5e8','#fbf6ea','#3b3027','#d9c7a5'],
    'Waldohreule':['#a77d4f','#6b4f35','#d3b184','#d9a45a','#2a2118','#2e2b27'],
    'Feldlerche':['#a58660','#7b6044','#ebdcc3','#d9c7a4','#4a3a2b','#a39a8c'],
    'Rauchschwalbe':['#27415f','#1e2f45','#f1dfc9','#b6523f','#a63f33','#222222'],
    'Mehlschwalbe':['#24344a','#1a2638','#fbfaf7','#fbfaf7','#ffffff','#222222'],
    'Gartenrotschwanz':['#6f7378','#5a4a3e','#d9792f','#f2efe8','#bd5a22','#222222'],
    'Gartengrasmücke':['#8a7d66','#6b604e','#d9ccb0','#cfc4a6','#4e463a','#6d6a60'],
    'Dorngrasmücke':['#8d8f93','#a05f38','#efe3d6','#fbf9f5','#7a4a2c','#6f6b64'],
    'Fitis':['#8b8d52','#6d7040','#efe9b0','#e4de9e','#5a5c33','#9c8a68'],
    'Grauschnäpper':['#8c867c','#6e6860','#e9e4da','#dcd6ca','#4a4640','#2e2c2a'],
    'Trauerschnäpper':['#26292c','#1c1f21','#f6f4ee','#f6f4ee','#ffffff','#26272a'],
    'Braunkehlchen':['#8c6a4a','#4a382b','#dc9a5c','#f1ece0','#f7f4ea','#2e2b28'],
    'Schwarzkehlchen':['#2a2a2c','#3b3735','#c9733a','#ece7dc','#f6f3ea','#222222'],
    'Neuntöter':['#8a8f94','#8b4a2e','#f2d3c4','#e8e2d9','#1d1d1d','#3a3a38'],
    'Pirol':['#e0b81c','#1d1d1d','#e8c421','#f1d03c','#1a1a1a','#b84a3e'],
    'Schafstelze':['#7a8a3d','#4f5a2a','#f0d42a','#f2e45a','#2a2a2a','#2f2f2a'],
    'Baumpieper':['#9a8a62','#6e6244','#eadcb6','#e5d8b0','#4a402a','#8a7a66'],
    'Wiesenpieper':['#8c8a60','#6c6a48','#e9e1c0','#e2dab5','#3f3d28','#6c5f50'],
    'Wasseramsel':['#4d3a2e','#3a2e26','#efede6','#fbfaf7','#2a211b','#33302c'],
    'Nachtigall':['#8b6b4a','#6f5336','#d9c7a8','#e6dac2','#a95a2e','#5a4a3b'],
    'Sprosser':['#7a6048','#5f4934','#cfc0a6','#b6a990','#8a4e2c','#5a4a3b'],
    'Mittelspecht':['#f1ecdf','#2a2d2e','#e9d9b0','#f5f1e4','#c8372f','#34332f'],
    'Kleinspecht':['#f4efe3','#2a2d2e','#f2efe6','#f8f4e8','#c8372f','#3a3935'],
    'Schwarzspecht':['#232628','#1a1c1d','#2a2d2f','#2f3234','#c8372f','#d8d3c3'],
    'Wendehals':['#9a8c78','#6b5c4b','#e5dac4','#d9ccb2','#4a3d2f','#6f665b'],
    'Teichhuhn':['#2f3a40','#3d3b34','#33414a','#2c3439','#c8372f','#e0c431'],
    'Blässhuhn':['#25292b','#1d2022','#2c3033','#2a2d30','#f7f7f4','#f2f0ea'],
    'Silberreiher':['#e4e3da','#d2d1c6','#f1f0ea','#f4f3ee','#c9c7b8','#e7c43b'],
    'Kormoran':['#1f2528','#262d31','#23292c','#2b3236','#d8b64a','#4b4f50'],
    'Haubentaucher':['#7a6a58','#5c5047','#f6f3ec','#f7f4ee','#b9692f','#c9645a'],
    'Lachmöwe':['#9fa9b0','#8f9aa2','#fbfbf9','#5a3a2f','#cf4a3c','#a8322d'],
    'Graugans':['#8a8378','#6c665c','#c9c2b4','#d6d0c3','#5a554c','#e1925a'],
    'Kanadagans':['#3b322a','#5a4c3e','#e7dfd2','#fbfaf6','#1c1c1c','#1d1d1d'],
    'Nilgans':['#b09a7f','#6a7a8a','#d8c8ae','#b9754a','#6a3f26','#d98a8c'],
    'Zippammer':['#8a6a4e','#6b4e37','#d6905a','#cfd2d3','#2a2a2a','#7a7a76'],
    'Zaunammer':['#7e7448','#6a5236','#e6d27a','#e8d65a','#1d1d1d','#8b8678'],
    'Kalifornienhäher':['#7b8585','#285f9a','#f0ece1','#2868a8','#367fbd','#282c30'],
    'Kalifornischer Buschhäher':['#7b8585','#285f9a','#f0ece1','#2868a8','#367fbd','#282c30'],
    'Grauammer':['#a3896a','#7b6249','#e6dcc6','#d9cbb0','#5c4a38','#b99a6a'],
    'Schlagschwirl':['#8a7a5a','#6d5f44','#e9e2cf','#e1d9c3','#4a402b','#6d6054'],
    'Waldschnepfe':['#8a6a45','#5a4330','#c9b08a','#b99f7c','#3a2d20','#a89070'],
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
    'Misteldrossel':['#786b5b','#5d5147','#e8ddc8','#eee4d2','#645548','#51463a'],
    'Rotdrossel':['#776854','#524c43','#e5d7bd','#eee0c8','#b9543b','#514438'],
    'Ringdrossel':['#353b3b','#272d2e','#d1d1c5','#d8d8cd','#e5e3d8','#393632'],
    'Erlenzeisig':['#8b9954','#596640','#c5c44f','#d3cf68','#3e4233','#3c352c'],
    'Bergfink':['#714d3d','#303235','#c77c55','#d9936c','#35383c','#44372f'],
    'Kernbeißer':['#997352','#5d4d40','#d0a570','#dab47e','#595047','#392e25'],
    'Gartenbaumläufer':['#9b7951','#6b5b43','#c9ad82','#d6bd94','#6a593f','#55483a']
  };

  function vogelpalette(name, art) {
    const taxon=art[1]||'',h=Array.from(name).reduce((sum,zeichen)=>sum+zeichen.charCodeAt(0),0)%19-9;
    let basis=34,sat=38,hell=51;
    if(/Accipiter|Buteo|Falco|Milvus|Lanius/.test(taxon)){basis=27;sat=31;hell=40}
    else if(/Strix|Tyto|Asio/.test(taxon)){basis=31;sat=27;hell=45}
    else if(/Anas|Anser|Branta|Alopochen|Gallinula|Fulica/.test(taxon)){basis=38;sat=22;hell=51}
    else if(/Ardea alba|Larus|Chroicocephalus/.test(taxon)){basis=45;sat=7;hell=76}
    else if(/Ardea|Phalacrocorax|Podiceps|Cinclus/.test(taxon)){basis=194;sat=9;hell=46}
    else if(/Hirundo|Delichon|Apus/.test(taxon)){basis=205;sat=22;hell=32}
    else if(/Oriolus|Motacilla|Emberiza/.test(taxon)){basis=55;sat=29;hell=53}
    else if(/Turdus|Luscinia|Saxicola|Muscicapa|Ficedula|Anthus|Sylvia|Curruca|Phylloscopus|Locustella/.test(taxon)){basis=32;sat=20;hell=52}
    else if(/Dryocopus|Dryobates|Dendrocoptes|Jynx/.test(taxon)){basis=0;sat=2;hell=28}
    const farbe=(offset,sa,li)=>`hsl(${(basis+h+offset)%360} ${Math.max(8,Math.min(49,sa))}% ${Math.max(22,Math.min(88,li))}%)`;
    return [farbe(0,sat,hell),farbe(-8,sat,hell-11),farbe(20,sat+7,hell+24),farbe(-3,sat,hell+31),farbe(2,sat+12,hell-4),farbe(-6,13,28)];
  }

  function vogelillustration(art) {
    const [name]=art,[koerper,fluegel,brust,kopf,akzent,schnabel]=federfarben[name]||vogelpalette(name,art);
    const taxon=(art[1]||'').toLowerCase();
    const specht=/dryocopus|dendrocopos|dendrocoptes|dryobates|picus|jynx/.test(taxon);
    const greif=/accipiter|buteo|falco|milvus/.test(taxon);
    const eule=/strix|tyto|asio/.test(taxon);
    const reiher=/ardea|egretta/.test(taxon);
    const wasser=/anas|anser|branta|alopochen|gallinula|fulica/.test(taxon);
    const watvogel=/scolopax|cinclus|gallinago|charadrius|vanellus/.test(taxon);
    const flug=/apus|hirundo|delichon/.test(taxon);
    const taube=/columba|streptopelia/.test(taxon);
    const rabenvogel=/corvus|pica|garrulus|coloeus|nucifraga|aphelocoma/.test(taxon);
    const form=eule?'eule':reiher?'reiher':watvogel?'watvogel':wasser?'wasser':specht?'specht':greif?'greif':flug?'flug':taube?'taube':rabenvogel?'rabenvogel':'singvogel';
    let koerperform=eule
      ? 'M91 119 C84 102 89 78 103 64 C112 55 130 53 144 61 C159 69 168 88 164 108 C159 126 143 135 124 134 C108 133 97 128 91 119 Z'
      : reiher||watvogel
        ? 'M78 112 C87 94 105 85 123 87 C141 88 153 99 155 112 C144 124 128 129 111 126 C96 124 85 120 78 112 Z'
        : specht
          ? 'M92 121 C84 105 85 80 100 62 C110 50 125 48 137 57 C149 67 154 84 153 105 L145 112 C139 128 125 136 110 133 C101 131 95 126 92 121 Z'
          : greif
        ? 'M57 102 C68 82 93 68 119 69 C143 70 160 83 169 99 C179 96 186 97 195 102 L169 109 C156 124 136 131 112 127 C88 124 68 115 57 102 Z'
        : wasser
          ? 'M48 104 C62 83 89 75 119 78 C145 79 166 91 175 103 L193 104 L171 112 C157 127 134 132 108 129 C81 126 60 117 48 104 Z'
          : taube
            ? 'M61 102 C66 82 84 64 105 60 C127 54 151 64 162 81 C169 91 169 102 164 111 C153 129 133 133 111 129 C90 127 73 117 61 102 Z'
            : rabenvogel
              ? 'M58 101 C67 81 88 65 111 63 C135 59 154 70 165 87 L198 94 L170 103 C159 120 140 128 116 127 C90 126 70 116 58 101 Z'
              : flug
                ? 'M75 99 C87 83 106 76 126 78 C144 80 157 90 161 101 C148 111 132 116 115 115 C98 114 84 108 75 99 Z'
              : 'M67 98 C71 83 83 68 101 62 C119 54 143 58 157 73 C164 80 167 88 168 94 C176 94 184 96 190 99 L170 105 C162 120 143 128 119 128 C96 128 77 119 67 106 C64 103 64 101 67 98 Z';
    const koerperformen={
      'Rotkehlchen':'M79 105 C77 87 91 69 111 65 C132 60 151 72 157 91 C163 111 148 128 127 131 C105 134 84 124 79 105 Z',
      'Zaunkönig':'M93 111 C88 96 96 79 110 74 C124 69 140 77 145 93 C150 107 141 121 127 124 C112 127 98 121 93 111 Z',
      'Schwanzmeise':'M89 107 C86 92 96 78 111 74 C127 70 143 78 148 92 C152 106 142 118 127 121 C111 123 94 117 89 107 Z',
      'Bachstelze':'M75 105 C82 87 102 77 122 80 C141 83 151 95 153 108 C140 119 122 124 103 120 C89 118 80 113 75 105 Z',
      'Gebirgsstelze':'M76 104 C84 84 104 76 123 79 C143 82 153 94 154 108 C140 120 121 124 102 120 C88 117 80 112 76 104 Z',
      'Eisvogel':'M82 108 C80 91 91 74 109 68 C129 61 150 72 157 91 C164 110 150 127 129 131 C108 134 87 124 82 108 Z',
      'Kernbeißer':'M70 105 C75 83 95 67 118 66 C142 65 159 82 162 101 C164 120 147 132 122 132 C98 132 77 122 70 105 Z',
      'Gimpel':'M74 106 C76 84 94 68 116 67 C138 66 155 81 158 101 C160 121 143 132 120 132 C98 132 78 122 74 106 Z',
      'Haussperling':'M70 105 C75 84 94 68 117 67 C139 66 156 82 159 101 C162 119 145 131 122 131 C98 131 77 122 70 105 Z',
      'Feldsperling':'M73 105 C77 84 95 69 117 68 C138 67 154 82 157 101 C160 119 144 130 122 130 C99 130 80 121 73 105 Z',
      'Mauersegler':'M86 104 C95 88 111 82 128 84 C143 86 153 95 157 103 C145 112 130 116 115 114 C102 113 92 109 86 104 Z'
      ,'Amsel':'M64 101 C71 83 92 69 117 67 C141 65 159 80 162 99 C164 116 148 127 125 129 C100 131 77 119 64 101 Z'
      ,'Singdrossel':'M72 104 C77 85 96 71 117 69 C140 67 156 82 159 100 C161 117 146 128 124 130 C102 131 82 120 72 104 Z'
      ,'Wacholderdrossel':'M66 103 C73 83 95 69 118 68 C142 67 160 82 162 101 C164 119 147 130 123 131 C99 131 78 120 66 103 Z'
      ,'Misteldrossel':'M58 103 C65 82 91 65 119 65 C147 65 166 82 169 103 C171 123 150 135 122 135 C94 134 69 121 58 103 Z'
      ,'Rotdrossel':'M73 105 C78 86 97 72 118 70 C140 69 156 83 159 101 C161 118 146 129 124 130 C102 131 83 120 73 105 Z'
      ,'Ringdrossel':'M66 104 C72 83 94 69 118 67 C143 66 161 82 163 102 C165 120 147 131 122 132 C98 131 77 120 66 104 Z'
    };
    if(koerperformen[name])koerperform=koerperformen[name];
    let fluegelpfad=greif
      ? 'M68 101 C81 78 108 65 131 70 C148 74 159 86 165 98 C147 91 127 92 108 103 C91 112 77 111 68 101 Z'
      : flug
        ? 'M113 100 C95 88 72 69 37 48 C57 81 79 103 103 111 C82 103 62 100 35 103 C65 116 86 121 112 116 C137 120 164 105 204 62 C171 77 143 90 119 101 Z'
        : eule
          ? 'M96 99 C96 77 108 64 125 63 C144 64 155 80 155 101 C143 114 126 121 108 116 Z'
        : specht
        ? 'M86 104 C91 83 107 69 127 68 C142 71 151 82 154 96 C143 107 126 116 107 120 C96 117 89 112 86 104 Z'
        : reiher||watvogel
          ? 'M87 108 C101 93 119 90 136 96 C126 108 112 116 97 117 Z'
        : wasser
          ? 'M67 103 C82 87 108 82 134 88 C147 92 155 100 158 108 C143 118 125 122 106 120 C89 117 75 111 67 103 Z'
          : taube
            ? 'M72 103 C82 82 105 70 127 73 C143 77 153 88 155 101 C142 115 123 122 103 117 C90 115 79 110 72 103 Z'
            : rabenvogel
              ? 'M68 101 C84 79 109 69 134 75 C146 79 155 88 158 99 C143 110 126 116 105 116 C89 114 76 109 68 101 Z'
              : 'M75 101 C85 88 99 78 116 75 C129 72 141 76 151 84 C146 100 132 113 113 118 C97 117 83 111 75 101 Z';
    const fluegelArten={
      'Buntspecht':'M85 105 C91 83 108 70 129 70 C144 73 152 85 154 98 C140 109 124 116 105 119 C95 116 88 112 85 105 Z',
      'Kleinspecht':'M88 104 C95 84 109 74 127 74 C141 77 149 88 151 100 C138 109 124 114 108 117 C98 114 91 110 88 104 Z',
      'Schwarzspecht':'M82 105 C90 81 109 67 132 68 C147 73 156 87 157 100 C142 111 126 119 104 121 C93 117 86 112 82 105 Z',
      'Mäusebussard':'M61 103 C75 79 101 66 128 70 C147 73 160 85 166 100 C149 94 130 96 111 107 C92 117 74 114 61 103 Z',
      'Habicht':'M66 103 C79 82 103 69 128 72 C146 75 158 86 164 99 C147 94 128 96 111 106 C94 115 77 113 66 103 Z',
      'Sperber':'M69 103 C82 83 105 72 128 75 C145 78 156 89 161 101 C146 96 129 98 111 107 C95 115 80 112 69 103 Z',
      'Turmfalke':'M67 103 C84 80 109 71 132 76 C146 80 155 89 159 99 C144 94 129 97 111 108 C94 117 78 113 67 103 Z',
      'Rotmilan':'M59 102 C75 78 101 65 127 69 C146 72 160 84 167 99 C149 92 131 93 111 105 C90 117 72 114 59 102 Z',
      'Ringeltaube':'M71 103 C77 81 98 66 121 67 C144 67 159 83 162 102 C164 120 147 131 123 131 C100 131 78 121 71 103 Z',
      'Türkentaube':'M76 104 C82 84 101 70 122 70 C143 70 157 84 160 102 C162 119 146 129 124 129 C103 129 84 120 76 104 Z',
      'Stockente':'M66 105 C73 83 96 69 121 70 C145 71 162 85 168 102 C158 106 151 116 138 123 C115 132 85 122 66 105 Z',
      'Eisvogel':'M84 105 C91 84 111 74 132 77 C146 81 153 92 154 103 C140 114 124 120 106 120 C96 117 89 112 84 105 Z',
      'Buchfink':'M73 103 C85 83 108 73 131 77 C146 81 155 91 157 102 C143 115 125 121 105 119 C91 116 80 111 73 103 Z',
      'Elster':'M68 103 C83 80 109 70 134 76 C149 81 157 91 160 102 C144 113 126 118 105 117 C89 114 76 110 68 103 Z',
      'Eichelhäher':'M70 102 C85 80 110 69 134 75 C149 80 157 91 159 102 C143 114 126 119 104 118 C88 115 77 110 70 102 Z',
      'Mauersegler':'M117 101 C94 87 70 66 36 42 C56 79 79 102 104 112 C81 103 58 101 29 104 C63 119 86 122 111 117 C138 121 168 103 210 54 C173 75 143 91 119 101 Z',
      'Rauchschwalbe':'M113 101 C95 88 73 69 39 48 C57 80 79 102 103 112 C82 105 61 102 34 104 C64 117 86 122 111 117 C136 121 164 104 205 60 C171 78 142 92 118 101 Z',
      'Mehlschwalbe':'M113 101 C96 89 75 70 43 50 C60 81 80 102 103 111 C83 105 64 102 39 104 C67 117 88 121 111 116 C135 120 160 104 198 64 C167 80 141 93 118 101 Z'
    };
    if(fluegelArten[name])fluegelpfad=fluegelArten[name];
    let kopfpfad=eule
      ? 'M118 66 C119 50 132 39 148 39 C164 39 175 52 174 67 C173 82 163 91 149 92 C134 91 121 82 118 66 Z'
      : reiher||watvogel
        ? 'M132 68 C132 56 140 48 151 49 C161 50 167 58 165 68 C164 77 158 83 149 83 C139 82 133 76 132 68 Z'
        : flug
          ? 'M124 68 C125 57 134 50 145 51 C156 52 162 60 160 70 C158 78 151 83 142 82 C132 81 126 76 124 68 Z'
          : taube
            ? 'M121 67 C121 51 134 42 149 43 C164 44 173 55 170 69 C168 80 161 86 151 87 C137 85 127 78 121 67 Z'
            : 'M125 69 C127 56 137 47 149 47 C161 47 169 57 168 68 C168 75 165 81 161 85 C147 85 135 79 125 69 Z';
    const kopfformen={
      'Eisvogel':'M117 66 C117 48 131 38 148 38 C166 39 177 52 174 68 C172 83 161 90 147 89 C130 87 119 80 117 66 Z',
      'Kernbeißer':'M119 67 C120 49 134 39 151 42 C168 44 175 57 171 72 C168 84 158 89 146 86 C132 83 122 77 119 67 Z',
      'Gimpel':'M121 67 C121 50 135 41 151 43 C166 45 173 57 170 71 C167 83 158 88 147 86 C134 84 124 77 121 67 Z',
      'Haussperling':'M124 68 C125 54 137 45 151 46 C165 48 171 59 168 72 C165 82 157 86 147 84 C136 82 127 76 124 68 Z',
      'Feldsperling':'M124 68 C125 54 137 45 151 46 C165 48 171 59 168 72 C165 82 157 86 147 84 C136 82 127 76 124 68 Z',
      'Blaumeise':'M123 67 C123 51 136 42 151 44 C165 46 172 57 169 70 C166 81 158 86 147 84 C135 82 126 76 123 67 Z',
      'Amsel':'M123 68 C124 53 136 44 150 45 C164 46 171 57 168 70 C166 80 157 85 147 84 C135 82 126 77 123 68 Z',
      'Singdrossel':'M124 68 C125 53 137 44 151 45 C165 46 172 57 169 70 C166 81 157 86 147 84 C136 82 127 77 124 68 Z',
      'Wacholderdrossel':'M120 68 C121 51 135 41 150 43 C166 45 174 57 171 71 C169 83 159 88 147 86 C133 84 122 78 120 68 Z',
      'Misteldrossel':'M121 67 C122 50 136 40 152 42 C168 44 176 57 173 72 C170 85 160 90 147 87 C133 84 123 78 121 67 Z',
      'Rotdrossel':'M124 68 C125 53 137 44 151 45 C165 46 172 57 169 70 C166 81 157 86 147 84 C136 82 127 77 124 68 Z',
      'Ringdrossel':'M122 67 C123 51 136 42 151 43 C167 44 175 56 172 71 C169 84 159 89 146 86 C133 84 123 78 122 67 Z'
    };
    if(kopfformen[name])kopfpfad=kopfformen[name];
    const svg=document.createElementNS(svgNS,'svg');svg.setAttribute('viewBox','0 0 240 160');svg.setAttribute('class',`artenillustration form-${form}`);svg.setAttribute('role','img');svg.setAttribute('aria-label',`Feldbuchzeichnung: ${name}`);
    const add=(tag,attrs)=>{const e=document.createElementNS(svgNS,tag);for(const[k,v]of Object.entries(attrs))e.setAttribute(k,v);svg.append(e);return e};
    const linie=(d,stroke='#685c48',width=1.2)=>add('path',{d,fill:'none',stroke,'stroke-width':String(width),'stroke-linecap':'round','stroke-linejoin':'round'});
    const fleck=(d,fill)=>add('path',{d,fill,stroke:'none'});
    const nummer=++illustrationsnummer,defs=document.createElementNS(svgNS,'defs');svg.prepend(defs);
    const hell=(f,p)=>/^#[0-9a-f]{6}$/i.test(f)?'#'+[1,3,5].map(k=>Math.round(parseInt(f.slice(k,k+2),16)+(255-parseInt(f.slice(k,k+2),16))*p).toString(16).padStart(2,'0')).join(''):f;
    const verlauf=(id,oben,mitte,unten)=>{const g=document.createElementNS(svgNS,'linearGradient');g.id=`v${nummer}-${id}`;g.setAttribute('x1','0');g.setAttribute('y1','0');g.setAttribute('x2','.7');g.setAttribute('y2','1');[[0,hell(mitte,.3)],[1,mitte]].forEach(([offset,farbe])=>{const s=document.createElementNS(svgNS,'stop');s.setAttribute('offset',String(offset));s.setAttribute('stop-color',farbe);g.append(s)});defs.append(g);return `url(#${g.id})`};
    const koerperton=verlauf('body','#fff8e9',koerper,fluegel),fluegelton=verlauf('wing',kopf,fluegel,koerper),brustton=verlauf('breast','#fffaf0',brust,koerper);
    // A soft wash and small botanical details make each card read like a field guide.
    add('ellipse',{cx:'119',cy:'82',rx:'96',ry:'64',fill:'#d9e3ce',opacity:'.42'});
    linie('M18 132 C64 123 108 128 148 121 S198 117 222 109','#806b4e',2.2);
    linie('M53 128 Q45 115 38 111 M190 119 Q198 106 207 102','#806b4e',1.5);
    fleck('M35 113 Q31 102 21 104 Q24 115 35 113 M207 103 Q209 92 221 91 Q220 102 207 103','#85956e');
    linie('M78 118 Q84 127 92 121 M142 119 Q147 126 155 120','#635941',1.7);
    fleck('M75 100 Q57 95 41 110 L27 126 Q50 118 75 111 Z',fluegel);
    fleck(koerperform,koerperton);
    fleck(fluegelpfad,fluegelton);
    fleck('M114 94 C126 86 140 89 152 98 C157 103 159 108 158 112 C149 119 137 123 124 121 C116 115 112 105 114 94 Z',brustton);
    if(['Graugans','Kanadagans','Nilgans'].includes(name))
      fleck('M143 67 C144 78 151 87 160 94 C169 100 173 105 167 112 C158 106 151 100 144 92 C137 84 135 75 138 67 Z',koerperton);
    fleck(kopfpfad,koerperton);
    // Fine, curved feather strokes add texture while keeping the small cards legible.
    linie(greif?'M77 99 Q102 74 133 78 M83 105 Q110 84 141 87 M91 110 Q117 94 148 96':'M83 100 Q103 82 126 82 M88 106 Q108 91 133 89 M96 111 Q116 99 139 96','#fff8e9',1.05);
    linie('M81 97 Q94 91 104 90 M87 103 Q99 98 110 97 M95 108 Q106 104 117 103',kopf,.8);
    linie('M70 101 Q56 111 38 122 M78 108 Q59 120 43 128',fluegel,1.05);
    // Fine warm pencil marks add feather grain without creating a hard outline.
    for(let i=0;i<8;i++){const x=92+i*5,y=94+(i%3)*3;linie(`M${x} ${y} q 8 -6 16 -7`,i%2?'#e7d8bc':'#7b6952',.55)}
    // Family-specific field marks retain the bird's identity even before it is discovered.
    if(['Haubenmeise','Seidenschwanz','Waldkauz'].includes(name))fleck('M132 54 Q139 34 151 47 L159 51 Q147 48 132 59 Z',akzent);
    if(['Feldlerche','Zaunkönig','Sommergoldhähnchen','Wintergoldhähnchen'].includes(name))fleck('M132 54 Q140 37 149 49 L159 53 Q147 50 132 60 Z',akzent);
    if(name==='Stockente')fleck('M135 54 Q150 46 163 56 L164 64 Q149 59 136 62 Z','#3a7865');
    if(['Buntspecht','Grünspecht','Mittelspecht','Kleinspecht','Schwarzspecht'].includes(name))fleck('M139 48 Q151 39 161 49 L161 56 Q150 52 139 57 Z','#c64d3e');
    if(['Buntspecht','Mittelspecht','Kleinspecht'].includes(name)){
      fleck('M78 96 Q98 74 119 77 L111 83 Q94 83 83 101 Z','#f6f1e4');
      for(const [x,y] of [[91,94],[103,87],[112,97],[126,88],[137,100]])add('ellipse',{cx:String(x),cy:String(y),rx:'2.2',ry:'3',fill:'#292d2a'});
      fleck('M105 118 Q84 127 62 146 L94 128 Z','#272c29');
    }
    if(name==='Schwarzspecht'){
      fleck('M78 96 Q100 73 121 78 L111 85 Q94 85 83 102 Z','#252a28');
      fleck('M134 49 Q150 35 164 48 L161 55 Q149 51 137 57 Z','#c64d3e');
      fleck('M104 117 Q82 128 59 148 L94 127 Z','#252a28');
    }
    if(name==='Pirol')fleck('M79 91 Q99 84 114 90 L106 111 Q88 108 79 102 Z','#27302d');
    if(name==='Rotkehlchen'||name==='Gartenrotschwanz')fleck('M121 84 Q140 76 158 90 L153 111 Q137 117 122 104 Z','#c67550');
    if(name==='Stieglitz')fleck('M139 51 Q153 47 163 59 L160 68 Q148 64 139 59 Z','#bd4d3e');
    if(name==='Blaumeise')fleck('M132 48 Q148 39 160 51 L161 57 Q146 53 134 59 Z','#557da0');
    if(name==='Kohlmeise')fleck('M139 69 L143 111 L149 70 Z','#252a27');
    if(name==='Mönchsgrasmücke')fleck('M132 49 Q148 39 163 51 L161 61 Q147 56 132 61 Z','#262928');
    if(name==='Kleiber'){
      fleck('M128 66 Q149 56 169 66 L167 72 Q149 68 130 74 Z','#282c2c');
      fleck('M84 94 Q108 77 132 80 L145 90 Q120 91 91 108 Z','#667e8a');
    }
    if(name==='Eisvogel'){
      fleck('M126 77 Q145 71 160 80 L157 85 Q141 80 128 84 Z','#292d2b');
      fleck('M123 88 Q141 86 153 94 L149 100 Q136 94 124 96 Z','#e48a45');
      fleck('M123 52 Q141 41 156 50 L160 56 Q142 51 126 60 Z','#317f91');
    }
    if(name==='Kanadagans'){
      fleck('M132 50 Q148 42 161 51 L160 70 Q154 78 148 77 L148 62 Q140 57 132 61 Z','#272c2b');
      fleck('M151 69 Q164 67 168 75 Q162 82 151 78 Z','#f2eee3');
    }
    if(name==='Nilgans')fleck('M157 57 Q165 53 168 61 L165 70 L158 68 Z','#9c5442');
    if(name==='Teichhuhn')fleck('M165 63 Q178 60 185 66 L184 71 Q175 70 165 72 Z','#bf5144');
    if(name==='Blässhuhn'){
      fleck('M157 47 Q166 48 169 58 L165 65 L154 62 Z','#f2eee5');
      fleck('M165 63 Q179 61 186 66 L185 71 Q175 70 165 72 Z','#f2eee5');
    }
    if(name==='Nebelkrähe')fleck('M70 97 C83 77 105 67 124 69 L143 82 L133 108 C116 118 92 116 70 105 Z','#9b9e99');
    if(name==='Tannenhäher')for(const [x,y] of [[91,94],[103,88],[112,101],[123,91],[134,101],[143,94]])add('ellipse',{cx:String(x),cy:String(y),rx:'1.6',ry:'2.3',fill:'#efe8d8'});
    if(name==='Stieglitz'){
      fleck('M132 49 Q148 42 160 53 L158 62 Q145 58 132 61 Z','#bd4d3e');
      fleck('M82 102 Q104 83 132 82 L151 92 Q129 94 104 111 Z','#d0a936');
    }
    if(['Buchfink','Bergfink','Gimpel','Grünfink','Erlenzeisig'].includes(name)){
      fleck('M83 100 Q105 82 130 82 L144 90 Q123 93 99 109 Z','#e9e3d3');
      if(name==='Buchfink'||name==='Bergfink')fleck('M100 88 Q119 81 137 86 L136 91 Q118 88 103 96 Z','#f5eee0');
      if(name==='Grünfink'||name==='Erlenzeisig')fleck('M84 103 Q103 87 126 86 L137 91 Q114 95 92 111 Z','#d0be57');
    }
    if(name==='Star'){
      for(const [x,y] of [[91,94],[103,101],[115,90],[126,104],[138,93],[146,106],[108,111],[132,85]])
        add('path',{d:`M${x} ${y} l 1.2 2.2 2.3 0.4 -1.7 1.5 0.4 2.3 -2.2 -1.1 -2 1.1 0.4 -2.3 -1.8 -1.5 2.4 -0.4 Z`,fill:'#f2ead6'});
    }
    if(name==='Schleiereule')linie('M122 55 Q136 39 149 48 Q165 39 175 56 Q176 73 160 81 Q148 91 136 81 Q120 74 122 55 Z','#eee5d3',2.4);
    if(['Kohlmeise','Blaumeise','Sumpfmeise','Tannenmeise','Haubenmeise','Feldsperling','Haussperling'].includes(name)){
      fleck('M143 70 Q153 65 161 72 L160 84 Q152 88 143 81 Z','#f5f0e2');
      linie('M80 91 Q105 79 133 83 M86 96 Q109 87 137 89',name.includes('Meise')?'#f5f0df':'#f1e6d3',1.8);
    }
    if(name==='Feldsperling')add('circle',{cx:'154',cy:'68',r:'3.2',fill:'#292923'});
    if(name==='Haussperling')fleck('M137 79 Q150 76 159 84 L155 96 Q145 94 137 88 Z','#31312d');
    if(['Eichelhäher','Tannenhäher','Elster'].includes(name)){
      fleck('M82 96 Q101 81 126 80 L139 89 Q117 90 91 108 Z',name==='Eichelhäher'?'#557e9d':'#292e2d');
      if(name==='Eichelhäher')for(let x=91;x<122;x+=7)linie(`M${x} 91 l4 7`,'#e4d8c3',1.6);
      if(name==='Elster')fleck('M104 116 Q84 128 63 145 L92 129 Z','#f8f6ec');
    }
    if(/Kalifornienhäher|Kalifornischer Buschhäher/i.test(name)||/aphelocoma/.test(taxon)){
      // Kalifornienhäher: blauer Kopf, Flügel und langer blauer Schwanz, grauer Rücken, helle Kehle.
      fleck('M119 48 Q139 34 162 47 L170 65 Q157 78 132 72 L119 61 Z','#2868a8');
      fleck('M78 95 Q103 73 135 77 L154 92 Q127 91 95 111 Z','#285f9a');
      fleck('M83 106 Q111 91 142 96 L151 106 Q125 113 99 118 Z','#f0ece1');
      fleck('M77 105 Q43 119 7 151 Q48 136 84 116 Z','#285f9a');
      fleck('M140 47 Q155 39 166 53 L165 62 Q153 57 142 61 Z','#367fbd');
      linie('M91 96 Q112 84 134 86 M96 102 Q117 91 140 94','#d7e5ef',1.4);
    }
    if(['Rauchschwalbe','Mehlschwalbe'].includes(name)){
      fleck('M126 76 Q145 69 162 78 L159 87 Q144 82 130 87 Z','#303636');
      fleck('M121 86 Q140 84 154 94 L149 105 Q135 98 123 99 Z',name==='Rauchschwalbe'?'#a9543d':'#f2eee4');
    }
    if(['Goldammer','Schafstelze','Baumpieper','Wiesenpieper'].includes(name)){
      fleck('M127 78 Q146 75 158 85 L154 97 Q140 92 126 91 Z',name==='Goldammer'||name==='Schafstelze'?'#d4bd58':'#a98450');
      if(name==='Baumpieper'||name==='Wiesenpieper')for(const [x,y] of [[124,94],[136,100],[146,92],[151,105]])add('ellipse',{cx:String(x),cy:String(y),rx:'1.5',ry:'3',fill:'#655345'});
    }
    if(name==='Schwanzmeise'){
      fleck('M133 48 Q146 38 159 49 L156 57 Q144 52 133 59 Z','#f7f3e7');
      fleck('M76 104 L0 137 L73 112 Z','#383b38');
    }
    if(name==='Wendehals'){
      for(const [x,y] of [[91,94],[101,89],[111,99],[121,91],[132,101],[140,92]])add('ellipse',{cx:String(x),cy:String(y),rx:'1.8',ry:'2.8',fill:'#665949'});
      linie('M82 87 Q104 75 128 82 M85 112 Q105 103 126 108','#6e5948',1.3);
    }
    if(['Graureiher','Silberreiher'].includes(name)){
      fleck('M153 56 C167 49 166 32 156 25 C149 20 151 13 159 8 C155 22 174 27 174 40 C174 54 167 64 160 72 Z',koerper);
      fleck('M163 12 L201 10 L166 18 Z',schnabel);
      linie('M98 123 L94 147 M141 123 L138 147 M91 147 L99 147 M135 147 L143 147','#71644d',1.6);
    }else{
      linie('M96 121 L94 133 M140 121 L142 133 M90 133 L98 133 M138 133 L146 133','#71644d',1.5);
    }
    // A soft facial disk, hooked bill, long bill or crest is more useful than a generic lock icon.
    if(eule){
      if(name==='Waldohreule')fleck('M117 48 L122 24 L137 45 Z M158 44 L178 22 L174 53 Z',koerper);
      add('ellipse',{cx:'140',cy:'65',rx:'10',ry:'14',fill:'none',stroke:brust,'stroke-width':'3'});
      add('ellipse',{cx:'159',cy:'65',rx:'10',ry:'14',fill:'none',stroke:brust,'stroke-width':'3'});
      add('circle',{cx:'142',cy:'64',r:'2',fill:'#292923'});add('circle',{cx:'160',cy:'64',r:'2',fill:'#292923'});
    }
    if((reiher||watvogel)&&name!=='Wasseramsel')fleck('M164 64 Q195 66 221 74 L164 71 Z',schnabel);
    else if(name==='Wasseramsel')fleck('M166 64 Q177 62 184 68 L183 72 Q175 70 166 72 Z',schnabel);
    else if(eule)fleck('M169 62 L180 68 L169 74 L165 68 Z',schnabel);
    else if(name==='Eisvogel'||name==='Gartenbaumläufer')fleck('M169 63 L226 76 L168 80 Z',schnabel);
    else if(name==='Kernbeißer')fleck('M168 61 Q188 61 199 73 Q187 83 168 78 Z',schnabel);
    else if(name==='Buntspecht'||name==='Grünspecht'||name==='Mittelspecht'||name==='Kleinspecht'||name==='Schwarzspecht')fleck('M168 64 L201 70 L168 75 Z',schnabel);
    else if(name==='Kolkrabe'||name==='Rabenkrähe'||name==='Saatkrähe'||name==='Dohle')fleck('M168 62 Q188 61 196 70 Q188 78 168 75 Z',schnabel);
    else if(name==='Fichtenkreuzschnabel'){
      fleck('M168 61 Q187 64 195 74 L168 72 Z',schnabel);fleck('M168 72 Q187 74 194 80 L168 77 Z',schnabel);
    }else if(['Mäusebussard','Turmfalke','Habicht','Rotmilan','Sperber','Neuntöter'].includes(name))fleck('M169 61 Q181 61 181 69 Q177 76 170 73 Q177 71 174 67 Z',schnabel);
    else if(['Stockente','Graugans','Kanadagans','Nilgans'].includes(name))fleck('M169 61 Q189 61 201 67 L200 73 L169 74 Z',schnabel);
    else fleck('M168 61 L191 68 L168 73 Z',schnabel);
    if(['Kohlmeise','Blaumeise','Buchfink','Grünfink','Stieglitz','Haussperling','Feldsperling','Gimpel','Kernbeißer','Goldammer'].includes(name))
      fleck('M168 62 Q181 62 188 68 L168 73 Z',schnabel);
    add('circle',{cx:'159',cy:'59',r:'3.2',fill:'#f7f1df',opacity:'.88'});
    add('circle',{cx:'159.3',cy:'59',r:'2',fill:'#292923'});

    // Distinct tail shapes and plumage patterns.
    if(['Schwanzmeise'].includes(name))fleck('M76 103 L5 132 L72 112 Z',fluegel);
    if(name==='Fasan')fleck('M75 103 L9 143 L73 113 L31 154 L84 118 Z',fluegel);
    if(name==='Rotmilan'){
      fleck('M75 102 L18 143 L73 113 L48 153 L85 118 Z',fluegel);
      fleck('M12 142 L25 140 L19 150 Z','#f2ead8');
    }
    if(name==='Elster')fleck('M76 103 Q44 121 4 153 Q51 133 81 115 Z','#282d2c');
    if(['Bachstelze','Gebirgsstelze'].includes(name))fleck('M76 105 Q47 120 18 153 Q52 135 81 115 Z','#292d2d');
    if(['Hausrotschwanz','Gartenrotschwanz'].includes(name))fleck('M76 105 Q49 121 23 149 Q55 133 81 115 Z','#bc5b42');
    if(['Bachstelze','Gebirgsstelze','Hausrotschwanz','Gartenrotschwanz','Elster','Eichelhäher','Nachtigall','Sprosser'].includes(name))fleck('M75 104 Q52 119 23 146 Q57 132 82 116 Z',fluegel);
    if(name==='Rauchschwalbe')fleck('M81 103 L13 144 L75 111 L37 154 L94 117 Z',fluegel);
    if(name==='Mehlschwalbe')fleck('M82 103 L23 139 L74 111 L45 149 L94 117 Z',fluegel);
    if(name==='Mauersegler')fleck('M89 102 Q63 75 31 52 Q54 91 85 113 L38 119 Q69 126 101 116 Z',fluegel);
    if(name==='Zaunkönig')fleck('M76 103 Q62 79 72 63 Q88 78 84 105 Z',fluegel);
    if(name==='Singdrossel'){
      for(const [x,y] of [[121,91],[134,96],[146,91],[117,103],[131,108],[146,104],[123,116],[139,117]])
        fleck(`M${x} ${y-3} Q${x+3} ${y-1} ${x+2} ${y+2} Q${x+1} ${y+5} ${x-1} ${y+3} Q${x-3} ${y+1} ${x} ${y-3} Z`,'#665344');
    }
    if(name==='Misteldrossel')for(const [x,y] of [[119,91],[134,96],[149,91],[115,105],[132,109],[149,104],[122,119],[140,120]])
      add('ellipse',{cx:String(x),cy:String(y),rx:'2.8',ry:'3.6',fill:'#665448',transform:`rotate(-18 ${x} ${y})`});
    if(name==='Wacholderdrossel'){
      fleck('M117 47 Q139 38 160 48 L165 62 Q149 57 132 61 L120 58 Z','#858987');
      fleck('M83 91 Q101 75 119 76 L128 83 L117 91 L98 98 Z','#9c745a');
      fleck('M151 99 Q161 95 167 101 L164 114 Q156 117 150 111 Z','#8d725a');
      for(const [x,y] of [[127,99],[140,107],[121,113],[145,118]])fleck(`M${x} ${y-3} Q${x+3} ${y-1} ${x+1} ${y+3} Q${x-1} ${y+4} ${x-2} ${y+1} Z`,'#625448');
    }
    if(name==='Rotdrossel'){
      fleck('M117 53 Q137 44 156 51 L161 57 Q141 53 124 62 Z','#e7dfca');
      fleck('M146 98 Q160 94 166 103 L163 119 Q153 121 145 113 Z','#b9543b');
      fleck('M143 52 Q157 46 165 56 L164 65 Q154 61 143 62 Z','#b9543b');
    }
    if(name==='Ringdrossel'){
      fleck('M120 90 Q138 84 155 94 L153 101 Q139 95 122 99 Z','#e6e3d8');
      fleck('M142 49 Q155 44 164 53 L164 60 Q153 56 143 59 Z','#e6e3d8');
    }
    if(['Ringeltaube','Türkentaube','Hohltaube','Turteltaube'].includes(name)){
      linie('M84 91 Q111 77 144 87','#eee6d4',2.3);
      if(name==='Ringeltaube')fleck('M149 72 Q154 68 160 72 L160 78 Q154 75 149 78 Z','#e8e2d4');
    }
    if(['Mauersegler','Rauchschwalbe','Mehlschwalbe'].includes(name))fleck('M108 87 L42 58 L96 94 L140 100 L205 69 L156 107 Z',fluegel);
    if(wasser){
      linie('M108 124 L106 140 M133 124 L132 140','#75684f',1.4);
      fleck('M100 140 L113 142 L108 145 L99 143 Z','#75684f');
      fleck('M126 140 L139 142 L134 145 L125 143 Z','#75684f');
    }
    if(reiher||watvogel){
      linie('M103 122 L99 151 M139 123 L137 151 M96 151 L102 151 M134 151 L140 151','#71644d',1.45);
    }else if(greif){
      linie('M95 123 Q91 130 96 132 M142 123 Q139 130 144 132','#554438',1.8);
      linie('M94 132 q-3 5 -6 0 M96 132 q2 5 5 1 M142 132 q-3 5 -6 0 M144 132 q2 5 5 1','#554438',1.3);
    }
    return svg;
  }

  const erzeugteArtPNGs = new Map();
  const artPNGKey = 'vogelbuch-art-pngs-v2';
  try {
    const gespeichert = JSON.parse(localStorage.getItem(artPNGKey) || '{}');
    for (const [slug, png] of Object.entries(gespeichert)) if (typeof png === 'string' && png.startsWith('data:image/png')) erzeugteArtPNGs.set(slug, png);
  } catch {}
  async function erzeugeArtPNG(art) {
    const slug = artSlug(art[0]);
    if (erzeugteArtPNGs.has(slug)) return erzeugteArtPNGs.get(slug);
    const svg = vogelillustration(art), xml = new XMLSerializer().serializeToString(svg);
    const url = URL.createObjectURL(new Blob([xml], { type: 'image/svg+xml;charset=utf-8' }));
    try {
      const bild = new Image(); bild.src = url; await bild.decode();
      const canvas = document.createElement('canvas'); canvas.width = 960; canvas.height = 1200;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#F7F4EC'; ctx.fillRect(0, 0, 960, 1200);
      ctx.strokeStyle = '#D8D1C1'; ctx.lineWidth = 12; ctx.strokeRect(24, 24, 912, 1152);
      ctx.strokeStyle = '#E7E0D2'; ctx.lineWidth = 3; ctx.strokeRect(44, 44, 872, 1112);
      ctx.fillStyle = '#E8EEE8'; ctx.beginPath(); ctx.arc(480, 475, 310, 0, Math.PI * 2); ctx.fill();
      ctx.drawImage(bild, 240, 245, 480, 320);
      ctx.fillStyle = '#285447'; ctx.textAlign = 'center'; ctx.font = '600 54px Georgia, serif';
      ctx.fillText(art[0], 480, 900, 820);
      ctx.fillStyle = '#687169'; ctx.font = '26px Arial, sans-serif';
      ctx.fillText(String(art[1] || '').toLocaleLowerCase('de'), 480, 956, 820);
      ctx.fillStyle = '#A28B59'; ctx.font = '600 18px Arial, sans-serif';
      ctx.fillText('VOGELBUCH · GARTENEDITION', 480, 1090, 820);
      const png = canvas.toDataURL('image/png');
      erzeugteArtPNGs.set(slug, png);
      try {
        const alle = Object.fromEntries(erzeugteArtPNGs);
        localStorage.setItem(artPNGKey, JSON.stringify(alle));
      } catch {}
      return png;
    } finally { URL.revokeObjectURL(url); }
  }
  window.vogelbuchErzeugeArtPNG = erzeugeArtPNG;

  function artbild(eintrag, art) {
    const fenster = element('span', `kartenbild ${vogelForm(art)}`);
    const farben=federfarben[art[0]]||vogelpalette(art[0],art);
    fenster.style.setProperty('--vogel-akzent',farben[4]);
    const bild = element('img');
    bild.alt = '';
    bild.loading = 'lazy';
    bild.decoding = 'async';
    bild.loading = 'lazy';
    bild.decoding = 'async';
    bild.fetchPriority = 'low';
    const slug = artSlug(art[0]), basis = `./assets/${slug}`, eigenesPNG = erzeugteArtPNGs.get(slug);
    const neuErgaenzt = /Automatisch ergänzte Art|Zusätzliche Art aus deiner Reise/.test(art[7] || '');
    if (neuErgaenzt) {
      const ersatz = () => { bild.remove(); if (!fenster.querySelector('.silhouette, .artenillustration')) fenster.append(vogelillustration(art)); };
      if (eigenesPNG) bild.src = eigenesPNG;
      else erzeugeArtPNG(art).then(png => { if (bild.isConnected) bild.src = png; }).catch(ersatz);
    } else if (eintrag?.foto) bild.src = eintrag.foto;
    else if (eigenesPNG) bild.src = eigenesPNG;
    else {
      bild.dataset.fallback = 'png';
      bild.src = basis + '.webp';
      bild.addEventListener('error', () => {
        if (bild.dataset.fallback === 'png') {
          bild.dataset.fallback = 'illustration';
          bild.src = basis + '.png';
          return;
        }
        bild.remove();
        if (!fenster.querySelector('.silhouette, .artenillustration')) fenster.append(vogelillustration(art));
      });
    }
    fenster.append(bild);
    return fenster;
  }

  function vogelForm(art){
    const taxon=(art[1]||'').toLowerCase();
    if(/strix|tyto|asio/.test(taxon))return 'motiv-eule';
    if(/ardea|egretta/.test(taxon))return 'motiv-reiher';
    if(/scolopax|cinclus|gallinago|charadrius|vanellus/.test(taxon))return 'motiv-watvogel';
    if(/anas|anser|branta|alopochen|gallinula|fulica/.test(taxon))return 'motiv-wasser';
    if(/dryocopus|dendrocopos|dendrocoptes|dryobates|picus|jynx/.test(taxon))return 'motiv-specht';
    if(/accipiter|buteo|falco|milvus/.test(taxon))return 'motiv-greif';
    if(/apus|hirundo|delichon/.test(taxon))return 'motiv-flug';
    if(/columba|streptopelia/.test(taxon))return 'motiv-taube';
    if(/corvus|pica|garrulus|coloeus|nucifraga/.test(taxon))return 'motiv-rabe';
    return 'motiv-singvogel';
  }

  // Rote Liste der Brutvogelarten Nordrhein-Westfalens, 7. Fassung (Stand Dezember 2021, Sudmann et al.)
  const ROTE_LISTE = window.ROTE_NRW = {
    'Turteltaube': 'vom Aussterben bedroht', 'Wendehals': 'vom Aussterben bedroht', 'Pirol': 'vom Aussterben bedroht', 'Braunkehlchen': 'vom Aussterben bedroht', 'Zaunammer': 'vom Aussterben bedroht', 'Grauammer': 'vom Aussterben bedroht',
    'Lachmöwe': 'stark gefährdet', 'Tannenhäher': 'stark gefährdet', 'Wiesenpieper': 'stark gefährdet',
    'Feldlerche': 'gefährdet', 'Teichhuhn': 'gefährdet', 'Rauchschwalbe': 'gefährdet', 'Waldschnepfe': 'gefährdet', 'Mehlschwalbe': 'gefährdet', 'Star': 'gefährdet', 'Habicht': 'gefährdet', 'Nachtigall': 'gefährdet', 'Feldsperling': 'gefährdet', 'Waldohreule': 'gefährdet', 'Baumpieper': 'gefährdet', 'Kleinspecht': 'gefährdet', 'Rohrammer': 'gefährdet',
    'Zippammer': 'extrem selten',
    'Türkentaube': 'Vorwarnliste', 'Turmfalke': 'Vorwarnliste', 'Neuntöter': 'Vorwarnliste', 'Wacholderdrossel': 'Vorwarnliste', 'Gartenrotschwanz': 'Vorwarnliste', 'Fitis': 'Vorwarnliste'
  };

  function sammelkarte(karte, abschnitt) {
    const { art, id } = karte;
    const eintrag = daten.get(art[0]);
    const taste = element('button', `sammelkarte ${eintrag ? 'entdeckt' : 'verdeckt'}`);
    taste.dataset.kartennummer = id;
    taste.dataset.vogelname = art[0].toLocaleLowerCase('de');
    taste.dataset.lebensraum = art[5].toLocaleLowerCase('de');
    taste.dataset.entdeckt = String(Boolean(eintrag));
    taste.dataset.fotos = String(eintrag?.fotos?.length || (eintrag?.foto ? 1 : 0));
    taste.setAttribute('aria-haspopup', 'dialog');
    taste.setAttribute('aria-label', `${art[0]}${eintrag ? ', entdeckt' : ', noch nicht entdeckt'} – Steckbrief öffnen`);
    taste.type = 'button';

    const titelFoto = eintrag?.foto || eintrag?.fotos?.[0]?.url;
    const bild = artbild(titelFoto ? { foto: titelFoto } : null, art);
    const jahr = typeof ERSTBESCHREIBUNG !== 'undefined' ? ERSTBESCHREIBUNG.get(art[0]) : null;
    const wissenschaft = element('span', 'marken-wissenschaft', (art[1] || '').toLocaleLowerCase('de'));
    bild.append(wissenschaft);
    if (titelFoto && !/Automatisch ergänzte Art|Zusätzliche Art aus deiner Reise/.test(art[7] || '')) bild.append(element('span', 'marken-fotolabel', `N° ${nummer(id)} · FOTO`));
    bild.append(element('span', 'marken-katalog', `N° ${nummer(id)}`));
    if (eintrag?.besuche > 1) bild.append(element('span', 'wiederfund-plakette', `×${eintrag.besuche}`));

    const fuss = element('span', 'kartenfuss');
    fuss.append(element('strong', '', art[0]));
    if (eintrag) {
      const letzte = eintrag?.beobachtungen?.[0]?.datum || eintrag?.datum;
      const zeitpunkt = letzte instanceof Date ? letzte.getTime() : Number(letzte);
      if (zeitpunkt > 0 && Date.now() - zeitpunkt < 90000) taste.classList.add('frisch-entdeckt');
      fuss.append(element('small', '', letzte ? `Zuletzt ${new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'short' }).format(letzte)}` : 'Entdeckt'));
    } else {
      const ungesehen = element('small', 'karten-ungesehen', 'Noch nicht gesehen');
      ungesehen.prepend(icon('abspielen', 'karten-audio'));
      fuss.append(ungesehen);
    }
    taste.append(bild, fuss);
    if (ROTE_LISTE[art[0]]) {
      taste.dataset.rote = ROTE_LISTE[art[0]] === 'Vorwarnliste' ? 'vorwarnung' : 'ja';
      const pl = element('span', 'rote-plakette', ROTE_LISTE[art[0]]);
      pl.setAttribute('aria-label', 'Rote Liste NRW: ' + ROTE_LISTE[art[0]]);
      bild.append(pl);
    }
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

  const artfotoCache = new Map();
  async function ladeArtfotos(wissenschaftlich, bereich) {
    const key = String(wissenschaftlich || '').trim().toLowerCase();
    if (!key) return;
    bereich.replaceChildren(element('p', 'artfoto-laden', 'Freie Artfotos werden gesucht …'));
    try {
      let bilder = artfotoCache.get(key);
      if (!bilder) {
        const parameter = new URLSearchParams({ action:'query', generator:'search', gsrsearch:`filetype:bitmap "${wissenschaftlich}"`, gsrnamespace:'6', gsrlimit:'8', prop:'imageinfo', iiprop:'url|extmetadata', iiurlwidth:'900', format:'json', origin:'*' });
        const antwort = await fetch(`https://commons.wikimedia.org/w/api.php?${parameter}`);
        if (!antwort.ok) throw new Error('Bildsuche nicht verfügbar');
        const daten = await antwort.json();
        const text = wert => new DOMParser().parseFromString(String(wert || ''), 'text/html').body.textContent.trim();
        bilder = Object.values(daten.query?.pages || {}).map(seite => {
          const info = seite.imageinfo?.[0], meta = info?.extmetadata || {};
          const lizenz = text(meta.LicenseShortName?.value);
          if (!info?.mime?.startsWith('image/') || !/^(CC0|Public domain|CC BY(?:-SA)?)/i.test(lizenz)) return null;
          return { url:info.thumburl || info.url, page:info.descriptionurl, titel:seite.title.replace(/^File:/,''), autor:text(meta.Artist?.value || meta.Credit?.value || 'Urheberangabe nicht verfügbar'), lizenz };
        }).filter(bild => bild?.url && bild?.page).slice(0,4);
        artfotoCache.set(key, bilder);
      }
      if (!bilder.length) { bereich.replaceChildren(element('p','artfoto-laden','Keine passenden frei lizenzierten Artfotos gefunden.')); return; }
      const raster = element('div','artfoto-raster');
      for (const foto of bilder) {
        const link = element('a','artfoto-kachel');
        link.href = foto.page; link.target = '_blank'; link.rel = 'noopener noreferrer';
        const bild = element('img'); bild.src = foto.url; bild.alt = `${wissenschaftlich} · ${foto.titel}`; bild.loading = 'lazy'; bild.decoding = 'async';
        link.append(bild,element('strong','',foto.autor || foto.titel),element('small','',foto.lizenz)); raster.append(link);
      }
      const kopf=element('div','artfoto-kopf');
      kopf.append(element('h3','','Artfotos ansehen'),element('span','','Freie Bilder · Wikimedia Commons'));
      bereich.replaceChildren(kopf,raster);
    } catch { bereich.replaceChildren(element('p','artfoto-laden','Artfotos sind gerade offline. Deine eigenen Aufnahmen und das Sammelbuch funktionieren weiter.')); }
  }

  function oeffneKarte({ art, id }, abschnitt) {
    const [name, wissenschaftlich, , groesse, merkmale, lebensraum, nahrung, tipp] = art;
    const eintrag = daten.get(name);
    const inhalt = $('#karteninhalt');
    const label = element('p', 'rubrik', `Karte #${nummer(id)} · ${abschnitt.name}`);
    const titel = element('h2', '', name);
    titel.id = 'kartentitel';
    inhalt.className = eintrag ? 'entdeckt' : 'verdeckt';
    inhalt.replaceChildren(label, titel);
    const bildbereich = element('div', 'detail-bildbereich');
    const illustration = artbild(eintrag ? { foto: null } : null, art);
    illustration.classList.add('detailbild');
    const tafelnBild = illustration.querySelector('img');
    if (tafelnBild) tafelnBild.alt = `${name}, Briefmarkentafel`;
    else { illustration.setAttribute('role', 'img'); illustration.setAttribute('aria-label', `${name}, illustrierte Briefmarkentafel`); }
    bildbereich.append(illustration);
    const aufnahmen = eintrag?.fotos?.length ? eintrag.fotos : eintrag?.foto ? [{url:eintrag.foto,datum:eintrag.datum}] : [];
    if (aufnahmen.length) {
      const foto = artbild({foto:aufnahmen[0].url}, art);
      foto.classList.add('detailbild', 'detailfoto');
      foto.querySelector('img').alt = `${name}, bestes gespeichertes Foto`;
      foto.hidden = true;
      bildbereich.append(foto);
      const umschalter = element('div', 'detail-umschalter');
      const illTaste = element('button', 'aktiv', 'Tafel');
      const fotoTaste = element('button', '', aufnahmen.length > 1 ? `Fotos (${aufnahmen.length})` : 'Mein Foto');
      illTaste.type = fotoTaste.type = 'button';
      illTaste.setAttribute('aria-pressed', 'true');fotoTaste.setAttribute('aria-pressed', 'false');
      const fotogalerie = element('div', 'detail-fotogalerie');
      fotogalerie.hidden = true;
      const fotoinfo = element('p','detail-foto-info');
      const bild = foto.querySelector('img');
      let aktiveAufnahme = 0;
      const titelbildTaste = element('button', 'detail-titelbild', 'Dieses Foto als Titelbild wählen');
      titelbildTaste.type = 'button';
      const zeigeTitelbildStatus = aufnahme => {
        const gepinnt = Boolean(aufnahme?.coverPinned);
        titelbildTaste.textContent = gepinnt ? 'Titelbild ausgewählt · lösen' : 'Dieses Foto als Titelbild wählen';
        titelbildTaste.setAttribute('aria-pressed', String(gepinnt));
        titelbildTaste.hidden = !aufnahme?.id || foto.hidden;
      };
      titelbildTaste.addEventListener('click', () => {
        const aufnahme = aufnahmen[aktiveAufnahme];
        if (!aufnahme?.id) return;
        const gepinnt = !aufnahme.coverPinned;
        aufnahmen.forEach(fotoEintrag => { fotoEintrag.coverPinned = false; });
        aufnahme.coverPinned = gepinnt;
        window.dispatchEvent(new CustomEvent('vogelbuch:cover-pin', { detail: { id: aufnahme.id, art: name, pinned: gepinnt } }));
        zeigeTitelbildStatus(aufnahme);
      });
      const zeigeFotoInfo = aufnahme => {
        const zeit = aufnahme.datum instanceof Date ? aufnahme.datum : new Date(aufnahme.datum || aufnahme.id || Date.now());
        const datum = Number.isFinite(zeit.getTime()) ? new Intl.DateTimeFormat('de-DE',{year:'numeric',month:'long',day:'numeric',hour:'2-digit',minute:'2-digit'}).format(zeit) : 'Aufnahmezeit unbekannt';
        const details = [datum];
        if (aufnahme.p) details.push(`Bestimmung: ${Math.round(aufnahme.p)} %`);
        fotoinfo.textContent = details.join(' · ');
      };
      zeigeFotoInfo(aufnahmen[0]);
      aufnahmen.forEach((aufnahme, index) => {
        const taste = element('button', `detail-fotoauswahl${index === 0 ? ' aktiv' : ''}`);
        taste.type = 'button';
        taste.setAttribute('aria-label', `${index === 0 ? 'Bestes Foto' : `Foto ${index + 1}`} von ${name} ansehen`);
        taste.setAttribute('aria-pressed', String(index === 0));
        const mini = element('img');mini.src = aufnahme.url;mini.alt = '';
        const zeitpunkt = aufnahme.datum ? new Date(aufnahme.datum) : null;
        const zeitText = zeitpunkt && Number.isFinite(zeitpunkt.getTime())
          ? new Intl.DateTimeFormat('de-DE', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).format(zeitpunkt)
          : '';
        taste.append(mini, element('span', '', (index === 0 ? 'Bestes Foto' : `Foto ${index + 1}`) + (zeitText ? ` · ${zeitText}` : '')));
        taste.addEventListener('click', () => {
          bild.src = aufnahme.url;
          aktiveAufnahme = index;
          bild.alt = `${name}, ${index === 0 ? 'bestes Foto' : `Foto ${index + 1}`}`;
          zeigeFotoInfo(aufnahme);
          zeigeTitelbildStatus(aufnahme);
          fotogalerie.querySelectorAll('button').forEach((knopf, nummer) => {
            const aktiv = nummer === index;knopf.classList.toggle('aktiv', aktiv);knopf.setAttribute('aria-pressed', String(aktiv));
          });
        });
        fotogalerie.append(taste);
      });
      const vergleichTaste = element('button', '', 'Vergleich');vergleichTaste.type = 'button';
      vergleichTaste.onclick = () => { bildbereich.dataset.vergleich = 'ja';illustration.hidden = false;foto.hidden = false;fotogalerie.hidden = aufnahmen.length < 2;illTaste.classList.remove('aktiv');fotoTaste.classList.remove('aktiv');vergleichTaste.classList.add('aktiv');zeigeTitelbildStatus(aufnahmen[aktiveAufnahme]) };
      illTaste.onclick = () => { delete bildbereich.dataset.vergleich;vergleichTaste.classList.remove('aktiv'); illustration.hidden = false;foto.hidden = true;fotogalerie.hidden = true;illTaste.classList.add('aktiv');fotoTaste.classList.remove('aktiv');illTaste.setAttribute('aria-pressed','true');fotoTaste.setAttribute('aria-pressed','false');zeigeTitelbildStatus(aufnahmen[aktiveAufnahme]) };
      fotoTaste.onclick = () => { delete bildbereich.dataset.vergleich;vergleichTaste.classList.remove('aktiv'); illustration.hidden = true;foto.hidden = false;fotogalerie.hidden = aufnahmen.length < 2;fotoTaste.classList.add('aktiv');illTaste.classList.remove('aktiv');fotoTaste.setAttribute('aria-pressed','true');illTaste.setAttribute('aria-pressed','false');zeigeTitelbildStatus(aufnahmen[aktiveAufnahme]) };
      umschalter.append(illTaste, fotoTaste, vergleichTaste);
      fotoTaste.onclick(); // zuerst das eigene Foto zeigen
      bildbereich.append(umschalter);
      if (aufnahmen.length > 1) bildbereich.append(fotogalerie);
      bildbereich.append(titelbildTaste, fotoinfo);
    }
    inhalt.append(bildbereich);
    const artfotoBereich=element('section','artfoto-bereich');
    void ladeArtfotos(wissenschaftlich,artfotoBereich);
    inhalt.append(artfotoBereich);
    const postkarte = element('section', 'postkarte');
    postkarte.setAttribute('aria-label', `Feldpostkarte ${name}`);
    const postkarteDrehung = element('div', 'postkarte-drehung');
    const postkarteVorn = element('div', 'postkarte-seite postkarte-vorn');
    const postkarteHinten = element('div', 'postkarte-seite postkarte-hinten');
    postkarteVorn.setAttribute('aria-hidden', 'false');
    postkarteHinten.setAttribute('aria-hidden', 'true');
    postkarteHinten.inert = true;
    const stempel = element('span', 'postkartenstempel', `#${nummer(id)}`);
    const erstjahr = typeof ERSTBESCHREIBUNG !== 'undefined' ? ERSTBESCHREIBUNG.get(name) : null;
    postkarteVorn.append(element('span', 'postkartenrubrik', 'Feldpostkarte · Vogelbuch'), element('strong', 'postkartentitel', name));
    if (erstjahr) postkarteVorn.append(element('span', 'postkartenjahr', `Erstbeschreibung ${erstjahr}`));
    postkarteVorn.append(stempel);
    const beobachtungen = eintrag?.beobachtungen || [];
    const ersterFund = beobachtungen[beobachtungen.length - 1];
    const fundDatum = ersterFund?.datum || eintrag?.datum;
    const rueckDatum = fundDatum ? new Intl.DateTimeFormat('de-DE',{year:'numeric',month:'long',day:'numeric'}).format(new Date(fundDatum)) : 'Noch nicht gesehen';
    const rueckOrt = ersterFund?.ort || eintrag?.ort || 'Ort nicht hinterlegt';
    const rueckLinks = element('div', 'postkarten-ruecklinks');
    const notizText = (() => { try { return localStorage.getItem(`vn${name}`) || 'Noch keine Feldnotiz.'; } catch { return 'Feldnotiz nicht verfügbar.'; } })();
    rueckLinks.append(element('span', 'postkartenrubrik', 'Feldnotiz'), element('p', 'postkarten-notiz', notizText));
    const trennlinie = element('span', 'postkarten-trennlinie');
    trennlinie.setAttribute('aria-hidden', 'true');
    const rueckRechts = element('div', 'postkarten-rueckrechts');
    const marke = element('div', 'postkarten-miniatur');
    const miniBild = element('img');
    miniBild.alt = '';
    miniBild.loading = 'lazy';
    miniBild.decoding = 'async';
    const miniBasis = `./assets/${artSlug(name)}`;
    miniBild.dataset.fallback = 'png';
    miniBild.src = miniBasis + '.webp';
    miniBild.addEventListener('error', () => {
      if (miniBild.dataset.fallback === 'png') {
        miniBild.dataset.fallback = 'illustration';
        miniBild.src = miniBasis + '.png';
        return;
      }
      miniBild.remove();
      marke.append(vogelillustration(art));
    });
    marke.append(miniBild);
    const tagesstempel = element('span', 'postkarten-tagesstempel', `${rueckDatum} · ${rueckOrt}`);
    rueckRechts.append(marke, tagesstempel);
    const merkmalListe = element('ul', 'postkarten-merkmale');
    for (const merkmal of merkmale.split(/,\s*/).map(wert => wert.trim()).filter(Boolean).slice(0, 3)) merkmalListe.append(element('li', '', merkmal));
    rueckRechts.append(merkmalListe);
    postkarteHinten.replaceChildren(rueckLinks, trennlinie, rueckRechts);
    const umdrehen = element('button', 'postkarte-umdrehen', 'Karte umdrehen');
    umdrehen.type = 'button';
    umdrehen.setAttribute('aria-pressed', 'false');
    umdrehen.addEventListener('click', () => {
      const gedreht = !postkarteDrehung.classList.contains('gedreht');
      postkarteDrehung.classList.toggle('gedreht', gedreht);
      postkarteVorn.inert = gedreht;
      postkarteVorn.setAttribute('aria-hidden', String(gedreht));
      postkarteHinten.inert = !gedreht;
      postkarteHinten.setAttribute('aria-hidden', String(!gedreht));
      umdrehen.setAttribute('aria-pressed', String(gedreht));
      umdrehen.textContent = gedreht ? 'Vorderseite zeigen' : 'Karte umdrehen';
    });
    postkarteDrehung.append(postkarteVorn, postkarteHinten);
    postkarte.append(postkarteDrehung);
    inhalt.append(postkarte, umdrehen);
    const kennzeichen=element('p','wissenschaftlich',wissenschaftlich);
    const fakten=element('div','detail-fakten');
    for(const [schluessel,wert] of [['Größe',groesse],['Lebensraum',lebensraum],['Nahrung',nahrung]]){
      const kachel=element('article','faktenkachel');kachel.append(element('span','',schluessel),element('strong','',wert));fakten.append(kachel);
    }
    const wissen=element('div','artenwissen');
    const merkmal=element('article','artenwissen-kachel');merkmal.append(element('span','wissen-zeichen','👀'),element('div','',undefined));
    merkmal.lastChild.append(element('strong','','Woran du ihn erkennst'),element('p','',merkmale));
    const tippKachel=element('article','artenwissen-kachel');tippKachel.append(element('span','wissen-zeichen','🌱'),element('div','',undefined));
    tippKachel.lastChild.append(element('strong','','So kannst du helfen'),element('p','',tipp));
    wissen.append(merkmal,tippKachel);
    if (ROTE_LISTE[name]) {
      const rote = element('article', 'artenwissen-kachel'); rote.append(element('span', 'wissen-zeichen', '🚩'), element('div', '', undefined));
      rote.lastChild.append(element('strong', '', ROTE_LISTE[name] === 'Vorwarnliste' ? 'Vorwarnliste in NRW' : `Rote Liste NRW: ${ROTE_LISTE[name]}`), element('p', '', 'Einstufung der Brutvögel Nordrhein-Westfalens (Rote Liste 2021). Deine Beobachtungen helfen bei Zählungen. Fundorte seltener Arten bitte nicht öffentlich posten.'));
      wissen.append(rote);
    }
    inhalt.append(kennzeichen,fakten,wissen);
    const aktionen = element('div', 'detail-aktionen');
    const fundTaste = element('button', 'haupt', eintrag ? 'Weiteren Fund eintragen' : 'Fund eintragen');
    fundTaste.type = 'button';
    fundTaste.prepend(icon('plus'));
    fundTaste.addEventListener('click', () => { schliesseDialog($('#kartendialog')); sichtungsdialogOeffnen(); $('#gesehen').value = name; });
    aktionen.append(fundTaste);
    inhalt.append(aktionen);
    if (eintrag) {
      const anzahl=element('p','fundort-detail',`Schon ${eintrag.besuche}× in deinem Album`);
      const verlauf=element('section','detail-verlauf');
      verlauf.append(element('h3','','Deine Beobachtungen'));
      const fundliste=element('ol','fundliste');
      const beobachtungen=Array.isArray(eintrag.beobachtungen)?eintrag.beobachtungen:[];
      for(const fund of beobachtungen.slice(0,8)){
        const zeile=element('li','besuch');
        const vorschau=element('span','besuch-vorschau');
        if(fund.vorschau){const bild=element('img');bild.src=fund.vorschau;bild.alt='';vorschau.append(bild)}
        const text=element('span','besuch-text');
        const zeit=fund.datum instanceof Date?fund.datum:new Date(fund.datum);
        const lesbar=Number.isFinite(zeit.getTime())?new Intl.DateTimeFormat('de-DE',{year:'numeric',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}).format(zeit):'Datum unbekannt';
        text.append(element('strong','',lesbar),element('span','',fund.ort||'Ort nicht angegeben'),element('small','',fund.fotos?`${fund.fotos} ${fund.fotos===1?'Foto':'Fotos'}`:'Ohne Foto'));
        zeile.append(vorschau,text);
        fundliste.append(zeile);
      }
      if(fundliste.childElementCount)verlauf.append(fundliste);
      if(beobachtungen.length>8)verlauf.append(element('p','fundort-detail',`und ${beobachtungen.length-8} ältere Beobachtungen`));
      if(beobachtungen.length)inhalt.append(verlauf);
      const notizen = element('div', 'detail-notizen');
      const notizlabel = element('label', 'notizlabel', 'Deine Notiz');
      notizlabel.htmlFor = 'kartennotiz';
      const notiz = element('textarea');
      notiz.id = 'kartennotiz';
      notiz.rows = 3;
      try { notiz.value = localStorage.getItem(`vn${name}`) || ''; } catch {}
      notiz.addEventListener('change', () => { try { localStorage.setItem(`vn${name}`, notiz.value); } catch {} });
      notizen.append(notizlabel, notiz);
      inhalt.append(anzahl,notizen);
      if (eintrag.ort) inhalt.append(element('p', 'fundort-detail', `Zuletzt gesehen: ${eintrag.ort}`));
    } else {
      inhalt.append(element('p', 'detail-hinweis', `Vielleicht entdeckst du ihn bald bei dir. Halte die Augen offen und ergänze deinen Fund, wenn du ihn siehst.`));
    }
    const gesang=element('div','gesangspieler');
    const abspielen=element('button','gesang-link');abspielen.type='button';abspielen.setAttribute('aria-label',`Gesang von ${name} abspielen`);
    const playIcon=icon('abspielen','gesang-playicon');abspielen.append(playIcon,element('span','','Gesang anhören'),element('span','gesang-status','Suche Aufnahme …'));
    const credit=element('a','gesang-credit','Aufnahme ansehen');credit.hidden=true;credit.target='_blank';credit.rel='noopener noreferrer';
    const alternative=element('a','gesang-alternative','Weitere Aufnahmen öffnen');alternative.href=`https://xeno-canto.org/species/${encodeURIComponent(wissenschaftlich.replace(/ /g,'-'))}`;alternative.target='_blank';alternative.rel='noopener noreferrer';
    const audioplayer=document.createElement('audio');audioplayer.preload='none';let audioUrl='',audioSuche;
    const sucheGesang=()=>{
      if(audioSuche)return audioSuche;
      if(typeof fetch!=='function'||typeof URLSearchParams!=='function'){abspielen.disabled=false;abspielen.querySelector('.gesang-status').textContent='Gesangssuche auf diesem Gerät nicht verfügbar';return Promise.resolve('')}
      const parameter=new URLSearchParams({action:'query',generator:'search',gsrsearch:`filetype:audio "${wissenschaftlich}" bird song`,gsrnamespace:'6',gsrlimit:'8',prop:'imageinfo',iiprop:'url|mime|extmetadata',format:'json',origin:'*'});
      audioSuche=fetch(`https://commons.wikimedia.org/w/api.php?${parameter}`).then(r=>{if(!r.ok)throw Error();return r.json()}).then(data=>{
        const page=Object.values(data.query?.pages||{}).find(p=>p.imageinfo?.[0]?.mime?.startsWith('audio/'));
        if(!page)throw Error();const info=page.imageinfo[0];audioUrl=info.url;
        const artist=info.extmetadata?.Artist?.value?.replace(/<[^>]*>/g,'')||'unbekannt';credit.href=info.descriptionurl;credit.textContent=`${page.title.replace('File:','')} · ${artist}`;credit.hidden=false;
        abspielen.disabled=false;abspielen.querySelector('.gesang-status').textContent='Tippen zum Abspielen';return audioUrl;
      }).catch(()=>{abspielen.disabled=false;abspielen.querySelector('.gesang-status').textContent='Keine Aufnahme gefunden';return ''});
      abspielen.disabled=true;return audioSuche;
    };
    abspielen.onclick=async()=>{
      if(audioplayer.paused){if(!audioUrl&&!await sucheGesang())return;if(audioplayer.src!==audioUrl)audioplayer.src=audioUrl;
        try{await audioplayer.play();playIcon.querySelector('use').setAttribute('href','#i-pause-audio');abspielen.querySelector('.gesang-status').textContent='Wiedergabe läuft'}catch{abspielen.querySelector('.gesang-status').textContent='Tippe erneut zum Abspielen'}}
      else{audioplayer.pause();playIcon.querySelector('use').setAttribute('href','#i-abspielen');abspielen.querySelector('.gesang-status').textContent='Pausiert'}
    };
    audioplayer.onended=()=>{playIcon.querySelector('use').setAttribute('href','#i-abspielen');abspielen.querySelector('.gesang-status').textContent='Erneut abspielen'};
    gesang.append(abspielen,credit,alternative);inhalt.append(gesang);
    $('#kartendialog').addEventListener('close',()=>audioplayer.pause(),{once:true});
    zeigeDialog($('#kartendialog'));
  }

  function oeffneArt(name) {
    for (const abschnitt of kapitel) {
      const karte = abschnitt.karten.find(eintrag => eintrag.art[0] === name);
      if (karte) { oeffneKarte(karte, abschnitt); return true; }
    }
    return false;
  }

  return { start, aktualisiere, meldung, oeffneArt };
})();
