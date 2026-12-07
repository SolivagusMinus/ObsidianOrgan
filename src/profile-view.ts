import { MarkdownPostProcessorContext, MarkdownRenderChild, Modal, Notice, Platform, TFile, TFolder, getAllTags, normalizePath, setIcon } from "obsidian";
import type FolderHubPlugin from "./main";
import type { BranchStats } from "./branch-levels";
import { Profile, VaultFacts, computeProfile, formatBytes } from "./profile";
import { todayKey } from "./tracker";
import { AsciiPlayer, parseScene } from "./ascii-view";
import { renderLife } from "./survivor-view";
import { renderTraining } from "./workout-view";
import { addDays, computeStreak, idleDays as idleDaysOf, pluralRu } from "./words";

export const PROFILE_BLOCK = "obsorg-profile";
export type ProfileTheme = "green" | "amber" | "blue" | "white";
type Tab = "stat" | "life" | "train" | "skills" | "inv" | "quests" | "map";

const TABS: [Tab, string][] = [
	["stat", "СТАТ"],
	["life", "ЖИЛЕЦ"],
	["train", "ТРЕН"],
	["skills", "НАВЫКИ"],
	["inv", "ИНВ"],
	["quests", "КВЕСТЫ"],
	["map", "КАРТА"],
];

interface InvRow {
	key: string;
	name: string;
	icon: string;
	count: number;
	bytes: number;
}

interface Quest {
	file: TFile;
	line: number;
	text: string;
}

interface Location {
	folder: TFolder;
	notes: number;
	last: number;
}

/** Everything the page shows, collected from the vault in one pass. */
export interface ProfileData {
	facts: VaultFacts;
	profile: Profile;
	countingWords: boolean;
	branches: BranchStats[];
	inventory: InvRow[];
	heavy: TFile[];
	quests: Quest[];
	journal: TFile[];
	locations: Location[];
}

const KINDS: { key: string; name: string; icon: string; ext: string[] }[] = [
	{ key: "md", name: "Заметки", icon: "file-text", ext: ["md"] },
	{ key: "img", name: "Изображения", icon: "image", ext: ["png", "jpg", "jpeg", "gif", "webp", "svg", "bmp", "avif", "heic"] },
	{ key: "pdf", name: "Документы PDF", icon: "file-type", ext: ["pdf"] },
	{ key: "audio", name: "Аудио", icon: "audio-lines", ext: ["mp3", "wav", "m4a", "ogg", "flac", "3gp"] },
	{ key: "video", name: "Видео", icon: "film", ext: ["mp4", "mov", "mkv", "webm", "ogv"] },
	{ key: "canvas", name: "Холсты", icon: "layout-dashboard", ext: ["canvas"] },
	{ key: "other", name: "Прочее", icon: "box", ext: [] },
];

const DAY = 24 * 60 * 60 * 1000;

/** The ```obsorg-profile``` block: a retro terminal with the owner's character sheet. */
class ProfileCard extends MarkdownRenderChild {
	private tab: Tab;
	private selected = 0;
	private booted = false;
	private busy = false;
	private again = false;

	constructor(
		el: HTMLElement,
		private manager: OwnerProfile,
		private options: Record<string, string>,
		/** Set when shown full screen: closes it. */
		private exit?: () => void,
	) {
		super(el);
		this.tab = manager.lastTab;
	}

	/** Switches to the next/previous tab (keyboard in full screen). */
	step(delta: number) {
		const i = TABS.findIndex(([t]) => t === this.tab);
		this.go(TABS[(i + delta + TABS.length) % TABS.length][0]);
	}

	go(tab: Tab) {
		this.containerEl.querySelector<HTMLElement>(`.fh-term-tab[data-tab="${tab}"]`)?.click();
	}

	onload() {
		this.manager.cards.add(this);
		void this.update();
	}

	onunload() {
		this.manager.cards.delete(this);
	}

	tick() {
		this.containerEl.querySelector(".fh-term-clock")?.setText(window.moment().format("DD.MM.YYYY HH:mm"));
	}

	async update() {
		// One refresh at a time; a request during one runs once more afterwards.
		if (this.busy) {
			this.again = true;
			return;
		}
		// Don't wipe a form the user is typing in (the resident's name); try again later.
		const focused = document.activeElement;
		if (focused instanceof HTMLInputElement && this.containerEl.contains(focused)) {
			window.setTimeout(() => void this.update(), 3000);
			return;
		}
		this.busy = true;
		try {
			const data = await this.manager.collect();
			this.render(data);
		} catch (e) {
			console.error("ObsOrg: owner page", e);
		} finally {
			this.busy = false;
			if (this.again) {
				this.again = false;
				void this.update();
			}
		}
	}

	private get animate(): boolean {
		const p = this.manager.plugin;
		return p.settings.animations && !p.motionReduced();
	}

	private render(d: ProfileData) {
		const p = this.manager.plugin;
		const s = p.settings;
		const el = this.containerEl;
		const theme = (this.options["тема"] ?? this.options["theme"] ?? s.ownerTheme) as ProfileTheme;
		const name = this.options["имя"] ?? this.options["name"] ?? s.ownerName ?? "Владелец";
		const first = !el.querySelector(".fh-term");
		if (first) el.empty();
		const term = first ? el.createDiv({ cls: "fh-term" }) : el.querySelector<HTMLElement>(".fh-term")!;
		term.className = `fh-term fh-term-${["green", "amber", "blue", "white"].includes(theme) ? theme : "green"}`;
		term.toggleClass("is-crt", s.ownerCrt);
		term.toggleClass("is-full", !!this.exit);
		term.toggleClass("fh-no-anim", !this.animate);
		term.empty();

		const screen = term.createDiv({ cls: "fh-term-screen" });
		const head = screen.createDiv({ cls: "fh-term-head" });
		head.createSpan({ cls: "fh-term-brand", text: "OBSORG-OS · ТЕРМИНАЛ ВЛАДЕЛЬЦА" });
		const right = head.createSpan({ cls: "fh-term-head-right" });
		right.createSpan({ cls: "fh-term-clock", text: window.moment().format("DD.MM.YYYY HH:mm") });
		const action = right.createEl("button", {
			cls: "fh-term-action",
			text: this.exit ? "✕ ВЫХОД" : "⛶ НА ВЕСЬ ЭКРАН",
			attr: { "aria-label": this.exit ? "Закрыть (Esc)" : "Открыть терминал поверх всего Obsidian" },
		});
		action.addEventListener("click", (e) => {
			e.preventDefault();
			if (this.exit) this.exit();
			else this.manager.openFullscreen(this.options);
		});

		const nav = screen.createDiv({ cls: "fh-term-tabs" });
		const body = screen.createDiv({ cls: "fh-term-body" });
		const show = (tab: Tab, flash: boolean) => {
			this.tab = tab;
			this.manager.lastTab = tab;
			nav.querySelectorAll(".fh-term-tab").forEach((b) => b.toggleClass("is-active", (b as HTMLElement).dataset.tab === tab));
			body.empty();
			body.toggleClass("is-flash", false);
			if (flash && this.animate) {
				void body.offsetWidth;
				body.addClass("is-flash");
			}
			this.renderTab(body, tab, d, name);
		};
		for (const [tab, label] of TABS) {
			const b = nav.createEl("button", { cls: "fh-term-tab", text: label });
			b.dataset.tab = tab;
			b.addEventListener("click", (e) => {
				e.preventDefault();
				show(tab, true);
			});
		}
		show(this.tab, false);

		// Bottom bar: health, level, energy.
		const foot = screen.createDiv({ cls: "fh-term-foot" });
		this.meter(foot, "ЗДР", d.profile.health / 100, `${d.profile.health}%`, "Здоровье хранилища: заметки без ссылок и ссылки в никуда его снижают");
		this.meter(foot, `УР ${d.profile.level.level}`, d.profile.level.progress, `${d.profile.level.xp.toLocaleString("ru-RU")} XP`, `До ${d.profile.level.level + 1}-го уровня: ${(d.profile.level.next - d.profile.level.xp).toLocaleString("ru-RU")} XP`);
		this.meter(foot, "ЭН", d.profile.energy / 100, s.dailyGoal > 0 ? `${d.facts.today}/${s.dailyGoal}` : `${d.facts.today}`, "Энергия дня: слова сегодня относительно цели");

		if (!this.booted && this.animate) this.boot(term, name, d);
		this.booted = true;
	}

	/** Short power-on sequence the first time the page opens. */
	private boot(term: HTMLElement, name: string, d: ProfileData) {
		const overlay = term.createDiv({ cls: "fh-term-boot" });
		const lines = [
			"OBSORG-OS v" + this.manager.plugin.manifest.version,
			`ПРОВЕРКА ПАМЯТИ … ${d.facts.notes} ${pluralRu(d.facts.notes, ["ЗАМЕТКА", "ЗАМЕТКИ", "ЗАМЕТОК"])}`,
			`СВЯЗИ … ${d.facts.links}`,
			`ИДЕНТИФИКАЦИЯ … ${name.toUpperCase()}`,
			"ДОСТУП РАЗРЕШЁН",
		];
		lines.forEach((t, i) => {
			const l = overlay.createDiv({ cls: "fh-term-boot-line", text: t });
			l.style.animationDelay = `${i * 140}ms`;
		});
		window.setTimeout(() => overlay.addClass("is-done"), lines.length * 140 + 350);
		window.setTimeout(() => overlay.remove(), lines.length * 140 + 800);
	}

	private meter(parent: HTMLElement, label: string, value: number, text: string, tip: string) {
		const m = parent.createDiv({ cls: "fh-term-meter", attr: { "aria-label": tip } });
		m.createSpan({ cls: "fh-term-meter-label", text: label });
		const bar = m.createDiv({ cls: "fh-term-meter-bar" }).createDiv({ cls: "fh-term-meter-fill" });
		this.fill(bar, value);
		m.createSpan({ cls: "fh-term-meter-text", text });
	}

	/** Sets a bar's width, growing from 0 the first time. */
	private fill(bar: HTMLElement, value: number) {
		const pct = `${Math.round(Math.min(1, Math.max(0, value)) * 100)}%`;
		if (!this.booted && this.animate) {
			bar.style.width = "0%";
			window.setTimeout(() => (bar.style.width = pct), 500);
		} else {
			bar.style.width = pct;
		}
	}

	private renderTab(body: HTMLElement, tab: Tab, d: ProfileData, name: string) {
		if (tab === "stat") this.renderStat(body, d, name);
		else if (tab === "life") renderLife(body, this.manager.plugin.survivor);
		else if (tab === "train") renderTraining(body, this.manager.plugin);
		else if (tab === "skills") this.renderSkills(body, d);
		else if (tab === "inv") this.renderInventory(body, d);
		else if (tab === "quests") this.renderQuests(body, d);
		else this.renderMap(body, d);
	}

	private renderStat(body: HTMLElement, d: ProfileData, name: string) {
		const p = this.manager.plugin;
		const grid = body.createDiv({ cls: "fh-term-stat" });
		const left = grid.createDiv({ cls: "fh-term-who" });
		left.appendChild(crystal(d.profile.level.level));
		left.createDiv({ cls: "fh-term-name", text: name });
		left.createDiv({ cls: "fh-term-title", text: `${d.profile.title} · уровень ${d.profile.level.level}` });
		if (d.countingWords) left.createDiv({ cls: "fh-term-note", text: "Подсчёт слов…" });

		const moods = left.createDiv({ cls: "fh-term-moods" });
		for (const m of d.profile.moods) {
			const chip = moods.createDiv({ cls: `fh-term-mood is-${m.tone}`, attr: { "aria-label": m.desc } });
			setIcon(chip.createSpan({ cls: "fh-term-mood-icon" }), m.icon);
			chip.createSpan({ text: m.name });
		}
		if (p.settings.asciiScene !== "off" || this.options["сцена"]) {
			new AsciiPlayer(left, this.manager.plugin.ascii, { scene: parseScene(this.options["сцена"] ?? this.options["scene"]), cls: "fh-term-ascii", key: "terminal" });
		}

		const right = grid.createDiv({ cls: "fh-term-attrs" });
		right.createDiv({ cls: "fh-term-h", text: "О.Б.С.И.Д.И.А.Н." });
		const list = right.createDiv({ cls: "fh-term-attr-list" });
		const info = right.createDiv({ cls: "fh-term-info" });
		const select = (i: number) => {
			this.selected = i;
			const a = d.profile.attributes[i];
			list.querySelectorAll(".fh-term-attr").forEach((r, j) => r.toggleClass("is-selected", j === i));
			info.empty();
			info.createDiv({ cls: "fh-term-info-title", text: `${a.letter} — ${a.name.toUpperCase()}: ${a.value}` });
			info.createDiv({ text: a.hint });
		};
		d.profile.attributes.forEach((a, i) => {
			const row = list.createDiv({ cls: "fh-term-attr", attr: { tabindex: "0" } });
			row.style.setProperty("--i", String(i));
			row.createSpan({ cls: "fh-term-attr-letter", text: a.letter });
			row.createSpan({ cls: "fh-term-attr-name", text: a.name });
			const pips = row.createSpan({ cls: "fh-term-pips" });
			for (let k = 1; k <= 10; k++) pips.createSpan({ cls: k <= a.value ? "fh-term-pip is-on" : "fh-term-pip" });
			row.createSpan({ cls: "fh-term-attr-value", text: String(a.value) });
			row.addEventListener("click", () => select(i));
			row.addEventListener("mouseenter", () => select(i));
			row.addEventListener("focus", () => select(i));
		});
		select(Math.min(this.selected, d.profile.attributes.length - 1));
	}

	private renderSkills(body: HTMLElement, d: ProfileData) {
		body.createDiv({ cls: "fh-term-h", text: "НАВЫКИ — ВЕТКИ ХРАНИЛИЩА" });
		if (!d.branches.length) {
			body.createDiv({ cls: "fh-term-note", text: "Пока нет веток: создайте папку — у неё появится главный файл и свой уровень." });
		}
		const list = body.createDiv({ cls: "fh-term-skills" });
		d.branches.slice(0, 16).forEach((b, i) => {
			const row = list.createDiv({ cls: "fh-term-skill", attr: { "aria-label": `${b.info.xp.toLocaleString("ru-RU")} XP · ${b.notes} ${pluralRu(b.notes, ["заметка", "заметки", "заметок"])}` } });
			row.style.setProperty("--i", String(i));
			const name = row.createSpan({ cls: "fh-term-skill-name", text: b.folder.name });
			name.addEventListener("click", () => this.openFolder(b.folder));
			// Ten boxes: the levels so far, the current one filling up.
			const boxes = row.createSpan({ cls: "fh-term-boxes" });
			const lvl = b.info.level;
			for (let k = 0; k < 10; k++) {
				const box = boxes.createSpan({ cls: "fh-term-box" });
				if (k < Math.min(lvl, 10)) box.addClass("is-full");
				else if (k === lvl && lvl < 10) box.createSpan({ cls: "fh-term-box-fill" }).style.width = `${Math.round(b.info.progress * 100)}%`;
			}
			row.createSpan({ cls: "fh-term-skill-level", text: lvl > 10 ? `${lvl} ★` : String(lvl) });
		});

		body.createDiv({ cls: "fh-term-h", text: "ЧЕРТЫ" });
		const traits = body.createDiv({ cls: "fh-term-traits" });
		if (!d.profile.traits.length) traits.createDiv({ cls: "fh-term-note", text: "Черты появятся, когда хранилище подрастёт." });
		for (const t of [...d.profile.traits].sort((a, b) => Number(b.positive) - Number(a.positive))) {
			const chip = traits.createDiv({ cls: `fh-term-trait ${t.positive ? "is-good" : "is-bad"}`, attr: { "aria-label": t.desc } });
			setIcon(chip.createSpan({ cls: "fh-term-trait-icon" }), t.icon);
			chip.createSpan({ text: t.name });
		}
	}

	private renderInventory(body: HTMLElement, d: ProfileData) {
		body.createDiv({ cls: "fh-term-h", text: "ИНВЕНТАРЬ" });
		const table = body.createDiv({ cls: "fh-term-inv" });
		let total = 0;
		for (const r of d.inventory) {
			if (!r.count) continue;
			total += r.bytes;
			const row = table.createDiv({ cls: "fh-term-inv-row" });
			setIcon(row.createSpan({ cls: "fh-term-inv-icon" }), r.icon);
			row.createSpan({ cls: "fh-term-inv-name", text: r.name });
			row.createSpan({ cls: "fh-term-inv-count", text: `×${r.count.toLocaleString("ru-RU")}` });
			row.createSpan({ cls: "fh-term-inv-weight", text: formatBytes(r.bytes) });
		}
		body.createDiv({ cls: "fh-term-inv-total", text: `ОБЩИЙ ВЕС: ${formatBytes(total)}` });
		if (d.heavy.length) {
			body.createDiv({ cls: "fh-term-h", text: "САМОЕ ТЯЖЁЛОЕ" });
			const list = body.createDiv({ cls: "fh-term-list" });
			for (const f of d.heavy) {
				const row = list.createDiv({ cls: "fh-term-link" });
				row.createSpan({ text: f.name });
				row.createSpan({ cls: "fh-term-dim", text: formatBytes(f.stat.size) });
				row.addEventListener("click", () => void this.manager.plugin.app.workspace.getLeaf(false).openFile(f));
			}
		}
	}

	private renderQuests(body: HTMLElement, d: ProfileData) {
		const { tasksOpen, tasksDone } = d.facts;
		body.createDiv({ cls: "fh-term-h", text: `АКТИВНЫЕ КВЕСТЫ · ${tasksOpen}` });
		const list = body.createDiv({ cls: "fh-term-list" });
		if (!d.quests.length) list.createDiv({ cls: "fh-term-note", text: "Квестов нет. Любая задача «- [ ] …» в заметке становится квестом." });
		for (const q of d.quests) {
			const row = list.createDiv({ cls: "fh-term-link fh-term-quest" });
			row.createSpan({ cls: "fh-term-quest-mark", text: "▢" });
			row.createSpan({ cls: "fh-term-quest-text", text: q.text });
			row.createSpan({ cls: "fh-term-dim", text: q.file.basename });
			row.addEventListener("click", () => void this.openAt(q.file, q.line));
		}
		const done = tasksOpen + tasksDone ? Math.round((tasksDone / (tasksOpen + tasksDone)) * 100) : 0;
		body.createDiv({ cls: "fh-term-note", text: `Выполнено: ${tasksDone.toLocaleString("ru-RU")} (${done}%)` });

		body.createDiv({ cls: "fh-term-h", text: "ЖУРНАЛ — НЕДАВНИЕ ЗАПИСИ" });
		const log = body.createDiv({ cls: "fh-term-list" });
		for (const f of d.journal) {
			const row = log.createDiv({ cls: "fh-term-link" });
			row.createSpan({ text: f.basename });
			row.createSpan({ cls: "fh-term-dim", text: window.moment(f.stat.mtime).fromNow() });
			row.addEventListener("click", () => void this.manager.plugin.app.workspace.getLeaf(false).openFile(f));
		}
	}

	private renderMap(body: HTMLElement, d: ProfileData) {
		body.createDiv({ cls: "fh-term-h", text: "КАРТА — ЛОКАЦИИ" });
		const max = Math.max(1, ...d.locations.map((l) => l.notes));
		const list = body.createDiv({ cls: "fh-term-map" });
		if (!d.locations.length) list.createDiv({ cls: "fh-term-note", text: "Локаций нет — всё лежит в корне хранилища." });
		d.locations.forEach((l, i) => {
			const row = list.createDiv({ cls: "fh-term-loc" });
			row.style.setProperty("--i", String(i));
			const name = row.createSpan({ cls: "fh-term-loc-name", text: l.folder.name });
			name.addEventListener("click", () => this.openFolder(l.folder));
			const bar = row.createDiv({ cls: "fh-term-loc-bar" }).createDiv({ cls: "fh-term-loc-fill" });
			this.fill(bar, l.notes / max);
			row.createSpan({ cls: "fh-term-loc-count", text: String(l.notes) });
			row.createSpan({ cls: "fh-term-dim", text: l.last ? window.moment(l.last).fromNow() : "—" });
		});
	}

	private openFolder(folder: TFolder) {
		const index = this.manager.plugin.findIndex(folder);
		if (index) void this.manager.plugin.app.workspace.getLeaf(false).openFile(index);
	}

	private async openAt(file: TFile, line: number) {
		const leaf = this.manager.plugin.app.workspace.getLeaf(false);
		await leaf.openFile(file, { eState: { line } });
	}
}

/**
 * The terminal on top of the whole Obsidian window, like a separate program.
 * A modal, so Esc and the Android back button close it; on desktop it can
 * also take the whole monitor.
 */
class TerminalModal extends Modal {
	private card: ProfileCard | null = null;
	private monitor = false;

	constructor(
		private manager: OwnerProfile,
		private options: Record<string, string>,
	) {
		super(manager.plugin.app);
	}

	onOpen() {
		this.modalEl.addClass("fh-term-modal");
		this.containerEl.addClass("fh-term-modal-container");
		this.contentEl.empty();
		this.card = new ProfileCard(this.contentEl.createDiv({ cls: "fh-term-host" }), this.manager, this.options, () => this.close());
		this.card.load();
		// Keyboard: ← → (or Q/E) switch tabs, 1–6 jump to one — but not while typing a name.
		const key = (fn: () => void) => () => {
			const a = document.activeElement;
			if (a instanceof HTMLInputElement || a instanceof HTMLTextAreaElement) return true;
			fn();
			return false;
		};
		this.scope.register([], "ArrowRight", key(() => this.card?.step(1)));
		this.scope.register([], "ArrowLeft", key(() => this.card?.step(-1)));
		this.scope.register([], "e", key(() => this.card?.step(1)));
		this.scope.register([], "q", key(() => this.card?.step(-1)));
		TABS.forEach(([tab], i) => this.scope.register([], String(i + 1), key(() => this.card?.go(tab))));
		// The terminal has its own "✕ ВЫХОД": drop Obsidian's close cross.
		this.containerEl.querySelectorAll(".modal-close-button").forEach((el) => el.remove());
		// Windows opened from the terminal (add a workout, weigh in, menus,
		// notices) are moved inside it: in full-monitor mode only the terminal
		// itself is drawn, so anything outside would stay hidden until it closes.
		this.observer = new MutationObserver((records) => {
			for (const rec of records) rec.addedNodes.forEach((n) => this.adopt(n));
		});
		this.observer.observe(document.body, { childList: true });
		document.body.querySelectorAll(":scope > .notice-container").forEach((n) => this.adopt(n));
		if (this.manager.plugin.settings.ownerMonitor && Platform.isDesktopApp && this.containerEl.requestFullscreen) {
			this.monitor = true;
			this.containerEl.requestFullscreen().catch(() => (this.monitor = false));
		}
	}

	private observer: MutationObserver | null = null;
	private moved: HTMLElement[] = [];

	private adopt(n: Node) {
		if (!(n instanceof HTMLElement) || n === this.containerEl) return;
		const cls = n.classList;
		if (cls.contains("modal-container") || cls.contains("menu") || cls.contains("suggestion-container") || cls.contains("notice-container") || cls.contains("tooltip")) {
			this.containerEl.appendChild(n);
			if (cls.contains("notice-container")) this.moved.push(n);
		}
	}

	onClose() {
		this.observer?.disconnect();
		this.observer = null;
		// Notices live on after the terminal: give them back to the window.
		for (const n of this.moved) if (n.isConnected) document.body.appendChild(n);
		this.moved = [];
		this.containerEl.querySelectorAll(":scope > .modal-container, :scope > .menu").forEach((n) => document.body.appendChild(n));
		this.card?.unload();
		this.card = null;
		this.contentEl.empty();
		if (this.monitor && document.fullscreenElement) void document.exitFullscreen().catch(() => {});
		this.monitor = false;
		if (this.manager.modal === this) this.manager.modal = null;
	}
}

/** Collects the numbers, keeps open pages up to date, creates the page. */
export class OwnerProfile {
	cards = new Set<ProfileCard>();
	lastTab: Tab = "stat";
	modal: TerminalModal | null = null;
	private timer: number | null = null;

	constructor(public plugin: FolderHubPlugin) {}

	start() {
		const p = this.plugin;
		p.registerMarkdownCodeBlockProcessor(PROFILE_BLOCK, (src: string, el: HTMLElement, ctx: MarkdownPostProcessorContext) => {
			ctx.addChild(new ProfileCard(el, this, parseOptions(src)));
		});
		const soon = () => this.scheduleRefresh();
		p.registerEvent(p.app.metadataCache.on("resolved", soon));
		p.registerEvent(p.app.vault.on("create", soon));
		p.registerEvent(p.app.vault.on("delete", soon));
		p.registerEvent(p.app.vault.on("rename", soon));
		// The clock in the header stays current.
		p.registerInterval(window.setInterval(() => this.cards.forEach((c) => c.tick()), 30_000));
	}

	scheduleRefresh() {
		if (!this.cards.size) return;
		if (this.timer !== null) window.clearTimeout(this.timer);
		this.timer = window.setTimeout(() => {
			this.timer = null;
			this.refresh();
		}, 2000);
	}

	refresh() {
		this.cards.forEach((c) => void c.update());
	}

	/** Opens the terminal over the whole Obsidian window. */
	openFullscreen(options: Record<string, string> = {}) {
		if (this.modal) return;
		this.modal = new TerminalModal(this, options);
		this.modal.open();
	}

	pagePath(): string {
		const raw = (this.plugin.settings.ownerPage || "Владелец.md").trim();
		return normalizePath(raw.endsWith(".md") ? raw : `${raw}.md`);
	}

	/** Opens the owner page (creating it the first time) in reading view. */
	async open(newLeaf = false) {
		const { vault, workspace } = this.plugin.app;
		const path = this.pagePath();
		let file = vault.getAbstractFileByPath(path);
		if (!file) {
			const dir = path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "";
			if (dir && !vault.getAbstractFileByPath(dir)) await vault.createFolder(dir);
			file = await vault.create(path, ["---", "cssclasses:", "  - obsorg-owner-page", "---", "", "```" + PROFILE_BLOCK, "```", ""].join("\n"));
			new Notice("ObsOrg: создана главная страница владельца");
		}
		if (!(file instanceof TFile)) {
			new Notice(`ObsOrg: «${path}» — это папка, укажите другой путь в настройках`);
			return;
		}
		// Already open somewhere: just switch to it.
		const shown = workspace.getLeavesOfType("markdown").find((l) => (l.view as { file?: TFile }).file?.path === path);
		if (shown && !newLeaf) {
			workspace.setActiveLeaf(shown, { focus: true });
			return;
		}
		const leaf = workspace.getLeaf(newLeaf);
		await leaf.openFile(file, { state: { mode: "preview" } });
	}

	/** Gathers everything from the vault (metadata cache + word tracker; reads only notes with open tasks). */
	async collect(): Promise<ProfileData> {
		const p = this.plugin;
		const { vault, metadataCache } = p.app;
		const page = this.pagePath();
		const now = Date.now();
		const dayStart = window.moment().startOf("day").valueOf();

		const inFolder = (f: TFile) => {
			for (let dir = f.parent; dir && !dir.isRoot(); dir = dir.parent) if (p.isExcluded(dir)) return false;
			return true;
		};
		const all = vault.getFiles().filter((f) => f.path !== page && inFolder(f));
		const notes = all.filter((f) => f.extension === "md" && !p.isIndexNote(f));
		const noteSet = new Set(notes.map((f) => f.path));

		// Words, links, tags, tasks.
		let words = 0;
		let counting = !p.tracker.ready;
		const resolved = metadataCache.resolvedLinks ?? {};
		const unresolvedMap = metadataCache.unresolvedLinks ?? {};
		const incoming = new Set<string>();
		let links = 0;
		let unresolved = 0;
		for (const [src, dsts] of Object.entries(resolved)) {
			for (const dst of Object.keys(dsts)) {
				if (dst === src) continue;
				incoming.add(dst);
				if (noteSet.has(src) && noteSet.has(dst)) links++;
			}
		}
		const tags = new Set<string>();
		let tasksOpen = 0;
		let tasksDone = 0;
		const withTasks: { file: TFile; lines: number[] }[] = [];
		let orphans = 0;
		let organized = 0;
		let rootNotes = 0;
		let created30 = 0;
		let createdToday = 0;
		const indexed = new Map<string, boolean>();
		const hasIndexAbove = (f: TFile) => {
			for (let dir = f.parent; dir && !dir.isRoot(); dir = dir.parent) {
				let v = indexed.get(dir.path);
				if (v === undefined) {
					v = !!p.findIndex(dir);
					indexed.set(dir.path, v);
				}
				if (v) return true;
			}
			return false;
		};
		for (const f of notes) {
			const w = p.tracker.wordsOf(f.path);
			if (w === undefined) counting = true;
			else words += w;
			const out = Object.keys(resolved[f.path] ?? {}).filter((d) => d !== f.path).length;
			if (!out && !incoming.has(f.path)) orphans++;
			unresolved += Object.keys(unresolvedMap[f.path] ?? {}).length;
			if (f.parent?.isRoot()) rootNotes++;
			else if (hasIndexAbove(f)) organized++;
			if (f.stat.ctime >= now - 30 * DAY) created30++;
			if (f.stat.ctime >= dayStart) createdToday++;
			const cache = metadataCache.getFileCache(f);
			if (!cache) continue;
			for (const t of getAllTags(cache) ?? []) tags.add(t.toLowerCase());
			const open: number[] = [];
			for (const li of cache.listItems ?? []) {
				if (li.task === undefined) continue;
				if (li.task === " ") {
					tasksOpen++;
					open.push(li.position.start.line);
				} else tasksDone++;
			}
			if (open.length) withTasks.push({ file: f, lines: open });
		}

		// Quests: open tasks from the most recently edited notes.
		withTasks.sort((a, b) => b.file.stat.mtime - a.file.stat.mtime);
		const quests: Quest[] = [];
		for (const { file, lines } of withTasks.slice(0, 12)) {
			const text = (await vault.cachedRead(file)).split("\n");
			for (const line of lines) {
				const t = (text[line] ?? "").replace(/^\s*(?:[-*+]|\d+[.)])\s+\[ \]\s*/, "").trim();
				if (t) quests.push({ file, line, text: t });
				if (quests.length >= 20) break;
			}
			if (quests.length >= 20) break;
		}

		// Inventory.
		const inventory: InvRow[] = KINDS.map((k) => ({ key: k.key, name: k.name, icon: k.icon, count: 0, bytes: 0 }));
		const byExt = new Map<string, InvRow>();
		KINDS.forEach((k, i) => k.ext.forEach((e) => byExt.set(e, inventory[i])));
		let attachments = 0;
		let attachmentBytes = 0;
		for (const f of all) {
			const row = byExt.get(f.extension.toLowerCase()) ?? inventory[inventory.length - 1];
			row.count++;
			row.bytes += f.stat.size;
			if (f.extension !== "md" && f.extension !== "canvas") {
				attachments++;
				attachmentBytes += f.stat.size;
			}
		}
		const heavy = [...all].sort((a, b) => b.stat.size - a.stat.size).slice(0, 5).filter((f) => f.stat.size > 0);
		const journal = [...notes].sort((a, b) => b.stat.mtime - a.stat.mtime).slice(0, 8);

		// Locations: top-level folders.
		const locations: Location[] = [];
		for (const child of vault.getRoot().children) {
			if (!(child instanceof TFolder) || p.isExcluded(child) || child.name.startsWith(".")) continue;
			let n = 0;
			let last = 0;
			const prefix = child.path + "/";
			for (const f of notes) {
				if (!f.path.startsWith(prefix)) continue;
				n++;
				last = Math.max(last, f.stat.mtime);
			}
			locations.push({ folder: child, notes: n, last });
		}
		locations.sort((a, b) => b.notes - a.notes || a.folder.name.localeCompare(b.folder.name));

		// Writing history.
		const stats = p.wordStats;
		const today = todayKey();
		let sum7 = 0;
		for (let i = 0; i < 7; i++) sum7 += stats[addDays(today, -i)]?.added ?? 0;
		let active30 = 0;
		for (let i = 0; i < 30; i++) if ((stats[addDays(today, -i)]?.added ?? 0) > 0) active30++;

		const branches = p.levels.topBranches();
		const facts: VaultFacts = {
			notes: notes.length,
			words,
			links,
			unresolved,
			orphans,
			organized,
			rootNotes,
			tags: tags.size,
			branches: branches.length,
			tasksOpen,
			tasksDone,
			attachments,
			attachmentBytes,
			notesCreated30: created30,
			notesCreatedToday: createdToday,
			today: stats[today]?.added ?? 0,
			goal: p.settings.dailyGoal,
			avg7: sum7 / 7,
			activeDays30: active30,
			streak: computeStreak(stats, today, p.settings.dailyGoal),
			idleDays: idleDaysOf(stats, today),
		};
		p.survivor.observe(facts);
		return {
			facts,
			profile: computeProfile(facts),
			countingWords: counting,
			branches,
			inventory,
			heavy,
			quests,
			journal,
			locations,
		};
	}
}

/** "имя: Аня" / "тема: amber" lines inside the block override the settings. */
export function parseOptions(src: string): Record<string, string> {
	const out: Record<string, string> = {};
	for (const line of src.split("\n")) {
		const m = line.match(/^\s*([\p{L}\w-]+)\s*:\s*(.+?)\s*$/u);
		if (m) out[m[1].toLowerCase()] = m[2];
	}
	return out;
}

/** An obsidian crystal (original drawing) that gains facets as the level grows. */
function crystal(level: number): SVGSVGElement {
	const ns = "http://www.w3.org/2000/svg";
	const svg = document.createElementNS(ns, "svg");
	svg.setAttribute("viewBox", "0 0 100 120");
	svg.setAttribute("class", "fh-term-crystal");
	const poly = (pts: string, cls: string) => {
		const el = document.createElementNS(ns, "polygon");
		el.setAttribute("points", pts);
		el.setAttribute("class", cls);
		svg.appendChild(el);
	};
	const line = (x1: number, y1: number, x2: number, y2: number) => {
		const el = document.createElementNS(ns, "line");
		el.setAttribute("x1", String(x1));
		el.setAttribute("y1", String(y1));
		el.setAttribute("x2", String(x2));
		el.setAttribute("y2", String(y2));
		el.setAttribute("class", "fh-term-crystal-facet");
		svg.appendChild(el);
	};
	poly("50,4 86,34 74,104 26,104 14,34", "fh-term-crystal-body");
	poly("50,4 62,40 50,104 38,40", "fh-term-crystal-core");
	const facets: [number, number, number, number][] = [
		[14, 34, 38, 40],
		[86, 34, 62, 40],
		[26, 104, 38, 40],
		[74, 104, 62, 40],
		[38, 40, 62, 40],
		[14, 34, 26, 104],
	];
	facets.slice(0, Math.min(facets.length, 2 + Math.floor(level / 3))).forEach((f) => line(...f));
	return svg;
}
