// Spaced repetition of notes (SM-2 style, like Anki). The state lives in the
// note's frontmatter with the same keys as the Spaced Repetition plugin, so it
// syncs with the note and survives renames:
//
//   sr-due: 2026-12-14
//   sr-interval: 6
//   sr-ease: 250
//   sr-streak: 3        ← ours: correct recalls in a row = the note's fire

export type Grade = 0 | 1 | 2 | 3;
export const GRADES: { g: Grade; label: string; key: string }[] = [
	{ g: 0, label: "Забыл", key: "1" },
	{ g: 1, label: "С трудом", key: "2" },
	{ g: 2, label: "Помню", key: "3" },
	{ g: 3, label: "Легко", key: "4" },
];

export interface ReviewState {
	due: string;
	interval: number;
	ease: number;
	streak: number;
}

export const MAX_INTERVAL = 365;
export const FIRE_MAX = 5;

const DAY = 86400000;

/** "YYYY-MM-DD" → days since the epoch (local calendar days). */
export function dayNum(key: string): number {
	const [y, m, d] = key.split("-").map(Number);
	return Math.round(Date.UTC(y, (m || 1) - 1, d || 1) / DAY);
}

export function keyOfDay(n: number): string {
	const d = new Date(n * DAY);
	return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
}

export const addDaysKey = (key: string, n: number) => keyOfDay(dayNum(key) + n);
export const daysBetween = (from: string, to: string) => dayNum(to) - dayNum(from);

/** Reads the state from frontmatter; null for a note never reviewed. */
export function readState(fm: Record<string, unknown> | undefined | null): ReviewState | null {
	if (!fm) return null;
	const due = fm["sr-due"];
	const dueKey = typeof due === "string" ? due.slice(0, 10) : due instanceof Date ? due.toISOString().slice(0, 10) : "";
	if (!/^\d{4}-\d{2}-\d{2}$/.test(dueKey)) return null;
	const num = (v: unknown, def: number) => {
		const n = typeof v === "number" ? v : parseFloat(String(v ?? ""));
		return Number.isFinite(n) ? n : def;
	};
	return {
		due: dueKey,
		interval: Math.max(0, Math.round(num(fm["sr-interval"], 1))),
		ease: Math.max(130, Math.round(num(fm["sr-ease"], 250))),
		streak: Math.max(0, Math.round(num(fm["sr-streak"], 0))),
	};
}

export function writeState(fm: Record<string, unknown>, st: ReviewState) {
	fm["sr-due"] = st.due;
	fm["sr-interval"] = st.interval;
	fm["sr-ease"] = st.ease;
	fm["sr-streak"] = st.streak;
}

/** The next state after a review graded `g` on day `today`. */
export function schedule(prev: ReviewState | null, g: Grade, today: string): ReviewState {
	const ease0 = prev?.ease ?? 250;
	const streak0 = prev?.streak ?? 0;
	let base = prev?.interval ?? 0;
	// Remembered although late: the memory held longer than planned.
	if (prev && g >= 2) {
		const late = daysBetween(prev.due, today);
		if (late > 0) base = Math.round((base + base + late) / 2);
	}
	let interval: number;
	let ease = ease0;
	let streak = streak0;
	switch (g) {
		case 0:
			interval = 1;
			ease = Math.max(130, ease0 - 20);
			streak = 0;
			break;
		case 1:
			interval = Math.max(1, Math.round(base * 1.2));
			ease = Math.max(130, ease0 - 15);
			streak = streak0 + 1;
			break;
		case 2:
			interval = streak0 === 0 ? 1 : streak0 === 1 ? 3 : Math.max(base + 1, Math.round((base * ease0) / 100));
			streak = streak0 + 1;
			break;
		default:
			interval = streak0 === 0 ? 4 : Math.max(base + 2, Math.round(((base * ease0) / 100) * 1.3));
			ease = ease0 + 15;
			streak = streak0 + 1;
	}
	interval = Math.min(MAX_INTERVAL, interval);
	return { due: addDaysKey(today, interval), interval, ease, streak };
}

/** One grade for a note from its cards: one card forgotten pulls it down. */
export function noteGrade(cardGrades: Grade[]): Grade {
	if (!cardGrades.length) return 2;
	const avg = cardGrades.reduce((a: number, g) => a + g, 0) / cardGrades.length;
	return Math.max(0, Math.min(3, Math.floor(avg + 0.25))) as Grade;
}

export type FireState = "new" | "lit" | "due" | "smolder" | "out";

export interface Fire {
	/** 0..FIRE_MAX. */
	level: number;
	state: FireState;
	/** Days until due (negative = overdue). */
	inDays: number;
}

/**
 * The note's fire: grows with correct recalls in a row; once the note is
 * overdue it smoulders and finally goes out. Forgetting puts it out at once.
 */
export function fireOf(st: ReviewState | null, today: string): Fire {
	if (!st) return { level: 0, state: "new", inDays: 0 };
	const inDays = daysBetween(today, st.due);
	// Added by hand and never reviewed yet.
	if (st.streak <= 0 && st.interval === 0) return { level: 0, state: "new", inDays };
	const full = Math.min(FIRE_MAX, st.streak);
	if (full <= 0) return { level: 0, state: "out", inDays };
	if (inDays > 0) return { level: full, state: "lit", inDays };
	if (inDays === 0) return { level: full, state: "due", inDays };
	const steps = Math.ceil(-inDays / Math.max(1, st.interval / 2));
	const level = full - steps;
	return level > 0 ? { level, state: "smolder", inDays } : { level: 0, state: "out", inDays };
}

/** "сегодня", "завтра", "через 5 дн.", "через 2 мес." */
export function whenRu(days: number): string {
	if (days <= 0) return "сегодня";
	if (days === 1) return "завтра";
	if (days < 30) return `через ${days} дн.`;
	if (days < 365) return `через ${Math.round(days / 30)} мес.`;
	return "через год";
}
