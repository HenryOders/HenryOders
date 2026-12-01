"""Vorschaubilder der Polizeiwache mit Blender (Cycles). Liest vorschau.npz/json aus wache.py.
Aufruf: python vorschau.py [ansicht ...]   (ohne Angabe: alle Ansichten)"""
import json
import math
import os
import sys

import bpy  # noqa: I001
import numpy as np
from mathutils import Vector

HIER = os.path.dirname(os.path.abspath(__file__))
D = np.load(os.path.join(HIER, 'vorschau.npz'))
J = json.load(open(os.path.join(HIER, 'vorschau.json'), encoding='utf-8'))
AUS = os.path.join(HIER, 'bilder')
os.makedirs(AUS, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
SZ = bpy.context.scene
SZ.render.engine = 'CYCLES'
SZ.cycles.device = 'CPU'
SZ.cycles.samples = 36
SZ.cycles.use_denoising = True
try:
    SZ.cycles.denoiser = 'OPENIMAGEDENOISE'
except TypeError:
    pass
SZ.cycles.max_bounces = 6
SZ.render.resolution_x, SZ.render.resolution_y = 1280, 720
SZ.render.resolution_percentage = 100
SZ.view_settings.view_transform = 'AgX'
SZ.view_settings.look = 'AgX - Medium High Contrast'

MATS = {}


def material(name):
    if name in MATS:
        return MATS[name]
    info = J['mat'][name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    aus = nt.nodes.new('ShaderNodeOutputMaterial')
    bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled')
    tex = nt.nodes.new('ShaderNodeTexImage')
    tex.image = bpy.data.images.load(os.path.join(HIER, 'png', 'pwache_' + info['t'] + '.png'), check_existing=True)
    nt.links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = 0.08 if info['t'] == 'glas' else 0.35 if name in ('edelstahl', 'metall') else 0.65
    if name in ('edelstahl', 'metall'):
        bsdf.inputs['Metallic'].default_value = 0.7
    if info['e']:
        nt.links.new(tex.outputs['Color'], bsdf.inputs['Emission Color'])
        bsdf.inputs['Emission Strength'].default_value = info['e'] * 2.5
    nt.links.new(bsdf.outputs['BSDF'], aus.inputs['Surface'])
    MATS[name] = m
    return m


OBJEKTE = {}      # (teil, ebene) -> [Objekte]
for key in sorted(D.files):
    if not key.endswith('|pos'):
        continue
    stamm = key[:-4]
    teil, mat, ebene = stamm.split('|')
    pos, idx, uv = D[key], D[stamm + '|idx'].reshape(-1, 3), D[stamm + '|uv']
    me = bpy.data.meshes.new(stamm)
    me.from_pydata(pos.tolist(), [], idx.tolist())
    schicht = me.uv_layers.new(name='UV')
    ecken = np.zeros(len(me.loops), np.int64)
    me.loops.foreach_get('vertex_index', ecken)
    schicht.data.foreach_set('uv', uv[ecken].ravel())
    me.materials.append(material(mat))
    ob = bpy.data.objects.new(stamm, me)
    SZ.collection.objects.link(ob)
    OBJEKTE.setdefault((teil, ebene), []).append(ob)

LICHTER = {}
for key in D.files:
    if not key.endswith('|lichter'):
        continue
    teil = key.split('|')[0]
    for x, y, z, r, g, b, staerke, reichweite in D[key]:
        ld = bpy.data.lights.new('licht', 'POINT')
        ld.energy = float(staerke) * 32
        ld.color = (r / 255, g / 255, b / 255)
        ld.shadow_soft_size = 0.2
        lo = bpy.data.objects.new('licht', ld)
        lo.location = (float(x), float(y), float(z))
        SZ.collection.objects.link(lo)
        LICHTER.setdefault(teil, []).append(lo)


def flaeche(name, a, b, z, farbe, rau=0.9):
    me = bpy.data.meshes.new(name)
    me.from_pydata([(a[0], a[1], z), (b[0], a[1], z), (b[0], b[1], z), (a[0], b[1], z)], [], [(0, 1, 2, 3)])
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*farbe, 1)
    m.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = rau
    me.materials.append(m)
    ob = bpy.data.objects.new(name, me)
    SZ.collection.objects.link(ob)
    return ob


UMGEBUNG = [flaeche('wiese', (-120, -120), (120, 120), -0.012, (0.09, 0.13, 0.05)),
            flaeche('strasse', (-120, -27), (120, -15.0), -0.006, (0.035, 0.035, 0.037), 0.75),
            flaeche('gehweg', (-120, -15.0), (120, -14.95), -0.004, (0.3, 0.3, 0.3))]
for i in range(-12, 13):
    UMGEBUNG.append(flaeche(f'markierung{i}', (i * 9.0, -21.1), (i * 9.0 + 4.5, -20.9), -0.004, (0.8, 0.8, 0.78), 0.6))

SONNE_D = bpy.data.lights.new('sonne', 'SUN')
SONNE_D.energy = 4.2
SONNE_D.angle = math.radians(1.5)
SONNE = bpy.data.objects.new('sonne', SONNE_D)
SONNE.rotation_euler = (math.radians(48), 0, math.radians(-50))
SZ.collection.objects.link(SONNE)

WELT = bpy.data.worlds.new('welt')
WELT.use_nodes = True
SZ.world = WELT
HG = WELT.node_tree.nodes['Background']


def sichtbar(teil=None, ebene=None, an=True):
    for (t, e), obs in OBJEKTE.items():
        if (teil is None or t == teil) and (ebene is None or e == ebene):
            for ob in obs:
                ob.hide_render = not an


def lichter(teil=None, an=True):
    for t, obs in LICHTER.items():
        if teil is None or t == teil:
            for ob in obs:
                ob.hide_render = not an


def kamera(pos, ziel, linse=24.0):
    cd = bpy.data.cameras.new('kamera')
    cd.lens = linse
    cd.clip_start = 0.05
    cd.clip_end = 600
    co = bpy.data.objects.new('kamera', cd)
    SZ.collection.objects.link(co)
    co.location = pos
    co.rotation_euler = (Vector(ziel) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
    SZ.camera = co


def tag():
    HG.inputs['Color'].default_value = (0.42, 0.58, 0.85, 1)
    HG.inputs['Strength'].default_value = 1.0
    SONNE.hide_render = False
    for ob in UMGEBUNG:
        ob.hide_render = False


def nacht():
    HG.inputs['Color'].default_value = (0.012, 0.018, 0.04, 1)
    HG.inputs['Strength'].default_value = 1.0
    SONNE.hide_render = True
    for ob in UMGEBUNG:
        ob.hide_render = False


def innen():
    HG.inputs['Color'].default_value = (0.5, 0.5, 0.5, 1)
    HG.inputs['Strength'].default_value = 0.03
    SONNE.hide_render = True
    for ob in UMGEBUNG:
        ob.hide_render = True


ANSICHTEN = {
    'aussen_tag': dict(modus=tag, kamera=((-21, -27.5, 2.3), (-6.5, -9.5, 2.6), 22)),
    'aussen_nacht': dict(modus=nacht, kamera=((-21, -27.5, 2.3), (-6.5, -9.5, 2.6), 22)),
    'luftbild': dict(modus=tag, kamera=((36, -48, 34), (0, -1, 0), 32)),
    'grundriss': dict(modus=tag, kamera=((0, -26, 44), (0, -1.2, 0), 30), ohne_decke=True),
    'empfang': dict(modus=innen, kamera=((-10.6, -9.35, 1.7), (-10.6, -2.0, 1.15), 14)),
    'buero': dict(modus=innen, kamera=((6.2, -9.1, 1.75), (-2.5, -3.8, 0.9), 17)),
    'flur': dict(modus=innen, kamera=((15.2, -0.25, 1.65), (-15, -0.25, 1.5), 20)),
    'zellen': dict(modus=innen, kamera=((6.3, 1.6, 1.7), (-1.5, 7.2, 1.2), 16)),
    'verhoer': dict(modus=innen, kamera=((-5.95, 1.5, 1.75), (-8.7, 6.4, 1.2), 17)),
    'asservaten': dict(modus=innen, kamera=((15.2, 1.55, 1.75), (9.0, 6.6, 1.0), 16)),
    'besprechung': dict(modus=innen, kamera=((7.6, -2.1, 1.75), (15.5, -6.2, 1.2), 18)),
    'umkleide': dict(modus=innen, kamera=((-10.5, 1.6, 1.7), (-15.2, 7.8, 1.0), 17)),
}

wahl = sys.argv[1:] or list(ANSICHTEN)
for name in wahl:
    a = ANSICHTEN[name]
    sichtbar(an=True)
    lichter(an=True)
    a['modus']()
    if a['modus'] is tag:
        lichter('pwache_aussen', an=False)
    if a.get('ohne_decke'):
        sichtbar(ebene='decke', an=False)
        sichtbar(teil='pwache_aussen', an=False)
        lichter(an=False)
    pos, ziel, linse = a['kamera']
    kamera(pos, ziel, linse)
    SZ.render.filepath = os.path.join(AUS, name + '.png')
    bpy.ops.render.render(write_still=True)
    print('gerendert', name, flush=True)
