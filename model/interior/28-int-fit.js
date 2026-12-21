/* ===== Interior, part 2c: fit to the hull =====
   Joinery is built from straight faces; this pass trims every interior surface to the inside of the hull lining,
   the way a joiner scribes a panel to the hull, so nothing shows through the hull from outside. Small parts that share one
   geometry (doors, buttons, hinges) stand well inside and are left alone; parts whose normals come from their own shape
   (cushions, bevelled plates) keep them when a corner is trimmed. */
(function fitToHull() {
  boat.updateMatrixWorld(true);
  const BT = SPEC.keel.bowThruster, toBoat = new T.Matrix4(), toLocal = new T.Matrix4(), inv = new T.Matrix4().copy(boat.matrixWorld).invert(), v = new V3();
  // a coarse table of the hull's half-breadth: a point nearer the centreline than all four corners of its cell, less a margin,
  // is well inside and is passed over without the full section look-up
  const DX = .1, DY = .05, Y0 = -2, nx = Math.ceil(L/DX) + 1, ny = Math.ceil(4/DY) + 1, tab = new Float32Array(nx*ny);
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) tab[i*ny + j] = hullHalf(clamp(i*DX, .02, L - .02), Y0 + j*DY);
  const wellInside = (x, y, z) => {
    const i = Math.floor(x/DX), j = Math.floor((y - Y0)/DY); if (i < 0 || j < 0 || i >= nx - 1 || j >= ny - 1) return false;
    const k = i*ny + j; return z < Math.min(tab[k], tab[k + 1], tab[k + ny], tab[k + ny + 1]) - INT.lining*.5 - .005;
  };
  G.interior.traverse(m => {
    if (!m.isMesh || m.userData.noFit || m.geometry.userData.shared) return;
    toBoat.multiplyMatrices(inv, m.matrixWorld); toLocal.copy(toBoat).invert();
    const P = m.geometry.attributes.position; let moved = false;
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(toBoat);
      const x = clamp(v.x, .02, L - .02);
      if (v.y > sheerY(x) - .03) continue;                                 // above the hull: deck and coachroof handle it
      let floor = keelY(x) + INT.lining;
      if (Math.abs(x - BT.x) < BT.d/2 + .14) floor = Math.max(floor, BT.y + BT.d/2 + .03);   // stay clear above the bow thruster tunnel
      if (v.y >= floor && wellInside(x, v.y, Math.abs(v.z))) continue;
      const y = Math.max(v.y, floor), w = Math.max(0, hullHalf(x, y) - INT.lining*.5);
      if (y === v.y && Math.abs(v.z) <= w) continue;
      v.y = y; v.z = Math.sign(v.z)*Math.min(Math.abs(v.z), w);
      v.applyMatrix4(toLocal); P.setXYZ(i, v.x, v.y, v.z); moved = true;
    }
    if (moved) { P.needsUpdate = true; if (m.geometry.index && !m.userData.keepNormals) m.geometry.computeVertexNormals(); m.geometry.computeBoundingSphere(); }
  });
})();
