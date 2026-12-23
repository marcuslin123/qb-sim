// Both clips are bundled with the game. See public/licenses/crowd.txt.
let ctx: AudioContext | undefined,
	bus: GainNode,
	crowd: GainNode,
	roar: AudioBuffer | undefined,
	noise: AudioBuffer,
	enabled = false;

const reactions = new Set<AudioBufferSourceNode>();

async function load(context: AudioContext, name: string) {
	const response = await fetch(`${import.meta.env.BASE_URL}${name}.mp3`);
	if (!response.ok) throw new Error(name);
	return context.decodeAudioData(await response.arrayBuffer());
}

function init(context: AudioContext) {
	bus = context.createGain();
	bus.gain.value = 0;
	bus.connect(context.destination);
	crowd = context.createGain();
	crowd.gain.value = 0.55;
	crowd.connect(bus);
	noise = context.createBuffer(1, context.sampleRate * 0.3, context.sampleRate);
	const data = noise.getChannelData(0);
	for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
	void load(context, "stands")
		.then((buffer) => {
			const source = context.createBufferSource();
			source.buffer = buffer;
			source.loop = true;
			// Skip raw MP3 encoder padding around the crossfaded 15-second loop.
			source.loopStart = 0.025;
			source.loopEnd = source.loopStart + 15;
			source.connect(crowd);
			source.start(0, source.loopStart);
		})
		.catch(() => console.warn("Stadium ambience unavailable"));
	void load(context, "roar")
		.then((buffer) => {
			roar = buffer;
		})
		.catch(() => console.warn("Crowd reactions unavailable"));
	document.addEventListener("visibilitychange", () => volume(context));
}

function volume(context: AudioContext) {
	bus.gain.setTargetAtTime(
		enabled && !document.hidden ? 0.82 : 0,
		context.currentTime,
		0.025,
	);
}

export function enable(on: boolean) {
	enabled = on;
	if (!ctx) {
		if (!on || !window.AudioContext) return;
		ctx = new AudioContext();
		init(ctx);
	}
	if (on) void ctx.resume();
	else {
		for (const source of reactions) source.stop(ctx.currentTime + 0.14);
		crowd.gain.cancelScheduledValues(ctx.currentTime);
		crowd.gain.setTargetAtTime(0.55, ctx.currentTime, 0.035);
	}
	volume(ctx);
}

type Reaction =
	"touchdown" | "pick" | "catch" | "stop" | "first" | "snap" | "pass";
export function react(kind: Reaction) {
	if (!ctx || !enabled) return;
	const t = ctx.currentTime;
	const level = crowd.gain;
	level.cancelScheduledValues(t);
	level.setTargetAtTime(
		kind === "snap" ? 0.84 : kind === "pass" ? 1.18 : 1.45,
		t,
		0.24,
	);
	level.setTargetAtTime(0.55, t + 1.6, 0.85);
	if (!roar || kind === "snap" || kind === "pass") return;
	// Offset into the sustained cheering for smaller plays. Reserve the
	// recording's sharp initial swell for scores and changes of possession.
	const [offset, rate, peak, hold, fade] = {
		touchdown: [0.17, 1, 0.76, 3.4, 3.3],
		pick: [0.28, 0.87, 0.56, 1.5, 2],
		first: [1.6, 1.02, 0.46, 1.2, 1.6],
		catch: [2.4, 0.98, 0.32, 0.8, 1.4],
		stop: [3.2, 0.91, 0.28, 0.45, 1.15],
	}[kind];
	const src = ctx.createBufferSource(),
		envelope = ctx.createGain();
	src.buffer = roar;
	src.playbackRate.value = rate;
	envelope.gain.setValueAtTime(0, t);
	envelope.gain.linearRampToValueAtTime(peak, t + 0.18);
	envelope.gain.setValueAtTime(peak, t + hold);
	envelope.gain.linearRampToValueAtTime(0, t + hold + fade);
	src.connect(envelope).connect(bus);
	reactions.add(src);
	src.onended = () => reactions.delete(src);
	src.start(t, offset);
	src.stop(t + hold + fade);
}

// Short, filtered contact sounds sit underneath the recorded crowd.
export function soundFX(kind: "hit" | "snap" | "throw" | "catch") {
	if (!ctx || !enabled) return;
	const t = ctx.currentTime;
	const [hz, amp, duration] = {
		hit: [630, 0.8, 0.24],
		snap: [3400, 0.16, 0.1],
		throw: [1550, 0.1, 0.25],
		catch: [1100, 0.48, 0.13],
	}[kind];
	const source = ctx.createBufferSource(),
		filter = ctx.createBiquadFilter(),
		env = ctx.createGain();
	source.buffer = noise;
	filter.frequency.setValueAtTime(hz, t);
	filter.frequency.exponentialRampToValueAtTime(150, t + duration);
	env.gain.setValueAtTime(0, t);
	env.gain.linearRampToValueAtTime(amp, t + (kind === "throw" ? 0.08 : 0.006));
	env.gain.exponentialRampToValueAtTime(0.0001, t + duration);
	source.connect(filter).connect(env).connect(bus);
	source.start(t);
	source.stop(t + duration);
}
