# Inkwing Rescue — 墨海御风

A complete, original flight game for desktop Chrome: pilot a mechanical ink
bird down a lantern-lit river valley at dusk. Thread twelve gold rescue
rings, gather drifting lanterns, dodge storm pillars, manage throttle, ink
and hull, then land on the sky-deck runway.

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
- `main.ts` — hand-in: copies `game/` + `screenshots/`, writes `dossier.json`
- `screenshots/` — real renders of the game (first by name is the cover)
