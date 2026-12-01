-- Fehlende Einstellungen mit Standardwerten auffuellen, z. B. wenn noch eine config.lua aus Version 1 benutzt wird.
-- Hier nichts aendern: Einstellungen gehoeren in config.lua.

local function standard(tabelle, werte)
    tabelle = type(tabelle) == 'table' and tabelle or {}
    for schluessel, wert in pairs(werte) do
        if tabelle[schluessel] == nil then tabelle[schluessel] = wert end
    end
    return tabelle
end

if Config.Sperrbildschirm == nil then Config.Sperrbildschirm = true end

Config.Rechte = standard(Config.Rechte, {
    HaftbefehlAusstellen = 1, HaftbefehlSchliessen = 1, FahndungAusstellen = 0, StrafeVerhaengen = 0,
    BerichtLoeschen = 3, EinsatzSchliessen = 0, AnsageSchreiben = 3, PersonalVerwalten = 4,
})

Config.Dienst = standard(Config.Dienst, {
    Pflicht = false, MeldungenNurImDienst = true, StatusImDienst = '10-8', StatusAusserDienst = '10-7',
})

Config.Personal = standard(Config.Personal, { EntlassenJob = 'unemployed', EntlassenGrad = 0 })

Config.Scanner = standard(Config.Scanner, {
    Aktiv = true, Automatisch = true, NurEinsatzfahrzeuge = true, Modelle = {}, ReichweiteVorne = 40.0,
    ReichweiteHinten = 25.0, Winkel = 12.0, Intervall = 300, Zwischenspeicher = 20,
    Fuehrerscheine = { 'drive', 'drive_bike', 'drive_truck' }, Position = 'mitte-rechts', Tasten = {},
})
Config.Scanner.Tasten = standard(Config.Scanner.Tasten, { AnAus = 'F5', Sperren = 'NUMPAD5', Akte = 'NUMPAD6' })

Config.Datenbank = standard(Config.Datenbank, { TabellenAnlegen = true, Lizenzen = true, Telefonspalte = 'auto' })
Config.Funkcodes = Config.Funkcodes or {}
Config.Alphabet = Config.Alphabet or {}
