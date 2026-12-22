/* ===== Keelhauling =====
   Behind its own cheat code: two sailors on each side deck haul a rope that runs under the hull, and with it the man tied to its middle.
   Played for laughs, nobody is hurt. All positions are worked out from the hull's own section at station X, in the boat's frame. */
function keelhaulCrew() {
  const { fuse, ball, lathe, head, limbs, reach, LEG, ARM, kneePole } = PARTY.kit, S = Math.sin, X = 7.12, SEA = SPEC.hull.floatSink, group = new T.Group(), LB = limbs(), mats = [];
  const flat = hex => { const m = new T.MeshStandardMaterial({ color: C(hex), roughness: .7, envMapIntensity: .6 }); mats.push(m); return m; };
  const paint = new T.MeshStandardMaterial({ vertexColors: true, roughness: .7, side: T.DoubleSide, envMapIntensity: .6 }), hemp = flat('#c9a96a'), foam = new T.MeshStandardMaterial({ color: C('#e9f6f8'), roughness: .2, transparent: true, opacity: .75 }); mats.push(paint, foam);

  /* ---------- The men ---------- */
  const BODY = [[-.115, .03, .03, .035], [-.09, .10, .07, .085], [-.045, .152, .096, .108], [0, .164, .100, .106], [.05, .163, .102, .098], [.12, .157, .104, .092], [.19, .156, .102, .090], [.26, .162, .103, .092], [.32, .171, .108, .095], [.375, .181, .110, .098], [.42, .188, .106, .098], [.47, .188, .092, .092], [.51, .174, .073, .078], [.54, .128, .060, .066], [.565, .070, .052, .055], [.59, .049, .047, .050]];
  const sec = [1, 2, 3].map(k => fair(BODY, k));
  const wrap = (y0, y1, n, off) => gridGeo(Array.from({ length: n + 1 }, (_, i) => Array.from({ length: 33 }, (_, j) => { const a = -Math.PI + j/32*Math.PI*2, y = lerp(y0, y1, i/n), s = Math.sin(a), c = Math.cos(a); return [(sec[0](y) + off)*Math.sign(s)*Math.abs(s)**.9, y, Math.sign(c)*((c > 0 ? sec[1](y) : sec[2](y)) + off)*Math.abs(c)**.9]; })));
  function man(o) {
    const g = new T.Group(), st = new T.Group(), hd = new T.Group(), skin = flat(o.skin), cloth = flat(o.trousers), sleeve = o.shirt ? flat(o.shirt[0]) : skin, y = .165, body = [[wrap(-.115, .59, 34, 0), o.skin], [wrap(-.115, .02, 10, .010), o.trousers], [wrap(0, .055, 4, .017), o.sash]], hat = [];
    if (o.shirt) for (let i = 0; i < 11; i++) body.push([wrap(.045 + i*.046, .045 + (i + 1)*.046, 3, .009), o.shirt[i%o.shirt.length]]);
    if (o.beard) hat.push([ball([0, y - .078, .040], [.058, .052, .048], 16), o.hair], [ball([0, y - .036, .080], [.032, .0085, .012], 12), o.hair]);
    if (o.scarf) hat.push([new T.SphereGeometry(1, 26, 12, 0, Math.PI*2, 0, 1.38).scale(.090, .128, .110).rotateX(-.22).translate(0, y + .008, -.006), o.scarf], [ball([.03, y + .02, -.112], [.020, .016, .016], 10), o.scarf], [ball([.045, y - .035, -.118], [.014, .050, .008], 10), o.scarf]);
    if (o.tricorn) { const rim = (r, up) => Array.from({ length: 49 }, (_, i) => { const a = i/48*Math.PI*2, k = .5 - .5*Math.cos(3*a); return [r*(1.12 - .20*k)*S(a), y + .050 + up*k, r*(1.12 - .20*k)*Math.cos(a)]; });
      hat.push([gridGeo([rim(.082, 0), rim(.125, .012), rim(.165, .085)]), '#1b1a1e'], [gridGeo([rim(.164, .083), rim(.170, .094)]), '#d9b04a'], [new T.SphereGeometry(1, 24, 10, 0, Math.PI*2, 0, Math.PI/2).scale(.093, .085, .108).translate(0, y + .045, -.004), '#1b1a1e']); }
    if (o.patch) hat.push([ball([.030, y + .014, .083], [.021, .018, .009], 12), '#111111'], [new T.TorusGeometry(.0925, .003, 6, 40).rotateX(Math.PI/2 - .12).rotateZ(.22).translate(0, y + .024, -.002), '#111111']);
    put(st, fuse(body), paint); hd.position.set(0, .578, 0); put(hd, head({ skin: o.skin, hair: o.hair, style: 9 }, hat), paint); st.add(hd); g.add(st);
    const part = (k, m, w) => { const q = put(g, LB[k], m); q.scale.set(w, 1, w); return q; };
    const sides = [1, -1].map(s => ({ s, a: part('thigh', cloth, 1.08), b: part('shin', cloth, 1.22), f: part('foot', skin, 1.12), u: part('upper', sleeve, 1.38), l: part('fore', skin, 1.28) }));
    g.traverse(m => { m.receiveShadow = false; }); group.add(g);
    const p = new V3(), q = new V3(), pole = new V3();
    // hip, tilt and head as in the guests; feet and hands in the man's own frame
    const pose = (hip, tilt, look, foot, hand) => {
      st.position.set(...hip); st.rotation.set(...tilt); hd.rotation.set(...look); st.updateMatrix();
      sides.forEach(({ s, a, b, f, u, l }) => {
        f.position.copy(reach(a, b, p.set(s*.092, -.02, 0).applyMatrix4(st.matrix), q.set(...foot(s)), LEG[0], LEG[1], kneePole)); f.rotation.set(0, s*.2, 0);
        reach(u, l, p.set(s*.186, .485, 0).applyMatrix4(st.matrix), q.set(...hand(s)), ARM[0], ARM[1], pole.set(s*.9, -.7, -.3));
      });
    };
    return { g, st, hd, pose };
  }

  /* ---------- The way round the hull, from starboard to port: [z, y] ---------- */
  const half = []; for (let i = 0; i <= 60; i++) { const [z, y] = sectionPt(X, i/60); half.push([z, y]); }
  const skinLine = [...half.slice().reverse(), ...half.slice(1).map(([z, y]) => [-z, y])];
  const REST = .12, OFF = .34;                                      // his waist hangs here at the surface, and he keeps this far off the hull
  let way = skinLine.map((p, i) => { const a = skinLine[Math.max(0, i - 1)], b = skinLine[Math.min(skinLine.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [p[0] - (b[1] - a[1])/l*OFF, p[1] + (b[0] - a[0])/l*OFF]; }).filter(p => p[1] <= REST + .02);
  if (way.length && Math.abs(way[0][0]) < hullHalf(X, REST)) throw new Error('keelhaul path inside the hull');
  for (let k = 0; k < 30; k++) way = way.map((p, i) => !i || i === way.length - 1 ? p : [(way[i - 1][0] + 2*p[0] + way[i + 1][0])/4, (way[i - 1][1] + 2*p[1] + way[i + 1][1])/4]);
  way = way.map(([z, y]) => [z + Math.sign(z)*Math.min(.16, Math.max(0, halfB(X) + .02 - Math.abs(z)))*smooth((y + .55)/.55), y]);              // further out near the surface, where the topsides flare
  const run = [0]; for (let i = 1; i < way.length; i++) run.push(run[i - 1] + Math.hypot(way[i][0] - way[i - 1][0], way[i][1] - way[i - 1][1]));
  const along = u => { const d = clamp(u, 0, 1)*run[run.length - 1]; let i = 1; while (i < run.length - 1 && run[i] < d) i++; const f = (d - run[i - 1])/(run[i] - run[i - 1] || 1); return [lerp(way[i - 1][0], way[i][0], f), lerp(way[i - 1][1], way[i][1], f)]; };

  /* ---------- The rope: over the lifelines, tight round the hull and through his waist ---------- */
  const deck = deckY(X, 1), RAIL = [halfB(X) + .06, deck + .68], IN = [.80, deck + 1.02], TAIL = [.66, roofY(X, .66) + .03];
  const hullPts = skinLine.filter(p => p[1] < sheerY(X) - .02).map(p => [p[0]*1.012, p[1] - .012]).concat([1, -1].map(s => [s*(halfB(X) + .035), sheerY(X) + .06]));
  const cross = (o, a, b) => (a[0] - o[0])*(b[1] - o[1]) - (a[1] - o[1])*(b[0] - o[0]);
  const taut = waist => { const h = []; [...hullPts, waist, RAIL, [-RAIL[0], RAIL[1]]].sort((a, b) => a[0] - b[0] || a[1] - b[1]).forEach(p => { while (h.length > 1 && cross(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop(); h.push(p); }); return h; };   // the shortest way under everything
  class Line extends T.Curve { constructor(p) { super(); this.p = p; this.d = [0]; for (let i = 1; i < p.length; i++) this.d.push(this.d[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); }
    getPoint(u, o = new V3()) { const D = clamp(u, 0, 1)*this.d[this.d.length - 1]; let i = 1; while (i < this.d.length - 1 && this.d[i] < D) i++; const f = (D - this.d[i - 1])/(this.d[i] - this.d[i - 1] || 1); return o.set(X, lerp(this.p[i - 1][1], this.p[i][1], f), lerp(this.p[i - 1][0], this.p[i][0], f)); }
    getPointAt(u, o) { return this.getPoint(u, o); } getTangentAt(u, o = new V3()) { return o.copy(this.getPoint(Math.min(1, u + .004))).sub(this.getPoint(Math.max(0, u - .004))).normalize(); } }
  const ropeGeo = waist => new T.TubeGeometry(new Line([[-TAIL[0], TAIL[1]], [-IN[0], IN[1]], ...taut(waist), IN, TAIL]), 150, .013, 6);
  const rope = put(group, ropeGeo(along(0)), hemp); rope.frustumCulled = false; rope.receiveShadow = false;
  [1, -1].forEach(s => [0, 1, 2].forEach(k => { const c = put(group, new T.TorusGeometry(.13 - k*.012, .014, 6, 26), hemp); c.rotation.x = Math.PI/2; c.position.set(X + .02*k, TAIL[1] - .012 + k*.024, s*.60); }));      // the slack, coiled on the coachroof

  /* ---------- Who is who ---------- */
  const crew = [
    { side: 1, dx: -.40, skin: '#c98f63', hair: '#2b1b12', trousers: '#3b3a45', sash: '#b3272d', shirt: ['#f3efe4', '#27407c'], scarf: '#b3272d', beard: 1 },
    { side: 1, dx: .40, skin: '#a86e48', hair: '#17110e', trousers: '#6a5136', sash: '#d9a52c', shirt: ['#ece5d2'], tricorn: 1, beard: 1 },
    { side: -1, dx: -.40, skin: '#d8a27c', hair: '#a4541f', trousers: '#2f4a3a', sash: '#27407c', shirt: ['#f3efe4', '#a5282c'], scarf: '#2b5f8a', beard: 1, patch: 1 },
    { side: -1, dx: .40, skin: '#7d4c30', hair: '#15100d', trousers: '#54483c', sash: '#b3272d', shirt: null, scarf: '#d9a52c' },
  ].map((o, i) => { const m = man(o), z = o.side*.99; m.g.position.set(X + o.dx, deckY(X + o.dx, .99), z); m.g.rotation.y = (o.side > 0 ? 0 : Math.PI) - o.side*Math.sign(o.dx)*.45; m.g.updateMatrix(); m.inv = m.g.matrix.clone().invert(); m.o = o; m.i = i; return m; });
  const victim = man({ skin: '#e0ab86', hair: '#8a4a22', trousers: '#8b7d5e', sash: '#c9a96a', shirt: ['#f5f1e6', '#d8762e'] }); victim.g.matrixAutoUpdate = false;

  /* ---------- Spray and bubbles ---------- */
  const dropGeo = new T.SphereGeometry(1, 8, 6), drops = Array.from({ length: 46 }, () => { const m = put(group, dropGeo, foam, false); m.visible = false; m.receiveShadow = false; return { m, v: new V3(), life: 0, up: false }; }); let turn = 0;
  const drop = (at, v, r, life, up) => { const d = drops[turn++%drops.length]; d.m.position.copy(at); d.m.scale.setScalar(r); d.v.copy(v); d.life = life; d.up = up; d.m.visible = true; };
  const ring = put(group, new T.TorusGeometry(1, .035, 6, 40), foam, false); ring.rotation.x = Math.PI/2; ring.receiveShadow = false; ring.visible = false; let ringT = 9;

  /* ---------- One round: a breather to starboard, under to port, a breather there, and back ---------- */
  const HANG = 3, PULL = 5.5, ROUND = 2*(HANG + PULL), v = new V3(), w = new V3(), B = new T.Matrix4(), up = new V3(), out = new V3(), left = new V3(); let wet = 0, last = false, spit = 0;
  const rnd = () => Math.random() - .5;
  function pose(t, dt) {
    const c = t%ROUND, going = c < HANG + PULL ? 1 : -1, c1 = c%(HANG + PULL), f = clamp((c1 - HANG)/PULL, 0, 1), pulling = f > 0 && f < 1, e = f*f*(3 - 2*f), u = going > 0 ? e : 1 - e, P = along(u), A0 = along(u - .01), A1 = along(u + .01);
    // he turns round halfway, on his back under the keel, so that he comes up head first on both sides
    const l = Math.hypot(A1[0] - A0[0], A1[1] - A0[1]), tz = (A1[0] - A0[0])/l, ty = (A1[1] - A0[1])/l, roll = Math.PI*(1 - smooth((u - .30)/.40)), rest = Math.max(smooth(1 - u/.16), smooth(1 - (1 - u)/.16));
    up.set(S(roll), Math.cos(roll)*ty, Math.cos(roll)*tz).lerp(v.set(.24, 1, Math.sign(P[0])*.13), rest*.9).normalize(); out.set(0, -Math.abs(tz), P[0] > 0 ? Math.abs(ty) : -Math.abs(ty)); out.addScaledVector(up, -out.dot(up)).normalize(); left.crossVectors(up, out);
    B.makeBasis(left, up, out); victim.g.matrix.copy(B).setPosition(v.set(X, P[1], P[0]).addScaledVector(up, -.93)); victim.g.matrixWorldNeedsUpdate = true;
    const k = pulling ? 1 : .45, under = P[1] < SEA - .55;
    victim.pose([0, .90, 0], [.10*S(t*3.1)*k, .12*S(t*2.3), .10*S(t*2.7)], [under ? .1 : -.12 + .05*S(t*9), under ? .35*S(t*4) : .55*S(t*6.5)*(c1 < 1.6 ? 1 : .3), .1*S(t*3)],
      s => [s*.12, .10 + .07*Math.max(0, S(t*7*k + s*1.6)), .10*S(t*7*k + s*1.6)], s => pulling ? [s*(.42 + .10*S(t*5 + s)), 1.60 + .14*S(t*6.3 + s*1.3), .14 + .12*S(t*4.4 + s)] : [s*(.50 + .06*S(t*8)), 1.60 + .12*S(t*8 + s*1.2), .16]);

    rope.geometry.dispose(); rope.geometry = ropeGeo(P);
    // the side he is coming to hauls hand over hand, the other side pays out
    crew.forEach(m => {
      const s0 = m.o.side, toUs = going > 0 ? s0 < 0 : s0 > 0, work = pulling ? (toUs ? 1 : -.55) : 0, ph = t*3.6 + m.i*1.1, lean = work > 0 ? .5 + .5*S(ph*2) : 0, sway = .02*S(t*1.3 + m.i);
      const grip = s => { const a = pulling ? (ph*(work > 0 ? 1 : -.6) + (s > 0 ? Math.PI : 0))/(Math.PI*2) : (s > 0 ? .3 : .62), q = a - Math.floor(a), hold = q < .6, r = hold ? q/.6 : 1 - (q - .6)/.4, z = lerp(RAIL[0] - .10, IN[0] + .06, r), y = lerp(RAIL[1], IN[1], (RAIL[0] - z)/(RAIL[0] - IN[0])) + (hold ? 0 : .09*S(Math.PI*(q - .6)/.4)); w.set(X, y, s0*z).applyMatrix4(m.inv); return [w.x, w.y, w.z]; };
      m.pose([sway, .845 - .035*lean, -.05 - .10*lean], [work > 0 ? .10 - .30*lean : .10, -.10*sway, sway], [.12 + (pulling ? .05*S(ph) : 0), .25*S(t*.7 + m.i*2)*(pulling ? .4 : 1), 0], s => [s*.15, .06, s*Math.sign(m.o.dx)*s0*-.12], grip);
    });

    if (!dt) return;
    const head = v.set(X, P[1], P[0]).addScaledVector(up, .72).clone(), wasUnder = last; last = head.y < SEA;
    if (last !== wasUnder) { ring.position.set(X, SEA + .015, head.z); ringT = 0; for (let i = 0; i < 20; i++) drop(w.set(X + rnd()*.4, SEA + .03, head.z + rnd()*.3), left.set(rnd()*2.2, 1.4 + Math.random()*1.8, rnd()*2.2), .012 + Math.random()*.018, 1.2, false); }
    wet += dt; if (last && wet > .09) { wet = 0; drop(w.copy(head).add(left.set(rnd()*.15, .05, rnd()*.15)), left.set(rnd()*.2, .55 + Math.random()*.3, rnd()*.2), .010 + Math.random()*.02, 3, true); }
    spit += dt; if (!last && !pulling && c1 > .5 && c1 < 1.5 && spit > .035) { spit = 0; drop(w.copy(head).addScaledVector(out, .10), left.copy(out).multiplyScalar(1.5 + Math.random()*.4).add(new V3(rnd()*.25, 1.1, 0)), .009, .9, false); }          // spits out a mouthful of sea
    drops.forEach(d => { if (d.life <= 0) return; d.life -= dt; if (!d.up) d.v.y -= 9.81*dt*.6; d.m.position.addScaledVector(d.v, dt); if (d.life <= 0 || (d.up ? d.m.position.y > SEA : d.m.position.y < SEA)) { d.life = 0; d.m.visible = false; } });
    ringT += dt; ring.visible = ringT < 1.3; if (ring.visible) ring.scale.set(.2 + ringT*.55, .2 + ringT*.55, .5*(1 - ringT/1.3));
  }
  boat.add(group); pose(0, 0);
  return { group, x: X, pose, free() { const keep = new Set(Object.values(LB)); group.traverse(m => { if (m.isMesh && !keep.has(m.geometry)) m.geometry.dispose(); }); mats.forEach(m => m.dispose()); boat.remove(group); } };
}
