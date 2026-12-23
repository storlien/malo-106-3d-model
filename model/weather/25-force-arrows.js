/* ===== Force arrows =====
   Colour shows stress, and a pipe takes far more push or pull along its length than bending across it: a brace can carry half the load and stay
   pale. Arrows show the force itself. Every pipe between two fittings gets, at each end, the force the fitting puts on it (pull, push or
   sideways), and a bend arrow on the side stretched most. Read from the same frame solution as the stresses. */
const ArchForces = (() => {
  const COL = { push: '#1f5fd0', pull: '#e07b00', side: '#7a3fb0', bend: '#d01f2e', load: '#101a38' };
  const R = { shaft: .0085, head: .024, headLen: .05 }, dot = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2], sub = (a, b) => a.map((v, i) => v - b[i]), len = a => Math.hypot(...a);

  /* The pipes between fittings: runs of elements up to the next joint, support or size change. k: the element end's place in the list of section forces. */
  function segments(f) {
    const par = f.nodes.map((_, i) => i), root = i => { while (par[i] !== i) i = par[i]; return i; };
    f.sockets.forEach(q => { if (q.link) par[root(q.link.b)] = root(q.link.a); });
    const steel = f.els.map((e, ei) => ({ e, ei })).filter(q => q.e.steel), at = new Map();
    steel.forEach((q, s) => [q.e.i, q.e.j].forEach((n, o) => { const r = root(n); (at.get(r) || at.set(r, []).get(r)).push({ s, o }); }));
    const stop = new Set([...[...f.fixed].map(root), ...f.sockets.map(q => root(q.nd))]);
    f.els.forEach(e => { if (!e.steel) { stop.add(root(e.i)); stop.add(root(e.j)); } });
    const next = (s, o) => {                             // the element carrying straight on past end o of element s
      const r = root(o ? steel[s].e.j : steel[s].e.i), l = at.get(r); if (stop.has(r) || l.length !== 2) return null;
      const q = l.find(v => v.s !== s); return q && Math.abs(dot(steel[s].e.R[0], steel[q.s].e.R[0])) > .999 && Math.abs(steel[s].e.D - steel[q.s].e.D) < 1e-6 ? q : null;
    };
    const seen = new Set(), out = [];
    steel.forEach((_, s0) => {
      if (seen.has(s0)) return;
      let a = { s: s0, o: 0 }, q; const guard = new Set([s0]);
      while ((q = next(a.s, a.o)) && !guard.has(q.s)) { guard.add(q.s); a = { s: q.s, o: 1 - q.o }; }
      const run = []; let c = { s: a.s, o: 1 - a.o };    // walk back from that far end
      for (;;) { run.push({ s: c.s, first: (c.s*2) + (1 - c.o), last: c.s*2 + c.o }); seen.add(c.s); q = next(c.s, c.o); if (!q || seen.has(q.s)) break; c = { s: q.s, o: 1 - q.o }; }
      const P = k => f.nodes[k%2 ? steel[k >> 1].e.j : steel[k >> 1].e.i], p = P(run[0].first), z = P(run[run.length - 1].last), d = sub(z, p), Lg = len(d), t = d.map(v => v/Lg);
      out.push({ run, L: Lg, D: steel[a.s].e.D, ends: [{ k: run[0].first, p, t }, { k: run[run.length - 1].last, p: z, t: t.map(v => -v) }], inner: run.slice(0, -1).map(r => ({ k: r.last, p: P(r.last) })) });
    });
    return { steel: steel.map(q => q.e), segs: out };
  }

  /* Section forces [N, My, Mz, T] at both ends of every steel element, for one displacement of the frame (as the weather engine keeps them). */
  function sections(f, u) {
    const s = []; f.els.forEach(e => { if (!e.steel) return; const v = ArchWeather.force(e, u); [0, 6].forEach(o => { const g = o ? 1 : -1; s.push(v[o]*g, v[o + 4]*g, v[o + 5]*g, v[o + 3]*g); }); });
    return s;
  }

  /* What acts on the pipe at one element end: force in the boat's axes (N), and the bend: share of the allowed stress and the side stretched most. */
  function atEnd(G, S, k) {
    const e = G.steel[k >> 1], i = (k >> 1)*8, o = k%2, s = o ? 1 : -1, N = S[k*4]*s;
    const Vy = -s*(S[i + 6] - S[i + 2])/e.L, Vz = s*(S[i + 5] - S[i + 1])/e.L;   // sideways force from the change of moment along the element
    const My = S[k*4 + 1], Mz = S[k*4 + 2], M = Math.hypot(My, Mz), F = [0, 1, 2].map(c => e.R[0][c]*N + e.R[1][c]*Vy + e.R[2][c]*Vz);
    return { F, N: S[k*4], V: Math.hypot(Vy, Vz), M, bend: M/e.W, axial: Math.abs(N)/e.A, dir: M ? [0, 1, 2].map(c => (-Mz*e.R[1][c] + My*e.R[2][c])/M) : [0, 1, 0] };
  }

  /* A set of arrows drawn over the pipes: one pair of instanced meshes (shafts, heads) for each kind. */
  function arrows(parent, max) {
    const g = new T.Group(), up = new V3(0, 1, 0), M = new T.Matrix4(), Q = new T.Quaternion(), pos = new V3(), sc = new V3(), sets = {}; parent.add(g);
    Object.entries(COL).forEach(([k, c]) => {
      const m = new T.MeshBasicMaterial({ color: C(c), depthTest: false, transparent: true, fog: false, toneMapped: false });
      const q = sets[k] = { n: 0, parts: [new T.CylinderGeometry(1, 1, 1, 10), new T.ConeGeometry(1, 1, 14)].map(geo => new T.InstancedMesh(geo, m, max)) };
      q.parts.forEach(o => { o.renderOrder = k === 'bend' ? 61 : 60; o.frustumCulled = false; o.count = 0; g.add(o); });
    });
    return { g, clear() { Object.values(sets).forEach(q => { q.n = 0; }); }, add(from, v, kind, fat = 1) {
      const l = len(v), q = sets[kind]; if (q.n >= max || l < 1e-6) return; const d = new V3(v[0]/l, v[1]/l, v[2]/l), hl = Math.min(R.headLen*fat, l*.6), sl = l - hl, w = Math.min(R.head*fat, hl*.6); Q.setFromUnitVectors(up, d);
      M.compose(pos.set(...from).addScaledVector(d, sl/2), Q, sc.set(R.shaft*fat, Math.max(sl, 1e-4), R.shaft*fat)); q.parts[0].setMatrixAt(q.n, M);
      M.compose(pos.set(...from).addScaledVector(d, sl + hl/2), Q, sc.set(w, hl, w)); q.parts[1].setMatrixAt(q.n++, M);
    }, done() { Object.values(sets).forEach(q => q.parts.forEach(o => { o.count = q.n; o.visible = q.n > 0; o.instanceMatrix.needsUpdate = true; })); }, count: () => Object.fromEntries(Object.entries(sets).map(([k, q]) => [k, q.n])) };
  }

  /* All the arrows for one state of the frame. unit: metres of arrow per newton. */
  const SHORT = .1, BEND = .22;                           // pipes shorter than this (the bodies of the jaw slides) get none; arrow length for bending at the full allowed stress
  function draw(A, G, S, unit, allow, floor, least = .1) {
    G.segs.forEach(sg => {
      if (sg.L < SHORT) return;
      const E = sg.ends.map(q => Object.assign(atEnd(G, S, q.k), q)), room = sg.L*.46, in_ = Math.min(.045, sg.L*.12);
      E.forEach(q => {
        const f = len(q.F), a = dot(q.F, q.t); if (f < floor) return;
        const kind = Math.abs(a) < .7*f ? 'side' : a > 0 ? 'push' : 'pull', full = f*unit, l = Math.min(full, room), fat = Math.min(2.2, Math.sqrt(full/l)), v = q.F.map(c => c/f*l), base = q.p.map((c, i) => c + q.t[i]*in_);
        A.add(kind === 'pull' ? base.map((c, i) => c - v[i]) : base, v, kind, fat);
      });
      const mid = sg.inner.map(q => Object.assign(atEnd(G, S, q.k), q)).sort((x, y) => y.bend - x.bend)[0], ends = Math.max(E[0].bend, E[1].bend);
      (mid && mid.bend > ends*1.15 ? [...E, mid] : E).forEach(q => {   // the bend is largest between the fittings only where something hangs or pushes there
        const u = q.bend/allow; if (u < least) return; const b = q.t ? q.p.map((c, i) => c + q.t[i]*in_*.5) : q.p;
        A.add(b.map((c, i) => c + q.dir[i]*sg.D/2), q.dir.map(c => c*Math.min(u, 1.5)*BEND), 'bend');
      });
    });
  }
  const biggest = (G, S) => Math.max(1, ...G.segs.filter(s => s.L >= SHORT).flatMap(s => s.ends.map(q => len(atEnd(G, S, q.k).F))));
  const swatch = (k, t) => `<span><i style="background:${COL[k]}"></i>${t}</span>`;
  const legend = own => `<div class="fx-key">${swatch('push', 'Squeezed: the joint pushes into the pipe')}${swatch('pull', 'Stretched: the joint pulls it outwards')}${swatch('side', 'Pushed sideways')}${swatch('bend', 'Bent: points to the side stretched most')}${own ? swatch('load', 'The load itself') : ''}</div>`;
  return { segments, sections, atEnd, arrows, draw, biggest, legend, COL, SHORT };
})();

/* The Solar arch panel: one load at a time, so the forces shown belong together. */
(function forceView() {
  const A = window.alizee; if (!A) return;
  const X = ArchForces, $ = id => document.getElementById(id), host = document.createElement('fieldset'); host.className = 'seg'; host.id = 'fxWrap';
  host.innerHTML = '<legend>Forces in every pipe, one load at a time</legend><div class="chips" id="fxPick"></div><div id="fxOut" aria-live="polite"></div>'; $('archStressWrap').after(host);
  const css = document.createElement('style'); css.textContent = `.seg>#fxOut{display:block;background:none;padding:0 2px;font-size:12.5px;line-height:1.45;color:var(--ink2)}#fxOut p{margin:6px 0}
  .fx-key{display:grid;gap:3px;margin:8px 0;font-size:12.5px;color:var(--ink2)}.fx-key span{display:flex;gap:7px;align-items:center}.fx-key i{width:18px;height:6px;border-radius:3px;flex:none}
  .fx-live{display:flex;gap:8px;align-items:center;margin:8px 2px;font-size:13px;color:var(--ink2);cursor:pointer}.fx-live[hidden]{display:none}
  #fxTip{position:fixed;z-index:30;max-width:250px;padding:9px 12px;border-radius:10px;background:rgba(255,255,255,.96);color:var(--ink);font-size:13px;line-height:1.45;box-shadow:0 4px 18px rgba(20,39,95,.22);pointer-events:none}#fxTip b{display:block}#fxTip[hidden]{display:none}`; document.head.append(css);
  const tip = document.createElement('div'); tip.id = 'fxTip'; tip.hidden = true; document.body.append(tip);
  const names = [['off', 'Off'], ['knock', 'Knockdown'], ['slam', 'Slamming'], ['pitch', 'Pitching'], ['wind', 'Gale'], ['push', 'Person thrown'], ['hang', 'Person hanging']];
  let load = 'off', view = null;
  names.forEach(([v, t]) => { const l = document.createElement('label'), i = document.createElement('input'); i.type = 'radio'; i.name = 'fxLoad'; i.value = v; i.checked = v === load; i.addEventListener('change', () => { load = v; if (v !== 'off' && A.view.r > 11) look(); setArch(lastArch, { stress: 'off' }); }); l.append(i, document.createTextNode(t)); $('fxPick').append(l); });
  $('archStressPick').addEventListener('change', () => { if (archState.stress !== 'off') { load = 'off'; mark(); show(currentBuilt); } });
  function look() {                                      // close by, from the quarter and a little from below the panels, clear of this list
    const p = currentBuilt.group.localToWorld(new V3(-.3, 1.9, 0)), th = -2.15, s = innerWidth > 800 ? .62 : 0; Object.assign(A.view, { th, ph: 1.5, r: innerWidth > 800 ? 6.8 : 9, tx: p.x + Math.cos(th)*s, ty: p.y, tz: p.z - Math.sin(th)*s, ortho: false });
  }
  const mark = () => document.querySelectorAll('input[name="fxLoad"]').forEach(i => { i.checked = i.value === load; });
  const solved = b => b && b.fitView && b.fitView.visible ? b.fitStrength && b.fitStrength.built : b && b.strength;
  function hide() { tip.hidden = true; if (view) { view.g.parent.remove(view.g); view.g.traverse(m => { if (m.isInstancedMesh) m.dispose(); }); disposeTree(view.g); view = null; } }
  function show(b) {
    hide(); const s = solved(b), c = s && s.cases && s.cases.find(q => q.id === load); host.hidden = !(s && s.cases); $('fxOut').innerHTML = ''; if (!c || archState.stress !== 'off') return;
    const f = s.solved, G = X.segments(f), S = X.sections(f, c.u), allow = ST.yield/ST.gamma, g = new T.Group(), full = Math.max(.1, c.util), pick = [];
    G.steel.forEach((e, k) => { const u = Math.max(...[0, 1].map(o => { const q = X.atEnd(G, S, k*2 + o), t = S[(k*2 + o)*4 + 3]/(2*e.W); return Math.hypot(q.axial + q.bend, Math.sqrt(3)*t); }))/allow, r = rod(g, f.nodes[e.i], f.nodes[e.j], e.D/2 + .0015, stressColour(u/full), 12); r.userData.u = u; pick.push(r); });
    G.segs.forEach((sg, i) => sg.run.forEach(q => { pick[q.s].userData.seg = i; }));
    if (b.fitView && b.fitView.visible) b.fitView.children.forEach(o => { if (o.userData.tube) o.visible = false; }); else b.frame.traverse(m => { if (m.isMesh && m.material === mat.steel) m.visible = false; });
    const top = X.biggest(G, S), unit = .3/top, ar = X.arrows(g, G.segs.length*5 + 60); X.draw(ar, G, S, unit, allow, top*.05, Math.max(.05, c.util*.12));
    // the load itself where it is large: at the panels' corners and where a person is, ending at the pipe
    const at = new Map(); f.nodes.forEach((p, i) => { const v = [c.F[i*6], c.F[i*6 + 1], c.F[i*6 + 2]], l = Math.hypot(...v); if (l > 60) at.set(i, { p, v, l }); });
    at.forEach(({ p, v, l }) => { const n = Math.max(.12, Math.min(.42, l*unit)), d = v.map(q => q/l*n), out = d[1] > 0 || load === 'hang' && l > 900 ? 1 : 0; ar.add(p.map((q, i) => out ? q + d[i]*.12 : q - d[i]*1.12), d, 'load', 1.35); });
    ar.done(); b.group.add(g); view = { g, G, S, pick, b, allow, arrows: ar.count() };
    const sum = [0, 1, 2].map(k => { let v = 0; for (let i = 0; i < f.nodes.length; i++) v += c.F[i*6 + k]; return v; });
    // what the supports give back, added up from the pipe ends standing on them, to set beside the load
    const held = [0, 0, 0]; f.els.forEach((e, ei) => { if (!e.steel) return; const k = G.steel.indexOf(e); [e.i, e.j].forEach((n, o) => { if (f.footOf.has(n)) X.atEnd(G, S, k*2 + o).F.forEach((v, i) => { held[i] += v; }); }); });
    f.footOf.forEach((_, n) => held.forEach((_, i) => { held[i] -= c.F[n*6 + i]; }));
    view.sum = sum; view.held = held;
    $('fxOut').innerHTML = `<p><strong>${c.name}</strong>${load === 'hang' ? ', shown at the worst place' : ''}. Hardest-worked spot: ${num(c.util*100, 0)} % of what the pipe may carry; that is the deepest red. The longest arrow is ${num(top, 0)} N (about ${num(top/9.81, 0)} kg).</p>${X.legend(true)}<p>Tap a pipe for its numbers. The whole load, with the weight of the arch, is ${num(Math.hypot(...sum), 0)} N; the feet and the pushpit together hold ${num(Math.hypot(...held), 0)} N.</p><p>A pipe is much stronger along its length than across it, so a brace can carry a lot of force and stay pale while a pipe that is bent turns red.</p>`;
  }
  // tap a pipe: what each end of it carries
  const kg = v => `${num(v, 0)} N (${num(v/9.81, 0)} kg)`; let down = null;
  A.renderer.domElement.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; tip.hidden = true; });
  A.renderer.domElement.addEventListener('pointerup', e => {
    if (!view || !down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return;
    const r = e.target.getBoundingClientRect(), ray = new T.Raycaster(); let hit = null;
    for (const [dx, dy] of [[0, 0], [5, 0], [-5, 0], [0, 5], [0, -5], [9, 9], [-9, -9], [9, -9], [-9, 9]]) { ray.setFromCamera({ x: (e.clientX + dx - r.left)/r.width*2 - 1, y: 1 - (e.clientY + dy - r.top)/r.height*2 }, A.camera); hit = ray.intersectObjects(view.pick)[0]; if (hit) break; }
    if (!hit) return; const { G, S, b, allow } = view, sg = G.segs[hit.object.userData.seg], E = sg.ends.map(q => X.atEnd(G, S, q.k)), all = [...E, ...sg.inner.map(q => X.atEnd(G, S, q.k))], u = Math.max(...sg.run.map(q => view.pick[q.s].userData.u));
    const N = E.reduce((a, q) => Math.abs(q.N) > Math.abs(a) ? q.N : a, 0), V = Math.max(...E.map(q => q.V)), ax = Math.max(...all.map(q => q.axial))/allow, be = Math.max(...all.map(q => q.bend))/allow;
    tip.innerHTML = `<b>${X.nameOf ? X.nameOf(b, hit.point && b.group.worldToLocal(hit.point.clone()), sg) : 'Pipe'}</b>${num(sg.L*100, 0)} cm between joints<br>${N > 0 ? 'Stretched' : 'Squeezed'} with ${kg(Math.abs(N))}<br>Pushed sideways with ${kg(V)}<br>Works at ${num(u*100, 0)} % of what it may carry: ${num(ax*100, 0)} % from push or pull, ${num(be*100, 0)} % from bending`;
    tip.hidden = false; tip.style.left = `${Math.max(8, Math.min(innerWidth - 262, e.clientX + 14))}px`; tip.style.top = `${Math.max(8, Math.min(innerHeight - 140, e.clientY + 14))}px`;
  });
  archHooks.push(show); show(currentBuilt);
  X.hide = hide; X.show = v => { load = v; mark(); setArch(lastArch, { stress: 'off' }); }; Object.defineProperty(X, 'view', { get: () => view });
})();
