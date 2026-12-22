/* ===== Interior, part 2b: galley, navigation station and companionway =====
   The galley is an L to port (galley.jpg). Along the hull, a counter with the gimballed cooker and oven in a recess and a drawer
   under it, and at the back of the worktop a locker with two sliding panels under a fluorescent light. The forward leg reaches in
   towards the steps: two steel sinks side by side with a chrome mixer tap behind them (brochure plan), the icebox lid outboard of
   them, and below a tall door and a column of four drawers facing aft; its inboard end is a plain panel. A thick worktop with a
   raised, rounded mahogany edge runs round both. Then the navigation station and the companionway ladder (brochure plan). */
(function galley() {
  const Gy = INT.galley, GL = INT.galleyLook, top = SOLE + Gy.height, under = top - GL.worktop;
  const fz = Gy.inner, lx = Gy.legAft, li = Gy.legInner, fwd = Gy.fwd - .005, aftX = Gy.aft;

  // the aft end of the galley: the bulkhead to the aft cabin, from the sole up to the deckhead, out to the hull
  igrid(span(-fz - .02, 1.66, 16).map(a => [[aftX - .001, SOLE, -a], [aftX - .001, intCeil(aftX, a) - .002, -a]]), intMat.wood, UV.zy);

  /* ---------- Outboard counter: the face with the cooker recess, the cooker and oven, the drawer under it ---------- */
  const [r0, r1] = GL.recess, ry0 = SOLE + .335, ry1 = under - .02, cx = (aftX + lx)/2, cy = (SOLE + under)/2;
  { const g = holder([cx, cy, fz], 0);
    iput(slabGeo(lx - aftX, under - SOLE, .018, .003, .002, [hole(r1 - r0, ry1 - ry0, .004, (r0 + r1)/2 - cx, (ry0 + ry1)/2 - cy)]), intMat.wood, g).position.z = .009; }
  { const rd = .48, rec = meterUV(new T.BoxGeometry(r1 - r0, ry1 - ry0, rd)); rec.setIndex([...rec.index.array].filter((_, j) => j < 24 || j >= 30));   // open at the front
    iput(rec, intMat.woodDim).position.set((r0 + r1)/2, (ry0 + ry1)/2, fz - rd/2 + .002); }
  // gimballed cooker with two burners and an oven under, black enamel, set back in the recess
  { const sw = .42, sh = ry1 - ry0 - .04, sd = .40, g = holder([(r0 + r1)/2, ry0 + .015 + sh/2, fz - .04], 0), ty = sh/2 - .04;
    iput(meterUV(new T.BoxGeometry(sw, sh, sd)), intMat.black, g).position.z = -sd/2;
    iput(meterUV(new T.BoxGeometry(sw - .008, .058, .012)), intMat.black, g).position.set(0, ty, .006);                  // control strip
    [-.14, -.04, .06].forEach(x => {
      iput(cached('knob', () => new T.CylinderGeometry(.015, .017, .022, 16).rotateX(Math.PI/2)), intMat.dark, g).position.set(x, ty, .022);
      iput(cached('knobRim', () => new T.TorusGeometry(.017, .0022, 6, 20)), intMat.steel, g).position.set(x, ty, .013);
    });
    iput(cached('stovePlate', () => meterUV(new T.BoxGeometry(.055, .016, .002))), intMat.chrome, g).position.set(.15, ty + .006, .013);
    const dh = sh - .085, dy = -sh/2 + dh/2 + .008;                                                                     // oven door
    iput(slabGeo(sw - .016, dh, .012, .006, .0025, [hole(sw - .075, dh - .07, .012, 0, -.01)]), intMat.steel, g).position.set(0, dy, .006);
    iput(new T.PlaneGeometry(sw - .07, dh - .065), intMat.ovenGlass, g).position.set(0, dy - .01, .003);
    [.05, -.07].forEach(y => rod(g, [-sw/2 + .05, dy + y, -.03], [sw/2 - .05, dy + y, -.03], .003, intMat.steel, 6));   // the oven shelves, seen through the glass
    const hy = dy + dh/2 - .02;
    rod(g, [-sw/2 + .035, hy, .032], [sw/2 - .035, hy, .032], .0055, intMat.chrome, 10);                               // handle bar
    [-1, 1].forEach(k => rod(g, [k*(sw/2 - .04), hy, .01], [k*(sw/2 - .04), hy, .032], .0045, intMat.chrome, 6));
    [[-.012, .04], [-sd + .02, .04]].forEach(([z, y]) => rod(g, [-sw/2 + .012, sh/2 + y, z], [sw/2 - .012, sh/2 + y, z], .004, intMat.chrome, 6));   // pan rails
    [-1, 1].forEach(k => [-.012, -sd + .02].forEach(z => rod(g, [k*(sw/2 - .012), sh/2, z], [k*(sw/2 - .012), sh/2 + .04, z], .004, intMat.chrome, 6)));
    [-1, 1].forEach(k => { const pv = iput(cached('pivot', () => meterUV(new T.BoxGeometry(.03, .045, .03))), intMat.steel, g); pv.position.set(k*(sw/2 + .012), ty, -.02); });   // gimbal pivots
  }
  drawer([(r0 + r1)/2, SOLE + .19, fz + .018], r1 - r0 - .02, .22, 0);                                                  // the drawer under the oven

  /* ---------- Forward leg: tall door and four drawers facing aft, plain inboard end ---------- */
  wall([lx, fz], [lx, li], SOLE, under);
  wall([lx, li], [fwd, li], SOLE, under);
  rblock([lx - .004, cy, li - .004], [.03, under - SOLE, .03], .012, intMat.trim);                                      // solid corner post
  door([lx, SOLE + .03 + .8/2, fz + .03 + .135], .27, .80, facing(-1, 0), { hinge: 'left' });
  { let y = SOLE + .03; [.22, .19, .17, .15].forEach(h => { drawer([lx, y + h/2, -.305], .345, h, facing(-1, 0)); y += h + .012; }); }
  // mahogany towel bar across the top of the drawers (galley.jpg)
  rail([[lx - .034, under - .035, -.46], [lx - .034, under - .035, -.15]], rrProf(.024, .02, .008));
  [-.44, -.17].forEach(z => rblock([lx - .016, under - .035, z], [.034, .018, .016], .005, intMat.trim));

  /* ---------- Worktop: one L-shaped board with a raised, rounded mahogany edge (galley.jpg) ---------- */
  const R = .06, hull = span(fwd, aftX, 14).map(x => [x, -(hin(x, top) - .004)]);
  { const pts = [[aftX, fz], [lx, fz], ...span(Math.PI, Math.PI/2, 6).map(a => [lx + R + R*Math.cos(a), li - R + R*Math.sin(a)]), [fwd, li], ...hull];
    const sh = new T.Shape(pts.map(([x, z]) => new T.Vector2(x, z))), bev = .004, S = INT.sink;
    INT.sinks.forEach(([z, h]) => sh.holes.push(hole(2*S.half + .004, 2*h + .004, .045, S.x, z)));
    const g = new T.ExtrudeGeometry(sh, { depth: GL.worktop - .008 - 2*bev, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 2, curveSegments: 4 });
    g.rotateX(Math.PI/2); g.translate(0, top - .008 - bev, 0);
    iput(turnGrain(creaseNormals(g, 50)), intMat.trim); }
  const e = .004, yR = top - .02, edge = [[aftX + .004, yR, fz + e], [lx - e - .0006, yR, fz + e], [lx - e, yR, fz + e + .0006],
    ...arc(lx + R, li - R, R + e, Math.PI, Math.PI/2, yR, 8), [fwd, yR, li + e]];
  rail(edge, rrProf(.034, .05, .015));
  // two steel bowls with a flat rim on the worktop and a drain each; the icebox lid outboard; the chrome mixer tap behind
  const S = INT.sink, flat = geo => geo.rotateX(-Math.PI/2), rimY = top - .0045;
  INT.sinks.forEach(([z, h]) => {
    const ring = (o, y, r) => [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]].flatMap(([p, q, k]) => span(k*Math.PI/2, (k + 1)*Math.PI/2, 6).map(a => [S.x + p*(S.half + o - r) + r*Math.cos(a), rimY + y, z + q*(h + o - r) + r*Math.sin(a)]));
    const rows = [ring(.013, -.003, .058), ring(.012, 0, .057), ring(.002, 0, .047), ring(-.002, -.004, .043), ring(-.007, -S.deep + .035, .04), ring(-.014, -S.deep + .01, .038), ring(-.034, -S.deep, .03), ring(-.09, -S.deep - .002, .008)];
    rows.forEach(r => r.push(r[0]));
    iput(gridGeo(rows), intMat.steel).material.side = T.DoubleSide;
    igrid([rows[7].slice(0, 15), rows[7].slice(14).reverse()].map(r => r.slice(0, 14)), intMat.steel);
    iput(cached('drain', () => flat(new T.RingGeometry(.012, .026, 24))), intMat.chrome).position.set(S.x, rimY - S.deep + .002, z);
    iput(cached('drainHole', () => flat(new T.CircleGeometry(.0125, 20))), intMat.dark).position.set(S.x, rimY - S.deep + .0022, z);
  });
  { const ix = (lx + fwd)/2 + .01, iz = -1.06; iput(flat(slabGeo(.34, .36, .012, .02, .003, [], 'x')), intMat.trim).position.set(ix, top - .005, iz);
    const h = iput(cached('hole', () => new T.CircleGeometry(INT.locker.hole, 16)), intMat.dark); h.rotation.x = -Math.PI/2; h.position.set(ix, top + .0015, iz + .13); }
  { const g = holder([fwd - .036, top - .008, (INT.sinks[0][0] + INT.sinks[0][1] + INT.sinks[1][0] - INT.sinks[1][1])/2], facing(-1, 0));
    iput(new T.CylinderGeometry(.021, .024, .04, 18), intMat.chrome, g).position.y = .02;
    const body = iput(new T.CylinderGeometry(.016, .016, .1, 16).rotateZ(Math.PI/2), intMat.chrome, g); body.position.y = .055;
    [-1, 1].forEach(k => { const hd = iput(new T.CylinderGeometry(.019, .014, .022, 4).rotateZ(Math.PI/2), intMat.chrome, g); hd.position.set(k*.06, .055, 0); });
    const p = new T.CurvePath(); p.add(new T.LineCurve3(new V3(0, .06, 0), new V3(0, .2, 0))); p.add(new T.QuadraticBezierCurve3(new V3(0, .2, 0), new V3(0, .26, 0), new V3(0, .25, .06))); p.add(new T.LineCurve3(new V3(0, .25, .06), new V3(0, .21, .15)));
    iput(new T.TubeGeometry(p, 30, .0085, 10, false), intMat.chrome, g); }

  /* ---------- Sliding-door locker at the back of the worktop, under its fluorescent light ---------- */
  { const [x0, x1] = GL.sliding, xs = span(x0, x1, 6), zf = Math.min(...xs.map(x => Math.min(hin(x, SOLE + .94) - .30, houseHalf(x) + .01)));
    const yb = SOLE + .94, yt = Math.min(...xs.map(x => deckLevel(x, houseHalf(x)) - .07)), ys = SOLE + GL.slidingTop, w = x1 - x0, ow = w - .04, oh = ys - yb - .03;
    const g = holder([(x0 + x1)/2, (yb + yt)/2, -zf], 0), oy = yb + .02 + oh/2 - (yb + yt)/2;
    iput(slabGeo(w, yt - yb, .018, .003, .002, [hole(ow, oh, .006, 0, oy)]), intMat.wood, g).position.z = .009;
    [[-1, -.017], [1, -.005]].forEach(([k, z]) => {
      iput(cached('slider', () => slabGeo(ow/2 + .016, oh + .014, .008, .004, .0015)), intMat.woodDark, g).position.set(k*(ow/4 - .008), oy, z);
      iput(cached('hole', () => new T.CircleGeometry(INT.locker.hole, 16)), intMat.dark, g).position.set(k*(ow/2 - .035), oy - .02, z + .0045);
    });
    const ly = (ys + yt)/2 - (yb + yt)/2;
    iput(cached('tubeLight', () => meterUV(new T.BoxGeometry(.3, .05, .024))), intMat.grey, g).position.set(0, ly, .03);
    iput(cached('tubeLens', () => new T.PlaneGeometry(.28, .034)), intMat.lamp, g).position.set(0, ly, .0425);
    wall([x1, -zf], [x1, -hin(x1, yb)], yb, yt);
    igrid(xs.map(x => [[x, yt + .01, -(zf - .05)], [x, yt + .01, -hin(x, yt + .01)]]), intMat.wood, UV.xz);
    rail(xs.map(x => [x, yt + .004, -(zf - .05)]), PROF.nosing); }
})();

/* ---------- Navigation station and companionway steps ---------- */
(function midships() {
  const s0 = INT.sole;
  // navigation station (brochure photo, saloon-starboard.jpg): a bench facing forward with a buttoned cushion in a raised mahogany
  // edge, the electrical panel on a flat wall that stands clear of the hull, and the chart table running forward to the partition behind the settee. Under
  // the table, four drawers in a stack face the walkway; aft of them the space is open for the navigator's legs
  const N = INT.nav, z0 = N.inner, tt = s0 + N.table, sx0 = INT.head.door[1][0] + .006, sb = s0 + N.seat;
  hullBlock(sx0, N.seatFwd, s0, sb, z0, 1, intMat.wood);
  { const zc = Math.min(...span(sx0, N.seatFwd, 6).map(x => hin(x, sb + .02))) - .02, za = z0 + .035, xf = N.seatFwd - .035;
    cushion([(sx0 + xf)/2, sb + .05, (za + zc)/2], [zc - za, .10, xf - sx0 - .006], Math.PI/2);
    const r = .05, x1 = N.seatFwd - .014, z1 = z0 + .014, corner = span(0, 1, 6).map(t => { const a = t*Math.PI/2; return [x1 - r + r*Math.sin(a), sb + .025, z1 + r - r*Math.cos(a)]; });
    rail([[sx0, sb + .025, z1], ...corner, [x1, sb + .025, hin(x1, sb + .02) - .01]], rrProf(.028, .07, .011)); }
  // the flat wall outboard, upright from the seat to the ledge under the port lights, set back from the lockers beside it and about
  // 15 cm in from the hull; the electrical panel is mounted on it. The ledge runs on aft from the saloon
  const wA = hin(sx0, s0 + 1.06) - N.wallOff, wB = hin(N.fwd, s0 + 1.06) - N.wallOff, wz = x => lerp(wA, wB, (x - sx0)/(N.fwd - sx0));
  const lxs = span(sx0, N.fwd + .024, 20), face = x => Math.min(hin(x, INT.lockers.bottom) - INT.lockers.depth, houseHalf(x) + .01), lt = Math.min(...lxs.map(x => deckLevel(x, houseHalf(x)))) - .07;
  wall([sx0, wA], [N.fwd, wB], sb, lt + .01);
  igrid(lxs.map(x => [[x, lt + .01, face(x) - .05], [x, lt + .01, hin(x, lt + .01)]]), intMat.wood, UV.xz);
  rail(lxs.map(x => [x, lt + .004, face(x) - .05]), PROF.nosing);
  wall([N.fwd + .012, face(N.fwd)], [N.fwd + .012, wB + .02], s0 + INT.rail - .02, lt + .01);                       // the end of the saloon lockers
  { const px = (sx0 + N.seatFwd)/2 + .02, py = s0 + 1.06, l = Math.hypot(N.fwd - sx0, wB - wA);
    const g = holder([px, py, wz(px) - .014], facing((wB - wA)/l, -(N.fwd - sx0)/l));
    const put = (w, h, d, x, y, z, m) => { const b = iput(meterUV(new T.BoxGeometry(w, h, d)), m, g); b.position.set(x, y, z); return b; };
    put(.34, .30, .03, 0, 0, 0, intMat.trim); put(.28, .24, .006, 0, 0, .017, intMat.panel);
    [-.08, 0, .08].forEach(x => { iput(new T.CircleGeometry(.024, 20), intMat.white, g).position.set(x, .07, .0212); });               // fuel, water and volt meters
    [0, 1, 2].forEach(r => span(-.105, .105, 5).forEach(x => put(.016, .024, .008, x, -.005 - r*.042, .022, intMat.grey))); }           // the switches
  // the table top, in two parts: a fixed strip against the partition and the lid aft of it. Its inboard edge runs out at an angle,
  // reaching furthest into the saloon at the partition (brochure plan)
  const tx0 = N.seatFwd - .02, cx = N.drawersAft, under = tt - .03, seam = N.fwd - .11, ov = .02, zi = x => lerp(z0, N.innerFwd, clamp((x - tx0)/(N.fwd - tx0), 0, 1));
  const edge = x => zi(x) - ov, slab = (x0, x1) => [tt, under].forEach(y => igrid(span(x0, x1, 6).map(x => [[x, y, edge(x)], [x, y, wz(x)]]), intMat.wood, UV.xz));
  slab(tx0, seam - .002); slab(seam + .002, N.fwd);
  const lip = rrProf(.02, .042, .008);
  rail([[tx0, tt - .013, wz(tx0) - .002], [tx0, tt - .013, edge(tx0)], [seam - .002, tt - .013, edge(seam)]], lip); rail([[seam + .002, tt - .013, edge(seam)], [N.fwd, tt - .013, edge(N.fwd)]], lip);
  // the partition at the settee's aft end, which the table meets
  wall([N.fwd, INT.settee.inner - .02], [N.fwd, hin(N.fwd, s0 + INT.rail)], s0, s0 + INT.rail - .012);
  // the drawers, in a cabinet under the forward end
  wall([cx, zi(cx)], [N.fwd, zi(N.fwd)], s0, under); wall([cx, zi(cx)], [cx, hin(cx, under)], s0, under);
  { const y0 = Math.max(footAt(cx, zi(cx), s0, under), s0 + .04) + .02, hd = (under - .012 - y0)/4, dx = N.fwd - cx, dz = zi(N.fwd) - zi(cx), w = Math.hypot(dx, dz);
    for (let i = 0; i < 4; i++) drawer([(cx + N.fwd)/2, y0 + hd*(i + .5), (zi(cx) + zi(N.fwd))/2], w - .05, hd - .012, facing(dz/w, -dx/w), { holeY: 0 }); }

  // companionway steps from the cockpit down to the sole, in their own group so they can be lifted out
  const S = INT.steps, n = S.treads, before = IG.children.length;
  // engine compartment front: a mahogany wall right behind the ladder, from the sole up to the cockpit, lifted out with it
  const wx = INT.steps.topX - .03, wl = INT.aftCabin.wall, wr = INT.head.inner;
  // the steps are a closed, stepped mahogany box from wall to wall: under each tread a solid riser block down to the sole, no open space behind
  const tx = i => lerp(S.botX, S.topX, (i + 1)/(n + 1)), ty = i => lerp(s0, CP.threshold, (i + 1)/(n + 1)), zl = wl + .004, zr = wr - .004;
  for (let i = 0; i < n; i++) {
    const x = tx(i), y = ty(i), xf = x + .05, xa = i < n - 1 ? tx(i + 1) + .05 : wx + .01;
    ibox([(xf + xa)/2, (s0 + y - .015)/2, (zl + zr)/2], [xf - xa, y - .015 - s0, zr - zl], intMat.wood);
    ibox([x, y, (zl + zr)/2], [.13, .03, zr - zl], intMat.trim);
  }
  ibox([wx, (s0 + CP.threshold)/2, (wl + wr)/2], [.02, CP.threshold - s0, wr - wl], intMat.wood);
  for (let k = 0; k < 2; k++) front([wx + .012, s0 + .25 + k*.5, (wl + wr)/2], .46, .4, [1, 0]);
  G.ladder = new T.Group(); IG.children.slice(before).forEach(c => G.ladder.add(c)); IG.add(G.ladder);
})();
