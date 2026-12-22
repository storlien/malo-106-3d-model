/* ===== Beach party, part 2: the cheat code field and the shows it unlocks ===== */
(function partyViewer() {
  const A = window.alizee, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mark = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h; };     // the code itself is not written here
  const css = document.createElement('style');
  css.textContent = `.cheat{display:flex;align-items:center;gap:2px}.cheat input{width:118px;border:0;border-radius:999px;padding:8px 12px;font:500 14px/1 system-ui,sans-serif;color:var(--ink);background:rgba(20,39,95,.08)}.cheat input::placeholder{color:var(--ink2)}
  .cheat input:focus-visible{outline:2px solid var(--focus);outline-offset:-2px}.cheat input.no{color:#a4331f;animation:cheatno .3s}@keyframes cheatno{25%{transform:translateX(-4px)}75%{transform:translateX(4px)}}@media (prefers-reduced-motion:reduce){.cheat input.no{animation:none}}
  .cheat [hidden]{display:none}@media (max-width:620px){.cheat input{width:104px;font-size:16px}}`;
  document.head.append(css);
  const form = document.createElement('form'); form.className = 'cheat'; form.autocomplete = 'off';
  form.innerHTML = '<input type="text" aria-label="Cheat code" placeholder="Cheat code" maxlength="40" autocapitalize="none" spellcheck="false" enterkeyhint="go"><button type="submit">Enter</button><button type="button" hidden></button><span role="status" style="position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)"></span>';
  const [input, enter, end, status] = form.children;
  const CODES = { 1844316238: 'party', 3333001281: 'keelhaul', 1336686932: 'keelhaul', 4120203489: 'keelhaul' };             // the last one also as typed without a Norwegian keyboard
  const SHOWS = { party: { end: 'End the party', hello: 'Party on: the garden gnomes have come aboard', bye: 'The gnomes have gone back to the garden' }, keelhaul: { end: 'Let him go', hello: 'A man is being keelhauled', bye: 'He has been let go' } };
  let now = null, out = null, inn = null, room = null, haul = null, t = 0, wait = 0;

  const redraw = () => { A.renderer.shadowMap.needsUpdate = true; A.wake(); };
  const show = name => {                                         // one show at a time; a new code takes over from the last
    PARTY.free(out); PARTY.free(inn); if (haul) haul.free(); out = inn = room = haul = null; now = name || null; end.hidden = !now; t = wait = 0;
    if (now) end.textContent = SHOWS[now].end;
    if (now === 'party') out = PARTY.outside();
    if (now === 'keelhaul') {                                      // seen from the waterline off the bow, where both the deck and the keel show
      document.dispatchEvent(new CustomEvent('alizee:mode', { detail: 'keelhaul' })); haul = keelhaulCrew(); A.setView('hero', true); document.querySelectorAll('[data-view]').forEach(b => b.setAttribute('aria-pressed', false));
      const r = innerWidth < innerHeight ? 15 : 10.6; Object.assign(A.view, { tx: haul.x - L/2, ty: .43, tz: 0, th: 1.12, r, ph: Math.acos(-.48/r) });          // the eye 5 cm under the surface
    }
    redraw();
  };
  form.addEventListener('submit', e => {
    e.preventDefault(); const code = input.value.normalize('NFC').trim().toLowerCase().replace(/\s+/g, ' '); if (!code) return; const name = CODES[mark(code)];
    if (name) { input.value = ''; input.blur(); show(name); status.textContent = SHOWS[name].hello; }
    else { input.classList.remove('no'); void input.offsetWidth; input.classList.add('no'); status.textContent = 'Wrong code'; }
  });
  input.addEventListener('input', () => input.classList.remove('no'));
  end.addEventListener('click', () => { const bye = SHOWS[now].bye; show(null); status.textContent = bye; input.focus(); });

  const cam = new V3(), at = new V3();
  A.hooks.push(dt => {
    if (!now) return false;
    if (haul) {
      const vis = !G.interior; if (haul.group.visible !== vis) { haul.group.visible = vis; redraw(); }
      if (!vis || (still && wait)) return false; wait += dt; if (!still && wait < .025) return false;
      if (still) haul.pose(0, 0); else { t += wait; haul.pose(t, wait); wait = 0; } return !still;
    }
    if (room !== G.interior) { PARTY.free(inn); inn = null; room = G.interior; if (room) inn = PARTY.below(); redraw(); }          // the interior is built when opened and released on leaving
    const inside = !!room, cut = inside && !G.ceiling.visible, vis = !cut; if (out.group.visible !== vis) { out.group.visible = vis; redraw(); }
    if (still) { if (!wait) { wait = 1; [out, inn].forEach(c => c && c.list.forEach(g => g.pose(0))); } }
    else { t += dt; wait += dt; if (wait < .03) return false; wait = 0; [out, inn].forEach(c => c && c.group.visible && c.list.forEach(g => g.pose(t))); }
    if (inn) { cam.copy(A.camera.position); inn.list.forEach(g => { g.group.getWorldPosition(at); g.group.visible = cut || Math.hypot(at.x - cam.x, at.z - cam.z) > .55; }); }   // nobody stands where you are standing
    return !still;
  });
  const bar = document.querySelector('.bar'), grp = [...bar.querySelectorAll('.group')].find(g => g.getAttribute('aria-label') === 'Sea trial');
  if (grp) grp.append(form); else { const g = document.createElement('div'); g.className = 'group'; g.append(form); bar.append(g); }
  A.party = { show, get on() { return now; }, get haul() { return haul; } };
})();
