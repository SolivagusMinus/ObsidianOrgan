// ASCII scenes that react to today's writing. Pure: frame = f(state, tick).
//
// Every frame is exactly W columns × H rows of plain ASCII, so the <pre>
// showing it never changes size while it animates.

import { pluralRu } from "./words";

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

/** A sheet of paper, 7 characters wide: three text lines and a footer label. */
function page(c: Canvas, x: number, y: number, lines: string[], label: string) {
	c.put(x, y, "  _______");
	for (let r = 0; r < 3; r++) c.put(x, y + 1 + r, ` |${(lines[r] ?? "").padEnd(7).slice(0, 7)}|`);
	const pad = Math.max(0, 7 - label.length);
	c.put(x, y + 4, ` |${"_".repeat(Math.ceil(pad / 2))}${label}${"_".repeat(Math.floor(pad / 2))}|`);
}

function owl(st: WriteState, t: number): string {
	const c = new Canvas();
	const p = progressOf(st);
	const ox = 3; // owl's left edge
	if (st.today === 0) {
		// Asleep: z's drift up and fade.
		const zs = ["z", "Z", "z"];
		for (let k = 0; k < 3; k++) {
			const phase = (t + k * 3) % 9;
			const y = 3 - Math.floor(phase / 3);
			if (phase < 8) c.put(ox + 8 + Math.floor(phase / 2), y, zs[k]);
		}
		c.put(ox, 3, " ,___,");
		c.put(ox, 4, " (-,-)");
		c.put(ox, 5, " /)__)");
		c.put(ox, 6, '--"-"---');
		// An empty page with a blinking cursor.
		page(c, ox + 12, 2, [t % 4 < 2 ? "_" : ""], "0%");
		return c.toString();
	}
	if (p >= 1) {
		// Goal met: wings up, stars twinkle, a little hop.
		const hop = t % 4 < 2 ? 0 : 1;
		const stars = "*  +   .   *   +  .   *  ";
		for (let x = 0; x < W; x++) {
			const n = noise(x, Math.floor(t / 2), 7);
			if (n > 0.86) c.put(x, n > 0.93 ? 0 : 1, stars[(x + t) % stars.length].trim() || ".");
		}
		c.put(ox, 2 + hop, "\\ ,___, /");
		c.put(ox, 3 + hop, " \\(^v^)/");
		c.put(ox, 4 + hop, "  (   )");
		c.put(ox, 5 + hop, '   "-"');
		c.put(0, 7, "================");
		if (t % 6 < 4) c.put(ox + 15, 2, "УРА!");
		page(c, ox + 12, 3, ["~~~~~~~", "~~~~~~~", "~~~~~~~"], "100%");
		return c.toString();
	}
	// Writing: eyes blink now and then, the pen scribbles, the page fills up.
	const blink = t % 17 === 0;
	const fast = st.typing;
	const eyes = blink ? "(-,-)" : fast ? "(O,O)" : t % 10 < 5 ? "(o,o)" : "(o,O)";
	c.put(ox, 3, " ,___,");
	c.put(ox, 4, ` ${eyes}`);
	c.put(ox, 5, " /)__)" + (fast ? (t % 2 ? "~/" : "-/") : t % 4 < 2 ? "~/" : " /"));
	c.put(ox, 6, '--"-"---');
	// Page: 3 lines × 7 chars, filled in reading order with the progress.
	const cells = 21;
	const filled = Math.round(p * cells);
	const lines = [0, 1, 2].map((r) => "~".repeat(Math.max(0, Math.min(7, filled - r * 7))));
	page(c, ox + 12, 2, lines, `${Math.round(p * 100)}%`);
	if (fast) c.put(ox + 9, 2 + (t % 2), "'");
	return c.toString();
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
