// world.js — the Senja archipelago: 14 named islands, 18 mail rings,
// 3 runways, harbour towns, lighthouse, volcano and the storm wall.
// One job: world data and terrain height, nothing about flying.
export const ISLANDS = [
  { name: "Pulau Senja", x: 0, z: 900, r: 620, h: 90, town: "Kota Senja", hue: 145 },
  { name: "Bukit Kopi", x: -1400, z: 2600, r: 700, h: 210, town: "Kampung Kopi", hue: 120 },
  { name: "Tanjung Api", x: 1500, z: 3400, r: 650, h: 330, town: "Pos Vulkano", hue: 25, volcano: true },
  { name: "Pulau Lampu", x: -900, z: 4700, r: 480, h: 70, town: "Mercusuar", hue: 160, lighthouse: true },
  { name: "Sawah Angin", x: 1100, z: 5600, r: 760, h: 60, town: "Desa Sawah", hue: 95 },
  { name: "Karang Biru", x: -1700, z: 6800, r: 560, h: 120, town: "Pelabuhan Karang", hue: 190 },
  { name: "Gunung Teh", x: 600, z: 7900, r: 820, h: 380, town: "Kebun Teh", hue: 135 },
  { name: "Pulau Garam", x: -600, z: 9200, r: 520, h: 45, town: "Tambak Garam", hue: 45 },
  { name: "Teluk Ombak", x: 1600, z: 10400, r: 700, h: 110, town: "Teluk Ombak", hue: 175 },
  { name: "Batu Layar", x: -1500, z: 11600, r: 600, h: 260, town: "Batu Layar", hue: 260 },
  { name: "Pulau Melati", x: 300, z: 12800, r: 680, h: 85, town: "Melati", hue: 320 },
  { name: "Hutan Hujan", x: -1100, z: 14100, r: 780, h: 190, town: "Pos Hujan", hue: 150 },
  { name: "Tanjung Emas", x: 1300, z: 15300, r: 640, h: 95, town: "Tanjung Emas", hue: 40 },
  { name: "Pulau Pulang", x: 0, z: 16800, r: 900, h: 70, town: "Bandara Pulang", hue: 140 },
];
export const RUNWAYS = [
  { name: "RWY 36 Senja", x: 0, z: 900, heading: 0, length: 900 },
  { name: "RWY 09 Sawah", x: 1100, z: 5600, heading: 90, length: 800 },
  { name: "RWY 36 Pulang", x: 0, z: 16800, heading: 0, length: 1100 },
];
// 18 mail rings in route order; alt in metres, r = ring radius.
export const RINGS = [
  [0, 260, 2200], [-700, 340, 3000], [-1400, 430, 3800], [-400, 520, 4500],
  [700, 480, 5200], [1500, 560, 6000], [600, 640, 6800], [-600, 580, 7600],
  [-1500, 500, 8400], [-500, 620, 9200], [600, 700, 10000], [1500, 620, 10800],
  [500, 540, 11600], [-800, 460, 12400], [-200, 400, 13200], [700, 340, 14000],
  [300, 280, 14800], [0, 220, 15600],
].map(([x, alt, z], i) => ({ id: i + 1, x, alt, z, r: 95, taken: false }));
export function terrainHeight(x, z) {
  let h = 0;
  for (const isl of ISLANDS) {
    const d = Math.hypot(x - isl.x, z - isl.z);
    if (d < isl.r) h = Math.max(h, isl.h * Math.cos((d / isl.r) * Math.PI * 0.5) ** 2);
  }
  return h;
}
export function nearestIsland(x, z) {
  let best = ISLANDS[0], bd = 1e12;
  for (const isl of ISLANDS) { const d = Math.hypot(x - isl.x, z - isl.z); if (d < bd) { bd = d; best = isl; } }
  return best;
}
