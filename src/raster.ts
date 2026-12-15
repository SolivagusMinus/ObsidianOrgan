// A tiny vector-to-ASCII rasterizer: shapes are drawn in "world" units onto a
// supersampled buffer, then every character cell becomes a glyph by how much
// ink it holds (" .:-=+*#%@"). Pure, no DOM.
//
// World units: x = 1 per column; y = 1 per column width too, so a row is
// ASPECT units tall (monospace cells are ~0.6 as wide as they are tall at
// line-height 1). Circles therefore come out round on screen.

export const ASPECT = 1 / 0.6;
const RAMP = " .:-=+*#%@";

export type Pt = [number, number];

/** Real characters stamped over a scene: `text` starting at column `col` of row `row`. */
export interface Label {
	text: string;
	col: number;
	row: number;
}

/** A scene as samples (0..1 ink) for the pixel-art look, plus its labels. */
export interface PixelFrame {
	/** Samples across and down. */
	w: number;
	h: number;
	v: Float32Array;
	/** Optional per-sample layer (scene-specific: e.g. 1 = flame, 2 = glow). */
	layer?: Uint8Array;
	labels: Label[];
	cols: number;
	rows: number;
}

/** A label of `text` centred on column `col`, kept inside `cols`. */
export function centred(text: string, col: number, row: number, cols: number): Label {
	return { text, row, col: Math.max(0, Math.min(cols - text.length, col - Math.floor(text.length / 2))) };
}

export class Raster {
	readonly w: number;
	readonly h: number;
	private buf: Float32Array;
	private clipBox: [number, number, number, number] | null = null;
	/** Scale and offset applied to every shape (x → ox + x·k). */
	private k = 1;
	private ox = 0;
	private oy = 0;

	/** `q` multiplies the samples per character cell (2×3 by default): finer pixels for the pixel-art look. */
	readonly sx: number;
	readonly sy: number;

	constructor(readonly cols: number, readonly rows: number, q = 1) {
		this.sx = 2 * q;
		this.sy = 3 * q;
		this.w = cols * this.sx;
		this.h = rows * this.sy;
		this.buf = new Float32Array(this.w * this.h);
	}

	/** World height. */
	get height(): number {
		return this.rows * ASPECT;
	}

	/** Draws everything after this scaled by k around (px, py), on top of the current transform. */
	scaleAround(k: number, px: number, py: number) {
		const [x, y] = this.pt(px, py);
		this.k *= k;
		this.ox = x - px * this.k;
		this.oy = y - py * this.k;
	}

	private saved: [number, number, number][] = [];

	/** Remembers the current transform (see pop). */
	push() {
		this.saved.push([this.k, this.ox, this.oy]);
	}

	/** Back to the transform of the last push. */
	pop() {
		const t = this.saved.pop();
		if (t) [this.k, this.ox, this.oy] = t;
	}

	resetTransform() {
		this.k = 1;
		this.ox = 0;
		this.oy = 0;
	}

	private pt(x: number, y: number): Pt {
		return [this.ox + x * this.k, this.oy + y * this.k];
	}

	/** Restricts drawing to a world rectangle (null = whole canvas). */
	clip(box: [number, number, number, number] | null) {
		this.clipBox = box;
	}

	/** Visits every sample inside the world bbox; `inside(x, y)` decides, `v` is written. */
	private fill(x0: number, y0: number, x1: number, y1: number, v: number, inside: (x: number, y: number) => boolean) {
		if (this.clipBox) {
			x0 = Math.max(x0, this.clipBox[0]);
			y0 = Math.max(y0, this.clipBox[1]);
			x1 = Math.min(x1, this.clipBox[2]);
			y1 = Math.min(y1, this.clipBox[3]);
		}
		const i0 = Math.max(0, Math.floor(x0 * this.sx));
		const i1 = Math.min(this.w - 1, Math.ceil(x1 * this.sx));
		const ky = this.sy / ASPECT;
		const j0 = Math.max(0, Math.floor(y0 * ky));
		const j1 = Math.min(this.h - 1, Math.ceil(y1 * ky));
		for (let j = j0; j <= j1; j++) {
			const y = (j + 0.5) / ky;
			if (y < y0 || y > y1) continue;
			for (let i = i0; i <= i1; i++) {
				const x = (i + 0.5) / this.sx;
				if (x < x0 || x > x1) continue;
				if (inside(x, y)) this.buf[j * this.w + i] = v;
			}
		}
	}

	rect(x0: number, y0: number, x1: number, y1: number, v: number) {
		[x0, y0] = this.pt(x0, y0);
		[x1, y1] = this.pt(x1, y1);
		this.fill(Math.min(x0, x1), Math.min(y0, y1), Math.max(x0, x1), Math.max(y0, y1), v, () => true);
	}

	/** Rectangle outline of thickness t (inside the box). */
	frame(x0: number, y0: number, x1: number, y1: number, t: number, v: number) {
		this.rect(x0, y0, x1, y0 + t, v);
		this.rect(x0, y1 - t, x1, y1, v);
		this.rect(x0, y0, x0 + t, y1, v);
		this.rect(x1 - t, y0, x1, y1, v);
	}

	ellipse(cx: number, cy: number, rx: number, ry: number, v: number) {
		[cx, cy] = this.pt(cx, cy);
		rx *= this.k;
		ry *= this.k;
		this.fill(cx - rx, cy - ry, cx + rx, cy + ry, v, (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1);
	}

	disk(cx: number, cy: number, r: number, v: number) {
		this.ellipse(cx, cy, r, r, v);
	}

	/** A thick line with round ends. */
	capsule(a: Pt, b: Pt, r: number, v: number) {
		const [ax, ay] = this.pt(a[0], a[1]);
		const [bx, by] = this.pt(b[0], b[1]);
		r *= this.k;
		const dx = bx - ax;
		const dy = by - ay;
		const len2 = dx * dx + dy * dy || 1e-9;
		this.fill(Math.min(ax, bx) - r, Math.min(ay, by) - r, Math.max(ax, bx) + r, Math.max(ay, by) + r, v, (x, y) => {
			const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / len2));
			const px = ax + t * dx - x;
			const py = ay + t * dy - y;
			return px * px + py * py <= r * r;
		});
	}

	/** A path of capsules. */
	line(points: Pt[], r: number, v: number) {
		for (let i = 1; i < points.length; i++) this.capsule(points[i - 1], points[i], r, v);
	}

	/** Filled polygon (even-odd rule). */
	poly(pts: Pt[], v: number) {
		pts = pts.map(([x, y]) => this.pt(x, y));
		const xs = pts.map((p) => p[0]);
		const ys = pts.map((p) => p[1]);
		this.fill(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), v, (x, y) => {
			let inside = false;
			for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
				const [xi, yi] = pts[i];
				const [xj, yj] = pts[j];
				if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
			}
			return inside;
		});
	}

	/** Per-sample fill over a world box: `f(x, y)` gets pre-transform units and returns a value, or < 0 to keep the sample. */
	shade(x0: number, y0: number, x1: number, y1: number, f: (x: number, y: number) => number) {
		const [ax, ay] = this.pt(x0, y0);
		const [bx, by] = this.pt(x1, y1);
		const ky = this.sy / ASPECT;
		const i0 = Math.max(0, Math.floor(Math.min(ax, bx) * this.sx));
		const i1 = Math.min(this.w - 1, Math.ceil(Math.max(ax, bx) * this.sx));
		const j0 = Math.max(0, Math.floor(Math.min(ay, by) * ky));
		const j1 = Math.min(this.h - 1, Math.ceil(Math.max(ay, by) * ky));
		for (let j = j0; j <= j1; j++) {
			const y = ((j + 0.5) / ky - this.oy) / this.k;
			for (let i = i0; i <= i1; i++) {
				const v = f(((i + 0.5) / this.sx - this.ox) / this.k, y);
				if (v >= 0) this.buf[j * this.w + i] = v;
			}
		}
	}

	/** Text in a 3×5 pixel font (digits, ":", ".", "%", "R", "I", "P", "Z", "~", "*", "+"); px = pixel size in world units. */
	text(s: string, x: number, y: number, px: number, v: number) {
		let cx = x;
		for (const ch of s) {
			const g = GLYPHS[ch];
			if (g) {
				for (let r = 0; r < 5; r++) for (let c = 0; c < 3; c++) if (g[r][c] === "1") this.rect(cx + c * px, y + r * px, cx + (c + 1) * px, y + (r + 1) * px, v);
			}
			cx += 4 * px;
		}
	}

	/** Width of text() output in world units. */
	static textWidth(s: string, px: number): number {
		return Math.max(0, s.length * 4 - 1) * px;
	}

	/** A copy of the samples, to see later which cells a layer changed. */
	snapshot(): Float32Array {
		return this.buf.slice();
	}

	/** Per cell: did any sample differ between snapshots `a` and `b` (`b` = now when left out)? */
	changed(a: Float32Array, b: Float32Array = this.buf): boolean[] {
		const out: boolean[] = new Array(this.cols * this.rows).fill(false);
		for (let j = 0; j < this.h; j++) {
			const row = Math.floor(j / this.sy) * this.cols;
			for (let i = 0; i < this.w; i++) {
				const k = j * this.w + i;
				if (a[k] !== b[k]) out[row + Math.floor(i / this.sx)] = true;
			}
		}
		return out;
	}

	/** Per sample: 1 where `a` and `b` (`b` = now when left out) differ. */
	changedSamples(a: Float32Array, b: Float32Array = this.buf): Uint8Array {
		const out = new Uint8Array(this.buf.length);
		for (let k = 0; k < out.length; k++) if (a[k] !== b[k]) out[k] = 1;
		return out;
	}

	/** The characters with `labels` stamped on top. */
	asciiWith(labels: Label[]): string {
		const rows = this.toString().split("\n");
		for (const l of labels) {
			const line = rows[l.row];
			if (line) rows[l.row] = line.slice(0, l.col) + l.text + line.slice(l.col + l.text.length);
		}
		return rows.join("\n");
	}

	/** The samples for the pixel-art look. */
	pixelsWith(labels: Label[], layer?: Uint8Array): PixelFrame {
		return { w: this.w, h: this.h, v: this.buf.slice(), layer, labels, cols: this.cols, rows: this.rows };
	}

	toString(): string {
		const out: string[] = [];
		const n = this.sx * this.sy;
		for (let row = 0; row < this.rows; row++) {
			let line = "";
			for (let col = 0; col < this.cols; col++) {
				let sum = 0;
				for (let j = 0; j < this.sy; j++) {
					const base = (row * this.sy + j) * this.w + col * this.sx;
					for (let i = 0; i < this.sx; i++) sum += this.buf[base + i];
				}
				const v = sum / n;
				line += RAMP[Math.min(RAMP.length - 1, Math.floor(v * RAMP.length))];
			}
			out.push(line);
		}
		return out.join("\n");
	}
}

const GLYPHS: Record<string, string[]> = {
	"0": ["111", "101", "101", "101", "111"],
	"1": ["010", "110", "010", "010", "111"],
	"2": ["111", "001", "111", "100", "111"],
	"3": ["111", "001", "111", "001", "111"],
	"4": ["101", "101", "111", "001", "001"],
	"5": ["111", "100", "111", "001", "111"],
	"6": ["111", "100", "111", "101", "111"],
	"7": ["111", "001", "010", "010", "010"],
	"8": ["111", "101", "111", "101", "111"],
	"9": ["111", "101", "111", "001", "111"],
	":": ["000", "010", "000", "010", "000"],
	".": ["000", "000", "000", "000", "010"],
	"%": ["101", "001", "010", "100", "101"],
	R: ["110", "101", "110", "101", "101"],
	I: ["111", "010", "010", "010", "111"],
	P: ["110", "101", "110", "100", "100"],
	Z: ["111", "001", "010", "100", "111"],
	"~": ["000", "000", "011", "110", "000"],
	"*": ["000", "101", "010", "101", "000"],
	"+": ["000", "010", "111", "010", "000"],
};
