# Architecture

## 1. Shape

A static site with no build step and no dependencies. ES modules are served
as-is from `site/`, so GitHub Pages (or any static host) can publish the folder
directly, and tests import the same files the browser runs.

```
site/
├── index.html            home: renders the catalog
├── sim.html              one page for every sim: ?id=<catalog id>
├── css/style.css         tokens (light + dark), layout
└── js/
    ├── catalog.js        courses, units, sims — the single list
    ├── home.js           home page renderer
    ├── sim-page.js       loads js/sims/<id>.js into sim.html
    ├── chem/             pure functions, booklet units, no DOM   ← tested
    ├── lib/              canvas, controls, clock, format, colour
    └── sims/             one module per simulation: UI + drawing only
tests/                    node:test — chem, format, catalog, repo invariants
tools/                    serve.js (dev server), verify-sims.js (browser smoke test)
scripts/                  Python guards from the workflow template (stdlib only)
```

## 2. Layers and what each may do

| Layer | May | May not |
|---|---|---|
| `chem/` | maths, constants, booklet tables | touch the DOM, format numbers, know about pixels |
| `lib/` | DOM, canvas, formatting | contain chemistry formulas |
| `sims/` | wire controls → chem → drawing | compute a readout without a `chem/` function |
| `catalog.js` | list sims and units | import sim modules |

The rule that matters: **a number on screen traces to a tested `chem/`
function.** Rendering code can be wrong-looking; it cannot be wrong-valued.

## 3. The sim page contract

`sim-page.js` imports `js/sims/<id>.js` and expects:

- `equations`: `[{ html, what }]` — shown under "Key equations".
- `prompts`: `[html]` — shown under "Try this" (at least three).
- `legend` (optional): `[{ color, label }]`, `color` naming a `--c-*` token.
- `tallOnMobile` (optional): `true` gives the canvas a portrait aspect on phones
  for sims that stack two views.
- `mount(ui)`: builds the sim into `ui = { canvas, controls, readouts, transport }`.

`tests/catalog.test.js` checks every catalog entry against this contract, and
that no module in `sims/` is missing from the catalog.

## 4. Time and drawing

`lib/clock.js` runs one `requestAnimationFrame` loop per page. Simulated time
advances only while playing (times the speed setting); the frame callback runs
every frame regardless, so a paused sim still redraws when a slider moves.
Sims read control values each frame rather than keeping derived state, except
where a change must restart the run (`onChange` → reset).

Readouts come from closed-form answers (the textbook method), never from the
state of an animation. Where a sim shows particles moving at random (gases,
solutions, equilibrium), that motion is decoration: the counts it shows are
drawn from the computed values, and no readout reads the particles back.

## 5. Theming

Colours are CSS custom properties on `:root`, redefined for dark mode.
`lib/canvas.js` `theme()` reads them so canvas drawing follows the page theme.
Colour meanings are shared across sims so students learn one code:
`--c-reactant`, `--c-product`, `--c-element` (the zero of the formation
scale), `--c-exo` (warm: heat out) and `--c-endo` (cool: heat in), chosen with
`hess`; `--c-series-a`/`-b` are plain data series (calorimetry's water and
metal); `--c-electron`, `--c-cation` and `--c-anion` for
charge carriers (`voltaic`); `--c-danger` is the error box and warnings. The physics_sim vector tokens are gone.

## 6. Verification and deployment

- **Merge gate (`.github/workflows/tests.yml`)**: `node --test` plus the two
  Python doc guards. Offline, secret-free, dependency-free, so it cannot flake
  on an upstream outage and never gets ignored.
- **Browser smoke test (`tools/verify-sims.js`)**: headless Chromium over every
  page. Not on the gate — it needs a browser download there — so it is run
  locally before merging UI work (`npm run verify`). If UI regressions start
  slipping through, promote it to its own CI job rather than weakening it.
- **Deploy (`.github/workflows/deploy.yml`)**: on push to `main`, re-runs the
  unit tests, builds `site/` into `_site/` with `tools/build-site.js`, and
  publishes that to GitHub Pages. One-time setup: repository Settings → Pages →
  Source: *GitHub Actions*.
- **Cache busting (`tools/build-site.js`)**: Pages lets browsers cache every
  file for 10 minutes, so right after a deploy a fresh page could run against an
  old `catalog.js` ("the new sim isn't there"). The build stamps the stylesheet
  and entry scripts with `?v=<content hash>` and writes an import map into each
  HTML page that sends every module, including the sim page's dynamic import,
  to its hashed URL. Content hash rather than commit sha, so unchanged files
  stay cached; the same approach as edmonton-tax-viz's `scripts/build_site.py`.
  The HTML itself can't be stamped: a browser holding a stale page keeps its
  old map until max-age runs out or a hard refresh. `site/` stays unbuilt for
  local work (`npm run serve`); `npm run verify:built` checks the built output
  and fails on any unversioned `.js`/`.css` request.
- The workflow guards stay in Python (stdlib only, no `pip install`) as they
  came from the template; the one pytest file was ported to `node:test` so the
  repo has a single test runner.

## 7. Teaching models (deliberate simplifications)

Each is stated in the code where it lives and flagged to the student where it
could mislead.

- **Calorimetry** (`chem/calorimetry.js`): a perfect calorimeter — the metal
  exchanges heat with one chosen object only (water, air or the polystyrene
  foam cup, booklet c values); nothing else absorbs heat and none escapes.
  The one-object mode is Q = mcΔt with the student's own start and end
  temperatures; water is entered in mL at 1.00 g/mL (not in the booklet). The bomb mode is Q = CΔt with C (kJ/°C) given in the question, then Δ<sub>c</sub>H = −Q ÷ n; the constant-volume result is treated as Δ<sub>c</sub>H, as Chemistry 30 does. The approach to equilibrium on screen
  is an exponential with an arbitrary rate, for animation only; readouts use
  t<sub>f</sub> from heat lost = heat gained.
- **Fuel calorimetry** (`chem/fuel.js`): complete combustion of a booklet
  fuel under a can of water; the can absorbs nothing, and every loss is one
  fixed, illustrative efficiency per apparatus (open 40 %, insulated 70 %; the
  booklet prints none). The simulated thermometer reads to 0.1 °C and every
  readout is computed from that reading, so the efficiency readout differs from
  the set value by the reading's rounding only. The theoretical Δ<sub>c</sub>H°
  comes from `hess.js`, with the water as H₂O(g) by default. The given-values
  mode takes every number from the question (ΔcH, the object's mass and c,
  Δt or the efficiency) and solves for the efficiency, the fuel mass or Δt;
  only M comes from the booklet. A new fuel starts its ΔcH at the booklet value
  with H₂O(g). When the question gives no ΔcH, the mode writes the balanced
  combustion equation and takes ΔcH from ΔfH° (H₂O(g) by default, with a
  liquid toggle); the efficiency input defaults to 100 %.
- **Activation energy** (`chem/activation.js`): the booklet prints no
  activation energies, so E<sub>a</sub> (uncatalysed and catalysed) is the
  student's input and only ΔH (from the `hess.js` presets, H₂O(l)) is booklet
  data. The curve's shape is decoration; the readouts are
  E<sub>a</sub>(reverse) = E<sub>a</sub>(forward) − ΔH. A peak at or below the
  reactants or products is refused with a reason, not clamped.
- **Enthalpy of reaction** (`chem/hess.js`): fixed, balanced preset equations
  only — no free equation entry, which would need a parser and a balancer (a
  general chemistry engine). Standard conditions throughout: Δ<sub>r</sub>H° from
  the booklet's Δ<sub>f</sub>H° at 298.15 K, elements in their standard states
  at 0. Sums and differences print to 0.1 kJ (the addition rule, since the
  table is to 0.1 kJ/mol); ΔH = nΔ<sub>r</sub>H prints to 3 significant figures.
  The Hess-route animation is drawing only. The phase-change mode is
  ΔH = nΔ<sub>fus</sub>H or nΔ<sub>vap</sub>H with n = m/M: M from the booklet's
  periodic table, the molar enthalpy entered as given in the question (the
  booklet prints none), its sign set by the direction of the change. It also
  runs backwards: from the heat given for m grams to the molar enthalpy, or
  from the heat and molar enthalpy to the mass. A given molar enthalpy is
  entered to 0.01 kJ/mol and printed as entered. The given-equation mode takes
  a ΔH printed with an equation in the question (which may differ from the
  booklet's ΔfH° values, e.g. −96.4 vs −98.9 kJ for SO₂ + ½ O₂ → SO₃) and
  scales it by moles of reaction = n ÷ coefficient; the equation itself is
  not entered, only the one coefficient the student reads from it.
  The Hess mode also solves backwards for the unknown Δ<sub>f</sub>H° of the
  substance the reaction is quoted per (the fuel, for a combustion), from a
  Δ<sub>r</sub>H per mole given in the question; every other species keeps its
  booklet value (`unknownFormation`). The given value starts at the booklet's
  Δ<sub>r</sub>H, so an untouched slider solves back to the booklet Δ<sub>f</sub>H°.
  The stability mode ranks 3–5 compounds from the booklet's ΔfH° table,
  most stable = most negative ΔfH° (stability relative to the elements only;
  kinetic stability is out of scope). Random sets have distinct ΔfH° values;
  a hand-picked set with equal values accepts either order.
  The adding-equations mode (`combine`, `mismatches`, `additivity`) uses fixed
  preset questions: a target and two to four given equations, each with the
  ΔH the question prints (not recomputed from the booklet, and printed to that
  question's decimal places). The student reverses each and multiplies it by
  ½, 1, 2, 3 or 4; species cancel only when fully used up, and the target's ΔH
  shows only once the net equation matches it. No equation entry, as above.
- **Voltaic cells** (`chem/redox.js`): standard conditions only (1.0 mol/L,
  298.15 K), so E°<sub>cell</sub> is the table difference with no Nernst
  correction; the half-cells offered are the bench metal | ion couples plus the
  hydrogen half-cell (Group 1 and 2 metals past Mg would react with the water).
  E° values print to 0.01 V, as the table does. Electrode wear, the electron
  stream and the ion drift in the salt bridge are decoration and stop when
  E°<sub>cell</sub> ≤ 0.
- **Electrolysis** (`chem/electrolysis.js`): products are predicted strictly
  from the table (SOA and SRA among every species present, water included), so
  chloride electrolytes are left out: the table predicts O₂ but Cl₂ forms
  (overvoltage). E°<sub>cell</sub> at standard conditions; the minimum
  voltage is −E°<sub>cell</sub>, with no overvoltage. Gas products are reported
  in mol only, since the booklet prints no molar volume. Bubbles, the plating
  coat and the dissolving anode are decoration.
- **Assembling a cell** (`chem/cells.js`): the parts are bench electrodes (the
  metals of `spontaneity`, plus Pt, graphite and the hydrogen electrode),
  solutions without chlorides (the `electrolysis` reason) plus distilled water and
  sugar solution, a KNO₃ or sugar salt bridge or none, and a wire, voltmeter or
  power supply. Every missing or wrong part is reported, not blocked. An
  electrode that reacts with its own solution is flagged (water as the SOA left
  out, so Mg | Mg²⁺ still works), and no current goes through the wire. With no
  supply, water is **not** listed, as in Nelson's galvanic-cell analyses (pp.
  697–705), so matched half-cells give `voltaic`'s answer (Al | Mg is +0.71 V,
  not +1.54 V with water as the SOA). With a supply, water is listed, the +
  terminal's electrode is the anode, and the cell runs when the supply gives at
  least −E°<sub>cell</sub> (rounded to 0.01 V); a supply pushing the
  spontaneous way runs the cell as voltaic. Standard conditions, no overvoltage,
  no dissolved O₂. The electron stream, bridge ions, bubbles and electrode wear
  are decoration.
- **Balancing redox equations** (`chem/balancing.js`): preset skeleton
  half-reactions (one species each side, from textbook questions, not the
  booklet) balanced by the half-reaction method, one snapshot per step:
  the element other than O and H by lowest whole numbers, O with H₂O, H with
  H⁺, charge with e⁻, then in basic solution OH⁻ on both sides and water
  cancelled. Two halves combine through `netEquation()` in `redox.js`; two
  reductions or two oxidations are refused. Oxidation numbers apply F, Group 1,
  Group 2, H +1, O −2, Cl/Br/I −1 in that order until one element is left,
  which the species' charge sets; `assignSteps()` returns those steps for the
  single-species mode (a fraction for an average; two unfixed elements ask
  for the ions to be split, since the polyatomic-ion table is not transcribed).
  `algebra()` writes the student's lines for the last element (substitute,
  multiply out, collect, move across, divide), each with its reason.
  `RULES` is the full Chemistry 30 rule list the mode shows; each step's `id`
  names the rule it used (`also`: the hydride or peroxide exception).
  `balanceByOxidationNumbers()` balances two skeletons by oxidation-number
  change, sharing the atom, H₂O/H⁺ and basic steps with `balanceHalf()`; a
  test holds it to the half-reaction method's result for every pair.
  `parseEquation()` and `pairHalves()` turn a typed skeleton equation into the
  two skeletons it needs (the changing element's reactant and product).
  `parseSpecies()` reads typed formulas. `tally()` gives the atom and charge
  check shown in the readouts; the tilting balance is picture only.
- **Redox reaction predictor** (`chem/spontaneity.js`): a fixed list of 27
  reagents (metals, solutions, halogens), each entered as the entities the
  student lists; "acidified" adds H⁺ with no anion, and water is always
  present. `candidates()` in `redox.js` (shared with `electrolysis`) lists the
  OAs and RAs present, a multi-species agent only when all its partners are;
  ties on E° go by the booklet's row order. Only the single SOA–SRA pair
  reacts. E°net = E°(SOA) − E°(SRA), spontaneous only when > 0; one couple
  both ways (Cu with Cu²⁺) is "no net reaction". Where water is the SOA or
  SRA the result carries a rate caveat. Mixtures that would precipitate
  (Ag⁺ or Pb²⁺ with Cl⁻, Br⁻, I⁻; Pb²⁺ with SO₄²⁻) are declined. The moving
  electron is picture only.
- **Brønsted–Lowry predictor** (`chem/bronsted.js`): a fixed list of 15
  solutions, each entered as the entities the student lists (strong acids
  levelled to H₃O⁺, salts as ions, Na⁺ a spectator, water always present). Only
  the single strongest acid–base pair reacts, one proton, with no follow-on
  steps; there are no concentrations, so no pH. Products are favoured when
  K<sub>a</sub>(SA) > K<sub>a</sub>(conjugate acid of SB), the same test as "SA above
  SB on the table", and K<sub>eq</sub> is their ratio. An SA and SB from the same row
  (H₃O⁺ with H₂O, H₂O with OH⁻) is "no net reaction". The moving H⁺ is picture only.
- **Titration** (`chem/titration.js`): monoprotic analytes only, 1 : 1 with
  NaOH(aq) or HCl(aq). Readouts use the student method: V<sub>eq</sub> from
  n = cV; initial and equivalence pH from K<sub>a</sub> or K<sub>b</sub> =
  K<sub>w</sub>/K<sub>a</sub>, by the approximation when c > 1000 K and the
  quadratic otherwise (the booklet's rule); half-equivalence pH = pK<sub>a</sub>.
  The curve is the exact charge balance (dilution and water included), drawn
  only; between the marked points no Chemistry 30 hand method exists, so the
  flask's pH is labelled "read from graph" and shown to 0.1. The exact curve and
  the readouts agree to about 0.01 at the marked points, less closely at
  half-equivalence for the stronger weak acids (HF). An indicator "fits" when a
  printed range contains the equivalence pH. The flask colour blends linearly
  across the printed range, and the flow slows near V<sub>eq</sub>: both picture only.
- **Le Châtelier** (`chem/equilibrium.js`): four presets whose starting
  equilibrium concentrations are illustrative round numbers; K<sub>c</sub> is
  calculated from them (the booklet prints no K<sub>c</sub>). Δ<sub>r</sub>H comes
  from the booklet's Δ<sub>f</sub>H° via `hess.js`; the chromate ⇌ dichromate
  system has no Δ<sub>f</sub>H° for its ions, so it has no temperature stress, and
  its colours come from the booklet's p. 11 table. A temperature change multiplies
  or divides K<sub>c</sub> by 3 — illustrative, since the course has no formula for
  the new K<sub>c</sub>. Q and K<sub>c</sub> right after a stress are the student
  method; the new equilibrium is solved exactly at constant K<sub>c</sub>
  (bisection on the extent) and shown with "≈". The relaxation's time course,
  the particle positions and the NO₂ tint are picture only, and a stress pressed mid-shift starts from the equilibrium that shift is heading to (the in-flight shift completes at once); particle counts
  follow c × V.
- **Organic naming** (`chem/organic.js`): acyclic molecules only — a drawn
  chain of up to 10 carbons, one double or triple bond, up to four substituents
  (methyl, ethyl, propyl, halogens, one –OH). The parent chain is re-chosen by
  the textbook rules (–OH carbon, multiple bond, longest, most substituents), so
  it can differ from the chain drawn; anything the rules would name with a
  complex substituent (isopropyl, chloromethyl) or a parent over 10 carbons is
  refused with a message rather than misnamed. Names follow IUPAC 1993
  (but-2-ene, propan-2-ol), omitting locants only where no other position exists
  (ethene, propene, ethanol, chloroethane). The line diagram's geometry is picture only.
- **Periodic table** (`chem/periodic.js`): period, group, valence and total
  electrons all follow from Z. Valence electrons are counted for the main groups
  only (group number for 1–2, group − 10 for 13–18, helium 2); transition and
  f-block elements show "not assigned in Chemistry 20". Energy-level diagrams
  (2, 8, 8, 2) are drawn for Z ≤ 20 only, where that filling rule holds. Lewis
  symbols place one dot per side before pairing, so unpaired dots are the
  bonding electrons. Ions: metals take the booklet's charges; groups 15–17
  (which the booklet leaves "—") take −(8 − valence electrons). An ion's Lewis
  symbol is drawn only when it reaches a noble-gas count (not Pb²⁺, Sn²⁺).
- **Names and formulas** (`chem/naming.js`): only the booklet's ions. Metals
  with one printed charge take no Roman numeral; ions it does not list
  (bromate, Hg₂²⁺) are not offered. Binary molecular compounds only (two
  elements), plus a fixed list of common names. Formulas that read two ways
  (MnO₂ as oxide or peroxide) take the monatomic anion. The tiles on the
  canvas are counts, not structures.
- **Bonding** (`chem/bonding.js`): Lewis structures by bonding capacity only,
  so a molecule that needs a coordinate bond or an expanded octet is refused
  rather than drawn wrong. The shape drawing uses ideal VSEPR directions in an
  oblique projection (wedges and dashes); the angles for the pyramidal and bent
  shapes are approximate, and the sim says so. Polarity is the vector sum of
  bond dipoles, each ΔEN long; lone pairs add no dipole of their own.
  Molecules with more than one central atom go through `chem/structure.js`:
  a condensed formula read into a tree of heavy atoms (no rings), bond orders
  from the leaves in, the isomers of a molecular formula by enumerating trees,
  and 3-D directions built outward from one end of the main chain in a zigzag.
  The sim draws these as a flat Lewis structure (chain across, branches up and
  down); only the polarity uses the 3-D directions.
- **Intermolecular forces** (`chem/forces.js`): a qualitative comparison with two
  thresholds of its own (1.35× "similar" electrons, 3× a close call); it never
  quotes a boiling point, because the booklet prints none. The drawn links are
  a picture of which forces act, not of their strength.
- **Gases** (`chem/gases.js`): ideal gases only; a real gas's condensation is a
  caption, not an animation, because neither booklet prints a threshold.
  Typed values carry the sig figs they are written with, trailing zeros
  included; °C → K follows the addition rule (27 °C → 300 K, 3 sig figs), and
  a kelvin answer goes back to °C the same way (358 K → 85 °C). STP and SATP
  are definitions and never limit an answer. The particles are decoration:
  speed ∝ √T, spacing follows V, and wall hits are drawn, but no readout reads
  them. The lab mode ignores the water vapour in the collected gas, as the
  review questions do.
- **Dissociation** (`chem/dissociation.js`): ionic compounds dissociate
  completely; the booklet's solubility table only flags the slightly soluble
  ones, which cannot be made at 0.1 mol/L or more. Acids ionize by the
  booklet's acid table, the first proton only (H₂SO₄ → HSO₄⁻), so a strong
  acid's [H₃O⁺] equals c. Weak acids and bases get no concentrations, and the
  "1 in 4 ionized" drawn is illustrative. A molecular solute's polarity comes
  from `bonding`. Mercury(I) is Hg⁺ in `naming` and Hg₂²⁺ in the solubility
  table; the lookup maps one to the other.

## 8. Source material (textbooks, answer keys, student notes)

This repo is public, so source material never lives here. Textbook PDFs,
answer keys, review packages and student notes go in the **private** repo
`PeterFriedrich/tutoring-sources` (cloned at `~/tutoring-sources`), which
the four tutoring sites share: chemistry, physics, math-stats and
transition. Its README holds the intake rules. Source files stay on the
laptop and in Drive; only extracted text, a manifest and scrubbed notes are
tracked there. Extraction (text layer first, OCR as a fallback) runs on the
laptop.

What comes back here is derived facts only: a question's numbers, its answer
and a citation (`source_id` and page) in a test or a DECISIONS row. No
pasted textbook text, and nothing that identifies a student (students are
`S01`, `S02`…). Rejected: one private `-data` repo per site, which would
duplicate the extraction tools across four sites.
