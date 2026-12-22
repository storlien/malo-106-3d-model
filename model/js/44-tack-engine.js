/* Cloth simulation of the genoa in a tack (extended position-based dynamics, many small steps).
   The sail is a mesh of mass points held to its cut shape by stiff cloth threads, softer on the bias, with a little bending stiffness.
   Wind presses on every panel from the apparent wind, less the panel's own speed; two sheets lead from the clew to the side decks, the old
   one let go and the new one hauled in with a limited pull. Cloth and sheets are stopped by the mast, spreaders, stays, shrouds, the radome and
   its bracket, with friction. The sail always starts to starboard here; a tack the other way is the mirror image, which tackInputs sets up.
   Self-contained on purpose: the page runs it in a worker, and tack/compute.mjs runs it for every radar position. */
function tackEngine(I) {
  const nu = I.nu, nv = I.nv, W = nu + 1, N = W*(nv + 1), M = I.ropeN, NP = N + 2*M, S = I.set, h = 1/(60*S.sub), h2 = h*h;
  const p = new Float64Array(NP*3), q = new Float64Array(NP*3), v = new Float64Array(NP*3), im = new Float64Array(NP), f = new Float64Array(NP*3), rest = Float64Array.from(I.pts);
  const id = (i, j) => j*W + i, clew = id(nu, 0), dist = (A, a, b) => Math.hypot(A[a*3] - A[b*3], A[a*3 + 1] - A[b*3 + 1], A[a*3 + 2] - A[b*3 + 2]);
  // start swung well out to starboard, clear of the shrouds, and let the sheet draw it in
  const x0 = rest[0], y0 = rest[1], lx = rest[id(0, nv)*3] - x0, ly = rest[id(0, nv)*3 + 1] - y0, ll = Math.hypot(lx, ly), ax = [lx/ll, ly/ll, 0], ca = Math.cos(S.swing), sa = Math.sin(S.swing);
  for (let k = 0; k < N; k++) { const r = [rest[k*3] - x0, rest[k*3 + 1] - y0, rest[k*3 + 2]], d = r[0]*ax[0] + r[1]*ax[1], c = [ax[1]*r[2], -ax[0]*r[2], ax[0]*r[1] - ax[1]*r[0]];
    for (let a = 0; a < 3; a++) p[k*3 + a] = r[a]*ca + c[a]*sa + ax[a]*d*(1 - ca) + (a === 0 ? x0 : a === 1 ? y0 : 0); }
  // masses: cloth and the air that moves with it
  const m = new Float64Array(NP);
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = id(i, j), b = id(i + 1, j), c = id(i, j + 1), d = id(i + 1, j + 1), e1 = [0, 1, 2].map(k => rest[d*3 + k] - rest[a*3 + k]), e2 = [0, 1, 2].map(k => rest[c*3 + k] - rest[b*3 + k]);
    const A = .5*Math.hypot(e1[1]*e2[2] - e1[2]*e2[1], e1[2]*e2[0] - e1[0]*e2[2], e1[0]*e2[1] - e1[1]*e2[0]); [a, b, c, d].forEach(k => { m[k] += A*S.cloth/4; }); }
  for (let j = 0; j <= nv; j++) m[id(nu, j)] += S.leechTape*I.leech/nv;
  m[clew] += .25;
  for (let k = N; k < NP; k++) m[k] = S.rope*I.sheetLen/M;
  for (let k = 0; k < NP; k++) im[k] = 1/m[k];
  for (let j = 0; j <= nv; j++) im[id(0, j)] = 0;                    // the luff stays in its foil on the forestay
  // threads
  const ca_ = [], cb_ = [], cl_ = [], cc_ = [], cs_ = [], add = (a, b, comp, both) => { ca_.push(a); cb_.push(b); cl_.push(dist(rest, a, b)); cc_.push(comp/h2); cs_.push(both ? 1 : 0); };
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    if (i < nu) add(id(i, j), id(i + 1, j), S.stretch, 1); if (j < nv) add(id(i, j), id(i, j + 1), S.stretch, 1);
    if (i < nu && j < nv) { add(id(i, j), id(i + 1, j + 1), S.shear, 1); add(id(i + 1, j), id(i, j + 1), S.shear, 1); }
    if (i < nu - 1) add(id(i, j), id(i + 2, j), S.bend, 1); if (j < nv - 1) add(id(i, j), id(i, j + 2), S.bend, 1);
  }
  // the clew is a stiff patch of many layers: it does not curl round a shroud the way the plain cloth does
  { const near = []; for (let k = 0; k < N; k++) if (dist(rest, clew, k) < S.patch) near.push(k); near.forEach((a, i) => near.slice(i + 1).forEach(b => add(a, b, S.patchBend, 1))); }
  // Dacron hardly stretches, but short threads alone pass a pull on too slowly: no point may be further from the luff, the head or the clew than the cloth between allows
  const ta = [], tb = [], tl = [], tie = (a, b, l) => { ta.push(a); tb.push(b); tl.push(l*1.004); }, along = (n, at) => { let l = 0; for (let k = 1; k <= n; k++) l += dist(rest, at(k - 1), at(k)); return l; };
  for (let j = 0; j <= nv; j++) for (let i = 2; i <= nu; i++) tie(id(0, j), id(i, j), along(i, k => id(k, j)));
  for (let j = 0; j < nv - 1; j++) for (const i of [nu, nu - 1, Math.round(nu*.8), Math.round(nu*.6)]) tie(id(i, nv), id(i, j), along(nv - j, k => id(i, nv - k)));
  for (let j = 2; j < nv; j++) tie(clew, id(nu, j), along(j, k => id(nu, k)));
  const TA = Int32Array.from(ta), TB = Int32Array.from(tb), TL = Float64Array.from(tl), NT = TA.length;
  const CA = Int32Array.from(ca_), CB = Int32Array.from(cb_), CL = Float64Array.from(cl_), CC = Float64Array.from(cc_), NC = CA.length;
  // the two sheets: 0 the old one (starboard), 1 the new one (port), each a chain from the clew to its block
  const cx = p[clew*3], cy = p[clew*3 + 1], cz = p[clew*3 + 2], B = [I.block, [I.block[0], I.block[1], -I.block[2]]], chain = [N, N + M];
  const lay = (s, way) => { const d = [0]; for (let i = 1; i < way.length; i++) d.push(d[i - 1] + Math.hypot(...way[i].map((c, a) => c - way[i - 1][a]))); const T = d[d.length - 1];
    for (let k = 0; k < M; k++) { const D = T*(k + 1)/M; let i = 1; while (i < d.length - 1 && d[i] < D) i++; const g = (D - d[i - 1])/(d[i] - d[i - 1]); for (let a = 0; a < 3; a++) p[(chain[s] + k)*3 + a] = way[i - 1][a] + (way[i][a] - way[i - 1][a])*g; } im[chain[s] + M - 1] = 0; return T; };
  const L = [lay(0, [[cx, cy, cz], B[0]]), lay(1, [[cx, cy, cz], ...I.lazy, B[1]]) + .6];
  const taken = (() => { let T = S.slack, a = I.home; for (const b of [...I.lazy, B[1]]) { T += Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); a = b; } return T; })();   // the crew takes up the new sheet before the tack
  // edges that can meet a wire: along the cloth and along the sheets; up the cloth for the spreaders
  const ea = [], eb = [], va = [], vb = []; for (let j = 0; j <= nv; j++) for (let i = 0; i < nu; i++) { ea.push(id(i, j)); eb.push(id(i + 1, j)); }
  [0, 1].forEach(s => { ea.push(clew); eb.push(chain[s]); for (let k = 0; k < M - 1; k++) { ea.push(chain[s] + k); eb.push(chain[s] + k + 1); } });
  for (let j = 0; j < nv; j++) for (let i = 1; i <= nu; i++) { va.push(id(i, j)); vb.push(id(i, j + 1)); }
  const EA = Int32Array.from(ea), EB = Int32Array.from(eb), VA = Int32Array.from(va), VB = Int32Array.from(vb), sailE = nu*(nv + 1);
  q.set(p);

  /* ---------- Contacts. What pushes, how hard, and how far the cloth slides under it ---------- */
  const KIND = ['radar', 'cutter', 'mast', 'spreader', 'shroud'], load = new Float64Array(5), soft = new Float64Array(5), slideW = new Float64Array(5), stat = KIND.map(() => ({ time: 0, peak: 0, impulse: 0, work: 0, uMin: 1, uMax: 0, yMin: 99, yMax: 0, under: 0, leech: 0, atLeech: false, isUnder: false, first: -1 }));
  const wear = new Float64Array(N), press = new Float64Array(N);
  const fric = (ids, ws, nn, nx, ny, nz, corr, mu, kind, C, radar) => {            // after a push of 'corr' along the normal: hold back the sliding, and book it
    let sx = 0, sy = 0, sz = 0, inv = 0; for (let k = 0; k < nn; k++) { const a = ids[k]*3, w = ws[k]; sx += w*(p[a] - q[a]); sy += w*(p[a + 1] - q[a + 1]); sz += w*(p[a + 2] - q[a + 2]); inv += w*w*im[ids[k]]; }
    const d = sx*nx + sy*ny + sz*nz; sx -= d*nx; sy -= d*ny; sz -= d*nz; const sl = Math.hypot(sx, sy, sz), F = C/h2; load[kind] += F;
    if (sl > 1e-9 && inv > 0) { const g = Math.min(1, mu*corr/sl)/inv; for (let k = 0; k < nn; k++) { const a = ids[k]*3, w = ws[k]*im[ids[k]]*g; p[a] -= w*sx; p[a + 1] -= w*sy; p[a + 2] -= w*sz; } }
    slideW[kind] += mu*F*sl; if (radar) for (let k = 0; k < nn; k++) if (ids[k] < N) { wear[ids[k]] += ws[k]*F*sl; press[ids[k]] += ws[k]*F; }
  };
  const ID = [0, 0, 0, 0], WT = [0, 0, 0, 0];
  const where = (kind, a, t, y, under) => { if (a >= N) return; const s = stat[kind], u = Math.min(1, ((a%W) + t)/nu); if (u < s.uMin) s.uMin = u; if (u > s.uMax) s.uMax = u; if (y < s.yMin) s.yMin = y; if (y > s.yMax) s.yMax = y; if (u > S.leechU) s.atLeech = true; if (under) s.isUnder = true; };
  function wires(from = 0) {          // each contact looks at which side the thread was on before the step, so nothing can jump through a wire
    for (const w of I.wires) {
      const kx = (w.b[0] - w.a[0])/(w.b[1] - w.a[1]), kz = (w.b[2] - w.a[2])/(w.b[1] - w.a[1]), foot = Math.min(w.a[1], w.b[1]), lo = foot < 3 ? foot - 1 : foot, hi = Math.max(w.a[1], w.b[1]), R = w.r, reach = .75;
      for (let e = from; e < EA.length; e++) {
        const a = EA[e], b = EB[e], A = a*3, Bq = b*3, ym = (p[A + 1] + p[Bq + 1])*.5; if (ym < lo || ym > hi) continue;
        // both ends measured from the wire at their own height: the gap then runs straight along the thread, so the nearest point is exact on raked wires too
        const ax = p[A] - w.a[0] - kx*(p[A + 1] - w.a[1]), az = p[A + 2] - w.a[2] - kz*(p[A + 1] - w.a[1]); if (ax > reach || ax < -reach || az > reach || az < -reach) continue;
        const dx = p[Bq] - w.a[0] - kx*(p[Bq + 1] - w.a[1]) - ax, dz = p[Bq + 2] - w.a[2] - kz*(p[Bq + 1] - w.a[1]) - az; let t = -(ax*dx + az*dz)/(dx*dx + dz*dz + 1e-12); t = t < 0 ? 0 : t > 1 ? 1 : t;
        const y = p[A + 1] + t*(p[Bq + 1] - p[A + 1]); let nx = ax + t*dx, nz = az + t*dz, d = Math.hypot(nx, nz); if (d >= R + .2) continue;
        const yq = q[A + 1] + t*(q[Bq + 1] - q[A + 1]), ox = q[A] + t*(q[Bq] - q[A]) - w.a[0] - kx*(yq - w.a[1]), oz = q[A + 2] + t*(q[Bq + 2] - q[A + 2]) - w.a[2] - kz*(yq - w.a[1]);
        if (nx*ox + nz*oz < 0 && ox*ox + oz*oz < .09) { d = -d; } if (d >= R || (d < 1e-9 && d > -1e-9)) continue; nx /= d; nz /= d;
        const inv = (1 - t)*(1 - t)*im[a] + t*t*im[b]; if (inv <= 0) continue; const C = (R - d)/inv;
        p[A] += (1 - t)*im[a]*C*nx; p[A + 2] += (1 - t)*im[a]*C*nz; p[Bq] += t*im[b]*C*nx; p[Bq + 2] += t*im[b]*C*nz;
        if (e < sailE) { ID[0] = a; ID[1] = b; WT[0] = 1 - t; WT[1] = t; fric(ID, WT, 2, nx, 0, nz, R - d, S.muRig, w.kind, C); where(w.kind, a, t, y); }
      }
    }
  }
  function bars() {                                                     // spreaders and the radar's bracket: short capsules, tested against threads both ways
    for (const w of I.bars) {
      const ux = w.b[0] - w.a[0], uy = w.b[1] - w.a[1], uz = w.b[2] - w.a[2], uu = ux*ux + uy*uy + uz*uz, x1 = Math.min(w.a[0], w.b[0]) - .6, x2 = Math.max(w.a[0], w.b[0]) + .6, y1 = Math.min(w.a[1], w.b[1]) - .5, y2 = Math.max(w.a[1], w.b[1]) + .5, z1 = Math.min(w.a[2], w.b[2]) - .6, z2 = Math.max(w.a[2], w.b[2]) + .6;
      for (let set = 0; set < 2; set++) { const P = set ? VA : EA, Q = set ? VB : EB, n = set ? VA.length : sailE; for (let e = 0; e < n; e++) {
        const a = P[e], b = Q[e], A = a*3, Bq = b*3; if (p[A + 1] < y1 || p[A + 1] > y2 || p[A] < x1 || p[A] > x2 || p[A + 2] < z1 || p[A + 2] > z2) continue;
        const dx = p[Bq] - p[A], dy = p[Bq + 1] - p[A + 1], dz = p[Bq + 2] - p[A + 2], rx = p[A] - w.a[0], ry = p[A + 1] - w.a[1], rz = p[A + 2] - w.a[2], aa = dx*dx + dy*dy + dz*dz + 1e-12, bb = dx*ux + dy*uy + dz*uz, cc = dx*rx + dy*ry + dz*rz, ff = ux*rx + uy*ry + uz*rz, den = aa*uu - bb*bb;
        let t = den > 1e-9 ? (bb*ff - cc*uu)/den : 0; t = t < 0 ? 0 : t > 1 ? 1 : t; let s = (bb*t + ff)/uu; if (s < 0) { s = 0; t = -cc/aa; } else if (s > 1) { s = 1; t = (bb - cc)/aa; } t = t < 0 ? 0 : t > 1 ? 1 : t;
        let nx = rx + t*dx - s*ux, ny = ry + t*dy - s*uy, nz = rz + t*dz - s*uz; let d = Math.hypot(nx, ny, nz); if (d >= w.r + .1) continue;
        const ox = q[A] + t*(q[Bq] - q[A]) - w.a[0] - s*ux, oy = q[A + 1] + t*(q[Bq + 1] - q[A + 1]) - w.a[1] - s*uy, oz = q[A + 2] + t*(q[Bq + 2] - q[A + 2]) - w.a[2] - s*uz;
        if (nx*ox + ny*oy + nz*oz < 0 && ox*ox + oy*oy + oz*oz < .04) d = -d; if (d >= w.r || (d < 1e-9 && d > -1e-9)) continue; nx /= d; ny /= d; nz /= d;
        const inv = (1 - t)*(1 - t)*im[a] + t*t*im[b]; if (inv <= 0) continue; const C = (w.r - d)/inv, g = (1 - t)*im[a]*C, k = t*im[b]*C;
        p[A] += g*nx; p[A + 1] += g*ny; p[A + 2] += g*nz; p[Bq] += k*nx; p[Bq + 1] += k*ny; p[Bq + 2] += k*nz;
        ID[0] = a; ID[1] = b; WT[0] = 1 - t; WT[1] = t; fric(ID, WT, 2, nx, ny, nz, w.r - d, S.muRig, w.kind, C, w.kind === 0); where(w.kind, a, set ? 0 : t, p[A + 1], w.kind === 0);
      } }
    }
  }
  const D = I.dome, touch = (n) => {                                    // a point of the cloth, given by ID and WT, against the rounded drum of the radome
    let x = 0, y = 0, z = 0, inv = 0; for (let k = 0; k < n; k++) { const a = ID[k]*3, w = WT[k]; x += w*p[a]; y += w*p[a + 1]; z += w*p[a + 2]; inv += w*w*im[ID[k]]; }
    x -= D.x; y -= D.y; z -= D.z; const rho = Math.hypot(x, z), rc = .05, qx = rho - (D.r - rc), qy = Math.abs(y) - (D.h/2 - rc), out = rc + S.thick; if (qx > out || qy > out || inv <= 0) return;
    let nr, ny, d; if (qx > 0 && qy > 0) { const l = Math.hypot(qx, qy); d = l - out; nr = qx/l; ny = qy/l; } else if (qx > qy) { d = qx - out; nr = 1; ny = 0; } else { d = qy - out; nr = 0; ny = 1; }
    if (d >= 0) return; const nx = rho > 1e-9 ? nr*x/rho : 0, nz = rho > 1e-9 ? nr*z/rho : 0, C = -d/inv; if (y < 0) ny = -ny;
    for (let k = 0; k < n; k++) { const a = ID[k]*3, w = WT[k]*im[ID[k]]*C; p[a] += w*nx; p[a + 1] += w*ny; p[a + 2] += w*nz; }
    fric(ID, WT, n, nx, ny, nz, -d, S.muDome, 0, C, true); where(0, ID[0], n > 1 ? .5 : 0, y + D.y, ny < -.6);
  };
  function dome() {
    if (!D) return; const R2 = (D.r + .4)**2;
    for (let j = 0; j < nv; j++) for (let i = 1; i < nu; i++) { const a = id(i, j), A = a*3, y = p[A + 1] - D.y; if (y > .7 || y < -.7) continue; const x = p[A] - D.x, z = p[A + 2] - D.z; if (x*x + z*z > R2) continue;
      const b = id(i + 1, j), c = id(i, j + 1), d = id(i + 1, j + 1);
      ID[0] = a; WT[0] = 1; touch(1); if (i === nu - 1) { ID[0] = b; WT[0] = 1; touch(1); } WT[0] = WT[1] = .5; ID[0] = a; ID[1] = b; touch(2); ID[0] = a; ID[1] = c; touch(2); if (i === nu - 1) { ID[0] = b; ID[1] = d; touch(2); } WT[0] = WT[1] = WT[2] = WT[3] = .25; ID[0] = a; ID[1] = b; ID[2] = c; ID[3] = d; touch(4); }
  }

  /* ---------- One step ---------- */
  let t = 0, pull = 0, freed = false, home = -1, passed = -1, clear = -1; const T0 = S.settle, T1 = T0 + S.turn, homeAt = [I.home[0], I.home[1], -I.home[2]];
  const awa = () => { const k = Math.min(1, Math.max(0, (t - T0)/S.turn)), e = k*k*(3 - 2*k); return S.awa*(1 - 2*e); };       // + = the wind over the port bow, sail to starboard
  function step() {
    const A = awa()*Math.PI/180, lull = 1 - S.lull*(1 - Math.abs(awa())/S.awa), V = I.aws*lull, wx = -V*Math.cos(A), wz = V*Math.sin(A), damp = Math.exp(-S.damp*h);
    f.fill(0);
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = id(i, j)*3, b = a + 3, c = a + W*3, d = c + 3;
      const e1x = p[d] - p[a], e1y = p[d + 1] - p[a + 1], e1z = p[d + 2] - p[a + 2], e2x = p[c] - p[b], e2y = p[c + 1] - p[b + 1], e2z = p[c + 2] - p[b + 2], nx = .5*(e1y*e2z - e1z*e2y), ny = .5*(e1z*e2x - e1x*e2z), nz = .5*(e1x*e2y - e1y*e2x), Ar = Math.hypot(nx, ny, nz) + 1e-9;
      const ux = wx - (v[a] + v[b] + v[c] + v[d])*.25, uy = -(v[a + 1] + v[b + 1] + v[c + 1] + v[d + 1])*.25, uz = wz - (v[a + 2] + v[b + 2] + v[c + 2] + v[d + 2])*.25, un = (ux*nx + uy*ny + uz*nz)/Ar, sp = Math.hypot(ux, uy, uz), F = .6125*S.cp*un*sp/4;
      for (const k of [a, b, c, d]) { f[k] += F*nx; f[k + 1] += F*ny; f[k + 2] += F*nz; } }
    q.set(p);
    for (let k = 0; k < NP; k++) { if (!im[k]) continue; const a = k*3, g = k < N ? 9.81*S.clothOnly/S.cloth : 9.81; for (let c = 0; c < 3; c++) { v[a + c] = (v[a + c] + h*(f[a + c]*im[k] - (c === 1 ? g : 0)))*damp; } const s = Math.hypot(v[a], v[a + 1], v[a + 2]); if (s > 22) { const r = 22/s; v[a] *= r; v[a + 1] *= r; v[a + 2] *= r; } p[a] += h*v[a]; p[a + 1] += h*v[a + 1]; p[a + 2] += h*v[a + 2]; }
    // sheets: the old one is drawn home first, let go as the bow comes up to the wind; the new one follows, as fast as the crew can pull
    if (t < T0) { L[0] = Math.max(I.sheetLen, L[0] - S.haul*1.5*h); L[1] = Math.max(Math.min(taken, L[1]), L[1] - 3*h); } else if (awa() < S.letGo) { freed = true; L[0] = Math.min(I.sheetLen + 9, L[0] + 5*h); }
    if (freed) { const rate = pull < S.hand ? S.haul : pull < S.winch ? S.grind : 0; L[1] = Math.max(I.sheetLen, L[1] - rate*h); }
    for (let k = 0; k < NC; k++) { const a = CA[k], b = CB[k], w = im[a] + im[b]; if (w === 0) continue; const A3 = a*3, B3 = b*3, dx = p[A3] - p[B3], dy = p[A3 + 1] - p[B3 + 1], dz = p[A3 + 2] - p[B3 + 2], d = Math.sqrt(dx*dx + dy*dy + dz*dz) + 1e-12, l = (d - CL[k])/(w + CC[k])/d, wa = im[a]*l, wb = im[b]*l;
      p[A3] -= wa*dx; p[A3 + 1] -= wa*dy; p[A3 + 2] -= wa*dz; p[B3] += wb*dx; p[B3 + 1] += wb*dy; p[B3 + 2] += wb*dz; }
    for (let k = 0; k < NT; k++) { const a = TA[k], b = TB[k], w = im[a] + im[b]; if (w === 0) continue; const A3 = a*3, B3 = b*3, dx = p[A3] - p[B3], dy = p[A3 + 1] - p[B3 + 1], dz = p[A3 + 2] - p[B3 + 2], dd = dx*dx + dy*dy + dz*dz; if (dd <= TL[k]*TL[k]) continue; const d = Math.sqrt(dd), l = (d - TL[k])/w/d, wa = im[a]*l, wb = im[b]*l;
      p[A3] -= wa*dx; p[A3 + 1] -= wa*dy; p[A3 + 2] -= wa*dz; p[B3] += wb*dx; p[B3 + 1] += wb*dy; p[B3 + 2] += wb*dz; }
    for (let s = 0; s < 2; s++) { const seg = L[s]/M; let first = 0; for (let it = 0; it < 3; it++) { if (it) wires(sailE); for (let k = 0; k < M; k++) { const a = k ? chain[s] + k - 1 : clew, b = chain[s] + k, w = im[a] + im[b], A3 = a*3, B3 = b*3, dx = p[A3] - p[B3], dy = p[A3 + 1] - p[B3 + 1], dz = p[A3 + 2] - p[B3 + 2], d = Math.sqrt(dx*dx + dy*dy + dz*dz); if (d <= seg || w === 0) continue;
        const l = (d - seg)/(w + S.ropeStretch/h2)/d; if (!k) first += l*d; p[A3] -= im[a]*l*dx; p[A3 + 1] -= im[a]*l*dy; p[A3 + 2] -= im[a]*l*dz; p[B3] += im[b]*l*dx; p[B3 + 1] += im[b]*l*dy; p[B3 + 2] += im[b]*l*dz; } } if (s === 1) pull += (first/h2 - pull)*.02; }
    load.fill(0); slideW.fill(0); for (const s of stat) s.atLeech = s.isUnder = false; press.fill(0); wires(); bars(); dome();
    for (let k = 1; k < NP; k++) { if (!im[k]) continue; const a = k*3, z = Math.abs(p[a + 2]), fl = p[a] > 4 && p[a] < 7.6 && z < .95 ? I.roof : I.deck; if (p[a + 1] < fl) { p[a + 1] = fl; } }
    for (let k = 0; k < NP*3; k++) v[k] = (p[k] - q[k])/h;
    t += h; if (t <= T0) stat.forEach(s => { s.uMin = 1; s.uMax = 0; s.yMin = 99; s.yMax = 0; });
    if (t > T0) { for (let k = 0; k < 5; k++) { soft[k] += (load[k] - soft[k])*(h/.06); const s = stat[k]; if (s.atLeech) s.leech += h; if (s.isUnder) s.under += h; if (soft[k] > 2) { s.time += h; if (s.first < 0) s.first = t - T0; } if (soft[k] > s.peak) s.peak = soft[k]; s.impulse += load[k]*h; s.work += slideW[k]; } }
    let held = false; for (let j = 0; j < nv - 1 && !held; j++) held = p[id(nu, j)*3 + 2] > -.02; if (held) clear = -1; else if (clear < 0) clear = t - T0;   // the whole leech is over
    const c = clew*3; if (passed < 0 && t > T0 && p[c + 2] < -.3 && p[c] < I.passX) passed = t - T0; if (home < 0 && t > T0 && Math.hypot(p[c] - homeAt[0], p[c + 1] - homeAt[1], p[c + 2] - homeAt[2]) < .55 && L[1] < I.sheetLen + .25) home = t - T0;
  }
  const end = T1 + S.after;
  return { step, p, N, W, clew, wear, soft, stat, KIND, ropes: chain, M, get t() { return t; }, get time() { return t - T0; }, end, settle: T0, sub: S.sub, awa, get pull() { return pull; }, L,
    result() { let over = 0; for (let j = 0; j < nv - 1; j++) if (p[id(nu, j)*3 + 2] < -.02) over++; const c = clew*3; return { passed, home, clear, over: over/(nv - 1), off: Math.hypot(p[c] - homeAt[0], p[c + 1] - homeAt[1], p[c + 2] - homeAt[2]), wear: Math.max(...wear), stat: Object.fromEntries(KIND.map((k, i) => [k, stat[i]])) }; } };
}
