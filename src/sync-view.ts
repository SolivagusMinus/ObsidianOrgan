// Built-in sync between the PC and the phone over the local network (the
// phone's hotspot works): no extra app. The PC (Obsidian desktop) runs a
// tiny HTTP server; the phone pairs with a 6-digit code and syncs the vault
// files three-way. Word statistics and the resident are shared: the owner is
// one person on every device.

import { ItemView, Notice, Platform, TAbstractFile, TFile, TFolder, WorkspaceLeaf, moment, normalizePath, requestUrl, setIcon } from "obsidian";
import type FolderHubPlugin from "./main";
import * as Y from "./sync";
import { todayKey } from "./tracker";
import { addDays, pluralRu } from "./words";

export const VIEW_TYPE_SYNC = "folder-hub-sync";

type Role = "off" | "server" | "client";

interface Paired {
	id: string;
	name: string;
	platform: "desktop" | "mobile";
	token: string;
	added: number;
	seen: number;
}

interface LogEntry {
	at: number;
	text: string;
	ok: boolean;
}

interface SyncState {
	v: 1;
	role: Role;
	/** This device's name ("ПК", "Телефон"). */
	name: string;
	port: number;
	/** Client: the PC's base URL. */
	address: string;
	token: string;
	serverId: string;
	serverName: string;
	auto: boolean;
	base: Y.Base;
	/** Everyone else's contribution: words, recent files. */
	others: Record<string, Y.DeviceInfo>;
	recent: Y.RecentFile[];
	log: LogEntry[];
	conflicts: { path: string; at: number }[];
	/** Server: devices allowed to sync. */
	paired: Record<string, Paired>;
	/** When the resident last changed for a real reason (words, goal, notes). */
	survivorAt: number;
	/** First exchange done (copied history removed). */
	deduped: boolean;
	lastSync: number;
	lastOk: boolean;
}

const fresh = (): SyncState => ({
	v: 1,
	role: "off",
	name: Platform.isMobile ? "Телефон" : "ПК",
	port: Y.SYNC_PORT,
	address: "",
	token: "",
	serverId: "",
	serverName: "",
	auto: true,
	base: {},
	others: {},
	recent: [],
	log: [],
	conflicts: [],
	paired: {},
	survivorAt: 0,
	deduped: false,
	lastSync: 0,
	lastOk: true,
});

const ID_KEY = "obsorg-sync-device";
const AUTO_EVERY = 60_000;
const EDIT_DELAY = 20_000;
const MARK_MS = 6000;
const LOG_MAX = 30;
const CONCURRENCY = 3;

class SyncError extends Error {
	constructor(
		readonly code: "net" | "auth" | "server" | "busy",
		message: string,
	) {
		super(message);
	}
}

// Node modules exist only in the desktop app (Electron).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const nodeRequire = (m: string): any => {
	try {
		// eslint-disable-next-line @typescript-eslint/no-explicit-any
		return Platform.isDesktopApp ? (window as any).require?.(m) : null;
	} catch {
		return null;
	}
};

function withTimeout<T>(p: Promise<T>, ms: number, what: string): Promise<T> {
	return new Promise((resolve, reject) => {
		const t = window.setTimeout(() => reject(new SyncError("net", `${what}: нет ответа ${Math.round(ms / 1000)} с`)), ms);
		p.then(
			(v) => {
				window.clearTimeout(t);
				resolve(v);
			},
			(e) => {
				window.clearTimeout(t);
				reject(e);
			},
		);
	});
}

interface HttpReply {
	status: number;
	arrayBuffer: ArrayBuffer;
	readonly json: unknown;
}

interface HttpOpts {
	url: string;
	method?: string;
	headers?: Record<string, string>;
	body?: ArrayBuffer | string;
	contentType?: string;
}

/** Which transport reached the PC last time: Obsidian's native request or the web view's fetch. */
let preferFetch = false;

const reply = (status: number, buf: ArrayBuffer): HttpReply => ({
	status,
	arrayBuffer: buf,
	get json() {
		return JSON.parse(new TextDecoder().decode(buf));
	},
});

async function viaRequestUrl(o: HttpOpts): Promise<HttpReply> {
	const r = await requestUrl({ url: o.url, method: o.method, headers: o.headers, body: o.body, contentType: o.contentType, throw: false });
	return reply(r.status, r.arrayBuffer);
}

async function viaFetch(o: HttpOpts): Promise<HttpReply> {
	const headers: Record<string, string> = { ...(o.headers ?? {}) };
	if (o.contentType) headers["content-type"] = o.contentType;
	const r = await window.fetch(o.url, { method: o.method ?? "GET", headers, body: o.body, cache: "no-store" });
	return reply(r.status, await r.arrayBuffer());
}

/**
 * One request to the PC. On the phone, if Obsidian's native request is
 * refused (some Android builds block plain http), the web view's fetch is
 * tried too, and whichever works is remembered.
 */
async function http(o: HttpOpts, ms: number, what = "ПК"): Promise<HttpReply> {
	const first = preferFetch ? viaFetch : viaRequestUrl;
	const second = preferFetch ? viaRequestUrl : viaFetch;
	try {
		return await withTimeout(first(o), ms, what);
	} catch (e) {
		if (!Platform.isMobile || (e instanceof SyncError && ms < 3000)) throw e;
		try {
			const r = await withTimeout(second(o), ms, what);
			preferFetch = !preferFetch;
			return r;
		} catch {
			throw e;
		}
	}
}

/** Plain-language reason for a failed request. */
function explain(e: unknown): string {
	if (e instanceof SyncError) return e.message;
	const msg = String((e as Error)?.message ?? e);
	if (/cleartext|CLEARTEXT/i.test(msg)) return "Телефон запретил незашифрованное соединение (http) — см. «Если не подключается»";
	if (/ECONNREFUSED|refused/i.test(msg)) return "ПК отказал в соединении: Obsidian на ПК закрыт или сервер не включён";
	if (/EHOSTUNREACH|ENETUNREACH|unreachable|No route/i.test(msg)) return "ПК недоступен: устройства в разных сетях?";
	if (/ETIMEDOUT|timed? ?out/i.test(msg)) return "ПК не отвечает: брандмауэр Windows или другой адрес";
	if (/ENOTFOUND|resolve/i.test(msg)) return "Адрес не найден — проверьте, что он введён как на ПК";
	return msg || "неизвестная ошибка";
}

function lanAddresses(): string[] {
	const os = nodeRequire("os");
	if (!os) return [];
	const out: { ip: string; score: number }[] = [];
	const ifs = os.networkInterfaces() as Record<string, { family: string | number; internal: boolean; address: string }[]>;
	for (const [name, list] of Object.entries(ifs ?? {})) {
		for (const a of list ?? []) {
			const v4 = a.family === "IPv4" || a.family === 4;
			if (!v4 || a.internal || a.address.startsWith("169.254.")) continue;
			let score = 0;
			if (/wi-?fi|wlan|wireless|беспровод/i.test(name)) score -= 3;
			if (/ethernet|eth|en\d|usb|rndis/i.test(name)) score -= 1;
			if (/vbox|virtual|vmware|vethernet|wsl|docker|hyper-v|tailscale|zerotier|loopback/i.test(name)) score += 5;
			if (/^192\.168\.56\./.test(a.address)) score += 4;
			out.push({ ip: a.address, score });
		}
	}
	out.sort((a, b) => a.score - b.score);
	return out.map((x) => x.ip);
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Req = any;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Res = any;

export class SyncManager {
	st: SyncState = fresh();
	id = "";
	private loaded = false;

	// Server
	private server: Req = null;
	serverError = "";
	listening = false;
	addresses: string[] = [];
	pair: { code: string; until: number; tries: number } | null = null;

	// Client
	running = false;
	progress = { done: 0, total: 0, phase: "" };
	status = "";
	statusOk = true;
	pendingDeletes = 0;
	private allowDeletes = false;
	private scanned = false;
	scanning = false;

	private writing = new Map<string, number>();
	private editTimer: number | null = null;
	private saveTimer: number | null = null;
	readonly views = new Set<SyncView>();
	private statusEl: HTMLElement | null = null;

	constructor(readonly plugin: FolderHubPlugin) {}

	get role(): Role {
		return this.st.role;
	}
	get platform(): "desktop" | "mobile" {
		return Platform.isMobile ? "mobile" : "desktop";
	}
	get canServe(): boolean {
		return Platform.isDesktopApp && !!nodeRequire("http");
	}

	private dir(): string {
		const p = this.plugin;
		return p.manifest.dir ?? normalizePath(`${p.app.vault.configDir}/plugins/${p.manifest.id}`);
	}
	private file(): string {
		return normalizePath(`${this.dir()}/sync-${this.id}.json`);
	}

	/** Per-device id, kept outside data.json so a copied vault doesn't clone it. */
	private ensureId() {
		const app = this.plugin.app;
		const raw = app.loadLocalStorage(ID_KEY);
		this.id = typeof raw === "string" && /^[a-z0-9-]{4,64}$/i.test(raw) ? raw : Y.randomId();
		if (this.id !== raw) app.saveLocalStorage(ID_KEY, this.id);
	}

	async load() {
		this.ensureId();
		try {
			const ad = this.plugin.app.vault.adapter;
			if (await ad.exists(this.file())) {
				const raw = JSON.parse(await ad.read(this.file())) as Partial<SyncState>;
				this.st = { ...fresh(), ...raw, v: 1 };
				const others: Record<string, Y.DeviceInfo> = {};
				for (const d of Object.values(this.st.others ?? {})) {
					const s = Y.sanitizeDevice(d, 0);
					if (s && s.id !== this.id) others[s.id] = s;
				}
				this.st.others = others;
			}
		} catch (e) {
			console.warn("ObsOrg sync: state unreadable, starting fresh", e);
		}
		if (this.st.role === "server" && !this.canServe) this.st.role = "off";
		this.loaded = true;
	}

	saveSoon() {
		if (!this.loaded) return;
		if (this.saveTimer !== null) window.clearTimeout(this.saveTimer);
		this.saveTimer = window.setTimeout(() => {
			this.saveTimer = null;
			void this.save();
		}, 2000);
	}

	private async save() {
		if (!this.loaded) return;
		try {
			await this.plugin.app.vault.adapter.write(this.file(), JSON.stringify(this.st));
		} catch (e) {
			console.warn("ObsOrg sync: cannot save state", e);
		}
	}

	/** Statistics of the other devices, summed into the plugin's word stats. */
	contributions() {
		if (this.st.role === "off") return [];
		return Object.values(this.st.others).map((d) => d.wordStats);
	}

	start() {
		const p = this.plugin;
		const onFile = (f: TAbstractFile, kind: string, path = f.path) => {
			if (!(f instanceof TFile) || this.isSyncWrite(path) || !Y.safePath(path)) return;
			if (this.st.role === "off") return;
			this.st.recent = Y.pushRecent(this.st.recent, { path, at: Date.now(), kind });
			this.saveSoon();
			this.scheduleEditSync();
			this.refreshViews(false);
		};
		p.registerEvent(p.app.vault.on("modify", (f) => onFile(f, "edit")));
		p.registerEvent(p.app.vault.on("create", (f) => onFile(f, "new")));
		p.registerEvent(p.app.vault.on("delete", (f) => onFile(f, "del")));
		p.registerEvent(
			p.app.vault.on("rename", (f, old) => {
				if (!(f instanceof TFile)) return;
				this.st.recent = this.st.recent.filter((r) => r.path !== old);
				onFile(f, "move");
			}),
		);

		if (Platform.isDesktopApp) {
			this.statusEl = p.addStatusBarItem();
			this.statusEl.addClass("fh-sync-status", "mod-clickable");
			this.statusEl.addEventListener("click", () => void this.plugin.activateSync());
		}

		p.registerInterval(
			window.setInterval(() => {
				if (this.st.role === "client" && this.st.auto && this.st.token && !document.hidden) void this.syncNow(false);
				this.refreshViews(false);
			}, AUTO_EVERY),
		);
		p.registerDomEvent(document, "visibilitychange", () => {
			if (document.hidden || this.st.role !== "client" || !this.st.auto || !this.st.token) return;
			if (Date.now() - this.st.lastSync > 15_000) void this.syncNow(false);
		});

		if (this.st.role === "server") this.startServer();
		if (this.st.role === "client" && this.st.auto && this.st.token) window.setTimeout(() => void this.syncNow(false), 3000);
		this.updateStatus();
	}

	stop() {
		this.stopServer();
		if (this.saveTimer !== null) {
			window.clearTimeout(this.saveTimer);
			void this.save();
		}
		if (this.editTimer !== null) window.clearTimeout(this.editTimer);
	}

	// --------------------------------------------------------- echo marks

	/** Paths written by the sync itself: not typing, not new ideas, not index work. */
	isSyncWrite(path: string): boolean {
		const t = this.writing.get(path);
		if (t === undefined) return false;
		if (Date.now() - t < MARK_MS) return true;
		this.writing.delete(path);
		return false;
	}

	private mark(path: string) {
		const now = Date.now();
		this.writing.set(path, now);
		for (let i = path.lastIndexOf("/"); i > 0; i = path.lastIndexOf("/", i - 1)) this.writing.set(path.slice(0, i), now);
		if (this.writing.size > 5000) for (const [k, t] of this.writing) if (now - t > MARK_MS) this.writing.delete(k);
	}

	// -------------------------------------------------------------- files

	private excludes(): string[] {
		return Y.parseExcludes(this.plugin.settings.syncExclude ?? "");
	}
	private maxBytes(): number {
		return Math.max(1, this.plugin.settings.syncMaxMB || 50) * 1024 * 1024;
	}
	private allowed(path: string, size: number, ex = this.excludes()): boolean {
		return Y.safePath(path) && !Y.excluded(path, ex) && size <= this.maxBytes();
	}

	localFiles(): Y.FileMeta[] {
		const ex = this.excludes();
		return this.plugin.app.vault
			.getFiles()
			.filter((f) => this.allowed(f.path, f.stat.size, ex))
			.map((f) => ({ path: f.path, mtime: f.stat.mtime, size: f.stat.size }));
	}

	private async statOf(path: string): Promise<{ mtime: number; size: number }> {
		const s = await this.plugin.app.vault.adapter.stat(path);
		if (s) return { mtime: s.mtime, size: s.size };
		const f = this.plugin.app.vault.getAbstractFileByPath(path);
		return f instanceof TFile ? { mtime: f.stat.mtime, size: f.stat.size } : { mtime: Date.now(), size: 0 };
	}

	private async ensureFolder(path: string) {
		if (!path) return;
		const v = this.plugin.app.vault;
		const f = v.getAbstractFileByPath(path);
		if (f instanceof TFolder) return;
		if (f) throw new Error(`«${path}» — файл, а нужна папка`);
		await this.ensureFolder(path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "");
		this.mark(path);
		try {
			await v.createFolder(path);
		} catch (e) {
			if (!(v.getAbstractFileByPath(path) instanceof TFolder)) throw e;
		}
	}

	/** Writes a file as the sync (keeping the source's mtime) and returns its real stat. */
	async writeLocal(path: string, data: ArrayBuffer, mtime?: number): Promise<{ mtime: number; size: number }> {
		const v = this.plugin.app.vault;
		this.mark(path);
		const opts = mtime ? { mtime } : undefined;
		const f = v.getAbstractFileByPath(path);
		if (f instanceof TFile) await v.modifyBinary(f, data, opts);
		else {
			if (f) throw new Error(`«${path}» — папка, а пришёл файл`);
			await this.ensureFolder(path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "");
			await v.createBinary(path, data, opts);
		}
		this.mark(path);
		return this.statOf(path);
	}

	async deleteLocal(path: string) {
		const v = this.plugin.app.vault;
		const f = v.getAbstractFileByPath(path);
		if (!(f instanceof TFile)) return;
		this.mark(path);
		await v.trash(f, false);
		// Drop folders the deletion left empty.
		let parent = f.parent;
		while (parent && !parent.isRoot() && parent.children.length === 0) {
			const up: TFolder | null = parent.parent;
			this.mark(parent.path);
			try {
				await v.trash(parent, false);
			} catch {
				break;
			}
			parent = up;
		}
	}

	private isIndexPath(path: string): boolean {
		const f = this.plugin.app.vault.getAbstractFileByPath(path);
		return f instanceof TFile && this.plugin.isIndexNote(f);
	}

	// ---------------------------------------------------------- role, UI

	async setRole(role: Role) {
		if (role === this.st.role) return;
		if (role === "server" && !this.canServe) {
			new Notice("Сервер работает только в Obsidian на компьютере");
			return;
		}
		this.stopServer();
		this.st.role = role;
		this.pair = null;
		if (role === "server") this.startServer();
		await this.save();
		this.plugin.recombine();
		this.updateStatus();
		this.refreshViews(true);
	}

	async rename(name: string) {
		this.st.name = name.trim().slice(0, 40) || (Platform.isMobile ? "Телефон" : "ПК");
		this.saveSoon();
		this.refreshViews(false);
	}

	refreshViews(full: boolean) {
		this.updateStatus();
		for (const v of this.views) v.refresh(full);
	}

	private updateStatus() {
		const el = this.statusEl;
		if (!el) return;
		const s = this.st;
		el.toggle(s.role !== "off" && this.plugin.settings.syncStatusBar !== false);
		el.removeClass("is-error", "is-busy");
		if (s.role === "server") {
			const n = Object.keys(s.paired).length;
			const live = Object.values(s.paired).filter((d) => Date.now() - d.seen < 3 * 60_000).length;
			el.setText(this.listening ? `⇅ ${live ? `на связи: ${live}` : n ? "ждёт телефон" : "сервер"}` : "⇅ выкл");
			el.toggleClass("is-error", !!this.serverError);
			el.setAttr("aria-label", this.serverError || `Синхронизация: этот ПК — сервер. Адрес: ${this.addresses[0] ?? "?"}:${s.port}`);
		} else if (s.role === "client") {
			if (this.running) {
				el.setText(`⇅ ${this.progress.done}/${this.progress.total || "…"}`);
				el.addClass("is-busy");
			} else el.setText(s.lastSync ? `⇅ ${Y.ago(s.lastSync)}` : "⇅ ещё не было");
			el.toggleClass("is-error", !s.lastOk);
			el.setAttr("aria-label", this.status || "Синхронизация");
		}
	}

	private log(text: string, ok = true) {
		this.st.log = [{ at: Date.now(), text, ok }, ...this.st.log].slice(0, LOG_MAX);
		this.saveSoon();
	}

	// ------------------------------------------------------------- server

	startServer() {
		this.serverError = "";
		this.addresses = lanAddresses();
		const http = nodeRequire("http");
		if (!http) {
			this.serverError = "Сервер доступен только в Obsidian на компьютере";
			return;
		}
		try {
			const srv = http.createServer((req: Req, res: Res) => {
				this.handle(req, res).catch((e) => this.send(res, 500, { error: explain(e) }));
			});
			srv.on("error", (e: { code?: string; message?: string }) => {
				this.listening = false;
				this.serverError =
					e.code === "EADDRINUSE"
						? `Порт ${this.st.port} занят (может, Obsidian открыт дважды). Смените порт.`
						: e.code === "EACCES"
							? `Нет доступа к порту ${this.st.port}. Смените порт.`
							: e.message ?? String(e);
				this.server = null;
				this.refreshViews(true);
			});
			srv.listen(this.st.port, "0.0.0.0", () => {
				this.listening = true;
				this.refreshViews(true);
			});
			this.server = srv;
		} catch (e) {
			this.serverError = explain(e);
		}
	}

	stopServer() {
		if (this.server) {
			try {
				this.server.close();
			} catch {
				/* already closed */
			}
		}
		this.server = null;
		this.listening = false;
	}

	restartServer() {
		this.stopServer();
		if (this.st.role === "server") this.startServer();
		this.refreshViews(true);
	}

	startPairing() {
		this.pair = { code: Y.pairingCode(), until: Date.now() + 5 * 60_000, tries: 0 };
		this.addresses = lanAddresses();
		this.refreshViews(true);
	}

	unpair(id: string) {
		delete this.st.paired[id];
		void this.save();
		this.refreshViews(true);
	}

	private send(res: Res, status: number, body: unknown) {
		if (res.headersSent) {
			try {
				res.end();
			} catch {
				/* closed */
			}
			return;
		}
		const data = JSON.stringify(body);
		res.writeHead(status, {
			"Content-Type": "application/json; charset=utf-8",
			"Access-Control-Allow-Origin": "*",
			"Cache-Control": "no-store",
		});
		res.end(data);
	}

	private readBody(req: Req, limit: number): Promise<ArrayBuffer> {
		return new Promise((resolve, reject) => {
			const chunks: Uint8Array[] = [];
			let size = 0;
			req.on("data", (c: Uint8Array) => {
				size += c.length;
				if (size > limit) {
					reject(new SyncError("server", "слишком большой файл"));
					req.destroy?.();
					return;
				}
				chunks.push(c);
			});
			req.on("end", () => {
				const out = new Uint8Array(size);
				let o = 0;
				for (const c of chunks) {
					out.set(c, o);
					o += c.length;
				}
				resolve(out.buffer);
			});
			req.on("error", reject);
		});
	}

	private async readJson(req: Req): Promise<Record<string, unknown>> {
		const buf = await this.readBody(req, 8 * 1024 * 1024);
		try {
			const v = JSON.parse(new TextDecoder().decode(buf));
			return v && typeof v === "object" ? v : {};
		} catch {
			return {};
		}
	}

	private async handle(req: Req, res: Res) {
		const url = new URL(req.url ?? "/", "http://local");
		const method = String(req.method ?? "GET").toUpperCase();
		if (method === "OPTIONS") {
			res.writeHead(204, {
				"Access-Control-Allow-Origin": "*",
				"Access-Control-Allow-Headers": "content-type, x-obsorg-id, x-obsorg-token",
				"Access-Control-Allow-Methods": "GET, POST, PUT, DELETE",
				"Access-Control-Allow-Private-Network": "true",
				"Access-Control-Max-Age": "600",
			});
			res.end();
			return;
		}
		const route = url.pathname;
		if (route === "/ping") return this.send(res, 200, { app: "obsorg", v: Y.PROTOCOL, id: this.id, name: this.st.name });
		if (this.st.role !== "server") return this.send(res, 503, { error: "синхронизация на ПК выключена" });
		if (route === "/pair" && method === "POST") return this.handlePair(req, res);

		const id = String(req.headers["x-obsorg-id"] ?? "");
		const token = String(req.headers["x-obsorg-token"] ?? "");
		const dev = this.st.paired[id];
		if (!dev || !token || dev.token !== token) return this.send(res, 401, { error: "устройство не подключено" });
		dev.seen = Date.now();
		this.updateStatus();

		const path = url.searchParams.get("path") ?? "";
		const v = this.plugin.app.vault;
		if (route === "/manifest" && method === "GET") {
			return this.send(res, 200, { id: this.id, name: this.st.name, files: this.localFiles() });
		}
		if (route === "/file") {
			if (!Y.safePath(path) || Y.excluded(path, this.excludes())) return this.send(res, 400, { error: "недопустимый путь" });
			if (method === "GET") {
				const f = v.getAbstractFileByPath(path);
				if (!(f instanceof TFile)) return this.send(res, 404, { error: "нет такого файла" });
				const data = await v.readBinary(f);
				res.writeHead(200, {
					"Content-Type": "application/octet-stream",
					"Content-Length": data.byteLength,
					"X-Mtime": String(f.stat.mtime),
					"Access-Control-Allow-Origin": "*",
				});
				res.end(new Uint8Array(data));
				return;
			}
			if (method === "PUT") {
				const data = await this.readBody(req, this.maxBytes() + 1024);
				const mtime = Number(url.searchParams.get("mtime")) || undefined;
				const s = await this.writeLocal(path, data, mtime);
				this.noteIncoming(dev);
				return this.send(res, 200, s);
			}
			if (method === "DELETE") {
				await this.deleteLocal(path);
				this.noteIncoming(dev);
				return this.send(res, 200, { ok: true });
			}
		}
		if (route === "/state" && method === "POST") return this.handleState(await this.readJson(req), dev, res);
		this.send(res, 404, { error: "нет такого адреса" });
	}

	private incomingTimer: number | null = null;
	/** Files arrived from a device: show it in the panel soon (once per burst). */
	private noteIncoming(dev: Paired) {
		if (this.incomingTimer !== null) window.clearTimeout(this.incomingTimer);
		this.incomingTimer = window.setTimeout(() => {
			this.incomingTimer = null;
			this.refreshViews(false);
		}, 1500);
		void dev;
	}

	private async handlePair(req: Req, res: Res) {
		const b = await this.readJson(req);
		const p = this.pair;
		if (!p || Date.now() > p.until) return this.send(res, 403, { error: "Код устарел. На ПК нажмите «Подключить телефон» ещё раз." });
		if (String(b.code ?? "").trim() !== p.code) {
			p.tries++;
			if (p.tries >= 5) this.pair = null;
			this.refreshViews(true);
			return this.send(res, 403, { error: p.tries >= 5 ? "Слишком много попыток — получите новый код на ПК." : "Неверный код." });
		}
		let id = typeof b.id === "string" && /^[a-z0-9-]{4,64}$/i.test(b.id) ? b.id : Y.randomId();
		// A copied vault on the phone may carry the PC's id.
		if (id === this.id) id = Y.randomId();
		const name = typeof b.name === "string" && b.name.trim() ? b.name.trim().slice(0, 40) : "Телефон";
		const token = Y.randomId(16);
		this.st.paired[id] = { id, name, platform: b.platform === "desktop" ? "desktop" : "mobile", token, added: Date.now(), seen: Date.now() };
		this.pair = null;
		await this.save();
		new Notice(`⇅ Подключено: ${name}`);
		this.refreshViews(true);
		this.send(res, 200, { token, id, serverId: this.id, serverName: this.st.name });
	}

	/** Statistics, recent files and the resident travel with every sync. */
	private handleState(b: Record<string, unknown>, dev: Paired, res: Res) {
		const now = Date.now();
		const peek = b.peek === true;
		const info = Y.sanitizeDevice({ ...b, id: dev.id, seen: now }, now);
		if (info && !peek) {
			dev.name = info.name;
			this.st.others[dev.id] = info;
		}
		const theirAt = typeof b.survivorAt === "number" ? b.survivorAt : 0;
		if (!peek && "survivor" in b && theirAt > this.st.survivorAt) this.plugin.survivor.adopt(b.survivor, theirAt);
		const me: Y.DeviceInfo = {
			id: this.id,
			name: this.st.name,
			platform: "desktop",
			wordStats: Y.trimStats(this.plugin.localStats),
			recent: this.st.recent,
			fileCount: this.localFiles().length,
			seen: now,
		};
		const devices = [me, ...Object.values(this.st.others).filter((d) => d.id !== dev.id)];
		const out: Record<string, unknown> = { devices, survivorAt: this.st.survivorAt, serverId: this.id };
		if (this.st.survivorAt > theirAt) out.survivor = this.plugin.survivor.toJSON() ?? null;
		if (!peek) {
			this.saveSoon();
			this.plugin.recombine();
			this.refreshViews(false);
		}
		this.send(res, 200, out);
	}

	// ------------------------------------------------------------- client

	private headers(): Record<string, string> {
		return { "x-obsorg-id": this.id, "x-obsorg-token": this.st.token };
	}

	private async call(method: string, path: string, body?: ArrayBuffer | string, json = false, timeout = 30_000) {
		const base = this.st.address;
		if (!base) throw new SyncError("net", "не указан адрес ПК");
		let res;
		try {
			res = await http(
				{
					url: base + path,
					method,
					headers: this.headers(),
					body,
					contentType: body === undefined ? undefined : json ? "application/json" : "application/octet-stream",
				},
				timeout,
			);
		} catch (e) {
			if (e instanceof SyncError) throw e;
			throw new SyncError("net", explain(e));
		}
		if (res.status === 401) throw new SyncError("auth", "ПК не узнал это устройство — подключите его заново (новый код на ПК)");
		if (res.status >= 400) {
			let msg = `ошибка ${res.status}`;
			try {
				msg = (res.json as { error?: string })?.error ?? msg;
			} catch {
				/* not json */
			}
			throw new SyncError("server", msg);
		}
		return res;
	}

	/** "Проверить связь": ping with a detailed answer. */
	async check(address = this.st.address): Promise<{ ok: boolean; text: string }> {
		const base = Y.normalizeAddress(address, this.st.port);
		if (!base) return { ok: false, text: "Введите адрес ПК, например 192.168.43.17" };
		const t0 = Date.now();
		try {
			const res = await http({ url: `${base}/ping` }, 6000);
			let j: { app?: string; name?: string; id?: string } = {};
			try {
				j = res.json as typeof j;
			} catch {
				/* not json: another service on this port */
			}
			if (res.status !== 200 || j?.app !== "obsorg") return { ok: false, text: `По адресу ${base} отвечает не ObsOrg (код ${res.status})` };
			return { ok: true, text: `Связь есть: «${j.name}», ${Date.now() - t0} мс${preferFetch ? " (через запасной канал)" : ""}` };
		} catch (e) {
			return { ok: false, text: explain(e) };
		}
	}

	async pairWith(address: string, code: string): Promise<boolean> {
		const base = Y.normalizeAddress(address, this.st.port);
		if (!base) {
			this.setStatus("Введите адрес ПК, например 192.168.43.17", false);
			return false;
		}
		this.setStatus("Подключаюсь…", true);
		try {
			const res = await http(
				{
					url: `${base}/pair`,
					method: "POST",
					contentType: "application/json",
					body: JSON.stringify({ code: code.trim(), id: this.id, name: this.st.name, platform: this.platform }),
				},
				10_000,
			);
			let j: { token?: string; id?: string; serverId?: string; serverName?: string; error?: string } = {};
			try {
				j = res.json as typeof j;
			} catch {
				/* not json */
			}
			if (res.status !== 200 || !j?.token) {
				this.setStatus(j?.error ?? `ПК ответил ошибкой ${res.status}`, false);
				return false;
			}
			if (j.id && j.id !== this.id) {
				this.id = j.id;
				this.plugin.app.saveLocalStorage(ID_KEY, this.id);
			}
			const sameServer = this.st.serverId === j.serverId;
			Object.assign(this.st, {
				role: "client" as Role,
				address: base,
				token: j.token,
				serverId: j.serverId ?? "",
				serverName: j.serverName ?? "ПК",
			});
			if (!sameServer) {
				this.st.base = {};
				this.st.others = {};
				this.st.deduped = false;
			}
			this.scanned = false;
			await this.save();
			this.log(`Подключено к «${this.st.serverName}»`);
			this.setStatus(`Подключено к «${this.st.serverName}». Первая синхронизация…`, true);
			this.refreshViews(true);
			void this.syncNow(true);
			return true;
		} catch (e) {
			this.setStatus(explain(e), false);
			return false;
		}
	}

	forgetServer() {
		this.st.token = "";
		this.st.serverId = "";
		this.st.base = {};
		this.st.others = {};
		this.st.deduped = false;
		void this.save();
		this.plugin.recombine();
		this.refreshViews(true);
	}

	private setStatus(text: string, ok: boolean) {
		this.status = text;
		this.statusOk = ok;
		this.refreshViews(false);
	}

	scheduleEditSync() {
		if (this.st.role !== "client" || !this.st.auto || !this.st.token) return;
		if (this.editTimer !== null) window.clearTimeout(this.editTimer);
		this.editTimer = window.setTimeout(() => {
			this.editTimer = null;
			void this.syncNow(false);
		}, EDIT_DELAY);
	}

	confirmDeletes() {
		this.allowDeletes = true;
		this.pendingDeletes = 0;
		void this.syncNow(true);
	}

	/** The PC got a new address from the hotspot: look for it in the same network. */
	async findServer(): Promise<boolean> {
		if (this.scanning || !this.st.serverId) return false;
		const hosts = Y.subnetHosts(this.st.address.replace(/^https?:\/\//, ""));
		if (!hosts.length) return false;
		this.scanning = true;
		this.setStatus("Ищу ПК в сети…", true);
		const want = this.st.serverId;
		let found = "";
		try {
			for (let i = 0; i < hosts.length && !found; i += 24) {
				const batch = hosts.slice(i, i + 24);
				await Promise.all(
					batch.map(async (h) => {
						const base = `http://${h}:${this.st.port}`;
						try {
							const r = await http({ url: `${base}/ping` }, 1500, "ping");
							if ((r.json as { id?: string })?.id === want) found = base;
						} catch {
							/* nobody there */
						}
					}),
				);
				this.progress = { done: Math.min(hosts.length, i + 24), total: hosts.length, phase: "поиск" };
				this.refreshViews(false);
			}
		} finally {
			this.scanning = false;
		}
		if (!found) {
			this.setStatus("ПК не найден в этой сети. Проверьте, что Obsidian на ПК открыт, и введите адрес вручную.", false);
			return false;
		}
		this.st.address = found;
		await this.save();
		this.log(`ПК нашёлся по новому адресу ${found.replace(/^http:\/\//, "")}`);
		this.setStatus(`ПК найден: ${found.replace(/^http:\/\//, "")}`, true);
		this.refreshViews(true);
		return true;
	}

	async syncNow(manual: boolean): Promise<void> {
		const s = this.st;
		if (s.role !== "client" || !s.token) {
			if (manual) new Notice("Сначала подключите это устройство к ПК");
			return;
		}
		if (this.running) return;
		this.running = true;
		const t0 = Date.now();
		this.progress = { done: 0, total: 0, phase: "список файлов" };
		this.setStatus("Синхронизация…", true);
		let conflicts = 0;
		let merged = 0;
		try {
			const man = (await this.call("GET", "/manifest")).json as { files?: Y.FileMeta[]; name?: string };
			if (man?.name && man.name !== s.serverName) s.serverName = man.name;
			const ex = this.excludes();
			const remote = (man?.files ?? []).filter((f) => f && typeof f.mtime === "number" && this.allowed(f.path, f.size, ex));
			const local = this.localFiles();
			let plan = Y.planSync(local, remote, s.base);
			const sus = Y.suspiciousDeletes(plan, s.base);
			if (sus && !this.allowDeletes) {
				this.pendingDeletes = sus;
				plan = plan.filter((a) => a.kind !== "deleteLocal" && a.kind !== "deleteRemote");
				new Notice(`⇅ Синхронизация хочет удалить ${sus} ${pluralRu(sus, ["файл", "файла", "файлов"])}. Подтвердите в панели синхронизации.`, 10_000);
			}
			this.allowDeletes = false;
			const sum = Y.summarizePlan(plan);
			const quick = plan.filter((a) => a.kind === "adopt" || a.kind === "forget");
			const work = plan.filter((a) => a.kind !== "adopt" && a.kind !== "forget");
			for (const a of quick) {
				if (a.kind === "adopt") s.base[a.path] = { lm: a.local.mtime, ls: a.local.size, rm: a.remote.mtime, rs: a.remote.size };
				else delete s.base[a.path];
			}
			this.progress = { done: 0, total: work.length, phase: "файлы" };
			const errors: string[] = [];
			let next = 0;
			const worker = async () => {
				while (next < work.length) {
					const a = work[next++];
					try {
						const r = await this.apply(a);
						if (r === "conflict") conflicts++;
						else if (r === "merged") merged++;
					} catch (e) {
						if (e instanceof SyncError && (e.code === "net" || e.code === "auth")) throw e;
						errors.push(`${a.path}: ${explain(e)}`);
					}
					this.progress.done++;
					if (this.progress.done % 5 === 0 || this.progress.done === work.length) this.refreshViews(false);
				}
			};
			await Promise.all(Array.from({ length: Math.min(CONCURRENCY, work.length) }, worker));
			this.progress.phase = "статистика";
			await this.exchangeState();
			s.lastSync = Date.now();
			s.lastOk = errors.length === 0;
			const parts: string[] = [];
			if (sum.up) parts.push(`↑${sum.up}`);
			if (sum.down) parts.push(`↓${sum.down}`);
			if (sum.delLocal + sum.delRemote) parts.push(`✕${sum.delLocal + sum.delRemote}`);
			if (merged) parts.push(`слито ${merged}`);
			if (conflicts) parts.push(`конфликтов ${conflicts}`);
			const secs = ((Date.now() - t0) / 1000).toFixed(1);
			if (parts.length || errors.length || manual) this.log(`${parts.join(" ") || "всё совпадает"} · ${secs} с${errors.length ? ` · ошибок ${errors.length}` : ""}`, !errors.length);
			if (errors.length) {
				console.warn("ObsOrg sync errors", errors);
				this.log(errors.slice(0, 3).join("; "), false);
			}
			this.setStatus(errors.length ? `Готово с ошибками (${errors.length}) — см. журнал` : `Готово: ${parts.join(" ") || "всё совпадает"}`, !errors.length);
			if (conflicts) new Notice(`⇅ Конфликтов: ${conflicts}. Обе версии сохранены — см. панель синхронизации.`, 8000);
			else if (manual) new Notice(`⇅ ${parts.join(" ") || "Всё совпадает"}`);
		} catch (e) {
			s.lastOk = false;
			const text = explain(e);
			this.log(text, false);
			this.setStatus(text, false);
			if (manual) new Notice(`⇅ ${text}`, 8000);
			if (e instanceof SyncError && e.code === "net" && !this.scanned && !this.scanning) {
				this.scanned = true;
				this.running = false;
				if (await this.findServer()) return this.syncNow(manual);
			}
		} finally {
			this.running = false;
			await this.save();
			this.refreshViews(false);
		}
	}

	private async getRemote(path: string): Promise<ArrayBuffer> {
		const res = await this.call("GET", `/file?path=${encodeURIComponent(path)}`, undefined, false, 120_000);
		return res.arrayBuffer;
	}

	private async putRemote(path: string, data: ArrayBuffer, mtime: number): Promise<{ mtime: number; size: number }> {
		const res = await this.call("PUT", `/file?path=${encodeURIComponent(path)}&mtime=${mtime}`, data, false, 120_000);
		const j = res.json as { mtime: number; size: number };
		return { mtime: j.mtime, size: j.size };
	}

	private async readLocal(path: string): Promise<{ data: ArrayBuffer; mtime: number; size: number }> {
		const v = this.plugin.app.vault;
		const f = v.getAbstractFileByPath(path);
		if (!(f instanceof TFile)) throw new Error("файл пропал");
		const data = await v.readBinary(f);
		return { data, mtime: f.stat.mtime, size: data.byteLength };
	}

	private async upload(path: string): Promise<void> {
		const l = await this.readLocal(path);
		const r = await this.putRemote(path, l.data, l.mtime);
		this.st.base[path] = { lm: l.mtime, ls: l.size, rm: r.mtime, rs: r.size };
	}

	private async download(path: string, remote: { mtime: number; size: number }, data?: ArrayBuffer): Promise<void> {
		const buf = data ?? (await this.getRemote(path));
		const l = await this.writeLocal(path, buf, remote.mtime);
		this.st.base[path] = { lm: l.mtime, ls: l.size, rm: remote.mtime, rs: remote.size };
	}

	private async apply(a: Y.SyncAction): Promise<"ok" | "conflict" | "merged"> {
		const s = this.st;
		switch (a.kind) {
			case "upload":
				await this.upload(a.path);
				return "ok";
			case "download":
				await this.download(a.path, a.remote);
				return "ok";
			case "deleteLocal":
				await this.deleteLocal(a.path);
				delete s.base[a.path];
				return "ok";
			case "deleteRemote":
				await this.call("DELETE", `/file?path=${encodeURIComponent(a.path)}`);
				delete s.base[a.path];
				return "ok";
			case "both":
				return this.resolve(a.path, a.remote);
			default:
				return "ok";
		}
	}

	/** Changed on both devices: equal bytes, a clean text merge, or two versions. */
	private async resolve(path: string, remote: Y.FileMeta): Promise<"ok" | "conflict" | "merged"> {
		const s = this.st;
		const rbuf = await this.getRemote(path);
		const l = await this.readLocal(path);
		if (Y.bytesEqual(rbuf, l.data)) {
			s.base[path] = { lm: l.mtime, ls: l.size, rm: remote.mtime, rs: remote.size };
			return "ok";
		}
		const remoteNewer = remote.mtime > l.mtime;
		if (path.endsWith(".md")) {
			const dec = new TextDecoder();
			const lt = dec.decode(l.data);
			const rt = dec.decode(rbuf);
			const m = Y.mergeText(lt, rt);
			if (m !== null) {
				if (m === rt) await this.download(path, remote, rbuf);
				else await this.upload(path);
				return "merged";
			}
		}
		// Index notes and conflict copies are regenerated / disposable: newer wins.
		if (this.isIndexPath(path) || Y.isConflictCopy(path)) {
			if (remoteNewer) await this.download(path, remote, rbuf);
			else await this.upload(path);
			return "ok";
		}
		const v = this.plugin.app.vault;
		const taken = (p: string) => !!v.getAbstractFileByPath(p);
		let copy: string;
		if (remoteNewer) {
			// The PC's version stays; this device's goes to a copy.
			copy = Y.conflictName(path, s.name, new Date(l.mtime), taken);
			await this.writeLocal(copy, l.data, l.mtime);
			await this.download(path, remote, rbuf);
		} else {
			copy = Y.conflictName(path, s.serverName || "ПК", new Date(remote.mtime), taken);
			await this.upload(path);
			await this.writeLocal(copy, rbuf, remote.mtime);
		}
		await this.upload(copy);
		s.conflicts = [{ path: copy, at: Date.now() }, ...s.conflicts.filter((c) => c.path !== copy)].slice(0, 50);
		this.log(`Конфликт: ${path} → копия «${copy.split("/").pop()}»`, false);
		return "conflict";
	}

	/** Swaps statistics, recent files and the resident with the PC. */
	private async exchangeState() {
		const s = this.st;
		const p = this.plugin;
		const body = () => ({
			id: this.id,
			name: s.name,
			platform: this.platform,
			wordStats: Y.trimStats(p.localStats),
			recent: s.recent,
			fileCount: this.localFiles().length,
			survivor: p.survivor.toJSON() ?? null,
			survivorAt: s.survivorAt,
		});
		if (!s.deduped) {
			// A copied vault brings the PC's history along: count those days once.
			const peek = (await this.call("POST", "/state", JSON.stringify({ ...body(), peek: true }), true)).json as { devices?: unknown[] };
			const theirs = Y.combineStats((peek?.devices ?? []).map((d) => Y.sanitizeDevice(d, 0)?.wordStats ?? {}));
			const { stats, dropped } = Y.dedupStats(p.localStats, theirs);
			if (dropped) {
				p.localStats = stats;
				this.log(`Общая статистика: ${dropped} ${pluralRu(dropped, ["день", "дня", "дней"])} совпали с ПК и посчитаны один раз`);
				void p.persist();
			}
			s.deduped = true;
		}
		const res = (await this.call("POST", "/state", JSON.stringify(body()), true)).json as {
			devices?: unknown[];
			survivor?: unknown;
			survivorAt?: number;
		};
		const now = Date.now();
		const others: Record<string, Y.DeviceInfo> = {};
		for (const d of res?.devices ?? []) {
			const info = Y.sanitizeDevice(d, now);
			if (info && info.id !== this.id) others[info.id] = info;
		}
		s.others = others;
		if (typeof res?.survivorAt === "number" && res.survivorAt > s.survivorAt && "survivor" in res) p.survivor.adopt(res.survivor, res.survivorAt);
		p.recombine();
	}

	/** The resident changed for a real reason: this device's copy is now the newest. */
	touchSurvivor() {
		this.st.survivorAt = Date.now();
		this.saveSoon();
	}

	// ------------------------------------------------------------ for view

	devices(): Y.DeviceInfo[] {
		const me: Y.DeviceInfo = {
			id: this.id,
			name: this.st.name,
			platform: this.platform,
			wordStats: this.plugin.localStats,
			recent: this.st.recent,
			fileCount: this.plugin.app.vault.getFiles().length,
			seen: Date.now(),
		};
		const rest = Object.values(this.st.others).sort((a, b) => b.seen - a.seen);
		return [me, ...rest];
	}
}

// ------------------------------------------------------------------- view

const COLORS = 4;

export class SyncView extends ItemView {
	private formEl!: HTMLElement;
	private liveEl!: HTMLElement;
	private filter = "all";
	private draftAddress = "";
	private draftCode = "";
	private checkText = "";
	private checkOk = true;

	constructor(
		leaf: WorkspaceLeaf,
		private plugin: FolderHubPlugin,
	) {
		super(leaf);
	}

	getViewType() {
		return VIEW_TYPE_SYNC;
	}
	getDisplayText() {
		return "Синхронизация";
	}
	getIcon() {
		return "refresh-cw";
	}

	get m(): SyncManager {
		return this.plugin.sync;
	}

	async onOpen() {
		this.contentEl.addClass("fh-sync");
		this.m.views.add(this);
		this.draftAddress = this.m.st.address.replace(/^http:\/\//, "").replace(`:${this.m.st.port}`, "");
		this.refresh(true);
	}

	async onClose() {
		this.m.views.delete(this);
	}

	refresh(full: boolean) {
		if (full || !this.formEl) {
			this.contentEl.empty();
			const head = this.contentEl.createDiv({ cls: "fh-sync-head" });
			setIcon(head.createSpan({ cls: "fh-sync-head-icon" }), "refresh-cw");
			head.createDiv({ cls: "fh-sync-title", text: "Синхронизация ПК ↔ телефон" });
			this.formEl = this.contentEl.createDiv({ cls: "fh-sync-form" });
			this.liveEl = this.contentEl.createDiv({ cls: "fh-sync-live" });
			this.renderForm();
		}
		this.renderStatus();
		this.renderLive();
	}

	private card(parent: HTMLElement, title: string, icon: string): HTMLElement {
		const c = parent.createDiv({ cls: "fh-sync-card" });
		const h = c.createDiv({ cls: "fh-sync-card-head" });
		setIcon(h.createSpan({ cls: "fh-sync-card-icon" }), icon);
		h.createSpan({ text: title });
		return c;
	}

	private button(parent: HTMLElement, text: string, icon: string, onClick: () => void, cta = false): HTMLButtonElement {
		const b = parent.createEl("button", { cls: `fh-sync-btn${cta ? " mod-cta" : ""}` });
		setIcon(b.createSpan({ cls: "fh-sync-btn-icon" }), icon);
		b.createSpan({ text });
		b.addEventListener("click", onClick);
		return b;
	}

	private renderForm() {
		const m = this.m;
		const s = m.st;
		const el = this.formEl;
		el.empty();

		// Role switch
		const seg = el.createDiv({ cls: "fh-seg fh-sync-roles" });
		const roles: [Role, string, string][] = [
			["server", "ПК — главный", "monitor"],
			["client", "Подключиться к ПК", "smartphone"],
			["off", "Выключено", "power"],
		];
		for (const [role, label, icon] of roles) {
			if (role === "server" && !m.canServe && s.role !== "server") continue;
			const b = seg.createEl("button", { cls: `fh-seg-btn${s.role === role ? " is-active" : ""}` });
			setIcon(b.createSpan({ cls: "fh-seg-icon" }), icon);
			b.createSpan({ text: label });
			b.addEventListener("click", () => void m.setRole(role));
		}

		// Device name
		const nameRow = el.createDiv({ cls: "fh-sync-row" });
		nameRow.createSpan({ cls: "fh-sync-label", text: "Это устройство:" });
		const name = nameRow.createEl("input", { type: "text", cls: "fh-sync-input", value: s.name });
		name.addEventListener("change", () => void m.rename(name.value));

		if (s.role === "off") {
			const c = this.card(el, "Как это работает", "info");
			c.createEl("p", {
				text: "Без отдельных приложений: Obsidian на ПК становится маленьким сервером в домашней сети, а телефон подключается к нему по коду. Работает и через точку доступа телефона — ПК и телефон тогда в одной сети.",
			});
			const ol = c.createEl("ol", { cls: "fh-sync-steps" });
			ol.createEl("li", { text: "На ПК: «ПК — главный» → «Подключить телефон»." });
			ol.createEl("li", { text: "На телефоне: «Подключиться к ПК», ввести адрес и 6 цифр с экрана ПК." });
			ol.createEl("li", { text: "Дальше всё само: при открытии Obsidian, каждую минуту и через 20 с после правок." });
			c.createEl("p", { cls: "fh-sync-muted", text: "Счётчик слов, серии, костёр и жилец — общие: вы один человек на всех устройствах." });
		} else if (s.role === "server") this.renderServerForm(el);
		else this.renderClientForm(el);

		this.renderGuide(el);
	}

	private renderServerForm(el: HTMLElement) {
		const m = this.m;
		const s = m.st;
		const c = this.card(el, "Этот ПК — главный", "monitor");
		const st = c.createDiv({ cls: "fh-sync-server-state" });
		if (m.serverError) {
			st.addClass("is-error");
			st.setText(`⚠ ${m.serverError}`);
		} else if (m.listening) {
			st.addClass("is-ok");
			st.setText("● Сервер работает, пока открыт Obsidian");
		} else st.setText("… запуск сервера");

		const addr = c.createDiv({ cls: "fh-sync-addr" });
		addr.createDiv({ cls: "fh-sync-muted", text: "Адрес для телефона:" });
		const list = m.addresses.length ? m.addresses : ["не нашёл сеть — подключите ПК к точке доступа"];
		list.slice(0, 3).forEach((ip, i) => {
			const row = addr.createDiv({ cls: `fh-sync-ip${i === 0 ? " is-main" : ""}`, text: m.addresses.length ? ip : ip });
			if (m.addresses.length && s.port !== Y.SYNC_PORT) row.appendText(`:${s.port}`);
		});

		if (m.pair && Date.now() < m.pair.until) {
			const box = c.createDiv({ cls: "fh-sync-code" });
			box.createDiv({ cls: "fh-sync-muted", text: "Код для телефона (5 минут):" });
			box.createDiv({ cls: "fh-sync-code-digits", text: `${m.pair.code.slice(0, 3)} ${m.pair.code.slice(3)}` });
			this.button(box, "Отмена", "x", () => {
				m.pair = null;
				this.refresh(true);
			});
		} else {
			this.button(c, "Подключить телефон", "smartphone", () => m.startPairing(), true);
		}

		const devs = Object.values(s.paired);
		const pc = c.createDiv({ cls: "fh-sync-paired" });
		pc.createDiv({ cls: "fh-sync-muted", text: devs.length ? "Подключённые устройства:" : "Пока ни одного устройства." });
		for (const d of devs) {
			const row = pc.createDiv({ cls: "fh-sync-paired-row" });
			setIcon(row.createSpan({ cls: "fh-sync-dev-icon" }), d.platform === "mobile" ? "smartphone" : "laptop");
			row.createSpan({ cls: "fh-sync-dev-name", text: d.name });
			const live = Date.now() - d.seen < 3 * 60_000;
			row.createSpan({ cls: `fh-sync-dev-seen${live ? " is-live" : ""}`, text: live ? "на связи" : Y.ago(d.seen) });
			const x = row.createEl("button", { cls: "fh-sync-icon-btn", attr: { "aria-label": "Отключить" } });
			setIcon(x, "trash-2");
			x.addEventListener("click", () => {
				if (window.confirm(`Отключить «${d.name}»? Оно больше не сможет синхронизироваться, пока не подключите заново.`)) m.unpair(d.id);
			});
		}

		const portRow = c.createDiv({ cls: "fh-sync-row" });
		portRow.createSpan({ cls: "fh-sync-label", text: "Порт:" });
		const port = portRow.createEl("input", { type: "number", cls: "fh-sync-input fh-sync-port", value: String(s.port) });
		port.addEventListener("change", () => {
			const n = Math.round(Number(port.value));
			if (n >= 1024 && n <= 65535 && n !== s.port) {
				s.port = n;
				m.saveSoon();
				m.restartServer();
			}
		});
		this.button(portRow, "Перезапустить", "rotate-ccw", () => m.restartServer());
	}

	private renderClientForm(el: HTMLElement) {
		const m = this.m;
		const s = m.st;
		const c = this.card(el, s.token ? `Связь с «${s.serverName || "ПК"}»` : "Подключение к ПК", "smartphone");

		const row = c.createDiv({ cls: "fh-sync-row" });
		row.createSpan({ cls: "fh-sync-label", text: "Адрес ПК:" });
		const addr = row.createEl("input", { type: "text", cls: "fh-sync-input", value: this.draftAddress, attr: { placeholder: "192.168.43.17", inputmode: "decimal" } });
		addr.addEventListener("input", () => (this.draftAddress = addr.value));

		if (!s.token) {
			const r2 = c.createDiv({ cls: "fh-sync-row" });
			r2.createSpan({ cls: "fh-sync-label", text: "Код с ПК:" });
			const code = r2.createEl("input", { type: "text", cls: "fh-sync-input fh-sync-code-input", value: this.draftCode, attr: { placeholder: "123 456", inputmode: "numeric", maxlength: "7" } });
			code.addEventListener("input", () => (this.draftCode = code.value));
			const btns = c.createDiv({ cls: "fh-sync-btns" });
			this.button(btns, "Подключить", "link", () => void m.pairWith(this.draftAddress, this.draftCode.replace(/\s/g, "")), true);
			this.button(btns, "Проверить связь", "radar", () => void this.runCheck());
		} else {
			const btns = c.createDiv({ cls: "fh-sync-btns" });
			this.button(btns, "Синхронизировать сейчас", "refresh-cw", () => void m.syncNow(true), true);
			this.button(btns, "Проверить связь", "radar", () => void this.runCheck());
			this.button(btns, "Найти ПК в сети", "search", () => void m.findServer());
			addr.addEventListener("change", () => {
				const base = Y.normalizeAddress(addr.value, s.port);
				if (base && base !== s.address) {
					s.address = base;
					m.saveSoon();
				}
			});
			const auto = c.createEl("label", { cls: "fh-sync-check" });
			const cb = auto.createEl("input", { type: "checkbox" });
			cb.checked = s.auto;
			auto.appendText(" Автоматически (при открытии, раз в минуту и после правок)");
			cb.addEventListener("change", () => {
				s.auto = cb.checked;
				m.saveSoon();
			});
			const forget = c.createEl("button", { cls: "fh-sync-link", text: "Отключиться от ПК" });
			forget.addEventListener("click", () => {
				if (window.confirm("Отключить это устройство от ПК? Файлы останутся, синхронизация остановится.")) m.forgetServer();
			});
		}
		c.createDiv({ cls: "fh-sync-check-result" });
	}

	private async runCheck() {
		this.checkText = "Проверяю…";
		this.checkOk = true;
		this.renderStatus();
		const r = await this.m.check(this.draftAddress || this.m.st.address);
		this.checkText = r.text;
		this.checkOk = r.ok;
		this.renderStatus();
	}

	/** The live status line inside the form card (keeps inputs intact). */
	private renderStatus() {
		const m = this.m;
		const box = this.formEl?.querySelector(".fh-sync-check-result") as HTMLElement | null;
		if (!box) return;
		box.empty();
		if (this.checkText) box.createDiv({ cls: `fh-sync-msg ${this.checkOk ? "is-ok" : "is-error"}`, text: this.checkText });
		if (m.status) box.createDiv({ cls: `fh-sync-msg ${m.statusOk ? "is-ok" : "is-error"}`, text: m.status });
		if (m.running || m.scanning) {
			const p = m.progress;
			const bar = box.createDiv({ cls: "fh-sync-progress" });
			const fill = bar.createDiv({ cls: "fh-sync-progress-fill" });
			fill.style.width = p.total ? `${Math.round((p.done / p.total) * 100)}%` : "8%";
			box.createDiv({ cls: "fh-sync-muted", text: `${p.phase}: ${p.done}/${p.total || "…"}` });
		}
		if (m.st.role === "client" && m.st.lastSync && !m.running) {
			box.createDiv({ cls: "fh-sync-muted", text: `Последняя синхронизация: ${Y.ago(m.st.lastSync)}` });
		}
		if (m.pendingDeletes) {
			const w = box.createDiv({ cls: "fh-sync-warn" });
			w.createDiv({ text: `Синхронизация хочет удалить ${m.pendingDeletes} ${pluralRu(m.pendingDeletes, ["файл", "файла", "файлов"])} — это много. Если вы правда их удалили, подтвердите. Удалённое попадает в корзину Obsidian (.trash).` });
			this.button(w, "Да, удалить", "trash-2", () => m.confirmDeletes());
		}
	}

	private renderLive() {
		const m = this.m;
		const el = this.liveEl;
		el.empty();
		if (m.st.role === "off") return;
		this.renderDevices(el);
		this.renderRecent(el);
		if (m.st.conflicts.length) this.renderConflicts(el);
		this.renderLog(el);
	}

	private renderDevices(parent: HTMLElement) {
		const m = this.m;
		const devs = m.devices();
		const c = this.card(parent, "Устройства — один владелец", "users");
		const today = todayKey();
		const total = this.plugin.wordStats[today]?.added ?? 0;
		const sum = c.createDiv({ cls: "fh-sync-total" });
		sum.createSpan({ cls: "fh-sync-total-n", text: total.toLocaleString("ru-RU") });
		sum.createSpan({ cls: "fh-sync-muted", text: ` ${pluralRu(total, ["слово", "слова", "слов"])} сегодня на всех устройствах` });

		devs.forEach((d, i) => {
			const row = c.createDiv({ cls: `fh-sync-dev fh-sync-c${i % COLORS}` });
			setIcon(row.createSpan({ cls: "fh-sync-dev-icon" }), d.platform === "mobile" ? "smartphone" : "laptop");
			const info = row.createDiv({ cls: "fh-sync-dev-info" });
			const top = info.createDiv({ cls: "fh-sync-dev-top" });
			top.createSpan({ cls: "fh-sync-dev-name", text: d.name });
			if (i === 0) top.createSpan({ cls: "fh-sync-badge", text: "это устройство" });
			const words = d.wordStats[today]?.added ?? 0;
			const all = Object.values(d.wordStats).reduce((a, x) => a + (x?.added ?? 0), 0);
			const meta = [`сегодня ${words.toLocaleString("ru-RU")}`, `всего ${all.toLocaleString("ru-RU")}`];
			if (d.fileCount) meta.push(`${d.fileCount.toLocaleString("ru-RU")} ${pluralRu(d.fileCount, ["файл", "файла", "файлов"])}`);
			if (i > 0) meta.push(Y.ago(d.seen));
			info.createDiv({ cls: "fh-sync-muted", text: meta.join(" · ") });
		});

		// Last 7 days, stacked by device.
		const days = Array.from({ length: 7 }, (_, k) => addDays(today, k - 6));
		const vals = days.map((k) => devs.map((d) => d.wordStats[k]?.added ?? 0));
		const max = Math.max(1, ...vals.map((v) => v.reduce((a, b) => a + b, 0)));
		const chart = c.createDiv({ cls: "fh-sync-week" });
		days.forEach((k, di) => {
			const col = chart.createDiv({ cls: "fh-sync-week-col" });
			const stack = col.createDiv({ cls: "fh-sync-week-stack" });
			const sumDay = vals[di].reduce((a, b) => a + b, 0);
			stack.setAttr("aria-label", `${k}: ${sumDay.toLocaleString("ru-RU")} слов`);
			vals[di].forEach((v, i) => {
				if (!v) return;
				const seg = stack.createDiv({ cls: `fh-sync-week-seg fh-sync-c${i % COLORS}` });
				seg.style.height = `${(v / max) * 100}%`;
			});
			col.createDiv({ cls: "fh-sync-week-day", text: moment(k, "YYYY-MM-DD").format("dd") });
		});
	}

	private renderRecent(parent: HTMLElement) {
		const m = this.m;
		const devs = m.devices();
		const c = this.card(parent, "Последние файлы — ПК и телефон", "files");
		const chips = c.createDiv({ cls: "fh-sync-chips" });
		const opts: [string, string][] = [["all", "Все"], ...devs.map((d): [string, string] => [d.id, d.name])];
		if (!opts.some(([id]) => id === this.filter)) this.filter = "all";
		for (const [id, label] of opts) {
			const b = chips.createEl("button", { cls: `fh-sync-chip${this.filter === id ? " is-active" : ""}`, text: label });
			b.addEventListener("click", () => {
				this.filter = id;
				this.renderLive();
			});
		}
		const idx = new Map(devs.map((d, i) => [d.id, i]));
		const list = Y.mergeRecent(devs.map((d) => ({ device: d, recent: d.recent }))).filter((f) => this.filter === "all" || f.device === this.filter);
		if (!list.length) {
			c.createDiv({ cls: "fh-sync-muted", text: "Пока пусто: здесь появятся файлы, которые вы правите на любом устройстве." });
			return;
		}
		const ul = c.createDiv({ cls: "fh-sync-files" });
		const kinds: Record<string, string> = { edit: "pencil", new: "file-plus", del: "file-x", move: "file-symlink" };
		for (const f of list.slice(0, 25)) {
			const row = ul.createDiv({ cls: "fh-sync-file" });
			setIcon(row.createSpan({ cls: "fh-sync-file-icon" }), kinds[f.kind] ?? "file");
			const name = f.path.split("/").pop()?.replace(/\.md$/, "") ?? f.path;
			const body = row.createDiv({ cls: "fh-sync-file-body" });
			body.createDiv({ cls: "fh-sync-file-name", text: name });
			const dir = f.path.includes("/") ? f.path.slice(0, f.path.lastIndexOf("/")) : "";
			body.createDiv({ cls: "fh-sync-muted", text: `${dir ? dir + " · " : ""}${Y.ago(f.at)}` });
			row.createSpan({ cls: `fh-sync-badge fh-sync-c${(idx.get(f.device) ?? 0) % COLORS}`, text: f.deviceName });
			const file = this.app.vault.getAbstractFileByPath(f.path);
			if (file instanceof TFile) {
				row.addClass("is-link");
				row.addEventListener("click", () => void this.app.workspace.getLeaf(false).openFile(file));
			} else row.addClass("is-gone");
		}
	}

	private renderConflicts(parent: HTMLElement) {
		const m = this.m;
		const c = this.card(parent, "Конфликты — сохранены обе версии", "git-compare");
		c.createDiv({ cls: "fh-sync-muted", text: "Файл меняли на обоих устройствах. Основной — более новая версия, вторая лежит рядом копией. Сравните, перенесите нужное и удалите копию." });
		for (const cf of m.st.conflicts.slice(0, 15)) {
			const row = c.createDiv({ cls: "fh-sync-file" });
			setIcon(row.createSpan({ cls: "fh-sync-file-icon" }), "copy");
			const body = row.createDiv({ cls: "fh-sync-file-body" });
			body.createDiv({ cls: "fh-sync-file-name", text: cf.path.split("/").pop() ?? cf.path });
			body.createDiv({ cls: "fh-sync-muted", text: Y.ago(cf.at) });
			const file = this.app.vault.getAbstractFileByPath(cf.path);
			if (file instanceof TFile) {
				row.addClass("is-link");
				body.addEventListener("click", () => void this.app.workspace.getLeaf(false).openFile(file));
			}
			const x = row.createEl("button", { cls: "fh-sync-icon-btn", attr: { "aria-label": "Убрать из списка" } });
			setIcon(x, "x");
			x.addEventListener("click", () => {
				m.st.conflicts = m.st.conflicts.filter((y) => y.path !== cf.path);
				m.saveSoon();
				this.renderLive();
			});
		}
	}

	private renderLog(parent: HTMLElement) {
		const m = this.m;
		if (!m.st.log.length) return;
		const c = this.card(parent, "Журнал", "scroll-text");
		for (const e of m.st.log.slice(0, 12)) {
			const row = c.createDiv({ cls: `fh-sync-log${e.ok ? "" : " is-error"}` });
			row.createSpan({ cls: "fh-sync-log-time", text: moment(e.at).format("DD.MM HH:mm") });
			row.createSpan({ text: e.text });
		}
	}

	private renderGuide(parent: HTMLElement) {
		const d = parent.createEl("details", { cls: "fh-sync-guide" });
		d.createEl("summary", { text: "Если не подключается" });
		const ul = d.createEl("ul");
		const tips = [
			"Obsidian на ПК должен быть открыт: он и есть сервер. Телефон синхронизируется, когда ПК рядом и включён.",
			"ПК и телефон в одной сети: ПК подключён к точке доступа телефона (или к одному Wi-Fi).",
			"Windows при первом запуске спросит про брандмауэр — разрешите Obsidian доступ в «частных сетях». Если окно закрыли: Параметры → Брандмауэр → Разрешить взаимодействие с приложением → Obsidian → галочка «Частные». Сеть точки доступа в Windows должна быть «Частной».",
			"Адрес ПК может смениться после переподключения к точке доступа — нажмите «Найти ПК в сети» или введите новый адрес с экрана ПК.",
			"Перед первой синхронизацией сделайте копию хранилища. Если на обоих устройствах одна и та же заметка разная — сохранятся обе версии (копия «конфликт …»).",
			"Синхронизируются заметки и вложения. Папка настроек .obsidian и корзина — нет. Исключить папки и ограничить размер файла можно в настройках плагина.",
			"Если «Проверить связь» пишет про запрет незашифрованного соединения — телефон не пускает http в локальную сеть; тогда остаётся Syncthing.",
		];
		for (const t of tips) ul.createEl("li", { text: t });
	}
}
