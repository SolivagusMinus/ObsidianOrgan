// ASCII scenes that react to today's writing. Pure: frame = f(state, tick).
//
// Every frame is exactly W columns × H rows of plain ASCII, so the <pre>
// showing it never changes size while it animates.

import { pluralRu } from "./words";
import { ASPECT, Label, PixelFrame, Raster, centred } from "./raster";

export const W = 30;
export const H = 9;

export type SceneKind = "owl" | "plant" | "fire";
export type SceneSetting = SceneKind | "auto" | "off";

export interface WriteState {
	/** Words written today. */
	today: number;
	/** Daily goal (0 = none). */
	goal: number;
	/** Days in a row meeting the goal. */
	streak: number;
	/** Days since words were last written (0 = today). */
	idleDays: number;
	/** Local hour 0..23 (for "morning"/"evening" lines). */
	hour: number;
	/** True for a few seconds after the user typed something. */
	typing?: boolean;
}

/** 0..1 towards the goal (no goal: anything written counts as done). */
export function progressOf(st: WriteState): number {
	if (st.goal > 0) return Math.max(0, Math.min(1, st.today / st.goal));
	return st.today > 0 ? 1 : 0;
}

/** Small deterministic hash → 0..1 (flicker that looks random but is testable). */
export function noise(a: number, b: number, c: number): number {
	let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0;
	h = (h ^ (h >>> 13)) * 1274126177;
	h ^= h >>> 16;
	return (h >>> 0) / 4294967295;
}

/** Blank canvas; put() writes text clipped to the canvas. */
export class Canvas {
	rows: string[][];
	constructor(readonly w = W, readonly h = H) {
		this.rows = Array.from({ length: h }, () => Array(w).fill(" "));
	}
	put(x: number, y: number, s: string) {
		if (y < 0 || y >= this.h) return;
		for (let i = 0; i < s.length; i++) {
			const cx = x + i;
			if (cx >= 0 && cx < this.w && s[i] !== "\u0000") this.rows[y][cx] = s[i];
		}
	}
	/** Centred text on a row. */
	center(y: number, s: string, dx = 0) {
		this.put(Math.floor((this.w - s.length) / 2) + dx, y, s);
	}
	toString() {
		return this.rows.map((r) => r.join("")).join("\n");
	}
}

/** Which scene "auto" shows: the owl while writing, the fire for a streak, the plant otherwise. */
export function autoScene(st: WriteState): SceneKind {
	if (st.streak >= 3 && progressOf(st) >= 1) return "fire";
	if (st.today === 0 && st.streak === 0) return "plant";
	return "owl";
}

export function sceneFrame(kind: SceneKind, st: WriteState, tick: number): string {
	if (kind === "plant") return plant(st, tick);
	if (kind === "fire") return fire(st, tick);
	return owl(st, tick);
}

// ------------------------------------------------------------------ owl
// A detailed owl drawn with the vector rasterizer: it waits on a branch at
// night, Xardas's tower in the valley below. The moon fills up with today's
// progress, the scroll on the twig shows it in numbers, stars come out with
// the streak.

export const OWL_COLS = 72;
export const OWL_ROWS = 30;

export type OwlMood = "wait" | "watch" | "sleep" | "happy";

export function owlMood(st: WriteState): OwlMood {
	if (st.typing) return "watch";
	if (progressOf(st) >= 1 && st.today > 0) return "happy";
	const night = st.hour >= 23 || st.hour < 6;
	if (st.today === 0 && (st.idleDays >= 2 || night)) return "sleep";
	return "wait";
}

/** The owl scene; `fw` ≥ 0 draws fireworks frame `fw` in the sky. */
export function owlFrame(st: WriteState, t: number, fw = -1): string {
	const { r, labels } = owlScene(st, t, fw);
	return r.asciiWith(labels);
}

/** The owl scene for the pixel-art look. */
export function owlPixels(st: WriteState, t: number, fw = -1, q = 1): PixelFrame {
	const { r, labels } = owlScene(st, t, fw, q);
	return r.pixelsWith(labels);
}

function owlScene(st: WriteState, t: number, fw: number, q = 1): { r: Raster; labels: Label[] } {
	const r = new Raster(OWL_COLS, OWL_ROWS, q);
	// Laid out on a 64-wide stage, scaled to the canvas.
	r.scaleAround(OWL_COLS / 64, 0, 0);
	const p = progressOf(st);
	const mood = fw >= 0 ? "happy" : owlMood(st);
	const HH = (OWL_ROWS * 64 * ASPECT) / OWL_COLS; // stage height

	// Stars: more with the streak; some twinkle.
	const stars = Math.min(16, 4 + st.streak * 2);
	for (let i = 0; i < stars; i++) {
		const x = 2 + noise(i, 3, 11) * 60;
		const y = 1.5 + noise(i, 5, 13) * 20;
		if (x > 46 && y < 15) continue; // keep the moon clear
		if (x > 11 && x < 40 && y > 1) continue; // and the owl
		const tw = noise(i, Math.floor(t / 3), 17);
		if (tw < 0.12) continue;
		r.disk(x, y, tw > 0.85 ? 0.55 : 0.35, tw > 0.85 ? 0.95 : 0.6);
	}
	// A shooting star now and then on a good streak.
	if (st.streak >= 3) {
		const k = t % 48;
		if (k < 5) r.line([[6 + k * 5, 3 + k * 1.2], [3 + k * 5, 2 + k * 1.2]], 0.3, 0.8);
	}

	// Moon: a crescent at 0 %, full at the goal.
	const mx = 54;
	const my = 7.5;
	const mr = 5.2;
	r.disk(mx, my, mr, p >= 1 ? 0.7 : 0.55);
	const off = 1.3 + Math.min(1, p) * (2 * mr - 1.3);
	if (off < 2 * mr) r.disk(mx - off, my - 0.3, mr * 1.02, 0);
	if (p >= 0.6) {
		r.disk(mx + 1.6, my - 1.5, 0.9, 0.85);
		r.disk(mx - 1.2, my + 1.8, 0.7, 0.85);
	}

	// Fireworks for a reached goal.
	if (fw >= 0) {
		for (const [bx, by, at] of [[10, 9, 0], [44, 18, 4], [36, 5, 8]] as const) {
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

	// The valley: low hills and Xardas's tower; its window is lit once you've written today.
	r.poly([[-1, HH + 1], [-1, 41.5], [7, 40], [14, 41.2], [24, 40.4], [36, 42], [48, 40.6], [58, 41.6], [65, 40.2], [65, HH + 1]], 0.14);
	r.rect(5.6, 31, 9.4, 41, 0.32);
	r.poly([[5, 31.3], [7.5, 25.8], [10, 31.3]], 0.34);
	r.rect(4.8, 30.8, 10.2, 31.8, 0.4);
	if (st.today > 0) r.rect(7, 33.5, 8, 35.2, 0.95);

	// Branch from the left with twigs and leaves swaying.
	const sway = Math.sin(t / 3) * 0.6;
	r.line([[-2, 34.5], [12, 33.2], [30, 32.2], [46, 30.4]], 1.5, 0.74);
	r.line([[-2, 33.6], [12, 32.3], [30, 31.3], [45, 29.6]], 0.35, 0.5);
	r.line([[38, 31.2], [46, 27.5], [50 + sway * 0.3, 25.2]], 0.6, 0.7);
	r.line([[16, 33], [12, 37.5], [10 + sway * 0.3, 39.5]], 0.5, 0.7);
	for (const [lx, ly, rot] of [[50.5, 24.6, -0.4], [48, 26, 0.6], [9.6, 40.2, 0.3], [12.6, 38.8, -0.5], [42, 30.2, 0.8]] as const) {
		const dx = Math.cos(rot) * 1.6 + sway * 0.4;
		const dy = Math.sin(rot) * 0.9;
		r.capsule([lx - dx, ly - dy], [lx + dx, ly + dy], 0.75, 0.46);
	}

	// A scroll hanging from the twig with today's progress.
	const sx = 47.5 + sway * 0.25;
	const sy = 29.2;
	r.line([[46.4, 27.6], [sx + 2, sy - 0.3]], 0.13, 0.65);
	r.line([[46.4, 27.6], [sx + 12, sy - 0.3]], 0.13, 0.65);
	r.rect(sx, sy, sx + 14, sy + 8.6, 0.26);
	r.capsule([sx - 0.8, sy], [sx + 14.8, sy], 0.6, 0.7);
	r.capsule([sx - 0.8, sy + 8.6], [sx + 14.8, sy + 8.6], 0.6, 0.7);
	// The number itself is written in real characters over the scroll (see the end).
	const scrollCol = Math.round(((sx + 7) * OWL_COLS) / 64);
	const scrollRow = Math.round(((sy + 4.3) * OWL_COLS) / 64 / ASPECT);

	// The owl, a bit larger than the stage.
	const cx = 25;
	r.scaleAround(1.2, cx, 32);
	const look = mood === "watch" ? Math.sin(t * 1.3) * 0.9 : mood === "wait" ? [0, -0.8, 0, 0.8][Math.floor(t / 14) % 4] : 0;
	const hx = cx + look * 0.5;
	// tail under the branch
	r.poly([[cx - 2.2, 32], [cx + 2.2, 32], [cx + 1.4, 37.5], [cx - 1.4, 37.5]], 0.82);
	r.line([[cx - 0.7, 33], [cx - 0.5, 37]], 0.18, 0.45);
	r.line([[cx + 0.7, 33], [cx + 0.5, 37]], 0.18, 0.45);
	// body and wings
	r.ellipse(cx, 24.5, 7.4, 8.6, 0.86);
	const wingUp = mood === "happy" ? (t % 4 < 2 ? -1.2 : 0) : 0;
	for (const side of [-1, 1]) {
		const wx = cx + side * 6.2;
		r.ellipse(wx, 25.5 + wingUp, 2.9, 6.8, 1);
		for (let k = 0; k < 4; k++) r.capsule([wx - side * 1.4, 21.5 + k * 2.4 + wingUp], [wx + side * 0.6, 23 + k * 2.4 + wingUp], 0.18, 0.58);
	}
	// belly with chevron feathers
	r.ellipse(cx, 26.3, 4.7, 5.9, 0.38);
	for (let row = 0; row < 4; row++) {
		const y = 22.6 + row * 2.3;
		const n = row === 0 || row === 3 ? 2 : 3;
		for (let k = 0; k < n; k++) {
			const x = cx + (k - (n - 1) / 2) * 2.4;
			r.line([[x - 0.8, y], [x, y + 0.8], [x + 0.8, y]], 0.17, 0.78);
		}
	}
	// head, ear tufts (flat when asleep)
	r.ellipse(hx, 14.6, 7.6, 6.3, 0.86);
	const tuft = mood === "sleep" ? 2.6 : mood === "watch" ? 5.6 : 4.6;
	r.poly([[hx - 6.4, 11.2], [hx - 7.3, 11.2 - tuft], [hx - 3.3, 9.4]], 0.97);
	r.poly([[hx + 6.4, 11.2], [hx + 7.3, 11.2 - tuft], [hx + 3.3, 9.4]], 0.97);
	// facial disc
	for (const side of [-1, 1]) r.disk(hx + side * 3.3, 14.7, 3.4, 0.28);
	r.line([[hx - 0.5, 11.6], [hx, 13], [hx + 0.5, 11.6]], 0.25, 0.8);
	// eyes
	const blink = mood !== "sleep" && mood !== "happy" && (t % 23 === 0 || (mood === "watch" && t % 31 === 5));
	for (const side of [-1, 1]) {
		const ex = hx + side * 3.3;
		const ey = 14.7;
		if (mood === "sleep" || blink) {
			r.line([[ex - 2, ey + 0.2], [ex, ey + 0.9], [ex + 2, ey + 0.2]], 0.32, 1);
		} else if (mood === "happy") {
			r.line([[ex - 1.9, ey + 0.8], [ex, ey - 0.9], [ex + 1.9, ey + 0.8]], 0.36, 1);
		} else {
			const er = mood === "watch" ? 2.4 : 2.1;
			r.disk(ex, ey, er, 0);
			const pr = mood === "watch" ? 1.3 : 1.05;
			r.disk(ex + look * (er - pr) * 0.9, ey + 0.15, pr, 1);
		}
	}
	// beak (light against the dark face)
	r.poly([[hx - 1.1, 16.4], [hx + 1.1, 16.4], [hx, 19.2]], 0.3);
	// talons over the branch
	for (const side of [-1, 1]) {
		const fx = cx + side * 2.6;
		for (let k = -1; k <= 1; k++) r.capsule([fx + k * 0.8, 31.2], [fx + k * 1.1, 32.6], 0.22, 1);
	}

	// Sleeping: Z's drift up from the head.
	if (mood === "sleep") {
		for (let k = 0; k < 3; k++) {
			const ph = (t + k * 5) % 15;
			if (ph > 12) continue;
			const pz = 0.5 + ph * 0.035;
			r.text("Z", hx + 7 + ph * 0.45, 9 - ph * 0.55, pz, ph < 9 ? 0.95 : 0.55);
		}
	}
	return { r, labels: [centred(` ${Math.round(Math.min(1, p) * 100)}% `, scrollCol, scrollRow, OWL_COLS)] };
}

function owl(st: WriteState, t: number): string {
	return owlFrame(st, t);
}

// ---------------------------------------------------------------- plant

function plant(st: WriteState, t: number): string {
	const c = new Canvas();
	const p = progressOf(st);
	const stage = st.today === 0 ? 0 : Math.max(1, Math.min(5, Math.ceil(p * 5)));
	const cx = 14;
	// Pot (a seed in the soil until the first word).
	c.put(cx - 5, 7, stage === 0 ? "[____.____]" : "[_________]");
	c.put(cx - 4, 8, "\\_______/");
	if (stage === 0) {
		// A drop of water waiting to fall.
		const y = 1 + (t % 6);
		if (y < 7) c.put(cx, y, y === 6 ? "." : "'");
		return c.toString();
	}
	// Stem grows one row per stage; leaves sway every other tick.
	const sway = t % 4 < 2 ? 0 : 1;
	for (let k = 0; k < stage; k++) {
		const y = 6 - k;
		c.put(cx, y, "|");
		if (k > 0) {
			const left = k % 2 === 1;
			const leaf = left ? (sway ? "\\_" : "(_") : sway ? "_)" : "_/";
			c.put(left ? cx - 2 : cx + 1, y, leaf);
		}
	}
	const top = 6 - stage;
	if (stage >= 5) {
		// Bloom + sparkles.
		const petals = t % 4 < 2 ? ["\\ | /", "-(@)-", "/ | \\"] : [" .|. ", "-{@}-", " '|' "];
		c.put(cx - 2, top - 1, petals[0]);
		c.put(cx - 2, top, petals[1]);
		c.put(cx - 2, top + 1, petals[2]);
		for (let x = 0; x < W; x++) {
			const n = noise(x, Math.floor(t / 2), 3);
			if (n > 0.9) c.put(x, n > 0.95 ? 0 : 2, n > 0.95 ? "*" : ".");
		}
	} else {
		c.put(cx, top, "o");
	}
	return c.toString();
}

// ----------------------------------------------------------------- fire

function fire(st: WriteState, t: number): string {
	const c = new Canvas();
	const cx = 14;
	// Crossed logs, centred under the flame.
	c.put(cx - 5, 7, "==\\\\=-=//==");
	c.put(cx - 5, 8, "==//=-=\\\\==");
	const lit = st.today > 0 || st.streak > 0;
	if (!lit) {
		// Cold: a thin wisp of smoke.
		for (let k = 0; k < 4; k++) {
			const y = 6 - k;
			const x = cx + Math.round(Math.sin((t + k * 2) / 2) * 1.5);
			if ((t + k) % 5 !== 0) c.put(x, y, k % 2 ? ")" : "(");
		}
		return c.toString();
	}
	// Taller with the streak, and a bit more while you're writing today.
	const rows = Math.min(6, 1 + Math.ceil(Math.min(st.streak, 15) / 3) + (st.today > 0 ? 1 : 0));
	// Dense core, lighter specks at the tips.
	const core = ["(", ")", "(", ")", "^", "*", "{", "}"];
	const tips = ["'", "^", ".", "`", ",", "*"];
	for (let r = 0; r < rows; r++) {
		const y = 6 - r;
		const half = Math.max(1, Math.round((rows - r) * 1.3));
		for (let dx = -half; dx <= half; dx++) {
			const n = noise(dx + 50, r, t);
			// Thinner near the edges and at the top.
			const edge = Math.abs(dx) / (half + 0.5);
			if (n < edge * 0.75) continue;
			const set = r >= rows - 2 ? tips : core;
			const ch = r === 0 ? (dx < 0 ? "(" : dx > 0 ? ")" : "|") : set[Math.floor(noise(dx, r, t + 99) * set.length)];
			c.put(cx + dx, y, ch);
		}
	}
	// Sparks fly up.
	for (let k = 0; k < 3; k++) {
		const ph = (t + k * 4) % 8;
		const y = 6 - rows - Math.floor(ph / 2);
		if (y >= 0) c.put(cx - 3 + k * 3 + (ph % 2), y, ".");
	}
	return c.toString();
}

// ------------------------------------------------------------ fireworks

/** One-shot celebration when the goal is reached; `t` from 0 to FIREWORK_FRAMES-1. */
export const FIREWORK_FRAMES = 16;

export function fireworkFrame(t: number, label?: string): string {
	const c = new Canvas();
	const bursts = [
		{ x: 7, y: 3, at: 0 },
		{ x: 21, y: 2, at: 4 },
		{ x: 14, y: 4, at: 8 },
	];
	for (const b of bursts) {
		const k = t - b.at;
		if (k < 0) continue;
		if (k < 3) {
			// Rocket going up.
			c.put(b.x, H - 1 - Math.round(((k + 1) / 3) * (H - 1 - b.y)), k === 2 ? "*" : "|");
			continue;
		}
		const r = k - 3;
		if (r > 5) continue;
		const ch = r < 2 ? "*" : r < 4 ? "+" : ".";
		for (let a = 0; a < 8; a++) {
			const ang = (a / 8) * Math.PI * 2;
			c.put(b.x + Math.round(Math.cos(ang) * (r + 1) * 1.8), b.y + Math.round(Math.sin(ang) * (r + 1) * 0.8), ch);
		}
	}
	const text = label ?? "цель выполнена";
	if (t >= 6) c.center(H - 1, t % 2 ? text.toUpperCase() : text.toLowerCase());
	return c.toString();
}

// ------------------------------------------------------------- messages

const WORDS: [string, string, string] = ["слово", "слова", "слов"];
const DAYS: [string, string, string] = ["день", "дня", "дней"];

/** A short line that nudges to write, chosen by the state; `seed` picks among variants. */
export function motivation(st: WriteState, seed = 0): string {
	const p = progressOf(st);
	const rem = Math.max(0, st.goal - st.today);
	const w = (n: number) => `${n.toLocaleString("ru-RU")} ${pluralRu(n, WORDS)}`;
	const pick = (list: string[]) => list[Math.abs(seed) % list.length];
	if (st.today === 0) {
		if (st.streak > 0) {
			return pick([
				`Серия ${st.streak} ${pluralRu(st.streak, DAYS)} сгорит в полночь — хватит пары строк!`,
				`Не дай костру погаснуть: ${st.streak} ${pluralRu(st.streak, DAYS)} подряд позади.`,
			]);
		}
		if (st.idleDays >= 3 && Number.isFinite(st.idleDays)) {
			return pick([`${st.idleDays} ${pluralRu(st.idleDays, DAYS)} тишины. Сова скучает — напиши хоть строчку.`, "Давно не виделись. Одно предложение — и ты снова в деле."]);
		}
		if (st.hour >= 5 && st.hour < 12) return pick(["Утро — лучшее время для первой строчки.", "Кофе есть? Тогда пара абзацев."]);
		if (st.hour >= 21 || st.hour < 5) return pick(["Пара предложений перед сном?", "Запиши, что было сегодня, — завтра скажешь спасибо."]);
		return pick(["Чистый лист ждёт. Начни с одного предложения.", "Первое слово — самое трудное. Дальше легче.", "Пять минут письма — и день уже не пустой."]);
	}
	if (st.goal <= 0) return pick([`${w(st.today)} сегодня. Продолжай!`, `Уже ${w(st.today)} — так держать.`]);
	if (p >= 1) {
		if (st.today >= st.goal * 2) return pick(["Двойная норма! Это уже легенда.", `${w(st.today)} — вдвое больше цели!`]);
		return pick(["Цель выполнена! Всё, что сверху, — бонус.", `Есть ${w(st.today)}! Серия продолжается.`, "Норма взята. Может, ещё абзац на радостях?"]);
	}
	if (p >= 0.5) return pick([`Больше половины! Ещё ${w(rem)} — и цель.`, `Финишная прямая: осталось ${w(rem)}.`]);
	return pick([`Разгон пошёл! Осталось ${w(rem)}.`, `Хорошее начало. До цели ${w(rem)}.`, `Пиши дальше — ещё ${w(rem)}.`]);
}

/**
 * The owl's lines: the same situations as motivation(), told in the spirit of
 * Gothic I–II (scrolls, runes, Xardas, the Monastery's library, the Sleeper,
 * Beliar). Our own words, not quotes.
 */
export function owlMotivation(st: WriteState, seed = 0): string {
	const p = progressOf(st);
	const rem = Math.max(0, st.goal - st.today);
	const w = (n: number) => `${n.toLocaleString("ru-RU")} ${pluralRu(n, WORDS)}`;
	const d = (n: number) => `${n} ${pluralRu(n, DAYS)}`;
	const pick = (list: string[]) => list[Math.abs(seed) % list.length];
	if (st.today === 0) {
		if (st.streak > 0) {
			return pick([
				`Серия ${d(st.streak)} сгорит в полночь, как свиток в огне Инноса. Хватит пары строк.`,
				`Сова ждёт на ветке. ${d(st.streak)} подряд позади — не отдавай их Белиару.`,
				`Ксардас не пропускал ни дня записей. Твоя серия: ${d(st.streak)}.`,
			]);
		}
		if (st.idleDays >= 3 && Number.isFinite(st.idleDays)) {
			return pick([
				`${d(st.idleDays)} тишины. Даже Спящий видит больше снов, чем ты пишешь.`,
				`Сова дремлет над пустым свитком уже ${d(st.idleDays)}. Разбуди её строчкой.`,
				"В библиотеке монастыря пылятся пустые страницы. Начни с одного предложения.",
			]);
		}
		if (st.hour >= 5 && st.hour < 12) return pick(["Утро над Хоринисом — лучшее время для первой строчки.", "Маги Огня встают с рассветом и сразу за перо. А ты?"]);
		if (st.hour >= 21 || st.hour < 5) return pick(["Ночь в Долине Рудников. Запиши, что было, пока не забыл.", "Сова не спит — и ждёт твоих строк до рассвета."]);
		return pick([
			"Чистый свиток ждёт. Даже Мильтен с чего-то начинал.",
			"Свиток сам себя не напишет — Белиар только этого и ждёт.",
			"Руна без заклинания — просто камень. Напиши первое слово.",
		]);
	}
	if (st.goal <= 0) return pick([`${w(st.today)} сегодня. Хроники Миртаны пополняются.`, `Уже ${w(st.today)} — сова одобрительно ухает.`]);
	if (p >= 1) {
		if (st.today >= st.goal * 2) return pick(["Двойная норма! Ксардас позавидовал бы такой рукописи.", `${w(st.today)} — вдвое больше цели. Это уже летопись.`]);
		return pick([
			"Свиток дописан. Иннос доволен, сова спокойна.",
			`Есть ${w(st.today)}! Серия держится — Белиар в ярости.`,
			"Норма взята. В монастыре такое переписали бы в летописи.",
		]);
	}
	if (p >= 0.5) return pick([`Больше половины! Ещё ${w(rem)} — и свиток готов.`, `Финишная прямая, как у ворот Старого лагеря: ещё ${w(rem)}.`]);
	return pick([`Руна заряжается. Осталось ${w(rem)}.`, `Хорошее начало, послушник. До цели ${w(rem)}.`, `Пиши дальше — сова следит. Ещё ${w(rem)}.`]);
}
