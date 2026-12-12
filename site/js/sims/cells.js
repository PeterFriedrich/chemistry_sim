import * as C from '../chem/cells.js';
import { fitCanvas, theme, clear, line, text, roundRect } from '../lib/canvas.js';
import { section, slider, choice, readouts, el } from '../lib/controls.js';
import { createClock } from '../lib/clock.js';
import { fixed, species } from '../lib/format.js';

export const tallOnMobile = true;

export const equations = [
  { html: 'voltaic: SOA → cathode (+), SRA → anode (−)', what: 'list the entities in each half-cell; the cell runs if E°<sub>cell</sub> &gt; 0' },
  { html: 'electrolytic: + terminal → anode, − terminal → cathode', what: 'list water too; the supply must give at least −E°<sub>cell</sub>' },
  { html: 'E°<sub>cell</sub> = E°<sub>cathode</sub> − E°<sub>anode</sub>', what: 'both E° read from the table as reduction potentials' },
  { html: 'a complete cell: two electrodes, ions in every solution, a salt bridge between two beakers, an external circuit', what: 'electrons move through the wire, ions through the solutions and bridge' },
];

export const prompts = [
  'The bench starts with a zinc and a copper half-cell, but nothing flows. Find the two missing parts, add them, and predict the voltmeter reading before you look.',
  'Move the zinc electrode into the copper(II) sulfate. What does Zn do there, and why does the voltmeter stop reading?',
  'Swap the voltmeter for a power supply with + on the copper. What voltage does it need, and which electrode is now the anode? Compare the electrode signs with the voltaic cell.',
  'Build an electrolytic cell in one beaker with KI(aq) and two platinum electrodes. Predict the product at each electrode from the table first, water included.',
  'Replace the salt bridge with sugar solution, then with nothing. Why does each stop the cell? What would happen to the charge in each beaker?',
  'Build a cell with the hydrogen electrode (Pt with H₂ in acid). How does E°<sub>cell</sub> compare with the other half-cell’s E° from the table?',
];

export const legend = [
  { color: 'electron', label: 'electrons (in the wire)' },
  { color: 'cation', label: 'cations (to the cathode)' },
  { color: 'anion', label: 'anions (to the anode)' },
];

const ELECTRODE_NAMES = {
  Ag: 'Silver, Ag(s)', Cu: 'Copper, Cu(s)', Pb: 'Lead, Pb(s)', Ni: 'Nickel, Ni(s)', Fe: 'Iron, Fe(s)', Zn: 'Zinc, Zn(s)',
  Al: 'Aluminium, Al(s)', Mg: 'Magnesium, Mg(s)', Pt: 'Platinum, Pt(s) (inert)', C: 'Graphite, C(s) (inert)',
  PtH2: 'Platinum with H₂ gas (hydrogen electrode)',
};
const SOLUTION_NAMES = {
  acid: 'H⁺(aq), 1.0 mol/L acid',
  water: 'Distilled water (no ions)',
  sugar: 'Sugar solution, C₁₂H₂₂O₁₁(aq)',
};
const solutionLabel = (s) => SOLUTION_NAMES[s.id] ?? species(s.formula);
const shortSolution = (s) => (s.id === 'water' ? 'H₂O(l)' : s.id === 'sugar' ? 'sugar(aq)' : species(s.formula));
const shortElectrode = (e) => (e.id === 'PtH2' ? 'Pt, H₂' : species(e.solid));
const EXTERNAL_NAMES = { none: 'Nothing (open circuit)', wire: 'Wire', voltmeter: 'Voltmeter', supply: 'Power supply' };

const volts = (v) => `${v > 0 ? '+' : ''}${fixed(v, 2)} V`;
const side = (list) => list.map(([n, s]) => (n === 1 ? '' : `${n} `) + species(s)).join(' + ');
const eText = (n) => (n === 1 ? 'e⁻' : `${n} e⁻`);
const reduction = (h) => `${side(h.ox)} + ${eText(h.e)} → ${side(h.red)}`;
const oxidation = (h) => `${side(h.red)} → ${side(h.ox)} + ${eText(h.e)}`;
const agent = (list) => list.filter(([, s]) => s !== 'H^+(aq)' || list.length === 1).map(([, s]) => species(s)).join(' + ');
const E_SPEED = 45; // px/s along the wire; animation only

// One short phrase per problem for the canvas; the full sentences go in the list.
const SHORT = {
  open: 'open circuit', 'no-bridge': 'no salt bridge', 'bridge-no-ions': 'no ions in the bridge', 'no-ions': 'no ions in a solution',
  direct: 'an electrode reacts with its own solution', 'same-couple': 'both half-cells the same', 'not-spontaneous': 'not spontaneous',
  'no-pair': 'nothing to react', 'supply-low': 'supply voltage too low',
};
// Problems that leave the chemistry intact: finish the circuit and this is what happens.
const CIRCUIT = new Set(['open', 'no-bridge', 'bridge-no-ions', 'supply-low']);

function problemText(p, build) {
  const where = (s) => (s === 'both' ? 'The solution' : `The ${s} beaker`);
  const sol = (s) => C.solutions.find((x) => x.id === build[s === 'both' ? 'left' : s].solution);
  switch (p.code) {
    case 'open': return 'Open circuit: nothing connects the electrodes. Add a wire, a voltmeter or a power supply.';
    case 'no-bridge': return 'No salt bridge: ions can’t move between the beakers, so charge builds up and the current stops at once.';
    case 'bridge-no-ions': return 'The bridge holds sugar solution: it has no ions to carry charge between the beakers.';
    case 'no-ions': return `${where(p.side)} holds ${sol(p.side).id === 'water' ? 'distilled water' : 'sugar solution'}: no ions to carry the current.`;
    case 'direct': return `${agent(p.sra.red)} reacts with ${agent(p.soa.ox)} right in the ${p.side} beaker (E° = ${volts(p.E)}): its electrons go straight to ${agent(p.soa.ox)}, not through the wire. Put a metal in a solution of its own ion, or use an inert electrode.`;
    case 'same-couple': return 'Both electrodes have the same half-reaction: E°cell = 0.00 V, so there is no net reaction.';
    case 'not-spontaneous': return `E°cell = ${volts(p.E)}: no spontaneous reaction. Swap the meter for a power supply to drive one.`;
    case 'no-pair': return 'Nothing here can be reduced on one side while something is oxidized on the other.';
    case 'supply-low': return `The supply gives ${fixed(build.supply.volts, 2)} V, but this reaction needs at least ${fixed(p.min, 2)} V.`;
    default: return p.code;
  }
}

export function mount(ui) {
  const bench = section(ui.controls, 'Bench');
  const beakers = choice(bench, { label: 'Container', options: [{ value: 2, label: 'Two beakers' }, { value: 1, label: 'One beaker' }], value: 2 });
  const external = choice(bench, { label: 'Connect the electrodes with', options: C.externals.map((id) => ({ value: id, label: EXTERNAL_NAMES[id] })), value: 'none' });

  const electrodeOptions = C.electrodes.map((e) => ({ value: e.id, label: ELECTRODE_NAMES[e.id] }));
  const solutionOptions = C.solutions.map((s) => ({ value: s.id, label: solutionLabel(s) }));
  const leftBox = section(ui.controls, 'Left side');
  const leftElectrode = choice(leftBox, { label: 'Electrode', options: electrodeOptions, value: 'Zn' });
  const leftSolution = choice(leftBox, { label: 'Solution', options: solutionOptions, value: 'ZnSO4' });
  const leftSolutionRow = leftBox.lastElementChild;
  const rightBox = section(ui.controls, 'Right side');
  const rightElectrode = choice(rightBox, { label: 'Electrode', options: electrodeOptions, value: 'Cu' });
  const rightSolution = choice(rightBox, { label: 'Solution', options: solutionOptions, value: 'CuSO4' });
  const rightSolutionRow = rightBox.lastElementChild;
  const bridgeBox = section(ui.controls, 'Between the beakers');
  const bridge = choice(bridgeBox, {
    label: 'Salt bridge',
    options: C.bridges.map((b) => ({ value: b.id, label: b.id === 'none' ? 'None' : b.id === 'sugar' ? 'Sugar solution (no ions)' : species(b.formula) })),
    value: 'none',
  });
  const supplyBox = section(ui.controls, 'Power supply');
  const supplyV = slider(supplyBox, { label: 'Voltage', min: 0, max: 12, step: 0.05, value: 3, unit: 'V', digits: 2 });
  const positive = choice(supplyBox, { label: '+ terminal to', options: [{ value: 'left', label: 'Left electrode' }, { value: 'right', label: 'Right electrode' }], value: 'right' });

  const out = readouts(ui.readouts, [
    { id: 'kind', label: 'Cell' },
    { id: 'cat', label: 'Cathode (reduction)' },
    { id: 'catHalf', label: 'Cathode half-reaction' },
    { id: 'an', label: 'Anode (oxidation)' },
    { id: 'anHalf', label: 'Anode half-reaction' },
    { id: 'net', label: 'Net equation' },
    { id: 'cell', label: 'E°<sub>cell</sub>' },
    { id: 'meter', label: 'Voltmeter reads' },
    { id: 'vmin', label: 'Minimum supply voltage' },
    { id: 'flow', label: 'Electrons in the wire' },
    { id: 'ions', label: 'Ions in the bridge' },
  ]);
  el('p', { text: 'What’s wrong with this build:', class: 'issues-head', style: 'margin: 10px 0 4px; font-weight: 600' }, ui.readouts);
  const issues = el('ul', { style: 'margin: 0; padding-left: 18px' }, ui.readouts);
  let shownIssues = '';

  const canvas = fitCanvas(ui.canvas);
  const clock = createClock(ui.transport, { frame: draw });
  const controls = [beakers, external, leftElectrode, leftSolution, rightElectrode, rightSolution, bridge, supplyV, positive];
  controls.forEach((c) => c.onChange(() => clock.reset()));

  // Tapping a part on the bench opens its picker in the side panel.
  let slots = [];
  const selectOf = new Map(
    [[external, bench], [leftElectrode, leftBox], [leftSolution, leftSolutionRow], [rightElectrode, rightBox], [rightSolution, rightSolutionRow], [bridge, bridgeBox]]
      .map(([c, box], i) => [c, i === 0 ? box.querySelectorAll('select')[1] : box.querySelector('select')]),
  );
  const hit = (ev) => {
    const r = ui.canvas.getBoundingClientRect();
    const x = ev.clientX - r.left;
    const y = ev.clientY - r.top;
    return slots.find((s) => x >= s.x && x <= s.x + s.w && y >= s.y && y <= s.y + s.h);
  };
  ui.canvas.addEventListener('click', (ev) => {
    const s = hit(ev);
    const sel = s && selectOf.get(s.ctl);
    if (!sel) return;
    sel.scrollIntoView({ block: 'center', behavior: 'smooth' });
    sel.focus({ preventScroll: true });
    try {
      sel.showPicker();
    } catch {
      // Older browsers: the focused select is enough.
    }
  });
  ui.canvas.addEventListener('pointermove', (ev) => (ui.canvas.style.cursor = hit(ev) ? 'pointer' : ''));

  function draw(clk) {
    const { ctx, w, h } = canvas;
    const th = theme();
    const two = beakers.value === 2;
    rightSolutionRow.hidden = !two;
    bridgeBox.hidden = !two;
    supplyBox.hidden = external.value !== 'supply';
    const build = {
      beakers: beakers.value,
      left: { electrode: leftElectrode.value, solution: leftSolution.value },
      right: { electrode: rightElectrode.value, solution: rightSolution.value },
      bridge: bridge.value,
      external: external.value,
      supply: { volts: supplyV.value, positive: positive.value },
    };
    const r = C.assemble(build);
    const runs = r.kind !== 'none';
    const elec = { left: C.electrodes.find((e) => e.id === build.left.electrode), right: C.electrodes.find((e) => e.id === build.right.electrode) };
    const sol = { left: C.solutions.find((s) => s.id === build.left.solution) };
    sol.right = two ? C.solutions.find((s) => s.id === build.right.solution) : sol.left;

    // --- readouts ---
    // A build that only lacks circuit parts still shows what it would do.
    const wouldRun = !runs && r.cathode && r.problems.every((p) => CIRCUIT.has(p.code));
    const show = runs || wouldRun;
    const role = (x, which) => (x ? `${x.side === 'left' ? 'Left' : 'Right'}: ${shortElectrode(x.electrode)}${r.signs ? ` (${r.signs[which]})` : ''}` : '—');
    out.set('kind', r.kind === 'voltaic' ? 'Voltaic: runs on its own' : r.kind === 'electrolytic' ? 'Electrolytic: driven by the supply' : 'Not working yet');
    const ifDone = wouldRun ? 'once complete: ' : '';
    out.set('cat', show ? ifDone + role(r.cathode, 'cathode') : '—');
    out.set('catHalf', show ? `${reduction(r.cathode.half)}   E° = ${volts(r.cathode.half.E)}` : '—');
    out.set('an', show ? ifDone + role(r.anode, 'anode') : '—');
    out.set('anHalf', show ? `${oxidation(r.anode.half)}   E° = ${volts(r.anode.half.E)}` : '—');
    out.set('net', show && r.net ? `${side(r.net.reactants)} → ${side(r.net.products)}` : '—');
    // An electrode eaten by its own solution, or a solution with no ions, makes E°cell meaningless.
    out.set('cell', r.E === null || r.problems.some((p) => p.code === 'direct' || p.code === 'no-ions') ? '—' : volts(r.E));
    const meterOn = build.external === 'voltmeter';
    out.set('meter', meterOn ? volts(r.kind === 'voltaic' ? r.E : 0) : '— (no voltmeter)');
    out.set('vmin', build.external === 'supply' && r.minVoltage !== null ? `${fixed(r.minVoltage, 2)} V` : '— (no supply)');
    out.set('flow', runs ? `${r.anode.side} → ${r.cathode.side} (anode → cathode)` : 'none');
    out.set('ions', !two ? '— (one beaker)' : runs ? `cations → ${r.cationsTo}, anions → ${r.cationsTo === 'left' ? 'right' : 'left'}` : 'none');
    const list = [...r.problems.map((p) => problemText(p, build)), ...r.notes.map(() => 'Note: this direction is already spontaneous (E°cell > 0); the supply only pushes the same way. Move the + terminal to force the reverse.')];
    const key = list.join('|');
    if (key !== shownIssues) {
      shownIssues = key;
      issues.innerHTML = '';
      (list.length ? list : ['Nothing: the cell is complete.']).forEach((t) => el('li', { text: t }, issues));
    }

    // --- drawing ---
    clear(ctx, w, h);
    slots = [];
    const narrow = w < 620;
    const fit = (str, x, y, maxW, size, opts = {}) => {
      ctx.font = `${opts.weight ?? 500} ${size}px ${th.font}`;
      while (size > 9 && ctx.measureText(str).width > maxW) ctx.font = `${opts.weight ?? 500} ${--size}px ${th.font}`;
      text(ctx, str, x, y, { size, align: 'center', ...opts });
    };
    const head = runs ? `${side(r.net.reactants)} → ${side(r.net.products)}` : 'Not a working cell yet';
    fit(head, w / 2, 18, w - 20, narrow ? 13 : 15, { weight: 600, color: runs ? th.ink : th.danger });
    const sub = r.kind === 'voltaic' ? `Voltaic cell · E°cell = ${volts(r.E)}` : r.kind === 'electrolytic' ? `Electrolytic cell · E°cell = ${volts(r.E)} · needs ≥ ${fixed(r.minVoltage, 2)} V` : r.problems.map((p) => SHORT[p.code]).join(' · ');
    fit(sub, w / 2, 38, w - 20, 12, { color: runs ? th.muted : th.danger });

    const slot = (x, y, sw, sh, ctl, empty) => {
      slots.push({ x, y, w: sw, h: sh, ctl });
      ctx.save();
      ctx.setLineDash(empty ? [5, 4] : [2, 4]);
      ctx.strokeStyle = empty ? th.accent : th.grid;
      ctx.lineWidth = empty ? 1.5 : 1;
      roundRect(ctx, x, y, sw, sh, 6);
      ctx.stroke();
      ctx.restore();
    };

    const wireY = 78;
    const by = Math.max(wireY + 74, h * 0.34);
    const bh = Math.min(260, h - by - 62);
    const bw = two ? Math.min(w * 0.36, 230) : Math.min(w * 0.8, 440);
    const ax = two ? w * 0.25 : w / 2;
    const cx = two ? w * 0.75 : w / 2;
    const ex = { left: two ? ax - bw * 0.12 : w / 2 - bw * 0.28, right: two ? cx + bw * 0.12 : w / 2 + bw * 0.28 };
    const top = by - 26;

    const drawBeaker = (x, s, solCtl) => {
      const empty = !s.entities.some((e) => e.includes('^'));
      ctx.fillStyle = (empty ? th.grid : th.anion) + '22';
      ctx.fillRect(x - bw / 2, by + bh * 0.22, bw, bh * 0.78);
      ctx.strokeStyle = th.ink;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x - bw / 2, by);
      ctx.lineTo(x - bw / 2, by + bh);
      ctx.lineTo(x + bw / 2, by + bh);
      ctx.lineTo(x + bw / 2, by);
      ctx.stroke();
      const sy = by + bh - 30;
      slot(x - bw / 2 + 6, sy - 4, bw - 12, 26, solCtl, false);
      fit(`${shortSolution(s)} ▾`, x, sy + 9, bw - 20, 12, { color: th.muted, weight: 600 });
    };
    if (two) {
      drawBeaker(ax, sol.left, leftSolution);
      drawBeaker(cx, sol.right, rightSolution);
    } else drawBeaker(w / 2, sol.left, leftSolution);

    // Electrodes, with a slot around the part above the liquid.
    const f = runs ? Math.min(1, clk.t / 20) : 0;
    for (const s of ['left', 'right']) {
      const e = elec[s];
      const isCathode = r.cathode?.side === s;
      const plating = runs && !e.inert && (isCathode ? r.cathode.half.red.some(([, x]) => x === e.solid) : false);
      const wearing = runs && !e.inert && !isCathode && r.anode.half.red.some(([, x]) => x === e.solid);
      const ew = e.inert ? 8 : 18 * (plating ? 1 + 0.4 * f : wearing ? 1 - 0.4 * f : 1);
      ctx.fillStyle = th.element;
      roundRect(ctx, ex[s] - ew / 2, top, ew, by + bh * 0.82 - top, 2);
      ctx.fill();
      line(ctx, ex[s], top, ex[s], wireY, { color: th.ink, width: 2 });
      const outward = s === 'left' ? -1 : 1;
      const label = `${shortElectrode(e)} ▾`;
      ctx.font = `650 12px ${th.font}`;
      const lw = ctx.measureText(label).width;
      const lx = ex[s] + outward * 12;
      text(ctx, label, lx, top + 12, { size: 12, weight: 650, align: s === 'left' ? 'right' : 'left' });
      const x0 = Math.min(lx + outward * lw, ex[s] - ew / 2) - 6;
      const x1 = Math.max(lx + outward * lw, ex[s] + ew / 2) + 6;
      slot(x0, top - 4, x1 - x0, 32, s === 'left' ? leftElectrode : rightElectrode, false);
      // Gas forming at this electrode while the cell runs; decoration.
      const half = runs ? (isCathode ? r.cathode.half.red : r.anode.half.ox) : [];
      if (half.some(([, x]) => /\(g\)$/.test(x)) || (e.id === 'PtH2')) {
        for (let i = 0; i < 6; i++) {
          const yy = by + bh * 0.8 - (((runs ? clk.t : 0) * 30 + i * 23) % (bh * 0.55));
          ctx.beginPath();
          ctx.arc(ex[s] - outward * 10 + (i % 2) * 5 * outward, yy, 2.5, 0, Math.PI * 2);
          ctx.strokeStyle = th.muted;
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }
      // Role under the beaker, only once the cell runs.
      if (runs && r.cathode) {
        const bx = s === 'left' ? w * 0.25 : w * 0.75;
        const roleText = isCathode ? `Cathode (${r.signs.cathode}): reduction` : `Anode (${r.signs.anode}): oxidation`;
        const colW = w / 2 - 8;
        fit(roleText, bx, by + bh + 16, colW, 12, { weight: 650 });
        fit(isCathode ? reduction(r.cathode.half) : oxidation(r.anode.half), bx, by + bh + 33, colW, 12, { color: th.muted });
      }
    }

    // Mark where an electrode reacts with its own solution.
    for (const p of r.problems.filter((q) => q.code === 'direct')) {
      const bx = p.side === 'left' ? w * 0.25 : w * 0.75;
      fit(`${agent(p.sra.red)} reacts with ${agent(p.soa.ox)}`, bx, by + bh + 16, w / 2 - 8, 12, { color: th.danger, weight: 650 });
      fit('right here, not through the wire', bx, by + bh + 33, w / 2 - 8, 12, { color: th.danger });
    }

    // The wire, broken by the external part (or an empty slot) in the middle.
    const partW = 104;
    const partH = 34;
    const px = w / 2 - partW / 2;
    const ext = build.external;
    if (ext === 'none') {
      line(ctx, ex.left, wireY, px - 10, wireY, { color: th.ink, width: 2 });
      line(ctx, px + partW + 10, wireY, ex.right, wireY, { color: th.ink, width: 2 });
      slot(px, wireY - partH / 2, partW, partH, external, true);
      fit('+ connect ▾', w / 2, wireY, partW - 8, 12, { color: th.accent, weight: 650 });
    } else {
      line(ctx, ex.left, wireY, ex.right, wireY, { color: th.ink, width: 2 });
      if (ext !== 'wire') {
        ctx.fillStyle = th.surface;
        roundRect(ctx, px, wireY - partH / 2, partW, partH, 6);
        ctx.fill();
        ctx.strokeStyle = th.ink;
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      if (ext === 'voltmeter') {
        fit(volts(r.kind === 'voltaic' ? r.E : 0), w / 2, wireY, partW - 10, 13, { weight: 700, color: r.kind === 'voltaic' ? th.ink : th.danger });
      } else if (ext === 'supply') {
        // Cell symbol: long plate +, short plate −, + toward the chosen electrode.
        const plus = build.supply.positive === 'left' ? -1 : 1;
        const cxp = w / 2;
        line(ctx, cxp + plus * 5, wireY - 11, cxp + plus * 5, wireY + 11, { color: th.ink, width: 2 });
        line(ctx, cxp - plus * 5, wireY - 6, cxp - plus * 5, wireY + 6, { color: th.ink, width: 4 });
        text(ctx, '+', cxp + plus * 18, wireY - 6, { size: 13, weight: 700, align: 'center' });
        text(ctx, '−', cxp - plus * 18, wireY - 6, { size: 13, weight: 700, align: 'center' });
        text(ctx, `${fixed(build.supply.volts, 2)} V`, cxp, wireY + 26, { size: 11, color: th.muted, align: 'center' });
      }
      slot(px - 4, wireY - partH / 2 - 4, partW + 8, partH + 8, external, false);
      if (ext === 'wire') text(ctx, 'wire ▾', w / 2, wireY - 12, { size: 11, color: th.muted, align: 'center' });
    }

    // Salt bridge: an upturned U between the beakers.
    let lane = null;
    if (two) {
      const lx = ax + bw * 0.3;
      const rx = cx - bw * 0.3;
      const ty = by - 18;
      const byy = by + bh * 0.55;
      const b = build.bridge;
      ctx.save();
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(lx, byy);
      ctx.lineTo(lx, ty);
      ctx.lineTo(rx, ty);
      ctx.lineTo(rx, byy);
      if (b === 'none') {
        ctx.setLineDash([5, 4]);
        ctx.strokeStyle = th.accent;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      } else {
        ctx.strokeStyle = th.muted;
        ctx.lineWidth = 16;
        ctx.stroke();
        ctx.strokeStyle = th.surface;
        ctx.lineWidth = 12;
        ctx.stroke();
      }
      ctx.restore();
      const label = b === 'none' ? '+ salt bridge ▾' : b === 'sugar' ? 'sugar bridge ▾' : 'KNO₃(aq) bridge ▾';
      fit(label, w / 2, ty - 18, rx - lx + 40, 11, { color: b === 'none' ? th.accent : th.muted, weight: b === 'none' ? 650 : 500 });
      slot(lx - 12, ty - 30, rx - lx + 24, 44, bridge, b === 'none');
      lane = (k) => [[lx + k, byy], [lx + k, ty + k], [rx - k, ty + k], [rx - k, byy]];
    }

    if (!runs) return;
    // Decoration: electrons anode → cathode through the wire; bridge cations
    // drift toward the cathode, anions toward the anode.
    const a = ex[r.anode.side];
    const c = ex[r.cathode.side];
    const wire = [[a, top], [a, wireY], [c, wireY], [c, top]];
    const along = (pts, d) => {
      for (let i = 1; i < pts.length; i++) {
        const [x0, y0] = pts[i - 1];
        const [x1, y1] = pts[i];
        const seg = Math.hypot(x1 - x0, y1 - y0);
        if (d <= seg) return [x0 + ((x1 - x0) * d) / seg, y0 + ((y1 - y0) * d) / seg];
        d -= seg;
      }
      return pts.at(-1);
    };
    const length = (pts) => pts.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]), 0);
    const dots = (pts, color, gap, offset, rad, skip) => {
      const L = length(pts);
      ctx.fillStyle = color;
      for (let d = offset % gap; d < L; d += gap) {
        const [x, y] = along(pts, d);
        if (skip && skip(x, y)) continue;
        ctx.beginPath();
        ctx.arc(x, y, rad, 0, Math.PI * 2);
        ctx.fill();
      }
    };
    const inPart = (x, y) => ext !== 'wire' && Math.abs(y - wireY) < partH / 2 && Math.abs(x - w / 2) < partW / 2;
    dots(wire, th.electron, 26, clk.t * E_SPEED, 3.5, inPart);
    if (lane) {
      const toRight = r.cationsTo === 'right';
      const cat = lane(3);
      const an = lane(-3);
      dots(toRight ? cat : cat.reverse(), th.cation, 34, clk.t * 14, 2.6);
      dots(toRight ? an.reverse() : an, th.anion, 34, clk.t * 14, 2.6);
    }
  }
}
