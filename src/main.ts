import {
	App,
	FuzzySuggestModal,
	Menu,
	Notice,
	Plugin,
	TAbstractFile,
	TFile,
	TFolder,
	moment,
	normalizePath,
	setIcon,
	setTooltip,
} from "obsidian";
import { CalendarView, VIEW_TYPE_CALENDAR } from "./calendar-view";
import { BranchLevels } from "./branch-levels";
import { OwnerProfile } from "./profile-view";
import { AsciiScenes } from "./ascii-view";
import { AsciiDesk } from "./desk-theme";
import { SurvivorManager } from "./survivor-view";
import { AddWorkoutModal, StatsView, VIEW_TYPE_STATS, WorkoutTracker } from "./workout-view";
import { MealModal, WeightModal } from "./health-view";
import { SyncManager, SyncView, VIEW_TYPE_SYNC } from "./sync-view";
import { WidgetExport } from "./widget-export";
import { StudyManager } from "./study";
import { IdeasManager, IdeasView, VIEW_TYPE_IDEAS } from "./ideas-view";
import { hideMarkersExtension } from "./hide-markers";
import type { Extension } from "@codemirror/state";
import { ReviewModal, StudyView, VIEW_TYPE_STUDY, fireText } from "./study-view";
import { combineStats } from "./sync";
import { GraphTree } from "./graph";
import { GraphFx } from "./graph-fx";
import { GraphModules } from "./modules";
import { LEVEL_FENCE, stripLevelFence } from "./levels";
import { WordTracker, todayKey } from "./tracker";
import { StatsData, pluralRu } from "./words";
import {
	BLOCK_START,
	Item,
	RenderOptions,
	applyBlock,
	baseName,
	buildBlock,
	cssString,
	extractBlockBody,
	fillNoteTemplate,
	mergePreserving,
	removeBlock,
	parentPath,
	renderItems,
	sortItems,
} from "./render";
import { DEFAULT_SETTINGS, FolderHubSettings, FolderHubSettingTab } from "./settings";

/** Frontmatter key that marks a note as a folder index. */
export const INDEX_KEY = "folder-index";

export default class FolderHubPlugin extends Plugin {
	settings!: FolderHubSettings;
	/** Words written on all devices together (the owner is one person). */
	wordStats: StatsData = {};
	/** Words written on this device; saved in data.json. */
	localStats: StatsData = {};
	tracker = new WordTracker(this);
	graphTree = new GraphTree(this);
	graphFx = new GraphFx(this);
	modules = new GraphModules(this);
	private colorSyncTimer: number | null = null;
	levels = new BranchLevels(this);
	profile = new OwnerProfile(this);
	ascii = new AsciiScenes(this);
	private desk = new AsciiDesk();
	survivor = new SurvivorManager(this);
	workouts = new WorkoutTracker(this);
	sync = new SyncManager(this);
	widgets = new WidgetExport(this);
	study = new StudyManager(this);
	ideas = new IdeasManager(this);
	private studyEl: HTMLElement | null = null;

	private statusEl: HTMLElement | null = null;
	private saveStatsTimer: number | null = null;

	private pending = new Set<string>();
	private flushTimer: number | null = null;
	private highlightTimer: number | null = null;
	private queue: Promise<void> = Promise.resolve();
	private styleEl: HTMLStyleElement | null = null;

	async onload() {
		await this.loadSettings();
		await this.sync.load();
		this.recombine(false);
		this.addSettingTab(new FolderHubSettingTab(this.app, this));

		this.styleEl = document.head.createEl("style", { attr: { id: "folder-hub-dynamic" } });
		this.register(() => this.styleEl?.remove());

		document.body.toggleClass("fh-reduce-motion", this.motionReduced());
		this.register(() => document.body.removeClass("fh-reduce-motion"));
		this.applyDesk();
		this.register(() => this.desk.stop());
		this.levels.start();
		this.modules.start();
		this.profile.start();
		this.ascii.start();
		this.survivor.start();

		// Index lookups are cached; any change to files or frontmatter clears the cache.
		const clearIndex = () => this.invalidateIndexCache();
		this.registerEvent(this.app.vault.on("create", clearIndex));
		this.registerEvent(this.app.vault.on("delete", clearIndex));
		this.registerEvent(this.app.vault.on("rename", clearIndex));
		this.registerEvent(this.app.metadataCache.on("changed", clearIndex));

		// ---- Calendar & daily word counter
		this.registerView(VIEW_TYPE_CALENDAR, (leaf) => new CalendarView(leaf, this));
		this.addRibbonIcon("calendar-days", "ObsOrg: календарь и счётчик слов", () => void this.activateCalendar());
		this.addRibbonIcon("monitor", "ObsOrg: терминал владельца на весь экран", () => this.profile.openFullscreen());

		// ---- Sync PC <-> phone
		this.registerView(VIEW_TYPE_SYNC, (leaf) => new SyncView(leaf, this));
		this.addRibbonIcon("refresh-cw", "ObsOrg: синхронизация ПК ↔ телефон", () => void this.activateSync());
		this.addCommand({
			id: "sync-now",
			name: "Синхронизация: синхронизировать сейчас",
			callback: () => void this.sync.syncNow(true),
		});
		this.addCommand({
			id: "open-sync",
			name: "Синхронизация: открыть панель",
			callback: () => void this.activateSync(),
		});

		// ---- Studying: modules to repeat, cards, fires of notes
		this.registerView(VIEW_TYPE_STUDY, (leaf) => new StudyView(leaf, this));
		this.addRibbonIcon("graduation-cap", "ObsOrg: учёба (повторение)", () => void this.activateStudy());
		this.addCommand({ id: "study-open", name: "Учёба: открыть", callback: () => void this.activateStudy() });
		this.addCommand({
			id: "study-review",
			name: "Учёба: повторить (очередь на сегодня)",
			callback: () => {
				const q = this.study.queue();
				if (!q.length) new Notice("На сегодня повторять нечего — все огни горят.");
				else new ReviewModal(this, q).open();
			},
		});
		this.addCommand({
			id: "study-review-note",
			name: "Учёба: повторить текущую заметку",
			checkCallback: (checking) => {
				const f = this.app.workspace.getActiveFile();
				const item = f ? this.study.itemFor(f) : undefined;
				if (!item) return false;
				if (!checking) new ReviewModal(this, [item]).open();
				return true;
			},
		});
		this.addCommand({
			id: "study-toggle-note",
			name: "Учёба: учить / не учить текущую заметку",
			checkCallback: (checking) => {
				const f = this.app.workspace.getActiveFile();
				if (!f || f.extension !== "md") return false;
				if (!checking) void this.toggleStudy(f);
				return true;
			},
		});

		this.addCommand({
			id: "study-recall-note",
			name: "Учёба: проверить по памяти текущую заметку",
			checkCallback: (checking) => {
				const f = this.app.workspace.getActiveFile();
				if (!f || f.extension !== "md") return false;
				if (!checking) {
					const item = this.study.itemFor(f) ?? { file: f, module: null, state: null, fire: { level: 0, state: "new" as const, inDays: 0 } };
					new ReviewModal(this, [item], { recall: true }).open();
				}
				return true;
			},
		});

		// ---- Helper: ideas for notes, missing notes, links to add
		this.registerEditorExtension(this.editorExtensions);
		this.applyEditorExtensions();
		this.registerView(VIEW_TYPE_IDEAS, (leaf) => new IdeasView(leaf, this));
		this.addRibbonIcon("lightbulb", "ObsOrg: идеи для заметок", () => void this.activateIdeas());
		this.addCommand({ id: "ideas-open", name: "Помощник: идеи для заметок", callback: () => void this.activateIdeas() });
		this.addCommand({
			id: "ideas-ask",
			name: "Помощник: какую заметку написать сегодня?",
			callback: async () => {
				this.ideas.data.asked = "";
				const before = this.settings.ideasDaily;
				this.settings.ideasDaily = true;
				await this.ideas.askToday();
				this.settings.ideasDaily = before;
				if (!this.ideas.data.asked) new Notice("Все ссылки ведут на существующие заметки.");
			},
		});

		// ---- Workouts & statistics
		this.registerView(VIEW_TYPE_STATS, (leaf) => new StatsView(leaf, this));
		this.addRibbonIcon("dumbbell", "ObsOrg: статистика тренировок", () => void this.activateStats());
		// Taps on the Android widgets: obsidian://obsorg?open=workouts|calendar|day&date=YYYY-MM-DD
		this.registerObsidianProtocolHandler("obsorg", (params) => {
			const open = params.open ?? "";
			if (open === "calendar") void this.activateCalendar();
			else if (open === "day" && /^\d{4}-\d{2}-\d{2}$/.test(params.date ?? "")) void this.workouts.openDay(params.date);
			else void this.activateStats();
		});
		this.addCommand({
			id: "open-stats",
			name: "Статистика: открыть тренировки",
			callback: () => void this.activateStats(),
		});
		this.addCommand({
			id: "add-workout",
			name: "Тренировка: записать в заметку дня",
			callback: () => new AddWorkoutModal(this).open(),
		});
		this.addCommand({
			id: "add-weight",
			name: "Вес: записать вес тела",
			callback: () => new WeightModal(this, this.workouts.weight()?.current).open(),
		});
		this.addCommand({
			id: "add-meal",
			name: "Питание: записать приём пищи",
			callback: () => new MealModal(this).open(),
		});
		this.addCommand({
			id: "open-owner-terminal",
			name: "Владелец: открыть терминал на весь экран",
			callback: () => this.profile.openFullscreen(),
		});
		this.addCommand({
			id: "open-owner-page",
			name: "Владелец: открыть главную страницу",
			callback: () => void this.profile.open(),
		});
		this.addCommand({
			id: "set-current-note-as-index",
			name: "Папки: сделать текущую заметку главным файлом папки",
			checkCallback: (checking) => {
				const file = this.app.workspace.getActiveFile();
				if (!file || file.extension !== "md" || !file.parent || file.parent.isRoot()) return false;
				if (this.findIndex(file.parent) === file) return false;
				if (!checking) void this.setAsIndex(file);
				return true;
			},
		});
		this.addCommand({
			id: "module-from-current-folder",
			name: "Граф: сделать папку текущей заметки модулем",
			checkCallback: (checking) => {
				const folder = this.app.workspace.getActiveFile()?.parent;
				if (!folder || folder.isRoot()) return false;
				if (!checking) void this.toggleFolderModule(folder, true);
				return true;
			},
		});
		this.addCommand({
			id: "submodule-from-current-folder",
			name: "Граф: сделать папку текущей заметки подмодулем",
			checkCallback: (checking) => {
				const folder = this.app.workspace.getActiveFile()?.parent;
				if (!folder || folder.isRoot()) return false;
				const around = this.modules.moduleAroundFolder(folder);
				if (!around) return false;
				if (!checking) void this.toggleFolderModule(folder, true, around.id);
				return true;
			},
		});
		this.addCommand({
			id: "toggle-modules",
			name: "Граф: показать/скрыть модули",
			callback: async () => {
				this.settings.modulesEnabled = !this.settings.modulesEnabled;
				await this.saveSettings();
				new Notice(`Модули в графе ${this.settings.modulesEnabled ? "показаны" : "скрыты"}`);
			},
		});
		this.addCommand({
			id: "diagnose-graph-effects",
			name: "Граф: проверить, почему не видно эффектов",
			callback: () => {
				const report = [...this.graphFx.diagnose(), "", ...this.graphTree.diagnose()].join("\n");
				void navigator.clipboard?.writeText(report).catch(() => undefined);
				new Notice(report + "\n\n(Отчёт скопирован — можно вставить в сообщение.)", 30000);
			},
		});
		this.addCommand({
			id: "sort-graph",
			name: "Граф: упорядочить (рассортировать и отпустить)",
			callback: () => this.graphTree.sortGraph(),
		});
		this.addCommand({
			id: "toggle-skill-tree",
			name: "Граф: включить/выключить дерево прокачки",
			callback: async () => {
				this.settings.skillTreeEnabled = !this.settings.skillTreeEnabled;
				await this.saveSettings();
				new Notice(`Дерево прокачки в графе ${this.settings.skillTreeEnabled ? "включено" : "выключено"}`);
			},
		});
		this.addCommand({
			id: "open-calendar",
			name: "Календарь: открыть календарь и счётчик слов",
			callback: () => void this.activateCalendar(),
		});
		this.statusEl = this.addStatusBarItem();
		this.statusEl.addClass("fh-status", "mod-clickable");
		this.statusEl.addEventListener("click", () => void this.activateCalendar());
		this.studyEl = this.addStatusBarItem();
		this.studyEl.addClass("fh-status", "fh-study-status", "mod-clickable");
		this.studyEl.addEventListener("click", () => {
			const f = this.app.workspace.getActiveFile();
			const item = f ? this.study.itemFor(f) : undefined;
			if (item) new ReviewModal(this, [item]).open();
		});
		this.registerEvent(this.app.workspace.on("file-open", () => this.updateStudyStatus()));
		this.register(this.study.onChange(() => this.updateStudyStatus()));

		this.addCommand({
			id: "create-index-current-folder",
			name: "Папки: создать/обновить главный файл в папке текущей заметки",
			checkCallback: (checking) => {
				const folder = this.app.workspace.getActiveFile()?.parent;
				if (!folder || folder.isRoot()) return false;
				if (!checking) void this.createIndex(folder, true);
				return true;
			},
		});
		this.addCommand({
			id: "open-index-current-folder",
			name: "Папки: открыть главный файл текущей папки",
			checkCallback: (checking) => {
				const folder = this.app.workspace.getActiveFile()?.parent;
				const index = folder && !folder.isRoot() ? this.findIndex(folder) : null;
				if (!index) return false;
				if (!checking) void this.app.workspace.getLeaf(false).openFile(index);
				return true;
			},
		});
		this.addCommand({
			id: "create-index-all-folders",
			name: "Папки: создать главные файлы во всех папках хранилища",
			callback: () => void this.createAll(),
		});
		this.addCommand({
			id: "update-all-indexes",
			name: "Папки: обновить все главные файлы",
			callback: async () => {
				const n = await this.updateAll(false);
				new Notice(`ObsOrg: обновлено файлов — ${n}`);
			},
		});
		this.addCommand({
			id: "rebuild-all-indexes",
			name: "Папки: перестроить все главные файлы заново (сбросить правки внутри блока)",
			callback: async () => {
				const n = await this.updateAll(true);
				new Notice(`ObsOrg: перестроено файлов — ${n}`);
			},
		});

		this.registerEvent(
			this.app.workspace.on("file-menu", (menu: Menu, file: TAbstractFile) => {
				if (file instanceof TFile) {
					this.fileMenuForNote(menu, file);
					this.studyMenu(menu, file);
					return;
				}
				if (!(file instanceof TFolder) || file.isRoot()) return;
				const index = this.findIndex(file);
				if (index) {
					menu.addItem((i) =>
						i
							.setTitle("Открыть главный файл папки")
							.setIcon("star")
							.onClick(() => this.app.workspace.getLeaf(false).openFile(index)),
					);
					menu.addItem((i) =>
						i
							.setTitle("Обновить главный файл папки")
							.setIcon("refresh-cw")
							.onClick(() => this.enqueue(() => this.updateFolder(file, false))),
					);
				} else {
					menu.addItem((i) =>
						i
							.setTitle("Создать главный файл папки")
							.setIcon("star")
							.onClick(() => this.createIndex(file, true)),
					);
				}
				if (file.children.some((c) => c instanceof TFile && c.extension === "md")) {
					menu.addItem((i) =>
						i
							.setTitle("Выбрать главный файл…")
							.setIcon("list-checks")
							.onClick(() => new ChooseIndexModal(this, file).open()),
					);
				}
				const own = this.modules.findFolderModule(file);
				const isModule = !!own;
				menu.addItem((i) =>
					i
						.setTitle(isModule ? "Убрать модуль графа" : "Сделать модулем графа")
						.setIcon(isModule ? "circle-off" : "circle-dashed")
						.onClick(() => this.toggleFolderModule(file, !isModule)),
				);
				if (own) {
					menu.addItem((i) =>
						i
							.setTitle(own.study ? "Не учить этот модуль" : "Учить этот модуль (повторение)")
							.setIcon("graduation-cap")
							.onClick(async () => {
								own.study = !own.study;
								await this.saveSettings();
								this.study.changed();
								new Notice(own.study ? `Модуль «${own.name}» теперь в учёбе.` : `Модуль «${own.name}» больше не повторяется.`);
							}),
					);
				}
				// A sub-folder of a module can become its sub-module (a chapter/topic).
				const around = this.modules.moduleAroundFolder(file);
				if (around && own?.parent !== around.id) {
					menu.addItem((i) =>
						i
							.setTitle(`Сделать подмодулем «${around.name}»`)
							.setIcon("circle-dot")
							.onClick(() => this.toggleFolderModule(file, true, around.id)),
					);
				}
			}),
		);

		// Vault events fire for every file during startup, so subscribe only once
		// the workspace is ready.
		this.app.workspace.onLayoutReady(() => {
			this.registerEvent(this.app.vault.on("create", (f) => this.onCreate(f)));
			this.registerEvent(this.app.vault.on("delete", (f) => this.onDelete(f)));
			this.registerEvent(this.app.vault.on("rename", (f, old) => this.onRename(f, old)));
			this.tracker.start();
			this.workouts.start();
			this.sync.start();
			this.widgets.start();
			this.study.start();
			this.updateStudyStatus();
			// The daily question waits until the vault's links are indexed.
			const ask = window.setTimeout(() => void this.ideas.askToday(), 20_000);
			this.register(() => window.clearTimeout(ask));
			this.updateStatusBar();
			if (this.settings.ownerStart === "page") void this.profile.open();
			else if (this.settings.ownerStart === "full") this.profile.openFullscreen();
			this.graphTree.start();
			this.graphFx.start();
			// Catch up with changes made while Obsidian was closed.
			void this.updateAll(false);
			this.refreshHighlight();
		});
	}

	onunload() {
		this.sync.stop();
		this.graphTree.stop();
		if (this.flushTimer !== null) window.clearTimeout(this.flushTimer);
		if (this.highlightTimer !== null) window.clearTimeout(this.highlightTimer);
		if (this.saveStatsTimer !== null) {
			window.clearTimeout(this.saveStatsTimer);
			void this.persist();
		}
	}

	async loadSettings() {
		const raw = ((await this.loadData()) ?? {}) as Partial<FolderHubSettings> & { wordStats?: StatsData; survivor?: unknown; study?: unknown; ideas?: unknown };
		const { wordStats, survivor, study, ideas, ...settings } = raw;
		this.study.load(study);
		this.ideas.load(ideas);
		this.localStats = wordStats ?? {};
		this.wordStats = this.localStats;
		this.survivor.load(survivor);
		this.settings = Object.assign({}, DEFAULT_SETTINGS, settings);
		// Copy nested objects so DEFAULT_SETTINGS is never mutated.
		this.settings.branchDirections = { ...(settings.branchDirections ?? {}) };
		this.settings.managedGraphQueries = [...(settings.managedGraphQueries ?? [])];
		this.settings.modules = (settings.modules ?? []).map((m) => ({ ...m }));
		// Migration 2: bubbles were on by default in 1.11 and misplaced notes in
		// real graphs — switch them off once (they stay available as an option).
		if ((settings.settingsRev ?? 0) < 2) {
			this.settings.moduleBubbles = false;
			this.settings.settingsRev = 2;
		}
		// Migration 3 (1.22): modules live by the graph's own physics — no walls,
		// no pinned anchors after a sort — and are drawn as soft clouds.
		if ((settings.settingsRev ?? 0) < 3) {
			this.settings.moduleSolid = false;
			this.settings.afterSort = "all";
			this.settings.moduleLook = "nebula";
			this.settings.settingsRev = 3;
		}
		// 1.13 had an on/off switch for opening the owner page at start-up.
		if (settings.ownerStart === undefined && (raw as { ownerOpenOnStart?: boolean }).ownerOpenOnStart) this.settings.ownerStart = "page";
		delete (this.settings as { ownerOpenOnStart?: boolean }).ownerOpenOnStart;
		this.lastCalendarSig = this.calendarSignature();
		this.lastTreeSig = this.treeSignature();
	}

	/** Settings and word statistics live together in data.json. */
	async persist() {
		await this.saveData({ ...this.settings, wordStats: this.localStats, survivor: this.survivor.toJSON(), study: this.study.toJSON(), ideas: this.ideas.toJSON() });
	}

	/** True when animations should be off because the OS asks for reduced motion and the user wants that respected. */
	motionReduced(): boolean {
		return this.settings.respectReducedMotion && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
	}

	/** The ASCII-desktop look (colours, font, dot field). */
	private applyDesk() {
		const s = this.settings;
		this.desk.apply(s.deskTheme, { dots: s.deskDots, animate: s.deskAnimate, mouse: s.deskMouse, clearText: s.deskClearText, mono: s.deskMono }, s.animations && !this.motionReduced());
	}

	async saveSettings() {
		document.body.toggleClass("fh-reduce-motion", this.motionReduced());
		this.applyDesk();
		await this.persist();
		this.refreshHighlight();
		this.updateStatusBar();
		this.graphFx.sync();
		const treeSig = this.treeSignature();
		if (treeSig !== this.lastTreeSig) {
			this.lastTreeSig = treeSig;
			this.graphTree.refresh();
		}
		// Re-render the calendar only when settings it depends on changed.
		const sig = this.calendarSignature();
		if (sig !== this.lastCalendarSig) {
			this.lastCalendarSig = sig;
			this.calendarViews().forEach((v) => v.render());
		}
		this.workouts.configChanged();
		this.ascii.redraw();
	}

	private lastCalendarSig = "";
	private lastTreeSig = "";
	private treeSignature(): string {
		const s = this.settings;
		return JSON.stringify([
			s.skillTreeEnabled, s.skillTreeStyle, s.skillTreeStep, s.skillTreeSpread,
			s.skillTreePinFiles, s.branchDirections, s.indexName, s.excludedFolders, s.graphFreeze,
			s.moduleSeparate, s.moduleGap, s.moduleSize, s.modulesEnabled, s.modules.map((m) => [m.id, m.kind, m.value, m.parent ?? ""]),
			s.layoutMode,
		]);
	}
	private calendarSignature(): string {
		const s = this.settings;
		return JSON.stringify([s.dailyGoal, s.animations, s.dailyFolder, s.dailyFormat, s.tag, s.indexName, s.asciiScene, s.workoutsEnabled, s.workoutCalendar, s.healthEnabled, s.weekBeakers, s.liquidColor, s.liquidRainbow]);
	}

	// ------------------------------------------------------------ modules

	/** Call after editing modules: refreshes membership, colours and the graph overlay. */
	async onModulesChanged() {
		this.modules.invalidate();
		await this.saveSettings();
		this.graphFx.sync();
		if (this.colorSyncTimer !== null) window.clearTimeout(this.colorSyncTimer);
		this.colorSyncTimer = window.setTimeout(() => {
			this.colorSyncTimer = null;
			void this.graphTree.syncColorGroups(false, false);
		}, 1000);
	}

	async toggleFolderModule(folder: TFolder, on: boolean, parentId?: string) {
		if (on) {
			const m = this.modules.addFolderModule(folder, parentId);
			const parent = this.modules.parentOf(m.id);
			new Notice(parent ? `Подмодуль «${m.name}» добавлен в модуль «${parent.name}»` : `Модуль «${m.name}» добавлен в граф`);
		} else {
			const m = this.modules.findFolderModule(folder);
			if (m) this.modules.remove(m.id);
			new Notice(`Модуль «${folder.name}» убран из графа`);
		}
		await this.onModulesChanged();
	}

	// ------------------------------------------------------ words & calendar

	calendarViews(): CalendarView[] {
		return this.app.workspace
			.getLeavesOfType(VIEW_TYPE_CALENDAR)
			.map((l) => l.view)
			.filter((v): v is CalendarView => v instanceof CalendarView);
	}

	async activateCalendar() {
		const { workspace } = this.app;
		let leaf = workspace.getLeavesOfType(VIEW_TYPE_CALENDAR)[0];
		if (!leaf) {
			leaf = workspace.getRightLeaf(false) ?? workspace.getLeaf(true);
			await leaf.setViewState({ type: VIEW_TYPE_CALENDAR, active: true });
		}
		await workspace.revealLeaf(leaf);
	}

	async activateSync() {
		const { workspace } = this.app;
		let leaf = workspace.getLeavesOfType(VIEW_TYPE_SYNC)[0];
		if (!leaf) {
			leaf = workspace.getLeaf("tab");
			await leaf.setViewState({ type: VIEW_TYPE_SYNC, active: true });
		}
		await workspace.revealLeaf(leaf);
	}

	/**
	 * Rebuilds the combined word statistics from this device and the others.
	 * With `announce`, words that arrived from another device update the
	 * counters and may complete today's goal (the resident is synced itself).
	 */
	recombine(announce = true) {
		const key = todayKey();
		const before = this.wordStats[key]?.added ?? 0;
		const parts = this.sync.contributions();
		this.wordStats = parts.length ? combineStats([this.localStats, ...parts]) : this.localStats;
		if (!announce) return;
		const after = this.wordStats[key]?.added ?? 0;
		if (after === before) return;
		this.widgets.soon();
		this.updateStatusBar(true);
		this.profile.scheduleRefresh();
		const views = this.calendarViews();
		views.forEach((v) => v.render());
		this.ascii.redraw();
		this.survivor.refresh();
		const goal = this.settings.dailyGoal;
		if (goal > 0 && before < goal && after >= goal) {
			views.forEach((v) => v.celebrate());
			this.ascii.celebrate();
			new Notice(`🎉 Цель на сегодня выполнена вместе со всеми устройствами: ${after.toLocaleString()} ${pluralRu(after, ["слово", "слова", "слов"])}!`);
		}
	}

	/** Editor extensions, switched on and off by settings (the array is registered once). */
	private editorExtensions: Extension[] = [];
	private markerExt: Extension | null = null;

	applyEditorExtensions() {
		this.markerExt ??= hideMarkersExtension();
		this.editorExtensions.length = 0;
		if (this.settings.hideMarkers) this.editorExtensions.push(this.markerExt);
		this.app.workspace.updateOptions();
	}

	async activateIdeas() {
		const { workspace } = this.app;
		let leaf = workspace.getLeavesOfType(VIEW_TYPE_IDEAS)[0];
		if (!leaf) {
			leaf = workspace.getLeaf("tab");
			await leaf.setViewState({ type: VIEW_TYPE_IDEAS, active: true });
		}
		await workspace.revealLeaf(leaf);
	}

	async activateStudy() {
		const { workspace } = this.app;
		let leaf = workspace.getLeavesOfType(VIEW_TYPE_STUDY)[0];
		if (!leaf) {
			leaf = workspace.getLeaf("tab");
			await leaf.setViewState({ type: VIEW_TYPE_STUDY, active: true });
		}
		await workspace.revealLeaf(leaf);
	}

	/** Starts or stops studying one note (outside modules: a due date; inside: sr-off). */
	async toggleStudy(file: TFile) {
		const item = this.study.itemFor(file);
		if (item) {
			await this.study.setOff(file, true);
			new Notice(`«${file.basename}» больше не повторяется.`);
		} else {
			await this.study.add(file);
			new Notice(`«${file.basename}» добавлена в учёбу — повторение сегодня.`);
		}
	}

	/** The open note's fire in the status bar, if it's being studied. */
	updateStudyStatus() {
		const el = this.studyEl;
		if (!el) return;
		const f = this.app.workspace.getActiveFile();
		const item = f && this.study.enabled ? this.study.itemFor(f) : undefined;
		el.toggle(!!item);
		if (!item) return;
		el.empty();
		const fire = item.fire;
		el.toggleClass("is-due", fire.state === "due" || fire.state === "smolder" || fire.state === "out");
		setIcon(el.createSpan({ cls: "fh-study-status-icon" }), fire.state === "new" ? "sprout" : "flame");
		el.createSpan({ text: fire.level > 0 ? `${fire.level} · ${fireText(fire)}` : fireText(fire) });
		setTooltip(el, "Огонь заметки: растёт, пока вы её правильно вспоминаете. Нажмите, чтобы повторить сейчас.", { placement: "top" });
	}

	/** Opens the plugin's settings on a tab. */
	openSettings(tab: string) {
		this.app.saveLocalStorage("obsorg-settings-tab", tab);
		const setting = (this.app as unknown as { setting?: { open(): void; openTabById(id: string): void } }).setting;
		setting?.open();
		setting?.openTabById(this.manifest.id);
	}

	async activateStats() {
		const { workspace } = this.app;
		let leaf = workspace.getLeavesOfType(VIEW_TYPE_STATS)[0];
		if (!leaf) {
			leaf = workspace.getLeaf("tab");
			await leaf.setViewState({ type: VIEW_TYPE_STATS, active: true });
		}
		await workspace.revealLeaf(leaf);
	}

	isIndexNote(file: TFile): boolean {
		return !!file.parent && !file.parent.isRoot() && this.findIndex(file.parent) === file;
	}

	/** Called by the tracker after today's word count changed. */
	onWordsChanged(before: number, after: number) {
		if (this.saveStatsTimer !== null) window.clearTimeout(this.saveStatsTimer);
		this.saveStatsTimer = window.setTimeout(() => {
			this.saveStatsTimer = null;
			void this.persist();
		}, 3000);

		this.updateStatusBar(true);
		this.profile.scheduleRefresh();
		const views = this.calendarViews();
		views.forEach((v) => v.updateToday());
		this.ascii.bump(after > before);
		this.survivor.onWords(after - before);
		this.widgets.soon();

		const goal = this.settings.dailyGoal;
		if (goal > 0 && before < goal && after >= goal) {
			views.forEach((v) => v.celebrate());
			this.ascii.celebrate();
			this.survivor.onGoal();
			new Notice(`🎉 Цель на сегодня выполнена: ${after.toLocaleString()} ${pluralRu(after, ["слово", "слова", "слов"])}!`);
		}
	}

	private updateStatusBar(pulse = false) {
		const el = this.statusEl;
		if (!el) return;
		const show = this.settings.wordCountEnabled && this.settings.showStatusBar;
		el.toggle(show);
		if (!show) return;
		const added = this.tracker.today().added;
		const goal = this.settings.dailyGoal;
		el.setText(goal > 0 ? `✍ ${added.toLocaleString()} / ${goal.toLocaleString()}` : `✍ ${added.toLocaleString()}`);
		el.toggleClass("is-done", goal > 0 && added >= goal);
		setTooltip(el, "Слов написано сегодня. Нажмите, чтобы открыть календарь.", { placement: "top" });
		if (pulse && this.settings.animations) {
			el.removeClass("fh-pulse");
			void el.offsetWidth;
			el.addClass("fh-pulse");
		}
	}

	async resetStats() {
		this.localStats = {};
		this.recombine(false);
		await this.persist();
		this.updateStatusBar();
		this.calendarViews().forEach((v) => v.render());
	}

	// ---------------------------------------------------------------- events

	private onCreate(file: TAbstractFile) {
		// A folder delivered by the sync brings its own index along.
		if (file instanceof TFolder && this.settings.autoCreate && !this.isExcluded(file) && !this.sync.isSyncWrite(file.path)) {
			// Small delay: sync tools may deliver the folder's existing index right
			// after the folder itself, and we don't want a duplicate.
			window.setTimeout(() => {
				const folder = this.app.vault.getAbstractFileByPath(file.path);
				if (folder instanceof TFolder && !this.findIndex(folder)) {
					void this.createIndex(folder, false);
				}
			}, 800);
		}
		this.scheduleAncestors(parentPath(file.path));
	}

	private onDelete(file: TAbstractFile) {
		this.scheduleAncestors(parentPath(file.path));
		this.refreshHighlight();
	}

	private onRename(file: TAbstractFile, oldPath: string) {
		if (file instanceof TFolder && this.settings.renameWithFolder) {
			const oldName = baseName(oldPath);
			if (oldName !== file.name) {
				// Obsidian also fires rename for every child; let that settle first.
				window.setTimeout(() => void this.renameIndexWithFolder(file, oldName), 150);
			}
		}
		const oldParent = parentPath(oldPath);
		const newParent = parentPath(file.path);
		this.scheduleAncestors(oldParent);
		if (newParent !== oldParent) this.scheduleAncestors(newParent);
		this.refreshHighlight();
	}

	private async renameIndexWithFolder(folder: TFolder, oldFolderName: string) {
		if (!(this.app.vault.getAbstractFileByPath(folder.path) instanceof TFolder)) return;
		const oldIndex = this.app.vault.getAbstractFileByPath(
			normalizePath(`${folder.path}/${this.indexNameFor(oldFolderName)}.md`),
		);
		const newPath = this.expectedIndexPath(folder);
		if (!(oldIndex instanceof TFile) || oldIndex.path === newPath) return;
		if (this.app.vault.getAbstractFileByPath(newPath)) return;
		try {
			// fileManager.renameFile also rewrites links to the note.
			await this.app.fileManager.renameFile(oldIndex, newPath);
		} catch (e) {
			console.error("ObsOrg: failed to rename index", e);
		}
	}

	// ------------------------------------------------------------ scheduling

	/** Schedules an update for the folder at `path` and all its ancestors. */
	private scheduleAncestors(path: string) {
		let p = path;
		while (p && p !== "/") {
			this.pending.add(p);
			p = parentPath(p);
		}
		if (this.flushTimer !== null) window.clearTimeout(this.flushTimer);
		this.flushTimer = window.setTimeout(() => {
			this.flushTimer = null;
			const paths = [...this.pending];
			this.pending.clear();
			// Deepest folders first, so sub-index notes exist before parents link them.
			paths.sort((a, b) => b.split("/").length - a.split("/").length);
			for (const p of paths) {
				const folder = this.app.vault.getAbstractFileByPath(p);
				if (folder instanceof TFolder) this.enqueue(() => this.updateFolder(folder, false));
			}
		}, 400);
	}

	/** Serialises writes so two updates never race on the same note. */
	private enqueue(task: () => Promise<unknown>): Promise<void> {
		this.queue = this.queue.then(task).then(
			() => undefined,
			(e) => console.error("ObsOrg:", e),
		);
		return this.queue;
	}

	// --------------------------------------------------------- index lookup

	indexNameFor(folderName: string): string {
		const name = this.settings.indexName.replace(/\{\{folder\}\}/g, folderName).trim();
		return name || folderName;
	}

	expectedIndexPath(folder: TFolder): string {
		return normalizePath(`${folder.path}/${this.indexNameFor(folder.name)}.md`);
	}

	/** Folder path → index note path (null = none). Cleared on any vault/metadata change. */
	private indexCache = new Map<string, string | null>();
	/** Choices made in this session, before the metadata cache has caught up. */
	private indexOverride = new Map<string, string>();

	/**
	 * The folder's index note. An explicit choice wins (frontmatter
	 * `folder-index: true`, or a choice just made from the menu); otherwise
	 * the note named after the folder, unless it was explicitly demoted
	 * (`folder-index: false`).
	 */
	findIndex(folder: TFolder): TFile | null {
		if (folder.isRoot()) return null;
		const cached = this.indexCache.get(folder.path);
		if (cached !== undefined) {
			if (cached === null) return null;
			const f = this.app.vault.getAbstractFileByPath(cached);
			if (f instanceof TFile && f.parent === folder) return f;
		}
		const found = this.computeIndex(folder);
		this.indexCache.set(folder.path, found?.path ?? null);
		return found;
	}

	private computeIndex(folder: TFolder): TFile | null {
		const flag = (f: TFile) => this.app.metadataCache.getFileCache(f)?.frontmatter?.[INDEX_KEY];
		const override = this.indexOverride.get(folder.path);
		if (override) {
			const f = this.app.vault.getAbstractFileByPath(override);
			if (f instanceof TFile && f.parent === folder && flag(f) !== false) return f;
			this.indexOverride.delete(folder.path);
		}
		const expected = this.expectedIndexPath(folder);
		const flagged: TFile[] = [];
		for (const child of folder.children) {
			if (child instanceof TFile && child.extension === "md" && flag(child) === true) flagged.push(child);
		}
		if (flagged.length) return flagged.find((f) => f.path === expected) ?? flagged[0];
		const byName = this.app.vault.getAbstractFileByPath(expected);
		if (byName instanceof TFile && flag(byName) !== false) return byName;
		return null;
	}

	invalidateIndexCache() {
		this.indexCache.clear();
	}

	/** Makes `file` the index note of its folder; the previous one becomes a plain note. */
	async setAsIndex(file: TFile) {
		const folder = file.parent;
		if (!folder || folder.isRoot() || file.extension !== "md") return;
		const old = this.findIndex(folder);
		if (old === file) {
			new Notice(`«${file.basename}» уже главный файл папки «${folder.name}»`);
			return;
		}
		this.indexOverride.set(folder.path, file.path);
		this.invalidateIndexCache();
		if (old) await this.demoteIndex(old);
		await this.adoptExisting(file);
		this.invalidateIndexCache();
		await this.enqueue(() => this.updateFolder(folder, false));
		this.scheduleAncestors(parentPath(folder.path));
		this.afterIndexChange();
		new Notice(`Главный файл папки «${folder.name}»: ${file.basename}`);
	}

	/** Stops `file` from being an index note (its list is removed, the rest of the note stays). */
	async unsetIndex(file: TFile) {
		const folder = file.parent;
		if (!folder) return;
		this.indexOverride.delete(folder.path);
		await this.demoteIndex(file);
		this.invalidateIndexCache();
		this.scheduleAncestors(parentPath(folder.path));
		this.afterIndexChange();
		new Notice(`«${file.basename}» больше не главный файл папки «${folder.name}»`);
	}

	private async demoteIndex(file: TFile) {
		const tag = this.settings.tag.replace(/^#/, "").trim();
		await this.app.fileManager.processFrontMatter(file, (fm: Record<string, unknown>) => {
			fm[INDEX_KEY] = false;
			if (tag && fm.tags !== undefined) {
				const list = Array.isArray(fm.tags) ? fm.tags.map(String) : String(fm.tags).split(/[,\s]+/).filter(Boolean);
				const rest = list.filter((t) => t.replace(/^#/, "") !== tag);
				if (rest.length) fm.tags = rest;
				else delete fm.tags;
			}
			if (Array.isArray(fm.cssclasses)) {
				const rest = fm.cssclasses.filter((c) => c !== "folder-hub-index");
				if (rest.length) fm.cssclasses = rest;
				else delete fm.cssclasses;
			}
		});
		await this.app.vault.process(file, (data) => removeBlock(data));
	}

	/** Right-click / long-press on a note: make it (or stop it being) the folder's index. */
	private studyMenu(menu: Menu, file: TFile) {
		if (file.extension === "md" && this.study.enabled) {
			const item = this.study.itemFor(file);
			if (item)
				menu.addItem((i) =>
					i
						.setTitle("Повторить сейчас")
						.setIcon("flame")
						.onClick(() => new ReviewModal(this, [item]).open()),
				);
			menu.addItem((i) =>
				i
					.setTitle(item ? "Не повторять эту заметку" : "Учить эту заметку")
					.setIcon(item ? "flame-kindling" : "graduation-cap")
					.onClick(() => void this.toggleStudy(file)),
			);
		}
	}

	private fileMenuForNote(menu: Menu, file: TFile) {
		const folder = file.parent;
		if (file.extension !== "md" || !folder || folder.isRoot() || this.isExcluded(folder)) return;
		if (this.findIndex(folder) === file) {
			menu.addItem((i) =>
				i
					.setTitle("Перестать быть главным файлом")
					.setIcon("star-off")
					.onClick(() => this.unsetIndex(file)),
			);
		} else {
			menu.addItem((i) =>
				i
					.setTitle(`Сделать главным файлом папки «${folder.name}»`)
					.setIcon("star")
					.onClick(() => this.setAsIndex(file)),
			);
		}
	}

	/** Everything that depends on which notes are index notes. */
	private afterIndexChange() {
		this.refreshHighlight();
		this.graphTree.refresh();
		this.levels.scheduleRefresh();
	}

	isExcluded(folder: TFolder): boolean {
		if (folder.isRoot()) return true;
		const list = this.settings.excludedFolders
			.split("\n")
			.map((s) => normalizePath(s.trim()))
			.filter((s) => s && s !== "/");
		return list.some((p) => folder.path === p || folder.path.startsWith(p + "/"));
	}

	private allFolders(): TFolder[] {
		return this.app.vault
			.getAllLoadedFiles()
			.filter((f): f is TFolder => f instanceof TFolder && !f.isRoot());
	}

	// -------------------------------------------------------- index content

	private fileAllowed(file: TFile): boolean {
		if (!this.settings.includeNonMarkdown && file.extension !== "md") return false;
		const excluded = this.settings.excludedExtensions
			.split(",")
			.map((s) => s.trim().replace(/^\./, "").toLowerCase())
			.filter(Boolean);
		return !excluded.includes(file.extension.toLowerCase());
	}

	private collectItems(folder: TFolder, index: TFile): Item[] {
		const files = new Map<string, { file: TFile; sub: boolean }>();
		const walk = (dir: TFolder) => {
			for (const child of dir.children) {
				if (child instanceof TFile) {
					if (child === index) continue;
					// Index notes of nested folders are handled in the folder branch.
					if (dir !== folder && this.findIndex(dir) === child) continue;
					if (this.fileAllowed(child)) files.set(child.path, { file: child, sub: false });
				} else if (child instanceof TFolder) {
					if (this.isExcluded(child)) continue;
					const sub = this.findIndex(child);
					if (sub && this.settings.linkSubfolderIndexes) {
						files.set(sub.path, { file: sub, sub: true });
					}
					if (this.settings.includeNested) walk(child);
				}
			}
		};
		walk(folder);

		const items: Item[] = [];
		for (const { file, sub } of files.values()) {
			items.push({
				linktext: this.app.metadataCache.fileToLinktext(file, index.path, true),
				name: file.basename,
				ext: file.extension,
				path: file.path,
				ctime: file.stat.ctime,
				mtime: file.stat.mtime,
				isSubIndex: sub,
			});
		}
		return sortItems(items, this.settings.sortBy, this.settings.sortOrder, this.settings.subfoldersFirst);
	}

	private renderOptions(): RenderOptions {
		const fmt = this.settings.dateFormat || "YYYY-MM-DD";
		return {
			layout: this.settings.layout,
			columns: this.settings.columns,
			tableHeaders: this.settings.tableHeaders,
			itemTemplate: this.settings.itemTemplate,
			formatDate: (ms) => moment(ms).format(fmt),
		};
	}

	private computeBody(index: TFile, items: Item[], content: string, force: boolean): string[] {
		const opts = this.renderOptions();
		const raw = extractBlockBody(content);
		const existing = raw ? stripLevelFence(raw) : null;
		const preserve =
			!force && this.settings.preserveEdits && this.settings.layout !== "table" && existing !== null;
		const body = preserve
			? mergePreserving(
					existing,
					items,
					(linkpath) => this.app.metadataCache.getFirstLinkpathDest(linkpath, index.path)?.path ?? null,
					opts,
				)
			: renderItems(items, opts);
		// The level card is a constant code block, so it never causes extra writes.
		return this.settings.branchLevels ? [...LEVEL_FENCE, ...body] : body;
	}

	/** Rewrites the managed block of the folder's index note. Returns true if it changed. */
	async updateFolder(folder: TFolder, force: boolean): Promise<boolean> {
		if (!(this.app.vault.getAbstractFileByPath(folder.path) instanceof TFolder)) return false;
		if (this.isExcluded(folder)) return false;
		const index = this.findIndex(folder);
		if (!index) return false;

		const items = this.collectItems(folder, index);
		const current = await this.app.vault.read(index);
		const next = applyBlock(current, this.computeBody(index, items, current, force));
		if (next === current) return false;

		await this.app.vault.process(index, (data) =>
			applyBlock(data, this.computeBody(index, items, data, force)),
		);
		return true;
	}

	async updateAll(force: boolean): Promise<number> {
		let changed = 0;
		const folders = this.allFolders().sort(
			(a, b) => b.path.split("/").length - a.path.split("/").length,
		);
		for (const folder of folders) {
			await this.enqueue(async () => {
				if (await this.updateFolder(folder, force)) changed++;
			});
		}
		return changed;
	}

	async createIndex(folder: TFolder, open: boolean): Promise<TFile | null> {
		if (folder.isRoot()) return null;
		let index = this.findIndex(folder);

		if (!index) {
			const path = this.expectedIndexPath(folder);
			try {
				// Create with an empty block first so the index exists before we
				// compute links relative to it.
				const content = fillNoteTemplate(
					this.settings.newNoteTemplate,
					{
						folder: folder.name,
						tag: this.settings.tag.replace(/^#/, "").trim(),
						date: moment().format(this.settings.dateFormat || "YYYY-MM-DD"),
					},
					buildBlock([]),
				);
				index = await this.app.vault.create(path, content);
			} catch (e) {
				// Most likely the file appeared in the meantime (sync, double event).
				const existing = this.app.vault.getAbstractFileByPath(path);
				if (!(existing instanceof TFile)) {
					console.error("ObsOrg: failed to create index", e);
					new Notice(`ObsOrg: не удалось создать ${path}`);
					return null;
				}
				index = existing;
			}
		} else {
			await this.adoptExisting(index);
		}

		await this.enqueue(() => this.updateFolder(folder, false));
		this.scheduleAncestors(parentPath(folder.path));
		this.refreshHighlight();
		if (open) await this.app.workspace.getLeaf(false).openFile(index);
		return index;
	}

	/** Makes an existing note a proper index: frontmatter flag, tag, block. */
	private async adoptExisting(index: TFile) {
		const tag = this.settings.tag.replace(/^#/, "").trim();
		await this.app.fileManager.processFrontMatter(index, (fm: Record<string, unknown>) => {
			fm[INDEX_KEY] = true;
			if (tag) {
				const tags = fm.tags;
				const list = Array.isArray(tags)
					? tags.map(String)
					: typeof tags === "string"
						? tags.split(/[,\s]+/).filter(Boolean)
						: [];
				if (!list.map((t) => t.replace(/^#/, "")).includes(tag)) list.push(tag);
				fm.tags = list;
			}
			const css = Array.isArray(fm.cssclasses) ? fm.cssclasses.map(String) : fm.cssclasses ? [String(fm.cssclasses)] : [];
			if (!css.includes("folder-hub-index")) css.push("folder-hub-index");
			fm.cssclasses = css;
		});
		const content = await this.app.vault.read(index);
		if (!content.includes(BLOCK_START)) {
			await this.app.vault.process(index, (data) => applyBlock(data, []));
		}
	}

	async createAll() {
		let created = 0;
		for (const folder of this.allFolders()) {
			if (this.isExcluded(folder) || this.findIndex(folder)) continue;
			if (await this.createIndex(folder, false)) created++;
		}
		new Notice(`ObsOrg: создано главных файлов — ${created}`);
	}

	// ------------------------------------------------------------ highlight

	refreshHighlight() {
		if (this.highlightTimer !== null) window.clearTimeout(this.highlightTimer);
		this.highlightTimer = window.setTimeout(() => {
			this.highlightTimer = null;
			if (this.styleEl) this.styleEl.textContent = this.buildCss();
		}, 200);
	}

	private buildCss(): string {
		const s = this.settings;
		const color = /^#[0-9a-fA-F]{3,8}$/.test(s.highlightColor) ? s.highlightColor : "#e5a50a";
		const rules: string[] = [`body { --folder-hub-color: ${color}; }`];
		if (!s.highlightEnabled) return rules.join("\n");

		const filePaths: string[] = [];
		const folderPaths: string[] = [];
		for (const folder of this.allFolders()) {
			const index = this.findIndex(folder);
			if (!index) continue;
			filePaths.push(index.path);
			folderPaths.push(folder.path);
		}

		const weight = s.highlightBold ? "font-weight: 600;" : "";
		const icon = s.highlightIcon ? `content: ${cssString(s.highlightIcon + " ")};` : "";

		// Note title inside the editor (via cssclasses: folder-hub-index).
		rules.push(`.folder-hub-index .inline-title { color: var(--folder-hub-color); }`);
		if (icon) rules.push(`.folder-hub-index .inline-title::before { ${icon} }`);

		if (filePaths.length) {
			const sel = (suffix: string) =>
				filePaths.map((p) => `.nav-file-title[data-path=${cssString(p)}]${suffix}`).join(",\n");
			rules.push(`${sel("")} { color: var(--folder-hub-color); ${weight} }`);
			if (icon) rules.push(`${sel(" .nav-file-title-content::before")} { ${icon} }`);
		}
		if (s.highlightFolders && folderPaths.length) {
			const sel = folderPaths
				.map((p) => `.nav-folder-title[data-path=${cssString(p)}]`)
				.join(",\n");
			rules.push(`${sel} { color: var(--folder-hub-color); }`);
		}
		return rules.join("\n");
	}

	// ---------------------------------------------------------------- graph

	/** Adds the index-note colour group ("tag:#<tag>") to the graph. */
	async addGraphColorGroup() {
		await this.graphTree.syncColorGroups(true, true);
	}
}

/** Picker of notes in a folder, to choose its index note. */
class ChooseIndexModal extends FuzzySuggestModal<TFile> {
	constructor(
		private plugin: FolderHubPlugin,
		private folder: TFolder,
	) {
		super(plugin.app);
		this.setPlaceholder(`Главный файл папки «${folder.name}»`);
	}

	getItems(): TFile[] {
		const current = this.plugin.findIndex(this.folder);
		return this.folder.children
			.filter((c): c is TFile => c instanceof TFile && c.extension === "md")
			.sort((a, b) => (a === current ? -1 : b === current ? 1 : a.basename.localeCompare(b.basename)));
	}

	getItemText(file: TFile): string {
		return file === this.plugin.findIndex(this.folder) ? `★ ${file.basename} (сейчас главный)` : file.basename;
	}

	onChooseItem(file: TFile): void {
		void this.plugin.setAsIndex(file);
	}
}
