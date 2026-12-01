fx_version 'cerulean'
game 'gta5'
lua54 'yes'

name 'polizei_tablet'
description 'Polizei-Tablet (MDT) für ESX: Personen, Fahrzeuge, Haftbefehle, Fahndungen, Berichte, Bußgelder, Leitstelle, Kennzeichen-Scanner, Dienst und Personal'
version '2.0.0'

shared_scripts {
    'config.lua',
    'standard.lua',
}
client_script 'client/main.lua'
server_scripts {
    '@oxmysql/lib/MySQL.lua',
    'server/main.lua',
}

ui_page 'html/index.html'
files {
    'html/index.html',
    'html/style.css',
    'html/app.js',
    'html/schrift/*.woff2',
}

dependencies {
    'es_extended',
    'oxmysql',
}
