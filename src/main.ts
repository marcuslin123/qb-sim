import "./style.css";
import { advance, kickoff, situation, summary } from "./drive";
import { enable, soundFX } from "./audio";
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
	const diagram = get("routes");
	diagram.innerHTML = play.paths
		.map((path, i) => {
			const points = path.map(([, x, z]) => [110 + x * 4, 113 - z * 2.6]);
			return (
				'<polyline points="' +
				points.join(" ") +
				'" fill="none" stroke="#bffc41" stroke-width="2.3" marker-end="url(#arrow)"/><text text-anchor="middle" x="' +
				points[0][0] +
				'" y="' +
				(points[0][1] + 16) +
				'" fill="white">' +
				(i + 1) +
				"</text>"
			);
		})
		.join("");
}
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
	start.hidden = drive.hidden = true;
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
	drive.hidden = true;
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
	soundFX(state.first || end.result === "Completion" ? "score" : "whistle");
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
	overlay(
		`${driving ? "Play" : "Rep"} ${rep}   /   ${outcome}`,
		final === "Touchdown" ? "Touchdown" : heading,
		`${play.concept.name}  /  ${coverages[play.scheme]}  /  ${sack ? pressure : driving ? action : situation(play)}
${timing}${read}
${summary(play, end)}`,
		final ? "New Drive" : driving ? "Next Down" : "Next Rep",
	);
	report();
	document.exitPointerLock();
}
function render() {
	const t = phase === "live" ? (performance.now() - snap) / 1000 : 0;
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
						? "At the catch point"
						: "Pass in flight"
					: "Contact"
				: phase === "ready"
					? "Pre-snap"
					: t < secured
						? "Snap"
						: "Live";
	const status = `${driving ? "Down" : "Rep"} ${driving ? play.down : rep}  /  ${state}`;
	if (get("status").textContent !== status) get("status").textContent = status;
	if (phase === "live") {
		const prev = history.at(-1)?.[0] || 0;
		if (prev < secured && t >= secured) soundFX("catch");
		if (ending?.target && prev < ending.arrival && t >= ending.arrival)
			soundFX("catch");
		if (
			ending?.result === "Handoff" &&
			prev < ending.t + ending.contact &&
			t >= ending.t + ending.contact
		)
			soundFX("hit");
		history.push([t, yaw, pitch]);
	}
	drawFrame(t, yaw, pitch, ending);
	if (ending && t >= ending.t + ending.duration) return finish(ending);
	frame = requestAnimationFrame(render);
}
start.onclick = () => {
	get("error").textContent = "";
	canvas.requestPointerLock()?.catch(lockError);
	enable(sound);
};
drive.onclick = () => {
	driving = true;
	start.click();
};
home.onclick = () => {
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
	(start.firstChild as Text).textContent = "Start Training";
	enable(false);
};
function lockError(reason: unknown) {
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
				driving ? -1 : Number(input("calls").value),
				driving ? -1 : Number(input("looks").value),
			);
			if (driving) Object.assign(play, series);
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
		prompt.textContent = "Space  /  Snap ball";
		render();
	} else if (phase === "ready" || phase === "live") {
		elapsed = phase === "live" ? performance.now() - snap : 0;
		overlay(
			`Rep ${rep}`,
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
	if (e.repeat || document.pointerLockElement !== canvas) return;
	if (e.code === "Escape") return document.exitPointerLock();
	if (phase === "ready" && e.code === "Space") {
		e.preventDefault();
		snap = performance.now();
		phase = "live";
		preYaw = yaw;
		prePitch = pitch;
		board.hidden = true;
		soundFX("snap");
		prompt.hidden = true;
	} else if (phase === "live" && !ending && e.code === "KeyH") {
		ending = handoff(play, (performance.now() - snap) / 1000);
		if (ending) soundFX("hit");
	} else if (phase === "live" && ["1", "2", "3"].includes(e.key)) {
		const t = (performance.now() - snap) / 1000;
		if (!ending && t >= secured) {
			ending = resolve(play, t, Number(e.key) as Target);
			soundFX("throw");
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
