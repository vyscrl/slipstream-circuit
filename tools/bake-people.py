"""Run with Blender -b --factory-startup -P tools/bake-people.py -- <source-dir>.

Bake Microsoft Rocketbox avatars (MIT, see CREDITS.md) into dist/models/people.js.
<source-dir> holds av/<Avatar>/ (the avatar's Export FBX and its *_color.tga files) and
anim/{f,m}_{walk_neutral_01,run_neutral,idle}.fbx (idle is idle_neutral_01).

Each avatar gets two decimated meshes skinned to 22 bones, one texture atlas and a table
of bone matrices per animation frame; the game skins the instances in the vertex shader.
"""
import base64
import json
from pathlib import Path
import struct
import sys
import tempfile

import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector

SOURCE = Path(sys.argv[-1])
OUTPUT = Path(__file__).resolve().parents[1] / 'dist' / 'models' / 'people.js'
AVATARS = ['Female_Adult_01', 'Male_Adult_01', 'Female_Adult_07', 'Male_Adult_06',
           'Female_Adult_17', 'Male_Adult_04', 'Female_Adult_04', 'Male_Adult_12']
NEAR, FAR = 5000, 760
FRAMES = {'walk': 24, 'run': 16, 'idle': 24}
ORDER = ('walk', 'run', 'idle', 'walkHold', 'idleHold')
BONES = ['Pelvis', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head'] + [
    side + ' ' + name for side in 'LR'
    for name in ('Clavicle', 'UpperArm', 'Forearm', 'Hand', 'Thigh', 'Calf', 'Foot', 'Toe0')]
# Blender (Z up, avatar facing -Y) to the game (Y up, facing +Z)
AXES = Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, -1, 0, 0), (0, 0, 0, 1)))


def import_fbx(path):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.fbx(filepath=str(path))
    return [o for o in bpy.data.objects if o not in before]


def world_rest(armature, name):
    return armature.matrix_world @ armature.data.bones['Bip01 ' + name].matrix_local


def sample(path, count, kind):
    """World rotation of every bone and the pelvis position, over one loop of the clip."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    armature = next(o for o in import_fbx(path) if o.type == 'ARMATURE')
    start, end = armature.animation_data.action.frame_range
    scene = bpy.context.scene
    frames = []

    def pose(at):
        scene.frame_set(int(at), subframe=at - int(at))
        bpy.context.view_layer.update()
        rotations = {n: (armature.matrix_world @ armature.pose.bones['Bip01 ' + n].matrix).to_quaternion()
                     for n in BONES}
        pelvis = armature.matrix_world @ armature.pose.bones['Bip01 Pelvis'].head
        return rotations, pelvis.copy()

    # how the relaxed hand holds its fingers, each joint relative to the one above
    scene.frame_set(int(start))
    bpy.context.view_layer.update()
    fingers = {b.name: (b.parent.matrix.to_quaternion().inverted() @ b.matrix.to_quaternion())
               for b in armature.pose.bones if 'Finger' in b.name and 'Nub' not in b.name}

    first, last = pose(start)[1], pose(end)[1]
    travel = Vector((0, last.y - first.y, 0))
    for i in range(count):
        rotations, pelvis = pose(start + (end - start) * i / count)
        pelvis -= travel * (i / count)
        pelvis.y -= first.y
        pelvis.x -= first.x
        frames.append((rotations, pelvis))
    scale_height = world_rest(armature, 'Pelvis').translation.z
    if scale_height < 0.3:  # clips whose rest pose lies at the origin
        scale_height = sum(f[1].z for f in frames) / len(frames)
    return dict(frames=frames, fingers=fingers, height=scale_height, stride=abs(travel.y),
                seconds=(end - start) / scene.render.fps)


def umbrella_arm(rotations, rest):
    """Right upper arm along the ribs, forearm raised, hand in front of the chest."""
    out = dict(rotations)
    for name, child, direction in (('R UpperArm', 'R Forearm', (-0.10, -0.18, -1.0)),
                                   ('R Forearm', 'R Hand', (0.22, -0.55, 0.80))):
        along = rest[child].translation - rest[name].translation
        turn = along.normalized().rotation_difference(Vector(direction).normalized())
        out[name] = turn @ rest[name].to_quaternion()
    # the hand keeps its bind relation to the forearm
    fore = out['R Forearm'] @ rest['R Forearm'].to_quaternion().inverted()
    out['R Hand'] = fore @ rest['R Hand'].to_quaternion()
    return out


def solve(rest, parents, rotations, pelvis):
    """Skinning matrices (world bind space to world posed space) from bone rotations."""
    posed, skin = {}, {}
    for name in BONES:  # parents come first
        if name == 'Pelvis':
            position = pelvis
        else:
            parent = parents[name]
            position = skin[parent] @ rest[name].translation
        posed[name] = Matrix.Translation(position) @ rotations[name].to_matrix().to_4x4()
        rest_frame = Matrix.Translation(rest[name].translation) @ rest[name].to_quaternion().to_matrix().to_4x4()
        skin[name] = posed[name] @ rest_frame.inverted()
    return skin


def relax_hands(armature, body, fingers):
    """Curl the spread bind-pose fingers into the mesh; they are not animated in the game."""
    armature.data.pose_position = 'POSE'
    for bone in armature.pose.bones:
        if bone.name in fingers:
            own = bone.bone.parent.matrix_local.to_quaternion().inverted() @ bone.bone.matrix_local.to_quaternion()
            bone.rotation_mode = 'QUATERNION'
            bone.rotation_quaternion = own.inverted() @ fingers[bone.name]
    bpy.context.view_layer.update()
    evaluated = body.evaluated_get(bpy.context.evaluated_depsgraph_get())
    posed = evaluated.to_mesh()
    points = np.empty(len(posed.vertices) * 3, np.float32)
    posed.vertices.foreach_get('co', points)
    evaluated.to_mesh_clear()
    for modifier in list(body.modifiers):
        body.modifiers.remove(modifier)
    body.data.vertices.foreach_set('co', points)
    body.data.update()
    armature.data.pose_position = 'REST'


def atlas(folder, work):
    """1024px: body | head on top, hair colour | hair mask below."""
    out = np.zeros((1024, 1024, 4), np.float32)  # rows bottom-up, like Blender and three's flipY
    out[..., 3] = 1

    def load(pattern):
        found = sorted(folder.glob(pattern))
        if not found:
            return None
        image = bpy.data.images.load(str(found[0]))
        image.alpha_mode = 'CHANNEL_PACKED'
        image.scale(512, 512)
        data = np.empty(512 * 512 * 4, np.float32)
        image.pixels.foreach_get(data)
        return data.reshape(512, 512, 4)

    body, head, hair = load('*_body_color.tga'), load('*_head_color.tga'), load('*_opacity_color.tga')
    out[512:, :512, :3] = body[..., :3]
    out[512:, 512:, :3] = head[..., :3]
    if hair is not None:
        # bleed the hair colour into the clear texels so the card edges don't turn dark
        solid = hair[..., 3] > 0.5
        mean = hair[..., :3][solid].mean(axis=0) if solid.any() else 0
        out[:512, :512, :3] = np.where(solid[..., None], hair[..., :3], mean)
        out[:512, 512:, :3] = hair[..., 3:4]
    image = bpy.data.images.new('atlas', 1024, 1024, alpha=True)
    image.pixels.foreach_set(out.ravel())
    path = work / 'atlas.jpg'
    image.filepath_raw = str(path)
    image.file_format = 'JPEG'
    bpy.context.scene.render.image_settings.quality = 80
    image.save(quality=80)
    return 'data:image/jpeg;base64,' + base64.b64encode(path.read_bytes()).decode()


def pack(mesh_object, budget, parents_all):
    mesh_object.data.calc_loop_triangles()
    total = len(mesh_object.data.loop_triangles)
    modifier = mesh_object.modifiers.new('lod', 'DECIMATE')
    modifier.ratio = min(1.0, budget / total)
    modifier.use_collapse_triangulate = True
    modifier.vertex_group = 'detail'
    modifier.vertex_group_factor = 4
    evaluated = mesh_object.evaluated_get(bpy.context.evaluated_depsgraph_get())
    mesh = evaluated.to_mesh()
    mesh.calc_loop_triangles()
    matrix = AXES @ mesh_object.matrix_world
    turn = matrix.to_3x3().inverted().transposed()
    uvs = mesh.uv_layers[0].data
    groups = [g.name.replace('Bip01 ', '') for g in mesh_object.vertex_groups]

    def influences(vertex):
        total_by_bone = {}
        for group in vertex.groups:
            name = groups[group.group]
            if name == 'detail':
                continue
            while name not in BONES and name in parents_all:
                name = parents_all[name]
            index = BONES.index(name) if name in BONES else 0
            total_by_bone[index] = total_by_bone.get(index, 0) + group.weight
        best = sorted(total_by_bone.items(), key=lambda kv: -kv[1])[:4] or [(0, 1)]
        scale = sum(w for _, w in best) or 1
        bytes_ = [round(w / scale * 255) for _, w in best]
        bytes_[0] += 255 - sum(bytes_)
        best += [(0, 0)] * (4 - len(best))
        return [b for b, _ in best], bytes_ + [0] * (4 - len(bytes_))

    weights = [influences(v) for v in mesh.vertices]
    vertices, indices = {}, bytearray()
    for triangle in mesh.loop_triangles:
        material = mesh.materials[triangle.material_index].name.lower()
        corner = [uvs[i].uv for i in triangle.loops]
        # whole-tile offset per triangle, so wrapped islands stay continuous
        base = [np.floor(min(c[a] for c in corner) + 1e-4) for a in (0, 1)]
        u0, v0 = (0.5, 0.5) if 'head' in material else (0, 0) if 'opacity' in material else (0, 0.5)
        for loop, uv in zip(triangle.loops, corner):
            index = mesh.loops[loop].vertex_index
            point = matrix @ mesh.vertices[index].co
            normal = (turn @ mesh.corner_normals[loop].vector).normalized()
            u = min(0.998, max(0.002, uv.x - base[0])) * 0.5 + u0
            v = min(0.998, max(0.002, uv.y - base[1])) * 0.5 + v0
            key = struct.pack('<3h3b2H4B4B', *[round(c * 1000) for c in point], *[round(c * 127) for c in normal],
                              round(u * 65535), round(v * 65535), *weights[index][0], *weights[index][1])
            indices.extend(struct.pack('<H', vertices.setdefault(key, len(vertices))))
    evaluated.to_mesh_clear()
    mesh_object.modifiers.remove(modifier)
    print('  lod', budget, len(vertices), 'verts', len(indices) // 6, 'triangles', flush=True)
    return dict(count=len(vertices), data=base64.b64encode(b''.join(vertices) + indices).decode()), list(vertices)


def bake(name, clips, work):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    folder = SOURCE / 'av' / name
    objects = import_fbx(folder / (name + '.fbx'))
    armature = next(o for o in objects if o.type == 'ARMATURE')
    body = max((o for o in objects if o.type == 'MESH'), key=lambda o: len(o.data.vertices))
    relax_hands(armature, body, clips[name[0].lower(), 'idle']['fingers'])
    bpy.context.view_layer.update()
    rest = {n: world_rest(armature, n) for n in BONES}
    parents_all = {b.name.replace('Bip01 ', ''): b.parent.name.replace('Bip01 ', '')
                   for b in armature.data.bones if b.parent and b.parent.name != 'Bip01'}
    parents = {}
    for n in BONES[1:]:
        p = parents_all[n]
        while p not in BONES:
            p = parents_all[p]
        parents[n] = p
    # collapse the face last: faces are what gives a low mesh away
    head = {i for p in body.data.polygons if 'head' in body.data.materials[p.material_index].name.lower()
            for i in p.vertices}
    detail = body.vertex_groups.new(name='detail')
    detail.add(list(head), 0.15, 'REPLACE')
    detail.add([i for i in range(len(body.data.vertices)) if i not in head], 1.0, 'REPLACE')
    print(name, flush=True)
    near, raw = pack(body, NEAR, parents_all)
    far, _ = pack(body, FAR, parents_all)

    # the soles, used to keep the feet on the pavement
    record = [struct.unpack('<3h3b2H4B4B', key) for key in raw]
    points = np.array([(r[0] / 1000, r[1] / 1000, r[2] / 1000, 1) for r in record])
    bone = np.array([r[8:12] for r in record])
    weight = np.array([r[12:16] for r in record]) / 255
    low = points[:, 1] < 0.25
    height = float(points[:, 1].max() - points[:, 1].min())

    gender = name[0].lower()
    table, info, row = bytearray(), {}, 0
    hand = np.zeros(3)
    for clip_name in ORDER:
        hold = clip_name.endswith('Hold')
        clip = clips[gender, clip_name.replace('Hold', '')]
        ratio = rest['Pelvis'].translation.z / clip['height']
        solved = []
        for rotations, pelvis in clip['frames']:
            if hold:
                rotations = umbrella_arm(rotations, rest)
            skin = solve(rest, parents, rotations, pelvis * ratio)
            game = [AXES @ skin[n] @ AXES.inverted() for n in BONES]
            stack = np.array([np.array(m) for m in game])
            moved = np.einsum('vi,viab,vb->va', weight[low], stack[bone[low]], points[low])
            solved.append((game, float(moved[:, 1].min())))
        floor = min(s[1] for s in solved)
        for game, lowest in solved:
            drop = floor if clip_name == 'run' else lowest  # running keeps its flight phase
            for m in game:
                for a in range(3):
                    shift = m[a][3] - (drop if a == 1 else 0)
                    table.extend(struct.pack('<4h', *[round(max(-1, min(1, m[a][i])) * 32767) for i in range(3)],
                                             round(max(-3.9, min(3.9, shift)) * 8192)))
            if clip_name == 'walkHold':
                at = AXES @ world_rest(armature, 'R Finger2').translation
                palm = game[BONES.index('R Hand')] @ at
                hand += np.array((palm.x, palm.y - lowest, palm.z)) / len(solved)
        info[clip_name] = [row, len(solved), round(clip['stride'] * ratio, 3), round(clip['seconds'], 3)]
        row += len(solved)
    print('  height', round(height, 3), 'hand', hand.round(3), {k: v[2] for k, v in info.items()}, flush=True)
    return dict(name=name, height=round(height, 3), hand=[round(float(v), 3) for v in hand], clips=info, rows=row,
                anim=base64.b64encode(bytes(table)).decode(), near=near, far=far, atlas=atlas(folder, work))


CLIPS = {}
for gender in 'fm':
    for kind, stem in (('walk', 'walk_neutral_01'), ('run', 'run_neutral'), ('idle', 'idle')):
        CLIPS[gender, kind] = sample(SOURCE / 'anim' / f'{gender}_{stem}.fbx', FRAMES[kind], kind)
with tempfile.TemporaryDirectory() as folder:
    people = [bake(name, CLIPS, Path(folder)) for name in AVATARS]
OUTPUT.write_text('// Generated by tools/bake-people.py from Microsoft Rocketbox (MIT). See CREDITS.md.\n'
                  'const PEOPLE_DATA = ' + json.dumps(dict(bones=len(BONES), avatars=people), separators=(',', ':')) + ';\n')
print('wrote', OUTPUT.stat().st_size, 'bytes')
