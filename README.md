# Inkwing Rescue — 墨海御风

A complete, original flight game for desktop Chrome: pilot a mechanical ink
bird down a lantern-lit river valley at dusk. The sortie opens with an
ink-break title tear, then runs three acts over a 90-second par —
墨海初航, 风暴穿行, 归巢冲刺. Threading gold rings earns wind energy — judged in four tiers
(PERFECT centred / GOOD / GRAZE edge, combo survives / MISS, combo lost),
with the dashed perfect zone and closing chevrons readable on approach.
Spend 30 wind to rescue each of three trapped spirit birds; the formation
then changes how the rest of the sortie flies: one bird blunts crosswind
gusts and refills wind, two raise a wind-wall that halves storm damage
and widens the safe gap, three surge together on Shift. A crosswind storm wall (thread the gold gap) and an
ink vortex warn ~650 m out with red-violet ink and a banner. Gather
lanterns, dodge storm pillars, manage throttle, ink and hull, then land
on the sky-deck runway.

## Play

Serve `game/` with any static server and open `index.html`, or open the file
directly. No network requests; every asset is drawn in code.

- Mouse — steer (bank and pitch) · A/D or ←/→ — bank · ↑/↓ — pitch
- W/S — throttle · Shift — surge · Space — flap (climb burst)
- P — pause · R — restart sortie · 1/2/3 — choose mission

Three sorties: Lantern Run, Storm Thread, Dusk Landing. HUD shows altitude,
speed, heading, compass tape, artificial horizon, throttle, ink and hull.
Stall, wind gusts, damage and a graded debrief close the loop.

## Layout

- `game/src/world.js` — valley, rings, lanterns, pillars, sky-deck
- `game/src/flight.js` — flight model and sortie rules
- `game/src/render.js` — chase view, bird, instruments
- `game/src/input.js`, `game/src/audio.js`, `game/src/main.js`
- `game/src/shots.js` — screenshot staging presets (`?shot=1..4`)
- `main.ts` — hand-in: copies `game/` + `screenshots/`, writes `dossier.json`
- `screenshots/` — real renders of the game (first by name is the cover)

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/fsf155/makefun-inkwing-rescue/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/fsf155/makefun-inkwing-rescue/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
