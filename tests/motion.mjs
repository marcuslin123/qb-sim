import { chromium } from "playwright";
import { cpus } from "node:os";
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
	const capture = process.argv.includes("--video");
	const page = await browser.newPage({
		viewport: { width: 1440, height: 900 },
		recordVideo: capture
			? { dir: "evidence", size: { width: 1440, height: 900 } }
			: undefined,
	});
	await page.goto("http://127.0.0.1:4173/qb-sim/");
	console.log(cpus()[0].model, browser.version());
	await page.evaluate(() => {
		Math.random = () => 0.12;
	});
	for (const [i, key] of ["3", "2", "h", null].entries()) {
		const start = page.locator("#start");
		const box = await start.boundingBox();
		await start.click();
		await page.locator("#prompt").waitFor();
		await page.waitForTimeout(560);
		await page.mouse.move(box.x + box.width / 2 - 355, box.y + box.height / 2, {
			steps: 14,
		});
		await page.waitForTimeout(240);
		await page.evaluate(() => {
			const samples = [];
			window.sample = samples;
			function tick(t) {
				samples.push(t);
				if (document.querySelector("main").hidden) requestAnimationFrame(tick);
			}
			requestAnimationFrame(tick);
		});
		await page.keyboard.press("Space");
		await page.waitForTimeout(640);
		await page.mouse.move(
			box.x + box.width / 2 - 355 + [390, -130, -259, 145][i],
			box.y + box.height / 2,
			{ steps: 18 },
		);
		if (key) await page.keyboard.press(key);
		await page.locator("main.review").waitFor();
		const result = await page.evaluate(() => {
			const frames = window.sample;
			const deltas = frames
				.slice(1)
				.map((t, k) => t - frames[k])
				.sort((a, b) => a - b);
			return {
				outcome: document.querySelector("h1").textContent,
				frames: deltas.length,
				meanFPS: Math.round(
					(1000 * deltas.length) / (frames.at(-1) - frames[0]),
				),
				p95ms: deltas[Math.floor(0.95 * deltas.length)].toFixed(1),
				over25ms: deltas.filter((x) => x > 25).length,
			};
		});
		console.log(result);
		await page.waitForTimeout(940);
	}
	const video = page.video();
	await page.close();
	if (video) {
		await video.saveAs("evidence/Pocket-Read.webm");
		await video.delete();
	}
} finally {
	await browser.close();
}
