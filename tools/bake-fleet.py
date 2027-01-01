#!/usr/bin/env python3
"""Bake real CC BY 4.0 Objaverse trucks, trailers, van, pickup, ambulance and helicopter.

usage:
  Blender -b --factory-startup -P tools/bake-fleet.py -- <source-dir> [--preview <dir>]

Reads downloaded GLBs in <source-dir>:
  29931659.glb  Isuzu FFR cab/chassis (boxtruck)
  59889032.glb  Scania tractor (semi & tanker tractor)
  cd9a5677.glb  Dry-van freight trailer (semi trailer)
  055c6431.glb  3-axle fuel tanker trailer (tanker trailer)
  679354c1.glb  1963 Chevrolet C10 pickup (pickup)
  152f6280.glb  Mercedes-Benz Sprinter cargo van (van)
  1061168f.glb  Emergency ambulance (ambulance)
  29e962af.glb  2003 Town Car, stretched (limo)
  8dda855f.glb  Bell 429 civilian helicopter (dist/models/heli.js)

Keeps existing bus, decker and bike (with Rocketbox rider) from dist/models/heavy.js.
All sources are credited in CREDITS.md.
"""
import base64, json, math, os, random, re, struct, sys, tempfile
from dataclasses import dataclass
from pathlib import Path

import bpy, bmesh
import numpy as np
from mathutils import Matrix, Vector

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
SOURCES = Path(ARGS[0]) if ARGS else Path('.')
PREVIEW = Path(ARGS[ARGS.index('--preview') + 1]) if '--preview' in ARGS else None
ROOT = Path(__file__).resolve().parents[1] / 'dist' / 'models'
HEAVY_OUT = ROOT / 'heavy.js'
HELI_OUT = ROOT / 'heli.js'

PAINT, GLASS, TRIM, METAL, TAIL, HEAD, PLAIN, RUBBER = range(8)


@dataclass
class Tri:
    p: tuple       # 3 Blender Vectors (Z up, -Y front)
    kind: int
    rgb: tuple     # sRGB 0..1
    uv: tuple      # 3 (u, v) in 0..1, v top-down (flipY=false in Three)


def clamp(v, lo, hi):
    return lo if v < lo else hi if v > hi else v


# ---------------------------------------------------------------- image helpers
def img_to_arr(img):
    w, h = img.size
    a = np.empty(w * h * 4, np.float32)
    img.pixels.foreach_get(a)
    # Blender stores bottom row first; flip to top row first.
    return np.clip(a.reshape(h, w, 4)[::-1].copy(), 0.0, 1.0)


def resize_arr(a, w, h):
    H, W = a.shape[:2]
    while W >= w * 2:
        a = 0.5 * (a[:, 0::2] + a[:, 1::2]); W //= 2
    while H >= h * 2:
        a = 0.5 * (a[0::2] + a[1::2]); H //= 2
    if W != w:
        x = (np.arange(w) + 0.5) * W / w - 0.5
        i = np.clip(np.floor(x).astype(int), 0, W - 1)
        j = np.minimum(i + 1, W - 1)
        f = np.clip(x - i, 0, 1)[None, :, None]
        a = a[:, i] * (1 - f) + a[:, j] * f
    if H != h:
        y = (np.arange(h) + 0.5) * H / h - 0.5
        i = np.clip(np.floor(y).astype(int), 0, H - 1)
        j = np.minimum(i + 1, H - 1)
        f = np.clip(y - i, 0, 1)[:, None, None]
        a = a[i] * (1 - f) + a[j] * f
    return a


def arr_to_jpeg_uri(a, quality=84):
    """Encode top-row-first float RGBA/RGB array (0..1) to data:image/jpeg;base64,..."""
    h, w = a.shape[:2]
    if a.shape[2] == 3:
        rgba = np.ones((h, w, 4), np.float32)
        rgba[..., :3] = np.clip(a, 0.0, 1.0)
    else:
        rgba = np.clip(a, 0.0, 1.0).copy()
        rgba[..., 3] = 1.0
    img = bpy.data.images.new('_enc', w, h, alpha=False)
    img.pixels.foreach_set(rgba[::-1].ravel())
    scn = bpy.context.scene
    scn.render.image_settings.file_format = 'JPEG'
    scn.render.image_settings.quality = quality
    scn.render.image_settings.color_mode = 'RGB'
    with tempfile.NamedTemporaryFile(suffix='.jpg', delete=False) as tf:
        tmp = tf.name
    try:
        img.save_render(tmp, scene=scn)
        data = Path(tmp).read_bytes()
    finally:
        bpy.data.images.remove(img)
        if os.path.exists(tmp):
            os.remove(tmp)
    return 'data:image/jpeg;base64,' + base64.b64encode(data).decode()


def tile_uv(rect, u, v):
    x0, y0, x1, y1 = rect
    # Keep UV strictly inside inset cell to avoid bleeding across atlas borders.
    pad = 0.004
    uu = clamp(u % 1.0, pad, 1.0 - pad)
    vv = clamp((1.0 - (v % 1.0)), pad, 1.0 - pad)  # convert Blender bottom-up V to top-down
    return (x0 + uu * (x1 - x0), y0 + vv * (y1 - y0))


def linear_to_srgb(c):
    return tuple(clamp(pow(max(v, 0.0), 1.0 / 2.2), 0.0, 1.0) for v in c[:3])


def mat_base_info(mat):
    """Return (srgb_tuple, image_or_None) from a glTF Principled BSDF material."""
    if not mat or not mat.use_nodes:
        return ((0.78, 0.78, 0.78), None)
    bsdf = next((n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
    if not bsdf:
        return ((0.78, 0.78, 0.78), None)
    inp = bsdf.inputs['Base Color']
    if inp.is_linked:
        src = inp.links[0].from_node
        visited = set()
        while src and src not in visited:
            visited.add(src)
            if src.type == 'TEX_IMAGE' and src.image and src.image.size[0] > 0:
                return ((1.0, 1.0, 1.0), src.image)
            nxt = next((l.from_node for i in src.inputs if i.is_linked for l in i.links), None)
            src = nxt
    c = inp.default_value
    return (linear_to_srgb((c[0], c[1], c[2])), None)


# ---------------------------------------------------------------- mesh helpers
def load_glb(name):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(SOURCES / (name + '.glb')))
    return [o for o in bpy.context.scene.objects if o.type == 'MESH']


def world_bounds(objs):
    bpy.context.view_layer.update()
    pts = [o.matrix_world @ v.co for o in objs for v in o.data.vertices]
    if not pts:
        return Vector((0, 0, 0)), Vector((0, 0, 0))
    lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    return lo, hi


def transform_objs(objs, mat):
    # Snapshot EVERY world matrix first before modifying any parent/child!
    snaps = [(o, (mat @ o.matrix_world).copy()) for o in objs]
    for o, mw in snaps:
        o.parent = None
        o.matrix_parent_inverse = Matrix.Identity(4)
        o.matrix_basis = Matrix.Identity(4)
        o.matrix_world = Matrix.Identity(4)
        o.location = (0.0, 0.0, 0.0)
        o.rotation_mode = 'XYZ'
        o.rotation_euler = (0.0, 0.0, 0.0)
        o.scale = (1.0, 1.0, 1.0)
        o.data = o.data.copy()
        o.data.transform(mw)
        o.data.update()
    bpy.context.view_layer.update()


def orient_matrix(rot_z=0.0, scale=1.0, shift=Vector((0, 0, 0))):
    return Matrix.Translation(shift) @ Matrix.Rotation(rot_z, 4, 'Z') @ Matrix.Scale(scale, 4)


def decimate_objs(objs, target_tris):
    """Decimate each mesh proportionally so total tris approaches target_tris."""
    total = sum(max(1, sum(max(1, len(p.vertices) - 2) for p in o.data.polygons)) for o in objs)
    if total <= target_tris:
        return
    ratio = clamp(target_tris / total, 0.04, 1.0)
    deps = bpy.context.evaluated_depsgraph_get()
    for o in objs:
        poly_n = sum(max(1, len(p.vertices) - 2) for p in o.data.polygons)
        if poly_n < 18:
            continue
        mod = o.modifiers.new('Dec', 'DECIMATE')
        mod.ratio = max(ratio, 12 / max(poly_n, 1))
        mod.use_collapse_triangulate = True
        ev = o.evaluated_get(bpy.context.evaluated_depsgraph_get())
        m = bpy.data.meshes.new_from_object(ev)
        o.modifiers.remove(mod)
        o.data = m
        o.data.update()


def obj_tris(o, mat_fn, uv_rect_fn=None, default_uv=(0.02, 0.02)):
    """Extract Tri list from a Blender mesh in world space."""
    m = o.data
    m.calc_loop_triangles()
    uv_layer = m.uv_layers.active.data if m.uv_layers.active else None
    mw = o.matrix_world
    out = []
    for lt in m.loop_triangles:
        if lt.area < 1e-10:
            continue
        pts = tuple((mw @ m.vertices[i].co).copy() for i in lt.vertices)
        mid = (pts[0] + pts[1] + pts[2]) / 3.0
        mat = m.materials[lt.material_index] if lt.material_index < len(m.materials) else None
        mname = mat.name if mat else ''
        base_rgb, img = mat_base_info(mat)
        kind, rgb, rect = mat_fn(o.name, mname, mid, base_rgb, img)
        if kind is None:
            continue
        if uv_layer and rect is not None:
            uvs = tuple(tile_uv(rect, uv_layer[l].uv.x, uv_layer[l].uv.y) for l in lt.loops)
        elif uv_rect_fn is not None and uv_layer:
            uvs = tuple(uv_rect_fn(uv_layer[l].uv.x, uv_layer[l].uv.y) for l in lt.loops)
        else:
            uvs = (default_uv, default_uv, default_uv)
        out.append(Tri(pts, kind, rgb, uvs))
    return out


def pack_tris(tris, unit=1000, crease_deg=48):
    """Pack Tri list into heavy.js format: [vertCount, b64(<3h3bB3Bx2H verts + <H indices)]."""
    # Build smooth normals weighted by face area, splitting along sharp edges & material/uv jumps
    pos_key = lambda v: (round(v.x * unit), round(v.y * unit), round(v.z * unit))
    acc_n = {}
    face_n = []
    for t in tris:
        a, b, c = t.p
        fn = (b - a).cross(c - a)
        ln = fn.length
        if ln < 1e-10:
            face_n.append(None)
            continue
        fn /= ln
        face_n.append(fn)
        for v in t.p:
            k = pos_key(v)
            acc_n.setdefault(k, []).append(fn)

    cos_c = math.cos(math.radians(crease_deg))
    verts = {}
    vbuf = bytearray()
    ibuf = bytearray()
    for t, fn in zip(tris, face_n):
        if fn is None:
            continue
        # Degenerate check after quantization
        q = [(round(v.x * unit), round(v.z * unit), round(-v.y * unit)) for v in t.p]
        if q[0] == q[1] or q[1] == q[2] or q[0] == q[2]:
            continue
        r, g, b = (int(clamp(round(c * 255), 0, 255)) for c in t.rgb)
        tri_idx = []
        for v, qp, uv in zip(t.p, q, t.uv):
            ns = acc_n[pos_key(v)]
            sn = Vector((0, 0, 0))
            for o_n in ns:
                if o_n.dot(fn) >= cos_c:
                    sn += o_n
            if sn.length_squared < 1e-8:
                sn = fn
            sn.normalize()
            # Blender Z-up, -Y front -> Three (x, z, -y)
            nx = int(clamp(round(sn.x * 127), -127, 127))
            ny = int(clamp(round(sn.z * 127), -127, 127))
            nz = int(clamp(round(-sn.y * 127), -127, 127))
            u = int(clamp(round(uv[0] * 65535), 0, 65535))
            vv = int(clamp(round(uv[1] * 65535), 0, 65535))
            qx, qy, qz = (int(clamp(c, -32767, 32767)) for c in qp)
            key = struct.pack('<3h3bB3Bx2H', qx, qy, qz, nx, ny, nz, t.kind, r, g, b, u, vv)
            idx = verts.get(key)
            if idx is None:
                if len(verts) >= 65535:
                    continue
                idx = len(verts)
                verts[key] = idx
                vbuf += key
            tri_idx.append(idx)
        if len(tri_idx) == 3:
            ibuf += struct.pack('<3H', *tri_idx)
    return [len(verts), base64.b64encode(bytes(vbuf + ibuf)).decode()]


def make_wheel_tris(radius, width, tread_uv=(0.02, 0.02), rim_uv=(0.02, 0.02), segs=20, twin=False):
    """Clean procedural commercial truck wheel (rubber tire + deep steel rim + hub + lug bolts)."""
    tris = []
    offsets = [-width * 0.27, width * 0.27] if twin else [0.0]
    tw = width * (0.44 if twin else 1.0)

    def quad(a, b, c, d, kind, rgb, uv):
        tris.append(Tri((a, b, c), kind, rgb, (uv, uv, uv)))
        tris.append(Tri((a, c, d), kind, rgb, (uv, uv, uv)))

    def ring_pt(x, r, i):
        ang = i * math.tau / segs
        return Vector((x, math.sin(ang) * r, math.cos(ang) * r))

    for ox in offsets:
        x0, x1 = ox - tw / 2, ox + tw / 2
        r_rim = radius * 0.56
        r_hub = radius * 0.22
        for i in range(segs):
            j = (i + 1) % segs
            # outer tread
            quad(ring_pt(x0, radius, i), ring_pt(x1, radius, i), ring_pt(x1, radius, j), ring_pt(x0, radius, j),
                 RUBBER, (0.09, 0.09, 0.10), tread_uv)
            # sidewalls
            quad(ring_pt(x1, radius, i), ring_pt(x1, r_rim, i), ring_pt(x1, r_rim, j), ring_pt(x1, radius, j),
                 RUBBER, (0.11, 0.11, 0.12), tread_uv)
            quad(ring_pt(x0, r_rim, i), ring_pt(x0, radius, i), ring_pt(x0, radius, j), ring_pt(x0, r_rim, j),
                 RUBBER, (0.11, 0.11, 0.12), tread_uv)
            # steel rim dish
            for sx, sgn in ((x1, 1), (x0, -1)):
                in_x = sx - sgn * tw * 0.22
                pts = [ring_pt(sx, r_rim, i), ring_pt(in_x, r_rim * 0.78, i), ring_pt(in_x, r_rim * 0.78, j), ring_pt(sx, r_rim, j)]
                if sgn < 0:
                    pts.reverse()
                quad(*pts, METAL, (0.68, 0.70, 0.73), rim_uv)
                pts2 = [ring_pt(in_x, r_rim * 0.78, i), ring_pt(in_x, r_hub, i), ring_pt(in_x, r_hub, j), ring_pt(in_x, r_rim * 0.78, j)]
                if sgn < 0:
                    pts2.reverse()
                quad(*pts2, METAL, (0.58, 0.60, 0.63), rim_uv)
                cap_x = in_x + sgn * tw * 0.14
                tris.append(Tri((Vector((cap_x, 0, 0)), ring_pt(cap_x, r_hub, i if sgn > 0 else j), ring_pt(cap_x, r_hub, j if sgn > 0 else i)),
                                METAL, (0.36, 0.38, 0.42), (rim_uv, rim_uv, rim_uv)))
    return tris


def box_tris(cx, cy, cz, sx, sy, sz, kind, rgb, uv_fn=None):
    hx, hy, hz = sx / 2, sy / 2, sz / 2
    p = [Vector((cx + dx, cy + dy, cz + dz))
         for dz in (-hz, hz) for dy in (-hy, hy) for dx in (-hx, hx)]
    faces = [
        ((0, 2, 3, 1), 'bot'),
        ((4, 5, 7, 6), 'top'),
        ((0, 1, 5, 4), 'front'),  # -Y
        ((2, 6, 7, 3), 'rear'),   # +Y
        ((0, 4, 6, 2), 'left'),   # -X
        ((1, 3, 7, 5), 'right'),  # +X
    ]
    out = []
    for (a, b, c, d), side in faces:
        if uv_fn:
            u = uv_fn(side)
        else:
            u = ((0.02, 0.02), (0.02, 0.02), (0.02, 0.02), (0.02, 0.02))
        out.append(Tri((p[a], p[b], p[c]), kind, rgb, (u[0], u[1], u[2])))
        out.append(Tri((p[a], p[c], p[d]), kind, rgb, (u[0], u[2], u[3])))
    return out


# ---------------------------------------------------------------- freight box texture
def draw_freight_atlas(stripe_rgb=(0.11, 0.21, 0.36), accent_rgb=(0.82, 0.54, 0.14), seed=771):
    """1024x512 crisp weathered corrugated aluminum freight box atlas + white corner pixel."""
    W, H = 1024, 512
    img = np.ones((H, W, 3), np.float32) * 0.96
    rng = np.random.default_rng(seed)

    # Top band [0..256]: Side corrugated aluminum panels with rivet rows, grime, DOT tape, livery
    base = np.ones((256, 1024, 3), np.float32) * np.array([0.85, 0.86, 0.88], np.float32)
    xs = np.arange(1024, dtype=np.float32)
    rib = 0.036 * np.sin(xs * (math.tau / 16.0))
    seam = np.where((np.arange(1024) % 128 < 2) | (np.arange(1024) % 128 > 126), -0.14, 0.0)
    base += (rib + seam)[None, :, None]
    # Extruded top/bottom aluminum rails
    base[:14, :] = np.array([0.62, 0.64, 0.67])
    base[14:17, :] = np.array([0.36, 0.38, 0.41])
    base[232:246, :] = np.array([0.52, 0.54, 0.58])
    base[246:, :] = np.array([0.30, 0.31, 0.34])
    # Rivet dots along panel seams
    for px in range(0, 1024, 128):
        for py in range(20, 232, 16):
            rx = min(1023, px + 4)
            base[py:py + 2, rx:rx + 2] *= 0.60
    # Clean commercial logistics stripe
    base[112:152, 48:976] = np.array(stripe_rgb, np.float32) + rib[None, 48:976, None] * 0.4
    base[152:161, 48:976] = np.array(accent_rgb, np.float32) + rib[None, 48:976, None] * 0.3
    # Subtle road spray grime gradient
    gy = np.linspace(0.0, 1.0, 256, dtype=np.float32)[:, None]
    grime = np.clip((gy - 0.56) / 0.44, 0.0, 1.0) ** 1.65
    noise = rng.normal(0.0, 0.016, (256, 1024, 1)).astype(np.float32)
    base = base * (1.0 - grime[..., None] * 0.25) + noise
    streaks = rng.random((1, 1024)) ** 6
    base -= streaks[..., None] * np.clip(1.0 - gy * 1.4, 0.0, 1.0)[..., None] * 0.14
    # DOT-C2 alternating red/white reflective conspicuity tape along bottom rail
    for tx in range(24, 1000, 44):
        col = np.array([0.84, 0.10, 0.10]) if (tx // 44) % 2 == 0 else np.array([0.96, 0.96, 0.94])
        base[235:243, tx:min(1000, tx + 38)] = col
    img[:256, :] = np.clip(base, 0.0, 1.0)

    # Bottom-left [256..512, 0..512]: Rear roll-up freight door with vertical stainless lock bars & bumpers
    door = np.ones((256, 512, 3), np.float32) * np.array([0.80, 0.81, 0.82], np.float32)
    ys = np.arange(256, dtype=np.float32)[:, None]
    # Horizontal roll-up slats
    slat = np.where((np.arange(256) % 18) < 2, -0.22, 0.03 * np.sin(np.arange(256) * math.tau / 18))
    door += slat[:, None, None]
    # Dark outer frame
    door[:18, :] = np.array([0.36, 0.38, 0.42])
    door[224:, :] = np.array([0.22, 0.23, 0.26])
    door[:, :22] = np.array([0.36, 0.38, 0.42])
    door[:, 490:] = np.array([0.36, 0.38, 0.42])
    # Twin vertical stainless door lock bars + hinges
    for lx in (176, 336):
        door[16:236, lx - 6:lx + 6] = np.array([0.62, 0.65, 0.68])
        door[16:236, lx - 2:lx + 2] = np.array([0.86, 0.88, 0.90])
        door[150:176, lx - 14:lx + 14] = np.array([0.24, 0.25, 0.28])
    # Red/white DOT tape + corner taillights bar
    for tx in range(30, 480, 40):
        col = np.array([0.84, 0.10, 0.10]) if (tx // 40) % 2 == 0 else np.array([0.96, 0.96, 0.94])
        door[228:236, tx:min(480, tx + 34)] = col
    # Rear lower road grime + center latch shadow
    dy = np.linspace(0.0, 1.0, 256, dtype=np.float32)[:, None]
    door *= (1.0 - np.clip((dy - 0.62) / 0.38, 0.0, 1.0)[..., None] * 0.28)
    door += rng.normal(0.0, 0.015, (256, 512, 1)).astype(np.float32)
    img[256:512, :512] = np.clip(door, 0.0, 1.0)

    # Bottom-right [256..512, 512..1024]: Brushed roof / front nose + neutral white swatch at (530..560, 270..300)
    roof = np.ones((256, 512, 3), np.float32) * np.array([0.82, 0.83, 0.84], np.float32)
    roof += np.where(np.arange(512) % 64 < 2, -0.10, 0.0)[None, :, None]
    roof += rng.normal(0.0, 0.02, (256, 512, 1)).astype(np.float32)
    img[256:512, 512:] = np.clip(roof, 0.0, 1.0)
    img[256:296, 512:552] = 0.95  # crisp white swatch for untextured cab/trim
    return img


def make_cargo_box(y_front, y_rear, z_bot, height, width):
    """Detailed corrugated freight box mapped cleanly onto draw_freight_atlas()."""
    cy = (y_front + y_rear) / 2
    length = y_rear - y_front
    cz = z_bot + height / 2

    def uv_fn(side):
        if side in ('left', 'right'):
            return ((0.01, 0.49), (0.01, 0.01), (0.99, 0.01), (0.99, 0.49)) if side == 'left' else \
                   ((0.99, 0.49), (0.01, 0.49), (0.01, 0.01), (0.99, 0.01))
        if side == 'rear':
            return ((0.01, 0.99), (0.01, 0.51), (0.49, 0.51), (0.49, 0.99))
        return ((0.55, 0.98), (0.98, 0.98), (0.98, 0.55), (0.55, 0.55))

    white_uv = (0.52, 0.52)
    tris = box_tris(0, cy, cz, width, length, height, PLAIN, (1.0, 1.0, 1.0), uv_fn)
    # Fix exact UV orientation on left/right sides so top rail stays on top & DOT tape stays on bottom
    side_tris = []
    hx = width / 2
    for sg in (-1, 1):
        x = sg * hx
        a = Vector((x, y_front, z_bot))
        b = Vector((x, y_rear, z_bot))
        c = Vector((x, y_rear, z_bot + height))
        d = Vector((x, y_front, z_bot + height))
        ua, ub, uc, ud = (0.01, 0.49), (0.99, 0.49), (0.99, 0.01), (0.01, 0.01)
        if sg > 0:
            side_tris += [Tri((a, b, c), PLAIN, (1, 1, 1), (ua, ub, uc)), Tri((a, c, d), PLAIN, (1, 1, 1), (ua, uc, ud))]
        else:
            side_tris += [Tri((b, a, d), PLAIN, (1, 1, 1), (ua, ub, uc)), Tri((b, d, c), PLAIN, (1, 1, 1), (ua, uc, ud))]
    # Rear door exact UVs (top=0.51, bottom=0.99)
    a = Vector((-hx, y_rear, z_bot)); b = Vector((hx, y_rear, z_bot))
    c = Vector((hx, y_rear, z_bot + height)); d = Vector((-hx, y_rear, z_bot + height))
    side_tris += [Tri((a, b, c), PLAIN, (1, 1, 1), ((0.01, 0.99), (0.49, 0.99), (0.49, 0.51))),
                  Tri((a, c, d), PLAIN, (1, 1, 1), ((0.01, 0.99), (0.49, 0.51), (0.01, 0.51)))]
    # Top, bottom, front wall
    tris = side_tris
    tris += box_tris(0, cy, z_bot + height + 0.02, width + 0.04, length + 0.04, 0.05, METAL, (0.72, 0.74, 0.78))
    tris += box_tris(0, y_front + 0.02, cz, width, 0.05, height, PLAIN, (0.85, 0.86, 0.88))
    # Corner aluminum extrusions
    for sx in (-hx, hx):
        for sy in (y_front, y_rear):
            tris += box_tris(sx, sy, cz, 0.07, 0.07, height + 0.04, METAL, (0.74, 0.76, 0.80))
    # Rear rubber dock bumpers, underride step bar, mudflaps, LED marker & tail lights
    tris += box_tris(0, y_rear + 0.05, z_bot - 0.14, width * 0.92, 0.10, 0.18, TRIM, (0.12, 0.13, 0.15))
    for sx in (-hx * 0.84, hx * 0.84):
        tris += box_tris(sx, y_rear + 0.09, z_bot - 0.02, 0.14, 0.10, 0.24, RUBBER, (0.08, 0.08, 0.09))
        tris += box_tris(sx, y_rear - 0.35, z_bot - 0.42, 0.58, 0.04, 0.62, RUBBER, (0.07, 0.07, 0.08))
        # Red LED rear taillights
        tris += box_tris(sx, y_rear + 0.10, z_bot - 0.14, 0.34, 0.04, 0.10, TAIL, (0.75, 0.02, 0.01))
        # Top clearance marker lights
        tris += box_tris(sx, y_rear + 0.04, z_bot + height - 0.06, 0.12, 0.05, 0.06, TAIL, (0.72, 0.04, 0.02))
        tris += box_tris(sx, y_front - 0.04, z_bot + height - 0.06, 0.12, 0.05, 0.06, PLAIN, (0.95, 0.62, 0.08))
    # Side underride safety bars with vertical brackets attached to the bottom frame rail
    for sg in (-1, 1):
        bar_len = length * 0.42
        bar_cy = (y_front + y_rear) * 0.5 - 0.15
        for zb in (z_bot - 0.18, z_bot - 0.36):
            tris += box_tris(sg * (hx - 0.08), bar_cy, zb, 0.05, bar_len, 0.075, METAL, (0.68, 0.70, 0.72))
        for by in (bar_cy - bar_len * 0.38, bar_cy, bar_cy + bar_len * 0.38):
            tris += box_tris(sg * (hx - 0.08), by, z_bot - 0.18, 0.06, 0.06, 0.42, TRIM, (0.20, 0.22, 0.25))
    # White swatch UV on added trim/lights
    return [Tri(t.p, t.kind, t.rgb, (white_uv, white_uv, white_uv)) if t.uv[0] == (0.02, 0.02) else t for t in tris]


# ---------------------------------------------------------------- vehicle bakers
def bake_truck():
    """Isuzu FFR cab (29931659.glb) + textured corrugated freight box."""
    print('=== BAKING truck (Isuzu FFR + corrugated freight box) ===', flush=True)
    objs = load_glb('29931659')
    lo, hi = world_bounds(objs)
    sc = 7.8 / (hi.y - lo.y)
    mid_x, mid_y = (lo.x + hi.x) / 2, (lo.y + hi.y) / 2
    transform_objs(objs, orient_matrix(0.0, sc, Vector((-mid_x * sc, -mid_y * sc, -lo.z * sc))))

    wheel_objs = [o for o in objs if 'wheel' in o.name.lower() or 'tire' in o.name.lower() or 'tyre' in o.name.lower()]
    strip_objs = [o for o in objs if any(k in o.name.lower() for k in ('rim', 'bolt'))]
    body_objs = [o for o in objs if o not in wheel_objs and o not in strip_objs and 'interior' not in o.name.lower() and 'seat' not in o.name.lower() and 'steering' not in o.name.lower() and 'dash' not in o.name.lower()]
    # Fallback axle positions matching Isuzu chassis if wheel names vary
    lo_b, hi_b = world_bounds(body_objs)
    w_rad, w_wid = 0.46, 0.28
    axles = [
        [1.0, round(-(-2.22), 3), w_rad, w_wid],
        [0.98, round(-(1.92), 3), w_rad, w_wid * 1.45],
    ]
    if wheel_objs:
        wl, wh = world_bounds(wheel_objs)
        w_rad = round(clamp((wh.z - wl.z) / 2, 0.38, 0.55), 3)
        front_ws = [o for o in wheel_objs if world_bounds([o])[0].y < 0]
        rear_ws = [o for o in wheel_objs if world_bounds([o])[0].y >= 0]
        if front_ws and rear_ws:
            fy = (world_bounds(front_ws)[0].y + world_bounds(front_ws)[1].y) / 2
            ry = (world_bounds(rear_ws)[0].y + world_bounds(rear_ws)[1].y) / 2
            fx = max(abs(world_bounds([o])[0].x + world_bounds([o])[1].x) / 2 for o in front_ws)
            rx = max(abs(world_bounds([o])[0].x + world_bounds([o])[1].x) / 2 for o in rear_ws)
            axles = [[round(fx, 3), round(-fy, 3), w_rad, 0.27],
                     [round(rx, 3), round(-ry, 3), w_rad, 0.44]]

    atlas = draw_freight_atlas()
    white_uv = (0.52, 0.52)

    def mat_fn(oname, mname, mid, rgb, img):
        ln, mn = oname.lower(), mname.lower()
        if 'glass' in mn or 'window' in mn or 'window' in ln:
            if 'head' in ln or 'lamp' in ln:
                return (HEAD, (0.85, 0.90, 0.96), None)
            if 'orange' in mn or 'fog' in ln:
                return (PLAIN, (0.82, 0.42, 0.08), None)
            return (GLASS, (0.14, 0.17, 0.21), None)
        if 'chrome' in mn or 'reflector' in ln:
            return (METAL, (0.78, 0.80, 0.84), None)
        if 'carpaint' in mn:
            return (PAINT, (0.94, 0.94, 0.94), None)
        if 'tire' in mn:
            return (RUBBER, (0.09, 0.09, 0.10), None)
        if 'mattemetal' in mn:
            return (METAL, (0.34, 0.36, 0.39), None)
        if 'black' in mn or 'wiper' in ln or 'deflector' in ln:
            return (TRIM, (0.10, 0.11, 0.12), None)
        if 'orange' in mn:
            return (PLAIN, (0.82, 0.42, 0.08), None)
        if 'blue' in mn:
            return (PLAIN, (0.15, 0.32, 0.65), None)
        if 'mirror' in mn:
            return (METAL, (0.82, 0.85, 0.88), None)
        return (TRIM, rgb if max(rgb) > 0.01 else (0.18, 0.19, 0.21), None)

    # Extract near & far cab separately: weld seams on large meshes & keep cab panels silky-smooth!
    def safe_dec(objs_in, ratio, min_polys=60):
        out_m = []
        for o in objs_in:
            pn = len(o.data.polygons)
            if pn > min_polys:
                mod = o.modifiers.new('Dec', 'DECIMATE')
                mod.ratio = max(ratio, min_polys / pn)
                mod.use_collapse_triangulate = True
                ev = o.evaluated_get(bpy.context.evaluated_depsgraph_get())
                m = bpy.data.meshes.new_from_object(ev)
                o.modifiers.remove(mod)
                o.data = m; o.data.update()
            out_m.append(o)
        return out_m

    # Keep outer cab panels silky-smooth while aggressively trimming hidden chassis sub-parts
    near_tris = []
    hero_keys = ('front_car', 'roof', 'door', 'bumper', 'window', 'mirror', 'airdeflector', 'fender', 'headlamp', 'fog_light', 'logo')
    for o in body_objs:
        ln = o.name.lower()
        is_hero = any(k in ln for k in hero_keys)
        pn = len(o.data.polygons)
        if is_hero:
            if pn > 1200:
                mod = o.modifiers.new('Dec', 'DECIMATE')
                mod.ratio = clamp(900 / pn, 0.35, 1.0)
                mod.use_collapse_triangulate = True
                ev = o.evaluated_get(bpy.context.evaluated_depsgraph_get())
                o.data = bpy.data.meshes.new_from_object(ev)
                o.modifiers.remove(mod); o.data.update()
        else:
            if 'chassi_detal' in ln or 'axis_detal' in ln or 'sat' in ln:
                continue
            if pn > 150:
                mod = o.modifiers.new('Dec', 'DECIMATE')
                mod.ratio = clamp(100 / pn, 0.12, 1.0)
                mod.use_collapse_triangulate = True
                ev = o.evaluated_get(bpy.context.evaluated_depsgraph_get())
                o.data = bpy.data.meshes.new_from_object(ev)
                o.modifiers.remove(mod); o.data.update()
        near_tris += obj_tris(o, mat_fn, default_uv=white_uv)
    far_objs = safe_dec([o for o in body_objs if any(k in o.name.lower() for k in hero_keys) and len(o.data.polygons) > 30], 0.18, 24)
    far_tris = [t for o in far_objs for t in obj_tris(o, mat_fn, default_uv=white_uv) if (t.p[1]-t.p[0]).cross(t.p[2]-t.p[0]).length > 0.004]

    box_t = make_cargo_box(y_front=-1.52, y_rear=3.85, z_bot=0.98, height=2.36, width=2.42)
    near_tris += box_t
    far_tris += box_t

    wheel_n = make_wheel_tris(1.0, 1.0, white_uv, white_uv, segs=18, twin=False)
    wheel_f = make_wheel_tris(1.0, 1.0, white_uv, white_uv, segs=10, twin=False)
    tex_uri = arr_to_jpeg_uri(atlas, quality=84)
    print(f'  truck near={len(near_tris)} far={len(far_tris)} axles={axles} tex={len(tex_uri)}', flush=True)
    return dict(
        near=pack_tris(near_tris, 1000),
        far=pack_tris(far_tris, 1000),
        wheel=pack_tris(wheel_n, 10000),
        wheelFar=pack_tris(wheel_f, 10000),
        axles=axles,
        tex=tex_uri,
    )


def prepare_scania_tractor(target_len=6.15):
    """Load Scania 59889032, drop Cube + kerek_* wheels, straighten its diagonal axis to -Y, ground at Z=0."""
    objs = load_glb('59889032')
    wheels = [o for o in objs if o.name.lower().startswith('kerek_')]
    front_w = [o for o in wheels if 'elso_gumi' in o.name.lower()]
    rear_w = [o for o in wheels if 'hatso_kulso' in o.name.lower() and 'rubber' in o.name.lower()]
    mid_w = [o for o in wheels if 'kozeps' in o.name.lower() and 'kulso' in o.name.lower() and 'rubber' in o.name.lower()]
    fifth_objs = [o for o in objs if 'gc_generic_black' in o.name.lower()]

    def center_of(group):
        lo, hi = world_bounds(group)
        return (lo + hi) * 0.5

    cf = center_of(front_w)
    cr = center_of(rear_w)
    fwd = Vector((cf.x - cr.x, cf.y - cr.y, 0.0)).normalized()
    # Rotate fwd vector to Blender -Y = (0, -1, 0)
    cur_ang = math.atan2(fwd.y, fwd.x)
    rot_z = (-math.pi / 2) - cur_ang
    all_kept = [o for o in objs if o.name != 'Cube' and not o.name.lower().startswith('kerek_') and 'interior' not in o.name.lower() and 'seat' not in o.name.lower()]
    # Transform ALL relevant objects together so front/rear/mid wheels stay aligned for axle extraction
    wl_all, wh_all = world_bounds(wheels)
    # First rotate around origin so we measure exact straight length
    r_mat = Matrix.Rotation(rot_z, 4, 'Z')
    transform_objs(all_kept + wheels, r_mat)
    lo_b, hi_b = world_bounds(all_kept)
    lo_w, hi_w = world_bounds(wheels)
    sc = target_len / (hi_b.y - lo_b.y)
    mid_x = (lo_b.x + hi_b.x) * 0.5
    s_mat = Matrix.Scale(sc, 4) @ Matrix.Translation(Vector((-mid_x, -hi_b.y, -lo_w.z)))
    transform_objs(all_kept + wheels, s_mat)

    w_rad = round(clamp((world_bounds(front_w)[1].z - world_bounds(front_w)[0].z) * 0.5, 0.44, 0.56), 3)
    def axle_pair(group, wid):
        lo, hi = world_bounds(group)
        ay = (lo.y + hi.y) * 0.5
        ax = (hi.x - lo.x) * 0.5 - wid * 0.5
        # Single positive-x entry: road-traffic.js mirrors axles on both sides!
        return [[round(ax, 3), round(-ay, 3), w_rad, wid]]
    axles = axle_pair(front_w, 0.30) + axle_pair(mid_w, 0.46) + axle_pair(rear_w, 0.46)
    flo, fhi = world_bounds(fifth_objs) if fifth_objs else (Vector((0, -1.2, 1.0)), Vector((0, -0.8, 1.15)))
    fifth_y = (flo.y + fhi.y) * 0.5
    fifth_z = fhi.z
    # Also remove any stray flat bottom planes or duplicate hidden objects outside reasonable cab width
    print(f'  scania straight len={hi_b.y-lo_b.y:.2f}*{sc:.3f}={target_len:.2f} width={(hi_b.x-lo_b.x)*sc:.2f} fifth=({fifth_y:.2f},{fifth_z:.2f}) w_rad={w_rad}', flush=True)
    return all_kept, w_rad, axles, fifth_y, fifth_z


def scania_mat_fn(rect_cab, rect_white):
    def fn(oname, mname, mid, rgb, img):
        mn = mname.lower()
        if 'glass' in mn or 'mirror' in mn and 'plastic' not in mn:
            return (GLASS, (0.12, 0.15, 0.19), rect_white)
        if 'rubber' in mn:
            return (RUBBER, (0.09, 0.09, 0.10), rect_white)
        if 'paint' in mn or 'steel_painted' in mn or 'car_paint' in mn:
            return (PAINT, (0.94, 0.94, 0.94), rect_white)
        if 'aluminum' in mn or 'iron' in mn or 'brushed' in mn:
            return (METAL, (0.72, 0.75, 0.78), rect_white)
        if 'lampa' in oname.lower() or 'head' in mn:
            return (HEAD, (0.90, 0.92, 0.96), rect_white)
        if 'dirt' in mn:
            return (TRIM, (0.20, 0.21, 0.23), rect_white)
        if 'carbon' in mn or 'black' in mn or 'plastic' in mn:
            return (TRIM, (0.11, 0.12, 0.14), rect_white)
        return (TRIM, (0.24, 0.25, 0.27), rect_white)
    return fn


def add_truck_lamps_and_plate(tris, y_front, y_rear, z_front_lamp, z_rear_lamp, half_w, uv):
    for sx in (-half_w * 0.76, half_w * 0.76):
        tris += box_tris(sx, y_front - 0.02, z_front_lamp, 0.34, 0.06, 0.16, HEAD, (0.92, 0.94, 0.98))
        tris += box_tris(sx, y_rear + 0.02, z_rear_lamp, 0.38, 0.06, 0.12, TAIL, (0.78, 0.02, 0.01))
    return [Tri(t.p, t.kind, t.rgb, (uv, uv, uv)) if t.uv[0] == (0.02, 0.02) else t for t in tris]


def bake_semi():
    """Scania 6x2 tractor (59889032) + crisp corrugated freight trailer, 15.2m total."""
    print('=== BAKING semi (Scania + corrugated dry-van trailer) ===', flush=True)
    cab_objs, w_rad, cab_axles, fifth_y, fifth_z = prepare_scania_tractor(6.15)
    # Tractor spans y=[-6.15, 0]; shift by -1.45 so front sits at -7.60
    shift_y = -1.45
    for o in cab_objs:
        o.data.transform(Matrix.Translation(Vector((0, shift_y, 0))))
    axles_t = [[a[0], round(a[1] - shift_y, 3), a[2], a[3]] for a in cab_axles]

    # Distinct crimson/charcoal commercial logistics livery (different from boxtruck navy/amber!)
    atlas = draw_freight_atlas(stripe_rgb=(0.56, 0.11, 0.13), accent_rgb=(0.86, 0.86, 0.88), seed=909)
    white_uv = (0.52, 0.52)

    fn = scania_mat_fn(None, None)
    decimate_objs(cab_objs, 6200)
    cab_near = [t for o in cab_objs for t in obj_tris(o, fn, default_uv=white_uv)]
    decimate_objs(cab_objs, 1400)
    cab_far = [t for o in cab_objs for t in obj_tris(o, fn, default_uv=white_uv)]

    # Seat freight trailer flush onto the Scania fifth wheel!
    tr_z_bot = clamp(fifth_z + 0.04, 1.08, 1.24)
    clean_box = make_cargo_box(y_front=-4.0, y_rear=7.55, z_bot=tr_z_bot, height=2.66, width=2.50)
    near_tris = cab_near + clean_box
    far_tris = cab_far + clean_box
    add_truck_lamps_and_plate(near_tris, -7.58, 7.58, 0.82, tr_z_bot - 0.14, 1.18, white_uv)
    add_truck_lamps_and_plate(far_tris, -7.58, 7.58, 0.82, tr_z_bot - 0.14, 1.18, white_uv)

    # Trailer tandem rear axles (single positive-x entry; Three z = -y)
    axles_t += [
        [1.02, round(-4.85, 3), w_rad, 0.46],
        [1.02, round(-6.12, 3), w_rad, 0.46],
    ]
    wheel_n = make_wheel_tris(1.0, 1.0, white_uv, white_uv, segs=18)
    wheel_f = make_wheel_tris(1.0, 1.0, white_uv, white_uv, segs=10)
    tex_uri = arr_to_jpeg_uri(atlas, quality=84)
    print(f'  semi near={len(near_tris)} far={len(far_tris)} axles={len(axles_t)} fifth_z={fifth_z:.2f} tr_z_bot={tr_z_bot:.2f}', flush=True)
    return dict(
        near=pack_tris(near_tris, 1000),
        far=pack_tris(far_tris, 1000),
        wheel=pack_tris(wheel_n, 10000),
        wheelFar=pack_tris(wheel_f, 10000),
        axles=axles_t,
        tex=tex_uri,
    )


def bake_tanker():
    """Scania 6x2 tractor (59889032) + 3-axle stainless fuel tanker trailer (055c6431), 13.2m total."""
    print('=== BAKING tanker (Scania + stainless fuel tanker trailer) ===', flush=True)
    cab_objs, w_rad, cab_axles, fifth_y, fifth_z = prepare_scania_tractor(5.8)
    shift_y = -0.8
    for o in cab_objs:
        o.data.transform(Matrix.Translation(Vector((0, shift_y, 0))))
    axles_t = [[a[0], round(a[1] - shift_y, 3), a[2], a[3]] for a in cab_axles]

    white_uv = (0.52, 0.52)
    fn = scania_mat_fn(None, None)
    decimate_objs(cab_objs, 6000)
    cab_near = [t for o in cab_objs for t in obj_tris(o, fn, default_uv=white_uv)]
    decimate_objs(cab_objs, 1400)
    cab_far = [t for o in cab_objs for t in obj_tris(o, fn, default_uv=white_uv)]

    # Load 055c6431 fuel tanker trailer (front = -Y, rear = +Y)
    t_objs = load_glb('055c6431')
    t_body = [o for o in t_objs if 'tire' not in o.name.lower() and 'rim' not in o.name.lower()]
    tl, th = world_bounds(t_objs)
    t_len = 10.1
    sc_t = t_len / (th.y - tl.y)
    # Seat tanker front support plate directly onto Scania fifth wheel!
    mt = Matrix.Translation(Vector((0, 6.6 - t_len, 0.22))) @ Matrix.Scale(sc_t * 1.12, 4, Vector((1, 0, 0))) @ Matrix.Scale(sc_t, 4, Vector((0, 1, 0))) @ Matrix.Scale(sc_t * 1.14, 4, Vector((0, 0, 1))) @ Matrix.Translation(Vector((0, -tl.y, -tl.z)))
    transform_objs(t_body, mt)

    def tank_fn(oname, mname, mid, rgb, img):
        mn = mname.lower()
        if 'main_tank' in mn:
            # Commercial fuel band painted right onto the curved stainless skin (zero floating gap!)
            if 1.88 < mid.z < 2.02 and -2.8 < mid.y < 6.0:
                return (PLAIN, (0.82, 0.14, 0.12), None)
            if 1.80 < mid.z <= 1.88 and -2.8 < mid.y < 6.0:
                return (PLAIN, (0.94, 0.94, 0.94), None)
            return (METAL, (0.86, 0.88, 0.91), None)
        if 'rear_light' in mn and 'housing' not in mn:
            return (TAIL, (0.82, 0.02, 0.01), None)
        if 'fender' in mn:
            return (METAL, (0.48, 0.50, 0.54), None)
        return (TRIM, (0.14, 0.15, 0.17), None)

    decimate_objs(t_body, 3800)
    tn_near = [t for o in t_body for t in obj_tris(o, tank_fn, default_uv=white_uv)]
    decimate_objs(t_body, 1100)
    tn_far = [t for o in t_body for t in obj_tris(o, tank_fn, default_uv=white_uv)]

    extras = []
    for sg in (-1, 1):
        extras += box_tris(sg * 1.06, 5.45, 0.62, 0.45, 0.04, 0.58, RUBBER, (0.08, 0.08, 0.09))
    extras += box_tris(0, 6.56, 0.72, 2.22, 0.12, 0.18, METAL, (0.62, 0.64, 0.68))
    add_truck_lamps_and_plate(extras, -6.58, 6.58, 0.82, 0.88, 1.08, white_uv)
    extras = [Tri(t.p, t.kind, t.rgb, (white_uv, white_uv, white_uv)) for t in extras]

    near_tris = cab_near + tn_near + extras
    far_tris = cab_far + tn_far + extras

    for ry in (3.65, 4.78, 5.88):
        axles_t += [[0.98, round(-ry, 3), w_rad, 0.40]]

    atlas = draw_freight_atlas()
    tex_uri = arr_to_jpeg_uri(atlas, quality=76)
    wheel_n = make_wheel_tris(1.0, 1.0, white_uv, white_uv, segs=18)
    wheel_f = make_wheel_tris(1.0, 1.0, white_uv, white_uv, segs=10)
    print(f'  tanker near={len(near_tris)} far={len(far_tris)} axles={len(axles_t)} tex={len(tex_uri)}', flush=True)
    return dict(
        near=pack_tris(near_tris, 1000),
        far=pack_tris(far_tris, 1000),
        wheel=pack_tris(wheel_n, 10000),
        wheelFar=pack_tris(wheel_f, 10000),
        axles=axles_t,
        tex=tex_uri,
    )


# source materials of the Town Car (29e962af): the model is fully separated, so kind follows material
LIMO_PAINT = ('material_0', 'material_6', 'material_12')
LIMO_DROP = (  # roof light bar, badge lettering, hood ornament and the cabin behind the opaque glass
    'material_33 material_40 material_43 material_37 material_36 material_42 material_39 material_35 material_41 '
    'material_38 material_45 material_46 material_44 material_47 material_32 material_34 material_31 '
    'material_20 material_21 material_30 material_28 material_29 '
    'material_8 material_22 material_25 material_26 material_9 material_23 material_13 material_14 material_24 '
    'material_15 material_16').split()
LIMO_KIND = {
    'material': (METAL, (0.80, 0.82, 0.85)),          # window surrounds, mouldings, handles, grille, rims
    'material_0': (PAINT, (0.94, 0.94, 0.94)), 'material_6': (PAINT, (0.94, 0.94, 0.94)),
    'material_12': (PAINT, (0.94, 0.94, 0.94)),
    'material_1': (TRIM, (0.04, 0.04, 0.05)), 'material_2': (TRIM, (0.05, 0.05, 0.06)),
    'material_3': (TRIM, (0.07, 0.07, 0.08)), 'material_17': (TRIM, (0.18, 0.18, 0.19)),
    'material_27': (TRIM, (0.06, 0.06, 0.07)),
    'material_10': (GLASS, (0.05, 0.07, 0.09)),
    'material_4': (PLAIN, (0.70, 0.72, 0.75)),         # blank number plates
    'material_5': (HEAD, (0.90, 0.93, 0.97)),
    'material_7': (TAIL, (0.62, 0.02, 0.02)),
    'material_11': (METAL, (0.66, 0.68, 0.70)),
    'material_18': (PLAIN, (0.90, 0.52, 0.08)), 'material_19': (PLAIN, (0.90, 0.52, 0.08)),
}


LIMO_KEEP = {'material_0': 0.6, 'material_6': 0.6, 'material_12': 0.7, 'material_1': 0.45, 'material_2': 0.45,
             'material_17': 0.5, 'material_4': 0.6, 'material': 0.65}  # collapse share per source material


def limo_simplify(soup, angle=2.0, ratio=1.0):
    """Weld one material's triangles, merge the flat SketchUp facets, optionally collapse."""
    bm = bmesh.new()
    verts = {}
    for tri in soup:
        vs = []
        for p in tri:
            key = (round(p.x * 500), round(p.y * 500), round(p.z * 500))
            if key not in verts:
                verts[key] = bm.verts.new(p)
            vs.append(verts[key])
        if len(set(vs)) == 3 and not bm.faces.get(vs):
            bm.faces.new(vs)
    bmesh.ops.dissolve_limit(bm, angle_limit=math.radians(angle), verts=list(bm.verts), edges=list(bm.edges))
    bmesh.ops.triangulate(bm, faces=list(bm.faces))
    mesh = bpy.data.meshes.new('limo_part')
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new('limo_part', mesh)
    bpy.context.scene.collection.objects.link(obj)
    if ratio < 1.0 and len(mesh.polygons) > 60:
        mod = obj.modifiers.new('Dec', 'DECIMATE')
        mod.ratio = max(ratio, 60 / len(mesh.polygons))
        mod.use_collapse_triangulate = True
        mesh = bpy.data.meshes.new_from_object(obj.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    mesh.calc_loop_triangles()
    out = [tuple(mesh.vertices[i].co.copy() for i in t.vertices) for t in mesh.loop_triangles]
    bpy.data.objects.remove(obj)
    return out


def limo_stretch(tris, cut, extra):
    """Insert `extra` metres at y = cut by extruding the cross section: long passenger windows split by
    slim black pillars, with matching door shut lines. The wheels are untouched."""
    # (length in metres, mode): 'pillar' blacks out the glass, and draws a shut line on the paint below it
    plan = [(0.06, ''), (0.11, 'pillar'), (0.93, ''), (0.12, 'pillar'), (0.93, ''), (0.11, 'pillar'), (0.04, '')]
    scale = extra / sum(n for n, _ in plan)
    out = []

    def emit(poly, t, shift):
        pts = [p + Vector((0, shift, 0)) for p in poly]
        for i in range(1, len(pts) - 1):
            out.append(Tri((pts[0], pts[i], pts[i + 1]), t.kind, t.rgb, t.uv))

    for t in tris:
        front, rear, edge = [], [], []
        for i in range(3):
            a, b = t.p[i], t.p[(i + 1) % 3]
            (front if a.y <= cut else rear).append(a)
            if (a.y <= cut) != (b.y <= cut):
                hit = a.lerp(b, (cut - a.y) / (b.y - a.y))
                front.append(hit)
                rear.append(hit)
                edge.append((hit, a.y <= cut))
        if len(front) > 2:
            emit(front, t, 0.0)
        if len(rear) > 2:
            emit(rear, t, extra)
        if len(edge) != 2:
            continue
        # orient the section edge so the extruded quad keeps the source winding
        p, q = (edge[0][0], edge[1][0]) if edge[0][1] else (edge[1][0], edge[0][0])
        y = cut
        for length, mode in plan:
            length *= scale
            parts = [(length, None)]
            if mode == 'pillar':
                parts = [(0.012, 'seam'), (length - 0.024, None), (0.012, 'seam')]
            for span, seam in parts:
                kind, rgb = t.kind, t.rgb
                if mode == 'pillar' and kind == GLASS:
                    kind, rgb = TRIM, (0.025, 0.027, 0.032)
                elif seam and kind == PAINT and max(p.z, q.z) < 0.98:
                    kind, rgb = TRIM, (0.03, 0.03, 0.035)
                a, b = Vector((p.x, y, p.z)), Vector((q.x, y, q.z))
                c, d = Vector((q.x, y + span, q.z)), Vector((p.x, y + span, p.z))
                out.append(Tri((a, b, c), kind, rgb, t.uv))
                out.append(Tri((a, c, d), kind, rgb, t.uv))
                y += span
    return out


def bake_limo():
    """Stretch limousine built from a 2003 Town Car (29e962af.glb, CC BY 4.0, David_Holiday): the sedan is cut
    through the rear door and lengthened to sim.js's 7.6 m. Badges and the light bar are removed."""
    print('=== BAKING limo (stretched executive sedan) ===', flush=True)
    objs = load_glb('29e962af')
    bpy.context.view_layer.update()
    raw = []
    for o in objs:
        o.data.calc_loop_triangles()
        for lt in o.data.loop_triangles:
            name = o.data.materials[lt.material_index].name
            if name in LIMO_KIND:
                raw.append((name, tuple(o.matrix_world @ o.data.vertices[i].co for i in lt.vertices)))
    # source axes: x = length (nose at low x), y = width, z = up, about 30 mm per unit
    SC, MID_Y = 0.0299, -267.5
    xs = [p.x for _, pts in raw for p in pts]
    mid_x, length = (min(xs) + max(xs)) / 2, (max(xs) - min(xs)) * SC
    wheel_x, wheel_y, wheel_r = (87.8, 186.3), 20.0, 12.15

    parts, wheel, seen = {}, {}, set()
    # SketchUp exports most faces twice (front and back material): keep the one that faces out of the car
    def facing(r):
        a, b, c = r[1]
        n, m = (b - a).cross(c - a).normalized(), (a + b + c) / 3.0
        return n.dot(Vector((max(m.x - 205.0, 0) + min(m.x - 80.0, 0), m.y - MID_Y, (m.z - 22.0) * 1.3)).normalized())

    for name, pts in sorted(raw, key=lambda r: (-round(facing(r), 1), r[0] == 'material')):
        c = (pts[0] + pts[1] + pts[2]) / 3.0
        dx, dy = c.x, abs(c.y - MID_Y)
        if name == 'material' and c.z > 47.0 and 130 < dx < 192 and dy < 9:
            continue  # light bar base
        if name == 'material' and dx > 216 and 10 < dy < 19 and 20.8 < c.z < 24.2:
            continue  # boot-lid lettering
        if name != 'material_0' and 180 < dx < 193 and 32 < c.z < 35.5 and dy > 24:
            continue  # roof pillar script
        if name not in ('material', 'material_0', 'material_2') and dx < 66 and dy < 2.6 and 23 < c.z < 34:
            continue  # grille badge
        key = tuple(sorted((round(p.x * 20), round(p.y * 20), round(p.z * 20)) for p in pts))
        if key in seen:
            continue
        seen.add(key)
        hub = next((wx for wx in wheel_x if all(math.hypot(p.x - wx, p.z - 12.0) <= wheel_r and
                                                 abs(p.y - MID_Y) > wheel_y for p in pts)), None)
        # rotate a quarter turn: source x -> Blender +y (nose to -Y), source y -> Blender -x
        to = [Vector((-(p.y - MID_Y) * SC, (p.x - mid_x) * SC, p.z * SC)) for p in pts]
        if hub is None:
            if name == 'material_5' and dx > 140:
                name = 'reverse'
            parts.setdefault(name, []).append(to)
        elif hub == wheel_x[0] and to[0].x > 0:  # one wheel, outer face towards +X
            wheel.setdefault(name, []).append(to)

    cut = (158.0 - mid_x) * SC
    extra = 7.6 - length
    white = np.ones((32, 32, 3), np.float32)
    uv = ((0.5, 0.5),) * 3

    def body(ratio, angle, drop=()):
        tris = []
        for name, soup in parts.items():
            if name in drop:
                continue
            kind, rgb = LIMO_KIND.get(name, (PLAIN, (0.86, 0.88, 0.90)))
            got = limo_simplify(soup, angle, ratio * LIMO_KEEP.get(name, 1.0))
            print(f'    {name} {len(soup)} -> {len(got)}')
            for p in got:
                if name == 'material':  # chrome sits on top of the paint: lift it clear to stop flicker
                    lift = (p[1] - p[0]).cross(p[2] - p[0]).normalized() * 0.004
                    p = tuple(v + lift for v in p)
                tris.append(Tri(p, kind, rgb, uv))
        # blank number plates over the source plates, which carry the real model name
        plates = [v for soup in parts['material_4'] for v in soup]
        for end in (min, max):
            y = end(v.y for v in plates)
            face = [v for v in plates if abs(v.y - y) < 0.09]
            z = (min(v.z for v in face) + max(v.z for v in face)) / 2
            y += 0.006 if end is min else -0.006
            tris += box_tris(0, y, z, 0.40, 0.03, 0.15, PLAIN, (0.80, 0.82, 0.84))
        tris = limo_stretch(tris, cut, extra)
        return [Tri(tuple(p - Vector((0, extra / 2, 0)) for p in t.p), t.kind, t.rgb, t.uv) for t in tris]

    near_tris = body(1.0, 1.5)
    far_tris = body(0.22, 6.0, drop=('material_17', 'material_11', 'material_27', 'material_3'))

    # the model's own wheel, normalised to radius 1 and width 1 for road-traffic.js
    pts = [p for soup in wheel.values() for tri in soup for p in tri]
    lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    centre, radius, width = (lo + hi) / 2, (hi.z - lo.z) / 2, hi.x - lo.x
    wheel_look = {'material': (METAL, (0.78, 0.80, 0.83)), 'material_2': (RUBBER, (0.07, 0.07, 0.08))}
    wheel_tris = []
    for name, soup in wheel.items():
        kind, rgb = wheel_look.get(name, (TRIM, (0.10, 0.10, 0.11)))
        for p in limo_simplify(soup, 1.5, 0.6):
            wheel_tris.append(Tri(tuple(Vector(((v.x - centre.x) / width, (v.y - centre.y) / radius,
                                                (v.z - centre.z) / radius)) for v in p), kind, rgb, uv))
    axles = []
    for wx in wheel_x:
        y = (wx - mid_x) * SC + (extra / 2 if wx > 158 else -extra / 2)
        axles.append([round(abs(centre.x), 3), round(-y, 3), round(radius, 3), round(width, 3)])

    print(f'  limo length {length:.2f}+{extra:.2f} near={len(near_tris)} far={len(far_tris)} '
          f'wheel={len(wheel_tris)} axles={axles}', flush=True)
    return dict(
        near=pack_tris(near_tris, 1000, crease_deg=38),
        far=pack_tris(far_tris, 1000, crease_deg=38),
        wheel=pack_tris(wheel_tris, 10000),
        wheelFar=pack_tris(make_wheel_tris(1.0, 1.0, uv[0], uv[0], segs=12), 10000),
        axles=axles,
        tex=arr_to_jpeg_uri(white, quality=80),
    )


def bake_pickup():
    """1963 Chevy C10 Pickup (679354c1.glb), recolorable paint, real wheels."""
    print('=== BAKING pickup (Chevy C10) ===', flush=True)
    objs = load_glb('679354c1')
    lo, hi = world_bounds(objs)
    sc = 4.85 / (hi.y - lo.y)
    mid_x, mid_y = (lo.x + hi.x) / 2, (lo.y + hi.y) / 2
    transform_objs(objs, orient_matrix(0.0, sc, Vector((-mid_x * sc, -mid_y * sc, -lo.z * sc))))
    # Keep entire mesh intact (wheels are integrated in C10 Interior/Body), set crisp materials & neutral paint!
    white = np.ones((128, 128, 3), np.float32) * 0.94
    white_uv = (0.5, 0.5)

    def mat_fn(oname, mname, mid, rgb, img):
        mn = mname.lower()
        if 'glass' in mn:
            return (GLASS, (0.12, 0.16, 0.20), None)
        if 'body' in mn:
            # Rear taillights vs front headlamps vs chrome bumper vs painted body
            if mid.y < -2.26 and abs(mid.x) > 0.55 and 0.65 < mid.z < 1.05:
                return (HEAD, (0.94, 0.94, 0.90), None)
            if mid.y > 2.26 and abs(mid.x) > 0.62 and 0.58 < mid.z < 1.05:
                return (TAIL, (0.80, 0.02, 0.01), None)
            if mid.z < 0.52 and (mid.y < -2.18 or mid.y > 2.22):
                return (METAL, (0.84, 0.86, 0.88), None)
            return (PAINT, (0.92, 0.92, 0.92), None)
        # Interior / wheels / tyres / chrome
        if mid.z < 0.72 and abs(mid.x) > 0.68:
            if math.hypot(mid.z - 0.36, (mid.y + 1.56) if mid.y < 0 else (mid.y - 1.38)) < 0.24:
                return (METAL, (0.76, 0.78, 0.80), None)
            return (RUBBER, (0.09, 0.09, 0.10), None)
        return (TRIM, (0.16, 0.17, 0.19), None)

    decimate_objs(objs, 9500)
    near_tris = [t for o in objs for t in obj_tris(o, mat_fn, default_uv=white_uv)]
    decimate_objs(objs, 1600)
    far_tris = [t for o in objs for t in obj_tris(o, mat_fn, default_uv=white_uv)]
    tex_uri = arr_to_jpeg_uri(white, quality=72)
    print(f'  pickup near={len(near_tris)} far={len(far_tris)}', flush=True)
    return dict(
        near=pack_tris(near_tris, 1000),
        far=pack_tris(far_tris, 1000),
        wheel=pack_tris([], 10000),
        wheelFar=pack_tris([], 10000),
        axles=[],
        tex=tex_uri,
    )


def bake_van():
    """Clean commercial high-roof cargo van from 1061168f shell (recolorable white/silver/fleet blue, no holes)."""
    print('=== BAKING van (clean commercial cargo van) ===', flush=True)
    objs = [o for o in load_glb('1061168f') if not any(m and m.name == 'BASE' for m in o.data.materials)]
    # Drop the ambulance roof lightbar (Object_8) so this reads as a sleek commercial delivery van!
    objs = [o for o in objs if o.name != 'Object_8' and world_bounds([o])[0].z < 2.6]
    lo, hi = world_bounds(objs)
    sc = 5.35 / (hi.x - lo.x)
    mid_y = (lo.y + hi.y) / 2
    m = Matrix.Rotation(-math.pi / 2, 4, 'Z') @ Matrix.Scale(sc, 4) @ Matrix.Translation(Vector((-(lo.x + hi.x) / 2, -mid_y, -lo.z)))
    transform_objs(objs, m)
    white = np.ones((64, 64, 3), np.float32) * 0.94
    white_uv = (0.5, 0.5)

    def mat_fn(oname, mname, mid, rgb, img):
        mn = mname.lower()
        if 'glass' in mn:
            return (GLASS, (0.12, 0.16, 0.20), None)
        if 'lamp' in mn:
            return (TAIL if mid.y > 0 else HEAD, (0.85, 0.04, 0.02) if mid.y > 0 else (0.94, 0.95, 0.98), None)
        if 'paint' in mn:
            return (PAINT, (0.94, 0.94, 0.94), None)
        if mid.z < 0.72 and abs(mid.x) > 0.65:
            return (RUBBER, (0.09, 0.09, 0.10), None)
        return (TRIM, (0.14, 0.15, 0.17), None)

    near_objs = [o for o in objs]
    near_tris = [t for o in near_objs for t in obj_tris(o, mat_fn, default_uv=white_uv)]
    far_objs = [o for o in objs if len(o.data.polygons) > 30 and world_bounds([o])[0].z > 0.05]
    decimate_objs(far_objs, 1400)
    far_tris = [t for o in objs for t in obj_tris(o, mat_fn, default_uv=white_uv)]
    tex_uri = arr_to_jpeg_uri(white, quality=72)
    print(f'  van near={len(near_tris)} far={len(far_tris)}', flush=True)
    return dict(
        near=pack_tris(near_tris, 1000),
        far=pack_tris(far_tris, 1000),
        wheel=pack_tris([], 10000),
        wheelFar=pack_tris([], 10000),
        axles=[],
        tex=tex_uri,
    )


def bake_ambulance():
    """Yellow/red Emergency Ambulance (1061168f.glb), front=+X -> -Y, flat BASE stripped."""
    print('=== BAKING ambulance (1061168f) ===', flush=True)
    objs = [o for o in load_glb('1061168f') if not any(m and m.name == 'BASE' for m in o.data.materials)]
    lo, hi = world_bounds(objs)
    sc = 5.6 / (hi.x - lo.x)
    mid_y = (lo.y + hi.y) / 2
    # +X (front) -> -Y requires rot_z = -90 deg
    m = Matrix.Rotation(-math.pi / 2, 4, 'Z') @ Matrix.Scale(sc, 4) @ Matrix.Translation(Vector((-(lo.x + hi.x) / 2, -mid_y, -lo.z)))
    transform_objs(objs, m)

    # Grab main paint texture directly from Paint material!
    paint_img = None
    for mat in bpy.data.materials:
        if mat.name == 'Paint':
            _, paint_img = mat_base_info(mat)
    if paint_img is None:
        paint_img = next((i for i in bpy.data.images if i.size[0] >= 256), None)
    atlas = resize_arr(img_to_arr(paint_img)[..., :3], 512, 512) if paint_img else np.ones((512, 512, 3), np.float32)
    # Keep corner swatch white for non-livery parts
    atlas[496:, 496:] = 0.96
    white_uv = (0.985, 0.985)

    def mat_fn(oname, mname, mid, rgb, img):
        mn = mname.lower()
        if 'glass' in mn:
            return (GLASS, (0.12, 0.16, 0.20), None)
        if 'lamp' in mn:
            if mid.z > 2.2:
                return (HEAD, (0.18, 0.45, 1.0), None)  # emergency roof bar glow!
            return (TAIL if mid.y > 0 else HEAD, (0.85, 0.04, 0.02) if mid.y > 0 else (0.92, 0.94, 0.98), None)
        if 'paint' in mn:
            return (PLAIN, (1.0, 1.0, 1.0), (0.0, 0.0, 1.0, 1.0))
        if mid.z < 0.72 and abs(mid.x) > 0.65:
            return (RUBBER, (0.10, 0.10, 0.11), None)
        return (TRIM, (0.14, 0.15, 0.17), None)

    # Keep wheels untouched & full-resolution for ambulance so tires stay crisp and round!
    near_tris = [t for o in objs for t in obj_tris(o, mat_fn, default_uv=white_uv)]
    body_only = [o for o in objs if world_bounds([o])[0].z > 0.05]
    decimate_objs(body_only, 1500)
    far_tris = [t for o in objs for t in obj_tris(o, mat_fn, default_uv=white_uv)]
    tex_uri = arr_to_jpeg_uri(atlas, quality=84)
    print(f'  ambulance near={len(near_tris)} far={len(far_tris)} tex={len(tex_uri)}', flush=True)
    return dict(
        near=pack_tris(near_tris, 1000),
        far=pack_tris(far_tris, 1000),
        wheel=pack_tris([], 10000),
        wheelFar=pack_tris([], 10000),
        axles=[],
        tex=tex_uri,
    )


def bake_heli():
    """Bell 429 civilian helicopter (8dda855f.glb) -> compact dist/models/heli.js with separated rotors."""
    print('=== BAKING heli (Bell 429) ===', flush=True)
    objs = load_glb('8dda855f')
    lo, hi = world_bounds(objs)
    sc = 11.4 / (hi.y - lo.y)
    mid_x, mid_y, mid_z = (lo.x + hi.x) / 2, (lo.y + hi.y) / 2, (lo.z + hi.z) / 2
    transform_objs(objs, orient_matrix(0.0, sc, Vector((-mid_x * sc, -mid_y * sc, -mid_z * sc))))
    # Extract compact crisp Bell 429 mesh
    decimate_objs(objs, 4800)
    # Grab baked texture
    img = next((i for i in bpy.data.images if i.size[0] >= 256), None)
    atlas = resize_arr(img_to_arr(img)[..., :3], 512, 512) if img else np.ones((512, 512, 3), np.float32)
    # Repaint bright rescue orange to sleek midnight-blue/silver city news/police chopper livery!
    r, g, b = atlas[..., 0], atlas[..., 1], atlas[..., 2]
    orange = (r > 0.65) & (g < 0.55) & (b < 0.35)
    atlas[orange] = np.array([0.14, 0.19, 0.28], np.float32)
    white = (r > 0.85) & (g > 0.85) & (b > 0.85)
    atlas[white] = np.array([0.78, 0.81, 0.85], np.float32)

    def mat_fn(oname, mname, mid, rgb, im):
        return (PLAIN, (1.0, 1.0, 1.0), (0.0, 0.0, 1.0, 1.0))

    tris = [t for o in objs for t in obj_tris(o, mat_fn)]
    packed = pack_tris(tris, 1000)
    tex_uri = arr_to_jpeg_uri(atlas, quality=80)
    data = dict(body=packed, tex=tex_uri)
    HELI_OUT.write_text('// Generated by tools/bake-fleet.py from Bell 429 (CC BY 4.0, CREDITS.md).\n'
                        'window.HELI_MODEL = ' + json.dumps(data) + ';\n')
    print(f'  heli tris={len(tris)} size={HELI_OUT.stat().st_size}', flush=True)


def main():
    # Preserve bus, decker, bike (with Rocketbox rider) from existing dist/models/heavy.js
    existing_txt = HEAVY_OUT.read_text()
    m = re.search(r'window\.HEAVY_BODIES\s*=\s*(\{.*\});', existing_txt, re.S)
    fleet = json.loads(m.group(1)) if m else {}
    print('Preserving existing keys:', [k for k in fleet if k in ('bus', 'decker', 'bike')], flush=True)
    only = set(ARGS[ARGS.index('--only') + 1].split(',')) if '--only' in ARGS else None
    keep = dict(fleet) if only else {k: fleet[k] for k in ('bus', 'decker', 'bike') if k in fleet}
    bakers = dict(truck=bake_truck, semi=bake_semi, tanker=bake_tanker, pickup=bake_pickup, van=bake_van, ambulance=bake_ambulance, limo=bake_limo)
    for k, fn in bakers.items():
        if not only or k in only:
            keep[k] = fn()

    HEAVY_OUT.write_text('// Generated by tools/bake-heavy.py & tools/bake-fleet.py. Sources in CREDITS.md.\n'
                         'window.HEAVY_BODIES = ' + json.dumps(keep) + ';\n')
    print(f'WROTE {HEAVY_OUT} ({HEAVY_OUT.stat().st_size / 1e6:.2f} MB) keys={list(keep.keys())}', flush=True)

    if not only or 'heli' in only:
        bake_heli()


if __name__ == '__main__':
    main()
