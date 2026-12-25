// Pixel mercury: every cell of a grid (the activity heatmap) is a tiny
// pixel-art bead of liquid metal, 8×8 pixels drawn on its own canvas and
// scaled up without smoothing. The beads lie in one pool: drops fall into it
// (now and then into a random cell, into today's cell, under the pointer),
// their rings spread and cross, and the waves tilt the beads so the glint
// runs from bead to bead. Shading comes in a few palette steps, like hand-
// made pixel art; empty days are rose-silver, workout days warm metal.
// A day with more than three exercises burns with grey fire: a dark steel
// bead with pixel flames licking up out of it, past the top of the cell.

/** Pixels per cell side. */
const N = 8;
/** Frames per second: low on purpose, it's a pixel animation. */
const FPS = 12;

export interface Drop {
	x: number;
	y: number;
	at: number;
	/** Height of the first ring. */
	amp: number;
}

/** Surface height at a point (cell units): drops' rings plus a slow ambient swell. */
export function surface(x: number, y: number, t: number, drops: Drop[]): number {
	let h = 0.1 * Math.sin(x * 0.9 + t * 1.3) * Math.sin(y * 1.1 - t * 0.9) + 0.05 * Math.sin((x + y) * 0.7 - t * 2.1);
	for (const d of drops) {
		const age = t - d.at;
		if (age < 0) continue;
		const r = Math.hypot(x - d.x, y - d.y);
		const behind = age * 4 - r; // the front runs 4 cells a second
		if (behind < -0.8) continue; // the ring hasn't come yet
		const env = (Math.exp(-age * 0.85) * Math.exp(-Math.max(0, behind) * 0.35)) / (1 + r * 0.25);
		h += d.amp * env * Math.cos(behind * 2.1);
	}
	return h;
}

// Palettes, dark → light: rose-silver mercury (empty days) and warm metal (workouts).
const SILVER = ["#1f1a19", "#3a302e", "#5e4f4c", "#8a7470", "#b99c95", "#e9c6bb", "#fff0ea"];
const FIRE = ["#2a1407", "#56290f", "#8c4718", "#c66c27", "#e99a4f", "#fcc88c", "#fff2dc"];
const STEPS = SILVER.length;
const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const MIX = [0, 0.4, 0.62, 0.82, 1];
/** Palette per heat level 0..4 (silver blended toward warm metal). */
const PALETTES = MIX.map((k) => SILVER.map((s, i) => rgb(s).map((c, j) => Math.round(c + (rgb(FIRE[i])[j] - c) * k))));
/** Dark steel under the grey fire. */
const STEEL = ["#0f0f11", "#1d1d21", "#2f2f35", "#45454c", "#5f5f67", "#7d7d86", "#a2a2ab"].map(rgb);
/** Grey fire, from the smoky edge to the white core. */
const ASH = ["#3c3c42", "#64646b", "#909098", "#bcbcc4", "#e4e4ea", "#ffffff"].map(rgb);
/** Height of a burning cell's canvas: the flames rise above the cell. */
export const FIRE_H = 12;

/** More than three different exercises that day: the day burns. */
export function fireDay(names: string[]): boolean {
	return new Set(names.map((n) => n.trim().toLowerCase())).size > 3;
}

/**
 * Grey flame at pixel (i, j) of an 8×FIRE_H canvas (j down) at time t:
 * a palette step of ASH, or -1 where there is no flame. Tall and white in
 * the middle, low at the sides, swaying and licking.
 */
export function flamePixel(i: number, j: number, t: number, seed = 0): number {
	const yb = FIRE_H - 2 - j; // rows above the flame's base (the bead's lower half)
	if (yb < 0) return -1;
	const sway = Math.sin(yb * 0.75 - t * 6.5 + seed) * 0.55 * Math.min(1, yb / 6);
	const env = 1 - Math.abs(i + 0.5 + sway - N / 2) / 4.6;
	if (env <= 0) return -1;
	// Tongues: tall in the middle, licking up and down, ragged tips.
	const lick = 0.8 + 0.24 * Math.sin(t * 6.1 + seed + i * 1.9) * Math.cos(t * 2.7 + i * 0.7);
	const tongue = 0.78 + 0.22 * Math.cos(i * 2.6 - t * 8 + seed); // side tongues rise and fall
	const H = (1.5 + 9.5 * env ** 1.3) * lick * tongue + rnd(i, Math.floor(t * FPS), seed) * 1.3;
	if (yb > H) return -1;
	// Depth inside the flame: from the tip down and from the sides in.
	const d = Math.min(H - yb, env * 4.4);
	return d < 0.8 ? 0 : d < 1.5 ? 1 : d < 2.2 ? 2 : d < 2.9 ? 3 : d < 3.5 ? 4 : 5;
}

/** One frame of a burning cell into `data` (8×FIRE_H RGBA): the bead at the bottom, flames over it. */
function paintFire(data: Uint8ClampedArray, mask: boolean[], bead: (i: number, j: number) => number, t: number, seed: number) {
	const top = FIRE_H - N;
	for (let j = 0, k = 0; j < FIRE_H; j++)
		for (let i = 0; i < N; i++, k++) {
			const f = flamePixel(i, j, t, seed);
			const inBead = j >= top && mask[(j - top) * N + i];
			const c = f >= 0 ? ASH[f] : inBead ? STEEL[bead(i, j - top)] : null;
			if (!c) {
				data[k * 4 + 3] = 0;
				continue;
			}
			data[k * 4] = c[0];
			data[k * 4 + 1] = c[1];
			data[k * 4 + 2] = c[2];
			data[k * 4 + 3] = 255;
		}
}

const len = (v: number[]) => Math.hypot(v[0], v[1], v[2]);
const LIGHT = [-0.5, -0.62, 0.6].map((c, _, a) => c / len(a));
const HALF = [LIGHT[0], LIGHT[1], LIGHT[2] + 1].map((c, _, a) => c / len(a));

/** A pixel's palette step (0..STEPS-1) for a bead at cell (x, y); u, v ∈ -0.5..0.5 inside the cell. */
export function shadeIndex(x: number, y: number, u: number, v: number, t: number, drops: Drop[]): number {
	const e = 0.2;
	const X = x + 0.5 + u;
	const Y = y + 0.5 + v;
	const dx = (surface(X + e, Y, t, drops) - surface(X - e, Y, t, drops)) / (2 * e);
	const dy = (surface(X, Y + e, t, drops) - surface(X, Y - e, t, drops)) / (2 * e);
	// A domed bead, tilted by the waves.
	const n = [u * 2.1 + dx * 0.9, v * 2.1 + dy * 0.9, 1];
	const l = len(n);
	const diff = Math.max(0, (n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]) / l);
	const spec = Math.pow(Math.max(0, (n[0] * HALF[0] + n[1] * HALF[1] + n[2] * HALF[2]) / l), 14);
	const val = 0.08 + 0.62 * diff + 0.55 * spec;
	return Math.max(0, Math.min(STEPS - 1, Math.round(val * (STEPS - 1))));
}

/** Small hash in 0..1 for the beads' ragged edges. */
const rnd = (a: number, b: number, c: number) => {
	const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
	return s - Math.floor(s);
};

/** Which pixels of a cell belong to its bead: a rounded square with a few nicks in the edge. */
function beadMask(cx: number, cy: number): boolean[] {
	const m: boolean[] = [];
	for (let j = 0; j < N; j++)
		for (let i = 0; i < N; i++) {
			const edge = i === 0 || j === 0 || i === N - 1 || j === N - 1;
			const corner = (i === 0 || i === N - 1) && (j === 0 || j === N - 1);
			m.push(!corner && !(edge && rnd(cx * N + i, cy * N + j, 3) < 0.18));
		}
	return m;
}

/**
 * Starts the ripple on `cells` (cells[col][row]); `origin` is today's cell.
 * Stops by itself when the grid leaves the page. Returns a stop function.
 */
export function mercuryRipple(grid: HTMLElement, cells: HTMLElement[][], origin?: [number, number]): () => void {
	const drops: Drop[] = [];
	const t0 = performance.now();
	const now = () => (performance.now() - t0) / 1000;
	let raf = 0;
	let last = -1;
	let nextRain = 0.3;
	let nextToday = 0.8;
	let stopped = false;
	grid.classList.add("fh-mercury");

	const drop = (x: number, y: number, amp = 1) => {
		drops.push({ x: x + 0.5, y: y + 0.5, at: now(), amp });
		if (drops.length > 12) drops.shift();
	};
	const beads = cells.map((col, x) =>
		col.map((cell, y) => {
			const fire = cell.classList.contains("is-fire");
			const canvas = document.createElement("canvas");
			canvas.width = N;
			canvas.height = fire ? FIRE_H : N;
			canvas.className = fire ? "fh-mercury-px fh-grey-fire" : "fh-mercury-px";
			cell.appendChild(canvas);
			cell.addEventListener("pointerenter", () => drop(x, y, 0.7));
			const level = Number(/fh-act-(\d)/.exec(cell.className)?.[1] ?? 0);
			const ctx = canvas.getContext("2d");
			return { ctx, img: ctx?.createImageData(N, canvas.height), pal: PALETTES[Math.min(4, level)], mask: beadMask(x, y), last: "", fire, seed: x * 7 + y * 3 };
		}),
	);

	const draw = (t: number) => {
		beads.forEach((col, x) =>
			col.forEach((b, y) => {
				if (!b.ctx || !b.img) return;
				const d = b.img.data;
				let key = "";
				if (b.fire) {
					const img = b.img;
					paintFire(img.data, b.mask, (i, j) => Math.max(0, shadeIndex(x, y, (i + 0.5) / N - 0.5, (j + 0.5) / N - 0.5, t, drops) - 1), t, b.seed);
					b.ctx.putImageData(img, 0, 0);
					return;
				}
				for (let j = 0, k = 0; j < N; j++)
					for (let i = 0; i < N; i++, k++) {
						if (!b.mask[k]) {
							d[k * 4 + 3] = 0;
							continue;
						}
						const s = shadeIndex(x, y, (i + 0.5) / N - 0.5, (j + 0.5) / N - 0.5, t, drops);
						key += s;
						const c = b.pal[s];
						d[k * 4] = c[0];
						d[k * 4 + 1] = c[1];
						d[k * 4 + 2] = c[2];
						d[k * 4 + 3] = 255;
					}
				if (key === b.last) return; // unchanged pixels: skip the draw
				b.last = key;
				b.ctx.putImageData(b.img, 0, 0);
			}),
		);
	};

	const frame = () => {
		if (stopped) return;
		if (!grid.isConnected) return stop();
		raf = requestAnimationFrame(frame);
		const t = now();
		if (t - last < 1 / FPS || document.hidden) return;
		last = t;
		if (t > nextRain) {
			drop(Math.floor(Math.random() * cells.length), Math.floor(Math.random() * (cells[0]?.length ?? 7)), 0.6 + Math.random() * 0.5);
			nextRain = t + 1.2 + Math.random() * 2.2;
		}
		if (origin && t > nextToday) {
			drop(origin[0], origin[1], 1);
			nextToday = t + 5 + Math.random() * 3;
		}
		while (drops.length && t - drops[0].at > 6) drops.shift();
		draw(t);
	};
	const stop = () => {
		stopped = true;
		cancelAnimationFrame(raf);
		grid.classList.remove("fh-mercury");
		for (const col of cells) for (const cell of col) cell.querySelector(".fh-mercury-px")?.remove();
	};
	draw(0);
	raf = requestAnimationFrame(frame);
	return stop;
}

/** A still burning cell, for when the ripple is off. */
export function stillFire(cell: HTMLElement) {
	const canvas = document.createElement("canvas");
	canvas.width = N;
	canvas.height = FIRE_H;
	canvas.className = "fh-mercury-px fh-grey-fire";
	const ctx = canvas.getContext("2d");
	if (!ctx) return;
	const img = ctx.createImageData(N, FIRE_H);
	paintFire(img.data, beadMask(0, 0), (i, j) => Math.max(0, shadeIndex(0, 0, (i + 0.5) / N - 0.5, (j + 0.5) / N - 0.5, 0, []) - 1), 0.7, 0);
	ctx.putImageData(img, 0, 0);
	cell.appendChild(canvas);
}
