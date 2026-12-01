Config = {}

-- Behoerde: Name und Kuerzel stehen auf dem Sperrbildschirm, der Startseite und dem Abzeichen
Config.Behoerde = {
    Kurz = 'LSPD',
    Name = 'Los Santos Police Department',
    Leitspruch = 'Schützen und Helfen',
}

-- Sperrbildschirm beim ersten Oeffnen nach dem Einloggen (danach geht das Tablet direkt auf)
Config.Sperrbildschirm = true

-- Jobs, die das Tablet benutzen duerfen (ESX-Jobname)
Config.Jobs = {
    police = true,
    sheriff = true,
}

-- Mindest-Dienstgrad (ESX job_grade) fuer bestimmte Aktionen
Config.Rechte = {
    HaftbefehlAusstellen = 1,
    HaftbefehlSchliessen = 1,
    FahndungAusstellen = 0,
    StrafeVerhaengen = 0,
    BerichtLoeschen = 3,
    EinsatzSchliessen = 0,
    AnsageSchreiben = 3,       -- Schwarzes Brett: Ansagen schreiben und loeschen
    PersonalVerwalten = 4,     -- Personal: befoerdern, zurueckstufen, einstellen, entlassen, Eintraege in die Personalakte
}

-- Dienst: Ein- und Ausstempeln im Tablet, Dienstzeiten werden gespeichert
Config.Dienst = {
    Pflicht = false,               -- true: Abfragen, Berichte usw. erst nach Dienstbeginn
    MeldungenNurImDienst = true,   -- Einsaetze, Kartenmarkierungen und Meldungen nur an Beamte im Dienst
    StatusImDienst = '10-8',       -- Status nach Dienstbeginn
    StatusAusserDienst = '10-7',   -- dieser Status beendet den Dienst
    Wechsel = nil,                 -- eigene Aktion bei Dienstbeginn/-ende, z. B. Dienstkleidung:
    -- Wechsel = function(quelle, imDienst) TriggerClientEvent('meine_kleidung:dienst', quelle, imDienst) end,
}

-- Personal: Entlassene Beamte bekommen diesen Job
Config.Personal = {
    EntlassenJob = 'unemployed',
    EntlassenGrad = 0,
}

-- Oeffnen: Befehl mit Taste (Spieler koennen die Taste in den GTA-Einstellungen aendern) und optional ein Item
Config.Befehl = 'tablet'
Config.Taste = 'F7'
Config.Item = nil              -- z. B. 'police_tablet' (als Item in ESX oder ox_inventory anlegen)

-- Notruf fuer alle Spieler: /notruf <Text> bzw. /911 <Text>
Config.NotrufBefehle = { 'notruf', '911' }
Config.NotrufSperre = 30       -- Sekunden zwischen zwei Notrufen eines Spielers

-- Einsaetze als Markierung auf der Karte fuer Beamte im Dienst
Config.EinsatzBlips = true

-- Kennzeichen-Scanner im Streifenwagen: liest die Kennzeichen vor und hinter dir und warnt bei Treffern
Config.Scanner = {
    Aktiv = true,                  -- Scanner ueberhaupt anbieten
    Automatisch = true,            -- beim Einsteigen sofort an (sonst erst mit der Taste)
    NurEinsatzfahrzeuge = true,    -- nur in Einsatzfahrzeugen (GTA-Fahrzeugklasse 18) und den Modellen unten
    Modelle = {},                  -- weitere Fahrzeuge, z. B. { 'police4', 'fbi2' }
    ReichweiteVorne = 40.0,        -- Meter
    ReichweiteHinten = 25.0,
    Winkel = 12.0,                 -- Grad links und rechts der Fahrtrichtung
    Intervall = 300,               -- Millisekunden zwischen zwei Messungen
    Zwischenspeicher = 20,         -- Sekunden, die ein Ergebnis gueltig bleibt
    Fuehrerscheine = { 'drive', 'drive_bike', 'drive_truck' }, -- Halter ohne einen davon wird gelb markiert, {} = aus
    Position = 'mitte-rechts',     -- 'mitte-rechts', 'oben-rechts', 'unten-rechts' oder 'oben-mitte'
    Tasten = { AnAus = 'F5', Sperren = 'NUMPAD5', Akte = 'NUMPAD6' },
}

-- ESX-Datenbank: Spalten und Tabellen (Standard: ESX Legacy mit esx_identity und esx_license)
Config.Datenbank = {
    TabellenAnlegen = true,    -- fehlende mdt_-Tabellen beim Start automatisch anlegen (aus sql/polizei_tablet.sql)
    Lizenzen = true,           -- Tabelle user_licenses (esx_license)
    Telefonspalte = 'auto',    -- Telefonnummer vom Handy-Skript: 'auto' sucht users.phone_number, sonst Spaltenname, false = aus.
                               -- Beamte koennen die Nummer ausserdem in der Akte eintragen (hat Vorrang).
}

-- Bussgelder: 'billing' = Rechnung ueber esx_billing, 'direkt' = sofort vom Bankkonto abbuchen, 'aus' = nur eintragen
Config.Bussgeld = {
    Modus = 'billing',
    Gesellschaftskonto = 'society_police',
}

-- Haft: Zeit steht im Katalog in Monaten; ein Monat entspricht hier einer Minute.
-- Zum Einsperren dein Gefaengnis-Skript in Config.Haft.Ausfuehren eintragen (Beispiel unten).
Config.Haft = {
    SekundenProMonat = 60,
    Ausfuehren = nil,
    -- Ausfuehren = function(beamterQuelle, zielQuelle, monate, grund)
    --     TriggerEvent('esx_jail:sendToJail', zielQuelle, monate * 60)
    -- end,
}

-- Status der Einheiten (Funkcodes)
Config.Status = {
    { code = '10-8',  text = 'Einsatzbereit',        farbe = '#2fbf71' },
    { code = '10-97', text = 'Auf Anfahrt',          farbe = '#3b82f6' },
    { code = '10-23', text = 'Am Einsatzort',        farbe = '#3b82f6' },
    { code = '10-6',  text = 'Beschäftigt',         farbe = '#eab308' },
    { code = '10-15', text = 'Mit Festgenommenem',   farbe = '#eab308' },
    { code = '10-7',  text = 'Außer Dienst',        farbe = '#6b7280' },
}

Config.BerichtArten = { 'Einsatzbericht', 'Festnahme', 'Verkehrsunfall', 'Durchsuchung', 'Zeugenaussage', 'Sonstiges' }

-- Handbuch im Tablet: Funkcodes und Buchstabieralphabet
Config.Funkcodes = {
    { code = '10-4',   text = 'Verstanden' },
    { code = '10-6',   text = 'Beschäftigt' },
    { code = '10-7',   text = 'Außer Dienst' },
    { code = '10-8',   text = 'Einsatzbereit' },
    { code = '10-9',   text = 'Bitte wiederholen' },
    { code = '10-15',  text = 'Mit Festgenommenem unterwegs' },
    { code = '10-20',  text = 'Standort' },
    { code = '10-23',  text = 'Am Einsatzort eingetroffen' },
    { code = '10-28',  text = 'Kennzeichenabfrage' },
    { code = '10-29',  text = 'Personenabfrage' },
    { code = '10-32',  text = 'Person mit Waffe' },
    { code = '10-38',  text = 'Verkehrskontrolle' },
    { code = '10-50',  text = 'Verkehrsunfall' },
    { code = '10-52',  text = 'Rettungsdienst benötigt' },
    { code = '10-80',  text = 'Verfolgungsfahrt' },
    { code = '10-97',  text = 'Auf Anfahrt' },
    { code = '10-99',  text = 'Beamter braucht dringend Hilfe' },
    { code = 'Code 2', text = 'Dringend, ohne Sirene' },
    { code = 'Code 3', text = 'Mit Blaulicht und Sirene' },
    { code = 'Code 4', text = 'Lage unter Kontrolle' },
}
Config.Alphabet = { 'Adam', 'Boy', 'Charles', 'David', 'Edward', 'Frank', 'George', 'Henry', 'Ida', 'John', 'King',
    'Lincoln', 'Mary', 'Nora', 'Ocean', 'Paul', 'Queen', 'Robert', 'Sam', 'Tom', 'Union', 'Victor', 'William',
    'X-ray', 'Young', 'Zebra' }

-- Bussgeldkatalog: Geld in $, Haft in Monaten
Config.Bussgelder = {
    {
        kategorie = 'Verkehr',
        delikte = {
            { id = 'V01', name = 'Geschwindigkeitsüberschreitung bis 30 km/h', geld = 300,  haft = 0 },
            { id = 'V02', name = 'Geschwindigkeitsüberschreitung über 30 km/h', geld = 750, haft = 0 },
            { id = 'V03', name = 'Rotlichtverstoß',                             geld = 400,  haft = 0 },
            { id = 'V04', name = 'Falschparken',                                 geld = 150,  haft = 0 },
            { id = 'V05', name = 'Fahren ohne Licht bei Nacht',                  geld = 200,  haft = 0 },
            { id = 'V06', name = 'Gefährliches Fahren',                         geld = 1000, haft = 0 },
            { id = 'V07', name = 'Fahren ohne Führerschein',                    geld = 1500, haft = 0 },
            { id = 'V08', name = 'Fahren unter Alkohol- oder Drogeneinfluss',     geld = 2000, haft = 5 },
            { id = 'V09', name = 'Unfallflucht',                                 geld = 2500, haft = 5 },
            { id = 'V10', name = 'Illegales Straßenrennen',                     geld = 3000, haft = 10 },
            { id = 'V11', name = 'Flucht vor der Polizei',                        geld = 4000, haft = 15 },
        },
    },
    {
        kategorie = 'Ordnung und Behörden',
        delikte = {
            { id = 'O01', name = 'Ruhestörung',                                 geld = 300,  haft = 0 },
            { id = 'O02', name = 'Beleidigung',                                  geld = 500,  haft = 0 },
            { id = 'O03', name = 'Vermummung in der Öffentlichkeit',             geld = 500,  haft = 0 },
            { id = 'O04', name = 'Missachtung polizeilicher Anweisungen',         geld = 1000, haft = 5 },
            { id = 'O05', name = 'Falsche Angaben zur Person',                    geld = 1000, haft = 5 },
            { id = 'O06', name = 'Hausfriedensbruch',                            geld = 1500, haft = 5 },
            { id = 'O07', name = 'Behinderung der Polizeiarbeit',                 geld = 1500, haft = 10 },
            { id = 'O08', name = 'Missbrauch des Notrufs',                        geld = 2000, haft = 5 },
            { id = 'O09', name = 'Bestechung',                                    geld = 5000, haft = 20 },
        },
    },
    {
        kategorie = 'Gewalt',
        delikte = {
            { id = 'G01', name = 'Bedrohung',                                    geld = 1500,  haft = 5 },
            { id = 'G02', name = 'Nötigung',                                    geld = 2000,  haft = 10 },
            { id = 'G03', name = 'Körperverletzung',                            geld = 2500,  haft = 10 },
            { id = 'G04', name = 'Gefährliche Körperverletzung',               geld = 5000,  haft = 20 },
            { id = 'G05', name = 'Raub',                                         geld = 7500,  haft = 30 },
            { id = 'G06', name = 'Angriff auf Beamte',                           geld = 10000, haft = 40 },
            { id = 'G07', name = 'Geiselnahme',                                  geld = 15000, haft = 60 },
            { id = 'G08', name = 'Versuchter Mord',                              geld = 20000, haft = 80 },
            { id = 'G09', name = 'Mord',                                         geld = 40000, haft = 120 },
        },
    },
    {
        kategorie = 'Eigentum',
        delikte = {
            { id = 'E01', name = 'Sachbeschädigung',                            geld = 1000,  haft = 0 },
            { id = 'E02', name = 'Diebstahl',                                    geld = 1500,  haft = 5 },
            { id = 'E03', name = 'Hehlerei',                                     geld = 3000,  haft = 10 },
            { id = 'E04', name = 'Fahrzeugdiebstahl',                            geld = 4000,  haft = 15 },
            { id = 'E05', name = 'Einbruch',                                     geld = 5000,  haft = 20 },
            { id = 'E06', name = 'Ladenraub',                                    geld = 8000,  haft = 30 },
            { id = 'E07', name = 'Bankraub',                                     geld = 25000, haft = 90 },
        },
    },
    {
        kategorie = 'Waffen und Drogen',
        delikte = {
            { id = 'W01', name = 'Führen einer Waffe ohne Lizenz',               geld = 3000,  haft = 10 },
            { id = 'W02', name = 'Illegaler Waffenbesitz',                       geld = 5000,  haft = 20 },
            { id = 'W03', name = 'Schusswaffengebrauch in der Öffentlichkeit',   geld = 6000,  haft = 25 },
            { id = 'D01', name = 'Besitz geringer Mengen Drogen',                 geld = 1000,  haft = 0 },
            { id = 'D02', name = 'Besitz großer Mengen Drogen',                  geld = 8000,  haft = 30 },
            { id = 'D03', name = 'Drogenhandel',                                 geld = 12000, haft = 45 },
        },
    },
}
