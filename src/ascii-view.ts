// Live ASCII scenes: in the calendar, in the owner terminal and in any note
// via a ```obsorg-ascii``` block. One shared timer drives every player.

import { MarkdownPostProcessorContext, MarkdownRenderChild } from "obsidian";
import type FolderHubPlugin from "./main";
import { FIREWORK_FRAMES, SceneKind, SceneSetting, WriteState, autoScene, fireworkFrame, motivation, sceneFrame } from "./ascii";
import { Companion, companionFrame, companionMotivation, companionPixels } from "./companions";
import { PIXEL_DETAIL, PixelScene, SceneStyle } from "./pixel-scene";
import type { PixelFrame } from "./raster";
import { todayKey } from "./tracker";
import { computeStreak, idleDays } from "./words";

export const ASCII_BLOCK = "obsorg-ascii";

/** Writing scenes and the typewriter step every FRAME_MS; smooth scenes and glitches every FINE_MS. */
const FRAME_MS = 250;
const FINE_MS = 125;
/** "Typing" look lasts this long after the last word. */
const TYPING_MS = 3000;
/** A new phrase every so often. */
const PHRASE_MS = 20_000;
/** Typewriter speed, characters per frame. */
const TYPE_CHARS = 3;
/** Glitch reveal: characters settled per fine tick, and how many scrambled ones run ahead. */
const GLITCH_CHARS = 2;
const GLITCH_FRONT = 6;
const NOISE = "!<>-_\\/[]{}=+*^?#%&@$~░▒▓";

/** `text` with letters swapped for noise: all of them, or only `count` random ones. */
export function scramble(text: string, count = Infinity, rnd: () => number = Math.random): string {
	const chars = [...text];
	const spots = chars.map((c, i) => (c.trim() ? i : -1)).filter((i) => i >= 0);
	const pick = count >= spots.length ? spots : spots.sort(() => rnd() - 0.5).slice(0, count);
	for (const i of pick) chars[i] = NOISE[Math.floor(rnd() * NOISE.length)];
	return chars.join("");
}

const SCENES: Record<string, SceneKind | "auto"> = {
	owl: "owl", сова: "owl", совушка: "owl",
	plant: "plant", росток: "plant", цветок: "plant",
	fire: "fire", костёр: "fire", костер: "fire", огонь: "fire",
	auto: "auto", авто: "auto",
};

const WHO: Record<string, Companion> = {
	волк: "wolf", wolf: "wolf",
	ворон: "raven", ворона: "raven", raven: "raven",
	гарпия: "harpy", harpy: "harpy",
	демон: "demon", demon: "demon",
	падальщик: "scavenger", падальщики: "scavenger", scavenger: "scavenger", scavengers: "scavenger",
	ползун: "crawler", "ползун-воин": "crawler", crawler: "crawler",
	маг: "mage", некромант: "mage", отшельник: "mage", "маг-отшельник": "mage", mage: "mage", necromancer: "mage",
	звездочёт: "wizard", звездочет: "wizard", волшебник: "wizard", колпак: "wizard", "маг-звездочёт": "wizard", wizard: "wizard",
	лич: "lich", капюшон: "lich", "некромант-в-капюшоне": "lich", lich: "lich",
};

/** A creature named instead of a scene ("волк") → its companion; else undefined. */
export function parseCompanion(v: string | undefined): Companion | undefined {
	return v ? WHO[v.trim().toLowerCase()] : undefined;
}

/** "пиксель" / "pixel" / "ascii" / "символы" → a style; unknown → undefined. */
export function parseStyle(v: string): SceneStyle | undefined {
	const k = v.trim().toLowerCase();
	if (/^(пиксел|pixel)/u.test(k)) return "pixel";
	if (/^(ascii|аски|символ|текст|text)/u.test(k)) return "ascii";
	return undefined;
}

/** Parses a scene name in Russian or English; unknown → undefined. */
export function parseScene(v: string | undefined): SceneKind | "auto" | undefined {
	return v ? SCENES[v.trim().toLowerCase()] : undefined;
}

/** A scene that isn't about writing (e.g. the workout campfire). */
export interface SceneSource {
	/** data-scene value. */
	name: string;
	/** `fw` ≥ 0: fireworks frame, for sources that draw their own (`fireworks`). */
	frame(tick: number, fw?: number): string;
	phrase(seed: number): string;
	/** Steps every FINE_MS instead of FRAME_MS (tick counts fine steps). */
	smooth?: boolean;
	/** Draws fireworks inside its own scene. */
	fireworks?: boolean;
	/** The same frame for the pixel-art look. */
	/** `q` = detail (samples per cell multiplier, see PIXEL_DETAIL). */
	pixels?(tick: number, fw?: number, q?: number): PixelFrame;
}

export interface PlayerOptions {
	/** Draw this instead of a writing scene. */
	source?: SceneSource;
	/** Overrides the setting (block option, terminal). */
	scene?: SceneKind | "auto";
	/** Overrides the companion setting (a block naming a creature). */
	companion?: Companion;
	/** Extra class on the root (e.g. for the terminal's colours). */
	cls?: string;
	/** Players re-created under the same key carry on where the last one stopped. */
	key?: string;
	/** Overrides the style setting (block option). */
	style?: SceneStyle;
}

interface Memo {
	tick: number;
	sub: number;
	phrase: string;
	typed: number;
	seed: number;
	clickSeed: number;
}

/** Same sentence with other numbers? ("Осталось 120 слов" → "Осталось 80 слов") */
export function sameTemplate(a: string, b: string): boolean {
	// JS \b ignores Cyrillic, hence the explicit look-ahead.
	const strip = (s: string) =>
		s
			.replace(/[\d\s  ]+/g, " ")
			.replace(/(^|\s)(слово|слова|слов|день|дня|дней)(?=[\s.,!?—]|$)/gu, "$1")
			.replace(/\s+/g, " ");
	return strip(a) === strip(b);
}

/** One scene + motivational line in the DOM. Dies on its own once detached. */
export class AsciiPlayer {
	readonly el: HTMLElement;
	private pre: HTMLElement;
	private textEl: HTMLElement;
	private srEl: HTMLElement;
	private cursor: HTMLElement;
	private tick = 0;
	/** Fine steps since start (two per FRAME_MS). */
	private sub = 0;
	/** A short glitch flash runs until this time. */
	private glitchUntil = 0;
	/** Index into the fireworks, or -1 when not celebrating. */
	private fw = -1;
	private phrase = "";
	private typed = 0;
	private seed = NaN;
	private clickSeed = 0;
	private lastFrame = "";
	/** Columns of the last frame: refit the font when they change. */
	private cols = 0;
	private fitObs: ResizeObserver | null = null;
	/** The pixel-art canvas, made on first use. */
	private px: PixelScene | null = null;

	constructor(parent: HTMLElement, private scenes: AsciiScenes, private options: PlayerOptions = {}) {
		this.el = parent.createDiv({ cls: "fh-ascii" + (options.cls ? ` ${options.cls}` : "") });
		this.pre = this.el.createEl("pre", { cls: "fh-ascii-scene", attr: { "aria-hidden": "true" } });
		const line = this.el.createDiv({ cls: "fh-ascii-line" });
		// Screen readers get the whole sentence once; the animated copy is hidden from them.
		this.srEl = line.createSpan({ cls: "fh-sr-only", attr: { "aria-live": "polite" } });
		this.textEl = line.createSpan({ cls: "fh-ascii-text", attr: { "aria-hidden": "true" } });
		this.cursor = line.createSpan({ cls: "fh-ascii-cursor", text: "▌", attr: { "aria-hidden": "true" } });
		this.el.setAttribute("aria-label", "Нажмите — другая фраза");
		this.el.addEventListener("click", () => {
			this.clickSeed++;
			this.step(false);
		});
		// Phones use other monospace fonts (wider letters): shrink to fit whatever the card is.
		if (typeof ResizeObserver !== "undefined") {
			this.fitObs = new ResizeObserver(() => this.fit());
			this.fitObs.observe(this.el);
		}
		// A web font arriving later changes the letter width: fit once more.
		void document.fonts?.ready.then(() => this.fit());
		const memo = options.key ? scenes.memo.get(options.key) : undefined;
		if (memo) Object.assign(this, memo);
		scenes.players.add(this);
		this.step(false);
	}

	get alive(): boolean {
		return this.el.isConnected;
	}

	dispose() {
		this.fitObs?.disconnect();
		this.fitObs = null;
	}

	/** Makes the widest line fit the player's width (the CSS size is only a first guess). */
	private fit() {
		const pre = this.pre;
		const avail = this.el.clientWidth;
		if (!avail || !this.el.isConnected || this.el.hasClass("is-pixel")) return;
		pre.style.fontSize = "";
		const need = pre.scrollWidth;
		if (need > avail + 0.5) {
			const fs = parseFloat(getComputedStyle(pre).fontSize) || 9;
			pre.style.fontSize = `${Math.max(3, Math.floor(((fs * avail) / need) * 0.98 * 100) / 100)}px`;
		}
	}

	/** The scene this player shows right now. */
	kind(st: WriteState): SceneKind {
		const want = this.options.scene ?? (this.scenes.setting === "off" ? "auto" : this.scenes.setting);
		return want === "auto" ? autoScene(st) : want;
	}

	/** Fireworks for a player showing this source. */
	celebrateSource(name: string) {
		if (this.options.source?.name === name) this.celebrate(true);
	}

	celebrate(force = false) {
		if (this.options.source && !force) return; // writing fireworks belong to writing scenes
		if (this.scenes.animated) this.fw = 0;
	}

	/**
	 * Called every FINE_MS (`advance`) or to redraw in place. Writing scenes and
	 * the typewriter move on every other call; smooth sources and the glitch on each.
	 */
	step(advance = true) {
		const src = this.options.source;
		const anim = this.scenes.animated;
		const moving = advance && anim;
		if (moving) this.sub++;
		const major = !moving || this.sub % 2 === 0;
		const smooth = !!src?.smooth;
		if (moving && (smooth || major)) this.tick++;
		if (!major && !smooth) {
			this.text(moving);
			return;
		}
		const st = this.scenes.state();

		const kind = src ? null : this.kind(st);
		const who = this.options.companion ?? this.scenes.companion;
		const fireworks = this.fw >= 0;
		const t = anim ? this.tick : 0;
		const inScene = kind === "owl" || !!src?.fireworks;
		const style = this.options.style ?? this.scenes.style(src ? src.name : "companion");
		// Pixels for scenes that have them; the small symbol scenes stay ASCII.
		const pixel = style === "pixel" && (src ? !!src.pixels : kind === "owl") && (!fireworks || inScene);
		this.el.toggleClass("is-pixel", pixel);
		if (pixel) {
			const fwIn = fireworks ? this.fw : -1;
			const q = this.scenes.pixelDetail;
			const f = src ? src.pixels!(t, fwIn, q) : companionPixels(who, st, t, fwIn, q);
			if (!this.px) this.px = new PixelScene(this.el, this.pre);
			this.px.draw(f, getComputedStyle(this.pre).color);
			this.lastFrame = "";
			this.cols = 0; // refit when the text comes back
		} else {
			let frame: string;
			if (fireworks && inScene) {
				// These celebrate inside their own (larger) scene, so the card keeps its size.
				frame = src ? src.frame(t, this.fw) : companionFrame(who, st, t, this.fw);
			} else if (fireworks) {
				frame = fireworkFrame(this.fw, src ? "РЕКОРД!" : undefined);
			} else if (src) {
				frame = src.frame(t);
			} else {
				frame = kind === "owl" ? companionFrame(who, st, t) : sceneFrame(kind!, st, t);
			}
			if (frame !== this.lastFrame) {
				this.pre.textContent = frame;
				this.lastFrame = frame;
				const nl = frame.indexOf("\n");
				const cols = nl < 0 ? frame.length : nl;
				if (cols !== this.cols) {
					this.cols = cols;
					this.fit();
				}
			}
		}
		if (fireworks && moving && major && ++this.fw >= FIREWORK_FRAMES) this.fw = -1;
		this.el.dataset.scene = fireworks && !inScene ? "fireworks" : src ? src.name : kind!;
		if (kind === "owl") this.el.dataset.who = who;
		else delete this.el.dataset.who;
		this.el.toggleClass("is-celebrating", fireworks);

		// The line: picked by state, changes every PHRASE_MS or on click, then revealed.
		// Only a new sentence is revealed again; new numbers in the same one just appear.
		const seed = Math.floor(Date.now() / PHRASE_MS) + this.clickSeed;
		const phrase = src ? src.phrase(seed) : kind === "owl" ? companionMotivation(who, st, seed) : motivation(st, seed);
		if (phrase !== this.phrase) {
			const reveal = anim && this.scenes.phraseFx !== "none" && (seed !== this.seed || !sameTemplate(phrase, this.phrase));
			this.typed = reveal ? 0 : phrase.length;
			if (reveal && this.scenes.phraseFx === "glitch") this.glitchUntil = Date.now() + 320;
			this.phrase = phrase;
			this.srEl.textContent = phrase;
		}
		this.seed = seed;
		this.text(moving);
		this.cursor.toggleClass("is-hidden", !anim);
		if (this.options.key) {
			this.scenes.memo.set(this.options.key, { tick: this.tick, sub: this.sub, phrase: this.phrase, typed: this.typed, seed: this.seed, clickSeed: this.clickSeed });
		}
	}

	/** Reveals the phrase a little further and draws it (typewriter or glitch). */
	private text(moving: boolean) {
		const phrase = this.phrase;
		const fx = this.scenes.phraseFx;
		const glitch = fx === "glitch" && this.scenes.animated;
		if (fx === "none" || !this.scenes.animated) this.typed = phrase.length;
		if (moving && this.typed < phrase.length) {
			const step = glitch ? GLITCH_CHARS : this.sub % 2 === 0 ? TYPE_CHARS : 0;
			this.typed = Math.min(phrase.length, this.typed + step);
		}
		const now = Date.now();
		let shown = phrase.slice(0, this.typed);
		if (glitch && this.typed < phrase.length) {
			shown += scramble(phrase.slice(this.typed, this.typed + GLITCH_FRONT));
		} else if (glitch && moving && now >= this.glitchUntil && Math.random() < 1 / 110) {
			// Now and then the finished line flickers for a moment.
			this.glitchUntil = now + 160 + Math.random() * 160;
		}
		const flash = glitch && now < this.glitchUntil;
		if (flash && this.typed >= phrase.length) shown = scramble(phrase, 1 + Math.floor(Math.random() * 3));
		this.textEl.textContent = shown;
		this.el.toggleClass("is-glitch", flash);
		this.el.toggleClass("is-typing", this.typed < phrase.length);
	}
}

/** Owns the players and the shared timer; built once by the plugin. */
export class AsciiScenes {
	readonly players = new Set<AsciiPlayer>();
	readonly memo = new Map<string, Memo>();
	private typingUntil = 0;
	private cached: WriteState | null = null;
	private cachedAt = 0;

	constructor(readonly plugin: FolderHubPlugin) {}

	get setting(): SceneSetting {
		return this.plugin.settings.asciiScene ?? "auto";
	}

	get companion(): Companion {
		return this.plugin.settings.companion ?? "owl";
	}

	/** Pixel-art detail: 1 = big pixels (72×45), 2 = medium (144×90), 3 = small (216×135). */
	get pixelDetail(): number {
		return PIXEL_DETAIL[this.plugin.settings.pixelSize] ?? 2;
	}

	/** Look of a scene: the campfire ("camp") or the writing companion. */
	style(name: string): SceneStyle {
		const s = this.plugin.settings;
		return (name === "camp" ? s.campStyle : s.companionStyle) ?? "ascii";
	}

	get phraseFx(): "glitch" | "type" | "none" {
		return this.plugin.settings.phraseFx ?? "glitch";
	}

	get animated(): boolean {
		return this.plugin.settings.animations && !this.plugin.motionReduced();
	}

	start() {
		const p = this.plugin;
		p.registerMarkdownCodeBlockProcessor(ASCII_BLOCK, (src: string, el: HTMLElement, ctx: MarkdownPostProcessorContext) => {
			ctx.addChild(new AsciiBlock(el, this, src));
		});
		p.registerInterval(window.setInterval(() => this.frame(), FINE_MS));
	}

	/** Today's writing, cached for a few seconds (the timer runs 8× a second). */
	state(): WriteState {
		const now = Date.now();
		if (!this.cached || now - this.cachedAt > 5000) {
			const p = this.plugin;
			const today = todayKey();
			const stats = p.wordStats;
			this.cached = {
				today: stats[today]?.added ?? 0,
				goal: p.settings.dailyGoal,
				streak: computeStreak(stats, today, p.settings.dailyGoal),
				idleDays: idleDays(stats, today),
				hour: new Date().getHours(),
			};
			this.cachedAt = now;
		}
		return { ...this.cached, typing: now < this.typingUntil };
	}

	/** Words changed: refresh the numbers; more words → "typing" look for a moment. */
	bump(more: boolean) {
		this.cached = null;
		if (more) this.typingUntil = Date.now() + TYPING_MS;
		this.redraw();
	}

	celebrate() {
		this.cached = null;
		this.players.forEach((pl) => pl.celebrate());
	}

	celebrateSource(name: string) {
		this.prune();
		this.players.forEach((pl) => pl.celebrateSource(name));
	}

	/** Settings changed or similar: redraw without advancing time. */
	redraw() {
		this.cached = null;
		this.prune();
		this.players.forEach((pl) => pl.step(false));
	}

	private prune() {
		for (const pl of this.players) {
			if (pl.alive) continue;
			pl.dispose();
			this.players.delete(pl);
		}
	}

	private frame() {
		this.prune();
		if (!this.players.size || document.hidden || !this.animated) return;
		this.players.forEach((pl) => pl.step(true));
	}
}

/** ```obsorg-ascii``` — optional "сцена: сова|росток|костёр|авто" or a creature ("волк", "демон"…). */
class AsciiBlock extends MarkdownRenderChild {
	constructor(el: HTMLElement, private scenes: AsciiScenes, private src: string) {
		super(el);
	}

	onload() {
		let scene: SceneKind | "auto" | undefined;
		let companion: Companion | undefined;
		const take = (v: string) => {
			companion = parseCompanion(v);
			scene = companion ? "owl" : parseScene(v);
		};
		let style: SceneStyle | undefined;
		for (const line of this.src.split("\n")) {
			const m = line.match(/^\s*(?:сцена|scene)\s*:\s*(.+?)\s*$/iu);
			const st = line.match(/^\s*(?:стиль|style)\s*:\s*(.+?)\s*$/iu);
			if (st) style = parseStyle(st[1]);
			else if (m) take(m[1]);
			else if (line.trim() && !scene) take(line);
		}
		new AsciiPlayer(this.containerEl, this.scenes, { scene, companion, style, cls: "fh-ascii-block" });
	}

	onunload() {
		this.containerEl.empty();
	}
}
