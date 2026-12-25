import type { Ending, Play } from "./play.ts";
export const kickoff = { yardLine: 25, down: 1, yards: 10 };
export function situation({ yardLine, down, yards }: typeof kickoff) {
	const spot =
		yardLine === 50
			? "Midfield"
			: yardLine < 50
				? `Own ${yardLine}`
				: `Opp ${100 - yardLine}`;
	return `${["1st", "2nd", "3rd", "4th"][down - 1]} & ${yardLine + yards >= 100 ? "goal" : yards}   /   ${spot}`;
}
export function advance(p: typeof kickoff, end: Ending) {
	const gain =
		end.result === "Sack"
			? end.gain
			: end.result === "Scramble" ||
					end.result === "Completion" ||
					end.result === "Handoff"
				? Math.min(end.gain, 100 - p.yardLine)
				: 0;
	const yardLine = p.yardLine + gain;
	const first = gain >= p.yards;
	const next = {
		yardLine,
		down: first ? 1 : p.down + 1,
		yards: first ? Math.min(10, 100 - yardLine) : p.yards - gain,
	};
	const final =
		end.result === "Interception"
			? "Intercepted"
			: yardLine >= 100
				? "Touchdown"
				: yardLine <= 0
					? "Safety"
					: next.down === 5
						? "Turnover on downs"
						: "";
	return { next, gain, first, final };
}
export function summary(p: Play, end: Ending) {
	const { gain, first, final } = advance(p, end);
	if (end.result === "Scramble")
		return `QB run · ${gain} yd · ${final || (first ? "First down" : "Short of the sticks")}`;
	if (end.target && end.style === "Away") return "Thrown away · Clock stopped";
	if (end.result === "Handoff")
		return end.loaded
			? "The linebacker filled the edge. Look for a quick pass."
			: "The linebacker dropped. You took the outside lane.";
	if (end.result === "Sack")
		return end.open.length
			? `Pressure got home. Check ${end.open.join(" or ")} earlier.`
			: "All three were covered when pressure arrived.";
	if (end.result === "Completion")
		return `${gain} yd · ${gain - end.airYards} after catch · ${final || (first ? "First down" : "Short of the sticks")}`;
	if (end.result === "Drop")
		return "The receiver got hands on it but lost control.";
	if (end.open.includes(end.target))
		return "Open at release. The defender closed during flight.";
	return end.result === "Interception"
		? "The defender got underneath the route."
		: "The defender was close enough to break up the pass.";
}
