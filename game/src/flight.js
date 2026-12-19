// Flight model and sortie rules: throttle discipline, banked turns, stall,
// wind gusts, ink (fuel), hull damage, ring threading and the deck landing.

import { buildCourse, terrainHeight, riverCenter } from "./world.js";

export function newSortie(mission = 0) {
  return {
    mission, course: buildCourse(), time: 0, state: "flying", // flying | landed | crashed | paused
    x: riverCenter(0), y: 118, z: -40, heading: 0, pitch: 0, bank: 0,
    speed: 46, throttle: 0.62, vy: 0, ink: 100, hull: 100,
    score: 0, combo: 0, bestCombo: 0, ringsHit: 0, lanternsGot: 0,
    perfects: 0, grazes: 0, misses: 0, ringFx: null,
    windEnergy: 30, windPulse: 0, comboPop: 0, slowmo: 0,
    rescued: 0, intro: 0, stage: 0, stormWarn: null,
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
  // Opening ink-break: ~4.5 s veil that any key press hurries along;
  // the bird is controllable from the first frame underneath it.
  if (s.intro < 4.5) s.intro = Math.min(4.5, s.intro + dt * (input.keys.size > 0 && s.intro > 0.8 ? 4 : 1));
  updateStage(s);
  s.messageT = Math.max(0, s.messageT - dt);
  s.shake = Math.max(0, s.shake - dt * 2.4);
  s.hitCooldown = Math.max(0, s.hitCooldown - dt);
  s.flap = Math.max(0, s.flap - dt * 1.6);
  s.windPulse = Math.max(0, s.windPulse - dt * 2.2);
  s.comboPop = Math.max(0, s.comboPop - dt * 2.6);
  if (s.ringFx) { s.ringFx.t -= dt; if (s.ringFx.t <= 0) s.ringFx = null; }
  // Rescued spirit birds are not decoration: their formation slipstream
  // slowly refills wind energy, so a rescue pays for the next one.
  if (s.rescued > 0) s.windEnergy = clamp(s.windEnergy + dt * 0.35 * s.rescued, 0, 100);

  // --- pilot intent: mouse points the bird, keys trim and bank ---
  const keyBank = input.axis("KeyD") + input.axis("ArrowRight") - input.axis("KeyA") - input.axis("ArrowLeft");
  const keyPitch = input.axis("ArrowUp") - input.axis("ArrowDown");
  const mouseBank = input.mouseSeen ? clamp(input.mouseX * 1.15, -1, 1) : 0;
  const mousePitch = input.mouseSeen ? clamp(-input.mouseY * 0.9, -1, 1) : 0;
  const bankTarget = clamp(keyBank !== 0 ? keyBank : mouseBank, -1, 1) * 0.95;
  const pitchTarget = clamp(keyPitch !== 0 ? keyPitch : mousePitch, -1, 1) * 0.5;
  s.bank += (bankTarget - s.bank) * Math.min(1, dt * 4.4);
  s.pitch += (pitchTarget - s.pitch) * Math.min(1, dt * 3.8);

  if (input.axis("KeyW")) s.throttle = clamp(s.throttle + dt * 0.55, 0, 1);
  if (input.axis("KeyS")) s.throttle = clamp(s.throttle - dt * 0.55, 0, 1);
  const surge = (input.axis("ShiftLeft") || input.axis("ShiftRight")) && s.ink > 1;
  if (input.consume("Space") && s.ink > 2) {
    s.flap = 1; s.vy += 7.5; s.ink -= 1.6; s.events.push("flap");
  }

  // --- airspeed: thrust against drag, gravity along the flight path ---
  // A full 3/3 formation surges together: stronger boost, same key.
  const thrust = s.throttle * 34 + (surge ? 17 + (s.rescued === 3 ? 7 : 0) : 0);
  const drag = 0.0042 * s.speed * s.speed + Math.abs(s.bank) * 2.2;
  s.speed = clamp(s.speed + (thrust - drag - Math.sin(s.pitch) * 26) * dt, 9, 96);
  const stalled = s.speed < 24;
  if (stalled && !s.stallWarned) { say(s, "STALL — nose down, throttle up!"); s.stallWarned = true; }
  if (!stalled) s.stallWarned = false;

  // --- turn: banked lift, weaker when slow; gusts shove the bird sideways ---
  s.gust = Math.sin(s.time * 0.37) * Math.sin(s.time * 0.11 + 2) * (s.mission === 1 ? 1 : 0.55);
  // Formation shield: each rescued bird blunts crosswind gusts, so the
  // Act II/III storms are measurably easier with birds in formation.
  s.windX = s.gust * 7 * (1 - Math.min(0.65, s.rescued * 0.22));
  s.heading = wrapAngle(s.heading + (Math.tan(s.bank) * 9.8 / Math.max(18, s.speed)) * dt * 2.1);
  const climb = Math.sin(s.pitch) * s.speed * (stalled ? 0.25 : 1) - (stalled ? 9 : 1.6);
  s.vy += (climb - s.vy) * Math.min(1, dt * 2.2);

  const prevZ = s.z, prevX = s.x, prevY = s.y;
  s.x += (Math.sin(s.heading) * s.speed + s.windX) * dt;
  s.z += Math.cos(s.heading) * s.speed * dt;
  s.y += s.vy * dt;
  s.y = Math.min(s.y, 340);

  // --- ink burns with throttle; an empty tank glides, then sinks ---
  s.ink = clamp(s.ink - dt * (0.4 + s.throttle * 1.05 + (surge ? (s.rescued === 3 ? 1.4 : 2.2) : 0)), 0, 100);
  if (s.ink <= 0) { s.throttle = 0; if (s.speed < 20) s.vy -= dt * 6; }

  judgeRings(s, prevX, prevY, prevZ);
  gatherLanterns(s);
  rescueBirds(s, dt);
  stormFronts(s, prevZ, dt);
  hitPillars(s);
  touchGround(s, surge);
  if (s.state === "flying" && !s.deckHinted && s.course.deck.z - s.z < 950 && s.course.deck.z - s.z > 0) {
    s.deckHinted = true;
    say(s, "天空甲板在前方 — 减速、对准跑道降落");
    s.events.push("stage");
  }
  // Complete-flow guard: a sortie always ends. Flying far past the deck
  // (missed landing) or circling until the ink-wind dies closes the run
  // with a debrief instead of leaving the player in an endless valley.
  if (s.state === "flying" && s.z > s.course.deck.z + 900) {
    s.state = "crashed"; s.shake = 1;
    say(s, "飞过天空甲板 — 错过归航");
    s.events.push("thud");
  } else if (s.state === "flying" && s.time >= 240) {
    s.state = "crashed"; s.shake = 1;
    say(s, "墨尽风停 — 这趟航程到此为止");
    s.events.push("thud");
  }
  s.surge = !!surge;
  s.stalled = stalled;
}

function say(s, text) { s.message = text; s.messageT = 2.6; }

// Ring judging is decided on the exact crossing frame (interpolated
// position in the ring plane) in four tiers the player can feel:
// PERFECT (centred) > GOOD > GRAZE (edge, combo survives) > MISS
// (combo lost). A miss is registered immediately so the guide always
// moves on to the next ring.
function judgeRings(s, px, py, pz) {
  const ring = nextRing(s);
  if (!ring) return;
  const crossed = (pz - ring.z) * (s.z - ring.z) <= 0 && s.z >= ring.z && pz < ring.z + 60;
  if (!crossed) return;
  const t = (ring.z - pz) / Math.max(0.001, s.z - pz);
  const cx = px + (s.x - px) * clamp(t, 0, 1);
  const cy = py + (s.y - py) * clamp(t, 0, 1);
  const off = Math.hypot(cx - ring.x, cy - ring.y);
  const fx = (kind) => { s.ringFx = { kind, t: 0.95, max: 0.95 }; s.windPulse = 1; s.comboPop = 1; };
  if (off > ring.r) {
    ring.missed = true; s.misses++; s.combo = 0;
    s.flash = { kind: "miss", t: 0.55 }; fx("miss");
    say(s, `MISS — ring ${ring.id + 1} gone, combo lost`);
    s.events.push("miss");
    return;
  }
  ring.done = true; s.ringsHit++;
  const tier = off < ring.r * 0.38 ? "perfect" : off < ring.r * 0.78 ? "good" : "graze";
  if (tier === "graze") {
    s.grazes++; // edge scrape: combo survives, reward is thin
    const pts = 120 + s.combo * 10 + Math.round(s.speed * 0.5);
    s.score += pts; s.ink = clamp(s.ink + 2, 0, 100);
    s.windEnergy = clamp(s.windEnergy + 8 + Math.min(8, s.combo * 2), 0, 100);
    s.flash = { kind: "graze", t: 0.6 }; fx("graze");
    say(s, `GRAZE — edge of ring ${ring.id + 1}  +${pts}`);
    s.events.push("graze");
    return;
  }
  s.combo++; s.bestCombo = Math.max(s.bestCombo, s.combo);
  const perfect = tier === "perfect";
  if (perfect) { s.perfects++; s.slowmo = 0.22; s.shake = Math.max(s.shake, 0.32); }
  const pts = (perfect ? 300 : 200) + s.combo * 25 + Math.round(s.speed);
  s.score += pts; s.ink = clamp(s.ink + 5, 0, 100);
  s.windEnergy = clamp(s.windEnergy + (perfect ? 25 : 15) + Math.min(15, s.combo * 5), 0, 100);
  s.flash = { kind: perfect ? "perfect" : "ring", t: 0.9 }; fx(tier);
  say(s, perfect ? `PERFECT ×${s.combo}  +${pts}` : `GOOD THREAD ×${s.combo}  +${pts}`);
  s.events.push(perfect ? "perfect" : "ring");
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

// 90-second three-act structure, by course progress: Ink Sea → Storm
// Thread → Homecoming. Par is a scoring target, never a hard fail.
export const STAGES = [
  { name: "Act I · 墨海初航", until: 2050 },
  { name: "Act II · 风暴穿行", until: 4050 },
  { name: "Act III · 归巢冲刺", until: Infinity },
];
function updateStage(s) {
  const idx = STAGES.findIndex((st) => s.z < st.until);
  if (idx > s.stage) {
    s.stage = idx;
    say(s, `${STAGES[idx].name} — ${idx === 1 ? "storm ahead, watch the gap" : "bring them home"}`);
    s.events.push("stage");
  }
}

// Rescue: hold close to a trapped spirit bird for 0.55 s. Costs 30 wind
// energy; the bird then flies in formation behind you for the sortie.
function rescueBirds(s, dt) {
  for (const b of s.course.spiritBirds) {
    if (b.rescued) continue;
    // Early, once-only heads-up so the player can thread a ring for wind
    // before reaching the bird, instead of learning the cost too late.
    if (!b.warned && b.z - s.z > 0 && b.z - s.z < 750) {
      b.warned = true;
      if (s.messageT <= 0) say(s, s.windEnergy >= 30
        ? "前方灵鸟 — 靠近停留救援（30 风能）"
        : "前方灵鸟需要 30 风能 — 先穿金环攒风能");
    }
    const d = Math.hypot(b.x - s.x, b.y - s.y, b.z - s.z);
    if (d < 102) {
      if (s.windEnergy < 30) {
        if (s.messageT <= 0) say(s, "灵鸟被墨风困住 — 需要 30 风能（穿环攒）");
        b.hold = 0; continue;
      }
      b.hold += dt;
      if (b.hold >= 0.55) {
        b.rescued = true; s.rescued++;
        s.windEnergy -= 30; s.score += 500;
        s.hull = clamp(s.hull + 8, 0, 100);
        s.flash = { kind: "rescue", t: 1.1 }; s.windPulse = 1;
        say(s, `灵鸟获救 ${s.rescued}/3 +500 — ${["编队挡侧风，阵风减弱", "风墙护体，风暴伤害减半", "三鸟齐飞，Shift 集体冲刺"][s.rescued - 1]}`);
        s.events.push("rescue");
      }
    } else b.hold = Math.max(0, b.hold - dt * 2);
  }
}

// Storm fronts warn ~650 m out (red-violet ink + banner), then test the
// line: thread the wall's gap or ride out the vortex pull. Forgiving:
// a bad line costs hull and combo, never an instant death.
function stormFronts(s, prevZ, dt) {
  s.stormWarn = null;
  for (const st of s.course.storms) {
    if (st.passed) continue;
    const ahead = st.z - s.z;
    if (ahead > 0 && ahead < 680) {
      s.stormWarn = { kind: st.kind, dist: Math.round(ahead) };
      if (!st.warned) {
        st.warned = true;
        say(s, st.kind === "wall" ? "⚠ 风暴横墙 — 找金色缺口穿过去" : "⚠ 墨旋涡 — 逆着吸力稳住航向");
        s.events.push("warn");
      }
    }
    if (st.kind === "vortex" && Math.abs(s.z - st.z) < 260) {
      const pull = 26 * dt * (1 - Math.abs(s.z - st.z) / 260) * (1 - s.rescued * 0.18);
      s.x += Math.sign(st.x - s.x) * pull;
      s.y += Math.sign(st.y - s.y) * pull * 0.35;
      s.shake = Math.max(s.shake, 0.25);
    }
    if (prevZ < st.z && s.z >= st.z) {
      st.passed = true;
      const shielded = s.rescued >= 2;
      const clean = st.kind === "wall"
        ? Math.abs(s.x - st.gapX) < st.gapR + (shielded ? 35 : 0)
        : Math.hypot(s.x - st.x, s.y - st.y) > 70 - (shielded ? 25 : 0);
      if (clean) {
        s.score += 250; s.windEnergy = clamp(s.windEnergy + 20, 0, 100);
        say(s, "穿过风暴 +250 · 顺风 +20 风能");
        s.events.push("ring");
      } else if (s.hitCooldown <= 0) {
        s.hull -= shielded ? 3 : 7; s.combo = 0; s.shake = 1; s.hitCooldown = 1.4;
        s.flash = { kind: "hit", t: 0.7 };
        say(s, shielded ? "编队风墙挡下大半风暴 — 船体轻伤" : "被风暴撕了一下 — 船体受损");
        s.events.push("thud");
        if (s.hull <= 0) s.state = "crashed";
      }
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
  // Ground effect over the deck: a gentle flare within 2.5 m captures
  // the landing instead of hovering a feather above the runway.
  const ground = overDeck ? deck.y + 2.5 : terrainHeight(s.x, s.z) + 4;
  if (s.y > ground) return;
  if (overDeck && s.vy > -20 && Math.abs(s.bank) < 0.9 && s.speed < 78) {
    s.y = deck.y; s.state = "landed";
    const bonus = 600 + s.ringsHit * 80 + s.rescued * 300 + Math.round(s.hull) * 4 + Math.round(s.ink) * 3
      + Math.max(0, Math.round((110 - s.time) * 5)); // 90 s par, soft bonus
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
  const total = s.ringsHit * 2 + s.lanternsGot + s.rescued * 4 + (s.state === "landed" ? 8 : 0);
  if (total >= 34 && s.rescued === 3) return "S — Master of the Ink Sea";
  if (total >= 24) return "A — Valley ace";
  if (total >= 17) return "B — Steady wings";
  if (total >= 10) return "C — Ink-stained, alive";
  return "D — The river keeps the story";
}
