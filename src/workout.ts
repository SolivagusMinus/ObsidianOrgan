// Workouts written in daily notes: parsing, statistics, the campfire and its
// lines. Pure, no Obsidian dependency.
//
// A line counts as a workout when it looks like "Name: <amount>":
//   - Отжимания: Заходов 3 по 15        - Приседания: 4x20 · 40 кг
//   - Планка: 3 по 60 сек               - Подтягивания: 10+8+6
//   - Бег: 5 км                          - [x] Пресс: 3×25
// Outside a workout section (a heading like "## Тренировка") only the
// unambiguous forms count (N×M, "заходов/подходов", 10+8+6), so ordinary
// notes like "Встреча: 15 минут" are not mistaken for exercise.

import { Canvas, noise } from "./ascii";
import { addDays, fromKey, pluralRu } from "./words";
import { NOT_EXERCISE } from "./health";

export type WorkoutUnit = "reps" | "sec" | "m";

export interface WorkoutEntry {
	/** As written (trimmed). */
	name: string;
	/** Normalised name: lower case, ё → е, single spaces. */
	key: string;
	/** Amount per set (reps, seconds or metres). */
	sets: number[];
	unit: WorkoutUnit;
	/** Kilograms, when given. */
	weight?: number;
	/** 0-based line in the note. */
	line: number;
}

/** Workouts by day ("YYYY-MM-DD"). */
export type WorkoutLog = Record<string, WorkoutEntry[]>;

export const DEFAULT_HEADING = "Тренировка";
const SECTION_RE = /трениров|спорт|упражнен|зал(?![а-яё])|кач|workout|training|exercise|gym/i;
const TAG_RE = /#(?:тренировка|спорт|workout|training)(?![\p{L}\p{N}_/-])/iu;
const SET_WORD = "(?:заход|подход|сет|раунд|круг)[а-яё]*|sets?";
const NUM = "\\d+(?:[.,]\\d+)?";
const UNIT =
	"(?:раз[а]?|повт[а-яё]*|reps?|сек[а-яё]*|с(?![а-яё])|s(?![a-z])|sec[a-z]*|мин[а-яё]*|min[a-z]*|ч(?:ас[а-яё]*)?(?![а-яё])|h(?![a-z])|км|km|метр[а-яё]*|м(?![а-яё])|m(?![a-z]))";

export function exerciseKey(name: string): string {
	return name.toLowerCase().replace(/ё/g, "е").replace(/\s+/g, " ").trim();
}

const num = (s: string) => parseFloat(s.replace(",", "."));

/** Unit word → our unit and a factor to it. */
function unitOf(word: string | undefined): [WorkoutUnit, number] {
	const w = (word ?? "").toLowerCase();
	if (!w || /^(раз|повт|rep)/.test(w)) return ["reps", 1];
	if (/^(мин|min)/.test(w)) return ["sec", 60];
	if (/^(ч|h)/.test(w)) return ["sec", 3600];
	if (/^(с|s)/.test(w)) return ["sec", 1];
	if (/^(км|km)/.test(w)) return ["m", 1000];
	return ["m", 1];
}

/** Parses the part after the colon; null if it isn't a workout. */
export function parseAmount(rest: string, inSection: boolean): Omit<WorkoutEntry, "name" | "key" | "line"> | null {
	let s = rest.toLowerCase().replace(/ё/g, "е").replace(/[  ]/g, " ").trim();
	// Weight: "60 кг", "@60", "+20кг" (extra weight on pull-ups) — taken out first.
	let weight: number | undefined;
	s = s.replace(new RegExp(`(?:[@+]\\s*)?(${NUM})\\s*(?:кг|kg)(?![а-яёa-z])|@\\s*(${NUM})`, "u"), (_, a?: string, b?: string) => {
		weight = num(a ?? b ?? "0");
		return " ";
	});
	s = s.replace(/[·|]/g, " ").replace(/\s+/g, " ").trim();

	const unitAfter = (tail: string): [WorkoutUnit, number] => unitOf(tail.match(new RegExp(`^\\s*(${UNIT})`, "u"))?.[1]);

	// "3 по 15", "заходов 3 по 15", "3 подхода по 15 раз", "3x15", "3 × 60 сек"
	let m = s.match(new RegExp(`^(?:(?:${SET_WORD})\\s*:?\\s*)?(\\d{1,2})\\s*(?:(?:${SET_WORD})\\s*)?(?:по|x|х|×|\\*)\\s*(${NUM})(.*)$`, "u"));
	if (m) {
		const n = parseInt(m[1], 10);
		const [unit, k] = unitAfter(m[3]);
		const amount = num(m[2]) * k;
		if (n < 1 || n > 50 || !(amount > 0)) return null;
		return { sets: Array(n).fill(amount), unit, weight };
	}
	// "по 15 раз 3 подхода" is rare; "15+12+10", "15/12/10", in a section also "15, 12, 10"
	const sep = inSection ? "[+/,;]" : "[+/]";
	m = s.match(new RegExp(`^(${NUM}(?:\\s*${sep}\\s*${NUM})+)\\s*(${UNIT})?(?![а-яёa-z\\d])`, "u"));
	if (m && (inSection || /[+/]/.test(m[1]))) {
		const [unit, k] = unitOf(m[2]);
		const sets = m[1].split(new RegExp(sep)).map((x) => num(x.trim()) * k).filter((x) => x > 0);
		if (sets.length < 2 || sets.length > 50) return null;
		return { sets, unit, weight };
	}
	// "3 подхода" alone doesn't say how many reps — skip. In a section: "50", "60 сек", "5 км", "1:30".
	if (!inSection) return null;
	m = s.match(/^(\d{1,2}):([0-5]\d)(?![\d:])/);
	if (m) return { sets: [parseInt(m[1], 10) * 60 + parseInt(m[2], 10)], unit: "sec", weight };
	m = s.match(new RegExp(`^(${NUM})\\s*(${UNIT})?(?![а-яёa-z\\d])`, "u"));
	if (m) {
		const [unit, k] = unitOf(m[2]);
		const amount = num(m[1]) * k;
		return amount > 0 ? { sets: [amount], unit, weight } : null;
	}
	return null;
}

const LINE_RE = /^\s*(?:[-*+]\s+|\d+[.)]\s+)?(?:\[([^\]]?)\]\s+)?(.+?)\s*:\s*(.+)$/u;

/** All workouts in a note. `heading` names the workout section (besides the usual words). */
export function parseWorkouts(text: string, heading = DEFAULT_HEADING): WorkoutEntry[] {
	const out: WorkoutEntry[] = [];
	const lines = text.split(/\r?\n/);
	const want = exerciseKey(heading);
	let i = 0;
	// Frontmatter.
	if (lines[0]?.trim() === "---") {
		const end = lines.findIndex((l, k) => k > 0 && /^(---|\.\.\.)\s*$/.test(l));
		if (end > 0) i = end + 1;
	}
	let section = 0; // heading level of the open workout section (0 = none)
	let fence = "";
	for (; i < lines.length; i++) {
		const raw = lines[i];
		const f = raw.match(/^\s*(```+|~~~+)/);
		if (f) {
			if (!fence) fence = f[1][0];
			else if (f[1][0] === fence) fence = "";
			continue;
		}
		if (fence) continue;
		const h = raw.match(/^(#{1,6})\s+(.*?)\s*#*\s*$/);
		if (h) {
			const level = h[1].length;
			if (section && level <= section) section = 0;
			const title = exerciseKey(h[2].replace(/[*_`[\]]/g, ""));
			if ((want && title.includes(want)) || SECTION_RE.test(title)) section = level;
			continue;
		}
		const m = raw.match(LINE_RE);
		if (!m) continue;
		if (m[1] !== undefined && m[1].trim() === "") continue; // "- [ ]" — a plan, not done yet
		let name = m[2].replace(/[*_`]/g, "").replace(/\[\[([^\]|]*\|)?([^\]]*)\]\]/g, "$2").trim();
		let rest = m[3];
		const tagged = TAG_RE.test(raw);
		if (tagged) {
			name = name.replace(TAG_RE, "").trim();
			rest = rest.replace(TAG_RE, "").trim();
		}
		if (!name || name.length > 40 || !/\p{L}/u.test(name) || /^https?$/i.test(name) || NOT_EXERCISE.test(name.replace(/ё/g, "е"))) continue;
		const amount = parseAmount(rest, section > 0 || tagged);
		if (!amount) continue;
		out.push({ name, key: exerciseKey(name), line: i, ...amount });
	}
	return out;
}

/** Text of a workout line as the "add" dialog writes it. */
export function formatWorkout(name: string, sets: number, amount: number, unit: "reps" | "sec" | "min" | "m" | "km", weight?: number): string {
	const u = { reps: "", sec: " сек", min: " мин", m: " м", km: " км" }[unit] ?? "";
	const body = sets > 1 ? `Заходов ${sets} по ${amount}${u}` : `${amount}${u || (unit === "reps" ? " раз" : "")}`;
	return `- ${name.trim()}: ${body}${weight ? ` · ${weight} кг` : ""}`;
}

/** Inserts `line` at the end of the workout section (adding "## heading" if there is none). */
export function insertWorkoutLine(text: string, heading: string, line: string): string {
	const lines = text.split("\n");
	const want = exerciseKey(heading || DEFAULT_HEADING);
	let start = -1;
	let level = 0;
	let fence = false;
	for (let i = 0; i < lines.length; i++) {
		if (/^\s*(```|~~~)/.test(lines[i])) fence = !fence;
		if (fence) continue;
		const h = lines[i].match(/^(#{1,6})\s+(.*?)\s*#*\s*$/);
		if (!h) continue;
		if (start >= 0 && h[1].length <= level) {
			// End of our section: insert after its last non-empty line.
			let at = i;
			while (at > start + 1 && lines[at - 1].trim() === "") at--;
			lines.splice(at, 0, line);
			return lines.join("\n");
		}
		if (start < 0 && exerciseKey(h[2]).includes(want)) {
			start = i;
			level = h[1].length;
		}
	}
	if (start >= 0) {
		let at = lines.length;
		while (at > start + 1 && lines[at - 1].trim() === "") at--;
		lines.splice(at, 0, line);
		return lines.join("\n");
	}
	const body = text.replace(/\s+$/, "");
	return `${body}${body ? "\n\n" : ""}## ${heading || DEFAULT_HEADING}\n${line}\n`;
}

// ------------------------------------------------------------- statistics

export interface ExerciseStats {
	key: string;
	name: string;
	unit: WorkoutUnit;
	/** Days it was done. */
	days: number;
	sets: number;
	total: number;
	bestSet: number;
	bestDay: { date: string; total: number };
	bestWeight: number;
	/** Totals for the last WEEKS weeks (oldest first; the last one is this week). */
	weeks: number[];
	/** Last 7 days (today included) and the 7 before them — for the trend arrow. */
	thisWeek: number;
	lastWeek: number;
	/** Latest days first. */
	recent: { date: string; total: number; sets: number[]; weight?: number }[];
	first: string;
	last: string;
	/** Today beat every earlier day (best set or day total, or weight). */
	prToday: boolean;
}

export interface WorkoutStats {
	today: string;
	/** Distinct days with a workout. */
	days: number;
	/** Workout days in the current chain (gaps of at most `rest` days). 0 = the fire is out. */
	streak: number;
	/** Longest such chain ever. */
	bestStreak: number;
	/** Days since the last workout (0 = today, Infinity = never). */
	idle: number;
	trainedToday: boolean;
	/** Rest days allowed between workouts without losing the streak. */
	rest: number;
	/** Days with a workout in the last 7 (today included). */
	week: number;
	todayEntries: WorkoutEntry[];
	/** Most recently done first. */
	exercises: ExerciseStats[];
	/** Exercises with a record today. */
	records: string[];
}

export const WEEKS = 8;

/** Monday of the week containing `key`. */
export function weekStart(key: string): string {
	const d = fromKey(key);
	return addDays(key, -((d.getDay() + 6) % 7));
}

function daysBetween(a: string, b: string): number {
	return Math.round((fromKey(b).getTime() - fromKey(a).getTime()) / 86_400_000);
}

export function workoutStats(log: WorkoutLog, today: string, rest = 2): WorkoutStats {
	rest = Math.max(0, Math.floor(rest));
	const dates = Object.keys(log)
		.filter((k) => k <= today && log[k]?.length)
		.sort();
	const last = dates[dates.length - 1];
	const idle = last ? daysBetween(last, today) : Infinity;

	// Chains: consecutive workout days at most rest+1 apart.
	let streak = 0;
	let bestStreak = 0;
	let run = 0;
	for (let i = 0; i < dates.length; i++) {
		run = i > 0 && daysBetween(dates[i - 1], dates[i]) <= rest + 1 ? run + 1 : 1;
		bestStreak = Math.max(bestStreak, run);
	}
	if (last && idle <= rest + 1) streak = run;
	// "rest + 1" days of idleness still leaves today to keep it alive; more and it's gone.
	if (idle > rest + 1) streak = 0;

	const week0 = weekStart(today);
	const weekStarts = Array.from({ length: WEEKS }, (_, i) => addDays(week0, -7 * (WEEKS - 1 - i)));
	const byKey = new Map<string, ExerciseStats>();
	for (const date of dates) {
		const perDay = new Map<string, { total: number; sets: number[]; weight?: number; name: string; unit: WorkoutUnit }>();
		for (const e of log[date]) {
			// The same exercise twice a day adds up.
			const d = perDay.get(e.key) ?? { total: 0, sets: [], name: e.name, unit: e.unit };
			d.total += e.sets.reduce((a, b) => a + b, 0);
			d.sets.push(...e.sets);
			if (e.weight !== undefined) d.weight = Math.max(d.weight ?? 0, e.weight);
			d.name = e.name;
			d.unit = e.unit;
			perDay.set(e.key, d);
		}
		const wi = weekStarts.indexOf(weekStart(date));
		for (const [key, d] of perDay) {
			let x = byKey.get(key);
			if (!x) {
				x = { key, name: d.name, unit: d.unit, days: 0, sets: 0, total: 0, bestSet: 0, bestDay: { date, total: 0 }, bestWeight: 0, weeks: Array(WEEKS).fill(0), thisWeek: 0, lastWeek: 0, recent: [], first: date, last: date, prToday: false };
				byKey.set(key, x);
			}
			const bestSet = Math.max(...d.sets);
			if (date === today && x.days > 0) {
				x.prToday = bestSet > x.bestSet || d.total > x.bestDay.total || (d.weight ?? 0) > x.bestWeight;
			}
			x.name = d.name;
			x.unit = d.unit;
			x.days++;
			x.sets += d.sets.length;
			x.total += d.total;
			x.bestSet = Math.max(x.bestSet, bestSet);
			if (d.total > x.bestDay.total) x.bestDay = { date, total: d.total };
			x.bestWeight = Math.max(x.bestWeight, d.weight ?? 0);
			if (wi >= 0) x.weeks[wi] += d.total;
			const ago = daysBetween(date, today);
			if (ago < 7) x.thisWeek += d.total;
			else if (ago < 14) x.lastWeek += d.total;
			x.recent.unshift({ date, total: d.total, sets: d.sets, weight: d.weight });
			x.last = date;
		}
	}
	const exercises = [...byKey.values()]
		.map((x) => ({ ...x, recent: x.recent.slice(0, 6) }))
		.sort((a, b) => (a.last === b.last ? b.days - a.days : a.last < b.last ? 1 : -1));
	const weekAgo = addDays(today, -6);
	return {
		today,
		days: dates.length,
		streak,
		bestStreak,
		idle,
		trainedToday: idle === 0,
		rest,
		week: dates.filter((d) => d >= weekAgo).length,
		todayEntries: log[today] ?? [],
		exercises,
		records: exercises.filter((x) => x.prToday).map((x) => x.name),
	};
}

/** "45", "1:30", "2.5 км". */
export function formatAmount(v: number, unit: WorkoutUnit, short = false): string {
	if (unit === "sec") {
		const s = Math.round(v);
		if (s < 60) return `${s} ${short ? "с" : "сек"}`;
		const h = Math.floor(s / 3600);
		const m = Math.floor((s % 3600) / 60);
		const r = s % 60;
		return h ? `${h}:${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}` : `${m}:${String(r).padStart(2, "0")}`;
	}
	if (unit === "m") return v >= 1000 ? `${+(v / 1000).toFixed(2)} км` : `${Math.round(v)} м`;
	return Math.round(v).toLocaleString("ru-RU");
}

/** "3×15", "15+12+10", "3×60 с · 40 кг" */
export function formatSets(sets: number[], unit: WorkoutUnit, weight?: number): string {
	const same = sets.every((x) => x === sets[0]);
	const body = sets.length === 1 ? formatAmount(sets[0], unit, true) : same ? `${sets.length}×${formatAmount(sets[0], unit, true)}` : sets.map((x) => formatAmount(x, unit, true)).join("+");
	return weight ? `${body} · ${weight} кг` : body;
}

// ---------------------------------------------------------------- the fire

/** How the campfire looks: 0 = out, 1..6 = flame height. */
export function fireLevel(st: WorkoutStats): number {
	if (st.streak === 0) return 0;
	const base = 1 + Math.ceil(Math.min(st.streak, 15) / 3);
	// A day without training dims it; training today feeds it.
	return Math.max(1, Math.min(6, base + (st.trainedToday ? 1 : 0) - Math.max(0, st.idle - 1)));
}

/** Campfire scene (30×9, plain ASCII): the flame follows the streak, the figure the day. */
export function campFrame(st: WorkoutStats, t: number): string {
	const c = new Canvas();
	const cx = 10;
	c.put(cx - 5, 7, "==\\\\=-=//==");
	c.put(cx - 5, 8, "==//=-=\\\\==");
	const rows = fireLevel(st);
	if (rows === 0) {
		for (let k = 0; k < 4; k++) {
			const x = cx + Math.round(Math.sin((t + k * 2) / 2) * 1.5);
			if ((t + k) % 5 !== 0) c.put(x, 6 - k, k % 2 ? ")" : "(");
		}
	} else {
		const core = ["(", ")", "(", ")", "^", "*", "{", "}"];
		const tips = ["'", "^", ".", "`", ",", "*"];
		for (let r = 0; r < rows; r++) {
			const half = Math.max(1, Math.round((rows - r) * 1.2));
			for (let dx = -half; dx <= half; dx++) {
				if (noise(dx + 50, r, t) < (Math.abs(dx) / (half + 0.5)) * 0.75) continue;
				const set = r >= rows - 2 ? tips : core;
				const ch = r === 0 ? (dx < 0 ? "(" : dx > 0 ? ")" : "|") : set[Math.floor(noise(dx, r, t + 99) * set.length)];
				c.put(cx + dx, 6 - r, ch);
			}
		}
		for (let k = 0; k < 3; k++) {
			const ph = (t + k * 4) % 8;
			const y = 6 - rows - Math.floor(ph / 2);
			if (y >= 0) c.put(cx - 3 + k * 3 + (ph % 2), y, ".");
		}
	}
	// The trainee, right of the fire.
	const fx = 22;
	if (st.trainedToday) {
		// Jumping jacks.
		if (t % 4 < 2) {
			c.put(fx, 4, "\\o/");
			c.put(fx, 5, " | ");
			c.put(fx, 6, "/ \\");
		} else {
			c.put(fx, 4, " o ");
			c.put(fx, 5, "/|\\");
			c.put(fx, 6, "/ \\");
		}
		c.put(fx - 3, 8, "o=o");
	} else if (rows > 0) {
		// Resting by the fire, warming hands.
		c.put(fx, 5, " o");
		c.put(fx - 1, 6, "</|");
		c.put(fx, 7, "/ >");
		c.put(fx + 3, 8, "o=o");
	} else {
		// Lying in the cold, snoring.
		c.put(fx - 1, 8, "o-|-<");
		const z = t % 6;
		if (z < 5) c.put(fx + 1 + (z > 2 ? 1 : 0), 7 - Math.floor(z / 2), z > 2 ? "Z" : "z");
	}
	if (st.records.length && t % 4 < 3) c.put(fx - 1, 1, "*REC*");
	return c.toString();
}

// ------------------------------------------------------------------ lines
// Written in the spirit of Gothic I–II (the Sleeper, Beliar, the Barrier,
// the Valley of Mines) — our own words, not quotes. Users add their own.

const DAYS: [string, string, string] = ["день", "дня", "дней"];
const TIMES: [string, string, string] = ["тренировка", "тренировки", "тренировок"];

const NEVER = [
	"Костёр ещё не разведён. Запиши первую тренировку в заметке дня.",
	"Каждый герой Миртаны начинал с палки и рваных штанов. Первая тренировка — и огонь загорится.",
	"Лагерь спит, костёр холодный. Пара подходов — и в нём появится огонь.",
];

const GOOD = [
	"Костёр горит уже {n} {дней}. Спящий ворочается во сне — он чувствует твою силу.",
	"Иннос видит твоё упорство: огонь не гаснет {n} {дней}.",
	"Так закаляют руду в Долине Рудников — день за днём, удар за ударом.",
	"Ксардас был бы доволен: ученик держит пламя {n} {дней}.",
	"Белиар ждёт, что ты сломаешься. Не дождётся.",
	"Пока горит твой костёр, Спящему не проснуться.",
	"Безымянный тоже начинал слабаком. Ты уже дальше, чем он в первой главе.",
	"Барьер не удержит того, кто тренируется каждый день.",
	"Скоро вместо палки возьмёшь двуручник. Серия: {n}.",
	"Орки в Долине шепчутся о тебе. Ещё подход — пусть шепчутся громче.",
	"Горн бы одобрительно хлопнул по плечу: за неделю {w}.",
	"Тьма Белиара отступает от огня. Подбрасывай дров.",
];

const TODAY = [
	"Сегодня огонь накормлен. Спящий спит крепче.",
	"Тренировка записана — Иннос доволен, Белиар скрипит зубами.",
	"Хорошая работа, страж. Отдохни у костра, ты это заслужил.",
	"Сила растёт. Ещё немного — и ни один глорх не страшен.",
];

const EMBERS = [
	"Угли ещё тлеют. Подбрось дров до полуночи — сделай тренировку.",
	"Спящий слышит тишину. Не дай огню угаснуть: {n} {дней} серии на кону.",
	"Белиар уже тянет руку к твоему костру. Опереди его — хоть десять приседаний.",
	"Огонь слабеет. Один подход — и он снова поднимется.",
];

const LAZY = [
	"Костёр погас {i} {дней} назад. Тьма Белиара ползёт к лагерю.",
	"Спящий пробуждается… а ты лежишь. {i} {дней} без тренировки.",
	"Белиар собирает души ленивых. Не давай ему повода.",
	"Даже болотожор двигается больше. Встань и сделай подход.",
	"Мышцы ржавеют быстрее, чем кирка в Старой шахте.",
	"Слишком много болотника? {i} {дней} на лавке.",
	"Ползуны чуют слабость. Разожги огонь — хоть десять отжиманий.",
	"Без тренировок ты снова безымянный с палкой.",
	"Иннос не отвернулся. Это ты отвернулся от огня.",
	"В Старом лагере за такую лень отправили бы в шахту. Начни с малого.",
];

const RECORD = [
	"Новый рекорд — «{ex}»! Даже Горн бы присвистнул.",
	"Рекорд в «{ex}». Белиар нервно отводит взгляд.",
	"«{ex}»: лучше, чем когда-либо. Спящий в своём храме вздрогнул.",
];

export interface CustomLines {
	good?: string[];
	lazy?: string[];
}

/** Splits a settings textarea into lines (blank lines and "#…" comments dropped). */
export function splitLines(text: string | undefined): string[] {
	return (text ?? "")
		.split(/\r?\n/)
		.map((l) => l.trim())
		.filter((l) => l && !l.startsWith("#"));
}

/** The campfire's line for these stats; `seed` picks among variants. */
export function trainingPhrase(st: WorkoutStats, seed = 0, custom: CustomLines = {}): string {
	const pick = (list: string[]) => list[Math.abs(seed) % list.length];
	const fill = (s: string) =>
		s
			.replace(/\{n\}/g, String(st.streak))
			.replace(/\{i\}/g, Number.isFinite(st.idle) ? String(st.idle) : "много")
			.replace(/\{дней\}/g, pluralRu(Number.isFinite(st.idle) && /\{i\}/.test(s) ? st.idle : st.streak, DAYS))
			.replace(/\{w\}/g, `${st.week} ${pluralRu(st.week, TIMES)}`)
			.replace(/\{ex\}/g, st.records[Math.abs(seed) % Math.max(1, st.records.length)] ?? "");
	const good = [...(custom.good ?? []), ...GOOD];
	const lazy = [...(custom.lazy ?? []), ...LAZY];
	if (st.days === 0) return fill(pick(NEVER));
	if (st.records.length && seed % 2 === 0) return fill(pick(RECORD));
	if (st.trainedToday) return fill(pick(seed % 3 === 0 ? TODAY : good));
	if (st.streak > 0) return fill(pick(st.idle >= st.rest + 1 ? EMBERS : seed % 2 ? EMBERS : good));
	return fill(pick(lazy));
}
