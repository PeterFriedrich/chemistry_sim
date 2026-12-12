import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../site/js/chem/cells.js';
import * as R from '../site/js/chem/redox.js';
import * as X from '../site/js/chem/electrolysis.js';
import { halfReactions } from '../site/js/chem/redox-data.js';

const near = (a, b, tol = 1e-9) => assert.ok(Math.abs(a - b) <= tol, `${a} vs ${b}`);
const build = (o = {}) => ({
  beakers: 2,
  left: { electrode: 'Zn', solution: 'ZnSO4' },
  right: { electrode: 'Cu', solution: 'CuSO4' },
  bridge: 'KNO3',
  external: 'voltmeter',
  supply: { volts: 3, positive: 'left' },
  ...o,
});
const codes = (r) => r.problems.map((p) => p.code).sort();

// The half-cell a student builds for each voltaic.js couple: the metal in a
// solution of its own ion, or the hydrogen electrode in acid.
const HALF = {
  Ag: ['Ag', 'AgNO3'], Cu: ['Cu', 'CuSO4'], H: ['PtH2', 'acid'], Pb: ['Pb', 'Pb(NO3)2'], Ni: ['Ni', 'NiSO4'],
  Fe: ['Fe', 'FeSO4'], Zn: ['Zn', 'ZnSO4'], Al: ['Al', 'Al(NO3)3'], Mg: ['Mg', 'Mg(NO3)2'],
};
const half = (id) => ({ electrode: HALF[id][0], solution: HALF[id][1] });

test('test_cells_zinc_copper_voltaic_worked_example', () => {
  // E°cell = +0.34 − (−0.76) = +1.10 V; Zn (left) is the anode, −; Cu (right) the cathode, +.
  const r = C.assemble(build());
  assert.equal(r.kind, 'voltaic');
  assert.deepEqual(r.problems, []);
  near(r.E, 1.1);
  assert.equal(r.cathode.side, 'right');
  assert.equal(r.anode.side, 'left');
  assert.deepEqual(r.signs, { anode: '−', cathode: '+' });
  assert.equal(r.electronsFrom, 'left');
  assert.equal(r.cationsTo, 'right');
  assert.deepEqual(r.net, { reactants: [[1, 'Cu^2+(aq)'], [1, 'Zn(s)']], products: [[1, 'Cu(s)'], [1, 'Zn^2+(aq)']], electrons: 2 });
  // Mirror the bench: the answer follows the chemistry, not the side.
  const m = C.assemble(build({ left: half('Cu'), right: half('Zn') }));
  assert.equal(m.cathode.side, 'left');
  near(m.E, 1.1);
});

test('test_cells_every_matched_pair_agrees_with_voltaic', () => {
  // Any two matched half-cells give voltaic.js's cathode, anode, E°cell and net equation.
  const ids = Object.keys(HALF);
  for (const a of ids) {
    for (const b of ids) {
      if (a === b) continue;
      const r = C.assemble(build({ left: half(a), right: half(b) }));
      const v = R.assignElectrodes(R.couples.find((c) => c.id === a), R.couples.find((c) => c.id === b));
      assert.equal(r.kind, 'voltaic', `${a}|${b}`);
      assert.equal(r.cathode.half, v.cathode.half, `${a}|${b} cathode`);
      assert.equal(r.anode.half, v.anode.half, `${a}|${b} anode`);
      near(r.E, R.cellPotential(v.cathode.half.E, v.anode.half.E));
      assert.deepEqual(r.net, R.netEquation(v.cathode.half, v.anode.half));
    }
  }
});

test('test_cells_one_beaker_with_a_supply_agrees_with_electrolysis', () => {
  // Inert electrodes, and electrodes of the solution's own metal, predict what
  // electrolysis.js predicts for every electrolyte it offers.
  for (const e of X.electrolytes) {
    for (const metalElectrodes of [false, true]) {
      if (metalElectrodes && !e.metal) continue;
      const electrode = metalElectrodes ? e.metal.replace('(s)', '') : 'Pt';
      const r = C.assemble(build({
        beakers: 1, left: { electrode, solution: e.id }, right: { electrode }, external: 'supply', supply: { volts: 12, positive: 'left' },
      }));
      const p = X.predict(X.speciesPresent(e, metalElectrodes));
      const label = `${e.id}${metalElectrodes ? ' (metal electrodes)' : ''}`;
      assert.equal(r.kind, 'electrolytic', label);
      assert.equal(r.cathode.half, p.cathode, `${label} cathode`);
      assert.equal(r.anode.half, p.anode, `${label} anode`);
      near(r.E, p.E);
      near(r.minVoltage, p.minVoltage, 1e-9);
      assert.deepEqual(r.signs, { anode: '+', cathode: '−' });
    }
  }
});

test('test_cells_supply_terminal_sets_the_anode', () => {
  // + on Cu drives the Zn–Cu cell backwards: Cu is oxidized, Zn²⁺ reduced; needs 1.10 V.
  const back = C.assemble(build({ external: 'supply', supply: { volts: 1.1, positive: 'right' } }));
  assert.equal(back.kind, 'electrolytic');
  assert.equal(back.anode.side, 'right');
  assert.equal(back.anode.half.red[0][1], 'Cu(s)');
  assert.equal(back.cathode.half.ox[0][1], 'Zn^2+(aq)');
  near(back.E, -1.1);
  assert.equal(back.minVoltage, 1.1);
  assert.equal(back.electronsFrom, 'right');
  const low = C.assemble(build({ external: 'supply', supply: { volts: 1.09, positive: 'right' } }));
  assert.deepEqual(codes(low), ['supply-low']);
  assert.equal(low.problems[0].min, 1.1);
  // + on Zn pushes the way the cell already goes: it runs as a voltaic cell.
  const along = C.assemble(build({ external: 'supply', supply: { volts: 3, positive: 'left' } }));
  assert.equal(along.kind, 'voltaic');
  assert.deepEqual(along.notes, [{ code: 'supply-not-needed' }]);
  // Electroplating: Cu electrodes in CuSO₄, E°cell = 0.00 V, any voltage above zero runs it.
  const plate = { beakers: 1, left: { electrode: 'Cu', solution: 'CuSO4' }, right: { electrode: 'Cu' }, external: 'supply' };
  assert.equal(C.assemble(build({ ...plate, supply: { volts: 0.1, positive: 'left' } })).kind, 'electrolytic');
  assert.deepEqual(codes(C.assemble(build({ ...plate, supply: { volts: 0, positive: 'left' } }))), ['supply-low']);
  // −E°cell is rounded to the table's 0.01 V: 0.34 − 1.23 is −0.8899… in floating
  // point, and a 0.89 V supply must still run CuSO₄ with Pt electrodes.
  const pt = { beakers: 1, left: { electrode: 'Pt', solution: 'CuSO4' }, right: { electrode: 'Pt' }, external: 'supply' };
  const at = C.assemble(build({ ...pt, supply: { volts: 0.89, positive: 'left' } }));
  assert.equal(at.minVoltage, 0.89);
  assert.equal(at.kind, 'electrolytic');
  assert.deepEqual(codes(C.assemble(build({ ...pt, supply: { volts: 0.88, positive: 'left' } }))), ['supply-low']);
});

test('test_cells_wrong_builds_name_every_problem', () => {
  assert.deepEqual(codes(C.assemble(build({ external: 'none' }))), ['open']);
  assert.deepEqual(codes(C.assemble(build({ bridge: 'none' }))), ['no-bridge']);
  assert.deepEqual(codes(C.assemble(build({ bridge: 'sugar' }))), ['bridge-no-ions']);
  const water = C.assemble(build({ right: { electrode: 'Cu', solution: 'water' } }));
  assert.ok(codes(water).includes('no-ions'));
  assert.equal(water.problems.find((p) => p.code === 'no-ions').side, 'right');
  const sugar = C.assemble(build({ beakers: 1, left: { electrode: 'Pt', solution: 'sugar' }, right: { electrode: 'Pt' }, external: 'supply' }));
  assert.equal(sugar.problems.find((p) => p.code === 'no-ions').side, 'both');
  // Several at once are all reported, and the cell does not run.
  const many = C.assemble(build({ external: 'none', bridge: 'none' }));
  assert.deepEqual(codes(many), ['no-bridge', 'open']);
  assert.equal(many.kind, 'none');
  assert.equal(many.signs, null);
  // Identical half-cells: no difference to drive anything.
  assert.deepEqual(codes(C.assemble(build({ left: half('Cu'), right: half('Cu') }))), ['same-couple']);
  // Two inert electrodes with nothing the table pairs spontaneously.
  const flat = C.assemble(build({ left: { electrode: 'Pt', solution: 'KI' }, right: { electrode: 'C', solution: 'Na2SO4' } }));
  assert.deepEqual(codes(flat), ['not-spontaneous']);
  assert.ok(flat.E < 0);
});

test('test_cells_electrode_reacting_with_its_own_solution_is_flagged', () => {
  // Zn in Cu²⁺: E° = 0.34 − (−0.76) > 0, so Zn reacts where it stands.
  const zn = C.assemble(build({ left: { electrode: 'Zn', solution: 'CuSO4' } }));
  assert.deepEqual(codes(zn), ['direct']);
  assert.equal(zn.problems[0].side, 'left');
  assert.deepEqual(zn.problems[0].net, { reactants: [[1, 'Cu^2+(aq)'], [1, 'Zn(s)']], products: [[1, 'Cu(s)'], [1, 'Zn^2+(aq)']], electrons: 2 });
  // The hydrogen electrode in Ag⁺: H₂ reduces Ag⁺.
  assert.deepEqual(codes(C.assemble(build({ right: { electrode: 'PtH2', solution: 'AgNO3' } }))), ['direct']);
  // One beaker, two metals: why a voltaic cell needs two.
  const one = C.assemble(build({ beakers: 1, left: { electrode: 'Zn', solution: 'CuSO4' }, right: { electrode: 'Cu' } }));
  assert.deepEqual(codes(one), ['direct']);
  // Not flagged: a metal in its own ion, an inert electrode, or water as the only
  // SOA (Mg in Mg²⁺, the table's slow reaction with water).
  for (const id of Object.keys(HALF)) assert.equal(C.directReaction(C.solutions.find((s) => s.id === HALF[id][1]), C.electrodes.find((e) => e.id === HALF[id][0])), null, id);
  for (const s of C.solutions) {
    assert.equal(C.directReaction(s, C.electrodes.find((e) => e.id === 'Pt')), null, `Pt in ${s.id}`);
    assert.equal(C.directReaction(s, C.electrodes.find((e) => e.id === 'C')), null, `C in ${s.id}`);
  }
  // Cu in Ag⁺ is flagged; Cu in Zn²⁺ is not.
  assert.ok(C.directReaction(C.solutions.find((s) => s.id === 'AgNO3'), C.electrodes.find((e) => e.id === 'Cu')));
  assert.equal(C.directReaction(C.solutions.find((s) => s.id === 'ZnSO4'), C.electrodes.find((e) => e.id === 'Cu')), null);
});

test('test_cells_every_part_is_on_the_redox_table', () => {
  // Every ion and solid offered must be a species the table knows, or the
  // SOA/SRA search silently ignores it. Sugar, Pt and C are the deliberate exceptions.
  const table = new Set(halfReactions.flatMap((h) => [...h.ox, ...h.red].map(([, s]) => s)));
  for (const p of [...C.solutions, ...C.bridges, ...C.electrodes]) {
    for (const s of p.entities) {
      if (s === 'C12H22O11(aq)') continue;
      assert.ok(table.has(s), `${p.id}: ${s} is not on the table`);
    }
  }
});

test('test_cells_water_is_listed_only_with_a_supply', () => {
  // Nelson's galvanic analyses (pp. 697–705) list no water: Al | Al³⁺ against
  // Mg | Mg²⁺ is −1.66 − (−2.37) = +0.71 V, Al³⁺ reduced. Listing water would
  // make H₂O (−0.83 V) the SOA and give +1.54 V.
  const v = C.assemble(build({ left: half('Mg'), right: half('Al') }));
  assert.equal(v.cathode.half.ox[0][1], 'Al^3+(aq)');
  near(v.E, 0.71, 1e-9);
  // With a supply the electrolysis method lists water: with + on Al, water is
  // reduced at the Mg side, not Mg²⁺.
  const e = C.assemble(build({ left: half('Mg'), right: half('Al'), external: 'supply', supply: { volts: 12, positive: 'right' } }));
  assert.equal(e.cathode.half.ox[0][1], 'H2O(l)');
  // Nothing to oxidize anywhere without water: no reaction to pair.
  const none = C.assemble(build({ left: { electrode: 'Pt', solution: 'Na2SO4' }, right: { electrode: 'C', solution: 'KNO3' } }));
  assert.deepEqual(codes(none), ['no-pair']);
  assert.equal(none.E, null);
  assert.equal(none.net, null);
});
