import assert from "node:assert/strict";
import { chromium } from "playwright";
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
	const page = await browser.newPage({
		viewport: { width: 1440, height: 900 },
	});
	const errors = [];
	page.on("pageerror", (e) => {
		console.log(e.message);
		errors.push(e);
	});
	page.setDefaultTimeout(5000);
	// Keep the original release timings for these deterministic classic-touch fixtures.
	await page.addInitScript(() => localStorage.setItem("qb-classic", "1"));
	await page.goto(process.argv[2] ?? "http://127.0.0.1:4173/qb-sim/", {
		waitUntil: "networkidle",
	});
	const shot = (name) =>
		page.screenshot({ path: `evidence/game-${name}.jpg`, quality: 90 });
	const key = (k) => page.keyboard.press(k);
	const click = (id) => page.locator(`#${id}`).click();
	const text = (id) => page.locator(`#${id}`).textContent();
	const step = async (ms) =>
		page.evaluate((ms) => {
			window.now += ms;
			return new Promise((r) =>
				requestAnimationFrame(() => requestAnimationFrame(() => r(true))),
			);
		}, ms);
	const seed = (n) =>
		page.evaluate((n) => {
			Math.random = () => n;
		}, n);
	assert.equal(await page.title(), "QB Sim");
	await page.evaluate(() => {
		window.now = 0;
		performance.now = () => window.now;
	});
	await shot("start");
	await seed(0.34);
	await click("full");
	await page.waitForTimeout(1150);
	await shot("playbook");
	assert.equal(await text("them"), "7");
	assert.match(await text("driveResult"), /Touchdown/);
	await step(16500);
	assert.match(await text("count"), /4/);
	await key("t");
	await step(100);
	assert.match(await text("count"), /20/);
	await step(21000);
	assert.equal(await page.locator("h1").textContent(), "Delay of game");
	await click("start");
	assert.match(await text("fieldSpot"), /Own 20/);
	await key("6");
	await page.locator("#prompt").waitFor();
	await shot("ready");
	await key("Space");
	await step(1200);
	await key("3");
	await step(2930);
	await shot("run");
	await step(2900);
	console.log(await text("info"));
	assert.match(await text("kicker"), /Own 48/);
	await click("watch");
	await click("release");
	await click("closeFilm");
	await click("home");
	// Disable adaptive coverage for the repeatable four-quarter scoring fixture.
	await click("setup");
	await page.selectOption("#level", { index: 0 });
	await page.click(".apply");
	await click("full");
	for (let i = 0; i < 10; i++) {
		await page.waitForTimeout(1100);
		await page.locator(".choice").nth(7).click();
		await page.locator("#prompt").waitFor();
		await key("Space");
		await step(2100);
		await key("1");
		await seed(0.95);
		await step(6200);
		if (!i) await shot("breakaway");
		await step(5400);
		await page.locator("main.review").waitFor();
		console.log(await text("scores"), await text("info"));
		if (!i) await shot("score");
		if ((await text("period")) === "Final") break;
		await seed(0.34);
		await click("start");
	}
	assert.equal(await text("period"), "Final");
	assert.equal(await page.locator("h1").textContent(), "Victory");
	await shot("final");
	await click("start");
	assert.equal(await text("period"), "Q1");
	assert.equal(await text("us"), "0");
	assert.equal(
		JSON.parse(await page.evaluate(() => localStorage.getItem("qb-career")))
			.wins,
		1,
	);
	assert.deepEqual(errors, []);
} finally {
	await browser.close();
}
