// Probe: nothing solid may stand in the lanes anywhere on the lap. Expect n: 0 on every map.
// CAPTURE_PROBE=tools/check-lanes-clear.js tools/capture-frame.sh /tmp/x.png 'go=1&map=passosera&view=0' ready
new Promise(async resolve => {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  while (!(window.__g && state === 'drive' && cur.ready && !warming)) await wait(100);
  await wait(6000);
  traffic.group && (traffic.group.visible = false);
  const skip = new Set(); cur.root.traverse(o => skip.add(o));
  const solid = []; scene.updateMatrixWorld(); scene.traverseVisible(o => { if (!o.isMesh || skip.has(o) || !o.geometry.attributes.position) return; const m = [].concat(o.material)[0]; if (o.geometry.boundingSphere && o.geometry.boundingSphere.radius > 1500 && !o.isInstancedMesh && o.position.lengthSq() > 1) return; if (m.transparent || m.blending === THREE.AdditiveBlending || o.geometry.type === 'SphereGeometry') return; solid.push(o); });
  const rc = new THREE.Raycaster(), hits = [], at = +(new URLSearchParams(location.search).get('from') || 0);
  rc.far = 8.5;
  for (let s = at; s < W.L; s += 8) for (const lat of [-5.5, -1.8, 1.8, 5.5]) for (const y of [0.5, 1.6]) {
    const a = posAt(s, lat), b = posAt(s + 8, lat), o = new THREE.Vector3(a.x, y, a.z), d = new THREE.Vector3(b.x, y, b.z).sub(o).normalize();
    rc.set(o, d);
    const h = rc.intersectObjects(solid, false).find(h => !(h.object.isInstancedMesh && h.object.instanceMatrix.usage === THREE.DynamicDrawUsage));
    if (h) { const m = [].concat(h.object.material)[0]; hits.push([s, lat, y, m.type.replace('Mesh', '').replace('Material', ''), String(m.customProgramCacheKey && m.customProgramCacheKey()).slice(0, 18), h.object.geometry.type.slice(0, 10)]); }
  }
  resolve({ ready: true, n: hits.length, spans: [...new Set(hits.map(h => h[0]))].slice(0, 60), sample: hits.filter((h, i) => i % Math.max(1, hits.length / 14 | 0) === 0).slice(0, 16) });
})
