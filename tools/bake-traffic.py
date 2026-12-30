"""Run with Blender -b --factory-startup -P tools/bake-traffic.py.

Build two indexed body meshes per road car from our credited garage assets.
Wheels are drawn separately so they can roll. Positions are signed millimetres,
normals are signed bytes, and one material byte selects the traffic PBR palette.
"""
import base64
import json
from pathlib import Path
import struct
import tempfile

import bmesh
import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1] / 'dist'
PAINT, GLASS, TRIM, METAL, TAIL, HEAD, PLATE, AMBER = range(8)

# Material slots in the source glTFs. Some covers enclose multiple lights.
SLOTS = {
    'm3f80': {3: HEAD, 14: TAIL, 17: TAIL, 19: METAL, 21: PLATE},
    'e63': {9: METAL, 12: HEAD, 16: TAIL, 19: METAL, 24: TAIL, 26: TAIL},
    'rs6': {0: HEAD, 2: METAL, 5: AMBER, 6: TAIL, 7: TAIL, 8: TAIL, 9: HEAD, 13: TAIL, 17: METAL},
    'a45': {0: TAIL, 2: HEAD, 6: TAIL, 8: TAIL, 16: METAL, 21: PLATE},
    'm3e30': {2: AMBER, 3: METAL, 7: TAIL, 14: HEAD, 19: HEAD, 20: PLATE, 25: METAL},
    'gt3': {44: TAIL, 46: HEAD, 47: HEAD, 49: METAL},
    'r34': {1: HEAD, 2: TAIL, 4: GLASS, 8: METAL, 10: METAL},
    'urus': {},
}


def surface(model, name, centre):
    if name == 'PAINT':
        return PAINT
    x, y, z = centre
    if name.startswith('glass') or (model == 'urus' and name == 'part_1'):
        if model == 'urus' and abs(x) > 0.35 and z < 1.15:
            if y < -1.95 and z > 0.83:
                return TAIL
            if y > 1.95 and z > 0.80:
                return HEAD
        if model in ('m3f80', 'gt3', 'e63', 'a45') and abs(x) > 0.31:
            front = y if model == 'm3f80' else -y
            if front > 1.6 and 0.49 < z < 0.82:
                return HEAD
            if front < -1.78 and 0.65 < z < 1.02:
                return TAIL
    slot = int(name.split('_')[-1])
    return SLOTS[model].get(slot, GLASS if name.startswith('glass') else TRIM)


def pack_body(model, body, direction, budget):
    mesh = body.data
    modifier = body.modifiers.new('Traffic', 'DECIMATE')
    modifier.ratio = min(1.0, budget / len(mesh.polygons))
    modifier.use_collapse_triangulate = True
    obj = body.evaluated_get(bpy.context.evaluated_depsgraph_get())
    reduced = obj.to_mesh()
    reduced.calc_loop_triangles()
    vertices, indices = {}, bytearray()
    # Blender Z-up to Three Y-up. Two models were exported facing the other way.
    def axes(v, scale):
        return (round(v.x * scale * direction), round(v.z * scale), round(-v.y * scale * direction))

    for triangle in reduced.loop_triangles:
        if triangle.area < 1e-10:
            continue
        points = [axes(reduced.vertices[i].co, 1000) for i in triangle.vertices]
        a, b, c = map(Vector, points)
        if not (b - a).cross(c - a).length_squared:
            continue  # very small faces can collapse after millimetre quantization
        name = reduced.materials[triangle.material_index].name
        kind = surface(model, name, triangle.center)
        for loop, point in zip(triangle.loops, points):
            normal = reduced.corner_normals[loop].vector
            if normal.length_squared < 0.01:
                normal = triangle.normal
            key = struct.pack('<3h3bB', *point, *axes(normal.normalized(), 127), kind)
            indices.extend(struct.pack('<H', vertices.setdefault(key, len(vertices))))
    obj.to_mesh_clear()
    body.modifiers.remove(modifier)
    data = b''.join(vertices) + indices
    print(model, budget, len(vertices), 'verts', len(indices) // 6, 'triangles', flush=True)
    return [len(vertices), base64.b64encode(data).decode()]


def bake(model, work):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    glb = work / 'source.glb'
    encoded = (ROOT / 'models' / (model + '.js')).read_text().split("'")[3]
    glb.write_bytes(base64.b64decode(encoded))
    bpy.ops.import_scene.gltf(filepath=str(glb))
    direction = -1 if model in ('m3f80', 'urus') else 1
    axles = []
    for name in ('wheel_fl', 'wheel_rl'):
        wheel = bpy.data.objects[name]
        centre = wheel.matrix_world @ (sum(map(Vector, wheel.bound_box), Vector()) / 8)
        axles.append([round(v, 4) for v in (abs(centre.x), -direction * centre.y, wheel.dimensions.z / 2, wheel.dimensions.x)])
    body = bpy.data.objects['body']
    body.data.transform(body.matrix_world)
    # Disconnected faces along UV seams can consume the entire far budget.
    if model == 'm3e30':
        mesh = bmesh.new()
        mesh.from_mesh(body.data)
        bmesh.ops.remove_doubles(mesh, verts=list(mesh.verts), dist=0.0007)
        mesh.to_mesh(body.data)
        mesh.free()
    far_budget = {'m3e30': 5600, 'a45': 5600}.get(model, 1550)
    return dict(axles=axles, length=round(body.dimensions.y, 4),
                near=pack_body(model, body, direction, 9500),
                far=pack_body(model, body, direction, far_budget))


with tempfile.TemporaryDirectory() as folder:
    fleet = {name: bake(name, Path(folder)) for name in SLOTS}
    dest = ROOT / 'models' / 'traffic.js'
    dest.write_text('// Generated by tools/bake-traffic.py. Sources in CREDITS.md.\n'
                    'const TRAFFIC_BODIES = ' + json.dumps(fleet, indent=1) + ';\n')
