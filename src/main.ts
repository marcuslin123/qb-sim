import {
	newGame,
	period,
	preSnap,
	playLimit,
	scorePlay,
	clockText,
	liveSeconds,
	type Match,
} from "./match";
import "./style.css";
import { advance, kickoff, situation, summary } from "./drive";
import { enable, react, soundFX } from "./audio";
import { createField } from "./field";
import {
	book,
	callPlay,
	coverages,
	handoff,
	runWindow,
	resolve,
	secured,
	type Ending,
	type Target,
} from "./play";

const get = (id: string) => document.getElementById(id) as HTMLElement;
const menu = document.querySelector("main") as HTMLElement;
const canvas = document.querySelector("canvas") as HTMLCanvasElement;
const title = document.querySelector("h1") as HTMLElement;
const start = get("start"),
	game = get("game"),
	prompt = get("prompt");
let phase: "menu" | "ready" | "live" | "review" = "menu";
let rep = 0,
	yaw = 0,
	pitch = 0,
	snap = 0,
	elapsed = 0;
let frame = 0,
	preYaw = 0,
	prePitch = 0;
let play = callPlay();
let ending: Ending | undefined;
const board = get("board");
const input = (id: string) => get(id) as HTMLInputElement;
const settings = get("settings") as HTMLDialogElement;
const drive = get("drive"),
	watch = get("watch"),
	home = get("home"),
	stats = get("stats");
const full = get("full"),
	scores = get("scores"),
	playbook = get("playbook");
let match: Match | undefined;
let selected = 0,
	callStart = 0,
	spent = 0,
	calling = false,
	mirror = false,
	warning = 0;
const film = get("film"),
	scrub = input("scrub");
let driving = false,
	series = kickoff,
	final = "",
	sound = true;
const blankTotals = {
	completions: 0,
	passes: 0,
	yards: 0,
	firsts: 0,
	sacks: 0,
	interceptions: 0,
};
let totals = { ...blankTotals };
const history: [number, number, number][] = [];
for (const [i, item] of book.entries())
	(get("calls") as HTMLSelectElement).add(new Option(item.name, String(i)));
for (const [i, name] of coverages.entries())
	(get("looks") as HTMLSelectElement).add(new Option(name, String(i)));
function save() {
	try {
		localStorage.setItem(
			"pocket-settings",
			JSON.stringify([input("sense").value, input("shadows").checked, sound]),
		);
	} catch {}
}
try {
	const saved = JSON.parse(localStorage.getItem("pocket-settings") || "null");
	if (saved) {
		input("sense").value = saved[0];
		input("shadows").checked = saved[1];
		sound = saved[2];
	}
} catch {}
get("setup").onclick = () => settings.showModal();
input("sense").oninput = () => {
	get("percent").textContent = `${input("sense").value}%`;
};
get("percent").textContent = `${input("sense").value}%`;
settings.onclose = save;
function drawFrame(
	time: number,
	y: number,
	x: number,
	end?: Ending,
	wide = false,
) {
	draw(play, time, y, x, end, wide, input("shadows").checked);
}
function report() {
	stats.hidden = false;
	stats.innerHTML = [
		["Comp / Att", `${totals.completions}/${totals.passes}`],
		["Net yards", totals.yards],
		["1st downs", totals.firsts],
		["Sacks", totals.sacks],
		["Picks", totals.interceptions],
	]
		.map(([name, value]) => `<div><span>${value}</span>${name}</div>`)
		.join("");
}

function huddle() {
	get("situation").textContent = situation(play);
	get("concept").textContent = `${play.formation} / ${play.concept.name}`;
	get("read").textContent =
		`H / Run ${play.runSide < 0 ? "left" : "right"} · Read #${play.runSide < 0 ? 54 : 58}`;
	get("routes").innerHTML = routes(play);
}
function routes(p: typeof play) {
	return p.paths
		.map((path, i) => {
			const points = path.map(([, x, z]) => [110 + x * 4, 113 - z * 2.6]);
			const last = points.at(-1) as number[];
			return `<polyline points="${points.join(" ")}" fill="none" stroke="#bffc41" stroke-width="2.3"/><circle cx="${last[0]}" cy="${last[1]}" r="3.5" fill="#bffc41"/><text font-size="16" text-anchor="middle" x="${points[0][0]}" y="${points[0][1] + 16}" fill="white">${i + 1}</text>`;
		})
		.join("");
}
function scoreBar(wait = 0, live = 0, pre = false) {
	if (!match) return;
	const remaining = Math.max(0, Math.ceil(playLimit - wait));
	const time = match.time - (match.running ? wait : 0) - live;
	const labels: Record<string, string> = {
		us: String(match.us),
		them: String(match.them),
		period: period(match),
		time: match.quarter > 4 ? "" : clockText(time),
		count: match.over
			? "FT"
			: pre
				? `PLAY ${remaining}`
				: `TO ${match.timeouts}`,
	};
	for (const [id, text] of Object.entries(labels))
		if (get(id).textContent !== text) get(id).textContent = text;
	get("time").classList.toggle(
		"urgent",
		!match.over && match.quarter <= 4 && time <= 15,
	);
	get("count").classList.toggle("urgent", pre && remaining <= 5);
	if (pre && remaining <= 5 && remaining !== warning) {
		warning = remaining;
		soundFX("snap");
	}
}
function waitSeconds() {
	return spent + (performance.now() - callStart) / 1000;
}
function clockExpired(wait: number) {
	if (!match || (wait < playLimit && (!match.running || wait < match.time)))
		return false;
	preSnap(match, wait);
	calling = false;
	phase = "review";
	ending = undefined;
	playbook.hidden = true;
	overlay(
		"Game clock",
		match.over
			? verdict()
			: match.notes[0].startsWith("Delay")
				? "Delay of game"
				: "Quarter break",
		`${match.notes.join(" · ")}\n${match.over ? "" : situation(match.spot)}`,
		match.over ? "Play again" : "Call play",
	);
	report();
	watch.hidden = true;
	scoreBar();
	if (document.pointerLockElement === canvas) document.exitPointerLock();
	return true;
}
function verdict() {
	return !match || match.us === match.them
		? "Final"
		: match.us > match.them
			? "Victory"
			: "Defeat";
}
function callTick() {
	if (!calling) return;
	const time = waitSeconds();
	if (clockExpired(time)) return;
	scoreBar(time, 0, true);
	frame = requestAnimationFrame(callTick);
}
function choose(i: number) {
	if (!calling || clockExpired(waitSeconds())) return;
	selected = i;
	capture();
}
function choosePlay() {
	if (!match) return;
	menu.hidden = game.hidden = true;
	playbook.hidden = false;
	scores.hidden = false;
	calling = true;
	spent = warning = 0;
	callStart = performance.now();
	mirror = Math.random() < 0.5;
	get("fieldSpot").textContent =
		situation(match.spot) +
		"\n" +
		(match.spot.down === 4
			? "Fourth down · Must convert"
			: match.running
				? "Clock running"
				: "Clock stopped");
	get("news").textContent =
		match.notes.join("  /  ") ||
		"Four quarters · No kicks · 7 points per touchdown";
	const cards = get("cards");
	cards.replaceChildren();
	for (const [i] of book.entries()) {
		const option = callPlay(() => (mirror ? 0.2 : 0.7), undefined, i);
		const card = document.createElement("button");
		card.className = "choice";
		card.innerHTML = `<div class="row"><strong>${option.concept.name}</strong><kbd>${i + 1}</kbd></div><svg viewBox="0 0 220 126">${routes(option)}</svg><div class="row"><small>${option.formation}</small><small>H · ${mirror ? "Left" : "Right"}</small></div>`;
		card.onclick = () => choose(i);
		cards.append(card);
	}
	updateTimeout();
	callTick();
}
function updateTimeout() {
	if (!match) return;
	const button = get("timeout") as HTMLButtonElement;
	button.disabled = !match.timeouts;
	button.textContent = `T · Timeout (${match.timeouts})`;
}
function timeout() {
	const wait = waitSeconds();
	if (!match?.timeouts || clockExpired(wait)) return;
	preSnap(match, wait);
	match.running = false;
	match.timeouts--;
	spent = warning = 0;
	callStart = performance.now();
	get("fieldSpot").textContent =
		`${situation(match.spot)}\nTimeout · Clock stopped`;
	get("news").textContent = "Timeout · Play clock reset";
	updateTimeout();
}
get("timeout").onclick = timeout;
get("quitCall").onclick = () => home.click();
full.onclick = () => {
	match = newGame();
	driving = false;
	phase = "menu";
	enable(sound);
	choosePlay();
};
function audioLabel() {
	get("sound").setAttribute("aria-pressed", String(sound));
	(get("sound").lastElementChild as HTMLElement).textContent = sound
		? "Sound on"
		: "Sound off";
	get("wave").setAttribute(
		"d",
		sound ? "M16 8Q20 12 16 16M19 4Q27 12 19 20" : "M16 9L22 15M22 9L16 15",
	);
}
audioLabel();
get("sound").onclick = () => {
	sound = !sound;
	enable(sound);
	audioLabel();
	save();
};
let draw: ReturnType<typeof createField>;
try {
	draw = createField(canvas, Array.from(game.querySelectorAll("b")));
	draw(play, 0, 0, 0);
} catch {
	get("error").textContent = "Enable WebGL 2 and reload to train.";
	start.hidden = drive.hidden = full.hidden = true;
}

function overlay(
	label: string,
	heading: string,
	details: string,
	button: string,
) {
	cancelAnimationFrame(frame);
	game.hidden = true;
	menu.hidden = false;
	menu.className = "review";
	drive.hidden = full.hidden = true;
	home.hidden = false;
	watch.hidden = phase !== "review";
	stats.hidden = phase !== "review";
	get("kicker").textContent = label;
	title.textContent = heading;
	get("info").textContent = details;
	(start.firstChild as Text).textContent = button;
}
function finish(end: Ending) {
	phase = "review";
	const state = advance(play, end);
	if (match) {
		scorePlay(match, play, end);
		scoreBar();
	}
	if (driving) {
		series = state.next;
		final = state.final;
	}
	totals.yards += state.gain;
	if (end.target) totals.passes++;
	if (end.result === "Completion") totals.completions++;
	if (end.result === "Sack") totals.sacks++;
	if (end.result === "Interception") totals.interceptions++;
	if (state.first && state.final !== "Touchdown") totals.firsts++;

	const run = end.result === "Handoff",
		sack = end.result === "Sack";
	const action = run ? "Run" : sack ? "Sack" : `Receiver ${end.target}`;
	const heading = run ? `Run · ${end.gain} yd` : end.result;
	const pressure = play.blitz
		? "Linebacker blitz"
		: ["Left tackle", "Left guard", "Right guard", "Right tackle"][play.weak] +
			" beaten";
	const timing =
		(run ? "Handoff" : sack ? "Time to sack" : "Time to throw") +
		" · " +
		end.t.toFixed(2) +
		" s";
	const read = run
		? ""
		: "    /    Open at " +
			(sack ? "sack" : "release") +
			" · " +
			(end.open.join(", ") || "None");
	const outcome = driving ? final || `Next · ${situation(series)}` : action;
	if (!match)
		overlay(
			`${driving ? "Play" : "Rep"} ${rep}   /   ${outcome}`,
			final === "Touchdown" ? "Touchdown" : heading,
			`${play.concept.name}  /  ${coverages[play.scheme]}  /  ${sack ? pressure : driving ? action : situation(play)}
${timing}${read}
${summary(play, end)}`,
			final ? "New Drive" : driving ? "Next Down" : "Next Rep",
		);
	if (match) {
		const next = match.over ? verdict() : situation(match.spot);
		const last = state.final || heading;
		const info = [
			`${play.concept.name} / ${coverages[play.scheme]} / ${action}`,
			timing + read,
			summary(play, end),
			match.notes.join(" · "),
		].filter(Boolean);
		overlay(
			`Play ${rep}   /   ${match.over ? last : next}`,
			match.over ? verdict() : last,
			info.join("\n"),
			match.over ? "Play again" : "Call play",
		);
	}
	report();
	document.exitPointerLock();
}
function render() {
	const t = phase === "live" ? (performance.now() - snap) / 1000 : 0;
	if (match) {
		if (phase === "ready" && clockExpired(waitSeconds())) return;
		scoreBar(
			phase === "ready" ? waitSeconds() : 0,
			ending ? Math.min(t, liveSeconds(ending)) : t,
			phase === "ready",
		);
	}
	if (phase === "live" && t < secured) {
		const f = Math.min(t / 0.26, 1);
		const center = 1 - f * f * (3 - 2 * f);
		yaw = preYaw * center;
		pitch = prePitch * center;
	}
	if (!ending && t >= play.deadline) {
		ending = resolve(play, t);
		soundFX("hit");
	}
	get("give").classList.toggle(
		"available",
		phase === "live" && !ending && t >= secured && t <= runWindow,
	);
	get("give").classList.toggle(
		"expired",
		phase === "live" && (!!ending || t > runWindow),
	);
	const state =
		ending?.result === "Handoff"
			? "Handoff"
			: ending
				? ending.target
					? t >= ending.arrival
						? ending.runout && t > ending.arrival + 0.38
							? "After catch"
							: "At the catch point"
						: "Pass in flight"
					: "Contact"
				: phase === "ready"
					? "Pre-snap"
					: t < secured
						? "Snap"
						: "Live";
	const status = match
		? `${situation(play)}  /  ${state}`
		: `${driving ? "Down" : "Rep"} ${driving ? play.down : rep}  /  ${state}`;
	if (get("status").textContent !== status) get("status").textContent = status;
	if (phase === "live") {
		const prev = history.at(-1)?.[0] || 0;
		if (prev < secured && t >= secured) soundFX("catch");
		if (ending) {
			const crossed = (at: number) => prev < at && t >= at;
			if (ending.target && crossed(ending.arrival)) {
				soundFX("catch");
				if (ending.result === "Interception") react("pick");
				else if (ending.result !== "Completion") react("stop");
				else if (ending.runout)
					react(ending.airYards >= play.yards ? "first" : "catch");
			}
			if (crossed(liveSeconds(ending))) {
				if (ending.result === "Handoff" || ending.result === "Completion") {
					if (play.yardLine + ending.gain >= 100) react("touchdown");
					else {
						soundFX("hit");
						if (
							ending.result === "Handoff" ||
							(ending.airYards < play.yards && ending.gain >= play.yards)
						)
							react(ending.gain >= play.yards ? "first" : "stop");
					}
				} else if (ending.result === "Sack") react("stop");
			}
		}
		history.push([t, yaw, pitch]);
	}
	drawFrame(t, yaw, pitch, ending);
	if (ending && t >= ending.t + ending.duration) return finish(ending);
	frame = requestAnimationFrame(render);
}
start.onclick = () => {
	if (match && phase === "review") {
		if (match.over) {
			rep = 0;
			totals = { ...blankTotals };
			match = newGame();
		}
		choosePlay();
	} else capture();
};
function capture() {
	get("error").textContent = "";
	canvas.requestPointerLock()?.catch(lockError);
	enable(sound);
}
drive.onclick = () => {
	driving = true;
	start.click();
};
home.onclick = () => {
	cancelAnimationFrame(frame);
	match = undefined;
	calling = false;
	full.hidden = false;
	playbook.hidden = scores.hidden = true;
	menu.hidden = false;
	phase = "menu";
	driving = false;
	rep = 0;
	final = "";
	series = kickoff;
	totals = { ...blankTotals };
	menu.className = "";
	home.hidden = watch.hidden = stats.hidden = true;
	drive.hidden = false;
	get("kicker").textContent = "Quarterback trainer";
	title.innerHTML = "Pocket<br><span>Read</span>";
	get("info").textContent = "Scan the field. Read the defense. Make the throw.";
	(start.firstChild as Text).textContent = "Training";
	enable(false);
};
function lockError(reason: unknown) {
	if (calling) {
		get("news").textContent =
			"Mouse capture blocked. Wait a moment and click your play again.";
		return;
	}
	if (reason instanceof Error && reason.name === "NotAllowedError") {
		get("error").textContent =
			"Mouse capture paused by the browser. Wait a moment and click again.";
		return;
	}
	get("error").textContent = "Mouse capture blocked. Click again to retry.";
}
document.addEventListener("pointerlockerror", (e) => {
	if (!get("error").textContent) lockError(e);
});
document.addEventListener("pointerlockchange", () => {
	if (document.pointerLockElement === canvas) {
		if (calling) {
			cancelAnimationFrame(frame);
			calling = false;
			playbook.hidden = true;
		} else if (match) callStart = performance.now();
		if (phase === "menu" || phase === "review") {
			if (final) {
				rep = 0;
				series = kickoff;
				final = "";
				totals = { ...blankTotals };
			}
			play = callPlay(
				Math.random,
				rep ? play.concept : undefined,
				match ? selected : driving ? -1 : Number(input("calls").value),
				driving || match ? -1 : Number(input("looks").value),
				match ? mirror : undefined,
			);
			if (driving) Object.assign(play, series);
			if (match) Object.assign(play, match.spot);
			history.length = 0;
			ending = undefined;
			huddle();
			phase = "ready";
			rep++;
			yaw = 0;
			pitch = 0;
			elapsed = 0;
		}
		snap = performance.now() - elapsed;
		menu.hidden = true;
		game.hidden = false;
		get("status").textContent =
			`Rep ${rep}  /  ${phase === "ready" ? "Pre-snap" : "Live"}`;
		board.hidden = prompt.hidden = phase === "live";
		prompt.textContent = match?.timeouts
			? "Space  /  Snap     ·     T  /  Timeout"
			: "Space  /  Snap ball";
		render();
	} else if (phase === "ready" || phase === "live") {
		if (match && phase === "ready") spent = waitSeconds();
		elapsed = phase === "live" ? performance.now() - snap : 0;
		overlay(
			match ? situation(play) : `Rep ${rep}`,
			"Paused",
			"Click resume to recapture the mouse.",
			"Resume",
		);
	}
});
document.addEventListener("mousemove", (e) => {
	if (
		document.pointerLockElement !== canvas ||
		ending ||
		(phase === "live" && performance.now() - snap < secured * 1000)
	)
		return;
	yaw = Math.max(
		-1.52,
		Math.min(1.52, yaw - e.movementX * 0.000024 * Number(input("sense").value)),
	);
	pitch = Math.max(
		-0.55,
		Math.min(
			0.42,
			pitch - e.movementY * 0.000024 * Number(input("sense").value),
		),
	);
});
document.addEventListener("keydown", (e) => {
	if (!film.hidden && e.code === "Escape") {
		get("closeFilm").click();
		return;
	}
	if (e.repeat) return;
	if (calling) {
		if (e.code === "KeyT") timeout();
		if (/^[1-8]$/.test(e.key)) choose(Number(e.key) - 1);
		return;
	}
	if (document.pointerLockElement !== canvas) return;
	if (match && phase === "ready" && e.code === "KeyT") timeout();
	if (e.code === "Escape") return document.exitPointerLock();
	if (phase === "ready" && e.code === "Space") {
		e.preventDefault();
		if (match) {
			const wait = waitSeconds();
			if (clockExpired(wait)) return;
			preSnap(match, wait);
			match.running = false;
		}
		snap = performance.now();
		phase = "live";
		preYaw = yaw;
		prePitch = pitch;
		board.hidden = true;
		soundFX("snap");
		react("snap");
		prompt.hidden = true;
	} else if (phase === "live" && !ending && e.code === "KeyH") {
		ending = handoff(play, (performance.now() - snap) / 1000);
		if (ending) soundFX("hit");
	} else if (phase === "live" && ["1", "2", "3"].includes(e.key)) {
		const t = (performance.now() - snap) / 1000;
		if (!ending && t >= secured) {
			ending = resolve(play, t, Number(e.key) as Target);
			soundFX("throw");
			react("pass");
		}
	}
});
window.addEventListener("blur", () => {
	if (document.pointerLockElement === canvas) document.exitPointerLock();
});

// Re-sample the original clock and head turns. Playback never re-scores a rep.
let speed = 0.5,
	wide = true,
	playing = true,
	last = 0;
function filmFrame() {
	if (!ending) return;
	const t = Number(scrub.value);
	const sample = history.findIndex((row) => row[0] >= t);
	const [time, toY, toX] = history[sample] ?? [t, yaw, pitch];
	const [before, fromY, fromX] = history[sample - 1] ?? [0, 0, 0];
	const alpha = time > before ? (t - before) / (time - before) : 1;
	const y = fromY + (toY - fromY) * alpha,
		x = fromX + (toX - fromX) * alpha;
	drawFrame(t, y, x, t >= ending.t ? ending : undefined, wide);
	get("timestamp").textContent = `${t.toFixed(2)} s`;
	get("playback").textContent = playing ? "Pause" : "Play";
	get("view").textContent = wide ? "QB view" : "Overhead";
}
function tickFilm(now: number) {
	if (playing) {
		scrub.value = String(Number(scrub.value) + ((now - last) * speed) / 1000);
		if (Number(scrub.value) >= Number(scrub.max) - 0.001) playing = false;
		filmFrame();
	}
	last = now;
	frame = requestAnimationFrame(tickFilm);
}
watch.onclick = () => {
	if (!ending) return;
	board.hidden = prompt.hidden = menu.hidden = true;
	game.hidden = film.hidden = false;
	get("filmTitle").textContent =
		play.concept.name +
		"   /   " +
		coverages[play.scheme] +
		"   /   " +
		ending.result;
	scrub.max = (ending.t + ending.duration).toFixed(3);
	scrub.value = "0";
	playing = wide = true;
	last = performance.now();
	filmFrame();
	frame = requestAnimationFrame(tickFilm);
};
scrub.oninput = () => {
	playing = false;
	filmFrame();
};
get("playback").onclick = () => {
	if (Number(scrub.value) >= Number(scrub.max) - 0.001) scrub.value = "0";
	playing = !playing;
	filmFrame();
};
get("release").onclick = () => {
	if (ending) scrub.value = String(ending.t);
	playing = false;
	filmFrame();
};
get("view").onclick = () => {
	wide = !wide;
	filmFrame();
};
get("speed").onclick = () => {
	speed = speed === 0.5 ? 1 : speed === 1 ? 0.25 : 0.5;
	get("speed").textContent = `${speed}×`;
};
get("closeFilm").onclick = () => {
	cancelAnimationFrame(frame);
	film.hidden = game.hidden = true;
	menu.hidden = false;
	if (ending) drawFrame(ending.t + ending.duration, yaw, pitch, ending);
};
