/* The genoa tacking past the mast and radome: the cloth simulation of js/44-tack-engine.js, run in a worker while the page draws it.
   The sail always starts to starboard in the engine; a tack the other way is mirrored on the way in (tackInputs) and on the way out (draw). */
G.tackSail = new T.Group(); G.tackSail.visible = false; G.rig.add(G.tackSail);

/* What stands near the radome: the nearest wire, the sheeted genoa on each side, and how far the mainsail can be let out on the radome's side
   before it lies against it (90 or more: it never does). Distances in metres from the radome's skin; 0 = they touch. */
function radarClearance(c) {
  const R = SPEC.rig.radar, r = R.diameter/2, off = p => Math.hypot(Math.max(0, Math.hypot(p[0] - c.x, p[2] - c.z) - r), Math.max(0, c.plate - p[1], p[1] - c.plate - R.height));
  let wire = { d: Infinity };
  RIG_WIRES.forEach(w => { const n = Math.ceil(Math.hypot(...w.a.map((v, i) => v - w.b[i]))/.01); for (let i = 0; i <= n; i++) { const d = Math.max(0, off(w.a.map((v, j) => lerp(v, w.b[j], i/n))) - w.r); if (d < wire.d) wire = { d, name: w.name }; } });
  const genoa = [1, -1].map(s => { let d = Infinity; for (let j = 0; j <= 240; j++) { const v = j/240; if (Math.abs(GENOA.pt(.5, v)[1] - c.y) > 2.5) continue; for (let i = 0; i <= 120; i++) { const p = GENOA.pt(i/120, v); d = Math.min(d, off([p[0], p[1], s*p[2]])); } } return d; });
  const dx = c.x - (RG.mastX - RG.mastSize[0]/2), D = Math.hypot(dx, c.z), main = (Math.acos(-dx/D) - Math.asin(Math.min(1, r/D)))*180/Math.PI;
  return { wire, genoa: { stbd: genoa[0], port: genoa[1] }, main };
}

/* What the precomputed tacks (js/47-tack-results.js) say about one radar position, tacking both ways. 'none' is the bare rig. */
function tackSummary(pos, az, cutter = false) {
  const rows = TACK_RESULTS.filter(r => r.pos === pos && r.cutter === cutter && !r.muRig && !r.fine && (pos === 'none' || r.az === az || r.az === -az)), med = k => { const v = rows.map(r => r[k]).sort((a, b) => a - b), n = v.length; return n ? (v[(n - 1) >> 1] + v[n >> 1])/2 : 0; };
  const hung = r => r.over < .98;
  return { n: rows.length, hung: rows.filter(hung).length, time: med('time'), peak: med('peak'), peakMax: Math.max(0, ...rows.map(r => r.peak)), work: med('work'), wear: med('wear'), leech: rows.filter(r => r.leech > .1).length, touches: rows.some(r => r.time > .05) };
}

/* ---------- Running and drawing a tack ---------- */
const tackAnim = (() => {
  const FPS = 30, UP = 3, { nu, nv, ropeN } = TK, W = nu + 1, N = W*(nv + 1), stride = N*3 + 6*ropeN + N;             // a frame: sail points, two sheets, and how much each point has been rubbed
  let worker = null, frames = [], info = [], ended = false, result = null, t = 0, playing = false, on = false, mesh = null, ropes = [], opt = null, note = () => {}, speed = 1, clear = false;
  const workerFn = function (engine) {
    onmessage = e => { const E = engine(e.data.I), fps = e.data.fps, N = E.N, M = 2*E.M; let next = E.settle - .3;
      while (E.t < E.end) { E.step(); if (E.t < next) continue; next += 1/fps; const f = new Float32Array(N*4 + M*3); for (let k = 0; k < (N + M)*3; k++) f[k] = E.p[k]; for (let k = 0; k < N; k++) f[(N + M)*3 + k] = E.wear[k];
        postMessage({ f, time: E.time, awa: E.awa(), pull: E.pull, radar: E.time > 0 ? E.soft[0] : 0, cutter: E.soft[1] }, [f.buffer]); }
      postMessage({ result: E.result() }); };
  };
  const NU = nu*UP, NV = nv*UP;
  const look = () => { if (!mesh) return; const m = mesh.material; m.transparent = clear; m.opacity = clear ? .45 : 1; m.depthWrite = !clear; m.needsUpdate = true; };
  function make() {                                      // a finer sheet drawn smoothly through the simulated points
    const geo = new T.BufferGeometry(), n = (NU + 1)*(NV + 1), idx = [], uv = new Float32Array(n*2);
    for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) { const k = j*(NU + 1) + i; uv[k*2] = i/NU; uv[k*2 + 1] = j/NV; if (i < NU && j < NV) idx.push(k, k + NU + 1, k + 1, k + NU + 1, k + NU + 2, k + 1); }
    geo.setAttribute('position', new T.BufferAttribute(new Float32Array(n*3), 3)); geo.setAttribute('color', new T.BufferAttribute(new Float32Array(n*3).fill(1), 3)); geo.setAttribute('uv', new T.BufferAttribute(uv, 2)); geo.setIndex(idx);
    const cloth = G.genoa.children.find(m => m.isMesh && m.material.map).material;
    mesh = new T.Mesh(geo, new T.MeshStandardMaterial({ map: cloth.map, roughness: .8, envMapIntensity: .55, side: T.DoubleSide, vertexColors: true })); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; G.tackSail.add(mesh); look();
    ropes = [0, 1].map(() => { const g = new T.BufferGeometry(), r = new T.Mesh(g, new T.MeshStandardMaterial({ color: C('#f2f2ee'), roughness: .7 })); r.frustumCulled = false; G.tackSail.add(r); return r; });
  }
  const cr = f => { const f2 = f*f, f3 = f2*f; return [(-f3 + 2*f2 - f)/2, (3*f3 - 5*f2 + 2)/2, (-3*f3 + 4*f2 + f)/2, (f3 - f2)/2]; }, CR = Array.from({ length: UP }, (_, i) => cr(i/UP));
  function draw(at) {
    const F = frames[at]; if (!F) return; const pos = mesh.geometry.attributes.position.array, col = mesh.geometry.attributes.color.array, s = opt.from, wearAt = (N + 2*ropeN)*3;
    // first along each row, then up the columns; ends are mirrored outwards so the edges keep their slope
    const tmp = draw.tmp || (draw.tmp = new Float32Array((nv + 1)*(NU + 1)*4)), val = (j, i, c) => { const q = m => c < 3 ? F[(j*W + m)*3 + c] : F[wearAt + j*W + m]; return i < 0 ? 2*q(0) - q(1) : i > nu ? 2*q(nu) - q(nu - 1) : q(i); };
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= NU; i++) { const b = Math.min(nu - 1, Math.floor(i/UP)), w = i === NU ? null : CR[i - b*UP]; for (let c = 0; c < 4; c++) tmp[(j*(NU + 1) + i)*4 + c] = w ? w[0]*val(j, b - 1, c) + w[1]*val(j, b, c) + w[2]*val(j, b + 1, c) + w[3]*val(j, b + 2, c) : val(j, nu, c); }
    const up = (j, i, c) => { const q = m => tmp[(m*(NU + 1) + i)*4 + c]; return j < 0 ? 2*q(0) - q(1) : j > nv ? 2*q(nv) - q(nv - 1) : q(j); };
    for (let j = 0; j <= NV; j++) { const b = Math.min(nv - 1, Math.floor(j/UP)), w = j === NV ? null : CR[j - b*UP]; for (let i = 0; i <= NU; i++) { const k = (j*(NU + 1) + i)*3, v = c => w ? w[0]*up(b - 1, i, c) + w[1]*up(b, i, c) + w[2]*up(b + 1, i, c) + w[3]*up(b + 2, i, c) : up(nv, i, c);
      pos[k] = v(0); pos[k + 1] = v(1); pos[k + 2] = s*v(2); const r = clamp(v(3)/TK.wearShown, 0, 1); col[k] = 1; col[k + 1] = 1 - .8*r; col[k + 2] = 1 - .88*r; } }
    mesh.geometry.attributes.position.needsUpdate = mesh.geometry.attributes.color.needsUpdate = true; mesh.geometry.computeVertexNormals();
    const pt = k => new V3(F[k*3], F[k*3 + 1], s*F[k*3 + 2]), clew = pt(nu);
    ropes.forEach((r, i) => { r.geometry.dispose(); r.geometry = new T.TubeGeometry(new T.CatmullRomCurve3([clew, ...Array.from({ length: ropeN }, (_, k) => pt(N + i*ropeN + k))], false, 'centripetal'), 90, .009, 6); });
  }
  const report = () => note({ frames: frames.length, at: Math.min(frames.length - 1, Math.floor(t*FPS)), now: info[Math.min(info.length - 1, Math.floor(t*FPS))], info, total: Math.round((TK.set.turn + TK.set.after + .3)*FPS), ended, result, playing, opt });
  function stop() {
    if (worker) { worker.terminate(); worker = null; } if (!on) return; on = playing = false; frames = []; info = []; result = null; draw.tmp = null;
    G.tackSail.visible = false; if (mesh) { mesh.material.map = null; disposeTree(G.tackSail); G.tackSail.clear(); mesh = null; ropes = []; }
    const shown = document.querySelector('[data-layer="genoa"]').getAttribute('aria-pressed') === 'true'; G.genoa.visible = shown; G.furledGenoa.visible = !shown; G.cutter.visible = true; report();
  }
  return {
    start(o, onNote) {
      stop(); note = onNote; opt = o; frames = []; info = []; ended = false; result = null; t = 0; on = playing = true; make(); mesh.visible = false; G.tackSail.visible = true; G.genoa.visible = false; G.furledGenoa.visible = false; G.cutter.visible = o.cutter;
      const url = URL.createObjectURL(new Blob([`(${workerFn.toString()})(${tackEngine.toString()});`], { type: 'text/javascript' })); worker = new Worker(url); URL.revokeObjectURL(url);
      worker.onmessage = e => { const d = e.data; if (d.f) { frames.push(d.f); info.push({ time: d.time, awa: d.awa, pull: d.pull, radar: d.radar, cutter: d.cutter }); if (frames.length === 1) { mesh.visible = true; draw(0); } } else { result = d.result; ended = true; worker.terminate(); worker = null; } report(); };
      worker.onerror = () => { ended = true; report(); };
      worker.postMessage({ I: tackInputs(o), fps: FPS }); report();
    },
    stop,
    seek(f) { t = f/FPS; playing = false; draw(clamp(Math.floor(t*FPS), 0, frames.length - 1)); report(); },
    toggle() { if (!playing && ended && Math.floor(t*FPS) >= frames.length - 1) t = 0; playing = !playing; report(); },
    set speed(v) { speed = v; }, set clear(v) { clear = v; look(); },
    tick(dt) { if (!on || !playing || !frames.length) return false; const was = Math.floor(t*FPS), end = (frames.length - 1)/FPS; t = Math.min(end, t + dt*speed); if (t >= end && ended) playing = false; const f = Math.floor(t*FPS); if (f !== was || !playing) { draw(f); report(); } return true; },
    get on() { return on; }, get playing() { return playing; },
  };
})();
