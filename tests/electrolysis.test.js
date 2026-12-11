import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as X from '../site/js/chem/electrolysis.js';
import { elements } from '../site/js/chem/elements-data.js';
import { halfReactions } from '../site/js/chem/redox-data.js';
import { F } from '../site/js/chem/constants.js';

const near = (a, b, tol = 1e-9) => assert.ok(Math.abs(a - b) <= tol, `${a} vs ${b}`);
const cell = (id, metal = false) => X.predict(X.speciesPresent(X.electrolytes.find((e) => e.id === id), metal));
const names = (side) => side.map(([, s]) => s);

test('test_elements_molar_masses_match_alberta_data_booklet', () => {
  // Spot checks against the booklet's periodic table (docs/DATA_SHEET.md §1.8).
  assert.equal(Object.keys(elements).length, 111);
  const pinned = { H: 1.01, C: 12.01, N: 14.01, O: 16.0, Na: 22.99, Cl: 35.45, Cu: 63.55, Zn: 65.41, Ag: 107.87, I: 126.9, Pb: 207.2, U: 238.03 };
  for (const [sym, M] of Object.entries(pinned)) assert.equal(elements[sym].M, M, sym);
  assert.ok(elements.Tc.isotope && elements.Tc.M === 98);
  for (const [sym, e] of Object.entries(elements)) assert.match(sym, /^[A-Z][a-z]?$/, `${e.Z}`);
});

test('test_molar_mass_from_formula', () => {
  near(X.molarMass('H2O(l)'), 18.02, 1e-9);
  near(X.molarMass('I2(s)'), 253.8, 1e-9);
  near(X.molarMass('C6H12O6(s)'), 180.18, 1e-9);
  near(X.molarMass('Ca(OH)2(s)'), 74.1, 1e-9);
  near(X.molarMass('SO4^2-(aq)'), 96.07, 1e-9);
});

test('test_electrolysis_copper_sulfate_predicts_soa_and_sra', () => {
  // Present: Cu²⁺, SO₄²⁻, H₂O. SOA Cu²⁺ (+0.34 V) beats H₂O (−0.83 V);
  // SRA H₂O (+1.23 V) is the only reducing agent. E°cell = 0.34 − 1.23 = −0.89 V.
  const c = cell('CuSO4');
  assert.deepEqual(names(c.cathode.red), ['Cu(s)']);
  assert.deepEqual(names(c.anode.ox), ['O2(g)', 'H^+(aq)']);
  near(c.E, -0.89);
  near(c.minVoltage, 0.89);
});

test('test_electrolysis_predictions_follow_the_table', () => {
  // KI: water reduced (−0.83 V beats K⁺ −2.93 V), I⁻ oxidized (+0.54 V beats H₂O +1.23 V).
  const ki = cell('KI');
  assert.deepEqual(names(ki.cathode.red), ['H2(g)', 'OH^-(aq)']);
  assert.deepEqual(names(ki.anode.ox), ['I2(s)']);
  near(ki.E, -1.37);
  // Na₂SO₄: water at both electrodes, −0.83 − 1.23 = −2.06 V.
  const na = cell('Na2SO4');
  assert.deepEqual(names(na.cathode.ox), ['H2O(l)']);
  assert.deepEqual(names(na.anode.red), ['H2O(l)']);
  near(na.E, -2.06);
  // ZnSO₄: Zn²⁺ (−0.76 V) is just above water (−0.83 V), so zinc plates.
  assert.deepEqual(names(cell('ZnSO4').cathode.red), ['Zn(s)']);
  // Copper electrodes in CuSO₄ (refining): the Cu anode (+0.34 V) is the SRA, 0.00 V.
  const refine = cell('CuSO4', true);
  assert.deepEqual(names(refine.anode.red), ['Cu(s)']);
  near(refine.E, 0);
  // No metal electrodes on offer for KI: the option changes nothing.
  assert.deepEqual(cell('KI', true), ki);
});

test('test_electrolysis_faraday_worked_example', () => {
  // 1.00 A for 30.0 min through CuSO₄(aq): Q = It = 1.00 × 1800 = 1.80 × 10³ C,
  // n(e⁻) = 1800 / (9.65 × 10⁴) = 0.018653 mol, n(Cu) = n(e⁻)/2 = 0.0093264 mol,
  // m(Cu) = 0.0093264 × 63.55 = 0.593 g; n(O₂) = n(e⁻)/4 = 0.00466 mol.
  const Q = X.charge(1.0, 30.0 * 60);
  near(Q, 1800);
  const ne = X.electronMoles(Q);
  near(ne, 1800 / 96500);
  const c = cell('CuSO4');
  const cu = X.electrodeAmounts(c.cathode, ne, true).find((r) => r.species === 'Cu(s)');
  near(cu.n, ne / 2);
  assert.equal(cu.m.toPrecision(3), '0.593');
  const o2 = X.electrodeAmounts(c.anode, ne, false).find((r) => r.species === 'O2(g)');
  near(o2.n, ne / 4);
  assert.equal(o2.m, null); // a gas: amount only
  // Refining: the Cu anode loses what the cathode gains.
  const r = cell('CuSO4', true);
  const lost = X.electrodeAmounts(r.anode, ne, false).find((x) => x.species === 'Cu(s)');
  assert.equal(lost.sign, -1);
  near(lost.m, cu.m);
});

// Nelson Chemistry 12, section 10.3 (source `nelson-chem12` in tutoring-sources;
// pNNNN = PDF page; answers in the margin or Appendix E p0812). Every value was
// checked against the rendered page. Nelson's F (9.65 × 10⁴ C/mol) and molar
// masses agree with the booklet. `printed` rounds to the sig figs Nelson prints.
const printed = (x, want, sig, label) =>
  assert.equal(Number(x.toPrecision(sig)), want, `${label}: ${x} vs ${want}`);
const lookup = (ox, red) => {
  const h = halfReactions.find((r) => r.ox.some(([, s]) => s === ox) && r.red.some(([, s]) => s === red));
  assert.ok(h, `${ox}/${red} not in the booklet table`);
  return h;
};
// Amount of `species` per mole of electrons at that electrode.
const perElectron = (half, species, reduction) =>
  X.electrodeAmounts(half, 1, reduction).find((r) => r.species === species).n;
const MIN = 60;
const HOUR = 3600;

test('test_electrolysis_nelson_chem12_section_10_3_charge_and_electrons', () => {
  // p0742 SP: 300 kA for 24 h → 2.6 × 10¹⁰ C
  printed(X.charge(300e3, 24 * HOUR), 2.6e10, 2, 'p0742 SP');
  // p0743 Practice 1–4
  printed(X.charge(1.5, 30), 45, 2, 'p0743 Q1');
  printed(87.6 / 22.5, 3.89, 3, 'p0743 Q2'); // I = q/t
  printed(X.charge(250e-3, 28.5), 7.13, 3, 'p0743 Q3');
  printed(375 / 1.6 / MIN, 3.91, 3, 'p0743 Q4'); // t = q/I
  // p0743 SP: 0.150 A for 1.25 h → 6.99 × 10⁻³ mol e⁻
  printed(X.electronMoles(X.charge(0.15, 1.25 * HOUR)), 6.99e-3, 3, 'p0743 SP');
  // p0744 Example 1: 1.74 A for 10.0 min → 0.0108 mol; Example 2: 0.100 mol at 3.50 A → 46.0 min
  printed(X.electronMoles(X.charge(1.74, 10 * MIN)), 0.0108, 3, 'p0744 Ex1');
  printed((0.1 * F) / 3.5 / MIN, 46.0, 3, 'p0744 Ex2');
  // p0744 Practice 5–7
  printed(X.electronMoles(X.charge(1.9, 35 * MIN)), 0.041, 2, 'p0744 Q5');
  printed((0.146 * F) / 1.24 / HOUR, 3.16, 3, 'p0744 Q6');
  printed((0.015 * F) / (20 * MIN), 1.2, 2, 'p0744 Q7');
  // p0748 Q1: 0.300 A for 15.0 min → 2.80 mmol
  printed(X.electronMoles(X.charge(0.3, 15 * MIN)) * 1000, 2.8, 3, 'p0748 Q1');
});

test('test_electrolysis_nelson_chem12_section_10_3_half_cell_stoichiometry', () => {
  const Cu = lookup('Cu^2+(aq)', 'Cu(s)');
  const Ag = lookup('Ag^+(aq)', 'Ag(s)');
  const Zn = lookup('Zn^2+(aq)', 'Zn(s)');
  const Ni = lookup('Ni^2+(aq)', 'Ni(s)');
  const Al = lookup('Al^3+(aq)', 'Al(s)');
  const Mg = lookup('Mg^2+(aq)', 'Mg(s)');
  const Co = lookup('Co^2+(aq)', 'Co(s)');
  const Sn = lookup('Sn^2+(aq)', 'Sn(s)');
  const Cl = lookup('Cl2(g)', 'Cl^-(aq)');
  const PbSO4 = lookup('PbSO4(s)', 'Pb(s)');
  const mass = (half, species, ne, reduction) =>
    X.electrodeAmounts(half, ne, reduction).find((r) => r.species === species).m;
  const ne = (I, t) => X.electronMoles(X.charge(I, t));

  // p0745 SP: Cu at 12.0 A for 40.0 min → 9.48 g
  printed(mass(Cu, 'Cu(s)', ne(12, 40 * MIN), true), 9.48, 3, 'p0745 SP');
  // p0746 Example: 0.175 g Ag in 10.0 min → 0.261 A
  const neAg = 0.175 / X.molarMass('Ag(s)') / perElectron(Ag, 'Ag(s)', true);
  printed((neAg * F) / (10 * MIN), 0.261, 3, 'p0746 Ex');
  // p0746 Practice 8: Zn oxidized, 0.500 A for 10.0 min → 0.102 g
  printed(mass(Zn, 'Zn(s)', ne(0.5, 10 * MIN), false), 0.102, 3, 'p0746 Q8');
  // p0747 Practice 9–13 (answers in the visible margin box; the text layer also
  // holds a hidden older box that says 12(c) 92.1 %).
  // 9(a) Cr³⁺ + 3e⁻ → Cr is not in the booklet table; Nelson's half-reaction.
  const Cr3 = { ox: [[1, 'Cr^3+(aq)']], e: 3, red: [[1, 'Cr(s)']] };
  printed(mass(Cr3, 'Cr(s)', ne(54, 45 * MIN + 30), true), 26, 2, 'p0747 Q9a');
  const neNi = 0.25 / X.molarMass('Ni(s)') / perElectron(Ni, 'Ni(s)', true);
  printed((neNi * F) / 0.54 / MIN, 25.4, 3, 'p0747 Q9b');
  // 10: molten AlCl₃, 5.40 g Al at the cathode → 21.3 g Cl₂ at the anode
  const neAl = 5.4 / X.molarMass('Al(s)') / perElectron(Al, 'Al(s)', true);
  printed(X.electrodeAmounts(Cl, neAl, false).find((r) => r.species === 'Cl2(g)').n * X.molarMass('Cl2(g)'), 21.3, 3, 'p0747 Q10');
  // 11: Cr₂O₇²⁻ + 14H⁺ + 12e⁻ → 2Cr + 7H₂O (student-built), 17.8 g in 2.20 h → 25.0 A
  const Cr6 = { ox: [[1, 'Cr2O7^2-(aq)'], [14, 'H^+(aq)']], e: 12, red: [[2, 'Cr(s)'], [7, 'H2O(l)']] };
  const neCr = 17.8 / X.molarMass('Cr(s)') / perElectron(Cr6, 'Cr(s)', true);
  printed((neCr * F) / (2.2 * HOUR), 25.0, 3, 'p0747 Q11');
  // 12(a): Sn at 3.46 A for 6.00 min → 0.766 g
  printed(mass(Sn, 'Sn(s)', ne(3.46, 6 * MIN), true), 0.766, 3, 'p0747 Q12a');
  // 13: 125 A·h oxidizes 483 g Pb (lead–acid anode) or 41.9 g Al
  const neBattery = X.electronMoles(X.charge(125, HOUR));
  printed(mass(PbSO4, 'Pb(s)', neBattery, false), 483, 3, 'p0747 Q13c');
  printed(mass(Al, 'Al(s)', neBattery, false), 41.9, 3, 'p0747 Q13d');

  // p0748 Section 10.3 Questions (answers p0812)
  const Cl2 = (n) => X.electrodeAmounts(Cl, n, false).find((r) => r.species === 'Cl2(g)').n * X.molarMass('Cl2(g)');
  printed(Cl2(ne(55e3, 8 * HOUR)) / 1e6, 0.58, 2, 'p0748 Q2'); // Mg (t)
  const neAg3 = 10 / X.molarMass('Ag(s)') / perElectron(Ag, 'Ag(s)', true);
  printed((neAg3 * F) / 1.8 / MIN, 82.8, 3, 'p0748 Q3');
  const neAl4 = 425e3 / X.molarMass('Al(s)') / perElectron(Al, 'Al(s)', true);
  printed((neAl4 * F) / (24 * HOUR) / 1e3, 52.8, 3, 'p0748 Q4'); // kA
  const neMg = ne(2.0e5, 18 * HOUR);
  printed(mass(Mg, 'Mg(s)', neMg, true) / 1e6, 1.63, 3, 'p0748 Q5a');
  printed(Cl2(neMg) / 1e6, 4.76, 3, 'p0748 Q5b');
  const nCo = X.electrodeAmounts(Co, ne(1.14, 2.05 * HOUR), true).find((r) => r.species === 'Co^2+(aq)').n;
  printed(nCo / 0.25, 0.174, 3, 'p0748 Q6'); // mol/L in 250.0 mL
  printed(25.72 - mass(Cu, 'Cu(s)', ne(0.876, 75 * MIN), false), 24.42, 4, 'p0748 Q7');
});
