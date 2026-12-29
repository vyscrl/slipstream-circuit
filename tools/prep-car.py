"""Turn a downloaded car .glb into a game model: normalised, wheels separated, decimated, Draco-compressed.

usage: Blender -b --factory-startup -P prep-car.py -- jobs.json out_dir
jobs.json: [{"id": "c8", "src": "c8.glb", "length": 4.63, "flip": false}, ...]
Writes dist/models-style <id>.js, <id>.json (stats) and <id>_side.png into out_dir.
"""
import base64, json, math, re, sys, traceback
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

jobs_file, out_dir = sys.argv[sys.argv.index('--') + 1:]
out = Path(out_dir)
out.mkdir(parents=True, exist_ok=True)
BODY_TRIS, WHEEL_TRIS = 110_000, 9_000


def only(objs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]


def coords(obj):
    co = np.empty(len(obj.data.vertices) * 3, dtype=np.float64)
    obj.data.vertices.foreach_get('co', co)
    return co.reshape(-1, 3)


def load(src):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=src)
    bpy.context.view_layer.update()
    meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH' and len(o.data.polygons)]
    if any(o.type == 'ARMATURE' for o in bpy.context.scene.objects):  # importer's bone-shape helper
        for o in [o for o in meshes if o.name.startswith('Icosphere')]:
            meshes.remove(o)
            bpy.data.objects.remove(o)
    for o in meshes:
        world = o.matrix_world.copy()
        if o.data.users > 1:
            o.data = o.data.copy()
        if o.data.shape_keys:
            o.shape_key_clear()
        o.parent = None
        o.modifiers.clear()
        o.data.transform(world)
        if world.determinant() < 0:
            o.data.flip_normals()
        o.matrix_world = Matrix()
    for o in list(bpy.context.scene.objects):
        if o not in meshes:
            bpy.data.objects.remove(o)
    return meshes


def bounds(objs):
    lo, hi = np.full(3, 1e18), np.full(3, -1e18)
    for o in objs:
        co = coords(o)
        lo, hi = np.minimum(lo, co.min(0)), np.maximum(hi, co.max(0))
    return lo, hi


def transform(objs, m):
    for o in objs:
        o.data.transform(m)


def drop_backdrops(meshes):
    """Ground planes and photo-studio shells: huge flat or far bigger than everything else."""
    keep, gone = [], []
    meshes = list(meshes)
    lo, hi = bounds(meshes)
    size = hi - lo
    for o in meshes:
        a, b = bounds([o])
        d = b - a
        flat = d[2] < size[2] * 0.02 and d[0] > size[0] * 0.7 and d[1] > size[1] * 0.7
        rest = [m for m in meshes if m != o and m not in gone]
        if rest and d[2] < d[0] * 0.1:
            c, e = bounds(rest)
            flat = flat or (d[0] > (e - c)[0] * 1.8 and d[1] > (e - c)[0] * 1.8)
        named = re.search(r'ground|floor|shadow|backdrop|plane_?bg|studio|platform', o.name.lower())
        if len(meshes) > 1 and (flat or (named and len(o.data.polygons) < 200)):
            gone.append(o)
        else:
            keep.append(o)
    for o in gone:
        bpy.data.objects.remove(o)
    return keep


def components(obj):
    """Connected pieces of the mesh, welding coincident vertices so UV seams don't split parts."""
    co = coords(obj)
    _, weld = np.unique(np.round(co * 1000).astype(np.int64), axis=0, return_inverse=True)
    weld = weld.ravel()
    e = np.empty(len(obj.data.edges) * 2, dtype=np.int64)
    obj.data.edges.foreach_get('vertices', e)
    e = weld[e.reshape(-1, 2)]
    parent = np.arange(weld.max() + 1)
    while True:
        a, b = parent[e[:, 0]], parent[e[:, 1]]
        if np.array_equal(a, b):
            break
        np.minimum.at(parent, np.maximum(a, b), np.minimum(a, b))
        while True:
            p = parent[parent]
            if np.array_equal(p, parent):
                break
            parent = p
    _, comp = np.unique(parent[weld], return_inverse=True)
    comp = comp.ravel()
    n = comp.max() + 1
    lo, hi = np.full((n, 3), 1e18), np.full((n, -0 + 3), -1e18)
    np.minimum.at(lo, comp, co)
    np.maximum.at(hi, comp, co)
    return comp, lo, hi


def find_wheels(lo, hi, length):
    size, mid = hi - lo, (hi + lo) / 2
    dy, dz = size[:, 1], size[:, 2]
    tyre = ((dz > 0.50) & (dz < 0.90) & (np.abs(dy / np.maximum(dz, 1e-6) - 1) < 0.17) & (size[:, 0] < 0.55)
            & (size[:, 0] > 0.02) & (np.abs(mid[:, 0]) > 0.5) & (lo[:, 2] < 0.14) & (np.abs(mid[:, 1]) > length * 0.2))
    wheels = []
    for sx, sy in ((1, -1), (-1, -1), (1, 1), (-1, 1)):
        idx = np.where(tyre & (np.sign(mid[:, 0]) == sx) & (np.sign(mid[:, 1]) == sy))[0]
        if not len(idx):
            wheels.append(None)
            continue
        best = idx[np.argmax(dz[idx] * 10 + size[idx, 0])]
        r = dz[best] / 2
        group = idx[np.abs(mid[idx, 1] - mid[best, 1]) < 0.12]
        group = group[np.abs(dz[group] / 2 - r) < 0.08]
        wheels.append(dict(y=mid[best, 1], z=lo[best, 2] + r, r=r, x0=lo[group, 0].min(), x1=hi[group, 0].max()))
    for i, j in ((0, 1), (1, 0), (2, 3), (3, 2)):  # a tyre fused to the body: borrow its mirror's cylinder
        if wheels[i] is None and wheels[j] is not None:
            wheels[i] = dict(wheels[j], x0=-wheels[j]['x1'], x1=-wheels[j]['x0'])
    for i, j in ((0, 2), (1, 3), (2, 0), (3, 1)):
        if wheels[i] is None and wheels[j] is not None:
            wheels[i] = dict(wheels[j], y=-wheels[j]['y'])
    return wheels


def keep_faces(src, mask, name):
    obj = src.copy()
    obj.data = src.data.copy()
    obj.name = obj.data.name = name
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bm.faces.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[f for f, k in zip(bm.faces, mask) if not k], context='FACES')
    bm.to_mesh(obj.data)
    bm.free()
    return obj


def tris(obj):
    obj.data.calc_loop_triangles()
    return len(obj.data.loop_triangles)


def decimate(obj, target):
    n = tris(obj)
    if n <= target:
        return
    only([obj])
    mod = obj.modifiers.new('d', 'DECIMATE')
    mod.ratio = target / n
    mod.use_collapse_triangulate = True
    bpy.ops.object.modifier_apply(modifier=mod.name)


def material_info(obj):
    area = [0.0] * max(1, len(obj.data.materials))
    for p in obj.data.polygons:
        area[min(p.material_index, len(area) - 1)] += p.area
    rows = []
    for m, a in zip(obj.data.materials, area):
        if not m:
            continue
        color, alpha, textured = (0.5, 0.5, 0.5), 1.0, False
        bsdf = next((n for n in (m.node_tree.nodes if m.use_nodes else []) if n.type == 'BSDF_PRINCIPLED'), None)
        if bsdf:
            color = tuple(bsdf.inputs['Base Color'].default_value)[:3]
            alpha = bsdf.inputs['Alpha'].default_value
            textured = bsdf.inputs['Base Color'].is_linked
        rows.append(dict(m=m, area=a, color=color, alpha=alpha, textured=textured, name=m.name.lower()))
    return rows


def tag_materials(body):
    rows = material_info(body)
    for r in rows:
        if re.search(r'glass|window|windshield|windscreen|vidro|cristal', r['name']) or r['alpha'] < 0.9:
            r['kind'] = 'glass'
        elif re.search(r'tail|brake.?light|stop.?light|rear.?light|light.?red|red.?light', r['name']):
            r['kind'] = 'tail'
        elif re.search(r'head.?light|head.?lamp|drl|front.?light|led', r['name']):
            r['kind'] = 'head'
        else:
            r['kind'] = ''
    free = [r for r in rows if not r['kind'] and not re.search(
        r'tire|tyre|rubber|wheel|rim|interior|seat|leather|black|plastic|carbon|chrome|under|engine|shadow|grill|mirror|metal', r['name'])]
    named = [r for r in free if re.search(r'paint|body|car.?color|carroc|exterior|shell|kuzov|coat|maincolor', r['name'])]
    pool = named or free
    paint = max(pool, key=lambda r: r['area'] * (1 if named else 0.04 + max(r['color']))) if pool else None
    info = dict(paint=None, textured=False)
    for r in rows:
        if r is paint:
            r['m'].name = 'PAINT'
            info = dict(paint=[round(c, 4) for c in r['color']], textured=r['textured'])
        elif r['kind']:
            r['m'].name = f"{r['kind']}_{len(r['m'].name)}_{rows.index(r)}"
        else:
            r['m'].name = f'part_{rows.index(r)}'
    info['materials'] = [r['name'] for r in sorted(rows, key=lambda r: -r['area'])][:12]
    return info


def side_shot(objs, path, length):
    scene = bpy.context.scene
    cam = bpy.data.cameras.new('c')
    cam.type, cam.ortho_scale = 'ORTHO', length * 1.15
    co = bpy.data.objects.new('c', cam)
    scene.collection.objects.link(co)
    co.location, co.rotation_euler = Vector((12, 0, 0.7)), (math.pi / 2, 0, math.pi / 2)
    scene.camera = co
    scene.render.engine = 'BLENDER_WORKBENCH'
    scene.display.shading.light = 'STUDIO'
    scene.display.shading.color_type = 'TEXTURE'
    scene.render.resolution_x, scene.render.resolution_y = 480, 200
    scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)


def prep(job):
    meshes = drop_backdrops(load(job['src']))
    steer = [o for o in meshes if re.search(r'steer|volant', o.name.lower())]
    lo, hi = bounds(meshes)
    if hi[0] - lo[0] > hi[1] - lo[1]:
        transform(meshes, Matrix.Rotation(math.pi / 2, 4, 'Z'))
    if job.get('flip'):
        transform(meshes, Matrix.Rotation(math.pi, 4, 'Z'))
    lo, hi = bounds(meshes)
    s = job['length'] / (hi[1] - lo[1])
    transform(meshes, Matrix.Scale(s, 4) @ Matrix.Translation((-(lo[0] + hi[0]) / 2, -(lo[1] + hi[1]) / 2, -lo[2])))

    steer_at = None
    if steer:
        a, b = bounds(steer)
        if max(b - a) < 0.55:
            steer_at = (a + b) / 2
        else:
            steer = []
    steer_names = {o.name for o in steer} if steer_at is not None else set()
    wheel_parts = [o for o in meshes if o.name not in steer_names]
    for o in meshes:
        for p in o.data.polygons:
            p.use_smooth = True
    only(wheel_parts)
    if len(wheel_parts) > 1:
        bpy.ops.object.join()
    body = bpy.context.view_layer.objects.active
    info = tag_materials(body)

    comp, clo, chi = components(body)
    wheels = find_wheels(clo, chi, job['length'])
    found = sum(w is not None for w in wheels)
    loop_start = np.empty(len(body.data.polygons), dtype=np.int64)
    body.data.polygons.foreach_get('loop_start', loop_start)
    loop_vert = np.empty(len(body.data.loops), dtype=np.int64)
    body.data.loops.foreach_get('vertex_index', loop_vert)
    face_comp = comp[loop_vert[loop_start]]

    objs, taken = [], np.zeros(len(face_comp), dtype=bool)
    if all(wheels):
        co = coords(body)
        for name, w in zip(('wheel_fl', 'wheel_fr', 'wheel_rl', 'wheel_rr'), wheels):
            r = w['r'] * 1.035
            inside = ((clo[:, 1] > w['y'] - r) & (chi[:, 1] < w['y'] + r) & (clo[:, 2] > w['z'] - r) & (chi[:, 2] < w['z'] + r)
                      & (clo[:, 0] > w['x0'] - 0.09) & (chi[:, 0] < w['x1'] + 0.09))
            mask = inside[face_comp] & ~taken
            if not mask.any():  # fused tyre: cut every face that lies wholly inside the wheel's cylinder
                v = ((np.hypot(co[:, 1] - w['y'], co[:, 2] - w['z']) < r) & (co[:, 0] > w['x0'] - 0.04) & (co[:, 0] < w['x1'] + 0.04))
                mask = np.logical_and.reduceat(v[loop_vert], loop_start) & ~taken
            taken |= mask
            objs.append(keep_faces(body, mask, name))
    main = keep_faces(body, ~taken, 'body')
    bpy.data.objects.remove(body)
    for i, o in enumerate(objs):  # a model with wheels on one side only: mirror the partner across
        other = objs[i ^ 1]
        if not len(o.data.polygons) and len(other.data.polygons):
            name = o.name
            bpy.data.objects.remove(o)
            m = other.copy()
            m.data = other.data.copy()
            m.name = m.data.name = name
            bpy.context.collection.objects.link(m)
            m.data.transform(Matrix.Scale(-1, 4, (1, 0, 0)))
            m.data.flip_normals()
            objs[i] = m

    decimate(main, BODY_TRIS)
    for o in objs:
        decimate(o, WHEEL_TRIS)
    if steer_at is not None:
        only(steer)
        if len(steer) > 1:
            bpy.ops.object.join()
        st = bpy.context.view_layer.objects.active
        st.name = 'steer'
        decimate(st, 3000)
        objs.append(st)
    everything = [main] + objs
    for o in everything:
        only([o])
        try:
            bpy.ops.mesh.customdata_custom_splitnormals_clear()
            bpy.ops.object.shade_auto_smooth(angle=math.radians(38)) if hasattr(bpy.ops.object, 'shade_auto_smooth') else None
        except RuntimeError:
            pass

    for img in bpy.data.images:
        w, h = img.size
        if max(w, h) > 512:
            k = 512 / max(w, h)
            img.scale(max(1, int(w * k)), max(1, int(h * k)))
            img.pack()

    lo, hi = bounds(everything)
    glb = out / (job['id'] + '.glb')
    bpy.ops.export_scene.gltf(filepath=str(glb), export_format='GLB', export_apply=True, export_yup=True,
                              export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7,
                              export_draco_position_quantization=13, export_image_format='JPEG', export_jpeg_quality=82,
                              export_animations=False, export_skins=False, export_morph=False)
    data = glb.read_bytes()
    (out / (job['id'] + '.js')).write_text("(window.MODEL_DATA = window.MODEL_DATA || {})['%s'] = '%s';\n" % (job['id'], base64.b64encode(data).decode()))
    wb = None
    if all(wheels):
        wb = abs((wheels[2]['y'] + wheels[3]['y']) / 2 - (wheels[0]['y'] + wheels[1]['y']) / 2)
    info.update(id=job['id'], wheels=4 if all(wheels) else found, wb=round(float(wb), 3) if wb else None, tris=sum(tris(o) for o in everything),
                mb=round(len(data) / 1e6, 2), size=[round(float(v), 3) for v in (hi - lo)],
                steer=None if steer_at is None else [round(float(v), 3) for v in steer_at])
    (out / (job['id'] + '.json')).write_text(json.dumps(info))
    side_shot(everything, out / (job['id'] + '_side.png'), job['length'])
    print('DONE', job['id'], info['wheels'], info['tris'], info['mb'], flush=True)


for job in json.loads(Path(jobs_file).read_text()):
    try:
        prep(job)
    except Exception:
        print('FAIL', job['id'], traceback.format_exc()[-900:], flush=True)
