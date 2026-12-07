// Live ASCII scenes: in the calendar, in the owner terminal and in any note
// via a ```obsorg-ascii``` block. One shared timer drives every player.

import { MarkdownPostProcessorContext, MarkdownRenderChild } from "obsidian";
import type FolderHubPlugin from "./main";
import { FIREWORK_FRAMES, SceneKind, SceneSetting, WriteState, autoScene, fireworkFrame, motivation, owlFrame, owlMotivation, sceneFrame } from "./ascii";
import { todayKey } from "./tracker";
import { computeStreak, idleDays } from "./words";

export const ASCII_BLOCK = "obsorg-ascii";

const FRAME_MS = 250;
/** "Typing" look lasts this long after the last word. */
const TYPING_MS = 3000;
/** A new phrase every so often. */
const PHRASE_MS = 20_000;
/** Typewriter speed, characters per frame. */
const TYPE_CHARS = 3;

const SCENES: Record<string, SceneKind | "auto"> = {
	owl: "owl", сова: "owl", совушка: "owl",
	plant: "plant", росток: "plant", цветок: "plant",
	fire: "fire", костёр: "fire", костер: "fire", огонь: "fire",
	auto: "auto", авто: "auto",
};

/** Parses a scene name in Russian or English; unknown → undefined. */
export function parseScene(v: string | undefined): SceneKind | "auto" | undefined {
	return v ? SCENES[v.trim().toLowerCase()] : undefined;
}

/** A scene that isn't about writing (e.g. the workout campfire). */
export interface SceneSource {
	/** data-scene value. */
	name: string;
	frame(tick: number): string;
	phrase(seed: number): string;
}

export interface PlayerOptions {
	/** Draw this instead of a writing scene. */
	source?: SceneSource;
	/** Overrides the setting (block option, terminal). */
	scene?: SceneKind | "auto";
	/** Extra class on the root (e.g. for the terminal's colours). */
	cls?: string;
	/** Players re-created under the same key carry on where the last one stopped. */
	key?: string;
}

interface Memo {
	tick: number;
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
	private cursor: HTMLElement;
	private tick = 0;
	/** Index into the fireworks, or -1 when not celebrating. */
	private fw = -1;
	private phrase = "";
	private typed = 0;
	private seed = NaN;
	private clickSeed = 0;
	private lastFrame = "";

	constructor(parent: HTMLElement, private scenes: AsciiScenes, private options: PlayerOptions = {}) {
		this.el = parent.createDiv({ cls: "fh-ascii" + (options.cls ? ` ${options.cls}` : "") });
		this.pre = this.el.createEl("pre", { cls: "fh-ascii-scene", attr: { "aria-hidden": "true" } });
		const line = this.el.createDiv({ cls: "fh-ascii-line", attr: { "aria-live": "polite" } });
		this.textEl = line.createSpan({ cls: "fh-ascii-text" });
		this.cursor = line.createSpan({ cls: "fh-ascii-cursor", text: "▌" });
		this.el.setAttribute("aria-label", "Нажмите — другая фраза");
		this.el.addEventListener("click", () => {
			this.clickSeed++;
			this.step(false);
		});
		const memo = options.key ? scenes.memo.get(options.key) : undefined;
		if (memo) Object.assign(this, memo);
		scenes.players.add(this);
		this.step(false);
	}

	get alive(): boolean {
		return this.el.isConnected;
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

	/** Draws the next frame; `advance` = false redraws without moving time. */
	step(advance = true) {
		const src = this.options.source;
		const st = this.scenes.state();
		const anim = this.scenes.animated;
		if (advance && anim) this.tick++;

		let frame: string;
		const kind = src ? null : this.kind(st);
		const fireworks = this.fw >= 0;
		if (fireworks && kind === "owl") {
			// The owl celebrates in its own (larger) scene, so the card keeps its size.
			frame = owlFrame(st, anim ? this.tick : 0, this.fw);
			if (advance) this.fw++;
			if (this.fw >= FIREWORK_FRAMES) this.fw = -1;
		} else if (fireworks) {
			frame = fireworkFrame(this.fw, src ? "РЕКОРД!" : undefined);
			if (advance) this.fw++;
			if (this.fw >= FIREWORK_FRAMES) this.fw = -1;
		} else {
			frame = src ? src.frame(anim ? this.tick : 0) : sceneFrame(this.kind(st), st, anim ? this.tick : 0);
		}
		if (frame !== this.lastFrame) {
			this.pre.textContent = frame;
			this.lastFrame = frame;
		}
		this.el.dataset.scene = fireworks && kind !== "owl" ? "fireworks" : src ? src.name : kind!;
		this.el.toggleClass("is-celebrating", fireworks);

		// The line: picked by state, changes every PHRASE_MS or on click, typed out.
		// Only a new sentence is typed out; new numbers in the same one just appear.
		const seed = Math.floor(Date.now() / PHRASE_MS) + this.clickSeed;
		const phrase = src ? src.phrase(seed) : kind === "owl" ? owlMotivation(st, seed) : motivation(st, seed);
		if (phrase !== this.phrase) {
			const retype = anim && (seed !== this.seed || !sameTemplate(phrase, this.phrase));
			this.typed = retype ? 0 : phrase.length;
			this.phrase = phrase;
		}
		this.seed = seed;
		if (this.typed < phrase.length) this.typed = Math.min(phrase.length, this.typed + (advance ? TYPE_CHARS : 0));
		this.textEl.textContent = phrase.slice(0, this.typed);
		this.el.toggleClass("is-typing", this.typed < phrase.length);
		this.cursor.toggleClass("is-hidden", !anim);
		if (this.options.key) {
			this.scenes.memo.set(this.options.key, { tick: this.tick, phrase: this.phrase, typed: this.typed, seed: this.seed, clickSeed: this.clickSeed });
		}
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

	get animated(): boolean {
		return this.plugin.settings.animations && !this.plugin.motionReduced();
	}

	start() {
		const p = this.plugin;
		p.registerMarkdownCodeBlockProcessor(ASCII_BLOCK, (src: string, el: HTMLElement, ctx: MarkdownPostProcessorContext) => {
			ctx.addChild(new AsciiBlock(el, this, src));
		});
		p.registerInterval(window.setInterval(() => this.frame(), FRAME_MS));
	}

	/** Today's writing, cached for a few seconds (the timer runs 4× a second). */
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
		for (const pl of this.players) if (!pl.alive) this.players.delete(pl);
	}

	private frame() {
		this.prune();
		if (!this.players.size || document.hidden || !this.animated) return;
		this.players.forEach((pl) => pl.step(true));
	}
}

/** ```obsorg-ascii``` — optional "сцена: сова|росток|костёр|авто". */
class AsciiBlock extends MarkdownRenderChild {
	constructor(el: HTMLElement, private scenes: AsciiScenes, private src: string) {
		super(el);
	}

	onload() {
		let scene: SceneKind | "auto" | undefined;
		for (const line of this.src.split("\n")) {
			const m = line.match(/^\s*(?:сцена|scene)\s*:\s*(.+?)\s*$/iu);
			if (m) scene = parseScene(m[1]);
			else if (line.trim() && !scene) scene = parseScene(line);
		}
		new AsciiPlayer(this.containerEl, this.scenes, { scene, cls: "fh-ascii-block" });
	}

	onunload() {
		this.containerEl.empty();
	}
}
