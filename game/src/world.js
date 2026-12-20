// Aurelia valley: deterministic terrain, course rings, runway, town and trees.
export const WORLD = { minX: -2600, maxX: 2600, minZ: -600, maxZ: 9800 };

function hash(x, z) {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function smooth(t) { return t * t * (3 - 2 * t); }
function noise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z);
  const xf = smooth(x - xi), zf = smooth(z - zi);
  const a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1);
  return a + (b - a) * xf + (c - a) * zf + (a - b - c + d) * xf * zf;
}

// Height in metres. A flat green valley runs north, sea to the west,
// snow capped ridges east and west, a lake and farmland in between.
export function terrainHeight(x, z) {
  const valley = Math.max(0, (Math.abs(x - 120) - 620) / 1500);
  let h = Math.pow(valley, 1.7) * 470;
  h += noise(x / 420, z / 420) * 150 * Math.min(1, valley + 0.12);
  h += noise(x / 130, z / 130) * 26 * Math.min(1, valley * 2);
  h += Math.max(0, noise(x / 900 + 7, z / 900) - 0.62) * 260 * valley;
  if (x < -1050) h = Math.min(h, -14 + (x + 1050) * 0.02); // seabed under the water plane
  const town = Math.max(0, 1 - Math.hypot(x - 900, z - 4000) / 1700);
  h = h * (1 - town * 0.82) + 26 * town;
  // flatten the airfield shelf at the far end of the valley
  const shelf = Math.max(0, 1 - Math.hypot(x - 120, z - 9050) / 900);
  h = h * (1 - shelf * 0.96) + 4 * shelf;
  const start = Math.max(0, 1 - Math.hypot(x, z + 200) / 700);
  h = h * (1 - start * 0.95);
  return h;
}

export function terrainColor(x, z, h) {
  if (h < 1.5 && x < -980) return '#1b6f9e';            // sea
  if (h > 465) return '#eef3f6';                        // snow
  if (h > 330) return '#8d9299';                        // rock
  if (h > 190) return '#5d7a52';                        // pine slopes
  if (h > 90) return '#6f9a58';
  const field = Math.floor((x + 2600) / 260) + Math.floor(z / 300);
  if (Math.abs(x - 120) < 760 && z > 300 && z < 8600) {
    return ['#7fae56', '#93ba5e', '#c9b96a', '#6da052', '#a8c46b'][field % 5];
  }
  return field % 2 ? '#79a95c' : '#86b464';
}

export const RUNWAY = { x: 120, z: 9050, length: 1150, width: 64, heading: 0 };

export function makeCourse(mode) {
  const base = [
    [0, 210, 900], [-420, 300, 1900], [380, 250, 2900], [-180, 390, 3950],
    [520, 320, 5000], [-520, 430, 6050], [240, 300, 7050], [120, 230, 8000],
    [-300, 360, 8600], [120, 190, 8750],
  ];
  const count = mode === 0 ? 8 : mode === 1 ? 10 : 6;
  const rings = base.slice(0, count).map(([x, y, z], i) => ({
    x, y, z, r: mode === 1 ? 62 : 82, done: false, index: i,
  }));
  if (mode === 2) { // rescue circuit: lower, wider, back toward the field
    rings.forEach((ring, i) => { ring.y = 170 + (i % 3) * 60; ring.r = 105; });
  }
  return rings;
}

export const MODES = [
  { name: 'RING RUN', desc: '8 gates, then land on runway 36', fuel: 100, par: 150, wind: 0 },
  { name: 'CANYON DASH', desc: '10 tight gates against the clock', fuel: 78, par: 125, wind: 7 },
  { name: 'RESCUE CIRCUIT', desc: '6 wide low gates, gentle fuel burn', fuel: 130, par: 190, wind: 3 },
];

// Town blocks east of the valley and scattered pines, placed once.
export const BUILDINGS = [];
for (let i = 0; i < 90; i++) {
  const bx = 760 + hash(i, 3) * 620;
  const bz = 1400 + hash(i, 9) * 5200;
  BUILDINGS.push({
    x: bx, z: bz, w: 46 + hash(i, 5) * 60, d: 46 + hash(i, 6) * 60,
    h: 45 + hash(i, 7) * 190, tone: hash(i, 8),
  });
}
export const TREES = [];
for (let i = 0; i < 260; i++) {
  const tx = -1500 + hash(i, 21) * 3100;
  const tz = hash(i, 22) * 9200;
  if (Math.abs(tx - 120) < 150 && tz > 8400) continue;
  TREES.push({ x: tx, z: tz, s: 0.7 + hash(i, 23) * 0.9 });
}
export const CLOUDS = [];
for (let i = 0; i < 46; i++) {
  CLOUDS.push({
    x: -2200 + hash(i, 31) * 4400, y: 780 + hash(i, 32) * 460,
    z: hash(i, 33) * 9800, s: 70 + hash(i, 34) * 150,
  });
}
export { hash };
