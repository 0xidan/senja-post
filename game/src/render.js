// render.js — chase-camera renderer: sunset archipelago, lit cockpit
// dash, HUD with altitude/speed/heading, rings, runway, minimap.
// One job: drawing. It never moves the plane.
import { ISLANDS, RINGS, RUNWAYS, nearestIsland } from "./world.js";
import { MISSIONS, MEDALS } from "./missions.js";

const W = 1280, H = 720;
export function draw(ctx, p, mission, t, ui) {
  sky(ctx, t);
  const cam = camera(p);
  sea(ctx, cam, t);
  const sorted = [...ISLANDS].sort((a, b) => dist2(p, b) - dist2(p, a));
  for (const isl of sorted) island(ctx, cam, isl, t);
  for (const rwy of RUNWAYS) runway(ctx, cam, rwy, p, mission);
  rings(ctx, cam, p, mission, t);
  escort(ctx, t, p);
  birds(ctx, t);
  plane(ctx, p, t);
  dash(ctx, p, t);
  hud(ctx, p, mission, t);
  minimap(ctx, p, mission);
  if (ui.screen === "title") title(ctx, mission, t);
  if (p.state !== "fly" && ui.screen !== "title") endCard(ctx, p, mission);
  if (ui.paused) banner(ctx, "PAUSED — P to fly on");
}
function camera(p) {
  const rad = (p.heading * Math.PI) / 180;
  return { x: p.x - Math.sin(rad) * 60, alt: p.alt + 26, z: p.z - Math.cos(rad) * 60, rad, pitch: p.pitch };
}
function project(cam, x, alt, z) {
  const dx = x - cam.x, dz0 = z - cam.z;
  const fwd = dx * Math.sin(cam.rad) + dz0 * Math.cos(cam.rad);
  const side = dx * Math.cos(cam.rad) - dz0 * Math.sin(cam.rad);
  if (fwd < 30) return null;
  const f = 900 / fwd;
  return { x: W / 2 + side * f, y: H * 0.46 - (alt - cam.alt) * f + cam.pitch * 130, s: f, fwd };
}
const dist2 = (p, o) => (p.x - o.x) ** 2 + (p.z - o.z) ** 2;

function sky(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, 0, H * 0.62);
  g.addColorStop(0, "#2b1a5e"); g.addColorStop(0.45, "#7b2d8b");
  g.addColorStop(0.75, "#e85d75"); g.addColorStop(1, "#ffb347");
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H * 0.62);
  // sun with halo, low over the sea
  const sx = W * 0.72, sy = H * 0.47;
  const halo = ctx.createRadialGradient(sx, sy, 10, sx, sy, 260);
  halo.addColorStop(0, "rgba(255,220,150,.95)"); halo.addColorStop(0.25, "rgba(255,160,90,.55)");
  halo.addColorStop(1, "rgba(255,120,80,0)");
  ctx.fillStyle = halo; ctx.fillRect(sx - 270, sy - 270, 540, 540);
  ctx.fillStyle = "#ffe9b0"; ctx.beginPath(); ctx.arc(sx, sy, 52, 0, 7); ctx.fill();
  // stars up top, drifting cloud bands
  ctx.fillStyle = "rgba(255,255,255,.8)";
  for (let i = 0; i < 90; i++) {
    const x = (i * 173) % W, y = (i * 97) % 200;
    ctx.globalAlpha = 0.25 + ((i * 7) % 10) / 14; ctx.fillRect(x, y, 2, 2);
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 14; i++) {
    const x = ((i * 331 + t * (6 + i)) % (W + 420)) - 210;
    const y = 60 + (i * 53) % 250, w = 150 + (i % 4) * 70;
    ctx.fillStyle = i % 2 ? "rgba(255,183,197,.50)" : "rgba(120,70,160,.45)";
    ellipse(ctx, x, y, w, 17); ellipse(ctx, x + w * 0.4, y - 13, w * 0.55, 14);
  }
}
function ellipse(ctx, x, y, rx, ry) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 7); ctx.fill(); }
function sea(ctx, cam, t) {
  const g = ctx.createLinearGradient(0, H * 0.46, 0, H);
  g.addColorStop(0, "#f7a56b"); g.addColorStop(0.18, "#3d6e9e"); g.addColorStop(1, "#123a63");
  ctx.fillStyle = g; ctx.fillRect(0, H * 0.46, W, H * 0.54);
  // sun glitter path + wave sparkle
  ctx.fillStyle = "rgba(255,214,140,.5)";
  for (let i = 0; i < 46; i++) {
    const y = H * 0.48 + i * 8, w = 30 + i * 7;
    const x = W * 0.72 + Math.sin(t * 2 + i * 1.7) * (8 + i);
    ctx.fillRect(x - w / 2, y, w, 2.4);
  }
  ctx.fillStyle = "rgba(200,230,255,.35)";
  for (let i = 0; i < 70; i++) {
    const x = (i * 211 + Math.sin(t + i) * 20) % W, y = H * 0.52 + ((i * 61) % 320);
    ctx.fillRect(x, y, 14 + (i % 5) * 6, 1.8);
  }
}
function island(ctx, cam, isl, t) {
  const base = project(cam, isl.x, 0, isl.z);
  if (!base || base.fwd > 14000) return;
  const rw = isl.r * base.s, rh = Math.max(6, isl.h * base.s * 1.15);
  if (base.x < -rw - 80 || base.x > W + rw + 80) return;
  // sand rim, green hill layers, ridge line
  ctx.fillStyle = "#e8c98a"; ellipse(ctx, base.x, base.y, rw, rw * 0.16);
  const layers = [[1, `hsl(${isl.hue} 45% 26%)`], [0.78, `hsl(${isl.hue} 50% 32%)`], [0.52, `hsl(${isl.hue} 55% 40%)`]];
  for (const [k, col] of layers) {
    ctx.fillStyle = col; ctx.beginPath();
    ctx.moveTo(base.x - rw * k, base.y);
    ctx.quadraticCurveTo(base.x - rw * k * 0.4, base.y - rh * k * 1.7, base.x, base.y - rh * k * 1.85);
    ctx.quadraticCurveTo(base.x + rw * k * 0.45, base.y - rh * k * 1.6, base.x + rw * k, base.y);
    ctx.closePath(); ctx.fill();
  }
  // palm / pine speckle + town lights at dusk
  ctx.fillStyle = "rgba(20,60,35,.8)";
  for (let i = 0; i < 26; i++) {
    const a = (i * 2.399) % 6.28, rr = ((i * 37) % 70) / 100;
    const x = base.x + Math.cos(a) * rw * rr, y = base.y - rh * (1 - rr) * 1.2;
    ctx.fillRect(x, y, Math.max(1.5, base.s * 3), Math.max(3, base.s * 9));
  }
  for (let i = 0; i < 22; i++) {
    const x = base.x + (((i * 53) % 100) / 100 - 0.5) * rw * 1.1;
    const y = base.y - 3 - ((i * 29) % 12) * base.s * 2;
    ctx.fillStyle = i % 3 ? "#ffd97a" : "#fff3c4";
    ctx.globalAlpha = 0.65 + 0.35 * Math.sin(t * 3 + i * 2.1);
    ctx.fillRect(x, y, Math.max(2, base.s * 4), Math.max(2, base.s * 4));
  }
  ctx.globalAlpha = 1;
  if (isl.volcano) {
    ctx.fillStyle = "rgba(255,110,60,.9)";
    ellipse(ctx, base.x, base.y - rh * 1.85, rw * 0.07, rh * 0.1);
    ctx.fillStyle = "rgba(240,230,235,.55)";
    for (let i = 0; i < 6; i++) ellipse(ctx, base.x + i * rw * 0.05 + Math.sin(t + i) * 6, base.y - rh * (2 + i * 0.35), rw * (0.05 + i * 0.02), rh * 0.16);
  }
  if (isl.lighthouse) {
    const top = base.y - rh * 2.5;
    ctx.fillStyle = "#f4f1ea"; ctx.fillRect(base.x - 3, top, 7, rh * 1.1);
    ctx.fillStyle = "#e23b3b"; ctx.fillRect(base.x - 3, top + rh * 0.3, 7, rh * 0.22);
    const beam = Math.sin(t * 0.9) * 0.7;
    ctx.fillStyle = "rgba(255,240,170,.30)"; ctx.beginPath();
    ctx.moveTo(base.x, top); ctx.lineTo(base.x + Math.cos(beam) * 340, top + Math.sin(beam) * 90 - 26);
    ctx.lineTo(base.x + Math.cos(beam) * 340, top + Math.sin(beam) * 90 + 26); ctx.closePath(); ctx.fill();
  }
  if (base.fwd < 5200) label(ctx, isl.town, base.x, base.y + 22, 15, "rgba(255,240,210,.92)");
}
function runway(ctx, cam, rwy, p, mission) {
  const corners = [[-78, -rwy.length / 2], [78, -rwy.length / 2], [78, rwy.length / 2], [-78, rwy.length / 2]]
    .map(([dx, dz]) => project(cam, rwy.x + dx, 58, rwy.z + dz));
  if (corners.some((c) => !c)) return;
  const final = rwy.name.includes("Pulang") && p.rings >= mission.rings;
  ctx.fillStyle = "#2e3440"; poly(ctx, corners);
  ctx.strokeStyle = final ? "#ffd94d" : "#cfd8e3"; ctx.lineWidth = 2; strokePoly(ctx, corners);
  // centreline dashes + threshold bars + edge lights
  for (let i = 0; i < 12; i++) {
    const z = rwy.z - rwy.length / 2 + (i + 0.5) * (rwy.length / 12);
    const a = project(cam, rwy.x, 59, z - 22), b = project(cam, rwy.x, 59, z + 22);
    if (a && b) { ctx.strokeStyle = "#ffffff"; ctx.lineWidth = Math.max(1, a.s * 5); line(ctx, a, b); }
  }
  for (const dz of [-rwy.length / 2, rwy.length / 2]) {
    for (let i = -3; i <= 3; i++) {
      const c = project(cam, rwy.x + i * 9, 59, rwy.z + dz + (dz < 0 ? 26 : -26));
      if (c) { ctx.fillStyle = "#fff"; ctx.fillRect(c.x - 2, c.y - 6, 4, 12); }
    }
  }
  for (let i = 0; i <= 10; i++) {
    const z = rwy.z - rwy.length / 2 + i * (rwy.length / 10);
    for (const dx of [-86, 86]) {
      const c = project(cam, rwy.x + dx, 60, z);
      if (c) { ctx.fillStyle = final ? "#ffe066" : "#9fd8ff"; ctx.beginPath(); ctx.arc(c.x, c.y, Math.max(2, c.s * 5), 0, 7); ctx.fill(); }
    }
  }
  const mid = project(cam, rwy.x, 110, rwy.z);
  if (mid && mid.fwd < 7000) label(ctx, rwy.name + (final ? " — LAND HERE" : ""), mid.x, mid.y - 34, 17, final ? "#ffe066" : "#eaf4ff");
}
function rings(ctx, cam, p, mission, t) {
  RINGS.forEach((ring, i) => {
    if (i >= mission.rings) return;
    const c = project(cam, ring.x, ring.alt, ring.z);
    if (!c || c.fwd > 12000) return;
    const next = i === p.rings, r = Math.max(7, ring.r * c.s);
    ctx.save();
    ctx.shadowBlur = next ? 34 : 14;
    ctx.shadowColor = next ? "#ffd94d" : "#2ee6c8";
    ctx.strokeStyle = ring.taken ? "rgba(120,255,190,.35)" : next ? "#ffd94d" : "#2ee6c8";
    ctx.lineWidth = Math.max(2.5, r * 0.09);
    ctx.beginPath(); ctx.arc(c.x, c.y, r * (next ? 1 + Math.sin(t * 4) * 0.045 : 1), 0, 7); ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,.85)"; ctx.lineWidth = Math.max(1.2, r * 0.03);
    ctx.beginPath(); ctx.arc(c.x, c.y, r * 0.86, 0, 7); ctx.stroke();
    ctx.restore();
    // mail pennants around the rim
    for (let k = 0; k < (ring.taken ? 0 : 8); k++) {
      const a = (k / 8) * Math.PI * 2 + t * (next ? 0.7 : 0.2);
      ctx.fillStyle = k % 2 ? "#ff5d73" : "#fff3c4";
      ctx.beginPath();
      ctx.moveTo(c.x + Math.cos(a) * r, c.y + Math.sin(a) * r);
      ctx.lineTo(c.x + Math.cos(a + 0.16) * r * 1.14, c.y + Math.sin(a + 0.16) * r * 1.14);
      ctx.lineTo(c.x + Math.cos(a + 0.32) * r, c.y + Math.sin(a + 0.32) * r);
      ctx.closePath(); ctx.fill();
    }
    if (next) label(ctx, `MAIL RING ${ring.id} · ${Math.round(c.fwd)} m`, c.x, c.y - r - 16, 18, "#ffe066");
  });
}
function escort(ctx, t, p) {
  // A fellow mail plane off the left wing, lantern-lit.
  const x = W * 0.24 + Math.sin(t * 0.8) * 16, y = H * 0.34 + Math.cos(t * 1.1) * 10;
  miniPlane(ctx, x, y, 0.62, Math.sin(t * 0.8) * 0.12, "#ffd166");
  const x2 = W * 0.82 + Math.cos(t * 0.6) * 20, y2 = H * 0.26 + Math.sin(t * 0.9) * 8;
  miniPlane(ctx, x2, y2, 0.42, -0.08, "#8be9fd");
}
function miniPlane(ctx, x, y, s, bank, col) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(bank); ctx.scale(s, s);
  ctx.fillStyle = col;
  ctx.beginPath(); ctx.ellipse(0, 0, 62, 13, 0, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(-34, -44); ctx.lineTo(-6, -46); ctx.lineTo(16, -4); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-8, 2); ctx.lineTo(-30, 40); ctx.lineTo(-4, 42); ctx.lineTo(16, 4); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#fff3c4"; ctx.beginPath(); ctx.arc(26, -6, 8, 0, 7); ctx.fill();
  ctx.restore();
}
function birds(ctx, t) {
  ctx.strokeStyle = "rgba(40,25,70,.85)"; ctx.lineWidth = 2.4;
  for (let i = 0; i < 9; i++) {
    const x = ((i * 167 + t * 34) % (W + 120)) - 60;
    const y = 120 + (i * 43) % 190 + Math.sin(t * 2 + i) * 7;
    const flap = Math.sin(t * 9 + i * 1.7) * 6;
    ctx.beginPath();
    ctx.moveTo(x - 13, y + flap); ctx.quadraticCurveTo(x, y - 5, x, y);
    ctx.quadraticCurveTo(x, y - 5, x + 13, y + flap); ctx.stroke();
  }
}
function plane(ctx, p, t) {
  const x = W / 2, y = H * 0.66 + Math.sin(t * 2.2) * 4 - p.pitch * 46;
  ctx.save(); ctx.translate(x, y); ctx.rotate(p.bank * 0.55);
  // wings with mail stripes and lit nav lights
  const wing = ctx.createLinearGradient(-260, 0, 260, 0);
  wing.addColorStop(0, "#c93b4e"); wing.addColorStop(0.5, "#f4f1ea"); wing.addColorStop(1, "#c93b4e");
  ctx.fillStyle = wing;
  ctx.beginPath(); ctx.moveTo(-268, 26); ctx.lineTo(-58, -6); ctx.lineTo(58, -6); ctx.lineTo(268, 26);
  ctx.lineTo(238, 48); ctx.lineTo(-238, 48); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#274690";
  ctx.fillRect(-268, 26, 52, 20); ctx.fillRect(216, 26, 52, 20);
  // fuselage, tail, mail sacks
  const body = ctx.createLinearGradient(0, -70, 0, 80);
  body.addColorStop(0, "#fff8ec"); body.addColorStop(0.6, "#f2c14e"); body.addColorStop(1, "#d97b36");
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.ellipse(0, 6, 44, 86, 0, 0, 7); ctx.fill();
  ctx.fillStyle = "#c93b4e";
  ctx.beginPath(); ctx.moveTo(-14, 66); ctx.lineTo(-86, 104); ctx.lineTo(-70, 118); ctx.lineTo(-8, 88); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(14, 66); ctx.lineTo(86, 104); ctx.lineTo(70, 118); ctx.lineTo(8, 88); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(0, 52); ctx.lineTo(-13, 116); ctx.lineTo(13, 116); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#8a5a2b";
  ellipse(ctx, -34, 44, 17, 22); ellipse(ctx, 34, 44, 17, 22);
  ctx.fillStyle = "#fff3c4"; ctx.font = "bold 15px system-ui"; ctx.textAlign = "center";
  ctx.fillText("✉", -34, 50); ctx.fillText("✉", 34, 50);
  // lit cockpit canopy with pilot silhouette
  const glass = ctx.createLinearGradient(0, -66, 0, -8);
  glass.addColorStop(0, "#bfefff"); glass.addColorStop(1, "#2b6cb0");
  ctx.fillStyle = glass;
  ctx.beginPath(); ctx.ellipse(0, -38, 27, 34, 0, 0, 7); ctx.fill();
  ctx.fillStyle = "#26324a"; ctx.beginPath(); ctx.arc(0, -42, 11, 0, 7); ctx.fill();
  ctx.fillRect(-11, -34, 22, 20);
  ctx.fillStyle = "#ffd94d"; ctx.fillRect(-13, -56, 26, 6); // pilot cap
  // spinning prop disc + hub
  ctx.fillStyle = "rgba(240,240,255,.20)";
  ctx.beginPath(); ctx.ellipse(0, -84, 74, 15, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = "rgba(60,40,30,.75)"; ctx.lineWidth = 5;
  const a = t * (14 + p.throttle * 40);
  line(ctx, { x: Math.cos(a) * 72, y: -84 + Math.sin(a) * 13 }, { x: -Math.cos(a) * 72, y: -84 - Math.sin(a) * 13 });
  ctx.fillStyle = "#8a3324"; ctx.beginPath(); ctx.arc(0, -84, 10, 0, 7); ctx.fill();
  // nav lights blink
  if (Math.sin(t * 6) > 0) { ctx.fillStyle = "#ff4040"; ctx.beginPath(); ctx.arc(-262, 34, 7, 0, 7); ctx.fill(); }
  if (Math.sin(t * 6 + 3) > 0) { ctx.fillStyle = "#40ff88"; ctx.beginPath(); ctx.arc(262, 34, 7, 0, 7); ctx.fill(); }
  ctx.restore();
  if (p.stall && p.state === "fly") banner(ctx, "STALL — nose down, add throttle!");
}
function dash(ctx, p, t) {
  // Lit instrument panel across the bottom: the cockpit in frame.
  const y0 = H - 118;
  const g = ctx.createLinearGradient(0, y0, 0, H);
  g.addColorStop(0, "#3a2b20"); g.addColorStop(1, "#191008");
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.moveTo(0, H); ctx.lineTo(0, y0 + 34);
  ctx.quadraticCurveTo(W / 2, y0 - 26, W, y0 + 34); ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "#c98a3d"; ctx.lineWidth = 3; ctx.stroke();
  gauge(ctx, 190, y0 + 52, 46, "ALT m", p.alt, 900, "#ffd97a");
  gauge(ctx, 330, y0 + 52, 46, "SPD km/h", p.speed * 3.6, 340, "#8be9fd");
  gauge(ctx, W - 330, y0 + 52, 46, "FUEL", p.fuel, 100, p.fuel < 20 ? "#ff5d5d" : "#7dff9a");
  gauge(ctx, W - 190, y0 + 52, 46, "HULL", p.hull, 100, p.hull < 40 ? "#ff5d5d" : "#ffb3d9");
  // compass strip centre
  ctx.fillStyle = "#120d08"; roundRect(ctx, W / 2 - 190, y0 + 16, 380, 56, 12); ctx.fill();
  ctx.strokeStyle = "#c98a3d"; ctx.stroke();
  ctx.font = "bold 21px system-ui"; ctx.textAlign = "center";
  for (let d = -60; d <= 60; d += 15) {
    const hdg = ((Math.round(p.heading / 15) * 15 + d) % 360 + 360) % 360;
    const x = W / 2 + d * 3;
    ctx.fillStyle = d === 0 ? "#ffe066" : "#d8c9a8";
    const name = { 0: "N", 90: "E", 180: "S", 270: "W" }[hdg] || String(Math.round(hdg / 10)).padStart(2, "0");
    ctx.fillText(name, x, y0 + 52);
  }
  ctx.fillStyle = "#ff5d73"; ctx.beginPath();
  ctx.moveTo(W / 2 - 8, y0 + 14); ctx.lineTo(W / 2 + 8, y0 + 14); ctx.lineTo(W / 2, y0 + 26); ctx.closePath(); ctx.fill();
  label(ctx, `HDG ${String(Math.round(p.heading)).padStart(3, "0")}°`, W / 2, y0 + 96, 19, "#ffe9b0");
  // throttle lever
  ctx.fillStyle = "#120d08"; roundRect(ctx, 470, y0 + 22, 26, 76, 8); ctx.fill();
  ctx.fillStyle = "#ffd94d"; ctx.beginPath();
  ctx.arc(483, y0 + 90 - p.throttle * 62, 13, 0, 7); ctx.fill();
  label(ctx, "THR", 483, y0 + 114, 14, "#d8c9a8");
  label(ctx, `VS ${p.vs >= 0 ? "+" : ""}${p.vs.toFixed(1)} m/s`, W - 470, y0 + 66, 19, p.vs < -4 ? "#ff9d9d" : "#b8ffc9");
}
function gauge(ctx, x, y, r, name, value, max, col) {
  ctx.fillStyle = "#120d08"; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  ctx.strokeStyle = "#c98a3d"; ctx.lineWidth = 3; ctx.stroke();
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    ctx.strokeStyle = "#d8c9a8"; ctx.lineWidth = 2;
    line(ctx, { x: x + Math.cos(a) * (r - 9), y: y + Math.sin(a) * (r - 9) },
      { x: x + Math.cos(a) * (r - 3), y: y + Math.sin(a) * (r - 3) });
  }
  const a = Math.PI * 0.75 + Math.min(1, Math.max(0, value / max)) * Math.PI * 1.5;
  ctx.strokeStyle = col; ctx.lineWidth = 4;
  line(ctx, { x, y }, { x: x + Math.cos(a) * (r - 12), y: y + Math.sin(a) * (r - 12) });
  ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, 5, 0, 7); ctx.fill();
  label(ctx, name, x, y + r + 17, 14, "#d8c9a8");
  label(ctx, String(Math.round(value)), x, y + 24, 17, col);
}
function hud(ctx, p, mission, t) {
  ctx.fillStyle = "rgba(18,10,38,.78)"; roundRect(ctx, 18, 16, 700, 74, 14); ctx.fill();
  ctx.strokeStyle = "rgba(255,217,122,.8)"; ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = "left"; ctx.font = "bold 25px system-ui"; ctx.fillStyle = "#ffe9b0";
  ctx.fillText(`ALT ${Math.round(p.alt)} m   SPD ${Math.round(p.speed * 3.6)} km/h   HDG ${String(Math.round(p.heading)).padStart(3, "0")}°`, 38, 50);
  ctx.font = "bold 20px system-ui"; ctx.fillStyle = "#bfefff";
  ctx.fillText(`✉ RINGS ${p.rings}/${mission.rings}   SCORE ${Math.round(p.score)}   ⏱ ${Math.max(0, Math.ceil(p.time))}s   WIND ${mission.wind} m/s →`, 38, 79);
  // fuel + hull bars
  bar(ctx, 740, 24, 210, 17, p.fuel / 100, p.fuel < 20 ? "#ff5d5d" : "#7dff9a", `FUEL ${Math.round(p.fuel)}`);
  bar(ctx, 740, 52, 210, 17, p.hull / 100, p.hull < 40 ? "#ff5d5d" : "#ffb3d9", `HULL ${Math.round(p.hull)}`);
  label(ctx, `${mission.id}. ${mission.name} — ${mission.goal}`, 740, 92, 16, "#ffe9b0", "left");
  label(ctx, `over ${nearestIsland(p.x, p.z).name}`, 38, 116, 16, "rgba(255,240,210,.9)", "left");
  if (p.msgT > 0 && p.msg) banner(ctx, p.msg);
  label(ctx, "W/S throttle · ←→ bank · ↑↓ pitch · Shift boost · Space brake · R restart", W / 2, H - 128, 15, "rgba(255,240,210,.85)");
}
function bar(ctx, x, y, w, h, frac, col, text) {
  ctx.fillStyle = "rgba(10,8,24,.8)"; roundRect(ctx, x, y, w, h, 7); ctx.fill();
  ctx.fillStyle = col; roundRect(ctx, x + 2, y + 2, Math.max(0, (w - 4) * Math.min(1, frac)), h - 4, 6); ctx.fill();
  label(ctx, text, x + w / 2, y + h - 3, 13, "#14102a");
}
function minimap(ctx, p, mission) {
  const x0 = W - 218, y0 = 112, w = 196, h = 300;
  ctx.fillStyle = "rgba(14,26,52,.82)"; roundRect(ctx, x0, y0, w, h, 14); ctx.fill();
  ctx.strokeStyle = "rgba(159,216,255,.8)"; ctx.lineWidth = 2; ctx.stroke();
  label(ctx, "SENJA CHART", x0 + w / 2, y0 + 22, 15, "#bfefff");
  const mx = (x) => x0 + w / 2 + x / 26, mz = (z) => y0 + h - 14 - z / 68;
  for (const isl of ISLANDS) {
    ctx.fillStyle = `hsl(${isl.hue} 55% 45%)`;
    ctx.beginPath(); ctx.ellipse(mx(isl.x), mz(isl.z), isl.r / 26, isl.r / 68, 0, 0, 7); ctx.fill();
  }
  RINGS.forEach((ring, i) => {
    if (i >= mission.rings) return;
    ctx.fillStyle = ring.taken ? "#5dffa0" : i === p.rings ? "#ffd94d" : "#2ee6c8";
    ctx.beginPath(); ctx.arc(mx(ring.x), mz(ring.z), i === p.rings ? 6 : 4, 0, 7); ctx.fill();
  });
  ctx.save(); ctx.translate(mx(p.x), mz(p.z)); ctx.rotate((p.heading * Math.PI) / 180);
  ctx.fillStyle = "#fff"; ctx.beginPath();
  ctx.moveTo(0, -10); ctx.lineTo(7, 8); ctx.lineTo(0, 4); ctx.lineTo(-7, 8); ctx.closePath(); ctx.fill();
  ctx.restore();
  label(ctx, "RWY PULANG ↑", x0 + w / 2, y0 + 42, 13, "#ffe066");
}
function title(ctx, mission, t) {
  ctx.fillStyle = "rgba(16,8,40,.62)"; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = "center";
  ctx.font = "900 92px system-ui"; ctx.fillStyle = "#ffe9b0";
  ctx.shadowColor = "#e85d75"; ctx.shadowBlur = 26;
  ctx.fillText("SENJA POST", W / 2, 150); ctx.shadowBlur = 0;
  ctx.font = "bold 27px system-ui"; ctx.fillStyle = "#bfefff";
  ctx.fillText("Glide the mail home — burn fuel only to climb.", W / 2, 196);
  ctx.font = "21px system-ui"; ctx.fillStyle = "#fff3d6";
  ctx.fillText("14 islands · 18 mail rings · 6 sorties · 3 runways · 12 medals · one tank, no refuel", W / 2, 232);
  MISSIONS.forEach((m, i) => {
    const y = 292 + i * 46, sel = m.id === mission.id;
    ctx.fillStyle = sel ? "rgba(255,217,77,.92)" : "rgba(24,16,54,.85)";
    roundRect(ctx, W / 2 - 400, y - 30, 800, 40, 12); ctx.fill();
    ctx.font = "bold 21px system-ui"; ctx.fillStyle = sel ? "#2a1a05" : "#ffe9b0";
    ctx.fillText(`${m.id}. ${m.name} — ${m.goal} · fuel ${m.fuel}`, W / 2, y - 3);
  });
  ctx.font = "bold 25px system-ui"; ctx.fillStyle = "#7dff9a";
  ctx.fillText("Press 1–6 to pick a sortie · ENTER to take off", W / 2, 606);
  ctx.font = "19px system-ui"; ctx.fillStyle = "#d8c9ff";
  ctx.fillText("W/S throttle · arrows pitch & bank · Shift boost (thirsty) · Space brake · P pause · M mute", W / 2, 640);
}
function endCard(ctx, p, mission) {
  ctx.fillStyle = "rgba(16,8,40,.66)"; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = "center";
  const win = p.state === "landed";
  ctx.font = "900 76px system-ui"; ctx.fillStyle = win ? "#7dff9a" : "#ff8d8d";
  ctx.fillText(win ? `LANDED — ${p.landed.grade}!` : p.state === "timeout" ? "OUT OF DAYLIGHT" : "MAIL LOST AT SEA", W / 2, 190);
  ctx.font = "bold 30px system-ui"; ctx.fillStyle = "#ffe9b0";
  ctx.fillText(`SCORE ${Math.round(p.score)}   ·   RINGS ${p.rings}/${mission.rings}   ·   FUEL LEFT ${Math.round(p.fuel)}   ·   HULL ${Math.round(p.hull)}`, W / 2, 252);
  ctx.font = "23px system-ui"; ctx.fillStyle = "#bfefff";
  ctx.fillText(`Glide earnings ${Math.round(p.glideScore)} — the cheap way home pays.`, W / 2, 296);
  const earned = MEDALS.filter((_, i) =>
    (i === 0 && p.rings > 0) || (i === 1 && p.rings >= mission.rings) ||
    (i === 2 && win && p.landed.grade === "BUTTER") || (i === 3 && p.fuel > 35) ||
    (i === 6 && win) || (i === 7 && p.hull >= 100) || (i === 10 && win && p.rings >= mission.rings));
  ctx.font = "bold 24px system-ui"; ctx.fillStyle = "#ffd94d";
  ctx.fillText(earned.length ? `🏅 ${earned.join(" · ")}` : "No medals this sortie — the archipelago forgives, try again.", W / 2, 352);
  ctx.font = "bold 26px system-ui"; ctx.fillStyle = "#7dff9a";
  ctx.fillText("ENTER fly again · T title & sorties", W / 2, 430);
}
function banner(ctx, text) {
  ctx.font = "bold 26px system-ui";
  const w = ctx.measureText(text).width + 52;
  ctx.fillStyle = "rgba(18,10,38,.85)"; roundRect(ctx, W / 2 - w / 2, 128, w, 46, 14); ctx.fill();
  ctx.strokeStyle = "#ffd94d"; ctx.lineWidth = 2; ctx.stroke();
  label(ctx, text, W / 2, 159, 26, "#ffe066");
}
function label(ctx, text, x, y, size, col, align = "center") {
  ctx.font = `bold ${size}px system-ui`; ctx.textAlign = align; ctx.fillStyle = col;
  ctx.shadowColor = "rgba(0,0,0,.55)"; ctx.shadowBlur = 4;
  ctx.fillText(text, x, y); ctx.shadowBlur = 0;
}
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function poly(ctx, pts) { ctx.beginPath(); pts.forEach((c, i) => i ? ctx.lineTo(c.x, c.y) : ctx.moveTo(c.x, c.y)); ctx.closePath(); ctx.fill(); }
function strokePoly(ctx, pts) { ctx.beginPath(); pts.forEach((c, i) => i ? ctx.lineTo(c.x, c.y) : ctx.moveTo(c.x, c.y)); ctx.closePath(); ctx.stroke(); }
function line(ctx, a, b) { ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
