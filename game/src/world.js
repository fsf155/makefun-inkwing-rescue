// The ink valley: a winding river, twelve rescue rings, lanterns to gather,
// storm pillars to dodge, villages below, and a sky-deck runway at the end.
// Everything is placed from a fixed seed so every sortie flies the same valley.

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const riverCenter = (z) => Math.sin(z * 0.0016) * 260 + Math.sin(z * 0.00043) * 140;

export function terrainHeight(x, z) {
  const d = Math.abs(x - riverCenter(z));
  const valley = Math.max(0, d - 190) / 520;
  const ridge = Math.sin(x * 0.004 + z * 0.0017) * 26 + Math.sin(z * 0.006 - x * 0.002) * 18;
  return Math.min(230, valley * valley * 300 + Math.max(0, ridge) * Math.min(1, valley + 0.15));
}

export function buildCourse() {
  const rnd = mulberry32(20261219);
  const rings = [];
  for (let i = 0; i < 12; i++) {
    const z = 420 + i * 430;
    rings.push({
      id: i, x: riverCenter(z) + Math.sin(i * 1.7) * 120, z,
      y: 105 + Math.sin(i * 2.3) * 42 + (i % 3) * 14, r: 34 - Math.min(8, i * 0.6),
      done: false, missed: false,
    });
  }
  const lanterns = [];
  for (let i = 0; i < 26; i++) {
    const z = 260 + i * 205 + rnd() * 70;
    lanterns.push({
      x: riverCenter(z) + (rnd() - 0.5) * 300, z, y: 70 + rnd() * 110,
      taken: false, phase: rnd() * Math.PI * 2,
    });
  }
  const pillars = [];
  for (let i = 0; i < 22; i++) {
    const z = 650 + i * 235 + rnd() * 90;
    const side = i % 2 === 0 ? 1 : -1;
    pillars.push({
      x: riverCenter(z) + side * (85 + rnd() * 150), z,
      top: 120 + rnd() * 130, w: 13 + rnd() * 9, lean: (rnd() - 0.5) * 0.16,
    });
  }
  const villages = [];
  for (let i = 0; i < 9; i++) {
    const z = 500 + i * 590 + rnd() * 160;
    const side = i % 2 === 0 ? -1 : 1;
    villages.push({ x: riverCenter(z) + side * (230 + rnd() * 90), z, seed: Math.floor(rnd() * 1e6) });
  }
  const trees = [];
  for (let i = 0; i < 340; i++) {
    const z = rnd() * 5800;
    const x = riverCenter(z) + (rnd() - 0.5) * 1500;
    if (Math.abs(x - riverCenter(z)) < 95) continue;
    trees.push({ x, z, s: 0.7 + rnd() * 1.1, tone: rnd() });
  }
  const deckZ = 420 + 12 * 430 + 260;
  // Three trapped spirit birds, one per act. Rescue costs wind energy
  // earned by threading rings, so rings, storm and rescue are one loop.
  const spiritBirds = [3, 7, 11].map((ringIdx, i) => {
    const r = rings[ringIdx];
    return {
      id: i, x: r.x + (i % 2 ? -46 : 46), y: r.y + 12, z: r.z + 190,
      rescued: false, hold: 0, phase: i * 2.1,
    };
  });
  // Two readable storm fronts: a crosswind wall with one safe gap in
  // Act II, an ink vortex that pulls the bird off line in Act III.
  const storms = [
    { kind: "wall", z: 2050, gapX: riverCenter(2050) - 60, gapR: 95, passed: false, warned: false },
    { kind: "vortex", z: 4050, x: riverCenter(4050) + 40, y: 125, r: 210, passed: false, warned: false },
  ];
  return {
    rings, lanterns, pillars, villages, trees, spiritBirds, storms,
    deck: { x: riverCenter(deckZ), z: deckZ, y: 92, length: 500, width: 88 },
    length: deckZ + 500,
  };
}

export const MISSIONS = [
  { name: "Sortie I — Lantern Run", goal: "Thread the gold rings, gather lanterns" },
  { name: "Sortie II — Storm Thread", goal: "Pillars crowd the valley. Keep the hull whole" },
  { name: "Sortie III — Dusk Landing", goal: "Bring her home to the sky-deck runway" },
];
