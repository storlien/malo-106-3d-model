// Every radar position through a set of simulated tacks. Run: node tack/compute.mjs. Writes js/47-tack-results.js, which the page's comparison reads.
// Each tack starts to starboard; a tack the other way with the radar at az is the mirror image of this one with the radar at -az.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { Worker, isMainThread, parentPort } from 'node:worker_threads'; import { loadBoat } from './lib.mjs';
const file = fileURLToPath(import.meta.url), out = path.resolve(path.dirname(file), '../js/47-tack-results.js');
if (isMainThread) {
  const B = loadBoat(), RB = B.SPEC.rig.radarBeam, jobs = [], cases = [[7.5, -6], [7.5, -3], [7.5, -9], [5, -6], [10, -6]], az = RB.bearings.map(b => b[0]);
  for (const [aws, letGo] of cases) { jobs.push({ pos: 'none', az: 0, aws, letGo, cutter: false }, { pos: 'none', az: 0, aws, letGo, cutter: true }); for (const p of RB.positions) for (const a of az) jobs.push({ pos: p.id, az: a, aws, letGo, cutter: false }); }
  jobs.push({ pos: 'none', az: 0, aws: 7.5, letGo: -6, cutter: true, muRig: .06 }, { pos: 'none', az: 0, aws: 5, letGo: -6, cutter: true, muRig: .06 }, { pos: 'none', az: 0, aws: 7.5, letGo: 6, cutter: true });
  // the same tacks on a finer mesh, to see how far the answer depends on it; slow, so only the likely positions. They come first, as they take longest
  const fine = []; for (const letGo of [-6, -9]) { fine.push({ pos: 'none', az: 0, aws: 7.5, letGo, cutter: false, fine: 1 }); for (const p of RB.positions) for (const a of [-20, 0, 20]) fine.push({ pos: p.id, az: a, aws: 7.5, letGo, cutter: false, fine: 1 }); }
  jobs.unshift(...fine);
  const done = [], n = Math.min(12, jobs.length), t0 = Date.now(); let next = 0, busy = n;
  for (let i = 0; i < n; i++) { const w = new Worker(file), give = () => next < jobs.length ? w.postMessage(jobs[next++]) : (w.terminate(), --busy || finish());
    w.on('message', r => { done.push(r); if (done.length % 12 === 0) console.log(done.length, '/', jobs.length, Math.round((Date.now() - t0)/1000) + ' s'); give(); }); w.on('error', e => { console.error(e); process.exit(1); }); give(); }
  function finish() { done.sort((a, b) => JSON.stringify(a) < JSON.stringify(b) ? -1 : 1); fs.writeFileSync(out, '/* Made by tack/compute.mjs: do not edit. Each row is one simulated tack. */\nconst TACK_RESULTS = ' + JSON.stringify(done).replaceAll('},{"pos"', '},\n{"pos"') + ';\n'); console.log('wrote', done.length, 'tacks'); }
} else {
  const B = loadBoat(), RB = B.SPEC.rig.radarBeam, r = (x, d = 2) => +x.toFixed(d), mesh = [B.TK.nu, B.TK.nv];
  parentPort.on('message', j => {
    const s = B.RADAR.seat(j.az), plate = RB.positions.find(q => q.id === j.pos)?.plate ?? B.RADAR.y0, radar = j.pos === 'none' ? null : { x: s.x, y: plate + B.SPEC.rig.radar.height/2, z: s.z };
    B.TK.nu = j.fine ? 26 : mesh[0]; B.TK.nv = j.fine ? 60 : mesh[1];
    const I = B.tackInputs({ radar, cutter: j.cutter, aws: j.aws }); I.set = { ...I.set, letGo: j.letGo, ...(j.fine ? { sub: 28 } : {}), ...(j.muRig ? { muRig: j.muRig } : {}) }; const E = B.tackEngine(I); while (E.t < E.end) E.step();
    const R = E.result(), q = R.stat.radar;
    parentPort.postMessage({ ...j, passed: r(R.passed), clear: r(R.clear), over: r(R.over), off: r(R.off), peak: Math.round(q.peak), time: r(q.time), work: Math.round(q.work), wear: r(R.wear, 1), leech: r(q.leech), under: r(q.under), uMin: r(q.uMin), uMax: r(q.uMax), cut: Math.round(R.stat.cutter.peak), shroud: Math.round(R.stat.shroud.peak) });
  });
}
