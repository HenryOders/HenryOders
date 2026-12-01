'use strict';
// Polizei-Tablet: Oberflaeche. Spricht ueber NUI-Callbacks mit dem Client-Skript (client/main.lua).

const RES = typeof GetParentResourceName === 'function' ? GetParentResourceName() : 'polizei_tablet';
const $ = (sel, el = document) => el.querySelector(sel);
const $$ = (sel, el = document) => Array.from(el.querySelectorAll(sel));
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const geld = (n) => (Number(n) || 0).toLocaleString('de-DE') + ' $';
const wahr = (v) => v === true || v === 1 || v === '1';
const zwei = (n) => String(n).padStart(2, '0');
const hhmm = (d) => zwei(d.getHours()) + ':' + zwei(d.getMinutes());
const GESCHLECHT = { m: 'männlich', f: 'weiblich', w: 'weiblich' };
const PRIO = { 1: ['rot', 'Dringend'], 2: ['gelb', 'Normal'], 3: ['grau', 'Niedrig'] };
const WOCHENTAGE = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
const MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const POSITIONEN = new Set(['mitte-rechts', 'oben-rechts', 'unten-rechts', 'oben-mitte']);

// ------------------------------------------------------------------ Symbole (eigene Strichzeichnungen, 24 x 24)
const F = 'fill="currentColor" stroke="none"';
const IC = {
  start: '<path d="M3.5 10.5 12 3.5l8.5 7"/><path d="M5.5 9v11h5v-6h3v6h5V9"/>',
  lage: '<rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/>',
  personen: '<circle cx="12" cy="8" r="4"/><path d="M4.5 20.5c0-4.1 3.4-6.8 7.5-6.8s7.5 2.7 7.5 6.8"/>',
  fahrzeuge: '<path d="M6.5 11l1.7-4.3A2 2 0 0 1 10.1 5.5h3.8a2 2 0 0 1 1.9 1.2l1.7 4.3"/><rect x="4" y="11" width="16" height="6.5" rx="2"/><path d="M7 14.2h1.5M15.5 14.2H17M6.5 17.5v2M17.5 17.5v2"/>',
  haftbefehle: '<path d="M13.5 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h4"/><path d="M13.5 3 19 8.5V11"/><path d="M13.5 3v5.5H19"/><path d="M8.5 11h4M8.5 14.5h2.5"/><circle cx="17" cy="16" r="3"/><path d="M15.4 18.6 15 22l2-1 2 1-.4-3.4"/>',
  fahndungen: '<circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="2.6"/><path d="M12 2v3.2M12 18.8V22M2 12h3.2M18.8 12H22"/>',
  berichte: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M8.8 12.5h6.4M8.8 16h6.4M8.8 9h2.5"/>',
  bussgelder: '<path d="M6 2.8h12v18.4l-3-1.8-3 1.8-3-1.8-3 1.8z"/><path d="M9 7.5h6M9 11h6M9 14.5h3.5"/>',
  leitstelle: '<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><path d="M4 14h2.5a1 1 0 0 1 1 1v3.5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z"/><path d="M20 14h-2.5a1 1 0 0 0-1 1v3.5a1 1 0 0 0 1 1H19a1 1 0 0 0 1-1z"/><path d="M18 19.5c0 1.2-1.3 2-3 2h-2"/>',
  scanner: '<path d="M3 8V5.5A2.5 2.5 0 0 1 5.5 3H8M16 3h2.5A2.5 2.5 0 0 1 21 5.5V8M21 16v2.5a2.5 2.5 0 0 1-2.5 2.5H16M8 21H5.5A2.5 2.5 0 0 1 3 18.5V16"/><rect x="6.5" y="9" width="11" height="6" rx="1.3"/><path d="M9 12h1.6M12.6 12h2.4"/>',
  personal: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6"/><circle cx="17" cy="9" r="2.8"/><path d="M17 14c2.6 0 4.5 1.9 4.5 5"/>',
  dienst: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  brett: '<path d="M3.5 10v4a1 1 0 0 0 1 1h2l6.5 4.5v-15L6.5 9h-2a1 1 0 0 0-1 1z"/><path d="M16.5 9.5a3.5 3.5 0 0 1 0 5"/><path d="M19 7a7 7 0 0 1 0 10"/>',
  handbuch: '<path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5z"/><path d="M5 19.5A1.5 1.5 0 0 0 6.5 21H19"/><path d="M9 7.5h6"/>',
  einstellungen: '<path d="M4 7h9M17 7h3M4 12h3M11 12h9M4 17h11M19 17h1"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="17" r="2"/>',
  suche: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>',
  zu: '<path d="M6 6l12 12M18 6 6 18"/>',
  zurueck: '<path d="M14.5 5.5 8 12l6.5 6.5"/>',
  runter: '<path d="M6 9.5 12 15.5 18 9.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  alarm: '<path d="M10.3 4.2 2.6 18a2 2 0 0 0 1.7 3h15.4a2 2 0 0 0 1.7-3L13.7 4.2a2 2 0 0 0-3.4 0z"/><path d="M12 9.5v4.5M12 17.5v.01"/>',
  ort: '<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>',
  haken: '<path d="M5 12.5 10 17.5 19 7"/>',
  muell: '<path d="M4 7h16M10 11v6M14 11v6M5.5 7l1 13h11l1-13M9 7V4h6v3"/>',
  strom: '<path d="M12 3v8"/><path d="M6.6 6.6a7.5 7.5 0 1 0 10.8 0"/>',
  schloss: '<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>',
  schloss_offen: '<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V7.5a4 4 0 0 1 7.6-1.7"/>',
  pfeil_hoch: '<path d="M12 19V5M6 11l6-6 6 6"/>',
  pfeil_runter: '<path d="M12 5v14M6 13l6 6 6-6"/>',
  person_plus: '<circle cx="10" cy="8" r="3.8"/><path d="M3 20c0-3.8 3.1-6.3 7-6.3 1.6 0 3 .4 4.2 1.1"/><path d="M18.5 14v6M15.5 17h6"/>',
  person_minus: '<circle cx="10" cy="8" r="3.8"/><path d="M3 20c0-3.8 3.1-6.3 7-6.3 1.6 0 3 .4 4.2 1.1"/><path d="M15.5 17h6"/>',
  pin: '<path d="M9 3.5h6l-1.2 5.5 3.7 3H6.5l3.7-3z"/><path d="M12 12v8.5"/>',
  stern: '<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/>',
  glocke: '<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
  ton: '<path d="M4 9.5v5h3.5L12 18V6L7.5 9.5z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>',
  stift: '<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
  sirene: '<path d="M7 18v-5.5a5 5 0 0 1 10 0V18"/><path d="M5 18h14v3H5z"/><path d="M12 2.5v2M4.6 5.6 6 7M19.4 5.6 18 7"/>',
  info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.8v.01"/>',
  telefon: '<path d="M5.2 4h3.1l1.6 4.1-2 1.3a10.8 10.8 0 0 0 6.7 6.7l1.3-2 4.1 1.6v3.1a1.6 1.6 0 0 1-1.7 1.6A15.6 15.6 0 0 1 3.6 5.7 1.6 1.6 0 0 1 5.2 4z"/>',
  balken: `<rect x="3" y="15" width="3" height="5" rx="1" ${F}/><rect x="8" y="12" width="3" height="8" rx="1" ${F}/><rect x="13" y="8.5" width="3" height="11.5" rx="1" ${F}/><rect x="18" y="5" width="3" height="15" rx="1" ${F}/>`,
  wlan: `<path d="M2.5 9.2a14 14 0 0 1 19 0"/><path d="M5.6 12.6a9.5 9.5 0 0 1 12.8 0"/><path d="M8.7 15.9a5 5 0 0 1 6.6 0"/><circle cx="12" cy="19" r="1.3" ${F}/>`,
  akku: `<rect x="2.5" y="7" width="17" height="10" rx="2.6"/><path d="M22 10.5v3"/><rect x="4.6" y="9.1" width="12.8" height="5.8" rx="1.2" ${F}/>`,
};
const ico = (name, klasse = '') => `<svg class="ico ${klasse}" viewBox="0 0 24 24" aria-hidden="true">${IC[name] || ''}</svg>`;

let abzeichenNr = 0;
function abzeichen(kurz, klasse = 'abzeichen') {
  const id = 'abz' + (++abzeichenNr);
  const k = String(kurz || 'PD');
  return `<svg class="${klasse}" viewBox="0 0 100 116" aria-hidden="true">
    <defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f0d06a"/><stop offset=".55" stop-color="#c79c2e"/><stop offset="1" stop-color="#8a6512"/></linearGradient></defs>
    <path d="M50 3 L92 16 Q94 60 76 88 Q64 106 50 113 Q36 106 24 88 Q6 60 8 16 Z" fill="url(#${id})" stroke="#6f5210" stroke-width="2"/>
    <path d="M50 11 L85 22 Q86 59 70 84 Q60 99 50 105 Q40 99 30 84 Q14 59 15 22 Z" fill="#14325e"/>
    <path d="M50 26 l4.9 10 11 1.6 -8 7.8 1.9 11 -9.8 -5.2 -9.8 5.2 1.9 -11 -8 -7.8 11 -1.6 z" fill="url(#${id})"/>
    <rect x="20" y="66" width="60" height="17" rx="3" fill="url(#${id})"/>
    <text x="50" y="79" text-anchor="middle" font-size="${k.length > 4 ? 10 : 12.5}" font-weight="700" fill="#14325e"
      font-family="Inter, Segoe UI, Arial, sans-serif" letter-spacing="1">${esc(k)}</text></svg>`;
}

// ------------------------------------------------------------------ Apps
const APPS = {
  leitstelle: { name: 'Leitstelle', icon: 'leitstelle' },
  personen: { name: 'Personen', icon: 'personen' },
  fahrzeuge: { name: 'Fahrzeuge', icon: 'fahrzeuge' },
  berichte: { name: 'Berichte', icon: 'berichte' },
  bussgelder: { name: 'Bußgelder', icon: 'bussgelder' },
  haftbefehle: { name: 'Haftbefehle', icon: 'haftbefehle' },
  fahndungen: { name: 'Fahndungen', icon: 'fahndungen' },
  scanner: { name: 'Scanner', titel: 'Kennzeichen-Scanner', icon: 'scanner' },
  personal: { name: 'Personal', icon: 'personal' },
  dienst: { name: 'Dienstzeiten', icon: 'dienst' },
  brett: { name: 'Ansagen', titel: 'Schwarzes Brett', icon: 'brett' },
  handbuch: { name: 'Handbuch', icon: 'handbuch' },
  einstellungen: { name: 'Einstellungen', icon: 'einstellungen' },
};
const DOCK = ['leitstelle', 'personen', 'fahrzeuge', 'berichte', 'bussgelder'];
const RASTER = ['haftbefehle', 'fahndungen', 'scanner', 'personal', 'dienst', 'brett', 'handbuch', 'einstellungen'];
const OHNE_DIENST = new Set(['dienst', 'personal', 'brett', 'handbuch', 'einstellungen']);
const HINTERGRUENDE = [['nacht', 'Nacht'], ['stahl', 'Stahl'], ['schwarz', 'Schwarz'], ['blaulicht', 'Blaulicht']];
const TREFFER = {
  gestohlen: ['Gestohlen', 'fahrzeuge'], fahndung: ['Fahndung', 'fahndungen'], haftbefehl: ['Haftbefehl', 'haftbefehle'],
  gefaehrlich: ['Gefährlich', 'alarm'], fuehrerschein: ['Ohne Führerschein', 'personen'],
};
const VERLAUF_ICON = {
  befoerderung: 'pfeil_hoch', zurueckstufung: 'pfeil_runter', entlassung: 'person_minus', einstellung: 'person_plus',
  lob: 'stern', ermahnung: 'alarm', notiz: 'stift',
};

function kachel(id, mitZahl = false) {
  const a = APPS[id];
  return `<span class="ico-kachel">${ico(a.icon)}${mitZahl ? `<span class="zahl-marke" data-zahl="${id}"></span>` : ''}</span>`;
}
const appSymbol = (id) => `<button class="app-symbol" data-app="${id}" title="${esc(APPS[id].titel || APPS[id].name)}">${kachel(id, true)}<span class="name">${esc(APPS[id].name)}</span></button>`;

// ------------------------------------------------------------------ Zustand und Einstellungen
const z = {
  daten: null, app: null, offen: false, entsperrt: false, nachEntsperren: null,
  delikte: {}, person: null, fahrzeug: null, bericht: null, personal: null, scanKz: null,
  strafe: { person: null, auswahl: new Set() }, neuerBericht: null,
  dienst: { an: false, start: 0 },
  scanner: { an: false, verfuegbar: false, sichtbar: false, gesperrt: false, position: 'mitte-rechts', tasten: {}, seiten: {}, verlauf: [] },
};

const SCHLUESSEL = 'polizei_tablet_einstellungen';
const einst = { hg: 'nacht', toene: true, scannerTon: true, gross: false, gelesen: 0 };
try { Object.assign(einst, JSON.parse(localStorage.getItem(SCHLUESSEL) || '{}') || {}); } catch (e) { /* Standardwerte */ }
function einstSpeichern() { try { localStorage.setItem(SCHLUESSEL, JSON.stringify(einst)); } catch (e) { /* nur fuer diese Sitzung */ } }
function einstAnwenden() {
  if (!HINTERGRUENDE.some(([id]) => id === einst.hg)) einst.hg = 'nacht';
  $$('.bildschirm > .hintergrund, #sperre > .hintergrund').forEach((el) => { el.className = 'hintergrund hg-' + einst.hg; });
  $('#bildschirm').classList.toggle('gross', !!einst.gross);
}

// Toene ueber die Web-Audio-Schnittstelle (keine Audiodateien noetig)
let audio = null;
function ton(art) {
  if (art === 'alarm' ? !einst.scannerTon : !einst.toene) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume();
    const t0 = audio.currentTime + 0.01;
    const folge = {
      banner: [[880, 0, 0.1], [1320, 0.11, 0.16]],
      gut: [[660, 0, 0.08], [990, 0.09, 0.12]],
      entsperren: [[523, 0, 0.07], [784, 0.07, 0.07], [1046, 0.14, 0.14]],
      alarm: [[1046, 0, 0.12], [1046, 0.2, 0.12], [1046, 0.4, 0.18]],
      fehler: [[260, 0, 0.16]],
    }[art] || [];
    folge.forEach(([frequenz, start, dauer]) => {
      const o = audio.createOscillator();
      const g = audio.createGain();
      o.type = art === 'alarm' ? 'square' : 'sine';
      o.frequency.value = frequenz;
      const laut = art === 'alarm' ? 0.045 : 0.07;
      g.gain.setValueAtTime(0.0001, t0 + start);
      g.gain.linearRampToValueAtTime(laut, t0 + start + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + start + dauer);
      o.connect(g).connect(audio.destination);
      o.start(t0 + start);
      o.stop(t0 + start + dauer + 0.03);
    });
  } catch (e) { /* ohne Ton weiter */ }
}

// ------------------------------------------------------------------ Verbindung zum Spiel
async function post(name, daten) {
  try {
    const r = await fetch(`https://${RES}/${name}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json; charset=UTF-8' }, body: JSON.stringify(daten ?? {}),
    });
    return await r.json();
  } catch (e) {
    return { fehler: 'Keine Verbindung zum Spiel.' };
  }
}

async function anfrage(aktion, daten) {
  const e = (await post('anfrage', { aktion, daten: daten || {} })) || {};
  if (e.fehler && !e.leise) melde(e.fehler, 'fehler');
  return e;
}

function melde(text, art = '') {
  const m = document.createElement('div');
  m.className = 'meldung ' + art;
  m.innerHTML = ico(art === 'fehler' ? 'alarm' : art === 'gut' ? 'haken' : 'info') + `<span>${esc(text)}</span>`;
  const bereich = $('#meldungen');
  bereich.appendChild(m);
  while (bereich.children.length > 3) bereich.firstChild.remove();
  if (art === 'fehler') ton('fehler');
  setTimeout(() => m.remove(), 3800);
}

function banner({ app, titel, text, leise }) {
  const id = APPS[app] ? app : 'leitstelle';
  const b = document.createElement('div');
  b.className = 'banner';
  b.innerHTML = `${kachel(id)}<div class="haupt"><div class="titel">${esc(titel || APPS[id].titel || APPS[id].name)}<span>jetzt</span></div>
    <div class="text">${esc(text)}</div></div>`;
  let fort = false;
  const weg = () => {
    if (fort) return;
    fort = true;
    b.classList.add('weg');
    setTimeout(() => b.remove(), 260);
  };
  b.addEventListener('click', () => { weg(); oeffneApp(id); });
  const bereich = $('#banner');
  bereich.prepend(b);
  while (bereich.children.length > 3) bereich.lastChild.remove();
  setTimeout(weg, 6500);
  if (!leise) ton('banner');
}

// ------------------------------------------------------------------ Hilfen
function leer(text, icon) { return `<div class="leer">${icon ? ico(icon) : ''}<span>${esc(text)}</span></div>`; }
function verzoegert(fn, ms = 350) {
  let t;
  return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
}
function plural(n, eins, viele) { return `${n} ${Number(n) === 1 ? eins : viele}`; }
function dauerKurz(s) {
  s = Math.max(0, Math.floor(Number(s) || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h ? `${h}:${zwei(m)} h` : `${m} min`;
}
function uhrDauer(s) {
  s = Math.max(0, Math.floor(Number(s) || 0));
  return `${Math.floor(s / 3600)}:${zwei(Math.floor((s % 3600) / 60))}:${zwei(s % 60)}`;
}
function datumLang(d = new Date()) { return `${WOCHENTAGE[d.getDay()]}, ${d.getDate()}. ${MONATE[d.getMonth()]}`; }
function gruss() {
  const h = new Date().getHours();
  if (h >= 5 && h < 11) return 'Guten Morgen';
  if (h >= 11 && h < 17) return 'Guten Tag';
  return 'Guten Abend';
}
function nachname(name) { const w = String(name || '').trim().split(/\s+/); return w[w.length - 1] || ''; }
function initialen(name) {
  const w = String(name || '').split(/\s+/).filter((x) => /^[A-Za-zÄÖÜäöüß]/.test(x) && !/\d/.test(x));
  if (!w.length) return '?';
  return ((w[0][0] || '') + (w.length > 1 ? w[w.length - 1][0] : '')).toUpperCase();
}
function avatar(name, groesse = '', dienst = '') {
  return `<span class="avatar ${groesse}" ${dienst ? `data-dienst="${dienst}"` : ''}>${esc(initialen(name))}</span>`;
}
function tasteName(t) { return String(t || '').replace(/^NUMPAD/i, 'Num ').replace(/^PAGEUP$/i, 'Bild ↑').replace(/^PAGEDOWN$/i, 'Bild ↓'); }
const kennzahl = (wert, bez) => `<div class="kennzahl"><div class="wert">${esc(wert)}</div><div class="bez">${esc(bez)}</div></div>`;
const schild = (kz, klasse = '') => `<span class="schild ${klasse}">${esc(kz)}</span>`;
function statusInfo(code) {
  return (z.daten && z.daten.status.find((s) => s.code === code)) || { code, text: '', farbe: '#64748b' };
}
function ampel(stufe) {
  const a = { rot: ['alarm', 'Treffer'], gelb: ['info', 'Hinweis'], ok: ['haken', 'Ohne Befund'], unbekannt: ['info', 'Kein Eintrag'] }[stufe] || ['info', 'Prüfe …'];
  return `<span class="ampel ${esc(stufe)}">${ico(a[0])}${a[1]}</span>`;
}
function deliktNamen(json) {
  try { const a = JSON.parse(json || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; }
}

// ------------------------------------------------------------------ Nachrichten vom Client
window.addEventListener('message', (ev) => {
  const m = ev.data || {};
  switch (m.aktion) {
    case 'oeffnen': oeffnen(m); break;
    case 'schliessen': schliessenAnzeige(); break;
    case 'aktualisieren': aktualisieren(m.bereich, m.meldung); break;
    case 'dienst': dienstGeaendert(m.an, m.an ? 0 : null); break;
    case 'scanner': scannerSichtbar(m); break;
    case 'scan': scanGelesen(m); break;
    case 'scanErgebnis': scanErgebnis(m); break;
    case 'scanSperre': z.scanner.gesperrt = !!m.gesperrt; hudZeichnen(); break;
    default: break;
  }
});

document.addEventListener('keydown', (e) => {
  if (!z.offen) return;
  if (e.key === 'Escape') {
    if (!$('#popup').classList.contains('versteckt')) return popupZu();
    if (!$('#dialog').classList.contains('versteckt')) return dialogZu();
    post('schliessen');
    return;
  }
  if ((e.key === 'Enter' || e.key === ' ') && !$('#sperre').classList.contains('zu')) {
    e.preventDefault();
    entsperren();
  }
});

// ------------------------------------------------------------------ Oeffnen, Schliessen, Ebenen
['sperre', 'start', 'app'].forEach((n) => $('#' + n).classList.add('zu'));
$('#sl-netz').innerHTML = ico('balken') + '<span>LTE</span>' + ico('wlan') + ico('akku');
$('#sl-aus').innerHTML = ico('strom');
$('#sl-aus').addEventListener('click', () => post('schliessen'));
einstAnwenden();

function oeffnen(m) {
  const d = m.daten;
  z.daten = d;
  z.offen = true;
  z.delikte = {};
  d.bussgelder.forEach((k) => k.delikte.forEach((x) => { z.delikte[x.id] = { ...x, kategorie: k.kategorie }; }));
  if (m.scanner) Object.assign(z.scanner, { an: !!m.scanner.an, verfuegbar: !!m.scanner.verfuegbar });
  dienstSetzen(d.beamter.imDienst, d.beamter.dienstLaufend);
  einstAnwenden();
  statusleiste();
  leisteBauen();
  document.body.classList.add('tablet-offen');
  $('#tablet').classList.remove('versteckt', 'weg');

  const ziel = m.ziel && APPS[m.ziel.app] ? m.ziel : null;
  if (ziel && ziel.kennzeichen) {
    if (ziel.app === 'fahrzeuge') z.fahrzeug = ziel.kennzeichen;
    else z.scanKz = ziel.kennzeichen;
  }
  if (d.sperre && !z.entsperrt) {
    z.nachEntsperren = ziel ? ziel.app : z.app;
    sperrbildschirm();
    ebene('sperre');
  } else if (ziel) {
    z.entsperrt = true;
    oeffneApp(ziel.app);
  } else if (z.app) {
    oeffneApp(z.app);
  } else {
    startseite();
    ebene('start');
  }
}

function schliessenAnzeige() {
  z.offen = false;
  popupZu();
  dialogZu();
  document.body.classList.remove('tablet-offen');
  $('#tablet').classList.add('weg');
  setTimeout(() => { if (!z.offen) $('#tablet').classList.add('versteckt'); }, 230);
}

function ebene(name) {
  ['sperre', 'start', 'app'].forEach((n) => $('#' + n).classList.toggle('zu', n !== name));
  $('#bildschirm').classList.toggle('in-app', name === 'app');
}

function entsperren() {
  if (z.entsperrt && $('#sperre').classList.contains('zu')) return;
  z.entsperrt = true;
  ton('entsperren');
  const ziel = z.nachEntsperren;
  z.nachEntsperren = null;
  if (ziel && APPS[ziel]) oeffneApp(ziel);
  else { startseite(); ebene('start'); }
}

function sperren() {
  z.entsperrt = false;
  z.nachEntsperren = z.app;
  sperrbildschirm();
  ebene('sperre');
}

function zuStart() {
  z.app = null;
  popupZu();
  startseite();
  ebene('start');
  startNeu();
}

// ------------------------------------------------------------------ Statusleiste, Dienst, Uhr
function dienstSetzen(an, laufendSek) {
  const war = z.dienst.an;
  z.dienst.an = !!an;
  if (an && (!war || laufendSek != null)) z.dienst.start = Date.now() - (Number(laufendSek) || 0) * 1000;
}
function laufend() { return z.dienst.an ? Math.floor((Date.now() - z.dienst.start) / 1000) : 0; }

function statusleiste() {
  const d = new Date();
  $('#sl-uhr').textContent = hhmm(d);
  $('#sl-datum').textContent = `${WOCHENTAGE[d.getDay()].slice(0, 2)}. ${d.getDate()}. ${MONATE[d.getMonth()].slice(0, 3)}.`;
  if (!z.daten) { $('#sl-dienst').innerHTML = ''; return; }
  $('#sl-dienst').innerHTML = z.dienst.an
    ? `<span class="dienst-pille"><span class="punkt"></span>Im Dienst · <span data-dienstzeit="kurz">${dauerKurz(laufend())}</span></span>`
    : '<span class="dienst-pille aus"><span class="punkt"></span>Außer Dienst</span>';
}

function dienstGeaendert(an, laufendSek) {
  if (!z.daten) return;
  const vorher = z.dienst.an;
  dienstSetzen(an, an && !vorher ? (laufendSek || 0) : null);
  const b = z.daten.beamter;
  b.imDienst = !!an;
  if (!an) b.status = z.daten.statusAus || '10-7';
  else if (b.status === (z.daten.statusAus || '10-7')) b.status = z.daten.status[0] ? z.daten.status[0].code : '10-8';
  if (!z.offen) return;
  statusleiste();
  if (z.app) {
    kopfRechts();
    if (vorher !== !!an && (z.app === 'dienst' || (z.daten.pflicht && !OHNE_DIENST.has(z.app)))) oeffneApp(z.app);
  } else if (!$('#start').classList.contains('zu')) {
    startseite();
  }
}

setInterval(() => {
  const jetzt = new Date();
  const hm = hhmm(jetzt);
  if ($('#sl-uhr').textContent !== hm) {
    statusleiste();
    const su = $('#sp-uhr');
    if (su) su.textContent = hm;
  }
  if (z.dienst.an) {
    const s = laufend();
    $$('[data-dienstzeit="lang"]').forEach((el) => { el.textContent = uhrDauer(s); });
    $$('[data-dienstzeit="kurz"]').forEach((el) => { el.textContent = dauerKurz(s); });
  }
}, 1000);

async function dienstBeginnen() {
  const r = await anfrage('dienst', { an: true });
  if (r.ok) {
    dienstGeaendert(true, r.laufend || 0);
    melde('Dienst begonnen. Gute Schicht!', 'gut');
    ton('gut');
  }
}

function dienstBeendenFragen() {
  dialog(`<h1>${ico('strom')}Dienst beenden?</h1>
    <p>Deine Schicht läuft seit <b data-dienstzeit="lang">${uhrDauer(laufend())}</b>. Danach bekommst du keine Einsätze mehr.</p>
    <div class="zeile ende" style="margin-top:16px"><button class="knopf zweit" data-zu>Weiter im Dienst</button>
      <button class="knopf gefahr" id="dienst-aus-ja">${ico('strom')}Dienst beenden</button></div>`);
  $('#dienst-aus-ja').addEventListener('click', async () => {
    const r = await anfrage('dienst', { an: false });
    dialogZu();
    if (r.ok) {
      dienstGeaendert(false);
      melde(`Dienst beendet · ${dauerKurz(r.sekunden)}`, 'gut');
    }
  });
}

// ------------------------------------------------------------------ Klicks (zentral)
$('#bildschirm').addEventListener('click', (e) => {
  const t = e.target;
  if (!$('#popup').classList.contains('versteckt') && !t.closest('#popup') && !t.closest('[data-status-knopf]')) popupZu();
  if (t.closest('#popup') || t.closest('#dialog')) return;
  if (t.closest('[data-heim]') || t.closest('#home-strich')) return zuStart();
  const app = t.closest('[data-app]');
  if (app) return oeffneApp(app.dataset.app);
  const sk = t.closest('[data-status-knopf]');
  if (sk) return statusMenue(sk);
  if (t.closest('[data-notfall]')) return notfallDialog();
  if (t.closest('[data-dienst-an]')) return dienstBeginnen();
  if (t.closest('[data-dienst-aus]')) return dienstBeendenFragen();
  if (t.closest('[data-zu-einsatz-liste]')) return oeffneApp('leitstelle');
  return undefined;
});

function popupZu() { $('#popup').classList.add('versteckt'); $('#popup').innerHTML = ''; }

function statusMenue(anker) {
  const p = $('#popup');
  if (!p.classList.contains('versteckt')) return popupZu();
  const d = z.daten;
  const aktuell = d.beamter.status;
  p.innerHTML = d.status.map((s) => `<button data-code="${esc(s.code)}" class="${s.code === aktuell ? 'an' : ''}">
      <span class="punkt" style="color:${esc(s.farbe)}"></span><span class="code">${esc(s.code)}</span><span class="text">${esc(s.text)}</span></button>`).join('')
    + '<div class="trenner"></div>'
    + (z.dienst.an ? `<button data-aus>${ico('strom')}<span>Dienst beenden</span></button>` : `<button data-an>${ico('dienst')}<span>Dienst beginnen</span></button>`);
  const r = anker.getBoundingClientRect();
  const s = $('#bildschirm').getBoundingClientRect();
  p.classList.remove('versteckt');
  const hoehe = p.offsetHeight;
  let oben = r.bottom - s.top + 6;
  if (oben + hoehe > s.height - 10) oben = r.top - s.top - hoehe - 6;
  p.style.top = oben + 'px';
  p.style.left = Math.max(10, Math.min(r.left - s.left, s.width - p.offsetWidth - 10)) + 'px';
  $$('[data-code]', p).forEach((b) => b.addEventListener('click', () => { popupZu(); statusWaehlen(b.dataset.code); }));
  const aus = $('[data-aus]', p);
  if (aus) aus.addEventListener('click', () => { popupZu(); dienstBeendenFragen(); });
  const an = $('[data-an]', p);
  if (an) an.addEventListener('click', () => { popupZu(); dienstBeginnen(); });
}

async function statusWaehlen(code) {
  if (code === z.daten.statusAus) {
    if (z.dienst.an) dienstBeendenFragen();
    return;
  }
  const war = z.dienst.an;
  const r = await anfrage('status', { status: code });
  if (!r.ok) return;
  z.daten.beamter.status = code;
  if (!war) dienstGeaendert(true, r.laufend || 0);
  else { kopfRechts(); if (!z.app) startseite(); }
  melde(`Status ${code} · ${statusInfo(code).text}`, 'gut');
}

function notfallDialog() {
  dialog(`<h1 style="color:var(--rot2)">${ico('sirene')}Notfallknopf 10-99</h1>
    <p>Alle Einheiten erhalten sofort einen Einsatz mit Priorität 1 und deinen Standort.</p>
    <div class="zeile ende" style="margin-top:16px"><button class="knopf zweit" data-zu>Abbrechen</button>
      <button class="knopf gefahr gross" id="notfall-ja">${ico('sirene')}10-99 senden</button></div>`);
  $('#notfall-ja').addEventListener('click', async () => {
    const r = await anfrage('notfall', {});
    dialogZu();
    if (r.ok) melde('Notfall gesendet. Hilfe ist unterwegs.', 'gut');
  });
}

// ------------------------------------------------------------------ Sperrbildschirm
function sperrbildschirm() {
  const d = z.daten;
  const b = d.beamter;
  const neu = ungelesen();
  const hinweise = [
    d.zahlen.einsaetze ? `<span class="sp-hinweis">${ico('leitstelle')}<b>${plural(d.zahlen.einsaetze, 'offener Einsatz', 'offene Einsätze')}</b></span>` : '',
    neu ? `<span class="sp-hinweis">${ico('brett')}<b>${plural(neu, 'neue Ansage', 'neue Ansagen')}</b></span>` : '',
    d.zahlen.haftbefehle ? `<span class="sp-hinweis">${ico('haftbefehle')}<b>${plural(d.zahlen.haftbefehle, 'aktiver Haftbefehl', 'aktive Haftbefehle')}</b></span>` : '',
  ].join('');
  $('#sperre').innerHTML = `<div class="hintergrund hg-${esc(einst.hg)}"></div>
    <div class="sp-oben"><div class="sp-datum">${datumLang()}</div><div class="sp-uhr" id="sp-uhr">${hhmm(new Date())}</div></div>
    <div class="sp-mitte">${abzeichen(d.behoerde.Kurz)}<div class="sp-behoerde">${esc(d.behoerde.Name || '')}</div>
      <div class="sp-zusatz">Mobiles Datenterminal</div><div class="sp-hinweise">${hinweise}</div></div>
    <div class="sp-unten"><div class="sp-beamter">${avatar(b.name)}<div><div class="name">${esc(b.rufname ? b.rufname + ' · ' : '')}${esc(b.name)}</div>
      <div class="rang">${esc(b.rang || '')}${b.job ? ' · ' + esc(b.job) : ''}</div></div></div>
      <button class="sp-knopf" id="sp-los">${ico('schloss_offen')}Anmelden</button><div class="sp-tipp">oder Enter drücken</div></div>`;
  $('#sp-los').addEventListener('click', entsperren);
}

// ------------------------------------------------------------------ Startseite
function ungelesen() {
  return ((z.daten && z.daten.ansagen) || []).filter((a) => Number(a.id) > (Number(einst.gelesen) || 0)).length;
}

function zahlen() {
  if (!z.daten) return;
  const werte = { leitstelle: z.daten.zahlen.einsaetze, brett: ungelesen() };
  $$('[data-zahl]').forEach((el) => {
    const v = Number(werte[el.dataset.zahl]) || 0;
    el.textContent = v > 0 ? String(v) : '';
  });
}

function lageFeld(app, icon, wert, bez) {
  return `<div class="lage-feld" data-app="${app}">${kachel(icon)}<div><div class="wert">${esc(wert)}</div><div class="bez">${esc(bez)}</div></div></div>`;
}

function einsatzKurz(x) {
  return `<div class="einsatz-kurz" data-zu-einsatz-liste><span class="prio-balken p${x.prioritaet}"></span>
    <div class="haupt"><div class="titel">#${x.id} ${esc(x.titel)}</div><div class="unter">${esc(x.strasse || 'Ort unbekannt')}${x.einheiten && x.einheiten.length ? ' · ' + plural(x.einheiten.length, 'Einheit', 'Einheiten') : ' · noch keine Einheit'}</div></div>
    <span class="marke ${PRIO[x.prioritaet][0]}">${PRIO[x.prioritaet][1]}</span><span class="blass klein-text zahlen">${esc(x.zeit)}</span></div>`;
}

function startseite() {
  const d = z.daten;
  const b = d.beamter;
  const k = d.zahlen;
  const ansagen = (d.ansagen || []).slice(0, 2);
  $('#start').innerHTML = `
    ${abzeichen(d.behoerde.Kurz, 'wasserzeichen')}
    <div class="st-links">
      <div class="widget">
        <div class="wb-kopf">${avatar(b.name, 'gross', z.dienst.an ? 'an' : '')}
          <div><div class="wb-name">${esc(b.name)}</div><div class="wb-rang">${esc(b.rang || '')}${b.rufname ? ' · ' + esc(b.rufname) : ''}</div></div></div>
        <div class="wb-dienst">
          <div><div class="zeit" ${z.dienst.an ? 'data-dienstzeit="lang"' : ''}>${z.dienst.an ? uhrDauer(laufend()) : '–:––'}</div>
            <div class="seit">${z.dienst.an ? 'Im Dienst seit ' + hhmm(new Date(z.dienst.start)) + ' Uhr' : 'Außer Dienst'}</div></div>
          ${z.dienst.an ? `<button class="knopf rand-gefahr" data-dienst-aus>${ico('strom')}Beenden</button>`
            : `<button class="knopf" data-dienst-an>${ico('dienst')}Dienst beginnen</button>`}
        </div>
        <div class="wb-status zeile zwischen">${statusKnopf()}<button class="notfall-knopf" data-notfall>${ico('sirene')}10-99</button></div>
      </div>
      <div class="widget">
        <div class="widget-titel">${ico('lage')}Lage</div>
        <div class="lage">
          ${lageFeld('leitstelle', 'leitstelle', k.einsaetze, 'Offene Einsätze')}
          ${lageFeld('haftbefehle', 'haftbefehle', k.haftbefehle, 'Haftbefehle')}
          ${lageFeld('fahndungen', 'fahndungen', k.fahndungen, 'Fahndungen')}
          ${lageFeld('leitstelle', 'personal', k.einheiten, 'Im Dienst')}
        </div>
      </div>
      <div class="widget st-brett">
        <div class="widget-titel">${ico('brett')}Schwarzes Brett<span class="mehr" data-app="brett">Alle</span></div>
        ${ansagen.map((a) => `<div class="ansage-kurz ${wahr(a.wichtig) ? 'wichtig' : ''}" data-app="brett">
          <div class="titel">${wahr(a.wichtig) ? '<span class="marke rot">Wichtig</span>' : ''}${esc(a.titel)}</div>
          <div class="unter">${esc(a.text)}</div></div>`).join('') || leer('Keine Ansagen.')}
      </div>
    </div>
    <div class="st-rechts">
      <div><div class="gruss-titel">${gruss()}, ${esc(b.rang ? b.rang + ' ' + nachname(b.name) : b.name)}</div>
        <div class="gruss-unter">${datumLang()} · ${esc(d.behoerde.Name || '')}</div></div>
      <div class="raster">${RASTER.map(appSymbol).join('')}</div>
      <div class="widget">
        <div class="widget-titel">${ico('leitstelle')}Offene Einsätze<span class="mehr" data-app="leitstelle">Leitstelle</span></div>
        ${(d.einsaetze || []).map(einsatzKurz).join('') || leer('Keine offenen Einsätze.', 'haken')}
      </div>
    </div>
    <div class="dock">${DOCK.map(appSymbol).join('')}</div>`;
  zahlen();
}

async function startNeu() {
  const d = await anfrage('start');
  if (!d.beamter || !z.daten) return;
  Object.assign(z.daten, d);
  dienstSetzen(d.beamter.imDienst, d.beamter.dienstLaufend);
  statusleiste();
  zahlen();
  if (!z.offen) return;
  if (!z.app && !$('#start').classList.contains('zu')) startseite();
  else if (z.app) kopfRechts();
}
const startNeuVerzoegert = verzoegert(startNeu, 700);

const BANNER_TITEL = { einsaetze: 'Leitstelle', haftbefehle: 'Haftbefehl', fahndungen: 'Fahndung', ansagen: 'Schwarzes Brett' };
function aktualisieren(bereich, meldung) {
  if (meldung && meldung.text) {
    banner({ app: meldung.app || bereich, titel: BANNER_TITEL[bereich], text: meldung.text, leise: bereich === 'einsaetze' });
  }
  startNeuVerzoegert();
  const app = z.app;
  if (!app || !z.offen || !$('#dialog').classList.contains('versteckt')) return;
  if (app === 'leitstelle' && (bereich === 'einsaetze' || bereich === 'einheiten')) SEITEN.leitstelle();
  else if (app === 'haftbefehle' && bereich === 'haftbefehle') SEITEN.haftbefehle();
  else if (app === 'fahndungen' && bereich === 'fahndungen') SEITEN.fahndungen();
  else if (app === 'berichte' && bereich === 'berichte' && berichteListe) berichteListe();
  else if (app === 'brett' && bereich === 'ansagen') SEITEN.brett();
  else if (app === 'personal' && bereich === 'personal') SEITEN.personal();
}

// ------------------------------------------------------------------ App-Ansicht
function leisteBauen() {
  const knopf = (id) => `<button class="leisten-knopf" data-app="${id}" title="${esc(APPS[id].titel || APPS[id].name)}">${kachel(id, true)}</button>`;
  $('#leiste').innerHTML = `<button class="leisten-knopf heim" data-heim title="Startseite">${ico('start')}</button><div class="trenner"></div>`
    + DOCK.map(knopf).join('') + '<div class="trenner"></div>' + RASTER.map(knopf).join('');
}

function statusKnopf() {
  const s = statusInfo(z.daten.beamter.status);
  return `<button class="status-knopf" data-status-knopf title="Status ändern"><span class="punkt" style="color:${esc(s.farbe)}"></span>
    <span class="code">${esc(s.code)}</span><span class="gedaempft">${esc(s.text)}</span>${ico('runter')}</button>`;
}

function kopf() {
  const a = APPS[z.app];
  $('#app-kopf').innerHTML = `${kachel(z.app)}<div class="app-titel">${esc(a.titel || a.name)}</div><div class="app-unter" id="app-unter"></div>
    <div class="kopf-aktionen" id="kopf-aktionen"></div><div class="kopf-rechts" id="kopf-rechts"></div>`;
  kopfRechts();
}
function kopfRechts() {
  const el = $('#kopf-rechts');
  if (el) el.innerHTML = `${statusKnopf()}<button class="notfall-knopf" data-notfall title="Notfallknopf">${ico('sirene')}10-99</button>`;
}
function kopfAktionen(html) { const el = $('#kopf-aktionen'); if (el) el.innerHTML = html; }
function kopfUnter(text) { const el = $('#app-unter'); if (el) el.textContent = text ? '· ' + text : ''; }

function oeffneApp(id) {
  if (!APPS[id] || !z.daten) return;
  popupZu();
  dialogZu();
  z.app = id;
  z.entsperrt = true;
  $$('#leiste [data-app]').forEach((b) => b.classList.toggle('aktiv', b.dataset.app === id));
  kopf();
  ebene('app');
  zahlen();
  const inh = $('#inhalt');
  inh.innerHTML = '';
  inh.scrollTop = 0;
  inh.style.animation = 'none';
  void inh.offsetWidth;
  inh.style.animation = '';
  if (z.daten.pflicht && !z.dienst.an && !OHNE_DIENST.has(id)) {
    inh.innerHTML = `<div class="karte" style="max-width:560px;margin:60px auto;text-align:center;padding:30px">
      <div class="dienst-gross" style="justify-content:center;flex-direction:column;gap:14px"><div class="uhr-ring aus">${ico('dienst')}</div>
      <div style="font-size:18px;font-weight:700">Du bist außer Dienst</div>
      <div class="gedaempft">Diese App steht erst nach Dienstbeginn zur Verfügung.</div>
      <button class="knopf gross" data-dienst-an>${ico('dienst')}Dienst beginnen</button></div></div>`;
    return;
  }
  SEITEN[id]();
}

// ------------------------------------------------------------------ Dialog und Bausteine
function dialog(html) {
  const d = $('#dialog');
  d.innerHTML = `<div class="dialog">${html}</div>`;
  d.classList.remove('versteckt');
  $$('[data-zu]', d).forEach((b) => b.addEventListener('click', dialogZu));
  d.onclick = (e) => { if (e.target === d) dialogZu(); };
  const erstes = $('input:not([type=checkbox]), textarea', d);
  if (erstes) erstes.focus();
}
function dialogZu() { $('#dialog').classList.add('versteckt'); $('#dialog').innerHTML = ''; }

// Personenwahl: Eingabefeld mit Vorschlaegen aus der Datenbank
function personWaehler(feld, beiWahl) {
  const box = document.createElement('div');
  box.className = 'vorschlaege versteckt';
  feld.parentElement.classList.add('waehler');
  feld.parentElement.appendChild(box);
  feld.addEventListener('input', verzoegert(async () => {
    const t = feld.value.trim();
    if (t.length < 2) { box.classList.add('versteckt'); return; }
    const r = await anfrage('personen_suche', { text: t });
    const liste = r.liste || [];
    box.innerHTML = liste.length ? liste.map((p, i) => `<div data-i="${i}">${esc(p.firstname)} ${esc(p.lastname)}
        <span class="blass klein-text">· ${esc(p.dateofbirth || '')}</span></div>`).join('') : '<div class="blass">Keine Treffer</div>';
    box.classList.remove('versteckt');
    $$('[data-i]', box).forEach((el) => el.addEventListener('click', () => {
      const p = liste[Number(el.dataset.i)];
      box.classList.add('versteckt');
      feld.value = '';
      beiWahl({ identifier: p.identifier, name: `${p.firstname} ${p.lastname}` });
    }));
  }));
}

function deliktAuswahlHtml() {
  return `<div class="liste" style="max-height:230px">${z.daten.bussgelder.map((k) => `
    <div class="blass klein-text" style="margin:8px 0 2px;font-weight:600">${esc(k.kategorie)}</div>
    ${k.delikte.map((d) => `<label class="delikt"><input type="checkbox" value="${esc(d.id)}"><span class="name">${esc(d.name)}</span></label>`).join('')}`).join('')}</div>`;
}

// ------------------------------------------------------------------ Seiten
const SEITEN = {};
let berichteListe = null;

// ---------- Personen
SEITEN.personen = () => {
  $('#inhalt').innerHTML = `
    <div class="spalten drei">
      <div class="karte"><div class="suche">${ico('suche')}<input id="p-suche" placeholder="Name, Telefonnummer oder ID …" autocomplete="off"></div>
        <div class="liste" id="p-liste" style="margin-top:12px">${leer('Mindestens zwei Buchstaben eingeben.', 'suche')}</div></div>
      <div id="p-akte" class="stapel">${z.person ? '' : `<div class="karte">${leer('Person suchen und auswählen.', 'personen')}</div>`}</div>
    </div>`;
  const feld = $('#p-suche');
  feld.addEventListener('input', verzoegert(async () => {
    const t = feld.value.trim();
    if (t.length < 2) return;
    const r = await anfrage('personen_suche', { text: t });
    const liste = r.liste || [];
    $('#p-liste').innerHTML = liste.map((p) => `<div class="eintrag ${p.identifier === z.person ? 'gewaehlt' : ''}" data-id="${esc(p.identifier)}">
        ${avatar(p.firstname + ' ' + p.lastname, 'klein')}<div class="haupt"><div class="titel">${esc(p.firstname)} ${esc(p.lastname)}</div>
        <div class="unter">${esc(p.dateofbirth || '–')} · ${esc(GESCHLECHT[p.sex] || p.sex || '–')}</div></div>
        ${p.haftbefehl ? '<span class="marke rot">Haftbefehl</span>' : ''}</div>`).join('') || leer('Keine Treffer.');
    $$('#p-liste [data-id]').forEach((el) => el.addEventListener('click', () => personZeigen(el.dataset.id)));
  }));
  feld.focus();
  if (z.person) personZeigen(z.person);
};

async function personZeigen(id) {
  z.person = id;
  $$('#p-liste [data-id]').forEach((el) => el.classList.toggle('gewaehlt', el.dataset.id === id));
  const p = await anfrage('person', { identifier: id });
  if (p.fehler || z.app !== 'personen') return;
  const a = p.akte || {};
  const name = `${p.firstname} ${p.lastname}`;
  const r = z.daten.rechte;
  kopfUnter(name);
  $('#p-akte').innerHTML = `
    <div class="karte">
      <div class="akte-kopf">
        <div class="foto" ${a.foto ? `style="background-image:url('${esc(a.foto)}')"` : ''}>${a.foto ? '' : ico('personen')}</div>
        <div style="flex:1;min-width:0">
          <div class="zeile" style="margin-bottom:12px"><span style="font-size:22px;font-weight:700;letter-spacing:-.3px">${esc(name)}</span>
            ${wahr(a.gefaehrlich) ? `<span class="marke rot">${ico('alarm')}Gefährlich</span>` : ''}
            ${p.haftbefehle.length ? '<span class="marke rot">Haftbefehl</span>' : ''}
            ${p.fahndungen.length ? '<span class="marke gelb">Fahndung</span>' : ''}
            <span class="marke ${p.online ? 'gruen' : 'grau'}">${p.online ? 'In der Stadt' : 'Nicht in der Stadt'}</span></div>
          <div class="daten">
            <div><span>Geburtsdatum</span>${esc(p.dateofbirth || '–')}</div>
            <div><span>Geschlecht</span>${esc(GESCHLECHT[p.sex] || p.sex || '–')}</div>
            <div><span>Größe</span>${p.height ? esc(p.height) + ' cm' : '–'}</div>
            <div><span>Telefon</span>${p.telefon ? esc(p.telefon) : '<span class="blass">nicht eingetragen</span>'}</div>
            <div><span>Fahrzeuge</span>${p.fahrzeuge.length}</div>
            <div><span>Einträge</span>${p.vorstrafen.length}</div>
          </div>
        </div>
      </div>
      <div class="zeile" style="margin-top:16px">
        <button class="knopf" id="a-strafe" ${r.strafe ? '' : 'disabled'}>${ico('bussgelder')}Strafe verhängen</button>
        <button class="knopf zweit" id="a-haft" ${r.haftbefehl ? '' : 'disabled'}>${ico('haftbefehle')}Haftbefehl</button>
        <button class="knopf zweit" id="a-fahndung" ${r.fahndung ? '' : 'disabled'}>${ico('fahndungen')}Fahndung</button>
        <button class="knopf zweit" id="a-bericht">${ico('berichte')}Bericht</button>
      </div>
    </div>
    <div class="spalten">
      <div class="karte"><h2>${ico('stift')}Akte</h2>
        <label class="feldname" style="margin-top:0">Notizen</label><textarea id="a-notizen" maxlength="4000">${esc(a.notizen || '')}</textarea>
        <label class="feldname">Telefonnummer${p.telefonHandy ? ` <span class="blass">(Handy: ${esc(p.telefonHandy)})</span>` : ''}</label>
        <input id="a-telefon" value="${esc(a.telefon || '')}" maxlength="30" placeholder="${esc(p.telefonHandy ? 'leer lassen = Nummer vom Handy' : 'z. B. 555-0142')}">
        <label class="feldname">Foto-Link (https://…)</label><input id="a-foto" value="${esc(a.foto || '')}" maxlength="255">
        <div class="zeile zwischen" style="margin-top:12px">
          <label class="delikt" style="padding:0"><input type="checkbox" id="a-gefaehrlich" ${wahr(a.gefaehrlich) ? 'checked' : ''}><span>Als gefährlich markieren</span></label>
          <button class="knopf" id="a-speichern">${ico('haken')}Speichern</button></div>
      </div>
      <div class="stapel">
        <div class="karte"><h2>${ico('handbuch')}Lizenzen</h2><div class="chips">${p.lizenzen.map((l) => `<span class="chip">${ico('haken')}${esc(l.label || l.type)}</span>`).join('') || '<span class="blass">Keine</span>'}</div></div>
        <div class="karte"><h2>${ico('fahrzeuge')}Fahrzeuge</h2><div class="liste">${p.fahrzeuge.map((f) => `<div class="eintrag" data-kz="${esc(f.kennzeichen)}">
          ${schild(f.kennzeichen, 'klein')}<div class="haupt"><div class="titel">${esc(f.modellName || 'Unbekanntes Modell')}</div></div>${ico('zurueck', 'blass" style="transform:rotate(180deg)')}</div>`).join('') || leer('Keine Fahrzeuge.')}</div></div>
      </div>
    </div>
    ${p.haftbefehle.length || p.fahndungen.length ? `<div class="karte"><h2>${ico('alarm')}Haftbefehle und Fahndungen</h2><div class="liste">
      ${p.haftbefehle.map((h) => `<div class="eintrag still"><span class="marke rot">Haftbefehl</span><div class="haupt"><div class="titel">${esc(h.grund)}</div>
        <div class="unter">${esc(deliktNamen(h.delikte).join(', ') || '–')} · ${esc(h.beamter)} · ${esc(h.datum)}</div></div></div>`).join('')}
      ${p.fahndungen.map((f) => `<div class="eintrag still"><span class="marke gelb">Fahndung</span><div class="haupt"><div class="titel">${esc(f.titel)}</div>
        <div class="unter">${esc(f.beschreibung || '')} · ${esc(f.datum)}</div></div></div>`).join('')}</div></div>` : ''}
    <div class="karte"><h2>${ico('bussgelder')}Strafregister</h2>
      ${p.vorstrafen.length ? `<table><thead><tr><th>Datum</th><th>Delikte</th><th class="rechts">Bußgeld</th><th class="rechts">Haft</th><th>Beamter</th></tr></thead><tbody>
      ${p.vorstrafen.map((v) => `<tr><td class="gedaempft zahlen">${esc(v.datum)}</td><td>${esc(deliktNamen(v.delikte).join(', '))}${v.notiz ? `<div class="blass klein-text">${esc(v.notiz)}</div>` : ''}</td>
        <td class="rechts zahlen">${geld(v.geld)}</td><td class="rechts zahlen">${v.haft ? esc(v.haft) + ' Mon.' : '–'}</td><td>${esc(v.beamter)}</td></tr>`).join('')}</tbody></table>` : leer('Keine Einträge.')}</div>
    <div class="karte"><h2>${ico('berichte')}Berichte</h2><div class="liste">${p.berichte.map((b) => `<div class="eintrag" data-bericht="${b.id}"><div class="haupt">
      <div class="titel">#${b.id} ${esc(b.titel)}</div><div class="unter">${esc(b.art)} · ${esc(b.datum)}</div></div></div>`).join('') || leer('Keine Berichte.')}</div></div>`;

  $('#a-speichern').addEventListener('click', async () => {
    const r2 = await anfrage('person_speichern', {
      identifier: id, notizen: $('#a-notizen').value, telefon: $('#a-telefon').value.trim(), foto: $('#a-foto').value.trim(), gefaehrlich: $('#a-gefaehrlich').checked,
    });
    if (r2.ok) { melde('Akte gespeichert.', 'gut'); personZeigen(id); }
  });
  $('#a-strafe').addEventListener('click', () => { z.strafe.person = { identifier: id, name }; oeffneApp('bussgelder'); });
  $('#a-haft').addEventListener('click', () => haftbefehlDialog({ identifier: id, name }));
  $('#a-fahndung').addEventListener('click', () => fahndungDialog({ art: 'person', person: { identifier: id, name }, titel: `Fahndung nach ${name}` }));
  $('#a-bericht').addEventListener('click', () => { z.neuerBericht = { beteiligte: [{ identifier: id, name }] }; z.bericht = null; oeffneApp('berichte'); });
  $$('#p-akte [data-kz]').forEach((el) => el.addEventListener('click', () => { z.fahrzeug = el.dataset.kz; oeffneApp('fahrzeuge'); }));
  $$('#p-akte [data-bericht]').forEach((el) => el.addEventListener('click', () => { z.bericht = Number(el.dataset.bericht); z.neuerBericht = null; oeffneApp('berichte'); }));
}

// ---------- Fahrzeuge
SEITEN.fahrzeuge = () => {
  $('#inhalt').innerHTML = `
    <div class="spalten drei">
      <div class="karte"><div class="suche">${ico('suche')}<input id="f-suche" placeholder="Kennzeichen eingeben …" autocomplete="off" style="text-transform:uppercase"></div>
        <div class="liste" id="f-liste" style="margin-top:12px">${leer('Mindestens zwei Zeichen eingeben.', 'suche')}</div></div>
      <div id="f-akte" class="stapel">${z.fahrzeug ? '' : `<div class="karte">${leer('Kennzeichen suchen und auswählen.', 'fahrzeuge')}</div>`}</div>
    </div>`;
  const feld = $('#f-suche');
  feld.addEventListener('input', verzoegert(async () => {
    const t = feld.value.trim();
    if (t.length < 2) return;
    const r = await anfrage('fahrzeug_suche', { text: t });
    const liste = r.liste || [];
    $('#f-liste').innerHTML = liste.map((f) => `<div class="eintrag ${f.kennzeichen === z.fahrzeug ? 'gewaehlt' : ''}" data-kz="${esc(f.kennzeichen)}">${schild(f.kennzeichen, 'klein')}
        <div class="haupt"><div class="titel">${esc(f.modellName || 'Fahrzeug')}</div><div class="unter">${esc(f.halterName || 'unbekannt')}</div></div>
        ${f.gestohlen ? '<span class="marke rot">Gestohlen</span>' : ''}${f.fahndung ? '<span class="marke gelb">Fahndung</span>' : ''}</div>`).join('') || leer('Keine Treffer.');
    $$('#f-liste [data-kz]').forEach((el) => el.addEventListener('click', () => fahrzeugZeigen(el.dataset.kz)));
  }));
  feld.focus();
  if (z.fahrzeug) fahrzeugZeigen(z.fahrzeug);
};

async function fahrzeugZeigen(kz) {
  z.fahrzeug = kz;
  $$('#f-liste [data-kz]').forEach((el) => el.classList.toggle('gewaehlt', el.dataset.kz === kz));
  const f = await anfrage('fahrzeug', { kennzeichen: kz });
  if (f.fehler || z.app !== 'fahrzeuge') return;
  kopfUnter(f.kennzeichen);
  $('#f-akte').innerHTML = `
    <div class="karte">
      <div class="zeile zwischen">
        <div class="zeile" style="gap:18px">${schild(f.kennzeichen, 'gross')}
          <div><div style="font-size:19px;font-weight:700">${esc(f.modellName || 'Unbekanntes Modell')}</div>
            <div class="gedaempft">Halter: <a class="link" id="f-halter">${esc(f.halterName || 'unbekannt')}</a></div></div></div>
        <div class="zeile">${f.gestohlen ? '<span class="marke rot">Gestohlen</span>' : ''}${f.fahndungen.length ? '<span class="marke gelb">Fahndung</span>' : ''}
          ${!f.gestohlen && !f.fahndungen.length ? '<span class="marke gruen">Ohne Befund</span>' : ''}</div>
      </div>
    </div>
    <div class="karte"><h2>${ico('stift')}Akte</h2>
      <label class="feldname" style="margin-top:0">Notizen</label><textarea id="f-notizen" maxlength="2000">${esc(f.notizen || '')}</textarea>
      <div class="zeile zwischen" style="margin-top:12px">
        <label class="delikt" style="padding:0"><input type="checkbox" id="f-gestohlen" ${f.gestohlen ? 'checked' : ''}><span>Als gestohlen gemeldet</span></label>
        <div class="zeile"><button class="knopf zweit" id="f-fahndung" ${z.daten.rechte.fahndung ? '' : 'disabled'}>${ico('fahndungen')}Fahndung ausschreiben</button>
        <button class="knopf" id="f-speichern">${ico('haken')}Speichern</button></div></div>
    </div>
    ${f.fahndungen.length ? `<div class="karte"><h2>${ico('fahndungen')}Fahndungen</h2><div class="liste">${f.fahndungen.map((x) => `<div class="eintrag still"><span class="marke gelb">Fahndung</span>
      <div class="haupt"><div class="titel">${esc(x.titel)}</div><div class="unter">${esc(x.beschreibung || '')} · ${esc(x.datum)}</div></div></div>`).join('')}</div></div>` : ''}`;
  $('#f-speichern').addEventListener('click', async () => {
    const r = await anfrage('fahrzeug_speichern', { kennzeichen: kz, notizen: $('#f-notizen').value, gestohlen: $('#f-gestohlen').checked });
    if (r.ok) { melde('Fahrzeugakte gespeichert.', 'gut'); fahrzeugZeigen(kz); }
  });
  $('#f-halter').addEventListener('click', () => { if (f.halter) { z.person = f.halter; oeffneApp('personen'); } });
  $('#f-fahndung').addEventListener('click', () => fahndungDialog({ art: 'fahrzeug', kennzeichen: kz, titel: `Fahndung nach ${kz}` }));
}

// ---------- Haftbefehle
SEITEN.haftbefehle = async () => {
  const r = await anfrage('haftbefehle');
  if (z.app !== 'haftbefehle') return;
  const liste = r.liste || [];
  const recht = z.daten.rechte;
  kopfUnter(plural(liste.length, 'aktiver Haftbefehl', 'aktive Haftbefehle'));
  kopfAktionen(`<button class="knopf klein" id="h-neu" ${recht.haftbefehl ? '' : 'disabled'}>${ico('plus')}Neuer Haftbefehl</button>`);
  $('#inhalt').innerHTML = `<div class="karte">${liste.length ? `<table><thead><tr><th>Person</th><th>Grund</th><th>Delikte</th><th>Ausgestellt von</th><th>Datum</th><th></th></tr></thead><tbody>
      ${liste.map((h) => `<tr><td><div class="zeile" style="flex-wrap:nowrap">${avatar(h.name, 'klein')}<a class="link" data-person="${esc(h.identifier)}">${esc(h.name)}</a></div></td>
        <td>${esc(h.grund)}</td><td class="klein-text gedaempft">${esc(deliktNamen(h.delikte).join(', ') || '–')}</td><td>${esc(h.beamter)}</td>
        <td class="gedaempft zahlen">${esc(h.datum)}</td>
        <td class="rechts"><button class="knopf zweit klein" data-schliessen="${h.id}" ${recht.haftbefehlSchliessen ? '' : 'disabled'}>${ico('haken')}Vollstreckt</button></td></tr>`).join('')}</tbody></table>`
    : leer('Keine aktiven Haftbefehle.', 'haken')}</div>`;
  $('#h-neu').addEventListener('click', () => haftbefehlDialog(null));
  $$('#inhalt [data-person]').forEach((el) => el.addEventListener('click', () => { z.person = el.dataset.person; oeffneApp('personen'); }));
  $$('[data-schliessen]').forEach((el) => el.addEventListener('click', async () => {
    const r2 = await anfrage('haftbefehl_schliessen', { id: Number(el.dataset.schliessen) });
    if (r2.ok) { melde('Haftbefehl geschlossen.', 'gut'); SEITEN.haftbefehle(); }
  }));
};

function haftbefehlDialog(person) {
  let gewaehlt = person;
  dialog(`<h1>${ico('haftbefehle')}Haftbefehl ausstellen</h1>
    <label class="feldname">Person</label>
    <div id="hb-person">${person ? `<span class="chip">${ico('personen')}${esc(person.name)}</span>` : '<div><input id="hb-suche" placeholder="Name suchen …" autocomplete="off"></div>'}</div>
    <label class="feldname">Grund</label><textarea id="hb-grund" maxlength="1000" placeholder="Sachverhalt kurz beschreiben"></textarea>
    <label class="feldname">Delikte</label>${deliktAuswahlHtml()}
    <div class="zeile ende" style="margin-top:16px"><button class="knopf zweit" data-zu>Abbrechen</button><button class="knopf" id="hb-ok">${ico('haken')}Ausstellen</button></div>`);
  if (!person) {
    personWaehler($('#hb-suche'), (p) => { gewaehlt = p; $('#hb-person').innerHTML = `<span class="chip">${ico('personen')}${esc(p.name)}</span>`; });
  }
  $('#hb-ok').addEventListener('click', async () => {
    if (!gewaehlt) return melde('Bitte eine Person wählen.', 'fehler');
    const delikte = $$('#dialog input[type=checkbox]:checked').map((c) => c.value);
    const r = await anfrage('haftbefehl_neu', { identifier: gewaehlt.identifier, grund: $('#hb-grund').value, delikte });
    if (r.ok) {
      dialogZu();
      melde('Haftbefehl ausgestellt.', 'gut');
      if (z.app === 'personen') personZeigen(gewaehlt.identifier); else oeffneApp('haftbefehle');
    }
    return undefined;
  });
}

// ---------- Fahndungen
SEITEN.fahndungen = async () => {
  const r = await anfrage('fahndungen');
  if (z.app !== 'fahndungen') return;
  const liste = r.liste || [];
  const recht = z.daten.rechte;
  kopfUnter(plural(liste.length, 'aktive Fahndung', 'aktive Fahndungen'));
  kopfAktionen(`<button class="knopf klein" id="fa-neu" ${recht.fahndung ? '' : 'disabled'}>${ico('plus')}Neue Fahndung</button>`);
  $('#inhalt').innerHTML = `<div class="karte"><div class="liste" style="max-height:none">${liste.map((f) => `<div class="eintrag still">
      <span class="marke ${f.art === 'fahrzeug' ? 'grau' : 'gelb'}">${f.art === 'fahrzeug' ? 'Fahrzeug' : 'Person'}</span>
      ${f.kennzeichen ? schild(f.kennzeichen, 'klein') : ''}
      <div class="haupt"><div class="titel">${esc(f.titel)}</div>
        <div class="unter">${esc(f.beschreibung || '')}${f.beschreibung ? ' · ' : ''}${esc(f.beamter)} · ${esc(f.datum)}</div></div>
      ${f.identifier ? `<button class="knopf zweit klein" data-person="${esc(f.identifier)}">${ico('personen')}Akte</button>` : ''}
      ${f.kennzeichen ? `<button class="knopf zweit klein" data-kz="${esc(f.kennzeichen)}">${ico('fahrzeuge')}Fahrzeug</button>` : ''}
      <button class="knopf zweit klein" data-schliessen="${f.id}" ${recht.fahndung ? '' : 'disabled'}>${ico('haken')}Erledigt</button></div>`).join('') || leer('Keine aktiven Fahndungen.', 'haken')}</div></div>`;
  $('#fa-neu').addEventListener('click', () => fahndungDialog({ art: 'person' }));
  $$('#inhalt [data-person]').forEach((el) => el.addEventListener('click', () => { z.person = el.dataset.person; oeffneApp('personen'); }));
  $$('#inhalt [data-kz]').forEach((el) => el.addEventListener('click', () => { z.fahrzeug = el.dataset.kz; oeffneApp('fahrzeuge'); }));
  $$('[data-schliessen]').forEach((el) => el.addEventListener('click', async () => {
    const r2 = await anfrage('fahndung_schliessen', { id: Number(el.dataset.schliessen) });
    if (r2.ok) { melde('Fahndung beendet.', 'gut'); SEITEN.fahndungen(); }
  }));
};

function fahndungDialog(vorgabe) {
  let art = vorgabe.art || 'person';
  let person = vorgabe.person || null;
  dialog(`<h1>${ico('fahndungen')}Fahndung ausschreiben</h1>
    <div class="segment"><button data-art="person">Person</button><button data-art="fahrzeug">Fahrzeug</button></div>
    <label class="feldname">Titel</label><input id="fd-titel" maxlength="100" value="${esc(vorgabe.titel || '')}">
    <div id="fd-person-bereich"><label class="feldname">Person (optional)</label>
      <div id="fd-person">${person ? `<span class="chip">${ico('personen')}${esc(person.name)}</span>` : '<div><input id="fd-suche" placeholder="Name suchen …" autocomplete="off"></div>'}</div></div>
    <div id="fd-kz-bereich"><label class="feldname">Kennzeichen</label><input id="fd-kz" maxlength="12" value="${esc(vorgabe.kennzeichen || '')}" style="text-transform:uppercase"></div>
    <label class="feldname">Beschreibung</label><textarea id="fd-text" maxlength="1000" placeholder="Aussehen, Kleidung, Fahrzeugfarbe, Fluchtrichtung …"></textarea>
    <div class="zeile ende" style="margin-top:16px"><button class="knopf zweit" data-zu>Abbrechen</button><button class="knopf" id="fd-ok">${ico('haken')}Ausschreiben</button></div>`);
  const artSetzen = (a) => {
    art = a;
    $$('#dialog [data-art]').forEach((b) => b.classList.toggle('an', b.dataset.art === a));
    $('#fd-person-bereich').classList.toggle('versteckt', a !== 'person');
    $('#fd-kz-bereich').classList.toggle('versteckt', a !== 'fahrzeug');
  };
  $$('#dialog [data-art]').forEach((b) => b.addEventListener('click', () => artSetzen(b.dataset.art)));
  artSetzen(art);
  if (!person) personWaehler($('#fd-suche'), (p) => { person = p; $('#fd-person').innerHTML = `<span class="chip">${ico('personen')}${esc(p.name)}</span>`; });
  $('#fd-ok').addEventListener('click', async () => {
    const r = await anfrage('fahndung_neu', {
      art, titel: $('#fd-titel').value, beschreibung: $('#fd-text').value,
      kennzeichen: art === 'fahrzeug' ? $('#fd-kz').value : '', identifier: art === 'person' && person ? person.identifier : '',
    });
    if (r.ok) { dialogZu(); melde('Fahndung ausgeschrieben.', 'gut'); if (z.app === 'fahndungen') SEITEN.fahndungen(); }
  });
}

// ---------- Berichte
SEITEN.berichte = async () => {
  kopfAktionen(`<button class="knopf klein" id="b-neu">${ico('plus')}Neuer Bericht</button>`);
  $('#inhalt').innerHTML = `
    <div class="spalten drei">
      <div class="karte"><div class="suche">${ico('suche')}<input id="b-suche" placeholder="Titel oder Inhalt durchsuchen …" autocomplete="off"></div>
        <div class="liste" id="b-liste" style="margin-top:12px"></div></div>
      <div id="b-rechts"></div>
    </div>`;
  berichteListe = async () => {
    if (z.app !== 'berichte' || !$('#b-liste')) return;
    const r = await anfrage('berichte', { text: ($('#b-suche') || {}).value || '' });
    if (!$('#b-liste')) return;
    $('#b-liste').innerHTML = (r.liste || []).map((b) => `<div class="eintrag ${z.bericht === b.id ? 'gewaehlt' : ''}" data-id="${b.id}"><div class="haupt">
      <div class="titel">#${b.id} ${esc(b.titel)}</div><div class="unter">${esc(b.art)} · ${esc(b.beamter)} · ${esc(b.datum)}</div></div></div>`).join('') || leer('Keine Berichte.');
    $$('#b-liste [data-id]').forEach((el) => el.addEventListener('click', () => berichtZeigen(Number(el.dataset.id))));
  };
  $('#b-suche').addEventListener('input', verzoegert(() => berichteListe()));
  $('#b-neu').addEventListener('click', () => berichtFormular({ beteiligte: [] }));
  await berichteListe();
  if (z.neuerBericht) berichtFormular(z.neuerBericht);
  else if (z.bericht) berichtZeigen(z.bericht);
  else $('#b-rechts').innerHTML = `<div class="karte">${leer('Bericht auswählen oder neu anlegen.', 'berichte')}</div>`;
};

async function berichtZeigen(id) {
  z.bericht = id;
  z.neuerBericht = null;
  $$('#b-liste [data-id]').forEach((el) => el.classList.toggle('gewaehlt', Number(el.dataset.id) === id));
  const b = await anfrage('bericht', { id });
  if (b.fehler || !$('#b-rechts')) return;
  $('#b-rechts').innerHTML = `<div class="karte">
    <div class="zeile zwischen"><span style="font-size:20px;font-weight:700">#${b.id} ${esc(b.titel)}</span>
      <button class="knopf rand-gefahr klein" id="b-loeschen" ${z.daten.rechte.berichtLoeschen ? '' : 'disabled'}>${ico('muell')}Löschen</button></div>
    <div class="zeile gedaempft klein-text" style="margin:8px 0 14px"><span class="marke grau">${esc(b.art)}</span> ${esc(b.beamter)} · ${esc(b.datum)}</div>
    ${b.personen.length ? `<div class="chips" style="margin-bottom:14px">${b.personen.map((p) => `<span class="chip klickbar" data-person="${esc(p.identifier)}">${ico('personen')}${esc(p.firstname)} ${esc(p.lastname)}</span>`).join('')}</div>` : ''}
    <div class="bericht-text">${esc(b.inhalt)}</div></div>`;
  $$('#b-rechts [data-person]').forEach((el) => el.addEventListener('click', () => { z.person = el.dataset.person; oeffneApp('personen'); }));
  $('#b-loeschen').addEventListener('click', () => {
    dialog(`<h1>${ico('muell')}Bericht löschen?</h1><p>Bericht #${b.id} „${esc(b.titel)}“ wird endgültig gelöscht.</p>
      <div class="zeile ende" style="margin-top:16px"><button class="knopf zweit" data-zu>Abbrechen</button><button class="knopf gefahr" id="bl-ja">Löschen</button></div>`);
    $('#bl-ja').addEventListener('click', async () => {
      const r = await anfrage('bericht_loeschen', { id: b.id });
      dialogZu();
      if (r.ok) { z.bericht = null; melde('Bericht gelöscht.', 'gut'); SEITEN.berichte(); }
    });
  });
}

const BERICHT_VORLAGE = 'Zeit und Ort:\n\nBeteiligte:\n\nSachverhalt:\n\nMaßnahmen:\n\nVerbleib:\n';

function berichtFormular(vorgabe) {
  z.neuerBericht = vorgabe;
  const beteiligte = [...(vorgabe.beteiligte || [])];
  const arten = z.daten.berichtArten.map((a) => `<option>${esc(a)}</option>`).join('');
  $('#b-rechts').innerHTML = `<div class="karte"><h2>${ico('stift')}Neuer Bericht</h2>
    <div class="spalten" style="grid-template-columns: 1fr 220px"><div><label class="feldname" style="margin-top:0">Titel</label><input id="bf-titel" maxlength="120"></div>
      <div><label class="feldname" style="margin-top:0">Art</label><select class="feld" id="bf-art">${arten}</select></div></div>
    <label class="feldname">Beteiligte Personen</label><div class="chips" id="bf-chips" style="margin-bottom:6px"></div>
    <div><input id="bf-suche" placeholder="Person hinzufügen …" autocomplete="off"></div>
    <label class="feldname">Inhalt</label><textarea id="bf-inhalt" maxlength="8000" style="min-height:240px">${esc(BERICHT_VORLAGE)}</textarea>
    <div class="zeile ende" style="margin-top:14px"><button class="knopf zweit" id="bf-abbrechen">Abbrechen</button><button class="knopf" id="bf-ok">${ico('haken')}Bericht speichern</button></div></div>`;
  const chips = () => {
    $('#bf-chips').innerHTML = beteiligte.map((p, i) => `<span class="chip">${ico('personen')}${esc(p.name)}<button data-weg="${i}" title="Entfernen">${ico('zu')}</button></span>`).join('');
    $$('#bf-chips [data-weg]').forEach((b) => b.addEventListener('click', () => { beteiligte.splice(Number(b.dataset.weg), 1); chips(); }));
  };
  chips();
  personWaehler($('#bf-suche'), (p) => {
    if (!beteiligte.some((x) => x.identifier === p.identifier) && beteiligte.length < 10) beteiligte.push(p);
    chips();
  });
  $('#bf-abbrechen').addEventListener('click', () => { z.neuerBericht = null; SEITEN.berichte(); });
  $('#bf-ok').addEventListener('click', async () => {
    const r = await anfrage('bericht_neu', {
      titel: $('#bf-titel').value, art: $('#bf-art').value, inhalt: $('#bf-inhalt').value,
      beteiligte: beteiligte.map((p) => p.identifier),
    });
    if (r.ok) { z.neuerBericht = null; z.bericht = r.id; melde('Bericht gespeichert.', 'gut'); SEITEN.berichte(); }
  });
  $('#bf-titel').focus();
}

// ---------- Bussgelder
SEITEN.bussgelder = () => {
  const s = z.strafe;
  const anzahl = z.daten.bussgelder.reduce((n, k) => n + k.delikte.length, 0);
  kopfUnter(`${anzahl} Delikte`);
  $('#inhalt').innerHTML = `
    <div class="spalten drei">
      <div class="karte klebend"><h2>${ico('bussgelder')}Strafe verhängen</h2>
        <label class="feldname" style="margin-top:0">Person</label><div id="s-person"></div>
        <label class="feldname">Gewählte Delikte</label><div id="s-gewaehlt" class="klein-text" style="line-height:1.6"></div>
        <div class="summe" style="margin:14px 0"><div><span class="gedaempft klein-text">Bußgeld</span><br><b id="s-geld">0 $</b></div>
          <div><span class="gedaempft klein-text">Haft</span><br><b id="s-haft">0 Mon.</b></div></div>
        <label class="feldname">Notiz</label><textarea id="s-notiz" maxlength="1000" style="min-height:60px" placeholder="optional"></textarea>
        <div class="zeile" style="margin-top:14px;flex-wrap:nowrap"><button class="knopf zweit" id="s-leeren">Leeren</button>
          <button class="knopf" id="s-ok" style="flex:1" ${z.daten.rechte.strafe ? '' : 'disabled'}>${ico('haken')}Strafe verhängen</button></div>
      </div>
      <div class="karte"><div class="suche" style="margin-bottom:14px">${ico('suche')}<input id="s-filter" placeholder="Delikt suchen …" autocomplete="off"></div>
        <div class="katalog" id="s-katalog">${z.daten.bussgelder.map((k) => `<div class="kategorie"><h2>${esc(k.kategorie)}</h2>
          ${k.delikte.map((d) => `<label class="delikt" data-name="${esc(d.name.toLowerCase())}"><input type="checkbox" value="${esc(d.id)}" ${s.auswahl.has(d.id) ? 'checked' : ''}>
            <span class="name">${esc(d.name)}</span><span class="preis">${geld(d.geld)}</span><span class="haft">${d.haft ? esc(d.haft) + ' Mon.' : '–'}</span></label>`).join('')}</div>`).join('')}</div>
      </div>
    </div>`;
  const personFeld = () => {
    $('#s-person').innerHTML = s.person ? `<span class="chip">${ico('personen')}${esc(s.person.name)}<button id="s-person-weg" title="Andere Person">${ico('zu')}</button></span>`
      : '<div><input id="s-suche" placeholder="Name suchen …" autocomplete="off"></div>';
    if (s.person) $('#s-person-weg').addEventListener('click', () => { s.person = null; personFeld(); });
    else personWaehler($('#s-suche'), (p) => { s.person = p; personFeld(); });
  };
  const summe = () => {
    let g = 0;
    let h = 0;
    const namen = [];
    s.auswahl.forEach((id) => { const d = z.delikte[id]; if (d) { g += d.geld; h += d.haft; namen.push(d.name); } });
    $('#s-geld').textContent = geld(g);
    $('#s-haft').textContent = h + ' Mon.';
    $('#s-gewaehlt').innerHTML = namen.length ? namen.map((n) => `• ${esc(n)}`).join('<br>') : '<span class="blass">noch keine</span>';
  };
  personFeld();
  summe();
  $('#s-katalog').addEventListener('change', (e) => {
    if (e.target.type !== 'checkbox') return;
    if (e.target.checked) s.auswahl.add(e.target.value); else s.auswahl.delete(e.target.value);
    summe();
  });
  $('#s-filter').addEventListener('input', () => {
    const t = $('#s-filter').value.trim().toLowerCase();
    $$('#s-katalog .delikt').forEach((el) => el.classList.toggle('versteckt', t !== '' && !el.dataset.name.includes(t)));
  });
  $('#s-leeren').addEventListener('click', () => { s.auswahl.clear(); SEITEN.bussgelder(); });
  $('#s-ok').addEventListener('click', async () => {
    if (!s.person) return melde('Bitte eine Person wählen.', 'fehler');
    if (!s.auswahl.size) return melde('Bitte mindestens ein Delikt wählen.', 'fehler');
    const r = await anfrage('strafe', { identifier: s.person.identifier, delikte: [...s.auswahl], notiz: $('#s-notiz').value });
    if (!r.ok) return undefined;
    const teile = [`${geld(r.geld)}${r.haft ? `, ${r.haft} Monate Haft` : ''} eingetragen.`];
    if (!r.online) teile.push('Person ist nicht in der Stadt: nur im Strafregister vermerkt.');
    else {
      if (r.bussgeld === 'rechnung') teile.push('Rechnung wurde gesendet.');
      if (r.bussgeld === 'abgebucht') teile.push('Bußgeld wurde abgebucht.');
      if (r.haft) teile.push(r.haftAusgefuehrt ? 'Haft wurde angetreten.' : 'Haft bitte manuell vollstrecken.');
    }
    melde(teile.join(' '), 'gut');
    s.auswahl.clear();
    SEITEN.bussgelder();
    return undefined;
  });
};

// ---------- Leitstelle
SEITEN.leitstelle = async () => {
  const [e, u] = await Promise.all([anfrage('einsaetze'), anfrage('einheiten')]);
  if (z.app !== 'leitstelle') return;
  const einsaetze = e.liste || [];
  const einheiten = u.liste || [];
  z.daten.zahlen.einsaetze = einsaetze.length;
  zahlen();
  const imDienst = einheiten.filter((x) => x.imDienst).length;
  kopfUnter(`${plural(einsaetze.length, 'offener Einsatz', 'offene Einsätze')} · ${imDienst} im Dienst`);
  kopfAktionen(`<button class="knopf klein" id="l-neu">${ico('plus')}Neuer Einsatz</button>`);
  $('#inhalt').innerHTML = `
    <div class="spalten breit-links">
      <div class="stapel">${einsaetze.map((x) => `
        <div class="karte einsatz p${x.prioritaet}">
          <div class="zeile zwischen"><div class="zeile"><span class="marke ${PRIO[x.prioritaet][0]}">${PRIO[x.prioritaet][1]}</span>
            <span style="font-weight:700;font-size:15px">#${x.id} ${esc(x.titel)}</span></div><span class="blass zahlen">${esc(x.zeit)}</span></div>
          <div class="zeile gedaempft klein-text" style="margin-top:6px;gap:6px">${ico('ort')}${esc(x.strasse || 'Ort unbekannt')}${x.von ? ' · gemeldet von ' + esc(x.von) : ''}
            ${x.telefon ? `<span class="zeile" style="gap:5px;margin-left:6px;color:var(--text)">${ico('telefon')}Rückruf ${esc(x.telefon)}</span>` : ''}</div>
          ${x.beschreibung ? `<div style="margin-top:8px">${esc(x.beschreibung)}</div>` : ''}
          <div class="chips" style="margin-top:10px">${x.einheiten.map((n) => `<span class="chip">${ico('leitstelle')}${esc(n)}</span>`).join('') || '<span class="blass klein-text">Noch keine Einheit</span>'}</div>
          <div class="aktionen"><button class="knopf klein" data-annehmen="${x.id}">${ico('haken')}Annehmen</button>
            <button class="knopf zweit klein" data-weg="${x.id}">${ico('ort')}Wegpunkt</button>
            <button class="knopf zweit klein" data-zu-einsatz="${x.id}" ${z.daten.rechte.einsatzSchliessen ? '' : 'disabled'}>Abschließen</button></div>
        </div>`).join('') || `<div class="karte">${leer('Keine offenen Einsätze.', 'haken')}</div>`}</div>
      <div class="stapel">
        <div class="karte"><h2>${ico('personal')}Einheiten<span class="rechts-aktion blass">${imDienst} im Dienst</span></h2><div class="liste">${einheiten.map((x) => {
          const s = statusInfo(x.status);
          return `<div class="eintrag still ${x.imDienst ? '' : 'ausser-dienst'}">${avatar(x.name, 'klein', x.imDienst ? 'an' : '')}
            <div class="haupt"><div class="titel">${x.rufname ? esc(x.rufname) + ' · ' : ''}${esc(x.name)}</div><div class="unter">${esc(x.rang || '')}</div></div>
            <span class="zeile klein-text" style="gap:7px;flex-wrap:nowrap"><span class="einheit-status" style="background:${esc(s.farbe)};color:${esc(s.farbe)}"></span>
            <b class="zahlen">${esc(x.status)}</b><span class="gedaempft">${esc(s.text)}</span></span></div>`;
        }).join('') || leer('Keine Beamten in der Stadt.')}</div></div>
        <div class="karte"><h2>${ico('stift')}Mein Rufname</h2><div class="zeile" style="flex-wrap:nowrap"><input id="l-rufname" maxlength="12" placeholder="z. B. 1-ADAM-12" value="${esc(z.daten.beamter.rufname || '')}">
          <button class="knopf" id="l-ruf-ok">Speichern</button></div></div>
      </div>
    </div>`;
  $('#l-neu').addEventListener('click', einsatzDialog);
  $$('[data-annehmen]').forEach((b) => b.addEventListener('click', async () => {
    const r = await anfrage('einsatz_annehmen', { id: Number(b.dataset.annehmen) });
    if (r.ok) {
      const war = z.dienst.an;
      z.daten.beamter.status = '10-97';
      if (!war) dienstGeaendert(true, 0); else kopfRechts();
      melde('Einsatz angenommen, Wegpunkt gesetzt.', 'gut');
    }
  }));
  $$('[data-weg]').forEach((b) => b.addEventListener('click', () => {
    const x = einsaetze.find((y) => y.id === Number(b.dataset.weg));
    if (x && x.coords) { post('wegpunkt', x.coords); melde('Wegpunkt gesetzt.', 'gut'); }
  }));
  $$('[data-zu-einsatz]').forEach((b) => b.addEventListener('click', async () => {
    const r = await anfrage('einsatz_schliessen', { id: Number(b.dataset.zuEinsatz) });
    if (r.ok) melde('Einsatz abgeschlossen.', 'gut');
  }));
  $('#l-ruf-ok').addEventListener('click', async () => {
    const ruf = $('#l-rufname').value.trim();
    const r = await anfrage('rufname', { rufname: ruf });
    if (r.ok) { z.daten.beamter.rufname = ruf || null; melde('Rufname gespeichert.', 'gut'); }
  });
};

function einsatzDialog() {
  dialog(`<h1>${ico('leitstelle')}Neuer Einsatz</h1><p>Als Einsatzort wird dein aktueller Standort übernommen.</p>
    <label class="feldname">Titel</label><input id="ed-titel" maxlength="80" placeholder="z. B. Verkehrsunfall mit Verletzten">
    <label class="feldname">Priorität</label><div class="segment" id="ed-prio"><button data-p="1">1 · Dringend</button><button data-p="2" class="an">2 · Normal</button><button data-p="3">3 · Niedrig</button></div>
    <label class="feldname">Beschreibung</label><textarea id="ed-text" maxlength="500"></textarea>
    <div class="zeile ende" style="margin-top:16px"><button class="knopf zweit" data-zu>Abbrechen</button><button class="knopf" id="ed-ok">${ico('plus')}Anlegen</button></div>`);
  let prio = 2;
  $$('#ed-prio [data-p]').forEach((b) => b.addEventListener('click', () => {
    prio = Number(b.dataset.p);
    $$('#ed-prio [data-p]').forEach((x) => x.classList.toggle('an', x === b));
  }));
  $('#ed-ok').addEventListener('click', async () => {
    const r = await anfrage('einsatz_neu', { titel: $('#ed-titel').value, prioritaet: prio, beschreibung: $('#ed-text').value });
    if (r.ok) { dialogZu(); melde('Einsatz angelegt.', 'gut'); }
  });
}

// ---------- Kennzeichen-Scanner (App)
function scanKarte(e) {
  return `<div class="scan-ergebnis">
    <div class="zeile" style="gap:16px">${schild(e.kennzeichen, 'gross')}${ampel(e.stufe)}</div>
    <div class="daten" style="grid-template-columns:1fr 1fr;width:100%">
      <div><span>Fahrzeug</span>${esc(e.modellName || (e.registriert ? 'Unbekanntes Modell' : '–'))}</div>
      <div><span>Halter</span>${e.registriert ? `<a class="link" data-halter="${esc(e.halter || '')}">${esc(e.halterName || 'unbekannt')}</a>` : 'Kein Eintrag im Register'}</div>
    </div>
    <div style="width:100%">${(e.treffer || []).map((t) => `<div class="treffer-zeile ${t.stufe === 'rot' ? 'rot' : 'gelb'}">${ico((TREFFER[t.art] || [])[1] || 'alarm')}<span>${esc(t.text)}</span></div>`).join('')}</div>
    ${e.registriert ? `<button class="knopf zweit" data-akte="${esc(e.kennzeichen)}">${ico('fahrzeuge')}Fahrzeugakte öffnen</button>` : ''}</div>`;
}

function scanKlicks(bereich) {
  $$('[data-halter]', bereich).forEach((el) => el.addEventListener('click', () => { if (el.dataset.halter) { z.person = el.dataset.halter; oeffneApp('personen'); } }));
  $$('[data-akte]', bereich).forEach((el) => el.addEventListener('click', () => { z.fahrzeug = el.dataset.akte; oeffneApp('fahrzeuge'); }));
}

function verlaufZeichnen() {
  const box = $('#sc-verlauf');
  if (!box) return;
  const nur = $('#sc-nur') && $('#sc-nur').checked;
  const liste = z.scanner.verlauf.filter((v) => !nur || v.ergebnis.stufe === 'rot' || v.ergebnis.stufe === 'gelb');
  box.innerHTML = liste.length ? `<table><thead><tr><th>Zeit</th><th></th><th>Kennzeichen</th><th>Fahrzeug</th><th>Halter</th><th>Ergebnis</th></tr></thead><tbody>
    ${liste.map((v, i) => `<tr data-v="${i}" style="cursor:pointer"><td class="gedaempft zahlen">${hhmm(new Date(v.zeit))}</td>
      <td class="blass" title="${v.seite === 'vorne' ? 'vorne' : 'hinten'}">${ico(v.seite === 'vorne' ? 'pfeil_hoch' : 'pfeil_runter')}</td>
      <td>${schild(v.kennzeichen, 'klein')}</td><td>${esc(v.modell || v.ergebnis.modellName || '–')}</td>
      <td>${v.ergebnis.registriert ? esc(v.ergebnis.halterName || 'unbekannt') : '<span class="blass">kein Eintrag</span>'}</td>
      <td><div class="chips">${v.ergebnis.treffer && v.ergebnis.treffer.length ? v.ergebnis.treffer.map((t) => `<span class="marke ${t.stufe === 'rot' ? 'rot' : 'gelb'}">${esc((TREFFER[t.art] || [t.art])[0])}</span>`).join('') : ampel(v.ergebnis.stufe)}</div></td></tr>`).join('')}</tbody></table>`
    : leer(nur ? 'Noch keine Treffer.' : 'Noch keine Kennzeichen erfasst. Der Scanner läuft automatisch im Einsatzfahrzeug.', 'scanner');
  $$('#sc-verlauf [data-v]').forEach((tr) => tr.addEventListener('click', () => {
    const v = liste[Number(tr.dataset.v)];
    $('#sc-kz').value = v.kennzeichen;
    $('#sc-ergebnis').innerHTML = scanKarte({ ...v.ergebnis, modellName: v.modell || v.ergebnis.modellName });
    scanKlicks($('#sc-ergebnis'));
  }));
}

SEITEN.scanner = () => {
  const t = (z.daten.tasten && z.daten.tasten.scanner) || {};
  const treffer = z.scanner.verlauf.filter((v) => v.ergebnis.stufe === 'rot').length;
  kopfUnter(`${plural(z.scanner.verlauf.length, 'Kennzeichen', 'Kennzeichen')} erfasst · ${plural(treffer, 'Treffer', 'Treffer')}`);
  kopfAktionen(z.scanner.verfuegbar ? `<label class="zeile" style="gap:10px;font-weight:600;flex-wrap:nowrap">Automatisch scannen
    <span class="schalter"><input type="checkbox" id="sc-an" ${z.scanner.an ? 'checked' : ''}><span></span></span></label>` : '<span class="marke grau">Scanner auf diesem Server aus</span>');
  $('#inhalt').innerHTML = `
    <div class="spalten" style="grid-template-columns: 390px 1fr">
      <div class="stapel">
        <div class="karte"><h2>${ico('suche')}Kennzeichen prüfen</h2>
          <div class="zeile" style="flex-wrap:nowrap"><input id="sc-kz" maxlength="12" placeholder="z. B. BRN 482" style="text-transform:uppercase" value="${esc(z.scanKz || '')}">
            <button class="knopf" id="sc-pruefen">Prüfen</button></div>
          <div id="sc-ergebnis" style="margin-top:16px"></div></div>
        <div class="karte"><h2>${ico('info')}So funktioniert's</h2>
          <div class="gedaempft" style="line-height:1.6">Im Einsatzfahrzeug liest der Scanner die Kennzeichen vor und hinter dir. Bei gestohlenen Fahrzeugen,
            Fahndungen oder Haftbefehlen gegen den Halter schlägt er Alarm.</div>
          ${t.AnAus ? `<div class="zeile" style="margin-top:14px;gap:16px"><span><span class="taste">${esc(tasteName(t.AnAus))}</span> an/aus</span>
            <span><span class="taste">${esc(tasteName(t.Sperren))}</span> Anzeige sperren</span><span><span class="taste">${esc(tasteName(t.Akte))}</span> Akte öffnen</span></div>` : ''}
        </div>
      </div>
      <div class="karte"><h2>${ico('dienst')}Verlauf
        <span class="rechts-aktion zeile" style="gap:8px;flex-wrap:nowrap;color:var(--text2)">Nur Treffer <span class="schalter"><input type="checkbox" id="sc-nur"><span></span></span></span></h2>
        <div id="sc-verlauf"></div></div>
    </div>`;
  const an = $('#sc-an');
  if (an) {
    an.addEventListener('change', async () => {
      const r = await post('scanner', { an: an.checked });
      z.scanner.an = !!r.an;
      an.checked = z.scanner.an;
      melde(z.scanner.an ? 'Scanner läuft im Einsatzfahrzeug automatisch.' : 'Scanner ausgeschaltet.', 'gut');
    });
  }
  const pruefen = async () => {
    const kz = $('#sc-kz').value.trim().toUpperCase();
    if (kz.length < 2) return;
    z.scanKz = kz;
    const e = await anfrage('scan', { kennzeichen: kz });
    if (e.fehler || !$('#sc-ergebnis')) return;
    $('#sc-ergebnis').innerHTML = scanKarte(e);
    scanKlicks($('#sc-ergebnis'));
    if (e.stufe === 'rot') ton('alarm');
  };
  $('#sc-pruefen').addEventListener('click', pruefen);
  $('#sc-kz').addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.stopPropagation(); pruefen(); } });
  $('#sc-nur').addEventListener('change', verlaufZeichnen);
  verlaufZeichnen();
  if (z.scanKz) pruefen();
};

// ---------- Kennzeichen-Scanner (Anzeige im Fahrzeug)
function scannerSichtbar(m) {
  z.scanner.sichtbar = !!m.sichtbar;
  if (m.position) z.scanner.position = m.position;
  if (m.tasten) z.scanner.tasten = m.tasten;
  z.scanner.gesperrt = !!m.gesperrt;
  const s = $('#scanner');
  if (!m.sichtbar) {
    s.classList.add('versteckt');
    z.scanner.seiten = {};
    return;
  }
  s.className = 'scanner ' + (POSITIONEN.has(z.scanner.position) ? z.scanner.position : 'mitte-rechts');
  hudZeichnen();
}

function hudZeile(seite) {
  const x = z.scanner.seiten[seite];
  const richtung = `<div class="sc-richtung">${ico(seite === 'vorne' ? 'pfeil_hoch' : 'pfeil_runter')}${seite === 'vorne' ? 'VORNE' : 'HINTEN'}</div>`;
  if (!x) return `<div class="sc-zeile leer">${richtung}<span class="schild">––––</span><div class="sc-info"><div class="halter">Kein Fahrzeug erfasst</div></div></div>`;
  const e = x.ergebnis;
  const halter = !e ? 'Abfrage läuft …' : e.registriert ? `Halter: ${e.halterName || 'unbekannt'}` : 'Kein Eintrag im Register';
  return `<div class="sc-zeile ${e ? esc(e.stufe) : ''}">${richtung}${schild(x.kennzeichen)}
    <div class="sc-info"><div class="modell">${esc(x.modell || (e && e.modellName) || 'Fahrzeug')}</div><div class="halter">${esc(halter)}</div>${e ? ampel(e.stufe) : ''}</div>
    <div class="sc-treffer">${((e && e.treffer) || []).map((t) => `<span class="marke ${t.stufe === 'rot' ? 'rot' : 'gelb'}">${esc((TREFFER[t.art] || [t.art])[0])}</span>`).join('')}</div></div>`;
}

function hudZeichnen() {
  const s = $('#scanner');
  if (!z.scanner.sichtbar) return;
  const t = z.scanner.tasten || {};
  const alarm = ['vorne', 'hinten'].some((x) => z.scanner.seiten[x] && z.scanner.seiten[x].ergebnis && z.scanner.seiten[x].ergebnis.stufe === 'rot');
  s.classList.toggle('alarm', alarm);
  s.classList.toggle('gesperrt', z.scanner.gesperrt);
  s.innerHTML = `<div class="sc-kopf"><span class="sc-led"></span><b>ANPR</b><span class="unter">Kennzeichen-Scanner</span>
      <span class="modus">${z.scanner.gesperrt ? ico('schloss') + 'GESPERRT' : ico('scanner') + 'AKTIV'}</span></div>
    ${hudZeile('vorne')}${hudZeile('hinten')}
    <div class="sc-fuss"><span><span class="taste">${esc(tasteName(t.Sperren || 'NUMPAD5'))}</span> sperren</span>
      <span><span class="taste">${esc(tasteName(t.Akte || 'NUMPAD6'))}</span> Akte</span><span><span class="taste">${esc(tasteName(t.AnAus || 'F5'))}</span> aus</span></div>`;
}

function scanGelesen(m) {
  z.scanner.seiten[m.seite] = { kennzeichen: m.kennzeichen, modell: m.modell, ergebnis: null };
  hudZeichnen();
}

function scanErgebnis(m) {
  if (!m.ergebnis) return;
  const x = z.scanner.seiten[m.seite];
  if (x && x.kennzeichen === m.kennzeichen) x.ergebnis = m.ergebnis;
  const jetzt = Date.now();
  const v = z.scanner.verlauf;
  if (!v.some((y) => y.kennzeichen === m.kennzeichen && jetzt - y.zeit < 60000)) {
    v.unshift({ zeit: jetzt, seite: m.seite, kennzeichen: m.kennzeichen, modell: m.modell || m.ergebnis.modellName, ergebnis: m.ergebnis });
    if (v.length > 80) v.length = 80;
    if (m.ergebnis.stufe === 'rot') ton('alarm');
    if (z.offen && z.app === 'scanner') verlaufZeichnen();
  }
  hudZeichnen();
}

// ---------- Dienstzeiten
SEITEN.dienst = async () => {
  const r = await anfrage('dienstzeiten');
  if (z.app !== 'dienst' || r.fehler) return;
  dienstSetzen(r.imDienst, r.laufend);
  statusleiste();
  kopfUnter(`${plural(r.anzahl, 'Dienst', 'Dienste')} insgesamt`);
  $('#inhalt').innerHTML = `
    <div class="karte" style="padding:24px">
      <div class="dienst-gross">
        <div class="uhr-ring ${r.imDienst ? '' : 'aus'}">${ico('dienst')}</div>
        <div style="flex:1"><div class="gedaempft" style="font-weight:600">${r.imDienst ? 'Im Dienst seit ' + esc(r.seit) + ' Uhr' : 'Außer Dienst'}</div>
          <div class="zeit" ${r.imDienst ? 'data-dienstzeit="lang"' : ''}>${r.imDienst ? uhrDauer(r.laufend) : '0:00:00'}</div></div>
        ${r.imDienst ? `<button class="knopf gross rand-gefahr" data-dienst-aus>${ico('strom')}Dienst beenden</button>`
          : `<button class="knopf gross" data-dienst-an>${ico('dienst')}Dienst beginnen</button>`}
      </div>
    </div>
    <div class="kennzahlen" style="margin:16px 0">${kennzahl(dauerKurz(r.woche), 'Diese Woche')}${kennzahl(dauerKurz(r.vorwoche), 'Letzte Woche')}
      ${kennzahl(dauerKurz(r.gesamt), 'Gesamt')}${kennzahl(r.anzahl, 'Dienste')}</div>
    <div class="karte"><h2>${ico('handbuch')}Meine letzten Dienste</h2>
      ${r.liste.length ? `<table><thead><tr><th>Tag</th><th>Beginn</th><th>Ende</th><th class="rechts">Dauer</th></tr></thead><tbody>
        ${r.liste.map((x) => `<tr><td>${esc(x.tag)}</td><td class="zahlen">${esc(x.von)} Uhr</td><td class="zahlen">${esc(x.bis)} Uhr</td><td class="rechts zahlen">${dauerKurz(x.sekunden)}</td></tr>`).join('')}</tbody></table>`
        : leer('Noch keine abgeschlossenen Dienste.', 'dienst')}</div>`;
};

// ---------- Personal
SEITEN.personal = async () => {
  const r = await anfrage('personal');
  if (z.app !== 'personal' || !r.liste) return;
  const liste = r.liste;
  const imDienst = liste.filter((p) => p.imDienst).length;
  kopfUnter(`${r.behoerde || ''} · ${plural(liste.length, 'Beamter', 'Beamte')} · ${imDienst} im Dienst`);
  kopfAktionen(r.verwalten ? `<button class="knopf klein" id="pe-einstellen">${ico('person_plus')}Einstellen</button>` : '');
  $('#inhalt').innerHTML = `
    <div class="spalten" style="grid-template-columns: 410px 1fr">
      <div class="karte"><div class="suche">${ico('suche')}<input id="pe-filter" placeholder="Name, Rang oder Rufname …" autocomplete="off"></div>
        <div class="zeile zwischen blass klein-text" style="margin:12px 4px 6px;font-weight:600"><span>BEAMTER</span><span>DIESE WOCHE</span></div>
        <div class="liste" id="pe-liste" style="max-height:610px"></div></div>
      <div id="pe-akte" class="stapel"></div>
    </div>`;
  const zeichnen = () => {
    const t = $('#pe-filter').value.trim().toLowerCase();
    $('#pe-liste').innerHTML = liste.filter((p) => !t || `${p.name} ${p.rang} ${p.rufname || ''}`.toLowerCase().includes(t)).map((p) => `
      <div class="eintrag ${z.personal === p.identifier ? 'gewaehlt' : ''}" data-id="${esc(p.identifier)}">
        ${avatar(p.name, 'klein', p.imDienst ? 'an' : p.online ? 'online' : '')}
        <div class="haupt"><div class="titel">${esc(p.name)}${p.identifier === r.ich ? ' <span class="blass">(du)</span>' : ''}</div>
          <div class="unter">${esc(p.rang)}${p.rufname ? ' · ' + esc(p.rufname) : ''}</div></div>
        <div class="rechts-text">${dauerKurz(p.woche)}<div class="klein-text" style="color:${p.imDienst ? 'var(--gruen2)' : 'var(--text3)'}">
          ${p.imDienst ? 'im Dienst' : p.online ? 'in der Stadt' : (p.zuletzt ? 'zuletzt ' + esc(p.zuletzt) : 'noch nie im Dienst')}</div></div>
      </div>`).join('') || leer('Keine Treffer.');
    $$('#pe-liste [data-id]').forEach((el) => el.addEventListener('click', () => personalAkte(el.dataset.id)));
  };
  $('#pe-filter').addEventListener('input', zeichnen);
  zeichnen();
  const ein = $('#pe-einstellen');
  if (ein) ein.addEventListener('click', einstellenDialog);
  if (z.personal && liste.some((p) => p.identifier === z.personal)) personalAkte(z.personal);
  else $('#pe-akte').innerHTML = `<div class="karte">${leer('Beamten auswählen, um die Personalakte zu sehen.', 'personal')}</div>`;
};

async function personalAkte(id) {
  z.personal = id;
  $$('#pe-liste [data-id]').forEach((el) => el.classList.toggle('gewaehlt', el.dataset.id === id));
  const p = await anfrage('personal_akte', { identifier: id });
  if (p.fehler || !$('#pe-akte')) return;
  $('#pe-akte').innerHTML = `
    <div class="karte">
      <div class="zeile" style="gap:16px;flex-wrap:nowrap">${avatar(p.name, 'gross', p.imDienst ? 'an' : p.online ? 'online' : '')}
        <div style="flex:1;min-width:0"><div class="zeile"><span style="font-size:21px;font-weight:700">${esc(p.name)}</span><span class="marke grau">${ico('stern')}${esc(p.rang)}</span>
          ${p.imDienst ? '<span class="marke gruen">Im Dienst</span>' : p.online ? '<span class="marke grau">In der Stadt</span>' : ''}</div>
          <div class="gedaempft" style="margin-top:3px">${p.rufname ? 'Rufname ' + esc(p.rufname) : 'Kein Rufname'}</div></div></div>
      <div class="kennzahlen drei" style="margin-top:16px">${kennzahl(dauerKurz(p.woche), 'Diese Woche')}${kennzahl(dauerKurz(p.gesamt), 'Gesamt')}${kennzahl(p.anzahl, 'Dienste')}</div>
      ${p.darfAendern || p.darfEintragen ? `<div class="zeile" style="margin-top:16px">
        ${p.darfAendern ? `<button class="knopf klein" data-pa="befoerdern">${ico('pfeil_hoch')}Befördern</button>
          <button class="knopf klein zweit" data-pa="zurueckstufen">${ico('pfeil_runter')}Zurückstufen</button>` : ''}
        ${p.darfEintragen ? `<button class="knopf klein zweit" id="pa-eintrag">${ico('stift')}Eintrag</button>` : ''}
        ${p.darfAendern ? `<button class="knopf klein rand-gefahr" data-pa="entlassen" style="margin-left:auto">${ico('person_minus')}Entlassen</button>` : ''}</div>` : ''}
    </div>
    <div class="spalten">
      <div class="karte"><h2>${ico('dienst')}Letzte Dienste</h2>${p.dienste.length ? `<table><thead><tr><th>Tag</th><th>Zeit</th><th class="rechts">Dauer</th></tr></thead><tbody>
        ${p.dienste.map((x) => `<tr><td>${esc(x.tag)}</td><td class="gedaempft zahlen">${esc(x.von)}–${esc(x.bis)}</td><td class="rechts zahlen">${dauerKurz(x.sekunden)}</td></tr>`).join('')}</tbody></table>`
        : leer('Noch keine Dienste.', 'dienst')}</div>
      <div class="karte"><h2>${ico('personal')}Personalakte</h2><div class="liste" style="max-height:none">${p.verlauf.map((v) => `<div class="eintrag still">
        <span class="verlauf-punkt ${esc(v.art)}">${ico(VERLAUF_ICON[v.art] || 'stift')}</span>
        <div class="haupt"><div class="titel" style="white-space:normal">${esc(v.text)}</div><div class="unter">${esc(v.von)} · ${esc(v.datum)}</div></div></div>`).join('') || leer('Keine Einträge.')}</div></div>
    </div>`;
  $$('#pe-akte [data-pa]').forEach((b) => b.addEventListener('click', () => personalAktion(p, b.dataset.pa)));
  const ein = $('#pa-eintrag');
  if (ein) ein.addEventListener('click', () => personalEintrag(p));
}

function personalAktion(p, aktion) {
  const text = {
    befoerdern: ['Befördern', `${p.name} steigt einen Dienstgrad auf.`, '', 'pfeil_hoch'],
    zurueckstufen: ['Zurückstufen', `${p.name} steigt einen Dienstgrad ab.`, '', 'pfeil_runter'],
    entlassen: ['Entlassen', `${p.name} verliert den Job und wird aus dem Dienst entlassen.`, 'gefahr', 'person_minus'],
  }[aktion];
  dialog(`<h1>${ico(text[3])}${text[0]}?</h1><p>${esc(text[1])}</p>
    <label class="feldname">Grund (wird in der Personalakte vermerkt)</label><input id="pa-grund" maxlength="150" placeholder="optional">
    <div class="zeile ende" style="margin-top:16px"><button class="knopf zweit" data-zu>Abbrechen</button>
      <button class="knopf ${text[2]}" id="pa-ja">${ico(text[3])}${text[0]}</button></div>`);
  $('#pa-ja').addEventListener('click', async () => {
    const r = await anfrage('personal_aendern', { identifier: p.identifier, aktion, grund: $('#pa-grund').value });
    dialogZu();
    if (r.ok) { melde(r.text || 'Gespeichert.', 'gut'); if (aktion === 'entlassen') z.personal = null; SEITEN.personal(); }
  });
}

function personalEintrag(p) {
  let art = 'lob';
  dialog(`<h1>${ico('stift')}Eintrag in die Personalakte</h1><p>${esc(p.name)}</p>
    <div class="segment" id="pe-art"><button data-art="lob" class="an">Lob</button><button data-art="ermahnung">Ermahnung</button><button data-art="notiz">Notiz</button></div>
    <label class="feldname">Text</label><textarea id="pe-text" maxlength="250" style="min-height:80px"></textarea>
    <div class="zeile ende" style="margin-top:16px"><button class="knopf zweit" data-zu>Abbrechen</button><button class="knopf" id="pe-ok">${ico('haken')}Eintragen</button></div>`);
  $$('#pe-art [data-art]').forEach((b) => b.addEventListener('click', () => {
    art = b.dataset.art;
    $$('#pe-art [data-art]').forEach((x) => x.classList.toggle('an', x === b));
  }));
  $('#pe-ok').addEventListener('click', async () => {
    const r = await anfrage('personal_eintrag', { identifier: p.identifier, art, text: $('#pe-text').value });
    if (r.ok) { dialogZu(); melde('Eintrag gespeichert.', 'gut'); personalAkte(p.identifier); }
  });
}

async function einstellenDialog() {
  const r = await anfrage('spieler_online');
  if (r.fehler) return;
  const liste = r.liste || [];
  dialog(`<h1>${ico('person_plus')}Beamten einstellen</h1><p>Spieler in der Stadt, die nächsten zuerst. Sie beginnen im niedrigsten Dienstgrad.</p>
    <div class="suche" style="margin-top:12px">${ico('suche')}<input id="ein-filter" placeholder="Name suchen …" autocomplete="off"></div>
    <div class="liste" id="ein-liste" style="margin-top:10px;max-height:320px"></div>
    <div class="zeile ende" style="margin-top:16px"><button class="knopf zweit" data-zu>Schließen</button></div>`);
  const zeichnen = () => {
    const t = $('#ein-filter').value.trim().toLowerCase();
    $('#ein-liste').innerHTML = liste.filter((s) => !t || s.name.toLowerCase().includes(t)).map((s) => `<div class="eintrag still">${avatar(s.name, 'klein')}
      <div class="haupt"><div class="titel">${esc(s.name)}</div><div class="unter">${esc(s.job || '')} · ID ${esc(s.id)}${s.abstand != null ? ' · ' + esc(s.abstand) + ' m entfernt' : ''}</div></div>
      <button class="knopf klein" data-ein="${esc(s.id)}">${ico('person_plus')}Einstellen</button></div>`).join('') || leer('Niemand gefunden.');
    $$('#ein-liste [data-ein]').forEach((b) => b.addEventListener('click', async () => {
      const r2 = await anfrage('personal_einstellen', { ziel: Number(b.dataset.ein) });
      if (r2.ok) { dialogZu(); melde(r2.text, 'gut'); SEITEN.personal(); }
    }));
  };
  $('#ein-filter').addEventListener('input', zeichnen);
  zeichnen();
}

// ---------- Schwarzes Brett
SEITEN.brett = async () => {
  const r = await anfrage('ansagen');
  if (z.app !== 'brett') return;
  const liste = r.liste || [];
  const maxId = liste.reduce((m, a) => Math.max(m, Number(a.id) || 0), 0);
  if (maxId > (Number(einst.gelesen) || 0)) { einst.gelesen = maxId; einstSpeichern(); zahlen(); }
  const darf = z.daten.rechte.ansage;
  kopfUnter(plural(liste.length, 'Ansage', 'Ansagen'));
  kopfAktionen(darf ? `<button class="knopf klein" id="br-neu">${ico('plus')}Neue Ansage</button>` : '');
  $('#inhalt').innerHTML = `<div style="max-width:880px">${liste.map((a) => `
    <div class="ansage ${wahr(a.wichtig) ? 'wichtig' : ''}">
      <div class="titel">${wahr(a.wichtig) ? `<span class="marke rot">${ico('pin')}Wichtig</span>` : ''}${esc(a.titel)}</div>
      <div class="text">${esc(a.text)}</div>
      <div class="fuss">${avatar(a.autor, 'klein')}<span>${esc(a.autor)} · ${esc(a.datum)}</span>
        ${darf ? `<button class="knopf klein zweit" data-loeschen="${a.id}" style="margin-left:auto">${ico('muell')}Löschen</button>` : ''}</div>
    </div>`).join('') || `<div class="karte">${leer('Noch keine Ansagen.', 'brett')}</div>`}</div>`;
  const neu = $('#br-neu');
  if (neu) neu.addEventListener('click', ansageDialog);
  $$('[data-loeschen]').forEach((b) => b.addEventListener('click', async () => {
    const r2 = await anfrage('ansage_loeschen', { id: Number(b.dataset.loeschen) });
    if (r2.ok) { melde('Ansage gelöscht.', 'gut'); SEITEN.brett(); }
  }));
};

function ansageDialog() {
  dialog(`<h1>${ico('brett')}Neue Ansage</h1><p>Alle Beamten sehen die Ansage auf der Startseite und bekommen eine Benachrichtigung.</p>
    <label class="feldname">Titel</label><input id="an-titel" maxlength="100" placeholder="z. B. Dienstbesprechung Freitag 20 Uhr">
    <label class="feldname">Text</label><textarea id="an-text" maxlength="3000" style="min-height:140px"></textarea>
    <div class="einstellung" style="padding:12px 0 0"><div class="haupt"><div class="titel">Als wichtig anheften</div><div class="unter">Steht immer ganz oben und ist rot markiert</div></div>
      <span class="schalter"><input type="checkbox" id="an-wichtig"><span></span></span></div>
    <div class="zeile ende" style="margin-top:16px"><button class="knopf zweit" data-zu>Abbrechen</button><button class="knopf" id="an-ok">${ico('brett')}Veröffentlichen</button></div>`);
  $('#an-ok').addEventListener('click', async () => {
    const r = await anfrage('ansage_neu', { titel: $('#an-titel').value, text: $('#an-text').value, wichtig: $('#an-wichtig').checked });
    if (r.ok) { dialogZu(); melde('Ansage veröffentlicht.', 'gut'); SEITEN.brett(); }
  });
}

// ---------- Handbuch
SEITEN.handbuch = () => {
  const d = z.daten;
  const t = d.tasten || {};
  const sc = t.scanner || {};
  const zeile = (titel, unter, rechts) => `<div class="einstellung"><div class="haupt"><div class="titel">${titel}</div>${unter ? `<div class="unter">${unter}</div>` : ''}</div><div>${rechts}</div></div>`;
  $('#inhalt').innerHTML = `
    <div class="spalten breit-links">
      <div class="karte"><h2>${ico('leitstelle')}Funkcodes</h2><table><tbody>${(d.funkcodes || []).map((f) => `<tr><td style="width:96px"><span class="funkcode">${esc(f.code)}</span></td>
        <td>${esc(f.text)}</td></tr>`).join('')}</tbody></table></div>
      <div class="stapel">
        <div class="karte"><h2>${ico('personen')}Buchstabieralphabet</h2><div class="alphabet">${(d.alphabet || []).map((w) => `<div><b>${esc(w[0])}</b>${esc(w)}</div>`).join('')}</div></div>
        <div class="karte"><h2>${ico('einstellungen')}Tasten und Befehle</h2>
          ${zeile('Tablet öffnen', `oder <b>/${esc(t.befehl || 'tablet')}</b>`, `<span class="taste">${esc(tasteName(t.tablet || 'F7'))}</span>`)}
          ${zeile('Tablet schließen', '', '<span class="taste">Esc</span>')}
          ${zeile('Notruf für alle Spieler', `<b>/${esc(t.notruf || 'notruf')} Text</b> meldet einen Einsatz mit Standort`, '')}
          ${sc.AnAus ? zeile('Kennzeichen-Scanner an/aus', 'läuft im Einsatzfahrzeug', `<span class="taste">${esc(tasteName(sc.AnAus))}</span>`)
            + zeile('Scanner-Anzeige sperren', 'friert die letzte Messung ein', `<span class="taste">${esc(tasteName(sc.Sperren))}</span>`)
            + zeile('Fahrzeugakte aus dem Scanner', 'öffnet das Tablet beim erfassten Kennzeichen', `<span class="taste">${esc(tasteName(sc.Akte))}</span>`) : ''}
          <div class="blass klein-text" style="margin-top:8px">Tasten lassen sich in GTA unter Einstellungen → Tastenbelegung → FiveM ändern.</div>
        </div>
      </div>
    </div>`;
};

// ---------- Einstellungen
SEITEN.einstellungen = () => {
  const d = z.daten;
  const schalter = (schluessel) => `<span class="schalter"><input type="checkbox" data-einst="${schluessel}" ${einst[schluessel] ? 'checked' : ''}><span></span></span>`;
  $('#inhalt').innerHTML = `
    <div class="stapel" style="max-width:860px">
      <div class="karte"><h2>${ico('lage')}Hintergrund</h2><div class="hg-wahl">${HINTERGRUENDE.map(([id, name]) => `<button data-hg-wahl="${id}" class="${einst.hg === id ? 'an' : ''}">
        <div class="hintergrund hg-${id}"></div><span>${esc(name)}</span></button>`).join('')}</div></div>
      <div class="karte"><h2>${ico('ton')}Töne</h2>
        <div class="einstellung"><div class="haupt"><div class="titel">Benachrichtigungen</div><div class="unter">Ton bei neuen Einsätzen, Ansagen und Meldungen</div></div>${schalter('toene')}</div>
        <div class="einstellung"><div class="haupt"><div class="titel">Scanner-Alarm</div><div class="unter">Warnton, wenn der Kennzeichen-Scanner einen Treffer meldet</div></div>${schalter('scannerTon')}</div></div>
      <div class="karte"><h2>${ico('stift')}Anzeige</h2>
        <div class="einstellung"><div class="haupt"><div class="titel">Textgröße</div><div class="unter">Inhalte der Apps größer darstellen</div></div>
          <div class="segment"><button data-gross="0" class="${einst.gross ? '' : 'an'}">Normal</button><button data-gross="1" class="${einst.gross ? 'an' : ''}">Groß</button></div></div></div>
      <div class="karte"><h2>${ico('schloss')}Sicherheit</h2>
        <div class="einstellung"><div class="haupt"><div class="titel">Tablet sperren</div><div class="unter">Zeigt den Sperrbildschirm, bis du dich wieder anmeldest</div></div>
          <button class="knopf zweit" id="ei-sperren">${ico('schloss')}Jetzt sperren</button></div></div>
      <div class="karte"><div class="zeile" style="gap:16px">${abzeichen(d.behoerde.Kurz).replace('class="abzeichen"', 'class="abzeichen" style="width:44px;height:51px"')}
        <div><div style="font-weight:700">${esc(d.behoerde.Name || '')}</div><div class="gedaempft klein-text">Mobiles Datenterminal · Version 2.0</div></div></div></div>
    </div>`;
  $$('[data-hg-wahl]').forEach((b) => b.addEventListener('click', () => {
    einst.hg = b.dataset.hgWahl;
    einstSpeichern();
    einstAnwenden();
    $$('[data-hg-wahl]').forEach((x) => x.classList.toggle('an', x === b));
  }));
  $$('[data-einst]').forEach((c) => c.addEventListener('change', () => {
    einst[c.dataset.einst] = c.checked;
    einstSpeichern();
    if (c.checked) ton(c.dataset.einst === 'scannerTon' ? 'alarm' : 'banner');
  }));
  $$('[data-gross]').forEach((b) => b.addEventListener('click', () => {
    einst.gross = b.dataset.gross === '1';
    einstSpeichern();
    einstAnwenden();
    $$('[data-gross]').forEach((x) => x.classList.toggle('an', x === b));
  }));
  $('#ei-sperren').addEventListener('click', sperren);
};
