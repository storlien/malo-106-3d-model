/* Supporting pipes for the vertical and angled arches, and a structural check of the frame as built.
   The frame is analysed as welded 3D beams (finite elements); every load case gives the stress in every pipe,
   and the feet give the loads the deck and transom fittings must carry. Load cases and limits live in SPEC.solarArches.strength. */
const ST = AC.strength;

/* ---------- Supporting pipes ----------
   Every brace meets the pipes at its ends square or at 60°, so it can be built from tees and Ys (fittings/) as well as welded:
   a brace across a square corner cannot, so the knee braces sit in the 60° corner between the rear pipe and the side rail. */
function archBraces({ list, pipe, footPlate, toPushpit, legs, yRail, railFwd, railAft, frameHalf, crossAt, rails, stayOut, foreX }) {
  const on = id => list.includes(id), at = (leg, t) => leg.base.map((v, i) => lerp(v, leg.top[i], t));
  const sub = (a, b) => a.map((v, i) => v - b[i]), add = (a, b) => a.map((v, i) => v + b[i]), mul = (a, k) => a.map(v => v*k);
  const unit = a => { const l = Math.hypot(...a); return a.map(v => v/l); }, ang = (a, b) => Math.acos(clamp(unit(a).reduce((s, v, i) => s + v*unit(b)[i], 0), -1, 1))*180/Math.PI;
  const railAt = z => rails.find(r => Math.abs(r.z - z) < .01);
  const B = ST.braces, taken = [];                       // where braces already meet the legs: another brace keeps 15 cm clear for its fitting
  const near = (p, r = .15) => taken.some(q => Math.hypot(...sub(p, q)) < r);
  if (on('knee')) legs.forEach(l => {                    // equilateral knee in the 60° corner between a leg and the rail it meets
    const down = unit(sub(l.base, l.top)), r = railAt(l.top[2]); if (!r) return;
    [[1, 0, 0], [-1, 0, 0]].forEach(dir => {
      if (Math.abs(ang(down, dir) - 60) > 1.5) return;
      const a = add(l.top, mul(dir, B.knee.down)); if (a[0] > Math.max(r.from, r.to) - .1 || a[0] < Math.min(r.from, r.to) + .1) return;
      pipe([add(l.top, mul(down, B.knee.down)), a]); taken.push(add(l.top, mul(down, B.knee.down)), a);
    });
  });
  const pairs = [1, -1].map(s => [legs.find(l => l.kind === 'fore' && l.s === s), legs.find(l => l.kind === 'rear' && l.s === s)]);
  const onLeg = (l, y) => at(l, (y - l.base[1])/(l.top[1] - l.base[1]));
  // On each fore pipe the pushpit support comes first (the pushpit fixes where it meets the pipe at its Y's angle), then the stay as high as
  // it can go clear of it, then the rungs clear of both: every joint on a pipe keeps 15 cm from the next, room for its fitting
  const onPipe = (l, p) => { const u = unit(sub(l.top, l.base)), w = sub(p, l.base), t = w.reduce((q, v, i) => q + v*u[i], 0); return Math.hypot(...w.map((v, i) => v - u[i]*t)) < .03; };
  const busy = (l, y, gap = .15) => taken.filter(t => onPipe(l, t) && Math.abs(t[1] - y) < gap), stayAt = {};
  const pushpit = () => { if (on('pushpit') && foreX != null) [1, -1].forEach(k => {
    // from the pushpit's top rail, 'inset' along it from the corner at the split round the backstay, rising to the fore pipe at 'toPipe' (a Y
    // fitting), so it holds the pipe against sideways loads. At the pushpit a jaw slide takes it at any angle
    const f = legs.find(l => l.kind === 'fore' && l.s === k); if (!f) return;
    let q = PP.curve[0], run = 0, tan = [1, 0];
    for (let i = 1; i < PP.curve.length && run < B.pushpit.inset; i++) { const a = PP.curve[i - 1], b = PP.curve[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]), t = Math.min(1, (B.pushpit.inset - run)/l); q = [lerp(a[0], b[0], t), lerp(a[1], b[1], t)]; tan = [b[0] - a[0], b[1] - a[1]]; run += l; }
    const c = [q[0], PP.yt, k*q[1]], out = Math.hypot(f.base[0] - c[0], f.base[2] - c[2]), lean = Math.abs(unit(sub(f.top, f.base))[1]);
    const lo = PP.yt, hi = f.top[1] - .15, y0 = Math.max(lo, Math.min(PP.yt + out/Math.tan(B.pushpit.toPipe*Math.PI/180)*lean, hi));
    // where a stay at a fixed angle is there first, the nearest height clear of it; it then meets the pipe on a jaw slide (any angle)
    let y = y0; for (let d = 0; d < 1.5 && busy(f, y).length; d += .01) { if (y0 + d <= hi && !busy(f, y0 + d).length) { y = y0 + d; break; } if (y0 - d >= lo && !busy(f, y0 - d).length) { y = y0 - d; break; } }
    if (busy(f, y).length) return;
    const p = onLeg(f, y);
    pipe([c, p]); toPushpit(c, [tan[0], 0, k*tan[1]]); taken.push(p);
  }); };
  // forward stays: 'stays' in the arch's pipe, up the fore pipe as high as a clamp allows below the frame's tee (and clear of the pushpit
  // support), down and forward at 'base' degrees to a base of that angle; 'stays45' / 'stays30' in 25 mm from a base 'fwd' forward of the
  // fore pipe at that angle, meeting the pipe where the angle takes them. Each base stands level on deck or the wide stern toe rail, 'half'
  // off the centreline: outboard of the raised coaming
  const stayId = list.find(id => id.startsWith('stays')), fixedStay = stayId && stayId !== 'stays' ? +stayId.slice(5) : 0;
  const stays = () => { if (stayId && stayOut) [1, -1].forEach(k => {
    const f = legs.find(l => l.kind === 'fore' && l.s === k); if (!f) return;
    if (fixedStay) {
      const tn = Math.tan(fixedStay*Math.PI/180), x = f.base[0] + B.stays.fwd, foot = [x, Math.max(deckY(x - .065, stayOut.z), deckY(x, stayOut.z)), k*stayOut.z];   // on top of the wide toe rail where the plate overlaps its end
      let y = foot[1] + .5; for (let i = 0; i < 8; i++) { const s = onLeg(f, y); y = foot[1] + Math.hypot(s[0] - foot[0], s[2] - foot[2])*tn; }
      if (y > f.top[1] - B.stays.below || y < f.base[1] + .2 || busy(f, y).length) return;
      const s = onLeg(f, y); pipe([s, foot], 12, B.stays.small); taken.push(s); stayAt[k] = y; footPlate(foot, { base: fixedStay, level: true, size: B.stays.small });
      return;
    }
    let y = f.top[1] - B.stays.below;
    for (let i = 0; i < 6; i++) { const c = busy(f, y); if (!c.length) break; y = Math.min(...c.map(t => t[1])) - .15; }
    const s = onLeg(f, y), tn = Math.tan(B.stays.base*Math.PI/180), dz = stayOut.z - Math.abs(s[2]);
    let x = s[0] + .8, fy = deckY(x, stayOut.z);
    for (let i = 0; i < 8; i++) { const D = (s[1] - fy)/tn; x = s[0] + Math.sqrt(Math.max(0, D*D - dz*dz)); fy = deckY(x, stayOut.z); }
    const foot = [x, fy, k*stayOut.z];
    pipe([s, foot]); taken.push(s); stayAt[k] = y; footPlate(foot, { base: B.stays.base, level: true });
  }); };
  if (fixedStay) { stays(); pushpit(); } else { pushpit(); stays(); }
  const rungs = list.find(id => id.startsWith('rungs')), rungY = [];
  if (rungs) pairs.forEach(([f, r]) => {                 // level pipes between the fore and rear pipe on each side, clear of the joints already there
    const kneeY = on('knee') ? r.top[1] - B.knee.down*Math.abs(unit(sub(r.top, r.base))[1]) - .12 : Infinity;   // the top rung stays under the knee
    const sd = Math.sign(f.base[2]), n = +rungs.slice(5), y0 = Math.max(f.base[1], r.base[1]) + B.rungs.above, lo = Math.max(f.base[1], r.base[1]) + .15;
    // the top rung just under the forward stay's clamp [M owner 2026-12-14], or 'below' under the frame without stays
    // (a stay meeting the pipe low, below the pushpit's top rail, leaves the rungs above it as without stays)
    const y1 = Math.min(stayAt[sd] != null && stayAt[sd] > PP.yt + .1 ? stayAt[sd] - B.rungs.gap : yRail - B.rungs.below, kneeY);
    // clear of the pushpit too: its top and middle rails and its sloped fore leg, which pass close under the rungs by the fore pipe
    const yl = lerp(PP.railTop, PP.yt, .52), ppTubes = [PP.curve.map(q => [q[0], PP.yt, sd*q[1]]), PP.curve.map(q => [q[0], yl, sd*q[1]]), [PP.leg(sd, 0), PP.leg(sd, 1)]];
    const segDist = (a, b, p) => { const d = sub(b, a), L2 = d.reduce((q, v) => q + v*v, 0), t = clamp(d.reduce((q, v, i) => q + v*(p[i] - a[i]), 0)/L2, 0, 1); return Math.hypot(...p.map((v, i) => v - a[i] - d[i]*t)); };
    const clearPP = y => { const a = onLeg(f, y), b = onLeg(r, y); return ppTubes.every(line => line.every((p, i) => i === 0 || Math.min(segDist(a, b, p), segDist(p, line[i - 1], a), segDist(p, line[i - 1], b)) >= B.rungs.pushpit)); };
    // every joint on a pipe keeps 'gap' from the next: room for a 69 mm tee beside a 76 mm Y or a 29 mm jaw slide
    const free = y => !busy(f, y, B.rungs.gap).length && !busy(r, y, B.rungs.gap).length && clearPP(y);
    const near = (y, top) => { for (let d = 0; d < 1.2; d += .005) { if (y - d >= lo && free(y - d)) return y - d; if (d && y + d <= top && free(y + d)) return y + d; } return null; };
    const mark = taken.length, ys = [];
    // the top rung first, from there down; then the others evenly between the lowest and the top: two rungs sit where the middle and top of three would
    const top = near(y1, y1); if (top == null) return;
    ys.push(top); taken.push(onLeg(f, top), onLeg(r, top));
    const below = n === 2 ? [(y0 + top)/2] : [...Array(n - 1)].map((_, k) => lerp(y0, top, k/(n - 1)));
    for (const t of below) { const y = near(t, top); if (y == null) break; ys.push(y); taken.push(onLeg(f, y), onLeg(r, y)); }
    if (ys.length < n) { taken.length = mark; return; }   // all the rungs asked for, or none: the choice greys out where they do not fit
    ys.forEach(y => { pipe([onLeg(f, y), onLeg(r, y)]); rungY.push(y); });
  });
  if (on('foreDiag') && foreX != null && crossAt.some(x => Math.abs(x - foreX) < .01)) [1, -1].forEach(k => {
    // fore diagonals: from each vertical fore pipe up and in to the cross tube over the fore pipes, meeting it at 60° (a Y); they brace the
    // arch sideways on its own, as the rear diagonals do at the aft end. They meet the fore pipe at 30°, which no tee or Y has: a jaw slide
    // and eye end pin them there, a strut. Reaching 'in' towards the centreline, or the nearest point clear of the other joints
    const f = legs.find(l => l.kind === 'fore' && l.s === k); if (!f) return;
    const zs = rails.map(q => q.z), clearZ = z => zs.every(q => Math.abs(q - z) > .1);
    let best = null;
    for (let y = yRail - .25; y > f.base[1] + .3; y -= .005) {
      const p = onLeg(f, y), dz = (yRail - y)/Math.sqrt(3), z = p[2] - k*dz, q = [foreX, yRail, z];
      if (k*z < .12 || !clearZ(z) || busy(f, y, B.rungs.gap).length || near(q)) continue;
      const score = Math.abs(dz - B.foreDiag.in); if (!best || score < best.score) best = { p, q, score };
    }
    if (best) { pipe([best.p, best.q]); taken.push(best.p, best.q); }
  });
  if (on('aftDiag')) [1, -1].forEach(k => {           // rear diagonals: from each rear pipe up and in to the aft cross tube, meeting it at 60° (a Y);
    // in the frame's size; it meets the rear pipe at about 30°, which no tee or Y has, so a jaw slide and eye end pin it there: a strut.
    // 'at' of the way up the rear pipe, or the nearest point clear of other joints
    const r = legs.find(l => l.kind === 'rear' && l.s === k); if (!r) return;
    const zs = rails.map(q => q.z), clearZ = z => zs.every(q => Math.abs(q - z) > .1);
    let best = null;
    for (let i = 0; i <= 400; i++) {
      const t = .25 + .65*i/400, p = at(r, t), dx = railAft - p[0], dy = yRail - p[1]; if (dy < .25) continue;
      const z = p[2] - k*Math.sqrt((dx*dx + dy*dy)/3), q = [railAft, yRail, z], d = sub(q, p);
      if (k*z < .12 || !clearZ(z) || near(p) || near(q)) continue;
      const score = Math.abs(t - B.aftDiag.at); if (!best || score < best.score) best = { p, q, score };
    }
    if (best) { pipe([best.p, best.q]); taken.push(best.p, best.q); }
  });
  if (on('aftBar')) {                                    // rear truss: a bar between the rear pipes above head height, and a post from its middle to the middle of the aft cross tube, square to both
    const rl = [1, -1].map(s => legs.find(l => l.kind === 'rear' && l.s === s)), L = Math.hypot(...sub(rl[0].top, rl[0].base)), knee = 1 - B.knee.down/L;
    const up = on('knee') && Math.abs(B.aftBar.up - knee)*L < .15 ? knee + .15/L : B.aftBar.up;   // clear of the knee's Y, higher rather than lower
    const [a, b] = rl.map(l => at(l, up));
    // in the middle, or beside it where a rail ends on the aft tube there
    const zs = rails.map(r => r.z).sort((p, q) => p - q), clear = z => zs.every(r => Math.abs(r - z) > .1);
    const z = [0, ...zs.slice(1).map((r, i) => (r + zs[i])/2)].filter(clear).sort((p, q) => Math.abs(p) - Math.abs(q))[0] ?? 0, t = (z - a[2])/(b[2] - a[2]);
    const bD = rl[0].D;                                  // the truss in the rear pipes' own size, so it joins them with plain tees
    pipe([a, b], 12, bD); pipe([a.map((v, i) => lerp(v, b[i], t)), [railAft, yRail, z]], 12, bD); taken.push(a, b);
  }
  if (on('side')) pairs.forEach(([f, r]) => {            // diagonal between the fore and rear pipe, square or at 60° to both, sloping at least 20°
    let best = null;
    for (let i = 0; i <= 140; i++) for (let j = 0; j <= 140; j++) {
      const t1 = .15 + .7*i/140, t2 = .15 + .7*j/140, p = at(f, t1), q = at(r, t2), d = sub(q, p);
      const slope = Math.abs(Math.atan2(d[1], Math.hypot(d[0], d[2])))*180/Math.PI; if (slope < 20) continue;
      if (rungY.some(y => y > Math.min(p[1], q[1]) - .15 && y < Math.max(p[1], q[1]) + .15)) continue;   // between the rungs, never across one
      if (near(p) || near(q)) continue;
      const e1 = Math.min(...[60, 90, 120].map(t => Math.abs(ang(d, sub(f.top, f.base)) - t))), e2 = Math.min(...[60, 90, 120].map(t => Math.abs(ang(d, sub(r.top, r.base)) - t)));
      const score = e1 + e2 + Math.abs(t1 - B.side.low)*.5;
      if (e1 < .5 && e2 < .5 && (!best || score < best.score)) best = { p, q, score };
    }
    if (best) pipe([best.p, best.q]);
  });
  if (on('planX')) {                                     // under the panels: a diagonal at 60° to the rails between each pair of neighbouring rails, all parallel, so no two meet a rail at one point
    const rs = rails.slice().sort((p, q) => p.z - q.z), tan60 = Math.tan(Math.PI/3);
    for (let i = 0; i < rs.length - 1; i++) {
      const p = rs[i], q = rs[i + 1], dx = (q.z - p.z)/tan60, lo = Math.max(Math.min(p.from, p.to), Math.min(q.from, q.to)) + .3, hi = Math.min(Math.max(p.from, p.to), Math.max(q.from, q.to)) - .3;   // clear of the pipes' Ys near the ends
      if (dx < .15) continue;
      for (let x = hi; x - dx >= lo; x -= .02) {         // clear of the knees' Ys on the side rails
        const e0 = [x, yRail, p.z], e1 = [x - dx, yRail, q.z];
        if (!near(e0) && !near(e1)) { pipe([e0, e1]); taken.push(e0, e1); break; }
      }
    }
  }
}

/* ---------- Frame analysis ---------- */
function archStrength(b) {
  if (b.strength !== undefined) return b.strength;
  if (!b.members || !b.supports) return b.strength = null;
  const D = b.D, t = AC.pipeWall, E = ST.E, Gm = E/(2*(1 + .3));
  // a tube's section; members may differ in size (b.memberD, m), the rest are D
  const sec = d => ({ A: Math.PI*(d - t)*t, I: Math.PI/64*(d**4 - (d - 2*t)**4) });
  const memberD = b.memberD || [];

  // 1. straight segments, split wherever another pipe's end lands on them, then into short elements
  const segs = []; b.members.forEach((pts, mi) => { for (let i = 0; i < pts.length - 1; i++) segs.push([pts[i].slice(), pts[i + 1].slice(), 1, memberD[mi] || D]); });
  // the panels' aluminium frames are bolted across the rails under them and tie those rails together
  const railZ = segs.filter(([a, c]) => Math.abs(a[1] - b.yRail) < .005 && Math.abs(c[1] - b.yRail) < .005 && Math.abs(a[2] - c[2]) < .001).map(([a]) => a[2]);
  const snap = z => { let best = z, bd = .07; railZ.forEach(r => { if (Math.abs(r - z) < bd) { bd = Math.abs(r - z); best = r; } }); return best; };
  // (a panel overhanging an end cross tube is bolted to the rails at their ends)
  const xIn = x => b.railFwd === undefined ? x : clamp(x, Math.min(b.railFwd, b.railAft), Math.max(b.railFwd, b.railAft));
  // Where a panel's end lies along a cross tube the tube carries its own bending: the panels are bolted to the pipes at points, one panel is not joined
  // to the next, and a load pulling down on the tube pulls it away from them. So their frames only count where no tube runs along them.
  const tubeX = segs.filter(([p, q]) => Math.abs(p[1] - b.yRail) < .005 && Math.abs(q[1] - b.yRail) < .005 && Math.abs(p[0] - q[0]) < .001).map(([p]) => p[0]);
  b.panels.forEach(([f, a, z0, z1]) => { const p0 = snap(z0), p1 = snap(z1); // (with a chosen number of inner pipes a panel also crosses pipes between its ends, and is bolted to those)
    const at = [p0, ...(b.mids ? [...new Set(railZ)].filter(z => z > Math.min(p0, p1) + .02 && z < Math.max(p0, p1) - .02).sort((q, r) => (q - r)*Math.sign(p1 - p0)) : []), p1];
    [f, a].filter(x => !tubeX.some(t => Math.abs(t - xIn(x)) < .02)).forEach(x => at.slice(1).forEach((z, i) => segs.push([[xIn(x), b.yRail, at[i]], [xIn(x), b.yRail, z], ST.panelFrame, D]))); });
  // pipe ends that touch another pipe (centres within a diameter) are welded to it: move them onto its centre line
  const weld = Math.max(D, ...memberD.filter(Boolean));
  segs.forEach((sg, si) => [0, 1].forEach(e => {
    const p = sg[e]; let best = null, bd = weld;
    segs.forEach((o, oi) => {
      if (oi === si || b.mids && sg[2] !== 1 && o[2] !== 1) return;   // neighbouring panels are not joined to each other
      const [a, c] = o, d = c.map((v, i) => v - a[i]), L2 = d[0]*d[0] + d[1]*d[1] + d[2]*d[2], q = clamp(((p[0] - a[0])*d[0] + (p[1] - a[1])*d[1] + (p[2] - a[2])*d[2])/L2, 0, 1);
      const x = a.map((v, i) => v + d[i]*q), dist = Math.hypot(x[0] - p[0], x[1] - p[1], x[2] - p[2]);
      if (dist > 1e-4 && dist < bd) { bd = dist; best = x; }
    });
    if (best) { const old = p.slice(); segs.forEach(o => [0, 1].forEach(k => { if (Math.hypot(o[k][0] - old[0], o[k][1] - old[1], o[k][2] - old[2]) < 1e-4) o[k] = best.slice(); })); }
  }));
  const ends = segs.flatMap(s => [s[0], s[1]]);
  const pieces = [];
  segs.forEach(([a, c, ef, sd]) => {
    const d = c.map((v, i) => v - a[i]), L2 = d[0]*d[0] + d[1]*d[1] + d[2]*d[2], ts = [0, 1];
    ends.forEach(p => {
      const q = ((p[0] - a[0])*d[0] + (p[1] - a[1])*d[1] + (p[2] - a[2])*d[2])/L2;
      if (q <= .002 || q >= .998) return;
      const e = Math.hypot(a[0] + d[0]*q - p[0], a[1] + d[1]*q - p[1], a[2] + d[2]*q - p[2]);
      if (e < .008) ts.push(q);
    });
    ts.sort((x, y) => x - y);
    for (let i = 0; i < ts.length - 1; i++) {
      const p0 = a.map((v, k) => v + d[k]*ts[i]), p1 = a.map((v, k) => v + d[k]*ts[i + 1]), len = Math.sqrt(L2)*(ts[i + 1] - ts[i]);
      if (len < .003) continue;
      const aftTube = ef === 1 && [p0, p1].every(p => Math.abs(p[0] - b.railAft) < .003 && Math.abs(p[1] - b.yRail) < .003);
      const n = Math.max(1, Math.ceil(len/ST.element/(aftTube ? 2 : 1))*(aftTube ? 2 : 1));   // on the aft tube a node midway between joints, where a person hanging from it bends it most
      for (let k = 0; k < n; k++) pieces.push([p0.map((v, j) => lerp(v, p1[j], k/n)), p0.map((v, j) => lerp(v, p1[j], (k + 1)/n)), ef, sd]);
    }
  });
  // 2. nodes, merged within 6 mm
  const nodes = [], key = p => p.map(v => Math.round(v/.006)).join(','), grid = new Map();
  const node = p => {
    const k0 = p.map(v => Math.round(v/.006));
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) {
      const i = grid.get([k0[0] + dx, k0[1] + dy, k0[2] + dz].join(','));
      if (i !== undefined && Math.hypot(nodes[i][0] - p[0], nodes[i][1] - p[1], nodes[i][2] - p[2]) < .006) return i;
    }
    nodes.push(p.slice()); grid.set(key(p), nodes.length - 1); return nodes.length - 1;
  };
  const els = pieces.map(([p, q, ef, sd]) => [node(p), node(q), ef, sd]).filter(([i, j]) => i !== j);
  // fitted frames (fittings/40-fit-assembly.js fitFrame): every tube end in a socket, and every fitting a tube runs through.
  // A socket's load is the tube's axial force and twist there. A socket whose screws let the tube turn (release) is a hinge about the tube:
  // its tube gets a node of its own, tied to the fitting in every direction but that turn.
  const nodeAt = p => { let best = -1, bd = .012; nodes.forEach((q, i) => { const d = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]); if (d < bd) { bd = d; best = i; } }); return best; };
  const endOf = (nd, dir) => {   // the steel element leaving node nd along dir, and which of its ends sits there
    let best = null, bc = .97;
    els.forEach(([i, j, ef], ei) => {
      if (ef !== 1 || (i !== nd && j !== nd)) return;
      const o = nodes[i === nd ? j : i], p = nodes[nd], L = Math.hypot(o[0] - p[0], o[1] - p[1], o[2] - p[2]);
      const c = ((o[0] - p[0])*dir[0] + (o[1] - p[1])*dir[1] + (o[2] - p[2])*dir[2])/L;
      if (c > bc) { bc = c; best = { ei, at: i === nd ? 0 : 6 }; }
    });
    return best;
  };
  const sockets = (b.sockets || []).map(q => {
    const nd = nodeAt(q.p); if (nd < 0) return null;
    const a = endOf(nd, q.dir), c = q.kind === 'pass' ? endOf(nd, q.dir.map(v => -v)) : null;
    return a && (q.kind !== 'pass' || c) ? Object.assign({}, q, { nd, ends: c ? [a, c] : [a] }) : null;
  }).filter(Boolean);
  const links = [], nBase = nodes.length;                // nodes added below are the turning ends of tubes, not places on the frame
  sockets.forEach(q => {
    if (!q.release) return;
    const nn = nodes.push(nodes[q.nd].slice()) - 1;
    q.ends.forEach(({ ei, at }) => { els[ei][at ? 1 : 0] = nn; });
    q.link = { a: q.nd, b: nn }; links.push({ a: q.nd, b: nn, axis: q.axis || q.dir });   // a pin turns about its own axis, a tube in grub screws about the tube
  });
  const n = nodes.length, N = n*6;
  // 3. supports: base plates and transom plates, through-bolted to a backing plate on every option, so fixed in all six directions
  const fixed = new Set();
  b.supports.forEach(s => {
    let best = -1, bd = .04; nodes.forEach((p, i) => { const d = Math.hypot(p[0] - s.p[0], p[1] - s.p[1], p[2] - s.p[2]); if (d < bd) { bd = d; best = i; } });
    if (best >= 0) fixed.add(best);
  });
  const footOf = new Map([...fixed].map(i => [i, i])); for (let more = true; more;) { more = false; links.forEach(({ a, b: c }) => { if (footOf.has(a) && !footOf.has(c)) { footOf.set(c, footOf.get(a)); more = true; } }); }   // a pipe that can turn in its base has a node of its own there: its load is the foot's too
  // 4. element stiffness in global axes
  const K = new Float64Array(N*N), mass = new Float64Array(n), Ts = [];
  els.forEach(([i, j, ef, De]) => {
    const a = nodes[i], c = nodes[j], L = Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]), S = sec(De);
    const Ae = S.A, Ie = S.I, Je = 2*Ie;
    const ex = [(c[0] - a[0])/L, (c[1] - a[1])/L, (c[2] - a[2])/L], ref = Math.abs(ex[1]) < .9 ? [0, 1, 0] : [1, 0, 0];
    let ez = [ex[1]*ref[2] - ex[2]*ref[1], ex[2]*ref[0] - ex[0]*ref[2], ex[0]*ref[1] - ex[1]*ref[0]]; const nz = Math.hypot(...ez); ez = ez.map(v => v/nz);
    const ey = [ez[1]*ex[2] - ez[2]*ex[1], ez[2]*ex[0] - ez[0]*ex[2], ez[0]*ex[1] - ez[1]*ex[0]], R = [ex, ey, ez];
    const k = new Float64Array(144), set = (r, q, v) => { k[r*12 + q] += v; if (r !== q) k[q*12 + r] += v; };
    const Ee = E*ef, EA = Ee*Ae/L, GJ = Gm*ef*Je/L, a1 = 12*Ee*Ie/L**3, a2 = 6*Ee*Ie/L**2, a3 = 4*Ee*Ie/L, a4 = 2*Ee*Ie/L;
    set(0, 0, EA); set(6, 6, EA); set(0, 6, -EA); set(3, 3, GJ); set(9, 9, GJ); set(3, 9, -GJ);
    // bending about local z (deflection in y): dofs 1, 5, 7, 11; about local y (deflection in z): dofs 2, 4, 8, 10
    set(1, 1, a1); set(7, 7, a1); set(1, 7, -a1); set(1, 5, a2); set(1, 11, a2); set(7, 5, -a2); set(7, 11, -a2); set(5, 5, a3); set(11, 11, a3); set(5, 11, a4);
    set(2, 2, a1); set(8, 8, a1); set(2, 8, -a1); set(2, 4, -a2); set(2, 10, -a2); set(8, 4, a2); set(8, 10, a2); set(4, 4, a3); set(10, 10, a3); set(4, 10, a4);
    // kg = Tᵀ k T, with T block-diagonal R
    const kg = new Float64Array(144);
    for (let r = 0; r < 12; r++) for (let q = 0; q < 12; q++) {
      let v = 0; const br = Math.floor(r/3), bq = Math.floor(q/3), rr = r%3, qq = q%3;
      for (let a3_ = 0; a3_ < 3; a3_++) for (let b3 = 0; b3 < 3; b3++) v += R[a3_][rr]*k[(br*3 + a3_)*12 + bq*3 + b3]*R[b3][qq];
      kg[r*12 + q] = v;
    }
    const dof = [...[0, 1, 2, 3, 4, 5].map(d => i*6 + d), ...[0, 1, 2, 3, 4, 5].map(d => j*6 + d)];
    for (let r = 0; r < 12; r++) for (let q = 0; q < 12; q++) K[dof[r]*N + dof[q]] += kg[r*12 + q];
    Ts.push({ i, j, L, R, k, dof, steel: ef === 1, A: Ae, W: Ie/(De/2), D: De });
    if (ef === 1) { const kgm = Ae*7980; mass[i] += kgm*L/2; mass[j] += kgm*L/2; }
  });
  // hinge links: stiff in every direction but the turn about the tube
  // about the tube, the friction of the screws: about 1° of slip before the grub's twist hold, so a tube held only that way cannot spin free
  const kT = 1e10, kR = 1e8, kF = 1e3;
  links.forEach(({ a, b: c, axis }) => {
    for (let r = 0; r < 3; r++) for (let q = 0; q < 3; q++) {
      const t = r === q ? kT : 0, rr = ((r === q ? 1 : 0) - axis[r]*axis[q])*kR + axis[r]*axis[q]*kF;
      [[a, a, 1], [c, c, 1], [a, c, -1], [c, a, -1]].forEach(([x, y, sg]) => {
        K[(x*6 + r)*N + y*6 + q] += sg*t; K[(x*6 + 3 + r)*N + y*6 + 3 + q] += sg*rr;
      });
    }
  });
  // panels: each corner's share of weight and wind goes into the pipes the panel is bolted to, as [node, share]. With pipes under both ends that is
  // the nearest node at the corner. With a chosen number of inner pipes a panel can end past the last pipe under it: on two pipes the corner's load
  // is shared by leverage (the pipe nearer the overhang takes most), on three or more by how much of the panel's half lies nearest each
  const nodeNear = (x, z) => { let best = 0, bd = 9; nodes.forEach((p, i) => { const d = Math.hypot(p[0] - x, (p[1] - b.yRail)*3, p[2] - z); if (d < bd) { bd = d; best = i; } }); return best; };
  const panelNodes = b.panels.map(([f, a, z0, z1]) => {
    const lo = Math.min(z0, z1), hi = Math.max(z0, z1), on = [...new Set(railZ.map(z => +z.toFixed(4)))].filter(z => z > lo - .07 && z < hi + .07).sort((p, q) => p - q);
    const share = z => {
      if (on.length === 2) { const t = (clamp(z, lo, hi) - on[0])/(on[1] - on[0]), k = Math.abs(t) < .13 ? 0 : Math.abs(t - 1) < .13 ? 1 : t; return [[on[0], 1 - k], [on[1], k]].filter(q => q[1]); }
      const m = (lo + hi)/2, w = on.map(() => 0), N = 40;
      for (let i = 0; i < N; i++) { const p = lerp(z, m, (i + .5)/N); let k = 0; while (k < on.length - 2 && p > on[k + 1]) k++; const t = (p - on[k])/(on[k + 1] - on[k]); w[k] += (1 - t)/N; w[k + 1] += t/N; }
      return on.map((q, k) => [q, w[k]]).filter(q => q[1]);
    };
    return [[f, z0], [f, z1], [a, z0], [a, z1]].map(([x, z]) => b.mids && on.length > 1 ? share(z).map(([q, w]) => [nodeNear(xIn(x), q), w]) : [[nodeNear(x, z), 1]]);
  });
  panelNodes.forEach(c => c.forEach(l => l.forEach(([i, w]) => { mass[i] += AC.panel.kg/4*w; })));
  ST.extraKg && nodes.forEach((p, i) => { if (Math.abs(p[1] - b.yRail) < .01) mass[i] += ST.extraKg/nodes.filter(q => Math.abs(q[1] - b.yRail) < .01).length; });

  // 5. Cholesky factor of the free part
  const free = []; for (let i = 0; i < n; i++) if (!fixed.has(i)) for (let d = 0; d < 6; d++) free.push(i*6 + d);
  const m = free.length, Lc = new Float64Array(m*m);
  for (let r = 0; r < m; r++) for (let q = 0; q <= r; q++) Lc[r*m + q] = K[free[r]*N + free[q]];
  let dMax = 0; for (let j = 0; j < m; j++) dMax = Math.max(dMax, Lc[j*m + j]);
  for (let j = 0; j < m; j++) {
    let d = Lc[j*m + j]; for (let k = 0; k < j; k++) d -= Lc[j*m + k]**2;
    if (d <= 1e-9*dMax) return b.strength = { unstable: true, at: nodes[Math.floor(free[j]/6)], dof: free[j]%6 };   // a part that is not held: no answer, and where
    d = Math.sqrt(d); Lc[j*m + j] = d;
    for (let r = j + 1; r < m; r++) { let v = Lc[r*m + j]; for (let k = 0; k < j; k++) v -= Lc[r*m + k]*Lc[j*m + k]; Lc[r*m + j] = v/d; }
  }
  const solve = F => {
    const y = new Float64Array(m); for (let r = 0; r < m; r++) { let v = F[free[r]]; for (let k = 0; k < r; k++) v -= Lc[r*m + k]*y[k]; y[r] = v/Lc[r*m + r]; }
    for (let r = m - 1; r >= 0; r--) { const v = y[r] /= Lc[r*m + r]; for (let k = 0; k < r; k++) y[k] -= Lc[r*m + k]*v; }
    const u = new Float64Array(N); free.forEach((g, r) => { u[g] = y[r]; }); return u;
  };
  if (b.wantFrame) return { nodes, mass, fixed, footOf, free, solve, els: Ts, sockets, kF, panelNodes, N, n };   // the solved frame itself, for the weather simulation (weather/)
  // 6. stresses and foot loads for one load vector
  const g = 9.81;
  const evaluate = (F, perEl) => {
    const u = solve(F); let sMax = 0, where = null;
    const reac = new Map(), endF = new Map();
    Ts.forEach((e, ei) => {
      const ue = e.dof.map(d => u[d]), ul = new Float64Array(12);
      for (let blk = 0; blk < 4; blk++) for (let r = 0; r < 3; r++) { let v = 0; for (let q = 0; q < 3; q++) v += e.R[r][q]*ue[blk*3 + q]; ul[blk*3 + r] = v; }
      const f = new Float64Array(12); for (let r = 0; r < 12; r++) { let v = 0; for (let q = 0; q < 12; q++) v += e.k[r*12 + q]*ul[q]; f[r] = v; }
      if (sockets.length) endF.set(ei, f);
      if (e.steel) [0, 6].forEach(o => {
        const Nx = f[o], Tq = f[o + 3], M = Math.hypot(f[o + 4], f[o + 5]), sig = Math.abs(Nx)/e.A + M/e.W, tau = Math.abs(Tq)/(2*e.W), vm = Math.sqrt(sig*sig + 3*tau*tau);
        if (vm > sMax) { sMax = vm; where = nodes[o ? e.j : e.i]; }
        if (perEl && vm/1e6 > perEl[ei]) perEl[ei] = vm/1e6;
      });
      [[e.i, 0], [e.j, 6]].forEach(([nd, o]) => {
        const ft = footOf.get(nd); if (ft === undefined) return;
        const r = reac.get(ft) || new Float64Array(6);
        for (let blk = 0; blk < 2; blk++) for (let q = 0; q < 3; q++) { let v = 0; for (let k2 = 0; k2 < 3; k2++) v += e.R[k2][q]*f[o + blk*3 + k2]; r[blk*3 + q] += v; }
        reac.set(ft, r);
      });
    });
    let fMax = 0, mMax = 0; reac.forEach(r => { fMax = Math.max(fMax, Math.hypot(r[0], r[1], r[2])); mMax = Math.max(mMax, Math.hypot(r[3], r[4], r[5])); });
    // tension in the tube, and its twist about the direction leaving the node; a tube running through twists the same way on both sides
    const NT = ({ ei, at }) => { const f = endF.get(ei); return at ? [f[6], -f[9]] : [-f[0], -f[3]]; };
    const sock = sockets.map(q => {
      const [a, c] = q.ends.map(NT), N = c ? Math.abs(a[0] - c[0]) : Math.abs(a[0]);
      const Tq = q.link ? kF*Math.abs([0, 1, 2].reduce((v, k) => v + (u[q.link.b*6 + 3 + k] - u[q.link.a*6 + 3 + k])*(q.axis || q.dir)[k], 0)) : c ? Math.abs(a[1] + c[1]) : Math.abs(a[1]);
      return { N, T: Tq, util: Math.max(N/q.hold, Tq/q.holdT) };
    });
    return { u, stress: sMax/1e6, where, foot: fMax, footM: mMax, sock };
  };
  const inertia = (ax, ay, az) => { const F = new Float64Array(N); for (let i = 0; i < n; i++) { F[i*6] = mass[i]*ax*g; F[i*6 + 1] = mass[i]*ay*g; F[i*6 + 2] = mass[i]*az*g; } return F; };
  const add = (F, i, v) => { F[i*6] += v[0]; F[i*6 + 1] += v[1]; F[i*6 + 2] += v[2]; return F; };
  const near = (x, y, z) => { let best = 0, bd = 9; nodes.forEach((p, i) => { const d = Math.hypot(p[0] - x, p[1] - y, p[2] - z); if (d < bd && !fixed.has(i)) { bd = d; best = i; } }); return best; };

  // 7. load cases
  const C = ST.cases, out = [], allow = ST.yield/ST.gamma;
  const q = .5*1.225*C.wind.speed**2*C.wind.cn, area = b.panels.length*AC.panel.length*AC.panel.width;
  const perCase = [];                                   // each case's stress in every element, as a fraction of what it may carry
  const sockMax = sockets.map(() => ({ util: 0, N: 0, T: 0, case: null }));
  const run = (id, name, F, factor = 1) => {
    const el = new Float64Array(Ts.length), r = evaluate(F, el); perCase.push(el.map(v => v*factor/(allow/1e6)));
    const su = r.sock.reduce((m, q) => Math.max(m, q.util*factor), 0);
    r.sock.forEach((q, k) => { if (q.util*factor > sockMax[k].util) Object.assign(sockMax[k], { util: q.util*factor, N: q.N*factor, T: q.T*factor, case: name }); });
    out.push({ id, name, stress: r.stress*factor, util: r.stress*factor/(allow/1e6), foot: r.foot*factor, footM: r.footM*factor, where: r.where, sockUtil: su, sockOver: r.sock.filter(q => q.util*factor > 1).length, F, u: r.u });   // F and u: the load and the frame's answer, for the force arrows
    return r;
  };
  run('knock', `Knockdown, ${C.knock.side} g sideways`, inertia(0, -C.knock.down, C.knock.side));
  run('slam', `Slamming, ${C.slam.down} g down`, inertia(0, -C.slam.down, C.slam.side));
  run('pitch', `Pitching, ${C.pitch.fore} g fore and aft`, inertia(C.pitch.fore, -C.pitch.down, 0));
  { const F = inertia(0, -1, 0), per = q*area/panelNodes.length/4;
    panelNodes.forEach(c => c.forEach(l => l.forEach(([i, w]) => add(F, i, [0, per*w, per*w*C.wind.drag])))); run('wind', `Gale on the panels, ${C.wind.speed} m/s`, F); }
  { const F = add(inertia(0, -1, 0), near(b.railFwd, b.yRail, b.frameHalf), [0, 0, -C.person.push]); run('push', `Person thrown against a corner, ${C.person.push/1000} kN`, F); }
  { // hanging anywhere along the aft tube: every node on it is tried and the worst place counts
    const at = nodes.map((p, i) => i).filter(i => i < nBase && !fixed.has(i) && Math.abs(nodes[i][0] - b.railAft) < .004 && Math.abs(nodes[i][1] - b.yRail) < .004), k0 = out.length;
    (at.length ? at : [near(b.railAft, b.yRail, 0)]).forEach(i => run('hang', `Person hanging anywhere on the aft tube, ${C.person.hang/1000} kN`, add(inertia(0, -1, 0), i, [0, -C.person.hang, 0])));
    const all = out.splice(k0), w = all.reduce((m, c) => c.util > m.util ? c : m), els1 = perCase.splice(k0);
    out.push(Object.assign({}, w, { foot: Math.max(...all.map(c => c.foot)), footM: Math.max(...all.map(c => c.footM)), sockUtil: Math.max(...all.map(c => c.sockUtil)), sockOver: Math.max(...all.map(c => c.sockOver)) }));
    perCase.push(els1[0].map((_, e) => Math.max(...els1.map(c => c[e])))); }
  // fatigue: stress range from everyday rolling, both ways
  const fatEl = new Float64Array(Ts.length), fatR = evaluate(inertia(0, 0, C.fatigue.side), fatEl), fat = fatR.stress*2;
  perCase.push(fatEl.map(v => v*2/ST.fatigueRange));
  const elements = Ts.map((e, k) => e.steel ? { a: nodes[e.i], b: nodes[e.j], D: e.D, avg: perCase.reduce((a, c) => a + c[k], 0)/perCase.length, max: Math.max(...perCase.map(c => c[k])) } : null).filter(Boolean);
  // sway: 1 kN at the top corner, and natural frequencies by Rayleigh's method
  const push = evaluate(add(new Float64Array(N), near(b.railFwd, b.yRail, b.frameHalf), [0, 0, 1000])).u, cn = near(b.railFwd, b.yRail, b.frameHalf);
  const pushFore = evaluate(add(new Float64Array(N), cn, [1000, 0, 0])).u;   // and fore and aft
  const freq = (ax, az) => { const u = solve(inertia(ax, 0, az)); let s1 = 0, s2 = 0; for (let i = 0; i < n; i++) { const d = ax ? u[i*6] : u[i*6 + 2]; s1 += mass[i]*d; s2 += mass[i]*d*d; } return Math.sqrt(9.81*Math.abs(s1)/s2)/(2*Math.PI); };
  const gov = out.reduce((a, c) => c.util > a.util ? c : a, out[0]);
  return b.strength = {
    solved: { nodes, els: Ts, fixed, footOf, sockets },
    cases: out, governing: gov, fatigueRange: fat, fatigueAt: fatR.where, fatigueUtil: fat/ST.fatigueRange, sway: Math.abs(push[cn*6 + 2])*1000, swayFore: Math.abs(pushFore[cn*6])*1000,
    freqSide: freq(0, 1), freqFore: freq(1, 0), steelKg: mass.reduce((a, v) => a + v, 0), braceKg: b.braceKg || 0,
    sockets: sockets.map((q, k) => Object.assign({}, q, sockMax[k], { ends: undefined, link: undefined })),
    stressMap: elements, footF: Math.max(...out.map(c => c.foot))/1000, footM: Math.max(...out.map(c => c.footM))/1000, nodes: n, elements: els.length, section: { D, t },
  };
}

/* Rows for the arch panel. */
function strengthRows(s) {
  if (!s) return null;
  if (s.unstable) return [['Frame', 'Unstable: not enough joints to carry load', 'hit']];
  const pc = v => `${num(v*100, 0)} %`, cls = u => u > 1 ? 'hit' : u > ST.warnUtil ? 'warn' : '';
  return [
    ...s.cases.map(c => [c.name, `${pc(c.util)} (${num(c.stress, 0)} MPa)`, cls(c.util)]),
    ['Everyday rolling, stress range', `${num(s.fatigueRange, 0)} MPa of ${ST.fatigueRange}`, cls(s.fatigueUtil)],
    ['Sway at a corner under 1 kN, athwartships', `${num(s.sway, 0)} mm`, s.sway > ST.swayLimit ? 'warn' : ''],
    ['Sway at a corner under 1 kN, fore and aft', `${num(s.swayFore, 0)} mm`, s.swayFore > ST.swayLimit ? 'warn' : ''],
    ['Sway frequency, athwartships', `${num(s.freqSide, 1)} Hz`, s.freqSide < ST.minFreq ? 'warn' : ''],
    ['Sway frequency, fore and aft', `${num(s.freqFore, 1)} Hz`, s.freqFore < ST.minFreq ? 'warn' : ''],
    ['Largest foot load', `${num(s.footF, 1)} kN, ${num(s.footM, 2)} kN·m`],
    ['Supporting pipes', s.braceKg ? `${num(s.braceKg, 1)} kg` : 'None'],
  ];
}

/* ---------- Stress colours: every pipe tinted from steel to deep red by how hard it works ---------- */
const stressColour = (() => {
  const lo = C('#dfe3e6'), mid = C('#f08a7a'), hi = C('#8c0a12'), cache = new Map();
  return u => {
    const k = Math.round(clamp(u, 0, 1)*32); if (cache.has(k)) return cache.get(k);
    const f = k/32, c = f < .5 ? lo.clone().lerp(mid, f/.5) : mid.clone().lerp(hi, (f - .5)/.5);
    const m = new T.MeshStandardMaterial({ color: c, roughness: .5, metalness: .2 }); cache.set(k, m); return m;
  };
})();
function showStress(b, mode) {
  b.stressViews = b.stressViews || {};
  Object.values(b.stressViews).forEach(g => { g.visible = false; });
  const s = mode !== 'off' && b.strength && b.strength.stressMap;
  b.frame.traverse(m => { if (m.isMesh && m.material === mat.steel) m.visible = !s; });     // the plain steel hides while the colours show
  if (!s) return;
  if (!b.stressViews[mode]) {
    const g = new T.Group(), full = ST.colourScale[mode];
    s.forEach(e => rod(g, e.a, e.b, (e.D || b.D)/2 + .0012, stressColour(e[mode]/full), 10));
    b.group.add(g); b.stressViews[mode] = g;
  }
  b.stressViews[mode].visible = true;
}
function stressLegend(mode) {
  if (mode === 'off') return '';
  const full = ST.colourScale[mode], label = mode === 'avg' ? 'Average over all loads' : 'Worst single load';
  return `<div class="stress-legend"><span>${label}, share of what the pipe may carry</span><i></i><b><em>0 %</em><em>${num(full*50, 0)} %</em><em>${num(full*100, 0)} % +</em></b></div>`;
}
