/* ===== Fittings, part 3: the library viewer =====
   A "Fittings" button in the view bar hides the boat and shows one fitting at a time, life size, with its ports,
   the seller's drawn numbers and where they came from. "Side by side" lines up every seller's version of the
   same part in the chosen size, because their drawings differ by several millimetres. A link such as
   #fit=tee90-32-luban opens one fitting. Nothing here is built until the button is pressed. */
(function fittingsViewer() {
  const A = window.alizee, HOME = [0, 1.2, 0];
  const GROUPS = [
    ['elbow', 'Elbows'], ['tee', 'Tees'], ['tee60', '60° tees and Y'], ['corner', 'Corners'], ['cross', 'Crosses'],
    ['fourway3d', '3D 4-ways'], ['coupler', 'Couplers'], ['base', 'Bases'], ['saddle', 'Saddles'], ['bracket', 'Brackets'],
    ['jaw', 'Jaw slides'], ['eyeEnd', 'Eye ends'], ['swivel', 'Swivels'],
  ];
  const groupOf = f => f.type === 'swivelSide' ? 'swivel' : f.type;
  const state = { size: 25, group: 'elbow', id: null, ports: true, tubes: false, side: false };
  let on = false, saved = null, lib = null, extra = [];   // extra: materials made here, freed on leaving (the fitting materials are shared)

  /* ---------- Panel ---------- */
  const panel = document.createElement('details'); panel.className = 'arch'; panel.id = 'fitPanel'; panel.open = true; panel.hidden = true;
  panel.innerHTML = `<summary>Fittings <span id="fitCurrent"></span></summary><div class="arch-body">
    <fieldset class="seg"><legend>Tube</legend><div id="fitSizePick"></div></fieldset>
    <label class="fit-type">Kind of fitting <select id="fitGroup"></select></label>
    <fieldset class="pick fit-list" id="fitPick"><legend>Fitting</legend></fieldset>
    <fieldset class="seg"><legend>Show</legend><div id="fitShowPick" class="chips"></div></fieldset>
    <div class="stats" id="fitStats" aria-live="polite"></div>
    <p class="fine">Green dot: where the tube enters. Red dot: where its end stops. Blue: a tab for a pin or strap. Numbers are the seller's drawing <b>L</b>, an estimate <b>E</b> or measured on a part in hand <b>M</b>.</p>
</div>`;
  document.body.append(panel);
  const st = document.createElement('style');
  st.textContent = `.fit-type{display:flex;flex-direction:column;gap:4px;margin:10px 2px 0;font-size:12px;font-weight:600;color:var(--ink2)}
.fit-type select{font:500 13.5px inherit;font-family:inherit;padding:7px 8px;border-radius:9px;border:1px solid var(--line);background:#fff;color:var(--ink)}
.fit-list{grid-template-columns:1fr;margin-top:8px}.fit-list label{justify-content:space-between}.fit-list small{font-size:11.5px;opacity:.75;text-align:right}
.fit-tag{display:inline-block;min-width:15px;margin-left:5px;padding:0 3px;border-radius:4px;font-size:10.5px;font-weight:700;text-align:center;background:rgba(20,39,95,.1);color:var(--ink2)}
.fit-tag.E{background:#f6dccb;color:#93400f}.fit-tag.M{background:#cfe9d6;color:#1d6a33}
.stats a{color:var(--focus)}.fit-ports{width:100%;border-collapse:collapse;font-size:12.5px;font-variant-numeric:tabular-nums}
.fit-ports th{text-align:left;font-weight:600;color:var(--ink2);padding:3px 2px}.fit-ports td{padding:3px 2px;border-top:1px solid var(--line)}
.fit-ports td:nth-child(n+2):nth-child(-n+3),.fit-ports th:nth-child(n+2):nth-child(-n+3){text-align:right}`;
  document.head.append(st);

  const seg = (host, name, opts, get, set, type = 'radio') => opts.forEach(([v, label]) => {
    const l = document.createElement('label'), i = document.createElement('input'); i.type = type; i.name = name; i.value = v;
    i.checked = type === 'radio' ? get() === v : !!state[v];
    i.addEventListener('change', () => set(v, i.checked)); l.append(i, document.createTextNode(label)); host.append(l);
  });
  seg(panel.querySelector('#fitSizePick'), 'fitSize', [[25, '25 mm'], [32, '32 mm']], () => state.size, v => { state.size = v; state.id = null; fillList(); show(); });
  seg(panel.querySelector('#fitShowPick'), 'fitShow', [['ports', 'Ports'], ['tubes', 'Tubes in ports'], ['side', 'Side by side']], null,
    (k, c) => { state[k] = c; show(); }, 'checkbox');
  const sel = panel.querySelector('#fitGroup');
  GROUPS.forEach(([g]) => { const o = document.createElement('option'); o.value = g; sel.append(o); });
  const counts = () => GROUPS.forEach(([g, label], i) => { sel.options[i].textContent = `${label} (${FITTINGS.filter(f => groupOf(f) === g && f.size === state.size).length})`; });
  sel.addEventListener('change', () => { state.group = sel.value; state.id = null; fillList(); show(); });

  const listed = () => FITTINGS.filter(f => groupOf(f) === state.group && f.size === state.size);
  function fillList() {
    counts();
    const host = panel.querySelector('#fitPick'); host.querySelectorAll('label, p').forEach(n => n.remove());
    const fs = listed();
    if (!fs.length) { const p = document.createElement('p'); p.className = 'note'; p.textContent = `None found for ${state.size} mm tube.`; host.append(p); return; }
    if (!fs.some(f => f.id === state.id)) state.id = fs[0].id;
    fs.forEach(f => {
      const l = document.createElement('label'), i = document.createElement('input'), s = document.createElement('small');
      i.type = 'radio'; i.name = 'fitId'; i.value = f.id; i.checked = f.id === state.id;
      i.addEventListener('change', () => { state.id = f.id; show(); });
      s.textContent = f.family + (f.estimated.length ? ', est.' : '');
      const span = document.createElement('span'); span.style.cssText = 'display:flex;gap:7px;align-items:center'; span.append(i, document.createTextNode(f.id));
      l.append(span, s); host.append(l);
    });
  }

  /* ---------- 3D ---------- */
  const material = (o) => { const m = new T.MeshBasicMaterial(o); extra.push(m); return m; };
  function marks(f) {
    const g = new T.Group(), ps = fitPortsM(f);
    const green = material({ color: 0x18a050, depthTest: false }), red = material({ color: 0xd03020, depthTest: false }), blue = material({ color: 0x2050d0, depthTest: false });
    const lineG = new T.LineBasicMaterial({ color: 0x18a050, depthTest: false }), lineB = new T.LineBasicMaterial({ color: 0x2050d0, depthTest: false }); extra.push(lineG, lineB);
    const dot = (q, m) => { const s = new T.Mesh(new T.SphereGeometry(.0018, 10, 6), m); s.position.set(...q); s.renderOrder = 9; g.add(s); };
    ps.forEach(p => {
      if (p.kind === 'socket' || p.kind === 'through') { dot(p.mouth, green); dot(p.stop, red); }
      if (p.kind === 'tab') dot(p.mouth, blue);
      const out = p.mouth.map((v, i) => v + p.dir[i]*.014), ln = new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(...p.mouth), new T.Vector3(...out)]), p.kind === 'tab' ? lineB : lineG);
      ln.renderOrder = 9; g.add(ln);
    });
    return g;
  }
  function tubes(f) {   // a short glassy tube stub sitting where a real tube would, so the fit can be judged
    const g = new T.Group(), m = material({ color: 0x8fb4d8, transparent: true, opacity: .32, depthWrite: false }), R = f.size/2*FIT_MM, stub = .05, up = new T.Vector3(0, 1, 0);
    fitPortsM(f).forEach(p => {
      if (p.kind === 'tab') return;
      const d = new T.Vector3(...p.dir), a = p.kind === 'clamp' ? new T.Vector3(...p.at).addScaledVector(d, -p.c2e - stub) : new T.Vector3(...p.stop);
      const b = new T.Vector3(...p.mouth).addScaledVector(d, stub), len = a.distanceTo(b);
      const c = new T.Mesh(new T.CylinderGeometry(R, R, len, 32, 1, true), m);
      c.position.copy(a).add(b).multiplyScalar(.5); c.quaternion.setFromUnitVectors(up, d); g.add(c);
    });
    return g;
  }
  function nameTag(text, bold, width) {   // the id under each part when they stand side by side
    const cv = document.createElement('canvas'), x = cv.getContext('2d'); cv.width = 512; cv.height = 64;
    x.font = `${bold ? 700 : 500} 38px system-ui, sans-serif`; const w = Math.min(500, x.measureText(text).width + 40);
    x.fillStyle = bold ? '#14275f' : 'rgba(247,249,250,.92)'; x.beginPath(); x.roundRect ? x.roundRect(256 - w/2, 4, w, 56, 28) : x.rect(256 - w/2, 4, w, 56); x.fill();
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = bold ? '#fff' : '#14275f'; x.fillText(text, 256, 34);
    const tex = new T.CanvasTexture(cv), m = new T.SpriteMaterial({ map: tex, depthTest: false, transparent: true }); extra.push(m, tex);
    const sp = new T.Sprite(m); sp.scale.set(width, width/8, 1); sp.renderOrder = 10; return sp;
  }
  function piece(f) {
    const g = buildFitting(f); g.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
    if (state.ports) g.add(marks(f)); if (state.tubes) g.add(tubes(f));
    return g;
  }
  function clear() {
    if (!lib) return;
    lib.traverse(o => { if (o.geometry) o.geometry.dispose(); });
    extra.forEach(m => m.dispose()); extra = [];
    A.scene.remove(lib); lib = null;
  }
  function show(keepView) {
    panel.querySelector('#fitCurrent').textContent = state.id || '';
    if (!on) return;
    clear(); fillStats();
    const f = fitById(state.id); if (!f) { A.wake(); return; }
    lib = new T.Group(); lib.position.set(...HOME); A.scene.add(lib);
    const fs = state.side ? listed() : [f], parts = fs.map(piece), boxes = parts.map(p => new T.Box3().setFromObject(p));
    const gap = .03, widths = boxes.map(b => b.max.x - b.min.x), total = widths.reduce((s, w) => s + w, 0) + gap*(fs.length - 1);
    let x = -total/2, focus = null;
    parts.forEach((p, i) => {   // stand each on the same floor, side by side along x, ids underneath
      const b = boxes[i]; p.position.set(x - b.min.x, -b.min.y, -(b.min.z + b.max.z)/2); x += widths[i] + gap;
      lib.add(p); if (fs[i].id === f.id) focus = { p, b };
      if (state.side) { const n = nameTag(fs[i].id, fs[i].id === f.id, Math.max(...widths) + gap); n.position.set(p.position.x + (b.min.x + b.max.x)/2, -(Math.max(...widths) + gap)/12, 0); lib.add(n); }
    });
    const sz = focus.b.getSize(new T.Vector3()), big = Math.max(sz.x, sz.y, sz.z);
    const c = focus.p.position.clone().add(focus.b.getCenter(new T.Vector3())).add(new T.Vector3(...HOME));
    const r = state.side ? Math.max(big*5.5, total*1.6) : big*5.5;
    if (!keepView) Object.assign(A.view, { tx: state.side ? HOME[0] + total*.2 : c.x, ty: c.y, tz: c.z, r, th: state.side ? .22 : .7, ph: state.side ? 1.25 : 1.12 });
    Object.assign(A.view, { ortho: false, fov: 30, near: .005, rMin: .04, phMax: 3.05 });
    A.renderer.shadowMap.needsUpdate = true; A.wake();
  }

  /* ---------- Numbers ---------- */
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const tag = t => `<span class="fit-tag ${t}">${t}</span>`;
  const row = (k, v) => `<div><dt>${k}</dt><dd>${v}</dd></div>`;
  function fillStats() {
    const f = fitById(state.id), host = panel.querySelector('#fitStats');
    if (!f) { host.innerHTML = ''; return; }
    const drawn = Object.entries(f.drawn).map(([k, [v, t]]) => row(esc(k), `${v}${k === 'angle' ? '°' : ' mm'}${tag(t)}`)).join('');
    const pl = f.plate ? Object.entries(f.plate).filter(([k]) => k !== 'shape').map(([k, v]) => Array.isArray(v) ? row('plate ' + esc(k), `${v[0]} mm${tag(v[1])}`) : row('plate ' + esc(k), esc(v))).join('') : '';
    const ports = f.ports.map(p => `<tr><td>${esc(p.name)}</td><td>${p.c2e.toFixed(1)}</td><td>${p.kind === 'socket' || p.kind === 'through' ? p.depth.toFixed(1) : '–'}</td><td>${p.kind}</td></tr>`).join('');
    host.innerHTML = `<h2>Listing</h2><dl>${row('Seller', `<a href="${f.url}" target="_blank" rel="noopener">${f.listing}</a>`)}${row('Option', esc(f.variant))}${row('Kind', esc(f.family) + (f.angle ? `, ${f.angle}°` : '') + (f.hand ? `, ${esc(f.hand)}` : ''))}
      ${f.fix ? row('Fixing', esc(f.fix)) : ''}${f.g ? row('Weight', f.g + ' g') : ''}</dl>
      <h2>Drawn sizes</h2><dl>${drawn}${pl}</dl>
      <h2>Ports, mm</h2><table class="fit-ports"><tr><th>port</th><th>mouth</th><th>tube in</th><th>kind</th></tr>${ports}</table>
      <p class="note">Mouth: from the fitting's origin to where the tube enters. Tube in: how far it goes in. Cut a tube to the distance between two origins less (mouth − tube in) at each end.</p>
      ${FIT_RULES[f.type] ? `<p class="fine">${esc(FIT_RULES[f.type])}</p>` : ''}${f.note ? `<p class="fine">${esc(f.note)}</p>` : ''}`;
  }

  /* ---------- Mode ---------- */
  function enter() {
    document.dispatchEvent(new CustomEvent('alizee:mode', { detail: 'fittings' }));
    on = true; btn.setAttribute('aria-pressed', 'true');
    saved = { boat: boat.visible, water: A.water.visible, ground: A.ground.visible };
    boat.visible = false; A.water.visible = false; A.ground.visible = false;
    document.getElementById('archPanel').hidden = true; panel.hidden = false;
    document.querySelectorAll('[data-view]').forEach(b => b.setAttribute('aria-pressed', 'false'));
    fillList(); show();
  }
  function leave() {
    if (!on) return; on = false; btn.setAttribute('aria-pressed', 'false');
    clear(); boat.visible = saved.boat; A.water.visible = saved.water; A.ground.visible = saved.ground;
    panel.hidden = true; document.getElementById('archPanel').hidden = false;
    A.setView('hero', true); A.renderer.shadowMap.needsUpdate = true; A.wake();
  }
  document.addEventListener('alizee:mode', e => { if (e.detail !== 'fittings') leave(); });
  document.querySelectorAll('[data-view]').forEach(b => b.addEventListener('click', () => { if (on) leave(); }, true));   // capture: restore the boat before the view moves

  const btn = document.createElement('button'); btn.textContent = 'Fittings'; btn.setAttribute('aria-pressed', 'false');
  btn.addEventListener('click', () => { if (on) leave(); else enter(); });
  const bar = document.querySelector('.bar'), grp = [...bar.querySelectorAll('.group')].find(g => g.getAttribute('aria-label') === 'Sea trial');
  if (grp) grp.append(btn); else { const g = document.createElement('div'); g.className = 'group'; g.append(btn); bar.append(g); }

  function open(id) {
    const f = fitById(id); if (!f) return false;
    Object.assign(state, { size: f.size, group: groupOf(f), id: f.id }); sel.value = state.group;
    panel.querySelectorAll('input[name=fitSize]').forEach(i => { i.checked = +i.value === f.size; });
    if (on) { fillList(); show(); } else enter();
    return true;
  }
  const h = new URLSearchParams(location.hash.slice(1)).get('fit'); if (h) open(h);
  A.fittings = { enter, leave, open, ids: () => FITTINGS.map(f => f.id), get shown() { return on ? state.id : null; } };
})();
