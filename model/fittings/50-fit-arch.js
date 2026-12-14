/* ===== Fittings, part 5: the solar arch built from fittings =====
   "Build with: Fittings" in the Solar arch panel takes the arch as designed (every pipe, brace and foot) and builds it
   from catalogued fittings and tubes no longer than FIT_ASM.maxTube (40-fit-assembly.js): the fittings and tubes in 3D,
   red spheres where something does not fit, and the parts list, cut list and stock bars in the panel.
   The page opens built from fittings; add &build=welded to a link to open it welded. Its strength is worked out as built: set screws that slip, and bolts where they must not. */
(function fittingsArch() {
  if (typeof archHooks === 'undefined') return;
  const h0 = new URLSearchParams(archHash0.slice(1));
  let build = h0.get('build') === 'welded' ? 'welded' : 'fittings';   // built from fittings unless a link asks for welded
  // how the rear pipes stand on the transom, built from fittings (AC.rearFeet in spec.js)
  let feet = AC.rearFeet.some(q => q.id === h0.get('feet')) ? h0.get('feet') : AC.rearFeet[0].id;

  const wrap = document.createElement('fieldset'); wrap.className = 'seg'; wrap.id = 'archBuildWrap';
  wrap.innerHTML = '<legend>Build with</legend><div id="archBuildPick"></div>';
  document.getElementById('archPipePick').closest('fieldset').after(wrap);
  [['welded', 'Welded'], ['fittings', 'Fittings']].forEach(([v, label]) => {
    const l = document.createElement('label'), i = document.createElement('input'); i.type = 'radio'; i.name = 'archBuild'; i.value = v; i.checked = v === build;
    i.addEventListener('change', () => { build = v; update(currentBuilt, true); }); l.append(i, document.createTextNode(label)); wrap.querySelector('div').append(l);
  });
  const fw = document.createElement('fieldset'); fw.className = 'seg'; fw.id = 'archFeetWrap';
  fw.innerHTML = '<legend>Rear pipe feet</legend><div id="archFeetPick"></div><p class="fine" id="archFeetNote"></p>';
  wrap.after(fw);
  AC.rearFeet.forEach(q => {
    const l = document.createElement('label'), i = document.createElement('input'); i.type = 'radio'; i.name = 'archFeet'; i.value = q.id; i.checked = q.id === feet;
    i.addEventListener('change', () => { feet = q.id; update(currentBuilt, true); }); l.append(i, document.createTextNode(q.name)); fw.querySelector('div').append(l);
  });
  const out = document.createElement('div'); out.className = 'stats'; out.id = 'archFitStats';
  document.getElementById('archStats').before(out);
  const st = document.createElement('style');
  st.textContent = `.fit-issues{margin:4px 0 6px;padding-left:18px;font-size:12.5px;line-height:1.4;color:#a4331f}.fit-issues li{margin:3px 0}.fit-notes{color:var(--ink2)}
.fit-bars{margin:4px 2px 0;font-size:12px;line-height:1.45;color:var(--ink2);font-variant-numeric:tabular-nums}.fit-bars b{color:var(--ink);font-weight:600}
#archFitStats a{color:var(--focus)}.stats dd.fit-bad{color:#a4331f}`;
  document.head.append(st);

  // which way the deck and transom face where a foot stands
  const normalAt = s => {
    const [x, y, z] = s.p, e = .01;
    if (s.kind === 'transom') return [-1, (transomX(y + e, z) - transomX(y - e, z))/(2*e), (transomX(y, z + e) - transomX(y, z - e))/(2*e)];
    return [-(sheerY(x + .05) - sheerY(x - .05))/.1, 1, 0];
  };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const mm = v => Math.round(v*1000);
  const row = (k, v, c) => `<div><dt>${k}</dt><dd${c ? ` class="${c}"` : ''}>${v}</dd></div>`;
  function issueList(list) {   // the same problem on both sides is listed once
    const seen = new Map();
    const side = /\b(port|starboard)(, |\))/;   // "(port, 1.2 m …)" or "(port)"
    list.forEach(q => { const key = q.text.replace(side, '$2'); const e = seen.get(key); if (e) e.n++; else seen.set(key, { q, n: 1 }); });
    return [...seen.values()].map(({ q, n }) => n > 1 ? q.text.replace(side, 'port and starboard$2') : q.text);
  }
  // pads under bases and shelves on the transom, one row per kind and size, port and starboard together
  function padRows(pads, shelves) {
    const g = new Map();
    pads.forEach(p => { const k = `${p.kind}|${p.angle}|${num(Math.abs(p.w), 1)}|${mm(p.minT)}|${mm(p.maxT)}|${p.flat ? 1 : ''}|${p.size}`; g.set(k, (g.get(k) || 0) + 1); });
    shelves.forEach(p => { const k = `shelf|${p.angle}|${mm(p.back[0] - p.at[0] + p.half)}|${mm(p.half*2)}|${mm(p.t)}||${p.size}`; g.set(k, (g.get(k) || 0) + 1); });
    return [...g].map(([k, n]) => { const [kind, A, w, t0, t1, flat, z] = k.split('|');
      if (kind === 'shelf') return row('Transom shelves, level', `${n}: for a ${z} mm ${A}° base, ${w} mm out from the transom, ${t0} mm wide, ${t1} mm thick`);
      const thick = t0 === t1 ? `${t0} mm thick` : `${t0}–${t1} mm thick`;
      if (flat) return row('Transom pads, flat', `${n}: ${z} mm ${A}° base, ${+w < .05 ? 'no tilt' : `tilted ${w}°`}, ${thick}`);
      return row(`${kind === 'transom' ? 'Transom' : 'Deck'} pads, made to fit`, `${n}: ${z} mm ${A}° base on a ${w}° wedge, ${thick}`); }).join('');
  }
  // the frame as built: grub screws where they hold, a bolt through fitting and tube where they would slip (fitStrength in 40-fit-assembly.js)
  function strengthReport(F, a) {
    if (!F) return '';
    if (!F.built || F.built.unstable) return `<h2>Strength as built</h2><dl>${row('Frame', F.rigid.unstable ? 'Unstable: not enough joints to carry load' : 'Folds on its set screws even with bolts through the joints that need them', 'fit-bad')}</dl>`;
    const s = F.built, pc = v => `${num(v*100, 0)} %`, cls = u => u > 1 ? 'fit-bad' : '';
    const wb = F.worstBolt, wg = F.worstGrub, n = F.sockets.length;
    return `<h2>Strength as built, ${a.sizes.join(' and ')} × ${num(s.section.t*1000, 1)} mm tube</h2><dl>
      ${s.cases.map(c => row(c.name, pc(c.util), cls(c.util))).join('')}
      ${row('Sway at a corner under 1 kN, athwartships and fore and aft', `${num(s.sway, 0)} and ${num(s.swayFore, 0)} mm`)}${row('Sway frequency, athwartships and fore and aft', `${num(s.freqSide, 1)} and ${num(s.freqFore, 1)} Hz`)}
      ${row('Joints that need a bolt through', `${F.bolted} of ${n} sockets`)}
      ${wb ? row('Hardest-worked bolt', `${pc(wb.use)} of an M6 bolt (${num(wb.N/1000, 1)} kN, ${num(wb.T, 0)} N·m), ${esc(wb.case || '')}`, cls(wb.use)) : ''}
      ${wg ? row('Hardest-worked grub screws', `${pc(wg.use)} (${num(wg.N/1000, 2)} kN)`, cls(wg.use)) : ''}
      ${F.worstPin ? row('Hardest-worked jaw slide pin', `${pc(F.worstPin.use)} (${num(F.worstPin.N/1000, 2)} kN along the pipe)`, cls(F.worstPin.use)) : ''}</dl>
      <p class="fine">Stress as a share of what the tube may carry. Grub screws hold a tube by friction, about ${num(FIT_ASM.grip.grub/1000, 1)} kN along it each [E], and let it turn when twisted hard; where they would slip in a rigid frame a bolt through fitting and tube (about ${num(FIT_ASM.grip.bolt/1000, 0)} kN [E]) takes their place. The rest are left free to turn, which is how this frame is solved.</p>`;
  }
  function report(a) {
    const issues = issueList(a.issues), couplers = a.place.filter(p => p.kind === 'coupler').length, short = a.cuts.filter(c => c.length < a.opt.minCut).length;
    const mixed = a.sizes.length > 1, zs = z => mixed ? `${z} mm: ` : '';
    const counts = new Map(); a.cuts.forEach(c => { const k = `${c.size}|${mm(c.length)}`; counts.set(k, (counts.get(k) || 0) + 1); });
    const parts = a.place.length, other = a.sizes.filter(z => z !== a.size);
    const notes = issueList(a.notes || []);
    return `<h2>Built from fittings, ${[a.size, ...other].join(' and ')} mm tube</h2><dl>
      ${row('Joints', a.joints)}${row('Fittings', parts)}${row('Tubes to cut', a.cuts.length)}
      ${a.sizes.map(z => row(`Stock tubes, ${z} mm × ${num(a.opt.maxTube, 1)} m`, a.bars.filter(b => b.size === z).length)).join('')}${row('Tube in the arch', `${num(a.tubeM, 2)} m`)}
      ${row('Couplers', couplers ? `${couplers}, see below` : 'None needed', couplers ? 'fit-bad' : '')}
      ${padRows(a.pads || [], a.shelves || [])}
      ${(a.feet || []).length ? row('Backing plates', `${a.feet.length}: one under every base, through-bolted behind the deck, toe rail or transom`) : ''}
      ${a.ends ? row('Open tube ends', `${a.ends}, end plugs not catalogued`) : ''}${row('Joints that do not fit', issues.length, issues.length ? 'fit-bad' : '')}</dl>
      ${notes.length ? `<h2>Where the sizes join</h2><ul class="fit-issues fit-notes">${notes.map(t => `<li>${esc(t)}</li>`).join('')}</ul>
        <p class="fine">The eye end's tab is ${num(fitV(FITTINGS.find(f => f.id === 'eyeEnd-25'), 'tab'), 1)} mm thick and the 32 mm one ${num(fitV(FITTINGS.find(f => f.id === 'eyeEnd-32'), 'tab'), 1)} mm, so a 25 mm eye end in a 32 mm jaw slide may need a washer: check the pin and the gap when the parts arrive.</p>` : ''}
      ${issues.length ? `<h2>To sort out before buying</h2><ul class="fit-issues">${issues.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
      <h2>Fittings</h2><dl>${a.bom.map(p => row(`<a href="${p.f.url}" target="_blank" rel="noopener">${esc(p.f.id)}</a>`, `${p.qty}${p.adjustable ? ', bends to fit' : ''}${p.f.estimated.length ? ', sizes partly est.' : ''}`)).join('')}</dl>
      <h2>Cut list</h2><dl>${[...counts].map(([k, n]) => { const [z, l] = k.split('|').map(Number); return [z, l, n]; }).sort((x, y) => y[0] - x[0] || y[1] - x[1]).map(([z, l, n]) => row(`${n} ×`, `${zs(z)}${l} mm`, l < a.opt.minCut*1000 ? 'fit-bad' : '')).join('')}</dl>
      <h2>From ${a.bars.length} stock tubes of ${num(a.opt.maxTube, 1)} m</h2><div class="fit-bars">${a.bars.map((b, i) => `<div><b>${i + 1}</b>: ${zs(b.size)}${b.cuts.map(c => mm(c.length)).join(' + ')} mm, ${mm(Math.max(0, b.left))} mm left</div>`).join('')}</div>
      <p class="fine">Cut lengths include the tube inside each fitting, from the sellers' drawings; check the fittings marked as estimated before cutting.${short ? ' Tubes shorter than ' + mm(a.opt.minCut) + ' mm mean the fittings there are too big for the gap.' : ''} Couplers are used only where one straight pipe between joints is longer than a stock tube. Pads are made to fit: the back follows the deck or transom, the front is flat at the angle given. Over a base plate the transom curves by well under a millimetre, so a flat transom pad is in effect an even shim.</p>`;
  }
  // built from fittings, a pipe can only meet the frame at an angle a tee or Y has: 'At panel edge' is not offered,
  // and the rear pipes' slope follows from their feet on the transom, so the rear angle gives way to the choice of feet
  function lockAngles() {
    const fit = build === 'fittings', want = fit ? feet : null;
    document.querySelectorAll('input[name="archFore"][value="0"]').forEach(el => { el.disabled = fit; });
    const F = AC.rearFeet.find(q => q.id === feet), D = Math.round(archState.pipe*1000);
    document.getElementById('archFeetNote').textContent = !F ? '' : F.slope ? `${D} mm rear pipes at ${F.slope}° in ${F.base}° bases, each on a wedge pad made to fit the transom.`
      : F.size && Math.round(F.size*1000) !== D ? `${Math.round(F.size*1000)} mm rear pipes in ${F.base}° bases on thin flat pads on the transom, each pinned to the ${D} mm frame with a ${D} mm jaw slide and a ${Math.round(F.size*1000)} mm eye end. No ${D} mm base is sold below 60°.`
      : `The whole arch in ${D} mm, the rear pipes in ${F.base}° bases on thin flat pads on the transom.`;
    if (fit && archState.fore === 0 || archState.feet !== want) { setArch(lastArch, { fore: archState.fore || 60, feet: want }); return true; }
    return false;
  }
  // stress colours on the fitted frame: every tube tinted by how hard it works, solved as built (fitStrength)
  function fitStress(b, mode) {
    b.fitStressViews = b.fitStressViews || {};
    Object.values(b.fitStressViews).forEach(g => { g.visible = false; });
    const s = mode !== 'off' && b.fitStrength && b.fitStrength.built && b.fitStrength.built.stressMap;
    if (b.fitView) b.fitView.children.forEach(o => { if (o.userData.tube) o.visible = !s; });   // the plain tubes give way to the colours; the fittings stay
    if (!s) return;
    if (!b.fitStressViews[mode]) {
      const g = new T.Group(), full = ST.colourScale[mode];
      s.forEach(e => rod(g, e.a, e.b, e.D/2 + .0015, stressColour(e[mode]/full), 10));
      b.group.add(g); b.fitStressViews[mode] = g;
    }
    b.fitStressViews[mode].visible = true;
  }
  function update(b, kick) {
    if (lockAngles()) return;   // setArch rebuilt the arch and called back here
    wrap.hidden = !b; fw.hidden = !b || build !== 'fittings' || !(b.d.aftStrut.straight || b.d.foreStraight);
    Object.values(archBuilt).forEach(q => { if (q.fitView) q.fitView.visible = false; Object.values(q.fitStressViews || {}).forEach(g => { g.visible = false; }); });
    if (!b || build !== 'fittings') { out.innerHTML = ''; if (b) showStress(b, archState.stress); }
    else {
      if (!b.fitAsm) b.fitAsm = fitFeet(b.members, b.supports.map(s => Object.assign({}, s, { normal: s.normal || normalAt(s) })), Math.round(b.D*1000),
        { at: (y, z) => [transomX(y, z), y, z], normal: p => normalAt({ kind: 'transom', p }) }, { sizes: b.memberD.map(v => Math.round(v*1000)) });
      if (b.fitStrength === undefined) try { b.fitStrength = fitStrength(b.fitAsm, b); } catch (e) { console.error(e); b.fitStrength = null; }
      if (!b.fitView) { b.fitView = fitAssemblyMesh(b.fitAsm); b.group.add(b.fitView); }
      showStress(b, 'off'); b.frame.traverse(m => { if (m.isMesh && m.material === mat.steel) m.visible = false; });   // the welded pipes give way to tubes and fittings
      b.fitView.visible = true; out.innerHTML = report(b.fitAsm) + strengthReport(b.fitStrength, b.fitAsm);
      const can = !!(b.fitStrength && b.fitStrength.built && b.fitStrength.built.stressMap);
      document.getElementById('archStressWrap').hidden = !can; fitStress(b, can ? archState.stress : 'off');
      try { history.replaceState(null, '', location.hash.replace(/&(build|feet)=[a-z]+/g, '') + `&build=fittings&feet=${feet}`); } catch (e) { /* file:// */ }
    }
    if (build !== 'fittings') try { history.replaceState(null, '', location.hash.replace(/&(build|feet)=[a-z]+/g, '') + '&build=welded'); } catch (e) { /* file:// */ }
    const A = window.alizee; if (A) { A.renderer.shadowMap.needsUpdate = true; if (kick) A.wake(); }
  }
  archHooks.push(b => update(b));
  update(currentBuilt, true);
  if (window.alizee) window.alizee.archAssembly = () => currentBuilt && currentBuilt.fitAsm;
})();
