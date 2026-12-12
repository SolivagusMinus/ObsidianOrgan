// Pixel mercury: every cell of a grid (the activity heatmap) is a hand-drawn
// 8×8 pixel-art droplet of liquid metal on its own canvas, scaled up without
// smoothing. A droplet reads at a glance: round silhouette with a dark
// outline, lit from the upper left in hard steps, a white 2×2 glint, and a
// crescent of reflected light along the lower right. Empty days are
// silver beads, workout days golden ones (warmer with more work).
// The beads lie in one pool: drops fall in (now and then at random, into
// today's cell, under the pointer), rings spread, and as a ring passes a bead
// hops up on the crest, flattens in the trough, its glint slides with the
// slope and flashes into a little cross on a high crest.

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

// Palettes: 0 outline, 1-4 body from shade to light, 5 glint rim, 6 white spec.
const SILVER = ["#141011", "#3a3132", "#5f5455", "#8e8384", "#bdb2b0", "#e9dfdc", "#ffffff"];
const GOLD = ["#221005", "#5c2b0c", "#97521a", "#d0802c", "#f2ae52", "#ffe2a3", "#fffbea"];
const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const MIX = [0, 0.5, 0.7, 0.86, 1];
/** Palette per heat level 0..4 (silver blended toward gold). */
const PALETTES = MIX.map((k) => SILVER.map((s, i) => rgb(s).map((c, j) => Math.round(c + (rgb(GOLD[i])[j] - c) * k))));

// Silhouettes, 8×8: a big bead (workout days), a small drop (empty days), and
// each flattened for the wave's trough.
const SHAPES = {
	big: ["..####..", ".######.", "########", "########", "########", "########", ".######.", "..####.."],
	bigFlat: ["........", "..####..", ".######.", "########", "########", "########", ".######.", "..####.."],
	small: ["........", "..####..", ".######.", ".######.", ".######.", ".######.", "..####..", "........"],
	smallFlat: ["........", "........", "..####..", ".######.", ".######.", ".######.", "..####..", "........"],
};

/** Wave height that makes a bead hop (crest) or flatten (trough). */
export const HOP = 0.28;
/** Crest high enough for the glint to flash into a cross. */
const FLASH = 0.5;

/**
 * A bead's pixels: palette index per pixel (row by row), -1 = empty.
 * `big` = workout day; `h` = wave height here; (gx, gy) = glint shift in pixels (-1..1).
 */
export function beadPixels(big: boolean, h: number, gx = 0, gy = 0): number[] {
	const rows = big ? (h < -HOP ? SHAPES.bigFlat : SHAPES.big) : h < -HOP ? SHAPES.smallFlat : SHAPES.small;
	const inside = (i: number, j: number) => i >= 0 && j >= 0 && i < N && j < N && rows[j][i] === "#";
	let sx = 0;
	let sy = 0;
	let n = 0;
	let top = N;
	let bottom = 0;
	for (let j = 0; j < N; j++)
		for (let i = 0; i < N; i++)
			if (inside(i, j)) {
				sx += i + 0.5;
				sy += j + 0.5;
				n++;
				top = Math.min(top, j);
				bottom = Math.max(bottom, j + 1);
			}
	const cx = sx / n;
	const cy = sy / n;
	const rx = big ? 4 : 3;
	const ry = (bottom - top) / 2;
	const out: number[] = new Array(N * N).fill(-1);
	for (let j = 0; j < N; j++)
		for (let i = 0; i < N; i++) {
			if (!inside(i, j)) continue;
			const edge = !inside(i - 1, j) || !inside(i + 1, j) || !inside(i, j - 1) || !inside(i, j + 1);
			if (edge) {
				out[j * N + i] = 0;
				continue;
			}
			const nx = (i + 0.5 - cx) / rx;
			const ny = (j + 0.5 - cy) / ry;
			// Lit from the upper left, in four hard steps.
			const d = Math.max(-1, Math.min(1, -(nx + ny) * 0.8));
			let tone = 1 + Math.round(((d + 1) / 2) * 3);
			// Reflected light: a crescent just inside the outline on the lower right.
			const rim = !inside(i + 1, j + 1) || !inside(i + 1, j) || !inside(i, j + 1);
			if (rim && nx + ny > 0.55) tone = 3;
			out[j * N + i] = tone;
		}
	// The glint: up-left of centre, moved by the slope.
	const gi = Math.round(cx - rx * 0.45 - 0.5 + gx);
	const gj = Math.round(cy - ry * 0.45 - 0.5 + gy);
	const put = (i: number, j: number, v: number) => {
		if (out[j * N + i] > 0 && i >= 0 && j >= 0 && i < N && j < N) out[j * N + i] = Math.max(out[j * N + i], v);
	};
	if (big) {
		put(gi, gj, 6);
		put(gi + 1, gj, 5);
		put(gi, gj + 1, 5);
		put(gi + 1, gj + 1, 5);
	} else {
		put(gi, gj, 6);
		put(gi + 1, gj, 5);
	}
	if (h > FLASH) {
		// A high crest: the glint flashes into a small cross.
		put(gi - 1, gj, 6);
		put(gi + 1, gj, 6);
		put(gi, gj - 1, 6);
		put(gi, gj + 1, 6);
	}
	return out;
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
			const ctx = canvas.getContext("2d");
			return { canvas, ctx, img: ctx?.createImageData(N, N), pal: PALETTES[Math.min(4, level)], big: true, last: "" };
		}),
	);

	const draw = (t: number) => {
		beads.forEach((col, x) =>
			col.forEach((b, y) => {
				if (!b.ctx || !b.img) return;
				const cx = x + 0.5;
				const cy = y + 0.5;
				const h = surface(cx, cy, t, drops);
				const e = 0.25;
				const dx = (surface(cx + e, cy, t, drops) - surface(cx - e, cy, t, drops)) / (2 * e);
				const dy = (surface(cx, cy + e, t, drops) - surface(cx, cy - e, t, drops)) / (2 * e);
				const gx = Math.max(-1, Math.min(1, Math.round(dx * 2.2)));
				const gy = Math.max(-1, Math.min(1, Math.round(dy * 2.2)));
				const hop = h > HOP;
				const key = `${gx}${gy}${hop ? 1 : h < -HOP ? -1 : 0}${h > 0.5 ? 1 : 0}`;
				if (key === b.last) return; // nothing changed: skip the draw
				b.last = key;
				const px = beadPixels(b.big, h, gx, gy);
				const d = b.img.data;
				for (let k = 0; k < px.length; k++) {
					const c = px[k] < 0 ? null : b.pal[px[k]];
					d[k * 4] = c ? c[0] : 0;
					d[k * 4 + 1] = c ? c[1] : 0;
					d[k * 4 + 2] = c ? c[2] : 0;
					d[k * 4 + 3] = c ? 255 : 0;
				}
				b.ctx.putImageData(b.img, 0, 0);
				// One sprite pixel up on the crest.
				b.canvas.style.transform = hop ? "translateY(-12.5%)" : "";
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
