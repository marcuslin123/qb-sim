import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
	const page = await browser.newPage({
		viewport: { width: 1280, height: 720 },
	});
	const errors = [];
	page.on("pageerror", (e) => {
		errors.push(e.message);
		console.error(e.message);
	});
	page.setDefaultTimeout(5000);
	await page.goto(process.argv[2] ?? "http://127.0.0.1:4173/qb-sim/", {
		waitUntil: "networkidle",
	});
	const step = (ms) =>
		page.evaluate((ms) => {
			window.ms += ms;
			return new Promise((done) =>
				requestAnimationFrame(() => requestAnimationFrame(() => done(true))),
			);
		}, ms);
	const shot = (name) =>
		page.screenshot({ path: `evidence/pressure-${name}.jpg` });
	const click = (id) => page.click(`#${id}`);
	const key = page.keyboard;
	await page.evaluate(() => {
		window.ms = 0;
		performance.now = () => window.ms;
		Math.random = () => 0.34;
	});
	await click("clutch");
	await shot("clutch");
	await page.locator("#options button").nth(1).click();
	await key.press("8");
	await page.locator("#prompt").waitFor();
	await key.press("Space");
	await step(2100);
	await key.press("1");
	await step(7900);
	await page.locator("main.review").waitFor();
	assert.match(await page.textContent("#info"), /Lob/);
	console.log(await page.textContent("#info"));
	await shot("result");
	await click("home");
	await click("season");
	await shot("season");
	await click("week");
	await page.waitForTimeout(1250);
	await shot("drive");
	assert.equal(await page.textContent("#them"), "7");
	await key.press("8");
	await page.locator("#prompt").waitFor();
	await key.press("Space");
	await key.down("d");
	await step(1800);
	await key.up("d");
	await shot("rollout");
	await key.down("w");
	await step(1400);
	await key.up("w");
	await step(5200);
	await page.locator("main.review").waitFor();
	await shot("run");
	assert.match(await page.textContent("#info"), /Scramble/);
	await click("home");
	for (const [ms, style] of [
		[370, "Bullet"],
		[180, "Touch"],
		[55, "High"],
		[0, "Throwaway"],
	]) {
		await page.waitForTimeout(1150);
		await click("start");
		await page.locator("#prompt").waitFor();
		await key.press("Space");
		await step(1100);
		if (!ms) await key.press("x");
		else {
			if (style === "High") await key.down("Shift");
			await key.down("ArrowRight");
			await key.down("2");
			await step(ms);
			await key.up("2");
			await key.up("ArrowRight");
			await key.up("Shift");
		}
		await step(19000);
		await page.locator("main.review").waitFor();
		assert.match(await page.textContent("#kicker"), new RegExp(style));
		console.log(await page.textContent("#kicker"));
		await click("home");
	}
	assert.deepEqual(errors, []);
} finally {
	await browser.close();
}
