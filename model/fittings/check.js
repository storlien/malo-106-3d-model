#!/usr/bin/env node
/* Sanity check of the fitting catalog: run `node model/fittings/check.js`.
   Fails on impossible numbers; prints every fitting's ports so they can be compared with a part in hand. */
const { FITTINGS } = require('./10-fit-data.js');

const BORE = { 25: [25.0, 26.2], 32: [32.0, 33.6] };   // a tube of that size must slide in, without much play
const errors = [], ids = new Set();
for (const f of FITTINGS) {
  const bad = msg => errors.push(`${f.id}: ${msg}`);
  if (ids.has(f.id)) bad('duplicate id'); ids.add(f.id);
  if (!/^\d{11,16}$/.test(f.listing)) bad('listing id looks wrong');
  const b = f.drawn.bore[0], [lo, hi] = BORE[f.size];
  if (b < lo || b > hi) bad(`bore ${b} is not for ${f.size} mm tube`);
  for (const [k, v] of Object.entries(f.drawn)) if (!Array.isArray(v) || typeof v[0] !== 'number' || !'LEM'.includes(v[1])) bad(`drawn.${k} must be [number, 'L'|'E'|'M']`);
  for (const p of f.ports) {
    if (Math.abs(Math.hypot(...p.dir) - 1) > 1e-9) bad(`port ${p.name} direction is not a unit vector`);
    if (!(p.c2e >= 0)) bad(`port ${p.name} c2e ${p.c2e}`);
    if (p.kind === 'socket' && !(p.depth > 5 && p.depth <= 2*p.c2e + 1e-9 || f.type === 'eyeEnd')) bad(`port ${p.name} depth ${p.depth.toFixed(1)} vs c2e ${p.c2e.toFixed(1)}`);
  }
}

const n = (v, w = 6) => v.toFixed(1).padStart(w);
console.log('id'.padEnd(22), 'size', 'family '.padEnd(8), 'ports: name c2e/depth (kind)'.padEnd(60), 'estimated');
for (const f of FITTINGS) console.log(f.id.padEnd(22), String(f.size).padEnd(4), f.family.padEnd(8),
  f.ports.map(p => `${p.name}${n(p.c2e, 5)}/${p.depth.toFixed(1)}${p.kind === 'socket' ? '' : ' ' + p.kind}`).join('  ').padEnd(60),
  f.estimated.join(','));
console.log(`\n${FITTINGS.length} fittings, ${FITTINGS.filter(f => f.estimated.length).length} with estimated values`);
if (errors.length) { console.error('\nERRORS\n' + errors.join('\n')); process.exit(1); }
