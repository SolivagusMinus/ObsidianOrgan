import { App, PluginSettingTab, Setting, setIcon } from "obsidian";
import type { ProfileTheme } from "./profile-view";
import type { SceneSetting } from "./ascii";
import { COMPANIONS, Companion } from "./companions";
import { PIXEL_SIZES, PixelSize, SceneStyle } from "./pixel-scene";
import { BAR_FX, BarFx } from "./branch-levels";
import type FolderHubPlugin from "./main";
import type { Layout, SortBy, SortOrder } from "./render";
import { DIRECTIONS, TreeStyle } from "./skilltree";
import { RAY_STYLES, RayStyle } from "./rays";
import { LINE_STYLES, LineStyle, ModuleShape } from "./module-shapes";
import { MODULE_COLORS, ModuleDef, newModuleId } from "./modules";
import { TFolder } from "obsidian";

export interface FolderHubSettings {
	// Creation
	autoCreate: boolean;
	indexName: string;
	newNoteTemplate: string;
	renameWithFolder: boolean;
	tag: string;

	// Format
	layout: Layout;
	columns: number;
	tableHeaders: string;
	itemTemplate: string;
	dateFormat: string;
	preserveEdits: boolean;
	sortBy: SortBy;
	sortOrder: SortOrder;
	subfoldersFirst: boolean;

	// What to include
	includeNonMarkdown: boolean;
	excludedExtensions: string;
	linkSubfolderIndexes: boolean;
	includeNested: boolean;
	excludedFolders: string;

	// Highlight
	highlightEnabled: boolean;
	highlightColor: string;
	highlightIcon: string;
	highlightBold: boolean;
	highlightFolders: boolean;

	// Word counter & calendar
	wordCountEnabled: boolean;
	dailyGoal: number;
	showStatusBar: boolean;
	animations: boolean;
	dailyFolder: string;
	dailyFormat: string;
	dailyTemplate: string;

	// Graph: skill tree
	/** "button": sort on demand, then release; "always": keep the layout pinned. */
	layoutMode: "button" | "always";
	/** After a sort: keep one anchor per module pinned, or release everything. */
	afterSort: "anchors" | "all";
	/** Sort automatically when a graph opens ("by button" mode). */
	sortOnOpen: boolean;
	skillTreeEnabled: boolean;
	skillTreeStyle: TreeStyle;
	skillTreeStep: number;
	skillTreeSpread: number;
	skillTreePinFiles: boolean;
	/** Top-level folder name → key of DIRECTIONS ("auto" when absent). */
	branchDirections: Record<string, string>;
	/** Colour-group queries this plugin wrote to graph.json (so it can replace them). */
	managedGraphQueries: string[];

	// Branch levels
	branchLevels: boolean;
	/** Animation of the level bar. */
	levelBarFx: BarFx;
	/** "Last 7 days" as pixel beakers; liquid colour ("" = Obsidian accent); a hue per day. */
	weekBeakers: boolean;
	liquidColor: string;
	liquidRainbow: boolean;
	/** Hide the "%% folder-hub:start/end %%" lines in Live Preview. */
	hideMarkers: boolean;

	// Owner page (character sheet)
	ownerName: string;
	ownerPage: string;
	ownerTheme: ProfileTheme;
	ownerCrt: boolean;
	/** What opens when Obsidian starts: nothing, the owner note, or the full-screen terminal. */
	ownerStart: "off" | "page" | "full";
	/** Desktop: the full-screen terminal also takes the whole monitor. */
	ownerMonitor: boolean;
	/** ASCII scene in the calendar and owner terminal ("off" hides the calendar card). */
	asciiScene: SceneSetting;
	/** Who sits in the writing scene instead of the owl (each with its own backdrop). */
	companion: Companion;
	/** How phrases under ASCII scenes appear: decoding glitch, typewriter or at once. */
	phraseFx: "glitch" | "type" | "none";
	/** Look of the writing companion's scene and of the workout campfire. */
	companionStyle: SceneStyle;
	campStyle: SceneStyle;
	/** Pixel size of the pixel-art scenes. */
	pixelSize: PixelSize;
	/** On Android: write widget.json for the home-screen widgets app. */
	widgetExport: boolean;

	// Studying (spaced repetition of notes)
	studyEnabled: boolean;
	/** New notes started per day. */
	studyNewPerDay: number;
	/** Cards asked per note in one review. */
	studyCardsPerNote: number;
	/** Notes with this tag are studied too (outside study modules). */
	studyTag: string;
	/** Once a day: ask whether to write the most wanted missing note today. */
	ideasDaily: boolean;

	// Workouts (from daily notes)
	workoutsEnabled: boolean;
	/** Heading of the workout section in daily notes. */
	workoutHeading: string;
	/** Rest days allowed between workouts before the campfire goes out. */
	workoutRest: number;
	/** Mercury ripple over the activity grid. */
	workoutMercury: boolean;
	/** Campfire card in the calendar. */
	workoutCalendar: boolean;
	/** Own lines for a burning campfire / for laziness, one per line. */
	workoutGood: string;
	workoutLazy: string;

	// Body weight & food (from daily notes)
	healthEnabled: boolean;
	dietHeading: string;
	/** Target body weight, kg (0 = none). */
	weightGoal: number;
	/** Daily goals (0 = none): kcal, protein g, water l. */
	calorieGoal: number;
	proteinGoal: number;
	waterGoal: number;

	// Sync PC <-> phone (per-device options live in the sync panel)
	/** Folders the sync leaves alone, comma or line separated. */
	syncExclude: string;
	/** Bigger files are not synced, MB. */
	syncMaxMB: number;
	syncStatusBar: boolean;

	// Graph effects
	fxEnabled: boolean;
	fxColor: string;
	fxInterval: number;
	fxRing: boolean;
	fxWave: boolean;
	rayStyle: RayStyle;
	rayMode: "pulse" | "constant";
	rayWidth: number;
	fxGlow: boolean;
	linkFlow: "off" | "all" | "hubs";
	linkFlowColor: string;
	linkFlowSpeed: number;
	graphGrow: boolean;
	graphFreeze: boolean;
	fxShowFps: boolean;
	/** Turn animations off when the OS asks for reduced motion (Windows "Animation effects" off etc.). */
	respectReducedMotion: boolean;
	/** Obsidian dressed like an ASCII desktop: black, greys, a monospace font and a field of dots. */
	deskTheme: boolean;
	/** Brightness of the dot field, 0..100 (0 = none). */
	deskDots: number;
	deskAnimate: boolean;
	deskMouse: boolean;
	deskClearText: boolean;
	deskMono: boolean;

	// Graph modules
	modulesEnabled: boolean;
	modules: ModuleDef[];
	/** "nebula": soft clouds that follow the notes; "outline": barriers with a border line. */
	moduleLook: "nebula" | "outline";
	moduleShape: ModuleShape;
	moduleLine: LineStyle;
	moduleLineWidth: number;
	/** Solid barriers: members can't leave their module, other notes can't get in. */
	moduleSolid: boolean;
	/** Modules as bubbles with their own physics (notes float inside, bubbles collide). Experimental. */
	moduleBubbles: boolean;
	/** Settings migrations already applied. */
	settingsRev: number;
	/** 0..1 — how much notes drift inside their bubble. */
	moduleFloat: number;
	moduleSize: number;
	moduleFill: boolean;
	moduleLabels: boolean;
	moduleAnimate: boolean;
	moduleIntro: "bubble" | "draw" | "none";
	moduleSeparate: boolean;
	moduleGap: number;
}

export const DEFAULT_NOTE_TEMPLATE = `---
tags:
  - {{tag}}
folder-index: true
cssclasses:
  - folder-hub-index
---

{{list}}
`;

export const DEFAULT_SETTINGS: FolderHubSettings = {
	autoCreate: true,
	indexName: "{{folder}}",
	newNoteTemplate: DEFAULT_NOTE_TEMPLATE,
	renameWithFolder: true,
	tag: "folder-index",

	layout: "list",
	columns: 3,
	tableHeaders: "Файлы",
	itemTemplate: "- {{link}}",
	dateFormat: "YYYY-MM-DD",
	preserveEdits: true,
	sortBy: "name",
	sortOrder: "asc",
	subfoldersFirst: true,

	includeNonMarkdown: true,
	excludedExtensions: "",
	linkSubfolderIndexes: true,
	includeNested: false,
	excludedFolders: "",

	highlightEnabled: true,
	highlightColor: "#e5a50a",
	highlightIcon: "★",
	highlightBold: true,
	highlightFolders: false,

	wordCountEnabled: true,
	dailyGoal: 500,
	showStatusBar: true,
	animations: true,
	dailyFolder: "",
	dailyFormat: "",
	dailyTemplate: "",

	layoutMode: "button",
	afterSort: "all",
	sortOnOpen: true,
	skillTreeEnabled: true,
	skillTreeStyle: "radial",
	skillTreeStep: 300,
	skillTreeSpread: 110,
	skillTreePinFiles: false,
	branchDirections: {},
	managedGraphQueries: [],

	branchLevels: true,
	levelBarFx: "energy",
	weekBeakers: true,
	liquidColor: "",
	liquidRainbow: false,
	hideMarkers: true,

	ownerName: "Владелец",
	ownerPage: "Владелец.md",
	ownerTheme: "green",
	ownerCrt: true,
	ownerStart: "off",
	ownerMonitor: false,
	asciiScene: "auto",
	companion: "owl",
	phraseFx: "glitch",
	companionStyle: "ascii",
	campStyle: "ascii",
	pixelSize: "medium",
	widgetExport: true,
	studyEnabled: true,
	studyNewPerDay: 10,
	studyCardsPerNote: 4,
	studyTag: "повторить",
	ideasDaily: true,

	workoutsEnabled: true,
	workoutHeading: "Тренировка",
	workoutRest: 2,
	workoutMercury: true,
	workoutCalendar: true,
	workoutGood: "",
	workoutLazy: "",

	healthEnabled: true,
	dietHeading: "Питание",
	weightGoal: 0,
	calorieGoal: 0,
	proteinGoal: 0,
	waterGoal: 0,

	syncExclude: "",
	syncMaxMB: 50,
	syncStatusBar: true,

	fxEnabled: true,
	fxColor: "#e5a50a",
	fxInterval: 4,
	fxRing: true,
	fxWave: true,
	rayStyle: "beam",
	rayMode: "pulse",
	rayWidth: 1,
	fxGlow: false,
	linkFlow: "hubs",
	linkFlowColor: "#9a9a9a",
	linkFlowSpeed: 30,
	graphGrow: true,
	graphFreeze: false,
	fxShowFps: false,
	respectReducedMotion: false,
	deskTheme: false,
	deskDots: 60,
	deskAnimate: true,
	deskMouse: true,
	deskClearText: true,
	deskMono: true,

	modulesEnabled: true,
	modules: [],
	moduleLook: "nebula",
	moduleShape: "cloud",
	moduleLine: "zigzag",
	moduleLineWidth: 1,
	moduleSolid: false,
	moduleBubbles: false,
	moduleFloat: 0.25,
	settingsRev: 3,
	moduleSize: 1,
	moduleFill: true,
	moduleLabels: true,
	moduleAnimate: true,
	moduleIntro: "bubble",
	moduleSeparate: true,
	moduleGap: 20,
};

type SettingTabId = "general" | "folders" | "writing" | "study" | "health" | "graph" | "owner" | "sync";

/** Settings are split into tabs, roughly in the order people set things up. */
const SETTING_TABS: { id: SettingTabId; label: string; icon: string }[] = [
	{ id: "general", label: "Общее", icon: "settings" },
	{ id: "folders", label: "Папки", icon: "folder-tree" },
	{ id: "writing", label: "Письмо", icon: "pen-line" },
	{ id: "study", label: "Учёба", icon: "graduation-cap" },
	{ id: "health", label: "Здоровье", icon: "dumbbell" },
	{ id: "graph", label: "Граф", icon: "git-fork" },
	{ id: "owner", label: "Терминал", icon: "terminal" },
	{ id: "sync", label: "Синхронизация", icon: "refresh-cw" },
];
const TAB_KEY = "obsorg-settings-tab";

export class FolderHubSettingTab extends PluginSettingTab {
	/** The open tab; remembered between openings. */
	private tab: SettingTabId = "folders";

	constructor(app: App, private plugin: FolderHubPlugin) {
		super(app, plugin);
		const saved = app.loadLocalStorage(TAB_KEY) as unknown;
		if (SETTING_TABS.some((t) => t.id === saved)) this.tab = saved as SettingTabId;
	}

	display(): void {
		const { containerEl } = this;
		containerEl.empty();
		containerEl.addClass("fh-settings");
		const bar = containerEl.createDiv({ cls: "fh-set-tabs", attr: { role: "tablist" } });
		const pane = containerEl.createDiv({ cls: "fh-set-pane", attr: { role: "tabpanel" } });
		for (const t of SETTING_TABS) {
			const active = t.id === this.tab;
			const btn = bar.createEl("button", { cls: "fh-set-tab" + (active ? " is-active" : ""), attr: { role: "tab", "aria-selected": String(active), type: "button" } });
			setIcon(btn.createSpan({ cls: "fh-set-tab-icon" }), t.icon);
			btn.createSpan({ text: t.label });
			btn.onclick = () => {
				if (this.tab === t.id) return;
				this.tab = t.id;
				this.app.saveLocalStorage(TAB_KEY, t.id);
				this.display();
				containerEl.scrollTop = 0;
			};
		}
		const draw: Record<SettingTabId, (el: HTMLElement) => void> = {
			general: (el) => this.tabGeneral(el),
			folders: (el) => this.tabFolders(el),
			writing: (el) => this.tabWriting(el),
			study: (el) => this.tabStudy(el),
			health: (el) => this.tabHealth(el),
			graph: (el) => this.tabGraph(el),
			owner: (el) => this.tabOwner(el),
			sync: (el) => this.tabSync(el),
		};
		draw[this.tab](pane);
	}

	/** Общее: анимации и заметки дня. */
	private tabGeneral(containerEl: HTMLElement) {
		const s = this.plugin.settings;
		const save = () => this.plugin.saveSettings();

		new Setting(containerEl).setName("Анимации").setHeading();

		new Setting(containerEl)
			.setName("Анимации")
			.setDesc("Кольцо прогресса, конфетти, перелистывание месяцев. Если в системе включено «уменьшить движение», анимации отключаются сами.")
			.addToggle((t) =>
				t.setValue(s.animations).onChange(async (v) => {
					s.animations = v;
					await save();
				}),
			);

		const osReduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
		new Setting(containerEl)
			.setName("Учитывать системное «Уменьшить движение»")
			.setDesc(
				(osReduced
					? "⚠ Сейчас в системе включено «уменьшить движение» (в Windows — выключены «Эффекты анимации»). "
					: "") + "Включено — анимации плагина выключаются, когда система просит меньше движения. Выключено — работают всегда, пока включены здесь.",
			)
			.addToggle((t) =>
				t.setValue(s.respectReducedMotion).onChange(async (v) => {
					s.respectReducedMotion = v;
					await save();
				}),
			);

		new Setting(containerEl).setName("Оформление Obsidian").setHeading();

		new Setting(containerEl)
			.setName("ASCII-рабочий стол")
			.setDesc("Весь Obsidian в чёрно-серых тонах без ярких акцентов, поверх — тихое поле из точек «.» и «:», как ASCII-обои. Точки видны только на тёмном, текст и кнопки не трогают, мышь не ловят. Работает поверх любой темы; выключите — всё вернётся как было.")
			.addToggle((t) =>
				t.setValue(s.deskTheme).onChange(async (v) => {
					s.deskTheme = v;
					await save();
					this.display();
				}),
			);
		if (s.deskTheme) {
			new Setting(containerEl)
				.setName("Яркость точек")
				.setDesc("0 — без поля, только цвета и шрифт.")
				.addSlider((sl) =>
					sl
						.setLimits(0, 100, 5)
						.setValue(s.deskDots)
						.setDynamicTooltip()
						.onChange(async (v) => {
							s.deskDots = v;
							await save();
						}),
				);
			const toggle = (name: string, desc: string, key: "deskAnimate" | "deskMouse" | "deskClearText" | "deskMono") =>
				new Setting(containerEl)
					.setName(name)
					.setDesc(desc)
					.addToggle((t) =>
						t.setValue(s[key]).onChange(async (v) => {
							s[key] = v;
							await save();
						}),
					);
			toggle("Поле движется", "Светлые пятна медленно плывут (8 кадров в секунду, на паузе, когда окно свёрнуто).", "deskAnimate");
			toggle("Подсветка у мыши", "Точки вокруг указателя становятся ярче.", "deskMouse");
			toggle("Чистый фон под текстом", "Не рисовать точки под текстом открытых заметок, в окнах и меню.", "deskClearText");
			toggle("Моноширинный шрифт", "Интерфейс и заметки шрифтом терминала (Cascadia Mono, Consolas, JetBrains Mono — что найдётся). Шрифты из настроек Obsidian «Внешний вид» важнее.", "deskMono");
		}

		new Setting(containerEl).setName("Заметки дня").setHeading();

		containerEl.createEl("p", { cls: "setting-item-description", text: "Откуда брать заметки дня: из них считаются тренировки, вес и питание, их же открывает календарь." });

		new Setting(containerEl)
			.setName("Папка заметок дня")
			.setDesc("Пусто — взять из встроенного плагина «Ежедневные заметки».")
			.addText((t) =>
				t.setPlaceholder("Дневник").setValue(s.dailyFolder).onChange(async (v) => {
					s.dailyFolder = v;
					await save();
				}),
			);

		new Setting(containerEl)
			.setName("Формат имени заметки дня")
			.setDesc("Формат moment.js, например YYYY-MM-DD или YYYY/MM/YYYY-MM-DD. Пусто — из «Ежедневных заметок» или YYYY-MM-DD.")
			.addText((t) =>
				t.setPlaceholder("YYYY-MM-DD").setValue(s.dailyFormat).onChange(async (v) => {
					s.dailyFormat = v;
					await save();
				}),
			);

		new Setting(containerEl)
			.setName("Шаблон заметки дня")
			.setDesc("Путь к файлу-шаблону. Поддерживаются {{date}}, {{date:DD.MM}}, {{time}}, {{title}}.")
			.addText((t) =>
				t.setPlaceholder("Шаблоны/День").setValue(s.dailyTemplate).onChange(async (v) => {
					s.dailyTemplate = v;
					await save();
				}),
			);
	}

	/** Папки: главные файлы. */
	private tabFolders(containerEl: HTMLElement) {
		const s = this.plugin.settings;
		const save = () => this.plugin.saveSettings();

		new Setting(containerEl).setName("Создание главного файла").setHeading();

		new Setting(containerEl)
			.setName("Создавать автоматически")
			.setDesc("При создании новой папки внутри неё сразу появляется главный файл.")
			.addToggle((t) =>
				t.setValue(s.autoCreate).onChange(async (v) => {
					s.autoCreate = v;
					await save();
				}),
			);

		new Setting(containerEl)
			.setName("Имя главного файла")
			.setDesc("{{folder}} — имя папки. Например «{{folder}}» или «_{{folder}}» или «{{folder}} (оглавление)».")
			.addText((t) =>
				t.setPlaceholder("{{folder}}").setValue(s.indexName).onChange(async (v) => {
					s.indexName = v || "{{folder}}";
					await save();
				}),
			);

		new Setting(containerEl)
			.setName("Переименовывать вместе с папкой")
			.setDesc("Переименовали папку — главный файл переименуется следом (ссылки на него обновятся).")
			.addToggle((t) =>
				t.setValue(s.renameWithFolder).onChange(async (v) => {
					s.renameWithFolder = v;
					await save();
				}),
			);

		new Setting(containerEl)
			.setName("Тег главных файлов")
			.setDesc("Добавляется в свойства главного файла. Нужен для раскраски в графе (запрос tag:#тег).")
			.addText((t) =>
				t.setPlaceholder("folder-index").setValue(s.tag).onChange(async (v) => {
					s.tag = v.replace(/^#/, "").trim();
					await save();
				}),
			);

		new Setting(containerEl)
			.setName("Шаблон нового главного файла")
			.setDesc(
				"{{list}} — место для списка ссылок, {{folder}} — имя папки, {{tag}} — тег, {{date}} — дата создания. " +
					"Всё вне списка можно свободно редактировать.",
			)
			.addTextArea((t) => {
				t.setValue(s.newNoteTemplate).onChange(async (v) => {
					s.newNoteTemplate = v;
					await save();
				});
				t.inputEl.rows = 9;
				t.inputEl.addClass("folder-hub-textarea");
			})
			.addExtraButton((b) =>
				b
					.setIcon("rotate-ccw")
					.setTooltip("Вернуть шаблон по умолчанию")
					.onClick(async () => {
						s.newNoteTemplate = DEFAULT_NOTE_TEMPLATE;
						await save();
						this.display();
					}),
			);

		// ------------------------------------------------------------------
		new Setting(containerEl).setName("Как выглядит список").setHeading();

		new Setting(containerEl)
			.setName("Раскладка")
			.setDesc("Как записывать ссылки [[...]] на файлы папки.")
			.addDropdown((d) =>
				d
					.addOptions({
						list: "Столбик (маркированный список)",
						numbered: "Нумерованный список",
						table: "Таблица в несколько колонок",
						custom: "Свой шаблон строки",
					})
					.setValue(s.layout)
					.onChange(async (v) => {
						s.layout = v as Layout;
						await save();
						this.display();
					}),
			);

		if (s.layout === "table") {
			new Setting(containerEl)
				.setName("Количество колонок")
				.addSlider((sl) =>
					sl
						.setLimits(1, 6, 1)
						.setValue(s.columns)
						.setDynamicTooltip()
						.onChange(async (v) => {
							s.columns = v;
							await save();
						}),
				);
			new Setting(containerEl)
				.setName("Заголовки колонок")
				.setDesc("Через запятую. Пустые — без подписи.")
				.addText((t) =>
					t.setValue(s.tableHeaders).onChange(async (v) => {
						s.tableHeaders = v;
						await save();
					}),
				);
		}

		if (s.layout === "custom") {
			new Setting(containerEl)
				.setName("Шаблон строки")
				.setDesc(
					"{{link}} — ссылка [[...]], {{name}} — имя, {{ext}} — расширение, {{path}} — путь, " +
						"{{n}} — номер, {{ctime}}/{{mtime}} — даты создания/изменения, {{type}} — file/folder. " +
						"Пример: «- [ ] {{link}} ({{ctime}})».",
				)
				.addText((t) =>
					t.setValue(s.itemTemplate).onChange(async (v) => {
						s.itemTemplate = v;
						await save();
					}),
				);
			new Setting(containerEl)
				.setName("Формат даты")
				.setDesc("Формат moment.js, например YYYY-MM-DD или DD.MM.YYYY.")
				.addText((t) =>
					t.setValue(s.dateFormat).onChange(async (v) => {
						s.dateFormat = v;
						await save();
					}),
				);
		}

		new Setting(containerEl)
			.setName("Сохранять ручные правки внутри списка")
			.setDesc(
				"Можно менять порядок строк, дописывать пояснения рядом со ссылками, вставлять заголовки — " +
					"плагин только добавит новые файлы в конец и уберёт строки удалённых. " +
					"Выключите, чтобы список всегда пересобирался с сортировкой. (Для таблицы всегда пересобирается.)",
			)
			.addToggle((t) =>
				t.setValue(s.preserveEdits).onChange(async (v) => {
					s.preserveEdits = v;
					await save();
				}),
			);

		new Setting(containerEl)
			.setName("Прятать служебные метки при редактировании")
			.setDesc(
				"Строки «%% folder-hub:start %%» и «%% folder-hub:end %%» отмечают, где плагин пишет список. В режиме чтения они " +
					"не видны всегда; с этой опцией их не видно и в режиме редактирования (Live Preview). В режиме исходного кода они видны.",
			)
			.addToggle((t) =>
				t.setValue(s.hideMarkers).onChange(async (v) => {
					s.hideMarkers = v;
					await save();
					this.plugin.applyEditorExtensions();
				}),
			);

		new Setting(containerEl)
			.setName("Сортировка")
			.addDropdown((d) =>
				d
					.addOptions({ name: "По имени", ctime: "По дате создания", mtime: "По дате изменения" })
					.setValue(s.sortBy)
					.onChange(async (v) => {
						s.sortBy = v as SortBy;
						await save();
					}),
			)
			.addDropdown((d) =>
				d
					.addOptions({ asc: "По возрастанию", desc: "По убыванию" })
					.setValue(s.sortOrder)
					.onChange(async (v) => {
						s.sortOrder = v as SortOrder;
						await save();
					}),
			);

		new Setting(containerEl)
			.setName("Подпапки сначала")
			.setDesc("Ссылки на главные файлы подпапок — в начале списка.")
			.addToggle((t) =>
				t.setValue(s.subfoldersFirst).onChange(async (v) => {
					s.subfoldersFirst = v;
					await save();
				}),
			);

		// ------------------------------------------------------------------
		new Setting(containerEl).setName("Какие файлы попадают в список").setHeading();

		new Setting(containerEl)
			.setName("Не только заметки")
			.setDesc("Включать картинки, PDF, canvas и т.д. Выключено — только .md.")
			.addToggle((t) =>
				t.setValue(s.includeNonMarkdown).onChange(async (v) => {
					s.includeNonMarkdown = v;
					await save();
				}),
			);

		new Setting(containerEl)
			.setName("Исключить расширения")
			.setDesc("Через запятую, например: png, jpg, pdf")
			.addText((t) =>
				t.setValue(s.excludedExtensions).onChange(async (v) => {
					s.excludedExtensions = v;
					await save();
				}),
			);

		new Setting(containerEl)
			.setName("Связывать с подпапками")
			.setDesc("Добавлять ссылку на главный файл каждой подпапки — в графе получится дерево: Меню → Подменю → файлы.")
			.addToggle((t) =>
				t.setValue(s.linkSubfolderIndexes).onChange(async (v) => {
					s.linkSubfolderIndexes = v;
					await save();
				}),
			);

		new Setting(containerEl)
			.setName("Включать файлы из вложенных папок")
			.setDesc("Перечислять в главном файле вообще все файлы, включая файлы подпапок любой глубины.")
			.addToggle((t) =>
				t.setValue(s.includeNested).onChange(async (v) => {
					s.includeNested = v;
					await save();
				}),
			);

		new Setting(containerEl)
			.setName("Исключённые папки")
			.setDesc("По одной на строку (путь от корня хранилища). В них и их подпапках главные файлы не создаются.")
			.addTextArea((t) => {
				t.setPlaceholder("Templates\nAttachments").setValue(s.excludedFolders).onChange(async (v) => {
					s.excludedFolders = v;
					await save();
				});
				t.inputEl.rows = 4;
			});

		// ------------------------------------------------------------------
		new Setting(containerEl).setName("Выделение главного файла").setHeading();

		new Setting(containerEl)
			.setName("Выделять в проводнике файлов")
			.addToggle((t) =>
				t.setValue(s.highlightEnabled).onChange(async (v) => {
					s.highlightEnabled = v;
					await save();
				}),
			);

		new Setting(containerEl)
			.setName("Цвет")
			.setDesc("Используется в проводнике, в заголовке заметки и для группы в графе.")
			.addColorPicker((c) =>
				c.setValue(s.highlightColor).onChange(async (v) => {
					s.highlightColor = v;
					await save();
				}),
			);

		new Setting(containerEl)
			.setName("Значок")
			.setDesc("Символ перед именем главного файла (★, 📌, 🗂, ◆ …). Пусто — без значка.")
			.addText((t) =>
				t.setValue(s.highlightIcon).onChange(async (v) => {
					s.highlightIcon = v;
					await save();
				}),
			);

		new Setting(containerEl)
			.setName("Жирный шрифт")
			.addToggle((t) =>
				t.setValue(s.highlightBold).onChange(async (v) => {
					s.highlightBold = v;
					await save();
				}),
			);

		new Setting(containerEl)
			.setName("Подкрашивать и саму папку")
			.setDesc("Папки, в которых есть главный файл, тоже окрашиваются.")
			.addToggle((t) =>
				t.setValue(s.highlightFolders).onChange(async (v) => {
					s.highlightFolders = v;
					await save();
				}),
			);

		new Setting(containerEl)
			.setName("Цвет в графе")
			.setDesc("Добавить в граф цветовую группу tag:#<тег> выбранного цвета — главные файлы будут выделены в графе.")
			.addButton((b) =>
				b.setButtonText("Добавить в граф").onClick(() => this.plugin.addGraphColorGroup()),
			);

		// ------------------------------------------------------------------
		new Setting(containerEl).setName("Действия").setHeading();

		new Setting(containerEl)
			.setName("Создать главные файлы во всех существующих папках")
			.addButton((b) => b.setButtonText("Создать").onClick(() => this.plugin.createAll()));

		new Setting(containerEl)
			.setName("Перестроить все главные файлы")
			.setDesc("Применить новую раскладку/сортировку ко всем. Ручные правки внутри списка будут сброшены (текст вне списка не трогается).")
			.addButton((b) =>
				b
					.setButtonText("Перестроить")
					.setWarning()
					.onClick(async () => {
						await this.plugin.updateAll(true);
					}),
			);
	}

	/** Письмо: счётчик слов и сценка. */
	private tabWriting(containerEl: HTMLElement) {
		const s = this.plugin.settings;
		const save = () => this.plugin.saveSettings();

		new Setting(containerEl).setName("Счётчик слов и календарь").setHeading();

		new Setting(containerEl)
			.setName("Считать слова за день")
			.setDesc(
				"Учитываются слова, которые вы пишете в открытой заметке. Изменения от синхронизации и других плагинов не считаются. " +
					"Календарь открывается значком 📅 на боковой ленте или командой «Открыть календарь и счётчик слов».",
			)
			.addToggle((t) =>
				t.setValue(s.wordCountEnabled).onChange(async (v) => {
					s.wordCountEnabled = v;
					await save();
				}),
			);

		new Setting(containerEl)
			.setName("Цель на день (слов)")
			.setDesc("0 — без цели.")
			.addText((t) => {
				t.inputEl.type = "number";
				t.inputEl.min = "0";
				t.setValue(String(s.dailyGoal)).onChange(async (v) => {
					const n = Math.max(0, Math.floor(Number(v)) || 0);
					s.dailyGoal = n;
					await save();
				});
			});

		new Setting(containerEl)
			.setName("Мензурки в «Последних 7 днях»")
			.setDesc("Вместо столбиков — пиксельные стеклянные мензурки с делениями: жидкость налита по числу слов за день, по ней идёт рябь, поднимаются пузырьки; когда цель дня выполнена — пена и больше пузырьков. Наведите курсор — жидкость плеснёт.")
			.addToggle((t) =>
				t.setValue(s.weekBeakers).onChange(async (v) => {
					s.weekBeakers = v;
					await save();
				}),
			);

		const colorSetting = new Setting(containerEl)
			.setName("Цвет жидкости")
			.setDesc("Для мензурок и пробирок уровня веток. По умолчанию — главный (акцентный) цвет Obsidian; кнопка ↺ возвращает его.");
		colorSetting.addColorPicker((c) =>
			c.setValue(s.liquidColor || "#8a5cf5").onChange(async (v) => {
				s.liquidColor = v;
				await save();
				this.plugin.levels.refreshViews();
			}),
		);
		colorSetting.addExtraButton((b) =>
			b
				.setIcon("rotate-ccw")
				.setTooltip("Цвет Obsidian")
				.onClick(async () => {
					s.liquidColor = "";
					await save();
					this.plugin.levels.refreshViews();
					this.display();
				}),
		);

		new Setting(containerEl)
			.setName("Разные цвета по дням")
			.setDesc("У каждого дня своя жидкость: цвет поворачивается по кругу оттенков от выбранного, у сегодняшнего — сам выбранный.")
			.addToggle((t) =>
				t.setValue(s.liquidRainbow).onChange(async (v) => {
					s.liquidRainbow = v;
					await save();
				}),
			);

		new Setting(containerEl)
			.setName("Показывать в строке состояния")
			.setDesc("Только на компьютере: «✍ 342 / 500» внизу окна.")
			.addToggle((t) =>
				t.setValue(s.showStatusBar).onChange(async (v) => {
					s.showStatusBar = v;
					await save();
				}),
			);

		new Setting(containerEl).setName("Сценка в календаре").setHeading();

		new Setting(containerEl)
			.setName("ASCII-сценка в календаре")
			.setDesc("Живая картинка из символов с подбадривающей фразой. «Авто» сама выбирает по тому, как идут дела: росток — день ещё не начат, сова — пишешь, костёр — серия от трёх дней и цель выполнена. Её же можно вставить в любую заметку блоком ```obsorg-ascii```.")
			.addDropdown((d) =>
				d
					.addOptions({ auto: "Авто", owl: "Сова-писарь", plant: "Росток", fire: "Костёр серии", off: "Не показывать" })
					.setValue(s.asciiScene)
					.onChange(async (v) => {
						s.asciiScene = v as SceneSetting;
						await save();
					}),
			);

		new Setting(containerEl)
			.setName("Спутник писаря")
			.setDesc("Кто сидит в сценке вместо совы. У каждого свой фон: ночной лес, кладбище, скалы, круг призыва, луг у частокола, шахта. Настроение и фразы тоже свои.")
			.addDropdown((d) =>
				d
					.addOptions(COMPANIONS as Record<string, string>)
					.setValue(s.companion)
					.onChange(async (v) => {
						s.companion = v as Companion;
						await save();
					}),
			);

		new Setting(containerEl)
			.setName("Стиль сценки")
			.setDesc("Та же сценка со спутником (и совой) — символами или пиксель-артом: ступенчатые тени с дизерингом и медленный блик по светлым местам. Росток и маленький костёр остаются символами. В заметке: строка «стиль: пиксель» в блоке ```obsorg-ascii```.")
			.addDropdown((d) =>
				d
					.addOptions({ ascii: "ASCII — символы", pixel: "Пиксель-арт" })
					.setValue(s.companionStyle)
					.onChange(async (v) => {
						s.companionStyle = v as SceneStyle;
						await save();
					}),
			);

		new Setting(containerEl)
			.setName("Размер пикселя")
			.setDesc("Для пиксель-арта спутника и костра тренировок. Крупные — грубо и издалека читаемо, мелкие — больше деталей (лицо, складки, пламя).")
			.addDropdown((d) =>
				d
					.addOptions(PIXEL_SIZES)
					.setValue(s.pixelSize)
					.onChange(async (v) => {
						s.pixelSize = v as PixelSize;
						await save();
					}),
			);

		new Setting(containerEl)
			.setName("Эффект фраз")
			.setDesc("Как появляются фразы под сценками (писарь и костёр тренировок). «Глюк» — текст проявляется из мусорных символов и иногда коротко сбоит. Без анимаций фраза показывается сразу.")
			.addDropdown((d) =>
				d
					.addOptions({ glitch: "Глюк", type: "Печатная машинка", none: "Сразу" })
					.setValue(s.phraseFx)
					.onChange(async (v) => {
						s.phraseFx = v as "glitch" | "type" | "none";
						await save();
					}),
			);

		new Setting(containerEl)
			.setName("Виджеты на рабочем столе (Android)")
			.setDesc("На телефоне плагин пишет небольшой файл widget.json в свою папку, а приложение «ObsOrg Виджеты» показывает из него костёр тренировок и календарь на рабочем столе. APK лежит в релизах на GitHub. На компьютере ничего не делает.")
			.addToggle((t) =>
				t.setValue(s.widgetExport).onChange(async (v) => {
					s.widgetExport = v;
					await save();
					if (v) this.plugin.widgets.soon(500);
				}),
			);

		new Setting(containerEl).setName("Статистика").setHeading();

		let armed = false;
		new Setting(containerEl)
			.setName("Сбросить статистику слов")
			.setDesc("Удаляет историю по всем дням. Заметки не затрагиваются.")
			.addButton((b) =>
				b.setButtonText("Сбросить").onClick(async () => {
					if (!armed) {
						armed = true;
						b.setButtonText("Точно сбросить?").setWarning();
						window.setTimeout(() => {
							armed = false;
							b.setButtonText("Сбросить").buttonEl.removeClass("mod-warning");
						}, 4000);
						return;
					}
					armed = false;
					await this.plugin.resetStats();
					b.setButtonText("Сброшено ✓").buttonEl.removeClass("mod-warning");
				}),
			);
	}

	/** Здоровье: тренировки, вес, питание. */
	private tabHealth(containerEl: HTMLElement) {
		const s = this.plugin.settings;
		const save = () => this.plugin.saveSettings();

		new Setting(containerEl).setName("Тренировки").setHeading();

		new Setting(containerEl)
			.setName("Считать тренировки из заметок дня")
			.setDesc("Строки вида «- Отжимания: Заходов 3 по 15», «- Приседания: 4x20 · 40 кг», «- Планка: 3 по 60 сек», «- Бег: 5 км» в заметках дня попадают в статистику, календарь и терминал (вкладка ТРЕН).")
			.addToggle((t) =>
				t.setValue(s.workoutsEnabled).onChange(async (v) => {
					s.workoutsEnabled = v;
					await save();
				}),
			);

		new Setting(containerEl)
			.setName("Заголовок раздела тренировки")
			.setDesc("Под этим заголовком (## Тренировка) засчитываются и короткие записи: «Пресс: 50», «Скакалка: 1:30», «Отжимания: 15, 12, 10». Сюда же кнопка «Тренировка» дописывает строки. Заголовки со словами «спорт», «зал», «упражнения» тоже подходят.")
			.addText((t) =>
				t.setPlaceholder("Тренировка").setValue(s.workoutHeading).onChange(async (v) => {
					s.workoutHeading = v.trim() || "Тренировка";
					await save();
				}),
			);

		new Setting(containerEl)
			.setName("Дней отдыха без потери серии")
			.setDesc("Сколько дней можно пропустить между тренировками, чтобы костёр не погас.")
			.addSlider((sl) =>
				sl
					.setLimits(0, 6, 1)
					.setValue(s.workoutRest)
					.setDynamicTooltip()
					.onChange(async (v) => {
						s.workoutRest = v;
						await save();
					}),
			);

		new Setting(containerEl)
			.setName("Ртутная рябь в «Активности»")
			.setDesc(
				"Сетка активности в статистике тренировок — лужица ртути: в клетки падают капли, кольца ряби расходятся и " +
					"переливаются пиксельными бликами (наведите курсор — тоже капнет). Выключается и общим выключателем анимаций.",
			)
			.addToggle((t) =>
				t.setValue(s.workoutMercury).onChange(async (v) => {
					s.workoutMercury = v;
					await save();
					document.querySelectorAll(".fh-stats").forEach((el) => el.dispatchEvent(new CustomEvent("fh-stats-rerender")));
				}),
			);

		new Setting(containerEl)
			.setName("Стиль костра тренировок")
			.setDesc("Лагерь с костром и тренирующимся — символами или пиксель-артом (пламя и отсветы своей огненной палитрой).")
			.addDropdown((d) =>
				d
					.addOptions({ ascii: "ASCII — символы", pixel: "Пиксель-арт" })
					.setValue(s.campStyle)
					.onChange(async (v) => {
						s.campStyle = v as SceneStyle;
						await save();
					}),
			);

		new Setting(containerEl)
			.setName("Костёр тренировок в календаре")
			.setDesc("Карточка с костром серии, фразой и кнопкой добавления. Дни с тренировкой в любом случае отмечаются в сетке месяца.")
			.addToggle((t) =>
				t.setValue(s.workoutCalendar).onChange(async (v) => {
					s.workoutCalendar = v;
					await save();
				}),
			);

		const phrases = (name: string, desc: string, key: "workoutGood" | "workoutLazy", ph: string) =>
			new Setting(containerEl)
				.setName(name)
				.setDesc(desc)
				.addTextArea((t) => {
					t.setPlaceholder(ph).setValue(s[key]).onChange(async (v) => {
						s[key] = v;
						await save();
					});
					t.inputEl.rows = 4;
					t.inputEl.addClass("fh-wide-textarea");
				});
		phrases("Свои фразы: костёр горит", "По одной на строку, добавляются к встроенным (в духе Готики). Подстановки: {n} — серия, {дней} — «дня/дней», {w} — тренировок за неделю.", "workoutGood", "Спящий не пройдёт!");
		phrases("Свои фразы: разленился", "По одной на строку. {i} — сколько дней без тренировки, {дней} — склонение.", "workoutLazy", "Белиар уже здесь… {i} {дней} без тренировки.");

		// ------------------------------------------------------------------
		new Setting(containerEl).setName("Вес тела и питание").setHeading();

		new Setting(containerEl)
			.setName("Считать вес и питание из заметок дня")
			.setDesc("«Вес тела: 72,4» где угодно в заметке дня; под заголовком «## Питание» — приёмы пищи («- Обед: гречка · 650 ккал · Б 45 Ж 15 У 70»), «- Вода: 1,5 л», «Калории: 1900». Статистика — во вкладках «Вес» и «Питание».")
			.addToggle((t) =>
				t.setValue(s.healthEnabled).onChange(async (v) => {
					s.healthEnabled = v;
					await save();
				}),
			);

		new Setting(containerEl)
			.setName("Заголовок раздела питания")
			.setDesc("Под ним считаются приёмы пищи и БЖУ; сюда же кнопки дописывают еду и вес. Заголовки «Еда», «Диета», «Рацион» тоже подходят.")
			.addText((t) =>
				t.setPlaceholder("Питание").setValue(s.dietHeading).onChange(async (v) => {
					s.dietHeading = v.trim() || "Питание";
					await save();
				}),
			);

		const goal = (name: string, desc: string, key: "weightGoal" | "calorieGoal" | "proteinGoal" | "waterGoal", ph: string) =>
			new Setting(containerEl)
				.setName(name)
				.setDesc(desc)
				.addText((t) => {
					t.inputEl.type = "number";
					t.setPlaceholder(ph)
						.setValue(s[key] ? String(s[key]) : "")
						.onChange(async (v) => {
							const n = parseFloat(v.replace(",", "."));
							s[key] = Number.isFinite(n) && n > 0 ? n : 0;
							await save();
						});
				});
		goal("Цель по весу, кг", "Пусто — без цели. Ниже стартового веса — худеем, выше — набираем.", "weightGoal", "70");
		goal("Калории в день", "Норма для графика и подсказок (±10 % — в норме).", "calorieGoal", "2200");
		goal("Белок в день, г", "", "proteinGoal", "120");
		goal("Вода в день, л", "", "waterGoal", "2");
	}

	/** Граф: дерево, модули, эффекты, уровни. */
	private tabGraph(containerEl: HTMLElement) {
		const s = this.plugin.settings;
		const save = () => this.plugin.saveSettings();

		new Setting(containerEl).setName("Граф: дерево прокачки").setHeading();

		containerEl.createEl("p", {
			cls: "setting-item-description",
			text:
				"Каждая папка верхнего уровня — ветка, которая растёт в свою сторону. Главные файлы папок закрепляются " +
				"как узлы навыков, файлы висят на них листьями. Использует внутренние механизмы графа Obsidian: " +
				"после обновления Obsidian может перестать работать — тогда просто выключите.",
		});

		new Setting(containerEl)
			.setName("Когда упорядочивать граф")
			.setDesc(
				"«По кнопке»: граф живёт своей физикой; кнопка ✨ «Упорядочить граф» в заголовке графа (или команда) " +
					"плавно раскладывает ветки и модули, держит порядок пару секунд и отпускает заметки — они снова плавают. " +
					"«Всегда»: порядок держится постоянно (заметки закреплены).",
			)
			.addDropdown((d) =>
				d
					.addOptions({ button: "По кнопке — рассортировать и отпустить", always: "Всегда держать порядок" })
					.setValue(s.layoutMode)
					.onChange(async (v) => {
						s.layoutMode = v as FolderHubSettings["layoutMode"];
						await save();
						this.display();
					}),
			);

		if (s.layoutMode === "button") {
			new Setting(containerEl)
				.setName("Упорядочивать при открытии графа")
				.setDesc("Через секунду после открытия граф упорядочивается сам (без уведомления), чтобы модули не стояли внахлёст.")
				.addToggle((t) =>
					t.setValue(s.sortOnOpen).onChange(async (v) => {
						s.sortOnOpen = v;
						await save();
					}),
				);

			new Setting(containerEl)
				.setName("После сортировки")
				.setDesc(
					"Физика Obsidian тянет всё к центру, поэтому полностью отпущенные модули через пару секунд снова сбиваются в кучу. " +
						"«Держать якоря»: на месте остаётся только главный файл каждого модуля, остальные заметки плавают вокруг него.",
				)
				.addDropdown((d) =>
					d
						.addOptions({ all: "Отпустить всё — живая физика (рекомендуется)", anchors: "Держать главные файлы модулей на месте" })
						.setValue(s.afterSort)
						.onChange(async (v) => {
							s.afterSort = v as FolderHubSettings["afterSort"];
							await save();
						}),
				);
		}

		new Setting(containerEl)
			.setName("Раскладывать граф ветками")
			.addToggle((t) =>
				t.setValue(s.skillTreeEnabled).onChange(async (v) => {
					s.skillTreeEnabled = v;
					await save();
				}),
			);

		new Setting(containerEl)
			.setName("Форма")
			.addDropdown((d) =>
				d
					.addOptions({ radial: "Звезда — ветки во все стороны", up: "Дерево прокачки — ветки растут вверх" })
					.setValue(s.skillTreeStyle)
					.onChange(async (v) => {
						s.skillTreeStyle = v as TreeStyle;
						await save();
						this.display();
					}),
			);

		new Setting(containerEl)
			.setName("Длина ветки")
			.setDesc("Расстояние между уровнями.")
			.addSlider((sl) =>
				sl
					.setLimits(120, 700, 20)
					.setValue(s.skillTreeStep)
					.setDynamicTooltip()
					.onChange(async (v) => {
						s.skillTreeStep = v;
						await save();
					}),
			);

		if (s.skillTreeStyle === "radial") {
			new Setting(containerEl)
				.setName("Ширина веера ветки")
				.setDesc("Насколько широко расходятся подпапки одной ветки, в градусах.")
				.addSlider((sl) =>
					sl
						.setLimits(30, 180, 5)
						.setValue(s.skillTreeSpread)
						.setDynamicTooltip()
						.onChange(async (v) => {
							s.skillTreeSpread = v;
							await save();
						}),
				);
		}

		new Setting(containerEl)
			.setName("Закреплять и файлы")
			.setDesc("Выключено — файлы свободно «плавают» вокруг своего узла. Включено — выстраиваются аккуратным веером.")
			.addToggle((t) =>
				t.setValue(s.skillTreePinFiles).onChange(async (v) => {
					s.skillTreePinFiles = v;
					await save();
				}),
			);

		const roots = this.plugin.graphTree.buildTree().sort((a, b) => a.name.localeCompare(b.name));
		if (s.skillTreeStyle === "radial" && roots.length) {
			const dirOptions: Record<string, string> = { auto: "Авто" };
			for (const [k, v] of Object.entries(DIRECTIONS)) dirOptions[k] = v.label;
			containerEl.createEl("div", { cls: "setting-item-name fh-subheading", text: "Направления веток" });
			for (const root of roots) {
				new Setting(containerEl).setName(root.name).addDropdown((d) =>
					d
						.addOptions(dirOptions)
						.setValue(s.branchDirections[root.name] ?? "auto")
						.onChange(async (v) => {
							if (v === "auto") delete s.branchDirections[root.name];
							else s.branchDirections[root.name] = v;
							await save();
						}),
				);
			}
		}

		this.displayModules(containerEl);

		// ------------------------------------------------------------------
		new Setting(containerEl).setName("Граф: эффекты").setHeading();

		new Setting(containerEl)
			.setName("Эффекты в графе")
			.setDesc("Рисуются поверх графа, сам граф не меняется. Отключаются вместе с общим переключателем «Анимации».")
			.addToggle((t) =>
				t.setValue(s.fxEnabled).onChange(async (v) => {
					s.fxEnabled = v;
					await save();
				}),
			);

		new Setting(containerEl)
			.setName("Цвет импульса")
			.addColorPicker((c) =>
				c.setValue(s.fxColor).onChange(async (v) => {
					s.fxColor = v;
					await save();
				}),
			);

		new Setting(containerEl)
			.setName("Интервал импульса, секунд")
			.addSlider((sl) =>
				sl
					.setLimits(1, 20, 1)
					.setValue(s.fxInterval)
					.setDynamicTooltip()
					.onChange(async (v) => {
						s.fxInterval = v;
						await save();
					}),
			);

		new Setting(containerEl)
			.setName("Кольцо")
			.setDesc("От главного файла расходится кольцо.")
			.addToggle((t) =>
				t.setValue(s.fxRing).onChange(async (v) => {
					s.fxRing = v;
					await save();
				}),
			);

		new Setting(containerEl)
			.setName("Лучи по связям")
			.setDesc("От главного файла по связям к файлам и подпапкам бегут лучи.")
			.addToggle((t) =>
				t.setValue(s.fxWave).onChange(async (v) => {
					s.fxWave = v;
					await save();
					this.display();
				}),
			);

		if (s.fxWave) {
			new Setting(containerEl)
				.setName("Вид луча")
				.setDesc("Искра — светящаяся точка; Луч — лазер с ярким концом; Энергия — волнистый поток плазмы; Электричество — мерцающая молния с разрядами.")
				.addDropdown((d) =>
					d
						.addOptions(RAY_STYLES)
						.setValue(s.rayStyle)
						.onChange(async (v) => {
							s.rayStyle = v as RayStyle;
							await save();
						}),
				);

			new Setting(containerEl)
				.setName("Режим лучей")
				.addDropdown((d) =>
					d
						.addOptions({
							pulse: "По импульсу — волной по ветке",
							constant: "Постоянно",
						})
						.setValue(s.rayMode)
						.onChange(async (v) => {
							s.rayMode = v as FolderHubSettings["rayMode"];
							await save();
						}),
				);

			new Setting(containerEl)
				.setName("Толщина лучей")
				.addSlider((sl) =>
					sl
						.setLimits(0.5, 3, 0.25)
						.setValue(s.rayWidth)
						.setDynamicTooltip()
						.onChange(async (v) => {
							s.rayWidth = v;
							await save();
						}),
				);
		}

		new Setting(containerEl)
			.setName("Свечение")
			.setDesc("Главные файлы мягко «дышат» светом.")
			.addToggle((t) =>
				t.setValue(s.fxGlow).onChange(async (v) => {
					s.fxGlow = v;
					await save();
				}),
			);

		new Setting(containerEl)
			.setName("Анимация связей")
			.setDesc("По линиям бегут штрихи в направлении ссылки — как анимированные стрелки.")
			.addDropdown((d) =>
				d
					.addOptions({ off: "Статично", hubs: "Только от главных файлов", all: "Все связи" })
					.setValue(s.linkFlow)
					.onChange(async (v) => {
						s.linkFlow = v as FolderHubSettings["linkFlow"];
						await save();
						this.display();
					}),
			);

		if (s.linkFlow !== "off") {
			new Setting(containerEl)
				.setName("Цвет и скорость потока")
				.addColorPicker((c) =>
					c.setValue(s.linkFlowColor).onChange(async (v) => {
						s.linkFlowColor = v;
						await save();
					}),
				)
				.addSlider((sl) =>
					sl
						.setLimits(5, 120, 5)
						.setValue(s.linkFlowSpeed)
						.setDynamicTooltip()
						.onChange(async (v) => {
							s.linkFlowSpeed = v;
							await save();
						}),
				);
		}

		new Setting(containerEl)
			.setName("Рост дерева при открытии")
			.setDesc("Узлы вырастают из центра ветка за веткой, уровень за уровнем (нужна раскладка ветками).")
			.addToggle((t) =>
				t.setValue(s.graphGrow).onChange(async (v) => {
					s.graphGrow = v;
					await save();
				}),
			);

		new Setting(containerEl)
			.setName("Показывать FPS")
			.setDesc(
				"Счётчик кадров в углу графа и текущее качество эффектов. Качество подстраивается само: " +
					"если кадр рисуется слишком долго, эффекты упрощаются, чтобы держать 60 FPS.",
			)
			.addToggle((t) =>
				t.setValue(s.fxShowFps).onChange(async (v) => {
					s.fxShowFps = v;
					await save();
				}),
			);

		new Setting(containerEl)
			.setName("Заморозить граф")
			.setDesc("Когда узлы улягутся, они перестают двигаться. Меньше нагрузка на телефон. Эффекты продолжают работать.")
			.addToggle((t) =>
				t.setValue(s.graphFreeze).onChange(async (v) => {
					s.graphFreeze = v;
					await save();
				}),
			);

		// ------------------------------------------------------------------
		new Setting(containerEl).setName("Уровни веток").setHeading();

		new Setting(containerEl)
			.setName("Показывать уровень ветки")
			.setDesc(
				"Опыт ветки = слова во всех её заметках + 25 за каждую заметку. Карточка уровня стоит в самом начале списка " +
					"главного файла, в панели календаря — список веток. При повышении уровня — уведомление и вспышка в графе. " +
					"Выключите, чтобы убрать карточку из всех главных файлов полностью.",
			)
			.addToggle((t) =>
				t.setValue(s.branchLevels).onChange(async (v) => {
					s.branchLevels = v;
					await save();
					await this.plugin.updateAll(false);
				}),
			);

		new Setting(containerEl)
			.setName("Анимация полосы уровня")
			.setDesc("Для карточки уровня в главных файлах и списка «Ветки» в календаре (там его можно сменить и кнопкой в заголовке). Энергия течёт к краю полосы, рябь бежит по ней волнами, блик изредка пробегает. «Пиксельная жидкость» — полоса становится стеклянной пробиркой с жидкостью, рябью и пузырьками (цвет — как у мензурок в календаре). Без анимации — спокойная полоса.")
			.addDropdown((d) =>
				d
					.addOptions(BAR_FX)
					.setValue(s.levelBarFx)
					.onChange(async (v) => {
						s.levelBarFx = v as BarFx;
						await save();
						this.plugin.levels.refreshViews();
					}),
			);
	}

	/** Терминал владельца. */
	private tabOwner(containerEl: HTMLElement) {
		const s = this.plugin.settings;
		const save = () => this.plugin.saveSettings();

		new Setting(containerEl).setName("Главная страница владельца").setHeading();
		containerEl.createEl("p", {
			cls: "setting-item-description",
			text:
				"Лист персонажа для хранилища в виде ретро-терминала: характеристики О.Б.С.И.Д.И.А.Н., уровень, навыки-ветки, " +
				"черты и состояния, инвентарь файлов, квесты из задач и карта папок. Блок ```obsorg-profile``` можно вставить в любую заметку.",
		});
		new Setting(containerEl).setName("Имя владельца").addText((t) =>
			t.setValue(s.ownerName).onChange(async (v) => {
				s.ownerName = v.trim() || "Владелец";
				await save();
				this.plugin.profile.refresh();
			}),
		);
		new Setting(containerEl)
			.setName("Страница")
			.setDesc("Путь к заметке. Если её нет — она создаётся при первом открытии.")
			.addText((t) =>
				t.setPlaceholder("Владелец.md").setValue(s.ownerPage).onChange(async (v) => {
					s.ownerPage = v.trim() || "Владелец.md";
					await save();
				}),
			)
			.addButton((b) => b.setButtonText("Открыть").setCta().onClick(() => void this.plugin.profile.open()));
		new Setting(containerEl)
			.setName("Цвет экрана")
			.addDropdown((d) =>
				d
					.addOptions({ green: "Зелёный", amber: "Янтарный", blue: "Голубой", white: "Белый" })
					.setValue(s.ownerTheme)
					.onChange(async (v) => {
						s.ownerTheme = v as ProfileTheme;
						await save();
						this.plugin.profile.refresh();
					}),
			);
		new Setting(containerEl)
			.setName("Эффект старого монитора")
			.setDesc("Строки развёртки, свечение текста и лёгкое мерцание.")
			.addToggle((t) =>
				t.setValue(s.ownerCrt).onChange(async (v) => {
					s.ownerCrt = v;
					await save();
					this.plugin.profile.refresh();
				}),
			);
		new Setting(containerEl)
			.setName("Терминал на весь экран")
			.setDesc(
				"Открывается поверх всего Obsidian, как отдельная программа: иконка монитора на левой панели или команда. " +
					"Выход — Esc, кнопка «Назад» или «✕ ВЫХОД». Вкладки — ← → или цифры 1–5.",
			)
			.addButton((b) => b.setButtonText("Открыть").onClick(() => this.plugin.profile.openFullscreen()));
		new Setting(containerEl)
			.setName("На весь монитор (ПК)")
			.setDesc("Терминал занимает весь экран компьютера, без рамки окна и панели задач.")
			.addToggle((t) =>
				t.setValue(s.ownerMonitor).onChange(async (v) => {
					s.ownerMonitor = v;
					await save();
				}),
			);
		new Setting(containerEl)
			.setName("Открывать при запуске")
			.setDesc("Что показать, когда запускается Obsidian.")
			.addDropdown((d) =>
				d
					.addOptions({ off: "Ничего", page: "Главную страницу", full: "Терминал на весь экран" })
					.setValue(s.ownerStart)
					.onChange(async (v) => {
						s.ownerStart = v as FolderHubSettings["ownerStart"];
						await save();
					}),
			);
	}

	/** Синхронизация. */
	/** Учёба: повторение заметок, карточки, огонь заметок. */
	private tabStudy(containerEl: HTMLElement) {
		const s = this.plugin.settings;
		const save = async () => {
			await this.plugin.saveSettings();
			this.plugin.study.changed();
		};
		new Setting(containerEl)
			.setName("Повторение заметок")
			.setDesc("Заметки модулей с пометкой «учить» (и с тегом ниже) повторяются со всё большими промежутками, как в Anki. Вопросы плагин делает из текста заметки сам. Расписание пишется в свойства заметки (sr-due, sr-interval, sr-ease, sr-streak — как у плагина Spaced Repetition), поэтому переезжает вместе с заметкой и синхронизируется.")
			.addToggle((t) =>
				t.setValue(s.studyEnabled).onChange(async (v) => {
					s.studyEnabled = v;
					await save();
				}),
			);

		new Setting(containerEl).setName("Что учить").setHeading();
		const mods = this.plugin.modules.list;
		if (!mods.length) {
			containerEl.createDiv({ cls: "setting-item-description fh-set-note", text: "Модулей графа пока нет. Создайте модуль (правый клик по папке → «Сделать модулем графа») и отметьте его здесь — или ставьте заметкам тег ниже." });
		}
		for (const m of mods) {
			const parent = this.plugin.modules.parentOf(m.id);
			const inherited = !m.study && !!parent && this.plugin.study.isStudyModule(parent);
			const item = new Setting(containerEl)
				.setName(this.plugin.study.moduleName(m))
				.setDesc(inherited ? "Учится вместе с родительским модулем." : m.kind === "tag" ? `Заметки с тегом #${m.value}` : `Папка ${m.value || "(не выбрана)"}`)
				.addToggle((t) =>
					t
						.setValue(!!m.study || inherited)
						.setDisabled(inherited)
						.onChange(async (v) => {
							m.study = v;
							await save();
							this.display();
						}),
				);
			item.nameEl.prepend(createSpan({ cls: "fh-set-dot", attr: { style: `background:${m.color}` } }));
		}
		new Setting(containerEl)
			.setName("Тег для отдельных заметок")
			.setDesc("Заметка с этим тегом учится, даже если она не в модуле. Без #.")
			.addText((t) =>
				t.setValue(s.studyTag).onChange(async (v) => {
					s.studyTag = v.replace(/^#/, "").trim();
					await save();
				}),
			);

		new Setting(containerEl).setName("Повторение").setHeading();
		new Setting(containerEl)
			.setName("Новых заметок в день")
			.setDesc("Сколько ещё не изученных заметок добавлять в повторение за день. Остальные подождут.")
			.addSlider((sl) =>
				sl
					.setLimits(0, 50, 1)
					.setValue(s.studyNewPerDay)
					.setDynamicTooltip()
					.onChange(async (v) => {
						s.studyNewPerDay = v;
						await save();
					}),
			);
		new Setting(containerEl)
			.setName("Вопросов на заметку")
			.setDesc("Сколько карточек спрашивать за одно повторение заметки. Если карточек больше, каждый раз берутся другие, а те, что вы забыли, — первыми.")
			.addSlider((sl) =>
				sl
					.setLimits(1, 10, 1)
					.setValue(s.studyCardsPerNote)
					.setDynamicTooltip()
					.onChange(async (v) => {
						s.studyCardsPerNote = v;
						await save();
					}),
			);
		new Setting(containerEl).setName("Помощник").setHeading();
		new Setting(containerEl)
			.setName("Спрашивать раз в день про несуществующую заметку")
			.setDesc("При открытии Obsidian: «Написать сегодня «…»? На неё ссылаются N заметок». Создать, завтра или не предлагать. Все идеи — на экране «Идеи» (лампочка на ленте).")
			.addToggle((t) =>
				t.setValue(s.ideasDaily).onChange(async (v) => {
					s.ideasDaily = v;
					await this.plugin.saveSettings();
				}),
			);
		containerEl.createDiv({
			cls: "setting-item-description fh-set-note",
			text: "Карточки из текста: «вопрос :: ответ»; «**Термин** — определение» или «- Термин: определение»; предложение с **жирным** или ==выделенным== словом (оно скрывается); заголовок с текстом под ним; если ничего такого нет — «о чём заметка?».",
		});
	}

	private tabSync(containerEl: HTMLElement) {
		const s = this.plugin.settings;
		const save = () => this.plugin.saveSettings();

		new Setting(containerEl).setName("Синхронизация ПК ↔ телефон").setHeading();

		new Setting(containerEl)
			.setName("Панель синхронизации")
			.setDesc("Встроенная синхронизация без отдельных приложений: Obsidian на ПК — сервер в домашней сети (или в точке доступа телефона), телефон подключается по коду. Слова, серии и жилец считаются общими. Роль устройства, адрес и код — в панели.")
			.addButton((b) =>
				b.setButtonText("Открыть").setCta().onClick(() => void this.plugin.activateSync()),
			);

		new Setting(containerEl)
			.setName("Не синхронизировать папки")
			.setDesc("Через запятую или с новой строки, например: Архив, Видео. Папка настроек .obsidian и скрытые папки не синхронизируются никогда.")
			.addTextArea((t) =>
				t.setPlaceholder("Архив, Видео").setValue(s.syncExclude).onChange(async (v) => {
					s.syncExclude = v;
					await save();
				}),
			);

		new Setting(containerEl)
			.setName("Максимальный размер файла, МБ")
			.setDesc("Файлы крупнее пропускаются (видео, архивы).")
			.addText((t) => {
				t.inputEl.type = "number";
				t.setPlaceholder("50")
					.setValue(String(s.syncMaxMB))
					.onChange(async (v) => {
						const n = parseFloat(v.replace(",", "."));
						s.syncMaxMB = Number.isFinite(n) && n > 0 ? n : 50;
						await save();
					});
			});

		new Setting(containerEl)
			.setName("Статус в строке состояния (ПК)")
			.setDesc("«⇅ на связи», «⇅ 2 мин назад» внизу окна.")
			.addToggle((t) =>
				t.setValue(s.syncStatusBar).onChange(async (v) => {
					s.syncStatusBar = v;
					await save();
					this.plugin.sync.refreshViews(false);
				}),
			);
	}

	/** "Graph: modules" section with a small editor for each module. */
	private displayModules(containerEl: HTMLElement) {
		const s = this.plugin.settings;
		const changed = () => this.plugin.onModulesChanged();

		new Setting(containerEl).setName("Граф: модули").setHeading();
		containerEl.createEl("p", {
			cls: "setting-item-description",
			text:
				"Модуль — группа заметок (папки или тега), выделенная своим цветом. По умолчанию это мягкая туманность, " +
				"которая повторяет форму группы и двигается вместе с заметками: граф живёт обычной физикой Obsidian, ничего не закреплено. " +
				"Быстро создать: правый клик по папке → «Сделать модулем графа».",
		});

		new Setting(containerEl).setName("Показывать модули").addToggle((t) =>
			t.setValue(s.modulesEnabled).onChange(async (v) => {
				s.modulesEnabled = v;
				await changed();
			}),
		);

		new Setting(containerEl)
			.setName("Вид модулей")
			.setDesc("Туманность — мягкое облако цвета модуля вокруг его заметок, подмодули — плотные ядра внутри. Контур — прежний барьер с линией границы.")
			.addDropdown((d) =>
				d
					.addOptions({ nebula: "Туманность (новое)", outline: "Контур с линией" })
					.setValue(s.moduleLook)
					.onChange(async (v) => {
						s.moduleLook = v as FolderHubSettings["moduleLook"];
						await changed();
						this.display();
					}),
			);

		if (s.moduleLook === "outline") {
		new Setting(containerEl)
			.setName("Форма границы")
			.addDropdown((d) =>
				d
					.addOptions({ cloud: "Облако — по форме группы", circle: "Круг" })
					.setValue(s.moduleShape)
					.onChange(async (v) => {
						s.moduleShape = v as ModuleShape;
						await changed();
					}),
			);

		new Setting(containerEl)
			.setName("Линия границы по умолчанию")
			.addDropdown((d) =>
				d
					.addOptions(LINE_STYLES)
					.setValue(s.moduleLine)
					.onChange(async (v) => {
						s.moduleLine = v as LineStyle;
						await changed();
					}),
			)
			.addSlider((sl) =>
				sl
					.setLimits(0.5, 3, 0.25)
					.setValue(s.moduleLineWidth)
					.setDynamicTooltip()
					.onChange(async (v) => {
						s.moduleLineWidth = v;
						await changed();
					}),
			);

		new Setting(containerEl)
			.setName("Появление модуля")
			.setDesc("Как барьер возникает при открытии графа или создании модуля.")
			.addDropdown((d) =>
				d
					.addOptions({ bubble: "Пузырь — надувается и колышется", draw: "Закрывается по кругу", none: "Без анимации" })
					.setValue(s.moduleIntro)
					.onChange(async (v) => {
						s.moduleIntro = v as FolderHubSettings["moduleIntro"];
						await changed();
					}),
			);

		}

		new Setting(containerEl)
			.setName("Размер модуля")
			.setDesc("Общий масштаб облака (или барьера).")
			.addSlider((sl) =>
				sl
					.setLimits(0.5, 2.5, 0.1)
					.setValue(s.moduleSize)
					.setDynamicTooltip()
					.onChange(async (v) => {
						s.moduleSize = v;
						await changed();
					}),
			);

		new Setting(containerEl)
			.setName("Модули-пузыри (экспериментально)")
			.setDesc(
				"Модуль — пузырь своего размера (по числу заметок): его заметки плавают внутри и отскакивают от стенки, " +
					"пузыри сталкиваются и расталкивают друг друга, не накладываясь и не сжимаясь. Заметки вне модулей живут обычной физикой графа.",
			)
			.addToggle((t) =>
				t.setValue(s.moduleBubbles).onChange(async (v) => {
					s.moduleBubbles = v;
					await changed();
					this.display();
				}),
			);

		if (s.moduleBubbles) {
			new Setting(containerEl)
				.setName("Плавание заметок")
				.setDesc("Насколько заметки дрейфуют внутри пузыря. 0 — успокаиваются и замирают (меньше нагрузка, особенно на телефоне).")
				.addSlider((sl) =>
					sl
						.setLimits(0, 1, 0.05)
						.setValue(s.moduleFloat)
						.setDynamicTooltip()
						.onChange(async (v) => {
							s.moduleFloat = v;
							await changed();
						}),
				);
		}

		new Setting(containerEl)
			.setName("Отдельное место для каждого модуля")
			.setDesc(
				"Модули не заходят друг в друга: их раздвигает, пока барьеры не перестанут пересекаться (стоять вплотную можно). " +
					"Заметка входит только в один модуль — самый конкретный (подпапка важнее папки, тег важнее папки). Чужие заметки выталкиваются за барьер.",
			)
			.addToggle((t) =>
				t.setValue(s.moduleSeparate).onChange(async (v) => {
					s.moduleSeparate = v;
					await changed();
				}),
			)
			.addSlider((sl) =>
				sl
					.setLimits(0, 200, 5)
					.setValue(s.moduleGap)
					.setDynamicTooltip()
					.onChange(async (v) => {
						s.moduleGap = v;
						await changed();
					}),
			);

		new Setting(containerEl)
			.setName("Твёрдые барьеры (старый режим)")
			.setDesc(
				"Заметки модуля не могут выйти за его барьер, а чужие — зайти внутрь: плагин постоянно ставит их на край. " +
					"Из-за этого граф двигается рывками и модули «не шевелятся» — по умолчанию выключено.",
			)
			.addToggle((t) =>
				t.setValue(s.moduleSolid).onChange(async (v) => {
					s.moduleSolid = v;
					await changed();
				}),
			);

		new Setting(containerEl)
			.setName("Заливка, подписи, анимация")
			.addToggle((t) =>
				t.setTooltip("Полупрозрачная заливка").setValue(s.moduleFill).onChange(async (v) => {
					s.moduleFill = v;
					await changed();
				}),
			)
			.addToggle((t) =>
				t.setTooltip("Подпись с названием и числом заметок").setValue(s.moduleLabels).onChange(async (v) => {
					s.moduleLabels = v;
					await changed();
				}),
			)
			.addToggle((t) =>
				t.setTooltip("Облако медленно дышит; у контура — зубцы/штрихи/волна ползут вдоль границы").setValue(s.moduleAnimate).onChange(async (v) => {
					s.moduleAnimate = v;
					await changed();
				}),
			);

		const folders = this.app.vault
			.getAllLoadedFiles()
			.filter((f): f is TFolder => f instanceof TFolder && !f.isRoot())
			.map((f) => f.path)
			.sort((a, b) => a.localeCompare(b));
		const lineOptions: Record<string, string> = { default: `По умолчанию (${LINE_STYLES[s.moduleLine]})` };
		for (const [k, v] of Object.entries(LINE_STYLES)) lineOptions[k] = v;

		s.modules.forEach((m, i) => {
			const box = containerEl.createDiv({ cls: "fh-module-box" });
			box.style.setProperty("--fh-module-color", m.color);

			new Setting(box)
				.setName(`Модуль ${i + 1}`)
				.addText((t) =>
					t.setPlaceholder("Название").setValue(m.name).onChange(async (v) => {
						m.name = v;
						await changed();
					}),
				)
				.addColorPicker((c) =>
					c.setValue(m.color).onChange(async (v) => {
						m.color = v;
						box.style.setProperty("--fh-module-color", v);
						await changed();
					}),
				)
				.addExtraButton((b) =>
					b
						.setIcon("trash-2")
						.setTooltip("Удалить модуль")
						.onClick(async () => {
							// Its sub-modules move up one level instead of disappearing.
							this.plugin.modules.remove(m.id);
							await changed();
							this.display();
						}),
				);

			// Sub-module: divides a module into chapters/topics inside its barrier.
			const mods = this.plugin.modules;
			const below = new Set([m.id, ...mods.descendants(m.id).map((d) => d.id)]);
			const parentOptions: Record<string, string> = { "": "— нет, отдельный модуль —" };
			for (const o of s.modules) {
				if (below.has(o.id)) continue; // not itself or its own sub-modules (no loops)
				parentOptions[o.id] = `${"› ".repeat(mods.depth(o.id))}${o.name || "Без названия"}`;
			}
			new Setting(box)
				.setName("Внутри модуля")
				.setDesc(
					m.parent && mods.parentOf(m.id)
						? "Подмодуль: лежит внутри барьера родителя и берёт только его заметки (глава, тема)."
						: "Сделать подмодулем: он разделит выбранный модуль на части внутри его барьера.",
				)
				.addDropdown((d) =>
					d
						.addOptions(parentOptions)
						.setValue(m.parent && parentOptions[m.parent] ? m.parent : "")
						.onChange(async (v) => {
							m.parent = v || undefined;
							mods.invalidate();
							await changed();
							this.display();
						}),
				);

			const member = new Setting(box).setName("Состав").addDropdown((d) =>
				d
					.addOptions({ folder: "Папка", tag: "Тег" })
					.setValue(m.kind)
					.onChange(async (v) => {
						m.kind = v as ModuleDef["kind"];
						m.value = "";
						await changed();
						this.display();
					}),
			);
			if (m.kind === "folder" && folders.length <= 400) {
				member.addDropdown((d) => {
					d.addOption("", "— выберите папку —");
					for (const f of folders) d.addOption(f, f);
					d.setValue(m.value).onChange(async (v) => {
						m.value = v;
						if (!m.name || m.name === "Новый модуль") m.name = v.split("/").pop() ?? v;
						await changed();
						this.display();
					});
				});
			} else {
				member.addText((t) =>
					t
						.setPlaceholder(m.kind === "tag" ? "тег без #" : "Путь к папке")
						.setValue(m.value)
						.onChange(async (v) => {
							m.value = v.trim();
							await changed();
						}),
				);
			}

			new Setting(box)
				.setName("Граница и точки")
				.addDropdown((d) =>
					d
						.addOptions(lineOptions)
						.setValue(m.line)
						.onChange(async (v) => {
							m.line = v as ModuleDef["line"];
							await changed();
						}),
				)
				.addToggle((t) =>
					t
						.setTooltip("Красить точки модуля в его цвет (появится после повторного открытия графа)")
						.setValue(m.colorNodes)
						.onChange(async (v) => {
							m.colorNodes = v;
							await changed();
						}),
				);

			new Setting(box)
				.setName("Учить")
				.setDesc("Повторять заметки модуля (вкладка «Учёба»). Подмодули учатся вместе с ним.")
				.addToggle((t) =>
					t.setValue(!!m.study).onChange(async (v) => {
						m.study = v;
						await changed();
						this.plugin.study.changed();
					}),
				);
		});

		new Setting(containerEl).addButton((b) =>
			b
				.setButtonText("Добавить модуль")
				.setCta()
				.onClick(async () => {
					s.modules.push({
						id: newModuleId(),
						name: "Новый модуль",
						kind: "folder",
						value: "",
						color: MODULE_COLORS[s.modules.length % MODULE_COLORS.length],
						colorNodes: true,
						line: "default",
					});
					await changed();
					this.display();
				}),
		);
	}
}
