/* ===== Weather test, part 3: the panel and the live view =====
   "Sea and wind test" in the Solar arch panel runs the chosen arch through five weathers from five directions. "Watch" opens the sea trial in
   the worst of one weather, with every pipe coloured by its stress from moment to moment. */
(function archWeather() {
  const A = window.alizee, W = ArchWeather; if (!A || !A.sea) return;
  const host = document.createElement('fieldset'); host.className = 'seg'; host.id = 'wxWrap';
  host.innerHTML = '<legend>Sea and wind test</legend><p class="note" style="margin-top:0">Runs this arch through waves and gusts from a fresh breeze to a violent storm, from five directions, and follows the stress in every pipe. Takes about half a minute.</p><button type="button" class="wx-go" id="wxRun">Run the test</button><div id="wxOut" class="stats" aria-live="polite"></div>';
  document.getElementById('archStressWrap').after(host);
  const css = document.createElement('style');
  css.textContent = `.wx-go{display:block;width:100%;background:rgba(20,39,95,.08);color:var(--ink);border-radius:9px;padding:9px}.wx-go:disabled{opacity:.6;cursor:default}
  .seg>#wxOut{display:block;padding:0;background:none}.wx-card{padding:8px 2px;border-top:1px solid var(--line);font-size:13px;line-height:1.4;color:var(--ink2)}.wx-top{display:flex;justify-content:space-between;gap:8px;align-items:baseline;color:var(--ink);font-weight:600;font-size:13.5px}
  .wx-top b{font-variant-numeric:tabular-nums}.wx-top b.hit{color:#fff;background:#a4331f;padding:0 6px;border-radius:5px}.wx-top b.warn{color:#a4331f}
  .wx-bar{position:relative;height:6px;margin:5px 0;border-radius:4px;background:rgba(20,39,95,.1);overflow:hidden}.wx-bar i{position:absolute;inset:0 auto 0 0;border-radius:4px;background:#5c7fb8}.wx-bar i.warn{background:#d98a4a}.wx-bar i.hit{background:#a4331f}
  #wxOut dd.warn::before,#wxNow dd.warn::before{content:none}#wxOut dd,#wxNow dd{align-self:center}#archFitStats dd{white-space:normal;text-align:right}#wxNow{margin:4px 0 0}
  .wx-row{display:flex;justify-content:space-between;gap:8px;align-items:center}.wx-row button{padding:5px 11px;background:rgba(20,39,95,.08);color:var(--ink);font-size:12.5px;flex:none}`;
  document.head.append(css);
  const $ = id => document.getElementById(id), out = $('wxOut'), cache = new Map(), pc = v => v > 3 ? 'over 300 %' : `${num(v*100, 0)} %`, cls = u => u > 1 ? 'hit' : u > ST.warnUtil ? 'warn' : '';
  const from = { head: 'from ahead', bow: 'from the bow quarter', beam: 'from the side', stern: 'from the stern quarter', following: 'from astern' }, rest = () => new Promise(r => setTimeout(r, 0));
  const frameOf = b => b.fitView && b.fitView.visible && b.fitStrength && b.fitStrength.frame ? b.fitStrength.frame : b;
  const keyOf = b => `${b.key}|${frameOf(b) === b ? 'w' : 'f'}|${archState.sides}`, usable = b => !!(b && b.members && b.supports && b.strength && !b.strength.unstable && !(b.fitStrength && b.fitStrength.built && b.fitStrength.built.unstable));
  const seaS = () => A.sea.S || A.sea.analyse();

  /* ---------- Background workers: the engine's own source, with the few numbers of the boat it needs ---------- */
  function pool(F, S) {
    const lite = {}; ['LY', 'nb', 'nm', 'nc', 'w', 'load', 'ends', 'sec', 'sock', 'sockets', 'kinds', 'feet', 'foot', 'sway', 'ncr', 'allow'].forEach(k => { lite[k] = F[k]; });
    let ws = [], url = null; const wait = [], idle = [];
    try {
      const js = v => JSON.stringify(v), src = `const SEA=${js(SEA)},WX=${js(WX)},AC=${js({ pipeWall: AC.pipeWall, panel: AC.panel })},ST=${js(Object.assign({}, ST, { presets: 0, braceNames: 0, braces: 0 }))},L=${L},SPEC=${js({ rig: SPEC.rig })};
        const clamp=${clamp},lerp=${lerp},keels=${js(WX.slams.map(q => [q.x, keelY(q.x)]))},keelY=x=>keels.find(k=>k[0]===x)[1],SeaHydro={gzAt:${SeaHydro.gzAt}};\n${rng}\n${archStrength}\n${makeSeaMotion}\n${makeArchWeather}\nconst SeaMotion=makeSeaMotion(),W=makeArchWeather();let F,S;
        onmessage=e=>{const m=e.data;if(m.F){F=m.F;S=m.S;return;}let r;try{r={ok:W.job(m,F,S)};}catch(x){r={err:String(x&&x.stack)};}postMessage(r);};`;
      url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
      const n = clamp((navigator.hardwareConcurrency || 4) - 1, 1, 6); for (let i = 0; i < n; i++) { const w = new Worker(url); w.postMessage({ F: lite, S }); idle.push(w); ws.push(w); }
    } catch (e) { ws = []; }
    const next = () => { while (idle.length && wait.length) { const w = idle.pop(), t = wait.shift(); w.onmessage = e => { idle.push(w); e.data.err ? t.no(new Error(e.data.err)) : t.yes(e.data.ok); next(); }; w.onerror = e => t.no(new Error(e.message)); w.postMessage(t.q); } };
    return { n: ws.length, run: q => ws.length ? new Promise((yes, no) => { wait.push({ q, yes, no }); next(); }) : rest().then(() => W.job(q, F, S)), end() { ws.forEach(w => w.terminate()); if (url) URL.revokeObjectURL(url); } };
  }

  /* ---------- The test ---------- */
  async function test(b, tell = () => {}, o = {}) {
    const S = seaS(), LY = W.layout(b), fr = frameOf(b); await rest(); const F = W.frame(fr, LY, [S.LCF, S.yG, 0]); if (F.unstable) return null;
    const res = { key: keyOf(b), S, LY, F, weathers: [], minutes: o.minutes || WX.minutes, more: o.more || WX.more }, heads = SEA.headings.map(h => h[0]), Y = WX.fatigue, total = WX.weathers.length*(heads.length*res.minutes + res.more) + Y.year.length*Y.headings.length*Y.minutes; let done = 0;
    const P = pool(F, S), run = (q, min) => P.run(q).then(r => { done += min; tell(done/total); return r; }), hot = new Set();
    try {
      res.weathers = await Promise.all(WX.weathers.map(async w => {
        const runs = await Promise.all(heads.map(h => run({ w, h, minutes: res.minutes, seed: WX.seed }, res.minutes)));
        const ok = runs.filter(q => !q.rolled), worst = ok.reduce((a, q) => q.r.likely > a.r.likely ? q : a), long = await run({ w, h: worst.h, minutes: res.more, seed: WX.seed + 1 }, res.more);
        const all = long.rolled ? [worst] : [worst, long], good = long.rolled ? ok : [...ok, long], blocks = all.flatMap(q => Array.from(q.r.blocks)), top = all.reduce((a, q) => q.r.util > a.r.util ? q : a), each = f => Math.max(...good.map(f));
        all.forEach(q => q.r.hot.slice(0, 12).forEach(k => hot.add(k)));
        return { w, heading: worst.h, util: Math.max(...ok.map(q => q === worst ? W.likely(blocks, WX.horizon/10) : q.r.likely)), seen: top.r.util, where: top.r.where, joint: good.flatMap(q => q.r.joints).reduce((a, q) => !a || q.use > a.use ? q : a, null),
          sway: each(q => q.r.sway), lift: each(q => q.r.lift), pull: each(q => Math.max(...q.r.feet.map(f => f.up))), press: each(q => Math.max(...q.r.feet.map(f => f.down))), gust: Math.max(...runs.map(q => q.rec.gust), long.rec.gust),
          side: each(q => q.rec.side), down: each(q => q.rec.down), heel: each(q => q.rec.heel), crests: runs.reduce((a, q) => a + q.rec.crests, 0), rolled: runs.filter(q => q.rolled).map(q => q.h).concat(long.rolled ? [worst.h] : []), byHeading: runs.map(q => [q.h, q.rolled ? null : q.r.likely]), cut: top.cut };
      }));
      // wear: hours a year in each weather, damage added up where the arch works hardest
      const ks = [...hot], dmg = ks.map(() => 0), by = Y.year.map(() => ks.map(() => 0));
      await Promise.all(Y.year.flatMap((y, yi) => Y.headings.map(h => run({ w: y, h, minutes: Y.minutes, seed: WX.seed, ks }, Y.minutes).then(r => r.wear.forEach((d, i) => { const v = d*y.h*3600/Y.headings.length; dmg[i] += v; by[yi][i] += v; })))));
      const wi = dmg.reduce((a, d, i) => d > dmg[a] ? i : a, 0); res.years = 1/dmg[wi]; res.wearBy = by.map(v => v[wi]/dmg[wi]); res.wearAt = F.ends[ks[wi]].p;
    } finally { P.end(); }
    return res;
  }

  /* ---------- One pipe gone ---------- */
  function pipeName(b, t) {
    const p = t.pieces[0].ends[0].endAt, q = t.pieces[t.pieces.length - 1].ends[1].endAt, d = p.map((v, i) => Math.abs(v - q[i])), z = (p[2] + q[2])/2, top = Math.max(p[1], q[1]), side = z < 0 ? ', port' : ', starboard', flat = Math.min(p[1], q[1]) > b.yRail - .02;
    if (flat) return d[2] < .05 ? (Math.abs(z) < .02 ? 'Fore-aft pipe under the panels, centre' : `${Math.abs(z) > .8 ? 'Outer' : 'Inner'} fore-aft pipe under the panels${side}`) : d[0] > .05 ? 'Diagonal under the panels' : (p[0] + q[0])/2 > -.2 ? 'Fore cross pipe' : 'Aft cross pipe';
    if (Math.max(p[0], q[0]) > .75 && Math.min(p[1], q[1]) < 1.4 && d[1] > .5) return 'Forward stay' + side;
    if (d[1] > .9 && top > b.yRail - .25 && Math.min(p[1], q[1]) < 1.3) return ((p[0] + q[0])/2 > .1 ? 'Fore pipe' : 'Rear pipe') + side;
    if (d[1] < .06 && d[2] < .3) return `Side rung ${num((p[1] + q[1])/2, 1)} m up${side}`;
    if (d[2] > .25 && top > b.yRail - .1) return 'Rear diagonal' + side;
    return d[2] > .25 ? 'Pushpit support' + side : 'Brace' + side;
  }
  ArchForces.nameOf = (b, p, sg) => {                     // the name of the pipe a stretch belongs to
    const asm = b.fitView && b.fitView.visible && b.fitAsm; if (!asm) return 'Pipe'; const [q, r] = sg.ends.map(e => e.p), m = q.map((v, i) => (v + r[i])/2); let best = null, bd = .06;
    asm.tubes.forEach(t => t.pieces.forEach(pc => { const a = pc.ends[0].joinAt || pc.ends[0].node.p, c = pc.ends[1].joinAt || pc.ends[1].node.p, d = c.map((v, i) => v - a[i]), L2 = d.reduce((s, v) => s + v*v, 0), k = clamp(d.reduce((s, v, i) => s + v*(m[i] - a[i]), 0)/L2, 0, 1), e = Math.hypot(...a.map((v, i) => v + d[i]*k - m[i])); if (e < bd) { bd = e; best = t; } }));
    return best ? pipeName(b, best) : 'Pipe';
  };
  async function breakOne(b, res, tell = () => {}) {
    const asm = b.fitAsm, fr = b.fitStrength.frame, rec = res.weathers.find(q => q.w.id === 'storm').cut, plain = {}; ['D', 'yRail', 'railFwd', 'railAft', 'frameHalf', 'panels', 'supports', 'sockets', 'mids'].forEach(k => { plain[k] = fr[k]; });
    const P = pool(res.F, res.S); let done = 0;
    const go = cut => { const keep = (_, i) => !cut.has(i); return P.run({ do: 'break', LY: res.LY, rec, frame: Object.assign({}, plain, { members: fr.members.filter(keep), memberD: fr.memberD.filter(keep) }) }).then(r => { tell(++done/(asm.tubes.length + 1)); return r.util; }); };
    try {
      const [base, ...us] = await Promise.all([go(new Set()), ...asm.tubes.map(t => go(new Set(t.pieces.map(p => asm.pieces.indexOf(p)))))]);
      const by = new Map(); asm.tubes.forEach((t, k) => { const n = pipeName(b, t).replace(/, (port|starboard)$/, ''); by.set(n, Math.max(by.get(n) || 0, us[k])); });   // a storm can come from either side: the worse of the two counts
      return res.broken = { base, list: [...by].map(([name, util]) => ({ name, util })).sort((x, y) => y.util - x.util) };
    } finally { P.end(); }
  }

  /* ---------- What the panel shows ---------- */
  function show(b) {
    const res = b && cache.get(keyOf(b)); host.hidden = !usable(b); if (busy) return;
    $('wxRun').textContent = res ? 'Run again' : 'Run the test'; if (!res) { out.innerHTML = ''; return; }
    const row = (k, v, c) => `<div><dt>${k}</dt><dd${c ? ` class="${c}"` : ''}>${v}</dd></div>`, w = res.weathers, big = f => Math.max(...w.map(f)), J = w.map(q => q.joint).filter(Boolean).reduce((a, q) => !a || q.use > a.use ? q : a, null);   // a welded arch has no joints to slip
    const where = p => `${p[2] > .05 ? 'starboard' : p[2] < -.05 ? 'port' : 'centre'}, ${num(p[1], 1)} m up`;
    out.innerHTML = `<h2>Hardest load in 3 hours of each weather</h2>` + w.map((q, i) => `<div class="wx-card"><div class="wx-top"><span>${q.w.name}</span><b class="${cls(q.util)}">${pc(q.util)}</b></div><div class="wx-bar"><i class="${cls(q.util)}" style="width:${Math.min(100, q.util*100/1.5)}%"></i></div>
        <div class="wx-row"><span>${num(q.w.U, 0)} m/s, gusts ${num(q.gust, 0)}, waves ${num(q.w.Hs, 1)} m, ${q.w.note}. Worst ${from[q.heading]}.${q.rolled.length ? ` <b>Waves ${[...new Set(q.rolled)].map(h => from[h]).join(' and ')} rolled her right over</b>: no arch is counted on after that.` : ''}</span><button type="button" data-wx="${i}">Watch</button></div></div>`).join('') +
      `<p class="fine">100 % is the design limit. The pipe starts to bend for good at about ${num(ST.gamma*100, 0)} %.</p><h2>Largest over all five</h2><dl>
      ${row('Sway at a corner of the frame', `${num(big(q => q.sway), 1)} mm`)}${row('Upward pull on one foot', `${num(big(q => q.pull)/1000, 1)} kN`)}${row('Downward push on one foot', `${num(big(q => q.press)/1000, 1)} kN`)}${row('Wind lifting one corner of a panel', `${num(big(q => q.lift), 0)} N`)}
      ${J ? row(`Hardest-worked joint, ${{ pin: 'jaw slide pin', grub: 'grub screws', bolt: 'M6 bolt through' }[J.kind]} (${where(J.p)})`, pc(J.use), cls(J.use)) : ''}
      ${row('Sideways push at the top of the arch', `${num(big(q => q.side), 1)} g`)}${row('Natural sway', `${num(res.F.w[0]/2/Math.PI, 0)} Hz`)}
      ${row('Wear: years to a first crack, used hard', res.years > 60 ? 'over 60' : `about ${num(res.years, 0)}`, res.years < 10 ? 'hit' : '')}</dl>` +
      (res.F.sockets.length ? `<button type="button" class="wx-go" id="wxBreak" style="margin-top:10px">${res.broken ? 'Check again' : 'What if one pipe breaks?'}</button><div id="wxBroken"></div>` : '') +
      `<p class="fine">Waves and boat motion from the sea trial; offshore gusts to ISO 19901-1; heel under bare poles, breaking crests, slamming and the wind's angle over the hull are estimates. The three-hour figures are good to about 15 % on top of that. Years of wear are rough, within a factor of three, for some 1,200 hours at sea a year; look for cracks where the forward stays and rungs meet the fore pipes. A breaking crest landing straight on the panels is not included.</p>`;
    if (res.broken) $('wxBroken').innerHTML = `<h2>Force 10, with one pipe gone (all in place: ${pc(res.broken.base)})</h2><dl>${res.broken.list.map(q => row(q.name, q.util === Infinity ? 'Folds' : pc(q.util), cls(q.util))).join('')}</dl><p class="fine">The hardest 90 seconds of the storm above. Of a pair, the one whose loss is worse.</p>`;
    out.querySelectorAll('[data-wx]').forEach(el => el.addEventListener('click', () => watch(res.weathers[+el.dataset.wx])));
    const bb = $('wxBreak'); if (bb) bb.addEventListener('click', async () => { if (busy) return; busy = true; bb.disabled = true; try { await breakOne(b, res, f => { bb.textContent = `Breaking pipes, ${num(f*100, 0)} %`; }); } finally { busy = false; show(currentBuilt); } });
  }
  let busy = false;
  $('wxRun').addEventListener('click', async () => {
    const b = currentBuilt, btn = $('wxRun'); if (busy || !usable(b)) return; busy = true; btn.disabled = true; out.innerHTML = '';
    try { const res = await test(b, f => { btn.textContent = `Testing, ${num(f*100, 0)} %`; }); if (res) { if (cache.size > 5) cache.delete(cache.keys().next().value); cache.set(res.key, res); } }
    finally { busy = false; btn.disabled = false; show(currentBuilt); }
  });
  archHooks.push(show); show(currentBuilt);

  /* ---------- Live: the sea trial with the arch's stress in colour ---------- */
  const box = document.createElement('div'); box.id = 'wxLive'; box.className = 'stats';
  box.innerHTML = '<fieldset class="seg"><legend>Load on the solar arch, in colour</legend><div id="wxMode"></div></fieldset><label class="fx-live" id="wxArrowsWrap" hidden><input type="checkbox" id="wxArrows" checked> Show the forces as arrows</label><div id="wxLegend"></div><dl id="wxNow"></dl>';
  $('seaNote').before(box);
  const offer = b => { box.style.display = usable(b) ? '' : 'none'; }; archHooks.push(offer); offer(currentBuilt);
  const SCALE = { now: .5, max: 1 };                     // deep red at this share of the limit: moments are gentler than the worst
  let ar = null, unit = 0; let mode = 'off', wind = null, eye = null, live = null, group = null, keep = null;
  [['off', 'Off'], ['now', 'This moment'], ['max', 'Worst so far']].forEach(([v, label]) => { const l = document.createElement('label'), i = document.createElement('input'); i.type = 'radio'; i.name = 'wxMode'; i.value = v; i.checked = v === mode; i.addEventListener('change', () => pick(v)); l.append(i, document.createTextNode(label)); $('wxMode').append(l); });
  // wind that goes with a wave height when none was named: between the weathers of the test
  const windFor = Hs => { const p = [[0, 5], ...['breeze', 'gale', 'storm'].map(id => { const w = WX.weathers.find(q => q.id === id); return [w.Hs, w.U]; }), [12, 32]]; let i = 0; while (i < p.length - 2 && Hs > p[i + 1][0]) i++; return lerp(p[i][1], p[i + 1][1], (Hs - p[i][0])/(p[i + 1][0] - p[i][0])); };
  $('wxArrows').addEventListener('change', () => { $('wxLegend').innerHTML = ''; });
  function pick(v) { $('wxArrowsWrap').hidden = v !== 'now'; $('wxLegend').innerHTML = ''; const was = mode; mode = v; document.querySelectorAll('input[name="wxMode"]').forEach(i => { i.checked = i.value === v; }); if ((was === 'off') !== (v === 'off')) { A.sea.maker = v === 'off' ? null : maker; clear(); A.sea.restart(); } if (v === 'off') { $('wxNow').innerHTML = $('wxLegend').innerHTML = ''; } }
  function maker(S, state) {                             // the sea trial's boat, with the test's own gusts, and the arch riding on it
    const b = currentBuilt, w = Object.assign({}, WX.weathers[0], { U: wind && wind.Hs === state.Hs && wind.Tp === state.Tp ? wind.U : windFor(state.Hs), Hs: state.Hs, Tp: state.Tp, mode: state.mode }), V = W.voyage(S, w, state.heading), sim = V.sim;
    if (!usable(b)) { live = null; return sim; }
    if (!keep || keep.key !== keyOf(b)) { const LY = W.layout(b), F = W.frame(frameOf(b), LY, [S.LCF, S.yG, 0]); if (F.unstable) return sim; keep = { key: keyOf(b), LY, F, b }; }
    const { F, LY } = keep, L = W.loads(S, LY, sim, V.air, V.hd), shake = W.shaker(F, 1/120), nE = F.ends.length;
    live = { sim, L, F, b, x: null, now: new Float32Array(nE), max: new Float32Array(nE), hot: [], gust: 0, sway: 0, worst: 0, U: V.air.U };
    sim.after = dt => {
      live.x = shake(L.at(dt)); if (sim.st.t < 2*sim.Tp) return;
      for (const k of live.hot) { const v = W.stressAt(F, k, live.x); if (v > live.max[k]) live.max[k] = v; if (v > live.worst) live.worst = v; }   // the hardest-worked places at every step, the rest at every picture
    };
    return sim;
  }
  function clear() { if (group) { group.parent.remove(group); if (ar) ar.g.traverse(m => { if (m.isInstancedMesh) m.dispose(); }); disposeTree(group); group = null; ar = null; } if (live && live.b.fitView) live.b.fitView.children.forEach(o => { if (o.userData.tube) o.visible = true; }); if (live && frameOf(live.b) === live.b) live.b.frame.traverse(m => { if (m.isMesh && m.material === mat.steel) m.visible = true; }); live = null; eye = null; }
  function paint() {
    if (!group) {
      ArchForces.hide(); group = new T.Group(); group.pipes = []; live.b.group.add(group); const f = live.F.f; let k = 0; live.G = ArchForces.segments(f); ar = ArchForces.arrows(group, live.G.segs.length*5); unit = 0;
      f.els.forEach(e => { if (!e.steel) return; const r = rod(group, f.nodes[e.i], f.nodes[e.j], e.D/2 + .0015, stressColour(0), 10); r.userData.k = k; group.pipes.push(r); k += 2; });
      const fit = frameOf(live.b) !== live.b; if (fit) live.b.fitView.children.forEach(o => { if (o.userData.tube) o.visible = false; }); else live.b.frame.traverse(m => { if (m.isMesh && m.material === mat.steel) m.visible = false; });
      Object.values(live.b.fitStressViews || {}).concat(Object.values(live.b.stressViews || {})).forEach(g => { g.visible = false; });
    }
    const v = mode === 'max' ? live.max : live.now; const full = SCALE[mode]; group.pipes.forEach(r => { r.material = stressColour(Math.max(v[r.userData.k], v[r.userData.k + 1])/full); });
    ar.clear();
    if (mode === 'now' && $('wxArrows').checked) {
      const { F, x, G } = live, S = live.S || (live.S = new Float32Array(F.ends.length*4)); for (let r = 0; r < S.length; r++) S[r] = W.row(F.sec, r, x);
      unit = .5/Math.max(1000, live.big = Math.max(live.big || 0, ArchForces.biggest(G, S)));   // one scale for the whole trial: the largest force so far is 50 cm, or thicker where the pipe is short
      ArchForces.draw(ar, G, S, unit, F.allow, .02/unit, .05);
    }
    ar.done();
  }
  let lastRow = 0;
  A.hooks.push((dt, now) => {
    if (!A.sea.on && live) { clear(); archHooks.forEach(f => f(currentBuilt)); return true; }   // the trial was closed: the arch gets its own look back
    if (!A.sea.on || mode === 'off' || !live || !live.x || A.sea.sim !== live.sim) return false;
    const { F, x } = live, built = live.sim.st.t >= 2*live.sim.Tp; let top = 0;
    for (let k = 0; k < F.ends.length; k++) { const s = W.stressAt(F, k, x); live.now[k] = s; if (built && s > live.max[k]) live.max[k] = s; if (s > top) top = s; }
    if (built) live.worst = Math.max(live.worst, top); if (now - lastRow > 250 || !group) {
      lastRow = now; live.hot = Array.from(live.max.keys()).sort((a, b) => live.max[b] - live.max[a]).slice(0, 12);
      const sw = Math.max(...[0, 1, 2, 3].map(k => Math.hypot(...[0, 1, 2].map(j => W.row(F.sway, k*3 + j, x)))))*1000, row = (k, v, c) => `<div><dt>${k}</dt><dd${c ? ` class="${c}"` : ''}>${v}</dd></div>`;
      if (built) live.sway = Math.max(live.sway, sw);
      $('wxNow').innerHTML = row('Wind at the arch now', `${num(live.L.info.wind, 0)} m/s`) + row('Average there, hardest gust', `${num(live.U, 0)}, ${num(live.L.info.gust, 0)} m/s`) + row('Hardest-worked pipe now', pc(top), cls(top)) + row('Hardest-worked pipe so far', pc(live.worst), cls(live.worst)) + row('Sway of the frame now', `${num(sw, 1)} mm`);
      if (!$('wxLegend').innerHTML) { const f = SCALE[mode]*100; $('wxLegend').innerHTML = `<div class="stress-legend"><span>Share of what the pipe may carry</span><i></i><b><em>0 %</em><em>${num(f/2, 0)} %</em><em>${num(f, 0)} % +</em></b></div>${mode === 'now' && $('wxArrows').checked ? ArchForces.legend(false) : ''}`; }
    }
    // the eye rides with the arch, as she heaves and heels; turning and zooming stay free
    const p = live.b.group.localToWorld(new T.Vector3(-.3, 2, 0)); if (eye) { A.view.tx += p.x - eye.x; A.view.ty += p.y - eye.y; A.view.tz += p.z - eye.z; } else { const th = A.view.th; Object.assign(A.view, { tx: p.x - Math.cos(th)*-1.1, ty: p.y - .5, tz: p.z - Math.sin(th)*1.1 }); } eye = p;
    paint(); return true;
  });
  function watch(q) {
    wind = q.w; mode = 'now'; $('wxArrowsWrap').hidden = false; document.querySelectorAll('input[name="wxMode"]').forEach(i => { i.checked = i.value === 'now'; }); A.sea.maker = maker;
    A.sea.set({ Hs: q.w.Hs, Tp: q.w.Tp, heading: q.heading, mode: q.w.mode }); if (!A.sea.on) A.sea.button.click();
    Object.assign(A.view, { th: -2.2, ph: 1.25, r: 8.5, tx: -5, ty: 1.8, tz: 0, ortho: false }); A.wake();
  }
  A.weather = { test, breakOne, watch, show, cache, frameOf, get live() { return live; } };
})();
