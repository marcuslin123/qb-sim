import test from "node:test";
import assert from "node:assert/strict";
import {
	airTime,
	arc,
	windup,
	callPlay,
	blockers,
	defense,
	receiver,
	resolve,
	rushIndex,
	targets,
	book,
	handoff,
	secured,
	runWindow,
} from "../src/play.ts";

test("shotgun formation has a centered snap, three targets and eleven defenders", () => {
	for (const seed of [0.12, 0.29, 0.55, 0.78]) {
		const p = callPlay(() => seed);
		const team = [
			...targets.map((id) => receiver(p, id, 0)),
			...Array.from({ length: 7 }, (_, i) => blockers(p, i, 0)),
			[0, 0],
		];
		assert.equal(new Set(team.map(String)).size, 11);
		assert.equal(blockers(p, 2, 0)[0], 0);
		const front = Array.from({ length: 11 }, (_, i) => defense(p, i, 0));
		assert.equal(new Set(front.map(String)).size, 11);
		assert.ok(front.every(([, z]) => z > 5));
	}
});
test("reps vary formation, routes, field position and pressure", () => {
	const calls = [0.12, 0.29, 0.55, 0.78].map((n) => callPlay(() => n));
	const concepts = book.map(
		(_, i) => callPlay(() => (i + 0.5) / book.length).concept,
	);
	assert.equal(new Set(concepts).size, book.length);
	assert.equal(new Set(calls.map((p) => p.yardLine)).size, 4);
	for (const p of calls)
		assert.notEqual(callPlay(() => 0.12, p.concept).concept, p.concept);
	assert.ok(calls[3].blitz && calls[3].deadline < calls[0].deadline);
});
test("a defender closes on an open receiver before the ball arrives", () => {
	const p = callPlay(() => 0.18);
	const pass = resolve(p, 2.65, 2);
	assert.ok(pass.open.includes(2));
	assert.equal(pass.result, "Deflection");
	assert.ok(pass.target && pass.arrival > pass.t);
});
test("breaks and leverage determine interceptions, catches and drops", () => {
	const p = callPlay(() => 0.12);
	assert.equal(resolve(p, 1.45, 1).result, "Interception");
	assert.equal(resolve(p, 1.15, 3).result, "Completion");
	assert.equal(resolve({ ...p, hands: 0.01 }, 1.15, 3).result, "Drop");
	assert.equal(resolve(p, 2.65, 3).result, "Deflection");
});
test("rush wins ties, but a ball already in flight stays live", () => {
	for (const seed of [0.12, 0.78]) {
		const p = callPlay(() => seed);
		assert.ok(Math.hypot(...defense(p, rushIndex(p), p.deadline)) < 1);
		assert.notEqual(resolve(p, p.deadline - 0.01, 3).result, "Sack");
		assert.equal(resolve(p, p.deadline, 3).result, "Sack");
		assert.deepEqual(resolve(p, 6, 1), resolve(p, p.deadline));
	}
});
test("handoff window, edge read and runner contact agree", () => {
	const p = callPlay(() => 0.18);
	assert.equal(handoff(p, secured - 0.01), undefined);
	assert.equal(handoff(p, runWindow + 0.01), undefined);
	for (const t of [secured, 0.9, runWindow]) {
		const filled = handoff(p, t);
		const clear = handoff({ ...p, fill: false }, t);
		assert.ok(filled && clear);
		assert.ok(filled.gain <= 2 && clear.gain > filled.gain);
		assert.deepEqual(clear.runner(0), blockers(p, 6, t));
		assert.equal(clear.runner(clear.contact)[1], 5 + clear.gain);
	}
});
test("flat corner passes off the crossing route while a man corner follows", () => {
	const man = callPlay(() => 0.18);
	const two = { ...man, scheme: 1 };
	const three = { ...man, scheme: 2 };
	assert.ok(defense(man, 6, 3.4)[0] > 0);
	assert.ok(defense(two, 6, 3.4)[0] < -9);
	assert.ok(defense(three, 6, 3.4)[1] > defense(two, 6, 3.4)[1] + 5);
	for (let i = 6; i <= 10; i++)
		for (let n = 1; n < 100; n++) {
			const [a, b] = defense(two, i, n / 20);
			const [x, z] = defense(two, i, (n - 1) / 20);
			assert.ok(Math.hypot(a - x, b - z) <= 0.321);
		}
});

test("a drive advances the chains, stops at the goal and ends on turnovers", async () => {
	const { advance, kickoff, situation } = await import("../src/drive.ts");
	const p = callPlay(() => 0.12);
	const sack = resolve(p, p.deadline);
	assert.deepEqual(advance(kickoff, sack).next, {
		down: 2,
		yards: 15,
		yardLine: 20,
	});
	const goal = { yardLine: 98, down: 4, yards: 2 };
	assert.match(situation(goal), /4th & goal/);
	assert.equal(advance(goal, sack).final, "Turnover on downs");
	assert.equal(advance(kickoff, resolve(p, 1.45, 1)).final, "Intercepted");
	assert.equal(advance({ ...kickoff, yardLine: 4 }, sack).final, "Safety");
	const score = advance(goal, resolve(p, 1.15, 3));
	assert.equal(score.gain, 2);
	assert.equal(score.final, "Touchdown");
	assert.equal(advance(kickoff, resolve(p, 1.7, 2)).next.down, 1);
});

test("distance adds airtime and loft, with a descending spiral at the catch", () => {
	const times = [10, 20, 30, 40].map(airTime);
	assert.ok(times[0] < 0.8 && times[3] > 2);
	for (const [i, t] of times.entries()) {
		assert.equal(arc(t, 0).lift, 0);
		assert.equal(arc(t, 1).lift, 0);
		assert.ok(arc(t, 0).slope > 0 && arc(t, 1).slope < 0);
		if (i)
			assert.ok(
				t > times[i - 1] && arc(t, 0.5).lift > arc(times[i - 1], 0.5).lift,
			);
	}
});
test("the ball leads a deep receiver to his arrival position", () => {
	const p = callPlay(() => 0.59, undefined, 5, 2);
	const pass = resolve(p, 2.8, 1);
	assert.ok(pass.target);
	const range = Math.hypot(...receiver(p, 1, pass.arrival));
	assert.ok(range > Math.hypot(...receiver(p, 1, pass.t)) + 10);
	assert.ok(
		Math.abs(pass.flight - windup - airTime(Math.hypot(range - 1.26, 0.24))) <
			0.001,
	);
});
