// The detailed workout campfire: a 72×30 raster scene (like the owl) that
// runs on the fine 125 ms tick so the flame, embers and smoke move smoothly.
// The flame grows with the streak, the trainee shows how the day went.

import { OWL_COLS, OWL_ROWS, noise } from "./ascii";
import { board, fireworks, zzz } from "./companions";
import { ASPECT, Label, PixelFrame, Pt, Raster, centred } from "./raster";
import { Figure, Mat, ball, shadow, tube } from "./shade3d";
import { WorkoutStats, fireLevel } from "./workout";

const STAGE = 64;
const HH = (OWL_ROWS * STAGE * ASPECT) / OWL_COLS;
/** Seconds per fine tick. */
export const CAMP_TICK = 0.125;

/** Smooth value noise in [0, 1]. */
function vnoise(x: number, y: number, seed = 0): number {
	const xi = Math.floor(x);
	const yi = Math.floor(y);
	const fx = x - xi;
	const fy = y - yi;
	const sx = fx * fx * (3 - 2 * fx);
	const sy = fy * fy * (3 - 2 * fy);
	const a = noise(xi, yi, seed);
	const b = noise(xi + 1, yi, seed);
	const c = noise(xi, yi + 1, seed);
	const d = noise(xi + 1, yi + 1, seed);
	return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

const GROUND = 38;
const FX = 25; // fire centre
const FB = 37.4; // flame base
const TX = 41.5; // trainee
const ZOOM = 1.25;

/** Campfire frame; `t` counts fine ticks, `fw` ≥ 0 adds fireworks frame `fw`. */
export function campScene(st: WorkoutStats, t: number, fw = -1): string {
	return campLayers(st, t, fw).text;
}

/** Samples of the flame (1), of its glow on the ground (2), else 0 — what nothing covered later. */
export const CAMP_FIRE = 1;
export const CAMP_GLOW = 2;

/** The campfire for the pixel-art look; `layer` marks flame and glow. */
export function campPixels(st: WorkoutStats, t: number, fw = -1, q = 1): PixelFrame {
	const d = campDraw(st, t, fw, q);
	const { r } = d;
	const glow = r.changedSamples(d.g0, d.g1);
	const fire = r.changedSamples(d.f0, d.f1);
	const glowOver = r.changedSamples(d.g1);
	const fireOver = r.changedSamples(d.f1);
	const layer = new Uint8Array(glow.length);
	for (let k = 0; k < layer.length; k++) layer[k] = fire[k] && !fireOver[k] ? CAMP_FIRE : glow[k] && !glowOver[k] ? CAMP_GLOW : 0;
	return r.pixelsWith(d.labels, layer);
}

/**
 * The scene and, cell for cell, what drew each character: "f" = flame and
 * embers, "g" = the fire's glow on the ground, "." = anything else (and
 * whatever was drawn over the fire later, like the trainee). The Android
 * widget tints by it.
 */
export function campLayers(st: WorkoutStats, t: number, fw = -1): { text: string; mask: string } {
	const d = campDraw(st, t, fw);
	const { r } = d;
	// Which cells the fire drew and nothing covered later.
	const glow = r.changed(d.g0, d.g1);
	const fire = r.changed(d.f0, d.f1);
	const glowOver = r.changed(d.g1);
	const fireOver = r.changed(d.f1);
	const masks: string[] = [];
	for (let row = 0; row < OWL_ROWS; row++) {
		let m = "";
		for (let col = 0; col < OWL_COLS; col++) {
			const k = row * OWL_COLS + col;
			m += fire[k] && !fireOver[k] ? "f" : glow[k] && !glowOver[k] ? "g" : ".";
		}
		masks.push(m);
	}
	// Real characters on top: the streak and the best one, a record banner.
	for (const l of d.labels) {
		if (masks[l.row]) masks[l.row] = masks[l.row].slice(0, l.col) + ".".repeat(l.text.length) + masks[l.row].slice(l.col + l.text.length);
	}
	return { text: r.asciiWith(d.labels), mask: masks.join("\n") };
}

interface CampDraw {
	r: Raster;
	labels: Label[];
	/** Snapshots around the glow and the flame. */
	g0: Float32Array;
	g1: Float32Array;
	f0: Float32Array;
	f1: Float32Array;
}

function campDraw(st: WorkoutStats, t: number, fw: number, q = 1): CampDraw {
	const r = new Raster(OWL_COLS, OWL_ROWS, q);
	r.scaleAround(OWL_COLS / STAGE, 0, 0);
	// Zoomed in: the visible stage is about x 6..58, y 8..43.
	r.scaleAround(ZOOM, 32, 39);
	const s = t * CAMP_TICK;
	const level = fireLevel(st);
	const flick = 0.5 + 0.5 * Math.sin(s * 7.3) * Math.sin(s * 3.1 + 1);

	sky(r, st, s, level);
	// Far forest line and the camp's tent.
	for (let i = 0; i < 11; i++) {
		const x = 4 + i * 5.4 + noise(i, 4, 7) * 3;
		const h = 4.5 + noise(i, 5, 9) * 4;
		r.poly([[x - 2.8, 33.5], [x, 33.5 - h], [x + 2.8, 33.5]], 0.17);
	}
	r.poly([[-1, HH + 1], [-1, 33.2], [20, 32.6], [44, 33.4], [65, 32.8], [65, HH + 1]], 0.07);
	tent(r, level);
	// Ground glow around the fire.
	const g0 = r.snapshot();
	if (level > 0) {
		const rx = 9 + level * 1.7 + flick * 0.6;
		r.ellipse(FX, GROUND + 0.6, rx, 2.4 + level * 0.25, 0.13 + level * 0.018);
		r.ellipse(FX, GROUND + 0.6, rx * 0.6, 1.8 + level * 0.15, 0.2 + level * 0.02 + flick * 0.03);
	}
	const g1 = r.snapshot();
	// The streak board: label spots come back for real characters.
	const sign = board(r, 8, 27.2, 11, 5.4, 5.4);

	smoke(r, s, level);
	// Back stones, logs, the flame, front stones.
	stones(r, s, level, true);
	logs(r, s, level);
	const f0 = r.snapshot();
	if (level > 0) flame(r, s, level);
	embers(r, s, level);
	const f1 = r.snapshot();
	stones(r, s, level, false);

	trainee(r, st, s, level);
	if (fw >= 0) fireworks(r, fw);

	const labels: Label[] = [];
	const put = (text: string, at: Pt) => {
		const x = 32 + (at[0] - 32) * ZOOM;
		const y = 39 + (at[1] - 39) * ZOOM;
		const row = Math.round((y * OWL_COLS) / STAGE / ASPECT);
		if (row < 0 || row >= OWL_ROWS) return;
		labels.push(centred(text, Math.round((x * OWL_COLS) / STAGE), row, OWL_COLS));
	};
	put(st.streak ? ` серия ${st.streak} ` : " огонь погас ", [sign[0], sign[1] - 1]);
	put(` макс ${Math.max(st.bestStreak, st.streak)} `, [sign[0], sign[1] + 1.3]);
	if (st.records.length && (fw >= 0 || Math.floor(s * 1.5) % 3 !== 2)) put(" РЕКОРД! ", [TX, 21]);
	return { r, labels, g0, g1, f0, f1 };
}

function sky(r: Raster, st: WorkoutStats, s: number, level: number) {
	// A cold night shows more stars; a big fire washes them out.
	const n = level === 0 ? 22 : Math.max(6, 18 - level * 2);
	for (let i = 0; i < n * 2 && i < 60; i++) {
		const x = 6 + noise(i, 3, 41) * 52;
		const y = 8 + noise(i, 6, 43) * 18;
		if (x < 17 && y < 16) continue; // the moon
		const tw = vnoise(s * 0.8 + i * 3.7, i, 47);
		if (tw < 0.25) continue;
		r.disk(x, y, tw > 0.8 ? 0.5 : 0.3, tw > 0.8 ? 0.9 : 0.55);
	}
	r.disk(12.5, 12, 2.9, 0.6);
	r.disk(11.3, 11.5, 2.8, 0);
	if (st.streak >= 7) {
		// A shooting star for a strong week.
		const k = (s % 14) / 1.2;
		if (k < 1) r.line([[28 + k * 18, 9 + k * 5], [25.6 + k * 18, 8.3 + k * 5]], 0.28, 0.85);
	}
}

function tent(r: Raster, level: number) {
	r.poly([[48.5, GROUND], [55, 27.5], [61.5, GROUND]], 0.3);
	r.poly([[55, 27.5], [55.5, 26], [56, 27.8]], 0.45); // pole tip
	r.poly([[52.8, GROUND], [55, 31.5], [57.2, GROUND]], level > 0 ? 0.06 : 0);
	r.line([[48.5, GROUND], [55, 27.5], [61.5, GROUND]], 0.22, 0.6);
}

function stones(r: Raster, s: number, level: number, back: boolean) {
	for (let i = 0; i < 12; i++) {
		const a = (i / 12) * Math.PI * 2 + 0.2;
		const y = GROUND + 0.4 + Math.sin(a) * 1.5;
		if (Math.sin(a) < 0 !== back) continue;
		const lit = level > 0 && back ? 0.05 * Math.sin(s * 5 + i) : 0;
		r.ellipse(FX + Math.cos(a) * 7.8, y, 1.1, 0.75, 0.62 + lit);
	}
}

function logs(r: Raster, s: number, level: number) {
	r.capsule([FX - 6.2, GROUND + 1.1], [FX + 5.8, GROUND - 1.3], 0.95, 0.5);
	r.capsule([FX - 5.8, GROUND - 1.3], [FX + 6.2, GROUND + 1.1], 0.95, 0.56);
	r.capsule([FX - 4, GROUND + 0.8], [FX + 4.5, GROUND + 0.4], 0.9, 0.46);
	// Glowing embers in the wood.
	const n = level > 0 ? 9 : 4;
	for (let i = 0; i < n; i++) {
		const x = FX - 5.5 + noise(i, 2, 51) * 11;
		const y = GROUND - 0.6 + noise(i, 3, 53) * 1.4;
		const g = vnoise(s * 2.2 + i * 5, i, 57);
		if (level === 0 && g < 0.55) continue;
		r.disk(x, y, 0.32, g > 0.5 ? 0.98 : 0.7);
	}
}

function flame(r: Raster, s: number, level: number) {
	const H = 3.4 + level * 2.2;
	const W = 3 + level * 0.7;
	r.shade(FX - W - 4, FB - H * 1.35, FX + W + 4, FB + 0.6, (x, y) => {
		const h = (FB - y) / H;
		if (h < -0.05) return -1;
		// The flame leans and sways more near its tip.
		const sway = (Math.sin(s * 2.3 + h * 3.1) * 1.1 + Math.sin(s * 5.1 + h * 6) * 0.35) * h;
		const dx = x - FX - sway;
		const hw = W * Math.pow(Math.max(0, 1 - h * 0.92), 0.75) * (1 + 0.18 * Math.sin(h * 4 - s * 3));
		const turb = vnoise(x * 0.55, y * 0.45 + s * 4.2, 61) - 0.5;
		const d = 1 - Math.abs(dx) / Math.max(0.2, hw) - h * 0.32 + turb * 0.9;
		if (d <= 0) return -1;
		// Hot core in the middle, thinner tongues outside.
		return Math.min(1, 0.28 + d * 1.25 + (h < 0.45 && Math.abs(dx) < hw * 0.35 ? 0.15 : 0));
	});
}

function embers(r: Raster, s: number, level: number) {
	if (level === 0) return;
	const H = 3.4 + level * 2.2;
	const n = 4 + level * 3;
	for (let i = 0; i < n; i++) {
		const life = 2.2 + noise(i, 7, 63) * 1.6;
		const ph = ((s + noise(i, 8, 67) * life) / life) % 1;
		const x = FX + (noise(i, 9, 71) - 0.5) * 6 + Math.sin(s * 1.7 + i * 2) * ph * 2.4 + ph * 3;
		const y = FB - H * 0.5 - ph * (H + 10);
		if (y < 8) continue;
		r.disk(x, y, ph < 0.6 ? 0.34 : 0.26, ph < 0.6 ? 0.95 : 0.55);
	}
}

function smoke(r: Raster, s: number, level: number) {
	const top = level > 0 ? FB - (3.4 + level * 2.2) * 1.1 : GROUND - 1.5;
	const puffs = level > 0 ? 6 : 5;
	for (let k = 0; k < puffs; k++) {
		const ph = (s * (level > 0 ? 0.22 : 0.14) + k / puffs) % 1;
		const y = top - ph * (level > 0 ? 15 : 17);
		if (y < 8) continue;
		const x = FX + Math.sin(ph * 5 + s * 0.4 + k) * (0.6 + ph * 1.8) + ph * 5;
		const rad = (level > 0 ? 0.9 : 0.5) + ph * 2.3;
		r.ellipse(x, y, rad, rad * 0.75, (level > 0 ? 0.2 : 0.26) * (1 - ph * 0.8));
	}
}

/** The trainee is drawn bigger than the rest of the camp so his solids read as 3D (push-ups most of all). */
const TK_PUSH = 1.8;
const TK_REST = 1.45;

/**
 * The trainee as lit solids (shade3d): push-ups after a workout, warming his
 * hands at the fire on a rest day, asleep by a dead fire. Seen from the side
 * and a little from the front, so the far arm and leg show behind, darker.
 */
function trainee(r: Raster, st: WorkoutStats, s: number, level: number) {
	r.resetTransform();
	r.scaleAround(OWL_COLS / STAGE, 0, 0);
	r.scaleAround(ZOOM, 32, 39);
	r.scaleAround(st.trainedToday ? TK_PUSH : TK_REST, TX, GROUND);
	const skin: Mat = { v: 0.95, amb: 0.5, spec: 0.3 };
	const cloth: Mat = { v: 0.8, amb: 0.5, spec: 0.1 };
	const farSkin: Mat = { v: 0.62, amb: 0.6 };
	const farCloth: Mat = { v: 0.5, amb: 0.6 };
	const lerp = (a: Pt, b: Pt, k: number): Pt => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
	const G = GROUND;
	if (st.trainedToday) {
		// Push-ups facing the fire: down slowly, up quicker, a short rest at the top.
		const ph = (s * 0.55) % 1;
		const d = ph < 0.45 ? (1 - Math.cos((ph / 0.45) * Math.PI)) / 2 : ph < 0.75 ? (1 + Math.cos(((ph - 0.45) / 0.3) * Math.PI)) / 2 : 0;
		const x0 = TX - 1;
		const feet: Pt = [x0 + 6.2, G - 0.55];
		const hand: Pt = [x0 - 4.3, G - 0.35];
		const sh: Pt = [x0 - 4, G - 4.1 + d * 2.35];
		const hip = lerp(feet, sh, 0.52);
		const knee = lerp(feet, hip, 0.5);
		const elbow = (o: number): Pt => [sh[0] + 0.5 + d * 1.5 + o, (sh[1] + hand[1]) / 2 - d * 0.9 - o * 0.4];
		shadow(r, x0 + 1, G + 0.15, 6.8 - d, 0.55);
		// Far arm and leg behind the body.
		const back = new Figure(r, 0.32);
		const fo: Pt = [0.55, -0.45];
		const fsh: Pt = [sh[0] + fo[0], sh[1] + fo[1]];
		const fhand: Pt = [hand[0] + 0.5, hand[1] - 0.2];
		back.limb([fsh, elbow(0.5), fhand], [0.6, 0.52, 0.42], farSkin)
			.limb([[hip[0] + fo[0], hip[1] + fo[1]], [knee[0] + 0.4, knee[1] - 0.35], [feet[0] + 0.4, feet[1] - 0.25]], [0.8, 0.6, 0.45], farCloth)
			.draw();
		// Body: legs, shorts, back, shoulders.
		const body = new Figure(r, 0.34);
		body.limb([hip, knee, feet], [0.85, 0.66, 0.48], cloth)
			.ball(feet[0] + 0.5, feet[1] + 0.1, 0.75, 0.45, { v: 0.55, amb: 0.5 })
			.ball(hip[0], hip[1] - 0.1, 1.25, 1.05, cloth) // seat
			.tube(hip, lerp(hip, sh, 0.6), 1.05, 1.3, skin) // waist to back
			.ball(sh[0] + 1.3, sh[1] + 0.25, 1.75, 1.3, skin, -0.15) // chest
			.ball(sh[0], sh[1], 1.05, 0.95, skin) // shoulder
			.tube([sh[0] - 0.4, sh[1] - 0.2], [sh[0] - 1.3, sh[1] - 0.6], 0.55, 0.5, skin) // neck
			.draw();
		const arm = new Figure(r, 0.3);
		arm.limb([sh, elbow(0), hand], [0.66, 0.56, 0.46], skin).ball(hand[0] - 0.3, hand[1] + 0.05, 0.55, 0.38, skin).draw();
		const hx = sh[0] - 2.1;
		const hy = sh[1] - 0.8 + d * 0.25;
		new Figure(r, 0.3)
			.ball(hx, hy, 1.3, 1.2, skin)
			.ball(hx + 0.35, hy - 0.55, 1.15, 0.75, { v: 0.3, amb: 0.7 }) // hair
			.then(() => r.disk(hx - 0.75, hy + 0.05, 0.2, 0.05))
			.draw();
		// Sweat flying off at the top of each rep.
		if (ph > 0.75 && ph < 0.95) for (const k of [0, 1]) r.disk(hx + 0.4 + k * 0.9, hy - 1.7 - (ph - 0.75) * 6 - k * 0.6, 0.22, 0.9);
	} else if (level > 0) {
		// Rest day: on a stump, warming his hands at the fire, breathing.
		const b = Math.sin(s * 1.3) * 0.2;
		const reach = Math.sin(s * 0.7) * 0.35;
		tube(r, [TX + 0.2, G], [TX + 0.2, G - 2.4], 1.9, 1.8, { v: 0.5, amb: 0.5 });
		r.ellipse(TX + 0.2, G - 2.4, 1.8, 0.45, 0.62);
		const hip: Pt = [TX, G - 3.2];
		const neck: Pt = [TX - 0.7, hip[1] - 4.6 + b];
		const knee: Pt = [TX - 3.2, G - 3.4];
		const back = new Figure(r, 0.32);
		back.limb([[hip[0] + 0.5, hip[1] - 0.3], [knee[0] + 0.6, knee[1] - 0.3], [knee[0] + 0.2, G - 0.3]], [0.8, 0.62, 0.45], farCloth)
			.limb([[neck[0] + 0.4, neck[1] + 0.6], [neck[0] - 2.2, neck[1] + 2.4], [neck[0] - 4.4 - reach, neck[1] + 1.9]], [0.5, 0.45, 0.38], farSkin)
			.draw();
		new Figure(r, 0.34)
			.limb([hip, knee, [knee[0] - 0.3, G - 0.3]], [0.85, 0.65, 0.48], cloth)
			.ball(knee[0] - 0.7, G - 0.1, 0.8, 0.4, { v: 0.55 })
			.tube(hip, neck, 1.3, 1.5, cloth) // back in a shirt
			.ball(neck[0], neck[1] + 0.9, 1.1, 1, cloth)
			.draw();
		new Figure(r, 0.3)
			.limb([[neck[0], neck[1] + 0.9], [neck[0] - 2, neck[1] + 2.9], [neck[0] - 4.6 - reach, neck[1] + 2.4]], [0.55, 0.48, 0.4], cloth)
			.ball(neck[0] - 5 - reach, neck[1] + 2.3, 0.5, 0.42, skin)
			.ball(neck[0] - 0.5, neck[1] - 1.5, 1.3, 1.25, skin)
			.ball(neck[0] - 0.1, neck[1] - 2.1, 1.15, 0.75, { v: 0.3, amb: 0.7 })
			.draw();
	} else {
		// The fire is out: asleep on the ground under a blanket, snoring.
		const b = Math.sin(s * 1.1) * 0.15;
		shadow(r, TX + 1, G + 0.1, 6.5, 0.5);
		new Figure(r, 0.32)
			.limb([[TX - 2.2, G - 1.1], [TX + 3, G - 1.3 - b], [TX + 7, G - 0.9]], [1.2, 1.35 + b * 0.5, 0.8], { v: 0.6, amb: 0.5 })
			.ball(TX - 3.9, G - 1.25, 1.3, 1.15, skin)
			.ball(TX - 4.2, G - 1.9, 1.15, 0.7, { v: 0.3, amb: 0.7 })
			.draw();
		r.resetTransform();
		r.scaleAround(OWL_COLS / STAGE, 0, 0);
		r.scaleAround(ZOOM, 32, 39);
		zzz(r, TX - 5, G - 5, s * 4);
	}
	r.resetTransform();
	r.scaleAround(OWL_COLS / STAGE, 0, 0);
	r.scaleAround(ZOOM, 32, 39);
}
