// Studying: notes of the graph modules marked "учить" (and notes tagged
// #повторить) are repeated with growing intervals. Each note has a fire that
// grows while you recall it correctly and goes out when you forget it or let
// it wait too long. The cards come from the note's own text (cards.ts), the
// schedule lives in its frontmatter (srs.ts).

import { CachedMetadata, TFile, getAllTags } from "obsidian";
import type FolderHubPlugin from "./main";
import type { ModuleDef } from "./modules";
import { Card, makeCards } from "./cards";
import { Fire, Grade, ReviewState, addDaysKey, daysBetween, fireOf, noteGrade, readState, schedule, writeState } from "./srs";
import { todayKey } from "./tracker";

/**
 * A main file by its marks (`folder-index: true`, the plugin's css class) or
 * by its shape: only lists and headings, and the list items are links.
 */
export function looksLikeIndex(cache: CachedMetadata | null | undefined): boolean {
	if (!cache) return false;
	const fm = cache.frontmatter;
	if (fm?.["folder-index"] === true) return true;
	const css = fm?.cssclasses ?? fm?.cssclass;
	if ((Array.isArray(css) ? css : [css]).some((c) => c === "folder-hub-index")) return true;
	const items = cache.listItems?.length ?? 0;
	const links = (cache.links?.length ?? 0) + (cache.embeds?.length ?? 0);
	const prose = (cache.sections ?? []).some((s) => !["yaml", "heading", "list", "thematicBreak"].includes(s.type));
	return !prose && items >= 3 && links >= items * 0.7;
}

export interface StudyItem {
	file: TFile;
	/** The module the note belongs to (null: a tagged note outside study modules). */
	module: ModuleDef | null;
	state: ReviewState | null;
	fire: Fire;
}

/** Kept on this device only (the schedule itself is in the notes). */
export interface StudyData {
	/** Notes reviewed per day. */
	days: Record<string, number>;
	/** New notes started per day (the daily limit). */
	fresh: Record<string, number>;
	/** Cards answered "Забыл"/"С трудом" last time → shown first next time. */
	weak: Record<string, string>;
}

export interface ReviewResult {
	grade: Grade;
	before: Fire;
	after: Fire;
	state: ReviewState;
}

const emptyData = (): StudyData => ({ days: {}, fresh: {}, weak: {} });

export class StudyManager {
	data: StudyData = emptyData();
	private listeners = new Set<() => void>();
	private cache: { at: number; version: number; items: StudyItem[] } | null = null;
	/** States just written, until the metadata cache catches up with the frontmatter. */
	private fresh = new Map<string, ReviewState>();

	constructor(private plugin: FolderHubPlugin) {}

	load(raw: unknown) {
		const d = (raw ?? {}) as Partial<StudyData>;
		this.data = { days: { ...(d.days ?? {}) }, fresh: { ...(d.fresh ?? {}) }, weak: { ...(d.weak ?? {}) } };
	}

	toJSON(): StudyData {
		return this.data;
	}

	get enabled(): boolean {
		return this.plugin.settings.studyEnabled;
	}

	start() {
		const p = this.plugin;
		const dirty = () => this.changed();
		p.registerEvent(p.app.metadataCache.on("changed", dirty));
		p.registerEvent(p.app.vault.on("delete", dirty));
		p.registerEvent(p.app.vault.on("rename", dirty));
	}

	onChange(fn: () => void): () => void {
		this.listeners.add(fn);
		return () => this.listeners.delete(fn);
	}

	changed() {
		this.cache = null;
		for (const fn of this.listeners) fn();
	}

	// ------------------------------------------------------------ what

	/** Does this module (or a module above it) study? */
	isStudyModule(m: ModuleDef): boolean {
		const mods = this.plugin.modules;
		let cur: ModuleDef | undefined = m;
		for (let i = 0; cur && i <= mods.list.length; i++) {
			if (cur.study) return true;
			cur = mods.parentOf(cur.id);
		}
		return false;
	}

	/** Full name with parents: "Биология / Клетка". */
	moduleName(m: ModuleDef): string {
		const names = [m.name];
		const mods = this.plugin.modules;
		let cur = mods.parentOf(m.id);
		for (let i = 0; cur && i < mods.list.length; i++) {
			names.unshift(cur.name);
			cur = mods.parentOf(cur.id);
		}
		return names.join(" / ");
	}

	private tagged(file: TFile): boolean {
		const tag = "#" + this.plugin.settings.studyTag.replace(/^#/, "").trim().toLowerCase();
		if (tag.length < 2) return false;
		const cache = this.plugin.app.metadataCache.getFileCache(file);
		const tags = cache ? getAllTags(cache) ?? [] : [];
		return tags.some((t) => t.toLowerCase() === tag || t.toLowerCase().startsWith(tag + "/"));
	}

	/** Every note being studied, with its fire. Cached for a few seconds. */
	items(): StudyItem[] {
		const p = this.plugin;
		const version = p.modules.version;
		if (this.cache && this.cache.version === version && Date.now() - this.cache.at < 5000) return this.cache.items;
		const today = todayKey();
		const owner = new Map<string, ModuleDef>();
		const members = p.modules.members();
		for (const m of p.modules.list) for (const path of members.get(m.id) ?? []) owner.set(path, m);
		const items: StudyItem[] = [];
		if (this.enabled) {
			for (const file of p.app.vault.getMarkdownFiles()) {
				const module = owner.get(file.path) ?? null;
				const fm = p.app.metadataCache.getFileCache(file)?.frontmatter;
				let state = readState(fm);
				const just = this.fresh.get(file.path);
				if (just) {
					if (state && state.due === just.due && state.streak === just.streak) this.fresh.delete(file.path);
					else state = just;
				}
				const inModule = !!module && this.isStudyModule(module);
				if (!inModule && !state && !this.tagged(file)) continue;
				if (fm?.["sr-off"] === true) continue;
				// A folder's main file is a list of links: nothing to remember.
				if (p.isIndexNote(file) || looksLikeIndex(p.app.metadataCache.getFileCache(file))) continue;
				items.push({ file, module: inModule || module ? module : null, state, fire: fireOf(state, today) });
			}
		}
		this.cache = { at: Date.now(), version, items };
		return items;
	}

	itemFor(file: TFile): StudyItem | undefined {
		return this.items().find((i) => i.file.path === file.path);
	}

	newLeftToday(): number {
		return Math.max(0, this.plugin.settings.studyNewPerDay - (this.data.fresh[todayKey()] ?? 0));
	}

	/**
	 * Today's queue: due notes (the most overdue, relative to their interval,
	 * first), then new ones up to the daily limit. `module` narrows it to one
	 * module (with its sub-modules).
	 */
	queue(module?: string, withNew = true): StudyItem[] {
		const today = todayKey();
		const inScope = (i: StudyItem) => !module || (i.module && (i.module.id === module || this.descends(i.module, module)));
		const all = this.items().filter(inScope);
		const due = all
			.filter((i) => i.state && daysBetween(i.state.due, today) >= 0)
			.sort((a, b) => overdue(b, today) - overdue(a, today));
		if (!withNew) return due;
		const fresh = all.filter((i) => !i.state).sort((a, b) => a.file.stat.ctime - b.file.stat.ctime);
		return [...due, ...fresh.slice(0, this.newLeftToday())];
	}

	private descends(m: ModuleDef, ancestor: string): boolean {
		const mods = this.plugin.modules;
		let cur = mods.parentOf(m.id);
		for (let i = 0; cur && i < mods.list.length; i++) {
			if (cur.id === ancestor) return true;
			cur = mods.parentOf(cur.id);
		}
		return false;
	}

	/** Notes due on each of the next `days` days (index 0 = today, overdue included). */
	forecast(days = 7): number[] {
		const today = todayKey();
		const out = new Array(days).fill(0);
		for (const i of this.items()) {
			if (!i.state) continue;
			const d = Math.max(0, daysBetween(today, i.state.due));
			if (d < days) out[d]++;
		}
		return out;
	}

	/** Days in a row with at least one review (today or ending yesterday). */
	streak(): number {
		const today = todayKey();
		let day = this.data.days[today] ? today : addDaysKey(today, -1);
		let n = 0;
		while (this.data.days[day]) {
			n++;
			day = addDaysKey(day, -1);
		}
		return n;
	}

	// ------------------------------------------------------------ review

	async cards(file: TFile): Promise<Card[]> {
		return makeCards(await this.plugin.app.vault.cachedRead(file), file.basename);
	}

	isWeak(id: string): boolean {
		return id in this.data.weak;
	}

	/** Saves one note's review: grades of its cards → the note's grade → new schedule. */
	async review(file: TFile, cards: { id: string; g: Grade }[]): Promise<ReviewResult> {
		const p = this.plugin;
		const today = todayKey();
		const prev = readState(p.app.metadataCache.getFileCache(file)?.frontmatter);
		const before = fireOf(prev, today);
		const grade = noteGrade(cards.map((c) => c.g));
		const state = schedule(prev, grade, today);
		await p.app.fileManager.processFrontMatter(file, (fm: Record<string, unknown>) => writeState(fm, state));
		this.fresh.set(file.path, state);
		for (const c of cards) {
			if (c.g <= 1) this.data.weak[c.id] = today;
			else delete this.data.weak[c.id];
		}
		this.data.days[today] = (this.data.days[today] ?? 0) + 1;
		if (!prev) this.data.fresh[today] = (this.data.fresh[today] ?? 0) + 1;
		this.prune(today);
		await p.persist();
		this.changed();
		return { grade, before, after: fireOf(state, today), state };
	}

	/** Takes a note out of studying (`sr-off: true`), or puts it back. */
	async setOff(file: TFile, off: boolean) {
		await this.plugin.app.fileManager.processFrontMatter(file, (fm: Record<string, unknown>) => {
			if (off) fm["sr-off"] = true;
			else delete fm["sr-off"];
		});
		this.changed();
	}

	/** Starts studying a note outside study modules: due today. */
	async add(file: TFile) {
		const today = todayKey();
		await this.plugin.app.fileManager.processFrontMatter(file, (fm: Record<string, unknown>) => {
			delete fm["sr-off"];
			if (!readState(fm)) writeState(fm, { due: today, interval: 0, ease: 250, streak: 0 });
		});
		this.changed();
	}

	private prune(today: string) {
		const old = addDaysKey(today, -400);
		for (const k of Object.keys(this.data.days)) if (k < old) delete this.data.days[k];
		for (const k of Object.keys(this.data.fresh)) if (k < addDaysKey(today, -7)) delete this.data.fresh[k];
		const weak = Object.entries(this.data.weak);
		if (weak.length > 2000) {
			weak.sort((a, b) => (a[1] < b[1] ? -1 : 1));
			for (const [k] of weak.slice(0, weak.length - 2000)) delete this.data.weak[k];
		}
	}
}

/** How late a due note is, relative to its interval (0 = due today). */
function overdue(i: StudyItem, today: string): number {
	if (!i.state) return -1;
	return daysBetween(i.state.due, today) / Math.max(1, i.state.interval);
}
