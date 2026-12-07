// "Вес" and "Питание" tabs of the statistics, their dialogs, and the small
// pieces for the calendar's day card and the terminal.

import { Modal, Notice, moment, setIcon, setTooltip } from "obsidian";
import type FolderHubPlugin from "./main";
import { todayKey } from "./tracker";
import { pluralRu } from "./words";
import { DayHealth, WeightStats, bodyPhrase, formatDelta, formatKg, formatMeal } from "./health";

const KEY = "YYYY-MM-DD";
const SVG_NS = "http://www.w3.org/2000/svg";
const DAYS: [string, string, string] = ["день", "дня", "дней"];
const kg1 = (v: number) => String(Math.round(v * 10) / 10).replace(".", ",");
const int = (v: number) => Math.round(v).toLocaleString("ru-RU");

function svg(tag: string, attrs: Record<string, string | number>): SVGElement {
	const el = document.createElementNS(SVG_NS, tag);
	for (const k in attrs) el.setAttribute(k, String(attrs[k]));
	return el;
}

function countUp(el: HTMLElement, to: number, animate: boolean, fmt: (n: number) => string) {
	if (!animate || !Number.isFinite(to)) {
		el.textContent = fmt(to);
		return;
	}
	const t0 = performance.now();
	const from = to * 0.9;
	const tick = (t: number) => {
		const k = Math.min(1, (t - t0) / 700);
		el.textContent = fmt(from + (to - from) * (1 - Math.pow(1 - k, 3)));
		if (k < 1 && el.isConnected) requestAnimationFrame(tick);
	};
	el.textContent = fmt(from);
	requestAnimationFrame(tick);
}

function disabledCard(root: HTMLElement, p: FolderHubPlugin) {
	const card = root.createDiv({ cls: "fh-card" });
	card.createDiv({ cls: "fh-title", text: "Вес и питание выключены" });
	card.createDiv({ cls: "fh-muted", text: "Включите их в настройках ObsOrg → «Вес тела и питание»." });
	const b = card.createEl("button", { cls: "mod-cta", text: "Включить" });
	b.addEventListener("click", async () => {
		p.settings.healthEnabled = true;
		await p.saveSettings();
	});
}

function addButton(parent: HTMLElement, icon: string, text: string, onClick: () => void, cta = true) {
	const b = parent.createEl("button", { cls: (cta ? "mod-cta " : "") + "fh-stats-add" });
	setIcon(b.createSpan(), icon);
	b.createSpan({ text });
	b.addEventListener("click", onClick);
	return b;
}

/** Wants to lose weight: goal below the first weigh-in (no goal → yes). */
function wantsDown(w: WeightStats | null): boolean {
	return !w || w.goal === undefined || w.goal <= w.first.w;
}

// ------------------------------------------------------------ weight tab

let chartDays = 90;

export function renderWeight(root: HTMLElement, p: FolderHubPlugin, anim: boolean) {
	const tr = p.workouts;
	if (!tr.healthOn) return disabledCard(root, p);
	const w = tr.weight();
	const d = tr.diet();
	const down = wantsDown(w);

	const hero = root.createDiv({ cls: "fh-card fh-body-hero" });
	const head = hero.createDiv({ cls: "fh-row-between" });
	const t = head.createDiv({ cls: "fh-title fh-stats-title" });
	setIcon(t.createSpan({ cls: "fh-body-icon" }), "scale");
	t.createSpan({ text: "Вес тела" });
	addButton(head, "plus", "Взвеситься", () => new WeightModal(p, w?.current).open());

	if (!w) {
		hero.createDiv({ cls: "fh-muted fh-body-empty", text: "Взвешиваний пока нет. Запишите в заметке дня строку «Вес тела: 72,4» или нажмите «Взвеситься»." });
		return;
	}
	const big = hero.createDiv({ cls: "fh-body-big" });
	countUp(big.createSpan({ cls: "fh-body-num" }), w.current, anim, kg1);
	big.createSpan({ cls: "fh-body-unit", text: "кг" });
	hero.createDiv({ cls: "fh-muted fh-body-when", text: w.idle === 0 ? "сегодня" : w.idle === 1 ? "вчера" : `${w.idle} ${pluralRu(w.idle, DAYS)} назад` });
	hero.createDiv({ cls: "fh-body-phrase", text: bodyPhrase(w, d, Math.floor(Date.now() / 20_000), down) });

	const tiles = hero.createDiv({ cls: "fh-stats-tiles" });
	const tile = (label: string, value: string, tone: "good" | "bad" | "", tip: string, i: number) => {
		const el = tiles.createDiv({ cls: `fh-stats-tile ${tone ? "is-" + tone : ""}` });
		el.style.setProperty("--i", String(i));
		setTooltip(el, tip);
		el.createDiv({ cls: "fh-stats-num fh-body-delta", text: value });
		el.createDiv({ cls: "fh-stats-label", text: label });
	};
	const tone = (v: number | undefined): "good" | "bad" | "" => (v === undefined || Math.abs(v) < 0.1 ? "" : v < 0 === down ? "good" : "bad");
	tile("за неделю", formatDelta(w.change7), tone(w.change7), "К последнему взвешиванию неделю назад и раньше", 0);
	tile("за месяц", formatDelta(w.change30), tone(w.change30), "К последнему взвешиванию месяц назад и раньше", 1);
	const total = Math.round((w.current - w.first.w) * 10) / 10;
	tile("с начала", formatDelta(total), tone(total), `С ${moment(w.first.date, KEY).format("D MMMM YYYY")}: ${formatKg(w.first.w)}`, 2);
	if (w.goal !== undefined) tile("до цели", w.toGoal! === 0 ? "✓" : formatKg(Math.abs(w.toGoal!)), "", `Цель ${formatKg(w.goal)}`, 3);
	else tile("мин / макс", `${kg1(w.min.w)} / ${kg1(w.max.w)}`, "", "Минимум и максимум за всё время", 3);

	if (w.goal !== undefined) {
		const g = hero.createDiv({ cls: "fh-body-goal" });
		const labels = g.createDiv({ cls: "fh-row-between fh-muted" });
		labels.createSpan({ text: `старт ${formatKg(w.first.w)}` });
		labels.createSpan({ text: `${Math.round((w.progress ?? 0) * 100)}% пути` });
		labels.createSpan({ text: `цель ${formatKg(w.goal)}` });
		const fill = g.createDiv({ cls: "fh-body-goal-bar" }).createDiv({ cls: "fh-body-goal-fill" });
		const pct = `${Math.round((w.progress ?? 0) * 100)}%`;
		if (anim) {
			fill.style.width = "0%";
			window.setTimeout(() => (fill.style.width = pct), 120);
		} else fill.style.width = pct;
	}

	// --- chart
	const card = root.createDiv({ cls: "fh-card fh-body-chart-card" });
	const ch = card.createDiv({ cls: "fh-row-between" });
	ch.createDiv({ cls: "fh-title", text: "Динамика" });
	const per = ch.createDiv({ cls: "fh-seg fh-seg-small" });
	for (const [n, label] of [[30, "30 дн"], [90, "90 дн"], [0, "всё"]] as [number, string][]) {
		const b = per.createEl("button", { cls: "fh-seg-btn" + (chartDays === n ? " is-active" : ""), text: label });
		b.addEventListener("click", () => {
			chartDays = n;
			root.dispatchEvent(new CustomEvent("fh-stats-rerender"));
		});
	}
	weightChart(card.createDiv({ cls: "fh-body-chart" }), w, chartDays, anim);

	// --- recent
	const rec = root.createDiv({ cls: "fh-card" });
	rec.createDiv({ cls: "fh-title", text: "Взвешивания" });
	const list = rec.createDiv({ cls: "fh-stats-entries" });
	const pts = w.points.slice(-10).reverse();
	pts.forEach((pt, i) => {
		const prev = w.points[w.points.length - 2 - i];
		const row = list.createDiv({ cls: "fh-stats-entry" });
		row.style.setProperty("--i", String(i));
		row.createSpan({ cls: "fh-stats-entry-name", text: moment(pt.date, KEY).format("D MMMM, dd") });
		row.createSpan({ cls: "fh-stats-entry-sets", text: formatKg(pt.w) });
		if (prev) {
			const dv = Math.round((pt.w - prev.w) * 10) / 10;
			row.createSpan({ cls: `fh-body-d ${dv === 0 ? "" : dv < 0 === down ? "is-good" : "is-bad"}`, text: formatDelta(dv) });
		}
		row.addEventListener("click", () => void tr.openDay(pt.date));
	});
}

function weightChart(el: HTMLElement, w: WeightStats, days: number, anim: boolean) {
	const from = days ? moment().subtract(days, "days").format(KEY) : w.points[0].date;
	let pts = w.points.filter((x) => x.date >= from);
	if (pts.length < 2) pts = w.points.slice(-2);
	if (pts.length < 2) {
		el.createDiv({ cls: "fh-muted", text: "Для графика нужно хотя бы два взвешивания." });
		return;
	}
	const W = 320;
	const H = 140;
	const pad = { l: 34, r: 8, t: 10, b: 20 };
	const t0 = moment(pts[0].date, KEY).valueOf();
	const t1 = Math.max(t0 + 86_400_000, moment(pts[pts.length - 1].date, KEY).valueOf());
	const vals = pts.map((x) => x.w);
	if (w.goal !== undefined) vals.push(w.goal);
	let lo = Math.min(...vals);
	let hi = Math.max(...vals);
	if (hi - lo < 1) {
		lo -= 0.5;
		hi += 0.5;
	}
	const m = (hi - lo) * 0.12;
	lo -= m;
	hi += m;
	const X = (date: string) => pad.l + ((moment(date, KEY).valueOf() - t0) / (t1 - t0)) * (W - pad.l - pad.r);
	const Y = (v: number) => pad.t + (1 - (v - lo) / (hi - lo)) * (H - pad.t - pad.b);
	const s = svg("svg", { viewBox: `0 0 ${W} ${H}`, class: "fh-wchart" + (anim ? " is-anim" : "") });
	// grid + labels
	for (let k = 0; k <= 3; k++) {
		const v = lo + ((hi - lo) * k) / 3;
		s.appendChild(svg("line", { x1: pad.l, x2: W - pad.r, y1: Y(v), y2: Y(v), class: "fh-wchart-grid" }));
		const tx = svg("text", { x: pad.l - 4, y: Y(v) + 3, class: "fh-wchart-label", "text-anchor": "end" });
		tx.textContent = kg1(v);
		s.appendChild(tx);
	}
	for (const [date, anchor] of [[pts[0].date, "start"], [pts[pts.length - 1].date, "end"]] as const) {
		const tx = svg("text", { x: X(date), y: H - 5, class: "fh-wchart-label", "text-anchor": anchor });
		tx.textContent = moment(date, KEY).format("D MMM");
		s.appendChild(tx);
	}
	if (w.goal !== undefined) {
		s.appendChild(svg("line", { x1: pad.l, x2: W - pad.r, y1: Y(w.goal), y2: Y(w.goal), class: "fh-wchart-goal" }));
		const gt = svg("text", { x: W - pad.r, y: Y(w.goal) - 3, class: "fh-wchart-label is-goal", "text-anchor": "end" });
		gt.textContent = `цель ${kg1(w.goal)}`;
		s.appendChild(gt);
	}
	const line = pts.map((x, i) => `${i ? "L" : "M"}${X(x.date).toFixed(1)},${Y(x.w).toFixed(1)}`).join(" ");
	const base = Y(lo);
	s.appendChild(svg("path", { d: `${line} L${X(pts[pts.length - 1].date).toFixed(1)},${base} L${X(pts[0].date).toFixed(1)},${base} Z`, class: "fh-wchart-area" }));
	s.appendChild(svg("path", { d: line, class: "fh-wchart-line", pathLength: 1 }));
	pts.forEach((x, i) => {
		const c = svg("circle", { cx: X(x.date), cy: Y(x.w), r: i === pts.length - 1 ? 3.6 : 2.2, class: "fh-wchart-dot" + (i === pts.length - 1 ? " is-last" : "") });
		(c as SVGElement).style.setProperty("--i", String(i));
		const title = svg("title", {});
		title.textContent = `${moment(x.date, KEY).format("D MMMM")}: ${formatKg(x.w)}`;
		c.appendChild(title);
		s.appendChild(c);
	});
	el.appendChild(s);
}

// ------------------------------------------------------------ diet tab

export function renderDiet(root: HTMLElement, p: FolderHubPlugin, anim: boolean) {
	const tr = p.workouts;
	if (!tr.healthOn) return disabledCard(root, p);
	const d = tr.diet();
	const w = tr.weight();
	const t = d.today;
	const g = d.goals;

	const hero = root.createDiv({ cls: "fh-card fh-body-hero" });
	const head = hero.createDiv({ cls: "fh-row-between" });
	const title = head.createDiv({ cls: "fh-title fh-stats-title" });
	setIcon(title.createSpan({ cls: "fh-body-icon" }), "utensils");
	title.createSpan({ text: "Питание сегодня" });
	const btns = head.createDiv({ cls: "fh-body-btns" });
	addButton(btns, "droplet", "250 мл", () => void addWater(p, 250), false);
	addButton(btns, "plus", "Еда", () => new MealModal(p).open());

	const bars = hero.createDiv({ cls: "fh-macros" });
	const bar = (label: string, v: number | undefined, goal: number, unit: string, cls: string, i: number) => {
		const row = bars.createDiv({ cls: `fh-macro ${cls}` });
		row.style.setProperty("--i", String(i));
		row.createSpan({ cls: "fh-macro-label", text: label });
		const track = row.createDiv({ cls: "fh-macro-bar" });
		const fill = track.createDiv({ cls: "fh-macro-fill" });
		const val = v ?? 0;
		const over = goal > 0 && val > goal * 1.1 && cls === "is-kcal";
		row.toggleClass("is-over", over);
		row.toggleClass("is-done", goal > 0 && val >= goal * 0.9 && !over);
		const pct = goal > 0 ? Math.min(100, (val / goal) * 100) : val > 0 ? 100 : 0;
		if (anim) {
			fill.style.width = "0%";
			window.setTimeout(() => (fill.style.width = `${pct}%`), 120 + i * 80);
		} else fill.style.width = `${pct}%`;
		row.createSpan({ cls: "fh-macro-val", text: `${unit === "л" ? kg1(val) : int(val)}${goal > 0 ? ` / ${unit === "л" ? kg1(goal) : int(goal)}` : ""} ${unit}` });
	};
	bar("Калории", t.kcal, g.kcal, "ккал", "is-kcal", 0);
	bar("Белки", t.protein, g.protein, "г", "is-protein", 1);
	if (t.fat !== undefined || t.carbs !== undefined) {
		bar("Жиры", t.fat, 0, "г", "is-fat", 2);
		bar("Углеводы", t.carbs, 0, "г", "is-carbs", 3);
	}
	bar("Вода", t.water, g.water, "л", "is-water", 4);
	hero.createDiv({ cls: "fh-body-phrase", text: bodyPhrase(w, d, Math.floor(Date.now() / 20_000) + 1, wantsDown(w)) });

	// meals
	const meals = root.createDiv({ cls: "fh-card" });
	const mh = meals.createDiv({ cls: "fh-row-between" });
	mh.createDiv({ cls: "fh-title", text: "Приёмы пищи" });
	const open = mh.createEl("button", { cls: "fh-stats-link", text: "Заметка дня" });
	open.addEventListener("click", () => void tr.openDay(todayKey()));
	if (!t.meals.length) {
		meals.createDiv({ cls: "fh-muted", text: `Пока пусто. Под заголовком «## ${p.settings.dietHeading || "Питание"}» в заметке дня: «- Обед: гречка с курицей · 650 ккал · Б 45».` });
	} else {
		const list = meals.createDiv({ cls: "fh-stats-entries" });
		t.meals.forEach((m, i) => {
			const row = list.createDiv({ cls: "fh-stats-entry" });
			row.style.setProperty("--i", String(i));
			row.createSpan({ cls: "fh-stats-entry-name", text: m.name });
			const what = m.text
				.replace(/\d+(?:[.,]\d+)?\s*(?:ккал|kcal)/giu, "")
				.replace(/\s*[·,]\s*(?=[·,]|$)/g, "")
				.replace(/\s*·\s*/g, " · ")
				.replace(/^[\s·,]+|[\s·,]+$/g, "");
			if (what) row.createSpan({ cls: "fh-muted fh-meal-what", text: what });
			if (m.kcal) row.createSpan({ cls: "fh-stats-entry-sets", text: `${int(m.kcal)} ккал` });
			row.addEventListener("click", () => void tr.openDay(todayKey(), m.line));
		});
	}

	// 14 days
	const hist = root.createDiv({ cls: "fh-card" });
	hist.createDiv({ cls: "fh-title", text: "14 дней" });
	kcalChart(hist.createDiv({ cls: "fh-kcal-chart" }), d.days, g.kcal, (date) => void tr.openDay(date));

	const tiles = root.createDiv({ cls: "fh-card fh-stats-tiles fh-diet-tiles" });
	const tile = (label: string, value: string, tip: string, i: number) => {
		const el = tiles.createDiv({ cls: "fh-stats-tile" });
		el.style.setProperty("--i", String(i));
		setTooltip(el, tip);
		el.createDiv({ cls: "fh-stats-num", text: value });
		el.createDiv({ cls: "fh-stats-label", text: label });
	};
	tile("ккал в среднем", d.avgKcal !== undefined ? int(d.avgKcal) : "—", "За дни с записями из последних 7", 0);
	tile("белок в среднем", d.avgProtein !== undefined ? `${int(d.avgProtein)} г` : "—", "За дни с записями из последних 7", 1);
	tile("воды в среднем", d.avgWater !== undefined ? `${kg1(d.avgWater)} л` : "—", "За дни с записями из последних 7", 2);
	tile(g.kcal > 0 ? "дней в норме" : "дней записано", g.kcal > 0 ? `${d.onGoal7}/${d.logged7}` : `${d.logged7}/7`, g.kcal > 0 ? "Дней за неделю, когда калории в пределах ±10 % от нормы" : "Дней с калориями за последние 7", 3);
	if (d.streak > 1) tiles.createDiv({ cls: "fh-stats-idle fh-diet-streak", text: `Рацион записывается ${d.streak} ${pluralRu(d.streak, DAYS)} подряд` });
}

function kcalChart(el: HTMLElement, days: { date: string; kcal?: number; water?: number }[], goal: number, open: (d: string) => void) {
	const W = 320;
	const H = 120;
	const pad = { l: 4, r: 4, t: 8, b: 18 };
	const max = Math.max(goal * 1.25, ...days.map((d) => d.kcal ?? 0), 1);
	const bw = (W - pad.l - pad.r) / days.length;
	const Y = (v: number) => pad.t + (1 - v / max) * (H - pad.t - pad.b);
	const s = svg("svg", { viewBox: `0 0 ${W} ${H}`, class: "fh-kchart" });
	days.forEach((d, i) => {
		const x = pad.l + i * bw + bw * 0.15;
		const v = d.kcal ?? 0;
		const cls = !d.kcal ? "is-empty" : goal > 0 ? (v > goal * 1.1 ? "is-over" : v >= goal * 0.9 ? "is-ok" : "is-under") : "is-ok";
		const h = d.kcal ? Math.max(2, H - pad.b - Y(v)) : 2;
		const r = svg("rect", { x, y: H - pad.b - h, width: bw * 0.7, height: h, rx: 2, class: cls });
		(r as SVGElement).style.setProperty("--i", String(i));
		const t = svg("title", {});
		t.textContent = `${moment(d.date, KEY).format("D MMMM, dd")}: ${d.kcal ? `${int(v)} ккал` : "не записано"}${d.water ? ` · вода ${kg1(d.water)} л` : ""}`;
		r.appendChild(t);
		r.addEventListener("click", () => open(d.date));
		s.appendChild(r);
		if (i % 2 === days.length % 2 || i === days.length - 1) {
			const tx = svg("text", { x: x + bw * 0.35, y: H - 5, class: "fh-wchart-label", "text-anchor": "middle" });
			tx.textContent = moment(d.date, KEY).format("D");
			s.appendChild(tx);
		}
	});
	if (goal > 0) {
		s.appendChild(svg("line", { x1: pad.l, x2: W - pad.r, y1: Y(goal), y2: Y(goal), class: "fh-wchart-goal" }));
	}
	el.appendChild(s);
}

async function addWater(p: FolderHubPlugin, ml: number) {
	try {
		await p.workouts.addLine(todayKey(), p.settings.dietHeading || "Питание", `- Вода: ${ml} мл`);
		new Notice(`Вода +${ml} мл`);
	} catch (e) {
		console.error(e);
		new Notice("Не удалось записать воду");
	}
}

// ------------------------------------------------------------ dialogs

export class WeightModal extends Modal {
	constructor(private plugin: FolderHubPlugin, private last?: number) {
		super(plugin.app);
	}

	onOpen() {
		this.titleEl.setText("Вес сегодня");
		const { contentEl } = this;
		contentEl.addClass("fh-wo-modal");
		const form = contentEl.createEl("form", { cls: "fh-wo-form" });
		const l = form.createEl("label", { cls: "fh-wo-field is-wide" });
		l.createSpan({ cls: "fh-wo-label", text: "Вес, кг" });
		const input = l.createEl("input", { type: "number", attr: { step: "0.1", min: "20", max: "400", inputmode: "decimal", placeholder: "72,4" } });
		if (this.last) input.value = String(this.last);
		contentEl.createDiv({ cls: "fh-muted fh-wo-where", text: "Запишется в заметку дня строкой «Вес тела: …». Если вы уже взвешивались сегодня, значение заменится." });
		const buttons = contentEl.createDiv({ cls: "modal-button-container" });
		const ok = buttons.createEl("button", { cls: "mod-cta", text: "Записать" });
		buttons.createEl("button", { text: "Отмена" }).addEventListener("click", () => this.close());
		const submit = async () => {
			const v = parseFloat(input.value.replace(",", "."));
			if (!(v >= 20 && v <= 400)) return new Notice("Вес — число от 20 до 400");
			ok.disabled = true;
			try {
				await this.plugin.workouts.setWeight(todayKey(), v);
				new Notice(`Вес ${formatKg(v)} записан`);
				this.close();
			} catch (e) {
				console.error(e);
				new Notice("Не удалось записать вес");
				ok.disabled = false;
			}
		};
		form.addEventListener("submit", (e) => {
			e.preventDefault();
			void submit();
		});
		ok.addEventListener("click", () => void submit());
		window.setTimeout(() => input.select(), 30);
	}

	onClose() {
		this.contentEl.empty();
	}
}

const MEALS = ["Завтрак", "Обед", "Ужин", "Перекус"];

export class MealModal extends Modal {
	constructor(private plugin: FolderHubPlugin) {
		super(plugin.app);
	}

	onOpen() {
		this.titleEl.setText("Еда сегодня");
		const { contentEl } = this;
		contentEl.addClass("fh-wo-modal");
		const form = contentEl.createEl("form", { cls: "fh-wo-form" });
		const field = (label: string, cls = "") => {
			const l = form.createEl("label", { cls: `fh-wo-field ${cls}` });
			l.createSpan({ cls: "fh-wo-label", text: label });
			return l;
		};
		const mealSel = field("Приём", "is-half").createEl("select");
		for (const m of MEALS) mealSel.createEl("option", { text: m, attr: { value: m } });
		const h = new Date().getHours();
		mealSel.value = h < 11 ? "Завтрак" : h < 16 ? "Обед" : h < 21 ? "Ужин" : "Перекус";
		const kcalIn = field("Ккал", "is-half").createEl("input", { type: "number", attr: { min: "0", inputmode: "numeric", placeholder: "650" } });
		const whatIn = field("Что ели", "is-wide").createEl("input", { type: "text", attr: { placeholder: "гречка с курицей", autocomplete: "off" } });
		const pIn = field("Белки, г").createEl("input", { type: "number", attr: { min: "0", inputmode: "numeric", placeholder: "—" } });
		const fIn = field("Жиры, г").createEl("input", { type: "number", attr: { min: "0", inputmode: "numeric", placeholder: "—" } });
		const cIn = field("Углеводы, г").createEl("input", { type: "number", attr: { min: "0", inputmode: "numeric", placeholder: "—" } });

		// Quick picks: recent meals with their numbers.
		const log = this.plugin.workouts.healthLog();
		const seen = new Set<string>();
		const recent: DayHealth["meals"] = [];
		for (const k of Object.keys(log).sort().reverse()) {
			for (const m of log[k].meals) {
				const id = (m.text || m.name).toLowerCase();
				if (!m.text || seen.has(id)) continue;
				seen.add(id);
				recent.push(m);
			}
			if (recent.length >= 8) break;
		}
		if (recent.length) {
			const chips = contentEl.createDiv({ cls: "fh-wo-chips" });
			chips.createSpan({ cls: "fh-muted", text: "Недавнее:" });
			for (const m of recent.slice(0, 8)) {
				const what = m.text.split(/\s*[·,]\s*/)[0];
				const b = chips.createEl("button", { cls: "fh-wo-chip", text: what.length > 24 ? what.slice(0, 24) + "…" : what, attr: { type: "button" } });
				setTooltip(b, `${m.name}: ${m.text}`);
				b.addEventListener("click", () => {
					whatIn.value = what;
					kcalIn.value = m.kcal ? String(m.kcal) : "";
					const g = (re: RegExp) => m.text.match(re)?.[1] ?? "";
					pIn.value = g(/(?<![а-яё])б\s*[:\-]?\s*(\d+)/iu);
					fIn.value = g(/(?<![а-яё])ж\s*[:\-]?\s*(\d+)/iu);
					cIn.value = g(/(?<![а-яё])у\s*[:\-]?\s*(\d+)/iu);
					update();
				});
			}
		}
		const preview = contentEl.createDiv({ cls: "fh-wo-preview" });
		contentEl.createDiv({ cls: "fh-muted fh-wo-where", text: `Строка попадёт в заметку дня под заголовок «${this.plugin.settings.dietHeading || "Питание"}».` });
		const buttons = contentEl.createDiv({ cls: "modal-button-container" });
		const ok = buttons.createEl("button", { cls: "mod-cta", text: "Записать" });
		buttons.createEl("button", { text: "Отмена" }).addEventListener("click", () => this.close());
		const n = (i: HTMLInputElement) => Math.round(Number(i.value)) || undefined;
		const line = () => (whatIn.value.trim() || n(kcalIn) ? formatMeal(mealSel.value, whatIn.value.replace(/[\n:]/g, " "), n(kcalIn), n(pIn), n(fIn), n(cIn)) : null);
		const update = () => {
			const l = line();
			preview.setText(l ?? "Напишите, что ели, или калории");
			preview.toggleClass("is-empty", !l);
			ok.disabled = !l;
		};
		const submit = async () => {
			const l = line();
			if (!l) return;
			ok.disabled = true;
			try {
				await this.plugin.workouts.addLine(todayKey(), this.plugin.settings.dietHeading || "Питание", l);
				new Notice(`Записано: ${l.replace(/^- /, "")}`);
				this.close();
			} catch (e) {
				console.error(e);
				new Notice("Не удалось записать");
				ok.disabled = false;
			}
		};
		[whatIn, kcalIn, pIn, fIn, cIn].forEach((i) => i.addEventListener("input", update));
		mealSel.addEventListener("change", update);
		form.addEventListener("submit", (e) => {
			e.preventDefault();
			void submit();
		});
		ok.addEventListener("click", () => void submit());
		update();
		window.setTimeout(() => whatIn.focus(), 30);
	}

	onClose() {
		this.contentEl.empty();
	}
}

// ------------------------------------------------------------ small pieces

/** Weight and food of a day for the calendar's day card. */
export function renderDayHealth(el: HTMLElement, p: FolderHubPlugin, date: string) {
	if (!p.workouts.healthOn) return;
	const h = p.workouts.healthLog()[date];
	if (!h) return;
	const parts: string[] = [];
	if (h.weight !== undefined) parts.push(`вес ${formatKg(h.weight)}`);
	if (h.kcal !== undefined) parts.push(`${int(h.kcal)} ккал`);
	if (h.protein !== undefined) parts.push(`белок ${int(h.protein)} г`);
	if (h.water !== undefined) parts.push(`вода ${kg1(h.water)} л`);
	if (parts.length) {
		const line = el.createDiv({ cls: "fh-detail-line" });
		setIcon(line.createSpan({ cls: "fh-icon" }), "utensils");
		line.createSpan({ text: parts.join(" · ") });
	}
	if (h.meals.length) {
		el.createDiv({ cls: "fh-subtitle", text: `Питание (${h.meals.length})` });
		const list = el.createEl("ul", { cls: "fh-note-list fh-train-list" });
		h.meals.forEach((m, i) => {
			const li = list.createEl("li");
			li.style.setProperty("--i", String(i));
			const a = li.createEl("a", { cls: "internal-link", text: m.name });
			a.addEventListener("click", (ev) => {
				ev.preventDefault();
				void p.workouts.openDay(date, m.line);
			});
			if (m.text) li.createSpan({ cls: "fh-muted", text: ` ${m.text}` });
		});
	}
}

/** Terminal lines: weight and today's food. */
export function terminalBody(p: FolderHubPlugin): [string, string][] {
	if (!p.workouts.healthOn) return [];
	const w = p.workouts.weight();
	const d = p.workouts.diet();
	const rows: [string, string][] = [];
	if (w) rows.push(["ВЕС", `${kg1(w.current)} КГ (${formatDelta(w.change7).toUpperCase()} ЗА НЕД.)`]);
	if (w?.goal !== undefined) rows.push(["ДО ЦЕЛИ", `${kg1(Math.abs(w.toGoal!))} КГ`]);
	const t = d.today;
	if (t.kcal !== undefined || d.goals.kcal) rows.push(["ККАЛ СЕГОДНЯ", `${int(t.kcal ?? 0)}${d.goals.kcal ? ` / ${int(d.goals.kcal)}` : ""}`]);
	if (t.protein !== undefined) rows.push(["БЕЛОК", `${int(t.protein)} Г`]);
	if (t.water !== undefined || d.goals.water) rows.push(["ВОДА", `${kg1(t.water ?? 0)}${d.goals.water ? ` / ${kg1(d.goals.water)}` : ""} Л`]);
	return rows;
}
