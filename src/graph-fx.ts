import { Platform, View } from "obsidian";
import type FolderHubPlugin from "./main";
import { Quality, drawRay } from "./rays";
import { centroid, circlePoints, drawBoundary, elasticOut, fillOutline, moduleOutline, polarRadii, slimeClamp } from "./module-shapes";
import type { ModuleDef } from "./modules";

// ---------------------------------------------------------------------------
// Visual effects drawn on a transparent canvas laid over the graph view:
// pulses from index notes, rays down each branch, link flow, level-up bursts.
// The graph itself is never modified; we only read node positions
// (undocumented renderer fields, all feature-checked).
//
// Performance notes (the loop runs every frame, 60 fps):
//  - no PIXI calls per node: one calibration per frame maps world → screen,
//    then positions are plain arithmetic;
//  - hub/link lists are cached and rebuilt only when the graph data changes;
//  - no canvas shadowBlur (very slow); glow is additive blending + a cached sprite;
//  - frames with nothing to draw are skipped entirely;
//  - adaptive quality: if a frame takes too long, resolution and detail drop.
// ---------------------------------------------------------------------------

interface WorldTransform {
	tx: number;
	ty: number;
}

interface FxNode {
	id: string;
	x: number;
	y: number;
	circle?: { worldTransform?: WorldTransform } | null;
	getSize?: () => number;
}

interface FxLink {
	source: FxNode;
	target: FxNode;
}

interface FxRenderer {
	nodes?: FxNode[];
	links?: FxLink[];
	panX?: number;
	panY?: number;
	scale?: number;
	containerEl?: HTMLElement;
	px?: { screen?: { width: number } };
	/** PIXI container holding every node sprite; panned and zoomed as a whole. */
	hanger?: { worldTransform?: { a: number; d: number; tx: number; ty: number } };
}

/** Per-graph cached lists, rebuilt only when the graph data changes. */
interface Lists {
	nodesRef: FxNode[] | undefined;
	linksRef: FxLink[] | undefined;
	nodeCount: number;
	linkCount: number;
	hubsRef: Map<string, number>;
	hubNodes: FxNode[];
	/** depth of each entry in hubNodes */
	hubDepth: number[];
	hubLinks: FxLink[];
	hubLinkDepth: number[];
	/** Per hub / hub link: a stable fraction 0..1 that spreads pulses over time. */
	hubOffset: number[];
	hubLinkOffset: number[];
	byId: Map<string, FxNode>;
}

/** Stable 0..1 for a string (FNV-1a). */
function hashUnit(s: string): number {
	let h = 2166136261;
	for (let i = 0; i < s.length; i++) {
		h ^= s.charCodeAt(i);
		h = Math.imul(h, 16777619);
	}
	return (h >>> 0) / 4294967296;
}

/** A module's member nodes in one graph. */
interface ModEntry {
	def: ModuleDef;
	/** Parent module id (sub-modules) and depth in the module tree. */
	parent?: string;
	depth: number;
	nodes: FxNode[];
	colorFn: (a: number) => string;
}

interface ModCache {
	version: number;
	defsRef: ModuleDef[];
	defsKey: string;
	listsRef: Lists;
	entries: ModEntry[];
}

/**
 * Animated state of one module's barrier, kept across cache rebuilds: the
 * outline is stored as N radii around a centre (graph units) and blended
 * towards the target every frame, so it never jumps.
 */
interface ModState {
	cx: number;
	cy: number;
	radii: Float32Array;
	born: number;
	last: number;
}

/** Number of directions the barrier outline is sampled in. */
const MOD_RAYS = 120;

interface Layer {
	canvas: HTMLCanvasElement;
	ctx: CanvasRenderingContext2D;
	lists: Lists | null;
	mods: ModCache | null;
	modState: Map<string, ModState>;
	frame: number;
	/** Whether the canvas currently has something drawn on it. */
	dirty: boolean;
}

interface Burst {
	id: string;
	start: number;
}

const TRAVEL = 1.5; // seconds for a pulse to cross one link
const LINGER = 0.8; // seconds a ray fades out after arriving
const RING = 2.4; // seconds a ring lives

/** Limits per quality level: [low, medium, high]. */
const MAX_RAYS = [60, 180, 400];
const MAX_FLOW = [250, 700, 1500];
/**
 * Canvas resolution cap. Fixed per device: switching it with the quality
 * level made the whole overlay visibly jump in sharpness.
 */
const DPR_CAP = Platform.isMobile ? 1 : 1.5;
/** How much of the pulse interval hub pulses are spread over (0 = all at once). */
const SPREAD = 0.85;

function parseHex(hex: string): [number, number, number] {
	const h = hex.replace("#", "");
	const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h.slice(0, 6);
	const n = parseInt(full, 16);
	if (Number.isNaN(n)) return [229, 165, 10];
	return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

const easeInOut = (k: number) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);
const smooth = (k: number) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));

export class GraphFx {
	private layers = new Map<FxRenderer, Layer>();
	private raf: number | null = null;
	private t0 = performance.now();
	private bursts: Burst[] = [];

	// Adaptive quality
	// Phones start at medium detail; desktops at high. Adjusted every 1.5 s.
	private quality: Quality = Platform.isMobile ? 1 : 2;
	private costEma = 0;
	private lastQualityChange = 0;

	// FPS meter
	private lastFrame = 0;
	private fpsEma = 60;

	// Diagnostics
	private lastMapping = "";
	private lastSkip = "";
	private framesDrawn = 0;

	// Colour caches
	private colorKey = "";
	private colorFn: (a: number) => string = () => "";
	private flowStyle = "";
	private glowSprite: HTMLCanvasElement | null = null;

	constructor(private plugin: FolderHubPlugin) {}

	private get app() {
		return this.plugin.app;
	}

	/** Pulses, rays, flow and glow (animations). */
	private get effectsOn(): boolean {
		const s = this.plugin.settings;
		const anything = s.fxRing || s.fxWave || s.fxGlow || s.linkFlow !== "off" || s.fxShowFps;
		return s.fxEnabled && s.animations && !this.plugin.motionReduced() && anything;
	}

	/** Module barriers are structure, not decoration: shown even with animations off. */
	private get modulesOn(): boolean {
		const s = this.plugin.settings;
		return s.modulesEnabled && s.modules.length > 0;
	}

	get active(): boolean {
		return this.effectsOn || this.modulesOn;
	}

	start() {
		this.plugin.registerEvent(this.app.workspace.on("layout-change", () => this.sync()));
		this.plugin.register(() => this.stop());
		this.sync();
	}

	stop() {
		if (this.raf !== null) window.cancelAnimationFrame(this.raf);
		this.raf = null;
		for (const l of this.layers.values()) l.canvas.remove();
		this.layers.clear();
	}

	/** Attaches/detaches overlay canvases to open graph views. */
	sync() {
		const alive = new Set<FxRenderer>();
		if (this.active) {
			const leaves = [
				...this.app.workspace.getLeavesOfType("graph"),
				...this.app.workspace.getLeavesOfType("localgraph"),
			];
			for (const leaf of leaves) {
				const r = (leaf.view as View & { renderer?: FxRenderer }).renderer;
				const host = r?.containerEl;
				if (!r || !host) continue;
				alive.add(r);
				if (!this.layers.has(r)) {
					if (getComputedStyle(host).position === "static") host.style.position = "relative";
					const canvas = host.createEl("canvas", { cls: "fh-graph-fx" });
					const ctx = canvas.getContext("2d");
					if (!ctx) {
						canvas.remove();
						continue;
					}
					this.layers.set(r, { canvas, ctx, lists: null, mods: null, modState: new Map(), frame: 0, dirty: false });
				}
			}
		}
		for (const [r, l] of [...this.layers]) {
			if (alive.has(r)) continue;
			l.canvas.remove();
			this.layers.delete(r);
		}
		// Settings may have changed: drop caches.
		this.colorKey = "";
		for (const l of this.layers.values()) {
			l.lists = null;
			l.mods = null;
		}

		if (this.layers.size && this.raf === null) this.raf = window.requestAnimationFrame(this.loop);
		if (!this.layers.size && this.raf !== null) {
			window.cancelAnimationFrame(this.raf);
			this.raf = null;
		}
	}

	/** Human-readable report: what is on, what was found, why nothing may be drawn. */
	diagnose(): string[] {
		const s = this.plugin.settings;
		const os = !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
		const kinds = [s.fxRing && "кольцо", s.fxWave && `лучи (${s.rayStyle})`, s.fxGlow && "свечение", s.linkFlow !== "off" && `поток (${s.linkFlow === "all" ? "все связи" : "от главных"})`].filter(Boolean);
		const leaves = [...this.app.workspace.getLeavesOfType("graph"), ...this.app.workspace.getLeavesOfType("localgraph")];
		const renderers = leaves.map((l) => (l.view as View & { renderer?: FxRenderer }).renderer).filter((r): r is FxRenderer => !!r);
		const hubs = this.plugin.graphTree.hubDepths();
		const r = renderers[0];
		const nodes = r?.nodes ?? [];
		const hubCount = nodes.filter((n) => hubs.has(n.id)).length;
		const out = [
			"ObsOrg — эффекты графа:",
			`• Эффекты: ${s.fxEnabled ? "вкл" : "ВЫКЛ — Настройки → Граф: эффекты"}`,
			`• Анимации плагина: ${s.animations ? "вкл" : "ВЫКЛ — Настройки → Счётчик слов и календарь → Анимации"}`,
			`• Системное «уменьшить движение»: ${os ? (s.respectReducedMotion ? "включено и учитывается → эффекты выключены" : "включено, но игнорируется") : "нет"}`,
			`• Виды: ${kinds.length ? kinds.join(", ") : "все выключены"}`,
			`• Открыто графов: ${leaves.length}, с доступом к движку: ${renderers.length}, слоёв эффектов: ${this.layers.size}`,
			`• Узлов в графе: ${nodes.length}, главных файлов среди них: ${hubCount}` +
				(nodes.length && !hubCount ? " — кольца и лучи идут от главных файлов; создайте их или включите «Анимация связей: Все связи»" : ""),
			`• Привязка координат: ${this.lastMapping || "ещё не было кадров"}`,
			`• Нарисовано кадров: ${this.framesDrawn}, кадр ${this.costEma.toFixed(1)} мс, ${Math.round(this.fpsEma)} FPS, качество ${["низкое", "среднее", "высокое"][this.quality]}`,
		];
		if (this.lastSkip) out.push(`• Последний кадр пропущен: ${this.lastSkip}`);
		if (!leaves.length) out.push("Откройте граф и запустите проверку ещё раз.");
		else if (!renderers.length) out.push("Не удалось получить доступ к движку графа — возможно, изменился Obsidian. Напишите версию Obsidian.");
		return out;
	}

	/** Big celebratory pulse on one node (e.g. a branch levelled up). */
	burst(id: string) {
		this.bursts.push({ id, start: performance.now() });
	}

	private loop = (now: number) => {
		this.raf = window.requestAnimationFrame(this.loop);
		if (this.lastFrame) {
			const dt = now - this.lastFrame;
			if (dt > 0 && dt < 1000) this.fpsEma = this.fpsEma * 0.92 + (1000 / dt) * 0.08;
		}
		this.lastFrame = now;
		if (document.hidden) return;
		if (this.bursts.length) this.bursts = this.bursts.filter((b) => now - b.start < 2600);

		const start = performance.now();
		for (const [r, layer] of this.layers) {
			try {
				this.draw(r, layer, now);
			} catch (e) {
				console.warn("ObsOrg: graph effects failed, turning them off for this view", e);
				layer.canvas.remove();
				this.layers.delete(r);
			}
		}
		this.adapt(performance.now() - start, now);
	};

	/**
	 * Lowers detail when frames get expensive or the frame rate drops below
	 * ~50 fps (the GPU can be the bottleneck even when our code is fast),
	 * raises it again when there's clear headroom.
	 */
	private adapt(cost: number, now: number) {
		this.costEma = this.costEma * 0.9 + cost * 0.1;
		// Rarely: every change of detail is a visible step.
		if (now - this.lastQualityChange < 5000) return;
		if ((this.costEma > 6 || this.fpsEma < 50) && this.quality > 0) {
			this.quality = (this.quality - 1) as Quality;
			this.lastQualityChange = now;
		} else if (this.costEma < 2 && this.fpsEma > 57 && this.quality < 2) {
			this.quality = (this.quality + 1) as Quality;
			this.lastQualityChange = now;
		}
	}

	private colors() {
		const s = this.plugin.settings;
		const key = `${s.fxColor}|${s.linkFlowColor}`;
		if (key !== this.colorKey) {
			this.colorKey = key;
			const [r, g, b] = parseHex(s.fxColor);
			this.colorFn = (a: number) => `rgba(${r},${g},${b},${a < 0 ? 0 : a > 1 ? 1 : a.toFixed(3)})`;
			const [fr, fg, fb] = parseHex(s.linkFlowColor);
			this.flowStyle = `rgba(${fr},${fg},${fb},0.7)`;
			// Soft glow sprite, drawn once and stamped with drawImage.
			const sprite = document.createElement("canvas");
			sprite.width = sprite.height = 64;
			const sc = sprite.getContext("2d");
			if (sc) {
				const grad = sc.createRadialGradient(32, 32, 0, 32, 32, 32);
				grad.addColorStop(0, `rgba(${r},${g},${b},1)`);
				grad.addColorStop(0.4, `rgba(${r},${g},${b},0.45)`);
				grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
				sc.fillStyle = grad;
				sc.fillRect(0, 0, 64, 64);
			}
			this.glowSprite = sprite;
		}
		return this.colorFn;
	}

	private lists(layer: Layer, r: FxRenderer): Lists {
		const hubs = this.plugin.graphTree.hubDepths();
		const nodes = r.nodes;
		const links = r.links;
		const l = layer.lists;
		if (
			l &&
			l.nodesRef === nodes &&
			l.linksRef === links &&
			l.nodeCount === (nodes?.length ?? 0) &&
			l.linkCount === (links?.length ?? 0) &&
			l.hubsRef === hubs
		) {
			return l;
		}
		const byId = new Map<string, FxNode>();
		const hubNodes: FxNode[] = [];
		const hubDepth: number[] = [];
		for (const n of nodes ?? []) {
			byId.set(n.id, n);
			const d = hubs.get(n.id);
			if (d !== undefined) {
				hubNodes.push(n);
				hubDepth.push(d);
			}
		}
		const hubLinks: FxLink[] = [];
		const hubLinkDepth: number[] = [];
		const hubLinkOffset: number[] = [];
		for (const link of links ?? []) {
			const d = hubs.get(link.source.id);
			if (d !== undefined) {
				hubLinks.push(link);
				hubLinkDepth.push(d);
				hubLinkOffset.push(hashUnit(link.source.id));
			}
		}
		const hubOffset = hubNodes.map((n) => hashUnit(n.id));
		layer.lists = {
			nodesRef: nodes,
			linksRef: links,
			nodeCount: nodes?.length ?? 0,
			linkCount: links?.length ?? 0,
			hubsRef: hubs,
			hubNodes,
			hubDepth,
			hubLinks,
			hubLinkDepth,
			hubOffset,
			hubLinkOffset,
			byId,
		};
		return layer.lists;
	}

	private rgbaFn(hex: string): (a: number) => string {
		const h = hex.replace("#", "");
		const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h.slice(0, 6);
		const n = parseInt(full, 16);
		const [r, g, b] = Number.isNaN(n) ? [57, 135, 229] : [(n >> 16) & 255, (n >> 8) & 255, n & 255];
		return (a: number) => `rgba(${r},${g},${b},${a < 0 ? 0 : a > 1 ? 1 : a.toFixed(3)})`;
	}

	/** Module members present in this graph (rebuilt when graph data or modules change). */
	private modEntries(layer: Layer, lists: Lists): ModCache {
		const modules = this.plugin.modules;
		const defs = this.plugin.settings.modules;
		const key = defs.map((d) => `${d.id}|${d.color}|${d.line}|${d.kind}|${d.value}|${d.parent ?? ""}`).join(";");
		const c = layer.mods;
		if (c && c.version === modules.version && c.defsRef === defs && c.defsKey === key && c.listsRef === lists) return c;
		const entries: ModEntry[] = [];
		for (const def of defs) {
			// A barrier holds its sub-modules' notes too.
			const set = modules.allMembers(def.id);
			if (!set.size) continue;
			const nodes: FxNode[] = [];
			for (const [id, n] of lists.byId) if (set.has(id)) nodes.push(n);
			if (!nodes.length) continue;
			entries.push({ def, parent: modules.parentOf(def.id)?.id, depth: modules.depth(def.id), nodes, colorFn: this.rgbaFn(def.color) });
		}
		// Parents are drawn first, their sub-modules on top.
		entries.sort((a, b) => a.depth - b.depth);
		// Forget barriers of modules that are gone, so they animate in again if re-added.
		const alive = new Set(entries.map((e) => e.def.id));
		for (const id of [...layer.modState.keys()]) if (!alive.has(id)) layer.modState.delete(id);
		layer.mods = { version: modules.version, defsRef: defs, defsKey: key, listsRef: lists, entries };
		return layer.mods;
	}

	// ------------------------------------------------------------- nebula

	private fog: HTMLCanvasElement | null = null;
	private fogCtx: CanvasRenderingContext2D | null = null;
	private puff: HTMLCanvasElement | null = null;
	/** Smoothed label anchors (graph units) and first appearance, per module. */
	private nebula = new Map<string, { x: number; y: number; born: number; last: number }>();
	/** Module labels wait for the end of the frame, so rays never cross them. */
	private pendingLabels: (() => void)[] = [];

	private puffSprite(): HTMLCanvasElement {
		if (this.puff) return this.puff;
		const c = document.createElement("canvas");
		c.width = c.height = 64;
		const g = c.getContext("2d");
		if (g) {
			const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
			grad.addColorStop(0, "rgba(255,255,255,1)");
			grad.addColorStop(0.45, "rgba(255,255,255,0.75)");
			grad.addColorStop(0.75, "rgba(255,255,255,0.25)");
			grad.addColorStop(1, "rgba(255,255,255,0)");
			g.fillStyle = grad;
			g.fillRect(0, 0, 64, 64);
		}
		this.puff = c;
		return c;
	}

	/**
	 * Modules as nebulae: every note of a module breathes out a soft puff of
	 * the module's colour; puffs merge into one cloud that follows the notes
	 * exactly, frame by frame (no barrier chasing them, nothing holding them).
	 * A parent module is a wide faint haze, its sub-modules denser cores.
	 */
	private flushLabels(ctx: CanvasRenderingContext2D) {
		if (!this.pendingLabels.length) return;
		ctx.save();
		ctx.globalCompositeOperation = "source-over";
		for (const draw of this.pendingLabels) draw();
		ctx.restore();
		this.pendingLabels = [];
	}

	private drawNebula(
		ctx: CanvasRenderingContext2D,
		layer: Layer,
		mods: ModCache,
		v: { S: number; ox: number; oy: number; w: number; h: number; t: number; now: number },
	) {
		const s = this.plugin.settings;
		const { S, ox, oy, w, h, t, now } = v;
		const F = 0.25; // the cloud is drawn at quarter resolution: it is all soft anyway
		const fw = Math.max(1, Math.ceil(w * F));
		const fh = Math.max(1, Math.ceil(h * F));
		if (!this.fog) {
			this.fog = document.createElement("canvas");
			this.fogCtx = this.fog.getContext("2d");
		}
		const fog = this.fog;
		const fc = this.fogCtx;
		if (!fc) return;
		if (fog.width !== fw || fog.height !== fh) {
			fog.width = fw;
			fog.height = fh;
		}
		const puff = this.puffSprite();
		const unit = this.plugin.modules.unit * s.moduleSize;
		const animate = s.animations && s.moduleAnimate;
		const hasKids = new Set(mods.entries.map((e) => e.parent).filter((x): x is string => !!x));
		const labels: { x: number; y: number; w: number; h: number }[] = [];
		const alive = new Set<string>();
		const dark = document.body.classList.contains("theme-dark");
		ctx.save();
		ctx.imageSmoothingEnabled = true;
		mods.entries.forEach((e, idx) => {
			alive.add(e.def.id);
			const parent = hasKids.has(e.def.id);
			// Puff size on screen: grows with zoom, but stays readable when zoomed out.
			const world = unit * (parent ? 0.95 : 0.6) * Math.pow(0.85, e.depth);
			const rS = Math.min(parent ? 420 : 260, Math.max(parent ? 34 : 22, world * S));
			const r = rS * F;
			fc.globalCompositeOperation = "source-over";
			fc.clearRect(0, 0, fw, fh);
			fc.globalAlpha = parent ? 0.35 : 0.5;
			let sx = 0;
			let sy = 0;
			let top = Infinity;
			let count = 0;
			for (const n of e.nodes) {
				if (!Number.isFinite(n.x) || !Number.isFinite(n.y)) continue;
				sx += n.x;
				sy += n.y;
				if (n.y < top) top = n.y;
				count++;
				const x = (n.x * S + ox) * F;
				const y = (n.y * S + oy) * F;
				if (x < -r || y < -r || x > fw + r || y > fh + r) continue;
				fc.drawImage(puff, x - r, y - r, r * 2, r * 2);
			}
			if (!count) return;
			// Tint the merged puffs with the module's colour.
			fc.globalAlpha = 1;
			fc.globalCompositeOperation = "source-in";
			fc.fillStyle = e.colorFn(1);
			fc.fillRect(0, 0, fw, fh);
			fc.globalCompositeOperation = "source-over";

			// Smoothed label anchor (in graph units, so panning never lags).
			const cx = sx / count;
			let st = this.nebula.get(e.def.id);
			if (!st) {
				st = { x: cx, y: top, born: now, last: now };
				this.nebula.set(e.def.id, st);
			} else {
				const k = 1 - Math.exp(-Math.min(100, now - st.last) / 260);
				st.x += (cx - st.x) * k;
				st.y += (top - st.y) * k;
				st.last = now;
			}
			const fade = s.animations ? smooth((now - st.born) / 900) : 1;
			const breathe = animate ? 0.93 + 0.07 * Math.sin(t * 0.45 + idx * 1.7) : 1;
			// Light, not paint: "screen" only brightens, so links and notes inside stay visible
			// (painting over them made a small module look like a dark hole). Light themes tint instead.
			ctx.globalCompositeOperation = dark ? "screen" : "multiply";
			ctx.globalAlpha = fade * breathe * (parent ? 0.2 : e.depth ? 0.3 : 0.26) * (s.moduleFill ? 1 : 0.6) * (dark ? 1.5 : 1);
			ctx.drawImage(fog, 0, 0, fw, fh, 0, 0, fw / F, fh / F);
			ctx.globalCompositeOperation = "source-over";

			if (s.moduleLabels && fade > 0.05) {
				const colorFn = e.colorFn;
				const name = e.def.name;
				const size = e.nodes.length;
				const px0 = st.x * S + ox;
				const py0 = st.y * S + oy;
				this.pendingLabels.push(() => {
					const label = `${name} · ${size}`;
					ctx.globalAlpha = fade;
					ctx.font = `600 ${parent ? 12.5 : 11}px var(--font-interface, sans-serif)`;
					const tw = ctx.measureText(label).width;
					const lx = Math.min(Math.max(px0 - tw / 2, 4), w - tw - 4);
					let ly = Math.max(py0 - rS * 0.55, 16);
					if (ly > h + 20 || px0 < -200 || px0 > w + 200) return;
					const hit = (y: number) => labels.some((b) => lx - 6 < b.x + b.w && lx + tw + 6 > b.x && y - 13 < b.y + b.h && y + 5 > b.y);
					for (let k = 0; k < 8 && hit(ly); k++) ly += 18;
					labels.push({ x: lx - 6, y: ly - 13, w: tw + 12, h: 18 });
					// Pill with a dot in the module's colour.
					ctx.fillStyle = "rgba(0,0,0,0.45)";
					const px = lx - 14;
					const pw = tw + 22;
					ctx.beginPath();
					const rr = 9;
					ctx.moveTo(px + rr, ly - 13);
					ctx.arcTo(px + pw, ly - 13, px + pw, ly + 5, rr);
					ctx.arcTo(px + pw, ly + 5, px, ly + 5, rr);
					ctx.arcTo(px, ly + 5, px, ly - 13, rr);
					ctx.arcTo(px, ly - 13, px + pw, ly - 13, rr);
					ctx.closePath();
					ctx.fill();
					ctx.fillStyle = colorFn(1);
					ctx.beginPath();
					ctx.arc(lx - 6, ly - 4, 3, 0, Math.PI * 2);
					ctx.fill();
					ctx.fillStyle = colorFn(0.95);
					ctx.fillText(label, lx, ly);
				});
			}
		});
		ctx.restore();
		for (const id of [...this.nebula.keys()]) if (!alive.has(id)) this.nebula.delete(id);
		void layer;
	}

	/** Moves the barrier's radii towards the current outline of its notes. */
	private stepModule(layer: Layer, e: ModEntry, now: number, kids: ModState[] = []): ModState {
		const s = this.plugin.settings;
		let st = layer.modState.get(e.def.id);
		// Big modules: recompute the target every few frames (blending hides it).
		const recompute = !st || e.nodes.length <= 400 || layer.frame % 3 === 0;
		if (recompute) {
			let pts = e.nodes.map((n) => ({ x: n.x, y: n.y })).filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y));
			const pad = this.plugin.modules.unit * 0.6 * s.moduleSize * (e.depth ? 0.5 : 1);
			const modules = this.plugin.modules;
			const placed = s.moduleSeparate ? modules.centers.get(e.def.id) : undefined;
			let cx = 0;
			let cy = 0;
			let R = 0;
			const aroundNotes = () => {
				// Centre on the module's pinned main file when it has one: it doesn't
				// jitter, so neither does the barrier.
				const anchor = this.plugin.graphTree.anchorPosition(e.def.id);
				cx = anchor?.x ?? [...pts.map((p) => p.x)].sort((a, b) => a - b)[pts.length >> 1] ?? 0;
				cy = anchor?.y ?? [...pts.map((p) => p.y)].sort((a, b) => a - b)[pts.length >> 1] ?? 0;
				const dists = pts.map((p) => Math.hypot(p.x - cx, p.y - cy));
				R = modules.barrierRadius(pts.length, dists);
				// (Small modules are not stretched to far-away notes any more: their
				// notes are held inside instead.)
				void dists;
			};
			const bubble = this.plugin.graphTree.bubbleOf(e.def.id);
			if (bubble) {
				// Bubble physics: the barrier IS the container — its own fixed size,
				// right where the bubble is (no shrink-wrapping around the notes).
				const pts2 = circlePoints({ x: bubble.x, y: bubble.y }, bubble.R, 48);
				const target = polarRadii(pts2, { x: bubble.x, y: bubble.y }, MOD_RAYS);
				if (!st) {
					st = { cx: bubble.x, cy: bubble.y, radii: target, born: now, last: now };
					layer.modState.set(e.def.id, st);
				} else {
					st.cx = bubble.x;
					st.cy = bubble.y;
					st.radii = target;
				}
				st.last = now;
				return st;
			}
			if (placed?.hold) {
				// Same centre and radius the layout reserved for this module…
				cx = placed.x;
				cy = placed.y;
				R = placed.hold;
				// …unless its notes aren't there (yet): never draw an empty barrier
				// away from the notes — follow them until the layout has moved them.
				const inPlace = pts.filter((p) => Math.hypot(p.x - cx, p.y - cy) <= R).length;
				if (pts.length && inPlace < Math.max(1, Math.ceil(pts.length * 0.3))) aroundNotes();
			} else {
				aroundNotes();
			}
			// A parent's barrier goes around its sub-modules' barriers, never through them.
			for (const k of kids) {
				const kr = Math.max(...k.radii) + pad * 0.3;
				R = Math.max(R, Math.hypot(k.cx - cx, k.cy - cy) + kr);
				pts.push(...circlePoints({ x: k.cx, y: k.cy }, kr, 12));
			}
			// Notes dragged far away by links to other modules stay outside the
			// barrier instead of stretching it into a band.
			const core = pts.filter((p) => Math.hypot(p.x - cx, p.y - cy) <= R);
			pts = core.length ? core : [{ x: cx, y: cy }];
			let outline = moduleOutline(pts, s.moduleShape, pad, R * 0.45);
			// Never poke outside the reserved place.
			const maxR = R + pad;
			outline = outline.map((p) => {
				const dx = p.x - cx;
				const dy = p.y - cy;
				const d = Math.hypot(dx, dy);
				return d > maxR ? { x: cx + (dx / d) * maxR, y: cy + (dy / d) * maxR } : p;
			});
			if (outline.length >= 3) {
				const c = centroid(outline);
				const target = polarRadii(outline, c, MOD_RAYS);
				if (!st) {
					st = { cx: c.x, cy: c.y, radii: target, born: now, last: now };
					layer.modState.set(e.def.id, st);
				} else {
					// Frame-rate independent smoothing (~150 ms to settle).
					// Smooth, ~0.5 s: the barrier glides after its notes and ignores their jitter.
					const k = 1 - Math.exp(-Math.min(100, now - st.last) / 450);
					st.cx += (c.x - st.cx) * k;
					st.cy += (c.y - st.cy) * k;
					for (let i = 0; i < MOD_RAYS; i++) st.radii[i] += (target[i] - st.radii[i]) * k;
				}
			}
		}
		if (st) st.last = now;
		return st!;
	}

	/**
	 * World → screen mapping for this frame: screen = world · S + offset.
	 * Calibrated from the node sprites' world transforms (read-only, no PIXI
	 * calls), checked against a second node; falls back to pan/scale.
	 */
	private mapping(r: FxRenderer, nodes: FxNode[], ratio: number) {
		// Best source: the container all nodes are drawn in. Its transform is
		// updated on every pan and zoom, unlike the sprites of off-screen nodes,
		// which can keep stale (but mutually consistent) positions — that made the
		// effects stay at the old zoom while the nodes zoomed.
		const ht = r.hanger?.worldTransform;
		if (ht && Number.isFinite(ht.a) && ht.a > 0 && Number.isFinite(ht.tx) && Number.isFinite(ht.ty)) {
			this.lastMapping = "по контейнеру графа";
			return { S: ht.a * ratio, ox: ht.tx * ratio, oy: ht.ty * ratio };
		}
		let S = r.scale ?? 1;
		let ox = r.panX ?? 0;
		let oy = r.panY ?? 0;
		const samples: FxNode[] = [];
		for (let i = 0; i < nodes.length && samples.length < 4; i++) {
			const n = nodes[i] as FxNode & { rendered?: boolean };
			const wt = n.circle?.worldTransform;
			if (n.rendered !== false && wt && Number.isFinite(wt.tx) && Number.isFinite(wt.ty)) samples.push(n);
		}
		if (samples.length) {
			const a = samples[0];
			const wa = a.circle!.worldTransform!;
			let cS = S;
			const b = samples.find((n) => Math.abs(n.x - a.x) > 1);
			if (b) {
				const s2 = (b.circle!.worldTransform!.tx - wa.tx) / (b.x - a.x);
				if (Number.isFinite(s2) && s2 > 0) cS = s2;
			}
			const cx = wa.tx - a.x * cS;
			const cy = wa.ty - a.y * cS;
			// Every sample must agree with the mapping, otherwise keep pan/scale.
			const ok = samples.every((n) => {
				const wt = n.circle!.worldTransform!;
				return Math.abs(n.x * cS + cx - wt.tx) < 2 && Math.abs(n.y * cS + cy - wt.ty) < 2;
			});
			if (ok) {
				S = cS;
				ox = cx;
				oy = cy;
				this.lastMapping = "по узлам графа";
			} else {
				this.lastMapping = "по pan/scale (узлы не сошлись)";
			}
		} else {
			this.lastMapping = "по pan/scale (нет данных узлов)";
		}
		return { S: S * ratio, ox: ox * ratio, oy: oy * ratio };
	}

	private draw(r: FxRenderer, layer: Layer, now: number) {
		const { canvas, ctx } = layer;
		const host = r.containerEl!;
		const w = host.clientWidth;
		const h = host.clientHeight;
		// Hidden tab (getClientRects is empty for display:none, unlike offsetParent it
		// also works inside position:fixed containers).
		if (!w || !h || host.getClientRects().length === 0) {
			this.lastSkip = !w || !h ? "у графа нулевой размер" : "вкладка графа скрыта";
			return;
		}

		const s = this.plugin.settings;
		const t = (now - this.t0) / 1000;
		const interval = Math.max(1, s.fxInterval);
		const phase = t % interval;
		const nodes = r.nodes ?? [];
		const lists = this.lists(layer, r);
		const q = this.quality;

		// Is anything visible this frame? Pulse-only setups are idle most of the time.
		const fxOn = this.effectsOn;
		const modsOn = this.modulesOn;
		const busy =
			modsOn ||
			(fxOn &&
				(s.fxGlow ||
			s.fxShowFps ||
			s.linkFlow !== "off" ||
			(s.fxWave && s.rayMode === "constant") ||
			this.bursts.length > 0 ||
			((s.fxRing || s.fxWave) && lists.hubNodes.length > 0)));
		if (!busy) {
			if (layer.dirty) {
				ctx.setTransform(1, 0, 0, 1, 0, 0);
				ctx.clearRect(0, 0, canvas.width, canvas.height);
				layer.dirty = false;
			}
			return;
		}

		const dpr = Math.min(window.devicePixelRatio || 1, DPR_CAP);
		const cw = Math.round(w * dpr);
		const ch = Math.round(h * dpr);
		if (canvas.width !== cw || canvas.height !== ch) {
			canvas.width = cw;
			canvas.height = ch;
		}
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		ctx.clearRect(0, 0, w, h);
		layer.dirty = true;
		if (!nodes.length) {
			this.lastSkip = "в графе нет узлов";
			return;
		}
		this.lastSkip = "";
		this.framesDrawn++;

		const color = this.colors();
		const ratio = w / (r.px?.screen?.width || w);
		const { S, ox, oy } = this.mapping(r, nodes, ratio);
		const X = (n: FxNode) => n.x * S + ox;
		const Y = (n: FxNode) => n.y * S + oy;
		const radius = (n: FxNode) => Math.max(3, (n.getSize?.() ?? 6) * S);
		const PAD = 120;
		const visible = (x: number, y: number) => x > -PAD && y > -PAD && x < w + PAD && y < h + PAD;
		const segVisible = (ax: number, ay: number, bx: number, by: number) =>
			!((ax < -PAD && bx < -PAD) || (ay < -PAD && by < -PAD) || (ax > w + PAD && bx > w + PAD) || (ay > h + PAD && by > h + PAD));
		// Each hub pulses at its own moment (spread over the interval), and the
		// wave still travels down the levels: a calm, continuous shimmer instead
		// of the whole graph flashing at once.
		const emitAt = (depth: number, off: number) => off * interval * SPREAD + (depth - 1) * (s.fxWave ? TRAVEL * 0.6 : 0);
		const ageOf = (depth: number, off: number) => {
			let a = phase - emitAt(depth, off);
			while (a < 0) a += interval;
			return a % interval;
		};

		// ---- modules: soft clouds (nebula) or barriers (outline), under everything
		if (modsOn && s.moduleLook !== "outline") {
			layer.frame++;
			this.drawNebula(ctx, layer, this.modEntries(layer, lists), { S, ox, oy, w, h, t, now });
		} else if (modsOn) {
			layer.frame++;
			const mods = this.modEntries(layer, lists);
			const animate = s.moduleAnimate && s.animations;
			const intro = s.animations ? s.moduleIntro : "none";
			const labelBoxes: { x: number; y: number; w: number; h: number }[] = [];
			// All barriers first, so each can press against its neighbours ("slime").
			// Sub-modules first (they come last), so their parents can wrap around them.
			const states: ModState[] = new Array(mods.entries.length);
			for (let i = mods.entries.length - 1; i >= 0; i--) {
				const e = mods.entries[i];
				const kids: ModState[] = [];
				for (let j = i + 1; j < mods.entries.length; j++) if (mods.entries[j].parent === e.def.id && states[j]) kids.push(states[j]);
				states[i] = this.stepModule(layer, e, now, kids);
			}
			const maxRad = states.map((st) => (st ? Math.max(...st.radii) : 0));
			// Bubbles never overlap (their physics keeps them apart), so no flattening.
			const slime = s.moduleSeparate && !this.plugin.graphTree.bubblesOn();
			const gapWorld = 3 / Math.max(S, 1e-6);
			mods.entries.forEach((e, idx) => {
				const st = states[idx];
				if (!st) return;
				// Only siblings press against each other: a sub-module lies inside its
				// parent, not against it.
				const neighbours = slime
					? states.flatMap((o, j) => (o && j !== idx && mods.entries[j].parent === e.parent ? [{ x: o.cx, y: o.cy, R: maxRad[j] }] : []))
					: [];
				const age = (now - st.born) / 1000;

				// Entrance: "bubble" inflates with a springy overshoot and a wobble that
				// calms down; "draw" closes the barrier clockwise.
				const scale = intro === "bubble" ? elasticOut(Math.min(1, age / 1.1)) : 1;
				let wobble = animate ? 0.012 : 0;
				if (intro === "bubble") wobble += 0.07 * Math.max(0, 1 - age / 1.4);
				const reveal = intro === "draw" ? Math.min(1, age / 1.2) : 1;
				const fade = intro === "none" ? 1 : Math.min(1, age / 0.6);

				const cxs = st.cx * S + ox;
				const cys = st.cy * S + oy;
				const screen: { x: number; y: number }[] = new Array(MOD_RAYS);
				let maxR = 0;
				for (let i = 0; i < MOD_RAYS; i++) {
					const a = -Math.PI / 2 + (i / MOD_RAYS) * Math.PI * 2;
					const wob = wobble ? 1 + wobble * (Math.sin(3 * a + t * 1.4 + idx) + 0.6 * Math.sin(5 * a - t * 1.1)) : 1;
					let rw = st.radii[i] * scale * wob;
					// Where it meets another barrier, flatten against it instead of overlapping.
					if (neighbours.length) rw = slimeClamp({ x: st.cx, y: st.cy }, maxRad[idx], a, rw, neighbours, gapWorld);
					const rr = rw * S;
					if (rr > maxR) maxR = rr;
					screen[i] = { x: cxs + Math.cos(a) * rr, y: cys + Math.sin(a) * rr };
				}
				if (cxs + maxR < -20 || cys + maxR < -20 || cxs - maxR > w + 20 || cys - maxR > h + 20) return;

				ctx.save();
				if (reveal < 1) {
					// Only the part of the barrier that has "closed" so far.
					const start = -Math.PI / 2;
					ctx.beginPath();
					ctx.moveTo(cxs, cys);
					ctx.arc(cxs, cys, maxR * 1.3 + 20, start, start + reveal * Math.PI * 2);
					ctx.closePath();
					ctx.clip();
				}
				ctx.globalAlpha = fade;
				if (s.moduleFill) fillOutline(ctx, screen, e.colorFn(0.07));
				drawBoundary(ctx, screen, {
					style: e.def.line === "default" ? s.moduleLine : e.def.line,
					color: e.colorFn,
					t,
					animate,
					// Sub-modules: thinner lines, so chapters read as parts of the book.
					width: s.moduleLineWidth * Math.pow(0.7, e.depth),
					seed: idx + 1,
				});
				ctx.restore();

				if (reveal < 1) {
					// Glowing head of the closing line.
					const k = Math.floor(reveal * MOD_RAYS) % MOD_RAYS;
					const head = screen[k];
					ctx.fillStyle = e.colorFn(0.3);
					ctx.beginPath();
					ctx.arc(head.x, head.y, 7, 0, Math.PI * 2);
					ctx.fill();
					ctx.fillStyle = "rgba(255,255,255,0.95)";
					ctx.beginPath();
					ctx.arc(head.x, head.y, 2.5, 0, Math.PI * 2);
					ctx.fill();
				}

				if (s.moduleLabels && fade > 0.05) {
					const top = screen[0]; // index 0 points straight up
					const label = `${e.def.name} · ${e.nodes.length}`;
					ctx.globalAlpha = fade;
					ctx.font = `600 ${e.depth ? 11 : 12}px var(--font-interface, sans-serif)`;
					const tw = ctx.measureText(label).width;
					const lx = Math.min(Math.max(top.x - tw / 2, 4), w - tw - 4);
					let ly = Math.max(top.y - 10, 16);
					// Don't cover another module's label: step down until there's room.
					const hit = (y: number) => labelBoxes.some((b) => lx - 6 < b.x + b.w && lx + tw + 6 > b.x && y - 13 < b.y + b.h && y + 5 > b.y);
					for (let k = 0; k < 8 && hit(ly); k++) ly += 20;
					labelBoxes.push({ x: lx - 6, y: ly - 13, w: tw + 12, h: 18 });
					ctx.fillStyle = "rgba(0,0,0,0.5)";
					ctx.fillRect(lx - 6, ly - 13, tw + 12, 18);
					ctx.fillStyle = e.colorFn(1);
					ctx.fillText(label, lx, ly);
					ctx.globalAlpha = 1;
				}
			});
		}
		if (!fxOn) {
			this.flushLabels(ctx);
			return;
		}

		// ---- link flow: moving dashes (one batched path)
		if (s.linkFlow !== "off") {
			const source = s.linkFlow === "hubs" ? lists.hubLinks : r.links ?? [];
			const limit = MAX_FLOW[q];
			ctx.beginPath();
			let count = 0;
			for (let i = 0; i < source.length && count < limit; i++) {
				const l = source[i];
				const ax = X(l.source);
				const ay = Y(l.source);
				const bx = X(l.target);
				const by = Y(l.target);
				if (!segVisible(ax, ay, bx, by)) continue;
				ctx.moveTo(ax, ay);
				ctx.lineTo(bx, by);
				count++;
			}
			if (count) {
				ctx.setLineDash([3, 9]);
				ctx.lineDashOffset = -((t * s.linkFlowSpeed) % 12);
				ctx.strokeStyle = this.flowStyle;
				ctx.lineWidth = 1.4;
				ctx.lineCap = "round";
				ctx.stroke();
				ctx.setLineDash([]);
			}
		}

		ctx.globalCompositeOperation = "lighter"; // additive light: cheap glow

		// ---- breathing glow (cached sprite)
		if (s.fxGlow && this.glowSprite) {
			ctx.globalAlpha = 0.26 + 0.08 * Math.sin((t * Math.PI * 2) / 6);
			for (const n of lists.hubNodes) {
				const x = X(n);
				const y = Y(n);
				if (!visible(x, y)) continue;
				const rr = radius(n) * 3 + 8;
				ctx.drawImage(this.glowSprite, x - rr, y - rr, rr * 2, rr * 2);
			}
			ctx.globalAlpha = 1;
		}

		// ---- pulse rings
		if (s.fxRing) {
			for (let i = 0; i < lists.hubNodes.length; i++) {
				const age = ageOf(lists.hubDepth[i], lists.hubOffset[i]);
				if (age > RING) continue;
				const n = lists.hubNodes[i];
				const x = X(n);
				const y = Y(n);
				if (!visible(x, y)) continue;
				const k = age / RING;
				const e = 1 - Math.pow(1 - k, 3); // fast start, slow settle
				const base = radius(n);
				// Fades in over the first moments, then out: no hard flash.
				const a = smooth(k / 0.12) * Math.pow(1 - k, 2) * 0.55;
				ctx.beginPath();
				ctx.arc(x, y, base + 3 + e * (24 + base * 1.3), 0, Math.PI * 2);
				ctx.strokeStyle = color(a);
				ctx.lineWidth = 1.6 * (1 - k) + 0.5;
				ctx.stroke();
			}
		}

		// ---- rays: spark / beam / energy / electricity from each hub along its links
		if (s.fxWave) {
			const constant = s.rayMode === "constant";
			const limit = MAX_RAYS[q];
			let count = 0;
			const a = { x: 0, y: 0 };
			const b = { x: 0, y: 0 };
			for (let i = 0; i < lists.hubLinks.length && count < limit; i++) {
				let head = 1;
				let alpha = 1;
				if (!constant) {
					const age = ageOf(lists.hubLinkDepth[i], lists.hubLinkOffset[i]);
					if (age > TRAVEL + LINGER) continue;
					head = easeInOut(Math.min(1, age / TRAVEL));
					alpha = smooth(age / 0.25) * (age <= TRAVEL ? 1 : 1 - smooth((age - TRAVEL) / LINGER)) * 0.85;
				}
				const l = lists.hubLinks[i];
				a.x = X(l.source);
				a.y = Y(l.source);
				b.x = X(l.target);
				b.y = Y(l.target);
				if (!segVisible(a.x, a.y, b.x, b.y)) continue;
				count++;
				drawRay(ctx, a, b, { style: s.rayStyle, head, alpha, t, seed: i, color, width: s.rayWidth, constant, quality: q });
			}
		}

		// ---- level-up bursts: three big rings
		for (const burst of this.bursts) {
			const n = lists.byId.get(burst.id);
			if (!n) continue;
			const x = X(n);
			const y = Y(n);
			const base = radius(n);
			for (let i = 0; i < 3; i++) {
				const age = (now - burst.start) / 1000 - i * 0.35;
				if (age < 0 || age > 1.6) continue;
				const k = age / 1.6;
				ctx.beginPath();
				ctx.arc(x, y, base + 6 + k * 110, 0, Math.PI * 2);
				ctx.strokeStyle = color((1 - k) * 0.95);
				ctx.lineWidth = 4 * (1 - k) + 1;
				ctx.stroke();
			}
		}
		ctx.globalCompositeOperation = "source-over";

		this.flushLabels(ctx);

		// ---- FPS meter
		if (s.fxShowFps) {
			const fps = Math.round(this.fpsEma);
			const label = `${fps} FPS · ${["низкое", "среднее", "высокое"][q]}`;
			ctx.font = "600 12px var(--font-interface, sans-serif)";
			const tw = ctx.measureText(label).width;
			ctx.fillStyle = "rgba(0,0,0,0.55)";
			ctx.fillRect(w - tw - 22, 8, tw + 14, 22);
			ctx.fillStyle = fps >= 55 ? "#44cf6e" : fps >= 40 ? "#e0de71" : "#fb464c";
			ctx.fillText(label, w - tw - 15, 23);
		}
	}
}
