export const MOVIES = {
  spiderverse: {
    id: 'spiderverse',
    title: 'Spider-Man: Into the Spider-Verse',
    time: '19:30',
    format: 'IMAX 3D · Laser',
    duration: '1h 57m',
    screenTint: 0xef4444,
    accentHex: '#ef4444',
    tagline: 'ANYONE CAN WEAR THE MASK',
    imageSrc: null,
    occupiedSeed: 17,
  },
  across: {
    id: 'across',
    title: 'Spider-Man: Across the Spider-Verse',
    time: '21:45',
    format: 'Dolby Atmos · 4K',
    duration: '2h 20m',
    screenTint: 0xf43f5e,
    accentHex: '#fb7185',
    tagline: 'IT’S HOW YOU WEAR IT THAT COUNTS',
    imageSrc: null,
    occupiedSeed: 41,
  },
  beyond: {
    id: 'beyond',
    title: 'Spider-Man: Beyond the Spider-Verse',
    time: '23:15',
    format: 'Laser 4K · 70mm',
    duration: '2h 25m',
    screenTint: 0x38bdf8,
    accentHex: '#38bdf8',
    tagline: 'THE MULTIVERSE CONVERGES',
    imageSrc: null,
    occupiedSeed: 73,
  },
};

export const TIERS = {
  front: {
    id: 'front',
    name: 'Front Screen Lounge',
    shortName: 'Front Lounge',
    price: 11,
    colorHex: 0x64748b,
    cssColor: '#cbd5e1',
    comfort: 'Deep-tilt low-back black lounge cushion with ottoman in the Slate Grey front zone.',
    features: '125° Lounge Tilt · Ottoman',
    seatSpacing: 1.05,
  },
  classic: {
    id: 'classic',
    name: 'Classic Plush',
    shortName: 'Classic Plush',
    price: 15,
    colorHex: 0x475569,
    cssColor: '#94a3b8',
    comfort: 'Ergonomic black seat with white edge trim in the Ash Grey lower-orchestra zone.',
    features: 'Contoured Cushion · Cupholder',
    seatSpacing: 0.92,
  },
  premium: {
    id: 'premium',
    name: 'Atmos Premium',
    shortName: 'Atmos Premium',
    price: 21,
    colorHex: 0x27272a,
    cssColor: '#e2e8f0',
    comfort: 'Acoustic winged headrest & extra legroom in the Deep Graphite sweet-spot zone.',
    features: 'Acoustic Wings · Extra Legroom',
    seatSpacing: 0.98,
  },
  vip: {
    id: 'vip',
    name: 'VIP Sovereign Recliner',
    shortName: 'VIP Recliner',
    price: 28,
    colorHex: 0x09090b,
    cssColor: '#f8fafc',
    comfort: 'Motorized 145° black recliner with white stitching, extended footrest & side table on the Obsidian top deck.',
    features: '145° Recline · Footrest & Table',
    seatSpacing: 1.28,
  },
};

export const SCREEN_CENTER = { x: 0, y: 4.9, z: -15.5 };

const ROW_SPECS = [
  { row: 'A', tier: 'front',   groups: [5, 5],       y: 0.32, z: -9.6,  arc: 0.018 },
  { row: 'B', tier: 'front',   groups: [6, 6],       y: 0.68, z: -7.9,  arc: 0.018 },
  { row: 'C', tier: 'classic', groups: [4, 8, 4],    y: 1.22, z: -5.8,  arc: 0.016 },
  { row: 'D', tier: 'classic', groups: [4, 8, 4],    y: 1.72, z: -4.2,  arc: 0.015 },
  { row: 'E', tier: 'classic', groups: [4, 8, 4],    y: 2.24, z: -2.6,  arc: 0.014 },
  { row: 'F', tier: 'classic', groups: [4, 8, 4],    y: 2.78, z: -1.0,  arc: 0.013 },
  { row: 'G', tier: 'premium', groups: [4, 8, 4],    y: 3.42, z: 0.8,   arc: 0.012 },
  { row: 'H', tier: 'premium', groups: [4, 8, 4],    y: 4.04, z: 2.5,   arc: 0.011 },
  { row: 'I', tier: 'premium', groups: [4, 8, 4],    y: 4.68, z: 4.2,   arc: 0.010 },
  { row: 'J', tier: 'vip',     groups: [2, 2, 2, 2, 2, 2], y: 5.55, z: 6.4, arc: 0.008 },
  { row: 'K', tier: 'vip',     groups: [2, 2, 2, 2, 2, 2], y: 6.32, z: 8.6, arc: 0.007 },
];

export function getRowSpecs() {
  return ROW_SPECS;
}

function deterministicHash(str, seed) {
  let h = seed;
  for (let i = 0; i < str.length; i++) {
    h = (h * 31 + str.charCodeAt(i)) % 997;
  }
  return h;
}

export function generateSeats(movieId = 'spiderverse') {
  const movie = MOVIES[movieId] || MOVIES.spiderverse;
  const seats = [];

  ROW_SPECS.forEach((spec, rowIndex) => {
    const tier = TIERS[spec.tier];
    const isVip = spec.tier === 'vip';
    const aisleWidth = isVip ? 0.62 : 1.05;
    const spacing = tier.seatSpacing;

    const totalSeats = spec.groups.reduce((a, b) => a + b, 0);
    const totalAisles = spec.groups.length - 1;
    const totalWidth = (totalSeats - 1) * spacing + totalAisles * (aisleWidth - (isVip ? 0.05 : 0.1));

    let cursorX = -totalWidth / 2;
    let seatNum = 1;

    spec.groups.forEach((groupCount, gIdx) => {
      for (let i = 0; i < groupCount; i++) {
        const x = cursorX;
        const curveZ = -Math.pow(x, 2) * spec.arc;
        const z = spec.z + curveZ;
        const y = spec.y;
        const yaw = Math.atan2(-x, z - SCREEN_CENTER.z) * 0.45;

        const id = `${spec.row}${seatNum}`;
        const h = deterministicHash(id, movie.occupiedSeed);
        const threshold = spec.tier === 'premium' ? 24 : spec.tier === 'classic' ? 19 : spec.tier === 'vip' ? 21 : 10;
        const occupied = (h % 100) < threshold;

        const dx = x - SCREEN_CENTER.x;
        const dy = (y + 1.15) - SCREEN_CENTER.y;
        const dz = z - SCREEN_CENTER.z;
        const distMeters = Math.sqrt(dx * dx + dy * dy + dz * dz);
        const distFeet = Math.round(distMeters * 3.28084);

        const pitchRad = Math.atan2(SCREEN_CENTER.y - (y + 1.15), z - SCREEN_CENTER.z);
        const pitchDeg = Math.round((pitchRad * 180) / Math.PI);

        const centerPenalty = Math.abs(x) * 1.65;
        const anglePenalty = Math.abs(pitchDeg - 4) * 1.35;
        const distPenalty = Math.abs(distMeters - 17.5) * 1.1;
        const sightlineScore = Math.max(64, Math.min(99, Math.round(100 - centerPenalty - anglePenalty - distPenalty)));

        seats.push({
          id,
          row: spec.row,
          rowIndex,
          number: seatNum,
          tierId: spec.tier,
          tier,
          x,
          y,
          z,
          yaw,
          occupied,
          distFeet,
          pitchDeg,
          sightlineScore,
          isPodPair: isVip,
          podSide: isVip ? (i === 0 ? 'left' : 'right') : null,
        });

        seatNum += 1;
        if (i < groupCount - 1) {
          cursorX += spacing;
        }
      }
      if (gIdx < spec.groups.length - 1) {
        cursorX += spacing + aisleWidth;
      }
    });
  });

  return seats;
}
