// The detailed workout campfire: a 72×30 raster scene (like the owl) that
// runs on the fine 125 ms tick so the flame, embers and smoke move smoothly.
// The flame grows with the streak, the trainee shows how the day went.

import { OWL_COLS, OWL_ROWS, noise } from "./ascii";
import { board, fireworks, zzz } from "./companions";
import { ASPECT, Pt, Raster } from "./raster";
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

/**
 * The scene and, cell for cell, what drew each character: "f" = flame and
 * embers, "g" = the fire's glow on the ground, "." = anything else (and
 * whatever was drawn over the fire later, like the trainee). The Android
 * widget tints by it.
 */
export function campLayers(st: WorkoutStats, t: number, fw = -1): { text: string; mask: string } {
	const r = new Raster(OWL_COLS, OWL_ROWS);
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

	// Which cells the fire drew and nothing covered later.
	const glow = r.changed(g0, g1);
	const fire = r.changed(f0, f1);
	const glowOver = r.changed(g1);
	const fireOver = r.changed(f1);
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
	const rows = r.toString().split("\n");
	const put = (text: string, at: Pt) => {
		const x = 32 + (at[0] - 32) * ZOOM;
		const y = 39 + (at[1] - 39) * ZOOM;
		const col = Math.round((x * OWL_COLS) / STAGE);
		const row = Math.round((y * OWL_COLS) / STAGE / ASPECT);
		const line = rows[row];
		if (!line) return;
		const c0 = Math.max(0, Math.min(OWL_COLS - text.length, col - Math.floor(text.length / 2)));
		rows[row] = line.slice(0, c0) + text + line.slice(c0 + text.length);
		masks[row] = masks[row].slice(0, c0) + ".".repeat(text.length) + masks[row].slice(c0 + text.length);
	};
	put(st.streak ? ` серия ${st.streak} ` : " огонь погас ", [sign[0], sign[1] - 1]);
	put(` макс ${Math.max(st.bestStreak, st.streak)} `, [sign[0], sign[1] + 1.3]);
	if (st.records.length && (fw >= 0 || Math.floor(s * 1.5) % 3 !== 2)) put(" РЕКОРД! ", [TX, 21]);
	return { text: rows.join("\n"), mask: masks.join("\n") };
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

/** Which exercise the trainee does today (changes daily). */
function drillOf(st: WorkoutStats): number {
	let h = 0;
	for (const ch of st.today) h = (h * 31 + ch.charCodeAt(0)) | 0;
	return Math.abs(h) % 3;
}

function trainee(r: Raster, st: WorkoutStats, s: number, level: number) {
	const V = 0.86;
	const limb = (a: Pt, b: Pt, w = 0.62) => r.capsule(a, b, w, V);
	const at = (p: Pt, len: number, ang: number): Pt => [p[0] + Math.sin(ang) * len, p[1] + Math.cos(ang) * len];
	if (st.trainedToday) {
		const drill = drillOf(st);
		const ph = s * 2.4;
		if (drill === 0) {
			// Jumping jacks.
			const a = (1 - Math.cos(ph)) / 2;
			const lift = Math.abs(Math.sin(ph)) * 0.9;
			const hip: Pt = [TX, GROUND - 6 - lift];
			const neck: Pt = [TX, hip[1] - 5.2];
			for (const k of [-1, 1]) {
				limb(hip, at(hip, 6, k * (0.1 + 0.32 * a)));
				const sh: Pt = [TX + k * 0.5, neck[1] + 0.6];
				const ang = k * (0.25 + 2.65 * a);
				const el = at(sh, 2.6, ang);
				limb(sh, el, 0.55);
				limb(el, at(el, 2.5, ang + k * 0.2 * (1 - a)), 0.5);
			}
			limb(hip, neck, 0.95);
			r.disk(TX, neck[1] - 1.9, 1.55, V);
		} else if (drill === 1) {
			// Squats, arms out front.
			const d = (1 - Math.cos(ph * 0.8)) / 2;
			const hip: Pt = [TX + 1.4 * d, GROUND - 6 + d * 2.8];
			const knee: Pt = [TX - 1.6 * d, GROUND - 3.1 + d * 0.2];
			for (const k of [-0.5, 0.5]) {
				limb([hip[0] + k, hip[1]], [knee[0] + k, knee[1]]);
				limb([knee[0] + k, knee[1]], [TX + k * 1.4 - 0.4, GROUND - 0.3]);
			}
			const neck: Pt = [hip[0] - 1.8 * d, hip[1] - 5];
			limb(hip, neck, 0.95);
			limb([neck[0], neck[1] + 0.7], [neck[0] - 4.6, neck[1] + 0.9 + d * 0.4], 0.55);
			r.disk(neck[0] - 0.2, neck[1] - 1.9, 1.55, V);
		} else {
			// Push-ups facing the fire.
			const d = (1 - Math.cos(ph * 0.9)) / 2;
			const feet: Pt = [TX + 5, GROUND - 0.4];
			const sh: Pt = [TX - 4.4, GROUND - 3.6 + d * 2];
			limb(feet, sh, 0.85);
			const hand: Pt = [TX - 4.6, GROUND - 0.3];
			const el: Pt = [sh[0] + 0.8 + d * 1.2, (sh[1] + hand[1]) / 2 - d * 0.3];
			limb(sh, el, 0.55);
			limb(el, hand, 0.5);
			r.disk(sh[0] - 1.9, sh[1] - 0.6 + d * 0.2, 1.5, V);
		}
		// Kettlebell by the feet.
		r.disk(TX + 7.6, GROUND - 1, 1.15, 0.72);
		r.frame(TX + 6.9, GROUND - 3.2, TX + 8.3, GROUND - 2, 0.35, 0.7);
	} else if (level > 0) {
		// Sitting on a stump, warming hands at the fire, breathing.
		const b = Math.sin(s * 1.3) * 0.25;
		r.rect(TX - 1.8, GROUND - 2.4, TX + 2, GROUND, 0.42);
		const hip: Pt = [TX, GROUND - 2.8];
		const neck: Pt = [TX - 0.6, hip[1] - 5 + b];
		limb([hip[0] - 0.2, hip[1]], [TX - 3.3, GROUND - 3]);
		limb([TX - 3.3, GROUND - 3], [TX - 3.6, GROUND - 0.3]);
		limb(hip, neck, 0.95);
		const reach = Math.sin(s * 0.7) * 0.4;
		limb([neck[0], neck[1] + 0.8], [neck[0] - 4.8 - reach, neck[1] + 2.2], 0.55);
		r.disk(neck[0] - 0.2, neck[1] - 1.9, 1.55, V);
	} else {
		// Lying in the cold, snoring.
		const b = Math.sin(s * 1.1) * 0.18;
		r.capsule([TX - 3, GROUND - 0.9], [TX + 5, GROUND - 0.9 - b], 0.95, 0.8);
		r.capsule([TX + 5, GROUND - 0.9], [TX + 9, GROUND - 0.6], 0.6, 0.8);
		r.disk(TX - 4.7, GROUND - 1.4, 1.5, V);
		zzz(r, TX - 4, GROUND - 5, s * 4);
	}
}
