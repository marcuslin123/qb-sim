import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
	console.log(browser.version());
	const page = await browser.newPage({
		viewport: { width: 1440, height: 900 },
	});
	const errors = [];
	page.on("pageerror", (e) => {
		console.error(e);
		errors.push(e);
	});
	page.on("console", (e) => {
		if (["error", "warning"].includes(e.type())) console.error(e.text());
	});
	page.setDefaultTimeout(6000);
	// Keep the original release timings for these deterministic classic-touch fixtures.
	await page.addInitScript(() => localStorage.setItem("qb-classic", "1"));
	await page.goto("http://127.0.0.1:4173/qb-sim/");
	const shot = (name) =>
		page.screenshot({ path: `evidence/${name}.jpg`, quality: 90 });
	await page.evaluate(() => document.fonts.ready);
	await shot("start");
	// The test clock fast-forwards the plays. Respect Chrome's real-time
	// pointer-lock rate limit even when a whole drive takes seconds.
	let previousLock = 0;
	async function enter() {
		const cooldown = 1100 - (Date.now() - previousLock);
		if (cooldown > 0) await page.waitForTimeout(cooldown);
		previousLock = Date.now();
		const button = page.locator("#start");
		const box = await button.boundingBox();
		await button.click();
		await page.waitForFunction(
			() =>
				document.pointerLockElement === document.querySelector("canvas") &&
				!document.querySelector("#game").hidden,
		);
		return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
	}
	// Keep rendering real frames while stepping the play clock for action shots.
	await page.evaluate(() => {
		window.ms = 0;
		performance.now = () => window.ms;
	});
	let now = 0;
	async function step(ms, name) {
		now += ms;
		await page.evaluate((time) => {
			window.ms = time;
			return new Promise((done) =>
				requestAnimationFrame(() => requestAnimationFrame(() => done(true))),
			);
		}, now);
		if (name) await shot(name);
	}
	async function review(result) {
		await page.locator("h1").filter({ hasText: result }).waitFor();
		console.log(result);
		await page.waitForFunction(() => !document.pointerLockElement);
		await shot(result.toLowerCase());
	}
	const left = await enter();
	await shot("ready");
	await page.mouse.move(left.x - 475, left.y, { steps: 5 });
	await step(1, "scan");
	await page.mouse.move(left.x + 475, left.y, { steps: 8 });
	await step(1, "right");
	await page.keyboard.press("Space");
	await step(290, "snap");
	await page.keyboard.press("1");
	await step(340, "hands");
	await step(970, "pocket");
	for (let i = 0; i < 32; i++) {
		await step(100);
		if ((await page.locator("#status").innerText()).includes("CONTACT")) break;
	}
	await step(220, "tackle");
	await step(580, "fall");
	await step(1050);
	await review("Sack");
	for (const [key, ms, result] of [
		["3", 1150, "Completion"],
		["1", 1450, "Interception"],
		["2", 2650, "Deflection"],
		["3", 1150, "Drop"],
	]) {
		await page.evaluate((drop) => {
			let n = 0;
			const random = Math.random;
			Math.random = () =>
				++n === 9 && drop ? 0.01 : n <= 10 ? 0.12 : random();
		}, result === "Drop");
		await enter();
		console.log(await page.locator("#concept").innerText());
		await page.keyboard.press("Space");
		await step(ms);
		await page.keyboard.press(key);
		await step(400, `${result}-flight`);
		for (let tick = 0; tick < 35; tick++) {
			await step(50);
			if ((await page.locator("#status").textContent()).includes("catch point"))
				break;
		}
		assert.match(await page.locator("#status").textContent(), /catch point/);
		await shot(`${result}-catch`);
		await step(510, `${result}-finish`);
		await step(12500);
		await review(result);
		if (result === "Completion") {
			const stats = await page.locator("#stats").innerText();
			await page.click("#watch");
			await page.click("#release");
			await shot("overhead");
			await page.click("#view");
			await shot("quarterback");
			await page.click("#speed");
			await page.locator("#scrub").fill("0.900");
			await page.click("#closeFilm");
			assert.equal(await page.locator("#stats").innerText(), stats);
		}
	}
	for (const [seed, name] of [
		[0.33, "loaded"],
		[0.59, "light"],
	]) {
		await page.evaluate((n) => {
			Math.random = () => n;
		}, seed);
		await enter();
		await page.keyboard.press("Space");
		await step(900, `${name}-read`);
		await page.keyboard.press("h");
		await step(320, `${name}-give`);
		await step(1205, `${name}-run`);
		await step(1270, `${name}-finish`);
		await step(2000);
		await review("Run");
		const yards = Number(
			(await page.locator("h1").textContent()).match(/\d+/)[0],
		);
		assert.ok(name === "loaded" ? yards <= 2 : yards >= 3);
	}
	await enter();
	await page.keyboard.press("Escape");
	await page.locator("h1").filter({ hasText: "Paused" }).waitFor();
	await enter();
	await page.locator("#status").filter({ hasText: "Pre-snap" }).waitFor();
	await page.keyboard.press("Escape");
	await page.click("#home");
	await page.click("#setup");
	await page.selectOption("#calls", "5");
	await page.selectOption("#looks", "2");
	await shot("settings");
	await page.click(".apply");
	await enter();
	assert.match(await page.locator("#concept").textContent(), /Seam curl/);
	await page.keyboard.press("Space");
	await step(3500);
	await page.keyboard.press("1");
	await step(600, "deep-rise");
	await step(870, "deep-apex");
	await step(1000, "deep-descent");
	assert.match(await page.locator("#status").textContent(), /Pass in flight/);
	await step(375, "deep-catch");
	assert.match(await page.locator("#status").textContent(), /catch point/);
	await step(12500);
	await review("Completion");
	await page.click("#home");
	await page.evaluate(() => {
		Math.random = () => 0.12;
	});
	await page.click("#drive");
	for (const [i, ms] of [1700, 1500, 1700, 1500, 1700, 800].entries()) {
		if (i) await enter();
		await page.locator("#prompt").waitFor();
		await page.keyboard.press("Space");
		await step(ms);
		await page.keyboard.press("2");
		await step(15000);
		await page.locator("main.review").waitFor();
		console.log(
			"Drive",
			i,
			await page.locator("h1").textContent(),
			await page.locator("#kicker").textContent(),
		);
	}
	assert.equal(await page.locator("h1").textContent(), "Touchdown");
	await shot("touchdown");
	await enter();
	assert.match(await page.locator("#situation").textContent(), /Own 25/);
	// Exercise the production clock and random calls without overrides.
	await page.reload();
	await enter();
	await page.keyboard.press("Space");
	await page.locator("#status").filter({ hasText: "Live" }).waitFor();
	await page.mouse.move(510, 420, { steps: 5 });
	await page.waitForTimeout(550);
	await page.keyboard.press("2");
	await page.locator("#status").filter({ hasText: "Pass in flight" }).waitFor();
	await page
		.locator("#status")
		.filter({ hasText: "At the catch point" })
		.waitFor();
	await page.locator("main.review").waitFor();
	console.log("Real time", await page.locator("article").innerText());
	await enter();
	await page.keyboard.press("Space");
	await page.locator("#status").filter({ hasText: "Contact" }).waitFor();
	await page.locator("main.review").waitFor();
	assert.equal(await page.locator("h1").textContent(), "Sack");
	console.log("Real time", await page.locator("article").innerText());
	assert.deepEqual(errors, []);
} finally {
	await browser.close();
}
