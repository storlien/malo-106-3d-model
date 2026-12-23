/* Radar beam, from the Lowrance Broadband 3G installation guide: the vertical beam reaches 25° above and below
   horizontal, and half the power lies within 12.5° of horizontal (-3 dB width 25°); horizontal beam width 5.2°.
   Shown as two translucent cones around the radome, shaded where the mast and spreaders stand in the beam,
   with the rings where the beam edges reach the water. The radar can be tried at several heights on the mast, and with
   its mount turned from dead ahead to either side. */
const RB = SPEC.rig.radarBeam;
G.radarBeam = new T.Group(); G.radarBeam.visible = false; boat.add(G.radarBeam);
const radarState = { pos: RB.positions.find(p => p.current).id, az: 0 };      // az: which way the mount points, degrees from ahead, + to starboard

/* Radome centre in the boat frame, for a mount height and bearing. */
function radarCentre(pos, az = radarState.az) {
  const s = RADAR.seat(az), p = RB.positions.find(q => q.id === pos), y0 = p.plate ?? RADAR.y0;
  return { x: s.x, z: s.z, gap: s.gap, y: y0 + SPEC.rig.radar.height*.5, plate: y0 };
}
function placeRadar(pos, az) { RADAR.group.position.y = radarCentre(pos, az).plate; RADAR.turn(az); }

/* Share of beam power blocked by the rig, by azimuth and elevation, by casting rays from the antenna. */
function radarShadow(c) {
  boat.updateMatrixWorld(true);
  const near = [], centre = new V3(c.x, c.y, c.z).applyMatrix4(boat.matrixWorld), box = new T.Box3(), skip = new Set();
  RADAR.group.traverse(m => skip.add(m));
  [G.mainsail, G.genoa].forEach(g => g && g.traverse(m => skip.add(m)));
  G.rig.traverse(m => { if (!m.isMesh || skip.has(m) || !m.visible) return; box.setFromObject(m); if (box.distanceToPoint(centre) < RB.shadowReach) near.push(m); });
  const ray = new T.Raycaster(); ray.far = RB.shadowReach;
  const az = RB.azSteps, el = RB.elSteps, hit = new Float32Array(az*el), dir = new V3(), q = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().extractRotation(boat.matrixWorld));
  for (let i = 0; i < az; i++) for (let j = 0; j < el; j++) {
    const a = i/az*Math.PI*2, e = (-RB.full + 2*RB.full*(j + .5)/el)*Math.PI/180;
    dir.set(Math.cos(e)*Math.cos(a), Math.sin(e), Math.cos(e)*Math.sin(a)).applyQuaternion(q);
    // start just outside the radome so its own skin does not count
    ray.set(centre.clone().addScaledVector(dir, SPEC.rig.radar.diameter/2 + .02), dir);
    hit[i*el + j] = ray.intersectObjects(near, false).length ? 1 : 0;
  }
  // power lost per azimuth, weighted by the vertical beam pattern (Gaussian with the -3 dB points at ±12.5°)
  const sig = RB.main/Math.sqrt(2*Math.log(2)), w = j => Math.exp(-.5*((-RB.full + 2*RB.full*(j + .5)/el)/sig)**2), wSum = Array.from({ length: el }, (_, j) => w(j)).reduce((a, b) => a + b, 0);
  const loss = Array.from({ length: az }, (_, i) => { let s = 0; for (let j = 0; j < el; j++) s += hit[i*el + j]*w(j); return s/wSum; });
  return { hit, loss, az, el };
}

/* Shadow sectors as contiguous azimuth ranges, bearing measured from the bow, clockwise to starboard. */
function shadowSectors(sh) {
  const out = [], n = sh.az, lim = RB.reportLoss, bearing = i => ((i/n*360) + 360)%360;
  let i0 = -1;
  for (let k = 0; k <= n; k++) {
    const on = k < n && sh.loss[k] > lim;
    if (on && i0 < 0) i0 = k;
    if (!on && i0 >= 0) { const seg = sh.loss.slice(i0, k); out.push({ from: bearing(i0), to: bearing(k), width: (k - i0)*360/n, worst: Math.max(...seg) }); i0 = -1; }
  }
  if (out.length > 1 && out[0].from === 0 && out[out.length - 1].to === 360) { const l = out.pop(); out[0] = { from: l.from, to: out[0].to, width: l.width + out[0].width, worst: Math.max(l.worst, out[0].worst) }; }
  return out;
}

/* Shadows only depend on where the radar stands, so each place is traced once. */
const shadowMemo = new Map();
const shadowAt = (pos, az) => { const k = `${pos} ${az}`; if (!shadowMemo.has(k)) shadowMemo.set(k, radarShadow(radarCentre(pos, az))); return shadowMemo.get(k); };

function buildRadarBeam() {
  disposeTree(G.radarBeam); G.radarBeam.clear();
  const c = radarCentre(radarState.pos), hw = c.y - SPEC.hull.floatSink, sh = shadowAt(radarState.pos, radarState.az), R = RB.drawRadius;
  // all round: sheets at ±12.5° (green) and ±25° (yellow); a sector is left open wherever the rig blocks
  // any part of that band in that direction, so the blocked regions show as gaps
  const water = SPEC.hull.floatSink + .02, r0 = SPEC.rig.radar.diameter/2, na = sh.az;
  const elIdx = d => clamp(Math.round((d + RB.full)/(2*RB.full)*sh.el - .5), 0, sh.el - 1);
  const blockedIn = (i, d0, d1) => { for (let j = elIdx(d0); j <= elIdx(d1); j++) if (sh.hit[i*sh.el + j]) return true; return false; };
  const sheet = (deg, d0, d1, colour, opacity) => {
    const e = deg*Math.PI/180, len = e < 0 ? Math.min(R, (c.y - water)/Math.sin(-e)) : RB.upRadius, nr = 20, pos = [], idx = [];
    const P = (a, r) => [c.x + r*Math.cos(e)*Math.cos(a), Math.max(water, c.y + r*Math.sin(e)), c.z + r*Math.cos(e)*Math.sin(a)];
    for (let i = 0; i < na; i++) {
      if (blockedIn(i, d0, d1)) continue;
      const a0 = i/na*Math.PI*2, a1 = (i + 1)/na*Math.PI*2;
      for (let k = 0; k < nr; k++) {
        const ra = r0 + (len - r0)*(k/nr)**1.5, rb = r0 + (len - r0)*((k + 1)/nr)**1.5, b = pos.length/3;
        pos.push(...P(a0, ra), ...P(a1, ra), ...P(a1, rb), ...P(a0, rb)); idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
      }
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    const m = new T.Mesh(g, new T.MeshBasicMaterial({ color: colour, transparent: true, opacity, side: T.DoubleSide, depthWrite: false })); m.renderOrder = 4; G.radarBeam.add(m);
  };
  sheet(RB.main, -RB.main, RB.main, RB.mainColour, .14); sheet(-RB.main, -RB.main, RB.main, RB.mainColour, .14);
  sheet(RB.full, RB.main, RB.full, RB.fullColour, .16); sheet(-RB.full, -RB.full, -RB.main, RB.fullColour, .16);
  // rings on the water where the beam edges reach it
  const ring = (r, colour) => {
    const pts = []; for (let i = 0; i <= 128; i++) { const a = i/128*Math.PI*2; pts.push(new V3(c.x + r*Math.cos(a), SPEC.hull.floatSink + .03, c.z + r*Math.sin(a))); }   // on the water surface, in the boat's frame
    const l = new T.Line(new T.BufferGeometry().setFromPoints(pts), new T.LineBasicMaterial({ color: colour })); G.radarBeam.add(l);
  };
  const rFull = hw/Math.tan(RB.full*Math.PI/180), rMain = hw/Math.tan(RB.main*Math.PI/180);
  ring(rFull, RB.fullColour); ring(rMain, RB.mainColour);
  // the radar's shortest range from the installation guide: a flat red band on the water, wide enough to be seen from afar
  const g = new T.RingGeometry(RB.minRange - RB.minWidth/2, RB.minRange + RB.minWidth/2, 256).rotateX(-Math.PI/2).translate(c.x, SPEC.hull.floatSink + .06, c.z);
  const band = new T.Mesh(g, new T.MeshBasicMaterial({ color: C(RB.minColour), side: T.DoubleSide, fog: false, toneMapped: false })); band.name = 'minRange'; band.renderOrder = 3; G.radarBeam.add(band);
  return { c, hw, rFull, rMain, sectors: shadowSectors(sh), sh };
}

/* ---------- Panel ---------- */
(function radarPanel() {
  const css = document.createElement('style');
  css.textContent = `#radarPanel{position:fixed;left:16px;top:96px;width:340px;max-height:calc(100dvh - 250px);overflow:auto;max-width:calc(100vw - 32px)}#radarPanel[hidden]{display:none}
  @media (max-width:760px){#radarPanel{top:auto;bottom:calc(112px + env(safe-area-inset-bottom,0px));left:8px;right:8px;width:auto;max-height:45dvh}}
  .tack-table{width:100%;border-collapse:collapse;font-size:12px;margin:2px 0 4px}.tack-table th{text-align:left;font-weight:600;color:var(--ink2);padding:3px 2px;vertical-align:bottom}.tack-table td{padding:4px 2px;border-top:1px solid var(--line);font-variant-numeric:tabular-nums}
  #tackPlay{scroll-margin-top:70px}.tack-sim h2{margin:14px 2px 0;font-size:13px}#tackGraph{display:block;width:100%;height:56px;margin-top:10px;background:rgba(20,39,95,.06);border-radius:6px}#tgArea{fill:#b8452c}#tgNow{stroke:var(--ink);stroke-width:1.5;vector-effect:non-scaling-stroke}#tackSeek{width:100%;margin:6px 0 2px}.tack-ctl{display:flex;align-items:center;gap:14px;font-size:13px}.tack-ctl button{padding:7px 14px;border:0;border-radius:8px;background:rgba(20,39,95,.08);color:var(--ink);font:inherit;font-weight:500;cursor:pointer}#tackNow{display:grid;grid-template-columns:1fr auto;gap:3px 8px;margin:8px 2px 0;font-size:13px}#tackNow dt{color:var(--ink2)}#tackNow dd{margin:0;font-variant-numeric:tabular-nums}.tack-grid{table-layout:fixed}.tack-grid td,.tack-grid th{text-align:center;padding:4px 1px}.tack-grid th:first-child,.tack-grid td:first-child{text-align:left;width:31%}.tack-grid .bad{color:#a4331f;font-weight:600}.tack-grid .me{outline:2px solid var(--ink);outline-offset:-2px;border-radius:5px}
  .radar-key{display:flex;flex-wrap:wrap;gap:4px 12px;margin:8px 2px 0;font-size:12px;color:var(--ink2)}.radar-key i{display:inline-block;width:12px;height:12px;border-radius:3px;margin-right:5px;vertical-align:-2px}`;
  document.head.append(css);
  const panel = document.createElement('details'); panel.className = 'arch'; panel.id = 'radarPanel'; panel.open = true; panel.hidden = true;
  panel.innerHTML = `<summary>Radar beam <span id="radarCurrent"></span></summary><div class="arch-body">
    <fieldset class="pick" id="radarPick" style="grid-template-columns:1fr"><legend>Radar height on the mast</legend></fieldset>
    <fieldset class="seg"><legend>Side of the mast the radar is mounted on</legend><div id="radarAz" class="chips"></div></fieldset>
    <div class="radar-key"><span><i style="background:${RB.fullColour}"></i>Full beam ±${RB.full}°</span><span><i style="background:${RB.mainColour}"></i>Half power ±${RB.main}°</span><span><i style="background:${RB.minColour}"></i>Shortest range, ${Math.round(RB.minRange)} m</span><span>Gaps: blocked by the rig</span></div>
    <div class="sea-run"><button id="minRangeView">See the whole red circle</button></div>
    <div class="tack-sim"><h2>Simulate a tack</h2>
      <fieldset class="seg"><legend>The genoa crosses</legend><div id="tkFrom"><label><input type="radio" name="tkFrom" value="1" checked>Starboard to port</label><label><input type="radio" name="tkFrom" value="-1">Port to starboard</label></div></fieldset>
      <fieldset class="seg"><legend>Apparent wind</legend><div id="tkWind">${TK.lazyWinds.map(w => `<label><input type="radio" name="tkWind" value="${w}"${w === 7.5 ? ' checked' : ''}>${Math.round(w*1.944)} knots</label>`).join('')}</div></fieldset>
      <fieldset class="seg"><legend>Cutter stay</legend><div id="tkCut"><label><input type="radio" name="tkCut" value="0" checked>Taken off</label><label><input type="radio" name="tkCut" value="1">Rigged</label></div></fieldset>
      <div class="sea-run"><button id="tackPlay">Simulate a tack</button></div>
      <div id="tackLive" hidden>
        <svg id="tackGraph" viewBox="0 0 300 56" preserveAspectRatio="none" role="img" aria-label="Force of the sail on the radar through the tack"><path id="tgArea"/><line id="tgNow" y1="0" y2="56"/></svg>
        <input id="tackSeek" type="range" min="0" value="0" aria-label="Time in the tack">
        <div class="tack-ctl"><button id="tackPause">Pause</button><label><input type="checkbox" id="tackSlow"> Slow motion</label><label><input type="checkbox" id="tackClear"> See-through</label></div>
        <dl id="tackNow"></dl><p class="fine" id="tackEnd" aria-live="polite"></p></div></div>
    <div class="stats" id="tackStats"></div><div class="stats" id="azStats"></div><div class="stats" id="radarStats"></div>
    <p class="fine">Beam from the Lowrance Broadband 3G installation guide. Shadows are found by tracing the beam past the mast, spreaders and rigging, with the sails down. The mount stands square on the oval mast in every direction; the radar turns with it, so its heading has to be corrected by the same angle in the display's settings. Ranges use the standard radar horizon, 2.21 × √height in nautical miles.</p></div>`;
  document.body.append(panel);
  RB.positions.forEach(p => {
    const l = document.createElement('label'), i = document.createElement('input'); i.type = 'radio'; i.name = 'radarPos'; i.value = p.id;
    i.addEventListener('change', () => { radarState.pos = p.id; update(); }); l.append(i, document.createTextNode(p.name)); panel.querySelector('#radarPick').append(l);
  });
  RB.bearings.forEach(([v, name]) => {
    const l = document.createElement('label'), i = document.createElement('input'); i.type = 'radio'; i.name = 'radarAz'; i.value = v;
    i.addEventListener('change', () => { radarState.az = v; update(); if (document.querySelector('[data-view="radar"]')?.getAttribute('aria-pressed') === 'true') A.setView('radar'); }); l.append(i, document.createTextNode(name)); panel.querySelector('#radarAz').append(l);
  });
  const f1 = v => v.toLocaleString('en-GB', { minimumFractionDigits: 1, maximumFractionDigits: 1 }), f0 = v => Math.round(v).toLocaleString('en-GB');
  const side = (a, b) => { const m = ((a + b)/2)%360; return m < 22.5 || m > 337.5 ? 'ahead' : m < 157.5 ? (m < 67.5 ? 'starboard bow' : m < 112.5 ? 'starboard beam' : 'starboard quarter') : m < 202.5 ? 'astern' : m < 247.5 ? 'port quarter' : m < 292.5 ? 'port beam' : 'port bow'; };
  // every height and direction from the precomputed tacks: how hard the sail works the radome, and whether it hangs up on it
  const sides = [...new Set(RB.bearings.map(b => Math.abs(b[0])))].sort((a, b) => a - b);
  const tackTable = () => {
    const bare = tackSummary('none', 0), cut = tackSummary('none', 0, true), grid = (f, title, why) => `<h2>${title}</h2><table class="tack-table tack-grid"><thead><tr><th>Radar height</th>${sides.map(a => `<th>${a ? `${a}°` : 'Ahead'}</th>`).join('')}</tr></thead><tbody>${RB.positions.map(p => `<tr><td>${p.name.replace(' (now)', '')}</td>${sides.map(a => { const [t, bad] = f(tackSummary(p.id, a)); return `<td class="${bad ? 'bad' : ''}${p.id === radarState.pos && a === Math.abs(radarState.az) ? ' me' : ''}">${t}</td>`; }).join('')}</tr>`).join('')}</tbody></table><p class="fine">${why}</p>`;
    panel.querySelector('#tackStats').innerHTML = grid(q => [f0(q.work), false], 'Chafe in a tack, joules', 'Rubbing work of the sail on the radome and its bracket, middle value of the simulated tacks. Less is better for the sail and the radar.')
      + grid(q => [f0(q.peak), false], 'Hardest push on the radar, newtons', '10 N is the weight of 1 kg. Middle value of the tacks.')
      + grid(q => [q.hung ? `${q.hung}/${q.n}` : 'none', q.hung > 0], 'Tacks where the sail hung up', `Without a radar the sail ${bare.hung ? `hung up in ${bare.hung} of ${bare.n} tacks` : 'never hung up'}. With the cutter stay rigged, even with no radar, it hung up in ${cut.hung} of ${cut.n}.`)
      + `<p class="fine">Tacks both ways in ${TK.lazyWinds.map(w => Math.round(w*1.944)).join(', ')} knots of apparent wind and with the old sheet let go a little earlier or later. Left and right count the same, as the boat tacks both ways. Cloth weight, friction and crew speed are typical values, not measured on board: trust the order of the positions more than the exact numbers. A finer simulation of the ahead and 20° positions gave the same order, with up to a third less chafe.</p>`;
  };
  const cm = d => d <= 0 ? 'touches' : d < 1 ? `${f0(d*100)} cm` : `${f1(d)} m`, bad = (t, on) => on ? `<b style="color:#a4331f">${t}</b>` : t;
  const mainsail = (c, az) => az && c.main < 90 ? `to ${f0(c.main)}°` : 'Clear';
  let azRun = 0;
  // the seven directions side by side, at the chosen height; the shadows are traced one by one so the page stays responsive
  function azTable() {
    const run = ++azRun, box = panel.querySelector('#azStats'), pos = radarState.pos;
    box.innerHTML = `<h2>The directions compared, at this height</h2>
      <table class="tack-table"><thead><tr><th>Radar</th><th>Blind sector</th><th>Nearest wire</th><th>Genoa in a tack</th><th>Mainsail out</th></tr></thead><tbody>${RB.bearings.map(([v, name]) => {
        const c = radarCentre(pos, v), k = radarClearance(c), t = tackSummary(pos, Math.abs(v));
        return `<tr${v === radarState.az ? ' style="font-weight:700"' : ''}><td>${name}</td><td data-az="${v}">…</td><td>${bad(`${cm(k.wire.d)}, ${k.wire.name}`, k.wire.d < RB.tight)}</td><td>${t.touches ? `rubs, ${f0(t.work)} J` : 'Clear'}</td><td>${mainsail(k, v)}</td></tr>`; }).join('')}</tbody></table>
      <p class="fine">Blind sector: the widest one, in degrees clockwise from the bow (90° is starboard, 180° astern, 270° port). Mainsail out: how far the sail can be let out on the radar's side before it lies against the radome.</p>`;
    const next = i => {
      if (run !== azRun || i >= RB.bearings.length || panel.hidden) return;
      const v = RB.bearings[i][0], s = shadowSectors(shadowAt(pos, v)).sort((a, b) => b.width*b.worst - a.width*a.worst)[0];
      box.querySelector(`[data-az="${v}"]`).textContent = s ? `${f0(s.from)}–${f0(s.to)}°` : 'None';
      setTimeout(next, 0, i + 1);
    };
    next(0);
  }
  function update() {
    placeRadar(radarState.pos, radarState.az);
    if (tackAnim.on) runTack();
    const r = buildRadarBeam(), hz = t => 2.21*(Math.sqrt(r.hw) + Math.sqrt(t)), row = (k, v, c) => `<div><dt>${k}</dt><dd${c ? ` class="${c}"` : ''}>${v}</dd></div>`;
    panel.querySelector('#radarCurrent').textContent = `${f1(r.hw)} m above water`;
    panel.querySelector(`#radarPick input[value="${radarState.pos}"]`).checked = true; panel.querySelector(`#radarAz input[value="${radarState.az}"]`).checked = true;
    const sec = r.sectors.map(s => row(`${side(s.from, s.to)[0].toUpperCase() + side(s.from, s.to).slice(1)}, ${f0(s.from)}–${f0(s.to)}°`, `${f0(s.width)}° wide, ${f0(s.worst*100)} % lost`)).join('');
    const k = radarClearance(r.c), lost = r.sh.loss.reduce((a, v) => a + v, 0)/r.sh.az;
    panel.querySelector('#radarStats').innerHTML = `<h2>Range to the horizon</h2><dl>
      ${row('Sea-level target', `${f1(hz(0))} nm`)}${row('Small boat, 3 m high', `${f1(hz(3))} nm`)}${row('Ship, 15 m high', `${f1(hz(15))} nm`)}</dl>
      <h2>Close to the boat</h2><dl>
      ${row('Full beam reaches the water at', `${f0(r.rFull)} m`)}${row('Half-power beam reaches the water at', `${f0(r.rMain)} m`)}
      ${row('Shortest range of the radar, from datasheet', `${f0(RB.minRange)} m`)}</dl>
      <h2>Room around the radome</h2><dl>${row('Nearest wire', `${cm(k.wire.d)}, ${k.wire.name}`, k.wire.d <= 0 ? 'hit' : k.wire.d < RB.tight ? 'warn' : '')}${row('Mast', cm(r.c.gap))}${row('Genoa sheeted to starboard', cm(k.genoa.stbd), k.genoa.stbd <= 0 ? 'hit' : '')}${row('Genoa sheeted to port', cm(k.genoa.port), k.genoa.port <= 0 ? 'hit' : '')}${row(`Mainsail out${radarState.az ? ` to ${radarState.az > 0 ? 'starboard' : 'port'}` : ''}`, mainsail(k, radarState.az))}</dl>
      <h2>Shadows from the rig</h2><dl>${row('Beam power lost all round', `${f1(lost*100)} %`)}${sec || row('Shadow sectors', 'None')}</dl>`;
    tackTable(); azTable(); A.renderer.shadowMap.needsUpdate = true; A.wake();
  }
  const $ = q => panel.querySelector(q), pick = n => +$(`input[name="${n}"]:checked`).value, knots = v => f0(v*1.944);
  const wake = () => { A.renderer.shadowMap.needsUpdate = true; A.wake(); };
  function onTack(q) {                                     // called for each new simulated frame and each drawn one
    $('#tackLive').hidden = !tackAnim.on; $('#tackPlay').textContent = tackAnim.on ? 'Stop and clear' : 'Simulate a tack'; G.radarBeam.visible = !tackAnim.on && !panel.hidden; if (!tackAnim.on) return wake();
    const n = q.ended ? q.frames : q.total, x = i => 300*i/Math.max(1, n - 1), top = Math.max(300, ...q.info.map(v => v.radar)); $('#tackSeek').max = n - 1; $('#tackSeek').value = Math.max(0, q.at);
    if (q.frames > 1) $('#tgArea').setAttribute('d', `M0 56${q.info.map((v, i) => `L${x(i).toFixed(1)} ${(56 - 52*v.radar/top).toFixed(1)}`).join('')}L${x(q.frames - 1).toFixed(1)} 56Z`); $('#tgNow').setAttribute('x1', x(q.at)); $('#tgNow').setAttribute('x2', x(q.at));
    $('#tackPause').textContent = q.playing ? 'Pause' : 'Play'; const v = q.now; if (!v) return;
    const deg = Math.round(Math.abs(v.awa)), side = (v.awa > 0) === (q.opt.from > 0) ? 'port' : 'starboard';
    $('#tackNow').innerHTML = `<dt>Time from the helm going down</dt><dd>${f1(Math.max(0, v.time))} s</dd><dt>Wind over the bow</dt><dd>${deg < 2 ? 'dead ahead' : `${deg}° to ${side}`}</dd><dt>Pull on the new sheet</dt><dd>${f0(v.pull)} N</dd><dt>Sail against the radar</dt><dd>${f0(v.radar)} N</dd>${q.opt.cutter ? `<dt>Sail and sheet against the cutter stay</dt><dd>${f0(v.cutter)} N</dd>` : ''}`;
    const R = q.result, m = R && R.stat.radar; $('#tackEnd').textContent = !q.ended ? 'Working it out as it plays…' : !R ? 'The simulation stopped with an error.' : `${R.over < .98 ? `The sail hangs up: ${f0(R.over*100)} % of the leech gets across.` : `The clew passes the mast after ${f1(R.passed)} s and the whole leech is over after ${f1(R.clear)} s.`} The sail lies against the radar for ${f1(m.time)} s, hardest push ${f0(m.peak)} N, chafe ${f0(m.work)} J. Red on the sail shows where it rubs on the radar.`;
  }
  function runTack() { const c = radarCentre(radarState.pos); tackAnim.speed = $('#tackSlow').checked ? .3 : 1; tackAnim.start({ radar: { x: c.x, y: c.y, z: c.z }, cutter: pick('tkCut') === 1, from: pick('tkFrom'), aws: pick('tkWind') }, onTack); wake(); }
  $('#tackPlay').addEventListener('click', () => {
    if (tackAnim.on) return tackAnim.stop();
    const near = Math.min(innerWidth, innerHeight) < 600; A.setView('hero', true); Object.assign(A.view, { tx: near ? 2 : .4, ty: near ? 4 : 6.6, tz: near ? 0 : .9, th: 1.0, ph: 1.5, r: near ? 40 : 31 }); runTack(); $('#tackPlay').scrollIntoView({ block: 'start' });
  });
  ['tkFrom', 'tkWind', 'tkCut'].forEach(n => $('#' + n).addEventListener('change', () => { if (tackAnim.on) runTack(); }));
  $('#tackPause').addEventListener('click', () => { tackAnim.toggle(); wake(); }); $('#tackSeek').addEventListener('input', e => { tackAnim.seek(+e.target.value); wake(); });
  $('#tackClear').addEventListener('change', e => { tackAnim.clear = e.target.checked; wake(); });
  $('#tackSlow').addEventListener('change', e => { tackAnim.speed = e.target.checked ? .3 : 1; });
  $('#minRangeView').addEventListener('click', () => { if (tackAnim.on) tackAnim.stop(); A.setView('hero', true);
    // fit the circle in the part of the window the panel leaves free: beside it, or above it on a phone
    const box = panel.getBoundingClientRect(), low = innerWidth <= 760, x0 = low ? 0 : box.right, bottom = low ? box.top : innerHeight - 190, t = Math.tan((innerWidth < innerHeight ? 23 : 16)*Math.PI/180), th = .9, ph = .8, arch = document.getElementById('archPanel');
    if (arch) arch.open = false;
    const r = RB.minRange*1.2/t*Math.max(innerHeight/(innerWidth - x0), innerHeight*Math.cos(ph)*1.25/bottom), m = 2*r*t/innerHeight, right = -x0/2*m, down = (innerHeight - bottom)/2*m/Math.cos(ph);
    Object.assign(A.view, { tx: right*Math.cos(th) + down*Math.sin(th), ty: 0, tz: -right*Math.sin(th) + down*Math.cos(th), th, ph, r }); wake(); });
  let hooked = false;
  let A = null;
  window.radarBeamLayer = on => {
    A = window.alizee; G.radarBeam.visible = on; panel.hidden = !on;
    if (!hooked) { A.hooks.push(dt => { const moved = tackAnim.tick(dt); if (moved) A.renderer.shadowMap.needsUpdate = true; return moved; }); hooked = true; }
    if (!on && tackAnim.on) tackAnim.stop();
    if (on) update(); else { placeRadar(RB.positions.find(p => p.current).id, 0); disposeTree(G.radarBeam); G.radarBeam.clear(); }   // nothing of the beam stays in memory
  };
})();
