/* Vogelbuch Plus – eigenständiges Zusatzmodul (keine Abhängigkeit von deinem restlichen Code)
   Einbinden VOR sammelbuch.js:  <script src="./vogelbuch-plus.js"></script>
   Stellt bereit: window.VogelFx, window.Garten, window.Feldpostkarte, window.Bildqualitaet            */
(() => {
  'use strict';

  const q = (selektor, wurzel = document) => wurzel.querySelector(selektor);
  const reduziert = () => Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const el = (tag, klasse, text) => {
    const knoten = document.createElement(tag);
    if (klasse) knoten.className = klasse;
    if (text !== undefined) knoten.textContent = text;
    return knoten;
  };
  const TAG = 864e5;

  /* ============================== Effekte & Toast ============================== */
  let toastKnoten = null, toastTimer = 0;

  const VogelFx = {
    feier(x, y, optionen = {}) {
      if (reduziert()) return;
      const anzahl = optionen.anzahl || 18;
      const farben = optionen.farben || ['#0666eb', '#00a86b', '#ffb020', '#ff4d6a', '#8a5cf6'];
      const huelle = el('div', 'fx-huelle');
      huelle.setAttribute('aria-hidden', 'true');
      document.body.append(huelle);
      for (let i = 0; i < anzahl; i++) {
        const feder = i % 5 === 0;
        const teil = feder ? el('span', 'fx-feder', '🪶') : el('span', 'fx-teil');
        teil.style.left = `${x}px`;
        teil.style.top = `${y}px`;
        if (!feder) teil.style.background = farben[i % farben.length];
        huelle.append(teil);
        const winkel = Math.random() * Math.PI * 2;
        const weite = 70 + Math.random() * 120;
        const dx = Math.cos(winkel) * weite;
        const dy = Math.sin(winkel) * weite + (feder ? 90 : 50);
        teil.animate?.([
          { transform: 'translate(0,0) rotate(0deg) scale(1)', opacity: 1 },
          { transform: `translate(${dx}px,${dy}px) rotate(${Math.round(Math.random() * 540 - 270)}deg) scale(.5)`, opacity: 0 }
        ], { duration: 800 + Math.random() * 600, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'forwards' });
      }
      setTimeout(() => huelle.remove(), 1600);
    },

    zaehle(knoten, nach, dauer = 700) {
      if (!knoten) return;
      const von = Number(knoten.dataset.wert || 0);
      knoten.dataset.wert = String(nach);
      if (reduziert() || von === nach) { knoten.textContent = String(nach); return; }
      const start = performance.now();
      const schritt = jetzt => {
        const t = Math.min(1, (jetzt - start) / dauer);
        const weich = 1 - Math.pow(1 - t, 3);
        knoten.textContent = String(Math.round(von + (nach - von) * weich));
        if (t < 1) requestAnimationFrame(schritt);
      };
      requestAnimationFrame(schritt);
    },

    vibriere(ms = 18) { try { navigator.vibrate?.(ms); } catch { /* optional */ } },

    toast(text, { aktion, beiAktion, dauer = 4200 } = {}) {
      if (!toastKnoten) {
        toastKnoten = el('div', 'vb-toast');
        toastKnoten.setAttribute('role', 'status');
        toastKnoten.setAttribute('aria-live', 'polite');
        document.body.append(toastKnoten);
      }
      clearTimeout(toastTimer);
      toastKnoten.replaceChildren(el('span', '', text));
      if (aktion) {
        const knopf = el('button', '', aktion);
        knopf.type = 'button';
        knopf.addEventListener('click', () => { toastKnoten.classList.remove('zeigt'); beiAktion?.(); });
        toastKnoten.append(knopf);
      }
      requestAnimationFrame(() => toastKnoten.classList.add('zeigt'));
      toastTimer = setTimeout(() => toastKnoten.classList.remove('zeigt'), dauer);
    }
  };
  window.VogelFx = VogelFx;

  /* ============================== Sheets: Wischen & Hintergrund ============================== */
  function sheetVerhalten() {
    for (const id of ['kartendialog', 'sichtungsdialog']) {
      const dialog = document.getElementById(id);
      if (!dialog || dialog.dataset.rvSheet) continue;
      dialog.dataset.rvSheet = '1';

      const schliessen = () => {
        if (dialog.classList.contains('dialog-fallback')) { dialog.querySelector('[data-schliessen]')?.click(); return; }
        if (!dialog.open) return;
        if (reduziert()) { dialog.close(); return; }
        dialog.classList.add('schliesst');
        setTimeout(() => { dialog.classList.remove('schliesst'); if (dialog.open) dialog.close(); }, 220);
      };

      // Tippen auf den abgedunkelten Hintergrund
      dialog.addEventListener('click', ereignis => { if (ereignis.target === dialog) schliessen(); });

      // Nach unten wischen (nur, wenn die Seite ganz oben steht und der Griff/Kopf berührt wird)
      let startY = null, dy = 0;
      dialog.addEventListener('touchstart', ereignis => {
        const oben = ereignis.touches[0].clientY - dialog.getBoundingClientRect().top;
        startY = dialog.scrollTop <= 0 && oben < 110 ? ereignis.touches[0].clientY : null;
        dy = 0;
      }, { passive: true });
      dialog.addEventListener('touchmove', ereignis => {
        if (startY === null) return;
        dy = ereignis.touches[0].clientY - startY;
        if (dy <= 0) { dialog.style.transform = ''; return; }
        dialog.style.animation = 'none';
        dialog.style.transition = 'none';
        dialog.style.transform = `translateY(${dy}px)`;
      }, { passive: true });
      dialog.addEventListener('touchend', () => {
        if (startY === null) return;
        startY = null;
        dialog.style.transition = 'transform .22s ease-out';
        if (dy > 110) {
          dialog.style.transform = 'translateY(100%)';
          setTimeout(() => { if (dialog.open) dialog.close(); }, 200);
        } else {
          dialog.style.transform = '';
        }
        dy = 0;
      });
      dialog.addEventListener('close', () => {
        dialog.style.transform = ''; dialog.style.transition = ''; dialog.style.animation = '';
        dialog.classList.remove('schliesst');
      });
    }
  }

  /* ============================== Seitenwechsel-Animation ============================== */
  function seitenAnimation() {
    const doppelseite = document.getElementById('doppelseite');
    if (!doppelseite || doppelseite.dataset.rvAnim) return;
    doppelseite.dataset.rvAnim = '1';
    let zuletzt = '';
    new MutationObserver(() => {
      const stand = q('#seitenstand')?.textContent || '';
      if (stand === zuletzt) return;
      zuletzt = stand;
      doppelseite.classList.remove('seite-wechsel');
      void doppelseite.offsetWidth;
      doppelseite.classList.add('seite-wechsel');
    }).observe(doppelseite, { childList: true });
  }

  /* ============================== Gartenwerk ============================== */
  const SPEICHER = 'vb-garten-v1';
  const AKTIONEN = [
    { id: 'wasser', titel: 'Frisches Wasser', text: 'Vogeltränke gereinigt und neu gefüllt', punkte: 5, pause: 1, emoji: '💧' },
    { id: 'futterstelle', titel: 'Futterstelle reinigen', text: 'Heiß ausgespült und trocken zurückgestellt', punkte: 10, pause: 7, emoji: '🧼' },
    { id: 'winter', titel: 'Winterfutter', text: 'Von November bis Februar sauber und trocken gefüttert', punkte: 5, pause: 1, emoji: '🌻', monate: [10, 11, 0, 1], saison: 'Nov–Feb' },
    { id: 'nistkasten', titel: 'Nistkasten aufhängen', text: 'Katzensicher und wetterabgewandt angebracht', punkte: 30, pause: 3650, emoji: '🏠' },
    { id: 'nistpflege', titel: 'Nistkasten reinigen', text: 'Altes Nest entfernt, nur trocken gesäubert', punkte: 15, pause: 300, emoji: '🧹', monate: [8, 9, 10, 11, 0, 1], saison: 'Sep–Feb' },
    { id: 'fenster', titel: 'Fenster sichern', text: 'Glasflächen außen sichtbar markiert', punkte: 25, pause: 3650, emoji: '🪟' },
    { id: 'wildblumen', titel: 'Wildblumen säen', text: 'Heimische Arten für Insekten und Samen', punkte: 20, pause: 180, emoji: '🌼' },
    { id: 'hecke', titel: 'Heimische Hecke pflanzen', text: 'Beeren, Dornen und Deckung zum Nisten', punkte: 30, pause: 180, emoji: '🌳' },
    { id: 'laub', titel: 'Laubecke stehen lassen', text: 'Futterplatz für Insekten, Amsel und Co.', punkte: 10, pause: 60, emoji: '🍂' },
    { id: 'giftfrei', titel: 'Giftfreier Monat', text: 'Ohne Pestizide und Schneckenkorn gegärtnert', punkte: 15, pause: 30, emoji: '🌿' }
  ];
  const STUFEN = [[0, 'Gartenneuling'], [25, 'Vogelfreund'], [75, 'Futterplatz-Profi'], [150, 'Gartenhüter'], [300, 'Vogelparadies'], [600, 'Naturschutz-Legende']];
  const ABZEICHEN = [
    { id: 'start', name: 'Erster Schritt', text: 'Erste Aktion erledigt', emoji: '🌱', ok: s => s.anzahl >= 1 },
    { id: 'wasser', name: 'Wasserstelle', text: '5× frisches Wasser', emoji: '💧', ok: s => (s.z.wasser || 0) >= 5 },
    { id: 'nest', name: 'Nistplatz', text: 'Nistkasten aufgehängt', emoji: '🏠', ok: s => (s.z.nistkasten || 0) >= 1 },
    { id: 'glas', name: 'Fensterretter', text: 'Fenster gesichert', emoji: '🪟', ok: s => (s.z.fenster || 0) >= 1 },
    { id: 'wild', name: 'Wildgarten', text: 'Wildblumen oder Hecke gepflanzt', emoji: '🌼', ok: s => (s.z.wildblumen || 0) + (s.z.hecke || 0) >= 1 },
    { id: 'winter', name: 'Wintergast-Helfer', text: '10× im Winter gefüttert', emoji: '🌻', ok: s => (s.z.winter || 0) >= 10 },
    { id: 'serie', name: 'Dranbleiber', text: '7 Tage in Folge aktiv', emoji: '🔥', ok: s => s.serie >= 7 },
    { id: 'viel', name: 'Allrounder', text: '8 verschiedene Aktionen', emoji: '🏅', ok: s => Object.keys(s.z).length >= 8 }
  ];

  const ladeLog = () => {
    try {
      const daten = JSON.parse(localStorage.getItem(SPEICHER));
      return Array.isArray(daten) ? daten.filter(e => e && typeof e.id === 'string' && Number.isFinite(e.t)) : [];
    } catch { return []; }
  };
  const speichereLog = log => { try { localStorage.setItem(SPEICHER, JSON.stringify(log)); } catch { /* voll oder gesperrt */ } };
  const tagSchluessel = zeit => { const d = new Date(zeit); return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`; };

  function auswerten(log) {
    const z = {}, letzte = {};
    let punkte = 0;
    for (const { id, t } of log) {
      const aktion = AKTIONEN.find(a => a.id === id);
      if (!aktion) continue;
      z[id] = (z[id] || 0) + 1;
      letzte[id] = Math.max(letzte[id] || 0, t);
      punkte += aktion.punkte;
    }
    const tage = new Set(log.map(e => tagSchluessel(e.t)));
    let serie = 0, lauf = new Date();
    if (!tage.has(tagSchluessel(lauf))) lauf = new Date(lauf.getTime() - TAG);
    while (tage.has(tagSchluessel(lauf))) { serie++; lauf = new Date(lauf.getTime() - TAG); }
    return { punkte, z, letzte, serie, anzahl: log.length };
  }

  function aktionsStatus(aktion, s, jetzt) {
    if (aktion.monate && !aktion.monate.includes(new Date(jetzt).getMonth())) return { frei: false, text: `Nur ${aktion.saison}` };
    const letzte = s.letzte[aktion.id];
    if (!letzte) return { frei: true, text: 'Tippen zum Eintragen' };
    if (aktion.pause === 1) return tagSchluessel(letzte) === tagSchluessel(jetzt) ? { frei: false, text: 'Heute erledigt', erledigt: true } : { frei: true, text: 'Tippen zum Eintragen' };
    const rest = letzte + aktion.pause * TAG - jetzt;
    if (rest <= 0) return { frei: true, text: 'Wieder möglich' };
    if (aktion.pause >= 365) return { frei: false, text: 'Erledigt', erledigt: true };
    return { frei: false, text: `Wieder in ${Math.ceil(rest / TAG)} Tg.`, erledigt: true };
  }

  function stufe(punkte) {
    let index = 0;
    STUFEN.forEach(([ab], i) => { if (punkte >= ab) index = i; });
    const naechste = STUFEN[index + 1];
    return { name: STUFEN[index][1], naechste, anteil: naechste ? (punkte - STUFEN[index][0]) / (naechste[0] - STUFEN[index][0]) : 1 };
  }

  let gartenWurzel = null;

  function gartenRendern(neuesAbzeichen = '') {
    if (!gartenWurzel) return;
    const log = ladeLog();
    const s = auswerten(log);
    const jetzt = Date.now();
    const st = stufe(s.punkte);
    const nur = (id) => q(id, gartenWurzel);

    VogelFx.zaehle(nur('#gwPunkte'), s.punkte);
    nur('#gwStufe').textContent = st.name;
    nur('#gwNaechste').textContent = st.naechste ? `${st.naechste[0] - s.punkte} bis ${st.naechste[1]}` : 'Höchste Stufe erreicht';
    requestAnimationFrame(() => { nur('#gwBalken').style.width = `${Math.round(st.anteil * 100)}%`; });
    const serie = nur('#gwSerie');
    serie.hidden = s.serie < 1;
    serie.textContent = `🔥 ${s.serie} ${s.serie === 1 ? 'Tag' : 'Tage'} in Folge`;

    nur('#gwRaster').replaceChildren(...AKTIONEN.map(aktion => {
      const status = aktionsStatus(aktion, s, jetzt);
      const kachel = el('button', `gw-kachel${status.erledigt ? ' erledigt-still' : ''}`);
      kachel.type = 'button';
      kachel.dataset.aktion = aktion.id;
      kachel.setAttribute('aria-disabled', String(!status.frei));
      kachel.append(
        el('span', 'gw-emoji', aktion.emoji),
        el('strong', '', aktion.titel),
        el('p', '', aktion.text)
      );
      const fuss = el('span', 'gw-fuss');
      fuss.append(el('span', 'gw-status', status.text), el('span', 'gw-plus', `+${aktion.punkte}`));
      kachel.append(fuss);
      return kachel;
    }));

    nur('#gwAbz').replaceChildren(...ABZEICHEN.map(abz => {
      const verdient = abz.ok(s);
      const eintrag = el('li', `${verdient ? 'verdient' : ''}${neuesAbzeichen === abz.id ? ' neu' : ''}`);
      eintrag.append(el('span', 'gw-medal', abz.emoji), el('strong', '', abz.name), el('small', '', verdient ? abz.text : `Offen: ${abz.text}`));
      return eintrag;
    }));
  }

  function aktionAusfuehren(id, kachel) {
    const aktion = AKTIONEN.find(a => a.id === id);
    if (!aktion) return;
    const logVorher = ladeLog();
    const vorher = auswerten(logVorher);
    const status = aktionsStatus(aktion, vorher, Date.now());
    if (!status.frei) { VogelFx.toast(status.erledigt ? 'Das hast du schon erledigt – danke!' : `Gerade nicht sinnvoll: ${status.text}`); return; }

    const eintrag = { id, t: Date.now() };
    const logNachher = [...logVorher, eintrag];
    speichereLog(logNachher);
    const nachher = auswerten(logNachher);
    const neu = ABZEICHEN.find(abz => abz.ok(nachher) && !abz.ok(vorher));

    const rechteck = kachel?.getBoundingClientRect();
    if (rechteck) VogelFx.feier(rechteck.left + rechteck.width / 2, rechteck.top + rechteck.height / 2, { anzahl: neu ? 30 : 14 });
    VogelFx.vibriere(neu ? [20, 40, 20] : 18);
    gartenRendern(neu?.id);
    const neueKachel = gartenWurzel?.querySelector(`.gw-kachel[data-aktion="${id}"]`);
    if (neueKachel) { neueKachel.classList.add('erledigt'); setTimeout(() => neueKachel.classList.remove('erledigt'), 700); }
    window.dispatchEvent(new CustomEvent('vogelbuch:garten', { detail: { aktion: id, punkte: aktion.punkte, gesamt: nachher.punkte, abzeichen: neu?.id || null } }));

    VogelFx.toast(neu ? `Neues Abzeichen: ${neu.name} · +${aktion.punkte} Punkte` : `${aktion.titel}: +${aktion.punkte} Punkte`, {
      aktion: 'Rückgängig',
      beiAktion: () => { speichereLog(ladeLog().filter(e => !(e.id === eintrag.id && e.t === eintrag.t))); gartenRendern(); }
    });
  }

  function gartenAufbauen() {
    if (gartenWurzel || document.getElementById('gartenwerk')) return;
    const anker = q('#abzeichen')?.closest('section') || q('#sammelalbum') || q('main');
    gartenWurzel = el('section', 'gartenwerk');
    gartenWurzel.id = 'gartenwerk';
    gartenWurzel.setAttribute('aria-labelledby', 'gartentitel');
    gartenWurzel.innerHTML = `
      <div>
        <h2 id="gartentitel">Dein Gartenwerk</h2>
        <p class="gw-unter">Trage ein, was du für Vögel getan hast, und sammle Punkte.</p>
      </div>
      <div class="gw-konto">
        <small>Gartenpunkte</small>
        <div class="gw-punkte"><strong id="gwPunkte">0</strong><span>Punkte</span></div>
        <div class="gw-stufe"><span id="gwStufe"></span><span id="gwNaechste"></span></div>
        <div class="gw-balken" aria-hidden="true"><i id="gwBalken"></i></div>
        <span class="gw-serie" id="gwSerie" hidden></span>
      </div>
      <div class="gw-raster" id="gwRaster"></div>
      <ul class="gw-abz" id="gwAbz"></ul>`;
    if (anker) anker.after(gartenWurzel); else document.body.append(gartenWurzel);
    gartenWurzel.addEventListener('click', ereignis => {
      const kachel = ereignis.target.closest('.gw-kachel');
      if (kachel) aktionAusfuehren(kachel.dataset.aktion, kachel);
    });
    gartenRendern();
  }

  window.Garten = {
    punkte: () => auswerten(ladeLog()).punkte,
    log: () => ladeLog(),
    // Für die Sicherung: window.Garten.exportieren() / window.Garten.importieren(daten)
    exportieren: () => ladeLog(),
    importieren: daten => {
      if (!Array.isArray(daten)) return;
      const bekannt = new Set(ladeLog().map(e => `${e.id}|${e.t}`));
      const neu = daten.filter(e => e && typeof e.id === 'string' && Number.isFinite(e.t) && !bekannt.has(`${e.id}|${e.t}`));
      speichereLog([...ladeLog(), ...neu]);
      gartenRendern();
    }
  };

  /* ============================== Feldpostkarte (Teilen-Bild) ============================== */
  const bildLaden = adresse => new Promise(fertig => {
    if (!adresse) { fertig(null); return; }
    const bild = new Image();
    if (!/^(blob:|data:)/.test(adresse)) bild.crossOrigin = 'anonymous';
    bild.onload = () => fertig(bild);
    bild.onerror = () => fertig(null);
    bild.src = adresse;
  });
  const rundRechteck = (g, x, y, b, h, r) => { g.beginPath(); g.roundRect ? g.roundRect(x, y, b, h, r) : g.rect(x, y, b, h); g.closePath(); };
  const einpassen = (g, bild, x, y, b, h, modus) => {
    const faktor = (modus === 'tafel' ? Math.min : Math.max)(b / bild.width, h / bild.height);
    const w = bild.width * faktor, hh = bild.height * faktor;
    g.drawImage(bild, x + (b - w) / 2, y + (h - hh) / 2, w, hh);
  };

  async function postkarteZeichnen(o, mitBild) {
    const B = 1080, H = 1350;
    const leinwand = document.createElement('canvas');
    leinwand.width = B; leinwand.height = H;
    const g = leinwand.getContext('2d');
    const verlauf = g.createLinearGradient(0, 0, B, H);
    verlauf.addColorStop(0, o.farbe || '#153e34');
    verlauf.addColorStop(1, '#10151a');
    g.fillStyle = verlauf; g.fillRect(0, 0, B, H);

    g.fillStyle = '#ffffff'; rundRechteck(g, 60, 60, 960, 1230, 56); g.fill();
    g.save(); rundRechteck(g, 90, 90, 900, 700, 40); g.clip();
    g.fillStyle = '#eef1f4'; g.fillRect(90, 90, 900, 700);
    const bild = mitBild ? await bildLaden(o.bild) : null;
    if (bild) {
      if (o.modus === 'tafel') { g.fillStyle = '#f6f1e4'; g.fillRect(90, 90, 900, 700); }
      einpassen(g, bild, 90, 90, 900, 700, o.modus === 'tafel' ? 'tafel' : 'foto');
    }
    g.restore();

    // Briefmarke
    g.save(); g.translate(838, 118); g.rotate(.06);
    g.fillStyle = '#ffffff'; rundRechteck(g, 0, 0, 120, 144, 10); g.fill();
    g.setLineDash([6, 6]); g.strokeStyle = o.akzent || '#0666eb'; g.lineWidth = 3; rundRechteck(g, 8, 8, 104, 128, 6); g.stroke();
    g.setLineDash([]); g.fillStyle = o.akzent || '#0666eb'; g.font = '56px system-ui, sans-serif'; g.textAlign = 'center'; g.fillText('🪶', 60, 82);
    g.font = '600 15px system-ui, sans-serif'; g.fillText('Vogelbuch', 60, 118);
    g.restore();

    g.textAlign = 'left'; g.fillStyle = '#191c1f';
    let schrift = 96;
    do { g.font = `750 ${schrift}px system-ui, -apple-system, "Segoe UI", sans-serif`; schrift -= 4; } while (g.measureText(o.name).width > 860 && schrift > 40);
    g.fillText(o.name, 90, 900);
    g.fillStyle = '#6b6f76'; g.font = 'italic 400 40px system-ui, sans-serif';
    g.fillText(o.wissenschaftlich || '', 90, 960);

    g.fillStyle = '#e6e8eb'; g.fillRect(90, 1010, 900, 3);
    const datum = o.datum instanceof Date && Number.isFinite(o.datum.getTime())
      ? new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'long', year: 'numeric' }).format(o.datum) : '';
    const zeile = [o.entdeckt ? 'Entdeckt' : 'Noch zu entdecken', datum, o.ort].filter(Boolean).join(' · ');
    g.fillStyle = '#191c1f'; g.font = '600 38px system-ui, sans-serif';
    g.fillText(zeile, 90, 1085);
    g.fillStyle = '#6b6f76'; g.font = '500 32px system-ui, sans-serif';
    g.fillText('Mein Vogelbuch', 90, 1235);
    return leinwand;
  }

  const alsBlob = leinwand => new Promise((fertig, fehler) => {
    try { leinwand.toBlob(blob => (blob ? fertig(blob) : fehler(new Error('leer'))), 'image/jpeg', .92); } catch (e) { fehler(e); }
  });

  const Feldpostkarte = {
    async erzeuge(optionen) {
      try { return await alsBlob(await postkarteZeichnen(optionen, true)); }
      catch { return alsBlob(await postkarteZeichnen(optionen, false)); } // z. B. wenn ein Bild das Canvas „verunreinigt“
    },
    async teilen(optionen) {
      const blob = await this.erzeuge(optionen);
      const slug = (optionen.name || 'vogel').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
      const datei = new File([blob], `vogelbuch-${slug}.jpg`, { type: 'image/jpeg' });
      if (navigator.canShare?.({ files: [datei] })) {
        try { await navigator.share({ files: [datei], title: optionen.name, text: `${optionen.name} in meinem Vogelbuch` }); return 'geteilt'; }
        catch (fehler) { if (fehler?.name === 'AbortError') return 'abgebrochen'; }
      }
      const adresse = URL.createObjectURL(blob);
      const link = el('a');
      link.href = adresse; link.download = datei.name;
      document.body.append(link); link.click(); link.remove();
      setTimeout(() => URL.revokeObjectURL(adresse), 5000);
      return 'gespeichert';
    }
  };
  window.Feldpostkarte = Feldpostkarte;

  /* ============================== Bildqualität & Artbestimmung ============================== */
  const Bildqualitaet = {
    // Parameter für getUserMedia: hohe Auflösung, Rückkamera, 30 fps
    kameraConstraints(optionen = {}) {
      const video = {
        facingMode: { ideal: optionen.kamera || 'environment' },
        width: { ideal: optionen.breite || 3840 },
        height: { ideal: optionen.hoehe || 2160 },
        frameRate: { ideal: 30, max: 30 }
      };
      if (optionen.deviceId) video.deviceId = { exact: optionen.deviceId };
      return { audio: false, video };
    },

    // Dauerfokus, Dauerbelichtung und Weißabgleich, soweit das Gerät sie anbietet
    async optimiere(spur) {
      const gesetzt = {};
      try {
        const faehig = spur.getCapabilities?.() || {};
        for (const name of ['focusMode', 'exposureMode', 'whiteBalanceMode']) {
          if (faehig[name]?.includes?.('continuous')) gesetzt[name] = 'continuous';
        }
        if (Object.keys(gesetzt).length) await spur.applyConstraints({ ...spur.getConstraints?.(), advanced: [gesetzt] });
      } catch { /* nicht jedes Gerät erlaubt das */ }
      return gesetzt;
    },

    // Varianz des Laplace-Operators im mittleren Bildbereich: höher = schärfer
    schaerfe(quelle, breite = 256) {
      const qb = quelle.videoWidth || quelle.width, qh = quelle.videoHeight || quelle.height;
      if (!qb || !qh) return 0;
      const sw = qb * .7, sh = qh * .7, sx = (qb - sw) / 2, sy = (qh - sh) / 2;
      const h = Math.max(8, Math.round(breite * sh / sw));
      const flaeche = document.createElement('canvas');
      flaeche.width = breite; flaeche.height = h;
      const g = flaeche.getContext('2d', { willReadFrequently: true });
      g.drawImage(quelle, sx, sy, sw, sh, 0, 0, breite, h);
      const px = g.getImageData(0, 0, breite, h).data;
      const grau = new Float32Array(breite * h);
      for (let i = 0, j = 0; i < px.length; i += 4, j++) grau[j] = .299 * px[i] + .587 * px[i + 1] + .114 * px[i + 2];
      let summe = 0, quadrat = 0, n = 0;
      for (let y = 1; y < h - 1; y++) for (let x = 1; x < breite - 1; x++) {
        const k = y * breite + x;
        const l = 4 * grau[k] - grau[k - 1] - grau[k + 1] - grau[k - breite] - grau[k + breite];
        summe += l; quadrat += l * l; n++;
      }
      const mittel = summe / n;
      return quadrat / n - mittel * mittel;
    },

    // Mehrere Bilder in Folge aufnehmen und nur das schärfste behalten
    async besterRahmen(video, { anzahl = 6, abstand = 70 } = {}) {
      let bestes = null;
      for (let i = 0; i < anzahl; i++) {
        const wert = this.schaerfe(video);
        if (!bestes || wert > bestes.schaerfe) {
          const leinwand = bestes?.leinwand || document.createElement('canvas');
          leinwand.width = video.videoWidth; leinwand.height = video.videoHeight;
          leinwand.getContext('2d').drawImage(video, 0, 0);
          bestes = { leinwand, schaerfe: wert };
        }
        if (i < anzahl - 1) {
          await new Promise(fertig => (video.requestVideoFrameCallback ? video.requestVideoFrameCallback(() => fertig()) : setTimeout(fertig, abstand)));
        }
      }
      return bestes;
    },

    // Foto in bestmöglicher Qualität: erst Sensor-Foto (ImageCapture), sonst schärfster Videorahmen
    async foto(spur, video, optionen = {}) {
      if (spur && 'ImageCapture' in window) {
        try {
          const aufnahme = new ImageCapture(spur);
          const faehig = await aufnahme.getPhotoCapabilities?.();
          const einstellungen = {};
          if (faehig?.imageWidth?.max) einstellungen.imageWidth = Math.min(faehig.imageWidth.max, optionen.maxBreite || 4032);
          if (faehig?.fillLightMode?.includes?.('off')) einstellungen.fillLightMode = 'off';
          const blob = await aufnahme.takePhoto(einstellungen);
          if (blob?.size) return { blob, quelle: 'sensor' };
        } catch { /* Fallback unten */ }
      }
      const bestes = await this.besterRahmen(video, optionen);
      const blob = await alsBlob(bestes.leinwand);
      return { blob, quelle: 'serie', schaerfe: bestes.schaerfe };
    },

    // Mehrere Vorhersagen (z. B. aus 5 Videobildern) zu einer sicheren Entscheidung zusammenführen.
    // listen: [{ vorhersagen: [{ art, p }], gewicht }]  – gewicht z. B. die Schärfe des Bildes
    abstimmung(listen, { minAnteil = .55, minAbstand = .2 } = {}) {
      const summe = new Map();
      let gesamt = 0;
      for (const { vorhersagen = [], gewicht = 1 } of listen) {
        const skala = vorhersagen.some(v => v.p > 1) ? 100 : 1;
        for (const { art, p } of vorhersagen.slice(0, 5)) summe.set(art, (summe.get(art) || 0) + (p / skala) * gewicht);
        gesamt += gewicht;
      }
      const rang = [...summe].map(([art, wert]) => ({ art, p: gesamt ? wert / gesamt : 0 })).sort((a, b) => b.p - a.p);
      const [erste, zweite] = rang;
      const abstand = (erste?.p || 0) - (zweite?.p || 0);
      return { art: erste?.art || null, p: erste?.p || 0, abstand, sicher: Boolean(erste) && erste.p >= minAnteil && abstand >= minAbstand, rang };
    }
  };
  window.Bildqualitaet = Bildqualitaet;

  /* ============================== Start ============================== */
  function bereit() {
    sheetVerhalten();
    seitenAnimation();
    gartenAufbauen();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bereit);
  else bereit();
})();
