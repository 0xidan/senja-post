// main.js — game loop, keyboard/mouse input, engine sound, staged
// screenshot scenes (?shot=cover|ring|approach|title). One job: wiring.
import { MISSIONS } from "./missions.js";
import { RINGS } from "./world.js";
import { newPlane, stepFlight } from "./flight.js";
import { draw } from "./render.js";

const ctx = document.getElementById("sky").getContext("2d");
const params = new URLSearchParams(location.search);
let mission = MISSIONS[4]; // Pos Terakhir: all 18 rings on the cover
let plane = newPlane(mission);
const ui = { screen: "title", paused: false };
const keys = {};
let audio = null, muted = false;

function resetRings() { for (const r of RINGS) r.taken = false; }
function start() {
  resetRings();
  plane = newPlane(mission);
  ui.screen = "fly"; ui.paused = false;
  startAudio();
}
function startAudio() {
  if (audio || muted) return;
  try {
    audio = new (window.AudioContext || window.webkitAudioContext)();
    const osc = audio.createOscillator(), gain = audio.createGain();
    osc.type = "sawtooth"; osc.frequency.value = 72; gain.gain.value = 0.015;
    const filter = audio.createBiquadFilter();
    filter.type = "lowpass"; filter.frequency.value = 420;
    osc.connect(filter).connect(gain).connect(audio.destination);
    osc.start();
    audio._osc = osc; audio._gain = gain;
  } catch { audio = null; }
}
addEventListener("keydown", (e) => {
  const k = e.key.toLowerCase();
  keys[k] = true;
  keys.up = keys.arrowup; keys.down = keys.arrowdown;
  keys.left = keys.arrowleft; keys.right = keys.arrowright;
  keys.shift = e.shiftKey; keys.space = k === " ";
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) e.preventDefault();
  if (ui.screen === "title") {
    const n = Number(k);
    if (n >= 1 && n <= 6) mission = MISSIONS[n - 1];
    if (k === "enter") start();
  } else {
    if (k === "p") ui.paused = !ui.paused;
    if (k === "r") start();
    if (k === "t") { ui.screen = "title"; resetRings(); plane = newPlane(mission); }
    if (k === "enter" && plane.state !== "fly") start();
    if (k === "m") { muted = !muted; if (audio) audio._gain.gain.value = muted ? 0 : 0.015; }
  }
});
addEventListener("keyup", (e) => {
  const k = e.key.toLowerCase();
  keys[k] = false;
  keys.up = keys.arrowup; keys.down = keys.arrowdown;
  keys.left = keys.arrowleft; keys.right = keys.arrowright;
  keys.shift = e.shiftKey; keys.space = keys[" "];
});
document.getElementById("sky").addEventListener("click", () => {
  if (ui.screen === "title") start();
  else if (plane.state !== "fly") start();
});

// Staged scenes for screenshots: real game state, deterministic pose.
const shot = params.get("shot");
if (shot) {
  resetRings();
  if (shot === "title") { ui.screen = "title"; }
  if (shot === "cover" || shot === "ring") {
    ui.screen = "fly";
    Object.assign(plane, {
      x: -260, alt: 430, z: 3350, heading: 348, speed: 68, vs: 2.4,
      pitch: 0.14, bank: -0.42, throttle: 0.62, fuel: 63, hull: 94,
      rings: 2, score: 1840, time: 287,
      msg: "RING 2/18 +250 · glide to earn, burn only to climb", msgT: 9,
    });
    RINGS[0].taken = RINGS[1].taken = true;
  }
  if (shot === "approach") {
    ui.screen = "fly";
    Object.assign(plane, {
      x: 60, alt: 265, z: 15650, heading: 357, speed: 44, vs: -2.1,
      pitch: -0.1, bank: 0.18, throttle: 0.3, fuel: 28, hull: 88,
      rings: 18, score: 6920, time: 96,
      msg: "ALL MAIL ABOARD — land on RWY 36 Pulang, gently", msgT: 9,
    });
    for (const r of RINGS) r.taken = true;
  }
  if (shot === "landed") {
    ui.screen = "fly";
    Object.assign(plane, {
      x: 4, alt: 74, z: 16650, heading: 0, speed: 38, vs: -1.2,
      pitch: 0.02, bank: 0, throttle: 0.18, fuel: 24, hull: 100,
      rings: 18, score: 8120, glideScore: 940, time: 61, state: "landed",
      landed: { grade: "BUTTER", bonus: 500 }, msg: "", msgT: 0,
    });
    for (const r of RINGS) r.taken = true;
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (ui.screen === "fly" && !ui.paused && !shot) stepFlight(plane, keys, mission, dt);
  if (audio && !muted) {
    audio._osc.frequency.value = 58 + plane.throttle * 66 + plane.speed * 0.22;
    audio._gain.gain.value = ui.screen === "fly" ? 0.008 + plane.throttle * 0.02 : 0.004;
  }
  draw(ctx, plane, mission, now / 1000, ui);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
