const sammelbuch = (() => {
  const proBogen = 8;
  const svgNS = 'http://www.w3.org/2000/svg';
  let kapitel = [], boegen = [], seite = 0, ansicht = 'buch', daten = new Map();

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
      if (zeit > Date.now() + 6e4) zeit = Date.now();
      while (meta[zeit] || fotos.has(zeit)) zeit++;
      const datei = $('#sichtungsfoto')?.files?.[0] || null;
      const ort = $('#sichtungsort')?.value.trim() || '';
      const neueArt = !daten.has(name);
      meta[zeit] = { art: name, hand: true, ohne: true, ort };
      speichern();
      if (datei) window.dispatchEvent(new CustomEvent('vogelbuch:foto-feldnotiz', { detail: { id: zeit, datei } }));
      seite = bogen;
      schliesseDialog($('#sichtungsdialog'));
      album();
      meldung(`${name} wurde in dein Album geklebt.`);
      if (neueArt) window.VogelFx?.feier(innerWidth / 2, innerHeight / 3, { anzahl: 28 });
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
    zeigeDialog($('#sichtungsdialog'));
    $('#sichtungssuche')?.focus();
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
    if(/Trochil|Colibri|hummingbird/i.test(taxon)){basis=156;sat=46;hell=43}
    else if(/Accipiter|Buteo|Falco|Milvus|Lanius/.test(taxon)){basis=27;sat=31;hell=40}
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

  function briefmarkenIllustration(art) {
    const [name] = art;
    const [body, wing, breast, head, accent, bill] = federfarben[name] || vogelpalette(name, art);
    const taxon = (art[1] || '').toLowerCase();
    const is = {
      hummingbird: /trochil|colibri|hummingbird/i.test(taxon) || /kolibri/i.test(name),
      owl: /strix|tyto|asio/.test(taxon),
      heron: /ardea|egretta|ciconia|platalea/.test(taxon),
      wader: /scolopax|cinclus|gallinago|charadrius|vanellus|recurvirostra/.test(taxon),
      water: /anas|anser|branta|alopochen|gallinula|fulica/.test(taxon),
      woodpecker: /dryocopus|dendrocopos|dendrocoptes|dryobates|picus|jynx/.test(taxon),
      raptor: /accipiter|buteo|falco|milvus|aquila|circus/.test(taxon),
      swift: /apus|hirundo|delichon/.test(taxon),
      pigeon: /columba|streptopelia/.test(taxon),
      corvid: /corvus|pica|garrulus|coloeus|nucifraga|aphelocoma/.test(taxon)
    };
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', '0 0 240 160');
    svg.setAttribute('class', 'artenillustration lowpoly-briefmarke');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', `Geometrische Vogelmarke: ${name}`);
    const add = (tag, attrs, parent = svg) => {
      const node = document.createElementNS(svgNS, tag);
      for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value));
      parent.append(node);
      return node;
    };
    const mix = (hex, amount) => {
      if (!/^#[0-9a-f]{6}$/i.test(hex)) return hex;
      return '#' + [1,3,5].map(i => {
        const c = parseInt(hex.slice(i,i+2),16);
        const v = amount > 0 ? c + (255-c)*amount : c*(1+amount);
        return Math.round(v).toString(16).padStart(2,'0');
      }).join('');
    };
    const polygon = (points, fill, extra = {}) => add('polygon', { points, fill, ...extra });
    const path = (d, fill, extra = {}) => add('path', { d, fill, ...extra });
    const defs = add('defs', {});
    const bodyShape = is.owl
      ? 'M83 112 Q76 82 96 62 Q119 43 145 60 Q169 78 157 116 Q139 137 108 130 Z'
      : is.heron || is.wader
        ? 'M75 111 Q88 88 117 88 Q144 88 158 109 Q145 126 116 127 Q91 126 75 111 Z'
        : is.hummingbird
          ? 'M91 105 Q100 83 119 80 Q139 78 150 96 Q151 115 131 122 Q108 125 91 105 Z'
          : is.raptor
            ? 'M57 105 Q74 77 112 72 Q149 71 174 99 Q159 124 120 130 Q82 128 57 105 Z'
            : is.water
              ? 'M49 105 Q66 79 112 79 Q157 80 181 106 Q159 130 112 130 Q72 127 49 105 Z'
              : is.woodpecker
                ? 'M91 116 Q82 90 99 66 Q115 49 137 59 Q157 74 150 111 Q131 137 106 130 Z'
                : is.swift
                  ? 'M76 104 Q92 80 126 81 Q151 84 164 105 Q144 121 116 121 Q92 117 76 104 Z'
                  : is.pigeon
                    ? 'M62 105 Q68 76 104 65 Q139 56 164 86 Q176 107 154 124 Q113 139 78 119 Z'
                    : is.corvid
                      ? 'M57 104 Q69 75 109 66 Q147 60 169 91 L195 100 L169 111 Q142 133 105 127 Q72 122 57 104 Z'
                      : 'M65 105 Q72 78 107 67 Q140 58 164 87 Q176 106 153 124 Q115 137 81 119 Z';
    const wingShape = is.swift
      ? 'M113 101 L35 42 L91 107 L27 105 L111 119 L207 54 L137 107 Z'
      : is.raptor
        ? 'M66 103 Q82 72 119 69 Q150 71 169 99 Q139 90 113 113 Q85 122 66 103 Z'
        : is.owl
          ? 'M91 102 Q96 68 124 65 Q151 69 155 102 Q127 120 91 102 Z'
          : is.hummingbird
            ? 'M111 100 L55 28 L91 93 L66 91 L115 115 L171 54 L132 103 Z'
            : 'M70 104 Q88 77 119 75 Q145 76 160 101 Q136 121 105 119 Q84 115 70 104 Z';
    const clip = add('clipPath', { id: 'bird-body' }, defs);
    add('path', { d: bodyShape }, clip);
    const wingClip = add('clipPath', { id: 'bird-wing' }, defs);
    add('path', { d: wingShape }, wingClip);

    // Flat habitat shapes, deliberately restrained so the bird stays dominant.
    add('circle', { cx: 120, cy: 78, r: 65, fill: '#fff', opacity: '.28' });
    polygon('18,129 44,104 65,132', mix(accent,.24), { opacity: '.72' });
    polygon('174,126 201,93 221,129', mix(wing,.16), { opacity: '.65' });
    polygon('25,135 80,124 119,136 173,123 218,137', '#8a9b70');
    path('M17 137 Q87 126 143 135 T224 132', 'none', { stroke:'#566b4c', 'stroke-width':2, 'stroke-linecap':'round' });

    // Tail and silhouette vary by bird family rather than forcing every species into one shape.
    if (is.hummingbird) polygon('98,101 44,137 91,116 63,151 111,119', wing);
    else if (is.swift) polygon('88,103 25,144 82,116 43,153 105,120', wing);
    else if (is.corvid || is.pigeon || is.raptor) polygon('83,105 18,145 76,118 48,153 98,120', wing);
    else polygon('86,106 29,142 80,117 55,148 103,120', wing);
    path(bodyShape, body);
    path(wingShape, wing);
    const bodyFacets = [
      ['72,100 99,76 118,91 99,119', mix(body,-.2)],
      ['99,76 128,72 145,94 118,105', mix(body,.18)],
      ['118,105 145,94 160,108 139,126 111,126', mix(breast,.08)],
      ['99,119 118,105 111,126 88,122', mix(breast,-.12)],
      ['128,72 148,83 145,94 128,89', mix(head,.18)]
    ];
    for (const [points, fill] of bodyFacets) polygon(points, fill, { 'clip-path':'url(#bird-body)' });
    const wingFacets = [
      ['74,103 97,81 112,92 96,112', mix(wing,.2)],
      ['97,81 124,75 145,91 112,102', mix(wing,-.18)],
      ['96,112 112,102 145,91 158,104 125,118', mix(wing,.12)],
      ['112,102 124,75 145,91', mix(accent,.12)]
    ];
    for (const [points, fill] of wingFacets) polygon(points, fill, { 'clip-path':'url(#bird-wing)' });

    if (is.heron) {
      path('M139 82 Q145 64 148 46 Q150 34 160 31 Q168 37 160 48 Q154 61 158 91 Z', head);
      polygon('149,35 157,12 164,35', mix(head,.12));
    } else if (is.hummingbird) {
      path('M135 87 Q140 66 150 57 Q159 52 165 61 Q169 75 153 91 Z', head);
      // Kolibri: langer, schmaler Schnabel; kompakter Körper und schmale, spitze Flügel.
      polygon('162,59 238,45 165,66', bill);
      polygon('163,64 226,49 166,68', mix(bill,.28));
    } else {
      add('circle', { cx: is.owl ? 145 : 151, cy: is.owl ? 58 : 57, r: is.owl ? 23 : 19, fill: head });
    }

    if (is.owl) {
      polygon('128,43 130,23 144,43', body);
      polygon('151,42 169,24 164,50', body);
      add('ellipse', { cx:137, cy:60, rx:10, ry:13, fill:mix(breast,.18) });
      add('ellipse', { cx:157, cy:60, rx:10, ry:13, fill:mix(breast,.18) });
      add('circle', { cx:139, cy:60, r:4, fill:'#272b2a' });
      add('circle', { cx:158, cy:60, r:4, fill:'#272b2a' });
    } else {
      add('circle', { cx:157, cy:55, r:3.4, fill:'#f8f2e7' });
      add('circle', { cx:158, cy:55, r:2, fill:'#202827' });
    }

    if (!is.hummingbird) {
      if (is.heron || is.wader) polygon('166,57 231,65 166,70', bill);
      else if (is.raptor) path('M168 54 Q184 55 184 64 Q180 73 171 70 Q178 66 174 62 Z', bill);
      else if (is.water) polygon('168,57 195,59 201,66 168,69', bill);
      else polygon('168,55 190,62 168,69', bill);
    }
    if (is.heron || is.wader) {
      path('M106 122 L99 153 M137 122 L141 153', 'none', { stroke:'#a44e39', 'stroke-width':2.4, 'stroke-linecap':'round' });
      path('M94 153 L103 153 M137 153 L146 153', 'none', { stroke:'#a44e39', 'stroke-width':2, 'stroke-linecap':'round' });
    } else if (!is.hummingbird && !is.swift) {
      path('M101 124 L99 143 M137 125 L139 143', 'none', { stroke:'#8c6145', 'stroke-width':2, 'stroke-linecap':'round' });
      path('M94 143 L104 143 M134 143 L144 143', 'none', { stroke:'#8c6145', 'stroke-width':1.8, 'stroke-linecap':'round' });
    }
    if (is.water) {
      polygon('94,140 108,140 114,145 99,145', accent);
      polygon('132,140 146,140 151,145 136,145', accent);
    }
    // A few clean facets on the plumage give every generated species the same low-poly visual language.
    polygon('91,89 108,78 119,88 105,101', mix(accent,.18), { opacity:'.92' });
    polygon('121,79 140,83 148,96 130,94', mix(head,.12), { opacity:'.9' });
    polygon('111,106 132,97 151,109 132,119', mix(breast,.16), { opacity:'.95' });
    polygon('80,108 98,111 88,124 69,117', mix(wing,-.12), { opacity:'.9' });
    return svg;
  }

  const erzeugteArtPNGs = new Map();
  const artPNGKey = 'vogelbuch-art-pngs-v3';
  try {
    const gespeichert = JSON.parse(localStorage.getItem(artPNGKey) || '{}');
    for (const [slug, png] of Object.entries(gespeichert)) if (typeof png === 'string' && png.startsWith('data:image/png')) erzeugteArtPNGs.set(slug, png);
  } catch {}
  async function erzeugeArtPNG(art) {
    const slug = artSlug(art[0]);
    if (erzeugteArtPNGs.has(slug)) return erzeugteArtPNGs.get(slug);
    const svg = briefmarkenIllustration(art), xml = new XMLSerializer().serializeToString(svg);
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
      const ersatz = () => { bild.remove(); if (!fenster.querySelector('.silhouette, .artenillustration')) fenster.append(briefmarkenIllustration(art)); };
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
        if (!fenster.querySelector('.silhouette, .artenillustration')) fenster.append(briefmarkenIllustration(art));
      });
    }
    fenster.append(bild);
    return fenster;
  }

  function vogelForm(art){
    const taxon=(art[1]||'').toLowerCase();
    if(/trochil|colibri|hummingbird/i.test(taxon)||/kolibri/i.test(art[0]))return 'motiv-kolibri';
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

  const ROTE_STUFE = { 'vom Aussterben bedroht': 'rl-1', 'stark gefährdet': 'rl-2', 'gefährdet': 'rl-3', 'Vorwarnliste': 'rl-v', 'extrem selten': 'rl-x' };
  const gezeigteKarten = new Set();
  const zeitFormat = zeit => new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(zeit);
  const reduzierteBewegung = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  const gezeigteArten = () => gezeigteKarten;
  const merkeGezeigt = name => gezeigteKarten.add(name);
  const kurzDatum = zeit => new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'short', year: 'numeric' }).format(zeit);
  const gueltigesDatum = wert => {
    if (wert === undefined || wert === null || wert === '') return null;
    const zeit = wert instanceof Date ? wert : new Date(wert);
    return Number.isFinite(zeit.getTime()) ? zeit : null;
  };

  function infokachel(titel, text, klasse = '') {
    const kachel = element('div', `infokachel ${klasse}`.trim());
    kachel.append(element('span', 'infokachel-titel', titel), element('p', '', text));
    return kachel;
  }

  function kennzahl(wert, bezeichnung) {
    const feld = element('div', 'kennzahl');
    feld.append(element('strong', '', String(wert)), element('span', '', bezeichnung));
    return feld;
  }

  function oeffneKarte({ art, id }, abschnitt) {
    const [name, wissenschaftlich, , groesse, merkmale, lebensraum, nahrung, tipp] = art;
    const eintrag = daten.get(name);
    const dialog = $('#kartendialog');
    const inhalt = $('#karteninhalt');
    const farben = federfarben[name] || vogelpalette(name, art);
    inhalt.className = eintrag ? 'entdeckt' : 'verdeckt';
    inhalt.style.setProperty('--vogel-a', farben[0]);
    inhalt.style.setProperty('--vogel-b', farben[2]);
    inhalt.style.setProperty('--vogel-akzent', farben[4]);
    inhalt.replaceChildren();

    const griff = element('span', 'sheet-griff');
    griff.setAttribute('aria-hidden', 'true');

    // ---- Medienbühne (Silhouette als Rückfall, darüber Tafel und eigenes Foto)
    const aufnahmen = (eintrag?.fotos?.length ? eintrag.fotos : eintrag?.foto ? [{ url: eintrag.foto, datum: eintrag.datum }] : []).map(aufnahme => ({ ...aufnahme }));
    const buehne = element('div', 'medienbuehne');
    const silhouette = artbild(null, art);
    silhouette.classList.add('buehne-silhouette');
    const tafel = element('img', 'buehne-tafel');
    tafel.alt = `${name}, Tafel`;
    tafel.addEventListener('load', () => tafel.classList.add('bereit'));
    tafel.addEventListener('error', () => tafel.remove());
    tafel.src = `./assets/${artSlug(name)}.png`;
    const foto = element('img', 'buehne-foto');
    foto.alt = `${name}, mein Foto`;
    buehne.append(silhouette, tafel);
    if (aufnahmen.length) buehne.append(foto);
    const kartenmarke = element('span', 'buehne-chip buehne-chip-links', `Karte #${nummer(id)}`);
    const statusmarke = element('span', `buehne-chip buehne-chip-rechts${eintrag ? ' ok' : ''}`, eintrag ? 'Entdeckt' : 'Noch unentdeckt');
    buehne.append(kartenmarke, statusmarke);

    // ---- Umschalter „Mein Foto“ ↔ „Tafel“
    const segment = element('div', 'segment');
    segment.setAttribute('role', 'group');
    segment.setAttribute('aria-label', 'Bildansicht');
    const fotoTaste = element('button', '', 'Mein Foto');
    const tafelTaste = element('button', '', 'Tafel');
    fotoTaste.type = tafelTaste.type = 'button';
    fotoTaste.disabled = !aufnahmen.length;
    segment.append(fotoTaste, tafelTaste);
    const setzeBuehne = ansichtName => {
      buehne.dataset.ansicht = ansichtName;
      fotoTaste.setAttribute('aria-pressed', String(ansichtName === 'foto'));
      tafelTaste.setAttribute('aria-pressed', String(ansichtName === 'tafel'));
    };
    fotoTaste.addEventListener('click', () => setzeBuehne('foto'));
    tafelTaste.addEventListener('click', () => setzeBuehne('tafel'));

    // ---- Fotoauswahl, Aufnahmezeit, Titelbild-Pin
    let aktiv = 0;
    const fotoinfo = element('p', 'foto-zeit');
    const galerie = element('div', 'fotoleiste');
    const pinTaste = element('button', 'sekundaer');
    pinTaste.type = 'button';
    const zeigeAufnahme = index => {
      const aufnahme = aufnahmen[index];
      if (!aufnahme) return;
      aktiv = index;
      foto.src = aufnahme.url;
      const zeit = gueltigesDatum(aufnahme.datum || aufnahme.id);
      const teile = [zeit ? zeitFormat(zeit) : 'Aufnahmezeit unbekannt'];
      if (aufnahme.p) teile.push(`Bestimmung: ${Math.round(aufnahme.p)} %`);
      fotoinfo.textContent = teile.join(' · ');
      galerie.querySelectorAll('button').forEach((knopf, nr) => { knopf.setAttribute('aria-pressed', String(nr === index)); knopf.classList.toggle('aktiv', nr === index); });
      const gepinnt = Boolean(aufnahme.coverPinned);
      pinTaste.textContent = gepinnt ? 'Titelbild lösen' : 'Als Titelbild';
      pinTaste.setAttribute('aria-pressed', String(gepinnt));
    };
    aufnahmen.forEach((aufnahme, index) => {
      if (aufnahmen.length < 2) return;
      const knopf = element('button', 'fotoknopf');
      knopf.type = 'button';
      knopf.setAttribute('aria-label', `Foto ${index + 1} von ${name} ansehen`);
      const mini = element('img');
      mini.src = aufnahme.url;
      mini.alt = '';
      knopf.append(mini);
      knopf.addEventListener('click', () => { zeigeAufnahme(index); setzeBuehne('foto'); });
      galerie.append(knopf);
    });
    pinTaste.addEventListener('click', () => {
      const aufnahme = aufnahmen[aktiv];
      if (!aufnahme?.id) return;
      const neu = !aufnahme.coverPinned;
      aufnahmen.forEach(eintragFoto => { eintragFoto.coverPinned = false; });
      aufnahme.coverPinned = neu;
      window.dispatchEvent(new CustomEvent('vogelbuch:cover-pin', { detail: { id: aufnahme.id, art: name, pinned: neu } }));
      zeigeAufnahme(aktiv);
    });
    if (aufnahmen.length) zeigeAufnahme(0);
    pinTaste.hidden = !aufnahmen.some(aufnahme => aufnahme.id);
    galerie.hidden = aufnahmen.length < 2;

    // ---- Entdeckermoment: beim ersten Fund blendet das Foto in 200 ms über die Silhouette
    const ersterFund = aufnahmen.length > 0 && !gezeigteArten().has(name);
    if (ersterFund && !reduzierteBewegung()) {
      setzeBuehne('start');
      requestAnimationFrame(() => requestAnimationFrame(() => setzeBuehne('foto')));
    } else {
      setzeBuehne(aufnahmen.length ? 'foto' : 'tafel');
    }
    if (aufnahmen.length) merkeGezeigt(name);

    // ---- Kopf mit Name, wissenschaftlichem Namen und Chips
    const kopf = element('header', 'karten-kopf');
    const titel = element('h2', 'artenname', name);
    titel.id = 'kartentitel';
    kopf.append(element('p', 'rubrik', abschnitt.name), titel, element('p', 'wissenschaftlich', wissenschaftlich));
    const chips = element('ul', 'chipreihe');
    if (groesse) chips.append(element('li', '', groesse));
    if (ROTE_LISTE[name]) {
      chips.append(element('li', ROTE_STUFE[ROTE_LISTE[name]] || '', ROTE_LISTE[name] === 'Vorwarnliste' ? 'Vorwarnliste NRW' : `Rote Liste NRW: ${ROTE_LISTE[name]}`));
    }
    if (chips.children.length) kopf.append(chips);

    inhalt.append(griff, buehne, segment, fotoinfo, galerie, kopf);

    // ---- Kennzahlen (nur bei entdeckten Arten)
    const beobachtungen = Array.isArray(eintrag?.beobachtungen) ? eintrag.beobachtungen : [];
    if (eintrag) {
      const zuletzt = gueltigesDatum(beobachtungen[0]?.datum || eintrag.datum);
      const zahlen = element('div', 'kennzahlen');
      zahlen.append(
        kennzahl(eintrag.besuche ?? (beobachtungen.length || 1), 'Besuche'),
        kennzahl(aufnahmen.length, aufnahmen.length === 1 ? 'Foto' : 'Fotos'),
        kennzahl(zuletzt ? kurzDatum(zuletzt) : '–', 'Zuletzt')
      );
      inhalt.append(zahlen);
    }

    // ---- Aktionen
    const aktionen = element('div', 'detail-aktionen');
    const eintragen = element('button', 'haupt', eintrag ? 'Weiteren Fund eintragen' : 'Fund eintragen');
    eintragen.type = 'button';
    eintragen.prepend(icon('plus'));
    eintragen.addEventListener('click', () => { schliesseDialog(dialog); sichtungsdialogOeffnen(); $('#gesehen').value = name; });
    const teilen = element('button', 'sekundaer', 'Als Karte teilen');
    teilen.type = 'button';
    teilen.hidden = !window.Feldpostkarte;
    teilen.addEventListener('click', async () => {
      const aufnahme = aufnahmen[aktiv];
      const bild = aufnahme?.url || (tafel.isConnected && tafel.classList.contains('bereit') ? tafel.src : '');
      teilen.disabled = true;
      try {
        const ergebnis = await window.Feldpostkarte.teilen({
          name, wissenschaftlich, bild, modus: aufnahme?.url ? 'foto' : 'tafel',
          datum: aufnahme ? gueltigesDatum(aufnahme.datum || aufnahme.id) : null,
          ort: beobachtungen[0]?.ort || '', farbe: farben[0], akzent: farben[4], entdeckt: Boolean(eintrag)
        });
        if (ergebnis === 'gespeichert') meldung(`Karte von ${name} gespeichert.`);
      } catch (fehler) {
        console.error('Karte teilen', fehler);
        meldung('Die Karte konnte nicht erstellt werden.');
      }
      teilen.disabled = false;
    });
    aktionen.append(eintragen, teilen, pinTaste);
    inhalt.append(aktionen);

    // ---- Bestimmungsmerkmale (3) und Infokacheln
    const merkmalBereich = element('section', 'detail-merkmale');
    const merkmalListe = element('ul', 'merkmalliste');
    for (const merkmal of String(merkmale || '').split(/,\s*/).filter(Boolean).slice(0, 3)) merkmalListe.append(element('li', '', merkmal));
    merkmalBereich.append(element('h3', '', 'Woran du ihn erkennst'), merkmalListe);
    inhalt.append(merkmalBereich);

    const kacheln = element('div', 'kacheln');
    if (lebensraum) kacheln.append(infokachel('Lebensraum', lebensraum));
    if (nahrung) kacheln.append(infokachel('Futter', nahrung));
    if (tipp) kacheln.append(infokachel('Tipp zum Anlocken', tipp, 'breit'));
    if (kacheln.children.length) inhalt.append(kacheln);

    // ---- Besuche und Notiz
    if (eintrag) {
      if (beobachtungen.length) {
        const verlauf = element('section', 'detail-verlauf');
        verlauf.append(element('h3', '', `Deine Besuche (${eintrag.besuche ?? beobachtungen.length})`));
        const fundliste = element('ol', 'besuchliste');
        for (const fund of beobachtungen.slice(0, 8)) {
          const zeile = element('li', 'besuch');
          if (fund.visitClusterId) zeile.dataset.visitClusterId = fund.visitClusterId;
          const vorschau = element('span', 'besuch-vorschau');
          if (fund.vorschau) { const bild = element('img'); bild.src = fund.vorschau; bild.alt = ''; vorschau.append(bild); }
          const zeit = gueltigesDatum(fund.datum);
          const text = element('span', 'besuch-text');
          text.append(element('strong', '', zeit ? zeitFormat(zeit) : 'Datum unbekannt'));
          text.append(element('span', '', fund.ort || 'Ort nicht angegeben'));
          if (fund.fotos) text.append(element('small', '', `${fund.fotos} ${fund.fotos === 1 ? 'Foto' : 'Fotos'}`));
          zeile.append(vorschau, text);
          fundliste.append(zeile);
        }
        verlauf.append(fundliste);
        if (beobachtungen.length > 8) verlauf.append(element('p', 'fundort-detail', `und ${beobachtungen.length - 8} ältere Besuche`));
        inhalt.append(verlauf);
      }
      const notizen = element('div', 'detail-notizen');
      const notizlabel = element('label', 'notizlabel', 'Deine Notiz');
      notizlabel.htmlFor = 'kartennotiz';
      const notiz = element('textarea');
      notiz.id = 'kartennotiz';
      notiz.rows = 3;
      try { notiz.value = localStorage.getItem(`vn${name}`) || ''; } catch { /* Speicher gesperrt */ }
      notiz.addEventListener('change', () => { try { localStorage.setItem(`vn${name}`, notiz.value); } catch { /* Speicher gesperrt */ } });
      notizen.append(notizlabel, notiz);
      inhalt.append(notizen);
    }

    // ---- Gesang (Wikimedia Commons)
    const gesang = element('div', 'gesangspieler');
    const abspielen = element('button', 'gesang-link');
    abspielen.type = 'button';
    abspielen.setAttribute('aria-label', `Gesang von ${name} abspielen`);
    const playIcon = icon('abspielen', 'gesang-playicon');
    const statusText = element('span', 'gesang-status', 'Tippen zum Abspielen');
    abspielen.append(playIcon, element('span', '', 'Gesang anhören'), statusText);
    const credit = element('a', 'gesang-credit', 'Aufnahme ansehen');
    credit.hidden = true; credit.target = '_blank'; credit.rel = 'noopener noreferrer';
    const alternative = element('a', 'gesang-alternative', 'Weitere Aufnahmen öffnen');
    alternative.href = `https://xeno-canto.org/species/${encodeURIComponent(wissenschaftlich.replace(/ /g, '-'))}`;
    alternative.target = '_blank'; alternative.rel = 'noopener noreferrer';
    const audioplayer = document.createElement('audio');
    audioplayer.preload = 'none';
    let audioUrl = '', audioSuche = null;
    const setzeSpiel = (spielt, text) => {
      playIcon.querySelector('use').setAttribute('href', spielt ? '#i-pause-audio' : '#i-abspielen');
      statusText.textContent = text;
      abspielen.classList.toggle('spielt', spielt);
    };
    const sucheGesang = () => {
      if (audioSuche) return audioSuche;
      if (typeof fetch !== 'function' || typeof URLSearchParams !== 'function') {
        statusText.textContent = 'Gesangssuche auf diesem Gerät nicht verfügbar';
        return Promise.resolve('');
      }
      const parameter = new URLSearchParams({
        action: 'query', generator: 'search', gsrsearch: `filetype:audio "${wissenschaftlich}" bird song`, gsrnamespace: '6',
        gsrlimit: '8', prop: 'imageinfo', iiprop: 'url|mime|extmetadata', format: 'json', origin: '*'
      });
      audioSuche = fetch(`https://commons.wikimedia.org/w/api.php?${parameter}`)
        .then(antwort => { if (!antwort.ok) throw new Error('Anfrage fehlgeschlagen'); return antwort.json(); })
        .then(antwortDaten => {
          const seite = Object.values(antwortDaten.query?.pages || {}).find(eintragSeite => eintragSeite.imageinfo?.[0]?.mime?.startsWith('audio/'));
          if (!seite) throw new Error('Keine Aufnahme');
          const info = seite.imageinfo[0];
          audioUrl = info.url;
          const kuenstler = info.extmetadata?.Artist?.value?.replace(/<[^>]*>/g, '') || 'unbekannt';
          credit.href = info.descriptionurl;
          credit.textContent = `${seite.title.replace('File:', '')} · ${kuenstler}`;
          credit.hidden = false;
          return audioUrl;
        })
        .catch(() => { audioSuche = null; audioUrl = ''; return ''; }); // nächster Tipp darf erneut suchen
      return audioSuche;
    };
    abspielen.addEventListener('click', async () => {
      if (!audioplayer.paused) { audioplayer.pause(); setzeSpiel(false, 'Pausiert'); return; }
      if (!audioUrl) {
        abspielen.disabled = true;
        statusText.textContent = 'Suche Aufnahme …';
        await sucheGesang();
        abspielen.disabled = false;
        if (!audioUrl) { if (statusText.textContent === 'Suche Aufnahme …') statusText.textContent = 'Keine Aufnahme gefunden'; return; }
      }
      if (audioplayer.getAttribute('src') !== audioUrl) audioplayer.src = audioUrl;
      try { await audioplayer.play(); setzeSpiel(true, 'Wiedergabe läuft'); }
      catch { setzeSpiel(false, 'Tippe erneut zum Abspielen'); }
    });
    audioplayer.addEventListener('ended', () => setzeSpiel(false, 'Erneut abspielen'));
    gesang.append(abspielen, credit, alternative);
    inhalt.append(gesang);
    dialog.addEventListener('close', () => { audioplayer.pause(); audioplayer.removeAttribute('src'); }, { once: true });

    if (!dialog.open) zeigeDialog(dialog);
    dialog.scrollTop = 0;

    if (ersterFund && !reduzierteBewegung() && window.VogelFx) {
      setTimeout(() => {
        const rechteck = buehne.getBoundingClientRect();
        window.VogelFx.feier(rechteck.left + rechteck.width / 2, rechteck.top + rechteck.height / 2, { anzahl: 24 });
        window.VogelFx.vibriere?.(20);
      }, 420);
    }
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
