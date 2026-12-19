// Screenshot staging presets: park the bird at real course moments so
// the maker's screenshots are honest renders of the same code a player
// flies. Shared by main.js (?shot=N) and the offline screenshot tool.

import { newSortie } from "./flight.js";

export function stageShot(n) {
  const s = newSortie(n === 4 ? 2 : n - 1);
  s.intro = 4.5;
  if (n === 1) {           // opening ink-break: title tearing open, ring 1 ahead
    const r0 = s.course.rings[0];
    s.z = r0.z - 400; s.y = r0.y - 2; s.x = r0.x - 130; s.heading = -0.12; s.bank = -0.18;
    s.speed = 50; s.time = 1.9;
    s.intro = 2.15;
    s.score = 0; s.message = ""; s.messageT = 0;
  } else if (n === 2) {    // Act II: storm wall warning, one bird in formation
    const r4 = s.course.rings[4];
    s.z = r4.z - 340; s.y = r4.y + 10; s.x = r4.x - 95; s.heading = 0.24;
    s.bank = -0.52; s.speed = 68; s.throttle = 0.85; s.time = 41;
    s.ringsHit = 4; s.lanternsGot = 5; s.combo = 3; s.bestCombo = 3; s.score = 2140;
    s.perfects = 1; s.comboPop = 0.7; s.windPulse = 0.8;
    s.rescued = 1; s.windEnergy = 65; s.stage = 1;
    s.course.spiritBirds[0].rescued = true;
    s.stormWarn = { kind: "wall", dist: 420 };
    s.course.rings.forEach((r, i) => { if (i < 4) r.done = true; });
    s.message = "Ring 5 ahead — thread it centred"; s.messageT = 3;
  } else if (n === 3) {    // Act III perfect thread: ink ring bursting, 2/3 birds
    const r8 = s.course.rings[8];
    s.z = r8.z - 330; s.y = r8.y - 18; s.x = r8.x - 70; s.heading = 0.18;
    s.bank = 0.05; s.pitch = 0.1; s.speed = 84; s.throttle = 1; s.surge = true;
    s.time = 73; s.ringsHit = 8; s.lanternsGot = 11; s.combo = 5; s.bestCombo = 5; s.score = 4380;
    s.perfects = 3; s.comboPop = 1; s.windPulse = 1;
    s.ringFx = { kind: "perfect", t: 0.62, max: 0.95 };
    s.flash = { kind: "perfect", t: 0.5 };
    s.rescued = 2; s.windEnergy = 80; s.stage = 2;
    s.course.spiritBirds[0].rescued = s.course.spiritBirds[1].rescued = true;
    s.course.rings.forEach((r, i) => { if (i < 8) r.done = true; });
    s.message = "PERFECT ×5  +425"; s.messageT = 3;
  } else {                 // final approach, inside par, full formation
    const deck = s.course.deck;
    s.z = deck.z - 320; s.y = deck.y + 36; s.x = deck.x - 150; s.heading = 0.42; s.bank = 0.1;
    s.pitch = -0.08; s.speed = 44; s.throttle = 0.4; s.time = 88;
    s.ringsHit = 12; s.lanternsGot = 17; s.combo = 8; s.bestCombo = 8; s.score = 6910;
    s.perfects = 4;
    s.rescued = 3; s.windEnergy = 45; s.stage = 2;
    s.course.spiritBirds.forEach((b) => { b.rescued = true; });
    s.course.rings.forEach((r) => { r.done = true; });
    s.message = "Sky-deck ahead — gentle hands"; s.messageT = 3;
  }
  return s;
}
