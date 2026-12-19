// Boot, fixed-step loop, mission switching, and screenshot staging.
// The ?shot=N presets park the bird at real course moments so the maker's
// screenshots are honest renders of the same code a player flies.

import { createInput } from "./input.js";
import { createAudio } from "./audio.js";
import { newSortie, updateFlight } from "./flight.js";
import { drawGame } from "./render.js";
import { riverCenter } from "./world.js";

const canvas = document.getElementById("sky");
const ctx = canvas.getContext("2d");
const input = createInput(canvas);
const audio = createAudio();
let sortie = newSortie(0);
let last = performance.now();
let accumulator = 0;

function restart(mission = sortie.mission) {
  sortie = newSortie(mission);
  sortie.message = ["Lantern Run — follow the gold", "Storm Thread — mind the pillars", "Dusk Landing — bring her home"][mission];
  sortie.messageT = 3;
}

function stageShot(n) {
  restart(n === 4 ? 2 : n - 1);
  const s = sortie;
  s.intro = 4.5;
  if (n === 1) {           // opening ink-break: veil tearing, first ring ahead
    const r0 = s.course.rings[0];
    s.z = r0.z - 300; s.y = r0.y - 4; s.x = r0.x - 14; s.speed = 52; s.time = 2.4;
    s.intro = 3.4;
    s.score = 0; s.message = ""; s.messageT = 0;
  } else if (n === 2) {    // mid-course bank between pillars, lanterns near
    const r4 = s.course.rings[4];
    s.z = r4.z - 340; s.y = r4.y + 10; s.x = r4.x - 95; s.heading = 0.24;
    s.bank = -0.52; s.speed = 68; s.throttle = 0.85; s.time = 41;
    s.ringsHit = 4; s.lanternsGot = 5; s.combo = 3; s.score = 2140;
    s.rescued = 1; s.windEnergy = 65; s.stage = 1;
    s.course.spiritBirds[0].rescued = true;
    s.stormWarn = { kind: "wall", dist: 420 };
    s.course.rings.forEach((r, i) => { if (i < 4) r.done = true; });
    s.message = "Ring 5 ahead — thread it centred"; s.messageT = 3;
  } else if (n === 3) {    // low over the river at surge, village lights below
    const r8 = s.course.rings[8];
    s.z = r8.z - 330; s.y = r8.y - 18; s.x = r8.x - 70; s.heading = 0.18;
    s.bank = 0.34; s.pitch = 0.1; s.speed = 84; s.throttle = 1; s.surge = true;
    s.time = 73; s.ringsHit = 8; s.lanternsGot = 11; s.combo = 5; s.score = 4380;
    s.rescued = 2; s.windEnergy = 80; s.stage = 2;
    s.course.spiritBirds[0].rescued = s.course.spiritBirds[1].rescued = true;
    s.course.rings.forEach((r, i) => { if (i < 8) r.done = true; });
    s.message = "PERFECT THREAD +425"; s.messageT = 3;
  } else {                 // final approach to the sky-deck
    const deck = s.course.deck;
    s.z = deck.z - 560; s.y = deck.y + 40; s.x = deck.x - 165; s.heading = 0.27;
    s.pitch = -0.08; s.speed = 44; s.throttle = 0.4; s.time = 118;
    s.ringsHit = 12; s.lanternsGot = 17; s.combo = 8; s.score = 6910;
    s.rescued = 3; s.windEnergy = 45; s.stage = 2;
    s.course.spiritBirds.forEach((b) => { b.rescued = true; });
    s.course.rings.forEach((r) => { r.done = true; });
    s.message = "Sky-deck ahead — gentle hands"; s.messageT = 3;
  }
  // settle the wing and trail so the still frame reads like flight
  for (let i = 0; i < 26; i++) drawGame(ctx, s, 1 / 30);
}

const shot = Number(new URLSearchParams(location.search).get("shot"));
if (shot >= 1 && shot <= 4) stageShot(shot);
else restart(0);

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (input.consume("KeyR")) restart();
  // Quick restart from the debrief: Enter or a click, so a finished or
  // failed sortie is one gesture from flying again (never mid-flight).
  const pointerPressed = input.consume("Pointer");
  if (sortie.state === "landed" || sortie.state === "crashed") {
    if (input.consume("Enter") || pointerPressed) restart();
  } else {
    input.consume("Enter");
  }
  if (input.consume("Digit1")) restart(0);
  if (input.consume("Digit2")) restart(1);
  if (input.consume("Digit3")) restart(2);
  if (input.consume("KeyP") && (sortie.state === "flying" || sortie.state === "paused")) {
    sortie.state = sortie.state === "paused" ? "flying" : "paused";
  }
  if (pointerPressed || input.keys.size > 0) audio.unlock();
  if (sortie.state === "flying" && !(shot >= 1 && shot <= 4)) {
    accumulator += dt;
    while (accumulator >= 1 / 120) {
      updateFlight(sortie, input, 1 / 120);
      accumulator -= 1 / 120;
    }
  }
  if (sortie.flash) {
    sortie.flash.t -= dt;
    if (sortie.flash.t <= 0) sortie.flash = null;
  }
  for (const event of sortie.events.splice(0)) {
    if (event === "ring") audio.ring(sortie.combo);
    else if (event === "lantern") audio.lantern();
    else if (event === "rescue") audio.rescue();
    else if (event === "warn") audio.warn();
    else if (event === "stage") audio.stage();
    else if (event === "thud") audio.thud();
    else if (event === "flap") audio.flap();
    else if (event === "fanfare") audio.fanfare();
  }
  audio.setWind(sortie.speed / 96, sortie.surge);
  drawGame(ctx, sortie, dt);
}
requestAnimationFrame(frame);
