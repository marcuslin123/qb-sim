import test from "node:test";
import assert from "node:assert/strict";
import { opening, scorePlay, preSnap } from "../src/match.ts";
import { profile, clutch, seasonResult, challengeEnd } from "../src/career.ts";
import {
	callPlay,
	resolve,
	stepPocket,
	pocket,
	throwType,
	scramble,
	defense,
} from "../src/play.ts";
import { advance } from "../src/drive.ts";

test("opening score, fourth down failure and late opponent winner", () => {
	const m = opening(1, () => 0.34);
	assert.equal(m.them, 7);
	assert.equal(m.drives[0].finish, 100);
	Object.assign(m, { quarter: 4, time: 25, us: 14, them: 14 });
	const p = { ...callPlay(() => 0.5), down: 4, yardLine: 25 };
	scorePlay(m, p, resolve(p, p.deadline), () => 0);
	assert.equal(m.drives[0].start, 80);
	assert.equal(m.them, 21);
	m.running = true;
	preSnap(m, 18);
	assert.equal(m.over, true);
});
test("an opponent can be stopped and a higher difficulty changes the odds", () => {
	assert.equal(opening(0, () => 0.56).them, 0);
	assert.equal(opening(2, () => 0.56).them, 7);
});
test("snap, step up, escape, look off a safety, scramble and replay", () => {
	const p = callPlay(() => 0.1, undefined, 1, 0);
	const old = p.deadline;
	p.level = 1;
	const before = defense(p, 9, 1.8);
	for (let i = 1; i <= 90; i++) stepPocket(p, i / 60, 1, 0, -1);
	const at = pocket(p, 1.5);
	assert.ok(at[0] > 4);
	assert.ok(p.deadline > old);
	assert.ok(defense(p, 9, 1.8)[0] > before[0]);
	for (let i = 91; i <= 170; i++) stepPocket(p, i / 60, 0, 1, 0);
	assert.deepEqual(pocket(p, 1.5), at);
	const run = scramble(p, 2.8);
	assert.equal(advance(p, run).next.yardLine, p.yardLine + run.gain);
});
test("lob, touch, bullet, high pass, placement and throwaway", () => {
	const p = callPlay(() => 0.34, undefined, 7, -1, true);
	const times = [0.01, 0.19, 0.41].map(
		(duration) => resolve(p, 1, 1, throwType(duration, false)).flight ?? 0,
	);
	assert.ok(times[0] > times[1] && times[1] > times[2]);
	assert.equal(throwType(0.5, true), "High");
	const left = resolve(p, 1, 1, "Touch", -1),
		right = resolve(p, 1, 1, "Touch", 1);
	assert.ok(left.point && right.point && left.point[0] < right.point[0]);
	assert.equal(advance(p, resolve(p, 1, 1, "Away")).gain, 0);
});
test("clutch loss, qualification, championship and season reset", () => {
	const m = clutch(1, 1);
	m.attempts = 1;
	challengeEnd(m, 1, false);
	assert.ok(m.over);
	const c = profile();
	for (const w of [true, false, true, false, true, true]) seasonResult(c, w);
	assert.equal(c.titles, 1);
	assert.equal(c.week, 0);
	for (let i = 0; i < 4; i++) seasonResult(c, false);
	assert.equal(c.last, "Missed playoffs");
});
