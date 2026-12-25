import { test } from "node:test";
import assert from "node:assert/strict";
import {
	BLOCK_END,
	BLOCK_START,
	Item,
	RenderOptions,
	applyBlock,
	extractBlockBody,
	extractLinkpaths,
	fillNoteTemplate,
	mergePreserving,
	renderItems,
	sortItems,
} from "../src/render";

import { FIREWORK_FRAMES, H, OWL_COLS, OWL_ROWS, SceneKind, W, WriteState, autoScene, fireworkFrame, motivation, owlFrame, owlMotivation, progressOf, sceneFrame } from "../src/ascii";
import { parseScene, sameTemplate } from "../src/ascii-view";
import { idleDays } from "../src/words";
const item = (name: string, extra: Partial<Item> = {}): Item => ({
	linktext: name,
	name,
	ext: "md",
	path: `Menu/${name}.md`,
	ctime: 0,
	mtime: 0,
	isSubIndex: false,
	...extra,
});

const opts = (o: Partial<RenderOptions> = {}): RenderOptions => ({
	layout: "list",
	columns: 3,
	tableHeaders: "Файлы",
	itemTemplate: "- {{link}}",
	formatDate: (ms) => new Date(ms).toISOString().slice(0, 10),
	...o,
});

test("list layout renders a column of wikilinks", () => {
	assert.deepEqual(renderItems([item("Суп"), item("Салат")], opts()), ["- [[Суп]]", "- [[Салат]]"]);
});

test("numbered and custom layouts", () => {
	assert.deepEqual(renderItems([item("A"), item("B")], opts({ layout: "numbered" })), [
		"1. [[A]]",
		"2. [[B]]",
	]);
	assert.deepEqual(
		renderItems([item("A", { ctime: 0 })], opts({ layout: "custom", itemTemplate: "- [ ] {{link}} ({{ctime}}) {{x}}" })),
		["- [ ] [[A]] (1970-01-01) {{x}}"],
	);
});

test("table layout fills column by column", () => {
	const lines = renderItems(["A", "B", "C", "D", "E"].map((n) => item(n)), opts({ layout: "table", columns: 2 }));
	assert.deepEqual(lines, [
		"| Файлы |   |",
		"| --- | --- |",
		"| [[A]] | [[D]] |",
		"| [[B]] | [[E]] |",
		"| [[C]] |   |",
	]);
});

test("sorting: subfolders first, natural name order", () => {
	const sorted = sortItems(
		[item("File 10"), item("File 2"), item("Sub", { isSubIndex: true })],
		"name",
		"asc",
		true,
	);
	assert.deepEqual(sorted.map((i) => i.name), ["Sub", "File 2", "File 10"]);
});

test("applyBlock appends when missing and replaces in place when present", () => {
	const first = applyBlock("---\ntags: [x]\n---\n\nМоё описание", ["- [[A]]"]);
	assert.equal(first, `---\ntags: [x]\n---\n\nМоё описание\n\n${BLOCK_START}\n- [[A]]\n${BLOCK_END}\n`);

	const edited = first + "\nТекст после списка";
	const second = applyBlock(edited, ["- [[A]]", "- [[B]]"]);
	assert.ok(second.startsWith("---\ntags: [x]\n---\n\nМоё описание\n\n"));
	assert.ok(second.endsWith("\nТекст после списка"));
	assert.deepEqual(extractBlockBody(second), ["- [[A]]", "- [[B]]"]);
});

test("empty block round-trips", () => {
	const c = applyBlock("", []);
	assert.deepEqual(extractBlockBody(c), []);
	assert.equal(applyBlock(c, []), c);
});

test("extractLinkpaths handles aliases, headings and embeds", () => {
	assert.deepEqual(extractLinkpaths("- [[A|Алиас]] и [[B#Раздел]] и ![[img.png]]"), ["A", "B", "img.png"]);
});

test("mergePreserving keeps user edits, drops removed, appends new", () => {
	const existing = [
		"### Горячее",
		"- [[Суп]] — любимый",
		"- [[Удалённый]]",
		"",
		"просто заметка",
		"- [[Салат]]",
	];
	const items = [item("Салат"), item("Суп"), item("Новый")];
	const resolve = (lp: string) => (["Суп", "Салат", "Новый"].includes(lp) ? `Menu/${lp}.md` : null);
	const merged = mergePreserving(existing, items, resolve, opts());
	assert.deepEqual(merged, [
		"### Горячее",
		"- [[Суп]] — любимый",
		"",
		"просто заметка",
		"- [[Салат]]",
		"- [[Новый]]",
	]);
});

test("mergePreserving drops links to files moved out of the folder", () => {
	const resolve = (lp: string) => `Elsewhere/${lp}.md`;
	assert.deepEqual(mergePreserving(["- [[Moved]]"], [], resolve, opts()), []);
});

test("fillNoteTemplate substitutes vars and drops empty tag line", () => {
	const tpl = "---\ntags:\n  - {{tag}}\n---\n# {{folder}}\n{{list}}\n";
	assert.equal(fillNoteTemplate(tpl, { folder: "Меню", tag: "folder-index", date: "d" }, "B"), "---\ntags:\n  - folder-index\n---\n# Меню\nB\n");
	assert.equal(fillNoteTemplate(tpl, { folder: "Меню", tag: "", date: "d" }, "B"), "---\ntags:\n---\n# Меню\nB\n");
	assert.equal(fillNoteTemplate("Intro", { folder: "M", tag: "", date: "d" }, "B"), "Intro\n\nB\n");
});

// ---------------------------------------------------------------- words
import { addDays, computeStreak, countWords, heatLevel, pluralRu } from "../src/words";

test("countWords ignores frontmatter and comments, handles Cyrillic and CJK", () => {
	assert.equal(countWords("---\ntags: [a, b]\n---\nПривет, мир! Это тест."), 4);
	assert.equal(countWords("one %%hidden words here%% two"), 2);
	assert.equal(countWords("[[Суп]] и [[План статьи|план]] — don't stop"), 7);
	assert.equal(countWords("日本語 text"), 4);
	assert.equal(countWords(""), 0);
});

test("streak counts back from today or yesterday", () => {
	const s = { "2026-11-21": { added: 600, removed: 0 }, "2026-11-22": { added: 500, removed: 0 }, "2026-11-23": { added: 501, removed: 0 }, "2026-11-24": { added: 10, removed: 0 } };
	assert.equal(computeStreak(s, "2026-11-24", 500), 3); // today not done yet → from yesterday
	assert.equal(computeStreak(s, "2026-11-24", 0), 4); // no goal → any words
	assert.equal(computeStreak(s, "2026-11-26", 500), 0);
	assert.equal(addDays("2026-12-31", 1), "2027-01-01");
	assert.equal(addDays("2026-03-01", -1), "2026-02-28");
});

test("heat levels and Russian plurals", () => {
	assert.deepEqual([0, 50, 200, 300, 500, 900].map((w) => heatLevel(w, 500)), [0, 1, 2, 3, 4, 4]);
	const f: [string, string, string] = ["слово", "слова", "слов"];
	assert.deepEqual([1, 2, 5, 11, 21, 22, 112].map((n) => pluralRu(n, f)), ["слово", "слова", "слов", "слов", "слово", "слова", "слов"]);
});

// ---------------------------------------------------------------- skill tree
import { TreeNode, branchAngles, layoutSkillTree } from "../src/skilltree";

const node = (name: string, children: TreeNode[] = [], files = 0): TreeNode => ({
	id: `${name}/${name}.md`,
	name,
	children,
	files: Array.from({ length: files }, (_, i) => `${name}/f${i}.md`),
});
const opts3 = { style: "radial" as const, step: 300, spreadDeg: 110, pinFiles: false, directions: {} };

test("branches point in different directions, deeper levels further out", () => {
	const roots = [node("A", [node("A1"), node("A2")]), node("B", [node("B1")]), node("C")];
	const pos = layoutSkillTree(roots, opts3);
	const ang = (id: string) => Math.atan2(pos.get(id)!.y, pos.get(id)!.x);
	const dist = (id: string) => Math.hypot(pos.get(id)!.x, pos.get(id)!.y);
	assert.ok(Math.abs(dist("A/A.md") - 300) < 1e-6);
	assert.ok(Math.abs(dist("A1/A1.md") - 600) < 1e-6);
	// children stay inside their branch: A's kids closer in angle to A than to B or C
	const d = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
	for (const kid of ["A1/A1.md", "A2/A2.md"]) {
		assert.ok(d(ang(kid), ang("A/A.md")) < d(ang(kid), ang("B/B.md")));
		assert.ok(d(ang(kid), ang("A/A.md")) < d(ang(kid), ang("C/C.md")));
	}
	// branch centres are at least 60° apart
	const c = [ang("A/A.md"), ang("B/B.md"), ang("C/C.md")];
	for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) assert.ok(d(c[i], c[j]) > Math.PI / 3);
});

test("direction overrides are respected, auto branches take the largest gap", () => {
	const a = branchAngles([node("Меню"), node("Учёба")], { Меню: -90 });
	assert.ok(Math.abs(a[0] - (3 * Math.PI) / 2) < 1e-9); // -90° normalised = up
	assert.ok(Math.abs(a[1] - Math.PI / 2) < 1e-9); // opposite side = down
});

test("up style grows upward, files fan when pinned", () => {
	const roots = [node("A", [node("A1", [], 3)]), node("B")];
	const pos = layoutSkillTree(roots, { ...opts3, style: "up", pinFiles: true });
	assert.ok(pos.get("A1/A1.md")!.y < pos.get("A/A.md")!.y, "child above parent");
	assert.ok(pos.has("A1/f0.md") && pos.has("A1/f2.md"));
	assert.ok(pos.get("A1/f1.md")!.y < pos.get("A1/A1.md")!.y, "files above their node");
});

// ---------------------------------------------------------------- levels
import { LEVEL_FENCE, branchXp, levelFromXp, stripLevelFence, xpForLevel } from "../src/levels";

test("level thresholds grow and progress is inside the level", () => {
	assert.deepEqual([1, 2, 3, 4, 5].map(xpForLevel), [200, 600, 1200, 2000, 3000]);
	assert.equal(levelFromXp(0).level, 0);
	assert.equal(levelFromXp(199).level, 0);
	assert.equal(levelFromXp(200).level, 1);
	assert.equal(levelFromXp(1999).level, 3);
	const l = levelFromXp(1600);
	assert.equal(l.level, 3);
	assert.equal(l.progress, 0.5);
	assert.equal(branchXp(1000, 4), 1100);
	for (let xp = 0; xp < 50000; xp += 137) {
		const i = levelFromXp(xp);
		assert.ok(i.floor <= xp && xp < i.next && i.progress >= 0 && i.progress < 1);
	}
});

test("level fence is stripped wherever it is, other lines kept", () => {
	const body = ["- [[A]]", ...LEVEL_FENCE, "text", ...LEVEL_FENCE];
	assert.deepEqual(stripLevelFence([...LEVEL_FENCE, ...body]), ["- [[A]]", "text"]);
	assert.deepEqual(stripLevelFence(["```", "```folder-hub-level"]), ["```", "```folder-hub-level"]);
});

// ---------------------------------------------------------------- modules
import { convexHull, moduleOutline, moduleRadius, resampleClosed, smoothClosed } from "../src/module-shapes";

const inside = (poly: { x: number; y: number }[], p: { x: number; y: number }) => {
	let c = false;
	for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
		const a = poly[i], b = poly[j];
		if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) c = !c;
	}
	return c;
};

test("convex hull of a square with an inner point", () => {
	const h = convexHull([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }, { x: 5, y: 5 }]);
	assert.equal(h.length, 4);
});

test("module outline encloses every member with padding, both shapes", () => {
	const pts = [{ x: 0, y: 0 }, { x: 300, y: 40 }, { x: 120, y: 260 }, { x: -80, y: 150 }, { x: 60, y: 90 }];
	for (const shape of ["cloud", "circle"] as const) {
		const o = moduleOutline(pts, shape, 30, 50);
		for (const p of pts) {
			assert.ok(inside(o, p), `${shape}: member inside`);
			for (const d of [{ x: 25, y: 0 }, { x: -25, y: 0 }, { x: 0, y: 25 }, { x: 0, y: -25 }]) {
				assert.ok(inside(o, { x: p.x + d.x, y: p.y + d.y }), `${shape}: padding around member`);
			}
		}
		const smooth = smoothClosed(o, 6);
		assert.ok(smooth.length >= o.length * 5);
	}
	assert.ok(moduleOutline([], "cloud", 30, 50).length === 0);
	assert.ok(moduleOutline([{ x: 5, y: 5 }], "cloud", 30, 50).length >= 3, "single note still gets a barrier");
});

test("barrier grows with the number of notes", () => {
	assert.ok(moduleRadius(1) < moduleRadius(10) && moduleRadius(10) < moduleRadius(100));
	assert.ok(moduleRadius(50, 2) > moduleRadius(50, 1));
});

test("resampleClosed spaces points evenly around the outline", () => {
	const square = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }];
	const pts = resampleClosed(square, 10, 3);
	assert.equal(pts.length, 40);
	for (let i = 1; i < pts.length; i++) {
		const d = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
		assert.ok(d > 7 && d <= 10.01, `step ${d}`);
	}
});

// ---------------------------------------------------------------- choosing a main file
import { removeBlock } from "../src/render";

test("removeBlock strips the managed list and keeps the user's text", () => {
	const note = `---\ntags: [x]\n---\n\nМоё описание\n\n${BLOCK_START}\n\`\`\`folder-hub-level\n\`\`\`\n- [[A]]\n${BLOCK_END}\n\nТекст после`;
	assert.equal(removeBlock(note), "---\ntags: [x]\n---\n\nМоё описание\n\nТекст после");
	assert.equal(removeBlock(`${BLOCK_START}\n- [[A]]\n${BLOCK_END}\n`), "");
	assert.equal(removeBlock("без блока"), "без блока");
});

import { polarRadii, elasticOut } from "../src/module-shapes";

test("polar radii of a square and a circle", () => {
	const sq = [{ x: -10, y: -10 }, { x: 10, y: -10 }, { x: 10, y: 10 }, { x: -10, y: 10 }];
	const r = polarRadii(sq, { x: 0, y: 0 }, 8);
	assert.ok(Math.abs(r[0] - 10) < 1e-6, "straight up hits the top edge");
	assert.ok(Math.abs(r[1] - Math.SQRT2 * 10) < 1e-6, "diagonal hits the corner");
	assert.equal(elasticOut(0), 0);
	assert.equal(elasticOut(1), 1);
	assert.ok(Math.max(...[0.2, 0.3, 0.4].map(elasticOut)) > 1, "overshoots like a bubble");
});

import { separateCircles } from "../src/module-shapes";

test("modules are pushed apart: no overlaps, touching allowed, centre of mass kept", () => {
	const cs = [
		{ x: 0, y: 0, r: 200 },
		{ x: 50, y: 30, r: 150 },
		{ x: -40, y: 80, r: 90 },
		{ x: 0, y: 0, r: 60 }, // exactly on top of the first one
	];
	const mass = (a: typeof cs) => a.reduce((s, c) => [s[0] + c.x * (c.r * c.r + 1), s[1] + c.y * (c.r * c.r + 1)], [0, 0]);
	const before = mass(cs);
	separateCircles(cs, 10);
	for (let i = 0; i < cs.length; i++)
		for (let j = i + 1; j < cs.length; j++) {
			const d = Math.hypot(cs[i].x - cs[j].x, cs[i].y - cs[j].y);
			assert.ok(d >= cs[i].r + cs[j].r + 10 - 0.5, `pair ${i}-${j}: ${d.toFixed(1)}`);
		}
	const after = mass(cs);
	assert.ok(Math.abs(before[0] - after[0]) < 1 && Math.abs(before[1] - after[1]) < 1);
	// already apart → untouched
	const far = [{ x: 0, y: 0, r: 10 }, { x: 100, y: 0, r: 10 }];
	separateCircles(far, 5);
	assert.deepEqual(far.map((c) => c.x), [0, 100]);
});

import { slimeClamp } from "../src/module-shapes";

test("slime contact: touching barriers meet at a flat shared edge", () => {
	// two equal circles of radius 100, centres 150 apart → they overlap by 50
	const a = { x: 0, y: 0 }, b = { x: 150, y: 0, R: 100 };
	// the ray towards the neighbour stops half-way (75), minus half the gap
	assert.ok(Math.abs(slimeClamp(a, 100, 0, 100, [b], 4) - 73) < 1e-9);
	// a ray at 30° stops on the same vertical line x = 75 (flat edge), shorter rays are untouched
	const r30 = slimeClamp(a, 100, Math.PI / 6, 100, [b], 0);
	assert.ok(Math.abs(r30 * Math.cos(Math.PI / 6) - 75) < 1e-6);
	assert.equal(slimeClamp(a, 100, Math.PI / 3, 100, [b], 0), 100); // 100·cos60° = 50 < 75
	// rays pointing away are untouched; far neighbours are ignored
	assert.equal(slimeClamp(a, 100, Math.PI, 100, [b], 4), 100);
	assert.equal(slimeClamp(a, 100, 0, 100, [{ x: 500, y: 0, R: 100 }], 4), 100);
	// the bigger module gets more room: the edge moves towards the smaller one
	assert.ok(slimeClamp(a, 140, 0, 140, [{ x: 150, y: 0, R: 60 }], 0) > 75);
});

// ---------------------------------------------------------------- bubbles (module physics)
import { Bubble, bubbleRadius, spiralSpot, stepBubbles } from "../src/module-sim";

const mkBubble = (id: string, x: number, n: number, unit = 60): Bubble => {
	const R = bubbleRadius(n, unit);
	return {
		id, x, y: 0, vx: 0, vy: 0, R, homeX: x, homeY: 0,
		notes: Array.from({ length: n }, (_, i) => ({ id: `${id}${i}`, ...((p) => ({ rx: p.x, ry: p.y }))(spiralSpot(i, n, R)), vx: 0, vy: 0, seed: i })),
	};
};

test("bubbles: notes never leave, bubbles never overlap or shrink", () => {
	// three bubbles started on top of each other, notes kicked outwards
	const bs = [mkBubble("a", 0, 40), mkBubble("b", 30, 4), mkBubble("c", -20, 12)];
	const radii = bs.map((b) => b.R);
	bs.forEach((b) => b.notes.forEach((p) => { p.vx = (p.rx || 1) * 50; p.vy = (p.ry || 1) * 50; }));
	for (let i = 0; i < 600; i++) stepBubbles(bs, 1 / 30, { unit: 60, gap: 10, float: 0.5, t: i / 30 });
	assert.deepEqual(bs.map((b) => b.R), radii, "sizes are fixed");
	for (let i = 0; i < bs.length; i++)
		for (let j = i + 1; j < bs.length; j++) {
			const d = Math.hypot(bs[i].x - bs[j].x, bs[i].y - bs[j].y);
			assert.ok(d >= bs[i].R + bs[j].R + 10 - 1, `bubbles ${i}/${j} apart: ${d.toFixed(0)}`);
		}
	for (const b of bs) for (const p of b.notes) assert.ok(Math.hypot(p.rx, p.ry) <= b.R, "note inside its bubble");
});

test("bubbles: without drift everything comes to rest", () => {
	const bs = [mkBubble("a", 0, 20), mkBubble("b", 500, 6)];
	let move = Infinity;
	for (let i = 0; i < 900; i++) move = stepBubbles(bs, 1 / 30, { unit: 60, gap: 10, float: 0, t: i / 30 });
	assert.ok(move < 0.05, `at rest (${move})`);
	assert.ok(bubbleRadius(100, 60) > bubbleRadius(4, 60));
});

// ---- module tree (sub-modules)
import { GraphModules, ModuleDef } from "../src/modules";

function modulesWith(defs: Partial<ModuleDef>[], paths: string[], tags: Record<string, string[]> = {}) {
	const files = paths.map((path) => ({ path, extension: "md" }));
	const list = defs.map((d, i) => ({ id: `m${i}`, name: `M${i}`, kind: "folder", value: "", color: "#000", colorNodes: false, line: "default", ...d })) as ModuleDef[];
	const plugin = {
		settings: { modules: list, moduleSize: 1 },
		app: {
			vault: { getFiles: () => files },
			metadataCache: { getFileCache: (f: { path: string }) => ({ tags: tags[f.path] ?? [] }), unresolvedLinks: {} },
		},
	};
	return { gm: new GraphModules(plugin as never), list };
}

test("sub-modules: a note belongs to the deepest module, the parent holds them all", () => {
	const { gm } = modulesWith(
		[
			{ id: "book", value: "Book" },
			{ id: "ch1", value: "Book/Ch1", parent: "book" },
			{ id: "ch2", value: "Book/Ch2", parent: "book" },
			{ id: "t21", value: "Book/Ch2/T1", parent: "ch2" },
		],
		["Book/Book.md", "Book/Ch1/a.md", "Book/Ch1/b.md", "Book/Ch2/c.md", "Book/Ch2/T1/d.md", "Other/x.md"],
	);
	const m = gm.members();
	assert.deepEqual([...m.get("book")!], ["Book/Book.md"]);
	assert.deepEqual([...m.get("ch1")!].sort(), ["Book/Ch1/a.md", "Book/Ch1/b.md"]);
	assert.deepEqual([...m.get("ch2")!], ["Book/Ch2/c.md"]);
	assert.deepEqual([...m.get("t21")!], ["Book/Ch2/T1/d.md"]);
	assert.equal(gm.allMembers("book").size, 5);
	assert.equal(gm.allMembers("ch2").size, 2);
	assert.equal(gm.depth("t21"), 2);
	assert.deepEqual(gm.children("book").map((c) => c.id), ["ch1", "ch2"]);
	assert.deepEqual(gm.descendants("book").map((c) => c.id).sort(), ["ch1", "ch2", "t21"]);
});

test("sub-modules: a tag sub-module only takes its parent's notes", () => {
	const { gm } = modulesWith(
		[
			{ id: "book", value: "Book" },
			{ id: "hard", kind: "tag", value: "hard", parent: "book" },
		],
		["Book/a.md", "Book/b.md", "Elsewhere/c.md"],
		{ "Book/a.md": ["#hard"], "Elsewhere/c.md": ["#hard"] },
	);
	const m = gm.members();
	assert.deepEqual([...m.get("hard")!], ["Book/a.md"]);
	assert.deepEqual([...m.get("book")!], ["Book/b.md"]);
});

test("sub-modules: loops are ignored, removing a parent lifts its children", () => {
	const { gm, list } = modulesWith(
		[
			{ id: "a", value: "A", parent: "b" },
			{ id: "b", value: "A/B", parent: "a" },
			{ id: "top", value: "T" },
			{ id: "mid", value: "T/M", parent: "top" },
			{ id: "low", value: "T/M/L", parent: "mid" },
		],
		["A/x.md", "A/B/y.md", "T/M/L/z.md"],
	);
	assert.equal(gm.parentOf("a"), undefined);
	assert.equal(gm.parentOf("b"), undefined);
	assert.deepEqual([...gm.members().get("b")!], ["A/B/y.md"]);
	gm.remove("mid");
	assert.equal(list.find((m) => m.id === "low")!.parent, "top");
	assert.deepEqual([...gm.allMembers("top")], ["T/M/L/z.md"]);
});

// ---- owner profile
import { VaultFacts, computeProfile, formatBytes, logScore, titleFor } from "../src/profile";
import { parseOptions } from "../src/profile-view";

const facts = (o: Partial<VaultFacts> = {}): VaultFacts => ({
	notes: 0, words: 0, links: 0, unresolved: 0, orphans: 0, organized: 0, rootNotes: 0, tags: 0, branches: 0,
	tasksOpen: 0, tasksDone: 0, attachments: 0, attachmentBytes: 0, notesCreated30: 0, notesCreatedToday: 0,
	today: 0, goal: 500, avg7: 0, activeDays30: 0, streak: 0, idleDays: Infinity, ...o,
});

test("profile: empty vault is all ones, calm, healthy", () => {
	const p = computeProfile(facts());
	assert.equal(p.attributes.length, 8);
	assert.equal(p.attributes.map((a) => a.letter).join(""), "ОБСИДИАН");
	assert.ok(p.attributes.every((a) => a.value === 1));
	assert.equal(p.level.level, 0);
	assert.equal(p.health, 100);
	assert.equal(p.energy, 0);
	assert.deepEqual(p.traits.map((t) => t.name), ["Новичок"]);
	assert.ok(p.moods.some((m) => m.name === "Скука"));
});

test("profile: attributes grow and cap at 10", () => {
	const big = computeProfile(facts({ notes: 2000, words: 500_000, links: 20_000, organized: 2000, notesCreated30: 200, activeDays30: 30, tags: 60, avg7: 3000, streak: 90 }));
	assert.ok(big.attributes.every((a) => a.value === 10), big.attributes.map((a) => a.value).join(","));
	assert.ok(logScore(1000, 200_000) > 1 && logScore(1000, 200_000) < logScore(50_000, 200_000));
	assert.equal(logScore(-5, 10), 1);
	assert.equal(titleFor(0), "Новичок");
	assert.equal(titleFor(12), "Архивариус");
});

test("profile: traits and moods follow the facts", () => {
	const p = computeProfile(facts({ notes: 100, words: 60_000, orphans: 40, links: 50, unresolved: 35, tasksOpen: 60, tasksDone: 5, today: 600, goal: 500, streak: 8, idleDays: 0, rootNotes: 20 }));
	const names = p.traits.map((t) => `${t.positive ? "+" : "-"}${t.name}`);
	assert.ok(names.includes("+Писатель") && names.includes("+Марафонец"));
	assert.ok(names.includes("-Беспорядочный") && names.includes("-Мечтатель") && names.includes("-Прокрастинатор"));
	const moods = p.moods.map((m) => m.name);
	assert.ok(moods.includes("В ударе") && moods.includes("Захламлено") && moods.includes("Перегруз"));
	assert.ok(!moods.includes("Скука"));
	assert.equal(p.energy, 100);
	assert.ok(p.health < 100 && p.health > 0);
});

test("profile: options in the block and byte formatting", () => {
	assert.deepEqual(parseOptions("имя: Аня\nтема: amber\nмусор"), { имя: "Аня", тема: "amber" });
	assert.equal(formatBytes(512), "512 Б");
	assert.equal(formatBytes(1536).replace(/\s/g, " "), "1,5 КБ");
});

// ------------------------------------------------------------ ASCII scenes

const ws = (o: Partial<WriteState> = {}): WriteState => ({ today: 0, goal: 500, streak: 0, idleDays: 0, hour: 14, ...o });
const sizeOk = (frame: string, w = W, h = H) => {
	const rows = frame.split("\n");
	assert.equal(rows.length, h);
	for (const r of rows) assert.equal([...r].length, w, JSON.stringify(r));
};

test("ascii: every frame of every scene has the same size", () => {
	const states = [ws(), ws({ today: 120 }), ws({ today: 499, typing: true }), ws({ today: 500 }), ws({ today: 2000, streak: 40 }), ws({ goal: 0, today: 3 }), ws({ streak: 9 })];
	for (const kind of ["owl", "plant", "fire"] as SceneKind[]) {
		const [w, h] = kind === "owl" ? [OWL_COLS, OWL_ROWS] : [W, H];
		for (const st of states) for (let t = 0; t < 40; t++) sizeOk(sceneFrame(kind, st, t), w, h);
	}
	for (let t = 0; t < FIREWORK_FRAMES; t++) {
		sizeOk(fireworkFrame(t));
		sizeOk(owlFrame(ws({ today: 500 }), t, t), OWL_COLS, OWL_ROWS);
	}
});

test("ascii: frames animate and are deterministic", () => {
	const st = ws({ today: 200, streak: 4 });
	for (const kind of ["owl", "plant", "fire"] as SceneKind[]) {
		const frames = new Set(Array.from({ length: 12 }, (_, t) => sceneFrame(kind, st, t)));
		assert.ok(frames.size > 1, `${kind} should move`);
		assert.equal(sceneFrame(kind, st, 7), sceneFrame(kind, st, 7));
	}
});

test("ascii: scenes reflect progress", () => {
	// The owl: the moon and the scroll change with progress; it dozes after days of silence.
	const ink = (f: string) => [...f].filter((c) => c !== " ").length;
	assert.notEqual(sceneFrame("owl", ws({ today: 0 }), 1), sceneFrame("owl", ws({ today: 250 }), 1));
	assert.ok(ink(sceneFrame("owl", ws({ today: 500 }), 1)) > ink(sceneFrame("owl", ws({ today: 50 }), 1)), "fuller moon at the goal");
	assert.notEqual(sceneFrame("owl", ws({ idleDays: 3 }), 2), sceneFrame("owl", ws({ today: 10 }), 2), "sleeping owl looks different");
	for (let s = 0; s < 6; s++) for (const st of [ws(), ws({ streak: 3 }), ws({ idleDays: 5 }), ws({ today: 100 }), ws({ today: 300 }), ws({ today: 600 }), ws({ today: 1200 }), ws({ goal: 0, today: 5 })]) {
		const line = owlMotivation(st, s);
		assert.ok(line.length > 10 && !/undefined|NaN/.test(line), line);
	}
	assert.match(sceneFrame("plant", ws({ today: 500 }), 0), /@/, "blooms at the goal");
	assert.doesNotMatch(sceneFrame("plant", ws({ today: 100 }), 0), /@/);
	// The fire grows with the streak.
	const flame = (streak: number) => sceneFrame("fire", ws({ today: 500, streak }), 3).split("\n").filter((r) => /[()^*{}]/.test(r)).length;
	assert.ok(flame(12) > flame(1));
	assert.equal(progressOf(ws({ today: 250 })), 0.5);
	assert.equal(progressOf(ws({ goal: 0, today: 1 })), 1);
});

test("ascii: auto picks a scene by how the day goes", () => {
	assert.equal(autoScene(ws()), "plant");
	assert.equal(autoScene(ws({ today: 10 })), "owl");
	assert.equal(autoScene(ws({ streak: 2 })), "owl");
	assert.equal(autoScene(ws({ today: 600, streak: 3 })), "fire");
	assert.equal(autoScene(ws({ today: 100, streak: 5 })), "owl");
});

test("ascii: motivational lines fit the situation", () => {
	assert.match(motivation(ws({ streak: 4 })), /4 дня/);
	assert.match(motivation(ws({ idleDays: 5 })), /5 дней|Давно/);
	assert.match(motivation(ws({ today: 200 }), 0), /300 слов/);
	assert.match(motivation(ws({ today: 450 }), 0), /50 слов/);
	assert.match(motivation(ws({ today: 1000 }), 0), /Двойная|вдвое/);
	assert.match(motivation(ws({ today: 501 }), 0), /Цель|501|Норма/);
	for (let seed = 0; seed < 6; seed++) assert.ok(motivation(ws({ hour: 8 }), seed).length > 5);
});

test("ascii: number changes don't re-type the line, new sentences do", () => {
	assert.ok(sameTemplate("Осталось 120 слов.", "Осталось 81 слово."));
	assert.ok(sameTemplate("Серия 4 дня сгорит", "Серия 11 дней сгорит"));
	assert.ok(sameTemplate("Ещё 1\u202f200 слов", "Ещё 900 слов"));
	assert.ok(!sameTemplate("Осталось 120 слов.", "Цель выполнена!"));
	assert.ok(!sameTemplate("словарь 5", "словарь"));
});

test("ascii: scene names and idle days", () => {
	assert.equal(parseScene("Костёр"), "fire");
	assert.equal(parseScene(" сова "), "owl");
	assert.equal(parseScene("plant"), "plant");
	assert.equal(parseScene("авто"), "auto");
	assert.equal(parseScene("дракон"), undefined);
	assert.equal(idleDays({}, "2026-03-10"), Infinity);
	assert.equal(idleDays({ "2026-03-10": { added: 5, removed: 0 } }, "2026-03-10"), 0);
	assert.equal(idleDays({ "2026-03-07": { added: 5, removed: 0 }, "2026-03-09": { added: 0, removed: 3 } }, "2026-03-10"), 3);
	// Across the end of March (DST in many zones).
	assert.equal(idleDays({ "2026-03-25": { added: 5, removed: 0 } }, "2026-04-02"), 8);
});

// -------------------------------------------------------------- resident

import * as SV from "../src/survivor";

const at = (d: number, h: number, m = 0) => new Date(2026, 2, d, h, m).getTime();
const W0: SV.WriteInfo = { today: 0, goal: 500, streak: 0 };

test("survivor: traits cost points and exclude their opposites", () => {
	assert.equal(SV.pointsLeft([]), SV.START_POINTS);
	assert.equal(SV.pointsLeft(["fast"]), SV.START_POINTS - 4);
	assert.equal(SV.pointsLeft(["fast", "glutton", "coffee"]), SV.START_POINTS - 4 + 3 + 2);
	assert.deepEqual(SV.toggleTrait(["fast"], "slow"), ["slow"]);
	assert.deepEqual(SV.toggleTrait(["lark", "neat"], "nightowl"), ["neat", "nightowl"]);
	assert.deepEqual(SV.toggleTrait(["neat"], "neat"), []);
	for (const t of SV.TRAITS) if (t.excl) assert.equal(SV.traitDef(t.excl)?.excl, t.id, `${t.id} ↔ ${t.excl}`);
});

test("survivor: skill levels", () => {
	assert.equal(SV.skillLevel(0), 0);
	assert.equal(SV.skillLevel(99), 0);
	assert.equal(SV.skillLevel(100), 1);
	assert.equal(SV.skillLevel(300), 2);
	assert.equal(SV.skillLevel(1e9), SV.MAX_SKILL);
	assert.ok(Math.abs(SV.skillProgress(200) - 0.5) < 1e-9);
});

test("survivor: hunger grows with time, words feed, the goal fills him up", () => {
	const s = SV.createSurvivor("Тест", [], false, at(2, 10));
	SV.advance(s, at(2, 22));
	assert.ok(s.needs.hunger > 50, `hunger ${s.needs.hunger}`);
	const before = s.needs.hunger;
	SV.eat(s, 250, 500, at(2, 22));
	assert.ok(Math.abs(before - s.needs.hunger - 40) < 1, "half the goal = 40 hunger");
	SV.eat(s, 2000, 500, at(2, 22, 5));
	assert.equal(s.needs.hunger, 0);
	assert.ok(s.needs.stuffed > 50, "extra words become fullness");
	assert.equal(s.eaten, 2250);
	assert.ok(s.xp.write > 100 && s.xp.write <= 225 * 1.0001, `xp ${s.xp.write}: 1 per 10 words, less when hungry`);
});

test("survivor: sleeps at night unless you write, the hours depend on traits", () => {
	const s = SV.createSurvivor("Тест", [], false, at(2, 20));
	SV.advance(s, at(3, 3));
	assert.ok(s.asleep, "asleep at 3 am");
	SV.eat(s, 50, 500, at(3, 3));
	assert.ok(!s.asleep, "writing wakes him");
	SV.advance(s, at(3, 3, 20));
	assert.ok(!s.asleep, "stays up while you write");
	SV.advance(s, at(3, 4, 30));
	assert.ok(s.asleep, "falls asleep half an hour after the last words");
	const lark = SV.createSurvivor("Ж", ["lark"], false, at(2, 18));
	SV.advance(lark, at(2, 23));
	assert.ok(lark.asleep);
	const owl = SV.createSurvivor("С", ["nightowl"], false, at(2, 18));
	SV.advance(owl, at(2, 23));
	assert.ok(!owl.asleep);
	SV.advance(owl, at(3, 9));
	assert.ok(owl.asleep);
});

test("survivor: catching up at once equals living minute by minute", () => {
	const a = SV.createSurvivor("А", ["glutton"], false, at(2, 9));
	const b = SV.createSurvivor("Б", ["glutton"], false, at(2, 9));
	SV.advance(a, at(4, 15));
	for (let t = at(2, 9); t <= at(4, 15); t += 7 * 60_000) SV.advance(b, t);
	SV.advance(b, at(4, 15));
	for (const k of Object.keys(a.needs) as (keyof SV.Needs)[]) assert.ok(Math.abs(a.needs[k] - b.needs[k]) < 1.5, `${k}: ${a.needs[k]} vs ${b.needs[k]}`);
});

test("survivor: hardcore dies after about a week of silence, normal mode hibernates and wakes up", () => {
	const h = SV.createSurvivor("Х", [], true, at(1, 12));
	SV.advance(h, at(1, 12) + 30 * 24 * SV.HOUR);
	assert.ok(h.dead, "dead after a month");
	const days = SV.daysAlive(h, 0);
	assert.ok(days >= 5 && days <= 10, `lived ${days} days`);
	assert.match(h.journal[0].text, /Умер от/);
	const before = h.needs.hunger;
	SV.eat(h, 500, 500, at(1, 12) + 31 * 24 * SV.HOUR);
	assert.equal(h.needs.hunger, before, "the dead don't eat");

	const n = SV.createSurvivor("Н", [], false, at(1, 12));
	SV.advance(n, at(1, 12) + 30 * 24 * SV.HOUR);
	assert.ok(!n.dead && n.hibernating);
	assert.equal(SV.poseOf(n, at(29, 12), SV.moodles(n, at(29, 12), W0)), "hibernate");
	SV.eat(n, 100, 500, at(1, 12) + 30 * 24 * SV.HOUR);
	assert.ok(!n.hibernating && n.needs.health >= 35);
	// Tough lives longer than fragile.
	const life = (traits: SV.TraitId[]) => {
		const s = SV.createSurvivor("Т", traits, true, at(1, 12));
		SV.advance(s, at(1, 12) + 40 * 24 * SV.HOUR);
		return s.dead!.at;
	};
	assert.ok(life(["tough"]) > life(["fragile"]));
});

test("survivor: moodles from the vault, the evening and coffee", () => {
	const s = SV.createSurvivor("Т", [], false, at(2, 10));
	s.env = { rootNotes: 12, unresolved: 0, tasksOpen: 35, orphans: 0, notes: 100 };
	const ids = (w = W0, t = at(2, 10)) => Object.fromEntries(SV.moodles(s, t, w).map((m) => [m.id, m.level]));
	assert.equal(ids().grime, 2);
	assert.equal(ids().stress, 2);
	s.traits = ["neat"];
	assert.equal(ids().grime, 3, "a neat freak minds the mess sooner");
	assert.equal(ids({ today: 0, goal: 500, streak: 5 }, at(2, 22)).anxiety, 3);
	assert.equal(ids({ today: 10, goal: 500, streak: 5 }, at(2, 22)).anxiety, undefined);
	s.traits = ["coffee"];
	s.coffeeDay = "";
	assert.equal(ids(W0, at(3, 10)).coffee, undefined);
	assert.equal(ids(W0, at(3, 14)).coffee, 2);
	SV.eat(s, 10, 500, at(3, 14));
	assert.equal(ids(W0, at(3, 14)).coffee, undefined);
	// Bad moodles come first.
	const list = SV.moodles(s, at(3, 14), W0);
	const firstGood = list.findIndex((m) => m.good);
	assert.ok(firstGood === -1 || list.slice(firstGood).every((m) => m.good));
});

test("survivor: vault scans give XP only for what changed", () => {
	const s = SV.createSurvivor("Т", [], false, at(2, 10));
	const env = { rootNotes: 10, unresolved: 0, tasksOpen: 0, orphans: 0, notes: 50 };
	SV.observe(s, env, { links: 100, organized: 40, rootNotes: 10, tags: 5 }, at(2, 10));
	assert.deepEqual(s.xp, { write: 0, link: 0, order: 0, explore: 0 }, "the first scan is a baseline");
	SV.observe(s, env, { links: 110, organized: 43, rootNotes: 8, tags: 6 }, at(2, 11));
	assert.ok(s.xp.link > 0 && s.xp.order > 0 && s.xp.explore > 0);
	const x = { ...s.xp };
	SV.observe(s, env, { links: 90, organized: 30, rootNotes: 20, tags: 2 }, at(2, 12));
	assert.deepEqual(s.xp, x, "losing things never costs XP");
	SV.noteCreated(s, at(2, 13));
	SV.noteCreated(s, at(2, 13));
	SV.noteCreated(s, at(2, 13));
	assert.ok(SV.moodles(s, at(2, 13), W0).some((m) => m.id === "inspired"));
});

test("survivor: room frames keep their size in every pose; saved state loads back", () => {
	const size = (f: string) => {
		const rows = f.split("\n");
		assert.equal(rows.length, SV.RH);
		for (const r of rows) assert.equal([...r].length, SV.RW, JSON.stringify(r));
	};
	const s = SV.createSurvivor("Очень-очень длинное имя жильца", ["coffee"], true, at(2, 10));
	s.env = { rootNotes: 60, unresolved: 120, tasksOpen: 5, orphans: 0, notes: 5000 };
	const w = { today: 300, goal: 500, streak: 3 };
	for (let t = 0; t < 30; t++) size(SV.roomFrame(s, at(2, 10), t, w));
	SV.eat(s, 100, 500, at(2, 12));
	for (let t = 0; t < 10; t++) size(SV.roomFrame(s, at(2, 12) + 1000, t, w));
	for (let t = 0; t < 10; t++) size(SV.roomFrame(s, at(3, 2), t, w));
	for (let t = 0; t < 10; t++) size(SV.roomFrame(s, at(2, 22), t, { today: 0, goal: 500, streak: 4 }));
	const back = SV.loadSurvivor(JSON.parse(JSON.stringify(s)));
	assert.deepEqual(back, s);
	SV.advance(s, at(2, 12) + 60 * 24 * SV.HOUR);
	assert.ok(s.dead);
	for (let t = 0; t < 10; t++) size(SV.roomFrame(s, at(30, 1), t, w));
	assert.equal(SV.loadSurvivor(null), null);
	assert.equal(SV.loadSurvivor({ name: 5 }), null);
	const partial = SV.loadSurvivor({ name: "Старый", born: at(1, 1), traits: ["fast", "дракон"] });
	assert.deepEqual(partial?.traits, ["fast"]);
	assert.equal(partial?.needs.health, 100);
});

// ------------------------------------------------------------- workouts
import * as WO from "../src/workout";
import { blockBars } from "../src/workout-view";
import * as CAMP from "../src/camp";
import * as COMP from "../src/companions";
import * as AV from "../src/ascii-view";

test("workouts: the user's format and the common ones", () => {
	const e = WO.parseWorkouts("- Отжимания: Заходов 3 по 15\n- Приседания: 4х20 · 40 кг\n- Подтягивания: 10+8+6\n* Жим лёжа: 3 подхода по 8 раз @60\n1. Бёрпи: 5x10");
	assert.deepEqual(
		e.map((x) => [x.key, x.sets, x.unit, x.weight]),
		[
			["отжимания", [15, 15, 15], "reps", undefined],
			["приседания", [20, 20, 20, 20], "reps", 40],
			["подтягивания", [10, 8, 6], "reps", undefined],
			["жим лежа", [8, 8, 8], "reps", 60],
			["берпи", [10, 10, 10, 10, 10], "reps", undefined],
		],
	);
});

test("workouts: units, sections and what is not a workout", () => {
	const note = [
		"---", "a: 1", "---",
		"Встреча: 15 минут с Петей",
		"Купить: 2 молока",
		"Пресс: 50",
		"- [ ] Подтягивания: 3 по 8",
		"## Тренировка",
		"- Планка: 3 по 60 сек",
		"- Бег: 5 км",
		"- Пресс: 25, 20, 15",
		"- [x] Скакалка: 1:30",
		"- Вис: 2 мин",
		"- Заметка: сегодня тяжело",
		"```", "- Код: 3x3", "```",
		"## Мысли",
		"Пресс: 40",
		"- Гантели: 3x12 #тренировка",
	].join("\n");
	const e = WO.parseWorkouts(note);
	assert.deepEqual(
		e.map((x) => [x.key, x.sets.reduce((a, b) => a + b, 0), x.unit]),
		[
			["планка", 180, "sec"],
			["бег", 5000, "m"],
			["пресс", 60, "reps"],
			["скакалка", 90, "sec"],
			["вис", 120, "sec"],
			["гантели", 36, "reps"],
		],
	);
	// A custom heading counts too.
	assert.equal(WO.parseWorkouts("### Утренняя зарядка\nПрисед: 30", "зарядка").length, 1);
	assert.equal(WO.parseWorkouts("### Утренняя зарядка\nПрисед: 30", "Тренировка").length, 0);
});

const W1 = (sets: number[], key = "отжимания", weight?: number): WO.WorkoutEntry => ({ name: key[0].toUpperCase() + key.slice(1), key, sets, unit: "reps", weight, line: 0 });

test("workouts: streak with rest days, idle, records", () => {
	const log: WO.WorkoutLog = {
		"2026-11-20": [W1([10, 10])],
		"2026-12-01": [W1([15, 15, 15])],
		"2026-12-03": [W1([20, 20])],
		"2026-12-06": [W1([25]), W1([30, 30], "приседания")],
	};
	let st = WO.workoutStats(log, "2026-12-06", 2);
	assert.equal(st.streak, 3);
	assert.equal(st.bestStreak, 3);
	assert.equal(st.days, 4);
	assert.equal(st.trainedToday, true);
	assert.deepEqual(st.records, ["Отжимания"]); // best set 25 > 20
	const push = st.exercises.find((x) => x.key === "отжимания")!;
	assert.equal(push.total, 20 + 45 + 40 + 25);
	assert.equal(push.bestDay.total, 45);
	assert.equal(push.weeks.length, WO.WEEKS);
	assert.equal(push.weeks[WO.WEEKS - 1], 45 + 40 + 25); // week of Mon 30 Nov
	assert.equal(push.weeks[WO.WEEKS - 3], 20);
	// No rest allowed: 12-01 → 12-03 breaks the chain.
	assert.equal(WO.workoutStats(log, "2026-12-06", 0).streak, 1);
	// Three days later with 2 rest days: last chance (embers); a day more: out.
	st = WO.workoutStats(log, "2026-12-09", 2);
	assert.equal(st.streak, 3);
	assert.equal(st.idle, 3);
	assert.equal(WO.workoutStats(log, "2026-12-10", 2).streak, 0);
	assert.equal(WO.workoutStats({}, "2026-12-10", 2).idle, Infinity);
});

test("workouts: the detailed campfire is 72×30 and follows the state", () => {
	const log: WO.WorkoutLog = { "2026-12-05": [W1([10])], "2026-12-06": [W1([10])] };
	const frames: Record<string, string> = {};
	for (const today of ["2026-12-06", "2026-12-07", "2026-12-20"]) {
		const st = WO.workoutStats(log, today, 2);
		for (let t = 0; t < 16; t += 3) {
			const f = CAMP.campScene(st, t, t === 9 ? 2 : -1);
			const rows = f.split("\n");
			assert.equal(rows.length, 30);
			for (const r of rows) assert.equal([...r].length, 72);
			frames[today + t] = f;
		}
	}
	assert.match(frames["2026-12-060"], /серия 2/);
	assert.match(frames["2026-12-200"], /огонь погас/);
	assert.notEqual(frames["2026-12-060"], frames["2026-12-063"]); // it moves
	assert.equal(WO.fireLevel(WO.workoutStats(log, "2026-12-20", 2)), 0);
});

test("companions: every creature draws a 72×30 scene and fills its phrases", () => {
	const base = { today: 250, goal: 500, streak: 4, idleDays: 0, hour: 15 };
	const states = [base, { ...base, typing: true }, { ...base, today: 0, idleDays: 3, streak: 0 }, { ...base, today: 1200 }, { ...base, goal: 0 }, { ...base, today: 0, streak: 5, hour: 22 }];
	for (const who of Object.keys(COMP.COMPANIONS) as COMP.Companion[]) {
		for (const st of states) {
			for (const fw of [-1, 3]) {
				const rows = COMP.companionFrame(who, st, 5, fw).split("\n");
				assert.equal(rows.length, 30, who);
				for (const r of rows) assert.equal([...r].length, 72, who);
			}
			for (let seed = 0; seed < 12; seed++) {
				const line = COMP.companionMotivation(who, st, seed);
				assert.ok(line.length > 5, who);
				assert.doesNotMatch(line, /undefined|NaN|\{|\}/, `${who}: ${line}`);
			}
		}
	}
});

test("ascii: scramble keeps spaces and length", () => {
	let n = 0;
	const rnd = () => ((n = (n * 9301 + 49297) % 233280) / 233280);
	const out = AV.scramble("ab cd", Infinity, rnd);
	assert.equal(out.length, 5);
	assert.equal(out[2], " ");
	const one = AV.scramble("hello world", 1, rnd);
	let diff = 0;
	for (let i = 0; i < one.length; i++) if (one[i] !== "hello world"[i]) diff++;
	assert.ok(diff <= 1);
});

test("workouts: lines for a burning fire, laziness and custom ones", () => {
	const log: WO.WorkoutLog = { "2026-12-01": [W1([10])] };
	const lazy = WO.workoutStats(log, "2026-12-11", 2);
	const lines = new Set(Array.from({ length: 20 }, (_, i) => WO.trainingPhrase(lazy, i)));
	assert.ok([...lines].some((l) => /Белиар|Спящ/.test(l)));
	for (const l of lines) assert.doesNotMatch(l, /\{|\}/);
	assert.ok([...lines].some((l) => l.includes("10 дней")));
	const mine = WO.trainingPhrase(lazy, 0, { lazy: ["Вставай, {i} {дней} прошло"] });
	assert.equal(mine, "Вставай, 10 дней прошло");
	assert.match(WO.trainingPhrase(WO.workoutStats({}, "2026-12-11"), 0), /Костёр|костёр|Лагерь/);
	assert.deepEqual(WO.splitLines("a\n\n# comment\n b "), ["a", "b"]);
});

test("workouts: writing a line into the daily note", () => {
	const line = WO.formatWorkout("Отжимания", 3, 15, "reps");
	assert.equal(line, "- Отжимания: Заходов 3 по 15");
	assert.equal(WO.formatWorkout("Планка", 1, 60, "sec"), "- Планка: 60 сек");
	assert.equal(WO.formatWorkout("Жим", 3, 8, "reps", 60), "- Жим: Заходов 3 по 8 · 60 кг");
	// Round trip: what we write is parsed back.
	assert.deepEqual(WO.parseWorkouts(WO.formatWorkout("Жим", 3, 8, "reps", 60))[0].sets, [8, 8, 8]);
	assert.equal(WO.parseWorkouts(WO.formatWorkout("Планка", 1, 60, "sec"), "x").length, 0); // single amount: only in a section
	assert.equal(WO.insertWorkoutLine("# День\nтекст", "Тренировка", line), "# День\nтекст\n\n## Тренировка\n- Отжимания: Заходов 3 по 15\n");
	assert.equal(
		WO.insertWorkoutLine("# День\n## Тренировка\n- Бег: 5 км\n\n## Мысли\nхорошо", "Тренировка", line),
		"# День\n## Тренировка\n- Бег: 5 км\n- Отжимания: Заходов 3 по 15\n\n## Мысли\nхорошо",
	);
	assert.equal(WO.insertWorkoutLine("## Тренировка\n- Бег: 5 км\n", "тренировка", line), "## Тренировка\n- Бег: 5 км\n- Отжимания: Заходов 3 по 15\n");
});

test("workouts: formatting amounts and terminal bars", () => {
	assert.equal(WO.formatAmount(90, "sec"), "1:30");
	assert.equal(WO.formatAmount(45, "sec"), "45 сек");
	assert.equal(WO.formatAmount(5000, "m"), "5 км");
	assert.equal(WO.formatSets([15, 15, 15], "reps"), "3×15");
	assert.equal(WO.formatSets([10, 8, 6], "reps", 20), "10+8+6 · 20 кг");
	assert.equal(blockBars([0, 1, 2, 4]), "·▂▄█");
});

// ------------------------------------------------------------- weight & food
import * as HE from "../src/health";

test("health: weight, meals, macros, water, totals", () => {
	const note = [
		"# День", "Вес тела: 72,4",
		"## Тренировка", "- Отжимания: 3x15", "- Вес: 3x10",
		"## Питание",
		"- Завтрак: овсянка · 350 ккал · Б 12 Ж 8 У 55",
		"- Обед: гречка с курицей, 650 ккал, белки 45",
		"- [ ] Ужин: салат 300 ккал",
		"- Вода: 1.5 л", "- Вода: 2 стакана",
		"## Мысли", "у меня 5 идей, Б 10", "Съел пиццу 800 ккал",
	].join("\n");
	const h = HE.parseHealth(note);
	assert.equal(h.weight, 72.4);
	assert.equal(h.kcal, 1800);
	assert.equal(h.protein, 57);
	assert.equal(h.water, 2);
	assert.deepEqual(h.meals.map((m) => [m.name, m.kcal]), [["Завтрак", 350], ["Обед", 650]]);
	// Body records never become exercises.
	assert.deepEqual(WO.parseWorkouts(note).map((e) => e.key), ["отжимания"]);
	// A day total wins over the sum; БЖУ in one line.
	const t = HE.parseHealth("Калории: 1900\nБЖУ: 120/60/200\n## Еда\n- Обед: 650 ккал\n- Вода: 500 мл");
	assert.deepEqual([t.kcal, t.protein, t.fat, t.carbs, t.water], [1900, 120, 60, 200, 0.5]);
	assert.equal(HE.parseHealth("Вес: 250000").weight, undefined);
	assert.ok(HE.emptyDay(HE.parseHealth("# Просто текст\nВстреча: 15 минут")));
});

test("health: writing weight and meals", () => {
	const ins = WO.insertWorkoutLine;
	assert.equal(HE.setWeightLine("# x\nВес тела: 72,4\nтекст", "Питание", 71.9, ins), "# x\nВес тела: 71,9\nтекст");
	assert.equal(HE.setWeightLine("# x", "Питание", 71.95, ins), "# x\n\n## Питание\n- Вес тела: 72 кг\n");
	const meal = HE.formatMeal("Обед", "гречка", 650, 45, 15, 70);
	assert.equal(meal, "- Обед: гречка · 650 ккал · Б 45 Ж 15 У 70");
	const back = HE.parseHealth(`## Питание\n${meal}`);
	assert.deepEqual([back.kcal, back.protein, back.fat, back.carbs], [650, 45, 15, 70]);
});

test("health: weight and diet statistics", () => {
	const day = (o: Partial<HE.DayHealth>): HE.DayHealth => ({ meals: [], ...o });
	const log: HE.HealthLog = {
		"2026-11-01": day({ weight: 80 }),
		"2026-11-20": day({ weight: 78.5 }),
		"2026-11-30": day({ weight: 77.9, kcal: 2500 }),
		"2026-12-06": day({ kcal: 2050, water: 2 }),
		"2026-12-07": day({ weight: 77.1, kcal: 1900, water: 1, meals: [{ name: "Обед", text: "", line: 0 }] }),
	};
	const w = HE.weightStats(log, "2026-12-07", 75)!;
	assert.equal(w.current, 77.1);
	assert.equal(w.change7, -0.8);
	assert.equal(w.change30, -2.9);
	assert.equal(w.toGoal, 2.1);
	assert.ok(Math.abs(w.progress! - 0.58) < 0.01);
	assert.equal(HE.weightStats({}, "2026-12-07"), null);
	const d = HE.dietStats(log, "2026-12-07", { kcal: 2000, protein: 120, water: 2 });
	assert.equal(d.days.length, 14);
	assert.equal(d.logged7, 2);
	assert.equal(d.onGoal7, 2);
	assert.equal(d.avgKcal, 1975);
	assert.equal(d.streak, 2);
	assert.equal(HE.formatDelta(-0.8), "−0,8 кг");
	for (let s = 0; s < 8; s++) assert.ok(!/undefined|NaN|\{/.test(HE.bodyPhrase(w, d, s)));
});

// ------------------------------------------------------------------ sync
import * as SY from "../src/sync";

test("sync: three-way plan", () => {
	const f = (path: string, mtime: number, size = 10): SY.FileMeta => ({ path, mtime, size });
	const base: SY.Base = {
		"same.md": { lm: 100, ls: 10, rm: 200, rs: 10 },
		"editL.md": { lm: 100, ls: 10, rm: 200, rs: 10 },
		"editR.md": { lm: 100, ls: 10, rm: 200, rs: 10 },
		"editBoth.md": { lm: 100, ls: 10, rm: 200, rs: 10 },
		"delR.md": { lm: 100, ls: 10, rm: 200, rs: 10 },
		"delL.md": { lm: 100, ls: 10, rm: 200, rs: 10 },
		"delR-editL.md": { lm: 100, ls: 10, rm: 200, rs: 10 },
		"gone.md": { lm: 100, ls: 10, rm: 200, rs: 10 },
		"slack.md": { lm: 100, ls: 10, rm: 200, rs: 10 },
	};
	const local = [
		f("same.md", 100), f("editL.md", 9000), f("editR.md", 100), f("editBoth.md", 9000, 12), f("delR.md", 100),
		f("delR-editL.md", 100, 11), f("newL.md", 50), f("twins.md", 5000), f("diff.md", 5000), f("slack.md", 1500),
	];
	const remote = [
		f("same.md", 200), f("editL.md", 200), f("editR.md", 9000, 20), f("editBoth.md", 9100, 13), f("delL.md", 200),
		f("newR.md", 70), f("twins.md", 5800), f("diff.md", 5000, 99), f("slack.md", 200),
	];
	const plan = SY.planSync(local, remote, base);
	const by = Object.fromEntries(plan.map((a) => [a.path, a.kind]));
	assert.equal(by["same.md"], undefined);
	assert.equal(by["slack.md"], undefined, "1.4 s mtime difference is noise");
	assert.equal(by["editL.md"], "upload");
	assert.equal(by["editR.md"], "download");
	assert.equal(by["editBoth.md"], "both");
	assert.equal(by["delR.md"], "deleteLocal");
	assert.equal(by["delL.md"], "deleteRemote");
	assert.equal(by["delR-editL.md"], "upload", "edited here after the PC deleted it: keep");
	assert.equal(by["gone.md"], "forget");
	assert.equal(by["newL.md"], "upload");
	assert.equal(by["newR.md"], "download");
	assert.equal(by["twins.md"], "adopt");
	assert.equal(by["diff.md"], "both");
	const sum = SY.summarizePlan(plan);
	assert.deepEqual([sum.up, sum.down, sum.delLocal, sum.delRemote, sum.both], [3, 2, 1, 1, 2]);
	// A first sync never deletes anything.
	assert.ok(SY.planSync(local, remote, {}).every((a) => a.kind !== "deleteLocal" && a.kind !== "deleteRemote"));
});

test("sync: deletion guard, paths, conflict names, merge", () => {
	const base: SY.Base = {};
	for (let i = 0; i < 50; i++) base[`n${i}.md`] = { lm: 1, ls: 1, rm: 1, rs: 1 };
	const remote = Object.keys(base).map((path) => ({ path, mtime: 1, size: 1 }));
	assert.equal(SY.suspiciousDeletes(SY.planSync([], remote, base), base), 50);
	assert.equal(SY.suspiciousDeletes(SY.planSync(remote.slice(5), remote, base), base), 0);

	for (const ok of ["a.md", "Папка/Заметка 1.md", "img/фото.png"]) assert.ok(SY.safePath(ok), ok);
	for (const bad of ["", "../x.md", "a/../b", ".obsidian/app.json", "a/.trash/x", "/etc/passwd", "C:/x", "a\\b", "a//b"]) assert.ok(!SY.safePath(bad), bad);
	const ex = SY.parseExcludes("Архив, /Видео/\nTmp");
	assert.deepEqual(ex, ["Архив", "Видео", "Tmp"]);
	assert.ok(SY.excluded("Архив/2020/x.md", ex) && !SY.excluded("Архивы/x.md", ex));

	const at = new Date(2026, 11, 7, 14, 5);
	const c = SY.conflictName("Заметки/План.md", "Телефон", at);
	assert.equal(c, "Заметки/План (конфликт Телефон 2026-12-07 14-05).md");
	assert.ok(SY.isConflictCopy(c) && !SY.isConflictCopy("Заметки/План.md"));
	assert.equal(SY.conflictName("README", "ПК", at, (p) => p === "README (конфликт ПК 2026-12-07 14-05)"), "README (конфликт ПК 2026-12-07 14-05 2)");

	const day = "# 7 декабря\n\nПисал главу.\n";
	const phone = "# 7 декабря\n\nПисал главу.\n\n## Тренировка\n- Отжимания: Заходов 3 по 15\n";
	const pc = "# 7 декабря\n\nПисал главу.\nЕщё абзац.\n";
	assert.equal(SY.mergeText(day, phone), phone);
	assert.equal(SY.mergeText(phone, day), phone);
	assert.equal(SY.mergeText(phone, pc), null, "both added different lines: two versions");
	assert.equal(SY.mergeText("a\r\nb", "a\nb\n"), "a\nb\n");
	const enc = new TextEncoder();
	assert.ok(SY.bytesEqual(enc.encode("абв").buffer, enc.encode("абв").buffer));
	assert.ok(!SY.bytesEqual(enc.encode("абв").buffer, enc.encode("абг").buffer));
});

test("sync: one owner — combined and deduplicated statistics", () => {
	const pc = { "2026-12-01": { added: 500, removed: 10 }, "2026-12-07": { added: 300, removed: 0 } };
	const phone = { "2026-12-07": { added: 120, removed: 5 }, "2026-12-06": { added: 40, removed: 0 } };
	const all = SY.combineStats([pc, phone]);
	assert.deepEqual(all["2026-12-07"], { added: 420, removed: 5 });
	assert.equal(all["2026-12-01"].added, 500);
	assert.equal(all["2026-12-06"].added, 40);
	assert.equal(pc["2026-12-07"].added, 300, "inputs untouched");
	// The phone got a copy of the vault with the PC's history inside.
	const copied = { ...pc, "2026-12-07": { added: 330, removed: 0 } };
	const { stats, dropped } = SY.dedupStats(copied, pc);
	assert.equal(dropped, 1);
	assert.deepEqual(Object.keys(stats), ["2026-12-07"]);
	assert.ok(SY.isStatsData(pc) && !SY.isStatsData({ x: 1 }) && !SY.isStatsData([]));
	assert.deepEqual(SY.trimStats({ a: { added: 0, removed: 0 }, b: { added: 1, removed: 0 } }), { b: { added: 1, removed: 0 } });

	const dev = SY.sanitizeDevice({ id: "abcd1234", name: "  Телефон ", platform: "mobile", wordStats: phone, recent: [{ path: "../x", at: 1 }, { path: "a.md", at: 5, kind: "edit" }] }, 9);
	assert.ok(dev);
	assert.equal(dev!.name, "Телефон");
	assert.equal(dev!.recent.length, 1);
	assert.equal(dev!.seen, 9);
	assert.equal(SY.sanitizeDevice({ id: "../../" }, 0), null);

	let r: SY.RecentFile[] = [];
	r = SY.pushRecent(r, { path: "a.md", at: 1, kind: "edit" });
	r = SY.pushRecent(r, { path: "b.md", at: 2, kind: "new" });
	r = SY.pushRecent(r, { path: "a.md", at: 3, kind: "edit" });
	assert.deepEqual(r.map((x) => x.path), ["a.md", "b.md"]);
	const merged = SY.mergeRecent([
		{ device: { id: "pc", name: "ПК", platform: "desktop" }, recent: r },
		{ device: { id: "ph", name: "Телефон", platform: "mobile" }, recent: [{ path: "c.md", at: 2.5, kind: "edit" }] },
	]);
	assert.deepEqual(merged.map((x) => `${x.deviceName}:${x.path}`), ["ПК:a.md", "Телефон:c.md", "ПК:b.md"]);
});

test("sync: addresses", () => {
	assert.equal(SY.normalizeAddress("192.168.43.17"), "http://192.168.43.17:27184");
	assert.equal(SY.normalizeAddress(" http://192.168.43.17:8080/ "), "http://192.168.43.17:8080");
	assert.equal(SY.normalizeAddress(""), null);
	const hosts = SY.subnetHosts("192.168.43.17");
	assert.equal(hosts.length, 254);
	assert.equal(hosts[0], "192.168.43.17");
	assert.ok(hosts.includes("192.168.43.1") && !hosts.includes("192.168.43.0"));
	assert.equal(SY.pairingCode().length, 6);
	assert.match(SY.randomId(), /^[0-9a-f]{16}$/);
});

import * as WX from "../src/widget-export";

test("widget file: camp frames, compact crop and month grid", () => {
	const W = (sets: number[]): WO.WorkoutEntry => ({ name: "Отжимания", key: "отжимания", sets, line: 0 }) as WO.WorkoutEntry;
	const log: WO.WorkoutLog = { "2026-12-05": [W([10])], "2026-12-07": [W([12, 12])], "2026-12-08": [W([15, 15, 15])] };
	const stats = WO.workoutStats(log, "2026-12-08", 2);
	const words = { "2026-12-07": { added: 600, removed: 0 }, "2026-12-08": { added: 120, removed: 0 } } as never;
	const d = WX.buildWidgetData({ now: new Date(2026, 11, 8, 10, 0), vault: "V", stats, log, words, goal: 500, phrase: (s) => `фраза ${s % 3}` });
	assert.equal(d.v, WX.WIDGET_VERSION);
	assert.equal(d.date, "2026-12-08");
	assert.equal(d.camp.frames.length, WX.WIDGET_FRAMES);
	assert.equal(d.camp.cols, 72);
	assert.equal(d.camp.rows, 30);
	for (const f of d.camp.compact.frames) {
		const lines = f.split("\n");
		assert.equal(lines.length, WX.COMPACT.rows);
		for (const l of lines) assert.equal([...l].length, WX.COMPACT.cols);
	}
	assert.notEqual(d.camp.frames[0], d.camp.frames[1], "the fire moves");
	// Masks line up with the frames; the flame is marked, the labels are not.
	d.camp.masks.forEach((m, i) => {
		const ml = m.split("\n");
		const fl = d.camp.frames[i].split("\n");
		assert.equal(ml.length, fl.length);
		ml.forEach((l, r) => assert.equal(l.length, [...fl[r]].length));
		assert.match(m, /f/);
		assert.match(m, /g/);
		const row = fl.findIndex((l) => l.includes("серия"));
		const c = fl[row].indexOf("серия");
		assert.equal(ml[row].slice(c, c + 5), ".....");
	});
	assert.equal(d.camp.compact.masks[0].split("\n").length, WX.COMPACT.rows);
	assert.equal(d.camp.streak, stats.streak);
	assert.ok(d.camp.trainedToday);
	assert.ok(d.camp.phrases.length >= 1 && new Set(d.camp.phrases).size === d.camp.phrases.length);
	assert.equal(d.words.today, 120);
	assert.equal(d.month.year, 2026);
	assert.equal(d.month.month, 12);
	assert.equal(d.month.days.length, 31);
	assert.equal(d.month.firstWeekday, 1); // 1 Dec 2026 is a Tuesday
	assert.deepEqual(d.month.days[6], { d: 7, words: 600, goal: true, sets: 2 });
	assert.deepEqual(d.month.days[7], { d: 8, words: 120, goal: false, sets: 3 });
	assert.equal(d.month.days[0].sets, 0);
	assert.equal(WX.crop("abcd\nefgh\nijkl", 1, 1, 2, 2), "fg\njk");
	assert.equal(WX.crop("ab", 1, 0, 3, 1), "b  ");
});

import * as CD from "../src/cards";
import * as SR from "../src/srs";

test("cards: made from the note's own text", () => {
	const md = [
		"---", "tags: [x]", "---",
		"# Клетка",
		"%% folder-hub:start %%", "- [[Ядро]]", "%% folder-hub:end %%",
		"**Клетка** — элементарная единица живого.",
		"- Митохондрия — органоид, вырабатывающий энергию.",
		"- Рибосома: синтез белка",
		"- Отжимания: 3x15",
		"Сколько хромосом у человека? :: 46",
		"поле:: значение",
		"Ядро хранит **ДНК** и ==наследственность== клетки.",
		"## Деление",
		"Митоз даёт две одинаковые клетки.",
		"```", "**код** — не карточка", "```",
	].join("\n");
	const cards = CD.makeCards(md, "Клетка");
	const by = (k: CD.CardKind) => cards.filter((c) => c.kind === k);
	assert.deepEqual(by("def").map((c) => c.q), ["Что такое «Клетка»?", "Что такое «Митохондрия»?", "Что такое «Рибосома»?"]);
	assert.deepEqual(by("qa").map((c) => [c.q, c.a]), [["Сколько хромосом у человека?", "46"]]);
	assert.deepEqual(by("cloze").map((c) => c.a), ["ДНК", "наследственность"]);
	assert.ok(by("cloze")[0].q.includes(CD.BLANK) && !by("cloze")[0].q.includes("**"));
	assert.deepEqual(by("head").map((c) => c.q), ["Что ты помнишь про «Деление»?"]);
	assert.ok(!cards.some((c) => c.q.includes("код") || c.q.includes("Ядро]]") || c.q.includes("поле")));
	assert.equal(cards[0].line, 7);
	// Ids stay put when other text changes.
	const again = CD.makeCards(md.replace("Митоз", "Мейоз"), "Клетка");
	assert.equal(again.find((c) => c.kind === "qa")!.id, by("qa")[0].id);
	// Nothing special: one card about the whole note; empty: none.
	assert.equal(CD.makeCards("Просто какой-то текст без разметки.", "Х")[0].kind, "note");
	assert.equal(CD.makeCards("---\na: 1\n---\n", "Пусто").length, 0);
	// A window that moves; weak cards first.
	const many = Array.from({ length: 10 }, (_, i) => ({ id: "c" + i, kind: "qa" as const, q: "q" + i, a: "a", line: i }));
	assert.deepEqual(CD.pickCards(many, 3, 0, () => false).map((c) => c.id), ["c0", "c1", "c2"]);
	assert.deepEqual(CD.pickCards(many, 3, 1, () => false).map((c) => c.id), ["c3", "c4", "c5"]);
	assert.ok(CD.pickCards(many, 3, 0, (id) => id === "c9").some((c) => c.id === "c9"));
});

test("srs: intervals grow, forgetting resets, the fire follows", () => {
	const t = "2026-12-08";
	let st = SR.schedule(null, 2, t);
	assert.deepEqual(st, { due: "2026-12-09", interval: 1, ease: 250, streak: 1 });
	st = SR.schedule(st, 2, "2026-12-09");
	assert.equal(st.interval, 3);
	st = SR.schedule(st, 2, "2026-12-12");
	assert.equal(st.interval, 8); // 3 × 2.5
	assert.equal(st.streak, 3);
	const easy = SR.schedule(st, 3, "2026-12-20");
	assert.ok(easy.interval > 20 && easy.ease === 265);
	const forgot = SR.schedule(st, 0, "2026-12-20");
	assert.deepEqual([forgot.interval, forgot.streak, forgot.ease], [1, 0, 230]);
	assert.equal(SR.schedule(null, 3, t).interval, 4);
	assert.ok(SR.schedule({ due: "2027-01-01", interval: 300, ease: 300, streak: 9 }, 3, "2027-01-01").interval <= SR.MAX_INTERVAL);
	// Late but remembered: counts the extra days.
	assert.ok(SR.schedule({ due: "2026-12-01", interval: 4, ease: 250, streak: 3 }, 2, "2026-12-09").interval > 10);

	assert.equal(SR.noteGrade([2, 2, 2, 0]), 1);
	assert.equal(SR.noteGrade([3, 3, 2]), 2);
	assert.equal(SR.noteGrade([0]), 0);

	const lit = { due: "2026-12-12", interval: 8, ease: 250, streak: 3 };
	assert.deepEqual(SR.fireOf(lit, "2026-12-10"), { level: 3, state: "lit", inDays: 2 });
	assert.equal(SR.fireOf(lit, "2026-12-12").state, "due");
	assert.deepEqual(SR.fireOf(lit, "2026-12-15"), { level: 2, state: "smolder", inDays: -3 });
	assert.equal(SR.fireOf(lit, "2026-12-30").state, "out");
	assert.equal(SR.fireOf(null, t).state, "new");
	assert.equal(SR.fireOf({ due: t, interval: 0, ease: 250, streak: 0 }, t).state, "new");
	assert.equal(SR.fireOf(forgot, "2026-12-20").state, "out");

	assert.deepEqual(SR.readState({ "sr-due": "2026-12-09", "sr-interval": "3", "sr-ease": 250, "sr-streak": 2 }), { due: "2026-12-09", interval: 3, ease: 250, streak: 2 });
	assert.equal(SR.readState({ "sr-due": "завтра" }), null);
	assert.equal(SR.readState(undefined), null);
	assert.equal(SR.addDaysKey("2026-12-31", 1), "2027-01-01");
	assert.equal(SR.daysBetween("2026-02-27", "2026-03-01"), 2);
	assert.equal(SR.whenRu(1), "завтра");
});

import * as ID from "../src/ideas";
import * as ST from "../src/stem";

test("stem: Russian word forms meet", () => {
	for (const g of [["митоз", "митоза", "митозе"], ["реформа", "реформы", "реформ"], ["красивый", "красивая", "красивых"], ["note", "notes"]]) {
		const s = g.map(ST.stem);
		assert.ok(s.every((x) => ST.sameStem(x, s[0])), g.join(","));
	}
	assert.ok(ST.sameStem(ST.stem("хромосом"), ST.stem("хромосома")));
	assert.ok(!ST.sameStem(ST.stem("митоз"), ST.stem("мейоз")));
	assert.deepEqual(ST.keyStems("и в Клетке есть ядро"), ["клетк", "ядр"]);
});

test("ideas: missing notes, topics, unlinked mentions, hidden pairs, recall", () => {
	const now = Date.UTC(2026, 11, 8);
	const note = (path: string, text: string, links: string[] = [], backlinks = 0, mtime = now): ID.NoteInfo => ({
		path, title: path.split("/").pop()!.replace(/\.md$/, ""), folder: path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "", text, mtime, ctime: mtime, links: new Set(links), backlinks,
	});
	const notes = [
		note("Био/Клетка.md", "**Ядро** — центр клетки. При митозе клетка делится. Связано с [[Мейоз]] и [[Рибосома]].\n## Строение\n## Функции\nТекст.", ["Био/Ядро.md"]),
		note("Био/Ядро.md", "Хранит **ДНК**. См. [[Мейоз]].\n## Строение\nОболочка.\n## Функции\nХранение.", [], 1),
		note("Био/Митоз.md", "Деление клетки, ==ДНК== удваивается. Похоже на [[Мейоз]]", ["Био/Ядро.md"], 0, now - 400 * 86400000),
		note("Дневник/2026-12-08.md", "Сегодня про [[Мейоз]] и [[картинка.png]]"),
	];
	const map = new Map(notes.map((n) => [n.path, n]));
	const unresolved = { "Био/Клетка.md": { "Мейоз": 1, "Рибосома": 1 }, "Био/Ядро.md": { "Мейоз": 1 }, "Био/Митоз.md": { "Мейоз": 2 }, "Дневник/2026-12-08.md": { "Мейоз": 1, "картинка.png": 1 } };
	const miss = ID.rankMissing(unresolved, map, now);
	assert.deepEqual(miss.map((m) => m.link), ["Мейоз", "Рибосома"]);
	assert.equal(miss[0].sources.length, 4);
	assert.equal(miss[0].folder, "Био");
	// Linked only from a daily note: no folder from the diary.
	assert.equal(ID.rankMissing({ "Дневник/2026-12-08.md": { "Полтава": 1 } }, map, now)[0].folder, "");
	assert.deepEqual(ID.mentionLines(notes[2].text, "Мейоз"), ["Деление клетки, ==ДНК== удваивается. Похоже на [[Мейоз]]"]);
	assert.deepEqual(ID.skeleton([notes[0].text, notes[1].text]), ["## Строение", "## Функции"]);
	const draft = ID.draftNote("Мейоз", ["## Строение"], [{ from: "Клетка", lines: ["Связано с [[Мейоз]]"] }]);
	assert.match(draft, /^## Строение\n\n## Упоминания\n\n- из \[\[Клетка\]\]: Связано с \[\[Мейоз\]\]/);

	// **ДНК** in two notes, no note of its own; Ядро has one.
	assert.deepEqual(ID.topics(notes, notes.map((n) => n.title)).map((t) => [t.term, t.notes.length]), [["ДНК", 2]]);
	// Formulas aren't topics: **$\rightarrow$** in two notes, $$…$$ blocks.
	const math = [note("A.md", "Митоз **$\\rightarrow$** мейоз, $$\n**\\alpha**\n$$"), note("B.md", "Тоже **$\\rightarrow$** и **$\\rightarrow$**; цена $5 и $10, **Белок**"), note("C.md", "**белок** и $x^2$")];
	assert.deepEqual(ID.topics(math, ["A", "B", "C"]).map((t) => t.term), ["Белок"]);
	assert.equal(ID.maskText("цена $5 и $10, a $x^2$ b").includes("$5 и $10"), true);

	const ments = ID.unlinkedMentions(notes);
	const m = ments.find((x) => x.source === "Био/Клетка.md" && x.target === "Био/Митоз.md")!;
	assert.equal(m.found, "митозе");
	assert.ok(!ments.some((x) => x.source === "Био/Клетка.md" && x.target === "Био/Ядро.md"), "already linked");
	assert.match(ID.linkMention(notes[0].text, m)!, /При \[\[Митоз\|митозе\]\] клетка/);
	assert.equal(ID.linkMention("другой текст", m), null);

	// Клетка and Митоз both link to Ядро; plus a second shared neighbour.
	const pairNotes = [note("A.md", "", ["C.md", "D.md"]), note("B.md", "", ["C.md", "D.md"]), note("C.md", "", ["D.md"]), note("D.md", "")];
	const pairs = ID.hiddenPairs(pairNotes);
	assert.equal(pairs[0].a + pairs[0].b, "A.mdB.md");
	assert.deepEqual(pairs[0].common.sort(), ["C.md", "D.md"]);

	const thin = ID.thinNotes([note("X.md", "Коротко.\n## Пусто\n## Ещё\nТекст TODO", [], 3)]);
	assert.match(thin[0].reason, /ссылаются 3.*пустых разделов: 1.*дописать/);
	assert.equal(ID.staleNotes([note("Old.md", "", [], 3, now - 200 * 86400000)], now).length, 1);

	const terms = ID.keyTerms("**Митоз** — деление клетки на две.\nСколько хромосом? :: 46\nВ ходе деления хромосомы расходятся, хромосомы удваиваются.", "Деление");
	assert.ok(terms.includes("Митоз") && terms.includes("46") && terms.includes("хромосомы"), terms.join(","));
	const r = ID.recallCheck(terms, "Митоз — это когда хромосома удваивается");
	assert.ok(r.covered.includes("Митоз") && r.covered.includes("хромосомы") && r.missed.includes("46"));
	assert.equal(ID.recallCheck(terms, "").grade, 0);
	assert.equal(ID.recallCheck(["Митоз"], "митоза").grade, 3);
});

import { readFileSync, readdirSync } from "node:fs";

test("views don't shadow Obsidian's own view methods", () => {
	// Obsidian opens a view by calling view.open(containerEl); a view method
	// named open() (or load/close/…) replaces it and the pane stays blank.
	const reserved = ["open", "close", "load", "unload", "setState", "getState", "onResize", "addChild", "removeChild", "register"];
	const bad: string[] = [];
	for (const f of readdirSync("src").filter((n) => n.endsWith(".ts"))) {
		const text = readFileSync("src/" + f, "utf8");
		for (const cls of text.split(/\n(?=(?:export )?(?:default )?class )/)) {
			if (!/^(?:export )?(?:default )?class \w+ extends (?:ItemView|View|Modal|PluginSettingTab|MarkdownRenderChild|Component)\b/.test(cls)) continue;
			for (const m of cls.matchAll(/^\t(?:private |protected |public )?(?:async )?(\w+)\s*\(/gm)) if (reserved.includes(m[1])) bad.push(`${f}: ${m[1]}()`);
		}
	}
	assert.deepEqual(bad, []);
});

import { markerLines } from "../src/hide-markers";

test("hide markers: only whole marker lines", () => {
	const t = "# Hub\n%% folder-hub:start %%\n- [[A]]\n  %% folder-hub:end %%\nтекст %% folder-hub:start %% внутри";
	assert.deepEqual(markerLines(t).map(([a, b]) => t.slice(a, b).trim()), ["%% folder-hub:start %%", "%% folder-hub:end %%"]);
	assert.deepEqual(markerLines("обычная заметка"), []);
});

import { shadeIndex, surface } from "../src/mercury";

test("mercury: a drop's ring spreads outward, beads shade in palette steps", () => {
	const drop = [{ x: 0, y: 0, at: 0, amp: 1 }];
	// Far away nothing has arrived yet at first; later the ring is there.
	const calm = Math.abs(surface(8, 0, 0.3, drop) - surface(8, 0, 0.3, []));
	const wave = Math.abs(surface(8, 0, 2, drop) - surface(8, 0, 2, []));
	assert.ok(calm < 1e-9 && wave > 0.01, `${calm} ${wave}`);
	// A bead is lit on its upper left and dark on its lower right.
	assert.ok(shadeIndex(3, 3, -0.3, -0.3, 0, []) > shadeIndex(3, 3, 0.4, 0.4, 0, []));
	for (let x = 0; x < 12; x++) {
		const s = shadeIndex(x, 3, 0.1, -0.2, 1.1, drop);
		assert.ok(Number.isInteger(s) && s >= 0 && s <= 6, String(s));
	}
});

import * as PX from "../src/pixel-scene";

test("pixel scenes: same drawing as the ASCII one, labels and flame layer included", () => {
	const base = { today: 250, goal: 500, streak: 4, idleDays: 0, hour: 15 };
	for (const who of Object.keys(COMP.COMPANIONS) as COMP.Companion[]) {
		for (const fw of [-1, 3]) {
			const f = COMP.companionPixels(who, base, 5, fw);
			assert.equal(f.w, 144, who);
			assert.equal(f.h, 90, who);
			assert.equal(f.v.length, f.w * f.h);
			assert.equal(f.labels.length, 1, who);
			const l = f.labels[0];
			assert.ok(l.col >= 0 && l.col + l.text.length <= 72 && l.row >= 0 && l.row < 30, who);
			// The ASCII frame carries the same label in the same place (scenes shown closer in pixels move it).
			if (!(who in COMP.PIXEL_ZOOM)) assert.equal(COMP.companionFrame(who, base, 5, fw).split("\n")[l.row].slice(l.col, l.col + l.text.length), l.text, who);
		}
	}
	const log: WO.WorkoutLog = { "2026-12-05": [W1([10])], "2026-12-06": [W1([10])] };
	const st = WO.workoutStats(log, "2026-12-06", 2);
	const f = CAMP.campPixels(st, 4);
	assert.ok(f.layer && f.layer.some((x) => x === CAMP.CAMP_FIRE) && f.layer.some((x) => x === CAMP.CAMP_GLOW));
	assert.ok(f.labels.some((l) => /серия 2/.test(l.text)));
	const out = CAMP.campPixels(WO.workoutStats(log, "2026-12-20", 2), 4);
	assert.ok(!out.layer!.some((x) => x === CAMP.CAMP_FIRE)); // no flame when the fire is out
});

test("pixel scenes: big flat pixels, hue-shifted tones and the style option", () => {
	assert.equal(PX.stepOf(0), 0);
	assert.equal(PX.stepOf(0.02), 0);
	assert.equal(PX.stepOf(0.07), 1); // faint ink still shows
	assert.equal(PX.stepOf(1), PX.STEPS);
	for (let v = 0.05; v <= 1; v += 0.05) assert.ok(PX.stepOf(v + 0.05) >= PX.stepOf(v)); // no dithering: monotone
	const r = PX.ramp([164, 108, 245]);
	assert.equal(r.length, PX.STEPS);
	const lum = r.map((c) => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11);
	for (let k = 1; k < lum.length; k++) assert.ok(lum[k] > lum[k - 1]);
	// Shadows lean blue, light leans warm.
	assert.ok(r[0][2] > r[0][0] && r[4][0] > r[4][2] * 0.85);
	// 2×2 samples → one pixel; a one-sample line survives.
	const v = new Float32Array(144 * 90);
	for (let x = 0; x < 144; x++) v[40 * 144 + x] = 0.8;
	const g = PX.coarsen({ w: 144, h: 90, v, labels: [], cols: 72, rows: 30 });
	assert.equal(g.w, 72);
	assert.equal(g.h, 45);
	assert.ok(PX.stepOf(g.v[20 * 72 + 10]) >= 3);
	assert.deepEqual(PX.parseColor("rgb(164, 108, 245)"), [164, 108, 245]);
	assert.deepEqual(PX.parseColor("#e8833a"), [232, 131, 58]);
	assert.equal(AV.parseStyle("пиксель"), "pixel");
	assert.equal(AV.parseStyle("Pixel-art"), "pixel");
	assert.equal(AV.parseStyle("символы"), "ascii");
	assert.equal(AV.parseStyle("что-то"), undefined);
});

import * as LQ from "../src/liquid";

test("liquid: beakers fill from the bottom, keep their glass, tubes fill from the left", () => {
	const g = { pal: PX.ramp([124, 58, 237]), glass: [150, 150, 150] };
	const isLiquid = (d: Uint8ClampedArray, k: number) => d[k * 4 + 3] === 255 && g.pal.some((c) => c[0] === d[k * 4] && c[1] === d[k * 4 + 1] && c[2] === d[k * 4 + 2]);
	const W = 14;
	const H = 36;
	const rows = (d: Uint8ClampedArray) => {
		const out: number[] = [];
		for (let y = 0; y < H; y++) for (let x = 2; x <= W - 3; x++) if (isLiquid(d, y * W + x) && x === 6) out.push(y);
		return out;
	};
	const empty = LQ.beaker(W, H, 0, 0, 0, [], g);
	assert.equal(rows(empty).length, 0);
	// The glass is there even when empty: walls and the rim.
	assert.ok(empty[(10 * W + 1) * 4 + 3] > 0 && empty[(1 * W + 5) * 4 + 3] > 0);
	const geo = LQ.beakerGeometry(72);
	assert.equal(geo.H, H);
	for (const f of [0.25, 0.5, 1]) {
		const r = rows(LQ.beaker(W, H, f, 0, 0, [], g));
		assert.equal(r.length, Math.round(f * geo.inner), String(f)); // still liquid: exactly its share of the inside
		assert.equal(Math.max(...r), H - 4); // resting on the bottom
	}
	// Ripples move the surface over time.
	assert.notDeepEqual(LQ.beaker(W, H, 0.5, 0, 1.5, [], g), LQ.beaker(W, H, 0.5, 0.4, 1.5, [], g));
	// Tube: liquid from the left up to its share.
	const T = LQ.tube(60, 5, 0.5, 0, 0, [], g);
	const cols = new Set<number>();
	for (let x = 0; x < 60; x++) for (let y = 0; y < 5; y++) if (isLiquid(T, y * 60 + x)) cols.add(x);
	assert.ok(cols.has(1) && cols.has(28) && !cols.has(40), [...cols].join());
	// Rainbow: the first colour is the base, the rest differ.
	const rb = LQ.rainbow("rgb(124, 58, 237)", 7);
	assert.equal(rb.length, 7);
	assert.deepEqual(PX.parseColor(rb[0]), [124, 58, 237]);
	assert.equal(new Set(rb).size, 7);
});

test("pixel scenes: finer pixel sizes draw the same scene with more pixels", () => {
	const base = { today: 250, goal: 500, streak: 4, idleDays: 0, hour: 15 };
	for (const [size, q] of Object.entries(PX.PIXEL_DETAIL)) {
		for (const who of ["mage", "owl", "wolf"] as COMP.Companion[]) {
			const f = COMP.companionPixels(who, base, 5, -1, q);
			const g = PX.coarsen(f);
			assert.equal(g.w, 72 * q, `${size} ${who}`);
			assert.equal(g.h, 45 * q, `${size} ${who}`);
			// The label doesn't depend on the pixel size.
			assert.deepEqual(f.labels, COMP.companionPixels(who, base, 5, -1, 1).labels);
		}
	}
	const log: WO.WorkoutLog = { "2026-12-05": [W1([10])], "2026-12-06": [W1([10])] };
	const f3 = CAMP.campPixels(WO.workoutStats(log, "2026-12-06", 2), 4, -1, 3);
	assert.equal(f3.w, 432);
	assert.ok(f3.layer!.some((x) => x === CAMP.CAMP_FIRE));
	// The ASCII frame is untouched by all this.
	assert.equal(COMP.companionFrame("mage", base, 5).split("\n").length, 30);
});

test("companions: wizard variants have their block names", () => {
	assert.equal(AV.parseCompanion("звездочёт"), "wizard");
	assert.equal(AV.parseCompanion("Волшебник"), "wizard");
	assert.equal(AV.parseCompanion("лич"), "lich");
	assert.equal(AV.parseCompanion("капюшон"), "lich");
	assert.equal(AV.parseCompanion("маг"), "mage");
	assert.equal(AV.parseCompanion("некромант"), "mage"); // older notes keep their scene
});

test("desk theme: the dot field has gaps, dim dots and bright patches", async () => {
	const { deskField, deskLevel } = await import("../src/desk-theme");
	const counts = [0, 0, 0, 0, 0];
	for (let j = 0; j < 50; j++)
		for (let i = 0; i < 190; i++) {
			const b = deskField(i, j, 12.5);
			assert.ok(b >= 0 && b <= 1);
			counts[deskLevel(b) + 1]++;
		}
	for (const c of counts) assert.ok(c > 100, `every level shows up: ${counts}`);
	// Dim dots are the most common: the field reads as a quiet background.
	assert.ok(counts[1] > counts[4], `${counts}`);
});

test("study: a folder's main file (a list of links) gives no cards", async () => {
	const { makeCards, isLinkList } = await import("../src/cards");
	const toc = [
		"---",
		"folder-index: true",
		"---",
		"1. [[1 Kościec, skeleton; Rozwój]]",
		"    1. [[1.1 Kręgosłup, columna vertebralis; Rozwój]]",
		"    2. [[1.2 Kościec klatki piersiowej|1.2 Kościec klatki]]",
		"        1. [[1.3.1 Kości mózgowioczaszki]]",
		"2. [[2 Połączenia kości, juncturae assium]]",
		"3. [3 Układ kostny ptaka](3%20Uklad.md)",
		"4. [[4 Fizjologia ukł kostnego]]",
	].join("\n");
	assert.equal(isLinkList(toc.split("\n").slice(3)), true);
	assert.deepEqual(makeCards(toc, "IV. Ukł Kostny"), []);
	// A note with a few links among real text still gets its card.
	const note = "Kręgosłup ma 33–34 kręgi.\n\nSkłada się z odcinków: szyjnego, piersiowego, lędźwiowego.\n\nZobacz [[Kości]] i [[Stawy]].";
	assert.equal(isLinkList(note.split("\n")), false);
	assert.ok(makeCards(note, "Kręgosłup").length > 0);
});

test("activity: more than three exercises make the day burn with grey fire", async () => {
	const { fireDay, flamePixel, FIRE_H } = await import("../src/mercury");
	assert.equal(fireDay(["Отжимания", "Приседания", "Планка"]), false);
	assert.equal(fireDay(["Отжимания", "Приседания", "Планка", "Подтягивания"]), true);
	assert.equal(fireDay(["Отжимания", "отжимания ", "Планка", "Планка"]), false);
	// Flames: white at the bottom middle, none at the top corners, taller in the middle than at the sides.
	const top = (i: number, t: number) => {
		for (let j = 0; j < FIRE_H; j++) if (flamePixel(i, j, t) >= 0) return j;
		return FIRE_H;
	};
	for (const t of [0, 0.4, 1.3, 2.9]) {
		assert.ok(flamePixel(3, FIRE_H - 2, t) >= 4, "a hot core");
		assert.equal(flamePixel(3, FIRE_H - 1, t), -1, "the bottom row is the bead");
		assert.equal(flamePixel(0, 0, t), -1);
		assert.ok(top(3, t) < top(0, t), "taller in the middle");
	}
});
