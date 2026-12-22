/* The genoa tacking past the mast and radome. Each horizontal slice of the sail swings about the forestay from
   one side to the other; where it meets the radome or the mast it wraps around them and slides across.
   This gives an animation and, for each radar height, how hard the sail works the radome during a tack. */
const TK = RG.genoa.tack;
G.tackSail = new T.Group(); G.tackSail.visible = false; G.rig.add(G.tackSail);

let tackSlicesMemo = null;                                // sail slices, made the first time the radar panel needs them
const tackSlices = () => tackSlicesMemo || (tackSlicesMemo = (() => {
  const n = TK.slices;
  return Array.from({ length: n + 1 }, (_, j) => {
    const v = j/n, P = GENOA.pt(0, v), Q = GENOA.pt(1, v), c = GENOA.chord(v)*TK.clothFactor;
    return { v, P, Q, c, theta0: Math.atan2(Math.abs(Q[2]) + .15, c) };          // sheeted angle off the centreline
  });
})());

/* Obstacles in plan at height y: circles [x, radius, name, z]. */
function tackObstacles(y, radar) {
  const out = [];
  if (y >= radar.plate && y <= radar.plate + SPEC.rig.radar.height) out.push([radar.x, SPEC.rig.radar.diameter/2, 'radar', radar.z]);
  if (y < RG.mastTop) out.push([RG.mastX, RG.mastSize[0]/2, 'mast', 0]);
  return out;
}

/* Path of one slice of cloth in plan, from the luff at angle theta (+ = starboard), wrapping round obstacles.
   Returns points [x, z, s] along the cloth and any contacts { name, wrap (rad), at (m from the luff) }. */
function clothPath(P, c, theta, y, radar) {
  const pts = [[P[0], 0, 0]], contacts = [], obs = tackObstacles(y, radar);
  // mast and radome are joined by the mount, so the cloth passes them as one body: on its starboard side until the sail has swung past its middle
  const edge = obs.flatMap(([cx, r, , cz]) => { const D = Math.hypot(P[0] - cx, cz), m = Math.atan2(cz, P[0] - cx), w = Math.asin(Math.min(1, r/D)); return [m - w, m + w]; });
  const side = !obs.length || theta >= (Math.min(...edge) + Math.max(...edge))/2 ? 1 : -1;
  let x = P[0], z = 0, s = 0, h = Math.PI - theta;                                // heading angle in the (x, z) plane; π = straight aft
  const step = (len, hh) => { const L = Math.min(len, c - s); x += Math.cos(hh)*L; z += Math.sin(hh)*L; s += L; pts.push([x, z, s]); };
  while (obs.length && s < c) {
    let best = null;                                                               // the one that turns the cloth most from its straight line comes first
    obs.forEach(([cx, r, name, cz], i) => {
      const wx = cx - x, wz = cz - z, D = Math.hypot(wx, wz); if (D <= r + 1e-3) return;
      if (wx*Math.cos(h) + wz*Math.sin(h) <= 0 || side*(wx*Math.sin(h) - wz*Math.cos(h)) <= -r) return;   // behind, or the straight cloth passes clear of it
      let ht = Math.atan2(wz, wx) - side*Math.asin(r/D); while (ht - h > Math.PI) ht -= 2*Math.PI; while (h - ht > Math.PI) ht += 2*Math.PI;
      if (!best || Math.abs(ht - h) > best.wrap) best = { i, r, name, D, ht, wrap: Math.abs(ht - h) };
    });
    if (!best) break;
    obs.splice(best.i, 1); const { r, name, D, ht, wrap } = best;
    step(Math.sqrt(D*D - r*r), ht); if (s >= c) break;
    contacts.push({ name, wrap, at: s });
    const k = Math.max(2, Math.ceil(wrap/.12)); for (let i = 1; i <= k; i++) step(r*wrap/k, ht + (h - ht)*i/k);
  }
  if (s < c) step(c - s, h);
  return { pts, contacts };
}

/* How a radar height fares over one tack. */
function tackReport(radar) {
  const T0 = TK.time, steps = 80; let touch = 0, total = 0, speed = 0, wrap = 0, partMin = 1, partMax = 0, leech = false;
  tackSlices().forEach(sl => {
    const yC = sl.P[1] + (sl.Q[1] - sl.P[1])*.5;
    if (yC < radar.plate - .6 || yC > radar.plate + .9) return;
    for (let i = 0; i <= steps; i++) {
      const f = i/steps, th = sl.theta0*Math.cos(Math.PI*f), w = sl.theta0*Math.PI/T0*Math.sin(Math.PI*f);
      const yAt = s => lerp(sl.P[1], sl.Q[1], s/sl.c);
      // re-test against the radome with the cloth's height where it would reach it
      const dR = sl.P[0] - radar.x, yR = yAt(dR);
      const p2 = clothPath(sl.P, sl.c, th, yR, radar), hit = p2.contacts.find(q => q.name === 'radar');
      total++;
      if (!hit) continue;
      touch++; speed = Math.max(speed, w*hit.at); wrap = Math.max(wrap, hit.wrap);
      partMin = Math.min(partMin, hit.at/sl.c); partMax = Math.max(partMax, hit.at/sl.c);
      if (sl.c - hit.at < TK.leechNear) leech = true;
    }
  });
  return { touches: touch > 0, share: total ? touch/total : 0, speed, wrapDeg: wrap*180/Math.PI, partMin, partMax, leech };
}

/* What stands near the radome: the nearest wire, the sheeted genoa on each side, and how far the mainsail can be let out on the radome's side
   before it lies against it (90 or more: it never does). Distances in metres from the radome's skin; 0 = they touch. */
function radarClearance(c) {
  const R = SPEC.rig.radar, r = R.diameter/2, off = p => Math.hypot(Math.max(0, Math.hypot(p[0] - c.x, p[2] - c.z) - r), Math.max(0, c.plate - p[1], p[1] - c.plate - R.height));
  let wire = { d: Infinity };
  RIG_WIRES.forEach(w => { const n = Math.ceil(Math.hypot(...w.a.map((v, i) => v - w.b[i]))/.01); for (let i = 0; i <= n; i++) { const d = Math.max(0, off(w.a.map((v, j) => lerp(v, w.b[j], i/n))) - w.r); if (d < wire.d) wire = { d, name: w.name }; } });
  const genoa = [1, -1].map(s => { let d = Infinity; for (let j = 0; j <= 240; j++) { const v = j/240; if (Math.abs(GENOA.pt(.5, v)[1] - c.y) > 2.5) continue; for (let i = 0; i <= 120; i++) { const p = GENOA.pt(i/120, v); d = Math.min(d, off([p[0], p[1], s*p[2]])); } } return d; });
  const dx = c.x - (RG.mastX - RG.mastSize[0]/2), D = Math.hypot(dx, c.z), main = (Math.acos(-dx/D) - Math.asin(Math.min(1, r/D)))*180/Math.PI;
  return { wire, genoa: { stbd: genoa[0], port: genoa[1] }, main };
}

/* ---------- Animation ---------- */
const tackAnim = (() => {
  const nu = 30; let geo = null, pos = null, mesh = null, t = 0, radar = null, playing = false;
  const make = () => {                                  // the sail mesh exists only while a tack is playing
    const nv = tackSlices().length; geo = new T.BufferGeometry(); pos = new Float32Array(nv*(nu + 1)*3); const idx = [];
    for (let j = 0; j < nv - 1; j++) for (let i = 0; i < nu; i++) { const a = j*(nu + 1) + i, b = a + nu + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setIndex(idx);
    mesh = new T.Mesh(geo, new T.MeshStandardMaterial({ color: C('#eeeee8'), roughness: .8, side: T.DoubleSide })); mesh.castShadow = true; G.tackSail.add(mesh);
  };
  const frame = () => {
    const ph = (t % (2*TK.time + 2*TK.pause))/TK.time, q0 = clamp(ph, 0, 1), q1 = clamp(ph - 1 - TK.pause/TK.time, 0, 1), back = ph > 1 + TK.pause/TK.time;   // over, pause, and back
    tackSlices().forEach((sl, j) => {
      const th = back ? -sl.theta0*Math.cos(Math.PI*q1) : sl.theta0*Math.cos(Math.PI*q0);
      const dR = sl.P[0] - radar.x, yR = lerp(sl.P[1], sl.Q[1], clamp(dR/sl.c, 0, 1));
      const path = clothPath(sl.P, sl.c, th, yR, radar).pts;
      for (let i = 0; i <= nu; i++) {
        const s = sl.c*i/nu; let k = 1; while (k < path.length - 1 && path[k][2] < s) k++;
        const a = path[k - 1], b = path[k], q = b[2] > a[2] ? (s - a[2])/(b[2] - a[2]) : 0, o = (j*(nu + 1) + i)*3;
        pos[o] = lerp(a[0], b[0], q); pos[o + 1] = lerp(sl.P[1], sl.Q[1], i/nu) - RG.genoa.footRound*Math.sin(Math.PI*i/nu)*Math.pow(1 - sl.v, 8); pos[o + 2] = lerp(a[1], b[1], q);
      }
    });
    geo.attributes.position.needsUpdate = true; geo.computeVertexNormals(); geo.computeBoundingSphere();
  };
  return {
    start(r) { if (!mesh) make(); radar = r; playing = true; t = 0; G.tackSail.visible = true; G.genoa.visible = false; G.furledGenoa.visible = false; frame(); },
    stop() { playing = false; G.tackSail.visible = false; if (mesh) { G.tackSail.remove(mesh); disposeTree(mesh); mesh = geo = pos = null; } const on = document.querySelector('[data-layer="genoa"]').getAttribute('aria-pressed') === 'true'; G.genoa.visible = on; G.furledGenoa.visible = !on; },
    tick(dt) { if (!playing) return false; t += dt; frame(); return true; },
    get playing() { return playing; },
  };
})();
