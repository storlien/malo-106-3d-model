/* ===== Beach party, part 1: the guests =====
   Unlocked by a cheat code (20-party-view.js). Each guest is a small jointed figure: one mesh for the body with her swimwear, one for
   the head, and two parts per limb that reach from hip or shoulder to where the foot or hand should be, so feet stay planted while
   the body moves. Own frame: y up from the floor, z the way she faces, x to her left. Nothing is built until the code is entered. */
const PARTY = (() => {
  const LOOKS = [['#d39a72', '#dcb566'], ['#c68a5e', '#4a2c1a'], ['#7d4c30', '#1d1512'], ['#dba684', '#94481f'], ['#b27547', '#2e1d14'], ['#cf9468', '#c08d3f'], ['#96603e', '#241812'], ['#d8a27c', '#5b3620'], ['#c98f63', '#e3c27c']];   // tanned skin, and hair
  const SUIT = ['#e0364f', '#16a3a8', '#f4c22b', '#1f3f9c', '#f5f2ea', '#ef7a3a', '#c9388b', '#2f8f57'];
  const LEG = [.42, .42], ARM = [.27, .245];

  // several geometries, each in its own colour, as one
  const fuse = list => {
    const pos = [], nor = [], col = [], idx = [];
    list.forEach(([g, hex]) => { const n = pos.length/3, c = C(hex), p = g.attributes.position; if (!g.attributes.normal) g.computeVertexNormals();
      pos.push(...p.array); nor.push(...g.attributes.normal.array); for (let i = 0; i < p.count; i++) col.push(c.r, c.g, c.b);
      if (g.index) for (const i of g.index.array) idx.push(i + n); else for (let i = 0; i < p.count; i++) idx.push(i + n); g.dispose(); });
    const o = new T.BufferGeometry(); o.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); o.setAttribute('color', new T.Float32BufferAttribute(col, 3)); o.setIndex(idx); return o;
  };
  const ball = (c, r, n = 16) => new T.SphereGeometry(1, n, Math.max(8, n*.7 | 0)).scale(...r).translate(...c);
  const lathe = (pts, n = 18) => new T.LatheGeometry(pts.map(([r, y]) => new T.Vector2(r, y)), n);

  // body sections from the hip joints up: height, half-width, depth in front, depth behind
  const BODY = [[-.115, .03, .03, .035], [-.09, .10, .065, .085], [-.045, .158, .088, .112], [0, .172, .094, .116], [.05, .164, .09, .104], [.12, .135, .083, .084], [.19, .115, .078, .074], [.26, .117, .080, .076], [.32, .130, .092, .082], [.375, .142, .116, .086], [.42, .150, .108, .088], [.47, .160, .086, .085], [.51, .158, .070, .074], [.54, .120, .056, .062], [.565, .062, .046, .050], [.59, .043, .042, .045]];
  const sec = [1, 2, 3].map(k => fair(BODY, k));
  const skinAt = (y, a, off = 0) => { const s = Math.sin(a), c = Math.cos(a), f = c > 0; return [(sec[0](y) + off)*Math.sign(s)*Math.pow(Math.abs(s), .9), y, ((f ? sec[1](y) : -sec[2](y)) + (f ? off : -off))*Math.pow(Math.abs(c), .9)]; };
  const wrap = (y0, y1, n, off) => gridGeo(Array.from({ length: n + 1 }, (_, i) => Array.from({ length: 33 }, (_, j) => { const a = -Math.PI + j/32*Math.PI*2, y = typeof y0 === 'function' ? lerp(y0(a), y1(a), i/n) : lerp(y0, y1, i/n); return skinAt(y, a, off); })));
  const strap = pts => new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => new V3(...p))), 14, .0042, 6);

  function body(o) {
    const parts = [[wrap(-.115, .59, 34, 0), o.skin]], side = a => Math.abs(Math.sin(a));
    parts.push([wrap(a => -.115 + .085*side(a)**4, a => .035 + .025*side(a), 12, .009), o.suit]);
    parts.push([wrap(a => .325 + .015*side(a), a => .432 - .045*side(a) - (Math.cos(a) < 0 ? .03 : 0), 6, .005), o.suit]);
    [1, -1].forEach(s => parts.push([strap([[s*.075, .42, .108], [s*.085, .49, .083], [s*.082, .545, .02], [s*.082, .52, -.062], [s*.075, .40, -.092]]), o.suit]));
    if (o.sarong) parts.push([lathe([[.180, .045], [.189, -.02], [.198, -.12], [.206, -.25]], 28).scale(1, 1, .82), o.sarong]);
    return fuse(parts);
  }
  function head(o, extra = []) {
    const parts = [...extra, [lathe([[.043, 0], [.038, .05], [.040, .10]]), o.skin]], y = .165, H = [.074, .108, .090], face = ball([0, 0, 0], [1, 1, 1], 30), p = face.attributes.position;
    for (let i = 0; i < p.count; i++) { const d = Math.max(0, -p.getY(i)), k = 1 - .30*d**1.5; p.setXYZ(i, p.getX(i)*H[0]*k, p.getY(i)*H[1], p.getZ(i)*H[2]*(p.getZ(i) < 0 ? 1 - .25*d : 1)); }
    face.translate(0, y, 0); face.computeVertexNormals(); parts.push([face, o.skin]);
    const hair = ball([0, 0, 0], [1, 1, 1], 40), q = hair.attributes.position;                       // drawn in under the face, full everywhere else
    for (let i = 0; i < q.count; i++) { const X = q.getX(i), Y = q.getY(i), Z = q.getZ(i), open = smooth((Z - .12)/.22)*smooth((.60 - Y)/.16), low = smooth((-.35 - Y)/.3), k = lerp(1.13, .86, Math.max(open, low*.9)); q.setXYZ(i, X*H[0]*k*1.02, Y*H[1]*k, Z*H[2]*k - .004); }
    hair.translate(0, y, 0); hair.computeVertexNormals(); parts.push([hair, o.hair]);
    if (o.style === 0) { parts.push([ball([0, y - .10, -.062], [.082, .165, .036], 18), o.hair]); [1, -1].forEach(s => parts.push([ball([s*.070, y - .075, -.012], [.017, .125, .034], 12), o.hair])); }
    if (o.style === 1) { parts.push([ball([0, y + .055, -.105], [.026, .026, .03], 12), o.hair]); parts.push([ball([0, y - .055, -.128], [.030, .125, .027], 14), o.hair]); }
    if (o.style === 2) parts.push([ball([0, y + .115, -.045], [.043, .038, .043], 14), o.hair]);
    if (o.style === 3) parts.push([ball([0, y - .045, -.040], [.086, .085, .062], 18), o.hair]);
    parts.push([ball([0, y - .012, .086], [.0085, .017, .0105], 12), o.skin], [ball([0, y - .052, .077], [.021, .0068, .008], 12), '#b8433f']);
    [1, -1].forEach(s => {
      parts.push([ball([s*.030, y + .036, .080], [.018, .0032, .006], 8), o.hair]);
      if (o.glasses) parts.push([ball([s*.031, y + .014, .080], [.026, .0195, .011], 14), '#15171b'], [new T.BoxGeometry(.004, .006, .085).translate(s*.074, y + .018, .040), '#15171b']);
      else parts.push([ball([s*.030, y + .014, .079], [.0145, .0078, .007], 12), '#fbfaf6'], [ball([s*.030, y + .014, .0845], [.0066, .0070, .003], 10), '#3a2417'], [ball([s*.030, y + .0215, .080], [.0165, .0026, .0075], 8), '#20140f']);
    });
    if (o.glasses) parts.push([new T.BoxGeometry(.018, .005, .005).translate(0, y + .02, .092), '#15171b']);
    if (o.hat) { parts.push([lathe([[.215, -.012], [.16, .004], [.094, .010], [.091, .060], [.070, .092], [0, .098]], 30).translate(0, y + .052, -.006), '#e3c58b'], [lathe([[.0955, .012], [.0945, .036]], 30).translate(0, y + .052, -.006), o.suit]); }
    return fuse(parts);
  }
  // limbs hang down from their joint
  const limb = (len, r) => { const n = r.length - 1; return lathe([[0, .9*r[0]], [r[0]*.72, r[0]*.62], ...r.map((v, i) => [v, -len*i/n]), [r[n]*.7, -len - r[n]*.65], [0, -len - r[n]*.95]].reverse(), 16); };
  let shared = null;
  const limbs = () => shared || (shared = {
    thigh: limb(LEG[0], [.074, .080, .077, .068, .058, .051]), shin: limb(LEG[1], [.049, .054, .056, .048, .037, .031]),
    upper: limb(ARM[0], [.041, .040, .037, .034, .032]),
    fore: (() => { const g = fuse([[limb(ARM[1], [.032, .033, .030, .025, .021]), '#ffffff'], [ball([0, -ARM[1] - .062, 0], [.017, .058, .030], 12), '#ffffff'], [ball([.0, -ARM[1] - .04, .03], [.010, .030, .011], 8), '#ffffff']]); g.deleteAttribute('color'); return g; })(),
    foot: (() => { const g = fuse([[ball([0, -.028, .055], [.036, .026, .108], 16), '#ffffff'], [ball([0, -.012, .0], [.034, .044, .042], 12), '#ffffff']]); g.deleteAttribute('color'); return g; })(),
  });

  const down = new V3(0, -1, 0), v1 = new V3(), v2 = new V3(), v3 = new V3(), kneePole = new V3(0, .6, 1);
  const reach = (a, b, A, B, la, lb, pole) => {                  // two-part limb from A towards B, bending towards the pole; returns where it ends
    const d = v1.subVectors(B, A), D = clamp(d.length(), .08, la + lb - .002); d.normalize();
    const c = (la*la - lb*lb + D*D)/(2*D), h = Math.sqrt(Math.max(0, la*la - c*c)), side = v2.copy(pole).addScaledVector(d, -pole.dot(d)).normalize();
    const mid = v3.copy(A).addScaledVector(d, c).addScaledVector(side, h), end = A.clone().addScaledVector(d, D);
    a.position.copy(A); a.quaternion.setFromUnitVectors(down, mid.clone().sub(A).normalize()); b.position.copy(mid); b.quaternion.setFromUnitVectors(down, end.clone().sub(mid).normalize()); return end;
  };

  // Poses: where the hips are, how the body and head turn, and where feet and hands go, at time t. x > 0 is her left (s = 1).
  const S = Math.sin, POSES = {
    dance: (t, g) => { const b = t*2*Math.PI*.9, up = .5 + .5*S(t*.31 + g.seed); return { hip: [.045*S(b/2), .882 + .010*S(b), 0], tilt: [.03*S(b), .16*S(b/2), -.09*S(b/2)], head: [.05*S(b), .2*S(b/4), .07*S(b/2)], foot: s => [s*.12, .06, s*.05],
      hand: s => up > .5 || s > 0 ? g.inside ? [s*(.43 + .03*S(b/2)), 1.40 + .10*S(b/2 + s), .20] : [s*(.37 + .05*S(b/2)), 1.70 + .07*S(b/2 + s), .10] : [s*.34, 1.12 + .06*S(b/2), .24] }; },
    wave: (t, g) => ({ hip: [.03 + .012*S(t*.9), .890, 0], tilt: [0, .05*S(t*.5), -.05], head: [-.04, .18*S(t*.4), .05*S(t*1.1)], foot: s => [s*.10, .06, s > 0 ? .06 : -.03], hand: s => s < 0 ? [-.34 + .11*S(t*5.2), 1.70 - .02*Math.abs(S(t*5.2)), .14] : [.235, .93, .03] }),
    chat: (t, g) => ({ hip: [.035*S(t*.45), .888, 0], tilt: [.012*S(t*1.3), .10*S(t*.4), -.05*S(t*.45)], head: [.04*S(t*1.7), .25*S(t*.6), .05*S(t*.9)], foot: s => [s*.10, .06, s*.04], hand: s => s > 0 ? [.17 + .03*S(t*.7), 1.17 + .025*S(t*1.1), .30] : [-.235, .93, .03] }),
    sit: (t, g) => ({ hip: [0, g.rise + .115, 0], tilt: [-.10 + .012*S(t*1.2), .09*S(t*.43), .03*S(t*.6)], head: [.05 + .04*S(t*.8), .32*S(t*.37), .06*S(t*.7)], foot: s => [s*.055, .06, g.reach + s*.05 + (s > 0 ? .03*Math.max(0, S(t*1.6)) : 0)], hand: s => g.drink && s > 0 ? [.19, g.rise + .38 + .05*S(t*.5), .27] : [s*.15, g.rise + .215, .24] }),
    read: (t, g) => ({ hip: [0, g.rise + .115, 0], tilt: [.47 + .012*S(t*1.1), .02*S(t*.4), 0], head: [.12 + .03*S(t*.7), .16*S(t*.45), .03*S(t*.6)], foot: s => [s*.11, .06, g.reach + (s > 0 ? .03*Math.max(0, S(t*1.6)) : 0)], hand: s => [s*.135, g.rise + .33 + .008*S(t*.9), .47] }),
    lie: (t, g) => ({ hip: [0, .12, 0], tilt: [-1.50 + .010*S(t*1.1), 0, 0], head: [.18 + .03*S(t*.5), .22*S(t*.33), 0], foot: s => g.curl ? [s*.10, .06, .34 + (s > 0 ? .02*S(t*.6) : .03)] : s > 0 ? [.09, .06, .44 + .03*S(t*.6)] : [-.09, .07, .82], toes: s => s > 0 || g.curl ? 0 : -1.25, hand: s => g.flat ? [s*.29, .05, .02] : s > 0 ? [.17, .10, -.78] : [-.06, .245 + .004*S(t*1.1), -.17] }),
    lounge: (t, g) => ({ hip: [0, .12, 0], tilt: [-.80 + .012*S(t*1.1), .03*S(t*.4), 0], head: [.38 + .04*S(t*.6), .35*S(t*.35), .05*S(t*.8)], foot: s => s > 0 ? [.09, .06, .46 + .04*S(t*.55)] : [-.09, .07, .82 + .01*S(t)], toes: s => s > 0 ? 0 : -1.2, hand: s => [s*.27, .04, -.40] }),
  };

  let n = 0;
  function guest(spot) {
    const i = n++, g = new T.Group(), st = new T.Group(), hd = new T.Group(), L = limbs(), [skin, hair] = LOOKS[(i*4)%LOOKS.length], inside = !!spot.inside;
    const look = { skin, hair, suit: SUIT[(i*3)%SUIT.length], style: i%4, glasses: !inside && i%3 !== 1, hat: !inside && i%4 === 3 && spot.pose !== 'lie', sarong: ['dance', 'chat', 'wave'].includes(spot.pose) && i%4 === 2 ? SUIT[(i*3 + 5)%SUIT.length] : null };
    const env = inside ? .35 : .6, paint = new T.MeshStandardMaterial({ vertexColors: true, roughness: .62, side: T.DoubleSide, envMapIntensity: env }), sm = new T.MeshStandardMaterial({ color: C(skin), roughness: .6, envMapIntensity: env });
    const part = k => { const m = put(g, L[k], sm); return m; };
    put(st, body(look), paint); hd.position.set(0, .575, 0); put(hd, head(look), paint); st.add(hd); g.add(st);
    const sides = [1, -1].map(s => ({ s, a: part('thigh'), b: part('shin'), f: part('foot'), u: part('upper'), l: part('fore') }));
    let glass = null;
    if (spot.drink) { glass = put(g, fuse([[lathe([[0, 0], [.024, 0], [.031, .085]]), i%2 ? '#f39a2d' : '#ef5a6f'], [new T.CylinderGeometry(.0025, .0025, .11, 6).translate(.012, .095, 0), '#ffffff'], [ball([-.027, .088, 0], [.018, .018, .004], 12), '#f7d34a']]), paint); }
    // an open magazine, held in both hands
    const mag = spot.pose === 'read' ? put(g, fuse([1, -1].flatMap(s => [[new T.BoxGeometry(.125, .004, .20).rotateZ(s*.22).translate(s*.061, 0, 0), '#d8314a'], [new T.BoxGeometry(.119, .004, .19).rotateZ(s*.22).translate(s*.060, .004, 0), '#f7f5ee'], [new T.BoxGeometry(.085, .002, .075).rotateZ(s*.22).translate(s*.060, .0075, -.035), '#3f8fb8']])), paint) : null;
    const face = spot.face*Math.PI/180; g.position.set(spot.x, spot.y, spot.z); g.rotation.y = Math.PI/2 - face; g.scale.setScalar(spot.size || .95 + (i*37%10)/10*.06); boat.updateMatrixWorld(true);
    const me = { seed: i*1.7, rise: spot.rise || .45, reach: spot.reach || .42, drink: spot.drink, flat: spot.flat, curl: spot.curl, inside }, e = new T.Euler(), p = new V3(), q = new V3(), pole = new V3();
    const pose = t => {
      const o = POSES[spot.pose](t + me.seed*3, me), tl = o.tilt;
      st.position.set(...o.hip); st.rotation.set(tl[0], tl[1], tl[2]); hd.rotation.set(...o.head); st.updateMatrix();
      sides.forEach(({ s, a, b, f, u, l }) => {
        const F = reach(a, b, p.set(s*.088, -.02, 0).applyMatrix4(st.matrix), q.set(...o.foot(s)), LEG[0], LEG[1], kneePole).clone();
        f.position.copy(F); f.rotation.set(o.toes ? o.toes(s) : 0, s*.12, 0);
        const H = q.set(...o.hand(s)), sh = p.set(s*.160, .495, 0).applyMatrix4(st.matrix), E = reach(u, l, sh, H, ARM[0], ARM[1], pole.set(s*.9, -.55, -.6));
        if (mag && s > 0) { mag.position.set(0, H.y + .045, H.z + .03); mag.rotation.x = -.95 + st.rotation.x*.3; }
        if (glass && s > 0) glass.position.copy(E).addScaledVector(v1.set(0, -1, 0).applyQuaternion(l.quaternion), .062).add(v2.set(0, -.03, .03));
      });
    };
    g.traverse(m => { m.receiveShadow = false; });          // the shadows are only drawn now and then, so moving bodies would carry stale ones
    pose(0); return { group: g, pose, inside };
  }

  /* Where they are, in the boat's frame. face: 0 = towards the bow, 90 = to starboard. */
  const outside = () => {
    const deck = (x, z, o) => ({ x, z, y: deckY(x, Math.abs(z)), ...o }), roof = (x, z, o) => ({ x, z, y: roofY(x, z) + .006, ...o });
    const edge = (x, s, o) => { const z = roofHalf(x) - .13, y = deckY(x, houseHalf(x) + .2); return { x, z: s*z, y, face: s*90, pose: 'sit', rise: roofY(x, z) - y, reach: houseHalf(x) + .20 - z, ...o }; };   // on the edge of the cabin roof, feet on the side deck
    const bench = (x, s, o) => ({ x, z: s*.60, y: CP.sole, face: -s*90, pose: 'sit', rise: CP.seat - CP.sole, reach: .42, ...o });
    return [
      deck(8.30, .62, { face: 25, pose: 'dance' }), deck(8.25, -.60, { face: -20, pose: 'dance' }), deck(9.05, -.28, { face: -35, pose: 'wave' }), deck(9.0, .34, { face: 70, pose: 'chat', drink: 1 }),
      roof(7.12, .52, { face: 60, pose: 'dance' }), roof(7.05, -.52, { face: -70, pose: 'dance' }), roof(6.55, .72, { face: 95, pose: 'wave' }), roof(6.5, -.70, { face: -60, pose: 'chat', drink: 1 }),
      roof(5.15, .60, { face: 0, pose: 'lounge' }), roof(5.15, -.60, { face: 0, pose: 'lie' }),
      edge(5.75, 1, { drink: 1 }), edge(5.80, -1), edge(4.35, 1), edge(4.40, -1, { drink: 1 }),
      deck(7.55, 1.09, { face: 80, pose: 'chat', drink: 1 }), deck(7.5, -1.10, { face: -90, pose: 'wave' }),
      bench(1.50, 1, { drink: 1 }), bench(2.0, 1), bench(1.42, -1), bench(1.92, -1, { drink: 1 }),
      ...[1, -1].map(s => ({ x: .36, z: s*.50, y: CP.sole, face: 0, pose: 'sit', rise: sheerY(.3) + SPEC.deck.toeRail.height - CP.benchBelowRail - CP.sole, reach: .36, drink: s > 0 })),
    ];
  };
  const below = () => {
    const y = INT.sole, ray = new T.Raycaster(), hits = [], inv = boat.matrixWorld.clone().invert(); boat.updateMatrixWorld(true); inv.copy(boat.matrixWorld).invert(); G.interior.traverse(m => { if (m.isMesh) hits.push(m); });
    const top = (x, z, from) => { ray.set(new V3(x, y + from, z).applyMatrix4(boat.matrixWorld), new V3(0, -1, 0).transformDirection(boat.matrixWorld)); const h = ray.intersectObjects(hits, false)[0]; return h ? h.point.clone().applyMatrix4(inv).y : y; };   // what is there to sit, stand or lie on
    const stand = (x, z, o) => ({ x, z, y: top(x, z, .3), inside: true, size: .95, ...o }), sit = (x, z, o) => ({ x, z, y, pose: 'sit', rise: top(x, z, .75) - y, inside: true, ...o }), lie = (x, z, from, o) => ({ x, z, y: top(x, z, from), inside: true, ...o });
    return [
      stand(4.36, .24, { face: 10, pose: 'dance' }), stand(5.98, .30, { face: 170, pose: 'dance' }), sit(5.05, .84, { face: -90, reach: .42, drink: 1 }), sit(5.55, .84, { face: -90, reach: .40 }),
      sit(4.88, -.90, { face: 90, reach: .40 }), sit(5.42, -.90, { face: 90, reach: .40, drink: 1 }), stand(3.32, -.42, { face: -60, pose: 'chat' }), sit(3.18, .98, { face: 0, reach: .42 }),
      { x: INT.head.toilet[0] + .04, z: INT.head.toilet[1], y: top(2.44, .60, .5), rise: INT.sole + INT.headLook.toiletBase + .40 - top(2.44, .60, .5), face: 0, pose: 'read', reach: .36, inside: true, size: .92 },     // on the closed toilet lid, leaning forward under the cockpit bench
      lie(7.92, -.42, .95, { face: 14, pose: 'lie', flat: true }), lie(7.86, .45, .95, { face: -14, pose: 'lie' }), lie(1.68, -.80, .9, { face: 167, pose: 'lie', flat: true, curl: true }),
    ];
  };
  const crowd = spots => { const g = new T.Group(), list = spots.map(guest); list.forEach(o => g.add(o.group)); boat.add(g); return { group: g, list }; };
  const free = c => { if (!c) return; const keep = new Set(shared ? Object.values(shared) : []); c.group.traverse(m => { if (!m.isMesh) return; if (!keep.has(m.geometry)) m.geometry.dispose(); m.material.dispose(); }); boat.remove(c.group); };
  return { outside: () => { n = 0; return crowd(outside()); }, below: () => { n = 40; return crowd(below()); }, free,
    kit: { fuse, ball, lathe, head, limbs, reach, LEG, ARM, kneePole } };          // the same building blocks, for the keelhauling crew
})();
