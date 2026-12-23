import { advance, kickoff } from "./drive.ts";
import type { Ending, Play } from "./play.ts";

export const quarterLength = 120,
	playLimit = 20;
export function newGame() {
	return {
		quarter: 1,
		time: quarterLength,
		us: 0,
		them: 0,
		spot: { ...kickoff },
		running: false,
		over: false,
		notes: [] as string[],
		timeouts: 2,
	};
}
export type Match = ReturnType<typeof newGame>;
export const clockText = (t: number) => {
	const s = Math.max(0, Math.ceil(t));
	return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};
export function period(m: Match) {
	return m.over
		? "Final"
		: m.quarter > 4
			? `OT ${m.quarter - 4}`
			: `Q${m.quarter}`;
}
function finishPeriod(m: Match, random: () => number) {
	m.running = false;
	if (m.quarter >= 4) {
		if (m.us !== m.them) {
			m.over = true;
			m.time = 0;
			return;
		}
		m.quarter++;
		m.timeouts = 0;
		m.time = 0;
		m.spot = { ...kickoff, yardLine: 75 };
		m.notes.push("Overtime · One possession each from the 25");
		return;
	}
	m.quarter++;
	m.time = quarterLength;
	if (m.quarter === 3) {
		m.timeouts = 2;
		m.notes.push("Halftime · Visitors receive");
		opponent(m, 25, random);
	} else m.notes.push(`Start of ${period(m)}`);
}
// Simulate one opposing possession. A short field increases scoring odds.
// An unfinished possession carries through Q1/Q3 but stops at the half.
function opponent(m: Match, start: number, random: () => number) {
	const overtime = m.quarter > 4;
	const scores = random() < 0.26 + start * 0.006;
	const seconds = Math.round(12 + (100 - start) * (0.27 + 0.54 * random()));
	m.running = false;
	if (!overtime) {
		let remaining = seconds;
		if (remaining >= m.time && m.quarter % 2 === 1) {
			remaining -= m.time;
			finishPeriod(m, random);
		}
		if (remaining > m.time) {
			m.notes.push("Visitors ran out of time");
			finishPeriod(m, random);
			return;
		}
		m.time -= remaining;
	}
	if (scores) m.them += 7;
	m.notes.push(
		"Visitors · " +
			(scores ? "Touchdown +7" : "Stopped") +
			(overtime ? "" : ` · ${clockText(seconds)}`),
	);
	m.spot = { ...kickoff };
	if (overtime || m.time <= 0) finishPeriod(m, random);
}
export function liveSeconds(end: Ending) {
	if (end.result === "Handoff") return end.t + end.contact;
	if (!end.target) return end.t;
	return end.arrival + (end.runout?.seconds ?? 0);
}
export function scorePlay(
	m: Match,
	p: Play,
	end: Ending,
	random = Math.random,
) {
	const state = advance(p, end);
	m.notes = [];
	m.time = Math.max(0, m.time - liveSeconds(end));
	m.spot = state.next;
	m.running =
		!state.final &&
		m.quarter <= 4 &&
		["Completion", "Sack", "Handoff"].includes(end.result);
	if (state.final === "Touchdown") m.us += 7;
	if (state.final === "Safety") m.them += 2;
	if (state.final)
		m.notes.push(state.final === "Touchdown" ? "Touchdown +7" : state.final);
	if (m.time === 0 && m.quarter <= 4) {
		const old = m.quarter;
		finishPeriod(m, random);
		if (old % 2 === 0) return;
	}
	if (state.final) {
		const start =
			state.final === "Turnover on downs"
				? 100 - state.next.yardLine
				: state.final === "Intercepted" && end.target
					? 100 - p.yardLine - end.gain
					: 25;
		opponent(m, m.quarter > 4 ? 75 : start <= 0 ? 25 : start, random);
	}
}
export function preSnap(m: Match, elapsed: number, random = Math.random) {
	const duration = Math.min(playLimit, elapsed);
	if (m.running && duration >= m.time) {
		m.notes = [];
		finishPeriod(m, random);
		return true;
	}
	if (m.running) m.time -= duration;
	if (elapsed < playLimit) return false;
	const loss = Math.min(5, Math.floor(m.spot.yardLine / 2));
	m.spot = {
		...m.spot,
		yardLine: m.spot.yardLine - loss,
		yards: m.spot.yards + loss,
	};
	m.running = false;
	m.notes = [`Delay of game · ${loss} yd penalty · Repeat down`];
	return true;
}
