// Flash cards made from a note's own text, no AI: the note already says what
// matters, the cards only hide it.
//
//   вопрос :: ответ                      → question / answer
//   **Термин** — определение             → "Что такое «Термин»?"
//   …текст с **важным** или ==словом==…  → the sentence with a blank
//   ## Заголовок + текст под ним         → "Что ты помнишь про «Заголовок»?"
//   nothing of the above                 → "О чём заметка «Название»?"

export type CardKind = "qa" | "def" | "cloze" | "head" | "note";

export interface Card {
	/** Stable while the card's question stays the same. */
	id: string;
	kind: CardKind;
	/** Markdown. */
	q: string;
	a: string;
	/** Line in the note where the card comes from (0-based, body without frontmatter counts from the file start). */
	line: number;
}

/** The blank shown in cloze cards. */
export const BLANK = "［ … ］";

const MAX_CLOZE_PER_LINE = 3;
const MAX_ANSWER_LINES = 25;

/** Short stable hash (FNV-1a, base 36). */
export function hash(s: string): string {
	let h = 0x811c9dc5;
	for (let i = 0; i < s.length; i++) {
		h ^= s.charCodeAt(i);
		h = Math.imul(h, 0x01000193);
	}
	return (h >>> 0).toString(36);
}

const LIST = /^\s*(?:[-*+]|\d+[.)])\s+(?:\[[ xX]\]\s+)?/;
const words = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;
const plain = (s: string) =>
	s
		.replace(/\*\*([^*]+)\*\*/g, "$1")
		.replace(/==([^=]+)==/g, "$1")
		.replace(/__([^_]+)__/g, "$1")
		.trim();

/**
 * Lines of the note that can become cards: frontmatter, code blocks,
 * %% comments %% (the folder-hub list lives in one) and HTML comments are
 * blanked, so line numbers stay true.
 */
function bodyLines(md: string): string[] {
	const lines = md.replace(/\r\n?/g, "\n").split("\n");
	let i = 0;
	if (lines[0]?.trim() === "---") {
		for (i = 1; i < lines.length && lines[i].trim() !== "---"; i++) lines[i] = "";
		if (i < lines.length) lines[i] = "";
		lines[0] = "";
	}
	let fence: string | null = null;
	let comment = false;
	let html = false;
	for (let k = 0; k < lines.length; k++) {
		let l = lines[k];
		const f = /^\s*(```+|~~~+)/.exec(l);
		if (fence) {
			if (f && f[1][0] === fence[0] && f[1].length >= fence.length) fence = null;
			lines[k] = "";
			continue;
		}
		if (f) {
			fence = f[1];
			lines[k] = "";
			continue;
		}
		// %% … %% may open and close on the same line or span lines.
		let out = "";
		let rest = l;
		while (rest) {
			if (comment) {
				const e = rest.indexOf("%%");
				if (e < 0) {
					rest = "";
					break;
				}
				comment = false;
				rest = rest.slice(e + 2);
			} else if (html) {
				const e = rest.indexOf("-->");
				if (e < 0) {
					rest = "";
					break;
				}
				html = false;
				rest = rest.slice(e + 3);
			} else {
				const a = rest.indexOf("%%");
				const b = rest.indexOf("<!--");
				if (a < 0 && b < 0) {
					out += rest;
					break;
				}
				if (a >= 0 && (b < 0 || a < b)) {
					out += rest.slice(0, a);
					comment = true;
					rest = rest.slice(a + 2);
				} else {
					out += rest.slice(0, b);
					html = true;
					rest = rest.slice(b + 4);
				}
			}
		}
		l = out;
		lines[k] = l;
	}
	return lines;
}

/** `вопрос :: ответ` (spaces around `::`, so Dataview's `поле:: значение` stays out). */
const QA = /^(.*\S)\s+::\s+(\S.*)$/;
/** `**Термин** — определение`, `Термин — определение`, `**Термин**: определение`. */
const DEF_DASH = /^(\*\*|__)?([^*_=—–]{1,60}?)\1?\s+[—–-]\s+(\S.{2,})$/;
const DEF_COLON = /^(\*\*|__)([^*_]{1,60}?)\1\s*:\s+(\S.{2,})$/;
/** `- Термин: определение` in a list (a capitalised short term, a definition of 2+ words). */
const DEF_LIST = /^([A-ZА-ЯЁ][^*_=:]{0,40}?)\s*:\s+(\S+\s+\S.*)$/;
/** Bold or highlighted spans. */
const MARK = /\*\*([^*\n]+?)\*\*|__([^_\n]+?)__|==([^=\n]+?)==/g;

/** Links: `[[note]]`, `[[note|alias]]`, `![[embed]]`, `[text](url)`. */
const LINKS = /!?\[\[[^\]]*\]\]|!?\[[^\]]*\]\([^)]*\)/g;

/**
 * True for a table of contents: almost every line is just a link (a folder's
 * main file lists its notes like that). Nothing there to remember.
 */
export function isLinkList(lines: string[]): boolean {
	let content = 0;
	let links = 0;
	for (const raw of lines) {
		const t = raw.trim();
		if (!t || /^#{1,6}\s/.test(t) || /^(---|\*\*\*|___)$/.test(t)) continue;
		content++;
		if (!t.match(LINKS)) continue;
		// What's left without the list marker, the links and numbering/punctuation.
		const rest = t.replace(LIST, "").replace(LINKS, "").replace(/[\d.,;:()\-–—•*_|\s]/g, "");
		if (rest.length <= 3) links++;
	}
	return content >= 3 && links >= content * 0.7;
}

/** Cards for one note. `title` is the note's name (for the fallback card). */
export function makeCards(md: string, title: string): Card[] {
	const lines = bodyLines(md);
	if (isLinkList(lines)) return [];
	const cards: Card[] = [];
	const seen = new Set<string>();
	const add = (kind: CardKind, q: string, a: string, line: number) => {
		const id = hash(`${kind}|${q}`);
		if (seen.has(id)) return;
		seen.add(id);
		cards.push({ id, kind, q, a, line });
	};

	// Sections by heading: a heading card only where the section has no other cards.
	interface Section {
		title: string;
		level: number;
		line: number;
		body: string[];
		cards: number;
	}
	const sections: Section[] = [];
	let cur: Section | null = null;

	for (let i = 0; i < lines.length; i++) {
		const raw = lines[i];
		const h = /^(#{1,6})\s+(.+?)\s*#*\s*$/.exec(raw);
		if (h) {
			cur = { title: plain(h[2]), level: h[1].length, line: i, body: [], cards: 0 };
			sections.push(cur);
			continue;
		}
		if (cur) cur.body.push(raw);
		const text = raw.replace(LIST, "").trim();
		if (!text || /^>\s*\[!/.test(text)) continue;
		const before = cards.length;

		const qa = QA.exec(text);
		if (qa) {
			add("qa", qa[1].trim(), qa[2].trim(), i);
		} else {
			const dl = LIST.test(raw) ? DEF_LIST.exec(text) : null;
			const d = DEF_COLON.exec(text) ?? DEF_DASH.exec(text) ?? (dl ? ([dl[0], "", dl[1], dl[2]] as unknown as RegExpExecArray) : null);
			const term = d ? plain(d[2]) : "";
			// A definition: short term (bold, or a list item / line starting with a capital).
			if (d && term && words(term) <= 5 && !/[.!?,;:]$/.test(term) && (d[1] || LIST.test(raw) || /^[A-ZА-ЯЁ]/.test(term))) {
				add("def", `Что такое «${term}»?`, d[3].trim(), i);
			} else {
				// Cloze: hide each marked span in turn.
				const marks = [...text.matchAll(MARK)].filter((m) => words(m[1] ?? m[2] ?? m[3]) <= 8).slice(0, MAX_CLOZE_PER_LINE);
				if (marks.length && words(plain(text)) >= 3) {
					for (const m of marks) {
						const answer = (m[1] ?? m[2] ?? m[3]).trim();
						const at = m.index ?? 0;
						const q = plain(text.slice(0, at)) + (at > 0 ? " " : "") + BLANK + " " + plain(text.slice(at + m[0].length));
						add("cloze", q.replace(/\s+/g, " ").replace(/ ([,.;:!?])/g, "$1").trim(), answer, i);
					}
				}
			}
		}
		if (cur && cards.length > before) cur.cards += cards.length - before;
	}

	// Heading cards: sections whose own text (sub-sections have their own
	// cards) has no other cards.
	for (const sec of sections) {
		const text = trimBlank(sec.body);
		if (sec.cards > 0 || plain(text.join(" ")).length < 15) continue;
		add("head", `Что ты помнишь про «${sec.title}»?`, clip(text), sec.line);
	}

	if (!cards.length) {
		const text = trimBlank(lines);
		if (plain(text.join(" ")).length >= 20) add("note", `О чём заметка «${title}»? Вспомни главное.`, clip(text), 0);
	}
	return cards;
}

function trimBlank(lines: string[]): string[] {
	let a = 0;
	let b = lines.length;
	while (a < b && !lines[a].trim()) a++;
	while (b > a && !lines[b - 1].trim()) b--;
	return lines.slice(a, b);
}

function clip(lines: string[]): string {
	const out = lines.slice(0, MAX_ANSWER_LINES).join("\n");
	return lines.length > MAX_ANSWER_LINES ? `${out}\n\n…` : out;
}

/**
 * The cards for one review of a note: cards answered wrong last time first,
 * then a window that moves with every review, so the whole note comes round.
 */
export function pickCards(cards: Card[], max: number, turn: number, weak: (id: string) => boolean): Card[] {
	if (cards.length <= max) return cards;
	const w = cards.filter((c) => weak(c.id));
	const rest = cards.filter((c) => !weak(c.id));
	const out = w.slice(0, max);
	const start = rest.length ? (turn * max) % rest.length : 0;
	for (let i = 0; out.length < max && i < rest.length; i++) out.push(rest[(start + i) % rest.length]);
	// Back in note order, so it reads top to bottom.
	return out.sort((a, b) => a.line - b.line);
}
