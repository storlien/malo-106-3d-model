/* ===== Interior, part 2c: head and aft cabin =====
   The head (heads.jpg): a white moulded vanity top with an oval basin over a mahogany cabinet with two raised-panel doors,
   along the hull; the manual toilet on a raised white base against the aft wall; cloud-and-gull laminate on the walls below a
   mahogany ledge, and above it a mahogany band with a stadium-shaped locker opening and a round bronze mirror; a fluorescent
   light under the ledge, a toilet-roll holder and a white moulded floor. Identical angled doors close the head and the aft cabin. */
(function aft() {
  const H = INT.head, HL = INT.headLook, A = INT.aftCabin, fy = INT.aftSole, ceil = (x, z) => intCeil(x, Math.abs(z)) - .002;
  // an angled cabin door, closed in its frame, with the wall above it to the deckhead; n is the side it opens to
  const cabinDoor = (a, b, n) => {
    const w = Math.hypot(b[0] - a[0], b[1] - a[1]), c = [(a[0] + b[0])/2, (a[1] + b[1])/2], top = fy + 1.70, h = top - fy - .02;
    {              // the leaf stops where the hull closes in at the floor; a panel scribed to the hull fills the rest of the opening
      let t = 1; while (t > .5 && Math.abs(lerp(a[1], b[1], t)) > hin(lerp(a[0], b[0], t), fy + .02) - .02) t -= .01;
      const e = [lerp(a[0], b[0], t), lerp(a[1], b[1], t)], we = w*t;
      door([(a[0] + e[0])/2, fy + .02 + h/2, (a[1] + e[1])/2], we - .02, h, facing(...n), { panels: 2, hole: false, handle: .14, hinge: 'right' });
      if (t < 1) wall(e, b, fy, top);
      // the frame: a jamb each side and a head, over the joints between the leaf and the walls
      const f = holder([(a[0] + e[0])/2, fy, (a[1] + e[1])/2], facing(...n));
      [1, -1].forEach(k => rblock([k*we/2, (top - fy)/2 + .02, .004], [.05, top - fy + .04, .05], .01, intMat.trim, 'y', f));
      rblock([0, top - fy + .015, .004], [we + .05, .05, .05], .01, intMat.trim, 'x', f);
    }
    wall(a, b, top, ceil);
  };
  /* ---------- Head ---------- */
  const [dIn, dOut] = H.door, yl = fy + HL.ledge, vy = fy + HL.vanity, vz = dOut[1], va = H.floorAft, vf = H.fwd - .02;
  wall([H.aft, H.inner], [dIn[0], H.inner], fy, ceil);                                                // beside the ladder
  cabinDoor(dIn, dOut, [.96, -.28]);                                                                 // the head door, closed, the same as the aft cabin's
  const yAt = (x, z) => { let lo = fy, hi = vy + .5; if (hin(x, lo) >= z) return lo; for (let k = 0; k < 22; k++) { const m = (lo + hi)/2; if (hin(x, m) >= z) hi = m; else lo = m; } return hi; };   // lowest height where the hull is z out
  // forward wall, from the door frame out to the hull, scribed to the hull at every height
  { const x = dOut[0], zs = span(dOut[1], hin(x, .95) - .004, 16);
    igrid(zs.map(z => span(yAt(x, z + .004), ceil(x, z), 4).map(y => [x, y, z])), intMat.wood, UV.zy); }
  // aft wall: laminate from the toilet base up to the ledge, mahogany above, scribed to the hull at every height
  const az = span(H.inner + .004, hin(H.aft, yl) - .004, 16), ab = z => Math.max(fy + HL.toiletBase, yAt(H.aft, z + .004));
  igrid(az.map(z => span(ab(z), yl, 4).map(y => [H.aft + .002, y, z])), intMat.laminate, UV.zy);
  igrid(span(H.inner + .004, hin(H.aft, .95) - .004, 16).map(z => span(Math.max(yl, yAt(H.aft, z + .004)), ceil(H.aft, z), 3).map(y => [H.aft + .002, y, z])), intMat.wood, UV.zy);
  // white moulded floor pan, curving up the hull to the foot of the vanity, and the raised base the toilet stands on
  const zDoor = x => x > dIn[0] ? lerp(dIn[1], dOut[1], (x - dIn[0])/(dOut[0] - dIn[0])) : H.inner;
  igrid(span(va, dOut[0], 10).map(x => { const yv = yAt(x, vz + .006); return [[x, fy + .003, Math.max(H.inner, zDoor(x)) + .004], ...span(0, 1, 5).map(t => { const y = lerp(fy + .003, yv, t); return [x, y, Math.min(vz, hin(x, y) - .006)]; })]; }), intMat.white, UV.zx);
  hullBlock(H.aft, va, fy, fy + HL.toiletBase, H.inner + .004, 1, intMat.white);
  // laminate on the hull side under the ledge, aft of the mahogany panel behind the basin
  igrid(span(H.aft, 2.5, 16).map(x => span(x < va ? fy + HL.toiletBase : vy, yl, 12).map(y => [x, y, hin(x, y) - .012])), intMat.laminate, UV.xy);
  // the ledge along the hull and across the aft wall, with a rounded edge; the mahogany band above it, with the stadium
  // locker opening and the round mirror (heads.jpg)
  const bz = x => hin(x, yl) - .16, hx = span(H.aft, vf, 16);
  igrid(hx.map(x => [[x, yl, bz(x) - .07], [x, yl, hin(x, yl)]]), intMat.wood, UV.xz);
  rail(hx.map(x => [x, yl - .006, bz(x) - .07]), PROF.nosing);
  igrid(span(H.inner + .02, bz(H.aft) - .07, 8).map(z => [[H.aft, yl, z], [H.aft + .08, yl, z]]), intMat.wood, UV.zx);
  rail([[H.aft + .08, yl - .006, H.inner + .02], [H.aft + .08, yl - .006, bz(H.aft + .08) - .07]], PROF.nosing);
  { const x0 = H.aft + .004, x1 = vf, za = bz(x0), zb = bz(x1), len = Math.hypot(x1 - x0, zb - za), n = [(zb - za)/len, -(x1 - x0)/len];
    const yt = Math.min(...span(x0, x1, 8).map(x => ceil(x, bz(x) + .01))), mx = (x0 + x1)/2, g = holder([mx, (yl + yt)/2, (za + zb)/2], facing(...n));
    const loc = x => (mx - x)*len/(x1 - x0), sx = loc(2.15), sw = .22, sh = Math.min(.27, yt - yl - .07);
    iput(slabGeo(len, yt - yl, .018, .003, .002, [hole(sw, sh, .09, sx, 0)]), intMat.wood, g).position.z = .009;
    const rec = meterUV(new T.BoxGeometry(sw + .02, sh + .02, .14)); rec.setIndex([...rec.index.array].filter((_, j) => j < 24 || j >= 30));
    iput(rec, intMat.woodDim, g).position.set(sx, 0, -.07);
    const mxl = loc(1.95);
    iput(cached('mirrorRing', () => new T.TorusGeometry(.128, .02, 12, 48)), intMat.bronze, g).position.set(mxl, 0, .03);
    iput(cached('mirror', () => new T.CircleGeometry(.12, 40)), intMat.mirror, g).position.set(mxl, 0, .022);
    [0, 1, 2, 3].forEach(k => { const a = Math.PI/4 + k*Math.PI/2, d = iput(cached('dog', () => meterUV(new T.BoxGeometry(.03, .016, .02))), intMat.bronze, g); d.position.set(mxl + .155*Math.cos(a), .155*Math.sin(a), .03); d.rotation.z = a; });
    // the band's ends: the aft wall, and a panel down to the ledge at the forward wall
    wall([x1, zb], [x1, hin(x1, yl)], yl, yt); }

  /* the vanity: mahogany cabinet with two doors, white moulded top with the oval basin */
  const vc = (va + vf)/2;
  igrid(span(va, vf, 10).map(x => [[x, yAt(x, vz + .006), vz], [x, vy - .02, vz]]), intMat.wood, UV.xy);                // front, down to the floor pan
  igrid(span(vz, hin(va, vy - .02) - .002, 8).map(z => [[va, yAt(va, z + .004), z], [va, vy - .02, z]]), intMat.wood, UV.zy);   // aft end, scribed to the hull
  { const d0 = Math.max(yAt(2.585, vz + .01), yAt(2.885, vz + .01)) + .03, d1 = vy - .06;
    door([2.735, (d0 + d1)/2, vz], .30, d1 - d0, Math.PI, { hinge: 'left' }); }
  door([2.445, vy - .2, vz], .22, .28, Math.PI, { hinge: 'right' });
  const bx = 2.70, bzc = vz + .23, brx = .19, brz = .145;
  { const zo = Math.min(...span(va, vf, 6).map(x => hin(x, vy))) + .03, zc = (vz - .03 + zo)/2, d = zo - (vz - .03);
    const s = rr(vf - va, d, .02), basin = new T.Path(); basin.absellipse(bx - vc, -(bzc - zc), brx, brz, 0, Math.PI*2, true); s.holes.push(basin);
    const g = new T.ExtrudeGeometry(s, { depth: .02, bevelEnabled: true, bevelThickness: .006, bevelSize: .006, bevelSegments: 3, curveSegments: 24 });
    g.rotateX(-Math.PI/2); g.translate(vc, vy - .02 - .006, zc);
    iput(creaseNormals(g, 50), intMat.white); }
  { const prof = [[1, 0], [.985, -.012], [.93, -.045], [.82, -.085], [.64, -.118], [.4, -.138], [.15, -.146], [0, -.147]].map(([r, y]) => new T.Vector2(r, y));
    const bowl = new T.LatheGeometry(prof, 40); bowl.scale(brx, 1, brz); bowl.computeVertexNormals();
    iput(bowl, intMat.porcelain).position.set(bx, vy + .0005, bzc);
    const dr = iput(new T.RingGeometry(.008, .022, 18).rotateX(-Math.PI/2), intMat.chrome); dr.position.set(bx, vy - .146, bzc); }
  // toilet-roll holder on the laminate, the light under the ledge
  { const x = 2.4, y = vy + .13, z = hin(x, y) - .006, g = holder([x, y, z], Math.PI);
    iput(meterUV(new T.BoxGeometry(.12, .05, .05)), intMat.trim, g).position.set(0, .02, .025);
    iput(new T.CylinderGeometry(.052, .052, .1, 24).rotateZ(Math.PI/2), intMat.white, g).position.set(0, -.02, .07); }
  { const x = 2.72, y = yl - .035, z = hin(x, y) - .035; ibox([x, y, z], [.34, .035, .04], intMat.grey); const l = iput(new T.PlaneGeometry(.31, .02), intMat.lamp); l.rotation.x = Math.PI/2; l.position.set(x, y - .018, z); }

  /* the manual toilet on its base: bowl and pedestal, seat and lid, the pump on the inboard side (heads.jpg) */
  { const [tx, tz] = H.toilet, g = holder([tx, fy + HL.toiletBase, tz], facing(1, 0));
    const body = new T.LatheGeometry([[.085, 0], [.1, .02], [.1, .1], [.13, .2], [.165, .29], [.18, .335], [.175, .35], [.15, .355]].map(([r, y]) => new T.Vector2(r, y)), 32);
    body.scale(1, 1, 1.22); body.computeVertexNormals(); iput(body, intMat.porcelain, g).position.z = .03;
    const seat = new T.CylinderGeometry(.18, .182, .022, 32); seat.scale(1, 1, 1.22); iput(seat, intMat.white, g).position.set(0, .365, .03);
    const lid = new T.SphereGeometry(.176, 32, 8, 0, Math.PI*2, 0, Math.PI/2); lid.scale(1, .16, 1.24); iput(lid, intMat.white, g).position.set(0, .376, .035);
    iput(meterUV(new T.BoxGeometry(.32, .07, .08)), intMat.white, g).position.set(0, .37, -.19);                         // hinge block and cistern-less back
    iput(meterUV(new T.BoxGeometry(.3, .02, .42)), intMat.white, g).position.set(0, .01, -.02);                           // foot plate
    iput(new T.CylinderGeometry(.034, .036, .26, 16), intMat.white, g).position.set(.21, .13, -.12);                   // pump
    const lev = iput(meterUV(new T.BoxGeometry(.03, .025, .16)), intMat.black, g); lev.position.set(.21, .275, -.06); lev.rotation.x = -.35;
    rod(g, [.21, .07, -.12], [.07, .06, -.12], .012, intMat.white, 8); }

  /* ---------- Aft cabin: the berth, the wall beside the ladder and the angled door ---------- */
  const B = aftBerth();
  wall([B.aft, A.wall], [A.door[0][0], A.wall], fy, ceil);
  cabinDoor(A.door[0], A.door[1], [.913, .408]);
})();

/* ---------- Aft cabin double berth ----------
   From the owner's measurements and photos (2026-12-13): a berth 0.62 m off the floor running aft under the cockpit to a mahogany
   aft wall, its inboard edge on the cabin wall. Along the hull an extension carries it forward past the floor to a small closet,
   where it is 1.10 m wide. A loose plate and cushion can fill the floor beside the extension. Overhead, the cockpit's side bench
   gives the lowest ceiling (0.73 m above the berth), and curves in at its forward end; outboard of it the coaming is higher, and
   under the side deck lower again. Returns the berth's extent. */
function aftBerth() {
  const B = INT.aftBerth, A = INT.aftCabin, base = INT.aftSole + B.height, top = base + B.mattress, zi = B.inner, zo = B.extInner;
  const out = (x, y = base) => Math.max(zi + .1, hin(x, y) - .005);
  const xe = B.extEnd;                                                            // forward end of the extension, at the closet
  const aft = Math.max(xe - B.extLength, sideAft + .02), fwd = xe - (B.extLength - B.length), cl = xe + B.closet;
  const fy = INT.aftSole;
  // platform: the main berth, and the extension along the hull
  hullBlock(aft, fwd, fy, base, zi, -1, intMat.laminate, 'top');
  hullBlock(fwd, xe, fy, base, zo, -1, intMat.laminate, 'top');
  // mahogany fronts: across the main berth, facing the floor, with a hatch, a red fuel shut-off and a power socket
  const fr = (x0, z0, x1, z1) => igrid(span(fy, base, 3).map(y => [[x0, y, -z0], [x1, y, -z1]]), intMat.wood);
  fr(fwd, zi, fwd, zo); fr(fwd, zo, xe, zo);
  ibox([fwd + .006, base - .012, -(zi + zo)/2], [.03, .024, zo - zi], intMat.trim);                       // edge lip
  ibox([(fwd + xe)/2, base - .012, -zo - .006], [xe - fwd, .024, .03], intMat.trim);
  front([fwd + .002, fy + .30, -(zi + .32)], .24, .34, [1, 0]);
  const knob = iput(new T.SphereGeometry(.024, 14, 10), new T.MeshStandardMaterial({ color: C('#d8341e'), roughness: .4 })); knob.position.set(fwd + .02, fy + .45, -(zi + .52)); knob.scale.set(.7, 1, 1);
  const sock = ibox([fwd + .008, fy + .16, -(zi + .08)], [.012, .09, .09], intMat.dark);
  // vent grille in the extension's inboard face
  const grille = (c, n) => { const g = iput(new T.CircleGeometry(.045, 24), intMat.steel); g.position.set(...c); g.lookAt(c[0] + n[0], c[1], c[2] + n[1]);
    const d = iput(new T.RingGeometry(.012, .036, 18), intMat.dark); d.position.set(c[0] + n[0]*.002, c[1], c[2] + n[1]*.002); d.lookAt(c[0] + n[0], c[1], c[2] + n[1]); };
  grille([(fwd + xe)/2, fy + .2, -zo + .003], [0, 1]);
  // berth top, with the mattress: L-shaped, tufted, its edges following the hull
  const xs = span(aft, xe, 40), oz = x => (x < fwd ? zi : zo) + .005;
  igrid(xs.map(x => span(0, 1, 10).map(f => [x, top, -lerp(oz(x), out(x, top) - .01, f)])), intMat.cushion);
  igrid(span(aft, fwd, 20).map(x => [[x, base, -zi - .005], [x, top - .02, -zi - .005], [x, top, -zi - .02]]), intMat.cushion);
  igrid(span(fwd, xe, 8).map(x => [[x, base, -zo - .005], [x, top - .02, -zo - .005], [x, top, -zo - .02]]), intMat.cushion);
  igrid(span(zi, zo, 8).map(a => [[fwd + .005, base, -a], [fwd + .005, top - .02, -a], [fwd - .01, top, -a]]), intMat.cushion);
  igrid(xs.map(x => [[x, top, -(out(x, top) - .01)], [x, top - .02, -out(x, top)], [x, base, -out(x, base)]]), intMat.cushion);
  // aft wall from the berth up to the ceiling, with a round vent, and the closet forward of the extension
  const wallTo = (x, z0, z1, m = intMat.wood) => igrid(span(z0, z1, 40).map(a => [[x, base, -a], [x, Math.min(intCeil(x + .002, a), sheerY(x) - .04), -Math.min(a, out(x, intCeil(x + .002, a) - .01))]]), m);
  wallTo(aft, zi, out(aft, top + .2));
  igrid(span(zi, out(aft), 8).map(a => [[aft, fy, -a], [aft, base, -Math.min(a, out(aft, fy + .05))]]), intMat.wood);
  grille([aft + .003, base + .38, -(zi + .38)], [1, 0]);
  [xe, cl].forEach(x => igrid(span(zo, out(x), 16).map(a => [[x, footAt(x, a, fy, base + .6), -a], [x, intCeil(x, a) - .002, -Math.min(a, out(x, intCeil(x, a) - .02))]]), intMat.wood));
  igrid(span(fy, intCeil(xe, zo) - .002, 6).map(y => [[xe, y, -zo], [cl, y, -zo]]), intMat.wood);
  front([(xe + cl)/2, fy + .95, -zo + .002], .2, 1.2, [0, 1]);
  // overhead: mahogany faces where the ceiling steps, along the bench and its curved forward end, and under the side deck
  const xc = span(aft, CP.fwd - .001, 60), lowY = CP.seat - .04, roofY0 = HO.roof - .05;
  igrid(xc.map(x => [[x, lowY, -(cockpitHalf(x) + .003)], [x, intCeil(x, cockpitHalf(x) + .01) - .002, -(cockpitHalf(x) + .003)]]), intMat.wood);
  igrid(span(zi, cockpitHalf(CP.fwd - .001), 8).map(a => [[CP.fwd + .003, lowY, -a], [CP.fwd + .003, HO.roof - .042, -a]]), intMat.wood);
  tube(IG, xc.map(x => [x, lowY - .006, -(cockpitHalf(x) - .004)]), .009, intMat.trim, false, 6);                // rounded lip along the bench edge
  return { aft, fwd, xe, closet: cl, base, top };
}

