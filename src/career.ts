import { newGame, type Match } from "./match.ts";

export const opponents = [
	"Portland Storm",
	"Austin Heat",
	"Detroit Steel",
	"Las Vegas Aces",
	"Seattle Tide",
	"Miami Surge",
];
export const stages = [
	"Week 1",
	"Week 2",
	"Week 3",
	"Week 4",
	"Semifinal",
	"Championship",
];
export const challenges = [
	["Two-minute drill", "Down 7 · 1:45 · Own 25", 105, 25, 1, 10, 7],
	["One last shot", "Down 4 · One snap · Opp 18", 6, 82, 4, 10, 4],
	["Fourth and forever", "Down 4 · 4th & 17 · Midfield", 45, 50, 4, 17, 4],
	["Hostile territory", "Down 4 · No timeouts · All-Pro", 40, 35, 1, 10, 4],
	["Red zone", "Three snaps to score from the 10", 60, 90, 2, 10, 4],
	["The comeback", "Down 14 · Fourth quarter", 120, 25, 1, 10, 14],
	["Perfect drive", "75 yards · Complete every pass", 120, 25, 1, 10, 4],
] as const;
export function clutch(i: number, level: number) {
	const [, title, time, yardLine, down, yards, them] = challenges[i];
	return {
		...newGame(),
		quarter: 4,
		singleDrive: i !== 0 && i !== 5,
		time,
		level: i === 3 ? 2 : level,
		them,
		spot: { yardLine, down, yards },
		timeouts: i === 3 ? 0 : 1,
		notes: [title],
	};
}
export function challengeEnd(m: Match, i: number, failed: boolean) {
	if (i < 0) return;
	if (i === 0 || i === 5) return;
	if (
		failed ||
		m.us > 0 ||
		m.drives.length ||
		m.attempts >= (i === 1 ? 1 : i === 4 ? 3 : 99)
	) {
		m.over = true;
		m.drives = [];

		if (failed) {
			m.us = 0;
			m.notes = ["Perfect drive requires a completed pass on each snap"];
		}
	}
}
export function profile() {
	return {
		games: 0,
		wins: 0,
		passes: 0,
		complete: 0,
		yards: 0,
		picks: 0,
		td: 0,
		longest: 0,
		stars: challenges.map(() => 0),
		week: 0,
		seasonWins: 0,
		titles: 0,
		kit: 0,
		level: 1,
		last: "",
	};
}
export type Career = ReturnType<typeof profile>;
export function rating(c: Career) {
	if (!c.passes) return "—";
	const bound = (v: number) => Math.min(2.375, Math.max(0, v));
	return (
		((bound((c.complete / c.passes - 0.3) * 5) +
			bound((c.yards / c.passes - 3) * 0.25) +
			bound((c.td / c.passes) * 20) +
			bound(2.375 - (c.picks / c.passes) * 25)) *
			100) /
		6
	).toFixed(1);
}
export function seasonResult(c: Career, won: boolean) {
	if (won) c.seasonWins++;
	c.week++;
	if (c.week === 6 && won) c.titles++;
	if (
		(c.week === 4 && c.seasonWins < 2) ||
		(c.week >= 5 && !won) ||
		c.week === 6
	) {
		c.last =
			c.week === 6 && won
				? "League champions"
				: c.week === 4
					? "Missed playoffs"
					: "Eliminated";
		c.week = c.seasonWins = 0;
		return c.last;
	}
	c.last = "";
	return `${stages[c.week]} · ${opponents[c.week]}`;
}
export function storeCareer(c: Career) {
	try {
		localStorage.setItem("qb-career", JSON.stringify(c));
	} catch {}
}
export function loadCareer(): Career {
	try {
		return {
			...profile(),
			...JSON.parse(localStorage.getItem("qb-career") || "{}"),
		};
	} catch {
		return profile();
	}
}
