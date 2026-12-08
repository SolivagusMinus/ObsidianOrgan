// The "Учёба" view (modules to repeat, today's queue, fires of notes) and the
// review session (cards from the note → "Забыл / С трудом / Помню / Легко").

import { Component, ItemView, MarkdownRenderer, Modal, Notice, TFile, WorkspaceLeaf, setIcon, setTooltip } from "obsidian";
import type FolderHubPlugin from "./main";
import { BLANK, Card, pickCards } from "./cards";
import { FIRE_MAX, Fire, GRADES, Grade, daysBetween, whenRu } from "./srs";
import { ReviewResult, StudyItem } from "./study";
import { todayKey } from "./tracker";
import { pluralRu } from "./words";
import { RecallResult, keyTerms, recallCheck } from "./ideas";
import type { ModuleDef } from "./modules";

export const VIEW_TYPE_STUDY = "obsorg-study";

const STATE_TEXT: Record<Fire["state"], string> = {
	new: "новая",
	lit: "горит",
	due: "пора повторить",
	smolder: "тлеет",
	out: "погас",
};

/** A note's fire: a flame that grows with correct recalls in a row. */
export function renderFire(parent: HTMLElement, fire: Fire, opts: { label?: boolean; big?: boolean } = {}): HTMLElement {
	const el = parent.createSpan({ cls: `fh-nfire is-${fire.state}${opts.big ? " is-big" : ""}` });
	el.style.setProperty("--lv", String(fire.level / FIRE_MAX));
	setIcon(el.createSpan({ cls: "fh-nfire-icon" }), fire.state === "new" ? "sprout" : "flame");
	if (fire.level > 0) el.createSpan({ cls: "fh-nfire-n", text: String(fire.level) });
	if (opts.label) el.createSpan({ cls: "fh-nfire-label", text: fireText(fire) });
	return el;
}

export function fireText(f: Fire): string {
	if (f.state === "new") return "новая";
	if (f.state === "lit") return `горит · повторить ${whenRu(f.inDays)}`;
	if (f.state === "due") return "пора повторить";
	const late = -f.inDays;
	return `${STATE_TEXT[f.state]} · ${f.state === "out" && late <= 0 ? "забыта" : `просрочена на ${late} ${pluralRu(late, ["день", "дня", "дней"])}`}`;
}

interface Group {
	key: string;
	module: ModuleDef | null;
	name: string;
	color: string;
	items: StudyItem[];
	due: number;
	fresh: number;
	lit: number;
	next: number;
}

export class StudyView extends ItemView {
	private unsub: (() => void) | null = null;
	private timer: number | null = null;
	private rendered = false;

	constructor(leaf: WorkspaceLeaf, private plugin: FolderHubPlugin) {
		super(leaf);
	}

	getViewType() {
		return VIEW_TYPE_STUDY;
	}
	getDisplayText() {
		return "Учёба";
	}
	getIcon() {
		return "graduation-cap";
	}

	async onOpen() {
		this.contentEl.addClass("fh-cal");
		this.contentEl.addClass("fh-study");
		this.render();
		this.unsub = this.plugin.study.onChange(() => {
			if (this.timer !== null) window.clearTimeout(this.timer);
			this.timer = window.setTimeout(() => {
				this.timer = null;
				this.render();
			}, 300);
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
		if (this.timer !== null) window.clearTimeout(this.timer);
		this.contentEl.empty();
	}

	render() {
		const p = this.plugin;
		const st = p.study;
		const root = this.contentEl;
		const scroll = root.scrollTop;
		root.empty();
		root.toggleClass("fh-no-anim", !p.settings.animations || p.motionReduced());
		// Entrance animations only the first time; updates just swap the numbers.
		root.toggleClass("is-live", this.rendered);
		this.rendered = true;

		if (!st.enabled) {
			const card = root.createDiv({ cls: "fh-card" });
			card.createDiv({ cls: "fh-title", text: "Учёба выключена" });
			card.createDiv({ cls: "fh-muted", text: "Включите повторение в настройках ObsOrg → «Учёба»." });
			const b = card.createEl("button", { cls: "mod-cta", text: "Включить" });
			b.addEventListener("click", async () => {
				p.settings.studyEnabled = true;
				await p.saveSettings();
				st.changed();
			});
			return;
		}

		const items = st.items();
		const today = todayKey();
		const queue = st.queue();
		const due = queue.filter((i) => i.state).length;
		const fresh = queue.length - due;
		const lit = items.filter((i) => i.fire.state === "lit" || i.fire.state === "due").length;
		const started = items.filter((i) => i.state).length;

		// ---- hero: tiles and the big button
		const hero = root.createDiv({ cls: "fh-card fh-study-hero" });
		const head = hero.createDiv({ cls: "fh-title fh-study-title" });
		setIcon(head.createSpan({ cls: "fh-study-cap" }), "graduation-cap");
		head.createSpan({ text: "Учёба" });
		const tiles = hero.createDiv({ cls: "fh-stats-tiles" });
		const tile = (n: string, label: string, i: number, cls = "") => {
			const t = tiles.createDiv({ cls: "fh-stats-tile " + cls });
			t.style.setProperty("--i", String(i));
			t.createDiv({ cls: "fh-stats-num", text: n });
			t.createDiv({ cls: "fh-stats-label", text: label });
		};
		tile(String(due), "пора", 0, "is-due");
		tile(String(fresh), "новых", 1);
		tile(started ? `${lit}/${started}` : "0", "горят", 2, "is-lit");
		tile(String(st.streak()), "дней подряд", 3);

		const go = hero.createEl("button", { cls: "mod-cta fh-study-go" });
		setIcon(go.createSpan(), "play");
		go.createSpan({ text: queue.length ? `Повторить · ${queue.length}` : "На сегодня всё" });
		go.disabled = !queue.length;
		go.addEventListener("click", () => new ReviewModal(p, queue).open());
		if (!queue.length && items.length) {
			const next = items.filter((i) => i.state).map((i) => daysBetween(today, i.state!.due)).filter((d) => d > 0);
			const n = next.length ? Math.min(...next) : 0;
			hero.createDiv({
				cls: "fh-stats-idle",
				text: n ? `Все огни горят. Следующее повторение ${whenRu(n)}.` : "Новые заметки на сегодня закончились — завтра будут ещё.",
			});
		}

		if (!items.length) {
			const help = root.createDiv({ cls: "fh-card" });
			help.createDiv({ cls: "fh-title", text: "Что учить?" });
			help.createDiv({
				cls: "fh-muted",
				text: "Отметьте модули графа, которые нужно повторять (Настройки ObsOrg → «Учёба» или «Граф: модули» → «Учить»), или поставьте заметке тег #" + p.settings.studyTag + ". Вопросы плагин сделает из текста: «вопрос :: ответ», «**Термин** — определение», **жирные** слова, заголовки.",
			});
			const b = help.createEl("button", { cls: "mod-cta", text: "Открыть настройки" });
			b.addEventListener("click", () => p.openSettings("study"));
			this.renderModuleToggles(root);
			root.scrollTop = scroll;
			return;
		}

		// ---- forecast
		const fc = st.forecast(7);
		const fcCard = root.createDiv({ cls: "fh-card" });
		fcCard.createDiv({ cls: "fh-title", text: "Повторения на неделю" });
		const bars = fcCard.createDiv({ cls: "fh-study-fc" });
		const max = Math.max(1, ...fc);
		fc.forEach((n, i) => {
			const col = bars.createDiv({ cls: "fh-study-fc-col" + (i === 0 ? " is-today" : "") });
			col.createDiv({ cls: "fh-study-fc-n", text: n ? String(n) : "" });
			const bar = col.createDiv({ cls: "fh-study-fc-bar" });
			bar.style.setProperty("--h", String(n / max));
			const d = new Date();
			d.setDate(d.getDate() + i);
			col.createDiv({ cls: "fh-study-fc-day", text: i === 0 ? "сег" : i === 1 ? "завт" : ["вс", "пн", "вт", "ср", "чт", "пт", "сб"][d.getDay()] });
		});

		// ---- modules, split by what they need
		const groups = this.groups(items, queue);
		const sections: [string, string, Group[]][] = [
			["due", "Пора повторять", groups.filter((g) => g.due > 0)],
			["new", "Ждут изучения", groups.filter((g) => !g.due && g.fresh > 0)],
			["soon", "Скоро", groups.filter((g) => !g.due && !g.fresh && g.next <= 3 && g.next > 0)],
			["ok", "Всё горит", groups.filter((g) => !g.due && !g.fresh && (g.next > 3 || g.next <= 0))],
		];
		for (const [key, title, list] of sections) {
			if (!list.length) continue;
			const card = root.createDiv({ cls: `fh-card fh-study-mods is-${key}` });
			card.createDiv({ cls: "fh-title", text: title });
			for (const g of list) this.renderGroup(card, g, today);
		}

		// ---- notes going out
		const fading = items
			.filter((i) => i.fire.state === "smolder" || (i.fire.state === "out" && i.state))
			.sort((a, b) => a.fire.inDays - b.fire.inDays)
			.slice(0, 8);
		if (fading.length) {
			const card = root.createDiv({ cls: "fh-card" });
			card.createDiv({ cls: "fh-title", text: "Гаснут" });
			for (const i of fading) {
				const row = card.createDiv({ cls: "fh-study-note" });
				renderFire(row, i.fire);
				row.createSpan({ cls: "fh-study-note-name", text: i.file.basename });
				row.createSpan({ cls: "fh-study-note-when", text: fireText(i.fire) });
				row.addEventListener("click", () => new ReviewModal(p, [i]).open());
				setTooltip(row, "Повторить сейчас");
			}
		}
		this.renderModuleToggles(root);
		root.scrollTop = scroll;
	}

	private groups(items: StudyItem[], queue: StudyItem[]): Group[] {
		const st = this.plugin.study;
		const today = todayKey();
		const queued = new Set(queue.map((i) => i.file.path));
		const map = new Map<string, Group>();
		for (const i of items) {
			const key = i.module?.id ?? "—";
			let g = map.get(key);
			if (!g) {
				g = {
					key,
					module: i.module,
					name: i.module ? st.moduleName(i.module) : `Отдельные заметки (#${this.plugin.settings.studyTag})`,
					color: i.module?.color ?? "var(--text-muted)",
					items: [],
					due: 0,
					fresh: 0,
					lit: 0,
					next: 0,
				};
				map.set(key, g);
			}
			g.items.push(i);
			if (queued.has(i.file.path)) {
				if (i.state) g.due++;
				else g.fresh++;
			}
			if (i.fire.state === "lit" || i.fire.state === "due") g.lit++;
			if (i.state) {
				const d = daysBetween(today, i.state.due);
				if (d > 0 && (!g.next || d < g.next)) g.next = d;
			}
		}
		return [...map.values()].sort((a, b) => b.due - a.due || b.fresh - a.fresh || a.name.localeCompare(b.name));
	}

	private renderGroup(parent: HTMLElement, g: Group, today: string) {
		const p = this.plugin;
		const row = parent.createDiv({ cls: "fh-study-mod" });
		row.style.setProperty("--mod", g.color);
		const top = row.createDiv({ cls: "fh-study-mod-top" });
		top.createSpan({ cls: "fh-study-mod-dot" });
		top.createSpan({ cls: "fh-study-mod-name", text: g.name });
		const started = g.items.filter((i) => i.state).length;
		const bits: string[] = [];
		if (g.due) bits.push(`${g.due} пора`);
		if (g.fresh) bits.push(`${g.fresh} ${pluralRu(g.fresh, ["новая", "новые", "новых"])}`);
		bits.push(`горят ${g.lit}/${g.items.length}`);
		if (!g.due && g.next > 0) bits.push(`дальше ${whenRu(g.next)}`);
		top.createSpan({ cls: "fh-study-mod-meta", text: bits.join(" · ") });
		const scope = g.module?.id;
		if (g.due + g.fresh > 0) {
			const b = top.createEl("button", { cls: "fh-study-mod-go", text: "Повторить" });
			b.addEventListener("click", (e) => {
				e.stopPropagation();
				const q = scope ? p.study.queue(scope) : p.study.queue().filter((i) => !i.module);
				new ReviewModal(p, q).open();
			});
		}
		// Share of lit fires.
		const bar = row.createDiv({ cls: "fh-study-mod-bar" });
		bar.createDiv({ cls: "fh-study-mod-fill" }).style.setProperty("--w", String(g.items.length ? g.lit / g.items.length : 0));
		void started;
		// Every note as a small fire, in name order.
		const strip = row.createDiv({ cls: "fh-study-strip" });
		for (const i of [...g.items].sort((a, b) => a.file.basename.localeCompare(b.file.basename))) {
			const f = renderFire(strip, i.fire);
			setTooltip(f, `${i.file.basename} — ${fireText(i.fire)}`);
			f.addEventListener("click", () => new ReviewModal(p, [i]).open());
		}
		void today;
	}

	/** Quick on/off for modules right here, so nobody has to dig in the settings. */
	private renderModuleToggles(root: HTMLElement) {
		const p = this.plugin;
		const mods = p.modules.list;
		if (!mods.length) return;
		const card = root.createDiv({ cls: "fh-card fh-study-toggles" });
		const det = card.createEl("details");
		det.createEl("summary", { cls: "fh-title", text: "Какие модули учить" });
		for (const m of mods) {
			const parent = p.modules.parentOf(m.id);
			const inherited = !m.study && !!parent && p.study.isStudyModule(parent);
			const lab = det.createEl("label", { cls: "fh-study-toggle" });
			const box = lab.createEl("input", { attr: { type: "checkbox" } });
			box.checked = !!m.study || inherited;
			box.disabled = inherited;
			lab.createSpan({ cls: "fh-study-mod-dot", attr: { style: `--mod:${m.color}` } });
			lab.createSpan({ text: p.study.moduleName(m) });
			box.addEventListener("change", async () => {
				m.study = box.checked;
				await p.saveSettings();
				p.study.changed();
			});
		}
	}
}

// ------------------------------------------------------------------ review

type Phase = "question" | "answer" | "blurt" | "blurt-result" | "result" | "done";

/**
 * One review session over a list of notes. For each note: a few cards
 * (question → "Показать ответ" → grade), then the note's fire changes.
 */
export class ReviewModal extends Modal {
	private i = 0;
	private cards: Card[] = [];
	private c = 0;
	private grades: { id: string; g: Grade }[] = [];
	private phase: Phase = "question";
	private result: ReviewResult | null = null;
	private comp = new Component();
	private log: { item: StudyItem; res: ReviewResult }[] = [];
	private busy = false;
	/** "By memory": what was typed and how it compares with the note. */
	private typed = "";
	private recall: RecallResult | null = null;
	private terms: string[] = [];

	constructor(private plugin: FolderHubPlugin, private items: StudyItem[], private opts: { recall?: boolean } = {}) {
		super(plugin.app);
	}

	async onOpen() {
		this.modalEl.addClass("fh-review-modal");
		this.comp.load();
		this.scope.register([], " ", (e) => this.key(e, "space"));
		this.scope.register([], "Enter", (e) => this.key(e, "enter"));
		for (const g of GRADES) this.scope.register([], g.key, (e) => this.key(e, g.key));
		if (!this.items.length) {
			this.phase = "done";
			this.draw();
			return;
		}
		await this.loadNote();
	}

	onClose() {
		this.comp.unload();
		this.contentEl.empty();
		if (this.log.length) this.plugin.study.changed();
	}

	private key(e: KeyboardEvent, k: string): boolean {
		if ((e.target as HTMLElement)?.closest?.("input, textarea")) return true;
		e.preventDefault();
		if (this.phase === "question" && (k === "space" || k === "enter")) this.reveal();
		else if (this.phase === "answer" && /^[1-4]$/.test(k)) void this.grade((Number(k) - 1) as Grade);
		else if (this.phase === "blurt-result" && /^[1-4]$/.test(k)) void this.gradeRecall((Number(k) - 1) as Grade);
		else if (this.phase === "result" && (k === "space" || k === "enter")) void this.next();
		else if (this.phase === "done" && k === "enter") this.close();
		return false;
	}

	private get item(): StudyItem {
		return this.items[this.i];
	}

	private async loadNote() {
		const st = this.plugin.study;
		// Skip notes that have nothing to ask (empty, or deleted meanwhile).
		while (this.i < this.items.length) {
			const file = this.plugin.app.vault.getAbstractFileByPath(this.item.file.path);
			if (file instanceof TFile) {
				const all = await st.cards(file);
				const turn = this.item.state?.streak ?? 0;
				this.cards = pickCards(all, this.plugin.settings.studyCardsPerNote, turn, (id) => st.isWeak(id));
				if (this.cards.length) break;
			}
			this.i++;
		}
		if (this.i >= this.items.length) {
			this.phase = "done";
			this.draw();
			return;
		}
		this.c = 0;
		this.grades = [];
		this.result = null;
		this.typed = "";
		this.recall = null;
		this.phase = this.opts.recall ? "blurt" : "question";
		this.draw();
	}

	/** Switches this note to "write what you remember". */
	private startBlurt() {
		this.phase = "blurt";
		this.draw();
	}

	private async checkBlurt() {
		const file = this.item.file;
		const text = await this.plugin.app.vault.cachedRead(file);
		this.terms = keyTerms(text, file.basename);
		this.recall = recallCheck(this.terms, this.typed);
		this.phase = "blurt-result";
		this.draw();
	}

	private async gradeRecall(g: Grade) {
		if (this.busy) return;
		this.busy = true;
		try {
			this.result = await this.plugin.study.review(this.item.file, [{ id: `recall:${this.item.file.path}`, g }]);
			this.log.push({ item: this.item, res: this.result });
		} catch (e) {
			console.error("ObsOrg: review not saved", e);
			new Notice("Не удалось сохранить повторение в свойства заметки.");
		} finally {
			this.busy = false;
		}
		this.phase = "result";
		this.draw();
	}

	private reveal() {
		if (this.phase !== "question") return;
		this.phase = "answer";
		this.draw();
	}

	private async grade(g: Grade) {
		if (this.phase !== "answer" || this.busy) return;
		this.grades.push({ id: this.cards[this.c].id, g });
		if (this.c + 1 < this.cards.length) {
			this.c++;
			this.phase = "question";
			this.draw();
			return;
		}
		this.busy = true;
		try {
			this.result = await this.plugin.study.review(this.item.file, this.grades);
			this.log.push({ item: this.item, res: this.result });
		} catch (e) {
			console.error("ObsOrg: review not saved", e);
			new Notice("Не удалось сохранить повторение в свойства заметки.");
		} finally {
			this.busy = false;
		}
		this.phase = "result";
		this.draw();
	}

	private async next() {
		this.i++;
		await this.loadNote();
	}

	// ------------------------------------------------------------ drawing

	private draw() {
		const el = this.contentEl;
		el.empty();
		el.addClass("fh-review");
		if (this.phase === "done") return this.drawDone(el);

		const item = this.item;
		// Progress over the whole session.
		const prog = el.createDiv({ cls: "fh-review-prog" });
		const doneShare = (this.i + (this.phase === "result" ? 1 : this.c / Math.max(1, this.cards.length))) / this.items.length;
		prog.createDiv({ cls: "fh-review-prog-fill" }).style.setProperty("--w", String(doneShare));

		const head = el.createDiv({ cls: "fh-review-head" });
		renderFire(head, this.result ? this.result.after : item.fire, { big: true });
		const names = head.createDiv({ cls: "fh-review-names" });
		const title = names.createEl("a", { cls: "fh-review-title", text: item.file.basename });
		setTooltip(title, "Открыть заметку (сеанс закроется)");
		title.addEventListener("click", () => {
			this.close();
			void this.plugin.app.workspace.getLeaf(false).openFile(item.file);
		});
		const sub: string[] = [];
		if (item.module) sub.push(this.plugin.study.moduleName(item.module));
		sub.push(`заметка ${this.i + 1} из ${this.items.length}`);
		if ((this.phase === "question" || this.phase === "answer") && this.cards.length > 1) sub.push(`вопрос ${this.c + 1} из ${this.cards.length}`);
		names.createDiv({ cls: "fh-review-sub", text: sub.join(" · ") });
		if (item.module) names.style.setProperty("--mod", item.module.color);

		if (this.phase === "result") return this.drawResult(el);
		if (this.phase === "blurt") return this.drawBlurt(el);
		if (this.phase === "blurt-result") return this.drawRecall(el);

		const card = this.cards[this.c];
		const box = el.createDiv({ cls: `fh-review-card is-${card.kind}` });
		const q = box.createDiv({ cls: "fh-review-q markdown-rendered" });
		void MarkdownRenderer.render(this.app, card.q.split(BLANK).join('<span class="fh-blank">…</span>'), q, item.file.path, this.comp);

		const foot = el.createDiv({ cls: "fh-review-foot" });
		if (this.phase === "question") {
			const b = foot.createEl("button", { cls: "mod-cta fh-review-show" });
			b.createSpan({ text: "Показать ответ" });
			b.createSpan({ cls: "fh-review-kbd", text: "пробел" });
			b.addEventListener("click", () => this.reveal());
			const mem = foot.createEl("button", { cls: "fh-review-mem" });
			setIcon(mem.createSpan(), "pencil-line");
			mem.createSpan({ text: "По памяти" });
			setTooltip(mem, "Написать всё, что помните о заметке, и сравнить с ней");
			mem.addEventListener("click", () => this.startBlurt());
			window.setTimeout(() => b.focus(), 0);
			return;
		}
		const a = box.createDiv({ cls: "fh-review-a markdown-rendered" });
		void MarkdownRenderer.render(this.app, card.a, a, item.file.path, this.comp);
		foot.addClass("is-grades");
		for (const g of GRADES) {
			const b = foot.createEl("button", { cls: `fh-review-grade is-g${g.g}` });
			b.createSpan({ text: g.label });
			b.createSpan({ cls: "fh-review-kbd", text: g.key });
			b.addEventListener("click", () => void this.grade(g.g));
		}
	}

	private drawBlurt(el: HTMLElement) {
		const box = el.createDiv({ cls: "fh-review-card is-blurt" });
		box.createDiv({ cls: "fh-review-q", text: `Напишите всё, что помните о «${this.item.file.basename}»` });
		box.createDiv({ cls: "fh-muted", text: "Своими словами, в любом порядке: термины, определения, числа, связи. Потом плагин сравнит с заметкой." });
		const ta = box.createEl("textarea", { cls: "fh-review-blurt", attr: { rows: "8", placeholder: "Что я помню…" } });
		ta.value = this.typed;
		ta.addEventListener("input", () => (this.typed = ta.value));
		ta.addEventListener("keydown", (e) => {
			if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
				e.preventDefault();
				void this.checkBlurt();
			}
		});
		const foot = el.createDiv({ cls: "fh-review-foot" });
		if (this.cards.length) {
			const back = foot.createEl("button", { text: "Карточками" });
			back.addEventListener("click", () => {
				this.opts.recall = false;
				this.phase = "question";
				this.draw();
			});
		}
		const b = foot.createEl("button", { cls: "mod-cta" });
		b.createSpan({ text: "Проверить" });
		b.createSpan({ cls: "fh-review-kbd", text: "ctrl+enter" });
		b.addEventListener("click", () => void this.checkBlurt());
		window.setTimeout(() => ta.focus(), 0);
	}

	private drawRecall(el: HTMLElement) {
		const r = this.recall!;
		const box = el.createDiv({ cls: "fh-review-card is-recall" });
		const pct = Math.round(r.score * 100);
		const top = box.createDiv({ cls: "fh-review-recall-top" });
		top.createDiv({ cls: "fh-review-recall-pct", text: `${pct}%` });
		top.createDiv({ cls: "fh-muted", text: this.terms.length ? `вспомнено ${r.covered.length} из ${this.terms.length} ключевых слов заметки` : "В заметке не нашлось ключевых слов для сравнения." });
		const chips = (title: string, list: string[], cls: string) => {
			if (!list.length) return;
			box.createDiv({ cls: "fh-review-recall-h", text: title });
			const row = box.createDiv({ cls: "fh-ideas-chips" });
			for (const t of list) row.createSpan({ cls: `fh-ideas-chip ${cls}`, text: t });
		};
		chips("Вспомнили", r.covered, "is-ok");
		chips("Упустили", r.missed, "is-miss");
		const foot = el.createDiv({ cls: "fh-review-foot is-grades" });
		for (const g of GRADES) {
			const b = foot.createEl("button", { cls: `fh-review-grade is-g${g.g}${g.g === r.grade ? " is-suggested" : ""}` });
			b.createSpan({ text: g.label });
			b.createSpan({ cls: "fh-review-kbd", text: g.key });
			if (g.g === r.grade) setTooltip(b, "Так советует сравнение — но решать вам");
			b.addEventListener("click", () => void this.gradeRecall(g.g));
		}
	}

	private drawResult(el: HTMLElement) {
		const r = this.result;
		const box = el.createDiv({ cls: "fh-review-result" });
		if (!r) {
			box.createDiv({ text: "Повторение не сохранилось." });
		} else {
			const fires = box.createDiv({ cls: "fh-review-fires" });
			renderFire(fires, r.before, { big: true });
			setIcon(fires.createSpan({ cls: "fh-review-arrow" }), "arrow-right");
			const after = renderFire(fires, r.after, { big: true });
			after.addClass(r.after.level > r.before.level ? "is-grow" : r.after.level < r.before.level || r.grade === 0 ? "is-drop" : "is-same");
			const word = ["Огонь погас — завтра попробуем снова.", "Еле теплится, но держится.", "Огонь разгорается.", "Пылает!"][r.grade];
			box.createDiv({ cls: "fh-review-verdict", text: word });
			box.createDiv({ cls: "fh-muted", text: `Следующее повторение ${whenRu(r.state.interval)} (${r.state.due}).` });
		}
		const foot = el.createDiv({ cls: "fh-review-foot" });
		const b = foot.createEl("button", { cls: "mod-cta" });
		b.createSpan({ text: this.i + 1 < this.items.length ? "Дальше" : "Готово" });
		b.createSpan({ cls: "fh-review-kbd", text: "enter" });
		b.addEventListener("click", () => void this.next());
		window.setTimeout(() => b.focus(), 0);
	}

	private drawDone(el: HTMLElement) {
		const box = el.createDiv({ cls: "fh-review-done" });
		setIcon(box.createDiv({ cls: "fh-review-done-icon" }), this.log.length ? "flame" : "check");
		if (!this.log.length) {
			box.createDiv({ cls: "fh-review-verdict", text: this.items.length ? "В этих заметках нечего спросить." : "На сегодня повторять нечего." });
		} else {
			const n = this.log.length;
			const up = this.log.filter((l) => l.res.grade >= 2).length;
			const out = this.log.filter((l) => l.res.grade === 0).length;
			box.createDiv({ cls: "fh-review-verdict", text: `Повторено ${n} ${pluralRu(n, ["заметка", "заметки", "заметок"])}` });
			const bits = [`разгорелось: ${up}`];
			if (out) bits.push(`погасло: ${out}`);
			box.createDiv({ cls: "fh-muted", text: bits.join(" · ") });
			const list = box.createDiv({ cls: "fh-review-log" });
			for (const l of this.log) {
				const row = list.createDiv({ cls: "fh-study-note" });
				renderFire(row, l.res.after);
				row.createSpan({ cls: "fh-study-note-name", text: l.item.file.basename });
				row.createSpan({ cls: "fh-study-note-when", text: whenRu(l.res.state.interval) });
			}
		}
		const foot = el.createDiv({ cls: "fh-review-foot" });
		const left = this.plugin.study.queue();
		if (left.length && this.log.length) {
			const more = foot.createEl("button", { text: `Ещё · ${left.length}` });
			more.addEventListener("click", () => {
				this.close();
				new ReviewModal(this.plugin, left).open();
			});
		}
		const b = foot.createEl("button", { cls: "mod-cta", text: "Закрыть" });
		b.addEventListener("click", () => this.close());
	}
}
