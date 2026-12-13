# Findings: Unit B sims vs a Chem 30 class notes package (2026-12-12)

**Instrument:** `project-audit`, correctness family. The source is a class
fill-in notes package for Unit 30-B, filed privately in `tutoring-sources`
(`notes/chem30-unit-b-electrochem-notes.md`; no student or teacher
identifiers). Its printed answer keys were checked by hand against the Data
Booklet first, and all of them are right. Then every worked and practice
question a sim can take was run through the `chem/` functions in a Node
script: `spontaneity`, `balancing` (half-reaction, typed oxidation-number and
analysis modes), `electrolysis` (prediction and Faraday) and `cells`.
**Not done:** no browser pass. Every result below comes from the chem
functions, not the rendered page.

## Audit: typed balancing by oxidation numbers, water already in the skeleton
**Verdict:** FAIL, now fixed.
**Finding:** The notes' worked example `H2S + O2 -> SO2 + H2O` (p21) came out
as `3 O2 + 2 H2S + 4 H2O(l) -> 6 H2O(l) + 2 SO2`. It balanced, but it had water
on both sides. The cause: `pairHalves` pairs O2 with the typed H2O, and
`waterAndHydrogen` then added water to the left without cancelling it against
the right. The half-reaction presets already had a "water on both sides"
assertion, but typed equations had none.
**Fix:** `cancelAcross` in `waterAndHydrogen` (`balancing.js`). The result is
now `3 O2 + 2 H2S -> 2 SO2 + 2 H2O`. Guarded by
`test_balancing_typed_water_cancels_across`, which fails with the fix
stashed.

## Audit: readouts on the notes' questions
**Verdict:** PASS.
- `spontaneity`: HNO3 + CuSO4 gives no reaction (key p15 Q4).
  KMnO4 + acidified Fe²⁺ gives +0.74 V. Acidified Cr2O7²⁻ + Sn²⁺ gives +1.08 V,
  with SnCl2 standing in for the notes' SnBr2. Ag⁺ + Zn gives +1.56 V.
  Cl2 + I⁻ gives I⁻ oxidized (p18 Q6). Zn + HCl and Al + Cu²⁺ are both
  spontaneous.
- `balancing`: these match the notes and their keys: the breathalyzer,
  CrO4²⁻ + Cl⁻, As4 + OCl⁻, S2O3²⁻ + OCl⁻ (key p20), H2S + H2O2 → S8,
  ClO3⁻ + I2 (30 e⁻, p22), and the half-reactions Cu → Cu2O, Cl2 → ClO4⁻
  (14 e⁻), NO2⁻ → NO3⁻ (basic), NO3⁻ → HNO2 and S → SO2 (key p19). The
  oxidation numbers of HClO4, HClO, HClO2, Cl2, XeF2, XeO3, N2O, N2O4 and
  HCO3⁻ match keys p8; C3H8 gives a fraction, as the notes say. The analysis
  mode gets 3Cu + 2NO3⁻ (N decreases by 3) and Fe + Sn⁴⁺ (Fe is the RA)
  right.
- `electrolysis`: KI gives −1.37 V. 12.0 A for 40.0 min gives 9.48 g Cu.
  1.00 g Zn at 0.400 A takes 123 min (key p42).
- `cells`: Cu|Ag gives +0.46 V (key p33 Q1); Zn|Cu gives +1.10 V.

## Audit: conventions the notes teach that the sims don't follow
**Verdict:** WARN. Each item needs an owner decision; none is a wrong number
on screen.
1. **Chloride anomaly.** The notes teach it as a rule (p36): in electrolysis,
   Cl⁻ is the SRA over H2O. The worked examples use NaCl(aq) and CoCl2 with
   Pb electrodes. `electrolysis` and `cells` leave chlorides out
   (DECISIONS 2026-09-25), so the notes' brine and CoCl2 examples can't be
   built. A rule-based Cl⁻ preference would let them in without showing the
   table and the lab disagreeing.
2. **Oxidation numbers of salts with two unfixed elements.** The notes' p7
   example `(NH4)2SO4` is refused ("not set by the rules"), and so is CuSO4.
   That blocks the notes' disproportionation Cu2O + H2SO4 → Cu + CuSO4. This
   is the S17 "metal nitrates" item; the notes are evidence that a class
   expects it.
3. **Disproportionation** (p23: Cl2 + OH⁻, H2O2, Cu2O). The typed mode
   refuses by design, and the half-reaction mode has fixed skeletons only. So
   only the `h2o2` analysis preset covers this topic.
4. **Molecular equations.** The notes balance `Cu + HNO3 → Cu(NO3)2 + NO2 + H2O`
   by oxidation numbers (p21). The typed mode asks for net ionic
   (`test_balancing_typed_skeleton_equation_by_oxidation_numbers` asserts the
   refusal). That's deliberate, but students will type the molecular form.
5. **Water in voltaic cells:** settled 2026-12-13. The notes' 5-step method
   lists H2O for any (aq) mixture (p12), but their voltaic examples are blank.
   The owner's filled-in notes (p27 cells, p30) list only the entities the
   question names: H2O appears only inside the MnO4⁻ half-reaction, copied
   from the table. This matches the current convention
   (`test_cells_water_is_listed_only_with_a_supply`). No cell in pp. 24–37
   would change with water (p30 Q2's Zn²⁺ is −0.76 V, just above water's
   −0.83 V), so this is the class's habit, not a deciding answer.

## Coverage gaps: topics in the notes with no sim
- Building a redox table from reaction data or a reaction grid (pp. 10–12):
  already queued in TODO as the `spontaneity` "build the table from
  observations" mode.
- Redox titration stoichiometry (pp. 15–18): `titration` is acid–base only.
- The voltaic vs electrolytic summary table, and corrosion and cathodic
  protection (pp. 35–39). These are conceptual, so they may not need a sim.
- The number of electrons from It/F (p42 Eg 2) needs Avogadro's constant,
  which `DATA_SHEET.md` records as not printed in the booklet. The notes
  (p41) tell students to build the formulas from "pg 2 of Data Book".
  Re-check the booklet page before deciding anything.

## What this run got wrong
- My first read of the probe output called the H2S + O2 result "balanced",
  which it was. I only saw the water on both sides when I read the equation
  as a student would write it. The tally check that my own probe relied on
  is the same check that let this bug through the tests.
- The stand-ins (SnCl2 for SnBr2, KI for NaI, CuSO4 for Cu(NO3)2) test the
  method, not the notes' exact mixtures. A Br⁻ spectator could in principle
  change the SRA: Br⁻ (1.07) is still a weaker RA than Sn²⁺ (0.15), so the
  result holds here. I checked that by hand, not in the sim.
- I made no browser check. A readout could still be formatted wrongly
  (sig figs, signs) on the page even though the chem function is right.
