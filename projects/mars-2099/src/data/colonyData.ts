import { BuildingDefinition, TechArticle } from '../types/colony';

export const BUILDINGS: BuildingDefinition[] = [
  {
    id: 'command',
    name: 'Central Command HQ',
    code: 'CMD-01 // OLYMPUS NEXUS',
    category: 'Mission Control & Life Support Core',
    position: [0, 0, 0],
    footprintRadius: 13.5,
    cameraFocusOffset: [18, 13, 22],
    cameraTargetOffset: [0, 4.5, 0],
    supportsInterior: true,
    interiorEntryPosition: [0, 2.5, 8.6],
    interiorCenter: [0, 0, 0],
    interiorRadius: 9.2,
    purpose:
      'Neural nerve center of Ares Prime. Coordinates orbital telemetry, atmospheric scrubbing, thermal grid routing, and automated drone dispatch.',
    status: 'NOMINAL // ALL 6 SECTOR LINKS LOCKED',
    statusLevel: 'OPTIMAL',
    colorHex: '#00f0ff',
    specs: [
      { label: 'Dome Diameter', value: '24.0 m' },
      { label: 'Shielding', value: 'Aero-Silica + Borated HDPE' },
      { label: 'Pressure', value: '101.3 kPa (Earth Sea-Level)' },
      { label: 'Power Draw', value: '2.4 MW' },
    ],
    interactives: [
      {
        id: 'cmd-holo-table',
        label: 'Tactical Mars Holo-Table',
        subtitle: 'SECTOR TOPOGRAPHY & ORBITAL SYNC',
        description:
          'Projects real-time LIDAR elevation scans of Jezero Basin, subsurface ice deposits, and autonomous patrol drone corridors.',
        metrics: [
          { label: 'Orbital Satellites', value: '4 LOCKED', accent: 'cyan' },
          { label: 'Ice Aquifer Depth', value: '14.2 m', accent: 'emerald' },
          { label: 'Perimeter Integrity', value: '99.94%', accent: 'cyan' },
        ],
        actionLabel: 'Cycle Holo Mode',
        actionType: 'toggle-holo',
      },
      {
        id: 'cmd-life-support',
        label: 'Atmos & Habitat Console',
        subtitle: 'CLOSED-LOOP LIFE SUPPORT MATRIX',
        description:
          'Balances N2/O2 ratios across all pressurized glass corridors and monitors radiation shielding capacitance during solar flare alerts.',
        metrics: [
          { label: 'O2 Concentration', value: '21.1%', accent: 'emerald' },
          { label: 'CO2 Scrubbing', value: '390 ppm', accent: 'cyan' },
          { label: 'Thermal Delta', value: '+22.4 °C', accent: 'amber' },
        ],
      },
      {
        id: 'cmd-airlock',
        label: 'South Airlock Gate',
        subtitle: 'PRESSURIZED PLAZA HATCH',
        description:
          'Dual-seal titanium airlock linking Central Command HQ to the main surface promenade and rover hangar.',
        metrics: [
          { label: 'Seal Status', value: 'ENGAGED', accent: 'cyan' },
          { label: 'Cycle Time', value: '2.2 sec', accent: 'emerald' },
        ],
        actionLabel: 'Toggle Airlock Door',
        actionType: 'toggle-door',
      },
    ],
  },
  {
    id: 'lab',
    name: 'Astrobiology Research Lab',
    code: 'SCI-02 // BIO-GEO WING',
    category: 'Planetary Science & Cryo-Core Analysis',
    position: [-32, 0, -14],
    footprintRadius: 11.5,
    cameraFocusOffset: [-15, 11, 18],
    cameraTargetOffset: [0, 3.5, 0],
    supportsInterior: true,
    interiorEntryPosition: [-32, 2.35, -6.4],
    interiorCenter: [-32, 0, -14],
    interiorRadius: 7.8,
    purpose:
      'Houses deep-core drilling analyzers, cryogenic Martian ice vaults, extremophile bioreactors, and laser Raman spectrometers.',
    status: 'ACTIVE // ANALYZING CORE SAMPLE #M-419',
    statusLevel: 'ACTIVE',
    colorHex: '#38bdf8',
    specs: [
      { label: 'Cleanroom Class', value: 'ISO-4 Biosafety' },
      { label: 'Cryo Vault Temp', value: '-188 °C' },
      { label: 'Active Samples', value: '142 Cores' },
      { label: 'Spectrometer', value: 'Laser-Raman 405nm' },
    ],
    interactives: [
      {
        id: 'lab-cryo-core',
        label: 'Cryo-Core Containment Array',
        subtitle: 'SUBSURFACE REGOLITH & BRINE SPECIMENS',
        description:
          'Maintains ancient Martian clay cores extracted from 42m depth in pristine thermal suspension for organic biosignature scanning.',
        metrics: [
          { label: 'Sample ID', value: 'JEZ-CORE-419', accent: 'cyan' },
          { label: 'Hydrated Minerals', value: '38.6 wt%', accent: 'emerald' },
          { label: 'Chamber Temp', value: '-188.2 °C', accent: 'cyan' },
        ],
        actionLabel: 'Trigger Laser Scan',
        actionType: 'toggle-scan',
      },
      {
        id: 'lab-spectrometer',
        label: 'Molecular Spectrometer Deck',
        subtitle: 'ISOTOPE & PERCHLORATE ASSAY',
        description:
          'Automated robotic pipetting arm and holographic mass-spec analyzer mapping sulfur isotopes and soil detoxification enzymes.',
        metrics: [
          { label: 'Scan Resolution', value: '0.02 ppm', accent: 'cyan' },
          { label: 'Perchlorate Breakdown', value: '98.1%', accent: 'emerald' },
        ],
      },
      {
        id: 'lab-airlock',
        label: 'Lab Pressurized Airlock',
        subtitle: 'DECONTAMINATION BULKHEAD',
        description:
          'Positive-pressure electrostatic dust removal airlock preventing fine iron-oxide particles from entering cleanroom benches.',
        metrics: [
          { label: 'Dust Electrostatic', value: 'ACTIVE', accent: 'amber' },
          { label: 'Airlock Pressure', value: '101.4 kPa', accent: 'cyan' },
        ],
        actionLabel: 'Toggle Airlock Door',
        actionType: 'toggle-door',
      },
    ],
  },
  {
    id: 'greenhouse',
    name: 'Hydroponic Bio-Dome',
    code: 'BIO-03 // EDEN BIOSPHERE',
    category: 'Closed-Loop Agriculture & O2 Generation',
    position: [32, 0, -14],
    footprintRadius: 12.2,
    cameraFocusOffset: [16, 12, 19],
    cameraTargetOffset: [0, 3.8, 0],
    supportsInterior: true,
    interiorEntryPosition: [32, 2.35, -5.8],
    interiorCenter: [32, 0, -14],
    interiorRadius: 8.4,
    purpose:
      'Multi-tier aeroponic and hydroponic biosphere producing fresh crops, spirulina bioreactors, and 44% of colony breathable oxygen.',
    status: 'FLOURISHING // IRRIGATION CYCLE ACTIVE',
    statusLevel: 'OPTIMAL',
    colorHex: '#22c55e',
    specs: [
      { label: 'Crop Biomass', value: '4,820 kg' },
      { label: 'O2 Output', value: '+1,140 kg/Sol' },
      { label: 'Water Recycling', value: '99.2% Closed Loop' },
      { label: 'Grow Spectrum', value: 'Full PAR LED 450/660nm' },
    ],
    interactives: [
      {
        id: 'gh-irrigation',
        label: 'Automated Mist Irrigation Rig',
        subtitle: 'ROTATING AEROPONIC NOZZLE GRID',
        description:
          'Delivers nutrient-enriched oxygenated mist directly to suspended plant root systems while recapturing transpired humidity.',
        metrics: [
          { label: 'Humidity', value: '74.5%', accent: 'emerald' },
          { label: 'Nutrient EC', value: '1.85 mS/cm', accent: 'cyan' },
          { label: 'Water Recovery', value: '99.2%', accent: 'emerald' },
        ],
        actionLabel: 'Toggle Mist Sprayers',
        actionType: 'toggle-irrigation',
      },
      {
        id: 'gh-crop-matrix',
        label: 'Botanical Yield Terminal',
        subtitle: 'DWARF WHEAT, SOY & MICROGREENS',
        description:
          'Tracks photosynthetic efficiency across 12 vertical hydroponic racks engineered for low-gravity Martian cultivation.',
        metrics: [
          { label: 'Daily Calories', value: '185,000 kcal', accent: 'emerald' },
          { label: 'Photosynth Rate', value: '94.8%', accent: 'cyan' },
        ],
      },
      {
        id: 'gh-airlock',
        label: 'Biosphere Airlock Door',
        subtitle: 'HUMIDITY CONTAINMENT SEAL',
        description:
          'Regulates vapor pressure differential between the lush tropical greenhouse interior and dry Mars corridors.',
        metrics: [
          { label: 'Vapor Lock', value: 'SEALED', accent: 'emerald' },
          { label: 'CO2 Enrichment', value: '950 ppm', accent: 'amber' },
        ],
        actionLabel: 'Toggle Airlock Door',
        actionType: 'toggle-door',
      },
    ],
  },
  {
    id: 'solar',
    name: 'Perovskite Solar Farm',
    code: 'PWR-04 // SOLGRID ARRAY',
    category: 'Photovoltaic Generation & Solid-State Storage',
    position: [-36, 0, 24],
    footprintRadius: 15,
    cameraFocusOffset: [-18, 14, 22],
    cameraTargetOffset: [0, 2.5, 0],
    supportsInterior: false,
    purpose:
      'Dual-axis sun-tracking solar wings coated with electrostatic dust-repellent film, paired with 400 MWh solid-state graphene capacitor towers.',
    status: 'GENERATING // AUTO-TRACKING SOLAR ARC',
    statusLevel: 'OPTIMAL',
    colorHex: '#f59e0b',
    specs: [
      { label: 'Tracking Wings', value: '12 Dual-Axis Units' },
      { label: 'Peak Output', value: '18.6 MW' },
      { label: 'Battery Reserve', value: '400 MWh' },
      { label: 'Dust Repulsion', value: 'Electrostatic EDS' },
    ],
  },
  {
    id: 'launchpad',
    name: 'Spaceport Landing Pad',
    code: 'SPC-05 // ARES-IX PAD 01',
    category: 'Heavy Orbital Transit & Methane Propellant',
    position: [42, 0, 24],
    footprintRadius: 16.5,
    cameraFocusOffset: [22, 16, 26],
    cameraTargetOffset: [0, 6, 0],
    supportsInterior: false,
    purpose:
      'Sintered basalt blast apron engineered for reusable Methalox Mars Ascent/Descent Landers carrying crew, cargo, and Earth return payloads.',
    status: 'PAD ARMED // ARES-IX LANDER READY',
    statusLevel: 'ACTIVE',
    colorHex: '#ff6b2c',
    specs: [
      { label: 'Pad Diameter', value: '32.0 m' },
      { label: 'Active Vessel', value: 'ARES-IX Heavy Lander' },
      { label: 'Propellant', value: 'LOX / LCH4 (Sabatier)' },
      { label: 'Blast Deflector', value: 'Basalt-Ceramic' },
    ],
  },
  {
    id: 'garage',
    name: 'Rover Garage & Bay',
    code: 'VEH-06 // PATHFINDER HANGAR',
    category: 'Autonomous Fleet & Regolith Engineering',
    position: [0, 0, 30],
    footprintRadius: 10,
    cameraFocusOffset: [16, 11, 18],
    cameraTargetOffset: [0, 3, 2],
    supportsInterior: false,
    purpose:
      'Pressurized vehicle maintenance hangar housing charging induction pads, spare rocker-bogie wheel assemblies, and the Pathfinder-99 expedition rover.',
    status: 'BAY OPEN // PATHFINDER-99 DEPLOYED',
    statusLevel: 'ACTIVE',
    colorHex: '#f97316',
    specs: [
      { label: 'Assigned Rover', value: 'Pathfinder-99 (6x6)' },
      { label: 'Fast Charge', value: '850 kW Inductive' },
      { label: 'Range Radius', value: '420 km per charge' },
      { label: 'Bay Door', value: 'Hydraulic Blast Gate' },
    ],
  },
  {
    id: 'comms',
    name: 'Deep-Space Comms Array',
    code: 'COM-07 // HELIOS UPLINK',
    category: 'Optical Laser & Ka-Band Earth Relay',
    position: [-16, 0, -38],
    footprintRadius: 8.5,
    cameraFocusOffset: [-14, 14, 18],
    cameraTargetOffset: [0, 8, 0],
    supportsInterior: false,
    purpose:
      'High-gain parabolic dish and optical laser relay maintaining encrypted 1.2 Gbps telemetry links with Earth and Mars-orbiting relay constellations.',
    status: 'LOCKED // EARTH LINK LATENCY 11m 42s',
    statusLevel: 'OPTIMAL',
    colorHex: '#a855f7',
    specs: [
      { label: 'Dish Aperture', value: '9.4 m Carbon Mesh' },
      { label: 'Optical Bandwidth', value: '1.2 Gbps Laser' },
      { label: 'Weather Lidar', value: 'Dust Opacity Radar' },
      { label: 'Mast Height', value: '24.5 m' },
    ],
  },
  {
    id: 'moxie',
    name: 'MOXIE-99 & Crew Hab',
    code: 'HAB-08 // OXIDE CONVERTER',
    category: 'In-Situ Resource Utilization & Quarters',
    position: [16, 0, -38],
    footprintRadius: 9.5,
    cameraFocusOffset: [15, 11, 17],
    cameraTargetOffset: [0, 4, 0],
    supportsInterior: false,
    purpose:
      'Extracts pure oxygen directly from Mars’ 95% CO2 atmosphere via solid-oxide electrolysis while providing radiation-hardened habitation pods for 48 colonists.',
    status: 'SYNTHESIZING // 98.4% O2 PURITY',
    statusLevel: 'OPTIMAL',
    colorHex: '#06b6d4',
    specs: [
      { label: 'CO2 Intake', value: '1,950 kg/Sol' },
      { label: 'O2 Production', value: '710 kg/Sol' },
      { label: 'Crew Berths', value: '48 Modular Suites' },
      { label: 'Electrolysis Temp', value: '800 °C Ceramic Stack' },
    ],
  },
];

export const TECH_ARTICLES: TechArticle[] = [
  {
    id: 'tech-moxie',
    title: 'MOXIE-99 Atmospheric Synthesis',
    subtitle: 'Solid-Oxide CO2 Electrolysis & Sabatier Fuel',
    buildingId: 'moxie',
    tag: 'LIFE SUPPORT & ISRU',
    summary:
      'Instead of shipping heavy oxygen tanks from Earth, Mars 2099 colonies split ambient Martian carbon dioxide (95.3% of the atmosphere) into breathable O2 and CO, plus liquid methane propellant when combined with subsurface water ice.',
    details: [
      'Ceramic solid-oxide stacks operate at 800 °C powered by solar-thermal recovery.',
      'Supplies both habitat breathing reserves and Ares-IX rocket oxidizer tanks.',
      'Electrostatic pre-filters scrub micron-scale iron-oxide dust before compression.',
    ],
    metrics: [
      { label: 'O2 Purity', value: '99.6%' },
      { label: 'Daily Yield', value: '710 kg/Sol' },
    ],
  },
  {
    id: 'tech-domes',
    title: 'Geodesic Aero-Glass Domes',
    subtitle: 'Radiation-Shielded Pressurized Architecture',
    buildingId: 'command',
    tag: 'STRUCTURAL ENGINEERING',
    summary:
      'Mars lacks a global magnetosphere and has 1% of Earth’s atmospheric pressure. Interconnected triangular aero-silica domes resist 101 kPa internal outward pressure while blocking harmful cosmic UV and secondary radiation.',
    details: [
      'Hexagonal titanium-carbon lattice distributes tensile loads evenly across sintered regolith foundations.',
      'Double-glazed panes contain UV-absorbing aerogel and self-healing polymer laminations.',
      'Pressurized airlock tunnels allow colonists to traverse sectors without EVA suits.',
    ],
    metrics: [
      { label: 'Internal Pressure', value: '101.3 kPa' },
      { label: 'UV Attenuation', value: '99.98%' },
    ],
  },
  {
    id: 'tech-hydro',
    title: 'Closed-Loop Hydroponic Biospheres',
    subtitle: 'Regenerative Crop Towers & Mist Irrigation',
    buildingId: 'greenhouse',
    tag: 'BIOREGENERATIVE FOOD',
    summary:
      'Every drop of water in the Eden Biosphere is precious. High-efficiency aeroponic misters spray roots in suspended nutrient towers while full-spectrum tunable LEDs accelerate photosynthesis under Mars’ weaker 43% solar irradiance.',
    details: [
      'Recaptures 99.2% of plant transpiration moisture via dehumidifying condensers.',
      'Produces calorie-dense dwarf wheat, soy, spirulina, and vitamin-rich greens.',
      'Naturally converts crew CO2 exhaust back into fresh oxygen.',
    ],
    metrics: [
      { label: 'Water Recovery', value: '99.2%' },
      { label: 'O2 Contribution', value: '44% of Colony' },
    ],
  },
  {
    id: 'tech-solar',
    title: 'Electrodynamic Solar & Grid Storage',
    subtitle: 'Dual-Axis Perovskite Wings & Dust Repulsion',
    buildingId: 'solar',
    tag: 'ENERGY INFRASTRUCTURE',
    summary:
      'Martian dust storms can coat static panels and slash energy output. Mars 2099 arrays combine high-efficiency tandem perovskite cells with electrodynamic dust shields (EDS) that pulse high-voltage waves to shake regolith clear.',
    details: [
      'Motorized dual-axis trackers follow the Martian sun from dawn to sunset.',
      'Graphene solid-state battery towers buffer power through 12-hour nights and multi-Sol storms.',
      'Smart load-shedding automatically prioritizes life-support domes during emergencies.',
    ],
    metrics: [
      { label: 'Peak Array Power', value: '18.6 MW' },
      { label: 'Storage Bank', value: '400 MWh' },
    ],
  },
  {
    id: 'tech-rover',
    title: 'Pathfinder-99 Rocker-Bogie Mobility',
    subtitle: 'All-Terrain Regolith Reconnaissance',
    buildingId: 'garage',
    tag: 'SURFACE MOBILITY',
    summary:
      'Six independently driven titanium-mesh wheels on articulated rocker-bogie suspension allow Pathfinder-99 to climb 30-degree crater rims without flipping, maintaining smooth camera mast stabilization and inductive pad recharging.',
    details: [
      'Shape-memory nitinol mesh tires absorb boulders without pneumatic punctures.',
      'High-output LED spotlights and millimeter-wave radar guide navigation inside blinding dust storms.',
      'Articulated sampling arm drills and seals regolith cores for the Astrobiology Lab.',
    ],
    metrics: [
      { label: 'Drive Train', value: '6x6 Hub Motors' },
      { label: 'Max Grade', value: '32° Slope' },
    ],
  },
  {
    id: 'tech-comms',
    title: 'Optical Deep-Space Laser Relay',
    subtitle: 'High-Bandwidth Earth-Mars Link',
    buildingId: 'comms',
    tag: 'TELECOMMUNICATIONS',
    summary:
      'Because light takes 4 to 24 minutes to travel between Earth and Mars, high-throughput optical laser bursts paired with Ka-band tracking dishes synchronize mission science data, software patches, and crew messages.',
    details: [
      'Active gimbal locks onto Mars Reconnaissance and Ares-Sync orbital relay satellites.',
      'Integrated atmospheric LIDAR tracks approaching dust fronts hours before arrival.',
    ],
    metrics: [
      { label: 'Optical Link', value: '1.2 Gbps' },
      { label: 'Earth Delay', value: '11m 42s' },
    ],
  },
];

export const PATHWAY_SEGMENTS: Array<{ from: [number, number]; to: [number, number]; pressurized?: boolean }> = [
  // Pressurized glass corridors between main domes
  { from: [0, 0], to: [-32, -14], pressurized: true },
  { from: [0, 0], to: [32, -14], pressurized: true },
  { from: [0, 0], to: [-16, -38], pressurized: true },
  { from: [0, 0], to: [16, -38], pressurized: true },
  // Surface glowing walkways & transit strips
  { from: [0, 12], to: [0, 24], pressurized: false },
  { from: [0, 18], to: [-30, 22], pressurized: false },
  { from: [0, 18], to: [34, 22], pressurized: false },
  { from: [-32, -4], to: [-36, 14], pressurized: false },
  { from: [32, -4], to: [40, 12], pressurized: false },
];
