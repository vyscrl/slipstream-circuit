"""Run with Blender -b --factory-startup -P tools/bake-heavy.py -- <source-dir> [preview-dir]

Bakes the traffic bus, double-decker, box truck and motorcycle into dist/models/heavy.js. <source-dir>
holds the Objaverse downloads named by the first eight characters of their id (c42b7bae.glb city bus,
29931659.glb Isuzu cab and chassis, 693e83d8.glb motorcycle) and av/Male_Adult_06/ from Microsoft
Rocketbox (the rider; same layout as tools/bake-people.py). Credits are in CREDITS.md.

Each vehicle gets a near and a far body, one wheel that the game instances and rolls, and one small
texture. Interiors are removed (glazing is opaque in game). The double-decker is the city bus with a
second deck made from its window band; the truck's box body is built here; the rider is posed once.
Vertices are 18 bytes: int16 position, int8 normal, surface id, sRGB colour, padding, uint16 uv.
Positions are millimetres (wheels: 1/10000 of radius and width).
"""
import base64
import json
import math
from pathlib import Path
import struct
import sys
import tempfile

import bmesh
import bpy
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
import numpy as np

ARGS = sys.argv[sys.argv.index('--') + 1:]
SOURCES, PREVIEW = Path(ARGS[0]), Path(ARGS[1]) if len(ARGS) > 1 else None
OUT = Path(__file__).resolve().parents[1] / 'dist/models/heavy.js'
# Surface ids, matched by HEAVY_SURFACES in dist/js/road-traffic.js.
PAINT, GLASS, TRIM, METAL, TAIL, HEAD, PLAIN, RUBBER = range(8)
WHITE = (0.5, 0.5)  # any texel of the truck's plain white texture


class Tri:
    """One triangle: corners in Blender space (front is -Y, Z up), surface, linear colour, atlas uv."""
    __slots__ = ('p', 'kind', 'rgb', 'uv')

    def __init__(self, p, kind, rgb, uv):
        self.p, self.kind, self.rgb, self.uv = p, kind, rgb, uv


def load(name):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(SOURCES / (name + '.glb')))
    out = []
    for obj in bpy.context.scene.objects:
        if obj.type != 'MESH':
            continue
        mesh = obj.data
        mesh.calc_loop_triangles()
        uvs = mesh.uv_layers.active.data if mesh.uv_layers.active else None
        for t in mesh.loop_triangles:
            points = [obj.matrix_world @ mesh.vertices[i].co for i in t.vertices]
            uv = [tuple(uvs[l].uv) for l in t.loops] if uvs else [(0, 0)] * 3
            out.append((points, mesh.materials[t.material_index], uv))
    return out


def base_colour(material):
    node = next(n for n in material.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    return tuple(node.inputs['Base Color'].default_value)[:3]


def pixels(image):
    w, h = image.size
    data = np.empty(w * h * 4, np.float32)
    image.pixels.foreach_get(data)
    return data.reshape(h, w, 4)[::-1]  # top row first


def jpeg(rgb):
    h, w = rgb.shape[:2]
    image = bpy.data.images.new('atlas', w, h, alpha=True)
    data = np.ones((h, w, 4), np.float32)
    data[:, :, :3] = rgb[::-1, :, :3]
    image.pixels.foreach_set(data.ravel())
    with tempfile.TemporaryDirectory() as folder:
        path = Path(folder) / 'a.jpg'
        image.filepath_raw, image.file_format = str(path), 'JPEG'
        image.save(quality=84)
        return 'data:image/jpeg;base64,' + base64.b64encode(path.read_bytes()).decode()


def shrink(rgba, w, h):
    sh, sw = rgba.shape[:2]
    fy, fx = sh // h, sw // w
    return rgba[:h * fy, :w * fx].reshape(h, fy, w, fx, 4).mean((1, 3))


# ---------- geometry helpers ----------
def box(x, y, z, sx, sy, sz, kind, rgb, uv):
    c = [Vector((x + i * sx / 2, y + j * sy / 2, z + k * sz / 2)) for i in (-1, 1) for j in (-1, 1) for k in (-1, 1)]
    faces = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    return [Tri([c[a], c[b], c[d]], kind, rgb, [uv] * 3) for f in faces for a, b, d in (f[:3], (f[0], f[2], f[3]))]


def clip(tris, axis, value, sign):
    """Keep the part of the triangles where sign*(p[axis]-value) >= 0."""
    out = []
    for t in tris:
        d = [sign * (p[axis] - value) for p in t.p]
        if min(d) >= 0:
            out.append(t)
            continue
        if max(d) <= 0:
            continue
        poly = []
        for i in range(3):
            j = (i + 1) % 3
            if d[i] >= 0:
                poly.append((t.p[i], t.uv[i]))
            if d[i] * d[j] < 0:
                k = d[i] / (d[i] - d[j])
                poly.append((t.p[i].lerp(t.p[j], k), tuple(a + (b - a) * k for a, b in zip(t.uv[i], t.uv[j]))))
        for i in range(1, len(poly) - 1):
            out.append(Tri([poly[0][0], poly[i][0], poly[i + 1][0]], t.kind, t.rgb,
                           [poly[0][1], poly[i][1], poly[i + 1][1]]))
    return out


def single_sided(tris):
    """The source doubles every panel (outer and lining material). Keep one, preferring the outer finish."""
    rank = {PAINT: 0, GLASS: 1, TAIL: 2, HEAD: 2, TRIM: 3, METAL: 4, RUBBER: 4, PLAIN: 5}
    found = {}
    for t in tris:
        key = frozenset((round(p.x, 3), round(p.y, 3), round(p.z, 3)) for p in t.p)
        if len(key) == 3 and (key not in found or rank[t.kind] < rank[found[key].kind]):
            found[key] = t
    return list(found.values())


def visible(tris):
    """Drop everything that cannot be seen from outside (cabin fittings, chassis internals)."""
    verts = [p for t in tris for p in t.p]
    tree = BVHTree.FromPolygons(verts, [(i, i + 1, i + 2) for i in range(0, len(verts), 3)])
    dirs = [Vector((0, 0, 1))]
    for elevation, count in ((-0.12, 10), (0.22, 12), (0.75, 8)):
        for i in range(count):
            a = math.tau * (i + 0.37) / count
            dirs.append(Vector((math.cos(a) * math.cos(elevation), math.sin(a) * math.cos(elevation), math.sin(elevation))))
    keep = []
    for t in tris:
        a, b, c = t.p
        normal = (b - a).cross(c - a)
        if normal.length < 2e-6:
            continue
        samples = [(a + b + c) / 3] + [p * 0.8 + (a + b + c) / 3 * 0.2 for p in t.p]
        if any(tree.ray_cast(s + d * 0.004, d)[0] is None for s in samples for d in dirs):
            keep.append(t)
    return keep


def chunky(tris, size):
    """Drop loose pieces smaller than size (handles, bolts): they cannot be decimated and vanish at range."""
    parent = {}

    def find(k):
        while parent.setdefault(k, k) != k:
            parent[k] = parent[parent[k]]
            k = parent[k]
        return k

    keys = [[(round(p.x, 3), round(p.y, 3), round(p.z, 3)) for p in t.p] for t in tris]
    for a, b, c in keys:
        parent[find(a)] = find(b)
        parent[find(b)] = find(c)
    groups = {}
    for t, key in zip(tris, keys):
        groups.setdefault(find(key[0]), []).append(t)
    keep = []
    for group in groups.values():
        points = [p for t in group for p in t.p]
        if max(max(p[i] for p in points) - min(p[i] for p in points) for i in range(3)) >= size:
            keep += group
    return keep


def decimate(tris, budget, flatten=True):
    palette, mats, verts, index = {}, [], [], {}
    faces, face_mats, face_uvs = [], [], []
    for t in tris:
        key = (t.kind, tuple(round(v, 3) for v in t.rgb))
        if key not in palette:
            palette[key] = len(mats)
            mats.append(key)
        face = []
        for p in t.p:
            k = (round(p.x, 3), round(p.y, 3), round(p.z, 3))
            if k not in index:
                index[k] = len(verts)
                verts.append(k)
            face.append(index[k])
        if len(set(face)) == 3:
            faces.append(face)
            face_mats.append(palette[key])
            face_uvs.append(t.uv)
    mesh = bpy.data.meshes.new('m')
    mesh.from_pydata(verts, [], faces)
    for i in range(len(mats)):
        mesh.materials.append(bpy.data.materials.new('s%d' % i))
    layer = mesh.uv_layers.new()
    for poly, m, uv in zip(mesh.polygons, face_mats, face_uvs):
        poly.material_index = m
        for loop, value in zip(poly.loop_indices, uv):
            layer.data[loop].uv = value
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new('o', mesh)
    bpy.context.scene.collection.objects.link(obj)

    def apply(kind, **settings):
        modifier = obj.modifiers.new('d', kind)
        for k, v in settings.items():
            setattr(modifier, k, v)
        graph = bpy.context.evaluated_depsgraph_get()
        result = bpy.data.meshes.new_from_object(obj.evaluated_get(graph))
        obj.modifiers.clear()
        obj.data = result

    # flat panels first: this costs no visible shape
    if flatten:
        apply('DECIMATE', decimate_type='DISSOLVE', angle_limit=math.radians(2.5), delimit={'MATERIAL', 'UV'})
        apply('TRIANGULATE')
    if len(obj.data.polygons) > budget:
        apply('DECIMATE', ratio=budget / len(obj.data.polygons), use_collapse_triangulate=True)
    mesh = obj.data
    mesh.shade_smooth()
    mesh.set_sharp_from_angle(angle=math.radians(34))
    mesh.calc_loop_triangles()
    normals = mesh.corner_normals
    layer = mesh.uv_layers.active.data
    out = []
    for t in mesh.loop_triangles:
        if t.area < 1e-7:
            continue
        kind, rgb = mats[t.material_index]
        out.append(([mesh.vertices[i].co.copy() for i in t.vertices], [Vector(normals[l].vector) for l in t.loops],
                    kind, rgb, [tuple(layer[l].uv) for l in t.loops]))
    bpy.data.objects.remove(obj)
    return out


def pack(tris, scale=1000.0):
    vertices, indices = {}, []
    for points, normals, kind, rgb, uvs in tris:
        srgb = [round(255 * min(1, max(0, v)) ** (1 / 2.2)) for v in rgb]
        for p, n, uv in zip(points, normals, uvs):
            if n.length_squared < 0.01:
                n = (points[1] - points[0]).cross(points[2] - points[0])
            n = n.normalized()
            key = struct.pack('<3h3bB3Bx2H', round(p.x * scale), round(p.z * scale), round(-p.y * scale),
                              round(n.x * 127), round(n.z * 127), round(-n.y * 127), kind, *srgb,
                              *(round(min(1, max(0, v)) * 65535) for v in (uv[0], 1 - uv[1])))
            indices.append(vertices.setdefault(key, len(vertices)))
    assert len(vertices) < 65536, len(vertices)
    data = b''.join(vertices) + struct.pack('<%dH' % len(indices), *indices)
    return [len(vertices), base64.b64encode(data).decode()]


def wheel_unit(tris, centre, radius, width):
    for t in tris:
        t.p = [Vector(((p.x - centre.x) / width, (p.y - centre.y) / radius, (p.z - centre.z) / radius)) for p in t.p]
    return tris


def finish(name, body, wheel, axles, texture, budgets, flatten=True, built=(), person=None):
    # built parts are already minimal; a rider gets its own budget so the bike does not starve it
    fixed = lambda tris: decimate(tris, 10 ** 9, False) if tris else []
    near, far = decimate(body, budgets[0], flatten), decimate(chunky(body, 0.3), budgets[1], flatten)
    near, far = near + fixed(list(built)), far + fixed(chunky(list(built), 0.5))
    if person:
        near, far = near + decimate(person[0], person[1], False), far + decimate(person[0], person[2], False)
    wheel = single_sided(wheel)
    w_near, w_far = decimate(wheel, budgets[2], flatten), decimate(wheel, budgets[3], flatten)
    print(name, 'triangles near', len(near), 'far', len(far), 'wheel', len(w_near), len(w_far), flush=True)
    if PREVIEW:
        preview(name, near, axles, w_near, texture)
    return dict(length=round(max(p.y for t in near for p in t[0]) - min(p.y for t in near for p in t[0]), 3),
                near=pack(near), far=pack(far), wheel=pack(w_near, 10000), wheelFar=pack(w_far, 10000),
                axles=axles, tex=texture)


def preview(name, body, axles, wheel, texture):
    """Workbench renders of the baked result, wheels in place, for checking by eye."""
    path = PREVIEW / (name + '-tex.jpg')
    path.write_bytes(base64.b64decode(texture.split(',')[1]))
    image = bpy.data.images.load(str(path))
    tris = list(body)
    for x, z, radius, width in axles:
        for side in ((-1, 1) if x else (1,)):
            for points, normals, kind, rgb, uvs in wheel:
                moved = [Vector((side * (x + p.x * width), -z + side * p.y * radius, radius + p.z * radius)) for p in points]
                tris.append((moved, normals, kind, rgb, uvs))
    mesh = bpy.data.meshes.new('p')
    mesh.from_pydata([p for t in tris for p in t[0]], [], [(i, i + 1, i + 2) for i in range(0, len(tris) * 3, 3)])
    layer = mesh.uv_layers.new()
    mats = {}
    for poly, (points, normals, kind, rgb, uvs) in zip(mesh.polygons, tris):
        colour = (0.45, 0.02, 0.03) if kind == PAINT else (0.6, 0, 0) if kind == TAIL else (1, 0.9, 0.6) if kind == HEAD else rgb
        key = (tuple(round(v, 2) for v in colour), kind in (PAINT, GLASS, TAIL, HEAD))
        if key not in mats:
            mats[key] = len(mats)
            mat = bpy.data.materials.new('p')
            mat.use_nodes = True
            mat.diffuse_color = (*colour, 1)
            node = mat.node_tree.nodes.new('ShaderNodeTexImage')
            node.image = image
            if key[1] or tuple(rgb) != (1.0, 1.0, 1.0):
                node.image = bpy.data.images.new('flat', 1, 1)
                node.image.pixels[:] = [v ** (1 / 2.2) for v in colour] + [1]
            mat.node_tree.nodes.active = node
            mesh.materials.append(mat)
        poly.material_index = mats[key]
        for loop, uv in zip(poly.loop_indices, uvs):
            layer.data[loop].uv = uv
    obj = bpy.data.objects.new('p', mesh)
    scene = bpy.context.scene
    for other in list(scene.collection.objects):
        bpy.data.objects.remove(other)
    scene.collection.objects.link(obj)
    scene.render.engine = 'BLENDER_WORKBENCH'
    scene.display.shading.light = 'STUDIO'
    scene.display.shading.color_type = 'TEXTURE'
    scene.render.resolution_x, scene.render.resolution_y = 800, 500
    camera = bpy.data.cameras.new('c')
    camera.type, camera.ortho_scale = 'ORTHO', max(obj.dimensions) * 1.08
    cam = bpy.data.objects.new('c', camera)
    scene.collection.objects.link(cam)
    scene.camera = cam
    centre = Vector((0, 0, obj.dimensions.z / 2))
    for i, (azimuth, elevation) in enumerate([(-90, 0), (90, 0), (0, 4), (180, 4), (-35, 14), (145, 14)]):
        a, e = math.radians(azimuth), math.radians(elevation)
        d = Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))
        cam.location = centre + d * 40
        cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
        scene.render.filepath = str(PREVIEW / ('%s_%d.png' % (name, i)))
        bpy.ops.render.render(write_still=True)


def bounds(points, axis):
    return min(p[axis] for p in points), max(p[axis] for p in points)


# ---------- city bus and double-decker (MAZ 203) ----------
def bus_sources():
    source = load('c42b7bae')
    turn = Matrix.Rotation(-math.pi / 2, 4, 'Z')  # the source faces +X
    everything = [turn @ p for points, _, _ in source for p in points]
    body_width = [turn @ p for points, m, _ in source if m.name == 'Color_F06' for p in points]
    cx = sum(bounds(body_width, 0)) / 2
    cy = sum(bounds(everything, 1)) / 2
    ground = bounds(everything, 2)[0]
    k = 11.6 / (bounds(everything, 1)[1] - bounds(everything, 1)[0])
    kx = 2.5 / (bounds(body_width, 0)[1] - bounds(body_width, 0)[0])

    def place(p):
        q = turn @ p
        return Vector(((q.x - cx) * kx, (q.y - cy) * k, (q.z - ground) * k))

    wheel_image = next(n for n in bpy.data.materials['maz203_koleso'].node_tree.nodes if n.type == 'TEX_IMAGE').image
    atlas = np.ones((512, 256, 4), np.float32)
    atlas[:256] = shrink(pixels(wheel_image), 256, 256)
    white = (0.5, 0.2)  # bottom half of the atlas
    interior = ('Carpet', 'Wood', 'Fencing', 'sh203', 'Metal_')
    tris = []
    for points, material, uv in source:
        name = material.name
        if name.startswith(interior):
            continue
        rgb = base_colour(material)
        kind = PLAIN
        if name == 'Color_F06':
            kind, rgb = PAINT, (1, 1, 1)
        elif name.startswith('Translucent') or name in ('Color_002_1', 'Color_002_2'):
            kind, rgb = GLASS, (0.018, 0.028, 0.036)
        elif max(rgb) < 0.13:
            kind = TRIM
        elif name.startswith('Color_006') or name == 'Color_003_1':
            kind = METAL
        out_uv = [white] * 3
        if name == 'maz203_koleso':
            rgb, out_uv = (1, 1, 1), [(u % 1.0001, 0.5 + (v % 1.0001) * 0.5) for u, v in uv]
        tris.append(Tri([place(p) for p in points], kind, rgb, out_uv))
    # Wheels: everything inside the tyre cylinder at the two axles, outboard of the chassis.
    radius = 18.5 * k
    axle_y = [-(x * 1.0) for x in (443.87, 210.57)]
    axle_y = [(y - cy) * k for y in axle_y]
    body, wheel = [], []
    for t in tris:
        hit = None
        for y in axle_y:
            if all(math.hypot(p.y - y, p.z - radius) < radius * 1.012 and abs(p.x) > 0.62 for p in t.p):
                hit = y
        if hit is None:
            body.append(t)
        elif hit == axle_y[0] and sum(p.x for p in t.p) > 0:
            wheel.append(t)
    lo, hi = bounds([p for t in wheel for p in t.p], 0)
    centre = Vector(((lo + hi) / 2, axle_y[0], radius))
    width = hi - lo
    track = (lo + hi) / 2
    axles = [[round(track, 3), round(-y, 3), round(radius, 3), round(width, 3)] for y in axle_y]
    wheel = wheel_unit(wheel, centre, radius, width)
    return body, wheel, axles, jpeg(atlas), white


def bus_lamps(body, white, top=None):
    front, rear = bounds([p for t in body for p in t.p], 1)
    out = []
    for k in (-1, 1):
        out += box(k * 1.0, rear - 0.015, 1.02, 0.14, 0.07, 0.36, TAIL, (0.55, 0.006, 0.004), white)
        out += box(k * 0.82, front + 0.025, 0.72, 0.36, 0.07, 0.15, HEAD, (0.85, 0.88, 0.92), white)
        if top:
            out += box(k * 1.02, rear - 0.01, top - 0.2, 0.13, 0.05, 0.1, TAIL, (0.55, 0.006, 0.004), white)
    out += box(0, rear - 0.01, 0.78, 0.52, 0.03, 0.13, PLAIN, (0.75, 0.74, 0.68), white)
    out += box(0, front + 0.01, 0.55, 0.52, 0.03, 0.13, PLAIN, (0.75, 0.74, 0.68), white)
    return out


def bake_bus(fleet):
    body, wheel, axles, texture, white = bus_sources()
    body = visible(single_sided(body))
    body += bus_lamps(body, white)
    copy = lambda tris: [Tri(list(t.p), t.kind, t.rgb, list(t.uv)) for t in tris]
    fleet['bus'] = finish('bus', body, copy(wheel), axles, texture, (13000, 2600, 620, 110))

    # Double-decker: the window band and roof of the plain (doorless) side, mirrored and stacked.
    sill = 1.14
    height = bounds([p for t in body for p in t.p if t.kind == PAINT], 2)[1]
    lift = Vector((0, 0, height - sill))
    half = clip(clip([t for t in body if t.kind not in (TAIL, HEAD)], 2, sill, 1), 0, 0, 1)
    upper = [Tri([p + lift for p in t.p], t.kind, t.rgb, list(t.uv)) for t in half]
    upper += [Tri([Vector((-p.x, p.y, p.z)) + lift for p in reversed(t.p)], t.kind, t.rgb, list(reversed(t.uv))) for t in half]
    decker = visible(body + upper)
    decker += bus_lamps(decker, white, height * 2 - sill)
    fleet['decker'] = finish('decker', decker, copy(wheel), axles, texture, (16500, 3400, 620, 110))


# ---------- box truck: Isuzu FFR cab and chassis with a box body built here ----------
def slab(x0, x1, y0, y1, z0, z1, kind, rgb):
    """Axis-aligned box from its extents, textured white."""
    return box((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, kind, rgb, WHITE)


def lettering(body, side, centre, size, rgb, width):
    """Flat text on the box wall at x = side * width, reading correctly from outside."""
    curve = bpy.data.curves.new('t', 'FONT')
    curve.body, curve.size, curve.align_x, curve.align_y = body, size, 'CENTER', 'CENTER'
    curve.resolution_u = 2
    obj = bpy.data.objects.new('t', curve)
    bpy.context.scene.collection.objects.link(obj)
    mesh = bpy.data.meshes.new_from_object(obj.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    mesh.calc_loop_triangles()
    out = [Tri([Vector((side * width, centre[0] + side * mesh.vertices[i].co.x, centre[1] + mesh.vertices[i].co.y))
                for i in t.vertices], PLAIN, rgb, [WHITE] * 3) for t in mesh.loop_triangles]
    bpy.data.objects.remove(obj)
    return out


def cargo_box(rear):
    """Ribbed aluminium box, rear doors, underride bar and side guards. Front is -Y."""
    white, alu, dark, black = (0.66, 0.67, 0.68), (0.42, 0.44, 0.46), (0.045, 0.047, 0.05), (0.012, 0.012, 0.013)
    red, amber, glow = (0.42, 0.008, 0.006), (0.75, 0.27, 0.008), (0.55, 0.006, 0.004)
    front, half, floor, roof = -2.0, 1.19, 1.08, 3.42
    out = slab(-half, half, front, rear - 0.05, floor, roof, PLAIN, white)
    for side in (-1, 1):
        x = lambda a, b: (min(side * a, side * b), max(side * a, side * b))
        for i in range(1, 14):  # pressed seams
            y = front + i * (rear - 0.05 - front) / 14
            out += slab(*x(half, half + 0.006), y - 0.012, y + 0.012, floor + 0.1, roof - 0.1, PLAIN, (0.4, 0.41, 0.43))
        out += slab(*x(half - 0.02, half + 0.03), front - 0.01, rear - 0.05, floor - 0.02, floor + 0.11, METAL, alu)
        out += slab(*x(half - 0.02, half + 0.03), front - 0.01, rear - 0.05, roof - 0.09, roof + 0.02, METAL, alu)
        for y in (front, rear - 0.13):  # corner posts
            out += slab(*x(half - 0.05, half + 0.035), y - 0.01, y + 0.08, floor, roof, METAL, alu)
        # the stripe takes the fleet colour of the cab
        out += slab(*x(half, half + 0.012), front + 0.09, rear - 0.14, floor + 0.36, floor + 0.62, PAINT, (1, 1, 1))
        out += slab(*x(half, half + 0.012), front + 0.09, rear - 0.14, floor + 0.68, floor + 0.74, PAINT, (1, 1, 1))
        mid = (front + rear) / 2
        out += lettering('KAIJU FREIGHT', side, (mid, floor + 1.52), 0.5, (0.018, 0.022, 0.05), half + 0.014)
        out += lettering('WE MOVE MOUNTAINS', side, (mid, floor + 1.08), 0.21, (0.3, 0.012, 0.02), half + 0.014)
        # side guard rails between the axles, marker lamps, mud flaps
        for z in (0.56, 0.82):
            out += slab(*x(1.1, 1.14), -1.0, 0.9, z, z + 0.1, METAL, alu)
        for y in (-0.92, 0.0, 0.82):
            out += slab(*x(1.06, 1.1), y, y + 0.06, 0.55, floor, TRIM, dark)
        for y in (front + 0.35, 0.3, rear - 0.55):
            out += slab(*x(half + 0.025, half + 0.045), y, y + 0.1, floor + 0.02, floor + 0.07, PLAIN, amber)
        out += slab(*x(0.6, 1.13), 2.32, 2.35, 0.3, 0.94, RUBBER, black)
        out += slab(*x(0.6, 1.13), 1.0, 2.4, 0.91, 0.97, TRIM, dark)  # rear wheel arch board
        # rear doors: lock rods, keepers, hinges
        for at in (0.2, 0.74):
            out += slab(*x(at, at + 0.035), rear - 0.05, rear - 0.015, floor + 0.08, roof - 0.12, METAL, alu)
            for z in (floor + 0.14, roof - 0.24):
                out += slab(*x(at - 0.04, at + 0.075), rear - 0.05, rear - 0.01, z, z + 0.07, METAL, alu)
            out += slab(*x(at - 0.02, at + 0.17), rear - 0.015, rear + 0.004, floor + 0.5, floor + 0.545, METAL, alu)
        for z in (floor + 0.3, floor + 1.05, floor + 1.8):
            out += slab(*x(half - 0.13, half - 0.01), rear - 0.05, rear - 0.025, z, z + 0.09, METAL, alu)
        out += slab(*x(1.0, 1.1), rear - 0.05, rear - 0.035, roof - 0.06, roof - 0.02, TAIL, glow)
        # tail lamp unit on the underride bar: brake lens, amber indicator, white reverse lens
        out += slab(*x(0.56, 1.14), rear - 0.11, rear - 0.01, 0.74, 0.93, TRIM, black)
        out += slab(*x(0.84, 1.1), rear - 0.015, rear + 0.008, 0.765, 0.905, TAIL, glow)
        out += slab(*x(0.72, 0.82), rear - 0.015, rear + 0.004, 0.765, 0.905, PLAIN, amber)
        out += slab(*x(0.6, 0.7), rear - 0.015, rear + 0.004, 0.765, 0.905, PLAIN, (0.55, 0.56, 0.56))
        out += slab(*x(0.42, 0.5), rear - 0.2, rear - 0.1, 0.48, floor, TRIM, dark)
        for i in range(5):  # conspicuity tape
            out += slab(*x(0.1 + i * 0.21, 0.31 + i * 0.21), rear - 0.051, rear - 0.044, floor + 0.01, floor + 0.075,
                        PLAIN, red if i % 2 else white)
    out += slab(-1.14, 1.14, rear - 0.18, rear - 0.08, 0.46, 0.58, METAL, alu)  # underride bar
    out += slab(-half, half, rear - 0.07, rear - 0.02, floor - 0.02, floor + 0.09, METAL, alu)
    out += slab(-half, half, rear - 0.07, rear - 0.02, roof - 0.09, roof + 0.02, METAL, alu)
    out += slab(-0.012, 0.012, rear - 0.052, rear - 0.044, floor + 0.09, roof - 0.09, TRIM, dark)  # door gap
    out += slab(-0.26, 0.26, rear - 0.03, rear - 0.005, 0.76, 0.9, PLAIN, (0.62, 0.6, 0.45))  # plate
    out += slab(-0.3, 0.3, rear - 0.06, rear - 0.03, 0.74, 0.93, TRIM, black)
    for k in range(-1, 2):  # roof marker lamps, front and rear
        out += slab(k * 0.14 - 0.03, k * 0.14 + 0.03, front - 0.02, front + 0.04, roof + 0.01, roof + 0.05, PLAIN, amber)
    return out


def bake_truck(fleet):
    source = load('29931659')
    pts = [p for points, _, _ in source for p in points]
    cy = sum(bounds(pts, 1)) / 2
    ground = bounds(pts, 2)[0]
    k = 7.8 / (bounds(pts, 1)[1] - bounds(pts, 1)[0])

    def place(p):
        return Vector((p.x * k * 1.07, (p.y - cy) * k, (p.z - ground) * k))

    # material -> surface and linear colour
    looks = {'carpaint': (PAINT, (1, 1, 1)), 'windowglass': (GLASS, (0.19, 0.22, 0.27)),
             'black': (TRIM, (0.016, 0.017, 0.019)), 'tire': (RUBBER, (0.013, 0.013, 0.014)),
             'material': (METAL, (0.32, 0.34, 0.36)), 'mattemetal': (METAL, (0.22, 0.23, 0.25)),
             'chrome': (METAL, (0.62, 0.64, 0.67)), 'mirror': (GLASS, (0.3, 0.36, 0.42)),
             'clearglass': (HEAD, (0.72, 0.76, 0.8)), 'orangeglass': (PLAIN, (0.75, 0.27, 0.008)),
             'blue': (PLAIN, (0.02, 0.03, 0.2)), 'LicPlate_black': (PLAIN, (0.62, 0.6, 0.45))}
    tris = []
    for points, material, _ in source:
        name = material.name
        if name not in looks:  # the interior is hidden behind opaque glass
            continue
        kind, rgb = looks[name]
        p = [place(v) for v in points]
        mid = (p[0] + p[1] + p[2]) / 3
        if kind == HEAD:
            kind, rgb = (PLAIN, (0.75, 0.27, 0.008)) if mid.z > 2.2 else (METAL, (0.45, 0.48, 0.52))
        tris.append(Tri(p, kind, rgb, [WHITE] * 3))

    # front wheel on the +X side: tyre, rim and hub
    radius = 0.39
    treads = [p for t in tris for p in t.p if t.kind == RUBBER and p.z < 0.03]
    axle_y = []
    for sign in (-1, 1):
        ys = [p.y for p in treads if p.y * sign > 0]
        axle_y.append((min(ys) + max(ys)) / 2)
    front_tread = [p.x for p in treads if p.y < 0 and p.x > 0]
    rear_tread = sorted(abs(p.x) for p in treads if p.y > 0)
    body, wheel = [], []
    for t in tris:
        hit = None
        for y in axle_y:
            if all(math.hypot(p.y - y, p.z - radius) < radius * 1.04 and abs(p.x) > 0.6 for p in t.p) \
                    and min(p.x for p in t.p) * max(p.x for p in t.p) > 0:
                hit = y
        if hit is None:
            body.append(t)
        elif hit == axle_y[0] and sum(p.x for p in t.p) > 0:
            wheel.append(t)
    lo, hi = bounds([p for t in wheel for p in t.p], 0)
    width = hi - lo
    centre = Vector(((lo + hi) / 2, axle_y[0], radius))
    front_x = (min(front_tread) + max(front_tread)) / 2
    offset = (lo + hi) / 2 - front_x
    # twin rear tyres: the same wheel drawn twice on each side
    twin = (rear_tread[0] + rear_tread[-1]) / 2, (rear_tread[-1] - rear_tread[0]) / 2
    xs = [(lo + hi) / 2, twin[0] + twin[1] / 2 + offset * 0.4, twin[0] - twin[1] / 2]
    axles = [[round(xs[0], 3), round(-axle_y[0], 3), radius, round(width, 3)]]
    axles += [[round(x, 3), round(-axle_y[1], 3), radius, round(min(width, twin[1] * 0.96), 3)] for x in xs[1:]]
    print('truck axles', axles, flush=True)
    wheel = wheel_unit(wheel, centre, radius, width)
    body = chunky(visible(body), 0.11)
    lamps = []
    for side in (-1, 1):
        at = [p for t in body for p in t.p if abs(p.x - side * 0.82) < 0.06 and abs(p.z - 1.09) < 0.05]
        nose = bounds(at, 1)[0]
        lamps += slab(side * 0.82 - 0.1, side * 0.82 + 0.1, nose - 0.012, nose + 0.02, 1.05, 1.14, HEAD, (0.85, 0.88, 0.92))
    white = jpeg(np.ones((8, 8, 4), np.float32))
    fleet['truck'] = finish('truck', body, wheel, axles, white, (13000, 2000, 620, 110), False,
                            cargo_box(3.9) + lamps)


# ---------- motorcycle and rider ----------
BIKE_BONES = ['Pelvis', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head'] + [
    side + ' ' + name for side in 'LR'
    for name in ('Clavicle', 'UpperArm', 'Forearm', 'Hand', 'Thigh', 'Calf', 'Foot', 'Toe0')]
TILE_W, TILE_H = 4, 2


def tile_uv(slot, u, v):
    """Blender-style uv (v up) inside tile `slot` of the 4 x 2 atlas."""
    u, v = min(0.996, max(0.004, u)), min(0.996, max(0.004, v))
    return ((slot % TILE_W + u) / TILE_W, 1 - (slot // TILE_W + 1 - v) / TILE_H)


def wrapped(uv):
    base = [math.floor(min(c[a] for c in uv) + 1e-4) for a in (0, 1)]
    return [(c[0] - base[0], c[1] - base[1]) for c in uv]


def tile_of(image, size=384):
    image.scale(size, size)
    return pixels(image).copy()


def pose_rider(armature):
    """Skinning matrices that sit the avatar on the bike: feet on the pegs, hands on the grips."""
    rest = {n: armature.matrix_world @ armature.data.bones['Bip01 ' + n].matrix_local for n in BIKE_BONES}
    parents = {}
    for n in BIKE_BONES[1:]:
        b = armature.data.bones['Bip01 ' + n].parent
        while b.name.replace('Bip01 ', '') not in BIKE_BONES:
            b = b.parent
        parents[n] = b.name.replace('Bip01 ', '')
    lean = {'Pelvis': 14, 'Spine': 22, 'Spine1': 30, 'Spine2': 36, 'Neck': 24, 'Head': 4}
    seat = Vector((0, 0.27, 1.0))
    skin, quats = {}, {}

    def aim(name, child, direction):
        along = rest[child].translation - rest[name].translation
        turn = along.normalized().rotation_difference(direction.normalized())
        return turn @ rest[name].to_quaternion()

    def reach(start, target, l1, l2, pole):
        """Two-bone IK: the middle joint, bent towards pole."""
        d = target - start
        length = min(d.length, (l1 + l2) * 0.999)
        d.normalize()
        along = (l1 * l1 - l2 * l2 + length * length) / (2 * length)
        side = pole - d * pole.dot(d)
        side.normalize()
        return start + d * along + side * math.sqrt(max(0, l1 * l1 - along * along))

    for name in BIKE_BONES:
        parent = parents.get(name)
        position = seat if parent is None else skin[parent] @ rest[name].translation
        side = 1 if name[0] == 'L' else -1  # the avatar faces -Y, so its left is +X
        part = name[2:]
        if name in lean:
            q = Matrix.Rotation(math.radians(lean[name]), 3, 'X').to_quaternion() @ rest[name].to_quaternion()
        elif part == 'Clavicle':
            q = Matrix.Rotation(math.radians(lean['Spine2']), 3, 'X').to_quaternion() @ rest[name].to_quaternion()
        elif part in ('UpperArm', 'Thigh'):
            lower, end = (name.replace('UpperArm', 'Forearm'), name.replace('UpperArm', 'Hand')) if part == 'UpperArm' \
                else (name.replace('Thigh', 'Calf'), name.replace('Thigh', 'Foot'))
            l1 = (rest[lower].translation - rest[name].translation).length
            l2 = (rest[end].translation - rest[lower].translation).length
            target = Vector((side * 0.27, -0.245, 1.19)) if part == 'UpperArm' else Vector((side * 0.19, 0.04, 0.43))
            pole = Vector((side * 0.8, 0.3, -0.6)) if part == 'UpperArm' else Vector((side * 0.3, -1, 0.3))
            joint = reach(position, target, l1, l2, pole)
            q = aim(name, lower, joint - position)
            quats[lower] = aim(lower, end, target - joint)
        elif part in ('Forearm', 'Calf'):
            q = quats[name]
        elif part == 'Hand':
            lower = name.replace('Hand', 'Forearm')
            q = quats[lower] @ rest[lower].to_quaternion().inverted() @ rest[name].to_quaternion()
        else:  # feet stay level
            q = rest[name].to_quaternion()
        posed = Matrix.Translation(position) @ q.to_matrix().to_4x4()
        rest_frame = Matrix.Translation(rest[name].translation) @ rest[name].to_quaternion().to_matrix().to_4x4()
        skin[name] = posed @ rest_frame.inverted()
    return skin


def rider(folder, slot):
    """Rocketbox avatar posed on the bike, in riding clothes. Returns its triangles, atlas tile and head centre."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=str(folder / (folder.name + '.fbx')))
    armature = next(o for o in bpy.context.scene.objects if o.type == 'ARMATURE')
    body = max((o for o in bpy.context.scene.objects if o.type == 'MESH'), key=lambda o: len(o.data.vertices))
    bpy.context.view_layer.update()
    skin = pose_rider(armature)
    mesh = body.data
    mesh.calc_loop_triangles()
    groups = [g.name.replace('Bip01 ', '') for g in body.vertex_groups]
    bone_parent = {b.name.replace('Bip01 ', ''): b.parent.name.replace('Bip01 ', '')
                   for b in armature.data.bones if b.parent}
    moved, part = [], []
    for v in mesh.vertices:
        rest = body.matrix_world @ v.co
        total, out, best = 0, Vector(), (0, 'Spine')
        for g in v.groups:
            name = groups[g.group]
            while name not in BIKE_BONES and name in bone_parent:
                name = bone_parent[name]
            if name not in skin:
                name = 'Pelvis'
            out += (skin[name] @ rest) * g.weight
            total += g.weight
            best = max(best, (g.weight, name))
        moved.append(out / total if total else skin['Pelvis'] @ rest)
        part.append(best[1])
    uvs = mesh.uv_layers[0].data
    tris, head = [], []
    for t in mesh.loop_triangles:
        material = mesh.materials[t.material_index].name.lower()
        points = [moved[i] for i in t.vertices]
        if 'head' in material:
            head += points
            continue
        if 'opacity' in material:
            continue
        where = part[t.vertices[0]]
        rgb = (0.085, 0.092, 0.11)  # jacket
        if where[2:] in ('Thigh', 'Calf') or where == 'Pelvis':
            rgb = (0.1, 0.13, 0.21)  # riding jeans
        if where[2:] in ('Hand', 'Foot', 'Toe0'):
            rgb = (0.016, 0.016, 0.018)  # gloves and boots
        uv = wrapped([tuple(uvs[l].uv) for l in t.loops])
        tris.append(Tri(points, TRIM, rgb, [tile_uv(slot, *c) for c in uv]))
    image = bpy.data.images.load(str(sorted(folder.glob('*_body_color.tga'))[0]))
    lo = [bounds(head, i) for i in range(3)]
    return tris, tile_of(image), Vector([(a + b) / 2 for a, b in lo])


def helmet(centre):
    """Full-face helmet: painted shell, dark visor across the front, black neck roll."""
    out, around, down = [], 20, 12

    def at(i, j):
        a, b = math.tau * i / around, math.pi * j / down
        n = Vector((math.sin(b) * math.sin(a), -math.sin(b) * math.cos(a), math.cos(b)))
        chin = 1 + 0.16 * max(0, -n.y) * max(0, min(1, -n.z * 2.5))
        return centre + Vector((n.x * 0.124, n.y * 0.148 * chin, n.z * 0.134)), n

    for i in range(around):
        for j in range(down):
            corners = [at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)]
            mid = sum((c[1] for c in corners), Vector()) / 4
            kind, rgb = PAINT, (1, 1, 1)
            if mid.y < -0.3 and -0.34 < mid.z < 0.36:
                kind, rgb = GLASS, (0.07, 0.09, 0.12)
            elif mid.z < -0.72:
                kind, rgb = RUBBER, (0.012, 0.012, 0.013)
            p = [c[0] for c in corners]
            for a, b, c in ((0, 1, 2), (0, 2, 3)):
                if (p[b] - p[a]).cross(p[c] - p[a]).length > 1e-6:
                    out.append(Tri([p[a], p[b], p[c]], kind, rgb, [WHITE_BIKE] * 3))
    # neck gaiter down into the collar
    out += box(centre.x, centre.y + 0.035, centre.z - 0.15, 0.13, 0.13, 0.14, RUBBER, (0.012, 0.012, 0.014), WHITE_BIKE)
    return out


WHITE_BIKE = tile_uv(7, 0.5, 0.5)


def bake_bike(fleet):
    person, person_tile, head = rider(SOURCES / 'av' / 'Male_Adult_06', 6)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(SOURCES / '693e83d8.glb'))
    turn = Matrix.Rotation(math.pi, 4, 'Z')  # the source faces +Y
    meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    pts = [turn @ (o.matrix_world @ v.co) for o in meshes for v in o.data.vertices]
    ground = bounds(pts, 2)[0]
    cy = sum(bounds(pts, 1)) / 2
    k = 2.3 / (bounds(pts, 1)[1] - bounds(pts, 1)[0])
    slots = {'Main': 0, 'Main2': 1, 'Engine1': 2, 'Black_props': 3, 'Shiny_props': 4, 'Wheels': 5}
    atlas = np.ones((TILE_H * 384, TILE_W * 384, 4), np.float32)

    def put(slot, tile):
        r, c = divmod(slot, TILE_W)
        atlas[r * 384:(r + 1) * 384, c * 384:(c + 1) * 384] = tile

    put(6, person_tile)
    tris, wheels = [], []
    for obj in meshes:
        mesh = obj.data
        material = mesh.materials[0]
        name = material.name
        mesh.calc_loop_triangles()
        uvs = mesh.uv_layers.active.data
        tile = painted = None
        if name in slots:
            node = material.node_tree.nodes['Principled BSDF'].inputs['Base Color'].links[0].from_node
            tile = tile_of(node.image)
            if name.startswith('Main'):  # yellow bodywork becomes neutral, so the fleet colour can tint it
                r, g, b = tile[..., 0], tile[..., 1], tile[..., 2]
                painted = (r > 0.3) & (g > 0.18) & (b < g * 0.62) & (r > b * 2)
                tile[..., :3][painted] = np.clip(r[painted] * 1.08, 0, 1)[:, None]
            put(slots[name], tile)
        for t in mesh.loop_triangles:
            p = [turn @ (obj.matrix_world @ mesh.vertices[i].co) for i in t.vertices]
            p = [Vector((v.x * k, (v.y - cy) * k, (v.z - ground) * k)) for v in p]
            mid = (p[0] + p[1] + p[2]) / 3
            uv = wrapped([tuple(uvs[l].uv) for l in t.loops])
            kind, rgb, out = PLAIN, (1, 1, 1), [WHITE_BIKE] * 3
            if name == 'Glass':
                kind, rgb = GLASS, (0.12, 0.15, 0.19)
            elif name == 'Lights':
                if abs(mid.x) > 0.09:
                    rgb = (0.75, 0.27, 0.008)
                elif mid.y > 0:
                    kind, rgb = TAIL, (0.55, 0.006, 0.004)
                else:
                    kind, rgb = HEAD, (0.75, 0.78, 0.82)
            else:
                out = [tile_uv(slots[name], *c) for c in uv]
                kind = {'Engine1': METAL, 'Shiny_props': METAL, 'Black_props': TRIM, 'Wheels': PLAIN}.get(name, PLAIN)
                if painted is not None:
                    hits = 0
                    for a, b, c in ((0.34, 0.33, 0.33), (0.7, 0.15, 0.15), (0.15, 0.7, 0.15), (0.15, 0.15, 0.7)):
                        u, v = (uv[0][i] * a + uv[1][i] * b + uv[2][i] * c for i in (0, 1))
                        hits += bool(painted[min(383, int((1 - v % 1) * 384)), int(u % 1 * 384) % 384])
                    if hits >= 2:
                        kind = PAINT
            (wheels if name == 'Wheels' else tris).append(Tri(p, kind, rgb, out))
    radius = bounds([p for t in wheels for p in t.p], 2)[1] / 2
    axles, wheel = [], []
    halves = [[t for t in wheels if sum(p.y for p in t.p) * sign > 0] for sign in (-1, 1)]
    for sign, mine in zip((-1, 1), halves):
        lo, hi = bounds([p for t in mine for p in t.p], 1)
        width = bounds([p for t in mine for p in t.p], 0)
        axles.append([0, round(-(lo + hi) / 2, 3), round(radius, 3), round(width[1] - width[0], 3)])
        if sign < 0:
            wheel = wheel_unit(mine, Vector((0, (lo + hi) / 2, radius)), radius, width[1] - width[0])
    rear = bounds([p for t in tris for p in t.p], 1)[1]
    tris += box(0, rear - 0.02, 0.7, 0.2, 0.012, 0.13, PLAIN, (0.62, 0.6, 0.45), WHITE_BIKE)  # plate
    print('bike axles', axles, 'head', [round(v, 2) for v in head], flush=True)
    fleet['bike'] = finish('bike', visible(tris), wheel, axles, jpeg(atlas), (8500, 1300, 1100, 160), False,
                           helmet(head + Vector((0, -0.01, -0.005))), (person, 4200, 700))


fleet = {}
bake_bus(fleet)
bake_truck(fleet)
bake_bike(fleet)
OUT.write_text('// Generated by tools/bake-heavy.py. Sources in CREDITS.md.\n'
               'window.HEAVY_BODIES = ' + json.dumps(fleet) + ';\n')
print('wrote', OUT.stat().st_size, flush=True)
