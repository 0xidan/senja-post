// missions.js — 6 sorties with different goals, wind and fuel budgets.
// One job: mission table and medal rules.
export const MISSIONS = [
  { id: 1, name: "Surat Pertama", rings: 6, fuel: 100, wind: 0, time: 240, goal: "Thread 6 rings, land at Pulang" },
  { id: 2, name: "Kopi Pagi", rings: 10, fuel: 85, wind: 4, time: 300, goal: "10 rings over Bukit Kopi, crosswind" },
  { id: 3, name: "Abu Vulkano", rings: 12, fuel: 80, wind: 7, time: 330, goal: "12 rings, thermal lift near Tanjung Api" },
  { id: 4, name: "Badai Senja", rings: 14, fuel: 75, wind: 12, time: 360, goal: "14 rings through the storm wall" },
  { id: 5, name: "Pos Terakhir", rings: 18, fuel: 88, wind: 9, time: 420, goal: "All 18 rings, one tank, no refuel" },
  { id: 6, name: "Glide Saja", rings: 8, fuel: 48, wind: 3, time: 300, goal: "8 rings on a third of a tank: glide or die" },
];
export const MEDALS = [
  "First Post", "Ring Runner", "Soft Hands", "Fuel Miser", "Storm Rider",
  "Night Mail", "Centreline", "No Scratches", "Thermal Dancer", "Home Before Dark",
  "Perfect Circuit", "Senja Ace",
];
export function landingGrade(vs, offset, speed) {
  if (Math.abs(vs) < 2.2 && Math.abs(offset) < 26 && speed < 52) return ["BUTTER", 500];
  if (Math.abs(vs) < 4.2 && Math.abs(offset) < 60) return ["FIRM", 300];
  if (Math.abs(vs) < 7) return ["HARD", 120];
  return ["CRASH", 0];
}
