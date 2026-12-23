import test from "node:test";
import assert from "node:assert/strict";
import { newGame, preSnap, scorePlay, type Match } from "../src/match.ts";
import { callPlay, resolve } from "../src/play.ts";
import { kickoff } from "../src/drive.ts";

const stop = () => 0.99;
const play = (m: Match, index = 7) => ({
	...callPlay(() => 0.34, undefined, index, -1, true),
	...m.spot,
});
function sack(m: Match) {
	const p = play(m);
	scorePlay(m, p, resolve(p, p.deadline), stop);
}

test("delay repeats first down, pursuit determines the new line and restarts the clock", () => {
	const m = newGame();
	assert.ok(preSnap(m, 20));
	assert.deepEqual(m.spot, { yardLine: 20, down: 1, yards: 15 });
	const p = play(m, 5),
		end = resolve(p, 1.2, 3);
	assert.ok(end.result === "Completion");
	assert.equal(end.airYards, 19);
	scorePlay(m, p, end);
	assert.deepEqual(m.spot, { ...kickoff, yardLine: 48 });
	const left = m.time;
	assert.ok(left < 120 - end.arrival);
	assert.equal(preSnap(m, 6), false);
	assert.equal(m.time, left - 6);
});

test("four sacks turn the ball over and simulate a possession", () => {
	const m = newGame();
	for (let down = 1; down <= 4; down++) {
		assert.equal(m.spot.down, down);
		sack(m);
	}
	assert.equal(m.notes[0], "Turnover on downs");
	assert.deepEqual(m.spot, kickoff);
	assert.equal(m.running, false);
	m.spot.yardLine = 4;
	sack(m);
	assert.equal(m.them, 2);
});

test("quarter preserves down, halftime resets timeouts and gives visitors the ball", () => {
	const m = newGame();
	m.time = 1;
	sack(m);
	assert.equal(m.quarter, 2);
	assert.equal(m.spot.down, 2);
	m.time = 1;
	m.timeouts = 0;
	sack(m);
	assert.equal(m.quarter, 3);
	assert.equal(m.timeouts, 2);
	assert.deepEqual(m.spot, kickoff);
	assert.ok(m.time < 120);
});

test("a snap before the buzzer can score after time expires", () => {
	const m = newGame();
	m.time = 0.1;
	m.quarter = 4;
	const p = play(m);
	const end = resolve(p, 2.1, 1);
	assert.ok(end.result === "Completion");
	assert.equal(end.gain - end.airYards, 50);
	scorePlay(m, p, end, () => 0);
	assert.ok(m.over);
	assert.equal(m.us, 7);
	assert.equal(m.them, 0);
});

test("overtime repeats tied possessions and ends after both have played", () => {
	const m = newGame();
	m.quarter = 4;
	m.running = true;
	m.time = 1;
	preSnap(m, 2);
	assert.equal(m.quarter, 5);
	assert.equal(m.spot.yardLine, 75);
	for (let down = 1; down <= 4; down++) sack(m);
	assert.equal(m.quarter, 6);
	assert.equal(m.over, false);
	const p = play(m);
	scorePlay(m, p, resolve(p, 2.1, 1), stop);
	assert.equal(m.us, 7);
	assert.ok(m.over);
});
