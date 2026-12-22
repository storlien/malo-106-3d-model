/* ===== Interior, part 2: materials, joinery helpers and the shell =====
   Built once, hidden until the interior viewer opens it. Joinery follows the hull's own lines (hullHalf), the ceiling
   follows the deck, coachroof and cockpit above. The look follows the owner's photos (photos/interior/): varnished
   mahogany with a ribbon-stripe veneer, rounded solid-wood rails and edges, raised-panel doors with round finger holes,
   button-tufted blue-grey cushions, a white headliner with mahogany battens and a teak-and-holly sole.
   The rooms are built in 21-24; 28 trims everything to the hull and 29 merges the parts per material. */
G.interior = new T.Group(); G.interior.visible = false; boat.add(G.interior);
G.ceiling = new T.Group(); G.interior.add(G.ceiling);
const IG = G.interior, IC = INT.colours, SOLE = INT.sole;

/* ---------- Procedural textures (canvas, nothing downloaded) ---------- */
function vnoise(seed) {                       // smooth value noise; tiles when the periods px, py are given
  const r = rng(seed), P = new Float32Array(4096); for (let i = 0; i < 4096; i++) P[i] = r();
  const h = (i, j) => P[(i*157 + j*1031 + ((i*j) & 63)) & 4095];
  return (x, y, px = 4096, py = 4096) => {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx*fx*(3 - 2*fx), v = fy*fy*(3 - 2*fy);
    const i0 = ((xi % px) + px) % px, i1 = (i0 + 1) % px, j0 = ((yi % py) + py) % py, j1 = (j0 + 1) % py;
    const a = h(i0, j0), b = h(i1, j0), c = h(i0, j1), d = h(i1, j1);
    return a + (b - a)*u + (c - a)*v + (a - b - c + d)*u*v;
  };
}
function canvasTex(w, h, paint, size) {       // size: the patch of surface, in metres, one copy covers (UVs are in metres)
  const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.encoding = T.sRGBEncoding; t.anisotropy = 8;
  if (size) t.repeat.set(1/size[0], 1/size[1]);
  return t;
}
function pixels(g, w, h, f) {
  const img = g.createImageData(w, h), d = img.data, o = [0, 0, 0];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { f(x, y, o); const k = (y*w + x)*4; d[k] = o[0]; d[k + 1] = o[1]; d[k + 2] = o[2]; d[k + 3] = 255; }
  g.putImageData(img, 0, 0);
}
// Mahogany veneer: soft ribbon stripes that fade in and out, fine grain lines and pores. u across the grain, v along it.
const veneerTex = canvasTex(256, 512, (g, W, H) => {
  const n1 = vnoise(41), n2 = vnoise(42), n3 = vnoise(43), n4 = vnoise(44);
  pixels(g, W, H, (x, y, o) => {
    const u = x/W, v = y/H, uu = u + .03*n1(u*3, v*2, 3, 2) + .008*n2(u*8, v*6, 8, 6);
    const ribbon = Math.sin(Math.PI*2*6*uu + 2.4*n2(u*2, v*2, 2, 2))*(.25 + .75*n3(u*3, v*2, 3, 2));
    const fine = n4(uu*56, v*4, 56, 4) - .5, streak = n2(uu*150, v*3, 150, 3) > .74 ? .9 : 1, pore = n1(uu*190, v*40, 190, 40) > .86 ? .9 : 1;
    const k = (1 + .085*ribbon + .1*fine + .16*(n3(u*2, v*3, 2, 3) - .5))*streak*pore;
    o[0] = 142*k; o[1] = 76*Math.pow(k, 1.15); o[2] = 36*Math.pow(k, 1.3);
  });
}, [.36, 1.2]);
// Teak-and-holly sole: eight teak planks of varied tone with streaky grain, separated by thin holly strips. u fore and aft.
const soleTex = canvasTex(512, 256, (g, W, H) => {
  const r = rng(5), n1 = vnoise(51), n2 = vnoise(52), tone = Array.from({ length: 8 }, () => .8 + r()*.32);
  pixels(g, W, H, (x, y, o) => {
    const p = y >> 5, w = y & 31, u = x/W, v = y/H;
    if (w >= 29) { const k = .95 + .08*n1(u*40, v*8, 40, 8); o[0] = 232*k; o[1] = 208*k; o[2] = 162*k; return; }
    const k = tone[p]*(1 + .26*(n2(u*9, v*128, 9, 128) - .5) + .14*(n1(u*3, v*16, 3, 16) - .5))*(w < 1 || w > 27 ? .78 : 1);
    o[0] = 132*k; o[1] = 72*k; o[2] = 36*k;
  });
}, [2.4, .496]);
// Light blue-grey woven upholstery with a fine dotted weave.
const fabricTex = canvasTex(128, 128, (g, W, H) => {
  const n = vnoise(61);
  pixels(g, W, H, (x, y, o) => {
    const k = 1 + (((x >> 2) + (y >> 2)) & 1 ? .035 : -.035) + ((x & 7) < 2 && (y & 7) < 2 ? -.09 : 0) + .08*(n(x/8, y/8, 16, 16) - .5);
    o[0] = 128*k; o[1] = 146*k; o[2] = 164*k;
  });
}, [.05, .05]);
// The head's wall laminate: pale blue-grey with soft clouds and small gulls (heads.jpg).
const cloudTex = canvasTex(512, 512, (g, W, H) => {
  const r = rng(71); g.fillStyle = '#c4cdd1'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 60; i++) {
    const x = r()*W, y = r()*H, rad = 24 + r()*70, a = .16 + r()*.14;
    for (const dx of [-W, 0, W]) for (const dy of [-H, 0, H]) {
      g.save(); g.translate(x + dx, y + dy); g.scale(2.4, 1);
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, rad); gr.addColorStop(0, `rgba(246,248,250,${a})`); gr.addColorStop(1, 'rgba(246,248,250,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(0, 0, rad, 0, 7); g.fill(); g.restore();
    }
  }
  g.strokeStyle = 'rgba(78,88,96,.6)'; g.lineWidth = 1.1;
  for (let i = 0; i < 46; i++) { const x = 8 + r()*(W - 16), y = 8 + r()*(H - 16), s = 3 + r()*4; g.beginPath(); g.moveTo(x - s, y - s*.35); g.quadraticCurveTo(x - s*.45, y - s*.7, x, y); g.quadraticCurveTo(x + s*.45, y - s*.7, x + s, y - s*.35); g.stroke(); }
}, [.9, .9]);
// The seascape in the gilt frame on the forward bulkhead (saloon-wide.jpg, saloon-port.jpg): low evening sun, a sail, islands.
const paintingTex = canvasTex(256, 168, (g, W, H) => {
  const r = rng(81), hz = H*.56;
  let gr = g.createLinearGradient(0, 0, 0, hz); gr.addColorStop(0, '#5a6c84'); gr.addColorStop(.6, '#b8b2a2'); gr.addColorStop(1, '#efd6a2'); g.fillStyle = gr; g.fillRect(0, 0, W, hz);
  for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(${r() < .5 ? '236,224,202' : '78,88,108'},${.12 + r()*.2})`; g.beginPath(); g.ellipse(r()*W, r()*hz*.8, 18 + r()*40, 3 + r()*7, 0, 0, 7); g.fill(); }
  gr = g.createLinearGradient(0, hz, 0, H); gr.addColorStop(0, '#8e9398'); gr.addColorStop(1, '#3a4856'); g.fillStyle = gr; g.fillRect(0, hz, W, H - hz);
  gr = g.createRadialGradient(W*.6, hz, 2, W*.6, hz, 64); gr.addColorStop(0, 'rgba(255,236,190,.9)'); gr.addColorStop(1, 'rgba(255,236,190,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(${r() < .6 ? '242,222,182' : '38,50,62'},${.15 + r()*.25})`; g.fillRect(r()*W, hz + 2 + r()*(H - hz), 6 + r()*28, 1 + r()*1.5); }
  g.fillStyle = '#3b3833'; g.beginPath(); g.moveTo(W*.7, hz + 1); g.quadraticCurveTo(W*.82, hz - 10, W, hz - 5); g.lineTo(W, hz + 22); g.quadraticCurveTo(W*.85, hz + 14, W*.7, hz + 1); g.fill();
  g.beginPath(); g.moveTo(0, hz + 30); g.quadraticCurveTo(W*.15, hz + 18, W*.32, hz + 36); g.lineTo(W*.32, H); g.lineTo(0, H); g.fill();
  g.fillStyle = '#2a2520'; g.beginPath(); g.moveTo(W*.5, hz - 22); g.lineTo(W*.5, hz - 2); g.lineTo(W*.535, hz - 3); g.fill(); g.fillRect(W*.48, hz - 2, W*.07, 2.5);
});
// Barometer and clock faces side by side (saloon-starboard.jpg).
const dialTex = canvasTex(256, 128, g => {
  [0, 128].forEach((ox, k) => {
    const cx = ox + 64, cy = 64, line = (a, r0, r1, w) => { g.lineWidth = w; g.beginPath(); g.moveTo(cx + Math.cos(a)*r0, cy + Math.sin(a)*r0); g.lineTo(cx + Math.cos(a)*r1, cy + Math.sin(a)*r1); g.stroke(); };
    g.fillStyle = '#f2eee3'; g.fillRect(ox, 0, 128, 128); g.strokeStyle = g.fillStyle = '#2a2622'; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (k === 0) {
      for (let i = 0; i <= 50; i++) line(Math.PI*(.75 + 1.5*i/50), i % 5 ? 47 : 42, 53, i % 5 ? 1 : 2);
      g.font = '600 9px Georgia, serif'; g.fillText('BAROMETER', cx, cy + 30);
      line(Math.PI*(.75 + 1.5*.68), -10, 44, 2.5); g.strokeStyle = '#a8842e'; line(Math.PI*(.75 + 1.5*.6), 0, 40, 1.5);
    } else {
      for (let i = 0; i < 60; i++) line(i/60*Math.PI*2, i % 5 ? 49 : 44, 54, i % 5 ? 1 : 2.5);
      g.font = '600 13px Georgia, serif'; for (let h = 1; h <= 12; h++) { const a = h/12*Math.PI*2 - Math.PI/2; g.fillText(h, cx + Math.cos(a)*35, cy + Math.sin(a)*35); }
      line((10 + 10/60)/12*Math.PI*2 - Math.PI/2, 0, 24, 3.5); line(10/60*Math.PI*2 - Math.PI/2, 0, 38, 2.5);
    }
  });
});
// White sheet with small blue stars, for the forward berth (forepeak.jpg).
const starTex = canvasTex(128, 128, (g, W, H) => {
  g.fillStyle = '#f1f1f4'; g.fillRect(0, 0, W, H); g.fillStyle = '#7c84b5';
  [[20, 22], [84, 14], [52, 60], [110, 70], [18, 98], [76, 106]].forEach(([x, y]) => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = i*Math.PI/5 - Math.PI/2, q = i % 2 ? 2.6 : 6.4; g.lineTo(x + Math.cos(a)*q, y + Math.sin(a)*q); } g.fill(); });
}, [.2, .2]);

/* ---------- Materials ---------- */
const intMat = (() => {
  const S = o => new T.MeshStandardMaterial(Object.assign({ side: T.DoubleSide }, o));
  const V = o => new T.MeshPhysicalMaterial(Object.assign({ side: T.DoubleSide, clearcoat: 1, clearcoatRoughness: .12 }, o));   // varnished
  return {
    wood: V({ map: veneerTex, roughness: .55, clearcoat: .55, clearcoatRoughness: .2 }),     // veneered panels
    trim: V({ map: veneerTex, color: C('#cbb7ad'), roughness: .5, clearcoat: .8, clearcoatRoughness: .14 }),                          // solid mahogany rails, frames and edges
    woodDim: S({ map: veneerTex, color: C('#8c6e62'), roughness: .65 }),                        // inside lockers and shelves
    woodDark: V({ map: veneerTex, color: C('#a27a6c'), roughness: .5, clearcoat: .6, clearcoatRoughness: .18 }),   // the darker sliding panels in the galley (galley.jpg)
    sole: V({ map: soleTex, roughness: .5, clearcoat: .7, clearcoatRoughness: .22 }),
    cushion: S({ map: fabricTex, roughness: .96, envMapIntensity: .35 }),
    cushionGrey: S({ map: fabricTex, color: C('#9aa2a6'), roughness: .96, envMapIntensity: .3 }),
    button: S({ color: C('#7f8e98'), roughness: .75 }),
    headliner: S({ color: C(IC.headliner), roughness: .85, envMapIntensity: .5 }),
    laminate: S({ map: cloudTex, color: C('#a7b3bb'), roughness: .55, envMapIntensity: .5 }),
    white: S({ color: C('#f0ede5'), roughness: .3 }),             // moulded GRP
    porcelain: S({ color: C('#f6f5f1'), roughness: .12 }),
    dark: S({ color: C('#150f0c'), roughness: .8 }),
    black: S({ color: C('#211b17'), roughness: .42, metalness: .25 }),
    ovenGlass: S({ color: C('#0b0b0c'), roughness: .05, metalness: .4 }),
    steel: S({ color: C('#c9ced2'), roughness: .25, metalness: .9 }),
    chrome: S({ color: C('#eef1f3'), roughness: .08, metalness: 1 }),
    brass: S({ color: C('#c69c48'), roughness: .3, metalness: .9 }),
    bronze: S({ color: C('#6e5634'), roughness: .42, metalness: .8 }),
    gilt: S({ color: C('#caa352'), roughness: .36, metalness: .85 }),
    grey: S({ color: C('#8e9396'), roughness: .5, metalness: .35 }),
    glass: new T.MeshBasicMaterial({ color: C('#eef3f5'), side: T.DoubleSide }),
    lamp: new T.MeshBasicMaterial({ color: C('#fff4df'), side: T.DoubleSide }),
    curtain: S({ color: C('#f4f2ec'), roughness: .92, emissive: C('#5a5751') }),
    mirror: S({ color: C('#dfe3e6'), roughness: .04, metalness: 1 }),
    painting: S({ map: paintingTex, roughness: .55 }),
    dials: S({ map: dialTex, roughness: .25 }),
    books: S({ vertexColors: true, roughness: .75 }),
    sheet: S({ map: starTex, roughness: .92 }),
    rug: S({ color: C('#2d3c58'), roughness: 1 }),
    panel: S({ color: C('#101114'), roughness: .4 }),
  };
})();
intMat.opening = intMat.woodDim; intMat.hatch = intMat.glass;   // names the engine, tanks and aft berth use

/* Warm cabin reflections: a small room of mahogany, cream headliner and bright hatches, prefiltered once. Every interior
   material uses it instead of the sky (29-int-merge.js); the viewer frees it on leaving. */
IG.userData.envRT = (() => {
  const sc = new T.Scene(), add = (geo, col, p, r) => { const m = new T.Mesh(geo, new T.MeshBasicMaterial({ color: col, side: T.DoubleSide })); if (p) m.position.set(...p); if (r) m.rotation.set(...r); sc.add(m); };
  add(new T.BoxGeometry(7, 2.3, 3.2), C('#6a3418'));
  add(new T.PlaneGeometry(7, 3.2), C('#d8cfbf'), [0, 1.12, 0], [Math.PI/2, 0, 0]);
  add(new T.PlaneGeometry(7, 3.2), C('#5a3016'), [0, -1.12, 0], [Math.PI/2, 0, 0]);
  [[-.6, -.55], [-.6, .55], [1.6, 0]].forEach(([x, z]) => add(new T.PlaneGeometry(.55, .4), new T.Color(3.2, 3.4, 3.6), [x, 1.1, z], [Math.PI/2, 0, 0]));
  [-1.5, 0, 1.5].forEach(x => [1, -1].forEach(s => add(new T.PlaneGeometry(.45, .16), new T.Color(2.2, 2.4, 2.6), [x, .75, s*1.58])));
  [[-2, .9, 0], [1, .9, 0]].forEach(p => add(new T.SphereGeometry(.12, 12, 8), new T.Color(5, 3.6, 2.2), p));
  const pm = new T.PMREMGenerator(window.alizee.renderer), rt = pm.fromScene(sc, .03);
  pm.dispose(); sc.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
  return rt;
})();

/* ---------- Placing parts ---------- */
const UV = { xy: p => [p[0], p[1]], zy: p => [p[2], p[1]], yx: p => [p[1], p[0]], yz: p => [p[1], p[2]], xz: p => [p[2], p[0]], zx: p => [p[0], p[2]] };   // veneer runs along v
const soleUV = p => [p[0], p[2]];
const iput = (geo, m, parent = IG) => { const o = new T.Mesh(geo, m); o.receiveShadow = true; parent.add(o); return o; };
const ibox = (c, s, m) => { const b = iput(meterUV(new T.BoxGeometry(s[0], s[1], s[2])), m); b.position.set(...c); return b; };
const igrid = (rows, m, uv, parent) => iput(gridGeo(rows, uv ? { uv } : undefined), m, parent);
const holder = (c, ry = 0, parent = IG) => { const g = new T.Group(); g.position.set(...c); g.rotation.y = ry; parent.add(g); return g; };
const facing = (nx, nz) => Math.atan2(nx, nz);   // rotation.y that turns a part's local +z to face (nx, nz)
const geoCache = new Map();
const cached = (k, f) => { if (!geoCache.has(k)) { const g = f(); g.userData.shared = true; geoCache.set(k, g); } return geoCache.get(k); };   // shared parts are never trimmed (28)
const span = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => lerp(a, b, i/n));

/* UVs in metres on a box or any geometry with normals, the grain running along 'along'. */
function meterUV(geo, along = 'y') {
  const P = geo.attributes.position, N = geo.attributes.normal, uv = new Float32Array(P.count*2), ax = { x: 0, y: 1, z: 2 }[along];
  for (let i = 0; i < P.count; i++) {
    const n = [Math.abs(N.getX(i)), Math.abs(N.getY(i)), Math.abs(N.getZ(i))], k = n[0] >= n[1] && n[0] >= n[2] ? 0 : n[1] >= n[2] ? 1 : 2;
    const o = [0, 1, 2].filter(q => q !== k), v = o.includes(ax) ? ax : o[1], u = o[0] === v ? o[1] : o[0], p = [P.getX(i), P.getY(i), P.getZ(i)];
    uv[2*i] = p[u]; uv[2*i + 1] = p[v];
  }
  geo.setAttribute('uv', new T.BufferAttribute(uv, 2)); return geo;
}
/* Smooth normals across shallow angles and keep hard edges, so bevels read as rounded. */
function creaseNormals(geo, deg = 45) {
  const g = geo.index ? geo.toNonIndexed() : geo, P = g.attributes.position, n = P.count, cos = Math.cos(deg*Math.PI/180), fn = new Float32Array(n*3);
  const a = new V3(), b = new V3(), c = new V3(), keys = new Array(n), map = new Map();
  for (let i = 0; i < n; i += 3) {
    a.fromBufferAttribute(P, i); b.fromBufferAttribute(P, i + 1); c.fromBufferAttribute(P, i + 2);
    b.sub(a); c.sub(a); b.cross(c); const l = b.length() || 1; for (let k = 0; k < 3; k++) { fn[3*(i + k)] = b.x/l; fn[3*(i + k) + 1] = b.y/l; fn[3*(i + k) + 2] = b.z/l; }
  }
  for (let i = 0; i < n; i++) { const k = `${Math.round(P.getX(i)*2e4)},${Math.round(P.getY(i)*2e4)},${Math.round(P.getZ(i)*2e4)}`; keys[i] = k; if (!map.has(k)) map.set(k, []); map.get(k).push(i); }
  const N = new Float32Array(n*3);
  for (let i = 0; i < n; i++) {
    let x = 0, y = 0, z = 0;
    for (const j of map.get(keys[i])) if (fn[3*i]*fn[3*j] + fn[3*i + 1]*fn[3*j + 1] + fn[3*i + 2]*fn[3*j + 2] > cos) { x += fn[3*j]; y += fn[3*j + 1]; z += fn[3*j + 2]; }
    const l = Math.hypot(x, y, z) || 1; N[3*i] = x/l; N[3*i + 1] = y/l; N[3*i + 2] = z/l;
  }
  g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.clearGroups(); return g;
}
/* Rounded rectangle outline (a Shape, or a Path for holes) centred on (cx, cy). */
function rr(w, h, r, cx = 0, cy = 0, Kind = T.Shape) {
  const s = new Kind(), x = cx - w/2, y = cy - h/2; r = clamp(r, .0004, Math.min(w, h)/2 - 1e-5);
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}
const hole = (w, h, r, cx = 0, cy = 0) => rr(w, h, r, cx, cy, T.Path);
/* A plate w x h, d thick, centred on the origin in the xy plane, with rounded corners and bevelled edges, optional holes.
   Grain 'y' runs up the plate, 'x' across it. */
function slabGeo(w, h, d, rc = .01, bev = .003, holes = [], grain = 'y', seg = 3) {
  const s = rr(w - 2*bev, h - 2*bev, Math.max(.0005, rc - bev)); holes.forEach(p => s.holes.push(p));
  const g = new T.ExtrudeGeometry(s, { depth: Math.max(1e-4, d - 2*bev), bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev, bevelSegments: seg, curveSegments: 6 });
  g.translate(0, 0, -(d - 2*bev)/2);
  if (grain === 'x') { const U = g.attributes.uv; for (let i = 0; i < U.count; i++) U.setXY(i, U.getY(i), U.getX(i)); }
  return creaseNormals(g, 50);
}
/* Closed profile [out, up] of a rounded rectangle, for rails and battens. */
function rrProf(w, h, r, n = 3, cy = 0) {
  const pts = [], c = [[w/2 - r, h/2 - r], [-(w/2 - r), h/2 - r], [-(w/2 - r), -(h/2 - r)], [w/2 - r, -(h/2 - r)]];
  c.forEach(([x, y], q) => { for (let i = 0; i <= n; i++) { const a = (q + i/n)*Math.PI/2; pts.push([x + r*Math.cos(a), cy + y + r*Math.sin(a)]); } });
  return pts;
}
const PROF = { rail: rrProf(.05, .034, .014), cap: rrProf(.034, .03, .012), batten: rrProf(.028, .01, .0035, 2), nosing: rrProf(.04, .04, .016), beam: rrProf(.05, .055, .01, 2) };
/* Sweep a profile along a path; "up" stays vertical unless free. UVs in metres, the grain along the path. */
function railGeo(path, prof, free = false, open = false) {
  const n = path.length, P = prof.concat([prof[0]]), m = P.length, pos = [], uv = [], idx = [], up0 = new V3(0, 1, 0);
  let len = 0;
  for (let i = 0; i < n; i++) {
    const p = path[i], a = path[Math.max(0, i - 1)], b = path[Math.min(n - 1, i + 1)];
    if (i) len += Math.hypot(p[0] - path[i - 1][0], p[1] - path[i - 1][1], p[2] - path[i - 1][2]);
    const t = new V3(b[0] - a[0], free ? b[1] - a[1] : 0, b[2] - a[2]).normalize(), out = new V3().crossVectors(t, up0);
    if (out.lengthSq() < 1e-8) out.set(1, 0, 0); out.normalize();
    const up = free ? new V3().crossVectors(out, t).normalize() : up0;
    let per = 0;
    P.forEach((q, j) => { if (j) per += Math.hypot(q[0] - P[j - 1][0], q[1] - P[j - 1][1]); pos.push(p[0] + out.x*q[0] + up.x*q[1], p[1] + out.y*q[0] + up.y*q[1], p[2] + out.z*q[0] + up.z*q[1]); uv.push(per, len); });
  }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < m - 1; j++) { const a = i*m + j, b = a + 1, c = a + m, d = c + 1; idx.push(a, c, b, b, c, d); }
  // flat ends, so a rail that stops in the open is not a hollow tube
  const A = path[0], Z = path[n - 1];
  if (!open && Math.hypot(A[0] - Z[0], A[1] - Z[1], A[2] - Z[2]) > 1e-4) [0, n - 1].forEach(i => {
    const o = pos.length/3; let cx = 0, cy = 0, cz = 0;
    for (let j = 0; j < m - 1; j++) { const k = 3*(i*m + j); pos.push(pos[k], pos[k + 1], pos[k + 2]); uv.push(P[j][0], P[j][1]); cx += pos[k]; cy += pos[k + 1]; cz += pos[k + 2]; }
    pos.push(cx/(m - 1), cy/(m - 1), cz/(m - 1)); uv.push(0, 0);
    for (let j = 0; j < m - 1; j++) { const a = o + j, b = o + (j + 1) % (m - 1); if (i) idx.push(o + m - 1, b, a); else idx.push(o + m - 1, a, b); }
  });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}
const rail = (path, prof = PROF.rail, m = intMat.trim, parent = IG) => iput(railGeo(path, prof), m, parent);
/* Points along a circular arc in plan, centre (cx, cz), from angle a0 to a1 (0 = +x, 90 deg = +z), at height y. */
const arc = (cx, cz, r, a0, a1, y, n = 10) => span(a0, a1, n).map(a => [cx + r*Math.cos(a), y, cz + r*Math.sin(a)]);

/* A box with every edge rounded to r. The top (+y) can be crowned and button-tufted; normals come from the shape itself,
   so the rounded edges shade smoothly across the face seams. Returns the geometry, the buttons and the seam round the top. */
function rboxGeo(sx, sy, sz, r, o = {}) {
  const a = [sx/2, sy/2, sz/2]; r = Math.min(r, a[0] - 1e-4, a[1] - 1e-4, a[2] - 1e-4);
  const inr = a.map(h => h - r), e = o.edge || 4, step = o.step || .03;
  const axis = k => { const ii = inr[k], n = Math.max(1, Math.ceil(2*ii/step)), out = [];
    for (let i = e; i >= 1; i--) out.push(-(ii + r*Math.tan(i/e*Math.PI/4)));
    for (let i = 0; i <= n; i++) out.push(-ii + 2*ii*i/n);
    for (let i = 1; i <= e; i++) out.push(ii + r*Math.tan(i/e*Math.PI/4));
    return out; };
  const S = [axis(0), axis(1), axis(2)], btn = o.buttons || [], sg = o.sigma || .03, D = o.tuft || 0, cr = o.crown || 0;
  const height = (x, z) => {                      // top surface relief on the flat part: crown less the button dimples
    let h = 0, dx = 0, dz = 0;
    if (cr && inr[0] > 0 && inr[2] > 0) { const u = x/inr[0], w = z/inr[2]; h = cr*(1 - u*u)*(1 - w*w); dx = cr*(-2*u/inr[0])*(1 - w*w); dz = cr*(1 - u*u)*(-2*w/inr[2]); }
    btn.forEach(([bx, bz]) => { const ex = Math.exp(-((x - bx)**2 + (z - bz)**2)/(2*sg*sg))*D; h -= ex; dx += ex*(x - bx)/(sg*sg); dz += ex*(z - bz)/(sg*sg); });
    return [h, dx, dz];
  };
  const pos = [], nor = [], uv = [], idx = [], skip = o.skip || [];
  [[0, 1, 2], [1, 2, 0], [2, 0, 1]].forEach(([k, i, j]) => [1, -1].forEach(s => {
    if (skip.includes((s > 0 ? '+' : '-') + 'xyz'[k])) return;
    const U = s > 0 ? S[i] : S[j], W = s > 0 ? S[j] : S[i], ui = s > 0 ? i : j, wi = s > 0 ? j : i, base = pos.length/3;
    U.forEach(u => W.forEach(w => {
      const p = [0, 0, 0]; p[k] = s*a[k]; p[ui] = u; p[wi] = w;
      const q = p.map((v, m) => clamp(v, -inr[m], inr[m])), d = p.map((v, m) => v - q[m]), l = Math.hypot(...d) || 1, n = d.map(v => v/l), P = q.map((v, m) => v + n[m]*r);
      if (k === 1 && s > 0 && Math.abs(p[0]) <= inr[0] + 1e-9 && Math.abs(p[2]) <= inr[2] + 1e-9 && (D || cr)) {
        const [h, dx, dz] = height(P[0], P[2]); P[1] += h; const nl = Math.hypot(dx, 1, dz); n[0] = -dx/nl; n[1] = 1/nl; n[2] = -dz/nl;
      }
      pos.push(...P); nor.push(...n);
      const m = [k === 0 ? 2 : 0, k === 1 ? 2 : 1]; uv.push(P[m[0]], P[m[1]]);
    }));
    const nw = W.length;
    for (let x = 0; x < U.length - 1; x++) for (let y = 0; y < nw - 1; y++) { const p0 = base + x*nw + y, p1 = p0 + 1, p2 = p0 + nw, p3 = p2 + 1; idx.push(p0, p2, p1, p1, p2, p3); }
  }));
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const top = a[1], seam = [];                     // the piping runs round the edge of the top, where it meets the sides
  const ex = inr[0] + r*Math.SQRT1_2, ez = inr[2] + r*Math.SQRT1_2, yy = inr[1] + r*Math.SQRT1_2;
  const cn = [[ex, ez], [-ex, ez], [-ex, -ez], [ex, -ez]], cr2 = r*Math.SQRT1_2*.6;
  cn.forEach(([x, z], q) => { const sx2 = Math.sign(x), sz2 = Math.sign(z); for (let t = 0; t <= 4; t++) { const ang = (q + t/4)*Math.PI/2; seam.push([x - sx2*cr2 + cr2*Math.cos(ang), yy, z - sz2*cr2 + cr2*Math.sin(ang)]); } });
  return { geo: g, buttons: btn.map(([x, z]) => [x, top + height(x, z)[0] + .002, z]), seam };
}
/* A cushion: size [along, thick, deep] in its own frame (top = +y, front edge = +z), placed at c, turned ry, tilted back by tilt
   (backrests stand on their bottom edge, top towards the sitter). Button rows from INT.cushionLook. */
function cushion(c, size, ry = 0, o = {}) {
  const L = INT.cushionLook, [sx, sy, sz] = size, cols = o.cols ?? Math.max(1, Math.round(sx/L.pitch)), rows = o.rows ?? Math.max(1, Math.round(sz/L.pitch)), btn = [];
  if (o.tufted !== false) for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) btn.push([(i + .5 - cols/2)*sx/cols, (j + .5 - rows/2)*sz/rows]);
  const { geo, buttons, seam } = rboxGeo(sx, sy, sz, o.r || Math.min(L.radius, sy/2 - .004), { buttons: btn, tuft: o.tuft ?? L.tuft, crown: o.crown ?? L.crown, sigma: .034, step: .02, skip: ['-y'] });
  const g = new T.Group(); g.position.set(...c); g.rotation.order = 'YXZ'; g.rotation.y = ry; g.rotation.x = o.tilt || 0; (o.parent || IG).add(g);
  const m = o.mat || intMat.cushion, body = iput(geo, m, g); body.userData.keepNormals = true;
  if (o.piping !== false) iput(railGeo([...seam, seam[0]], span(0, 2*Math.PI, 6).slice(0, -1).map(a => [.0045*Math.cos(a), .0045*Math.sin(a)])), m, g).userData.keepNormals = true;
  const bg = cached('button', () => new T.SphereGeometry(.0095, 8, 5).scale(1, .45, 1));
  buttons.forEach(p => { iput(bg, intMat.button, g).position.set(...p); });
  return g;
}
/* A backrest panel standing on (x, z) at the seat, its back to (nx, nz) reversed: width w, leaning back by INT.backrest.tilt. */
function backrest(x, z, w, nx, nz, o = {}) {
  const B = INT.backrest, h = o.h || B.height, t = B.thick, tilt = B.tilt, y = o.y ?? SOLE + INT.dinette.seat;
  // the panel's own frame: top face (+y) towards the sitter, so turn it up on its back edge and lean it back
  const g = new T.Group(); g.position.set(x - nx*0, y, z); g.rotation.order = 'YXZ'; g.rotation.y = facing(nx, nz); g.rotation.x = -tilt; IG.add(g);
  cushion([0, h/2, -t/2], [w, t, h], 0, { parent: g, tilt: Math.PI/2, cols: o.cols ?? B.cols, rows: o.rows ?? B.rows, crown: .016, tuft: .022, r: .04 });
  return g;
}

/* Underside of what is overhead at (x, |z|): coachroof (and its raked front), side decks, and the cockpit's seats and floor
   over the aft cabins. */
const frontAt = (() => {               // where the raked front of the trunk meets the roof (xt) and the deck (xb), at offset a
  const x0 = HO.fwd - HO.frontCorner, aMax = houseHalf(x0), N = 60, tab = [];
  for (let i = 0; i <= N; i++) { const a = aMax*i/N; let lo = x0, hi = HO.fwd; for (let k = 0; k < 40; k++) { const m = (lo + hi)/2; if (houseHalf(m) > a) lo = m; else hi = m; } tab.push((lo + hi)/2); }
  return a => { if (a >= aMax - 1e-6) return null; const f = a/aMax*N, i = Math.min(N - 1, Math.floor(f)), xb = lerp(tab[i], tab[i + 1], f - i); return { xt: toTopX(xb), xb }; };
})();
const intCeil = (x, a) => {
  if (x < CP.fwd) { if (x > footAft && (a < Math.min(CP.footHalf, INT.head.inner, -INT.aftCabin.wall) || (x < sideAft && a < cockpitHalf(x)))) return CP.sole - .04; if (a < cockpitHalf(x)) return CP.seat - .04; return deckLevel(x, Math.max(a, houseHalf(x) + .01)) - .045; }
  const roofC = HO.roof - .04, f = frontAt(a);
  if (f && x > f.xt) return x < f.xb ? lerp(roofC, deckLevel(f.xb, a) - .045, (x - f.xt)/(f.xb - f.xt)) : deckLevel(x, a) - .045;   // under the raked front
  return x < HO.topFwd && a < roofHalf(x) - .03 ? roofC : deckLevel(x, a) - .045;   // the trunk sides lean in and the trunk rakes forward: the roof ends where they meet it
};
/* Inside face of the hull lining at station x and height y. */
const hin = (x, y) => Math.max(0, hullHalf(x, Math.min(y, sheerY(x) - .005)) - INT.lining);

/* Lowest height, from y0 up to y1, at which the hull is at least z out: where an upright panel standing z off the centreline is
   scribed to the hull, so it stays upright instead of being pulled in at the foot. */
const footAt = (x, z, y0, y1) => { const a = Math.abs(z) + .004; if (hin(x, y0) >= a) return y0; let lo = y0, hi = y1; for (let k = 0; k < 22; k++) { const m = (lo + hi)/2; if (hin(x, m) >= a) hi = m; else lo = m; } return hi; };

/* A block from a straight inner face (|z| = zi) out to the hull, on one side. */
function hullBlock(x0, x1, y0, y1, zi, side, m, faces = 'all') {
  const xs = span(x0, x1, 12), ys = span(y0, y1, 6), out = z => Math.max(zi, z), s = side;
  igrid(xs.map(x => [[x, y1, s*zi], [x, y1, s*out(hin(x, y1))]]), m, UV.xz);                       // top
  if (faces !== 'top') {
    igrid(xs.map(x => [[x, footAt(x, zi, y0, y1), s*zi], [x, y1, s*zi]]), m, UV.yx);                                  // inner face
    [x0, x1].forEach(x => igrid(ys.map(y => [[x, y, s*zi], [x, y, s*out(hin(x, y))]]), m, UV.zy));  // ends
  }
}
/* A flat panel between two plan points, from y0 to y1 (both may be functions of the position along it). */
function wall(a, b, y0, y1, m = intMat.wood, n = 16, parent) {
  const f = v => typeof v === 'function' ? v : () => v, Y0 = f(y0), Y1 = f(y1);
  return igrid(span(0, 1, n).map(t => { const x = lerp(a[0], b[0], t), z = lerp(a[1], b[1], t); const t1 = Y1(x, z); return [[x, footAt(x, z, Y0(x, z), t1), z], [x, t1, z]]; }), m, Math.abs(b[0] - a[0]) > Math.abs(b[1] - a[1]) ? UV.xy : UV.zy, parent);
}

/* Raised-panel door: a solid frame with a bevelled opening, a veneered panel set back in it, a round finger hole in the top
   rail on the latch side and two hinges (saloon-port.jpg, galley.jpg). c is the centre of its back on the carcass. */
function door(c, w, h, ry, o = {}) {
  const L = INT.locker, st = o.stile || Math.min(L.stile, w*.2, h*.2), t = .018, g = holder(c, ry, o.parent);
  const kw = `${w.toFixed(3)}x${h.toFixed(3)}x${st.toFixed(3)}x${o.panels || 1}`, iw = w - 2*st;
  const pans = o.panels === 2 ? (() => { const a = (h - 3*st)*.56, b = (h - 3*st)*.44; return [[a, h/2 - st - a/2], [b, -h/2 + st + b/2]]; })() : [[h - 2*st, 0]];
  iput(cached('df' + kw, () => slabGeo(w, h, t, .008, .003, pans.map(([ph, py]) => hole(iw, ph, .012, 0, py)))), intMat.trim, g).position.z = t/2;
  pans.forEach(([ph, py], i) => { const p = iput(cached(`dp${kw}${i}`, () => slabGeo(iw + .012, ph + .012, .01, .012, .0035)), intMat.wood, g); p.position.set(0, py, .006); });
  const latch = o.hinge === 'right' ? -1 : 1, hy = o.holeY ?? (h/2 - st/2), hx = o.holeX ?? latch*(w/2 - st/2 - .004);
  if (o.hole !== false) iput(cached('hole', () => new T.CircleGeometry(L.hole, 16)), intMat.dark, g).position.set(hx, hy, t + .0007);
  if (o.hinges !== false) [1, -1].forEach(k => iput(cached('hinge', () => meterUV(new T.BoxGeometry(.007, .042, .005))), intMat.bronze, g).position.set(-latch*(w/2 + .002), k*(h/2 - Math.min(.07, h*.22)), t*.6));
  if (o.handle) {                     // lever handle instead of a finger hole (cabin doors)
    const hgeo = cached('lever', () => { const p = new T.CurvePath(); p.add(new T.LineCurve3(new V3(0, 0, 0), new V3(0, 0, .045))); p.add(new T.QuadraticBezierCurve3(new V3(0, 0, .045), new V3(0, 0, .06), new V3(-.03, 0, .06))); p.add(new T.LineCurve3(new V3(-.03, 0, .06), new V3(-.11, 0, .058))); return new T.TubeGeometry(p, 24, .0075, 8, false); });
    const lv = iput(hgeo, intMat.chrome, g); lv.position.set(latch*(w/2 - .07), o.handle, t); lv.scale.x = latch > 0 ? 1 : 1; lv.rotation.z = latch > 0 ? 0 : Math.PI;
    iput(cached('rose', () => new T.CylinderGeometry(.022, .024, .008, 20).rotateX(Math.PI/2)), intMat.chrome, g).position.set(latch*(w/2 - .07), o.handle, t + .004);
  }
  return g;
}
/* Drawer front with rounded, bevelled edges, the grain across, and a finger hole near the top. */
function drawer(c, w, h, ry, o = {}) {
  const t = .018, g = holder(c, ry, o.parent);
  iput(cached(`dr${w.toFixed(3)}x${h.toFixed(3)}`, () => slabGeo(w, h, t, .01, .0045, [], 'x')), intMat.trim, g).position.z = t/2;
  iput(cached('hole', () => new T.CircleGeometry(INT.locker.hole, 16)), intMat.dark, g).position.set(0, o.holeY ?? (h > .13 ? h/2 - .04 : 0), t + .0007);
  return g;
}
/* Door or drawer on a carcass face, centre c on the face, facing (nx, nz) (kept for the engine and aft berth). */
function front(c, w, h, normal, kind = 'door') {
  const ry = facing(normal[0], normal[1]);
  return kind === 'door' ? door(c, w, h, ry) : drawer(c, w, h, ry);
}
/* A solid block with rounded edges, centred at c (sizes s), the grain up ('y') or along its length ('x'). */
function rblock(c, s, r, m = intMat.wood, grain = 'y', parent = IG) {
  const g = rboxGeo(s[0], s[1], s[2], r, { step: 1, edge: 3 }).geo;
  if (grain === 'x') turnGrain(g);
  const b = iput(g, m, parent); b.position.set(...c); b.userData.keepNormals = true; return b;
}
const turnGrain = g => { const U = g.attributes.uv; for (let i = 0; i < U.count; i++) U.setXY(i, U.getY(i), U.getX(i)); return g; };
/* Pull the vertices of a part placed at its group's position (no rotation) inside a rounded corner: centre (cx, cz),
   radius R, in the quadrant on the (qx, qz) side of the centre. For cushions in the curved ends of the coaming. */
function clipCorner(group, cx, cz, R, qx, qz) {
  group.children.forEach(m => {
    if (!m.isMesh || m.geometry.userData.shared) return;
    const P = m.geometry.attributes.position, o = group.position;
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i) + o.x, z = P.getZ(i) + o.z, dx = x - cx, dz = z - cz, d = Math.hypot(dx, dz);
      if (dx*qx > 0 && dz*qz > 0 && d > R) { P.setX(i, cx + dx/d*R - o.x); P.setZ(i, cz + dz/d*R - o.z); }
    }
    P.needsUpdate = true;
  });
}
/* A row of books standing on y = 0, spines to +z, from x = 0 to len (saloon-port.jpg). */
function booksGeo(len, seed, hMin = .17, hMax = .25, depth = .15) {
  const r = rng(seed), pos = [], nor = [], col = [], idx = [], pal = ['#1d3766', '#8a1d1d', '#e6e0cf', '#2f5d3a', '#1b1b1b', '#c49a3a', '#6b2f5a', '#d6d0c2', '#3d6f8f', '#b5481f', '#efebe0', '#24527a', '#9c7b3c'];
  const pages = C('#e8e0cc');
  const box = (x0, x1, h, d, c) => {
    const F = [[[1, 0, 0], [[x1, 0, 0], [x1, 0, -d], [x1, h, -d], [x1, h, 0]]], [[-1, 0, 0], [[x0, 0, -d], [x0, 0, 0], [x0, h, 0], [x0, h, -d]]],
      [[0, 1, 0], [[x0, h, 0], [x1, h, 0], [x1, h, -d], [x0, h, -d]]], [[0, 0, 1], [[x0, 0, 0], [x1, 0, 0], [x1, h, 0], [x0, h, 0]]]];
    F.forEach(([n, q], f) => { const b = pos.length/3, cc = f === 2 ? pages : c; q.forEach(p => { pos.push(...p); nor.push(...n); col.push(cc.r, cc.g, cc.b); }); idx.push(b, b + 1, b + 2, b, b + 2, b + 3); });
  };
  let x = .004;
  while (x < len - .03) { const t = .016 + r()*.03, c = C(pal[Math.floor(r()*pal.length)]), k = .8 + r()*.35; box(x, x + t, hMin + r()*(hMax - hMin), depth*(.82 + r()*.18), new T.Color(c.r*k, c.g*k, c.b*k)); x += t + .0015; }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setIndex(idx); return g;
}
/* Chrome swivel reading light on a bulkhead (saloon-port.jpg, saloon-starboard.jpg), facing (nx, nz). */
function readingLight(c, nx, nz) {
  const g = holder(c, facing(nx, nz));
  iput(cached('rlBase', () => new T.CylinderGeometry(.028, .03, .014, 20).rotateX(Math.PI/2)), intMat.chrome, g).position.z = .007;
  const arm = iput(cached('rlArm', () => new T.SphereGeometry(.016, 14, 10)), intMat.chrome, g); arm.position.set(0, 0, .03);
  const head = iput(cached('rlHead', () => new T.CylinderGeometry(.02, .026, .07, 20, 1, true).rotateX(Math.PI/2)), intMat.chrome, g); head.position.set(0, -.012, .065); head.rotation.x = .5;
  const lens = iput(cached('rlLens', () => new T.CircleGeometry(.024, 18)), intMat.lamp, g); lens.position.set(0, -.03, .098); lens.rotation.x = .5;
  return g;
}

/* Height of the forward cabin floor: the sole, or the hull lining where that comes up through it. */
const foreFloor = (x, z) => footAt(x, z, INT.foreSole, INT.foreSole + .5) + .006;

/* ---------- Shell: sole, lining, ceiling, trunk sides, port lights and hatches ---------- */
(function shell() {
  const sole = SOLE;
  // saloon, galley and navigation sole, with the aft-cabin entry
  const xs = span(INT.head.aft, INT.wardrobe.fwd, 50);
  const bay = INT.steps.botX - .06;                              // aft of the ladder foot the engine bay is open between the two cabin walls
  igrid([bay, ...xs.filter(x => x > bay + .001)].map(x => { const h = hin(x, sole + .01); return [[x, sole, -h], [x, sole, 0], [x, sole, h]]; }), intMat.sole, soleUV);
  [[INT.aftCabin.wall, -1], [INT.head.inner, 1]].forEach(([w, s]) => igrid(span(INT.head.aft, bay, 8).map(x => [[x, sole, w], [x, sole, s*hin(x, sole + .01)]]), intMat.sole, soleUV));
  // the passage and the forward cabin floor, level with the saloon; at its edges the boards ride up on the hull where it closes in
  const v = INT.vBerth, W = INT.wardrobe, half = x => x < v.aft ? W.inner : lerp(v.floorHalf, v.noseHalf, clamp((x - v.aft)/(v.floorFwd - v.aft), 0, 1));
  igrid([...span(W.aft + .02, v.aft, 10), ...span(v.aft, v.floorFwd, 14).slice(1)].map(x => span(-half(x), half(x), 28).map(z => [x, foreFloor(x, z), z])), intMat.sole, soleUV);
  // lift-out floor boards in the saloon sole: thin dark joints and flush brass rings (saloon-port.jpg)
  const joint = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), p = iput(new T.PlaneGeometry(l, .004), intMat.dark); p.rotation.set(-Math.PI/2, 0, -Math.atan2(b[1] - a[1], b[0] - a[0])); p.position.set((a[0] + b[0])/2, sole + .0012, (a[1] + b[1])/2); };
  [[[4.45, -.06], [5.95, -.06]], [[4.45, .56], [5.95, .56]], [[4.45, -.06], [4.45, .56]], [[5.95, -.06], [5.95, .56]], [[5.2, -.06], [5.2, .56]], [[3.05, -.06], [3.95, -.06]], [[3.05, .56], [3.95, .56]], [[3.05, -.06], [3.05, .56]], [[3.95, -.06], [3.95, .56]]].forEach(([a, b]) => joint(a, b));
  [[4.6, .25], [5.8, .25], [3.2, .29]].forEach(([x, z]) => { const r = iput(cached('ring', () => new T.RingGeometry(.012, .018, 18).rotateX(-Math.PI/2)), intMat.brass); r.position.set(x, sole + .0015, z); });

  // hull lining from the sole up to the deck, both sides, the veneer running fore and aft
  const lx = span(.45, 8.86, 90);
  const linTop = x => Math.max(sheerY(x) - .03, deckLevel(x, hin(x, sheerY(x) - .04)) - .045);
  [1, -1].forEach(s => igrid(lx.map(x => { const a = Math.max(keelY(x) + .01, sole - .05), b = linTop(x); return span(0, 1, 30).map(t => { const y = lerp(a, b, t*t); return [x, y, s*hin(x, y)]; }); }), intMat.wood, UV.yx));

  // ceiling: coachroof, its raked front, side decks, and the cockpit seats and sole over the aft cabins
  const R0 = frontAt(0), cx = [...span(.45, 8.86, 180), ...span(R0.xt - .25, HO.fwd + .05, 40), ...[CP.fwd, footAft, sideAft].flatMap(e => [e - .0015, e + .0015])].sort((p, q) => p - q);
  const across = (x, w) => {
    const e = [Math.min(CP.footHalf, INT.head.inner, -INT.aftCabin.wall), CP.footHalf, cockpitHalf(x), Math.max(.01, roofHalf(x) - .03), Math.max(.01, houseHalf(x) - .03)].map(v => clamp(v, .006, w - .006)).sort((a, b) => a - b);
    const bp = [0, ...e.flatMap(v => [v - .0015, v + .0015]), w], out = [];
    for (let k = 0; k < bp.length - 1; k++) { const n = k % 2 ? 1 : 6; for (let i = 0; i < n; i++) out.push(lerp(bp[k], bp[k + 1], i/n)); }
    return [...out, w];
  };
  [1, -1].map(s => igrid(cx.map(x => { const w = hin(x, sheerY(x) - .04); return across(x, w).map(a => [x, intCeil(x, a), s*a]); }), intMat.headliner, null, G.ceiling)).forEach(m => {
    // between the roof's edge and the foot of the trunk sides the mahogany panelling closes the space, so the headliner stops there
    const P = m.geometry.attributes.position, I = m.geometry.index.array, keep = [];
    for (let i = 0; i < I.length; i += 3) { const t = [I[i], I[i + 1], I[i + 2]], x = (P.getX(t[0]) + P.getX(t[1]) + P.getX(t[2]))/3, a = Math.abs(P.getZ(t[0]) + P.getZ(t[1]) + P.getZ(t[2]))/3;
      if (!(x > CP.fwd + .002 && x < HO.topFwd - .1 && a > roofHalf(x) - .031 && a < houseHalf(x) - .031)) keep.push(...t); }
    m.geometry.setIndex(keep); });
  // the inside of the raked front is panelled in mahogany, the grain running across (forepeak.jpg)
  const aF = houseHalf(HO.fwd - HO.frontCorner) - .035;
  igrid(span(-aF, aF, 30).map(z => { const f = frontAt(Math.abs(z)); return span(0, 1, 10).map(t => { const x = lerp(f.xt, f.xb, t); return [x, intCeil(x, Math.abs(z)) - .004, z]; }); }), intMat.wood, UV.zx, G.ceiling);
  // mahogany battens fore and aft, closing in with the trunk (saloon-wide.jpg) and on under the foredeck (forepeak.jpg); they stop at the hatches
  const clearOf = (x, z) => !SPEC.hatches.some(([hx, hz, l, w]) => Math.abs(x - hx) < l/2 + .07 && Math.abs(z - hz) < w/2 + .07);
  const runs = (pts, ok) => { let run = []; const flush = () => { if (run.length > 2) rail(run, PROF.batten, intMat.trim, G.ceiling); run = []; }; pts.forEach(p => { if (ok(p)) run.push(p); else flush(); }); flush(); };
  [-.95, -.67, -.39, -.13, .13, .39, .67, .95].forEach(k => {
    runs(span(CP.fwd + .08, R0.xt, 140).map(x => { const z = k*(roofHalf(x) - .08); return [x, intCeil(x, Math.abs(z)) - .007, z]; }),
      ([x, , z]) => { const f = frontAt(Math.abs(z)); return clearOf(x, z) && (!f || x < f.xt - .03) && !(x > INT.forwardBulkhead - .03 && x < INT.wardrobe.fwd + .03 && Math.abs(z) > INT.wardrobe.inner); });
    if (Math.abs(k) < .7) runs(span(HO.fwd, INT.vBerth.fwd - .02, 40).map(x => { const z = k*1.35*(hin(x, sheerY(x) - .05) - .18); return [x, intCeil(x, Math.abs(z)) - .007, z]; }),
      ([x, , z]) => { const f = frontAt(Math.abs(z)); return (!f || x > f.xb + .03) && Math.abs(z) < hin(x, sheerY(x) - .05) - .12; });
  });

  // inside of the trunk sides, veneered, with the port lights
  // each panel line runs from the trunk's foot at xb up to where that line meets the roof, aft at toTopX(xb), as the moulding does
  const tx = span(CP.fwd - .06, HO.fwd - HO.frontCorner, 62);     // from just behind the step in the ceiling, so its raked aft edge leaves no gap
  [1, -1].forEach(s => igrid(tx.map(x => { const h = houseHalf(x); return [[x, deckLevel(x, h) - .05, s*(h - .03)], [toTopX(x), HO.roof - .045, s*(h*tumbleAt(x) - .03)]]; }), intMat.wood, UV.xy, G.ceiling));   // overhead: the cut views leave them out
  // port lights: a frame, the bright glass, and white curtains gathered on rods above and below (saloon-wide.jpg, heads.jpg)
  const [ww, wh] = HO.windowSize;
  const curtain = cached('curtain', () => { const n = 60, w = .17, f = t => .006*Math.sin(t*Math.PI*2*9) + .002*Math.sin(t*Math.PI*2*23); return gridGeo(span(0, 1, n).map(t => span(-.1, .1, 4).map(y => [(t - .5)*w, y, f(t)*(1 - .25*Math.abs(y)/.1)]))); });
  HO.windows.forEach(wx => [1, -1].forEach(s => {
    // the raked trunk: the wall at window height belongs to the panel line whose foot is a little forward of the window
    const y0 = deckLevel(wx, houseHalf(wx)) - .05, y1 = HO.roof - .045, f = (HO.windowY - y0)/(y1 - y0), xb = wx + f*(wx - toTopX(wx)), h = houseHalf(xb), z = s*(lerp(h, h*HO.tumble, f) - .042);
    const k = (houseHalf(xb + .05) - houseHalf(xb - .05))/.1, g = holder([wx, HO.windowY, z], facing(k, -s), G.ceiling);   // square to the trunk side where it curves in g.rotation.order = 'YXZ'; g.rotation.x = Math.atan2(h - h*HO.tumble, y1 - y0);
    iput(cached('winFrame', () => slabGeo(ww + .07, wh + .07, .012, .06, .003, [hole(ww, wh, .05)])), intMat.steel, g).position.z = .004;
    iput(cached('winGlass', () => new T.PlaneGeometry(ww, wh)), intMat.glass, g).position.z = -.002;
    [-1, 1].forEach(k => { const c = iput(curtain, intMat.curtain, g); c.position.set(k*(ww/2 - .06), 0, .03); });
    [-1, 1].forEach(k => { const r = iput(cached('rod', () => new T.CylinderGeometry(.0035, .0035, ww + .14, 8).rotateZ(Math.PI/2)), intMat.chrome, g); r.position.set(0, k*.1, .03); });
  }));
  // opening hatches overhead: the bright acrylic, the hatch's own frame, and a rounded mahogany trim ring (saloon-wide.jpg)
  SPEC.hatches.forEach(([x, z, l, w]) => {
    if (x > INT.vBerth.fwd) return;
    const g = holder([x, intCeil(x, Math.abs(z)) - .003, z], 0, G.ceiling), k = `${l}x${w}`;
    iput(cached('hg' + k, () => new T.PlaneGeometry(l - .05, w - .05).rotateX(Math.PI/2)), intMat.glass, g).position.y = .002;
    iput(cached('hf' + k, () => slabGeo(l - .01, w - .01, .012, .03, .002, [hole(l - .07, w - .07, .02)]).rotateX(-Math.PI/2)), intMat.grey, g).position.y = -.002;
    iput(cached('ht' + k, () => slabGeo(l + .13, w + .13, .03, .07, .009, [hole(l - .005, w - .005, .04)]).rotateX(-Math.PI/2)), intMat.trim, g).position.y = -.012;
    [-1, 1].forEach(q => { const hd = iput(cached('hh', () => meterUV(new T.BoxGeometry(.07, .02, .016))), intMat.black, g); hd.position.set(-l/2 + .05, -.012, q*w/4); });
  });
})();

/* ---------- Warm cabin lights, on only while the interior is open ---------- */
const intLights = [[5.15, 1.22, .05, 1.0], [4.4, 1.2, .3, .45], [3.4, 1.2, -.55, .6], [3.4, 1.2, .7, .5], [7.8, 1.02, 0, .75], [2.5, .98, .75, .3], [1.4, .72, -.7, .45], [2.65, 1.15, 0, .35]].map(([x, y, z, i], k) => {
  const l = new T.PointLight(0xffd6b0, i*1.15, 4.4, 2); l.position.set(x, y, z); IG.add(l);
  if (k === 0) { l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.camera.near = .04; l.shadow.camera.far = 5; l.shadow.bias = -.004; l.shadow.radius = 3; }   // the saloon lamp throws soft shadows under the table and between the cushions
  return l;
});
