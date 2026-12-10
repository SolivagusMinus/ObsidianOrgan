// The helper's algorithms (no AI): what to write next, what to link, what to
// finish, and how much of a note you recalled from memory. Pure functions over
// plain data, so they can be tested without Obsidian.

import { Card, makeCards } from "./cards";
import { isStop, keyStems, sameStem, stem, tokens } from "./stem";

export interface NoteInfo {
	path: string;
	title: string;
	folder: string;
	text: string;
	mtime: number;
	ctime: number;
	/** Paths this note links to (existing notes). */
	links: Set<string>;
	/** How many notes link here. */
	backlinks: number;
}

const DAY = 86400000;
/** A term made of words (not a formula, symbol or markup leftover). */
const wordy = (s: string) => /\p{L}{2,}/u.test(s) && !/[\\$^{}_<>|]/.test(s);
const dateLike = (s: string) => /^\d{4}-\d{2}-\d{2}/.test(s) || /^\d+$/.test(s);

/** Text with frontmatter, code, comments and [[links]] blanked out (same length, so offsets hold). */
export function maskText(text: string, keepLinks = false): string {
	const blank = (m: string) => m.replace(/[^\n]/g, " ");
	let t = text.replace(/^---\r?\n[\s\S]*?\r?\n---(\r?\n|$)/, blank);
	t = t.replace(/```[\s\S]*?```/g, blank).replace(/`[^`\n]*`/g, blank);
	t = t.replace(/%%[\s\S]*?%%/g, blank).replace(/<!--[\s\S]*?-->/g, blank);
	// Math: $$…$$ blocks and $…$ inline ($\rightarrow$ is an arrow, not a word).
	t = t.replace(/\$\$[\s\S]*?\$\$/g, blank).replace(/\$(?!\s)(?:\\.|[^$\n\\])+?(?<!\s)\$(?!\d)/g, blank);
	if (!keepLinks) t = t.replace(/!?\[\[[^\]\n]*\]\]/g, blank).replace(/\[[^\]\n]*\]\([^)\n]*\)/g, blank);
	return t;
}

const words = (text: string) => (maskText(text, true).match(/[\p{L}\p{N}]+/gu) ?? []).length;

// ------------------------------------------------------------ missing notes

export interface MissingLink {
	/** The link text as written, without alias or heading ("Митоз", "Биология/Мейоз"). */
	link: string;
	/** Notes that link to it, the most recent first. */
	sources: string[];
	count: number;
	score: number;
	/** The folder most of the linking notes are in ("" = vault root / Obsidian's default). */
	folder: string;
}

const ATTACHMENT = /\.(png|jpe?g|gif|svg|webp|bmp|pdf|mp3|mp4|webm|ogg|wav|m4a|mov|canvas|excalidraw|base)$/i;

/**
 * Links to notes that don't exist yet, the most wanted first: linked from
 * more notes, more often, and from notes you touched lately.
 */
export function rankMissing(unresolved: Record<string, Record<string, number>>, notes: Map<string, NoteInfo>, now: number): MissingLink[] {
	const map = new Map<string, { sources: Set<string>; count: number; recent: number }>();
	for (const [src, links] of Object.entries(unresolved)) {
		for (const [raw, n] of Object.entries(links)) {
			const link = raw.replace(/\.md$/i, "").trim();
			if (!link || ATTACHMENT.test(link) || dateLike(link.split("/").pop() ?? "")) continue;
			let e = map.get(link);
			if (!e) map.set(link, (e = { sources: new Set(), count: 0, recent: 0 }));
			e.sources.add(src);
			e.count += n;
			e.recent = Math.max(e.recent, notes.get(src)?.mtime ?? 0);
		}
	}
	const out: MissingLink[] = [];
	for (const [link, e] of map) {
		const sources = [...e.sources].sort((a, b) => (notes.get(b)?.mtime ?? 0) - (notes.get(a)?.mtime ?? 0));
		const age = (now - e.recent) / DAY;
		const score = e.sources.size * 3 + Math.min(e.count, 10) + (age < 3 ? 4 : age < 14 ? 2 : 0);
		// Daily notes link to everything: their folder says nothing about where the topic belongs.
		const topical = sources.filter((s) => !dateLike((s.split("/").pop() ?? "").replace(/\.md$/i, "")));
		out.push({ link, sources, count: e.count, score, folder: commonFolder(topical.map((s) => notes.get(s)?.folder ?? parentOf(s))) });
	}
	return out.sort((a, b) => b.score - a.score || a.link.localeCompare(b.link));
}

const parentOf = (path: string) => (path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "");

/** The folder at least half of the paths share. */
function commonFolder(folders: string[]): string {
	if (!folders.length) return "";
	const counts = new Map<string, number>();
	for (const f of folders) counts.set(f, (counts.get(f) ?? 0) + 1);
	const [best, n] = [...counts].sort((a, b) => b[1] - a[1])[0];
	return n * 2 >= folders.length ? best : "";
}

/** Lines of `text` that link to `link`, cleaned up for a quote. */
export function mentionLines(text: string, link: string, max = 2): string[] {
	const esc = link.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
	const re = new RegExp(`\\[\\[${esc}(?:[#|][^\\]]*)?\\]\\]`, "i");
	const out: string[] = [];
	for (const line of maskText(text, true).split("\n")) {
		if (!re.test(line)) continue;
		const clean = line.replace(/^\s*(?:[-*+]|\d+[.)]|#+|>)\s*/, "").trim();
		if (clean) out.push(clean.length > 220 ? clean.slice(0, 217) + "…" : clean);
		if (out.length >= max) break;
	}
	return out;
}

/** Headings most notes of a folder share (in their usual order): a skeleton for a new note there. */
export function skeleton(siblings: string[]): string[] {
	if (siblings.length < 2) return [];
	const seen = new Map<string, { n: number; pos: number; level: number; text: string }>();
	for (const text of siblings) {
		const heads = [...maskText(text).matchAll(/^(#{2,4})\s+(.+?)\s*#*$/gm)];
		const mine = new Set<string>();
		heads.forEach((h, i) => {
			const key = h[2].toLowerCase().trim();
			if (mine.has(key) || dateLike(key)) return;
			mine.add(key);
			const e = seen.get(key) ?? { n: 0, pos: 0, level: h[1].length, text: h[2].trim() };
			e.n++;
			e.pos += i / Math.max(1, heads.length - 1);
			seen.set(key, e);
		});
	}
	const need = Math.max(2, Math.ceil(siblings.length * 0.4));
	return [...seen.values()]
		.filter((e) => e.n >= need)
		.sort((a, b) => a.pos / a.n - b.pos / b.n)
		.slice(0, 8)
		.map((e) => `${"#".repeat(e.level)} ${e.text}`);
}

/** The new note's text: the folder's usual headings and what other notes already say about it. */
export function draftNote(link: string, skel: string[], mentions: { from: string; lines: string[] }[]): string {
	const parts: string[] = [];
	if (skel.length) parts.push(skel.map((h) => `${h}\n\n`).join(""));
	const quoted = mentions.filter((m) => m.lines.length);
	if (quoted.length) {
		parts.push("## Упоминания\n");
		for (const m of quoted.slice(0, 6)) for (const l of m.lines) parts.push(`- из [[${m.from}]]: ${l}`);
		parts.push("");
	}
	void link;
	return parts.join("\n").replace(/\n{3,}/g, "\n\n").trimStart();
}

// ------------------------------------------------------------ topics without notes

export interface Topic {
	term: string;
	notes: string[];
}

/** Bold/highlighted terms and defined terms used in 2+ notes that have no note of their own. */
export function topics(notes: NoteInfo[], titles: string[]): Topic[] {
	const titleStems = titles.map((t) => keyStems(t).join(" "));
	const map = new Map<string, { term: string; notes: Set<string>; forms: Map<string, number> }>();
	const DEF = /^\s*(?:[-*+]\s+)?\*\*([^*\n]{2,40})\*\*\s*[—–:-]/gm;
	const MARK = /\*\*([^*\n]{2,40}?)\*\*|==([^=\n]{2,40}?)==/g;
	for (const n of notes) {
		const text = maskText(n.text);
		const found = new Set<string>();
		for (const m of [...text.matchAll(DEF), ...text.matchAll(MARK)]) {
			const term = (m[1] ?? m[2] ?? "").trim().replace(/[.,;:!?]+$/, "");
			const ws = term.split(/\s+/);
			if (ws.length > 4 || term.length < 3 || !wordy(term) || dateLike(term) || ws.every((w) => isStop(w))) continue;
			const key = keyStems(term).join(" ");
			if (!key || found.has(key)) continue;
			found.add(key);
			let e = map.get(key);
			if (!e) map.set(key, (e = { term, notes: new Set(), forms: new Map() }));
			e.notes.add(n.path);
			e.forms.set(term, (e.forms.get(term) ?? 0) + 1);
		}
	}
	const out: Topic[] = [];
	for (const [key, e] of map) {
		if (e.notes.size < 2) continue;
		if (titleStems.some((t) => t === key || (key.split(" ").length === 1 && t.split(" ").length === 1 && sameStem(t, key)))) continue;
		// The most common spelling, capitalised like a title.
		const form = [...e.forms].sort((a, b) => b[1] - a[1])[0][0];
		out.push({ term: form[0].toUpperCase() + form.slice(1), notes: [...e.notes] });
	}
	return out.sort((a, b) => b.notes.length - a.notes.length || a.term.localeCompare(b.term));
}

// ------------------------------------------------------------ links

export interface Mention {
	source: string;
	target: string;
	title: string;
	/** Offsets in the source text and the words found there. */
	start: number;
	end: number;
	found: string;
}

/**
 * Titles of other notes written in the text without a link ("…при митозе…"
 * → [[Митоз]]). Word forms count; a note that already links there is skipped.
 */
export function unlinkedMentions(notes: NoteInfo[], max = 50): Mention[] {
	interface T {
		path: string;
		title: string;
		stems: string[];
	}
	const byFirst = new Map<string, T[]>();
	for (const n of notes) {
		if (dateLike(n.title)) continue;
		const ts = tokens(n.title);
		const stems = ts.map((t) => t.stem);
		// Too short or too common to mean this note.
		if (!stems.length || ts.length > 5 || (ts.length === 1 && (ts[0].word.length < 4 || isStop(ts[0].word)))) continue;
		const key = stems[0].slice(0, 4);
		const list = byFirst.get(key) ?? [];
		list.push({ path: n.path, title: n.title, stems });
		byFirst.set(key, list);
	}
	const out: Mention[] = [];
	for (const n of notes) {
		const text = maskText(n.text);
		const ts = tokens(text);
		const done = new Set<string>();
		for (let i = 0; i < ts.length; i++) {
			const cands = byFirst.get(ts[i].stem.slice(0, 4));
			if (!cands) continue;
			for (const c of cands) {
				if (c.path === n.path || done.has(c.path) || n.links.has(c.path)) continue;
				if (i + c.stems.length > ts.length) continue;
				let ok = true;
				for (let k = 0; k < c.stems.length && ok; k++) ok = sameStem(ts[i + k].stem, c.stems[k]);
				if (!ok) continue;
				// Words must be next to each other (no line break inside a multi-word title).
				const start = ts[i].start;
				const end = ts[i + c.stems.length - 1].end;
				if (n.text.slice(start, end).includes("\n")) continue;
				done.add(c.path);
				out.push({ source: n.path, target: c.path, title: c.title, start, end, found: n.text.slice(start, end) });
				if (out.length >= max) return out;
			}
		}
	}
	return out;
}

/** The source text with one mention turned into a link (null if the text moved meanwhile). */
export function linkMention(text: string, m: Mention): string | null {
	if (text.slice(m.start, m.end) !== m.found) return null;
	const link = m.found.toLowerCase() === m.title.toLowerCase() ? `[[${m.title}]]` : `[[${m.title}|${m.found}]]`;
	return text.slice(0, m.start) + link + text.slice(m.end);
}

export interface Pair {
	a: string;
	b: string;
	/** Notes both link to (or that link to both). */
	common: string[];
	score: number;
}

/**
 * Notes that aren't linked but share neighbours — a connection you may not
 * have written down yet (common neighbours weighted like Adamic–Adar:
 * a shared rare neighbour says more than a shared hub).
 */
export function hiddenPairs(notes: NoteInfo[], max = 8): Pair[] {
	const nb = new Map<string, Set<string>>();
	const add = (a: string, b: string) => {
		if (a === b) return;
		(nb.get(a) ?? nb.set(a, new Set()).get(a)!).add(b);
	};
	const known = new Set(notes.map((n) => n.path));
	for (const n of notes) for (const l of n.links) if (known.has(l)) {
		add(n.path, l);
		add(l, n.path);
	}
	const pairs = new Map<string, Pair>();
	for (const [mid, set] of nb) {
		if (set.size < 2 || set.size > 60) continue;
		const w = 1 / Math.log(set.size + 1);
		const list = [...set];
		for (let i = 0; i < list.length; i++)
			for (let j = i + 1; j < list.length; j++) {
				const [a, b] = list[i] < list[j] ? [list[i], list[j]] : [list[j], list[i]];
				if (nb.get(a)?.has(b)) continue;
				const key = a + "\n" + b;
				const p = pairs.get(key) ?? { a, b, common: [], score: 0 };
				p.common.push(mid);
				p.score += w;
				pairs.set(key, p);
			}
	}
	return [...pairs.values()]
		.filter((p) => p.common.length >= 2)
		.sort((x, y) => y.score - x.score)
		.slice(0, max);
}

// ------------------------------------------------------------ finishing

export interface Thin {
	path: string;
	reason: string;
	score: number;
}

/** Notes asking to be finished: short but linked a lot, empty headings, TODO marks. */
export function thinNotes(notes: NoteInfo[], max = 8): Thin[] {
	const out: Thin[] = [];
	for (const n of notes) {
		if (dateLike(n.title)) continue;
		const text = maskText(n.text, true);
		const w = words(n.text);
		const reasons: string[] = [];
		let score = 0;
		if (w < 40 && n.backlinks >= 2) {
			reasons.push(`всего ${w} сл., а ссылаются ${n.backlinks}`);
			score += n.backlinks * 2;
		}
		const heads = [...text.matchAll(/^(#{1,6})\s+(.+)$/gm)];
		let empty = 0;
		heads.forEach((h, i) => {
			const from = (h.index ?? 0) + h[0].length;
			const next = heads.slice(i + 1).find((x) => x[1].length <= h[1].length);
			const body = text.slice(from, next?.index ?? text.length).replace(/^#{1,6}\s.*$/gm, "");
			if (!body.trim()) empty++;
		});
		if (empty) {
			reasons.push(`пустых разделов: ${empty}`);
			score += empty * 2;
		}
		const todo = (text.match(/\b(?:TODO|FIXME)\b|дописать|доделать|\?\?\?|- \[ \]/gi) ?? []).length;
		if (todo) {
			reasons.push(`отметок «дописать»: ${todo}`);
			score += todo;
		}
		if (reasons.length) out.push({ path: n.path, reason: reasons.join(", "), score });
	}
	return out.sort((a, b) => b.score - a.score).slice(0, max);
}

/** Notes many others rely on that haven't been touched for months. */
export function staleNotes(notes: NoteInfo[], now: number, max = 5): NoteInfo[] {
	return notes
		.filter((n) => !dateLike(n.title) && n.backlinks >= 2 && now - n.mtime > 120 * DAY)
		.sort((a, b) => b.backlinks - a.backlinks || a.mtime - b.mtime)
		.slice(0, max);
}

/** Notes created on this day a month, half a year or years ago. */
export function onThisDay(notes: NoteInfo[], now: Date): { note: NoteInfo; ago: string }[] {
	const out: { note: NoteInfo; ago: string }[] = [];
	for (const n of notes) {
		const c = new Date(n.ctime);
		if (c.getDate() !== now.getDate()) continue;
		const months = (now.getFullYear() - c.getFullYear()) * 12 + now.getMonth() - c.getMonth();
		if (months === 1) out.push({ note: n, ago: "месяц назад" });
		else if (months === 6) out.push({ note: n, ago: "полгода назад" });
		else if (months > 0 && months % 12 === 0) out.push({ note: n, ago: months === 12 ? "год назад" : `${months / 12} ${[2, 3, 4].includes(months / 12) ? "года" : "лет"} назад` });
	}
	return out.slice(0, 5);
}

// ------------------------------------------------------------ recall from memory

export interface RecallResult {
	covered: string[];
	missed: string[];
	/** 0..1 */
	score: number;
	grade: 0 | 1 | 2 | 3;
}

/** Stems for recall: meaningful words and numbers ("46" matters in an answer). */
const recallStems = (s: string) =>
	tokens(s)
		.filter((t) => /\d/.test(t.word) || (t.word.length > 2 && !isStop(t.word)))
		.map((t) => t.stem);

/** What you should be able to recall: marked terms, card answers, the gist of definitions and sections, rarer long words. */
export function keyTerms(text: string, title: string, cards: Card[] = makeCards(text, title), max = 20): string[] {
	const terms: string[] = [];
	const seen: string[] = [];
	const titleStems = recallStems(title);
	const push = (t: string) => {
		if (terms.length >= max) return;
		const clean = t.replace(/[*=_`[\]]/g, "").trim().replace(/[.,;:!?]+$/, "");
		if (!clean || !(wordy(clean) || /^\d+(?:[.,]\d+)?$/.test(clean)) || clean.split(/\s+/).length > 5) return;
		const st = recallStems(clean);
		const key = st.join(" ");
		if (!key || seen.includes(key)) return;
		// The note's own name isn't something to recall.
		if (st.length === titleStems.length && st.every((x, i) => sameStem(x, titleStems[i]))) return;
		seen.push(key);
		terms.push(clean);
	};
	const body = maskText(text, true);
	// Meaningful words of a piece of text, longest first (they carry the meaning).
	const gist = (s: string, n: number) =>
		tokens(maskText(s, true))
			.filter((t) => t.word.length >= 5 && !isStop(t.word) && !/\d/.test(t.word))
			.sort((a, b) => b.word.length - a.word.length)
			.slice(0, n)
			.forEach((t) => push(t.word.toLowerCase()));
	// 1. What the note marks as important.
	for (const m of body.matchAll(/\*\*([^*\n]{2,40}?)\*\*|==([^=\n]{2,40}?)==/g)) push(m[1] ?? m[2]);
	for (const m of body.matchAll(/\[\[[^\]|#]+(?:#[^\]|]*)?\|([^\]]+)\]\]|\[\[([^\]|#]+)\]\]/g)) push(m[1] ?? m[2]);
	// 2. Cards: answers, and the gist of definitions and sections.
	for (const c of cards) {
		const t = /«(.+)»/.exec(c.q)?.[1];
		if (c.kind === "def" && t) {
			push(t);
			gist(c.a, 2);
		} else if (c.kind === "cloze" || c.kind === "qa") push(c.a);
		else if (c.kind === "head" || c.kind === "note") gist(c.a, 3);
	}
	// 3. Words the note repeats, then rarer long words in order.
	const freq = new Map<string, { n: number; form: string }>();
	for (const tk of tokens(body)) {
		if (tk.word.length < 5 || isStop(tk.word) || /\d/.test(tk.word)) continue;
		const e = freq.get(tk.stem) ?? { n: 0, form: tk.word.toLowerCase() };
		e.n++;
		freq.set(tk.stem, e);
	}
	for (const [, e] of [...freq].filter(([, e]) => e.n >= 2).sort((a, b) => b[1].n - a[1].n)) push(e.form);
	if (terms.length < 8) for (const [, e] of [...freq].filter(([, e]) => e.form.length >= 7)) push(e.form);
	return terms;
}

/** Compares what you wrote from memory with the note's key terms. */
export function recallCheck(terms: string[], typed: string): RecallResult {
	const mine = recallStems(typed);
	const has = (s: string) => mine.some((m) => sameStem(m, s));
	const covered: string[] = [];
	const missed: string[] = [];
	for (const t of terms) {
		const st = recallStems(t);
		const hit = st.length ? st.filter(has).length / st.length : 0;
		(hit >= 0.6 ? covered : missed).push(t);
	}
	const score = terms.length ? covered.length / terms.length : mine.length ? 1 : 0;
	const grade = score >= 0.85 ? 3 : score >= 0.6 ? 2 : score >= 0.35 ? 1 : 0;
	return { covered, missed, score, grade };
}

void stem;
