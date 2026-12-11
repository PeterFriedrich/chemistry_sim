import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../site/js/chem/spontaneity.js';
import { halfReactions } from '../site/js/chem/redox-data.js';
import { candidates } from '../site/js/chem/redox.js';
import { count, netCharge } from './atoms.js';

const near = (a, b, tol = 1e-9) => assert.ok(Math.abs(a - b) <= tol, `${a} vs ${b}`);
const mix = (...ids) => S.predict(S.entitiesOf(ids));
const agent = (side) => side.map(([, s]) => s).join(' + ');

test('test_spontaneity_every_entity_is_on_the_redox_table', () => {
  const onTable = new Set(halfReactions.flatMap((h) => [...h.ox, ...h.red].map(([, s]) => s)));
  for (const r of S.reagents) for (const e of r.entities) assert.ok(onTable.has(e), `${e} (${r.id}) is on no row of the redox table`);
  // Sulfuric acid is not offered: with it the table's SOA is SO4²⁻/H⁺, not H⁺ (owner, SPEC_phase2 §4 (b)).
  for (const r of S.reagents) assert.ok(!(r.entities.includes('H^+(aq)') && r.entities.includes('SO4^2-(aq)')), r.id);
});

test('test_spontaneity_worked_examples', () => {
  // SPEC_phase2 §4: [reagents, SOA, SRA, E°net, net equation]
  const cases = [
    [['Cu', 'AgNO3'], 'Ag^+(aq)', 'Cu(s)', 0.46, [[[2, 'Ag^+(aq)'], [1, 'Cu(s)']], [[2, 'Ag(s)'], [1, 'Cu^2+(aq)']]]],
    [['Cu', 'ZnSO4'], 'Zn^2+(aq)', 'Cu(s)', -1.1, [[[1, 'Zn^2+(aq)'], [1, 'Cu(s)']], [[1, 'Zn(s)'], [1, 'Cu^2+(aq)']]]],
    [['Zn', 'HCl'], 'H^+(aq)', 'Zn(s)', 0.76, [[[2, 'H^+(aq)'], [1, 'Zn(s)']], [[1, 'H2(g)'], [1, 'Zn^2+(aq)']]]],
    [['Cu', 'HCl'], 'H^+(aq)', 'Cu(s)', -0.34, null],
    [['Cu', 'HNO3'], 'NO3^-(aq) + H^+(aq)', 'Cu(s)', 0.46, [[[2, 'NO3^-(aq)'], [4, 'H^+(aq)'], [1, 'Cu(s)']], [[1, 'N2O4(g)'], [2, 'H2O(l)'], [1, 'Cu^2+(aq)']]]],
    [['KMnO4', 'FeSO4'], 'MnO4^-(aq) + H^+(aq)', 'Fe^2+(aq)', 0.74, [[[1, 'MnO4^-(aq)'], [8, 'H^+(aq)'], [5, 'Fe^2+(aq)']], [[1, 'Mn^2+(aq)'], [4, 'H2O(l)'], [5, 'Fe^3+(aq)']]]],
    [['Cl2', 'KI'], 'Cl2(g)', 'I^-(aq)', 0.82, [[[1, 'Cl2(g)'], [2, 'I^-(aq)']], [[2, 'Cl^-(aq)'], [1, 'I2(s)']]]],
  ];
  for (const [ids, soa, sra, E, eq] of cases) {
    const p = mix(...ids);
    assert.equal(agent(p.soa.ox), soa, ids.join(' + '));
    assert.equal(agent(p.sra.red), sra, ids.join(' + '));
    near(p.E, E, 1e-9);
    assert.equal(p.spontaneous, E > 0);
    if (eq) assert.deepEqual([p.net.reactants, p.net.products], eq, ids.join(' + '));
    // Atoms and charge balance in every net equation.
    assert.deepEqual(count(p.net.reactants), count(p.net.products));
    assert.equal(netCharge(p.net.reactants), netCharge(p.net.products));
  }
});

test('test_spontaneity_ties_go_by_booklet_row_order_and_zero_is_not_spontaneous', () => {
  // Ag⁺ and NO₃⁻/H⁺ are both +0.80 V; NO₃⁻/H⁺ is printed above Ag⁺, so it is the SOA.
  assert.equal(agent(mix('AgNO3', 'HNO3').soa.ox), 'NO3^-(aq) + H^+(aq)');
  // Acidified dichromate alone: SOA Cr₂O₇²⁻ +1.23, SRA H₂O +1.23, E°net = 0.
  const p = mix('K2Cr2O7');
  near(p.E, 0);
  assert.equal(p.spontaneous, false);
});

test('test_spontaneity_water_as_soa_or_sra_is_flagged', () => {
  // The table says acidified MnO₄⁻ oxidizes water (+1.51 − 1.23) and Mg reduces it (−0.83 + 2.37).
  const mn = mix('KMnO4');
  near(mn.E, 0.28);
  assert.ok(mn.spontaneous && mn.water);
  const mg = mix('Mg');
  near(mg.E, 1.54);
  assert.ok(mg.spontaneous && mg.water);
  assert.deepEqual(mg.net.products, [[1, 'H2(g)'], [2, 'OH^-(aq)'], [1, 'Mg^2+(aq)']]);
  // Zn in water is not spontaneous (−0.83 − (−0.76)); Cu + AgNO₃ has no water agent.
  assert.equal(mix('Zn').spontaneous, false);
  assert.equal(mix('Cu', 'AgNO3').water, false);
});

test('test_spontaneity_metal_in_its_own_ion_is_no_net_reaction', () => {
  const p = mix('Cu', 'CuSO4');
  assert.equal(p.soa, p.sra);
  assert.equal(p.net, null);
  assert.equal(p.spontaneous, false);
});

test('test_spontaneity_declines_precipitating_mixtures', () => {
  assert.deepEqual(S.precipitate(S.entitiesOf(['AgNO3', 'NaCl'])), ['Ag^+(aq)', 'Cl^-(aq)']);
  assert.deepEqual(S.precipitate(S.entitiesOf(['Pb(NO3)2', 'CuSO4'])), ['Pb^2+(aq)', 'SO4^2-(aq)']);
  assert.equal(S.precipitate(S.entitiesOf(['Cu', 'AgNO3'])), null);
  assert.equal(S.precipitate(S.entitiesOf(['KMnO4', 'FeSO4'])), null);
});

// Nelson Chemistry 12, section 9.3 (source `nelson-chem12` in tutoring-sources;
// pNNNN = PDF page). Nelson prints answers only for Practice 30 in this section,
// so the rest are its worked examples and evidence tables, redone with the booklet table.
const predictIn = (...entities) => S.predict([...entities, 'H2O(l)']);
const labels = (entities) => {
  const { oxidizing, reducing } = candidates([...entities, 'H2O(l)']);
  const set = (rows, side) => new Set(rows.flatMap((h) => h[side].map(([, s]) => s)));
  return { oa: set(oxidizing, 'ox'), ra: set(reducing, 'red') };
};
const sorted = (side) => [...side].sort((a, b) => a[1].localeCompare(b[1]));

test('test_spontaneity_nelson_chem12_section_9_3_metal_ion_evidence', () => {
  // p0670 Tables 1–2: which of Cu, Pb, Zn, Ag each ion reacted with.
  const reacted = {
    'Ag^+(aq)': ['Cu(s)', 'Pb(s)', 'Zn(s)'],
    'Cu^2+(aq)': ['Pb(s)', 'Zn(s)'],
    'Pb^2+(aq)': ['Zn(s)'],
    'Zn^2+(aq)': [],
  };
  for (const [ion, metals] of Object.entries(reacted)) {
    for (const metal of ['Cu(s)', 'Pb(s)', 'Zn(s)', 'Ag(s)']) {
      assert.equal(predictIn(ion, metal).spontaneous, metals.includes(metal), `${ion} + ${metal}`);
    }
  }
  // p0671 Table 3 and p0674 Practice 14: oxidizing agents strongest first.
  const ions = Object.keys(reacted);
  const order = candidates([...ions, 'H2O(l)']).oxidizing.map((h) => h.ox[0][1]).filter((s) => ions.includes(s));
  assert.deepEqual(order, ['Ag^+(aq)', 'Cu^2+(aq)', 'Pb^2+(aq)', 'Zn^2+(aq)']);
});

test('test_spontaneity_nelson_chem12_section_9_3_halogen_evidence', () => {
  // p0672 Table 4: only Br₂ + I⁻, Cl₂ + Br⁻ and Cl₂ + I⁻ react. Nelson uses the
  // aqueous halogens; the booklet rows are Cl₂(g), Br₂(l), I₂(s).
  const reacts = ['Br2(l) I^-(aq)', 'Cl2(g) Br^-(aq)', 'Cl2(g) I^-(aq)'];
  for (const x of ['Br2(l)', 'Cl2(g)', 'I2(s)']) {
    for (const y of ['Br^-(aq)', 'Cl^-(aq)', 'I^-(aq)']) {
      const p = predictIn(x, y);
      if (x === 'Cl2(g)' && y === 'Cl^-(aq)') {
        // The table's SRA here is water, not Cl⁻: Cl₂ oxidizes water (+1.36 − 1.23),
        // too slowly to see, so the sim flags it rather than call it no reaction.
        assert.ok(p.spontaneous && p.water, `${x} + ${y}`);
      } else {
        assert.equal(p.spontaneous, reacts.includes(`${x} ${y}`), `${x} + ${y}`);
      }
    }
  }
});

test('test_spontaneity_nelson_chem12_section_9_3_entity_labels', () => {
  // p0675 Cu in acidic KMnO₄: Cu RA; K⁺, MnO₄⁻/H⁺, H⁺ OA; H₂O both.
  const cu = labels(['Cu(s)', 'K^+(aq)', 'MnO4^-(aq)', 'H^+(aq)']);
  assert.deepEqual([...cu.oa].sort(), ['H2O(l)', 'H^+(aq)', 'K^+(aq)', 'MnO4^-(aq)']);
  assert.deepEqual([...cu.ra].sort(), ['Cu(s)', 'H2O(l)']);
  // p0676 KMnO₄ into acidified FeSO₄: every entity an OA; Fe²⁺ and H₂O also RAs.
  const fe = labels(['K^+(aq)', 'MnO4^-(aq)', 'H^+(aq)', 'Fe^2+(aq)', 'SO4^2-(aq)']);
  assert.deepEqual([...fe.oa].sort(), ['Fe^2+(aq)', 'H2O(l)', 'H^+(aq)', 'K^+(aq)', 'MnO4^-(aq)', 'SO4^2-(aq)']);
  assert.deepEqual([...fe.ra].sort(), ['Fe^2+(aq)', 'H2O(l)']);
});

test('test_spontaneity_nelson_chem12_section_9_3_worked_examples', () => {
  // p0676 Sample problem: MnO₄⁻ + 8 H⁺ + 5 Fe²⁺ → 5 Fe³⁺ + Mn²⁺ + 4 H₂O, spont.
  const fe = predictIn('K^+(aq)', 'MnO4^-(aq)', 'H^+(aq)', 'Fe^2+(aq)', 'SO4^2-(aq)');
  assert.equal(fe.soa.ox[0][1], 'MnO4^-(aq)');
  assert.equal(fe.sra.red[0][1], 'Fe^2+(aq)');
  assert.deepEqual(sorted(fe.net.reactants), sorted([[1, 'MnO4^-(aq)'], [8, 'H^+(aq)'], [5, 'Fe^2+(aq)']]));
  assert.deepEqual(sorted(fe.net.products), sorted([[5, 'Fe^3+(aq)'], [1, 'Mn^2+(aq)'], [4, 'H2O(l)']]));
  assert.ok(fe.spontaneous);
  // p0677 Example 1, copper pipe and HCl: 2 H⁺ + Cu → H₂ + Cu²⁺, non-spont.
  const cu = predictIn('Cu(s)', 'H^+(aq)', 'Cl^-(aq)');
  assert.deepEqual(sorted(cu.net.reactants), sorted([[2, 'H^+(aq)'], [1, 'Cu(s)']]));
  assert.deepEqual(sorted(cu.net.products), sorted([[1, 'H2(g)'], [1, 'Cu^2+(aq)']]));
  assert.equal(cu.spontaneous, false);
});

test('test_spontaneity_nelson_chem12_section_9_3_practice_predictions', () => {
  // [item, entities, spontaneous?]; no printed answers, so these are the booklet method by hand.
  const cases = [
    ['p0674 Practice 19(a) Ni in Ag⁺', ['Ni(s)', 'Ag^+(aq)'], true],
    ['p0674 Practice 19(b) Zn in Al³⁺', ['Zn(s)', 'Al^3+(aq)'], false],
    ['p0674 Practice 19(c) Cu²⁺ + I⁻', ['Cu^2+(aq)', 'I^-(aq)'], false],
    ['p0674 Practice 19(d) Cl₂ into Br⁻', ['Cl2(g)', 'Br^-(aq)'], true],
    ['p0674 Practice 19(e) Cu²⁺ + Sn²⁺', ['Cu^2+(aq)', 'Sn^2+(aq)'], true],
    ['p0674 Practice 19(f), p0677 24(c) Cu in HNO₃', ['Cu(s)', 'H^+(aq)', 'NO3^-(aq)'], true],
    ['p0677 Practice 24(a) Zn in HCl', ['Zn(s)', 'H^+(aq)', 'Cl^-(aq)'], true],
    ['p0677 Practice 24(b) Au in HCl', ['Au(s)', 'H^+(aq)', 'Cl^-(aq)'], false],
    ['p0678 Practice 25(b) Fe in CuSO₄', ['Fe(s)', 'Cu^2+(aq)', 'SO4^2-(aq)'], true],
    ['p0679 Q6 for 5(a) Co + Cu(NO₃)₂', ['Co(s)', 'Cu^2+(aq)', 'NO3^-(aq)'], true],
    ['p0679 Q6 for 5(b) Cd + Zn(NO₃)₂', ['Cd(s)', 'Zn^2+(aq)', 'NO3^-(aq)'], false],
    ['p0679 Q6 for 5(c) Br₂ + KI', ['Br2(l)', 'K^+(aq)', 'I^-(aq)'], true],
    ['p0679 Q10(a) acidic SnCl₂ in glass', ['Sn^2+(aq)', 'Cl^-(aq)', 'H^+(aq)'], false],
    ['p0679 Q10(b) Cu(NO₃)₂ in a tin can', ['Sn(s)', 'Cu^2+(aq)', 'NO3^-(aq)'], true],
  ];
  for (const [item, entities, spont] of cases) assert.equal(predictIn(...entities).spontaneous, spont, item);
  // 24(b): water, not gold, is the SRA in HCl; gold is never reached.
  assert.equal(predictIn('Au(s)', 'H^+(aq)', 'Cl^-(aq)').sra.red[0][1], 'H2O(l)');
  // 25(b): the table gives Fe²⁺, not the Fe³⁺ of the "most common ion" rule.
  assert.deepEqual(sorted(predictIn('Fe(s)', 'Cu^2+(aq)', 'SO4^2-(aq)').net.products), sorted([[1, 'Cu(s)'], [1, 'Fe^2+(aq)']]));
  // Q8: Cl₂ into seawater, I⁻ and water only: Cl₂ + 2 I⁻ → 2 Cl⁻ + I₂.
  const sea = predictIn('Cl2(g)', 'I^-(aq)');
  assert.deepEqual(sorted(sea.net.reactants), sorted([[1, 'Cl2(g)'], [2, 'I^-(aq)']]));
  assert.deepEqual(sorted(sea.net.products), sorted([[2, 'Cl^-(aq)'], [1, 'I2(s)']]));
});

test('test_spontaneity_nelson_chem12_section_9_3_excess_cobalt_sequence', () => {
  // p0679 Q11: excess Co with Ag⁺, Fe³⁺, Cu²⁺. Each SOA in turn is used up; Co stays the SRA.
  let present = ['Co(s)', 'Ag^+(aq)', 'Fe^3+(aq)', 'Cu^2+(aq)', 'H2O(l)'];
  const steps = [];
  for (let p = S.predict(present); p.spontaneous; p = S.predict(present)) {
    assert.equal(p.sra.red[0][1], 'Co(s)');
    steps.push(p.net);
    const used = p.soa.ox.map(([, s]) => s);
    present = [...new Set([...present.filter((s) => !used.includes(s)), ...p.net.products.map(([, s]) => s)])];
  }
  assert.deepEqual(steps.map((n) => [sorted(n.reactants), sorted(n.products)]), [
    [sorted([[2, 'Ag^+(aq)'], [1, 'Co(s)']]), sorted([[2, 'Ag(s)'], [1, 'Co^2+(aq)']])],
    [sorted([[2, 'Fe^3+(aq)'], [1, 'Co(s)']]), sorted([[2, 'Fe^2+(aq)'], [1, 'Co^2+(aq)']])],
    [sorted([[1, 'Cu^2+(aq)'], [1, 'Co(s)']]), sorted([[1, 'Cu(s)'], [1, 'Co^2+(aq)']])],
  ]);
});

test('test_spontaneity_nelson_chem12_section_9_3_practice_30_tin_titration', () => {
  // p0678 Practice 30: 12.4 mL of 0.0832 mol/L MnO₄⁻ titrates 10.00 mL of acidified Sn²⁺.
  // Nelson's answer: 0.258 mol/L.
  const p = predictIn('MnO4^-(aq)', 'H^+(aq)', 'Sn^2+(aq)');
  const coef = (s) => p.net.reactants.find(([, x]) => x === s)[0];
  assert.deepEqual([coef('MnO4^-(aq)'), coef('Sn^2+(aq)')], [2, 5]);
  const c = (0.0832 * 12.4 * coef('Sn^2+(aq)')) / coef('MnO4^-(aq)') / 10.0;
  assert.equal(c.toPrecision(3), '0.258');
});
