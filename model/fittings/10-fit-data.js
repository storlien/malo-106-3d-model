/* ===== Fittings, part 1: catalog =====
   316 stainless tube fittings for 25 and 32 mm tube that are sold on AliExpress, one entry per listing and size,
   because sellers' drawings of the "same" part differ by several millimetres. Read from the sellers' dimension
   drawings in December 2026; research/fittings-dimensions.md has the tables and research/fittings-notes.md the raw readings.

   Units are MILLIMETRES here (as drawn); fitPorts() and the builders convert to metres.
   Source tags on drawn values:
     [L] read off the listing's drawing      [E] estimate (no drawing, or a value the drawing does not show)
     [M] measured on a part in hand: replace [L]/[E] with [M] and the date as parts arrive.

   Every entry keeps the seller's numbers in `drawn`. Ports, where tubes go in, are worked out from them by the
   rules in FIT_RULES below, so a corrected drawn value carries through to every tube length.

   Local frame of a fitting (before it is placed):
     junctions (elbows, tees, crosses, corners): origin where the tube axes meet; the run lies along x,
       the branch points to +y, a third direction (3D 4-way, corner) to +z.
     bases: origin where the socket axis meets the underside of the plate; plate in the x-z plane, y up,
       an angled socket leans towards +x.
     inline parts (couplers, swivels, end caps, jaw slides): the tube axis is x, origin at the middle (end cap: at the mouth).

   A port: { name, at: where its axis starts (usually the origin), dir: unit vector out of the fitting, c2e: from `at` to the socket mouth along dir,
             depth: how far the tube goes in from the mouth, kind: 'socket' | 'through' | 'clamp' | 'tab' }.
     socket   a tube end goes in and stops `depth` past the mouth. Tube cut length between two fittings
              = distance between their origins along the tube - (c2e - depth) at each end.
     through  the bore is open: one continuous tube can pass right through (tee runs, saddle bases, brackets).
     clamp    clamps round a tube anywhere along it (jaw slide).
     tab      a pinned eye or jaw for a strap, cap or another tab, not a tube. */

/* Wall/outside sizes the drawings rarely show [E], from the drawn outside diameters of the swivels and couplers. */
const FIT_OD = {
  cast: { 25: 32.0, 32: 39.0 },       // [E] swivels drawn 31.6-32 / 38.6-39 on 25.5-25.9 / 32.5-32.8 bores
  split: { 25: 34.0, 32: 41.0 },      // [E] split clamp bodies are a little fatter than the sockets
  pressed: { 25: 28.0, 32: 35.0 },    // [L] 1005009812026643
  plate: { 25: 5.0, 32: 6.0 },        // [L] 5.0 on ZB1805/ZB1807-25; 32 [E]
};

/* How ports are worked out from drawn sizes. Each rule is one line so it can be checked against a part in hand.
   R = outside radius of the socket (FIT_OD / 2), r = bore / 2. */
const FIT_RULES = {
  elbow: 'c2e = overall leg (outside corner to mouth) - R; depth = c2e - r (the tube stops against the other bore)',
  tee: 'run c2e = run / 2, through; branch c2e = height - R, depth = c2e - r (stops on the run tube)',
  tee60: 'run c2e = run / 2, through; branch at 60° to the run: width = R + c2e·sin60 + R·cos60, so c2e = (width - 1.5R)/sin60; depth = c2e - r/sin60',
  cross: 'c2e = across / 2 on every arm; depth = c2e - r (four tube ends meet at the middle)',
  fourway3d: 'run c2e = across / 2, through; up c2e = height - R; side arm = up arm [E]; depth = c2e - r',
  corner: 'c2e = height (or drawn leg) - R on all three legs; depth = c2e - r',
  coupler: 'c2e = length / 2; depth = c2e (the two tubes meet in the middle)',
  base: 'axis crosses the plate top at the plate centre [E]; mouth centre height yc = H - R·cos(a), c2e = yc / sin(a) from the plate underside; the tube stops where its lowest rim touches the plate: depth = c2e - (t + r·cos(a)) / sin(a)',
};

/* Entry helpers: write the drawn numbers once, the kind of part says how they become ports. */
const fitSrc = (listing, variant) => ({ listing, variant });
const FITTINGS = [];
function fitAdd(e) { FITTINGS.push(e); return e; }

/* ---------- cast junctions ---------- */
// elbows 90°: drawn = { leg: outside corner to mouth, bore, sock: socket length as drawn }
fitAdd({ id: 'elbow90-25-luban', type: 'elbow', angle: 90, size: 25, family: 'cast', ...fitSrc('1005002655014492', 'L for 25mm tube'),
  drawn: { leg: [48, 'L'], bore: [25.8, 'L'], sock: [18, 'L'] }, fix: '2 x M6 grub per leg' });
fitAdd({ id: 'elbow90-25-cast51', type: 'elbow', angle: 90, size: 25, family: 'cast', ...fitSrc('1005008450835978', '25mm'),
  drawn: { leg: [51, 'L'], bore: [25.5, 'L'] }, fix: '1 grub per leg' });
fitAdd({ id: 'elbow90-32-luban', type: 'elbow', angle: 90, size: 32, family: 'cast', ...fitSrc('1005002655014492', 'L for 32mm tube'),
  drawn: { leg: [57, 'L'], bore: [32.5, 'L'] } });
fitAdd({ id: 'elbow90-32-sailpole', type: 'elbow', angle: 90, size: 32, family: 'cast', ...fitSrc('1005008837360236', 'Narrow 2-way'),
  drawn: { leg: [57, 'L'], bore: [33, 'L'], sock: [18, 'L'] } });
fitAdd({ id: 'elbow90-32-cast55', type: 'elbow', angle: 90, size: 32, family: 'cast', ...fitSrc('1005008450835978', '32mm'),
  drawn: { leg: [55, 'L'], bore: [32.5, 'L'] } });
// obtuse elbows: no drawing. A bent sleeve; c2e from photos [E]
for (const a of [110, 120, 140]) fitAdd({ id: `elbow${a}-25`, type: 'elbow', angle: a, size: 25, family: 'cast', ...fitSrc('1005007499281444', `2pcs ${a} Degree 25mm`),
  drawn: { c2e: [40, 'E'], bore: [25.5, 'E'] }, fix: '2 grub per leg', note: 'no drawing: c2e estimated from photos, measure before use' });

// straight couplers ("180° elbow")
fitAdd({ id: 'coupler-25-cast', type: 'coupler', size: 25, family: 'cast', ...fitSrc('1005007642985533', '25MM'),
  drawn: { length: [69.5, 'L'], bore: [25.5, 'L'] }, fix: '2 x 2 grub' });
fitAdd({ id: 'coupler-32-cast', type: 'coupler', size: 32, family: 'cast', ...fitSrc('1005007642985533', '32MM'),
  drawn: { length: [99.5, 'L'], bore: [32.5, 'L'] }, fix: '2 x 2 grub' });

// tees 90°: drawn = { run, height (outside of run to branch mouth), bore }
fitAdd({ id: 'tee90-25-luban', type: 'tee', size: 25, family: 'cast', ...fitSrc('1005002655014492', 'T for 25mm tube'),
  drawn: { run: [53, 'L'], height: [52, 'L'], bore: [26, 'L'] } });
fitAdd({ id: 'tee90-25-cast51', type: 'tee', size: 25, family: 'cast', ...fitSrc('1005006049255632', '90 Degree 25MM'),
  drawn: { run: [53, 'L'], height: [51, 'L'], bore: [25.5, 'L'] }, fix: 'M5 grub' });
fitAdd({ id: 'tee90-32-sailpole', type: 'tee', size: 32, family: 'cast', ...fitSrc('1005008837360236', 'Flat 3-way'),
  drawn: { run: [69, 'L'], height: [67, 'L'], bore: [33, 'L'] } });
fitAdd({ id: 'tee90-32-luban', type: 'tee', size: 32, family: 'cast', ...fitSrc('1005002655014492', 'T for 32mm tube'),
  drawn: { run: [68, 'L'], height: [67, 'E'], bore: [32.5, 'L'] }, note: 'height not drawn; taken from the SAILPOLE flat 3-way' });
fitAdd({ id: 'teeLong-32-cast88', type: 'tee', long: true, size: 32, family: 'cast', ...fitSrc('1005006049255632', '90 Degree 32MM'),
  drawn: { run: [76, 'L'], height: [88, 'L'], bore: [32.5, 'L'] }, fix: 'M5 grub' });
fitAdd({ id: 'teeLong-32-sailpole', type: 'tee', long: true, size: 32, family: 'cast', ...fitSrc('1005008837360236', 'Long flat 3-way'),
  drawn: { run: [76, 'L'], height: [86, 'L'], bore: [33, 'L'], sock: [46, 'L'] } });
fitAdd({ id: 'teeLong-32-alt', type: 'tee', long: true, size: 32, family: 'cast', ...fitSrc('1005010079975683', 'Long 32mm 316'),
  drawn: { run: [76.45, 'L'], height: [86.32, 'L'], bore: [32.23, 'L'] } });

// split (open) tees: the run is a clamp that opens, so it goes onto a tube already in place
fitAdd({ id: 'teeSplit-25-n3dt', type: 'tee', split: true, size: 25, family: 'cast', ...fitSrc('1005006020990281', '25MM T SPLIT'),
  drawn: { run: [49, 'L'], height: [65, 'L'], bore: [25.5, 'L'] }, fix: '1 cap screw closes the run' });
fitAdd({ id: 'teeSplit-25-open', type: 'tee', split: true, size: 25, family: 'cast', ...fitSrc('1005006049255632', 'Open Type 25MM'),
  drawn: { run: [52, 'L'], height: [55, 'L'], bore: [25.5, 'L'] } });
fitAdd({ id: 'teeSplit-25-diyang', type: 'tee', split: true, size: 25, family: 'cast', ...fitSrc('1005012879769880', '90 degrees 25mm'),
  drawn: { run: [50, 'L'], height: [66, 'L'], bore: [25.5, 'E'] }, note: 'drawn 66 from the far side of the run to the branch mouth' });
fitAdd({ id: 'teeHinged-25', type: 'tee', split: true, hinged: true, size: 25, family: 'cast', ...fitSrc('1005011900616339', 'Connectors'),
  drawn: { run: [50, 'L'], height: [65, 'L'], bore: [25, 'L'] }, fix: '1 button-head screw' });
fitAdd({ id: 'teeSplit-32-sailpole', type: 'tee', split: true, size: 32, family: 'cast', ...fitSrc('1005008837360236', 'open 3-way'),
  drawn: { run: [51, 'L'], height: [65, 'L'], bore: [32.2, 'L'] } });

// 60° tees: the branch leaves at 60° to the run. drawn = { run, width (far side of the run to the branch mouth, across the run) }
for (const hand of ['left', 'right']) fitAdd({ id: `tee60${hand[0].toUpperCase()}-25-alastin`, type: 'tee60', hand, size: 25, family: 'cast', ...fitSrc('1005007131287817', `${hand} 25mm`),
  drawn: { run: [52, 'L'], width: [60, 'L'], bore: [25.5, 'L'] }, note: 'left and right are mirror images' });
fitAdd({ id: 'tee60-25-andy', type: 'tee60', size: 25, family: 'cast', ...fitSrc('1005012977186890', '25mm'),
  drawn: { run: [52, 'L'], width: [60, 'L'], bore: [25.5, 'L'] } });
fitAdd({ id: 'tee60-32-andy', type: 'tee60', size: 32, family: 'cast', ...fitSrc('1005012977186890', '32mm'),
  drawn: { run: [76, 'L'], width: [76, 'L'], bore: [32.6, 'L'] } });
fitAdd({ id: 'tee60Split-25', type: 'tee60', split: true, size: 25, family: 'cast', ...fitSrc('1005008323573296', '25mm'),
  drawn: { run: [52, 'L'], width: [60, 'L'], bore: [25.5, 'L'] }, fix: '1 cap screw closes the run' });
fitAdd({ id: 'teeY-25-n3dt', type: 'tee60', size: 25, family: 'cast', ...fitSrc('1005006020990281', '25MM Y'),
  drawn: { run: [53, 'L'], width: [63, 'L'], bore: [26, 'L'] } });

// 3-way corners (all legs at 90°)
fitAdd({ id: 'corner-25-luban', type: 'corner', size: 25, family: 'cast', ...fitSrc('1005002655014492', 'F for 25mm tube'),
  drawn: { height: [56, 'L'], bore: [25.8, 'L'], sock: [23, 'L'] } });
fitAdd({ id: 'corner-25-c49', type: 'corner', size: 25, family: 'cast', ...fitSrc('1005011819398821', '25mm'),
  drawn: { leg: [49, 'L'], bore: [25.5, 'L'] }, note: 'the 49 is read as outside of the body to the mouth, like the elbow legs: the 32 mm version then matches the SAILPOLE corner exactly' });
fitAdd({ id: 'corner-32-sailpole', type: 'corner', size: 32, family: 'cast', ...fitSrc('1005008837360236', 'Solid 3-way'),
  drawn: { height: [57, 'L'], bore: [33, 'L'] } });
fitAdd({ id: 'corner-32-c57', type: 'corner', size: 32, family: 'cast', ...fitSrc('1005011819398821', '32mm'),
  drawn: { leg: [57, 'L'], bore: [32.5, 'L'] }, note: 'leg read as outside of the body to the mouth' });

// flat crosses
fitAdd({ id: 'cross-25-luban', type: 'cross', size: 25, family: 'cast', ...fitSrc('1005002655014492', 'X for 25mm tube'),
  drawn: { across: [71, 'L'], bore: [25.8, 'L'], sock: [20, 'L'] } });
fitAdd({ id: 'cross-25-n3dt', type: 'cross', size: 25, family: 'cast', ...fitSrc('1005006020990281', '25MM CROSS'),
  drawn: { across: [83, 'L'], bore: [25.8, 'L'], sock: [25, 'L'] } });
fitAdd({ id: 'cross-32-luban', type: 'cross', size: 32, family: 'cast', ...fitSrc('1005002655014492', 'X for 32mm tube'),
  drawn: { across: [76, 'L'], bore: [32.5, 'L'] } });
fitAdd({ id: 'cross-32-sailpole', type: 'cross', size: 32, family: 'cast', ...fitSrc('1005008837360236', 'Flat 4-way'),
  drawn: { across: [76, 'L'], bore: [33, 'L'], sock: [18, 'L'] } });

// 3D 4-way (a tee with a fourth arm square to both)
fitAdd({ id: 'fourway-25-luban', type: 'fourway3d', size: 25, family: 'cast', ...fitSrc('1005002655014492', 'W for 25mm tube'),
  drawn: { across: [68, 'L'], height: [48, 'L'], bore: [25.8, 'L'], sock: [18, 'L'] } });
fitAdd({ id: 'fourway-32-luban', type: 'fourway3d', size: 32, family: 'cast', ...fitSrc('1005002655014492', 'W for 32mm tube'),
  drawn: { across: [76, 'L'], height: [57, 'L'], bore: [32.5, 'L'] } });
fitAdd({ id: 'fourway-32-sailpole', type: 'fourway3d', size: 32, family: 'cast', ...fitSrc('1005008837360236', 'Solid 4-way'),
  drawn: { across: [76, 'L'], height: [58, 'L'], bore: [33, 'L'], sock: [18, 'L'] } });

/* ---------- pressed thin-wall series (1.2 mm sheet over the tube, cross-head screws), 1005009812026643 ---------- */
const FIT_PR = '1005009812026643';
fitAdd({ id: 'p-elbow-25', type: 'elbow', angle: 90, size: 25, family: 'pressed', ...fitSrc(FIT_PR, '25MM A'), drawn: { leg: [44.5, 'L'], bore: [26, 'L'] }, g: 47.8 });
fitAdd({ id: 'p-tee-25', type: 'tee', size: 25, family: 'pressed', ...fitSrc(FIT_PR, '25MM B'), drawn: { run: [56, 'L'], height: [42.5, 'L'], bore: [26, 'L'], sock: [14.5, 'L'] }, g: 53.2 });
fitAdd({ id: 'p-corner-25', type: 'corner', size: 25, family: 'pressed', ...fitSrc(FIT_PR, '25MM C'), drawn: { height: [41, 'L'], bore: [26, 'L'], sock: [13, 'L'] }, g: 47.9 });
fitAdd({ id: 'p-fourway-25', type: 'fourway3d', size: 25, family: 'pressed', ...fitSrc(FIT_PR, '25MM D'), drawn: { across: [56, 'L'], height: [42, 'L'], bore: [26, 'L'], sock: [14, 'L'] }, g: 60.8 });
fitAdd({ id: 'p-cross-25', type: 'cross', size: 25, family: 'pressed', ...fitSrc(FIT_PR, '25MM E'), drawn: { across: [56, 'L'], bore: [26, 'L'], sock: [14, 'L'] }, g: 63.1 });
fitAdd({ id: 'p-coupler-25', type: 'coupler', size: 25, family: 'pressed', ...fitSrc(FIT_PR, '25MM 80MM'), drawn: { length: [80, 'L'], bore: [26, 'L'], od: [30, 'L'] }, g: 104 });
fitAdd({ id: 'p-elbow-32', type: 'elbow', angle: 90, size: 32, family: 'pressed', ...fitSrc(FIT_PR, '32MM A'), drawn: { leg: [53.8, 'L'], bore: [33, 'L'], sock: [16, 'L'] }, g: 58 });
fitAdd({ id: 'p-tee-32', type: 'tee', size: 32, family: 'pressed', ...fitSrc(FIT_PR, '32MM B'), drawn: { run: [68.5, 'L'], height: [51.5, 'L'], bore: [33, 'L'], sock: [17, 'L'] }, g: 66 });
fitAdd({ id: 'p-corner-32', type: 'corner', size: 32, family: 'pressed', ...fitSrc(FIT_PR, '32MM C'), drawn: { height: [51.7, 'L'], bore: [33, 'L'], sock: [17, 'L'] }, g: 79.5 });
fitAdd({ id: 'p-cross-32', type: 'cross', size: 32, family: 'pressed', ...fitSrc(FIT_PR, '32MM D'), drawn: { across: [68.6, 'L'], bore: [32.7, 'L'], sock: [17, 'L'] }, g: 87.5 });
fitAdd({ id: 'p-fourway-32', type: 'fourway3d', size: 32, family: 'pressed', ...fitSrc(FIT_PR, '32MM E'), drawn: { across: [69.5, 'L'], height: [51.3, 'L'], bore: [33, 'L'], sock: [16.5, 'L'] }, g: 76 });
fitAdd({ id: 'p-coupler-32', type: 'coupler', size: 32, family: 'pressed', ...fitSrc(FIT_PR, '32MM 100MM'), drawn: { length: [100, 'L'], bore: [33.5, 'L'], od: [38, 'L'] }, g: 197 });

/* ---------- bases ---------- drawn = { angle, H: plate underside to the highest point of the mouth, plate, bore } */
const fitPlateR = (d, holes, circle) => ({ shape: 'round', d, holes, circle });
const fitPlateQ = (l, w, holes, hx, hz) => ({ shape: 'rect', l, w, holes, hx, hz });   // l along the lean (x), w across; hole spacing hx by hz
fitAdd({ id: 'baseR90-25', type: 'base', size: 25, family: 'cast', ...fitSrc('1005006020990281', '25MM R FLANGE'),
  drawn: { angle: [90, 'L'], H: [42, 'L'], bore: [25.8, 'L'], t: [5, 'E'] }, plate: fitPlateR([70, 'L'], 3, [46, 'L']), fix: '2 x M6 grub' });
fitAdd({ id: 'baseR60-25', type: 'base', size: 25, family: 'cast', ...fitSrc('1005006020990281', '25MM 60DEG RF'),
  drawn: { angle: [60, 'L'], H: [45, 'L'], bore: [25.8, 'L'], t: [5, 'E'] }, plate: fitPlateR([70, 'L'], 3, [38, 'L']), note: 'hole size 38 as drawn, may be the hole-to-socket distance' });
fitAdd({ id: 'baseR45-25', type: 'base', size: 25, family: 'cast', ...fitSrc('1005006020990281', '25MM 45DEG RF'),
  drawn: { angle: [45, 'L'], H: [45, 'L'], bore: [25.8, 'L'], t: [5, 'E'] }, plate: fitPlateR([73, 'L'], 3, [46, 'L']) });
fitAdd({ id: 'baseR30-25', type: 'base', size: 25, family: 'cast', ...fitSrc('1005012711548913', '30- 25mm'),
  drawn: { angle: [30, 'L'], H: [38, 'E'], bore: [25.8, 'E'], t: [5, 'E'] }, plate: fitPlateR([73, 'E'], 3, [46, 'E']), note: 'no 25 drawing: sizes from the 45° and the 22 mm version' });
fitAdd({ id: 'baseR90-32', type: 'base', size: 32, family: 'cast', ...fitSrc('1005007183615612', '90 degree 32mm'),
  drawn: { angle: [90, 'L'], H: [43.2, 'L'], bore: [32.5, 'L'], t: [6, 'E'] }, plate: fitPlateR([75, 'L'], 3, [56, 'E']) });
fitAdd({ id: 'baseR60-32', type: 'base', size: 32, family: 'cast', ...fitSrc('1005007183615612', '60 degree 32mm'),
  drawn: { angle: [60, 'L'], H: [46, 'L'], bore: [32.5, 'L'], t: [6, 'E'] }, plate: fitPlateR([71.5, 'L'], 3, [54, 'E']) });
fitAdd({ id: 'baseQ90-25', type: 'base', size: 25, family: 'cast', ...fitSrc('1005006020990281', '25MM S F'),
  drawn: { angle: [90, 'L'], H: [48, 'L'], bore: [25.8, 'L'], t: [5, 'E'] }, plate: fitPlateQ([82, 'L'], [47, 'L'], 4, [67, 'L'], [30, 'L']) });
fitAdd({ id: 'baseQ60-25', type: 'base', size: 25, family: 'cast', ...fitSrc('1005006020990281', '25MM 60DEG SF'),
  drawn: { angle: [60, 'L'], H: [48, 'L'], bore: [25.8, 'L'], t: [5, 'E'] }, plate: fitPlateQ([82, 'L'], [46, 'L'], 4, [67, 'L'], [30, 'L']) });
fitAdd({ id: 'baseQ60-25-zb1807', type: 'base', size: 25, family: 'cast', ...fitSrc('1005012941011022', 'ZB1807-25'),
  drawn: { angle: [60, 'L'], H: [40, 'L'], bore: [25.8, 'L'], t: [5, 'L'] }, plate: fitPlateQ([82, 'L'], [47, 'L'], 4, [65, 'L'], [30, 'L']), fix: 'M6 grub, 5.5x19 screws', g: 170 });
fitAdd({ id: 'baseQ45-25', type: 'base', size: 25, family: 'cast', ...fitSrc('1005006020990281', '25MM 45DEG SF'),
  drawn: { angle: [45, 'L'], H: [45, 'L'], bore: [25.8, 'L'], t: [5, 'E'] }, plate: fitPlateQ([82, 'L'], [46, 'L'], 4, [67, 'L'], [30, 'L']) });
fitAdd({ id: 'baseQ30-25-zb1805', type: 'base', size: 25, family: 'cast', ...fitSrc('1005012941011022', 'ZB1805-25'),
  drawn: { angle: [30, 'L'], H: [37.5, 'L'], bore: [25.8, 'L'], t: [5, 'L'] }, plate: fitPlateQ([82, 'L'], [47, 'L'], 2, [0, 'E'], [30, 'L']),
  fix: 'M6 grub, 5.5x19 + 4.8x38 screws', g: 180, note: 'two holes at the back end only' });
fitAdd({ id: 'baseQ90-32', type: 'base', size: 32, family: 'cast', ...fitSrc('1005007590987626', '90 degree 32mm'),
  drawn: { angle: [90, 'L'], H: [53, 'L'], bore: [32.5, 'L'], t: [6, 'E'] }, plate: fitPlateQ([87, 'L'], [52, 'L'], 4, [70, 'E'], [35, 'E']) });
fitAdd({ id: 'baseQ60-32', type: 'base', size: 32, family: 'cast', ...fitSrc('1005007590987626', '60 degree 32mm'),
  drawn: { angle: [60, 'L'], H: [54.1, 'L'], bore: [32.5, 'L'], t: [6, 'E'] }, plate: fitPlateQ([86, 'L'], [52, 'L'], 4, [70, 'E'], [35, 'E']) });

// saddle base: the tube lies along the plate and runs through (or ends blind inside)
fitAdd({ id: 'saddle-25-wf', type: 'saddle', size: 25, family: 'cast', ...fitSrc('1005006020990281', '25MM WF'),
  drawn: { length: [61, 'L'], width: [45, 'L'], height: [33, 'L'], bore: [26, 'L'] }, fix: 'M5 grub', note: 'through and blind types from 1005012905000204 have the same shape' });

// stanchion brackets: a ring on a stem from a small plate. drawn H = plate underside to the ring top
fitAdd({ id: 'bracketBack-25', type: 'bracket', lean: 'back', size: 25, family: 'cast', ...fitSrc('1005012195637235', 'Back-25'),
  drawn: { H: [56, 'L'], bore: [25.8, 'L'], ringLen: [30, 'E'], plateL: [28, 'L'], plateW: [41.5, 'L'], holes: [27, 'L'] }, note: 'ring tilted, ends closed one side' });
for (const pos of ['forward', 'center', 'end']) fitAdd({ id: `bracket-${pos}-25`, type: 'bracket', lean: pos, size: 25, family: 'cast', ...fitSrc('1005012847840776', `25mm ${pos}`),
  drawn: { H: [56, 'E'], bore: [25.8, 'E'], ringLen: [30, 'E'], plateL: [28, 'E'], plateW: [41.5, 'E'], holes: [27, 'E'] }, note: 'no drawing; sizes from the Back-25 bracket' });
for (const [v, pos] of [['A', 'end'], ['B', 'center']]) fitAdd({ id: `bracket-${pos}-32`, type: 'bracket', lean: pos, size: 32, family: 'cast', ...fitSrc('1005013043177617', v),
  drawn: { H: [74.7, 'L'], bore: [33, 'L'], ringOD: [40, 'L'], ringLen: [40, 'L'], plateL: [40, 'L'], plateW: [75, 'L'], holes: [55.8, 'L'] },
  note: pos === 'end' ? 'one end of the ring closed (front / rear)' : 'ring open through (middle)' });

/* ---------- hinges, clamps, ends ---------- */
// length = across the tube, ring outside to jaw tip; width = along the tube (drawn 28 / 29)
for (const [s, l, h, b] of [[25, 70, 28, 25.5], [32, 78, 29, 32.5]]) {
  fitAdd({ id: `jawSlide-${s}`, type: 'jaw', size: s, family: 'cast', ...fitSrc('1005007242602345', `${s}mm x 4pcs`),
    drawn: { length: [l, 'L'], bore: [b, 'L'], width: [h, 'L'] }, fix: 'hex set screw; slotted cross bolt for the jaw' });
  fitAdd({ id: `jawHinged-${s}`, type: 'jaw', hinged: true, size: s, family: 'cast', ...fitSrc('1005013603377219', `${s}MM`),
    drawn: { length: [l, 'L'], bore: [b, 'L'], width: [h, 'L'] }, note: 'opens round a tube already in place; with a spring pin: 1005009277726053' });
}
fitAdd({ id: 'eyeEnd-25', type: 'eyeEnd', size: 25, family: 'cast', ...fitSrc('1005010783514964', '25mm'),
  drawn: { length: [58, 'L'], bore: [25.6, 'L'], tab: [3.4, 'L'], screwAt: [6.9, 'L'], sock: [30, 'E'] } });
fitAdd({ id: 'eyeEnd-32', type: 'eyeEnd', size: 32, family: 'cast', ...fitSrc('1005010783514964', '32mm'),
  drawn: { length: [60.5, 'L'], bore: [32.5, 'L'], tab: [3.6, 'L'], screwAt: [7.3, 'L'], sock: [32, 'E'] } });
// inline folding swivels (pin-locked; fold through 90-180° when the pin is pulled)
fitAdd({ id: 'swivel-25', type: 'swivel', size: 25, family: 'cast', ...fitSrc('1005013642383969', '25mm'),
  drawn: { length: [76, 'L'], od: [31.6, 'L'], bore: [25.9, 'L'], split: [32, 'L'] } });
fitAdd({ id: 'swivel-32', type: 'swivel', size: 32, family: 'cast', ...fitSrc('1005013642383969', '32mm'),
  drawn: { length: [84, 'L'], od: [38.6, 'L'], bore: [32.6, 'L'], split: [35.5, 'L'] } });
fitAdd({ id: 'swivel-25-b', type: 'swivel', size: 25, family: 'cast', ...fitSrc('1005012535968644', '25mm B 316'),
  drawn: { length: [75.8, 'L'], od: [31.5, 'L'], bore: [25.5, 'L'], split: [38, 'E'] } });
fitAdd({ id: 'swivel-32-b', type: 'swivel', size: 32, family: 'cast', ...fitSrc('1005012535968644', '32mm B 316'),
  drawn: { length: [83.5, 'L'], od: [39, 'L'], bore: [32.5, 'L'], split: [42, 'E'] } });
fitAdd({ id: 'swivelSide-25', type: 'swivelSide', size: 25, family: 'cast', ...fitSrc('1005012535968644', '25mm A 316'),
  drawn: { length: [80, 'L'], height: [50, 'L'], bore: [25.5, 'L'] }, note: 'two sockets side by side on a pivot, folds through 180°' });

/* ---------- derived ports ---------- */
const fitV = (fitting, key) => fitting.drawn[key] && fitting.drawn[key][0];
function fitPorts(f) {
  const r = fitV(f, 'bore')/2, fam = f.family === 'pressed' ? 'pressed' : f.split ? 'split' : 'cast';
  const R = (fitV(f, 'od') || FIT_OD[fam][f.size])/2, Rs = FIT_OD.cast[f.size]/2;   // split bodies: the branch socket is still cast size
  const P = (name, dir, c2e, depth, kind = 'socket', at = [0, 0, 0]) => ({ name, dir, c2e, depth, kind, at });
  const d2r = Math.PI/180;
  switch (f.type) {
    case 'elbow': {
      const a = (f.angle || 90)*d2r, c = fitV(f, 'c2e') || fitV(f, 'leg') - R;
      return [P('a', [-1, 0, 0], c, c - r), P('b', [-Math.cos(a), Math.sin(a), 0], c, c - r)];   // angle between the two tubes' directions = 180 - bend
    }
    case 'coupler': { const c = fitV(f, 'length')/2; return [P('a', [-1, 0, 0], c, c), P('b', [1, 0, 0], c, c)]; }
    case 'tee': {
      const run = fitV(f, 'run')/2, br = fitV(f, 'height') - R;
      return [P('run', [1, 0, 0], run, run, 'through'), P('runB', [-1, 0, 0], run, run, 'through'), P('branch', [0, 1, 0], br, br - r)];
    }
    case 'tee60': {
      const run = fitV(f, 'run')/2, s = Math.sin(60*d2r), c = (fitV(f, 'width') - 1.5*Rs)/s, sgn = f.hand === 'right' ? -1 : 1;
      return [P('run', [1, 0, 0], run, run, 'through'), P('runB', [-1, 0, 0], run, run, 'through'), P('branch', [sgn*Math.cos(60*d2r), s, 0], c, c - r/s)];
    }
    case 'cross': { const c = fitV(f, 'across')/2; return [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0]].map((d, i) => P('abcd'[i], d, c, c - r)); }
    case 'fourway3d': {
      const run = fitV(f, 'across')/2, up = fitV(f, 'height') - R;
      return [P('run', [1, 0, 0], run, run, 'through'), P('runB', [-1, 0, 0], run, run, 'through'), P('up', [0, 1, 0], up, up - r), P('side', [0, 0, 1], up, up - r)];
    }
    case 'corner': { const c = (fitV(f, 'leg') || fitV(f, 'height')) - R; return [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((d, i) => P('xyz'[i], d, c, c - r)); }
    case 'base': {
      const a = fitV(f, 'angle')*d2r, t = fitV(f, 't'), yc = fitV(f, 'H') - R*Math.cos(a), c = yc/Math.sin(a);
      const at = [-t/Math.tan(a), 0, 0];   // [E] the socket's footprint is centred on the plate: its axis crosses the plate top at the plate centre
      return [P('socket', [Math.cos(a), Math.sin(a), 0], c, c - (t + r*Math.cos(a))/Math.sin(a), 'socket', at)];
    }
    case 'saddle': {   // the tube runs along the plate; its axis sits the body height less the outside radius above the underside
      const c = fitV(f, 'length')/2, at = [0, fitV(f, 'height') - R, 0];
      return [P('run', [1, 0, 0], c, c, 'through', at), P('runB', [-1, 0, 0], c, c, 'through', at)];
    }
    case 'bracket': {   // the ring's axis sits above the plate: H less the ring's outside radius
      const c = fitV(f, 'ringLen')/2, at = [0, fitV(f, 'H') - (fitV(f, 'ringOD') || 2*Rs)/2, 0];
      if (f.lean === 'center') return [P('run', [1, 0, 0], c, c, 'through', at), P('runB', [-1, 0, 0], c, c, 'through', at)];
      return [P('run', [1, 0, 0], c, 2*c - 3, 'socket', at)];   // end brackets: the ring is closed at the far end [E 3 mm wall]
    }
    case 'jaw': return [P('tube', [1, 0, 0], fitV(f, 'width')/2, 0, 'clamp'), P('tab', [0, -1, 0], fitV(f, 'length') - r - 3.5, 0, 'tab')];   // ring wall 3.5 [E]
    case 'eyeEnd': return [P('socket', [-1, 0, 0], 0, fitV(f, 'sock')), P('tab', [1, 0, 0], fitV(f, 'length'), 0, 'tab')];
    case 'swivel': { const L = fitV(f, 'length'), s = fitV(f, 'split'); return [P('a', [-1, 0, 0], s, s), P('b', [1, 0, 0], L - s, L - s)]; }
    case 'swivelSide': {   // folded flat: both sockets point the same way, side by side; opened, they turn about the pivot at the closed end [E]
      const c = fitV(f, 'length')/2, z = Rs + 1;
      return [P('a', [-1, 0, 0], c, c - 10, 'socket', [0, 0, -z]), P('b', [-1, 0, 0], c, c - 10, 'socket', [0, 0, z])];
    }
  }
  throw new Error('no port rule for ' + f.type);
}
for (const f of FITTINGS) {
  f.ports = fitPorts(f);
  f.estimated = Object.entries(f.drawn).filter(([, v]) => v[1] === 'E').map(([k]) => k);   // which numbers are not from a drawing
  f.url = `https://www.aliexpress.com/item/${f.listing}.html`;
}
const fitById = id => FITTINGS.find(f => f.id === id);

if (typeof module !== 'undefined') module.exports = { FITTINGS, FIT_OD, FIT_RULES, fitPorts, fitById };
