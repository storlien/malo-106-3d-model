/* ===== Fittings, part 2: 3D shapes =====
   buildFitting(f) turns one catalog entry (10-fit-data.js) into a THREE.Group in metres, in the fitting's local frame
   (see the top of 10-fit-data.js). Shapes follow the drawn sizes: every socket mouth sits where its port says,
   with the bore open to the depth a tube goes in. Cosmetic details (screw heads, plate holes, split lines) are
   placed by eye from the listing photos.
   fitPortsM(f) gives the ports in metres with their mouth and tube-stop points, for joining tubes to fittings.
   Needs T, M, mat and roundRect from js/10-core.js. Builds nothing until called. */

const FIT_MM = 0.001;
let fitMats = null;
const fitMat = () => fitMats || (fitMats = {
  steel: mat.steel,
  cast: M('#d9dee2', { roughness: .2, metalness: .92 }),          // polished casting, a touch duller than tube
  bore: M('#6d747a', { roughness: .45, metalness: .8 }),
  screw: M('#2b2f33', { roughness: .45, metalness: .6 }),
  hole: M('#15181b', { roughness: .8 }),
});

/* Ports in metres. mouth: where the tube enters; stop: where its end sits. */
function fitPortsM(f) {
  const k = FIT_MM;
  return f.ports.map(p => {
    const at = p.at.map(v => v*k), pt = s => at.map((v, i) => v + p.dir[i]*s*k);
    return { name: p.name, kind: p.kind, dir: p.dir.slice(), at, mouth: pt(p.c2e), stop: pt(p.c2e - p.depth), c2e: p.c2e*k, depth: p.depth*k };
  });
}

/* A lathe profile along +y, turned to point along dir and moved to at. Profile points are [radius, s] in mm. */
function fitLathe(g, prof, at, dir, m, seg = 40) {
  const geo = new T.LatheGeometry(prof.map(([r, s]) => new T.Vector2(r*FIT_MM, s*FIT_MM)), seg);
  geo.applyMatrix4(new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(...dir).normalize())));
  geo.translate(...at.map(v => v*FIT_MM));
  geo.computeVertexNormals();
  return put(g, geo, m);
}
/* Profiles. e = small chamfer at the rims. */
const fitE = .7;
// a socket: outside from s0 to the mouth at s1, bore r down to the floor at f (a disk closes the bore there)
const fitSocketProf = (s0, s1, R, r, f) => [[0, f], [r, f], [r, s1 - fitE], [r + fitE, s1], [R - fitE, s1], [R, s1 - fitE], [R, s0]];
// open both ends
const fitThroughProf = (s0, s1, R, r) => [[R, s0 + fitE], [R - fitE, s0], [r + fitE, s0], [r, s0 + fitE], [r, s1 - fitE], [r + fitE, s1], [R - fitE, s1], [R, s1 - fitE], [R, s0 + fitE]];
// solid, closed both ends, with a rounded far end
const fitClosedProf = (s0, s1, R, dome = 0) => {
  const p = [[0, s0], [R - fitE, s0], [R, s0 + fitE], [R, s1 - dome]];
  for (let i = 1; i <= 6; i++) { const a = i/6*Math.PI/2; p.push([R*Math.cos(a), s1 - dome + dome*Math.sin(a)]); }
  if (!dome) p.splice(-6, 6, [R - fitE, s1], [0, s1]);
  return p;
};

/* A screw head flush on the outside of a cylinder: axis along dir, at distance s from at, on the side n. */
function fitScrew(g, at, dir, s, R, n, rHead = 2.8, m) {
  const d = new T.Vector3(...dir).normalize(), side = new T.Vector3(...n).normalize();
  const c = new T.Vector3(...at).addScaledVector(d, s).addScaledVector(side, R);
  const head = put(g, new T.CylinderGeometry(rHead*FIT_MM, rHead*FIT_MM, .8*FIT_MM, 16), m || fitMat().screw, false);
  head.position.copy(c.multiplyScalar(FIT_MM));
  head.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), side);
  return head;
}
// a side square to dir, preferring the given hint
const fitSide = (dir, hint = [0, 0, 1]) => {
  const d = new T.Vector3(...dir), h = new T.Vector3(...hint);
  if (Math.abs(d.dot(h)) > .95) h.set(0, 1, 0);
  return h.sub(d.clone().multiplyScalar(d.dot(h))).normalize().toArray();
};

/* One socket arm of a junction, from inside the body (s0) to its mouth, with its grub screws. */
function fitArm(g, f, p, R, r, s0, cast = true) {
  const m = fitMat();
  fitLathe(g, fitSocketProf(s0, p.c2e, R, r, p.c2e - p.depth), p.at, p.dir, cast ? m.cast : m.steel);
  const sock = Math.min(p.depth, p.c2e - s0), n = fitSide(p.dir, [0, 0, 1]);
  if (cast) fitScrew(g, p.at, p.dir, p.c2e - Math.min(9, sock/2), R, n);
  else fitScrew(g, p.at, p.dir, p.c2e - Math.min(7, sock/2), R + .4, n, 2.6, m.steel);   // pressed: cross-head pan screws
}
function fitThroughArm(g, p, q, R, r, cast = true) {   // one tube-wide body from port q's mouth to port p's mouth
  const m = fitMat();
  fitLathe(g, fitThroughProf(-q.c2e, p.c2e, R, r), p.at, p.dir, cast ? m.cast : m.steel);
  const n = fitSide(p.dir, [0, 0, 1]);
  [p.c2e - 9, -q.c2e + 9].forEach(s => fitScrew(g, p.at, p.dir, s, R, n, cast ? 2.8 : 2.6, cast ? m.screw : m.steel));
}

/* Plates for bases and brackets: underside at y = 0. */
function fitPlate(g, plate, t, holeR = 3.2) {
  const m = fitMat(), v = x => Array.isArray(x) ? x[0] : x;
  let holes;
  if (plate.shape === 'round') {
    const d = v(plate.d), rc = Math.min(v(plate.circle), d - 14)/2;
    const disk = put(g, new T.CylinderGeometry(d/2*FIT_MM, d/2*FIT_MM, t*FIT_MM, 48), m.cast); disk.position.y = t/2*FIT_MM;
    holes = [0, 1, 2].map(i => { const a = Math.PI/6 + i*2*Math.PI/3; return [rc*Math.cos(a), rc*Math.sin(a)]; });   // three screws, one at the back
    holes = holes.map(([x, z]) => [-x, z]);
  } else {
    const l = v(plate.l), w = v(plate.w), hx = v(plate.hx), hz = v(plate.hz);
    const geo = new T.ExtrudeGeometry(roundRect(l*FIT_MM, w*FIT_MM, 5*FIT_MM), { depth: t*FIT_MM, bevelEnabled: false, curveSegments: 6 });
    geo.rotateX(Math.PI/2); geo.translate(0, t*FIT_MM, 0); put(g, geo, m.cast);
    holes = plate.holes === 2 ? [[-l/2 + 8, -hz/2], [-l/2 + 8, hz/2]] : [[-hx/2, -hz/2], [-hx/2, hz/2], [hx/2, -hz/2], [hx/2, hz/2]];
  }
  holes.forEach(([x, z]) => {   // countersunk screw holes, drawn as dark rings on the top
    const h = put(g, new T.CylinderGeometry(holeR*FIT_MM, holeR*1.6*FIT_MM, .6*FIT_MM, 20), m.hole, false);
    h.position.set(x*FIT_MM, (t + .05)*FIT_MM, z*FIT_MM);
  });
}

/* A socket rising from a plate at any angle: built as a straight arm, then everything below the plate's top is
   pressed onto it, which gives the flared foot the castings have. */
function fitBaseSocket(g, p, R, r, t) {
  const a = Math.asin(p.dir[1]), s0 = (t - R*Math.cos(a))/Math.sin(a) - 1;
  const mesh = fitLathe(g, fitSocketProf(Math.min(0, s0), p.c2e, R, r, p.c2e - p.depth), p.at, p.dir, fitMat().cast, 48);
  const pos = mesh.geometry.attributes.position, top = t*FIT_MM;
  for (let i = 0; i < pos.count; i++) if (pos.getY(i) < top) pos.setY(i, top);
  pos.needsUpdate = true; mesh.geometry.computeVertexNormals();
  fitScrew(g, p.at, p.dir, p.c2e - 10, R, fitSide(p.dir, [0, 0, 1]));
}

/* ---------- the builder ---------- */
function buildFitting(f) {
  const g = new T.Group(); g.name = f.id; g.userData.fitting = f;
  const m = fitMat(), v = k => fitV(f, k), r = v('bore')/2, cast = f.family !== 'pressed';
  const R = (v('od') || FIT_OD[f.family === 'pressed' ? 'pressed' : 'cast'][f.size])/2, Rs = (FIT_OD.split[f.size])/2;
  const port = n => f.ports.find(p => p.name === n), sphere = rad => {
    const s = put(g, new T.SphereGeometry(rad*FIT_MM, 40, 20), cast ? m.cast : m.steel); return s;
  };
  switch (f.type) {
    case 'elbow': case 'corner': case 'cross':
      sphere(R); f.ports.forEach(p => fitArm(g, f, p, R, r, 0, cast)); break;
    case 'coupler': { const a = port('a'), b = port('b');
      fitLathe(g, fitThroughProf(-a.c2e, b.c2e, R, r), [0, 0, 0], [1, 0, 0], cast ? m.cast : m.steel);
      [-1, 1].forEach(sg => [9, cast ? 20 : 9].forEach((s, i) => { if (cast || i === 0) fitScrew(g, [0, 0, 0], [sg, 0, 0], (sg > 0 ? b : a).c2e - (cast ? s : 11.5), R, [0, 0, 1], cast ? 2.8 : 2.6, cast ? m.screw : m.steel); }));
      break; }
    case 'tee': case 'tee60': case 'fourway3d': {
      const run = port('run'), runB = port('runB'), Rr = f.split ? Rs : R;
      fitThroughArm(g, run, runB, Rr, r, cast);
      const branches = f.ports.filter(p => p.kind === 'socket');
      branches.forEach(p => fitArm(g, f, p, f.type === 'tee60' || f.split ? (cast ? FIT_OD.cast[f.size]/2 : R) : R, r, r/Math.max(.5, p.dir[1] || 1)*.9, cast));
      if (f.split) {   // the run is split lengthwise on the side away from the branch, closed by a cap screw
        const line = put(g, new T.BoxGeometry(run.c2e*2*FIT_MM, .9*FIT_MM, 1.2*FIT_MM), m.hole, false); line.position.set(0, -Rr*FIT_MM, 0);
        const boss = put(g, new T.CylinderGeometry(4.5*FIT_MM, 4.5*FIT_MM, 6*FIT_MM, 20), m.cast); boss.rotation.x = Math.PI/2; boss.position.set(0, -(Rr - 5)*FIT_MM, (Rr + 1)*FIT_MM);
        const head = put(g, new T.CylinderGeometry(3.6*FIT_MM, 3.6*FIT_MM, 2*FIT_MM, 16), m.screw, false); head.rotation.x = Math.PI/2; head.position.set(0, -(Rr - 5)*FIT_MM, (Rr + 4.5)*FIT_MM);
        if (f.hinged) { const kn = put(g, new T.CylinderGeometry(3*FIT_MM, 3*FIT_MM, run.c2e*1.6*FIT_MM, 16), m.cast); kn.rotation.z = Math.PI/2; kn.position.set(0, -(Rr - 2)*FIT_MM, -(Rr + .5)*FIT_MM); }
      }
      break; }
    case 'base': fitPlate(g, f.plate, v('t')); fitBaseSocket(g, f.ports[0], R, r, v('t')); break;
    case 'saddle': {
      const p = port('run'), q = port('runB'), t = FIT_OD.plate[f.size], L = v('length'), W = v('width'), y = p.at[1];
      fitPlate(g, { shape: 'rect', l: L, w: W, holes: 4, hx: L - 14, hz: W - 12 }, t);
      fitThroughArm(g, p, q, R, r);
      box(g, [0, (t + y)/2*FIT_MM, 0], [L*FIT_MM, (y - t)*FIT_MM, R*1.3*FIT_MM], m.cast);
      break; }
    case 'bracket': {
      const p = port('run'), q = port('runB'), t = FIT_OD.plate[f.size], Rg = (v('ringOD') || FIT_OD.cast[f.size])/2, y = p.at[1];
      const L = v('ringLen'), pl = Math.max(v('plateL'), v('plateW')), pw = Math.min(v('plateL'), v('plateW'));
      fitPlate(g, { shape: 'rect', l: pl, w: pw, holes: 4, hx: v('holes'), hz: 0 }, t);
      rod(g, [0, t*FIT_MM, 0], [0, (y - Rg + 2)*FIT_MM, 0], (f.size === 25 ? 6 : 8)*FIT_MM, m.cast, 20, (f.size === 25 ? 4.5 : 6)*FIT_MM);
      if (q) fitLathe(g, fitThroughProf(-L/2, L/2, Rg, r), p.at, [1, 0, 0], m.cast);
      else fitLathe(g, fitSocketProf(-L/2, L/2, Rg, r, L/2 - p.depth), p.at, [1, 0, 0], m.cast);
      if (!q) fitLathe(g, [[0, -L/2 - 3], [Rg - 4, -L/2 - 2.2], [Rg, -L/2]], p.at, [1, 0, 0], m.cast);   // domed closed end
      fitScrew(g, p.at, [1, 0, 0], 0, Rg, [0, 0, 1]);
      break; }
    case 'jaw': {
      const W = v('width'), Rg = r + 3.5, tab = port('tab'), gap = 6, cheek = 4.5;
      fitLathe(g, fitThroughProf(-W/2, W/2, Rg, r), [0, 0, 0], [1, 0, 0], m.cast);
      [-1, 1].forEach(sg => {   // two cheeks running out from the ring to the jaw's end, with the pin between them
        const geo = new T.ExtrudeGeometry(roundRect(W*.72*FIT_MM, (tab.c2e - Rg*.4)*FIT_MM, 7*FIT_MM), { depth: cheek*FIT_MM, bevelEnabled: false });
        geo.translate(0, -(Rg*.4 + (tab.c2e - Rg*.4)/2)*FIT_MM, sg > 0 ? gap/2*FIT_MM : -(gap/2 + cheek)*FIT_MM); put(g, geo, m.cast);
      });
      const pin = put(g, new T.CylinderGeometry(2.6*FIT_MM, 2.6*FIT_MM, (gap + 2*cheek + 2)*FIT_MM, 16), m.steel); pin.rotation.x = Math.PI/2; pin.position.set(0, -(tab.c2e - 6)*FIT_MM, 0);
      const slot = put(g, new T.CylinderGeometry(4.5*FIT_MM, 4.5*FIT_MM, 1.6*FIT_MM, 20), m.cast); slot.rotation.x = Math.PI/2; slot.position.set(0, -(tab.c2e - 6)*FIT_MM, (gap/2 + cheek + 1)*FIT_MM);
      fitScrew(g, [0, 0, 0], [0, -1, 0], Rg + 7, 2.2, [0, 0, 1], 3.2);   // hex set screw that locks the ring on the tube
      if (f.hinged) { const kn = put(g, new T.CylinderGeometry(2.5*FIT_MM, 2.5*FIT_MM, W*FIT_MM, 16), m.cast); kn.rotation.z = Math.PI/2; kn.position.set(0, Rg*FIT_MM, 0); }
      break; }
    case 'eyeEnd': {
      const L = v('length'), s = v('sock') + 3, th = v('tab'), Rc = r + 2.2;
      fitLathe(g, [[0, s], [r, s], [r, fitE], [r + fitE, 0], [Rc - fitE, 0], [Rc, fitE], [Rc, s - 4], [Rc - 4, s], [6, s + 2], [0, s + 2]], [0, 0, 0], [1, 0, 0], m.cast);
      const ty = new T.Shape(); ty.moveTo(s - 2, -7); ty.lineTo(L - 7, -7); ty.absarc(L - 7, 0, 7, -Math.PI/2, Math.PI/2, false); ty.lineTo(s - 2, 7); ty.lineTo(s - 2, -7);
      const hole = new T.Path(); hole.absarc(L - 7, 0, 3.2, 0, Math.PI*2, true); ty.holes.push(hole);
      const geo = new T.ExtrudeGeometry(ty, { depth: th, bevelEnabled: false, curveSegments: 16 }); geo.translate(0, 0, -th/2); geo.scale(FIT_MM, FIT_MM, FIT_MM); put(g, geo, m.cast);
      fitScrew(g, [0, 0, 0], [1, 0, 0], v('screwAt'), Rc, [0, 1, 0], 2);
      break; }
    case 'swivel': {
      const a = port('a'), b = port('b'), Ro = R;
      fitLathe(g, fitSocketProf(-1.5, b.c2e, Ro, r, b.c2e - b.depth + 1.5), [0, 0, 0], [1, 0, 0], m.cast);
      fitLathe(g, fitSocketProf(-1.5, a.c2e, Ro, r, a.c2e - a.depth + 1.5), [0, 0, 0], [-1, 0, 0], m.cast);
      const split = put(g, new T.CylinderGeometry((Ro + .2)*FIT_MM, (Ro + .2)*FIT_MM, .8*FIT_MM, 40, 1, true), m.hole, false); split.rotation.z = Math.PI/2 - .5;   // slanted split
      const ring = put(g, new T.TorusGeometry(9*FIT_MM, 1.1*FIT_MM, 10, 32), m.steel); ring.position.set(0, -(Ro + 9)*FIT_MM, 0);
      const pin = put(g, new T.CylinderGeometry(2*FIT_MM, 2*FIT_MM, 12*FIT_MM, 12), m.steel); pin.position.set(0, -(Ro + 2)*FIT_MM, 0);
      break; }
    case 'swivelSide': {
      f.ports.forEach(p => fitLathe(g, fitSocketProf(-6, p.c2e, Rs - 1, r, p.c2e - p.depth), p.at, p.dir, m.cast));
      const z = Math.abs(f.ports[0].at[2]), piv = put(g, new T.CylinderGeometry(6*FIT_MM, 6*FIT_MM, 2*z*FIT_MM, 20), m.cast);
      piv.rotation.x = Math.PI/2; piv.position.set(-2*FIT_MM, -(Rs - 6)*FIT_MM, 0);
      break; }
    default: throw new Error('no shape for ' + f.type);
  }
  g.userData.ports = fitPortsM(f);
  return g;
}
