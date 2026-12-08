// Data for the Android home-screen widgets (the "ObsOrg Виджеты" app in
// android/). Obsidian plugins cannot draw widgets themselves, so on the phone
// the plugin writes a small JSON file next to its own files; the widget app
// reads it from the vault folder. The campfire frames are drawn here, so the
// widget shows exactly the same scene as the plugin.

import { Platform } from "obsidian";
import type FolderHubPlugin from "./main";
import { campLayers } from "./camp";
import { WorkoutLog, WorkoutStats, fireLevel } from "./workout";
import { summarize } from "./workout-view";
import { StatsData, computeStreak } from "./words";

export const WIDGET_FILE = "widget.json";
export const WIDGET_VERSION = 1;
/** Frames in the widget's loop and fine ticks between them (125 ms each). */
export const WIDGET_FRAMES = 8;
export const WIDGET_STEP = 3;
/** The small widget shows the middle of the scene: board edge, fire, trainee. */
export const COMPACT = { col: 1, row: 10, cols: 54, rows: 19 };
/** Rough fire area for widget apps older than 1.26.2 (newer ones use the masks). */
export const FIRE_BOX = { col: 18, row: 0, cols: 25, rows: 30 };

export interface WidgetDay {
	d: number;
	words: number;
	goal: boolean;
	/** Sets done that day (0 = no workout). */
	sets: number;
}

export interface WidgetData {
	v: number;
	at: number;
	vault: string;
	date: string;
	camp: {
		cols: number;
		rows: number;
		frames: string[];
		/** Per frame, what drew each character: "f" fire, "g" its glow, "." the rest. */
		masks: string[];
		compact: { col: number; row: number; cols: number; rows: number; frames: string[]; masks: string[] };
		fireBox: { col: number; row: number; cols: number; rows: number };
		stepMs: number;
		streak: number;
		best: number;
		fire: number;
		trainedToday: boolean;
		idle: number | null;
		week: number;
		today: string;
		records: string[];
		phrases: string[];
	};
	words: { today: number; goal: number; streak: number };
	month: { year: number; month: number; firstWeekday: number; days: WidgetDay[] };
}

/** Rows `row..row+rows` and columns `col..col+cols` of an ASCII frame. */
export function crop(frame: string, col: number, row: number, cols: number, rows: number): string {
	return frame
		.split("\n")
		.slice(row, row + rows)
		.map((l) => [...l].slice(col, col + cols).join("").padEnd(cols, " "))
		.join("\n");
}

export interface WidgetInput {
	now: Date;
	vault: string;
	stats: WorkoutStats;
	log: WorkoutLog;
	words: StatsData;
	goal: number;
	phrase: (seed: number) => string;
}

/** "YYYY-MM-DD" in local time. */
function keyOf(d: Date): string {
	return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Builds the widget file: pure, so it can be tested. */
export function buildWidgetData(inp: WidgetInput): WidgetData {
	const { now, stats, log, words, goal } = inp;
	const today = keyOf(now);
	const frames: string[] = [];
	const masks: string[] = [];
	for (let i = 0; i < WIDGET_FRAMES; i++) {
		const l = campLayers(stats, i * WIDGET_STEP);
		frames.push(l.text);
		masks.push(l.mask);
	}
	const cut = (f: string) => crop(f, COMPACT.col, COMPACT.row, COMPACT.cols, COMPACT.rows);
	const first = frames[0].split("\n");
	const seed = Math.floor(now.getTime() / 60000);
	const phrases: string[] = [];
	for (let i = 0; i < 6 && phrases.length < 4; i++) {
		const p = inp.phrase(seed + i * 7);
		if (!phrases.includes(p)) phrases.push(p);
	}

	const year = now.getFullYear();
	const month = now.getMonth();
	const daysIn = new Date(year, month + 1, 0).getDate();
	const days: WidgetDay[] = [];
	for (let d = 1; d <= daysIn; d++) {
		const key = keyOf(new Date(year, month, d));
		const w = words[key]?.added ?? 0;
		days.push({ d, words: w, goal: goal > 0 && w >= goal, sets: (log[key] ?? []).reduce((a, e) => a + e.sets.length, 0) });
	}
	return {
		v: WIDGET_VERSION,
		at: now.getTime(),
		vault: inp.vault,
		date: today,
		camp: {
			cols: [...first[0]].length,
			rows: first.length,
			frames,
			masks,
			compact: { ...COMPACT, frames: frames.map(cut), masks: masks.map(cut) },
			fireBox: FIRE_BOX,
			stepMs: WIDGET_STEP * 125,
			streak: stats.streak,
			best: Math.max(stats.bestStreak, stats.streak),
			fire: fireLevel(stats),
			trainedToday: stats.trainedToday,
			idle: Number.isFinite(stats.idle) ? stats.idle : null,
			week: stats.week,
			today: stats.todayEntries.length ? summarize(stats.todayEntries, 3) : "",
			records: stats.records,
			phrases,
		},
		words: { today: words[today]?.added ?? 0, goal, streak: computeStreak(words, today, goal) },
		// Monday = 0, like the plugin's calendar.
		month: { year, month: month + 1, firstWeekday: (new Date(year, month, 1).getDay() + 6) % 7, days },
	};
}

/** Writes the widget file on the phone: at start, after changes, every few minutes. */
export class WidgetExport {
	private timer: number | null = null;

	constructor(private plugin: FolderHubPlugin) {}

	/** Android only (that's where the widgets live); a setting can turn it off. */
	get enabled(): boolean {
		return Platform.isAndroidApp && this.plugin.settings.widgetExport;
	}

	get path(): string {
		return `${this.plugin.manifest.dir ?? `${this.plugin.app.vault.configDir}/plugins/${this.plugin.manifest.id}`}/${WIDGET_FILE}`;
	}

	start() {
		const p = this.plugin;
		p.registerInterval(window.setInterval(() => void this.write(), 5 * 60_000));
		p.register(p.workouts.onChange(() => this.soon()));
		p.registerDomEvent(document, "visibilitychange", () => {
			if (document.hidden) void this.write(); // leaving Obsidian: the widgets get fresh data
		});
		p.register(() => {
			if (this.timer !== null) window.clearTimeout(this.timer);
		});
		this.soon(3000);
	}

	/** Something changed (words, workouts): write in a few seconds. */
	soon(ms = 8000) {
		if (!this.enabled) return;
		if (this.timer !== null) window.clearTimeout(this.timer);
		this.timer = window.setTimeout(() => {
			this.timer = null;
			void this.write();
		}, ms);
	}

	async write() {
		if (!this.enabled) return;
		const p = this.plugin;
		const tr = p.workouts;
		if (!tr.ready) return;
		const data = buildWidgetData({
			now: new Date(),
			vault: p.app.vault.getName(),
			stats: tr.stats(),
			log: tr.log(),
			words: p.wordStats,
			goal: p.settings.dailyGoal,
			phrase: (seed) => tr.source.phrase(seed),
		});
		try {
			await p.app.vault.adapter.write(this.path, JSON.stringify(data));
		} catch (e) {
			console.warn("ObsOrg: widget file not written", e);
		}
	}
}
