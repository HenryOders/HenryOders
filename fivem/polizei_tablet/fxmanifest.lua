fx_version 'cerulean'
game 'gta5'
lua54 'yes'

name 'polizei_tablet'
description 'Polizei-Tablet (MDT) für ESX: Personen, Fahrzeuge, Haftbefehle, Fahndungen, Berichte, Bußgelder, Leitstelle'
version '1.0.0'

shared_script 'config.lua'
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
}

dependencies {
    'es_extended',
    'oxmysql',
}
