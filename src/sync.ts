// Pure helpers for the built-in LAN sync (no Obsidian dependency): the
// three-way plan, path safety, conflict names, text merge and the
// "one person" statistics shared by every device.

import type { StatsData } from "./words";

export const SYNC_PORT = 27184;
export const PROTOCOL = 1;

export interface FileMeta {
	path: string;
	mtime: number;
	size: number;
}

/** What both sides looked like after the last successful sync of a path. */
export interface BaseEntry {
	/** Local mtime / size. */
	lm: number;
	ls: number;
	/** Remote mtime / size. */
	rm: number;
	rs: number;
}
export type Base = Record<string, BaseEntry>;

export type SyncAction =
	| { kind: "upload"; path: string; local: FileMeta }
	| { kind: "download"; path: string; remote: FileMeta }
	| { kind: "deleteLocal"; path: string }
	| { kind: "deleteRemote"; path: string }
	/** Changed (or created) on both sides: compare the bytes. */
	| { kind: "both"; path: string; local: FileMeta; remote: FileMeta }
	/** Same file on both sides, just not recorded yet. */
	| { kind: "adopt"; path: string; local: FileMeta; remote: FileMeta }
	/** Gone on both sides. */
	| { kind: "forget"; path: string };

/** mtimes closer than this count as equal (file systems round them differently). */
export const MTIME_SLACK = 2000;

const changed = (m: FileMeta, mtime: number, size: number) => m.size !== size || Math.abs(m.mtime - mtime) > MTIME_SLACK;

/**
 * Decides what to do with every path, given both file lists and the state of
 * the last sync. A file missing on one side counts as deleted only if the
 * last sync saw it there and the other side hasn't touched it since.
 */
export function planSync(local: FileMeta[], remote: FileMeta[], base: Base): SyncAction[] {
	const L = new Map(local.map((f) => [f.path, f]));
	const R = new Map(remote.map((f) => [f.path, f]));
	const paths = new Set<string>([...L.keys(), ...R.keys(), ...Object.keys(base)]);
	const out: SyncAction[] = [];
	for (const path of [...paths].sort()) {
		const l = L.get(path);
		const r = R.get(path);
		const b = base[path];
		if (l && r) {
			if (!b) {
				if (l.size === r.size && Math.abs(l.mtime - r.mtime) <= MTIME_SLACK) out.push({ kind: "adopt", path, local: l, remote: r });
				else out.push({ kind: "both", path, local: l, remote: r });
				continue;
			}
			const lc = changed(l, b.lm, b.ls);
			const rc = changed(r, b.rm, b.rs);
			if (lc && rc) out.push({ kind: "both", path, local: l, remote: r });
			else if (lc) out.push({ kind: "upload", path, local: l });
			else if (rc) out.push({ kind: "download", path, remote: r });
		} else if (l) {
			if (!b) out.push({ kind: "upload", path, local: l });
			// Deleted over there; keep it if it was edited here since.
			else if (changed(l, b.lm, b.ls)) out.push({ kind: "upload", path, local: l });
			else out.push({ kind: "deleteLocal", path });
		} else if (r) {
			if (!b) out.push({ kind: "download", path, remote: r });
			else if (changed(r, b.rm, b.rs)) out.push({ kind: "download", path, remote: r });
			else out.push({ kind: "deleteRemote", path });
		} else if (b) {
			out.push({ kind: "forget", path });
		}
	}
	return out;
}

export interface PlanSummary {
	up: number;
	down: number;
	delLocal: number;
	delRemote: number;
	both: number;
	work: number;
}

export function summarizePlan(plan: SyncAction[]): PlanSummary {
	const s: PlanSummary = { up: 0, down: 0, delLocal: 0, delRemote: 0, both: 0, work: 0 };
	for (const a of plan) {
		if (a.kind === "upload") s.up++;
		else if (a.kind === "download") s.down++;
		else if (a.kind === "deleteLocal") s.delLocal++;
		else if (a.kind === "deleteRemote") s.delRemote++;
		else if (a.kind === "both") s.both++;
	}
	s.work = s.up + s.down + s.delLocal + s.delRemote + s.both;
	return s;
}

/** Many deletions at once look like an accident (an emptied folder, a fresh vault): ask first. */
export function suspiciousDeletes(plan: SyncAction[], base: Base): number {
	const n = plan.filter((a) => a.kind === "deleteLocal" || a.kind === "deleteRemote").length;
	const known = Object.keys(base).length;
	return n > 20 && n > known * 0.3 ? n : 0;
}

/** Vault paths the sync may touch: relative, no "..", no hidden folders (.obsidian, .trash, .git). */
export function safePath(p: unknown): p is string {
	if (typeof p !== "string" || !p || p.length > 1024) return false;
	if (p.startsWith("/") || p.includes("\\") || p.includes("\0") || /^[a-zA-Z]:/.test(p)) return false;
	return p.split("/").every((seg) => seg.length > 0 && seg !== "." && seg !== ".." && !seg.startsWith("."));
}

/** Folder prefixes from a comma/line separated setting. */
export function parseExcludes(raw: string): string[] {
	return raw
		.split(/[,\n]/)
		.map((s) => s.trim().replace(/^\/+|\/+$/g, ""))
		.filter(Boolean);
}

export function excluded(path: string, prefixes: string[]): boolean {
	return prefixes.some((p) => path === p || path.startsWith(p + "/"));
}

const pad = (n: number) => String(n).padStart(2, "0");

/** "Заметки/План (конфликт Телефон 2026-12-07 14-05).md" */
export function conflictName(path: string, device: string, at: Date, taken: (p: string) => boolean = () => false): string {
	const slash = path.lastIndexOf("/");
	const dir = slash >= 0 ? path.slice(0, slash + 1) : "";
	const file = path.slice(slash + 1);
	const dot = file.lastIndexOf(".");
	const stem = dot > 0 ? file.slice(0, dot) : file;
	const ext = dot > 0 ? file.slice(dot) : "";
	const who = device.replace(/[\\/:*?"<>|#^[\]]/g, "").trim() || "устройство";
	const stamp = `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())} ${pad(at.getHours())}-${pad(at.getMinutes())}`;
	let name = `${dir}${stem} (конфликт ${who} ${stamp})${ext}`;
	for (let i = 2; taken(name) && i < 100; i++) name = `${dir}${stem} (конфликт ${who} ${stamp} ${i})${ext}`;
	return name;
}

export const isConflictCopy = (path: string) => /\(конфликт [^)]*\d{4}-\d\d-\d\d \d\d-\d\d(?: \d+)?\)(\.[^./]+)?$/.test(path);

/** True when every line of `a` appears in `b` in the same order (b only added lines). */
export function linesSubsequence(a: string[], b: string[]): boolean {
	let j = 0;
	for (let i = 0; i < a.length; i++) {
		while (j < b.length && b[j] !== a[i]) j++;
		if (j >= b.length) return false;
		j++;
	}
	return true;
}

/**
 * Two versions of a note edited on both devices. When one of them only adds
 * lines to the other (typical for a daily note: a workout logged on the phone,
 * a paragraph written on the PC), the longer one is the merge. Otherwise null:
 * keep both as a conflict copy.
 */
export function mergeText(a: string, b: string): string | null {
	if (a === b) return a;
	const norm = (s: string) => s.replace(/\r\n/g, "\n").replace(/\n+$/, "");
	const al = norm(a).split("\n");
	const bl = norm(b).split("\n");
	if (linesSubsequence(al, bl)) return b;
	if (linesSubsequence(bl, al)) return a;
	return null;
}

export function bytesEqual(a: ArrayBuffer, b: ArrayBuffer): boolean {
	if (a.byteLength !== b.byteLength) return false;
	const x = new Uint8Array(a);
	const y = new Uint8Array(b);
	for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return false;
	return true;
}

// ------------------------------------------------------------- statistics

/** Sums word statistics of every device: the owner is one person. */
export function combineStats(parts: StatsData[]): StatsData {
	const out: StatsData = {};
	for (const part of parts) {
		for (const [k, v] of Object.entries(part ?? {})) {
			if (!v) continue;
			const d = (out[k] ??= { added: 0, removed: 0 });
			d.added += v.added || 0;
			d.removed += v.removed || 0;
		}
	}
	return out;
}

/**
 * The vault (with the plugin's data) may have been copied to the phone, so
 * both devices start with the same history. Drops the days of `mine` that
 * are identical to `theirs`; they are counted once, on the other device.
 */
export function dedupStats(mine: StatsData, theirs: StatsData): { stats: StatsData; dropped: number } {
	const stats: StatsData = {};
	let dropped = 0;
	for (const [k, v] of Object.entries(mine)) {
		const t = theirs[k];
		if (t && (v.added > 0 || v.removed > 0) && t.added === v.added && t.removed === v.removed) dropped++;
		else stats[k] = v;
	}
	return { stats, dropped };
}

/** Keeps a device's statistics compact on the wire: only days with something written. */
export function trimStats(s: StatsData): StatsData {
	const out: StatsData = {};
	for (const [k, v] of Object.entries(s)) if (v && (v.added > 0 || v.removed > 0)) out[k] = { added: v.added, removed: v.removed };
	return out;
}

export function isStatsData(x: unknown): x is StatsData {
	if (!x || typeof x !== "object" || Array.isArray(x)) return false;
	return Object.entries(x as Record<string, unknown>).every(
		([k, v]) => /^\d{4}-\d\d-\d\d$/.test(k) && !!v && typeof (v as { added?: unknown }).added === "number" && typeof (v as { removed?: unknown }).removed === "number",
	);
}

// ---------------------------------------------------------------- devices

export interface RecentFile {
	path: string;
	at: number;
	/** "edit" | "new" | "del" | "move" */
	kind: string;
}

/** One device's contribution as the others see it. */
export interface DeviceInfo {
	id: string;
	name: string;
	platform: "desktop" | "mobile";
	wordStats: StatsData;
	recent: RecentFile[];
	fileCount: number;
	/** When this device last talked to the hub. */
	seen: number;
}

export function sanitizeDevice(x: unknown, seen: number): DeviceInfo | null {
	if (!x || typeof x !== "object") return null;
	const r = x as Partial<DeviceInfo>;
	if (typeof r.id !== "string" || !/^[a-z0-9-]{4,64}$/i.test(r.id)) return null;
	const recent = Array.isArray(r.recent)
		? r.recent
				.filter((f) => f && safePath(f.path) && typeof f.at === "number")
				.slice(0, RECENT_MAX)
				.map((f) => ({ path: f.path, at: f.at, kind: typeof f.kind === "string" ? f.kind.slice(0, 8) : "edit" }))
		: [];
	return {
		id: r.id,
		name: typeof r.name === "string" && r.name.trim() ? r.name.trim().slice(0, 40) : "Устройство",
		platform: r.platform === "mobile" ? "mobile" : "desktop",
		wordStats: isStatsData(r.wordStats) ? trimStats(r.wordStats) : {},
		recent,
		fileCount: typeof r.fileCount === "number" ? r.fileCount : 0,
		seen: typeof r.seen === "number" ? r.seen : seen,
	};
}

export const RECENT_MAX = 40;

/** Adds an entry to a recent-files list: newest first, one entry per path. */
export function pushRecent(list: RecentFile[], f: RecentFile, max = RECENT_MAX): RecentFile[] {
	const out = [f, ...list.filter((x) => x.path !== f.path)];
	return out.slice(0, max);
}

/** Recent files of all devices, newest first, each tagged with its device. */
export function mergeRecent(lists: { device: DeviceInfo | { id: string; name: string; platform: string }; recent: RecentFile[] }[], max = 60) {
	const all: (RecentFile & { device: string; deviceName: string; platform: string })[] = [];
	for (const { device, recent } of lists) for (const f of recent) all.push({ ...f, device: device.id, deviceName: device.name, platform: device.platform });
	all.sort((a, b) => b.at - a.at);
	const seen = new Set<string>();
	const out: typeof all = [];
	for (const f of all) {
		const key = `${f.device}\u0000${f.path}`;
		if (seen.has(key)) continue;
		seen.add(key);
		out.push(f);
		if (out.length >= max) break;
	}
	return out;
}

// ----------------------------------------------------------------- misc

export function randomId(bytes = 8): string {
	const a = new Uint8Array(bytes);
	crypto.getRandomValues(a);
	return Array.from(a, (b) => b.toString(16).padStart(2, "0")).join("");
}

export function pairingCode(): string {
	const a = new Uint32Array(1);
	crypto.getRandomValues(a);
	return String(a[0] % 1_000_000).padStart(6, "0");
}

/** "192.168.43.17", "http://192.168.43.17:27184/" → base URL; null when it isn't an address. */
export function normalizeAddress(raw: string, port = SYNC_PORT): string | null {
	let s = raw.trim();
	if (!s) return null;
	if (!/^https?:\/\//i.test(s)) s = "http://" + s;
	try {
		const u = new URL(s);
		if (!u.hostname) return null;
		return `${u.protocol}//${u.hostname}:${u.port || port}`;
	} catch {
		return null;
	}
}

/** Every host of the /24 network an address belongs to, nearest first ("найти ПК"). */
export function subnetHosts(address: string): string[] {
	const m = /^(?:https?:\/\/)?(\d+)\.(\d+)\.(\d+)\.(\d+)/.exec(address);
	if (!m) return [];
	const [a, b, c, d] = m.slice(1).map(Number);
	const out: string[] = [];
	for (let i = 1; i < 255; i++) out.push(`${a}.${b}.${c}.${i}`);
	out.sort((x, y) => Math.abs(+x.split(".")[3] - d) - Math.abs(+y.split(".")[3] - d));
	return out;
}

export function formatBytes(n: number): string {
	if (n < 1024) return `${n} Б`;
	if (n < 1024 * 1024) return `${(n / 1024).toFixed(n < 10240 ? 1 : 0)} КБ`;
	return `${(n / 1024 / 1024).toFixed(1)} МБ`;
}

export function ago(at: number, now = Date.now()): string {
	const s = Math.max(0, Math.round((now - at) / 1000));
	if (s < 45) return "только что";
	const m = Math.round(s / 60);
	if (m < 60) return `${m} мин назад`;
	const h = Math.round(m / 60);
	if (h < 24) return `${h} ч назад`;
	const d = Math.round(h / 24);
	return `${d} дн назад`;
}
