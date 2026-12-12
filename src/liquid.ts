// Pixel-art glassware with liquid: graduated beakers for the "last 7 days"
// chart and horizontal test tubes for the level bars. Every piece is drawn
// pixel by pixel on a small canvas (one pixel = 2 CSS px) and scaled up
// without smoothing: a glass outline with a rim, a pouring lip and a foot,
// graduation marks, a pale reflection on the glass, and a liquid in flat
// hue-shifted tones with a meniscus at the walls, a rippling surface and
// bubbles rising through it. The liquid's colour is Obsidian's accent unless
// the user picks one; days can each have their own hue.

import { parseColor, ramp } from "./pixel-scene";

/** CSS pixels per art pixel. */
export const PX = 2;
const FPS = 15;

export interface Bubble {
	x: number;
	y: number;
	/** Pixels per second (up in a beaker, right in a tube). */
	v: number;
}

type RGB = number[];

/** Beaker height in art pixels for a box `boxPx` CSS px tall; `base` = rows below the liquid, `inner` = rows it can fill. */
export function beakerGeometry(boxPx: number): { H: number; base: number; inner: number } {
	const H = Math.max(14, Math.floor(boxPx / PX));
	return { H, base: 3, inner: H - 5 };
}

/** RGBA buffer helper. */
class Canvas {
	readonly d: Uint8ClampedArray<ArrayBuffer>;
	constructor(
		readonly w: number,
		readonly h: number,
	) {
		this.d = new Uint8ClampedArray(new ArrayBuffer(w * h * 4));
	}
	set(x: number, y: number, c: RGB, a = 1) {
		if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
		const o = (y * this.w + x) * 4;
		this.d[o] = c[0];
		this.d[o + 1] = c[1];
		this.d[o + 2] = c[2];
		this.d[o + 3] = Math.round(a * 255);
	}
	alpha(x: number, y: number): number {
		return this.d[(y * this.w + x) * 4 + 3];
	}
}

/** Surface offset in pixels at column x (negative = higher). */
export function wave(x: number, t: number, amp: number): number {
	return Math.round(amp * Math.sin(x * 0.9 + t * 3.1) + amp * 0.6 * Math.sin(x * 0.45 - t * 2.3 + 1.7));
}

export interface Glass {
	/** Liquid tones, dark → light (ramp()). */
	pal: RGB[];
	/** Glass colour. */
	glass: RGB;
}

/**
 * A graduated beaker W×H filled to `fill` (0..1). Interior x 2..W-3, y 2..H-4.
 * `amp` = ripple height in pixels; `done` = goal reached (foam on top).
 */
export function beaker(W: number, H: number, fill: number, t: number, amp: number, bubbles: Bubble[], g: Glass, done = false): Uint8ClampedArray<ArrayBuffer> {
	const c = new Canvas(W, H);
	const { pal, glass } = g;
	const x0 = 2;
	const x1 = W - 3;
	const top = 2;
	const yB = H - 4;
	const IH = yB - top + 1;
	const L = Math.round(Math.max(0, Math.min(1, fill)) * IH);
	const surf: number[] = [];
	for (let x = x0; x <= x1; x++) {
		let y = yB - L + 1 + (L > 1 ? wave(x, t, amp) : 0);
		if (L > 2 && (x === x0 || x === x1)) y -= 1; // meniscus climbs the glass
		surf[x] = L ? Math.max(top, Math.min(yB, y)) : yB + 1;
	}
	// Liquid.
	for (let x = x0; x <= x1; x++) {
		for (let y = surf[x]; y <= yB; y++) {
			let tone = 2;
			if (y >= yB - 1 || x >= x1 - 1) tone = 1; // deep and the far side in shade
			if (x === x0 + 1) tone = 3; // the glass reflects on the liquid
			if (y === surf[x]) tone = done || wave(x, t, amp) < 0 ? 4 : 3;
			c.set(x, y, pal[tone]);
		}
	}
	// Bubbles inside the liquid.
	for (const b of bubbles) {
		const x = Math.round(b.x);
		const y = Math.round(b.y);
		if (x >= x0 && x <= x1 && y > surf[x] && y <= yB) c.set(x, y, pal[4]);
	}
	// A pale reflection down the empty glass.
	for (let y = top + 1; y < Math.min(surf[x0 + 1] ?? yB, yB) - 1; y++) c.set(x0 + 1, y, glass, 0.16);
	// Graduation marks on the right: every 3 px, a long one every 15.
	for (let y = yB; y >= top + 1; y--) {
		const k = yB - y;
		if (k % 3 !== 2) continue;
		const len = k % 15 === 14 ? 3 : 2;
		for (let i = 0; i < len; i++) {
			const x = x1 - i;
			if (c.alpha(x, y)) c.set(x, y, pal[3]);
			else c.set(x, y, glass, 0.45);
		}
	}
	// Walls, rim with a pouring lip, bottom and foot.
	for (let y = top; y <= yB; y++) {
		c.set(1, y, glass, 0.7);
		c.set(W - 2, y, glass, 0.7);
	}
	for (let x = 0; x < W; x++) c.set(x, 1, glass, 0.9);
	c.set(0, 0, glass, 0.85);
	for (let x = 1; x <= W - 2; x++) c.set(x, H - 3, glass, 0.8);
	for (let x = 0; x < W; x++) c.set(x, H - 2, glass, 0.7);
	for (let x = 1; x <= W - 2; x++) c.set(x, H - 1, glass, 0.3);
	return c.d;
}

/**
 * A horizontal test tube W×H (H 5 or more) filled to `fill` from the closed,
 * rounded left end; the open lip is on the right.
 */
export function tube(W: number, H: number, fill: number, t: number, amp: number, bubbles: Bubble[], g: Glass): Uint8ClampedArray<ArrayBuffer> {
	const c = new Canvas(W, H);
	const { pal, glass } = g;
	const y0 = 1;
	const y1 = H - 2;
	const x0 = 1;
	const x1 = W - 3;
	const xL = fill > 0 ? x0 + Math.round(Math.max(0, Math.min(1, fill)) * (x1 - x0)) : x0 - 1;
	const tall = H >= 7;
	for (let x = x0; x <= xL; x++) {
		// Tall tubes ripple on top; thin ones keep a flat surface.
		let ys = y0 + (tall && wave(x, t, amp) > 0 ? 1 : 0);
		if (x === xL && xL > x0) ys = Math.min(y1, ys + 1); // the front leans
		// A glint drifts along the surface.
		const glint = (((x - t * 10) % 22) + 22) % 22 < 2;
		for (let y = ys; y <= y1; y++) {
			let tone = 2;
			if (y === y1) tone = 1;
			if (y === ys) tone = glint ? 4 : 3;
			c.set(x, y, pal[tone]);
		}
	}
	for (const b of bubbles) {
		const x = Math.round(b.x);
		const y = Math.round(b.y);
		if (x >= x0 && x < xL && y > y0 && y < y1) c.set(x, y, pal[4]);
	}
	// Reflection along the empty glass.
	for (let x = Math.max(x0 + 1, xL + 2); x < x1; x++) c.set(x, y0, glass, 0.16);
	// Glass: top and bottom, the rounded closed end, the open lip.
	for (let x = 1; x <= W - 2; x++) {
		c.set(x, 0, glass, 0.75);
		c.set(x, H - 1, glass, 0.75);
	}
	for (let y = 1; y <= H - 2; y++) c.set(0, y, glass, 0.75);
	for (let y = 0; y < H; y++) c.set(W - 1, y, glass, 0.95);
	return c.d;
}

// ------------------------------------------------------------ animation

interface Item {
	alive(): boolean;
	tick(t: number, dt: number): void;
}

const items = new Set<Item>();
let raf = 0;
let last = 0;

function loop(now: number) {
	raf = 0;
	const t = now / 1000;
	const dt = Math.min(0.2, t - last);
	if (dt >= 1 / FPS || !last) {
		last = t;
		if (!document.hidden) {
			for (const it of items) {
				if (!it.alive()) items.delete(it);
				else it.tick(t, dt);
			}
		}
	}
	if (items.size) raf = requestAnimationFrame(loop);
}

function run(it: Item) {
	items.add(it);
	if (!raf) raf = requestAnimationFrame(loop);
}

/** Liquid colour + glass colour of an element, from CSS (see .fh-liquid). */
function colorsOf(el: HTMLElement): Glass {
	const cs = getComputedStyle(el);
	return { pal: ramp(parseColor(cs.color)), glass: parseColor(cs.borderTopColor) };
}

/** One piece of glassware on a canvas; draws itself while animated. */
class Vessel implements Item {
	readonly canvas: HTMLCanvasElement;
	private ctx: CanvasRenderingContext2D | null;
	level = 0;
	target = 0;
	amp = 0.6;
	done = false;
	bubbles: Bubble[] = [];
	private g: Glass | null = null;
	private colorKey = "";
	private nextBubble = 0;
	private stillKey = "";

	constructor(
		parent: HTMLElement,
		private kind: "beaker" | "tube",
		public animated: boolean,
	) {
		this.canvas = parent.createEl("canvas", { cls: `fh-liquid fh-liquid-${kind}` });
		this.ctx = this.canvas.getContext("2d");
	}

	alive(): boolean {
		return this.canvas.isConnected;
	}

	/** Size in art pixels from the box the canvas sits in. */
	private size(): [number, number] {
		const box = this.canvas.parentElement!;
		if (this.kind === "beaker") {
			const w = Math.max(9, Math.min(16, Math.floor(box.clientWidth / PX) - 2));
			return [w, beakerGeometry(box.clientHeight).H];
		}
		return [Math.max(12, Math.floor(box.clientWidth / PX)), Math.max(5, Math.floor(box.clientHeight / PX))];
	}

	/** Colour changed (setting, theme): read it again. */
	recolor(css: string) {
		this.canvas.style.setProperty("--fh-liquid", css || null);
		this.colorKey = "";
	}

	splash(k = 1.6) {
		this.amp = Math.min(3, this.amp + k);
	}

	tick(t: number, dt: number) {
		const [W, H] = this.size();
		if (!W || !H || !this.ctx) return;
		const c = this.canvas;
		if (c.width !== W || c.height !== H) {
			c.width = W;
			c.height = H;
			c.style.width = `${W * PX}px`;
			c.style.height = `${H * PX}px`;
		}
		const key = getComputedStyle(c).color + this.canvas.style.getPropertyValue("--fh-liquid");
		if (!this.g || key !== this.colorKey) {
			this.g = colorsOf(c);
			this.colorKey = key;
		}
		if (this.animated) {
			this.level += (this.target - this.level) * Math.min(1, dt * 4);
			if (Math.abs(this.target - this.level) < 0.002) this.level = this.target;
			this.amp = 0.6 + (this.amp - 0.6) * Math.exp(-dt * 1.8);
			this.stepBubbles(t, dt, W, H);
		} else {
			this.level = this.target;
		}
		// Still pictures only redraw when something they show changed (size, colour, level).
		const still = `${W}x${H}|${this.colorKey}|${this.level}|${this.done}`;
		if (!this.animated && still === this.stillKey) return;
		this.stillKey = this.animated ? "" : still;
		const amp = this.animated ? this.amp : 0;
		const d = this.kind === "beaker" ? beaker(W, H, this.level, t, amp, this.bubbles, this.g, this.done) : tube(W, H, this.level, t, amp, this.bubbles, this.g);
		this.ctx.putImageData(new ImageData(d, W, H), 0, 0);
	}

	private stepBubbles(t: number, dt: number, W: number, H: number) {
		const beakerKind = this.kind === "beaker";
		for (const b of this.bubbles) {
			if (beakerKind) b.y -= b.v * dt;
			else b.x += b.v * dt;
		}
		this.bubbles = this.bubbles.filter((b) => (beakerKind ? b.y > 1 : b.x < W - 3));
		if (this.level <= 0.04 || t < this.nextBubble) return;
		const rate = this.done ? 2.4 : 0.7;
		this.nextBubble = t + (0.4 + Math.random()) / rate;
		if (beakerKind) this.bubbles.push({ x: 3 + Math.random() * (W - 7), y: H - 4, v: 4 + Math.random() * 5 });
		else this.bubbles.push({ x: 1, y: 2 + Math.floor(Math.random() * Math.max(1, H - 4)), v: 6 + Math.random() * 8 });
	}

	/** Draws once now (and keeps animating when allowed). */
	start() {
		this.stillKey = "";
		this.tick(performance.now() / 1000, 0);
		run(this);
	}
}

/** The 7-day chart as beakers: one per column. */
export class BeakerChart {
	private vessels: Vessel[];

	constructor(cols: HTMLElement[], animated: boolean) {
		this.vessels = cols.map((col) => {
			const v = new Vessel(col, "beaker", animated);
			col.addEventListener("pointerenter", () => v.splash());
			return v;
		});
	}

	/** Fills (0..1), goal reached per day, liquid colour per day ("" = accent). */
	update(fills: number[], done: boolean[], colors: string[]) {
		this.vessels.forEach((v, i) => {
			if (fills[i] > v.target + 0.01) v.splash(1); // more words poured in
			v.target = fills[i];
			v.done = done[i];
			v.recolor(colors[i] ?? "");
			v.start();
		});
	}
}

const tubes = new WeakMap<HTMLElement, Vessel>();

/** Turns a level bar (.fh-level-bar) into a pixel test tube filled to `progress`. */
export function liquidTube(bar: HTMLElement, progress: number, animated: boolean, color = "") {
	bar.addClass("is-liquid");
	let v = tubes.get(bar);
	if (!v || !v.alive()) {
		v = new Vessel(bar, "tube", animated);
		tubes.set(bar, v);
		bar.addEventListener("pointerenter", () => v!.splash());
	}
	v.animated = animated;
	v.target = progress;
	v.recolor(color);
	v.start();
}

/** Back to a plain level bar (the look was switched away from liquid). */
export function dropTube(bar: HTMLElement) {
	if (!bar.hasClass("is-liquid")) return;
	bar.removeClass("is-liquid");
	tubes.get(bar)?.canvas.remove();
	tubes.delete(bar);
}

/** Hue-rotated copies of a colour for "every day its own colour". */
export function rainbow(base: string, n: number): string[] {
	const [r, g, b] = parseColor(base);
	const out: string[] = [];
	for (let i = 0; i < n; i++) {
		const a = (i * 2 * Math.PI) / n;
		// Rotate around the grey axis (keeps brightness roughly the same).
		const cos = Math.cos(a);
		const sin = Math.sin(a);
		const k = 1 / 3;
		const sq = Math.sqrt(k);
		const m = [
			[cos + (1 - cos) * k, k * (1 - cos) - sq * sin, k * (1 - cos) + sq * sin],
			[k * (1 - cos) + sq * sin, cos + k * (1 - cos), k * (1 - cos) - sq * sin],
			[k * (1 - cos) - sq * sin, k * (1 - cos) + sq * sin, cos + k * (1 - cos)],
		];
		const c = m.map((row) => Math.round(Math.max(0, Math.min(255, row[0] * r + row[1] * g + row[2] * b))));
		out.push(`rgb(${c[0]}, ${c[1]}, ${c[2]})`);
	}
	return out;
}
