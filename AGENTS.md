# Pocket Read

Use Node 24 and npm. Install locked dependencies with `npm ci`.

## Checks

- `npm run typecheck` runs TypeScript with no output.
- `npm run lint` checks source and tests with Biome.
- `npm test` runs the timing, coverage and sack tests.
- `npm run build` creates the static site in dist with relative asset URLs.
- `npm run preview -- --host 127.0.0.1 --strictPort` serves the build at http://127.0.0.1:4173/qb-sim/.
- With preview running, run `node tests/browser.mjs` in another terminal. It uses installed Google Chrome via Playwright and saves screenshots in evidence/.

## Gameplay

Keep the rendered positions and scoring on the same elapsed-time functions in src/play.ts. Avoid frame counters for movement and deadlines. Keep coverage information out of the live HUD. Verify changes by scanning both sidelines, snapping, throwing, waiting for the rush and starting another rep without reloading.

The browser check steps the play clock to capture the snap, rush, flight and catch animations, then reloads for a real-time pass and sack with random calls. Keep the three route keys ordered by pre-snap alignment. The eleven offensive positions include the first-person quarterback.

Use H once the QB has secured the snap and before the back leaves the exchange. Test both a linebacker filling the lane and one dropping into zone. The tight end blocks and the back stays in protection if the QB keeps the ball.

Run `node tests/performance.mjs` against the preview for three 2.1-second samples at 1440×900 in headless Chrome. It measures animation frame timing from the snap with a stationary camera. Report the CPU, graphics renderer and browser version alongside results. This check does not measure physical input latency.

## Release verification

The same Chrome browser check also verifies a six-play scoring drive, a new drive on the 25, practice overrides and both film angles with a decision-time jump. Test controls are paced to avoid artificial pointer-lock throttling during accelerated reps. Drive state and scoring live in src/drive.ts. Use src/player.ts for the skinned rig and joint targets.

Keep the Vite base relative. The local release is the contents of dist, previewed under /qb-sim/. No server-side game logic or external asset hosts are required.

Run `node tests/motion.mjs` for four full plays with camera movement. Add `--video` to capture a muted WebM in evidence. Measure frame rates separately with recording disabled.

Run `node tests/game.mjs` with preview running to verify the title, playbook, timeout, delay penalty, yards after catch, replay, four quarters and restart. Pass a deployed URL as the first argument to check a release. Keep possession and clock rules in src/match.ts and cover them in tests/match.test.ts.

Run `node tests/audio.mjs` against preview to compare the crowd mix during pre-snap, interceptions and touchdowns, then check mute. Pass a URL as the first argument for a deployed build.

Run `node tests/pressure.mjs` for timed-release controls, the clutch result, season opener, visiting touchdown and rollout into a scramble. Pass a deployed URL as the first argument to check the public game. The other deterministic Chrome fixtures select Classic Touch so their original release times stay fixed. The full-game fixture switches to Rookie for the repeated scoring drive. Test difficulty, opposition, season and challenge progression in tests/pressure.test.ts.
