/* ===== Interior, part 2e: hanging lockers and the forward cabin =====
   Through the door, a hanging locker each side, then the forward cabin a step up (forepeak.jpg): a small carpeted floor between
   the two wings of the V-berth, a chest of four drawers facing aft at its forward end, rounded mahogany edges along the berth
   fronts, two mattresses in starred sheets with striped duvets, a grey tufted infill in the bow against the curved mahogany
   bulkhead of the chain locker, and lockers both sides under the side decks. Overhead, the inside of the raked trunk front and
   the foredeck lining with its battens come with the shell (20). */
(function forward() {
  const s0 = SOLE, fs = INT.foreSole, W = INT.wardrobe, V = INT.vBerth, FL = INT.foreLook, by = fs + V.height, fh = V.floorHalf;
  const ceil = (x, z) => intCeil(x, Math.abs(z)) - .002;

  /* ---------- Hanging lockers each side of the passage ---------- */
  [1, -1].forEach(s => {
    const zi = W.inner;
    wall([W.aft + .005, s*zi], [W.fwd, s*zi], s0, ceil);
    wall([W.fwd, s*zi], [V.aftHull, s*(hin(V.aftHull, .95) - .004)], s0, ceil, intMat.wood, 40);   // forward end, along the aft edge of the berth
    door([(W.aft + W.fwd)/2, s0 + .15 + .72, s*zi], W.fwd - W.aft - .09, 1.44, facing(0, -s), { panels: 2, hinge: s > 0 ? 'left' : 'right' });
  });

  /* ---------- V-berth: fronts along the floor, the chest of drawers, rounded edges ---------- */
  // the fronts close in from the lockers to the chest of drawers (forepeak.jpg, brochure plan)
  const nh = V.noseHalf, zAft = x => lerp(fh, hin(V.aftHull, by), (x - V.aft)/(V.aftHull - V.aft)), fl = Math.hypot(V.floorFwd - V.aft, fh - nh), nf = [(fh - nh)/fl, (V.floorFwd - V.aft)/fl];   // nf: from the floor into the berth
  [1, -1].forEach(s => {
    wall([V.aft, s*fh], [V.floorFwd, s*nh], fs, by);
    const top = (x0, x1, zin) => igrid(span(x0, x1, 12).map(x => [[x, by, s*zin(x)], [x, by, s*Math.max(zin(x), Math.min(hin(x, by), zAft(x)))]]), intMat.woodDim, UV.xz);   // the berth boards under the mattresses,
    top(V.aft, V.floorFwd, x => lerp(fh, nh, (x - V.aft)/(V.floorFwd - V.aft))); top(V.floorFwd, V.fwd, () => .001);                                       // clear of the floor between the wings
    const on = (t, y) => holder([lerp(V.aft, V.floorFwd, t), y, s*lerp(fh, nh, t)], facing(-nf[0], -s*nf[1]));
    const grip = iput(new T.CylinderGeometry(.013, .013, fl - .06, 12).rotateZ(Math.PI/2), intMat.trim, on(.5, by - .13)); grip.position.z = .012;    // the rounded strip along each front
    const d = iput(meterUV(new T.BoxGeometry(...(s > 0 ? [.2, .02, .006] : [.07, .07, .008]))), s > 0 ? intMat.dark : intMat.white, on(.55, by - .22)); d.position.z = .002;   // a vent slot to starboard, a socket to port
  });
  wall([V.floorFwd, -nh], [V.floorFwd, nh], fs, by);
  { let y = fs + .03; [.115, .105, .1, .095].forEach(h => { drawer([V.floorFwd, y + h/2, 0], 2*nh - .06, h, facing(-1, 0)); y += h + .012; }); }
  { const y = by - .016, k = .002, u = [nf[1]*k, nf[0]*k];
    rail([[V.aft + .01, y, -fh + .006], [V.floorFwd - u[0], y, -nh - u[1]], [V.floorFwd, y, -nh + k], [V.floorFwd, y, nh - k], [V.floorFwd - u[0], y, nh + u[1]], [V.aft + .01, y, fh - .006]], rrProf(.046, .046, .018)); }
  // the carpet on the floor
  { const a = V.aft + .05, b = V.floorFwd - .04, za = lerp(fh, nh, .05/(V.floorFwd - V.aft)) - .06, sh = new T.Shape([[a, -za], [b, -nh + .02], [b, nh - .02], [a, za]].map(q => new T.Vector2(...q)));
    iput(new T.ShapeGeometry(sh).rotateX(Math.PI/2), intMat.rug).position.y = fs + .004; }

  /* ---------- Mattresses, duvets and the infill ---------- */
  const duvetTex = canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#9aa6b0'; g.fillRect(0, 0, w, h); g.fillStyle = '#e6eaee'; [4, 22, 26, 44].forEach(y => g.fillRect(0, y, w, y % 22 ? 2 : 5)); }, [.6, .09]);
  const duvetMat = new T.MeshStandardMaterial({ map: duvetTex, roughness: .95, side: T.DoubleSide, envMapIntensity: .3 });
  const infillMat = new T.MeshStandardMaterial({ map: fabricTex, color: C('#e6dcb4'), roughness: .95, side: T.DoubleSide, envMapIntensity: .3 });
  // a flat cushion from a plan outline [x, z], t thick with its top at y, the edges rounded by r
  const pad = (pts, y, t, r, m) => {
    const sh = new T.Shape(pts.map(([x, z]) => new T.Vector2(x, z)));
    const g = new T.ExtrudeGeometry(sh, { depth: t - 2*r, bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: 4, curveSegments: 4 });
    g.rotateX(Math.PI/2); g.translate(0, y - r, 0);
    return iput(creaseNormals(g, 60), m);
  };
  const mt = .12, r = .028, top = by + mt, hz = (x, y) => hin(x, y) - .008;
  [1, -1].forEach(s => {
    const o = .012 + r, xn = V.floorFwd + .006 + r, x0 = V.aft + o + .012, front = x => lerp(fh, nh, (x - V.aft)/(V.floorFwd - V.aft)) + o/nf[1];   // edges set in from the fronts by the clearance and the rounding
    const hull = span(FL.infill - .01 - r, V.aftHull + o + .01, 14).map(x => [x, s*(hz(x, by + .06) - r)]);
    pad([[x0, s*front(x0)], [xn, s*front(xn)], [xn, s*(.006 + r)], [FL.infill - .01 - r, s*(.006 + r)], ...hull], top, mt, r, intMat.sheet);
    // the duvet, folded, lies over the forward half of each wing, along the hull (forepeak.jpg)
    const xc = s > 0 ? 7.8 : 7.88, a = Math.atan2(hz(xc - .35, top + .08) - hz(xc + .35, top + .08), .7), zc = hz(xc, top + .08) - .3;
    cushion([xc, top + .036, s*zc], [.8, .09, .48], s*a, { mat: duvetMat, tufted: false, crown: .04, r: .045, piping: false });
  });
  pad([[FL.infill + r, -(hz(FL.infill, by + .06) - r)], [FL.infill + r, hz(FL.infill, by + .06) - r], ...span(FL.infill + r, V.fwd - .06 - r, 6).map(x => [x, hz(x, by + .06) - r]).slice(1),
    ...span(V.fwd - .06 - r, FL.infill + r, 6).map(x => [x, -(hz(x, by + .06) - r)])], top + .012, mt + .012, r, infillMat);
  const bg = cached('button', () => new T.SphereGeometry(.0095, 8, 5).scale(1, .45, 1));
  [[8.42, -.22], [8.42, 0], [8.42, .22], [8.6, -.12], [8.6, .12]].forEach(([x, z]) => iput(bg, intMat.button).position.set(x, top + .011, z));

  /* ---------- The chain-locker bulkhead: curved in plan, veneered, the grain upright ---------- */
  igrid(span(-1, 1, 16).map(t => { const x = V.fwd - .07 + .07*(1 - t*t); return span(0, 1, 6).map(f => { const y0 = by + .03, z = t*hz(x, y0 + .4), y = lerp(y0, ceil(x, z), f); return [x, y, t*hz(x, y)]; }); }), intMat.wood, UV.zy);

  /* ---------- Lockers under the side decks, each with two drop-front doors ---------- */
  const yb = fs + FL.lockerBottom, yt = fs + FL.lockerTop, zf = x => hin(x, yb) - .26, xs = [6.92, 7.34, 7.76];
  [1, -1].forEach(s => {
    for (let i = 0; i < 2; i++) {
      const xa = xs[i], xb = xs[i + 1], za = s*zf(xa), zb = s*zf(xb), dx = xb - xa, dz = zb - za, len = Math.hypot(dx, dz), n = s > 0 ? [dz/len, -dx/len] : [-dz/len, dx/len];
      wall([xa, za], [xb, zb], yb, yt);
      door([(xa + xb)/2, (yb + yt)/2, (za + zb)/2], len - .03, yt - yb - .035, facing(...n), { holeX: 0, hinges: false });
    }
    const lx = span(xs[0], xs[2], 10);
    igrid(lx.map(x => [[x, yb, s*zf(x)], [x, yb, s*hin(x, yb)]]), intMat.wood, UV.xz);
    igrid(lx.map(x => [[x, yt, s*(zf(x) - .03)], [x, yt, s*hin(x, yt)]]), intMat.wood, UV.xz);
    rail(lx.map(x => [x, yt - .004, s*(zf(x) - .03)]), PROF.nosing);
    wall([xs[2], s*zf(xs[2])], [xs[2], s*hin(xs[2], yb)], yb, yt);
  });
})();
