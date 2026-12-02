// Owner profile: a character sheet for the vault. Pure, no Obsidian dependency.
//
// Eight attributes spell О.Б.С.И.Д.И.А.Н. (1–10 each), plus an overall level,
// traits (lasting, positive or negative) and moods (what's going on right now).

import { LevelInfo, branchXp, levelFromXp } from "./levels";

/** Raw numbers collected from the vault. */
export interface VaultFacts {
	notes: number;
	words: number;
	/** Resolved links between notes (each [[link]] once per source note). */
	links: number;
	/** Links to notes that don't exist yet. */
	unresolved: number;
	/** Notes with no links in or out. */
	orphans: number;
	/** Notes inside a folder that has a main (index) file. */
	organized: number;
	/** Notes lying in the vault root. */
	rootNotes: number;
	tags: number;
	branches: number;
	tasksOpen: number;
	tasksDone: number;
	attachments: number;
	/** Total size of attachments, bytes. */
	attachmentBytes: number;
	notesCreated30: number;
	notesCreatedToday: number;
	/** Words written today, and the daily goal (0 = none). */
	today: number;
	goal: number;
	/** Average words per day over the last 7 days. */
	avg7: number;
	/** Days with writing in the last 30 days. */
	activeDays30: number;
	streak: number;
	/** Days since words were last written (0 = today, Infinity = never). */
	idleDays: number;
}

export interface Attribute {
	letter: string;
	name: string;
	/** 1..10 */
	value: number;
	/** What it measures and the raw number behind it. */
	hint: string;
}

export interface Trait {
	name: string;
	positive: boolean;
	desc: string;
	icon: string;
}

export interface Mood {
	name: string;
	desc: string;
	icon: string;
	/** good = green, bad = red, neutral = theme colour */
	tone: "good" | "bad" | "neutral";
}

export interface Profile {
	attributes: Attribute[];
	level: LevelInfo;
	title: string;
	/** 0..100 — how tidy the vault is (orphans, dangling links). */
	health: number;
	/** 0..100 — today's progress towards the goal. */
	energy: number;
	traits: Trait[];
	moods: Mood[];
}

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** Maps `x` (0 → 1, `top` → 10) on a logarithmic curve: early progress counts most. */
export function logScore(x: number, top: number, soft = top / 400): number {
	if (!(x > 0)) return 1;
	const s = Math.log1p(x / soft) / Math.log1p(top / soft);
	return clamp(Math.round(1 + 9 * s), 1, 10);
}

/** Linear 0 → 1, `top` → 10. */
export function linScore(x: number, top: number): number {
	if (!(x > 0)) return 1;
	return clamp(Math.round(1 + (9 * x) / top), 1, 10);
}

const TITLES: [number, string][] = [
	[0, "Новичок"],
	[3, "Писарь"],
	[6, "Летописец"],
	[10, "Архивариус"],
	[15, "Хранитель знаний"],
	[22, "Магистр заметок"],
	[30, "Легенда хранилища"],
];

export function titleFor(level: number): string {
	let t = TITLES[0][1];
	for (const [min, name] of TITLES) if (level >= min) t = name;
	return t;
}

const fmt = (n: number) => Math.round(n).toLocaleString("ru-RU");

export function computeProfile(f: VaultFacts): Profile {
	const notes = Math.max(0, f.notes);
	const linkAvg = notes ? f.links / notes : 0;
	const order = notes ? f.organized / notes : 0;
	const orphanShare = notes ? f.orphans / notes : 0;
	const attributes: Attribute[] = [
		{ letter: "О", name: "Объём", value: logScore(f.words, 200_000), hint: `Слов в хранилище: ${fmt(f.words)} (10 — от 200 000)` },
		{ letter: "Б", name: "Быстрота", value: logScore(f.avg7, 1500), hint: `В среднем ${fmt(f.avg7)} слов в день за неделю (10 — от 1 500)` },
		{ letter: "С", name: "Связность", value: linScore(linkAvg, 6), hint: `${linkAvg.toFixed(1)} ссылки на заметку (10 — от 6)` },
		{ letter: "И", name: "Идеи", value: logScore(f.notesCreated30, 60), hint: `Новых заметок за 30 дней: ${fmt(f.notesCreated30)} (10 — от 60)` },
		{ letter: "Д", name: "Дисциплина", value: linScore(f.activeDays30, 30), hint: `Дней с записями за месяц: ${f.activeDays30} из 30` },
		{ letter: "И", name: "Интерес", value: logScore(f.tags + f.branches, 40), hint: `Тем: ${f.tags} тегов и ${f.branches} веток (10 — от 40)` },
		{ letter: "А", name: "Аккуратность", value: notes ? linScore(order, 1) : 1, hint: `${Math.round(order * 100)} % заметок в папках с главным файлом` },
		{ letter: "Н", name: "Настойчивость", value: logScore(f.streak, 30, 1), hint: `Серия: ${f.streak} дн. подряд (10 — от 30)` },
	];

	const level = levelFromXp(branchXp(f.words, notes));
	const danglingShare = f.links + f.unresolved ? f.unresolved / (f.links + f.unresolved) : 0;
	const health = notes ? clamp(Math.round(100 - orphanShare * 70 - danglingShare * 30), 0, 100) : 100;
	const energy = f.goal > 0 ? clamp(Math.round((f.today / f.goal) * 100), 0, 100) : f.today > 0 ? 100 : 0;

	const traits: Trait[] = [];
	const add = (on: boolean, t: Trait) => on && traits.push(t);
	add(f.words >= 50_000, { name: "Писатель", positive: true, icon: "feather", desc: "Больше 50 000 слов в хранилище." });
	add(f.streak >= 7, { name: "Марафонец", positive: true, icon: "flame", desc: "Пишет неделю подряд и дольше." });
	add(f.activeDays30 >= 20, { name: "Трудяга", positive: true, icon: "hammer", desc: "20+ дней с записями за месяц." });
	add(notes >= 10 && linkAvg >= 3, { name: "Паутинщик", positive: true, icon: "network", desc: "В среднем 3+ ссылки на заметку." });
	add(notes >= 10 && order >= 0.8, { name: "Организованный", positive: true, icon: "folder-tree", desc: "80 % заметок разложены по веткам." });
	add(f.tags >= 30, { name: "Коллекционер", positive: true, icon: "tags", desc: "30+ разных тегов." });
	add(f.tasksDone >= 30 && f.tasksDone >= f.tasksOpen * 2, { name: "Исполнительный", positive: true, icon: "check-check", desc: "Закрыто вдвое больше задач, чем открыто." });
	add(notes < 20, { name: "Новичок", positive: true, icon: "sprout", desc: "Хранилище только начинается — всё впереди." });
	add(notes >= 10 && orphanShare >= 0.3, { name: "Беспорядочный", positive: false, icon: "shuffle", desc: "30 %+ заметок без единой ссылки." });
	add(f.unresolved >= 30, { name: "Мечтатель", positive: false, icon: "cloud", desc: "30+ ссылок на ещё не созданные заметки." });
	add(f.tasksOpen >= 20 && f.tasksOpen > f.tasksDone * 2, { name: "Прокрастинатор", positive: false, icon: "hourglass", desc: "Открытых задач вдвое больше закрытых." });
	add(f.idleDays >= 7 && f.idleDays !== Infinity, { name: "Забывчивый", positive: false, icon: "ghost", desc: "Неделю и дольше без записей." });
	add(notes >= 10 && f.attachments > notes, { name: "Барахольщик", positive: false, icon: "package", desc: "Вложений больше, чем заметок." });

	const moods: Mood[] = [];
	const mood = (on: boolean, m: Mood) => on && moods.push(m);
	mood(f.goal > 0 && f.today >= f.goal, { name: "В ударе", tone: "good", icon: "zap", desc: `Цель дня выполнена: ${fmt(f.today)} слов.` });
	mood(f.today > 0 && (f.goal <= 0 || f.today < f.goal), { name: "Разогрев", tone: "neutral", icon: "pencil", desc: `Сегодня уже ${fmt(f.today)} слов.` });
	mood(f.notesCreatedToday >= 3, { name: "Вдохновение", tone: "good", icon: "sparkles", desc: `${f.notesCreatedToday} новых заметок сегодня.` });
	mood(f.idleDays >= 3, { name: "Скука", tone: "bad", icon: "frown", desc: f.idleDays === Infinity ? "Записей ещё не было." : `${f.idleDays} дн. без записей.` });
	mood(f.rootNotes >= 15, { name: "Захламлено", tone: "bad", icon: "inbox", desc: `${f.rootNotes} заметок лежат в корне, не разобраны.` });
	mood(f.tasksOpen >= 50, { name: "Перегруз", tone: "bad", icon: "weight", desc: `${f.tasksOpen} открытых задач.` });
	if (!moods.length) moods.push({ name: "Спокойствие", tone: "neutral", icon: "coffee", desc: "Ничего особенного — самое время что-нибудь записать." });

	return { attributes, level, title: titleFor(level.level), health, energy, traits, moods };
}

/** "1,2 МБ" */
export function formatBytes(b: number): string {
	if (b < 1024) return `${b} Б`;
	const units = ["КБ", "МБ", "ГБ"];
	let v = b / 1024;
	let i = 0;
	while (v >= 1024 && i < units.length - 1) {
		v /= 1024;
		i++;
	}
	return `${v.toLocaleString("ru-RU", { maximumFractionDigits: v < 10 ? 1 : 0 })} ${units[i]}`;
}
