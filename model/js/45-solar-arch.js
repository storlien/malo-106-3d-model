/* Solar arch designs. Each entry in SPEC.solarArches.designs is built from the same parts,
   and its measurements are taken from the finished geometry rather than from the inputs. */
const AC = SPEC.solarArches;
/* Monocrystalline cells as on the owner's 100 W panels [P]: near-black cells, 3 across by 7 along the panel,
   fine silver lines running lengthwise, light seams and small diamonds where the clipped cell corners meet.
   The texture's u axis runs along the long side; mat.cellAcross turns it for panels laid with the long side across. */
mat.cell = (() => {
  const W = 1536, H = 996, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  const rows = 7, cols = 3, m = 10, cw = (W - 2*m)/rows, ch = (H - 2*m)/cols, gap = 5, cut = 9;
  g.fillStyle = '#dfe2e4'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
    const x0 = m + i*cw + gap/2, y0 = m + j*ch + 1, x1 = x0 + cw - gap, y1 = y0 + ch - 2;
    const gr = g.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, '#26282c'); gr.addColorStop(1, '#1b1d21');
    g.fillStyle = gr; g.beginPath(); g.moveTo(x0 + cut, y0); g.lineTo(x1 - cut, y0); g.lineTo(x1, y0 + cut); g.lineTo(x1, y1 - cut); g.lineTo(x1 - cut, y1);
    g.lineTo(x0 + cut, y1); g.lineTo(x0, y1 - cut); g.lineTo(x0, y0 + cut); g.closePath(); g.fill();
    g.fillStyle = 'rgba(205,210,214,.75)';
    for (let k = 1; k <= 11; k++) g.fillRect(x0 + 2, y0 + k*(y1 - y0)/12 - .7, x1 - x0 - 4, 1.4);   // lengthwise lines
  }
  const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 16;
  return M('#ffffff', { map: t, roughness: .12, metalness: .2, envMapIntensity: 1.0 });
})();
mat.cellAcross = (() => {
  const m = mat.cell.clone(); m.map = mat.cell.map.clone(); m.map.needsUpdate = true; m.map.center.set(.5, .5); m.map.rotation = Math.PI/2; return m;
})();

/* Panel positions as [forward x, aft x, port z, starboard z].
   'across': long side across the boat. 'fore': long side fore-and-aft, panels side by side. */
function panelLayout(d, count, orient) {
  const { length: P, width: W } = AC.panel, g = AC.panelGap, slot = AC.backstaySlot;
  const pair = (x, h) => [[x, x - W, -h - P, -h], [x, x - W, h, h + P]];
  if (orient === 'fore') {
    const strip = (f, z0) => [f, f - P, z0, z0 + W], mirror = (f, z0) => [strip(f, z0), [f, f - P, -z0 - W, -z0]];
    if (d.layout === 'split') {
      const f = d.fwdXFore;
      if (count === 2) return mirror(f, slot);
      if (count === 3) return [strip(d.centreX, -W/2), ...mirror(f, W/2 + g)];     // the middle panel sits aft of the backstay
      return [...mirror(f, slot), ...mirror(f, slot + W + g)];
    }
    const total = count*W + (count - 1)*g;
    return Array.from({ length: count }, (_, i) => strip(d.fwdX, -total/2 + i*(W + g)));
  }
  const f = typeof d.fwdX === 'number' ? d.fwdX : d.fwdX[count], row2 = f - W - g;
  if (d.layout === 'split') {
    const first = pair(f, slot);
    if (count === 2) return first;
    return count === 3 ? [...first, [row2, row2 - W, -P/2, P/2]] : [...first, ...pair(row2, g/2)];
  }
  if (count === 2) return pair(f, g/2);
  return count === 3 ? [...pair(f, g/2), [row2, row2 - W, -P/2, P/2]] : [...pair(f, g/2), ...pair(row2, g/2)];
}

/* Fore-and-aft pipes under the panels, inboard of the outermost pair: as many as the panels have edges there, unless a number is chosen
   (o.mids), which spaces them evenly. Not on the split layout, where the frame passes the backstay on each side. */
function ownMids(d, count, orient) {
  if (d.layout === 'split') return null;
  const zs = []; panelLayout(d, count, orient).forEach(q => [q[2], q[3]].forEach(z => { if (!zs.some(v => Math.abs(v - z) < .06)) zs.push(z); }));
  const w = Math.max(...zs.map(Math.abs)); return zs.filter(z => Math.abs(z) < w - .06).length;
}

/* Where the pipes and panels go on the 'straight' and 'angled' designs, for one choice of angles, panel edges and height.
   o = { rear, fore: angles in degrees, 0 = unfixed; edge: 'fore' | 'rear' | 'both' | 'none', the pipes that meet a panel edge; height: id }.
   An unfixed pipe always meets its panel edge. ok is false when the pipes cannot be placed that way. */
/* Half-width of the middle of the wide stern toe rail at x, where the fore pipes of the vertical and angled arches stand. */
const toeMid = x => halfB(x) - sternRail(x)/2;
/* Supports of which only one at a time: side rungs (rungs2..4) and forward stays (stays, stays45, stays30). */
const braceGroup = id => id.replace(/\d+$/, '');
/* Forward stays of the vertical arch: how far out their bases stand; archBraces finds where along the deck from the base angle. */
function stayFoot(x0, yRail) {
  return { z: AC.strength.braces.stays.half };   // where along the deck follows from the base angle (archBraces)
}
function pipeLayout(d, count, D, orient, o) {
  const A = rearStrut(d, count, orient), raw = panelLayout(d, count, orient), rawFwd = Math.max(...raw.map(q => q[0])), depth = rawFwd - Math.min(...raw.map(q => q[1]));
  const h = AC.archHeights.find(q => q.id === o.height) || AC.archHeights[AC.archHeights.length - 1];
  const topY = railTopY + h.headroom - D/2, yRail = topY + D;                  // frame underside sits 'headroom' above the stern toe rail
  // chosen angles are true 3D angles between the pipe and the frame tube it meets, the angle a tee or Y has to take
  // the rear pipes stand in fore-and-aft planes, so their chosen angle is their slope from level
  const footAt = rearFoot(A, 1, o.feet).f[0], Rt = o.rear ? footAt - (yRail - A.footY)/Math.tan(o.rear*Math.PI/180) : null;
  const fe = !o.fore || o.edge === 'fore' || o.edge === 'both', re = !o.rear || o.edge === 'rear' || o.edge === 'both';
  let F, foreTop, foreFoot, rearTop, ok = true;
  if (A.straight) {                                     // vertical fore pipes, always in the same place
    foreTop = foreFoot = AC.foreLimitX;
    if (o.rear && o.edge === 'rear') { F = Rt + depth; rearTop = Rt; }
    else { F = foreTop; rearTop = o.rear ? Rt : F - depth; }
  } else {                                              // angled fore pipes from the forward end of the wide stern toe rail
    const capEnd = SPEC.deck.toeRail.sternCapTo - .075, H = d.hoop;
    const run = x => Math.hypot(yRail - toeRailTop(x), toeMid(x) - H.half)/Math.tan(o.fore*Math.PI/180);   // the foot on the middle of the toe rail
    const F0 = d.fwdX + Math.min(0, stayXAt(yRail) - stayXAt(H.topY + D));      // a lower frame moves aft, keeping its distance to the backstay
    if (o.rear && re) {
      F = Rt + depth; rearTop = Rt;
      if (o.fore && fe) { let x = F + .5; for (let k = 0; k < 8; k++) x = F + run(x); foreFoot = x; foreTop = F; ok = x <= capEnd + .001; }
      else { foreFoot = capEnd; foreTop = o.fore ? capEnd - run(capEnd) : F; }
    } else if (o.fore && fe) { foreFoot = capEnd; foreTop = F = capEnd - run(capEnd); rearTop = o.rear ? Rt : F - depth; }
    else { F = F0; foreFoot = capEnd; foreTop = o.fore ? capEnd - run(capEnd) : F; rearTop = o.rear ? Rt : F - depth; }
    ok = ok && foreFoot - foreTop >= .05;                 // the fore pipe must lean aft
    if (foreTop < -.05) ok = false;                       // and reach the frame forward of the transom, or it runs through the pushpit
  }
  if (!o.rear && rearTop > footAt - .05) ok = false;    // and the rear pipe too
  if (foreTop - rearTop < .3) ok = false;
  if (!A.straight && !A.onRail && o.rear && F - depth < rearTop - .01) ok = false;   // on the angled arch a rear pipe not under a rail lands on the aft cross tube, so no panel may reach aft of it
  return { topY, yRail, shift: F - rawFwd, foreTop, foreFoot, rearTop, ok };
}
/* The transom's outward normal (facing aft) at height y, z across. */
function transomNormal(y, z) {
  const e = .01, n = [-1, (transomX(y + e, z) - transomX(y - e, z))/(2*e), (transomX(y, z + e) - transomX(y, z - e))/(2*e)], l = Math.hypot(...n);
  return n.map(v => v/l);
}
/* Where a rear pipe stands on the transom, well aft of the fore pipes on the toe rail so the pair spreads the load.
   Welded: on a short stand-off pipe from a plate. Built from fittings (feet: an id in AC.rearFeet): in a base on a thin flat pad,
   or in a base on a wedge pad that tilts it to the pipe's slope. */
/* How far out the rear pipes stand. A rear pipe stands right under a panel-edge rail where one lies over the transom (aftStrut.underRail:
   from, to [E]) and meets it with a Y; otherwise at footHalf, meeting a cross tube square. */
function rearHalf(d, count, orient) {
  const A = d.aftStrut, R = A.underRail;
  const zs = R ? panelLayout(d, count, orient).flatMap(q => [Math.abs(q[2]), Math.abs(q[3])]).filter(z => z >= R[0] && z <= R[1]) : [];
  return zs.length ? { z: zs.sort((p, q) => Math.abs(p - A.footHalf) - Math.abs(q - A.footHalf))[0], onRail: true } : { z: A.footHalf, onRail: false };
}
function rearStrut(d, count, orient) { const RH = rearHalf(d, count, orient); return Object.assign({}, d.aftStrut, { footHalf: RH.z, onRail: RH.onRail }); }
function rearFoot(A, s, feet) {
  const tz = s*A.footHalf, tx = transomX(A.footY, tz), at = [tx, A.footY, tz], F = feet && AC.rearFeet.find(q => q.id === feet);
  if (!F) return { f: [tx - A.standoff, A.footY, tz], at, kind: 'transom', standoff: true };
  const n = transomNormal(A.footY, tz);
  if (F.slope) {                                       // wedge: as thick at the middle as its tilt and thin edge make it
    const e = F.slope*Math.PI/180, pa = Math.asin(Math.abs(-Math.cos(e)*n[0] + Math.sin(e)*n[1]))*180/Math.PI, w = Math.abs(F.base - pa)*Math.PI/180;
    return { f: at.map((v, i) => v + n[i]*(F.minT + F.half*Math.tan(w))), at, kind: 'transom', normal: n, wedge: true, F };
  }
  return { f: at.map((v, i) => v + n[i]*F.pad), at, kind: 'transom', normal: n, F };
}
/* The rear pipe's slope from level, degrees, when it stands in a base (feet set). On a wedge pad it is the wedge's slope. On the flat pad it is the
   slope at which a pipe in a fore-and-aft plane meets the transom at the base's angle, unless it is the frame's own size and stands under a
   rail, which meets it with a 60° Y: then it is 60° and the pad tilts by the few degrees between. The supporting pipes never change it: they
   meet the pipe where it is, with a jaw slide where no tee or Y takes the angle. */
function rearSlope(d, feet, D, braces = [], count = 3, orient = 'across') {
  const F = AC.rearFeet.find(q => q.id === feet); if (!F) return null;
  if (F.slope) return F.slope;
  const size = F.size || D, same = Math.abs(size - D) < 1e-6;
  const A = rearStrut(d, count, orient);
  if (same && A.onRail) return 60;
  const n = transomNormal(A.footY, A.footHalf), R = Math.hypot(n[0], n[1]), phi = Math.atan2(n[1], -n[0]);
  return (phi + Math.acos(Math.sin(F.base*Math.PI/180)/R))*180/Math.PI;   // u = (-cos e, sin e, 0) with u·n = sin(base)
}
function buildArch(d, count, D, orient, o = {}) {
  const group = new T.Group(), frame = new T.Group(), extras = new T.Group();
  group.add(frame, extras); group.visible = false; G.arch.add(group);
  let steelKg = 0, steelM = 0, braceM = 0, rear = null, fore = null, foreLength = 0;
  const kgOf = d => Math.PI*(d - AC.pipeWall)*AC.pipeWall*7980, members = [], memberD = [], supports = [], legs = [];   // the frame as built, for the strength analysis
  const pipe = (pts, seg = 12, Dm = D) => {          // Dm: a member of another size (25 mm rear pipes on a 32 mm frame)
    members.push(pts.map(p => p.slice())); memberD.push(Dm);
    for (let i = 0; i < pts.length - 1; i++) { const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1], pts[i + 1][2] - pts[i][2]); steelM += l; steelKg += l*kgOf(Dm); }
    return pts.length === 2 ? rod(frame, pts[0], pts[1], Dm/2, mat.steel, seg) : tube(frame, pts, Dm/2, mat.steel, false, seg);
  };
  const footPlate = (p, more) => {                   // more: { base: degrees, level: true } for a base taken as standing level
    supports.push(Object.assign({ p: p.slice(), kind: 'deck' }, more));
    const plate = put(frame, new T.CylinderGeometry(.062, .068, .012, 22), mat.steel); plate.position.set(p[0], p[1] + .006, p[2]);
    const socket = put(frame, new T.CylinderGeometry(((more && more.size) || D)/2 + .006, ((more && more.size) || D)/2 + .009, .06, 18), mat.steel); socket.position.set(p[0], p[1] + .035, p[2]);
  };

  // main hoop, or two straight fore pipes on the 'straight' designs
  const A = rearStrut(d, count, orient), straight = !!A.straight, rawPanels = panelLayout(d, count, orient);
  const depth = Math.max(...rawPanels.map(q => q[0])) - Math.min(...rawPanels.map(q => q[1]));
  let H = d.hoop, shift = 0;
  const foreStraight = !!d.foreStraight, LY = straight || foreStraight ? pipeLayout(d, count, D, orient, o) : null;
  if (LY) { shift = LY.shift; H = Object.assign({}, d.hoop, { topX: LY.foreTop, topY: LY.topY }); }
  const fy = standY(H.footX, H.footHalf), yS = H.topY - H.bend;
  const onHoop = y => lerp(H.footX, H.topX, (y - fy)/(H.topY - fy));
  const side = s => {
    const pts = [[H.footX, fy, s*H.footHalf]];
    for (let i = 1; i <= 5; i++) { const f = i/5, y = lerp(fy, yS, f); pts.push([onHoop(y), y, s*lerp(H.footHalf, H.half, f)]); }
    for (let i = 1; i <= 8; i++) { const a = i/8*Math.PI/2, y = yS + H.bend*Math.sin(a); pts.push([onHoop(y), y, s*(H.half - H.bend + H.bend*Math.cos(a))]); }
    return pts;
  };
  if (!straight && !foreStraight) pipe([...side(-1), [H.topX, H.topY, 0], ...side(1).reverse()], 14);
  const hoopYAt = z => { const o = Math.abs(z) - (H.half - H.bend); return o <= 0 ? H.topY : yS + Math.sqrt(Math.max(0, H.bend*H.bend - o*o)); };

  // carrier rails rest on the hoop and run under the panel edges, closed by two cross tubes
  const panels = rawPanels.map(q => [q[0] + shift, q[1] + shift, q[2], q[3]]), yRail = H.topY + D, panelY = yRail + D/2 + AC.panel.thick/2;
  const fwd = Math.max(...panels.map(q => q[0])), aft = Math.min(...panels.map(q => q[1]));
  const halfW = Math.max(...panels.flatMap(q => [Math.abs(q[2]), Math.abs(q[3])]));
  // the vertical fore pipes stand on the middle of the wide stern toe rail, outboard of the rear pipes on the transom
  const foreHalf = straight ? toeMid(H.topX) : null;
  const frameHalf = straight ? Math.max(halfW, foreHalf) : foreStraight ? Math.max(halfW, H.half) : d.foreStrut ? Math.max(halfW, H.half) : halfW,   // fore struts must land outside the bimini
     footX = rearFoot(A, 1, o.feet).f[0];
  // a chosen rear angle fixes where the pipe reaches the frame; the frame extends aft to meet it
  const strutTop = LY ? LY.rearTop : Math.min(aft, -.04);
  // a leaning fore pipe meets the side rail with a Y, which needs the rail to run on past it to the forward cross tube
  // on the vertical arch, forward stays brace the fore pipes from a base on deck (stayFoot)
  const stayOut = straight && (o.braces || []).some(k => k.startsWith('stays')) ? stayFoot(H.topX, yRail) : null;
  // and where a panel-edge rail runs just inboard of the fore pipes, it does the side rail's work: the fore pipes meet a cross tube over them instead
  const noSide = straight && panels.some(q => [q[2], q[3]].some(z => Math.abs(z) < foreHalf && foreHalf - Math.abs(z) < .15));
  const overFore = stayOut || noSide;
  // (with stays, panels may overhang that cross tube by up to 15 cm rather than have a second cross tube right beside it)
  const railFwd = Math.max(fwd, foreStraight ? H.topX + AC.crossLead : straight ? H.topX : H.topX + .01) - (overFore && fwd - H.topX < .15 ? Math.max(0, fwd - H.topX) : 0);
  // the rear pipes stand inboard of the side rails (the transom is narrower than the toe rail where the fore pipes stand).
  // Under a rail they meet it with a Y, so the rails run on past them to the aft cross tube; otherwise they meet a cross tube square, whatever
  // their slope: the aft one, or on the vertical arch one under the panels where the panels reach more than 15 cm further aft
  // (a rear pipe of a smaller size than the frame is pinned on with a jaw slide instead, which needs only 'jawLead')
  const RF = AC.rearFeet.find(q => q.id === o.feet), pinnedRear = RF && RF.size && Math.abs(RF.size - D) > 1e-6;
  const railAft = A.onRail ? Math.min(aft, strutTop - (pinnedRear ? AC.jawLead : AC.crossLead)) : straight && aft > strutTop - .15 ? strutTop : Math.min(aft, strutTop);
  // each rail runs under the panels it carries; the outer pair also ties the hoop to the struts
  const rails = [];
  panels.forEach(([f, a, z0, z1]) => [z0, z1].forEach(z => {
    const r = rails.find(q => Math.abs(q.z - z) < .06);
    if (r) { r.z = (r.z*r.n + z)/(r.n + 1); r.n++; r.f = Math.max(r.f, f); r.a = Math.min(r.a, a); } else rails.push({ z, n: 1, f, a });
  }));
  if (straight && !noSide || foreStraight) [1, -1].forEach(k => {                // side rails directly above the fore (and rear) pipes
    const z = k*(straight ? foreHalf : H.half), r = rails.find(q => Math.abs(q.z - z) < .06);
    if (r) { r.frame = true; r.z = z; } else rails.push({ z, n: 1, f: railFwd, a: railAft, frame: true });   // the side rail sits right over the pipes
  });
  const own = ownMids(d, count, orient), mids = own && o.mids && o.mids !== own ? o.mids : null;   // a chosen number of inner pipes instead of one under each panel edge
  if (mids) {
    for (let i = rails.length - 1; i >= 0; i--) if (!rails[i].frame && Math.abs(rails[i].z) < halfW - .06) rails.splice(i, 1);
    const w = Math.min(...rails.map(r => Math.abs(r.z)));
    for (let i = 1; i <= mids; i++) rails.push({ z: -w + 2*w*i/(mids + 1), n: 1, f: fwd, a: aft });
  }
  // cross tubes; every rail runs from one to another, so no tube under the panels ends in mid-air
  const foreFoot = foreStraight ? { x: LY.foreFoot, topX: LY.foreTop } : null;
  const crossAt = (straight ? [railFwd, railAft, ...(A.onRail ? [] : [strutTop]), ...(overFore ? [H.topX] : [])] : foreStraight ? [railFwd, railAft] : [railFwd, railAft, ...(halfW > H.half - .02 ? [H.topX] : [])])
    .filter((x, i, l) => l.findIndex(q => Math.abs(q - x) < 1e-6) === i);
  rails.forEach(r => {
    const outer = r.frame || Math.abs(Math.abs(r.z) - halfW) < .001;
    const ahead = crossAt.filter(x => x >= r.f - 1e-6), behind = crossAt.filter(x => x <= r.a + 1e-6);   // panels may overhang the end cross tubes a little
    const f = r.frame && stayOut ? H.topX : outer ? railFwd : ahead.length ? Math.min(...ahead) : Math.max(...crossAt), a = outer ? railAft : behind.length ? Math.max(...behind) : Math.min(...crossAt);
    pipe([[f, yRail, r.z], [a, yRail, r.z]]); r.from = f; r.to = a;
    if (!straight && !foreStraight && H.topX <= f && H.topX >= a && Math.abs(r.z) <= H.half) { const y = hoopYAt(r.z); pipe([[onHoop(y), y, r.z], [H.topX, yRail, r.z]], 10); }  // saddle on the hoop
  });
  // panels wider than the hoop get a third cross tube resting on it
  // with stays the side rails start at the stays' cross tube, so a cross tube forward of it spans only the panels' rails
  // on the vertical arch each cross tube is as wide as the rails it carries, and the one over the fore pipes reaches them (and the stays)
  const crossHalf = x => {
    if (!straight) return frameHalf;
    const w = Math.max(.1, ...rails.filter(r => x >= Math.min(r.from, r.to) - 1e-6 && x <= Math.max(r.from, r.to) + 1e-6).map(r => Math.abs(r.z)));
    return Math.abs(x - H.topX) < 1e-6 ? Math.max(w, foreHalf) : w;
  };
  crossAt.forEach(x => { const w = crossHalf(x); pipe([[x, yRail, -w], [x, yRail, w]]); });

  [1, -1].forEach(s => {
    // rear pipe from the transom, outside the pushpit, in a fore-and-aft plane up to a cross tube of the frame, which it meets square
    const tz = s*A.footHalf, RF = rearFoot(A, s, o.feet), f = RF.f, rD = (RF.F && RF.F.size) || D;
    const strutEnd = [strutTop, yRail, tz];
    pipe([f, strutEnd], 12, rD); legs.push({ kind: 'rear', s, base: f, top: strutEnd, D: rD });
    if (s === 1) rear = { foot: f, top: strutEnd };
    if (RF.standoff) {                                 // welded: a short stand-off pipe from a plate on the transom
      pipe([RF.at, f], 10); supports.push({ p: RF.at.slice(), kind: 'transom' });
      const plate = put(frame, new T.CylinderGeometry(.055, .055, .01, 22), mat.steel); plate.rotation.z = Math.PI/2; plate.position.set(RF.at[0] - .004, A.footY, tz);
    } else supports.push({ p: f.slice(), kind: RF.kind, normal: RF.normal, base: RF.F.base, flat: !RF.wedge, wedge: !!RF.wedge, at: RF.at });
    if (straight) {
      const fz = s*foreHalf, base = [H.topX, toeRailTop(H.topX), fz];   // on the toe rail
      pipe([base, [H.topX, yRail, fz]]); footPlate(base); foreLength = yRail - base[1]; legs.push({ kind: 'fore', s, base, top: [H.topX, yRail, fz] });
    } else if (foreStraight) {
      // straight fore pipe from the toe rail up to the frame, leaning aft at the chosen angle to the frame
      const base = [foreFoot.x, toeRailTop(foreFoot.x), s*toeMid(foreFoot.x)], top = [foreFoot.topX, yRail, s*H.half];
      pipe([base, top]); footPlate(base); legs.push({ kind: 'fore', s, base, top });
      if (s === 1) { fore = { foot: base, top }; foreLength = Math.hypot(top[0] - base[0], top[1] - base[1], top[2] - base[2]); }
    } else footPlate([H.footX, fy, s*H.footHalf]);
    if (d.foreStrut) {
      const q = d.foreStrut, b = [q.footX, standY(q.footX, q.footHalf), s*q.footHalf];
      pipe([b, [railFwd, yRail, s*Math.min(frameHalf, H.half)]]); footPlate(b);   // stays inboard of the lifelines
    }
  });
  // optional supporting pipes on the straight-piped designs (46-arch-strength.js)
  if ((straight || foreStraight) && o.braces && o.braces.length) {
    const before = steelM;
    archBraces({ list: o.braces, pipe, footPlate, toPushpit: (p, rail) => supports.push({ p: p.slice(), kind: 'pushpit', rail, railSize: Math.round(SPEC.rails.pushpit.tube*1000) }), legs, yRail, railFwd, railAft, frameHalf, crossAt, rails, stayOut, foreX: H.topX });
    braceM = steelM - before;
  }
  // which supporting pipes this design can take at all: a dry run of each, so the page can grey out the ones that would add nothing
  // (with the other supports chosen, since they take room on the pipes: a choice that would add nothing beside them greys out too)
  const braceOK = (straight || foreStraight) ? ST.braceNames.map(q => q[0]).filter(id => {
    const noop = () => {}, count = list => { let n = 0;
      archBraces({ list, pipe: () => { n++; }, footPlate: noop, toPushpit: noop, legs, yRail, railFwd, railAft, frameHalf, crossAt, rails, stayOut: straight ? stayFoot(H.topX, yRail) : null, foreX: H.topX });
      return n; };
    const others = (o.braces || []).filter(k => k !== id && braceGroup(k) !== braceGroup(id));
    return count([...others, id]) > count(others);
  }) : [];

  // panels in anodised aluminium frames
  panels.forEach(([f, a, z0, z1]) => {
    const len = f - a, w = z1 - z0, xc = (f + a)/2, zc = (z0 + z1)/2;
    box(frame, [xc, panelY, zc], [len, AC.panel.thick, w], mat.alu);
    const face = put(frame, new T.PlaneGeometry(len - .03, w - .03), len >= w ? mat.cell : mat.cellAcross, false);
    face.rotation.x = -Math.PI/2; face.position.set(xc, panelY + AC.panel.thick/2 + .001, zc);
  });

  // ensign under the panels; nothing stands above them [M owner 2026-12-14: no antenna on the arch]
  ensign(extras, AC.ensign.base, AC.ensign.tip);
  return { d, group, frame, count, D, rear, fore, foreLength, foreX: H.topX, uncovered: Math.max(0, railFwd - railAft - depth), area: count*AC.panel.length*AC.panel.width, steelKg, steelM,
    braceKg: braceM*kgOf(D), members, memberD, mids, midCount: mids || own, feet: o.feet || null, supports, panels, yRail, railFwd, railAft, frameHalf, braces: o.braces || [], braceOK };
}

/* ---------- Measurements ----------
   Every surface is sampled about every 8 mm, because long tubes and panels have vertices only at their ends. */
const SAMPLE = .008, CELL = .05;
function surfacePoints(root, skip, keep) {
  boat.updateMatrixWorld(true);
  const out = [], seen = new Set(), a = new V3(), b = new V3(), c = new V3(), ox = boat.position.x, oy = boat.position.y;
  root.traverse(m => {
    if (!m.isMesh || (skip && skip(m))) return;
    const p = m.geometry.attributes.position, ix = m.geometry.index, n = ix ? ix.count : p.count;
    for (let t = 0; t < n; t += 3) {
      a.fromBufferAttribute(p, ix ? ix.getX(t) : t).applyMatrix4(m.matrixWorld);
      b.fromBufferAttribute(p, ix ? ix.getX(t + 1) : t + 1).applyMatrix4(m.matrixWorld);
      c.fromBufferAttribute(p, ix ? ix.getX(t + 2) : t + 2).applyMatrix4(m.matrixWorld);
      const k = Math.max(1, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a))/SAMPLE));
      for (let i = 0; i <= k; i++) for (let j = 0; j <= k - i; j++) {
        const u = i/k, v = j/k, w = 1 - u - v, x = a.x*w + b.x*u + c.x*v - ox, y = a.y*w + b.y*u + c.y*v - oy, z = a.z*w + b.z*u + c.z*v;
        if (keep && !keep(x, y, z)) continue;
        const key = Math.round(x/.004) + 4096 + (Math.round(y/.004) + 4096)*8192 + (Math.round(z/.004) + 4096)*67108864;   // tubes share many edges
        if (!seen.has(key)) { seen.add(key); out.push(x, y, z); }
      }
    }
  });
  return out;
}
function toCells(pts) {
  const cells = new Map();
  for (let i = 0; i < pts.length; i += 3) {
    const a = Math.floor(pts[i]/CELL), b = Math.floor(pts[i + 1]/CELL), d = Math.floor(pts[i + 2]/CELL), key = (a + 512) + (b + 512)*1024 + (d + 512)*1048576;
    let q = cells.get(key);
    if (!q) cells.set(key, q = { x: (a + .5)*CELL, y: (b + .5)*CELL, z: (d + .5)*CELL, at: [] });
    q.at.push(i);
  }
  return [...cells.values()];
}
/* Smallest distance between two sampled surfaces; whole cells that cannot beat the best so far are skipped. */
function surfaceGap(pa, ca, pb, cb) {
  const diag = CELL*Math.sqrt(3), pairs = []; let seed = Infinity;
  for (const p of ca) for (const q of cb) { const dx = p.x - q.x, dy = p.y - q.y, dz = p.z - q.z, e = dx*dx + dy*dy + dz*dz; if (e < seed) seed = e; }
  const reach = Math.sqrt(seed) + 2*diag;
  for (const p of ca) for (const q of cb) { const dx = p.x - q.x, dy = p.y - q.y, dz = p.z - q.z, e = dx*dx + dy*dy + dz*dz; if (e <= reach*reach) pairs.push([e, p, q]); }
  pairs.sort((u, v) => u[0] - v[0]);
  let best = Math.sqrt(seed) + diag;
  for (const [e, p, q] of pairs) {
    if (Math.sqrt(e) - diag >= best) break;                          // pairs are closest-first, so none of the rest can win
    for (const i of p.at) for (const j of q.at) {
      const ex = pa[i] - pb[j], ey = pa[i + 1] - pb[j + 1], ez = pa[i + 2] - pb[j + 2], d = ex*ex + ey*ey + ez*ez;
      if (d < best*best) best = Math.sqrt(d);
    }
  }
  return best;
}
let obstacles = null;
function ensureObstacles() {
  if (obstacles) return obstacles;
  const near = (x, y) => x < 2.6 && y > 1.1 && y < 3.7;
  const notRail = m => { for (let q = m; q; q = q.parent) if (q === G.asBuilt || q === G.sidePanels) return true; return false; };
  const canvas = surfacePoints(G.canvas, null, near), rails = surfacePoints(G.rails, notRail, near), pushpit = [];
  for (let i = 0; i < rails.length; i += 3) if (rails[i] < PP.foot[0] + .03) pushpit.push(rails[i], rails[i + 1], rails[i + 2]);
  return obstacles = { canvas, rails, pushpit, canvasCells: toCells(canvas), railCells: toCells(rails), pushpitCells: toCells(pushpit) };
}
const toeRailTop = x => sheerY(clamp(x, 0, L)) + SPEC.deck.toeRail.height;
const railTopY = toeRailTop(0);                                    // top of the stern toe rail, at the transom
function measureArch(b) {
  if (b.report) return b.report;
  ensureObstacles();
  const pts = surfacePoints(b.frame), clear = [];                    // clear = above the deck sockets
  const R = SPEC.rig, B = R.boom, reach = B.fwd - B.aft;
  const s0 = [R.backstay[0], R.backstay[1]], ax = R.backstayTop[0] - s0[0], ay = R.backstayTop[1] - s0[1], ll = ax*ax + ay*ay;
  let past = -9, stay = 9, boom = 9, under = 9, underX = 0, top = -9, minX = 9, maxX = -9, minZ = 9, maxZ = -9;
  for (let i = 0; i < pts.length; i += 3) {
    const x = pts[i], y = pts[i + 1], z = pts[i + 2];
    top = Math.max(top, y); minX = Math.min(minX, x); maxX = Math.max(maxX, x); minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z);
    if (y <= 1.21) continue;
    clear.push(x, y, z);
    past = Math.max(past, Math.abs(z) - halfB(Math.max(x, 0)));
    const t = clamp(((x - s0[0])*ax + (y - s0[1])*ay)/ll, 0, 1);
    stay = Math.min(stay, Math.hypot(x - (s0[0] + ax*t), y - (s0[1] + ay*t), z));
    boom = Math.min(boom, Math.hypot(Math.max(0, Math.hypot(x - B.fwd, z) - reach), Math.max(0, Math.abs(y - B.y) - B.h/2)));   // full swing
    if (Math.abs(z) < .45 && y < under) { under = y; underX = x; }                // underside of the frame, clear of the legs
  }
  const cells = toCells(clear), panelKg = b.count*AC.panel.kg, rear = Object.assign(rearAngles(b.rear), { foreLength: b.fore ? 0 : b.foreLength, foreX: b.foreX, uncovered: b.uncovered }), fore = b.fore && foreAngles(b.fore);
  b.clear = clear; b.cells = cells;
  return b.report = {
    panelTopAboveWater: top - HS.floatSink, panelTopAboveRail: top - railTopY, railHeadroom: under - toeRailTop(underX), platformHeadroom: under - SPEC.platform.y,
    width: maxZ - minZ, length: maxX - minX, overhang: Math.max(0, -minX), lengthWithArch: L + Math.max(0, -minX), pastHull: Math.max(0, past),
    panels: b.count, watts: b.count*AC.panel.watts, panelArea: b.area, pipeMm: b.D*1000, steelM: b.steelM, steelKg: b.steelKg, panelKg, totalKg: b.steelKg + panelKg,
    rear, fore, backstayGap: stay - .0045, railGap: surfaceGap(clear, cells, obstacles.rails, obstacles.railCells),
    canvasGap: surfaceGap(clear, cells, obstacles.canvas, obstacles.canvasCells), boomGap: boom, strength: archStrength(b),
  };
}

/* Rear pipe angles, from its real end points and the transom surface at its foot. */
function rearAngles({ foot, top }) {
  const deg = v => v*180/Math.PI, dx = top[0] - foot[0], dy = top[1] - foot[1], dz = top[2] - foot[2], len = Math.hypot(dx, dy, dz);
  const k = HS.transomRake, c = HS.transomCurve, side = Math.hypot(dx, dy), ul = Math.hypot(k, 1);
  const n = [1, k, -2*c*foot[2]], nl = Math.hypot(...n);
  return {
    foot, top, length: len,
    topForward: deg(Math.atan2(Math.abs(dy), Math.abs(dx))),
    transomSide: deg(Math.acos(clamp((dx*-k + dy)/(side*ul), -1, 1))),
    transomTrue: deg(Math.asin(clamp(Math.abs(dx*n[0] + dy*n[1] + dz*n[2])/(len*nl), 0, 1))),
    transomCurve: deg(Math.atan(2*c*Math.abs(foot[2]))),
    sideways: deg(Math.atan2(Math.abs(dz), Math.abs(dx))),
    fromVertical: deg(Math.atan2(Math.abs(dx), Math.abs(dy))),
  };
}
const stayXAt = y => { const R = SPEC.rig; return R.backstay[0] + (y - R.backstay[1])*(R.backstayTop[0] - R.backstay[0])/(R.backstayTop[1] - R.backstay[1]); };
/* Fore pipe angles: to the top frame, and to the toe rail it stands on, both measured in side view. */
function foreAngles({ foot, top }) {
  const deg = v => v*180/Math.PI, dx = top[0] - foot[0], dy = top[1] - foot[1], dz = top[2] - foot[2];
  const slope = Math.atan2(sheerY(foot[0] + .05) - sheerY(foot[0] - .05), .1), pipe = Math.atan2(dy, -dx);   // pipe rises aft
  return {
    foot, top, length: Math.hypot(dx, dy, dz),
    topAft: deg(Math.atan2(Math.abs(dy), Math.abs(dx))),          // between the pipe and the frame running aft
    deckAft: deg(pipe + slope),                                    // between the pipe and the deck running aft
    sideways: deg(Math.atan2(Math.abs(dz), Math.hypot(dx, dy))),
    footX: foot[0],
  };
}
/* True-scale side view of the rear pipe, bow to the right. */
function angleDiagram(a) {
  const W = 286, H = 200, k0 = HS.transomRake, [fx, fy] = a.foot, [tx, ty] = a.top;
  const x0 = Math.min(fx, tx) - .08, x1 = Math.max(fx, tx) + .46, y0 = fy - .13, y1 = ty + .1, s = Math.min((W - 12)/(x1 - x0), (H - 12)/(y1 - y0));
  const ox = (W - (x1 - x0)*s)/2, X = x => +(ox + (x - x0)*s).toFixed(1), Y = y => +(H - 6 - (y - y0)*s).toFixed(1);
  const tr = y => transomX(y, a.foot[2]);
  const arc = (cx, cy, u, v, r) => {
    const su = [u[0], -u[1]], sv = [v[0], -v[1]], sweep = su[0]*sv[1] - su[1]*sv[0] > 0 ? 1 : 0;
    return `M${(cx + su[0]*r).toFixed(1)} ${(cy + su[1]*r).toFixed(1)}A${r} ${r} 0 0 ${sweep} ${(cx + sv[0]*r).toFixed(1)} ${(cy + sv[1]*r).toFixed(1)}`;
  };
  const unit = (p, q) => { const l = Math.hypot(p, q); return [p/l, q/l]; };
  const down = unit(fx - tx, fy - ty), up = unit(tx - fx, ty - fy), face = unit(-k0, 1), fwd = [1, 0];
  const mid = (u, v) => unit(u[0] + v[0], u[1] + v[1]), tm = mid(fwd, down), fm = mid(face, up);
  const cx = X(tx), cy = Y(ty), bx = X(fx), by = Y(fy), yTop = Math.min(ty, sheerY(0));
  const label = `Side view of the rear pipe. ${num(a.topForward, 1)} degrees at the top frame and ${num(a.transomSide, 1)} degrees at the transom.`;
  return `<svg class="angle-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${label}">
    <line class="d-hull" x1="${X(tr(fy - .12))}" y1="${Y(fy - .12)}" x2="${X(tr(yTop))}" y2="${Y(yTop)}"/>
    <line class="d-frame" x1="${cx}" y1="${cy}" x2="${X(Math.min(x1, tx + .55))}" y2="${cy}"/>
    <line class="d-ref" x1="${bx}" y1="${by}" x2="${(bx + face[0]*62).toFixed(1)}" y2="${(by - face[1]*62).toFixed(1)}"/>
    <line class="d-stub" x1="${X(tr(fy))}" y1="${by}" x2="${bx}" y2="${by}"/>
    <line class="d-pipe" x1="${bx}" y1="${by}" x2="${cx}" y2="${cy}"/>
    <path class="d-arc" d="${arc(cx, cy, fwd, down, 30)}"/><path class="d-arc" d="${arc(bx, by, face, up, 50)}"/>
    <line class="d-lead" x1="${(bx + fm[0]*50).toFixed(1)}" y1="${(by - fm[1]*50).toFixed(1)}" x2="${(bx + 29).toFixed(1)}" y2="${(by - 46).toFixed(1)}"/>
    <text class="d-val" x="${(cx + tm[0]*40 + 4).toFixed(1)}" y="${(cy - tm[1]*40 + 4).toFixed(1)}">${num(a.topForward, 1)}°</text>
    <text class="d-val" x="${(bx + 32).toFixed(1)}" y="${(by - 42).toFixed(1)}">${num(a.transomSide, 1)}°</text>
    <text class="d-tag" x="${X(Math.min(x1, tx + .55))}" y="${cy - 6}" text-anchor="end">Panel frame</text>
    <text class="d-tag" x="${(X(tr(fy)) + 7).toFixed(1)}" y="${(by + 13).toFixed(1)}">Transom</text>
    <text class="d-tag" x="${(cx - 5).toFixed(1)}" y="${(cy + (by - cy)*.55).toFixed(1)}" text-anchor="end">Rear pipe</text>
  </svg>`;
}

/* ---------- Panels hung along the lifelines ---------- */
G.sidePanels = new T.Group(); G.rails.add(G.sidePanels);
/* Panels hinged on their top edge, tilted out by tilt degrees, held by telescopic stays (S.stays). Returns stay lengths for the report. */
function buildSidePanels(count, tilt = 0, stayId = 'long') {
  const R = SPEC.rails, Q = R.pushpit, S = AC.sidePanels, { length: P, width: W, thick } = AC.panel, group = new T.Group();
  const stay = S.stays.find(q => q.id === stayId) || S.stays[0], stays = [];
  group.visible = false; G.sidePanels.add(group);
  [1, -1].forEach(s => {
    // the lifeline span from the pushpit to the next stanchion, the same line the wires follow
    const xB = R.stanchions[0], zB = s*(deckHalf(xB) - R.inset), yB = deckY(xB, zB);
    const wire = h => { const k = h/R.height; return [PP.leg(s, k), [xB, lerp(yB, yB + R.height, k), zB*.985]]; };
    const [A, B] = wire(R.wires[1]), [A2, B2] = wire(R.wires[0]);
    const a = new V3(B[0] - A[0], B[1] - A[1], B[2] - A[2]), span = a.length(); a.normalize();
    const out = new V3().crossVectors(a, new V3(0, 1, 0)).normalize(); if (out.z*s < 0) out.negate();
    const up = new V3().crossVectors(out, a).normalize(); if (up.y < 0) up.negate();
    // tilted out about the hinge (the panel's top edge): down along the panel, and the face the cells look out of
    const th = tilt*Math.PI/180, dn = up.clone().multiplyScalar(-Math.cos(th)).addScaledVector(out, Math.sin(th)), nrm = out.clone().multiplyScalar(Math.cos(th)).addScaledVector(up, Math.sin(th));
    const upT = dn.clone().negate(), q = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(a, upT, new V3().crossVectors(a, upT)));
    const H0 = new V3(...A).addScaledVector(out, S.standoff).addScaledVector(up, S.topAboveWire);   // the hinge line, at the panels' top edge
    const at = (e, down, back = 0) => H0.clone().addScaledVector(a, e).addScaledVector(dn, down).addScaledVector(nrm, -back);
    const clip = m => { m.userData.clip = true; return m; };
    // the hinge tube at stanchion-top height, from the pushpit leg to the stanchion, with a hinge leaf up to the hinge line at each panel end
    const [T0, T1] = wire(R.height);
    clip(rod(group, T0, T1, S.hingeTube, mat.steel, 12));
    const tubeAt = e => new V3(...T0).lerp(new V3(...T1), Math.min(1, Math.max(0, e/span)));
    // the foremost panel ends in line with the stanchion; the others follow aft of it, wherever that takes them
    let first = 1e9, last = -1e9;
    for (let i = 0; i < count; i++) {
      const d = span - P/2 - i*(P + AC.panelGap), c = at(d, W/2);
      first = Math.min(first, d - P/2); last = Math.max(last, d + P/2);
      const body = put(group, new T.BoxGeometry(P, W, thick), mat.alu); body.quaternion.copy(q); body.position.copy(c);
      const face = put(group, new T.PlaneGeometry(P - .03, W - .03), mat.cell, false); face.quaternion.copy(q); face.position.copy(c).addScaledVector(nrm, thick/2 + .001);
      [-.38, .38].forEach(k => {                                       // hinges: a leaf from the tube to the hinge line, and the knuckle
        const e = Math.min(span - .03, Math.max(.03, d + k*P)), h = at(e, 0);
        clip(rod(group, tubeAt(e).toArray(), h.toArray(), .006, mat.steel, 8));
        clip(rod(group, h.clone().addScaledVector(a, -.04).toArray(), h.clone().addScaledVector(a, .04).toArray(), .008, mat.steel, 10));
      });
    }
    // two aluminium bars across the backs, joining the panels on this side so they tilt as one
    if (count > 1) S.bars.forEach(k => clip(rod(group, at(first + .02, k, thick/2 + .012).toArray(), at(last - .02, k, thick/2 + .012).toArray(), .012, mat.alu, 4)));
    // the stays: one at the stanchion, one at the pushpit leg, each in the plane across the boat through its base
        const legK = h => h/R.height, eyeOf = e => at(e, stay.eye, thick/2 + S.eyeBack);
    const hingeH = R.wires[1] + S.topAboveWire, baseH = hingeH - stay.baseDrop;   // heights above the deck at the post
    const bases = [new V3(xB, lerp(yB, yB + R.height, baseH/R.height), zB*.985), new V3(...PP.leg(s, legK(baseH)))];
    bases.forEach((b0, j) => {
      const b = b0.clone().addScaledVector(out, S.basePad), e0 = b.clone().sub(new V3(...A)).dot(a), e = Math.min(last - .03, Math.max(first + .03, e0));
      if (Math.abs(e - e0) > .2) { if (s === 1) stays.push({ at: j ? 'pushpit leg' : 'stanchion', missing: true }); return; }   // no panel end at this post
      const eye = eyeOf(e), L = b.distanceTo(eye), dir = eye.clone().sub(b).normalize(), outer = Math.min(L - .02, (stay.max + .02)/2);
      clip(box(group, b0.toArray(), [.05, .05, .05], mat.steel));                                  // clamp on the post
      clip(rod(group, b.toArray(), b.clone().addScaledVector(dir, outer).toArray(), .008, mat.steel, 10));
      clip(rod(group, b.clone().addScaledVector(dir, outer - .02).toArray(), eye.toArray(), .006, mat.steel, 10));
      clip(rod(group, b.clone().addScaledVector(dir, outer).toArray(), b.clone().addScaledVector(dir, outer).addScaledVector(nrm.clone().cross(a).normalize(), .03).toArray(), .009, mat.dark, 8));  // knob
      if (s === 1) {                                      // lengths over the whole swing, for the report
        const sweep = S.tilts.length ? Array.from({ length: 91 }, (_, k) => {
          const t = k*Math.PI/180, d2 = up.clone().multiplyScalar(-Math.cos(t)).addScaledVector(out, Math.sin(t)), n2 = out.clone().multiplyScalar(Math.cos(t)).addScaledVector(up, Math.sin(t));
          const ey = H0.clone().addScaledVector(a, e).addScaledVector(d2, stay.eye).addScaledVector(n2, -(thick/2 + S.eyeBack)), Lk = b.distanceTo(ey);
          const h = H0.clone().addScaledVector(a, e), arm = ey.clone().sub(b).cross(h.clone().sub(b)).dot(a)/Lk;   // lever about the hinge
          return { L: Lk, arm: Math.abs(arm) };
        }) : [];
        stays.push({ at: j ? 'pushpit leg' : 'stanchion', skew: Math.abs(e - e0), L, min: Math.min(...sweep.map(z => z.L)), max: Math.max(...sweep.map(z => z.L)), arm: sweep[tilt].arm, armMin: Math.min(...sweep.slice(15).map(z => z.arm)) });
      }
    });
  });
  return { group, count, tilt, stay, stays, gaps: {} };
}
function measureSides(sb, b) {
  const key = b ? b.key : 'none';
  if (sb.gaps[key]) return sb.gaps[key];
  ensureObstacles();
  if (!sb.pts) {
    sb.pts = surfacePoints(sb.group, m => m.userData.clip); sb.cells = toCells(sb.pts);
    let toe = 9, past = -9;
    for (let i = 0; i < sb.pts.length; i += 3) {
      const x = sb.pts[i], y = sb.pts[i + 1], z = sb.pts[i + 2];
      toe = Math.min(toe, y - (sheerY(x) + SPEC.deck.toeRail.height)); past = Math.max(past, Math.abs(z) - halfB(x));
    }
    sb.toeGap = toe; sb.pastHull = Math.max(0, past);
    sb.pushpitGap = surfaceGap(sb.pts, sb.cells, obstacles.pushpit, obstacles.pushpitCells);
    sb.wireGap = surfaceGap(sb.pts, sb.cells, obstacles.rails, obstacles.railCells);
  }
  return sb.gaps[key] = {
    perSide: sb.count, panels: sb.count*2, watts: sb.count*2*AC.panel.watts, tilt: sb.tilt, stay: sb.stay, stays: sb.stays,
    toeGap: sb.toeGap, pushpitGap: sb.pushpitGap, wireGap: sb.wireGap, pastHull: sb.pastHull,
    archGap: b ? surfaceGap(sb.pts, sb.cells, b.clear, b.cells) : null,
  };
}

/* ---------- Selection and page panel ---------- */
const archBuilt = {}, sideBuilt = {};
let looseSide = null, quickSide = null, lastSideQ = null;
function disposeSide(sb) { G.sidePanels.remove(sb.group); sb.group.traverse(m => { if (m.geometry) m.geometry.dispose(); }); }
function dropQuickSide() { if (quickSide) { disposeSide(quickSide); quickSide = null; } }
/* While dragging or playing: rebuild only the lifeline panels at this tilt and update the stay rows; the clearances are measured when it stops. */
function quickTilt(t) {
  const n = archState.sides; if (!n) return;
  archState.tilt = t; dropQuickSide();
  Object.values(sideBuilt).forEach(b => { b.group.visible = false; }); if (looseSide) looseSide.group.visible = false;
  quickSide = buildSidePanels(n, t, archState.stay); quickSide.group.visible = true;
  document.getElementById('archTiltOut').textContent = `${t}°`;
  if (lastSideQ) renderArchStats(currentBuilt ? measureArch(currentBuilt) : null, Object.assign({}, lastSideQ, { tilt: t, stays: quickSide.stays, moving: true }));
  archKick();
}
const archHooks = [], archHash0 = typeof location !== 'undefined' ? location.hash : '';   // add-ons (fittings) follow every change; the link as first opened
// the arch the page opens with: the owner's choice [M owner 2026-12-14] (built from fittings, 50-fit-arch.js)
const archState = { mids: null, tilt: 0, stay: 'long', design: AC.designs[0].id, panels: 4, pipe: AC.pipes[1], orient: 'across', sides: 2, rear: 60, height: 'middle', fore: AC.foreAngles[0], edge: 'fore', braces: ['aftDiag', 'stays45', 'pushpit', 'rungs3'], stress: 'off', feet: null };
let fillEdges = () => {}, edgeList = '', currentArch = 'none', lastArch = AC.designs[0].id, currentBuilt = null, currentSide = null, archKick = () => {};
const archById = id => AC.designs.find(d => d.id === id || d.alias === id);
const num = (v, n) => v.toLocaleString('en-GB', { minimumFractionDigits: n, maximumFractionDigits: n });
const fmtM = v => `${num(v, 2)} m`, fmtCm = v => `${num(v*100, 0)} cm`;
const gapRow = (label, v, byDesign) => v < (byDesign ? 0 : AC.contactGap) ? [label, 'Contact', 'hit'] : [label, fmtCm(v), !byDesign && v < AC.warnGap ? 'warn' : ''];

function renderArchStats(r, q) {
  const groups = [], deg = v => `${num(v, 1)}°`;
  if (r) groups.push(
    [r.fore ? 'Rear pipe angles and lengths' : 'Pipe angles and lengths', [['Top frame, forward side', deg(r.rear.topForward)], ['Top frame, aft side', deg(180 - r.rear.topForward)], ['Transom face, side view', deg(r.rear.transomSide)],
      ['Transom face, true angle', deg(r.rear.transomTrue)], ['Transom curve at mount', deg(r.rear.transomCurve)], ['Sideways from ship’s line', deg(r.rear.sideways)], ['Rear pipe length', fmtM(r.rear.length)], ...(r.rear.foreLength ? [['Fore pipe length, vertical', fmtM(r.rear.foreLength)], ['Fore pipes forward of transom', fmtM(r.rear.foreX)], ['Frame not covered by panels', fmtCm(r.rear.uncovered)]] : [])], angleDiagram(r.rear)],
    ...(r.fore ? [['Fore pipe angles and lengths', [['Top frame, aft side', deg(r.fore.topAft)], ['Top frame, forward side', deg(180 - r.fore.topAft)], ['Toe rail, aft side', deg(r.fore.deckAft)], ['Toe rail, forward side', deg(180 - r.fore.deckAft)],
      ['Inward lean, front view', deg(r.fore.sideways)], ['Fore pipe length', fmtM(r.fore.length)], ['Fore pipe foot from transom', fmtM(r.fore.footX)]]]] : []),
    ['Height', [['Panel top above water', fmtM(r.panelTopAboveWater)], ['Panel top above toe rail', fmtM(r.panelTopAboveRail)], ['Headroom above toe rail', fmtM(r.railHeadroom)], ['Headroom above stern platform', fmtM(r.platformHeadroom)]]],
    ['Size', [['Width', fmtM(r.width)], ['Length', fmtM(r.length)], ['Overhang past transom', fmtM(r.overhang)], ['Past hull side', fmtM(r.pastHull)], ['Boat length with arch', fmtM(r.lengthWithArch)]]],
    ...(r.strength ? [[`Strength, ${num(r.strength.section.D*1000, 0)} × ${num(r.strength.section.t*1000, 1)} mm 316 stainless`, strengthRows(r.strength), stressLegend(archState.stress)]] : []),
    ['Clearance', [gapRow('Backstay', r.backstayGap), gapRow('Rails and pushpit', r.railGap), gapRow('Canvas', r.canvasGap), gapRow('Boom, full swing', r.boomGap)]]);
  if (q) groups.push(['Lifeline panels', [
    ['Panels', `${q.perSide} per side`],
    ...(q.archGap === null ? [] : [gapRow('Gap to arch', q.archGap)]),
    gapRow('Gap to pushpit', q.pushpitGap),
    gapRow('Gap to wires, stanchions', q.wireGap, true),
    gapRow('Height above toe rail', q.toeGap),
    ['Past hull side', fmtM(q.pastHull)],
  ]]);
  if (q) groups.push([`Tilt and stays, ${q.stay.name}`, [
    ['Tilt', q.tilt ? (q.tilt === 90 ? 'Level, cells up' : `${q.tilt}° out from hanging`) : 'Hanging, cells facing out'],
    ['Square to the sun when it stands', q.tilt === 90 ? 'Overhead' : q.tilt === 0 ? 'On the horizon, on this side' : `${q.tilt}° up, on this side`],
    ...(q.moving ? [['Clearances', 'Measured when the tilt stops', '']] : []),
    ...q.stays.filter(z => z.missing).map(z => [`Stay at the ${z.at}`, 'No panel end there: hang a bracket from the hinge tube', 'warn']),
    ...q.stays.filter(z => !z.missing).flatMap(z => [
      [`Stay at the ${z.at}, now`, fmtCm(z.L) + (z.skew > .02 ? `, eye ${fmtCm(z.skew)} along from the post` : ''), z.L < q.stay.min || z.L > q.stay.max ? 'hit' : ''],
      [`Stay at the ${z.at}, hanging to level`, `${fmtCm(z.min)} to ${fmtCm(z.max)}`, z.min < q.stay.min || z.max > q.stay.max ? 'hit' : '']]),
    ['Stay range', `${fmtCm(q.stay.min)} to ${fmtCm(q.stay.max)}`],
    ...(() => { const z = q.stays.find(v => !v.missing); return [['Stay leverage about the hinge, now', fmtCm(z.arm)], ['Stay leverage, worst from 15°', fmtCm(z.armMin), z.armMin < .06 ? 'warn' : ''], ['Stay load, 150 N gust on the panel', q.tilt < 10 ? 'Lash the panel when hanging' : `${num((150 + AC.panel.kg*9.81*Math.sin(q.tilt*Math.PI/180))*AC.panel.width/2/Math.max(.01, z.arm), 0)} N per stay: pin it, the knob alone slips`]]; })(),
    ]]);
  const topW = r ? r.watts : 0, sideW = q ? q.watts : 0, rows = [];
  if (r) rows.push(['Arch panels', `${r.panels} × ${AC.panel.watts} W = ${r.watts} W`]);
  if (q) rows.push(['Lifeline panels', `${q.panels} × ${AC.panel.watts} W = ${q.watts} W`]);
  if (r || q) rows.push(['Total rated power', `${topW + sideW} W`]);
  if (r) rows.push([`Pipe, ${num(r.pipeMm, 0)} mm`, `${num(r.steelM, 1)} m`], ['Arch steel weight (est.)', `${num(r.steelKg, 1)} kg`]);
  if (r) rows.push(['Arch panel weight', `${num(r.panelKg, 1)} kg`], ['Arch total weight (est.)', `${num(r.totalKg, 1)} kg`]);
  if (rows.length) groups.push(['Power and materials', rows]);
  // the radar and its mast mount stay in the weight and stability model, but are not listed here
  document.getElementById('archStats').innerHTML = groups.map(([h, list, before]) =>
    `<h2>${h}</h2>${before || ''}<dl>${list.map(([k, v, c]) => `<div><dt>${k}</dt><dd${c ? ` class="${c}"` : ''}>${v}</dd></div>`).join('')}</dl>`).join('');
}
function setArch(id, opts = {}) {
  if (opts.panels && AC.panelCounts.includes(opts.panels)) archState.panels = opts.panels;
  if (opts.pipe && AC.pipes.includes(opts.pipe)) archState.pipe = opts.pipe;
  if (opts.orient === 'across' || opts.orient === 'fore') archState.orient = opts.orient;
  if (AC.midPipes.includes(opts.mids)) archState.mids = opts.mids;
  if (AC.sidePanels.counts.includes(opts.sides)) archState.sides = opts.sides;
  if (Number.isInteger(opts.tilt) && opts.tilt >= 0 && opts.tilt <= 90) archState.tilt = opts.tilt;
  dropQuickSide();
  if (AC.sidePanels.stays.some(q => q.id === opts.stay)) archState.stay = opts.stay;
  if (AC.rearAngles.includes(opts.rear)) archState.rear = opts.rear;
  if (AC.foreAngles.includes(opts.fore)) archState.fore = opts.fore;
  if ('feet' in opts && (opts.feet === null || AC.rearFeet.some(q => q.id === opts.feet))) archState.feet = opts.feet;
  if (['off', 'avg', 'max'].includes(opts.stress)) archState.stress = opts.stress;
  if (Array.isArray(opts.braces)) archState.braces = ST.braceNames.map(q => q[0]).filter(k => opts.braces.includes(k));
  const oldHeight = { fit: 'highest', current: 'highest', higher: 'highest', lower: 'middle' }, oldMount = { edge: 'rear', free: 'fore' };
  const hId = oldHeight[opts.height] || opts.height; if (AC.archHeights.some(q => q.id === hId)) archState.height = hId;
  const eId = oldMount[opts.mount] || opts.edge; if (['fore', 'rear', 'both', 'none'].includes(eId)) archState.edge = eId;
  const d = archById(id);
  if (!d) id = 'none'; else id = d.id;
  Object.values(archBuilt).forEach(b => { b.group.visible = false; });
  Object.values(sideBuilt).forEach(b => { b.group.visible = false; });
  currentArch = id; G.asBuilt.visible = !d; currentBuilt = null;
  document.getElementById('archOptions').hidden = !d;
  // angles and panel edges on the 'straight' (vertical) and 'angled' designs
  const vertical = !!(d && d.aftStrut.straight), angled = !!(d && d.foreStraight), piped = vertical || angled;
  const feet = piped ? archState.feet : null;          // built from fittings: the rear pipes' feet set their slope
  const o = { rear: piped ? (feet ? rearSlope(d, feet, archState.pipe, archState.braces, archState.panels, archState.orient) : archState.rear) : 0, fore: angled ? archState.fore : 0, feet };
  // which pipes may meet a panel edge: an unfixed pipe always does; on the vertical arch only a 60 degree rear pipe gives a choice
  const names = { rear: 'Rear pipe', fore: 'Fore pipe', both: 'Both', none: 'Neither' };
  let edges = [];
  if (vertical && o.rear) edges = ['rear', 'fore'];
  if (angled) edges = ['rear', 'fore', 'both', 'none'].filter(e => (o.fore || e === 'fore' || e === 'both') && (o.rear || e === 'rear' || e === 'both'));
  const feasible = (e, h) => !d || !piped || pipeLayout(d, archState.panels, archState.pipe, archState.orient, Object.assign({}, o, { edge: e, height: h })).ok;
  const anyHeight = e => AC.archHeights.some(q => feasible(e, q.id));
  if (!edges.includes(archState.edge) || !anyHeight(archState.edge)) archState.edge = edges.find(anyHeight) || edges[0] || archState.edge;
  o.edge = vertical && !o.rear ? 'rear' : angled && edges.length === 1 ? edges[0] : archState.edge;
  if (!feasible(o.edge, archState.height)) archState.height = (AC.archHeights.slice().reverse().find(q => feasible(o.edge, q.id)) || {}).id || archState.height;
  o.height = archState.height;
  fillEdges(edges.length > 1 ? edges.map(e => [e, names[e]]) : []);
  o.braces = piped ? archState.braces : [];
  const own = d ? ownMids(d, archState.panels, archState.orient) : null;
  if (archState.mids === own) archState.mids = null;    // the layout's own number is no special choice: it follows the panels again
  o.mids = own ? archState.mids : null; document.getElementById('archMidWrap').hidden = !own;
  document.getElementById('archBraceWrap').hidden = !piped;
  const preset = ST.presets.find(q => q[2].length === archState.braces.length && q[2].every(k => archState.braces.includes(k)));
  document.querySelectorAll('input[name="archBracePreset"]').forEach(el => { el.checked = preset ? el.value === preset[0] : el.value === 'custom'; });
  edges.forEach(e => { const el = document.querySelector(`input[name="archEdge"][value="${e}"]`); if (el) el.disabled = !anyHeight(e); });
  AC.archHeights.forEach(q => { const el = document.querySelector(`input[name="archHeight"][value="${q.id}"]`); if (el) el.disabled = piped && !feasible(o.edge, q.id); });
  document.getElementById('archForeWrap').hidden = !angled; document.getElementById('archEdgeWrap').hidden = edges.length < 2;
  document.getElementById('archRearWrap').hidden = !piped || !!feet; document.getElementById('archHeightWrap').hidden = !piped;
  if (d) {
    lastArch = id; archState.design = id;
    const built = q => { const key = `${id}|${archState.panels}|${archState.pipe}|${archState.orient}|${q.rear}|${q.fore}|${q.edge}|${q.height}|${q.braces.join('.')}|${q.mids}|${feet}`;
      return archBuilt[key] || (archBuilt[key] = Object.assign(buildArch(d, archState.panels, archState.pipe, archState.orient, q), { key })); };
    const b = built(o);
    b.group.visible = true; currentBuilt = b;
    // supports this design cannot take are greyed out, not silently ignored. Built from fittings, some supports set the rear pipes' slope
    // (rearSlope), so a support is judged on the arch as it would be with it added
    const okFor = v => {
      if ((b.braceOK || []).includes(v)) return true;
      if (!feet) return false;
      const list = [...archState.braces.filter(k => braceGroup(k) !== braceGroup(v)), v], rear = rearSlope(d, feet, archState.pipe, list, archState.panels, archState.orient);
      return rear !== o.rear && (built(Object.assign({}, o, { rear, braces: list })).braceOK || []).includes(v);
    };
    document.querySelectorAll('input[name="archBrace"]').forEach(el => { const ok = okFor(el.value); el.disabled = !ok; el.checked = ok && archState.braces.includes(el.value); el.parentElement.title = ok ? '' : 'Not possible on this arch'; el.parentElement.style.opacity = ok ? '' : .45; });
  }
  const n = archState.sides;
  const sk = `${n}|${archState.tilt}|${archState.stay}`;
  if (looseSide) { disposeSide(looseSide); looseSide = null; }      // tilts between the steps are built once and not kept
  const keep = AC.sidePanels.tilts.includes(archState.tilt);
  currentSide = n ? (sideBuilt[sk] || (keep ? (sideBuilt[sk] = buildSidePanels(n, archState.tilt, archState.stay)) : (looseSide = buildSidePanels(n, archState.tilt, archState.stay)))) : null;
  const tr = document.getElementById('archTiltRange'); if (tr) { tr.value = archState.tilt; document.getElementById('archTiltOut').textContent = `${archState.tilt}°`; }
  document.getElementById('archTiltWrap').hidden = !n;
  if (currentSide) currentSide.group.visible = true;
  const r = currentBuilt ? measureArch(currentBuilt) : null, q = currentSide ? measureSides(currentSide, currentBuilt) : null;
  const stressOn = !!(r && r.strength && r.strength.stressMap); document.getElementById('archStressWrap').hidden = !stressOn;
  if (currentBuilt) showStress(currentBuilt, stressOn ? archState.stress : 'off');
  lastSideQ = q;
  renderArchStats(r, q);
  document.getElementById('archCurrent').textContent = d ? `${d.name}, ${n ? `${archState.panels} + ${n*2}` : archState.panels} panels` : n ? `No arch, ${n*2} panels` : 'No arch';
  document.getElementById('archNote').textContent = d ? d.note : 'The boat as she is today, with the ensign staff in its original place.';
  [['archDesign', id], ['archPanels', archState.panels], ['archOrient', archState.orient], ['archPipe', archState.pipe], ['archMids', o.mids || own], ['archSides', n], ['archTilt', archState.tilt], ['archStay', archState.stay], ['archRear', archState.rear], ['archFore', archState.fore], ['archEdge', o.edge], ['archStress', archState.stress], ['archHeight', archState.height]].forEach(([k, v]) => { const el = document.querySelector(`input[name="${k}"][value="${v}"]`); if (el) el.checked = true; });
  try { history.replaceState(null, '', (d ? `#arch=${id}&panels=${archState.panels}&layout=${archState.orient}&pipe=${Math.round(archState.pipe*1000)}${o.mids ? `&mids=${o.mids}` : ''}&rear=${archState.rear}&height=${archState.height}${angled ? `&fore=${archState.fore}` : ''}${edges.length > 1 ? `&edge=${o.edge}` : ''}${o.braces.length ? `&braces=${o.braces.join('.')}` : ''}` : '#arch=none') + `&sides=${n}${n ? `&tilt=${archState.tilt}&stay=${archState.stay}` : ''}`); } catch (e) { /* not available in some file:// contexts */ }
  archHooks.forEach(f => f(currentBuilt));
  archKick();
}
function archReport() {
  const r = currentBuilt ? measureArch(currentBuilt) : null, q = currentSide ? measureSides(currentSide, currentBuilt) : null;
  return r || q ? Object.assign({}, r, { lifeline: q }) : null;
}
function initArchUI(kick) {
  archKick = kick;
  const addRadios = (host, name, items, onPick) => items.forEach(([value, label]) => {
    const l = document.createElement('label'), i = document.createElement('input');
    i.type = 'radio'; i.name = name; i.value = value; i.addEventListener('change', () => onPick(value));
    l.append(i, document.createTextNode(label)); document.getElementById(host).append(l);
  });
  addRadios('archPick', 'archDesign', [...AC.designs.map(d => [d.id, d.name]), ['none', 'No arch']], v => setArch(v));
  addRadios('archPanelPick', 'archPanels', AC.panelCounts.map(n => [n, `${n} panels`]), v => setArch(lastArch, { panels: +v }));
  addRadios('archOrientPick', 'archOrient', [['across', 'Long side across'], ['fore', 'Long side fore-aft']], v => setArch(lastArch, { orient: v }));
  addRadios('archMidPick', 'archMids', AC.midPipes.map(n => [n, `${n} pipe${n > 1 ? 's' : ''}`]), v => setArch(lastArch, { mids: +v }));
  addRadios('archRearPick', 'archRear', AC.rearAngles.map(a => [a, a ? `${a}°` : 'Unfixed']), v => setArch(lastArch, { rear: +v }));
  addRadios('archForePick', 'archFore', AC.foreAngles.map(a => [a, a ? `${a}°` : 'At panel edge']), v => setArch(lastArch, { fore: +v }));
  addRadios('archBracePresetPick', 'archBracePreset', [...ST.presets.map(q => [q[0], q[1]]), ['custom', 'Custom']], v => { const q = ST.presets.find(p => p[0] === v); if (q) setArch(lastArch, { braces: q[2] }); });
  ST.braceNames.forEach(([v, label]) => {
    const l = document.createElement('label'), i = document.createElement('input'); i.type = 'checkbox'; i.name = 'archBrace'; i.value = v;
    i.addEventListener('change', () => {
      let list = [...document.querySelectorAll('input[name="archBrace"]:checked')].map(x => x.value);
      if (i.checked) list = list.filter(x => braceGroup(x) !== braceGroup(v) || x === v);   // one set of side rungs, one kind of stays, at a time
      setArch(lastArch, { braces: list });
    });
    l.append(i, document.createTextNode(label)); document.getElementById('archBracePick').append(l);
  });
  addRadios('archStressPick', 'archStress', [['off', 'Off'], ['avg', 'Average'], ['max', 'Worst load']], v => setArch(lastArch, { stress: v }));
  addRadios('archHeightPick', 'archHeight', AC.archHeights.map(q => [q.id, q.name]), v => setArch(lastArch, { height: v }));
  fillEdges = list => {                                 // the choices depend on which pipes have a fixed angle
    const k = list.map(q => q[0]).join(); if (k === edgeList) return; edgeList = k; document.getElementById('archEdgePick').replaceChildren();
    addRadios('archEdgePick', 'archEdge', list, v => setArch(lastArch, { edge: v }));
  };
  addRadios('archPipePick', 'archPipe', AC.pipes.map(p => [p, `${Math.round(p*1000)} mm`]), v => setArch(lastArch, { pipe: +v }));
  addRadios('archSidePick', 'archSides', AC.sidePanels.counts.map(n => [n, n ? `${n} per side` : 'None']), v => setArch(currentArch, { sides: +v }));
  addRadios('archTiltPick', 'archTilt', AC.sidePanels.tilts.map(t => [t, t === 0 ? 'Hanging' : t === 90 ? 'Level' : `${t}°`]), v => setArch(currentArch, { tilt: +v }));
  const tr = document.getElementById('archTiltRange'), play = document.getElementById('archTiltPlay');
  let anim = null;
  const stop = () => { if (anim) { cancelAnimationFrame(anim); anim = null; play.textContent = 'Play'; setArch(currentArch, { tilt: archState.tilt }); } };
  tr.addEventListener('input', () => { if (anim) { cancelAnimationFrame(anim); anim = null; play.textContent = 'Play'; } quickTilt(+tr.value); });
  tr.addEventListener('change', () => setArch(currentArch, { tilt: +tr.value }));
  play.addEventListener('click', () => {                 // hanging to level and back in about 8 s, then measured where it stops
    if (anim) return stop();
    play.textContent = 'Stop'; const t0 = performance.now(), from = archState.tilt;
    const step = now => { const k = ((now - t0)/4000 + from/90)%2, t = Math.round(90*(k < 1 ? k : 2 - k)); if (t !== archState.tilt) { tr.value = t; quickTilt(t); } anim = requestAnimationFrame(step); };
    anim = requestAnimationFrame(step);
  });
  addRadios('archStayPick', 'archStay', AC.sidePanels.stays.map(q => [q.id, q.name]), v => setArch(currentArch, { stay: v }));
  if (innerWidth <= 760) document.getElementById('archPanel').open = false;
  const h = new URLSearchParams(location.hash.slice(1)), a = h.get('arch'), sd = h.get('sides');
  setArch(a === 'none' ? 'none' : archById(a) ? a : AC.designs[0].id, { panels: +h.get('panels'), pipe: +h.get('pipe')/1000, orient: h.get('layout'), mids: +h.get('mids'), rear: h.has('rear') ? +h.get('rear') : undefined, height: h.get('height'), fore: h.has('fore') ? +h.get('fore') : undefined, mount: h.get('mount'), edge: h.get('edge'), braces: h.has('braces') ? h.get('braces').split('.') : undefined, sides: sd === null ? undefined : +sd, tilt: h.has('tilt') ? +h.get('tilt') : undefined, stay: h.get('stay') });
}
