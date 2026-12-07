// Body weight and food from daily notes: parsing, statistics, lines. Pure.
//
//   Вес тела: 72.4                     — anywhere in the note (also "Вес: 72,4 кг")
//   ## Питание
//   - Завтрак: овсянка · 350 ккал · Б 12 Ж 8 У 55
//   - Обед: гречка с курицей, 650 ккал
//   - Вода: 1.5 л                       — "500 мл", "6 стаканов" work too
//   Калории: 1900                       — a day total wins over the sum of meals
//
// Calories with an explicit unit count anywhere; protein/fat/carbs and meals
// only in a food section (or on a line that also has calories).

import { addDays, fromKey, pluralRu } from "./words";

export const DIET_HEADING = "Питание";
const DIET_RE = /питани|еда(?![а-яё])|диет|рацион|калори|food|meal|diet|nutrition/i;

export interface Meal {
	name: string;
	text: string;
	kcal?: number;
	line: number;
}

export interface DayHealth {
	weight?: number;
	kcal?: number;
	protein?: number;
	fat?: number;
	carbs?: number;
	/** Litres. */
	water?: number;
	meals: Meal[];
}

export type HealthLog = Record<string, DayHealth>;

const NUM = "\\d+(?:[.,]\\d+)?";
const num = (s: string) => parseFloat(s.replace(",", "."));
const key = (s: string) => s.toLowerCase().replace(/ё/g, "е").replace(/[*_`]/g, "").trim();

/** Names that are body/food records, never exercises. */
export const NOT_EXERCISE = /^(вес|масса|weight|калори|ккал|kcal|calori|белк|белок|жир|углев|вода|water|бжу|pfc|завтрак|обед|ужин|перекус|полдник|еда|питани|рацион)/i;

const WEIGHT_RE = new RegExp(`^\\s*(?:[-*+]\\s+)?(?:\\[[xX]\\]\\s+)?(?:\\*\\*)?(вес тела|вес|масса тела|масса|body weight|weight)(?:\\*\\*)?\\s*[:=]\\s*(?:\\*\\*)?(${NUM})\\s*(?:кг|kg)?(?:\\*\\*)?\\s*$`, "iu");
const LINE_RE = /^\s*(?:[-*+]\s+|\d+[.)]\s+)?(?:\[([^\]]?)\]\s+)?(.+?)\s*:\s*(.+)$/u;
const KCAL_RE = new RegExp(`(${NUM})\\s*(?:ккал|kcal|кал(?:ори[яийе]+)?|cal)(?![а-яёa-z])`, "giu");

function macro(text: string, letters: string, words: string): number | undefined {
	// "Б 40", "Б:40", "белки 40", "40 г белка"
	const a = text.match(new RegExp(`(?<![а-яёa-z])(?:${letters}|${words})[а-яёa-z]*\\s*[:\\-=]?\\s*(${NUM})\\s*(?:г|g)?(?![\\d])`, "iu"));
	if (a) return num(a[1]);
	const b = text.match(new RegExp(`(${NUM})\\s*(?:г|g)\\s*(?:${words})`, "iu"));
	return b ? num(b[1]) : undefined;
}

function waterOf(text: string): number | undefined {
	const m = text.match(new RegExp(`(${NUM})\\s*(л|l|литр[а-яё]*|мл|ml|стакан[а-яё]*|glass(?:es)?)?(?![а-яёa-z])`, "iu"));
	if (!m) return undefined;
	const v = num(m[1]);
	const u = (m[2] ?? "").toLowerCase();
	if (/^(мл|ml)/.test(u)) return v / 1000;
	if (/^(стакан|glass)/.test(u)) return v * 0.25;
	if (u) return v;
	return v >= 50 ? v / 1000 : v; // bare "1500" → ml, "2" → litres
}

export function emptyDay(d: DayHealth): boolean {
	return d.weight === undefined && d.kcal === undefined && d.protein === undefined && d.water === undefined && !d.meals.length;
}

export function parseHealth(text: string, heading = DIET_HEADING): DayHealth {
	const lines = text.split(/\r?\n/);
	const want = key(heading);
	const out: DayHealth = { meals: [] };
	let i = 0;
	if (lines[0]?.trim() === "---") {
		const end = lines.findIndex((l, k) => k > 0 && /^(---|\.\.\.)\s*$/.test(l));
		if (end > 0) i = end + 1;
	}
	let section = 0;
	let fence = "";
	let kcalSum = 0;
	const sums = { protein: 0, fat: 0, carbs: 0 };
	const totals: Partial<Record<"kcal" | "protein" | "fat" | "carbs", number>> = {};
	let water = 0;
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
			if (section && h[1].length <= section) section = 0;
			const title = key(h[2]);
			if ((want && title.includes(want)) || DIET_RE.test(title)) section = h[1].length;
			continue;
		}
		const w = raw.match(WEIGHT_RE);
		if (w) {
			const v = num(w[2]);
			if (v >= 20 && v <= 400) out.weight = v;
			continue;
		}
		const m = raw.match(LINE_RE);
		if (m && m[1] !== undefined && m[1].trim() === "") continue; // "- [ ]" — planned, not eaten
		const name = m ? key(m[2]) : "";
		const rest = m ? m[3] : raw;
		if (/^(вода|water)/.test(name)) {
			const v = waterOf(rest);
			if (v && v < 20) water += v;
			continue;
		}
		if (/^(калори|ккал|kcal|calori|энерги)/.test(name)) {
			const v = rest.match(new RegExp(NUM));
			if (v) totals.kcal = num(v[0]);
			continue;
		}
		if (/^(бжу|pfc)/.test(name)) {
			const v = rest.match(new RegExp(`(${NUM})\\s*/\\s*(${NUM})\\s*/\\s*(${NUM})`));
			if (v) [totals.protein, totals.fat, totals.carbs] = [num(v[1]), num(v[2]), num(v[3])];
			continue;
		}
		const totalOf = (re: RegExp, k: "protein" | "fat" | "carbs") => {
			if (!re.test(name)) return false;
			const v = rest.match(new RegExp(NUM));
			if (v) totals[k] = num(v[0]);
			return true;
		};
		if (totalOf(/^(белк|белок|protein)/, "protein") || totalOf(/^(жир|fat)/, "fat") || totalOf(/^(углев|carb)/, "carbs")) continue;

		let kcal = 0;
		for (const k of raw.matchAll(KCAL_RE)) kcal += num(k[1]);
		if (!section && !kcal) continue;
		kcalSum += kcal;
		const p = macro(raw, "б", "белк|белок|protein");
		const fa = macro(raw, "ж", "жир|fat");
		const c = macro(raw, "у", "углев|carb");
		if (p) sums.protein += p;
		if (fa) sums.fat += fa;
		if (c) sums.carbs += c;
		if (section && /^\s*(?:[-*+]|\d+[.)])\s+/.test(raw)) {
			const label = m ? m[2].replace(/[*_`]/g, "").trim() : raw.replace(/^\s*(?:[-*+]|\d+[.)])\s+(?:\[[xX]\]\s+)?/, "").trim();
			const body = m ? rest.trim() : "";
			if (label) out.meals.push({ name: label.length > 40 ? label.slice(0, 40) + "…" : label, text: body, kcal: kcal || undefined, line: i });
		}
	}
	const pick = (t: number | undefined, s: number) => (t !== undefined ? t : s > 0 ? Math.round(s * 10) / 10 : undefined);
	out.kcal = pick(totals.kcal, kcalSum);
	out.protein = pick(totals.protein, sums.protein);
	out.fat = pick(totals.fat, sums.fat);
	out.carbs = pick(totals.carbs, sums.carbs);
	if (water > 0) out.water = Math.round(water * 100) / 100;
	return out;
}

// ------------------------------------------------------------- writing

/** "- Обед: гречка · 650 ккал · Б 45 Ж 15 У 70" */
export function formatMeal(name: string, what: string, kcal?: number, p?: number, f?: number, c?: number): string {
	const parts = [what.trim()].filter(Boolean);
	if (kcal) parts.push(`${kcal} ккал`);
	const m = [p ? `Б ${p}` : "", f ? `Ж ${f}` : "", c ? `У ${c}` : ""].filter(Boolean).join(" ");
	if (m) parts.push(m);
	return `- ${name.trim() || "Еда"}: ${parts.join(" · ") || "—"}`;
}

/** Replaces today's weight line, or adds "- Вес тела: N кг" under the heading. */
export function setWeightLine(text: string, heading: string, value: number, insert: (t: string, h: string, l: string) => string): string {
	const v = String(Math.round(value * 10) / 10).replace(".", ",");
	const lines = text.split("\n");
	const i = lines.findIndex((l) => WEIGHT_RE.test(l));
	if (i >= 0) {
		lines[i] = lines[i].replace(new RegExp(`(\\s*[:=]\\s*(?:\\*\\*)?)${NUM}`), `$1${v}`);
		return lines.join("\n");
	}
	return insert(text, heading, `- Вес тела: ${v} кг`);
}

// ------------------------------------------------------------- statistics

export interface WeightPoint {
	date: string;
	w: number;
}

export interface WeightStats {
	current: number;
	date: string;
	first: WeightPoint;
	min: WeightPoint;
	max: WeightPoint;
	/** Against the latest value at least 7 / 30 days older. */
	change7?: number;
	change30?: number;
	/** All points, oldest first. */
	points: WeightPoint[];
	goal?: number;
	/** current − goal (positive: still above). */
	toGoal?: number;
	/** Share of the way from the first value to the goal, 0..1. */
	progress?: number;
	/** Days since the last weigh-in. */
	idle: number;
}

function daysBetween(a: string, b: string): number {
	return Math.round((fromKey(b).getTime() - fromKey(a).getTime()) / 86_400_000);
}

const r1 = (x: number) => Math.round(x * 10) / 10;

export function weightStats(log: HealthLog, today: string, goal = 0): WeightStats | null {
	const points = Object.keys(log)
		.filter((k) => k <= today && log[k].weight !== undefined)
		.sort()
		.map((date) => ({ date, w: log[date].weight! }));
	if (!points.length) return null;
	const last = points[points.length - 1];
	const before = (days: number) => {
		const lim = addDays(last.date, -days);
		for (let i = points.length - 1; i >= 0; i--) if (points[i].date <= lim) return points[i];
		return undefined;
	};
	const b7 = before(7);
	const b30 = before(30);
	const min = points.reduce((a, b) => (b.w < a.w ? b : a));
	const max = points.reduce((a, b) => (b.w > a.w ? b : a));
	const st: WeightStats = {
		current: last.w,
		date: last.date,
		first: points[0],
		min,
		max,
		change7: b7 ? r1(last.w - b7.w) : undefined,
		change30: b30 ? r1(last.w - b30.w) : undefined,
		points,
		idle: daysBetween(last.date, today),
	};
	if (goal > 0) {
		st.goal = goal;
		st.toGoal = r1(last.w - goal);
		const span = points[0].w - goal;
		st.progress = Math.abs(span) < 0.05 ? 1 : Math.max(0, Math.min(1, (points[0].w - last.w) / span));
	}
	return st;
}

export interface DietGoals {
	kcal: number;
	protein: number;
	water: number;
}

export interface DietDay {
	date: string;
	kcal?: number;
	protein?: number;
	water?: number;
}

export interface DietStats {
	today: DayHealth;
	/** Last 14 days, oldest first (missing days have no numbers). */
	days: DietDay[];
	/** Averages over logged days of the last 7. */
	avgKcal?: number;
	avgProtein?: number;
	avgWater?: number;
	/** Days with calories logged in the last 7. */
	logged7: number;
	/** Days in a row with food logged (ending today or yesterday). */
	streak: number;
	/** Of the logged days in the last 7: within ±10 % of the calorie goal. */
	onGoal7: number;
	goals: DietGoals;
}

const ate = (d: DayHealth | undefined) => !!d && (d.kcal !== undefined || d.meals.length > 0);

export function dietStats(log: HealthLog, today: string, goals: DietGoals): DietStats {
	const days: DietDay[] = [];
	for (let i = 13; i >= 0; i--) {
		const date = addDays(today, -i);
		const d = log[date];
		days.push({ date, kcal: d?.kcal, protein: d?.protein, water: d?.water });
	}
	const last7 = days.slice(-7);
	const avg = (k: "kcal" | "protein" | "water") => {
		const v = last7.map((d) => d[k]).filter((x): x is number => x !== undefined);
		return v.length ? v.reduce((a, b) => a + b, 0) / v.length : undefined;
	};
	let streak = 0;
	let k = ate(log[today]) ? today : addDays(today, -1);
	while (ate(log[k]) && streak < 10000) {
		streak++;
		k = addDays(k, -1);
	}
	const withKcal = last7.filter((d) => d.kcal !== undefined);
	return {
		today: log[today] ?? { meals: [] },
		days,
		avgKcal: avg("kcal"),
		avgProtein: avg("protein"),
		avgWater: avg("water"),
		logged7: withKcal.length,
		streak,
		onGoal7: goals.kcal > 0 ? withKcal.filter((d) => Math.abs(d.kcal! - goals.kcal) <= goals.kcal * 0.1).length : 0,
		goals,
	};
}

/** "−0,6 кг", "+1,2 кг", "0 кг" */
export function formatDelta(v: number | undefined): string {
	if (v === undefined) return "—";
	const s = Math.abs(v).toFixed(1).replace(".", ",");
	return v > 0 ? `+${s} кг` : v < 0 ? `−${s} кг` : "0 кг";
}

export const formatKg = (v: number) => `${String(r1(v)).replace(".", ",")} кг`;

// ------------------------------------------------------------- lines
// Gothic I–II in spirit (Snaf's stew, swampweed, the Old Camp) — our own words.

const DAYS: [string, string, string] = ["день", "дня", "дней"];

export function bodyPhrase(w: WeightStats | null, d: DietStats, seed = 0, wantDown = true): string {
	const pick = (l: string[]) => l[Math.abs(seed) % l.length];
	const lines: string[] = [];
	if (w && w.change7 !== undefined && Math.abs(w.change7) >= 0.2) {
		const good = wantDown ? w.change7 < 0 : w.change7 > 0;
		const kg = formatDelta(w.change7);
		lines.push(
			...(good
				? [`${kg} за неделю. Скоро доспехи стража сядут как влитые.`, `${kg} за неделю — Горн бы уважительно хмыкнул.`, `Весы на твоей стороне: ${kg}. Иннос видит.`]
				: [`${kg} за неделю. Похоже, кто-то зачастил к котлу Снафа.`, `${kg}. Белиар радуется каждому лишнему куску мяса.`]),
		);
	}
	if (w && w.goal !== undefined && w.toGoal !== undefined && Math.abs(w.toGoal) <= 0.3) lines.push("Цель по весу достигнута. Даже Ксардас записал бы это в свои свитки.");
	const t = d.today;
	if (d.goals.kcal > 0 && t.kcal !== undefined && t.kcal > d.goals.kcal * 1.15) {
		lines.push(`${Math.round(t.kcal - d.goals.kcal)} ккал сверх нормы. Пир, как в замке рудных баронов.`, "Столько мясного рагу даже Снаф за раз не варит.");
	}
	if (d.goals.water > 0 && (t.water ?? 0) < d.goals.water / 2 && new Date().getHours() >= 15) lines.push("Пей воду, а не болотник. До нормы ещё далеко.");
	if (w && w.idle >= 7) lines.push(`${w.idle} ${pluralRu(w.idle, DAYS)} без взвешивания. Весы в Старом лагере покрылись пылью.`);
	if (!lines.length) {
		if (ate(t)) lines.push("Рацион записан. Хороший стражник знает, чем кормится.", "Еда учтена — силы будут и для меча, и для пера.");
		else lines.push("Запиши, что ел сегодня, — даже рудокопам в шахте считали паёк.", "Пустой лист в разделе «Питание». Что было на завтрак?");
	}
	return pick(lines);
}
