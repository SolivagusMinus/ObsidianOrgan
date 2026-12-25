// Workouts in Obsidian: the tracker that reads daily notes, the "Статистика"
// view, the add-workout dialog, and the pieces shown in the calendar and the
// owner terminal.

import { ItemView, Modal, Notice, TAbstractFile, TFile, WorkspaceLeaf, moment, setIcon, setTooltip } from "obsidian";
import type FolderHubPlugin from "./main";
import { dailyConfig, ensureDaily, findDaily, openDaily } from "./daily";
import { todayKey } from "./tracker";
import { AsciiPlayer, SceneSource } from "./ascii-view";
import { campPixels, campScene } from "./camp";
import { fireDay, mercuryRipple, stillFire } from "./mercury";
import { addDays, computeStreak, pluralRu } from "./words";
import { renderDiet, renderWeight, terminalBody } from "./health-view";
import { DayHealth, DietStats, HealthLog, WeightStats, dietStats, emptyDay, parseHealth, setWeightLine, weightStats } from "./health";
import {
	ExerciseStats,
	WEEKS,
	WorkoutEntry,
	WorkoutLog,
	WorkoutStats,
	formatAmount,
	formatSets,
	formatWorkout,
	insertWorkoutLine,
	parseWorkouts,
	splitLines,
	trainingPhrase,
	workoutStats,
} from "./workout";

export const VIEW_TYPE_STATS = "folder-hub-stats";
const KEY = "YYYY-MM-DD";
const SVG_NS = "http://www.w3.org/2000/svg";
const DAYS: [string, string, string] = ["день", "дня", "дней"];
const TIMES: [string, string, string] = ["тренировка", "тренировки", "тренировок"];
const WORDS: [string, string, string] = ["слово", "слова", "слов"];
const BLOCKS = " ▁▂▃▄▅▆▇█";

interface NoteInfo {
	mtime: number;
	date: string;
	entries: WorkoutEntry[];
	health: DayHealth | null;
}

/** Reads workouts from daily notes and keeps the statistics fresh. */
export class WorkoutTracker {
	private notes = new Map<string, NoteInfo>();
	private listeners = new Set<() => void>();
	private queued = new Set<string>();
	private timer: number | null = null;
	private firstQueued = 0;
	private cache: WorkoutStats | null = null;
	private cacheDay = "";
	private records = new Set<string>();
	private sig = "";
	ready = false;

	constructor(readonly plugin: FolderHubPlugin) {}

	get enabled(): boolean {
		return this.plugin.settings.workoutsEnabled;
	}

	get healthOn(): boolean {
		return this.plugin.settings.healthEnabled;
	}

	/** Daily notes are read when either workouts or weight & food are on. */
	private get reading(): boolean {
		return this.enabled || this.healthOn;
	}

	/** Call once the workspace is ready. */
	start() {
		const p = this.plugin;
		const onFile = (f: TAbstractFile) => {
			if (f instanceof TFile && f.extension === "md") this.queue(f);
		};
		p.registerEvent(p.app.vault.on("modify", onFile));
		p.registerEvent(p.app.vault.on("create", onFile));
		p.registerEvent(
			p.app.vault.on("delete", (f) => {
				if (this.notes.delete(f.path)) this.changed();
			}),
		);
		p.registerEvent(
			p.app.vault.on("rename", (f, old) => {
				const had = this.notes.delete(old);
				if (f instanceof TFile && f.extension === "md" && this.dateOf(f)) this.queue(f);
				else if (had) this.changed();
			}),
		);
		p.register(() => {
			if (this.timer !== null) window.clearTimeout(this.timer);
		});
		this.sig = this.signature();
		void this.reindex();
	}

	/** Settings changed: re-read everything if the daily-note location or the heading moved. */
	configChanged() {
		this.cache = null;
		const sig = this.signature();
		if (sig !== this.sig && this.ready) {
			this.sig = sig;
			void this.reindex();
		} else {
			this.notify();
		}
	}

	private signature(): string {
		const s = this.plugin.settings;
		const cfg = dailyConfig(this.plugin.app, s);
		return JSON.stringify([cfg.folder, cfg.format, s.workoutHeading, s.workoutsEnabled, s.healthEnabled, s.dietHeading]);
	}

	onChange(fn: () => void): () => void {
		this.listeners.add(fn);
		return () => this.listeners.delete(fn);
	}

	/** "YYYY-MM-DD" of a daily note, or null. */
	dateOf(file: TFile): string | null {
		const cfg = dailyConfig(this.plugin.app, this.plugin.settings);
		let rel = file.path.replace(/\.md$/, "");
		if (cfg.folder) rel = rel.startsWith(cfg.folder + "/") ? rel.slice(cfg.folder.length + 1) : "";
		for (const cand of [rel, file.basename]) {
			if (!cand) continue;
			const m = moment(cand, cfg.format, true);
			if (m.isValid()) return m.format(KEY);
		}
		// Folder or format not set up: plain ISO names anywhere still count.
		return /^\d{4}-\d{2}-\d{2}$/.test(file.basename) && moment(file.basename, KEY, true).isValid() ? file.basename : null;
	}

	async reindex() {
		this.notes.clear();
		if (this.reading) {
			const files = this.plugin.app.vault.getMarkdownFiles();
			for (const f of files) {
				const date = this.dateOf(f);
				if (date) await this.read(f, date);
			}
		}
		this.ready = true;
		this.records = new Set(this.stats().records);
		this.changed(false);
	}

	private async read(f: TFile, date: string) {
		const text = await this.plugin.app.vault.cachedRead(f);
		const s = this.plugin.settings;
		const entries = s.workoutsEnabled ? parseWorkouts(text, s.workoutHeading) : [];
		const h = s.healthEnabled ? parseHealth(text, s.dietHeading) : null;
		const health = h && !emptyDay(h) ? h : null;
		if (entries.length || health) this.notes.set(f.path, { mtime: f.stat.mtime, date, entries, health });
		else this.notes.delete(f.path);
	}

	private queue(file: TFile) {
		if (!this.ready || !this.reading) return;
		// Only daily notes matter (a renamed-away note is dropped in flush).
		if (!this.dateOf(file) && !this.notes.has(file.path)) return;
		const now = Date.now();
		if (!this.queued.size) this.firstQueued = now;
		this.queued.add(file.path);
		if (this.timer !== null) window.clearTimeout(this.timer);
		// Typing fires modify on every save: wait for a pause, but never more than 5 s.
		this.timer = window.setTimeout(() => void this.flush(), Math.min(1200, Math.max(0, 5000 - (now - this.firstQueued))));
	}

	/** Re-reads one file right away (after the dialog wrote to it). */
	async refresh(file: TFile) {
		const date = this.dateOf(file);
		if (date) await this.read(file, date);
		this.changed();
	}

	private async flush() {
		this.timer = null;
		const paths = [...this.queued];
		this.queued.clear();
		let touched = false;
		for (const path of paths) {
			const f = this.plugin.app.vault.getAbstractFileByPath(path);
			if (!(f instanceof TFile)) continue;
			const date = this.dateOf(f);
			const snap = () => JSON.stringify([this.notes.get(path)?.entries ?? [], this.notes.get(path)?.health ?? null]);
			const before = snap();
			if (date) await this.read(f, date);
			else this.notes.delete(path);
			if (snap() !== before) touched = true;
		}
		if (touched) this.changed();
	}

	private changed(celebrate = true) {
		this.cache = null;
		if (celebrate && this.enabled) {
			const now = this.stats().records;
			const fresh = now.filter((r) => !this.records.has(r));
			if (fresh.length) {
				new Notice(`Новый рекорд: ${fresh.join(", ")}!`);
				this.plugin.ascii.celebrateSource("camp");
			}
			this.records = new Set(now);
		}
		this.notify();
	}

	private notify() {
		this.listeners.forEach((fn) => fn());
		this.plugin.ascii.redraw();
		this.plugin.profile.scheduleRefresh();
		this.plugin.survivor.trainingChanged();
	}

	healthLog(): HealthLog {
		const out: HealthLog = {};
		for (const n of this.notes.values()) {
			if (!n.health) continue;
			const d = (out[n.date] ??= { meals: [] });
			const h = n.health;
			if (h.weight !== undefined) d.weight = h.weight;
			for (const k of ["kcal", "protein", "fat", "carbs", "water"] as const) if (h[k] !== undefined) d[k] = (d[k] ?? 0) + h[k]!;
			d.meals.push(...h.meals);
		}
		return out;
	}

	weight(): WeightStats | null {
		return weightStats(this.healthLog(), todayKey(), this.plugin.settings.weightGoal);
	}

	diet(): DietStats {
		const s = this.plugin.settings;
		return dietStats(this.healthLog(), todayKey(), { kcal: s.calorieGoal, protein: s.proteinGoal, water: s.waterGoal });
	}

	/** Writes today's weight (replacing an earlier value of the day). */
	async setWeight(date: string, kg: number): Promise<TFile> {
		const p = this.plugin;
		const file = await ensureDaily(p.app, p.settings, date);
		await p.app.vault.process(file, (text) => setWeightLine(text, p.settings.dietHeading, kg, insertWorkoutLine));
		await this.refresh(file);
		return file;
	}

	/** Appends a line under a heading of the day's note. */
	async addLine(date: string, heading: string, line: string): Promise<TFile> {
		const p = this.plugin;
		const file = await ensureDaily(p.app, p.settings, date);
		await p.app.vault.process(file, (text) => insertWorkoutLine(text, heading, line));
		await this.refresh(file);
		return file;
	}

	log(): WorkoutLog {
		const out: WorkoutLog = {};
		for (const n of this.notes.values()) if (n.entries.length) (out[n.date] ??= []).push(...n.entries);
		return out;
	}

	stats(): WorkoutStats {
		const today = todayKey();
		if (!this.cache || this.cacheDay !== today) {
			this.cache = workoutStats(this.log(), today, this.plugin.settings.workoutRest);
			this.cacheDay = today;
		}
		return this.cache;
	}

	/** Daily note file for a date that has workouts (or any daily note). */
	fileFor(date: string): TFile | null {
		for (const [path, n] of this.notes) {
			if (n.date !== date) continue;
			const f = this.plugin.app.vault.getAbstractFileByPath(path);
			if (f instanceof TFile) return f;
		}
		return findDaily(this.plugin.app, this.plugin.settings, date);
	}

	async openDay(date: string, line?: number) {
		const f = this.fileFor(date);
		if (f) await this.plugin.app.workspace.getLeaf(false).openFile(f, line !== undefined ? { eState: { line } } : undefined);
		else await openDaily(this.plugin.app, this.plugin.settings, date);
	}

	/** Appends a workout line to the day's note (creating it if needed). */
	async add(date: string, line: string): Promise<TFile> {
		const p = this.plugin;
		const file = await ensureDaily(p.app, p.settings, date);
		await p.app.vault.process(file, (text) => insertWorkoutLine(text, p.settings.workoutHeading, line));
		await this.refresh(file);
		return file;
	}

	/** The campfire for ASCII players. */
	readonly source: SceneSource = {
		name: "camp",
		smooth: true,
		fireworks: true,
		frame: (t, fw) => campScene(this.stats(), t, fw),
		pixels: (t, fw, q) => campPixels(this.stats(), t, fw, q),
		phrase: (seed) => {
			const s = this.plugin.settings;
			return trainingPhrase(this.stats(), seed, { good: splitLines(s.workoutGood), lazy: splitLines(s.workoutLazy) });
		},
	};

	/** Known exercise names, most recent first. */
	names(): string[] {
		return this.stats().exercises.map((x) => x.name);
	}
}

// ------------------------------------------------------------ helpers

function heatOf(entries: WorkoutEntry[] | undefined): 0 | 1 | 2 | 3 | 4 {
	const sets = (entries ?? []).reduce((a, e) => a + e.sets.length, 0);
	if (!sets) return 0;
	if (sets >= 16) return 4;
	if (sets >= 9) return 3;
	if (sets >= 4) return 2;
	return 1;
}

/** "Отжимания 3×15 · Приседания 4×20" */
export function summarize(entries: WorkoutEntry[], max = 4): string {
	const parts = entries.slice(0, max).map((e) => `${e.name} ${formatSets(e.sets, e.unit, e.weight)}`);
	if (entries.length > max) parts.push(`ещё ${entries.length - max}`);
	return parts.join(" · ");
}

/** Counts up from 0 to `to` (instant without animations). */
function countUp(el: HTMLElement, to: number, animate: boolean, fmt: (n: number) => string = (n) => Math.round(n).toLocaleString("ru-RU")) {
	if (!animate || !Number.isFinite(to) || to <= 0) {
		el.textContent = Number.isFinite(to) ? fmt(to) : "—";
		return;
	}
	const t0 = performance.now();
	const dur = 700;
	const tick = (t: number) => {
		const k = Math.min(1, (t - t0) / dur);
		el.textContent = fmt(to * (1 - Math.pow(1 - k, 3)));
		if (k < 1 && el.isConnected) requestAnimationFrame(tick);
	};
	el.textContent = fmt(0);
	requestAnimationFrame(tick);
}

function weekLabel(i: number): string {
	const start = moment().startOf("isoWeek").subtract(WEEKS - 1 - i, "weeks");
	return `неделя с ${start.format("D MMM")}`;
}

/** Eight bars, one per week, growing in turn. */
function weekBars(parent: HTMLElement, x: ExerciseStats) {
	const max = Math.max(...x.weeks, 1);
	const svg = document.createElementNS(SVG_NS, "svg");
	svg.setAttribute("viewBox", `0 0 ${WEEKS * 10} 32`);
	svg.setAttribute("class", "fh-wk-bars");
	svg.setAttribute("preserveAspectRatio", "none");
	x.weeks.forEach((v, i) => {
		const h = v > 0 ? Math.max(2, (v / max) * 30) : 1;
		const r = document.createElementNS(SVG_NS, "rect");
		r.setAttribute("x", String(i * 10 + 1.5));
		r.setAttribute("y", String(32 - h));
		r.setAttribute("width", "7");
		r.setAttribute("height", String(h));
		r.setAttribute("rx", "1.5");
		r.setAttribute("class", i === WEEKS - 1 ? "is-now" : v > 0 ? "" : "is-empty");
		r.style.setProperty("--i", String(i));
		const title = document.createElementNS(SVG_NS, "title");
		title.textContent = `${weekLabel(i)}: ${formatAmount(v, x.unit)}`;
		r.appendChild(title);
		svg.appendChild(r);
	});
	parent.appendChild(svg);
}

function trend(x: ExerciseStats): { cls: string; text: string; tip: string } {
	const a = x.thisWeek;
	const b = x.lastWeek;
	if (!a && !b) return { cls: "is-flat", text: "—", tip: "Не было две недели" };
	if (!b) return { cls: "is-up", text: "▲ новое", tip: "В предыдущие 7 дней не было" };
	const pct = Math.round(((a - b) / b) * 100);
	if (pct === 0) return { cls: "is-flat", text: "= 0%", tip: "Как в предыдущие 7 дней" };
	return { cls: pct > 0 ? "is-up" : "is-down", text: `${pct > 0 ? "▲" : "▼"} ${Math.abs(pct)}%`, tip: `Последние 7 дней: ${formatAmount(a, x.unit)}, предыдущие 7: ${formatAmount(b, x.unit)}` };
}

/** Text bar for the terminal: "▁▃▅█". */
export function blockBars(values: number[]): string {
	const max = Math.max(...values, 0);
	return values.map((v) => (v <= 0 || max <= 0 ? "·" : BLOCKS[Math.max(1, Math.round((v / max) * 8))])).join("");
}

function fireState(st: WorkoutStats): { label: string; cls: string } {
	if (st.days === 0) return { label: "не разведён", cls: "is-cold" };
	if (st.streak === 0) return { label: "погас", cls: "is-out" };
	if (st.trainedToday) return { label: "пылает", cls: "is-hot" };
	if (st.idle >= st.rest + 1) return { label: "тлеет — последний день", cls: "is-embers" };
	return { label: "горит", cls: "is-lit" };
}

// ------------------------------------------------------------ dialog

type UnitChoice = "reps" | "sec" | "min" | "m" | "km";
const UNIT_LABEL: Record<UnitChoice, string> = { reps: "раз", sec: "сек", min: "мин", m: "м", km: "км" };

export class AddWorkoutModal extends Modal {
	constructor(private plugin: FolderHubPlugin, private date = todayKey(), private preset?: string) {
		super(plugin.app);
	}

	onOpen() {
		const tr = this.plugin.workouts;
		const st = tr.stats();
		const { contentEl } = this;
		contentEl.addClass("fh-wo-modal");
		const d = moment(this.date, KEY);
		this.titleEl.setText(this.date === todayKey() ? "Тренировка сегодня" : `Тренировка — ${d.format("D MMMM")}`);

		const form = contentEl.createEl("form", { cls: "fh-wo-form" });
		const field = (label: string, cls = "") => {
			const l = form.createEl("label", { cls: `fh-wo-field ${cls}` });
			l.createSpan({ cls: "fh-wo-label", text: label });
			return l;
		};
		const nameIn = field("Упражнение", "is-wide").createEl("input", { type: "text", attr: { list: "fh-wo-names", placeholder: "Отжимания", autocomplete: "off" } });
		const dl = form.createEl("datalist", { attr: { id: "fh-wo-names" } });
		for (const n of tr.names()) dl.createEl("option", { attr: { value: n } });
		const setsIn = field("Заходов").createEl("input", { type: "number", attr: { min: "1", max: "50", value: "3", inputmode: "numeric" } });
		const amountIn = field("По").createEl("input", { type: "number", attr: { min: "0", step: "any", value: "10", inputmode: "decimal" } });
		const unitSel = field("Единица").createEl("select");
		for (const [v, t] of Object.entries(UNIT_LABEL)) unitSel.createEl("option", { text: t, attr: { value: v } });
		unitSel.value = "reps";
		const weightIn = field("Вес, кг").createEl("input", { type: "number", attr: { min: "0", step: "any", placeholder: "—", inputmode: "decimal" } });

		// Quick picks: the latest exercises with their last sets.
		if (st.exercises.length) {
			const chips = contentEl.createDiv({ cls: "fh-wo-chips" });
			chips.createSpan({ cls: "fh-muted", text: "Недавние:" });
			for (const x of st.exercises.slice(0, 8)) {
				const last = x.recent[0];
				const b = chips.createEl("button", { cls: "fh-wo-chip", text: x.name, attr: { type: "button" } });
				setTooltip(b, `В прошлый раз: ${formatSets(last.sets, x.unit, last.weight)}`);
				b.addEventListener("click", () => {
					nameIn.value = x.name;
					setsIn.value = String(last.sets.length);
					const amt = Math.max(...last.sets);
					if (x.unit === "sec") {
						const min = amt >= 120 && amt % 60 === 0;
						unitSel.value = min ? "min" : "sec";
						amountIn.value = String(min ? amt / 60 : amt);
					} else if (x.unit === "m") {
						const km = amt >= 1000;
						unitSel.value = km ? "km" : "m";
						amountIn.value = String(km ? amt / 1000 : amt);
					} else {
						unitSel.value = "reps";
						amountIn.value = String(amt);
					}
					weightIn.value = last.weight ? String(last.weight) : "";
					update();
				});
			}
		}

		const preview = contentEl.createDiv({ cls: "fh-wo-preview" });
		const where = contentEl.createDiv({ cls: "fh-muted fh-wo-where" });
		const heading = this.plugin.settings.workoutHeading || "Тренировка";
		where.setText(`Строка попадёт в заметку дня под заголовок «${heading}».`);
		const buttons = contentEl.createDiv({ cls: "modal-button-container" });
		const ok = buttons.createEl("button", { cls: "mod-cta", text: "Записать" });
		buttons.createEl("button", { text: "Отмена" }).addEventListener("click", () => this.close());

		const line = (): string | null => {
			const name = nameIn.value.replace(/[:\n]/g, " ").trim();
			const sets = Math.round(Number(setsIn.value));
			const amount = Number(amountIn.value);
			const weight = Number(weightIn.value) || undefined;
			if (!name || !(sets >= 1 && sets <= 50) || !(amount > 0)) return null;
			const unit = (unitSel.value in UNIT_LABEL ? unitSel.value : "reps") as UnitChoice;
			return formatWorkout(name, sets, amount, unit, weight);
		};
		const update = () => {
			const l = line();
			preview.setText(l ?? "Заполните упражнение и цифры");
			preview.toggleClass("is-empty", !l);
			ok.disabled = !l;
		};
		const submit = async () => {
			const l = line();
			if (!l) return;
			ok.disabled = true;
			try {
				await tr.add(this.date, l);
				new Notice(`Записано: ${l.replace(/^- /, "")}`);
				this.close();
			} catch (e) {
				console.error(e);
				new Notice("Не удалось записать тренировку");
				ok.disabled = false;
			}
		};
		[nameIn, setsIn, amountIn, weightIn].forEach((i) => i.addEventListener("input", update));
		unitSel.addEventListener("change", update);
		form.addEventListener("submit", (e) => {
			e.preventDefault();
			void submit();
		});
		ok.addEventListener("click", () => void submit());
		if (this.preset) nameIn.value = this.preset;
		update();
		window.setTimeout(() => nameIn.focus(), 30);
	}

	onClose() {
		this.contentEl.empty();
	}
}

// ------------------------------------------------------------ the view

type Section = "train" | "weight" | "diet";
const SECTIONS: [Section, string, string][] = [
	["train", "Тренировки", "dumbbell"],
	["weight", "Вес", "scale"],
	["diet", "Питание", "utensils"],
];
const sectionOf = new Map<string, Section>();

/** The statistics: tabs Тренировки / Вес / Питание. Used by the view and the calendar. */
export class StatsPanel {
	private rendered = false;

	constructor(private plugin: FolderHubPlugin, readonly root: HTMLElement, private key: string) {
		root.addEventListener("fh-stats-rerender", () => this.render());
	}

	get section(): Section {
		return sectionOf.get(this.key) ?? "train";
	}

	render() {
		const p = this.plugin;
		const root = this.root;
		const scroller = root.closest(".view-content") ?? root;
		const scroll = scroller.scrollTop;
		root.empty();
		root.addClass("fh-stats");
		const animated = p.settings.animations && !p.motionReduced();
		// Entrance animations only the first time; live updates just swap the numbers.
		const anim = animated && !this.rendered;
		root.toggleClass("fh-no-anim", !animated);
		root.toggleClass("fh-stats-live", this.rendered);
		this.rendered = true;

		const seg = root.createDiv({ cls: "fh-seg" });
		for (const [id, label, icon] of SECTIONS) {
			const b = seg.createEl("button", { cls: "fh-seg-btn" + (id === this.section ? " is-active" : "") });
			setIcon(b.createSpan({ cls: "fh-seg-icon" }), icon);
			b.createSpan({ text: label });
			b.addEventListener("click", () => {
				if (id === this.section) return;
				sectionOf.set(this.key, id);
				this.rendered = false;
				this.render();
			});
		}
		if (this.section === "weight") renderWeight(root, p, anim);
		else if (this.section === "diet") renderDiet(root, p, anim);
		else renderTrain(root, p, anim);
		scroller.scrollTop = scroll;
	}
}

export class StatsView extends ItemView {
	private unsub: (() => void) | null = null;
	private panel!: StatsPanel;

	constructor(leaf: WorkspaceLeaf, private plugin: FolderHubPlugin) {
		super(leaf);
	}

	getViewType() {
		return VIEW_TYPE_STATS;
	}
	getDisplayText() {
		return "Статистика";
	}
	getIcon() {
		return "dumbbell";
	}

	async onOpen() {
		this.contentEl.addClass("fh-cal");
		this.panel = new StatsPanel(this.plugin, this.contentEl, "view");
		this.render();
		let t: number | null = null;
		this.unsub = this.plugin.workouts.onChange(() => {
			if (t !== null) window.clearTimeout(t);
			t = window.setTimeout(() => {
				t = null;
				this.render();
			}, 150);
		});
		this.register(() => {
			if (t !== null) window.clearTimeout(t);
		});
		let day = todayKey();
		this.registerInterval(
			window.setInterval(() => {
				if (todayKey() !== day) {
					day = todayKey();
					this.render();
				}
			}, 60_000),
		);
	}

	async onClose() {
		this.unsub?.();
		this.contentEl.empty();
	}

	render() {
		this.panel.render();
	}
}

function renderTrain(root: HTMLElement, p: FolderHubPlugin, anim: boolean) {
	const tr = p.workouts;
	if (!tr.enabled) {
		const card = root.createDiv({ cls: "fh-card" });
		card.createDiv({ cls: "fh-title", text: "Тренировки выключены" });
		card.createDiv({ cls: "fh-muted", text: "Включите их в настройках ObsOrg → «Тренировки»." });
		const b = card.createEl("button", { cls: "mod-cta", text: "Включить" });
		b.addEventListener("click", async () => {
			p.settings.workoutsEnabled = true;
			await p.saveSettings();
		});
		return;
	}
	const st = tr.stats();
	const fire = fireState(st);

	// --- campfire + numbers
	const hero = root.createDiv({ cls: `fh-card fh-stats-hero ${fire.cls}` });
	const head = hero.createDiv({ cls: "fh-row-between" });
	const t = head.createDiv({ cls: "fh-title fh-stats-title" });
	setIcon(t.createSpan({ cls: "fh-stats-flame" }), "flame");
	t.createSpan({ text: `Костёр ${fire.label}` });
	const add = head.createEl("button", { cls: "mod-cta fh-stats-add" });
	setIcon(add.createSpan(), "plus");
	add.createSpan({ text: "Тренировка" });
	add.addEventListener("click", () => new AddWorkoutModal(p).open());
	new AsciiPlayer(hero.createDiv({ cls: "fh-camp-wrap" }), p.ascii, { source: tr.source, key: "stats-camp", cls: "fh-camp" });

	const tiles = hero.createDiv({ cls: "fh-stats-tiles" });
	const tile = (label: string, value: number, sub: string, tip: string, i: number) => {
		const el = tiles.createDiv({ cls: "fh-stats-tile" });
		el.style.setProperty("--i", String(i));
		setTooltip(el, tip);
		countUp(el.createDiv({ cls: "fh-stats-num" }), value, anim);
		el.createDiv({ cls: "fh-stats-label", text: label });
		el.createDiv({ cls: "fh-muted", text: sub });
	};
	tile("серия", st.streak, pluralRu(st.streak, TIMES), `Тренировки подряд с перерывами не больше ${st.rest} ${pluralRu(st.rest, DAYS)}`, 0);
	tile("за 7 дней", st.week, pluralRu(st.week, DAYS), "Дней с тренировкой за последнюю неделю", 1);
	tile("всего", st.days, pluralRu(st.days, TIMES), "Дней с тренировкой за всё время", 2);
	tile("лучшая серия", st.bestStreak, pluralRu(st.bestStreak, TIMES), "Самая длинная серия", 3);
	if (st.idle > 0 && Number.isFinite(st.idle)) {
		hero.createDiv({ cls: "fh-stats-idle", text: `Последняя тренировка ${st.idle === 1 ? "вчера" : `${st.idle} ${pluralRu(st.idle, DAYS)} назад`}` });
	}

	// --- today
	const today = root.createDiv({ cls: "fh-card fh-stats-today" });
	const th = today.createDiv({ cls: "fh-row-between" });
	th.createDiv({ cls: "fh-title", text: "Сегодня" });
	const open = th.createEl("button", { cls: "fh-stats-link", text: "Заметка дня" });
	open.addEventListener("click", () => void tr.openDay(todayKey()));
	if (!st.todayEntries.length) {
		today.createDiv({ cls: "fh-muted", text: "Тренировки ещё не было. Запишите её строкой в заметке дня, например «- Отжимания: Заходов 3 по 15», или кнопкой выше." });
	} else {
		const list = today.createDiv({ cls: "fh-stats-entries" });
		st.todayEntries.forEach((e, i) => {
			const row = list.createDiv({ cls: "fh-stats-entry" });
			row.style.setProperty("--i", String(i));
			row.createSpan({ cls: "fh-stats-entry-name", text: e.name });
			row.createSpan({ cls: "fh-stats-entry-sets", text: formatSets(e.sets, e.unit, e.weight) });
			if (st.records.includes(e.name)) row.createSpan({ cls: "fh-stats-pr", text: "рекорд" });
			row.addEventListener("click", () => void tr.openDay(todayKey(), e.line));
		});
	}

	// --- 12-week activity
	const act = root.createDiv({ cls: "fh-card fh-stats-activity" });
	act.createDiv({ cls: "fh-title", text: "Активность" });
	const log = tr.log();
	const grid = act.createDiv({ cls: "fh-act-grid" });
	const weeks = 12;
	const start = moment().startOf("isoWeek").subtract(weeks - 1, "weeks");
	const todayK = todayKey();
	const cells: HTMLElement[][] = [];
	let origin: [number, number] | undefined;
	for (let w = 0, i = 0; w < weeks; w++) {
		const col = grid.createDiv({ cls: "fh-act-col" });
		cells.push([]);
		for (let d = 0; d < 7; d++, i++) {
			const k = start.clone().add(w * 7 + d, "days").format(KEY);
			const cell = col.createDiv({ cls: `fh-act-cell fh-act-${heatOf(log[k])}` });
			cells[w].push(cell);
			cell.style.setProperty("--i", String(i));
			if (k > todayK) cell.addClass("is-future");
			if (k === todayK) {
				cell.addClass("is-today");
				origin = [w, d];
			}
			const entries = log[k];
			const fire = !!entries && fireDay(entries.map((e) => e.name));
			if (fire) cell.addClass("is-fire");
			setTooltip(cell, `${moment(k, KEY).format("D MMMM, dd")}${entries?.length ? `: ${summarize(entries)}` : " — отдых"}${fire ? " · горит: больше трёх упражнений" : ""}`);
			if (k <= todayK) cell.addEventListener("click", () => void tr.openDay(k));
		}
	}
	// Pixel mercury ripple over the grid (stops by itself when the view re-renders).
	if (p.settings.workoutMercury && p.settings.animations && !p.motionReduced()) mercuryRipple(grid, cells, origin);
	else for (const col of cells) for (const cell of col) if (cell.hasClass("is-fire")) stillFire(cell);

	// --- exercises
	const ex = root.createDiv({ cls: "fh-card fh-stats-ex" });
	ex.createDiv({ cls: "fh-title", text: `Упражнения${st.exercises.length ? ` · ${st.exercises.length}` : ""}` });
	if (!st.exercises.length) ex.createDiv({ cls: "fh-muted", text: "Пока пусто. Статистика появится после первой записанной тренировки." });
	st.exercises.slice(0, 30).forEach((x, i) => {
		const row = ex.createDiv({ cls: "fh-ex" + (x.prToday ? " is-pr" : "") });
		row.style.setProperty("--i", String(i));
		const top = row.createDiv({ cls: "fh-ex-top" });
		const name = top.createDiv({ cls: "fh-ex-name", text: x.name });
		if (x.prToday) name.createSpan({ cls: "fh-stats-pr", text: "рекорд" });
		const tr0 = trend(x);
		const trendEl = top.createDiv({ cls: `fh-ex-trend ${tr0.cls}`, text: tr0.text });
		setTooltip(trendEl, tr0.tip);
		const mid = row.createDiv({ cls: "fh-ex-mid" });
		weekBars(mid, x);
		const nums = mid.createDiv({ cls: "fh-ex-nums" });
		const num = (label: string, value: string, tip?: string) => {
			const n = nums.createDiv({ cls: "fh-ex-num" });
			n.createDiv({ cls: "fh-ex-num-v", text: value });
			n.createDiv({ cls: "fh-ex-num-l", text: label });
			if (tip) setTooltip(n, tip);
		};
		num("всего", formatAmount(x.total, x.unit), `${x.sets} ${pluralRu(x.sets, ["заход", "захода", "заходов"])} за ${x.days} ${pluralRu(x.days, DAYS)}`);
		num("лучший заход", formatAmount(x.bestSet, x.unit));
		num("лучший день", formatAmount(x.bestDay.total, x.unit), moment(x.bestDay.date, KEY).format("D MMMM YYYY"));
		if (x.bestWeight) num("макс. вес", `${x.bestWeight} кг`);
		const recent = row.createDiv({ cls: "fh-ex-recent" });
		for (const r of x.recent.slice(0, 4)) {
			const chip = recent.createSpan({ cls: "fh-ex-chip", text: `${moment(r.date, KEY).format("D MMM")} · ${formatSets(r.sets, x.unit, r.weight)}` });
			chip.addEventListener("click", () => void tr.openDay(r.date));
		}
		const more = recent.createEl("button", { cls: "fh-ex-again", attr: { "aria-label": "Записать ещё раз сегодня" } });
		setIcon(more, "plus");
		more.addEventListener("click", () => new AddWorkoutModal(p, todayKey(), x.name).open());
	});

	// --- recent days
	const days = Object.keys(log)
		.filter((k) => k <= todayK)
		.sort()
		.reverse()
		.slice(0, 10);
	if (days.length) {
		const rec = root.createDiv({ cls: "fh-card fh-stats-recent" });
		rec.createDiv({ cls: "fh-title", text: "Недавние тренировки" });
		const list = rec.createEl("ul", { cls: "fh-note-list fh-stats-days" });
		days.forEach((k, i) => {
			const li = list.createEl("li");
			li.style.setProperty("--i", String(i));
			const a = li.createEl("a", { cls: "internal-link", text: moment(k, KEY).format("D MMMM, dd") });
			a.addEventListener("click", (e) => {
				e.preventDefault();
				void tr.openDay(k);
			});
			li.createSpan({ cls: "fh-muted", text: ` — ${summarize(log[k])}` });
		});
	}

	// --- writing, for the full picture
	const w = root.createDiv({ cls: "fh-card fh-stats-writing" });
	w.createDiv({ cls: "fh-title", text: "Письмо" });
	const words = p.wordStats[todayK]?.added ?? 0;
	const goal = p.settings.dailyGoal;
	const streak = computeStreak(p.wordStats, todayK, goal);
	let week = 0;
	for (let k = 0; k < 7; k++) week += p.wordStats[addDays(todayK, -k)]?.added ?? 0;
	const wl = w.createDiv({ cls: "fh-stats-wrow" });
	wl.createSpan({ text: `Сегодня ${words.toLocaleString("ru-RU")}${goal > 0 ? ` / ${goal.toLocaleString("ru-RU")}` : ""} ${pluralRu(words, WORDS)}` });
	wl.createSpan({ cls: "fh-muted", text: `За неделю ${week.toLocaleString("ru-RU")} · серия ${streak} ${pluralRu(streak, DAYS)}` });

}

// ------------------------------------------------------------ calendar card

/** Campfire card for the calendar. */
export function renderTrainCard(card: HTMLElement, plugin: FolderHubPlugin) {
	const tr = plugin.workouts;
	const st = tr.stats();
	const fire = fireState(st);
	card.empty();
	card.className = `fh-card fh-train-card ${fire.cls}`;
	const head = card.createDiv({ cls: "fh-row-between" });
	const t = head.createDiv({ cls: "fh-title fh-stats-title" });
	setIcon(t.createSpan({ cls: "fh-stats-flame" }), "flame");
	t.createSpan({ text: st.streak ? `Тренировки · серия ${st.streak}` : "Тренировки" });
	const btns = head.createDiv({ cls: "fh-train-btns" });
	const add = btns.createEl("button", { cls: "clickable-icon", attr: { "aria-label": "Добавить тренировку" } });
	setIcon(add, "plus");
	add.addEventListener("click", () => new AddWorkoutModal(plugin).open());
	const stats = btns.createEl("button", { cls: "clickable-icon", attr: { "aria-label": "Статистика" } });
	setIcon(stats, "bar-chart-3");
	stats.addEventListener("click", () => void plugin.activateStats());
	new AsciiPlayer(card, plugin.ascii, { source: tr.source, key: "calendar-camp", cls: "fh-camp" });
	card.createDiv({ cls: "fh-muted fh-train-today", text: st.todayEntries.length ? `Сегодня: ${summarize(st.todayEntries, 3)}` : `Костёр ${fire.label}` });
}

/** Workouts of a day for the calendar's day card. */
export function renderDayWorkouts(el: HTMLElement, plugin: FolderHubPlugin, date: string) {
	const tr = plugin.workouts;
	if (!tr.enabled) return;
	const entries = tr.log()[date];
	if (!entries?.length) {
		if (date === todayKey()) {
			const b = el.createEl("button", { cls: "fh-train-add" });
			setIcon(b.createSpan(), "dumbbell");
			b.createSpan({ text: "Добавить тренировку" });
			b.addEventListener("click", () => new AddWorkoutModal(plugin, date).open());
		}
		return;
	}
	el.createDiv({ cls: "fh-subtitle", text: `Тренировка (${entries.length})` });
	const list = el.createEl("ul", { cls: "fh-note-list fh-train-list" });
	entries.forEach((e, i) => {
		const li = list.createEl("li");
		li.style.setProperty("--i", String(i));
		const a = li.createEl("a", { cls: "internal-link", text: e.name });
		a.addEventListener("click", (ev) => {
			ev.preventDefault();
			void tr.openDay(date, e.line);
		});
		li.createSpan({ cls: "fh-muted", text: ` ${formatSets(e.sets, e.unit, e.weight)}` });
	});
}

// ------------------------------------------------------------ terminal tab

export function renderTraining(body: HTMLElement, plugin: FolderHubPlugin) {
	const tr = plugin.workouts;
	if (!tr.enabled) {
		body.createDiv({ cls: "fh-term-h", text: "ТРЕНИРОВКИ" });
		body.createDiv({ cls: "fh-term-note", text: "Модуль тренировок выключен (настройки → «Тренировки»)." });
		return;
	}
	const st = tr.stats();
	const fire = fireState(st);
	const grid = body.createDiv({ cls: "fh-term-train" });
	const left = grid.createDiv({ cls: "fh-term-train-fire" });
	left.createDiv({ cls: "fh-term-h", text: `КОСТЁР · ${fire.label.toUpperCase()}` });
	new AsciiPlayer(left, plugin.ascii, { source: tr.source, cls: "fh-term-ascii", key: "terminal-camp" });

	const right = grid.createDiv({ cls: "fh-term-train-nums" });
	right.createDiv({ cls: "fh-term-h", text: "ПОКАЗАТЕЛИ" });
	const rows: [string, string][] = [
		["СЕРИЯ", `${st.streak} ${pluralRu(st.streak, TIMES).toUpperCase()}`],
		["ЗА 7 ДНЕЙ", `${st.week}/7`],
		["ВСЕГО", String(st.days)],
		["ЛУЧШАЯ СЕРИЯ", String(st.bestStreak)],
		["ПРОСТОЙ", !Number.isFinite(st.idle) ? "—" : st.idle === 0 ? "НЕТ" : `${st.idle} ${pluralRu(st.idle, DAYS).toUpperCase()}`],
		["ОТДЫХ МЕЖДУ", `ДО ${st.rest} ${pluralRu(st.rest, DAYS).toUpperCase()}`],
	];
	const tbl = right.createDiv({ cls: "fh-term-inv" });
	for (const [k, v] of rows) {
		const row = tbl.createDiv({ cls: "fh-term-inv-row fh-term-train-row" });
		row.createSpan({ cls: "fh-term-inv-name", text: k });
		row.createSpan({ cls: "fh-term-inv-count", text: v });
	}
	const body2 = terminalBody(plugin);
	if (body2.length) {
		right.createDiv({ cls: "fh-term-h", text: "ТЕЛО" });
		const t2 = right.createDiv({ cls: "fh-term-inv" });
		for (const [k, v] of body2) {
			const row = t2.createDiv({ cls: "fh-term-inv-row fh-term-train-row" });
			row.createSpan({ cls: "fh-term-inv-name", text: k });
			row.createSpan({ cls: "fh-term-inv-count", text: v });
		}
	}
	const add = right.createEl("button", { cls: "fh-term-action fh-term-train-add", text: "+ ЗАПИСАТЬ ТРЕНИРОВКУ" });
	add.addEventListener("click", (e) => {
		e.preventDefault();
		new AddWorkoutModal(plugin).open();
	});

	body.createDiv({ cls: "fh-term-h", text: `УПРАЖНЕНИЯ · ${WEEKS} НЕДЕЛЬ` });
	const list = body.createDiv({ cls: "fh-term-list fh-term-ex" });
	if (!st.exercises.length) list.createDiv({ cls: "fh-term-note", text: "Записей нет. Пример строки в заметке дня: «- Отжимания: Заходов 3 по 15»." });
	st.exercises.slice(0, 16).forEach((x, i) => {
		const row = list.createDiv({ cls: "fh-term-ex-row" + (x.prToday ? " is-pr" : "") });
		row.style.setProperty("--i", String(i));
		row.createSpan({ cls: "fh-term-ex-name", text: x.name });
		row.createSpan({ cls: "fh-term-ex-bars", text: blockBars(x.weeks), attr: { "aria-label": `По неделям: ${x.weeks.map((v) => formatAmount(v, x.unit)).join(", ")}` } });
		row.createSpan({ cls: "fh-term-ex-total", text: formatAmount(x.total, x.unit) });
		row.createSpan({ cls: "fh-term-dim", text: `MAX ${formatAmount(x.bestSet, x.unit, true)}${x.prToday ? " ★" : ""}` });
		row.addEventListener("click", () => void tr.openDay(x.last));
	});
	if (st.todayEntries.length) {
		body.createDiv({ cls: "fh-term-h", text: "СЕГОДНЯ" });
		const today = body.createDiv({ cls: "fh-term-list" });
		for (const e of st.todayEntries) {
			const row = today.createDiv({ cls: "fh-term-link" });
			row.createSpan({ text: e.name });
			row.createSpan({ cls: "fh-term-dim", text: formatSets(e.sets, e.unit, e.weight) });
			row.addEventListener("click", () => void tr.openDay(todayKey(), e.line));
		}
	}
}
