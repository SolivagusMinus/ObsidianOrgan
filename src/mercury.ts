// Pixel mercury: a grid of cells (the activity heatmap) becomes a pool of
// liquid metal. Drops fall into it — now and then into a random cell, into
// today's cell, under the pointer — and their rings spread, cross and fade.
// Each cell is one pixel: its shade comes from the slope of the surface
// (light from the upper left) plus a glint, in a few steps, so the ripple
// stays crisp and pixel-like. Cells keep their own colour; the shade only
// mixes white (glint) or black (trough) into it through `--fh-m`.

/** Shades a cell can take (pixel steps). */
const STEPS = 7;
/** Frames per second: low on purpose, it's a pixel animation. */
const FPS = 14;

interface Drop {
	x: number;
	y: number;
	at: number;
	/** Height of the first ring. */
	amp: number;
}

/** Surface height at a cell: drops' rings plus a slow ambient swell. Exported for tests. */
export function surface(x: number, y: number, t: number, drops: Drop[]): number {
	let h = 0.12 * Math.sin(x * 0.9 + t * 1.3) * Math.sin(y * 1.1 - t * 0.9) + 0.06 * Math.sin((x + y) * 0.7 - t * 2.1);
	for (const d of drops) {
		const age = t - d.at;
		if (age < 0) continue;
		const r = Math.hypot(x - d.x, y - d.y);
		const front = age * 4.2; // cells per second
		const behind = front - r;
		if (behind < -0.8) continue; // the ring hasn't come yet
		// A few rings trailing behind the front, fading with age and distance.
		const env = Math.exp(-age * 0.9) * Math.exp(-Math.max(0, behind) * 0.35) / (1 + r * 0.25);
		h += d.amp * env * Math.cos(behind * 2.1);
	}
	return h;
}

/** Shade -1..1 (trough..glint) of a cell from the slope around it. */
export function shadeAt(x: number, y: number, t: number, drops: Drop[]): number {
	const e = 0.5;
	const dx = surface(x + e, y, t, drops) - surface(x - e, y, t, drops);
	const dy = surface(x, y + e, t, drops) - surface(x, y - e, t, drops);
	// Light from the upper left: surfaces tilted toward it glint.
	const s = (-dx - dy) * 1.6 + surface(x, y, t, drops) * 0.4;
	const q = Math.max(-1, Math.min(1, s));
	return Math.round(q * ((STEPS - 1) / 2)) / ((STEPS - 1) / 2);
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
	let nextRain = 0.4;
	let nextToday = 1.2;
	let stopped = false;
	const shown = cells.map((c) => c.map(() => NaN));
	grid.addClass("fh-mercury");

	const drop = (x: number, y: number, amp = 1) => {
		drops.push({ x, y, at: now(), amp });
		if (drops.length > 12) drops.shift();
	};
	cells.forEach((col, x) =>
		col.forEach((cell, y) => {
			cell.addEventListener("pointerenter", () => drop(x, y, 0.7));
		}),
	);

	const frame = () => {
		if (stopped) return;
		if (!grid.isConnected) return stop();
		raf = requestAnimationFrame(frame);
		const t = now();
		if (t - last < 1 / FPS || document.hidden) return;
		last = t;
		if (t > nextRain) {
			drop(Math.random() * cells.length, Math.random() * (cells[0]?.length ?? 7), 0.6 + Math.random() * 0.5);
			nextRain = t + 1.2 + Math.random() * 2.2;
		}
		if (origin && t > nextToday) {
			drop(origin[0], origin[1], 1);
			nextToday = t + 5 + Math.random() * 3;
		}
		while (drops.length && t - drops[0].at > 6) drops.shift();
		cells.forEach((col, x) =>
			col.forEach((cell, y) => {
				const m = shadeAt(x, y, t, drops);
				if (m === shown[x][y]) return;
				shown[x][y] = m;
				cell.style.setProperty("--fh-m", m.toFixed(2));
			}),
		);
	};
	const stop = () => {
		stopped = true;
		cancelAnimationFrame(raf);
		grid.removeClass("fh-mercury");
	};
	raf = requestAnimationFrame(frame);
	return stop;
}
