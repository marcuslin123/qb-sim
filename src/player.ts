import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { clamp, mix, type Point } from "./play";

const navy = 0x091831,
	ice = 0xe5eef7,
	cyan = 0x4adfff,
	red = 0xda1825;
const V = T.Vector3;
const suit = new T.MeshStandardMaterial({
	vertexColors: true,
	roughness: 0.56,
});
const down = new V(0, -1, 0);
const shapeCache = new Map<string, T.BufferGeometry>();
// Elliptical sections follow the contours of the pads, cloth and limbs.
function loft(rows: number[][], sides = 12) {
	const g = new T.BufferGeometry(),
		xyz: number[] = [],
		idx: number[] = [];
	for (const [j, [y, width, depth, z = 0]] of rows.entries()) {
		for (let i = 0; i < sides; i++) {
			const a = (i * 2 * Math.PI) / sides;
			xyz.push(width * Math.cos(a), y, z + depth * Math.sin(a));
			if (j) {
				const b = (j - 1) * sides + i,
					c = (j - 1) * sides + ((i + 1) % sides);
				idx.push(b, b + sides, c, c, b + sides, c + sides);
			}
		}
	}
	const top = xyz.length / 3 - sides;
	for (let i = 1; i < sides - 1; i++)
		idx.push(0, i, i + 1, top, top + i + 1, top + i);
	g.setIndex(idx);
	g.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
	g.computeVertexNormals();
	return g;
}

// Solve a two-bone chain in its parent's coordinates, keeping the elbow or
// knee on the pole side. Target distances are clamped to anatomical reach.
function solve(
	upper: T.Bone,
	lower: T.Bone,
	tip: T.Vector3,
	pole: T.Vector3,
	length: number,
) {
	const delta = tip.sub(upper.position);
	const dist = T.MathUtils.clamp(delta.length(), 0.04, 2 * length - 0.0001);
	delta.normalize();
	const bend = pole
		.addScaledVector(delta, -pole.dot(delta))
		.normalize()
		.multiplyScalar(Math.sqrt(length * length - dist * dist * 0.25));
	const mid = delta.multiplyScalar(0.5 * dist);
	upper.quaternion.setFromUnitVectors(down, mid.clone().add(bend).normalize());
	lower.quaternion
		.setFromUnitVectors(down, mid.sub(bend).normalize())
		.premultiply(upper.quaternion.clone().invert());
}
export type Motion = {
	lateral?: number;
	back?: number;
	plant?: number;
	lean?: number;
	look?: number;
	block?: boolean;
};
export function player(defense: boolean, number: number) {
	const root = new T.Group(),
		bones: T.Bone[] = [];
	function joint(name: string, parent: T.Bone | null, x: number, y: number) {
		const b = new T.Bone();
		b.name = name;
		b.position.set(x, y, 0);
		parent?.add(b);
		bones.push(b);
		return b;
	}
	const hips = joint("pelvis", null, 0, 1),
		chest = joint("spine", hips, 0, 0),
		head = joint("neck", chest, 0, 0.63);
	const big = number >= 60 && number !== 81 && number !== 85;
	const wide = big ? 1.16 : 1;
	const limbs = [-1, 1].map((s) => {
		const thigh = joint("hip", hips, s * 0.118 * wide, 0);
		const calf = joint("knee", thigh, 0, -0.475);
		const foot = joint("ankle", calf, 0, -0.475);
		const arm = joint("shoulder", chest, s * 0.286 * wide, 0.505);
		const elbow = joint("elbow", arm, 0, -0.35);
		const wrist = joint("wrist", elbow, 0, -0.35);
		return { s, thigh, calf, foot, arm, elbow, wrist };
	});
	hips.updateMatrixWorld(true);
	const jersey = defense ? red : 0x1549d0,
		helmet = defense ? ice : 0x123fb5,
		stripe = defense ? navy : cyan;
	const tone = number % 4,
		skin = [0x8f4c32, 0x542c20, 0xb8724c, 0x703820][tone];
	const key = [defense, big, tone].join("-");
	let geo = shapeCache.get(key);
	if (!geo) {
		const pieces: T.BufferGeometry[] = [];
		function piece(
			b: T.Bone,
			color: number,
			g: T.BufferGeometry,
			x = 0,
			y = 0,
			z = 0,
		) {
			g.deleteAttribute("uv");
			g.translate(x, y, z);
			g.applyMatrix4(b.matrixWorld);
			const count = g.getAttribute("position").count;
			const colors = new Float32Array(count * 3),
				indices = new Uint16Array(count * 4),
				weights = new Float32Array(count * 4);
			const tint = new T.Color(color),
				index = bones.indexOf(b);
			for (let i = 0; i < count; i++) {
				tint.toArray(colors, i * 3);
				indices[i * 4] = index;
				weights[i * 4] = 1;
			}
			g.setAttribute("color", new T.BufferAttribute(colors, 3));
			g.setAttribute("skinIndex", new T.BufferAttribute(indices, 4));
			g.setAttribute("skinWeight", new T.BufferAttribute(weights, 4));
			pieces.push(g);
		}
		function oval(
			b: T.Bone,
			color: number,
			x: number,
			y: number,
			z: number,
			w: number,
			h: number,
			d: number,
		) {
			piece(b, color, new T.SphereGeometry(0.5, 12, 8).scale(w, h, d), x, y, z);
		}
		function bar(
			b: T.Bone,
			color: number,
			x: number,
			y: number,
			z: number,
			w: number,
			h: number,
			d: number,
		) {
			piece(b, color, new T.BoxGeometry(w, h, d), x, y, z);
		}
		piece(
			hips,
			helmet,
			loft([
				[-0.14, 0.155, 0.125],
				[-0.07, 0.228, 0.171, 0.018],
				[0.066, 0.21, 0.155],
			]).scale(wide, 1, wide),
		);
		piece(
			chest,
			jersey,
			loft(
				[
					[0, 0.204, 0.156],
					[0.09, 0.21, 0.15],
					[0.18, 0.202, 0.152],
					[0.34, 0.25, 0.175],
					[0.48, 0.31, 0.184],
					[0.556, 0.34, 0.155],
					[0.601, 0.225, 0.138],
					[0.625, 0.11, 0.1],
				],
				20,
			).scale(wide, 1, wide),
		);
		piece(
			chest,
			navy,
			loft([
				[0.001, 0.217, 0.164],
				[0.052, 0.219, 0.161],
			]).scale(wide, 1, wide),
		);
		bar(chest, ice, 0, 0.025, 0.166 * wide, 0.075, 0.032, 0.01);
		oval(chest, skin, 0, 0.63, 0, 0.197, 0.24, 0.205);
		oval(chest, helmet, 0, 0.599, 0, 0.351, 0.05, 0.265);
		// Shell, visor, facemask, chin guard, helmet bumpers and vents.
		oval(head, skin, 0, 0.102, -0.064, 0.259, 0.293, 0.239);
		piece(
			head,
			helmet,
			loft(
				[
					[0.026, 0.121, 0.136, -0.019],
					[0.095, 0.168, 0.183, -0.023],
					[0.21, 0.18, 0.21, -0.035],
					[0.286, 0.157, 0.181, -0.026],
					[0.344, 0.104, 0.127, -0.02],
					[0.364, 0.04, 0.065, -0.016],
				],
				20,
			),
		);
		oval(head, defense ? red : cyan, 0, 0.19, -0.026, 0.077, 0.372, 0.466);
		bar(head, ice, 0, 0.067, 0.148, 0.153, 0.035, 0.021);
		oval(head, 0x071627, 0, 0.158, -0.18, 0.321, 0.137, 0.165);
		oval(head, 0x275470, 0, 0.188, -0.204, 0.27, 0.023, 0.115);
		bar(head, navy, 0, 0.134, -0.25, 0.309, 0.017, 0.026);
		bar(head, navy, 0, 0.056, -0.25, 0.279, 0.017, 0.024);
		oval(head, ice, 0, 0.019, -0.171, 0.13, 0.087, 0.092);
		for (const { s, thigh, calf, foot, arm, elbow, wrist } of limbs) {
			oval(head, helmet, s * 0.142, 0.104, -0.062, 0.079, 0.18, 0.159);
			oval(head, navy, s * 0.18, 0.111, -0.068, 0.016, 0.054, 0.053);
			bar(head, navy, s * 0.131, 0.093, -0.248, 0.015, 0.092, 0.022);
			bar(head, navy, s * 0.143, 0.085, -0.175, 0.013, 0.021, 0.168);
			bar(head, 0x243044, s * 0.069, 0.285, 0.131, 0.026, 0.014, 0.016);
			piece(
				arm,
				jersey,
				loft([
					[-0.187, 0.11, 0.115],
					[-0.08, 0.131, 0.151],
					[0.025, 0.14, 0.148],
					[0.087, 0.114, 0.111],
					[0.113, 0.037, 0.048],
				]).scale(wide, 1, wide),
			);
			piece(
				arm,
				helmet,
				loft([
					[-0.184, 0.114, 0.118],
					[-0.126, 0.127, 0.14],
				]).scale(wide, 1, wide),
			);
			piece(
				arm,
				stripe,
				loft([
					[-0.16, 0.125, 0.137],
					[-0.145, 0.127, 0.141],
				]).scale(wide, 1, wide),
			);
			piece(
				arm,
				skin,
				loft([
					[-0.38, 0.071, 0.069],
					[-0.288, 0.092, 0.098],
					[-0.212, 0.104, 0.099],
					[-0.14, 0.086, 0.085],
				]).scale(wide, 1, wide),
			);
			oval(elbow, skin, 0, 0, 0, 0.153, 0.156, 0.164);
			piece(
				elbow,
				skin,
				loft([
					[-0.346, 0.051, 0.055],
					[-0.18, 0.074, 0.076],
					[-0.086, 0.087, 0.085],
					[0, 0.073, 0.07],
				]),
			);
			piece(
				elbow,
				number % 2 ? ice : navy,
				loft([
					[-0.35, 0.06, 0.059],
					[-0.271, 0.065, 0.066],
				]),
			);
			oval(wrist, helmet, 0, -0.044, 0, 0.131, 0.165, 0.088);
			for (let n = 0; n < 4; n++)
				oval(
					wrist,
					helmet,
					(n - 1.5) * 0.029,
					-0.119,
					-0.015,
					0.033,
					0.104,
					0.049,
				);
			oval(wrist, stripe, -s * 0.059, -0.047, -0.031, 0.044, 0.095, 0.043);
			piece(
				thigh,
				helmet,
				loft([
					[-0.465, 0.094, 0.105],
					[-0.357, 0.116, 0.123],
					[-0.2, 0.129, 0.153],
					[-0.08, 0.133, 0.155],
					[0.023, 0.104, 0.118],
				]).scale(wide, 1, wide),
			);
			bar(
				thigh,
				defense ? red : cyan,
				s * 0.123 * wide,
				-0.219,
				0,
				0.014,
				0.304,
				0.052,
			);
			oval(calf, helmet, 0, 0.025, -0.016, 0.2, 0.206, 0.213);
			piece(
				calf,
				skin,
				loft([
					[-0.251, 0.078, 0.081, 0.016],
					[-0.134, 0.091, 0.096, 0.023],
					[0, 0.083, 0.082],
				]),
			);
			piece(
				calf,
				ice,
				loft([
					[-0.489, 0.061, 0.071],
					[-0.38, 0.064, 0.068],
					[-0.218, 0.087, 0.092, 0.014],
					[-0.139, 0.094, 0.102, 0.02],
				]),
			);
			piece(
				calf,
				navy,
				loft([
					[-0.2, 0.093, 0.101, 0.017],
					[-0.173, 0.096, 0.106, 0.02],
				]),
			);
			piece(
				foot,
				navy,
				loft([
					[-0.087, 0.086, 0.173, -0.081],
					[-0.036, 0.088, 0.185, -0.09],
					[0.015, 0.076, 0.128, -0.032],
					[0.051, 0.067, 0.084, 0],
				]),
			);
			bar(foot, stripe, 0, -0.084, -0.083, 0.139, 0.016, 0.289);
			for (const x of [-0.046, 0.046])
				for (const z of [-0.175, 0.021])
					bar(foot, navy, x, -0.101, z, 0.027, 0.03, 0.034);
		}
		geo = mergeGeometries(pieces);
		geo.boundingSphere = new T.Sphere(new V(0, 1, 0), 1.55);
		shapeCache.set(key, geo);
	}
	const mesh = new T.SkinnedMesh(geo, suit);
	const base = geo,
		kits = [base];
	mesh.add(hips);
	mesh.bind(new T.Skeleton(bones));
	mesh.castShadow = true;
	mesh.boundingSphere = new T.Sphere(new V(0, 1, 0), 1.6);
	root.add(mesh);
	const canvas = document.createElement("canvas");
	canvas.width = 256;
	canvas.height = 224;
	const c = canvas.getContext("2d") as CanvasRenderingContext2D;
	c.textAlign = "center";
	c.fillStyle = "white";
	c.font = "900 27px Arial";
	c.fillText(defense ? "GUARD" : "B O L T S", 128, 32);
	c.font = "900 205px Arial";
	c.strokeStyle = defense ? "#651927" : "#04184e";
	c.lineWidth = 7;
	c.strokeText(String(number), 128, 203);
	c.fillText(String(number), 128, 203);
	const map = new T.CanvasTexture(canvas);
	map.colorSpace = T.SRGBColorSpace;
	map.anisotropy = 4;
	const decal = new T.Mesh(
		new T.PlaneGeometry(0.346 * wide, 0.342),
		new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
	);
	decal.position.set(0, 0.367, 0.186 * wide);
	chest.add(decal);
	const front = decal.clone();
	front.position.z *= -1;
	front.rotation.y = Math.PI;
	chest.add(front);
	const shadow = new T.Mesh(
		new T.CircleGeometry(0.49, 20),
		new T.MeshBasicMaterial({
			color: 0x00151c,
			transparent: true,
			opacity: 0.31,
			depthWrite: false,
		}),
	);
	shadow.rotation.x = -Math.PI / 2;
	shadow.scale.y = 0.67;
	function reachHands(target: T.Vector3, weight: number, one = false) {
		if (weight <= 0) return;
		const local = chest.worldToLocal(target.clone());
		for (const { arm, elbow, wrist, s } of limbs) {
			if (one && s === -1) continue;
			const q = arm.quaternion.clone(),
				e = elbow.quaternion.clone();
			const point = local.clone();
			point.x += s * (one ? 0.032 : 0.116);
			solve(arm, elbow, point, new V(s * 0.61, -1, 0.34), 0.35);
			arm.quaternion.slerp(q, 1 - weight);
			elbow.quaternion.slerp(e, 1 - weight);
			wrist.rotation.x = 0.4 * weight;
		}
	}
	return {
		root,
		shadow,
		reachHands,
		kit(index: number) {
			if (!kits[index]) {
				const variant = base.clone(),
					attr = variant.getAttribute("color"),
					color = new T.Color();
				for (let i = 0; i < attr.count; i++) {
					color.fromBufferAttribute(attr, i);
					const hex = color.getHex();
					if (hex === 0x1549d0 || hex === 0x123fb5) {
						color.set(index === 1 ? 0x0c192f : 0x5821bf);
						attr.setXYZ(i, color.r, color.g, color.b);
					}
				}
				kits[index] = variant;
			}
			mesh.geometry = kits[index];
		},
		move(
			point: Point,
			yaw: number,
			t: number,
			crouch = 0,
			reach = 0,
			run = 1,
			motion: Motion = {},
		) {
			const {
				plant = 0,
				lean = 0,
				lateral = 0,
				back = 0,
				look = 0,
				block = false,
			} = motion;
			const active = clamp(t * 7),
				speed = run * active;
			const phase = t * (block ? 1.62 : 2.31) + number * 0.137;
			const pulse = Math.sin(phase * Math.PI * 2);
			const drive = block ? reach * (0.5 + 0.5 * Math.sin(14 * t + number)) : 0;
			root.position.set(point[0], 0, -point[1]);
			root.rotation.set(0, yaw, 0);
			shadow.position.set(point[0], 0.012, -point[1]);
			hips.position.set(
				0.027 * pulse * speed,
				0.986 -
					0.23 * crouch -
					0.096 * plant -
					0.029 * drive +
					0.044 * speed * pulse * pulse,
				0,
			);
			chest.rotation.set(
				-crouch - 0.16 * speed - 0.19 * plant - 0.07 * drive,
				0.166 * speed * pulse,
				-lean * 0.29,
			);
			head.rotation.set(
				crouch * 0.76 + 0.11 * speed,
				look - chest.rotation.y * 0.72,
				lean * 0.14,
			);
			for (const { thigh, calf, foot, arm, elbow, wrist, s } of limbs) {
				const u = (phase + (s < 0 ? 0.5 : 0)) % 1;
				const swing = clamp((u - 0.31) / 0.69);
				const lift = Math.sin(swing * Math.PI);
				const stride =
					u < 0.31 ? u / 0.31 - 0.5 : 0.5 - swing * swing * (3 - 2 * swing);
				const step = stride * 0.81 * speed;
				const setFoot = plant * (s * lean < 0 ? 1 : 0.24);
				const rise = lift * (1 - setFoot);

				const z =
					step * (1 - 2 * back) * (1 - Math.abs(lateral)) +
					0.25 * rise * speed * (1 - back) +
					s * (0.06 + 0.155 * crouch) * (1 - speed);
				const ankle = new V(
					s * (0.152 + 0.129 * crouch + 0.085 * plant) - step * lateral,
					0.1 + 0.41 * rise * speed * (1 - 0.6 * back),
					z,
				).sub(hips.position);
				solve(
					thigh,
					calf,
					ankle,
					new V(s * (0.18 + crouch * 0.65), 0, -1),
					0.475,
				);
				foot.quaternion
					.copy(thigh.quaternion)
					.multiply(calf.quaternion)
					.invert();
				foot.rotateX(-rise * 0.86 * speed);
				foot.rotateY(-s * 0.14);
				const pump = s * pulse * speed * (1 - 2 * back);
				arm.rotation.set(
					mix(-0.28 + pump * 0.82, 0.45 + drive * 0.21, reach) + crouch * 0.7,
					0,
					s * (0.14 - 0.22 * reach),
				);
				elbow.rotation.set(
					mix(0.68 + speed * 0.81, 0.93 - drive * 0.33, reach),
					0,
					-s * 0.26 * reach,
				);
				wrist.rotation.set(0.08, 0, 0);
			}
		},
	};
}
