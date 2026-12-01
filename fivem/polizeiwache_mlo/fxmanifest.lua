fx_version 'cerulean'
game 'gta5'
lua54 'yes'

name 'polizeiwache_mlo'
description 'Freistehende Polizeiwache mit begehbarem Innenraum (MLO): Empfang, Büro, Besprechung, Flur, Umkleide, Verhör, Zellen, Asservaten'
version '1.0.0'

this_is_a_map 'yes'

-- Alles im Ordner stream/ wird automatisch geladen (Modelle, Texturen, Kollision, Karte).
-- Die Typ-Datei muss zusätzlich angemeldet werden, damit das MLO (Innenraum) erkannt wird.
data_file 'DLC_ITYP_REQUEST' 'stream/pwache_typen.ytyp'

client_script 'client.lua'
