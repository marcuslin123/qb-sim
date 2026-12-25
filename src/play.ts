export type Point = [number, number];
export type Target = 1 | 2 | 3;
export const targets: Target[] = [1, 2, 3];
type Path = [number, number, number][];

function follow(path: Path, time: number): Point {
	const [start, x, z] = path[0];
	if (time <= start) return [x, z];
	const tail = path[path.length - 1];
	if (time >= tail[0]) return [tail[1], tail[2]];
	for (let i = 1; i < path.length; i++) {
		const [end, b, d] = path[i];
		if (time <= end) {
			const [t, a, c] = path[i - 1];
			const f = (time - t) / (end - t);
			return [a + (b - a) * f, c + (d - c) * f];
		}
	}
	return path[path.length - 1].slice(1) as Point;
}

// Coordinates in yards relative to the shotgun QB, positive depth downfield.
export const secured = 0.54;
export const clamp = (x: number) => Math.min(1, Math.max(0, x));
export const mix = (a: number, b: number, f: number) => a + (b - a) * clamp(f);
export const blend = (a: Point, b: Point, f: number): Point => [
	mix(a[0], b[0], f),
	mix(a[1], b[1], f),
];
type Concept = { name: string; formation: string; paths: Path[] };
export const book: Concept[] = [
	{
		name: "Double out",
		formation: "Spread",
		paths: [
			[
				[0, -13, 5],
				[1, -13, 11],
				[2.65, -24, 13],
				[6, -25, 34],
			],
			[
				[0, 4, 4],
				[1.6, 4, 14],
				[3, -3, 20],
				[6, -6, 39],
			],
			[
				[0, 12, 5],
				[1.8, 12, 16],
				[3.4, 23, 18],
				[6, 25, 34],
			],
		],
	},
	{
		name: "Mesh",
		formation: "Tight slots",
		paths: [
			[
				[0, -9, 5],
				[0.8, -9, 10],
				[4, 12, 11],
				[6, 24, 14],
			],
			[
				[0, -5, 4],
				[1.4, -5, 13],
				[3.3, -14, 21],
				[6, -19, 38],
			],
			[
				[0, 10, 5],
				[1.25, 10, 13],
				[4.6, -12, 13],
				[6, -20, 16],
			],
		],
	},
	{
		name: "Flood",
		formation: "Trips right",
		paths: [
			[
				[0, 4, 4],
				[0.65, 4, 8],
				[3, 19, 8],
				[6, 25, 24],
			],
			[
				[0, 8, 4],
				[1.6, 8, 14],
				[3.9, 22, 18],
				[6, 24, 31],
			],
			[
				[0, 14, 5],
				[2, 14, 18],
				[5, 13, 38],
				[6, 12, 44],
			],
		],
	},
	{
		name: "Dagger",
		formation: "Pro slot",
		paths: [
			[
				[0, -14, 5],
				[1.9, -14, 17],
				[4.5, 3, 17],
				[6, 12, 18],
			],
			[
				[0, -6, 4],
				[1, -6, 10],
				[3, 1, 21],
				[6, 3, 40],
			],
			[
				[0, 11, 5],
				[0.95, 11, 11],
				[2.8, 1, 16],
				[6, -15, 28],
			],
		],
	},

	{
		name: "Smash",
		formation: "Doubles",
		paths: [
			[
				[0, -15, 5],
				[1, -15, 11],
				[1.45, -16, 10],
				[6, -17, 10],
			],
			[
				[0, -7, 4],
				[1.3, -7, 12],
				[3.7, -20, 22],
				[6, -24, 35],
			],
			[
				[0, 13, 5],
				[1.1, 13, 12],
				[3.8, -2, 21],
				[6, -12, 29],
			],
		],
	},
	{
		name: "Seam curl",
		formation: "Wide twins",
		paths: [
			[
				[0, -18, 5],
				[1, -18, 11],
				[3.2, -21, 25],
				[6, -22, 43],
			],
			[
				[0, 6, 4],
				[1, 6, 10],
				[3.4, 1, 25],
				[6, 1, 41],
			],
			[
				[0, 16, 5],
				[1.6, 16, 15],
				[2.3, 19, 12],
				[6, 19, 12],
			],
		],
	},
	{
		name: "Slant flat",
		formation: "Wing right",
		paths: [
			[
				[0, -13, 5],
				[0.8, -13, 10],
				[3.8, 3, 20],
				[6, 15, 27],
			],
			[
				[0, 5, 4],
				[0.6, 5, 7],
				[3, 20, 8],
				[6, 24, 26],
			],
			[
				[0, 12, 5],
				[0.7, 12, 9],
				[3.6, -3, 19],
				[6, -17, 23],
			],
		],
	},
	{
		name: "Levels",
		formation: "Bunch left",
		paths: [
			[
				[0, -10, 5],
				[1.8, -10, 16],
				[4.5, 7, 17],
				[6, 16, 19],
			],
			[
				[0, -7, 4],
				[0.9, -7, 10],
				[3.5, 10, 11],
				[6, 23, 18],
			],
			[
				[0, 15, 5],
				[1.5, 15, 14],
				[4, 21, 29],
				[6, 22, 42],
			],
		],
	},
];
export const coverages = [
	"Two-man",
	"Cover 2 zone",
	"Cover 3 zone",
	"Man blitz",
];
export function callPlay(
	random = Math.random,
	previous?: Concept,
	selected = -1,
	coverage = -1,
	flip?: boolean,
) {
	const choices = book.filter((c) => c !== previous);
	const concept =
		book[selected] ?? choices[Math.floor(random() * choices.length)];
	const mirror = flip ?? random() < 0.5;
	const scheme =
		coverage >= 0 ? coverage : Math.floor(random() * coverages.length);
	const weak = Math.floor(random() * 4);
	const blitz = scheme === 3;
	const deadline = (blitz ? 2.35 : 3.05) + random() * (blitz ? 0.7 : 1.45);
	const down = 1 + Math.floor(random() * 4);
	const yards = down === 1 ? 10 : 1 + Math.floor(random() * 13);
	const yardLine = 15 + 5 * Math.floor(random() * 7);
	const leverage = Math.floor(random() * 3);
	const hands = random();
	const fill = random() < 0.46;
	const runSide = mirror ? -1 : 1;
	const runLB = mirror ? 4 : 5;

	const paths = mirror
		? concept.paths
				.slice()
				.reverse()
				.map((path) =>
					path.map(([t, x, z]) => [t, -x, z] as [number, number, number]),
				)
		: concept.paths;
	const formation = mirror
		? concept.formation.replace(/left|right/, (s) =>
				s === "left" ? "right" : "left",
			)
		: concept.formation;
	return {
		concept,
		qb: [[0, 0, 0]] as Path,
		eyes: [[0, 0, 0]] as Path,
		escape: 0,
		bracket: 0,
		disguise: false,
		level: 0,
		kit: 0,
		venue: 0,
		score: "QB   SIM",
		fill,
		runSide,
		runLB,
		paths,
		formation,
		mirror,
		scheme,
		weak,
		blitz,
		deadline,
		down,
		yards,
		yardLine,
		leverage,
		hands,
	};
}
export type Play = ReturnType<typeof callPlay>;
export function receiver(p: Play, id: Target, t: number) {
	// Blend into the cut over a short plant step. Rendering and coverage
	// evaluation use this same rounded route, including in the red zone.
	const path = p.paths[id - 1];
	const step = 0.145;
	const a = follow(path, t - step),
		b = follow(path, t),
		c = follow(path, t + step);
	const [x, z] = blend(b, blend(a, c, 0.5), 0.5 * clamp(t / step));
	return [x, Math.min(z, 113 - p.yardLine)] as Point;
}
// Four down linemen, two linebackers, three corners and two safeties.
export const lanes = [-2.9, -1, 1, 2.9];
export function rushIndex(p: Play) {
	return p.blitz ? (p.weak < 2 ? 4 : 5) : p.weak;
}
// Zone drops are sampled once per call. A defender can pass off a crosser
// and turn to the next threat, with a hard limit on recovery speed.
const shells: Point[][] = [
	[
		[-5, 12],
		[5, 12],
		[-17, 10],
		[0, 16],
		[17, 10],
		[-11, 23],
		[11, 23],
	],
	[
		[-5, 12],
		[5, 12],
		[-16, 22],
		[-16, 10],
		[16, 22],
		[0, 24],
		[16, 10],
	],
];
const drops = new WeakMap<Play, Map<number, Path>>();
function zone(p: Play, i: number, t: number, start: Point) {
	let cache = drops.get(p);
	if (!cache) {
		cache = new Map();
		drops.set(p, cache);
	}
	let path = cache.get(i);
	if (!path) {
		const [cx, cz] = shells[p.scheme - 1][i - 4];
		path = [[0, ...start]];
		let at = start;
		for (let tick = 1; tick <= 126; tick++) {
			const time = tick / 20;
			let best = 1;
			let aim: Point = [cx, cz];
			for (const id of targets) {
				const [x, z] = receiver(p, id, time - 0.12);
				const score =
					((x - cx) / 10) ** 2 + ((z - cz) / (cz > 18 ? 15 : 7)) ** 2;
				if (score < best) {
					best = score;
					aim = blend(
						[cx, cz],
						[x, z + (cz > 18 ? 0.7 : -0.55)],
						clamp((1 - score) * 1.65),
					);
				}
			}
			const distance = Math.hypot(aim[0] - at[0], aim[1] - at[1]);
			at = blend(at, aim, 0.32 / Math.max(0.32, distance));
			path.push([time, ...at]);
		}
		cache.set(i, path);
	}
	return follow(path, t);
}
export function pocket(p: Play, t: number) {
	return follow(p.qb, t);
}
export function stepPocket(
	p: Play,
	t: number,
	x: number,
	z: number,
	yaw: number,
) {
	const last = p.qb[p.qb.length - 1];
	const dt = t - Math.max(last[0], secured);
	if (dt <= 0) return;
	const norm = Math.max(1, Math.hypot(x, z));
	const px = Math.max(-24, Math.min(24, last[1] + (4.7 * dt * x) / norm));
	let depth = Math.max(
		-5,
		Math.min(5, last[2] + (dt * z * (z < 0 ? 3 : 4.6)) / norm),
	);
	// The interior closes unless the QB finds a gap between pads.
	if (z > 0 && depth > 1 && Math.abs(px) < 5) {
		for (let i = 0; i < 6; i++) {
			const [bx, bz] = blockers(p, i, t);
			if (Math.abs(px - bx) < 0.56 && last[2] < bz && depth > bz - 0.66)
				depth = Math.max(last[2], bz - 0.66);
		}
	}
	p.qb.push([t, px, depth]);
	const old = p.eyes[p.eyes.length - 1][1];
	p.eyes.push([t, mix(old, -Math.sin(yaw), 1 - Math.exp(-dt * 2)), 0]);
	if (
		!p.escape &&
		t < p.deadline - 0.24 &&
		Math.abs(px) > 2.4 &&
		Math.sign(px) !== (p.weak < 2 ? -1 : 1)
	) {
		p.escape = 0.73;
		p.deadline += p.escape;
	}
}
export function defense(p: Play, i: number, t: number): Point {
	const at = alignment(p, i, t);
	if (i === rushIndex(p)) {
		const qb = pocket(p, t);
		const f = clamp((t - p.deadline + 1.1) / 1.1);
		return [at[0] + qb[0] * f, at[1] + qb[1] * f];
	}
	if (i < 6) return at;
	let pos = at;
	if (p.disguise) {
		const shell: Point =
			i >= 9
				? [i === 9 ? 0 : 6, i === 9 ? 21 : 11]
				: [receiver(p, (i - 5) as Target, 0)[0], 8];
		pos = blend(shell, at, t / 1.45);
	}
	if (i >= 9 && p.level) {
		const look = follow(p.eyes, t - 0.18)[0];
		pos = [pos[0] + look * 3.3, pos[1]];
		if (p.bracket && i === (p.bracket === 1 ? 9 : 10)) {
			const [x, z] = receiver(p, p.bracket as Target, t - 0.1);
			pos = blend(pos, [x, z + 1.1], t / 3);
		}
	}
	return pos;
}
function alignment(p: Play, i: number, t: number): Point {
	const side = i === 4 || i === 9 ? -1 : 1;
	const zoneLook = p.scheme === 1 || p.scheme === 2;
	if (i >= 6 && zoneLook) {
		const alignment: Point[] = [
			[-13, 9],
			[-5, 9],
			[13, 9],
			[-9, 18],
			[9, 18],
		];
		return zone(p, i, t, alignment[i - 6]);
	}
	if (i < 6) {
		const lb = i >= 4;
		const x = lb ? side * 4.6 : lanes[i];
		const start: Point = [x, lb ? 8.8 : 6.1];
		if (i === p.runLB && p.fill && i !== rushIndex(p)) {
			return follow(
				[
					[0, side * 5.5, 7.6],
					[0.85, side * 6, 6.2],
					[1.5, side * 6, 6.6],
					[2.7, side * 6, 12],
				],
				t,
			);
		}
		if (lb && zoneLook) return zone(p, i, t, start);
		if (lb && i !== rushIndex(p))
			return blend(
				start,
				[side * 5 + receiver(p, 2, t)[0] * 0.23, 12],
				t / 1.7,
			);
		const engaged: Point = [x * 1.16, 4.9 - Math.abs(x) * 0.27 - 0.22 * t];
		if (i !== rushIndex(p)) return blend(start, engaged, t / 0.6);
		const burst = lb ? 0.22 : p.deadline - 1.02;
		const origin = lb ? start : engaged;
		if (t < burst) return lb ? start : blend(start, engaged, t / 0.6);
		const turn: Point = [x + (x > 0 ? 1 : -1) * 0.85, lb ? 3.2 : 2.35];
		const f = (t - burst) / (p.deadline - burst);
		return f < 0.49
			? blend(origin, turn, f / 0.49)
			: blend(turn, [Math.sign(x) * 0.34, 0.78], (f - 0.49) / 0.51);
	}
	if (i >= 9) {
		const deep = p.blitz && i === 9;
		const read = receiver(p, side < 0 ? 1 : 3, t);
		return blend(
			[deep ? 0 : side * 9, deep ? 20 : 17],
			[deep ? 0 : read[0] * 0.8, deep ? 29 : Math.max(16, read[1] + 1.8)],
			t / 3.4,
		);
	}
	const id = (i - 5) as Target;
	const [x, z] = receiver(p, id, t);
	const cut = p.paths[id - 1][1][0];
	const late = (id - 1 + p.leverage) % 3;
	const gap =
		late === 0
			? 0
			: clamp((t - cut + 0.18) / 0.62) *
				clamp((cut + (late === 1 ? 1.85 : 2.65) - t) / 0.87);
	const sign = p.paths[id - 1][2][1] > p.paths[id - 1][1][1] ? -1 : 1;
	return [
		x + sign * (0.65 + 3.25 * gap),
		z + mix(p.scheme === 0 ? 3 : 1.35, late === 0 ? -0.65 : 0.78, t / 1.35),
	];
}
export function blockers(p: Play, i: number, t: number): Point {
	if (i === 6) {
		const side = p.mirror ? -1 : 1;
		return follow(
			[
				[0, side * 1.55, 0.4],
				[0.64, side * 1.13, 0.76],
				[runWindow, side * 1.13, 0.76],
				[2.35, side * 3.9, 2.9],
			],
			t,
		);
	}
	if (i === 5) {
		const side = p.mirror ? 1 : -1;
		return blend([side * 3.4, 5], [side * 4.55, 3.65], t / 0.85);
	}
	const x = (i - 2) * 1.18;
	const lane = i < 2 ? i : i - 1;
	const pushed = !p.blitz && i !== 2 && lane === p.weak;
	const depth =
		4.1 -
		Math.abs(x) * 0.32 -
		0.22 * Math.min(t, p.deadline) -
		(pushed ? 0.85 * clamp(t / (p.deadline - 1)) : 0);
	return blend([x, i === 2 ? 4.72 : 4.5], [x * 1.34, depth], t / 0.68);
}
function nearest(p: Play, id: Target, t: number, point = receiver(p, id, t)) {
	const [x, z] = point;
	let gap = Infinity,
		marker = 0;
	for (let i = 4; i < 11; i++) {
		const [a, b] = defense(p, i, t);
		const d = Math.hypot(a - x, b - z);
		if (d < gap) {
			gap = d;
			marker = i;
		}
	}
	return { gap, marker };
}
export const windup = 0.13;
// Field distances are in yards. Give longer throws more loft and a lower
// average horizontal speed, while keeping a quick release on short routes.
export function airTime(yards: number) {
	return Math.max(0.66, 0.25 + 0.039 * yards + 0.00027 * yards * yards);
}
export function arc(airborne: number, f: number) {
	const gravity = 9.81 / 0.9144;
	const k = 0.5 * gravity * airborne * airborne;
	return { lift: k * f * (1 - f), slope: k * (1 - 2 * f) };
}
export type Throw = "Touch" | "Bullet" | "Lob" | "High" | "Away";
export function throwType(seconds: number, high: boolean): Throw {
	return high
		? "High"
		: seconds < 0.12
			? "Lob"
			: seconds < 0.32
				? "Touch"
				: "Bullet";
}
function leadTime(p: Play, id: Target, release: number, style: Throw) {
	const [ox, oz] = pocket(p, release);
	const factor = { Touch: 1, Bullet: 0.8, Lob: 1.16, High: 1.08, Away: 1 }[
		style
	];
	// Find the time when the ball and moving target reach the same point.
	// The QB releases .78 yd forward and the receiver reaches back .48 yd.
	let lo = 0,
		hi = 4;
	for (let i = 0; i < 16; i++) {
		const mid = (lo + hi) / 2;
		const position = receiver(p, id, release + windup + mid);
		const distance = Math.hypot(
			Math.hypot(position[0] - ox, position[1] - oz) - 1.26,
			0.24,
		);
		if (airTime(distance) * factor > mid) lo = mid;
		else hi = mid;
	}
	return (lo + hi) / 2;
}
// Simulate pursuit once at catch time. Replay, clock and ball spot all use
// the same samples, even if the renderer misses the frame of contact.
function runAfterCatch(p: Play, arrival: number, gap: number, [x, z]: Point) {
	const goal = 105 - p.yardLine;
	if (z >= goal) return;
	const dt = 1 / 30;
	const trail: Path = [[0, x, z]];
	const chase: Path[] = Array.from({ length: 7 }, (_, i) => [
		[0, ...defense(p, i + 4, arrival)],
	]);
	let seconds = 0,
		tackler = -1;
	const turn = 0.26 + 0.19 * clamp((4 - gap) / 2);
	for (let n = 1; n <= 480; n++) {
		seconds = n * dt;
		const [, a, b] = trail[n - 1];
		const speed = 7.46 * clamp((seconds - turn) / 0.57);
		const depth = Math.min(goal, b + speed * dt);
		const lane = a - Math.sign(a) * Math.min(Math.abs(a), speed * dt * 0.12);
		trail.push([seconds, lane, depth]);
		for (const [i, path] of chase.entries()) {
			const [, cx, cz] = path[n - 1];
			const dx = lane - cx,
				dz = depth - cz;
			const lead = (Math.min(4, Math.abs(dx) * 0.6) * speed) / 8;
			const length = Math.hypot(dx, dz + lead);
			const pace = (i < 2 ? 7 : 8.49) * clamp((seconds - 0.09) / 0.32);
			const f = (pace * dt) / Math.max(length, 0.01);
			const next: Point = [cx + dx * f, cz + (dz + lead) * f];
			path.push([seconds, ...next]);
			if (Math.hypot(lane - next[0], depth - next[1]) < 0.94) tackler = i + 4;
		}
		if (depth >= goal) {
			tackler = -1;
			break;
		}
		if (tackler !== -1) break;
	}
	const depth = trail[trail.length - 1][2];
	return {
		seconds,
		tackler,
		gain:
			depth >= goal
				? 100 - p.yardLine
				: Math.min(99 - p.yardLine, Math.round(depth - 5)),
		runner: (t: number) => follow(trail, t),
		pursuer: (i: number, t: number) => follow(chase[i - 4], t),
	};
}
export function resolve(
	p: Play,
	time: number,
	key?: Target,
	style: Throw = "Touch",
	lead = 0,
) {
	const t = Math.min(time, p.deadline);
	const open = targets.filter((id) => nearest(p, id, t).gap > 2.2);
	if (!key || time >= p.deadline)
		return {
			result: "Sack" as const,
			gain: Math.round(pocket(p, t)[1]) - 5,
			t: p.deadline,
			open,
			target: null,
			duration: 1.65,
		};
	const flight = windup + leadTime(p, key, t, style);
	const arrival = t + flight;
	const [ox, oz] = pocket(p, t),
		prev = pocket(p, t - 0.2);
	const moving = Math.hypot(ox - prev[0], oz - prev[1]) > 0.35;
	const [rx, rz] = receiver(p, key, arrival);
	const point: Point =
		style === "Away" ? [ox < 0 ? -29 : 29, 12] : [rx + lead * 0.87, rz];
	const [x, z] = point;
	const { marker, gap: space } = nearest(p, key, arrival, point);
	const gap =
		space +
		(style === "High" ? 0.31 : 0) -
		(moving ? 0.45 : 0) -
		Math.max(0, -oz - 1) * 0.18 -
		(p.level === 2 ? 0.23 : 0);
	const [a, b] = defense(p, marker, arrival);
	const undercut = (a - x) * (x - ox) + (b - z) * (z - oz) < 0;
	const result: "Interception" | "Completion" | "Deflection" | "Drop" =
		style === "Away" || Math.abs(x) > 26.6
			? "Deflection"
			: gap < 1.28 && undercut
				? "Interception"
				: gap < 1.62
					? "Deflection"
					: gap < 2.2 ||
							p.hands < (style === "High" ? 0.16 : moving ? 0.14 : 0.06)
						? "Drop"
						: "Completion";
	const runout =
		result === "Completion" ? runAfterCatch(p, arrival, gap, point) : undefined;
	const airYards = Math.min(
		Math.round(z - 5),
		runout?.gain ?? 100 - p.yardLine,
	);
	const gain = runout?.gain ?? airYards;
	return {
		result,
		t,
		open,
		target: key,
		marker,
		style,
		point,
		flight,
		arrival,
		gain,
		airYards,
		runout,
		duration: flight + (runout?.seconds ?? 0) + 1.25,
	};
}
export const runWindow = 1.45;
export function handoff(p: Play, t: number) {
	if (t < secured || t > runWindow) return;
	const side = p.runSide;
	const edge = p.runLB;
	const lb = defense(p, edge, t);
	const crash = rushIndex(p) === edge;
	// Check the force defender and the next nearest DB over the run lane.
	const loaded = crash || lb[1] < 8;
	const help = [6, 7, 8, 9, 10]
		.map((i) => {
			const [x, z] = defense(p, i, t);
			return { i, d: Math.hypot(x - side * 6, z - 6) };
		})
		.sort((a, b) => a.d - b.d)[0];
	const rawGain = loaded
		? crash
			? 0
			: 2
		: Math.max(3, Math.min(12, Math.round(help.d * 0.9 + lb[1] - 9)));
	const gain = Math.min(rawGain, 100 - p.yardLine);
	const tackler = loaded || help.d > 9 ? edge : help.i;
	const contact = 1.18 + (gain + 2) / 6.2;
	const path: Path = [
		[0, ...blockers(p, 6, t)],
		[0.38, side * 0.83, 1.04],
		[1.18, side * 5.9, 3],
		[contact, side * 6.4, 5 + gain],
	];
	return {
		result: "Handoff" as const,
		target: null,
		t,
		gain,
		loaded,
		tackler,
		contact,
		duration: contact + 0.95,
		runner: (age: number) => follow(path, age),
	};
}
export function scramble(p: Play, t: number) {
	const [x, z] = pocket(p, t);
	const help = Array.from({ length: 11 }, (_, i) => {
		const [a, b] = defense(p, i, t);
		return { i, d: Math.hypot(a - x, b - z - 2) };
	}).sort((a, b) => a.d - b.d)[0];
	const gain = Math.min(
		100 - p.yardLine,
		Math.max(1, Math.round(help.d * 1.6)),
	);
	const contact = gain / 6 + 0.23;
	return {
		result: "Scramble" as const,
		t,
		target: null,
		gain,
		contact,
		tackler: help.i,
		duration: contact + 0.95,
		runner: (age: number) => blend([x, z], [x, 5 + gain], age / contact),
	};
}
export type Run = NonNullable<ReturnType<typeof handoff>>;
export type Ending =
	ReturnType<typeof resolve> | Run | ReturnType<typeof scramble>;
