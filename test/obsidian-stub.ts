// Minimal stand-in for the "obsidian" module, enough for pure-logic tests.
export class TAbstractFile {
	path = "";
	name = "";
}
export class TFolder extends TAbstractFile {
	isRoot() {
		return this.path === "/";
	}
}
export class TFile extends TAbstractFile {
	extension = "md";
}
export const normalizePath = (p: string) => p.replace(/\/+/g, "/").replace(/^\/|\/$/g, "") || "/";
export const getAllTags = (c: { tags?: string[] }) => c?.tags ?? [];
export class MarkdownRenderChild {
	constructor(public containerEl: unknown) {}
}
export class MarkdownView {}
export class Notice {
	constructor(public message: string) {}
}
export const setIcon = () => {};
export const moment = () => ({ format: () => "2026-01-01" });
export class Modal {
	constructor(public app: unknown) {}
}
export const Platform = { isMobile: false, isDesktopApp: false };
export class ItemView {
	constructor(public leaf: unknown) {}
}
export const setTooltip = () => {};
export const editorLivePreviewField = undefined as any;
