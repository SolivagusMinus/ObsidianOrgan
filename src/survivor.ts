// The vault's resident: a little ASCII writer who lives on the words you write.
// A tamagotchi with moodles, traits and skills. Pure: no Obsidian dependency.
//
// Time runs for real, also while Obsidian is closed: advance() catches up in
// 10-minute steps, so sleeping at night and starving over a weekend both work.

import { Canvas, noise } from "./ascii";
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

	add("stuffed", lv(n.stuffed, [10, 35, 65, 90]), ["Сыт", "Наелся", "Объелся", "Пир горой"], true,
		"Слова сверх нормы: пока сытость не пройдёт, голод почти не растёт.");
	const insp = inspired(s, now) as Lv;
	if (insp) add("inspired", insp, ["Вдохновлён", "Очень вдохновлён", "", ""], true, "Цель дня выполнена или создано 3+ заметки: опыт +20 %.");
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

export const RW = 72;
export const RH = 22;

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
	panic: "Мечется: что-то срочное!",
	sick: "Плохо себя чувствует",
	sad: "Грустит",
	happy: "Доволен жизнью",
	tired: "Клюёт носом",
	hungry: "Голодный, ждёт слов",
	idle: "Сидит за столом, ждёт слов",
};

/** What he's thinking, in words: the most pressing moodle, or "" for none. */
export function thoughtOf(ms: Moodle[], pose: Pose): string {
	if (pose === "write" || pose === "dead") return "";
	if (pose === "sleep" || pose === "hibernate") return pose === "hibernate" ? "Zzz... разбуди меня словами" : "Zzz...";
	const THOUGHTS: Record<string, string> = {
		anxiety: "Серия сгорит! Пиши скорее!",
		coffee: "Кофе... то есть строчку!",
		hunger: "Есть хочется... напиши что-нибудь",
		health: "Мне совсем плохо...",
		unhappy: "Мне грустно...",
		nausea: "Тошнит от ссылок в никуда",
		fatigue: "Глаза слипаются...",
		boredom: "Скучно... хочу новую заметку",
		grime: "Ну и бардак в корне...",
		stress: "Столько задач висит...",
		lonely: "Заметкам одиноко без ссылок",
		inspired: "Вдохновение прёт!",
		stuffed: "Ох, наелся слов!",
		content: "Хорошо-то как!",
	};
	const bad = ms.filter((m) => !m.good);
	const top = bad.length ? bad[0] : ms.find((m) => m.id !== "sleep");
	return top ? (THOUGHTS[top.id] ?? "") : "";
}

/** Draws lines; spaces are transparent unless `solid`. */
function spr(c: Canvas, x: number, y: number, lines: string[], solid = false) {
	lines.forEach((l, i) => c.put(x, y + i, solid ? l : l.replace(/ /g, "\u0000")));
}

/** Splits text into lines of at most `w` characters. */
function wrap(text: string, w: number): string[] {
	const out: string[] = [];
	let line = "";
	for (const word of text.split(" ")) {
		if (line && line.length + 1 + word.length > w) {
			out.push(line);
			line = word;
		} else line = line ? `${line} ${word}` : word;
	}
	if (line) out.push(line);
	return out;
}

/** One frame of the room (RW × RH). */
export function roomFrame(s: SurvivorState, now: number, tick: number, w: WriteInfo): string {
	const c = new Canvas(RW, RH);
	const ms = moodles(s, now, w);
	const pose = poseOf(s, now, ms);
	if (pose === "dead") return grave(c, s, tick);
	const lvl = (id: string) => ms.find((m) => m.id === id)?.level ?? 0;
	const date = new Date(now);
	const hour = date.getHours();
	const night = hour < 7 || hour >= 21;
	const inBed = pose === "sleep" || pose === "hibernate";

	// Walls, floor line, floor.
	c.put(0, 0, " " + "_".repeat(RW - 2) + " ");
	for (let y = 1; y < RH - 1; y++) {
		c.put(0, y, "|");
		c.put(RW - 1, y, "|");
	}
	c.put(1, 17, "_".repeat(RW - 2));
	c.put(0, RH - 1, "|" + "_".repeat(RW - 2) + "|");

	// Window with four panes: sun and clouds by day, moon and stars at night.
	spr(c, 2, 1, [
		" ________________ ",
		"| .------------. |",
		"| |     |      | |",
		"| |     |      | |",
		"| |-----+------| |",
		"| |     |      | |",
		"| '-----'------' |",
		"|________________|",
	], true);
	const panes: [number, number][] = [];
	for (const y of [3, 4, 6]) for (let x = 5; x <= 16; x++) if (x !== 10) panes.push([x, y]);
	if (night) {
		for (const [x, y] of panes) if (noise(x, y, Math.floor(tick / 3)) > 0.82) c.put(x, y, noise(x, y, 1) > 0.5 ? "." : "*");
		c.put(13, 3, "_");
		c.put(12, 4, "(");
		c.put(13, 4, "_");
	} else {
		c.put(12, 3, "\\|/");
		c.put(12, 4, "-O-");
		const cx = 3 + (Math.floor(tick / 5) % 16);
		for (let i = 0; i < 4; i++) {
			const x = cx + i;
			if (x >= 5 && x <= 16 && x !== 10) c.put(x, 6, "(__)"[i]);
		}
	}

	// Digital clock and the calendar (day of life).
	const hh = String(hour).padStart(2, "0");
	const mm = String(date.getMinutes()).padStart(2, "0");
	spr(c, 21, 1, [".---------.", `|  ${hh}${tick % 2 ? ":" : " "}${mm}  |`, "'---------'"], true);
	const day = String(daysAlive(s, now));
	spr(c, 33, 1, [".---------.", "|  ДЕНЬ   |", "|---------|", `|${day.padStart(Math.ceil((9 + day.length) / 2)).padEnd(9)}|`, "'---------'"], true);

	// Bookshelf: 3 shelves, books appear as the vault grows.
	spr(c, 45, 1, [
		" ________________________ ",
		"|                        |",
		"|                        |",
		"|========================|",
		"|                        |",
		"|                        |",
		"|========================|",
	], true);
	// Each book is "|X": a spine letter between dividers; tall ones get a lid.
	const books = Math.min(20, Math.round((20 * Math.log1p(s.env.notes)) / Math.log1p(3000)));
	const SPINES = "#H=IO#E=HI";
	for (let i = 0; i < books; i++) {
		const shelf = 1 - Math.floor(i / 10); // fill from the bottom shelf up
		const col = i % 10;
		const x = 47 + col * 2;
		const y = 3 + shelf * 3;
		c.put(x, y, "|" + SPINES[(i * 7) % SPINES.length] + "|");
		if (noise(i, 7, 7) > 0.4) c.put(x + 1, y - 1, "_");
	}
	if (!books) c.put(52, 5, "полка пуста");

	// Cobwebs after two quiet days (and in hibernation).
	const quiet = now - Math.max(s.lastWords, s.born) > 2 * 24 * HOUR;
	if (quiet || pose === "hibernate") {
		spr(c, 1, 1, ["\\_/", " \\"]);
		c.put(RW - 5, 1, "\\_/");
		const sy = 2 + (tick % 8 < 4 ? 0 : 1);
		for (let y = 2; y < sy + 1; y++) c.put(RW - 4, y, ":");
		c.put(RW - 4, sy + 1, "*");
	}

	// Bed (headboard on the left).
	spr(c, 1, 11, [
		" _                     ",
		"| |____________________",
		"| | ____               |",
		"| |(____)~~~~~~~~~~~~~~|",
		"| |____________________|",
		"|_|                  |_|",
	], true);
	if (inBed) {
		const face = pose === "hibernate" ? "(-_-)" : tick % 10 < 5 ? "(-.-)" : "(-o-)";
		c.put(4, 12, " .--.");
		c.put(4, 13, face + "  ");
		c.put(9, 14, "/~~~~~~~~\\~~~");
		const zs = pose === "hibernate" ? ["Z", "Z", "Z"] : ["z", "z", "Z"];
		for (let k = 0; k < 3; k++) {
			const ph = (tick + k * 3) % 9;
			if (ph < 8) c.put(9 + Math.floor(ph / 2), 11 - Math.floor(ph / 2.5), zs[k]);
		}
	}

	// Rug under the desk.
	c.put(25, 18, ".~~~~~~~~~~~~~~~~~~~~~~~~~~.");
	c.put(25, 19, "'~~~~~~~~~~~~~~~~~~~~~~~~~~'");

	// Waste bin; crumpled notes (vault root) pile up around it.
	spr(c, 60, 14, [" ______ ", "|      |", "|      |", " \\____/ "], true);
	const piles = Math.min(14, Math.ceil(s.env.rootNotes / 3));
	const SPOTS: [number, number][] = [[62, 14], [64, 14], [61, 13], [63, 13], [57, 17], [55, 18], [58, 19], [67, 18], [53, 19], [69, 19], [56, 19], [63, 13 - 1], [66, 19], [54, 17]];
	for (let i = 0; i < piles; i++) c.put(SPOTS[i][0], SPOTS[i][1], "@%&o"[i % 4]);
	if (lvl("grime") >= 3) for (let k = 0; k < 3; k++) c.put(54 + ((tick * 2 + k * 5) % 14), 15 + ((tick + k) % 3), "`");

	// The desk: paper fills with today's words, a lamp lit at night.
	const prog = w.goal > 0 ? Math.min(1, w.today / w.goal) : w.today > 0 ? 1 : 0;
	const ink = Math.round(prog * 8);
	spr(c, 26, 14, [
		"__________________________",
		"|                        |",
		"|_____|            |_____|",
	], true);
	spr(c, 27, 11, [" _ ", "/_\\", " | "], true);
	if (night && !inBed) spr(c, 26, 13, ["'  '"]);
	c.put(32, 14, "[" + "~".repeat(ink) + " ".repeat(8 - ink) + "]");
	const pct = `лист ${Math.round(prog * 100)}%`;
	c.put(39 - Math.floor(pct.length / 2) + 1, 15, pct);

	// The writer at the desk, or in bed.
	if (!inBed) person(c, pose, tick);

	// Thought bubble on top of everything.
	const thought = thoughtOf(ms, pose);
	if (thought) bubble(c, thought, inBed);

	return c.toString();
}

function bubble(c: Canvas, text: string, fromBed: boolean) {
	const lines = wrap(text, 22);
	const width = Math.max(...lines.map((l) => l.length)) + 4;
	const box = [
		"." + "-".repeat(width - 2) + ".",
		...lines.map((l) => "( " + l.padEnd(width - 4) + " )"),
		"'" + "-".repeat(width - 2) + "'",
	];
	// From bed: over the floor between the bed and the desk; at the desk: right of the head.
	const bx = fromBed ? 26 : Math.min(RW - 2 - width, 47);
	const by = fromBed ? 8 : 8;
	box.forEach((l, i) => c.put(bx, by + i, l));
	if (fromBed) {
		c.put(bx - 2, by + box.length - 1, "o");
		c.put(bx - 4, by + box.length, "o");
	} else {
		c.put(bx - 2, by + 2, "o");
		c.put(bx - 3, by + 3, "o");
	}
}

function person(c: Canvas, pose: Pose, t: number) {
	let x = 31; // the face's left edge
	const y = 6; // top of the head
	if (pose === "panic") x += [0, 1, 0, -1][t % 4];
	const hop = 0;
	const blink = t % 13 === 0;
	const [eyes, mouth] =
		pose === "write" ? ["v    v", " ---- "]
		: pose === "panic" ? ["O    O", "  {}  "]
		: pose === "sick" ? ["@    @", " ~~~~ "]
		: pose === "sad" ? ["T    T", " .--. "]
		: pose === "happy" ? ["^    ^", " \\__/ "]
		: pose === "tired" ? (t % 6 < 3 ? ["=    =", "  __  "] : ["-    o", "  __  "])
		: pose === "hungry" ? ["o    o", "  ~~  "]
		: blink ? ["-    -", "  __  "]
		: ["o    o", "  __  "];
	spr(c, x - 2, y + hop, [
		"   .------.   ",
		"  /        \\  ",
		` |  ${eyes}  | `,
		` |  ${mouth}  | `,
		"  \\        /  ",
		"   '-.__.-'   ",
	], true);
	// Neck, shoulders, arms resting on the desk.
	spr(c, x - 1, 12, ["  _|    |_  ", " /        \\ "]);

	if (pose === "happy") {
		// Waving both hands: \o  o/
		const up = t % 4 < 2;
		c.put(x - 5, y + (up ? 1 : 2), "\\o");
		c.put(x + 12, y + (up ? 1 : 2), "o/");
	} else if (pose === "panic") {
		// Hands on the head.
		c.put(x - 4, y + 2, "\\o");
		c.put(x + 11, y + 2, "o/");
		if (t % 2) {
			c.put(x - 5, y, "!");
			c.put(x + 14, y, "!");
			c.put(x + 13, y + 4, "'");
			c.put(x - 5, y + 5, "'");
		}
	} else if (pose === "write") {
		c.put(x - 2, 14, "o");
		// The pen hand scribbles across the paper.
		const px = 33 + (t % 7);
		c.put(px, 13, "o/");
		if (t % 2) c.put(px + 2 + (t % 2), 12, "'");
	} else {
		c.put(x - 2, 14, "o");
		c.put(x + 11, 14, "o");
	}

	if (pose === "sad") {
		if (t % 3 < 2) c.put(x + 2, y + 3 + (t % 3), "'");
		if ((t + 1) % 3 < 2) c.put(x + 7, y + 3 + ((t + 1) % 3), "'");
	}
	if (pose === "sick") {
		c.put(x - 4, y + 2 + (t % 2), "~");
		c.put(x + 13, y + 3 - (t % 2), "~");
	}
	if (pose === "tired" && t % 8 < 4) c.put(x + 12, y, "z");
	if (pose === "hungry" && t % 6 < 3) c.put(x + 12, 12, "урр~");
}

function grave(c: Canvas, s: SurvivorState, t: number): string {
	// Night sky, a gravestone, grass.
	for (let x = 0; x < RW; x++) for (let y = 0; y < 7; y++) if (noise(x, y, Math.floor(t / 4)) > 0.96) c.put(x, y, ".");
	spr(c, 58, 1, [" _", "(", " -"]);
	const cx = Math.floor(RW / 2);
	const name = s.name.slice(0, 17);
	const days = daysAlive(s, s.dead!.at);
	const lines = ["", "R . I . P .", "", name, "", `прожил ${days} ${pluralRu(days, ["день", "дня", "дней"])}`, `умер от ${s.dead!.cause}`, `съел ${Math.round(s.eaten)} ${pluralRu(Math.round(s.eaten), ["слово", "слова", "слов"])}`.slice(0, 19), ""];
	const W2 = 21;
	c.put(cx - 11, 3, "  " + "_".repeat(W2 - 2));
	c.put(cx - 11, 4, " /" + " ".repeat(W2 - 2) + "\\");
	for (let i = 0; i < lines.length; i++) {
		const txt = lines[i].slice(0, W2 - 2);
		const left = Math.floor((W2 - txt.length) / 2);
		c.put(cx - 11, 5 + i, "|" + " ".repeat(left) + txt + " ".repeat(W2 - txt.length - left) + "|");
	}
	c.put(cx - 11, 14, "|" + "_".repeat(W2) + "|");
	let grass = "";
	for (let x = 0; x < RW; x++) grass += noise(x, 15, Math.floor(t / 6)) > 0.5 ? "," : noise(x, 15, 1) > 0.6 ? "'" : "_";
	c.put(0, 15, grass);
	c.put(cx - 12, 15, "/" + "_".repeat(W2 + 1) + "\\");
	for (let y = 16; y < RH; y++) {
		let soil = "";
		for (let x = 0; x < RW; x++) soil += noise(x, y, 3) > 0.82 ? "." : " ";
		c.put(0, y, soil);
	}
	spr(c, 6, 12, ["\\ | /", " \\|/", "  |"]);
	spr(c, RW - 12, 12, ["\\ | /", " \\|/", "  |"]);
	spr(c, 14, 13, [" @ ", "\\|/"]);
	return c.toString();
}
