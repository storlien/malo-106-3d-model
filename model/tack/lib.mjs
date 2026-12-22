// Runs the page's own spec and geometry code in node, with a stand-in for the browser's drawing canvas, so the simulation gets exactly the page's boat.
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export function loadBoat() {
  const any = () => new Proxy(function () {}, { get: (_, k) => k === Symbol.toPrimitive ? () => 1 : k === 'width' || k === 'length' || String(k).startsWith('actual') ? 100 : k === 'data' ? new Uint8ClampedArray(4*4096*4096) : any(), set: () => true, apply: () => any(), construct: () => any() });
  const ctx = { console, Math, performance, setTimeout, document: any(), window: {}, navigator: {}, OVERLAYS: any(), Image: class {}, matchMedia: () => ({ matches: false }), innerWidth: 1200, innerHeight: 900, location: { hash: '' } }; ctx.self = ctx.globalThis = ctx;
  vm.createContext(ctx);
  const files = ['vendor/three.min.js', 'spec.js', ...['10-core', '20-hull', '30-deck', '40-canvas-rig', '43-genoa', '44-tack-engine', '47-tack-setup'].map(f => `js/${f}.js`)];
  const src = files.map(f => fs.readFileSync(path.join(root, f), 'utf-8')).join('\n;\n').replace('TG.topHalf', 'TG.topHalf');
  vm.runInContext(src + '\n;globalThis.OUT = { SPEC, RADAR, GENOA, RIG_WIRES, tackInputs, tackEngine, TK };', ctx);
  return ctx.OUT;
}
