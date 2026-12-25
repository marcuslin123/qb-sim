# QB Sim

An 11-on-11 desktop quarterback trainer. The game runs in the browser with a mouse, keyboard and WebGL 2. It has no account, server or network dependency after loading.

## Play

**Play Game** puts you on offense for four two-minute quarters. Pick a route card with the mouse or its number key and snap within 20 seconds. A delay backs you up five yards or half the distance to your goal. T calls a timeout (two per half). The clock runs between plays after a tackle, starting when you open the playbook. Regular plays return to the playbook after three seconds. Open Details or Watch Replay to stay off the clock.

Go for every fourth down. Touchdowns count for seven, safeties for two. The visitors receive first and you open the second half. Their possessions are simulated with a scoring probability based on field position, difficulty and late-game pressure. The drive graphic shows the result, field position and time used. A regulation tie gives each team a possession from the opposing 25, repeated until one team leads after both possessions.

**Start Training** shuffles situations. Open Settings to isolate a route concept or coverage. **Play a Drive** starts at your own 25 and carries the ball spot, down and distance through the series. Score before a turnover. Sacks are spotted where the quarterback goes down. On a completion, watch the receiver run until a defender closes in or he scores. The next snap uses the final spot.

1. Read the call and locate the yellow line to gain. Move the mouse to scan. The numbered markers correspond to the three targets.
2. Press Space. The camera centers on the snap, then releases as the ball reaches your hands.
3. Read the linebacker shown on the call card. If he drops, H gives the ball to the back while the key is highlighted. If he fills the lane, scan for a pass. Use 1, 2 or 3 to target a receiver.
4. Watch the result. A receiver can separate or lose the window during the flight. Use Watch Replay to scrub the play, jump to the decision, or compare overhead and first-person angles at quarter, half or full speed.

Esc pauses a rep or closes replay. Menu ends the session. Sound, sensitivity and shadows are stored locally. Turn shadows off on slower hardware.

## Controls and strategy

- Move with WASD after securing the snap. Escape away from the free rusher to buy time. Beyond the line of scrimmage the quarterback automatically runs to contact. Movement and deep retreats reduce accuracy.
- Release 1–3 within 120 ms for a lob, from 120 to 320 ms for touch, or later for a bullet. Hold Shift when selecting a target for a high pass. Left and right arrows shift the catch point. X throws away the ball. Settings offers Classic Touch for instant releases.
- Pro and All-Pro defenses react to your gaze and repeated targets. Mixing up play calls helps avoid predictable pressure. Difficulty applies to new games, seasons and challenges.

## Modes and saves

Clutch Mode has seven challenges. Win to earn a star, then earn another for avoiding sacks and another for avoiding interceptions. Winning a challenge unlocks violet uniforms. Winning a full game unlocks midnight uniforms.

Season has four regular games. Two wins qualify you for a semifinal and then a championship. Completed full games and season games count toward career stats. Season progress, stars, uniforms and settings live in this browser's local storage. Leaving an unfinished game discards its stats.

## Local build

Use Node 24 and npm. Run `npm ci` and `npm run dev` for development. For the static build, run `npm run build` then `npm run preview -- --host 127.0.0.1 --strictPort`. Open [the local preview](http://127.0.0.1:4173/qb-sim/). Vite emits relative asset URLs for a repository subpath. See AGENTS.md for verification commands.

The players, stadium geometry, turf, rigs, ball and contact effects are generated locally. The crowd uses two bundled stereo excerpts from [D.jones’s stadium recording](https://freesound.org/people/D.jones/sounds/528799/) (CC0). The cover and stadium panorama are generated artwork. Three.js renders the scene. Anton and Barlow Condensed are bundled through Fontsource.
