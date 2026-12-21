/* ===== Interior, part 2a: the saloon =====
   A U-shaped dinette to port round a mahogany drop-leaf table, and a straight settee to starboard whose ends curve round
   ("bathtub"), both inside a mahogany coaming with a rounded rail on top; lockers and stadium-shaped bookshelves above them;
   the forward bulkhead with its door, the painting, the barometer and clock and two reading lights; two grab poles and the
   grab rail under the coachroof. From saloon-port.jpg, saloon-wide.jpg, saloon-starboard.jpg and the brochure. */
(function saloon() {
  const D = INT.dinette, St = INT.settee, Tb = INT.table, Lk = INT.lockers, CU = INT.curves, B = INT.backrest;
  const fb = INT.forwardBulkhead - .015, dh = INT.doorHalf;                     // saloon face of the forward bulkhead
  const seatTop = SOLE + D.seat, base = seatTop - D.cushion, railY = SOLE + INT.rail, partX = D.aft - .02, partY = SOLE + INT.partition;
  const faceZ = x => Math.min(hin(x, Lk.bottom) - Lk.depth, houseHalf(x) + .01);   // locker fronts: their depth off the hull, never far outboard of the trunk side above
  const boardZ = (x, y) => Math.min(faceZ(x), hin(x, y) - .015);                   // the backrest board under the rail, inside the hull at every height
  const back = B.thick*Math.cos(B.tilt) + B.height*Math.sin(B.tilt) + .008;         // how far a leaning backrest reaches out from its board
  const reach = (x0, x1) => Math.min(...span(x0, x1, 6).map(x => boardZ(x, seatTop + .02))) - .006;   // how far out a straight cushion can go
  const line = (x0, x1, s, y) => span(x0, x1, Math.max(2, Math.ceil(Math.abs(x1 - x0)/.05))).map(x => [x, y, s*faceZ(x)]);

  /* The coaming: a mahogany wall behind the backs from the seat base up to the rail, following a plan path, with the rail on
     top. Along the hull its foot stays inside the hull. */
  const coaming = (path, foot) => {
    igrid(path.map(([x, , z]) => [[x, base, foot ? Math.sign(z)*Math.min(Math.abs(z), boardZ(x, base + .02)) : z], [x, railY - .012, z]]), intMat.wood, p => [p[0] + p[2], p[1]]);
    rail(path.map(([x, , z]) => [x, railY, z]));
  };
  const fan = (corner, pts, y) => igrid(pts.map(p => [[corner[0], y, corner[1]], [p[0], y, p[2]]]), intMat.wood, UV.xz);   // flat top behind a curved corner

  /* ---------- Port: U-dinette ---------- */
  const legIn = -D.legInner, fwdIn = -INT.fwdLegInner, aftLegEnd = D.aft + .52, fwdLegStart = D.fwd - .52;
  hullBlock(D.aft, fb, SOLE, base, D.inner, -1, intMat.wood);                                  // the long seat base, its front to the table
  rblock([(partX + aftLegEnd)/2, (SOLE + base)/2, (legIn - D.inner)/2], [aftLegEnd - partX, base - SOLE, D.inner + legIn], .012, intMat.wood, 'x');
  rblock([(fwdLegStart + fb)/2, (SOLE + base)/2, (fwdIn - D.inner)/2], [fb - fwdLegStart, base - SOLE, D.inner + fwdIn], .012, intMat.wood, 'x');
  door([(partX + aftLegEnd)/2 + .02, SOLE + .19, legIn], .32, .24, facing(0, 1));            // locker in the end of the aft leg
  // the coaming: along the hull from the galley partition, round the forward corner and along the bulkhead to the door jamb
  const Rp = CU.dinetteFwd, cxp = fb - .02 - Rp, czp = -(faceZ(cxp) - Rp);
  const portPath = [...line(partX + .004, cxp, -1, railY), ...arc(cxp, czp, Rp, -Math.PI/2, 0, railY, 8).slice(1), [fb - .02, railY, fwdIn - .01]];
  coaming(portPath, true);
  fan([fb - .005, -(faceZ(fb) - .005)], arc(cxp, czp, Rp, -Math.PI/2, 0, railY, 8), railY - .01);
  // galley partition behind the aft leg, up to its own rail, ending at the second grab pole (galley.jpg, brochure)
  const pz0 = INT.pole2.z, pOut = y => -(hin(partX, y) - .006);
  [partX, partX - .1].forEach(x => igrid(span(SOLE, partY, 8).map(y => [[x, y, pz0], [x, y, pOut(y)]]), intMat.wood, UV.zy));
  rail(span(pz0, -(faceZ(partX) - .015), 14).map(z => [partX - .05, partY, z]), rrProf(.13, .036, .016));
  // cushions: the two legs and the long seat, button-tufted with piped edges (saloon-port.jpg)
  const seat = (x0, x1, z0, z1, o) => cushion([(x0 + x1)/2, base + D.cushion/2, (z0 + z1)/2], [x1 - x0, D.cushion, Math.abs(z1 - z0)], 0, o);
  seat(partX + .006, aftLegEnd, legIn - .004, -reach(partX, aftLegEnd));
  seat(aftLegEnd, (aftLegEnd + fwdLegStart)/2, -D.inner + .012, -reach(aftLegEnd, (aftLegEnd + fwdLegStart)/2));
  seat((aftLegEnd + fwdLegStart)/2, fwdLegStart, -D.inner + .012, -reach((aftLegEnd + fwdLegStart)/2, fwdLegStart));
  clipCorner(seat(fwdLegStart, fb - .02, fwdIn - .004, -reach(fwdLegStart, fb - .02)), cxp, czp, Rp - .008, 1, -1);
  // backrests: separate leaning panels against the partition, along the hull and against the bulkhead
  const hullBacks = (x0, x1, n, s) => { const w = (x1 - x0)/n; for (let i = 0; i < n; i++) {
    const x = x0 + (i + .5)*w, z1 = boardZ(x - .1, seatTop + .2), z2 = boardZ(x + .1, seatTop + .2), d = Math.hypot(.2, z2 - z1), nx = (z2 - z1)/d, nz = -s*.2/d;
    backrest(x + nx*back, s*boardZ(x, seatTop + .2) + nz*back, w - .012, nx, nz); } };
  hullBacks(partX + back + .005, fb - back - .02, 4, -1);
  [[-.385, .5], [-.895, .5]].forEach(([z, w]) => backrest(partX + back, z, w - .012, 1, 0));
  [[fwdIn - .175, .34], [fwdIn - .49, .28]].forEach(([z, w]) => backrest(fb - .02 - back, z, w - .012, -1, 0));

  /* ---------- The table: rounded corners, a thick rounded edge, the leaf hanging on the aisle side, one pedestal ---------- */
  const TL = INT.tableLook, tx = (Tb.aft + Tb.fwd)/2, tz = (Tb.port + Tb.stbd)/2, tl = Tb.fwd - Tb.aft, tw = Tb.stbd - Tb.port, ty = SOLE + Tb.height - TL.thick/2;
  iput(slabGeo(tl, tw, TL.thick, TL.corner, .013, [], 'x').rotateX(-Math.PI/2), intMat.trim).position.set(tx, ty, tz);
  const leaf = iput(slabGeo(tl, Tb.leaf, TL.thick*.8, .03, .011, [], 'x'), intMat.trim); leaf.position.set(tx, ty - Tb.leaf/2 + .006, Tb.stbd + TL.thick*.45);
  rod(IG, [Tb.aft + .06, ty - .004, Tb.stbd + .012], [Tb.fwd - .06, ty - .004, Tb.stbd + .012], .005, intMat.steel, 8);   // piano hinge
  ibox([tx, ty - TL.thick/2 - .008, tz], [.26, .016, .26], intMat.dark);
  const post = iput(new T.CylinderGeometry(.036, .036, Tb.height - .08, 20), intMat.grey); post.position.set(tx, SOLE + (Tb.height - .08)/2 + .02, tz);
  const foot = iput(new T.LatheGeometry([[0, 0], [TL.foot, 0], [TL.foot, .01], [TL.foot - .02, .022], [.07, .05], [.048, .085], [.046, .11], [0, .11]].map(([r, y]) => new T.Vector2(r, y)), 36), intMat.grey);
  foot.position.set(tx, SOLE, tz); foot.userData.keepNormals = true;

  /* ---------- Starboard: the settee, curved round at both ends, drawers in its base ---------- */
  const Rf = CU.setteeFwd, Ra = CU.setteeAft, sx0 = St.aft, cxf = fb - .02 - Rf, czf = faceZ(cxf) - Rf, cxa = sx0 + Ra, cza = faceZ(cxa) - Ra, endZ = St.inner + .03;
  hullBlock(sx0, fb, SOLE, base, St.inner, 1, intMat.wood);
  [4.56, 4.98, 5.40].forEach(x => drawer([x, SOLE + .175, St.inner], .38, .16, facing(0, -1)));
  const stbdPath = [[fb - .02, railY, dh + .045], ...arc(cxf, czf, Rf, 0, Math.PI/2, railY, 8), ...line(cxa, cxf, 1, railY).reverse().slice(1, -1), ...arc(cxa, cza, Ra, Math.PI/2, Math.PI, railY, 12), [sx0, railY, endZ]];
  coaming(stbdPath, true);
  fan([fb - .005, faceZ(fb) - .005], arc(cxf, czf, Rf, 0, Math.PI/2, railY, 8), railY - .01);
  igrid(arc(cxa, cza, Ra, Math.PI/2, Math.PI, railY - .01, 12).map(p => [p, [p[0], p[1], hin(p[0], p[1]) - .01]]), intMat.wood, UV.xz);   // the shelf behind the curved aft end
  rblock([sx0, (SOLE + railY)/2 + .01, endZ], [.06, railY - SOLE + .02, .06], .022, intMat.trim);   // rounded end post at the aisle (saloon-starboard.jpg)
  const sm = (sx0 + fb)/2;
  clipCorner(seat(sx0 + .01, sm, St.inner - .012, reach(sx0, sm)), cxa, cza, Ra - .01, -1, 1);
  clipCorner(seat(sm, fb - .02, St.inner - .012, reach(sm, fb - .02)), cxf, czf, Rf - .01, 1, 1);
  hullBacks(cxa, cxf, 2, 1);
  backrest(fb - .02 - back, (St.inner + czf)/2 + .06, .4, -1, 0);                                 // the forward end, against the bulkhead
  { const a = Math.PI/4, r = Rf - back - .01; backrest(cxf + r*Math.cos(a), czf + r*Math.sin(a), .24, -Math.cos(a), -Math.sin(a), { cols: 1 }); }

  /* ---------- Lockers and bookshelves above both seats ---------- */
  const SH = INT.shelf, yB = Lk.bottom, yT = x => deckLevel(x, houseHalf(x)) - .07;
  function lockers(s, x0, x1, kinds, P = G.ceiling) {               // upper joinery lives with the ceiling, so the cutaway shows the seats
    const top = Math.min(...span(x0, x1, 8).map(yT)), H = top - yB, nominal = kinds.map(k => k === 'shelf' ? .66 : .3), k0 = (x1 - x0)/nominal.reduce((a, b) => a + b, 0);
    let x = x0, seed = s > 0 ? 300 : 200;
    kinds.forEach((kind, i) => {
      const xa = x, xb = x + nominal[i]*k0; x = xb;
      const za = s*faceZ(xa), zb = s*faceZ(xb), dx = xb - xa, dz = zb - za, len = Math.hypot(dx, dz), n = s > 0 ? [dz/len, -dx/len] : [-dz/len, dx/len];
      const c = [(xa + xb)/2, (yB + top)/2, (za + zb)/2], ry = facing(n[0], n[1]);
      if (kind === 'shelf') {
        const g = holder(c, ry, P), sw = Math.min(SH.width, len - .08);
        iput(slabGeo(len, H, .016, .002, .002, [hole(sw, SH.height, SH.corner)]), intMat.wood, g).position.z = .006;
        iput(cached(`rec${sw.toFixed(3)}`, () => { const b = new T.BoxGeometry(sw + .03, SH.height + .03, SH.depth); b.setIndex([...b.index.array].filter((_, j) => j < 24 || j >= 30)); b.translate(0, 0, -SH.depth/2); return meterUV(b); }), intMat.woodDim, g);
        const bk = iput(booksGeo(sw - .04, seed++, .15, SH.height - .03, .17), intMat.books, g); bk.position.set(-sw/2 + .02, -SH.height/2 - .012, -.035);
        iput(railGeo([[-sw/2 - .01, -SH.height/2 + SH.bar, .0], [sw/2 + .01, -SH.height/2 + SH.bar, .0]], rrProf(.03, .022, .009)), intMat.trim, g);
      } else {
        wall([xa, za], [xb, zb], yB, top, intMat.wood, 6, P);
        door([c[0], c[1], c[2]], len - .022, H - .05, ry, { hinge: i % 2 ? 'right' : 'left', parent: P });
      }
    });
    // bottom nosing where no seat rail runs, and the ledge on top under the port lights, with its rounded edge (saloon-starboard.jpg)
    const xs = span(x0, x1, Math.ceil((x1 - x0)/.05));
    igrid(xs.map(xx => [[xx, top + .01, s*(faceZ(xx) - .05)], [xx, top + .01, s*hin(xx, top + .01)]]), intMat.wood, UV.xz, P);
    rail(xs.map(xx => [xx, top + .004, s*(faceZ(xx) - .05)]), PROF.nosing, intMat.trim, P);
  }
  lockers(-1, partX + .004, fb - .02, ['door', 'door', 'door', 'shelf', 'door', 'door']);
  lockers(1, 4.12, fb - .02, ['door', 'door', 'door', 'shelf', 'door', 'door']);
  rail(line(4.12, sx0 + .02, 1, yB - .012), PROF.nosing);                                        // over the end of the settee, aft of the coaming

  /* ---------- Forward bulkhead: door, painting, barometer and clock, reading lights ---------- */
  const doorTop = SOLE + 1.74, ceilY = HO.roof - .045;
  [1, -1].forEach(s => igrid(span(SOLE, ceilY, 10).map(y => [[fb, y, s*(dh + .03)], [fb, y, s*Math.max(dh + .03, hin(INT.forwardBulkhead, y))]]), intMat.wood, UV.zy));
  igrid(span(-dh - .04, dh + .04, 4).map(z => [[fb, doorTop + .03, z], [fb, ceilY, z]]), intMat.wood, UV.zy);
  [1, -1].forEach(s => rblock([fb - .006, (SOLE + doorTop)/2 + .02, s*(dh + .02)], [.04, doorTop - SOLE + .04, .045], .012, intMat.trim));   // jambs
  rblock([fb - .006, doorTop + .02, 0], [.04, .045, 2*dh + .085], .012, intMat.trim, 'x');                                   // head
  door([fb + .004, SOLE + .02 + (doorTop - SOLE - .03)/2, 0], 2*dh - .012, doorTop - SOLE - .03, facing(-1, 0), { panels: 2, hole: false, handle: .1, hinge: 'right' });
  const BF = INT.bulkheadFittings, [pz, py, pw, ph] = BF.painting;
  { const g = holder([fb, SOLE + py, pz], facing(-1, 0));
    iput(slabGeo(pw + .09, ph + .09, .03, .006, .009, [hole(pw - .004, ph - .004, .002)]), intMat.gilt, g).position.z = .016;
    iput(new T.PlaneGeometry(pw, ph), intMat.painting, g).position.z = .006; }
  { const [cz, cy] = BF.clocks, g = holder([fb, SOLE + cy, cz], facing(-1, 0));
    iput(slabGeo(.19, .37, .024, .04, .008), intMat.trim, g).position.z = .012;
    [[.085, 0], [-.085, 1]].forEach(([y, k]) => {
      const bz = iput(cached('bezel', () => new T.TorusGeometry(.058, .009, 10, 40)), intMat.brass, g); bz.position.set(0, y, .03);
      const f = iput(cached('dial' + k, () => { const d = new T.CircleGeometry(.056, 40), U = d.attributes.uv; for (let i = 0; i < U.count; i++) U.setX(i, U.getX(i)*.5 + k*.5); return d; }), intMat.dials, g); f.position.set(0, y, .027);
    }); }
  BF.lamps.forEach(([z, y]) => readingLight([fb, SOLE + y, z], -1, 0));

  /* ---------- Grab poles and the grab rail under the coachroof ---------- */
  [[INT.pole.x, INT.pole.z], [INT.pole2.x, INT.pole2.z]].forEach(([x, z]) => {
    const top = intCeil(x, Math.abs(z)), r = INT.pole.r, pg = new T.CylinderGeometry(r, r, top - SOLE, 24, 1, true), U = pg.attributes.uv;
    for (let i = 0; i < U.count; i++) U.setXY(i, U.getX(i)*2*Math.PI*r, U.getY(i)*(top - SOLE));
    const p = iput(pg, intMat.trim); p.position.set(x, (top + SOLE)/2, z);
    [SOLE + .015, top - .015].forEach(y => { const c = iput(cached('collar', () => new T.CylinderGeometry(r + .012, r + .016, .03, 24)), intMat.trim); c.position.set(x, y, z); });
  });
  { const slots = [-.45, -.15, .15, .45].map(cx => hole(.22, .032, .016, cx, .008));
    iput(slabGeo(1.25, .075, .026, .03, .007, slots, 'x'), intMat.trim, G.ceiling).position.set(4.95, HO.roof - .04 - .04, .16); }
})();
