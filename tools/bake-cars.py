"""Run with Blender -b --factory-startup -P tools/bake-cars.py -- [--only a,b] [--src <dir>] [--preview <dir>]

Bake textured traffic vehicles from detailed source meshes: the road cars from our credited garage
assets (dist/models/*.js) and the pickup, van and ambulance from the CC BY downloads in --src.

For each one the hidden interior is removed, the visible skin is decimated and unwrapped, and Cycles
projects the source's colours and ambient occlusion onto it, so panel gaps, grilles and lamp housings
stay in the texture. Lamps, plates, liveries, roof signs and lightbars are painted or built here.
Output uses the 18-byte vertex format of dist/js/road-traffic.js: road cars, taxi and police go to
dist/models/traffic.js, the others replace their entry in dist/models/heavy.js.
"""
import base64
import json
import math
from pathlib import Path
import re
import struct
import sys
import tempfile

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []


def arg(name, default=None):
    return ARGS[ARGS.index(name) + 1] if name in ARGS else default


ROOT = Path(__file__).resolve().parents[1] / 'dist' / 'models'
SOURCES = Path(arg('--src', str(ROOT.parents[2] / 'vis-trucks-src')))
PREVIEW = arg('--preview')
PAINT, GLASS, TRIM, METAL, TAIL, HEAD, PLAIN, RUBBER, RED, BLUE, SIGN, PLATE, AMBER = range(13)
ATLAS = 1024

# Material slots in the garage glTFs. Some covers enclose several lamps.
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


def garage_kind(model, name, c):
    """c is the face centre in the garage file's own axes."""
    if name == 'PAINT':
        return PAINT
    x, y, z = c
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


# ---------------------------------------------------------------- source loading
class Face:
    __slots__ = ('p', 'n', 'uv', 'mat', 'kind')

    def __init__(self, p, n, uv, mat, kind):
        self.p, self.n, self.uv, self.mat, self.kind = p, n, uv, mat, kind


def faces_of(obj, matrix, kind_of):
    mesh = obj.data
    mesh.calc_loop_triangles()
    uvs = mesh.uv_layers.active.data if mesh.uv_layers.active else None
    normals = mesh.corner_normals
    turn = matrix.to_3x3().inverted_safe().transposed()
    out = []
    for t in mesh.loop_triangles:
        raw = [obj.matrix_world @ mesh.vertices[i].co for i in t.vertices]
        p = [matrix @ v for v in raw]
        mat = mesh.materials[t.material_index]
        kind = kind_of(obj, mat.name, (raw[0] + raw[1] + raw[2]) / 3, (p[0] + p[1] + p[2]) / 3)
        if kind is None:
            continue
        n = [(turn @ (obj.matrix_world.to_3x3() @ Vector(normals[l].vector))).normalized() for l in t.loops]
        uv = [tuple(uvs[l].uv) for l in t.loops] if uvs else [(0.0, 0.0)] * 3
        out.append(Face(p, n, uv, mat.name, kind))
    return out


def material_source(mat):
    """(linear colour, image or None) of a glTF material."""
    node = next((n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
    if not node:
        return ((0.5, 0.5, 0.5), None)
    socket = node.inputs['Base Color']
    todo, seen = [l.from_node for l in socket.links], set()
    while todo:
        n = todo.pop()
        if n in seen:
            continue
        seen.add(n)
        if n.type == 'TEX_IMAGE' and n.image and n.image.size[0] > 0:
            return ((1.0, 1.0, 1.0), n.image)
        todo += [l.from_node for i in n.inputs for l in i.links]
    return (tuple(socket.default_value)[:3], None)


def visible(faces):
    """Keep what can be seen from outside, facing each survivor towards the side it is seen from."""
    verts = [p for f in faces for p in f.p]
    tree = BVHTree.FromPolygons(verts, [(i, i + 1, i + 2) for i in range(0, len(verts), 3)])
    dirs = [Vector((0, 0, 1))]
    for elevation, count in ((-0.1, 10), (0.2, 12), (0.75, 8)):
        for i in range(count):
            a = math.tau * (i + 0.37) / count
            dirs.append(Vector((math.cos(a) * math.cos(elevation), math.sin(a) * math.cos(elevation), math.sin(elevation))))
    keep = []
    for f in faces:
        a, b, c = f.p
        normal = (b - a).cross(c - a)
        if normal.length < 1e-7:
            continue
        mean = (f.n[0] + f.n[1] + f.n[2]).normalized()
        mid = (a + b + c) / 3
        samples = [mid] + [p * 0.7 + mid * 0.3 for p in f.p]
        # directions the source normal points towards come first
        order = sorted(dirs, key=lambda d: -d.dot(mean))
        seen = next((d for d in order for s in samples if tree.ray_cast(s + d * 0.003, d)[0] is None), None)
        if seen is None:
            continue
        normal.normalize()
        if normal.dot(mean) < 0:  # winding disagrees with the shading normals
            f.p, f.n, f.uv = f.p[::-1], f.n[::-1], f.uv[::-1]
            normal.negate()
        if mean.dot(seen) < -0.25 and normal.dot(seen) < -0.25:
            f.p, f.n, f.uv = f.p[::-1], [-n for n in f.n[::-1]], f.uv[::-1]
        keep.append(f)
    return keep


def new_mesh(name, faces, materials, mat_index, weld=0.0):
    index, verts, polys, used = {}, [], [], []
    for f in faces:
        poly = []
        for p in f.p:
            k = (round(p.x / weld), round(p.y / weld), round(p.z / weld)) if weld else (p.x, p.y, p.z)
            if k not in index:
                index[k] = len(verts)
                verts.append(p)
            poly.append(index[k])
        if len(set(poly)) == 3:
            polys.append(poly)
            used.append(f)
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], polys)
    for m in materials:
        mesh.materials.append(m)
    layer = mesh.uv_layers.new(name='UVMap')
    for poly, f in zip(mesh.polygons, used):
        poly.material_index = mat_index(f)
        for loop, uv in zip(poly.loop_indices, f.uv):
            layer.data[loop].uv = uv
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    return obj, used


def apply_modifier(obj, kind, **settings):
    modifier = obj.modifiers.new('m', kind)
    for k, v in settings.items():
        setattr(modifier, k, v)
    result = bpy.data.meshes.new_from_object(obj.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    obj.modifiers.clear()
    obj.data = result


def low_mesh(name, faces, budget, crumbs, weld=0.002):
    """Welded, cleaned and decimated copy whose material index is the surface kind."""
    mats = [bpy.data.materials.new('%s_k%d' % (name, k)) for k in range(13)]
    obj, _ = new_mesh(name, faces, mats, lambda f: f.kind, weld=weld)
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    # loose crumbs (bolts, clips) cost triangles and stay visible in the texture anyway
    seen, dead = set(), []
    for face in bm.faces:
        if face in seen:
            continue
        group, todo = [], [face]
        seen.add(face)
        while todo:
            f = todo.pop()
            group.append(f)
            for e in f.edges:
                for g in e.link_faces:
                    if g not in seen:
                        seen.add(g)
                        todo.append(g)
        pts = [v.co for f in group for v in f.verts]
        if max(max(p[i] for p in pts) - min(p[i] for p in pts) for i in range(3)) < crumbs:
            dead += group
    bmesh.ops.delete(bm, geom=dead, context='FACES')
    bm.to_mesh(obj.data)
    bm.free()
    if len(obj.data.polygons) > budget:
        apply_modifier(obj, 'DECIMATE', ratio=budget / len(obj.data.polygons), use_collapse_triangulate=True)
    return obj


def smooth(obj, angle=38):
    obj.data.shade_smooth()
    obj.data.set_sharp_from_angle(angle=math.radians(angle))


# ---------------------------------------------------------------- baking
def emission(mat, colour=None, image=None, ao=False, position=False):
    mat.use_nodes = True
    tree = mat.node_tree
    tree.nodes.clear()
    out = tree.nodes.new('ShaderNodeOutputMaterial')
    glow = tree.nodes.new('ShaderNodeEmission')
    tree.links.new(glow.outputs[0], out.inputs[0])
    if ao:
        node = tree.nodes.new('ShaderNodeAmbientOcclusion')
        node.samples = 8
        node.inputs['Distance'].default_value = 0.45
        tree.links.new(node.outputs['AO'], glow.inputs[0])
    elif position:
        node = tree.nodes.new('ShaderNodeNewGeometry')
        tree.links.new(node.outputs['Position'], glow.inputs[0])
    elif image:
        node = tree.nodes.new('ShaderNodeTexImage')
        node.image = image
        tree.links.new(node.outputs[0], glow.inputs[0])
    else:
        glow.inputs[0].default_value = (*colour, 1)


def bake_pass(low, high, samples):
    scene = bpy.context.scene
    image = bpy.data.images.new('pass', ATLAS, ATLAS, alpha=True, float_buffer=True)
    image.colorspace_settings.name = 'Non-Color'
    image.pixels.foreach_set(np.zeros(ATLAS * ATLAS * 4, np.float32))
    mat = low.data.materials[0]
    node = mat.node_tree.nodes.new('ShaderNodeTexImage')
    node.image = image
    mat.node_tree.nodes.active = node
    bpy.ops.object.select_all(action='DESELECT')
    for o in high:
        o.select_set(True)
    low.select_set(True)
    bpy.context.view_layer.objects.active = low
    scene.cycles.samples = samples
    bpy.ops.object.bake(type='EMIT', use_selected_to_active=True, cage_extrusion=0.025,
                        max_ray_distance=0.07, margin=0, use_clear=False)
    data = np.empty(ATLAS * ATLAS * 4, np.float32)
    image.pixels.foreach_get(data)
    mat.node_tree.nodes.remove(node)
    bpy.data.images.remove(image)
    return data.reshape(ATLAS, ATLAS, 4)  # bottom row first, as Blender stores it


def dilate(layers, mask, steps=10):
    """Grow the baked islands outwards so mip levels do not pick up the background."""
    for _ in range(steps):
        grow = np.zeros_like(mask)
        for axis, shift in ((0, 1), (0, -1), (1, 1), (1, -1)):
            from_mask = np.roll(mask, shift, axis) & ~mask & ~grow
            for a in layers:
                a[from_mask] = np.roll(a, shift, axis)[from_mask]
            grow |= from_mask
        mask = mask | grow
    return mask


def srgb(v):
    return np.where(v <= 0.0031308, v * 12.92, 1.055 * np.power(np.clip(v, 1e-6, None), 1 / 2.4) - 0.055)


def lin(hex_colour):
    c = np.array([(hex_colour >> s) & 255 for s in (16, 8, 0)], np.float32) / 255
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def jpeg(rgb_bottom_up, quality):
    h, w = rgb_bottom_up.shape[:2]
    image = bpy.data.images.new('atlas', w, h, alpha=True)
    data = np.ones((h, w, 4), np.float32)
    data[:, :, :3] = np.clip(rgb_bottom_up, 0, 1)
    image.pixels.foreach_set(data.ravel())
    with tempfile.TemporaryDirectory() as folder:
        path = Path(folder) / 'a.jpg'
        image.filepath_raw, image.file_format = str(path), 'JPEG'
        image.save(quality=quality)
        out = path.read_bytes()
    bpy.data.images.remove(image)
    return 'data:image/jpeg;base64,' + base64.b64encode(out).decode()


FONT = {
    'A': '01110100011000111111100011000110001', 'B': '11110100011111010001100011000111110',
    'C': '01111100001000010000100001000001111', 'D': '11110100011000110001100011000111110',
    'E': '11111100001000011110100001000011111', 'F': '11111100001000011110100001000010000',
    'H': '10001100011000111111100011000110001', 'I': '11111001000010000100001000010011111',
    'K': '10001100101010011000101001001010001', 'L': '10000100001000010000100001000011111',
    'M': '10001110111010110101100011000110001', 'N': '10001110011010110011100011000110001',
    'O': '01110100011000110001100011000101110', 'P': '11110100011000111110100001000010000',
    'R': '11110100011000111110101001001010001', 'S': '01111100001000001110000010000111110',
    'T': '11111001000010000100001000010000100', 'U': '10001100011000110001100011000101110',
    'V': '10001100011000110001100010101000100', 'X': '10001100010101000100010101000110001',
    'Y': '10001100010101000100001000010000100', '0': '01110100011001110101110011000101110',
    '1': '00100011000010000100001000010001110', '2': '01110100010000100010001000100011111',
    '3': '11110000010000101110000010000111110', '4': '00010001100101010010111110001000010',
    '5': '11111100001111000001000011000101110', '7': '11111000010001000100010000100001000',
    '8': '01110100011000101110100011000101110', '9': '01110100011000101111000010001011100',
    '-': '00000000000000011111000000000000000', ' ': '0' * 35,
}


def text_mask(text, u, v):
    """True where (u, v) in 0..1 (v up) falls on a lit cell of the 5 x 7 lettering."""
    cols = len(text) * 6 - 1
    cells = np.zeros((7, cols), bool)
    for i, ch in enumerate(text):
        cells[:, i * 6:i * 6 + 5] = np.array([c == '1' for c in FONT[ch]]).reshape(7, 5)
    inside = (u >= 0) & (u < 1) & (v >= 0) & (v < 1)
    out = np.zeros(u.shape, bool)
    out[inside] = cells[((1 - v[inside]) * 7).astype(int).clip(0, 6), (u[inside] * cols).astype(int).clip(0, cols - 1)]
    return out


def lamp_boxes(faces, kind):
    """Bounds of each lamp cluster: front/rear end and left/right side."""
    groups = {}
    for f in faces:
        if f.kind == kind:
            mid = (f.p[0] + f.p[1] + f.p[2]) / 3
            groups.setdefault((mid.y < 0, mid.x < 0), []).extend(f.p)
    return {k: (np.array([min(p[i] for p in v) for i in range(3)]), np.array([max(p[i] for p in v) for i in range(3)]))
            for k, v in groups.items()}


def compose(albedo, kind, ao, pos, faces, spec):
    """Paint the atlas in linear light from the baked colour, surface kind, occlusion and position."""
    x, y, z = pos[..., 0], pos[..., 1], pos[..., 2]
    colour = np.clip(albedo.copy(), 0, 1)
    k = np.rint(kind * 16).astype(int)
    rng = np.random.default_rng(11)

    def fill(mask, value):
        colour[mask] = value

    fill(k == PAINT, (1.0, 1.0, 1.0))
    fill(k == GLASS, lin(0x16242f))
    trim = k == TRIM
    colour[trim] = np.clip(colour[trim], 0.009, 0.22)
    metal = k == METAL
    colour[metal] = np.clip(colour[metal] * 0.35 + lin(0xb8bfc6) * 0.65, 0, 0.75)
    fill(k == RUBBER, (0.008, 0.008, 0.009))
    fill(k == AMBER, lin(0xca5211))
    fill(k == HEAD, lin(0x6d7884))
    fill(k == TAIL, lin(0x7a0710))
    fill(k == PLATE, lin(0xd9d8cc))
    for (front, left), (lo, hi) in lamp_boxes(faces, HEAD).items():
        size = np.maximum(hi - lo, 0.05)
        area = (k == HEAD) & (x >= lo[0] - 0.02) & (x <= hi[0] + 0.02) & ((y < 0) == front) & (z >= lo[2] - 0.02) & (z <= hi[2] + 0.02)
        u, v = (x - lo[0]) / size[0], (z - lo[2]) / size[2]
        if left:
            u = 1 - u
        colour[area] = (lin(0x2a3038) + (lin(0xaab6c2) - lin(0x2a3038)) * np.clip(v[area], 0, 1)[:, None] * 0.7)
        # two projector lenses in dark bezels, a daytime running strip under them
        for cu in (0.3, 0.68):
            r = np.hypot((u - cu) * size[0], (v - 0.58) * size[2]) / (min(size[2], size[0] * 0.5) * 0.34)
            colour[area & (r < 1.25)] = lin(0x0d1014)
            colour[area & (r < 0.85)] = lin(0x9fb4c8)
            colour[area & (r < 0.45)] = lin(0xf2f7ff)
        colour[area & (v > 0.08) & (v < 0.24)] = lin(0xeef4ff)
    for (front, left), (lo, hi) in lamp_boxes(faces, TAIL).items():
        size = np.maximum(hi - lo, 0.05)
        area = (k == TAIL) & (x >= lo[0] - 0.02) & (x <= hi[0] + 0.02) & ((y < 0) == front) & (z >= lo[2] - 0.02) & (z <= hi[2] + 0.02)
        v = (z - lo[2]) / size[2]
        colour[area & ((np.floor(z / 0.012) % 2) == 0)] *= 0.62
        colour[area & (v > 0.56) & (v < 0.74)] = lin(0xff3a28)
        colour[area & (v > 0.18) & (v < 0.27) & (np.abs((x - lo[0]) / size[0] - 0.5) < 0.22)] = lin(0xe8c8c0)
    for (front, _), (lo, hi) in lamp_boxes([f for f in faces if f.kind == PLATE], PLATE).items():
        pass
    plates = {}
    for f in faces:
        if f.kind == PLATE:
            mid = (f.p[0] + f.p[1] + f.p[2]) / 3
            plates.setdefault(mid.y < 0, []).extend(f.p)
    for front, pts in plates.items():
        x0, x1 = min(p.x for p in pts), max(p.x for p in pts)
        z0, z1 = min(p.z for p in pts), max(p.z for p in pts)
        u = (x - x0) / max(x1 - x0, 0.1)
        if not front:
            u = 1 - u
        v = (z - z0) / max(z1 - z0, 0.05)
        area = (k == PLATE) & ((y < 0) == front)
        colour[area & ((v > 0.8) | (v < 0.06))] = lin(0x1c3f7a)
        colour[area & text_mask(spec.get('plate', 'VR 482-K'), (u - 0.08) / 0.84, (v - 0.2) / 0.52)] = lin(0x14161c)
    if 'livery' in spec:
        spec['livery'](colour, k, x, y, z, fill, text_mask, lin)
    # baked occlusion carries the panel gaps, grille depth and arch shading
    shade = np.clip(ao, 0, 1) ** 1.25
    floor = np.where(k == PAINT, 0.22, np.where((k == HEAD) | (k == TAIL) | (k == SIGN), 0.72, 0.3))
    colour *= (floor + (1 - floor) * shade)[..., None]
    # road grime low on the body, and a little unevenness so no panel is one flat value
    grime = np.clip((0.62 - z) / 0.45, 0, 1) * np.where(k == RUBBER, 0.0, 0.34)
    speck = rng.random(x.shape).astype(np.float32)
    colour = colour * (1 - grime[..., None] * (0.7 + 0.6 * speck[..., None])) + lin(0x4a4238) * grime[..., None] * 0.16
    colour *= 0.965 + 0.07 * speck[..., None]
    return np.clip(colour, 0, 1)


# ---------------------------------------------------------------- packing
def triangles(obj, offset=Vector((0, 0, 0))):
    mesh = obj.data
    mesh.calc_loop_triangles()
    normals = mesh.corner_normals
    layer = mesh.uv_layers.active.data
    out = []
    for t in mesh.loop_triangles:
        if t.area < 1e-7:
            continue
        kind = int(mesh.materials[t.material_index].name.split('_k')[-1].split('.')[0])
        out.append(([mesh.vertices[i].co - offset for i in t.vertices], [Vector(normals[l].vector) for l in t.loops],
                    kind, [tuple(layer[l].uv) for l in t.loops]))
    return out


def pack(tris, scale=(1000.0, 1000.0, 1000.0), soft=False):
    vertices, indices = {}, []
    heavy_kind = {PLATE: PLAIN, AMBER: PLAIN, RED: 8, BLUE: 9, SIGN: 10}
    for points, normals, kind, uvs, *colours in tris:
        colours = colours[0] if colours else [(255, 255, 255)] * 3
        face = (points[1] - points[0]).cross(points[2] - points[0])
        q = [(round(p.x * scale[0]), round(p.z * scale[2]), round(-p.y * scale[1])) for p in points]
        if q[0] == q[1] or q[1] == q[2] or q[0] == q[2]:
            continue
        for qp, n, uv, rgb in zip(q, normals, uvs, colours):
            n = (n if n.length_squared > 0.01 else face).normalized()
            key = struct.pack('<3h3bB3Bx2H', *qp, round(n.x * 127), round(n.z * 127), round(-n.y * 127),
                              heavy_kind.get(kind, kind), *rgb,
                              *(round(min(1, max(0, v)) * 65535) for v in (uv[0], 1 - uv[1])))
            indices.append(vertices.setdefault(key, len(vertices)))
    assert len(vertices) < 65536, len(vertices)
    data = b''.join(vertices) + struct.pack('<%dH' % len(indices), *indices)
    return [len(vertices), base64.b64encode(data).decode()]


def far_body(low, faces, atlas, budget):
    """The distant body: no unwrap to hold the decimation back, colour per vertex sampled from the atlas."""
    near = triangles(low)
    tree = BVHTree.FromPolygons([p for t in near for p in t[0]], [(i, i + 1, i + 2) for i in range(0, len(near) * 3, 3)])
    # coarse weld and only the big parts: small disconnected pieces cannot be decimated
    obj = low_mesh('far', faces, budget, 0.4, weld=0.03)
    smooth(obj)
    obj.data.uv_layers.new()
    out = []
    for points, normals, kind, uvs in triangles(obj):
        colours = []
        mid = (points[0] + points[1] + points[2]) / 3
        for p in points:
            hit, _, index, _ = tree.find_nearest(p.lerp(mid, 0.25))
            a, b, c = near[index][0]
            v0, v1, v2 = b - a, c - a, hit - a
            d00, d01, d11, d20, d21 = v0.dot(v0), v0.dot(v1), v1.dot(v1), v2.dot(v0), v2.dot(v1)
            den = d00 * d11 - d01 * d01 or 1e-12
            wb, wc = (d11 * d20 - d01 * d21) / den, (d00 * d21 - d01 * d20) / den
            uv = [near[index][3][0][i] * (1 - wb - wc) + near[index][3][1][i] * wb + near[index][3][2][i] * wc for i in (0, 1)]
            px, py = (min(ATLAS - 1, max(0, int(v * ATLAS))) for v in uv)
            colours.append(tuple(int(round(v * 255)) for v in atlas[py, px]))
        out.append((points, normals, kind, [(2.5 / ATLAS, 2.5 / ATLAS)] * 3, colours))
    return out


# ---------------------------------------------------------------- one vehicle
ASIDE = Vector((9.0, 0.0, 0.0))  # the wheel is baked away from the body so the arch does not shade it


def bake_vehicle(name, spec):
    print('=== BAKING', name, flush=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    body, wheel, axles, sources, extra = spec['load'](spec)
    body = visible(body)
    body += extra(body) if extra else []
    wheel = visible(wheel)
    centre = Vector([(min(p[i] for f in wheel for p in f.p) + max(p[i] for f in wheel for p in f.p)) / 2 for i in range(3)])
    size = [max(p[i] for f in wheel for p in f.p) - min(p[i] for f in wheel for p in f.p) for i in range(3)]
    width, radius = size[0], (size[1] + size[2]) / 4
    for f in wheel:
        f.p = [p + ASIDE for p in f.p]
        mid = (f.p[0] + f.p[1] + f.p[2]) / 3
        r = math.hypot(mid.y - centre.y, mid.z - centre.z) / radius
        if r > 0.75:
            f.kind = RUBBER
        else:
            colour = sources.get(f.mat, ((0.2, 0.2, 0.2), None))
            f.kind = METAL if colour[1] or max(colour[0]) > 0.15 or spec.get('alloys') else TRIM
    centre = centre + ASIDE

    # the detailed source, one material per (source material, kind) so each pass can be swapped in
    keys = sorted({(f.mat, f.kind) for f in body + wheel})
    index = {key: i for i, key in enumerate(keys)}
    mats = [bpy.data.materials.new('h%d' % i) for i in range(len(keys))]
    high = [new_mesh(part, faces, mats, lambda f: index[(f.mat, f.kind)])[0]
            for part, faces in (('high', body), ('highwheel', wheel))]
    for obj in high:
        obj.data.shade_smooth()

    low = low_mesh('low', body, spec.get('near', 9000), 0.07)
    low_wheel = low_mesh('lowwheel', wheel, spec.get('wheel', 700), 0.03)
    smooth(low)
    smooth(low_wheel, 45)
    # one atlas for body and wheel
    bpy.ops.object.select_all(action='DESELECT')
    low.select_set(True)
    low_wheel.select_set(True)
    bpy.context.view_layer.objects.active = low
    for obj in (low, low_wheel):
        obj.data.uv_layers.active.data.foreach_set('uv', np.zeros(len(obj.data.loops) * 2, np.float32))
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(70), island_margin=0.0025)
    bpy.ops.object.mode_set(mode='OBJECT')
    joined = low.copy()
    joined.data = low.data.copy()
    wheel_copy = low_wheel.copy()
    wheel_copy.data = low_wheel.data.copy()
    for o in (joined, wheel_copy):
        bpy.context.scene.collection.objects.link(o)
    bpy.ops.object.select_all(action='DESELECT')
    joined.select_set(True)
    wheel_copy.select_set(True)
    bpy.context.view_layer.objects.active = joined
    bpy.ops.object.join()
    for o in (low, low_wheel):
        o.hide_render = True
    for attr in ('visible_camera', 'visible_diffuse', 'visible_glossy', 'visible_transmission', 'visible_shadow'):
        setattr(joined, attr, False)

    # a road under the car darkens the sills and underside
    ground = bpy.data.meshes.new('ground')
    ground.from_pydata([(-14, -14, 0), (14, -14, 0), (14, 14, 0), (-14, 14, 0)], [], [(0, 1, 2, 3)])
    road = bpy.data.objects.new('ground', ground)
    bpy.context.scene.collection.objects.link(road)
    road.visible_camera = False

    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'

    for (mat_name, kind), m in zip(keys, mats):
        colour, image = sources.get(mat_name, ((0.2, 0.2, 0.2), None))
        emission(m, colour=colour, image=image)
    albedo = bake_pass(joined, high, 4)
    for (_, kind), m in zip(keys, mats):
        emission(m, colour=(kind / 16,) * 3)
    kinds = bake_pass(joined, high, 1)
    for m in mats:
        emission(m, position=True)
    position = bake_pass(joined, high, 1)
    for m in mats:
        emission(m, ao=True)
    ao = bake_pass(joined, high, 12)

    mask = kinds[..., 3] > 0.5
    # texels whose ray missed the source: take them from their neighbours
    layers = [albedo[..., :3].copy(), kinds[..., :1].copy(), position[..., :3].copy(), ao[..., :1].copy()]
    mask = dilate(layers, mask, 12)
    albedo_, kinds_, position_, ao_ = layers
    kinds_[~mask] = TRIM / 16
    ao_[~mask] = 1
    position_[position_[..., 0] > 4.5] -= np.array(ASIDE, np.float32)  # wheel texels back to the car's frame
    atlas = compose(albedo_, kinds_[..., 0], ao_[..., 0], position_, body, spec)
    encoded = srgb(atlas)
    encoded[:6, :6] = 1  # a white corner for the distant body, which carries its colour per vertex
    tex = jpeg(encoded, 82)

    near = triangles(low)
    wheel_tris = triangles(low_wheel, centre)
    far = far_body(low, body, encoded, spec.get('far', 1800))
    ys = [p.y for f in body for p in f.p]
    print(name, 'triangles', len(near), len(far), len(wheel_tris), 'tex', len(tex), 'axles', axles(radius, width), flush=True)
    if PREVIEW:
        (Path(PREVIEW) / (name + '.jpg')).write_bytes(base64.b64decode(tex.split(',')[1]))
    wheel_scale = (10000 / width, 10000 / radius, 10000 / radius)
    empty = [0, '']
    packed_wheel = pack(wheel_tris, wheel_scale)
    return dict(length=round(max(ys) - min(ys), 3), near=pack(near), far=pack(far), wheel=packed_wheel,
                wheelFar=empty, axles=axles(radius, width), tex=tex, art=1)


# ---------------------------------------------------------------- garage road cars
def load_garage(spec):
    model = spec['model']
    glb = Path(tempfile.mkdtemp()) / 'source.glb'
    glb.write_bytes(base64.b64decode((ROOT / (model + '.js')).read_text().split("'")[3]))
    bpy.ops.import_scene.gltf(filepath=str(glb))
    glb.unlink()
    glb.parent.rmdir()
    bpy.context.view_layer.update()
    # front must be -Y: two models were exported facing the other way
    turn = Matrix.Rotation(math.pi, 4, 'Z') if model in ('m3f80', 'urus') else Matrix.Identity(4)
    body_obj = bpy.data.objects['body']
    body = faces_of(body_obj, turn, lambda o, name, raw, p: garage_kind(model, name, raw))
    centres = {}
    for n in ('wheel_fl', 'wheel_fr', 'wheel_rl', 'wheel_rr'):
        o = bpy.data.objects[n]
        centres[n] = turn @ (o.matrix_world @ (sum(map(Vector, o.bound_box), Vector()) / 8))
    donor = max(('wheel_fl', 'wheel_fr'), key=lambda n: centres[n].x)  # outer face towards +X
    wheel = faces_of(bpy.data.objects[donor], turn, lambda *a: TRIM)
    sources = {m.name: material_source(m) for m in bpy.data.materials if m.node_tree}
    front = [c for c in centres.values() if c.y < 0]
    rear = [c for c in centres.values() if c.y > 0]

    def axles(radius, width):
        return [[round(sum(abs(c.x) for c in pair) / 2, 3), round(-sum(c.y for c in pair) / 2, 3),
                 round(radius, 3), round(width, 3)] for pair in (front, rear)]

    return body, wheel, axles, sources, spec.get('extra')


def road(model, **more):
    return dict(load=load_garage, model=model, **more)


VEHICLES = {m: road(m) for m in SLOTS}
VEHICLES['m3f80']['alloys'] = True
TRAFFIC = list(SLOTS)


def main():
    only = arg('--only')
    names = only.split(',') if only else list(VEHICLES)
    traffic_path, heavy_path = ROOT / 'traffic.js', ROOT / 'heavy.js'
    done = {name: bake_vehicle(name, VEHICLES[name]) for name in names}

    def merge(path, variable, entries):
        if not entries:
            return
        match = re.search(variable + r'\s*=\s*(\{.*\});', path.read_text(), re.S)
        fleet = json.loads(match.group(1)) if match else {}
        fleet = {k: v for k, v in fleet.items() if 'tex' in v}  # drop entries from the old flat format
        fleet.update(entries)
        head = path.read_text().split('\n', 1)[0]
        head = '// Generated by tools/bake-cars.py. Sources in CREDITS.md.' if path == traffic_path else head
        prefix = 'const ' if path == traffic_path else ''
        path.write_text(head + '\n' + prefix + variable + ' = ' + json.dumps(fleet) + ';\n')
        print('wrote', path.name, path.stat().st_size, list(fleet), flush=True)

    merge(traffic_path, 'TRAFFIC_BODIES', {k: v for k, v in done.items() if k in TRAFFIC})
    merge(heavy_path, 'window.HEAVY_BODIES', {k: v for k, v in done.items() if k not in TRAFFIC})


main()
