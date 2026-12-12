// The pixel-art look for the companion and campfire scenes: the same vector
// drawing as the ASCII version, but every sample becomes a pixel on a small
// canvas, shaded in a few hard palette steps with ordered dithering (like the
// mercury beads). Bright metal gets a slow sheen; the campfire's flame and
// glow use a fire palette of their own. Labels stay real text on top.

import type { PixelFrame } from "./raster";

export type SceneStyle = "ascii" | "pixel";

/** Palette steps above "empty". */
export const STEPS = 7;
/** 4×4 Bayer thresholds in 0..1. */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
/** Samples darker than this stay transparent (the card shows through). */
const EMPTY = 0.02;

const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const FIRE = ["#3d0f06", "#7a2109", "#b5420f", "#e2701b", "#f7a338", "#ffd471", "#fff5cf"].map(hex);
/** Glow on the ground: the fire palette, dimmer. */
const GLOW = FIRE.map((c) => c.map((v) => Math.round(v * 0.8)));

/** "rgb(1, 2, 3)" / "#rrggbb" → [r, g, b]; anything else → a soft grey. */
export function parseColor(css: string): number[] {
	const m = css.match(/rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/);
	if (m) return [+m[1], +m[2], +m[3]];
	if (/^#[0-9a-f]{6}$/i.test(css)) return hex(css);
	return [190, 190, 200];
}

/** STEPS colours from deep shade through `base` to almost white. */
export function ramp(base: number[]): number[][] {
	const out: number[][] = [];
	for (let k = 1; k <= STEPS; k++) {
		const f = k / STEPS;
		if (f <= 0.68) {
			const a = 0.16 + (0.84 * f) / 0.68;
			out.push(base.map((c) => Math.round(c * a)));
		} else {
			const w = ((f - 0.68) / 0.32) * 0.78;
			out.push(base.map((c) => Math.round(c + (255 - c) * w)));
		}
	}
	return out;
}

/** Palette step (1..STEPS) of a sample with ink `v` at pixel (i, j); 0 = empty. */
export function stepOf(v: number, i: number, j: number): number {
	if (v <= EMPTY) return 0;
	const q = v * STEPS + (BAYER[(j & 3) * 4 + (i & 3)] - 0.5) * 0.9;
	return Math.max(1, Math.min(STEPS, Math.round(q)));
}

/** A canvas + label layer inside a player. */
export class PixelScene {
	readonly el: HTMLElement;
	private canvas: HTMLCanvasElement;
	private labelsEl: HTMLElement;
	private img: ImageData | null = null;
	private colorKey = "";
	private palette: number[][] = [];
	private labelKey = "";

	/** Made inside `parent`, right after `after` when given. */
	constructor(parent: HTMLElement, after?: HTMLElement) {
		this.el = parent.createDiv({ cls: "fh-pixel-scene", attr: { "aria-hidden": "true" } });
		after?.after(this.el);
		this.canvas = this.el.createEl("canvas", { cls: "fh-pixel-canvas" });
		this.labelsEl = this.el.createDiv({ cls: "fh-pixel-labels" });
	}

	/** Draws `f` in shades of `color` (CSS); `sheen` = seconds for the moving glint, or null for none. */
	draw(f: PixelFrame, color: string, sheen: number | null) {
		const c = this.canvas;
		if (c.width !== f.w || c.height !== f.h) {
			c.width = f.w;
			c.height = f.h;
			this.img = null;
		}
		const ctx = c.getContext("2d");
		if (!ctx) return;
		if (!this.img) this.img = ctx.createImageData(f.w, f.h);
		if (color !== this.colorKey) {
			this.colorKey = color;
			this.palette = ramp(parseColor(color));
		}
		const d = this.img.data;
		// A diagonal band of light that sweeps across now and then.
		const band = sheen === null ? -1e9 : ((sheen * 26) % (f.w + f.h + 160)) - 40;
		for (let j = 0; j < f.h; j++) {
			for (let i = 0; i < f.w; i++) {
				const k = j * f.w + i;
				const o = k * 4;
				let s = stepOf(f.v[k], i, j);
				if (!s) {
					d[o + 3] = 0;
					continue;
				}
				const layer = f.layer ? f.layer[k] : 0;
				const pal = layer === 1 ? FIRE : layer === 2 ? GLOW : this.palette;
				if (!layer && s >= 3) {
					const dist = Math.abs(i + j * 0.9 - band);
					if (dist < 2.5) s = Math.min(STEPS, s + (dist < 1.2 ? 2 : 1));
				}
				const col = pal[s - 1];
				d[o] = col[0];
				d[o + 1] = col[1];
				d[o + 2] = col[2];
				d[o + 3] = 255;
			}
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
