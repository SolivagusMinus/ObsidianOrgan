// Words to their stems, so "митоз", "митоза" and "о митозе" count as one word.
// Russian: the Snowball (Porter) stemmer; English: a light suffix strip.

const VOWELS = "аеиоуыэюя";

const PERFECTIVE_1 = ["вшись", "вши", "в"]; // after а/я
const PERFECTIVE_2 = ["ившись", "ывшись", "ивши", "ывши", "ив", "ыв"];
const REFLEXIVE = ["ся", "сь"];
const ADJECTIVE = ["ими", "ыми", "его", "ого", "ему", "ому", "ее", "ие", "ые", "ое", "ей", "ий", "ый", "ой", "ем", "им", "ым", "ом", "их", "ых", "ую", "юю", "ая", "яя", "ою", "ею"];
const PARTICIPLE_1 = ["ем", "нн", "вш", "ющ", "щ"]; // after а/я
const PARTICIPLE_2 = ["ивш", "ывш", "ующ"];
const VERB_1 = ["ешь", "нно", "ете", "йте", "ла", "на", "ли", "й", "л", "ем", "н", "ло", "но", "ет", "ют", "ны", "ть"]; // after а/я
const VERB_2 = ["уйте", "ейте", "ила", "ыла", "ена", "ите", "или", "ыли", "ило", "ыло", "ено", "ует", "уют", "ены", "ить", "ыть", "ишь", "ей", "уй", "ил", "ыл", "им", "ым", "ен", "ят", "ит", "ыт", "ую", "ю"];
const NOUN = ["иями", "ями", "ами", "ией", "иям", "ием", "иях", "ев", "ов", "ие", "ье", "еи", "ии", "ей", "ой", "ий", "ям", "ем", "ам", "ом", "ях", "ах", "ию", "ью", "ия", "ья", "а", "е", "и", "й", "о", "у", "ы", "ь", "ю", "я"];
const byLength = (a: string[]) => [...a].sort((x, y) => y.length - x.length);
const P1 = byLength(PERFECTIVE_1);
const P2 = byLength(PERFECTIVE_2);
const ADJ = byLength(ADJECTIVE);
const PT1 = byLength(PARTICIPLE_1);
const PT2 = byLength(PARTICIPLE_2);
const V1 = byLength(VERB_1);
const V2 = byLength(VERB_2);
const N = byLength(NOUN);

/** Removes the longest ending from `list` (for group 1: only after а/я). Returns the new word or null. */
function strip(w: string, start: number, list: string[], afterAYa = false): string | null {
	for (const e of list) {
		if (w.length - e.length < start || !w.endsWith(e)) continue;
		if (afterAYa) {
			const prev = w[w.length - e.length - 1];
			if (prev !== "а" && prev !== "я") continue;
		}
		return w.slice(0, w.length - e.length);
	}
	return null;
}

function regions(w: string): { rv: number; r2: number } {
	let rv = w.length;
	for (let i = 0; i < w.length; i++)
		if (VOWELS.includes(w[i])) {
			rv = i + 1;
			break;
		}
	// R1: after the first non-vowel following a vowel; R2: the same inside R1.
	const after = (from: number) => {
		for (let i = from; i < w.length - 1; i++) if (VOWELS.includes(w[i]) && !VOWELS.includes(w[i + 1])) return i + 2;
		return w.length;
	};
	const r1 = after(0);
	return { rv, r2: after(r1) };
}

export function stemRu(word: string): string {
	let w = word.toLowerCase().replace(/ё/g, "е");
	if (w.length < 3) return w;
	const { rv, r2 } = regions(w);
	// Step 1
	let s = strip(w, rv, P1, true) ?? strip(w, rv, P2);
	if (s !== null) w = s;
	else {
		w = strip(w, rv, REFLEXIVE) ?? w;
		s = strip(w, rv, ADJ);
		if (s !== null) {
			w = s;
			w = strip(w, rv, PT1, true) ?? strip(w, rv, PT2) ?? w;
		} else {
			s = strip(w, rv, V1, true) ?? strip(w, rv, V2);
			if (s !== null) w = s;
			else w = strip(w, rv, N) ?? w;
		}
	}
	// Step 2
	if (w.length > rv && w.endsWith("и")) w = w.slice(0, -1);
	// Step 3
	if (w.length - 4 >= r2 && w.endsWith("ость")) w = w.slice(0, -4);
	else if (w.length - 3 >= r2 && w.endsWith("ост")) w = w.slice(0, -3);
	// Step 4
	if (w.endsWith("ейше") && w.length - 4 >= rv) w = w.slice(0, -4);
	else if (w.endsWith("ейш") && w.length - 3 >= rv) w = w.slice(0, -3);
	if (w.endsWith("нн")) w = w.slice(0, -1);
	else if (w.endsWith("ь") && w.length - 1 >= rv) w = w.slice(0, -1);
	return w;
}

export function stemEn(word: string): string {
	let w = word.toLowerCase();
	if (w.length < 4) return w;
	if (w.endsWith("ies") && w.length > 4) return w.slice(0, -3) + "y";
	if (/(ss|sh|ch|x|z)es$/.test(w)) return w.slice(0, -2);
	if (w.endsWith("ing") && w.length > 5) w = w.slice(0, -3);
	else if (w.endsWith("ed") && w.length > 4) w = w.slice(0, -2);
	else if (w.endsWith("ly") && w.length > 4) w = w.slice(0, -2);
	else if (w.endsWith("s") && !w.endsWith("ss") && !w.endsWith("us")) w = w.slice(0, -1);
	// running → run, stopped → stop
	if (/([bdgmnprt])\1$/.test(w)) w = w.slice(0, -1);
	return w;
}

/** Stems that are one word: equal, or one a prefix of the other (хромос / хромосом). */
export function sameStem(a: string, b: string): boolean {
	if (a === b) return true;
	const [s, l] = a.length < b.length ? [a, b] : [b, a];
	return s.length >= 4 && l.length - s.length <= 2 && l.startsWith(s);
}

export function stem(word: string): string {
	return /[а-яё]/i.test(word) ? stemRu(word) : stemEn(word);
}

const STOP = new Set(
	(
		"и в во не что он на я с со как а то все она так его но да ты к у же вы за бы по только ее мне было вот от меня еще нет о из ему теперь когда даже ну вдруг ли если уже или ни быть был него до вас нибудь опять уж вам ведь там потом себя ничего ей может они тут где есть надо ней для мы тебя их чем была сам чтоб без будто чего раз тоже себе под будет ж тогда кто этот того потому этого какой совсем ним здесь этом один почти мой тем чтобы нее сейчас были куда зачем всех никогда можно при наконец два об другой хоть после над больше тот через эти нас про всего них какая много разве три эту моя впрочем хорошо свою этой перед иногда лучше чуть том нельзя такой им более всегда конечно всю между это эта также очень которые который которая которое которых также лишь весь всё свой его её their the a an and or of to in on at for is are was were be been it this that with as by from not but"
	).split(" "),
);

export function isStop(word: string): boolean {
	return STOP.has(word.toLowerCase().replace(/ё/g, "е"));
}

export interface Token {
	word: string;
	stem: string;
	start: number;
	end: number;
}

/** Words of a text with their stems and positions. */
export function tokens(text: string): Token[] {
	const out: Token[] = [];
	const re = /[\p{L}\p{N}]+(?:[-'’][\p{L}\p{N}]+)*/gu;
	let m: RegExpExecArray | null;
	while ((m = re.exec(text))) out.push({ word: m[0], stem: stem(m[0]), start: m.index, end: m.index + m[0].length });
	return out;
}

/** Stems of the meaningful words (no stop words, no tiny ones). */
export function keyStems(text: string): string[] {
	return tokens(text)
		.filter((t) => t.word.length > 2 && !isStop(t.word) && !/^\d+$/.test(t.word))
		.map((t) => t.stem);
}
