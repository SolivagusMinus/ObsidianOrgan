// The vault's resident: a little ASCII writer who lives on the words you write.
// A tamagotchi with moodles, traits and skills. Pure: no Obsidian dependency.
//
// Time runs for real, also while Obsidian is closed: advance() catches up in
// 10-minute steps, so sleeping at night and starving over a weekend both work.

import { noise } from "./ascii";
import { Pt, Raster } from "./raster";
import { pluralRu, toKey } from "./words";

export const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const STEP = HOUR / 6;

// ---------------------------------------------------------------- traits

export type TraitId =
	| "fast" | "smalleater" | "optimist" | "tough" | "diligent" | "curious" | "lark" | "nightowl"
	| "slow" | "glutton" | "pessimist" | "fragile" | "neat" | "social" | "coffee";

export interface TraitDef {
	id: TraitId;
	name: string;
	/** > 0: a good trait that costs points; < 0: a bad one that gives points. */
	cost: number;
	desc: string;
	/** Can't be taken together. */
	excl?: TraitId;
}

export const TRAITS: TraitDef[] = [
	{ id: "fast", name: "Быстро учится", cost: 4, desc: "Опыт навыков +30 %.", excl: "slow" },
	{ id: "tough", name: "Стойкий", cost: 4, desc: "Здоровье убывает на 40 % медленнее.", excl: "fragile" },
	{ id: "smalleater", name: "Малоежка", cost: 3, desc: "Голод растёт на 30 % медленнее.", excl: "glutton" },
	{ id: "optimist", name: "Оптимист", cost: 3, desc: "Грустит на 40 % медленнее.", excl: "pessimist" },
	{ id: "diligent", name: "Усидчивый", cost: 2, desc: "Устаёт на 25 % медленнее." },
	{ id: "curious", name: "Любознательный", cost: 2, desc: "Новые заметки прогоняют скуку в полтора раза лучше." },
	{ id: "lark", name: "Жаворонок", cost: 2, desc: "Спит с 22 до 6. Утром (5–11) опыт +25 %.", excl: "nightowl" },
	{ id: "nightowl", name: "Сова", cost: 2, desc: "Спит с 3 до 11. Ночью (21–3) опыт +25 %.", excl: "lark" },
	{ id: "slow", name: "Медленно учится", cost: -4, desc: "Опыт навыков −25 %.", excl: "fast" },
	{ id: "fragile", name: "Хрупкий", cost: -4, desc: "Здоровье убывает в полтора раза быстрее.", excl: "tough" },
	{ id: "glutton", name: "Обжора", cost: -3, desc: "Голод растёт на 40 % быстрее.", excl: "smalleater" },
	{ id: "pessimist", name: "Пессимист", cost: -3, desc: "Грустит в полтора раза быстрее.", excl: "optimist" },
	{ id: "neat", name: "Чистюля", cost: -2, desc: "Замечает беспорядок (заметки в корне) вдвое раньше." },
	{ id: "social", name: "Общительный", cost: -2, desc: "Страдает от заметок без ссылок раньше других." },
	{ id: "coffee", name: "Кофеман", cost: -2, desc: "Если до 11:00 не написано ни слова — ломка, пока не напишете." },
];

/** Free points at creation; good traits must be paid for with bad ones beyond this. */
export const START_POINTS = 2;

export const traitDef = (id: string) => TRAITS.find((t) => t.id === id);

export function pointsLeft(ids: readonly string[]): number {
	return START_POINTS - ids.reduce((sum, id) => sum + (traitDef(id)?.cost ?? 0), 0);
}

/** Adds or removes a trait; adding drops the one it excludes. */
export function toggleTrait(ids: readonly TraitId[], id: TraitId): TraitId[] {
	if (ids.includes(id)) return ids.filter((x) => x !== id);
	const def = traitDef(id);
	return [...ids.filter((x) => x !== def?.excl && traitDef(x)?.excl !== id), id];
}

// ---------------------------------------------------------------- skills

export type SkillId = "write" | "link" | "order" | "explore";

export const SKILLS: { id: SkillId; name: string; how: string; perk: string }[] = [
	{ id: "write", name: "Письмо", how: "1 опыт за 10 слов", perk: "Слова сытнее: +4 % за уровень" },
	{ id: "link", name: "Связи", how: "4 опыта за новую ссылку", perk: "Одиночество наступает позже: +8 % за уровень" },
	{ id: "order", name: "Порядок", how: "4 опыта за заметку, разложенную по папкам", perk: "Беспорядок терпит дольше: +10 % за уровень" },
	{ id: "explore", name: "Исследование", how: "10 опыта за новую заметку, 12 — за новый тег", perk: "Скука растёт медленнее: −4 % за уровень" },
];

export const MAX_SKILL = 10;

/** Level n needs 50·n·(n+1) XP: 100, 300, 600 … 5 500. */
export function skillLevel(xp: number): number {
	let n = 0;
	while (n < MAX_SKILL && xp >= 50 * (n + 1) * (n + 2)) n++;
	return n;
}

/** Progress inside the current level, 0..1 (1 at the top level). */
export function skillProgress(xp: number): number {
	const n = skillLevel(xp);
	if (n >= MAX_SKILL) return 1;
	const from = 50 * n * (n + 1);
	const to = 50 * (n + 1) * (n + 2);
	return (xp - from) / (to - from);
}

// ----------------------------------------------------------------- state

export interface Needs {
	/** All 0..100; health 100 = fine, the rest 0 = fine. */
	hunger: number;
	fatigue: number;
	boredom: number;
	unhappy: number;
	health: number;
	/** Food beyond hunger 0: slows hunger down while it lasts. */
	stuffed: number;
}

/** Vault facts behind the "environment" moodles (from the last vault scan). */
export interface Env {
	rootNotes: number;
	unresolved: number;
	tasksOpen: number;
	orphans: number;
	notes: number;
}

/** Totals compared between scans to award skill XP. */
export interface Snapshot {
	links: number;
	organized: number;
	rootNotes: number;
	tags: number;
}

export interface JournalEntry {
	t: number;
	text: string;
}

export interface SurvivorState {
	v: 1;
	name: string;
	hardcore: boolean;
	traits: TraitId[];
	born: number;
	lastTick: number;
	needs: Needs;
	xp: Record<SkillId, number>;
	/** Words eaten over the whole life. */
	eaten: number;
	/** When words were last written (0 = never). */
	lastWords: number;
	/** Day keys: first words of the day (coffee), goal met, notes created today. */
	coffeeDay: string;
	goalDay: string;
	notesDay: string;
	notesToday: number;
	asleep: boolean;
	/** Collapsed from exhaustion: sleeps until rested, whatever the hour. */
	nap: boolean;
	/** Normal mode: health ran out; wakes up from the next words. */
	hibernating: boolean;
	env: Env;
	snap?: Snapshot;
	journal: JournalEntry[];
	/** "need:level" → day key, so each warning is logged once a day. */
	flags: Record<string, string>;
	dead?: { at: number; cause: string };
}

/** What the writing side says right now (not stored: comes from the word counter). */
export interface WriteInfo {
	today: number;
	goal: number;
	streak: number;
	/** Days since the last workout (undefined: workouts off or never logged). */
	trainIdle?: number;
	/** Workout streak (for the "fit" moodle). */
	trainStreak?: number;
}

const has = (s: SurvivorState, id: TraitId) => s.traits.includes(id);
const clamp = (v: number) => Math.min(100, Math.max(0, v));
const dayKey = (t: number) => toKey(new Date(t));
const JOURNAL_MAX = 40;

export function createSurvivor(name: string, traits: TraitId[], hardcore: boolean, now: number): SurvivorState {
	const n = name.trim().slice(0, 24) || "Писарь";
	return {
		v: 1,
		name: n,
		hardcore,
		traits: [...traits],
		born: now,
		lastTick: now,
		needs: { hunger: 30, fatigue: 20, boredom: 30, unhappy: 0, health: 100, stuffed: 0 },
		xp: { write: 0, link: 0, order: 0, explore: 0 },
		eaten: 0,
		lastWords: 0,
		coffeeDay: dayKey(now),
		goalDay: "",
		notesDay: "",
		notesToday: 0,
		asleep: false,
		nap: false,
		hibernating: false,
		env: { rootNotes: 0, unresolved: 0, tasksOpen: 0, orphans: 0, notes: 0 },
		journal: [{ t: now, text: `${n} заселяется в хранилище.${hardcore ? " Режим: хардкор." : ""}` }],
		flags: {},
	};
}

/** Reads a saved state back, filling anything missing; garbage → null. */
export function loadSurvivor(raw: unknown): SurvivorState | null {
	if (!raw || typeof raw !== "object") return null;
	const r = raw as Partial<SurvivorState>;
	if (typeof r.name !== "string" || typeof r.born !== "number") return null;
	const base = createSurvivor(r.name, [], !!r.hardcore, r.born);
	const out: SurvivorState = { ...base, ...r, v: 1 } as SurvivorState;
	out.traits = (Array.isArray(r.traits) ? r.traits : []).filter((t) => !!traitDef(t)) as TraitId[];
	out.needs = { ...base.needs, ...(r.needs ?? {}) };
	out.xp = { ...base.xp, ...(r.xp ?? {}) };
	out.env = { ...base.env, ...(r.env ?? {}) };
	out.journal = Array.isArray(r.journal) ? r.journal.slice(0, JOURNAL_MAX) : [];
	out.flags = { ...(r.flags ?? {}) };
	if (typeof out.lastTick !== "number" || !Number.isFinite(out.lastTick)) out.lastTick = out.born;
	return out;
}

export function log(s: SurvivorState, t: number, text: string) {
	s.journal.unshift({ t, text });
	if (s.journal.length > JOURNAL_MAX) s.journal.length = JOURNAL_MAX;
}

export function daysAlive(s: SurvivorState, now: number): number {
	return Math.max(1, Math.floor(((s.dead?.at ?? now) - s.born) / DAY) + 1);
}

/** Sleeping hours [from, to) for the traits. */
export function sleepHours(s: SurvivorState): [number, number] {
	if (has(s, "lark")) return [22, 6];
	if (has(s, "nightowl")) return [3, 11];
	return [0, 7];
}

export function inSleepHours(s: SurvivorState, hour: number): boolean {
	const [a, b] = sleepHours(s);
	return a < b ? hour >= a && hour < b : hour >= a || hour < b;
}

// ------------------------------------------------------------- moodles

export interface Moodle {
	id: string;
	name: string;
	level: 1 | 2 | 3 | 4;
	good: boolean;
	desc: string;
}

type Lv = 0 | 1 | 2 | 3 | 4;
const lv = (v: number, th: number[]): Lv => (v >= th[3] ? 4 : v >= th[2] ? 3 : v >= th[1] ? 2 : v >= th[0] ? 1 : 0);
const NEED_TH = [25, 50, 75, 90];

/** Environment moodle levels from the last vault scan, with traits and perks applied. */
function envLevels(s: SurvivorState): { grime: Lv; nausea: Lv; stress: Lv; lonely: Lv } {
	const e = s.env;
	const order = (has(s, "neat") ? 0.5 : 1) * (1 + 0.1 * skillLevel(s.xp.order));
	const link = (has(s, "social") ? 0.6 : 1) * (1 + 0.08 * skillLevel(s.xp.link));
	const share = e.notes >= 10 ? e.orphans / e.notes : 0;
	return {
		grime: lv(e.rootNotes, [5, 10, 20, 40].map((x) => x * order)),
		nausea: lv(e.unresolved, [10, 25, 50, 100]),
		stress: lv(e.tasksOpen, [15, 30, 60, 120]),
		lonely: lv(share, [0.15, 0.3, 0.45, 0.6].map((x) => x * link)),
	};
}

function envLoad(s: SurvivorState): number {
	const e = envLevels(s);
	return e.grime + e.nausea + e.stress + e.lonely;
}

/** Hours of coffee withdrawal (0 = none). */
function withdrawal(s: SurvivorState, t: number): number {
	if (!has(s, "coffee")) return 0;
	const d = new Date(t);
	if (d.getHours() < 11 || s.coffeeDay === dayKey(t)) return 0;
	return d.getHours() - 11 + d.getMinutes() / 60;
}

function inspired(s: SurvivorState, t: number): number {
	const today = dayKey(t);
	return (s.goalDay === today ? 1 : 0) + (s.notesDay === today && s.notesToday >= 3 ? 1 : 0);
}

export function moodles(s: SurvivorState, now: number, w: WriteInfo): Moodle[] {
	const out: Moodle[] = [];
	const add = (id: string, level: Lv, names: string[], good: boolean, desc: string) => {
		if (level > 0) out.push({ id, name: names[level - 1], level: level as 1 | 2 | 3 | 4, good, desc });
	};
	if (s.dead) return out;
	const n = s.needs;
	const [sa, sb] = sleepHours(s);
	add("hunger", lv(n.hunger, NEED_TH), ["Проголодался", "Голоден", "Очень голоден", "Истощён голодом"], false,
		"Слова — его еда: пишите. Дневная цель насыщает почти полностью.");
	add("fatigue", lv(n.fatigue, NEED_TH), ["Устал", "Очень устал", "Валится с ног", "Изнурён"], false,
		`Спит с ${sa} до ${sb}, если в это время не писать. Ночное письмо утомляет.`);
	add("boredom", lv(n.boredom, NEED_TH), ["Скучает", "Скука", "Сильная скука", "Смертная скука"], false,
		"Развлекают новые заметки, новые темы и любое письмо.");
	add("unhappy", lv(n.unhappy, NEED_TH), ["Грустит", "Несчастен", "Подавлен", "Депрессия"], false,
		"Грусть копится от скуки, голода и беспорядка. Выполненная цель дня поднимает настроение.");
	add("health", lv(100 - n.health, NEED_TH), ["Слабость", "Болен", "Тяжело болен", "При смерти"], false,
		s.hardcore ? "Здоровье тает от сильного голода и депрессии. На нуле — смерть." : "Здоровье тает от сильного голода и депрессии. На нуле — спячка.");
	const e = envLevels(s);
	add("grime", e.grime, ["Пыльно", "Грязно", "Захламлено", "Свалка"], false,
		`${s.env.rootNotes} ${pluralRu(s.env.rootNotes, ["заметка лежит", "заметки лежат", "заметок лежат"])} в корне хранилища. Разложите по папкам.`);
	add("nausea", e.nausea, ["Подташнивает", "Тошнота", "Сильная тошнота", "Отравление"], false,
		`${s.env.unresolved} ${pluralRu(s.env.unresolved, ["ссылка ведёт", "ссылки ведут", "ссылок ведут"])} в никуда. Создайте эти заметки или уберите ссылки.`);
	add("stress", e.stress, ["Беспокойство", "Стресс", "Сильный стресс", "Завал"], false,
		`${s.env.tasksOpen} открытых задач. Закрывайте — [x].`);
	add("lonely", e.lonely, ["Одиноко", "Одиночество", "Тоска по связям", "Изоляция"], false,
		`${s.env.orphans} ${pluralRu(s.env.orphans, ["заметка", "заметки", "заметок"])} без единой ссылки. Свяжите их.`);
	const hour = new Date(now).getHours();
	if (w.streak > 0 && w.today === 0 && hour >= 19) {
		add("anxiety", hour >= 23 ? 4 : hour >= 22 ? 3 : hour >= 21 ? 2 : 1, ["Тревожно", "Тревога", "Сильная тревога", "Паника"], false,
			`Серия ${w.streak} ${pluralRu(w.streak, ["день", "дня", "дней"])} сгорит в полночь. Хватит пары строк.`);
	}
	const wd = withdrawal(s, now);
	if (wd > 0) add("coffee", wd < 2 ? 1 : wd < 4 ? 2 : wd < 7 ? 3 : 4, ["Хочет кофе", "Ломка", "Сильная ломка", "Невыносимая ломка"], false,
		"Кофеману с утра нужна хоть строчка. Напишите что-нибудь.");

	const ti = w.trainIdle;
	if (ti !== undefined && Number.isFinite(ti) && ti >= 3) {
		add("stiff", ti >= 14 ? 4 : ti >= 8 ? 3 : ti >= 5 ? 2 : 1, ["Засиделся", "Затёк", "Ломит спину", "Окостенел"], false,
			`${ti} ${pluralRu(ti, ["день", "дня", "дней"])} без тренировки. Запишите её в заметке дня: «- Отжимания: Заходов 3 по 15».`);
	}

	add("stuffed", lv(n.stuffed, [10, 35, 65, 90]), ["Сыт", "Наелся", "Объелся", "Пир горой"], true,
		"Слова сверх нормы: пока сытость не пройдёт, голод почти не растёт.");
	const insp = inspired(s, now) as Lv;
	if (insp) add("inspired", insp, ["Вдохновлён", "Очень вдохновлён", "", ""], true, "Цель дня выполнена или создано 3+ заметки: опыт +20 %.");
	if (ti === 0) add("fit", (w.trainStreak ?? 0) >= 5 ? 2 : 1, ["Бодр", "Полон сил"], true, "Сегодня была тренировка. Костёр горит!");
	if (s.asleep && !s.hibernating) add("sleep", 1, ["Спит"], true, "Сон снимает усталость.");
	if (!out.some((m) => !m.good) && n.health > 90) add("content", 1, ["Доволен"], true, "Всё хорошо. Так держать!");

	return out.sort((a, b) => Number(a.good) - Number(b.good) || b.level - a.level);
}

// ------------------------------------------------------------ simulation

function xpMul(s: SurvivorState, t: number): number {
	const hour = new Date(t).getHours();
	let m = has(s, "fast") ? 1.3 : has(s, "slow") ? 0.75 : 1;
	if (has(s, "lark") && hour >= 5 && hour < 11) m *= 1.25;
	if (has(s, "nightowl") && (hour >= 21 || hour < 3)) m *= 1.25;
	if (inspired(s, t)) m *= 1.2;
	const n = s.needs;
	const load = lv(n.hunger, NEED_TH) + lv(n.boredom, NEED_TH) + lv(n.unhappy, NEED_TH) + lv(n.fatigue, NEED_TH) + envLoad(s);
	return m * Math.max(0.5, 1 - 0.04 * load);
}

function gain(s: SurvivorState, skill: SkillId, base: number, t: number) {
	if (base <= 0) return;
	const before = skillLevel(s.xp[skill]);
	s.xp[skill] += base * xpMul(s, t);
	const after = skillLevel(s.xp[skill]);
	if (after > before) log(s, t, `Навык «${SKILLS.find((k) => k.id === skill)!.name}» — уровень ${after}!`);
}

/** Journal warnings; fatigue only near the limit (being tired by night is normal). */
const WARN: { key: keyof Needs; at: number; text: string }[] = [
	{ key: "hunger", at: 75, text: "Очень проголодался." },
	{ key: "boredom", at: 75, text: "Умирает от скуки." },
	{ key: "unhappy", at: 75, text: "Совсем пал духом." },
	{ key: "fatigue", at: 95, text: "Валится с ног от усталости." },
];

function step(s: SurvivorState, t: number, h: number) {
	const n = s.needs;
	if (s.hibernating) return;
	const hour = new Date(t).getHours();
	const writing = s.lastWords > 0 && t - s.lastWords < 30 * 60_000;
	if (n.fatigue >= 98 && !writing) s.nap = true;
	if (s.nap && n.fatigue < 40) s.nap = false;
	const wasAsleep = s.asleep;
	s.asleep = !writing && (inSleepHours(s, hour) || s.nap);
	if (s.asleep && !wasAsleep && s.nap) log(s, t, "Рухнул от усталости прямо днём.");

	const before = { ...n };
	const hungerMul = (has(s, "glutton") ? 1.4 : has(s, "smalleater") ? 0.7 : 1) * (n.stuffed > 0 ? 0.3 : 1);
	n.hunger += (100 / 48) * h * hungerMul * (s.asleep ? 0.6 : 1);
	n.fatigue += s.asleep ? -14 * h : (100 / 18) * h * (has(s, "diligent") ? 0.75 : 1);
	n.boredom += (100 / 48) * h * (1 - 0.04 * skillLevel(s.xp.explore)) * (s.asleep ? 0.3 : 1);
	n.stuffed -= 8 * h;

	let sad = 0;
	if (n.boredom >= 75) sad += 2.5;
	if (n.hunger >= 75) sad += 1.5;
	if (withdrawal(s, t) > 0) sad += 1;
	if (envLoad(s) >= 6) sad += 1;
	if (sad > 0) n.unhappy += sad * h * (has(s, "optimist") ? 0.6 : has(s, "pessimist") ? 1.5 : 1);
	else if (n.boredom < 40 && n.hunger < 50) n.unhappy -= 3 * h;

	let loss = (n.hunger >= 90 ? 0.7 : 0) + (n.unhappy >= 90 ? 0.3 : 0) + (n.fatigue >= 99 ? 0.2 : 0);
	loss *= has(s, "tough") ? 0.6 : has(s, "fragile") ? 1.5 : 1;
	if (loss > 0) n.health -= loss * h;
	else n.health += h;

	for (const k of Object.keys(n) as (keyof Needs)[]) n[k] = clamp(n[k]);

	const today = dayKey(t);
	for (const w of WARN) {
		if (before[w.key] < w.at && n[w.key] >= w.at && s.flags[w.key] !== today) {
			s.flags[w.key] = today;
			log(s, t, w.text);
		}
	}

	if (n.health <= 0) {
		if (s.hardcore) {
			const cause = n.hunger >= 90 ? "голода" : n.unhappy >= 90 ? "тоски" : "истощения";
			s.dead = { at: t, cause };
			s.asleep = false;
			log(s, t, `Умер от ${cause}. Прожил ${daysAlive(s, t)} ${pluralRu(daysAlive(s, t), ["день", "дня", "дней"])}.`);
		} else {
			s.hibernating = true;
			log(s, t, "Силы кончились — впал в спячку. Напишите что-нибудь, чтобы разбудить.");
		}
	}
}

/** Runs time forward to `now` (at most 90 days at once). */
export function advance(s: SurvivorState, now: number) {
	if (s.dead || now <= s.lastTick) return;
	let t = Math.max(s.lastTick, now - 90 * DAY);
	while (t < now && !s.dead) {
		const dt = Math.min(STEP, now - t);
		t += dt;
		step(s, t, dt / HOUR);
	}
	s.lastTick = now;
}

/** Words written: food, a little fun, writing XP. */
export function eat(s: SurvivorState, words: number, goal: number, now: number) {
	if (s.dead || !(words > 0)) return;
	advance(s, now);
	const n = s.needs;
	if (s.hibernating) {
		s.hibernating = false;
		n.health = Math.max(n.health, 35);
		n.hunger = Math.min(n.hunger, 70);
		log(s, now, "Проснулся после спячки. Есть хочется!");
	}
	const g = goal > 0 ? goal : 500;
	const food = words * (80 / g) * (1 + 0.04 * skillLevel(s.xp.write));
	const ate = Math.min(n.hunger, food);
	n.hunger -= ate;
	n.stuffed = clamp(n.stuffed + (food - ate) * 0.5);
	n.boredom = clamp(n.boredom - (words / g) * 25);
	const hour = new Date(now).getHours();
	if (inSleepHours(s, hour)) n.fatigue = clamp(n.fatigue + words * 0.02);
	s.asleep = false;
	gain(s, "write", words / 10, now);
	s.eaten += words;
	s.lastWords = now;
	s.coffeeDay = dayKey(now);
}

export function goalMet(s: SurvivorState, now: number) {
	if (s.dead) return;
	advance(s, now);
	s.needs.unhappy = clamp(s.needs.unhappy - 20);
	if (s.goalDay !== dayKey(now)) log(s, now, "Цель дня выполнена — сыт и доволен.");
	s.goalDay = dayKey(now);
}

export function noteCreated(s: SurvivorState, now: number) {
	if (s.dead) return;
	advance(s, now);
	s.needs.boredom = clamp(s.needs.boredom - 20 * (has(s, "curious") ? 1.5 : 1));
	const today = dayKey(now);
	if (s.notesDay !== today) {
		s.notesDay = today;
		s.notesToday = 0;
	}
	s.notesToday++;
	if (s.notesToday === 3) log(s, now, "Три новые заметки за день — вдохновение!");
	gain(s, "explore", 10, now);
}

/** A fresh vault scan: environment moodles and XP for new links, sorting and tags. */
export function observe(s: SurvivorState, env: Env, snap: Snapshot, now: number) {
	s.env = { ...env };
	if (s.dead) return;
	const prev = s.snap;
	s.snap = { ...snap };
	if (!prev) return;
	gain(s, "link", Math.max(0, snap.links - prev.links) * 4, now);
	gain(s, "order", (Math.max(0, snap.organized - prev.organized) + Math.max(0, prev.rootNotes - snap.rootNotes)) * 4, now);
	gain(s, "explore", Math.max(0, snap.tags - prev.tags) * 12, now);
}

// ------------------------------------------------------------------ room

/** The room is drawn with tiny characters: 180 × 72 cells (world 180 × 120 units). */
export const RW = 180;
export const RH = 72;

export type Pose = "dead" | "hibernate" | "sleep" | "write" | "panic" | "sick" | "sad" | "happy" | "tired" | "hungry" | "idle";

export function poseOf(s: SurvivorState, now: number, ms: Moodle[]): Pose {
	const lvl = (id: string) => ms.find((m) => m.id === id)?.level ?? 0;
	if (s.dead) return "dead";
	if (s.hibernating) return "hibernate";
	if (s.asleep) return "sleep";
	if (s.lastWords > 0 && now - s.lastWords < 4000) return "write";
	if (lvl("anxiety") >= 2 || lvl("coffee") >= 3) return "panic";
	if (lvl("nausea") >= 3 || lvl("health") >= 2) return "sick";
	if (lvl("unhappy") >= 2) return "sad";
	if (lvl("hunger") >= 3) return "hungry";
	if (lvl("fatigue") >= 3) return "tired";
	if (ms.some((m) => m.good && m.id !== "sleep")) return "happy";
	return "idle";
}

export const POSE_TEXT: Record<Pose, string> = {
	dead: "Покоится с миром",
	hibernate: "В спячке — напишите хоть строчку, чтобы разбудить",
	sleep: "Спит",
	write: "Пишет вместе с вами…",
	panic: "Мечется по комнате, схватившись за голову",
	sick: "Сидит, согнувшись: ему плохо",
	sad: "Уронил голову на стол",
	happy: "Стоит и радостно машет руками",
	tired: "Клюёт носом за столом",
	hungry: "Держится за живот: голоден",
	idle: "Сидит за столом, ждёт слов",
};

/** What he's thinking, in words: the most pressing moodle, or "" for none. */
export function thoughtOf(ms: Moodle[], pose: Pose): string {
	if (pose === "write" || pose === "dead") return "";
	if (pose === "sleep" || pose === "hibernate") return pose === "hibernate" ? "Zzz… разбуди меня словами" : "Zzz…";
	const THOUGHTS: Record<string, string> = {
		anxiety: "Серия сгорит! Пиши скорее!",
		coffee: "Кофе… то есть строчку!",
		hunger: "Есть хочется… напиши что-нибудь",
		health: "Мне совсем плохо…",
		unhappy: "Мне грустно…",
		nausea: "Тошнит от ссылок в никуда",
		fatigue: "Глаза слипаются…",
		boredom: "Скучно… хочу новую заметку",
		grime: "Ну и бардак в корне…",
		stress: "Столько задач висит…",
		lonely: "Заметкам одиноко без ссылок",
		stiff: "Спина затекла… пора размяться",
		fit: "После тренировки хоть горы сворачивай!",
		inspired: "Вдохновение прёт!",
		stuffed: "Ох, наелся слов!",
		content: "Хорошо-то как!",
	};
	const bad = ms.filter((m) => !m.good);
	const top = bad.length ? bad[0] : ms.find((m) => m.id !== "sleep");
	return top ? (THOUGHTS[top.id] ?? "") : "";
}

// Ink levels: the person is the darkest thing in the room.
const INK = { person: 1, far: 0.8, wood: 0.62, dark: 0.72, soft: 0.42, faint: 0.22, glass: 0.04 };

/** A body as joints (world units). n = near side, f = far side. */
interface Body {
	head: Pt;
	neck: Pt;
	hip: Pt;
	elbowN: Pt;
	handN: Pt;
	elbowF: Pt;
	handF: Pt;
	kneeN: Pt;
	ankleN: Pt;
	toeN: Pt;
	kneeF: Pt;
	ankleF: Pt;
	toeF: Pt;
}

const add = (p: Pt, dx: number, dy: number): Pt => [p[0] + dx, p[1] + dy];
const mix = (a: Pt, b: Pt, t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

function drawBody(r: Raster, b: Body) {
	const shoulder = mix(b.neck, b.hip, 0.12);
	// Far limbs first, a shade lighter, so the silhouette reads in depth.
	r.line([add(b.hip, -1, 0), b.kneeF, b.ankleF], 1.9, INK.far);
	r.capsule(b.ankleF, b.toeF, 1.3, INK.far);
	r.line([shoulder, b.elbowF, b.handF], 1.4, INK.far);
	r.disk(b.handF[0], b.handF[1], 1.6, INK.far);
	// Torso, neck, head.
	r.capsule(b.hip, mix(b.hip, b.neck, 0.55), 4, INK.person);
	r.capsule(mix(b.hip, b.neck, 0.45), shoulder, 3.6, INK.person);
	r.capsule(shoulder, b.neck, 1.6, INK.person);
	r.disk(b.head[0], b.head[1], 5, INK.person);
	// Near limbs.
	r.line([add(b.hip, 1, 0), b.kneeN, b.ankleN], 2, INK.person);
	r.capsule(b.ankleN, b.toeN, 1.4, INK.person);
	r.line([shoulder, b.elbowN, b.handN], 1.5, INK.person);
	r.disk(b.handN[0], b.handN[1], 1.7, INK.person);
}

/** Sitting on the chair, facing the desk (right). */
function sitting(t: number, pose: Pose): Body {
	const hip: Pt = [89, 73];
	let neck: Pt = [91, 51];
	let head: Pt = [93.5, 44.5];
	let elbowN: Pt = [98, 63];
	let handN: Pt = [110, 68];
	let elbowF: Pt = [97, 62];
	let handF: Pt = [106, 67.5];
	if (pose === "write") {
		head = [95, 46];
		const k = [0, 1, 2, 3, 2, 1][t % 6] / 3;
		handN = [112 + k * 10, 67.5 - (t % 2) * 0.6];
		elbowN = [100 + k * 5, 63.5];
	} else if (pose === "sad") {
		neck = [99, 58];
		head = [105.5, 62.5];
		elbowN = [104, 67];
		handN = [114, 67.5];
		elbowF = [103, 66.5];
		handF = [112, 67];
	} else if (pose === "hungry") {
		elbowN = [96, 64];
		handN = [95, 66.5];
		head = t % 10 < 5 ? [93.5, 44.5] : [94.5, 45.5];
	} else if (pose === "tired") {
		const nod = t % 8 < 3;
		head = nod ? [96, 48.5] : [93.5, 44.5];
		neck = nod ? [92.5, 52.5] : neck;
	} else if (pose === "sick") {
		neck = [95, 54];
		head = [99.5, 48.5];
		elbowN = [100, 60];
		handN = [102.5, 50.5]; // hand to the mouth
		elbowF = [95, 63];
		handF = [94, 66.5]; // the other on the stomach
	} else {
		// Idle: looks around now and then.
		if (t % 20 >= 16) head = [92, 44.5];
	}
	return {
		head, neck, hip, elbowN, handN, elbowF, handF,
		kneeN: [104, 74.5], ankleN: [105, 94], toeN: [111, 95],
		kneeF: [103, 74], ankleF: [102, 94], toeF: [108, 95],
	};
}

/** Standing at x, walking phase w (0 = still). */
function standing(x: number, w: number): Body {
	const swing = Math.sin(w) * 5;
	return {
		head: [x + 1, 41.5],
		neck: [x, 49],
		hip: [x, 71],
		elbowN: [x + 3, 61], handN: [x + 4, 70],
		elbowF: [x - 2, 61], handF: [x - 3, 70],
		// Feet a little apart even when still, so both legs show.
		kneeN: [x + 2.5 + swing / 2, 83], ankleN: [x + 4 + swing, 94.5], toeN: [x + swing + 9, 95.5],
		kneeF: [x - 2.5 - swing / 2, 83], ankleF: [x - 4 - swing, 94.5], toeF: [x - swing + 1, 95.5],
	};
}

/** One frame of the room (RW × RH characters). */
export function roomFrame(s: SurvivorState, now: number, tick: number, w: WriteInfo): string {
	const r = new Raster(RW, RH);
	const ms = moodles(s, now, w);
	const pose = poseOf(s, now, ms);
	if (pose === "dead") return graveScene(r, s, tick);
	const lvl = (id: string) => ms.find((m) => m.id === id)?.level ?? 0;
	const date = new Date(now);
	const hour = date.getHours();
	const night = hour < 7 || hour >= 21;
	const inBed = pose === "sleep" || pose === "hibernate";
	const H = r.height;

	// Room: outline, floor, baseboard, floorboards.
	r.frame(0, 0, RW, H, 0.7, INK.soft);
	r.rect(0.7, 96, RW - 0.7, H - 0.7, 0.07);
	r.rect(0.7, 95, RW - 0.7, 97, INK.soft);
	for (const y of [104, 112]) r.rect(0.7, y, RW - 0.7, y + 0.5, INK.faint);

	// Window with sky.
	r.rect(12, 12, 52, 50, INK.glass);
	r.clip([14, 14, 50, 48]);
	if (night) {
		for (let i = 0; i < 26; i++) {
			const sx = 14 + noise(i, 1, 9) * 36;
			const sy = 14 + noise(i, 2, 9) * 34;
			if (noise(i, Math.floor(tick / 3), 4) > 0.3) r.disk(sx, sy, 0.45, 0.75);
		}
		r.disk(23, 22, 4.5, 0.95);
		r.disk(25.2, 20.8, 4.1, INK.glass);
	} else {
		r.disk(42, 22, 4, 0.95);
		for (let k = 0; k < 8; k++) {
			const a = (k / 8) * Math.PI * 2 + tick * 0.05;
			r.capsule([42 + Math.cos(a) * 6, 22 + Math.sin(a) * 6], [42 + Math.cos(a) * 8, 22 + Math.sin(a) * 8], 0.35, 0.8);
		}
		const cx = 10 + ((tick * 0.4) % 50);
		for (const [dx, dy, rr] of [[0, 0, 3], [3.5, -1.5, 3.5], [7, 0, 3], [3.5, 1, 3]] as const) r.disk(cx + dx, 38 + dy, rr, 0.5);
	}
	r.clip(null);
	r.frame(12, 12, 52, 50, 2, INK.wood);
	r.rect(31, 12, 33, 50, INK.wood);
	r.rect(12, 30, 52, 32, INK.wood);
	r.rect(10, 50, 54, 52.5, INK.dark);

	// Digital clock with real time.
	r.frame(60, 10, 100, 25, 1.2, INK.wood);
	const hh = String(hour).padStart(2, "0");
	const mm = String(date.getMinutes()).padStart(2, "0");
	const clock = `${hh}${tick % 2 ? ":" : " "}${mm}`;
	r.text(clock, 80 - Raster.textWidth(clock, 1.8) / 2, 13, 1.8, 0.9);

	// Calendar: day of life.
	r.rect(106, 10, 128, 36, 0.12);
	r.frame(106, 10, 128, 36, 1, INK.wood);
	r.rect(106, 10, 128, 16, INK.soft);
	for (const x of [110, 117, 124]) r.capsule([x, 8], [x, 12], 0.6, INK.dark);
	const day = String(Math.min(999, daysAlive(s, now)));
	r.text(day, 117 - Raster.textWidth(day, 1.6) / 2, 20, 1.6, 0.9);

	// Bookshelf: books appear as the vault grows (bottom shelf first).
	r.frame(136, 8, 175, 64, 1.5, INK.wood);
	const shelves = [26, 45, 64];
	for (const y of shelves.slice(0, 2)) r.rect(136, y - 0.8, 175, y + 0.8, INK.wood);
	const books = Math.min(42, Math.round((42 * Math.log1p(s.env.notes)) / Math.log1p(3000)));
	let placed = 0;
	for (let sh = 2; sh >= 0 && placed < books; sh--) {
		const floor = shelves[sh] - (sh === 2 ? 1.5 : 0.8);
		let x = 138;
		while (x < 172 && placed < books) {
			const bw = 2 + noise(placed, 5, 5) * 1.6;
			const bh = 10 + noise(placed, 6, 6) * 6;
			if (x + bw > 173) break;
			const lean = placed % 9 === 8;
			if (lean) r.poly([[x, floor], [x + bw, floor], [x + bw + 3, floor - bh + 1], [x + 3 - 0.2, floor - bh + 1]], 0.55);
			else r.rect(x, floor - bh, x + bw, floor, [0.48, 0.66, 0.56][placed % 3]);
			x += bw + (lean ? 3.4 : 0.45);
			placed++;
		}
	}

	// Cobwebs after two quiet days (and in hibernation).
	const quiet = now - Math.max(s.lastWords, s.born) > 2 * 24 * HOUR;
	if (quiet || pose === "hibernate") {
		for (const [ox, dir] of [[1, 1], [RW - 1, -1]] as const) {
			const spokes: Pt[] = [[ox + dir * 16, 1], [ox + dir * 13, 8], [ox + dir * 7, 13], [ox + dir * 1, 16]];
			for (const p of spokes) r.capsule([ox, 1], p, 0.2, INK.soft);
			for (const f of [0.4, 0.75]) r.line(spokes.map((p) => mix([ox, 1], p, f)), 0.18, INK.soft);
		}
		const sy = 14 + (tick % 8 < 4 ? 0 : 2);
		r.capsule([RW - 10, 1], [RW - 10, sy], 0.15, INK.soft);
		r.disk(RW - 10, sy + 1, 1.1, 0.9);
	}

	// Bed: headboard on the left.
	r.rect(4, 60, 8, 96, INK.wood);
	r.disk(6, 60, 2, INK.wood);
	r.rect(58, 74, 62, 96, INK.wood);
	r.rect(4, 84, 62, 88, INK.wood);
	r.rect(8, 78, 58, 84, INK.soft);
	r.ellipse(16, 76.5, 7, 2.8, 0.55);

	// Rug.
	r.ellipse(122, 103, 42, 4.5, INK.soft);
	r.ellipse(122, 103, 38, 3.2, INK.faint);

	// Bin; crumpled notes from the vault root pile up in and around it.
	r.rect(156, 81, 174, 83, INK.dark);
	r.poly([[157, 83], [173, 83], [171, 96], [159, 96]], INK.soft);
	for (const x of [161, 165, 169]) r.capsule([x, 85], [x - 0.5, 94], 0.3, INK.wood);
	const balls = Math.min(18, Math.ceil(s.env.rootNotes / 2));
	const SPOTS: Pt[] = [[160, 79], [165, 78.5], [170, 79], [162.5, 76], [167.5, 75.5], [152, 94], [176, 94], [148, 95], [164, 72.5], [155, 99.5], [143, 98.5], [170, 100], [150, 101], [138, 96], [176, 101], [158, 104], [132, 99], [166, 106]];
	for (let i = 0; i < balls; i++) {
		const [bx, by] = SPOTS[i];
		r.disk(bx, by, 2.2, 0.82);
		r.capsule([bx - 1, by - 0.5], [bx + 0.8, by + 0.6], 0.25, 0.35);
	}
	if (lvl("grime") >= 3) for (let k = 0; k < 4; k++) r.disk(152 + noise(k, tick, 1) * 26, 66 + noise(k, tick, 2) * 14, 0.5, 0.95);

	// Night light from the lamp, under everything on the desk.
	if (night && !inBed) r.poly([[129, 57], [140, 54], [154, 69], [114, 69]], 0.16);

	// Desk with a drawer, a stack of pages (grows with today's words) and a lamp.
	r.rect(100, 69, 152, 72, INK.dark);
	r.rect(102, 72, 105, 96, INK.wood);
	r.rect(147, 72, 150, 96, INK.wood);
	r.frame(126, 72, 146, 81, 1, INK.wood);
	r.disk(136, 76.5, 0.9, INK.dark);
	const prog = w.goal > 0 ? Math.min(1, w.today / w.goal) : w.today > 0 ? 1 : 0;
	const stack = 0.6 + prog * 6;
	for (let k = 0; k < Math.ceil(stack / 0.9); k++) {
		const y1 = 69 - k * 0.9;
		r.rect(113 + (k % 2) * 0.6, Math.max(69 - stack, y1 - 0.9), 127 + (k % 2) * 0.6, y1, k % 2 ? 0.78 : 0.9);
	}
	r.ellipse(146, 68.3, 4, 1.1, INK.dark);
	r.line([[146, 68], [142, 58], [135, 53]], 0.6, INK.dark);
	r.poly([[128, 50], [137, 47.5], [140.5, 54], [130, 57.5]], 0.88);

	// Chair.
	r.rect(80, 54, 83, 79, INK.wood);
	r.rect(80, 76, 98, 79, INK.wood);
	r.rect(81, 79, 83, 96, INK.wood);
	r.rect(95, 79, 97, 96, INK.wood);

	// The person.
	if (inBed) {
		const b: Body = {
			head: [15, 72.5], neck: [21, 74.5], hip: [38, 76.5],
			elbowN: [28, 77], handN: [34, 77], elbowF: [27, 76.5], handF: [33, 76.5],
			kneeN: [47, 76], ankleN: [55, 77], toeN: [56.5, 74], kneeF: [47, 77], ankleF: [55, 78], toeF: [56.5, 75],
		};
		drawBody(r, b);
		// Blanket over the body, rising and falling with breath.
		const breath = tick % 4 < 2 ? 0 : 0.6;
		r.poly([[22, 84], [22, 76], [30, 72.5 - breath], [44, 73], [56, 72.5], [58, 76], [58, 84]], 0.5);
		r.capsule([22, 76], [30, 72.5 - breath], 0.4, 0.7);
		r.line([[30, 72.5 - breath], [44, 73], [56, 72.5]], 0.4, 0.7);
		// Z's drift up from the pillow.
		for (let k = 0; k < 3; k++) {
			const ph = (tick + k * 4) % 12;
			const px = pose === "hibernate" ? 1.4 : 0.9 + k * 0.25;
			if (ph < 10) r.text("Z", 20 + ph * 1.6 + k * 2, 62 - ph * 2.2, px, 0.9);
		}
	} else if (pose === "happy") {
		const b = standing(66, 0);
		const up = tick % 4 < 2;
		const hop = tick % 4 === 1 ? -1.5 : 0;
		const lift = (p: Pt): Pt => add(p, 0, hop);
		drawBody(r, {
			...b,
			head: lift(b.head), neck: lift(b.neck), hip: lift(b.hip),
			elbowN: lift([72, 44]), handN: lift(up ? [75, 34] : [77, 37]),
			elbowF: lift([60, 44]), handF: lift(up ? [57, 34] : [55, 37]),
			kneeN: lift(b.kneeN), kneeF: lift(b.kneeF),
		});
	} else if (pose === "panic") {
		const ping = Math.abs(((tick * 2) % 24) - 12) / 12;
		const x = 54 + ping * 18;
		const b = standing(x, tick * 1.2);
		// Elbows out, hands clutching the head.
		drawBody(r, { ...b, elbowN: [x + 10, 38], handN: [x + 6.8, 42], elbowF: [x - 9, 38], handF: [x - 5, 42] });
		if (tick % 2) {
			r.capsule([x + 1, 27], [x + 1, 31], 0.6, 1);
			r.disk(x + 1, 33.2, 0.6, 1);
			r.disk(x + 8, 36, 0.6, 0.8);
			r.disk(x - 7, 39, 0.6, 0.8);
		}
	} else {
		drawBody(r, sitting(tick, pose));
		if (pose === "write") {
			// The pen, and specks of ink.
			const hand = sitting(tick, pose).handN;
			r.capsule(hand, add(hand, 3, -3), 0.35, 1);
			if (tick % 2) r.disk(hand[0] + 4 + (tick % 3), 64 - (tick % 3), 0.4, 0.9);
		}
		if (pose === "sick") {
			for (let k = 0; k < 3; k++) {
				const y = 40 - ((tick + k * 3) % 9) * 1.4;
				r.line([[106 + k * 2, y], [107.5 + k * 2, y - 1.5], [106 + k * 2, y - 3]], 0.3, 0.6);
			}
		}
		if (pose === "tired" && tick % 8 >= 3) r.text("Z", 101, 34 - (tick % 8), 0.8, 0.8);
	}

	return r.toString();
}

function graveScene(r: Raster, s: SurvivorState, t: number): string {
	const H = r.height;
	for (let i = 0; i < 70; i++) if (noise(i, Math.floor(t / 3), 2) > 0.35) r.disk(noise(i, 1, 1) * RW, noise(i, 2, 1) * 60, 0.45, 0.7);
	r.disk(150, 20, 7, 0.95);
	r.disk(153.5, 18, 6.5, 0);
	r.rect(0, 90, RW, H, 0.14);
	for (let x = 1; x < RW; x += 1.7) {
		const hgt = 2 + noise(Math.round(x * 3), 4, 4) * 3.5;
		const sway = Math.sin(t * 0.4 + x) * 0.6;
		r.capsule([x, 90.5], [x + sway, 90.5 - hgt], 0.25, 0.55);
	}
	// Mound, stone with a rounded top, carved letters.
	r.ellipse(90, 93, 30, 5, INK.soft);
	r.rect(70, 42, 110, 91, INK.wood);
	r.disk(90, 42, 20, INK.wood);
	r.frame(73, 45, 107, 88, 0.6, INK.dark);
	r.text("RIP", 90 - Raster.textWidth("RIP", 3) / 2, 34, 3, 0.1);
	const days = String(Math.min(9999, daysAlive(s, s.dead!.at)));
	r.text(days, 90 - Raster.textWidth(days, 2.2) / 2, 60, 2.2, 0.1);
	// Flowers.
	for (const [fx, fy] of [[64, 92], [116, 92], [122, 94]] as const) {
		r.capsule([fx, fy], [fx, fy - 6], 0.3, 0.6);
		r.disk(fx, fy - 7, 1.5, 0.9);
	}
	return r.toString();
}
