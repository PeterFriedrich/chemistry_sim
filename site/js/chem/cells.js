// A cell assembled from parts (electrodes, solutions, a salt bridge, and a wire,
// voltmeter or power supply), and what it does, by the Data Booklet's redox
// table (redox-data.js):
//   1. every part must be there: a closed circuit, a bridge with ions between two
//      beakers, ions in each solution;
//   2. an electrode that reacts with its own solution (Zn in Cu²⁺) is flagged:
//      those electrons never reach the wire;
//   3. each electrode's compartment is its solution and its electrode.
//      No supply: the cathode is the side whose strongest OA, against the other
//      side's strongest RA, gives the larger E°cell; it runs if E°cell > 0
//      (voltaic). Water is not listed, as in Nelson's galvanic-cell analyses
//      (pp. 697–705), so matched half-cells give the voltaic sim's answer.
//      With a supply: water is listed (the electrolysis method); the electrode on
//      the + terminal is the anode; E°cell ≤ 0 runs (electrolytic) when the
//      supply gives at least −E°cell.
// E°cell = E°cathode − E°anode, both as printed (reduction potentials), in V.
// Signs: voltaic anode −, cathode +; electrolytic anode +, cathode −. Electrons
// go anode → cathode through the wire either way; in the bridge, cations move
// toward the cathode. Standard conditions only, no overvoltage, no dissolved O₂.
import { candidates, netEquation, cellPotential } from './redox.js';
import { predict } from './spontaneity.js';

const metal = (m) => ({ id: m, solid: `${m}(s)`, entities: [`${m}(s)`], inert: false });

// Bench metals as in spontaneity.js (Sn left out: its only solution there is a
// chloride, see `solutions`). Pt and graphite are inert; "Pt with H₂" is the
// hydrogen electrode, H₂(g) bubbled over platinum.
export const electrodes = [
  ...['Ag', 'Cu', 'Pb', 'Ni', 'Fe', 'Zn', 'Al', 'Mg'].map(metal),
  { id: 'Pt', solid: 'Pt(s)', entities: [], inert: true },
  { id: 'C', solid: 'C(s)', entities: [], inert: true },
  { id: 'PtH2', solid: 'Pt(s)', entities: ['H2(g)'], inert: true },
];

// No chlorides: with a supply the table predicts O₂ where Cl₂ forms (the
// electrolysis decision). "Acid" is H⁺ with no named anion, as in spontaneity.js:
// HNO₃ or H₂SO₄ would make NO₃⁻ or SO₄²⁻ the SOA instead of H⁺. Distilled water
// and sugar solution have no ions, for the builds that should not conduct.
export const solutions = [
  { id: 'AgNO3', formula: 'AgNO3(aq)', entities: ['Ag^+(aq)', 'NO3^-(aq)'] },
  { id: 'CuSO4', formula: 'CuSO4(aq)', entities: ['Cu^2+(aq)', 'SO4^2-(aq)'] },
  { id: 'Pb(NO3)2', formula: 'Pb(NO3)2(aq)', entities: ['Pb^2+(aq)', 'NO3^-(aq)'] },
  { id: 'NiSO4', formula: 'NiSO4(aq)', entities: ['Ni^2+(aq)', 'SO4^2-(aq)'] },
  { id: 'FeSO4', formula: 'FeSO4(aq)', entities: ['Fe^2+(aq)', 'SO4^2-(aq)'] },
  { id: 'ZnSO4', formula: 'ZnSO4(aq)', entities: ['Zn^2+(aq)', 'SO4^2-(aq)'] },
  { id: 'Al(NO3)3', formula: 'Al(NO3)3(aq)', entities: ['Al^3+(aq)', 'NO3^-(aq)'] },
  { id: 'Mg(NO3)2', formula: 'Mg(NO3)2(aq)', entities: ['Mg^2+(aq)', 'NO3^-(aq)'] },
  { id: 'acid', formula: 'H^+(aq)', entities: ['H^+(aq)'] },
  { id: 'KI', formula: 'KI(aq)', entities: ['K^+(aq)', 'I^-(aq)'] },
  { id: 'Na2SO4', formula: 'Na2SO4(aq)', entities: ['Na^+(aq)', 'SO4^2-(aq)'] },
  { id: 'KNO3', formula: 'KNO3(aq)', entities: ['K^+(aq)', 'NO3^-(aq)'] },
  { id: 'water', formula: 'H2O(l)', entities: [] },
  { id: 'sugar', formula: 'C12H22O11(aq)', entities: ['C12H22O11(aq)'] },
];

export const bridges = [
  { id: 'KNO3', formula: 'KNO3(aq)', entities: ['K^+(aq)', 'NO3^-(aq)'] },
  { id: 'sugar', formula: 'C12H22O11(aq)', entities: ['C12H22O11(aq)'] },
  { id: 'none', formula: null, entities: [] },
];

export const externals = ['none', 'wire', 'voltmeter', 'supply'];

const byId = (list, id) => {
  const x = list.find((p) => p.id === id);
  if (!x) throw new Error(`unknown part: ${id}`);
  return x;
};
const hasIons = (entities) => entities.some((s) => s.includes('^'));
const other = (side) => (side === 'left' ? 'right' : 'left');

// What is in one electrode's compartment: its solution, its electrode, and
// water when the analysis lists it.
export function compartment(solution, electrode, water = true) {
  return [...new Set([...solution.entities, ...electrode.entities, ...(water ? ['H2O(l)'] : [])])];
}

// The electrode reacting with its own solution, if the table says it does.
// Water as the SOA is left out (Mg or Al in water): the table predicts it but it
// is slow, and the voltaic sim offers Mg | Mg²⁺ as a working half-cell.
export function directReaction(solution, electrode) {
  if (!electrode.entities.length) return null;
  const p = predict(compartment(solution, electrode));
  const usesElectrode = p.sra.red.some(([, s]) => electrode.entities.includes(s));
  return p.spontaneous && !p.water && usesElectrode ? p : null;
}

// build = { beakers: 1 | 2, left: { electrode, solution }, right: { electrode,
// solution }, bridge, external, supply: { volts, positive: 'left' | 'right' } }.
// With one beaker both electrodes stand in left.solution and the bridge is unused.
export function assemble(build) {
  const elec = { left: byId(electrodes, build.left.electrode), right: byId(electrodes, build.right.electrode) };
  const sol = { left: byId(solutions, build.left.solution) };
  sol.right = build.beakers === 1 ? sol.left : byId(solutions, build.right.solution);
  const supply = build.external === 'supply';
  const problems = [];
  const notes = [];

  if (build.external === 'none') problems.push({ code: 'open' });
  if (build.beakers === 2) {
    const br = byId(bridges, build.bridge);
    if (br.id === 'none') problems.push({ code: 'no-bridge' });
    else if (!hasIons(br.entities)) problems.push({ code: 'bridge-no-ions' });
  }
  for (const side of build.beakers === 1 ? ['left'] : ['left', 'right']) {
    if (!hasIons(sol[side].entities)) problems.push({ code: 'no-ions', side: build.beakers === 1 ? 'both' : side });
  }
  for (const side of ['left', 'right']) {
    const p = directReaction(sol[side], elec[side]);
    if (p) problems.push({ code: 'direct', side, soa: p.soa, sra: p.sra, net: p.net, E: p.E });
  }

  const top = (side) => {
    const c = candidates(compartment(sol[side], elec[side], supply));
    return { oa: c.oxidizing[0], ra: c.reducing[0] };
  };
  const strongest = { left: top('left'), right: top('right') };
  let cathodeSide = null;
  if (supply) cathodeSide = other(build.supply.positive);
  else {
    // Only the directions with an OA on the cathode side and an RA on the anode side.
    const E = (cat) => (strongest[cat].oa && strongest[other(cat)].ra ? cellPotential(strongest[cat].oa.E, strongest[other(cat)].ra.E) : null);
    const eLeft = E('left');
    const eRight = E('right');
    if (eLeft !== null || eRight !== null) cathodeSide = eRight === null || (eLeft !== null && eLeft > eRight) ? 'left' : 'right';
  }
  const anodeSide = cathodeSide && other(cathodeSide);
  const cathode = cathodeSide && strongest[cathodeSide].oa;
  const anode = anodeSide && strongest[anodeSide].ra;
  const E = cathode ? cellPotential(cathode.E, anode.E) : null;
  const sameCouple = cathode && cathode === anode;
  // The table prints E° to 0.01 V, so the minimum voltage is rounded there too.
  const minVoltage = E === null ? null : Math.max(0, Math.round(-E * 100) / 100);

  if (!cathode) problems.push({ code: 'no-pair' });
  else if (supply) {
    if (E > 0) notes.push({ code: 'supply-not-needed' });
    else if (!(build.supply.volts > 0 && build.supply.volts >= minVoltage)) problems.push({ code: 'supply-low', min: minVoltage });
  } else if (sameCouple) problems.push({ code: 'same-couple' });
  else if (E <= 0) problems.push({ code: 'not-spontaneous', E });

  const kind = problems.length ? 'none' : supply && E <= 0 ? 'electrolytic' : 'voltaic';
  const signs = { voltaic: { anode: '−', cathode: '+' }, electrolytic: { anode: '+', cathode: '−' }, none: null }[kind];
  return {
    kind,
    problems,
    notes,
    cathode: cathode ? { side: cathodeSide, half: cathode, electrode: elec[cathodeSide] } : null,
    anode: anode ? { side: anodeSide, half: anode, electrode: elec[anodeSide] } : null,
    E,
    minVoltage,
    net: cathode && !sameCouple ? netEquation(cathode, anode) : null,
    signs,
    // Electrons leave the anode through the wire; bridge cations head for the cathode.
    electronsFrom: anodeSide,
    cationsTo: cathodeSide,
  };
}
