// Local crowd bed, contact transients, air and whistle. Starts on a gesture.
let ctx: AudioContext | undefined,
	bus: GainNode,
	noise: AudioBuffer,
	crowd: GainNode;
export function enable(on: boolean) {
	if (!window.AudioContext) return;
	if (!ctx) {
		ctx = new AudioContext();
		bus = ctx.createGain();
		bus.connect(ctx.destination);
		noise = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
		const data = noise.getChannelData(0);
		for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
		const bed = ctx.createBufferSource(),
			filter = ctx.createBiquadFilter();
		bed.buffer = noise;
		bed.loop = true;
		filter.type = "bandpass";
		filter.frequency.value = 580;
		filter.Q.value = 0.75;
		crowd = ctx.createGain();
		crowd.gain.value = 0.025;
		bed.connect(filter).connect(crowd).connect(bus);
		bed.start();
	}
	void ctx.resume();
	bus.gain.value = on ? 0.64 : 0;
}
export function soundFX(
	kind: "hit" | "snap" | "throw" | "catch" | "whistle" | "score",
) {
	if (!ctx) return;
	const t = ctx.currentTime;
	const impact = kind === "hit" || kind === "catch" || kind === "snap";
	const whistle = kind === "whistle" || kind === "score";
	const duration = whistle ? 0.37 : impact ? 0.16 : 0.28;
	const env = ctx.createGain();
	env.gain.setValueAtTime(0.001, t);
	env.gain.exponentialRampToValueAtTime(
		impact ? 0.47 : whistle ? 0.052 : 0.16,
		t + 0.015,
	);
	env.gain.exponentialRampToValueAtTime(0.0001, t + duration);
	env.connect(bus);
	if (!whistle) {
		const hiss = ctx.createBufferSource(),
			filter = ctx.createBiquadFilter();
		hiss.buffer = noise;
		filter.type = "lowpass";
		filter.frequency.setValueAtTime(
			kind === "snap" ? 4800 : kind === "throw" ? 2100 : 890,
			t,
		);
		filter.frequency.exponentialRampToValueAtTime(120, t + duration);
		hiss.connect(filter).connect(env);
		hiss.start(t);
		hiss.stop(t + duration);
	}
	if (kind !== "throw") {
		const note = ctx.createOscillator();
		note.frequency.setValueAtTime(whistle ? 1840 : 140, t);
		note.frequency.exponentialRampToValueAtTime(
			whistle ? 1510 : 35,
			t + duration,
		);
		note.connect(env);
		note.start(t);
		note.stop(t + duration);
	}
	if (whistle) {
		crowd.gain.cancelScheduledValues(t);
		crowd.gain.setTargetAtTime(kind === "score" ? 0.21 : 0.07, t, 0.09);
		crowd.gain.setTargetAtTime(0.025, t + 0.5, 0.55);
	}
}
