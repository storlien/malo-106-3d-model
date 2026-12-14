/* ===== HF antenna, part 1: bands, layouts, wire lengths and matching =====
   The wire is modelled with the rig as thin conductors over the sea and solved by the method of moments
   (20-radio-mom.js). 30-radio-view.js draws the wire, the currents and the beam pattern, and holds the panel.
   [E] marks estimates; positions of the wire are the owner's plan: fed at the aftmost starboard corner. */
const HF = {
  // amateur bands, IARU region 1 (MHz): low edge, high edge, the frequency shown
  bands: [
    { id: '160', name: '160 m', lo: 1.810, hi: 2.000, f: 1.850 },
    { id: '80', name: '80 m', lo: 3.500, hi: 3.800, f: 3.650 },
    { id: '60', name: '60 m', lo: 5.3515, hi: 5.3665, f: 5.360 },
    { id: '40', name: '40 m', lo: 7.000, hi: 7.200, f: 7.100 },
    { id: '30', name: '30 m', lo: 10.100, hi: 10.150, f: 10.125 },
    { id: '20', name: '20 m', lo: 14.000, hi: 14.350, f: 14.175 },
    { id: '17', name: '17 m', lo: 18.068, hi: 18.168, f: 18.118 },
    { id: '15', name: '15 m', lo: 21.000, hi: 21.450, f: 21.225 },
    { id: '12', name: '12 m', lo: 24.890, hi: 24.990, f: 24.940 },
    { id: '10', name: '10 m', lo: 28.000, hi: 29.700, f: 28.500 },
  ],
  sea: { er: 80, sigma: 5 },                       // sea water, for the reflection off the sea far from the boat
  sigma: { copper: 5.8e7, stainless: 1.4e6, alu: 3.5e7 },
  groundOhm: 1,                                    // [E] contact with the sea of a bare wire with about a metre under water (or an electrode)
  // what the end-fed wire works against at the tuner: a strap to a sea earth, a counterpoise wire, both, or neither (only the coax's outer)
  earths: [
    { id: 'none', name: 'Nothing: only the coax outer, to a choke 2 m away', coax: 2 },
    { id: 'cp', name: 'Counterpoise along the toe rail, its end in the air', cp: true },
    { id: 'cpend', name: 'Counterpoise along the toe rail, its end dropped into the sea', cp: true, cpEnd: true },
    { id: 'sea', name: 'Bare wire from the feed straight down into the sea', sea: true },
    { id: 'cpsea', name: 'Counterpoise in the air, and a bare wire from the feed into the sea', cp: true, sea: true },
  ],
  // the counterpoise runs forward from the tuner along the starboard toe rail, just above the deck [E]
  counterpoise: { lengths: [2.5, 5, 10], above: 0.03, inset: 0.06 },
  // a sloper shorter than its line from the stern corner to the masthead can sit anywhere on that line: t = 0 has the feed at the deck,
  // t = 1 has the top end at the masthead and the feed hoisted, its transformer hanging in the air with a downhaul to the deck
  hoists: [
    { id: 'deck', name: 'Feed at the deck, top end below the masthead', t: 0 },
    { id: 'mid', name: 'Halfway', t: 0.5 },
    { id: 'top', name: 'Top end at the masthead, feed hoisted', t: 1 },
  ],
  // the rig's own earth [M owner 2026-12-14]: the chainplates are bolted to the GRP hull, there are no keel bolts or earth plate, and the
  // mast reaches the sea only through the VHF coax: its braid leaves the mast foot for the radio, whose negative runs through the DC
  // system to the engine and out through the shaft and propeller. 'mast' and 'stays' are what fitting sea electrodes would give:
  // one under the mast, and one at the waterline under every chainplate, the stem fitting and the backstay foot
  rigEarths: [
    ['coax', 'As now: only through the VHF coax, the radio and the engine'],
    ['float', 'Not earthed: a ferrite choke on the VHF coax at the mast foot'],
    ['dc', 'Mast and chainplates strapped inside to the engine and shaft'],
    ['dcchoke', 'The same, with ferrite chokes on the strap and the VHF coax'],
    ['mast', 'Mast foot strapped to a sea electrode under it'],
    ['stays', 'Mast and every stay strapped to sea electrodes at the waterline'],
  ],
  // 'dc': a heavy strap from the mast foot down the compression post (dcHub) and aft to the engine block and the shaft (the last two
  // points of vhfPath), every chainplate strapped across to the hub and the backstay foot to the shaft; the coax path stays as well.
  // 'dcchoke': ferrite on the strap below the hub, on the backstay's strap and on the VHF coax: at HF the rig and its chainplate straps float,
  // while lightning saturates the ferrite in nanoseconds and finds the strap as before
  dcHub: [0, 0.45, 0],
  // the coax and DC path, boat frame [E]: mast foot, down the compression post, aft to the radio at the chart table, its negative
  // to the battery, the engine block, and the shaft where it leaves the hull
  vhfPath: [[0, 0.45, 0.1], [3.6, 0.45, 0.85], [3.6, 0.95, 0.85], [2.6, 0.25, 0.5], [1.9, 0.30, 0], [1.0, 'sea', 0]],
  earthStub: 0.15,                                 // m from the feed down to where the earth, counterpoise or coax outer meet: the tuner's earth terminal
  tunerQ: { L: 100, C: 600 },                      // [E] coil and capacitor quality of a typical automatic tuner
  radioTuner: 3,                                   // most HF radios' built-in tuners match up to 3:1; also the owner's limit for the radio without a tuner
  cabinTunerMax: 10,                               // [E] an external autotuner by the radio: SWR it can still match
  xfLoss: 0.5,                                     // [E] dB lost in a 9:1, 49:1 or 64:1 ferrite transformer
  // the coax from the feed into the cabin: matched loss in dB per 100 m is k1·√f + k2·f (f in MHz), fitted to makers' tables [E];
  // its length from the stern corner to the chart table [E], and the extra run up the mast for a dipole fed at the masthead
  coax: { types: { rg58: { name: 'RG-58', k1: 1.4, k2: 0.02, vf: 0.66 }, rg8x: { name: 'RG-8X', k1: 1.0, k2: 0.012, vf: 0.78 }, rg213: { name: 'RG-213', k1: 0.6, k2: 0.01, vf: 0.66 } },
    lengths: [3, 5, 8], upMast: 18 },
  segment: 0.70,                                   // m, about a fifteenth of a wavelength on 10 m
  // where the wire runs, in the boat frame
  feed: { x: 0.35, inset: 0.08, above: 0.05 },     // tuner and deck insulator at the aftmost starboard corner
  // the owner's block, under the flat bar 0.10 m to starboard of the masthead (SPEC.rig.vhf): how far below it the wire's top is
  blockBelow: { sloper: 0.30, vee: 0.02, dipole: 0.25 },   // end insulator and a short rope; the V runs over the sheave; the dipole's centre hangs from it
  bow: { x: 9.70, above: 0.65, z: 0.55 },          // tied off at the starboard side of the bow pulpit
  rodRise: 15,                                     // degrees the rod points up from horizontal
  rodMax: 3,                                       // m, longer rods are marked as impractical
  rods: [
    { id: 'aft', name: 'Aft', dir: [-1, 0] },
    { id: 'quarter', name: 'Aft and out', dir: [-0.7071, 0.7071] },
    { id: 'out', name: 'Out to starboard', dir: [0, 1] },
  ],
  // conductors: radius (m) and metal
  wires: {
    antenna: [0.0012, 'copper'],  // 2.5 mm² stranded copper
    lead: [0.008, 'copper'],      // 25 mm copper strap
    seawire: [0.0012, 'copper'],  // bare 4–6 mm² wire hung over the side into the sea
    counterpoise: [0.0012, 'copper'],   // 2.5 mm² wire, as the antenna
    coax: [0.0025, 'copper'],
    strap: [0.004, 'copper'],     // 25 mm² lightning conductor inside the hull     // the outer braid of RG-58 class coax
    post: [0.03, 'alu'],          // compression post and keel bolts, mast to the lead keel
    mast: [0.08, 'alu'], spreader: [0.02, 'alu'], boom: [0.045, 'alu'], crane: [0.02, 'alu'],
    forestay: [0.012, 'alu'],     // stay inside the aluminium furler foil
    stay: [0.0042, 'stainless'], backstay: [0.0045, 'stainless'], bond: [0.003, 'copper'],
  },
  // a length with a band (third item) is a resonant wire: the page trims it to its best length for that band with the setup as chosen
  // (rig earth, earth at the feed, matching, hoist), searching trim.lo…trim.hi of the nominal length in trim.n steps
  trim: { lo: 0.90, hi: 1.05, n: 16 },
  layouts: [
    { id: 'sloper', name: 'End-fed, stern to masthead', matches: ['tuner', 'unun9', 'unun9atu', 'unun49', 'unun49atu', 'unun64'],
      lengths: [['fit', 'Just reaches the masthead'], [8.8, '8.8 m (29 ft)'], [10.1, 'Half wave on 20 m', '20'], [10.8, '10.8 m (35½ ft)'], [12.5, '12.5 m (41 ft)'], [14.2, 'Half wave on 30 m', '30'], [17.7, '17.7 m (58 ft), on a rod'], [20.1, 'Half wave on 40 m, on a rod', '40']] },
    { id: 'vee', name: 'End-fed inverted V, stern over the masthead to the bow', matches: ['tuner', 'unun9', 'unun9atu', 'unun49', 'unun49atu', 'unun64'],
      lengths: [[17.7, '17.7 m (58 ft)'], [20.1, 'Half wave on 40 m', '40'], [21.6, '21.6 m (71 ft)'], [25.6, '25.6 m (84 ft)'], ['fit', 'All the way to the bow']] },
    { id: 'dipole', name: 'Inverted-V dipole fed at the masthead', matches: ['balun', 'tuner'],
      lengths: [[13.1, 'For 60 m', '60'], [9.95, 'For 40 m', '40'], [6.95, 'For 30 m', '30'], [4.97, 'For 20 m', '20'], [3.32, 'For 15 m', '15'], [2.47, 'For 10 m', '10']] },
  ],
  matches: {
    tuner: { name: 'Autotuner at the feed', ratio: 1, tuner: true },
    unun9: { name: '9:1 unun', ratio: 9 },
    unun49: { name: '49:1 transformer', ratio: 49 },
    unun64: { name: '64:1 transformer', ratio: 64 },
    unun9atu: { name: '9:1 at the feed, autotuner by the radio', ratio: 9, cabinTuner: true },
    unun49atu: { name: '49:1 at the feed, autotuner by the radio', ratio: 49, cabinTuner: true },
    balun: { name: '1:1 choke balun', ratio: 1 },
  },
  pattern: { radius: 13, floorDb: 30, az: 72, el: 30 },   // drawn lobe: metres for the strongest direction, dB shown below it, grid steps
  vhfTargets: [['Handheld VHF, 2 m up', 2], ['Another yacht\'s masthead, 15 m', 15], ['Coast station, 100 m', 100]],
};
