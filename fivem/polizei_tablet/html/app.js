'use strict';
// Polizei-Tablet: Oberflaeche. Spricht ueber NUI-Callbacks mit dem Client-Skript (client/main.lua).

const RES = typeof GetParentResourceName === 'function' ? GetParentResourceName() : 'polizei_tablet';
const $ = (sel, el = document) => el.querySelector(sel);
const $$ = (sel, el = document) => Array.from(el.querySelectorAll(sel));
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const geld = (n) => (Number(n) || 0).toLocaleString('de-DE') + ' $';
const GESCHLECHT = { m: 'männlich', f: 'weiblich', w: 'weiblich' };
const PRIO = { 1: ['rot', 'Dringend'], 2: ['gelb', 'Normal'], 3: ['blau', 'Niedrig'] };

const z = {
  daten: null, seite: 'uebersicht', delikte: {},
  person: null, fahrzeug: null, bericht: null,
  strafe: { person: null, auswahl: new Set() },
  neuerBericht: null,
};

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
  if (e.fehler) melde(e.fehler, 'fehler');
  return e;
}

function melde(text, art = '') {
  const m = document.createElement('div');
  m.className = 'meldung ' + art;
  m.textContent = text;
  $('#meldungen').appendChild(m);
  setTimeout(() => m.remove(), 3800);
}

// ------------------------------------------------------------------ Oeffnen, Schliessen, Kopfzeile
window.addEventListener('message', (ev) => {
  const m = ev.data || {};
  if (m.aktion === 'oeffnen') oeffnen(m.daten);
  else if (m.aktion === 'schliessen') $('#tablet').classList.add('versteckt');
  else if (m.aktion === 'aktualisieren') aktualisieren(m.bereich);
});

document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (!$('#dialog').classList.contains('versteckt')) dialogZu();
  else post('schliessen');
});
$('#schliessen').addEventListener('click', () => post('schliessen'));

function oeffnen(d) {
  z.daten = d;
  z.delikte = {};
  d.bussgelder.forEach((k) => k.delikte.forEach((x) => { z.delikte[x.id] = { ...x, kategorie: k.kategorie }; }));
  $('#abzeichen-kurz').textContent = d.behoerde.Kurz || 'PD';
  $('#behoerde-name').textContent = d.behoerde.Name || 'Police Department';
  $('#behoerde-zusatz').textContent = d.behoerde.Leitspruch || 'Mobiles Datenterminal';
  const wahl = $('#status-wahl');
  wahl.innerHTML = d.status.map((s) => `<option value="${esc(s.code)}">${esc(s.code)} · ${esc(s.text)}</option>`).join('');
  kopf();
  zaehler(d.zahlen.einsaetze);
  $('#tablet').classList.remove('versteckt');
  zeige(z.seite);
}

function kopf() {
  const b = z.daten.beamter;
  $('#beamter-name').textContent = (b.rufname ? b.rufname + ' · ' : '') + b.name;
  $('#beamter-rang').textContent = `${b.rang || ''} · ${b.job || ''}`;
  $('#status-wahl').value = b.status;
  const s = z.daten.status.find((x) => x.code === b.status);
  $('#status-punkt').style.background = s ? s.farbe : '#22c55e';
  $('#status-punkt').style.color = s ? s.farbe : '#22c55e';
}

$('#status-wahl').addEventListener('change', async (e) => {
  const r = await anfrage('status', { status: e.target.value });
  if (r.ok) { z.daten.beamter.status = e.target.value; kopf(); melde('Status geändert.', 'gut'); }
});

$('#notfall').addEventListener('click', () => {
  dialog(`<h1>Notfallknopf</h1><p>Alle Einheiten erhalten einen Einsatz mit Priorität 1 und deinen Standort.</p>
    <div class="zeile ende"><button class="knopf zweit" data-zu>Abbrechen</button><button class="knopf gefahr" id="notfall-ja">10-99 senden</button></div>`);
  $('#notfall-ja').addEventListener('click', async () => {
    const r = await anfrage('notfall', {});
    dialogZu();
    if (r.ok) melde('Notfall gesendet.', 'gut');
  });
});

function uhr() {
  const d = new Date();
  $('#uhr').textContent = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
}
uhr();
setInterval(uhr, 10000);

function zaehler(n) { $('#zaehler-einsaetze').textContent = n > 0 ? String(n) : ''; }

$('#navigation').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-seite]');
  if (b) zeige(b.dataset.seite);
});

function zeige(seite) {
  z.seite = seite;
  $$('#navigation button').forEach((b) => b.classList.toggle('aktiv', b.dataset.seite === seite));
  const f = SEITEN[seite];
  if (f) f();
}

async function aktualisieren(bereich) {
  if (bereich === 'einsaetze') {
    const r = await anfrage('einsaetze');
    zaehler((r.liste || []).length);
  }
  if (z.seite === 'leitstelle' && (bereich === 'einsaetze' || bereich === 'einheiten')) SEITEN.leitstelle();
  if (z.seite === bereich && bereich !== 'leitstelle' && SEITEN[bereich]) SEITEN[bereich]();
}

// ------------------------------------------------------------------ Dialog und Bausteine
function dialog(html) {
  const d = $('#dialog');
  d.innerHTML = `<div class="dialog">${html}</div>`;
  d.classList.remove('versteckt');
  $$('[data-zu]', d).forEach((b) => b.addEventListener('click', dialogZu));
  const erstes = $('input, textarea', d);
  if (erstes) erstes.focus();
}
function dialogZu() { $('#dialog').classList.add('versteckt'); $('#dialog').innerHTML = ''; }

function leer(text) { return `<div class="leer">${esc(text)}</div>`; }

function verzoegert(fn, ms = 350) {
  let t;
  return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
}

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
        <span class="gedaempft klein-text">· ${esc(p.dateofbirth || '')}</span></div>`).join('') : '<div class="gedaempft">Keine Treffer</div>';
    box.classList.remove('versteckt');
    $$('[data-i]', box).forEach((el) => el.addEventListener('click', () => {
      const p = liste[Number(el.dataset.i)];
      box.classList.add('versteckt');
      feld.value = '';
      beiWahl({ identifier: p.identifier, name: `${p.firstname} ${p.lastname}` });
    }));
  }));
}

// Deliktauswahl (Haftbefehl): Liste mit Kaestchen
function deliktAuswahlHtml() {
  return `<div class="liste" style="max-height:220px">${z.daten.bussgelder.map((k) => `
    <div class="gedaempft klein-text" style="margin-top:6px">${esc(k.kategorie)}</div>
    ${k.delikte.map((d) => `<label class="delikt"><input type="checkbox" value="${esc(d.id)}"><span class="name">${esc(d.name)}</span></label>`).join('')}`).join('')}</div>`;
}

function deliktNamen(json) {
  try { const a = JSON.parse(json || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; }
}

// ------------------------------------------------------------------ Seiten
const SEITEN = {};

SEITEN.uebersicht = async () => {
  const d = await anfrage('start');
  if (!d.beamter) return;
  z.daten = { ...z.daten, ...d };
  zaehler(d.zahlen.einsaetze);
  const k = d.zahlen;
  $('#inhalt').innerHTML = `
    <h1>Übersicht</h1>
    <div class="kacheln">
      <div class="kachel rot"><div class="wert">${k.haftbefehle}</div><div class="bez">Aktive Haftbefehle</div></div>
      <div class="kachel gelb"><div class="wert">${k.fahndungen}</div><div class="bez">Fahndungen</div></div>
      <div class="kachel blau"><div class="wert">${k.einsaetze}</div><div class="bez">Offene Einsätze</div></div>
      <div class="kachel gruen"><div class="wert">${k.einheiten}</div><div class="bez">Einheiten im Dienst</div></div>
    </div>
    <div class="spalten">
      <div class="karte"><h2>Letzte Berichte</h2><div class="liste" id="ue-berichte">${
        (d.letzteBerichte || []).map((b) => `<div class="eintrag" data-bericht="${b.id}"><div class="haupt">
          <div class="titel">#${b.id} ${esc(b.titel)}</div><div class="unter">${esc(b.art)} · ${esc(b.beamter)} · ${esc(b.datum)}</div></div></div>`).join('') || leer('Noch keine Berichte.')}</div></div>
      <div class="karte"><h2>Aktive Haftbefehle</h2><div class="liste">${
        (d.letzteHaftbefehle || []).map((h) => `<div class="eintrag" data-person="${esc(h.identifier || '')}"><div class="haupt">
          <div class="titel">${esc(h.name)}</div><div class="unter">${esc(h.grund)} · ${esc(h.datum)}</div></div><span class="marke rot">Haftbefehl</span></div>`).join('') || leer('Keine aktiven Haftbefehle.')}</div></div>
    </div>`;
  $$('[data-bericht]').forEach((el) => el.addEventListener('click', () => { z.bericht = Number(el.dataset.bericht); z.neuerBericht = null; zeige('berichte'); }));
  $$('#inhalt [data-person]').forEach((el) => el.addEventListener('click', () => { if (el.dataset.person) { z.person = el.dataset.person; zeige('personen'); } }));
};

// ---------- Personen
SEITEN.personen = () => {
  $('#inhalt').innerHTML = `
    <h1>Personen</h1>
    <div class="spalten drei">
      <div class="karte"><div class="suche"><input id="p-suche" placeholder="Name oder ID eingeben …" autocomplete="off"></div>
        <div class="liste" id="p-liste" style="margin-top:10px">${leer('Mindestens zwei Buchstaben eingeben.')}</div></div>
      <div id="p-akte">${z.person ? '' : `<div class="karte">${leer('Person suchen und auswählen.')}</div>`}</div>
    </div>`;
  const feld = $('#p-suche');
  feld.addEventListener('input', verzoegert(async () => {
    const t = feld.value.trim();
    if (t.length < 2) return;
    const r = await anfrage('personen_suche', { text: t });
    const liste = r.liste || [];
    $('#p-liste').innerHTML = liste.map((p) => `<div class="eintrag" data-id="${esc(p.identifier)}"><div class="haupt">
        <div class="titel">${esc(p.firstname)} ${esc(p.lastname)}</div>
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
  if (p.fehler) return;
  const a = p.akte || {};
  const name = `${p.firstname} ${p.lastname}`;
  const r = z.daten.rechte;
  $('#p-akte').innerHTML = `
    <div class="karte">
      <div class="akte-kopf">
        <div class="foto" ${a.foto ? `style="background-image:url('${esc(a.foto)}')"` : ''}>${a.foto ? '' : '☺'}</div>
        <div style="flex:1">
          <div class="zeile" style="margin-bottom:10px"><h1 style="margin:0">${esc(name)}</h1>
            ${Number(a.gefaehrlich) ? '<span class="marke rot">Gefährlich</span>' : ''}
            ${p.haftbefehle.length ? '<span class="marke rot">Haftbefehl</span>' : ''}
            ${p.fahndungen.length ? '<span class="marke gelb">Fahndung</span>' : ''}
            <span class="marke ${p.online ? 'gruen' : 'grau'}">${p.online ? 'In der Stadt' : 'Nicht in der Stadt'}</span></div>
          <div class="daten">
            <div><span>Geburtsdatum</span>${esc(p.dateofbirth || '–')}</div>
            <div><span>Geschlecht</span>${esc(GESCHLECHT[p.sex] || p.sex || '–')}</div>
            <div><span>Größe</span>${p.height ? esc(p.height) + ' cm' : '–'}</div>
            <div><span>Telefon</span>${esc(p.telefon || '–')}</div>
            <div><span>Fahrzeuge</span>${p.fahrzeuge.length}</div>
            <div><span>Einträge</span>${p.vorstrafen.length}</div>
          </div>
        </div>
      </div>
      <div class="zeile" style="margin-top:14px">
        <button class="knopf" id="a-strafe" ${r.strafe ? '' : 'disabled'}>Strafe verhängen</button>
        <button class="knopf zweit" id="a-haft" ${r.haftbefehl ? '' : 'disabled'}>Haftbefehl ausstellen</button>
        <button class="knopf zweit" id="a-fahndung" ${r.fahndung ? '' : 'disabled'}>Fahndung ausschreiben</button>
        <button class="knopf zweit" id="a-bericht">Bericht schreiben</button>
      </div>
    </div>
    <div class="spalten" style="margin-top:14px">
      <div class="karte"><h2>Akte</h2>
        <label class="feldname">Notizen</label><textarea id="a-notizen" maxlength="4000">${esc(a.notizen || '')}</textarea>
        <label class="feldname">Foto (Bildadresse, https://…)</label><input id="a-foto" value="${esc(a.foto || '')}" maxlength="255">
        <div class="zeile" style="margin-top:10px;justify-content:space-between">
          <label class="delikt" style="padding:0"><input type="checkbox" id="a-gefaehrlich" ${Number(a.gefaehrlich) ? 'checked' : ''}><span>Als gefährlich markieren</span></label>
          <button class="knopf" id="a-speichern">Speichern</button></div>
      </div>
      <div>
        <div class="karte"><h2>Lizenzen</h2><div class="chips">${p.lizenzen.map((l) => `<span class="chip">${esc(l.label || l.type)}</span>`).join('') || '<span class="gedaempft">Keine</span>'}</div></div>
        <div class="karte"><h2>Fahrzeuge</h2><div class="liste">${p.fahrzeuge.map((f) => `<div class="eintrag" data-kz="${esc(f.kennzeichen)}"><div class="haupt">
          <div class="titel">${esc(f.kennzeichen)}</div><div class="unter">${esc(f.modellName || '')}</div></div></div>`).join('') || leer('Keine Fahrzeuge.')}</div></div>
      </div>
    </div>
    ${p.haftbefehle.length || p.fahndungen.length ? `<div class="karte" style="margin-top:14px"><h2>Haftbefehle und Fahndungen</h2><div class="liste">
      ${p.haftbefehle.map((h) => `<div class="eintrag"><span class="marke rot">Haftbefehl</span><div class="haupt"><div class="titel">${esc(h.grund)}</div>
        <div class="unter">${esc(deliktNamen(h.delikte).join(', ') || '–')} · ${esc(h.beamter)} · ${esc(h.datum)}</div></div></div>`).join('')}
      ${p.fahndungen.map((f) => `<div class="eintrag"><span class="marke gelb">Fahndung</span><div class="haupt"><div class="titel">${esc(f.titel)}</div>
        <div class="unter">${esc(f.beschreibung || '')} · ${esc(f.datum)}</div></div></div>`).join('')}</div></div>` : ''}
    <div class="karte" style="margin-top:14px"><h2>Strafregister</h2>
      ${p.vorstrafen.length ? `<table><tr><th>Datum</th><th>Delikte</th><th class="rechts">Bußgeld</th><th class="rechts">Haft</th><th>Beamter</th></tr>
      ${p.vorstrafen.map((v) => `<tr><td class="gedaempft">${esc(v.datum)}</td><td>${esc(deliktNamen(v.delikte).join(', '))}${v.notiz ? `<div class="gedaempft klein-text">${esc(v.notiz)}</div>` : ''}</td>
        <td class="rechts">${geld(v.geld)}</td><td class="rechts">${v.haft ? esc(v.haft) + ' Mon.' : '–'}</td><td>${esc(v.beamter)}</td></tr>`).join('')}</table>` : leer('Keine Einträge.')}</div>
    <div class="karte" style="margin-top:14px"><h2>Berichte</h2><div class="liste">${p.berichte.map((b) => `<div class="eintrag" data-bericht="${b.id}"><div class="haupt">
      <div class="titel">#${b.id} ${esc(b.titel)}</div><div class="unter">${esc(b.art)} · ${esc(b.datum)}</div></div></div>`).join('') || leer('Keine Berichte.')}</div></div>`;

  $('#a-speichern').addEventListener('click', async () => {
    const r2 = await anfrage('person_speichern', { identifier: id, notizen: $('#a-notizen').value, foto: $('#a-foto').value.trim(), gefaehrlich: $('#a-gefaehrlich').checked });
    if (r2.ok) { melde('Akte gespeichert.', 'gut'); personZeigen(id); }
  });
  $('#a-strafe').addEventListener('click', () => { z.strafe.person = { identifier: id, name }; zeige('bussgelder'); });
  $('#a-haft').addEventListener('click', () => haftbefehlDialog({ identifier: id, name }));
  $('#a-fahndung').addEventListener('click', () => fahndungDialog({ art: 'person', person: { identifier: id, name }, titel: `Fahndung nach ${name}` }));
  $('#a-bericht').addEventListener('click', () => { z.neuerBericht = { beteiligte: [{ identifier: id, name }] }; z.bericht = null; zeige('berichte'); });
  $$('#p-akte [data-kz]').forEach((el) => el.addEventListener('click', () => { z.fahrzeug = el.dataset.kz; zeige('fahrzeuge'); }));
  $$('#p-akte [data-bericht]').forEach((el) => el.addEventListener('click', () => { z.bericht = Number(el.dataset.bericht); z.neuerBericht = null; zeige('berichte'); }));
}

// ---------- Fahrzeuge
SEITEN.fahrzeuge = () => {
  $('#inhalt').innerHTML = `
    <h1>Fahrzeuge</h1>
    <div class="spalten drei">
      <div class="karte"><div class="suche"><input id="f-suche" placeholder="Kennzeichen eingeben …" autocomplete="off" style="text-transform:uppercase"></div>
        <div class="liste" id="f-liste" style="margin-top:10px">${leer('Mindestens zwei Zeichen eingeben.')}</div></div>
      <div id="f-akte">${z.fahrzeug ? '' : `<div class="karte">${leer('Kennzeichen suchen und auswählen.')}</div>`}</div>
    </div>`;
  const feld = $('#f-suche');
  feld.addEventListener('input', verzoegert(async () => {
    const t = feld.value.trim();
    if (t.length < 2) return;
    const r = await anfrage('fahrzeug_suche', { text: t });
    const liste = r.liste || [];
    $('#f-liste').innerHTML = liste.map((f) => `<div class="eintrag" data-kz="${esc(f.kennzeichen)}"><div class="haupt">
        <div class="titel">${esc(f.kennzeichen)}</div><div class="unter">${esc(f.modellName || '')} · ${esc(f.halterName || 'unbekannt')}</div></div>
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
  if (f.fehler) return;
  $('#f-akte').innerHTML = `
    <div class="karte">
      <div class="zeile" style="justify-content:space-between">
        <div><div class="gedaempft klein-text">KENNZEICHEN</div><h1 style="margin:2px 0 0;font-size:28px;letter-spacing:2px">${esc(f.kennzeichen)}</h1></div>
        <div class="zeile">${f.gestohlen ? '<span class="marke rot">Gestohlen</span>' : ''}${f.fahndungen.length ? '<span class="marke gelb">Fahndung</span>' : ''}</div>
      </div>
      <div class="daten" style="margin-top:14px">
        <div><span>Modell</span>${esc(f.modellName || '–')}</div>
        <div><span>Halter</span><a href="#" id="f-halter" style="color:var(--akzent2)">${esc(f.halterName || 'unbekannt')}</a></div>
        <div><span>Fahndungen</span>${f.fahndungen.length}</div>
      </div>
    </div>
    <div class="karte"><h2>Akte</h2>
      <label class="feldname">Notizen</label><textarea id="f-notizen" maxlength="2000">${esc(f.notizen || '')}</textarea>
      <div class="zeile" style="margin-top:10px;justify-content:space-between">
        <label class="delikt" style="padding:0"><input type="checkbox" id="f-gestohlen" ${f.gestohlen ? 'checked' : ''}><span>Als gestohlen gemeldet</span></label>
        <div class="zeile"><button class="knopf zweit" id="f-fahndung" ${z.daten.rechte.fahndung ? '' : 'disabled'}>Fahndung ausschreiben</button>
        <button class="knopf" id="f-speichern">Speichern</button></div></div>
    </div>
    ${f.fahndungen.length ? `<div class="karte"><h2>Fahndungen</h2><div class="liste">${f.fahndungen.map((x) => `<div class="eintrag"><span class="marke gelb">Fahndung</span>
      <div class="haupt"><div class="titel">${esc(x.titel)}</div><div class="unter">${esc(x.beschreibung || '')} · ${esc(x.datum)}</div></div></div>`).join('')}</div></div>` : ''}`;
  $('#f-speichern').addEventListener('click', async () => {
    const r = await anfrage('fahrzeug_speichern', { kennzeichen: kz, notizen: $('#f-notizen').value, gestohlen: $('#f-gestohlen').checked });
    if (r.ok) { melde('Fahrzeugakte gespeichert.', 'gut'); fahrzeugZeigen(kz); }
  });
  $('#f-halter').addEventListener('click', (e) => { e.preventDefault(); if (f.halter) { z.person = f.halter; zeige('personen'); } });
  $('#f-fahndung').addEventListener('click', () => fahndungDialog({ art: 'fahrzeug', kennzeichen: kz, titel: `Fahndung nach ${kz}` }));
}

// ---------- Haftbefehle
SEITEN.haftbefehle = async () => {
  const r = await anfrage('haftbefehle');
  const liste = r.liste || [];
  const recht = z.daten.rechte;
  $('#inhalt').innerHTML = `
    <h1>Haftbefehle <button class="knopf klein" id="h-neu" ${recht.haftbefehl ? '' : 'disabled'}>+ Neuer Haftbefehl</button></h1>
    <div class="karte">${liste.length ? `<table><tr><th>Person</th><th>Grund</th><th>Delikte</th><th>Ausgestellt von</th><th>Datum</th><th></th></tr>
      ${liste.map((h) => `<tr><td><a href="#" data-person="${esc(h.identifier)}" style="color:var(--akzent2)">${esc(h.name)}</a></td><td>${esc(h.grund)}</td>
        <td class="klein-text">${esc(deliktNamen(h.delikte).join(', ') || '–')}</td><td>${esc(h.beamter)}</td><td class="gedaempft">${esc(h.datum)}</td>
        <td class="rechts"><button class="knopf gut klein" data-schliessen="${h.id}" ${recht.haftbefehlSchliessen ? '' : 'disabled'}>Vollstreckt</button></td></tr>`).join('')}</table>`
      : leer('Keine aktiven Haftbefehle.')}</div>`;
  $('#h-neu').addEventListener('click', () => haftbefehlDialog(null));
  $$('[data-person]').forEach((el) => el.addEventListener('click', (e) => { e.preventDefault(); z.person = el.dataset.person; zeige('personen'); }));
  $$('[data-schliessen]').forEach((el) => el.addEventListener('click', async () => {
    const r2 = await anfrage('haftbefehl_schliessen', { id: Number(el.dataset.schliessen) });
    if (r2.ok) { melde('Haftbefehl geschlossen.', 'gut'); SEITEN.haftbefehle(); }
  }));
};

function haftbefehlDialog(person) {
  let gewaehlt = person;
  dialog(`<h1>Haftbefehl ausstellen</h1>
    <label class="feldname">Person</label>
    <div id="hb-person">${person ? `<span class="chip">${esc(person.name)}</span>` : '<div><input id="hb-suche" placeholder="Name suchen …" autocomplete="off"></div>'}</div>
    <label class="feldname">Grund</label><textarea id="hb-grund" maxlength="1000" placeholder="Sachverhalt kurz beschreiben"></textarea>
    <label class="feldname">Delikte</label>${deliktAuswahlHtml()}
    <div class="zeile ende" style="margin-top:14px"><button class="knopf zweit" data-zu>Abbrechen</button><button class="knopf" id="hb-ok">Ausstellen</button></div>`);
  if (!person) {
    personWaehler($('#hb-suche'), (p) => { gewaehlt = p; $('#hb-person').innerHTML = `<span class="chip">${esc(p.name)}</span>`; });
  }
  $('#hb-ok').addEventListener('click', async () => {
    if (!gewaehlt) return melde('Bitte eine Person wählen.', 'fehler');
    const delikte = $$('#dialog input[type=checkbox]:checked').map((c) => c.value);
    const r = await anfrage('haftbefehl_neu', { identifier: gewaehlt.identifier, grund: $('#hb-grund').value, delikte });
    if (r.ok) { dialogZu(); melde('Haftbefehl ausgestellt.', 'gut'); if (z.seite === 'personen') personZeigen(gewaehlt.identifier); else zeige('haftbefehle'); }
  });
}

// ---------- Fahndungen
SEITEN.fahndungen = async () => {
  const r = await anfrage('fahndungen');
  const liste = r.liste || [];
  const recht = z.daten.rechte;
  $('#inhalt').innerHTML = `
    <h1>Fahndungen <button class="knopf klein" id="fa-neu" ${recht.fahndung ? '' : 'disabled'}>+ Neue Fahndung</button></h1>
    <div class="karte"><div class="liste" style="max-height:none">${liste.map((f) => `<div class="eintrag" style="cursor:default">
      <span class="marke ${f.art === 'fahrzeug' ? 'blau' : 'gelb'}">${f.art === 'fahrzeug' ? 'Fahrzeug' : 'Person'}</span>
      <div class="haupt"><div class="titel">${esc(f.titel)}${f.kennzeichen ? ` · <span style="letter-spacing:1px">${esc(f.kennzeichen)}</span>` : ''}</div>
        <div class="unter">${esc(f.beschreibung || '')}${f.beschreibung ? ' · ' : ''}${esc(f.beamter)} · ${esc(f.datum)}</div></div>
      ${f.identifier ? `<button class="knopf zweit klein" data-person="${esc(f.identifier)}">Akte</button>` : ''}
      ${f.kennzeichen ? `<button class="knopf zweit klein" data-kz="${esc(f.kennzeichen)}">Fahrzeug</button>` : ''}
      <button class="knopf gut klein" data-schliessen="${f.id}" ${recht.fahndung ? '' : 'disabled'}>Erledigt</button></div>`).join('') || leer('Keine aktiven Fahndungen.')}</div></div>`;
  $('#fa-neu').addEventListener('click', () => fahndungDialog({ art: 'person' }));
  $$('[data-person]').forEach((el) => el.addEventListener('click', () => { z.person = el.dataset.person; zeige('personen'); }));
  $$('[data-kz]').forEach((el) => el.addEventListener('click', () => { z.fahrzeug = el.dataset.kz; zeige('fahrzeuge'); }));
  $$('[data-schliessen]').forEach((el) => el.addEventListener('click', async () => {
    const r2 = await anfrage('fahndung_schliessen', { id: Number(el.dataset.schliessen) });
    if (r2.ok) { melde('Fahndung beendet.', 'gut'); SEITEN.fahndungen(); }
  }));
};

function fahndungDialog(vorgabe) {
  let art = vorgabe.art || 'person';
  let person = vorgabe.person || null;
  dialog(`<h1>Fahndung ausschreiben</h1>
    <div class="zeile"><button class="knopf klein" data-art="person">Person</button><button class="knopf klein zweit" data-art="fahrzeug">Fahrzeug</button></div>
    <label class="feldname">Titel</label><input id="fd-titel" maxlength="100" value="${esc(vorgabe.titel || '')}">
    <div id="fd-person-bereich"><label class="feldname">Person (optional)</label>
      <div id="fd-person">${person ? `<span class="chip">${esc(person.name)}</span>` : '<div><input id="fd-suche" placeholder="Name suchen …" autocomplete="off"></div>'}</div></div>
    <div id="fd-kz-bereich"><label class="feldname">Kennzeichen</label><input id="fd-kz" maxlength="12" value="${esc(vorgabe.kennzeichen || '')}" style="text-transform:uppercase"></div>
    <label class="feldname">Beschreibung</label><textarea id="fd-text" maxlength="1000" placeholder="Aussehen, Kleidung, Fahrzeugfarbe, Fluchtrichtung …"></textarea>
    <div class="zeile ende" style="margin-top:14px"><button class="knopf zweit" data-zu>Abbrechen</button><button class="knopf" id="fd-ok">Ausschreiben</button></div>`);
  const artSetzen = (a) => {
    art = a;
    $$('#dialog [data-art]').forEach((b) => b.classList.toggle('zweit', b.dataset.art !== a));
    $('#fd-person-bereich').classList.toggle('versteckt', a !== 'person');
    $('#fd-kz-bereich').classList.toggle('versteckt', a !== 'fahrzeug');
  };
  $$('#dialog [data-art]').forEach((b) => b.addEventListener('click', () => artSetzen(b.dataset.art)));
  artSetzen(art);
  if (!person) personWaehler($('#fd-suche'), (p) => { person = p; $('#fd-person').innerHTML = `<span class="chip">${esc(p.name)}</span>`; });
  $('#fd-ok').addEventListener('click', async () => {
    const r = await anfrage('fahndung_neu', {
      art, titel: $('#fd-titel').value, beschreibung: $('#fd-text').value,
      kennzeichen: art === 'fahrzeug' ? $('#fd-kz').value : '', identifier: art === 'person' && person ? person.identifier : '',
    });
    if (r.ok) { dialogZu(); melde('Fahndung ausgeschrieben.', 'gut'); if (z.seite === 'fahndungen') SEITEN.fahndungen(); }
  });
}

// ---------- Berichte
SEITEN.berichte = async () => {
  $('#inhalt').innerHTML = `
    <h1>Berichte <button class="knopf klein" id="b-neu">+ Neuer Bericht</button></h1>
    <div class="spalten drei">
      <div class="karte"><div class="suche"><input id="b-suche" placeholder="Titel oder Inhalt durchsuchen …" autocomplete="off"></div>
        <div class="liste" id="b-liste" style="margin-top:10px"></div></div>
      <div id="b-rechts"></div>
    </div>`;
  const laden = async (t) => {
    const r = await anfrage('berichte', { text: t || '' });
    $('#b-liste').innerHTML = (r.liste || []).map((b) => `<div class="eintrag ${z.bericht === b.id ? 'gewaehlt' : ''}" data-id="${b.id}"><div class="haupt">
      <div class="titel">#${b.id} ${esc(b.titel)}</div><div class="unter">${esc(b.art)} · ${esc(b.beamter)} · ${esc(b.datum)}</div></div></div>`).join('') || leer('Keine Berichte.');
    $$('#b-liste [data-id]').forEach((el) => el.addEventListener('click', () => berichtZeigen(Number(el.dataset.id))));
  };
  $('#b-suche').addEventListener('input', verzoegert(() => laden($('#b-suche').value.trim())));
  $('#b-neu').addEventListener('click', () => berichtFormular({ beteiligte: [] }));
  await laden('');
  if (z.neuerBericht) berichtFormular(z.neuerBericht);
  else if (z.bericht) berichtZeigen(z.bericht);
  else $('#b-rechts').innerHTML = `<div class="karte">${leer('Bericht auswählen oder neu anlegen.')}</div>`;
};

async function berichtZeigen(id) {
  z.bericht = id;
  z.neuerBericht = null;
  $$('#b-liste [data-id]').forEach((el) => el.classList.toggle('gewaehlt', Number(el.dataset.id) === id));
  const b = await anfrage('bericht', { id });
  if (b.fehler) return;
  $('#b-rechts').innerHTML = `<div class="karte">
    <div class="zeile" style="justify-content:space-between"><h1 style="margin:0">#${b.id} ${esc(b.titel)}</h1>
      <button class="knopf gefahr klein" id="b-loeschen" ${z.daten.rechte.berichtLoeschen ? '' : 'disabled'}>Löschen</button></div>
    <div class="zeile gedaempft klein-text" style="margin:6px 0 12px"><span class="marke blau">${esc(b.art)}</span> ${esc(b.beamter)} · ${esc(b.datum)}</div>
    ${b.personen.length ? `<div class="chips" style="margin-bottom:12px">${b.personen.map((p) => `<span class="chip" data-person="${esc(p.identifier)}" style="cursor:pointer">☺ ${esc(p.firstname)} ${esc(p.lastname)}</span>`).join('')}</div>` : ''}
    <div class="bericht-text">${esc(b.inhalt)}</div></div>`;
  $$('#b-rechts [data-person]').forEach((el) => el.addEventListener('click', () => { z.person = el.dataset.person; zeige('personen'); }));
  $('#b-loeschen').addEventListener('click', () => {
    dialog(`<h1>Bericht löschen?</h1><p>Bericht #${b.id} „${esc(b.titel)}“ wird endgültig gelöscht.</p>
      <div class="zeile ende"><button class="knopf zweit" data-zu>Abbrechen</button><button class="knopf gefahr" id="bl-ja">Löschen</button></div>`);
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
  $('#b-rechts').innerHTML = `<div class="karte"><h2>Neuer Bericht</h2>
    <label class="feldname">Titel</label><input id="bf-titel" maxlength="120">
    <label class="feldname">Art</label><select class="feld" id="bf-art">${arten}</select>
    <label class="feldname">Beteiligte Personen</label><div class="chips" id="bf-chips" style="margin-bottom:6px"></div>
    <div><input id="bf-suche" placeholder="Person hinzufügen …" autocomplete="off"></div>
    <label class="feldname">Inhalt</label><textarea id="bf-inhalt" maxlength="8000" style="min-height:220px">${esc(BERICHT_VORLAGE)}</textarea>
    <div class="zeile ende" style="margin-top:12px"><button class="knopf zweit" id="bf-abbrechen">Abbrechen</button><button class="knopf" id="bf-ok">Bericht speichern</button></div></div>`;
  const chips = () => {
    $('#bf-chips').innerHTML = beteiligte.map((p, i) => `<span class="chip">☺ ${esc(p.name)}<button data-weg="${i}" title="Entfernen">✕</button></span>`).join('');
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
  $('#inhalt').innerHTML = `
    <h1>Bußgeldkatalog</h1>
    <div class="spalten drei">
      <div class="karte klebend" style="align-self:start"><h2>Strafe verhängen</h2>
        <label class="feldname">Person</label><div id="s-person"></div>
        <label class="feldname">Gewählte Delikte</label><div id="s-gewaehlt" class="klein-text"></div>
        <div class="summe" style="margin:12px 0"><div><span class="gedaempft">Bußgeld</span><br><b id="s-geld">0 $</b></div>
          <div><span class="gedaempft">Haft</span><br><b id="s-haft">0 Mon.</b></div></div>
        <label class="feldname">Notiz</label><textarea id="s-notiz" maxlength="1000" style="min-height:60px" placeholder="optional"></textarea>
        <div class="zeile" style="margin-top:12px"><button class="knopf zweit" id="s-leeren">Leeren</button>
          <button class="knopf" id="s-ok" style="flex:1" ${z.daten.rechte.strafe ? '' : 'disabled'}>Strafe verhängen</button></div>
      </div>
      <div class="karte"><div class="suche" style="margin-bottom:12px"><input id="s-filter" placeholder="Delikt suchen …" autocomplete="off"></div>
        <div class="katalog" id="s-katalog">${z.daten.bussgelder.map((k) => `<div class="kategorie"><h2>${esc(k.kategorie)}</h2>
          ${k.delikte.map((d) => `<label class="delikt" data-name="${esc(d.name.toLowerCase())}"><input type="checkbox" value="${esc(d.id)}" ${s.auswahl.has(d.id) ? 'checked' : ''}>
            <span class="name">${esc(d.name)}</span><span class="preis">${geld(d.geld)}</span><span class="haft">${d.haft ? esc(d.haft) + ' Mon.' : '–'}</span></label>`).join('')}</div>`).join('')}</div>
      </div>
    </div>`;
  const personFeld = () => {
    $('#s-person').innerHTML = s.person ? `<span class="chip">☺ ${esc(s.person.name)}<button id="s-person-weg" title="Andere Person">✕</button></span>`
      : '<div><input id="s-suche" placeholder="Name suchen …" autocomplete="off"></div>';
    if (s.person) $('#s-person-weg').addEventListener('click', () => { s.person = null; personFeld(); });
    else personWaehler($('#s-suche'), (p) => { s.person = p; personFeld(); });
  };
  const summe = () => {
    let g = 0; let h = 0;
    const namen = [];
    s.auswahl.forEach((id) => { const d = z.delikte[id]; if (d) { g += d.geld; h += d.haft; namen.push(d.name); } });
    $('#s-geld').textContent = geld(g);
    $('#s-haft').textContent = h + ' Mon.';
    $('#s-gewaehlt').innerHTML = namen.length ? namen.map((n) => `• ${esc(n)}`).join('<br>') : '<span class="gedaempft">noch keine</span>';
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
  $('#s-leeren').addEventListener('click', () => { s.auswahl.clear(); $('#s-notiz').value = ''; SEITEN.bussgelder(); });
  $('#s-ok').addEventListener('click', async () => {
    if (!s.person) return melde('Bitte eine Person wählen.', 'fehler');
    if (!s.auswahl.size) return melde('Bitte mindestens ein Delikt wählen.', 'fehler');
    const r = await anfrage('strafe', { identifier: s.person.identifier, delikte: [...s.auswahl], notiz: $('#s-notiz').value });
    if (!r.ok) return;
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
  });
};

// ---------- Leitstelle
SEITEN.leitstelle = async () => {
  const [e, u] = await Promise.all([anfrage('einsaetze'), anfrage('einheiten')]);
  const einsaetze = e.liste || [];
  const einheiten = u.liste || [];
  zaehler(einsaetze.length);
  const status = Object.fromEntries(z.daten.status.map((s) => [s.code, s]));
  if (z.seite !== 'leitstelle') return;
  $('#inhalt').innerHTML = `
    <h1>Leitstelle <button class="knopf klein" id="l-neu">+ Neuer Einsatz</button></h1>
    <div class="spalten" style="grid-template-columns: 1.4fr 1fr">
      <div class="karte"><h2>Offene Einsätze (${einsaetze.length})</h2><div class="liste" style="max-height:600px">${einsaetze.map((x) => `
        <div class="karte einsatz p${x.prioritaet}" style="margin:0">
          <div class="zeile" style="justify-content:space-between"><div class="zeile"><span class="marke ${PRIO[x.prioritaet][0]}">${PRIO[x.prioritaet][1]}</span>
            <b>#${x.id} ${esc(x.titel)}</b></div><span class="gedaempft">${esc(x.zeit)}</span></div>
          <div class="gedaempft klein-text" style="margin-top:4px">${esc(x.strasse || 'Ort unbekannt')}${x.von ? ' · gemeldet von ' + esc(x.von) : ''}</div>
          ${x.beschreibung ? `<div style="margin-top:6px">${esc(x.beschreibung)}</div>` : ''}
          <div class="chips" style="margin-top:8px">${x.einheiten.map((n) => `<span class="chip">${esc(n)}</span>`).join('') || '<span class="gedaempft klein-text">Noch keine Einheit</span>'}</div>
          <div class="aktionen"><button class="knopf klein" data-annehmen="${x.id}">Annehmen</button>
            <button class="knopf zweit klein" data-weg="${x.id}">Wegpunkt</button>
            <button class="knopf gut klein" data-zu-einsatz="${x.id}" ${z.daten.rechte.einsatzSchliessen ? '' : 'disabled'}>Abschließen</button></div>
        </div>`).join('') || leer('Keine offenen Einsätze.')}</div></div>
      <div>
        <div class="karte"><h2>Einheiten (${einheiten.length})</h2><div class="liste">${einheiten.map((x) => {
          const s = status[x.status] || {};
          return `<div class="eintrag" style="cursor:default"><span class="einheit-status" style="background:${esc(s.farbe || '#6b7280')}"></span>
            <div class="haupt"><div class="titel">${x.rufname ? esc(x.rufname) + ' · ' : ''}${esc(x.name)}</div><div class="unter">${esc(x.rang || '')}</div></div>
            <span class="gedaempft klein-text">${esc(x.status)} ${esc(s.text || '')}</span></div>`;
        }).join('') || leer('Keine Beamten im Dienst.')}</div></div>
        <div class="karte"><h2>Mein Rufname</h2><div class="zeile"><input id="l-rufname" maxlength="12" placeholder="z. B. 1-ADAM-12" value="${esc(z.daten.beamter.rufname || '')}" style="flex:1;width:auto">
          <button class="knopf" id="l-ruf-ok">Speichern</button></div></div>
      </div>
    </div>`;
  $('#l-neu').addEventListener('click', einsatzDialog);
  $$('[data-annehmen]').forEach((b) => b.addEventListener('click', async () => {
    const r = await anfrage('einsatz_annehmen', { id: Number(b.dataset.annehmen) });
    if (r.ok) { z.daten.beamter.status = '10-97'; kopf(); melde('Einsatz angenommen, Wegpunkt gesetzt.', 'gut'); }
  }));
  $$('[data-weg]').forEach((b) => b.addEventListener('click', () => {
    const x = einsaetze.find((y) => y.id === Number(b.dataset.weg));
    if (x && x.coords) post('wegpunkt', x.coords);
  }));
  $$('[data-zu-einsatz]').forEach((b) => b.addEventListener('click', async () => {
    const r = await anfrage('einsatz_schliessen', { id: Number(b.dataset.zuEinsatz) });
    if (r.ok) melde('Einsatz abgeschlossen.', 'gut');
  }));
  $('#l-ruf-ok').addEventListener('click', async () => {
    const ruf = $('#l-rufname').value.trim();
    const r = await anfrage('rufname', { rufname: ruf });
    if (r.ok) { z.daten.beamter.rufname = ruf || null; kopf(); melde('Rufname gespeichert.', 'gut'); }
  });
};

function einsatzDialog() {
  dialog(`<h1>Neuer Einsatz</h1><p class="gedaempft">Als Einsatzort wird dein aktueller Standort übernommen.</p>
    <label class="feldname">Titel</label><input id="ed-titel" maxlength="80" placeholder="z. B. Verkehrsunfall mit Verletzten">
    <label class="feldname">Priorität</label><select class="feld" id="ed-prio"><option value="1">1 – Dringend</option><option value="2" selected>2 – Normal</option><option value="3">3 – Niedrig</option></select>
    <label class="feldname">Beschreibung</label><textarea id="ed-text" maxlength="500"></textarea>
    <div class="zeile ende" style="margin-top:14px"><button class="knopf zweit" data-zu>Abbrechen</button><button class="knopf" id="ed-ok">Anlegen</button></div>`);
  $('#ed-ok').addEventListener('click', async () => {
    const r = await anfrage('einsatz_neu', { titel: $('#ed-titel').value, prioritaet: Number($('#ed-prio').value), beschreibung: $('#ed-text').value });
    if (r.ok) { dialogZu(); melde('Einsatz angelegt.', 'gut'); }
  });
}
