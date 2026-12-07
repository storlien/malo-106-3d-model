#!/usr/bin/env python3
"""Standalone page with every fitting in the catalog, for checking the shapes: out/fittings-gallery.html.
Drag to turn the view, wheel to zoom, 25/32 to filter. The real fittings viewer joins the model in phase 4."""
from pathlib import Path

here = Path(__file__).resolve().parent
model = here.parent
read = lambda p: p.read_text('utf-8')
safe = lambda s: s.replace('</script', '<\\/script')

code = '\n'.join([read(model/'spec.js'), read(model/'js/10-core.js')] + [read(p) for p in sorted(here.glob('[0-9]*.js')) if p.name < '30'])   # catalog and builders, not the page viewer
page = r'''<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>Fitting gallery</title>
<style>
  html, body { margin: 0; height: 100%; background: #eef1f3; font: 13px/1.3 system-ui, sans-serif; color: #1d2328; overflow: hidden; }
  #view { position: fixed; inset: 0; width: 100%; height: 100%; }
  #bar { position: fixed; z-index: 2; top: 4px; left: 4px; font-size: 12px; background: #fffd; padding: 6px 10px; border-radius: 6px; }
  .lab { position: fixed; transform: translate(-50%, 0); max-width: 140px; line-height: 1.25; font-size: 11px; pointer-events: none; text-align: center; }
  .lab b { font-weight: 600; } .lab i { display: block; color: #a3501b; font-style: normal; font-size: 10px; }
</style></head><body>
<canvas id="view"></canvas>
<div id="bar"><label><input type="radio" name="s" value="all" checked> all</label>
  <label><input type="radio" name="s" value="25"> 25 mm</label> <label><input type="radio" name="s" value="32"> 32 mm</label>
  <label><input type="checkbox" id="ports" checked> ports</label>
  <select id="per"><option value="12">12</option><option value="4" selected>4</option><option value="1">1</option></select> per page <button id="prev">&lt; Prev</button> <span id="pg"></span> <button id="next">Next &gt;</button> &nbsp; drag to turn, wheel to zoom</div>
<div id="labs"></div>
<script>/*THREE*/</script>
<script>/*CODE*/
(function () {
  const canvas = document.getElementById('view'), renderer = new T.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); renderer.outputEncoding = T.sRGBEncoding;
  renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  const scene = new T.Scene(); scene.background = new T.Color(0xeef1f3);
  // reflections: a bright studio sky with a dark floor, so polished steel reads as metal
  const sky = document.createElement('canvas'); sky.width = 8; sky.height = 256; const sg = sky.getContext('2d'), gr = sg.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, '#ffffff'); gr.addColorStop(.45, '#c9d4dc'); gr.addColorStop(.55, '#59636b'); gr.addColorStop(1, '#2b3136'); sg.fillStyle = gr; sg.fillRect(0, 0, 8, 256);
  const env = new T.Scene(), tex = new T.CanvasTexture(sky); env.add(new T.Mesh(new T.SphereGeometry(10, 32, 16), new T.MeshBasicMaterial({ map: tex, side: T.BackSide })));
  scene.environment = new T.PMREMGenerator(renderer).fromScene(env, .02).texture;
  scene.add(new T.HemisphereLight(0xffffff, 0x445566, .6));
  const key = new T.DirectionalLight(0xffffff, 1.6); key.position.set(3, 5, 4); scene.add(key);

  let cols = 4, per = 4, step = .085; const items = []; let page = 0;
  FITTINGS.forEach(f => {
    let g; try { g = buildFitting(f); } catch (e) { console.error(f.id, e); return; }
    const marks = new T.Group();   // ports: green dot at the mouth, red at the tube stop, line out along the tube
    g.userData.ports.forEach(p => {
      const dot = (q, c) => { const s = new T.Mesh(new T.SphereGeometry(.0022, 10, 6), new T.MeshBasicMaterial({ color: c, depthTest: false })); s.position.set(...q); s.renderOrder = 9; marks.add(s); };
      if (p.kind === 'socket' || p.kind === 'through') { dot(p.mouth, 0x18a050); dot(p.stop, 0xd03020); }
      const out = p.mouth.map((v, i) => v + p.dir[i]*.012);
      marks.add(new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(...p.mouth), new T.Vector3(...out)]), new T.LineBasicMaterial({ color: p.kind === 'tab' ? 0x2050d0 : 0x18a050 })));
    });
    g.add(marks); g.userData.marks = marks;
    const box = new T.Box3().setFromObject(g), c = box.getCenter(new T.Vector3()); g.children.forEach(o => o.position.sub(c));
    const holder = new T.Group(); holder.add(g); scene.add(holder);
    const lab = document.createElement('div'); lab.className = 'lab';
    lab.innerHTML = `<b>${f.id}</b><br>${f.size} mm ${f.family}${f.estimated.length ? '<i>est: ' + f.estimated.slice(0, 2).join(', ') + (f.estimated.length > 2 ? ` +${f.estimated.length - 2}` : '') + '</i>' : ''}`;
    document.getElementById('labs').appendChild(lab);
    items.push({ f, holder, lab, h: box.getSize(new T.Vector3()).y });
  });
  let filter = 'all';
  const layout = () => {
    const all = items.filter(it => filter === 'all' || String(it.f.size) === filter), pages = Math.ceil(all.length/per);
    page = Math.max(0, Math.min(page, pages - 1)); document.getElementById('pg').textContent = `${page + 1} / ${pages}`;
    const shown = all.slice(page*per, page*per + per);
    items.forEach(it => { it.holder.visible = false; it.lab.style.display = 'none'; });
    shown.forEach((it, i) => { it.holder.visible = true; it.lab.style.display = ''; it.holder.position.set((i % cols - (cols - 1)/2)*step, -Math.floor(i/cols)*step*.9, 0); });
    return Math.ceil(shown.length/cols);
  };
  let rows = layout(), yaw = -.6, pitch = .45, zoom = 1;
  const cam = new T.OrthographicCamera(-1, 1, 1, -1, -10, 10);
  const frame = () => {
    const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false);
    const halfW = cols*step/2 + .02, halfH = Math.max(halfW*h/w, rows*step*.9/2 + .05), hw = halfH*w/h;
    Object.assign(cam, { left: -hw/zoom, right: hw/zoom, top: halfH/zoom, bottom: -halfH/zoom }); cam.updateProjectionMatrix();
    cam.position.set(0, -(rows - 1)*step*.9/2 + .02, 0); cam.lookAt(0, -(rows - 1)*step*.9/2 + .02, -1);
    items.forEach(it => it.holder.children[0].rotation.set(pitch, yaw, 0));
    renderer.render(scene, cam);
    items.forEach(it => { if (!it.holder.visible) return; const p = it.holder.position.clone().add(new T.Vector3(0, -.034, 0)).project(cam);
      it.lab.style.left = (p.x + 1)/2*w + 'px'; it.lab.style.top = (1 - p.y)/2*h + 'px'; });
  };
  document.querySelectorAll('input[name=s]').forEach(i => i.onchange = () => { filter = i.value; rows = layout(); frame(); });
  document.getElementById('per').onchange = e => { const first = page*per; per = +e.target.value; cols = Math.min(4, per); step = per >= 12 ? .16 : .085; page = Math.floor(first/per); rows = layout(); frame(); };
  document.getElementById('prev').onclick = () => { page--; rows = layout(); frame(); };
  document.getElementById('next').onclick = () => { page++; rows = layout(); frame(); };
  onkeydown = e => { if (e.key === 'ArrowRight') { page++; rows = layout(); frame(); } if (e.key === 'ArrowLeft') { page--; rows = layout(); frame(); } };
  document.getElementById('ports').onchange = e => { items.forEach(it => it.holder.children[0].userData.marks.visible = e.target.checked); frame(); };
  let drag = null;
  canvas.onpointerdown = e => drag = [e.clientX, e.clientY, yaw, pitch];
  onpointerup = () => drag = null;
  onpointermove = e => { if (!drag) return; yaw = drag[2] + (e.clientX - drag[0])*.01; pitch = drag[3] + (e.clientY - drag[1])*.01; frame(); };
  canvas.onwheel = e => { zoom = Math.max(1, zoom*(e.deltaY < 0 ? 1.15 : 1/1.15)); frame(); };
  onresize = frame; frame();
  window.gallery = { set: (y, p, z) => { yaw = y; pitch = p; zoom = z || 1; frame(); }, filter: s => { filter = s; rows = layout(); frame(); } };
})();
</script></body></html>'''
page = page.replace('/*THREE*/', safe(read(model/'vendor/three.min.js'))).replace('/*CODE*/', safe(code))
out = model.parent/'out/fittings-gallery.html'
out.parent.mkdir(exist_ok=True)
out.write_text(page, 'utf-8')
print(f'{out} ({len(page)/1e6:.2f} MB)')
