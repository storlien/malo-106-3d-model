/* ===== Interior, part 2a: the saloon =====
   A U-shaped dinette to port round a mahogany drop-leaf table, and a straight settee to starboard whose ends curve round
   ("bathtub"), both inside a mahogany coaming with a rounded rail on top; lockers and stadium-shaped bookshelves above them;
   the forward bulkhead with its door, the painting, the barometer and clock and two reading lights; two grab poles and the
   grab rail under the coachroof. From saloon-port.jpg, saloon-wide.jpg, saloon-starboard.jpg and the brochure. */
(function saloon() {
  const D = INT.dinette, St = INT.settee, Tb = INT.table, Lk = INT.lockers, CU = INT.curves, B = INT.backrest;
  const fb = INT.forwardBulkhead - .015, DR = INT.door, MP = INT.mastPost;                     // saloon face of the forward bulkhead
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
  const legIn = -D.legInner, fwdIn = -INT.fwdLegInner, postIn = -MP.half - .004, aftLegEnd = D.aft + .60, fwdLegStart = D.fwd - .52;
  hullBlock(D.aft, fb, SOLE, base, D.inner, -1, intMat.wood);                                  // the long seat base, its front to the table
  rblock([(partX + aftLegEnd)/2, (SOLE + base)/2, (legIn - D.inner)/2], [aftLegEnd - partX, base - SOLE, D.inner + legIn], .012, intMat.wood, 'x');
  rblock([(fwdLegStart + fb)/2, (SOLE + base)/2, (fwdIn - D.inner)/2], [fb - fwdLegStart, base - SOLE, D.inner + fwdIn], .012, intMat.wood, 'x');
  door([(partX + aftLegEnd)/2 + .02, SOLE + .19, legIn], .32, .24, facing(0, 1));            // locker in the end of the aft leg
  // the coaming, with the same curves as the starboard one: from the galley partition round the aft corner, along the hull, round the
  // forward corner and along the bulkhead to the mast post
  const Rp = CU.fwd, cxp = fb - .02 - Rp, czp = -(faceZ(cxp) - Rp), Rq = CU.aft, xq = D.aft, cxq = xq + Rq, czq = -(faceZ(cxq) - Rq);
  const aftArc = arc(cxq, czq, Rq, -Math.PI, -Math.PI/2, railY, 12);
  const portPath = [[xq, railY, legIn - .01], ...aftArc, ...line(cxq, cxp, -1, railY).slice(1, -1), ...arc(cxp, czp, Rp, -Math.PI/2, 0, railY, 12), [fb - .02, railY, postIn]];
  coaming(portPath, true);
  fan([fb - .005, -(faceZ(fb) - .005)], arc(cxp, czp, Rp, -Math.PI/2, 0, railY, 12), railY - .01);
  igrid(aftArc.map(p => [[p[0], railY - .01, p[2]], [p[0], railY - .01, -(hin(p[0], railY - .01) - .01)]]), intMat.wood, UV.xz);   // the shelf behind the curved aft corner
  // galley partition behind the aft leg, up to its own rail, ending at the second grab pole (galley.jpg, brochure)
  const pz0 = INT.pole2.z, pOut = y => -(hin(partX, y) - .006);
  [partX, partX - .1].forEach(x => igrid(span(SOLE, partY, 8).map(y => [[x, y, pz0], [x, y, pOut(y)]]), intMat.wood, UV.zy));
  rail(span(pz0, -(hin(partX - .05, partY) - .02), 20).map(z => [partX - .05, partY, z]), rrProf(.13, .036, .016));
  // cushions: the two legs and the long seat, button-tufted with piped edges (saloon-port.jpg)
  // z1 is as far out as a straight cushion can go; its outboard edge is then drawn out along the curve of the hull, so no gap opens at the back
  const seat = (x0, x1, z0, z1, o) => {
    const c = cushion([(x0 + x1)/2, base + D.cushion/2, (z0 + z1)/2], [x1 - x0, D.cushion, Math.abs(z1 - z0)], 0, o), sg = Math.sign(z1), a = Math.abs(z1), half = (Math.abs(z0) + a)/2;
    c.children.forEach(m => {
      const out = (x, z) => { const t = clamp((Math.abs(z) - half)/(a - half), 0, 1); return z + sg*t*Math.max(0, boardZ(clamp(x, x0, x1), seatTop + .02) - .006 - a); };
      if (!m.isMesh || m.geometry.userData.shared) { m.position.z = out(m.position.x + c.position.x, m.position.z + c.position.z) - c.position.z; return; }
      const P = m.geometry.attributes.position; for (let i = 0; i < P.count; i++) P.setZ(i, out(P.getX(i) + c.position.x, P.getZ(i) + c.position.z) - c.position.z);
      P.needsUpdate = true;
    });
    return c;
  };
  clipCorner(seat(partX + .006, aftLegEnd, legIn - .004, -reach(partX, aftLegEnd)), cxq, czq, Rq - .01, -1, -1);
  seat(aftLegEnd, (aftLegEnd + fwdLegStart)/2, -D.inner + .012, -reach(aftLegEnd, (aftLegEnd + fwdLegStart)/2));
  seat((aftLegEnd + fwdLegStart)/2, fwdLegStart, -D.inner + .012, -reach((aftLegEnd + fwdLegStart)/2, fwdLegStart));
  clipCorner(seat(fwdLegStart, fb - .02, fwdIn - .004, -reach(fwdLegStart, fb - .02)), cxp, czp, Rp - .008, 1, -1);
  /* Backrests: one continuous upholstered back per seat, leaning back against the coaming and curving smoothly round every corner
     (saloon-port.jpg, saloon-wide.jpg, saloon-starboard.jpg): swept along a plan path, button-tufted, piped along its front edges. */
  const Bk = INT.backrest, th2 = Bk.thick/2 + .012, off = Bk.thick/2*Math.cos(Bk.tilt) + Bk.height*Math.sin(Bk.tilt) + .006,   // off: path to a flat bulkhead, so the leaning top stays clear of it
    hullAt = (x, s) => s*(boardZ(x, seatTop + .2) - th2);
  const roundPath = (pts, corners) => {               // pts: plan polyline [x, z]; corners: {index: radius}, cut back and bridged by a curve
    let out = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      const r = corners[i];
      if (!r) { out.push(pts[i]); continue; }
      const p = pts[i], prev = out[out.length - 1];
      let j = i + 1; while (j < pts.length - 1 && Math.hypot(pts[j][0] - p[0], pts[j][1] - p[1]) < r) j++;
      const nxt = pts[j], dA = Math.hypot(prev[0] - p[0], prev[1] - p[1]), dB = Math.hypot(nxt[0] - p[0], nxt[1] - p[1]), rr = Math.min(r, dA*.9, dB*.9);
      const u = [p[0] + (prev[0] - p[0])*rr/dA, p[1] + (prev[1] - p[1])*rr/dA], w = [p[0] + (nxt[0] - p[0])*rr/dB, p[1] + (nxt[1] - p[1])*rr/dB];
      for (let k = 0; k <= 12; k++) { const t = k/12, m = 1 - t; out.push([m*m*u[0] + 2*m*t*p[0] + t*t*w[0], m*m*u[1] + 2*m*t*p[1] + t*t*w[1]]); }
      i = j - 1;
    }
    // even spacing, so the sweep and the buttons run smoothly
    const L = [0]; for (let i = 1; i < out.length; i++) L.push(L[i - 1] + Math.hypot(out[i][0] - out[i - 1][0], out[i][1] - out[i - 1][1]));
    const n = Math.ceil(L[L.length - 1]/.025), res = [];
    for (let k = 0, i = 0; k <= n; k++) { const d = L[L.length - 1]*k/n; while (i < L.length - 2 && L[i + 1] < d) i++; const f = (d - L[i])/Math.max(1e-9, L[i + 1] - L[i]); res.push([lerp(out[i][0], out[i + 1][0], f), lerp(out[i][1], out[i + 1][1], f)]); }
    return res;
  };
  const CAP = .03;                                    // how far the rounded end reaches past the path
  const sweptBack = plan => {
    const ct = Math.cos(Bk.tilt), st = Math.sin(Bk.tilt), H = Bk.height, T2 = Bk.thick/2, lean = (q0, q1) => [q0*ct - q1*st, q0*st + q1*ct];   // the top leans back, towards the coaming
    const prof = rrProf(Bk.thick, H, .04, 4, H/2).map(([a, b]) => lean(a, b));
    const path = plan.map(([x, z]) => [x, seatTop, z]);
    const body = iput(railGeo(path, prof, false, true), intMat.cushion); body.userData.keepNormals = true;
    // the ends are closed with a rounded, upholstered face
    const raw = rrProf(Bk.thick, H, .04, 4, H/2), m = raw.length, er = CAP;
    [0, path.length - 1].forEach(i => {
      const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[2] - a[2]), tx = (b[0] - a[0])/l, tz = (b[2] - a[2])/l, sg = i ? 1 : -1, pos = [], uv = [], idx = [], K = 6;
      for (let k = 0; k <= K + 1; k++) {
        const g = Math.min(k, K)/K*Math.PI/2, ins = er*(1 - Math.cos(g)), al = sg*er*Math.sin(g), f = k > K ? 0 : 1;
        raw.forEach(([u, w]) => { const [q0, q1] = lean(f*u*(1 - 2*ins/Bk.thick), H/2 + f*(w - H/2)*(1 - 2*ins/H)); pos.push(path[i][0] - tz*q0 + tx*al, path[i][1] + q1, path[i][2] + tx*q0 + tz*al); uv.push(q0, q1); });
      }
      for (let k = 0; k <= K; k++) for (let j = 0; j < m; j++) { const p = k*m + j, q = k*m + (j + 1) % m, r = p + m, s = q + m; if (i) idx.push(p, r, q, q, r, s); else idx.push(p, q, r, q, s, r); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
      iput(g, intMat.cushion).userData.keepNormals = true;
    });
    // piping along the front top and bottom edges
    const pipe = (q0, q1) => { const c = lean(q0, q1); return span(0, 2*Math.PI, 7).map(a => [c[0] + .0045*Math.cos(a), c[1] + .0045*Math.sin(a)]); };
    [[T2 - .012, H - .012], [T2 - .012, .014]].forEach(([a, b]) => { iput(railGeo(path, pipe(a, b)), intMat.cushion).userData.keepNormals = true; });
    // buttons on the front face, two rows, about a pitch apart along the path
    const bg = cached('button', () => new T.SphereGeometry(.0095, 8, 5).scale(1, .45, 1)), up = new V3(0, 1, 0), step = Math.round(INT.cushionLook.pitch/.025);
    for (let i = Math.round(step/2); i < path.length - 2; i += step) {
      const a = path[i - 1], b = path[i + 1], t = new V3(b[0] - a[0], 0, b[2] - a[2]).normalize(), o = new V3().crossVectors(t, up).normalize();
      const nrm = new V3().copy(o).multiplyScalar(ct).addScaledVector(up, st).normalize();
      [H*.32, H*.68].forEach(h => { const [q0, q1] = lean(T2 - .001, h), m = iput(bg, intMat.button); m.position.set(path[i][0] + o.x*q0, seatTop + q1, path[i][2] + o.z*q0); m.quaternion.setFromUnitVectors(up, nrm); });
    }
  };
  // the seat back's plan path from the forward corner, aft along the hull and round the aft corner, the same on both sides (s: +1 starboard):
  // the corners keep to the coaming's own arcs, so the back stays inside the curved rail
  const hullBack = (s, cxA, czA, RA, cxF, czF, RF) => {
    const turn = (cx, cz, R, a0, a1) => arc(cx, s*cz, R - off, a0, a1, 0, 12).map(([x, , z]) => [x, s*z]);
    const near = x => 1 - clamp(Math.min(cxF - x, x - cxA)/.35, 0, 1), hull = span(cxF, cxA, 30).slice(1, -1).map(x => [x, s*lerp(Math.abs(hullAt(x, s)), faceZ(x) - off, near(x))]);
    return [...turn(cxF, czF, RF, 0, Math.PI/2), ...hull, ...turn(cxA, czA, RA, Math.PI/2, Math.PI)];
  };
  { // port: from the aft leg's inner end along the galley partition, round into the hull, along it, round the forward corner, along the bulkhead
    const xP = xq + off, xF = fb - .02 - off;
    sweptBack(roundPath([[xP, legIn - .012 - CAP], ...hullBack(-1, cxq, czq, Rq, cxp, czp, Rp).reverse(), [xF, postIn - .004 - CAP]], {}));
  }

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
  const Rf = CU.fwd, Ra = CU.aft, sx0 = St.aft, cxf = fb - .02 - Rf, czf = faceZ(cxf) - Rf, cxa = sx0 + Ra, cza = faceZ(cxa) - Ra, endZ = St.inner + .03;
  hullBlock(sx0, fb, SOLE, base, St.inner, 1, intMat.wood);
  [4.36, 4.80, 5.24, 5.68].forEach(x => drawer([x, SOLE + .175, St.inner], .38, .16, facing(0, -1)));
  const endF = St.inner - .022;                                       // the end board at the settee's forward corner
  const stbdPath = [[fb - .02, railY, endF], ...arc(cxf, czf, Rf, 0, Math.PI/2, railY, 8), ...line(cxa, cxf, 1, railY).reverse().slice(1, -1), ...arc(cxa, cza, Ra, Math.PI/2, Math.PI, railY, 12), [sx0, railY, endZ]];
  coaming(stbdPath, true);
  fan([fb - .005, faceZ(fb) - .005], arc(cxf, czf, Rf, 0, Math.PI/2, railY, 8), railY - .01);
  igrid(arc(cxa, cza, Ra, Math.PI/2, Math.PI, railY - .01, 12).map(p => [p, [p[0], p[1], hin(p[0], p[1]) - .01]]), intMat.wood, UV.xz);   // the shelf behind the curved aft end
  rblock([sx0, (SOLE + railY)/2 + .01, endZ], [.06, railY - SOLE + .02, .06], .022, intMat.trim);   // rounded end post at the aisle (saloon-starboard.jpg)
  { const w = off + .075, x = fb - w/2, y0 = footAt(fb - .005, endF + .011, SOLE, base), y1 = railY + .012;      // it closes the end of the seat back, from the rail down (saloon-starboard.jpg)
    rblock([x, (y0 + y1)/2, endF], [w, y1 - y0, .022], .008, intMat.trim); }
  const sm = (sx0 + fb)/2;
  clipCorner(seat(sx0 + .01, sm, St.inner - .012, reach(sx0, sm)), cxa, cza, Ra - .01, -1, 1);
  clipCorner(seat(sm, fb - .02, St.inner - .012, reach(sm, fb - .02)), cxf, czf, Rf - .01, 1, 1);
  { // starboard: from the aisle along the bulkhead, round the forward corner, aft along the hull and round the curved aft end
    const xF = fb - .02 - off, xA = sx0 + off;
    sweptBack(roundPath([[xF, endF + .013 + CAP], ...hullBack(1, cxa, cza, Ra, cxf, czf, Rf), [xA, St.inner + .05 + CAP]], {}));
  }

  /* ---------- Lockers and bookshelves above both seats ---------- */
  const SH = INT.shelf, yB = Lk.bottom, yT = x => deckLevel(x, houseHalf(x)) - .07;
  function lockers(s, x0, x1, kinds, P = IG) {                     // with the furniture, so the cutaway shows them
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
  lockers(1, sx0 + .004, fb - .02, ['door', 'door', 'door', 'shelf', 'door', 'door']);
  rail(line(sx0 + .01, cxa, 1, yB - .012), PROF.nosing);                                        // over the end of the settee, aft of the coaming

  /* ---------- Forward bulkhead: door, painting, barometer and clock, reading lights ---------- */
  const doorTop = SOLE + 1.74, ceilY = HO.roof - .045;
  { // each side of the door, up to the ceiling: the coachroof inboard, the underside of the side deck outboard; out to the hull at every height
    const hb = INT.forwardBulkhead, step = roofHalf(hb) - .03, zOut = hin(hb, sheerY(hb) - .04);
    [[1, DR.stbd + .03], [-1, MP.half - .01]].forEach(([s, z0]) => { const zs = [...span(z0, zOut, 24), step - .0015, step + .0015].filter(z => z >= z0 && z <= zOut).sort((a, b) => a - b);
      igrid(zs.map(z => span(SOLE, intCeil(fb, z) - .002, 60).map(y => [fb, y, s*Math.max(z0, Math.min(z, hin(hb, y)))])), intMat.wood, UV.zy); }); }
  igrid(span(DR.port - .02, DR.stbd + .04, 4).map(z => [[fb, doorTop + .03, z], [fb, ceilY, z]]), intMat.wood, UV.zy);
  // the mast post stands on the centreline through the bulkhead, from the keel up to the deck under the mast; it is the door's port jamb (brochure plan, saloon-wide.jpg)
  { const top = Math.min(intCeil(MP.aft, 0), intCeil(MP.fwd, 0)) - .001; rblock([(MP.aft + MP.fwd)/2, (SOLE + top)/2, 0], [MP.fwd - MP.aft, top - SOLE, 2*MP.half], .012, intMat.trim); }
  const dc = (DR.port + DR.stbd)/2, dw = DR.stbd - DR.port;
  const jy = footAt(fb + .014, DR.stbd + .0425, SOLE, SOLE + .3), jt = doorTop + .04; rblock([fb - .006, (jy + jt)/2, DR.stbd + .02], [.04, jt - jy, .045], .012, intMat.trim);   // starboard jamb
  rblock([fb - .006, doorTop + .02, dc + .02], [.04, .045, dw + .045], .012, intMat.trim, 'x');                                   // head
  const dy = Math.max(SOLE + .005, footAt(fb - .005, DR.stbd, SOLE, SOLE + .3) + .006), dt = doorTop - .01;           // the sill clears the hull at the starboard corner
  door([fb + .004, (dy + dt)/2, dc], dw - .012, dt - dy, facing(-1, 0), { panels: 2, hole: false, handle: .1, hinge: 'right' });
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

  /* ---------- The two poles, the strip of wood across the ceiling over them, and the grab rail under the coachroof ---------- */
  const PB = INT.poleBeam;
  { const w = roofHalf(INT.pole.x) - .035; rail(span(-w, w, 40).map(z => [INT.pole.x, intCeil(INT.pole.x, Math.abs(z)) - PB.thick/2, z]), rrProf(PB.width, PB.thick, .005), intMat.trim, G.ceiling); }
  [[INT.pole.x, INT.pole.z], [INT.pole2.x, INT.pole2.z]].forEach(([x, z]) => {
    const top = intCeil(x, Math.abs(z)) - PB.thick, r = INT.pole.r, pg = new T.CylinderGeometry(r, r, top - SOLE, 24, 1, true), U = pg.attributes.uv;
    for (let i = 0; i < U.count; i++) U.setXY(i, U.getX(i)*2*Math.PI*r, U.getY(i)*(top - SOLE));
    const p = iput(pg, intMat.trim); p.position.set(x, (top + SOLE)/2, z);
    [SOLE + .015, top - .015].forEach(y => { const c = iput(cached('collar', () => new T.CylinderGeometry(r + .012, r + .016, .03, 24)), intMat.trim); c.position.set(x, y, z); });
  });
  { const slots = [-.45, -.15, .15, .45].map(cx => hole(.22, .032, .016, cx, .008));
    iput(slabGeo(1.25, .075, .026, .03, .007, slots, 'x'), intMat.trim, G.ceiling).position.set(4.95, HO.roof - .04 - .04, .16); }
})();
