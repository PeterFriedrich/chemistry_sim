// Every simulation the site hosts. The home page and the sim page both render
// from this list; tests/catalog.test.js checks that each entry has a module
// under js/sims/ exporting what sim-page.js needs.
//
// Units follow the Alberta Chemistry 20 and Chemistry 30 programs of study.

export const courses = [
  {
    id: 'c20',
    title: 'Chemistry 20',
    units: [
      { id: 'A', title: 'The Diversity of Matter and Chemical Bonding' },
      { id: 'B', title: 'Forms of Matter: Gases' },
      { id: 'C', title: 'Matter as Solutions, Acids, and Bases' },
      { id: 'D', title: 'Quantitative Relationships in Chemical Changes' },
    ],
  },
  {
    id: 'c30',
    title: 'Chemistry 30',
    units: [
      { id: 'A', title: 'Thermochemical Changes' },
      { id: 'B', title: 'Electrochemical Changes' },
      { id: 'C', title: 'Chemical Changes of Organic Compounds' },
      { id: 'D', title: 'Chemical Equilibrium Focusing on Acid–Base Systems' },
    ],
  },
];

export const sims = [
  {
    id: 'periodic',
    course: 'c20',
    unit: 'A',
    title: 'The Periodic Table: Period, Group and Electrons',
    summary: 'Tap an element on the booklet’s periodic table. Read its period and group, then its valence electrons (group number, or group − 10) and total electrons (Z), drawn as an energy-level diagram and a Lewis symbol. Turn on the ion: the booklet’s charge (or 8 − valence for a nonmetal), electrons = Z − charge, and the noble gas it matches.',
    concepts: ['period = energy levels', 'valence electrons from the group', 'electrons = protons = Z', 'Lewis symbols', 'ion charges'],
  },
  {
    id: 'bonding',
    course: 'c20',
    unit: 'A',
    title: 'Lewis Structures, Shapes and Polarity',
    summary: 'Type a molecule. Build its Lewis structure from each atom’s bonding capacity, find its VSEPR shape from the electron groups on the central atom, classify each bond by ΔEN from the booklet’s electronegativities, and see whether the bond dipoles cancel.',
    concepts: ['bonding capacity', 'VSEPR shapes', 'ΔEN and bond type', 'polar and nonpolar molecules'],
  },
  {
    id: 'forces',
    course: 'c20',
    unit: 'A',
    title: 'Intermolecular Forces and Boiling Points',
    summary: 'Pick two substances. See which intermolecular forces act between their molecules (London forces from the number of electrons, dipole–dipole forces if polar, hydrogen bonding if H is bonded to N, O or F) and predict which has the higher boiling point.',
    concepts: ['London dispersion forces', 'dipole–dipole forces', 'hydrogen bonding', 'boiling-point trends'],
  },
  {
    id: 'naming',
    course: 'c20',
    unit: 'A',
    title: 'Names and Formulas',
    summary: 'Type a formula or a name and get the other, step by step: ionic compounds with the booklet’s ion charges and polyatomic ions (Roman numerals, brackets, hydrates), molecular compounds with prefixes, acids by their IUPAC and classical names, elements, and common names.',
    concepts: ['ionic charge balance', 'Roman numerals', 'polyatomic ions', 'prefixes', 'acid names'],
  },
  {
    id: 'gaslaws',
    course: 'c20',
    unit: 'B',
    title: 'Gas Laws, PV = nRT and Kinetic Molecular Theory',
    summary: 'One sample of gas goes from state 1 to state 2 by Boyle’s, Charles’s, Gay-Lussac’s or the combined gas law, with the particles and a graph showing why. Or solve PV = nRT and molar-volume questions at STP and SATP, or analyse a gas collected over water for an experimental molar mass or R.',
    concepts: ['P₁V₁/T₁ = P₂V₂/T₂', 'kelvin temperatures', 'PV = nRT', 'molar volume at STP and SATP', 'kinetic molecular theory'],
  },
  {
    id: 'dissociation',
    course: 'c20',
    unit: 'C',
    title: 'Dissociation: Ions in Water',
    summary: 'Drop a solute into water and watch it break up: an ionic compound into its ions, each wrapped in water molecules turned the right way; a molecular compound into whole molecules; an acid ionizing with water. Write the equation, find each ion’s concentration from the solute’s, and see which solutions conduct.',
    concepts: ['dissociation equations', '[ion] = coefficient × c', 'electrolytes and conductivity', 'strong and weak acids', 'solubility table'],
  },
  {
    id: 'calorimetry',
    course: 'c30',
    unit: 'A',
    title: 'Simple Calorimetry',
    summary: 'Q = mcΔt for one object — water, air, a foam cup or a metal warming or cooling — then a hot metal block in water, air or a cup: the heat one loses is the heat the other gains; or burn a fuel in a bomb calorimeter, Q = CΔt.',
    concepts: ['Q = mcΔt', 'heat lost = heat gained', 'specific heat capacity', 'bomb calorimeter Q = CΔt'],
  },
  {
    id: 'hess',
    course: 'c30',
    unit: 'A',
    title: 'Enthalpy of Reaction from ΔfH°',
    summary: 'Pick a balanced reaction and get ΔrH from the Data Booklet’s formation enthalpies, drawn as an enthalpy diagram with the Hess route through the elements. Or a phase change (ΔH = nΔfusH or nΔvapH), or a ΔH given for an equation, scaled by n ÷ coefficient; or add given equations (reverse, multiply, cancel) to reach a target.',
    concepts: ['ΔrH = ΣnΔfH°(products) − ΣnΔfH°(reactants)', 'Hess’s law', 'ΔH = nΔrH', 'adding equations'],
  },
  {
    id: 'fuel',
    course: 'c30',
    unit: 'A',
    title: 'Burning a Fuel Under a Can',
    summary: 'Burn a measured mass of fuel under a can of water. From the temperature rise find the experimental molar enthalpy of combustion, then compare it with ΔcH° from the booklet’s formation enthalpies to get the efficiency. Or solve a given-values question: efficiency, fuel mass or Δt for any heated object.',
    concepts: ['nΔcH = −mcΔt', 'n = m/M', 'efficiency'],
  },
  {
    id: 'activation',
    course: 'c30',
    unit: 'A',
    title: 'Activation Energy and Catalysts',
    summary: 'A potential-energy diagram for a reaction from the booklet: set Ea, read Ea(reverse) = Ea(forward) − ΔH, and add a catalyst to see both barriers drop while ΔH stays the same.',
    concepts: ['activated complex', 'Ea(reverse) = Ea(forward) − ΔH', 'catalysts'],
  },
  {
    id: 'voltaic',
    course: 'c30',
    unit: 'B',
    title: 'Voltaic Cell Builder',
    summary: 'Pick two half-cells from the Data Booklet’s redox table. See which is the cathode, the cell potential, the balanced net equation and which way electrons and ions move.',
    concepts: ['E°cell = E°cathode − E°anode', 'SOA and SRA', 'electron balance'],
  },
  {
    id: 'electrolysis',
    course: 'c30',
    unit: 'B',
    title: 'Electrolysis and Faraday’s Law',
    summary: 'Run a current through an aqueous electrolyte. Find the SOA and SRA from the redox table, then how much product forms: Q = It, n = Q/F, m = nM.',
    concepts: ['SOA and SRA with water', 'minimum voltage', 'Q = It, n = Q/F'],
  },
  {
    id: 'cells',
    course: 'c30',
    unit: 'B',
    title: 'Assemble a Cell: Voltaic or Electrolytic',
    summary: 'Build a cell from parts: electrodes, solutions, a salt bridge, and a wire, voltmeter or power supply. A complete voltaic cell runs and shows its cathode, anode and E°cell; add a supply and it becomes electrolytic. Leave a part out or choose the wrong one and the sim says why nothing flows.',
    concepts: ['parts of a cell', 'voltaic vs electrolytic', 'electrode signs', 'SOA and SRA', 'minimum voltage'],
  },
  {
    id: 'spontaneity',
    course: 'c30',
    unit: 'B',
    title: 'Predicting Redox Reactions',
    summary: 'Mix two reagents and use the Data Booklet’s redox table: list the entities, find the SOA and SRA, balance the electrons in the net equation and decide from E°net whether the reaction is spontaneous.',
    concepts: ['SOA and SRA from the table', 'balancing electrons', 'E°net = E°SOA − E°SRA'],
  },
  {
    id: 'balancing',
    course: 'c30',
    unit: 'B',
    title: 'Balancing Redox Equations',
    summary: 'Balance a half-reaction the booklet does not print, in acidic or basic solution, one step at a time; combine two into a net ionic equation; or find oxidation numbers to see what is oxidized and reduced, and whether a reaction is redox at all.',
    concepts: ['half-reaction method', 'acidic and basic solutions', 'net ionic equations', 'oxidation numbers'],
  },
  {
    id: 'organic',
    course: 'c30',
    unit: 'C',
    title: 'Naming Organic Compounds',
    summary: 'Build a chain with branches, a double or triple bond, halogens or an –OH, and get its IUPAC name, formulas and line diagram — including when the longest chain is not the one you drew.',
    concepts: ['parent chain and numbering', 'alkanes, alkenes, alkynes', 'alcohols and organic halides'],
  },
  {
    id: 'lechatelier',
    course: 'c30',
    unit: 'D',
    title: 'Le Châtelier’s Principle',
    summary: 'Stress a system at equilibrium: add or remove a species, change the volume or the temperature, add a catalyst. Compare Q with Kc to predict the shift, then watch the concentrations settle.',
    concepts: ['Kc expression', 'Q vs Kc', 'only temperature changes Kc'],
  },
  {
    id: 'bronsted',
    course: 'c30',
    unit: 'D',
    title: 'Predicting Acid–Base Reactions',
    summary: 'Mix two solutions and use the Data Booklet’s acid table: list the entities, find the strongest acid and base, write the proton transfer and decide which side is favoured.',
    concepts: ['Brønsted–Lowry acids and bases', 'SA and SB from the table', 'products or reactants favoured'],
  },
  {
    id: 'titration',
    course: 'c30',
    unit: 'D',
    title: 'Acid–Base Titration Curves',
    summary: 'Titrate a strong or weak acid or base and watch the pH curve. Find the equivalence volume, the initial and equivalence pH, pKa at half-equivalence, and which indicator from the booklet fits.',
    concepts: ['n = cV, Veq', 'Ka, Kb = Kw/Ka', 'indicator choice'],
  },
];

export function findSim(id) {
  return sims.find((s) => s.id === id) ?? null;
}

export function unitOf(sim) {
  const course = courses.find((c) => c.id === sim.course);
  return { course, unit: course?.units.find((u) => u.id === sim.unit) };
}
