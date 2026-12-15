// The pixel-art look for the companion and campfire scenes: the same vector
// drawing as the ASCII version, turned into square pixels (72×45, 144×90 or
// 216×135 — the user picks the size) in a few flat tones, like hand-made
// pixel art.
// Thin details are thickened rather than lost, every shape gets a dark
// outline against the night so the silhouettes read at a glance, and the
// tones shift in hue (cool shadows, warm light) instead of only getting
// darker. The campfire's flame and glow use a fire palette of their own.
// Labels stay real text on top.

import type { PixelFrame } from "./raster";

export type SceneStyle = "ascii" | "pixel";

/** Pixel size → raster detail (samples per character cell × q, two per pixel side). */
export type PixelSize = "big" | "medium" | "small";
export const PIXEL_DETAIL: Record<PixelSize, number> = { big: 1, medium: 2, small: 3 };
export const PIXEL_SIZES: Record<PixelSize, string> = { big: "Крупные (72×45)", medium: "Средние (144×90)", small: "Мелкие (216×135)" };

/** Flat tones above "empty". */
export const STEPS = 5;
/** Samples per pixel side (the raster has 2×3 per character cell → 2×2 is about square). */
const K = 2;
/** Pixels darker than this stay empty (the card shows through). */
const EMPTY = 0.045;

const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const FIRE = ["#6e1a08", "#b83c0e", "#ec7a1c", "#ffc04a", "#fff3c4"].map(hex);
/** Glow on the ground: dim embers. */
const GLOW = ["#3a1006", "#5e1c08", "#82300d", "#a8461a", "#c86428"].map(hex);

/** "rgb(1, 2, 3)" / "#rrggbb" → [r, g, b]; anything else → a soft grey. */
export function parseColor(css: string): number[] {
	const m = css.match(/rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/);
	if (m) return [+m[1], +m[2], +m[3]];
	if (/^#[0-9a-f]{6}$/i.test(css)) return hex(css);
	return [190, 190, 200];
}

function toHsl([r, g, b]: number[]): number[] {
	r /= 255;
	g /= 255;
	b /= 255;
	const max = Math.max(r, g, b);
	const min = Math.min(r, g, b);
	const l = (max + min) / 2;
	if (max === min) return [0, 0, l];
	const d = max - min;
	const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
	const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
	return [h * 60, s, l];
}

function fromHsl(h: number, s: number, l: number): number[] {
	h = ((h % 360) + 360) % 360;
	const c = (1 - Math.abs(2 * l - 1)) * s;
	const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
	const m = l - c / 2;
	const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
	return [r, g, b].map((v) => Math.round((v + m) * 255));
}

/** Turns hue `h` toward `to` by up to `deg` degrees (the short way round). */
const towards = (h: number, to: number, deg: number) => {
	const d = ((to - h + 540) % 360) - 180;
	return h + Math.sign(d) * Math.min(Math.abs(d), deg);
};

/** STEPS tones around `base`: shadows cooler (toward blue), light warmer (toward yellow), then almost white. */
export function ramp(base: number[]): number[][] {
	const [h, s0] = toHsl(base);
	const s = Math.max(0.35, s0);
	const L = [0.12, 0.25, 0.42, 0.63, 0.86];
	const shift = [26, 14, 0, -12, -22];
	const sat = [0.42, 0.68, 0.95, 0.95, 0.72];
	return L.map((l, k) => fromHsl(shift[k] >= 0 ? towards(h, 240, shift[k]) : towards(h, 55, -shift[k]), Math.min(1, s * sat[k]), l));
}

/** Big pixels: value per pixel (0..1) and layer, from the raster's samples. */
export interface Coarse {
	w: number;
	h: number;
	v: Float32Array;
	layer: Uint8Array;
}

/** 2×2 samples → one pixel. Takes mostly the brightest sample, so thin lines thicken instead of fading. */
export function coarsen(f: PixelFrame): Coarse {
	const w = Math.floor(f.w / K);
	const h = Math.floor(f.h / K);
	const v = new Float32Array(w * h);
	const layer = new Uint8Array(w * h);
	for (let y = 0; y < h; y++)
		for (let x = 0; x < w; x++) {
			let max = 0;
			let sum = 0;
			let fire = 0;
			let glow = 0;
			for (let j = 0; j < K; j++)
				for (let i = 0; i < K; i++) {
					const k = (y * K + j) * f.w + x * K + i;
					const s = f.v[k];
					max = Math.max(max, s);
					sum += s;
					if (f.layer?.[k] === 1) fire++;
					else if (f.layer?.[k] === 2) glow++;
				}
			v[y * w + x] = max * 0.7 + (sum / (K * K)) * 0.3;
			layer[y * w + x] = fire ? 1 : glow * 2 >= K * K ? 2 : 0;
		}
	return { w, h, v, layer };
}

/** Flat tone (1..STEPS) of a pixel with ink `v`; 0 = empty. */
export function stepOf(v: number): number {
	if (v <= EMPTY) return 0;
	return Math.max(1, Math.min(STEPS, Math.round(v * STEPS + 0.15)));
}

/** A canvas + label layer inside a player. */
export class PixelScene {
	readonly el: HTMLElement;
	private canvas: HTMLCanvasElement;
	private labelsEl: HTMLElement;
	private img: ImageData | null = null;
	private colorKey = "";
	private palette: number[][] = [];
	private outline: number[] = [0, 0, 0];
	private labelKey = "";

	/** Made inside `parent`, right after `after` when given. */
	constructor(parent: HTMLElement, after?: HTMLElement) {
		this.el = parent.createDiv({ cls: "fh-pixel-scene", attr: { "aria-hidden": "true" } });
		after?.after(this.el);
		this.canvas = this.el.createEl("canvas", { cls: "fh-pixel-canvas" });
		this.labelsEl = this.el.createDiv({ cls: "fh-pixel-labels" });
	}

	/** Draws `f` in tones of `color` (CSS). */
	draw(f: PixelFrame, color: string) {
		const g = coarsen(f);
		const c = this.canvas;
		if (c.width !== g.w || c.height !== g.h) {
			c.width = g.w;
			c.height = g.h;
			this.img = null;
		}
		const ctx = c.getContext("2d");
		if (!ctx) return;
		if (!this.img) this.img = ctx.createImageData(g.w, g.h);
		if (color !== this.colorKey) {
			this.colorKey = color;
			this.palette = ramp(parseColor(color));
			const [h] = toHsl(parseColor(color));
			this.outline = fromHsl(towards(h, 240, 30), 0.45, 0.07);
		}
		const d = this.img.data;
		const steps = new Uint8Array(g.w * g.h);
		for (let k = 0; k < steps.length; k++) steps[k] = stepOf(g.v[k]);
		const lit = (x: number, y: number) => x >= 0 && y >= 0 && x < g.w && y < g.h && steps[y * g.w + x] >= 2;
		for (let y = 0; y < g.h; y++)
			for (let x = 0; x < g.w; x++) {
				const k = y * g.w + x;
				const o = k * 4;
				const s = steps[k];
				let col: number[] | null = null;
				const layer = g.layer[k];
				const brighter = (x2: number, y2: number) =>
					x2 >= 0 && y2 >= 0 && x2 < g.w && y2 < g.h && !g.layer[y2 * g.w + x2] && steps[y2 * g.w + x2] - s >= 2;
				if (s && !layer && s <= 2 && (brighter(x - 1, y) || brighter(x + 1, y) || brighter(x, y - 1) || brighter(x, y + 1))) {
					// A dark seam where a bright shape meets a dim background (a figure against a wall).
					col = this.outline;
				} else if (s) {
					col = (layer === 1 ? FIRE : layer === 2 ? GLOW : this.palette)[s - 1];
				} else if (lit(x - 1, y) || lit(x + 1, y) || lit(x, y - 1) || lit(x, y + 1)) {
					// A dark outline around every shape, so silhouettes stand out.
					col = this.outline;
				}
				d[o] = col ? col[0] : 0;
				d[o + 1] = col ? col[1] : 0;
				d[o + 2] = col ? col[2] : 0;
				d[o + 3] = col ? 255 : 0;
			}
		ctx.putImageData(this.img, 0, 0);
		this.labels(f);
	}

	private labels(f: PixelFrame) {
		const key = f.labels.map((l) => `${l.col},${l.row},${l.text}`).join("|");
		if (key === this.labelKey) return;
		this.labelKey = key;
		this.labelsEl.empty();
		for (const l of f.labels) {
			const s = this.labelsEl.createSpan({ cls: "fh-pixel-label", text: l.text.trim() });
			s.style.left = `${((l.col + l.text.length / 2) / f.cols) * 100}%`;
			s.style.top = `${((l.row + 0.5) / f.rows) * 100}%`;
		}
	}
}
