// The helper: "Идеи" view (what to write today, what to link, what to finish),
// the daily question about a note that doesn't exist yet, and creating that
// note with a draft (the folder's usual headings + what other notes say).

import { ItemView, Notice, TFile, TFolder, WorkspaceLeaf, normalizePath, setIcon, setTooltip } from "obsidian";
import type FolderHubPlugin from "./main";
import {
	Mention,
	MissingLink,
	NoteInfo,
	draftNote,
	hiddenPairs,
	linkMention,
	mentionLines,
	onThisDay,
	rankMissing,
	skeleton,
	staleNotes,
	thinNotes,
	topics,
	unlinkedMentions,
} from "./ideas";
import { addDaysKey } from "./srs";
import { todayKey } from "./tracker";
import { pluralRu } from "./words";

export const VIEW_TYPE_IDEAS = "obsorg-ideas";

export interface IdeasData {
	/** Missing link → day it may be suggested again. */
	snooze: Record<string, string>;
	/** Missing links never to suggest. */
	never: string[];
	/** Day the daily question was last asked. */
	asked: string;
}

export class IdeasManager {
	data: IdeasData = { snooze: {}, never: [], asked: "" };
	private cache = new Map<string, { mtime: number; text: string }>();
	private listeners = new Set<() => void>();

	constructor(private plugin: FolderHubPlugin) {}

	load(raw: unknown) {
		const d = (raw ?? {}) as Partial<IdeasData>;
		this.data = { snooze: { ...(d.snooze ?? {}) }, never: [...(d.never ?? [])], asked: d.asked ?? "" };
	}

	toJSON(): IdeasData {
		return this.data;
	}

	onChange(fn: () => void): () => void {
		this.listeners.add(fn);
		return () => this.listeners.delete(fn);
	}

	private changed() {
		for (const fn of this.listeners) fn();
	}

	/** Every note with its text and links (texts cached by modification time). Unreadable files are skipped. */
	async notes(): Promise<NoteInfo[]> {
		const app = this.plugin.app;
		const resolved = app.metadataCache.resolvedLinks ?? {};
		const back = new Map<string, number>();
		for (const [src, links] of Object.entries(resolved)) for (const t of Object.keys(links ?? {})) if (t !== src) back.set(t, (back.get(t) ?? 0) + 1);
		const files = app.vault.getMarkdownFiles();
		const alive = new Set(files.map((f) => f.path));
		const stale = files.filter((f) => this.cache.get(f.path)?.mtime !== f.stat.mtime);
		// Read in batches: fast, without thousands of reads at once.
		for (let i = 0; i < stale.length; i += 50) {
			await Promise.all(
				stale.slice(i, i + 50).map(async (f) => {
					try {
						this.cache.set(f.path, { mtime: f.stat.mtime, text: await app.vault.cachedRead(f) });
					} catch (e) {
						console.warn("ObsOrg: не удалось прочитать", f.path, e);
						this.cache.set(f.path, { mtime: f.stat.mtime, text: "" });
					}
				}),
			);
		}
		for (const k of [...this.cache.keys()]) if (!alive.has(k)) this.cache.delete(k);
		return files.map((f) => ({
			path: f.path,
			title: f.basename,
			folder: !f.parent || f.parent.path === "/" ? "" : f.parent.path,
			text: this.cache.get(f.path)?.text ?? "",
			mtime: f.stat.mtime,
			ctime: f.stat.ctime,
			links: new Set(Object.keys(resolved[f.path] ?? {}).filter((t) => t.endsWith(".md"))),
			backlinks: back.get(f.path) ?? 0,
		}));
	}

	/** Missing notes worth writing, without the snoozed and refused ones. */
	missing(notes: NoteInfo[]): MissingLink[] {
		const today = todayKey();
		const map = new Map(notes.map((n) => [n.path, n]));
		return rankMissing(this.plugin.app.metadataCache.unresolvedLinks ?? {}, map, Date.now()).filter(
			(m) => !this.data.never.includes(m.link) && !((this.data.snooze[m.link] ?? "") > today),
		);
	}

	async snooze(link: string) {
		this.data.snooze[link] = addDaysKey(todayKey(), 1);
		await this.plugin.persist();
		this.changed();
	}

	async refuse(link: string) {
		if (!this.data.never.includes(link)) this.data.never.push(link);
		delete this.data.snooze[link];
		await this.plugin.persist();
		this.changed();
	}

	/** Creates the missing note with a draft and opens it. */
	async create(link: string, sources: string[] = [], folderHint = ""): Promise<TFile | null> {
		const app = this.plugin.app;
		const name = link.split("/").pop()!.replace(/[\\:*?"<>|#^[\]]/g, " ").trim();
		if (!name) return null;
		let folder = link.includes("/") ? link.slice(0, link.lastIndexOf("/")) : folderHint;
		if (!folder && !link.includes("/")) folder = app.fileManager.getNewFileParent(sources[0] ?? "").path;
		folder = folder === "/" ? "" : folder;
		const path = normalizePath(folder ? `${folder}/${name}.md` : `${name}.md`);
		const existing = app.vault.getAbstractFileByPath(path);
		if (existing instanceof TFile) {
			await app.workspace.getLeaf(false).openFile(existing);
			return existing;
		}
		if (folder && !(app.vault.getAbstractFileByPath(folder) instanceof TFolder)) await app.vault.createFolder(folder).catch(() => undefined);
		// Siblings' usual headings and what the linking notes say.
		const parent = app.vault.getAbstractFileByPath(folder || "/");
		const siblings = parent instanceof TFolder ? parent.children.filter((c): c is TFile => c instanceof TFile && c.extension === "md" && !this.plugin.isIndexNote(c)).slice(0, 30) : [];
		const skel = skeleton(await Promise.all(siblings.map((f) => app.vault.cachedRead(f))));
		const mentions: { from: string; lines: string[] }[] = [];
		for (const src of sources.slice(0, 6)) {
			const f = app.vault.getAbstractFileByPath(src);
			if (f instanceof TFile) mentions.push({ from: f.basename, lines: mentionLines(await app.vault.cachedRead(f), link) });
		}
		const file = await app.vault.create(path, draftNote(link, skel, mentions));
		delete this.data.snooze[link];
		await this.plugin.persist();
		await app.workspace.getLeaf(false).openFile(file);
		new Notice(`Создана заметка «${name}»${skel.length ? " с разделами, как у соседних" : ""}.`);
		this.changed();
		return file;
	}

	/** Turns one mention into a link in its note. */
	async link(m: Mention): Promise<boolean> {
		const f = this.plugin.app.vault.getAbstractFileByPath(m.source);
		if (!(f instanceof TFile)) return false;
		let ok = false;
		await this.plugin.app.vault.process(f, (text) => {
			const next = linkMention(text, m);
			ok = next !== null;
			return next ?? text;
		});
		if (!ok) new Notice("Заметка изменилась — обновите список.");
		this.changed();
		return ok;
	}

	/** Once a day: "write this note today?" for the most wanted missing note. */
	async askToday() {
		const p = this.plugin;
		const today = todayKey();
		if (!p.settings.ideasDaily || this.data.asked === today) return;
		let top: MissingLink | undefined;
		try {
			top = this.missing(await this.notes())[0];
		} catch (e) {
			console.error("ObsOrg: вопрос дня", e);
			return;
		}
		if (!top) return;
		this.data.asked = today;
		await p.persist();
		const frag = createFragment((f) => {
			const box = f.createDiv({ cls: "fh-idea-notice" });
			box.createDiv({ text: `💡 Написать сегодня «${top.link}»?` });
			box.createDiv({ cls: "fh-idea-notice-sub", text: `На неё ссылаются ${top.sources.length} ${pluralRu(top.sources.length, ["заметка", "заметки", "заметок"])}, а её самой нет.` });
			const row = box.createDiv({ cls: "fh-idea-notice-row" });
			const yes = row.createEl("button", { cls: "mod-cta", text: "Создать" });
			const later = row.createEl("button", { text: "Завтра" });
			const no = row.createEl("button", { text: "Не предлагать" });
			yes.addEventListener("click", () => {
				notice.hide();
				void this.create(top.link, top.sources, top.folder);
			});
			later.addEventListener("click", () => {
				notice.hide();
				void this.snooze(top.link);
			});
			no.addEventListener("click", () => {
				notice.hide();
				void this.refuse(top.link);
			});
		});
		const notice = new Notice(frag, 60_000);
	}
}

// ------------------------------------------------------------------ view

export class IdeasView extends ItemView {
	private unsub: (() => void) | null = null;
	private busy = false;
	private again = false;
	private rendered = false;

	constructor(leaf: WorkspaceLeaf, private plugin: FolderHubPlugin) {
		super(leaf);
	}

	getViewType() {
		return VIEW_TYPE_IDEAS;
	}
	getDisplayText() {
		return "Идеи";
	}
	getIcon() {
		return "lightbulb";
	}

	async onOpen() {
		this.contentEl.empty();
		this.contentEl.addClass("fh-cal");
		this.contentEl.addClass("fh-ideas");
		this.contentEl.createDiv({ cls: "fh-card fh-muted", text: `Помощник ObsOrg ${this.plugin.manifest?.version ?? ""}: ищу идеи…` });
		try {
			this.unsub = this.plugin.ideas.onChange(() => void this.render());
			await this.render();
		} catch (e) {
			console.error("ObsOrg: Помощник", e);
			new Notice(`ObsOrg: Помощник не открылся — ${(e as Error)?.message ?? e}`, 15000);
		}
	}

	async onClose() {
		this.unsub?.();
		this.contentEl.empty();
	}

	async render() {
		if (this.busy) {
			this.again = true;
			return;
		}
		this.busy = true;
		try {
			if (!this.rendered) {
				this.contentEl.empty();
				this.contentEl.createDiv({ cls: "fh-card fh-muted", text: `Помощник ObsOrg ${this.plugin.manifest?.version ?? ""}: ищу идеи в ${this.app.vault.getMarkdownFiles().length} заметках…` });
			}
			await this.draw();
		} catch (e) {
			console.error("ObsOrg: Помощник", e);
			this.contentEl.empty();
			const card = this.contentEl.createDiv({ cls: "fh-card fh-ideas-error" });
			card.createDiv({ cls: "fh-title", text: "Помощник не смог посчитать идеи" });
			card.createDiv({ cls: "fh-muted", text: String((e as Error)?.stack ?? e).slice(0, 600) });
			card.createEl("button", { text: "Ещё раз" }).addEventListener("click", () => void this.render());
		} finally {
			this.busy = false;
		}
		if (this.again) {
			this.again = false;
			void this.render();
		}
	}

	private openNote(path: string) {
		const f = this.app.vault.getAbstractFileByPath(path);
		if (f instanceof TFile) void this.app.workspace.getLeaf(false).openFile(f);
	}

	/** Runs one section; if it fails, the rest of the view still shows (with a note about the failed part). */
	private section(root: HTMLElement, name: string, fn: () => void) {
		try {
			fn();
		} catch (e) {
			console.error(`ObsOrg: Помощник, раздел «${name}»`, e);
			const card = root.createDiv({ cls: "fh-card fh-ideas-error" });
			card.createDiv({ cls: "fh-muted", text: `Раздел «${name}» не удалось посчитать: ${(e as Error)?.message ?? e}` });
		}
	}

	private async draw() {
		const p = this.plugin;
		const ideas = p.ideas;
		const notes = await ideas.notes();
		const byPath = new Map(notes.map((n) => [n.path, n]));
		const name = (path: string) => byPath.get(path)?.title ?? path.split("/").pop()!.replace(/\.md$/, "");
		const root = this.contentEl;
		const scroll = root.scrollTop;
		root.empty();
		root.toggleClass("fh-no-anim", !p.settings.animations || p.motionReduced());
		root.toggleClass("is-live", this.rendered);
		this.rendered = true;

		const head = root.createDiv({ cls: "fh-card fh-ideas-hero" });
		const t = head.createDiv({ cls: "fh-title fh-study-title" });
		setIcon(t.createSpan({ cls: "fh-ideas-bulb" }), "lightbulb");
		t.createSpan({ text: "Идеи на сегодня" });
		const refresh = t.createEl("button", { cls: "clickable-icon fh-ideas-refresh", attr: { "aria-label": "Обновить" } });
		setIcon(refresh, "refresh-cw");
		refresh.addEventListener("click", () => void this.render());

		// ---- write today? (the most wanted missing notes)
		this.section(root, "Идеи на сегодня", () => {
			const missing = ideas.missing(notes);
			if (missing.length) {
				head.createDiv({ cls: "fh-muted", text: "Заметки, на которые уже есть ссылки, но самих их нет. Написать сегодня?" });
				for (const m of missing.slice(0, 3)) this.missingCard(head, m, name);
			} else {
				head.createDiv({ cls: "fh-muted", text: "Все ссылки ведут на существующие заметки." });
			}
			if (missing.length > 3) {
				const card = root.createDiv({ cls: "fh-card" });
				const det = card.createEl("details");
				det.createEl("summary", { cls: "fh-title", text: `Ещё несуществующие ссылки · ${missing.length - 3}` });
				for (const m of missing.slice(3, 80)) {
					const row = det.createDiv({ cls: "fh-study-note" });
					row.createSpan({ cls: "fh-study-note-name", text: m.link });
					row.createSpan({ cls: "fh-study-note-when", text: `${m.sources.length} ${pluralRu(m.sources.length, ["ссылка", "ссылки", "ссылок"])}` });
					const b = row.createEl("button", { cls: "fh-study-mod-go", text: "Создать" });
					b.addEventListener("click", (e) => {
						e.stopPropagation();
						void ideas.create(m.link, m.sources, m.folder);
					});
					row.addEventListener("click", () => this.openNote(m.sources[0]));
					setTooltip(row, `Ссылаются: ${m.sources.map(name).join(", ")}`);
				}
			}
		});

		// ---- topics without a note
		this.section(root, "Темы без своей заметки", () => {
			const tps = topics(notes, notes.map((n) => n.title)).slice(0, 12);
			if (tps.length) {
				const card = root.createDiv({ cls: "fh-card" });
				card.createDiv({ cls: "fh-title", text: "Темы без своей заметки" });
				card.createDiv({ cls: "fh-muted", text: "Эти термины выделены в нескольких заметках. Нажмите, чтобы создать заметку о термине." });
				const chips = card.createDiv({ cls: "fh-ideas-chips" });
				for (const tp of tps) {
					const c = chips.createEl("button", { cls: "fh-ideas-chip" });
					c.createSpan({ text: tp.term });
					c.createSpan({ cls: "fh-ideas-chip-n", text: String(tp.notes.length) });
					setTooltip(c, `Встречается в: ${tp.notes.map(name).join(", ")}`);
					c.addEventListener("click", () => void ideas.create(tp.term, tp.notes, ""));
				}
			}
		});

		// ---- links to add
		this.section(root, "Связать", () => {
			const ments = unlinkedMentions(notes, 40);
			const pairs = hiddenPairs(notes, 6);
			if (ments.length || pairs.length) {
				const card = root.createDiv({ cls: "fh-card" });
				card.createDiv({ cls: "fh-title", text: "Связать" });
				if (ments.length) card.createDiv({ cls: "fh-muted", text: "Название другой заметки написано в тексте без ссылки:" });
				for (const m of ments.slice(0, 8)) {
					const row = card.createDiv({ cls: "fh-ideas-row" });
					const txt = row.createDiv({ cls: "fh-ideas-row-text" });
					txt.createSpan({ cls: "fh-ideas-strong", text: name(m.source) });
					txt.createSpan({ text: " упоминает " });
					txt.createSpan({ cls: "fh-ideas-strong", text: `«${m.found}»` });
					txt.createSpan({ cls: "fh-muted", text: ` → [[${m.title}]]` });
					const b = row.createEl("button", { cls: "fh-study-mod-go", text: "Связать" });
					b.addEventListener("click", () => void ideas.link(m));
					txt.addEventListener("click", () => this.openNote(m.source));
				}
				if (pairs.length) card.createDiv({ cls: "fh-muted fh-ideas-sub", text: "Не связаны, но у них общие соседи — может, между ними есть связь?" });
				for (const pr of pairs) {
					const row = card.createDiv({ cls: "fh-ideas-row" });
					const txt = row.createDiv({ cls: "fh-ideas-row-text" });
					const a = txt.createSpan({ cls: "fh-ideas-strong fh-ideas-link", text: name(pr.a) });
					txt.createSpan({ text: " и " });
					const b = txt.createSpan({ cls: "fh-ideas-strong fh-ideas-link", text: name(pr.b) });
					txt.createSpan({ cls: "fh-muted", text: ` · общие: ${pr.common.slice(0, 3).map(name).join(", ")}` });
					a.addEventListener("click", () => this.openNote(pr.a));
					b.addEventListener("click", () => this.openNote(pr.b));
				}
			}
		});

		// ---- finish
		this.section(root, "Дописать", () => {
			const thin = thinNotes(notes, 8);
			if (thin.length) {
				const card = root.createDiv({ cls: "fh-card" });
				card.createDiv({ cls: "fh-title", text: "Дописать" });
				for (const th of thin) {
					const row = card.createDiv({ cls: "fh-study-note" });
					setIcon(row.createSpan({ cls: "fh-ideas-ico" }), "pencil");
					row.createSpan({ cls: "fh-study-note-name", text: name(th.path) });
					row.createSpan({ cls: "fh-study-note-when", text: th.reason });
					row.addEventListener("click", () => this.openNote(th.path));
				}
			}
		});

		// ---- come back to
		this.section(root, "Вернуться", () => {
			const old = staleNotes(notes, Date.now(), 5);
			const day = onThisDay(notes, new Date());
			if (old.length || day.length) {
				const card = root.createDiv({ cls: "fh-card" });
				card.createDiv({ cls: "fh-title", text: "Вернуться" });
				for (const d of day) {
					const row = card.createDiv({ cls: "fh-study-note" });
					setIcon(row.createSpan({ cls: "fh-ideas-ico" }), "calendar-clock");
					row.createSpan({ cls: "fh-study-note-name", text: d.note.title });
					row.createSpan({ cls: "fh-study-note-when", text: `написана ${d.ago}` });
					row.addEventListener("click", () => this.openNote(d.note.path));
				}
				for (const n of old) {
					const row = card.createDiv({ cls: "fh-study-note" });
					setIcon(row.createSpan({ cls: "fh-ideas-ico" }), "hourglass");
					row.createSpan({ cls: "fh-study-note-name", text: n.title });
					const months = Math.floor((Date.now() - n.mtime) / (30 * 86400000));
					row.createSpan({ cls: "fh-study-note-when", text: `не открывали ${months} мес., ссылаются ${n.backlinks}` });
					row.addEventListener("click", () => this.openNote(n.path));
				}
			}
		});
		root.scrollTop = scroll;
	}

	private missingCard(parent: HTMLElement, m: MissingLink, name: (p: string) => string) {
		const ideas = this.plugin.ideas;
		const card = parent.createDiv({ cls: "fh-ideas-missing" });
		const top = card.createDiv({ cls: "fh-ideas-missing-top" });
		top.createSpan({ cls: "fh-ideas-missing-name", text: m.link });
		top.createSpan({ cls: "fh-muted", text: `ссылаются ${m.sources.length}${m.folder ? ` · в папку «${m.folder}»` : ""}` });
		const from = card.createDiv({ cls: "fh-ideas-missing-from" });
		m.sources.slice(0, 4).forEach((s, i) => {
			if (i) from.createSpan({ text: ", " });
			const a = from.createSpan({ cls: "fh-ideas-link", text: name(s) });
			a.addEventListener("click", () => this.openNote(s));
		});
		if (m.sources.length > 4) from.createSpan({ text: ` и ещё ${m.sources.length - 4}` });
		const row = card.createDiv({ cls: "fh-ideas-missing-row" });
		const yes = row.createEl("button", { cls: "mod-cta", text: "Создать сегодня" });
		yes.addEventListener("click", () => void ideas.create(m.link, m.sources, m.folder));
		row.createEl("button", { text: "Завтра" }).addEventListener("click", () => void ideas.snooze(m.link));
		row.createEl("button", { text: "Не предлагать" }).addEventListener("click", () => void ideas.refuse(m.link));
	}
}
