// Companions for the writing scene: instead of the owl, a wolf, a raven, a
// harpy, a summoned demon, a flock of scavengers or a crawler warrior — each
// in its own place (forest, graveyard, crags, summoning circle, meadow, mine).
// Drawn with the same vector-to-ASCII rasterizer and the same rules as the
// owl: today's progress is written on something in the scene, the mood
// follows the day (waiting, watching you type, asleep, happy at the goal).
// Original drawings and words in the spirit of a dark-fantasy RPG.

import { OWL_COLS, OWL_ROWS, WriteState, noise, owlFrame, owlMood, owlMotivation, progressOf } from "./ascii";
import { ASPECT, Pt, Raster } from "./raster";
import { pluralRu } from "./words";

export type Companion = "owl" | "wolf" | "raven" | "harpy" | "demon" | "scavenger" | "crawler";

export const COMPANIONS: Record<Companion, string> = {
	owl: "Сова — башня мага, ночь",
	wolf: "Волк — ночной лес",
	raven: "Ворон — старое кладбище",
	harpy: "Гарпия — горные скалы",
	demon: "Демон — круг призыва",
	scavenger: "Падальщики — луг у частокола",
	crawler: "Ползун-воин — шахта",
};

const STAGE = 64;
/** Stage height in world units (the canvas is laid out 64 wide). */
const HH = (OWL_ROWS * STAGE * ASPECT) / OWL_COLS;

type Mood = "wait" | "watch" | "sleep" | "happy";

/** Draws a companion's scene; `fw` ≥ 0 adds fireworks frame `fw`. */
export function companionFrame(who: Companion, st: WriteState, t: number, fw = -1): string {
	if (who === "owl" || !DRAW[who]) return owlFrame(st, t, fw);
	const r = new Raster(OWL_COLS, OWL_ROWS);
	r.scaleAround(OWL_COLS / STAGE, 0, 0);
	const mood: Mood = fw >= 0 ? "happy" : owlMood(st);
	const p = progressOf(st);
	const sign = DRAW[who]!(r, { st, t, mood, p, fw });
	if (fw >= 0) fireworks(r, fw);
	const rows = r.toString().split("\n");
	const label = ` ${Math.round(Math.min(1, p) * 100)}% `;
	const col = Math.round((sign[0] * OWL_COLS) / STAGE);
	const row = Math.round((sign[1] * OWL_COLS) / STAGE / ASPECT);
	const line = rows[row];
	if (line) {
		const at = Math.max(0, Math.min(OWL_COLS - label.length, col - Math.floor(label.length / 2)));
		rows[row] = line.slice(0, at) + label + line.slice(at + label.length);
	}
	return rows.join("\n");
}

interface Ctx {
	st: WriteState;
	t: number;
	mood: Mood;
	p: number;
	fw: number;
}

/** Returns where (stage units) the progress label goes. */
type Draw = (r: Raster, c: Ctx) => Pt;

// ------------------------------------------------------------- helpers

const rot = (pts: Pt[], a: number, cx: number, cy: number): Pt[] => {
	const c = Math.cos(a);
	const s = Math.sin(a);
	return pts.map(([x, y]) => [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c]);
};
const rp = (x: number, y: number, a: number, cx: number, cy: number): Pt => rot([[x, y]], a, cx, cy)[0];

function stars(r: Raster, st: WriteState, t: number, keep: (x: number, y: number) => boolean, max = 16, top = 22) {
	const n = Math.min(max, 4 + st.streak * 2);
	for (let i = 0; i < n * 2; i++) {
		const x = 1 + noise(i, 7, 23) * 62;
		const y = 1 + noise(i, 9, 29) * top;
		if (!keep(x, y)) continue;
		const tw = noise(i, Math.floor(t / 3), 31);
		if (tw < 0.15) continue;
		r.disk(x, y, tw > 0.85 ? 0.5 : 0.32, tw > 0.85 ? 0.9 : 0.55);
	}
}

/** A moon that fills with today's progress. */
function moon(r: Raster, x: number, y: number, R: number, p: number, v = 0.55) {
	r.disk(x, y, R, p >= 1 ? v + 0.15 : v);
	const off = 1.3 + Math.min(1, p) * (2 * R - 1.3);
	if (off < 2 * R) r.disk(x - off, y - 0.3, R * 1.02, 0);
	if (p >= 0.6) {
		r.disk(x + R * 0.3, y - R * 0.3, R * 0.17, v + 0.3);
		r.disk(x - R * 0.25, y + R * 0.35, R * 0.13, v + 0.3);
	}
}

export function fireworks(r: Raster, fw: number) {
	for (const [bx, by, at] of [[12, 8, 0], [50, 12, 4], [32, 5, 8]] as const) {
		const k = fw - at;
		if (k < 0 || k > 7) continue;
		const rad = 1 + k * 1.1;
		const v = k < 4 ? 1 : 0.55;
		for (let a = 0; a < 10; a++) {
			const ang = (a / 10) * Math.PI * 2 + at;
			r.capsule([bx + Math.cos(ang) * rad * 0.55, by + Math.sin(ang) * rad * 0.55], [bx + Math.cos(ang) * rad, by + Math.sin(ang) * rad], 0.28, v);
		}
	}
}

export function zzz(r: Raster, x: number, y: number, t: number) {
	for (let k = 0; k < 3; k++) {
		const ph = (t + k * 5) % 15;
		if (ph > 12) continue;
		r.text("Z", x + ph * 0.45, y - ph * 0.55, 0.5 + ph * 0.035, ph < 9 ? 0.95 : 0.55);
	}
}

/** A wooden board on a post; returns the label spot. */
export function board(r: Raster, x: number, y: number, w: number, h: number, post = 0): Pt {
	if (post) r.rect(x + w / 2 - 0.7, y + h, x + w / 2 + 0.7, y + h + post, 0.42);
	r.rect(x, y, x + w, y + h, 0.24);
	r.frame(x, y, x + w, y + h, 0.45, 0.6);
	return [x + w / 2, y + h / 2];
}

/** An eye: blank white with a pupil, or a closed/happy line. */
function eye(r: Raster, x: number, y: number, size: number, mood: Mood, blink: boolean, look = 0) {
	if (mood === "sleep" || blink) {
		r.line([[x - size, y], [x + size, y + 0.2]], 0.22, 1);
	} else if (mood === "happy") {
		r.line([[x - size, y + 0.4], [x, y - 0.5], [x + size, y + 0.4]], 0.24, 1);
	} else {
		r.disk(x, y, size, 0);
		r.disk(x + look * size * 0.45, y + 0.1, size * 0.55, 1);
	}
}

const blinkAt = (t: number, mood: Mood, seed = 0) => mood !== "sleep" && mood !== "happy" && (t + seed) % 19 === 0;

// ------------------------------------------------------------------ wolf

const wolf: Draw = (r, { st, t, mood, p }) => {
	// Night forest: the moon, two rows of pines, a rock in a clearing.
	stars(r, st, t, (x, y) => !(x > 44 && y < 18) && y < 18);
	moon(r, 51, 8, 5, p);
	for (let i = 0; i < 9; i++) {
		const x = -2 + i * 8.6 + noise(i, 1, 3) * 3;
		const h = 9 + noise(i, 2, 5) * 6;
		for (let k = 0; k < 3; k++) r.poly([[x - 4.2 + k, 36 - k * h * 0.28], [x, 36 - h - k * 1.2], [x + 4.2 - k, 36 - k * h * 0.28]], 0.13);
	}
	for (const [x, h] of [[2, 30], [61, 28]] as const) {
		r.rect(x - 0.8, 34, x + 0.8, 44, 0.3);
		for (let k = 0; k < 5; k++) {
			const y = 44 - h + k * 5.2;
			r.poly([[x - 3 - k * 1.1, y + 5], [x, y], [x + 3 + k * 1.1, y + 5]], 0.22);
		}
	}
	r.poly([[-1, HH + 1], [-1, 39], [12, 38], [30, 39.5], [50, 38.2], [65, 39], [65, HH + 1]], 0.15);
	r.ellipse(33, 40.5, 12, 3.4, 0.32);
	r.line([[24, 39.5], [30, 38.6], [38, 39]], 0.2, 0.5);
	// Grass blades swaying.
	for (let i = 0; i < 12; i++) {
		const gx = 4 + i * 5.2;
		const sw = Math.sin(t / 4 + i) * 0.5;
		r.line([[gx, 43.5], [gx + sw, 41.4]], 0.16, 0.35);
	}
	const sign = board(r, 6, 33, 12, 4.4, 4);

	const cx = 32;
	r.scaleAround(1.12, cx, 39.5);
	if (mood === "sleep") {
		// Lying on the rock, head on the paws.
		r.ellipse(cx + 2, 35.6, 10, 3.6, 0.84);
		r.line([[cx + 11, 36], [cx + 13, 38.4], [cx + 5, 39.2]], 1.1, 0.8);
		for (const s of [-1, 1]) r.ellipse(cx - 3 + s * 2, 38.6, 2, 0.9, 0.9);
		r.ellipse(cx - 3, 34.4, 5, 3.6, 0.88);
		for (const s of [-1, 1]) r.poly([[cx - 3 + s * 1.6, 31.6], [cx - 3 + s * 4.6, 28.6], [cx - 3 + s * 4.4, 32.6]], 0.9);
		r.ellipse(cx - 3, 36, 2.2, 1.7, 0.5);
		r.disk(cx - 3, 35, 0.8, 1);
		for (const s of [-1, 1]) r.line([[cx - 3 + s * 1.2, 33.2], [cx - 3 + s * 3, 33]], 0.18, 0);
		zzz(r, cx + 2, 29, t);
		return sign;
	}
	const howl = mood === "happy";
	// Tail curled round the front, swishing.
	const sw = Math.sin(t / 3) * (mood === "watch" ? 1.4 : 0.7);
	r.line([[cx + 6, 35], [cx + 10 + sw * 0.4, 37.4], [cx + 8, 39.4], [cx + 2, 39.8]], 1.2, 0.82);
	// Haunches, body, front legs.
	for (const s of [-1, 1]) r.ellipse(cx + s * 5, 33.6, 3.6, 4.8, 0.8);
	r.ellipse(cx, 27.5, 5.6, 8, 0.86);
	for (const s of [-1, 1]) {
		r.capsule([cx + s * 2, 29], [cx + s * 2, 38.4], 1.15, 0.9);
		r.ellipse(cx + s * 2.3, 38.8, 1.6, 0.8, 0.95);
	}
	r.line([[cx, 31], [cx, 39.5]], 0.25, 0);
	// Chest ruff: a lighter bib with jagged fur.
	r.poly([[cx - 3.6, 21], [cx + 3.6, 21], [cx + 2.6, 27], [cx + 1.2, 25.6], [cx, 28.6], [cx - 1.2, 25.6], [cx - 2.6, 27]], 0.42);
	// Head.
	const hy = howl ? 17 : 16;
	const tilt = mood === "watch" ? Math.sin(t / 2) * 0.6 : 0;
	const hx = cx + tilt;
	for (const s of [-1, 1]) r.poly([[hx + s * 5, hy - 1], [hx + s * 7.8, hy + 3.4], [hx + s * 3.6, hy + 4.2]], 0.84); // cheek fur
	r.ellipse(hx, hy, 5.6, 4.6, 0.88);
	const ear = howl ? 4.5 : mood === "watch" ? 7.6 : 6.6;
	for (const s of [-1, 1]) {
		r.poly([[hx + s * 1.4, hy - 3.6], [hx + s * 5, hy - 3.6 - ear], [hx + s * 5.6, hy - 1.6]], 0.92);
		r.poly([[hx + s * 2.6, hy - 3.8], [hx + s * 4.6, hy - 2.6 - ear * 0.7], [hx + s * 4.8, hy - 2.6]], 0.4);
	}
	if (howl) {
		// Muzzle up to the moon, mouth open, eyes shut.
		r.ellipse(hx, hy - 6.4, 2.3, 4.6, 0.86);
		r.ellipse(hx, hy - 6.4, 1.5, 3.6, 0.4);
		r.disk(hx, hy - 10.6, 1, 1);
		r.ellipse(hx, hy - 7.2, 0.8, 1.8, 0);
		for (const s of [-1, 1]) r.line([[hx + s * 3.6, hy + 0.2], [hx + s * 2, hy - 0.6], [hx + s * 0.8, hy + 0.4]], 0.22, 1);
		for (let k = 0; k < 3; k++) {
			const ph = (t + k * 3) % 9;
			r.text("~", hx - 4 + k * 3.2 + Math.sin(ph) * 0.4, hy - 11 - ph * 0.8, 0.5, ph < 6 ? 0.9 : 0.5);
		}
	} else {
		r.ellipse(hx, hy + 2.8, 2.7, 2.7, 0.3); // muzzle
		r.ellipse(hx, hy + 1.7, 1.3, 0.9, 1); // nose
		r.line([[hx - 1.6, hy + 4.2], [hx, hy + 3.4], [hx + 1.6, hy + 4.2]], 0.16, 1);
		for (const s of [-1, 1]) {
			r.line([[hx + s * 1.2, hy - 2.6], [hx + s * 3.8, hy - 1.6]], 0.2, 0.3); // brow
			eye(r, hx + s * 2.7, hy - 0.6, 1.3, mood, blinkAt(t, mood), mood === "watch" ? Math.sin(t * 1.3) : 0);
		}
	}
	return sign;
};

// ----------------------------------------------------------------- raven

const raven: Draw = (r, { st, t, mood, p }) => {
	// Old graveyard: a big low moon, mist, crosses, a dead tree; the raven on a tombstone.
	stars(r, st, t, (x, y) => y < 16 && !(x > 36 && x < 58));
	moon(r, 47, 12, 8, p, 0.42);
	for (let k = 0; k < 3; k++) {
		const y = 33 + k * 3.2;
		const dx = ((t * 0.25 + k * 20) % 90) - 20;
		r.capsule([dx, y], [dx + 22, y], 0.8, 0.1);
	}
	r.poly([[-1, HH + 1], [-1, 39], [16, 37.5], [34, 38.6], [52, 37.6], [65, 38.5], [65, HH + 1]], 0.16);
	// Dead tree on the left.
	r.poly([[3, 44], [4.5, 22], [6.5, 22], [8.5, 44]], 0.34);
	r.line([[5.5, 26], [1, 20], [-1, 18]], 0.6, 0.34);
	r.line([[5.5, 24], [10, 17], [13, 15.5]], 0.6, 0.34);
	r.line([[10, 17], [9.5, 13]], 0.35, 0.34);
	r.line([[6, 30], [12, 27.5]], 0.45, 0.34);
	// Crosses and stones.
	for (const [x, y, s] of [[17, 36.5, 0.8], [55, 35.5, 1], [61.5, 37.5, 0.7]] as const) {
		r.rect(x - 0.5 * s, y - 6 * s, x + 0.5 * s, y + 1, 0.4);
		r.rect(x - 2.2 * s, y - 4.6 * s, x + 2.2 * s, y - 3.7 * s, 0.4);
	}
	r.rect(10.5, 37, 14.5, 41, 0.3);
	r.disk(12.5, 37, 2, 0.3);
	r.rect(45, 37.5, 49, 41.5, 0.28);
	r.disk(47, 37.5, 2, 0.28);
	// The big tombstone (the progress is carved into it).
	r.rect(25.5, 33, 38.5, 42.5, 0.3);
	r.disk(32, 33, 6.5, 0.3);
	r.frame(26.8, 34, 37.2, 41.6, 0.3, 0.5);
	r.rect(24, 42, 40, 43.4, 0.42);
	const sign: Pt = [32, 38];

	const cx = 32;
	const by = 19.6;
	r.scaleAround(1.75, cx, 26.6);
	if (mood === "happy") {
		// Wings spread, flapping.
		const up = t % 4 < 2 ? -3 : 1.5;
		for (const side of [-1, 1]) {
			r.poly([[cx + side * 2, by - 1], [cx + side * 13, by - 6 + up], [cx + side * 16, by - 2 + up], [cx + side * 11, by + 1 + up * 0.3], [cx + side * 3, by + 2.5]], 0.84);
			for (let k = 0; k < 4; k++) r.line([[cx + side * (9 + k * 1.8), by - 3 + up], [cx + side * (10.2 + k * 1.8), by + 0.8 + up * 0.5]], 0.15, 0.4);
		}
	}
	// Tail, body, wing, legs.
	r.poly([[cx + 3, by + 1.5], [cx + 9.5, by + 5.5], [cx + 8.5, by + 6.8], [cx + 2, by + 3.6]], 0.86);
	r.ellipse(cx, by, 5, 3.6, 0.88);
	if (mood !== "happy") r.line([[cx - 2.5, by - 1.5], [cx + 3, by - 1], [cx + 6, by + 2.5]], 0.2, 0.45);
	for (const lx of [cx - 0.8, cx + 1.4]) {
		r.capsule([lx, by + 3], [lx - 0.3, by + 6.6], 0.25, 0.9);
		r.line([[lx - 1.4, by + 7], [lx - 0.2, by + 6.7], [lx + 0.9, by + 7]], 0.2, 0.9);
	}
	// Head: tilts while watching, tucked when asleep.
	const tilt = mood === "watch" ? (Math.floor(t / 6) % 2 ? 0.35 : -0.2) : mood === "sleep" ? 0.5 : 0;
	const hx = cx - 4.2;
	const hy = mood === "sleep" ? by - 1.2 : by - 3.6;
	r.disk(hx, hy, 2.5, 0.9);
	r.poly(rot([[hx - 1.6, hy - 0.4], [hx - 6.6, hy + 0.7], [hx - 1.6, hy + 1.4]], tilt, hx, hy), 0.75); // beak
	r.line(rot([[hx - 6.2, hy + 0.7], [hx - 2, hy + 0.6]], tilt, hx, hy), 0.08, 0.2);
	const [ex, ey] = rp(hx - 0.6, hy - 0.6, tilt, hx, hy);
	eye(r, ex, ey, 0.7, mood, blinkAt(t, mood, 3), mood === "watch" ? -1 : 0);
	if (mood === "sleep") zzz(r, hx + 1, hy - 3, t);
	return sign;
};

// ----------------------------------------------------------------- harpy

const harpy: Draw = (r, { st, t, mood, p }) => {
	// Mountain crags, drifting clouds; the harpy perched on a stone pillar.
	stars(r, st, t, (x, y) => y < 14 && (x < 20 || x > 44), 10);
	moon(r, 8, 7, 3.6, p, 0.5);
	for (let k = 0; k < 3; k++) {
		const x = ((t * 0.2 + k * 31) % 100) - 18;
		const y = 8 + k * 5;
		r.ellipse(x, y, 7, 1.3, 0.12);
		r.ellipse(x + 4, y - 0.8, 4, 1.2, 0.12);
	}
	r.poly([[-1, HH + 1], [-1, 30], [5, 22], [9, 27], [14, 18], [19, 26], [23, 24], [27, 33], [36, 34], [42, 21], [47, 26], [52, 16], [57, 24], [61, 20], [65, 26], [65, HH + 1]], 0.13);
	r.poly([[-1, HH + 1], [-1, 38], [8, 35], [16, 39], [48, 38.5], [56, 34], [65, 37], [65, HH + 1]], 0.2);
	// The pillar.
	r.poly([[26, HH + 1], [27.5, 33], [26.5, 31.6], [37.5, 31.4], [36.6, 33], [38.5, HH + 1]], 0.34);
	r.line([[29, 35], [30.5, 40]], 0.2, 0.18);
	r.line([[35, 34], [34, 42]], 0.2, 0.18);
	// A runestone with the progress.
	r.poly([[49, 43.5], [49.6, 34.4], [52, 32.8], [58.4, 33], [60, 34.6], [60.4, 43.5]], 0.28);
	r.frame(50.8, 35.6, 58.8, 41.5, 0.3, 0.5);
	const sign: Pt = [54.8, 38.6];

	const cx = 32;
	const sh = 20; // shoulders
	r.scaleAround(1.3, cx, 31.4);
	// Wings: bat-like membranes on finger bones; a slow flap, a big one when happy.
	const folded = mood === "sleep";
	const flap = folded ? 0 : mood === "happy" ? Math.sin(t * 1.6) * 3.5 : Math.sin(t / 3) * 0.8;
	for (const s of [-1, 1]) {
		if (folded) {
			r.poly([[cx + s * 2.6, sh - 1.6], [cx + s * 6.4, sh - 3.6], [cx + s * 6.6, sh + 5], [cx + s * 4, sh + 10], [cx + s * 3, sh + 4]], 0.32);
			r.line([[cx + s * 2.6, sh - 1.6], [cx + s * 6.4, sh - 3.6], [cx + s * 6.4, sh + 6]], 0.25, 0.85);
			continue;
		}
		const elbow: Pt = [cx + s * 8.5, sh - 6 + flap * 0.5];
		const tip: Pt = [cx + s * 18, sh - 8 + flap];
		const fingers: Pt[] = [tip, [cx + s * 17.5, sh - 1 + flap * 0.8], [cx + s * 14, sh + 4 + flap * 0.5], [cx + s * 9, sh + 6.5 + flap * 0.2]];
		r.poly([[cx + s * 2.8, sh - 0.6], elbow, ...fingers, [cx + s * 3.4, sh + 4]], 0.26);
		r.line([[cx + s * 2.8, sh - 0.6], elbow, tip], 0.3, 0.9);
		for (const f of fingers.slice(1)) r.line([elbow, f], 0.16, 0.7);
		for (let k = 0; k < fingers.length - 1; k++) {
			const [ax, ay] = fingers[k];
			const [bx, by] = fingers[k + 1];
			r.disk((ax + bx) / 2, (ay + by) / 2 + 0.7, 1.4, 0);
		}
		r.poly([tip, [tip[0] + s * 1.3, tip[1] - 2], [tip[0] - s * 0.6, tip[1] - 0.3]], 0.92);
	}
	// Body.
	r.ellipse(cx, sh + 3.8, 3.2, 5, 0.86);
	r.ellipse(cx, sh + 1.4, 2.4, 1.4, 0.45); // collarbones
	r.ellipse(cx, sh + 8.6, 3.2, 2, 0.82);
	for (const s of [-1, 1]) {
		r.capsule([cx + s * 2.8, sh + 0.4], [cx + s * 4.6, sh + 6], 0.65, 0.84);
		r.capsule([cx + s * 4.6, sh + 6], [cx + s * 4.2, sh + 9.6], 0.55, 0.84);
		for (let k = -1; k <= 1; k++) r.capsule([cx + s * 4.2, sh + 9.6], [cx + s * (4.2 + k * 0.6), sh + 11], 0.15, 1);
		r.ellipse(cx + s * 2.2, sh + 9.6, 1.6, 1.3, 0.86);
		r.capsule([cx + s * 2.4, sh + 10.4], [cx + s * 2.8, sh + 11], 0.42, 0.9);
		for (let k = -1; k <= 1; k++) r.capsule([cx + s * 2.8, sh + 11], [cx + s * 2.8 + k * 0.9, sh + 11.4], 0.17, 1);
	}
	// Head with wild hair.
	const hx = cx + (mood === "watch" ? Math.sin(t / 2) * 0.6 : 0);
	const hy = sh - 4.4;
	for (let k = 0; k < 8; k++) {
		const a = -1.3 + k * 0.37;
		const len = 3.6 + noise(k, 4, 9) * 2;
		const swy = Math.sin(t / 2 + k) * 0.35;
		r.line([[hx + Math.sin(a) * 2, hy - 2], [hx + Math.sin(a) * 4 + swy, hy + len - 1.2]], 0.36, 0.7);
	}
	r.ellipse(hx, hy, 2.6, 3.1, 0.88);
	r.ellipse(hx, hy + 0.6, 1.9, 2.1, 0.5); // face
	for (const s of [-1, 1]) {
		if (mood === "sleep") r.line([[hx + s * 0.5, hy - 0.1], [hx + s * 1.5, hy + 0.1]], 0.14, 1);
		else r.capsule([hx + s * 0.5, hy - 0.2], [hx + s * 1.4, hy - 0.5], mood === "watch" ? 0.34 : 0.28, 1);
	}
	r.line([[hx - 0.7, hy + 1.8], [hx, hy + (mood === "happy" ? 2.4 : 2)], [hx + 0.7, hy + 1.8]], 0.13, 1);
	if (mood === "sleep") zzz(r, hx + 3.5, hy - 3, t);
	return sign;
};

// ----------------------------------------------------------------- demon

const demon: Draw = (r, { st, t, mood, p }) => {
	// A cave; on the floor a summoning circle with candles. The demon serves.
	void st;
	r.poly([[-1, -1], [-1, HH + 1], [6, HH + 1], [9, 30], [6, 18], [9, 8], [5, -1]], 0.17);
	r.poly([[65, -1], [65, HH + 1], [58, HH + 1], [55, 28], [58, 16], [55, 6], [59, -1]], 0.17);
	for (let i = 0; i < 9; i++) {
		const x = 8 + i * 6 + noise(i, 3, 3) * 2;
		const h = 2 + noise(i, 4, 7) * 4;
		r.poly([[x - 1.6, -1], [x, h], [x + 1.6, -1]], 0.2);
	}
	// Runes on the walls glow with progress.
	for (let i = 0; i < 4; i++) {
		const lit = i < Math.round(p * 4);
		const [x, y] = [[4, 14], [60, 12], [3.5, 26], [60.5, 24]][i];
		r.text(i % 2 ? "*" : "+", x, y, 0.6, lit ? 0.95 : 0.3);
	}
	// The circle.
	const ccx = 32;
	const ccy = 39.5;
	const RX = 21;
	const RY = 3.9;
	const glow = 0.5 + 0.2 * Math.sin(t / 2);
	r.ellipse(ccx, ccy, RX + 1, RY + 0.6, 0.22);
	r.ellipse(ccx, ccy, RX, RY, 0);
	r.ellipse(ccx, ccy, RX - 1.4, RY - 0.5, 0.12);
	const star: Pt[] = [];
	for (let k = 0; k < 5; k++) {
		const a = -Math.PI / 2 + ((k * 2) % 5) * ((Math.PI * 2) / 5);
		star.push([ccx + Math.cos(a) * (RX - 2), ccy + Math.sin(a) * (RY - 0.7)]);
	}
	r.line([...star, star[0]], 0.18, glow);
	// Candles on the circle.
	for (let k = 0; k < 5; k++) {
		const a = -Math.PI / 2 + k * ((Math.PI * 2) / 5) + 0.3;
		const x = ccx + Math.cos(a) * RX;
		const y = ccy + Math.sin(a) * RY;
		r.rect(x - 0.45, y - 2.2, x + 0.45, y, 0.7);
		const fl = noise(k, t, 5);
		if (mood !== "sleep" || fl > 0.5) r.ellipse(x + (fl - 0.5) * 0.3, y - 3 - fl * 0.3, 0.45, 0.9 + fl * 0.4, 0.95);
	}
	const sign: Pt = [ccx, ccy];

	const cx = 32;
	const kneel = mood === "sleep";
	const breathe = Math.sin(t / 2.5) * 0.35;
	const hip = kneel ? 31 : 29;
	// Wings behind.
	const spread = mood === "happy" ? 1.3 : 1;
	for (const s of [-1, 1]) {
		const root: Pt = [cx + s * 4, 17];
		const top: Pt = [cx + s * 14 * spread, 6 - (mood === "happy" ? 3 : 0) + breathe];
		const tipA: Pt = [cx + s * 19 * spread, 13 + breathe];
		const tipB: Pt = [cx + s * 17 * spread, 22];
		const tipC: Pt = [cx + s * 11 * spread, 27];
		r.poly([root, top, tipA, tipB, tipC, [cx + s * 5, 24]], 0.3);
		r.line([root, top, tipA], 0.4, 0.72);
		for (const f of [tipB, tipC]) r.line([top, f], 0.2, 0.6);
	}
	// Tail with an arrow tip.
	const tw = Math.sin(t / 3) * 1.5;
	r.line([[cx + 2, hip], [cx + 8, hip + 4], [cx + 12, hip + 3 + tw], [cx + 14, hip - 1 + tw]], 0.45, 0.78);
	r.poly([[cx + 14, hip - 3 + tw], [cx + 15.5, hip - 0.4 + tw], [cx + 12.5, hip + 0.2 + tw]], 0.9);
	// Legs: goat legs with hooves, or kneeling.
	for (const s of [-1, 1]) {
		if (kneel) {
			r.capsule([cx + s * 2.6, hip], [cx + s * 4.5, hip + 4.5], 1.2, 0.84);
			r.capsule([cx + s * 4.5, hip + 4.5], [cx + s * 1.5, 37.8], 0.9, 0.84);
		} else {
			r.capsule([cx + s * 2.4, hip], [cx + s * 4, hip + 4.5], 1.3, 0.84);
			r.capsule([cx + s * 4, hip + 4.5], [cx + s * 3, hip + 7.8], 0.8, 0.84);
			r.capsule([cx + s * 3, hip + 7.8], [cx + s * 3.6, 38.4], 0.65, 0.84);
			r.rect(cx + s * 3.6 - 1, 38.3, cx + s * 3.6 + 1, 39.3, 1);
		}
	}
	// Torso: broad chest, narrow waist.
	const top = kneel ? 19 : 16.5;
	r.poly([[cx - 6.5, top + breathe * 0.3], [cx + 6.5, top + breathe * 0.3], [cx + 3.5, hip + 0.5], [cx - 3.5, hip + 0.5]], 0.86);
	r.line([[cx, top + 2], [cx, hip - 2]], 0.15, 0.45);
	for (const s of [-1, 1]) r.line([[cx + s * 0.6, top + 3.6], [cx + s * 4.5, top + 3], [cx + s * 4.6, top + 5.4]], 0.15, 0.45);
	for (let k = 0; k < 3; k++) r.line([[cx - 2.2, top + 7.4 + k * 1.6], [cx + 2.2, top + 7.4 + k * 1.6]], 0.12, 0.5);
	// Arms: crossed over the chest while waiting, raised in triumph.
	for (const s of [-1, 1]) {
		const sx = cx + s * 6.6;
		if (mood === "happy") {
			r.capsule([sx, top + 1], [sx + s * 3.5, top - 4], 1, 0.86);
			r.capsule([sx + s * 3.5, top - 4], [sx + s * 3, top - 9], 0.8, 0.86);
			for (let k = -1; k <= 1; k++) r.capsule([sx + s * 3, top - 9], [sx + s * (3 + k * 0.7), top - 10.6], 0.2, 1);
		} else {
			r.capsule([sx, top + 1], [sx + s * 1.5, top + 6.5], 1, 0.86);
			r.capsule([sx + s * 1.5, top + 6.5], [cx - s * 2.5, top + 5.2], 0.85, 0.9);
		}
	}
	// Head with horns; eyes glow (hollow slits).
	const hx = cx;
	const hy = top - 3.6 + (kneel ? 1.2 : 0);
	r.ellipse(hx, hy, 2.9, 3.2, 0.88);
	r.poly([[hx - 2, hy + 1.6], [hx + 2, hy + 1.6], [hx, hy + 4.2]], 0.88); // jaw / beard
	for (const s of [-1, 1]) {
		r.line([[hx + s * 1.8, hy - 2.2], [hx + s * 4.6, hy - 4.6], [hx + s * 5, hy - 8.2], [hx + s * 4, hy - 10]], 0.55, 0.9);
		if (kneel) r.line([[hx + s * 0.6, hy - 0.2], [hx + s * 1.8, hy]], 0.12, 0.2);
		else r.poly([[hx + s * 0.4, hy - 0.8], [hx + s * 2, hy - 1.2], [hx + s * 1.8, hy - 0.1]], 0);
	}
	r.line([[hx - 1, hy + 1.7], [hx + 1, hy + 1.7]], 0.12, mood === "happy" ? 0 : 0.3);
	if (mood === "happy") {
		// Flames rise from the circle.
		for (let k = 0; k < 7; k++) {
			const x = ccx - RX + 3 + k * ((2 * RX - 6) / 6);
			const h = 3 + noise(k, t, 11) * 4;
			r.poly([[x - 1.2, ccy], [x + (noise(k, t, 3) - 0.5), ccy - h], [x + 1.2, ccy]], 0.7);
		}
	}
	if (kneel) zzz(r, hx + 4, hy - 5, t);
	return sign;
};

// ------------------------------------------------------------- scavengers

/** One scavenger: a big flightless bird on thick legs, long neck, sharp beak. */
function scavenger(r: Raster, x: number, y: number, k: number, face: number, t: number, mood: Mood, phase: number) {
	const sit = mood === "sleep";
	const hop = mood === "happy" ? Math.abs(Math.sin(t * 0.9 + phase)) * 2.2 : 0;
	const by = y - (sit ? 3.2 : 6.5) * k - hop;
	// Peck cycle: the head dips to the ground now and then.
	const cyc = (t + phase * 7) % 16;
	const peck = mood === "wait" && cyc < 4 ? Math.sin((cyc / 4) * Math.PI) : 0;
	const look = mood === "watch";
	// legs
	if (!sit) {
		for (const s of [-1, 1]) {
			const lx = x + s * 1.2 * k;
			r.capsule([lx, by + 1.5 * k], [lx + face * 0.6 * k, by + 4 * k], 0.8 * k, 0.8);
			r.capsule([lx + face * 0.6 * k, by + 4 * k], [lx, y - 0.6 - hop], 0.45 * k, 0.86);
			r.line([[lx - 1.2 * k, y - hop], [lx, y - 0.6 - hop], [lx + face * 1.4 * k, y - hop]], 0.2 * k, 0.9);
		}
	}
	// body, tail feathers, little wing
	r.ellipse(x, by, 4.4 * k, 3.3 * k, 0.84);
	r.poly([[x - face * 3.6 * k, by - 0.8 * k], [x - face * 7 * k, by - 2.6 * k], [x - face * 6.4 * k, by + 0.4 * k], [x - face * 3.8 * k, by + 1.6 * k]], 0.8);
	const flap = mood === "happy" ? Math.sin(t * 1.8 + phase) * 1.2 : 0;
	r.ellipse(x - face * 0.6 * k, by - 0.4 * k - flap * k, 2.2 * k, 1.3 * k, 0.5);
	// neck and head
	if (sit) {
		r.disk(x + face * 2.6 * k, by - 2.2 * k, 1.5 * k, 0.88);
		r.line([[x + face * 2 * k, by - 2 * k], [x + face * 0.6 * k, by - 1.4 * k]], 0.14 * k, 0.3);
		return;
	}
	const hx = x + face * (4.6 + peck * 1.2) * k;
	const hy = by - (6.2 - peck * 9.4) * k;
	r.line([[x + face * 2.6 * k, by - 1.4 * k], [x + face * (4.2 + peck) * k, by - (3.6 - peck * 3) * k], [hx, hy + 1 * k]], 0.75 * k, 0.82);
	r.disk(hx, hy, 1.5 * k, 0.88);
	const ba = peck * 1.1 + (look ? -0.15 : 0);
	r.poly(rot([[hx + face * 1.1 * k, hy - 0.5 * k], [hx + face * 4.4 * k, hy + 0.4 * k], [hx + face * 1.1 * k, hy + 0.8 * k]], face * ba, hx, hy), 0.7);
	eye(r, hx + face * 0.2 * k, hy - 0.4 * k, 0.5 * k, mood, blinkAt(t, mood, Math.round(phase * 5)), look ? face : 0);
	// a crest
	r.line([[hx - face * 0.6 * k, hy - 1.2 * k], [hx - face * 1.8 * k, hy - 2.6 * k]], 0.2 * k, 0.7);
}

const scavengers: Draw = (r, { st, t, mood, p }) => {
	// Evening meadow by a camp palisade; three scavengers forage.
	stars(r, st, t, (x, y) => y < 12, 8, 12);
	moon(r, 52, 6.5, 4, p, 0.5);
	r.poly([[-1, HH + 1], [-1, 30], [10, 27.5], [22, 29.5], [36, 27], [50, 29], [65, 27.6], [65, HH + 1]], 0.07);
	// Palisade of the camp in the distance, a watchtower.
	for (let i = 0; i < 16; i++) {
		const x = 20 + i * 1.6;
		const h = 4 + noise(i, 1, 1) * 0.8;
		r.poly([[x - 0.6, 30.6], [x - 0.6, 30.6 - h], [x, 29.6 - h], [x + 0.6, 30.6 - h], [x + 0.6, 30.6]], 0.26);
	}
	r.rect(43.5, 22, 46.5, 30.6, 0.26);
	r.poly([[42.6, 22.2], [45, 19], [47.4, 22.2]], 0.3);
	r.poly([[-1, HH + 1], [-1, 39], [20, 38], [40, 39.2], [65, 38.2], [65, HH + 1]], 0.1);
	// Swaying grass in front.
	for (let i = 0; i < 18; i++) {
		const gx = 1 + i * 3.6 + noise(i, 2, 2) * 1.5;
		const sw = Math.sin(t / 3 + i * 0.7) * 0.7;
		r.line([[gx, 44.5], [gx + sw * 0.6, 42.4], [gx + sw, 40.6 + noise(i, 3, 3)]], 0.17, 0.42);
	}
	const sign = board(r, 51, 33.5, 11, 4, 3.6);
	scavenger(r, 10, 41.4, 1.08, 1, t, mood, 0.3);
	scavenger(r, 41, 41.8, 0.96, -1, t, mood, 1.4);
	scavenger(r, 26, 43.6, 1.38, 1, t, mood, 0.9);
	if (mood === "sleep") zzz(r, 31, 33, t);
	return sign;
};

// --------------------------------------------------------------- crawler

const crawler: Draw = (r, { st, t, mood, p }) => {
	// A mine tunnel: timber frames, rails, glowing ore; a crawler warrior.
	void st;
	r.rect(-1, -1, 65, HH + 1, 0.08);
	r.poly([[16, -1], [24, 14], [40, 14], [48, -1]], 0.04);
	r.rect(22, 12, 42, 30, 0);
	r.poly([[-1, HH + 1], [22, 30], [42, 30], [65, HH + 1]], 0.14);
	// Timber frames: one near, one deeper.
	for (const [l, rr, top, bot, w] of [[3, 61, 2, HH + 1, 2.2], [22, 42, 12, 30, 1]] as const) {
		r.rect(l, top, l + w, bot, 0.42);
		r.rect(rr - w, top, rr, bot, 0.42);
		r.rect(l - 1, top, rr + 1, top + w, 0.46);
		r.line([[l + w, top + w + 3 * w], [l + w + 3 * w, top + w]], 0.3 * w, 0.4);
		r.line([[rr - w, top + w + 3 * w], [rr - w - 3 * w, top + w]], 0.3 * w, 0.4);
	}
	// Rails converging into the dark.
	r.line([[18, HH + 1], [29, 30]], 0.35, 0.5);
	r.line([[46, HH + 1], [35, 30]], 0.35, 0.5);
	for (let k = 0; k < 6; k++) {
		const f = k / 6;
		const y = 30 + (HH - 30) * f * f + 0.5;
		const half = 3.2 + 11 * f * f;
		r.rect(32 - half, y, 32 + half, y + 0.4 + f * 0.6, 0.32);
	}
	// Ore crystals that sparkle.
	for (const [x, y, s] of [[8, 14, 1], [57, 20, 1.2], [10, 33, 0.8], [53, 9, 0.7], [15, 6, 0.6]] as const) {
		const tw = noise(Math.round(x), Math.floor(t / 2), 7) > 0.7;
		r.poly([[x - 1.2 * s, y + 1.5 * s], [x - 0.4 * s, y - 2 * s], [x + 0.5 * s, y - 0.6 * s], [x + 1.3 * s, y + 1.5 * s]], tw ? 1 : 0.7);
		if (tw) r.text("*", x + 1.4 * s, y - 2.2 * s, 0.45, 0.9);
	}
	// A lantern swinging on the near frame.
	const sw = Math.sin(t / 4) * 1.2;
	r.line([[50, 4.2], [50 + sw, 8]], 0.1, 0.6);
	r.rect(49 + sw, 8, 51 + sw, 10.4, 0.5);
	r.disk(50 + sw, 9.2, 0.6 + noise(1, t, 1) * 0.2, 1);
	// Mine cart with the progress.
	r.poly([[45, 36], [59, 36], [57.5, 42], [46.5, 42]], 0.3);
	r.frame(46.6, 37, 57.4, 41, 0.3, 0.5);
	r.disk(48.5, 42.6, 1.2, 0.6);
	r.disk(55.5, 42.6, 1.2, 0.6);
	const sign: Pt = [52, 39];

	const cx = 25;
	const low = mood === "sleep";
	const gy = 42.5; // ground for the feet
	const by = low ? 37 : 33.5;
	// Abdomen segments behind.
	for (let k = 0; k < 4; k++) r.ellipse(cx + 5 + k * 2.6, by - 0.5 + k * 0.6, 3.6 - k * 0.5, 2.6 - k * 0.3, 0.8 - k * 0.06);
	for (let k = 0; k < 3; k++) r.line([[cx + 6.2 + k * 2.6, by - 2.4 + k * 0.6], [cx + 6.6 + k * 2.6, by + 1.8 + k * 0.6]], 0.14, 0.4);
	// Six legs.
	for (let k = 0; k < 3; k++) {
		for (const s of [-1, 1]) {
			const hx = cx + 1 + k * 2.4;
			const kneeX = hx + s * (4 + k) - (s < 0 ? 0 : 0);
			const kneeY = by - (low ? 0.5 : 3) - k * 0.3;
			const footX = hx + s * (6.5 + k * 1.2);
			const step = mood === "watch" ? Math.sin(t + k + s) * 0.6 : 0;
			r.line([[hx, by + 0.5], [kneeX, kneeY], [footX + step, gy - 0.2]], 0.32, 0.72);
		}
	}
	// Thorax.
	r.ellipse(cx, by - 1, 4.6, 3.4, 0.86);
	r.line([[cx - 2, by - 3.2], [cx + 2.6, by - 3.6]], 0.15, 0.45);
	// Scythe arms: swaying, raised high when happy.
	const up = mood === "happy" ? 1 : mood === "sleep" ? -0.6 : 0;
	for (const s of [-1, 1]) {
		const sway = Math.sin(t / 3 + s) * (mood === "watch" ? 1.2 : 0.5);
		const sh: Pt = [cx + s * 3, by - 3];
		const el: Pt = [cx + s * 7.5, by - 9 - up * 4 + sway];
		const tip: Pt = [cx + s * (4.5 - up * 2), by - 15 - up * 5 + sway];
		r.line([sh, el], 0.75, 0.86);
		// the blade: a long curved hook
		r.poly([el, [el[0] + s * 1.6, el[1] - 2], [tip[0] + s * 0.6, tip[1] - 0.4], tip, [el[0] - s * 0.6, el[1] - 1.2]], 0.92);
		r.line([[el[0] + s * 0.6, el[1] - 1.4], [tip[0] + s * 0.2, tip[1] + 0.8]], 0.1, 0.35);
	}
	// Head: big compound eyes, clicking mandibles, feelers.
	const hx = cx - 4.6;
	const hy = by - 3;
	r.ellipse(hx, hy, 2.8, 2.4, 0.88);
	const open = mood === "sleep" ? 0 : (t % 6 < 2 ? 1 : 0.2) + (mood === "happy" ? 0.6 : 0);
	for (const s of [-1, 1]) {
		r.line([[hx - 1.6, hy + s * 0.9], [hx - 4, hy + s * (1.6 + open)], [hx - 5.2, hy + s * (0.5 + open * 0.4)]], 0.32, 0.92);
		const fx = Math.sin(t / 2 + s) * 1;
		r.line([[hx - 0.6, hy - 1.8], [hx - 2.6 + fx, hy - 6 - s], [hx - 5 + fx, hy - 7.6 - s * 0.6]], 0.13, 0.7);
	}
	if (mood === "sleep") {
		r.line([[hx - 1.4, hy - 0.6], [hx + 0.2, hy - 0.4]], 0.15, 0);
		zzz(r, hx + 3, hy - 5, t);
	} else {
		r.disk(hx - 0.9, hy - 0.6, 1.1, 0.35);
		r.disk(hx - 1.2 + (mood === "watch" ? Math.sin(t) * 0.3 : 0), hy - 0.9, 0.35, 0);
	}
	return sign;
};

const DRAW: Partial<Record<Companion, Draw>> = { wolf, raven, harpy, demon, scavenger: scavengers, crawler };

// ---------------------------------------------------------------- phrases

const WORDS: [string, string, string] = ["слово", "слова", "слов"];
const DAYS: [string, string, string] = ["день", "дня", "дней"];

interface Lines {
	streakAtRisk: string[];
	idle: string[];
	empty: string[];
	start: string[];
	half: string[];
	done: string[];
	double: string[];
	nogoal: string[];
}

/** Placeholders: {w} words today, {rem} words left, {s} streak, {i} idle days. */
const LINES: Partial<Record<Companion, Lines>> = {
	wolf: {
		streakAtRisk: ["Волк воет на луну: серия {s} сгорит к рассвету. Пара строк — и стая сыта.", "Стая не бросает своих. {s} подряд — не отдавай их ночи."],
		idle: ["{i} без охоты. Волк исхудал и смотрит на тебя с укором.", "Лес молчит уже {i}. Волк ждёт хоть одного следа на бумаге."],
		empty: ["Волк сидит на камне и ждёт добычи. Первое слово — первый след.", "Охота начинается с одного шага. И с одной строчки.", "Луна взошла, а свиток пуст. Волк тихо рычит."],
		start: ["След взят. До цели {rem}.", "Волк почуял добычу — ещё {rem}.", "Хорошая охота начинается так. Осталось {rem}."],
		half: ["Добыча близко! Ещё {rem}.", "Стая гонит зверя — осталось {rem}."],
		done: ["Добыча поймана! Волк воет на полную луну.", "Норма взята — {w}. Стая сыта.", "Охота удалась. Волк доволен и спокоен."],
		double: ["Двойная добыча! Об этой охоте будут выть годами.", "{w} — вожак стаи гордится."],
		nogoal: ["{w} сегодня. Волк одобрительно скалится.", "Уже {w} — след тянется дальше."],
	},
	raven: {
		streakAtRisk: ["Ворон каркает над могилой серии: {s} — ещё можно спасти.", "Не дай кладбищу забрать серию в {s}. Пара строк — и ворон замолчит."],
		idle: ["{i} тишины. Ворон уже выбил на камне: «Здесь покоится вдохновение».", "Ворон сидит на надгробии {i} подряд и ждёт. Напиши, пока не поздно."],
		empty: ["Ворон смотрит на пустой камень. Высеки первое слово.", "Каррр! Чистый лист — плохая примета.", "Мёртвые не пишут. А ты — живой. Начни."],
		start: ["Ворон кивает: неплохо. До цели {rem}.", "Надпись проступает на камне — ещё {rem}.", "Каррр! Продолжай — {rem} осталось."],
		half: ["Половина эпитафии высечена. Ещё {rem}.", "Ворон уже чистит перья — осталось {rem}."],
		done: ["Надпись высечена! Ворон расправляет крылья.", "{w} — даже кладбище оживилось.", "Цель взята. Ворон улетает с доброй вестью."],
		double: ["Двойная норма! Ворон разнесёт эту весть по всем погостам.", "{w} — летопись, а не надпись."],
		nogoal: ["{w} сегодня. Ворон одобрительно каркает.", "Уже {w}. Ворон внимательно читает."],
	},
	harpy: {
		streakAtRisk: ["Гарпия кружит над серией в {s}: упадёт к ночи, если не написать.", "Скалы шепчут: {s} подряд — не дай ветру их сдуть."],
		idle: ["{i} без слов. Гарпия свила гнездо из твоих пустых листов.", "Гарпия скучает на скале уже {i}. Брось ей хоть строчку."],
		empty: ["Гарпия ждёт на скале. Первое слово — и она взлетит.", "Ветер в горах свистит над пустым листом.", "С вершины видно всё — кроме твоих записей."],
		start: ["Крылья расправлены. До цели {rem}.", "Гарпия набирает высоту — ещё {rem}.", "Хорошее начало. Ещё {rem}."],
		half: ["Половина подъёма позади. Ещё {rem}.", "Выше облаков! Осталось {rem}."],
		done: ["Вершина взята! Гарпия кричит на весь перевал.", "{w} — с этой скалы видно всю долину.", "Цель достигнута. Гарпия кружит от радости."],
		double: ["Двойная норма! Гарпия летит выше гор.", "{w} — небо твоё."],
		nogoal: ["{w} сегодня. Гарпия парит над твоими строками.", "Уже {w}. Ветер попутный."],
	},
	demon: {
		streakAtRisk: ["Демон напоминает о договоре: серия {s} сгорит в полночь.", "Круг призыва слабеет. {s} подряд — подпитай его строчкой."],
		idle: ["{i} без слов. Демон уже читает пункт договора о неустойке.", "Свечи оплыли за {i}. Демон заскучал в круге."],
		empty: ["Демон в круге ждёт приказа. Слово — и он служит.", "Договор подписывается чернилами. Начни.", "Свечи горят, круг начерчен. Не хватает только текста."],
		start: ["Руны загораются. До цели {rem}.", "Демон склоняет голову: продолжай, ещё {rem}.", "Сила растёт — осталось {rem}."],
		half: ["Половина заклинания прочитана. Ещё {rem}.", "Круг пылает — осталось {rem}."],
		done: ["Ритуал завершён! Демон в восторге от твоей воли.", "{w} — даже Тёмный Бог впечатлён.", "Цель взята. Демон верно служит хозяину."],
		double: ["Двойная норма! Демон просит повышения до архидемона.", "{w} — этим текстом можно призывать легионы."],
		nogoal: ["{w} сегодня. Демон одобрительно рычит.", "Уже {w}. Пламя в круге ровное."],
	},
	scavenger: {
		streakAtRisk: ["Падальщики чуют, что серия в {s} слабеет. Не дай её склевать!", "{s} подряд — а стая уже кружит. Пара строк, и они разбегутся."],
		idle: ["{i} без строк. Падальщики выклевали все идеи на лугу.", "Луг пуст уже {i}. Даже падальщики ушли искать слова в другом месте."],
		empty: ["Падальщики клюют пустой луг. Брось им первое слово.", "Стая голодна, а лист пуст.", "Даже падальщик находит, что клюнуть. Найди и ты — одну строчку."],
		start: ["Стая клюёт с аппетитом. До цели {rem}.", "Есть чем поживиться — ещё {rem}.", "Хорошее начало. Ещё {rem}."],
		half: ["Половина луга склёвана. Ещё {rem}.", "Падальщики довольно урчат — осталось {rem}."],
		done: ["Пир на лугу! Падальщики прыгают от радости.", "{w} — стая наелась до отвала.", "Цель взята. Падальщики сыты и мирны."],
		double: ["Двойная норма! Падальщики не могут сдвинуться с места.", "{w} — на этом лугу пировать неделю."],
		nogoal: ["{w} сегодня. Стая довольна.", "Уже {w}. Падальщики клюют дальше."],
	},
	crawler: {
		streakAtRisk: ["Ползун точит клешни: серия в {s} рухнет, как старая крепь.", "{s} подряд — укрепи штольню парой строк."],
		idle: ["{i} без строк. Ползуны обжили пустые штольни твоих заметок.", "Шахта молчит уже {i}. Ползун прислушивается к тишине."],
		empty: ["Ползун-воин стережёт пустую жилу. Добудь первое слово.", "Руда сама себя не добудет. Как и текст.", "В темноте шахты щёлкают жвала. Начни писать."],
		start: ["Кирка звенит. До цели {rem}.", "Жила пошла — ещё {rem}.", "Хорошее начало, рудокоп. Осталось {rem}."],
		half: ["Половина руды в вагонетке. Ещё {rem}.", "Ползун отступает — осталось {rem}."],
		done: ["Вагонетка полна! Ползун поднимает клешни в салюте.", "{w} — богатая жила.", "Цель взята. Шахта гудит от работы."],
		double: ["Двойная норма! Бароны позавидуют такой добыче.", "{w} — руды хватит на всю колонию."],
		nogoal: ["{w} сегодня. Ползун щёлкает жвалами одобрительно.", "Уже {w}. Жила не кончается."],
	},
};

/** The companion's line for the current state (the owl keeps its own). */
export function companionMotivation(who: Companion, st: WriteState, seed = 0): string {
	const set = LINES[who];
	if (who === "owl" || !set) return owlMotivation(st, seed);
	const p = progressOf(st);
	const rem = Math.max(0, st.goal - st.today);
	const w = (n: number) => `${n.toLocaleString("ru-RU")} ${pluralRu(n, WORDS)}`;
	const d = (n: number) => `${n} ${pluralRu(n, DAYS)}`;
	const list =
		st.today === 0
			? st.streak > 0
				? set.streakAtRisk
				: st.idleDays >= 3 && Number.isFinite(st.idleDays)
					? set.idle
					: set.empty
			: st.goal <= 0
				? set.nogoal
				: p >= 1
					? st.today >= st.goal * 2
						? set.double
						: set.done
					: p >= 0.5
						? set.half
						: set.start;
	const line = list[Math.abs(seed) % list.length];
	return line
		.replace("{w}", w(st.today))
		.replace("{rem}", w(rem))
		.replace("{s}", d(st.streak))
		.replace("{i}", Number.isFinite(st.idleDays) ? d(st.idleDays) : "много дней");
}
