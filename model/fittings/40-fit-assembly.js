/* ===== Fittings, part 4: an arch built from fittings and tubes =====
   fitAssemble(members, supports, size) takes a frame as pipe centrelines in metres (the arch designs' `members`, each a list
   of points) and its feet, and works out how to build it from the catalogued fittings:
     1. joints: pipe ends that meet, an end landing on another pipe, pipes crossing, and feet on the deck or transom
     2. at each joint, the fitting whose ports line up with the pipes (within tolDeg); where none fits all of them, the
        best fitting for some, and the others pinned on with a jaw slide and an eye end next to it
     3. tubes: a straight pipe stays one tube through a joint it passes (tee runs, jaw slides) as long as that keeps it
        within maxTube. Longer pipes are cut at such joints rather than joined with couplers; a coupler is used only where
        a single pipe between joints is longer than maxTube, and is reported
     4. cut lengths, stock bars and a bill of materials, with every problem found listed in `issues`
   Nothing here needs a page, so it can be checked in Node. fitAssemblyMesh() makes the 3D model of the result. */
const FIT_ASM = {
  maxTube: 2.0,       // [M] longest tube the owner can get, m
  kerf: 0.003,        // saw cut, m
  tolDeg: 3,          // how far a pipe may be off a fitting's port direction and still go in, degrees [E]
  nodeTol: 0.015,     // pipe ends this close to each other or to another pipe meet there, m
  minCut: 0.03,       // shortest tube worth cutting, m
  jawGap: 0.01,       // clear space between a junction fitting and a jaw slide beside it, m
  slideMax: 0.15,     // furthest a tee or Y let into a tube may sit from the joint as designed, m; further is a change of design
  swivel: [90, 180],  // angle between the two tubes an inline swivel joint can take, degrees [E]
  skip: ['jaw', 'eyeEnd', 'swivelSide'],   // used only in pairs (jaw slide + eye end), or for folding frames
  // a pad made to fit between the curved transom and a base: back shaped to the transom, front flat and tilted so a catalogued base angle fits [E]
  pad: { maxDeg: 40, minT: 0.012, flatMinT: 0.004, margin: 0.010 },   // steepest wedge, thinnest edge (a flat pad on the transom: thinnest edge), and how far the pad stands out past the base plate, m
  // what holds a tube in a socket, N along the tube [E]: an M6 cup-point grub screw on 2 mm 316 tube slips well below its rating on solid shaft;
  // a split fitting clamps the tube with its cap screws; an M6 bolt through fitting and tube bears on the 2 mm wall. Twist held = force x tube radius.
  grip: { grub: 1000, split: 2500, bolt: 6000, pin: 6000 },   // pin: the bolt through a jaw slide and eye end, in shear [E]
};

/* ---------- vectors as [x, y, z] ---------- */
const fa = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a, k) => [a[0]*k, a[1]*k, a[2]*k], dot: (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2],
  cross: (a, b) => [a[1]*b[2] - a[2]*b[1], a[2]*b[0] - a[0]*b[2], a[0]*b[1] - a[1]*b[0]],
  len: a => Math.hypot(a[0], a[1], a[2]), dist: (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]),
  norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0]/l, a[1]/l, a[2]/l]; },
  ang: (a, b) => Math.acos(Math.max(-1, Math.min(1, fa.dot(fa.norm(a), fa.norm(b)))))*180/Math.PI,
};
/* A turn that takes local directions p1 (and p2) onto world directions a1 (and a2). Without a second direction the roll is free. */
function fitBasis(a, b) {
  const e1 = fa.norm(a), t = b && fa.len(fa.cross(e1, fa.norm(b))) > 1e-6 ? b : (Math.abs(e1[1]) < .9 ? [0, 1, 0] : [1, 0, 0]);
  const e3 = fa.norm(fa.cross(e1, t)); return [e1, fa.cross(e3, e1), e3];
}
function fitRot(p1, p2, a1, a2) {
  const P = fitBasis(p1, p2), A = fitBasis(a1, a2);
  return { P, A, apply: v => { const c = P.map(e => fa.dot(e, v)); return [0, 1, 2].map(i => A[0][i]*c[0] + A[1][i]*c[1] + A[2][i]*c[2]); } };
}

/* A fitting's ports in metres, plus its mounting plate as a port of kind 'plate' pointing away from the surface it sits on. */
const fitShapes = {};
function fitShape(f) {
  if (fitShapes[f.id]) return fitShapes[f.id];
  const ports = fitPortsM(f);
  if (['base', 'saddle', 'bracket'].includes(f.type)) ports.push({ name: 'plate', kind: 'plate', dir: [0, 1, 0], at: [0, 0, 0], c2e: 0, depth: 0 });
  return fitShapes[f.id] = ports;
}
/* Best way to put a fitting's ports onto the arms at a joint: every port used, plates only on surfaces. */
function fitMatch(arms, ports, tol) {
  const n = arms.length; if (ports.length !== n) return null;
  let best = null, j = -1;
  for (let q = 1; q < n; q++) { const a = fa.ang(arms[0].dir, arms[q].dir); if (a > 10 && a < 170) { j = q; break; } }
  const test = map => {
    const P1 = ports[map[0]].dir, A1 = arms[0].dir;
    if (j >= 0 && Math.abs(fa.ang(P1, ports[map[j]].dir) - fa.ang(A1, arms[j].dir)) > tol) return;
    const R = j >= 0 ? fitRot(P1, ports[map[j]].dir, A1, arms[j].dir) : fitRot(P1, null, A1, null);
    let err = 0; for (let k = 0; k < n && err <= tol; k++) err = Math.max(err, fa.ang(R.apply(ports[map[k]].dir), arms[k].dir));
    if (err <= tol && (!best || err < best.err)) best = { R, map: map.slice(), err };
  };
  const used = [], map = [];
  const perm = k => {
    if (k === n) return test(map);
    for (let i = 0; i < n; i++) if (!used[i] && (ports[i].kind === 'plate') === (arms[k].kind === 'plate')) { used[i] = true; map[k] = i; perm(k + 1); used[i] = false; }
  };
  perm(0); return best;
}
const FIT_FAMILY_RANK = { cast: 0, pressed: 2 };
function fitCandidates(arms, size, tol) {
  const out = [], passing = arms.length === 2 && arms[0].pair === arms[1];   // one pipe running on: never cut it to put a coupler or swivel in
  for (const f of FITTINGS) {
    if (f.size !== size || FIT_ASM.skip.includes(f.type) || passing && (f.type === 'coupler' || f.type === 'swivel')) continue;
    const ports = fitShape(f); if (ports.length !== arms.length) continue;
    if (f.type === 'swivel') {   // an inline swivel bends to any angle in its range, in any plane
      const a = fa.ang(arms[0].dir, arms[1].dir);
      if (arms.some(x => x.kind === 'plate') || a < FIT_ASM.swivel[0] - tol || a > 180 - tol) continue;   // straight: a coupler does it
      out.push({ f, R: fitRot(ports[0].dir, null, arms[0].dir, null), map: [0, 1], err: 0, adjustable: true, score: 30 + f.estimated.length*.5 });
      continue;
    }
    const m = fitMatch(arms, ports, tol); if (!m) continue;
    out.push(Object.assign({ f, score: (FIT_FAMILY_RANK[f.family] ?? 1)*10 + (f.split ? 3 : 0) + (f.hinged ? 5 : 0) + f.estimated.length*.5 + m.err*.3 }, m));
  }
  return out.sort((a, b) => a.score - b.score);
}
/* The nearest thing to a fit, for telling what would have to change. */
function fitNearest(arms, size) {
  let best = null; const plate = arms.some(a => a.kind === 'plate');
  for (const f of FITTINGS) {
    if (f.size !== size || FIT_ASM.skip.includes(f.type) || f.type === 'swivel' || plate && f.type !== 'base') continue;
    const ports = fitShape(f); if (ports.length !== arms.length) continue;
    const m = fitMatch(arms, ports, 180); if (m && (!best || m.err < best.err)) best = { f, err: m.err };
  }
  return best;
}
const fitPick = (size, type, pref) => FITTINGS.filter(f => f.size === size && f.type === type).sort((a, b) => (pref && pref(b) - pref(a)) || a.estimated.length - b.estimated.length)[0];

/* ---------- the frame as pipes and joints ---------- */
function fitAssemble(members, supports, size, opt = {}) {
  const o = Object.assign({}, FIT_ASM, opt), tol = o.nodeTol, issues = [], notes = [];
  const M = members.map((pts, i) => {   // opt.sizes: a tube size per member, mm, where the frame mixes sizes
    const cum = [0]; for (let k = 1; k < pts.length; k++) cum.push(cum[k - 1] + fa.dist(pts[k], pts[k - 1]));
    return { i, pts, cum, len: cum[cum.length - 1], size: (o.sizes && o.sizes[i]) || size };
  }).filter(m => m.len > 1e-4);
  const seg = (m, s) => { let k = 0; while (k < m.pts.length - 2 && m.cum[k + 1] < s) k++; return k; };
  const pointAt = (m, s) => { const k = seg(m, s), t = (s - m.cum[k])/((m.cum[k + 1] - m.cum[k]) || 1); return fa.add(m.pts[k], fa.mul(fa.sub(m.pts[k + 1], m.pts[k]), t)); };
  const dirAt = (m, s, back) => { let k = seg(m, s); if (back && k > 0 && Math.abs(m.cum[k] - s) < 1e-9) k--; return fa.norm(fa.sub(m.pts[k + 1], m.pts[k])); };
  const project = (m, p) => {
    let best = { d: Infinity };
    for (let k = 0; k < m.pts.length - 1; k++) {
      const a = m.pts[k], ab = fa.sub(m.pts[k + 1], a), L = fa.len(ab), t = Math.max(0, Math.min(L, fa.dot(fa.sub(p, a), ab)/L));
      const q = fa.add(a, fa.mul(ab, t/L)), d = fa.dist(p, q); if (d < best.d) best = { d, s: m.cum[k] + t, q };
    }
    return best;
  };
  // where pipes meet: their ends, an end on another pipe, and crossings
  const stops = [];
  M.forEach(m => [0, m.len].forEach(s => stops.push({ m, s, p: pointAt(m, s), end: true })));
  M.forEach(m => [0, m.len].forEach(s => { const p = pointAt(m, s); M.forEach(h => {
    if (h === m) return; const q = project(h, p); if (q.d < tol && q.s > tol && q.s < h.len - tol) stops.push({ m: h, s: q.s, p: q.q });
  }); }));
  for (let a = 0; a < M.length; a++) for (let b = a + 1; b < M.length; b++) for (let i = 0; i < M[a].pts.length - 1; i++) for (let k = 0; k < M[b].pts.length - 1; k++) {
    const p0 = M[a].pts[i], u = fa.sub(M[a].pts[i + 1], p0), q0 = M[b].pts[k], v = fa.sub(M[b].pts[k + 1], q0), w = fa.sub(p0, q0);
    const A = fa.dot(u, u), B = fa.dot(u, v), C = fa.dot(v, v), D = fa.dot(u, w), E = fa.dot(v, w), den = A*C - B*B; if (den < 1e-12) continue;
    const s = (B*E - C*D)/den, t = (A*E - B*D)/den; if (s <= 0 || s >= 1 || t <= 0 || t >= 1) continue;
    const P = fa.add(p0, fa.mul(u, s)), Q = fa.add(q0, fa.mul(v, t)); if (fa.dist(P, Q) > tol) continue;
    const sa = M[a].cum[i] + s*Math.sqrt(A), sb = M[b].cum[k] + t*Math.sqrt(C);
    if (sa > tol && sa < M[a].len - tol && sb > tol && sb < M[b].len - tol) stops.push({ m: M[a], s: sa, p: P }, { m: M[b], s: sb, p: Q });
  }
  // joints: stops close together; a joint on a pipe's side sits on that pipe's axis
  const nodes = [];
  stops.forEach(st => {
    let n = nodes.find(q => fa.dist(q.p, st.p) < tol*1.5);
    if (!n) nodes.push(n = { id: nodes.length, p: st.p, stops: [], arms: [] });
    if (!st.end) n.p = st.p;
    if (!n.stops.some(q => q.m === st.m && Math.abs(q.s - st.s) < tol)) n.stops.push(st);
  });
  // pieces of pipe between joints
  const pieces = [];
  M.forEach(m => {
    const on = nodes.flatMap(n => n.stops.filter(q => q.m === m).map(q => ({ n, s: q.s }))).sort((a, b) => a.s - b.s);
    m.pieces = [];
    for (let k = 0; k < on.length - 1; k++) {
      const a = on[k], b = on[k + 1]; if (b.s - a.s < 1e-4 || a.n === b.n) continue;
      const inner = m.pts.filter((_, q) => m.cum[q] > a.s + 1e-6 && m.cum[q] < b.s - 1e-6), pts = [pointAt(m, a.s), ...inner, pointAt(m, b.s)];
      const pc = { id: pieces.length, m, s0: a.s, s1: b.s, len: b.s - a.s, pts, bent: inner.length > 0 && pts.some((p, q) => q > 0 && q < pts.length - 1 && fa.ang(fa.sub(p, pts[q - 1]), fa.sub(pts[q + 1], p)) > 1) };
      pc.ends = [{ piece: pc, k: 0, node: a.n, dir: dirAt(m, a.s, false), kind: 'tube', size: m.size }, { piece: pc, k: 1, node: b.n, dir: fa.mul(dirAt(m, b.s, true), -1), kind: 'tube', size: m.size }];
      pc.ends.forEach(e => e.node.arms.push(e));
      pieces.push(pc); m.pieces.push(pc);
    }
  });
  // a pipe running through a joint gives a pair of arms that could stay one tube
  M.forEach(m => m.pieces.forEach((pc, k) => { const nx = m.pieces[k + 1]; if (nx && pc.ends[1].node === nx.ends[0].node) { pc.ends[1].pair = nx.ends[0]; nx.ends[0].pair = pc.ends[1]; } }));
  // feet: a mounting plate on the deck or transom, facing out of the surface
  (supports || []).forEach(sp => {
    let n = null, d = tol*2; nodes.forEach(q => { const e = fa.dist(q.p, sp.p); if (e < d) { d = e; n = q; } });
    if (!n) { issues.push({ kind: 'foot', p: sp.p, text: `A ${sp.kind} foot is not at the end of a pipe` }); return; }
    n.plate = { kind: 'plate', dir: fa.norm(sp.normal || [0, 1, 0]), surface: sp.kind, rail: sp.rail, railSize: sp.railSize };
  });

  /* ---------- a fitting at every joint ---------- */
  const place = [], jawOf = z => fitPick(z, 'jaw', f => !f.hinged), eyeOf = z => fitPick(z, 'eyeEnd');
  const where = p => `${p[2] > .02 ? 'starboard' : p[2] < -.02 ? 'port' : 'centre'}, ${p[0].toFixed(2)} m forward of the transom, ${p[1].toFixed(2)} m above the waterline`;
  const label = n => n.arms.length + (n.plate ? ` pipe${n.arms.length > 1 ? 's' : ''} and a ${n.plate.surface} plate` : ' pipes');
  const usePort = (pl, arm, port) => {   // where the tube end sits, and whether a pipe may run straight on through here
    arm.fit = pl; arm.port = port;
    arm.endAt = fa.add(fa.add(pl.origin, pl.R.apply(port.at)), fa.mul(arm.dir, port.c2e - port.depth));
    arm.pass = port.kind === 'through'; arm.joinAt = fa.add(pl.origin, pl.R.apply(port.at));
  };
  const fitWhole = (n, arms, c) => {
    const tubeK = arms.findIndex(a => a.kind === 'tube'), p0 = fitShape(c.f)[c.map[tubeK]];
    const pl = { kind: 'fitting', f: c.f, R: c.R, node: n, err: c.err, adjustable: !!c.adjustable };
    pl.origin = fa.sub(n.p, pl.R.apply(p0.at)); place.push(pl);
    arms.forEach((a, k) => { if (a.kind === 'tube') usePort(pl, a, fitShape(c.f)[c.map[k]]); });
    return pl;
  };
  const farOf = r => { const e = r.piece.ends[1 - r.k]; return e.joinAt || e.node.p; };
  // tees and Ys that can be let into a tube: their run passes the tube on, their branch takes the pipe
  const inlineFits = FITTINGS.filter(f => (f.type === 'tee' || f.type === 'tee60') && !f.hinged).map(f => {
    const ps = fitShape(f), run = ps.find(q => q.name === 'run'), br = ps.find(q => q.kind === 'socket');
    return run && br && run.kind === 'through' ? { f, size: f.size, run, br, alpha: Math.round(fa.ang(run.dir, br.dir)), score: (FIT_FAMILY_RANK[f.family] ?? 1)*10 + (f.long ? 2 : 0) + f.estimated.length*.5 } : null;
  }).filter(Boolean);
  function fitInline(n, r, far, hosts, pl, onHost) {
    let best = null;
    hosts.forEach(h => {
      const u = h.dir, ang = s => fa.ang(u, fa.sub(far, fa.add(n.p, fa.mul(u, s))));
      inlineFits.forEach(c => {
        if (c.size !== h.size || c.size !== r.size) return;
        const s0 = Math.max((pl && h.port ? h.port.c2e : 0) + c.run.c2e + o.jawGap, onHost.has(h) ? onHost.get(h) + c.run.c2e + o.jawGap : 0), s1 = Math.min(h.piece.len - c.run.c2e - .05, o.slideMax);
        if (s1 <= s0) return;
        [c.alpha, 180 - c.alpha].forEach(t => {
          // the first place along the tube where this pipe meets it at exactly t; failing that, the closest within tolerance
          let lo = s0, flo = ang(lo) - t, hit = null, close = { s: s0, e: Math.abs(flo) };
          for (let q = s0 + .002; q <= s1 + 1e-9 && hit === null; q += .002) { const fq = ang(q) - t; if (Math.abs(fq) < close.e) close = { s: q, e: Math.abs(fq) }; if (flo === 0 || flo*fq < 0) hit = [lo, q, flo]; else { lo = q; flo = fq; } }
          let at;
          if (hit) { let [a, b, fa0] = hit; for (let k = 0; k < 40; k++) { const m = (a + b)/2, fm = ang(m) - t; if (fa0*fm <= 0) b = m; else { a = m; fa0 = fm; } } at = (a + b)/2; }
          else if (close.e <= o.tolDeg) at = close.s; else return;
          const score = c.score + at*2 + (hit ? 0 : close.e);   // nearer the joint, and exact, is better
          if (!best || score < best.score) best = { c, h, s: at, ru: t === c.alpha ? u : fa.mul(u, -1), score };
        });
      });
    });
    return best;
  }
  // joints with a foot first: a pipe pinned or let in at its top then always aims at its base's socket, whatever else the frame holds
  nodes.slice().sort((a, b) => !!b.plate - !!a.plate).forEach(n => {
    const tubes = n.arms, all = n.plate ? [...tubes, n.plate] : tubes;
    if (!n.plate && tubes.length === 1) { const a = tubes[0]; a.endAt = a.joinAt = n.p; a.free = true; return; }   // an open tube end
    if (!n.plate && tubes.length === 2 && tubes[0].pair === tubes[1]) { tubes.forEach(a => { a.endAt = a.joinAt = n.p; a.pass = true; }); return; }  // a pipe passing a point that needs nothing
    // on a rail of the boat (the pushpit): a jaw slide clamped round the rail and an eye end on the pipe, pinned together, so the pipe meets it at any angle
    if (n.plate && n.plate.rail && tubes.length === 1) {
      const r = tubes[0], t = fa.norm(n.plate.rail), jaw = jawOf(n.plate.railSize), eye = eyeOf(r.size);
      if (!jaw || !eye) { issues.push({ kind: 'nofit', node: n, p: n.p, text: `No jaw slide for the ${n.plate.railSize} mm ${n.plate.surface} rail at ${where(n.p)}` }); r.endAt = r.joinAt = n.p; return; }
      const far = farOf(r), off = fa.sub(far, n.p), u = fa.norm(fa.sub(off, fa.mul(t, fa.dot(off, t))));
      const tab = fitShape(jaw).find(q => q.kind === 'tab').c2e - .006, P = fa.add(n.p, fa.mul(u, tab)), d = fa.norm(fa.sub(far, P));
      const eyeL = fitV(eye, 'length')*FIT_MM, pin = eyeL - .007, sock = fitV(eye, 'sock')*FIT_MM, w = fa.cross(u, t);
      place.push({ kind: 'jaw', f: jaw, R: fitRot([1, 0, 0], [0, -1, 0], t, u), origin: n.p, node: n },
        { kind: 'eye', f: eye, R: fitRot([-1, 0, 0], [0, 0, 1], d, w), origin: fa.add(P, fa.mul(d, pin)), node: n, arm: r });
      r.dir = d; r.joinAt = P; r.endAt = fa.add(P, fa.mul(d, pin - sock)); r.railPin = { H: n.p.slice(), P, axis: fa.norm(w), jaw, eye, size: n.plate.railSize };
      notes.push({ kind: 'rail', node: n, p: n.p, text: `A pipe meets the ${n.plate.surface} on a ${n.plate.railSize} mm jaw slide and eye end, free to take any angle (${where(n.p)})` });
      return;
    }
    // where sizes meet, the fitting is in the size most tubes here have (the larger if even); the others are pinned on
    const cnt = {}; tubes.forEach(a => { cnt[a.size] = (cnt[a.size] || 0) + 1; });
    const size = +Object.keys(cnt).sort((x, y) => cnt[y] - cnt[x] || y - x)[0], odd = tubes.filter(a => a.size !== size);
    const whole = !odd.length && fitCandidates(all, size, o.tolDeg)[0];
    if (whole) { fitWhole(n, all, whole); return; }
    // otherwise the best fitting for some of the pipes, and the rest pinned on beside it
    const opts = [];
    for (let mask = 1; mask < (1 << tubes.length); mask++) {
      const sub = tubes.filter((_, k) => mask & (1 << k)), rest = tubes.filter((_, k) => !(mask & (1 << k)));
      if (sub.length === tubes.length || sub.some(a => a.pair && !sub.includes(a.pair)) || sub.some(a => odd.includes(a))) continue;   // a pipe running through stays whole
      const S = n.plate ? [...sub, n.plate] : sub;
      if (S.length >= 2) { const c = fitCandidates(S, size, o.tolDeg)[0]; if (c) opts.push({ sub, rest, c, score: -S.length*100 + c.score }); }
      if (!n.plate && sub.length === 2 && sub[0].pair === sub[1]) opts.push({ sub, rest, bare: true, score: -200 + 60 });   // the pipe runs on through; others clamp to it
    }
    opts.sort((a, b) => a.score - b.score);
    const best = opts[0];
    if (!best) {
      const near = fitNearest(all.filter(a => !odd.includes(a)), size);
      issues.push({ kind: 'nofit', node: n, p: n.p, text: `${label(n)} meet at angles no ${size} mm fitting has (${where(n.p)})` + (near ? `; nearest is ${near.f.id}, ${near.err.toFixed(0)}° off` : '') });
      tubes.forEach(a => { a.endAt = a.joinAt = n.p; }); return;
    }
    let pl = null;
    if (best.bare) best.sub.forEach(a => { a.endAt = a.joinAt = n.p; a.pass = true; });
    else pl = fitWhole(n, n.plate ? [...best.sub, n.plate] : best.sub, best.c);
    const onHost = new Map();
    best.rest.forEach(r => {
      if (r.pair && best.rest.includes(r.pair)) {   // two pipes cross at an angle no fitting has
        if (!r.crossed) { r.crossed = r.pair.crossed = true; const xa = Math.min(...best.sub.map(h => fa.ang(h.dir, r.dir))); issues.push({ kind: 'cross', node: n, p: n.p, text: `Two pipes cross at ${Math.min(xa, 180 - xa).toFixed(0)}°, which no fitting joins (${where(n.p)}); they would have to pass one above the other` }); }
        r.endAt = r.joinAt = n.p; r.pass = true; return;
      }
      const far = farOf(r), hosts = best.sub.filter(h => h.kind === 'tube');
      // first choice: a tee or Y let into a tube of this joint, slid along it to where this pipe meets it square or at 60°
      const inl = odd.includes(r) ? null : fitInline(n, r, far, hosts, pl, onHost);
      if (inl) {
        const { c, h, s: at, ru } = inl, H = fa.add(n.p, fa.mul(h.dir, at)), d = fa.norm(fa.sub(far, H));
        const P = { kind: 'inline', f: c.f, R: fitRot(c.run.dir, c.br.dir, ru, d), origin: H, node: n, host: h, arm: r, ru, alpha: c.alpha };
        place.push(P); onHost.set(h, at + c.run.c2e);
        r.fit = P; r.port = c.br; r.dir = d; r.joinAt = H; r.endAt = fa.add(H, fa.mul(d, c.br.c2e - c.br.depth)); r.inline = { host: h, at, moved: fa.ang(fa.sub(far, n.p), d) };
        return;
      }
      // last resort, or where a pipe of another size meets: a jaw slide on a tube of this joint and an eye end on this pipe, pinned together.
      // It can swing about the pin, so a pipe of the same size pinned on is flagged; one of another size is how sizes join, and is noted
      const jaw = jawOf(size), eye = eyeOf(r.size);
      if (!jaw || !eye) { issues.push({ kind: 'nofit', node: n, p: n.p, text: `No tee, Y or jaw slide in ${size} mm takes a pipe at ${where(n.p)}` }); r.endAt = r.joinAt = n.p; return; }
      const jw = fitShape(jaw), W = fitV(jaw, 'width')*FIT_MM;
      const offset = h => Math.max(pl && h.port ? h.port.c2e + W/2 + o.jawGap : 0, onHost.has(h) ? onHost.get(h) + W/2 + o.jawGap : 0);
      const cand = hosts.filter(h => { const a = fa.ang(h.dir, r.dir); return h.size === size && a > 20 && a < 160; })
        .map(h => ({ h, room: h.piece.len - offset(h) - W, sq: Math.abs(fa.ang(h.dir, r.dir) - 90) })).sort((x, y) => (y.room > 0) - (x.room > 0) || x.sq - y.sq);
      if (!cand.length) { issues.push({ kind: 'nofit', node: n, p: n.p, text: `A pipe runs almost along another at ${where(n.p)}, with nothing to join it to` }); r.endAt = r.joinAt = n.p; return; }
      const h = cand[0].h, sj = offset(h), H = fa.add(n.p, fa.mul(h.dir, sj)); onHost.set(h, sj + W/2);
      if (cand[0].room <= 0) issues.push({ kind: 'short', node: n, p: n.p, text: `No room for a jaw slide beside the joint at ${where(n.p)}` });
      const off = fa.sub(far, H), u = fa.norm(fa.sub(off, fa.mul(h.dir, fa.dot(off, h.dir))));
      const tab = jw.find(q => q.kind === 'tab').c2e - .006, P = fa.add(H, fa.mul(u, tab)), d = fa.norm(fa.sub(far, P));
      const eyeL = fitV(eye, 'length')*FIT_MM, pin = eyeL - .007, sock = fitV(eye, 'sock')*FIT_MM, w = fa.cross(u, h.dir);
      const J = { kind: 'jaw', f: jaw, R: fitRot([1, 0, 0], [0, -1, 0], h.dir, u), origin: H, node: n, host: h };
      const Y = { kind: 'eye', f: eye, R: fitRot([-1, 0, 0], [0, 0, 1], d, w), origin: fa.add(P, fa.mul(d, pin)), node: n, arm: r };
      place.push(J, Y);
      r.fit = Y; r.dir = d; r.joinAt = P; r.endAt = fa.add(P, fa.mul(d, pin - sock)); r.pinned = { host: h, at: sj, H, P, axis: fa.norm(w), jaw, eye, moved: fa.ang(fa.sub(far, n.p), d) };
      if (r.size !== size) notes.push({ kind: 'mixed', node: n, p: n.p, text: `A ${r.size} mm pipe meets a ${size} mm tube at ${fa.ang(h.dir, r.dir).toFixed(0)}°, pinned on with a ${size} mm jaw slide and a ${r.size} mm eye end (${where(n.p)})` });
      // a pipe whose other end is held (a base, a rail, or a joint with other pipes) is a strut and does its job pinned (a forward stay, a
      // rear diagonal); only a pipe pinned here with an open end beyond can swing
      else if (r.piece.ends[1 - r.k].node.plate || r.piece.ends[1 - r.k].node.arms.length > 1) notes.push({ kind: 'strut', node: n, p: n.p, text: `A strut meets the tube at ${fa.ang(h.dir, r.dir).toFixed(0)}° on a jaw slide and eye end, pinned, as a strut held at its other end can be (${where(n.p)})` });
      else issues.push({ kind: 'jaw', node: n, p: n.p, text: `A pipe at ${fa.ang(h.dir, r.dir).toFixed(0)}° to the tube it meets, where no tee or Y fits, is pinned on with a jaw slide and eye end, which can swing (${where(n.p)})` });
    });
  });

  place.filter(p => p.kind === 'inline').forEach(p => {   // the pipe's far end may have moved since: check the angle again
    const d = fa.norm(fa.sub(farOf(p.arm), p.origin)), err = Math.abs(fa.ang(p.ru, d) - p.alpha);
    if (err > o.tolDeg) issues.push({ kind: 'angle', node: p.node, p: p.origin, text: `A pipe meets the ${p.f.id} let in at ${where(p.origin)} ${err.toFixed(1)}° off its ${p.alpha}°, because its other end cannot meet its tube at a matching angle too` });
  });

  /* ---------- tubes: as long as allowed, cut only at joints they pass ---------- */
  // a straight pipe that runs on through joints stays straight: it runs from the fitting at one end to the fitting at the other, and the
  // joints along it (tees, Y's, jaw slides, with the pipes they carry) move onto that line, never a kink in the pipe
  M.forEach(m => { if (m.pts.length !== 2 || m.pieces.length < 2) return;
    const e0 = m.pieces[0].ends[0], e1 = m.pieces[m.pieces.length - 1].ends[1], a = e0.joinAt || e0.node.p, b = e1.joinAt || e1.node.p;
    if (fa.dist(a, b) < .05) return;
    const u = fa.norm(fa.sub(b, a)), on = p => fa.add(a, fa.mul(u, fa.dot(fa.sub(p, a), u)));
    const inner = new Set(m.pieces.slice(1).map(pc => pc.ends[0].node)), own = new Set(m.pieces.flatMap(pc => pc.ends));
    inner.forEach(n => {
      const d = fa.sub(on(n.p), n.p); if (fa.dist(d, [0, 0, 0]) < 1e-5) return;
      place.forEach(pl => { if (pl.node === n) { pl.origin = fa.add(pl.origin, d); if (pl.H) pl.H = fa.add(pl.H, d); } });
      n.arms.forEach(r => { if (own.has(r)) return; if (r.endAt) r.endAt = fa.add(r.endAt, d); if (r.joinAt) r.joinAt = fa.add(r.joinAt, d);
        if (r.pinned) { r.pinned.P = fa.add(r.pinned.P, d); r.pinned.H = own.has(r.pinned.host) ? on(fa.add(r.pinned.H, d)) : fa.add(r.pinned.H, d); } });
    });
    m.pieces.forEach(pc => pc.ends.forEach(e => { if (e.endAt) e.endAt = on(e.endAt); if (e.joinAt) e.joinAt = on(e.joinAt); e.dir = fa.mul(u, e.k ? -1 : 1); }));
  });
  const pieceCut = pc => pc.bent ? pc.len - fa.dist(pc.ends[0].endAt, pc.ends[0].node.p) - fa.dist(pc.ends[1].endAt, pc.ends[1].node.p) : fa.dist(pc.ends[0].endAt, pc.ends[1].endAt);
  const tubes = [];
  M.forEach(m => {
    let cur = null;
    m.pieces.forEach((pc, k) => {
      const c = pieceCut(pc), prev = m.pieces[k - 1];
      const join = cur && prev && prev.ends[1].pair === pc.ends[0] && prev.ends[1].pass && pc.ends[0].pass && cur.length + c <= o.maxTube;
      if (join) { cur.length += c; cur.pieces.push(pc); }
      else { cur = { pieces: [pc], length: c, bent: false, member: m.i, size: m.size }; tubes.push(cur); }
      cur.bent = cur.bent || pc.bent;
    });
  });
  tubes.forEach(t => {
    if (t.length > o.maxTube) {   // no joint to cut at: couplers, evenly spaced
      t.couplers = Math.ceil(t.length/o.maxTube) - 1;
      const pc = t.pieces.reduce((a, b) => pieceCut(b) > pieceCut(a) ? b : a), mid = fa.mul(fa.add(pc.ends[0].node.p, pc.ends[1].node.p), .5);
      issues.push({ kind: 'coupler', p: mid, text: `A ${t.bent ? 'bent ' : ''}pipe ${t.length.toFixed(2)} m long has no joint to cut it at, so it needs ${t.couplers} coupler${t.couplers > 1 ? 's' : ''} (${where(mid)})` });
      t.cuts = Array(t.couplers + 1).fill(t.length/(t.couplers + 1));
      for (let q = 1; q <= t.couplers; q++) {   // place them along the longest piece
        const a = pc.ends[0].endAt, b = pc.ends[1].endAt, at = fa.add(a, fa.mul(fa.sub(b, a), q/(t.couplers + 1)));
        const coupler = fitPick(t.size, 'coupler');
        if (coupler) place.push({ kind: 'coupler', f: coupler, R: fitRot(fitShape(coupler)[0].dir, null, fa.norm(fa.sub(b, a)), null), origin: at });
      }
    } else t.cuts = [t.length];
    if (t.length < o.minCut) issues.push({ kind: 'short', p: t.pieces[0].ends[0].node.p, text: t.length < 0 ? `The fittings at both ends of a ${t.pieces[0].len.toFixed(2)} m pipe overlap by ${(-t.length*1000).toFixed(0)} mm (${where(t.pieces[0].ends[0].node.p)})` : `A tube only ${(t.length*1000).toFixed(0)} mm long (${where(t.pieces[0].ends[0].node.p)})` });
    if (t.bent) issues.push({ kind: 'bent', p: t.pieces[0].ends[0].node.p, text: `A bent pipe ${t.length.toFixed(2)} m long has to be bent to shape, not built from fittings` });
  });

  /* ---------- cut list, stock bars, bill of materials ---------- */
  const cuts = tubes.flatMap(t => t.cuts.filter(c => c > 0).map(c => ({ length: c, tube: t, size: t.size }))).sort((a, b) => b.size - a.size || b.length - a.length);
  const bars = [];   // stock tubes, each of one size
  cuts.forEach(c => {
    const room = c.length + o.kerf, bar = bars.find(b => b.size === c.size && b.left >= room - 1e-9);
    if (bar) { bar.cuts.push(c); bar.left -= room; } else if (c.length <= o.maxTube + 1e-9) bars.push({ size: c.size, cuts: [c], left: o.maxTube - room });
  });
  const sizes = [...new Set(M.map(m => m.size))].sort((a, b) => b - a);
  const parts = {};
  place.forEach(p => { (parts[p.f.id] = parts[p.f.id] || { f: p.f, qty: 0, adjustable: false }).qty++; parts[p.f.id].adjustable = parts[p.f.id].adjustable || !!p.adjustable; });
  const ends = nodes.filter(n => !n.plate && n.arms.length === 1).length;
  return {
    size, sizes, opt: o, nodes, pieces, tubes, place, issues, notes, cuts, bars, ends, supports,
    bom: Object.values(parts).sort((a, b) => b.qty - a.qty || a.f.id.localeCompare(b.f.id)),
    tubeM: cuts.reduce((s, c) => s + c.length, 0), joints: nodes.filter(n => n.arms.length > 1 || n.plate).length,
  };
}

/* Feet. Every pipe standing on the deck or the transom goes into a base, at one of the angles bases are sold in.
   A support may name its base (base: degrees) and how it stands:
     flat: on the transom, on a thin pad whose back follows the curved transom and whose front is flat. It only tilts by what is
           left between the pipe and the base, a few degrees at most, and is as thin as that allows (support p: the plate centre as designed).
     wedge: on the transom, on a wedge pad that tilts the base to the pipe (support p: the plate centre as designed, over the pad's middle).
     kind 'shelf': on a level shelf fixed to the transom; the base stands straight on it, no pad.
     level: the surface is taken as level where the base stands (the stern toe rail, the deck under a stay), no pad.
   Otherwise the base takes the nearest angle on sale and stands on a pad made to fit, tilted by the difference (up to FIT_ASM.pad.maxDeg).
   On the transom the welded designs stand the rear pipe off on a short pipe; built that way, the pad takes its place and holds the base
   plate where that pipe's end was. The top end of a pipe may move (a tee or Y slides to fit), so pads and joints are solved in turn.
   surf: { at(y, z) -> point on the transom, normal(p) -> facing aft }. opt.sizes: a tube size per member, mm.
   Returns fitAssemble()'s result with `feet`, `pads` and `shelves`. */
function fitFeet(members, supports, size, surf, opt) {
  const near = (a, b) => fa.dist(a, b) < 1e-3, M = members.map(m => m.map(q => q.slice())), S = supports.map(q => Object.assign({}, q, { p: q.p.slice() })), feet = [];
  const P = Object.assign({}, FIT_ASM.pad, opt && opt.pad), tol = (opt && opt.tolDeg) || FIT_ASM.tolDeg, Z = members.map((_, i) => (opt && opt.sizes && opt.sizes[i]) || size);
  const baseInfo = z => { const bases = FITTINGS.filter(f => f.type === 'base' && f.size === z);
    return { all: [...new Set(bases.map(f => fitV(f, 'angle')))], half: Math.max(...bases.map(f => (f.plate.shape === 'round' ? f.plate.d : f.plate.l)[0]))*FIT_MM/2 + P.margin }; };
  S.forEach(q => {
    if (q.rail) return;   // clamped round a rail of the boat with a jaw slide: no base and no pad (fitAssemble)
    // the pipe standing here: on the transom, past a short stand-off pipe if there is one
    let f = q.p, so = false;
    const k = q.kind === 'transom' && !q.flat ? M.findIndex(m => m && m.length === 2 && fa.dist(m[0], m[1]) < .15 && m.some(v => near(v, q.p))) : -1;
    if (k >= 0) { f = M[k].find(v => !near(v, q.p)); M[k] = null; so = true; }
    const j = M.findIndex(m => m && (near(m[0], f) || near(m[m.length - 1], f))); if (j < 0) return;
    if (!near(M[j][0], f)) M[j].reverse();
    feet.push({ q, strut: M[j], f: f.slice(), so: so || !!q.flat || !!q.wedge, n0: q.normal, size: Z[j], ...baseInfo(Z[j]) });
  });
  const keep = M.map(Boolean), list = M.filter(Boolean), sizes = Z.filter((_, i) => keep[i]);
  let asm = null;
  for (let it = 0; it < 8; it++) {
    let moved = 0;
    feet.forEach(ft => {
      const tr = ft.q.kind === 'transom', shelf = ft.q.kind === 'shelf' || !!ft.q.level, u = fa.norm(fa.sub(ft.strut[1], ft.f));   // the pipe as designed: its top joint checks its own angle
      let v = ft.f, n = fa.norm(ft.n0 || [0, 1, 0]), t = 0;
      if (ft.so) for (let k = 0; k < 4; k++) {   // the point of the transom the pad stands on, square under the plate
        n = fa.norm(surf.normal(v)); t = fa.dot(fa.sub(ft.f, v), n); const c = fa.sub(ft.f, fa.mul(n, t)); v = surf.at(c[1], c[2]);
      } else if (tr) n = fa.norm(surf.normal(v));
      if (shelf) n = [0, 1, 0];
      const pa = 90 - fa.ang(u, n), angles = ft.q.base ? [ft.q.base].filter(A => ft.all.includes(A)) : tr ? ft.all.filter(A => A < 90) : ft.all;
      const A = angles.slice().sort((x, y) => Math.abs(x - pa) - Math.abs(y - pa))[0], wd = A === undefined ? Infinity : A - pa, w = wd*Math.PI/180;
      Object.assign(ft, { angle: A ?? null, plate: pa, pad: null, shelf: null });
      let p = ft.f, normal = n;
      if (!(Math.abs(wd) <= (shelf ? tol : P.maxDeg))) ft.angle = null;
      else if (ft.q.kind === 'shelf') ft.shelf = { at: ft.f, half: ft.half, back: surf.at(ft.f[1], ft.f[2]), t: ft.q.thick || .02, angle: A, size: ft.size };
      else if (ft.so || Math.abs(wd) > tol) {
        const e1 = fa.norm(fa.sub(u, fa.mul(n, fa.dot(u, n)))), slope = ft.half*Math.tan(Math.abs(w)), minT = ft.q.flat ? P.flatMinT : P.minT;
        const tc = ft.so && t - slope >= minT ? t : minT + slope;
        normal = fa.norm(fa.add(fa.mul(n, Math.cos(w)), fa.mul(e1, Math.sin(w)))); p = fa.add(v, fa.mul(n, tc));
        ft.pad = { at: v, n, e1, w: wd, tc, half: ft.half, minT: tc - slope, maxT: tc + slope, kind: ft.q.kind, angle: A, flat: !!ft.q.flat, size: ft.size };
      }
      moved = Math.max(moved, fa.dist(p, ft.strut[0])); ft.strut[0] = p; ft.q.p = p; ft.q.normal = normal;
    });
    asm = fitAssemble(list, S, size, Object.assign({}, opt, { sizes }));
    feet.forEach(ft => {   // the far end of the pipe as joined, wherever its pieces were split
      const ends = asm.pieces.filter(pc => pc.m.pts === ft.strut).flatMap(pc => pc.ends).map(e => e.joinAt || e.node.p);
      ft.top = ends.length ? ends.reduce((a, b) => fa.dist(b, ft.f) > fa.dist(a, ft.f) ? b : a) : null;
    });
    if (it > 0 && moved < 5e-4) break;
  }
  asm.feet = feet.map(ft => ({ p: ft.q.p, kind: ft.q.kind, angle: ft.angle, plate: ft.plate, pad: ft.pad, shelf: ft.shelf, size: ft.size }));
  asm.pads = feet.filter(ft => ft.pad).map(ft => ft.pad);
  asm.shelves = feet.filter(ft => ft.shelf).map(ft => ft.shelf);
  feet.forEach(ft => {
    if (ft.angle !== null) return;
    asm.issues = asm.issues.filter(q => !(q.kind === 'nofit' && q.node && fa.dist(q.node.p, ft.q.p) < .02));
    const side = ft.q.p[2] > .02 ? 'starboard' : ft.q.p[2] < -.02 ? 'port' : 'centre';
    asm.issues.push({ kind: 'foot', p: ft.q.p, text: ft.q.base && !ft.all.includes(ft.q.base) ? `No ${ft.size} mm base is sold at ${ft.q.base}° (${ft.all.join('°, ')}° are) (${side})`
      : `A pipe meets the ${ft.q.kind} at ${ft.plate.toFixed(0)}°, more than ${ft.q.kind === 'shelf' || ft.q.level ? 'a base takes' : `a ${P.maxDeg}° pad can make up`} to a ${ft.size} mm base (${(ft.q.base ? [ft.q.base] : ft.all).join('°, ')}°) (${side})` });
  });
  return asm;
}

/* The fitted frame for the strength check (46-arch-strength.js): tubes from joint to joint, the feet as placed, and every socket with what holds it.
   A tube end in a socket is held by the fitting's grub screws (fix: '2 x M6 grub' gives 2; one if the listing does not say) or, on a split fitting, its clamp;
   a fitting on a tube that runs through it is held by the screws of both its run sockets. */
function fitGrubs(f) { const m = /(?:^|[^M\d])(\d)\s*(?:x\s*)?(?:M\d+\s*)?grub/i.exec(f.fix || ''); return m ? +m[1] : 1; }
function fitFrame(asm, b) {
  const G = FIT_ASM.grip, hold = (f, n) => (f.split ? G.split : G.grub*fitGrubs(f))*n;
  const members = asm.pieces.map(pc => pc.bent ? pc.pts : pc.ends.map(e => (e.joinAt || e.node.p).slice())), memberD = asm.pieces.map(pc => pc.m.size*FIT_MM);
  const sockets = [], done = new Set(), add = (p, dir, kind, f, n, z, more) => { const h = hold(f, n), r = z*FIT_MM/2; sockets.push(Object.assign({ id: sockets.length, p, dir, kind, f: f.id, hold: h, holdT: h*r, bolt: G.bolt*n, boltT: G.bolt*n*r }, more)); };
  asm.nodes.forEach(n => n.arms.forEach(a => {
    if (a.pinned) {   // jaw slide clamped on the tube (its set screw), its body out to the pin, and the eye end turning on the pin
      const q = a.pinned; members.push([q.H.slice(), q.P.slice()]); memberD.push(q.host.size*FIT_MM);
      add(q.H, q.host.dir, 'pass', q.jaw, 1, q.host.size);
      add(q.P, a.dir, 'end', q.eye, 1, a.size, { pin: true, axis: q.axis, hold: G.pin, holdT: Infinity });
      return;
    }
    if (a.railPin) {   // on the pushpit: the jaw slide is fixed to the rail (the support), its body out to the pin, the eye end turning on the pin
      const q = a.railPin; members.push([q.H.slice(), q.P.slice()]); memberD.push(q.size*FIT_MM);
      add(q.P, a.dir, 'end', q.eye, 1, a.size, { pin: true, axis: q.axis, hold: G.pin, holdT: Infinity });
      return;
    }
    if (a.free || !a.fit || a.fit.kind !== 'fitting' && !a.inline) return;
    if (a.inline) { add(a.joinAt, a.dir, 'end', a.fit.f, 1, a.size); add(a.joinAt, a.inline.host.dir, 'pass', a.fit.f, 2, a.inline.host.size); return; }
    if (a.pass) { if (a.pair && !done.has(a.pair)) { done.add(a); add(a.joinAt, a.dir, 'pass', a.fit.f, 2, a.size); } return; }
    add(a.joinAt, a.dir, 'end', a.fit.f, 1, a.size);
  }));
  return Object.assign({}, b, { members, memberD, supports: asm.supports.map(s => ({ p: s.p.slice(), kind: s.kind })), sockets, strength: undefined, fitted: true });
}

/* Strength of the fitted frame. First with every joint rigid, which shows where grub screws alone would slip, along the tube or in twist;
   those sockets get a bolt through fitting and tube. Then again with every other socket free to turn about its tube, as grub screws let it:
   the stresses, sway and bolt loads of the frame as it would be built. unstable: even so, it folds. */
function fitStrength(asm, b) {
  const fb = fitFrame(asm, b), rigid = archStrength(fb);
  if (rigid.unstable) return { rigid };
  const bolt = new Set(rigid.sockets.filter(q => !q.pin && (q.N > q.hold || q.T > q.holdT)).map(q => q.id));   // a pin always turns
  let built, frame;
  for (let it = 0; it < 4; it++) {   // a socket left to grub screws that still has to carry more than they hold is part of a mechanism: bolt it too
    frame = Object.assign({}, fb, { strength: undefined, sockets: fb.sockets.map(q => Object.assign({}, q, { release: q.pin || !bolt.has(q.id) })) });
    built = archStrength(frame);
    if (built.unstable) return { rigid, built, bolted: bolt.size };
    const more = built.sockets.filter(q => q.release && !q.pin && (q.N > q.hold || q.T > q.holdT)); if (!more.length) break;
    more.forEach(q => bolt.add(q.id));
  }
  const socks = built.sockets.map(q => Object.assign(q, q.pin ? { use: q.N/q.hold, holder: 'pin' } : q.release ? { use: Math.max(q.N/q.hold, q.T/q.holdT), holder: 'grub' } : { use: Math.max(q.N/q.bolt, q.T/q.boltT), holder: 'bolt' }));
  const worst = k => socks.filter(q => q.holder === k).sort((x, y) => y.use - x.use)[0];
  return { rigid, built, frame, bolted: bolt.size, sockets: socks, worstGrub: worst('grub'), worstBolt: worst('bolt'), worstPin: worst('pin') };
}

/* ---------- 3D ---------- */
const fitMatrix = R => new T.Matrix4().makeBasis(...R.A.map(v => new T.Vector3(...v))).multiply(new T.Matrix4().makeBasis(...R.P.map(v => new T.Vector3(...v))).transpose());
function fitAssemblyMesh(asm, tubeMat) {
  const g = new T.Group(), m = tubeMat || fitMat().steel;
  asm.place.forEach(p => {
    const f = buildFitting(p.f); f.quaternion.setFromRotationMatrix(fitMatrix(p.R)); f.position.set(...p.origin);
    f.userData.place = p; g.add(f);
  });
  asm.pieces.forEach(pc => {
    const [a, b] = pc.ends.map(e => e.endAt), D = pc.m.size*FIT_MM;
    if (pc.bent) tube(g, pc.pts, D/2, m, false, 14);
    else if (fa.dist(a, b) > 1e-4 && fa.dot(fa.sub(b, a), pc.ends[0].dir) > 0) rod(g, a, b, D/2, m, 18).userData.tube = true;
  });
  // pads: back on the deck or transom, front tilted by the wedge angle
  const padMat = new T.MeshStandardMaterial({ color: 0xe9e9e4, roughness: .55, metalness: 0 });
  (asm.pads || []).forEach(pd => {
    const e2 = fa.norm(fa.cross(pd.n, pd.e1)), tw = Math.tan(Math.abs(pd.w)*Math.PI/180), sg = Math.sign(pd.w) || 1, a = pd.half, b = pd.half*.8, V = [];
    [-1, 1].forEach(i => [-1, 1].forEach(j => {
      const back = fa.add(pd.at, fa.add(fa.mul(pd.e1, i*a), fa.add(fa.mul(e2, j*b), fa.mul(pd.n, -.004))));
      V.push(back, fa.add(back, fa.mul(pd.n, .004 + pd.tc - sg*i*a*tw)));
    }));
    const idx = [0, 2, 6, 0, 6, 4, 1, 5, 7, 1, 7, 3, 0, 1, 3, 0, 3, 2, 4, 6, 7, 4, 7, 5, 0, 4, 5, 0, 5, 1, 2, 3, 7, 2, 7, 6];
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(idx.flatMap(k => V[k]), 3)); geo.computeVertexNormals();
    const mesh = new T.Mesh(geo, padMat); mesh.castShadow = true; mesh.material.side = T.DoubleSide; g.add(mesh);
  });
  // shelves: level, from the transom aft to past the base plate, top at the plate
  (asm.shelves || []).forEach(sh => {
    const x1 = sh.at[0] - sh.half, x0 = sh.back[0] + .01, w = sh.half*2;
    const mesh = new T.Mesh(new T.BoxGeometry(x0 - x1, sh.t, w), padMat); mesh.position.set((x0 + x1)/2, sh.at[1] - sh.t/2, sh.at[2]); mesh.castShadow = true; g.add(mesh);
  });
  const warn = new T.MeshBasicMaterial({ color: 0xd03020, transparent: true, opacity: .35, depthWrite: false });
  asm.issues.forEach(q => { if (!q.p) return; const s = new T.Mesh(new T.SphereGeometry(.045, 16, 10), warn); s.position.set(...q.p); s.renderOrder = 5; g.add(s); });
  return g;
}

if (typeof module !== 'undefined') module.exports = { FIT_ASM, fitAssemble, fitFeet, fitCandidates, fitMatch, fitRot, fitFrame, fitStrength };
