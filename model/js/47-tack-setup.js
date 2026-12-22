/* What the tack simulation needs to know about the boat: the sail as cut, the rig it can meet, the sheets' blocks, and the radar. */
const TK = RG.genoa.tack;
function tackInputs({ radar, cutter = true, from = 1, aws = 7.5 }) {     // radar: { x, y, z } of the radome's centre, or null; from: the side the sail starts on, 1 = starboard
  const { nu, nv, ropeN } = TK, pts = [], thin = .022, K = { radar: 0, cutter: 1, mast: 2, spreader: 3, shroud: 4 }, mx = RG.mastX, foot = roofY(mx, 0);
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) pts.push(...GENOA.pt(i/nu, j/nv));
  const wires = RIG_WIRES.filter(w => w.name.includes('shroud') || (cutter && w.name === 'cutter stay')).map(w => ({ a: w.a, b: w.b, r: thin + w.r, kind: w.name === 'cutter stay' ? K.cutter : K.shroud }));
  [.035, -.035].forEach(d => wires.push({ a: [mx + d, foot, 0], b: [mx + d, RG.mastTop, 0], r: RG.mastSize[1]/2 + .012, kind: K.mast }));                // the oval mast as two round ones
  const bars = RG.spreaders.flatMap(([y, l]) => [1, -1].map(s => ({ a: [mx, y, s*.06], b: [mx, y, s*(l + .01)], r: RG.spreaderBlade.tipChord/2 + .012, kind: K.spreader })));
  const D = RG.radar, z = radar ? radar.z*from : 0; let dome = null;
  if (radar) { dome = { x: radar.x, y: radar.y, z, r: D.diameter/2, h: D.height }; const y = radar.y - D.height/2 - .05; bars.push({ a: [mx + (radar.x - mx)*.3, y, z*.3], b: [mx + (radar.x - mx)*.95, y, z*.95], r: .075, kind: K.radar }); }
  const c = GENOA.pt(1, 0), bx = GENOA.clew[0] - .72, bz = halfB(bx) - .11, block = [bx, deckY(bx, bz) + .08, bz], C = cutterEnds(), fx = cutter ? lerp(C.deck[0], C.mast[0], (2.1 - C.deck[1])/(C.mast[1] - C.deck[1])) + .3 : mx + .5, sz = halfB(mx) - .02;
  return { nu, nv, ropeN, pts, wires, bars, dome, block, home: c, sheetLen: Math.hypot(c[0] - bx, c[1] - block[1], c[2] - bz) - .18, leech: Math.hypot(...GENOA.pt(1, 1).map((q, i) => q - c[i])),
    lazy: [[mx - .7, 2.1, sz + .14], [mx + .95, 2.0, sz + .02], [Math.max(fx, mx + .95), 2.0, .3], [Math.max(fx, mx + .95), 2.0, -.3], [mx + .95, 1.9, -sz - .02], [mx - .7, 1.75, -sz - .14]],   // the new sheet leads outside the shrouds and round the front
    deck: deckY(8, .5) + .03, roof: HO.roof + .06, passX: fx, aws, set: TK.set };
}
