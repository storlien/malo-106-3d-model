/* ===== Interior, part 1: layout =====
   The interior is a separate viewer. Its code lives only in model/interior/ and reads the hull and deck through the
   model's globals; nothing in model/js depends on it.
   Positions come from the brochure's accommodation plan, scaled to the model (the mast lands at 6.17 m on both),
   and from the owner's photos. Boat frame: x forward from the transom, y up from the drawing's waterline, z to starboard.
   [B] brochure plan, [P] owner's photos, [E] estimate, [M] the owner's tape measure. A photo file name in the tag
   (e.g. [saloon-port.jpg]) means the value was read off that photo in photos/interior/, scaled by known sizes around it. */
const INT = {
  sole: -0.38,            // [E] saloon sole, which gives about 1.8 m headroom under the coachroof ("full standing height" [B])
  foreSole: -0.38,        // [M owner] the forward cabin sole is level with the saloon's, no step
  aftSole: -0.38,         // [B] head and aft-cabin floors are level with the saloon sole
  lining: 0.022,          // hull lining thickness

  saloon: { aft: 4.04, fwd: 6.30 },                       // [B]
  dinette: { aft: 4.06, fwd: 6.25, inner: 0.72, legInner: 0.12, seat: 0.43, cushion: 0.10, back: 0.46 },   // port U [B][P], heights above the sole; inner (front of the long seat) 0.72 [saloon-port.jpg], the brochure plan gives 0.70
  table: { aft: 4.69, fwd: 5.63, port: -0.66, stbd: 0.06, height: 0.76, leaf: 0.30 },   // [B][P] with a drop leaf to starboard
  settee: { aft: 4.06, fwd: 6.25, inner: 0.62 },          // starboard [B][P], curved at its forward end
  pole: { x: 4.00, z: 0.57, r: 0.032 },                   // [P] mahogany pole at the aft end of the saloon, holding up the deck
  lockers: { bottom: 0.57, top: 1.00, depth: 0.30 },      // [P] lockers and bookshelves above the settee backs, up under the side deck (heights in the boat frame)

  forwardBulkhead: 6.30, mastPost: { aft: 6.16, fwd: 6.44, half: 0.05 }, door: { port: 0.05, stbd: 0.515 }, wardrobe: { aft: 6.30, fwd: 6.737, inner: 0.54 },   // [B] hanging lockers each side of the door
  vBerth: { aft: 6.737, aftHull: 6.91, fwd: 8.86, height: 0.78, floorFwd: 7.296, floorHalf: 0.54, noseHalf: 0.20 },   // [B][P] the fronts close in from floorHalf to the chest of drawers (forepeak.jpg), the aft edge slants forward to aftHull at the hull; above the forward-cabin sole

  galley: { aft: 2.94, fwd: 3.93, inner: -0.80, legAft: 3.55, legInner: -0.10, height: 0.90 },   // port, L-shaped: outboard counter, and a forward leg reaching in to the steps [B][P]
  stove: { x: 3.22, z: -0.80 },                           // [B][P] gimballed cooker with oven in the outboard counter, facing the centreline
  sinks: [[-0.612, 0.105], [-0.30, 0.143]], sink: { x: 3.71, half: 0.13, deep: 0.16 },   // [B] two in the forward leg, side by side: z and half-width of each, the larger inboard
  nav: { aft: 2.94, fwd: 4.04, inner: 0.85, innerFwd: 0.64, seatFwd: 3.46, seat: 0.43, table: 0.78, wallOff: 0.15, drawersAft: 3.75 },   // starboard, the navigator faces forward [B]; the table runs on to the partition behind the settee, four drawers under its forward end facing the walkway, open leg space aft of them [P saloon-starboard.jpg][B photo]
  // Aft end, from the owner's marked-up brochure plan (2026-11-24): ladder on the centreline between the head and the aft cabin,
  // each with an angled door in its forward inboard corner
  steps: { topX: 2.32, botX: 2.76, z: 0.0, half: 0.26, treads: 4 },   // [B] companionway ladder, rising aft
  head: { aft: 1.80, fwd: 2.95, inner: 0.31, floorAft: 2.30, door: [[2.77, 0.31], [2.95, 0.90]], toilet: [2.04, 0.60], basin: [2.37, 2.90] },   // starboard aft [B][P]; its inboard wall just outboard of the cockpit footwell, like the aft cabin's
  aftCabin: { fwd: 2.37, inner: -0.27, berth: 0.40, floorFwd: 2.74, wall: -0.31, door: [[2.74, -0.31], [2.95, -0.78]] },   // port aft: berth, then a standing area [B][P]

  // [M 2026-12-13] double berth on top of the 220 l diesel tank: 0.62 m above the sole (without mattress), 1.10 m wide at its widest, where the
  // extension meets the closet; 1.50 m long, 1.85 m with the extension along the hull. The extension ends at the closet where the brochure plan
  // has it [B] (the hull gives 1.07-1.10 m there). The aft wall may not stand under the cockpit's open floor, so until the side benches are
  // measured again the berth is cut short there [E].
  aftBerth: { inner: 0.31, height: 0.62, mattress: 0.12, width: 1.10, length: 1.50, extLength: 1.85, extEnd: 2.62, extInner: 0.95, closet: 0.25 },
  // Tanks from Malö's wiring and tank drawing [B], both 220 l stainless steel [M owner]. Each tank runs from just aft of the
  // ladder towards the stern, from 0.40 m off the centreline out to the hull; its top height is solved for 220 l.
  tanks: [
    { name: 'Diesel', side: -1, fwd: 2.26, aft: 0.80, inner: 0.40, litres: 220, label: 'FUEL' },     // under the aft-cabin berth
    { name: 'Water', side: 1, fwd: 1.76, aft: 0.40, inner: 0.40, litres: 220, label: 'WATER' },     // under the cockpit locker, aft of the head
  ],
  colours: { mahogany: '#8a3f1e', trim: '#6e2f14', cushion: '#aebdc6', headliner: '#f1ede4', laminate: '#d9e0e4', sole: '#7a4524', holly: '#e0c79a' },   // [P]

  // ----- Joinery details read off the owner's photos; heights are above the sole they stand on -----
  rail: 0.92,                    // [saloon-port.jpg] top of the rounded mahogany rail round the seat backs
  partition: 1.12,               // [galley.jpg] top of the partition between the galley and the dinette, rail and all
  fwdLegInner: -0.045,           // [B] the dinette's forward leg reaches past the centreline, to the starboard face of the mast post; its back stops at the post [saloon-wide.jpg]
  pole2: { x: 4.00, z: -0.12 },  // [M owner] the second pole, at the inboard end of the galley partition, stands straight across from the first
  poleBeam: { width: 0.075, thick: 0.018 },   // [M owner] a strip of wood across the ceiling where the two poles meet it; size [E]
  backrest: { thick: 0.09, tilt: 0.14, height: 0.40, cols: 3, rows: 2 },        // [saloon-port.jpg] separate panels, two rows of three buttons
  cushionLook: { radius: 0.034, crown: 0.012, tuft: 0.017, pitch: 0.22 },        // [saloon-port.jpg] piped edges, buttons about 22 cm apart
  curves: { fwd: 0.38, aft: 0.42 },                                                           // [saloon-wide.jpg][saloon-starboard.jpg] plan radius of the coaming's rounded corners
  shelf: { width: 0.58, height: 0.25, corner: 0.075, bar: 0.085, depth: 0.24 }, // [saloon-port.jpg] stadium-shaped bookshelf openings with a bar across
  locker: { door: 0.26, stile: 0.045, hole: 0.0115 },                           // [saloon-port.jpg] raised-panel doors, round finger hole in the top rail
  tableLook: { corner: 0.08, thick: 0.034, foot: 0.17 },                        // [saloon-port.jpg] rounded corners, thick rounded edge, round grey foot
  bulkheadFittings: { painting: [-0.70, 1.33, 0.42, 0.28], clocks: [0.74, 1.30], lamps: [[-1.02, 1.12], [0.95, 1.10]] },   // [saloon-wide.jpg][saloon-starboard.jpg] z, height, size
  galleyLook: { recess: [2.99, 3.45], worktop: 0.04, sliding: [2.97, 3.53], slidingTop: 1.30 },     // [galley.jpg] cooker recess (x), worktop thickness, sliding-door locker (x) and the top of its doors, under the light
  headLook: { vanity: 0.80, toiletBase: 0.13, ledge: 1.00, mirror: 0.125 },     // [heads.jpg] white moulded top, raised toilet base, ledge under the mahogany band
  foreLook: { chest: 0.40, lockerBottom: 1.00, lockerTop: 1.26 }, // [forepeak.jpg] chest of four drawers, lockers both sides with a flat, open top well below the deck [M owner]; the heights are [E] until measured from the model's sole
};
