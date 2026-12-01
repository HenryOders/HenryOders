-- Hilfsbefehl zum Platzieren der Wache.
-- Stell dich auf die Stelle, an der die MITTE des Gebäudes stehen soll, und schau in die Richtung,
-- in die der Eingang zeigen soll (meist zur Straße). Dann /wachepos eingeben und die Zeile weitergeben.
-- Das Gebäude ist 32 x 20 m groß, davor liegt ein 5 m tiefer Vorplatz.

RegisterCommand('wachepos', function()
    local ped = PlayerPedId()
    local pos = GetEntityCoords(ped)
    local gefunden, boden = GetGroundZFor_3dCoord(pos.x, pos.y, pos.z + 1.0, false)
    local z = gefunden and boden or (pos.z - 1.0)
    local text = ('Wache: X %.2f  Y %.2f  Z %.2f  Blick %.1f'):format(pos.x, pos.y, z, GetEntityHeading(ped))
    print(text)
    TriggerEvent('chat:addMessage', { color = { 80, 140, 255 }, args = { 'Polizeiwache', text } })
end, false)
