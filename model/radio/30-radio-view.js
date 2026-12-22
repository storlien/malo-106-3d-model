/* ===== HF antenna, part 3: the viewer =====
   An "HF antenna" layer: the wire and its hardware, the current in the wire and the rig, and the beam pattern as a
   coloured lobe around the boat. The panel picks the layout, wire length, matching and band, and shows the feed
   impedance, SWR, losses and gain. The solver runs in a Web Worker; nothing is built or held while the layer is off. */
(function hfViewer() {
  const ws = SPEC.hull.floatSink, st = { layout: 'sloper', len: { sloper: 'fit', vee: 20.1, dipole: 9.95 }, rod: 'aft', match: { sloper: 'tuner', vee: 'tuner', dipole: 'balun' }, band: '40', rig: 'coax', show: 'both', earth: 'none', cpLen: 5, hoist: 'deck', coax: 'rg58', coaxLen: 5 };
  let A = null, on = false, group = null, worker = null, run = 0, cfg = null, res = {}, segs = null;
  const S = p => [p[0], p[1] - ws, p[2]];                                      // boat frame → solver frame (y from the sea)
  const W = (a, b, kind) => ({ a: S(a), b: S(b), r: HF.wires[kind][0], metal: HF.wires[kind][1], kind });
  const sub = (a, b) => a.map((v, i) => v - b[i]), len = v => Math.hypot(...v), along = (a, b, l) => { const d = sub(b, a), n = len(d); return a.map((v, i) => v + d[i]*l/n); };

  /* ---------- Where things are ---------- */
  function places() {
    const mx = RG.mastX, top = RG.mastTop, F = HF.feed, Bw = HF.bow, V = RG.vhf, K = HF.blockBelow;
    const block = [mx + V.x, top + .05 - V.sheave - .012, V.block], under = d => [block[0], block[1] - V.sheave - d, block[2]];
    return { mx, top, block, f0: [F.x, sheerY(F.x) + F.above, halfB(F.x) - F.inset], sTop: under(K.sloper), vTop: under(K.vee), dTop: under(K.dipole),
      bow: [Bw.x, sheerY(Bw.x) + Bw.above, Bw.z] };
  }
  /* rig: HF.rigEarths. 'coax': the boat as it is, the mast foot reaching the sea through the VHF coax, the radio's negative, the engine and
     the shaft (HF.vhfPath, the first point's x 0 meaning under the mast); 'float': none of that, the coax choked at the mast foot;
     'mast': a strap from the mast foot to a sea electrode under it; 'stays': that, and every chainplate, the stem fitting and the backstay foot to electrodes at the waterline */
  function rigWires(rig) {
    const mx = RG.mastX, top = RG.mastTop, foot = roofY(mx, 0), [sp0, sp1] = RG.spreaders, out = [], T = [mx, top, 0];
    const mast = [[mx, ws, 0], [mx, foot, 0], [mx, RG.boom.y, 0], [mx, sp0[0], 0], [mx, sp1[0], 0], [mx, top - RG.cutterStay.belowTop, 0], T], cut = cutterEnds().deck;
    if (rig === 'mast' || rig === 'stays') out.push(W(mast[0], mast[1], 'post'));
    if (rig === 'coax' || rig === 'dc') { const pts = [mast[1], ...HF.vhfPath.map(([x, y, z]) => [x || mx, y === 'sea' ? ws : y, z])]; for (let i = 0; i < pts.length - 1; i++) out.push(W(pts[i], pts[i + 1], 'bond')); }
    for (let i = 1; i < mast.length - 1; i++) out.push(W(mast[i], mast[i + 1], 'mast'));
    out.push(W([mx, RG.boom.y, 0], [RG.boom.aft, RG.boom.y, 0], 'boom'));
    const ends = [];
    [1, -1].forEach(s => {
      const tips = RG.spreaders.map(([y, l]) => [mx - RG.spreaderSweep*l, y, s*l]);
      out.push(W([mx, sp0[0], 0], tips[0], 'spreader'), W([mx, sp1[0], 0], tips[1], 'spreader'));
      const cp = chainplate(mx, s), fl = chainplate(mx + .62, s), al = chainplate(mx - .62, s);
      out.push(W(T, tips[1], 'stay'), W(tips[1], tips[0], 'stay'), W(tips[0], cp, 'stay'), W([mx, sp1[0], 0], tips[0], 'stay'), W([mx, sp0[0], 0], fl, 'stay'), W([mx, sp0[0], 0], al, 'stay'));
      ends.push(cp, fl, al);
    });
    out.push(W(mast[5], cut, 'stay')); ends.push(cut);      // the cutter stay
    const stem = [RG.stem[0], RG.stem[1], 0], bt = [RG.backstayTop[0], RG.backstayTop[1], 0], bf = [RG.backstay[0], RG.backstay[1], 0];
    out.push(W(T, stem, 'forestay'), W(T, bt, 'crane'), W(bt, bf, 'backstay'));
    if (rig === 'dc' || rig === 'dcchoke') {
      const pt = ([x, y, z]) => [x || mx, y === 'sea' ? ws : y, z], hub = pt(HF.dcHub), eng = pt(HF.vhfPath[HF.vhfPath.length - 2]), shaft = pt(HF.vhfPath[HF.vhfPath.length - 1]);
      out.push(W(mast[1], hub, 'strap')); ends.forEach(p => out.push(W(p, hub, 'strap')));
      if (rig === 'dc') out.push(W(hub, eng, 'strap'), W(eng, shaft, 'strap'), W([RG.backstay[0], RG.backstay[1], 0], shaft, 'strap'));
    }
    if (rig === 'stays') [...ends, stem, bf].forEach(p => out.push(W(p, [p[0], ws, p[2]], 'bond')));
    return out;
  }
  /* The wire for the chosen layout: solver wires, feed point, earth load, and what to draw. */
  function layout() {
    const P = places(), lay = st.layout, Lsel = effLen(), wires = rigWires(st.rig), draw = { wire: [], rod: null, ends: [], halyards: [], tuner: null, balun: null }, info = {};
    if (lay === 'dipole') P.apex = P.dTop; else if (lay === 'vee') P.apex = P.vTop;
    if (lay === 'dipole') {
      const d1 = len(sub(P.f0, P.apex)), d2 = len(sub(P.bow, P.apex)), l = +Lsel;
      const aft = along(P.apex, P.f0, Math.min(l, d1)), fore = along(P.apex, P.bow, Math.min(l, d2));
      wires.push(W(P.apex, aft, 'antenna'), W(P.apex, fore, 'antenna'));
      draw.wire.push([aft, P.apex, fore]); draw.ends.push(aft, fore); draw.halyards.push([P.apex, P.block]); draw.balun = P.apex;
      if (l > d1 - .3) draw.halyards.push([aft, P.f0]); if (l < d2 - .3) draw.halyards.push([fore, P.bow]);
      info.short = l > Math.min(d1, d2); info.total = 2*l;
      return { wires, feed: S(P.apex), loads: [], draw, info, P };
    }
    // the earth side of the feed: a short strap down from the feed to the tuner's earth terminal, and from there what st.earth picks
    // where the feed is: at the stern corner, or hoisted up the line to the masthead when the sloper is shorter than that line
    let F = P.f0;
    if (lay === 'sloper' && Lsel !== 'fit') {
      const D = len(sub(P.sTop, P.f0)), h = HF.hoists.find(q => q.id === st.hoist) || HF.hoists[0];
      if (+Lsel < D - .05 && h.t > 0) { F = along(P.f0, P.sTop, (D - +Lsel)*h.t); info.hoist = F[1] - P.f0[1]; draw.halyards.push([P.f0, F]); }
    }
    const E = HF.earths.find(q => q.id === st.earth) || HF.earths[0], g = [F[0], F[1] - HF.earthStub, F[2]], lead = [g[0], ws, g[2]], loads = [];
    wires.push(W(g, F, 'lead')); draw.tuner = F; draw.cp = []; draw.coax = null;
    if (E.sea) { wires.push(W(lead, g, 'seawire')); loads.push([[lead[0], 0, lead[2]], HF.groundOhm]); draw.sea = [g, lead]; }
    if (E.cp) {                                              // forward along the starboard toe rail, a point every metre or so
      const C = HF.counterpoise, at = x => [x, sheerY(x) + C.above, halfB(x) - C.inset], pts = [g, at(g[0] + .05)];
      let left = st.cpLen - len(sub(pts[1], g)), x = pts[1][0];
      while (left > 1e-3) { let nx = x + Math.min(1, left); const p = at(nx), l = len(sub(p, pts[pts.length - 1])); if (l > left) { nx = x + (nx - x)*left/l; } const q = at(nx); left -= len(sub(q, pts[pts.length - 1])); pts.push(q); x = nx; }
      for (let i = 0; i < pts.length - 1; i++) wires.push(W(pts[i], pts[i + 1], 'counterpoise'));
      if (E.cpEnd) { const e = pts[pts.length - 1], w = [e[0], ws, e[2] + .15]; wires.push(W(e, w, 'seawire')); loads.push([[w[0], 0, w[2]], HF.groundOhm]); pts.push(w); }
      draw.cp = pts; info.cp = st.cpLen;
    }
    if (E.coax) {                                            // the coax outer: down into the lazarette and forward to a choke, where it stops
      const c1 = [g[0], g[1] - Math.max(.4, g[1] - sheerY(g[0]) - .1), g[2] - .25], rest = E.coax - len(sub(c1, g));
      wires.push(W(g, c1, 'coax')); draw.coax = [g, c1];
      if (rest > .1) { const c2 = along(c1, [g[0] + E.coax, c1[1], c1[2] - .3], rest); wires.push(W(c1, c2, 'coax')); draw.coax.push(c2); }
    }
    if (lay === 'sloper') {
      const D = len(sub(P.sTop, P.f0)), L = Lsel === 'fit' ? D : +Lsel;
      if (L <= D + 1e-6) { const e = along(F, P.sTop, L); wires.push(W(F, e, 'antenna')); draw.wire.push([F, e]); draw.ends.push(e); draw.halyards.push([e, P.block]); }
      else {
        const R = HF.rods.find(r => r.id === st.rod), k = Math.tan(HF.rodRise*Math.PI/180), u0 = [R.dir[0], k, R.dir[1]], un = len(u0), u = u0.map(v => v/un);
        const tipAt = t => P.f0.map((v, i) => v + u[i]*t), tot = t => t + len(sub(P.sTop, tipAt(t)));
        let a = 0, b = L; for (let i = 0; i < 50; i++) { const m = (a + b)/2; if (tot(m) < L) a = m; else b = m; }
        const tip = tipAt(a); info.rod = a;
        wires.push(W(P.f0, tip, 'antenna'), W(tip, P.sTop, 'antenna')); draw.wire.push([P.f0, tip, P.sTop]); draw.rod = [P.f0, tip]; draw.ends.push(P.sTop); draw.halyards.push([P.sTop, P.block]);
      }
      info.reach = D; info.total = L;
    } else {
      const d1 = len(sub(P.apex, P.f0)), d2 = len(sub(P.bow, P.apex)), fit = d1 + d2, L = Lsel === 'fit' ? fit : Math.min(+Lsel, fit);
      if (L <= d1) { const e = along(P.f0, P.apex, L); wires.push(W(P.f0, e, 'antenna')); draw.wire.push([P.f0, e]); draw.ends.push(e); }
      else { const e = along(P.apex, P.bow, L - d1); wires.push(W(P.f0, P.apex, 'antenna'), W(P.apex, e, 'antenna')); draw.wire.push([P.f0, P.apex, e]); draw.ends.push(e); if (L < fit - .3) draw.halyards.push([e, P.bow]); }
      if (L <= d1) draw.halyards.push([draw.ends[0], P.block]); info.reach = fit; info.total = L;
    }
    return { wires, feed: S(F), loads, draw, info, P };
  }

  /* ---------- Matching ---------- */
  const swr = (Z, ratio) => { const zr = Z.re/ratio, zi = Z.im/ratio, nr = zr - 50, d = (zr + 50)**2 + zi*zi, gr = (nr*(zr + 50) + zi*zi)/d, gi = (zi*(zr + 50) - nr*zi)/d, g = Math.min(.9999, Math.hypot(gr, gi)); return (1 + g)/(1 - g); };
  /* L network to 50 Ω, the better of its layouts: loss in dB from the coil and capacitor Q. */
  function tunerLoss(Z) {
    const R = Math.max(Z.re, .01), X = Z.im, R0 = 50, { L: QL, C: QC } = HF.tunerQ; let best = Infinity;
    if (R < R0) for (const sg of [1, -1]) {                             // series part beside the load, shunt part at the radio side
      const Xt = sg*Math.sqrt(R*(R0 - R)), Xs = Xt - X, q = Math.sqrt(R0/R - 1);
      best = Math.min(best, Math.abs(Xs)/(Xs > 0 ? QL : QC)/R + q/(Xt > 0 ? QC : QL));
    }
    const m2 = R*R + X*X, G = R/m2, B = -X/m2;
    if (G < 1/R0) for (const sg of [1, -1]) {                           // shunt part beside the load, series part at the radio side
      const Bt = sg*Math.sqrt(G*(1/R0 - G)), Bp = Bt - B, q = Math.sqrt(1/(R0*G) - 1);
      best = Math.min(best, Math.abs(Bp)/(Bp > 0 ? QC : QL)/G + q/(Bt > 0 ? QL : QC));
    }
    return 10*Math.log10(1 + best);
  }

  /* ---------- Solver in a worker ---------- */
  function workerFn() {
    const M = hfMoMFactory();
    onmessage = e => {
      if (e.data.group === 'trim') {
        const { id, group, key, mid, lens, models, segLen, freqs } = e.data;
        postMessage({ id, group, key, mid, lens, Z: models.map(o => { const m = M.build(o.wires, segLen), fb = m.basisAt(o.feed), ld = {}; o.loads.forEach(([p, R]) => { const b = m.basisAt(p); if (b >= 0) ld[b] = R; }); return freqs.map(f => M.solve(m, f, fb, ld).Z); }) });
        return;
      }
      const { id, group, key, wires, segLen, feed, loads, jobs } = e.data, m = M.build(wires, segLen), fb = m.basisAt(feed), ld = {};
      loads.forEach(([p, R]) => { const b = m.basisAt(p); if (b >= 0) ld[b] = R; });
      if (group) { postMessage({ id, group, key, kind: 'opt', Z: jobs.map(j => M.solve(m, j.f, fb, ld).Z) }); return; }
      postMessage({ id, kind: 'model', segs: m.segs.map(s => [s.A, s.B, s.r, wires[s.wire].kind]), N: m.N });
      jobs.forEach((j, i) => {
        const s = M.solve(m, j.f, fb, ld), out = { id, kind: 'job', i, tag: j.tag, f: j.f, Z: s.Z, Pin: s.Pin, loss: s.loss, earth: s.earth };
        if (j.pattern) out.pat = M.pattern(m, s, j.pattern[0], j.pattern[1]);
        if (j.cur) out.cur = s.seg.map(c => Math.hypot((c[0] + c[2])/2, (c[1] + c[3])/2));
        if (j.cur) out.curMax = Math.max(...s.seg.map(c => Math.max(Math.hypot(c[0], c[1]), Math.hypot(c[2], c[3]))));
        postMessage(out);
      });
      postMessage({ id, kind: 'done' });
    };
  }
  function makeWorker() {
    try {
      const src = `const HF = ${JSON.stringify(HF)};\n${hfMoMFactory.toString()}\n(${workerFn.toString()})();`;
      const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' })), w = new Worker(url); URL.revokeObjectURL(url); return w;
    } catch (e) { return null; }
  }
  let busy = false, optPending = 0;
  /* ---------- Every choice's SWR, so the panel can mark the ones above 3:1 ----------
     Each alternative to the current choices (one changed at a time) is solved at the band's edges and centre, after the main run. */
  const optZ = new Map();
  /* ---------- Trimming: a resonant wire is cut to its best length for its band, with the setup as chosen ---------- */
  const trimmed = new Map(), trimPending = new Set(); let forceLen = null;
  const tagOf = () => { const e = HF.layouts.find(l => l.id === st.layout).lengths.find(([v]) => String(v) === String(st.len[st.layout])); return e && e[2]; };
  const trimKey = () => JSON.stringify([st.layout, st.len[st.layout], st.rod, st.rig, st.earth, st.cpLen, st.hoist, st.match[st.layout]]);
  function effLen() {
    if (forceLen !== null) return forceLen;
    const v = st.len[st.layout]; if (v === 'fit' || !tagOf()) return v;
    return trimmed.has(trimKey()) ? trimmed.get(trimKey()) : +v;
  }
  function postTrim() {                  // the current state's wire at trim.n lengths, solved at the band's edges and centre
    const k = trimKey(), nom = +st.len[st.layout], T = HF.trim, b = HF.bands.find(q => q.id === tagOf()); if (trimPending.has(k)) return;
    const lens = Array.from({ length: T.n }, (_, i) => +(nom*(T.lo + (T.hi - T.lo)*i/(T.n - 1))).toFixed(2));
    const models = lens.map(l => { forceLen = l; try { const L = layout(); return { wires: L.wires, feed: L.feed, loads: L.loads }; } finally { forceLen = null; } });
    trimPending.add(k); worker.postMessage({ id: run, group: 'trim', key: k, mid: st.match[st.layout], lens, models, segLen: HF.segment, freqs: [b.lo, b.f, b.hi] });
  }
  function gotTrim(d) {
    trimPending.delete(d.key);
    const score = Zs => HF.matches[d.mid].tuner ? Math.max(...Zs.map(z => tunerLoss(z))) : Math.max(...Zs.map(z => swr(z, HF.matches[d.mid].ratio)));
    let best = 0; d.Z.forEach((Zs, i) => { if (score(Zs) < score(d.Z[best])) best = i; });
    trimmed.set(d.key, d.lens[best]);
  }
  const stateKey = () => JSON.stringify([st.layout, st.len[st.layout], effLen(), st.rod, st.rig, st.earth, st.cpLen, st.hoist, st.band]);
  function withState(change, fn) { const keep = JSON.parse(JSON.stringify(st)); change(st); try { return fn(); } finally { Object.keys(keep).forEach(k => { st[k] = keep[k]; }); } }
  const hoistable = () => { if (st.layout !== 'sloper' || st.len.sloper === 'fit') return false; const P = places(); return +effLen() < len(sub(P.sTop, P.f0)) - .05; };
  function choiceChanges() {
    const lay = HF.layouts.find(l => l.id === st.layout), out = [];
    lay.lengths.forEach(([v]) => out.push(s => { s.len[s.layout] = v === 'fit' ? 'fit' : +v; }));
    if (st.layout !== 'dipole') {
      HF.earths.forEach(e => out.push(s => { s.earth = e.id; }));
      if (HF.earths.find(e => e.id === st.earth).cp) HF.counterpoise.lengths.forEach(l => out.push(s => { s.cpLen = l; }));
    }
    if (hoistable()) HF.hoists.forEach(h => out.push(s => { s.hoist = h.id; }));
    if (st.layout === 'sloper' && !hoistable() && st.len.sloper !== 'fit') HF.rods.forEach(r => out.push(s => { s.rod = r.id; }));
    HF.rigEarths.forEach(([v]) => out.push(s => { s.rig = v; }));
    return out;
  }
  function queueChoices() {
    if (!worker || !on) return;
    const band = HF.bands.find(b => b.id === st.band), seen = new Set([stateKey()]);
    choiceChanges().forEach(ch => withState(ch, () => {
      if (tagOf() && !trimmed.has(trimKey())) { if (!trimPending.has(trimKey())) { optPending++; postTrim(); } return; }   // trimmed first, solved on the next pass
      const k = stateKey(); if (seen.has(k) || optZ.has(k)) return; seen.add(k);
      const L = layout(); optPending++;
      worker.postMessage({ id: run, group: 'opt', key: k, wires: L.wires, segLen: HF.segment, feed: L.feed, loads: L.loads, jobs: [band.lo, band.f, band.hi].map(f => ({ f })) });
    }));
  }
  /* Worst SWR across the band for a set of impedances and a match; null when an autotuner takes it (the radio then sees a match). */
  /* The feed system for impedance Z at f MHz: the transformer, the coax into the cabin (its loss grows with the SWR on it), and a tuner at
     either end. swrRadio is what the radio's own meter sees; ok says whether the radio (or the tuner in front of it) is safe. */
  function chain(Z, f, mid) {
    const m = HF.matches[mid], C = HF.coax.types[st.coax], l = st.coaxLen + (st.layout === 'dipole' ? HF.coax.upMast : 0);
    const A = (C.k1*Math.sqrt(f) + C.k2*f)*l/100, out = { m, A, l, xf: m.ratio > 1 ? HF.xfLoss : 0 };
    if (m.tuner) { out.tl = tunerLoss(Z); out.cx = A; out.swrFeed = swr(Z, 1); out.swrRadio = 1; out.ok = out.tl < 3 && Math.hypot(Z.re, Z.im) < 5000; }
    else {
      const zr = Z.re/m.ratio, zi = Z.im/m.ratio, d = (zr + 50)**2 + zi*zi, gr = ((zr - 50)*(zr + 50) + zi*zi)/d, gi = (zi*(zr + 50) - (zr - 50)*zi)/d;
      const rho = Math.min(.99999, Math.hypot(gr, gi)), a = 10**(A/10), g = 10**(-A/10), ph = -2*2*Math.PI*f*1e6/(HFMoM.C0*C.vf)*l;
      const ir = g*(gr*Math.cos(ph) - gi*Math.sin(ph)), ii = g*(gr*Math.sin(ph) + gi*Math.cos(ph)), rin = Math.hypot(ir, ii), dn = (1 - ir)**2 + ii*ii;
      const Zin = { re: 50*(1 - ir*ir - ii*ii)/dn, im: 50*2*ii/dn };
      out.cx = 10*Math.log10((a*a - rho*rho)/(a*(1 - rho*rho))); out.swrFeed = (1 + rho)/(1 - rho); out.swrIn = (1 + rin)/(1 - rin);
      if (m.cabinTuner) { out.tl = tunerLoss(Zin); out.swrRadio = 1; out.ok = out.swrIn <= HF.cabinTunerMax; }
      else { out.tl = 0; out.swrRadio = out.swrIn; out.ok = out.swrIn <= HF.radioTuner; }
    }
    out.feedDb = out.xf + out.cx + out.tl; return out;
  }
  /* Worst across the band for impedances Zs at freqs: the SWR the radio sees without a tuner; with a tuner, null when it matches everywhere. */
  const worstSwr = (Zs, mid, freqs) => {
    const m = HF.matches[mid]; if (!Zs || Zs.some(z => !z)) return undefined;
    const b = HF.bands.find(q => q.id === st.band), F = freqs || [b.lo, b.f, b.hi], cs = Zs.map((z, i) => chain(z, F[i], mid));
    if (m.tuner || m.cabinTuner) return cs.every(c => c.ok) ? null : Infinity;
    return Math.max(...cs.map(c => c.swrRadio));
  };
  const markOf = w => w === undefined || w === null ? null : { bad: w > HF.radioTuner, note: w === Infinity ? 'tuner cannot match' : `SWR ${swrTxt(w)}` };
  const choiceMark = ch => withState(ch, () => markOf(worstSwr(optZ.get(stateKey()), st.match[st.layout])));
  function start(onlyBand) {          // onlyBand: same wire, another band; the other bands and the sweep are kept
    run++; const id = run, band = HF.bands.find(b => b.id === st.band), jobs = [{ f: band.f, tag: 'main', pattern: [HF.pattern.az, HF.pattern.el], cur: true }];
    if (onlyBand) { res.main = null; }
    else {
      cfg = { L: layout() }; res = { bands: {}, edges: {}, sweep: [] }; segs = null;
      HF.bands.forEach(b => jobs.push({ f: b.f, tag: 'band:' + b.id, pattern: [24, 18] }, { f: b.lo, tag: 'edge:' + b.id }, { f: b.hi, tag: 'edge:' + b.id }));
      const n = 48, f0 = 1.75, f1 = 30.5; for (let i = 0; i <= n; i++) jobs.push({ f: f0*Math.pow(f1/f0, i/n), tag: 'sweep' });
    }
    const L = cfg.L;
    const msg = { id, wires: L.wires, segLen: HF.segment, feed: L.feed, loads: L.loads, jobs };
    if ((busy || optPending || trimPending.size) && worker) { worker.terminate(); worker = null; trimPending.clear(); } optPending = 0;
    if (!worker) { worker = makeWorker(); if (worker) worker.onmessage = e => receive(e.data); }
    busy = true; if (!onlyBand) drawHardware(); render();
    if (worker) worker.postMessage(msg);
    else setTimeout(() => {                                   // no workers: solve on the page, a step at a time
      const M = HFMoM, m = M.build(msg.wires, msg.segLen), fb = m.basisAt(msg.feed), ld = {}; msg.loads.forEach(([p, R]) => { ld[m.basisAt(p)] = R; });
      receive({ id, kind: 'model', segs: m.segs.map(s => [s.A, s.B, s.r, msg.wires[s.wire].kind]) });
      let i = 0; const step = () => {
        if (id !== run || !on) return; if (i >= jobs.length) { receive({ id, kind: 'done' }); return; }
        const j = jobs[i], s = M.solve(m, j.f, fb, ld), out = { id, kind: 'job', i, tag: j.tag, f: j.f, Z: s.Z, Pin: s.Pin, loss: s.loss, earth: s.earth };
        if (j.pattern) out.pat = M.pattern(m, s, j.pattern[0], j.pattern[1]);
        if (j.cur) { out.cur = s.seg.map(c => Math.hypot((c[0] + c[2])/2, (c[1] + c[3])/2)); out.curMax = Math.max(...out.cur); }
        receive(out); i++; setTimeout(step, 0);
      }; step();
    }, 0);
  }
  function receive(d) {
    if (d.group === 'trim') {
      gotTrim(d);
      if (d.key === trimKey()) { optPending = 0; refresh(); }                       // the wire being shown: now solve it at its trimmed length
      else { optPending = Math.max(0, optPending - 1); if (on && !busy) { controls(); queueChoices(); } }
      return;
    }
    if (d.group === 'opt') { optPending = Math.max(0, optPending - 1); optZ.set(d.key, d.Z); if (on) controls(); return; }
    if (!on || d.id !== run) return;
    if (d.kind === 'model') { segs = d.segs; return; }
    if (d.kind === 'done') {
      busy = false; const b = HF.bands.find(q => q.id === st.band), e = res.edges[b.id], c = res.bands[b.id] || res.main;
      if (e && c) { const lo = e.find(z => z.f === b.lo), hi = e.find(z => z.f === b.hi); if (lo && hi) optZ.set(stateKey(), [lo.Z, c.Z, hi.Z]); }
      controls(); render(); queueChoices(); return;
    }
    if (d.tag.startsWith('edge:')) { (res.edges[d.tag.slice(5)] ||= []).push({ f: d.f, Z: d.Z }); return; }
    if (d.tag === 'main') { res.main = d; drawResult(); }
    else if (d.tag.startsWith('band:')) res.bands[d.tag.slice(5)] = d;
    else res.sweep.push(d);
    render();
  }

  /* ---------- 3D ---------- */
  const cmap = t => { const s = [[0, [43, 58, 140]], [.35, [31, 160, 168]], [.6, [123, 209, 72]], [.8, [242, 208, 59]], [1, [224, 64, 42]]]; t = clamp(t, 0, 1); let i = 0; while (i < s.length - 2 && t > s[i + 1][0]) i++; const [a, ca] = s[i], [b, cb] = s[i + 1], f = (t - a)/(b - a); return ca.map((v, k) => (v + (cb[k] - v)*f)/255); };
  const copper = () => M('#b8642a', { roughness: .45, metalness: .6 });
  function clearGroup(name) { const g = group.getObjectByName(name); if (g) { group.remove(g); disposeTree(g); } const n = new T.Group(); n.name = name; group.add(n); return n; }
  function drawHardware() {
    const g = clearGroup('hardware'), d = cfg.L.draw, wireMat = copper(), white = M('#f2f0e8', { roughness: .4 }), rope = M('#3a3d42', { roughness: .9 });
    d.wire.forEach(pl => { for (let i = 0; i < pl.length - 1; i++) rod(g, pl[i], pl[i + 1], .006, wireMat, 6); });
    d.halyards.forEach(([a, b]) => rod(g, a, b, .003, rope, 5));
    d.ends.forEach(p => put(g, new T.SphereGeometry(.03, 12, 8), white).position.set(...p));
    if (d.rod) { rod(g, d.rod[0], d.rod[1], .022, white, 12, .016); }
    if (d.cp && d.cp.length) for (let i = 0; i < d.cp.length - 1; i++) rod(g, d.cp[i], d.cp[i + 1], .004, wireMat, 6);
    if (d.coax) for (let i = 0; i < d.coax.length - 1; i++) rod(g, d.coax[i], d.coax[i + 1], .004, mat.dark, 6);
    if (d.sea) rod(g, d.sea[0], d.sea[1], .004, wireMat, 6);
    if (d.tuner) box(g, [d.tuner[0] + .12, d.tuner[1] + .07, d.tuner[2] - .08], [.26, .14, .18], M('#8d9399', { roughness: .5 }));
    if (d.balun) box(g, [d.balun[0], d.balun[1] - .08, d.balun[2]], [.06, .14, .06], mat.dark);
    A.renderer.shadowMap.needsUpdate = true;
  }
  function drawResult() {
    const r = res.main; if (!r || !segs) return;
    // currents: a tube over every conductor of the model, coloured by current on a 30 dB scale
    const g = clearGroup('currents'), pos = [], col = [], idx = [], max = Math.max(...r.cur), n = 6;
    segs.forEach(([a, b, rad, kind], k) => {
      if (st.show === 'pattern' && kind !== 'antenna') return;
      const c = cmap(1 + 20*Math.log10(Math.max(r.cur[k], 1e-9)/max)/30), A0 = new V3(a[0], a[1] + ws, a[2]), B0 = new V3(b[0], b[1] + ws, b[2]);
      const ax = B0.clone().sub(A0).normalize(), p1 = Math.abs(ax.y) < .9 ? new V3(0, 1, 0) : new V3(1, 0, 0), u = p1.cross(ax).normalize(), v = ax.clone().cross(u);
      const R = kind === 'antenna' ? .022 : kind === 'mast' ? .115 : kind === 'post' || kind === 'lead' || kind === 'bond' ? .03 : kind === 'counterpoise' || kind === 'coax' ? .02 : kind === 'boom' ? .07 : kind === 'spreader' ? .035 : .014, base = pos.length/3;
      for (const P of [A0, B0]) for (let i = 0; i < n; i++) { const t = i/n*Math.PI*2, o = u.clone().multiplyScalar(Math.cos(t)*R).addScaledVector(v, Math.sin(t)*R); pos.push(P.x + o.x, P.y + o.y, P.z + o.z); col.push(...c); }
      for (let i = 0; i < n; i++) { const j = (i + 1)%n; idx.push(base + i, base + n + i, base + j, base + j, base + n + i, base + n + j); }
    });
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new T.Float32BufferAttribute(col, 3)); geo.setIndex(idx); geo.computeVertexNormals();
    const cm = new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: .85, side: T.DoubleSide })); cm.renderOrder = 3; g.add(cm);
    // beam pattern: distance from the mast foot at the water grows with gain, floorDb below the strongest direction is the centre
    const pg = clearGroup('pattern'); if (st.show === 'currents') { A.wake(); return; }
    const { g: grid, nAz, nEl, best } = r.pat, Rm = HF.pattern.radius, fl = HF.pattern.floorDb, O = [RG.mastX, ws + .03, 0];
    const rho = v => Rm*Math.max(0, (v - best.G + fl)/fl), P3 = (j, i) => { const el = Math.max(.5, 90*j/nEl)*Math.PI/180, az = i/nAz*2*Math.PI, q = rho(grid[j][i]); return [O[0] + q*Math.cos(el)*Math.cos(az), O[1] + q*Math.sin(el), O[2] + q*Math.cos(el)*Math.sin(az)]; };
    const lp = [], lc = [], li = [];
    for (let j = 0; j <= nEl; j++) for (let i = 0; i <= nAz; i++) { lp.push(...P3(j, i)); lc.push(...cmap((grid[j][i] - best.G + fl)/fl)); }
    for (let j = 0; j < nEl; j++) for (let i = 0; i < nAz; i++) { const a = j*(nAz + 1) + i, b = a + nAz + 1; li.push(a, b, a + 1, a + 1, b, b + 1); }
    const lg = new T.BufferGeometry(); lg.setAttribute('position', new T.Float32BufferAttribute(lp, 3)); lg.setAttribute('color', new T.Float32BufferAttribute(lc, 3)); lg.setIndex(li);
    const lobe = new T.Mesh(lg, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: .32, side: T.DoubleSide, depthWrite: false })); lobe.renderOrder = 5; pg.add(lobe);
    const line = pts => { const l = new T.Line(new T.BufferGeometry().setFromPoints(pts.map(p => new V3(...p))), new T.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: .8 })); l.renderOrder = 6; pg.add(l); };
    const jb = Math.round(best.el/90*nEl), ib = Math.round(best.az/360*nAz)%nAz, ib2 = (ib + nAz/2)%nAz;
    line(Array.from({ length: nAz + 1 }, (_, i) => P3(jb, i)));                                                 // round the boat at the best elevation
    line([...Array.from({ length: nEl + 1 }, (_, j) => P3(j, ib)), ...Array.from({ length: nEl + 1 }, (_, j) => P3(nEl - j, ib2))]);   // the vertical cut through the best bearing
    A.wake();
  }

  /* ---------- Panel ---------- */
  const css = document.createElement('style');
  css.textContent = `#hfPanel{position:fixed;left:16px;top:96px;width:352px;max-height:calc(100dvh - 250px);overflow:auto;max-width:calc(100vw - 32px)}#hfPanel[hidden]{display:none}
  @media (max-width:760px){#hfPanel{top:auto;bottom:calc(112px + env(safe-area-inset-bottom,0px));left:8px;right:8px;width:auto;max-height:45dvh}}
  #hfPanel canvas{display:block;width:100%;margin:6px 0 0}.hf-plots{display:grid;grid-template-columns:1fr;gap:8px}.hf-plots figure:last-child canvas{max-width:230px;margin:6px auto 0}#hfPanel .stats dd.bad{color:#a4331f}.hf-plots figure{margin:0}.hf-plots figcaption,.hf-cap{font-size:11.5px;color:var(--ink2);margin:2px 2px 0}
  .hf-key{margin:8px 2px 0;font-size:12px;color:var(--ink2)}.hf-key i{display:block;height:9px;margin:3px 0 2px;border-radius:5px;background:linear-gradient(90deg,#2b3a8c,#1fa0a8 35%,#7bd148 60%,#f2d03b 80%,#e0402a)}.hf-key span{display:flex;justify-content:space-between}
  .hf-table{width:100%;border-collapse:collapse;font-size:12px;margin:2px 0 4px}.hf-table th{text-align:left;font-weight:600;color:var(--ink2);padding:3px 2px;vertical-align:bottom}.hf-table td{padding:4px 2px;border-top:1px solid var(--line);font-variant-numeric:tabular-nums;white-space:nowrap}.hf-table tr.me td{font-weight:700}
  .hf-table td.good{color:#2d7a3a}.hf-table td.bad{color:#a4331f}.hf-busy{font-size:12px;color:var(--ink2);margin:6px 2px 0}
  #hfMatch,#hfEarth,#hfHoist,#hfRod,#hfBond{flex-wrap:wrap}#hfMatch label,#hfEarth label,#hfHoist label,#hfRod label,#hfBond label{flex:1 1 40%}
  .hf-swr{display:block;font-size:11px;font-weight:500;opacity:.9;font-variant-numeric:tabular-nums}.chips .hf-swr{display:inline;margin-left:6px}
  #hfPanel label.hf-bad{color:#a4331f;background:rgba(164,51,31,.10);font-weight:600}#hfPanel label.hf-bad:has(input:checked){background:#a4331f;color:#fff}`;
  document.head.append(css);
  const panel = document.createElement('details'); panel.className = 'arch'; panel.id = 'hfPanel'; panel.open = true; panel.hidden = true;
  panel.innerHTML = `<summary>HF antenna <span id="hfCurrent"></span></summary><div class="arch-body">
    <fieldset class="pick" id="hfLayout" style="grid-template-columns:1fr"><legend>Layout</legend></fieldset>
    <fieldset class="seg"><legend id="hfLenLegend">Wire length</legend><div class="chips" id="hfLen"></div></fieldset>
    <fieldset class="seg" id="hfRodWrap"><legend>Rod, if the wire is longer than the reach</legend><div id="hfRod"></div></fieldset>
    <fieldset class="seg" id="hfHoistWrap"><legend>Where the wire sits on its line from the stern corner to the masthead</legend><div id="hfHoist"></div></fieldset>
    <p class="hf-cap">Red: the worst SWR across the band is above 3:1 with that choice, everything else as it is now. Figures appear once the choice has been worked out.</p>
    <fieldset class="seg"><legend>Matching at the feed</legend><div id="hfMatch"></div></fieldset>
    <fieldset class="seg"><legend>Coax from the feed to the radio</legend><div id="hfCoax"></div><div class="chips" id="hfCoaxLen"></div></fieldset>
    <fieldset class="seg" id="hfEarthWrap"><legend>Earth at the tuner</legend><div id="hfEarth"></div></fieldset>
    <fieldset class="seg" id="hfCpWrap"><legend>Counterpoise along the toe rail</legend><div class="chips" id="hfCp"></div></fieldset>
    <fieldset class="seg"><legend>Band</legend><div class="chips" id="hfBand"></div></fieldset>
    <fieldset class="seg"><legend>Rig earth</legend><div id="hfBond"></div></fieldset>
    <fieldset class="seg"><legend>Show</legend><div id="hfShow"></div></fieldset>
    <div class="hf-key"><i></i><span><b style="font-weight:500">Weak</b><b style="font-weight:500">Pattern: ${HF.pattern.floorDb} dB range · currents: 30 dB</b><b style="font-weight:500">Strong</b></span></div>
    <p class="hf-busy" id="hfBusy"></p>
    <div class="stats" id="hfStats"></div>
    <div class="hf-plots"><figure><canvas id="hfEl" width="320" height="190"></canvas><figcaption id="hfElCap"></figcaption></figure><figure><canvas id="hfAz" width="320" height="320"></canvas><figcaption id="hfAzCap"></figcaption></figure></div>
    <div class="stats"><h2 id="hfSweepTitle">SWR from 1.8 to 30 MHz</h2></div><canvas id="hfSweep" width="660" height="260"></canvas><p class="hf-cap" id="hfSweepCap"></p>
    <div class="stats" id="hfBands"></div>
    <div class="stats" id="hfVhf"></div>
    <p class="fine">Method of moments on thin wires: the antenna wire with the mast, spreaders, stays and boom, all of them connected at the masthead. As the boat is, the rig reaches the sea only through the VHF coax, the radio's negative, the engine and the shaft, along a route estimated here; the other rig earth choices choke that off, or strap the mast foot, and then every stay too, to electrodes in the sea. The sea is a perfect conductor next to the boat and real sea water for the far-off reflection. Copper and stainless losses are included; a bare wire in the sea is taken as ${HF.groundOhm} Ω of contact. A counterpoise is insulated and stays out of the water; once its end touches the sea it becomes a sea earth. A counterpoise is a wire along the starboard toe rail, 3 cm above the deck; with neither, the coax's outer braid is the only earth, as far as a choke 2 m along it. Not modelled: lifelines, pulpit, pushpit, the solar arch, the rest of the coax and the sails, all of which shift the figures a little. Treat SWR and gain as estimates, and check with an antenna analyser on board.</p></div>`;
  document.body.append(panel);
  const $ = id => panel.querySelector('#' + id);
  const radios = (id, name, items, get, set) => {
    const box = $(id); box.innerHTML = '';
    items.forEach(([v, label, dis, mark]) => {
      const l = document.createElement('label'), i = document.createElement('input'); i.type = 'radio'; i.name = name; i.value = v; i.checked = String(get()) === String(v); i.disabled = !!dis;
      i.addEventListener('change', () => { set(v); refresh(); }); l.append(i, document.createTextNode(label));
      if (mark) { const s = document.createElement('span'); s.className = 'hf-swr'; s.textContent = mark.note; l.append(s); l.classList.toggle('hf-bad', mark.bad); }
      box.append(l);
    });
  };
  function controls() {
    const lay = HF.layouts.find(l => l.id === st.layout), P = places();
    radios('hfLayout', 'hfLayout', HF.layouts.map(l => [l.id, l.name]), () => st.layout, v => { st.layout = v; });
    const reach = st.layout === 'vee' ? len(sub(P.vTop, P.f0)) + len(sub(P.bow, P.vTop)) : len(sub(P.sTop, P.f0));
    $('hfLenLegend').textContent = st.layout === 'dipole' ? 'Leg length' : 'Wire length';
    if (!lay.matches.includes(st.match[st.layout])) st.match[st.layout] = lay.matches[0];
    const mk = ch => choiceMark(ch);           // the worst SWR in the band with that one choice changed; red above 3:1
    const lenLabel = (v, label, band) => {
      if (v === 'fit') return `${label}, ${f1(reach)} m`;
      if (!band) return label;
      const t = withState(s => { s.len[s.layout] = +v; }, () => trimmed.get(trimKey())), legs = st.layout === 'dipole' ? '2 × ' : '';
      return t !== undefined ? `${label}, trimmed to ${legs}${f2(t)} m` : `${label}, about ${legs}${f2(+v)} m`;
    };
    radios('hfLen', 'hfLen', lay.lengths.map(([v, label, band]) => [v, lenLabel(v, label, band), st.layout === 'vee' && v !== 'fit' && v > reach, mk(s => { s.len[s.layout] = v === 'fit' ? 'fit' : +v; })]), () => st.len[st.layout], v => { st.len[st.layout] = v === 'fit' ? 'fit' : +v; });
    $('hfRodWrap').hidden = st.layout !== 'sloper' || hoistable() || st.len.sloper === 'fit';
    radios('hfRod', 'hfRod', HF.rods.map(r => [r.id, r.name, false, mk(s => { s.rod = r.id; })]), () => st.rod, v => { st.rod = v; });
    $('hfHoistWrap').hidden = !hoistable();
    radios('hfHoist', 'hfHoist', HF.hoists.map(h => [h.id, h.name, false, mk(s => { s.hoist = h.id; })]), () => st.hoist, v => { st.hoist = v; });
    const here = optZ.get(stateKey());
    radios('hfMatch', 'hfMatch', lay.matches.map(m => [m, HF.matches[m].name, false, markOf(worstSwr(here, m))]), () => st.match[st.layout], v => { st.match[st.layout] = v; });
    radios('hfCoax', 'hfCoax', Object.entries(HF.coax.types).map(([k, c]) => [k, c.name]), () => st.coax, v => { st.coax = v; });
    radios('hfCoaxLen', 'hfCoaxLen', HF.coax.lengths.map(l => [l, st.layout === 'dipole' ? `${l} + ${HF.coax.upMast} m up the mast` : `${l} m`]), () => st.coaxLen, v => { st.coaxLen = +v; });
    $('hfEarthWrap').hidden = st.layout === 'dipole';
    radios('hfEarth', 'hfEarth', HF.earths.map(q => [q.id, q.name, false, mk(s => { s.earth = q.id; })]), () => st.earth, v => { st.earth = v; });
    $('hfCpWrap').hidden = st.layout === 'dipole' || !HF.earths.find(q => q.id === st.earth).cp;
    radios('hfCp', 'hfCp', HF.counterpoise.lengths.map(l => [l, `${f1(l)} m`, false, mk(s => { s.cpLen = l; })]), () => st.cpLen, v => { st.cpLen = +v; });
    const bandMark = b => { const e = (res.edges || {})[b.id], c = (res.bands || {})[b.id]; if (!e || !c) return null; const lo = e.find(z => z.f === b.lo), hi = e.find(z => z.f === b.hi); return lo && hi ? markOf(worstSwr([lo.Z, c.Z, hi.Z], st.match[st.layout], [b.lo, b.f, b.hi])) : null; };
    radios('hfBand', 'hfBand', HF.bands.map(b => [b.id, b.name, false, bandMark(b)]), () => st.band, v => { st.band = v; });
    radios('hfBond', 'hfBond', HF.rigEarths.map(([v, label]) => [v, label, false, mk(s => { s.rig = v; })]), () => st.rig, v => { st.rig = v; });
    radios('hfShow', 'hfShow', [['both', 'Pattern and currents'], ['pattern', 'Pattern'], ['currents', 'Currents']], () => st.show, v => { st.show = v; });
  }
  let lastKey = '', lastBand = '', trimming = false;
  function refresh() {
    controls();
    if (tagOf() && !trimmed.has(trimKey())) {                                         // a resonant wire: find its best length first
      if ((busy || optPending || trimPending.size) && worker) { worker.terminate(); worker = null; trimPending.clear(); }
      optPending = 0; busy = false; run++;
      if (!worker) { worker = makeWorker(); if (worker) worker.onmessage = e => receive(e.data); }
      if (worker) { postTrim(); trimming = true; res = { bands: {}, edges: {}, sweep: [] }; render(); return; }
    }
    trimming = false;
    const key = JSON.stringify([st.layout, st.len[st.layout], effLen(), st.rod, st.rig, st.earth, st.cpLen, st.hoist]);
    if (key !== lastKey) { lastKey = key; lastBand = st.band; start(false); }
    else if (st.band !== lastBand) { lastBand = st.band; start(!busy); }
    else { drawResult(); render(); }
  }

  const f0n = v => Math.round(v).toLocaleString('en-GB'), f1 = v => v.toLocaleString('en-GB', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const f2 = v => v.toLocaleString('en-GB', { minimumFractionDigits: v < 5 ? 2 : 1, maximumFractionDigits: v < 5 ? 2 : 1 });
  const zTxt = Z => `${f0n(Z.re)} ${Z.im < 0 ? '−' : '+'} j${f0n(Math.abs(Z.im))} Ω`;
  const bearingTxt = a => { a = ((a%360) + 360)%360; return a < 22.5 || a >= 337.5 ? 'ahead' : a < 67.5 ? 'starboard bow' : a < 112.5 ? 'starboard beam' : a < 157.5 ? 'starboard quarter' : a < 202.5 ? 'astern' : a < 247.5 ? 'port quarter' : a < 292.5 ? 'port beam' : 'port bow'; };
  const swrTxt = v => v > 50 ? 'over 50' : v.toFixed(v < 10 ? 1 : 0);
  function judge(r, mid) {               // the feed system from the radio to the wire, and how much of the radio's power is radiated
    const c = chain(r.Z, r.f, mid || st.match[st.layout]), wire = r.loss/r.Pin, earth = r.earth/r.Pin;
    return { ...c, wire, earth, eff: Math.max(0, 1 - wire - earth)*10**(-c.feedDb/10) };
  }
  const row = (k, v, c) => `<div><dt>${k}</dt><dd${c ? ` class="${c}"` : ''}>${v}</dd></div>`;
  function render() {
    if (!on) return;
    const band = HF.bands.find(b => b.id === st.band), r = res.main, info = cfg ? cfg.L.info : {}, done = Object.keys(res.bands || {}).length;
    $('hfBusy').textContent = trimming ? `Trimming the wire to its best length on ${HF.bands.find(q => q.id === tagOf()).name}…` : busy ? (r ? `Working through the other bands… ${done}/${HF.bands.length}` : 'Calculating…') : '';
    if (!r) { $('hfStats').innerHTML = ''; $('hfCurrent').textContent = band.name; return; }
    const j = judge(r), dB = v => `${v < .05 ? '0.0' : f1(v)} dB`, lossDb = p => -10*Math.log10(Math.max(1e-6, 1 - p));
    $('hfCurrent').textContent = `${band.name} · ${j.m.tuner || j.m.cabinTuner ? '' : `SWR ${swrTxt(j.swrRadio)} · `}${f0n(100*j.eff)} % radiated`;
    const b = r.pat.best, low = r.pat.g[Math.round(10/90*r.pat.nEl)], lowAvg = 10*Math.log10(low.slice(0, -1).reduce((a, v) => a + 10**(v/10), 0)/(low.length - 1));
    const up = r.pat.g[r.pat.nEl][0];
    const wireRows = [];
    if (info.total) wireRows.push(row(st.layout === 'dipole' ? 'Wire, both legs' : 'Wire, feed to end', `${f2(info.total)} m`));
    if (tagOf()) wireRows.push(row('Trimmed for', `lowest worst-in-band SWR on ${HF.bands.find(q => q.id === tagOf()).name}`));
    if (info.reach) wireRows.push(row(st.layout === 'vee' ? 'Stern to masthead to bow' : 'Stern corner to masthead', `${f1(info.reach)} m`));
    if (info.rod !== undefined) wireRows.push(row('Rod needed', `${f1(info.rod)} m`, info.rod > HF.rodMax ? 'bad' : ''));
    if (info.short) wireRows.push(row('Legs', 'Cut short: do not fit', 'bad'));
    if (info.hoist) wireRows.push(row('Feed hoisted above the stern corner', `${f1(info.hoist)} m`));
    if (st.layout !== 'dipole') wireRows.push(row('Earth at the tuner', HF.earths.find(q => q.id === st.earth).name + (info.cp ? `, ${f1(info.cp)} m` : '')));
    $('hfStats').innerHTML = `<h2>The wire</h2><dl>${wireRows.join('')}</dl>
      <h2>At the feed, ${band.name} (${band.f.toFixed(3)} MHz)</h2><dl>
      ${row('Impedance', zTxt(r.Z))}
      ${row(j.m.ratio > 1 ? `SWR on the coax, after the ${j.m.ratio}:1` : j.m.tuner ? 'SWR into the autotuner at the feed' : 'SWR on 50 Ω coax', swrTxt(j.swrFeed))}
      ${j.m.tuner ? row('Autotuner at the feed', j.ok ? 'matches' : 'hard to match', j.ok ? '' : 'bad') : ''}</dl>
      <h2>At the radio, after ${f0n(j.l)} m of ${HF.coax.types[st.coax].name}</h2><dl>
      ${j.m.cabinTuner ? row('SWR into the autotuner', swrTxt(j.swrIn), j.ok ? '' : 'bad') + row(`Autotuner (up to ${HF.cabinTunerMax}:1)`, j.ok ? 'matches; the radio sees 1:1' : 'cannot match', j.ok ? '' : 'bad')
        : j.m.tuner ? row('SWR the radio sees', '1.0') : row('SWR the radio sees, mid-band', swrTxt(j.swrRadio), j.ok ? '' : 'bad')}
      ${(() => { const w = worstSwr(optZ.get(stateKey()), st.match[st.layout]); return w === undefined || w === null ? '' : row('Worst across the band', w === Infinity ? 'the tuner cannot match all of it' : `SWR ${swrTxt(w)}`, w > HF.radioTuner ? 'bad' : ''); })()}</dl>
      <h2>Where the radio's power goes, ${band.name}</h2><dl>
      ${row('Radiated', j.ok || !(j.m.tuner || j.m.cabinTuner) ? `${f0n(100*j.eff)} % (${f1(10*Math.log10(Math.max(1e-6, j.eff)))} dB)` : 'nothing: the tuner cannot match', j.eff < .5 || !j.ok ? 'bad' : '')}
      ${row('Lost in the wire and rig', dB(lossDb(j.wire)))}${j.earth > 1e-4 ? row('Lost in the sea earth', dB(lossDb(j.earth))) : ''}
      ${j.xf ? row(`Lost in the ${j.m.ratio}:1 transformer (estimate)`, dB(j.xf)) : ''}${row(`Lost in the coax${j.m.tuner || j.swrFeed < 1.5 ? '' : `, more at SWR ${swrTxt(j.swrFeed)}`}`, dB(j.cx))}
      ${j.m.tuner || j.m.cabinTuner ? row('Lost in the autotuner', dB(j.tl)) : ''}</dl>
      <h2>Beam</h2><dl>
      ${row('Strongest direction', `${f1(b.G - j.feedDb)} dBi`)}${row('at elevation', `${f0n(b.el)}°, ${bearingTxt(b.az)}`)}
      ${row('Average at 10° elevation, for long distance', `${f1(lowAvg - j.feedDb)} dBi`)}${row('Straight up, for nearby stations', `${f1(up - j.feedDb)} dBi`)}</dl>`;
    plots(r); sweep(); bandTable();
  }

  /* ---------- Plots ---------- */
  const cssVar = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim() || '#14275f';
  function polar(cv, pts, half, labels) {   // pts: [angle rad (0 = right, ccw), dB rel to max]
    const c = cv.getContext('2d'), Wd = cv.width, H = cv.height, cx = Wd/2, cy = half ? H - 26 : H/2, R = half ? Math.min(Wd/2 - 14, H - 40) : Wd/2 - 22, fl = HF.pattern.floorDb;
    c.clearRect(0, 0, Wd, H); c.lineWidth = 1.2; c.strokeStyle = 'rgba(20,39,95,.18)'; c.fillStyle = cssVar('--ink2'); c.font = '20px system-ui,sans-serif';
    for (const d of [0, 10, 20]) { const rr = R*(fl - d)/fl; c.beginPath(); c.arc(cx, cy, rr, half ? Math.PI : 0, Math.PI*2); c.stroke(); }
    const rays = half ? [0, 30, 60, 90, 120, 150, 180] : [0, 45, 90, 135, 180, 225, 270, 315];
    rays.forEach(a => { const t = a*Math.PI/180; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + R*Math.cos(t), cy - R*Math.sin(t)); c.stroke(); });
    c.beginPath(); pts.forEach(([t, d], i) => { const rr = R*Math.max(0, (d + fl)/fl), x = cx + rr*Math.cos(t), y = cy - rr*Math.sin(t); if (i) c.lineTo(x, y); else c.moveTo(x, y); });
    if (!half) c.closePath(); c.fillStyle = 'rgba(31,160,168,.22)'; c.fill(); c.strokeStyle = cssVar('--ink'); c.lineWidth = 3; c.stroke();
    c.fillStyle = cssVar('--ink2'); labels.forEach(([txt, x, y, al]) => { c.textAlign = al || 'center'; c.fillText(txt, x, y); });
  }
  function plots(r) {
    const { g, nAz, nEl, best } = r.pat, ib = Math.round(best.az/360*nAz)%nAz, ib2 = (ib + nAz/2)%nAz, el = [];
    for (let j = 0; j <= nEl; j++) el.push([Math.max(.5, 90*j/nEl)*Math.PI/180, g[j][ib] - best.G]);
    for (let j = nEl; j >= 0; j--) el.push([Math.PI - Math.max(.5, 90*j/nEl)*Math.PI/180, g[j][ib2] - best.G]);
    const cv = $('hfEl'); polar(cv, el, true, [[bearingTxt(best.az), cv.width - 4, cv.height - 4, 'right'], [bearingTxt(best.az + 180), 4, cv.height - 4, 'left'], ['up', cv.width/2, 22]]);
    $('hfElCap').textContent = `Side view of the beam, ${bearingTxt(best.az)} to ${bearingTxt(best.az + 180)}. Rings every 10 dB.`;
    const jb = Math.round(best.el/90*nEl), az = [];
    for (let i = 0; i <= nAz; i++) az.push([Math.PI/2 - i/nAz*2*Math.PI, g[jb][i] - best.G]);   // bow up, starboard right
    const ca = $('hfAz'); polar(ca, az, false, [['bow', ca.width/2, 18], ['stern', ca.width/2, ca.height - 4], ['stbd', ca.width - 4, ca.height/2 + 6, 'right'], ['port', 4, ca.height/2 + 6, 'left']]);
    $('hfAzCap').textContent = `From above at ${f0n(best.el)}° elevation, bow up.`;
  }
  function sweep() {
    const cv = $('hfSweep'), c = cv.getContext('2d'), Wd = cv.width, H = cv.height, l = 52, rgt = 10, t = 12, bt = 30, m = HF.matches[st.match[st.layout]];
    const fx = f => l + (Wd - l - rgt)*Math.log(f/1.75)/Math.log(30.5/1.75), sy = s => t + (H - t - bt)*(1 - Math.log(Math.min(s, 100))/Math.log(100));
    c.clearRect(0, 0, Wd, H); c.font = '21px system-ui,sans-serif'; c.lineWidth = 1;
    HF.bands.forEach(b => { c.fillStyle = b.id === st.band ? 'rgba(20,39,95,.22)' : 'rgba(20,39,95,.09)'; const x0 = fx(b.lo), x1 = Math.max(fx(b.hi), x0 + 3); c.fillRect(x0, t, x1 - x0, H - t - bt); c.fillStyle = cssVar('--ink2'); c.textAlign = 'center'; c.fillText(b.id, (x0 + x1)/2, H - 6); });
    [1, 2, 3, 5, 10, 30, 100].forEach(s => { c.strokeStyle = s === HF.radioTuner ? 'rgba(164,51,31,.55)' : 'rgba(20,39,95,.14)'; c.beginPath(); c.moveTo(l, sy(s)); c.lineTo(Wd - rgt, sy(s)); c.stroke(); c.fillStyle = cssVar('--ink2'); c.textAlign = 'right'; c.fillText(s, l - 6, sy(s) + 6); });
    const pts = (res.sweep || []).slice().sort((a, b) => a.f - b.f);
    if (pts.length > 1) { c.beginPath(); pts.forEach((p, i) => { const x = fx(p.f), y = sy(swr(p.Z, m.ratio)); if (i) c.lineTo(x, y); else c.moveTo(x, y); }); c.strokeStyle = cssVar('--ink'); c.lineWidth = 3; c.stroke(); }
    $('hfSweepTitle').textContent = m.tuner ? 'SWR into 50 Ω at the feed, before the tuner' : `SWR after the ${m.name}`;
    $('hfSweepCap').textContent = m.tuner ? 'Frequency from 1.8 to 30 MHz across, amateur bands shaded and named in metres. An autotuner hides this from the radio; high SWR here means more loss in the tuner. Red line: 3:1.' : `Frequency from 1.8 to 30 MHz across, amateur bands shaded and named in metres. Red line: 3:1, what most radios' own tuners can take. Dips are where the wire resonates.`;
  }
  function bandTable() {
    const m = HF.matches[st.match[st.layout]], rows = HF.bands.map(b => {
      const r = res.bands[b.id]; if (!r) return `<tr><td>${b.name}</td><td colspan="5">…</td></tr>`;
      const j = judge(r), g = r.pat.best, cls = me => b.id === st.band ? ' class="me"' : '';
      const fit = m.tuner || m.cabinTuner ? `<td class="${j.ok ? 'good' : 'bad'}">${j.ok ? 'matches' : 'no match'}</td>` : `<td class="${j.swrRadio <= 2 ? 'good' : j.swrRadio > HF.radioTuner ? 'bad' : ''}">${swrTxt(j.swrRadio)}</td>`;
      return `<tr${cls()}><td>${b.name}</td><td>${zTxt(r.Z)}</td>${fit}<td class="${j.eff < .5 || !j.ok ? 'bad' : ''}">${j.ok || !(m.tuner || m.cabinTuner) ? `${f0n(100*j.eff)} %` : '–'}</td><td>${f1(g.G - j.feedDb)} dBi</td><td>${f0n(g.el)}°</td></tr>`;
    }).join('');
    $('hfBands').innerHTML = `<h2>Every band with this wire</h2><table class="hf-table"><thead><tr><th>Band</th><th>Impedance</th><th>${m.tuner || m.cabinTuner ? 'Tuner' : 'SWR at radio'}</th><th>Radiated</th><th>Best gain</th><th>Angle</th></tr></thead><tbody>${rows}</tbody></table>
      <p class="fine">Radiated: the share of the radio's power that leaves the wire, after the wire, rig, earth, transformer, coax and tuner losses. Best gain after the same losses, and the elevation where it points. Low angles reach far; high angles cover the nearest few hundred miles.</p>`;
    const V = RG.vhf, h = RG.mastTop + .05 + V.armThick + V.base + V.length/2 - ws, rng = t => 2.23*(Math.sqrt(h) + Math.sqrt(t));
    $('hfVhf').innerHTML = `<h2>VHF whip at the masthead, ${f1(h)} m above the water</h2><dl>${HF.vhfTargets.map(([k, t]) => row(k, `${f0n(rng(t))} nm`)).join('')}</dl>`;
  }

  /* ---------- On and off ---------- */
  window.hfAntennaLayer = v => {
    A = window.alizee;
    if (v === on) return; on = v; panel.hidden = !on;
    if (on) { group = new T.Group(); group.name = 'hfAntenna'; boat.add(group); lastKey = ''; refresh(); }
    else {
      run++; busy = false; if (worker) { worker.terminate(); worker = null; }
      if (group) { boat.remove(group); disposeTree(group); group = null; } res = {}; segs = null; cfg = null;   // nothing of it stays in memory
      A.renderer.shadowMap.needsUpdate = true; A.wake();
    }
  };
  document.addEventListener('alizee:mode', () => { if (on) window.alizee.setLayer('hf', false); });
  window.hfAntenna = { state: st, layout: () => layout(), swr, tunerLoss, chain };   // for scripted checks
})();
