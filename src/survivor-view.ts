// The resident in the owner terminal ("ЖИЛЕЦ" tab): creation screen, the
// room, moodles, traits, skills and journal. The manager keeps the state,
// runs time and turns plugin events (words, goal, new notes) into care.

import { Notice, TFile, setIcon } from "obsidian";
import type FolderHubPlugin from "./main";
import type { VaultFacts } from "./profile";
import * as S from "./survivor";
import { todayKey } from "./tracker";
import { computeStreak, pluralRu } from "./words";

const SAVE_EVERY = 15 * 60_000;

const ICONS: Record<string, string> = {
	hunger: "utensils", fatigue: "bed", boredom: "meh", unhappy: "frown", health: "heart-pulse",
	grime: "trash-2", nausea: "pill", stress: "list-todo", lonely: "user-x", anxiety: "alarm-clock",
	coffee: "coffee", stuffed: "cookie", inspired: "sparkles", sleep: "moon", content: "smile", stiff: "armchair", fit: "dumbbell",
};

const fmt = (n: number) => Math.round(n).toLocaleString("ru-RU");

export class SurvivorManager {
	state: S.SurvivorState | null = null;
	/** The creation form survives terminal re-renders. */
	draft: { name: string; traits: S.TraitId[]; hardcore: boolean } = { name: "", traits: [], hardcore: false };
	readonly panels = new Set<LifePanel>();
	tick = 0;
	private lastSave = 0;
	private saveTimer: number | null = null;
	private lastCreate = 0;

	constructor(readonly plugin: FolderHubPlugin) {}

	load(raw: unknown) {
		this.state = S.loadSurvivor(raw);
	}

	toJSON(): S.SurvivorState | undefined {
		return this.state ?? undefined;
	}

	get animated(): boolean {
		return this.plugin.settings.animations && !this.plugin.motionReduced();
	}

	start() {
		const p = this.plugin;
		// Catch up with the time Obsidian was closed.
		this.change((s) => S.advance(s, Date.now()));
		p.registerInterval(window.setInterval(() => this.minute(), 60_000));
		p.registerInterval(window.setInterval(() => this.frame(), 500));
		p.app.workspace.onLayoutReady(() => {
			p.registerEvent(
				p.app.vault.on("create", (f) => {
					if (!(f instanceof TFile) || f.extension !== "md") return;
					if (p.sync.isSyncWrite(f.path)) return;
					// A sync delivering a pile of files is not "new ideas".
					const now = Date.now();
					const burst = now - this.lastCreate < 3000;
					this.lastCreate = now;
					if (!burst) this.change((s) => S.noteCreated(s, now), true, true);
				}),
			);
		});
	}

	writeInfo(): S.WriteInfo {
		const p = this.plugin;
		const today = todayKey();
		const w: S.WriteInfo = {
			today: p.wordStats[today]?.added ?? 0,
			goal: p.settings.dailyGoal,
			streak: computeStreak(p.wordStats, today, p.settings.dailyGoal),
		};
		if (p.workouts.enabled && p.workouts.ready) {
			const st = p.workouts.stats();
			if (st.days > 0) {
				w.trainIdle = st.idle;
				w.trainStreak = st.streak;
			}
		}
		return w;
	}

	/** Workouts changed: moodles depend on them. */
	trainingChanged() {
		this.refresh();
	}

	/** Applies a change, announces death/hibernation, saves soon, refreshes the panels. */
	private change(fn: (s: S.SurvivorState) => void, save = true, real = false) {
		const s = this.state;
		if (!s) return;
		// Real events make this device's resident the newest for the sync.
		if (real) this.plugin.sync.touchSurvivor();
		const dead = !!s.dead;
		const hib = s.hibernating;
		fn(s);
		if (!dead && s.dead) new Notice(`💀 ${s.name} умер от ${s.dead.cause}. Терминал → ЖИЛЕЦ.`, 10_000);
		else if (!hib && s.hibernating) new Notice(`💤 ${s.name} впал в спячку от голода и тоски. Напишите хоть строчку!`, 10_000);
		else if (hib && !s.hibernating) new Notice(`☀ ${s.name} проснулся!`);
		if (save) this.saveSoon();
		this.refresh();
	}

	onWords(delta: number) {
		if (delta > 0) this.change((s) => S.eat(s, delta, this.plugin.settings.dailyGoal, Date.now()), true, true);
	}

	onGoal() {
		this.change((s) => S.goalMet(s, Date.now()), true, true);
	}

	/** The other device has a newer resident (or moved out there). */
	adopt(raw: unknown, at: number) {
		const next = raw === null ? null : S.loadSurvivor(raw);
		if (raw !== null && !next) return;
		if (next) S.advance(next, Date.now());
		this.state = next;
		this.plugin.sync.st.survivorAt = at;
		this.plugin.sync.saveSoon();
		this.saveSoon();
		this.refresh();
		this.plugin.profile.refresh();
	}

	/** Called with every fresh vault scan of the owner terminal. */
	observe(f: VaultFacts) {
		this.change(
			(s) =>
				S.observe(
					s,
					{ rootNotes: f.rootNotes, unresolved: f.unresolved, tasksOpen: f.tasksOpen, orphans: f.orphans, notes: f.notes },
					{ links: f.links, organized: f.organized, rootNotes: f.rootNotes, tags: f.tags },
					Date.now(),
				),
			false,
		);
	}

	create() {
		const d = this.draft;
		if (S.pointsLeft(d.traits) < 0) return;
		this.state = S.createSurvivor(d.name, d.traits, d.hardcore, Date.now());
		this.plugin.sync.touchSurvivor();
		this.draft = { name: "", traits: [], hardcore: false };
		void this.save();
		this.plugin.profile.refresh();
	}

	/** Moves out (after death, or on request): back to the creation screen. */
	reset() {
		this.state = null;
		this.plugin.sync.touchSurvivor();
		void this.save();
		this.plugin.profile.refresh();
	}

	private minute() {
		const due = Date.now() - this.lastSave > SAVE_EVERY;
		this.change((s) => S.advance(s, Date.now()), due);
	}

	private frame() {
		for (const p of this.panels) if (!p.alive) this.panels.delete(p);
		if (!this.panels.size || document.hidden || !this.animated) return;
		this.tick++;
		this.panels.forEach((p) => p.step());
	}

	refresh() {
		for (const p of this.panels) if (!p.alive) this.panels.delete(p);
		this.panels.forEach((p) => p.refresh());
	}

	private saveSoon() {
		if (this.saveTimer !== null) window.clearTimeout(this.saveTimer);
		this.saveTimer = window.setTimeout(() => {
			this.saveTimer = null;
			void this.save();
		}, 5000);
	}

	private async save() {
		this.lastSave = Date.now();
		await this.plugin.persist();
	}
}

// ------------------------------------------------------------------- DOM

/** The live part of the tab: room, status, health and moodles. */
class LifePanel {
	private selected = "";

	constructor(
		private m: SurvivorManager,
		private room: HTMLElement,
		private status: HTMLElement,
		private health: HTMLElement,
		private healthText: HTMLElement,
		private list: HTMLElement,
		private info: HTMLElement,
		private thought: HTMLElement,
	) {
		m.panels.add(this);
		this.refresh();
	}

	get alive() {
		return this.room.isConnected;
	}

	step() {
		const s = this.m.state;
		if (!s) return;
		const now = Date.now();
		const w = this.m.writeInfo();
		const ms = S.moodles(s, now, w);
		const pose = S.poseOf(s, now, ms);
		this.room.textContent = S.roomFrame(s, now, this.m.animated ? this.m.tick : 0, w);
		this.status.setText(S.POSE_TEXT[pose]);
		// His thought, in readable text (the picture's characters are tiny).
		const t = S.thoughtOf(ms, pose);
		this.thought.setText(t ? `«${t}»` : "");
		this.thought.toggleClass("is-empty", !t);
	}

	refresh() {
		const s = this.m.state;
		if (!s) return;
		this.step();
		const now = Date.now();
		const ms = S.moodles(s, now, this.m.writeInfo());
		const hp = Math.round(s.needs.health);
		this.health.style.width = `${hp}%`;
		this.health.parentElement?.toggleClass("is-low", hp < 35);
		this.healthText.setText(s.dead ? "—" : `${hp}%`);

		this.list.empty();
		if (!ms.length) this.list.createDiv({ cls: "fh-term-note", text: s.dead ? "—" : "Ничего не беспокоит." });
		for (const md of ms) {
			const row = this.list.createDiv({ cls: `fh-life-moodle is-l${md.level} ${md.good ? "is-good" : "is-bad"}`, attr: { tabindex: "0" } });
			setIcon(row.createSpan({ cls: "fh-life-moodle-icon" }), ICONS[md.id] ?? "circle");
			row.createSpan({ cls: "fh-life-moodle-name", text: md.name });
			row.createSpan({ cls: "fh-life-moodle-lv", text: (md.good ? "▲" : "▼").repeat(md.level) });
			const pick = () => {
				this.selected = md.id;
				this.list.querySelectorAll(".fh-life-moodle").forEach((r) => r.toggleClass("is-selected", r === row));
				this.info.empty();
				this.info.createDiv({ cls: "fh-term-info-title", text: md.name.toUpperCase() });
				this.info.createDiv({ text: md.desc });
			};
			row.addEventListener("click", pick);
			row.addEventListener("mouseenter", pick);
			row.addEventListener("focus", pick);
			if (md.id === this.selected) pick();
		}
		if (!ms.some((md) => md.id === this.selected)) {
			this.info.empty();
			this.info.createDiv({ cls: "fh-term-note", text: ms.length ? "Наведите на мудл, чтобы узнать, что с ним делать." : "" });
		}
	}
}

/** Renders the ЖИЛЕЦ tab into the terminal body. */
export function renderLife(body: HTMLElement, m: SurvivorManager) {
	const s = m.state;
	if (!s) {
		renderCreate(body, m);
		return;
	}
	const now = Date.now();
	const wrap = body.createDiv({ cls: "fh-life" });

	// The room spans the whole tab; a legend explains what's in it.
	const stage = wrap.createDiv({ cls: "fh-life-stage" });
	const thought = stage.createDiv({ cls: "fh-life-thought", attr: { "aria-live": "polite" } });
	const room = stage.createEl("pre", { cls: "fh-life-room", attr: { "aria-hidden": "true" } });
	const w = m.writeInfo();
	const legend = stage.createDiv({ cls: "fh-life-legend" });
	const item = (what: string, means: string) => {
		const li = legend.createSpan({ cls: "fh-life-legend-item" });
		li.createSpan({ cls: "fh-life-legend-what", text: what });
		li.createSpan({ text: ` — ${means}` });
	};
	item("книги на полке", `заметки в хранилище (${fmt(s.env.notes)})`);
	item("комки бумаги у мусорки", `заметки в корне, не разложены (${fmt(s.env.rootNotes)})`);
	item("стопка листов на столе", w.goal > 0 ? `растёт со словами за сегодня (${fmt(w.today)} из ${fmt(w.goal)})` : `растёт со словами за сегодня (${fmt(w.today)})`);
	item("часы", "настоящее время");
	item("календарь", "сколько дней живёт");
	item("паутина", "два дня без записей");

	const main = wrap.createDiv({ cls: "fh-life-main" });
	const head = main.createDiv({ cls: "fh-life-head" });
	head.createSpan({ cls: "fh-life-name", text: s.name.toUpperCase() });
	const status = head.createSpan({ cls: "fh-life-status" });
	const days = S.daysAlive(s, now);
	main.createDiv({
		cls: "fh-life-meta",
		text: `ДЕНЬ ${days} · СЪЕДЕНО ${fmt(s.eaten)} ${pluralRu(Math.round(s.eaten), ["СЛОВО", "СЛОВА", "СЛОВ"])} · ${s.hardcore ? "ХАРДКОР" : "ОБЫЧНЫЙ"}`,
	});
	const hpRow = main.createDiv({ cls: "fh-term-meter fh-life-hp", attr: { "aria-label": "Здоровье: тает от сильного голода и депрессии" } });
	hpRow.createSpan({ cls: "fh-term-meter-label", text: "ЗДР" });
	const hpFill = hpRow.createDiv({ cls: "fh-term-meter-bar" }).createDiv({ cls: "fh-term-meter-fill" });
	const hpText = hpRow.createSpan({ cls: "fh-term-meter-text" });

	const side = wrap.createDiv({ cls: "fh-life-side" });
	side.createDiv({ cls: "fh-term-h", text: "СОСТОЯНИЕ" });
	const list = side.createDiv({ cls: "fh-life-moodles" });
	const info = side.createDiv({ cls: "fh-term-info fh-life-info" });

	new LifePanel(m, room, status, hpFill, hpText, list, info, thought);

	if (s.dead) {
		const box = wrap.createDiv({ cls: "fh-life-dead" });
		box.createDiv({ text: `${s.name} прожил ${days} ${pluralRu(days, ["день", "дня", "дней"])} и съел ${fmt(s.eaten)} ${pluralRu(Math.round(s.eaten), ["слово", "слова", "слов"])}.` });
		const again = box.createEl("button", { cls: "fh-term-action", text: "▶ НОВЫЙ ЖИЛЕЦ" });
		again.addEventListener("click", () => m.reset());
	}

	const bottom = wrap.createDiv({ cls: "fh-life-bottom" });

	const traits = bottom.createDiv({ cls: "fh-life-block" });
	traits.createDiv({ cls: "fh-term-h", text: "ЧЕРТЫ" });
	const chips = traits.createDiv({ cls: "fh-life-traits" });
	if (!s.traits.length) chips.createDiv({ cls: "fh-term-note", text: "Без особенностей." });
	for (const id of s.traits) {
		const t = S.traitDef(id);
		if (t) chips.createSpan({ cls: `fh-life-trait ${t.cost > 0 ? "is-good" : "is-bad"}`, text: t.name, attr: { "aria-label": t.desc } });
	}

	const skills = bottom.createDiv({ cls: "fh-life-block" });
	skills.createDiv({ cls: "fh-term-h", text: "НАВЫКИ" });
	for (const k of S.SKILLS) {
		const xp = s.xp[k.id];
		const lvl = S.skillLevel(xp);
		const row = skills.createDiv({ cls: "fh-life-skill", attr: { "aria-label": `${k.how}. Перк: ${k.perk}` } });
		row.createSpan({ cls: "fh-life-skill-name", text: k.name });
		const pips = row.createSpan({ cls: "fh-term-pips" });
		for (let i = 1; i <= S.MAX_SKILL; i++) {
			const pip = pips.createSpan({ cls: i <= lvl ? "fh-term-pip is-on" : "fh-term-pip" });
			if (i === lvl + 1) pip.style.setProperty("--fill", `${Math.round(S.skillProgress(xp) * 100)}%`), pip.addClass("is-next");
		}
		row.createSpan({ cls: "fh-life-skill-lv", text: String(lvl) });
	}

	const journal = bottom.createDiv({ cls: "fh-life-block fh-life-journal" });
	journal.createDiv({ cls: "fh-term-h", text: "ЖУРНАЛ" });
	for (const e of s.journal.slice(0, 8)) {
		const row = journal.createDiv({ cls: "fh-life-entry" });
		row.createSpan({ cls: "fh-life-entry-t", text: `Д${S.daysAlive({ ...s, dead: undefined }, e.t)} ${window.moment(e.t).format("HH:mm")}` });
		row.createSpan({ text: e.text });
	}
	if (!s.dead) {
		const out = journal.createEl("button", { cls: "fh-life-leave", text: "выселить и начать заново" });
		let armed = false;
		out.addEventListener("click", () => {
			if (!armed) {
				armed = true;
				out.setText(`точно? ${s.name} исчезнет навсегда — нажмите ещё раз`);
				window.setTimeout(() => {
					armed = false;
					if (out.isConnected) out.setText("выселить и начать заново");
				}, 5000);
				return;
			}
			m.reset();
		});
	}
}

const PREVIEW = ["  .--.  ", " ( o.o) ", " /|  |\\ ", "  |__|  ", "  /  \\  "].join("\n");

function renderCreate(body: HTMLElement, m: SurvivorManager) {
	const box = body.createDiv({ cls: "fh-life-create" });
	const draw = () => {
		box.empty();
		const d = m.draft;
		const left = S.pointsLeft(d.traits);

		const top = box.createDiv({ cls: "fh-life-create-top" });
		top.createEl("pre", { cls: "fh-life-preview", text: PREVIEW });
		const intro = top.createDiv();
		intro.createDiv({ cls: "fh-term-h", text: "НОВЫЙ ЖИЛЕЦ ХРАНИЛИЩА" });
		intro.createDiv({
			cls: "fh-term-note",
			text: "Писарь живёт на ваши слова: голодает, скучает, грустит, болеет от беспорядка в заметках и растёт, когда вы пишете. Время идёт и при закрытом Obsidian.",
		});
		const nameRow = intro.createDiv({ cls: "fh-life-field" });
		nameRow.createSpan({ text: "ИМЯ: " });
		const input = nameRow.createEl("input", { cls: "fh-life-input", attr: { type: "text", maxlength: "24", placeholder: "Писарь" } });
		input.value = d.name;
		input.addEventListener("input", () => (d.name = input.value));

		const diff = box.createDiv({ cls: "fh-life-field" });
		diff.createSpan({ text: "СЛОЖНОСТЬ: " });
		for (const [hard, label, tip] of [
			[false, "ОБЫЧНАЯ", "Если довести до нуля здоровья — спячка; проснётся от первых слов."],
			[true, "ХАРДКОР", "Здоровье на нуле — смерть. Останется надгробие, придётся начать заново."],
		] as const) {
			const b = diff.createEl("button", { cls: "fh-term-tab" + (d.hardcore === hard ? " is-active" : ""), text: label, attr: { "aria-label": tip } });
			b.addEventListener("click", () => {
				d.hardcore = hard;
				draw();
			});
		}
		box.createDiv({ cls: "fh-term-note", text: d.hardcore ? "Хардкор: на нуле здоровья жилец умирает. Без записей — около недели." : "Обычная: на нуле здоровья жилец засыпает в спячку и ждёт, пока вы снова начнёте писать." });

		const pts = box.createDiv({ cls: "fh-life-points" + (left < 0 ? " is-bad" : "") });
		pts.setText(`ОЧКИ ЧЕРТ: ${left}`);
		const cols = box.createDiv({ cls: "fh-life-trait-cols" });
		for (const [good, title] of [[true, "ПОЛОЖИТЕЛЬНЫЕ — стоят очки"], [false, "ОТРИЦАТЕЛЬНЫЕ — дают очки"]] as const) {
			const col = cols.createDiv();
			col.createDiv({ cls: "fh-term-h", text: title });
			for (const t of S.TRAITS.filter((x) => x.cost > 0 === good)) {
				const on = d.traits.includes(t.id);
				const row = col.createEl("button", { cls: `fh-life-trait-pick ${good ? "is-good" : "is-bad"}${on ? " is-on" : ""}` });
				row.createSpan({ cls: "fh-life-trait-name", text: `${on ? "■" : "□"} ${t.name}` });
				row.createSpan({ cls: "fh-life-trait-cost", text: good ? `−${t.cost}` : `+${-t.cost}` });
				row.createDiv({ cls: "fh-life-trait-desc", text: t.desc });
				row.addEventListener("click", () => {
					d.traits = S.toggleTrait(d.traits, t.id);
					draw();
				});
			}
		}
		const go = box.createEl("button", { cls: "fh-term-action fh-life-go", text: "▶ ЗАСЕЛИТЬ" });
		go.disabled = left < 0;
		if (left < 0) box.createDiv({ cls: "fh-term-note", text: "Не хватает очков: уберите положительную черту или возьмите отрицательную." });
		go.addEventListener("click", () => m.create());
	};
	draw();
}
