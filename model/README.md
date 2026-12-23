# SY Alizée: 3D model

Open `../public/model/index.html` in a browser. It is one self-contained page and works offline.

## Changing the boat

1. Edit the numbers in `spec.js`. Every dimension lives there, tagged with its source.
2. Run `python3 model/build.py`.
3. Reload the page. Use **Brochure drawing** with the **Side** or **Top** view to compare against the builder's drawing in true scale. In the interior, **Top** keeps the deck off and lines the drawing up with the joinery.

Coordinates are metres: `x` forward from the transom, `y` up from the design waterline, `z` to starboard.

Source tags in `spec.js`: `[B]` brochure data, `[D]` scale drawing, `[P]` photos, `[E]` estimate, `[M]` measured on the boat. Replace `[P]` and `[E]` values with `[M]` as measurements come in.

The brochure drawing shows the optional 11.20 m reverse stern. Alizée has the standard 10.60 m stern, so the drawing's aft tip extends past her transom on purpose.

## Solar arch designs

In the **Solar arch** panel, choose a design, 2, 3 or 4 panels, the panel orientation, 25 or 32 mm pipe, 1, 2 or 3 fore-aft pipes under the panels, and 0, 1 or 2 panels per side hung along the lifelines. Heights, size, clearances, power and weight are measured from the finished geometry.

The vertical and angled arches are laid out so they can be built from catalogued fittings as well as welded:
- the chosen pipe angles are true angles to the frame tube they meet;
- every rail runs from one cross tube to another;
- the fore pipes stand on the toe rail and the rear pipes on the transom, well apart, so the pair takes the arch's leverage;
- the vertical arch's fore pipes stand on the middle of the wide stern toe rail; the transom is narrower, so the rear pipes stand inboard of them. Where a panel-edge rail runs within 15 cm inboard of the fore pipes there is no separate side rail: the fore pipes meet the cross tube over them, and every cross tube is as wide as the rails it carries;
- the rear pipes and forward stays stand in fore-and-aft planes. Where a panel-edge rail lies over the transom (`aftStrut.underRail`), the rear pipe stands right under it and meets it at a Y, with the aft cross tube `crossLead` beyond; otherwise it meets a cross tube square, whatever its slope;
- the fore pipes meet the side rails at a Y or a tee;
- the forward stays (vertical arch): the cross tube over the fore pipes runs on out over the toe rail, and from each end a 90° elbow turns the stay straight forward and down at 60° onto a 60° base taken as level on the wide stern toe rail. Nothing stands on the raised coaming round the cockpit. The rear truss is the rear pipes' size;
- every supporting pipe meets the pipes square or at 60°;
- every base and plate is through-bolted to a backing plate, so the feet are taken as fixed in the frame analysis.

To add a design, copy an entry in `solarArches.designs` in `spec.js`, change its `id`, name and numbers, and rebuild. Clearances under `warnGap` are flagged as tight. A link can open one configuration, for example `#arch=split&panels=4&layout=fore&pipe=32`.

## Deploying on Vercel

The site is the static folder `public/`, which is committed: the front page (copied from `site/`) at `/` and the 3D model at `/model/` (`public/model/index.html`). Vercel only serves that folder, so `photos/` is not published as part of the site. Run `python3 model/build.py` and commit the result before pushing a change.

## Files

- `spec.js`: all dimensions
- `js/20-hull.js`: hull, livery, keel, rudder, propeller
- `js/30-deck.js`: deck, cabin trunk, cockpit, windscreen, hatches, arch
- `js/40-canvas-rig.js`: canvas, rig, rails, stern and bow gear, and the radome on its Scanstrut SC20 mast mount with the 50100 adapter kit (the **Radar mount** view looks at it close)
- `js/45-solar-arch.js`: builds the solar arch designs and measures them
- `js/49-genoa-tack.js`: the genoa tacking past the mast and radome, animated, and how hard it works the radome at each height
- `js/48-radar-beam.js`: the radar beam from the Lowrance installation guide, shadows from the rig, and mast heights to compare
- `js/46-arch-strength.js`: supporting pipes, and a 3D frame analysis of the arch (stresses, sway, frequencies, foot loads); load cases in `solarArches.strength`
- `js/50-scene.js`: light, water, cameras, controls
- `sea/`: the **Sea trial** viewer, kept apart from the model. It reads the boat as configured (solar arch included) and nothing in `js/` depends on it.
  - `sea/10-sea-data.js`: published Malö 106 data, masses, sea states and coefficients
  - `sea/20-sea-hydro.js`: weight, hydrostatics and the righting-arm curve from the hull lines
  - `sea/30-sea-motion.js`: irregular waves and the heave, pitch and roll solver
  - `sea/40-sea-view.js`: the wave surface, the boat's motion and the panel
- `weather/`: the **Sea and wind test** of the solar arch. It rides on `sea/`, `fittings/` and `js/46-arch-strength.js`; nothing depends on it.
  - `weather/10-weather-data.js`: the five weathers, wind, plate and slamming data, yearly hours for wear, with sources and estimates marked
  - `weather/20-weather-engine.js`: gusts (ISO 19901-1), boat motion, wind and water loads over time, and the frame's answer by its natural modes; also run in background workers from its own source
  - `weather/25-force-arrows.js`: the force on every pipe end as arrows (push, pull, sideways, bend), for one load at a time in the Solar arch panel and live in the sea trial
  - `weather/30-weather-view.js`: the test in the Solar arch panel, "What if one pipe breaks?", and the live stress colours in the sea trial
- `interior/`: the **Interior** viewer, kept apart in the same way. Nothing in `js/` or `sea/` depends on it.
  - `interior/10-int-data.js`: layout positions and colours, from the brochure plan and the owner's photos
  - `interior/20-int-build.js`: procedural mahogany, teak-and-holly and fabric textures, varnish materials, joinery helpers, the hull lining, sole, headliner, port lights, hatches and cabin lights
  - `interior/21-int-saloon.js`: the dinette and drop-leaf table, starboard settee, lockers and bookshelves, forward bulkhead and door, grab poles
  - `interior/22-int-galley.js`: the galley with cooker, sink and drawers, the navigation station and the companionway steps
  - `interior/23-int-aft.js`: the head, the aft-cabin wall and door, and the aft berth
  - `interior/24-int-forward.js`: the hanging lockers and the forward cabin with its V-berth and chest of drawers
  - `interior/25-int-engine.js`: the Yanmar 3JH5E with KM35A gearbox, from Yanmar's installation drawing
  - `interior/26-int-tanks.js`: the 220 l diesel and water tanks, shaped to the hull
  - `interior/28-int-fit.js`: trims every interior surface to the inside of the hull
  - `interior/29-int-merge.js`: merges the parts per material to keep draw calls low, and draws depth first so hidden surfaces are not lit
  - `interior/30-int-view.js`: the places to look from and the panel
- `radio/`: the **HF antenna** layer, kept apart in the same way. It builds nothing until switched on and frees everything when switched off.
  - `radio/10-radio-data.js`: amateur bands, wire layouts and lengths, matching, conductor sizes and the sea
  - `radio/20-radio-mom.js`: a thin-wire method-of-moments solver over the sea: feed impedance, currents, losses and gain
  - `radio/30-radio-view.js`: the wire and its hardware, currents in the wire and rig, the beam pattern, and the panel; the solver runs in a Web Worker
- `fittings/`: 316 tube fittings for 25 and 32 mm tube sold on AliExpress, for designing the solar arch from parts that exist. Nothing in `js/` depends on it; `45-solar-arch.js` only calls the functions in `archHooks` after every change.
  - `fittings/10-fit-data.js`: one entry per listing and size, with the seller's drawn sizes in mm tagged `[L]` drawing, `[E]` estimate or `[M]` measured, and the tube ports worked out from them (`FIT_RULES` says how). Replace values with `[M]` as parts arrive.
  - `fittings/20-fit-build.js`: `buildFitting(f)` makes a 3D fitting from its catalog entry, in metres; `fitPortsM(f)` gives where tubes enter and stop.
  - `fittings/30-fit-view.js`: the **Fittings** viewer. It hides the boat and shows one fitting life size, with its ports, the seller's drawn sizes and their source tags, and the port table used for tube cut lengths. **Tubes in ports** adds tube stubs, and **Side by side** lines up every seller's version in that size. A link such as `#fit=tee90-32-luban` opens one fitting.
  - `fittings/40-fit-assembly.js`: `fitAssemble(members, supports, size)` builds a frame from the catalogued fittings. It finds where pipes meet and picks the fitting whose ports line up with them. Where a pipe lands on a tube at no catalogued angle, it lets a tee or Y into that tube and slides it up to `FIT_ASM.slideMax` (15 cm) to where the angle matches. Jaw slides, eye ends and swivels are left out (`FIT_ASM.skip`); only a joint nothing else fits gets a jaw slide and eye end, reported as an issue. A pipe stays one tube through the joints it passes while it is within `FIT_ASM.maxTube` (2 m), so couplers go in only where one pipe between joints is longer. It returns the cut list, stock tubes, parts list and every joint that does not fit.
    - The frame may mix tube sizes (`opt.sizes`, one per member). A joint is made in the size most of its tubes have, and a tube of another size is pinned on with a jaw slide of the joint's size and an eye end of its own. These are listed in `notes`, not as problems. Cut lists and stock tubes are kept per size.
    - `fitFeet(...)` puts every foot in a base. A support can name its base angle and stand `level` (no pad), `flat` (a thin pad on the transom), on a `wedge` pad on the transom, or on a level `shelf`. Otherwise, where the deck or transom does not meet the pipe at an angle bases are sold in (30, 45, 60 or 90° for 25 mm; 60 or 90° for 32 mm, since no seller makes a shallower 32 mm base), the base stands on a pad made to fit, with its front tilted by up to `FIT_ASM.pad.maxDeg`.
    - `fitStrength(asm, b)` checks the frame as built with the frame analysis of `46-arch-strength.js`. Solved with rigid joints, it shows which sockets the grub screws alone would let slip, along the tube or in twist; those get a bolt through fitting and tube. It then solves again with every other socket free to turn about its tube, as grub screws let it, and reports stresses, sway, frequencies and the bolt and grub loads. The holding values in `FIT_ASM.grip` are estimates. A jaw slide and eye end is a pin: it always turns, and its load is reported. Settings are in `FIT_ASM`.
  - `fittings/50-fit-arch.js`: **Build with: Fittings** in the Solar arch panel shows the chosen arch built that way, with red spheres where it does not fit, and the pads, parts, cut list, stock tubes and strength as built in the panel. **Rear pipe feet** chooses how the rear pipes stand on the transom (`solarArches.rearFeet` in `spec.js`), and their slope follows from it, so the rear angle is not offered then:
    - **25 mm, 30° bases on flat pads**: with 25 mm pipe the whole arch is 25 mm; with 32 mm the frame stays 32 mm and each rear pipe is pinned to it with a 32 mm jaw slide and a 25 mm eye end. The pad only tilts (3.5°) where tees and Ys have to meet the rear pipe at 60°: a rail it stands under, knee braces, rungs or side diagonals.
    - **60° bases on wedge pads**: rear pipes in the frame's size at 60°, each base on a wedge pad made to fit the transom (about 34° of tilt, 12–83 mm thick).

    A fore pipe can only meet the frame at an angle a Y has, so "At panel edge" is not offered either. **Stress colours** tint the tubes by how hard they work in the frame as built. A link can open it with `&build=fittings&feet=flat` or `&feet=wedge`.
  - `fittings/gallery.py`: `python3 model/fittings/gallery.py` writes `out/fittings-gallery.html`, every fitting with its ports marked (green: mouth, red: where the tube end stops), for checking shapes.
  - `fittings/check.js`: run `node model/fittings/check.js` after editing the catalog. It rejects impossible sizes and prints every fitting's ports.
  - Sources: `../research/fittings-dimensions.md` (tables) and `../research/fittings-notes.md` (raw readings per listing)
- `make_overlays.py`: extracts the drawing overlays from the brochure
