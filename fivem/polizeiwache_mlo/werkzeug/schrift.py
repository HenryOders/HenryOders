"""Erzeugt mit Blender (Cycles) Schriftmasken fuer Schilder und Texturen sowie 3D-Buchstaben als Dreiecksnetz.
Ausgabe: schrift.npz  (Masken: float32 0..1, Netze: Ecken/Dreiecke)"""
import os

import bpy  # noqa: I001  (bpy muss vor bmesh geladen werden)
import bmesh
import numpy as np

HIER = os.path.dirname(os.path.abspath(__file__))
FETT = '/usr/share/fonts/opentype/inter/Inter-Bold.otf'
NORMAL = '/usr/share/fonts/opentype/inter/Inter-SemiBold.otf'

MASKEN = {
    'EMPFANG': FETT, 'BÜRO': FETT, 'BESPRECHUNG': FETT, 'UMKLEIDE': FETT, 'VERHÖR': FETT, 'ZELLEN': FETT,
    'ASSERVATEN': FETT, 'AUSGANG': FETT, 'ZELLE 1': FETT, 'ZELLE 2': FETT, 'ZELLE 3': FETT, 'POLIZEI': FETT,
    'Schützen und Helfen': NORMAL, 'WACHE': FETT, 'KEIN ZUTRITT': FETT, 'NUR PERSONAL': FETT,
    '150': NORMAL, '160': NORMAL, '170': NORMAL, '180': NORMAL, '190': NORMAL, '200': NORMAL,
}
NETZE = {'POLIZEI': (FETT, 0.06)}  # Text: (Schrift, Tiefe in Einheiten der Schrifthoehe)


def leeren():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def text_objekt(text, schrift, tiefe=0.0):
    kurve = bpy.data.curves.new('t', 'FONT')
    kurve.body = text
    kurve.font = bpy.data.fonts.load(schrift, check_existing=True)
    kurve.size = 1.0
    kurve.extrude = tiefe / 2
    kurve.resolution_u = 6
    kurve.align_x = 'LEFT'
    kurve.align_y = 'BOTTOM_BASELINE'
    ob = bpy.data.objects.new('t', kurve)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def als_netz(ob):
    bpy.context.view_layer.update()
    tiefe = ob.evaluated_get(bpy.context.evaluated_depsgraph_get())
    me = bpy.data.meshes.new_from_object(tiefe)
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-5)
    ecken = np.array([v.co[:] for v in bm.verts], np.float32)
    dreiecke = np.array([[v.index for v in f.verts] for f in bm.faces], np.int32)
    bm.free()
    return ecken, dreiecke


def maske_rendern(text, schrift, pixel_pro_einheit=160):
    leeren()
    sz = bpy.context.scene
    ob = text_objekt(text, schrift)
    bpy.context.view_layer.update()
    ecken, _ = als_netz(ob)
    xmin, ymin = ecken[:, 0].min(), min(ecken[:, 1].min(), -0.22)
    xmax, ymax = ecken[:, 0].max(), max(ecken[:, 1].max(), 0.75)
    rand = 0.08
    breite, hoehe = xmax - xmin + 2 * rand, ymax - ymin + 2 * rand
    kam_daten = bpy.data.cameras.new('k')
    kam_daten.type = 'ORTHO'
    kam_daten.ortho_scale = max(breite, hoehe)
    kam = bpy.data.objects.new('k', kam_daten)
    sz.collection.objects.link(kam)
    kam.location = ((xmin + xmax) / 2, (ymin + ymax) / 2, 5)
    sz.camera = kam
    sz.render.engine = 'CYCLES'
    sz.cycles.device = 'CPU'
    sz.cycles.samples = 24
    sz.cycles.use_denoising = False
    sz.cycles.filter_width = 1.2
    mat = bpy.data.materials.new('weiss')
    mat.use_nodes = True
    knoten = mat.node_tree.nodes
    knoten.clear()
    em = knoten.new('ShaderNodeEmission')
    em.inputs['Strength'].default_value = 1.0
    aus = knoten.new('ShaderNodeOutputMaterial')
    mat.node_tree.links.new(em.outputs[0], aus.inputs[0])
    ob.data.materials.append(mat)
    welt = bpy.data.worlds.new('w')
    welt.use_nodes = True
    welt.node_tree.nodes['Background'].inputs['Color'].default_value = (0, 0, 0, 1)
    sz.world = welt
    sz.render.resolution_x = int(breite * pixel_pro_einheit)
    sz.render.resolution_y = int(hoehe * pixel_pro_einheit)
    sz.render.resolution_percentage = 100
    sz.view_settings.view_transform = 'Standard'
    sz.render.filepath = '/tmp/_schrift.png'
    bpy.ops.render.render(write_still=True)
    bild = bpy.data.images.load('/tmp/_schrift.png')
    px = np.array(bild.pixels[:], np.float32).reshape(bild.size[1], bild.size[0], 4)[::-1, :, 0]
    return px


daten = {}
for text, schrift in MASKEN.items():
    m = maske_rendern(text, schrift)
    daten['maske_' + text] = m
    print(f'Maske {text!r}: {m.shape}')

for text, (schrift, tiefe) in NETZE.items():
    leeren()
    ob = text_objekt(text, schrift, tiefe)
    ecken, dreiecke = als_netz(ob)
    daten['netz_' + text + '_ecken'] = ecken
    daten['netz_' + text + '_dreiecke'] = dreiecke
    print(f'Netz {text!r}: {len(ecken)} Ecken, {len(dreiecke)} Dreiecke, Box {ecken.min(0)} .. {ecken.max(0)}')

np.savez_compressed(os.path.join(HIER, 'schrift.npz'), **daten)
print('gespeichert')
