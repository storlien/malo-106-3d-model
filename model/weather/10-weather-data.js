/* ===== Weather test of the solar arch, part 1: data =====
   The arch rides on the sea trial's boat (sea/), through irregular waves and gusty wind, and its frame (js/46-arch-strength.js) answers
   in time: every pipe's stress, every joint's load, every foot's pull. Nothing outside model/weather/ depends on it.
   [E] marks estimates. Sources: ISO 19901-1 Frøya wind (profile, turbulence and gust factor, as printed in Jeans 2024, Wind Energ. Sci. 9, 2001),
   Kaimal spectra for the sideways and vertical gusts, flat plates in wind (Ortiz, Rival and Wood 2015, Energies 8, 2438; Torres and Mueller 2004;
   Holmes), Wagner's wedge impact for slamming, Ochi's threshold speed for a slam. */
const WX = {
  // U: mean wind over an hour at 10 m, m/s; Hs, Tp: the sea; mode: how she is sailed (SEA.modes)
  weathers: [
    { id: 'breeze', name: 'Fresh breeze, F6', note: 'sailing hard', U: 12, Hs: 2, Tp: 7, mode: 'heavy' },
    { id: 'gale', name: 'Gale, F8', note: 'sailing on, reefed', U: 19, Hs: 4, Tp: 8, mode: 'light' },
    { id: 'storm', name: 'Storm, F10', note: 'bare poles', U: 26, Hs: 8, Tp: 12, mode: 'drift' },
    { id: 'breaking', name: 'Storm, F10, steep breaking seas', note: 'bare poles, knockdowns', U: 26, Hs: 8, Tp: 10, mode: 'drift' },
    { id: 'anchor', name: 'Violent storm, F11, at anchor', note: 'sheltered water, wind from any side', U: 30.5, Hs: .5, Tp: 4, mode: 'drift' },
  ],
  minutes: 4, more: 12, warm: 25, dt: 1/60, seed: 5,   // minutes of weather from each of the five directions, and more from the worst, after s of build-up
  horizon: 3*3600,                                 // the largest load is given for this long in that weather, s
  // the usual extreme-value line (Gumbel) from minutes to hours reads high here, since hard gusts stall the panels: its slope is cut to what
  // full three-hour runs gave [C 2026-12-23: 0.73-1.0 over eight cases, so good to about 15 %]
  slope: .85,
  zeta: .015,                                      // structural damping, fraction of critical, tubes in fittings [E]
  air: 1.225, z: 3,                                // height of the panels above the sea, for the wind
  // Under bare poles the wind on mast, rigging, furled sails, hull and house still heels her: drag area times height above the hull's grip on the water, m³ [E]:
  // mast 2.5 m² x 7.5 m, furled genoa 2 x 8, rigging 0.6 x 7, boom and cover 1.4 x 2.5, hull and house 11 x 0.9
  windage: 52,
  upwash: { beam: 10, along: 5 },                  // degrees the air is turned up over the hull side, and over bow or stern, where the panels are [E]
  tubeCd: 1.2, fittingShare: 1.15,                 // drag of a round tube, and the fittings' extra area [E]
  plate: { kp: { ahead: 2.1, beam: 1.05 }, stall: 35, full: 45, max: 1.6, cn: 1.15 },   // C_N = sin a (kp cos a + pi sin a), at most max, to the stall, then falling to cn
  crest: { arm: .9, sway: .9 },                    // m above the centre of gravity where a breaking crest pushes; added mass in sway [E]
  // where the hull slams: station, length and half-width of bottom that hits, its deadrise (degrees), from the hull lines; least speed for a slam (Ochi)
  slams: [{ x: 7.4, len: 1.8, b: .85, rise: 37 }, { x: .8, len: 1.2, b: .8, rise: 16 }], slamSpeed: .95,
  // S-N line, stress range in MPa at 2 million cycles and slope m, with no lower limit since salt water takes that away. Welded tube joints 40;
  // tube clamped by set screws or with an M6 bolt through it 55 [E]. Life halved for salt spray (a third is measured for steel under water) [E]
  fatigue: { fat: { welded: 40, fitted: 55 }, cycles: 2e6, m: 3, salt: 2,
    // hours a year in each weather, for a boat that is used hard [E]
    year: [{ U: 8, Hs: 1, Tp: 5, mode: 'light', h: 700 }, { U: 11, Hs: 2, Tp: 7, mode: 'heavy', h: 400 }, { U: 15, Hs: 3, Tp: 8, mode: 'heavy', h: 100 }, { U: 20, Hs: 5, Tp: 10, mode: 'light', h: 20 }, { U: 26, Hs: 8, Tp: 12, mode: 'drift', h: 2 }], headings: ['bow', 'beam', 'stern'], minutes: 3 },
};
