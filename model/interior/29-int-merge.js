/* ===== Interior, part 2d: merge and finish =====
   The joinery is built from a few thousand small parts. Once they are trimmed to the hull, the parts that share a material
   are merged into one mesh per material in each group (the ceiling and the ladder are their own groups, as the viewer hides
   them), so the whole interior draws in a few dozen calls. Every lit material also gets the warm cabin reflections in
   place of the sky. */
(function mergeInterior() {
  boat.updateMatrixWorld(true);
  const homes = [G.ceiling, G.ladder, G.headDoor, IG].filter(Boolean), home = o => { for (let p = o.parent; p; p = p.parent) if (homes.includes(p)) return p; return null; };
  const buckets = new Map();
  IG.traverse(o => {
    if (!o.isMesh || o.userData.keep || !o.visible) return;
    const h = home(o), k = h.uuid + '|' + o.material.uuid;
    if (!buckets.has(k)) buckets.set(k, { h, m: o.material, list: [] });
    buckets.get(k).list.push(o);
  });
  const inv = new T.Matrix4(), mtx = new T.Matrix4(), nm = new T.Matrix3(), v = new V3();
  buckets.forEach(({ h, m, list }) => {
    if (list.length < 2) return;
    inv.copy(h.matrixWorld).invert();
    let nv = 0, ni = 0;
    list.forEach(o => { const g = o.geometry; nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; });
    const withUV = list.some(o => o.geometry.attributes.uv), withCol = !!m.vertexColors;
    const pos = new Float32Array(nv*3), nor = new Float32Array(nv*3), uv = withUV ? new Float32Array(nv*2) : null, col = withCol ? new Float32Array(nv*3).fill(1) : null;
    const idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
    let ov = 0, oi = 0;
    list.forEach(o => {
      const g = o.geometry, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, K = g.attributes.color;
      mtx.multiplyMatrices(inv, o.matrixWorld); nm.getNormalMatrix(mtx);
      for (let i = 0; i < P.count; i++) {
        const j = ov + i;
        v.fromBufferAttribute(P, i).applyMatrix4(mtx); pos[3*j] = v.x; pos[3*j + 1] = v.y; pos[3*j + 2] = v.z;
        if (N) { v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); nor[3*j] = v.x; nor[3*j + 1] = v.y; nor[3*j + 2] = v.z; }
        if (uv && U) { uv[2*j] = U.getX(i); uv[2*j + 1] = U.getY(i); }
        if (col && K) { col[3*j] = K.getX(i); col[3*j + 1] = K.getY(i); col[3*j + 2] = K.getZ(i); }
      }
      if (g.index) for (let i = 0; i < g.index.count; i++) idx[oi + i] = g.index.getX(i) + ov;
      else for (let i = 0; i < P.count; i++) idx[oi + i] = ov + i;
      oi += g.index ? g.index.count : P.count; ov += P.count;
      o.parent.remove(o);
    });
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('normal', new T.BufferAttribute(nor, 3));
    if (uv) geo.setAttribute('uv', new T.BufferAttribute(uv, 2)); if (col) geo.setAttribute('color', new T.BufferAttribute(col, 3));
    geo.setIndex(new T.BufferAttribute(idx, 1)); geo.computeBoundingSphere();
    const mesh = new T.Mesh(geo, m); mesh.receiveShadow = true; mesh.castShadow = !m.isMeshBasicMaterial && m !== intMat.curtain; h.add(mesh);
    list.forEach(o => o.geometry.dispose());       // a geometry shared by several parts is disposed more than once, which is harmless
  });
  // drop the empty holders the parts were placed with
  const empty = []; IG.traverse(o => { if (o.isGroup && !homes.includes(o) && !o.children.length) empty.push(o); }); empty.forEach(o => o.parent.remove(o));
  // warm reflections for every lit material inside
  const env = IG.userData.envRT.texture;
  IG.traverse(o => { if (o.isMesh && o.material.isMeshStandardMaterial && !o.material.envMap) { o.material.envMap = env; o.material.needsUpdate = true; } });
  // depth pre-pass: merged, the joinery can no longer be drawn near parts first, so every hidden surface behind the visible
  // one would be shaded with all the cabin lights and the shadow. A depth-only copy of each opaque mesh, drawn before
  // everything else, lets the lit pass shade each pixel once (saloon view on an integrated GPU: 29 ms a frame down to 9.5).
  const depthOnly = new Map(), twins = [];
  IG.traverse(o => {
    const m = o.material;
    if (!o.isMesh || m.transparent || m.alphaTest > 0 || !m.depthWrite || !m.colorWrite) return;
    const k = [m.side, m.polygonOffset, m.polygonOffsetFactor, m.polygonOffsetUnits].join();
    if (!depthOnly.has(k)) depthOnly.set(k, new T.MeshBasicMaterial({ colorWrite: false, side: m.side, polygonOffset: m.polygonOffset, polygonOffsetFactor: m.polygonOffsetFactor, polygonOffsetUnits: m.polygonOffsetUnits }));
    twins.push([o, depthOnly.get(k)]);
  });
  twins.forEach(([o, m]) => { const t = new T.Mesh(o.geometry, m); t.renderOrder = -1; t.position.copy(o.position); t.quaternion.copy(o.quaternion); t.scale.copy(o.scale); t.userData.depthTwin = true; o.parent.add(t); });
  INT.drawStats = { meshes: 0, triangles: 0 };
  IG.traverse(o => { if (o.isMesh && !o.userData.depthTwin) { INT.drawStats.meshes++; INT.drawStats.triangles += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count)/3; } });
})();
