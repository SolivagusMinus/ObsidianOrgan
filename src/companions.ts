// Companions for the writing scene: instead of the owl, a wolf, a raven, a
// harpy, a summoned demon, a flock of scavengers or a crawler warrior — each
// in its own place (forest, graveyard, crags, summoning circle, meadow, mine).
// Drawn with the same vector-to-ASCII rasterizer and the same rules as the
// owl: today's progress is written on something in the scene, the mood
// follows the day (waiting, watching you type, asleep, happy at the goal).
// Original drawings and words in the spirit of a dark-fantasy RPG.

import { OWL_COLS, OWL_ROWS, WriteState, noise, owlFrame, owlMood, owlMotivation, owlPixels, progressOf } from "./ascii";
import { ASPECT, Label, PixelFrame, Pt, Raster, centred } from "./raster";
import { Figure, Mat, ball, limb, panel, shadow, tube } from "./shade3d";
import { pluralRu } from "./words";

export type Companion = "owl" | "wolf" | "raven" | "harpy" | "demon" | "scavenger" | "crawler" | "mage" | "wizard" | "lich";

export const COMPANIONS: Record<Companion, string> = {
	owl: "Сова — башня мага, ночь",
	wolf: "Волк — ночной лес",
	raven: "Ворон — старое кладбище",
	harpy: "Гарпия — горные скалы",
	demon: "Демон — круг призыва",
	scavenger: "Падальщики — луг у частокола",
	crawler: "Ползун-воин — шахта",
	mage: "Маг у кафедры — башня с фолиантом (в профиль)",
	wizard: "Маг-звездочёт — колпак, борода, посох (анфас)",
	lich: "Некромант в капюшоне — склеп и гримуар (анфас)",
};

const STAGE = 64;
/** Stage height in world units (the canvas is laid out 64 wide). */
const HH = (OWL_ROWS * STAGE * ASPECT) / OWL_COLS;

type Mood = "wait" | "watch" | "sleep" | "happy";

/** Draws a companion's scene; `fw` ≥ 0 adds fireworks frame `fw`. */
export function companionFrame(who: Companion, st: WriteState, t: number, fw = -1): string {
	if (who === "owl" || !DRAW[who]) return owlFrame(st, t, fw);
	const { r, labels } = companionScene(who, st, t, fw);
	return r.asciiWith(labels);
}

/**
 * Pixel art is coarser than characters, so small figures get closer:
 * zoom k around a stage point (the floor stays where it was).
 */
export const PIXEL_ZOOM: Partial<Record<Companion, [number, number, number]>> = {
	mage: [1.26, 30, 40.5],
	scavenger: [1.25, 36, 41],
};

/** The same scene for the pixel-art look. */
export function companionPixels(who: Companion, st: WriteState, t: number, fw = -1, q = 1): PixelFrame {
	if (who === "owl" || !DRAW[who]) return owlPixels(st, t, fw, q);
	const { r, labels } = companionScene(who, st, t, fw, PIXEL_ZOOM[who], q);
	return r.pixelsWith(labels);
}

function companionScene(who: Companion, st: WriteState, t: number, fw: number, zoom?: [number, number, number], q = 1): { r: Raster; labels: Label[] } {
	const r = new Raster(OWL_COLS, OWL_ROWS, q);
	r.scaleAround(OWL_COLS / STAGE, 0, 0);
	if (zoom) r.scaleAround(zoom[0], zoom[1], zoom[2]);
	const mood: Mood = fw >= 0 ? "happy" : owlMood(st);
	const p = progressOf(st);
	let sign = DRAW[who]!(r, { st, t, mood, p, fw });
	if (zoom) sign = [zoom[1] + (sign[0] - zoom[1]) * zoom[0], zoom[2] + (sign[1] - zoom[2]) * zoom[0]];
	if (fw >= 0) {
		if (zoom) {
			r.resetTransform();
			r.scaleAround(OWL_COLS / STAGE, 0, 0);
		}
		fireworks(r, fw);
	}
	const col = Math.round((sign[0] * OWL_COLS) / STAGE);
	const row = Math.round((sign[1] * OWL_COLS) / STAGE / ASPECT);
	return { r, labels: [centred(` ${Math.round(Math.min(1, p) * 100)}% `, col, row, OWL_COLS)] };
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
	moon(r, 48, 11, 7.5, p, 0.42);
	r.poly([[-1, HH + 1], [-1, 39], [16, 37.5], [34, 38.6], [52, 37.6], [65, 38.5], [65, HH + 1]], 0.12);
	// Dead tree on the left, lit from the left.
	tube(r, [5.5, 44], [5.5, 22], 1.8, 0.9, { v: 0.5 });
	limb(r, [[5.5, 26], [1, 20], [-1, 18]], [0.7, 0.45, 0.3], { v: 0.5 });
	limb(r, [[5.5, 24], [10, 17], [13, 15.5]], [0.7, 0.45, 0.3], { v: 0.5 });
	tube(r, [10, 17], [9.5, 13], 0.4, 0.2, { v: 0.5 });
	tube(r, [6, 30], [12, 27.5], 0.5, 0.25, { v: 0.5 });
	// Crosses and small stones with a lit face and a dark side.
	for (const [x, y, s] of [[17, 36.5, 0.8], [55, 35.5, 1], [61.5, 37.5, 0.7]] as const) {
		panel(r, [[x + 0.5 * s, y - 6 * s], [x + 1.1 * s, y - 6.4 * s], [x + 1.1 * s, y + 0.6], [x + 0.5 * s, y + 1]], [1, 0, 0.4], { v: 0.5 });
		r.rect(x - 0.5 * s, y - 6 * s, x + 0.5 * s, y + 1, 0.42);
		r.rect(x - 2.2 * s, y - 4.6 * s, x + 2.2 * s, y - 3.7 * s, 0.42);
	}
	for (const [x, y] of [[12.5, 37], [47, 37.5]] as const) {
		panel(r, [[x + 2, y], [x + 3, y - 0.6], [x + 3, y + 3.4], [x + 2, y + 4]], [1, 0, 0.3], { v: 0.4 });
		r.rect(x - 2, y, x + 2, y + 4, 0.3);
		r.disk(x, y, 2, 0.3);
	}
	// Ground mist drifting in front of the stones.
	for (let k = 0; k < 3; k++) {
		const y = 34 + k * 3.4;
		const dx = ((t * 0.25 + k * 23) % 92) - 22;
		r.capsule([dx, y], [dx + 20, y], 0.7, 0.08);
	}

	// The big tombstone, a block: front face, right side in shadow, rounded top.
	const front = 0.36;
	panel(r, [[38.5, 33], [41, 31.4], [41, 41.2], [38.5, 42.5]], [1, 0.1, 0.35], { v: 0.55 });
	r.rect(25.5, 33, 38.5, 42.5, front);
	r.disk(32, 33, 6.5, front);
	r.ellipse(30, 31, 3.6, 2.8, front + 0.06); // the lit upper left of the face
	r.frame(26.8, 34, 37.2, 41.6, 0.3, 0.55);
	r.poly([[24, 42], [40, 42], [42.6, 40.8], [42.6, 42.2], [40, 43.6], [24, 43.6]], 0.45);
	shadow(r, 34, 26.8, 4.6, 0.5);
	const sign: Pt = [32, 38];

	// The raven, three-quarter view facing left, sitting upright: chest high, tail hanging down.
	const cx = 33;
	const by = 21.4;
	r.scaleAround(1.85, cx, 26.8);
	const feather: Mat = { v: 0.95, spec: 0.3 };
	const dark: Mat = { v: 0.62, amb: 0.5 };
	const crease = (pts: Pt[]) => r.line(pts, 0.11, 0.1);
	const flap = Math.sin(t * 0.9);
	const sh: Pt = [cx + 0.6, by - 2.4];
	if (mood === "happy") wing(r, [sh[0] + 1, sh[1] - 0.3], 1, 0.72, flap, dark);
	// Tail: a wedge of feathers over the edge of the stone, two creases.
	tube(r, [cx + 2.6, by + 2], [cx + 6.6, by + 8.4], 1.5, 1.1, feather);
	crease([[cx + 3.8, by + 4], [cx + 7.2, by + 8.8]]);
	crease([[cx + 4.6, by + 3.4], [cx + 7.7, by + 8]]);
	// Legs grip the stone.
	for (const [lx, m] of [[cx + 0.8, dark], [cx - 1.2, feather]] as const) {
		tube(r, [lx, by + 2.4], [lx - 0.1, by + 5.9], 0.34, 0.26, m);
		limb(r, [[lx - 1.5, by + 6.2], [lx - 0.1, by + 5.9], [lx + 1, by + 6.2]], [0.18, 0.24, 0.18], m);
	}
	ball(r, cx, by, 5, 3.5, feather, 0.62);
	ball(r, cx - 2.2, by - 2.4, 2.8, 3.2, feather, 0.15); // chest
	if (mood !== "happy") {
		// Folded near wing along the back; creases at its lower edge and between the primaries.
		ball(r, cx + 1.3, by - 0.4, 4.6, 2.4, { v: 0.86, spec: 0.25 }, 0.62);
		crease([[cx - 2.4, by - 1.6], [cx - 0.6, by + 1.2], [cx + 2.4, by + 2.8], [cx + 4.6, by + 3.2]]);
		crease([[cx + 1.6, by + 0.3], [cx + 4.6, by + 2.2]]);
	} else {
		wing(r, sh, -1, 1.1, flap, feather);
	}
	// Head: tilts while watching, tucked when asleep.
	const tilt = mood === "watch" ? Math.sin(t * 0.35) * 0.35 : mood === "sleep" ? 0.55 : 0;
	const hx = cx - 3.4;
	const hy = mood === "sleep" ? by - 3.4 : by - 6.2;
	ball(r, hx, hy, 2.75, 2.5, feather);
	crease([[hx + 1.6, hy + 2], [hx + 2.6, hy + 0.4]]); // where the head meets the back
	const B = (x: number, y: number) => rp(x, y, tilt, hx, hy);
	tube(r, B(hx - 1.7, hy + 0.3), B(hx - 6.4, hy + 1.4), 1, 0.14, { v: 0.8, amb: 0.35, spec: 0.7 }); // beak
	r.line([B(hx - 6, hy + 1.3), B(hx - 2.1, hy + 0.9)], 0.09, 0.1);
	const [ex, ey] = B(hx - 0.6, hy - 0.6);
	eye(r, ex, ey, 0.7, mood, blinkAt(t, mood, 3), mood === "watch" ? -1 : 0);
	if (mood === "sleep") zzz(r, hx + 1, hy - 3, t);
	return sign;
};

/** An open raven wing raised from the shoulder: a feathered panel with a strong leading edge. `side` -1 = left. */
function wing(r: Raster, sh: Pt, side: number, k: number, flap: number, m: Mat) {
	const a = side * (0.45 - flap * 0.3);
	const shape: Pt[] = [[0, 0], [3, -3.6], [7, -7], [13.5, -8.6], [11.8, -6.6], [12.6, -5.5], [10.4, -4.4], [11, -3.2], [8.6, -2.5], [9, -1.3], [5.8, -0.6], [3, 1.4]];
	const pts = rot(shape.map(([x, y]) => [sh[0] + side * x * k, sh[1] + y * k] as Pt), a, sh[0], sh[1]);
	panel(r, pts, [side * 0.35, -0.3, 1], m, (x, y) => 0.55 + 0.45 * Math.cos(Math.atan2(y - sh[1], (x - sh[0]) * side) * 16));
	const [w0, w1, w2] = [pts[1], pts[2], pts[3]];
	limb(r, [sh, w0, w1, w2], [1.1 * k, 0.95 * k, 0.7 * k, 0.25 * k], { ...m, v: Math.min(1, m.v + 0.08) });
}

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

/** A bat wing from the shoulder blade: bones and a scalloped membrane between them. */
function batWing(r: Raster, root: Pt, side: number, k: number, lift: number, bone: Mat, skin: Mat) {
	const P = (x: number, y: number): Pt => [root[0] + side * x * k, root[1] + (y - lift) * k];
	const elbow = P(7, -8);
	const wrist = P(13, -11);
	const tips = [P(18.5, -3.5), P(16.5, 4), P(10.5, 8.5)];
	const base = [root[0] + side * 2 * k, root[1] + 7 * k] as Pt;
	// Scallops: each edge between two finger tips sags towards the wrist.
	const sag = (a: Pt, b: Pt): Pt => [((a[0] + b[0]) / 2) * 0.72 + wrist[0] * 0.28, ((a[1] + b[1]) / 2) * 0.72 + wrist[1] * 0.28];
	const outline: Pt[] = [root, elbow, wrist, tips[0], sag(tips[0], tips[1]), tips[1], sag(tips[1], tips[2]), tips[2], sag(tips[2], base), base];
	panel(r, outline, [side * 0.5, -0.2, 1], skin);
	limb(r, [root, elbow, wrist], [1.1 * k, 0.8 * k, 0.55 * k], bone);
	for (const tip of tips) tube(r, wrist, tip, 0.45 * k, 0.12 * k, bone);
	tube(r, wrist, P(14.5, -13.4), 0.42 * k, 0.1 * k, bone); // the thumb claw
}

const demon: Draw = (r, { st, t, mood, p }) => {
	// A cave; on the floor a summoning circle with candles. The demon serves.
	void st;
	const wall = (pts: Pt[]) => {
		r.poly(pts, 0.05);
		r.line(pts.slice(1, -1), 0.3, 0.3);
		for (let k = 0; k < 5; k++) r.line([[pts[2][0] - 2 - (k % 2), 6 + k * 7], [pts[2][0] - 4 + (k % 3), 9 + k * 7]], 0.15, 0.32);
	};
	wall([[-1, -1], [-1, HH + 1], [6, HH + 1], [9, 30], [6, 18], [9, 8], [5, -1]]);
	wall([[65, -1], [65, HH + 1], [58, HH + 1], [55, 28], [58, 16], [55, 6], [59, -1]]);
	for (let i = 0; i < 9; i++) {
		const x = 8 + i * 6 + noise(i, 3, 3) * 2;
		const h = 2 + noise(i, 4, 7) * 4;
		tube(r, [x, -1], [x, h], 1.3, 0.15, { v: 0.4 });
	}
	// Runes on the walls glow with progress.
	for (let i = 0; i < 4; i++) {
		const on = i < Math.round(p * 4);
		const [x, y] = [[3.2, 14], [59.6, 12], [2.8, 26], [59.8, 24]][i];
		r.text(i % 2 ? "*" : "+", x, y, 0.6, on ? 0.98 : 0.35);
	}
	// The circle on the floor, seen at an angle.
	const ccx = 32;
	const ccy = 39.5;
	const RX = 21;
	const RY = 3.9;
	const glow = 0.5 + 0.2 * Math.sin(t / 2);
	r.ellipse(ccx, ccy, RX + 1, RY + 0.6, 0.24);
	r.ellipse(ccx, ccy, RX, RY, 0);
	r.ellipse(ccx, ccy, RX - 1.4, RY - 0.5, 0.1);
	const star: Pt[] = [];
	for (let k = 0; k < 5; k++) {
		const a = -Math.PI / 2 + ((k * 2) % 5) * ((Math.PI * 2) / 5);
		star.push([ccx + Math.cos(a) * (RX - 2), ccy + Math.sin(a) * (RY - 0.7)]);
	}
	r.line([...star, star[0]], 0.18, glow);
	const sign: Pt = [ccx, ccy];
	const candle = (k: number, front: boolean) => {
		const a = -Math.PI / 2 + k * ((Math.PI * 2) / 5) + 0.3;
		const x = ccx + Math.cos(a) * RX;
		const y = ccy + Math.sin(a) * RY;
		if (y > ccy !== front) return;
		tube(r, [x, y], [x, y - 2.2], 0.55, 0.5, { v: 0.85 });
		const fl = noise(k, t, 5);
		if (mood !== "sleep" || fl > 0.5) ball(r, x + (fl - 0.5) * 0.3, y - 3.1 - fl * 0.3, 0.5, 0.95 + fl * 0.4, { v: 1, amb: 0.9 });
	};
	for (let k = 0; k < 5; k++) candle(k, false);

	const kneel = mood === "sleep";
	const happy = mood === "happy";
	const cx = 31.5;
	const br = Math.sin(t / 2.5) * 0.3; // breathing
	const near: Mat = { v: 0.95, amb: 0.58, spec: 0.25 };
	const far: Mat = { v: 0.68, amb: 0.62 };
	const crease = (pts: Pt[], w = 0.13) => r.line(pts, w, 0.08);
	const Y = (y: number) => y + (kneel ? 3.6 : 0); // the upper body sinks when kneeling

	shadow(r, cx + 1, 39.2, 7.5, 1.1);
	r.scaleAround(1.12, cx, 39); // the demon fills the cave
	// Wings behind, darker than the body.
	const lift = happy ? 2.4 + Math.sin(t * 0.8) * 1.2 : br * 2;
	batWing(r, [cx + 3, Y(18.5)], 1, happy ? 0.9 : 0.72, lift, { v: 0.62, amb: 0.5 }, { v: 0.2, amb: 1 });
	batWing(r, [cx - 3.5, Y(18.5)], -1, happy ? 0.96 : 0.78, lift, { v: 0.75, amb: 0.5 }, { v: 0.26, amb: 1 });
	// Tail behind the legs, ending in a spade.
	const tw = Math.sin(t / 3) * 1.4;
	limb(r, [[cx + 2, Y(27.5)], [cx + 8, Y(31.5)], [cx + 13, Y(30.5) + tw], [cx + 15, Y(26) + tw]], [0.95, 0.7, 0.5, 0.3], far);
	panel(r, [[cx + 15, Y(23.2) + tw], [cx + 16.9, Y(26.2) + tw], [cx + 15, Y(27.2) + tw], [cx + 13.3, Y(26) + tw]], [0.3, -0.4, 1], { v: 0.8 });

	const leg = (f: Figure, s: number, m: Mat) => {
		const hip: Pt = [cx + s * 2.8, Y(27.6)];
		if (kneel) {
			const knee: Pt = [cx + s * 3.4 - 2.6, 38];
			f.limb([hip, knee], [2.6, 1.7], m).limb([knee, [knee[0] + 6.2, 38.5], [knee[0] + 8.2, 37.7]], [1.5, 0.95, 0.65], m);
			return;
		}
		const knee: Pt = [cx + s * 3.3 - 1.3, 31.6];
		const hock: Pt = [cx + s * 3.6 + 1.7, 35.4];
		const hoof: Pt = [cx + s * 3.2, 38.3];
		f.ball(hip[0], hip[1] + 1, 2.6, 2.9, m) // haunch
			.limb([[hip[0], hip[1] + 1.4], knee, hock, hoof], [2.6, 1.7, 1.15, 0.85], m)
			.ball(hoof[0] - 0.3, hoof[1] + 0.3, 1.6, 0.9, { v: 0.6, amb: 0.5, spec: 0.6 });
	};
	const shoulder = (s: number): Pt => [cx + (s < 0 ? -6.6 : 5.4), Y(17.8) + br];
	const arm = (f: Figure, s: number, m: Mat) => {
		const sh = shoulder(s);
		let elbow: Pt;
		let hand: Pt;
		if (happy) {
			elbow = [sh[0] + s * 4.2, sh[1] - 4.4];
			hand = [sh[0] + s * 4.8, sh[1] - 10];
		} else if (kneel) {
			elbow = [sh[0] + s * 1.2, sh[1] + 5.4];
			hand = [cx + s * 2.4 - 1.6, 34.4];
		} else {
			// Hanging at the sides, a little away from the body, claws ready.
			const sway = Math.sin(t / 2.5 + s) * 0.3;
			elbow = [sh[0] + s * 2.2, sh[1] + 5.8];
			hand = [sh[0] + s * 2.6 + sway, sh[1] + 11];
		}
		f.ball(sh[0], sh[1], 2.6, 2.3, m) // deltoid
			.limb([sh, elbow], [1.9, 1.4], m)
			.limb([elbow, hand], [1.5, 1], m)
			.ball(hand[0], hand[1], 1.3, 1.15, m);
		const dir = happy ? -1 : 1;
		for (let c = -1; c <= 1; c++) f.tube([hand[0] + c * 0.55, hand[1] + dir * 0.7], [hand[0] + c * 0.9 - s * 0.4, hand[1] + dir * 2.2], 0.24, 0.06, { v: 1 });
	};

	// Far leg and far arm, then the body over them, then the near limbs, then the head.
	const back = new Figure(r, 0.45);
	leg(back, 1, far);
	arm(back, 1, far);
	back.draw();

	const top = Y(17.6) + br;
	const body = new Figure(r, 0.5);
	body.ball(cx - 0.4, Y(26.8), 4.6, 2.6, near) // pelvis
		.ball(cx - 0.8, Y(23.6) + br * 0.5, 3.5, 3.6, near) // belly
		.ball(cx - 0.6, top + 2.6, 7.6, 4.3, near) // ribcage
		.ball(cx + 2.4, top + 1.8, 3, 2.3, far) // far pec
		.ball(cx - 3.3, top + 1.8, 3.6, 2.5, near) // near pec
		.tube([cx - 0.8, top], [cx - 1.2, top - 3], 2, 1.7, near) // neck
		.then(() => {
			crease([[cx - 0.8, Y(21.4)], [cx - 0.9, Y(26)]]);
			for (let k = 0; k < 2; k++) crease([[cx - 3.2, Y(22.6 + k * 1.8)], [cx + 1.6, Y(22.6 + k * 1.8)]], 0.11);
			crease([[cx - 6.6, top + 3.6], [cx - 3.2, top + 4.4], [cx - 0.5, top + 3.6]]);
		});
	leg(body, -1, near);
	body.draw();
	const arms = new Figure(r, 0.45);
	arm(arms, -1, near);
	arms.draw();

	// Head: skull, heavy jaw, brow, glowing eyes, horns curling back.
	const look = mood === "watch" ? Math.sin(t * 0.3) * 0.8 : 0;
	const hx = cx - 1.4 + look;
	const hy = top - 5 + (kneel ? 1.4 : 0);
	const head = new Figure(r, 0.45);
	head.limb([[hx + 1.2, hy - 2], [hx + 4, hy - 4.4], [hx + 5.2, hy - 8.2], [hx + 3.8, hy - 10.6]], [1.05, 0.75, 0.48, 0.12], far)
		.ball(hx, hy, 3.1, 3.3, near)
		.ball(hx - 0.4, hy + 2.4, 2.3, 1.6, near) // jaw
		.limb([[hx - 2.2, hy - 2], [hx - 5.2, hy - 4.2], [hx - 6.6, hy - 8.2], [hx - 5, hy - 11]], [1.15, 0.85, 0.52, 0.12], { v: 0.95, spec: 0.5 })
		.then(() => {
			crease([[hx - 2.6, hy - 1], [hx - 0.3, hy - 0.2], [hx + 2, hy - 1]], 0.17); // brow
			if (kneel) {
				for (const sx of [-1, 1]) crease([[hx + sx * 1.6 - 0.4, hy + 0.5], [hx + sx * 0.4 - 0.4, hy + 0.6]], 0.11);
			} else {
				r.ellipse(hx - 1.3 + look * 0.3, hy + 0.5, 0.85, 0.42, 0);
				r.ellipse(hx - 1.3 + look * 0.3, hy + 0.5, 0.55, 0.3, 1);
				r.ellipse(hx + 1.1 + look * 0.3, hy + 0.5, 0.7, 0.38, 0);
				r.ellipse(hx + 1.1 + look * 0.3, hy + 0.5, 0.42, 0.26, 0.9);
			}
			crease([[hx - 1.7, hy + 2.8], [hx + 0.9, hy + 2.8]], happy ? 0.26 : 0.11);
			if (happy) for (const fx of [hx - 1.1, hx + 0.4]) tube(r, [fx, hy + 2.6], [fx, hy + 3.4], 0.18, 0.05, { v: 1 });
		})
		.draw();

	r.resetTransform();
	r.scaleAround(OWL_COLS / STAGE, 0, 0);
	for (let k = 0; k < 5; k++) candle(k, true);
	if (happy) {
		for (let k = 0; k < 7; k++) {
			const x = ccx - RX + 3 + k * ((2 * RX - 6) / 6);
			if (Math.abs(x - cx) < 6) continue;
			const h = 3 + noise(k, t, 11) * 4;
			tube(r, [x, ccy], [x + (noise(k, t, 3) - 0.5) * 1.5, ccy - h], 1.1, 0.1, { v: 1, amb: 0.7 });
		}
	}
	if (kneel) zzz(r, hx + 4, hy - 5, t);
	return sign;
};

/** Rough rock texture in [0, 1]. */
function vnoiseRock(x: number, y: number): number {
	return 0.5 + 0.5 * Math.sin(x * 1.3 + Math.sin(y * 0.7) * 2) * Math.cos(y * 0.9 - x * 0.4);
}

// ------------------------------------------------------------- scavengers

/**
 * One scavenger, three-quarter view: a heavy flightless bird on strong legs,
 * long neck, big hooked beak. `face` 1 = looks right; `dim` < 1 sets it back in the haze.
 */
function scavenger(r: Raster, x: number, y: number, k: number, face: number, t: number, mood: Mood, phase: number, dim = 1) {
	const sit = mood === "sleep";
	const hop = mood === "happy" ? Math.abs(Math.sin(t * 0.9 + phase)) * 2.2 : 0;
	const by = y - (sit ? 3.4 : 7.4) * k - hop;
	const cyc = (t + phase * 7) % 16;
	const peck = mood === "wait" && cyc < 4 ? Math.sin((cyc / 4) * Math.PI) : 0;
	const look = mood === "watch";
	const near: Mat = { v: 0.95 * dim, amb: 0.5, spec: 0.2 };
	const far: Mat = { v: 0.66 * dim, amb: 0.6 };
	const X = (dx: number) => x + face * dx * k;
	const Yb = (dy: number) => by + dy * k;
	shadow(r, X(0.6), y + 0.2, 5.6 * k, 0.8 * k);

	const leg = (f: Figure, m: Mat, off: number) => {
		const hip: Pt = [X(off), Yb(1.8)];
		const knee: Pt = [X(off + 1.5), Yb(4.6)];
		const hock: Pt = [X(off - 0.8), y - 2.2 * k - hop];
		const toe: Pt = [X(off + 1.8), y - hop];
		f.ball(hip[0], hip[1] + 1 * k, 1.9 * k, 2.2 * k, m) // drumstick
			.limb([[hip[0], hip[1] + 1.4 * k], knee, hock, toe], [1.5 * k, 1 * k, 0.5 * k, 0.32 * k], m)
			.tube(hock, [X(off - 2), y - hop], 0.4 * k, 0.2 * k, m); // back toe
	};
	if (!sit) {
		const back = new Figure(r, 0.4);
		leg(back, far, 1.2);
		back.draw();
	}
	const body = new Figure(r, 0.45);
	for (let i = 0; i < 3; i++) body.tube([X(-3.6), Yb(-0.6)], [X(-7.8 + i * 0.4), Yb(-3.8 + i * 1.7)], 1.05 * k, 0.4 * k, i === 1 ? near : far); // tail plume
	body.ball(x, by, 5.3 * k, 3.8 * k, near, -face * 0.18).ball(X(1.8), Yb(1.2), 3.4 * k, 2.6 * k, near); // body, breast
	const flap = mood === "happy" ? Math.sin(t * 1.8 + phase) * 1.4 : 0;
	body.ball(X(-0.8), Yb(-0.8 - flap), 2.8 * k, 1.5 * k, { ...near, v: near.v * 0.85 }, face * (0.25 - flap * 0.2)); // little wing
	body.then(() => r.line([[X(-3.2), Yb(0.1 - flap)], [X(-0.6), Yb(0.7 - flap)], [X(1.6), Yb(0.2 - flap)]], 0.12 * k, 0.08));
	if (!sit) leg(body, near, -0.4);
	body.draw();

	// Neck and head; asleep it rests the head on its back.
	let hx: number;
	let hy: number;
	const neck = new Figure(r, 0.4);
	if (sit) {
		hx = X(-0.6);
		hy = Yb(-3.6);
		neck.tube([X(2.6), Yb(-1.4)], [hx, hy + 0.6 * k], 1.3 * k, 1 * k, near);
	} else {
		hx = X(5.2 + peck * 2.6);
		hy = Yb(-8.6 + peck * 13);
		const mid: Pt = [X(4.8 + peck * 1.4), Yb(-4.4 + peck * 5)];
		neck.limb([[X(3.2), Yb(-1.2)], mid, [hx - face * 0.6 * k, hy + 1.4 * k]], [1.7 * k, 1.15 * k, 0.95 * k], near);
	}
	neck.ball(hx, hy, 1.8 * k, 1.65 * k, near);
	const ba = sit ? 0.5 : peck * 1 + (look ? Math.sin(t * 0.4 + phase) * 0.25 : 0);
	const tipPts = rot([[hx + face * 1.2 * k, hy + 0.2 * k], [hx + face * 5 * k, hy + 0.9 * k], [hx + face * 5.3 * k, hy + 1.9 * k]], face * ba, hx, hy);
	neck.tube(tipPts[0], tipPts[1], 0.95 * k, 0.22 * k, { v: 0.9 * dim, amb: 0.45, spec: 0.6 }).tube(tipPts[1], tipPts[2], 0.24 * k, 0.08 * k, { v: dim, amb: 0.5 });
	for (let i = 0; i < 3; i++) neck.tube([hx - face * 0.6 * k, hy - 1.1 * k], [hx - face * (1.6 + i * 0.5) * k, hy - (2.6 - i * 0.5) * k], 0.3 * k, 0.08 * k, far); // crest
	neck.then(() => {
		r.line([rp(hx + face * 1.4 * k, hy + 0.6 * k, face * ba, hx, hy), rp(hx + face * 4.4 * k, hy + 1 * k, face * ba, hx, hy)], 0.09 * k, 0.08);
		if (!sit) eye(r, hx + face * 0.3 * k, hy - 0.3 * k, 0.55 * k, mood, blinkAt(t, mood, Math.round(phase * 5)), look ? face : 0);
	});
	neck.draw();
}

const scavengers: Draw = (r, { st, t, mood, p }) => {
	// Evening meadow by a camp palisade; three scavengers forage, the far one in the haze.
	stars(r, st, t, (x, y) => y < 12, 8, 12);
	moon(r, 52, 6.5, 4, p, 0.5);
	r.poly([[-1, HH + 1], [-1, 30], [10, 27.5], [22, 29.5], [36, 27], [50, 29], [65, 27.6], [65, HH + 1]], 0.07);
	// Palisade of the camp in the distance, a watchtower: lit stakes with a shaded side.
	for (let i = 0; i < 16; i++) {
		const x = 20 + i * 1.6;
		const h = 4 + noise(i, 1, 1) * 0.8;
		tube(r, [x, 30.6], [x, 30.6 - h], 0.62, 0.5, { v: 0.4, amb: 0.5 });
	}
	panel(r, [[46.5, 22], [47.6, 21.4], [47.6, 30.2], [46.5, 30.6]], [1, 0, 0.3], { v: 0.4 });
	r.rect(43.5, 22, 46.5, 30.6, 0.3);
	r.poly([[42.6, 22.2], [45, 19], [47.4, 22.2], [48.4, 21.6], [45.6, 18.6]], 0.36);
	r.poly([[-1, HH + 1], [-1, 39], [20, 38], [40, 39.2], [65, 38.2], [65, HH + 1]], 0.1);
	const sign = board(r, 51, 33.5, 11, 4, 3.6);
	scavenger(r, 41.5, 37.4, 0.78, -1, t, mood, 1.4, 0.72);
	scavenger(r, 10.5, 40, 0.98, 1, t, mood, 0.3, 0.86);
	// Swaying grass between the rows.
	for (let i = 0; i < 18; i++) {
		const gx = 1 + i * 3.6 + noise(i, 2, 2) * 1.5;
		const sw = Math.sin(t / 3 + i * 0.7) * 0.7;
		r.line([[gx, 44.5], [gx + sw * 0.6, 42.4], [gx + sw, 40.6 + noise(i, 3, 3)]], 0.17, 0.42);
	}
	scavenger(r, 27, 44, 1.3, 1, t, mood, 0.9, 1);
	if (mood === "sleep") zzz(r, 33, 30, t);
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

// ------------------------------------------------------------------ mage

/** A skull: cranium, jaw, dark sockets (facing a little to the side by `dir`). */
function skull(r: Raster, x: number, y: number, k: number, dir = 1, v = 0.8) {
	const bone: Mat = { v, amb: 0.5, spec: 0.3 };
	ball(r, x, y, 1.5 * k, 1.35 * k, bone);
	ball(r, x + dir * 0.35 * k, y + 1.1 * k, 0.95 * k, 0.6 * k, bone);
	r.disk(x + dir * 0.05 * k, y + 0.15 * k, 0.42 * k, 0);
	r.disk(x + dir * 0.85 * k, y + 0.15 * k, 0.36 * k, 0);
	r.disk(x + dir * 0.5 * k, y + 0.75 * k, 0.18 * k, 0);
}

const mage: Draw = (r, { st, t, mood, p }) => {
	// A necromancer's tower: a tall window with the moon (it fills with today's
	// progress), a rune circle on the floor (its runes light up one by one),
	// a candelabrum and skulls. He stands at a lectern over a huge folio; the
	// progress is written on its pages, and at the goal the folio flares.
	const F = 39.5; // floor
	const sleep = mood === "sleep";
	const happy = mood === "happy";
	// Stone wall: faint courses of bricks.
	for (let row = 0; row < 7; row++) {
		const y = 3 + row * 5.2;
		r.line([[-1, y], [65, y]], 0.1, 0.16);
		for (let k = 0; k < 9; k++) {
			const x = (row % 2 ? 3.5 : 0) + k * 7.5 + noise(k, row, 13) * 1.2;
			r.line([[x, y], [x, y + 5.2]], 0.1, 0.16);
		}
	}
	// A tall narrow window: night sky, stars, the moon.
	const W: Pt[] = [[4, 29], [4, 11]];
	for (let k = 0; k <= 10; k++) W.push([8.5 + Math.cos(Math.PI - (k / 10) * Math.PI) * 4.5, 11 - Math.sin((k / 10) * Math.PI) * 5.5]);
	W.push([13, 29]);
	r.poly(W, 0);
	r.line([...W, W[0]], 0.55, 0.5);
	r.line([[8.5, 5.5], [8.5, 29]], 0.28, 0.4);
	stars(r, st, t, (x, y) => x > 4.8 && x < 12.2 && y > 6 && y < 28.4 && Math.hypot(x - 10.4, y - 11) > 2.4, 8, 28);
	moon(r, 10.4, 11, 1.75, p, 0.6);
	r.rect(3, 29, 14, 30.2, 0.4);
	// A ledge with skulls on the right wall.
	r.rect(50, 19.6, 64.5, 20.6, 0.45);
	skull(r, 57, 16.4, 2.3, -1, 0.78);
	// Floor and the rune circle.
	r.rect(-1, F, 65, HH + 1, 0.07);
	const ccx = 30;
	const ccy = F + 2;
	const RX = 21;
	const RY = 2.3;
	const pulse = 0.5 + 0.5 * Math.sin(t / 2);
	r.ellipse(ccx, ccy, RX + 0.8, RY + 0.55, happy ? 0.45 + pulse * 0.2 : 0.24);
	r.ellipse(ccx, ccy, RX, RY, 0.03);
	const lit = Math.round(Math.min(1, p) * 10);
	for (let k = 0; k < 10; k++) {
		const a = (k / 10) * Math.PI * 2 + 0.3;
		const on = k < lit && !sleep;
		r.text(k % 3 === 0 ? "*" : k % 3 === 1 ? "+" : "x", ccx + Math.cos(a) * (RX - 2.5), ccy + Math.sin(a) * (RY - 0.6), 0.55, on ? (happy ? 0.9 + pulse * 0.1 : 0.95) : 0.3);
	}
	// A tall candelabrum with three candles.
	const cdx = 47;
	tube(r, [cdx, F], [cdx, 24.5], 0.45, 0.35, { v: 0.6, amb: 0.5, spec: 0.4 });
	ball(r, cdx, F - 0.3, 2, 0.6, { v: 0.5 });
	r.line([[cdx - 3, 23.2], [cdx - 2.6, 24.6], [cdx, 25], [cdx + 2.6, 24.6], [cdx + 3, 23.2]], 0.28, 0.6);
	[cdx - 3, cdx, cdx + 3].forEach((x, k) => {
		const top = k === 1 ? 20.2 : 21.2;
		tube(r, [x, 23.3 - (k === 1 ? 1.2 : 0)], [x, top], 0.42, 0.4, { v: 0.85, amb: 0.6 });
		if (sleep) {
			const ph = (t + k * 3) % 8;
			r.disk(x + Math.sin(ph) * 0.4, top - 1 - ph * 0.6, 0.25, 0.4);
			return;
		}
		const fl = noise(k, t, 5);
		ball(r, x + (fl - 0.5) * 0.3, top - 1 - fl * 0.3, 0.42, 0.85 + fl * 0.3, { v: 1, amb: 0.9 });
	});
	skull(r, 54, F - 2.4, 1.8, -1, 0.66); // one more on the floor

	// The lectern and the folio.
	const lx = 36;
	tube(r, [lx, F], [lx, 27], 0.75, 0.6, { v: 0.55, amb: 0.5 });
	ball(r, lx, F - 0.3, 2.4, 0.7, { v: 0.45 });
	const top0: Pt = [lx - 5.4, 26.2];
	const top1: Pt = [lx + 5.4, 23.6];
	panel(r, [top0, top1, [top1[0], top1[1] + 1.3], [top0[0], top0[1] + 1.3]], [0.1, -0.7, 1], { v: 0.6, amb: 0.5 });
	const bx = lx;
	const by = 23.9;
	const lift = happy ? -0.4 : 0;
	const pageL: Pt[] = [[bx, by + lift], [bx - 5.6, by + 1.2], [bx - 5.6, by - 2.5], [bx, by - 3.9 + lift]];
	const pageR: Pt[] = [[bx, by + lift], [bx + 5.6, by - 1.2], [bx + 5.6, by - 4.8], [bx, by - 3.9 + lift]];
	r.poly([[bx - 6, by + 1.6], [bx + 6, by - 0.9], [bx + 6, by - 5.1], [bx - 6, by - 2.8]], 0.22); // cover
	panel(r, pageL, [-0.2, -0.6, 1], { v: 0.9, amb: 0.7 }, (x) => 0.82 + 0.18 * Math.sin(x * 5));
	panel(r, pageR, [0.2, -0.6, 1], { v: 0.96, amb: 0.7 }, (x) => 0.82 + 0.18 * Math.sin(x * 5));
	r.line([[bx, by - 3.9 + lift], [bx, by + lift]], 0.12, 0.3);
	const every = mood === "watch" ? 7 : 16;
	const fp = t % every;
	if (!sleep && !happy && fp < 3) {
		// A page turning over.
		const w = Math.cos(((fp + 0.5) / 3) * Math.PI) * 5.2;
		panel(r, [[bx, by], [bx + w, by - Math.sign(w) * 1.2 - 0.8], [bx + w, by - Math.sign(w) * 1.2 - 4.4], [bx, by - 3.9]], [w > 0 ? 0.4 : -0.4, -0.5, 1], { v: 1, amb: 0.8 });
	}
	const sign: Pt = [bx + 0.3, by - 1.9];

	// ---- the necromancer, standing at the lectern, turned toward it
	const cx = 24;
	const br = Math.sin(t / 2.8) * 0.2;
	const bow = sleep ? 1.8 : 0;
	const robe: Mat = { v: 0.62, amb: 0.4, spec: 0.18 };
	const robeFar: Mat = { v: 0.42, amb: 0.55 };
	const skin: Mat = { v: 0.85, amb: 0.55, spec: 0.15 };
	const hair: Mat = { v: 1, amb: 0.7 };
	shadow(r, cx + 1, F + 0.3, 7, 0.7);
	const shY = 20.2 + br;
	const nearSh: Pt = [cx + 1.4, shY + 0.4];
	const farSh: Pt = [cx + 2.8, shY - 0.6];
	// Far arm, darker, behind the body.
	const back = new Figure(r, 0.4);
	if (happy) back.limb([farSh, [cx + 6, shY - 4.5], [cx + 7.5, shY - 9.5]], [1.3, 1.1, 0.9], robeFar);
	else back.limb([farSh, [cx + 5.6, shY + 2.2], [bx + 2.2, by - 3.2]], [1.3, 1.1, 0.85], robeFar);
	back.draw();
	// Robe: a long cone from the shoulders to the floor, a high collar.
	const body = new Figure(r, 0.5);
	body.tube([cx + 0.6, shY + 0.6], [cx - 0.4, F - 1.6], 3.1, 5.4, robe)
		.ball(cx - 0.4, F - 1.2, 5.6, 1.3, robe) // hem on the floor
		.ball(cx + 0.8, shY + 0.4, 3.8, 2.2, robe) // shoulders
		.ball(cx - 0.6, shY - 1.2, 1.9, 2.1, robeFar); // collar behind the neck
	body.draw();
	// Head: long white hair falling back, a long beard, a hooked nose; bowed when asleep.
	const hx = cx + 1.6 + bow * 0.8;
	const hy = 15.6 + br + bow;
	const head = new Figure(r, 0.45);
	head.ball(hx, hy, 2.1, 2.4, skin)
		.ball(hx + 1.9, hy + 0.4, 0.55, 0.5, skin) // nose
		.then(() => {
			const sway = Math.sin(t / 3) * 0.2;
			// Hair: from the crown down the back over the collar.
			panel(r, [[hx - 1.9, hy - 1.6], [hx + 0.6, hy - 2.5], [hx - 0.3, hy - 0.4], [hx - 1.4, hy + 3], [hx - 2.6 + sway, hy + 6.5], [hx - 3.4 + sway, hy + 4]], [-0.3, -0.4, 1], hair, (x, y) => 0.75 + 0.25 * Math.sin(y * 3 + x));
			// Beard.
			panel(r, [[hx - 0.1, hy + 1.4], [hx + 1.9, hy + 1.3], [hx + 1.9 + sway, hy + 4.6], [hx + 1.2 + sway, hy + 7.4], [hx + 0.2 + sway, hy + 4.2]], [0.2, -0.3, 1], hair, (x, y) => 0.8 + 0.2 * Math.sin(x * 4 + y));
			r.line([[hx + 0.9, hy + 1.8], [hx + 1.1 + sway, hy + 6.4]], 0.1, 0.55);
			// Brow and eye: a glint while awake, shut when asleep.
			r.line([[hx + 0.4, hy - 0.5], [hx + 1.8, hy - 0.3]], 0.16, 0.08);
			if (sleep) r.line([[hx + 0.6, hy + 0.1], [hx + 1.5, hy + 0.2]], 0.12, 0.08);
			else {
				r.disk(hx + 1.1, hy + 0.1, 0.38, 0);
				r.disk(hx + 1.25, hy + 0.05, 0.16, mood === "watch" ? 1 : 0.85);
			}
		});
	head.draw();
	// Near arm in a wide sleeve; while you type a finger runs along the lines.
	const arm = new Figure(r, 0.45);
	const trace = mood === "watch" ? Math.sin(t * 1.3) * 1.6 : 0;
	const hand: Pt = happy ? [cx + 3, shY - 10] : sleep ? [bx - 3.6, by + 0.6] : [bx - 3 + trace, by - 1.3 + trace * 0.25];
	const elbow: Pt = happy ? [cx + 0.2, shY - 4.6] : [cx + 2.6, shY + 5];
	arm.ball(nearSh[0], nearSh[1], 2.2, 2, robe)
		.limb([nearSh, elbow, [hand[0] - 1, hand[1] + 0.3]], [1.6, 1.5, 1.6], robe)
		.ball(hand[0], hand[1], 0.7, 0.55, skin)
		.draw();
	if (happy) {
		// The folio flares: rays from the pages, runes rising.
		for (let k = 0; k < 7; k++) {
			const a = -Math.PI / 2 + (k - 3) * 0.32 + Math.sin(t * 0.5) * 0.05;
			const L = 4 + ((t + k) % 3) * 1.4;
			r.line([[bx + Math.cos(a) * 2.5, by - 3 + Math.sin(a) * 2.5], [bx + Math.cos(a) * (2.5 + L), by - 3 + Math.sin(a) * (2.5 + L)]], 0.16, 0.95);
		}
		for (let k = 0; k < 5; k++) {
			const ph = (t * 0.7 + k * 2.3) % 9;
			r.text(k % 2 ? "*" : "+", bx - 4 + k * 2 + Math.sin(ph + k) * 0.6, by - 6 - ph * 1.3, 0.6, ph < 6 ? 0.98 : 0.5);
		}
	}
	if (sleep) zzz(r, hx + 2.5, hy - 4, t);
	return sign;
};

/** Shelves of books along a wall between x0 and x1 (rows from y0 down, `rows` of them). */
function bookshelf(r: Raster, x0: number, x1: number, y0: number, rows: number) {
	const H = 5.4;
	r.rect(x0 - 0.6, y0 - 0.6, x1 + 0.6, y0 + rows * H + 0.4, 0.06);
	for (let row = 0; row < rows; row++) {
		const base = y0 + (row + 1) * H;
		r.rect(x0 - 0.6, base - 0.5, x1 + 0.6, base + 0.4, 0.3); // the shelf board
		let x = x0;
		for (let k = 0; x < x1 - 0.8; k++) {
			const w = 0.9 + noise(k, row, 3) * 0.9;
			const h = 3.2 + noise(k, row, 7) * 1.6;
			const lean = noise(k, row, 9) > 0.9 ? 0.7 : 0;
			const v = 0.16 + noise(k, row, 5) * 0.24;
			r.poly([[x, base - 0.5], [x + w, base - 0.5], [x + w + lean, base - 0.5 - h], [x + lean, base - 0.5 - h]], v);
			if (w > 1.3) r.line([[x + w / 2 + lean * 0.5, base - 1.4], [x + w / 2 + lean * 0.5, base - h + 0.4]], 0.08, Math.min(0.6, v + 0.18));
			x += w + 0.15;
		}
	}
	r.rect(x0 - 0.9, y0 - 0.9, x0 - 0.3, y0 + rows * H + 0.4, 0.35);
	r.rect(x1 + 0.3, y0 - 0.9, x1 + 0.9, y0 + rows * H + 0.4, 0.35);
}

const wizard: Draw = (r, { st, t, mood, p }) => {
	// A star-gazer wizard in his library, facing you: a round window with the
	// night sky behind him (the moon fills with today's progress), shelves of
	// books, a tall pointed hat with stars, a long white beard, an open book in
	// his hands (the progress is on its cover) and a staff with a glowing orb.
	const F = 40;
	const sleep = mood === "sleep";
	const happy = mood === "happy";
	const watch = mood === "watch";
	bookshelf(r, 0.5, 13, 9, 5);
	bookshelf(r, 51, 63.5, 9, 5);
	// The round window.
	const wx = 32;
	const wy = 17;
	const WR = 12;
	r.disk(wx, wy, WR + 0.9, 0.42);
	r.disk(wx, wy, WR, 0);
	stars(r, st, t, (x, y) => Math.hypot(x - wx, y - wy) < WR - 0.8 && Math.hypot(x - 41, y - 10) > 3, 14, 30);
	moon(r, 41, 10, 2.2, p, 0.6);
	r.line([[wx - WR, wy], [wx + WR, wy]], 0.22, 0.4); // the frame's cross
	r.line([[wx, wy - WR], [wx, wy + WR]], 0.22, 0.4);
	// Floor: boards.
	r.rect(-1, F, 65, HH + 1, 0.07);
	for (let k = 0; k < 6; k++) r.line([[-1, F + 0.9 + k * 0.9], [65, F + 0.9 + k * 0.9]], 0.06, 0.13);

	const cx = 30;
	const br = Math.sin(t / 2.8) * 0.2;
	const nod = sleep ? 0.9 : 0;
	// The wizard himself, a size bigger than the room (pixel art reads better that way).
	const Z = 1.15;
	r.push();
	r.scaleAround(Z, cx, F);
	const robe: Mat = { v: 0.55, amb: 0.4, spec: 0.15 };
	const robeDark: Mat = { v: 0.4, amb: 0.45 };
	const skin: Mat = { v: 0.85, amb: 0.55, spec: 0.12 };
	const white: Mat = { v: 1, amb: 0.75 };
	shadow(r, cx, F + 0.35, 9, 0.8);

	// The staff, to his left (our right), with an orb that glows with progress.
	const sx = cx + 10.5;
	const orbY = 11.5 + br;
	const pulse = 0.5 + 0.5 * Math.sin(t / 1.6);
	tube(r, [sx, F + 0.2], [sx - 0.3, orbY + 1.6], 0.5, 0.42, { v: 0.5, amb: 0.5, spec: 0.2 });
	r.line([[sx - 1.2, orbY + 2.6], [sx - 0.3, orbY + 1.4], [sx + 0.9, orbY + 2.6]], 0.22, 0.55); // the claw holding the orb
	const glow = sleep ? 0.12 : 0.2 + Math.min(1, p) * 0.25 + (happy ? pulse * 0.25 : 0);
	r.disk(sx - 0.3, orbY, 3 + Math.min(1, p) * 0.8, glow);
	ball(r, sx - 0.3, orbY, 1.55, 1.55, { v: sleep ? 0.6 : 1, amb: 0.75, spec: 0.6 });
	if (happy) {
		for (let k = 0; k < 8; k++) {
			const a = (k / 8) * Math.PI * 2 + t * 0.15;
			const L = 2.6 + ((t + k) % 3) * 0.9;
			r.line([[sx - 0.3 + Math.cos(a) * 2.3, orbY + Math.sin(a) * 2.3], [sx - 0.3 + Math.cos(a) * (2.3 + L), orbY + Math.sin(a) * (2.3 + L)]], 0.14, 0.95);
		}
	} else if (watch && !sleep) {
		// Sparks drift up from the orb while you type.
		for (let k = 0; k < 3; k++) {
			const ph = (t * 0.8 + k * 2.1) % 6;
			r.disk(sx - 0.3 + Math.sin(ph * 1.7 + k) * 1.2, orbY - 2 - ph * 1.1, 0.28, ph < 4 ? 0.95 : 0.5);
		}
	}

	// Robe: from the shoulders, wide at the floor; a belt; bell sleeves.
	const shY = 23 + br;
	const body = new Figure(r, 0.5);
	body.tube([cx, shY + 0.5], [cx, F - 1.4], 4.2, 7.6, robe)
		.ball(cx, F - 1, 7.8, 1.3, robe)
		.ball(cx, shY + 0.6, 5, 2.3, robe)
		.then(() => {
			// Folds down the robe and a belt.
			for (const dx of [-4.2, -1.6, 1.8, 4.6]) r.line([[cx + dx * 0.55, shY + 9], [cx + dx, F - 0.8]], 0.12, 0.3);
			r.rect(cx - 4.4, shY + 8.2, cx + 4.4, shY + 9.1, 0.3);
			ball(r, cx, shY + 8.65, 0.8, 0.7, { v: 0.95, amb: 0.6, spec: 0.6 });
			// A starry trim at the hem.
			for (let k = 0; k < 7; k++) r.disk(cx - 6 + k * 2, F - 2 + (k % 2) * 0.5, k % 2 ? 0.28 : 0.38, 0.85);
		});
	body.draw();

	// Head, beard and the hat.
	const hx = cx;
	const hy = 18.6 + br + nod;
	const tilt = sleep ? 0.12 : 0;
	const head = new Figure(r, 0.45);
	head.ball(hx, hy, 2.5, 2.7, skin).then(() => {
		// Eyes: looking at the book while you type, at you otherwise; shut asleep; smiling at the goal.
		const look = watch ? 0.45 : 0;
		const blink = !sleep && !happy && t % 23 === 0;
		for (const ex of [-0.95, 0.95]) {
			if (sleep || blink) r.line([[hx + ex - 0.45, hy + 0.1], [hx + ex + 0.45, hy + 0.1]], 0.12, 0.08);
			else if (happy) r.line([[hx + ex - 0.5, hy + 0.25], [hx + ex, hy - 0.2], [hx + ex + 0.5, hy + 0.25]], 0.13, 0.08);
			else {
				r.disk(hx + ex, hy + look * 0.4, 0.46, 0.02);
				r.disk(hx + ex + 0.12, hy - 0.1 + look * 0.5, 0.17, 1);
			}
			// Bushy white brows.
			r.line([[hx + ex * 1.55, hy - 0.55], [hx + ex * 0.45, hy - 0.95]], 0.26, 1);
		}
		ball(r, hx, hy + 0.9, 0.55, 0.65, skin); // nose
		// The beard: wide under the cheeks, a long wavy point over the chest.
		const sway = Math.sin(t / 3) * 0.25;
		panel(r, [[hx - 2.6, hy + 0.4], [hx - 1.2, hy + 1.6], [hx + 1.2, hy + 1.6], [hx + 2.6, hy + 0.4], [hx + 2.4, hy + 4], [hx + 1.2 + sway, hy + 9.5], [hx + sway * 0.6, hy + 11.6], [hx - 1.2 + sway, hy + 9.5], [hx - 2.4, hy + 4]], [0, -0.2, 1], white, (x, y) => 0.78 + 0.22 * Math.sin(x * 3.2 + y * 0.8));
		for (const dx of [-1.2, 0, 1.2]) r.line([[hx + dx, hy + 2.6], [hx + dx * 0.6 + sway, hy + 8.6]], 0.08, 0.6);
		// Moustache.
		r.line([[hx - 1.9, hy + 2.1], [hx - 0.3, hy + 1.6], [hx, hy + 1.75], [hx + 0.3, hy + 1.6], [hx + 1.9, hy + 2.1]], 0.3, 1);
	});
	head.draw();
	// The hat: a wide brim and a tall cone with a crooked tip, stars and a band.
	const brimY = hy - 2.2;
	const tipX = hx + 3.4 + (sleep ? 2.2 : Math.sin(t / 4) * 0.3);
	const tipY = brimY - 10 + (sleep ? 2 : 0);
	const cone: Pt[] = [[hx - 3.4, brimY], [hx - 1.6, brimY - 4.2], [hx - 0.2, brimY - 7.2], [hx + 1.4, brimY - 9], [tipX, tipY], [hx + 1.6, brimY - 6.7], [hx + 2.4, brimY - 3.7], [hx + 3.4, brimY]];
	const hatM: Mat = { v: 0.62, amb: 0.4 };
	r.poly(cone.map(([x, y]) => [x + (x - hx) * 0.1, y + 0.4] as Pt), 0); // dark edge
	r.ellipse(hx, brimY + 0.35, 6.4, 1.5, 0);
	panel(r, cone, [-0.25 - tilt, -0.2, 1], hatM, (x, y) => 0.7 + 0.3 * Math.cos((x - hx) * 0.7 + y * 0.05));
	ball(r, hx, brimY + 0.2, 6, 1.15, { v: 0.66, amb: 0.4, spec: 0.2 });
	r.rect(hx - 3.2, brimY - 1.4, hx + 3.2, brimY - 0.5, 0.3); // band
	// Stars and a little crescent moon on the hat.
	r.disk(hx - 1.1, brimY - 4.6, 0.42, 1);
	r.disk(hx + 0.9, brimY - 6.6, 0.32, 0.95);
	r.disk(hx + 1.5, brimY - 3, 0.26, 0.9);
	r.disk(hx - 0.2, brimY - 2.6, 0.55, 0.95);
	r.disk(hx + 0.1, brimY - 2.75, 0.45, 0.62);
	// Sleeves and hands holding the open book against the chest (cover to us).
	const by = sleep ? shY + 9.5 : shY + 5.8;
	const bw = 4.6;
	const sleeves = new Figure(r, 0.45);
	for (const side of [-1, 1]) {
		const sh: Pt = [cx + side * 4.4, shY + 0.6];
		const el: Pt = [cx + side * 6.6, shY + 5.2];
		const hand: Pt = [cx + side * (bw + 0.4), by + 0.6];
		sleeves.limb([sh, el, hand], [1.9, 2.2, 2.4], side < 0 ? robe : robeDark);
	}
	sleeves.draw();
	// The book: a dark cover with a frame and a star, pages glowing at the top edge.
	const bk = new Figure(r, 0.4);
	bk.then(() => {
		r.rect(cx - bw, by - 3.2, cx + bw, by + 3.2, 0.3);
		r.frame(cx - bw + 0.5, by - 2.7, cx + bw - 0.5, by + 2.7, 0.22, 0.6);
		r.rect(cx - bw + 0.2, by - 3.7, cx + bw - 0.2, by - 3.2, sleep ? 0.6 : 0.97); // page edges
		r.line([[cx, by - 3.6], [cx, by + 3.2]], 0.14, 0.12); // the spine between the halves
		if (watch) {
			// The light of the pages flickers on his face as he reads.
			r.disk(cx + Math.sin(t) * 1.2, by - 4.4, 0.25, 0.8);
		}
	});
	bk.draw();
	for (const side of [-1, 1]) ball(r, cx + side * (bw + 0.1), by + 0.4, 0.85, 1, skin);
	if (sleep) zzz(r, hx - 7, hy - 7, t);
	if (happy) {
		// Stars swirl around him.
		for (let k = 0; k < 6; k++) {
			const a = t * 0.35 + (k / 6) * Math.PI * 2;
			const x = cx + Math.cos(a) * 11;
			const y = 22 + Math.sin(a) * 5;
			r.disk(x, y, 0.45, 1);
			r.line([[x - 1, y], [x + 1, y]], 0.12, 0.9);
			r.line([[x, y - 1], [x, y + 1]], 0.12, 0.9);
		}
	}
	r.pop();
	return [cx, F + (by + 0.2 - F) * Z];
};

const lich: Draw = (r, { st, t, mood, p }) => {
	// A hooded necromancer in a crypt, facing you: only two burning eyes show
	// under the hood. Pillars and arches, candles on the floor, a staff topped
	// with a skull, and a grimoire floating at his hand, its runes glowing (the
	// progress is written on its pages). The moon in the arch fills with progress.
	const F = 40;
	const sleep = mood === "sleep";
	const happy = mood === "happy";
	const watch = mood === "watch";
	// The crypt: an arch in the back with the night outside, two pillars.
	const ax = 32;
	const archTop = 6;
	const A: Pt[] = [[ax - 9, F]];
	for (let k = 0; k <= 12; k++) A.push([ax - 9 + (k / 12) * 18, archTop + 9 - Math.sin((k / 12) * Math.PI) * 9]);
	A.push([ax + 9, F]);
	r.poly(A, 0.05);
	r.line(A, 0.7, 0.3);
	stars(r, st, t, (x, y) => Math.abs(x - ax) < 7.5 && y > archTop + 2 && y < 30 && Math.hypot(x - (ax + 3.5), y - 11) > 2.6, 10, 30);
	moon(r, ax + 3.5, 11, 1.9, p, 0.55);
	for (const px of [6, 58]) {
		r.rect(px - 3, 2, px + 3, F, 0.2);
		for (let k = 0; k < 8; k++) r.line([[px - 3, 3 + k * 4.6], [px + 3, 3 + k * 4.6]], 0.08, 0.1);
		r.rect(px - 3.8, 1, px + 3.8, 3, 0.36);
		r.rect(px - 3.8, F - 2, px + 3.8, F, 0.36);
	}
	r.rect(-1, F, 65, HH + 1, 0.08);
	// Candles on the floor.
	for (const [x, h] of [[13, 2.4], [15.5, 1.6], [48, 2], [50.6, 3]] as [number, number][]) {
		tube(r, [x, F], [x, F - h], 0.5, 0.5, { v: 0.8, amb: 0.6 });
		if (sleep) continue;
		const fl = noise(x, t, 3);
		ball(r, x + (fl - 0.5) * 0.3, F - h - 0.9, 0.36, 0.7 + fl * 0.25, { v: 1, amb: 0.9 });
	}

	const cx = 27;
	const br = Math.sin(t / 3) * 0.25;
	const Z = 1.18;
	r.push();
	r.scaleAround(Z, cx, F);
	const cloth: Mat = { v: 0.48, amb: 0.4, spec: 0.12 };
	const clothDark: Mat = { v: 0.34, amb: 0.45 };
	const bone: Mat = { v: 0.9, amb: 0.55, spec: 0.25 };
	shadow(r, cx, F + 0.35, 9, 0.8);
	// The staff in his right hand (our left), with a skull on top.
	const sx = cx - 8.5;
	tube(r, [sx, F + 0.2], [sx + 0.4, 11], 0.48, 0.42, { v: 0.45, amb: 0.5 });
	skull(r, sx + 0.3, 9.4 + br * 0.5, 1.9, 1, sleep ? 0.6 : 0.85);
	if (!sleep) {
		const e = happy ? 1 : 0.6 + 0.3 * Math.sin(t / 2);
		r.disk(sx + 0.35, 9.55 + br * 0.5, 0.3, e);
		r.disk(sx + 1.95, 9.55 + br * 0.5, 0.26, e);
	}
	// Robe: a long ragged cloak.
	const shY = 21.5 + br;
	const body = new Figure(r, 0.5);
	body.tube([cx, shY + 0.5], [cx, F - 1.6], 4, 8, cloth)
		.ball(cx, shY + 0.4, 5, 2.4, cloth)
		.then(() => {
			// Ragged hem.
			const hem: Pt[] = [[cx - 8.6, F - 2.4]];
			for (let k = 0; k <= 10; k++) hem.push([cx - 8.6 + k * 1.72, F - 0.2 + (k % 2 ? 0.9 : 0) + Math.sin(t / 2 + k) * 0.2]);
			hem.push([cx + 8.6, F - 2.4]);
			r.poly(hem, 0.36);
			for (const dx of [-5, -2.2, 0.8, 3.6, 6]) r.line([[cx + dx * 0.4, shY + 4], [cx + dx, F - 0.5]], 0.14, 0.24);
			// A cord with a bone clasp across the chest.
			r.line([[cx - 3.6, shY + 1.2], [cx, shY + 3], [cx + 3.6, shY + 1.2]], 0.16, 0.7);
			ball(r, cx, shY + 3.1, 0.6, 0.5, bone);
		});
	body.draw();
	// The hood: a deep cowl with a point; inside only darkness and two eyes.
	const hx = cx;
	const hy = 16.4 + br + (sleep ? 0.8 : 0);
	const hood = new Figure(r, 0.5);
	hood.ball(hx, hy, 4, 4.4, cloth).then(() => {
		// A soft peak at the back of the cowl, not a hat.
		ball(r, hx + 0.4, hy - 3.2, 2.3, 1.9, cloth);
		r.ellipse(hx, hy + 0.7, 2.6, 3.1, 0.02); // the dark face
		r.ellipse(hx, hy + 3.6, 2.9, 0.9, 0.34); // the hood's lower rim
		// Eyes: two embers; dim asleep, blazing at the goal, glancing at the book while you type.
		const look = watch ? 0.5 : 0;
		const e = sleep ? 0.3 : 1;
		for (const ex of [-0.95, 0.95]) {
			if (happy) r.disk(hx + ex + look, hy + 0.3, 0.75, 0.55);
			r.disk(hx + ex + look, hy + 0.4, sleep ? 0.22 : 0.42, e);
		}
	});
	hood.draw();
	// Arms: the left hand (our right) open toward the grimoire, bony fingers.
	const gx = cx + 11.5;
	const gy = sleep ? F - 1.3 : 24.5 + Math.sin(t / 2) * 0.7;
	const arms = new Figure(r, 0.45);
	const reach: Pt = sleep ? [cx + 6.2, shY + 9] : [gx - 4.6, gy + 2.4];
	arms.limb([[cx + 4.2, shY + 0.8], [cx + 6.6, shY + 4.6], reach], [1.8, 2, 2.3], clothDark)
		.limb([[cx - 4.2, shY + 0.8], [cx - 6.6, shY + 3.8], [sx + 1, shY + 2.4]], [1.8, 2, 2.3], cloth)
		.ball(sx + 0.8, shY + 2.4, 0.9, 1.1, bone);
	arms.draw();
	// Bony fingers.
	for (let k = 0; k < 4; k++) {
		const a = (sleep ? 1.2 : -0.7) + k * 0.32;
		r.line([[reach[0] + 0.7, reach[1] - 0.2], [reach[0] + 0.7 + Math.cos(a) * 1.6, reach[1] - 0.2 + Math.sin(a) * 1.6]], 0.13, 0.85);
	}
	// The grimoire: floating open, pages lit, runes and a glow under it.
	if (!sleep) r.ellipse(gx, gy + 5.5, 3.6, 0.7, 0.18 + (happy ? 0.2 : 0));
	const lift = sleep ? 0 : -0.6;
	const pageL: Pt[] = [[gx, gy + 0.6], [gx - 4.2, gy + 0.2 + lift], [gx - 4.2, gy - 3.2 + lift], [gx, gy - 2.6]];
	const pageR: Pt[] = [[gx, gy + 0.6], [gx + 4.2, gy + 0.2 + lift], [gx + 4.2, gy - 3.2 + lift], [gx, gy - 2.6]];
	r.poly([[gx - 4.6, gy + 0.8], [gx + 4.6, gy + 0.8], [gx + 4.6, gy - 2.9], [gx - 4.6, gy - 2.9]], 0.25);
	if (sleep) {
		// Closed, lying at his feet.
		r.rect(gx - 4, gy - 0.6, gx + 4, gy + 1.2, 0.45);
		r.rect(gx - 4, gy - 1.2, gx + 4, gy - 0.6, 0.8);
	} else {
		panel(r, pageL, [-0.2, -0.5, 1], { v: 0.92, amb: 0.7 });
		panel(r, pageR, [0.2, -0.5, 1], { v: 0.97, amb: 0.7 });
		r.line([[gx, gy - 2.6], [gx, gy + 0.6]], 0.12, 0.3);
		// Rune lines on the left page; the right page carries the progress.
		for (let k = 0; k < 3; k++) r.line([[gx - 3.6, gy - 2 + k * 0.9], [gx - 0.6, gy - 1.9 + k * 0.9]], 0.08, 0.4);
		if (watch || happy) {
			for (let k = 0; k < 4; k++) {
				const ph = (t * 0.7 + k * 1.9) % 7;
				r.text(k % 2 ? "*" : "+", gx - 2.5 + k * 1.6 + Math.sin(ph + k) * 0.5, gy - 4 - ph * 1.1, 0.55, ph < 5 ? 0.98 : 0.5);
			}
		}
		if (happy) {
			for (let k = 0; k < 7; k++) {
				const a = -Math.PI / 2 + (k - 3) * 0.33;
				const L = 3.5 + ((t + k) % 3) * 1.2;
				r.line([[gx + Math.cos(a) * 2.6, gy - 2 + Math.sin(a) * 2.6], [gx + Math.cos(a) * (2.6 + L), gy - 2 + Math.sin(a) * (2.6 + L)]], 0.15, 0.95);
			}
		}
	}
	if (sleep) zzz(r, hx + 3, hy - 6, t);
	r.pop();
	const sign: Pt = sleep ? [gx, gy + 0.3] : [gx + 2.1, gy - 1.2];
	return [cx + (sign[0] - cx) * Z, F + (sign[1] - F) * Z];
};

const DRAW: Partial<Record<Companion, Draw>> = { wolf, raven, harpy, demon, scavenger: scavengers, crawler, mage, wizard, lich };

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
	mage: {
		streakAtRisk: ["Маг закладывает страницу: серия в {s} догорит со свечой. Допиши пару строк.", "{s} подряд — не дай свече погаснуть, пока книга открыта."],
		idle: ["{i} без строк. Маг перечитал всю полку и ждёт новую главу.", "Пыль на страницах уже {i}. Маг молча ждёт продолжения."],
		empty: ["Маг открыл книгу, а страница пуста. Напиши первое слово.", "Каждая великая книга начиналась с одной строки.", "Свечи горят, перо готово. Не хватает только тебя."],
		start: ["Маг кивает и переворачивает страницу. Ещё {rem}.", "Чернила ложатся ровно — до цели {rem}.", "Глава началась. Осталось {rem}."],
		half: ["Полкниги прочитано. Ещё {rem}.", "Маг не может оторваться — осталось {rem}."],
		done: ["Глава дописана! Маг закрывает книгу с улыбкой в бороде.", "{w} — достойно библиотеки башни.", "Цель взята. Маг ставит книгу на полку."],
		double: ["Двойная норма! Маг заводит для тебя отдельную полку.", "{w} — это уже не глава, а целый том."],
		nogoal: ["{w} сегодня. Маг одобрительно хмыкает в бороду.", "Уже {w}. Страницы шуршат дальше."],
	},
	wizard: {
		streakAtRisk: ["Звездочёт сверяется с небом: серия в {s} погаснет к рассвету. Пара строк — и звезда удержится.", "{s} подряд — не дай этому созвездию рассыпаться."],
		idle: ["{i} без строк. Сфера на посохе потускнела, звездочёт ждёт.", "Книга закрыта уже {i}. Маг смотрит в окно и вздыхает в бороду."],
		empty: ["Звездочёт раскрыл книгу. Страница пуста — впиши первое слово.", "Звёзды на месте, сфера светит. Начни главу.", "Каждое заклинание начинается с одного слова."],
		start: ["Сфера разгорается. До цели {rem}.", "Звездочёт довольно кивает — ещё {rem}.", "Хорошее начало. Осталось {rem}."],
		half: ["Полнеба прочитано. Ещё {rem}.", "Сфера сияет ярче — осталось {rem}."],
		done: ["Цель взята! Сфера вспыхивает, звёзды кружат над колпаком.", "{w} — звездочёт заносит этот день в звёздный атлас.", "Глава готова. Маг поднимает посох в твою честь."],
		double: ["Двойная норма! Звездочёт открыл для тебя новое созвездие.", "{w} — этого хватит на целую звёздную карту."],
		nogoal: ["{w} сегодня. Звездочёт одобрительно поглаживает бороду.", "Уже {w}. Сфера ровно светится."],
	},
	lich: {
		streakAtRisk: ["Глаза под капюшоном вспыхивают: серия в {s} умрёт в полночь. Не дай.", "{s} подряд — гримуар ждёт строчку, чтобы удержать заклятие."],
		idle: ["{i} без строк. Гримуар покрылся пылью, свечи догорели.", "В склепе тихо уже {i}. Некромант ждёт, не мигая."],
		empty: ["Гримуар раскрыт, но страница пуста. Начерти первое слово.", "Свечи горят, череп на посохе смотрит. Пиши.", "Даже мёртвые ждут продолжения. Начни."],
		start: ["Руны загораются на страницах. До цели {rem}.", "Некромант медленно кивает: ещё {rem}.", "Заклятие набирает силу — осталось {rem}."],
		half: ["Половина ритуала позади. Ещё {rem}.", "Гримуар светится ярче — осталось {rem}."],
		done: ["Ритуал завершён! Гримуар пылает, глаза под капюшоном горят.", "{w} — склеп ещё не видел такой силы.", "Цель взята. Некромант закрывает гримуар до завтра."],
		double: ["Двойная норма! Череп на посохе одобрительно щёлкает челюстью.", "{w} — этим можно поднять целый легион строк."],
		nogoal: ["{w} сегодня. Некромант довольно шуршит страницами.", "Уже {w}. Руны тлеют ровно."],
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
