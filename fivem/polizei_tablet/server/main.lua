-- Polizei-Tablet (MDT) fuer ESX: Server
-- Alle Abfragen laufen ueber einen Callback ('polizei_tablet:anfrage') und werden hier auf Job, Dienst und Dienstgrad geprueft.

local ESX = exports['es_extended']:getSharedObject()

local einheiten = {}        -- [Spieler-ID] = { status = '10-8' }
local dienst = {}           -- [Spieler-ID] = { seit = os.time(), id = Zeile in mdt_dienstzeiten, identifier, job }
local einsaetze = {}        -- [Einsatz-ID] = { ... }
local naechsterEinsatz = 1
local letzterNotruf = {}    -- [Spieler-ID] = os.time()
local rufnamen = {}         -- [identifier] = Rufname (Zwischenspeicher)
local scanCache = {}        -- [Kennzeichen] = { zeit = os.time(), daten = Ergebnis }
local letzterScan = {}      -- [Spieler-ID] = { start = GetGameTimer(), anzahl = Abfragen in dieser Sekunde }

local IM_DIENST = Config.Dienst.StatusImDienst or '10-8'
local AUSSER_DIENST = Config.Dienst.StatusAusserDienst or '10-7'
local KEIN_RECHT = { fehler = 'Dein Dienstgrad reicht dafür nicht.' }

-- ---------------------------------------------------------------- Hilfen
local delikte = {}
for _, kat in ipairs(Config.Bussgelder) do
    for _, d in ipairs(kat.delikte) do
        delikte[d.id] = { id = d.id, name = d.name, geld = d.geld, haft = d.haft, kategorie = kat.kategorie }
    end
end

local statusGueltig = {}
for _, s in ipairs(Config.Status) do statusGueltig[s.code] = true end

local function text(wert, max)
    if type(wert) ~= 'string' then return '' end
    wert = wert:gsub('^%s+', ''):gsub('%s+$', '')
    if #wert > max then wert = wert:sub(1, max) end
    return wert
end

local function zahl(wert, min, max, standard)
    wert = tonumber(wert)
    if not wert or wert ~= wert then return standard end
    return math.max(min, math.min(max, wert))
end

local function wahr(wert)
    return wert == true or wert == 1 or wert == '1'
end

-- Aeltere ESX-Versionen speichern Kennzeichen mit Leerzeichen auf 8 Zeichen aufgefuellt
local function gepolstert(kennzeichen)
    return #kennzeichen < 8 and (kennzeichen .. string.rep(' ', 8 - #kennzeichen)) or kennzeichen
end

local function platzhalter(anzahl)
    local t = {}
    for i = 1, anzahl do t[i] = '?' end
    return table.concat(t, ',')
end

local function vollName(zeile)
    return (((zeile.firstname or '') .. ' ' .. (zeile.lastname or '')):gsub('^%s+', ''):gsub('%s+$', ''))
end

local function istPolizei(xPlayer)
    return xPlayer ~= nil and Config.Jobs[xPlayer.job.name] == true
end

local function darf(xPlayer, recht)
    return (tonumber(xPlayer.job.grade) or 0) >= (Config.Rechte[recht] or 0)
end

local function rufnameVon(identifier)
    if rufnamen[identifier] == nil then
        rufnamen[identifier] = MySQL.scalar.await('SELECT rufname FROM mdt_rufnamen WHERE identifier = ?', { identifier }) or false
    end
    return rufnamen[identifier] or nil
end

local function beamterText(xPlayer)
    local ruf = rufnameVon(xPlayer.identifier)
    return (ruf and (ruf .. ' ') or '') .. xPlayer.getName()
end

local function statusVon(quelle)
    if not dienst[quelle] then return AUSSER_DIENST end
    return einheiten[quelle] and einheiten[quelle].status or IM_DIENST
end

local function beamterInfo(quelle, xPlayer)
    return {
        quelle = quelle,
        identifier = xPlayer.identifier,
        name = xPlayer.getName(),
        rang = xPlayer.job.grade_label,
        grad = xPlayer.job.grade,
        job = xPlayer.job.label,
        rufname = rufnameVon(xPlayer.identifier),
        status = statusVon(quelle),
        imDienst = dienst[quelle] ~= nil,
        dienstLaufend = dienst[quelle] and (os.time() - dienst[quelle].seit) or 0,
    }
end

local function polizisten()
    local liste = {}
    for _, xP in pairs(ESX.GetExtendedPlayers()) do
        if istPolizei(xP) then liste[#liste + 1] = xP end
    end
    return liste
end

-- Bekommt dieser Beamte Einsaetze und Meldungen? (Config.Dienst.MeldungenNurImDienst)
local function empfaengt(quelle)
    return not Config.Dienst.MeldungenNurImDienst or dienst[quelle] ~= nil
end

-- Alle Beamten aktualisieren ihr Tablet; die Meldung geht nur an Beamte, die Meldungen empfangen
local function anPolizei(bereich, nachricht, app)
    for _, xP in ipairs(polizisten()) do
        local meldung = nil
        if nachricht and empfaengt(xP.source) then meldung = { text = nachricht, app = app or bereich } end
        TriggerClientEvent('polizei_tablet:aktualisieren', xP.source, bereich, meldung)
    end
end

local function scanLeeren()
    scanCache = {}
end

local function deliktListe(ids)
    local liste, geld, haft, namen = {}, 0, 0, {}
    if type(ids) ~= 'table' then return liste, 0, 0, namen end
    local gesehen = {}
    for _, id in ipairs(ids) do
        local d = delikte[id]
        if d and not gesehen[id] and #liste < 25 then
            gesehen[id] = true
            liste[#liste + 1] = d
            geld = geld + d.geld
            haft = haft + d.haft
            namen[#namen + 1] = d.name
        end
    end
    return liste, geld, haft, namen
end

-- Telefonnummern: von Beamten in der Akte eingetragen (mdt_personen.telefon) oder vom Handy-Skript (Spalte in users,
-- wird beim Start erkannt, siehe Config.Datenbank.Telefonspalte)
local telefonSpalteName = nil

local function telefonSpalte(praefix)
    if telefonSpalteName then return ', ' .. (praefix or '') .. '`' .. telefonSpalteName .. '` AS telefon_handy' end
    return ''
end

local function telefonText(wert)
    if wert == nil or wert == '' then return nil end
    return text(tostring(wert), 30)
end

-- Nur die Ziffern vergleichen, damit 555-0142, 555 0142 und 5550142 dasselbe sind
local function nurZiffern(spalte)
    return "REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(" .. spalte .. ", '-', ''), ' ', ''), '/', ''), '(', ''), ')', ''), '+', '')"
end

local function telefonVon(identifier)
    local eingetragen = telefonText(MySQL.scalar.await('SELECT telefon FROM mdt_personen WHERE identifier = ?', { identifier }))
    if eingetragen then return eingetragen end
    if telefonSpalteName then
        return telefonText(MySQL.scalar.await('SELECT `' .. telefonSpalteName .. '` FROM users WHERE identifier = ?', { identifier }))
    end
    return nil
end

local function modellVon(fahrzeugJson)
    local ok, daten = pcall(json.decode, fahrzeugJson or '')
    if ok and type(daten) == 'table' then return daten.model end
    return nil
end

local function raengeVon(job)
    return MySQL.query.await('SELECT grade, label FROM job_grades WHERE job_name = ? ORDER BY grade', { job }) or {}
end

local function rangName(raenge, grad)
    for _, r in ipairs(raenge) do
        if tonumber(r.grade) == grad then return r.label end
    end
    return 'Dienstgrad ' .. tostring(grad)
end

-- ---------------------------------------------------------------- Einsaetze
local function einsatzListe()
    local liste = {}
    for _, e in pairs(einsaetze) do
        local einh = {}
        for _, name in pairs(e.einheiten) do einh[#einh + 1] = name end
        liste[#liste + 1] = {
            id = e.id, titel = e.titel, beschreibung = e.beschreibung, prioritaet = e.prioritaet,
            strasse = e.strasse, zeit = e.zeit, von = e.von, telefon = e.telefon, einheiten = einh, coords = e.coords,
        }
    end
    table.sort(liste, function(a, b)
        if a.prioritaet ~= b.prioritaet then return a.prioritaet < b.prioritaet end
        return a.id > b.id
    end)
    return liste
end

local function einsatzKurz(e, leise)
    return { id = e.id, titel = e.titel, strasse = e.strasse, prioritaet = e.prioritaet, coords = e.coords, leise = leise }
end

local function einsatzErstellen(daten)
    if type(daten) ~= 'table' then return nil end
    local c = daten.coords
    if type(c) == 'vector3' or type(c) == 'vector4' then c = { x = c.x, y = c.y, z = c.z } end
    if type(c) ~= 'table' then return nil end
    local e = {
        id = naechsterEinsatz,
        titel = text(daten.titel, 80) ~= '' and text(daten.titel, 80) or 'Einsatz',
        beschreibung = text(daten.beschreibung, 500),
        prioritaet = math.floor(zahl(daten.prioritaet, 1, 3, 2)),
        coords = { x = zahl(c.x, -10000, 10000, 0.0), y = zahl(c.y, -10000, 10000, 0.0), z = zahl(c.z, -1000, 3000, 0.0) },
        strasse = text(daten.strasse, 80),
        telefon = telefonText(daten.telefon),
        von = text(daten.von, 60),
        zeit = os.date('%H:%M'),
        einheiten = {},
    }
    naechsterEinsatz = naechsterEinsatz + 1
    einsaetze[e.id] = e
    for _, xP in ipairs(polizisten()) do
        if empfaengt(xP.source) then TriggerClientEvent('polizei_tablet:einsatzNeu', xP.source, einsatzKurz(e, false)) end
    end
    anPolizei('einsaetze', ('Neuer Einsatz #%d: %s%s'):format(e.id, e.titel, e.strasse ~= '' and (' – ' .. e.strasse) or ''), 'leitstelle')
    return e.id
end

local function einsatzSchliessen(id)
    if einsaetze[id] then
        einsaetze[id] = nil
        for _, xP in ipairs(polizisten()) do
            TriggerClientEvent('polizei_tablet:einsatzWeg', xP.source, id)
        end
        anPolizei('einsaetze')
        return true
    end
    return false
end

-- ---------------------------------------------------------------- Dienst
local function dienstWechsel(quelle, an)
    if type(Config.Dienst.Wechsel) == 'function' then
        local ok, fehler = pcall(Config.Dienst.Wechsel, quelle, an)
        if not ok then print(('[polizei_tablet] Fehler in Config.Dienst.Wechsel: %s'):format(tostring(fehler))) end
    end
end

local function dienstBeginnen(quelle, xPlayer)
    if dienst[quelle] then return false end
    local eintrag = { seit = os.time(), identifier = xPlayer.identifier, job = xPlayer.job.name }
    dienst[quelle] = eintrag
    einheiten[quelle] = { status = IM_DIENST }
    eintrag.id = MySQL.insert.await('INSERT INTO mdt_dienstzeiten (identifier, job) VALUES (?, ?)', { xPlayer.identifier, xPlayer.job.name })
    dienstWechsel(quelle, true)
    TriggerClientEvent('polizei_tablet:dienst', quelle, true, 0)
    if Config.Dienst.MeldungenNurImDienst then
        for _, e in pairs(einsaetze) do TriggerClientEvent('polizei_tablet:einsatzNeu', quelle, einsatzKurz(e, true)) end
    end
    anPolizei('einheiten')
    return true
end

local function dienstBeenden(quelle)
    local d = dienst[quelle]
    if not d then return nil end
    dienst[quelle] = nil
    local sekunden = os.time() - d.seit
    if d.id then
        MySQL.update('UPDATE mdt_dienstzeiten SET ende = NOW(), letzte = NOW(), sekunden = ? WHERE id = ?', { sekunden, d.id })
    end
    einheiten[quelle] = nil
    for _, e in pairs(einsaetze) do e.einheiten[quelle] = nil end
    dienstWechsel(quelle, false)
    TriggerClientEvent('polizei_tablet:dienst', quelle, false, sekunden)
    anPolizei('einheiten')
    return sekunden
end

exports('ImDienst', function(quelle) return dienst[tonumber(quelle)] ~= nil end)
exports('BeamteImDienst', function()
    local n = 0
    for _ in pairs(dienst) do n = n + 1 end
    return n
end)
exports('NeuerEinsatz', einsatzErstellen)
exports('EinsatzSchliessen', einsatzSchliessen)

-- Beamter derselben Behoerde (online oder aus der Datenbank)
local function kollege(identifier, job)
    local xZiel = ESX.GetPlayerFromIdentifier(identifier)
    local u = MySQL.single.await('SELECT firstname, lastname, job, job_grade FROM users WHERE identifier = ?', { identifier })
    if not u and not xZiel then return nil end
    local k = { xZiel = xZiel, job = u and u.job, grad = u and tonumber(u.job_grade) or 0, name = u and vollName(u) or '' }
    if xZiel then
        k.job, k.grad, k.name = xZiel.job.name, tonumber(xZiel.job.grade) or 0, xZiel.getName()
    end
    if k.job ~= job then return nil end
    return k
end

local function personalLog(identifier, job, art, eintrag, xVon)
    MySQL.insert.await('INSERT INTO mdt_personal_log (identifier, job, art, text, von) VALUES (?, ?, ?, ?, ?)',
        { identifier, job, art, eintrag, beamterText(xVon) })
end

-- ---------------------------------------------------------------- Aktionen des Tablets
local A = {}

A.start = function(quelle, xPlayer)
    local imDienstZahl = 0
    for _, xP in ipairs(polizisten()) do
        if dienst[xP.source] then imDienstZahl = imDienstZahl + 1 end
    end
    local liste = einsatzListe()
    local vorschau = {}
    for i = 1, math.min(3, #liste) do vorschau[i] = liste[i] end
    return {
        beamter = beamterInfo(quelle, xPlayer),
        behoerde = Config.Behoerde,
        sperre = Config.Sperrbildschirm ~= false,
        pflicht = Config.Dienst.Pflicht == true,
        statusAus = AUSSER_DIENST,
        rechte = {
            haftbefehl = darf(xPlayer, 'HaftbefehlAusstellen'), haftbefehlSchliessen = darf(xPlayer, 'HaftbefehlSchliessen'),
            fahndung = darf(xPlayer, 'FahndungAusstellen'), strafe = darf(xPlayer, 'StrafeVerhaengen'),
            berichtLoeschen = darf(xPlayer, 'BerichtLoeschen'), einsatzSchliessen = darf(xPlayer, 'EinsatzSchliessen'),
            ansage = darf(xPlayer, 'AnsageSchreiben'), personal = darf(xPlayer, 'PersonalVerwalten'),
        },
        bussgelder = Config.Bussgelder,
        status = Config.Status,
        berichtArten = Config.BerichtArten,
        funkcodes = Config.Funkcodes or {},
        alphabet = Config.Alphabet or {},
        tasten = {
            tablet = Config.Taste, befehl = Config.Befehl, notruf = Config.NotrufBefehle[1],
            scanner = Config.Scanner.Aktiv and Config.Scanner.Tasten or nil,
        },
        zahlen = {
            haftbefehle = MySQL.scalar.await('SELECT COUNT(*) FROM mdt_haftbefehle WHERE aktiv = 1') or 0,
            fahndungen = MySQL.scalar.await('SELECT COUNT(*) FROM mdt_fahndungen WHERE aktiv = 1') or 0,
            einsaetze = #liste,
            einheiten = imDienstZahl,
        },
        einsaetze = vorschau,
        ansagen = MySQL.query.await(
            "SELECT id, titel, text, wichtig, autor, DATE_FORMAT(datum, '%d.%m.%Y %H:%i') AS datum FROM mdt_ansagen ORDER BY id DESC LIMIT 4") or {},
    }
end

A.personen_suche = function(_, _, d)
    local suche = text(d.text, 60)
    if #suche < 2 then return { liste = {} } end
    local liste
    local ziffern = suche:gsub('%D', '')
    if suche:match('^[%d%s%+%-/%(%)]+$') and #ziffern >= 3 then
        local sql = 'SELECT u.identifier, u.firstname, u.lastname, u.dateofbirth, u.sex FROM users u LEFT JOIN mdt_personen p ON p.identifier = u.identifier WHERE '
            .. nurZiffern('p.telefon') .. ' LIKE ?'
        local werte = { '%' .. ziffern .. '%' }
        if telefonSpalteName then
            sql = sql .. ' OR ' .. nurZiffern('u.`' .. telefonSpalteName .. '`') .. ' LIKE ?'
            werte[2] = '%' .. ziffern .. '%'
        end
        liste = MySQL.query.await(sql .. ' ORDER BY u.lastname LIMIT 30', werte) or {}
    else
        liste = MySQL.query.await(
            "SELECT identifier, firstname, lastname, dateofbirth, sex FROM users WHERE CONCAT(firstname, ' ', lastname) LIKE ? OR identifier = ? ORDER BY lastname LIMIT 30",
            { '%' .. suche .. '%', suche }) or {}
    end
    local gesucht = {}
    for _, r in ipairs(MySQL.query.await('SELECT DISTINCT identifier FROM mdt_haftbefehle WHERE aktiv = 1') or {}) do
        gesucht[r.identifier] = true
    end
    for _, p in ipairs(liste) do p.haftbefehl = gesucht[p.identifier] == true end
    return { liste = liste }
end

A.person = function(_, _, d)
    local id = text(d.identifier, 60)
    local p = MySQL.single.await('SELECT identifier, firstname, lastname, dateofbirth, sex, height' .. telefonSpalte() ..
        ' FROM users WHERE identifier = ?', { id })
    if not p then return { fehler = 'Person nicht gefunden.' } end
    p.akte = MySQL.single.await('SELECT notizen, foto, gefaehrlich, telefon FROM mdt_personen WHERE identifier = ?', { id }) or {}
    p.telefonHandy = telefonText(p.telefon_handy)
    p.telefon_handy = nil
    p.telefon = telefonText(p.akte.telefon) or p.telefonHandy
    p.lizenzen = {}
    if Config.Datenbank.Lizenzen then
        p.lizenzen = MySQL.query.await(
            'SELECT ul.type, l.label FROM user_licenses ul LEFT JOIN licenses l ON l.type = ul.type WHERE ul.owner = ?', { id }) or {}
    end
    p.fahrzeuge = {}
    for _, f in ipairs(MySQL.query.await('SELECT plate, vehicle FROM owned_vehicles WHERE owner = ?', { id }) or {}) do
        p.fahrzeuge[#p.fahrzeuge + 1] = { kennzeichen = f.plate, modell = modellVon(f.vehicle) }
    end
    p.vorstrafen = MySQL.query.await(
        "SELECT id, delikte, geld, haft, notiz, beamter, DATE_FORMAT(datum, '%d.%m.%Y %H:%i') AS datum FROM mdt_vorstrafen WHERE identifier = ? ORDER BY id DESC LIMIT 50",
        { id }) or {}
    p.haftbefehle = MySQL.query.await(
        "SELECT id, grund, delikte, beamter, DATE_FORMAT(datum, '%d.%m.%Y %H:%i') AS datum FROM mdt_haftbefehle WHERE identifier = ? AND aktiv = 1 ORDER BY id DESC",
        { id }) or {}
    p.fahndungen = MySQL.query.await(
        "SELECT id, titel, beschreibung, DATE_FORMAT(datum, '%d.%m.%Y %H:%i') AS datum FROM mdt_fahndungen WHERE identifier = ? AND aktiv = 1",
        { id }) or {}
    p.berichte = MySQL.query.await(
        "SELECT id, titel, art, DATE_FORMAT(datum, '%d.%m.%Y %H:%i') AS datum FROM mdt_berichte WHERE beteiligte LIKE ? ORDER BY id DESC LIMIT 20",
        { '%"' .. id .. '"%' }) or {}
    p.online = ESX.GetPlayerFromIdentifier(id) ~= nil
    return p
end

A.person_speichern = function(_, _, d)
    local id = text(d.identifier, 60)
    if id == '' then return { fehler = 'Keine Person gewählt.' } end
    local notizen, foto, gefaehrlich = text(d.notizen, 4000), text(d.foto, 255), d.gefaehrlich and 1 or 0
    if foto ~= '' and not foto:match('^https://') then foto = '' end
    local telefon = text(d.telefon, 30)
    if telefon ~= '' and not telefon:match('^[%d%s%+%-/%(%)]+$') then
        return { fehler = 'Telefonnummer: nur Ziffern, Leerzeichen und + - / ( ) erlaubt.' }
    end
    MySQL.query.await(
        "INSERT INTO mdt_personen (identifier, notizen, foto, gefaehrlich, telefon) VALUES (?, ?, ?, ?, NULLIF(?, '')) ON DUPLICATE KEY UPDATE notizen = ?, foto = ?, gefaehrlich = ?, telefon = NULLIF(?, '')",
        { id, notizen, foto, gefaehrlich, telefon, notizen, foto, gefaehrlich, telefon })
    scanLeeren()
    anPolizei('personen')
    return { ok = true }
end

local function fahrzeugMarken()
    local akte, fahndung = {}, {}
    for _, r in ipairs(MySQL.query.await('SELECT kennzeichen, gestohlen FROM mdt_fahrzeuge WHERE gestohlen = 1') or {}) do
        akte[r.kennzeichen:upper()] = true
    end
    for _, r in ipairs(MySQL.query.await("SELECT kennzeichen FROM mdt_fahndungen WHERE aktiv = 1 AND art = 'fahrzeug' AND kennzeichen IS NOT NULL") or {}) do
        fahndung[r.kennzeichen:upper()] = true
    end
    return akte, fahndung
end

A.fahrzeug_suche = function(_, _, d)
    local suche = text(d.text, 12)
    if #suche < 2 then return { liste = {} } end
    local zeilen = MySQL.query.await(
        'SELECT ov.plate, ov.vehicle, ov.owner, u.firstname, u.lastname FROM owned_vehicles ov LEFT JOIN users u ON u.identifier = ov.owner WHERE ov.plate LIKE ? LIMIT 30',
        { '%' .. suche .. '%' }) or {}
    local gestohlen, fahndung = fahrzeugMarken()
    local liste = {}
    for _, z in ipairs(zeilen) do
        local k = text(z.plate, 12):upper()
        liste[#liste + 1] = {
            kennzeichen = z.plate, modell = modellVon(z.vehicle), halter = z.owner, halterName = vollName(z),
            gestohlen = gestohlen[k] == true, fahndung = fahndung[k] == true,
        }
    end
    return { liste = liste }
end

A.fahrzeug = function(_, _, d)
    local k = text(d.kennzeichen, 12)
    local z = MySQL.single.await(
        'SELECT ov.plate, ov.vehicle, ov.owner, u.firstname, u.lastname FROM owned_vehicles ov LEFT JOIN users u ON u.identifier = ov.owner WHERE ov.plate IN (?, ?) LIMIT 1',
        { k, gepolstert(k) })
    if not z then return { fehler = 'Fahrzeug nicht gefunden.' } end
    local akte = MySQL.single.await('SELECT notizen, gestohlen FROM mdt_fahrzeuge WHERE kennzeichen = ?', { k }) or {}
    return {
        kennzeichen = z.plate, modell = modellVon(z.vehicle), halter = z.owner, halterName = vollName(z),
        notizen = akte.notizen or '', gestohlen = wahr(akte.gestohlen),
        fahndungen = MySQL.query.await(
            "SELECT id, titel, beschreibung, DATE_FORMAT(datum, '%d.%m.%Y %H:%i') AS datum FROM mdt_fahndungen WHERE aktiv = 1 AND kennzeichen = ?",
            { k }) or {},
    }
end

A.fahrzeug_speichern = function(_, _, d)
    local k = text(d.kennzeichen, 12)
    if k == '' then return { fehler = 'Kein Kennzeichen.' } end
    local notizen, gestohlen = text(d.notizen, 2000), d.gestohlen and 1 or 0
    MySQL.query.await(
        'INSERT INTO mdt_fahrzeuge (kennzeichen, notizen, gestohlen) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE notizen = ?, gestohlen = ?',
        { k, notizen, gestohlen, notizen, gestohlen })
    scanLeeren()
    anPolizei('fahrzeuge')
    return { ok = true }
end

A.haftbefehle = function()
    return { liste = MySQL.query.await(
        "SELECT id, identifier, name, grund, delikte, beamter, DATE_FORMAT(datum, '%d.%m.%Y %H:%i') AS datum FROM mdt_haftbefehle WHERE aktiv = 1 ORDER BY id DESC") or {} }
end

A.haftbefehl_neu = function(_, xPlayer, d)
    if not darf(xPlayer, 'HaftbefehlAusstellen') then return KEIN_RECHT end
    local id, grund = text(d.identifier, 60), text(d.grund, 1000)
    if grund == '' then return { fehler = 'Bitte einen Grund angeben.' } end
    local p = MySQL.single.await('SELECT firstname, lastname FROM users WHERE identifier = ?', { id })
    if not p then return { fehler = 'Person nicht gefunden.' } end
    local _, _, _, namen = deliktListe(d.delikte)
    MySQL.insert.await('INSERT INTO mdt_haftbefehle (identifier, name, grund, delikte, beamter) VALUES (?, ?, ?, ?, ?)',
        { id, vollName(p), grund, json.encode(namen), beamterText(xPlayer) })
    scanLeeren()
    anPolizei('haftbefehle', ('Haftbefehl gegen %s ausgestellt.'):format(vollName(p)))
    return { ok = true }
end

A.haftbefehl_schliessen = function(_, xPlayer, d)
    if not darf(xPlayer, 'HaftbefehlSchliessen') then return KEIN_RECHT end
    MySQL.update.await('UPDATE mdt_haftbefehle SET aktiv = 0 WHERE id = ?', { math.floor(zahl(d.id, 0, 1e9, 0)) })
    scanLeeren()
    anPolizei('haftbefehle')
    return { ok = true }
end

A.fahndungen = function()
    return { liste = MySQL.query.await(
        "SELECT id, art, titel, beschreibung, kennzeichen, identifier, beamter, DATE_FORMAT(datum, '%d.%m.%Y %H:%i') AS datum FROM mdt_fahndungen WHERE aktiv = 1 ORDER BY id DESC") or {} }
end

A.fahndung_neu = function(_, xPlayer, d)
    if not darf(xPlayer, 'FahndungAusstellen') then return KEIN_RECHT end
    local art = d.art == 'fahrzeug' and 'fahrzeug' or 'person'
    local titel = text(d.titel, 100)
    if titel == '' then return { fehler = 'Bitte einen Titel angeben.' } end
    local kennzeichen = art == 'fahrzeug' and text(d.kennzeichen, 12):upper() or nil
    local ident = text(d.identifier, 60)
    MySQL.insert.await(
        "INSERT INTO mdt_fahndungen (art, titel, beschreibung, kennzeichen, identifier, beamter) VALUES (?, ?, ?, NULLIF(?, ''), NULLIF(?, ''), ?)",
        { art, titel, text(d.beschreibung, 1000), kennzeichen or '', ident, beamterText(xPlayer) })
    scanLeeren()
    anPolizei('fahndungen', 'Neue Fahndung: ' .. titel)
    return { ok = true }
end

A.fahndung_schliessen = function(_, xPlayer, d)
    if not darf(xPlayer, 'FahndungAusstellen') then return KEIN_RECHT end
    MySQL.update.await('UPDATE mdt_fahndungen SET aktiv = 0 WHERE id = ?', { math.floor(zahl(d.id, 0, 1e9, 0)) })
    scanLeeren()
    anPolizei('fahndungen')
    return { ok = true }
end

A.berichte = function(_, _, d)
    local suche = text(d.text, 60)
    local sql = "SELECT id, titel, art, beamter, DATE_FORMAT(datum, '%d.%m.%Y %H:%i') AS datum FROM mdt_berichte"
    if suche ~= '' then
        return { liste = MySQL.query.await(sql .. ' WHERE titel LIKE ? OR inhalt LIKE ? ORDER BY id DESC LIMIT 50',
            { '%' .. suche .. '%', '%' .. suche .. '%' }) or {} }
    end
    return { liste = MySQL.query.await(sql .. ' ORDER BY id DESC LIMIT 50') or {} }
end

A.bericht = function(_, _, d)
    local b = MySQL.single.await(
        "SELECT id, titel, art, inhalt, beteiligte, beamter, DATE_FORMAT(datum, '%d.%m.%Y %H:%i') AS datum FROM mdt_berichte WHERE id = ?",
        { math.floor(zahl(d.id, 0, 1e9, 0)) })
    if not b then return { fehler = 'Bericht nicht gefunden.' } end
    local ok, ids = pcall(json.decode, b.beteiligte or '[]')
    b.personen = {}
    if ok and type(ids) == 'table' and #ids > 0 then
        b.personen = MySQL.query.await('SELECT identifier, firstname, lastname FROM users WHERE identifier IN (' ..
            platzhalter(#ids) .. ')', ids) or {}
    end
    b.beteiligte = nil
    return b
end

A.bericht_neu = function(_, xPlayer, d)
    local titel, inhalt = text(d.titel, 120), text(d.inhalt, 8000)
    if titel == '' or inhalt == '' then return { fehler = 'Titel und Inhalt dürfen nicht leer sein.' } end
    local art = Config.BerichtArten[1]
    for _, a in ipairs(Config.BerichtArten) do if a == d.art then art = a end end
    local beteiligte = {}
    if type(d.beteiligte) == 'table' then
        for _, id in ipairs(d.beteiligte) do
            local s = text(id, 60)
            if s ~= '' and #beteiligte < 10 then beteiligte[#beteiligte + 1] = s end
        end
    end
    local neu = MySQL.insert.await('INSERT INTO mdt_berichte (titel, art, inhalt, beteiligte, beamter) VALUES (?, ?, ?, ?, ?)',
        { titel, art, inhalt, json.encode(beteiligte), beamterText(xPlayer) })
    anPolizei('berichte')
    return { ok = true, id = neu }
end

A.bericht_loeschen = function(_, xPlayer, d)
    if not darf(xPlayer, 'BerichtLoeschen') then return KEIN_RECHT end
    MySQL.query.await('DELETE FROM mdt_berichte WHERE id = ?', { math.floor(zahl(d.id, 0, 1e9, 0)) })
    anPolizei('berichte')
    return { ok = true }
end

A.strafe = function(quelle, xPlayer, d)
    if not darf(xPlayer, 'StrafeVerhaengen') then return KEIN_RECHT end
    local id = text(d.identifier, 60)
    local p = MySQL.single.await('SELECT firstname, lastname FROM users WHERE identifier = ?', { id })
    if not p then return { fehler = 'Person nicht gefunden.' } end
    local liste, geld, haft, namen = deliktListe(d.delikte)
    if #liste == 0 then return { fehler = 'Bitte mindestens ein Delikt wählen.' } end
    MySQL.insert.await('INSERT INTO mdt_vorstrafen (identifier, delikte, geld, haft, notiz, beamter) VALUES (?, ?, ?, ?, ?, ?)',
        { id, json.encode(namen), geld, haft, text(d.notiz, 1000), beamterText(xPlayer) })

    local ergebnis = { ok = true, geld = geld, haft = haft, online = false, bussgeld = 'eingetragen', haftAusgefuehrt = false }
    local xZiel = ESX.GetPlayerFromIdentifier(id)
    if xZiel then
        ergebnis.online = true
        local grund = table.concat(namen, ', ')
        if geld > 0 then
            if Config.Bussgeld.Modus == 'billing' then
                TriggerClientEvent('polizei_tablet:rechnung', quelle, xZiel.source, 'Bußgeld: ' .. grund:sub(1, 80), geld)
                ergebnis.bussgeld = 'rechnung'
            elseif Config.Bussgeld.Modus == 'direkt' then
                xZiel.removeAccountMoney('bank', geld)
                TriggerEvent('esx_addonaccount:getSharedAccount', Config.Bussgeld.Gesellschaftskonto, function(konto)
                    if konto then konto.addMoney(geld) end
                end)
                ergebnis.bussgeld = 'abgebucht'
            end
        end
        if haft > 0 and type(Config.Haft.Ausfuehren) == 'function' then
            local ok = pcall(Config.Haft.Ausfuehren, quelle, xZiel.source, haft, grund)
            ergebnis.haftAusgefuehrt = ok
        end
        xZiel.showNotification(('Strafe erhalten: %d $%s'):format(geld, haft > 0 and (', ' .. haft .. ' Monate Haft') or ''))
    end
    return ergebnis
end

A.einheiten = function()
    local liste = {}
    for _, xP in ipairs(polizisten()) do liste[#liste + 1] = beamterInfo(xP.source, xP) end
    table.sort(liste, function(a, b)
        if a.imDienst ~= b.imDienst then return a.imDienst end
        return (a.rufname or a.name) < (b.rufname or b.name)
    end)
    return { liste = liste }
end

A.status = function(quelle, xPlayer, d)
    if not statusGueltig[d.status] then return { fehler = 'Unbekannter Status.' } end
    if d.status == AUSSER_DIENST then
        dienstBeenden(quelle)
        return { ok = true, imDienst = false }
    end
    if not dienst[quelle] then dienstBeginnen(quelle, xPlayer) end
    einheiten[quelle] = { status = d.status }
    anPolizei('einheiten')
    return { ok = true, imDienst = true, laufend = dienst[quelle] and (os.time() - dienst[quelle].seit) or 0 }
end

A.rufname = function(_, xPlayer, d)
    local ruf = text(d.rufname, 12)
    if ruf ~= '' and not ruf:match('^[%w%- ]+$') then return { fehler = 'Nur Buchstaben, Ziffern, Leerzeichen und Bindestrich.' } end
    if ruf == '' then
        MySQL.query.await('DELETE FROM mdt_rufnamen WHERE identifier = ?', { xPlayer.identifier })
        rufnamen[xPlayer.identifier] = false
    else
        MySQL.query.await('INSERT INTO mdt_rufnamen (identifier, rufname) VALUES (?, ?) ON DUPLICATE KEY UPDATE rufname = ?',
            { xPlayer.identifier, ruf, ruf })
        rufnamen[xPlayer.identifier] = ruf
    end
    anPolizei('einheiten')
    return { ok = true }
end

A.einsaetze = function()
    return { liste = einsatzListe() }
end

A.einsatz_neu = function(_, xPlayer, d)
    local id = einsatzErstellen({ titel = d.titel, beschreibung = d.beschreibung, prioritaet = d.prioritaet,
        coords = d.coords, strasse = d.strasse, von = beamterText(xPlayer) })
    return id and { ok = true, id = id } or { fehler = 'Einsatz konnte nicht angelegt werden.' }
end

A.einsatz_annehmen = function(quelle, xPlayer, d)
    local e = einsaetze[math.floor(zahl(d.id, 0, 1e9, 0))]
    if not e then return { fehler = 'Einsatz nicht mehr offen.' } end
    if not dienst[quelle] then dienstBeginnen(quelle, xPlayer) end
    e.einheiten[quelle] = beamterText(xPlayer)
    einheiten[quelle] = { status = '10-97' }
    anPolizei('einsaetze')
    anPolizei('einheiten')
    return { ok = true, coords = e.coords }
end

A.einsatz_schliessen = function(_, xPlayer, d)
    if not darf(xPlayer, 'EinsatzSchliessen') then return KEIN_RECHT end
    return einsatzSchliessen(math.floor(zahl(d.id, 0, 1e9, 0))) and { ok = true } or { fehler = 'Einsatz nicht mehr offen.' }
end

A.notfall = function(quelle, xPlayer, d)
    if not dienst[quelle] then dienstBeginnen(quelle, xPlayer) end
    local id = einsatzErstellen({ titel = '10-99 Beamter braucht Hilfe', beschreibung = beamterText(xPlayer) .. ' hat den Notfallknopf gedrückt.',
        prioritaet = 1, coords = d.coords, strasse = d.strasse, von = beamterText(xPlayer) })
    return id and { ok = true } or { fehler = 'Notfall konnte nicht gesendet werden.' }
end

-- ---------- Dienst
A.dienst = function(quelle, xPlayer, d)
    if d.an then
        dienstBeginnen(quelle, xPlayer)
        return { ok = true, imDienst = true, laufend = dienst[quelle] and (os.time() - dienst[quelle].seit) or 0 }
    end
    return { ok = true, imDienst = false, sekunden = dienstBeenden(quelle) or 0 }
end

A.dienstzeiten = function(quelle, xPlayer)
    local s = MySQL.single.await([[
        SELECT CAST(COALESCE(SUM(CASE WHEN beginn >= DATE_SUB(CURDATE(), INTERVAL WEEKDAY(CURDATE()) DAY) THEN sekunden END), 0) AS SIGNED) AS woche,
               CAST(COALESCE(SUM(CASE WHEN beginn >= DATE_SUB(CURDATE(), INTERVAL WEEKDAY(CURDATE()) + 7 DAY)
                                       AND beginn < DATE_SUB(CURDATE(), INTERVAL WEEKDAY(CURDATE()) DAY) THEN sekunden END), 0) AS SIGNED) AS vorwoche,
               CAST(COALESCE(SUM(sekunden), 0) AS SIGNED) AS gesamt,
               COUNT(*) AS anzahl
        FROM mdt_dienstzeiten WHERE identifier = ? AND ende IS NOT NULL]], { xPlayer.identifier }) or {}
    local laufend = dienst[quelle] and (os.time() - dienst[quelle].seit) or 0
    return {
        imDienst = dienst[quelle] ~= nil,
        laufend = laufend,
        seit = dienst[quelle] and os.date('%H:%M', dienst[quelle].seit) or nil,
        woche = (tonumber(s.woche) or 0) + laufend,
        vorwoche = tonumber(s.vorwoche) or 0,
        gesamt = (tonumber(s.gesamt) or 0) + laufend,
        anzahl = tonumber(s.anzahl) or 0,
        liste = MySQL.query.await([[
            SELECT DATE_FORMAT(beginn, '%d.%m.%Y') AS tag, DATE_FORMAT(beginn, '%H:%i') AS von, DATE_FORMAT(ende, '%H:%i') AS bis, sekunden
            FROM mdt_dienstzeiten WHERE identifier = ? AND ende IS NOT NULL ORDER BY id DESC LIMIT 25]], { xPlayer.identifier }) or {},
    }
end

-- ---------- Personal
A.personal = function(_, xPlayer)
    local job = xPlayer.job.name
    local raenge = raengeVon(job)
    local zeilen = MySQL.query.await([[
        SELECT identifier, firstname, lastname, job_grade AS grad FROM users WHERE job = ? ORDER BY job_grade DESC, lastname, firstname]],
        { job }) or {}
    local stunden = {}
    for _, r in ipairs(MySQL.query.await([[
        SELECT identifier,
               CAST(COALESCE(SUM(CASE WHEN beginn >= DATE_SUB(CURDATE(), INTERVAL WEEKDAY(CURDATE()) DAY) THEN sekunden END), 0) AS SIGNED) AS woche,
               CAST(COALESCE(SUM(sekunden), 0) AS SIGNED) AS gesamt,
               DATE_FORMAT(MAX(beginn), '%d.%m.%Y') AS zuletzt
        FROM mdt_dienstzeiten WHERE job = ? GROUP BY identifier]], { job }) or {}) do
        stunden[r.identifier] = r
    end
    local ruf = {}
    for _, r in ipairs(MySQL.query.await(
        'SELECT r.identifier, r.rufname FROM mdt_rufnamen r JOIN users u ON u.identifier = r.identifier WHERE u.job = ?', { job }) or {}) do
        ruf[r.identifier] = r.rufname
    end

    -- ESX speichert Jobwechsel erst spaeter in der Datenbank: Spieler in der Stadt zaehlen mit ihrem aktuellen Job
    local online = {}
    for _, xP in pairs(ESX.GetExtendedPlayers()) do online[xP.identifier] = xP end
    local liste, drin = {}, {}
    local function aufnehmen(identifier, name, grad)
        local xP = online[identifier]
        local s = stunden[identifier] or {}
        local laufend = (xP and dienst[xP.source]) and (os.time() - dienst[xP.source].seit) or 0
        drin[identifier] = true
        liste[#liste + 1] = {
            identifier = identifier, name = name, grad = grad, rang = rangName(raenge, grad),
            rufname = ruf[identifier] or rufnamen[identifier] or nil,
            woche = (tonumber(s.woche) or 0) + laufend, gesamt = (tonumber(s.gesamt) or 0) + laufend, zuletzt = s.zuletzt,
            online = xP ~= nil, imDienst = xP ~= nil and dienst[xP.source] ~= nil,
        }
    end
    for _, z in ipairs(zeilen) do
        local xP = online[z.identifier]
        if not xP then
            aufnehmen(z.identifier, vollName(z), tonumber(z.grad) or 0)
        elseif xP.job.name == job then
            aufnehmen(z.identifier, xP.getName(), tonumber(xP.job.grade) or 0)
        end
    end
    for identifier, xP in pairs(online) do
        if xP.job.name == job and not drin[identifier] then aufnehmen(identifier, xP.getName(), tonumber(xP.job.grade) or 0) end
    end
    table.sort(liste, function(a, b)
        if a.grad ~= b.grad then return a.grad > b.grad end
        return a.name < b.name
    end)
    return {
        liste = liste, behoerde = xPlayer.job.label, ich = xPlayer.identifier,
        meinGrad = tonumber(xPlayer.job.grade) or 0, verwalten = darf(xPlayer, 'PersonalVerwalten'),
    }
end

A.personal_akte = function(_, xPlayer, d)
    local id = text(d.identifier, 60)
    local job = xPlayer.job.name
    local k = kollege(id, job)
    if not k then return { fehler = 'Gehört nicht zu deiner Behörde.' } end
    local s = MySQL.single.await([[
        SELECT CAST(COALESCE(SUM(CASE WHEN beginn >= DATE_SUB(CURDATE(), INTERVAL WEEKDAY(CURDATE()) DAY) THEN sekunden END), 0) AS SIGNED) AS woche,
               CAST(COALESCE(SUM(sekunden), 0) AS SIGNED) AS gesamt,
               COUNT(*) AS anzahl
        FROM mdt_dienstzeiten WHERE identifier = ? AND job = ? AND ende IS NOT NULL]], { id, job }) or {}
    local q = k.xZiel and k.xZiel.source
    local laufend = (q and dienst[q]) and (os.time() - dienst[q].seit) or 0
    local meinGrad = tonumber(xPlayer.job.grade) or 0
    return {
        identifier = id, name = k.name, grad = k.grad, rang = rangName(raengeVon(job), k.grad), rufname = rufnameVon(id),
        online = k.xZiel ~= nil, imDienst = q ~= nil and dienst[q] ~= nil, laufend = laufend,
        woche = (tonumber(s.woche) or 0) + laufend, gesamt = (tonumber(s.gesamt) or 0) + laufend, anzahl = tonumber(s.anzahl) or 0,
        dienste = MySQL.query.await([[
            SELECT DATE_FORMAT(beginn, '%d.%m.%Y') AS tag, DATE_FORMAT(beginn, '%H:%i') AS von, DATE_FORMAT(ende, '%H:%i') AS bis, sekunden
            FROM mdt_dienstzeiten WHERE identifier = ? AND ende IS NOT NULL ORDER BY id DESC LIMIT 12]], { id }) or {},
        verlauf = MySQL.query.await([[
            SELECT art, text, von, DATE_FORMAT(datum, '%d.%m.%Y %H:%i') AS datum FROM mdt_personal_log WHERE identifier = ? ORDER BY id DESC LIMIT 30]],
            { id }) or {},
        darfAendern = darf(xPlayer, 'PersonalVerwalten') and id ~= xPlayer.identifier and k.grad < meinGrad,
        darfEintragen = darf(xPlayer, 'PersonalVerwalten') and id ~= xPlayer.identifier,
    }
end

A.personal_aendern = function(_, xPlayer, d)
    if not darf(xPlayer, 'PersonalVerwalten') then return KEIN_RECHT end
    local id = text(d.identifier, 60)
    if id == xPlayer.identifier then return { fehler = 'Bei dir selbst geht das nicht.' } end
    local job = xPlayer.job.name
    local k = kollege(id, job)
    if not k then return { fehler = 'Gehört nicht zu deiner Behörde.' } end
    local meinGrad = tonumber(xPlayer.job.grade) or 0
    if k.grad >= meinGrad then return { fehler = 'Nur bei Beamten mit niedrigerem Dienstgrad möglich.' } end
    local raenge = raengeVon(job)
    local neuerJob, neuerGrad, art, eintrag = job, nil, nil, nil
    if d.aktion == 'befoerdern' then
        for _, r in ipairs(raenge) do
            local g = tonumber(r.grade)
            if g and g > k.grad and (not neuerGrad or g < neuerGrad) then neuerGrad = g end
        end
        if not neuerGrad or neuerGrad >= meinGrad then return { fehler = 'Höher kannst du nicht befördern.' } end
        art, eintrag = 'befoerderung', 'Beförderung → ' .. rangName(raenge, neuerGrad)
    elseif d.aktion == 'zurueckstufen' then
        for _, r in ipairs(raenge) do
            local g = tonumber(r.grade)
            if g and g < k.grad and (not neuerGrad or g > neuerGrad) then neuerGrad = g end
        end
        if not neuerGrad then return { fehler = 'Niedrigster Dienstgrad erreicht.' } end
        art, eintrag = 'zurueckstufung', 'Zurückstufung → ' .. rangName(raenge, neuerGrad)
    elseif d.aktion == 'entlassen' then
        neuerJob, neuerGrad = Config.Personal.EntlassenJob or 'unemployed', Config.Personal.EntlassenGrad or 0
        art, eintrag = 'entlassung', 'Entlassung'
    else
        return { fehler = 'Unbekannte Aktion.' }
    end
    local grund = text(d.grund, 150)
    if grund ~= '' then eintrag = eintrag .. ': ' .. grund end
    if k.xZiel then
        if neuerJob ~= job then dienstBeenden(k.xZiel.source) end
        k.xZiel.setJob(neuerJob, neuerGrad)
        k.xZiel.showNotification(art == 'entlassung' and 'Du wurdest aus dem Dienst entlassen.' or (eintrag .. '.'))
    else
        MySQL.update.await('UPDATE users SET job = ?, job_grade = ? WHERE identifier = ?', { neuerJob, neuerGrad, id })
    end
    personalLog(id, job, art, eintrag, xPlayer)
    anPolizei('personal')
    return { ok = true, text = ('%s: %s'):format(k.name, eintrag) }
end

A.personal_eintrag = function(_, xPlayer, d)
    if not darf(xPlayer, 'PersonalVerwalten') then return KEIN_RECHT end
    local id = text(d.identifier, 60)
    local art = ({ lob = 'lob', ermahnung = 'ermahnung', notiz = 'notiz' })[d.art]
    local inhalt = text(d.text, 250)
    if not art or inhalt == '' then return { fehler = 'Bitte Art und Text angeben.' } end
    if id == xPlayer.identifier then return { fehler = 'Bei dir selbst geht das nicht.' } end
    if not kollege(id, xPlayer.job.name) then return { fehler = 'Gehört nicht zu deiner Behörde.' } end
    personalLog(id, xPlayer.job.name, art, inhalt, xPlayer)
    return { ok = true }
end

A.spieler_online = function(quelle, xPlayer)
    if not darf(xPlayer, 'PersonalVerwalten') then return KEIN_RECHT end
    local ok, meinePos = pcall(function() return GetEntityCoords(GetPlayerPed(quelle)) end)
    local liste = {}
    for _, xP in pairs(ESX.GetExtendedPlayers()) do
        if xP.source ~= quelle and xP.job.name ~= xPlayer.job.name then
            local abstand = nil
            if ok and meinePos then
                local ok2, pos = pcall(function() return GetEntityCoords(GetPlayerPed(xP.source)) end)
                if ok2 and pos then abstand = math.floor(#(pos - meinePos)) end
            end
            liste[#liste + 1] = { id = xP.source, name = xP.getName(), job = xP.job.label, abstand = abstand }
        end
    end
    table.sort(liste, function(a, b) return (a.abstand or 1e9) < (b.abstand or 1e9) end)
    return { liste = liste }
end

A.personal_einstellen = function(_, xPlayer, d)
    if not darf(xPlayer, 'PersonalVerwalten') then return KEIN_RECHT end
    local xZiel = ESX.GetPlayerFromId(math.floor(zahl(d.ziel, 0, 1e6, 0)))
    if not xZiel then return { fehler = 'Spieler nicht gefunden.' } end
    local job = xPlayer.job.name
    if xZiel.job.name == job then return { fehler = 'Gehört schon zu deiner Behörde.' } end
    local grad = tonumber(MySQL.scalar.await('SELECT MIN(grade) FROM job_grades WHERE job_name = ?', { job })) or 0
    xZiel.setJob(job, grad)
    xZiel.showNotification(('Willkommen bei %s!'):format(xPlayer.job.label))
    personalLog(xZiel.identifier, job, 'einstellung', 'Einstellung als ' .. rangName(raengeVon(job), grad), xPlayer)
    anPolizei('personal')
    return { ok = true, text = xZiel.getName() .. ' wurde eingestellt.' }
end

-- ---------- Schwarzes Brett
A.ansagen = function()
    return { liste = MySQL.query.await(
        "SELECT id, titel, text, wichtig, autor, DATE_FORMAT(datum, '%d.%m.%Y %H:%i') AS datum FROM mdt_ansagen ORDER BY wichtig DESC, id DESC LIMIT 50") or {} }
end

A.ansage_neu = function(_, xPlayer, d)
    if not darf(xPlayer, 'AnsageSchreiben') then return KEIN_RECHT end
    local titel, inhalt = text(d.titel, 100), text(d.text, 3000)
    if titel == '' or inhalt == '' then return { fehler = 'Titel und Text dürfen nicht leer sein.' } end
    MySQL.insert.await('INSERT INTO mdt_ansagen (titel, text, wichtig, autor) VALUES (?, ?, ?, ?)',
        { titel, inhalt, d.wichtig and 1 or 0, beamterText(xPlayer) })
    anPolizei('ansagen', 'Neue Ansage: ' .. titel, 'brett')
    return { ok = true }
end

A.ansage_loeschen = function(_, xPlayer, d)
    if not darf(xPlayer, 'AnsageSchreiben') then return KEIN_RECHT end
    MySQL.query.await('DELETE FROM mdt_ansagen WHERE id = ?', { math.floor(zahl(d.id, 0, 1e9, 0)) })
    anPolizei('ansagen')
    return { ok = true }
end

-- ---------- Kennzeichen-Scanner
A.scan = function(quelle, _, d)
    local k = text(d.kennzeichen, 12):upper()
    if k == '' then return { fehler = 'Kein Kennzeichen.' } end
    local jetzt = GetGameTimer()
    local takt = letzterScan[quelle]
    if not takt or jetzt - takt.start > 1000 then
        takt = { start = jetzt, anzahl = 0 }
        letzterScan[quelle] = takt
    end
    takt.anzahl = takt.anzahl + 1
    if takt.anzahl > 8 then return { fehler = 'Bitte langsamer.', leise = true } end
    local c = scanCache[k]
    if c and os.time() - c.zeit < (Config.Scanner.Zwischenspeicher or 20) then return c.daten end

    local e = { kennzeichen = k, treffer = {}, registriert = false }
    local function treffer(art, eintrag, stufe)
        e.treffer[#e.treffer + 1] = { art = art, text = text(eintrag, 90), stufe = stufe or 'rot' }
    end
    local kp = gepolstert(k)
    local z = MySQL.single.await(
        'SELECT ov.plate, ov.owner, ov.vehicle, u.firstname, u.lastname FROM owned_vehicles ov LEFT JOIN users u ON u.identifier = ov.owner WHERE ov.plate IN (?, ?) LIMIT 1',
        { k, kp })
    if wahr(MySQL.scalar.await('SELECT gestohlen FROM mdt_fahrzeuge WHERE kennzeichen IN (?, ?)', { k, kp })) then
        treffer('gestohlen', 'Als gestohlen gemeldet')
    end
    for _, f in ipairs(MySQL.query.await(
        "SELECT titel FROM mdt_fahndungen WHERE aktiv = 1 AND art = 'fahrzeug' AND kennzeichen IN (?, ?)", { k, kp }) or {}) do
        treffer('fahndung', 'Fahndung: ' .. f.titel)
    end
    if z then
        e.registriert = true
        e.halter = z.owner
        e.halterName = vollName(z)
        e.modell = modellVon(z.vehicle)
        if z.owner then
            for _, h in ipairs(MySQL.query.await('SELECT grund FROM mdt_haftbefehle WHERE aktiv = 1 AND identifier = ?', { z.owner }) or {}) do
                treffer('haftbefehl', 'Haftbefehl gegen Halter: ' .. h.grund)
            end
            for _, f in ipairs(MySQL.query.await(
                "SELECT titel FROM mdt_fahndungen WHERE aktiv = 1 AND art = 'person' AND identifier = ?", { z.owner }) or {}) do
                treffer('fahndung', 'Halter gesucht: ' .. f.titel)
            end
            if wahr(MySQL.scalar.await('SELECT gefaehrlich FROM mdt_personen WHERE identifier = ?', { z.owner })) then
                treffer('gefaehrlich', 'Halter als gefährlich markiert', 'gelb')
            end
            local scheine = Config.Scanner.Fuehrerscheine or {}
            if Config.Datenbank.Lizenzen and #scheine > 0 then
                local gueltig, hat = {}, false
                for _, t in ipairs(scheine) do gueltig[t] = true end
                for _, l in ipairs(MySQL.query.await('SELECT type FROM user_licenses WHERE owner = ?', { z.owner }) or {}) do
                    if gueltig[l.type] then hat = true break end
                end
                if not hat then treffer('fuehrerschein', 'Halter ohne Führerschein', 'gelb') end
            end
        end
    end
    local rot, gelb = false, false
    for _, t in ipairs(e.treffer) do
        if t.stufe == 'rot' then rot = true else gelb = true end
    end
    e.stufe = rot and 'rot' or (gelb and 'gelb' or (e.registriert and 'ok' or 'unbekannt'))
    scanCache[k] = { zeit = os.time(), daten = e }
    return e
end

-- Diese Aktionen gehen auch ausser Dienst, wenn Config.Dienst.Pflicht an ist
local OHNE_DIENST = {
    start = true, dienst = true, dienstzeiten = true, status = true, rufname = true,
    ansagen = true, personal = true, personal_akte = true,
}

ESX.RegisterServerCallback('polizei_tablet:anfrage', function(quelle, cb, aktion, daten)
    local xPlayer = ESX.GetPlayerFromId(quelle)
    if not istPolizei(xPlayer) then return cb({ fehler = 'Kein Zugriff.' }) end
    local f = A[aktion]
    if not f then return cb({ fehler = 'Unbekannte Aktion.' }) end
    if Config.Dienst.Pflicht and not dienst[quelle] and not OHNE_DIENST[aktion] then
        return cb({ fehler = 'Bitte zuerst den Dienst beginnen.', dienst = true })
    end
    local ok, ergebnis = pcall(f, quelle, xPlayer, type(daten) == 'table' and daten or {})
    if not ok then
        print(('[polizei_tablet] Fehler bei %s: %s'):format(tostring(aktion), tostring(ergebnis)))
        return cb({ fehler = 'Interner Fehler, siehe Server-Konsole.' })
    end
    cb(ergebnis or {})
end)

-- ---------------------------------------------------------------- Notruf, Item, Datenbank, Aufraeumen
RegisterNetEvent('polizei_tablet:notruf', function(nachricht, coords, strasse)
    local quelle = source
    local xPlayer = ESX.GetPlayerFromId(quelle)
    if not xPlayer then return end
    local jetzt = os.time()
    if letzterNotruf[quelle] and jetzt - letzterNotruf[quelle] < Config.NotrufSperre then
        xPlayer.showNotification('Bitte warte kurz, bevor du erneut den Notruf wählst.')
        return
    end
    nachricht = text(nachricht, 300)
    if nachricht == '' then
        xPlayer.showNotification('Bitte beschreibe kurz, was passiert ist.')
        return
    end
    letzterNotruf[quelle] = jetzt
    local id = einsatzErstellen({ titel = 'Notruf', beschreibung = nachricht, prioritaet = 2, coords = coords, strasse = strasse,
        von = xPlayer.getName(), telefon = telefonVon(xPlayer.identifier) })
    if id then xPlayer.showNotification('Dein Notruf ist bei der Polizei eingegangen.') end
end)

if Config.Item then
    ESX.RegisterUsableItem(Config.Item, function(quelle)
        TriggerClientEvent('polizei_tablet:oeffnen', quelle)
    end)
end

-- Tabellen anlegen und Dienste schliessen, die beim letzten Neustart offen geblieben sind
local function wennDatenbankBereit(fn)
    if type(MySQL.ready) == 'function' then
        MySQL.ready(function() CreateThread(fn) end)
    else
        CreateThread(fn)
    end
end

wennDatenbankBereit(function()
    if Config.Datenbank.TabellenAnlegen ~= false then
        local sql = LoadResourceFile(GetCurrentResourceName(), 'sql/polizei_tablet.sql')
        if sql then
            sql = sql:gsub('%-%-[^\n]*', '')
            for befehl in sql:gmatch('[^;]+') do
                if befehl:find('%S') then
                    local ok, fehler = pcall(MySQL.query.await, befehl)
                    if not ok then print(('[polizei_tablet] Tabelle konnte nicht angelegt werden: %s'):format(tostring(fehler))) end
                end
            end
        else
            print('[polizei_tablet] sql/polizei_tablet.sql fehlt, bitte die Tabellen von Hand anlegen.')
        end
    end
    MySQL.update.await('UPDATE mdt_dienstzeiten SET ende = letzte, sekunden = TIMESTAMPDIFF(SECOND, beginn, letzte) WHERE ende IS NULL')

    local function spalteDa(tabelle, spalte)
        return (tonumber(MySQL.scalar.await(
            'SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?',
            { tabelle, spalte })) or 0) > 0
    end

    -- Version 1 und 2 hatten noch keine Telefonnummer in der Akte
    if not spalteDa('mdt_personen', 'telefon') then
        local ok, fehler = pcall(MySQL.query.await, 'ALTER TABLE mdt_personen ADD COLUMN telefon VARCHAR(30) NULL AFTER notizen')
        if not ok then print(('[polizei_tablet] Spalte telefon konnte nicht angelegt werden: %s'):format(tostring(fehler))) end
    end

    local spalte = Config.Datenbank.Telefonspalte
    if spalte == 'auto' then
        spalte = nil
        for _, name in ipairs({ 'phone_number', 'phone' }) do
            if spalteDa('users', name) then
                spalte = name
                break
            end
        end
    end
    if type(spalte) == 'string' and spalte:match('^[%w_]+$') then
        if spalteDa('users', spalte) then
            telefonSpalteName = spalte
            print(('[polizei_tablet] Telefonnummern vom Handy aus users.%s'):format(spalte))
        else
            print(('[polizei_tablet] Spalte users.%s gibt es nicht, Telefonnummern nur aus der Akte.'):format(spalte))
        end
    end
end)

-- Alle zwei Minuten: laufende Dienste in der Datenbank markieren, alte Scan-Ergebnisse vergessen
CreateThread(function()
    while true do
        Wait(120000)
        local ids = {}
        for _, d in pairs(dienst) do
            if d.id then ids[#ids + 1] = d.id end
        end
        if #ids > 0 then
            MySQL.update('UPDATE mdt_dienstzeiten SET letzte = NOW() WHERE id IN (' .. platzhalter(#ids) .. ')', ids)
        end
        local jetzt = os.time()
        for k, c in pairs(scanCache) do
            if jetzt - c.zeit > 120 then scanCache[k] = nil end
        end
    end
end)

AddEventHandler('esx:setJob', function(quelle, job, letzterJob)
    local neu = type(job) == 'table' and job.name or ''
    local alt = type(letzterJob) == 'table' and letzterJob.name or nil
    if neu ~= alt or not Config.Jobs[neu] then
        if dienst[quelle] then dienstBeenden(quelle) end
        einheiten[quelle] = nil
    end
    anPolizei('einheiten')
    anPolizei('personal')
end)

AddEventHandler('playerDropped', function()
    local quelle = source
    if dienst[quelle] then dienstBeenden(quelle) end
    einheiten[quelle] = nil
    letzterNotruf[quelle] = nil
    letzterScan[quelle] = nil
    for _, e in pairs(einsaetze) do e.einheiten[quelle] = nil end
    anPolizei('einheiten')
end)

AddEventHandler('onResourceStop', function(ressource)
    if ressource ~= GetCurrentResourceName() then return end
    MySQL.update('UPDATE mdt_dienstzeiten SET ende = NOW(), sekunden = TIMESTAMPDIFF(SECOND, beginn, NOW()) WHERE ende IS NULL')
end)
