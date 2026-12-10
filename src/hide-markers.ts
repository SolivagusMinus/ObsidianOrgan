// Hides the "%% folder-hub:start %%" / "%% folder-hub:end %%" lines while
// editing (Live Preview), the way Reading view already hides them. Source mode
// still shows them, so they can be edited there.

import { EditorState, Extension, RangeSetBuilder, StateField, Transaction } from "@codemirror/state";
import { Decoration, DecorationSet, EditorView } from "@codemirror/view";
import { editorLivePreviewField } from "obsidian";
import { BLOCK_END, BLOCK_START } from "./render";

interface Marks {
	/** Marker lines: [from, to] of each. */
	lines: [number, number][];
	live: boolean;
	deco: DecorationSet;
}

const hidden = Decoration.replace({ block: true });

/** Positions of the marker lines (only whole lines that are exactly a marker). */
export function markerLines(text: string): [number, number][] {
	const out: [number, number][] = [];
	if (!text.includes("folder-hub:")) return out;
	let pos = 0;
	for (const line of text.split("\n")) {
		const t = line.trim();
		if (t === BLOCK_START || t === BLOCK_END) out.push([pos, pos + line.length]);
		pos += line.length + 1;
	}
	return out;
}

const isLive = (state: EditorState) => state.field(editorLivePreviewField, false) ?? false;

function decorate(state: EditorState, lines: [number, number][], live: boolean): DecorationSet {
	if (!live || !lines.length) return Decoration.none;
	const b = new RangeSetBuilder<Decoration>();
	const sel = state.selection.ranges;
	for (const [from, to] of lines) {
		// The cursor is on the marker (e.g. moved there with the keyboard): show it.
		if (sel.some((r) => r.from <= to && r.to >= from)) continue;
		b.add(from, to, hidden);
	}
	return b.finish();
}

export function hideMarkersExtension(): Extension {
	const field = StateField.define<Marks>({
		create(state) {
			const lines = markerLines(state.doc.toString());
			const live = isLive(state);
			return { lines, live, deco: decorate(state, lines, live) };
		},
		update(v, tr: Transaction) {
			const live = isLive(tr.state);
			const lines = tr.docChanged ? markerLines(tr.state.doc.toString()) : v.lines;
			if (!tr.docChanged && !tr.selection && live === v.live) return v;
			return { lines, live, deco: decorate(tr.state, lines, live) };
		},
		provide: (f) => EditorView.decorations.from(f, (v) => v.deco),
	});
	return field;
}
