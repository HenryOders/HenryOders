"""Schreibt CodeWalker-XML fuer GTA V (gen8): Drawable (.ydr.xml), Kollision (.ybn.xml), Texturen (.ytd.xml),
MapTypes mit MLO (.ytyp.xml) und MapData (.ymap.xml). Reines Python, keine Abhaengigkeit von Blender.

Die Dateien werden danach mit CodeWalker.Core (cwkonverter) in die Binaerformate umgewandelt."""
import math
from xml.sax.saxutils import escape

import numpy as np

# Kollisionsmaterialien (Index in materials.dat)
MATERIAL = {
    'DEFAULT': 0, 'CONCRETE': 1, 'TARMAC': 4, 'BRICK': 13, 'PAVING_SLAB': 15, 'METAL_SOLID_SMALL': 55,
    'METAL_SOLID_MEDIUM': 56, 'WOOD_SOLID_MEDIUM': 70, 'CERAMIC': 81, 'ROOF_FELT': 83, 'PLASTIC_HOLLOW': 87,
    'LINOLEUM': 95, 'CARPET_SOLID': 97, 'PLASTER_SOLID': 101, 'GLASS_SHOOT_THROUGH': 112,
}

FLAGS_TYP = 'MAP_WEAPON, MAP_DYNAMIC, MAP_ANIMAL, MAP_COVER, MAP_VEHICLE'
FLAGS_KOLLIDIERT_MIT = ('VEHICLE_NOT_BVH, VEHICLE_BVH, PED, RAGDOLL, ANIMAL, ANIMAL_RAGDOLL, OBJECT, PLANT, PROJECTILE, '
                        'EXPLOSION, FORKLIFT_FORKS, TEST_WEAPON, TEST_CAMERA, TEST_AI, TEST_SCRIPT, TEST_VEHICLE_WHEEL, GLASS')


def fz(x):
    """Zahl kurz und ohne Exponent (CodeWalker liest Punkt als Dezimaltrenner)."""
    x = float(x)
    if abs(x) < 1e-7:
        return '0'
    s = f'{x:.6f}'.rstrip('0').rstrip('.')
    return s if s not in ('-0', '') else '0'


class X:
    def __init__(self):
        self.z = ['<?xml version="1.0" encoding="UTF-8"?>']
        self.t = 0

    def _l(self, s):
        self.z.append(' ' * self.t + s)

    def auf(self, tag, attr=''):
        self._l(f'<{tag}{attr}>')
        self.t += 1

    def zu(self, tag):
        self.t -= 1
        self._l(f'</{tag}>')

    def leer(self, tag, attr=''):
        self._l(f'<{tag}{attr} />')

    def wert(self, tag, v):
        self.leer(tag, f' value="{v}"')

    def text(self, tag, t):
        t = '' if t is None else str(t)
        if t == '':
            self.leer(tag)
        else:
            self._l(f'<{tag}>{escape(t)}</{tag}>')

    def vek(self, tag, v, w=None):
        a = f' x="{fz(v[0])}" y="{fz(v[1])}" z="{fz(v[2])}"'
        if w is not None:
            a += f' w="{fz(w)}"'
        self.leer(tag, a)

    def quat(self, tag, q):
        self.leer(tag, f' x="{fz(q[0])}" y="{fz(q[1])}" z="{fz(q[2])}" w="{fz(q[3])}"')

    def roh(self, zeilen):
        for s in zeilen:
            self._l(s)

    def speichern(self, pfad):
        with open(pfad, 'w', encoding='utf-8') as d:
            d.write('\n'.join(self.z) + '\n')


# ---------------------------------------------------------------------------------------------------- Drawable
SHADER_PARAMETER = {
    'default.sps': [
        ('DiffuseSampler', 'Texture', None),
        ('matMaterialColorScale', 'Vector', (1, 0, 0, 1)),
        ('HardAlphaBlend', 'Vector', (1, 0, 0, 0)),
        ('useTessellation', 'Vector', (0, 0, 0, 0)),
        ('wetnessMultiplier', 'Vector', (1, 0, 0, 0)),
        ('globalAnimUV1', 'Vector', (0, 1, 0, 0)),
        ('globalAnimUV0', 'Vector', (1, 0, 0, 0)),
    ],
    'emissive.sps': [
        ('DiffuseSampler', 'Texture', None),
        ('matMaterialColorScale', 'Vector', (1, 0, 0, 1)),
        ('HardAlphaBlend', 'Vector', (1, 0, 0, 0)),
        ('useTessellation', 'Vector', (0, 0, 0, 0)),
        ('emissiveMultiplier', 'Vector', (1, 0, 0, 0)),
        ('globalAnimUV1', 'Vector', (0, 1, 0, 0)),
        ('globalAnimUV0', 'Vector', (1, 0, 0, 0)),
    ],
}


def drawable_schreiben(pfad, name, geometrien, shader, lichter=(), lod_dist=9998, kollision=None):
    """geometrien: Liste von dict(shader=Index, pos (N,3), nor (N,3), uv (N,2), farbe (N,4) uint8, idx (M,) int)
    shader: Liste von dict(datei='default.sps', textur='name', emissiv=Faktor)
    Jede Geometrie darf hoechstens 65535 Ecken haben."""
    alle = np.concatenate([g['pos'] for g in geometrien])
    bmin, bmax = alle.min(0), alle.max(0)
    mitte = (bmin + bmax) / 2
    radius = float(np.linalg.norm(alle - mitte, axis=1).max())

    x = X()
    x.auf('Drawable')
    x.text('Name', name)
    x.vek('BoundingSphereCenter', mitte)
    x.wert('BoundingSphereRadius', fz(radius))
    x.vek('BoundingBoxMin', bmin)
    x.vek('BoundingBoxMax', bmax)
    for stufe in ('High', 'Med', 'Low', 'Vlow'):
        x.wert('LodDist' + stufe, fz(lod_dist))
    x.wert('FlagsHigh', 1)
    for stufe in ('Med', 'Low', 'Vlow'):
        x.wert('Flags' + stufe, 0)

    x.auf('ShaderGroup')
    x.auf('Shaders')
    for s in shader:
        datei = s['datei']
        x.auf('Item')
        x.text('Name', datei.replace('.sps', ''))
        x.text('FileName', datei)
        x.wert('RenderBucket', 0)
        x.auf('Parameters')
        for pname, ptyp, standard in SHADER_PARAMETER[datei]:
            if ptyp == 'Texture':
                x.auf(f'Item name="{pname}" type="Texture"')
                x.text('Name', s['textur'])
                x.zu('Item')
            else:
                v = list(standard)
                if pname == 'emissiveMultiplier':
                    v[0] = s.get('emissiv', 1.0)
                x.leer('Item', f' name="{pname}" type="Vector" x="{fz(v[0])}" y="{fz(v[1])}" z="{fz(v[2])}" w="{fz(v[3])}"')
        x.zu('Parameters')
        x.zu('Item')
    x.zu('Shaders')
    x.zu('ShaderGroup')

    x.auf('DrawableModelsHigh')
    x.auf('Item')
    x.wert('RenderMask', 255)
    x.wert('Flags', 0)
    x.wert('HasSkin', 0)
    x.wert('BoneIndex', 0)
    x.wert('Unknown1', 0)
    x.auf('Geometries')
    for g in geometrien:
        n = len(g['pos'])
        assert n <= 65535, f'{name}: zu viele Ecken in einer Geometrie ({n})'
        gmin, gmax = g['pos'].min(0), g['pos'].max(0)
        x.auf('Item')
        x.wert('ShaderIndex', g['shader'])
        x.vek('BoundingBoxMin', gmin, gmin[0])
        x.vek('BoundingBoxMax', gmax, gmax[0])
        x.auf('VertexBuffer')
        x.wert('Flags', 0)
        x.auf('Layout type="GTAV1"')
        for k in ('Position', 'Normal', 'Colour0', 'TexCoord0'):
            x.leer(k)
        x.zu('Layout')
        x.auf('Data')
        p, nn, c, uv = g['pos'], g['nor'], g['farbe'], g['uv']
        x.roh([f'{fz(p[i,0])} {fz(p[i,1])} {fz(p[i,2])}   {fz(nn[i,0])} {fz(nn[i,1])} {fz(nn[i,2])}   '
               f'{c[i,0]} {c[i,1]} {c[i,2]} {c[i,3]}   {fz(uv[i,0])} {fz(1.0 - uv[i,1])}' for i in range(n)])
        x.zu('Data')
        x.zu('VertexBuffer')
        x.auf('IndexBuffer')
        x.auf('Data')
        idx = g['idx']
        x.roh([' '.join(str(int(v)) for v in idx[i:i + 24]) for i in range(0, len(idx), 24)])
        x.zu('Data')
        x.zu('IndexBuffer')
        x.zu('Item')
    x.zu('Geometries')
    x.zu('Item')
    x.zu('DrawableModelsHigh')

    if kollision:
        bounds_xml(x, kollision)
    if lichter:
        x.auf('Lights')
        for li in lichter:
            licht_schreiben(x, li)
        x.zu('Lights')
    else:
        x.leer('Lights')
    x.zu('Drawable')
    x.speichern(pfad)
    return bmin, bmax, mitte, radius


def licht_schreiben(x, li):
    """li: dict(pos, farbe (r,g,b 0-255), staerke, reichweite, exponent, typ='Point'|'Spot', richtung, kegel_innen, kegel_aussen,
    flags, zeit, corona)"""
    richtung = np.array(li.get('richtung', (0, 0, -1)), float)
    richtung = richtung / np.linalg.norm(richtung)
    hilfe = np.array((1.0, 0, 0)) if abs(richtung[0]) < 0.9 else np.array((0, 1.0, 0))
    tangente = np.cross(richtung, hilfe)
    tangente /= np.linalg.norm(tangente)
    r, g, b = li.get('farbe', (255, 244, 225))
    x.auf('Item')
    x.vek('Position', li['pos'])
    x.leer('Colour', f' r="{int(r)}" g="{int(g)}" b="{int(b)}"')
    x.wert('Flashiness', 0)
    x.wert('Intensity', fz(li.get('staerke', 3.0)))
    x.wert('Flags', int(li.get('flags', 0)))
    x.wert('BoneId', 0)
    x.text('Type', li.get('typ', 'Point'))
    x.wert('GroupId', 0)
    x.wert('TimeFlags', int(li.get('zeit', 0xFFFFFF)))
    x.wert('Falloff', fz(li.get('reichweite', 7.0)))
    x.wert('FalloffExponent', fz(li.get('exponent', 8.0)))
    x.vek('CullingPlaneNormal', (0, 0, -1))
    x.wert('CullingPlaneOffset', 0)
    x.wert('Unknown45', 0)
    x.wert('Unknown46', 0)
    x.wert('VolumeIntensity', 1)
    x.wert('VolumeSizeScale', 1)
    x.leer('VolumeOuterColour', ' r="255" g="255" b="255"')
    x.wert('LightHash', 0)
    x.wert('VolumeOuterIntensity', 1)
    x.wert('CoronaSize', fz(li.get('corona', 0.0)))
    x.wert('VolumeOuterExponent', 1)
    x.wert('LightFadeDistance', 0)
    x.wert('ShadowBlur', 0)
    x.wert('ShadowFadeDistance', 0)
    x.wert('SpecularFadeDistance', 0)
    x.wert('VolumetricFadeDistance', 0)
    x.wert('ShadowNearClip', '0.01')
    x.wert('CoronaIntensity', fz(li.get('corona_staerke', 1.0)))
    x.wert('CoronaZBias', '0.1')
    x.vek('Direction', richtung)
    x.vek('Tangent', tangente)
    spot = li.get('typ', 'Point') == 'Spot'
    x.wert('ConeInnerAngle', fz(li.get('kegel_innen', 5.0) if spot else 0))
    x.wert('ConeOuterAngle', fz(li.get('kegel_aussen', 60.0) if spot else 0))
    x.vek('Extent', (1, 1, 1))
    x.leer('ProjectedTextureHash')
    x.zu('Item')


# ---------------------------------------------------------------------------------------------------- Kollision
def kollision_schreiben(pfad, teile):
    """Eigenstaendige Kollisionsdatei (.ybn.xml). teile: siehe bounds_xml."""
    x = X()
    x.auf('BoundsFile')
    ergebnis = bounds_xml(x, teile)
    x.zu('BoundsFile')
    x.speichern(pfad)
    return ergebnis


def bounds_xml(x, teile):
    """Schreibt <Bounds type="Composite"> mit einer BVH-Geometrie in den XML-Baustein x.
    teile: Liste von dict(pos (N,3), dreiecke (M,3), material (M,) Materialname, raum (M,) Raum-ID)."""
    pos = np.concatenate([t['pos'] for t in teile])
    tri, mat_name, raum = [], [], []
    versatz = 0
    for t in teile:
        tri.append(t['dreiecke'] + versatz)
        mat_name += list(t['material'])
        raum += list(t['raum'])
        versatz += len(t['pos'])
    tri = np.concatenate(tri)
    # gleiche Ecken zusammenlegen (spart Platz, CodeWalker baut die Kanten selbst)
    gerundet = np.round(pos, 4)
    eindeutig, rueck = np.unique(gerundet, axis=0, return_inverse=True)
    tri = rueck.reshape(-1)[tri]
    gueltig = (tri[:, 0] != tri[:, 1]) & (tri[:, 1] != tri[:, 2]) & (tri[:, 0] != tri[:, 2])
    tri = tri[gueltig]
    mat_name = [m for m, g in zip(mat_name, gueltig) if g]
    raum = [r for r, g in zip(raum, gueltig) if g]

    schluessel = sorted(set(zip(mat_name, raum)))
    mat_index = {k: i for i, k in enumerate(schluessel)}
    bmin, bmax = eindeutig.min(0), eindeutig.max(0)
    mitte = (bmin + bmax) / 2
    radius = float(np.linalg.norm(eindeutig - mitte, axis=1).max())
    volumen = float(np.prod(np.maximum(bmax - bmin, 0.01)))

    def basis(x, rand):
        x.vek('BoxMin', bmin)
        x.vek('BoxMax', bmax)
        x.vek('BoxCenter', mitte)
        x.vek('SphereCenter', mitte)
        x.wert('SphereRadius', fz(radius))
        x.wert('Margin', fz(rand))
        x.wert('Volume', fz(volumen))
        x.vek('Inertia', (1, 1, 1))
        x.wert('MaterialIndex', 0)
        x.wert('MaterialColourIndex', 0)
        x.wert('ProceduralID', 0)
        x.wert('RoomID', 0)
        x.wert('PedDensity', 0)
        x.wert('UnkFlags', 0)
        x.wert('PolyFlags', 0)
        x.wert('UnkType', 1)

    x.auf('Bounds type="Composite"')
    basis(x, 0.04)
    x.auf('Children')
    x.auf('Item type="GeometryBVH"')
    basis(x, 0.005)
    x.auf('CompositeTransform')
    x.roh(['1 0 0 0', '0 1 0 0', '0 0 1 0', '0 0 0 1'])
    x.zu('CompositeTransform')
    x.text('CompositeFlags1', FLAGS_TYP)
    x.text('CompositeFlags2', FLAGS_KOLLIDIERT_MIT)
    x.vek('GeometryCenter', mitte)
    x.wert('UnkFloat1', 0)
    x.wert('UnkFloat2', 0)
    x.auf('Materials')
    for name, r in schluessel:
        x.auf('Item')
        x.wert('Type', MATERIAL[name])
        x.wert('ProceduralID', 0)
        x.wert('RoomID', int(r))
        x.wert('PedDensity', 0)
        x.text('Flags', 'NONE')
        x.wert('MaterialColourIndex', 0)
        x.wert('Unk', 0)
        x.zu('Item')
    x.zu('Materials')
    x.auf('Vertices')
    x.roh([f'{fz(v[0])}, {fz(v[1])}, {fz(v[2])}' for v in eindeutig])
    x.zu('Vertices')
    x.auf('Polygons')
    x.roh([f'<Triangle m="{mat_index[(m, r)]}" v1="{a}" v2="{b}" v3="{c}" f1="0" f2="0" f3="0" />'
           for (a, b, c), m, r in zip(tri, mat_name, raum)])
    x.zu('Polygons')
    x.zu('Item')
    x.zu('Children')
    x.zu('Bounds')
    return len(tri), len(eindeutig)


# ---------------------------------------------------------------------------------------------------- Texturen
def texturen_schreiben(pfad, texturen):
    """texturen: Liste von dict(name, breite, hoehe, mips, format ('D3DFMT_DXT1' | 'D3DFMT_DXT5'), datei)"""
    x = X()
    x.auf('TextureDictionary')
    for t in texturen:
        x.auf('Item')
        x.text('Name', t['name'])
        x.wert('Unk32', 128)
        x.text('Usage', 'DIFFUSE')
        x.text('UsageFlags', 'UNK24')
        x.wert('ExtraFlags', 0)
        x.wert('Width', t['breite'])
        x.wert('Height', t['hoehe'])
        x.wert('MipLevels', t['mips'])
        x.text('Format', t['format'])
        x.text('FileName', t['datei'])
        x.zu('Item')
    x.zu('TextureDictionary')
    x.speichern(pfad)


# ---------------------------------------------------------------------------------------------------- MapTypes (ytyp)
def _basis_archetyp(x, a):
    x.wert('lodDist', fz(a['lod']))
    x.wert('flags', a.get('flags', 32))
    x.wert('specialAttribute', 0)
    x.vek('bbMin', a['bmin'])
    x.vek('bbMax', a['bmax'])
    x.vek('bsCentre', a['mitte'])
    x.wert('bsRadius', fz(a['radius']))
    x.wert('hdTextureDist', fz(a.get('hd_textur', 100)))
    x.text('name', a['name'])
    x.text('textureDictionary', a.get('txd', ''))
    x.leer('clipDictionary')
    x.leer('drawableDictionary')
    x.text('physicsDictionary', a.get('physik', ''))
    x.text('assetType', 'ASSET_TYPE_DRAWABLE' if a.get('typ') != 'mlo' else 'ASSET_TYPE_ASSETLESS')
    x.text('assetName', a['name'] if a.get('typ') != 'mlo' else a['name'])
    x.leer('extensions')


def _entity(x, e, mlo_instanz=False):
    x.auf('Item type="CMloInstanceDef"' if mlo_instanz else 'Item type="CEntityDef"')
    x.text('archetypeName', e['archetyp'])
    x.wert('flags', e.get('flags', 32))
    x.wert('guid', e.get('guid', 0))
    x.vek('position', e.get('pos', (0, 0, 0)))
    x.quat('rotation', e.get('rot', (0, 0, 0, 1)))
    x.wert('scaleXY', 1)
    x.wert('scaleZ', 1)
    x.wert('parentIndex', -1)
    x.wert('lodDist', fz(e.get('lod', 100)))
    x.wert('childLodDist', 0)
    x.text('lodLevel', e.get('lod_stufe', 'LODTYPES_DEPTH_ORPHANHD'))
    x.wert('numChildren', 0)
    x.text('priorityLevel', 'PRI_REQUIRED')
    x.leer('extensions')
    x.wert('ambientOcclusionMultiplier', 255)
    x.wert('artificialAmbientOcclusion', 255)
    x.wert('tintValue', 0)
    if mlo_instanz:
        x.wert('groupId', 0)
        x.wert('floorId', 0)
        x.leer('defaultEntitySets')
        x.wert('numExitPortals', e.get('ausgaenge', 1))
        x.wert('MLOInstflags', 0)
    x.zu('Item')


def maptypes_schreiben(pfad, name, archetypen, mlo):
    """archetypen: Liste von dict(name, lod, bmin, bmax, mitte, radius, txd, flags)
    mlo: dict(name, lod, bmin, bmax, mitte, radius, entities [dict(archetyp, pos, lod)], raeume [dict(name, bmin, bmax, objekte [Index],
         flags, tcm)], portale [dict(von, nach, ecken [4x3], flags, objekte [])])"""
    x = X()
    x.auf('CMapTypes')
    x.leer('extensions')
    x.auf('archetypes')
    for a in archetypen:
        x.auf('Item type="CBaseArchetypeDef"')
        _basis_archetyp(x, a)
        x.zu('Item')
    if mlo:
        x.auf('Item type="CMloArchetypeDef"')
        _basis_archetyp(x, dict(mlo, typ='mlo', flags=mlo.get('flags', 0)))
        x.wert('mloFlags', 0)
        x.auf('entities')
        for e in mlo['entities']:
            _entity(x, e)
        x.zu('entities')
        x.auf('rooms itemType="CMloRoomDef"')
        for r in mlo['raeume']:
            x.auf('Item')
            x.text('name', r['name'])
            x.vek('bbMin', r['bmin'])
            x.vek('bbMax', r['bmax'])
            x.wert('blend', 1)
            x.text('timecycleName', r.get('tcm', ''))
            x.leer('secondaryTimecycleName')
            x.wert('flags', r.get('flags', 0))
            x.wert('portalCount', r['portale'])
            x.wert('floorId', 0)
            x.wert('exteriorVisibiltyDepth', -1)
            x.text('attachedObjects', ' '.join(str(i) for i in r['objekte']))
            x.zu('Item')
        x.zu('rooms')
        x.auf('portals itemType="CMloPortalDef"')
        for p in mlo['portale']:
            x.auf('Item')
            x.wert('roomFrom', p['von'])
            x.wert('roomTo', p['nach'])
            x.wert('flags', p.get('flags', 0))
            x.wert('mirrorPriority', 0)
            x.wert('opacity', 0)
            x.wert('audioOcclusion', 0)
            x.auf('corners itemType="rage__fvector3"')
            for c in p['ecken']:
                x.text('Item', f'{fz(c[0])}, {fz(c[1])}, {fz(c[2])}')
            x.zu('corners')
            x.text('attachedObjects', ' '.join(str(i) for i in p.get('objekte', [])))
            x.zu('Item')
        x.zu('portals')
        x.leer('entitySets itemType="CMloEntitySet"')
        x.leer('timeCycleModifiers itemType="CMloTimeCycleModifier"')
        x.zu('Item')
    x.zu('archetypes')
    x.text('name', name)
    x.leer('dependencies')
    x.leer('compositeEntityTypes itemType="CCompositeEntityType"')
    x.zu('CMapTypes')
    x.speichern(pfad)


# ---------------------------------------------------------------------------------------------------- MapData (ymap)
def quat_um_z(grad):
    h = math.radians(grad) / 2
    return (0.0, 0.0, math.sin(h), math.cos(h))


def mapdata_schreiben(pfad, name, entities, mlo_instanzen, extents, content_flags=None):
    """entities / mlo_instanzen: dict(archetyp, pos, rot, lod, flags, guid, ausgaenge)
    extents: (streaming_min, streaming_max, entities_min, entities_max)"""
    smin, smax, emin, emax = extents
    x = X()
    x.auf('CMapData')
    x.text('name', name)
    x.leer('parent')
    x.wert('flags', 0)
    x.wert('contentFlags', content_flags if content_flags is not None else (1 if entities else 0) | (8 if mlo_instanzen else 0))
    x.vek('streamingExtentsMin', smin)
    x.vek('streamingExtentsMax', smax)
    x.vek('entitiesExtentsMin', emin)
    x.vek('entitiesExtentsMax', emax)
    x.auf('entities')
    for e in entities:
        _entity(x, e)
    for e in mlo_instanzen:
        _entity(x, e, mlo_instanz=True)
    x.zu('entities')
    x.leer('containerLods itemType="rage__fwContainerLodDef"')
    x.leer('boxOccluders itemType="BoxOccluder"')
    x.leer('occludeModels itemType="OccludeModel"')
    x.leer('physicsDictionaries')
    x.auf('instancedData')
    x.leer('ImapLink')
    x.leer('PropInstanceList itemType="rage__fwPropInstanceListDef"')
    x.leer('GrassInstanceList itemType="rage__fwGrassInstanceListDef"')
    x.zu('instancedData')
    x.leer('timeCycleModifiers itemType="CTimeCycleModifier"')
    x.leer('carGenerators itemType="CCarGen"')
    x.auf('LODLightsSOA')
    x.leer('direction itemType="FloatXYZ"')
    for t in ('falloff', 'falloffExponent', 'timeAndStateFlags', 'hash', 'coneInnerAngle', 'coneOuterAngleOrCapExt', 'coronaIntensity'):
        x.leer(t)
    x.zu('LODLightsSOA')
    x.auf('DistantLODLightsSOA')
    x.leer('position itemType="FloatXYZ"')
    x.leer('RGBI')
    x.wert('numStreetLights', 0)
    x.wert('category', 0)
    x.zu('DistantLODLightsSOA')
    x.auf('block')
    x.wert('version', 0)
    x.wert('flags', 0)
    x.leer('name')
    x.leer('exportedBy')
    x.leer('owner')
    x.leer('time')
    x.zu('block')
    x.zu('CMapData')
    x.speichern(pfad)


# ---------------------------------------------------------------------------------------------------- Manifest (_manifest.ymf)
def manifest_schreiben(pfad, mlo_name, milo_ymap, ytyp_name, bounds_namen):
    """_manifest.ymf (PSO) eines Innenraums: ymap/ytyp-Abhaengigkeiten (INTERIOR_DATA) und die Kollisionsdateien des Innenraums.
    Ohne diese Anmeldung stuerzt das Spiel einige Sekunden nach dem Laden des Innenraums ab (GTA5_b3889.exe+93AFD7)."""
    x = X()
    x.auf('CPackFileMetaData')
    x.leer('MapDataGroups', ' itemType="CMapDataGroup"')
    x.leer('HDTxdBindingArray', ' itemType="CHDTxdAssetBinding"')
    x.leer('imapDependencies', ' itemType="CImapDependency"')
    x.auf('imapDependencies_2 itemType="CImapDependencies"')
    x.auf('Item')
    x.text('imapName', milo_ymap)
    x.text('manifestFlags', 'INTERIOR_DATA')
    x.auf('itypDepArray')
    x.text('Item', ytyp_name)
    x.zu('itypDepArray')
    x.zu('Item')
    x.zu('imapDependencies_2')
    x.auf('itypDependencies_2 itemType="CItypDependencies"')
    x.auf('Item')
    x.text('itypName', ytyp_name)
    x.text('manifestFlags', 'INTERIOR_DATA')
    x.leer('itypDepArray')
    x.zu('Item')
    x.zu('itypDependencies_2')
    x.auf('Interiors itemType="CInteriorBoundsFiles"')
    x.auf('Item')
    x.text('Name', mlo_name)
    x.auf('Bounds')
    for b in bounds_namen:
        x.text('Item', b)
    x.zu('Bounds')
    x.zu('Item')
    x.zu('Interiors')
    x.zu('CPackFileMetaData')
    x.speichern(pfad)
