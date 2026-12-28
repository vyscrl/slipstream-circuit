#!/usr/bin/env python3
"""Pack a .glb into dist/models/<id>.js so it loads from file:// too. Textures are capped at 1024 px (needs ffmpeg).

usage: import-car.py model.glb id
"""
import base64, json, struct, subprocess, sys, tempfile
from pathlib import Path

src, car_id = Path(sys.argv[1]), sys.argv[2]
data = src.read_bytes()
jlen = struct.unpack('<I', data[12:16])[0]
gltf = json.loads(data[20:20 + jlen])
blob = data[28 + jlen:]
views = gltf.get('bufferViews', [])
chunks = [blob[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']] for v in views]

for image in gltf.get('images', []):
    i = image.get('bufferView')
    if i is None or len(chunks[i]) < 200_000:
        continue
    with tempfile.TemporaryDirectory() as tmp:
        a, b = Path(tmp) / 'in', Path(tmp) / ('out.jpg' if image['mimeType'] == 'image/jpeg' else 'out.png')
        a.write_bytes(chunks[i])
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(a), '-vf',
                        "scale='min(1024,iw)':'min(1024,ih)':force_original_aspect_ratio=decrease", str(b)], check=True)
        if b.stat().st_size < len(chunks[i]):
            chunks[i] = b.read_bytes()

out = bytearray()
for view, chunk in zip(views, chunks):
    out += b'\0' * (-len(out) % 4)
    view['byteOffset'], view['byteLength'] = len(out), len(chunk)
    out += chunk
out += b'\0' * (-len(out) % 4)
gltf['buffers'] = [{'byteLength': len(out)}]
head = json.dumps(gltf, separators=(',', ':')).encode()
head += b' ' * (-len(head) % 4)
glb = (struct.pack('<4sII', b'glTF', 2, 28 + len(head) + len(out)) + struct.pack('<I4s', len(head), b'JSON') + head
       + struct.pack('<I4s', len(out), b'BIN\0') + bytes(out))
dest = Path(__file__).resolve().parent.parent / 'dist/models' / (car_id + '.js')
dest.write_text("(window.MODEL_DATA = window.MODEL_DATA || {})['%s'] = '%s';\n" % (car_id, base64.b64encode(glb).decode()))
print(dest, round(dest.stat().st_size / 1e6, 1), 'MB')
