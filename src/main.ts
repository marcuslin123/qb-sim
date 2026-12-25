import {
	loadCareer,
	storeCareer,
	stages,
	opponents,
	rating,
	seasonResult,
	clutch,
	challenges,
	challengeEnd,
} from "./career";
import {
	opening,
	period,
	preSnap,
	playLimit,
	scorePlay,
	clockText,
	liveSeconds,
	type Match,
} from "./match";
import "./style.css";
import "./theme.css";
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
	pocket,
	stepPocket,
	throwType,
	scramble,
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

	passYards: 0,
	td: 0,
	longest: 0,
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
get("details").onclick = () => {
	clearTimeout(autoNext);
	menu.classList.remove("broadcast");
	get("ticker").hidden = true;
};
input("sense").oninput = () => {
	get("percent").textContent = `${input("sense").value}%`;
};
get("percent").textContent = `${input("sense").value}%`;

function drawFrame(
	time: number,
	y: number,
	x: number,
	end?: Ending,
	wide = false,
	highlight = false,
) {
	draw(play, time, y, x, end, wide, input("shadows").checked, highlight);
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
			return `<polyline points="${points.join(" ")}" fill="none" stroke="#50dcff" stroke-width="2.3"/><circle cx="${last[0]}" cy="${last[1]}" r="3.5" fill="#50dcff"/><text font-size="16" text-anchor="middle" x="${points[0][0]}" y="${points[0][1] + 16}" fill="white">${i + 1}</text>`;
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
	if (match.over) saveFinish(match);
	ticker(match);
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
		match.over ? (season ? "Season" : "Play again") : "Call play",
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
	get("ticker").hidden = true;
	selected = i;
	capture();
}
function choosePlay() {
	clearTimeout(autoNext);
	get("ticker").hidden = true;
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
		(match.drives.length
			? opponentName +
				" · Tends toward " +
				["Pressure defense", "Man coverage", "Zone defense"][
					opponents.indexOf(opponentName) % 3
				]
			: match.notes.join("  /  ")) ||
		"Visitors receive first · Four quarters · 7 per touchdown";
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
const career = loadCareer(),
	hub = get("hub") as HTMLDialogElement;
const select = (id: string) => get(id) as HTMLSelectElement;
let season = false,
	challenge = -1,
	opponentName = "Storm",
	tickerTimer = 0,
	autoNext = 0;
const passing = select("passing");
try {
	passing.selectedIndex = Number(localStorage.getItem("qb-classic")) || 0;
} catch {}
select("level").selectedIndex = career.level;
select("kit").selectedIndex = career.kit;
function refresh() {
	get("career").textContent =
		`${career.wins} W    /    ${career.games - career.wins} L     ·     ${career.td} TD     ·     ${rating(career)}  Rating`;
	const kits = select("kit").options;
	kits[1].disabled = career.wins < 1;
	kits[2].disabled = !career.stars.some(Boolean);
	kits[1].text = kits[1].disabled ? "Midnight · Win a game" : "Midnight";
	kits[2].text = kits[2].disabled ? "Violet · Win a challenge" : "Violet";
}
refresh();
settings.onclose = () => {
	career.level = select("level").selectedIndex;
	career.kit = select("kit").selectedIndex;
	try {
		localStorage.setItem("qb-classic", String(passing.selectedIndex));
	} catch {}
	storeCareer(career);
	save();
};
function show(title: string, content: string) {
	get("heading").textContent = title;
	get("options").innerHTML = content;
	hub.showModal();
}
get("dismiss").onclick = () => hub.close();
get("record").onclick = () => {
	const c = career;
	const rows = [
		["Record", `${c.wins} W / ${c.games - c.wins} L`],
		["Passer rating", rating(c)],
		["Completions", `${c.complete} / ${c.passes}`],
		["Passing yards", c.yards],
		["Touchdowns / Picks", `${c.td} / ${c.picks}`],
		["Longest completion", `${c.longest} yd`],
		["Championships", c.titles],
		["Clutch stars", `${c.stars.reduce((a, b) => a + b, 0)} / 21`],
	];
	show(
		"Career",
		rows
			.map(
				([name, value]) =>
					`<div class="metric">${name}<span>${value}</span></div>`,
			)
			.join("") +
			"<p>Completed games and seasons on this device. Practice and challenges are separate.</p>",
	);
};
get("clutch").onclick = () => {
	show(
		"Clutch mode",
		challenges
			.map(
				([name, detail], i) =>
					`<button><div>${name}<small>${detail}</small></div><span>${"★".repeat(career.stars[i])}${"☆".repeat(3 - career.stars[i])}</span></button>`,
			)
			.join("") +
			"<p>Win for one star. Avoid sacks and interceptions for the other two. Single-drive challenges end on a turnover.</p>",
	);
	get("options")
		.querySelectorAll("button")
		.forEach((button, i) => {
			button.onclick = () => begin(false, i);
		});
};
get("season").onclick = () => {
	show(
		`Season · ${career.seasonWins} wins`,
		`<p>${career.last ? `${career.last} · ` : ""}Win at least two of four games to qualify. Then survive the semifinal and championship.</p>` +
			opponents
				.map(
					(name, i) =>
						`<div class="metric">${stages[i]}<span>${i === career.week ? "▶ " : ""}${name}</span></div>`,
				)
				.join("") +
			'<button id="week">Play ' +
			stages[career.week] +
			" <span>→</span></button>",
	);
	get("week").onclick = () => begin(true);
};
function ticker(m: Match) {
	clearTimeout(tickerTimer);
	const el = get("ticker"),
		d = m.drives.at(-1);
	el.hidden = true;
	if (!d) return;
	get("them").dataset.before = String(m.them - d.points);
	get("driveTeam").textContent = `${opponentName} · Opponent possession`;
	const result = d.points
		? "Touchdown  +7"
		: d.seconds && !m.time && m.quarter <= 4
			? "Time expired"
			: "Defense holds";
	const bar = get("advance");
	bar.style.marginLeft = `${d.start}%`;
	bar.style.width = `${d.finish - d.start}%`;
	get("driveInfo").textContent =
		`${d.start > 50 ? `Opp ${100 - d.start}` : `Own ${d.start}`}  →  ${d.finish === 100 ? "End zone" : d.finish > 50 ? `Opp ${100 - d.finish}` : `Own ${d.finish}`}   /   ${d.finish - d.start} yd   ·   ${d.seconds ? clockText(d.seconds) : "OT"}`;
	el.hidden = false;
	get("driveResult").textContent = "Drive in progress";
	const detail = get("driveInfo").textContent;
	get("driveInfo").textContent = `Starting at ${detail.split("  →")[0]}`;
	tickerTimer = window.setTimeout(() => {
		if (el.hidden) return;
		get("driveResult").textContent = result;
		get("driveInfo").textContent = detail;
		if (d.points) react("pick");
		tickerTimer = window.setTimeout(() => {
			el.hidden = true;
		}, 2100);
	}, 1050);
}
function begin(isSeason = false, index = -1) {
	hub.close();
	season = isSeason;
	challenge = index;
	rep = 0;
	totals = { ...blankTotals };
	driving = false;
	final = "";
	const team = isSeason
		? career.week
		: Math.floor(Math.random() * opponents.length);
	opponentName = opponents[team];
	get("rival").textContent = opponentName.split(" ").at(-1) ?? "Away";
	match = index < 0 ? opening(career.level) : clutch(index, career.level);
	phase = "menu";
	enable(sound);
	choosePlay();
	ticker(match);
}
full.onclick = () => begin();
function saveFinish(m: Match) {
	const win = m.us > m.them;
	if (challenge >= 0) {
		const stars = win
			? 1 + Number(!totals.sacks) + Number(!totals.interceptions)
			: 0;
		career.stars[challenge] = Math.max(stars, career.stars[challenge]);
		m.notes.push(`${challenges[challenge][0]} · ${stars} / 3 stars`);
	} else {
		career.games++;
		career.wins += Number(win);
		career.passes += totals.passes;
		career.complete += totals.completions;
		career.picks += totals.interceptions;
		career.td += totals.td;
		career.yards += totals.passYards;
		career.longest = Math.max(career.longest, totals.longest);
		if (season) m.notes.push(seasonResult(career, win));
	}
	storeCareer(career);
	refresh();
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
		if (challenge >= 0)
			challengeEnd(
				match,
				challenge,
				challenge === 6 && end.result !== "Completion",
			);
		ticker(match);
		scoreBar();
	}
	if (driving) {
		series = state.next;
		final = state.final;
	}
	totals.yards += state.gain;
	if (end.target) totals.passes++;
	if (end.result === "Completion") {
		totals.completions++;
		totals.passYards += state.gain;
		totals.longest = Math.max(totals.longest, state.gain);
		if (state.final === "Touchdown") totals.td++;
	}

	if (end.result === "Sack") totals.sacks++;
	if (end.result === "Interception") totals.interceptions++;
	if (state.first && state.final !== "Touchdown") totals.firsts++;

	const run = end.result === "Handoff" || end.result === "Scramble",
		sack = end.result === "Sack";
	const action = run
		? end.result
		: sack
			? "Sack"
			: end.style === "Away"
				? "Throwaway"
				: `${end.style} · Receiver ${end.target}`;
	const heading = run
		? `Run · ${end.gain} yd`
		: end.target && end.style === "Away"
			? "Throwaway"
			: end.result;
	const pressure = play.blitz
		? "Linebacker blitz"
		: ["Left tackle", "Left guard", "Right guard", "Right tackle"][play.weak] +
			" beaten";
	const timing =
		(run ? end.result : sack ? "Time to sack" : "Time to throw") +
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
		if (match.over) saveFinish(match);
		const next = match.over ? verdict() : situation(match.spot);
		const last =
			state.final ||
			(end.result === "Completion" ? `Complete · ${state.gain} yd` : heading);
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
			match.over ? (season ? "Season" : "Play again") : "Call play",
		);
		if (
			!match.over &&
			match.notes.some((note) => note.startsWith("Halftime"))
		) {
			title.textContent = "Halftime";
			get("kicker").textContent = `${last} · You receive`;
		} else if (!match.over) {
			menu.classList.add("broadcast");
			if (state.first && !state.final)
				get("kicker").textContent = `First down  ·  ${next}`;
			if (end.result === "Completion" && state.final !== "Touchdown")
				get("kicker").textContent += `  /  ${state.gain - end.airYards} YAC`;
			if (!state.final && !match.drives.length && !match.notes.length) {
				autoNext = window.setTimeout(() => {
					if (
						phase === "review" &&
						film.hidden &&
						!settings.open &&
						!calling &&
						match
					)
						choosePlay();
				}, 3100);
			}
		}
	}
	report();
	document.exitPointerLock();
	if (
		match &&
		!match.over &&
		state.final === "Touchdown" &&
		end.result === "Completion" &&
		end.gain >= 30
	) {
		// Run a short sideline highlight behind the skip and replay controls.
		const begin = performance.now();
		const highlight = () => {
			if (
				!menu.classList.contains("broadcast") ||
				menu.hidden ||
				calling ||
				!film.hidden
			)
				return;
			const at =
				liveSeconds(end) - 1.55 + (performance.now() - begin) * 0.00065;
			drawFrame(
				Math.min(at, liveSeconds(end) + 0.75),
				yaw,
				pitch,
				end,
				false,
				true,
			);
			if (at < liveSeconds(end) + 0.75)
				frame = requestAnimationFrame(highlight);
		};
		frame = requestAnimationFrame(highlight);
	}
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
	if (phase === "live" && !ending) move(t);
	if (!ending && t >= play.deadline) {
		charge = undefined;
		ending = resolve(play, t);
		soundFX("hit");
	}
	get("give").classList.toggle(
		"available",
		phase === "live" &&
			!ending &&
			t >= secured &&
			t <= runWindow &&
			Math.hypot(...pocket(play, t)) < 1,
	);
	get("give").classList.toggle(
		"expired",
		phase === "live" && (!!ending || t > runWindow),
	);
	const state =
		ending?.result === "Handoff" || ending?.result === "Scramble"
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
	const status = charge
		? `Release ${charge.key} · ${throwType(t - charge.t, charge.high)}`
		: match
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
				if (
					ending.result === "Handoff" ||
					ending.result === "Scramble" ||
					ending.result === "Completion"
				) {
					if (play.yardLine + ending.gain >= 100) react("touchdown");
					else {
						soundFX("hit");
						if (
							ending.result === "Handoff" ||
							ending.result === "Scramble" ||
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
			if (season) {
				home.click();
				get("season").click();
			} else begin(false, challenge);
			return;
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
	clearTimeout(autoNext);
	get("ticker").hidden = true;
	season = false;
	challenge = -1;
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
	get("kicker").textContent = "First-person football";
	title.innerHTML = "QB <span>SIM</span>";
	get("info").textContent = "Read the defense. Own the pocket.";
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
			play.kit = career.kit;
			if (match) {
				Object.assign(play, match.spot);
				play.level = match.level;
				play.venue = opponents.indexOf(opponentName) % 3;
				play.score = `BOLTS   ${match.us}     /     ${get("rival").textContent?.toUpperCase()}   ${match.them}`;
				const repeat =
					match.repeats >= 2 && match.lastCall === play.concept.name;
				if (match.level) {
					play.disguise = Math.random() < 0.23 * match.level;
					const profile = opponents.indexOf(opponentName) % 3;
					if (profile === 1 && Math.random() < 0.35) {
						play.scheme = 0;
						play.blitz = false;
					}
					if (
						repeat ||
						((play.down >= 3 || profile === 0) &&
							Math.random() < 0.18 * match.level)
					) {
						play.scheme = 3;
						play.blitz = true;
						play.deadline = 2.4 + Math.random() * 0.55;
					} else if (profile === 2 && Math.random() < 0.28 && !play.blitz)
						play.scheme = 2;
					if (match.streak >= 2) {
						if (match.favorite === 4) play.fill = true;
						else play.bracket = match.favorite;
					}
				}
				play.deadline += 0.22 * (1 - match.level);
			}
			held.clear();
			charge = undefined;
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
		held.clear();
		charge = undefined;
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
const held = new Set<string>();
let charge: { key: Target; t: number; high: boolean } | undefined;
function move(t: number) {
	const x = Number(held.has("KeyD")) - Number(held.has("KeyA"));
	const z = Number(held.has("KeyW")) - Number(held.has("KeyS"));
	let time = Math.max(secured, play.qb[play.qb.length - 1][0]);
	while (time < Math.min(t, play.deadline)) {
		time = Math.min(t, play.deadline, time + 1 / 60);
		stepPocket(play, time, x, z, yaw);
		if (pocket(play, time)[1] >= 5 && time < play.deadline) {
			ending = scramble(play, time);
			charge = undefined;
			return;
		}
	}
}
function release(t: number, away = false) {
	const button = charge;
	charge = undefined;
	if (ending || phase !== "live" || t < secured || (!button && !away)) return;
	move(t);
	if (ending) return;
	const style = away
		? "Away"
		: passing.selectedIndex
			? "Touch"
			: throwType(t - (button?.t ?? t), !!button?.high);
	const lead = Number(held.has("ArrowRight")) - Number(held.has("ArrowLeft"));
	ending = resolve(play, t, button?.key ?? 2, style, lead);
	soundFX("throw");
	react("pass");
}
document.addEventListener("keyup", (e) => {
	const t = (performance.now() - snap) / 1000;
	if (phase === "live" && !ending && held.has(e.code)) move(t);
	held.delete(e.code);
	if (charge && e.code === `Digit${charge.key}`) release(t);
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
	if (
		phase === "ready" &&
		["KeyW", "KeyA", "KeyS", "KeyD", "ArrowLeft", "ArrowRight"].includes(e.code)
	)
		held.add(e.code);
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
		react(play.down >= 3 || challenge === 3 ? "pass" : "snap");
		prompt.hidden = true;
	} else if (phase === "live" && !ending) {
		const t = (performance.now() - snap) / 1000;
		move(t);
		if (ending) return;
		held.add(e.code);
		if (e.code === "KeyH" && Math.hypot(...pocket(play, t)) < 1) {
			ending = handoff(play, t);
			if (ending) {
				charge = undefined;
				soundFX("hit");
			}
		} else if (e.code === "KeyX") release(t, true);
		else if (/^Digit[123]$/.test(e.code) && t >= secured && !charge) {
			charge = { key: Number(e.code.slice(-1)) as Target, t, high: e.shiftKey };
			if (passing.selectedIndex) release(t);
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
	clearTimeout(autoNext);
	get("ticker").hidden = true;
	if (!ending) return;
	cancelAnimationFrame(frame);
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
