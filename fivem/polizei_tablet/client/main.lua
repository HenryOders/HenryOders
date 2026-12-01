-- Polizei-Tablet (MDT) fuer ESX: Client
-- Oeffnet die Oberflaeche, haelt das Tablet in der Hand, leitet Anfragen an den Server weiter, setzt Wegpunkte und
-- Kartenmarkierungen fuer Einsaetze und betreibt den Kennzeichen-Scanner im Streifenwagen.

local ESX = exports['es_extended']:getSharedObject()

local offen = false
local tablet = nil
local blips = {}

local ANIM_DICT = 'amb@code_human_in_bus_passenger_idles@female@tablet@base'
local ANIM = 'base'
local TABLET_MODELL = GetHashKey('prop_cs_tablet')

local function istPolizei()
    local daten = ESX.GetPlayerData()
    return daten and daten.job and Config.Jobs[daten.job.name] == true
end

local function laden(pruefen, anfordern)
    anfordern()
    local start = GetGameTimer()
    while not pruefen() and GetGameTimer() - start < 3000 do Wait(10) end
    return pruefen()
end

local function tabletAn()
    local ped = PlayerPedId()
    if IsPedInAnyVehicle(ped, false) then return end
    laden(function() return HasAnimDictLoaded(ANIM_DICT) end, function() RequestAnimDict(ANIM_DICT) end)
    if laden(function() return HasModelLoaded(TABLET_MODELL) end, function() RequestModel(TABLET_MODELL) end) then
        local pos = GetEntityCoords(ped)
        tablet = CreateObject(TABLET_MODELL, pos.x, pos.y, pos.z + 0.2, true, true, false)
        AttachEntityToEntity(tablet, ped, GetPedBoneIndex(ped, 60309), 0.03, 0.002, -0.0, 10.0, 160.0, 0.0,
            true, false, false, false, 2, true)
        SetModelAsNoLongerNeeded(TABLET_MODELL)
    end
    TaskPlayAnim(ped, ANIM_DICT, ANIM, 3.0, 3.0, -1, 49, 0, false, false, false)
end

local function tabletAus()
    StopAnimTask(PlayerPedId(), ANIM_DICT, ANIM, 1.0)
    if tablet and DoesEntityExist(tablet) then
        DetachEntity(tablet, true, false)
        DeleteEntity(tablet)
    end
    tablet = nil
end

local function blipsEntfernen()
    for id, b in pairs(blips) do
        RemoveBlip(b)
        blips[id] = nil
    end
end

-- ---------------------------------------------------------------- Kennzeichen-Scanner (Zustand)
local scanner = {
    an = Config.Scanner.Aktiv and Config.Scanner.Automatisch,  -- Schalter des Beamten
    sichtbar = false,                                          -- Anzeige gerade eingeblendet
    gesperrt = false,                                          -- Anzeige eingefroren
    aktuell = {},                                              -- [seite] = { kennzeichen, modell, ergebnis }
    cache = {},                                                -- [kennzeichen] = { zeit, ergebnis }
    laeuft = {},                                               -- [kennzeichen] = true, solange die Abfrage laeuft
    gewarnt = {},                                              -- [kennzeichen] = Zeit der letzten Warnung
}

local function scannerZustand()
    return { an = scanner.an, verfuegbar = Config.Scanner.Aktiv == true, sichtbar = scanner.sichtbar, gesperrt = scanner.gesperrt }
end

-- ---------------------------------------------------------------- Oeffnen und Schliessen
local function oeffnen(ziel)
    if offen then return end
    if not istPolizei() then
        ESX.ShowNotification('Das Tablet ist nur für Polizeibeamte.')
        return
    end
    ESX.TriggerServerCallback('polizei_tablet:anfrage', function(daten)
        if not daten or daten.fehler then
            ESX.ShowNotification(daten and daten.fehler or 'Tablet nicht erreichbar.')
            return
        end
        offen = true
        tabletAn()
        SetNuiFocus(true, true)
        SendNUIMessage({ aktion = 'oeffnen', daten = daten, ziel = type(ziel) == 'table' and ziel or nil, scanner = scannerZustand() })
    end, 'start', {})
end

local function schliessen()
    if not offen then return end
    offen = false
    SetNuiFocus(false, false)
    SendNUIMessage({ aktion = 'schliessen' })
    tabletAus()
end

RegisterCommand(Config.Befehl, function() oeffnen() end, false)
RegisterKeyMapping(Config.Befehl, 'Polizei-Tablet öffnen', 'keyboard', Config.Taste)
RegisterNetEvent('polizei_tablet:oeffnen', function() oeffnen() end)

-- ---------------------------------------------------------------- Hilfen fuer die Oberflaeche
local function fahrzeugName(modell)
    if not modell then return nil end
    local name = GetDisplayNameFromVehicleModel(modell)
    if not name or name == 'CARNOTFOUND' then return nil end
    local label = GetLabelText(name)
    if label and label ~= 'NULL' then return label end
    return name
end

local function strasseVon(c)
    local s1, s2 = GetStreetNameAtCoord(c.x, c.y, c.z)
    local name = GetStreetNameFromHashKey(s1)
    if s2 and s2 ~= 0 then name = name .. ' / ' .. GetStreetNameFromHashKey(s2) end
    return name
end

local function nachbearbeiten(aktion, e)
    if aktion == 'fahrzeug_suche' and e.liste then
        for _, f in ipairs(e.liste) do f.modellName = fahrzeugName(f.modell) end
    elseif (aktion == 'fahrzeug' or aktion == 'scan') and not e.fehler then
        e.modellName = fahrzeugName(e.modell)
    elseif aktion == 'person' and e.fahrzeuge then
        for _, f in ipairs(e.fahrzeuge) do f.modellName = fahrzeugName(f.modell) end
    end
    return e
end

RegisterNUICallback('schliessen', function(_, cb)
    schliessen()
    cb({})
end)

RegisterNUICallback('anfrage', function(d, cb)
    local aktion = d and d.aktion
    local daten = (d and type(d.daten) == 'table') and d.daten or {}
    if aktion == 'einsatz_neu' or aktion == 'notfall' then
        local c = GetEntityCoords(PlayerPedId())
        daten.coords = { x = c.x, y = c.y, z = c.z }
        daten.strasse = strasseVon(c)
    end
    ESX.TriggerServerCallback('polizei_tablet:anfrage', function(e)
        e = nachbearbeiten(aktion, e or {})
        if aktion == 'einsatz_annehmen' and e.coords then
            SetNewWaypoint(e.coords.x + 0.0, e.coords.y + 0.0)
        end
        cb(e)
    end, aktion, daten)
end)

RegisterNUICallback('wegpunkt', function(d, cb)
    if d and tonumber(d.x) and tonumber(d.y) then
        SetNewWaypoint(tonumber(d.x) + 0.0, tonumber(d.y) + 0.0)
    end
    cb({})
end)

RegisterNUICallback('scanner', function(d, cb)
    if Config.Scanner.Aktiv and d and d.an ~= nil then scanner.an = d.an == true end
    cb(scannerZustand())
end)

-- ---------------------------------------------------------------- Ereignisse vom Server
RegisterNetEvent('polizei_tablet:aktualisieren', function(bereich, meldung)
    if bereich == 'fahrzeuge' or bereich == 'fahndungen' or bereich == 'haftbefehle' or bereich == 'personen' then
        scanner.cache = {}
    end
    if offen then
        SendNUIMessage({ aktion = 'aktualisieren', bereich = bereich, meldung = meldung })
    elseif type(meldung) == 'table' and meldung.text then
        ESX.ShowNotification(meldung.text)
    end
end)

RegisterNetEvent('polizei_tablet:dienst', function(an, sekunden)
    if not an and Config.Dienst.MeldungenNurImDienst then blipsEntfernen() end
    if offen then
        SendNUIMessage({ aktion = 'dienst', an = an, sekunden = sekunden })
    elseif an then
        ESX.ShowNotification('Dienst begonnen.')
    else
        ESX.ShowNotification(('Dienst beendet (%d:%02d h).'):format(math.floor((sekunden or 0) / 3600), math.floor((sekunden or 0) % 3600 / 60)))
    end
end)

RegisterNetEvent('polizei_tablet:einsatzNeu', function(e)
    if not Config.EinsatzBlips or type(e) ~= 'table' or not e.coords or blips[e.id] then return end
    local b = AddBlipForCoord(e.coords.x + 0.0, e.coords.y + 0.0, e.coords.z + 0.0)
    SetBlipSprite(b, 161)
    SetBlipColour(b, e.prioritaet == 1 and 1 or (e.prioritaet == 2 and 47 or 3))
    SetBlipScale(b, 1.1)
    SetBlipFlashes(b, e.prioritaet == 1)
    SetBlipAsShortRange(b, false)
    BeginTextCommandSetBlipName('STRING')
    AddTextComponentSubstringPlayerName(('Einsatz #%d: %s'):format(e.id, e.titel or ''))
    EndTextCommandSetBlipName(b)
    blips[e.id] = b
    if not e.leise then PlaySoundFrontend(-1, 'TIMER_STOP', 'HUD_MINI_GAME_SOUNDSET', true) end
end)

RegisterNetEvent('polizei_tablet:einsatzWeg', function(id)
    if blips[id] then
        RemoveBlip(blips[id])
        blips[id] = nil
    end
end)

-- Bussgeld als Rechnung ueber esx_billing (wird vom Beamten aus verschickt)
RegisterNetEvent('polizei_tablet:rechnung', function(ziel, text, betrag)
    TriggerServerEvent('esx_billing:sendBill', ziel, Config.Bussgeld.Gesellschaftskonto, text, betrag)
end)

RegisterNetEvent('esx:setJob', function(job)
    if job and not Config.Jobs[job.name] then
        schliessen()
        blipsEntfernen()
    end
end)

-- ---------------------------------------------------------------- Notruf fuer alle Spieler
for _, befehl in ipairs(Config.NotrufBefehle) do
    RegisterCommand(befehl, function(_, args)
        local nachricht = table.concat(args, ' ')
        local c = GetEntityCoords(PlayerPedId())
        TriggerServerEvent('polizei_tablet:notruf', nachricht, { x = c.x, y = c.y, z = c.z }, strasseVon(c))
    end, false)
end

-- ---------------------------------------------------------------- Kennzeichen-Scanner
local erlaubteModelle = {}
for _, m in ipairs(Config.Scanner.Modelle or {}) do erlaubteModelle[GetHashKey(m)] = true end

-- Darf der Scanner in diesem Fahrzeug laufen? Gibt das Fahrzeug zurueck.
local function scannerFahrzeug()
    if not istPolizei() then return nil end
    local ped = PlayerPedId()
    local fz = GetVehiclePedIsIn(ped, false)
    if fz == 0 then return nil end
    if GetPedInVehicleSeat(fz, -1) ~= ped and GetPedInVehicleSeat(fz, 0) ~= ped then return nil end
    if Config.Scanner.NurEinsatzfahrzeuge and GetVehicleClass(fz) ~= 18 and not erlaubteModelle[GetEntityModel(fz)] then
        return nil
    end
    return fz
end

local function kennzeichenVon(fz)
    local k = GetVehicleNumberPlateText(fz) or ''
    return (k:gsub('^%s+', ''):gsub('%s+$', ''):upper())
end

-- Naechstes Fahrzeug im Kegel vor (richtung = 1) oder hinter (richtung = -1) dem Streifenwagen
local function zielFahrzeug(fz, richtung)
    local pos = GetEntityCoords(fz)
    local vor = GetEntityForwardVector(fz)
    local reichweite = richtung == 1 and Config.Scanner.ReichweiteVorne or Config.Scanner.ReichweiteHinten
    local cosMax = math.cos(math.rad(Config.Scanner.Winkel or 12.0))
    local bestes, abstandBestes = nil, reichweite
    for _, anderes in ipairs(GetGamePool('CVehicle')) do
        if anderes ~= fz then
            local d = GetEntityCoords(anderes) - pos
            local laenge = #d
            if laenge > 2.5 and laenge < abstandBestes then
                local cosWinkel = (d.x * vor.x + d.y * vor.y + d.z * vor.z) / laenge * richtung
                if cosWinkel > cosMax and HasEntityClearLosToEntity(fz, anderes, 17) then
                    bestes, abstandBestes = anderes, laenge
                end
            end
        end
    end
    return bestes
end

local function scannerAnzeigen(sichtbar)
    if scanner.sichtbar == sichtbar then return end
    scanner.sichtbar = sichtbar
    if not sichtbar then
        scanner.aktuell = {}
        scanner.gesperrt = false
    end
    SendNUIMessage({ aktion = 'scanner', sichtbar = sichtbar, position = Config.Scanner.Position, tasten = Config.Scanner.Tasten,
        gesperrt = scanner.gesperrt })
end

local function ergebnisMelden(seite, eintrag, ergebnis)
    eintrag.ergebnis = ergebnis
    SendNUIMessage({ aktion = 'scanErgebnis', seite = seite, kennzeichen = eintrag.kennzeichen, modell = eintrag.modell,
        ergebnis = ergebnis })
    if ergebnis.stufe == 'rot' then
        local zuletzt = scanner.gewarnt[eintrag.kennzeichen]
        if not zuletzt or GetGameTimer() - zuletzt > 60000 then
            scanner.gewarnt[eintrag.kennzeichen] = GetGameTimer()
            local t = ergebnis.treffer and ergebnis.treffer[1]
            ESX.ShowNotification(('~r~Scanner-Treffer~s~ %s: %s'):format(eintrag.kennzeichen, t and t.text or ''))
        end
    end
end

local pruefen
pruefen = function(seite, eintrag)
    local k = eintrag.kennzeichen
    local c = scanner.cache[k]
    if c and GetGameTimer() - c.zeit < 15000 then
        ergebnisMelden(seite, eintrag, c.ergebnis)
        return
    end
    if scanner.laeuft[k] then return end
    scanner.laeuft[k] = true
    ESX.TriggerServerCallback('polizei_tablet:anfrage', function(e)
        scanner.laeuft[k] = nil
        if not e then return end
        if e.fehler then
            -- Server bremst bei zu vielen Abfragen: kurz warten und erneut fragen, solange das Kennzeichen angezeigt wird
            if e.leise then
                SetTimeout(400, function()
                    for s, akt in pairs(scanner.aktuell) do
                        if akt.kennzeichen == k and not akt.ergebnis then
                            pruefen(s, akt)
                            return
                        end
                    end
                end)
            end
            return
        end
        e.modellName = fahrzeugName(e.modell)
        scanner.cache[k] = { zeit = GetGameTimer(), ergebnis = e }
        for s, akt in pairs(scanner.aktuell) do
            if akt.kennzeichen == k then ergebnisMelden(s, akt, e) end
        end
    end, 'scan', { kennzeichen = k })
end

local function messen(fz)
    for _, seite in ipairs({ 'vorne', 'hinten' }) do
        local anderes = zielFahrzeug(fz, seite == 'vorne' and 1 or -1)
        if anderes then
            local k = kennzeichenVon(anderes)
            local akt = scanner.aktuell[seite]
            if k ~= '' and (not akt or akt.kennzeichen ~= k) then
                local eintrag = { kennzeichen = k, modell = fahrzeugName(GetEntityModel(anderes)) }
                scanner.aktuell[seite] = eintrag
                SendNUIMessage({ aktion = 'scan', seite = seite, kennzeichen = k, modell = eintrag.modell })
                pruefen(seite, eintrag)
            end
        end
    end
end

CreateThread(function()
    if not Config.Scanner.Aktiv then return end
    while true do
        local warten = 1000
        local fz = scanner.an and scannerFahrzeug() or nil
        if fz then
            scannerAnzeigen(true)
            if not scanner.gesperrt then messen(fz) end
            warten = Config.Scanner.Intervall or 300
        else
            scannerAnzeigen(false)
        end
        Wait(warten)
    end
end)

if Config.Scanner.Aktiv then
    local t = Config.Scanner.Tasten or {}

    RegisterCommand('tablet_scanner', function()
        if not istPolizei() then return end
        scanner.an = not scanner.an
        ESX.ShowNotification(scanner.an and 'Kennzeichen-Scanner an.' or 'Kennzeichen-Scanner aus.')
    end, false)
    RegisterKeyMapping('tablet_scanner', 'Kennzeichen-Scanner an/aus', 'keyboard', t.AnAus or 'F5')

    RegisterCommand('tablet_scanner_sperre', function()
        if not scanner.sichtbar then return end
        scanner.gesperrt = not scanner.gesperrt
        SendNUIMessage({ aktion = 'scanSperre', gesperrt = scanner.gesperrt })
    end, false)
    RegisterKeyMapping('tablet_scanner_sperre', 'Kennzeichen-Scanner: Anzeige sperren', 'keyboard', t.Sperren or 'NUMPAD5')

    RegisterCommand('tablet_scanner_akte', function()
        if not istPolizei() then return end
        local e = scanner.aktuell.vorne
        local h = scanner.aktuell.hinten
        local function rot(x) return x and x.ergebnis and x.ergebnis.stufe == 'rot' end
        if h and (not e or (rot(h) and not rot(e))) then e = h end
        if not e then
            ESX.ShowNotification('Der Scanner hat noch kein Kennzeichen erfasst.')
            return
        end
        local registriert = e.ergebnis and e.ergebnis.registriert
        oeffnen({ app = registriert and 'fahrzeuge' or 'scanner', kennzeichen = e.kennzeichen })
    end, false)
    RegisterKeyMapping('tablet_scanner_akte', 'Kennzeichen-Scanner: Fahrzeugakte öffnen', 'keyboard', t.Akte or 'NUMPAD6')
end

AddEventHandler('onResourceStop', function(ressource)
    if ressource ~= GetCurrentResourceName() then return end
    if offen then
        SetNuiFocus(false, false)
        tabletAus()
    end
    blipsEntfernen()
end)
