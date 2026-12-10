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

  function artbild(eintrag) {
    const fenster = element('span', 'kartenbild');
    if (eintrag?.foto) {
      const foto = element('img');
      foto.src = eintrag.foto;
      foto.alt = '';
      fenster.append(foto);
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
    taste.append(kopf, artbild(eintrag), fuss);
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
    const illustration = artbild(null);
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
      gesang.append(icon('sichtung'), element('span', '', 'Gesang anhören'), element('span', 'gesang-symbol', '〰'));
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
