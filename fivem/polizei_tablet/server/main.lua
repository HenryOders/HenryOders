-- Polizei-Tablet (MDT) fuer ESX: Server
-- Alle Abfragen laufen ueber einen Callback ('polizei_tablet:anfrage') und werden hier auf Job und Dienstgrad geprueft.

local ESX = exports['es_extended']:getSharedObject()

local einheiten = {}        -- [Spieler-ID] = { status = '10-8' }
local einsaetze = {}        -- [Einsatz-ID] = { ... }
local naechsterEinsatz = 1
local letzterNotruf = {}    -- [Spieler-ID] = os.time()
local rufnamen = {}         -- [identifier] = Rufname (Zwischenspeicher)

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

local function istPolizei(xPlayer)
    return xPlayer ~= nil and Config.Jobs[xPlayer.job.name] == true
end

local function darf(xPlayer, recht)
    return (xPlayer.job.grade or 0) >= (Config.Rechte[recht] or 0)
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

local function beamterInfo(quelle, xPlayer)
    return {
        quelle = quelle,
        name = xPlayer.getName(),
        rang = xPlayer.job.grade_label,
        grad = xPlayer.job.grade,
        job = xPlayer.job.label,
        rufname = rufnameVon(xPlayer.identifier),
        status = einheiten[quelle] and einheiten[quelle].status or '10-8',
    }
end

local function polizisten()
    local liste = {}
    for _, xP in pairs(ESX.GetExtendedPlayers()) do
        if istPolizei(xP) then liste[#liste + 1] = xP end
    end
    return liste
end

-- Nachricht an alle Beamten (Tablet aktualisiert die passende Ansicht)
local function anPolizei(bereich, nachricht)
    for _, xP in ipairs(polizisten()) do
        TriggerClientEvent('polizei_tablet:aktualisieren', xP.source, bereich)
        if nachricht then xP.showNotification(nachricht) end
    end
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

local function telefonSpalte()
    local spalte = Config.Datenbank.Telefonspalte
    if type(spalte) == 'string' and spalte:match('^[%w_]+$') then
        return ', `' .. spalte .. '` AS telefon'
    end
    return ''
end

local function modellVon(fahrzeugJson)
    local ok, daten = pcall(json.decode, fahrzeugJson or '')
    if ok and type(daten) == 'table' then return daten.model end
    return nil
end

-- ---------------------------------------------------------------- Einsaetze
local function einsatzListe()
    local liste = {}
    for _, e in pairs(einsaetze) do
        local einh = {}
        for _, name in pairs(e.einheiten) do einh[#einh + 1] = name end
        liste[#liste + 1] = {
            id = e.id, titel = e.titel, beschreibung = e.beschreibung, prioritaet = e.prioritaet,
            strasse = e.strasse, zeit = e.zeit, von = e.von, einheiten = einh, coords = e.coords,
        }
    end
    table.sort(liste, function(a, b)
        if a.prioritaet ~= b.prioritaet then return a.prioritaet < b.prioritaet end
        return a.id > b.id
    end)
    return liste
end

local function einsatzErstellen(daten)
    if type(daten) ~= 'table' then return nil end
    local c = daten.coords
    if type(c) ~= 'table' then return nil end
    local e = {
        id = naechsterEinsatz,
        titel = text(daten.titel, 80) ~= '' and text(daten.titel, 80) or 'Einsatz',
        beschreibung = text(daten.beschreibung, 500),
        prioritaet = math.floor(zahl(daten.prioritaet, 1, 3, 2)),
        coords = { x = zahl(c.x, -10000, 10000, 0.0), y = zahl(c.y, -10000, 10000, 0.0), z = zahl(c.z, -1000, 3000, 0.0) },
        strasse = text(daten.strasse, 80),
        von = text(daten.von, 60),
        zeit = os.date('%H:%M'),
        einheiten = {},
    }
    naechsterEinsatz = naechsterEinsatz + 1
    einsaetze[e.id] = e
    for _, xP in ipairs(polizisten()) do
        TriggerClientEvent('polizei_tablet:einsatzNeu', xP.source, { id = e.id, titel = e.titel, strasse = e.strasse,
            prioritaet = e.prioritaet, coords = e.coords })
    end
    anPolizei('einsaetze', ('Neuer Einsatz #%d: %s%s'):format(e.id, e.titel, e.strasse ~= '' and (' – ' .. e.strasse) or ''))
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

exports('NeuerEinsatz', einsatzErstellen)
exports('EinsatzSchliessen', einsatzSchliessen)

-- ---------------------------------------------------------------- Aktionen des Tablets
local A = {}

A.start = function(quelle, xPlayer)
    einheiten[quelle] = einheiten[quelle] or { status = '10-8' }
    local zahlen = {
        haftbefehle = MySQL.scalar.await('SELECT COUNT(*) FROM mdt_haftbefehle WHERE aktiv = 1') or 0,
        fahndungen = MySQL.scalar.await('SELECT COUNT(*) FROM mdt_fahndungen WHERE aktiv = 1') or 0,
        einsaetze = #einsatzListe(),
        einheiten = 0,
    }
    for _, xP in ipairs(polizisten()) do
        local st = einheiten[xP.source] and einheiten[xP.source].status or '10-8'
        if st ~= '10-7' then zahlen.einheiten = zahlen.einheiten + 1 end
    end
    return {
        beamter = beamterInfo(quelle, xPlayer),
        behoerde = Config.Behoerde,
        rechte = {
            haftbefehl = darf(xPlayer, 'HaftbefehlAusstellen'), haftbefehlSchliessen = darf(xPlayer, 'HaftbefehlSchliessen'),
            fahndung = darf(xPlayer, 'FahndungAusstellen'), strafe = darf(xPlayer, 'StrafeVerhaengen'),
            berichtLoeschen = darf(xPlayer, 'BerichtLoeschen'), einsatzSchliessen = darf(xPlayer, 'EinsatzSchliessen'),
        },
        bussgelder = Config.Bussgelder,
        status = Config.Status,
        berichtArten = Config.BerichtArten,
        zahlen = zahlen,
        letzteBerichte = MySQL.query.await(
            "SELECT id, titel, art, beamter, DATE_FORMAT(datum, '%d.%m.%Y %H:%i') AS datum FROM mdt_berichte ORDER BY id DESC LIMIT 6"),
        letzteHaftbefehle = MySQL.query.await(
            "SELECT id, identifier, name, grund, DATE_FORMAT(datum, '%d.%m.%Y %H:%i') AS datum FROM mdt_haftbefehle WHERE aktiv = 1 ORDER BY id DESC LIMIT 6"),
    }
end

A.personen_suche = function(_, _, d)
    local suche = text(d.text, 60)
    if #suche < 2 then return { liste = {} } end
    local liste = MySQL.query.await(
        "SELECT identifier, firstname, lastname, dateofbirth, sex FROM users WHERE CONCAT(firstname, ' ', lastname) LIKE ? OR identifier = ? ORDER BY lastname LIMIT 30",
        { '%' .. suche .. '%', suche }) or {}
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
    p.akte = MySQL.single.await('SELECT notizen, foto, gefaehrlich FROM mdt_personen WHERE identifier = ?', { id }) or {}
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
    MySQL.query.await(
        'INSERT INTO mdt_personen (identifier, notizen, foto, gefaehrlich) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE notizen = ?, foto = ?, gefaehrlich = ?',
        { id, notizen, foto, gefaehrlich, notizen, foto, gefaehrlich })
    return { ok = true }
end

local function fahrzeugMarken(kennzeichenListe)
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
        local k = (z.plate or ''):upper()
        liste[#liste + 1] = {
            kennzeichen = z.plate, modell = modellVon(z.vehicle), halter = z.owner,
            halterName = ((z.firstname or '') .. ' ' .. (z.lastname or '')):gsub('^%s+', ''),
            gestohlen = gestohlen[k] == true, fahndung = fahndung[k] == true,
        }
    end
    return { liste = liste }
end

A.fahrzeug = function(_, _, d)
    local k = text(d.kennzeichen, 12)
    local z = MySQL.single.await(
        'SELECT ov.plate, ov.vehicle, ov.owner, u.firstname, u.lastname FROM owned_vehicles ov LEFT JOIN users u ON u.identifier = ov.owner WHERE ov.plate = ?',
        { k })
    if not z then return { fehler = 'Fahrzeug nicht gefunden.' } end
    local akte = MySQL.single.await('SELECT notizen, gestohlen FROM mdt_fahrzeuge WHERE kennzeichen = ?', { k }) or {}
    return {
        kennzeichen = z.plate, modell = modellVon(z.vehicle), halter = z.owner,
        halterName = ((z.firstname or '') .. ' ' .. (z.lastname or '')):gsub('^%s+', ''),
        notizen = akte.notizen or '', gestohlen = akte.gestohlen == 1 or akte.gestohlen == true,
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
    return { ok = true }
end

A.haftbefehle = function()
    return { liste = MySQL.query.await(
        "SELECT id, identifier, name, grund, delikte, beamter, DATE_FORMAT(datum, '%d.%m.%Y %H:%i') AS datum FROM mdt_haftbefehle WHERE aktiv = 1 ORDER BY id DESC") or {} }
end

A.haftbefehl_neu = function(_, xPlayer, d)
    if not darf(xPlayer, 'HaftbefehlAusstellen') then return { fehler = 'Dein Dienstgrad reicht dafür nicht.' } end
    local id, grund = text(d.identifier, 60), text(d.grund, 1000)
    if grund == '' then return { fehler = 'Bitte einen Grund angeben.' } end
    local p = MySQL.single.await('SELECT firstname, lastname FROM users WHERE identifier = ?', { id })
    if not p then return { fehler = 'Person nicht gefunden.' } end
    local _, _, _, namen = deliktListe(d.delikte)
    MySQL.insert.await('INSERT INTO mdt_haftbefehle (identifier, name, grund, delikte, beamter) VALUES (?, ?, ?, ?, ?)',
        { id, p.firstname .. ' ' .. p.lastname, grund, json.encode(namen), beamterText(xPlayer) })
    anPolizei('haftbefehle', ('Haftbefehl gegen %s %s ausgestellt.'):format(p.firstname, p.lastname))
    return { ok = true }
end

A.haftbefehl_schliessen = function(_, xPlayer, d)
    if not darf(xPlayer, 'HaftbefehlSchliessen') then return { fehler = 'Dein Dienstgrad reicht dafür nicht.' } end
    MySQL.update.await('UPDATE mdt_haftbefehle SET aktiv = 0 WHERE id = ?', { math.floor(zahl(d.id, 0, 1e9, 0)) })
    anPolizei('haftbefehle')
    return { ok = true }
end

A.fahndungen = function()
    return { liste = MySQL.query.await(
        "SELECT id, art, titel, beschreibung, kennzeichen, identifier, beamter, DATE_FORMAT(datum, '%d.%m.%Y %H:%i') AS datum FROM mdt_fahndungen WHERE aktiv = 1 ORDER BY id DESC") or {} }
end

A.fahndung_neu = function(_, xPlayer, d)
    if not darf(xPlayer, 'FahndungAusstellen') then return { fehler = 'Dein Dienstgrad reicht dafür nicht.' } end
    local art = d.art == 'fahrzeug' and 'fahrzeug' or 'person'
    local titel = text(d.titel, 100)
    if titel == '' then return { fehler = 'Bitte einen Titel angeben.' } end
    local kennzeichen = art == 'fahrzeug' and text(d.kennzeichen, 12):upper() or nil
    local ident = text(d.identifier, 60)
    MySQL.insert.await('INSERT INTO mdt_fahndungen (art, titel, beschreibung, kennzeichen, identifier, beamter) VALUES (?, ?, ?, ?, ?, ?)',
        { art, titel, text(d.beschreibung, 1000), kennzeichen ~= '' and kennzeichen or nil, ident ~= '' and ident or nil,
          beamterText(xPlayer) })
    anPolizei('fahndungen', 'Neue Fahndung: ' .. titel)
    return { ok = true }
end

A.fahndung_schliessen = function(_, xPlayer, d)
    if not darf(xPlayer, 'FahndungAusstellen') then return { fehler = 'Dein Dienstgrad reicht dafür nicht.' } end
    MySQL.update.await('UPDATE mdt_fahndungen SET aktiv = 0 WHERE id = ?', { math.floor(zahl(d.id, 0, 1e9, 0)) })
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
        local platz = {}
        for i = 1, #ids do platz[i] = '?' end
        b.personen = MySQL.query.await('SELECT identifier, firstname, lastname FROM users WHERE identifier IN (' ..
            table.concat(platz, ',') .. ')', ids) or {}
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
    if not darf(xPlayer, 'BerichtLoeschen') then return { fehler = 'Dein Dienstgrad reicht dafür nicht.' } end
    MySQL.query.await('DELETE FROM mdt_berichte WHERE id = ?', { math.floor(zahl(d.id, 0, 1e9, 0)) })
    anPolizei('berichte')
    return { ok = true }
end

A.strafe = function(quelle, xPlayer, d)
    if not darf(xPlayer, 'StrafeVerhaengen') then return { fehler = 'Dein Dienstgrad reicht dafür nicht.' } end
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
    table.sort(liste, function(a, b) return (a.rufname or a.name) < (b.rufname or b.name) end)
    return { liste = liste }
end

A.status = function(quelle, _, d)
    if not statusGueltig[d.status] then return { fehler = 'Unbekannter Status.' } end
    einheiten[quelle] = einheiten[quelle] or {}
    einheiten[quelle].status = d.status
    anPolizei('einheiten')
    return { ok = true }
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
    e.einheiten[quelle] = beamterText(xPlayer)
    einheiten[quelle] = einheiten[quelle] or {}
    einheiten[quelle].status = '10-97'
    anPolizei('einsaetze')
    anPolizei('einheiten')
    return { ok = true, coords = e.coords }
end

A.einsatz_schliessen = function(_, xPlayer, d)
    if not darf(xPlayer, 'EinsatzSchliessen') then return { fehler = 'Dein Dienstgrad reicht dafür nicht.' } end
    return einsatzSchliessen(math.floor(zahl(d.id, 0, 1e9, 0))) and { ok = true } or { fehler = 'Einsatz nicht mehr offen.' }
end

A.notfall = function(_, xPlayer, d)
    local id = einsatzErstellen({ titel = '10-99 Beamter braucht Hilfe', beschreibung = beamterText(xPlayer) .. ' hat den Notfallknopf gedrückt.',
        prioritaet = 1, coords = d.coords, strasse = d.strasse, von = beamterText(xPlayer) })
    return id and { ok = true } or { fehler = 'Notfall konnte nicht gesendet werden.' }
end

ESX.RegisterServerCallback('polizei_tablet:anfrage', function(quelle, cb, aktion, daten)
    local xPlayer = ESX.GetPlayerFromId(quelle)
    if not istPolizei(xPlayer) then return cb({ fehler = 'Kein Zugriff.' }) end
    local f = A[aktion]
    if not f then return cb({ fehler = 'Unbekannte Aktion.' }) end
    local ok, ergebnis = pcall(f, quelle, xPlayer, type(daten) == 'table' and daten or {})
    if not ok then
        print(('[polizei_tablet] Fehler bei %s: %s'):format(tostring(aktion), tostring(ergebnis)))
        return cb({ fehler = 'Interner Fehler, siehe Server-Konsole.' })
    end
    cb(ergebnis or {})
end)

-- ---------------------------------------------------------------- Notruf, Item, Aufraeumen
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
        von = xPlayer.getName() })
    if id then xPlayer.showNotification('Dein Notruf ist bei der Polizei eingegangen.') end
end)

if Config.Item then
    ESX.RegisterUsableItem(Config.Item, function(quelle)
        TriggerClientEvent('polizei_tablet:oeffnen', quelle)
    end)
end

AddEventHandler('esx:setJob', function(quelle)
    if einheiten[quelle] then einheiten[quelle] = nil end
    anPolizei('einheiten')
end)

AddEventHandler('playerDropped', function()
    local quelle = source
    einheiten[quelle] = nil
    letzterNotruf[quelle] = nil
    for _, e in pairs(einsaetze) do e.einheiten[quelle] = nil end
    anPolizei('einheiten')
end)
