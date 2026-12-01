-- Polizei-Tablet (MDT) fuer ESX: Client
-- Oeffnet die Oberflaeche, haelt das Tablet in der Hand, leitet Anfragen an den Server weiter und setzt
-- Wegpunkte und Kartenmarkierungen fuer Einsaetze.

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

local function oeffnen()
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
        SendNUIMessage({ aktion = 'oeffnen', daten = daten })
    end, 'start', {})
end

local function schliessen()
    if not offen then return end
    offen = false
    SetNuiFocus(false, false)
    SendNUIMessage({ aktion = 'schliessen' })
    tabletAus()
end

RegisterCommand(Config.Befehl, oeffnen, false)
RegisterKeyMapping(Config.Befehl, 'Polizei-Tablet öffnen', 'keyboard', Config.Taste)
RegisterNetEvent('polizei_tablet:oeffnen', oeffnen)

-- ---------------------------------------------------------------- Hilfen fuer die Oberflaeche
local function fahrzeugName(modell)
    if not modell then return 'Unbekannt' end
    local name = GetDisplayNameFromVehicleModel(modell)
    if not name or name == 'CARNOTFOUND' then return 'Unbekannt' end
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
    elseif aktion == 'fahrzeug' and not e.fehler then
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
            ESX.ShowNotification('Wegpunkt zum Einsatz gesetzt.')
        end
        cb(e)
    end, aktion, daten)
end)

RegisterNUICallback('wegpunkt', function(d, cb)
    if d and tonumber(d.x) and tonumber(d.y) then
        SetNewWaypoint(tonumber(d.x) + 0.0, tonumber(d.y) + 0.0)
        ESX.ShowNotification('Wegpunkt gesetzt.')
    end
    cb({})
end)

-- ---------------------------------------------------------------- Ereignisse vom Server
RegisterNetEvent('polizei_tablet:aktualisieren', function(bereich)
    if offen then SendNUIMessage({ aktion = 'aktualisieren', bereich = bereich }) end
end)

RegisterNetEvent('polizei_tablet:einsatzNeu', function(e)
    if not Config.EinsatzBlips or type(e) ~= 'table' or not e.coords then return end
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
    PlaySoundFrontend(-1, 'TIMER_STOP', 'HUD_MINI_GAME_SOUNDSET', true)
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
        for id, b in pairs(blips) do
            RemoveBlip(b)
            blips[id] = nil
        end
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

AddEventHandler('onResourceStop', function(ressource)
    if ressource ~= GetCurrentResourceName() then return end
    if offen then
        SetNuiFocus(false, false)
        tabletAus()
    end
    for _, b in pairs(blips) do RemoveBlip(b) end
end)
