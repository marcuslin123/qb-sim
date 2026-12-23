# Pocket Read

An 11-on-11 desktop quarterback trainer. The game runs in the browser with a mouse, keyboard and WebGL 2. It has no account, server or network dependency after loading.

## Play

**Play Game** puts you on offense for four two-minute quarters. Pick a route card with the mouse or its number key and snap within 20 seconds. A delay backs you up five yards or half the distance to your goal. T calls a timeout (two per half). The clock runs between plays after a tackle, starting when you open the playbook. Review and replay are untimed.

Go for every fourth down. Touchdowns count for seven, safeties for two. The visitors’ possessions are simulated, including their opening drive of the second half. A regulation tie gives each team a possession from the opposing 25, repeated until one team leads after both possessions.

**Start Training** shuffles situations. Open Settings to isolate a route concept or coverage. **Play a Drive** starts at your own 25 and carries the ball spot, down and distance through the series. Score before a turnover. Sacks cost five yards. On a completion, watch the receiver run until a defender closes in or he scores. The next snap uses the final spot.

1. Read the call and locate the yellow line to gain. Move the mouse to scan. The numbered markers correspond to the three targets.
2. Press Space. The camera centers on the snap, then releases as the ball reaches your hands.
3. Read the linebacker shown on the call card. If he drops, H gives the ball to the back while the key is green. If he fills the lane, scan for a pass. Press 1, 2 or 3 to lead a receiver.
4. Watch the result. A receiver can separate or lose the window during the flight. Use Watch Replay to scrub the play, jump to the decision, or compare overhead and first-person angles at quarter, half or full speed.

Esc pauses a rep or closes replay. Menu ends the session. Sound, sensitivity and shadows are stored locally. Turn shadows off on slower hardware.

## Local build

Use Node 24 and npm. Run `npm ci` and `npm run dev` for development. For the static build, run `npm run build` then `npm run preview -- --host 127.0.0.1 --strictPort`. Open [the local preview](http://127.0.0.1:4173/qb-sim/). Vite emits relative asset URLs for a repository subpath. See AGENTS.md for verification commands.

The players, stadium geometry, turf, rigs, ball and contact effects are generated locally. The crowd uses two bundled stereo excerpts from [D.jones’s stadium recording](https://freesound.org/people/D.jones/sounds/528799/) (CC0). The cover and stadium panorama are generated artwork. Three.js renders the scene. Anton and Barlow Condensed are bundled through Fontsource.
