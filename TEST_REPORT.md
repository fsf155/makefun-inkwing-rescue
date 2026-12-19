# Test report — Inkwing Rescue (2026-12-19 evening build)

Built fresh after the competition opened (20:00 Beijing); the noon prototype
was not read or reused. Local repository only; nothing submitted.

## Checks run
- `node --check` on every `game/src/*.js`: pass.
- Headless Chromium (sandbox build) loaded the game and all four `?shot=N`
  staging views: zero console errors; screenshots are real renders of the
  game code, saved as 1280×720 JPEGs, each under 128 KiB (cap 256 KiB).
- Autopilot simulation (mouse-steer intent toward each ring, then the deck)
  on all three missions: 12/12 rings, landed on the sky-deck, hull 72–73%,
  ~94 s per sortie. Dive test crashes; ring-crossing unit test scores.
- `MAKEFUN_OUTPUT_DIR=out node main.ts` twice: dossier.json byte-identical
  (sha256 f5a499c1…), 696,850 bytes (cap 1.5 MiB).
- `vendor/makefun-game.ts` byte-identical to the kit copy.
- No network references in `game/` (no http/https/fetch/WebSocket).

## Fixes from play-testing the build
- Pillar/scrape damage gained a cooldown (one pillar was hitting 4×).
- Ink burn retuned twice: empty tank at 52 s was too harsh, then too lax.
- Near pillars fade so they never blind the pilot; title overlap fixed.

## GPT-advice round (2026-12-19 ~20:30, owner approved editing/testing)
- Opening ink-break: 4.5 s black-ink veil torn open by brush strokes,
  title 墨海御风 dissolving; controllable underneath, any key hurries it.
- Ring → wind → rescue loop: rings +15 wind (perfect +25, combo bonus),
  rescue costs 30, hold close 0.55 s; three spirit birds join a visible
  formation; HUD shows 灵鸟 x/3 and the wind bar; rescue bell audio.
- Storm warning: crosswind wall with gold gap (Act II) and ink vortex
  (Act III) render from ~1.5 km, banner + low warning tone from 680 m;
  clean line +250/+20 wind, bad line −7 hull and combo reset.
- 90-second three acts by progress (墨海初航/风暴穿行/归巢冲刺),
  stage label + par clock in HUD, soft time bonus, S grade needs 3/3.
- Evidence: `node --check` all modules pass; no network refs; headless
  simulation — ring-only autopilot lands 12/12 in 87.9 s, waypoint
  autopilot rescues 3/3 and lands in 95.7 s (S grade, hull 68%);
  rescue gating unit-checked (blocked <30 wind, succeeds at 50);
  canvas-stub render pass over intro/wall/vortex/spirit/formation/
  debrief states, zero errors.
- Screenshots regenerated 2026-12-19 ~21:05 Beijing from the game's own
  `?shot=1..4` staging (Canvas2D render of the same drawGame code,
  1280x720 JPEG <128 KiB each); cover shows ink-break title, shot 2 the
  storm-wall warning + 1/3 spirit birds, shot 4 the 3/3 formation.

## Not yet done
- No GitHub repository, no submission, no entry signature — all wait for
  the owner's explicit approval. Deadline 2026-12-20 20:00 Beijing;
  submission package to be ready by 18:30 that day.
- Human play-test on desktop Chrome still wanted (feel of mouse steering).

## GPT audit round (2026-12-19 ~21:10, owner said 优化一下; not submitted)
- Complete-flow guard: flying 900 m past the sky-deck or reaching 240 s
  now ends the sortie with a debrief (previously a missed landing could
  fly forever). Deck-approach hint fires once at 950 m out.
- Rescue loop legibility: once-only early warning 750 m before each
  spirit bird (cost / thread a ring first if wind < 30).
- Quick restart: debrief accepts R, Enter, or click (never mid-flight).
- Evidence (node simulation of the real flight model): ring autopilot
  landed 12/12 in 90.7 s with storm warning fired; rescue gating
  wind 10 blocked / wind 50 rescued and deducted 30; storm wall gap
  +250 hull 100 vs bad line hull 93; missed-deck and 240 s guards both
  end the sortie. `node --check` all modules pass; game/ has zero
  network references; local HTTP serve returns 200 for index + modules
  (offline-static). Dossier regenerates at ~706 KB.
- Screenshots: unchanged 4 real renders of the game code via ?shot=N
  staging (1280×720, each <130 KiB, hashes recorded in session);
  no visual code changed this round except debrief restart text, which
  appears in no screenshot, so images stay truthful to the build.
- Still not submitted; formal submission waits for owner approval.

## GPT optimisation round (2026-12-19 ~21:25, owner approved; not submitted)
- Core operation: bank/pitch response and pitch authority raised
  (climb/dive/turn read as distinct inputs); speed widens the chase-view
  focal length, wings sweep under surge/dive, speed lines scale with
  velocity; a gentle flare within 2.5 m of the deck now captures the
  landing (ground effect) instead of hovering above the runway.
- Ring judging rebuilt in four tiers decided on the exact crossing
  frame: PERFECT (centred, slow-mo beat + ink-ring burst + bell),
  GOOD, GRAZE (edge scrape, combo survives, thin reward), MISS
  (registered immediately, combo lost, guide advances — previously a
  missed ring could stay the target). Target ring shows its dashed
  perfect zone, centre dot and closing approach chevrons; combo pops,
  wind bar pulses on gain; each tier has its own sound.
- Rescue now changes the rest of the flight: formation slipstream
  refills wind (0.35/s per bird), gusts are blunted up to 65%,
  2+ birds halve storm damage, widen the wall gap by 35 m and weaken
  the vortex pull, 3/3 makes Shift surge stronger and cheaper. HUD
  names the active buff; debrief breaks down Perfect/Graze/Miss and
  names the next unlock as the replay goal.
- Visual: Act II/III violet storm grading, formation raised clear of
  the instrument panel with a visible wind-wall shield arc at 2+ birds.
- Evidence: `node --check` all modules pass; no network refs; unit
  tests — all four ring tiers, gust shield (4.58 -> 1.60), storm
  damage 93 vs 97 hull, gap-edge shield, wind refill, rescue gating;
  autopilot ring-line lands 12/12 rings (12 perfect) in 90.4 s hull
  93%, rescue-line rescues 3/3 and lands in 95.5 s (S grade);
  missed-deck and time-cap guards still end the sortie.
- Screenshots regenerated from the game's own staging presets
  (now shared via `game/src/shots.js`) rendered with the same drawGame
  code: 1280x720 JPEGs, each under 131 KiB; cover title clear of the
  ring, shot 3 shows the perfect-thread ink burst + shield arc,
  shot 4 inside par (1:28) with the full formation.
- Still not submitted; formal submission waits for owner approval.
  Transcripts must be re-bundled by the main agent before submitting
  so this round's session is included.
