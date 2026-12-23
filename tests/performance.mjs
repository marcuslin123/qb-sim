import { chromium } from "playwright";
import { cpus, platform } from "node:os";
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
	const page = await browser.newPage({
		viewport: { width: 1440, height: 900 },
	});
	await page.goto("http://127.0.0.1:4173/qb-sim/");
	console.log(
		platform(),
		cpus()[0]?.model,
		browser.version(),
		await page.evaluate(() => {
			const gl = document.querySelector("canvas").getContext("webgl2");
			const ext = gl.getExtension("WEBGL_debug_renderer_info");
			return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : "unknown";
		}),
	);
	// Hold the same play clock range and camera, sampling frame intervals after warmup.
	await page.evaluate(() => {
		Math.random = () => 0.12;
	});
	await page.locator("#start").click();
	await page.locator("#prompt").waitFor();
	await page.waitForTimeout(800);
	for (let i = 0; i < 3; i++) {
		await page.keyboard.press("Space");
		console.log(
			await page.evaluate(async () => {
				const frames = [];
				const start = performance.now();
				while (performance.now() - start < 2100)
					frames.push(await new Promise((r) => requestAnimationFrame(r)));
				const deltas = frames
					.slice(1)
					.map((f, i) => f - frames[i])
					.sort((a, b) => a - b);
				return {
					fps: Math.round((1000 * deltas.length) / (frames.at(-1) - frames[0])),
					p95ms: deltas[Math.floor(0.95 * deltas.length)],
					state: document.querySelector("#status").textContent,
				};
			}),
		);
		if (i < 2) {
			await page.keyboard.press("2");
			await page.locator("main.review").waitFor();
			await page.locator("#start").click();
			await page.locator("#prompt").waitFor();
		}
	}
} finally {
	await browser.close();
}
