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

## Not yet done
- No GitHub repository, no submission, no entry signature — all wait for
  the owner's explicit approval. Deadline 2026-12-20 20:00 Beijing;
  submission package to be ready by 18:30 that day.
- Human play-test on desktop Chrome still wanted (feel of mouse steering).
