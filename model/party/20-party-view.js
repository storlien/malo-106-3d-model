/* ===== Beach party, part 2: the cheat code field and the show ===== */
(function partyViewer() {
  const A = window.alizee, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mark = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h; };     // the code itself is not written here
  const css = document.createElement('style');
  css.textContent = `.cheat{display:flex;align-items:center;gap:2px}.cheat input{width:118px;border:0;border-radius:999px;padding:8px 12px;font:500 14px/1 system-ui,sans-serif;color:var(--ink);background:rgba(20,39,95,.08)}.cheat input::placeholder{color:var(--ink2)}
  .cheat input:focus-visible{outline:2px solid var(--focus);outline-offset:-2px}.cheat input.no{color:#a4331f;animation:cheatno .3s}@keyframes cheatno{25%{transform:translateX(-4px)}75%{transform:translateX(4px)}}@media (prefers-reduced-motion:reduce){.cheat input.no{animation:none}}
  .cheat [hidden]{display:none}@media (max-width:620px){.cheat input{width:104px;font-size:16px}}`;
  document.head.append(css);
  const form = document.createElement('form'); form.className = 'cheat'; form.autocomplete = 'off';
  form.innerHTML = '<input type="text" aria-label="Cheat code" placeholder="Cheat code" maxlength="40" autocapitalize="none" spellcheck="false" enterkeyhint="go"><button type="submit">Enter</button><button type="button" hidden>End the party</button><span role="status" style="position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)"></span>';
  const [input, enter, end, status] = form.children;
  let on = false, out = null, inn = null, room = null, t = 0, wait = 0;

  const redraw = () => { A.renderer.shadowMap.needsUpdate = true; A.wake(); };
  const show = v => { on = v; input.hidden = enter.hidden = v; end.hidden = !v; if (v) out = out || PARTY.outside(); else { PARTY.free(out); PARTY.free(inn); out = inn = room = null; } redraw(); };
  form.addEventListener('submit', e => {
    e.preventDefault(); const code = input.value.trim().toLowerCase().replace(/\s+/g, ' '); if (!code || on) return;
    if (mark(code) === 1844316238) { input.value = ''; input.blur(); show(true); status.textContent = 'Party on: guests have come aboard'; }
    else { input.classList.remove('no'); void input.offsetWidth; input.classList.add('no'); status.textContent = 'Wrong code'; }
  });
  input.addEventListener('input', () => input.classList.remove('no'));
  end.addEventListener('click', () => { show(false); status.textContent = 'The guests have gone home'; input.focus(); });

  const cam = new V3(), at = new V3();
  A.hooks.push(dt => {
    if (!on) return false;
    if (room !== G.interior) { PARTY.free(inn); inn = null; room = G.interior; if (room) inn = PARTY.below(); redraw(); }          // the interior is built when opened and released on leaving
    const inside = !!room, cut = inside && !G.ceiling.visible, vis = !cut; if (out.group.visible !== vis) { out.group.visible = vis; redraw(); }
    if (still) { if (!wait) { wait = 1; [out, inn].forEach(c => c && c.list.forEach(g => g.pose(0))); } }
    else { t += dt; wait += dt; if (wait < .03) return false; wait = 0; [out, inn].forEach(c => c && c.group.visible && c.list.forEach(g => g.pose(t))); }
    if (inn) { cam.copy(A.camera.position); inn.list.forEach(g => { g.group.getWorldPosition(at); g.group.visible = cut || Math.hypot(at.x - cam.x, at.z - cam.z) > .55; }); }   // nobody stands where you are standing
    return !still;
  });
  const bar = document.querySelector('.bar'), grp = [...bar.querySelectorAll('.group')].find(g => g.getAttribute('aria-label') === 'Sea trial');
  if (grp) grp.append(form); else { const g = document.createElement('div'); g.className = 'group'; g.append(form); bar.append(g); }
  A.party = { show, get on() { return on; } };
})();
