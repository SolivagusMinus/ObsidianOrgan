// Pixel mercury: every cell of a grid (the activity heatmap) is a tiny
// pixel-art bead of liquid metal, 8×8 pixels drawn on its own canvas and
// scaled up without smoothing. The beads lie in one pool: drops fall into it
// (now and then into a random cell, into today's cell, under the pointer),
// their rings spread and cross, and the waves tilt the beads so the glint
// runs from bead to bead. Shading comes in a few palette steps, like hand-
// made pixel art; empty days are rose-silver, workout days warm metal.
// A day with more than three exercises is grey steel with an eye in it that
// blinks and looks where the last drop fell (CSS gives it a grey glow).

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
/** Grey steel for the eye days. */
const STEEL = ["#141416", "#2a2a2e", "#47474d", "#6c6c73", "#96969d", "#c4c4ca", "#f2f2f5"].map(rgb);
/** The eye: lids/outline, white, iris, pupil, glint. */
const EYE: Record<string, number[]> = { o: rgb("#0b0b0c"), w: rgb("#e6e6ea"), i: rgb("#8a8a93"), p: rgb("#050505"), h: rgb("#ffffff") };

/** More than three different exercises that day. */
export function eyeDay(names: string[]): boolean {
	return new Set(names.map((n) => n.trim().toLowerCase())).size > 3;
}

/**
 * The eye's pixel at (i, j) of an 8×8 bead, or "" for the bead itself:
 * an almond outline, the white, a 2×3 iris shifted by `look` (-1..1), a
 * pupil and a glint; `shut` = mid-blink (just the lid line).
 */
export function eyePixel(i: number, j: number, look: number, shut: boolean): string {
	if (j < 2 || j > 6) return "";
	const half = j === 4 ? 3.5 : j === 2 || j === 6 ? 1.5 : 2.5; // half-width of the outline at this row
	const d = Math.abs(i + 0.5 - 4);
	if (d > half + 0.01) return "";
	if (shut) return j === 4 ? "o" : ""; // the lid: one dark line, the bead shows above and below
	if (j === 2 || j === 6 || d > half - 1) return "o";
	const c0 = 3 + look;
	if (i === c0 || i === c0 + 1) {
		if (j === 4) return "p";
		if (j === 3 && i === c0 + 1) return "h";
		return "i";
	}
	return "w";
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
			const canvas = document.createElement("canvas");
			canvas.width = N;
			canvas.height = N;
			canvas.className = "fh-mercury-px";
			cell.appendChild(canvas);
			cell.addEventListener("pointerenter", () => drop(x, y, 0.7));
			const level = Number(/fh-act-(\d)/.exec(cell.className)?.[1] ?? 0);
			const eye = cell.classList.contains("is-eye");
			const ctx = canvas.getContext("2d");
			return { ctx, img: ctx?.createImageData(N, N), pal: eye ? STEEL : PALETTES[Math.min(4, level)], mask: beadMask(x, y), last: "", eye, look: 0, blinkAt: 1 + Math.random() * 4 };
		}),
	);

	const draw = (t: number) => {
		beads.forEach((col, x) =>
			col.forEach((b, y) => {
				if (!b.ctx || !b.img) return;
				const d = b.img.data;
				let key = "";
				let shut = false;
				if (b.eye) {
					// Look toward the newest drop; blink now and then.
					const last = drops[drops.length - 1];
					if (last && t - last.at < 3) {
						const dx = last.x - (x + 0.5);
						b.look = Math.abs(dx) < 0.6 ? 0 : dx > 0 ? 1 : -1;
					} else if (t - (last?.at ?? -9) > 4) b.look = 0;
					if (t > b.blinkAt + 0.18) b.blinkAt = t + 2 + Math.random() * 5;
					shut = t > b.blinkAt;
					key = `${b.look}${shut ? 1 : 0}`;
				}
				for (let j = 0, k = 0; j < N; j++)
					for (let i = 0; i < N; i++, k++) {
						const e = b.eye ? eyePixel(i, j, b.look, shut) : "";
						if (e) {
							const c = EYE[e];
							d[k * 4] = c[0];
							d[k * 4 + 1] = c[1];
							d[k * 4 + 2] = c[2];
							d[k * 4 + 3] = 255;
							key += e;
							continue;
						}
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

/** A still eye bead in a cell, for when the ripple is off. */
export function stillEye(cell: HTMLElement) {
	const canvas = document.createElement("canvas");
	canvas.width = N;
	canvas.height = N;
	canvas.className = "fh-mercury-px fh-eye-px";
	const ctx = canvas.getContext("2d");
	if (!ctx) return;
	const img = ctx.createImageData(N, N);
	const mask = beadMask(0, 0);
	for (let j = 0, k = 0; j < N; j++)
		for (let i = 0; i < N; i++, k++) {
			const e = eyePixel(i, j, 0, false);
			if (!e && !mask[k]) continue;
			const c = e ? EYE[e] : STEEL[shadeIndex(0, 0, (i + 0.5) / N - 0.5, (j + 0.5) / N - 0.5, 0, [])];
			img.data.set([c[0], c[1], c[2], 255], k * 4);
		}
	ctx.putImageData(img, 0, 0);
	cell.appendChild(canvas);
}
