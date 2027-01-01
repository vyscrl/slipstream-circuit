#!/usr/bin/env python3
"""Turn downloaded building models into the small street-front files the game loads (dist/models/city/<id>.js).

usage: blender -b -P tools/bake-city.py -- <source folder> [id ...] [--masks folder]

<source folder> holds <first 8 of the Sketchfab uid>/model.glb and ph_<asset>/<asset>.gltf (see CREDITS.md for the links).
Each building is scaled to metres, turned so its street front faces +Z with the pavement at 0 and its wall at z = 0,
stripped of its back, ground plates and signs, and simplified. Textures become power-of-two WebP whose alpha channel is
the window mask: 255 is wall, lower is glass, and the exact level is a per-window number so the game can light some of them.
--masks writes each texture with its windows painted in, to check the rules below.
"""
import base64, json, math, os, random, sys
import bpy, bmesh
import numpy as np
from mathutils import Matrix, Vector

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
SRC = ARGS[0] if ARGS else '.'
MASKS = ARGS[ARGS.index('--masks') + 1] if '--masks' in ARGS else None
ONLY = [a for a in ARGS[1:] if not a.startswith('--') and a != MASKS]
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'dist', 'models', 'city')
sys.path.insert(0, HERE)
from city_recipes import RECIPES, KITS  # noqa: E402


# ---------------------------------------------------------------- textures
def pixels(img):
    w, h = img.size
    a = np.empty(w * h * 4, np.float32)
    img.pixels.foreach_get(a)
    return a.reshape(h, w, 4)[::-1].copy()  # top row first, as the recipes' rectangles are written


def resize(a, w, h):
    H, W = a.shape[:2]
    while W >= w * 2: a = (a[:, 0::2] + a[:, 1::2]) / 2; W //= 2
    while H >= h * 2: a = (a[0::2] + a[1::2]) / 2; H //= 2
    if W != w:
        x = (np.arange(w) + 0.5) * W / w - 0.5; i = np.clip(np.floor(x).astype(int), 0, W - 1); j = np.minimum(i + 1, W - 1); f = np.clip(x - i, 0, 1)[None, :, None]
        a = a[:, i] * (1 - f) + a[:, j] * f
    if H != h:
        y = (np.arange(h) + 0.5) * H / h - 0.5; i = np.clip(np.floor(y).astype(int), 0, H - 1); j = np.minimum(i + 1, H - 1); f = np.clip(y - i, 0, 1)[:, None, None]
        a = a[i] * (1 - f) + a[j] * f
    return a


def shift_or(m, r, op):
    out = m.copy()
    for _ in range(r):
        p = np.pad(out, 1, mode='edge')
        out = op(op(op(op(p[1:-1, 1:-1], p[:-2, 1:-1]), p[2:, 1:-1]), p[1:-1, :-2]), p[1:-1, 2:])
    return out


def components(m):
    """label 4-connected regions: run-length union find"""
    H, W = m.shape
    parent, lab = [0], np.zeros((H, W), np.int32)

    def find(i):
        while parent[i] != i: parent[i] = parent[parent[i]]; i = parent[i]
        return i
    for y in range(H):
        row = np.flatnonzero(np.diff(np.concatenate(([0], m[y].astype(np.int8), [0]))))
        for s, e in zip(row[0::2], row[1::2]):
            up = np.unique(lab[y - 1, s:e]) if y else np.array([0])
            up = [find(i) for i in up if i]
            if up:
                k = min(up)
                for i in up: parent[i] = k
            else: k = len(parent); parent.append(k)
            lab[y, s:e] = k
    root = np.array([find(i) for i in range(len(parent))])
    return root[lab]


def window_mask(a, rules, seed, gloss=None):
    H, W = a.shape[:2]
    R, G, B = a[..., 0], a[..., 1], a[..., 2]
    env = dict(R=R, G=G, B=B, A=a[..., 3], Q=gloss[..., 1] if gloss is not None else np.ones((H, W)), M=gloss[..., 2] if gloss is not None else np.zeros((H, W)), L=R * .3 + G * .59 + B * .11, S=a[..., :3].max(-1) - a[..., :3].min(-1), np=np)
    m = np.zeros((H, W), bool)
    grow, small, join, big, grids = 1, 0.00016, 2, 0.06, []
    for r in rules:
        if isinstance(r, dict): grow, small, join, big = (r.get(k, v) for k, v in (('grow', grow), ('small', small), ('join', join), ('big', big))); continue
        x0, y0, x1, y1, expr = r[:5]
        box = np.zeros((H, W), bool); box[int(y0 * H):int(math.ceil(y1 * H)), int(x0 * W):int(math.ceil(x1 * W))] = True
        hit = box & (np.ones((H, W), bool) if expr == '1' else eval(expr, {}, env))
        if len(r) > 5: grids.append((hit, x0, y0, x1, y1, *r[5:]))  # a curtain wall: light it pane by pane
        else: m |= hit
    if grow: m = shift_or(shift_or(m, grow, np.logical_or), grow, np.logical_and)
    rng = random.Random(seed); out = np.full((H, W), 255, np.int32)

    def paint(lab, todo):
        ids, n = np.unique(lab, return_counts=True); level = np.full(lab.max() + 1, 255, np.int32); wide = []
        for i, k in zip(ids, n):
            if not i or k < small * W * H: continue
            if k > big * W * H and todo: wide.append(i); continue
            if k <= big * W * H * 3: level[i] = 90 + int(rng.random() * 130)
        q = level[lab]; out[q < 255] = q[q < 255]; return np.isin(lab, wide)
    left = paint(components(shift_or(m, join, np.logical_or)) * m, True)  # panes either side of a glazing bar belong to one window
    if left.any(): paint(components(left & m), False)
    yy, xx = np.mgrid[0:H, 0:W]
    for hit, x0, y0, x1, y1, nx, ny in grids:
        cell = np.clip(((xx / W - x0) / (x1 - x0) * nx).astype(int), 0, nx - 1) + nx * np.clip(((yy / H - y0) / (y1 - y0) * ny).astype(int), 0, ny - 1)
        level = np.array([90 + int(rng.random() * 130) for _ in range(nx * ny)]); out[hit] = level[cell[hit]]
    return out


def finish_texture(img, rule, name, gloss=None, cut=False):
    a = pixels(img)
    H, W = a.shape[:2]
    if gloss is not None:
        spec, gloss = gloss[1], resize(pixels(gloss[0]), W, H)
        if spec: gloss = np.dstack([gloss[..., 0], 1 - gloss[..., 3], gloss[..., :3].max(-1)])  # many authors made their glass shiny: M metalness, Q roughness
    for (x0, y0, x1, y1), (sx, sy) in rule.get('patch', []):  # cover lettering with a nearby piece of the same wall
        x0, x1, y0, y1 = int(x0 * W), int(x1 * W), int(y0 * H), int(y1 * H); sx, sy = int(sx * W), int(sy * H)
        a[y0:y1, x0:x1] = a[sy:sy + y1 - y0, sx:sx + x1 - x0]
    for (x0, y0, x1, y1), col in rule.get('fill', []):
        a[int(y0 * H):int(y1 * H), int(x0 * W):int(x1 * W), :3] = col
    w, h = rule.get('size', (min(1024, W), min(1024, H)))
    w, h = (1 << int(round(math.log2(v))) for v in (w, h))
    mask = window_mask(a, rule.get('win', []), name, gloss) if rule.get('win') else np.full((H, W), 255)
    if cut: mask = np.where(a[..., 3] < .5, 0, mask)  # railings and lattice: the game drops these texels
    rgb = a[..., :3]
    if 'gain' in rule or 'sat' in rule:
        g = (rgb * np.array([.3, .59, .11])).sum(-1, keepdims=True); k = rule.get('sat', 1)
        rgb = np.clip((g + (rgb - g) * k) * np.array(rule.get('gain', 1)), 0, 1)
    rgb = resize(rgb, w, h)
    yy = ((np.arange(h) + .5) * H / h).astype(int); xx = ((np.arange(w) + .5) * W / w).astype(int)
    mask = mask[yy][:, xx]
    out = np.dstack([rgb, mask / 255.0]).astype(np.float32)
    im = bpy.data.images.new('out', w, h, alpha=True); im.colorspace_settings.name = 'Non-Color'; im.alpha_mode = 'CHANNEL_PACKED'
    im.pixels.foreach_set(out[::-1].ravel()); im.update()
    path = os.path.join(bpy.app.tempdir, 'out.webp'); im.filepath_raw = path; im.file_format = 'WEBP'; im.save(quality=rule.get('q', 80))
    if MASKS:
        os.makedirs(MASKS, exist_ok=True); hit = ((mask < 255) & (mask > 0))[..., None]; tone = np.stack([np.full_like(mask, 1.0, float), (mask - 90) / 150, 1 - (mask - 90) / 150], -1)
        o = np.dstack([np.where(hit, rgb * .35 + tone * .65, rgb), np.ones((h, w))]).astype(np.float32)
        im.pixels.foreach_set(o[::-1].ravel()); im.file_format = 'PNG'; im.filepath_raw = os.path.join(MASKS, name + '.png'); im.save()
    bpy.data.images.remove(im)
    return dict(w=w, h=h, uri='data:image/webp;base64,' + base64.b64encode(open(path, 'rb').read()).decode())


def base_image(m, socket='Base Color'):
    if m and m.use_nodes:
        for n in m.node_tree.nodes:
            if n.type == 'BSDF_PRINCIPLED':
                todo = [n.inputs[socket]]; col = tuple(todo[0].default_value)[:3] if socket == 'Base Color' else None
                while todo:
                    for l in todo.pop().links:
                        if l.from_node.type == 'TEX_IMAGE': return l.from_node.image, col
                        todo += list(l.from_node.inputs)
                return None, col
    return None, (.6, .6, .6)


def shine(m):
    for socket, spec in (('Metallic', False), ('Specular Tint', True)):
        im = base_image(m, socket)[0]
        if im: return im, spec
    return None


def cutout(m):
    return bool(m and m.use_nodes and any(n.type == 'BSDF_PRINCIPLED' and n.inputs['Alpha'].links for n in m.node_tree.nodes))


# ---------------------------------------------------------------- geometry
def clear(): bpy.ops.wm.read_factory_settings(use_empty=True)


def joined(objs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        if o.data.users > 1: o.data = o.data.copy()
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    if len(objs) > 1: bpy.ops.object.join()
    return bpy.context.view_layer.objects.active


def apply(o, kind, **kw):
    m = o.modifiers.new('m', kind)
    for k, v in kw.items(): setattr(m, k, v)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.modifier_apply(modifier='m')


def street_plane(bm):
    """the wall: the most forward plane that holds a fair share of the front"""
    hist = {}
    for f in bm.faces:
        if f.normal.y < -0.9: k = round(f.calc_center_median().y / 0.25); hist[k] = hist.get(k, 0) + f.calc_area()
    top = max(hist.values()) if hist else 1
    return min((k for k, v in hist.items() if v > top * 0.3), default=0) * 0.25


def shape(o, r):
    me = o.data; bm = bmesh.new(); bm.from_mesh(me)
    if r.get('weld'): bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=r['weld'])
    names = [m.name if m else '' for m in me.materials]
    drop = set(i for i, n in enumerate(names) if n in r.get('drop', []))
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.material_index in drop], context='FACES')
    uv = bm.loops.layers.uv.active
    for mat, (x0, y0, x1, y1) in r.get('dropuv', []):  # signs: every face painted from this rectangle of the texture
        gone = [f for f in bm.faces if names[f.material_index] == mat and all(x0 <= (l[uv].uv.x) <= x1 and y0 <= 1 - l[uv].uv.y <= y1 for l in f.loops)]
        bmesh.ops.delete(bm, geom=gone, context='FACES')
    bm.transform(Matrix.Rotation(-r.get('side', 0) * math.pi / 2 + math.radians(r.get('turn', 0)), 4, 'Z'))
    zs = [v.co.z for v in bm.verts]
    s = r['height'] / (max(zs) - min(zs)) if 'height' in r else r.get('scale', 1)
    bm.transform(Matrix.Scale(s, 4)); bm.normal_update()
    lo = min(v.co.z for v in bm.verts) + r.get('sink', 0)
    bm.transform(Matrix.Translation((0, 0, -lo)))
    for box in r.get('cut', []):  # [x0, x1, y0, y1, z0, z1] in metres, after scaling, x and y as imported
        x0, x1, y0, y1, z0, z1 = box
        def inside(f): c = f.calc_center_median(); return x0 <= c.x <= x1 and y0 <= c.y <= y1 and z0 <= c.z <= z1
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if inside(f)], context='FACES')
    if r.get('fix'): bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.normal_update()
    # ground plates and pavements
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if max(v.co.z for v in f.verts) < r.get('plate', 0.35) and abs(f.normal.z) > 0.5], context='FACES')
    if 'crop' in r:
        for co, no in (((r['crop'][0], 0, 0), (-1, 0, 0)), ((r['crop'][1], 0, 0), (1, 0, 0))):
            bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=co, plane_no=no, clear_outer=True)
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, 0), plane_no=(0, 0, -1), clear_outer=True)
    plane = r['front'] if 'front' in r else street_plane(bm)
    wall = [v.co.x for f in bm.faces if f.normal.y < -0.9 and abs(f.calc_center_median().y - plane) < 1.5 for v in f.verts] or [v.co.x for v in bm.verts]
    mid = (min(wall) + max(wall)) / 2
    bm.transform(Matrix.Translation((-mid, -plane, 0)))
    half = (max(wall) - min(wall)) / 2 if not r.get('tower') else max(abs(v.co.x) for v in bm.verts)
    for co, no in (((0, r.get('depth', 14), 0), (0, 1, 0)), ((0, -r.get('reach', 2.2), 0), (0, -1, 0)), ((half + .25, 0, 0), (1, 0, 0)), ((-half - .25, 0, 0), (-1, 0, 0))):
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=co, plane_no=no, clear_outer=True)
    bm.normal_update()
    if not r.get('back'):
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.normal.y > 0.5 or f.normal.z < -0.7 and max(v.co.y for v in f.verts) > 2.5], context='FACES')
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    bmesh.ops.dissolve_degenerate(bm, dist=0.002, edges=bm.edges)
    bm.to_mesh(me); bm.free()
    o.matrix_world = Matrix.Identity(4)
    if r.get('planar', 1): apply(o, 'DECIMATE', decimate_type='DISSOLVE', angle_limit=math.radians(r.get('planar', 1.5)), delimit={'MATERIAL', 'UV'})
    apply(o, 'TRIANGULATE')
    return half * 2


def decimate(o, want):
    apply(o, 'TRIANGULATE'); n = len(o.data.polygons)
    if n > want: apply(o, 'DECIMATE', ratio=want / n, use_collapse_triangulate=True)
    apply(o, 'TRIANGULATE')


def clip(poly, axis, at, keep_low):
    out = []
    for i, p in enumerate(poly):
        q = poly[(i + 1) % len(poly)]; a, b = p[6 + axis] - at, q[6 + axis] - at
        if keep_low: a, b = -a, -b
        if a >= 0: out.append(p)
        if (a > 1e-9 and b < -1e-9) or (a < -1e-9 and b > 1e-9): t = a / (a - b); out.append(p + (q - p) * t)
    return out


def split_uv(poly):
    """cut a polygon where its texture repeats, so each piece fits inside the picture once"""
    parts = [poly]
    for ax in (0, 1):
        nxt = []
        for p in parts:
            lo, hi = min(v[6 + ax] for v in p), max(v[6 + ax] for v in p)
            a, b = math.floor(lo + 1e-3), math.ceil(hi - 1e-3)
            for k in range(a, max(b, a + 1)):
                q = p
                if lo < k - 1e-3: q = clip(q, ax, k, False)
                if hi > k + 1 + 1e-3 and q: q = clip(q, ax, k + 1, True)
                if len(q) < 3: continue
                q = [v.copy() for v in q]
                for v in q: v[6 + ax] = min(1, max(0, v[6 + ax] - k))
                nxt.append(q)
        parts = nxt
    return parts


def mesh_arrays(o, mats, tiles, groups=None):
    me = o.data; me.calc_loop_triangles(); uvl = me.uv_layers.active.data
    nor = me.corner_normals; vs = me.vertices
    tris = []
    for p in me.polygons:
        slot = mats[p.material_index]
        if slot is None: continue
        poly = []
        for l in p.loop_indices:
            c, n, u = vs[me.loops[l].vertex_index].co, nor[l].vector, uvl[l].uv
            poly.append(np.array([c.x, c.z, -c.y, n.x, n.z, -n.y, u.x, 1 - u.y]))
        g = groups[p.index] if groups is not None else None
        if slot in tiles:
            tris.append((slot, [poly], p, g))
        else: tris.append((slot, split_uv(poly), p, g))
    # one random number per patch of wall that is painted in one go: repeats of a window picture then light independently
    index, parent = {}, []

    def find(i):
        while parent[i] != i: parent[i] = parent[parent[i]]; i = parent[i]
        return i
    flat = []
    for slot, parts, p, g in tris:
        for q in parts:
            k = len(parent); parent.append(k); flat.append((slot, q, k))
            keys = [(slot, round(v[0], 2), round(v[1], 2), round(v[2], 2), round(v[6], 3), round(v[7], 3)) for v in q]
            if g is not None: keys = [('g', g)]
            else: keys = [tuple(sorted((keys[i], keys[(i + 1) % len(keys)]))) for i in range(len(keys))]
            for e in keys:
                if e in index: a, b = find(index[e]), find(k); parent[max(a, b)] = min(a, b)
                else: index[e] = k
    rng = random.Random(7); seeds = {}
    verts, lut, idx = [], {}, []
    for slot, q, k in flat:
        seed = seeds.setdefault(find(k), rng.randrange(256)); ids = []
        for v in q:
            key = (slot, seed, *np.round(v[:3], 3), *np.round(v[3:6], 2), *np.round(v[6:], 4))
            i = lut.get(key)
            if i is None: i = lut[key] = len(verts); verts.append((v, slot, seed))
            ids.append(i)
        for j in range(1, len(ids) - 1):
            if len({ids[0], ids[j], ids[j + 1]}) == 3: idx += [ids[0], ids[j], ids[j + 1]]
    return verts, idx


def pack(verts, idx):
    P = np.array([v[0][:3] for v in verts]); lo, hi = P.min(0), P.max(0); span = np.maximum(hi - lo, 1e-3)
    pos = np.round((P - lo) / span * 65535).astype('<u2')
    N = np.array([v[0][3:6] for v in verts]); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-6)
    nor = np.round(N * 127).astype('i1'); uv = np.array([v[0][6:8] for v in verts]).astype('<f4')
    tag = np.array([v[1:3] for v in verts]).astype('u1')
    ix = np.array(idx).astype('<u2' if len(verts) < 65536 else '<u4')
    b = lambda a: base64.b64encode(a.tobytes()).decode()
    return dict(n=len(verts), t=len(idx) // 3, lo=[round(float(x), 4) for x in lo], span=[round(float(x), 4) for x in span], pos=b(pos), nor=b(nor), uv=b(uv), tag=b(tag), idx=b(ix), wide=int(len(verts) >= 65536))


def export(id, o, r, width, groups=None):
    images, mats, tiles, pics = {}, [], set(), []
    for m in o.data.materials:
        im, col = base_image(m); name = im.name if im else ''; rule = next((v for k, v in (r.get('tex') or {}).items() if k == name or r.get('share') and name.startswith(k)), {})
        rule = {**rule, **((r.get('mat') or {}).get(m.name, {}) if m else {})}
        if 'flat' in rule or im is None:
            key = 'flat' + str(rule.get('flat', col)) + str(rule.get('glass'))
            if key not in images:
                sw = bpy.data.images.new('sw', 16, 16); c = rule.get('flat', [max(0, x) ** (1 / 2.2) for x in col]); sw.pixels.foreach_set(np.tile(np.array([*c, 1], np.float32), 256))
                images[key] = len(pics); pics.append(dict(finish_texture(sw, {'win': [(0, 0, 1, 1, '1')] if rule.get('glass') else [], 'size': (16, 16)}, id + '_' + m.name), flat=1))
            mats.append(images[key]); continue
        if im.name not in images:
            images[im.name] = len(pics)
            pics.append(finish_texture(im, rule, id + '_' + im.name.replace('/', '_'), shine(m), cutout(m)))
            if rule.get('tile'): tiles.add(images[im.name]); pics[-1]['tile'] = 1
            if rule.get('paint'): pics[-1]['paint'] = rule['paint']
        mats.append(images[im.name])
    verts, idx = mesh_arrays(o, mats, tiles, groups)
    top = max(v[0][1] for v in verts)
    data = dict(w=round(width, 2), h=round(top, 2), fh=r.get('fh', 3.4), y0=r.get('y0', 0), lod=[pack(verts, idx)], img=pics)
    far = r.get('far', 900)
    if groups is None and len(idx) // 3 > far * 1.6:
        decimate(o, far); data['lod'].append(pack(*mesh_arrays(o, mats, tiles)))
    elif groups is not None and r.get('farmesh'):
        data['lod'].append(pack(*r['farmesh'](mats, tiles)))
    os.makedirs(OUT, exist_ok=True); path = os.path.join(OUT, id + '.js')
    if r.get('share'):  # the kit's pictures go in one file that every building made from it uses
        for p, key in zip(pics, images):
            if p.get('flat'): continue
            uri = p.pop('uri'); _kit.setdefault(r['share'], {})[key] = uri; p['ref'] = r['share']; p['key'] = key
            with open(os.path.join(OUT, r['share'] + '.js'), 'w') as f: f.write("(window.CITY_MODELS = window.CITY_MODELS || {})['%s'] = %s;\n" % (r['share'], json.dumps(_kit[r['share']], separators=(',', ':'))))
    with open(path, 'w') as f: f.write("(window.CITY_MODELS = window.CITY_MODELS || {})['%s'] = %s;\n" % (id, json.dumps(data, separators=(',', ':'))))
    print('BAKED %-12s %5.1f x %5.1f m  tris %s  verts %d  images %d  %d KB' % (id, width, top, [l['t'] for l in data['lod']], len(verts), len(pics), os.path.getsize(path) // 1024), flush=True)


def bake_model(id, r):
    clear(); bpy.ops.import_scene.gltf(filepath=os.path.join(SRC, r['src'], 'model.glb'))
    objs = [o for o in bpy.context.scene.objects if o.type == 'MESH' and len(o.data.polygons)]
    o = joined(objs); width = shape(o, r)
    if 'near' in r: decimate(o, r['near'])
    export(id, o, r, width)


# ---------------------------------------------------------------- Poly Haven facade kits, laid up bay by bay
_kit = {}


def bake_kit(id, r):
    clear()
    lib = {}
    for name in ['modular_urban_apartments_facade', 'modular_factory_facade', 'modular_fire_escape', 'exterior_aircon_unit', 'rollershutter_door']:
        if name not in r['lib']: continue
        before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=os.path.join(SRC, 'ph_' + name, name + '.gltf'))
        for o in set(bpy.data.objects) - before:
            if o.type == 'MESH': lib[(r['lib'][name], o.name.split('.')[0])] = o
    out = []  # (object, group)

    def put(kit, name, x, z, ref=None, y=0, turn=0, group=None, sx=1, sz=1, when=0):
        """stand a module at x, height z. Openings line up by the wall panel they belong to (ref)"""
        src = lib[(kit, name)]; bb = [lib[(kit, ref or name)].matrix_world @ Vector(v) for v in lib[(kit, ref or name)].bound_box]
        ox = round(min(b.x for b in bb)); oz = min(b.z for b in bb); oz = math.floor(oz + .1) if ref else oz; oy = 2.0 * math.floor((min(b.y for b in bb) + .9) / 2)
        o = src.copy(); o.data = src.data.copy(); bpy.context.scene.collection.objects.link(o)
        o.matrix_world = Matrix.Translation((x, y, z)) @ Matrix.Rotation(turn, 4, 'Z') @ Matrix.Diagonal((sx, 1, sz, 1)) @ Matrix.Translation((-ox, -oy, -oz)) @ src.matrix_world
        out.append((o, group, when)); return o

    def slab(x0, y0, z0, x1, y1, z1, mat):
        """a plain block in one of the kit's own materials: side walls, roof, steps"""
        me = bpy.data.meshes.new('slab'); bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); uv = bm.loops.layers.uv.new('UVMap')
        for v in bm.verts: v.co = ((x0 + x1) / 2 + v.co.x * (x1 - x0), (y0 + y1) / 2 + v.co.y * (y1 - y0), (z0 + z1) / 2 + v.co.z * (z1 - z0))
        bm.normal_update()
        for f in bm.faces:
            for l in f.loops: c = l.vert.co; n = f.normal; l[uv].uv = ((c.y if abs(n.x) > .5 else c.x) / 3, (c.y if abs(n.z) > .5 else c.z) / 3)
        bm.to_mesh(me); bm.free(); me.materials.append(material(mat))
        o = bpy.data.objects.new('slab', me); bpy.context.scene.collection.objects.link(o); out.append((o, None, 0)); return o

    def material(name):
        m = next((m for o in lib.values() for m in o.data.materials if m and m.name.split('.')[0].endswith(name)), None) or bpy.data.materials.get(name)
        if not m: m = bpy.data.materials.new(name)
        return m

    def faces(polys, mat, group=None, when=0, scale=3.0):
        """polygons given as points in metres; the texture is laid on by position, so brick courses run on from panel to panel"""
        me = bpy.data.meshes.new('wallface'); bm = bmesh.new(); uv = bm.loops.layers.uv.new('UVMap')
        for pts in polys: bm.faces.new([bm.verts.new(p) for p in pts])
        bm.normal_update()
        for f in bm.faces:
            n = f.normal
            for l in f.loops: c = l.vert.co; l[uv].uv = ((c.y if abs(n.x) > .7 else c.x) / scale, (c.y if abs(n.z) > .7 else c.z) / scale)
        bm.to_mesh(me); bm.free(); me.materials.append(material(mat)); o = bpy.data.objects.new('wallface', me); bpy.context.scene.collection.objects.link(o); out.append((o, group, when)); return o

    def opening(kit, name):
        """where the glass and frame of a window module sit inside its 3 m cell: x0, x1, z0, z1"""
        bb = [lib[(kit, name)].matrix_world @ Vector(v) for v in lib[(kit, name)].bound_box]; w = lib[(kit, 'wall_' + name)]; wb = [w.matrix_world @ Vector(v) for v in w.bound_box]
        ox, oz = round(min(b.x for b in wb)), math.floor(min(b.z for b in wb) + .1); return min(b.x for b in bb) - ox, max(b.x for b in bb) - ox, min(b.z for b in bb) - oz, max(b.z for b in bb) - oz
    tools = dict(put=put, slab=slab, faces=faces, opening=opening)
    width = r['build'](**tools)
    bpy.context.view_layer.update()
    keep = []
    for k, (o, g, when) in enumerate(out):
        a = o.data.attributes.new('when', 'INT', 'FACE'); a.data.foreach_set('value', [when] * len(o.data.polygons))
        a = o.data.attributes.new('grp', 'INT', 'FACE'); a.data.foreach_set('value', [g if g is not None else 10000 + k] * len(o.data.polygons)); keep.append(o)
    for o in list(bpy.data.objects):
        if o not in keep: bpy.data.objects.remove(o)
    for o in keep:  # flat panels are dense grids in the source; trims keep their profile
        if 'wallface' in o.name or 'slab' in o.name: continue
        big = 'wall_' in o.name; was = len(o.data.polygons)
        apply(o, 'DECIMATE', decimate_type='DISSOLVE', angle_limit=math.radians(3 if big else 7), delimit={'MATERIAL'} if big else {'MATERIAL', 'UV'})
        cap = r.get('cap', {}).get(next((c for c in r.get('cap', {}) if c in o.name), ''), None)
        if cap: decimate(o, cap)
        if os.environ.get('STAT'): print('PART', o.name, was, len(o.data.polygons))
    o = joined(keep); apply(o, 'TRIANGULATE')
    bm = bmesh.new(); bm.from_mesh(o.data)
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, 0), plane_no=(0, 0, -1), clear_outer=True)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.normal.y > 0.6], context='FACES')
    bmesh.ops.triangulate(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free()
    full = o.copy(); full.data = o.data.copy(); bpy.context.scene.collection.objects.link(full)

    def only(ob, gone):
        bm = bmesh.new(); bm.from_mesh(ob.data); l = bm.faces.layers.int['when']; bmesh.ops.delete(bm, geom=[f for f in bm.faces if f[l] == gone], context='FACES'); bm.to_mesh(ob.data); bm.free()
        g = [0] * len(ob.data.polygons); ob.data.attributes['grp'].data.foreach_get('value', g); return g
    g = only(o, 2)

    def farmesh(mats, tiles): gg = only(full, 1); return mesh_arrays(full, mats, tiles, gg)
    r['farmesh'] = farmesh
    export(id, o, r, width, g)


for id, r in RECIPES.items():
    if not ONLY or id in ONLY: bake_model(id, r)
for id, r in KITS.items():
    if not ONLY or id in ONLY: bake_kit(id, r)
