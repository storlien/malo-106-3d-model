/* ===== Interior, part 3: the viewer =====
   An "Interior" button opens it in place of the solar arch panel. The cutaway lifts the deck off; the other
   places put the camera at standing eye height inside, where dragging looks around. */
(function interiorViewer() {
  const A = window.alizee, off = { x: -L/2, y: -SPEC.hull.floatSink };
  const eye = (x, y, z, th, ph) => ({ tx: x + off.x, ty: y + off.y, tz: z, th, ph, r: .35, fov: 72, near: .03, rMin: .05, phMax: 2.9, ortho: false, inside: true });
  const s0 = INT.sole, h = 1.55;
  const PLACES = [
    ['cutaway', 'Cutaway from above', { tx: .3, ty: .2, tz: 0, th: .95, ph: .72, r: 10.5, ortho: false, fov: 40, near: .1, rMin: 1, phMax: 1.72 }],
    ['plan', 'Plan from above', { tx: -.1, ty: 0, tz: 0, th: 0, ph: .0006, r: 60, ortho: true, get span() { return Math.max(4.4, 11.9/Math.max(1, innerWidth/innerHeight)); } }],   // the whole boat, true to scale for the brochure drawing
    // inside, from where the owner's photos were taken (photos/interior/)
    ['saloon', 'Saloon, from aft', eye(4.15, s0 + 1.36, -.24, -Math.PI/2 - .08, 1.2)],          // saloon-wide.jpg
    ['dinette', 'Dinette', eye(4.64, s0 + 1.34, -.22, -.85, .8)],                             // saloon-port.jpg
    ['settee', 'Starboard settee', eye(3.86, s0 + 1.41, .32, -1.99, .9)],                       // saloon-starboard.jpg
    ['saloonAft', 'Saloon, looking aft', eye(5.85, s0 + h, .1, Math.PI/2, 1.42)],
    ['galley', 'Galley', eye(2.98, s0 + 1.3, .2, -.68, .86)],                                  // galley.jpg
    ['nav', 'Navigation', eye(3.5, s0 + 1.45, -.2, -2.98, 1.05)],
    ['head', 'Head', Object.assign(eye(2.96, s0 + 1.3, .40, 2.2, 1.18), { noHeadDoor: true })],                                      // heads.jpg
    ['forward', 'Forward cabin', eye(6.62, INT.foreSole + 1.45, .04, -Math.PI/2, .92)],        // forepeak.jpg
    ['engine', 'Engine, ladder lifted out', Object.assign(eye(2.78, .48, 0, Math.PI/2, .92), { noLadder: true })],
    ['aftCabin', 'Aft cabin and galley', { tx: 2.6 + off.x, ty: -.1 + off.y, tz: -.5, th: -.6, ph: .5, r: 5.5, ortho: false, fov: 40, near: .1, rMin: 1, phMax: 1.72, cut: true }],
    ['aftBerth', 'Aft cabin, from the door', eye(2.32, s0 + 1.10, -.58, Math.PI/2, 1.22)],
    ['headCut', 'Head and navigation', { tx: 2.6 + off.x, ty: -.1 + off.y, tz: .5, th: -2.5, ph: .5, r: 5.5, ortho: false, fov: 40, near: .1, rMin: 1, phMax: 1.72, cut: true }],
  ];
  // Inside, the cabin is lit by its own warm lamps and reflections: the sky light is turned down and warmed, and restored outside.
  const hemi = A.scene.children.find(o => o.isHemisphereLight), day = { i: hemi.intensity, c: hemi.color.clone(), g: hemi.groundColor.clone(), exp: A.renderer.toneMappingExposure };
  const lighting = inside => {
    if (inside) { hemi.intensity = .26; hemi.color.setRGB(1, .86, .7); hemi.groundColor.setRGB(.42, .25, .14); A.renderer.toneMappingExposure = 1.05; }
    else { hemi.intensity = day.i; hemi.color.copy(day.c); hemi.groundColor.copy(day.g); A.renderer.toneMappingExposure = day.exp; }
  };
  let on = false, saved = null, place = 'cutaway';

  const panel = document.createElement('details'); panel.className = 'arch'; panel.id = 'intPanel'; panel.open = true; panel.hidden = true;
  panel.innerHTML = `<summary>Interior <span id="intCurrent"></span></summary><div class="arch-body">
    <fieldset class="pick" id="intPick"><legend>Where to look</legend></fieldset>
    <p class="note">Inside, drag to look around and scroll to step closer. In the plan, <b>Brochure drawing</b> lays the builder's plan over it. The layout follows the brochure's accommodation plan, scaled to the model; the joinery, cushions and fittings follow the owner's photos, and the inside views stand where those photos were taken.</p>
</div>`;
  document.body.append(panel);
  PLACES.forEach(([id, label]) => {
    const l = document.createElement('label'), i = document.createElement('input'); i.type = 'radio'; i.name = 'intPlace'; i.value = id;
    i.addEventListener('change', () => go(id)); l.append(i, document.createTextNode(label)); panel.querySelector('#intPick').append(l);
  });

  const exterior = () => Object.values(G).filter(g => g && g.parent === boat && g !== G.hull && g !== G.interior);   // everything the model hangs above the hull
  function go(id) {
    place = id; const p = PLACES.find(q => q[0] === id), v = p[2], cut = id === 'cutaway' || id === 'plan' || !!v.cut;
    exterior().forEach((g, i) => { g.visible = cut ? false : saved.vis[i]; });
    G.ceiling.visible = !cut;
    Object.assign(A.view, v); delete A.view.inside; delete A.view.cut; delete A.view.noLadder; delete A.view.noHeadDoor; if (G.ladder) G.ladder.visible = !v.noLadder; if (G.headDoor) G.headDoor.visible = !v.noHeadDoor;
    lighting(!cut);
    panel.querySelector('#intCurrent').textContent = p[1];
    const el = panel.querySelector(`input[value="${id}"]`); if (el) el.checked = true;
    document.querySelectorAll('[data-view]').forEach(b => b.setAttribute('aria-pressed', id === 'plan' && b.dataset.view === 'top'));
    A.renderer.shadowMap.needsUpdate = true; A.wake();
  }
  function enter() {
    document.dispatchEvent(new CustomEvent('alizee:mode', { detail: 'interior' }));
    if (!G.interior) buildInteriorGeometry();               // built on demand, released again on leaving
    on = true; saved = { water: A.water.visible, ground: A.ground.visible, vis: exterior().map(g => g.visible), view: Object.assign({}, A.view) };
    A.water.visible = false; A.ground.visible = false; G.interior.visible = true; if (G.companionShade) G.companionShade.visible = false;
    document.getElementById('archPanel').hidden = true; panel.hidden = false;
    go(place);
  }
  function leave() {
    if (!on) return; on = false; btn.setAttribute('aria-pressed', 'false');
    A.water.visible = saved.water; A.ground.visible = saved.ground; G.interior.visible = false; if (G.ladder) G.ladder.visible = true; if (G.companionShade) G.companionShade.visible = true;
    exterior().forEach((g, i) => { g.visible = saved.vis[i]; });
    lighting(false); G.interior.userData.envRT.dispose();
    disposeTree(G.interior); boat.remove(G.interior); G.interior = G.ceiling = G.ladder = G.headDoor = null;
    panel.hidden = true; document.getElementById('archPanel').hidden = false;
    A.setView('hero', true); A.renderer.shadowMap.needsUpdate = true; A.wake();
  }
  document.addEventListener('alizee:mode', e => { if (e.detail !== 'interior') leave(); });
  // inside, Top is the interior's own plan with the deck still off, and turning on the brochure drawing goes there too: the
  // drawing only lines up from straight above. The other views step back outside
  document.addEventListener('click', e => {
    if (!on) return; const b = e.target.closest('[data-view="top"], [data-layer="drawing"]'); if (!b) return;
    if (b.dataset.view) { e.stopPropagation(); go('plan'); }
    else if (b.getAttribute('aria-pressed') !== 'true') { e.stopPropagation(); A.setLayer('drawing', true); go('plan'); }
  }, true);
  document.querySelectorAll('[data-view]').forEach(b => b.addEventListener('click', () => { if (on) { leave(); A.setView(b.dataset.view, true); } }));

  const btn = document.createElement('button'); btn.textContent = 'Interior'; btn.setAttribute('aria-pressed', 'false');
  btn.addEventListener('click', () => { if (on) leave(); else { btn.setAttribute('aria-pressed', 'true'); enter(); } });
  const bar = document.querySelector('.bar'), grp = [...bar.querySelectorAll('.group')].find(g => g.getAttribute('aria-label') === 'Sea trial');
  if (grp) grp.append(btn); else { const g = document.createElement('div'); g.className = 'group'; g.append(btn); bar.append(g); }
  A.interior = { enter, leave, go, places: PLACES.map(p => p[0]) };
})();
