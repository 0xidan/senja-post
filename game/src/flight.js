// flight.js — the flight model. Signature rule: the engine only pays
// for climbing; level flight sips, gliding downhill earns mail score.
// Throttle discipline is the game: burn to climb, glide to score.
import { terrainHeight, RINGS, RUNWAYS } from "./world.js";
import { landingGrade } from "./missions.js";

export function newPlane(mission) {
  return {
    x: 0, alt: 240, z: 200, heading: 0, speed: 52, vs: 0,
    pitch: 0, bank: 0, throttle: 0.55, fuel: mission.fuel, hull: 100,
    rings: 0, score: 0, glideScore: 0, time: mission.time, state: "fly",
    msg: "Thread the glowing rings — glide to earn, burn only to climb",
    msgT: 6, landed: null, gear: false, stall: false,
  };
}
const wrap = (a) => ((a + 540) % 360) - 180;

export function stepFlight(p, keys, mission, dt) {
  if (p.state !== "fly") return;
  p.time -= dt;
  if (keys.w) p.throttle = Math.min(1, p.throttle + dt * 0.7);
  if (keys.s) p.throttle = Math.max(0, p.throttle - dt * 0.7);
  const pitchIn = (keys.up ? 1 : 0) - (keys.down ? 1 : 0);
  const bankIn = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  p.pitch += (pitchIn * 0.42 - p.pitch) * Math.min(1, dt * 3.2);
  p.bank += (bankIn * 0.85 - p.bank) * Math.min(1, dt * 3.6);
  p.heading = (p.heading + p.bank * 26 * dt + 360) % 360;
  // Energy: throttle adds, climbing spends, diving refunds as speed.
  const boost = keys.shift && p.fuel > 0 ? 1.45 : 1;
  const target = 26 + p.throttle * 62 * boost - p.pitch * 34;
  p.speed += (target - p.speed) * Math.min(1, dt * (keys.space ? 1.6 : 0.55));
  if (keys.space) p.speed = Math.max(24, p.speed - dt * 16);
  p.stall = p.speed < 30;
  p.vs = p.pitch * p.speed * 0.42 - (p.stall ? 9 : 1.1) + thermal(p);
  p.alt += p.vs * dt;
  const rad = (p.heading * Math.PI) / 180;
  p.x += Math.sin(rad) * p.speed * dt + mission.wind * dt;
  p.z += Math.cos(rad) * p.speed * dt;
  // Fuel: climbing is expensive, gliding is free and pays score.
  const climb = Math.max(0, p.vs);
  p.fuel = Math.max(0, p.fuel - dt * (p.throttle * 0.30 + climb * 0.06) * boost);
  if (p.fuel <= 0) { p.throttle = 0; p.msg = "TANK EMPTY — glide her home"; p.msgT = 2; }
  if (p.vs < -1 && p.throttle < 0.25 && p.alt > terrainHeight(p.x, p.z) + 60) {
    p.glideScore += dt * 6; p.score += dt * 6;
  }
  // Rings in order.
  const ring = RINGS[p.rings];
  if (ring && p.rings < mission.rings) {
    const d = Math.hypot(p.x - ring.x, p.alt - ring.alt, p.z - ring.z);
    if (d < ring.r) {
      ring.taken = true; p.rings++; p.score += 250; p.time += 12;
      p.msg = p.rings >= mission.rings
        ? "ALL MAIL ABOARD — land on RWY 36 Pulang, gently"
        : `RING ${p.rings}/${mission.rings} +250 · +12s`;
      p.msgT = 3;
    }
  }
  // Ground contact: runway landing or crash.
  const ground = terrainHeight(p.x, p.z);
  if (p.alt <= ground + 2) {
    const rwy = RUNWAYS[RUNWAYS.length - 1];
    const onStrip = Math.abs(p.x - rwy.x) < 75 && Math.abs(p.z - rwy.z) < rwy.length / 2;
    if (onStrip && p.rings >= mission.rings) {
      const [grade, bonus] = landingGrade(p.vs, p.x - rwy.x, p.speed);
      p.score += bonus + Math.round(p.fuel * 4) + Math.round(p.hull * 2);
      p.landed = { grade, bonus };
      p.state = grade === "CRASH" ? "crash" : "landed";
    } else if (onStrip) {
      p.msg = "Touch-and-go! Mail still out there"; p.msgT = 3;
      p.alt = ground + 30; p.vs = 4; p.hull -= 6;
    } else {
      p.hull -= Math.abs(p.vs) * 9 + 18;
      p.state = p.hull <= 0 || p.vs < -7 ? "crash" : "fly";
      if (p.state === "fly") { p.alt = ground + 45; p.vs = 5; p.msg = "SCRAPED THE TREES — hull damaged"; p.msgT = 3; }
    }
  }
  if (p.time <= 0 && p.state === "fly") { p.state = "timeout"; }
  if (p.msgT > 0) p.msgT -= dt;
}
function thermal(p) {
  // Volcano and sunlit ridges give free lift: the glide pilot's fuel.
  const d = Math.hypot(p.x - 1500, p.z - 3400);
  return d < 900 ? 5.5 * (1 - d / 900) : 0;
}
export function bearingTo(p, tx, tz) {
  return wrap((Math.atan2(tx - p.x, tz - p.z) * 180) / Math.PI - p.heading);
}
