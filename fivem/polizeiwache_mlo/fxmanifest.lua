fx_version 'cerulean'
game 'gta5'
lua54 'yes'

name 'polizeiwache_mlo'
description 'Freistehende Polizeiwache mit begehbarem Innenraum (MLO): Empfang, Büro, Besprechung, Flur, Umkleide, Verhör, Zellen, Asservaten'
version '1.1.0'

this_is_a_map 'yes'

-- Alles im Ordner stream/ wird automatisch geladen: Modelle, Texturen, Kollision, beide Karten und
-- die _manifest.ymf (meldet pwache_mlo.ybn als Kollision des Innenraums an, sonst stürzt das Spiel ab).
-- Die Typ-Datei muss zusätzlich angemeldet werden, damit das MLO (Innenraum) erkannt wird.
files { 'stream/pwache_mlo.ytyp' }
data_file 'DLC_ITYP_REQUEST' 'stream/pwache_mlo.ytyp'

client_script 'client.lua'
