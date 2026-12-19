// Boot, fixed-step loop, mission switching, and screenshot staging.
// The ?shot=N presets park the bird at real course moments so the maker's
// screenshots are honest renders of the same code a player flies.

import { createInput } from "./input.js";
import { createAudio } from "./audio.js";
import { newSortie, updateFlight } from "./flight.js";
import { drawGame } from "./render.js";
import { stageShot } from "./shots.js";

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

const shot = Number(new URLSearchParams(location.search).get("shot"));
if (shot >= 1 && shot <= 4) {
  sortie = stageShot(shot);
  document.getElementById("hint").style.display = "none";
  // settle the wing and trail so the still frame reads like flight
  for (let i = 0; i < 26; i++) drawGame(ctx, sortie, 1 / 30);
} else restart(0);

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
    // A perfect thread briefly slows time so the ink ring can bloom.
    let simDt = dt;
    if (sortie.slowmo > 0) { sortie.slowmo -= dt; simDt = dt * 0.42; }
    accumulator += simDt;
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
    else if (event === "perfect") audio.perfect(sortie.combo);
    else if (event === "graze") audio.graze();
    else if (event === "miss") audio.miss();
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
