// "2.5D" for the raster scenes: shapes are lit like solids by one light from
// the upper left and in front, so ink density follows the surface — bright
// on the lit side, thin on the far side. Draw back to front.

import { Pt, Raster } from "./raster";

const LEN = Math.hypot(-0.42, -0.5, 0.76);
const L = [-0.42 / LEN, -0.5 / LEN, 0.76 / LEN];
// Half vector between the light and the viewer (0, 0, 1), for highlights.
const HL = Math.hypot(L[0], L[1], L[2] + 1);
const H = [L[0] / HL, L[1] / HL, (L[2] + 1) / HL];

/** How a solid reflects: `v` = ink on the lit side, `amb` = share kept in shadow, `spec` = gloss. */
export interface Mat {
	v: number;
	amb?: number;
	spec?: number;
	/** Thin dark rim (world units) so overlapping parts stay apart. */
	rim?: number;
}

/**
 * Light comes in a few clean bands (like toon shading): smooth gradients turn
 * into noisy characters at this size, bands read as solid lit and shaded areas.
 */
export function band(v: number): number {
	v = Math.max(0, Math.min(1, v));
	return Math.round(v * 5) / 5 - 0.02;
}

/** Ink for a surface normal. */
export function lit(nx: number, ny: number, nz: number, m: Mat): number {
	const d = Math.max(0, nx * L[0] + ny * L[1] + nz * L[2]);
	const amb = m.amb ?? 0.4;
	let v = m.v * (amb + (1 - amb) * d);
	if (m.spec) v += Math.pow(Math.max(0, nx * H[0] + ny * H[1] + nz * H[2]), 18) * m.spec;
	return band(v);
}

/** A lit ellipsoid, optionally turned by `ang` (radians). */
export function ball(r: Raster, cx: number, cy: number, rx: number, ry: number, m: Mat, ang = 0, grow = 0) {
	rx += grow;
	ry += grow;
	const R = Math.max(rx, ry);
	const c = Math.cos(ang);
	const s = Math.sin(ang);
	const rim = m.rim ? m.rim / Math.min(rx, ry) : 0;
	r.shade(cx - R, cy - R, cx + R, cy + R, (x, y) => {
		const dx = x - cx;
		const dy = y - cy;
		const u = (dx * c + dy * s) / rx;
		const w = (-dx * s + dy * c) / ry;
		const q = u * u + w * w;
		if (q > 1) return -1;
		if (grow) return 0;
		if (rim && Math.sqrt(q) > 1 - rim) return 0.03;
		const nz = Math.sqrt(1 - q);
		// Back to screen space; flattening by rx/ry tilts the normal like a real ellipsoid.
		const ax = u / rx;
		const ay = w / ry;
		let nx = ax * c - ay * s;
		let ny = ax * s + ay * c;
		const nzz = nz / Math.min(rx, ry);
		const n = Math.hypot(nx, ny, nzz) || 1;
		nx /= n;
		ny /= n;
		return lit(nx, ny, nzz / n, m);
	});
}

/** A lit tapered tube from a (radius ra) to b (radius rb), round at both ends. */
export function tube(r: Raster, a: Pt, b: Pt, ra: number, rb: number, m: Mat, grow = 0) {
	ra += grow;
	rb += grow;
	const R = Math.max(ra, rb);
	const dx = b[0] - a[0];
	const dy = b[1] - a[1];
	const len2 = dx * dx + dy * dy || 1e-9;
	const rimK = m.rim ?? 0;
	r.shade(Math.min(a[0], b[0]) - R, Math.min(a[1], b[1]) - R, Math.max(a[0], b[0]) + R, Math.max(a[1], b[1]) + R, (x, y) => {
		const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / len2));
		const rad = ra + (rb - ra) * t;
		const ox = x - (a[0] + dx * t);
		const oy = y - (a[1] + dy * t);
		const d = Math.hypot(ox, oy);
		if (d > rad) return -1;
		if (grow) return 0;
		if (rimK && d > rad - rimK) return 0.03;
		const nx = ox / rad;
		const ny = oy / rad;
		return lit(nx, ny, Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny)), m);
	});
}

/** A chain of tubes through `pts` with a radius per point. */
export function limb(r: Raster, pts: Pt[], radii: number[], m: Mat) {
	for (let i = 1; i < pts.length; i++) tube(r, pts[i - 1], pts[i], radii[i - 1], radii[i], m);
}

/** A flat lit panel (wing membrane, stone face): polygon, normal, optional ripple 0..1 per sample. */
export function panel(r: Raster, pts: Pt[], n: [number, number, number], m: Mat, ripple?: (x: number, y: number) => number) {
	const xs = pts.map((p) => p[0]);
	const ys = pts.map((p) => p[1]);
	const len = Math.hypot(n[0], n[1], n[2]) || 1;
	const base = lit(n[0] / len, n[1] / len, n[2] / len, m);
	r.shade(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), (x, y) => {
		let inside = false;
		for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
			const [xi, yi] = pts[i];
			const [xj, yj] = pts[j];
			if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
		}
		if (!inside) return -1;
		return ripple ? band(base * (0.55 + 0.45 * ripple(x, y))) : base;
	});
}

/** A soft contact shadow on the ground: clears ink under a solid. */
export function shadow(r: Raster, cx: number, cy: number, rx: number, ry: number) {
	r.ellipse(cx, cy, rx, ry, 0);
	r.ellipse(cx - rx * 0.15, cy, rx * 0.7, ry * 0.6, 0);
}

/**
 * A figure made of solids, drawn in two passes: first every part a little
 * fatter in black (an outline around the whole figure), then the lit parts.
 * Keeps a creature apart from its wings and the backdrop.
 */
export class Figure {
	private parts: ((grow: number) => void)[] = [];
	constructor(private r: Raster, private outline = 0.5) {}

	ball(cx: number, cy: number, rx: number, ry: number, m: Mat, ang = 0): this {
		this.parts.push((g) => ball(this.r, cx, cy, rx, ry, m, ang, g));
		return this;
	}

	tube(a: Pt, b: Pt, ra: number, rb: number, m: Mat): this {
		this.parts.push((g) => tube(this.r, a, b, ra, rb, m, g));
		return this;
	}

	limb(pts: Pt[], radii: number[], m: Mat): this {
		for (let i = 1; i < pts.length; i++) this.tube(pts[i - 1], pts[i], radii[i - 1], radii[i], m);
		return this;
	}

	/** Anything else drawn in the lit pass only (creases, eyes). */
	then(fn: () => void): this {
		this.parts.push((g) => {
			if (!g) fn();
		});
		return this;
	}

	draw() {
		if (this.outline) for (const p of this.parts) p(this.outline);
		for (const p of this.parts) p(0);
		this.parts = [];
	}
}
