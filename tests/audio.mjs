import assert from "node:assert/strict";
import { chromium } from "playwright";
const browser = await chromium.launch({ channel: "chrome" });
try {
	const page = await browser.newPage();
	page.setDefaultTimeout(6000);
	await page.addInitScript(() => {
		// Tap the final mix without changing what reaches the speakers.
		const connect = AudioNode.prototype.connect;
		AudioNode.prototype.connect = function (to, ...args) {
			if (to === this.context.destination) {
				window.meter = this.context.createAnalyser();
				connect.call(this, window.meter);
			}
			return connect.call(this, to, ...args);
		};
	});
	// Keep the original release timings for these deterministic classic-touch fixtures.
	await page.addInitScript(() => localStorage.setItem("qb-classic", "1"));
	await page.goto(process.argv[2] ?? "http://127.0.0.1:4173/qb-sim/", {
		waitUntil: "networkidle",
	});
	const measure = () =>
		page.evaluate(async () => {
			const samples = new Float32Array(window.meter.fftSize);
			let energy = 0;
			for (let i = 0; i < 12; i++) {
				await new Promise((resolve) => setTimeout(resolve, 30));
				window.meter.getFloatTimeDomainData(samples);
				for (const x of samples) energy += x * x;
			}
			return Math.round(
				10 * Math.log10(energy / (12 * samples.length) + 1e-12),
			);
		});
	const step = (ms) =>
		page.evaluate((ms) => {
			window.ms += ms;
			return new Promise((done) =>
				requestAnimationFrame(() => requestAnimationFrame(() => done(true))),
			);
		}, ms);
	const key = (k) => page.keyboard.press(k);
	await page.evaluate(() => {
		Math.random = () => 0.34;
		window.ms = 0;
		performance.now = () => window.ms;
	});
	for (const pick of [true, false]) {
		await page.click("#full");
		await page.waitForTimeout(4900);
		const bed = await measure();
		assert.ok(bed > -60, "Missing stadium ambience");
		await key("8");
		await page.locator("#prompt").waitFor();
		await key("Space");
		await step(pick ? 1450 : 2100);
		await key(pick ? "2" : "1");
		await step(pick ? 850 : 4100);
		if (!pick) {
			await page.waitForTimeout(2600);
			await step(7400);
		}
		await page.waitForTimeout(400);
		const peak = await measure();
		await step(2000);
		const info = await page.locator("h1").innerText();
		console.log(info, { bed, peak });
		assert.match(info, pick ? /Intercept/i : /Touchdown/i);
		assert.ok(peak > bed + 9);
		await page.click("#home");
		await page.waitForTimeout(250);
		assert.ok((await measure()) < -85);
	}
	await page.click("#sound");
	await page.click("#full");
	await page.waitForTimeout(300);
	assert.ok((await measure()) < -85);
} finally {
	await browser.close();
}
