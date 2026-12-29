"""Bake ambient occlusion into the 458 cockpit's vertex colours and write dist/models/cockpit.js.

usage: Blender -b --factory-startup -P bake-cockpit.py -- f458.glb dist/models
The body is included as an occluder so the cabin darkens where the roof and doors enclose it.
"""
import base64, sys
from pathlib import Path

import bpy
import numpy as np

src, out = sys.argv[sys.argv.index('--') + 1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
scene = bpy.context.scene
meshes = [o for o in scene.objects if o.type == 'MESH']
names = lambda o: ' '.join(m.name for m in o.data.materials if m)
glass = [o for o in meshes if 'glass' in names(o).lower()]
for o in glass:
    o.hide_render = True  # windows must let light in
scene.render.engine = 'CYCLES'
scene.cycles.samples = 48
scene.world = bpy.data.worlds.new('w')
scene.world.light_settings.distance = 0.09
scene.render.bake.target = 'VERTEX_COLORS'
for o in meshes:
    if o in glass or not len(o.data.polygons):
        continue
    if o.data.users > 1:
        o.data = o.data.copy()
    attr = o.data.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    o.data.color_attributes.active_color = attr
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.bake(type='AO')
    v = np.empty(len(attr.data) * 4, dtype=np.float32)
    attr.data.foreach_get('color', v)
    v = v.reshape(-1, 4)
    v[:, :3] = 1 if 'Body_Color' in names(o) else 0.34 + 0.66 * np.clip(v[:, :3], 0, 1) ** 0.6  # soft, never black
    v[:, 3] = 1
    attr.data.foreach_set('color', v.ravel())
    print('BAKED', o.name, len(attr.data), round(float(v[:, 0].mean()), 3), flush=True)
glb = Path(out) / 'cockpit.glb'
bpy.ops.export_scene.gltf(filepath=str(glb), export_format='GLB', export_draco_mesh_compression_enable=True,
                          export_draco_mesh_compression_level=7, export_draco_position_quantization=13,
                          export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_animations=False)
(Path(out) / 'cockpit.js').write_text("(window.MODEL_DATA = window.MODEL_DATA || {})['cockpit'] = '%s';\n" % base64.b64encode(glb.read_bytes()).decode())
glb.unlink()
