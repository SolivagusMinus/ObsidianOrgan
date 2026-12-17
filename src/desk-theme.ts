// "ASCII desktop" look for the whole of Obsidian: black, greys and a
// monospace font (CSS in styles.css under body.fh-desk), plus a field of
// dim "." and ":" over the window with soft lighter patches drifting
// slowly, like an ASCII wallpaper. The field sits on top with
// `mix-blend-mode: lighten`, so it only shows on dark areas (text, buttons
// and pictures stay as they are) and never catches the mouse. Text columns
// of open notes are left clean so reading isn't disturbed.

export interface DeskOptions {
	/** Brightness of the dot field, 0..100 (0 = no field). */
	dots: number;
	animate: boolean;
	/** Dots light up around the mouse. */
	mouse: boolean;
	/** Keep the dots off the text of open notes. */
	clearText: boolean;
	mono: boolean;
}

/** Cell size of the field, CSS px (a character of a terminal font). */
const CW = 10;
const CH = 22;
const FPS = 8;
const MOUSE_R = 140;

/** Brightness levels: glyph (1 = ".", 2 = ":") and grey 0..1 at full strength. */
const LEVELS: [number, number][] = [
	[1, 0.2],
	[1, 0.32],
	[2, 0.45],
	[2, 0.66],
];

function hash(x: number, y: number): number {
	let h = (x * 374761393 + y * 668265263) | 0;
	h = Math.imul(h ^ (h >>> 13), 1274126177);
	return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

/** Smooth value noise, 0..1. */
function vnoise(x: number, y: number): number {
	const xi = Math.floor(x);
	const yi = Math.floor(y);
	const fx = x - xi;
	const fy = y - yi;
	const sx = fx * fx * (3 - 2 * fx);
	const sy = fy * fy * (3 - 2 * fy);
	const a = hash(xi, yi);
	const b = hash(xi + 1, yi);
	const c = hash(xi, yi + 1);
	const d = hash(xi + 1, yi + 1);
	return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

/** Field brightness at cell (x, y), time t (seconds): about 0..1. */
export function deskField(x: number, y: number, t: number): number {
	const n = 0.62 * vnoise(x / 15 + t * 0.018, y / 6.5 - t * 0.009) + 0.38 * vnoise(x / 5.5 - t * 0.03, y / 2.6 + t * 0.014);
	// Stretch the middle so there are both black gaps and bright patches.
	return Math.max(0, Math.min(1, (n - 0.5) * 1.7 + 0.5));
}

/** Level index (0..LEVELS-1) for a brightness, or -1 for no dot. */
export function deskLevel(b: number): number {
	if (b < 0.3) return -1;
	if (b < 0.5) return 0;
	if (b < 0.63) return 1;
	if (b < 0.75) return 2;
	return 3;
}

/** Elements whose text the dots stay away from. */
const CLEAR = [
	".workspace-leaf-content .cm-content",
	".workspace-leaf-content .markdown-preview-sizer",
	".tree-item-self",
	".workspace-tab-header-inner",
	".view-header-title-container",
	".status-bar-item",
	".modal",
	".menu",
	".popover",
	".prompt",
	".suggestion-container",
	".notice",
].join(", ");

export class AsciiDesk {
	private canvas: HTMLCanvasElement | null = null;
	private opts: DeskOptions | null = null;
	private raf = 0;
	private last = 0;
	private mx = -1e4;
	private my = -1e4;
	private t0 = performance.now();
	private dirty = true;
	private readonly onResize = () => this.resize();
	private readonly onMouse = (e: MouseEvent) => {
		this.mx = e.clientX;
		this.my = e.clientY;
		if (this.opts?.mouse) this.dirty = true;
	};
	private readonly onLeave = () => {
		this.mx = this.my = -1e4;
		this.dirty = true;
	};
	private readonly onVisible = () => {
		if (!document.hidden) this.loop();
	};

	/** Turns the look on/off and applies the options; `motion` = animations allowed. */
	apply(on: boolean, opts: DeskOptions, motion: boolean) {
		document.body.toggleClass("fh-desk", on);
		document.body.toggleClass("fh-desk-mono", on && opts.mono);
		if (!on || opts.dots <= 0) {
			this.stopField();
			return;
		}
		this.opts = { ...opts, animate: opts.animate && motion };
		if (!this.canvas) this.startField();
		this.dirty = true;
		this.loop();
	}

	stop() {
		this.stopField();
		document.body.removeClass("fh-desk");
		document.body.removeClass("fh-desk-mono");
	}

	private startField() {
		const c = document.body.createEl("canvas", { cls: "fh-desk-field", attr: { "aria-hidden": "true" } });
		this.canvas = c;
		this.resize();
		window.addEventListener("resize", this.onResize);
		document.addEventListener("mousemove", this.onMouse, { passive: true });
		document.documentElement.addEventListener("mouseleave", this.onLeave);
		document.addEventListener("visibilitychange", this.onVisible);
	}

	private stopField() {
		if (!this.canvas) return;
		cancelAnimationFrame(this.raf);
		this.raf = 0;
		this.canvas?.remove();
		this.canvas = null;
		this.opts = null;
		window.removeEventListener("resize", this.onResize);
		document.removeEventListener("mousemove", this.onMouse);
		document.documentElement.removeEventListener("mouseleave", this.onLeave);
		document.removeEventListener("visibilitychange", this.onVisible);
	}

	private resize() {
		const c = this.canvas;
		if (!c) return;
		const dpr = window.devicePixelRatio || 1;
		c.width = Math.round(window.innerWidth * dpr);
		c.height = Math.round(window.innerHeight * dpr);
		this.dirty = true;
		this.loop();
	}

	private loop() {
		if (this.raf || !this.canvas) return;
		this.raf = requestAnimationFrame((now) => {
			this.raf = 0;
			if (!this.canvas || !this.opts || document.hidden) return;
			// A still field is still redrawn twice a second: menus, windows and notes move over it.
			const due = now - this.last >= (this.opts.animate ? 1000 / FPS : this.dirty ? 1000 / FPS : 500);
			if (due) {
				this.last = now;
				this.dirty = false;
				this.draw((now - this.t0) / 1000);
			}
			this.loop();
		});
	}

	/** Cells (cols × rows) under text — note columns, file names, tabs, windows — kept free of dots. */
	private clearMask(cols: number, rows: number): Uint8Array | null {
		if (!this.opts?.clearText) return null;
		const mask = new Uint8Array(cols * rows);
		document.querySelectorAll(CLEAR).forEach((el) => {
			const r = el.getBoundingClientRect();
			if (r.width <= 0 || r.height <= 0 || r.bottom < 0 || r.top > window.innerHeight) return;
			const i0 = Math.max(0, Math.floor((r.left - 4) / CW));
			const i1 = Math.min(cols - 1, Math.floor((r.right + 4) / CW));
			const j0 = Math.max(0, Math.floor((r.top - 4) / CH));
			const j1 = Math.min(rows - 1, Math.floor((r.bottom + 4) / CH));
			for (let j = j0; j <= j1; j++) mask.fill(1, j * cols + i0, j * cols + i1 + 1);
		});
		return mask;
	}

	private draw(t: number) {
		const c = this.canvas!;
		const o = this.opts!;
		const ctx = c.getContext("2d");
		if (!ctx) return;
		const dpr = c.width / Math.max(1, window.innerWidth);
		ctx.setTransform(1, 0, 0, 1, 0, 0);
		ctx.clearRect(0, 0, c.width, c.height);
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		const cols = Math.ceil(window.innerWidth / CW);
		const rows = Math.ceil(window.innerHeight / CH);
		const clear = this.clearMask(cols, rows);
		const k = Math.max(0, Math.min(100, o.dots)) / 100;
		const s = Math.max(1, Math.round(1.6 * dpr)) / dpr; // a dot, whole device pixels
		const paths = LEVELS.map(() => new Path2D());
		const tt = o.animate ? t : 0;
		for (let j = 0; j < rows; j++) {
			const y = j * CH;
			for (let i = 0; i < cols; i++) {
				const x = i * CW;
				const cx = x + CW / 2;
				const cy = y + CH / 2;
				if (clear?.[j * cols + i]) continue;
				let b = deskField(i, j, tt);
				if (o.mouse) {
					const d = Math.hypot(cx - this.mx, cy - this.my);
					if (d < MOUSE_R) b += 0.3 * (1 - d / MOUSE_R) ** 2;
				}
				const lv = deskLevel(b);
				if (lv < 0) continue;
				const p = paths[lv];
				const px = Math.round((cx - s / 2) * dpr) / dpr;
				if (LEVELS[lv][0] === 2) p.rect(px, Math.round((y + CH * 0.36) * dpr) / dpr, s, s);
				p.rect(px, Math.round((y + CH * 0.62) * dpr) / dpr, s, s);
			}
		}
		LEVELS.forEach(([, g], lv) => {
			const v = Math.round(255 * g * k);
			ctx.fillStyle = `rgb(${v},${v},${v})`;
			ctx.fill(paths[lv]);
		});
	}
}
