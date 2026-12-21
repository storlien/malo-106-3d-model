/* ===== Interior, part 2e: hanging lockers and the forward cabin =====
   Through the door, a hanging locker each side, then the forward cabin a step up (forepeak.jpg): a small carpeted floor between
   the two wings of the V-berth, a chest of four drawers facing aft at its forward end, rounded mahogany edges along the berth
   fronts, two mattresses in starred sheets with striped duvets, a grey tufted infill in the bow against the curved mahogany
   bulkhead of the chain locker, and lockers both sides under the side decks. Overhead, the inside of the raked trunk front and
   the foredeck lining with its battens come with the shell (20). */
(function forward() {
  const s0 = SOLE, fs = INT.foreSole, W = INT.wardrobe, dh = INT.doorHalf, V = INT.vBerth, FL = INT.foreLook, by = fs + V.height, fh = V.floorHalf;
  const ceil = (x, z) => intCeil(x, Math.abs(z)) - .002;

  /* ---------- Hanging lockers each side of the passage ---------- */
  [1, -1].forEach(s => {
    const zi = dh + .03;
    wall([W.aft + .005, s*zi], [W.fwd, s*zi], s0, ceil);
    igrid(span(zi, hin(W.fwd, .95) - .004, 10).map(a => span(s0, ceil(W.fwd, a), 6).map(y => [W.fwd, y, s*a])), intMat.wood, UV.zy);   // forward end, scribed to the hull
    door([(W.aft + W.fwd)/2, s0 + .09 + .75, s*zi], W.fwd - W.aft - .1, 1.5, facing(0, -s), { panels: 2, hinge: s > 0 ? 'left' : 'right' });
  });

  /* ---------- V-berth: fronts along the floor, the chest of drawers, rounded edges ---------- */
  [1, -1].forEach(s => {
    wall([V.aft, s*fh], [V.floorFwd, s*fh], fs, by);
    hullBlock(V.aft, V.floorFwd, by - .02, by, fh, s, intMat.woodDim, 'top');                                     // the berth boards under the mattresses,
    hullBlock(V.floorFwd, V.fwd, by - .02, by, .001, s, intMat.woodDim, 'top');                                  // clear of the floor between the wings
  });
  wall([V.floorFwd, -fh], [V.floorFwd, fh], fs, by);
  { let y = fs + .03; [.115, .105, .1, .095].forEach(h => { drawer([V.floorFwd, y + h/2, 0], FL.chest - .04, h, facing(-1, 0)); y += h + .012; }); }
  { const e = .004, y = by - .016, k = .0006;
    rail([[V.aft + .01, y, -fh + e], [V.floorFwd - e - k, y, -fh + e], [V.floorFwd - e, y, -fh + e + k], [V.floorFwd - e, y, fh - e - k], [V.floorFwd - e - k, y, fh - e], [V.aft + .01, y, fh - e]], rrProf(.046, .046, .018)); }
  // the carpet on the floor, a vent slot in the starboard berth front and a socket in the port one (forepeak.jpg)
  { const r = iput(new T.PlaneGeometry(V.floorFwd - V.aft - .08, 2*fh - .07).rotateX(-Math.PI/2), intMat.rug); r.position.set((V.aft + V.floorFwd)/2 - .01, fs + .004, 0); }
  ibox([7.22, by - .17, fh - .002], [.2, .02, .006], intMat.dark);
  ibox([7.0, by - .2, -fh + .003], [.07, .07, .008], intMat.white);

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
    const hull = span(FL.infill - .01 - r, V.aft + .02 + r, 14).map(x => [x, s*(hz(x, by + .06) - r)]);
    pad([[V.aft + .02 + r, s*(fh + .012 + r)], [V.floorFwd + .006 + r, s*(fh + .012 + r)], [V.floorFwd + .006 + r, s*(.006 + r)], [FL.infill - .01 - r, s*(.006 + r)], ...hull], top, mt, r, intMat.sheet);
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
  const yb = fs + FL.lockerBottom, yt = fs + FL.lockerTop, zf = x => hin(x, yb) - .26, xs = [6.9, 7.33, 7.76];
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
