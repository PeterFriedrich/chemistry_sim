import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../site/js/chem/redox.js';
import { halfReactions } from '../site/js/chem/redox-data.js';
import { count, netCharge } from './atoms.js';

const near = (a, b, tol = 1e-9) => assert.ok(Math.abs(a - b) <= tol, `${a} vs ${b}`);
const couple = (id) => R.couples.find((c) => c.id === id);
const cell = (a, b) => {
  const { cathode, anode } = R.assignElectrodes(couple(a), couple(b));
  return { cathode, anode, E: R.cellPotential(cathode.half.E, anode.half.E), net: R.netEquation(cathode.half, anode.half) };
};

test('test_redox_table_matches_alberta_data_booklet', () => {
  // Spot checks against the booklet, p. 7 (docs/DATA_SHEET.md §1.7).
  assert.equal(halfReactions.length, 49);
  const E = (ion, red) => halfReactions.find((h) => h.ox[0][1] === ion && h.red[0][1] === red).E;
  assert.equal(E('F2(g)', 'F^-(aq)'), 2.87);
  assert.equal(E('Ag^+(aq)', 'Ag(s)'), 0.8);
  assert.equal(E('Cu^2+(aq)', 'Cu(s)'), 0.34);
  assert.equal(E('H^+(aq)', 'H2(g)'), 0);
  assert.equal(E('Zn^2+(aq)', 'Zn(s)'), -0.76);
  assert.equal(E('H2O(l)', 'H2(g)'), -0.83);
  assert.equal(E('Li^+(aq)', 'Li(s)'), -3.04);
  assert.equal(E('Cr2O7^2-(aq)', 'Cr^3+(aq)'), 1.23);
  // The table runs strongest oxidizing agent first.
  for (let i = 1; i < halfReactions.length; i++) assert.ok(halfReactions[i].E <= halfReactions[i - 1].E, `row ${i + 1} out of order`);
});

test('test_redox_every_half_reaction_balances', () => {
  // Catches a mis-transcribed coefficient, charge or electron count.
  for (const h of halfReactions) {
    const label = `${h.ox.map((t) => t[1]).join(' + ')} (E° ${h.E})`;
    assert.deepEqual(count(h.ox), count(h.red), `atoms: ${label}`);
    assert.equal(netCharge(h.ox) - h.e, netCharge(h.red), `charge: ${label}`);
  }
});

test('test_voltaic_every_couple_is_in_the_table', () => {
  for (const c of R.couples) assert.ok(c.half, `${c.id}: no half-reaction found`);
});

test('test_voltaic_zinc_copper_worked_example', () => {
  // E°cell = E°cathode − E°anode = +0.34 − (−0.76) = +1.10 V; Cu²⁺ is the SOA.
  const c = cell('Zn', 'Cu');
  assert.equal(c.cathode.id, 'Cu');
  assert.equal(c.anode.id, 'Zn');
  near(c.E, 1.1);
  assert.deepEqual(c.net, { reactants: [[1, 'Cu^2+(aq)'], [1, 'Zn(s)']], products: [[1, 'Cu(s)'], [1, 'Zn^2+(aq)']], electrons: 2 });
});

test('test_voltaic_electron_balance', () => {
  // 2Ag⁺ + Cu → 2Ag + Cu²⁺, E°cell = 0.80 − 0.34 = +0.46 V
  const agcu = cell('Cu', 'Ag');
  near(agcu.E, 0.46);
  assert.deepEqual(agcu.net.reactants, [[2, 'Ag^+(aq)'], [1, 'Cu(s)']]);
  assert.equal(agcu.net.electrons, 2);
  // 3Cu²⁺ + 2Al → 3Cu + 2Al³⁺: 6 e⁻, E°cell = 0.34 − (−1.66) = +2.00 V
  const alcu = cell('Al', 'Cu');
  near(alcu.E, 2.0);
  assert.deepEqual(alcu.net.reactants, [[3, 'Cu^2+(aq)'], [2, 'Al(s)']]);
  assert.equal(alcu.net.electrons, 6);
  // Standard hydrogen half-cell as the anode: Cu²⁺ + H₂ → Cu + 2H⁺, +0.34 V
  const h = cell('H', 'Cu');
  near(h.E, 0.34);
  assert.deepEqual(h.net.products, [[1, 'Cu(s)'], [2, 'H^+(aq)']]);
  for (const x of [agcu, alcu, h]) {
    assert.deepEqual(count(x.net.reactants), count(x.net.products));
    assert.equal(netCharge(x.net.reactants), netCharge(x.net.products));
  }
});

test('test_voltaic_reversed_cell_is_non_spontaneous', () => {
  // Forcing Zn²⁺ to be reduced by Cu: E°cell = −0.76 − 0.34 = −1.10 V
  near(R.cellPotential(couple('Zn').half.E, couple('Cu').half.E), -1.1);
  // Same half-cell twice: nothing left after cancelling, and 0 V.
  const same = R.netEquation(couple('Cu').half, couple('Cu').half);
  assert.deepEqual([same.reactants, same.products], [[], []]);
});

// Nelson Chemistry 12, section 9.5 (source `nelson-chem12` in tutoring-sources;
// pNNNN = PDF page). Nelson's printed answers, redone with the booklet table.
const half = (ox, red) => {
  const h = halfReactions.find((x) => x.ox.some(([, s]) => s === ox) && x.red.some(([, s]) => s === red));
  assert.ok(h, `${ox} → ${red} not in the table`);
  return h;
};
const sorted = (side) => [...side].sort((a, b) => a[1].localeCompare(b[1]));

test('test_voltaic_nelson_chem12_section_9_5_cell_potentials', () => {
  // [page, item, cathode half, anode half, Nelson's ΔE° in V]
  const cells = [
    ['p0698', 'Cu–H₂ standard cell', ['Cu^2+(aq)', 'Cu(s)'], ['H^+(aq)', 'H2(g)'], 0.34],
    ['p0699', 'H₂–Al standard cell', ['H^+(aq)', 'H2(g)'], ['Al^3+(aq)', 'Al(s)'], 1.66],
    ['p0700', 'Figure 11, Cu–Al', ['Cu^2+(aq)', 'Cu(s)'], ['Al^3+(aq)', 'Al(s)'], 2.0],
    ['p0701', 'Example 1, dichromate–lead', ['Cr2O7^2-(aq)', 'Cr^3+(aq)'], ['Pb^2+(aq)', 'Pb(s)'], 1.36],
    ['p0703', 'Practice 10(a), Sn–Cr', ['Sn^2+(aq)', 'Sn(s)'], ['Cr^2+(aq)', 'Cr(s)'], 0.77],
    ['p0703', 'Practice 10(b), sulfate/H₂SO₃–Co', ['SO4^2-(aq)', 'H2SO3(aq)'], ['Co^2+(aq)', 'Co(s)'], 0.45],
    ['p0703', 'Practice 10(c), O₂/OH⁻–H₂/OH⁻', ['O2(g)', 'OH^-(aq)'], ['H2O(l)', 'H2(g)'], 1.23],
    ['p0703', 'Practice 11(a), Cu–Pb', ['Cu^2+(aq)', 'Cu(s)'], ['Pb^2+(aq)', 'Pb(s)'], 0.47],
    ['p0703', 'Practice 11(b), Ni–Zn', ['Ni^2+(aq)', 'Ni(s)'], ['Zn^2+(aq)', 'Zn(s)'], 0.5],
    ['p0703', 'Practice 11(c), Fe³⁺–H₂', ['Fe^3+(aq)', 'Fe^2+(aq)'], ['H^+(aq)', 'H2(g)'], 0.77],
  ];
  for (const [page, item, c, a, dE] of cells) {
    const E = R.cellPotential(half(...c).E, half(...a).E);
    assert.ok(Math.abs(E - dE) < 1e-9, `${page} ${item}: ${E} vs ${dE}`);
    assert.ok(E > 0, `${page} ${item}: Nelson's cathode must have the higher E°`);
  }
  // Back-solved potentials: Nelson's answer must reproduce the measured ΔE°.
  const Cu = half('Cu^2+(aq)', 'Cu(s)').E;
  near(R.cellPotential(Cu, -2.02), 2.36); // p0701 Example 2: E°(Sc³⁺) = −2.02 V
  near(R.cellPotential(half('Au^3+(aq)', 'Au(s)').E, -0.34), 1.84); // p0703 Practice 12: E°(In³⁺)
  // p0703 Practice 13: with Li⁺/Li as the zero, Cu²⁺ is +3.38 V and Zn²⁺ +2.28 V.
  const Li = half('Li^+(aq)', 'Li(s)').E;
  near(R.cellPotential(Cu, Li), 3.38);
  near(R.cellPotential(half('Zn^2+(aq)', 'Zn(s)').E, Li), 2.28);
});

test('test_voltaic_nelson_chem12_section_9_5_net_equations', () => {
  // p0693 silver–copper cell: 2 Ag⁺ + Cu → 2 Ag + Cu²⁺
  const agcu = R.netEquation(half('Ag^+(aq)', 'Ag(s)'), half('Cu^2+(aq)', 'Cu(s)'));
  assert.deepEqual(sorted(agcu.reactants), sorted([[2, 'Ag^+(aq)'], [1, 'Cu(s)']]));
  assert.deepEqual(sorted(agcu.products), sorted([[2, 'Ag(s)'], [1, 'Cu^2+(aq)']]));
  // p0694 dichromate–copper: Cr₂O₇²⁻ + 14 H⁺ + 3 Cu → 3 Cu²⁺ + 2 Cr³⁺ + 7 H₂O
  const crcu = R.netEquation(half('Cr2O7^2-(aq)', 'Cr^3+(aq)'), half('Cu^2+(aq)', 'Cu(s)'));
  assert.deepEqual(sorted(crcu.reactants), sorted([[1, 'Cr2O7^2-(aq)'], [14, 'H^+(aq)'], [3, 'Cu(s)']]));
  assert.deepEqual(sorted(crcu.products), sorted([[3, 'Cu^2+(aq)'], [2, 'Cr^3+(aq)'], [7, 'H2O(l)']]));
  assert.equal(crcu.electrons, 6);
  // p0699 hydrogen–aluminum: 6 H⁺ + 2 Al → 3 H₂ + 2 Al³⁺, 6 e⁻
  const hal = R.netEquation(half('H^+(aq)', 'H2(g)'), half('Al^3+(aq)', 'Al(s)'));
  assert.deepEqual(sorted(hal.reactants), sorted([[6, 'H^+(aq)'], [2, 'Al(s)']]));
  assert.deepEqual(sorted(hal.products), sorted([[3, 'H2(g)'], [2, 'Al^3+(aq)']]));
  assert.equal(hal.electrons, 6);
});

test('test_voltaic_nelson_chem12_section_9_5_questions_6_to_8', () => {
  // p0704 Section 9.5 Questions; answers printed on p0811.
  // Q6: standard cobalt–zinc cell, +0.48 V.
  const co = cell('Zn', 'Co');
  assert.deepEqual([co.cathode.id, co.anode.id], ['Co', 'Zn']);
  near(co.E, 0.48);
  // Q7(a): Cu | Cu²⁺ || Zn²⁺ | Zn, +1.10 V; SOA Cu²⁺, SRA Zn.
  const cuzn = cell('Cu', 'Zn');
  assert.deepEqual([cuzn.cathode.id, cuzn.anode.id], ['Cu', 'Zn']);
  near(cuzn.E, 1.1);
  // Q7(b): C | Cr₂O₇²⁻, H⁺ || Sn²⁺ | Sn, +1.37 V:
  // Cr₂O₇²⁻ + 14 H⁺ + 3 Sn → 2 Cr³⁺ + 7 H₂O + 3 Sn²⁺
  const cr = half('Cr2O7^2-(aq)', 'Cr^3+(aq)');
  const sn = half('Sn^2+(aq)', 'Sn(s)');
  near(R.cellPotential(cr.E, sn.E), 1.37);
  const crsn = R.netEquation(cr, sn);
  assert.deepEqual(sorted(crsn.reactants), sorted([[1, 'Cr2O7^2-(aq)'], [14, 'H^+(aq)'], [3, 'Sn(s)']]));
  assert.deepEqual(sorted(crsn.products), sorted([[2, 'Cr^3+(aq)'], [7, 'H2O(l)'], [3, 'Sn^2+(aq)']]));
  // Q8: 2 Ag⁺ + X → 2 Ag + X²⁺, ΔE° = +1.08 V, so E°(X²⁺) = 0.80 − 1.08 = −0.28 V: cobalt.
  const Ex = half('Ag^+(aq)', 'Ag(s)').E - 1.08;
  near(Ex, -0.28);
  const x = halfReactions.filter((h) => Math.abs(h.E - Ex) < 1e-9 && h.ox.length === 1 && h.ox[0][1].endsWith('^2+(aq)'));
  assert.deepEqual(x.map((h) => h.red[0][1]), ['Co(s)']);
});
