import * as T from "three";
import { player } from "./player";
import {
	clamp,
	arc,
	windup,
	blend,
	mix,
	blockers,
	defense,
	receiver,
	targets,
	secured,
	rushIndex,
	pocket,
	type Point,
	type Play,
	type Ending,
} from "./play";

function texture(
	w: number,
	h: number,
	draw: (c: CanvasRenderingContext2D) => void,
) {
	const canvas = document.createElement("canvas");
	canvas.width = w;
	canvas.height = h;
	draw(canvas.getContext("2d") as CanvasRenderingContext2D);
	const map = new T.CanvasTexture(canvas);
	map.colorSpace = T.SRGBColorSpace;
	map.anisotropy = 4;
	return map;
}
function stadium(scene: T.Scene) {
	const turf = texture(2048, 4096, (c) => {
		c.scale(34, 34);
		c.translate(30, 0);
		c.fillStyle = "#153341";
		c.fillRect(-30, 0, 60, 120);
		for (let i = 0; i < 20; i++) {
			c.fillStyle = i % 2 ? "#266b50" : "#20634a";
			c.fillRect(-30, 10 + i * 5, 60, 5);
		}
		for (let i = 0; i < 435000; i++) {
			c.fillStyle = Math.random() > 0.5 ? "#0b302b32" : "#ccffbb24";
			c.fillRect(Math.random() * 60 - 30, Math.random() * 120, 0.045, 0.09);
		}
		c.fillStyle = "#f4fafa";
		for (const side of [-1, 1]) {
			c.fillRect(side * 26.65 - 0.2, 0, 0.4, 120);
			for (let y = 11; y < 110; y++) {
				for (const x of [3, 25]) c.fillRect(side * x - 0.34, y, 0.68, 0.13);
			}
		}
		for (let y = 10; y <= 110; y += 5) {
			c.fillRect(-26.7, y - 0.075, 53.4, 0.15);
			if (y % 10 || y === 10 || y === 110) continue;
			for (const side of [-1, 1]) {
				c.save();
				c.translate(side * 17, y);
				c.rotate((-side * Math.PI) / 2);
				c.font = "bold 2.6px Arial";
				c.textAlign = "center";
				c.fillText(String(Math.min(y - 10, 110 - y)), 0, 0.9);
				c.restore();
			}
		}
		c.font = "bold 6px Arial";
		c.textAlign = "center";
		c.fillStyle = "#49dfff";
		c.fillText("B O L T S", 0, 7);
	});
	const ground = new T.Mesh(
		new T.PlaneGeometry(60, 120),
		new T.MeshLambertMaterial({ map: turf }),
	);
	ground.rotation.x = -Math.PI / 2;
	ground.position.z = -15;
	scene.add(ground);
	// Keep the near boundary readable during sideline and end-zone catches.
	const wallMap = texture(2048, 128, (c) => {
		c.fillStyle = "#0a1a2b";
		c.fillRect(0, 0, 2048, 128);
		c.fillStyle = "#48dfff";
		c.fillRect(0, 1, 2048, 5);
		c.font = "italic 900 64px Arial";
		c.textAlign = "center";
		for (let i = 0; i < 4; i++) {
			c.fillStyle = i % 2 ? "#dce9fb" : "#48dfff";
			c.fillText(i % 2 ? "///   QB SIM" : "BOLTS", 256 + 512 * i, 90);
		}
	});
	wallMap.wrapS = T.RepeatWrapping;
	wallMap.repeat.x = -4;
	const walls = new T.BoxGeometry(73, 1.85, 136);
	walls.clearGroups();
	for (const face of [0, 1, 4, 5]) walls.addGroup(face * 6, 6, 0);
	const shell = new T.Mesh(walls, [
		new T.MeshBasicMaterial({ map: wallMap, side: T.BackSide }),
	]);
	shell.position.set(0, 0.91, 0);
	shell.name = "boundary";
	scene.add(shell);
	const postGeo = new T.BoxGeometry(0.16, 0.52, 0.16);
	const marker = new T.MeshBasicMaterial({ color: 0xff6900 });
	for (const side of [-1, 1])
		for (const y of [-50, 50]) {
			const post = new T.Mesh(postGeo, marker);
			post.position.set(side * 26.7, y, 0.26);
			ground.add(post);
		}
	const stands = new T.TextureLoader().load(
		`${import.meta.env.BASE_URL}bowl.jpg`,
	);
	stands.colorSpace = T.SRGBColorSpace;
	stands.wrapS = T.MirroredRepeatWrapping;
	stands.repeat.x = -4;
	// Curve only the sky over the camera so high throws never expose
	// the top of the stadium panorama.
	const panorama = new T.CylinderGeometry(115, 115, 64, 128, 32, true);
	const vertices = panorama.attributes.position;
	for (let i = 0; i < vertices.count; i++) {
		const height = vertices.getY(i);
		const bend = Math.max(0, (height - 9) / 23) ** 2;
		vertices.setXYZ(
			i,
			vertices.getX(i) * (1 - bend),
			height + 52 * bend,
			vertices.getZ(i) * (1 - bend),
		);
	}
	const bowl = new T.Mesh(
		panorama,
		new T.MeshBasicMaterial({ map: stands, side: T.BackSide }),
	);
	bowl.position.y = 29;
	scene.add(bowl);
	scene.background = new T.Color("#081c39");
	for (const [x, y, h] of [
		[0, 1.7, 3.4],
		[-3, 8, 10],
		[3, 8, 10],
		[0, 3.2, 6],
	]) {
		const pole = new T.Mesh(
			new T.CylinderGeometry(0.08, 0.08, h),
			new T.MeshBasicMaterial({ color: 0xffdb29 }),
		);
		pole.position.set(x, y, -74);
		if (h === 6) pole.rotation.z = Math.PI / 2;
		scene.add(pole);
		pole.name = "goalpost";
	}
	scene.add(new T.HemisphereLight(0xdbe9ff, 0x91afb8, 1.55));
	const sun = new T.DirectionalLight(0xfff1d5, 2.05);
	sun.position.set(-13, 24, -27);
	sun.target.position.set(0, 0, -12);
	sun.castShadow = true;
	sun.shadow.mapSize.set(2048, 2048);
	Object.assign(sun.shadow.camera, {
		left: -29,
		right: 29,
		top: 27,
		bottom: -27,
		near: 0.1,
		far: 78,
	});
	sun.shadow.bias = -0.00032;
	sun.shadow.normalBias = 0.025;
	sun.shadow.radius = 2;
	const fill = new T.DirectionalLight(0xc7e8ff, 1.1);
	fill.position.set(6, 4, 5);
	scene.add(fill, sun.target);
	ground.receiveShadow = true;
	scene.add(sun);
	return { ground, bowl, sun };
}

const navy = 0x0a1b32,
	white = 0xf7fcff,
	cyan = 0x4adfff;
function oval(color: number, w: number, h: number, d: number) {
	const obj = new T.Mesh(
		new T.SphereGeometry(1, 24, 16),
		new T.MeshStandardMaterial({ color }),
	);
	obj.scale.set(w, h, d);
	return obj;
}
// The football's local X axis runs tip to tip. Pitch with the flight
// tangent, then roll the leather, seams and laces about that same axis.
const longAxis = new T.Vector3(1, 0, 0);
function spiral(ball: T.Group, tangent: T.Vector3, turns: number) {
	ball.quaternion.setFromUnitVectors(longAxis, tangent.normalize());
	ball.rotateX(turns * 2 * Math.PI);
}
function football() {
	const ball = new T.Group();
	const leather = oval(0xa13f1c, 0.168, 0.102, 0.102);
	const grain = texture(512, 256, (c) => {
		c.fillStyle = "#d7d1c9";
		c.fillRect(0, 0, 512, 256);
		for (let i = 0; i < 12000; i++) {
			c.fillStyle = i % 2 ? "#ffffff90" : "#1a100c33";
			c.beginPath();
			c.arc(Math.random() * 512, Math.random() * 256, 1.4, 0, 2 * Math.PI);
			c.fill();
		}
	});
	leather.material.map = grain;
	leather.material.bumpMap = grain;
	leather.material.bumpScale = 0.00043;
	leather.castShadow = true;
	ball.add(leather);
	const seam = new T.Mesh(
		new T.TorusGeometry(1, 0.011, 5, 48),
		new T.MeshStandardMaterial({ color: 0x401409 }),
	);
	seam.scale.set(0.168, 0.102, 0.102);
	ball.add(seam);
	const cross = seam.clone();
	cross.rotation.x = Math.PI / 2;
	ball.add(cross);
	const thread = oval(white, 0.063, 0.004, 0.005);
	thread.position.y = 0.103;
	ball.add(thread);
	for (const side of [-1, 1]) {
		const band = new T.Mesh(
			new T.CylinderGeometry(0.076, 0.084, 0.017, 32, 1, true),
			new T.MeshStandardMaterial({ color: white }),
		);
		band.position.x = side * 0.106;
		band.rotation.z = (-side * Math.PI) / 2;
		ball.add(band);
	}
	for (let i = -3; i <= 3; i++) {
		const lace = oval(white, 0.0055, 0.007, 0.027);
		lace.position.set(i * 0.016, 0.101 - 0.0005 * i * i, 0);
		ball.add(lace);
	}
	return ball;
}
function glove(s: number) {
	const hand = new T.Group();
	const arm = oval(0x784229, 0.066, 0.07, 0.255);
	arm.position.set(s * 0.09, -0.12, 0.18);
	arm.rotation.x = 0.51;
	arm.rotation.y = s * 0.43;
	const cuff = oval(white, 0.074, 0.072, 0.07);
	cuff.position.set(s * 0.027, -0.052, 0.048);
	hand.add(arm, cuff, oval(navy, 0.064, 0.078, 0.077));
	for (let i = 0; i < 4; i++) {
		const finger = oval(navy, 0.017, 0.015, 0.057);
		finger.position.set((i - 1.5) * 0.026, 0.032, -0.067);
		hand.add(finger);
	}
	for (const offset of [0, 0.023]) {
		const band = oval(offset ? navy : cyan, 0.064, 0.013, 0.017);
		band.position.set(s * 0.012, -0.02 + offset, 0.067);
		band.rotation.z = s * 0.31;
		hand.add(band);
	}
	const thumb = oval(navy, 0.021, 0.022, 0.061);
	thumb.position.set(-s * 0.048, 0.073, 0.052);
	thumb.rotation.y = -s * 0.7;
	hand.add(thumb);
	return hand;
}
// Instanced substitutes and coaches share a single draw call.
function bench(scene: T.Scene) {
	const count = 38;
	const mesh = new T.InstancedMesh(
		new T.SphereGeometry(1, 8, 6),
		new T.MeshLambertMaterial(),
		count * 6,
	);
	const part = new T.Object3D();
	let n = 0;
	for (let i = 0; i < count; i++) {
		const left = i < count / 2,
			x = (left ? -1 : 1) * (29 + Math.sin(i * 4) * 0.54),
			z = ((i % 19) - 9) * 2.5;
		const coach = i % 5 === 0;
		const shirt = coach ? 0x1b2840 : left ? 0x194cdd : 0xd53144;
		function add(
			dx: number,
			y: number,
			dz: number,
			w: number,
			h: number,
			d: number,
			color: number,
		) {
			part.position.set(x + dx, y, z + dz);
			part.scale.set(w, h, d);
			part.updateMatrix();
			mesh.setMatrixAt(n, part.matrix);
			mesh.setColorAt(n++, new T.Color(color));
		}
		add(0, 1.24, 0, 0.26, 0.48, 0.39, shirt);
		add(
			0,
			1.81,
			0,
			0.205,
			0.225,
			0.2,
			coach ? 0x945538 : left ? 0x123fa9 : 0xeeeeee,
		);
		for (const side of [-1, 1]) {
			add(0, 0.49, side * 0.14, 0.13, 0.55, 0.12, coach ? 0x293348 : 0xcfd5db);
			add(0, 1.19, side * 0.36, 0.1, 0.37, 0.103, shirt);
		}
	}
	scene.add(mesh);
	return mesh;
}
const ease = (x: number) => clamp(x) ** 2 * (3 - 2 * clamp(x));
const world = ([x, z]: Point, h: number) => new T.Vector3(x, h, -z);
export function createField(canvas: HTMLCanvasElement, labels: HTMLElement[]) {
	const renderer = new T.WebGLRenderer({ canvas, antialias: true });
	renderer.shadowMap.enabled = true;
	renderer.shadowMap.type = T.PCFShadowMap;
	const scene = new T.Scene(),
		camera = new T.PerspectiveCamera(52, 1, 0.035, 180);
	const { ground, bowl, sun } = stadium(scene);
	const board = texture(1024, 128, () => {});
	const boardMesh = new T.Mesh(
		new T.PlaneGeometry(16, 2),
		new T.MeshBasicMaterial({ map: board }),
	);
	scene.add(boardMesh);
	let lastScore = "";
	const sideline = bench(scene);

	const apron = new T.Mesh(
		new T.PlaneGeometry(235, 235),
		new T.MeshBasicMaterial({ color: 0x173d3f }),
	);
	apron.position.y = -0.06;
	apron.rotation.x = -Math.PI / 2;
	scene.add(apron);
	const boundary = scene.getObjectByName("boundary") as T.Mesh;
	const uprights = scene.children.filter((o) => o.name === "goalpost");
	const offense = [11, 17, 81, 72, 66, 55, 64, 76, 85, 26].map((n) =>
		player(false, n),
	);
	const defenders = [91, 94, 99, 90, 54, 58, 21, 23, 24, 31, 32].map((n) =>
		player(true, n),
	);
	for (const p of [...offense, ...defenders]) scene.add(p.root, p.shadow);
	const qb = player(false, 8);
	scene.add(qb.root, qb.shadow);
	const ball = football(),
		hands = [glove(-1), glove(1)];
	scene.add(ball, camera);
	camera.add(...hands);
	const stripe = new T.Mesh(
		new T.PlaneGeometry(53, 0.09),
		new T.MeshBasicMaterial({ color: 0xffd43a }),
	);
	stripe.rotation.x = -Math.PI / 2;
	scene.add(stripe);
	function resize() {
		renderer.setSize(innerWidth, innerHeight, false);
		camera.aspect = innerWidth / innerHeight;
		camera.fov = T.MathUtils.radToDeg(
			2 * Math.atan(Math.tan(0.67) / camera.aspect),
		);
		camera.updateProjectionMatrix();
	}
	resize();
	window.addEventListener("resize", resize);
	const pos = new T.Vector3();
	return (
		p: Play,
		t: number,
		yaw: number,
		pitch: number,
		end?: Ending,
		film = false,
		shadows = true,
		highlight = false,
	) => {
		renderer.shadowMap.enabled = shadows;
		ground.receiveShadow = shadows;
		const scramble = end?.result === "Scramble" ? end : undefined;
		const loc = scramble ? scramble.runner(t - scramble.t) : pocket(p, t);
		const qbFall =
			scramble && p.yardLine + scramble.gain < 100
				? ease((t - scramble.t - scramble.contact) / 0.4)
				: 0;
		for (const man of offense) man.kit(p.kit);
		qb.kit(p.kit);
		qb.root.visible = qb.shadow.visible = film;
		stripe.visible = p.yards + p.yardLine < 100;

		ground.position.z = p.yardLine - 55;
		boundary.position.z = ground.position.z;
		boardMesh.position.set(13, 2.9, ground.position.z - 67.7);
		if (lastScore !== p.score) {
			const ctx = board.image.getContext("2d") as CanvasRenderingContext2D;
			ctx.fillStyle = "#061839";
			ctx.fillRect(0, 0, 1024, 128);
			ctx.fillStyle = "#85edff";
			ctx.font = "italic 900 72px Arial";
			ctx.textAlign = "center";
			ctx.fillText(p.score, 512, 90);
			lastScore = p.score;
			board.needsUpdate = true;
		}
		sun.color.set([0xfff1d5, 0xffd6af, 0xd8ebff][p.venue]);
		bowl.material.color.set([0xffffff, 0xffc6ac, 0xbad9ff][p.venue]);
		sideline.position.z = ground.position.z;
		sideline.position.y =
			end && end.result === "Completion" && t >= end.arrival
				? 0.16 * Math.abs(Math.sin(t * 8))
				: 0;
		for (const pole of uprights) pole.position.z = ground.position.z - 59;
		stripe.position.set(0, 0.008, -5 - p.yards);
		const age = end ? t - end.t : 0;
		const pass = end?.target ? end : undefined;
		const sack = end?.result === "Sack";
		const run = end?.result === "Handoff" ? end : undefined;
		const runner = run?.runner(age);
		const wrap =
			run && run.gain + p.yardLine < 100
				? ease((age - run.contact + 0.06) / 0.51)
				: 0;
		const exchange = run ? ease((age - 0.115) / 0.265) : 0;
		const chase = run ? ease((age - 0.38) / 1.05) : 0;
		const impact = pass ? t - pass.arrival : -10;
		const carry = impact >= 0 ? pass?.runout : undefined;
		const sprint = carry ? ease((impact - 0.13) / 0.53) : 0;
		const stop = carry ? ease((impact - carry.seconds) / 0.44) : 0;
		const down = carry && carry.tackler >= 0 ? stop : 0;
		const clock = pass
			? Math.min(t, pass.arrival)
			: run
				? run.t + Math.min(age, run.contact)
				: Math.min(t, p.deadline);
		const caught = pass?.result === "Interception";
		const touch = ease((impact + 0.37) / 0.37);
		const after = clamp(impact);
		const mark = pass ? pass.point : ([0, 0] as Point);
		const catchPoint = world(mark, pass?.style === "High" ? 2.06 : 1.55);
		const pursuit = pass ? defense(p, pass.marker, pass.arrival) : mark;
		const contest =
			pass &&
			pass.result !== "Completion" &&
			Math.hypot(pursuit[0] - mark[0], pursuit[1] - mark[1]) < 2.3;
		const dx = Math.sign(pursuit[0] - mark[0]) || 1;
		const toward = new T.Vector3(
			loc[0] - mark[0],
			0,
			mark[1] - loc[1],
		).normalize();
		const across = new T.Vector3(toward.z, 0, -toward.x).multiplyScalar(dx);
		catchPoint.addScaledVector(toward, 0.48);
		if (contest) catchPoint.addScaledVector(across, 0.33);
		const facing = Math.atan2(loc[0] - mark[0], mark[1] - loc[1]);
		// Separate the interceptor from the receiver and turn upfield with possession.
		const returnStep = caught ? ease(after) : 0;
		// Let the receiver absorb the pass with a short balance step.
		const settle = pass?.result === "Completion" ? ease(impact / 0.56) : 0;
		const gatherStep = across.clone().multiplyScalar(-0.29 * settle);
		gatherStep.y = -0.075 * Math.sin(settle * Math.PI);
		const returnOffset = toward
			.clone()
			.multiplyScalar(1.25 * returnStep)
			.addScaledVector(across, 0.62 * returnStep);
		for (const id of targets) {
			const wr = offense[id - 1];
			const at = receiver(p, id, clock),
				next = receiver(p, id, clock + 0.08);
			const reaching = pass?.target === id ? touch : 0;
			const prev = receiver(p, id, clock - 0.11);
			const vx = next[0] - prev[0],
				vz = next[1] - prev[1];
			const heading =
				Math.hypot(vx, vz) < 0.01
					? Math.atan2(at[0], -at[1])
					: Math.atan2(-vx, vz);
			const near = receiver(p, id, clock + 0.22),
				past = receiver(p, id, clock - 0.22);
			const lean = clamp((near[0] - 2 * at[0] + past[0] + 2) / 4) * 2 - 1;
			const plant = clamp(
				Math.hypot(
					near[0] - 2 * at[0] + past[0],
					near[1] - 2 * at[1] + past[1],
				) * 0.71,
			);
			const speed = clamp(Math.hypot(vx, vz) / 1.22);
			const turn = Math.atan2(at[0], -at[1]) - heading;
			wr.move(
				at,
				heading + Math.atan2(Math.sin(turn), Math.cos(turn)) * reaching,
				clock,
				0,
				reaching * (1 - after * (caught ? 0.88 : 0.4)),
				speed * (1 - reaching),
				{ lean, plant, look: -lean * 0.59 },
			);
		}
		if (carry && pass) {
			const wr = offense[pass.target - 1];
			const face = Math.atan2(mark[0], -mark[1]);
			const pace = sprint * (1 - stop);
			wr.move(
				carry.runner(impact),
				face * (1 - sprint),
				t,
				0.04 + 0.15 * down,
				0.93 - 0.4 * sprint,
				pace,
			);
			wr.root.rotation.x = -1.24 * down;
		} else if (pass && settle)
			offense[pass.target - 1].root.position.add(gatherStep);
		if (pass && pass.result === "Completion" && pass.gain + p.yardLine >= 100) {
			const celebrate = ease((impact - (carry?.seconds ?? 0)) / 0.5);
			const scorer = offense[pass.target - 1];
			scorer.root.position.y += 0.22 * Math.sin(celebrate * Math.PI);
			scorer.root.rotation.y += celebrate * 1.3;
		}
		const rush = rushIndex(p);
		for (const [i, d] of defenders.entries()) {
			let at = defense(p, i, run ? Math.min(clock, p.deadline) : clock);
			if (run && runner && i === run.tackler) {
				const [x, z] = run.runner(run.contact);
				const join = clamp((age - 0.32) / (run.contact - 0.32));
				at = blend(defense(p, i, run.t + 0.32), [x, z + 0.67], join);
			}
			if (scramble && i === scramble.tackler)
				at = blend(
					defense(p, i, scramble.t),
					[loc[0], loc[1] + 0.7],
					age / scramble.contact,
				);
			const tackle = sack && i === rush;
			const closing = i === rush && clock > p.deadline - 1;
			const challenge = contest && pass.marker === i ? touch : 0;
			if (challenge) {
				at[0] = mix(
					at[0],
					mark[0] + across.x * 0.85 + toward.x * 0.42,
					challenge,
				);
				at[1] = mix(
					at[1],
					mark[1] - across.z * 0.85 - toward.z * 0.42,
					challenge,
				);
			}
			if (challenge) {
				at[0] += returnOffset.x;
				at[1] -= returnOffset.z;
			}
			const line = i < 4 && !closing;
			const before = defense(p, i, clock - 0.09),
				ahead = defense(p, i, clock + 0.09);
			const vx = ahead[0] - before[0],
				vz = ahead[1] - before[1];
			const speed = clamp(Math.hypot(vx, vz) / 1.14);
			const swivel = Math.atan2(at[0], -at[1]);
			const pursuitAngle = Math.atan2(-vx, vz);
			const delta = Math.atan2(
				Math.sin(pursuitAngle - swivel),
				Math.cos(pursuitAngle - swivel),
			);
			const chaseWeight =
				closing || line
					? 0
					: ease((clock - 0.62) / 0.69) *
						speed *
						(i >= 6 && p.scheme === 0 ? 1 : 0.49);
			// Avoid crossing the angular wrap when a corner opens his hips.
			const pivot =
				delta +
				(Math.abs(delta) > 2.45 && Math.sign(delta) !== Math.sign(at[0])
					? -Math.sign(delta) * 2 * Math.PI
					: 0);
			const theta = line ? Math.PI : swivel + pivot * chaseWeight;
			const forward = -vx * Math.sin(theta) + vz * Math.cos(theta);
			const lateral =
				(vx * Math.cos(theta) + vz * Math.sin(theta)) /
				Math.max(0.1, Math.hypot(vx, vz));
			d.move(
				at,
				theta +
					Math.atan2(
						Math.sin(facing + dx * Math.PI * (0.5 + returnStep * 0.5) - theta),
						Math.cos(facing + dx * Math.PI * (0.5 + returnStep * 0.5) - theta),
					) *
						challenge,
				clock + (challenge ? returnStep : 0),
				line ? 0.54 : tackle ? 0.58 * ease(age / 0.6) : 0.06,
				tackle
					? 1
					: line
						? clamp(t * 3)
						: challenge * (1 - after * (caught ? 0.4 : 0.8)),
				line
					? 0.23
					: speed * (1 - challenge) +
							challenge * 0.65 * Math.sin(returnStep * Math.PI),
				{
					block: line,
					back: clamp(0.5 - forward * 2.5),
					lateral,
					look: -delta * chaseWeight * 0.32,
					plant: line ? 0 : 0.45 * (1 - speed),
				},
			);
			if (carry && i >= 4) {
				const at = carry.pursuer(i, impact),
					target = carry.runner(impact);
				const theta = Math.atan2(at[0] - target[0], target[1] - at[1]);
				const yaw = d.root.rotation.y;
				const face =
					yaw +
					Math.atan2(Math.sin(theta - yaw), Math.cos(theta - yaw)) *
						ease(impact / 0.31);
				const hit = i === carry.tackler;
				d.move(
					at,
					face,
					t,
					0.13,
					hit ? ease((impact - carry.seconds + 0.32) / 0.32) : 0,
					ease(impact / 0.3) * (1 - stop),
				);
				if (hit) {
					d.root.rotateX(-0.97 * down);
					d.root.position.y += 0.15 * down;
				}
			}
			if (run && i === run.tackler) {
				d.move(
					at,
					Math.PI,
					t,
					0.18 + wrap * 0.42,
					ease((age - run.contact + 0.4) / 0.42),
					1 - wrap,
				);
				d.root.rotation.x = 0.93 * wrap;
				d.root.position.z -= 0.45 * wrap;
			}
			if (tackle) {
				d.root.position.z += ease(age / 0.74) * 0.67;
				d.root.rotation.x = 1.05 * ease(age / 0.78);
				d.root.position.y += 0.14 * ease(age / 0.78);
			}
		}
		for (let i = 0; i < 7; i++) {
			const at = blockers(p, i, clock);
			const center = i === 2;
			const bend = center
				? mix(1.17, 0.53, ease((t - 0.15) / 0.4))
				: i === 6
					? 0.17
					: 0.45;
			const beaten = !p.blitz && i === [0, 1, 3, 4][p.weak];
			const turn = beaten
				? Math.sign(at[0]) * 1.8 * ease((clock - p.deadline + 1) / 0.8)
				: 0;
			const man = offense[3 + i];
			man.move(
				at,
				turn,
				clock,
				bend,
				clamp(t * 3),
				i === 6 ? 0.45 * (1 - clamp(t / 1.2)) : 0.24,
				{ block: true, back: 1 },
			);
			if (i === 6 && runner && run) {
				const heading =
					p.runSide *
					(2.07 * ease(age / 0.21) * (1 - ease((age - 0.4) / 0.38)) -
						1.16 * ease((age - 0.47) / 0.38) * (1 - ease((age - 0.95) / 0.46)));
				man.move(runner, heading, t, 0.14, 0.69, exchange * (1 - wrap));
				man.root.rotation.x = -1.15 * wrap;
				man.root.position.z -= 0.24 * wrap;
			}
			if (i !== 2 && i < 5) {
				const rival = defenders[i < 2 ? i : i - 1];
				const weight =
					ease((t - 0.2) / 0.43) *
					(1 -
						ease(
							(rival.root.position.distanceTo(man.root.position) - 1) / 0.52,
						));
				const pad = new T.Vector3(0, 1.29 + 0.05 * Math.sin(t * 11 + i), 0);
				const contact = rival.root.position
					.clone()
					.lerp(man.root.position, 0.34)
					.add(pad);
				man.reachHands(contact, weight);
				rival.reachHands(
					man.root.position.clone().lerp(rival.root.position, 0.34).add(pad),
					weight,
				);
			}
		}
		const fall = sack ? ease(age / 0.86) : 0;
		const aim = pass ? ease(age / 0.24) : 0;
		const side = p.weak < 2 ? -1 : 1;
		const pitchBase = pitch - 0.14 * (1 - ease((t - 0.39) / 0.43));
		camera.position.set(
			loc[0] - side * 0.45 * fall,
			1.94 -
				1.67 * fall -
				1.22 * qbFall +
				(scramble ? 0.05 * Math.sin(age * 17) : 0),
			1.3 * fall - loc[1] + 1.35 * qbFall,
		);
		const hit = sack ? ease(age / 0.23) : 0;
		camera.rotation.set(
			mix(mix(pitchBase, 0.06, aim), 0.22, hit) -
				0.47 * Math.sin(fall * Math.PI),
			mix(mix(yaw, facing, aim), -side * 0.4, hit),
			side * 1.18 * fall + qbFall,
			"YXZ",
		);
		if (run && runner) {
			const focus = world(runner, 1.28);
			const start = camera.quaternion.clone();
			camera.position.lerp(
				world([runner[0] + p.runSide * 2.5, runner[1] - 4.6], 2.25),
				chase,
			);
			camera.lookAt(focus);
			camera.quaternion.slerp(start, 1 - ease(age / 0.32));
		}
		camera.updateMatrixWorld();
		const grip = ease((t - 0.39) / 0.21);
		const launch = pass ? ease(age / 0.2) : 0;
		const held = new T.Vector3(
			0.27 * grip + 0.04 * launch,
			-Math.min(0.335, (0.63 / camera.aspect) * 0.83) + 0.25 * launch,
			-0.84 - 0.06 * launch,
		);
		for (const [i, h] of hands.entries()) {
			const s = i ? 1 : -1;
			h.visible = age < (run ? 0.54 : 0.34) || sack;
			h.position.copy(held);
			h.position.x += s * (0.117 + 0.09 * (1 - grip) + launch * 0.16);
			h.position.y -= 0.056 + launch * (i ? 0.18 : 0.35);
			h.rotation.z = s * 0.31;
		}
		ball.position.copy(held).applyMatrix4(camera.matrixWorld);
		if (runner && run) {
			const carry = offense[9].root.localToWorld(
				new T.Vector3(-0.25 * p.runSide * chase, 1.32, -0.435),
			);
			ball.position.lerp(carry, exchange);
			for (const [i, h] of hands.entries()) {
				h.position.copy(camera.worldToLocal(ball.position.clone()));
				h.position.x += (i ? 1 : -1) * 0.12;
				h.position.y -= 0.05 + ease((age - 0.36) / 0.15) * 0.86;
			}
		}
		ball.rotation.set(0.8, 0.25, -0.18);
		ball.quaternion.premultiply(camera.quaternion);
		if (run) ball.quaternion.slerp(offense[9].root.quaternion, exchange);
		if (t < secured) {
			const f = clamp((t - 0.08) / (secured - 0.08));
			const start = new T.Vector3(0, 0.115, -5.03);
			const velocity = ball.position.clone().sub(start);
			velocity.y += 1.48 * (1 - 2 * f);
			const gripRotation = ball.quaternion.clone();
			ball.position.lerpVectors(start, ball.position, f);
			ball.position.y += 1.48 * f * (1 - f);
			spiral(ball, velocity, f * 3.3);
			ball.quaternion.slerp(gripRotation, ease((f - 0.84) / 0.16));
		}
		if (pass) {
			const airborne = pass.flight - windup;
			const f = clamp((age - windup) / airborne);
			const { lift, slope } = arc(airborne, f);
			const origin = new T.Vector3(0.24, 1.85, -0.78).applyAxisAngle(
				new T.Vector3(0, 1, 0),
				facing,
			);
			origin.add(world(loc, 0));
			const air = origin.clone().lerp(catchPoint, f);
			air.y += lift;
			ball.position.lerp(air, ease(age / 0.14));
			const tangent = catchPoint.clone().sub(origin);
			tangent.y += slope;
			const gripRotation = ball.quaternion.clone();
			spiral(ball, tangent, 6.2 * f * airborne);
			ball.quaternion.slerp(gripRotation, 1 - ease(age / 0.14));
			if (impact >= 0) {
				if (pass.result === "Drop" || pass.result === "Deflection") {
					const tip = pass.result === "Deflection";
					ball.position.x += (tip ? -dx * 2.8 : 0.7) * after;
					ball.position.z += 1.4 * after;
					ball.position.y = Math.max(
						0.11,
						1.55 + (tip ? 2.5 : 0.35) * after - 5.5 * after * after,
					);
					ball.rotateZ(after * 9);
				} else {
					ball.position.y -= 0.29 * ease(after * 3);
					ball.position.addScaledVector(
						caught ? across : toward,
						(caught ? 0.15 : -0.12) * ease(after * 3),
					);
					ball.position.add(returnOffset).add(gatherStep);
					if (caught) {
						ball.position.addScaledVector(across, 0.32 * returnStep);
						ball.position.addScaledVector(toward, 0.34 * returnStep);
					}
					ball.rotation.set(0.45, facing, 0);
				}
			}
			if (carry) {
				const carrier = offense[pass.target - 1].root;
				const tuck = carrier.localToWorld(new T.Vector3(0.21, 1.25, -0.35));
				ball.position.lerp(tuck, ease(impact / 0.28));
				ball.quaternion.slerp(carrier.quaternion, sprint);
			}
			// Track behind the spiral, slowing down on the approach to the catch.
			const deep = ease((airborne - 1.08) / 0.76);
			// Leave space behind a long spiral so the camera never overtakes it.
			const follow = mix(
				ease((f - 0.09) / 0.94),
				(f - 0.115 * Math.sin(Math.PI * f)) * ease(f / 0.5),
				deep,
			);
			const view = catchPoint.clone().sub(world(loc, 0)).normalize();
			view.y = 0;
			view.normalize();
			const behind = catchPoint.clone().addScaledVector(view, -4.35);
			if (contest) behind.addScaledVector(across, -1.25);
			behind.y = 2.15;
			camera.position.lerp(behind, follow);
			camera.position.y +=
				0.73 * Math.sin(Math.PI * follow) + deep * lift * 0.56;
			// Weight viewing directions, not positions. The distant receiver would
			// otherwise pull the aim off the nearby ball at the apex.
			const look = ball.position.clone().sub(camera.position).normalize();
			const downfield = catchPoint.clone().sub(camera.position).normalize();
			look.lerp(downfield, 0.31).add(camera.position);
			const old = camera.quaternion.clone();
			camera.lookAt(look);
			camera.quaternion.slerp(old, 1 - ease((age - 0.14) / 0.21));
			if (carry) {
				const target = world(carry.runner(impact), 1 - 0.44 * down);
				const track = ease(impact / 0.72);
				const initial = camera.quaternion.clone();
				camera.position.lerp(
					target.clone().add(new T.Vector3(-Math.sign(mark[0]) * 2, 2.1, 5.3)),
					track,
				);
				camera.lookAt(target);
				camera.quaternion.slerp(initial, 1 - track);
			}
		}
		if (t < 0.32)
			offense[5].reachHands(ball.position, 1 - ease((t - 0.11) / 0.21), true);
		if (run) offense[9].reachHands(ball.position, exchange);
		if (pass && pass.style !== "Away" && touch > 0) {
			const secure = pass.result === "Completion" || caught;
			const gather = touch * (secure ? 1 : 1 - ease(impact / 0.33));
			offense[pass.target - 1].reachHands(
				ball.position,
				gather * (caught ? 1 - ease(impact / 0.24) : 1),
			);
			if (contest)
				defenders[pass.marker].reachHands(
					ball.position,
					gather * (caught ? 1 : 1 - ease(impact / 0.21)),
				);
		}
		if (highlight) {
			for (const h of hands) h.visible = false;
			camera.position
				.copy(ball.position)
				.add(new T.Vector3(ball.position.x > 0 ? -6 : 6, 1.4, -3.7));
			camera.lookAt(ball.position);
		}
		if (film) {
			for (const h of hands) h.visible = false;
			qb.move(loc, yaw, t, 0.1, 0.62, scramble ? 1 : 0);
			if (!end || age < 0.14 || sack || scramble)
				qb.reachHands(ball.position, 1);
			if (scramble) qb.root.rotation.x = qbFall * 1.32;
			if (sack) {
				qb.root.rotation.x = fall * 1.34;
				qb.root.position.z += fall * 0.24;
			}
			const focusZ = Math.max(9, -ball.position.z * 0.77);
			camera.position.set(0, 32, 21 - Math.max(0, focusZ - 20));
			camera.lookAt(0, 0, -focusZ);
		}
		camera.updateMatrixWorld();
		for (const id of targets) {
			pos.copy(offense[id - 1].root.position);
			pos.y += 2.36;
			pos.project(camera);
			const label = labels[id - 1];
			label.hidden =
				(!film && !!end) ||
				pos.z > 1 ||
				Math.abs(pos.x) > 1 ||
				Math.abs(pos.y) > 1;
			label.style.left = `${(pos.x + 1) * 50}%`;
			label.style.top = `${(1 - pos.y) * 50}%`;
		}
		renderer.render(scene, camera);
	};
}
