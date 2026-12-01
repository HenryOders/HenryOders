// Wandelt CodeWalker-XML (Sollumz-Export) in GTA-V-Dateien um und liest fertige Dateien zur Kontrolle wieder ein.
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Xml;
using CodeWalker.GameFiles;

static class Programm
{
    static int Main(string[] args)
    {
        if (args.Length >= 3 && args[0] == "konvert") return Konvert(args[1], args[2]);
        if (args.Length >= 2 && args[0] == "pruefe") return Pruefe(args[1]);
        Console.WriteLine("Aufruf: konvert <xml-ordner> <ausgabe-ordner> | pruefe <ordner>");
        return 2;
    }

    static int Konvert(string ein, string aus)
    {
        Directory.CreateDirectory(aus);
        int fehler = 0;
        foreach (var pfad in Directory.GetFiles(ein, "*.xml").OrderBy(p => p))
        {
            var name = Path.GetFileName(pfad);
            var format = XmlMeta.GetXMLFormat(name.ToLowerInvariant(), out int kuerzen);
            var ziel = name.Substring(0, name.Length - kuerzen);
            var ohneXml = pfad.Substring(0, pfad.Length - kuerzen);
            var texturOrdner = Path.Combine(Path.GetDirectoryName(ohneXml), Path.GetFileNameWithoutExtension(ohneXml));
            try
            {
                var doc = new XmlDocument();
                doc.Load(pfad);
                var daten = XmlMeta.GetData(doc, format, texturOrdner);
                if (daten == null || daten.Length == 0) throw new Exception("keine Daten erzeugt");
                File.WriteAllBytes(Path.Combine(aus, ziel), daten);
                Console.WriteLine($"ok      {ziel,-34} {format,-5} {daten.Length,9:N0} Bytes");
            }
            catch (Exception e)
            {
                fehler++;
                Console.WriteLine($"FEHLER  {name}: {e.Message}");
            }
        }
        return fehler;
    }

    static int Pruefe(string ordner)
    {
        int fehler = 0;
        // Namen fuer die Anzeige bekannt machen (Dateinamen und optional namen.txt)
        foreach (var d in Directory.GetFiles(ordner)) JenkIndex.Ensure(Path.GetFileNameWithoutExtension(d));
        var namenDatei = Path.Combine(ordner, "namen.txt");
        if (File.Exists(namenDatei)) foreach (var n in File.ReadAllLines(namenDatei)) if (n.Trim() != "") JenkIndex.Ensure(n.Trim());
        foreach (var n in new[] { "default", "emissive", "limbo" }) JenkIndex.Ensure(n);
        foreach (var pfad in Directory.GetFiles(ordner).OrderBy(p => p))
        {
            var name = Path.GetFileName(pfad);
            var daten = File.ReadAllBytes(pfad);
            try
            {
                switch (Path.GetExtension(name).ToLowerInvariant())
                {
                    case ".ydr": Ydr(name, daten); break;
                    case ".ybn": Ybn(name, daten); break;
                    case ".ytyp": Ytyp(name, daten); break;
                    case ".ymap": Ymap(name, daten); break;
                    case ".ytd": Ytd(name, daten); break;
                    case ".ymf": Ymf(name, daten); break;
                    default: continue;
                }
            }
            catch (Exception e)
            {
                fehler++;
                Console.WriteLine($"FEHLER  {name}: {e.Message}");
            }
        }
        Console.WriteLine(fehler == 0 ? "Alle Dateien gelesen, keine Fehler." : $"{fehler} Dateien mit Fehlern.");
        return fehler;
    }

    static void Ydr(string name, byte[] daten)
    {
        var f = new YdrFile();
        f.Load(daten);
        var d = f.Drawable ?? throw new Exception("kein Drawable");
        var modelle = d.DrawableModels?.High ?? new DrawableModel[0];
        int geo = 0, vert = 0, dreiecke = 0;
        foreach (var m in modelle)
            foreach (var g in m.Geometries ?? new DrawableGeometry[0]) { geo++; vert += (int)g.VerticesCount; dreiecke += (int)g.IndicesCount / 3; }
        var shader = d.ShaderGroup?.Shaders?.data_items?.Select(s => s.Name.ToString()).Distinct() ?? new string[0];
        int texturen = d.ShaderGroup?.TextureDictionary?.Textures?.data_items?.Length ?? 0;
        int lichter = d.LightAttributes?.data_items?.Length ?? 0;
        var bb = $"{d.BoundingBoxMin.X:0.0},{d.BoundingBoxMin.Y:0.0},{d.BoundingBoxMin.Z:0.0} .. {d.BoundingBoxMax.X:0.0},{d.BoundingBoxMax.Y:0.0},{d.BoundingBoxMax.Z:0.0}";
        Console.WriteLine($"ydr     {name,-34} Geometrien {geo,3}  Ecken {vert,6}  Dreiecke {dreiecke,6}  Texturen {texturen,2}  Lichter {lichter,2}  Box {bb}");
        if (d.Bound != null)
        {
            var kinder = (d.Bound as BoundComposite)?.Children?.data_items;
            int poly = 0; var raeume = new SortedSet<int>();
            if (kinder != null) foreach (var k in kinder) if (k is BoundGeometry g) { poly += g.Polygons?.Length ?? 0; if (g.Materials != null) foreach (var m in g.Materials) raeume.Add(m.RoomId); }
            Console.WriteLine($"        Eingebettete Kollision: {d.Bound.Type}  Kinder {kinder?.Length ?? 0}  Polygone {poly}  Raum-IDs [{string.Join(",", raeume)}]");
        }
        Console.WriteLine($"        Shader: {string.Join(", ", shader)}");
    }

    static void Ybn(string name, byte[] daten)
    {
        var f = new YbnFile();
        f.Load(daten);
        var b = f.Bounds ?? throw new Exception("keine Bounds");
        int poly = 0;
        var raeume = new SortedSet<int>();
        var materialien = new SortedSet<string>();
        void Sammle(Bounds x)
        {
            if (x is BoundComposite c) { foreach (var k in c.Children?.data_items ?? new Bounds[0]) if (k != null) Sammle(k); }
            else if (x is BoundGeometry g)
            {
                poly += g.Polygons?.Length ?? 0;
                foreach (var m in g.Materials ?? new BoundMaterial_s[0]) { raeume.Add(m.RoomId); materialien.Add(m.Type.Index.ToString()); }
            }
        }
        Sammle(b);
        Console.WriteLine($"ybn     {name,-34} Typ {b.Type}  Polygone {poly}  Raum-IDs [{string.Join(",", raeume)}]  Materialien [{string.Join(",", materialien)}]");
    }

    static void Ytyp(string name, byte[] daten)
    {
        var f = new YtypFile();
        f.Load(daten);
        Console.WriteLine($"ytyp    {name,-34} Archetypen {f.AllArchetypes?.Length ?? 0}");
        foreach (var a in f.AllArchetypes ?? new Archetype[0])
        {
            if (a is MloArchetype mlo)
            {
                Console.WriteLine($"        MLO {a.Name}: Räume {mlo.rooms?.Length ?? 0}, Portale {mlo.portals?.Length ?? 0}, Objekte {mlo.entities?.Length ?? 0}, physicsDictionary {a._BaseArchetypeDef.physicsDictionary}");
                foreach (var r in mlo.rooms ?? new MCMloRoomDef[0])
                    Console.WriteLine($"          Raum {r.RoomName,-12} Objekte {r.AttachedObjects?.Length ?? 0}  Flags {r._Data.flags}  Timecycle {r._Data.timecycleName}  Box {r._Data.bbMin} .. {r._Data.bbMax}");
                foreach (var p in mlo.portals ?? new MCMloPortalDef[0])
                    Console.WriteLine($"          Portal {p._Data.roomFrom}->{p._Data.roomTo}  Flags {p._Data.flags}  Ecken {p.Corners?.Length ?? 0}");
            }
            else Console.WriteLine($"        Archetyp {a.Name} (lodDist {a._BaseArchetypeDef.lodDist})");
        }
    }

    static void Ymap(string name, byte[] daten)
    {
        var f = new YmapFile();
        f.Load(daten);
        Console.WriteLine($"ymap    {name,-34} Objekte {f.AllEntities?.Length ?? 0}  MLO-Instanzen {f.MloEntities?.Length ?? 0}  contentFlags {f._CMapData.contentFlags}");
        foreach (var e in f.AllEntities ?? new YmapEntityDef[0])
            Console.WriteLine($"        {e._CEntityDef.archetypeName} bei {e._CEntityDef.position}  lodDist {e._CEntityDef.lodDist}  flags {e._CEntityDef.flags}  {e._CEntityDef.lodLevel}{(e.IsMlo ? "  (MLO)" : "")}");
    }

    static void Ymf(string name, byte[] daten)
    {
        var f = new YmfFile();
        f.Load(daten, null);
        Console.WriteLine($"ymf     {name,-34} imapDependencies_2 {f.imapDependencies2?.Length ?? 0}  itypDependencies_2 {f.itypDependencies2?.Length ?? 0}  Interiors {f.Interiors?.Length ?? 0}");
        foreach (var d in f.imapDependencies2 ?? new YmfImapDependency2[0])
            Console.WriteLine($"        imap {d.Dep.imapName}  Flags {d.Dep.manifestFlags}  ityp [{string.Join(",", d.itypDepArray ?? new MetaHash[0])}]");
        foreach (var d in f.itypDependencies2 ?? new YmfItypDependency2[0])
            Console.WriteLine($"        ityp {d.Dep.itypName}  Flags {d.Dep.manifestFlags}");
        foreach (var i in f.Interiors ?? new YmfInterior[0])
            Console.WriteLine($"        Innenraum {i.Interior.Name}  Kollision [{string.Join(",", i.Bounds ?? new MetaHash[0])}]");
        if (Environment.GetEnvironmentVariable("YMF_XML") == "1") Console.WriteLine(PsoXml.GetXml(f.Pso));
    }

    static void Ytd(string name, byte[] daten)
    {
        var f = new YtdFile();
        f.Load(daten);
        Console.WriteLine($"ytd     {name,-34} Texturen {f.TextureDict?.Textures?.data_items?.Length ?? 0}");
        foreach (var t in f.TextureDict?.Textures?.data_items ?? new Texture[0])
            Console.WriteLine($"        {t.Name,-24} {t.Width}x{t.Height}  {t.Format}  Mipmaps {t.Levels}  Daten {t.Data?.FullData?.Length ?? 0:N0} Bytes");
    }
}
