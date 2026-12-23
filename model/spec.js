/* SY Alizée (Malö 106): every dimension of the model lives in this file.
 *
 * Axes, in metres:  x = forward from the aft face of the transom
 *                   y = up from the design waterline
 *                   z = towards starboard, 0 on the centreline
 *
 * Source tags:
 *   [B] brochure data table       [D] read off the brochure's scale drawing
 *   [P] estimated from photos     [E] engineering estimate, not yet measured
 * When a tape measurement replaces a value, tag it [M] with the date.
 *
 * Drawing scale: x = (G - 122) / 148.85, y = (512 - Gy) / 150, where G is the
 * pixel grid from make_overlays.py. Draft and beam from the data table both
 * reproduce this scale to within 1 %. The drawing shows the optional reverse
 * stern (11.20 m). Alizée has the standard stern (10.60 m, confirmed by owner),
 * so her transom sits at G = 122 and the drawing's stern tip is not part of her.
 */
const SPEC = {
  name: 'Alizée',
  type: 'Malö 106',

  hull: {
    length: 10.60,        // [B] standard stern, confirmed by owner
    beam: 3.35,           // [B]
    draft: 1.58,          // [B]
    floatSink: 0.10,      // [P] real boat floats this much below the drawing's design waterline
    transomRake: 0.05,    // [P] top of transom aft of bottom, m per m of height
    transomArc: 2.00,     // [M 2026-11-23] around the curve of the transom, at the top of the navy band
    transomCurve: 0.12,   // [P] plan curvature of transom: x = curve * z^2

    // [x, height of sheer]. [D] blended with [P]: photos show a little more spring forward
    sheer: [[0, 1.095], [1.16, 1.085], [2.56, 1.075], [4.56, 1.075], [5.86, 1.09], [7.91, 1.135], [9.26, 1.175], [10.60, 1.235]],

    // [x, half-breadth at sheer] [D], the mean of both sides of the brochure plan; the stem is blunt. The transom corner (x = 0) follows the owner's
    // measured transom arc instead: the drawing's reverse stern is wider there
    halfBreadth: [[0, 0.9229], [0.30, 1.09], [0.524, 1.18], [0.80, 1.26], [1.194, 1.355], [1.864, 1.478], [2.539, 1.576], [3.214, 1.64], [3.884, 1.675],
      [4.554, 1.675], [5.224, 1.634], [5.894, 1.562], [6.574, 1.456], [7.244, 1.306], [7.914, 1.113], [8.584, 0.89], [9.254, 0.643], [9.934, 0.359], [10.40, 0.154], [10.55, 0.082], [10.60, 0]],

    // [x, height of canoe-body centreline, up the stem to the sheer] [D]
    keelLine: [[0, 0.12], [0.264, -0.04], [0.764, -0.19], [1.194, -0.27], [1.864, -0.40], [2.534, -0.51], [3.864, -0.53], [5.464, -0.52], [6.574, -0.487],
      [7.914, -0.387], [8.584, -0.32], [8.854, -0.187], [9.094, 0], [9.254, 0.147], [10.264, 1.01], [10.60, 1.235]],

    // Section shape along the hull: a cubic curve from keel to sheer. [P]
    // bilge = how far out the lower handle reaches, dead = deadrise,
    // side  = how far out the upper handle reaches, drop = how far it sits below the sheer
    shape: [
      // x     bilge dead  side  drop
      [0.00,   0.92, 0.02, 1.00, 0.40],
      [1.16,   0.82, 0.04, 1.00, 0.45],
      [2.66,   0.76, 0.05, 1.00, 0.50],
      [4.56,   0.70, 0.06, 1.00, 0.52],
      [6.56,   0.56, 0.11, 0.98, 0.48],
      [7.91,   0.34, 0.20, 0.92, 0.42],
      [9.06,   0.22, 0.26, 0.82, 0.36],
      [10.60,  0.20, 0.30, 0.72, 0.30],
    ],
  },

  paint: {
    topsides: '#e2d6b2',      // [P] cream gelcoat
    navy: '#14275f',          // [P]
    antifoul: '#17307a',      // [P]
    sheerBand: [0.018, 0.185],// [D] navy band, distance below sheer
    boot: [0.095, 0.185],     // [D] navy boot-top, height above design waterline
    pin: [0.08, 0.095],       // [P] cream pinstripe under the boot-top
    moulding: { from: 0.40, to: 9.01, below: 0.235, height: 0.032, proud: 0.016 }, // [D] raised strake
  },

  platform: {   // curved teak stern platform with a stainless edge tube [P], from the owner's stern photo
    y: 0.43, halfWidth: 0.68, aftHalfWidth: 0.84, depth: 0.50, bulge: 0.06, corner: 0.06, thick: 0.03, plank: 0.085, tube: 0.025,
    stayTopY: 0.78, postHeight: 0.14,
    anchor: { z: -0.78, spread: 0.23, drop: 0.27, shank: 0.50 },   // claw anchor stowed over the port corner roller
  },

  bowAnchor: {   // Delta anchor stowed through the stem, from the owner's photos [P], replace with measurements
    rollerY: 0.82,            // height of the bow roller on the stem
    shank: 0.27,              // roller to crown of the anchor
    shankAngle: 62,           // shank, degrees below horizontal, pointing forward
    head: 0.52,               // crown to toe of the plough
    headAngle: 13,            // plough, degrees below horizontal, toe pointing aft at the hull
    span: 0.36, thick: 0.012,
    slot: 0.13,               // half-length of the opening in the stem
    chainplate: { width: 0.075, thick: 0.007, bottomY: 0.30 },   // forestay chainplate down the stem, past the anchor
  },

  keel: {   // [D] levels are [y, leading edge x, trailing edge x, thickness/chord]
    fin: [[-0.30, 6.614, 2.404, 0.085], [-0.52, 6.414, 2.404, 0.085], [-0.72, 5.894, 2.434, 0.092], [-1.58, 4.824, 2.574, 0.105]],
    deadwood: [[-0.18, 2.664, 1.02, 0.11], [-0.48, 2.664, 1.17, 0.11]],   // [D] side outline from the brochure drawing; used for buoyancy
    // [D/P] the deadwood as built: thick and blunt, its rounded aft end leaning aft as it rises to the hull (brochure side view, owner's photo)
    deadwoodShape: { fwd: 2.664, bottom: -0.47, aftBottom: 1.20, aftTop: 1.07, topY: -0.22, halfWidth: 0.055, fillet: 0.13 },   // [P] owner's yard photos: slim, near-vertical aft edge, broad fillets into the hull
    shaftBoss: { gap: 0.025, length: 0.32, r: 0.046, endR: 0.026 },   // [P] slim tapering shaft log out of the deadwood's aft edge, ending just ahead of the hub
    skeg: [[0.05, 0.844, 0.424, 0.22], [-0.25, 0.624, 0.424, 0.34], [-0.83, 0.554, 0.424, 0.34]],
    rudder: [[0.05, 0.409, 0.164, 0.14], [-0.82, 0.409, 0.024, 0.12], [-0.84, 0.524, 0.024, 0.11], [-1.34, 0.504, -0.036, 0.10]],
    prop: { x: 0.914, y: -0.42, r: 0.19, blades: 3, pitch: 0.30 },  // [D/P] polished brass, owner's photo; pitch [E]
    shaftFrom: [1.224, -0.405],   // replaced by the line from the gearbox coupling to the propeller (engine below)
    // Yanmar 3JH5E with KM35A gearbox [M owner], dimensions from Yanmar's drawing 3JH5E_KM35A-2013.06.01.
    // The engine stands just aft of the companionway ladder, front (belt cover) forward. tilt: front up, degrees [E];
    // the KM35A output is angled 7° down from the crankshaft [B Yanmar].
    engine: { name: 'Yanmar 3JH5E, KM35A gearbox', frontX: 2.27, tilt: 7, gearAngle: 7, length: 0.774, kg: 156 },
    bowThruster: { x: 7.90, y: -0.12, d: 0.185 },   // [P] owner's yard photos: about 1 m aft of the bow 'm', 40 % of the way from the boot-top to the keel line; 185 mm tunnel [E]
  },

  deck: {
    crown: 0.07,              // [E] camber at the centreline
    plank: 0.056,             // [P] teak plank + caulking pitch
    // [M 2026-11-25] aft of sternCapTo there is no lowered deck: the solid teak toe rail runs between the hull and the cockpit's
    // raised coaming, 0.15 m wide across the transom, 0.13 m just round the corner and 0.19 m where the deck starts, 1.0 m further
    // forward; the deck is 0.05 m below it. Forward of that the toe rail is 0.05 m wide.
    toeRail: { height: 0.05, width: 0.05, sternCapTo: 1.20, cornerWidth: 0.13, endWidth: 0.19 },
  },

  house: {   // cabin trunk and cockpit coamings, one continuous moulding [D/P]
    aft: 0.24, fwd: 7.984,      // [M 2026-11-25] the coamings run aft to the stern toe rail; the cross bench lies between them
    topAft: 0.245, topFwd: 7.514, // [D] the raked front runs from topFwd down to fwd
    frontCorner: 0.22,        // [P] how far the rounded corners of the flat, raked front reach aft
    logo: { width: 0.52, midHeight: 0.54 },   // [P] Malö Yachts logo on the front, width in metres
    roof: 1.40,               // [D]
    roofCrown: 0.05,          // [E]
    sideDeck: 0.46,           // [P] side-deck width amidships
    maxHalf: 1.2,             // [P]
    tumble: 0.93,             // [P] top half-width / base half-width
    sternTumble: 0.985,       // [P] the coamings stand nearly upright at the stern, leaning in like the trunk by the companionway
    // [M 2026-12-14] one station on the cockpit coaming, 0.95 m forward of the vertical arch's fore pipes (so x = foreLimitX + 0.95): the teak top runs
    // from 0.83 to 1.00 m off the centreline, and the outside slopes 7 cm out to its foot on deck at 1.07. The coaming is shaped through it.
    coaming: { x: 1.20, inner: 0.83, top: 1.00, foot: 1.07 },
    teakFrom: 2.33,            // [P] teak from the companionway forward, under the windscreen too
    band: { y0: 1.265, y1: 1.325, from: 0.24, to: 6.92 }, // [D] navy stripe
    windows: [2.539, 3.444, 5.124, 6.574], // [D] port-light centres
    windowSize: [0.38, 0.135],          // [P]
    windowY: 1.235,                     // [D]
  },

  cockpit: {   // tape measurements [M], the rest from the brochure and photos [P]
    benchDepth: 0.38,         // [M 2026-11-23] cross bench, from the inside of the stern toe rail to the footwell
    aftRail: 0.15,            // [M 2026-11-23] width of the toe rail across the stern
    benchBelowRail: 0.10,     // [M 2026-11-23] cross bench surface below the top of the toe rail
    benchBack: 0.025,         // sloped cream back between the toe rail and the teak seat
    aftInnerHalf: 0.73,       // [M 2026-11-23] inner width between the coamings at their aft end, and so the cross bench, is 1.46 m
    aftCorner: 0.10,          // how far the rounded aft corners of the well reach forward
    capWidth: 0.20,           // [M 2026-11-25] the raised coaming is 0.20 m wide at the stern, then widens with the hull
    minCap: 0.10,             // narrowest coaming top, by the companionway
    fwd: 2.32, halfWidth: 0.90,   // [B][P] companionway bulkhead, at the aft side of the ladder; [M 2026-11-25] the cockpit is 1.80 m wide there
    fwdCorner: [0.40, 0.20],  // [M 2026-12-13] the side benches curve in at their forward end over 0.40 m fore-and-aft (seen from the aft cabin); 0.20 m across [P]
    footHalf: 0.30, footFwd: 2.32,   // [E 2026-12-14] footwell between the side benches, which run right up to the bulkhead. Was 0.40 [P]; the aft cabin's
                                     // inboard wall stands at 0.31 and its berth is 1.10 m wide from there [M], so the footwell can be no wider
    sideLength: 1.20,         // [M 2026-11-25] each side bench is 1.20 m long, from the companionway aft; open floor between it and the cross bench
    // [M 2026-11-25] side benches 0.80 m above the top of the water tank under the starboard one (0.215 m, solved for 220 l), floor 0.50 m below them
    seat: 1.015, sole: 0.515,
    pedestal: 1.05,           // [M 2026-11-25] centre of the steering pedestal, 0.90 m forward of the inside of the stern toe rail
    wheel: { aft: 0.13, y: 1.30, r: 0.42 },   // wheel hub this far aft of the pedestal's centre
    companionHalf: 0.28,      // [P] tall, narrow opening with a teak frame
    threshold: 0.67,          // [P] sill of the companionway
  },

  screen: {    // fixed windscreen on its moulded base, read from the brochure drawing and photos [D/P]
    base: [[4.01, 0], [4.01, 0.45], [3.36, 0.94], [1.964, 1.02]],  // plan polyline at the base of the glass, [x, z]; the moulding below carries on in the plane of the glass
    top: [[3.56, 0], [3.56, 0.42], [3.10, 0.80], [2.184, 0.88]],   // one wide centre pane, angled corner panes, long side panes
    baseY: [[1.964, 1.50], [3.36, 1.60], [4.01, 1.66]],            // [x, height]: [B/D] the moulded base rises to the front; the front glass keeps the drawing's rake, so the centre pane is low
    topY: [[2.184, 1.82], [3.10, 1.93], [3.56, 2.00]],             // [x, height]: the top edge rises towards the front
  },

  targa: {     // Malö's moulded mainsheet arch [D/P]
    // topY: [M 2026-11-25] the underside is 1.65 m above the cockpit floor (it sits 7 mm below topY at the centre)
    baseX: 1.684, topX: 2.224, baseHalf: 1.0, topHalf: 0.88, topY: 2.172, width: 0.11, depth: 0.05,
  },

  canvas: {    // navy sprayhood and bimini with side enclosure, from the owner's marina photo [P]
    hoodFrontY: 2.09,                       // hood height at the top of the windscreen
    hoodWindow: { f: [0.14, 0.86], v: [0.18, 0.84] },
    kneeX: 1.02, kneeY: 2.188, aftX: 0.40, aftY: 1.50, crown: 0.045,   // bimini roof line in side view
    windows: [[0.03, 0.52]], windowV: [0.43, 0.90],                   // one side window each side
    aftWindow: { afterKnee: 0.04, end: 0.95, halfWidth: 0.84 },       // large clear window in the flat, raked aft side
  },

  hatches: [   // [x, z, length, width] [P]
    [5.084, -0.54, 0.50, 0.32], [5.084, 0.54, 0.50, 0.32], [7.10, 0, 0.56, 0.56], [9.004, 0, 0.46, 0.46],
  ],

  rig: {
    mastX: 6.164,              // [D]
    mastTop: 15.78,           // [D]
    mastSize: [0.195, 0.125], // [E] fore-aft, athwart
    mastWinch: { aboveRoof: 0.78, scale: 0.6 },   // [B] halyard winch on each side of the mast, height read from the brochure
    spreaders: [[7.05, 1.14], [11.65, 0.80]], // [D/E] height, half-length
    spreaderSweep: 0,         // [M owner] the spreaders stand straight out to each side, square to the boat's centreline
    spreaderBlade: { rootChord: 0.15, tipChord: 0.105, rootThick: 0.03, tipThick: 0.02 },   // [P] wide, flat aluminium blades, from the owner's photo
    chainplateInset: 0.13,    // [P] from the sheer
    boom: { fwd: 6.064, aft: 1.984, y: 2.45, h: 0.155, w: 0.09 }, // [D]
    coverAft: 2.684,           // [P] sail cover end
    radar: { name: 'Lowrance 3G', diameter: 0.489, height: 0.28, kg: 7.4, aboveSpreader: 0.23, mastGap: 0.015,  // [B] maker's drawing; position is the owner's choice
      // Scanstrut SC20 mast mount [B]: pin = mast fixing pin, holes are measured forward from the pins
      mount: { name: 'Scanstrut SC20', length: 0.395, width: 0.263, pinSpacing: 0.105, armDrop: 0.112, height: 0.232, holeX: [0.159, 0.3005], holeWidth: 0.233,
          foot: { height: 0.064, width: 0.030 },   // [D] hinged foot, a kite riveted to the mast at its top, bottom and point, scaled from the SC20 side view
        // Scanstrut 50100 mast mount adapter kit [M from the maker's STL of plate 1050100]: four 6 mm plates, two stacked at each arm end in the gap
        // between the arm's pin lugs. Each is a half ring r0-r1 round a centre on the new pin line, its tips round caps over the new pins
        // (6.5 mm holes 'pinSpacing' apart), with radial slots for the arm's pins that sit 'back' forward of the new pins at the SC20's 105 mm spacing.
        // M6 x 40 bolts with nyloc nuts under white nut covers [B]
        adapter: { name: 'Scanstrut 50100 adapter kit', r0: 0.064, r1: 0.086, thick: 0.006, stack: 2, pinSpacing: 0.150, hole: 0.0065, back: 0.048,
          slot: { x: 0.0549, y: 0.0507, half: 0.0044 } } } },
    // Lowrance Broadband 3G beam [B installation guide 2011-12-19]: full vertical beam ±25°, half power within ±12.5°, horizontal 5.2°, effective range from 200 ft (minRange, m; drawn as a red ring minWidth wide).
    // plate: height of the mount plate (the radome's bottom); null = the owner's position, just above the lower spreaders.
    radarBeam: {
      full: 25, main: 12.5, minRange: 60.96, minColour: '#e00d0d', minWidth: 0.8, drawRadius: 30, upRadius: 12, shadowReach: 3.5, azSteps: 180, elSteps: 26, reportLoss: 0.05,
      fullColour: '#f2d03b', mainColour: '#3fbf5a', shadowColour: '#2a1a2e',   // yellow: full beam, green: half power; blocked parts are not drawn
      positions: [
        { id: 'belowLower', name: 'Below the lower spreaders', plate: 6.67 },
        { id: 'aboveLower', name: 'Just above the lower spreaders (now)', plate: null, current: true },
        { id: 'middle', name: 'Halfway between the spreaders', plate: 9.30 },
        { id: 'belowUpper', name: 'Below the upper spreaders', plate: 11.27 },
        { id: 'aboveUpper', name: 'Just above the upper spreaders', plate: 11.88 },
      ],
      // which way the mount points from the mast, degrees from dead ahead, + to starboard [M owner: ahead, slightly to a side, up to 90 either way]
      bearings: [[-90, '90° port'], [-45, '45° port'], [-20, '20° port'], [0, 'Dead ahead'], [20, '20° stbd'], [45, '45° stbd'], [90, '90° stbd']],
      pinGap: 0.022,      // [E] least room between the mount's new pins and the mast, for the hinged feet
      tight: 0.10,        // [E] nearer than this to a wire is called tight
    },
    mainsail: { headBelowTop: 0.20, clewInset: 0.14, headWidth: 0.16, roach: 0.22, camber: 0.05, battens: [0.23, 0.44, 0.64, 0.83], logoV: 0.69 }, // [P] owner's photo
    // 140 % roller genoa [M owner]: LP (clew square to the luff) = 1.40 x J (forestay foot to the mast). Trim and shape are [P]
    genoa: { overlap: 1.40, tackF: 0.05, headF: 0.965, clewY: 2.35, clewZ: 1.72, headWidth: 0.13, hollow: 0.10, footRound: 0.05, camber: 0.085, uvWidth: 0.34, uvPrint: '#0b1845', twist: 6,
      // Cloth simulation of a tack (js/44-tack-engine.js). Cloth weights kg/m2, compliances m/N, friction and crew figures are [E], typical for a cruising dacron genoa.
      tack: { nu: 18, nv: 42, ropeN: 26, wearShown: 12, lazyWinds: [5, 7.5, 10],     // mesh; apparent wind speeds the positions are compared in, m/s (10, 15 and 19 knots)
        set: { sub: 20, settle: 2.5, turn: 6, after: 4.5, swing: .30,  // steps per 1/60 s; seconds to settle, to turn through the wind, and to sheet home; first swing out, rad
          awa: 34, lull: .25,                                       // apparent wind angle on each tack, and how much the wind drops as the boat slows head to wind
          cloth: .55, clothOnly: .31, leechTape: .06, rope: .16,    // cloth with the air it carries, cloth alone, leech tape and sheet per metre
          stretch: 2e-6, shear: 4e-5, bend: 1e-3, ropeStretch: 2e-5, damp: .35, cp: 2.4, thick: .012,
          patch: 1.05, patchBend: 2e-5,                             // clew patch: its radius, m, and how little it bends
          muDome: .25, muRig: .18, leechU: .92,
          letGo: -6, slack: .3, haul: 2.6, grind: .5, hand: 350, winch: 1300 } } },   // old sheet let go at this wind angle; hand hauling m/s up to 'hand' newtons, then the winch
    // [M owner] flat stainless bar 0.20 m long out to starboard on top of the masthead; the HF wire's block hangs from it
    // 0.10 m out, level with the top of the masthead, and the 0.9 m VHF whip stands at its end. x: fore-aft from the mast's centre [E]
    vhf: { x: -0.05, arm: 0.20, armWidth: 0.025, armThick: 0.005, block: 0.10, sheave: 0.022, base: 0.07, length: 0.90 },
    stem: [10.564, 1.32],      // [D] forestay foot
    backstayTop: [5.864, 15.79], // [P] on a short masthead crane aft of the mast, which lets the sail head clear it
    backstay: [0.10, 1.16],   // [D]
    cutterStay: { belowTop: 0.75, deckX: 9.33 },   // [M owner 2026-12-22] inner forestay: 0.75 m down from the masthead, to the deck just forward of the foremost hatch
    furlerR: 0.05,           // [P] furled genoa in its blue UV strip
  },

  solarArches: {   // DESIGN PROPOSALS in stainless steel. Check against tape measurements before fabrication.
    panel: { length: 0.900, width: 0.580, thick: 0.030, watts: 100, kg: 4.7 }, // [M] owner's panels
    panelCounts: [2, 3, 4],
    midPipes: [1, 2, 3],    // fore-and-aft pipes under the panels between the outer pair [M owner]; the panel layout gives its own number unless one is chosen
    panelGap: 0.015,        // [E] between neighbouring panels
    pipes: [0.025, 0.032],  // [M] pipe sizes available to the owner, outer diameter
    foreAngles: [60, 0],   // Angled arch: angle between the fore pipe and the frame tube it meets, degrees, as a Y fitting takes it; 0 = at the panel edge: the foot stays put and the pipe meets the forward panel edge
    rearAngles: [0, 60],    // selectable rear pipe slopes from level, degrees: the rear pipes stand in fore-and-aft planes, so this is their angle to a rail they stand under; otherwise they meet a cross tube square. 0 = unfixed, the pipe meets the aft panel edge at whatever angle the height gives. Add values here to test more.
    // Built from fittings, the rear pipes stand in bases on the transom, well aft of the fore pipes on the toe rail, and their slope follows from the base
    // (50-fit-arch.js offers the choice). No seller makes a 32 mm base shallower than 60°, and a 60° base flat on the near-vertical transom would lay
    // the pipe at about 30°, far too flat. So:
    //   flat:  25 mm rear pipes in 30° bases on thin flat pads that only take out the curve of the transom (pad: thickness at the centre, m [E]).
    //          With 32 mm pipe the rest of the frame stays 32 mm and each rear pipe is pinned to it with a 32 mm jaw slide and a 25 mm eye end.
    //   wedge: rear pipes in the frame's size at 'slope', in 60° bases on wedge pads made to fit the transom; the wedge takes out the 30-odd degrees
    //          between (minT: thickness at its thin edge, half: half the base plate plus a margin, m [E]).
    rearFeet: [
      { id: 'flat', name: '25 mm, 30° bases on flat pads', size: 0.025, base: 30, pad: 0.008 },
      { id: 'wedge', name: '60° bases on wedge pads', base: 60, slope: 60, minT: 0.012, half: 0.053 },
    ],
    // vertical and angled arch heights: headroom from the top of the stern toe rail to the underside of the frame.
    // The bimini top is 1.25 m above the helm bench [M], which is 0.10 m below the toe rail [M].
    archHeights: [{ id: 'bimini', name: 'Same as bimini', headroom: 1.15 }, { id: 'middle', name: 'Middle', headroom: 1.27 }, { id: 'highest', name: 'Highest', headroom: 1.47 },
      // tall enough for 60° forward stays to stand 0.95 m forward of the fore pipes, as first planned [M 2026-12-14]: from the deck there
      // (1.20 m out) up 0.97 m x tan 60° to 15 cm under the frame
      { id: 'stays95', name: '60° stays at 95 cm', headroom: 1.78 }],
    foreLimitX: 0.25,       // where the vertical arch's fore pipes stand, just forward of the pushpit's aft rail
    pipeWall: 0.002,        // [E] wall thickness, for weight and strength
    // Structural check of the straight-piped arches (46-arch-strength.js). Loads are the extremes the arch must survive,
    // from the sea trial and common practice; the frame is welded 316 stainless, feet and transom plates fixed.
    strength: {
      E: 193e9, yield: 205e6, gamma: 1.25,   // 316L welded tube: the weld zone is annealed, so its yield is used; utilisation = stress / (yield / gamma)
      fatigueRange: 40,                      // MPa stress range for welded tube joints over millions of rolls (about FAT 40)
      colourScale: { avg: 0.6, max: 1.0 },  // stress colours: deep red at this share of the allowed stress
      panelFrame: 0.6,                       // panel end frames (aluminium, bolted) as a fraction of the pipe's bending stiffness
      warnUtil: 0.8, swayLimit: 15, minFreq: 4, element: 0.2, extraKg: 4,   // extraKg: cables, ensign (kept at 4 kg though the antenna is off the arch)
      cases: {
        knock: { side: 2.0, down: 0.5 },     // sea trial: knocked down past 90° by a breaking crest (1 g from gravity, ~1 g from the snap roll)
        slam: { down: 3.0, side: 0.5 },      // falling off a wave
        pitch: { fore: 1.5, down: 1.0 },     // burying the bow / hobby-horsing
        wind: { speed: 40, cn: 1.2, drag: 0.35 },   // storm gust at anchor, panels at the worst angle; lift up plus sideways drag
        person: { push: 1000, hang: 1500 },  // N: crew thrown against a corner; crew hanging from the aft tube (or a MOB hoist)
        fatigue: { side: 0.5 },              // ± g at the arch top in everyday rolling: ±13° at 4.2 s in 3 m seas (sea trial)
      },
      // supporting pipes; presets combine them. Every one meets the pipes square or at 60°, so it can be built from tees and Ys:
      // knee: equilateral, 'down' along the rear pipe and the side rail from their 60° corner; side: diagonal from about 'low' up the fore pipe;
      // stays: on the vertical arch, from the fore pipe 'below' under the frame (room for the tee there) [M owner: the stays brace the fore pipes,
      // as high as possible], down and forward at 'base' degrees, the angle of a base on sale [M owner 2026-12-14], to the deck or wide toe rail
      // 'half' off the centreline, outboard of the raised coaming (nothing may stand on it). The owner first planned the bases 0.95 m forward of
      // the fore pipes; at 60° they land nearer, depending on the arch height;
      // stays45 / stays30: [M owner 2026-12-14] 25 mm stays from bases 'fwd' (0.95 m) forward of the fore pipes at 45° or 30°, the angles 25 mm
      // bases are sold at; they meet the fore pipe where that angle takes them, on a 32 mm jaw slide and 25 mm eye end;
      // rungs: the top one 'below' under the frame, lowered 7.5 cm at the owner's wish [M owner 2026-12-14]; every rung keeps 'pushpit' (centre to
      // centre) from the pushpit's rails, which pass right under them by the fore pipes; two rungs sit where the middle and top of three would;
      // pushpit: [M 2026-12-14] from the pushpit's top rail, 5-10 cm ('inset') from its corner at the split round the backstay, out to the fore pipe,
      // planned 0.70 m long (the model gives about 0.72); it rises to meet the fore pipe at 'toPipe' degrees, to hold it against sideways loads [M owner],
      // dropping below the stay's clamp where they would meet; aftBar: bar 'up' the rear pipes (1.8 m clear over the stern platform)
      braces: { knee: { down: 0.35 }, side: { low: 0.55 }, stays: { base: 60, half: 1.20, below: 0.15, fwd: 0.95, small: 0.025 }, pushpit: { inset: 0.075, toPipe: 60 }, aftBar: { up: 0.8 }, aftDiag: { at: 0.55 }, foreDiag: { in: 0.45 }, rungs: { above: 0.25, below: 0.275, pushpit: 0.07, gap: 0.12 } },
      braceNames: [['knee', 'Knee braces'], ['planX', 'Diagonals under panels'], ['aftBar', 'Rear truss'], ['aftDiag', 'Rear diagonals'], ['foreDiag', 'Fore diagonals'], ['side', 'Side diagonals'], ['stays', 'Forward stays, 60°, high'], ['stays45', 'Forward stays, 25 mm, 45° at 95 cm'], ['stays30', 'Forward stays, 25 mm, 30° at 95 cm'], ['pushpit', 'Pushpit supports'], ['rungs2', '2 side rungs'], ['rungs3', '3 side rungs'], ['rungs4', '4 side rungs']],
      // presets: without foot sleeves, fore pipes on the toe rail and rear pipes on the transom, stays from the cross tube out over the toe rail
      // (2026-12-07), 3 panels across, 32 mm, wedge feet, offshore: the vertical arch fails push (111 %) and hanging from the aft tube (149 %;
      // the rear truss brings hang to 106 %); knockdown 87 %, gale 92 %.
      // (These figures predate 2026-12-23, when the panels' frames stopped sharing the bending of the tubes they lie along.)
      // The angled arch fails push (about 140 %) and the gale (about 104 %) with any preset. To be reworked with the arch design.
      presets: [['off', 'None', []], ['coastal', 'Coastal', ['knee']], ['offshore', 'Offshore', ['knee', 'stays', 'pushpit']], ['bluewater', 'Bluewater', ['knee', 'aftDiag', 'stays', 'pushpit']]],
    },
    backstaySlot: 0.09,     // half-width of the opening around the backstay in the split layout
    jawLead: 0.06,          // [E] the same where a smaller rear pipe is pinned to the rail with a jaw slide (29 mm wide) and the end cross tube's fitting
    crossLead: 0.12,        // [E] the end cross tubes sit at least this far past where the straight fore and rear pipes meet the side rails, room for a Y on the rail
    warnGap: 0.05,          // clearances below this are flagged as tight
    contactGap: 0.01,       // clearances below this are treated as contact
    sidePanels: { counts: [0, 1, 2], standoff: 0.065, topAboveWire: 0.06,  // hung outside the lifelines, the foremost one's fore end in line with the first stanchion [M owner 2026-12-14]
      // hinged along their top edge to a rigid tube from the pushpit leg to the first stanchion at stanchion-top height, and swung out like an
      // awning from hanging (0°) to level (90°); both panels on a side are joined by two aluminium bars across their backs and held by one
      // telescopic hatch stay at the stanchion and one at the pushpit leg. Stay positions from a search over every pivot point [C 2026-12-14]
      hingeTube: 0.0125, tilts: [0, 15, 30, 45, 60, 75, 90], eyeBack: 0.035, basePad: 0.02, bars: [0.10, 0.48],
      stays: [
        { id: 'long', name: 'Stay 299–534 mm', min: 0.299, max: 0.534, baseDrop: 0.12, eye: 0.43 },  // [M owner] base 12 cm below the hinge, eye 43 cm down the panel
        { id: 'short', name: 'Stay 245–430 mm', min: 0.245, max: 0.430, baseDrop: 0.11, eye: 0.36 },  // the same way round as the long one
        { id: 'ideal', name: 'Ideal 350–630 mm (to find)', min: 0.350, max: 0.630, baseDrop: 0.19, eye: 0.55 },  // longest lever a two-tube stay (open ≤ 1.8 × closed) can give across the whole swing [C 2026-12-18]
      ] },
    ensign: { base: [0.10, 1.22, 1.02], tip: [-0.62, 2.08, 1.02] },  // moved under the panels

    // To add a design, copy one entry and change its numbers. It appears on the page automatically.
    // fwdX is the forward edge of the panels. It must stay aft of the backstay unless layout is 'split'.
    designs: [
      { id: 'vertical', name: 'Vertical arch', note: 'Straight, unbent pipes: vertical fore pipes on the stern toe rail and rear pipes on the transom, well aft of them. The fore pipes stay in one place at every height; choose the rear angle, where it meets the frame and the height below.',
        hoop: { footX: 0.60, footHalf: 1.06, topX: 0.60, topY: 2.60, half: 0.98, bend: 0.20 },
        aftStrut: { footY: 1.00, footHalf: 0.88, standoff: 0.06, straight: true, underRail: [0.80, 0.93] }, fwdX: 0.60 },

      { id: 'angled', alias: 'low', name: 'Angled arch', note: 'Straight, unbent pipes: fore pipes leaning aft from the stern toe rail and rear pipes on the transom. Low weight and windage. You have to duck under the panels at the stern ladder.',
        hoop: { footX: 0.72, footHalf: 1.06, topX: 0.30, topY: 2.26, half: 0.98, bend: 0.18 },
        foreStraight: true,   // two straight fore pipes instead of a bent hoop; their angle is chosen on the page (foreAngles)
        aftStrut: { footY: 1.00, footHalf: 0.85, standoff: 0.06, underRail: [0.80, 0.93] }, fwdX: 0.46 },

      { id: 'tall', name: 'Standing height', note: 'You can stand upright on the aft deck. More weight and windage up high, so the frame must be stiffer.',
        hoop: { footX: 0.72, footHalf: 1.06, topX: 0.62, topY: 2.99, half: 0.98, bend: 0.22 },
        aftStrut: { footY: 1.00, footHalf: 0.85, standoff: 0.06 }, fwdX: 0.74 },

      { id: 'split', name: 'Split at backstay', note: 'Panels pass the backstay on each side and reach forward over the cockpit tent, which keeps the overhang short.',
        hoop: { footX: 0.72, footHalf: 1.06, topX: 0.30, topY: 2.345, half: 0.98, bend: 0.18 },
        aftStrut: { footY: 1.00, footHalf: 0.85, standoff: 0.06 }, foreStrut: { footX: 1.30, footHalf: 1.20 },
        layout: 'split', fwdX: { 2: 0.80, 3: 0.98, 4: 0.98 }, fwdXFore: 0.80, centreX: 0.48 },

    ],
  },

  rails: {
    // the first stanchion 1.63 m from the centre of the pushpit's sloped fore leg at the deck [M owner 2026-12-14] (the drawing put it 0.28 m
    // further aft, at 2.084); the others as drawn [D]
    stanchions: [2.367, 3.784, 5.634, 7.564],
    height: 0.62, inset: 0.085, wires: [0.31, 0.60],
    // pulpit, side view [D], widths and layout from the owner's photos [P 2026-12-21]: legs raked forward, the top rails run on past the stem, slant
    // back down to mid height and meet across the centreline there; nothing stands on the foredeck forward of the legs but the light's post on the stem
    pulpit: { foot: [9.36, 0.50], top: [9.85, 1.875, 0.51], front: [10.96, 1.900, 0.17], low: [10.755, 1.587, 0.14], bend: 0.09, tube: 0.027,
      step: { x: 10.69, length: 0.38, width: 0.075, thick: 0.02 }, lightPost: 10.585 },
    pushpit: { tube: 0.025, topAboveRail: 0.62, opening: 0.42, aftSide: 0.80, foreTop: 0.26, foreBottom: 0.60, footInset: 0.075 },  // [M 2026-11-23] except footInset [P]
                    // [D/P]
  },
};
