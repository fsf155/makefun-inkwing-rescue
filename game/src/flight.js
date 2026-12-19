// Flight model and sortie rules: throttle discipline, banked turns, stall,
// wind gusts, ink (fuel), hull damage, ring threading and the deck landing.

import { buildCourse, terrainHeight, riverCenter } from "./world.js";

export function newSortie(mission = 0) {
  return {
    mission, course: buildCourse(), time: 0, state: "flying", // flying | landed | crashed | paused
    x: riverCenter(0), y: 118, z: -40, heading: 0, pitch: 0, bank: 0,
    speed: 46, throttle: 0.62, vy: 0, ink: 100, hull: 100,
    score: 0, combo: 0, bestCombo: 0, ringsHit: 0, lanternsGot: 0,
    flap: 0, shake: 0, flash: null, message: "", messageT: 0, events: [], hitCooldown: 0,
    gust: 0, windX: 0, stallWarned: false, startedAt: 0,
  };
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function nextRing(s) {
  return s.course.rings.find((r) => !r.done && !r.missed) || null;
}

export function updateFlight(s, input, dt) {
  if (s.state !== "flying") return;
  s.time += dt;
  s.messageT = Math.max(0, s.messageT - dt);
  s.shake = Math.max(0, s.shake - dt * 2.4);
  s.hitCooldown = Math.max(0, s.hitCooldown - dt);
  s.flap = Math.max(0, s.flap - dt * 1.6);

  // --- pilot intent: mouse points the bird, keys trim and bank ---
  const keyBank = input.axis("KeyD") + input.axis("ArrowRight") - input.axis("KeyA") - input.axis("ArrowLeft");
  const keyPitch = input.axis("ArrowUp") - input.axis("ArrowDown");
  const mouseBank = input.mouseSeen ? clamp(input.mouseX * 1.15, -1, 1) : 0;
  const mousePitch = input.mouseSeen ? clamp(-input.mouseY * 0.9, -1, 1) : 0;
  const bankTarget = clamp(keyBank !== 0 ? keyBank : mouseBank, -1, 1) * 0.95;
  const pitchTarget = clamp(keyPitch !== 0 ? keyPitch : mousePitch, -1, 1) * 0.42;
  s.bank += (bankTarget - s.bank) * Math.min(1, dt * 3.4);
  s.pitch += (pitchTarget - s.pitch) * Math.min(1, dt * 2.8);

  if (input.axis("KeyW")) s.throttle = clamp(s.throttle + dt * 0.55, 0, 1);
  if (input.axis("KeyS")) s.throttle = clamp(s.throttle - dt * 0.55, 0, 1);
  const surge = (input.axis("ShiftLeft") || input.axis("ShiftRight")) && s.ink > 1;
  if (input.consume("Space") && s.ink > 2) {
    s.flap = 1; s.vy += 7.5; s.ink -= 1.6; s.events.push("flap");
  }

  // --- airspeed: thrust against drag, gravity along the flight path ---
  const thrust = s.throttle * 34 + (surge ? 17 : 0);
  const drag = 0.0042 * s.speed * s.speed + Math.abs(s.bank) * 2.2;
  s.speed = clamp(s.speed + (thrust - drag - Math.sin(s.pitch) * 26) * dt, 9, 96);
  const stalled = s.speed < 24;
  if (stalled && !s.stallWarned) { say(s, "STALL — nose down, throttle up!"); s.stallWarned = true; }
  if (!stalled) s.stallWarned = false;

  // --- turn: banked lift, weaker when slow; gusts shove the bird sideways ---
  s.gust = Math.sin(s.time * 0.37) * Math.sin(s.time * 0.11 + 2) * (s.mission === 1 ? 1 : 0.55);
  s.windX = s.gust * 7;
  s.heading = wrapAngle(s.heading + (Math.tan(s.bank) * 9.8 / Math.max(18, s.speed)) * dt * 2.1);
  const climb = Math.sin(s.pitch) * s.speed * (stalled ? 0.25 : 1) - (stalled ? 9 : 1.6);
  s.vy += (climb - s.vy) * Math.min(1, dt * 2.2);

  const prevZ = s.z, prevX = s.x, prevY = s.y;
  s.x += (Math.sin(s.heading) * s.speed + s.windX) * dt;
  s.z += Math.cos(s.heading) * s.speed * dt;
  s.y += s.vy * dt;
  s.y = Math.min(s.y, 340);

  // --- ink burns with throttle; an empty tank glides, then sinks ---
  s.ink = clamp(s.ink - dt * (0.4 + s.throttle * 1.05 + (surge ? 2.2 : 0)), 0, 100);
  if (s.ink <= 0) { s.throttle = 0; if (s.speed < 20) s.vy -= dt * 6; }

  judgeRings(s, prevX, prevY, prevZ);
  gatherLanterns(s);
  hitPillars(s);
  touchGround(s, surge);
  s.surge = !!surge;
  s.stalled = stalled;
}

function say(s, text) { s.message = text; s.messageT = 2.6; }

function judgeRings(s, px, py, pz) {
  const ring = nextRing(s);
  if (!ring) return;
  const crossed = (pz - ring.z) * (s.z - ring.z) <= 0 && Math.abs(s.z - ring.z) < 60;
  if (crossed && s.z >= ring.z - 2) {
    const t = (ring.z - pz) / Math.max(0.001, s.z - pz);
    const cx = px + (s.x - px) * clamp(t, 0, 1);
    const cy = py + (s.y - py) * clamp(t, 0, 1);
    const off = Math.hypot(cx - ring.x, cy - ring.y);
    if (off <= ring.r) {
      ring.done = true; s.ringsHit++; s.combo++; s.bestCombo = Math.max(s.bestCombo, s.combo);
      const centred = off < ring.r * 0.38;
      const pts = (centred ? 300 : 180) + s.combo * 25 + Math.round(s.speed);
      s.score += pts; s.ink = clamp(s.ink + 5, 0, 100);
      s.flash = { kind: centred ? "perfect" : "ring", t: 0.9 };
      say(s, centred ? `PERFECT THREAD +${pts}` : `Ring ${s.ringsHit}/12  +${pts}`);
      s.events.push("ring");
    } else if (s.z > ring.z + 30) {
      ring.missed = true; s.combo = 0;
      say(s, "Ring missed — the valley forgives, once");
      s.events.push("miss");
    }
  }
}

function gatherLanterns(s) {
  for (const l of s.course.lanterns) {
    if (l.taken || Math.abs(l.z - s.z) > 26) continue;
    if (Math.hypot(l.x - s.x, l.y - s.y, l.z - s.z) < 24) {
      l.taken = true; s.lanternsGot++; s.score += 90;
      s.ink = clamp(s.ink + 5, 0, 100); s.hull = clamp(s.hull + 3, 0, 100);
      s.flash = { kind: "lantern", t: 0.6 };
      say(s, `Lantern rescued  ${s.lanternsGot} aboard  +90`);
      s.events.push("lantern");
    }
  }
}

function hitPillars(s) {
  if (s.hitCooldown > 0) return;
  for (const p of s.course.pillars) {
    if (Math.abs(p.z - s.z) > 18 || s.y > p.top) continue;
    if (Math.hypot(p.x - s.x, p.z - s.z) < p.w + 7) {
      s.hull -= 11; s.shake = 1; s.speed *= 0.62; s.hitCooldown = 1.4;
      s.x += (s.x < p.x ? -1 : 1) * 16;
      s.flash = { kind: "hit", t: 0.7 };
      say(s, s.hull > 0 ? "Storm pillar! Hull torn" : "The ink takes her…");
      s.events.push("thud");
      if (s.hull <= 0) { s.state = "crashed"; }
    }
  }
}

function touchGround(s, surge) {
  const deck = s.course.deck;
  const overDeck = Math.abs(s.x - deck.x) < deck.width / 2 && s.z > deck.z - deck.length / 2 && s.z < deck.z + deck.length / 2;
  const ground = overDeck ? deck.y : terrainHeight(s.x, s.z) + 4;
  if (s.y > ground) return;
  if (overDeck && s.vy > -20 && Math.abs(s.bank) < 0.9 && s.speed < 78) {
    s.y = deck.y; s.state = "landed";
    const bonus = 600 + s.ringsHit * 80 + Math.round(s.hull) * 4 + Math.round(s.ink) * 3;
    s.score += bonus;
    say(s, `Touchdown on the sky-deck  +${bonus}`);
    s.events.push("fanfare");
  } else if (s.vy < -16 || s.speed > 62) {
    s.state = "crashed"; s.shake = 1.4; s.events.push("thud");
    say(s, "Crashed into the ink hills");
  } else {
    s.y = ground; s.vy = Math.abs(s.vy) * 0.35 + 3;
    if (s.hitCooldown <= 0) { s.hull -= 6; s.hitCooldown = 1.2; }
    s.shake = 0.7;
    s.speed *= 0.8; s.events.push("thud");
    say(s, "Scraped the ridge — climb!");
    if (s.hull <= 0) s.state = "crashed";
  }
  void surge;
}

export function gradeSortie(s) {
  const total = s.ringsHit * 2 + s.lanternsGot + (s.state === "landed" ? 8 : 0);
  if (total >= 30) return "S — Master of the Ink Sea";
  if (total >= 24) return "A — Valley ace";
  if (total >= 17) return "B — Steady wings";
  if (total >= 10) return "C — Ink-stained, alive";
  return "D — The river keeps the story";
}
