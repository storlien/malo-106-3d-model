/* ===== Weather test, part 2: loads and response =====
   Loads are written as a short list of numbers that change in time (gravity and acceleration of the boat, wind on each panel corner and on the
   tubes, water on what is dipped), each with a fixed pattern on the frame. The frame is solved once for each pattern and each of its own
   ways of vibrating; a moment's stresses are then a sum. */
function makeArchWeather() {
  const g = 9.81, rad = Math.PI/180, dot = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2], cross = (a, b) => [a[1]*b[2] - a[2]*b[1], a[2]*b[0] - a[0]*b[2], a[0]*b[1] - a[1]*b[0]];

  /* ---------- Where the loads act: the same for a frame with or without one of its pipes ---------- */
  function layout(b) {
    const P = b.panels, y = b.yRail, xs = P.flatMap(p => [p[0], p[1]]), zs = P.flatMap(p => [p[2], p[3]]);
    const lim = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)], cx = (lim[0] + lim[1])/2, cz = (lim[2] + lim[3])/2;
    // each panel in four quarters, each quarter's load shared by the panel's corners by leverage
    const quarters = P.flatMap(([f, a, z0, z1], pi) => [[.25, .25], [.25, .75], [.75, .25], [.75, .75]].map(([u, w]) => ({
      p: [f + (a - f)*u, y + .035, z0 + (z1 - z0)*w], area: Math.abs((a - f)*(z1 - z0))/4, share: [[0, (1 - u)*(1 - w)], [1, (1 - u)*w], [2, u*(1 - w)], [3, u*w]].map(([k, s]) => [pi*4 + k, s]) })));
    const mx = quarters.reduce((s, q) => s + (q.p[0] - cx)**2, 0)/quarters.length, mz = quarters.reduce((s, q) => s + (q.p[2] - cz)**2, 0)/quarters.length;
    const yMid = (y + 1)/2, groups = [1, -1].flatMap(s => [0, 1].map(up => ({ s, up, p: [-.2, up ? (y + yMid)/2 : (1 + yMid)/2, s*.8] })));
    return { nP: P.length, y, lim, cx, cz, dx: lim[1] - lim[0], dz: lim[3] - lim[2], mx, mz, quarters, yMid, groups, nb: 12 + P.length*4 + 2 + 12 };
  }

  /* ---------- The frame: answers to every load pattern, and its lowest ways of vibrating ---------- */
  function frame(b, LY, pivot, nModes = 16) {
    const f = archStrength(Object.assign({}, b, { strength: undefined, wantFrame: true })); if (f.unstable) return f;
    const { nodes, mass, N, n } = f, B = Array.from({ length: LY.nb }, () => new Float64Array(N));
    const put = (k, i, v) => { B[k][i*6] += v[0]; B[k][i*6 + 1] += v[1]; B[k][i*6 + 2] += v[2]; };
    const E3 = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
    for (let i = 0; i < n; i++) {
      const m = mass[i], r = nodes[i].map((v, k) => v - pivot[k]); if (!m) continue;
      E3.forEach((e, k) => { put(k, i, e.map(v => v*m)); put(3 + k, i, cross(e, r).map(v => -v*m)); });
      [[0, r[1], r[2]], [r[0], 0, r[2]], [r[0], r[1], 0], [-r[1], -r[0], 0], [-r[2], 0, -r[0]], [0, -r[2], -r[1]]].forEach((v, k) => put(6 + k, i, v.map(q => q*m)));   // −ω×(ω×r) for ωx², ωy², ωz², ωxωy, ωxωz, ωyωz
    }
    const o1 = 12, o2 = o1 + LY.nP*4, o3 = o2 + 2;
    f.panelNodes.forEach((c, pi) => c.forEach((l, k) => l.forEach(([i, w]) => { put(o1 + pi*4 + k, i, [0, w, 0]); put(o2, i, [w/(LY.nP*4), 0, 0]); put(o2 + 1, i, [0, 0, w/(LY.nP*4)]); })));
    f.els.forEach(e => {
      if (!e.steel) return;
      const a = nodes[e.i], c = nodes[e.j], t = e.R[0], mid = a.map((v, k) => (v + c[k])/2), gi = (mid[2] >= 0 ? 0 : 2) + (mid[1] > LY.yMid ? 1 : 0), CdA = WX.tubeCd*WX.fittingShare*e.D*e.L;
      E3.forEach((ek, k) => { const v = ek.map((q, j) => (q - t[k]*t[j])*CdA/2); put(o3 + gi*3 + k, e.i, v); put(o3 + gi*3 + k, e.j, v); });
    });
    const U = B.map(F => f.solve(F)), M = modes(f, nModes);
    const steel = f.els.map((e, i) => i).filter(i => f.els[i].steel), nb = LY.nb, nm = M.w.length, nc = nb + nm, all = U.concat(M.phi);
    // section forces at both ends of every steel element: [N, Mz-ish, My-ish, T] for each load pattern and mode
    const endF = all.map(u => f.els.map(e => force(e, u))), sec = new Float32Array(steel.length*2*4*nc);
    const ends = steel.flatMap(ei => [0, 6].map(o => ({ ei, o, A: f.els[ei].A, W: f.els[ei].W, D: f.els[ei].D, p: nodes[o ? f.els[ei].j : f.els[ei].i] })));
    ends.forEach((q, k) => all.forEach((_, c) => { const v = endF[c][q.ei], s = q.o ? 1 : -1; sec[(k*4)*nc + c] = v[q.o]*s; sec[(k*4 + 1)*nc + c] = v[q.o + 4]*s; sec[(k*4 + 2)*nc + c] = v[q.o + 5]*s; sec[(k*4 + 3)*nc + c] = v[q.o + 3]*s; }));
    // joints: pull along the tube and twist, as archStrength reads them
    const NT = (c, { ei, at }) => { const v = endF[c][ei]; return at ? [v[6], -v[9]] : [-v[0], -v[3]]; };
    const sock = new Float32Array(f.sockets.length*2*nc);
    f.sockets.forEach((q, k) => all.forEach((u, c) => {
      const a = NT(c, q.ends[0]), d = q.ends[1] ? NT(c, q.ends[1]) : null, ax = q.axis || q.dir;
      sock[k*2*nc + c] = d ? a[0] - d[0] : a[0];
      sock[(k*2 + 1)*nc + c] = q.link ? f.kF*[0, 1, 2].reduce((s, j) => s + (u[q.link.b*6 + 3 + j] - u[q.link.a*6 + 3 + j])*ax[j], 0) : d ? a[1] + d[1] : a[1];
    }));
    // feet: what the boat must hold, the pull of the pipe on its base (x, y, z)
    const feet = [...f.fixed].map(i => ({ i, p: nodes[i] })), foot = new Float32Array(feet.length*3*nc);
    feet.forEach((q, k) => f.els.forEach((e, ei) => [[e.i, 0], [e.j, 6]].forEach(([nd, o]) => { if (f.footOf.get(nd) !== q.i) return;
      all.forEach((_, c) => { const v = endF[c][ei]; for (let j = 0; j < 3; j++) foot[(k*3 + j)*nc + c] -= e.R[0][j]*v[o] + e.R[1][j]*v[o + 1] + e.R[2][j]*v[o + 2]; }); })));
    // sway at the frame's four corners, and the slenderness of every tube between its far ends (pinned, so on the safe side)
    const cornerN = [[LY.lim[1], LY.lim[2]], [LY.lim[1], LY.lim[3]], [LY.lim[0], LY.lim[2]], [LY.lim[0], LY.lim[3]]].map(([x, z]) => { let best = 0, bd = 9; nodes.forEach((p, i) => { const d = Math.hypot(p[0] - x, (p[1] - LY.y)*3, p[2] - z); if (d < bd) { bd = d; best = i; } }); return best; });
    const sway = new Float32Array(12*nc); cornerN.forEach((i, k) => [0, 1, 2].forEach(j => all.forEach((u, c) => { sway[(k*3 + j)*nc + c] = u[i*6 + j]; })));
    const load = new Float64Array(nm*nb); for (let j = 0; j < nm; j++) for (let c = 0; c < nb; c++) { let v = 0; for (let i = 0; i < N; i++) v += M.phi[j][i]*B[c][i]; load[j*nb + c] = v; }
    const ncr = euler(f), kinds = f.sockets.map(q => q.pin ? 'pin' : b.sockets && q.release ? 'grub' : 'bolt');
    return { f, LY, B, nb, nm, nc, w: M.w, load, ends, sec, sock, sockets: f.sockets, kinds, feet, foot, sway, all, ncr, allow: ST.yield/ST.gamma };
  }
  function force(e, u) {
    const ul = new Float64Array(12), out = new Float64Array(12);
    for (let k = 0; k < 4; k++) for (let r = 0; r < 3; r++) ul[k*3 + r] = e.R[r][0]*u[e.dof[k*3]] + e.R[r][1]*u[e.dof[k*3 + 1]] + e.R[r][2]*u[e.dof[k*3 + 2]];
    for (let r = 0; r < 12; r++) { let v = 0; for (let q = 0; q < 12; q++) v += e.k[r*12 + q]*ul[q]; out[r] = v; }
    return out;
  }
  /* Euler load of the straight tube each element belongs to. */
  function euler(f) {
    const par = f.els.map((_, i) => i), find = i => par[i] === i ? i : par[i] = find(par[i]), at = new Map();
    f.els.forEach((e, i) => { if (e.steel) [e.i, e.j].forEach(nd => { const l = at.get(nd) || at.set(nd, []).get(nd); l.forEach(j => { if (Math.abs(dot(f.els[j].R[0], e.R[0])) > .999) par[find(i)] = find(j); }); l.push(i); }); });
    const len = new Map(); f.els.forEach((e, i) => { if (e.steel) len.set(find(i), (len.get(find(i)) || 0) + e.L); });
    return f.els.map((e, i) => e.steel ? Math.PI**2*ST.E*e.W*e.D/2/len.get(find(i))**2 : Infinity);
  }
  /* Lowest natural modes by subspace iteration; shapes scaled to unit modal mass. */
  function modes(f, want) {
    const { N, n, mass, solve } = f, p = want + 8, r = rng(3), mv = u => { const o = new Float64Array(N); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) o[i*6 + k] = mass[i]*u[i*6 + k]; return o; };
    let X = Array.from({ length: p }, () => { const u = new Float64Array(N); f.free.forEach(d => { if (d%6 < 3) u[d] = r() - .5; }); return u; }), lam = null;
    const ip = (a, b) => { let s = 0; for (let i = 0; i < N; i++) s += a[i]*b[i]; return s; };
    for (let it = 0; it < 30; it++) {
      const MX = X.map(mv), Y = MX.map(solve), MY = Y.map(mv), K = Y.map((_, i) => Y.map((_, j) => ip(Y[i], MX[j]))), M = Y.map((_, i) => Y.map((_, j) => ip(Y[i], MY[j])));
      const { val, vec } = eigen(K, M), order = val.map((v, i) => i).sort((a, b) => val[a] - val[b]);
      X = order.map(k => { const u = new Float64Array(N); Y.forEach((y, i) => { const c = vec[i][k]; for (let d = 0; d < N; d++) u[d] += c*y[d]; }); return u; });
      const now = order.map(k => val[k]), done = lam && now.slice(0, want).every((v, i) => Math.abs(v - lam[i]) < 1e-5*v); lam = now; if (done) break;
    }
    return { w: lam.slice(0, want).map(Math.sqrt), phi: X.slice(0, want) };
  }
  /* K v = λ M v for small symmetric matrices: Cholesky of M, then Jacobi. */
  function eigen(K, M) {
    const n = K.length, Lc = M.map(r => r.slice());
    for (let j = 0; j < n; j++) { for (let k = 0; k < j; k++) Lc[j][j] -= Lc[j][k]**2; Lc[j][j] = Math.sqrt(Math.max(Lc[j][j], 1e-300)); for (let i = j + 1; i < n; i++) { for (let k = 0; k < j; k++) Lc[i][j] -= Lc[i][k]*Lc[j][k]; Lc[i][j] /= Lc[j][j]; } }
    const fw = v => { const y = v.slice(); for (let i = 0; i < n; i++) { for (let k = 0; k < i; k++) y[i] -= Lc[i][k]*y[k]; y[i] /= Lc[i][i]; } return y; };
    const T1 = K[0].map((_, j) => fw(K.map(r => r[j]))), A = T1[0].map((_, i) => fw(T1.map(c => c[i]))), V = A.map((_, i) => A.map((_, j) => i === j ? 1 : 0));
    for (let s = 0; s < 40; s++) {
      let off = 0, dg = 0; for (let i = 0; i < n; i++) { dg += A[i][i]**2; for (let j = 0; j < i; j++) off += A[i][j]**2; } if (off < 1e-22*dg) break;
      for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) {
        if (Math.abs(A[p][q]) < 1e-300) continue;
        const th = (A[q][q] - A[p][p])/(2*A[p][q]), t = Math.sign(th || 1)/(Math.abs(th) + Math.sqrt(th*th + 1)), c = 1/Math.sqrt(t*t + 1), sn = t*c;
        for (let k = 0; k < n; k++) { const a = A[k][p], b = A[k][q]; A[k][p] = c*a - sn*b; A[k][q] = sn*a + c*b; }
        for (let k = 0; k < n; k++) { const a = A[p][k], b = A[q][k]; A[p][k] = c*a - sn*b; A[q][k] = sn*a + c*b; const x = V[k][p], y = V[k][q]; V[k][p] = c*x - sn*y; V[k][q] = sn*x + c*y; }
      }
    }
    for (let j = 0; j < n; j++) for (let i = n - 1; i >= 0; i--) { for (let k = i + 1; k < n; k++) V[i][j] -= Lc[k][i]*V[k][j]; V[i][j] /= Lc[i][i]; }
    return { val: A.map((r, i) => r[i]), vec: V };
  }

  /* ---------- Gusty wind ---------- */
  function wind(U10, seed) {
    const z = WX.z, prof = 1 + .0573*Math.sqrt(1 + .15*U10)*Math.log(z/10), U = U10*prof, r = rng(seed), nf = 90, f0 = 1/1200, f1 = 8, q = Math.pow(f1/f0, 1/nf);
    const us = U10*.4/(Math.log(10/.0005)), W = [];     // friction speed for the sideways and vertical gusts, over open sea [E]
    for (let i = 0; i < nf; i++) {
      const fa = f0*q**i, df = fa*(q - 1), f = fa + df*r(), ft = 172*f*(z/10)**(2/3)*(U10/10)**-.75, nz = f*z/U;
      const Su = 320*(U10/10)**2*(z/10)**.45/(1 + ft**.468)**(5/(3*.468)), Sv = us*us*17*nz/(1 + 9.5*nz)**(5/3)/f, Sw = us*us*2.1*nz/(1 + 5.3*nz**(5/3))/f;
      const small = 1/(1 + (2*f*.8/U)**(4/3)), coh = Math.exp(-10*f*.9/U), amp = S => Math.sqrt(2*S*df*small);   // gusts smaller than a panel average out over it; the two sides feel them apart
      W.push([2*Math.PI*f, amp(Su)*Math.sqrt((1 + coh)/2), amp(Su)*Math.sqrt((1 - coh)/2), amp(Sv), amp(Sw), r()*6.2832, r()*6.2832, r()*6.2832, r()*6.2832]);
    }
    const out = [0, 0, 0, 0];                            // along the wind on both sides, the difference between the sides, sideways, up
    return { U, U10, at(t) { out[0] = out[1] = out[2] = out[3] = 0; for (const w of W) { const a = w[0]*t; out[0] += w[1]*Math.cos(a + w[5]); out[1] += w[2]*Math.cos(a + w[6]); out[2] += w[3]*Math.cos(a + w[7]); out[3] += w[4]*Math.cos(a + w[8]); } return out; } };
  }
  function plateCn(a, kp) {
    const P = WX.plate, s = Math.sin(a), up = x => Math.min(P.max, Math.sin(x)*(kp*Math.cos(x) + Math.PI*Math.sin(x))), st = P.stall*rad, fu = P.full*rad;
    return a <= st ? up(a) : a >= fu ? P.cn : lerp(Math.max(up(st), P.cn), P.cn, (a - st)/(fu - st));
  }

  /* ---------- Loads: one set of numbers for each moment of the sea trial's motion ---------- */
  function loads(S, LY, sim, w, headingDeg) {
    const b = headingDeg*rad, dir = [Math.cos(b), 0, Math.sin(b)], lat = [-Math.sin(b), 0, Math.cos(b)], rise = Math.tan(lerp(WX.upwash.along, WX.upwash.beam, Math.sin(b)**2)*rad), pivot = [S.LCF, S.yG, 0], st = sim.st;
    const c = new Float64Array(LY.nb), info = { wind: 0, gust: 0, dip: 0, slam: 0 };
    // surge and sway: a boat much shorter than the waves is carried round with the water, averaged over her length and beam
    const follow = sim.trains.map(q => { const s = v => Math.abs(v) < 1e-6 ? 1 : Math.sin(v)/v; return g*Math.exp(-q[5]*.35)*s(q[0]*S.lwl/2)*s(q[1]*S.bwl/2)*q[2]; });
    const lever = WX.slams.map(q => { const ex = q.x - S.LCF, me = 1/(1/sim.m3 + ex*ex/sim.m5), ma = .5*SEA.rho*Math.PI*q.b**2*q.len; return Object.assign({ ex, me, k: 1/(1 + ma/me)**2, bottom: Math.min(keelY(q.x), S.d0) - S.d0, rel: 0, out: false, t0: -9, F: 0, tb: .1 }, q); });
    const elev = (x, z, t) => sim.elevation(x, z, t)*Math.min(1, t/(2*sim.Tp));
    let e0 = 0, ed = 0;
    function at(dt) {
      const t = st.t, sp = Math.sin(st.ph), cp = Math.cos(st.ph), sh = Math.sin(st.th), ch = Math.cos(st.th), ramp = Math.min(1, t/(2*sim.Tp)); c.fill(0);
      // the hull slams where its bottom has left the water and comes back fast
      let zdd = st.zdd, thdd = st.thdd; info.slam = 0;
      lever.forEach(q => {
        const rel = st.z + q.ex*st.th + q.bottom*cp - elev(q.x, 0, t), v = -(rel - q.rel)/dt; q.rel = rel;
        if (rel > 0) q.out = true;
        else if (q.out) { q.out = false; if (v > WX.slamSpeed && t > 1) { const tn = Math.tan(q.rise*rad); q.F = SEA.rho*Math.PI**2*q.b*v*v/(2*tn)*q.len*q.k; q.tb = 2*q.b*tn/(Math.PI*v); q.t0 = t; } }
        const a = (t - q.t0)/q.tb, F = a < 0 || a > 2.5 ? 0 : q.F*(a < 1 ? a : (2.5 - a)/1.5); zdd += F/sim.m3; thdd += F*q.ex/sim.m5; info.slam = Math.max(info.slam, F);
      });
      let ax = 0, az = 0; for (let i = 0; i < follow.length; i++) { const q = sim.trains[i], s = follow[i]*Math.sin(q[3]*t - q[4] - q[0]*S.LCF); ax -= s*q[0]; az -= s*q[1]; }
      ax *= ramp; az *= ramp; az += sim.push(t)/WX.crest.arm/(S.m*(1 + WX.crest.sway));
      // weight and acceleration, felt along the boat's own axes. R: boat to world, pitch after roll
      const R = [[ch, -sh*cp, sh*sp], [sh, ch*cp, -ch*sp], [0, sp, cp]], G = [-ax, -g - zdd, -az], back = v => [0, 1, 2].map(k => R[0][k]*v[0] + R[1][k]*v[1] + R[2][k]*v[2]);
      const f0 = back(G), om = [st.phd, st.thd*sp, st.thd*cp], al = [st.phdd, thdd*sp, thdd*cp]; let k = 0;
      c[k++] = f0[0]; c[k++] = f0[1]; c[k++] = f0[2]; c[k++] = al[0]; c[k++] = al[1]; c[k++] = al[2];
      c[k++] = om[0]**2; c[k++] = om[1]**2; c[k++] = om[2]**2; c[k++] = om[0]*om[1]; c[k++] = om[0]*om[2]; c[k++] = om[1]*om[2];
      // the wind as the arch feels it: gusts, her speed, and the arch's own swing through the air
      const u = w.at(t), base = s => back([dir[0]*(w.U + u[0] + s*u[1]) + lat[0]*u[2] - sim.knots*.5144, u[3] + (w.U + u[0] + s*u[1])*rise - st.zd, dir[2]*(w.U + u[0] + s*u[1]) + lat[2]*u[2]]), side = { 1: base(1), '-1': base(-1) };
      info.wind = w.U + u[0]; info.gust = Math.max(info.gust, info.wind); info.dip = 0;
      const deep = Math.abs(st.ph) > .7; if (deep) { const e = elev(-.3, Math.sign(st.ph)*2, t); ed = (e - e0)/dt; e0 = e; if (Math.abs(ed) > 6) ed = 0; }
      const wet = p => { if (!deep) return 0; const r = [p[0] - pivot[0], p[1] - pivot[1], p[2]], Y = S.yG - S.d0 + st.z + dot(R[1], r); return clamp((e0 - Y)/.2 + .5, 0, 1); };
      const move = p => cross(om, [p[0] - pivot[0], p[1] - pivot[1], p[2]]), sea = deep ? back([0, ed - st.zd, 0]) : null, o1 = 12, o2 = o1 + LY.nP*4, o3 = o2 + 2;
      const press = (q, V, rho) => {                     // on one quarter of a panel, square to it, more on the edge that meets the flow
        const vh = Math.hypot(V[0], V[2]), v2 = vh*vh + V[1]*V[1]; if (v2 < 1e-6) return 0;
        const a = Math.atan2(Math.abs(V[1]), vh), hx = V[0]/(vh || 1), hz = V[2]/(vh || 1), kp = lerp(WX.plate.kp.beam, WX.plate.kp.ahead, hx*hx), e = .2*Math.cos(a);   // centre of pressure from 30 % of the width at small angles to the middle at 90°
        return .5*rho*v2*plateCn(a, kp)*q.area*Math.sign(V[1])*(1 - e*(hx*(q.p[0] - LY.cx)*LY.dx/LY.mx + hz*(q.p[2] - LY.cz)*LY.dz/LY.mz));
      };
      LY.quarters.forEach(q => {
        const m = move(q.p), bV = side[q.p[2] >= 0 ? 1 : -1], V = [bV[0] - m[0], bV[1] - m[1], bV[2] - m[2]], h = wet(q.p); info.dip = Math.max(info.dip, h);
        let F = press(q, V, WX.air)*(1 - h); if (h) F += press(q, [sea[0] - m[0], sea[1] - m[1], sea[2] - m[2]], SEA.rho)*h;
        q.share.forEach(([i, s]) => { c[o1 + i] += F*s; });
      });
      { const m = move([LY.cx, LY.y, LY.cz]), V = [side[1][0] - m[0], side[1][1] - m[1], side[1][2] - m[2]], q = .5*WX.air*Math.hypot(...V)*1.2*AC.panel.thick; c[o2] = q*V[0]*LY.dz*2; c[o2 + 1] = q*V[2]*LY.dx*2; }   // edges of the panels, two rows
      LY.groups.forEach((G2, gi) => {
        const m = move(G2.p), bV = side[G2.s], V = bV.map((v, j) => v - m[j]), h = wet(G2.p), q = .5*WX.air*Math.hypot(...V)*(1 - h); for (let j = 0; j < 3; j++) c[o3 + gi*3 + j] = q*V[j];
        if (h) { const Vw = sea.map((v, j) => v - m[j]), qw = .5*SEA.rho*Math.hypot(...Vw)*h; for (let j = 0; j < 3; j++) c[o3 + gi*3 + j] += qw*Vw[j]; }
      });
      return c;
    }
    return { at, info, c };
  }

  /* ---------- The frame's answer in time ---------- */
  /* Each mode is a damped spring driven by a load that changes in a straight line over the step: exact for that load. */
  function shaker(F, h) {
    const nm = F.nm, q = new Float64Array(nm), qd = new Float64Array(nm), p0 = new Float64Array(nm), full = new Float64Array(F.nc);
    const co = Array.from(F.w).map(w => { const z = WX.zeta, wd = w*Math.sqrt(1 - z*z), e = Math.exp(-z*w*h); return { w, z, wd, e, s: Math.sin(wd*h), c: Math.cos(wd*h) }; });
    let first = true;
    return function step(c) {
      for (let j = 0; j < nm; j++) {
        let p = 0; const o = j*F.nb; for (let k = 0; k < F.nb; k++) p += F.load[o + k]*c[k];
        const { w, z, wd, e, s, c: cs } = co[j], w2 = w*w;
        if (first) { q[j] = p/w2; qd[j] = 0; }
        else {
          const a = (p - p0[j])/h, b0 = p0[j]/w2 - 2*z*a/(w2*w), b1 = a/w2, A = q[j] - b0, B = (qd[j] - b1 + z*w*A)/wd;
          q[j] = e*(A*cs + B*s) + b0 + b1*h; qd[j] = e*((B*wd - z*w*A)*cs - (A*wd + z*w*B)*s) + b1;
        }
        p0[j] = p; full[F.nb + j] = q[j] - p/w2;         // only what differs from the still answer: the patterns carry that
      }
      for (let k = 0; k < F.nb; k++) full[k] = c[k]; first = false; return full;
    };
  }
  const row = (M, r, x) => { let v = 0; const n = x.length, o = r*n; for (let k = 0; k < n; k++) v += M[o + k]*x[k]; return v; };
  function stressAt(F, k, x) {                           // share of what the tube may carry, at one end of one element
    const e = F.ends[k], N = row(F.sec, k*4, x), M = Math.hypot(row(F.sec, k*4 + 1, x), row(F.sec, k*4 + 2, x)), Tq = row(F.sec, k*4 + 3, x), grow = N < 0 ? 1/Math.max(.25, 1 + N/F.ncr[e.ei]) : 1;   // a tube pressed end to end bows, and bends more
    const s = Math.abs(N)/e.A + M/e.W*grow, t = Tq/(2*e.W); return Math.sqrt(s*s + 3*t*t)/F.allow;
  }

  /* The boat in that weather: heeled by her sails as the sea trial has it, or by the wind on her rig under bare poles, both following the gusts. */
  function voyage(S, w, headingId, seed = WX.seed) {
    const hd = SEA.headings.find(h => h[0] === headingId)[2], mode = Object.assign({}, SEA.modes.find(m => m.id === w.mode)), air = wind(w.U, seed), sails = mode.heel > 0;
    let factor = SEA.heelByHeading[headingId];
    if (!sails) {
      const M = .5*WX.air*air.U**2*WX.windage*Math.abs(Math.sin(hd*rad)); let a = 0, z = 60;
      for (let i = 0; i < 30; i++) { const m = (a + z)/2; if (S.m*g*SeaHydro.gzAt(S, m) < M*Math.cos(m*rad)**2) a = m; else z = m; } mode.heel = (a + z)/2; factor = 1;
    }
    const gust = t => { const r = Math.max(0, 1 + air.at(t)[0]/air.U)**2; return sails ? Math.min(1.5, r) : r; };   // sails are eased in the hardest gusts [E]
    const sim = SeaMotion.create(S, { Hs: w.Hs, Tp: w.Tp, heading: hd, mode, heelFactor: factor, gust });
    return { sim, air, hd, heel: mode.heel*factor };
  }

  /* Loads through one weather from one side: rec.c holds them step by step. */
  function record(S, LY, w, headingId, minutes, seed = WX.seed) {
    const dt = WX.dt, { sim, air, hd } = voyage(S, w, headingId, seed), L = loads(S, LY, sim, air, hd), nw = Math.round(Math.max(WX.warm, 2*w.Tp)/dt), n = Math.round(minutes*60/dt), c = new Float32Array(n*LY.nb);
    const acc = { side: 0, down: 0, up: 0, heel: 0, gust: 0, dip: 0, slam: 0 }, top = [-.3 - S.LCF, LY.y - S.yG, 0], T0 = (nw)*dt;
    for (let i = 0; i < nw + n; i++) {
      sim.step(dt); const v = L.at(dt); if (i < nw) { L.info.gust = 0; continue; } c.set(v, (i - nw)*LY.nb);
      const fz = v[2] - v[3]*top[1], fy = v[1] - v[5]*top[0];   // sideways and downward push on what sits at the arch top, m/s²
      acc.side = Math.max(acc.side, Math.abs(fz)); acc.down = Math.max(acc.down, -fy); acc.up = Math.max(acc.up, fy); acc.heel = Math.max(acc.heel, Math.abs(sim.st.ph)/rad); acc.dip = Math.max(acc.dip, L.info.dip); acc.slam = Math.max(acc.slam, L.info.slam);
    }
    return { c, n, dt, nb: LY.nb, heading: headingId, weather: w, side: acc.side/g, down: acc.down/g, up: acc.up/g, heel: acc.heel, gust: L.info.gust, dip: acc.dip, slam: acc.slam, crests: sim.events.filter(e => e.t > T0).length };
  }

  /* The frame through a recorded weather. */
  function respond(F, rec, o = {}) {
    const { nb, nc } = F, h = rec.dt/2, shake = shaker(F, h), c = new Float64Array(nb), prev = new Float64Array(nb), nE = F.ends.length;
    // first the whole answer in time, then the hardest-worked places looked at every step
    const X = new Float32Array(rec.n*2*nc); for (let i = 0; i < rec.n; i++) { const o0 = i*nb;
      for (let s = 0; s < 2; s++) { for (let k = 0; k < nb; k++) { const v = rec.c[o0 + k]; c[k] = s || !i ? v : (prev[k] + v)/2; } X.set(shake(c), (i*2 + s)*nc); } for (let k = 0; k < nb; k++) prev[k] = rec.c[o0 + k]; }
    const steps = rec.n*2, probe = new Set(); for (let i = 0; i < 160; i++) probe.add(Math.floor((i + .5)*steps/160));
    for (let k = 0; k < nc; k++) { let a = 0, b = 0, va = -1e30, vb = 1e30; for (let i = 0; i < steps; i++) { const v = X[i*nc + k]; if (v > va) { va = v; a = i; } if (v < vb) { vb = v; b = i; } } probe.add(a); probe.add(b); }
    const peak = new Float32Array(nE), P = [...probe]; P.forEach(i => { const x = X.subarray(i*nc, i*nc + nc); for (let k = 0; k < nE; k++) { const v = stressAt(F, k, x); if (v > peak[k]) peak[k] = v; } });
    const hot = Array.from(peak.keys()).sort((a, b) => peak[b] - peak[a]).slice(0, o.hot || 24), block = Math.round(10/h), blocks = [];
    let best = { util: 0, k: hot[0], i: 0 }, sum = 0;
    for (let i = 0; i < steps; i++) { const x = X.subarray(i*nc, i*nc + nc); let m = 0, mk = 0; for (const k of hot) { const v = stressAt(F, k, x); if (v > m) { m = v; mk = k; } if (v > peak[k]) peak[k] = v; }
      sum += m; const bi = Math.floor(i/block); blocks[bi] = Math.max(blocks[bi] || 0, m); if (m > best.util) best = { util: m, k: mk, i }; }
    // the same for joints, feet and sway
    const track = (M, rows) => { const hi = new Float32Array(rows).fill(-1e30), lo = new Float32Array(rows).fill(1e30); for (let i = 0; i < steps; i += 1) { const x = X.subarray(i*nc, i*nc + nc); for (let r = 0; r < rows; r++) { const v = row(M, r, x); if (v > hi[r]) hi[r] = v; if (v < lo[r]) lo[r] = v; } } return { hi, lo, max: Array.from(hi).map((v, r) => Math.max(v, -lo[r])) }; };
    const out = { util: best.util, where: F.ends[best.k].p, D: F.ends[best.k].D, at: best.i*h, mean: sum/steps, peak, likely: likely(blocks, WX.horizon/10), hot, blocks };
    if (o.keep) out.X = X;
    if (o.brief) return out;
    const js = track(F.sock, F.sockets.length*2).max, ft = track(F.foot, F.feet.length*3), sw = track(F.sway, 12);
    out.joints = F.sockets.map((q, k) => { const kind = F.kinds[k], cap = kind === 'bolt' ? [q.bolt, q.boltT] : [q.hold, q.holdT]; return { kind, N: js[k*2], T: js[k*2 + 1], use: Math.max(js[k*2]/cap[0], js[k*2 + 1]/cap[1]), p: q.p }; });
    out.feet = F.feet.map((q, k) => ({ p: q.p, up: Math.max(0, ft.hi[k*3 + 1]), down: Math.max(0, -ft.lo[k*3 + 1]), side: Math.hypot(ft.hi[k*3] > -ft.lo[k*3] ? ft.hi[k*3] : ft.lo[k*3], Math.max(ft.hi[k*3 + 2], -ft.lo[k*3 + 2])) }));
    out.sway = Math.max(...[0, 1, 2, 3].map(k => Math.hypot(...[0, 1, 2].map(j => sw.max[k*3 + j]))))*1000;
    let lift = 0; for (let i = 0; i < rec.n; i++) for (let k = 0; k < F.LY.nP*4; k++) { const v = rec.c[i*nb + 12 + k] + AC.panel.kg/4*(rec.c[i*nb + 1]); if (v > lift) lift = v; }
    out.lift = lift;                                     // the hardest pull up on one corner of a panel, N
    return out;
  }
  /* Largest value expected in n blocks, from the largest in each block seen (Gumbel, by moments); never less than seen. */
  function likely(b, n) { const m = b.reduce((a, v) => a + v, 0)/b.length, s = Math.sqrt(b.reduce((a, v) => a + (v - m)**2, 0)/(b.length - 1)), beta = s*Math.sqrt(6)/Math.PI; return Math.max(...b, m - .5772*beta + WX.slope*beta*Math.log(n)); }

  /* ---------- Wear: stress ranges counted by the rainflow method ---------- */
  function rainflow(s) {
    const tp = [], out = []; for (let i = 0; i < s.length; i++) { const n = tp.length; if (n > 1 && (tp[n - 1] - tp[n - 2])*(s[i] - tp[n - 1]) >= 0) tp[n - 1] = s[i]; else if (!n || s[i] !== tp[n - 1]) tp.push(s[i]); }
    const q = []; tp.forEach(v => { q.push(v); while (q.length >= 3) { const n = q.length, a = Math.abs(q[n - 1] - q[n - 2]), b = Math.abs(q[n - 2] - q[n - 3]); if (a < b) break; if (n === 3) { out.push([b, .5]); q.shift(); } else { out.push([b, 1]); q.splice(n - 3, 2); } } });
    for (let i = 1; i < q.length; i++) out.push([Math.abs(q[i] - q[i - 1]), .5]); return out;
  }
  /* Damage a second at the hot places of one recorded weather: 8 points round each tube end. */
  function wear(F, X, steps, h, ks) {
    const nc = F.nc, Q = WX.fatigue, s = new Float32Array(steps), C = Q.cycles*(F.sockets.length ? Q.fat.fitted : Q.fat.welded)**Q.m/Q.salt;
    return ks.map(k => { const e = F.ends[k]; let worst = 0;
      const N = new Float32Array(steps), A = new Float32Array(steps), B = new Float32Array(steps); for (let i = 0; i < steps; i++) { const x = X.subarray(i*nc, i*nc + nc); N[i] = row(F.sec, k*4, x)/e.A/1e6; A[i] = row(F.sec, k*4 + 1, x)/e.W/1e6; B[i] = row(F.sec, k*4 + 2, x)/e.W/1e6; }
      for (let a = 0; a < 8; a++) { const ca = Math.cos(a*Math.PI/4), sa = Math.sin(a*Math.PI/4); for (let i = 0; i < steps; i++) s[i] = N[i] + ca*A[i] + sa*B[i]; let d = 0; rainflow(s).forEach(([r, n]) => { d += n*r**Q.m; }); worst = Math.max(worst, d/C/(steps*h)); }
      return worst; });
  }
  /* ---------- One piece of work, here or in a background worker ---------- */
  function job(q, F, S) {
    if (q.do === 'break') {                              // the frame without some of its members, through a recorded stretch
      const F2 = frame(q.frame, q.LY, [S.LCF, S.yG, 0]); return { util: F2.unstable ? Infinity : respond(F2, q.rec, { brief: true }).util };
    }
    const rec = record(S, F.LY, q.w, q.h, q.minutes, q.seed), sum = Object.assign({}, rec, { c: null }), rolled = rec.heel > 120; if (rolled) return { h: q.h, rec: sum, rolled, wear: q.ks && q.ks.map(() => 0) };
    const r = respond(F, rec, q.ks ? { keep: true, brief: true, hot: 4 } : {}); if (q.ks) return { h: q.h, wear: wear(F, r.X, rec.n*2, rec.dt/2, q.ks) };
    // the 90 s round the hardest moment go back too, for trying the frame with a pipe gone
    const i0 = Math.round(clamp(r.at - 45, 0, Math.max(0, rec.n*rec.dt - 90))/rec.dt), n = Math.min(rec.n - i0, Math.round(90/rec.dt));
    return { h: q.h, rec: sum, rolled, r, cut: Object.assign({}, sum, { n, c: rec.c.slice(i0*rec.nb, (i0 + n)*rec.nb) }) };
  }
  return { job, layout, frame, voyage, modes, eigen, wind, plateCn, loads, shaker, record, respond, rainflow, wear, likely, stressAt, row, force };
}
const ArchWeather = makeArchWeather();
