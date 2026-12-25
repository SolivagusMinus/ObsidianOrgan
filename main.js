"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key2 of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key2) && key2 !== except)
        __defProp(to, key2, { get: () => from[key2], enumerable: !(desc = __getOwnPropDesc(from, key2)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/main.ts
var main_exports = {};
__export(main_exports, {
  INDEX_KEY: () => INDEX_KEY,
  default: () => FolderHubPlugin
});
module.exports = __toCommonJS(main_exports);
var import_obsidian21 = require("obsidian");

// src/calendar-view.ts
var import_obsidian7 = require("obsidian");

// src/branch-levels.ts
var import_obsidian = require("obsidian");

// src/levels.ts
var XP_PER_NOTE = 25;
function branchXp(words3, notes) {
  return Math.max(0, Math.round(words3)) + Math.max(0, notes) * XP_PER_NOTE;
}
function xpForLevel(level) {
  return 100 * level * (level + 1);
}
function levelFromXp(xp) {
  const safe = Math.max(0, xp);
  let level = Math.floor((-1 + Math.sqrt(1 + safe / 25)) / 2);
  while (xpForLevel(level + 1) <= safe) level++;
  while (level > 0 && xpForLevel(level) > safe) level--;
  const floor = xpForLevel(level);
  const next = xpForLevel(level + 1);
  return { level, xp: safe, floor, next, progress: (safe - floor) / (next - floor) };
}
var LEVEL_FENCE = ["```folder-hub-level", "```"];
function stripLevelFence(lines) {
  const out = [];
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].trim() === LEVEL_FENCE[0] && lines[i + 1]?.trim() === LEVEL_FENCE[1]) {
      i++;
      continue;
    }
    out.push(lines[i]);
  }
  return out;
}

// src/words.ts
var CJK = /[぀-ヿ㐀-䶿一-鿿가-힯豈-﫿]/g;
var WORD = /[\p{L}\p{N}][\p{L}\p{N}\p{M}'’_-]*/gu;
function countWords(text) {
  let body = text.replace(/^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/, "");
  body = body.replace(/%%[\s\S]*?%%/g, " ");
  const cjk = body.match(CJK)?.length ?? 0;
  const words3 = body.replace(CJK, " ").match(WORD)?.length ?? 0;
  return cjk + words3;
}
var pad = (n) => String(n).padStart(2, "0");
function toKey(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
function fromKey(key2) {
  const [y, m, d] = key2.split("-").map(Number);
  return new Date(y, m - 1, d);
}
function addDays(key2, n) {
  const d = fromKey(key2);
  d.setDate(d.getDate() + n);
  return toKey(d);
}
function computeStreak(stats, todayKey2, goal) {
  const min = goal > 0 ? goal : 1;
  const met = (k2) => (stats[k2]?.added ?? 0) >= min;
  let k = met(todayKey2) ? todayKey2 : addDays(todayKey2, -1);
  let n = 0;
  while (met(k) && n < 1e4) {
    n++;
    k = addDays(k, -1);
  }
  return n;
}
function heatLevel(words3, goal) {
  if (words3 <= 0) return 0;
  const r = words3 / (goal > 0 ? goal : 500);
  if (r >= 1) return 4;
  if (r >= 0.5) return 3;
  if (r >= 0.25) return 2;
  return 1;
}
function pluralRu(n, forms) {
  const a = Math.abs(n) % 100;
  const b = a % 10;
  if (a > 10 && a < 20) return forms[2];
  if (b > 1 && b < 5) return forms[1];
  if (b === 1) return forms[0];
  return forms[2];
}
function idleDays(stats, todayKey2) {
  let last2 = "";
  for (const k in stats) if ((stats[k]?.added ?? 0) > 0 && k <= todayKey2 && k > last2) last2 = k;
  if (!last2) return Infinity;
  return Math.max(0, Math.round((fromKey(todayKey2).getTime() - fromKey(last2).getTime()) / 864e5));
}

// src/pixel-scene.ts
var PIXEL_DETAIL = { big: 1, medium: 2, small: 3 };
var PIXEL_SIZES = { big: "\u041A\u0440\u0443\u043F\u043D\u044B\u0435 (72\xD745)", medium: "\u0421\u0440\u0435\u0434\u043D\u0438\u0435 (144\xD790)", small: "\u041C\u0435\u043B\u043A\u0438\u0435 (216\xD7135)" };
var STEPS = 5;
var K = 2;
var EMPTY = 0.045;
var hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
var FIRE = ["#6e1a08", "#b83c0e", "#ec7a1c", "#ffc04a", "#fff3c4"].map(hex);
var GLOW = ["#3a1006", "#5e1c08", "#82300d", "#a8461a", "#c86428"].map(hex);
function parseColor(css) {
  const m = css.match(/rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/);
  if (m) return [+m[1], +m[2], +m[3]];
  if (/^#[0-9a-f]{6}$/i.test(css)) return hex(css);
  return [190, 190, 200];
}
function toHsl([r, g, b]) {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}
function fromHsl(h, s, l) {
  h = (h % 360 + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(h / 60 % 2 - 1));
  const m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return [r, g, b].map((v) => Math.round((v + m) * 255));
}
var towards = (h, to, deg) => {
  const d = (to - h + 540) % 360 - 180;
  return h + Math.sign(d) * Math.min(Math.abs(d), deg);
};
function ramp(base) {
  const [h, s0] = toHsl(base);
  const s = Math.max(0.35, s0);
  const L2 = [0.12, 0.25, 0.42, 0.63, 0.86];
  const shift = [26, 14, 0, -12, -22];
  const sat = [0.42, 0.68, 0.95, 0.95, 0.72];
  return L2.map((l, k) => fromHsl(shift[k] >= 0 ? towards(h, 240, shift[k]) : towards(h, 55, -shift[k]), Math.min(1, s * sat[k]), l));
}
function coarsen(f) {
  const w = Math.floor(f.w / K);
  const h = Math.floor(f.h / K);
  const v = new Float32Array(w * h);
  const layer = new Uint8Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let max = 0;
      let sum = 0;
      let fire2 = 0;
      let glow = 0;
      for (let j = 0; j < K; j++)
        for (let i = 0; i < K; i++) {
          const k = (y * K + j) * f.w + x * K + i;
          const s = f.v[k];
          max = Math.max(max, s);
          sum += s;
          if (f.layer?.[k] === 1) fire2++;
          else if (f.layer?.[k] === 2) glow++;
        }
      v[y * w + x] = max * 0.7 + sum / (K * K) * 0.3;
      layer[y * w + x] = fire2 ? 1 : glow * 2 >= K * K ? 2 : 0;
    }
  return { w, h, v, layer };
}
function stepOf(v) {
  if (v <= EMPTY) return 0;
  return Math.max(1, Math.min(STEPS, Math.round(v * STEPS + 0.15)));
}
var PixelScene = class {
  /** Made inside `parent`, right after `after` when given. */
  constructor(parent, after) {
    this.img = null;
    this.colorKey = "";
    this.palette = [];
    this.outline = [0, 0, 0];
    this.labelKey = "";
    this.el = parent.createDiv({ cls: "fh-pixel-scene", attr: { "aria-hidden": "true" } });
    after?.after(this.el);
    this.canvas = this.el.createEl("canvas", { cls: "fh-pixel-canvas" });
    this.labelsEl = this.el.createDiv({ cls: "fh-pixel-labels" });
  }
  /** Draws `f` in tones of `color` (CSS). */
  draw(f, color) {
    const g = coarsen(f);
    const c = this.canvas;
    if (c.width !== g.w || c.height !== g.h) {
      c.width = g.w;
      c.height = g.h;
      this.img = null;
    }
    const ctx = c.getContext("2d");
    if (!ctx) return;
    if (!this.img) this.img = ctx.createImageData(g.w, g.h);
    if (color !== this.colorKey) {
      this.colorKey = color;
      this.palette = ramp(parseColor(color));
      const [h] = toHsl(parseColor(color));
      this.outline = fromHsl(towards(h, 240, 30), 0.45, 0.07);
    }
    const d = this.img.data;
    const steps = new Uint8Array(g.w * g.h);
    for (let k = 0; k < steps.length; k++) steps[k] = stepOf(g.v[k]);
    const lit2 = (x, y) => x >= 0 && y >= 0 && x < g.w && y < g.h && steps[y * g.w + x] >= 2;
    for (let y = 0; y < g.h; y++)
      for (let x = 0; x < g.w; x++) {
        const k = y * g.w + x;
        const o = k * 4;
        const s = steps[k];
        let col = null;
        const layer = g.layer[k];
        const brighter = (x2, y2) => x2 >= 0 && y2 >= 0 && x2 < g.w && y2 < g.h && !g.layer[y2 * g.w + x2] && steps[y2 * g.w + x2] - s >= 2;
        if (s && !layer && s <= 2 && (brighter(x - 1, y) || brighter(x + 1, y) || brighter(x, y - 1) || brighter(x, y + 1))) {
          col = this.outline;
        } else if (s) {
          col = (layer === 1 ? FIRE : layer === 2 ? GLOW : this.palette)[s - 1];
        } else if (lit2(x - 1, y) || lit2(x + 1, y) || lit2(x, y - 1) || lit2(x, y + 1)) {
          col = this.outline;
        }
        d[o] = col ? col[0] : 0;
        d[o + 1] = col ? col[1] : 0;
        d[o + 2] = col ? col[2] : 0;
        d[o + 3] = col ? 255 : 0;
      }
    ctx.putImageData(this.img, 0, 0);
    this.labels(f);
  }
  labels(f) {
    const key2 = f.labels.map((l) => `${l.col},${l.row},${l.text}`).join("|");
    if (key2 === this.labelKey) return;
    this.labelKey = key2;
    this.labelsEl.empty();
    for (const l of f.labels) {
      const s = this.labelsEl.createSpan({ cls: "fh-pixel-label", text: l.text.trim() });
      s.style.left = `${(l.col + l.text.length / 2) / f.cols * 100}%`;
      s.style.top = `${(l.row + 0.5) / f.rows * 100}%`;
    }
  }
};

// src/liquid.ts
var PX = 2;
var FPS = 15;
function beakerGeometry(boxPx) {
  const H3 = Math.max(14, Math.floor(boxPx / PX));
  return { H: H3, base: 3, inner: H3 - 5 };
}
var Canvas = class {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.d = new Uint8ClampedArray(new ArrayBuffer(w * h * 4));
  }
  set(x, y, c, a = 1) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const o = (y * this.w + x) * 4;
    this.d[o] = c[0];
    this.d[o + 1] = c[1];
    this.d[o + 2] = c[2];
    this.d[o + 3] = Math.round(a * 255);
  }
  alpha(x, y) {
    return this.d[(y * this.w + x) * 4 + 3];
  }
};
function wave(x, t, amp) {
  return Math.round(amp * Math.sin(x * 0.9 + t * 3.1) + amp * 0.6 * Math.sin(x * 0.45 - t * 2.3 + 1.7));
}
function beaker(W2, H3, fill, t, amp, bubbles, g, done = false) {
  const c = new Canvas(W2, H3);
  const { pal, glass } = g;
  const x0 = 2;
  const x1 = W2 - 3;
  const top = 2;
  const yB = H3 - 4;
  const IH = yB - top + 1;
  const L2 = Math.round(Math.max(0, Math.min(1, fill)) * IH);
  const surf = [];
  for (let x = x0; x <= x1; x++) {
    let y = yB - L2 + 1 + (L2 > 1 ? wave(x, t, amp) : 0);
    if (L2 > 2 && (x === x0 || x === x1)) y -= 1;
    surf[x] = L2 ? Math.max(top, Math.min(yB, y)) : yB + 1;
  }
  for (let x = x0; x <= x1; x++) {
    for (let y = surf[x]; y <= yB; y++) {
      let tone = 2;
      if (y >= yB - 1 || x >= x1 - 1) tone = 1;
      if (x === x0 + 1) tone = 3;
      if (y === surf[x]) tone = done || wave(x, t, amp) < 0 ? 4 : 3;
      c.set(x, y, pal[tone]);
    }
  }
  for (const b of bubbles) {
    const x = Math.round(b.x);
    const y = Math.round(b.y);
    if (x >= x0 && x <= x1 && y > surf[x] && y <= yB) c.set(x, y, pal[4]);
  }
  for (let y = top + 1; y < Math.min(surf[x0 + 1] ?? yB, yB) - 1; y++) c.set(x0 + 1, y, glass, 0.16);
  for (let y = yB; y >= top + 1; y--) {
    const k = yB - y;
    if (k % 3 !== 2) continue;
    const len2 = k % 15 === 14 ? 3 : 2;
    for (let i = 0; i < len2; i++) {
      const x = x1 - i;
      if (c.alpha(x, y)) c.set(x, y, pal[3]);
      else c.set(x, y, glass, 0.45);
    }
  }
  for (let y = top; y <= yB; y++) {
    c.set(1, y, glass, 0.7);
    c.set(W2 - 2, y, glass, 0.7);
  }
  for (let x = 0; x < W2; x++) c.set(x, 1, glass, 0.9);
  c.set(0, 0, glass, 0.85);
  for (let x = 1; x <= W2 - 2; x++) c.set(x, H3 - 3, glass, 0.8);
  for (let x = 0; x < W2; x++) c.set(x, H3 - 2, glass, 0.7);
  for (let x = 1; x <= W2 - 2; x++) c.set(x, H3 - 1, glass, 0.3);
  return c.d;
}
function tube(W2, H3, fill, t, amp, bubbles, g) {
  const c = new Canvas(W2, H3);
  const { pal, glass } = g;
  const y0 = 1;
  const y1 = H3 - 2;
  const x0 = 1;
  const x1 = W2 - 3;
  const xL = fill > 0 ? x0 + Math.round(Math.max(0, Math.min(1, fill)) * (x1 - x0)) : x0 - 1;
  const tall = H3 >= 7;
  for (let x = x0; x <= xL; x++) {
    let ys = y0 + (tall && wave(x, t, amp) > 0 ? 1 : 0);
    if (x === xL && xL > x0) ys = Math.min(y1, ys + 1);
    const glint = ((x - t * 10) % 22 + 22) % 22 < 2;
    for (let y = ys; y <= y1; y++) {
      let tone = 2;
      if (y === y1) tone = 1;
      if (y === ys) tone = glint ? 4 : 3;
      c.set(x, y, pal[tone]);
    }
  }
  for (const b of bubbles) {
    const x = Math.round(b.x);
    const y = Math.round(b.y);
    if (x >= x0 && x < xL && y > y0 && y < y1) c.set(x, y, pal[4]);
  }
  for (let x = Math.max(x0 + 1, xL + 2); x < x1; x++) c.set(x, y0, glass, 0.16);
  for (let x = 1; x <= W2 - 2; x++) {
    c.set(x, 0, glass, 0.75);
    c.set(x, H3 - 1, glass, 0.75);
  }
  for (let y = 1; y <= H3 - 2; y++) c.set(0, y, glass, 0.75);
  for (let y = 0; y < H3; y++) c.set(W2 - 1, y, glass, 0.95);
  return c.d;
}
var items = /* @__PURE__ */ new Set();
var raf = 0;
var last = 0;
function loop(now) {
  raf = 0;
  const t = now / 1e3;
  const dt = Math.min(0.2, t - last);
  if (dt >= 1 / FPS || !last) {
    last = t;
    if (!document.hidden) {
      for (const it of items) {
        if (!it.alive()) items.delete(it);
        else it.tick(t, dt);
      }
    }
  }
  if (items.size) raf = requestAnimationFrame(loop);
}
function run(it) {
  items.add(it);
  if (!raf) raf = requestAnimationFrame(loop);
}
function colorsOf(el) {
  const cs = getComputedStyle(el);
  return { pal: ramp(parseColor(cs.color)), glass: parseColor(cs.borderTopColor) };
}
var Vessel = class {
  constructor(parent, kind, animated) {
    this.kind = kind;
    this.animated = animated;
    this.level = 0;
    this.target = 0;
    this.amp = 0.6;
    this.done = false;
    this.bubbles = [];
    this.g = null;
    this.colorKey = "";
    this.nextBubble = 0;
    this.stillKey = "";
    this.canvas = parent.createEl("canvas", { cls: `fh-liquid fh-liquid-${kind}` });
    this.ctx = this.canvas.getContext("2d");
  }
  alive() {
    return this.canvas.isConnected;
  }
  /** Size in art pixels from the box the canvas sits in. */
  size() {
    const box = this.canvas.parentElement;
    if (this.kind === "beaker") {
      const w = Math.max(9, Math.min(16, Math.floor(box.clientWidth / PX) - 2));
      return [w, beakerGeometry(box.clientHeight).H];
    }
    return [Math.max(12, Math.floor(box.clientWidth / PX)), Math.max(5, Math.floor(box.clientHeight / PX))];
  }
  /** Colour changed (setting, theme): read it again. */
  recolor(css) {
    this.canvas.style.setProperty("--fh-liquid", css || null);
    this.colorKey = "";
  }
  splash(k = 1.6) {
    this.amp = Math.min(3, this.amp + k);
  }
  tick(t, dt) {
    const [W2, H3] = this.size();
    if (!W2 || !H3 || !this.ctx) return;
    const c = this.canvas;
    if (c.width !== W2 || c.height !== H3) {
      c.width = W2;
      c.height = H3;
      c.style.width = `${W2 * PX}px`;
      c.style.height = `${H3 * PX}px`;
    }
    const key2 = getComputedStyle(c).color + this.canvas.style.getPropertyValue("--fh-liquid");
    if (!this.g || key2 !== this.colorKey) {
      this.g = colorsOf(c);
      this.colorKey = key2;
    }
    if (this.animated) {
      this.level += (this.target - this.level) * Math.min(1, dt * 4);
      if (Math.abs(this.target - this.level) < 2e-3) this.level = this.target;
      this.amp = 0.6 + (this.amp - 0.6) * Math.exp(-dt * 1.8);
      this.stepBubbles(t, dt, W2, H3);
    } else {
      this.level = this.target;
    }
    const still = `${W2}x${H3}|${this.colorKey}|${this.level}|${this.done}`;
    if (!this.animated && still === this.stillKey) return;
    this.stillKey = this.animated ? "" : still;
    const amp = this.animated ? this.amp : 0;
    const d = this.kind === "beaker" ? beaker(W2, H3, this.level, t, amp, this.bubbles, this.g, this.done) : tube(W2, H3, this.level, t, amp, this.bubbles, this.g);
    this.ctx.putImageData(new ImageData(d, W2, H3), 0, 0);
  }
  stepBubbles(t, dt, W2, H3) {
    const beakerKind = this.kind === "beaker";
    for (const b of this.bubbles) {
      if (beakerKind) b.y -= b.v * dt;
      else b.x += b.v * dt;
    }
    this.bubbles = this.bubbles.filter((b) => beakerKind ? b.y > 1 : b.x < W2 - 3);
    if (this.level <= 0.04 || t < this.nextBubble) return;
    const rate = this.done ? 2.4 : 0.7;
    this.nextBubble = t + (0.4 + Math.random()) / rate;
    if (beakerKind) this.bubbles.push({ x: 3 + Math.random() * (W2 - 7), y: H3 - 4, v: 4 + Math.random() * 5 });
    else this.bubbles.push({ x: 1, y: 2 + Math.floor(Math.random() * Math.max(1, H3 - 4)), v: 6 + Math.random() * 8 });
  }
  /** Draws once now (and keeps animating when allowed). */
  start() {
    this.stillKey = "";
    this.tick(performance.now() / 1e3, 0);
    run(this);
  }
};
var BeakerChart = class {
  constructor(cols, animated) {
    this.vessels = cols.map((col) => {
      const v = new Vessel(col, "beaker", animated);
      col.addEventListener("pointerenter", () => v.splash());
      return v;
    });
  }
  /** Fills (0..1), goal reached per day, liquid colour per day ("" = accent). */
  update(fills, done, colors) {
    this.vessels.forEach((v, i) => {
      if (fills[i] > v.target + 0.01) v.splash(1);
      v.target = fills[i];
      v.done = done[i];
      v.recolor(colors[i] ?? "");
      v.start();
    });
  }
};
var tubes = /* @__PURE__ */ new WeakMap();
function liquidTube(bar, progress, animated, color = "") {
  bar.addClass("is-liquid");
  let v = tubes.get(bar);
  if (!v || !v.alive()) {
    v = new Vessel(bar, "tube", animated);
    tubes.set(bar, v);
    bar.addEventListener("pointerenter", () => v.splash());
  }
  v.animated = animated;
  v.target = progress;
  v.recolor(color);
  v.start();
}
function dropTube(bar) {
  if (!bar.hasClass("is-liquid")) return;
  bar.removeClass("is-liquid");
  tubes.get(bar)?.canvas.remove();
  tubes.delete(bar);
}
function rainbow(base, n) {
  const [r, g, b] = parseColor(base);
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = i * 2 * Math.PI / n;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    const k = 1 / 3;
    const sq = Math.sqrt(k);
    const m = [
      [cos + (1 - cos) * k, k * (1 - cos) - sq * sin, k * (1 - cos) + sq * sin],
      [k * (1 - cos) + sq * sin, cos + k * (1 - cos), k * (1 - cos) - sq * sin],
      [k * (1 - cos) - sq * sin, k * (1 - cos) + sq * sin, cos + k * (1 - cos)]
    ];
    const c = m.map((row) => Math.round(Math.max(0, Math.min(255, row[0] * r + row[1] * g + row[2] * b))));
    out.push(`rgb(${c[0]}, ${c[1]}, ${c[2]})`);
  }
  return out;
}

// src/branch-levels.ts
var BAR_FX = {
  energy: "\u042D\u043D\u0435\u0440\u0433\u0438\u044F",
  ripple: "\u0420\u044F\u0431\u044C",
  shine: "\u0411\u043B\u0438\u043A",
  liquid: "\u041F\u0438\u043A\u0441\u0435\u043B\u044C\u043D\u0430\u044F \u0436\u0438\u0434\u043A\u043E\u0441\u0442\u044C (\u043F\u0440\u043E\u0431\u0438\u0440\u043A\u0438)",
  none: "\u0411\u0435\u0437 \u0430\u043D\u0438\u043C\u0430\u0446\u0438\u0438"
};
function applyBarFx(el, fx) {
  for (const k of Object.keys(BAR_FX)) el.toggleClass(`fh-bar-${k}`, fx === k);
}
var NOTES = ["\u0437\u0430\u043C\u0435\u0442\u043A\u0430", "\u0437\u0430\u043C\u0435\u0442\u043A\u0438", "\u0437\u0430\u043C\u0435\u0442\u043E\u043A"];
var WORDS = ["\u0441\u043B\u043E\u0432\u043E", "\u0441\u043B\u043E\u0432\u0430", "\u0441\u043B\u043E\u0432"];
var LevelCard = class extends import_obsidian.MarkdownRenderChild {
  constructor(el, levels, sourcePath) {
    super(el);
    this.levels = levels;
    this.sourcePath = sourcePath;
    this.shownLevel = -1;
  }
  onload() {
    this.levels.cards.add(this);
    this.update();
  }
  onunload() {
    this.levels.cards.delete(this);
  }
  update() {
    const file = this.levels.plugin.app.vault.getAbstractFileByPath(this.sourcePath);
    const folder = file instanceof import_obsidian.TFile ? file.parent : null;
    const el = this.containerEl;
    const set = this.levels.plugin.settings;
    el.toggleClass("fh-no-anim", !set.animations);
    applyBarFx(el, set.levelBarFx);
    if (!folder || folder.isRoot()) {
      el.empty();
      return;
    }
    const st = this.levels.stats(folder);
    const levelChanged = this.shownLevel !== -1 && st.info.level !== this.shownLevel;
    const first = this.shownLevel === -1;
    this.shownLevel = st.info.level;
    if (first || !el.querySelector(".fh-level-card")) {
      el.empty();
      const card = el.createDiv({ cls: "fh-level-card" });
      card.createDiv({ cls: "fh-level-badge" });
      const body = card.createDiv({ cls: "fh-level-body" });
      body.createDiv({ cls: "fh-level-title" });
      body.createDiv({ cls: "fh-level-bar" }).createDiv({ cls: "fh-level-fill" });
      body.createDiv({ cls: "fh-level-meta" });
      el.createDiv({ cls: "fh-level-subs" });
    }
    const badge = el.querySelector(".fh-level-badge");
    badge.setText(String(st.info.level));
    if (levelChanged) {
      badge.removeClass("fh-level-up");
      void badge.offsetWidth;
      badge.addClass("fh-level-up");
    }
    el.querySelector(".fh-level-title").setText(`\u0423\u0440\u043E\u0432\u0435\u043D\u044C ${st.info.level} \xB7 ${folder.name}`);
    const fill = el.querySelector(".fh-level-fill");
    const pct = `${Math.round(st.info.progress * 100)}%`;
    if (first) {
      fill.style.width = "0%";
      window.requestAnimationFrame(() => window.requestAnimationFrame(() => fill.style.width = pct));
    } else {
      fill.style.width = pct;
    }
    const liquid = set.levelBarFx === "liquid";
    const animated = set.animations && !this.levels.plugin.motionReduced();
    if (liquid) liquidTube(fill.parentElement, st.info.progress, animated, set.liquidColor);
    else dropTube(fill.parentElement);
    const toNext = st.info.next - st.info.xp;
    el.querySelector(".fh-level-meta").setText(
      st.complete ? `${st.info.xp.toLocaleString()} / ${st.info.next.toLocaleString()} XP \xB7 \u0434\u043E ${st.info.level + 1}-\u0433\u043E: ${toNext.toLocaleString()} \xB7 ${st.notes} ${pluralRu(st.notes, NOTES)} \xB7 ${st.words.toLocaleString()} ${pluralRu(st.words, WORDS)}` : "\u041F\u043E\u0434\u0441\u0447\u0451\u0442 \u0441\u043B\u043E\u0432\u2026"
    );
    const subsEl = el.querySelector(".fh-level-subs");
    subsEl.empty();
    const subs = this.levels.subBranches(folder);
    subs.forEach((sub, i) => {
      const row = subsEl.createDiv({ cls: "fh-level-sub" });
      row.style.setProperty("--i", String(i));
      row.createSpan({ cls: "fh-level-sub-badge", text: String(sub.info.level) });
      row.createSpan({ cls: "fh-level-sub-name", text: sub.folder.name });
      const bar = row.createDiv({ cls: "fh-level-bar is-small" }).createDiv({ cls: "fh-level-fill" });
      bar.style.width = `${Math.round(sub.info.progress * 100)}%`;
      if (liquid) liquidTube(bar.parentElement, sub.info.progress, animated, set.liquidColor);
    });
  }
};
var BranchLevels = class {
  constructor(plugin) {
    this.plugin = plugin;
    this.cards = /* @__PURE__ */ new Set();
    this.lastLevels = /* @__PURE__ */ new Map();
    this.updateTimer = null;
  }
  start() {
    this.plugin.registerMarkdownCodeBlockProcessor(
      "folder-hub-level",
      (_src, el, ctx) => {
        if (!this.plugin.settings.branchLevels) return;
        ctx.addChild(new LevelCard(el, this, ctx.sourcePath));
      }
    );
  }
  stats(folder) {
    let words3 = 0;
    let notes = 0;
    let complete = this.plugin.tracker.ready;
    const walk = (dir) => {
      for (const child of dir.children) {
        if (child instanceof import_obsidian.TFolder) {
          if (!this.plugin.isExcluded(child)) walk(child);
        } else if (child instanceof import_obsidian.TFile && child.extension === "md" && !this.plugin.isIndexNote(child)) {
          notes++;
          const w = this.plugin.tracker.wordsOf(child.path);
          if (w === void 0) complete = false;
          else words3 += w;
        }
      }
    };
    walk(folder);
    return { folder, words: words3, notes, info: levelFromXp(branchXp(words3, notes)), complete };
  }
  /** Nearest descendant folders that have their own index note. */
  subBranches(folder) {
    const out = [];
    const walk = (dir) => {
      for (const child of dir.children) {
        if (!(child instanceof import_obsidian.TFolder) || this.plugin.isExcluded(child)) continue;
        if (this.plugin.findIndex(child)) out.push(this.stats(child));
        else walk(child);
      }
    };
    walk(folder);
    return out.sort((a, b) => b.info.xp - a.info.xp);
  }
  /** Top-level branches (for the calendar panel). */
  topBranches() {
    return this.subBranches(this.plugin.app.vault.getRoot());
  }
  /** Called once the tracker has counted every note. */
  onReady() {
    for (const folder of this.indexFolders()) this.lastLevels.set(folder.path, this.stats(folder).info.level);
    this.refreshViews();
  }
  /** Called after a note's word count changed. */
  onWordsUpdated(file) {
    if (!this.plugin.tracker.ready || !this.plugin.settings.branchLevels) return;
    for (let dir = file.parent; dir && !dir.isRoot(); dir = dir.parent) {
      const index = this.plugin.findIndex(dir);
      if (!index) continue;
      const level = this.stats(dir).info.level;
      const prev = this.lastLevels.get(dir.path);
      this.lastLevels.set(dir.path, level);
      if (prev !== void 0 && level > prev) {
        new import_obsidian.Notice(`\u2B06 \u0412\u0435\u0442\u043A\u0430 \xAB${dir.name}\xBB \u0434\u043E\u0441\u0442\u0438\u0433\u043B\u0430 ${level}-\u0433\u043E \u0443\u0440\u043E\u0432\u043D\u044F!`, 6e3);
        this.plugin.graphFx.burst(index.path);
      }
    }
    this.scheduleRefresh();
  }
  scheduleRefresh() {
    if (this.updateTimer !== null) window.clearTimeout(this.updateTimer);
    this.updateTimer = window.setTimeout(() => {
      this.updateTimer = null;
      this.refreshViews();
    }, 1200);
  }
  refreshViews() {
    this.cards.forEach((c) => c.update());
    this.plugin.calendarViews().forEach((v) => v.renderBranches());
    this.plugin.profile.scheduleRefresh();
  }
  indexFolders() {
    return this.plugin.app.vault.getAllLoadedFiles().filter((f) => f instanceof import_obsidian.TFolder && !f.isRoot() && !!this.plugin.findIndex(f));
  }
};

// src/daily.ts
var import_obsidian2 = require("obsidian");
function dailyConfig(app, s) {
  let core = {};
  try {
    core = app.internalPlugins?.getPluginById?.("daily-notes")?.instance?.options ?? {};
  } catch {
  }
  return {
    folder: (s.dailyFolder.trim() || core.folder || "").replace(/^\/+|\/+$/g, ""),
    format: s.dailyFormat.trim() || core.format || "YYYY-MM-DD",
    template: s.dailyTemplate.trim() || core.template || ""
  };
}
function dailyPath(app, s, key2) {
  const cfg = dailyConfig(app, s);
  const name = (0, import_obsidian2.moment)(key2, "YYYY-MM-DD").format(cfg.format);
  return (0, import_obsidian2.normalizePath)(cfg.folder ? `${cfg.folder}/${name}.md` : `${name}.md`);
}
function findDaily(app, s, key2) {
  const f = app.vault.getAbstractFileByPath(dailyPath(app, s, key2));
  return f instanceof import_obsidian2.TFile ? f : null;
}
async function ensureFolder(app, path) {
  const parts = path.split("/").slice(0, -1);
  let cur = "";
  for (const part of parts) {
    cur = cur ? `${cur}/${part}` : part;
    if (!(app.vault.getAbstractFileByPath(cur) instanceof import_obsidian2.TFolder)) {
      await app.vault.createFolder(cur).catch(() => void 0);
    }
  }
}
async function readTemplate(app, template) {
  if (!template) return "";
  const file = app.vault.getAbstractFileByPath((0, import_obsidian2.normalizePath)(template)) ?? app.vault.getAbstractFileByPath((0, import_obsidian2.normalizePath)(template + ".md")) ?? app.metadataCache.getFirstLinkpathDest(template, "");
  return file instanceof import_obsidian2.TFile ? app.vault.read(file) : "";
}
async function openDaily(app, s, key2) {
  const file = await ensureDaily(app, s, key2);
  await app.workspace.getLeaf(false).openFile(file);
  return file;
}
async function ensureDaily(app, s, key2) {
  let file = findDaily(app, s, key2);
  if (!file) {
    const cfg = dailyConfig(app, s);
    const path = dailyPath(app, s, key2);
    const date = (0, import_obsidian2.moment)(key2, "YYYY-MM-DD");
    const title = path.split("/").pop().replace(/\.md$/, "");
    const content = (await readTemplate(app, cfg.template)).replace(/\{\{date:([^}]+)\}\}/g, (_, f) => date.format(f.trim())).replace(/\{\{time:([^}]+)\}\}/g, (_, f) => (0, import_obsidian2.moment)().format(f.trim())).replace(/\{\{date\}\}/g, date.format(cfg.format)).replace(/\{\{time\}\}/g, (0, import_obsidian2.moment)().format("HH:mm")).replace(/\{\{title\}\}/g, title);
    await ensureFolder(app, path);
    file = await app.vault.create(path, content);
  }
  return file;
}

// src/tracker.ts
var import_obsidian3 = require("obsidian");
var todayKey = () => (0, import_obsidian3.moment)().format("YYYY-MM-DD");
var WordTracker = class {
  constructor(plugin) {
    this.plugin = plugin;
    this.baselines = /* @__PURE__ */ new Map();
    /** True once every note in the vault has been counted (needed for branch levels). */
    this.ready = false;
  }
  start() {
    const { app } = this.plugin;
    const p = this.plugin;
    p.registerEvent(app.workspace.on("file-open", (f) => f && void this.ensureBaseline(f)));
    p.registerEvent(
      app.vault.on("create", async (f) => {
        await this.ensureBaseline(f);
        if (f instanceof import_obsidian3.TFile) this.plugin.levels.onWordsUpdated(f);
      })
    );
    p.registerEvent(app.vault.on("modify", (f) => void this.onModify(f)));
    p.registerEvent(
      app.vault.on("delete", (f) => {
        this.baselines.delete(f.path);
        this.plugin.levels.scheduleRefresh();
      })
    );
    p.registerEvent(
      app.vault.on("rename", (f, old) => {
        const v = this.baselines.get(old);
        this.baselines.delete(old);
        if (v !== void 0) this.baselines.set(f.path, v);
      })
    );
    app.workspace.iterateAllLeaves((leaf) => {
      if (leaf.view instanceof import_obsidian3.MarkdownView && leaf.view.file) void this.ensureBaseline(leaf.view.file);
    });
    window.setTimeout(() => void this.warmUp(), 1500);
  }
  async warmUp() {
    const files = this.plugin.app.vault.getMarkdownFiles();
    for (let i = 0; i < files.length; i++) {
      await this.ensureBaseline(files[i]);
      if (i % 40 === 39) await new Promise((r) => window.setTimeout(r, 0));
    }
    this.ready = true;
    this.plugin.levels.onReady();
  }
  /** Last known word count of a note, or undefined if not counted yet. */
  wordsOf(path) {
    return this.baselines.get(path);
  }
  /** Today's words on all devices together. */
  today() {
    return this.plugin.wordStats[todayKey()] ?? { added: 0, removed: 0 };
  }
  isMd(f) {
    return f instanceof import_obsidian3.TFile && f.extension === "md";
  }
  async ensureBaseline(f) {
    if (!this.isMd(f) || this.baselines.has(f.path)) return;
    const n = countWords(await this.plugin.app.vault.cachedRead(f));
    if (!this.baselines.has(f.path)) this.baselines.set(f.path, n);
  }
  isOpenInEditor(f) {
    return this.plugin.app.workspace.getLeavesOfType("markdown").some((l) => l.view instanceof import_obsidian3.MarkdownView && l.view.file?.path === f.path);
  }
  async onModify(f) {
    var _a;
    if (!this.isMd(f)) return;
    const n = countWords(await this.plugin.app.vault.read(f));
    const prev = this.baselines.get(f.path);
    this.baselines.set(f.path, n);
    if (n === prev) return;
    this.plugin.levels.onWordsUpdated(f);
    if (prev === void 0 || !this.plugin.settings.wordCountEnabled) return;
    if (this.plugin.sync.isSyncWrite(f.path)) return;
    if (!this.isOpenInEditor(f) || this.plugin.isIndexNote(f)) return;
    const p = this.plugin;
    const key2 = todayKey();
    const day = (_a = p.localStats)[key2] ?? (_a[key2] = { added: 0, removed: 0 });
    const before = this.today().added;
    if (n > prev) day.added += n - prev;
    else day.removed += prev - n;
    p.recombine(false);
    p.onWordsChanged(before, this.today().added);
  }
};

// src/ascii-view.ts
var import_obsidian4 = require("obsidian");

// src/raster.ts
var ASPECT = 1 / 0.6;
var RAMP = " .:-=+*#%@";
function centred(text, col, row, cols) {
  return { text, row, col: Math.max(0, Math.min(cols - text.length, col - Math.floor(text.length / 2))) };
}
var Raster = class {
  constructor(cols, rows, q = 1) {
    this.cols = cols;
    this.rows = rows;
    this.clipBox = null;
    /** Scale and offset applied to every shape (x → ox + x·k). */
    this.k = 1;
    this.ox = 0;
    this.oy = 0;
    this.saved = [];
    this.sx = 2 * q;
    this.sy = 3 * q;
    this.w = cols * this.sx;
    this.h = rows * this.sy;
    this.buf = new Float32Array(this.w * this.h);
  }
  /** World height. */
  get height() {
    return this.rows * ASPECT;
  }
  /** Draws everything after this scaled by k around (px, py), on top of the current transform. */
  scaleAround(k, px, py) {
    const [x, y] = this.pt(px, py);
    this.k *= k;
    this.ox = x - px * this.k;
    this.oy = y - py * this.k;
  }
  /** Remembers the current transform (see pop). */
  push() {
    this.saved.push([this.k, this.ox, this.oy]);
  }
  /** Back to the transform of the last push. */
  pop() {
    const t = this.saved.pop();
    if (t) [this.k, this.ox, this.oy] = t;
  }
  resetTransform() {
    this.k = 1;
    this.ox = 0;
    this.oy = 0;
  }
  pt(x, y) {
    return [this.ox + x * this.k, this.oy + y * this.k];
  }
  /** Restricts drawing to a world rectangle (null = whole canvas). */
  clip(box) {
    this.clipBox = box;
  }
  /** Visits every sample inside the world bbox; `inside(x, y)` decides, `v` is written. */
  fill(x0, y0, x1, y1, v, inside) {
    if (this.clipBox) {
      x0 = Math.max(x0, this.clipBox[0]);
      y0 = Math.max(y0, this.clipBox[1]);
      x1 = Math.min(x1, this.clipBox[2]);
      y1 = Math.min(y1, this.clipBox[3]);
    }
    const i0 = Math.max(0, Math.floor(x0 * this.sx));
    const i1 = Math.min(this.w - 1, Math.ceil(x1 * this.sx));
    const ky = this.sy / ASPECT;
    const j0 = Math.max(0, Math.floor(y0 * ky));
    const j1 = Math.min(this.h - 1, Math.ceil(y1 * ky));
    for (let j = j0; j <= j1; j++) {
      const y = (j + 0.5) / ky;
      if (y < y0 || y > y1) continue;
      for (let i = i0; i <= i1; i++) {
        const x = (i + 0.5) / this.sx;
        if (x < x0 || x > x1) continue;
        if (inside(x, y)) this.buf[j * this.w + i] = v;
      }
    }
  }
  rect(x0, y0, x1, y1, v) {
    [x0, y0] = this.pt(x0, y0);
    [x1, y1] = this.pt(x1, y1);
    this.fill(Math.min(x0, x1), Math.min(y0, y1), Math.max(x0, x1), Math.max(y0, y1), v, () => true);
  }
  /** Rectangle outline of thickness t (inside the box). */
  frame(x0, y0, x1, y1, t, v) {
    this.rect(x0, y0, x1, y0 + t, v);
    this.rect(x0, y1 - t, x1, y1, v);
    this.rect(x0, y0, x0 + t, y1, v);
    this.rect(x1 - t, y0, x1, y1, v);
  }
  ellipse(cx, cy, rx, ry, v) {
    [cx, cy] = this.pt(cx, cy);
    rx *= this.k;
    ry *= this.k;
    this.fill(cx - rx, cy - ry, cx + rx, cy + ry, v, (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1);
  }
  disk(cx, cy, r, v) {
    this.ellipse(cx, cy, r, r, v);
  }
  /** A thick line with round ends. */
  capsule(a, b, r, v) {
    const [ax, ay] = this.pt(a[0], a[1]);
    const [bx, by] = this.pt(b[0], b[1]);
    r *= this.k;
    const dx = bx - ax;
    const dy = by - ay;
    const len2 = dx * dx + dy * dy || 1e-9;
    this.fill(Math.min(ax, bx) - r, Math.min(ay, by) - r, Math.max(ax, bx) + r, Math.max(ay, by) + r, v, (x, y) => {
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / len2));
      const px = ax + t * dx - x;
      const py = ay + t * dy - y;
      return px * px + py * py <= r * r;
    });
  }
  /** A path of capsules. */
  line(points, r, v) {
    for (let i = 1; i < points.length; i++) this.capsule(points[i - 1], points[i], r, v);
  }
  /** Filled polygon (even-odd rule). */
  poly(pts, v) {
    pts = pts.map(([x, y]) => this.pt(x, y));
    const xs = pts.map((p) => p[0]);
    const ys = pts.map((p) => p[1]);
    this.fill(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), v, (x, y) => {
      let inside = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [xi, yi] = pts[i];
        const [xj, yj] = pts[j];
        if (yi > y !== yj > y && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
      }
      return inside;
    });
  }
  /** Per-sample fill over a world box: `f(x, y)` gets pre-transform units and returns a value, or < 0 to keep the sample. */
  shade(x0, y0, x1, y1, f) {
    const [ax, ay] = this.pt(x0, y0);
    const [bx, by] = this.pt(x1, y1);
    const ky = this.sy / ASPECT;
    const i0 = Math.max(0, Math.floor(Math.min(ax, bx) * this.sx));
    const i1 = Math.min(this.w - 1, Math.ceil(Math.max(ax, bx) * this.sx));
    const j0 = Math.max(0, Math.floor(Math.min(ay, by) * ky));
    const j1 = Math.min(this.h - 1, Math.ceil(Math.max(ay, by) * ky));
    for (let j = j0; j <= j1; j++) {
      const y = ((j + 0.5) / ky - this.oy) / this.k;
      for (let i = i0; i <= i1; i++) {
        const v = f(((i + 0.5) / this.sx - this.ox) / this.k, y);
        if (v >= 0) this.buf[j * this.w + i] = v;
      }
    }
  }
  /** Text in a 3×5 pixel font (digits, ":", ".", "%", "R", "I", "P", "Z", "~", "*", "+"); px = pixel size in world units. */
  text(s, x, y, px, v) {
    let cx = x;
    for (const ch of s) {
      const g = GLYPHS[ch];
      if (g) {
        for (let r = 0; r < 5; r++) for (let c = 0; c < 3; c++) if (g[r][c] === "1") this.rect(cx + c * px, y + r * px, cx + (c + 1) * px, y + (r + 1) * px, v);
      }
      cx += 4 * px;
    }
  }
  /** Width of text() output in world units. */
  static textWidth(s, px) {
    return Math.max(0, s.length * 4 - 1) * px;
  }
  /** A copy of the samples, to see later which cells a layer changed. */
  snapshot() {
    return this.buf.slice();
  }
  /** Per cell: did any sample differ between snapshots `a` and `b` (`b` = now when left out)? */
  changed(a, b = this.buf) {
    const out = new Array(this.cols * this.rows).fill(false);
    for (let j = 0; j < this.h; j++) {
      const row = Math.floor(j / this.sy) * this.cols;
      for (let i = 0; i < this.w; i++) {
        const k = j * this.w + i;
        if (a[k] !== b[k]) out[row + Math.floor(i / this.sx)] = true;
      }
    }
    return out;
  }
  /** Per sample: 1 where `a` and `b` (`b` = now when left out) differ. */
  changedSamples(a, b = this.buf) {
    const out = new Uint8Array(this.buf.length);
    for (let k = 0; k < out.length; k++) if (a[k] !== b[k]) out[k] = 1;
    return out;
  }
  /** The characters with `labels` stamped on top. */
  asciiWith(labels) {
    const rows = this.toString().split("\n");
    for (const l of labels) {
      const line2 = rows[l.row];
      if (line2) rows[l.row] = line2.slice(0, l.col) + l.text + line2.slice(l.col + l.text.length);
    }
    return rows.join("\n");
  }
  /** The samples for the pixel-art look. */
  pixelsWith(labels, layer) {
    return { w: this.w, h: this.h, v: this.buf.slice(), layer, labels, cols: this.cols, rows: this.rows };
  }
  toString() {
    const out = [];
    const n = this.sx * this.sy;
    for (let row = 0; row < this.rows; row++) {
      let line2 = "";
      for (let col = 0; col < this.cols; col++) {
        let sum = 0;
        for (let j = 0; j < this.sy; j++) {
          const base = (row * this.sy + j) * this.w + col * this.sx;
          for (let i = 0; i < this.sx; i++) sum += this.buf[base + i];
        }
        const v = sum / n;
        line2 += RAMP[Math.min(RAMP.length - 1, Math.floor(v * RAMP.length))];
      }
      out.push(line2);
    }
    return out.join("\n");
  }
};
var GLYPHS = {
  "0": ["111", "101", "101", "101", "111"],
  "1": ["010", "110", "010", "010", "111"],
  "2": ["111", "001", "111", "100", "111"],
  "3": ["111", "001", "111", "001", "111"],
  "4": ["101", "101", "111", "001", "001"],
  "5": ["111", "100", "111", "001", "111"],
  "6": ["111", "100", "111", "101", "111"],
  "7": ["111", "001", "010", "010", "010"],
  "8": ["111", "101", "111", "101", "111"],
  "9": ["111", "101", "111", "001", "111"],
  ":": ["000", "010", "000", "010", "000"],
  ".": ["000", "000", "000", "000", "010"],
  "%": ["101", "001", "010", "100", "101"],
  R: ["110", "101", "110", "101", "101"],
  I: ["111", "010", "010", "010", "111"],
  P: ["110", "101", "110", "100", "100"],
  Z: ["111", "001", "010", "100", "111"],
  "~": ["000", "000", "011", "110", "000"],
  "*": ["000", "101", "010", "101", "000"],
  "+": ["000", "010", "111", "010", "000"]
};

// src/ascii.ts
var W = 30;
var H = 9;
function progressOf(st) {
  if (st.goal > 0) return Math.max(0, Math.min(1, st.today / st.goal));
  return st.today > 0 ? 1 : 0;
}
function noise(a, b, c) {
  let h = a * 374761393 + b * 668265263 + c * 2147483647 | 0;
  h = (h ^ h >>> 13) * 1274126177;
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}
var Canvas2 = class {
  constructor(w = W, h = H) {
    this.w = w;
    this.h = h;
    this.rows = Array.from({ length: h }, () => Array(w).fill(" "));
  }
  put(x, y, s) {
    if (y < 0 || y >= this.h) return;
    for (let i = 0; i < s.length; i++) {
      const cx = x + i;
      if (cx >= 0 && cx < this.w && s[i] !== "\0") this.rows[y][cx] = s[i];
    }
  }
  /** Centred text on a row. */
  center(y, s, dx = 0) {
    this.put(Math.floor((this.w - s.length) / 2) + dx, y, s);
  }
  toString() {
    return this.rows.map((r) => r.join("")).join("\n");
  }
};
function autoScene(st) {
  if (st.streak >= 3 && progressOf(st) >= 1) return "fire";
  if (st.today === 0 && st.streak === 0) return "plant";
  return "owl";
}
function sceneFrame(kind, st, tick) {
  if (kind === "plant") return plant(st, tick);
  if (kind === "fire") return fire(st, tick);
  return owl(st, tick);
}
var OWL_COLS = 72;
var OWL_ROWS = 30;
function owlMood(st) {
  if (st.typing) return "watch";
  if (progressOf(st) >= 1 && st.today > 0) return "happy";
  const night = st.hour >= 23 || st.hour < 6;
  if (st.today === 0 && (st.idleDays >= 2 || night)) return "sleep";
  return "wait";
}
function owlFrame(st, t, fw = -1) {
  const { r, labels } = owlScene(st, t, fw);
  return r.asciiWith(labels);
}
function owlPixels(st, t, fw = -1, q = 1) {
  const { r, labels } = owlScene(st, t, fw, q);
  return r.pixelsWith(labels);
}
function owlScene(st, t, fw, q = 1) {
  const r = new Raster(OWL_COLS, OWL_ROWS, q);
  r.scaleAround(OWL_COLS / 64, 0, 0);
  const p = progressOf(st);
  const mood = fw >= 0 ? "happy" : owlMood(st);
  const HH3 = OWL_ROWS * 64 * ASPECT / OWL_COLS;
  const stars2 = Math.min(16, 4 + st.streak * 2);
  for (let i = 0; i < stars2; i++) {
    const x = 2 + noise(i, 3, 11) * 60;
    const y = 1.5 + noise(i, 5, 13) * 20;
    if (x > 46 && y < 15) continue;
    if (x > 11 && x < 40 && y > 1) continue;
    const tw = noise(i, Math.floor(t / 3), 17);
    if (tw < 0.12) continue;
    r.disk(x, y, tw > 0.85 ? 0.55 : 0.35, tw > 0.85 ? 0.95 : 0.6);
  }
  if (st.streak >= 3) {
    const k = t % 48;
    if (k < 5) r.line([[6 + k * 5, 3 + k * 1.2], [3 + k * 5, 2 + k * 1.2]], 0.3, 0.8);
  }
  const mx = 54;
  const my = 7.5;
  const mr = 5.2;
  r.disk(mx, my, mr, p >= 1 ? 0.7 : 0.55);
  const off = 1.3 + Math.min(1, p) * (2 * mr - 1.3);
  if (off < 2 * mr) r.disk(mx - off, my - 0.3, mr * 1.02, 0);
  if (p >= 0.6) {
    r.disk(mx + 1.6, my - 1.5, 0.9, 0.85);
    r.disk(mx - 1.2, my + 1.8, 0.7, 0.85);
  }
  if (fw >= 0) {
    for (const [bx, by, at] of [[10, 9, 0], [44, 18, 4], [36, 5, 8]]) {
      const k = fw - at;
      if (k < 0 || k > 7) continue;
      const rad2 = 1 + k * 1.1;
      const v = k < 4 ? 1 : 0.55;
      for (let a = 0; a < 10; a++) {
        const ang = a / 10 * Math.PI * 2 + at;
        r.capsule([bx + Math.cos(ang) * rad2 * 0.55, by + Math.sin(ang) * rad2 * 0.55], [bx + Math.cos(ang) * rad2, by + Math.sin(ang) * rad2], 0.28, v);
      }
    }
  }
  r.poly([[-1, HH3 + 1], [-1, 41.5], [7, 40], [14, 41.2], [24, 40.4], [36, 42], [48, 40.6], [58, 41.6], [65, 40.2], [65, HH3 + 1]], 0.14);
  r.rect(5.6, 31, 9.4, 41, 0.32);
  r.poly([[5, 31.3], [7.5, 25.8], [10, 31.3]], 0.34);
  r.rect(4.8, 30.8, 10.2, 31.8, 0.4);
  if (st.today > 0) r.rect(7, 33.5, 8, 35.2, 0.95);
  const sway = Math.sin(t / 3) * 0.6;
  r.line([[-2, 34.5], [12, 33.2], [30, 32.2], [46, 30.4]], 1.5, 0.74);
  r.line([[-2, 33.6], [12, 32.3], [30, 31.3], [45, 29.6]], 0.35, 0.5);
  r.line([[38, 31.2], [46, 27.5], [50 + sway * 0.3, 25.2]], 0.6, 0.7);
  r.line([[16, 33], [12, 37.5], [10 + sway * 0.3, 39.5]], 0.5, 0.7);
  for (const [lx, ly, rot2] of [[50.5, 24.6, -0.4], [48, 26, 0.6], [9.6, 40.2, 0.3], [12.6, 38.8, -0.5], [42, 30.2, 0.8]]) {
    const dx = Math.cos(rot2) * 1.6 + sway * 0.4;
    const dy = Math.sin(rot2) * 0.9;
    r.capsule([lx - dx, ly - dy], [lx + dx, ly + dy], 0.75, 0.46);
  }
  const sx = 47.5 + sway * 0.25;
  const sy = 29.2;
  r.line([[46.4, 27.6], [sx + 2, sy - 0.3]], 0.13, 0.65);
  r.line([[46.4, 27.6], [sx + 12, sy - 0.3]], 0.13, 0.65);
  r.rect(sx, sy, sx + 14, sy + 8.6, 0.26);
  r.capsule([sx - 0.8, sy], [sx + 14.8, sy], 0.6, 0.7);
  r.capsule([sx - 0.8, sy + 8.6], [sx + 14.8, sy + 8.6], 0.6, 0.7);
  const scrollCol = Math.round((sx + 7) * OWL_COLS / 64);
  const scrollRow = Math.round((sy + 4.3) * OWL_COLS / 64 / ASPECT);
  const cx = 25;
  r.scaleAround(1.2, cx, 32);
  const look = mood === "watch" ? Math.sin(t * 1.3) * 0.9 : mood === "wait" ? [0, -0.8, 0, 0.8][Math.floor(t / 14) % 4] : 0;
  const hx = cx + look * 0.5;
  r.poly([[cx - 2.2, 32], [cx + 2.2, 32], [cx + 1.4, 37.5], [cx - 1.4, 37.5]], 0.82);
  r.line([[cx - 0.7, 33], [cx - 0.5, 37]], 0.18, 0.45);
  r.line([[cx + 0.7, 33], [cx + 0.5, 37]], 0.18, 0.45);
  r.ellipse(cx, 24.5, 7.4, 8.6, 0.86);
  const wingUp = mood === "happy" ? t % 4 < 2 ? -1.2 : 0 : 0;
  for (const side of [-1, 1]) {
    const wx = cx + side * 6.2;
    r.ellipse(wx, 25.5 + wingUp, 2.9, 6.8, 1);
    for (let k = 0; k < 4; k++) r.capsule([wx - side * 1.4, 21.5 + k * 2.4 + wingUp], [wx + side * 0.6, 23 + k * 2.4 + wingUp], 0.18, 0.58);
  }
  r.ellipse(cx, 26.3, 4.7, 5.9, 0.38);
  for (let row = 0; row < 4; row++) {
    const y = 22.6 + row * 2.3;
    const n = row === 0 || row === 3 ? 2 : 3;
    for (let k = 0; k < n; k++) {
      const x = cx + (k - (n - 1) / 2) * 2.4;
      r.line([[x - 0.8, y], [x, y + 0.8], [x + 0.8, y]], 0.17, 0.78);
    }
  }
  r.ellipse(hx, 14.6, 7.6, 6.3, 0.86);
  const tuft = mood === "sleep" ? 2.6 : mood === "watch" ? 5.6 : 4.6;
  r.poly([[hx - 6.4, 11.2], [hx - 7.3, 11.2 - tuft], [hx - 3.3, 9.4]], 0.97);
  r.poly([[hx + 6.4, 11.2], [hx + 7.3, 11.2 - tuft], [hx + 3.3, 9.4]], 0.97);
  for (const side of [-1, 1]) r.disk(hx + side * 3.3, 14.7, 3.4, 0.28);
  r.line([[hx - 0.5, 11.6], [hx, 13], [hx + 0.5, 11.6]], 0.25, 0.8);
  const blink = mood !== "sleep" && mood !== "happy" && (t % 23 === 0 || mood === "watch" && t % 31 === 5);
  for (const side of [-1, 1]) {
    const ex = hx + side * 3.3;
    const ey = 14.7;
    if (mood === "sleep" || blink) {
      r.line([[ex - 2, ey + 0.2], [ex, ey + 0.9], [ex + 2, ey + 0.2]], 0.32, 1);
    } else if (mood === "happy") {
      r.line([[ex - 1.9, ey + 0.8], [ex, ey - 0.9], [ex + 1.9, ey + 0.8]], 0.36, 1);
    } else {
      const er = mood === "watch" ? 2.4 : 2.1;
      r.disk(ex, ey, er, 0);
      const pr = mood === "watch" ? 1.3 : 1.05;
      r.disk(ex + look * (er - pr) * 0.9, ey + 0.15, pr, 1);
    }
  }
  r.poly([[hx - 1.1, 16.4], [hx + 1.1, 16.4], [hx, 19.2]], 0.3);
  for (const side of [-1, 1]) {
    const fx = cx + side * 2.6;
    for (let k = -1; k <= 1; k++) r.capsule([fx + k * 0.8, 31.2], [fx + k * 1.1, 32.6], 0.22, 1);
  }
  if (mood === "sleep") {
    for (let k = 0; k < 3; k++) {
      const ph = (t + k * 5) % 15;
      if (ph > 12) continue;
      const pz = 0.5 + ph * 0.035;
      r.text("Z", hx + 7 + ph * 0.45, 9 - ph * 0.55, pz, ph < 9 ? 0.95 : 0.55);
    }
  }
  return { r, labels: [centred(` ${Math.round(Math.min(1, p) * 100)}% `, scrollCol, scrollRow, OWL_COLS)] };
}
function owl(st, t) {
  return owlFrame(st, t);
}
function plant(st, t) {
  const c = new Canvas2();
  const p = progressOf(st);
  const stage = st.today === 0 ? 0 : Math.max(1, Math.min(5, Math.ceil(p * 5)));
  const cx = 14;
  c.put(cx - 5, 7, stage === 0 ? "[____.____]" : "[_________]");
  c.put(cx - 4, 8, "\\_______/");
  if (stage === 0) {
    const y = 1 + t % 6;
    if (y < 7) c.put(cx, y, y === 6 ? "." : "'");
    return c.toString();
  }
  const sway = t % 4 < 2 ? 0 : 1;
  for (let k = 0; k < stage; k++) {
    const y = 6 - k;
    c.put(cx, y, "|");
    if (k > 0) {
      const left = k % 2 === 1;
      const leaf = left ? sway ? "\\_" : "(_" : sway ? "_)" : "_/";
      c.put(left ? cx - 2 : cx + 1, y, leaf);
    }
  }
  const top = 6 - stage;
  if (stage >= 5) {
    const petals = t % 4 < 2 ? ["\\ | /", "-(@)-", "/ | \\"] : [" .|. ", "-{@}-", " '|' "];
    c.put(cx - 2, top - 1, petals[0]);
    c.put(cx - 2, top, petals[1]);
    c.put(cx - 2, top + 1, petals[2]);
    for (let x = 0; x < W; x++) {
      const n = noise(x, Math.floor(t / 2), 3);
      if (n > 0.9) c.put(x, n > 0.95 ? 0 : 2, n > 0.95 ? "*" : ".");
    }
  } else {
    c.put(cx, top, "o");
  }
  return c.toString();
}
function fire(st, t) {
  const c = new Canvas2();
  const cx = 14;
  c.put(cx - 5, 7, "==\\\\=-=//==");
  c.put(cx - 5, 8, "==//=-=\\\\==");
  const lit2 = st.today > 0 || st.streak > 0;
  if (!lit2) {
    for (let k = 0; k < 4; k++) {
      const y = 6 - k;
      const x = cx + Math.round(Math.sin((t + k * 2) / 2) * 1.5);
      if ((t + k) % 5 !== 0) c.put(x, y, k % 2 ? ")" : "(");
    }
    return c.toString();
  }
  const rows = Math.min(6, 1 + Math.ceil(Math.min(st.streak, 15) / 3) + (st.today > 0 ? 1 : 0));
  const core = ["(", ")", "(", ")", "^", "*", "{", "}"];
  const tips = ["'", "^", ".", "`", ",", "*"];
  for (let r = 0; r < rows; r++) {
    const y = 6 - r;
    const half = Math.max(1, Math.round((rows - r) * 1.3));
    for (let dx = -half; dx <= half; dx++) {
      const n = noise(dx + 50, r, t);
      const edge = Math.abs(dx) / (half + 0.5);
      if (n < edge * 0.75) continue;
      const set = r >= rows - 2 ? tips : core;
      const ch = r === 0 ? dx < 0 ? "(" : dx > 0 ? ")" : "|" : set[Math.floor(noise(dx, r, t + 99) * set.length)];
      c.put(cx + dx, y, ch);
    }
  }
  for (let k = 0; k < 3; k++) {
    const ph = (t + k * 4) % 8;
    const y = 6 - rows - Math.floor(ph / 2);
    if (y >= 0) c.put(cx - 3 + k * 3 + ph % 2, y, ".");
  }
  return c.toString();
}
var FIREWORK_FRAMES = 16;
function fireworkFrame(t, label) {
  const c = new Canvas2();
  const bursts = [
    { x: 7, y: 3, at: 0 },
    { x: 21, y: 2, at: 4 },
    { x: 14, y: 4, at: 8 }
  ];
  for (const b of bursts) {
    const k = t - b.at;
    if (k < 0) continue;
    if (k < 3) {
      c.put(b.x, H - 1 - Math.round((k + 1) / 3 * (H - 1 - b.y)), k === 2 ? "*" : "|");
      continue;
    }
    const r = k - 3;
    if (r > 5) continue;
    const ch = r < 2 ? "*" : r < 4 ? "+" : ".";
    for (let a = 0; a < 8; a++) {
      const ang = a / 8 * Math.PI * 2;
      c.put(b.x + Math.round(Math.cos(ang) * (r + 1) * 1.8), b.y + Math.round(Math.sin(ang) * (r + 1) * 0.8), ch);
    }
  }
  const text = label ?? "\u0446\u0435\u043B\u044C \u0432\u044B\u043F\u043E\u043B\u043D\u0435\u043D\u0430";
  if (t >= 6) c.center(H - 1, t % 2 ? text.toUpperCase() : text.toLowerCase());
  return c.toString();
}
var WORDS2 = ["\u0441\u043B\u043E\u0432\u043E", "\u0441\u043B\u043E\u0432\u0430", "\u0441\u043B\u043E\u0432"];
var DAYS = ["\u0434\u0435\u043D\u044C", "\u0434\u043D\u044F", "\u0434\u043D\u0435\u0439"];
function motivation(st, seed = 0) {
  const p = progressOf(st);
  const rem = Math.max(0, st.goal - st.today);
  const w = (n) => `${n.toLocaleString("ru-RU")} ${pluralRu(n, WORDS2)}`;
  const pick = (list) => list[Math.abs(seed) % list.length];
  if (st.today === 0) {
    if (st.streak > 0) {
      return pick([
        `\u0421\u0435\u0440\u0438\u044F ${st.streak} ${pluralRu(st.streak, DAYS)} \u0441\u0433\u043E\u0440\u0438\u0442 \u0432 \u043F\u043E\u043B\u043D\u043E\u0447\u044C \u2014 \u0445\u0432\u0430\u0442\u0438\u0442 \u043F\u0430\u0440\u044B \u0441\u0442\u0440\u043E\u043A!`,
        `\u041D\u0435 \u0434\u0430\u0439 \u043A\u043E\u0441\u0442\u0440\u0443 \u043F\u043E\u0433\u0430\u0441\u043D\u0443\u0442\u044C: ${st.streak} ${pluralRu(st.streak, DAYS)} \u043F\u043E\u0434\u0440\u044F\u0434 \u043F\u043E\u0437\u0430\u0434\u0438.`
      ]);
    }
    if (st.idleDays >= 3 && Number.isFinite(st.idleDays)) {
      return pick([`${st.idleDays} ${pluralRu(st.idleDays, DAYS)} \u0442\u0438\u0448\u0438\u043D\u044B. \u0421\u043E\u0432\u0430 \u0441\u043A\u0443\u0447\u0430\u0435\u0442 \u2014 \u043D\u0430\u043F\u0438\u0448\u0438 \u0445\u043E\u0442\u044C \u0441\u0442\u0440\u043E\u0447\u043A\u0443.`, "\u0414\u0430\u0432\u043D\u043E \u043D\u0435 \u0432\u0438\u0434\u0435\u043B\u0438\u0441\u044C. \u041E\u0434\u043D\u043E \u043F\u0440\u0435\u0434\u043B\u043E\u0436\u0435\u043D\u0438\u0435 \u2014 \u0438 \u0442\u044B \u0441\u043D\u043E\u0432\u0430 \u0432 \u0434\u0435\u043B\u0435."]);
    }
    if (st.hour >= 5 && st.hour < 12) return pick(["\u0423\u0442\u0440\u043E \u2014 \u043B\u0443\u0447\u0448\u0435\u0435 \u0432\u0440\u0435\u043C\u044F \u0434\u043B\u044F \u043F\u0435\u0440\u0432\u043E\u0439 \u0441\u0442\u0440\u043E\u0447\u043A\u0438.", "\u041A\u043E\u0444\u0435 \u0435\u0441\u0442\u044C? \u0422\u043E\u0433\u0434\u0430 \u043F\u0430\u0440\u0430 \u0430\u0431\u0437\u0430\u0446\u0435\u0432."]);
    if (st.hour >= 21 || st.hour < 5) return pick(["\u041F\u0430\u0440\u0430 \u043F\u0440\u0435\u0434\u043B\u043E\u0436\u0435\u043D\u0438\u0439 \u043F\u0435\u0440\u0435\u0434 \u0441\u043D\u043E\u043C?", "\u0417\u0430\u043F\u0438\u0448\u0438, \u0447\u0442\u043E \u0431\u044B\u043B\u043E \u0441\u0435\u0433\u043E\u0434\u043D\u044F, \u2014 \u0437\u0430\u0432\u0442\u0440\u0430 \u0441\u043A\u0430\u0436\u0435\u0448\u044C \u0441\u043F\u0430\u0441\u0438\u0431\u043E."]);
    return pick(["\u0427\u0438\u0441\u0442\u044B\u0439 \u043B\u0438\u0441\u0442 \u0436\u0434\u0451\u0442. \u041D\u0430\u0447\u043D\u0438 \u0441 \u043E\u0434\u043D\u043E\u0433\u043E \u043F\u0440\u0435\u0434\u043B\u043E\u0436\u0435\u043D\u0438\u044F.", "\u041F\u0435\u0440\u0432\u043E\u0435 \u0441\u043B\u043E\u0432\u043E \u2014 \u0441\u0430\u043C\u043E\u0435 \u0442\u0440\u0443\u0434\u043D\u043E\u0435. \u0414\u0430\u043B\u044C\u0448\u0435 \u043B\u0435\u0433\u0447\u0435.", "\u041F\u044F\u0442\u044C \u043C\u0438\u043D\u0443\u0442 \u043F\u0438\u0441\u044C\u043C\u0430 \u2014 \u0438 \u0434\u0435\u043D\u044C \u0443\u0436\u0435 \u043D\u0435 \u043F\u0443\u0441\u0442\u043E\u0439."]);
  }
  if (st.goal <= 0) return pick([`${w(st.today)} \u0441\u0435\u0433\u043E\u0434\u043D\u044F. \u041F\u0440\u043E\u0434\u043E\u043B\u0436\u0430\u0439!`, `\u0423\u0436\u0435 ${w(st.today)} \u2014 \u0442\u0430\u043A \u0434\u0435\u0440\u0436\u0430\u0442\u044C.`]);
  if (p >= 1) {
    if (st.today >= st.goal * 2) return pick(["\u0414\u0432\u043E\u0439\u043D\u0430\u044F \u043D\u043E\u0440\u043C\u0430! \u042D\u0442\u043E \u0443\u0436\u0435 \u043B\u0435\u0433\u0435\u043D\u0434\u0430.", `${w(st.today)} \u2014 \u0432\u0434\u0432\u043E\u0435 \u0431\u043E\u043B\u044C\u0448\u0435 \u0446\u0435\u043B\u0438!`]);
    return pick(["\u0426\u0435\u043B\u044C \u0432\u044B\u043F\u043E\u043B\u043D\u0435\u043D\u0430! \u0412\u0441\u0451, \u0447\u0442\u043E \u0441\u0432\u0435\u0440\u0445\u0443, \u2014 \u0431\u043E\u043D\u0443\u0441.", `\u0415\u0441\u0442\u044C ${w(st.today)}! \u0421\u0435\u0440\u0438\u044F \u043F\u0440\u043E\u0434\u043E\u043B\u0436\u0430\u0435\u0442\u0441\u044F.`, "\u041D\u043E\u0440\u043C\u0430 \u0432\u0437\u044F\u0442\u0430. \u041C\u043E\u0436\u0435\u0442, \u0435\u0449\u0451 \u0430\u0431\u0437\u0430\u0446 \u043D\u0430 \u0440\u0430\u0434\u043E\u0441\u0442\u044F\u0445?"]);
  }
  if (p >= 0.5) return pick([`\u0411\u043E\u043B\u044C\u0448\u0435 \u043F\u043E\u043B\u043E\u0432\u0438\u043D\u044B! \u0415\u0449\u0451 ${w(rem)} \u2014 \u0438 \u0446\u0435\u043B\u044C.`, `\u0424\u0438\u043D\u0438\u0448\u043D\u0430\u044F \u043F\u0440\u044F\u043C\u0430\u044F: \u043E\u0441\u0442\u0430\u043B\u043E\u0441\u044C ${w(rem)}.`]);
  return pick([`\u0420\u0430\u0437\u0433\u043E\u043D \u043F\u043E\u0448\u0451\u043B! \u041E\u0441\u0442\u0430\u043B\u043E\u0441\u044C ${w(rem)}.`, `\u0425\u043E\u0440\u043E\u0448\u0435\u0435 \u043D\u0430\u0447\u0430\u043B\u043E. \u0414\u043E \u0446\u0435\u043B\u0438 ${w(rem)}.`, `\u041F\u0438\u0448\u0438 \u0434\u0430\u043B\u044C\u0448\u0435 \u2014 \u0435\u0449\u0451 ${w(rem)}.`]);
}
function owlMotivation(st, seed = 0) {
  const p = progressOf(st);
  const rem = Math.max(0, st.goal - st.today);
  const w = (n) => `${n.toLocaleString("ru-RU")} ${pluralRu(n, WORDS2)}`;
  const d = (n) => `${n} ${pluralRu(n, DAYS)}`;
  const pick = (list) => list[Math.abs(seed) % list.length];
  if (st.today === 0) {
    if (st.streak > 0) {
      return pick([
        `\u0421\u0435\u0440\u0438\u044F ${d(st.streak)} \u0441\u0433\u043E\u0440\u0438\u0442 \u0432 \u043F\u043E\u043B\u043D\u043E\u0447\u044C, \u043A\u0430\u043A \u0441\u0432\u0438\u0442\u043E\u043A \u0432 \u043E\u0433\u043D\u0435 \u0418\u043D\u043D\u043E\u0441\u0430. \u0425\u0432\u0430\u0442\u0438\u0442 \u043F\u0430\u0440\u044B \u0441\u0442\u0440\u043E\u043A.`,
        `\u0421\u043E\u0432\u0430 \u0436\u0434\u0451\u0442 \u043D\u0430 \u0432\u0435\u0442\u043A\u0435. ${d(st.streak)} \u043F\u043E\u0434\u0440\u044F\u0434 \u043F\u043E\u0437\u0430\u0434\u0438 \u2014 \u043D\u0435 \u043E\u0442\u0434\u0430\u0432\u0430\u0439 \u0438\u0445 \u0411\u0435\u043B\u0438\u0430\u0440\u0443.`,
        `\u041A\u0441\u0430\u0440\u0434\u0430\u0441 \u043D\u0435 \u043F\u0440\u043E\u043F\u0443\u0441\u043A\u0430\u043B \u043D\u0438 \u0434\u043D\u044F \u0437\u0430\u043F\u0438\u0441\u0435\u0439. \u0422\u0432\u043E\u044F \u0441\u0435\u0440\u0438\u044F: ${d(st.streak)}.`
      ]);
    }
    if (st.idleDays >= 3 && Number.isFinite(st.idleDays)) {
      return pick([
        `${d(st.idleDays)} \u0442\u0438\u0448\u0438\u043D\u044B. \u0414\u0430\u0436\u0435 \u0421\u043F\u044F\u0449\u0438\u0439 \u0432\u0438\u0434\u0438\u0442 \u0431\u043E\u043B\u044C\u0448\u0435 \u0441\u043D\u043E\u0432, \u0447\u0435\u043C \u0442\u044B \u043F\u0438\u0448\u0435\u0448\u044C.`,
        `\u0421\u043E\u0432\u0430 \u0434\u0440\u0435\u043C\u043B\u0435\u0442 \u043D\u0430\u0434 \u043F\u0443\u0441\u0442\u044B\u043C \u0441\u0432\u0438\u0442\u043A\u043E\u043C \u0443\u0436\u0435 ${d(st.idleDays)}. \u0420\u0430\u0437\u0431\u0443\u0434\u0438 \u0435\u0451 \u0441\u0442\u0440\u043E\u0447\u043A\u043E\u0439.`,
        "\u0412 \u0431\u0438\u0431\u043B\u0438\u043E\u0442\u0435\u043A\u0435 \u043C\u043E\u043D\u0430\u0441\u0442\u044B\u0440\u044F \u043F\u044B\u043B\u044F\u0442\u0441\u044F \u043F\u0443\u0441\u0442\u044B\u0435 \u0441\u0442\u0440\u0430\u043D\u0438\u0446\u044B. \u041D\u0430\u0447\u043D\u0438 \u0441 \u043E\u0434\u043D\u043E\u0433\u043E \u043F\u0440\u0435\u0434\u043B\u043E\u0436\u0435\u043D\u0438\u044F."
      ]);
    }
    if (st.hour >= 5 && st.hour < 12) return pick(["\u0423\u0442\u0440\u043E \u043D\u0430\u0434 \u0425\u043E\u0440\u0438\u043D\u0438\u0441\u043E\u043C \u2014 \u043B\u0443\u0447\u0448\u0435\u0435 \u0432\u0440\u0435\u043C\u044F \u0434\u043B\u044F \u043F\u0435\u0440\u0432\u043E\u0439 \u0441\u0442\u0440\u043E\u0447\u043A\u0438.", "\u041C\u0430\u0433\u0438 \u041E\u0433\u043D\u044F \u0432\u0441\u0442\u0430\u044E\u0442 \u0441 \u0440\u0430\u0441\u0441\u0432\u0435\u0442\u043E\u043C \u0438 \u0441\u0440\u0430\u0437\u0443 \u0437\u0430 \u043F\u0435\u0440\u043E. \u0410 \u0442\u044B?"]);
    if (st.hour >= 21 || st.hour < 5) return pick(["\u041D\u043E\u0447\u044C \u0432 \u0414\u043E\u043B\u0438\u043D\u0435 \u0420\u0443\u0434\u043D\u0438\u043A\u043E\u0432. \u0417\u0430\u043F\u0438\u0448\u0438, \u0447\u0442\u043E \u0431\u044B\u043B\u043E, \u043F\u043E\u043A\u0430 \u043D\u0435 \u0437\u0430\u0431\u044B\u043B.", "\u0421\u043E\u0432\u0430 \u043D\u0435 \u0441\u043F\u0438\u0442 \u2014 \u0438 \u0436\u0434\u0451\u0442 \u0442\u0432\u043E\u0438\u0445 \u0441\u0442\u0440\u043E\u043A \u0434\u043E \u0440\u0430\u0441\u0441\u0432\u0435\u0442\u0430."]);
    return pick([
      "\u0427\u0438\u0441\u0442\u044B\u0439 \u0441\u0432\u0438\u0442\u043E\u043A \u0436\u0434\u0451\u0442. \u0414\u0430\u0436\u0435 \u041C\u0438\u043B\u044C\u0442\u0435\u043D \u0441 \u0447\u0435\u0433\u043E-\u0442\u043E \u043D\u0430\u0447\u0438\u043D\u0430\u043B.",
      "\u0421\u0432\u0438\u0442\u043E\u043A \u0441\u0430\u043C \u0441\u0435\u0431\u044F \u043D\u0435 \u043D\u0430\u043F\u0438\u0448\u0435\u0442 \u2014 \u0411\u0435\u043B\u0438\u0430\u0440 \u0442\u043E\u043B\u044C\u043A\u043E \u044D\u0442\u043E\u0433\u043E \u0438 \u0436\u0434\u0451\u0442.",
      "\u0420\u0443\u043D\u0430 \u0431\u0435\u0437 \u0437\u0430\u043A\u043B\u0438\u043D\u0430\u043D\u0438\u044F \u2014 \u043F\u0440\u043E\u0441\u0442\u043E \u043A\u0430\u043C\u0435\u043D\u044C. \u041D\u0430\u043F\u0438\u0448\u0438 \u043F\u0435\u0440\u0432\u043E\u0435 \u0441\u043B\u043E\u0432\u043E."
    ]);
  }
  if (st.goal <= 0) return pick([`${w(st.today)} \u0441\u0435\u0433\u043E\u0434\u043D\u044F. \u0425\u0440\u043E\u043D\u0438\u043A\u0438 \u041C\u0438\u0440\u0442\u0430\u043D\u044B \u043F\u043E\u043F\u043E\u043B\u043D\u044F\u044E\u0442\u0441\u044F.`, `\u0423\u0436\u0435 ${w(st.today)} \u2014 \u0441\u043E\u0432\u0430 \u043E\u0434\u043E\u0431\u0440\u0438\u0442\u0435\u043B\u044C\u043D\u043E \u0443\u0445\u0430\u0435\u0442.`]);
  if (p >= 1) {
    if (st.today >= st.goal * 2) return pick(["\u0414\u0432\u043E\u0439\u043D\u0430\u044F \u043D\u043E\u0440\u043C\u0430! \u041A\u0441\u0430\u0440\u0434\u0430\u0441 \u043F\u043E\u0437\u0430\u0432\u0438\u0434\u043E\u0432\u0430\u043B \u0431\u044B \u0442\u0430\u043A\u043E\u0439 \u0440\u0443\u043A\u043E\u043F\u0438\u0441\u0438.", `${w(st.today)} \u2014 \u0432\u0434\u0432\u043E\u0435 \u0431\u043E\u043B\u044C\u0448\u0435 \u0446\u0435\u043B\u0438. \u042D\u0442\u043E \u0443\u0436\u0435 \u043B\u0435\u0442\u043E\u043F\u0438\u0441\u044C.`]);
    return pick([
      "\u0421\u0432\u0438\u0442\u043E\u043A \u0434\u043E\u043F\u0438\u0441\u0430\u043D. \u0418\u043D\u043D\u043E\u0441 \u0434\u043E\u0432\u043E\u043B\u0435\u043D, \u0441\u043E\u0432\u0430 \u0441\u043F\u043E\u043A\u043E\u0439\u043D\u0430.",
      `\u0415\u0441\u0442\u044C ${w(st.today)}! \u0421\u0435\u0440\u0438\u044F \u0434\u0435\u0440\u0436\u0438\u0442\u0441\u044F \u2014 \u0411\u0435\u043B\u0438\u0430\u0440 \u0432 \u044F\u0440\u043E\u0441\u0442\u0438.`,
      "\u041D\u043E\u0440\u043C\u0430 \u0432\u0437\u044F\u0442\u0430. \u0412 \u043C\u043E\u043D\u0430\u0441\u0442\u044B\u0440\u0435 \u0442\u0430\u043A\u043E\u0435 \u043F\u0435\u0440\u0435\u043F\u0438\u0441\u0430\u043B\u0438 \u0431\u044B \u0432 \u043B\u0435\u0442\u043E\u043F\u0438\u0441\u0438."
    ]);
  }
  if (p >= 0.5) return pick([`\u0411\u043E\u043B\u044C\u0448\u0435 \u043F\u043E\u043B\u043E\u0432\u0438\u043D\u044B! \u0415\u0449\u0451 ${w(rem)} \u2014 \u0438 \u0441\u0432\u0438\u0442\u043E\u043A \u0433\u043E\u0442\u043E\u0432.`, `\u0424\u0438\u043D\u0438\u0448\u043D\u0430\u044F \u043F\u0440\u044F\u043C\u0430\u044F, \u043A\u0430\u043A \u0443 \u0432\u043E\u0440\u043E\u0442 \u0421\u0442\u0430\u0440\u043E\u0433\u043E \u043B\u0430\u0433\u0435\u0440\u044F: \u0435\u0449\u0451 ${w(rem)}.`]);
  return pick([`\u0420\u0443\u043D\u0430 \u0437\u0430\u0440\u044F\u0436\u0430\u0435\u0442\u0441\u044F. \u041E\u0441\u0442\u0430\u043B\u043E\u0441\u044C ${w(rem)}.`, `\u0425\u043E\u0440\u043E\u0448\u0435\u0435 \u043D\u0430\u0447\u0430\u043B\u043E, \u043F\u043E\u0441\u043B\u0443\u0448\u043D\u0438\u043A. \u0414\u043E \u0446\u0435\u043B\u0438 ${w(rem)}.`, `\u041F\u0438\u0448\u0438 \u0434\u0430\u043B\u044C\u0448\u0435 \u2014 \u0441\u043E\u0432\u0430 \u0441\u043B\u0435\u0434\u0438\u0442. \u0415\u0449\u0451 ${w(rem)}.`]);
}

// src/shade3d.ts
var LEN = Math.hypot(-0.42, -0.5, 0.76);
var L = [-0.42 / LEN, -0.5 / LEN, 0.76 / LEN];
var HL = Math.hypot(L[0], L[1], L[2] + 1);
var H2 = [L[0] / HL, L[1] / HL, (L[2] + 1) / HL];
function band(v) {
  v = Math.max(0, Math.min(1, v));
  return Math.round(v * 5) / 5 - 0.02;
}
function lit(nx, ny, nz, m) {
  const d = Math.max(0, nx * L[0] + ny * L[1] + nz * L[2]);
  const amb = m.amb ?? 0.4;
  let v = m.v * (amb + (1 - amb) * d);
  if (m.spec) v += Math.pow(Math.max(0, nx * H2[0] + ny * H2[1] + nz * H2[2]), 18) * m.spec;
  return band(v);
}
function ball(r, cx, cy, rx, ry, m, ang = 0, grow = 0) {
  rx += grow;
  ry += grow;
  const R = Math.max(rx, ry);
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  const rim = m.rim ? m.rim / Math.min(rx, ry) : 0;
  r.shade(cx - R, cy - R, cx + R, cy + R, (x, y) => {
    const dx = x - cx;
    const dy = y - cy;
    const u = (dx * c + dy * s) / rx;
    const w = (-dx * s + dy * c) / ry;
    const q = u * u + w * w;
    if (q > 1) return -1;
    if (grow) return 0;
    if (rim && Math.sqrt(q) > 1 - rim) return 0.03;
    const nz = Math.sqrt(1 - q);
    const ax = u / rx;
    const ay = w / ry;
    let nx = ax * c - ay * s;
    let ny = ax * s + ay * c;
    const nzz = nz / Math.min(rx, ry);
    const n = Math.hypot(nx, ny, nzz) || 1;
    nx /= n;
    ny /= n;
    return lit(nx, ny, nzz / n, m);
  });
}
function tube2(r, a, b, ra, rb, m, grow = 0) {
  ra += grow;
  rb += grow;
  const R = Math.max(ra, rb);
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len2 = dx * dx + dy * dy || 1e-9;
  const rimK = m.rim ?? 0;
  r.shade(Math.min(a[0], b[0]) - R, Math.min(a[1], b[1]) - R, Math.max(a[0], b[0]) + R, Math.max(a[1], b[1]) + R, (x, y) => {
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / len2));
    const rad2 = ra + (rb - ra) * t;
    const ox = x - (a[0] + dx * t);
    const oy = y - (a[1] + dy * t);
    const d = Math.hypot(ox, oy);
    if (d > rad2) return -1;
    if (grow) return 0;
    if (rimK && d > rad2 - rimK) return 0.03;
    const nx = ox / rad2;
    const ny = oy / rad2;
    return lit(nx, ny, Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny)), m);
  });
}
function limb(r, pts, radii, m) {
  for (let i = 1; i < pts.length; i++) tube2(r, pts[i - 1], pts[i], radii[i - 1], radii[i], m);
}
function panel(r, pts, n, m, ripple) {
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const len2 = Math.hypot(n[0], n[1], n[2]) || 1;
  const base = lit(n[0] / len2, n[1] / len2, n[2] / len2, m);
  r.shade(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), (x, y) => {
    let inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i];
      const [xj, yj] = pts[j];
      if (yi > y !== yj > y && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
    }
    if (!inside) return -1;
    return ripple ? band(base * (0.55 + 0.45 * ripple(x, y))) : base;
  });
}
function shadow(r, cx, cy, rx, ry) {
  r.ellipse(cx, cy, rx, ry, 0);
  r.ellipse(cx - rx * 0.15, cy, rx * 0.7, ry * 0.6, 0);
}
var Figure = class {
  constructor(r, outline = 0.5) {
    this.r = r;
    this.outline = outline;
    this.parts = [];
  }
  ball(cx, cy, rx, ry, m, ang = 0) {
    this.parts.push((g) => ball(this.r, cx, cy, rx, ry, m, ang, g));
    return this;
  }
  tube(a, b, ra, rb, m) {
    this.parts.push((g) => tube2(this.r, a, b, ra, rb, m, g));
    return this;
  }
  limb(pts, radii, m) {
    for (let i = 1; i < pts.length; i++) this.tube(pts[i - 1], pts[i], radii[i - 1], radii[i], m);
    return this;
  }
  /** Anything else drawn in the lit pass only (creases, eyes). */
  then(fn) {
    this.parts.push((g) => {
      if (!g) fn();
    });
    return this;
  }
  draw() {
    if (this.outline) for (const p of this.parts) p(this.outline);
    for (const p of this.parts) p(0);
    this.parts = [];
  }
};

// src/companions.ts
var COMPANIONS = {
  owl: "\u0421\u043E\u0432\u0430 \u2014 \u0431\u0430\u0448\u043D\u044F \u043C\u0430\u0433\u0430, \u043D\u043E\u0447\u044C",
  wolf: "\u0412\u043E\u043B\u043A \u2014 \u043D\u043E\u0447\u043D\u043E\u0439 \u043B\u0435\u0441",
  raven: "\u0412\u043E\u0440\u043E\u043D \u2014 \u0441\u0442\u0430\u0440\u043E\u0435 \u043A\u043B\u0430\u0434\u0431\u0438\u0449\u0435",
  harpy: "\u0413\u0430\u0440\u043F\u0438\u044F \u2014 \u0433\u043E\u0440\u043D\u044B\u0435 \u0441\u043A\u0430\u043B\u044B",
  demon: "\u0414\u0435\u043C\u043E\u043D \u2014 \u043A\u0440\u0443\u0433 \u043F\u0440\u0438\u0437\u044B\u0432\u0430",
  scavenger: "\u041F\u0430\u0434\u0430\u043B\u044C\u0449\u0438\u043A\u0438 \u2014 \u043B\u0443\u0433 \u0443 \u0447\u0430\u0441\u0442\u043E\u043A\u043E\u043B\u0430",
  crawler: "\u041F\u043E\u043B\u0437\u0443\u043D-\u0432\u043E\u0438\u043D \u2014 \u0448\u0430\u0445\u0442\u0430",
  mage: "\u041C\u0430\u0433 \u0443 \u043A\u0430\u0444\u0435\u0434\u0440\u044B \u2014 \u0431\u0430\u0448\u043D\u044F \u0441 \u0444\u043E\u043B\u0438\u0430\u043D\u0442\u043E\u043C (\u0432 \u043F\u0440\u043E\u0444\u0438\u043B\u044C)",
  wizard: "\u041C\u0430\u0433-\u0437\u0432\u0435\u0437\u0434\u043E\u0447\u0451\u0442 \u2014 \u043A\u043E\u043B\u043F\u0430\u043A, \u0431\u043E\u0440\u043E\u0434\u0430, \u043F\u043E\u0441\u043E\u0445 (\u0430\u043D\u0444\u0430\u0441)",
  lich: "\u041D\u0435\u043A\u0440\u043E\u043C\u0430\u043D\u0442 \u0432 \u043A\u0430\u043F\u044E\u0448\u043E\u043D\u0435 \u2014 \u0441\u043A\u043B\u0435\u043F \u0438 \u0433\u0440\u0438\u043C\u0443\u0430\u0440 (\u0430\u043D\u0444\u0430\u0441)"
};
var STAGE = 64;
var HH = OWL_ROWS * STAGE * ASPECT / OWL_COLS;
function companionFrame(who, st, t, fw = -1) {
  if (who === "owl" || !DRAW[who]) return owlFrame(st, t, fw);
  const { r, labels } = companionScene(who, st, t, fw);
  return r.asciiWith(labels);
}
var PIXEL_ZOOM = {
  mage: [1.26, 30, 40.5],
  scavenger: [1.25, 36, 41]
};
function companionPixels(who, st, t, fw = -1, q = 1) {
  if (who === "owl" || !DRAW[who]) return owlPixels(st, t, fw, q);
  const { r, labels } = companionScene(who, st, t, fw, PIXEL_ZOOM[who], q);
  return r.pixelsWith(labels);
}
function companionScene(who, st, t, fw, zoom, q = 1) {
  const r = new Raster(OWL_COLS, OWL_ROWS, q);
  r.scaleAround(OWL_COLS / STAGE, 0, 0);
  if (zoom) r.scaleAround(zoom[0], zoom[1], zoom[2]);
  const mood = fw >= 0 ? "happy" : owlMood(st);
  const p = progressOf(st);
  let sign = DRAW[who](r, { st, t, mood, p, fw });
  if (zoom) sign = [zoom[1] + (sign[0] - zoom[1]) * zoom[0], zoom[2] + (sign[1] - zoom[2]) * zoom[0]];
  if (fw >= 0) {
    if (zoom) {
      r.resetTransform();
      r.scaleAround(OWL_COLS / STAGE, 0, 0);
    }
    fireworks(r, fw);
  }
  const col = Math.round(sign[0] * OWL_COLS / STAGE);
  const row = Math.round(sign[1] * OWL_COLS / STAGE / ASPECT);
  return { r, labels: [centred(` ${Math.round(Math.min(1, p) * 100)}% `, col, row, OWL_COLS)] };
}
var rot = (pts, a, cx, cy) => {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return pts.map(([x, y]) => [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c]);
};
var rp = (x, y, a, cx, cy) => rot([[x, y]], a, cx, cy)[0];
function stars(r, st, t, keep, max = 16, top = 22) {
  const n = Math.min(max, 4 + st.streak * 2);
  for (let i = 0; i < n * 2; i++) {
    const x = 1 + noise(i, 7, 23) * 62;
    const y = 1 + noise(i, 9, 29) * top;
    if (!keep(x, y)) continue;
    const tw = noise(i, Math.floor(t / 3), 31);
    if (tw < 0.15) continue;
    r.disk(x, y, tw > 0.85 ? 0.5 : 0.32, tw > 0.85 ? 0.9 : 0.55);
  }
}
function moon(r, x, y, R, p, v = 0.55) {
  r.disk(x, y, R, p >= 1 ? v + 0.15 : v);
  const off = 1.3 + Math.min(1, p) * (2 * R - 1.3);
  if (off < 2 * R) r.disk(x - off, y - 0.3, R * 1.02, 0);
  if (p >= 0.6) {
    r.disk(x + R * 0.3, y - R * 0.3, R * 0.17, v + 0.3);
    r.disk(x - R * 0.25, y + R * 0.35, R * 0.13, v + 0.3);
  }
}
function fireworks(r, fw) {
  for (const [bx, by, at] of [[12, 8, 0], [50, 12, 4], [32, 5, 8]]) {
    const k = fw - at;
    if (k < 0 || k > 7) continue;
    const rad2 = 1 + k * 1.1;
    const v = k < 4 ? 1 : 0.55;
    for (let a = 0; a < 10; a++) {
      const ang = a / 10 * Math.PI * 2 + at;
      r.capsule([bx + Math.cos(ang) * rad2 * 0.55, by + Math.sin(ang) * rad2 * 0.55], [bx + Math.cos(ang) * rad2, by + Math.sin(ang) * rad2], 0.28, v);
    }
  }
}
function zzz(r, x, y, t) {
  for (let k = 0; k < 3; k++) {
    const ph = (t + k * 5) % 15;
    if (ph > 12) continue;
    r.text("Z", x + ph * 0.45, y - ph * 0.55, 0.5 + ph * 0.035, ph < 9 ? 0.95 : 0.55);
  }
}
function board(r, x, y, w, h, post = 0) {
  if (post) r.rect(x + w / 2 - 0.7, y + h, x + w / 2 + 0.7, y + h + post, 0.42);
  r.rect(x, y, x + w, y + h, 0.24);
  r.frame(x, y, x + w, y + h, 0.45, 0.6);
  return [x + w / 2, y + h / 2];
}
function eye(r, x, y, size, mood, blink, look = 0) {
  if (mood === "sleep" || blink) {
    r.line([[x - size, y], [x + size, y + 0.2]], 0.22, 1);
  } else if (mood === "happy") {
    r.line([[x - size, y + 0.4], [x, y - 0.5], [x + size, y + 0.4]], 0.24, 1);
  } else {
    r.disk(x, y, size, 0);
    r.disk(x + look * size * 0.45, y + 0.1, size * 0.55, 1);
  }
}
var blinkAt = (t, mood, seed = 0) => mood !== "sleep" && mood !== "happy" && (t + seed) % 19 === 0;
var wolf = (r, { st, t, mood, p }) => {
  stars(r, st, t, (x, y) => !(x > 44 && y < 18) && y < 18);
  moon(r, 51, 8, 5, p);
  for (let i = 0; i < 9; i++) {
    const x = -2 + i * 8.6 + noise(i, 1, 3) * 3;
    const h = 9 + noise(i, 2, 5) * 6;
    for (let k = 0; k < 3; k++) r.poly([[x - 4.2 + k, 36 - k * h * 0.28], [x, 36 - h - k * 1.2], [x + 4.2 - k, 36 - k * h * 0.28]], 0.13);
  }
  for (const [x, h] of [[2, 30], [61, 28]]) {
    r.rect(x - 0.8, 34, x + 0.8, 44, 0.3);
    for (let k = 0; k < 5; k++) {
      const y = 44 - h + k * 5.2;
      r.poly([[x - 3 - k * 1.1, y + 5], [x, y], [x + 3 + k * 1.1, y + 5]], 0.22);
    }
  }
  r.poly([[-1, HH + 1], [-1, 39], [12, 38], [30, 39.5], [50, 38.2], [65, 39], [65, HH + 1]], 0.15);
  r.ellipse(33, 40.5, 12, 3.4, 0.32);
  r.line([[24, 39.5], [30, 38.6], [38, 39]], 0.2, 0.5);
  for (let i = 0; i < 12; i++) {
    const gx = 4 + i * 5.2;
    const sw2 = Math.sin(t / 4 + i) * 0.5;
    r.line([[gx, 43.5], [gx + sw2, 41.4]], 0.16, 0.35);
  }
  const sign = board(r, 6, 33, 12, 4.4, 4);
  const cx = 32;
  r.scaleAround(1.12, cx, 39.5);
  if (mood === "sleep") {
    r.ellipse(cx + 2, 35.6, 10, 3.6, 0.84);
    r.line([[cx + 11, 36], [cx + 13, 38.4], [cx + 5, 39.2]], 1.1, 0.8);
    for (const s of [-1, 1]) r.ellipse(cx - 3 + s * 2, 38.6, 2, 0.9, 0.9);
    r.ellipse(cx - 3, 34.4, 5, 3.6, 0.88);
    for (const s of [-1, 1]) r.poly([[cx - 3 + s * 1.6, 31.6], [cx - 3 + s * 4.6, 28.6], [cx - 3 + s * 4.4, 32.6]], 0.9);
    r.ellipse(cx - 3, 36, 2.2, 1.7, 0.5);
    r.disk(cx - 3, 35, 0.8, 1);
    for (const s of [-1, 1]) r.line([[cx - 3 + s * 1.2, 33.2], [cx - 3 + s * 3, 33]], 0.18, 0);
    zzz(r, cx + 2, 29, t);
    return sign;
  }
  const howl = mood === "happy";
  const sw = Math.sin(t / 3) * (mood === "watch" ? 1.4 : 0.7);
  r.line([[cx + 6, 35], [cx + 10 + sw * 0.4, 37.4], [cx + 8, 39.4], [cx + 2, 39.8]], 1.2, 0.82);
  for (const s of [-1, 1]) r.ellipse(cx + s * 5, 33.6, 3.6, 4.8, 0.8);
  r.ellipse(cx, 27.5, 5.6, 8, 0.86);
  for (const s of [-1, 1]) {
    r.capsule([cx + s * 2, 29], [cx + s * 2, 38.4], 1.15, 0.9);
    r.ellipse(cx + s * 2.3, 38.8, 1.6, 0.8, 0.95);
  }
  r.line([[cx, 31], [cx, 39.5]], 0.25, 0);
  r.poly([[cx - 3.6, 21], [cx + 3.6, 21], [cx + 2.6, 27], [cx + 1.2, 25.6], [cx, 28.6], [cx - 1.2, 25.6], [cx - 2.6, 27]], 0.42);
  const hy = howl ? 17 : 16;
  const tilt = mood === "watch" ? Math.sin(t / 2) * 0.6 : 0;
  const hx = cx + tilt;
  for (const s of [-1, 1]) r.poly([[hx + s * 5, hy - 1], [hx + s * 7.8, hy + 3.4], [hx + s * 3.6, hy + 4.2]], 0.84);
  r.ellipse(hx, hy, 5.6, 4.6, 0.88);
  const ear = howl ? 4.5 : mood === "watch" ? 7.6 : 6.6;
  for (const s of [-1, 1]) {
    r.poly([[hx + s * 1.4, hy - 3.6], [hx + s * 5, hy - 3.6 - ear], [hx + s * 5.6, hy - 1.6]], 0.92);
    r.poly([[hx + s * 2.6, hy - 3.8], [hx + s * 4.6, hy - 2.6 - ear * 0.7], [hx + s * 4.8, hy - 2.6]], 0.4);
  }
  if (howl) {
    r.ellipse(hx, hy - 6.4, 2.3, 4.6, 0.86);
    r.ellipse(hx, hy - 6.4, 1.5, 3.6, 0.4);
    r.disk(hx, hy - 10.6, 1, 1);
    r.ellipse(hx, hy - 7.2, 0.8, 1.8, 0);
    for (const s of [-1, 1]) r.line([[hx + s * 3.6, hy + 0.2], [hx + s * 2, hy - 0.6], [hx + s * 0.8, hy + 0.4]], 0.22, 1);
    for (let k = 0; k < 3; k++) {
      const ph = (t + k * 3) % 9;
      r.text("~", hx - 4 + k * 3.2 + Math.sin(ph) * 0.4, hy - 11 - ph * 0.8, 0.5, ph < 6 ? 0.9 : 0.5);
    }
  } else {
    r.ellipse(hx, hy + 2.8, 2.7, 2.7, 0.3);
    r.ellipse(hx, hy + 1.7, 1.3, 0.9, 1);
    r.line([[hx - 1.6, hy + 4.2], [hx, hy + 3.4], [hx + 1.6, hy + 4.2]], 0.16, 1);
    for (const s of [-1, 1]) {
      r.line([[hx + s * 1.2, hy - 2.6], [hx + s * 3.8, hy - 1.6]], 0.2, 0.3);
      eye(r, hx + s * 2.7, hy - 0.6, 1.3, mood, blinkAt(t, mood), mood === "watch" ? Math.sin(t * 1.3) : 0);
    }
  }
  return sign;
};
var raven = (r, { st, t, mood, p }) => {
  stars(r, st, t, (x, y) => y < 16 && !(x > 36 && x < 58));
  moon(r, 48, 11, 7.5, p, 0.42);
  r.poly([[-1, HH + 1], [-1, 39], [16, 37.5], [34, 38.6], [52, 37.6], [65, 38.5], [65, HH + 1]], 0.12);
  tube2(r, [5.5, 44], [5.5, 22], 1.8, 0.9, { v: 0.5 });
  limb(r, [[5.5, 26], [1, 20], [-1, 18]], [0.7, 0.45, 0.3], { v: 0.5 });
  limb(r, [[5.5, 24], [10, 17], [13, 15.5]], [0.7, 0.45, 0.3], { v: 0.5 });
  tube2(r, [10, 17], [9.5, 13], 0.4, 0.2, { v: 0.5 });
  tube2(r, [6, 30], [12, 27.5], 0.5, 0.25, { v: 0.5 });
  for (const [x, y, s] of [[17, 36.5, 0.8], [55, 35.5, 1], [61.5, 37.5, 0.7]]) {
    panel(r, [[x + 0.5 * s, y - 6 * s], [x + 1.1 * s, y - 6.4 * s], [x + 1.1 * s, y + 0.6], [x + 0.5 * s, y + 1]], [1, 0, 0.4], { v: 0.5 });
    r.rect(x - 0.5 * s, y - 6 * s, x + 0.5 * s, y + 1, 0.42);
    r.rect(x - 2.2 * s, y - 4.6 * s, x + 2.2 * s, y - 3.7 * s, 0.42);
  }
  for (const [x, y] of [[12.5, 37], [47, 37.5]]) {
    panel(r, [[x + 2, y], [x + 3, y - 0.6], [x + 3, y + 3.4], [x + 2, y + 4]], [1, 0, 0.3], { v: 0.4 });
    r.rect(x - 2, y, x + 2, y + 4, 0.3);
    r.disk(x, y, 2, 0.3);
  }
  for (let k = 0; k < 3; k++) {
    const y = 34 + k * 3.4;
    const dx = (t * 0.25 + k * 23) % 92 - 22;
    r.capsule([dx, y], [dx + 20, y], 0.7, 0.08);
  }
  const front = 0.36;
  panel(r, [[38.5, 33], [41, 31.4], [41, 41.2], [38.5, 42.5]], [1, 0.1, 0.35], { v: 0.55 });
  r.rect(25.5, 33, 38.5, 42.5, front);
  r.disk(32, 33, 6.5, front);
  r.ellipse(30, 31, 3.6, 2.8, front + 0.06);
  r.frame(26.8, 34, 37.2, 41.6, 0.3, 0.55);
  r.poly([[24, 42], [40, 42], [42.6, 40.8], [42.6, 42.2], [40, 43.6], [24, 43.6]], 0.45);
  shadow(r, 34, 26.8, 4.6, 0.5);
  const sign = [32, 38];
  const cx = 33;
  const by = 21.4;
  r.scaleAround(1.85, cx, 26.8);
  const feather = { v: 0.95, spec: 0.3 };
  const dark = { v: 0.62, amb: 0.5 };
  const crease = (pts) => r.line(pts, 0.11, 0.1);
  const flap = Math.sin(t * 0.9);
  const sh = [cx + 0.6, by - 2.4];
  if (mood === "happy") wing(r, [sh[0] + 1, sh[1] - 0.3], 1, 0.72, flap, dark);
  tube2(r, [cx + 2.6, by + 2], [cx + 6.6, by + 8.4], 1.5, 1.1, feather);
  crease([[cx + 3.8, by + 4], [cx + 7.2, by + 8.8]]);
  crease([[cx + 4.6, by + 3.4], [cx + 7.7, by + 8]]);
  for (const [lx, m] of [[cx + 0.8, dark], [cx - 1.2, feather]]) {
    tube2(r, [lx, by + 2.4], [lx - 0.1, by + 5.9], 0.34, 0.26, m);
    limb(r, [[lx - 1.5, by + 6.2], [lx - 0.1, by + 5.9], [lx + 1, by + 6.2]], [0.18, 0.24, 0.18], m);
  }
  ball(r, cx, by, 5, 3.5, feather, 0.62);
  ball(r, cx - 2.2, by - 2.4, 2.8, 3.2, feather, 0.15);
  if (mood !== "happy") {
    ball(r, cx + 1.3, by - 0.4, 4.6, 2.4, { v: 0.86, spec: 0.25 }, 0.62);
    crease([[cx - 2.4, by - 1.6], [cx - 0.6, by + 1.2], [cx + 2.4, by + 2.8], [cx + 4.6, by + 3.2]]);
    crease([[cx + 1.6, by + 0.3], [cx + 4.6, by + 2.2]]);
  } else {
    wing(r, sh, -1, 1.1, flap, feather);
  }
  const tilt = mood === "watch" ? Math.sin(t * 0.35) * 0.35 : mood === "sleep" ? 0.55 : 0;
  const hx = cx - 3.4;
  const hy = mood === "sleep" ? by - 3.4 : by - 6.2;
  ball(r, hx, hy, 2.75, 2.5, feather);
  crease([[hx + 1.6, hy + 2], [hx + 2.6, hy + 0.4]]);
  const B = (x, y) => rp(x, y, tilt, hx, hy);
  tube2(r, B(hx - 1.7, hy + 0.3), B(hx - 6.4, hy + 1.4), 1, 0.14, { v: 0.8, amb: 0.35, spec: 0.7 });
  r.line([B(hx - 6, hy + 1.3), B(hx - 2.1, hy + 0.9)], 0.09, 0.1);
  const [ex, ey] = B(hx - 0.6, hy - 0.6);
  eye(r, ex, ey, 0.7, mood, blinkAt(t, mood, 3), mood === "watch" ? -1 : 0);
  if (mood === "sleep") zzz(r, hx + 1, hy - 3, t);
  return sign;
};
function wing(r, sh, side, k, flap, m) {
  const a = side * (0.45 - flap * 0.3);
  const shape = [[0, 0], [3, -3.6], [7, -7], [13.5, -8.6], [11.8, -6.6], [12.6, -5.5], [10.4, -4.4], [11, -3.2], [8.6, -2.5], [9, -1.3], [5.8, -0.6], [3, 1.4]];
  const pts = rot(shape.map(([x, y]) => [sh[0] + side * x * k, sh[1] + y * k]), a, sh[0], sh[1]);
  panel(r, pts, [side * 0.35, -0.3, 1], m, (x, y) => 0.55 + 0.45 * Math.cos(Math.atan2(y - sh[1], (x - sh[0]) * side) * 16));
  const [w0, w1, w2] = [pts[1], pts[2], pts[3]];
  limb(r, [sh, w0, w1, w2], [1.1 * k, 0.95 * k, 0.7 * k, 0.25 * k], { ...m, v: Math.min(1, m.v + 0.08) });
}
var harpy = (r, { st, t, mood, p }) => {
  stars(r, st, t, (x, y) => y < 14 && (x < 20 || x > 44), 10);
  moon(r, 8, 7, 3.6, p, 0.5);
  for (let k = 0; k < 3; k++) {
    const x = (t * 0.2 + k * 31) % 100 - 18;
    const y = 8 + k * 5;
    r.ellipse(x, y, 7, 1.3, 0.12);
    r.ellipse(x + 4, y - 0.8, 4, 1.2, 0.12);
  }
  r.poly([[-1, HH + 1], [-1, 30], [5, 22], [9, 27], [14, 18], [19, 26], [23, 24], [27, 33], [36, 34], [42, 21], [47, 26], [52, 16], [57, 24], [61, 20], [65, 26], [65, HH + 1]], 0.13);
  r.poly([[-1, HH + 1], [-1, 38], [8, 35], [16, 39], [48, 38.5], [56, 34], [65, 37], [65, HH + 1]], 0.2);
  r.poly([[26, HH + 1], [27.5, 33], [26.5, 31.6], [37.5, 31.4], [36.6, 33], [38.5, HH + 1]], 0.34);
  r.line([[29, 35], [30.5, 40]], 0.2, 0.18);
  r.line([[35, 34], [34, 42]], 0.2, 0.18);
  r.poly([[49, 43.5], [49.6, 34.4], [52, 32.8], [58.4, 33], [60, 34.6], [60.4, 43.5]], 0.28);
  r.frame(50.8, 35.6, 58.8, 41.5, 0.3, 0.5);
  const sign = [54.8, 38.6];
  const cx = 32;
  const sh = 20;
  r.scaleAround(1.3, cx, 31.4);
  const folded = mood === "sleep";
  const flap = folded ? 0 : mood === "happy" ? Math.sin(t * 1.6) * 3.5 : Math.sin(t / 3) * 0.8;
  for (const s of [-1, 1]) {
    if (folded) {
      r.poly([[cx + s * 2.6, sh - 1.6], [cx + s * 6.4, sh - 3.6], [cx + s * 6.6, sh + 5], [cx + s * 4, sh + 10], [cx + s * 3, sh + 4]], 0.32);
      r.line([[cx + s * 2.6, sh - 1.6], [cx + s * 6.4, sh - 3.6], [cx + s * 6.4, sh + 6]], 0.25, 0.85);
      continue;
    }
    const elbow = [cx + s * 8.5, sh - 6 + flap * 0.5];
    const tip = [cx + s * 18, sh - 8 + flap];
    const fingers = [tip, [cx + s * 17.5, sh - 1 + flap * 0.8], [cx + s * 14, sh + 4 + flap * 0.5], [cx + s * 9, sh + 6.5 + flap * 0.2]];
    r.poly([[cx + s * 2.8, sh - 0.6], elbow, ...fingers, [cx + s * 3.4, sh + 4]], 0.26);
    r.line([[cx + s * 2.8, sh - 0.6], elbow, tip], 0.3, 0.9);
    for (const f of fingers.slice(1)) r.line([elbow, f], 0.16, 0.7);
    for (let k = 0; k < fingers.length - 1; k++) {
      const [ax, ay] = fingers[k];
      const [bx, by] = fingers[k + 1];
      r.disk((ax + bx) / 2, (ay + by) / 2 + 0.7, 1.4, 0);
    }
    r.poly([tip, [tip[0] + s * 1.3, tip[1] - 2], [tip[0] - s * 0.6, tip[1] - 0.3]], 0.92);
  }
  r.ellipse(cx, sh + 3.8, 3.2, 5, 0.86);
  r.ellipse(cx, sh + 1.4, 2.4, 1.4, 0.45);
  r.ellipse(cx, sh + 8.6, 3.2, 2, 0.82);
  for (const s of [-1, 1]) {
    r.capsule([cx + s * 2.8, sh + 0.4], [cx + s * 4.6, sh + 6], 0.65, 0.84);
    r.capsule([cx + s * 4.6, sh + 6], [cx + s * 4.2, sh + 9.6], 0.55, 0.84);
    for (let k = -1; k <= 1; k++) r.capsule([cx + s * 4.2, sh + 9.6], [cx + s * (4.2 + k * 0.6), sh + 11], 0.15, 1);
    r.ellipse(cx + s * 2.2, sh + 9.6, 1.6, 1.3, 0.86);
    r.capsule([cx + s * 2.4, sh + 10.4], [cx + s * 2.8, sh + 11], 0.42, 0.9);
    for (let k = -1; k <= 1; k++) r.capsule([cx + s * 2.8, sh + 11], [cx + s * 2.8 + k * 0.9, sh + 11.4], 0.17, 1);
  }
  const hx = cx + (mood === "watch" ? Math.sin(t / 2) * 0.6 : 0);
  const hy = sh - 4.4;
  for (let k = 0; k < 8; k++) {
    const a = -1.3 + k * 0.37;
    const len2 = 3.6 + noise(k, 4, 9) * 2;
    const swy = Math.sin(t / 2 + k) * 0.35;
    r.line([[hx + Math.sin(a) * 2, hy - 2], [hx + Math.sin(a) * 4 + swy, hy + len2 - 1.2]], 0.36, 0.7);
  }
  r.ellipse(hx, hy, 2.6, 3.1, 0.88);
  r.ellipse(hx, hy + 0.6, 1.9, 2.1, 0.5);
  for (const s of [-1, 1]) {
    if (mood === "sleep") r.line([[hx + s * 0.5, hy - 0.1], [hx + s * 1.5, hy + 0.1]], 0.14, 1);
    else r.capsule([hx + s * 0.5, hy - 0.2], [hx + s * 1.4, hy - 0.5], mood === "watch" ? 0.34 : 0.28, 1);
  }
  r.line([[hx - 0.7, hy + 1.8], [hx, hy + (mood === "happy" ? 2.4 : 2)], [hx + 0.7, hy + 1.8]], 0.13, 1);
  if (mood === "sleep") zzz(r, hx + 3.5, hy - 3, t);
  return sign;
};
function batWing(r, root, side, k, lift, bone, skin) {
  const P = (x, y) => [root[0] + side * x * k, root[1] + (y - lift) * k];
  const elbow = P(7, -8);
  const wrist = P(13, -11);
  const tips = [P(18.5, -3.5), P(16.5, 4), P(10.5, 8.5)];
  const base = [root[0] + side * 2 * k, root[1] + 7 * k];
  const sag = (a, b) => [(a[0] + b[0]) / 2 * 0.72 + wrist[0] * 0.28, (a[1] + b[1]) / 2 * 0.72 + wrist[1] * 0.28];
  const outline = [root, elbow, wrist, tips[0], sag(tips[0], tips[1]), tips[1], sag(tips[1], tips[2]), tips[2], sag(tips[2], base), base];
  panel(r, outline, [side * 0.5, -0.2, 1], skin);
  limb(r, [root, elbow, wrist], [1.1 * k, 0.8 * k, 0.55 * k], bone);
  for (const tip of tips) tube2(r, wrist, tip, 0.45 * k, 0.12 * k, bone);
  tube2(r, wrist, P(14.5, -13.4), 0.42 * k, 0.1 * k, bone);
}
var demon = (r, { st, t, mood, p }) => {
  void st;
  const wall = (pts) => {
    r.poly(pts, 0.05);
    r.line(pts.slice(1, -1), 0.3, 0.3);
    for (let k = 0; k < 5; k++) r.line([[pts[2][0] - 2 - k % 2, 6 + k * 7], [pts[2][0] - 4 + k % 3, 9 + k * 7]], 0.15, 0.32);
  };
  wall([[-1, -1], [-1, HH + 1], [6, HH + 1], [9, 30], [6, 18], [9, 8], [5, -1]]);
  wall([[65, -1], [65, HH + 1], [58, HH + 1], [55, 28], [58, 16], [55, 6], [59, -1]]);
  for (let i = 0; i < 9; i++) {
    const x = 8 + i * 6 + noise(i, 3, 3) * 2;
    const h = 2 + noise(i, 4, 7) * 4;
    tube2(r, [x, -1], [x, h], 1.3, 0.15, { v: 0.4 });
  }
  for (let i = 0; i < 4; i++) {
    const on = i < Math.round(p * 4);
    const [x, y] = [[3.2, 14], [59.6, 12], [2.8, 26], [59.8, 24]][i];
    r.text(i % 2 ? "*" : "+", x, y, 0.6, on ? 0.98 : 0.35);
  }
  const ccx = 32;
  const ccy = 39.5;
  const RX = 21;
  const RY = 3.9;
  const glow = 0.5 + 0.2 * Math.sin(t / 2);
  r.ellipse(ccx, ccy, RX + 1, RY + 0.6, 0.24);
  r.ellipse(ccx, ccy, RX, RY, 0);
  r.ellipse(ccx, ccy, RX - 1.4, RY - 0.5, 0.1);
  const star = [];
  for (let k = 0; k < 5; k++) {
    const a = -Math.PI / 2 + k * 2 % 5 * (Math.PI * 2 / 5);
    star.push([ccx + Math.cos(a) * (RX - 2), ccy + Math.sin(a) * (RY - 0.7)]);
  }
  r.line([...star, star[0]], 0.18, glow);
  const sign = [ccx, ccy];
  const candle = (k, front) => {
    const a = -Math.PI / 2 + k * (Math.PI * 2 / 5) + 0.3;
    const x = ccx + Math.cos(a) * RX;
    const y = ccy + Math.sin(a) * RY;
    if (y > ccy !== front) return;
    tube2(r, [x, y], [x, y - 2.2], 0.55, 0.5, { v: 0.85 });
    const fl = noise(k, t, 5);
    if (mood !== "sleep" || fl > 0.5) ball(r, x + (fl - 0.5) * 0.3, y - 3.1 - fl * 0.3, 0.5, 0.95 + fl * 0.4, { v: 1, amb: 0.9 });
  };
  for (let k = 0; k < 5; k++) candle(k, false);
  const kneel = mood === "sleep";
  const happy = mood === "happy";
  const cx = 31.5;
  const br = Math.sin(t / 2.5) * 0.3;
  const near = { v: 0.95, amb: 0.58, spec: 0.25 };
  const far = { v: 0.68, amb: 0.62 };
  const crease = (pts, w = 0.13) => r.line(pts, w, 0.08);
  const Y = (y) => y + (kneel ? 3.6 : 0);
  shadow(r, cx + 1, 39.2, 7.5, 1.1);
  r.scaleAround(1.12, cx, 39);
  const lift = happy ? 2.4 + Math.sin(t * 0.8) * 1.2 : br * 2;
  batWing(r, [cx + 3, Y(18.5)], 1, happy ? 0.9 : 0.72, lift, { v: 0.62, amb: 0.5 }, { v: 0.2, amb: 1 });
  batWing(r, [cx - 3.5, Y(18.5)], -1, happy ? 0.96 : 0.78, lift, { v: 0.75, amb: 0.5 }, { v: 0.26, amb: 1 });
  const tw = Math.sin(t / 3) * 1.4;
  limb(r, [[cx + 2, Y(27.5)], [cx + 8, Y(31.5)], [cx + 13, Y(30.5) + tw], [cx + 15, Y(26) + tw]], [0.95, 0.7, 0.5, 0.3], far);
  panel(r, [[cx + 15, Y(23.2) + tw], [cx + 16.9, Y(26.2) + tw], [cx + 15, Y(27.2) + tw], [cx + 13.3, Y(26) + tw]], [0.3, -0.4, 1], { v: 0.8 });
  const leg = (f, s, m) => {
    const hip = [cx + s * 2.8, Y(27.6)];
    if (kneel) {
      const knee2 = [cx + s * 3.4 - 2.6, 38];
      f.limb([hip, knee2], [2.6, 1.7], m).limb([knee2, [knee2[0] + 6.2, 38.5], [knee2[0] + 8.2, 37.7]], [1.5, 0.95, 0.65], m);
      return;
    }
    const knee = [cx + s * 3.3 - 1.3, 31.6];
    const hock = [cx + s * 3.6 + 1.7, 35.4];
    const hoof = [cx + s * 3.2, 38.3];
    f.ball(hip[0], hip[1] + 1, 2.6, 2.9, m).limb([[hip[0], hip[1] + 1.4], knee, hock, hoof], [2.6, 1.7, 1.15, 0.85], m).ball(hoof[0] - 0.3, hoof[1] + 0.3, 1.6, 0.9, { v: 0.6, amb: 0.5, spec: 0.6 });
  };
  const shoulder = (s) => [cx + (s < 0 ? -6.6 : 5.4), Y(17.8) + br];
  const arm = (f, s, m) => {
    const sh = shoulder(s);
    let elbow;
    let hand;
    if (happy) {
      elbow = [sh[0] + s * 4.2, sh[1] - 4.4];
      hand = [sh[0] + s * 4.8, sh[1] - 10];
    } else if (kneel) {
      elbow = [sh[0] + s * 1.2, sh[1] + 5.4];
      hand = [cx + s * 2.4 - 1.6, 34.4];
    } else {
      const sway = Math.sin(t / 2.5 + s) * 0.3;
      elbow = [sh[0] + s * 2.2, sh[1] + 5.8];
      hand = [sh[0] + s * 2.6 + sway, sh[1] + 11];
    }
    f.ball(sh[0], sh[1], 2.6, 2.3, m).limb([sh, elbow], [1.9, 1.4], m).limb([elbow, hand], [1.5, 1], m).ball(hand[0], hand[1], 1.3, 1.15, m);
    const dir = happy ? -1 : 1;
    for (let c = -1; c <= 1; c++) f.tube([hand[0] + c * 0.55, hand[1] + dir * 0.7], [hand[0] + c * 0.9 - s * 0.4, hand[1] + dir * 2.2], 0.24, 0.06, { v: 1 });
  };
  const back = new Figure(r, 0.45);
  leg(back, 1, far);
  arm(back, 1, far);
  back.draw();
  const top = Y(17.6) + br;
  const body = new Figure(r, 0.5);
  body.ball(cx - 0.4, Y(26.8), 4.6, 2.6, near).ball(cx - 0.8, Y(23.6) + br * 0.5, 3.5, 3.6, near).ball(cx - 0.6, top + 2.6, 7.6, 4.3, near).ball(cx + 2.4, top + 1.8, 3, 2.3, far).ball(cx - 3.3, top + 1.8, 3.6, 2.5, near).tube([cx - 0.8, top], [cx - 1.2, top - 3], 2, 1.7, near).then(() => {
    crease([[cx - 0.8, Y(21.4)], [cx - 0.9, Y(26)]]);
    for (let k = 0; k < 2; k++) crease([[cx - 3.2, Y(22.6 + k * 1.8)], [cx + 1.6, Y(22.6 + k * 1.8)]], 0.11);
    crease([[cx - 6.6, top + 3.6], [cx - 3.2, top + 4.4], [cx - 0.5, top + 3.6]]);
  });
  leg(body, -1, near);
  body.draw();
  const arms = new Figure(r, 0.45);
  arm(arms, -1, near);
  arms.draw();
  const look = mood === "watch" ? Math.sin(t * 0.3) * 0.8 : 0;
  const hx = cx - 1.4 + look;
  const hy = top - 5 + (kneel ? 1.4 : 0);
  const head = new Figure(r, 0.45);
  head.limb([[hx + 1.2, hy - 2], [hx + 4, hy - 4.4], [hx + 5.2, hy - 8.2], [hx + 3.8, hy - 10.6]], [1.05, 0.75, 0.48, 0.12], far).ball(hx, hy, 3.1, 3.3, near).ball(hx - 0.4, hy + 2.4, 2.3, 1.6, near).limb([[hx - 2.2, hy - 2], [hx - 5.2, hy - 4.2], [hx - 6.6, hy - 8.2], [hx - 5, hy - 11]], [1.15, 0.85, 0.52, 0.12], { v: 0.95, spec: 0.5 }).then(() => {
    crease([[hx - 2.6, hy - 1], [hx - 0.3, hy - 0.2], [hx + 2, hy - 1]], 0.17);
    if (kneel) {
      for (const sx of [-1, 1]) crease([[hx + sx * 1.6 - 0.4, hy + 0.5], [hx + sx * 0.4 - 0.4, hy + 0.6]], 0.11);
    } else {
      r.ellipse(hx - 1.3 + look * 0.3, hy + 0.5, 0.85, 0.42, 0);
      r.ellipse(hx - 1.3 + look * 0.3, hy + 0.5, 0.55, 0.3, 1);
      r.ellipse(hx + 1.1 + look * 0.3, hy + 0.5, 0.7, 0.38, 0);
      r.ellipse(hx + 1.1 + look * 0.3, hy + 0.5, 0.42, 0.26, 0.9);
    }
    crease([[hx - 1.7, hy + 2.8], [hx + 0.9, hy + 2.8]], happy ? 0.26 : 0.11);
    if (happy) for (const fx of [hx - 1.1, hx + 0.4]) tube2(r, [fx, hy + 2.6], [fx, hy + 3.4], 0.18, 0.05, { v: 1 });
  }).draw();
  r.resetTransform();
  r.scaleAround(OWL_COLS / STAGE, 0, 0);
  for (let k = 0; k < 5; k++) candle(k, true);
  if (happy) {
    for (let k = 0; k < 7; k++) {
      const x = ccx - RX + 3 + k * ((2 * RX - 6) / 6);
      if (Math.abs(x - cx) < 6) continue;
      const h = 3 + noise(k, t, 11) * 4;
      tube2(r, [x, ccy], [x + (noise(k, t, 3) - 0.5) * 1.5, ccy - h], 1.1, 0.1, { v: 1, amb: 0.7 });
    }
  }
  if (kneel) zzz(r, hx + 4, hy - 5, t);
  return sign;
};
function scavenger(r, x, y, k, face, t, mood, phase, dim = 1) {
  const sit = mood === "sleep";
  const hop = mood === "happy" ? Math.abs(Math.sin(t * 0.9 + phase)) * 2.2 : 0;
  const by = y - (sit ? 3.4 : 7.4) * k - hop;
  const cyc = (t + phase * 7) % 16;
  const peck = mood === "wait" && cyc < 4 ? Math.sin(cyc / 4 * Math.PI) : 0;
  const look = mood === "watch";
  const near = { v: 0.95 * dim, amb: 0.5, spec: 0.2 };
  const far = { v: 0.66 * dim, amb: 0.6 };
  const X = (dx) => x + face * dx * k;
  const Yb = (dy) => by + dy * k;
  shadow(r, X(0.6), y + 0.2, 5.6 * k, 0.8 * k);
  const leg = (f, m, off) => {
    const hip = [X(off), Yb(1.8)];
    const knee = [X(off + 1.5), Yb(4.6)];
    const hock = [X(off - 0.8), y - 2.2 * k - hop];
    const toe = [X(off + 1.8), y - hop];
    f.ball(hip[0], hip[1] + 1 * k, 1.9 * k, 2.2 * k, m).limb([[hip[0], hip[1] + 1.4 * k], knee, hock, toe], [1.5 * k, 1 * k, 0.5 * k, 0.32 * k], m).tube(hock, [X(off - 2), y - hop], 0.4 * k, 0.2 * k, m);
  };
  if (!sit) {
    const back = new Figure(r, 0.4);
    leg(back, far, 1.2);
    back.draw();
  }
  const body = new Figure(r, 0.45);
  for (let i = 0; i < 3; i++) body.tube([X(-3.6), Yb(-0.6)], [X(-7.8 + i * 0.4), Yb(-3.8 + i * 1.7)], 1.05 * k, 0.4 * k, i === 1 ? near : far);
  body.ball(x, by, 5.3 * k, 3.8 * k, near, -face * 0.18).ball(X(1.8), Yb(1.2), 3.4 * k, 2.6 * k, near);
  const flap = mood === "happy" ? Math.sin(t * 1.8 + phase) * 1.4 : 0;
  body.ball(X(-0.8), Yb(-0.8 - flap), 2.8 * k, 1.5 * k, { ...near, v: near.v * 0.85 }, face * (0.25 - flap * 0.2));
  body.then(() => r.line([[X(-3.2), Yb(0.1 - flap)], [X(-0.6), Yb(0.7 - flap)], [X(1.6), Yb(0.2 - flap)]], 0.12 * k, 0.08));
  if (!sit) leg(body, near, -0.4);
  body.draw();
  let hx;
  let hy;
  const neck = new Figure(r, 0.4);
  if (sit) {
    hx = X(-0.6);
    hy = Yb(-3.6);
    neck.tube([X(2.6), Yb(-1.4)], [hx, hy + 0.6 * k], 1.3 * k, 1 * k, near);
  } else {
    hx = X(5.2 + peck * 2.6);
    hy = Yb(-8.6 + peck * 13);
    const mid = [X(4.8 + peck * 1.4), Yb(-4.4 + peck * 5)];
    neck.limb([[X(3.2), Yb(-1.2)], mid, [hx - face * 0.6 * k, hy + 1.4 * k]], [1.7 * k, 1.15 * k, 0.95 * k], near);
  }
  neck.ball(hx, hy, 1.8 * k, 1.65 * k, near);
  const ba = sit ? 0.5 : peck * 1 + (look ? Math.sin(t * 0.4 + phase) * 0.25 : 0);
  const tipPts = rot([[hx + face * 1.2 * k, hy + 0.2 * k], [hx + face * 5 * k, hy + 0.9 * k], [hx + face * 5.3 * k, hy + 1.9 * k]], face * ba, hx, hy);
  neck.tube(tipPts[0], tipPts[1], 0.95 * k, 0.22 * k, { v: 0.9 * dim, amb: 0.45, spec: 0.6 }).tube(tipPts[1], tipPts[2], 0.24 * k, 0.08 * k, { v: dim, amb: 0.5 });
  for (let i = 0; i < 3; i++) neck.tube([hx - face * 0.6 * k, hy - 1.1 * k], [hx - face * (1.6 + i * 0.5) * k, hy - (2.6 - i * 0.5) * k], 0.3 * k, 0.08 * k, far);
  neck.then(() => {
    r.line([rp(hx + face * 1.4 * k, hy + 0.6 * k, face * ba, hx, hy), rp(hx + face * 4.4 * k, hy + 1 * k, face * ba, hx, hy)], 0.09 * k, 0.08);
    if (!sit) eye(r, hx + face * 0.3 * k, hy - 0.3 * k, 0.55 * k, mood, blinkAt(t, mood, Math.round(phase * 5)), look ? face : 0);
  });
  neck.draw();
}
var scavengers = (r, { st, t, mood, p }) => {
  stars(r, st, t, (x, y) => y < 12, 8, 12);
  moon(r, 52, 6.5, 4, p, 0.5);
  r.poly([[-1, HH + 1], [-1, 30], [10, 27.5], [22, 29.5], [36, 27], [50, 29], [65, 27.6], [65, HH + 1]], 0.07);
  for (let i = 0; i < 16; i++) {
    const x = 20 + i * 1.6;
    const h = 4 + noise(i, 1, 1) * 0.8;
    tube2(r, [x, 30.6], [x, 30.6 - h], 0.62, 0.5, { v: 0.4, amb: 0.5 });
  }
  panel(r, [[46.5, 22], [47.6, 21.4], [47.6, 30.2], [46.5, 30.6]], [1, 0, 0.3], { v: 0.4 });
  r.rect(43.5, 22, 46.5, 30.6, 0.3);
  r.poly([[42.6, 22.2], [45, 19], [47.4, 22.2], [48.4, 21.6], [45.6, 18.6]], 0.36);
  r.poly([[-1, HH + 1], [-1, 39], [20, 38], [40, 39.2], [65, 38.2], [65, HH + 1]], 0.1);
  const sign = board(r, 51, 33.5, 11, 4, 3.6);
  scavenger(r, 41.5, 37.4, 0.78, -1, t, mood, 1.4, 0.72);
  scavenger(r, 10.5, 40, 0.98, 1, t, mood, 0.3, 0.86);
  for (let i = 0; i < 18; i++) {
    const gx = 1 + i * 3.6 + noise(i, 2, 2) * 1.5;
    const sw = Math.sin(t / 3 + i * 0.7) * 0.7;
    r.line([[gx, 44.5], [gx + sw * 0.6, 42.4], [gx + sw, 40.6 + noise(i, 3, 3)]], 0.17, 0.42);
  }
  scavenger(r, 27, 44, 1.3, 1, t, mood, 0.9, 1);
  if (mood === "sleep") zzz(r, 33, 30, t);
  return sign;
};
var crawler = (r, { st, t, mood, p }) => {
  void st;
  r.rect(-1, -1, 65, HH + 1, 0.08);
  r.poly([[16, -1], [24, 14], [40, 14], [48, -1]], 0.04);
  r.rect(22, 12, 42, 30, 0);
  r.poly([[-1, HH + 1], [22, 30], [42, 30], [65, HH + 1]], 0.14);
  for (const [l, rr, top, bot, w] of [[3, 61, 2, HH + 1, 2.2], [22, 42, 12, 30, 1]]) {
    r.rect(l, top, l + w, bot, 0.42);
    r.rect(rr - w, top, rr, bot, 0.42);
    r.rect(l - 1, top, rr + 1, top + w, 0.46);
    r.line([[l + w, top + w + 3 * w], [l + w + 3 * w, top + w]], 0.3 * w, 0.4);
    r.line([[rr - w, top + w + 3 * w], [rr - w - 3 * w, top + w]], 0.3 * w, 0.4);
  }
  r.line([[18, HH + 1], [29, 30]], 0.35, 0.5);
  r.line([[46, HH + 1], [35, 30]], 0.35, 0.5);
  for (let k = 0; k < 6; k++) {
    const f = k / 6;
    const y = 30 + (HH - 30) * f * f + 0.5;
    const half = 3.2 + 11 * f * f;
    r.rect(32 - half, y, 32 + half, y + 0.4 + f * 0.6, 0.32);
  }
  for (const [x, y, s] of [[8, 14, 1], [57, 20, 1.2], [10, 33, 0.8], [53, 9, 0.7], [15, 6, 0.6]]) {
    const tw = noise(Math.round(x), Math.floor(t / 2), 7) > 0.7;
    r.poly([[x - 1.2 * s, y + 1.5 * s], [x - 0.4 * s, y - 2 * s], [x + 0.5 * s, y - 0.6 * s], [x + 1.3 * s, y + 1.5 * s]], tw ? 1 : 0.7);
    if (tw) r.text("*", x + 1.4 * s, y - 2.2 * s, 0.45, 0.9);
  }
  const sw = Math.sin(t / 4) * 1.2;
  r.line([[50, 4.2], [50 + sw, 8]], 0.1, 0.6);
  r.rect(49 + sw, 8, 51 + sw, 10.4, 0.5);
  r.disk(50 + sw, 9.2, 0.6 + noise(1, t, 1) * 0.2, 1);
  r.poly([[45, 36], [59, 36], [57.5, 42], [46.5, 42]], 0.3);
  r.frame(46.6, 37, 57.4, 41, 0.3, 0.5);
  r.disk(48.5, 42.6, 1.2, 0.6);
  r.disk(55.5, 42.6, 1.2, 0.6);
  const sign = [52, 39];
  const cx = 25;
  const low = mood === "sleep";
  const gy = 42.5;
  const by = low ? 37 : 33.5;
  for (let k = 0; k < 4; k++) r.ellipse(cx + 5 + k * 2.6, by - 0.5 + k * 0.6, 3.6 - k * 0.5, 2.6 - k * 0.3, 0.8 - k * 0.06);
  for (let k = 0; k < 3; k++) r.line([[cx + 6.2 + k * 2.6, by - 2.4 + k * 0.6], [cx + 6.6 + k * 2.6, by + 1.8 + k * 0.6]], 0.14, 0.4);
  for (let k = 0; k < 3; k++) {
    for (const s of [-1, 1]) {
      const hx2 = cx + 1 + k * 2.4;
      const kneeX = hx2 + s * (4 + k) - (s < 0 ? 0 : 0);
      const kneeY = by - (low ? 0.5 : 3) - k * 0.3;
      const footX = hx2 + s * (6.5 + k * 1.2);
      const step2 = mood === "watch" ? Math.sin(t + k + s) * 0.6 : 0;
      r.line([[hx2, by + 0.5], [kneeX, kneeY], [footX + step2, gy - 0.2]], 0.32, 0.72);
    }
  }
  r.ellipse(cx, by - 1, 4.6, 3.4, 0.86);
  r.line([[cx - 2, by - 3.2], [cx + 2.6, by - 3.6]], 0.15, 0.45);
  const up = mood === "happy" ? 1 : mood === "sleep" ? -0.6 : 0;
  for (const s of [-1, 1]) {
    const sway = Math.sin(t / 3 + s) * (mood === "watch" ? 1.2 : 0.5);
    const sh = [cx + s * 3, by - 3];
    const el = [cx + s * 7.5, by - 9 - up * 4 + sway];
    const tip = [cx + s * (4.5 - up * 2), by - 15 - up * 5 + sway];
    r.line([sh, el], 0.75, 0.86);
    r.poly([el, [el[0] + s * 1.6, el[1] - 2], [tip[0] + s * 0.6, tip[1] - 0.4], tip, [el[0] - s * 0.6, el[1] - 1.2]], 0.92);
    r.line([[el[0] + s * 0.6, el[1] - 1.4], [tip[0] + s * 0.2, tip[1] + 0.8]], 0.1, 0.35);
  }
  const hx = cx - 4.6;
  const hy = by - 3;
  r.ellipse(hx, hy, 2.8, 2.4, 0.88);
  const open = mood === "sleep" ? 0 : (t % 6 < 2 ? 1 : 0.2) + (mood === "happy" ? 0.6 : 0);
  for (const s of [-1, 1]) {
    r.line([[hx - 1.6, hy + s * 0.9], [hx - 4, hy + s * (1.6 + open)], [hx - 5.2, hy + s * (0.5 + open * 0.4)]], 0.32, 0.92);
    const fx = Math.sin(t / 2 + s) * 1;
    r.line([[hx - 0.6, hy - 1.8], [hx - 2.6 + fx, hy - 6 - s], [hx - 5 + fx, hy - 7.6 - s * 0.6]], 0.13, 0.7);
  }
  if (mood === "sleep") {
    r.line([[hx - 1.4, hy - 0.6], [hx + 0.2, hy - 0.4]], 0.15, 0);
    zzz(r, hx + 3, hy - 5, t);
  } else {
    r.disk(hx - 0.9, hy - 0.6, 1.1, 0.35);
    r.disk(hx - 1.2 + (mood === "watch" ? Math.sin(t) * 0.3 : 0), hy - 0.9, 0.35, 0);
  }
  return sign;
};
function skull(r, x, y, k, dir = 1, v = 0.8) {
  const bone = { v, amb: 0.5, spec: 0.3 };
  ball(r, x, y, 1.5 * k, 1.35 * k, bone);
  ball(r, x + dir * 0.35 * k, y + 1.1 * k, 0.95 * k, 0.6 * k, bone);
  r.disk(x + dir * 0.05 * k, y + 0.15 * k, 0.42 * k, 0);
  r.disk(x + dir * 0.85 * k, y + 0.15 * k, 0.36 * k, 0);
  r.disk(x + dir * 0.5 * k, y + 0.75 * k, 0.18 * k, 0);
}
var mage = (r, { st, t, mood, p }) => {
  const F = 39.5;
  const sleep = mood === "sleep";
  const happy = mood === "happy";
  for (let row = 0; row < 7; row++) {
    const y = 3 + row * 5.2;
    r.line([[-1, y], [65, y]], 0.1, 0.16);
    for (let k = 0; k < 9; k++) {
      const x = (row % 2 ? 3.5 : 0) + k * 7.5 + noise(k, row, 13) * 1.2;
      r.line([[x, y], [x, y + 5.2]], 0.1, 0.16);
    }
  }
  const W2 = [[4, 29], [4, 11]];
  for (let k = 0; k <= 10; k++) W2.push([8.5 + Math.cos(Math.PI - k / 10 * Math.PI) * 4.5, 11 - Math.sin(k / 10 * Math.PI) * 5.5]);
  W2.push([13, 29]);
  r.poly(W2, 0);
  r.line([...W2, W2[0]], 0.55, 0.5);
  r.line([[8.5, 5.5], [8.5, 29]], 0.28, 0.4);
  stars(r, st, t, (x, y) => x > 4.8 && x < 12.2 && y > 6 && y < 28.4 && Math.hypot(x - 10.4, y - 11) > 2.4, 8, 28);
  moon(r, 10.4, 11, 1.75, p, 0.6);
  r.rect(3, 29, 14, 30.2, 0.4);
  r.rect(50, 19.6, 64.5, 20.6, 0.45);
  skull(r, 57, 16.4, 2.3, -1, 0.78);
  r.rect(-1, F, 65, HH + 1, 0.07);
  const ccx = 30;
  const ccy = F + 2;
  const RX = 21;
  const RY = 2.3;
  const pulse = 0.5 + 0.5 * Math.sin(t / 2);
  r.ellipse(ccx, ccy, RX + 0.8, RY + 0.55, happy ? 0.45 + pulse * 0.2 : 0.24);
  r.ellipse(ccx, ccy, RX, RY, 0.03);
  const lit2 = Math.round(Math.min(1, p) * 10);
  for (let k = 0; k < 10; k++) {
    const a = k / 10 * Math.PI * 2 + 0.3;
    const on = k < lit2 && !sleep;
    r.text(k % 3 === 0 ? "*" : k % 3 === 1 ? "+" : "x", ccx + Math.cos(a) * (RX - 2.5), ccy + Math.sin(a) * (RY - 0.6), 0.55, on ? happy ? 0.9 + pulse * 0.1 : 0.95 : 0.3);
  }
  const cdx = 47;
  tube2(r, [cdx, F], [cdx, 24.5], 0.45, 0.35, { v: 0.6, amb: 0.5, spec: 0.4 });
  ball(r, cdx, F - 0.3, 2, 0.6, { v: 0.5 });
  r.line([[cdx - 3, 23.2], [cdx - 2.6, 24.6], [cdx, 25], [cdx + 2.6, 24.6], [cdx + 3, 23.2]], 0.28, 0.6);
  [cdx - 3, cdx, cdx + 3].forEach((x, k) => {
    const top = k === 1 ? 20.2 : 21.2;
    tube2(r, [x, 23.3 - (k === 1 ? 1.2 : 0)], [x, top], 0.42, 0.4, { v: 0.85, amb: 0.6 });
    if (sleep) {
      const ph = (t + k * 3) % 8;
      r.disk(x + Math.sin(ph) * 0.4, top - 1 - ph * 0.6, 0.25, 0.4);
      return;
    }
    const fl = noise(k, t, 5);
    ball(r, x + (fl - 0.5) * 0.3, top - 1 - fl * 0.3, 0.42, 0.85 + fl * 0.3, { v: 1, amb: 0.9 });
  });
  skull(r, 54, F - 2.4, 1.8, -1, 0.66);
  const lx = 36;
  tube2(r, [lx, F], [lx, 27], 0.75, 0.6, { v: 0.55, amb: 0.5 });
  ball(r, lx, F - 0.3, 2.4, 0.7, { v: 0.45 });
  const top0 = [lx - 5.4, 26.2];
  const top1 = [lx + 5.4, 23.6];
  panel(r, [top0, top1, [top1[0], top1[1] + 1.3], [top0[0], top0[1] + 1.3]], [0.1, -0.7, 1], { v: 0.6, amb: 0.5 });
  const bx = lx;
  const by = 23.9;
  const lift = happy ? -0.4 : 0;
  const pageL = [[bx, by + lift], [bx - 5.6, by + 1.2], [bx - 5.6, by - 2.5], [bx, by - 3.9 + lift]];
  const pageR = [[bx, by + lift], [bx + 5.6, by - 1.2], [bx + 5.6, by - 4.8], [bx, by - 3.9 + lift]];
  r.poly([[bx - 6, by + 1.6], [bx + 6, by - 0.9], [bx + 6, by - 5.1], [bx - 6, by - 2.8]], 0.22);
  panel(r, pageL, [-0.2, -0.6, 1], { v: 0.9, amb: 0.7 }, (x) => 0.82 + 0.18 * Math.sin(x * 5));
  panel(r, pageR, [0.2, -0.6, 1], { v: 0.96, amb: 0.7 }, (x) => 0.82 + 0.18 * Math.sin(x * 5));
  r.line([[bx, by - 3.9 + lift], [bx, by + lift]], 0.12, 0.3);
  const every = mood === "watch" ? 7 : 16;
  const fp = t % every;
  if (!sleep && !happy && fp < 3) {
    const w = Math.cos((fp + 0.5) / 3 * Math.PI) * 5.2;
    panel(r, [[bx, by], [bx + w, by - Math.sign(w) * 1.2 - 0.8], [bx + w, by - Math.sign(w) * 1.2 - 4.4], [bx, by - 3.9]], [w > 0 ? 0.4 : -0.4, -0.5, 1], { v: 1, amb: 0.8 });
  }
  const sign = [bx + 0.3, by - 1.9];
  const cx = 24;
  const br = Math.sin(t / 2.8) * 0.2;
  const bow = sleep ? 1.8 : 0;
  const robe = { v: 0.62, amb: 0.4, spec: 0.18 };
  const robeFar = { v: 0.42, amb: 0.55 };
  const skin = { v: 0.85, amb: 0.55, spec: 0.15 };
  const hair = { v: 1, amb: 0.7 };
  shadow(r, cx + 1, F + 0.3, 7, 0.7);
  const shY = 20.2 + br;
  const nearSh = [cx + 1.4, shY + 0.4];
  const farSh = [cx + 2.8, shY - 0.6];
  const back = new Figure(r, 0.4);
  if (happy) back.limb([farSh, [cx + 6, shY - 4.5], [cx + 7.5, shY - 9.5]], [1.3, 1.1, 0.9], robeFar);
  else back.limb([farSh, [cx + 5.6, shY + 2.2], [bx + 2.2, by - 3.2]], [1.3, 1.1, 0.85], robeFar);
  back.draw();
  const body = new Figure(r, 0.5);
  body.tube([cx + 0.6, shY + 0.6], [cx - 0.4, F - 1.6], 3.1, 5.4, robe).ball(cx - 0.4, F - 1.2, 5.6, 1.3, robe).ball(cx + 0.8, shY + 0.4, 3.8, 2.2, robe).ball(cx - 0.6, shY - 1.2, 1.9, 2.1, robeFar);
  body.draw();
  const hx = cx + 1.6 + bow * 0.8;
  const hy = 15.6 + br + bow;
  const head = new Figure(r, 0.45);
  head.ball(hx, hy, 2.1, 2.4, skin).ball(hx + 1.9, hy + 0.4, 0.55, 0.5, skin).then(() => {
    const sway = Math.sin(t / 3) * 0.2;
    panel(r, [[hx - 1.9, hy - 1.6], [hx + 0.6, hy - 2.5], [hx - 0.3, hy - 0.4], [hx - 1.4, hy + 3], [hx - 2.6 + sway, hy + 6.5], [hx - 3.4 + sway, hy + 4]], [-0.3, -0.4, 1], hair, (x, y) => 0.75 + 0.25 * Math.sin(y * 3 + x));
    panel(r, [[hx - 0.1, hy + 1.4], [hx + 1.9, hy + 1.3], [hx + 1.9 + sway, hy + 4.6], [hx + 1.2 + sway, hy + 7.4], [hx + 0.2 + sway, hy + 4.2]], [0.2, -0.3, 1], hair, (x, y) => 0.8 + 0.2 * Math.sin(x * 4 + y));
    r.line([[hx + 0.9, hy + 1.8], [hx + 1.1 + sway, hy + 6.4]], 0.1, 0.55);
    r.line([[hx + 0.4, hy - 0.5], [hx + 1.8, hy - 0.3]], 0.16, 0.08);
    if (sleep) r.line([[hx + 0.6, hy + 0.1], [hx + 1.5, hy + 0.2]], 0.12, 0.08);
    else {
      r.disk(hx + 1.1, hy + 0.1, 0.38, 0);
      r.disk(hx + 1.25, hy + 0.05, 0.16, mood === "watch" ? 1 : 0.85);
    }
  });
  head.draw();
  const arm = new Figure(r, 0.45);
  const trace = mood === "watch" ? Math.sin(t * 1.3) * 1.6 : 0;
  const hand = happy ? [cx + 3, shY - 10] : sleep ? [bx - 3.6, by + 0.6] : [bx - 3 + trace, by - 1.3 + trace * 0.25];
  const elbow = happy ? [cx + 0.2, shY - 4.6] : [cx + 2.6, shY + 5];
  arm.ball(nearSh[0], nearSh[1], 2.2, 2, robe).limb([nearSh, elbow, [hand[0] - 1, hand[1] + 0.3]], [1.6, 1.5, 1.6], robe).ball(hand[0], hand[1], 0.7, 0.55, skin).draw();
  if (happy) {
    for (let k = 0; k < 7; k++) {
      const a = -Math.PI / 2 + (k - 3) * 0.32 + Math.sin(t * 0.5) * 0.05;
      const L2 = 4 + (t + k) % 3 * 1.4;
      r.line([[bx + Math.cos(a) * 2.5, by - 3 + Math.sin(a) * 2.5], [bx + Math.cos(a) * (2.5 + L2), by - 3 + Math.sin(a) * (2.5 + L2)]], 0.16, 0.95);
    }
    for (let k = 0; k < 5; k++) {
      const ph = (t * 0.7 + k * 2.3) % 9;
      r.text(k % 2 ? "*" : "+", bx - 4 + k * 2 + Math.sin(ph + k) * 0.6, by - 6 - ph * 1.3, 0.6, ph < 6 ? 0.98 : 0.5);
    }
  }
  if (sleep) zzz(r, hx + 2.5, hy - 4, t);
  return sign;
};
function bookshelf(r, x0, x1, y0, rows) {
  const H3 = 5.4;
  r.rect(x0 - 0.6, y0 - 0.6, x1 + 0.6, y0 + rows * H3 + 0.4, 0.06);
  for (let row = 0; row < rows; row++) {
    const base = y0 + (row + 1) * H3;
    r.rect(x0 - 0.6, base - 0.5, x1 + 0.6, base + 0.4, 0.3);
    let x = x0;
    for (let k = 0; x < x1 - 0.8; k++) {
      const w = 0.9 + noise(k, row, 3) * 0.9;
      const h = 3.2 + noise(k, row, 7) * 1.6;
      const lean = noise(k, row, 9) > 0.9 ? 0.7 : 0;
      const v = 0.16 + noise(k, row, 5) * 0.24;
      r.poly([[x, base - 0.5], [x + w, base - 0.5], [x + w + lean, base - 0.5 - h], [x + lean, base - 0.5 - h]], v);
      if (w > 1.3) r.line([[x + w / 2 + lean * 0.5, base - 1.4], [x + w / 2 + lean * 0.5, base - h + 0.4]], 0.08, Math.min(0.6, v + 0.18));
      x += w + 0.15;
    }
  }
  r.rect(x0 - 0.9, y0 - 0.9, x0 - 0.3, y0 + rows * H3 + 0.4, 0.35);
  r.rect(x1 + 0.3, y0 - 0.9, x1 + 0.9, y0 + rows * H3 + 0.4, 0.35);
}
var wizard = (r, { st, t, mood, p }) => {
  const F = 40;
  const sleep = mood === "sleep";
  const happy = mood === "happy";
  const watch = mood === "watch";
  bookshelf(r, 0.5, 13, 9, 5);
  bookshelf(r, 51, 63.5, 9, 5);
  const wx = 32;
  const wy = 17;
  const WR = 12;
  r.disk(wx, wy, WR + 0.9, 0.42);
  r.disk(wx, wy, WR, 0);
  stars(r, st, t, (x, y) => Math.hypot(x - wx, y - wy) < WR - 0.8 && Math.hypot(x - 41, y - 10) > 3, 14, 30);
  moon(r, 41, 10, 2.2, p, 0.6);
  r.line([[wx - WR, wy], [wx + WR, wy]], 0.22, 0.4);
  r.line([[wx, wy - WR], [wx, wy + WR]], 0.22, 0.4);
  r.rect(-1, F, 65, HH + 1, 0.07);
  for (let k = 0; k < 6; k++) r.line([[-1, F + 0.9 + k * 0.9], [65, F + 0.9 + k * 0.9]], 0.06, 0.13);
  const cx = 30;
  const br = Math.sin(t / 2.8) * 0.2;
  const nod = sleep ? 0.9 : 0;
  const Z = 1.15;
  r.push();
  r.scaleAround(Z, cx, F);
  const robe = { v: 0.55, amb: 0.4, spec: 0.15 };
  const robeDark = { v: 0.4, amb: 0.45 };
  const skin = { v: 0.85, amb: 0.55, spec: 0.12 };
  const white = { v: 1, amb: 0.75 };
  shadow(r, cx, F + 0.35, 9, 0.8);
  const sx = cx + 10.5;
  const orbY = 11.5 + br;
  const pulse = 0.5 + 0.5 * Math.sin(t / 1.6);
  tube2(r, [sx, F + 0.2], [sx - 0.3, orbY + 1.6], 0.5, 0.42, { v: 0.5, amb: 0.5, spec: 0.2 });
  r.line([[sx - 1.2, orbY + 2.6], [sx - 0.3, orbY + 1.4], [sx + 0.9, orbY + 2.6]], 0.22, 0.55);
  const glow = sleep ? 0.12 : 0.2 + Math.min(1, p) * 0.25 + (happy ? pulse * 0.25 : 0);
  r.disk(sx - 0.3, orbY, 3 + Math.min(1, p) * 0.8, glow);
  ball(r, sx - 0.3, orbY, 1.55, 1.55, { v: sleep ? 0.6 : 1, amb: 0.75, spec: 0.6 });
  if (happy) {
    for (let k = 0; k < 8; k++) {
      const a = k / 8 * Math.PI * 2 + t * 0.15;
      const L2 = 2.6 + (t + k) % 3 * 0.9;
      r.line([[sx - 0.3 + Math.cos(a) * 2.3, orbY + Math.sin(a) * 2.3], [sx - 0.3 + Math.cos(a) * (2.3 + L2), orbY + Math.sin(a) * (2.3 + L2)]], 0.14, 0.95);
    }
  } else if (watch && !sleep) {
    for (let k = 0; k < 3; k++) {
      const ph = (t * 0.8 + k * 2.1) % 6;
      r.disk(sx - 0.3 + Math.sin(ph * 1.7 + k) * 1.2, orbY - 2 - ph * 1.1, 0.28, ph < 4 ? 0.95 : 0.5);
    }
  }
  const shY = 23 + br;
  const body = new Figure(r, 0.5);
  body.tube([cx, shY + 0.5], [cx, F - 1.4], 4.2, 7.6, robe).ball(cx, F - 1, 7.8, 1.3, robe).ball(cx, shY + 0.6, 5, 2.3, robe).then(() => {
    for (const dx of [-4.2, -1.6, 1.8, 4.6]) r.line([[cx + dx * 0.55, shY + 9], [cx + dx, F - 0.8]], 0.12, 0.3);
    r.rect(cx - 4.4, shY + 8.2, cx + 4.4, shY + 9.1, 0.3);
    ball(r, cx, shY + 8.65, 0.8, 0.7, { v: 0.95, amb: 0.6, spec: 0.6 });
    for (let k = 0; k < 7; k++) r.disk(cx - 6 + k * 2, F - 2 + k % 2 * 0.5, k % 2 ? 0.28 : 0.38, 0.85);
  });
  body.draw();
  const hx = cx;
  const hy = 18.6 + br + nod;
  const tilt = sleep ? 0.12 : 0;
  const head = new Figure(r, 0.45);
  head.ball(hx, hy, 2.5, 2.7, skin).then(() => {
    const look = watch ? 0.45 : 0;
    const blink = !sleep && !happy && t % 23 === 0;
    for (const ex of [-0.95, 0.95]) {
      if (sleep || blink) r.line([[hx + ex - 0.45, hy + 0.1], [hx + ex + 0.45, hy + 0.1]], 0.12, 0.08);
      else if (happy) r.line([[hx + ex - 0.5, hy + 0.25], [hx + ex, hy - 0.2], [hx + ex + 0.5, hy + 0.25]], 0.13, 0.08);
      else {
        r.disk(hx + ex, hy + look * 0.4, 0.46, 0.02);
        r.disk(hx + ex + 0.12, hy - 0.1 + look * 0.5, 0.17, 1);
      }
      r.line([[hx + ex * 1.55, hy - 0.55], [hx + ex * 0.45, hy - 0.95]], 0.26, 1);
    }
    ball(r, hx, hy + 0.9, 0.55, 0.65, skin);
    const sway = Math.sin(t / 3) * 0.25;
    panel(r, [[hx - 2.6, hy + 0.4], [hx - 1.2, hy + 1.6], [hx + 1.2, hy + 1.6], [hx + 2.6, hy + 0.4], [hx + 2.4, hy + 4], [hx + 1.2 + sway, hy + 9.5], [hx + sway * 0.6, hy + 11.6], [hx - 1.2 + sway, hy + 9.5], [hx - 2.4, hy + 4]], [0, -0.2, 1], white, (x, y) => 0.78 + 0.22 * Math.sin(x * 3.2 + y * 0.8));
    for (const dx of [-1.2, 0, 1.2]) r.line([[hx + dx, hy + 2.6], [hx + dx * 0.6 + sway, hy + 8.6]], 0.08, 0.6);
    r.line([[hx - 1.9, hy + 2.1], [hx - 0.3, hy + 1.6], [hx, hy + 1.75], [hx + 0.3, hy + 1.6], [hx + 1.9, hy + 2.1]], 0.3, 1);
  });
  head.draw();
  const brimY = hy - 2.2;
  const tipX = hx + 3.4 + (sleep ? 2.2 : Math.sin(t / 4) * 0.3);
  const tipY = brimY - 10 + (sleep ? 2 : 0);
  const cone = [[hx - 3.4, brimY], [hx - 1.6, brimY - 4.2], [hx - 0.2, brimY - 7.2], [hx + 1.4, brimY - 9], [tipX, tipY], [hx + 1.6, brimY - 6.7], [hx + 2.4, brimY - 3.7], [hx + 3.4, brimY]];
  const hatM = { v: 0.62, amb: 0.4 };
  r.poly(cone.map(([x, y]) => [x + (x - hx) * 0.1, y + 0.4]), 0);
  r.ellipse(hx, brimY + 0.35, 6.4, 1.5, 0);
  panel(r, cone, [-0.25 - tilt, -0.2, 1], hatM, (x, y) => 0.7 + 0.3 * Math.cos((x - hx) * 0.7 + y * 0.05));
  ball(r, hx, brimY + 0.2, 6, 1.15, { v: 0.66, amb: 0.4, spec: 0.2 });
  r.rect(hx - 3.2, brimY - 1.4, hx + 3.2, brimY - 0.5, 0.3);
  r.disk(hx - 1.1, brimY - 4.6, 0.42, 1);
  r.disk(hx + 0.9, brimY - 6.6, 0.32, 0.95);
  r.disk(hx + 1.5, brimY - 3, 0.26, 0.9);
  r.disk(hx - 0.2, brimY - 2.6, 0.55, 0.95);
  r.disk(hx + 0.1, brimY - 2.75, 0.45, 0.62);
  const by = sleep ? shY + 9.5 : shY + 5.8;
  const bw = 4.6;
  const sleeves = new Figure(r, 0.45);
  for (const side of [-1, 1]) {
    const sh = [cx + side * 4.4, shY + 0.6];
    const el = [cx + side * 6.6, shY + 5.2];
    const hand = [cx + side * (bw + 0.4), by + 0.6];
    sleeves.limb([sh, el, hand], [1.9, 2.2, 2.4], side < 0 ? robe : robeDark);
  }
  sleeves.draw();
  const bk = new Figure(r, 0.4);
  bk.then(() => {
    r.rect(cx - bw, by - 3.2, cx + bw, by + 3.2, 0.3);
    r.frame(cx - bw + 0.5, by - 2.7, cx + bw - 0.5, by + 2.7, 0.22, 0.6);
    r.rect(cx - bw + 0.2, by - 3.7, cx + bw - 0.2, by - 3.2, sleep ? 0.6 : 0.97);
    r.line([[cx, by - 3.6], [cx, by + 3.2]], 0.14, 0.12);
    if (watch) {
      r.disk(cx + Math.sin(t) * 1.2, by - 4.4, 0.25, 0.8);
    }
  });
  bk.draw();
  for (const side of [-1, 1]) ball(r, cx + side * (bw + 0.1), by + 0.4, 0.85, 1, skin);
  if (sleep) zzz(r, hx - 7, hy - 7, t);
  if (happy) {
    for (let k = 0; k < 6; k++) {
      const a = t * 0.35 + k / 6 * Math.PI * 2;
      const x = cx + Math.cos(a) * 11;
      const y = 22 + Math.sin(a) * 5;
      r.disk(x, y, 0.45, 1);
      r.line([[x - 1, y], [x + 1, y]], 0.12, 0.9);
      r.line([[x, y - 1], [x, y + 1]], 0.12, 0.9);
    }
  }
  r.pop();
  return [cx, F + (by + 0.2 - F) * Z];
};
var lich = (r, { st, t, mood, p }) => {
  const F = 40;
  const sleep = mood === "sleep";
  const happy = mood === "happy";
  const watch = mood === "watch";
  const ax = 32;
  const archTop = 6;
  const A = [[ax - 9, F]];
  for (let k = 0; k <= 12; k++) A.push([ax - 9 + k / 12 * 18, archTop + 9 - Math.sin(k / 12 * Math.PI) * 9]);
  A.push([ax + 9, F]);
  r.poly(A, 0.05);
  r.line(A, 0.7, 0.3);
  stars(r, st, t, (x, y) => Math.abs(x - ax) < 7.5 && y > archTop + 2 && y < 30 && Math.hypot(x - (ax + 3.5), y - 11) > 2.6, 10, 30);
  moon(r, ax + 3.5, 11, 1.9, p, 0.55);
  for (const px of [6, 58]) {
    r.rect(px - 3, 2, px + 3, F, 0.2);
    for (let k = 0; k < 8; k++) r.line([[px - 3, 3 + k * 4.6], [px + 3, 3 + k * 4.6]], 0.08, 0.1);
    r.rect(px - 3.8, 1, px + 3.8, 3, 0.36);
    r.rect(px - 3.8, F - 2, px + 3.8, F, 0.36);
  }
  r.rect(-1, F, 65, HH + 1, 0.08);
  for (const [x, h] of [[13, 2.4], [15.5, 1.6], [48, 2], [50.6, 3]]) {
    tube2(r, [x, F], [x, F - h], 0.5, 0.5, { v: 0.8, amb: 0.6 });
    if (sleep) continue;
    const fl = noise(x, t, 3);
    ball(r, x + (fl - 0.5) * 0.3, F - h - 0.9, 0.36, 0.7 + fl * 0.25, { v: 1, amb: 0.9 });
  }
  const cx = 27;
  const br = Math.sin(t / 3) * 0.25;
  const Z = 1.18;
  r.push();
  r.scaleAround(Z, cx, F);
  const cloth = { v: 0.48, amb: 0.4, spec: 0.12 };
  const clothDark = { v: 0.34, amb: 0.45 };
  const bone = { v: 0.9, amb: 0.55, spec: 0.25 };
  shadow(r, cx, F + 0.35, 9, 0.8);
  const sx = cx - 8.5;
  tube2(r, [sx, F + 0.2], [sx + 0.4, 11], 0.48, 0.42, { v: 0.45, amb: 0.5 });
  skull(r, sx + 0.3, 9.4 + br * 0.5, 1.9, 1, sleep ? 0.6 : 0.85);
  if (!sleep) {
    const e = happy ? 1 : 0.6 + 0.3 * Math.sin(t / 2);
    r.disk(sx + 0.35, 9.55 + br * 0.5, 0.3, e);
    r.disk(sx + 1.95, 9.55 + br * 0.5, 0.26, e);
  }
  const shY = 21.5 + br;
  const body = new Figure(r, 0.5);
  body.tube([cx, shY + 0.5], [cx, F - 1.6], 4, 8, cloth).ball(cx, shY + 0.4, 5, 2.4, cloth).then(() => {
    const hem = [[cx - 8.6, F - 2.4]];
    for (let k = 0; k <= 10; k++) hem.push([cx - 8.6 + k * 1.72, F - 0.2 + (k % 2 ? 0.9 : 0) + Math.sin(t / 2 + k) * 0.2]);
    hem.push([cx + 8.6, F - 2.4]);
    r.poly(hem, 0.36);
    for (const dx of [-5, -2.2, 0.8, 3.6, 6]) r.line([[cx + dx * 0.4, shY + 4], [cx + dx, F - 0.5]], 0.14, 0.24);
    r.line([[cx - 3.6, shY + 1.2], [cx, shY + 3], [cx + 3.6, shY + 1.2]], 0.16, 0.7);
    ball(r, cx, shY + 3.1, 0.6, 0.5, bone);
  });
  body.draw();
  const hx = cx;
  const hy = 16.4 + br + (sleep ? 0.8 : 0);
  const hood = new Figure(r, 0.5);
  hood.ball(hx, hy, 4, 4.4, cloth).then(() => {
    ball(r, hx + 0.4, hy - 3.2, 2.3, 1.9, cloth);
    r.ellipse(hx, hy + 0.7, 2.6, 3.1, 0.02);
    r.ellipse(hx, hy + 3.6, 2.9, 0.9, 0.34);
    const look = watch ? 0.5 : 0;
    const e = sleep ? 0.3 : 1;
    for (const ex of [-0.95, 0.95]) {
      if (happy) r.disk(hx + ex + look, hy + 0.3, 0.75, 0.55);
      r.disk(hx + ex + look, hy + 0.4, sleep ? 0.22 : 0.42, e);
    }
  });
  hood.draw();
  const gx = cx + 11.5;
  const gy = sleep ? F - 1.3 : 24.5 + Math.sin(t / 2) * 0.7;
  const arms = new Figure(r, 0.45);
  const reach = sleep ? [cx + 6.2, shY + 9] : [gx - 4.6, gy + 2.4];
  arms.limb([[cx + 4.2, shY + 0.8], [cx + 6.6, shY + 4.6], reach], [1.8, 2, 2.3], clothDark).limb([[cx - 4.2, shY + 0.8], [cx - 6.6, shY + 3.8], [sx + 1, shY + 2.4]], [1.8, 2, 2.3], cloth).ball(sx + 0.8, shY + 2.4, 0.9, 1.1, bone);
  arms.draw();
  for (let k = 0; k < 4; k++) {
    const a = (sleep ? 1.2 : -0.7) + k * 0.32;
    r.line([[reach[0] + 0.7, reach[1] - 0.2], [reach[0] + 0.7 + Math.cos(a) * 1.6, reach[1] - 0.2 + Math.sin(a) * 1.6]], 0.13, 0.85);
  }
  if (!sleep) r.ellipse(gx, gy + 5.5, 3.6, 0.7, 0.18 + (happy ? 0.2 : 0));
  const lift = sleep ? 0 : -0.6;
  const pageL = [[gx, gy + 0.6], [gx - 4.2, gy + 0.2 + lift], [gx - 4.2, gy - 3.2 + lift], [gx, gy - 2.6]];
  const pageR = [[gx, gy + 0.6], [gx + 4.2, gy + 0.2 + lift], [gx + 4.2, gy - 3.2 + lift], [gx, gy - 2.6]];
  r.poly([[gx - 4.6, gy + 0.8], [gx + 4.6, gy + 0.8], [gx + 4.6, gy - 2.9], [gx - 4.6, gy - 2.9]], 0.25);
  if (sleep) {
    r.rect(gx - 4, gy - 0.6, gx + 4, gy + 1.2, 0.45);
    r.rect(gx - 4, gy - 1.2, gx + 4, gy - 0.6, 0.8);
  } else {
    panel(r, pageL, [-0.2, -0.5, 1], { v: 0.92, amb: 0.7 });
    panel(r, pageR, [0.2, -0.5, 1], { v: 0.97, amb: 0.7 });
    r.line([[gx, gy - 2.6], [gx, gy + 0.6]], 0.12, 0.3);
    for (let k = 0; k < 3; k++) r.line([[gx - 3.6, gy - 2 + k * 0.9], [gx - 0.6, gy - 1.9 + k * 0.9]], 0.08, 0.4);
    if (watch || happy) {
      for (let k = 0; k < 4; k++) {
        const ph = (t * 0.7 + k * 1.9) % 7;
        r.text(k % 2 ? "*" : "+", gx - 2.5 + k * 1.6 + Math.sin(ph + k) * 0.5, gy - 4 - ph * 1.1, 0.55, ph < 5 ? 0.98 : 0.5);
      }
    }
    if (happy) {
      for (let k = 0; k < 7; k++) {
        const a = -Math.PI / 2 + (k - 3) * 0.33;
        const L2 = 3.5 + (t + k) % 3 * 1.2;
        r.line([[gx + Math.cos(a) * 2.6, gy - 2 + Math.sin(a) * 2.6], [gx + Math.cos(a) * (2.6 + L2), gy - 2 + Math.sin(a) * (2.6 + L2)]], 0.15, 0.95);
      }
    }
  }
  if (sleep) zzz(r, hx + 3, hy - 6, t);
  r.pop();
  const sign = sleep ? [gx, gy + 0.3] : [gx + 2.1, gy - 1.2];
  return [cx + (sign[0] - cx) * Z, F + (sign[1] - F) * Z];
};
var DRAW = { wolf, raven, harpy, demon, scavenger: scavengers, crawler, mage, wizard, lich };
var WORDS3 = ["\u0441\u043B\u043E\u0432\u043E", "\u0441\u043B\u043E\u0432\u0430", "\u0441\u043B\u043E\u0432"];
var DAYS2 = ["\u0434\u0435\u043D\u044C", "\u0434\u043D\u044F", "\u0434\u043D\u0435\u0439"];
var LINES = {
  wolf: {
    streakAtRisk: ["\u0412\u043E\u043B\u043A \u0432\u043E\u0435\u0442 \u043D\u0430 \u043B\u0443\u043D\u0443: \u0441\u0435\u0440\u0438\u044F {s} \u0441\u0433\u043E\u0440\u0438\u0442 \u043A \u0440\u0430\u0441\u0441\u0432\u0435\u0442\u0443. \u041F\u0430\u0440\u0430 \u0441\u0442\u0440\u043E\u043A \u2014 \u0438 \u0441\u0442\u0430\u044F \u0441\u044B\u0442\u0430.", "\u0421\u0442\u0430\u044F \u043D\u0435 \u0431\u0440\u043E\u0441\u0430\u0435\u0442 \u0441\u0432\u043E\u0438\u0445. {s} \u043F\u043E\u0434\u0440\u044F\u0434 \u2014 \u043D\u0435 \u043E\u0442\u0434\u0430\u0432\u0430\u0439 \u0438\u0445 \u043D\u043E\u0447\u0438."],
    idle: ["{i} \u0431\u0435\u0437 \u043E\u0445\u043E\u0442\u044B. \u0412\u043E\u043B\u043A \u0438\u0441\u0445\u0443\u0434\u0430\u043B \u0438 \u0441\u043C\u043E\u0442\u0440\u0438\u0442 \u043D\u0430 \u0442\u0435\u0431\u044F \u0441 \u0443\u043A\u043E\u0440\u043E\u043C.", "\u041B\u0435\u0441 \u043C\u043E\u043B\u0447\u0438\u0442 \u0443\u0436\u0435 {i}. \u0412\u043E\u043B\u043A \u0436\u0434\u0451\u0442 \u0445\u043E\u0442\u044C \u043E\u0434\u043D\u043E\u0433\u043E \u0441\u043B\u0435\u0434\u0430 \u043D\u0430 \u0431\u0443\u043C\u0430\u0433\u0435."],
    empty: ["\u0412\u043E\u043B\u043A \u0441\u0438\u0434\u0438\u0442 \u043D\u0430 \u043A\u0430\u043C\u043D\u0435 \u0438 \u0436\u0434\u0451\u0442 \u0434\u043E\u0431\u044B\u0447\u0438. \u041F\u0435\u0440\u0432\u043E\u0435 \u0441\u043B\u043E\u0432\u043E \u2014 \u043F\u0435\u0440\u0432\u044B\u0439 \u0441\u043B\u0435\u0434.", "\u041E\u0445\u043E\u0442\u0430 \u043D\u0430\u0447\u0438\u043D\u0430\u0435\u0442\u0441\u044F \u0441 \u043E\u0434\u043D\u043E\u0433\u043E \u0448\u0430\u0433\u0430. \u0418 \u0441 \u043E\u0434\u043D\u043E\u0439 \u0441\u0442\u0440\u043E\u0447\u043A\u0438.", "\u041B\u0443\u043D\u0430 \u0432\u0437\u043E\u0448\u043B\u0430, \u0430 \u0441\u0432\u0438\u0442\u043E\u043A \u043F\u0443\u0441\u0442. \u0412\u043E\u043B\u043A \u0442\u0438\u0445\u043E \u0440\u044B\u0447\u0438\u0442."],
    start: ["\u0421\u043B\u0435\u0434 \u0432\u0437\u044F\u0442. \u0414\u043E \u0446\u0435\u043B\u0438 {rem}.", "\u0412\u043E\u043B\u043A \u043F\u043E\u0447\u0443\u044F\u043B \u0434\u043E\u0431\u044B\u0447\u0443 \u2014 \u0435\u0449\u0451 {rem}.", "\u0425\u043E\u0440\u043E\u0448\u0430\u044F \u043E\u0445\u043E\u0442\u0430 \u043D\u0430\u0447\u0438\u043D\u0430\u0435\u0442\u0441\u044F \u0442\u0430\u043A. \u041E\u0441\u0442\u0430\u043B\u043E\u0441\u044C {rem}."],
    half: ["\u0414\u043E\u0431\u044B\u0447\u0430 \u0431\u043B\u0438\u0437\u043A\u043E! \u0415\u0449\u0451 {rem}.", "\u0421\u0442\u0430\u044F \u0433\u043E\u043D\u0438\u0442 \u0437\u0432\u0435\u0440\u044F \u2014 \u043E\u0441\u0442\u0430\u043B\u043E\u0441\u044C {rem}."],
    done: ["\u0414\u043E\u0431\u044B\u0447\u0430 \u043F\u043E\u0439\u043C\u0430\u043D\u0430! \u0412\u043E\u043B\u043A \u0432\u043E\u0435\u0442 \u043D\u0430 \u043F\u043E\u043B\u043D\u0443\u044E \u043B\u0443\u043D\u0443.", "\u041D\u043E\u0440\u043C\u0430 \u0432\u0437\u044F\u0442\u0430 \u2014 {w}. \u0421\u0442\u0430\u044F \u0441\u044B\u0442\u0430.", "\u041E\u0445\u043E\u0442\u0430 \u0443\u0434\u0430\u043B\u0430\u0441\u044C. \u0412\u043E\u043B\u043A \u0434\u043E\u0432\u043E\u043B\u0435\u043D \u0438 \u0441\u043F\u043E\u043A\u043E\u0435\u043D."],
    double: ["\u0414\u0432\u043E\u0439\u043D\u0430\u044F \u0434\u043E\u0431\u044B\u0447\u0430! \u041E\u0431 \u044D\u0442\u043E\u0439 \u043E\u0445\u043E\u0442\u0435 \u0431\u0443\u0434\u0443\u0442 \u0432\u044B\u0442\u044C \u0433\u043E\u0434\u0430\u043C\u0438.", "{w} \u2014 \u0432\u043E\u0436\u0430\u043A \u0441\u0442\u0430\u0438 \u0433\u043E\u0440\u0434\u0438\u0442\u0441\u044F."],
    nogoal: ["{w} \u0441\u0435\u0433\u043E\u0434\u043D\u044F. \u0412\u043E\u043B\u043A \u043E\u0434\u043E\u0431\u0440\u0438\u0442\u0435\u043B\u044C\u043D\u043E \u0441\u043A\u0430\u043B\u0438\u0442\u0441\u044F.", "\u0423\u0436\u0435 {w} \u2014 \u0441\u043B\u0435\u0434 \u0442\u044F\u043D\u0435\u0442\u0441\u044F \u0434\u0430\u043B\u044C\u0448\u0435."]
  },
  raven: {
    streakAtRisk: ["\u0412\u043E\u0440\u043E\u043D \u043A\u0430\u0440\u043A\u0430\u0435\u0442 \u043D\u0430\u0434 \u043C\u043E\u0433\u0438\u043B\u043E\u0439 \u0441\u0435\u0440\u0438\u0438: {s} \u2014 \u0435\u0449\u0451 \u043C\u043E\u0436\u043D\u043E \u0441\u043F\u0430\u0441\u0442\u0438.", "\u041D\u0435 \u0434\u0430\u0439 \u043A\u043B\u0430\u0434\u0431\u0438\u0449\u0443 \u0437\u0430\u0431\u0440\u0430\u0442\u044C \u0441\u0435\u0440\u0438\u044E \u0432 {s}. \u041F\u0430\u0440\u0430 \u0441\u0442\u0440\u043E\u043A \u2014 \u0438 \u0432\u043E\u0440\u043E\u043D \u0437\u0430\u043C\u043E\u043B\u0447\u0438\u0442."],
    idle: ["{i} \u0442\u0438\u0448\u0438\u043D\u044B. \u0412\u043E\u0440\u043E\u043D \u0443\u0436\u0435 \u0432\u044B\u0431\u0438\u043B \u043D\u0430 \u043A\u0430\u043C\u043D\u0435: \xAB\u0417\u0434\u0435\u0441\u044C \u043F\u043E\u043A\u043E\u0438\u0442\u0441\u044F \u0432\u0434\u043E\u0445\u043D\u043E\u0432\u0435\u043D\u0438\u0435\xBB.", "\u0412\u043E\u0440\u043E\u043D \u0441\u0438\u0434\u0438\u0442 \u043D\u0430 \u043D\u0430\u0434\u0433\u0440\u043E\u0431\u0438\u0438 {i} \u043F\u043E\u0434\u0440\u044F\u0434 \u0438 \u0436\u0434\u0451\u0442. \u041D\u0430\u043F\u0438\u0448\u0438, \u043F\u043E\u043A\u0430 \u043D\u0435 \u043F\u043E\u0437\u0434\u043D\u043E."],
    empty: ["\u0412\u043E\u0440\u043E\u043D \u0441\u043C\u043E\u0442\u0440\u0438\u0442 \u043D\u0430 \u043F\u0443\u0441\u0442\u043E\u0439 \u043A\u0430\u043C\u0435\u043D\u044C. \u0412\u044B\u0441\u0435\u043A\u0438 \u043F\u0435\u0440\u0432\u043E\u0435 \u0441\u043B\u043E\u0432\u043E.", "\u041A\u0430\u0440\u0440\u0440! \u0427\u0438\u0441\u0442\u044B\u0439 \u043B\u0438\u0441\u0442 \u2014 \u043F\u043B\u043E\u0445\u0430\u044F \u043F\u0440\u0438\u043C\u0435\u0442\u0430.", "\u041C\u0451\u0440\u0442\u0432\u044B\u0435 \u043D\u0435 \u043F\u0438\u0448\u0443\u0442. \u0410 \u0442\u044B \u2014 \u0436\u0438\u0432\u043E\u0439. \u041D\u0430\u0447\u043D\u0438."],
    start: ["\u0412\u043E\u0440\u043E\u043D \u043A\u0438\u0432\u0430\u0435\u0442: \u043D\u0435\u043F\u043B\u043E\u0445\u043E. \u0414\u043E \u0446\u0435\u043B\u0438 {rem}.", "\u041D\u0430\u0434\u043F\u0438\u0441\u044C \u043F\u0440\u043E\u0441\u0442\u0443\u043F\u0430\u0435\u0442 \u043D\u0430 \u043A\u0430\u043C\u043D\u0435 \u2014 \u0435\u0449\u0451 {rem}.", "\u041A\u0430\u0440\u0440\u0440! \u041F\u0440\u043E\u0434\u043E\u043B\u0436\u0430\u0439 \u2014 {rem} \u043E\u0441\u0442\u0430\u043B\u043E\u0441\u044C."],
    half: ["\u041F\u043E\u043B\u043E\u0432\u0438\u043D\u0430 \u044D\u043F\u0438\u0442\u0430\u0444\u0438\u0438 \u0432\u044B\u0441\u0435\u0447\u0435\u043D\u0430. \u0415\u0449\u0451 {rem}.", "\u0412\u043E\u0440\u043E\u043D \u0443\u0436\u0435 \u0447\u0438\u0441\u0442\u0438\u0442 \u043F\u0435\u0440\u044C\u044F \u2014 \u043E\u0441\u0442\u0430\u043B\u043E\u0441\u044C {rem}."],
    done: ["\u041D\u0430\u0434\u043F\u0438\u0441\u044C \u0432\u044B\u0441\u0435\u0447\u0435\u043D\u0430! \u0412\u043E\u0440\u043E\u043D \u0440\u0430\u0441\u043F\u0440\u0430\u0432\u043B\u044F\u0435\u0442 \u043A\u0440\u044B\u043B\u044C\u044F.", "{w} \u2014 \u0434\u0430\u0436\u0435 \u043A\u043B\u0430\u0434\u0431\u0438\u0449\u0435 \u043E\u0436\u0438\u0432\u0438\u043B\u043E\u0441\u044C.", "\u0426\u0435\u043B\u044C \u0432\u0437\u044F\u0442\u0430. \u0412\u043E\u0440\u043E\u043D \u0443\u043B\u0435\u0442\u0430\u0435\u0442 \u0441 \u0434\u043E\u0431\u0440\u043E\u0439 \u0432\u0435\u0441\u0442\u044C\u044E."],
    double: ["\u0414\u0432\u043E\u0439\u043D\u0430\u044F \u043D\u043E\u0440\u043C\u0430! \u0412\u043E\u0440\u043E\u043D \u0440\u0430\u0437\u043D\u0435\u0441\u0451\u0442 \u044D\u0442\u0443 \u0432\u0435\u0441\u0442\u044C \u043F\u043E \u0432\u0441\u0435\u043C \u043F\u043E\u0433\u043E\u0441\u0442\u0430\u043C.", "{w} \u2014 \u043B\u0435\u0442\u043E\u043F\u0438\u0441\u044C, \u0430 \u043D\u0435 \u043D\u0430\u0434\u043F\u0438\u0441\u044C."],
    nogoal: ["{w} \u0441\u0435\u0433\u043E\u0434\u043D\u044F. \u0412\u043E\u0440\u043E\u043D \u043E\u0434\u043E\u0431\u0440\u0438\u0442\u0435\u043B\u044C\u043D\u043E \u043A\u0430\u0440\u043A\u0430\u0435\u0442.", "\u0423\u0436\u0435 {w}. \u0412\u043E\u0440\u043E\u043D \u0432\u043D\u0438\u043C\u0430\u0442\u0435\u043B\u044C\u043D\u043E \u0447\u0438\u0442\u0430\u0435\u0442."]
  },
  harpy: {
    streakAtRisk: ["\u0413\u0430\u0440\u043F\u0438\u044F \u043A\u0440\u0443\u0436\u0438\u0442 \u043D\u0430\u0434 \u0441\u0435\u0440\u0438\u0435\u0439 \u0432 {s}: \u0443\u043F\u0430\u0434\u0451\u0442 \u043A \u043D\u043E\u0447\u0438, \u0435\u0441\u043B\u0438 \u043D\u0435 \u043D\u0430\u043F\u0438\u0441\u0430\u0442\u044C.", "\u0421\u043A\u0430\u043B\u044B \u0448\u0435\u043F\u0447\u0443\u0442: {s} \u043F\u043E\u0434\u0440\u044F\u0434 \u2014 \u043D\u0435 \u0434\u0430\u0439 \u0432\u0435\u0442\u0440\u0443 \u0438\u0445 \u0441\u0434\u0443\u0442\u044C."],
    idle: ["{i} \u0431\u0435\u0437 \u0441\u043B\u043E\u0432. \u0413\u0430\u0440\u043F\u0438\u044F \u0441\u0432\u0438\u043B\u0430 \u0433\u043D\u0435\u0437\u0434\u043E \u0438\u0437 \u0442\u0432\u043E\u0438\u0445 \u043F\u0443\u0441\u0442\u044B\u0445 \u043B\u0438\u0441\u0442\u043E\u0432.", "\u0413\u0430\u0440\u043F\u0438\u044F \u0441\u043A\u0443\u0447\u0430\u0435\u0442 \u043D\u0430 \u0441\u043A\u0430\u043B\u0435 \u0443\u0436\u0435 {i}. \u0411\u0440\u043E\u0441\u044C \u0435\u0439 \u0445\u043E\u0442\u044C \u0441\u0442\u0440\u043E\u0447\u043A\u0443."],
    empty: ["\u0413\u0430\u0440\u043F\u0438\u044F \u0436\u0434\u0451\u0442 \u043D\u0430 \u0441\u043A\u0430\u043B\u0435. \u041F\u0435\u0440\u0432\u043E\u0435 \u0441\u043B\u043E\u0432\u043E \u2014 \u0438 \u043E\u043D\u0430 \u0432\u0437\u043B\u0435\u0442\u0438\u0442.", "\u0412\u0435\u0442\u0435\u0440 \u0432 \u0433\u043E\u0440\u0430\u0445 \u0441\u0432\u0438\u0441\u0442\u0438\u0442 \u043D\u0430\u0434 \u043F\u0443\u0441\u0442\u044B\u043C \u043B\u0438\u0441\u0442\u043E\u043C.", "\u0421 \u0432\u0435\u0440\u0448\u0438\u043D\u044B \u0432\u0438\u0434\u043D\u043E \u0432\u0441\u0451 \u2014 \u043A\u0440\u043E\u043C\u0435 \u0442\u0432\u043E\u0438\u0445 \u0437\u0430\u043F\u0438\u0441\u0435\u0439."],
    start: ["\u041A\u0440\u044B\u043B\u044C\u044F \u0440\u0430\u0441\u043F\u0440\u0430\u0432\u043B\u0435\u043D\u044B. \u0414\u043E \u0446\u0435\u043B\u0438 {rem}.", "\u0413\u0430\u0440\u043F\u0438\u044F \u043D\u0430\u0431\u0438\u0440\u0430\u0435\u0442 \u0432\u044B\u0441\u043E\u0442\u0443 \u2014 \u0435\u0449\u0451 {rem}.", "\u0425\u043E\u0440\u043E\u0448\u0435\u0435 \u043D\u0430\u0447\u0430\u043B\u043E. \u0415\u0449\u0451 {rem}."],
    half: ["\u041F\u043E\u043B\u043E\u0432\u0438\u043D\u0430 \u043F\u043E\u0434\u044A\u0451\u043C\u0430 \u043F\u043E\u0437\u0430\u0434\u0438. \u0415\u0449\u0451 {rem}.", "\u0412\u044B\u0448\u0435 \u043E\u0431\u043B\u0430\u043A\u043E\u0432! \u041E\u0441\u0442\u0430\u043B\u043E\u0441\u044C {rem}."],
    done: ["\u0412\u0435\u0440\u0448\u0438\u043D\u0430 \u0432\u0437\u044F\u0442\u0430! \u0413\u0430\u0440\u043F\u0438\u044F \u043A\u0440\u0438\u0447\u0438\u0442 \u043D\u0430 \u0432\u0435\u0441\u044C \u043F\u0435\u0440\u0435\u0432\u0430\u043B.", "{w} \u2014 \u0441 \u044D\u0442\u043E\u0439 \u0441\u043A\u0430\u043B\u044B \u0432\u0438\u0434\u043D\u043E \u0432\u0441\u044E \u0434\u043E\u043B\u0438\u043D\u0443.", "\u0426\u0435\u043B\u044C \u0434\u043E\u0441\u0442\u0438\u0433\u043D\u0443\u0442\u0430. \u0413\u0430\u0440\u043F\u0438\u044F \u043A\u0440\u0443\u0436\u0438\u0442 \u043E\u0442 \u0440\u0430\u0434\u043E\u0441\u0442\u0438."],
    double: ["\u0414\u0432\u043E\u0439\u043D\u0430\u044F \u043D\u043E\u0440\u043C\u0430! \u0413\u0430\u0440\u043F\u0438\u044F \u043B\u0435\u0442\u0438\u0442 \u0432\u044B\u0448\u0435 \u0433\u043E\u0440.", "{w} \u2014 \u043D\u0435\u0431\u043E \u0442\u0432\u043E\u0451."],
    nogoal: ["{w} \u0441\u0435\u0433\u043E\u0434\u043D\u044F. \u0413\u0430\u0440\u043F\u0438\u044F \u043F\u0430\u0440\u0438\u0442 \u043D\u0430\u0434 \u0442\u0432\u043E\u0438\u043C\u0438 \u0441\u0442\u0440\u043E\u043A\u0430\u043C\u0438.", "\u0423\u0436\u0435 {w}. \u0412\u0435\u0442\u0435\u0440 \u043F\u043E\u043F\u0443\u0442\u043D\u044B\u0439."]
  },
  demon: {
    streakAtRisk: ["\u0414\u0435\u043C\u043E\u043D \u043D\u0430\u043F\u043E\u043C\u0438\u043D\u0430\u0435\u0442 \u043E \u0434\u043E\u0433\u043E\u0432\u043E\u0440\u0435: \u0441\u0435\u0440\u0438\u044F {s} \u0441\u0433\u043E\u0440\u0438\u0442 \u0432 \u043F\u043E\u043B\u043D\u043E\u0447\u044C.", "\u041A\u0440\u0443\u0433 \u043F\u0440\u0438\u0437\u044B\u0432\u0430 \u0441\u043B\u0430\u0431\u0435\u0435\u0442. {s} \u043F\u043E\u0434\u0440\u044F\u0434 \u2014 \u043F\u043E\u0434\u043F\u0438\u0442\u0430\u0439 \u0435\u0433\u043E \u0441\u0442\u0440\u043E\u0447\u043A\u043E\u0439."],
    idle: ["{i} \u0431\u0435\u0437 \u0441\u043B\u043E\u0432. \u0414\u0435\u043C\u043E\u043D \u0443\u0436\u0435 \u0447\u0438\u0442\u0430\u0435\u0442 \u043F\u0443\u043D\u043A\u0442 \u0434\u043E\u0433\u043E\u0432\u043E\u0440\u0430 \u043E \u043D\u0435\u0443\u0441\u0442\u043E\u0439\u043A\u0435.", "\u0421\u0432\u0435\u0447\u0438 \u043E\u043F\u043B\u044B\u043B\u0438 \u0437\u0430 {i}. \u0414\u0435\u043C\u043E\u043D \u0437\u0430\u0441\u043A\u0443\u0447\u0430\u043B \u0432 \u043A\u0440\u0443\u0433\u0435."],
    empty: ["\u0414\u0435\u043C\u043E\u043D \u0432 \u043A\u0440\u0443\u0433\u0435 \u0436\u0434\u0451\u0442 \u043F\u0440\u0438\u043A\u0430\u0437\u0430. \u0421\u043B\u043E\u0432\u043E \u2014 \u0438 \u043E\u043D \u0441\u043B\u0443\u0436\u0438\u0442.", "\u0414\u043E\u0433\u043E\u0432\u043E\u0440 \u043F\u043E\u0434\u043F\u0438\u0441\u044B\u0432\u0430\u0435\u0442\u0441\u044F \u0447\u0435\u0440\u043D\u0438\u043B\u0430\u043C\u0438. \u041D\u0430\u0447\u043D\u0438.", "\u0421\u0432\u0435\u0447\u0438 \u0433\u043E\u0440\u044F\u0442, \u043A\u0440\u0443\u0433 \u043D\u0430\u0447\u0435\u0440\u0447\u0435\u043D. \u041D\u0435 \u0445\u0432\u0430\u0442\u0430\u0435\u0442 \u0442\u043E\u043B\u044C\u043A\u043E \u0442\u0435\u043A\u0441\u0442\u0430."],
    start: ["\u0420\u0443\u043D\u044B \u0437\u0430\u0433\u043E\u0440\u0430\u044E\u0442\u0441\u044F. \u0414\u043E \u0446\u0435\u043B\u0438 {rem}.", "\u0414\u0435\u043C\u043E\u043D \u0441\u043A\u043B\u043E\u043D\u044F\u0435\u0442 \u0433\u043E\u043B\u043E\u0432\u0443: \u043F\u0440\u043E\u0434\u043E\u043B\u0436\u0430\u0439, \u0435\u0449\u0451 {rem}.", "\u0421\u0438\u043B\u0430 \u0440\u0430\u0441\u0442\u0451\u0442 \u2014 \u043E\u0441\u0442\u0430\u043B\u043E\u0441\u044C {rem}."],
    half: ["\u041F\u043E\u043B\u043E\u0432\u0438\u043D\u0430 \u0437\u0430\u043A\u043B\u0438\u043D\u0430\u043D\u0438\u044F \u043F\u0440\u043E\u0447\u0438\u0442\u0430\u043D\u0430. \u0415\u0449\u0451 {rem}.", "\u041A\u0440\u0443\u0433 \u043F\u044B\u043B\u0430\u0435\u0442 \u2014 \u043E\u0441\u0442\u0430\u043B\u043E\u0441\u044C {rem}."],
    done: ["\u0420\u0438\u0442\u0443\u0430\u043B \u0437\u0430\u0432\u0435\u0440\u0448\u0451\u043D! \u0414\u0435\u043C\u043E\u043D \u0432 \u0432\u043E\u0441\u0442\u043E\u0440\u0433\u0435 \u043E\u0442 \u0442\u0432\u043E\u0435\u0439 \u0432\u043E\u043B\u0438.", "{w} \u2014 \u0434\u0430\u0436\u0435 \u0422\u0451\u043C\u043D\u044B\u0439 \u0411\u043E\u0433 \u0432\u043F\u0435\u0447\u0430\u0442\u043B\u0451\u043D.", "\u0426\u0435\u043B\u044C \u0432\u0437\u044F\u0442\u0430. \u0414\u0435\u043C\u043E\u043D \u0432\u0435\u0440\u043D\u043E \u0441\u043B\u0443\u0436\u0438\u0442 \u0445\u043E\u0437\u044F\u0438\u043D\u0443."],
    double: ["\u0414\u0432\u043E\u0439\u043D\u0430\u044F \u043D\u043E\u0440\u043C\u0430! \u0414\u0435\u043C\u043E\u043D \u043F\u0440\u043E\u0441\u0438\u0442 \u043F\u043E\u0432\u044B\u0448\u0435\u043D\u0438\u044F \u0434\u043E \u0430\u0440\u0445\u0438\u0434\u0435\u043C\u043E\u043D\u0430.", "{w} \u2014 \u044D\u0442\u0438\u043C \u0442\u0435\u043A\u0441\u0442\u043E\u043C \u043C\u043E\u0436\u043D\u043E \u043F\u0440\u0438\u0437\u044B\u0432\u0430\u0442\u044C \u043B\u0435\u0433\u0438\u043E\u043D\u044B."],
    nogoal: ["{w} \u0441\u0435\u0433\u043E\u0434\u043D\u044F. \u0414\u0435\u043C\u043E\u043D \u043E\u0434\u043E\u0431\u0440\u0438\u0442\u0435\u043B\u044C\u043D\u043E \u0440\u044B\u0447\u0438\u0442.", "\u0423\u0436\u0435 {w}. \u041F\u043B\u0430\u043C\u044F \u0432 \u043A\u0440\u0443\u0433\u0435 \u0440\u043E\u0432\u043D\u043E\u0435."]
  },
  scavenger: {
    streakAtRisk: ["\u041F\u0430\u0434\u0430\u043B\u044C\u0449\u0438\u043A\u0438 \u0447\u0443\u044E\u0442, \u0447\u0442\u043E \u0441\u0435\u0440\u0438\u044F \u0432 {s} \u0441\u043B\u0430\u0431\u0435\u0435\u0442. \u041D\u0435 \u0434\u0430\u0439 \u0435\u0451 \u0441\u043A\u043B\u0435\u0432\u0430\u0442\u044C!", "{s} \u043F\u043E\u0434\u0440\u044F\u0434 \u2014 \u0430 \u0441\u0442\u0430\u044F \u0443\u0436\u0435 \u043A\u0440\u0443\u0436\u0438\u0442. \u041F\u0430\u0440\u0430 \u0441\u0442\u0440\u043E\u043A, \u0438 \u043E\u043D\u0438 \u0440\u0430\u0437\u0431\u0435\u0433\u0443\u0442\u0441\u044F."],
    idle: ["{i} \u0431\u0435\u0437 \u0441\u0442\u0440\u043E\u043A. \u041F\u0430\u0434\u0430\u043B\u044C\u0449\u0438\u043A\u0438 \u0432\u044B\u043A\u043B\u0435\u0432\u0430\u043B\u0438 \u0432\u0441\u0435 \u0438\u0434\u0435\u0438 \u043D\u0430 \u043B\u0443\u0433\u0443.", "\u041B\u0443\u0433 \u043F\u0443\u0441\u0442 \u0443\u0436\u0435 {i}. \u0414\u0430\u0436\u0435 \u043F\u0430\u0434\u0430\u043B\u044C\u0449\u0438\u043A\u0438 \u0443\u0448\u043B\u0438 \u0438\u0441\u043A\u0430\u0442\u044C \u0441\u043B\u043E\u0432\u0430 \u0432 \u0434\u0440\u0443\u0433\u043E\u043C \u043C\u0435\u0441\u0442\u0435."],
    empty: ["\u041F\u0430\u0434\u0430\u043B\u044C\u0449\u0438\u043A\u0438 \u043A\u043B\u044E\u044E\u0442 \u043F\u0443\u0441\u0442\u043E\u0439 \u043B\u0443\u0433. \u0411\u0440\u043E\u0441\u044C \u0438\u043C \u043F\u0435\u0440\u0432\u043E\u0435 \u0441\u043B\u043E\u0432\u043E.", "\u0421\u0442\u0430\u044F \u0433\u043E\u043B\u043E\u0434\u043D\u0430, \u0430 \u043B\u0438\u0441\u0442 \u043F\u0443\u0441\u0442.", "\u0414\u0430\u0436\u0435 \u043F\u0430\u0434\u0430\u043B\u044C\u0449\u0438\u043A \u043D\u0430\u0445\u043E\u0434\u0438\u0442, \u0447\u0442\u043E \u043A\u043B\u044E\u043D\u0443\u0442\u044C. \u041D\u0430\u0439\u0434\u0438 \u0438 \u0442\u044B \u2014 \u043E\u0434\u043D\u0443 \u0441\u0442\u0440\u043E\u0447\u043A\u0443."],
    start: ["\u0421\u0442\u0430\u044F \u043A\u043B\u044E\u0451\u0442 \u0441 \u0430\u043F\u043F\u0435\u0442\u0438\u0442\u043E\u043C. \u0414\u043E \u0446\u0435\u043B\u0438 {rem}.", "\u0415\u0441\u0442\u044C \u0447\u0435\u043C \u043F\u043E\u0436\u0438\u0432\u0438\u0442\u044C\u0441\u044F \u2014 \u0435\u0449\u0451 {rem}.", "\u0425\u043E\u0440\u043E\u0448\u0435\u0435 \u043D\u0430\u0447\u0430\u043B\u043E. \u0415\u0449\u0451 {rem}."],
    half: ["\u041F\u043E\u043B\u043E\u0432\u0438\u043D\u0430 \u043B\u0443\u0433\u0430 \u0441\u043A\u043B\u0451\u0432\u0430\u043D\u0430. \u0415\u0449\u0451 {rem}.", "\u041F\u0430\u0434\u0430\u043B\u044C\u0449\u0438\u043A\u0438 \u0434\u043E\u0432\u043E\u043B\u044C\u043D\u043E \u0443\u0440\u0447\u0430\u0442 \u2014 \u043E\u0441\u0442\u0430\u043B\u043E\u0441\u044C {rem}."],
    done: ["\u041F\u0438\u0440 \u043D\u0430 \u043B\u0443\u0433\u0443! \u041F\u0430\u0434\u0430\u043B\u044C\u0449\u0438\u043A\u0438 \u043F\u0440\u044B\u0433\u0430\u044E\u0442 \u043E\u0442 \u0440\u0430\u0434\u043E\u0441\u0442\u0438.", "{w} \u2014 \u0441\u0442\u0430\u044F \u043D\u0430\u0435\u043B\u0430\u0441\u044C \u0434\u043E \u043E\u0442\u0432\u0430\u043B\u0430.", "\u0426\u0435\u043B\u044C \u0432\u0437\u044F\u0442\u0430. \u041F\u0430\u0434\u0430\u043B\u044C\u0449\u0438\u043A\u0438 \u0441\u044B\u0442\u044B \u0438 \u043C\u0438\u0440\u043D\u044B."],
    double: ["\u0414\u0432\u043E\u0439\u043D\u0430\u044F \u043D\u043E\u0440\u043C\u0430! \u041F\u0430\u0434\u0430\u043B\u044C\u0449\u0438\u043A\u0438 \u043D\u0435 \u043C\u043E\u0433\u0443\u0442 \u0441\u0434\u0432\u0438\u043D\u0443\u0442\u044C\u0441\u044F \u0441 \u043C\u0435\u0441\u0442\u0430.", "{w} \u2014 \u043D\u0430 \u044D\u0442\u043E\u043C \u043B\u0443\u0433\u0443 \u043F\u0438\u0440\u043E\u0432\u0430\u0442\u044C \u043D\u0435\u0434\u0435\u043B\u044E."],
    nogoal: ["{w} \u0441\u0435\u0433\u043E\u0434\u043D\u044F. \u0421\u0442\u0430\u044F \u0434\u043E\u0432\u043E\u043B\u044C\u043D\u0430.", "\u0423\u0436\u0435 {w}. \u041F\u0430\u0434\u0430\u043B\u044C\u0449\u0438\u043A\u0438 \u043A\u043B\u044E\u044E\u0442 \u0434\u0430\u043B\u044C\u0448\u0435."]
  },
  crawler: {
    streakAtRisk: ["\u041F\u043E\u043B\u0437\u0443\u043D \u0442\u043E\u0447\u0438\u0442 \u043A\u043B\u0435\u0448\u043D\u0438: \u0441\u0435\u0440\u0438\u044F \u0432 {s} \u0440\u0443\u0445\u043D\u0435\u0442, \u043A\u0430\u043A \u0441\u0442\u0430\u0440\u0430\u044F \u043A\u0440\u0435\u043F\u044C.", "{s} \u043F\u043E\u0434\u0440\u044F\u0434 \u2014 \u0443\u043A\u0440\u0435\u043F\u0438 \u0448\u0442\u043E\u043B\u044C\u043D\u044E \u043F\u0430\u0440\u043E\u0439 \u0441\u0442\u0440\u043E\u043A."],
    idle: ["{i} \u0431\u0435\u0437 \u0441\u0442\u0440\u043E\u043A. \u041F\u043E\u043B\u0437\u0443\u043D\u044B \u043E\u0431\u0436\u0438\u043B\u0438 \u043F\u0443\u0441\u0442\u044B\u0435 \u0448\u0442\u043E\u043B\u044C\u043D\u0438 \u0442\u0432\u043E\u0438\u0445 \u0437\u0430\u043C\u0435\u0442\u043E\u043A.", "\u0428\u0430\u0445\u0442\u0430 \u043C\u043E\u043B\u0447\u0438\u0442 \u0443\u0436\u0435 {i}. \u041F\u043E\u043B\u0437\u0443\u043D \u043F\u0440\u0438\u0441\u043B\u0443\u0448\u0438\u0432\u0430\u0435\u0442\u0441\u044F \u043A \u0442\u0438\u0448\u0438\u043D\u0435."],
    empty: ["\u041F\u043E\u043B\u0437\u0443\u043D-\u0432\u043E\u0438\u043D \u0441\u0442\u0435\u0440\u0435\u0436\u0451\u0442 \u043F\u0443\u0441\u0442\u0443\u044E \u0436\u0438\u043B\u0443. \u0414\u043E\u0431\u0443\u0434\u044C \u043F\u0435\u0440\u0432\u043E\u0435 \u0441\u043B\u043E\u0432\u043E.", "\u0420\u0443\u0434\u0430 \u0441\u0430\u043C\u0430 \u0441\u0435\u0431\u044F \u043D\u0435 \u0434\u043E\u0431\u0443\u0434\u0435\u0442. \u041A\u0430\u043A \u0438 \u0442\u0435\u043A\u0441\u0442.", "\u0412 \u0442\u0435\u043C\u043D\u043E\u0442\u0435 \u0448\u0430\u0445\u0442\u044B \u0449\u0451\u043B\u043A\u0430\u044E\u0442 \u0436\u0432\u0430\u043B\u0430. \u041D\u0430\u0447\u043D\u0438 \u043F\u0438\u0441\u0430\u0442\u044C."],
    start: ["\u041A\u0438\u0440\u043A\u0430 \u0437\u0432\u0435\u043D\u0438\u0442. \u0414\u043E \u0446\u0435\u043B\u0438 {rem}.", "\u0416\u0438\u043B\u0430 \u043F\u043E\u0448\u043B\u0430 \u2014 \u0435\u0449\u0451 {rem}.", "\u0425\u043E\u0440\u043E\u0448\u0435\u0435 \u043D\u0430\u0447\u0430\u043B\u043E, \u0440\u0443\u0434\u043E\u043A\u043E\u043F. \u041E\u0441\u0442\u0430\u043B\u043E\u0441\u044C {rem}."],
    half: ["\u041F\u043E\u043B\u043E\u0432\u0438\u043D\u0430 \u0440\u0443\u0434\u044B \u0432 \u0432\u0430\u0433\u043E\u043D\u0435\u0442\u043A\u0435. \u0415\u0449\u0451 {rem}.", "\u041F\u043E\u043B\u0437\u0443\u043D \u043E\u0442\u0441\u0442\u0443\u043F\u0430\u0435\u0442 \u2014 \u043E\u0441\u0442\u0430\u043B\u043E\u0441\u044C {rem}."],
    done: ["\u0412\u0430\u0433\u043E\u043D\u0435\u0442\u043A\u0430 \u043F\u043E\u043B\u043D\u0430! \u041F\u043E\u043B\u0437\u0443\u043D \u043F\u043E\u0434\u043D\u0438\u043C\u0430\u0435\u0442 \u043A\u043B\u0435\u0448\u043D\u0438 \u0432 \u0441\u0430\u043B\u044E\u0442\u0435.", "{w} \u2014 \u0431\u043E\u0433\u0430\u0442\u0430\u044F \u0436\u0438\u043B\u0430.", "\u0426\u0435\u043B\u044C \u0432\u0437\u044F\u0442\u0430. \u0428\u0430\u0445\u0442\u0430 \u0433\u0443\u0434\u0438\u0442 \u043E\u0442 \u0440\u0430\u0431\u043E\u0442\u044B."],
    double: ["\u0414\u0432\u043E\u0439\u043D\u0430\u044F \u043D\u043E\u0440\u043C\u0430! \u0411\u0430\u0440\u043E\u043D\u044B \u043F\u043E\u0437\u0430\u0432\u0438\u0434\u0443\u044E\u0442 \u0442\u0430\u043A\u043E\u0439 \u0434\u043E\u0431\u044B\u0447\u0435.", "{w} \u2014 \u0440\u0443\u0434\u044B \u0445\u0432\u0430\u0442\u0438\u0442 \u043D\u0430 \u0432\u0441\u044E \u043A\u043E\u043B\u043E\u043D\u0438\u044E."],
    nogoal: ["{w} \u0441\u0435\u0433\u043E\u0434\u043D\u044F. \u041F\u043E\u043B\u0437\u0443\u043D \u0449\u0451\u043B\u043A\u0430\u0435\u0442 \u0436\u0432\u0430\u043B\u0430\u043C\u0438 \u043E\u0434\u043E\u0431\u0440\u0438\u0442\u0435\u043B\u044C\u043D\u043E.", "\u0423\u0436\u0435 {w}. \u0416\u0438\u043B\u0430 \u043D\u0435 \u043A\u043E\u043D\u0447\u0430\u0435\u0442\u0441\u044F."]
  },
  mage: {
    streakAtRisk: ["\u041C\u0430\u0433 \u0437\u0430\u043A\u043B\u0430\u0434\u044B\u0432\u0430\u0435\u0442 \u0441\u0442\u0440\u0430\u043D\u0438\u0446\u0443: \u0441\u0435\u0440\u0438\u044F \u0432 {s} \u0434\u043E\u0433\u043E\u0440\u0438\u0442 \u0441\u043E \u0441\u0432\u0435\u0447\u043E\u0439. \u0414\u043E\u043F\u0438\u0448\u0438 \u043F\u0430\u0440\u0443 \u0441\u0442\u0440\u043E\u043A.", "{s} \u043F\u043E\u0434\u0440\u044F\u0434 \u2014 \u043D\u0435 \u0434\u0430\u0439 \u0441\u0432\u0435\u0447\u0435 \u043F\u043E\u0433\u0430\u0441\u043D\u0443\u0442\u044C, \u043F\u043E\u043A\u0430 \u043A\u043D\u0438\u0433\u0430 \u043E\u0442\u043A\u0440\u044B\u0442\u0430."],
    idle: ["{i} \u0431\u0435\u0437 \u0441\u0442\u0440\u043E\u043A. \u041C\u0430\u0433 \u043F\u0435\u0440\u0435\u0447\u0438\u0442\u0430\u043B \u0432\u0441\u044E \u043F\u043E\u043B\u043A\u0443 \u0438 \u0436\u0434\u0451\u0442 \u043D\u043E\u0432\u0443\u044E \u0433\u043B\u0430\u0432\u0443.", "\u041F\u044B\u043B\u044C \u043D\u0430 \u0441\u0442\u0440\u0430\u043D\u0438\u0446\u0430\u0445 \u0443\u0436\u0435 {i}. \u041C\u0430\u0433 \u043C\u043E\u043B\u0447\u0430 \u0436\u0434\u0451\u0442 \u043F\u0440\u043E\u0434\u043E\u043B\u0436\u0435\u043D\u0438\u044F."],
    empty: ["\u041C\u0430\u0433 \u043E\u0442\u043A\u0440\u044B\u043B \u043A\u043D\u0438\u0433\u0443, \u0430 \u0441\u0442\u0440\u0430\u043D\u0438\u0446\u0430 \u043F\u0443\u0441\u0442\u0430. \u041D\u0430\u043F\u0438\u0448\u0438 \u043F\u0435\u0440\u0432\u043E\u0435 \u0441\u043B\u043E\u0432\u043E.", "\u041A\u0430\u0436\u0434\u0430\u044F \u0432\u0435\u043B\u0438\u043A\u0430\u044F \u043A\u043D\u0438\u0433\u0430 \u043D\u0430\u0447\u0438\u043D\u0430\u043B\u0430\u0441\u044C \u0441 \u043E\u0434\u043D\u043E\u0439 \u0441\u0442\u0440\u043E\u043A\u0438.", "\u0421\u0432\u0435\u0447\u0438 \u0433\u043E\u0440\u044F\u0442, \u043F\u0435\u0440\u043E \u0433\u043E\u0442\u043E\u0432\u043E. \u041D\u0435 \u0445\u0432\u0430\u0442\u0430\u0435\u0442 \u0442\u043E\u043B\u044C\u043A\u043E \u0442\u0435\u0431\u044F."],
    start: ["\u041C\u0430\u0433 \u043A\u0438\u0432\u0430\u0435\u0442 \u0438 \u043F\u0435\u0440\u0435\u0432\u043E\u0440\u0430\u0447\u0438\u0432\u0430\u0435\u0442 \u0441\u0442\u0440\u0430\u043D\u0438\u0446\u0443. \u0415\u0449\u0451 {rem}.", "\u0427\u0435\u0440\u043D\u0438\u043B\u0430 \u043B\u043E\u0436\u0430\u0442\u0441\u044F \u0440\u043E\u0432\u043D\u043E \u2014 \u0434\u043E \u0446\u0435\u043B\u0438 {rem}.", "\u0413\u043B\u0430\u0432\u0430 \u043D\u0430\u0447\u0430\u043B\u0430\u0441\u044C. \u041E\u0441\u0442\u0430\u043B\u043E\u0441\u044C {rem}."],
    half: ["\u041F\u043E\u043B\u043A\u043D\u0438\u0433\u0438 \u043F\u0440\u043E\u0447\u0438\u0442\u0430\u043D\u043E. \u0415\u0449\u0451 {rem}.", "\u041C\u0430\u0433 \u043D\u0435 \u043C\u043E\u0436\u0435\u0442 \u043E\u0442\u043E\u0440\u0432\u0430\u0442\u044C\u0441\u044F \u2014 \u043E\u0441\u0442\u0430\u043B\u043E\u0441\u044C {rem}."],
    done: ["\u0413\u043B\u0430\u0432\u0430 \u0434\u043E\u043F\u0438\u0441\u0430\u043D\u0430! \u041C\u0430\u0433 \u0437\u0430\u043A\u0440\u044B\u0432\u0430\u0435\u0442 \u043A\u043D\u0438\u0433\u0443 \u0441 \u0443\u043B\u044B\u0431\u043A\u043E\u0439 \u0432 \u0431\u043E\u0440\u043E\u0434\u0435.", "{w} \u2014 \u0434\u043E\u0441\u0442\u043E\u0439\u043D\u043E \u0431\u0438\u0431\u043B\u0438\u043E\u0442\u0435\u043A\u0438 \u0431\u0430\u0448\u043D\u0438.", "\u0426\u0435\u043B\u044C \u0432\u0437\u044F\u0442\u0430. \u041C\u0430\u0433 \u0441\u0442\u0430\u0432\u0438\u0442 \u043A\u043D\u0438\u0433\u0443 \u043D\u0430 \u043F\u043E\u043B\u043A\u0443."],
    double: ["\u0414\u0432\u043E\u0439\u043D\u0430\u044F \u043D\u043E\u0440\u043C\u0430! \u041C\u0430\u0433 \u0437\u0430\u0432\u043E\u0434\u0438\u0442 \u0434\u043B\u044F \u0442\u0435\u0431\u044F \u043E\u0442\u0434\u0435\u043B\u044C\u043D\u0443\u044E \u043F\u043E\u043B\u043A\u0443.", "{w} \u2014 \u044D\u0442\u043E \u0443\u0436\u0435 \u043D\u0435 \u0433\u043B\u0430\u0432\u0430, \u0430 \u0446\u0435\u043B\u044B\u0439 \u0442\u043E\u043C."],
    nogoal: ["{w} \u0441\u0435\u0433\u043E\u0434\u043D\u044F. \u041C\u0430\u0433 \u043E\u0434\u043E\u0431\u0440\u0438\u0442\u0435\u043B\u044C\u043D\u043E \u0445\u043C\u044B\u043A\u0430\u0435\u0442 \u0432 \u0431\u043E\u0440\u043E\u0434\u0443.", "\u0423\u0436\u0435 {w}. \u0421\u0442\u0440\u0430\u043D\u0438\u0446\u044B \u0448\u0443\u0440\u0448\u0430\u0442 \u0434\u0430\u043B\u044C\u0448\u0435."]
  },
  wizard: {
    streakAtRisk: ["\u0417\u0432\u0435\u0437\u0434\u043E\u0447\u0451\u0442 \u0441\u0432\u0435\u0440\u044F\u0435\u0442\u0441\u044F \u0441 \u043D\u0435\u0431\u043E\u043C: \u0441\u0435\u0440\u0438\u044F \u0432 {s} \u043F\u043E\u0433\u0430\u0441\u043D\u0435\u0442 \u043A \u0440\u0430\u0441\u0441\u0432\u0435\u0442\u0443. \u041F\u0430\u0440\u0430 \u0441\u0442\u0440\u043E\u043A \u2014 \u0438 \u0437\u0432\u0435\u0437\u0434\u0430 \u0443\u0434\u0435\u0440\u0436\u0438\u0442\u0441\u044F.", "{s} \u043F\u043E\u0434\u0440\u044F\u0434 \u2014 \u043D\u0435 \u0434\u0430\u0439 \u044D\u0442\u043E\u043C\u0443 \u0441\u043E\u0437\u0432\u0435\u0437\u0434\u0438\u044E \u0440\u0430\u0441\u0441\u044B\u043F\u0430\u0442\u044C\u0441\u044F."],
    idle: ["{i} \u0431\u0435\u0437 \u0441\u0442\u0440\u043E\u043A. \u0421\u0444\u0435\u0440\u0430 \u043D\u0430 \u043F\u043E\u0441\u043E\u0445\u0435 \u043F\u043E\u0442\u0443\u0441\u043A\u043D\u0435\u043B\u0430, \u0437\u0432\u0435\u0437\u0434\u043E\u0447\u0451\u0442 \u0436\u0434\u0451\u0442.", "\u041A\u043D\u0438\u0433\u0430 \u0437\u0430\u043A\u0440\u044B\u0442\u0430 \u0443\u0436\u0435 {i}. \u041C\u0430\u0433 \u0441\u043C\u043E\u0442\u0440\u0438\u0442 \u0432 \u043E\u043A\u043D\u043E \u0438 \u0432\u0437\u0434\u044B\u0445\u0430\u0435\u0442 \u0432 \u0431\u043E\u0440\u043E\u0434\u0443."],
    empty: ["\u0417\u0432\u0435\u0437\u0434\u043E\u0447\u0451\u0442 \u0440\u0430\u0441\u043A\u0440\u044B\u043B \u043A\u043D\u0438\u0433\u0443. \u0421\u0442\u0440\u0430\u043D\u0438\u0446\u0430 \u043F\u0443\u0441\u0442\u0430 \u2014 \u0432\u043F\u0438\u0448\u0438 \u043F\u0435\u0440\u0432\u043E\u0435 \u0441\u043B\u043E\u0432\u043E.", "\u0417\u0432\u0451\u0437\u0434\u044B \u043D\u0430 \u043C\u0435\u0441\u0442\u0435, \u0441\u0444\u0435\u0440\u0430 \u0441\u0432\u0435\u0442\u0438\u0442. \u041D\u0430\u0447\u043D\u0438 \u0433\u043B\u0430\u0432\u0443.", "\u041A\u0430\u0436\u0434\u043E\u0435 \u0437\u0430\u043A\u043B\u0438\u043D\u0430\u043D\u0438\u0435 \u043D\u0430\u0447\u0438\u043D\u0430\u0435\u0442\u0441\u044F \u0441 \u043E\u0434\u043D\u043E\u0433\u043E \u0441\u043B\u043E\u0432\u0430."],
    start: ["\u0421\u0444\u0435\u0440\u0430 \u0440\u0430\u0437\u0433\u043E\u0440\u0430\u0435\u0442\u0441\u044F. \u0414\u043E \u0446\u0435\u043B\u0438 {rem}.", "\u0417\u0432\u0435\u0437\u0434\u043E\u0447\u0451\u0442 \u0434\u043E\u0432\u043E\u043B\u044C\u043D\u043E \u043A\u0438\u0432\u0430\u0435\u0442 \u2014 \u0435\u0449\u0451 {rem}.", "\u0425\u043E\u0440\u043E\u0448\u0435\u0435 \u043D\u0430\u0447\u0430\u043B\u043E. \u041E\u0441\u0442\u0430\u043B\u043E\u0441\u044C {rem}."],
    half: ["\u041F\u043E\u043B\u043D\u0435\u0431\u0430 \u043F\u0440\u043E\u0447\u0438\u0442\u0430\u043D\u043E. \u0415\u0449\u0451 {rem}.", "\u0421\u0444\u0435\u0440\u0430 \u0441\u0438\u044F\u0435\u0442 \u044F\u0440\u0447\u0435 \u2014 \u043E\u0441\u0442\u0430\u043B\u043E\u0441\u044C {rem}."],
    done: ["\u0426\u0435\u043B\u044C \u0432\u0437\u044F\u0442\u0430! \u0421\u0444\u0435\u0440\u0430 \u0432\u0441\u043F\u044B\u0445\u0438\u0432\u0430\u0435\u0442, \u0437\u0432\u0451\u0437\u0434\u044B \u043A\u0440\u0443\u0436\u0430\u0442 \u043D\u0430\u0434 \u043A\u043E\u043B\u043F\u0430\u043A\u043E\u043C.", "{w} \u2014 \u0437\u0432\u0435\u0437\u0434\u043E\u0447\u0451\u0442 \u0437\u0430\u043D\u043E\u0441\u0438\u0442 \u044D\u0442\u043E\u0442 \u0434\u0435\u043D\u044C \u0432 \u0437\u0432\u0451\u0437\u0434\u043D\u044B\u0439 \u0430\u0442\u043B\u0430\u0441.", "\u0413\u043B\u0430\u0432\u0430 \u0433\u043E\u0442\u043E\u0432\u0430. \u041C\u0430\u0433 \u043F\u043E\u0434\u043D\u0438\u043C\u0430\u0435\u0442 \u043F\u043E\u0441\u043E\u0445 \u0432 \u0442\u0432\u043E\u044E \u0447\u0435\u0441\u0442\u044C."],
    double: ["\u0414\u0432\u043E\u0439\u043D\u0430\u044F \u043D\u043E\u0440\u043C\u0430! \u0417\u0432\u0435\u0437\u0434\u043E\u0447\u0451\u0442 \u043E\u0442\u043A\u0440\u044B\u043B \u0434\u043B\u044F \u0442\u0435\u0431\u044F \u043D\u043E\u0432\u043E\u0435 \u0441\u043E\u0437\u0432\u0435\u0437\u0434\u0438\u0435.", "{w} \u2014 \u044D\u0442\u043E\u0433\u043E \u0445\u0432\u0430\u0442\u0438\u0442 \u043D\u0430 \u0446\u0435\u043B\u0443\u044E \u0437\u0432\u0451\u0437\u0434\u043D\u0443\u044E \u043A\u0430\u0440\u0442\u0443."],
    nogoal: ["{w} \u0441\u0435\u0433\u043E\u0434\u043D\u044F. \u0417\u0432\u0435\u0437\u0434\u043E\u0447\u0451\u0442 \u043E\u0434\u043E\u0431\u0440\u0438\u0442\u0435\u043B\u044C\u043D\u043E \u043F\u043E\u0433\u043B\u0430\u0436\u0438\u0432\u0430\u0435\u0442 \u0431\u043E\u0440\u043E\u0434\u0443.", "\u0423\u0436\u0435 {w}. \u0421\u0444\u0435\u0440\u0430 \u0440\u043E\u0432\u043D\u043E \u0441\u0432\u0435\u0442\u0438\u0442\u0441\u044F."]
  },
  lich: {
    streakAtRisk: ["\u0413\u043B\u0430\u0437\u0430 \u043F\u043E\u0434 \u043A\u0430\u043F\u044E\u0448\u043E\u043D\u043E\u043C \u0432\u0441\u043F\u044B\u0445\u0438\u0432\u0430\u044E\u0442: \u0441\u0435\u0440\u0438\u044F \u0432 {s} \u0443\u043C\u0440\u0451\u0442 \u0432 \u043F\u043E\u043B\u043D\u043E\u0447\u044C. \u041D\u0435 \u0434\u0430\u0439.", "{s} \u043F\u043E\u0434\u0440\u044F\u0434 \u2014 \u0433\u0440\u0438\u043C\u0443\u0430\u0440 \u0436\u0434\u0451\u0442 \u0441\u0442\u0440\u043E\u0447\u043A\u0443, \u0447\u0442\u043E\u0431\u044B \u0443\u0434\u0435\u0440\u0436\u0430\u0442\u044C \u0437\u0430\u043A\u043B\u044F\u0442\u0438\u0435."],
    idle: ["{i} \u0431\u0435\u0437 \u0441\u0442\u0440\u043E\u043A. \u0413\u0440\u0438\u043C\u0443\u0430\u0440 \u043F\u043E\u043A\u0440\u044B\u043B\u0441\u044F \u043F\u044B\u043B\u044C\u044E, \u0441\u0432\u0435\u0447\u0438 \u0434\u043E\u0433\u043E\u0440\u0435\u043B\u0438.", "\u0412 \u0441\u043A\u043B\u0435\u043F\u0435 \u0442\u0438\u0445\u043E \u0443\u0436\u0435 {i}. \u041D\u0435\u043A\u0440\u043E\u043C\u0430\u043D\u0442 \u0436\u0434\u0451\u0442, \u043D\u0435 \u043C\u0438\u0433\u0430\u044F."],
    empty: ["\u0413\u0440\u0438\u043C\u0443\u0430\u0440 \u0440\u0430\u0441\u043A\u0440\u044B\u0442, \u043D\u043E \u0441\u0442\u0440\u0430\u043D\u0438\u0446\u0430 \u043F\u0443\u0441\u0442\u0430. \u041D\u0430\u0447\u0435\u0440\u0442\u0438 \u043F\u0435\u0440\u0432\u043E\u0435 \u0441\u043B\u043E\u0432\u043E.", "\u0421\u0432\u0435\u0447\u0438 \u0433\u043E\u0440\u044F\u0442, \u0447\u0435\u0440\u0435\u043F \u043D\u0430 \u043F\u043E\u0441\u043E\u0445\u0435 \u0441\u043C\u043E\u0442\u0440\u0438\u0442. \u041F\u0438\u0448\u0438.", "\u0414\u0430\u0436\u0435 \u043C\u0451\u0440\u0442\u0432\u044B\u0435 \u0436\u0434\u0443\u0442 \u043F\u0440\u043E\u0434\u043E\u043B\u0436\u0435\u043D\u0438\u044F. \u041D\u0430\u0447\u043D\u0438."],
    start: ["\u0420\u0443\u043D\u044B \u0437\u0430\u0433\u043E\u0440\u0430\u044E\u0442\u0441\u044F \u043D\u0430 \u0441\u0442\u0440\u0430\u043D\u0438\u0446\u0430\u0445. \u0414\u043E \u0446\u0435\u043B\u0438 {rem}.", "\u041D\u0435\u043A\u0440\u043E\u043C\u0430\u043D\u0442 \u043C\u0435\u0434\u043B\u0435\u043D\u043D\u043E \u043A\u0438\u0432\u0430\u0435\u0442: \u0435\u0449\u0451 {rem}.", "\u0417\u0430\u043A\u043B\u044F\u0442\u0438\u0435 \u043D\u0430\u0431\u0438\u0440\u0430\u0435\u0442 \u0441\u0438\u043B\u0443 \u2014 \u043E\u0441\u0442\u0430\u043B\u043E\u0441\u044C {rem}."],
    half: ["\u041F\u043E\u043B\u043E\u0432\u0438\u043D\u0430 \u0440\u0438\u0442\u0443\u0430\u043B\u0430 \u043F\u043E\u0437\u0430\u0434\u0438. \u0415\u0449\u0451 {rem}.", "\u0413\u0440\u0438\u043C\u0443\u0430\u0440 \u0441\u0432\u0435\u0442\u0438\u0442\u0441\u044F \u044F\u0440\u0447\u0435 \u2014 \u043E\u0441\u0442\u0430\u043B\u043E\u0441\u044C {rem}."],
    done: ["\u0420\u0438\u0442\u0443\u0430\u043B \u0437\u0430\u0432\u0435\u0440\u0448\u0451\u043D! \u0413\u0440\u0438\u043C\u0443\u0430\u0440 \u043F\u044B\u043B\u0430\u0435\u0442, \u0433\u043B\u0430\u0437\u0430 \u043F\u043E\u0434 \u043A\u0430\u043F\u044E\u0448\u043E\u043D\u043E\u043C \u0433\u043E\u0440\u044F\u0442.", "{w} \u2014 \u0441\u043A\u043B\u0435\u043F \u0435\u0449\u0451 \u043D\u0435 \u0432\u0438\u0434\u0435\u043B \u0442\u0430\u043A\u043E\u0439 \u0441\u0438\u043B\u044B.", "\u0426\u0435\u043B\u044C \u0432\u0437\u044F\u0442\u0430. \u041D\u0435\u043A\u0440\u043E\u043C\u0430\u043D\u0442 \u0437\u0430\u043A\u0440\u044B\u0432\u0430\u0435\u0442 \u0433\u0440\u0438\u043C\u0443\u0430\u0440 \u0434\u043E \u0437\u0430\u0432\u0442\u0440\u0430."],
    double: ["\u0414\u0432\u043E\u0439\u043D\u0430\u044F \u043D\u043E\u0440\u043C\u0430! \u0427\u0435\u0440\u0435\u043F \u043D\u0430 \u043F\u043E\u0441\u043E\u0445\u0435 \u043E\u0434\u043E\u0431\u0440\u0438\u0442\u0435\u043B\u044C\u043D\u043E \u0449\u0451\u043B\u043A\u0430\u0435\u0442 \u0447\u0435\u043B\u044E\u0441\u0442\u044C\u044E.", "{w} \u2014 \u044D\u0442\u0438\u043C \u043C\u043E\u0436\u043D\u043E \u043F\u043E\u0434\u043D\u044F\u0442\u044C \u0446\u0435\u043B\u044B\u0439 \u043B\u0435\u0433\u0438\u043E\u043D \u0441\u0442\u0440\u043E\u043A."],
    nogoal: ["{w} \u0441\u0435\u0433\u043E\u0434\u043D\u044F. \u041D\u0435\u043A\u0440\u043E\u043C\u0430\u043D\u0442 \u0434\u043E\u0432\u043E\u043B\u044C\u043D\u043E \u0448\u0443\u0440\u0448\u0438\u0442 \u0441\u0442\u0440\u0430\u043D\u0438\u0446\u0430\u043C\u0438.", "\u0423\u0436\u0435 {w}. \u0420\u0443\u043D\u044B \u0442\u043B\u0435\u044E\u0442 \u0440\u043E\u0432\u043D\u043E."]
  }
};
function companionMotivation(who, st, seed = 0) {
  const set = LINES[who];
  if (who === "owl" || !set) return owlMotivation(st, seed);
  const p = progressOf(st);
  const rem = Math.max(0, st.goal - st.today);
  const w = (n) => `${n.toLocaleString("ru-RU")} ${pluralRu(n, WORDS3)}`;
  const d = (n) => `${n} ${pluralRu(n, DAYS2)}`;
  const list = st.today === 0 ? st.streak > 0 ? set.streakAtRisk : st.idleDays >= 3 && Number.isFinite(st.idleDays) ? set.idle : set.empty : st.goal <= 0 ? set.nogoal : p >= 1 ? st.today >= st.goal * 2 ? set.double : set.done : p >= 0.5 ? set.half : set.start;
  const line2 = list[Math.abs(seed) % list.length];
  return line2.replace("{w}", w(st.today)).replace("{rem}", w(rem)).replace("{s}", d(st.streak)).replace("{i}", Number.isFinite(st.idleDays) ? d(st.idleDays) : "\u043C\u043D\u043E\u0433\u043E \u0434\u043D\u0435\u0439");
}

// src/ascii-view.ts
var ASCII_BLOCK = "obsorg-ascii";
var FINE_MS = 125;
var TYPING_MS = 3e3;
var PHRASE_MS = 2e4;
var TYPE_CHARS = 3;
var GLITCH_CHARS = 2;
var GLITCH_FRONT = 6;
var NOISE = "!<>-_\\/[]{}=+*^?#%&@$~\u2591\u2592\u2593";
function scramble(text, count = Infinity, rnd2 = Math.random) {
  const chars = [...text];
  const spots = chars.map((c, i) => c.trim() ? i : -1).filter((i) => i >= 0);
  const pick = count >= spots.length ? spots : spots.sort(() => rnd2() - 0.5).slice(0, count);
  for (const i of pick) chars[i] = NOISE[Math.floor(rnd2() * NOISE.length)];
  return chars.join("");
}
var SCENES = {
  owl: "owl",
  \u0441\u043E\u0432\u0430: "owl",
  \u0441\u043E\u0432\u0443\u0448\u043A\u0430: "owl",
  plant: "plant",
  \u0440\u043E\u0441\u0442\u043E\u043A: "plant",
  \u0446\u0432\u0435\u0442\u043E\u043A: "plant",
  fire: "fire",
  \u043A\u043E\u0441\u0442\u0451\u0440: "fire",
  \u043A\u043E\u0441\u0442\u0435\u0440: "fire",
  \u043E\u0433\u043E\u043D\u044C: "fire",
  auto: "auto",
  \u0430\u0432\u0442\u043E: "auto"
};
var WHO = {
  \u0432\u043E\u043B\u043A: "wolf",
  wolf: "wolf",
  \u0432\u043E\u0440\u043E\u043D: "raven",
  \u0432\u043E\u0440\u043E\u043D\u0430: "raven",
  raven: "raven",
  \u0433\u0430\u0440\u043F\u0438\u044F: "harpy",
  harpy: "harpy",
  \u0434\u0435\u043C\u043E\u043D: "demon",
  demon: "demon",
  \u043F\u0430\u0434\u0430\u043B\u044C\u0449\u0438\u043A: "scavenger",
  \u043F\u0430\u0434\u0430\u043B\u044C\u0449\u0438\u043A\u0438: "scavenger",
  scavenger: "scavenger",
  scavengers: "scavenger",
  \u043F\u043E\u043B\u0437\u0443\u043D: "crawler",
  "\u043F\u043E\u043B\u0437\u0443\u043D-\u0432\u043E\u0438\u043D": "crawler",
  crawler: "crawler",
  \u043C\u0430\u0433: "mage",
  \u043D\u0435\u043A\u0440\u043E\u043C\u0430\u043D\u0442: "mage",
  \u043E\u0442\u0448\u0435\u043B\u044C\u043D\u0438\u043A: "mage",
  "\u043C\u0430\u0433-\u043E\u0442\u0448\u0435\u043B\u044C\u043D\u0438\u043A": "mage",
  mage: "mage",
  necromancer: "mage",
  \u0437\u0432\u0435\u0437\u0434\u043E\u0447\u0451\u0442: "wizard",
  \u0437\u0432\u0435\u0437\u0434\u043E\u0447\u0435\u0442: "wizard",
  \u0432\u043E\u043B\u0448\u0435\u0431\u043D\u0438\u043A: "wizard",
  \u043A\u043E\u043B\u043F\u0430\u043A: "wizard",
  "\u043C\u0430\u0433-\u0437\u0432\u0435\u0437\u0434\u043E\u0447\u0451\u0442": "wizard",
  wizard: "wizard",
  \u043B\u0438\u0447: "lich",
  \u043A\u0430\u043F\u044E\u0448\u043E\u043D: "lich",
  "\u043D\u0435\u043A\u0440\u043E\u043C\u0430\u043D\u0442-\u0432-\u043A\u0430\u043F\u044E\u0448\u043E\u043D\u0435": "lich",
  lich: "lich"
};
function parseCompanion(v) {
  return v ? WHO[v.trim().toLowerCase()] : void 0;
}
function parseStyle(v) {
  const k = v.trim().toLowerCase();
  if (/^(пиксел|pixel)/u.test(k)) return "pixel";
  if (/^(ascii|аски|символ|текст|text)/u.test(k)) return "ascii";
  return void 0;
}
function parseScene(v) {
  return v ? SCENES[v.trim().toLowerCase()] : void 0;
}
function sameTemplate(a, b) {
  const strip2 = (s) => s.replace(/[\d\s  ]+/g, " ").replace(/(^|\s)(слово|слова|слов|день|дня|дней)(?=[\s.,!?—]|$)/gu, "$1").replace(/\s+/g, " ");
  return strip2(a) === strip2(b);
}
var AsciiPlayer = class {
  constructor(parent, scenes, options = {}) {
    this.scenes = scenes;
    this.options = options;
    this.tick = 0;
    /** Fine steps since start (two per FRAME_MS). */
    this.sub = 0;
    /** A short glitch flash runs until this time. */
    this.glitchUntil = 0;
    /** Index into the fireworks, or -1 when not celebrating. */
    this.fw = -1;
    this.phrase = "";
    this.typed = 0;
    this.seed = NaN;
    this.clickSeed = 0;
    this.lastFrame = "";
    /** Columns of the last frame: refit the font when they change. */
    this.cols = 0;
    this.fitObs = null;
    /** The pixel-art canvas, made on first use. */
    this.px = null;
    this.el = parent.createDiv({ cls: "fh-ascii" + (options.cls ? ` ${options.cls}` : "") });
    this.pre = this.el.createEl("pre", { cls: "fh-ascii-scene", attr: { "aria-hidden": "true" } });
    const line2 = this.el.createDiv({ cls: "fh-ascii-line" });
    this.srEl = line2.createSpan({ cls: "fh-sr-only", attr: { "aria-live": "polite" } });
    this.textEl = line2.createSpan({ cls: "fh-ascii-text", attr: { "aria-hidden": "true" } });
    this.cursor = line2.createSpan({ cls: "fh-ascii-cursor", text: "\u258C", attr: { "aria-hidden": "true" } });
    this.el.setAttribute("aria-label", "\u041D\u0430\u0436\u043C\u0438\u0442\u0435 \u2014 \u0434\u0440\u0443\u0433\u0430\u044F \u0444\u0440\u0430\u0437\u0430");
    this.el.addEventListener("click", () => {
      this.clickSeed++;
      this.step(false);
    });
    if (typeof ResizeObserver !== "undefined") {
      this.fitObs = new ResizeObserver(() => this.fit());
      this.fitObs.observe(this.el);
    }
    void document.fonts?.ready.then(() => this.fit());
    const memo = options.key ? scenes.memo.get(options.key) : void 0;
    if (memo) Object.assign(this, memo);
    scenes.players.add(this);
    this.step(false);
  }
  get alive() {
    return this.el.isConnected;
  }
  dispose() {
    this.fitObs?.disconnect();
    this.fitObs = null;
  }
  /** Makes the widest line fit the player's width (the CSS size is only a first guess). */
  fit() {
    const pre = this.pre;
    const avail = this.el.clientWidth;
    if (!avail || !this.el.isConnected || this.el.hasClass("is-pixel")) return;
    pre.style.fontSize = "";
    const need = pre.scrollWidth;
    if (need > avail + 0.5) {
      const fs = parseFloat(getComputedStyle(pre).fontSize) || 9;
      pre.style.fontSize = `${Math.max(3, Math.floor(fs * avail / need * 0.98 * 100) / 100)}px`;
    }
  }
  /** The scene this player shows right now. */
  kind(st) {
    const want = this.options.scene ?? (this.scenes.setting === "off" ? "auto" : this.scenes.setting);
    return want === "auto" ? autoScene(st) : want;
  }
  /** Fireworks for a player showing this source. */
  celebrateSource(name) {
    if (this.options.source?.name === name) this.celebrate(true);
  }
  celebrate(force = false) {
    if (this.options.source && !force) return;
    if (this.scenes.animated) this.fw = 0;
  }
  /**
   * Called every FINE_MS (`advance`) or to redraw in place. Writing scenes and
   * the typewriter move on every other call; smooth sources and the glitch on each.
   */
  step(advance2 = true) {
    const src = this.options.source;
    const anim = this.scenes.animated;
    const moving = advance2 && anim;
    if (moving) this.sub++;
    const major = !moving || this.sub % 2 === 0;
    const smooth2 = !!src?.smooth;
    if (moving && (smooth2 || major)) this.tick++;
    if (!major && !smooth2) {
      this.text(moving);
      return;
    }
    const st = this.scenes.state();
    const kind = src ? null : this.kind(st);
    const who = this.options.companion ?? this.scenes.companion;
    const fireworks2 = this.fw >= 0;
    const t = anim ? this.tick : 0;
    const inScene = kind === "owl" || !!src?.fireworks;
    const style = this.options.style ?? this.scenes.style(src ? src.name : "companion");
    const pixel = style === "pixel" && (src ? !!src.pixels : kind === "owl") && (!fireworks2 || inScene);
    this.el.toggleClass("is-pixel", pixel);
    if (pixel) {
      const fwIn = fireworks2 ? this.fw : -1;
      const q = this.scenes.pixelDetail;
      const f = src ? src.pixels(t, fwIn, q) : companionPixels(who, st, t, fwIn, q);
      if (!this.px) this.px = new PixelScene(this.el, this.pre);
      this.px.draw(f, getComputedStyle(this.pre).color);
      this.lastFrame = "";
      this.cols = 0;
    } else {
      let frame;
      if (fireworks2 && inScene) {
        frame = src ? src.frame(t, this.fw) : companionFrame(who, st, t, this.fw);
      } else if (fireworks2) {
        frame = fireworkFrame(this.fw, src ? "\u0420\u0415\u041A\u041E\u0420\u0414!" : void 0);
      } else if (src) {
        frame = src.frame(t);
      } else {
        frame = kind === "owl" ? companionFrame(who, st, t) : sceneFrame(kind, st, t);
      }
      if (frame !== this.lastFrame) {
        this.pre.textContent = frame;
        this.lastFrame = frame;
        const nl = frame.indexOf("\n");
        const cols = nl < 0 ? frame.length : nl;
        if (cols !== this.cols) {
          this.cols = cols;
          this.fit();
        }
      }
    }
    if (fireworks2 && moving && major && ++this.fw >= FIREWORK_FRAMES) this.fw = -1;
    this.el.dataset.scene = fireworks2 && !inScene ? "fireworks" : src ? src.name : kind;
    if (kind === "owl") this.el.dataset.who = who;
    else delete this.el.dataset.who;
    this.el.toggleClass("is-celebrating", fireworks2);
    const seed = Math.floor(Date.now() / PHRASE_MS) + this.clickSeed;
    const phrase = src ? src.phrase(seed) : kind === "owl" ? companionMotivation(who, st, seed) : motivation(st, seed);
    if (phrase !== this.phrase) {
      const reveal = anim && this.scenes.phraseFx !== "none" && (seed !== this.seed || !sameTemplate(phrase, this.phrase));
      this.typed = reveal ? 0 : phrase.length;
      if (reveal && this.scenes.phraseFx === "glitch") this.glitchUntil = Date.now() + 320;
      this.phrase = phrase;
      this.srEl.textContent = phrase;
    }
    this.seed = seed;
    this.text(moving);
    this.cursor.toggleClass("is-hidden", !anim);
    if (this.options.key) {
      this.scenes.memo.set(this.options.key, { tick: this.tick, sub: this.sub, phrase: this.phrase, typed: this.typed, seed: this.seed, clickSeed: this.clickSeed });
    }
  }
  /** Reveals the phrase a little further and draws it (typewriter or glitch). */
  text(moving) {
    const phrase = this.phrase;
    const fx = this.scenes.phraseFx;
    const glitch = fx === "glitch" && this.scenes.animated;
    if (fx === "none" || !this.scenes.animated) this.typed = phrase.length;
    if (moving && this.typed < phrase.length) {
      const step2 = glitch ? GLITCH_CHARS : this.sub % 2 === 0 ? TYPE_CHARS : 0;
      this.typed = Math.min(phrase.length, this.typed + step2);
    }
    const now = Date.now();
    let shown = phrase.slice(0, this.typed);
    if (glitch && this.typed < phrase.length) {
      shown += scramble(phrase.slice(this.typed, this.typed + GLITCH_FRONT));
    } else if (glitch && moving && now >= this.glitchUntil && Math.random() < 1 / 110) {
      this.glitchUntil = now + 160 + Math.random() * 160;
    }
    const flash = glitch && now < this.glitchUntil;
    if (flash && this.typed >= phrase.length) shown = scramble(phrase, 1 + Math.floor(Math.random() * 3));
    this.textEl.textContent = shown;
    this.el.toggleClass("is-glitch", flash);
    this.el.toggleClass("is-typing", this.typed < phrase.length);
  }
};
var AsciiScenes = class {
  constructor(plugin) {
    this.plugin = plugin;
    this.players = /* @__PURE__ */ new Set();
    this.memo = /* @__PURE__ */ new Map();
    this.typingUntil = 0;
    this.cached = null;
    this.cachedAt = 0;
  }
  get setting() {
    return this.plugin.settings.asciiScene ?? "auto";
  }
  get companion() {
    return this.plugin.settings.companion ?? "owl";
  }
  /** Pixel-art detail: 1 = big pixels (72×45), 2 = medium (144×90), 3 = small (216×135). */
  get pixelDetail() {
    return PIXEL_DETAIL[this.plugin.settings.pixelSize] ?? 2;
  }
  /** Look of a scene: the campfire ("camp") or the writing companion. */
  style(name) {
    const s = this.plugin.settings;
    return (name === "camp" ? s.campStyle : s.companionStyle) ?? "ascii";
  }
  get phraseFx() {
    return this.plugin.settings.phraseFx ?? "glitch";
  }
  get animated() {
    return this.plugin.settings.animations && !this.plugin.motionReduced();
  }
  start() {
    const p = this.plugin;
    p.registerMarkdownCodeBlockProcessor(ASCII_BLOCK, (src, el, ctx) => {
      ctx.addChild(new AsciiBlock(el, this, src));
    });
    p.registerInterval(window.setInterval(() => this.frame(), FINE_MS));
  }
  /** Today's writing, cached for a few seconds (the timer runs 8× a second). */
  state() {
    const now = Date.now();
    if (!this.cached || now - this.cachedAt > 5e3) {
      const p = this.plugin;
      const today = todayKey();
      const stats = p.wordStats;
      this.cached = {
        today: stats[today]?.added ?? 0,
        goal: p.settings.dailyGoal,
        streak: computeStreak(stats, today, p.settings.dailyGoal),
        idleDays: idleDays(stats, today),
        hour: (/* @__PURE__ */ new Date()).getHours()
      };
      this.cachedAt = now;
    }
    return { ...this.cached, typing: now < this.typingUntil };
  }
  /** Words changed: refresh the numbers; more words → "typing" look for a moment. */
  bump(more) {
    this.cached = null;
    if (more) this.typingUntil = Date.now() + TYPING_MS;
    this.redraw();
  }
  celebrate() {
    this.cached = null;
    this.players.forEach((pl) => pl.celebrate());
  }
  celebrateSource(name) {
    this.prune();
    this.players.forEach((pl) => pl.celebrateSource(name));
  }
  /** Settings changed or similar: redraw without advancing time. */
  redraw() {
    this.cached = null;
    this.prune();
    this.players.forEach((pl) => pl.step(false));
  }
  prune() {
    for (const pl of this.players) {
      if (pl.alive) continue;
      pl.dispose();
      this.players.delete(pl);
    }
  }
  frame() {
    this.prune();
    if (!this.players.size || document.hidden || !this.animated) return;
    this.players.forEach((pl) => pl.step(true));
  }
};
var AsciiBlock = class extends import_obsidian4.MarkdownRenderChild {
  constructor(el, scenes, src) {
    super(el);
    this.scenes = scenes;
    this.src = src;
  }
  onload() {
    let scene;
    let companion;
    const take = (v) => {
      companion = parseCompanion(v);
      scene = companion ? "owl" : parseScene(v);
    };
    let style;
    for (const line2 of this.src.split("\n")) {
      const m = line2.match(/^\s*(?:сцена|scene)\s*:\s*(.+?)\s*$/iu);
      const st = line2.match(/^\s*(?:стиль|style)\s*:\s*(.+?)\s*$/iu);
      if (st) style = parseStyle(st[1]);
      else if (m) take(m[1]);
      else if (line2.trim() && !scene) take(line2);
    }
    new AsciiPlayer(this.containerEl, this.scenes, { scene, companion, style, cls: "fh-ascii-block" });
  }
  onunload() {
    this.containerEl.empty();
  }
};

// src/workout-view.ts
var import_obsidian6 = require("obsidian");

// src/health.ts
var DIET_HEADING = "\u041F\u0438\u0442\u0430\u043D\u0438\u0435";
var DIET_RE = /питани|еда(?![а-яё])|диет|рацион|калори|food|meal|diet|nutrition/i;
var NUM = "\\d+(?:[.,]\\d+)?";
var num = (s) => parseFloat(s.replace(",", "."));
var key = (s) => s.toLowerCase().replace(/ё/g, "\u0435").replace(/[*_`]/g, "").trim();
var NOT_EXERCISE = /^(вес|масса|weight|калори|ккал|kcal|calori|белк|белок|жир|углев|вода|water|бжу|pfc|завтрак|обед|ужин|перекус|полдник|еда|питани|рацион)/i;
var WEIGHT_RE = new RegExp(`^\\s*(?:[-*+]\\s+)?(?:\\[[xX]\\]\\s+)?(?:\\*\\*)?(\u0432\u0435\u0441 \u0442\u0435\u043B\u0430|\u0432\u0435\u0441|\u043C\u0430\u0441\u0441\u0430 \u0442\u0435\u043B\u0430|\u043C\u0430\u0441\u0441\u0430|body weight|weight)(?:\\*\\*)?\\s*[:=]\\s*(?:\\*\\*)?(${NUM})\\s*(?:\u043A\u0433|kg)?(?:\\*\\*)?\\s*$`, "iu");
var LINE_RE = /^\s*(?:[-*+]\s+|\d+[.)]\s+)?(?:\[([^\]]?)\]\s+)?(.+?)\s*:\s*(.+)$/u;
var KCAL_RE = new RegExp(`(${NUM})\\s*(?:\u043A\u043A\u0430\u043B|kcal|\u043A\u0430\u043B(?:\u043E\u0440\u0438[\u044F\u0438\u0439\u0435]+)?|cal)(?![\u0430-\u044F\u0451a-z])`, "giu");
function macro(text, letters, words3) {
  const a = text.match(new RegExp(`(?<![\u0430-\u044F\u0451a-z])(?:${letters}|${words3})[\u0430-\u044F\u0451a-z]*\\s*[:\\-=]?\\s*(${NUM})\\s*(?:\u0433|g)?(?![\\d])`, "iu"));
  if (a) return num(a[1]);
  const b = text.match(new RegExp(`(${NUM})\\s*(?:\u0433|g)\\s*(?:${words3})`, "iu"));
  return b ? num(b[1]) : void 0;
}
function waterOf(text) {
  const m = text.match(new RegExp(`(${NUM})\\s*(\u043B|l|\u043B\u0438\u0442\u0440[\u0430-\u044F\u0451]*|\u043C\u043B|ml|\u0441\u0442\u0430\u043A\u0430\u043D[\u0430-\u044F\u0451]*|glass(?:es)?)?(?![\u0430-\u044F\u0451a-z])`, "iu"));
  if (!m) return void 0;
  const v = num(m[1]);
  const u = (m[2] ?? "").toLowerCase();
  if (/^(мл|ml)/.test(u)) return v / 1e3;
  if (/^(стакан|glass)/.test(u)) return v * 0.25;
  if (u) return v;
  return v >= 50 ? v / 1e3 : v;
}
function emptyDay(d) {
  return d.weight === void 0 && d.kcal === void 0 && d.protein === void 0 && d.water === void 0 && !d.meals.length;
}
function parseHealth(text, heading = DIET_HEADING) {
  const lines = text.split(/\r?\n/);
  const want = key(heading);
  const out = { meals: [] };
  let i = 0;
  if (lines[0]?.trim() === "---") {
    const end = lines.findIndex((l, k) => k > 0 && /^(---|\.\.\.)\s*$/.test(l));
    if (end > 0) i = end + 1;
  }
  let section = 0;
  let fence = "";
  let kcalSum = 0;
  const sums = { protein: 0, fat: 0, carbs: 0 };
  const totals = {};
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
      if (want && title.includes(want) || DIET_RE.test(title)) section = h[1].length;
      continue;
    }
    const w = raw.match(WEIGHT_RE);
    if (w) {
      const v = num(w[2]);
      if (v >= 20 && v <= 400) out.weight = v;
      continue;
    }
    const m = raw.match(LINE_RE);
    if (m && m[1] !== void 0 && m[1].trim() === "") continue;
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
    const totalOf = (re, k) => {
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
    const p = macro(raw, "\u0431", "\u0431\u0435\u043B\u043A|\u0431\u0435\u043B\u043E\u043A|protein");
    const fa = macro(raw, "\u0436", "\u0436\u0438\u0440|fat");
    const c = macro(raw, "\u0443", "\u0443\u0433\u043B\u0435\u0432|carb");
    if (p) sums.protein += p;
    if (fa) sums.fat += fa;
    if (c) sums.carbs += c;
    if (section && /^\s*(?:[-*+]|\d+[.)])\s+/.test(raw)) {
      const label = m ? m[2].replace(/[*_`]/g, "").trim() : raw.replace(/^\s*(?:[-*+]|\d+[.)])\s+(?:\[[xX]\]\s+)?/, "").trim();
      const body = m ? rest.trim() : "";
      if (label) out.meals.push({ name: label.length > 40 ? label.slice(0, 40) + "\u2026" : label, text: body, kcal: kcal || void 0, line: i });
    }
  }
  const pick = (t, s) => t !== void 0 ? t : s > 0 ? Math.round(s * 10) / 10 : void 0;
  out.kcal = pick(totals.kcal, kcalSum);
  out.protein = pick(totals.protein, sums.protein);
  out.fat = pick(totals.fat, sums.fat);
  out.carbs = pick(totals.carbs, sums.carbs);
  if (water > 0) out.water = Math.round(water * 100) / 100;
  return out;
}
function formatMeal(name, what, kcal, p, f, c) {
  const parts = [what.trim()].filter(Boolean);
  if (kcal) parts.push(`${kcal} \u043A\u043A\u0430\u043B`);
  const m = [p ? `\u0411 ${p}` : "", f ? `\u0416 ${f}` : "", c ? `\u0423 ${c}` : ""].filter(Boolean).join(" ");
  if (m) parts.push(m);
  return `- ${name.trim() || "\u0415\u0434\u0430"}: ${parts.join(" \xB7 ") || "\u2014"}`;
}
function setWeightLine(text, heading, value, insert) {
  const v = String(Math.round(value * 10) / 10).replace(".", ",");
  const lines = text.split("\n");
  const i = lines.findIndex((l) => WEIGHT_RE.test(l));
  if (i >= 0) {
    lines[i] = lines[i].replace(new RegExp(`(\\s*[:=]\\s*(?:\\*\\*)?)${NUM}`), `$1${v}`);
    return lines.join("\n");
  }
  return insert(text, heading, `- \u0412\u0435\u0441 \u0442\u0435\u043B\u0430: ${v} \u043A\u0433`);
}
function daysBetween(a, b) {
  return Math.round((fromKey(b).getTime() - fromKey(a).getTime()) / 864e5);
}
var r1 = (x) => Math.round(x * 10) / 10;
function weightStats(log2, today, goal = 0) {
  const points = Object.keys(log2).filter((k) => k <= today && log2[k].weight !== void 0).sort().map((date) => ({ date, w: log2[date].weight }));
  if (!points.length) return null;
  const last2 = points[points.length - 1];
  const before = (days) => {
    const lim = addDays(last2.date, -days);
    for (let i = points.length - 1; i >= 0; i--) if (points[i].date <= lim) return points[i];
    return void 0;
  };
  const b7 = before(7);
  const b30 = before(30);
  const min = points.reduce((a, b) => b.w < a.w ? b : a);
  const max = points.reduce((a, b) => b.w > a.w ? b : a);
  const st = {
    current: last2.w,
    date: last2.date,
    first: points[0],
    min,
    max,
    change7: b7 ? r1(last2.w - b7.w) : void 0,
    change30: b30 ? r1(last2.w - b30.w) : void 0,
    points,
    idle: daysBetween(last2.date, today)
  };
  if (goal > 0) {
    st.goal = goal;
    st.toGoal = r1(last2.w - goal);
    const span = points[0].w - goal;
    st.progress = Math.abs(span) < 0.05 ? 1 : Math.max(0, Math.min(1, (points[0].w - last2.w) / span));
  }
  return st;
}
var ate = (d) => !!d && (d.kcal !== void 0 || d.meals.length > 0);
function dietStats(log2, today, goals) {
  const days = [];
  for (let i = 13; i >= 0; i--) {
    const date = addDays(today, -i);
    const d = log2[date];
    days.push({ date, kcal: d?.kcal, protein: d?.protein, water: d?.water });
  }
  const last7 = days.slice(-7);
  const avg = (k2) => {
    const v = last7.map((d) => d[k2]).filter((x) => x !== void 0);
    return v.length ? v.reduce((a, b) => a + b, 0) / v.length : void 0;
  };
  let streak = 0;
  let k = ate(log2[today]) ? today : addDays(today, -1);
  while (ate(log2[k]) && streak < 1e4) {
    streak++;
    k = addDays(k, -1);
  }
  const withKcal = last7.filter((d) => d.kcal !== void 0);
  return {
    today: log2[today] ?? { meals: [] },
    days,
    avgKcal: avg("kcal"),
    avgProtein: avg("protein"),
    avgWater: avg("water"),
    logged7: withKcal.length,
    streak,
    onGoal7: goals.kcal > 0 ? withKcal.filter((d) => Math.abs(d.kcal - goals.kcal) <= goals.kcal * 0.1).length : 0,
    goals
  };
}
function formatDelta(v) {
  if (v === void 0) return "\u2014";
  const s = Math.abs(v).toFixed(1).replace(".", ",");
  return v > 0 ? `+${s} \u043A\u0433` : v < 0 ? `\u2212${s} \u043A\u0433` : "0 \u043A\u0433";
}
var formatKg = (v) => `${String(r1(v)).replace(".", ",")} \u043A\u0433`;
var DAYS3 = ["\u0434\u0435\u043D\u044C", "\u0434\u043D\u044F", "\u0434\u043D\u0435\u0439"];
function bodyPhrase(w, d, seed = 0, wantDown = true) {
  const pick = (l) => l[Math.abs(seed) % l.length];
  const lines = [];
  if (w && w.change7 !== void 0 && Math.abs(w.change7) >= 0.2) {
    const good = wantDown ? w.change7 < 0 : w.change7 > 0;
    const kg = formatDelta(w.change7);
    lines.push(
      ...good ? [`${kg} \u0437\u0430 \u043D\u0435\u0434\u0435\u043B\u044E. \u0421\u043A\u043E\u0440\u043E \u0434\u043E\u0441\u043F\u0435\u0445\u0438 \u0441\u0442\u0440\u0430\u0436\u0430 \u0441\u044F\u0434\u0443\u0442 \u043A\u0430\u043A \u0432\u043B\u0438\u0442\u044B\u0435.`, `${kg} \u0437\u0430 \u043D\u0435\u0434\u0435\u043B\u044E \u2014 \u0413\u043E\u0440\u043D \u0431\u044B \u0443\u0432\u0430\u0436\u0438\u0442\u0435\u043B\u044C\u043D\u043E \u0445\u043C\u044B\u043A\u043D\u0443\u043B.`, `\u0412\u0435\u0441\u044B \u043D\u0430 \u0442\u0432\u043E\u0435\u0439 \u0441\u0442\u043E\u0440\u043E\u043D\u0435: ${kg}. \u0418\u043D\u043D\u043E\u0441 \u0432\u0438\u0434\u0438\u0442.`] : [`${kg} \u0437\u0430 \u043D\u0435\u0434\u0435\u043B\u044E. \u041F\u043E\u0445\u043E\u0436\u0435, \u043A\u0442\u043E-\u0442\u043E \u0437\u0430\u0447\u0430\u0441\u0442\u0438\u043B \u043A \u043A\u043E\u0442\u043B\u0443 \u0421\u043D\u0430\u0444\u0430.`, `${kg}. \u0411\u0435\u043B\u0438\u0430\u0440 \u0440\u0430\u0434\u0443\u0435\u0442\u0441\u044F \u043A\u0430\u0436\u0434\u043E\u043C\u0443 \u043B\u0438\u0448\u043D\u0435\u043C\u0443 \u043A\u0443\u0441\u043A\u0443 \u043C\u044F\u0441\u0430.`]
    );
  }
  if (w && w.goal !== void 0 && w.toGoal !== void 0 && Math.abs(w.toGoal) <= 0.3) lines.push("\u0426\u0435\u043B\u044C \u043F\u043E \u0432\u0435\u0441\u0443 \u0434\u043E\u0441\u0442\u0438\u0433\u043D\u0443\u0442\u0430. \u0414\u0430\u0436\u0435 \u041A\u0441\u0430\u0440\u0434\u0430\u0441 \u0437\u0430\u043F\u0438\u0441\u0430\u043B \u0431\u044B \u044D\u0442\u043E \u0432 \u0441\u0432\u043E\u0438 \u0441\u0432\u0438\u0442\u043A\u0438.");
  const t = d.today;
  if (d.goals.kcal > 0 && t.kcal !== void 0 && t.kcal > d.goals.kcal * 1.15) {
    lines.push(`${Math.round(t.kcal - d.goals.kcal)} \u043A\u043A\u0430\u043B \u0441\u0432\u0435\u0440\u0445 \u043D\u043E\u0440\u043C\u044B. \u041F\u0438\u0440, \u043A\u0430\u043A \u0432 \u0437\u0430\u043C\u043A\u0435 \u0440\u0443\u0434\u043D\u044B\u0445 \u0431\u0430\u0440\u043E\u043D\u043E\u0432.`, "\u0421\u0442\u043E\u043B\u044C\u043A\u043E \u043C\u044F\u0441\u043D\u043E\u0433\u043E \u0440\u0430\u0433\u0443 \u0434\u0430\u0436\u0435 \u0421\u043D\u0430\u0444 \u0437\u0430 \u0440\u0430\u0437 \u043D\u0435 \u0432\u0430\u0440\u0438\u0442.");
  }
  if (d.goals.water > 0 && (t.water ?? 0) < d.goals.water / 2 && (/* @__PURE__ */ new Date()).getHours() >= 15) lines.push("\u041F\u0435\u0439 \u0432\u043E\u0434\u0443, \u0430 \u043D\u0435 \u0431\u043E\u043B\u043E\u0442\u043D\u0438\u043A. \u0414\u043E \u043D\u043E\u0440\u043C\u044B \u0435\u0449\u0451 \u0434\u0430\u043B\u0435\u043A\u043E.");
  if (w && w.idle >= 7) lines.push(`${w.idle} ${pluralRu(w.idle, DAYS3)} \u0431\u0435\u0437 \u0432\u0437\u0432\u0435\u0448\u0438\u0432\u0430\u043D\u0438\u044F. \u0412\u0435\u0441\u044B \u0432 \u0421\u0442\u0430\u0440\u043E\u043C \u043B\u0430\u0433\u0435\u0440\u0435 \u043F\u043E\u043A\u0440\u044B\u043B\u0438\u0441\u044C \u043F\u044B\u043B\u044C\u044E.`);
  if (!lines.length) {
    if (ate(t)) lines.push("\u0420\u0430\u0446\u0438\u043E\u043D \u0437\u0430\u043F\u0438\u0441\u0430\u043D. \u0425\u043E\u0440\u043E\u0448\u0438\u0439 \u0441\u0442\u0440\u0430\u0436\u043D\u0438\u043A \u0437\u043D\u0430\u0435\u0442, \u0447\u0435\u043C \u043A\u043E\u0440\u043C\u0438\u0442\u0441\u044F.", "\u0415\u0434\u0430 \u0443\u0447\u0442\u0435\u043D\u0430 \u2014 \u0441\u0438\u043B\u044B \u0431\u0443\u0434\u0443\u0442 \u0438 \u0434\u043B\u044F \u043C\u0435\u0447\u0430, \u0438 \u0434\u043B\u044F \u043F\u0435\u0440\u0430.");
    else lines.push("\u0417\u0430\u043F\u0438\u0448\u0438, \u0447\u0442\u043E \u0435\u043B \u0441\u0435\u0433\u043E\u0434\u043D\u044F, \u2014 \u0434\u0430\u0436\u0435 \u0440\u0443\u0434\u043E\u043A\u043E\u043F\u0430\u043C \u0432 \u0448\u0430\u0445\u0442\u0435 \u0441\u0447\u0438\u0442\u0430\u043B\u0438 \u043F\u0430\u0451\u043A.", "\u041F\u0443\u0441\u0442\u043E\u0439 \u043B\u0438\u0441\u0442 \u0432 \u0440\u0430\u0437\u0434\u0435\u043B\u0435 \xAB\u041F\u0438\u0442\u0430\u043D\u0438\u0435\xBB. \u0427\u0442\u043E \u0431\u044B\u043B\u043E \u043D\u0430 \u0437\u0430\u0432\u0442\u0440\u0430\u043A?");
  }
  return pick(lines);
}

// src/workout.ts
var DEFAULT_HEADING = "\u0422\u0440\u0435\u043D\u0438\u0440\u043E\u0432\u043A\u0430";
var SECTION_RE = /трениров|спорт|упражнен|зал(?![а-яё])|кач|workout|training|exercise|gym/i;
var TAG_RE = /#(?:тренировка|спорт|workout|training)(?![\p{L}\p{N}_/-])/iu;
var SET_WORD = "(?:\u0437\u0430\u0445\u043E\u0434|\u043F\u043E\u0434\u0445\u043E\u0434|\u0441\u0435\u0442|\u0440\u0430\u0443\u043D\u0434|\u043A\u0440\u0443\u0433)[\u0430-\u044F\u0451]*|sets?";
var NUM2 = "\\d+(?:[.,]\\d+)?";
var UNIT = "(?:\u0440\u0430\u0437[\u0430]?|\u043F\u043E\u0432\u0442[\u0430-\u044F\u0451]*|reps?|\u0441\u0435\u043A[\u0430-\u044F\u0451]*|\u0441(?![\u0430-\u044F\u0451])|s(?![a-z])|sec[a-z]*|\u043C\u0438\u043D[\u0430-\u044F\u0451]*|min[a-z]*|\u0447(?:\u0430\u0441[\u0430-\u044F\u0451]*)?(?![\u0430-\u044F\u0451])|h(?![a-z])|\u043A\u043C|km|\u043C\u0435\u0442\u0440[\u0430-\u044F\u0451]*|\u043C(?![\u0430-\u044F\u0451])|m(?![a-z]))";
function exerciseKey(name) {
  return name.toLowerCase().replace(/ё/g, "\u0435").replace(/\s+/g, " ").trim();
}
var num2 = (s) => parseFloat(s.replace(",", "."));
function unitOf(word) {
  const w = (word ?? "").toLowerCase();
  if (!w || /^(раз|повт|rep)/.test(w)) return ["reps", 1];
  if (/^(мин|min)/.test(w)) return ["sec", 60];
  if (/^(ч|h)/.test(w)) return ["sec", 3600];
  if (/^(с|s)/.test(w)) return ["sec", 1];
  if (/^(км|km)/.test(w)) return ["m", 1e3];
  return ["m", 1];
}
function parseAmount(rest, inSection) {
  let s = rest.toLowerCase().replace(/ё/g, "\u0435").replace(/[  ]/g, " ").trim();
  let weight;
  s = s.replace(new RegExp(`(?:[@+]\\s*)?(${NUM2})\\s*(?:\u043A\u0433|kg)(?![\u0430-\u044F\u0451a-z])|@\\s*(${NUM2})`, "u"), (_, a, b) => {
    weight = num2(a ?? b ?? "0");
    return " ";
  });
  s = s.replace(/[·|]/g, " ").replace(/\s+/g, " ").trim();
  const unitAfter = (tail) => unitOf(tail.match(new RegExp(`^\\s*(${UNIT})`, "u"))?.[1]);
  let m = s.match(new RegExp(`^(?:(?:${SET_WORD})\\s*:?\\s*)?(\\d{1,2})\\s*(?:(?:${SET_WORD})\\s*)?(?:\u043F\u043E|x|\u0445|\xD7|\\*)\\s*(${NUM2})(.*)$`, "u"));
  if (m) {
    const n = parseInt(m[1], 10);
    const [unit, k] = unitAfter(m[3]);
    const amount = num2(m[2]) * k;
    if (n < 1 || n > 50 || !(amount > 0)) return null;
    return { sets: Array(n).fill(amount), unit, weight };
  }
  const sep = inSection ? "[+/,;]" : "[+/]";
  m = s.match(new RegExp(`^(${NUM2}(?:\\s*${sep}\\s*${NUM2})+)\\s*(${UNIT})?(?![\u0430-\u044F\u0451a-z\\d])`, "u"));
  if (m && (inSection || /[+/]/.test(m[1]))) {
    const [unit, k] = unitOf(m[2]);
    const sets = m[1].split(new RegExp(sep)).map((x) => num2(x.trim()) * k).filter((x) => x > 0);
    if (sets.length < 2 || sets.length > 50) return null;
    return { sets, unit, weight };
  }
  if (!inSection) return null;
  m = s.match(/^(\d{1,2}):([0-5]\d)(?![\d:])/);
  if (m) return { sets: [parseInt(m[1], 10) * 60 + parseInt(m[2], 10)], unit: "sec", weight };
  m = s.match(new RegExp(`^(${NUM2})\\s*(${UNIT})?(?![\u0430-\u044F\u0451a-z\\d])`, "u"));
  if (m) {
    const [unit, k] = unitOf(m[2]);
    const amount = num2(m[1]) * k;
    return amount > 0 ? { sets: [amount], unit, weight } : null;
  }
  return null;
}
var LINE_RE2 = /^\s*(?:[-*+]\s+|\d+[.)]\s+)?(?:\[([^\]]?)\]\s+)?(.+?)\s*:\s*(.+)$/u;
function parseWorkouts(text, heading = DEFAULT_HEADING) {
  const out = [];
  const lines = text.split(/\r?\n/);
  const want = exerciseKey(heading);
  let i = 0;
  if (lines[0]?.trim() === "---") {
    const end = lines.findIndex((l, k) => k > 0 && /^(---|\.\.\.)\s*$/.test(l));
    if (end > 0) i = end + 1;
  }
  let section = 0;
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
      if (want && title.includes(want) || SECTION_RE.test(title)) section = level;
      continue;
    }
    const m = raw.match(LINE_RE2);
    if (!m) continue;
    if (m[1] !== void 0 && m[1].trim() === "") continue;
    let name = m[2].replace(/[*_`]/g, "").replace(/\[\[([^\]|]*\|)?([^\]]*)\]\]/g, "$2").trim();
    let rest = m[3];
    const tagged = TAG_RE.test(raw);
    if (tagged) {
      name = name.replace(TAG_RE, "").trim();
      rest = rest.replace(TAG_RE, "").trim();
    }
    if (!name || name.length > 40 || !/\p{L}/u.test(name) || /^https?$/i.test(name) || NOT_EXERCISE.test(name.replace(/ё/g, "\u0435"))) continue;
    const amount = parseAmount(rest, section > 0 || tagged);
    if (!amount) continue;
    out.push({ name, key: exerciseKey(name), line: i, ...amount });
  }
  return out;
}
function formatWorkout(name, sets, amount, unit, weight) {
  const u = { reps: "", sec: " \u0441\u0435\u043A", min: " \u043C\u0438\u043D", m: " \u043C", km: " \u043A\u043C" }[unit] ?? "";
  const body = sets > 1 ? `\u0417\u0430\u0445\u043E\u0434\u043E\u0432 ${sets} \u043F\u043E ${amount}${u}` : `${amount}${u || (unit === "reps" ? " \u0440\u0430\u0437" : "")}`;
  return `- ${name.trim()}: ${body}${weight ? ` \xB7 ${weight} \u043A\u0433` : ""}`;
}
function insertWorkoutLine(text, heading, line2) {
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
      let at = i;
      while (at > start + 1 && lines[at - 1].trim() === "") at--;
      lines.splice(at, 0, line2);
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
    lines.splice(at, 0, line2);
    return lines.join("\n");
  }
  const body = text.replace(/\s+$/, "");
  return `${body}${body ? "\n\n" : ""}## ${heading || DEFAULT_HEADING}
${line2}
`;
}
var WEEKS = 8;
function weekStart(key2) {
  const d = fromKey(key2);
  return addDays(key2, -((d.getDay() + 6) % 7));
}
function daysBetween2(a, b) {
  return Math.round((fromKey(b).getTime() - fromKey(a).getTime()) / 864e5);
}
function workoutStats(log2, today, rest = 2) {
  rest = Math.max(0, Math.floor(rest));
  const dates = Object.keys(log2).filter((k) => k <= today && log2[k]?.length).sort();
  const last2 = dates[dates.length - 1];
  const idle = last2 ? daysBetween2(last2, today) : Infinity;
  let streak = 0;
  let bestStreak = 0;
  let run2 = 0;
  for (let i = 0; i < dates.length; i++) {
    run2 = i > 0 && daysBetween2(dates[i - 1], dates[i]) <= rest + 1 ? run2 + 1 : 1;
    bestStreak = Math.max(bestStreak, run2);
  }
  if (last2 && idle <= rest + 1) streak = run2;
  if (idle > rest + 1) streak = 0;
  const week0 = weekStart(today);
  const weekStarts = Array.from({ length: WEEKS }, (_, i) => addDays(week0, -7 * (WEEKS - 1 - i)));
  const byKey = /* @__PURE__ */ new Map();
  for (const date of dates) {
    const perDay = /* @__PURE__ */ new Map();
    for (const e of log2[date]) {
      const d = perDay.get(e.key) ?? { total: 0, sets: [], name: e.name, unit: e.unit };
      d.total += e.sets.reduce((a, b) => a + b, 0);
      d.sets.push(...e.sets);
      if (e.weight !== void 0) d.weight = Math.max(d.weight ?? 0, e.weight);
      d.name = e.name;
      d.unit = e.unit;
      perDay.set(e.key, d);
    }
    const wi = weekStarts.indexOf(weekStart(date));
    for (const [key2, d] of perDay) {
      let x = byKey.get(key2);
      if (!x) {
        x = { key: key2, name: d.name, unit: d.unit, days: 0, sets: 0, total: 0, bestSet: 0, bestDay: { date, total: 0 }, bestWeight: 0, weeks: Array(WEEKS).fill(0), thisWeek: 0, lastWeek: 0, recent: [], first: date, last: date, prToday: false };
        byKey.set(key2, x);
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
      const ago2 = daysBetween2(date, today);
      if (ago2 < 7) x.thisWeek += d.total;
      else if (ago2 < 14) x.lastWeek += d.total;
      x.recent.unshift({ date, total: d.total, sets: d.sets, weight: d.weight });
      x.last = date;
    }
  }
  const exercises = [...byKey.values()].map((x) => ({ ...x, recent: x.recent.slice(0, 6) })).sort((a, b) => a.last === b.last ? b.days - a.days : a.last < b.last ? 1 : -1);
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
    todayEntries: log2[today] ?? [],
    exercises,
    records: exercises.filter((x) => x.prToday).map((x) => x.name)
  };
}
function formatAmount(v, unit, short = false) {
  if (unit === "sec") {
    const s = Math.round(v);
    if (s < 60) return `${s} ${short ? "\u0441" : "\u0441\u0435\u043A"}`;
    const h = Math.floor(s / 3600);
    const m = Math.floor(s % 3600 / 60);
    const r = s % 60;
    return h ? `${h}:${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}` : `${m}:${String(r).padStart(2, "0")}`;
  }
  if (unit === "m") return v >= 1e3 ? `${+(v / 1e3).toFixed(2)} \u043A\u043C` : `${Math.round(v)} \u043C`;
  return Math.round(v).toLocaleString("ru-RU");
}
function formatSets(sets, unit, weight) {
  const same = sets.every((x) => x === sets[0]);
  const body = sets.length === 1 ? formatAmount(sets[0], unit, true) : same ? `${sets.length}\xD7${formatAmount(sets[0], unit, true)}` : sets.map((x) => formatAmount(x, unit, true)).join("+");
  return weight ? `${body} \xB7 ${weight} \u043A\u0433` : body;
}
function fireLevel(st) {
  if (st.streak === 0) return 0;
  const base = 1 + Math.ceil(Math.min(st.streak, 15) / 3);
  return Math.max(1, Math.min(6, base + (st.trainedToday ? 1 : 0) - Math.max(0, st.idle - 1)));
}
var DAYS4 = ["\u0434\u0435\u043D\u044C", "\u0434\u043D\u044F", "\u0434\u043D\u0435\u0439"];
var TIMES = ["\u0442\u0440\u0435\u043D\u0438\u0440\u043E\u0432\u043A\u0430", "\u0442\u0440\u0435\u043D\u0438\u0440\u043E\u0432\u043A\u0438", "\u0442\u0440\u0435\u043D\u0438\u0440\u043E\u0432\u043E\u043A"];
var NEVER = [
  "\u041A\u043E\u0441\u0442\u0451\u0440 \u0435\u0449\u0451 \u043D\u0435 \u0440\u0430\u0437\u0432\u0435\u0434\u0451\u043D. \u0417\u0430\u043F\u0438\u0448\u0438 \u043F\u0435\u0440\u0432\u0443\u044E \u0442\u0440\u0435\u043D\u0438\u0440\u043E\u0432\u043A\u0443 \u0432 \u0437\u0430\u043C\u0435\u0442\u043A\u0435 \u0434\u043D\u044F.",
  "\u041A\u0430\u0436\u0434\u044B\u0439 \u0433\u0435\u0440\u043E\u0439 \u041C\u0438\u0440\u0442\u0430\u043D\u044B \u043D\u0430\u0447\u0438\u043D\u0430\u043B \u0441 \u043F\u0430\u043B\u043A\u0438 \u0438 \u0440\u0432\u0430\u043D\u044B\u0445 \u0448\u0442\u0430\u043D\u043E\u0432. \u041F\u0435\u0440\u0432\u0430\u044F \u0442\u0440\u0435\u043D\u0438\u0440\u043E\u0432\u043A\u0430 \u2014 \u0438 \u043E\u0433\u043E\u043D\u044C \u0437\u0430\u0433\u043E\u0440\u0438\u0442\u0441\u044F.",
  "\u041B\u0430\u0433\u0435\u0440\u044C \u0441\u043F\u0438\u0442, \u043A\u043E\u0441\u0442\u0451\u0440 \u0445\u043E\u043B\u043E\u0434\u043D\u044B\u0439. \u041F\u0430\u0440\u0430 \u043F\u043E\u0434\u0445\u043E\u0434\u043E\u0432 \u2014 \u0438 \u0432 \u043D\u0451\u043C \u043F\u043E\u044F\u0432\u0438\u0442\u0441\u044F \u043E\u0433\u043E\u043D\u044C."
];
var GOOD = [
  "\u041A\u043E\u0441\u0442\u0451\u0440 \u0433\u043E\u0440\u0438\u0442 \u0443\u0436\u0435 {n} {\u0434\u043D\u0435\u0439}. \u0421\u043F\u044F\u0449\u0438\u0439 \u0432\u043E\u0440\u043E\u0447\u0430\u0435\u0442\u0441\u044F \u0432\u043E \u0441\u043D\u0435 \u2014 \u043E\u043D \u0447\u0443\u0432\u0441\u0442\u0432\u0443\u0435\u0442 \u0442\u0432\u043E\u044E \u0441\u0438\u043B\u0443.",
  "\u0418\u043D\u043D\u043E\u0441 \u0432\u0438\u0434\u0438\u0442 \u0442\u0432\u043E\u0451 \u0443\u043F\u043E\u0440\u0441\u0442\u0432\u043E: \u043E\u0433\u043E\u043D\u044C \u043D\u0435 \u0433\u0430\u0441\u043D\u0435\u0442 {n} {\u0434\u043D\u0435\u0439}.",
  "\u0422\u0430\u043A \u0437\u0430\u043A\u0430\u043B\u044F\u044E\u0442 \u0440\u0443\u0434\u0443 \u0432 \u0414\u043E\u043B\u0438\u043D\u0435 \u0420\u0443\u0434\u043D\u0438\u043A\u043E\u0432 \u2014 \u0434\u0435\u043D\u044C \u0437\u0430 \u0434\u043D\u0451\u043C, \u0443\u0434\u0430\u0440 \u0437\u0430 \u0443\u0434\u0430\u0440\u043E\u043C.",
  "\u041A\u0441\u0430\u0440\u0434\u0430\u0441 \u0431\u044B\u043B \u0431\u044B \u0434\u043E\u0432\u043E\u043B\u0435\u043D: \u0443\u0447\u0435\u043D\u0438\u043A \u0434\u0435\u0440\u0436\u0438\u0442 \u043F\u043B\u0430\u043C\u044F {n} {\u0434\u043D\u0435\u0439}.",
  "\u0411\u0435\u043B\u0438\u0430\u0440 \u0436\u0434\u0451\u0442, \u0447\u0442\u043E \u0442\u044B \u0441\u043B\u043E\u043C\u0430\u0435\u0448\u044C\u0441\u044F. \u041D\u0435 \u0434\u043E\u0436\u0434\u0451\u0442\u0441\u044F.",
  "\u041F\u043E\u043A\u0430 \u0433\u043E\u0440\u0438\u0442 \u0442\u0432\u043E\u0439 \u043A\u043E\u0441\u0442\u0451\u0440, \u0421\u043F\u044F\u0449\u0435\u043C\u0443 \u043D\u0435 \u043F\u0440\u043E\u0441\u043D\u0443\u0442\u044C\u0441\u044F.",
  "\u0411\u0435\u0437\u044B\u043C\u044F\u043D\u043D\u044B\u0439 \u0442\u043E\u0436\u0435 \u043D\u0430\u0447\u0438\u043D\u0430\u043B \u0441\u043B\u0430\u0431\u0430\u043A\u043E\u043C. \u0422\u044B \u0443\u0436\u0435 \u0434\u0430\u043B\u044C\u0448\u0435, \u0447\u0435\u043C \u043E\u043D \u0432 \u043F\u0435\u0440\u0432\u043E\u0439 \u0433\u043B\u0430\u0432\u0435.",
  "\u0411\u0430\u0440\u044C\u0435\u0440 \u043D\u0435 \u0443\u0434\u0435\u0440\u0436\u0438\u0442 \u0442\u043E\u0433\u043E, \u043A\u0442\u043E \u0442\u0440\u0435\u043D\u0438\u0440\u0443\u0435\u0442\u0441\u044F \u043A\u0430\u0436\u0434\u044B\u0439 \u0434\u0435\u043D\u044C.",
  "\u0421\u043A\u043E\u0440\u043E \u0432\u043C\u0435\u0441\u0442\u043E \u043F\u0430\u043B\u043A\u0438 \u0432\u043E\u0437\u044C\u043C\u0451\u0448\u044C \u0434\u0432\u0443\u0440\u0443\u0447\u043D\u0438\u043A. \u0421\u0435\u0440\u0438\u044F: {n}.",
  "\u041E\u0440\u043A\u0438 \u0432 \u0414\u043E\u043B\u0438\u043D\u0435 \u0448\u0435\u043F\u0447\u0443\u0442\u0441\u044F \u043E \u0442\u0435\u0431\u0435. \u0415\u0449\u0451 \u043F\u043E\u0434\u0445\u043E\u0434 \u2014 \u043F\u0443\u0441\u0442\u044C \u0448\u0435\u043F\u0447\u0443\u0442\u0441\u044F \u0433\u0440\u043E\u043C\u0447\u0435.",
  "\u0413\u043E\u0440\u043D \u0431\u044B \u043E\u0434\u043E\u0431\u0440\u0438\u0442\u0435\u043B\u044C\u043D\u043E \u0445\u043B\u043E\u043F\u043D\u0443\u043B \u043F\u043E \u043F\u043B\u0435\u0447\u0443: \u0437\u0430 \u043D\u0435\u0434\u0435\u043B\u044E {w}.",
  "\u0422\u044C\u043C\u0430 \u0411\u0435\u043B\u0438\u0430\u0440\u0430 \u043E\u0442\u0441\u0442\u0443\u043F\u0430\u0435\u0442 \u043E\u0442 \u043E\u0433\u043D\u044F. \u041F\u043E\u0434\u0431\u0440\u0430\u0441\u044B\u0432\u0430\u0439 \u0434\u0440\u043E\u0432."
];
var TODAY = [
  "\u0421\u0435\u0433\u043E\u0434\u043D\u044F \u043E\u0433\u043E\u043D\u044C \u043D\u0430\u043A\u043E\u0440\u043C\u043B\u0435\u043D. \u0421\u043F\u044F\u0449\u0438\u0439 \u0441\u043F\u0438\u0442 \u043A\u0440\u0435\u043F\u0447\u0435.",
  "\u0422\u0440\u0435\u043D\u0438\u0440\u043E\u0432\u043A\u0430 \u0437\u0430\u043F\u0438\u0441\u0430\u043D\u0430 \u2014 \u0418\u043D\u043D\u043E\u0441 \u0434\u043E\u0432\u043E\u043B\u0435\u043D, \u0411\u0435\u043B\u0438\u0430\u0440 \u0441\u043A\u0440\u0438\u043F\u0438\u0442 \u0437\u0443\u0431\u0430\u043C\u0438.",
  "\u0425\u043E\u0440\u043E\u0448\u0430\u044F \u0440\u0430\u0431\u043E\u0442\u0430, \u0441\u0442\u0440\u0430\u0436. \u041E\u0442\u0434\u043E\u0445\u043D\u0438 \u0443 \u043A\u043E\u0441\u0442\u0440\u0430, \u0442\u044B \u044D\u0442\u043E \u0437\u0430\u0441\u043B\u0443\u0436\u0438\u043B.",
  "\u0421\u0438\u043B\u0430 \u0440\u0430\u0441\u0442\u0451\u0442. \u0415\u0449\u0451 \u043D\u0435\u043C\u043D\u043E\u0433\u043E \u2014 \u0438 \u043D\u0438 \u043E\u0434\u0438\u043D \u0433\u043B\u043E\u0440\u0445 \u043D\u0435 \u0441\u0442\u0440\u0430\u0448\u0435\u043D."
];
var EMBERS = [
  "\u0423\u0433\u043B\u0438 \u0435\u0449\u0451 \u0442\u043B\u0435\u044E\u0442. \u041F\u043E\u0434\u0431\u0440\u043E\u0441\u044C \u0434\u0440\u043E\u0432 \u0434\u043E \u043F\u043E\u043B\u0443\u043D\u043E\u0447\u0438 \u2014 \u0441\u0434\u0435\u043B\u0430\u0439 \u0442\u0440\u0435\u043D\u0438\u0440\u043E\u0432\u043A\u0443.",
  "\u0421\u043F\u044F\u0449\u0438\u0439 \u0441\u043B\u044B\u0448\u0438\u0442 \u0442\u0438\u0448\u0438\u043D\u0443. \u041D\u0435 \u0434\u0430\u0439 \u043E\u0433\u043D\u044E \u0443\u0433\u0430\u0441\u043D\u0443\u0442\u044C: {n} {\u0434\u043D\u0435\u0439} \u0441\u0435\u0440\u0438\u0438 \u043D\u0430 \u043A\u043E\u043D\u0443.",
  "\u0411\u0435\u043B\u0438\u0430\u0440 \u0443\u0436\u0435 \u0442\u044F\u043D\u0435\u0442 \u0440\u0443\u043A\u0443 \u043A \u0442\u0432\u043E\u0435\u043C\u0443 \u043A\u043E\u0441\u0442\u0440\u0443. \u041E\u043F\u0435\u0440\u0435\u0434\u0438 \u0435\u0433\u043E \u2014 \u0445\u043E\u0442\u044C \u0434\u0435\u0441\u044F\u0442\u044C \u043F\u0440\u0438\u0441\u0435\u0434\u0430\u043D\u0438\u0439.",
  "\u041E\u0433\u043E\u043D\u044C \u0441\u043B\u0430\u0431\u0435\u0435\u0442. \u041E\u0434\u0438\u043D \u043F\u043E\u0434\u0445\u043E\u0434 \u2014 \u0438 \u043E\u043D \u0441\u043D\u043E\u0432\u0430 \u043F\u043E\u0434\u043D\u0438\u043C\u0435\u0442\u0441\u044F."
];
var LAZY = [
  "\u041A\u043E\u0441\u0442\u0451\u0440 \u043F\u043E\u0433\u0430\u0441 {i} {\u0434\u043D\u0435\u0439} \u043D\u0430\u0437\u0430\u0434. \u0422\u044C\u043C\u0430 \u0411\u0435\u043B\u0438\u0430\u0440\u0430 \u043F\u043E\u043B\u0437\u0451\u0442 \u043A \u043B\u0430\u0433\u0435\u0440\u044E.",
  "\u0421\u043F\u044F\u0449\u0438\u0439 \u043F\u0440\u043E\u0431\u0443\u0436\u0434\u0430\u0435\u0442\u0441\u044F\u2026 \u0430 \u0442\u044B \u043B\u0435\u0436\u0438\u0448\u044C. {i} {\u0434\u043D\u0435\u0439} \u0431\u0435\u0437 \u0442\u0440\u0435\u043D\u0438\u0440\u043E\u0432\u043A\u0438.",
  "\u0411\u0435\u043B\u0438\u0430\u0440 \u0441\u043E\u0431\u0438\u0440\u0430\u0435\u0442 \u0434\u0443\u0448\u0438 \u043B\u0435\u043D\u0438\u0432\u044B\u0445. \u041D\u0435 \u0434\u0430\u0432\u0430\u0439 \u0435\u043C\u0443 \u043F\u043E\u0432\u043E\u0434\u0430.",
  "\u0414\u0430\u0436\u0435 \u0431\u043E\u043B\u043E\u0442\u043E\u0436\u043E\u0440 \u0434\u0432\u0438\u0433\u0430\u0435\u0442\u0441\u044F \u0431\u043E\u043B\u044C\u0448\u0435. \u0412\u0441\u0442\u0430\u043D\u044C \u0438 \u0441\u0434\u0435\u043B\u0430\u0439 \u043F\u043E\u0434\u0445\u043E\u0434.",
  "\u041C\u044B\u0448\u0446\u044B \u0440\u0436\u0430\u0432\u0435\u044E\u0442 \u0431\u044B\u0441\u0442\u0440\u0435\u0435, \u0447\u0435\u043C \u043A\u0438\u0440\u043A\u0430 \u0432 \u0421\u0442\u0430\u0440\u043E\u0439 \u0448\u0430\u0445\u0442\u0435.",
  "\u0421\u043B\u0438\u0448\u043A\u043E\u043C \u043C\u043D\u043E\u0433\u043E \u0431\u043E\u043B\u043E\u0442\u043D\u0438\u043A\u0430? {i} {\u0434\u043D\u0435\u0439} \u043D\u0430 \u043B\u0430\u0432\u043A\u0435.",
  "\u041F\u043E\u043B\u0437\u0443\u043D\u044B \u0447\u0443\u044E\u0442 \u0441\u043B\u0430\u0431\u043E\u0441\u0442\u044C. \u0420\u0430\u0437\u043E\u0436\u0433\u0438 \u043E\u0433\u043E\u043D\u044C \u2014 \u0445\u043E\u0442\u044C \u0434\u0435\u0441\u044F\u0442\u044C \u043E\u0442\u0436\u0438\u043C\u0430\u043D\u0438\u0439.",
  "\u0411\u0435\u0437 \u0442\u0440\u0435\u043D\u0438\u0440\u043E\u0432\u043E\u043A \u0442\u044B \u0441\u043D\u043E\u0432\u0430 \u0431\u0435\u0437\u044B\u043C\u044F\u043D\u043D\u044B\u0439 \u0441 \u043F\u0430\u043B\u043A\u043E\u0439.",
  "\u0418\u043D\u043D\u043E\u0441 \u043D\u0435 \u043E\u0442\u0432\u0435\u0440\u043D\u0443\u043B\u0441\u044F. \u042D\u0442\u043E \u0442\u044B \u043E\u0442\u0432\u0435\u0440\u043D\u0443\u043B\u0441\u044F \u043E\u0442 \u043E\u0433\u043D\u044F.",
  "\u0412 \u0421\u0442\u0430\u0440\u043E\u043C \u043B\u0430\u0433\u0435\u0440\u0435 \u0437\u0430 \u0442\u0430\u043A\u0443\u044E \u043B\u0435\u043D\u044C \u043E\u0442\u043F\u0440\u0430\u0432\u0438\u043B\u0438 \u0431\u044B \u0432 \u0448\u0430\u0445\u0442\u0443. \u041D\u0430\u0447\u043D\u0438 \u0441 \u043C\u0430\u043B\u043E\u0433\u043E."
];
var RECORD = [
  "\u041D\u043E\u0432\u044B\u0439 \u0440\u0435\u043A\u043E\u0440\u0434 \u2014 \xAB{ex}\xBB! \u0414\u0430\u0436\u0435 \u0413\u043E\u0440\u043D \u0431\u044B \u043F\u0440\u0438\u0441\u0432\u0438\u0441\u0442\u043D\u0443\u043B.",
  "\u0420\u0435\u043A\u043E\u0440\u0434 \u0432 \xAB{ex}\xBB. \u0411\u0435\u043B\u0438\u0430\u0440 \u043D\u0435\u0440\u0432\u043D\u043E \u043E\u0442\u0432\u043E\u0434\u0438\u0442 \u0432\u0437\u0433\u043B\u044F\u0434.",
  "\xAB{ex}\xBB: \u043B\u0443\u0447\u0448\u0435, \u0447\u0435\u043C \u043A\u043E\u0433\u0434\u0430-\u043B\u0438\u0431\u043E. \u0421\u043F\u044F\u0449\u0438\u0439 \u0432 \u0441\u0432\u043E\u0451\u043C \u0445\u0440\u0430\u043C\u0435 \u0432\u0437\u0434\u0440\u043E\u0433\u043D\u0443\u043B."
];
function splitLines(text) {
  return (text ?? "").split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith("#"));
}
function trainingPhrase(st, seed = 0, custom = {}) {
  const pick = (list) => list[Math.abs(seed) % list.length];
  const fill = (s) => s.replace(/\{n\}/g, String(st.streak)).replace(/\{i\}/g, Number.isFinite(st.idle) ? String(st.idle) : "\u043C\u043D\u043E\u0433\u043E").replace(/\{дней\}/g, pluralRu(Number.isFinite(st.idle) && /\{i\}/.test(s) ? st.idle : st.streak, DAYS4)).replace(/\{w\}/g, `${st.week} ${pluralRu(st.week, TIMES)}`).replace(/\{ex\}/g, st.records[Math.abs(seed) % Math.max(1, st.records.length)] ?? "");
  const good = [...custom.good ?? [], ...GOOD];
  const lazy = [...custom.lazy ?? [], ...LAZY];
  if (st.days === 0) return fill(pick(NEVER));
  if (st.records.length && seed % 2 === 0) return fill(pick(RECORD));
  if (st.trainedToday) return fill(pick(seed % 3 === 0 ? TODAY : good));
  if (st.streak > 0) return fill(pick(st.idle >= st.rest + 1 ? EMBERS : seed % 2 ? EMBERS : good));
  return fill(pick(lazy));
}

// src/camp.ts
var STAGE2 = 64;
var HH2 = OWL_ROWS * STAGE2 * ASPECT / OWL_COLS;
var CAMP_TICK = 0.125;
function vnoise(x, y, seed = 0) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = x - xi;
  const fy = y - yi;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const a = noise(xi, yi, seed);
  const b = noise(xi + 1, yi, seed);
  const c = noise(xi, yi + 1, seed);
  const d = noise(xi + 1, yi + 1, seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}
var GROUND = 38;
var FX = 25;
var FB = 37.4;
var TX = 41.5;
var ZOOM = 1.25;
function campScene(st, t, fw = -1) {
  return campLayers(st, t, fw).text;
}
var CAMP_FIRE = 1;
var CAMP_GLOW = 2;
function campPixels(st, t, fw = -1, q = 1) {
  const d = campDraw(st, t, fw, q);
  const { r } = d;
  const glow = r.changedSamples(d.g0, d.g1);
  const fire2 = r.changedSamples(d.f0, d.f1);
  const glowOver = r.changedSamples(d.g1);
  const fireOver = r.changedSamples(d.f1);
  const layer = new Uint8Array(glow.length);
  for (let k = 0; k < layer.length; k++) layer[k] = fire2[k] && !fireOver[k] ? CAMP_FIRE : glow[k] && !glowOver[k] ? CAMP_GLOW : 0;
  return r.pixelsWith(d.labels, layer);
}
function campLayers(st, t, fw = -1) {
  const d = campDraw(st, t, fw);
  const { r } = d;
  const glow = r.changed(d.g0, d.g1);
  const fire2 = r.changed(d.f0, d.f1);
  const glowOver = r.changed(d.g1);
  const fireOver = r.changed(d.f1);
  const masks = [];
  for (let row = 0; row < OWL_ROWS; row++) {
    let m = "";
    for (let col = 0; col < OWL_COLS; col++) {
      const k = row * OWL_COLS + col;
      m += fire2[k] && !fireOver[k] ? "f" : glow[k] && !glowOver[k] ? "g" : ".";
    }
    masks.push(m);
  }
  for (const l of d.labels) {
    if (masks[l.row]) masks[l.row] = masks[l.row].slice(0, l.col) + ".".repeat(l.text.length) + masks[l.row].slice(l.col + l.text.length);
  }
  return { text: r.asciiWith(d.labels), mask: masks.join("\n") };
}
function campDraw(st, t, fw, q = 1) {
  const r = new Raster(OWL_COLS, OWL_ROWS, q);
  r.scaleAround(OWL_COLS / STAGE2, 0, 0);
  r.scaleAround(ZOOM, 32, 39);
  const s = t * CAMP_TICK;
  const level = fireLevel(st);
  const flick = 0.5 + 0.5 * Math.sin(s * 7.3) * Math.sin(s * 3.1 + 1);
  sky(r, st, s, level);
  for (let i = 0; i < 11; i++) {
    const x = 4 + i * 5.4 + noise(i, 4, 7) * 3;
    const h = 4.5 + noise(i, 5, 9) * 4;
    r.poly([[x - 2.8, 33.5], [x, 33.5 - h], [x + 2.8, 33.5]], 0.17);
  }
  r.poly([[-1, HH2 + 1], [-1, 33.2], [20, 32.6], [44, 33.4], [65, 32.8], [65, HH2 + 1]], 0.07);
  tent(r, level);
  const g0 = r.snapshot();
  if (level > 0) {
    const rx = 9 + level * 1.7 + flick * 0.6;
    r.ellipse(FX, GROUND + 0.6, rx, 2.4 + level * 0.25, 0.13 + level * 0.018);
    r.ellipse(FX, GROUND + 0.6, rx * 0.6, 1.8 + level * 0.15, 0.2 + level * 0.02 + flick * 0.03);
  }
  const g1 = r.snapshot();
  const sign = board(r, 8, 27.2, 11, 5.4, 5.4);
  smoke(r, s, level);
  stones(r, s, level, true);
  logs(r, s, level);
  const f0 = r.snapshot();
  if (level > 0) flame(r, s, level);
  embers(r, s, level);
  const f1 = r.snapshot();
  stones(r, s, level, false);
  trainee(r, st, s, level);
  if (fw >= 0) fireworks(r, fw);
  const labels = [];
  const put = (text, at) => {
    const x = 32 + (at[0] - 32) * ZOOM;
    const y = 39 + (at[1] - 39) * ZOOM;
    const row = Math.round(y * OWL_COLS / STAGE2 / ASPECT);
    if (row < 0 || row >= OWL_ROWS) return;
    labels.push(centred(text, Math.round(x * OWL_COLS / STAGE2), row, OWL_COLS));
  };
  put(st.streak ? ` \u0441\u0435\u0440\u0438\u044F ${st.streak} ` : " \u043E\u0433\u043E\u043D\u044C \u043F\u043E\u0433\u0430\u0441 ", [sign[0], sign[1] - 1]);
  put(` \u043C\u0430\u043A\u0441 ${Math.max(st.bestStreak, st.streak)} `, [sign[0], sign[1] + 1.3]);
  if (st.records.length && (fw >= 0 || Math.floor(s * 1.5) % 3 !== 2)) put(" \u0420\u0415\u041A\u041E\u0420\u0414! ", [TX, 21]);
  return { r, labels, g0, g1, f0, f1 };
}
function sky(r, st, s, level) {
  const n = level === 0 ? 22 : Math.max(6, 18 - level * 2);
  for (let i = 0; i < n * 2 && i < 60; i++) {
    const x = 6 + noise(i, 3, 41) * 52;
    const y = 8 + noise(i, 6, 43) * 18;
    if (x < 17 && y < 16) continue;
    const tw = vnoise(s * 0.8 + i * 3.7, i, 47);
    if (tw < 0.25) continue;
    r.disk(x, y, tw > 0.8 ? 0.5 : 0.3, tw > 0.8 ? 0.9 : 0.55);
  }
  r.disk(12.5, 12, 2.9, 0.6);
  r.disk(11.3, 11.5, 2.8, 0);
  if (st.streak >= 7) {
    const k = s % 14 / 1.2;
    if (k < 1) r.line([[28 + k * 18, 9 + k * 5], [25.6 + k * 18, 8.3 + k * 5]], 0.28, 0.85);
  }
}
function tent(r, level) {
  r.poly([[48.5, GROUND], [55, 27.5], [61.5, GROUND]], 0.3);
  r.poly([[55, 27.5], [55.5, 26], [56, 27.8]], 0.45);
  r.poly([[52.8, GROUND], [55, 31.5], [57.2, GROUND]], level > 0 ? 0.06 : 0);
  r.line([[48.5, GROUND], [55, 27.5], [61.5, GROUND]], 0.22, 0.6);
}
function stones(r, s, level, back) {
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2 + 0.2;
    const y = GROUND + 0.4 + Math.sin(a) * 1.5;
    if (Math.sin(a) < 0 !== back) continue;
    const lit2 = level > 0 && back ? 0.05 * Math.sin(s * 5 + i) : 0;
    r.ellipse(FX + Math.cos(a) * 7.8, y, 1.1, 0.75, 0.62 + lit2);
  }
}
function logs(r, s, level) {
  r.capsule([FX - 6.2, GROUND + 1.1], [FX + 5.8, GROUND - 1.3], 0.95, 0.5);
  r.capsule([FX - 5.8, GROUND - 1.3], [FX + 6.2, GROUND + 1.1], 0.95, 0.56);
  r.capsule([FX - 4, GROUND + 0.8], [FX + 4.5, GROUND + 0.4], 0.9, 0.46);
  const n = level > 0 ? 9 : 4;
  for (let i = 0; i < n; i++) {
    const x = FX - 5.5 + noise(i, 2, 51) * 11;
    const y = GROUND - 0.6 + noise(i, 3, 53) * 1.4;
    const g = vnoise(s * 2.2 + i * 5, i, 57);
    if (level === 0 && g < 0.55) continue;
    r.disk(x, y, 0.32, g > 0.5 ? 0.98 : 0.7);
  }
}
function flame(r, s, level) {
  const H3 = 3.4 + level * 2.2;
  const W2 = 3 + level * 0.7;
  r.shade(FX - W2 - 4, FB - H3 * 1.35, FX + W2 + 4, FB + 0.6, (x, y) => {
    const h = (FB - y) / H3;
    if (h < -0.05) return -1;
    const sway = (Math.sin(s * 2.3 + h * 3.1) * 1.1 + Math.sin(s * 5.1 + h * 6) * 0.35) * h;
    const dx = x - FX - sway;
    const hw = W2 * Math.pow(Math.max(0, 1 - h * 0.92), 0.75) * (1 + 0.18 * Math.sin(h * 4 - s * 3));
    const turb = vnoise(x * 0.55, y * 0.45 + s * 4.2, 61) - 0.5;
    const d = 1 - Math.abs(dx) / Math.max(0.2, hw) - h * 0.32 + turb * 0.9;
    if (d <= 0) return -1;
    return Math.min(1, 0.28 + d * 1.25 + (h < 0.45 && Math.abs(dx) < hw * 0.35 ? 0.15 : 0));
  });
}
function embers(r, s, level) {
  if (level === 0) return;
  const H3 = 3.4 + level * 2.2;
  const n = 4 + level * 3;
  for (let i = 0; i < n; i++) {
    const life = 2.2 + noise(i, 7, 63) * 1.6;
    const ph = (s + noise(i, 8, 67) * life) / life % 1;
    const x = FX + (noise(i, 9, 71) - 0.5) * 6 + Math.sin(s * 1.7 + i * 2) * ph * 2.4 + ph * 3;
    const y = FB - H3 * 0.5 - ph * (H3 + 10);
    if (y < 8) continue;
    r.disk(x, y, ph < 0.6 ? 0.34 : 0.26, ph < 0.6 ? 0.95 : 0.55);
  }
}
function smoke(r, s, level) {
  const top = level > 0 ? FB - (3.4 + level * 2.2) * 1.1 : GROUND - 1.5;
  const puffs = level > 0 ? 6 : 5;
  for (let k = 0; k < puffs; k++) {
    const ph = (s * (level > 0 ? 0.22 : 0.14) + k / puffs) % 1;
    const y = top - ph * (level > 0 ? 15 : 17);
    if (y < 8) continue;
    const x = FX + Math.sin(ph * 5 + s * 0.4 + k) * (0.6 + ph * 1.8) + ph * 5;
    const rad2 = (level > 0 ? 0.9 : 0.5) + ph * 2.3;
    r.ellipse(x, y, rad2, rad2 * 0.75, (level > 0 ? 0.2 : 0.26) * (1 - ph * 0.8));
  }
}
var TK_PUSH = 1.8;
var TK_REST = 1.45;
function trainee(r, st, s, level) {
  r.resetTransform();
  r.scaleAround(OWL_COLS / STAGE2, 0, 0);
  r.scaleAround(ZOOM, 32, 39);
  r.scaleAround(st.trainedToday ? TK_PUSH : TK_REST, TX, GROUND);
  const skin = { v: 0.95, amb: 0.5, spec: 0.3 };
  const cloth = { v: 0.8, amb: 0.5, spec: 0.1 };
  const farSkin = { v: 0.62, amb: 0.6 };
  const farCloth = { v: 0.5, amb: 0.6 };
  const lerp = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
  const G = GROUND;
  if (st.trainedToday) {
    const ph = s * 0.55 % 1;
    const d = ph < 0.45 ? (1 - Math.cos(ph / 0.45 * Math.PI)) / 2 : ph < 0.75 ? (1 + Math.cos((ph - 0.45) / 0.3 * Math.PI)) / 2 : 0;
    const x0 = TX - 1;
    const feet = [x0 + 6.2, G - 0.55];
    const hand = [x0 - 4.3, G - 0.35];
    const sh = [x0 - 4, G - 4.1 + d * 2.35];
    const hip = lerp(feet, sh, 0.52);
    const knee = lerp(feet, hip, 0.5);
    const elbow = (o) => [sh[0] + 0.5 + d * 1.5 + o, (sh[1] + hand[1]) / 2 - d * 0.9 - o * 0.4];
    shadow(r, x0 + 1, G + 0.15, 6.8 - d, 0.55);
    const back = new Figure(r, 0.32);
    const fo = [0.55, -0.45];
    const fsh = [sh[0] + fo[0], sh[1] + fo[1]];
    const fhand = [hand[0] + 0.5, hand[1] - 0.2];
    back.limb([fsh, elbow(0.5), fhand], [0.6, 0.52, 0.42], farSkin).limb([[hip[0] + fo[0], hip[1] + fo[1]], [knee[0] + 0.4, knee[1] - 0.35], [feet[0] + 0.4, feet[1] - 0.25]], [0.8, 0.6, 0.45], farCloth).draw();
    const body = new Figure(r, 0.34);
    body.limb([hip, knee, feet], [0.85, 0.66, 0.48], cloth).ball(feet[0] + 0.5, feet[1] + 0.1, 0.75, 0.45, { v: 0.55, amb: 0.5 }).ball(hip[0], hip[1] - 0.1, 1.25, 1.05, cloth).tube(hip, lerp(hip, sh, 0.6), 1.05, 1.3, skin).ball(sh[0] + 1.3, sh[1] + 0.25, 1.75, 1.3, skin, -0.15).ball(sh[0], sh[1], 1.05, 0.95, skin).tube([sh[0] - 0.4, sh[1] - 0.2], [sh[0] - 1.3, sh[1] - 0.6], 0.55, 0.5, skin).draw();
    const arm = new Figure(r, 0.3);
    arm.limb([sh, elbow(0), hand], [0.66, 0.56, 0.46], skin).ball(hand[0] - 0.3, hand[1] + 0.05, 0.55, 0.38, skin).draw();
    const hx = sh[0] - 2.1;
    const hy = sh[1] - 0.8 + d * 0.25;
    new Figure(r, 0.3).ball(hx, hy, 1.3, 1.2, skin).ball(hx + 0.35, hy - 0.55, 1.15, 0.75, { v: 0.3, amb: 0.7 }).then(() => r.disk(hx - 0.75, hy + 0.05, 0.2, 0.05)).draw();
    if (ph > 0.75 && ph < 0.95) for (const k of [0, 1]) r.disk(hx + 0.4 + k * 0.9, hy - 1.7 - (ph - 0.75) * 6 - k * 0.6, 0.22, 0.9);
  } else if (level > 0) {
    const b = Math.sin(s * 1.3) * 0.2;
    const reach = Math.sin(s * 0.7) * 0.35;
    tube2(r, [TX + 0.2, G], [TX + 0.2, G - 2.4], 1.9, 1.8, { v: 0.5, amb: 0.5 });
    r.ellipse(TX + 0.2, G - 2.4, 1.8, 0.45, 0.62);
    const hip = [TX, G - 3.2];
    const neck = [TX - 0.7, hip[1] - 4.6 + b];
    const knee = [TX - 3.2, G - 3.4];
    const back = new Figure(r, 0.32);
    back.limb([[hip[0] + 0.5, hip[1] - 0.3], [knee[0] + 0.6, knee[1] - 0.3], [knee[0] + 0.2, G - 0.3]], [0.8, 0.62, 0.45], farCloth).limb([[neck[0] + 0.4, neck[1] + 0.6], [neck[0] - 2.2, neck[1] + 2.4], [neck[0] - 4.4 - reach, neck[1] + 1.9]], [0.5, 0.45, 0.38], farSkin).draw();
    new Figure(r, 0.34).limb([hip, knee, [knee[0] - 0.3, G - 0.3]], [0.85, 0.65, 0.48], cloth).ball(knee[0] - 0.7, G - 0.1, 0.8, 0.4, { v: 0.55 }).tube(hip, neck, 1.3, 1.5, cloth).ball(neck[0], neck[1] + 0.9, 1.1, 1, cloth).draw();
    new Figure(r, 0.3).limb([[neck[0], neck[1] + 0.9], [neck[0] - 2, neck[1] + 2.9], [neck[0] - 4.6 - reach, neck[1] + 2.4]], [0.55, 0.48, 0.4], cloth).ball(neck[0] - 5 - reach, neck[1] + 2.3, 0.5, 0.42, skin).ball(neck[0] - 0.5, neck[1] - 1.5, 1.3, 1.25, skin).ball(neck[0] - 0.1, neck[1] - 2.1, 1.15, 0.75, { v: 0.3, amb: 0.7 }).draw();
  } else {
    const b = Math.sin(s * 1.1) * 0.15;
    shadow(r, TX + 1, G + 0.1, 6.5, 0.5);
    new Figure(r, 0.32).limb([[TX - 2.2, G - 1.1], [TX + 3, G - 1.3 - b], [TX + 7, G - 0.9]], [1.2, 1.35 + b * 0.5, 0.8], { v: 0.6, amb: 0.5 }).ball(TX - 3.9, G - 1.25, 1.3, 1.15, skin).ball(TX - 4.2, G - 1.9, 1.15, 0.7, { v: 0.3, amb: 0.7 }).draw();
    r.resetTransform();
    r.scaleAround(OWL_COLS / STAGE2, 0, 0);
    r.scaleAround(ZOOM, 32, 39);
    zzz(r, TX - 5, G - 5, s * 4);
  }
  r.resetTransform();
  r.scaleAround(OWL_COLS / STAGE2, 0, 0);
  r.scaleAround(ZOOM, 32, 39);
}

// src/mercury.ts
var N = 8;
var FPS2 = 12;
function surface(x, y, t, drops) {
  let h = 0.1 * Math.sin(x * 0.9 + t * 1.3) * Math.sin(y * 1.1 - t * 0.9) + 0.05 * Math.sin((x + y) * 0.7 - t * 2.1);
  for (const d of drops) {
    const age = t - d.at;
    if (age < 0) continue;
    const r = Math.hypot(x - d.x, y - d.y);
    const behind = age * 4 - r;
    if (behind < -0.8) continue;
    const env = Math.exp(-age * 0.85) * Math.exp(-Math.max(0, behind) * 0.35) / (1 + r * 0.25);
    h += d.amp * env * Math.cos(behind * 2.1);
  }
  return h;
}
var SILVER = ["#1f1a19", "#3a302e", "#5e4f4c", "#8a7470", "#b99c95", "#e9c6bb", "#fff0ea"];
var FIRE2 = ["#2a1407", "#56290f", "#8c4718", "#c66c27", "#e99a4f", "#fcc88c", "#fff2dc"];
var STEPS2 = SILVER.length;
var rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
var MIX = [0, 0.4, 0.62, 0.82, 1];
var PALETTES = MIX.map((k) => SILVER.map((s, i) => rgb(s).map((c, j) => Math.round(c + (rgb(FIRE2[i])[j] - c) * k))));
var STEEL = ["#0f0f11", "#1d1d21", "#2f2f35", "#45454c", "#5f5f67", "#7d7d86", "#a2a2ab"].map(rgb);
var ASH = ["#3c3c42", "#64646b", "#909098", "#bcbcc4", "#e4e4ea", "#ffffff"].map(rgb);
var FIRE_H = 12;
function fireDay(names) {
  return new Set(names.map((n) => n.trim().toLowerCase())).size > 3;
}
function flamePixel(i, j, t, seed = 0) {
  const yb = FIRE_H - 2 - j;
  if (yb < 0) return -1;
  const sway = Math.sin(yb * 0.75 - t * 6.5 + seed) * 0.55 * Math.min(1, yb / 6);
  const env = 1 - Math.abs(i + 0.5 + sway - N / 2) / 4.6;
  if (env <= 0) return -1;
  const lick = 0.8 + 0.24 * Math.sin(t * 6.1 + seed + i * 1.9) * Math.cos(t * 2.7 + i * 0.7);
  const tongue = 0.78 + 0.22 * Math.cos(i * 2.6 - t * 8 + seed);
  const H3 = (1.5 + 9.5 * env ** 1.3) * lick * tongue + rnd(i, Math.floor(t * FPS2), seed) * 1.3;
  if (yb > H3) return -1;
  const d = Math.min(H3 - yb, env * 4.4);
  return d < 0.8 ? 0 : d < 1.5 ? 1 : d < 2.2 ? 2 : d < 2.9 ? 3 : d < 3.5 ? 4 : 5;
}
function paintFire(data, mask, bead, t, seed) {
  const top = FIRE_H - N;
  for (let j = 0, k = 0; j < FIRE_H; j++)
    for (let i = 0; i < N; i++, k++) {
      const f = flamePixel(i, j, t, seed);
      const inBead = j >= top && mask[(j - top) * N + i];
      const c = f >= 0 ? ASH[f] : inBead ? STEEL[bead(i, j - top)] : null;
      if (!c) {
        data[k * 4 + 3] = 0;
        continue;
      }
      data[k * 4] = c[0];
      data[k * 4 + 1] = c[1];
      data[k * 4 + 2] = c[2];
      data[k * 4 + 3] = 255;
    }
}
var len = (v) => Math.hypot(v[0], v[1], v[2]);
var LIGHT = [-0.5, -0.62, 0.6].map((c, _, a) => c / len(a));
var HALF = [LIGHT[0], LIGHT[1], LIGHT[2] + 1].map((c, _, a) => c / len(a));
function shadeIndex(x, y, u, v, t, drops) {
  const e = 0.2;
  const X = x + 0.5 + u;
  const Y = y + 0.5 + v;
  const dx = (surface(X + e, Y, t, drops) - surface(X - e, Y, t, drops)) / (2 * e);
  const dy = (surface(X, Y + e, t, drops) - surface(X, Y - e, t, drops)) / (2 * e);
  const n = [u * 2.1 + dx * 0.9, v * 2.1 + dy * 0.9, 1];
  const l = len(n);
  const diff = Math.max(0, (n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]) / l);
  const spec = Math.pow(Math.max(0, (n[0] * HALF[0] + n[1] * HALF[1] + n[2] * HALF[2]) / l), 14);
  const val = 0.08 + 0.62 * diff + 0.55 * spec;
  return Math.max(0, Math.min(STEPS2 - 1, Math.round(val * (STEPS2 - 1))));
}
var rnd = (a, b, c) => {
  const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
  return s - Math.floor(s);
};
function beadMask(cx, cy) {
  const m = [];
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const edge = i === 0 || j === 0 || i === N - 1 || j === N - 1;
      const corner = (i === 0 || i === N - 1) && (j === 0 || j === N - 1);
      m.push(!corner && !(edge && rnd(cx * N + i, cy * N + j, 3) < 0.18));
    }
  return m;
}
function mercuryRipple(grid, cells, origin) {
  const drops = [];
  const t0 = performance.now();
  const now = () => (performance.now() - t0) / 1e3;
  let raf2 = 0;
  let last2 = -1;
  let nextRain = 0.3;
  let nextToday = 0.8;
  let stopped = false;
  grid.classList.add("fh-mercury");
  const drop = (x, y, amp = 1) => {
    drops.push({ x: x + 0.5, y: y + 0.5, at: now(), amp });
    if (drops.length > 12) drops.shift();
  };
  const beads = cells.map(
    (col, x) => col.map((cell, y) => {
      const fire2 = cell.classList.contains("is-fire");
      const canvas = document.createElement("canvas");
      canvas.width = N;
      canvas.height = fire2 ? FIRE_H : N;
      canvas.className = fire2 ? "fh-mercury-px fh-grey-fire" : "fh-mercury-px";
      cell.appendChild(canvas);
      cell.addEventListener("pointerenter", () => drop(x, y, 0.7));
      const level = Number(/fh-act-(\d)/.exec(cell.className)?.[1] ?? 0);
      const ctx = canvas.getContext("2d");
      return { ctx, img: ctx?.createImageData(N, canvas.height), pal: PALETTES[Math.min(4, level)], mask: beadMask(x, y), last: "", fire: fire2, seed: x * 7 + y * 3 };
    })
  );
  const draw = (t) => {
    beads.forEach(
      (col, x) => col.forEach((b, y) => {
        if (!b.ctx || !b.img) return;
        const d = b.img.data;
        let key2 = "";
        if (b.fire) {
          const img = b.img;
          paintFire(img.data, b.mask, (i, j) => Math.max(0, shadeIndex(x, y, (i + 0.5) / N - 0.5, (j + 0.5) / N - 0.5, t, drops) - 1), t, b.seed);
          b.ctx.putImageData(img, 0, 0);
          return;
        }
        for (let j = 0, k = 0; j < N; j++)
          for (let i = 0; i < N; i++, k++) {
            if (!b.mask[k]) {
              d[k * 4 + 3] = 0;
              continue;
            }
            const s = shadeIndex(x, y, (i + 0.5) / N - 0.5, (j + 0.5) / N - 0.5, t, drops);
            key2 += s;
            const c = b.pal[s];
            d[k * 4] = c[0];
            d[k * 4 + 1] = c[1];
            d[k * 4 + 2] = c[2];
            d[k * 4 + 3] = 255;
          }
        if (key2 === b.last) return;
        b.last = key2;
        b.ctx.putImageData(b.img, 0, 0);
      })
    );
  };
  const frame = () => {
    if (stopped) return;
    if (!grid.isConnected) return stop();
    raf2 = requestAnimationFrame(frame);
    const t = now();
    if (t - last2 < 1 / FPS2 || document.hidden) return;
    last2 = t;
    if (t > nextRain) {
      drop(Math.floor(Math.random() * cells.length), Math.floor(Math.random() * (cells[0]?.length ?? 7)), 0.6 + Math.random() * 0.5);
      nextRain = t + 1.2 + Math.random() * 2.2;
    }
    if (origin && t > nextToday) {
      drop(origin[0], origin[1], 1);
      nextToday = t + 5 + Math.random() * 3;
    }
    while (drops.length && t - drops[0].at > 6) drops.shift();
    draw(t);
  };
  const stop = () => {
    stopped = true;
    cancelAnimationFrame(raf2);
    grid.classList.remove("fh-mercury");
    for (const col of cells) for (const cell of col) cell.querySelector(".fh-mercury-px")?.remove();
  };
  draw(0);
  raf2 = requestAnimationFrame(frame);
  return stop;
}
function stillFire(cell) {
  const canvas = document.createElement("canvas");
  canvas.width = N;
  canvas.height = FIRE_H;
  canvas.className = "fh-mercury-px fh-grey-fire";
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const img = ctx.createImageData(N, FIRE_H);
  paintFire(img.data, beadMask(0, 0), (i, j) => Math.max(0, shadeIndex(0, 0, (i + 0.5) / N - 0.5, (j + 0.5) / N - 0.5, 0, []) - 1), 0.7, 0);
  ctx.putImageData(img, 0, 0);
  cell.appendChild(canvas);
}

// src/health-view.ts
var import_obsidian5 = require("obsidian");
var KEY = "YYYY-MM-DD";
var SVG_NS = "http://www.w3.org/2000/svg";
var DAYS5 = ["\u0434\u0435\u043D\u044C", "\u0434\u043D\u044F", "\u0434\u043D\u0435\u0439"];
var kg1 = (v) => String(Math.round(v * 10) / 10).replace(".", ",");
var int = (v) => Math.round(v).toLocaleString("ru-RU");
function svg(tag, attrs) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const k in attrs) el.setAttribute(k, String(attrs[k]));
  return el;
}
function countUp(el, to, animate, fmt3) {
  if (!animate || !Number.isFinite(to)) {
    el.textContent = fmt3(to);
    return;
  }
  const t0 = performance.now();
  const from = to * 0.9;
  const tick = (t) => {
    const k = Math.min(1, (t - t0) / 700);
    el.textContent = fmt3(from + (to - from) * (1 - Math.pow(1 - k, 3)));
    if (k < 1 && el.isConnected) requestAnimationFrame(tick);
  };
  el.textContent = fmt3(from);
  requestAnimationFrame(tick);
}
function disabledCard(root, p) {
  const card = root.createDiv({ cls: "fh-card" });
  card.createDiv({ cls: "fh-title", text: "\u0412\u0435\u0441 \u0438 \u043F\u0438\u0442\u0430\u043D\u0438\u0435 \u0432\u044B\u043A\u043B\u044E\u0447\u0435\u043D\u044B" });
  card.createDiv({ cls: "fh-muted", text: "\u0412\u043A\u043B\u044E\u0447\u0438\u0442\u0435 \u0438\u0445 \u0432 \u043D\u0430\u0441\u0442\u0440\u043E\u0439\u043A\u0430\u0445 ObsOrg \u2192 \xAB\u0412\u0435\u0441 \u0442\u0435\u043B\u0430 \u0438 \u043F\u0438\u0442\u0430\u043D\u0438\u0435\xBB." });
  const b = card.createEl("button", { cls: "mod-cta", text: "\u0412\u043A\u043B\u044E\u0447\u0438\u0442\u044C" });
  b.addEventListener("click", async () => {
    p.settings.healthEnabled = true;
    await p.saveSettings();
  });
}
function addButton(parent, icon, text, onClick, cta = true) {
  const b = parent.createEl("button", { cls: (cta ? "mod-cta " : "") + "fh-stats-add" });
  (0, import_obsidian5.setIcon)(b.createSpan(), icon);
  b.createSpan({ text });
  b.addEventListener("click", onClick);
  return b;
}
function wantsDown(w) {
  return !w || w.goal === void 0 || w.goal <= w.first.w;
}
var chartDays = 90;
function renderWeight(root, p, anim) {
  const tr = p.workouts;
  if (!tr.healthOn) return disabledCard(root, p);
  const w = tr.weight();
  const d = tr.diet();
  const down = wantsDown(w);
  const hero = root.createDiv({ cls: "fh-card fh-body-hero" });
  const head = hero.createDiv({ cls: "fh-row-between" });
  const t = head.createDiv({ cls: "fh-title fh-stats-title" });
  (0, import_obsidian5.setIcon)(t.createSpan({ cls: "fh-body-icon" }), "scale");
  t.createSpan({ text: "\u0412\u0435\u0441 \u0442\u0435\u043B\u0430" });
  addButton(head, "plus", "\u0412\u0437\u0432\u0435\u0441\u0438\u0442\u044C\u0441\u044F", () => new WeightModal(p, w?.current).open());
  if (!w) {
    hero.createDiv({ cls: "fh-muted fh-body-empty", text: "\u0412\u0437\u0432\u0435\u0448\u0438\u0432\u0430\u043D\u0438\u0439 \u043F\u043E\u043A\u0430 \u043D\u0435\u0442. \u0417\u0430\u043F\u0438\u0448\u0438\u0442\u0435 \u0432 \u0437\u0430\u043C\u0435\u0442\u043A\u0435 \u0434\u043D\u044F \u0441\u0442\u0440\u043E\u043A\u0443 \xAB\u0412\u0435\u0441 \u0442\u0435\u043B\u0430: 72,4\xBB \u0438\u043B\u0438 \u043D\u0430\u0436\u043C\u0438\u0442\u0435 \xAB\u0412\u0437\u0432\u0435\u0441\u0438\u0442\u044C\u0441\u044F\xBB." });
    return;
  }
  const big = hero.createDiv({ cls: "fh-body-big" });
  countUp(big.createSpan({ cls: "fh-body-num" }), w.current, anim, kg1);
  big.createSpan({ cls: "fh-body-unit", text: "\u043A\u0433" });
  hero.createDiv({ cls: "fh-muted fh-body-when", text: w.idle === 0 ? "\u0441\u0435\u0433\u043E\u0434\u043D\u044F" : w.idle === 1 ? "\u0432\u0447\u0435\u0440\u0430" : `${w.idle} ${pluralRu(w.idle, DAYS5)} \u043D\u0430\u0437\u0430\u0434` });
  hero.createDiv({ cls: "fh-body-phrase", text: bodyPhrase(w, d, Math.floor(Date.now() / 2e4), down) });
  const tiles = hero.createDiv({ cls: "fh-stats-tiles" });
  const tile = (label, value, tone2, tip, i) => {
    const el = tiles.createDiv({ cls: `fh-stats-tile ${tone2 ? "is-" + tone2 : ""}` });
    el.style.setProperty("--i", String(i));
    (0, import_obsidian5.setTooltip)(el, tip);
    el.createDiv({ cls: "fh-stats-num fh-body-delta", text: value });
    el.createDiv({ cls: "fh-stats-label", text: label });
  };
  const tone = (v) => v === void 0 || Math.abs(v) < 0.1 ? "" : v < 0 === down ? "good" : "bad";
  tile("\u0437\u0430 \u043D\u0435\u0434\u0435\u043B\u044E", formatDelta(w.change7), tone(w.change7), "\u041A \u043F\u043E\u0441\u043B\u0435\u0434\u043D\u0435\u043C\u0443 \u0432\u0437\u0432\u0435\u0448\u0438\u0432\u0430\u043D\u0438\u044E \u043D\u0435\u0434\u0435\u043B\u044E \u043D\u0430\u0437\u0430\u0434 \u0438 \u0440\u0430\u043D\u044C\u0448\u0435", 0);
  tile("\u0437\u0430 \u043C\u0435\u0441\u044F\u0446", formatDelta(w.change30), tone(w.change30), "\u041A \u043F\u043E\u0441\u043B\u0435\u0434\u043D\u0435\u043C\u0443 \u0432\u0437\u0432\u0435\u0448\u0438\u0432\u0430\u043D\u0438\u044E \u043C\u0435\u0441\u044F\u0446 \u043D\u0430\u0437\u0430\u0434 \u0438 \u0440\u0430\u043D\u044C\u0448\u0435", 1);
  const total = Math.round((w.current - w.first.w) * 10) / 10;
  tile("\u0441 \u043D\u0430\u0447\u0430\u043B\u0430", formatDelta(total), tone(total), `\u0421 ${(0, import_obsidian5.moment)(w.first.date, KEY).format("D MMMM YYYY")}: ${formatKg(w.first.w)}`, 2);
  if (w.goal !== void 0) tile("\u0434\u043E \u0446\u0435\u043B\u0438", w.toGoal === 0 ? "\u2713" : formatKg(Math.abs(w.toGoal)), "", `\u0426\u0435\u043B\u044C ${formatKg(w.goal)}`, 3);
  else tile("\u043C\u0438\u043D / \u043C\u0430\u043A\u0441", `${kg1(w.min.w)} / ${kg1(w.max.w)}`, "", "\u041C\u0438\u043D\u0438\u043C\u0443\u043C \u0438 \u043C\u0430\u043A\u0441\u0438\u043C\u0443\u043C \u0437\u0430 \u0432\u0441\u0451 \u0432\u0440\u0435\u043C\u044F", 3);
  if (w.goal !== void 0) {
    const g = hero.createDiv({ cls: "fh-body-goal" });
    const labels = g.createDiv({ cls: "fh-row-between fh-muted" });
    labels.createSpan({ text: `\u0441\u0442\u0430\u0440\u0442 ${formatKg(w.first.w)}` });
    labels.createSpan({ text: `${Math.round((w.progress ?? 0) * 100)}% \u043F\u0443\u0442\u0438` });
    labels.createSpan({ text: `\u0446\u0435\u043B\u044C ${formatKg(w.goal)}` });
    const fill = g.createDiv({ cls: "fh-body-goal-bar" }).createDiv({ cls: "fh-body-goal-fill" });
    const pct = `${Math.round((w.progress ?? 0) * 100)}%`;
    if (anim) {
      fill.style.width = "0%";
      window.setTimeout(() => fill.style.width = pct, 120);
    } else fill.style.width = pct;
  }
  const card = root.createDiv({ cls: "fh-card fh-body-chart-card" });
  const ch = card.createDiv({ cls: "fh-row-between" });
  ch.createDiv({ cls: "fh-title", text: "\u0414\u0438\u043D\u0430\u043C\u0438\u043A\u0430" });
  const per = ch.createDiv({ cls: "fh-seg fh-seg-small" });
  for (const [n, label] of [[30, "30 \u0434\u043D"], [90, "90 \u0434\u043D"], [0, "\u0432\u0441\u0451"]]) {
    const b = per.createEl("button", { cls: "fh-seg-btn" + (chartDays === n ? " is-active" : ""), text: label });
    b.addEventListener("click", () => {
      chartDays = n;
      root.dispatchEvent(new CustomEvent("fh-stats-rerender"));
    });
  }
  weightChart(card.createDiv({ cls: "fh-body-chart" }), w, chartDays, anim);
  const rec = root.createDiv({ cls: "fh-card" });
  rec.createDiv({ cls: "fh-title", text: "\u0412\u0437\u0432\u0435\u0448\u0438\u0432\u0430\u043D\u0438\u044F" });
  const list = rec.createDiv({ cls: "fh-stats-entries" });
  const pts = w.points.slice(-10).reverse();
  pts.forEach((pt, i) => {
    const prev = w.points[w.points.length - 2 - i];
    const row = list.createDiv({ cls: "fh-stats-entry" });
    row.style.setProperty("--i", String(i));
    row.createSpan({ cls: "fh-stats-entry-name", text: (0, import_obsidian5.moment)(pt.date, KEY).format("D MMMM, dd") });
    row.createSpan({ cls: "fh-stats-entry-sets", text: formatKg(pt.w) });
    if (prev) {
      const dv = Math.round((pt.w - prev.w) * 10) / 10;
      row.createSpan({ cls: `fh-body-d ${dv === 0 ? "" : dv < 0 === down ? "is-good" : "is-bad"}`, text: formatDelta(dv) });
    }
    row.addEventListener("click", () => void tr.openDay(pt.date));
  });
}
function weightChart(el, w, days, anim) {
  const from = days ? (0, import_obsidian5.moment)().subtract(days, "days").format(KEY) : w.points[0].date;
  let pts = w.points.filter((x) => x.date >= from);
  if (pts.length < 2) pts = w.points.slice(-2);
  if (pts.length < 2) {
    el.createDiv({ cls: "fh-muted", text: "\u0414\u043B\u044F \u0433\u0440\u0430\u0444\u0438\u043A\u0430 \u043D\u0443\u0436\u043D\u043E \u0445\u043E\u0442\u044F \u0431\u044B \u0434\u0432\u0430 \u0432\u0437\u0432\u0435\u0448\u0438\u0432\u0430\u043D\u0438\u044F." });
    return;
  }
  const W2 = 320;
  const H3 = 140;
  const pad3 = { l: 34, r: 8, t: 10, b: 20 };
  const t0 = (0, import_obsidian5.moment)(pts[0].date, KEY).valueOf();
  const t1 = Math.max(t0 + 864e5, (0, import_obsidian5.moment)(pts[pts.length - 1].date, KEY).valueOf());
  const vals = pts.map((x) => x.w);
  if (w.goal !== void 0) vals.push(w.goal);
  let lo = Math.min(...vals);
  let hi = Math.max(...vals);
  if (hi - lo < 1) {
    lo -= 0.5;
    hi += 0.5;
  }
  const m = (hi - lo) * 0.12;
  lo -= m;
  hi += m;
  const X = (date) => pad3.l + ((0, import_obsidian5.moment)(date, KEY).valueOf() - t0) / (t1 - t0) * (W2 - pad3.l - pad3.r);
  const Y = (v) => pad3.t + (1 - (v - lo) / (hi - lo)) * (H3 - pad3.t - pad3.b);
  const s = svg("svg", { viewBox: `0 0 ${W2} ${H3}`, class: "fh-wchart" + (anim ? " is-anim" : "") });
  for (let k = 0; k <= 3; k++) {
    const v = lo + (hi - lo) * k / 3;
    s.appendChild(svg("line", { x1: pad3.l, x2: W2 - pad3.r, y1: Y(v), y2: Y(v), class: "fh-wchart-grid" }));
    const tx = svg("text", { x: pad3.l - 4, y: Y(v) + 3, class: "fh-wchart-label", "text-anchor": "end" });
    tx.textContent = kg1(v);
    s.appendChild(tx);
  }
  for (const [date, anchor] of [[pts[0].date, "start"], [pts[pts.length - 1].date, "end"]]) {
    const tx = svg("text", { x: X(date), y: H3 - 5, class: "fh-wchart-label", "text-anchor": anchor });
    tx.textContent = (0, import_obsidian5.moment)(date, KEY).format("D MMM");
    s.appendChild(tx);
  }
  if (w.goal !== void 0) {
    s.appendChild(svg("line", { x1: pad3.l, x2: W2 - pad3.r, y1: Y(w.goal), y2: Y(w.goal), class: "fh-wchart-goal" }));
    const gt = svg("text", { x: W2 - pad3.r, y: Y(w.goal) - 3, class: "fh-wchart-label is-goal", "text-anchor": "end" });
    gt.textContent = `\u0446\u0435\u043B\u044C ${kg1(w.goal)}`;
    s.appendChild(gt);
  }
  const line2 = pts.map((x, i) => `${i ? "L" : "M"}${X(x.date).toFixed(1)},${Y(x.w).toFixed(1)}`).join(" ");
  const base = Y(lo);
  s.appendChild(svg("path", { d: `${line2} L${X(pts[pts.length - 1].date).toFixed(1)},${base} L${X(pts[0].date).toFixed(1)},${base} Z`, class: "fh-wchart-area" }));
  s.appendChild(svg("path", { d: line2, class: "fh-wchart-line", pathLength: 1 }));
  pts.forEach((x, i) => {
    const c = svg("circle", { cx: X(x.date), cy: Y(x.w), r: i === pts.length - 1 ? 3.6 : 2.2, class: "fh-wchart-dot" + (i === pts.length - 1 ? " is-last" : "") });
    c.style.setProperty("--i", String(i));
    const title = svg("title", {});
    title.textContent = `${(0, import_obsidian5.moment)(x.date, KEY).format("D MMMM")}: ${formatKg(x.w)}`;
    c.appendChild(title);
    s.appendChild(c);
  });
  el.appendChild(s);
}
function renderDiet(root, p, anim) {
  const tr = p.workouts;
  if (!tr.healthOn) return disabledCard(root, p);
  const d = tr.diet();
  const w = tr.weight();
  const t = d.today;
  const g = d.goals;
  const hero = root.createDiv({ cls: "fh-card fh-body-hero" });
  const head = hero.createDiv({ cls: "fh-row-between" });
  const title = head.createDiv({ cls: "fh-title fh-stats-title" });
  (0, import_obsidian5.setIcon)(title.createSpan({ cls: "fh-body-icon" }), "utensils");
  title.createSpan({ text: "\u041F\u0438\u0442\u0430\u043D\u0438\u0435 \u0441\u0435\u0433\u043E\u0434\u043D\u044F" });
  const btns = head.createDiv({ cls: "fh-body-btns" });
  addButton(btns, "droplet", "250 \u043C\u043B", () => void addWater(p, 250), false);
  addButton(btns, "plus", "\u0415\u0434\u0430", () => new MealModal(p).open());
  const bars = hero.createDiv({ cls: "fh-macros" });
  const bar = (label, v, goal, unit, cls, i) => {
    const row = bars.createDiv({ cls: `fh-macro ${cls}` });
    row.style.setProperty("--i", String(i));
    row.createSpan({ cls: "fh-macro-label", text: label });
    const track = row.createDiv({ cls: "fh-macro-bar" });
    const fill = track.createDiv({ cls: "fh-macro-fill" });
    const val = v ?? 0;
    const over = goal > 0 && val > goal * 1.1 && cls === "is-kcal";
    row.toggleClass("is-over", over);
    row.toggleClass("is-done", goal > 0 && val >= goal * 0.9 && !over);
    const pct = goal > 0 ? Math.min(100, val / goal * 100) : val > 0 ? 100 : 0;
    if (anim) {
      fill.style.width = "0%";
      window.setTimeout(() => fill.style.width = `${pct}%`, 120 + i * 80);
    } else fill.style.width = `${pct}%`;
    row.createSpan({ cls: "fh-macro-val", text: `${unit === "\u043B" ? kg1(val) : int(val)}${goal > 0 ? ` / ${unit === "\u043B" ? kg1(goal) : int(goal)}` : ""} ${unit}` });
  };
  bar("\u041A\u0430\u043B\u043E\u0440\u0438\u0438", t.kcal, g.kcal, "\u043A\u043A\u0430\u043B", "is-kcal", 0);
  bar("\u0411\u0435\u043B\u043A\u0438", t.protein, g.protein, "\u0433", "is-protein", 1);
  if (t.fat !== void 0 || t.carbs !== void 0) {
    bar("\u0416\u0438\u0440\u044B", t.fat, 0, "\u0433", "is-fat", 2);
    bar("\u0423\u0433\u043B\u0435\u0432\u043E\u0434\u044B", t.carbs, 0, "\u0433", "is-carbs", 3);
  }
  bar("\u0412\u043E\u0434\u0430", t.water, g.water, "\u043B", "is-water", 4);
  hero.createDiv({ cls: "fh-body-phrase", text: bodyPhrase(w, d, Math.floor(Date.now() / 2e4) + 1, wantsDown(w)) });
  const meals = root.createDiv({ cls: "fh-card" });
  const mh = meals.createDiv({ cls: "fh-row-between" });
  mh.createDiv({ cls: "fh-title", text: "\u041F\u0440\u0438\u0451\u043C\u044B \u043F\u0438\u0449\u0438" });
  const open = mh.createEl("button", { cls: "fh-stats-link", text: "\u0417\u0430\u043C\u0435\u0442\u043A\u0430 \u0434\u043D\u044F" });
  open.addEventListener("click", () => void tr.openDay(todayKey()));
  if (!t.meals.length) {
    meals.createDiv({ cls: "fh-muted", text: `\u041F\u043E\u043A\u0430 \u043F\u0443\u0441\u0442\u043E. \u041F\u043E\u0434 \u0437\u0430\u0433\u043E\u043B\u043E\u0432\u043A\u043E\u043C \xAB## ${p.settings.dietHeading || "\u041F\u0438\u0442\u0430\u043D\u0438\u0435"}\xBB \u0432 \u0437\u0430\u043C\u0435\u0442\u043A\u0435 \u0434\u043D\u044F: \xAB- \u041E\u0431\u0435\u0434: \u0433\u0440\u0435\u0447\u043A\u0430 \u0441 \u043A\u0443\u0440\u0438\u0446\u0435\u0439 \xB7 650 \u043A\u043A\u0430\u043B \xB7 \u0411 45\xBB.` });
  } else {
    const list = meals.createDiv({ cls: "fh-stats-entries" });
    t.meals.forEach((m, i) => {
      const row = list.createDiv({ cls: "fh-stats-entry" });
      row.style.setProperty("--i", String(i));
      row.createSpan({ cls: "fh-stats-entry-name", text: m.name });
      const what = m.text.replace(/\d+(?:[.,]\d+)?\s*(?:ккал|kcal)/giu, "").replace(/\s*[·,]\s*(?=[·,]|$)/g, "").replace(/\s*·\s*/g, " \xB7 ").replace(/^[\s·,]+|[\s·,]+$/g, "");
      if (what) row.createSpan({ cls: "fh-muted fh-meal-what", text: what });
      if (m.kcal) row.createSpan({ cls: "fh-stats-entry-sets", text: `${int(m.kcal)} \u043A\u043A\u0430\u043B` });
      row.addEventListener("click", () => void tr.openDay(todayKey(), m.line));
    });
  }
  const hist = root.createDiv({ cls: "fh-card" });
  hist.createDiv({ cls: "fh-title", text: "14 \u0434\u043D\u0435\u0439" });
  kcalChart(hist.createDiv({ cls: "fh-kcal-chart" }), d.days, g.kcal, (date) => void tr.openDay(date));
  const tiles = root.createDiv({ cls: "fh-card fh-stats-tiles fh-diet-tiles" });
  const tile = (label, value, tip, i) => {
    const el = tiles.createDiv({ cls: "fh-stats-tile" });
    el.style.setProperty("--i", String(i));
    (0, import_obsidian5.setTooltip)(el, tip);
    el.createDiv({ cls: "fh-stats-num", text: value });
    el.createDiv({ cls: "fh-stats-label", text: label });
  };
  tile("\u043A\u043A\u0430\u043B \u0432 \u0441\u0440\u0435\u0434\u043D\u0435\u043C", d.avgKcal !== void 0 ? int(d.avgKcal) : "\u2014", "\u0417\u0430 \u0434\u043D\u0438 \u0441 \u0437\u0430\u043F\u0438\u0441\u044F\u043C\u0438 \u0438\u0437 \u043F\u043E\u0441\u043B\u0435\u0434\u043D\u0438\u0445 7", 0);
  tile("\u0431\u0435\u043B\u043E\u043A \u0432 \u0441\u0440\u0435\u0434\u043D\u0435\u043C", d.avgProtein !== void 0 ? `${int(d.avgProtein)} \u0433` : "\u2014", "\u0417\u0430 \u0434\u043D\u0438 \u0441 \u0437\u0430\u043F\u0438\u0441\u044F\u043C\u0438 \u0438\u0437 \u043F\u043E\u0441\u043B\u0435\u0434\u043D\u0438\u0445 7", 1);
  tile("\u0432\u043E\u0434\u044B \u0432 \u0441\u0440\u0435\u0434\u043D\u0435\u043C", d.avgWater !== void 0 ? `${kg1(d.avgWater)} \u043B` : "\u2014", "\u0417\u0430 \u0434\u043D\u0438 \u0441 \u0437\u0430\u043F\u0438\u0441\u044F\u043C\u0438 \u0438\u0437 \u043F\u043E\u0441\u043B\u0435\u0434\u043D\u0438\u0445 7", 2);
  tile(g.kcal > 0 ? "\u0434\u043D\u0435\u0439 \u0432 \u043D\u043E\u0440\u043C\u0435" : "\u0434\u043D\u0435\u0439 \u0437\u0430\u043F\u0438\u0441\u0430\u043D\u043E", g.kcal > 0 ? `${d.onGoal7}/${d.logged7}` : `${d.logged7}/7`, g.kcal > 0 ? "\u0414\u043D\u0435\u0439 \u0437\u0430 \u043D\u0435\u0434\u0435\u043B\u044E, \u043A\u043E\u0433\u0434\u0430 \u043A\u0430\u043B\u043E\u0440\u0438\u0438 \u0432 \u043F\u0440\u0435\u0434\u0435\u043B\u0430\u0445 \xB110 % \u043E\u0442 \u043D\u043E\u0440\u043C\u044B" : "\u0414\u043D\u0435\u0439 \u0441 \u043A\u0430\u043B\u043E\u0440\u0438\u044F\u043C\u0438 \u0437\u0430 \u043F\u043E\u0441\u043B\u0435\u0434\u043D\u0438\u0435 7", 3);
  if (d.streak > 1) tiles.createDiv({ cls: "fh-stats-idle fh-diet-streak", text: `\u0420\u0430\u0446\u0438\u043E\u043D \u0437\u0430\u043F\u0438\u0441\u044B\u0432\u0430\u0435\u0442\u0441\u044F ${d.streak} ${pluralRu(d.streak, DAYS5)} \u043F\u043E\u0434\u0440\u044F\u0434` });
}
function kcalChart(el, days, goal, open) {
  const W2 = 320;
  const H3 = 120;
  const pad3 = { l: 4, r: 4, t: 8, b: 18 };
  const max = Math.max(goal * 1.25, ...days.map((d) => d.kcal ?? 0), 1);
  const bw = (W2 - pad3.l - pad3.r) / days.length;
  const Y = (v) => pad3.t + (1 - v / max) * (H3 - pad3.t - pad3.b);
  const s = svg("svg", { viewBox: `0 0 ${W2} ${H3}`, class: "fh-kchart" });
  days.forEach((d, i) => {
    const x = pad3.l + i * bw + bw * 0.15;
    const v = d.kcal ?? 0;
    const cls = !d.kcal ? "is-empty" : goal > 0 ? v > goal * 1.1 ? "is-over" : v >= goal * 0.9 ? "is-ok" : "is-under" : "is-ok";
    const h = d.kcal ? Math.max(2, H3 - pad3.b - Y(v)) : 2;
    const r = svg("rect", { x, y: H3 - pad3.b - h, width: bw * 0.7, height: h, rx: 2, class: cls });
    r.style.setProperty("--i", String(i));
    const t = svg("title", {});
    t.textContent = `${(0, import_obsidian5.moment)(d.date, KEY).format("D MMMM, dd")}: ${d.kcal ? `${int(v)} \u043A\u043A\u0430\u043B` : "\u043D\u0435 \u0437\u0430\u043F\u0438\u0441\u0430\u043D\u043E"}${d.water ? ` \xB7 \u0432\u043E\u0434\u0430 ${kg1(d.water)} \u043B` : ""}`;
    r.appendChild(t);
    r.addEventListener("click", () => open(d.date));
    s.appendChild(r);
    if (i % 2 === days.length % 2 || i === days.length - 1) {
      const tx = svg("text", { x: x + bw * 0.35, y: H3 - 5, class: "fh-wchart-label", "text-anchor": "middle" });
      tx.textContent = (0, import_obsidian5.moment)(d.date, KEY).format("D");
      s.appendChild(tx);
    }
  });
  if (goal > 0) {
    s.appendChild(svg("line", { x1: pad3.l, x2: W2 - pad3.r, y1: Y(goal), y2: Y(goal), class: "fh-wchart-goal" }));
  }
  el.appendChild(s);
}
async function addWater(p, ml) {
  try {
    await p.workouts.addLine(todayKey(), p.settings.dietHeading || "\u041F\u0438\u0442\u0430\u043D\u0438\u0435", `- \u0412\u043E\u0434\u0430: ${ml} \u043C\u043B`);
    new import_obsidian5.Notice(`\u0412\u043E\u0434\u0430 +${ml} \u043C\u043B`);
  } catch (e) {
    console.error(e);
    new import_obsidian5.Notice("\u041D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u0437\u0430\u043F\u0438\u0441\u0430\u0442\u044C \u0432\u043E\u0434\u0443");
  }
}
var WeightModal = class extends import_obsidian5.Modal {
  constructor(plugin, last2) {
    super(plugin.app);
    this.plugin = plugin;
    this.last = last2;
  }
  onOpen() {
    this.titleEl.setText("\u0412\u0435\u0441 \u0441\u0435\u0433\u043E\u0434\u043D\u044F");
    const { contentEl } = this;
    contentEl.addClass("fh-wo-modal");
    const form = contentEl.createEl("form", { cls: "fh-wo-form" });
    const l = form.createEl("label", { cls: "fh-wo-field is-wide" });
    l.createSpan({ cls: "fh-wo-label", text: "\u0412\u0435\u0441, \u043A\u0433" });
    const input = l.createEl("input", { type: "number", attr: { step: "0.1", min: "20", max: "400", inputmode: "decimal", placeholder: "72,4" } });
    if (this.last) input.value = String(this.last);
    contentEl.createDiv({ cls: "fh-muted fh-wo-where", text: "\u0417\u0430\u043F\u0438\u0448\u0435\u0442\u0441\u044F \u0432 \u0437\u0430\u043C\u0435\u0442\u043A\u0443 \u0434\u043D\u044F \u0441\u0442\u0440\u043E\u043A\u043E\u0439 \xAB\u0412\u0435\u0441 \u0442\u0435\u043B\u0430: \u2026\xBB. \u0415\u0441\u043B\u0438 \u0432\u044B \u0443\u0436\u0435 \u0432\u0437\u0432\u0435\u0448\u0438\u0432\u0430\u043B\u0438\u0441\u044C \u0441\u0435\u0433\u043E\u0434\u043D\u044F, \u0437\u043D\u0430\u0447\u0435\u043D\u0438\u0435 \u0437\u0430\u043C\u0435\u043D\u0438\u0442\u0441\u044F." });
    const buttons = contentEl.createDiv({ cls: "modal-button-container" });
    const ok = buttons.createEl("button", { cls: "mod-cta", text: "\u0417\u0430\u043F\u0438\u0441\u0430\u0442\u044C" });
    buttons.createEl("button", { text: "\u041E\u0442\u043C\u0435\u043D\u0430" }).addEventListener("click", () => this.close());
    const submit = async () => {
      const v = parseFloat(input.value.replace(",", "."));
      if (!(v >= 20 && v <= 400)) return new import_obsidian5.Notice("\u0412\u0435\u0441 \u2014 \u0447\u0438\u0441\u043B\u043E \u043E\u0442 20 \u0434\u043E 400");
      ok.disabled = true;
      try {
        await this.plugin.workouts.setWeight(todayKey(), v);
        new import_obsidian5.Notice(`\u0412\u0435\u0441 ${formatKg(v)} \u0437\u0430\u043F\u0438\u0441\u0430\u043D`);
        this.close();
      } catch (e) {
        console.error(e);
        new import_obsidian5.Notice("\u041D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u0437\u0430\u043F\u0438\u0441\u0430\u0442\u044C \u0432\u0435\u0441");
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
};
var MEALS = ["\u0417\u0430\u0432\u0442\u0440\u0430\u043A", "\u041E\u0431\u0435\u0434", "\u0423\u0436\u0438\u043D", "\u041F\u0435\u0440\u0435\u043A\u0443\u0441"];
var MealModal = class extends import_obsidian5.Modal {
  constructor(plugin) {
    super(plugin.app);
    this.plugin = plugin;
  }
  onOpen() {
    this.titleEl.setText("\u0415\u0434\u0430 \u0441\u0435\u0433\u043E\u0434\u043D\u044F");
    const { contentEl } = this;
    contentEl.addClass("fh-wo-modal");
    const form = contentEl.createEl("form", { cls: "fh-wo-form" });
    const field = (label, cls = "") => {
      const l = form.createEl("label", { cls: `fh-wo-field ${cls}` });
      l.createSpan({ cls: "fh-wo-label", text: label });
      return l;
    };
    const mealSel = field("\u041F\u0440\u0438\u0451\u043C", "is-half").createEl("select");
    for (const m of MEALS) mealSel.createEl("option", { text: m, attr: { value: m } });
    const h = (/* @__PURE__ */ new Date()).getHours();
    mealSel.value = h < 11 ? "\u0417\u0430\u0432\u0442\u0440\u0430\u043A" : h < 16 ? "\u041E\u0431\u0435\u0434" : h < 21 ? "\u0423\u0436\u0438\u043D" : "\u041F\u0435\u0440\u0435\u043A\u0443\u0441";
    const kcalIn = field("\u041A\u043A\u0430\u043B", "is-half").createEl("input", { type: "number", attr: { min: "0", inputmode: "numeric", placeholder: "650" } });
    const whatIn = field("\u0427\u0442\u043E \u0435\u043B\u0438", "is-wide").createEl("input", { type: "text", attr: { placeholder: "\u0433\u0440\u0435\u0447\u043A\u0430 \u0441 \u043A\u0443\u0440\u0438\u0446\u0435\u0439", autocomplete: "off" } });
    const pIn = field("\u0411\u0435\u043B\u043A\u0438, \u0433").createEl("input", { type: "number", attr: { min: "0", inputmode: "numeric", placeholder: "\u2014" } });
    const fIn = field("\u0416\u0438\u0440\u044B, \u0433").createEl("input", { type: "number", attr: { min: "0", inputmode: "numeric", placeholder: "\u2014" } });
    const cIn = field("\u0423\u0433\u043B\u0435\u0432\u043E\u0434\u044B, \u0433").createEl("input", { type: "number", attr: { min: "0", inputmode: "numeric", placeholder: "\u2014" } });
    const log2 = this.plugin.workouts.healthLog();
    const seen = /* @__PURE__ */ new Set();
    const recent = [];
    for (const k of Object.keys(log2).sort().reverse()) {
      for (const m of log2[k].meals) {
        const id = (m.text || m.name).toLowerCase();
        if (!m.text || seen.has(id)) continue;
        seen.add(id);
        recent.push(m);
      }
      if (recent.length >= 8) break;
    }
    if (recent.length) {
      const chips = contentEl.createDiv({ cls: "fh-wo-chips" });
      chips.createSpan({ cls: "fh-muted", text: "\u041D\u0435\u0434\u0430\u0432\u043D\u0435\u0435:" });
      for (const m of recent.slice(0, 8)) {
        const what = m.text.split(/\s*[·,]\s*/)[0];
        const b = chips.createEl("button", { cls: "fh-wo-chip", text: what.length > 24 ? what.slice(0, 24) + "\u2026" : what, attr: { type: "button" } });
        (0, import_obsidian5.setTooltip)(b, `${m.name}: ${m.text}`);
        b.addEventListener("click", () => {
          whatIn.value = what;
          kcalIn.value = m.kcal ? String(m.kcal) : "";
          const g = (re) => m.text.match(re)?.[1] ?? "";
          pIn.value = g(/(?<![а-яё])б\s*[:\-]?\s*(\d+)/iu);
          fIn.value = g(/(?<![а-яё])ж\s*[:\-]?\s*(\d+)/iu);
          cIn.value = g(/(?<![а-яё])у\s*[:\-]?\s*(\d+)/iu);
          update();
        });
      }
    }
    const preview = contentEl.createDiv({ cls: "fh-wo-preview" });
    contentEl.createDiv({ cls: "fh-muted fh-wo-where", text: `\u0421\u0442\u0440\u043E\u043A\u0430 \u043F\u043E\u043F\u0430\u0434\u0451\u0442 \u0432 \u0437\u0430\u043C\u0435\u0442\u043A\u0443 \u0434\u043D\u044F \u043F\u043E\u0434 \u0437\u0430\u0433\u043E\u043B\u043E\u0432\u043E\u043A \xAB${this.plugin.settings.dietHeading || "\u041F\u0438\u0442\u0430\u043D\u0438\u0435"}\xBB.` });
    const buttons = contentEl.createDiv({ cls: "modal-button-container" });
    const ok = buttons.createEl("button", { cls: "mod-cta", text: "\u0417\u0430\u043F\u0438\u0441\u0430\u0442\u044C" });
    buttons.createEl("button", { text: "\u041E\u0442\u043C\u0435\u043D\u0430" }).addEventListener("click", () => this.close());
    const n = (i) => Math.round(Number(i.value)) || void 0;
    const line2 = () => whatIn.value.trim() || n(kcalIn) ? formatMeal(mealSel.value, whatIn.value.replace(/[\n:]/g, " "), n(kcalIn), n(pIn), n(fIn), n(cIn)) : null;
    const update = () => {
      const l = line2();
      preview.setText(l ?? "\u041D\u0430\u043F\u0438\u0448\u0438\u0442\u0435, \u0447\u0442\u043E \u0435\u043B\u0438, \u0438\u043B\u0438 \u043A\u0430\u043B\u043E\u0440\u0438\u0438");
      preview.toggleClass("is-empty", !l);
      ok.disabled = !l;
    };
    const submit = async () => {
      const l = line2();
      if (!l) return;
      ok.disabled = true;
      try {
        await this.plugin.workouts.addLine(todayKey(), this.plugin.settings.dietHeading || "\u041F\u0438\u0442\u0430\u043D\u0438\u0435", l);
        new import_obsidian5.Notice(`\u0417\u0430\u043F\u0438\u0441\u0430\u043D\u043E: ${l.replace(/^- /, "")}`);
        this.close();
      } catch (e) {
        console.error(e);
        new import_obsidian5.Notice("\u041D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u0437\u0430\u043F\u0438\u0441\u0430\u0442\u044C");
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
};
function renderDayHealth(el, p, date) {
  if (!p.workouts.healthOn) return;
  const h = p.workouts.healthLog()[date];
  if (!h) return;
  const parts = [];
  if (h.weight !== void 0) parts.push(`\u0432\u0435\u0441 ${formatKg(h.weight)}`);
  if (h.kcal !== void 0) parts.push(`${int(h.kcal)} \u043A\u043A\u0430\u043B`);
  if (h.protein !== void 0) parts.push(`\u0431\u0435\u043B\u043E\u043A ${int(h.protein)} \u0433`);
  if (h.water !== void 0) parts.push(`\u0432\u043E\u0434\u0430 ${kg1(h.water)} \u043B`);
  if (parts.length) {
    const line2 = el.createDiv({ cls: "fh-detail-line" });
    (0, import_obsidian5.setIcon)(line2.createSpan({ cls: "fh-icon" }), "utensils");
    line2.createSpan({ text: parts.join(" \xB7 ") });
  }
  if (h.meals.length) {
    el.createDiv({ cls: "fh-subtitle", text: `\u041F\u0438\u0442\u0430\u043D\u0438\u0435 (${h.meals.length})` });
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
function terminalBody(p) {
  if (!p.workouts.healthOn) return [];
  const w = p.workouts.weight();
  const d = p.workouts.diet();
  const rows = [];
  if (w) rows.push(["\u0412\u0415\u0421", `${kg1(w.current)} \u041A\u0413 (${formatDelta(w.change7).toUpperCase()} \u0417\u0410 \u041D\u0415\u0414.)`]);
  if (w?.goal !== void 0) rows.push(["\u0414\u041E \u0426\u0415\u041B\u0418", `${kg1(Math.abs(w.toGoal))} \u041A\u0413`]);
  const t = d.today;
  if (t.kcal !== void 0 || d.goals.kcal) rows.push(["\u041A\u041A\u0410\u041B \u0421\u0415\u0413\u041E\u0414\u041D\u042F", `${int(t.kcal ?? 0)}${d.goals.kcal ? ` / ${int(d.goals.kcal)}` : ""}`]);
  if (t.protein !== void 0) rows.push(["\u0411\u0415\u041B\u041E\u041A", `${int(t.protein)} \u0413`]);
  if (t.water !== void 0 || d.goals.water) rows.push(["\u0412\u041E\u0414\u0410", `${kg1(t.water ?? 0)}${d.goals.water ? ` / ${kg1(d.goals.water)}` : ""} \u041B`]);
  return rows;
}

// src/workout-view.ts
var VIEW_TYPE_STATS = "folder-hub-stats";
var KEY2 = "YYYY-MM-DD";
var SVG_NS2 = "http://www.w3.org/2000/svg";
var DAYS6 = ["\u0434\u0435\u043D\u044C", "\u0434\u043D\u044F", "\u0434\u043D\u0435\u0439"];
var TIMES2 = ["\u0442\u0440\u0435\u043D\u0438\u0440\u043E\u0432\u043A\u0430", "\u0442\u0440\u0435\u043D\u0438\u0440\u043E\u0432\u043A\u0438", "\u0442\u0440\u0435\u043D\u0438\u0440\u043E\u0432\u043E\u043A"];
var WORDS4 = ["\u0441\u043B\u043E\u0432\u043E", "\u0441\u043B\u043E\u0432\u0430", "\u0441\u043B\u043E\u0432"];
var BLOCKS = " \u2581\u2582\u2583\u2584\u2585\u2586\u2587\u2588";
var WorkoutTracker = class {
  constructor(plugin) {
    this.plugin = plugin;
    this.notes = /* @__PURE__ */ new Map();
    this.listeners = /* @__PURE__ */ new Set();
    this.queued = /* @__PURE__ */ new Set();
    this.timer = null;
    this.firstQueued = 0;
    this.cache = null;
    this.cacheDay = "";
    this.records = /* @__PURE__ */ new Set();
    this.sig = "";
    this.ready = false;
    /** The campfire for ASCII players. */
    this.source = {
      name: "camp",
      smooth: true,
      fireworks: true,
      frame: (t, fw) => campScene(this.stats(), t, fw),
      pixels: (t, fw, q) => campPixels(this.stats(), t, fw, q),
      phrase: (seed) => {
        const s = this.plugin.settings;
        return trainingPhrase(this.stats(), seed, { good: splitLines(s.workoutGood), lazy: splitLines(s.workoutLazy) });
      }
    };
  }
  get enabled() {
    return this.plugin.settings.workoutsEnabled;
  }
  get healthOn() {
    return this.plugin.settings.healthEnabled;
  }
  /** Daily notes are read when either workouts or weight & food are on. */
  get reading() {
    return this.enabled || this.healthOn;
  }
  /** Call once the workspace is ready. */
  start() {
    const p = this.plugin;
    const onFile = (f) => {
      if (f instanceof import_obsidian6.TFile && f.extension === "md") this.queue(f);
    };
    p.registerEvent(p.app.vault.on("modify", onFile));
    p.registerEvent(p.app.vault.on("create", onFile));
    p.registerEvent(
      p.app.vault.on("delete", (f) => {
        if (this.notes.delete(f.path)) this.changed();
      })
    );
    p.registerEvent(
      p.app.vault.on("rename", (f, old) => {
        const had = this.notes.delete(old);
        if (f instanceof import_obsidian6.TFile && f.extension === "md" && this.dateOf(f)) this.queue(f);
        else if (had) this.changed();
      })
    );
    p.register(() => {
      if (this.timer !== null) window.clearTimeout(this.timer);
    });
    this.sig = this.signature();
    void this.reindex();
  }
  /** Settings changed: re-read everything if the daily-note location or the heading moved. */
  configChanged() {
    this.cache = null;
    const sig = this.signature();
    if (sig !== this.sig && this.ready) {
      this.sig = sig;
      void this.reindex();
    } else {
      this.notify();
    }
  }
  signature() {
    const s = this.plugin.settings;
    const cfg = dailyConfig(this.plugin.app, s);
    return JSON.stringify([cfg.folder, cfg.format, s.workoutHeading, s.workoutsEnabled, s.healthEnabled, s.dietHeading]);
  }
  onChange(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
  /** "YYYY-MM-DD" of a daily note, or null. */
  dateOf(file) {
    const cfg = dailyConfig(this.plugin.app, this.plugin.settings);
    let rel = file.path.replace(/\.md$/, "");
    if (cfg.folder) rel = rel.startsWith(cfg.folder + "/") ? rel.slice(cfg.folder.length + 1) : "";
    for (const cand of [rel, file.basename]) {
      if (!cand) continue;
      const m = (0, import_obsidian6.moment)(cand, cfg.format, true);
      if (m.isValid()) return m.format(KEY2);
    }
    return /^\d{4}-\d{2}-\d{2}$/.test(file.basename) && (0, import_obsidian6.moment)(file.basename, KEY2, true).isValid() ? file.basename : null;
  }
  async reindex() {
    this.notes.clear();
    if (this.reading) {
      const files = this.plugin.app.vault.getMarkdownFiles();
      for (const f of files) {
        const date = this.dateOf(f);
        if (date) await this.read(f, date);
      }
    }
    this.ready = true;
    this.records = new Set(this.stats().records);
    this.changed(false);
  }
  async read(f, date) {
    const text = await this.plugin.app.vault.cachedRead(f);
    const s = this.plugin.settings;
    const entries = s.workoutsEnabled ? parseWorkouts(text, s.workoutHeading) : [];
    const h = s.healthEnabled ? parseHealth(text, s.dietHeading) : null;
    const health = h && !emptyDay(h) ? h : null;
    if (entries.length || health) this.notes.set(f.path, { mtime: f.stat.mtime, date, entries, health });
    else this.notes.delete(f.path);
  }
  queue(file) {
    if (!this.ready || !this.reading) return;
    if (!this.dateOf(file) && !this.notes.has(file.path)) return;
    const now = Date.now();
    if (!this.queued.size) this.firstQueued = now;
    this.queued.add(file.path);
    if (this.timer !== null) window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => void this.flush(), Math.min(1200, Math.max(0, 5e3 - (now - this.firstQueued))));
  }
  /** Re-reads one file right away (after the dialog wrote to it). */
  async refresh(file) {
    const date = this.dateOf(file);
    if (date) await this.read(file, date);
    this.changed();
  }
  async flush() {
    this.timer = null;
    const paths = [...this.queued];
    this.queued.clear();
    let touched = false;
    for (const path of paths) {
      const f = this.plugin.app.vault.getAbstractFileByPath(path);
      if (!(f instanceof import_obsidian6.TFile)) continue;
      const date = this.dateOf(f);
      const snap = () => JSON.stringify([this.notes.get(path)?.entries ?? [], this.notes.get(path)?.health ?? null]);
      const before = snap();
      if (date) await this.read(f, date);
      else this.notes.delete(path);
      if (snap() !== before) touched = true;
    }
    if (touched) this.changed();
  }
  changed(celebrate = true) {
    this.cache = null;
    if (celebrate && this.enabled) {
      const now = this.stats().records;
      const fresh2 = now.filter((r) => !this.records.has(r));
      if (fresh2.length) {
        new import_obsidian6.Notice(`\u041D\u043E\u0432\u044B\u0439 \u0440\u0435\u043A\u043E\u0440\u0434: ${fresh2.join(", ")}!`);
        this.plugin.ascii.celebrateSource("camp");
      }
      this.records = new Set(now);
    }
    this.notify();
  }
  notify() {
    this.listeners.forEach((fn) => fn());
    this.plugin.ascii.redraw();
    this.plugin.profile.scheduleRefresh();
    this.plugin.survivor.trainingChanged();
  }
  healthLog() {
    var _a;
    const out = {};
    for (const n of this.notes.values()) {
      if (!n.health) continue;
      const d = out[_a = n.date] ?? (out[_a] = { meals: [] });
      const h = n.health;
      if (h.weight !== void 0) d.weight = h.weight;
      for (const k of ["kcal", "protein", "fat", "carbs", "water"]) if (h[k] !== void 0) d[k] = (d[k] ?? 0) + h[k];
      d.meals.push(...h.meals);
    }
    return out;
  }
  weight() {
    return weightStats(this.healthLog(), todayKey(), this.plugin.settings.weightGoal);
  }
  diet() {
    const s = this.plugin.settings;
    return dietStats(this.healthLog(), todayKey(), { kcal: s.calorieGoal, protein: s.proteinGoal, water: s.waterGoal });
  }
  /** Writes today's weight (replacing an earlier value of the day). */
  async setWeight(date, kg) {
    const p = this.plugin;
    const file = await ensureDaily(p.app, p.settings, date);
    await p.app.vault.process(file, (text) => setWeightLine(text, p.settings.dietHeading, kg, insertWorkoutLine));
    await this.refresh(file);
    return file;
  }
  /** Appends a line under a heading of the day's note. */
  async addLine(date, heading, line2) {
    const p = this.plugin;
    const file = await ensureDaily(p.app, p.settings, date);
    await p.app.vault.process(file, (text) => insertWorkoutLine(text, heading, line2));
    await this.refresh(file);
    return file;
  }
  log() {
    var _a;
    const out = {};
    for (const n of this.notes.values()) if (n.entries.length) (out[_a = n.date] ?? (out[_a] = [])).push(...n.entries);
    return out;
  }
  stats() {
    const today = todayKey();
    if (!this.cache || this.cacheDay !== today) {
      this.cache = workoutStats(this.log(), today, this.plugin.settings.workoutRest);
      this.cacheDay = today;
    }
    return this.cache;
  }
  /** Daily note file for a date that has workouts (or any daily note). */
  fileFor(date) {
    for (const [path, n] of this.notes) {
      if (n.date !== date) continue;
      const f = this.plugin.app.vault.getAbstractFileByPath(path);
      if (f instanceof import_obsidian6.TFile) return f;
    }
    return findDaily(this.plugin.app, this.plugin.settings, date);
  }
  async openDay(date, line2) {
    const f = this.fileFor(date);
    if (f) await this.plugin.app.workspace.getLeaf(false).openFile(f, line2 !== void 0 ? { eState: { line: line2 } } : void 0);
    else await openDaily(this.plugin.app, this.plugin.settings, date);
  }
  /** Appends a workout line to the day's note (creating it if needed). */
  async add(date, line2) {
    const p = this.plugin;
    const file = await ensureDaily(p.app, p.settings, date);
    await p.app.vault.process(file, (text) => insertWorkoutLine(text, p.settings.workoutHeading, line2));
    await this.refresh(file);
    return file;
  }
  /** Known exercise names, most recent first. */
  names() {
    return this.stats().exercises.map((x) => x.name);
  }
};
function heatOf(entries) {
  const sets = (entries ?? []).reduce((a, e) => a + e.sets.length, 0);
  if (!sets) return 0;
  if (sets >= 16) return 4;
  if (sets >= 9) return 3;
  if (sets >= 4) return 2;
  return 1;
}
function summarize(entries, max = 4) {
  const parts = entries.slice(0, max).map((e) => `${e.name} ${formatSets(e.sets, e.unit, e.weight)}`);
  if (entries.length > max) parts.push(`\u0435\u0449\u0451 ${entries.length - max}`);
  return parts.join(" \xB7 ");
}
function countUp2(el, to, animate, fmt3 = (n) => Math.round(n).toLocaleString("ru-RU")) {
  if (!animate || !Number.isFinite(to) || to <= 0) {
    el.textContent = Number.isFinite(to) ? fmt3(to) : "\u2014";
    return;
  }
  const t0 = performance.now();
  const dur = 700;
  const tick = (t) => {
    const k = Math.min(1, (t - t0) / dur);
    el.textContent = fmt3(to * (1 - Math.pow(1 - k, 3)));
    if (k < 1 && el.isConnected) requestAnimationFrame(tick);
  };
  el.textContent = fmt3(0);
  requestAnimationFrame(tick);
}
function weekLabel(i) {
  const start = (0, import_obsidian6.moment)().startOf("isoWeek").subtract(WEEKS - 1 - i, "weeks");
  return `\u043D\u0435\u0434\u0435\u043B\u044F \u0441 ${start.format("D MMM")}`;
}
function weekBars(parent, x) {
  const max = Math.max(...x.weeks, 1);
  const svg2 = document.createElementNS(SVG_NS2, "svg");
  svg2.setAttribute("viewBox", `0 0 ${WEEKS * 10} 32`);
  svg2.setAttribute("class", "fh-wk-bars");
  svg2.setAttribute("preserveAspectRatio", "none");
  x.weeks.forEach((v, i) => {
    const h = v > 0 ? Math.max(2, v / max * 30) : 1;
    const r = document.createElementNS(SVG_NS2, "rect");
    r.setAttribute("x", String(i * 10 + 1.5));
    r.setAttribute("y", String(32 - h));
    r.setAttribute("width", "7");
    r.setAttribute("height", String(h));
    r.setAttribute("rx", "1.5");
    r.setAttribute("class", i === WEEKS - 1 ? "is-now" : v > 0 ? "" : "is-empty");
    r.style.setProperty("--i", String(i));
    const title = document.createElementNS(SVG_NS2, "title");
    title.textContent = `${weekLabel(i)}: ${formatAmount(v, x.unit)}`;
    r.appendChild(title);
    svg2.appendChild(r);
  });
  parent.appendChild(svg2);
}
function trend(x) {
  const a = x.thisWeek;
  const b = x.lastWeek;
  if (!a && !b) return { cls: "is-flat", text: "\u2014", tip: "\u041D\u0435 \u0431\u044B\u043B\u043E \u0434\u0432\u0435 \u043D\u0435\u0434\u0435\u043B\u0438" };
  if (!b) return { cls: "is-up", text: "\u25B2 \u043D\u043E\u0432\u043E\u0435", tip: "\u0412 \u043F\u0440\u0435\u0434\u044B\u0434\u0443\u0449\u0438\u0435 7 \u0434\u043D\u0435\u0439 \u043D\u0435 \u0431\u044B\u043B\u043E" };
  const pct = Math.round((a - b) / b * 100);
  if (pct === 0) return { cls: "is-flat", text: "= 0%", tip: "\u041A\u0430\u043A \u0432 \u043F\u0440\u0435\u0434\u044B\u0434\u0443\u0449\u0438\u0435 7 \u0434\u043D\u0435\u0439" };
  return { cls: pct > 0 ? "is-up" : "is-down", text: `${pct > 0 ? "\u25B2" : "\u25BC"} ${Math.abs(pct)}%`, tip: `\u041F\u043E\u0441\u043B\u0435\u0434\u043D\u0438\u0435 7 \u0434\u043D\u0435\u0439: ${formatAmount(a, x.unit)}, \u043F\u0440\u0435\u0434\u044B\u0434\u0443\u0449\u0438\u0435 7: ${formatAmount(b, x.unit)}` };
}
function blockBars(values) {
  const max = Math.max(...values, 0);
  return values.map((v) => v <= 0 || max <= 0 ? "\xB7" : BLOCKS[Math.max(1, Math.round(v / max * 8))]).join("");
}
function fireState(st) {
  if (st.days === 0) return { label: "\u043D\u0435 \u0440\u0430\u0437\u0432\u0435\u0434\u0451\u043D", cls: "is-cold" };
  if (st.streak === 0) return { label: "\u043F\u043E\u0433\u0430\u0441", cls: "is-out" };
  if (st.trainedToday) return { label: "\u043F\u044B\u043B\u0430\u0435\u0442", cls: "is-hot" };
  if (st.idle >= st.rest + 1) return { label: "\u0442\u043B\u0435\u0435\u0442 \u2014 \u043F\u043E\u0441\u043B\u0435\u0434\u043D\u0438\u0439 \u0434\u0435\u043D\u044C", cls: "is-embers" };
  return { label: "\u0433\u043E\u0440\u0438\u0442", cls: "is-lit" };
}
var UNIT_LABEL = { reps: "\u0440\u0430\u0437", sec: "\u0441\u0435\u043A", min: "\u043C\u0438\u043D", m: "\u043C", km: "\u043A\u043C" };
var AddWorkoutModal = class extends import_obsidian6.Modal {
  constructor(plugin, date = todayKey(), preset) {
    super(plugin.app);
    this.plugin = plugin;
    this.date = date;
    this.preset = preset;
  }
  onOpen() {
    const tr = this.plugin.workouts;
    const st = tr.stats();
    const { contentEl } = this;
    contentEl.addClass("fh-wo-modal");
    const d = (0, import_obsidian6.moment)(this.date, KEY2);
    this.titleEl.setText(this.date === todayKey() ? "\u0422\u0440\u0435\u043D\u0438\u0440\u043E\u0432\u043A\u0430 \u0441\u0435\u0433\u043E\u0434\u043D\u044F" : `\u0422\u0440\u0435\u043D\u0438\u0440\u043E\u0432\u043A\u0430 \u2014 ${d.format("D MMMM")}`);
    const form = contentEl.createEl("form", { cls: "fh-wo-form" });
    const field = (label, cls = "") => {
      const l = form.createEl("label", { cls: `fh-wo-field ${cls}` });
      l.createSpan({ cls: "fh-wo-label", text: label });
      return l;
    };
    const nameIn = field("\u0423\u043F\u0440\u0430\u0436\u043D\u0435\u043D\u0438\u0435", "is-wide").createEl("input", { type: "text", attr: { list: "fh-wo-names", placeholder: "\u041E\u0442\u0436\u0438\u043C\u0430\u043D\u0438\u044F", autocomplete: "off" } });
    const dl = form.createEl("datalist", { attr: { id: "fh-wo-names" } });
    for (const n of tr.names()) dl.createEl("option", { attr: { value: n } });
    const setsIn = field("\u0417\u0430\u0445\u043E\u0434\u043E\u0432").createEl("input", { type: "number", attr: { min: "1", max: "50", value: "3", inputmode: "numeric" } });
    const amountIn = field("\u041F\u043E").createEl("input", { type: "number", attr: { min: "0", step: "any", value: "10", inputmode: "decimal" } });
    const unitSel = field("\u0415\u0434\u0438\u043D\u0438\u0446\u0430").createEl("select");
    for (const [v, t] of Object.entries(UNIT_LABEL)) unitSel.createEl("option", { text: t, attr: { value: v } });
    unitSel.value = "reps";
    const weightIn = field("\u0412\u0435\u0441, \u043A\u0433").createEl("input", { type: "number", attr: { min: "0", step: "any", placeholder: "\u2014", inputmode: "decimal" } });
    if (st.exercises.length) {
      const chips = contentEl.createDiv({ cls: "fh-wo-chips" });
      chips.createSpan({ cls: "fh-muted", text: "\u041D\u0435\u0434\u0430\u0432\u043D\u0438\u0435:" });
      for (const x of st.exercises.slice(0, 8)) {
        const last2 = x.recent[0];
        const b = chips.createEl("button", { cls: "fh-wo-chip", text: x.name, attr: { type: "button" } });
        (0, import_obsidian6.setTooltip)(b, `\u0412 \u043F\u0440\u043E\u0448\u043B\u044B\u0439 \u0440\u0430\u0437: ${formatSets(last2.sets, x.unit, last2.weight)}`);
        b.addEventListener("click", () => {
          nameIn.value = x.name;
          setsIn.value = String(last2.sets.length);
          const amt = Math.max(...last2.sets);
          if (x.unit === "sec") {
            const min = amt >= 120 && amt % 60 === 0;
            unitSel.value = min ? "min" : "sec";
            amountIn.value = String(min ? amt / 60 : amt);
          } else if (x.unit === "m") {
            const km = amt >= 1e3;
            unitSel.value = km ? "km" : "m";
            amountIn.value = String(km ? amt / 1e3 : amt);
          } else {
            unitSel.value = "reps";
            amountIn.value = String(amt);
          }
          weightIn.value = last2.weight ? String(last2.weight) : "";
          update();
        });
      }
    }
    const preview = contentEl.createDiv({ cls: "fh-wo-preview" });
    const where = contentEl.createDiv({ cls: "fh-muted fh-wo-where" });
    const heading = this.plugin.settings.workoutHeading || "\u0422\u0440\u0435\u043D\u0438\u0440\u043E\u0432\u043A\u0430";
    where.setText(`\u0421\u0442\u0440\u043E\u043A\u0430 \u043F\u043E\u043F\u0430\u0434\u0451\u0442 \u0432 \u0437\u0430\u043C\u0435\u0442\u043A\u0443 \u0434\u043D\u044F \u043F\u043E\u0434 \u0437\u0430\u0433\u043E\u043B\u043E\u0432\u043E\u043A \xAB${heading}\xBB.`);
    const buttons = contentEl.createDiv({ cls: "modal-button-container" });
    const ok = buttons.createEl("button", { cls: "mod-cta", text: "\u0417\u0430\u043F\u0438\u0441\u0430\u0442\u044C" });
    buttons.createEl("button", { text: "\u041E\u0442\u043C\u0435\u043D\u0430" }).addEventListener("click", () => this.close());
    const line2 = () => {
      const name = nameIn.value.replace(/[:\n]/g, " ").trim();
      const sets = Math.round(Number(setsIn.value));
      const amount = Number(amountIn.value);
      const weight = Number(weightIn.value) || void 0;
      if (!name || !(sets >= 1 && sets <= 50) || !(amount > 0)) return null;
      const unit = unitSel.value in UNIT_LABEL ? unitSel.value : "reps";
      return formatWorkout(name, sets, amount, unit, weight);
    };
    const update = () => {
      const l = line2();
      preview.setText(l ?? "\u0417\u0430\u043F\u043E\u043B\u043D\u0438\u0442\u0435 \u0443\u043F\u0440\u0430\u0436\u043D\u0435\u043D\u0438\u0435 \u0438 \u0446\u0438\u0444\u0440\u044B");
      preview.toggleClass("is-empty", !l);
      ok.disabled = !l;
    };
    const submit = async () => {
      const l = line2();
      if (!l) return;
      ok.disabled = true;
      try {
        await tr.add(this.date, l);
        new import_obsidian6.Notice(`\u0417\u0430\u043F\u0438\u0441\u0430\u043D\u043E: ${l.replace(/^- /, "")}`);
        this.close();
      } catch (e) {
        console.error(e);
        new import_obsidian6.Notice("\u041D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u0437\u0430\u043F\u0438\u0441\u0430\u0442\u044C \u0442\u0440\u0435\u043D\u0438\u0440\u043E\u0432\u043A\u0443");
        ok.disabled = false;
      }
    };
    [nameIn, setsIn, amountIn, weightIn].forEach((i) => i.addEventListener("input", update));
    unitSel.addEventListener("change", update);
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      void submit();
    });
    ok.addEventListener("click", () => void submit());
    if (this.preset) nameIn.value = this.preset;
    update();
    window.setTimeout(() => nameIn.focus(), 30);
  }
  onClose() {
    this.contentEl.empty();
  }
};
var SECTIONS = [
  ["train", "\u0422\u0440\u0435\u043D\u0438\u0440\u043E\u0432\u043A\u0438", "dumbbell"],
  ["weight", "\u0412\u0435\u0441", "scale"],
  ["diet", "\u041F\u0438\u0442\u0430\u043D\u0438\u0435", "utensils"]
];
var sectionOf = /* @__PURE__ */ new Map();
var StatsPanel = class {
  constructor(plugin, root, key2) {
    this.plugin = plugin;
    this.root = root;
    this.key = key2;
    this.rendered = false;
    root.addEventListener("fh-stats-rerender", () => this.render());
  }
  get section() {
    return sectionOf.get(this.key) ?? "train";
  }
  render() {
    const p = this.plugin;
    const root = this.root;
    const scroller = root.closest(".view-content") ?? root;
    const scroll = scroller.scrollTop;
    root.empty();
    root.addClass("fh-stats");
    const animated = p.settings.animations && !p.motionReduced();
    const anim = animated && !this.rendered;
    root.toggleClass("fh-no-anim", !animated);
    root.toggleClass("fh-stats-live", this.rendered);
    this.rendered = true;
    const seg = root.createDiv({ cls: "fh-seg" });
    for (const [id, label, icon] of SECTIONS) {
      const b = seg.createEl("button", { cls: "fh-seg-btn" + (id === this.section ? " is-active" : "") });
      (0, import_obsidian6.setIcon)(b.createSpan({ cls: "fh-seg-icon" }), icon);
      b.createSpan({ text: label });
      b.addEventListener("click", () => {
        if (id === this.section) return;
        sectionOf.set(this.key, id);
        this.rendered = false;
        this.render();
      });
    }
    if (this.section === "weight") renderWeight(root, p, anim);
    else if (this.section === "diet") renderDiet(root, p, anim);
    else renderTrain(root, p, anim);
    scroller.scrollTop = scroll;
  }
};
var StatsView = class extends import_obsidian6.ItemView {
  constructor(leaf, plugin) {
    super(leaf);
    this.plugin = plugin;
    this.unsub = null;
  }
  getViewType() {
    return VIEW_TYPE_STATS;
  }
  getDisplayText() {
    return "\u0421\u0442\u0430\u0442\u0438\u0441\u0442\u0438\u043A\u0430";
  }
  getIcon() {
    return "dumbbell";
  }
  async onOpen() {
    this.contentEl.addClass("fh-cal");
    this.panel = new StatsPanel(this.plugin, this.contentEl, "view");
    this.render();
    let t = null;
    this.unsub = this.plugin.workouts.onChange(() => {
      if (t !== null) window.clearTimeout(t);
      t = window.setTimeout(() => {
        t = null;
        this.render();
      }, 150);
    });
    this.register(() => {
      if (t !== null) window.clearTimeout(t);
    });
    let day = todayKey();
    this.registerInterval(
      window.setInterval(() => {
        if (todayKey() !== day) {
          day = todayKey();
          this.render();
        }
      }, 6e4)
    );
  }
  async onClose() {
    this.unsub?.();
    this.contentEl.empty();
  }
  render() {
    this.panel.render();
  }
};
function renderTrain(root, p, anim) {
  const tr = p.workouts;
  if (!tr.enabled) {
    const card = root.createDiv({ cls: "fh-card" });
    card.createDiv({ cls: "fh-title", text: "\u0422\u0440\u0435\u043D\u0438\u0440\u043E\u0432\u043A\u0438 \u0432\u044B\u043A\u043B\u044E\u0447\u0435\u043D\u044B" });
    card.createDiv({ cls: "fh-muted", text: "\u0412\u043A\u043B\u044E\u0447\u0438\u0442\u0435 \u0438\u0445 \u0432 \u043D\u0430\u0441\u0442\u0440\u043E\u0439\u043A\u0430\u0445 ObsOrg \u2192 \xAB\u0422\u0440\u0435\u043D\u0438\u0440\u043E\u0432\u043A\u0438\xBB." });
    const b = card.createEl("button", { cls: "mod-cta", text: "\u0412\u043A\u043B\u044E\u0447\u0438\u0442\u044C" });
    b.addEventListener("click", async () => {
      p.settings.workoutsEnabled = true;
      await p.saveSettings();
    });
    return;
  }
  const st = tr.stats();
  const fire2 = fireState(st);
  const hero = root.createDiv({ cls: `fh-card fh-stats-hero ${fire2.cls}` });
  const head = hero.createDiv({ cls: "fh-row-between" });
  const t = head.createDiv({ cls: "fh-title fh-stats-title" });
  (0, import_obsidian6.setIcon)(t.createSpan({ cls: "fh-stats-flame" }), "flame");
  t.createSpan({ text: `\u041A\u043E\u0441\u0442\u0451\u0440 ${fire2.label}` });
  const add2 = head.createEl("button", { cls: "mod-cta fh-stats-add" });
  (0, import_obsidian6.setIcon)(add2.createSpan(), "plus");
  add2.createSpan({ text: "\u0422\u0440\u0435\u043D\u0438\u0440\u043E\u0432\u043A\u0430" });
  add2.addEventListener("click", () => new AddWorkoutModal(p).open());
  new AsciiPlayer(hero.createDiv({ cls: "fh-camp-wrap" }), p.ascii, { source: tr.source, key: "stats-camp", cls: "fh-camp" });
  const tiles = hero.createDiv({ cls: "fh-stats-tiles" });
  const tile = (label, value, sub, tip, i) => {
    const el = tiles.createDiv({ cls: "fh-stats-tile" });
    el.style.setProperty("--i", String(i));
    (0, import_obsidian6.setTooltip)(el, tip);
    countUp2(el.createDiv({ cls: "fh-stats-num" }), value, anim);
    el.createDiv({ cls: "fh-stats-label", text: label });
    el.createDiv({ cls: "fh-muted", text: sub });
  };
  tile("\u0441\u0435\u0440\u0438\u044F", st.streak, pluralRu(st.streak, TIMES2), `\u0422\u0440\u0435\u043D\u0438\u0440\u043E\u0432\u043A\u0438 \u043F\u043E\u0434\u0440\u044F\u0434 \u0441 \u043F\u0435\u0440\u0435\u0440\u044B\u0432\u0430\u043C\u0438 \u043D\u0435 \u0431\u043E\u043B\u044C\u0448\u0435 ${st.rest} ${pluralRu(st.rest, DAYS6)}`, 0);
  tile("\u0437\u0430 7 \u0434\u043D\u0435\u0439", st.week, pluralRu(st.week, DAYS6), "\u0414\u043D\u0435\u0439 \u0441 \u0442\u0440\u0435\u043D\u0438\u0440\u043E\u0432\u043A\u043E\u0439 \u0437\u0430 \u043F\u043E\u0441\u043B\u0435\u0434\u043D\u044E\u044E \u043D\u0435\u0434\u0435\u043B\u044E", 1);
  tile("\u0432\u0441\u0435\u0433\u043E", st.days, pluralRu(st.days, TIMES2), "\u0414\u043D\u0435\u0439 \u0441 \u0442\u0440\u0435\u043D\u0438\u0440\u043E\u0432\u043A\u043E\u0439 \u0437\u0430 \u0432\u0441\u0451 \u0432\u0440\u0435\u043C\u044F", 2);
  tile("\u043B\u0443\u0447\u0448\u0430\u044F \u0441\u0435\u0440\u0438\u044F", st.bestStreak, pluralRu(st.bestStreak, TIMES2), "\u0421\u0430\u043C\u0430\u044F \u0434\u043B\u0438\u043D\u043D\u0430\u044F \u0441\u0435\u0440\u0438\u044F", 3);
  if (st.idle > 0 && Number.isFinite(st.idle)) {
    hero.createDiv({ cls: "fh-stats-idle", text: `\u041F\u043E\u0441\u043B\u0435\u0434\u043D\u044F\u044F \u0442\u0440\u0435\u043D\u0438\u0440\u043E\u0432\u043A\u0430 ${st.idle === 1 ? "\u0432\u0447\u0435\u0440\u0430" : `${st.idle} ${pluralRu(st.idle, DAYS6)} \u043D\u0430\u0437\u0430\u0434`}` });
  }
  const today = root.createDiv({ cls: "fh-card fh-stats-today" });
  const th = today.createDiv({ cls: "fh-row-between" });
  th.createDiv({ cls: "fh-title", text: "\u0421\u0435\u0433\u043E\u0434\u043D\u044F" });
  const open = th.createEl("button", { cls: "fh-stats-link", text: "\u0417\u0430\u043C\u0435\u0442\u043A\u0430 \u0434\u043D\u044F" });
  open.addEventListener("click", () => void tr.openDay(todayKey()));
  if (!st.todayEntries.length) {
    today.createDiv({ cls: "fh-muted", text: "\u0422\u0440\u0435\u043D\u0438\u0440\u043E\u0432\u043A\u0438 \u0435\u0449\u0451 \u043D\u0435 \u0431\u044B\u043B\u043E. \u0417\u0430\u043F\u0438\u0448\u0438\u0442\u0435 \u0435\u0451 \u0441\u0442\u0440\u043E\u043A\u043E\u0439 \u0432 \u0437\u0430\u043C\u0435\u0442\u043A\u0435 \u0434\u043D\u044F, \u043D\u0430\u043F\u0440\u0438\u043C\u0435\u0440 \xAB- \u041E\u0442\u0436\u0438\u043C\u0430\u043D\u0438\u044F: \u0417\u0430\u0445\u043E\u0434\u043E\u0432 3 \u043F\u043E 15\xBB, \u0438\u043B\u0438 \u043A\u043D\u043E\u043F\u043A\u043E\u0439 \u0432\u044B\u0448\u0435." });
  } else {
    const list = today.createDiv({ cls: "fh-stats-entries" });
    st.todayEntries.forEach((e, i) => {
      const row = list.createDiv({ cls: "fh-stats-entry" });
      row.style.setProperty("--i", String(i));
      row.createSpan({ cls: "fh-stats-entry-name", text: e.name });
      row.createSpan({ cls: "fh-stats-entry-sets", text: formatSets(e.sets, e.unit, e.weight) });
      if (st.records.includes(e.name)) row.createSpan({ cls: "fh-stats-pr", text: "\u0440\u0435\u043A\u043E\u0440\u0434" });
      row.addEventListener("click", () => void tr.openDay(todayKey(), e.line));
    });
  }
  const act = root.createDiv({ cls: "fh-card fh-stats-activity" });
  act.createDiv({ cls: "fh-title", text: "\u0410\u043A\u0442\u0438\u0432\u043D\u043E\u0441\u0442\u044C" });
  const log2 = tr.log();
  const grid = act.createDiv({ cls: "fh-act-grid" });
  const weeks = 12;
  const start = (0, import_obsidian6.moment)().startOf("isoWeek").subtract(weeks - 1, "weeks");
  const todayK = todayKey();
  const cells = [];
  let origin;
  for (let w2 = 0, i = 0; w2 < weeks; w2++) {
    const col = grid.createDiv({ cls: "fh-act-col" });
    cells.push([]);
    for (let d = 0; d < 7; d++, i++) {
      const k = start.clone().add(w2 * 7 + d, "days").format(KEY2);
      const cell = col.createDiv({ cls: `fh-act-cell fh-act-${heatOf(log2[k])}` });
      cells[w2].push(cell);
      cell.style.setProperty("--i", String(i));
      if (k > todayK) cell.addClass("is-future");
      if (k === todayK) {
        cell.addClass("is-today");
        origin = [w2, d];
      }
      const entries = log2[k];
      const fire3 = !!entries && fireDay(entries.map((e) => e.name));
      if (fire3) cell.addClass("is-fire");
      (0, import_obsidian6.setTooltip)(cell, `${(0, import_obsidian6.moment)(k, KEY2).format("D MMMM, dd")}${entries?.length ? `: ${summarize(entries)}` : " \u2014 \u043E\u0442\u0434\u044B\u0445"}${fire3 ? " \xB7 \u0433\u043E\u0440\u0438\u0442: \u0431\u043E\u043B\u044C\u0448\u0435 \u0442\u0440\u0451\u0445 \u0443\u043F\u0440\u0430\u0436\u043D\u0435\u043D\u0438\u0439" : ""}`);
      if (k <= todayK) cell.addEventListener("click", () => void tr.openDay(k));
    }
  }
  if (p.settings.workoutMercury && p.settings.animations && !p.motionReduced()) mercuryRipple(grid, cells, origin);
  else for (const col of cells) for (const cell of col) if (cell.hasClass("is-fire")) stillFire(cell);
  const ex = root.createDiv({ cls: "fh-card fh-stats-ex" });
  ex.createDiv({ cls: "fh-title", text: `\u0423\u043F\u0440\u0430\u0436\u043D\u0435\u043D\u0438\u044F${st.exercises.length ? ` \xB7 ${st.exercises.length}` : ""}` });
  if (!st.exercises.length) ex.createDiv({ cls: "fh-muted", text: "\u041F\u043E\u043A\u0430 \u043F\u0443\u0441\u0442\u043E. \u0421\u0442\u0430\u0442\u0438\u0441\u0442\u0438\u043A\u0430 \u043F\u043E\u044F\u0432\u0438\u0442\u0441\u044F \u043F\u043E\u0441\u043B\u0435 \u043F\u0435\u0440\u0432\u043E\u0439 \u0437\u0430\u043F\u0438\u0441\u0430\u043D\u043D\u043E\u0439 \u0442\u0440\u0435\u043D\u0438\u0440\u043E\u0432\u043A\u0438." });
  st.exercises.slice(0, 30).forEach((x, i) => {
    const row = ex.createDiv({ cls: "fh-ex" + (x.prToday ? " is-pr" : "") });
    row.style.setProperty("--i", String(i));
    const top = row.createDiv({ cls: "fh-ex-top" });
    const name = top.createDiv({ cls: "fh-ex-name", text: x.name });
    if (x.prToday) name.createSpan({ cls: "fh-stats-pr", text: "\u0440\u0435\u043A\u043E\u0440\u0434" });
    const tr0 = trend(x);
    const trendEl = top.createDiv({ cls: `fh-ex-trend ${tr0.cls}`, text: tr0.text });
    (0, import_obsidian6.setTooltip)(trendEl, tr0.tip);
    const mid = row.createDiv({ cls: "fh-ex-mid" });
    weekBars(mid, x);
    const nums = mid.createDiv({ cls: "fh-ex-nums" });
    const num3 = (label, value, tip) => {
      const n = nums.createDiv({ cls: "fh-ex-num" });
      n.createDiv({ cls: "fh-ex-num-v", text: value });
      n.createDiv({ cls: "fh-ex-num-l", text: label });
      if (tip) (0, import_obsidian6.setTooltip)(n, tip);
    };
    num3("\u0432\u0441\u0435\u0433\u043E", formatAmount(x.total, x.unit), `${x.sets} ${pluralRu(x.sets, ["\u0437\u0430\u0445\u043E\u0434", "\u0437\u0430\u0445\u043E\u0434\u0430", "\u0437\u0430\u0445\u043E\u0434\u043E\u0432"])} \u0437\u0430 ${x.days} ${pluralRu(x.days, DAYS6)}`);
    num3("\u043B\u0443\u0447\u0448\u0438\u0439 \u0437\u0430\u0445\u043E\u0434", formatAmount(x.bestSet, x.unit));
    num3("\u043B\u0443\u0447\u0448\u0438\u0439 \u0434\u0435\u043D\u044C", formatAmount(x.bestDay.total, x.unit), (0, import_obsidian6.moment)(x.bestDay.date, KEY2).format("D MMMM YYYY"));
    if (x.bestWeight) num3("\u043C\u0430\u043A\u0441. \u0432\u0435\u0441", `${x.bestWeight} \u043A\u0433`);
    const recent = row.createDiv({ cls: "fh-ex-recent" });
    for (const r of x.recent.slice(0, 4)) {
      const chip = recent.createSpan({ cls: "fh-ex-chip", text: `${(0, import_obsidian6.moment)(r.date, KEY2).format("D MMM")} \xB7 ${formatSets(r.sets, x.unit, r.weight)}` });
      chip.addEventListener("click", () => void tr.openDay(r.date));
    }
    const more = recent.createEl("button", { cls: "fh-ex-again", attr: { "aria-label": "\u0417\u0430\u043F\u0438\u0441\u0430\u0442\u044C \u0435\u0449\u0451 \u0440\u0430\u0437 \u0441\u0435\u0433\u043E\u0434\u043D\u044F" } });
    (0, import_obsidian6.setIcon)(more, "plus");
    more.addEventListener("click", () => new AddWorkoutModal(p, todayKey(), x.name).open());
  });
  const days = Object.keys(log2).filter((k) => k <= todayK).sort().reverse().slice(0, 10);
  if (days.length) {
    const rec = root.createDiv({ cls: "fh-card fh-stats-recent" });
    rec.createDiv({ cls: "fh-title", text: "\u041D\u0435\u0434\u0430\u0432\u043D\u0438\u0435 \u0442\u0440\u0435\u043D\u0438\u0440\u043E\u0432\u043A\u0438" });
    const list = rec.createEl("ul", { cls: "fh-note-list fh-stats-days" });
    days.forEach((k, i) => {
      const li = list.createEl("li");
      li.style.setProperty("--i", String(i));
      const a = li.createEl("a", { cls: "internal-link", text: (0, import_obsidian6.moment)(k, KEY2).format("D MMMM, dd") });
      a.addEventListener("click", (e) => {
        e.preventDefault();
        void tr.openDay(k);
      });
      li.createSpan({ cls: "fh-muted", text: ` \u2014 ${summarize(log2[k])}` });
    });
  }
  const w = root.createDiv({ cls: "fh-card fh-stats-writing" });
  w.createDiv({ cls: "fh-title", text: "\u041F\u0438\u0441\u044C\u043C\u043E" });
  const words3 = p.wordStats[todayK]?.added ?? 0;
  const goal = p.settings.dailyGoal;
  const streak = computeStreak(p.wordStats, todayK, goal);
  let week = 0;
  for (let k = 0; k < 7; k++) week += p.wordStats[addDays(todayK, -k)]?.added ?? 0;
  const wl = w.createDiv({ cls: "fh-stats-wrow" });
  wl.createSpan({ text: `\u0421\u0435\u0433\u043E\u0434\u043D\u044F ${words3.toLocaleString("ru-RU")}${goal > 0 ? ` / ${goal.toLocaleString("ru-RU")}` : ""} ${pluralRu(words3, WORDS4)}` });
  wl.createSpan({ cls: "fh-muted", text: `\u0417\u0430 \u043D\u0435\u0434\u0435\u043B\u044E ${week.toLocaleString("ru-RU")} \xB7 \u0441\u0435\u0440\u0438\u044F ${streak} ${pluralRu(streak, DAYS6)}` });
}
function renderTrainCard(card, plugin) {
  const tr = plugin.workouts;
  const st = tr.stats();
  const fire2 = fireState(st);
  card.empty();
  card.className = `fh-card fh-train-card ${fire2.cls}`;
  const head = card.createDiv({ cls: "fh-row-between" });
  const t = head.createDiv({ cls: "fh-title fh-stats-title" });
  (0, import_obsidian6.setIcon)(t.createSpan({ cls: "fh-stats-flame" }), "flame");
  t.createSpan({ text: st.streak ? `\u0422\u0440\u0435\u043D\u0438\u0440\u043E\u0432\u043A\u0438 \xB7 \u0441\u0435\u0440\u0438\u044F ${st.streak}` : "\u0422\u0440\u0435\u043D\u0438\u0440\u043E\u0432\u043A\u0438" });
  const btns = head.createDiv({ cls: "fh-train-btns" });
  const add2 = btns.createEl("button", { cls: "clickable-icon", attr: { "aria-label": "\u0414\u043E\u0431\u0430\u0432\u0438\u0442\u044C \u0442\u0440\u0435\u043D\u0438\u0440\u043E\u0432\u043A\u0443" } });
  (0, import_obsidian6.setIcon)(add2, "plus");
  add2.addEventListener("click", () => new AddWorkoutModal(plugin).open());
  const stats = btns.createEl("button", { cls: "clickable-icon", attr: { "aria-label": "\u0421\u0442\u0430\u0442\u0438\u0441\u0442\u0438\u043A\u0430" } });
  (0, import_obsidian6.setIcon)(stats, "bar-chart-3");
  stats.addEventListener("click", () => void plugin.activateStats());
  new AsciiPlayer(card, plugin.ascii, { source: tr.source, key: "calendar-camp", cls: "fh-camp" });
  card.createDiv({ cls: "fh-muted fh-train-today", text: st.todayEntries.length ? `\u0421\u0435\u0433\u043E\u0434\u043D\u044F: ${summarize(st.todayEntries, 3)}` : `\u041A\u043E\u0441\u0442\u0451\u0440 ${fire2.label}` });
}
function renderDayWorkouts(el, plugin, date) {
  const tr = plugin.workouts;
  if (!tr.enabled) return;
  const entries = tr.log()[date];
  if (!entries?.length) {
    if (date === todayKey()) {
      const b = el.createEl("button", { cls: "fh-train-add" });
      (0, import_obsidian6.setIcon)(b.createSpan(), "dumbbell");
      b.createSpan({ text: "\u0414\u043E\u0431\u0430\u0432\u0438\u0442\u044C \u0442\u0440\u0435\u043D\u0438\u0440\u043E\u0432\u043A\u0443" });
      b.addEventListener("click", () => new AddWorkoutModal(plugin, date).open());
    }
    return;
  }
  el.createDiv({ cls: "fh-subtitle", text: `\u0422\u0440\u0435\u043D\u0438\u0440\u043E\u0432\u043A\u0430 (${entries.length})` });
  const list = el.createEl("ul", { cls: "fh-note-list fh-train-list" });
  entries.forEach((e, i) => {
    const li = list.createEl("li");
    li.style.setProperty("--i", String(i));
    const a = li.createEl("a", { cls: "internal-link", text: e.name });
    a.addEventListener("click", (ev) => {
      ev.preventDefault();
      void tr.openDay(date, e.line);
    });
    li.createSpan({ cls: "fh-muted", text: ` ${formatSets(e.sets, e.unit, e.weight)}` });
  });
}
function renderTraining(body, plugin) {
  const tr = plugin.workouts;
  if (!tr.enabled) {
    body.createDiv({ cls: "fh-term-h", text: "\u0422\u0420\u0415\u041D\u0418\u0420\u041E\u0412\u041A\u0418" });
    body.createDiv({ cls: "fh-term-note", text: "\u041C\u043E\u0434\u0443\u043B\u044C \u0442\u0440\u0435\u043D\u0438\u0440\u043E\u0432\u043E\u043A \u0432\u044B\u043A\u043B\u044E\u0447\u0435\u043D (\u043D\u0430\u0441\u0442\u0440\u043E\u0439\u043A\u0438 \u2192 \xAB\u0422\u0440\u0435\u043D\u0438\u0440\u043E\u0432\u043A\u0438\xBB)." });
    return;
  }
  const st = tr.stats();
  const fire2 = fireState(st);
  const grid = body.createDiv({ cls: "fh-term-train" });
  const left = grid.createDiv({ cls: "fh-term-train-fire" });
  left.createDiv({ cls: "fh-term-h", text: `\u041A\u041E\u0421\u0422\u0401\u0420 \xB7 ${fire2.label.toUpperCase()}` });
  new AsciiPlayer(left, plugin.ascii, { source: tr.source, cls: "fh-term-ascii", key: "terminal-camp" });
  const right = grid.createDiv({ cls: "fh-term-train-nums" });
  right.createDiv({ cls: "fh-term-h", text: "\u041F\u041E\u041A\u0410\u0417\u0410\u0422\u0415\u041B\u0418" });
  const rows = [
    ["\u0421\u0415\u0420\u0418\u042F", `${st.streak} ${pluralRu(st.streak, TIMES2).toUpperCase()}`],
    ["\u0417\u0410 7 \u0414\u041D\u0415\u0419", `${st.week}/7`],
    ["\u0412\u0421\u0415\u0413\u041E", String(st.days)],
    ["\u041B\u0423\u0427\u0428\u0410\u042F \u0421\u0415\u0420\u0418\u042F", String(st.bestStreak)],
    ["\u041F\u0420\u041E\u0421\u0422\u041E\u0419", !Number.isFinite(st.idle) ? "\u2014" : st.idle === 0 ? "\u041D\u0415\u0422" : `${st.idle} ${pluralRu(st.idle, DAYS6).toUpperCase()}`],
    ["\u041E\u0422\u0414\u042B\u0425 \u041C\u0415\u0416\u0414\u0423", `\u0414\u041E ${st.rest} ${pluralRu(st.rest, DAYS6).toUpperCase()}`]
  ];
  const tbl = right.createDiv({ cls: "fh-term-inv" });
  for (const [k, v] of rows) {
    const row = tbl.createDiv({ cls: "fh-term-inv-row fh-term-train-row" });
    row.createSpan({ cls: "fh-term-inv-name", text: k });
    row.createSpan({ cls: "fh-term-inv-count", text: v });
  }
  const body2 = terminalBody(plugin);
  if (body2.length) {
    right.createDiv({ cls: "fh-term-h", text: "\u0422\u0415\u041B\u041E" });
    const t2 = right.createDiv({ cls: "fh-term-inv" });
    for (const [k, v] of body2) {
      const row = t2.createDiv({ cls: "fh-term-inv-row fh-term-train-row" });
      row.createSpan({ cls: "fh-term-inv-name", text: k });
      row.createSpan({ cls: "fh-term-inv-count", text: v });
    }
  }
  const add2 = right.createEl("button", { cls: "fh-term-action fh-term-train-add", text: "+ \u0417\u0410\u041F\u0418\u0421\u0410\u0422\u042C \u0422\u0420\u0415\u041D\u0418\u0420\u041E\u0412\u041A\u0423" });
  add2.addEventListener("click", (e) => {
    e.preventDefault();
    new AddWorkoutModal(plugin).open();
  });
  body.createDiv({ cls: "fh-term-h", text: `\u0423\u041F\u0420\u0410\u0416\u041D\u0415\u041D\u0418\u042F \xB7 ${WEEKS} \u041D\u0415\u0414\u0415\u041B\u042C` });
  const list = body.createDiv({ cls: "fh-term-list fh-term-ex" });
  if (!st.exercises.length) list.createDiv({ cls: "fh-term-note", text: "\u0417\u0430\u043F\u0438\u0441\u0435\u0439 \u043D\u0435\u0442. \u041F\u0440\u0438\u043C\u0435\u0440 \u0441\u0442\u0440\u043E\u043A\u0438 \u0432 \u0437\u0430\u043C\u0435\u0442\u043A\u0435 \u0434\u043D\u044F: \xAB- \u041E\u0442\u0436\u0438\u043C\u0430\u043D\u0438\u044F: \u0417\u0430\u0445\u043E\u0434\u043E\u0432 3 \u043F\u043E 15\xBB." });
  st.exercises.slice(0, 16).forEach((x, i) => {
    const row = list.createDiv({ cls: "fh-term-ex-row" + (x.prToday ? " is-pr" : "") });
    row.style.setProperty("--i", String(i));
    row.createSpan({ cls: "fh-term-ex-name", text: x.name });
    row.createSpan({ cls: "fh-term-ex-bars", text: blockBars(x.weeks), attr: { "aria-label": `\u041F\u043E \u043D\u0435\u0434\u0435\u043B\u044F\u043C: ${x.weeks.map((v) => formatAmount(v, x.unit)).join(", ")}` } });
    row.createSpan({ cls: "fh-term-ex-total", text: formatAmount(x.total, x.unit) });
    row.createSpan({ cls: "fh-term-dim", text: `MAX ${formatAmount(x.bestSet, x.unit, true)}${x.prToday ? " \u2605" : ""}` });
    row.addEventListener("click", () => void tr.openDay(x.last));
  });
  if (st.todayEntries.length) {
    body.createDiv({ cls: "fh-term-h", text: "\u0421\u0415\u0413\u041E\u0414\u041D\u042F" });
    const today = body.createDiv({ cls: "fh-term-list" });
    for (const e of st.todayEntries) {
      const row = today.createDiv({ cls: "fh-term-link" });
      row.createSpan({ text: e.name });
      row.createSpan({ cls: "fh-term-dim", text: formatSets(e.sets, e.unit, e.weight) });
      row.addEventListener("click", () => void tr.openDay(todayKey(), e.line));
    }
  }
}

// src/calendar-view.ts
var calendarTab = "cal";
var VIEW_TYPE_CALENDAR = "folder-hub-calendar";
var KEY3 = "YYYY-MM-DD";
var SVG_NS3 = "http://www.w3.org/2000/svg";
var RING_R = 46;
var RING_C = 2 * Math.PI * RING_R;
var WORDS5 = ["\u0441\u043B\u043E\u0432\u043E", "\u0441\u043B\u043E\u0432\u0430", "\u0441\u043B\u043E\u0432"];
var DAYS7 = ["\u0434\u0435\u043D\u044C", "\u0434\u043D\u044F", "\u0434\u043D\u0435\u0439"];
var NOTES2 = ["\u0437\u0430\u043C\u0435\u0442\u043A\u0430", "\u0437\u0430\u043C\u0435\u0442\u043A\u0438", "\u0437\u0430\u043C\u0435\u0442\u043E\u043A"];
var CalendarView = class extends import_obsidian7.ItemView {
  constructor(leaf, plugin) {
    super(leaf);
    this.plugin = plugin;
    this.month = (0, import_obsidian7.moment)().startOf("month");
    this.selected = todayKey();
    this.lastToday = todayKey();
    this.shownToday = 0;
    this.beakers = null;
    this.branchesEl = null;
    this.cells = /* @__PURE__ */ new Map();
    this.trainEl = null;
    this.stats = null;
  }
  getViewType() {
    return VIEW_TYPE_CALENDAR;
  }
  getDisplayText() {
    return "\u041A\u0430\u043B\u0435\u043D\u0434\u0430\u0440\u044C \u0438 \u0441\u043B\u043E\u0432\u0430";
  }
  getIcon() {
    return "calendar-days";
  }
  get animated() {
    return this.plugin.settings.animations && !this.plugin.motionReduced();
  }
  async onOpen() {
    this.render();
    this.registerInterval(
      window.setInterval(() => {
        if (todayKey() !== this.lastToday) {
          this.lastToday = todayKey();
          this.selected = this.lastToday;
          this.month = (0, import_obsidian7.moment)().startOf("month");
          this.render();
        }
      }, 6e4)
    );
    let monthTimer = null;
    const refreshMonth = () => {
      if (monthTimer !== null) window.clearTimeout(monthTimer);
      monthTimer = window.setTimeout(() => {
        monthTimer = null;
        this.renderMonth("none");
      }, 500);
    };
    this.register(() => {
      if (monthTimer !== null) window.clearTimeout(monthTimer);
    });
    this.registerEvent(this.app.vault.on("create", refreshMonth));
    this.registerEvent(this.app.vault.on("delete", refreshMonth));
    this.registerEvent(this.app.vault.on("rename", refreshMonth));
    const off = this.plugin.workouts.onChange(() => {
      if (calendarTab === "stats") {
        this.stats?.render();
        return;
      }
      if (this.trainEl?.isConnected) renderTrainCard(this.trainEl, this.plugin);
      refreshMonth();
      this.renderDetails(false);
    });
    this.register(off);
  }
  async onClose() {
    this.contentEl.empty();
  }
  // ------------------------------------------------------------ rendering
  render() {
    const root = this.contentEl;
    root.empty();
    root.addClass("fh-cal");
    root.toggleClass("fh-no-anim", !this.animated);
    this.stats = null;
    const p = this.plugin;
    if (p.settings.workoutsEnabled || p.settings.healthEnabled) {
      const tabs = root.createDiv({ cls: "fh-seg fh-cal-tabs" });
      for (const [id, label, icon] of [["cal", "\u041A\u0430\u043B\u0435\u043D\u0434\u0430\u0440\u044C", "calendar-days"], ["stats", "\u0421\u0442\u0430\u0442\u0438\u0441\u0442\u0438\u043A\u0430", "bar-chart-3"]]) {
        const b = tabs.createEl("button", { cls: "fh-seg-btn" + (calendarTab === id ? " is-active" : "") });
        (0, import_obsidian7.setIcon)(b.createSpan({ cls: "fh-seg-icon" }), icon);
        b.createSpan({ text: label });
        b.addEventListener("click", () => {
          if (calendarTab === id) return;
          calendarTab = id;
          this.render();
        });
      }
      if (calendarTab === "stats") {
        this.stats = new StatsPanel(p, root.createDiv({ cls: "fh-cal-stats" }), "calendar");
        this.stats.render();
        return;
      }
    } else calendarTab = "cal";
    this.renderToday(root.createDiv({ cls: "fh-card fh-today" }));
    if (this.plugin.settings.asciiScene !== "off") new AsciiPlayer(root.createDiv({ cls: "fh-card fh-ascii-card" }), this.plugin.ascii, { key: "calendar" });
    this.trainEl = null;
    if (this.plugin.settings.workoutsEnabled && this.plugin.settings.workoutCalendar) {
      this.trainEl = root.createDiv({ cls: "fh-card fh-train-card" });
      renderTrainCard(this.trainEl, this.plugin);
    }
    this.weekEl = root.createDiv({ cls: "fh-card fh-week" });
    this.renderWeek(true);
    this.branchesEl = root.createDiv({ cls: "fh-card fh-branches" });
    this.renderBranches(true);
    const monthCard = root.createDiv({ cls: "fh-card fh-month" });
    this.renderMonthHeader(monthCard);
    this.gridWrap = monthCard.createDiv({ cls: "fh-grid-wrap" });
    this.renderMonth("none");
    this.detailsEl = root.createDiv({ cls: "fh-card fh-details" });
    this.renderDetails();
  }
  renderToday(card) {
    const goal = this.plugin.settings.dailyGoal;
    const day = this.plugin.tracker.today();
    this.ringWrap = card.createDiv({ cls: "fh-ring" });
    const svg2 = document.createElementNS(SVG_NS3, "svg");
    svg2.setAttribute("viewBox", "0 0 112 112");
    const track = document.createElementNS(SVG_NS3, "circle");
    const fg = document.createElementNS(SVG_NS3, "circle");
    for (const c of [track, fg]) {
      c.setAttribute("cx", "56");
      c.setAttribute("cy", "56");
      c.setAttribute("r", String(RING_R));
    }
    track.setAttribute("class", "fh-ring-track");
    fg.setAttribute("class", "fh-ring-fg");
    fg.style.strokeDasharray = String(RING_C);
    fg.style.strokeDashoffset = String(RING_C);
    svg2.append(track, fg);
    this.ringWrap.appendChild(svg2);
    this.ringFg = fg;
    const center = this.ringWrap.createDiv({ cls: "fh-ring-center" });
    this.numEl = center.createDiv({ cls: "fh-ring-num", text: "0" });
    this.goalEl = center.createDiv({ cls: "fh-ring-goal" });
    const side = card.createDiv({ cls: "fh-today-side" });
    side.createDiv({ cls: "fh-title", text: "\u0421\u0435\u0433\u043E\u0434\u043D\u044F" });
    this.metaEl = side.createDiv({ cls: "fh-meta" });
    this.shownToday = 0;
    window.requestAnimationFrame(() => this.updateToday(day.added, goal));
  }
  /** Updates the ring, number and meta in place (called on every save). */
  updateToday(added = this.plugin.tracker.today().added, goal = this.plugin.settings.dailyGoal) {
    if (this.stats) return;
    if (!this.numEl) return;
    const day = this.plugin.tracker.today();
    const progress = goal > 0 ? Math.min(1, added / goal) : added > 0 ? 1 : 0;
    this.ringFg.style.strokeDashoffset = String(RING_C * (1 - progress));
    this.ringWrap.toggleClass("is-done", goal > 0 && added >= goal);
    this.animateNumber(this.numEl, this.shownToday, added);
    this.shownToday = added;
    this.goalEl.setText(goal > 0 ? `\u0438\u0437 ${goal.toLocaleString()}` : pluralRu(added, WORDS5));
    const streak = computeStreak(this.plugin.wordStats, todayKey(), goal);
    this.metaEl.empty();
    if (goal > 0 && added >= goal) {
      const b = this.metaEl.createDiv({ cls: "fh-badge" });
      (0, import_obsidian7.setIcon)(b.createSpan(), "check-circle");
      b.createSpan({ text: "\u0426\u0435\u043B\u044C \u0432\u044B\u043F\u043E\u043B\u043D\u0435\u043D\u0430" });
    } else if (goal > 0) {
      this.metaEl.createDiv({
        cls: "fh-muted",
        text: `\u041E\u0441\u0442\u0430\u043B\u043E\u0441\u044C ${(goal - added).toLocaleString()} ${pluralRu(goal - added, WORDS5)}`
      });
    }
    const st = this.metaEl.createDiv({ cls: "fh-streak" + (streak > 0 ? " is-active" : "") });
    st.createSpan({ cls: "fh-flame", text: "\u{1F525}" });
    st.createSpan({ text: streak > 0 ? `${streak} ${pluralRu(streak, DAYS7)} \u043F\u043E\u0434\u0440\u044F\u0434` : "\u0421\u0435\u0440\u0438\u044F \u043D\u0435 \u043D\u0430\u0447\u0430\u0442\u0430" });
    if (day.removed > 0) {
      this.metaEl.createDiv({ cls: "fh-muted", text: `\u0423\u0434\u0430\u043B\u0435\u043D\u043E: ${day.removed.toLocaleString()}` });
    }
    const cell = this.cells.get(todayKey());
    if (cell) this.applyHeat(cell, added);
    this.renderWeek(false);
    if (this.selected === todayKey()) this.renderDetails(false);
  }
  celebrate() {
    if (this.stats) return;
    if (!this.ringWrap) return;
    this.ringWrap.removeClass("is-celebrating");
    void this.ringWrap.offsetWidth;
    this.ringWrap.addClass("is-celebrating");
    if (!this.animated) return;
    const burst = this.ringWrap.createDiv({ cls: "fh-confetti" });
    const colors = ["var(--interactive-accent)", "var(--color-yellow)", "var(--color-green)", "var(--color-pink)", "var(--color-blue)"];
    for (let i = 0; i < 28; i++) {
      const p = burst.createSpan();
      const angle = Math.PI * 2 * i / 28 + Math.random() * 0.4;
      const dist = 50 + Math.random() * 45;
      p.style.setProperty("--dx", `${Math.cos(angle) * dist}px`);
      p.style.setProperty("--dy", `${Math.sin(angle) * dist}px`);
      p.style.setProperty("--rot", `${Math.random() * 720 - 360}deg`);
      p.style.background = colors[i % colors.length];
      p.style.animationDelay = `${Math.random() * 80}ms`;
    }
    window.setTimeout(() => burst.remove(), 1400);
  }
  animateNumber(el, from, to) {
    if (!this.animated || from === to) {
      el.setText(to.toLocaleString());
      return;
    }
    const start = performance.now();
    const dur = 700;
    const step2 = (now) => {
      const t = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - t, 3);
      el.setText(Math.round(from + (to - from) * eased).toLocaleString());
      if (t < 1) window.requestAnimationFrame(step2);
    };
    window.requestAnimationFrame(step2);
  }
  /** Single-series bar chart of the last 7 days, with a goal reference line. */
  renderWeek(initial) {
    if (this.stats) return;
    const goal = this.plugin.settings.dailyGoal;
    const today = todayKey();
    const keys = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
    const values = keys.map((k) => this.plugin.wordStats[k]?.added ?? 0);
    const max = Math.max(goal, ...values, 1);
    const total = values.reduce((a, b) => a + b, 0);
    if (initial || !this.weekEl.querySelector(".fh-bars")) {
      this.weekEl.empty();
      const head = this.weekEl.createDiv({ cls: "fh-row-between" });
      head.createDiv({ cls: "fh-title", text: "\u041F\u043E\u0441\u043B\u0435\u0434\u043D\u0438\u0435 7 \u0434\u043D\u0435\u0439" });
      head.createDiv({ cls: "fh-muted fh-week-total" });
      const plot2 = this.weekEl.createDiv({ cls: "fh-bars" });
      if (goal > 0) plot2.createDiv({ cls: "fh-goal-line" });
      plot2.toggleClass("is-beakers", this.plugin.settings.weekBeakers);
      const labels = this.weekEl.createDiv({ cls: "fh-bar-labels" });
      keys.forEach((k, i) => {
        const col = plot2.createDiv({ cls: "fh-bar-col" + (k === today ? " is-today" : "") });
        const bar = col.createDiv({ cls: "fh-bar" });
        bar.style.animationDelay = `${i * 50}ms`;
        col.addEventListener("click", () => this.select(k));
        labels.createDiv({
          cls: "fh-bar-label" + (k === today ? " is-today" : ""),
          text: (0, import_obsidian7.moment)(k, KEY3).format("dd")
        });
      });
      this.beakers = this.plugin.settings.weekBeakers ? new BeakerChart(Array.from(plot2.querySelectorAll(".fh-bar-col")), this.animated) : null;
    }
    this.weekEl.querySelector(".fh-week-total")?.setText(`${total.toLocaleString()} ${pluralRu(total, WORDS5)}`);
    const line2 = this.weekEl.querySelector(".fh-goal-line");
    const plot = this.weekEl.querySelector(".fh-bars");
    if (line2) {
      const geo = this.beakers && plot ? beakerGeometry(plot.clientHeight) : null;
      line2.style.bottom = geo ? `${(geo.base + goal / max * geo.inner) * PX}px` : `${goal / max * 100}%`;
      (0, import_obsidian7.setTooltip)(line2, `\u0426\u0435\u043B\u044C: ${goal.toLocaleString()}`);
    }
    this.weekEl.querySelectorAll(".fh-bar-col").forEach((col, i) => {
      const v = values[i];
      const bar = col.querySelector(".fh-bar");
      bar.style.height = v > 0 ? `max(4px, ${v / max * 100}%)` : "0";
      bar.toggleClass("is-done", goal > 0 && v >= goal);
      (0, import_obsidian7.setTooltip)(col, `${(0, import_obsidian7.moment)(keys[i], KEY3).format("dd, D MMM")}: ${v.toLocaleString()} ${pluralRu(v, WORDS5)}`);
    });
    if (this.beakers && plot) {
      const set = this.plugin.settings;
      let colors = keys.map(() => set.liquidColor);
      if (set.liquidRainbow) {
        const base = set.liquidColor || getComputedStyle(plot).color;
        const hues = rainbow(base, 7);
        colors = keys.map((_, i) => hues[(i + 1) % 7]);
      }
      this.beakers.update(
        values.map((v) => v / max),
        values.map((v) => goal > 0 && v >= goal),
        colors
      );
    }
  }
  /** Top-level branches with their level and XP bar. */
  renderBranches(initial = false) {
    if (this.stats) return;
    const el = this.branchesEl;
    if (!el) return;
    const list = this.plugin.settings.branchLevels ? this.plugin.levels.topBranches().slice(0, 10) : [];
    el.toggle(list.length > 0);
    if (!list.length) return;
    el.empty();
    const set = this.plugin.settings;
    applyBarFx(el, set.levelBarFx);
    const head = el.createDiv({ cls: "fh-row-between" });
    head.createDiv({ cls: "fh-title", text: "\u0412\u0435\u0442\u043A\u0438" });
    const right = head.createDiv({ cls: "fh-branches-tools" });
    if (!this.plugin.tracker.ready) right.createDiv({ cls: "fh-muted", text: "\u043F\u043E\u0434\u0441\u0447\u0451\u0442\u2026" });
    const style = right.createEl("button", { cls: "clickable-icon fh-branches-style", attr: { "aria-label": "\u0412\u0438\u0434 \u043F\u043E\u043B\u043E\u0441" } });
    (0, import_obsidian7.setIcon)(style, "palette");
    style.addEventListener("click", (e) => {
      const menu = new import_obsidian7.Menu();
      for (const [fx, title] of Object.entries(BAR_FX)) {
        menu.addItem(
          (it) => it.setTitle(title).setChecked(set.levelBarFx === fx).onClick(async () => {
            set.levelBarFx = fx;
            await this.plugin.saveSettings();
            this.plugin.levels.refreshViews();
          })
        );
      }
      menu.showAtMouseEvent(e);
    });
    list.forEach((b, i) => {
      const row = el.createDiv({ cls: "fh-branch-row" });
      row.style.setProperty("--i", String(i));
      row.createSpan({ cls: "fh-level-sub-badge", text: String(b.info.level) });
      const mid = row.createDiv({ cls: "fh-branch-mid" });
      mid.createDiv({ cls: "fh-branch-name", text: b.folder.name });
      const fill = mid.createDiv({ cls: "fh-level-bar is-small" }).createDiv({ cls: "fh-level-fill" });
      const pct = `${Math.round(b.info.progress * 100)}%`;
      if (this.plugin.settings.levelBarFx === "liquid") liquidTube(fill.parentElement, b.info.progress, this.animated, this.plugin.settings.liquidColor);
      if (initial && this.animated) {
        fill.style.width = "0%";
        window.requestAnimationFrame(() => window.requestAnimationFrame(() => fill.style.width = pct));
      } else {
        fill.style.width = pct;
      }
      row.createSpan({ cls: "fh-muted fh-branch-xp", text: `${b.info.xp.toLocaleString()} XP` });
      (0, import_obsidian7.setTooltip)(
        row,
        `\u0423\u0440\u043E\u0432\u0435\u043D\u044C ${b.info.level}: ${b.info.xp.toLocaleString()} / ${b.info.next.toLocaleString()} XP \xB7 ${b.notes} ${pluralRu(b.notes, NOTES2)} \xB7 ${b.words.toLocaleString()} ${pluralRu(b.words, WORDS5)}`
      );
      row.addEventListener("click", () => {
        const index = this.plugin.findIndex(b.folder);
        if (index) void this.app.workspace.getLeaf(false).openFile(index);
      });
    });
  }
  renderMonthHeader(card) {
    const head = card.createDiv({ cls: "fh-month-head" });
    const prev = head.createEl("button", { cls: "clickable-icon fh-nav", attr: { "aria-label": "\u041F\u0440\u0435\u0434\u044B\u0434\u0443\u0449\u0438\u0439 \u043C\u0435\u0441\u044F\u0446" } });
    (0, import_obsidian7.setIcon)(prev, "chevron-left");
    head.createDiv({ cls: "fh-month-title" });
    const next = head.createEl("button", { cls: "clickable-icon fh-nav", attr: { "aria-label": "\u0421\u043B\u0435\u0434\u0443\u044E\u0449\u0438\u0439 \u043C\u0435\u0441\u044F\u0446" } });
    (0, import_obsidian7.setIcon)(next, "chevron-right");
    const todayBtn = head.createEl("button", { cls: "fh-today-btn", text: "\u0421\u0435\u0433\u043E\u0434\u043D\u044F" });
    prev.addEventListener("click", () => {
      this.month = this.month.clone().subtract(1, "month");
      this.renderMonth("right");
    });
    next.addEventListener("click", () => {
      this.month = this.month.clone().add(1, "month");
      this.renderMonth("left");
    });
    todayBtn.addEventListener("click", () => {
      const target = (0, import_obsidian7.moment)().startOf("month");
      const dir = target.isSame(this.month) ? "none" : target.isAfter(this.month) ? "left" : "right";
      this.month = target;
      this.select(todayKey());
      this.renderMonth(dir);
    });
  }
  renderMonth(dir) {
    if (this.stats) return;
    if (!this.gridWrap) return;
    const title = this.contentEl.querySelector(".fh-month-title");
    const label = this.month.format("MMMM YYYY");
    title?.setText(label.charAt(0).toUpperCase() + label.slice(1));
    const createdByDay = this.createdNotesByDay();
    const today = todayKey();
    const monthIdx = this.month.month();
    const workouts = this.plugin.workouts.enabled ? this.plugin.workouts.log() : {};
    const start = this.month.clone().startOf("isoWeek");
    const end = this.month.clone().endOf("month").endOf("isoWeek");
    this.gridWrap.empty();
    this.cells.clear();
    const grid = this.gridWrap.createDiv({ cls: "fh-grid" });
    if (dir !== "none") grid.addClass(dir === "left" ? "fh-slide-left" : "fh-slide-right");
    for (let i2 = 0; i2 < 7; i2++) {
      grid.createDiv({ cls: "fh-weekday", text: start.clone().add(i2, "day").format("dd") });
    }
    let i = 0;
    for (const d = start.clone(); d.isSameOrBefore(end, "day"); d.add(1, "day"), i++) {
      const key2 = d.format(KEY3);
      const words3 = this.plugin.wordStats[key2]?.added ?? 0;
      const created = createdByDay.get(key2)?.length ?? 0;
      const cell = grid.createEl("button", { cls: "fh-day" });
      cell.style.setProperty("--i", String(i));
      cell.createSpan({ cls: "fh-day-num", text: String(d.date()) });
      if (d.month() !== monthIdx) cell.addClass("is-other");
      if (key2 === today) cell.addClass("is-today");
      if (key2 === this.selected) cell.addClass("is-selected");
      if (findDaily(this.app, this.plugin.settings, key2)) cell.addClass("has-daily");
      if (created > 0) {
        const dots = cell.createDiv({ cls: "fh-dots" });
        for (let k = 0; k < Math.min(3, created); k++) dots.createSpan();
      }
      this.applyHeat(cell, words3);
      const parts = [`${d.format("D MMMM")}: ${words3.toLocaleString()} ${pluralRu(words3, WORDS5)}`];
      if (created) parts.push(`${created} ${pluralRu(created, NOTES2)} \u0441\u043E\u0437\u0434\u0430\u043D\u043E`);
      const wo = workouts[key2];
      if (wo?.length) {
        cell.addClass("has-workout");
        (0, import_obsidian7.setIcon)(cell.createSpan({ cls: "fh-day-train" }), "flame");
        parts.push(`\u0442\u0440\u0435\u043D\u0438\u0440\u043E\u0432\u043A\u0430: ${summarize(wo, 3)}`);
      }
      (0, import_obsidian7.setTooltip)(cell, parts.join(" \xB7 "));
      cell.addEventListener("click", () => {
        if (this.selected === key2) void this.openDay(key2);
        else this.select(key2);
      });
      this.cells.set(key2, cell);
    }
  }
  applyHeat(cell, words3) {
    for (let l = 0; l <= 4; l++) cell.removeClass(`fh-heat-${l}`);
    cell.addClass(`fh-heat-${heatLevel(words3, this.plugin.settings.dailyGoal)}`);
  }
  select(key2) {
    this.cells.get(this.selected)?.removeClass("is-selected");
    this.selected = key2;
    const cell = this.cells.get(key2);
    if (cell) {
      cell.addClass("is-selected");
    } else {
      const m = (0, import_obsidian7.moment)(key2, KEY3).startOf("month");
      const dir = m.isAfter(this.month) ? "left" : "right";
      this.month = m;
      this.renderMonth(dir);
    }
    this.renderDetails();
  }
  async openDay(key2) {
    await openDaily(this.app, this.plugin.settings, key2);
    this.renderMonth("none");
    this.renderDetails(false);
  }
  renderDetails(animate = true) {
    if (this.stats) return;
    const el = this.detailsEl;
    if (!el) return;
    const key2 = this.selected;
    const date = (0, import_obsidian7.moment)(key2, KEY3);
    const stat = this.plugin.wordStats[key2] ?? { added: 0, removed: 0 };
    const created = this.createdNotesByDay().get(key2) ?? [];
    const daily = findDaily(this.app, this.plugin.settings, key2);
    el.empty();
    if (animate) {
      el.removeClass("fh-fade");
      void el.offsetWidth;
      el.addClass("fh-fade");
    }
    const title = date.format("D MMMM YYYY, dddd");
    el.createDiv({ cls: "fh-title", text: title.charAt(0).toUpperCase() + title.slice(1) });
    const line2 = el.createDiv({ cls: "fh-detail-line" });
    (0, import_obsidian7.setIcon)(line2.createSpan({ cls: "fh-icon" }), "pencil");
    line2.createSpan({ text: `${stat.added.toLocaleString()} ${pluralRu(stat.added, WORDS5)} \u043D\u0430\u043F\u0438\u0441\u0430\u043D\u043E` });
    if (stat.removed) line2.createSpan({ cls: "fh-muted", text: ` \xB7 ${stat.removed.toLocaleString()} \u0443\u0434\u0430\u043B\u0435\u043D\u043E` });
    renderDayWorkouts(el, this.plugin, key2);
    renderDayHealth(el, this.plugin, key2);
    const btn = el.createEl("button", { cls: "mod-cta fh-daily-btn" });
    (0, import_obsidian7.setIcon)(btn.createSpan(), daily ? "file-text" : "file-plus");
    btn.createSpan({ text: daily ? "\u041E\u0442\u043A\u0440\u044B\u0442\u044C \u0437\u0430\u043C\u0435\u0442\u043A\u0443 \u0434\u043D\u044F" : "\u0421\u043E\u0437\u0434\u0430\u0442\u044C \u0437\u0430\u043C\u0435\u0442\u043A\u0443 \u0434\u043D\u044F" });
    btn.addEventListener("click", () => void this.openDay(key2));
    if (created.length) {
      el.createDiv({ cls: "fh-subtitle", text: `\u041D\u043E\u0432\u044B\u0435 \u0437\u0430\u043C\u0435\u0442\u043A\u0438 (${created.length})` });
      const list = el.createEl("ul", { cls: "fh-note-list" });
      created.slice(0, 30).forEach((f, i) => {
        const li = list.createEl("li");
        li.style.setProperty("--i", String(i));
        const a = li.createEl("a", { cls: "internal-link", text: f.basename });
        a.addEventListener("click", (e) => {
          e.preventDefault();
          void this.app.workspace.getLeaf(false).openFile(f);
        });
      });
    }
  }
  createdNotesByDay() {
    const map = /* @__PURE__ */ new Map();
    for (const f of this.app.vault.getMarkdownFiles()) {
      if (this.plugin.isIndexNote(f)) continue;
      const k = toKey(new Date(f.stat.ctime));
      const list = map.get(k);
      if (list) list.push(f);
      else map.set(k, [f]);
    }
    for (const list of map.values()) list.sort((a, b) => a.stat.ctime - b.stat.ctime);
    return map;
  }
};

// src/profile-view.ts
var import_obsidian9 = require("obsidian");

// src/profile.ts
var clamp = (v, a, b) => Math.min(b, Math.max(a, v));
function logScore(x, top, soft = top / 400) {
  if (!(x > 0)) return 1;
  const s = Math.log1p(x / soft) / Math.log1p(top / soft);
  return clamp(Math.round(1 + 9 * s), 1, 10);
}
function linScore(x, top) {
  if (!(x > 0)) return 1;
  return clamp(Math.round(1 + 9 * x / top), 1, 10);
}
var TITLES = [
  [0, "\u041D\u043E\u0432\u0438\u0447\u043E\u043A"],
  [3, "\u041F\u0438\u0441\u0430\u0440\u044C"],
  [6, "\u041B\u0435\u0442\u043E\u043F\u0438\u0441\u0435\u0446"],
  [10, "\u0410\u0440\u0445\u0438\u0432\u0430\u0440\u0438\u0443\u0441"],
  [15, "\u0425\u0440\u0430\u043D\u0438\u0442\u0435\u043B\u044C \u0437\u043D\u0430\u043D\u0438\u0439"],
  [22, "\u041C\u0430\u0433\u0438\u0441\u0442\u0440 \u0437\u0430\u043C\u0435\u0442\u043E\u043A"],
  [30, "\u041B\u0435\u0433\u0435\u043D\u0434\u0430 \u0445\u0440\u0430\u043D\u0438\u043B\u0438\u0449\u0430"]
];
function titleFor(level) {
  let t = TITLES[0][1];
  for (const [min, name] of TITLES) if (level >= min) t = name;
  return t;
}
var fmt = (n) => Math.round(n).toLocaleString("ru-RU");
function computeProfile(f) {
  const notes = Math.max(0, f.notes);
  const linkAvg = notes ? f.links / notes : 0;
  const order = notes ? f.organized / notes : 0;
  const orphanShare = notes ? f.orphans / notes : 0;
  const attributes = [
    { letter: "\u041E", name: "\u041E\u0431\u044A\u0451\u043C", value: logScore(f.words, 2e5), hint: `\u0421\u043B\u043E\u0432 \u0432 \u0445\u0440\u0430\u043D\u0438\u043B\u0438\u0449\u0435: ${fmt(f.words)} (10 \u2014 \u043E\u0442 200 000)` },
    { letter: "\u0411", name: "\u0411\u044B\u0441\u0442\u0440\u043E\u0442\u0430", value: logScore(f.avg7, 1500), hint: `\u0412 \u0441\u0440\u0435\u0434\u043D\u0435\u043C ${fmt(f.avg7)} \u0441\u043B\u043E\u0432 \u0432 \u0434\u0435\u043D\u044C \u0437\u0430 \u043D\u0435\u0434\u0435\u043B\u044E (10 \u2014 \u043E\u0442 1 500)` },
    { letter: "\u0421", name: "\u0421\u0432\u044F\u0437\u043D\u043E\u0441\u0442\u044C", value: linScore(linkAvg, 6), hint: `${linkAvg.toFixed(1)} \u0441\u0441\u044B\u043B\u043A\u0438 \u043D\u0430 \u0437\u0430\u043C\u0435\u0442\u043A\u0443 (10 \u2014 \u043E\u0442 6)` },
    { letter: "\u0418", name: "\u0418\u0434\u0435\u0438", value: logScore(f.notesCreated30, 60), hint: `\u041D\u043E\u0432\u044B\u0445 \u0437\u0430\u043C\u0435\u0442\u043E\u043A \u0437\u0430 30 \u0434\u043D\u0435\u0439: ${fmt(f.notesCreated30)} (10 \u2014 \u043E\u0442 60)` },
    { letter: "\u0414", name: "\u0414\u0438\u0441\u0446\u0438\u043F\u043B\u0438\u043D\u0430", value: linScore(f.activeDays30, 30), hint: `\u0414\u043D\u0435\u0439 \u0441 \u0437\u0430\u043F\u0438\u0441\u044F\u043C\u0438 \u0437\u0430 \u043C\u0435\u0441\u044F\u0446: ${f.activeDays30} \u0438\u0437 30` },
    { letter: "\u0418", name: "\u0418\u043D\u0442\u0435\u0440\u0435\u0441", value: logScore(f.tags + f.branches, 40), hint: `\u0422\u0435\u043C: ${f.tags} \u0442\u0435\u0433\u043E\u0432 \u0438 ${f.branches} \u0432\u0435\u0442\u043E\u043A (10 \u2014 \u043E\u0442 40)` },
    { letter: "\u0410", name: "\u0410\u043A\u043A\u0443\u0440\u0430\u0442\u043D\u043E\u0441\u0442\u044C", value: notes ? linScore(order, 1) : 1, hint: `${Math.round(order * 100)} % \u0437\u0430\u043C\u0435\u0442\u043E\u043A \u0432 \u043F\u0430\u043F\u043A\u0430\u0445 \u0441 \u0433\u043B\u0430\u0432\u043D\u044B\u043C \u0444\u0430\u0439\u043B\u043E\u043C` },
    { letter: "\u041D", name: "\u041D\u0430\u0441\u0442\u043E\u0439\u0447\u0438\u0432\u043E\u0441\u0442\u044C", value: logScore(f.streak, 30, 1), hint: `\u0421\u0435\u0440\u0438\u044F: ${f.streak} \u0434\u043D. \u043F\u043E\u0434\u0440\u044F\u0434 (10 \u2014 \u043E\u0442 30)` }
  ];
  const level = levelFromXp(branchXp(f.words, notes));
  const danglingShare = f.links + f.unresolved ? f.unresolved / (f.links + f.unresolved) : 0;
  const health = notes ? clamp(Math.round(100 - orphanShare * 70 - danglingShare * 30), 0, 100) : 100;
  const energy = f.goal > 0 ? clamp(Math.round(f.today / f.goal * 100), 0, 100) : f.today > 0 ? 100 : 0;
  const traits = [];
  const add2 = (on, t) => on && traits.push(t);
  add2(f.words >= 5e4, { name: "\u041F\u0438\u0441\u0430\u0442\u0435\u043B\u044C", positive: true, icon: "feather", desc: "\u0411\u043E\u043B\u044C\u0448\u0435 50 000 \u0441\u043B\u043E\u0432 \u0432 \u0445\u0440\u0430\u043D\u0438\u043B\u0438\u0449\u0435." });
  add2(f.streak >= 7, { name: "\u041C\u0430\u0440\u0430\u0444\u043E\u043D\u0435\u0446", positive: true, icon: "flame", desc: "\u041F\u0438\u0448\u0435\u0442 \u043D\u0435\u0434\u0435\u043B\u044E \u043F\u043E\u0434\u0440\u044F\u0434 \u0438 \u0434\u043E\u043B\u044C\u0448\u0435." });
  add2(f.activeDays30 >= 20, { name: "\u0422\u0440\u0443\u0434\u044F\u0433\u0430", positive: true, icon: "hammer", desc: "20+ \u0434\u043D\u0435\u0439 \u0441 \u0437\u0430\u043F\u0438\u0441\u044F\u043C\u0438 \u0437\u0430 \u043C\u0435\u0441\u044F\u0446." });
  add2(notes >= 10 && linkAvg >= 3, { name: "\u041F\u0430\u0443\u0442\u0438\u043D\u0449\u0438\u043A", positive: true, icon: "network", desc: "\u0412 \u0441\u0440\u0435\u0434\u043D\u0435\u043C 3+ \u0441\u0441\u044B\u043B\u043A\u0438 \u043D\u0430 \u0437\u0430\u043C\u0435\u0442\u043A\u0443." });
  add2(notes >= 10 && order >= 0.8, { name: "\u041E\u0440\u0433\u0430\u043D\u0438\u0437\u043E\u0432\u0430\u043D\u043D\u044B\u0439", positive: true, icon: "folder-tree", desc: "80 % \u0437\u0430\u043C\u0435\u0442\u043E\u043A \u0440\u0430\u0437\u043B\u043E\u0436\u0435\u043D\u044B \u043F\u043E \u0432\u0435\u0442\u043A\u0430\u043C." });
  add2(f.tags >= 30, { name: "\u041A\u043E\u043B\u043B\u0435\u043A\u0446\u0438\u043E\u043D\u0435\u0440", positive: true, icon: "tags", desc: "30+ \u0440\u0430\u0437\u043D\u044B\u0445 \u0442\u0435\u0433\u043E\u0432." });
  add2(f.tasksDone >= 30 && f.tasksDone >= f.tasksOpen * 2, { name: "\u0418\u0441\u043F\u043E\u043B\u043D\u0438\u0442\u0435\u043B\u044C\u043D\u044B\u0439", positive: true, icon: "check-check", desc: "\u0417\u0430\u043A\u0440\u044B\u0442\u043E \u0432\u0434\u0432\u043E\u0435 \u0431\u043E\u043B\u044C\u0448\u0435 \u0437\u0430\u0434\u0430\u0447, \u0447\u0435\u043C \u043E\u0442\u043A\u0440\u044B\u0442\u043E." });
  add2(notes < 20, { name: "\u041D\u043E\u0432\u0438\u0447\u043E\u043A", positive: true, icon: "sprout", desc: "\u0425\u0440\u0430\u043D\u0438\u043B\u0438\u0449\u0435 \u0442\u043E\u043B\u044C\u043A\u043E \u043D\u0430\u0447\u0438\u043D\u0430\u0435\u0442\u0441\u044F \u2014 \u0432\u0441\u0451 \u0432\u043F\u0435\u0440\u0435\u0434\u0438." });
  add2(notes >= 10 && orphanShare >= 0.3, { name: "\u0411\u0435\u0441\u043F\u043E\u0440\u044F\u0434\u043E\u0447\u043D\u044B\u0439", positive: false, icon: "shuffle", desc: "30 %+ \u0437\u0430\u043C\u0435\u0442\u043E\u043A \u0431\u0435\u0437 \u0435\u0434\u0438\u043D\u043E\u0439 \u0441\u0441\u044B\u043B\u043A\u0438." });
  add2(f.unresolved >= 30, { name: "\u041C\u0435\u0447\u0442\u0430\u0442\u0435\u043B\u044C", positive: false, icon: "cloud", desc: "30+ \u0441\u0441\u044B\u043B\u043E\u043A \u043D\u0430 \u0435\u0449\u0451 \u043D\u0435 \u0441\u043E\u0437\u0434\u0430\u043D\u043D\u044B\u0435 \u0437\u0430\u043C\u0435\u0442\u043A\u0438." });
  add2(f.tasksOpen >= 20 && f.tasksOpen > f.tasksDone * 2, { name: "\u041F\u0440\u043E\u043A\u0440\u0430\u0441\u0442\u0438\u043D\u0430\u0442\u043E\u0440", positive: false, icon: "hourglass", desc: "\u041E\u0442\u043A\u0440\u044B\u0442\u044B\u0445 \u0437\u0430\u0434\u0430\u0447 \u0432\u0434\u0432\u043E\u0435 \u0431\u043E\u043B\u044C\u0448\u0435 \u0437\u0430\u043A\u0440\u044B\u0442\u044B\u0445." });
  add2(f.idleDays >= 7 && f.idleDays !== Infinity, { name: "\u0417\u0430\u0431\u044B\u0432\u0447\u0438\u0432\u044B\u0439", positive: false, icon: "ghost", desc: "\u041D\u0435\u0434\u0435\u043B\u044E \u0438 \u0434\u043E\u043B\u044C\u0448\u0435 \u0431\u0435\u0437 \u0437\u0430\u043F\u0438\u0441\u0435\u0439." });
  add2(notes >= 10 && f.attachments > notes, { name: "\u0411\u0430\u0440\u0430\u0445\u043E\u043B\u044C\u0449\u0438\u043A", positive: false, icon: "package", desc: "\u0412\u043B\u043E\u0436\u0435\u043D\u0438\u0439 \u0431\u043E\u043B\u044C\u0448\u0435, \u0447\u0435\u043C \u0437\u0430\u043C\u0435\u0442\u043E\u043A." });
  const moods = [];
  const mood = (on, m) => on && moods.push(m);
  mood(f.goal > 0 && f.today >= f.goal, { name: "\u0412 \u0443\u0434\u0430\u0440\u0435", tone: "good", icon: "zap", desc: `\u0426\u0435\u043B\u044C \u0434\u043D\u044F \u0432\u044B\u043F\u043E\u043B\u043D\u0435\u043D\u0430: ${fmt(f.today)} \u0441\u043B\u043E\u0432.` });
  mood(f.today > 0 && (f.goal <= 0 || f.today < f.goal), { name: "\u0420\u0430\u0437\u043E\u0433\u0440\u0435\u0432", tone: "neutral", icon: "pencil", desc: `\u0421\u0435\u0433\u043E\u0434\u043D\u044F \u0443\u0436\u0435 ${fmt(f.today)} \u0441\u043B\u043E\u0432.` });
  mood(f.notesCreatedToday >= 3, { name: "\u0412\u0434\u043E\u0445\u043D\u043E\u0432\u0435\u043D\u0438\u0435", tone: "good", icon: "sparkles", desc: `${f.notesCreatedToday} \u043D\u043E\u0432\u044B\u0445 \u0437\u0430\u043C\u0435\u0442\u043E\u043A \u0441\u0435\u0433\u043E\u0434\u043D\u044F.` });
  mood(f.idleDays >= 3, { name: "\u0421\u043A\u0443\u043A\u0430", tone: "bad", icon: "frown", desc: f.idleDays === Infinity ? "\u0417\u0430\u043F\u0438\u0441\u0435\u0439 \u0435\u0449\u0451 \u043D\u0435 \u0431\u044B\u043B\u043E." : `${f.idleDays} \u0434\u043D. \u0431\u0435\u0437 \u0437\u0430\u043F\u0438\u0441\u0435\u0439.` });
  mood(f.rootNotes >= 15, { name: "\u0417\u0430\u0445\u043B\u0430\u043C\u043B\u0435\u043D\u043E", tone: "bad", icon: "inbox", desc: `${f.rootNotes} \u0437\u0430\u043C\u0435\u0442\u043E\u043A \u043B\u0435\u0436\u0430\u0442 \u0432 \u043A\u043E\u0440\u043D\u0435, \u043D\u0435 \u0440\u0430\u0437\u043E\u0431\u0440\u0430\u043D\u044B.` });
  mood(f.tasksOpen >= 50, { name: "\u041F\u0435\u0440\u0435\u0433\u0440\u0443\u0437", tone: "bad", icon: "weight", desc: `${f.tasksOpen} \u043E\u0442\u043A\u0440\u044B\u0442\u044B\u0445 \u0437\u0430\u0434\u0430\u0447.` });
  if (!moods.length) moods.push({ name: "\u0421\u043F\u043E\u043A\u043E\u0439\u0441\u0442\u0432\u0438\u0435", tone: "neutral", icon: "coffee", desc: "\u041D\u0438\u0447\u0435\u0433\u043E \u043E\u0441\u043E\u0431\u0435\u043D\u043D\u043E\u0433\u043E \u2014 \u0441\u0430\u043C\u043E\u0435 \u0432\u0440\u0435\u043C\u044F \u0447\u0442\u043E-\u043D\u0438\u0431\u0443\u0434\u044C \u0437\u0430\u043F\u0438\u0441\u0430\u0442\u044C." });
  return { attributes, level, title: titleFor(level.level), health, energy, traits, moods };
}
function formatBytes(b) {
  if (b < 1024) return `${b} \u0411`;
  const units = ["\u041A\u0411", "\u041C\u0411", "\u0413\u0411"];
  let v = b / 1024;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  return `${v.toLocaleString("ru-RU", { maximumFractionDigits: v < 10 ? 1 : 0 })} ${units[i]}`;
}

// src/survivor-view.ts
var import_obsidian8 = require("obsidian");

// src/survivor.ts
var HOUR = 36e5;
var DAY = 24 * HOUR;
var STEP = HOUR / 6;
var TRAITS = [
  { id: "fast", name: "\u0411\u044B\u0441\u0442\u0440\u043E \u0443\u0447\u0438\u0442\u0441\u044F", cost: 4, desc: "\u041E\u043F\u044B\u0442 \u043D\u0430\u0432\u044B\u043A\u043E\u0432 +30 %.", excl: "slow" },
  { id: "tough", name: "\u0421\u0442\u043E\u0439\u043A\u0438\u0439", cost: 4, desc: "\u0417\u0434\u043E\u0440\u043E\u0432\u044C\u0435 \u0443\u0431\u044B\u0432\u0430\u0435\u0442 \u043D\u0430 40 % \u043C\u0435\u0434\u043B\u0435\u043D\u043D\u0435\u0435.", excl: "fragile" },
  { id: "smalleater", name: "\u041C\u0430\u043B\u043E\u0435\u0436\u043A\u0430", cost: 3, desc: "\u0413\u043E\u043B\u043E\u0434 \u0440\u0430\u0441\u0442\u0451\u0442 \u043D\u0430 30 % \u043C\u0435\u0434\u043B\u0435\u043D\u043D\u0435\u0435.", excl: "glutton" },
  { id: "optimist", name: "\u041E\u043F\u0442\u0438\u043C\u0438\u0441\u0442", cost: 3, desc: "\u0413\u0440\u0443\u0441\u0442\u0438\u0442 \u043D\u0430 40 % \u043C\u0435\u0434\u043B\u0435\u043D\u043D\u0435\u0435.", excl: "pessimist" },
  { id: "diligent", name: "\u0423\u0441\u0438\u0434\u0447\u0438\u0432\u044B\u0439", cost: 2, desc: "\u0423\u0441\u0442\u0430\u0451\u0442 \u043D\u0430 25 % \u043C\u0435\u0434\u043B\u0435\u043D\u043D\u0435\u0435." },
  { id: "curious", name: "\u041B\u044E\u0431\u043E\u0437\u043D\u0430\u0442\u0435\u043B\u044C\u043D\u044B\u0439", cost: 2, desc: "\u041D\u043E\u0432\u044B\u0435 \u0437\u0430\u043C\u0435\u0442\u043A\u0438 \u043F\u0440\u043E\u0433\u043E\u043D\u044F\u044E\u0442 \u0441\u043A\u0443\u043A\u0443 \u0432 \u043F\u043E\u043B\u0442\u043E\u0440\u0430 \u0440\u0430\u0437\u0430 \u043B\u0443\u0447\u0448\u0435." },
  { id: "lark", name: "\u0416\u0430\u0432\u043E\u0440\u043E\u043D\u043E\u043A", cost: 2, desc: "\u0421\u043F\u0438\u0442 \u0441 22 \u0434\u043E 6. \u0423\u0442\u0440\u043E\u043C (5\u201311) \u043E\u043F\u044B\u0442 +25 %.", excl: "nightowl" },
  { id: "nightowl", name: "\u0421\u043E\u0432\u0430", cost: 2, desc: "\u0421\u043F\u0438\u0442 \u0441 3 \u0434\u043E 11. \u041D\u043E\u0447\u044C\u044E (21\u20133) \u043E\u043F\u044B\u0442 +25 %.", excl: "lark" },
  { id: "slow", name: "\u041C\u0435\u0434\u043B\u0435\u043D\u043D\u043E \u0443\u0447\u0438\u0442\u0441\u044F", cost: -4, desc: "\u041E\u043F\u044B\u0442 \u043D\u0430\u0432\u044B\u043A\u043E\u0432 \u221225 %.", excl: "fast" },
  { id: "fragile", name: "\u0425\u0440\u0443\u043F\u043A\u0438\u0439", cost: -4, desc: "\u0417\u0434\u043E\u0440\u043E\u0432\u044C\u0435 \u0443\u0431\u044B\u0432\u0430\u0435\u0442 \u0432 \u043F\u043E\u043B\u0442\u043E\u0440\u0430 \u0440\u0430\u0437\u0430 \u0431\u044B\u0441\u0442\u0440\u0435\u0435.", excl: "tough" },
  { id: "glutton", name: "\u041E\u0431\u0436\u043E\u0440\u0430", cost: -3, desc: "\u0413\u043E\u043B\u043E\u0434 \u0440\u0430\u0441\u0442\u0451\u0442 \u043D\u0430 40 % \u0431\u044B\u0441\u0442\u0440\u0435\u0435.", excl: "smalleater" },
  { id: "pessimist", name: "\u041F\u0435\u0441\u0441\u0438\u043C\u0438\u0441\u0442", cost: -3, desc: "\u0413\u0440\u0443\u0441\u0442\u0438\u0442 \u0432 \u043F\u043E\u043B\u0442\u043E\u0440\u0430 \u0440\u0430\u0437\u0430 \u0431\u044B\u0441\u0442\u0440\u0435\u0435.", excl: "optimist" },
  { id: "neat", name: "\u0427\u0438\u0441\u0442\u044E\u043B\u044F", cost: -2, desc: "\u0417\u0430\u043C\u0435\u0447\u0430\u0435\u0442 \u0431\u0435\u0441\u043F\u043E\u0440\u044F\u0434\u043E\u043A (\u0437\u0430\u043C\u0435\u0442\u043A\u0438 \u0432 \u043A\u043E\u0440\u043D\u0435) \u0432\u0434\u0432\u043E\u0435 \u0440\u0430\u043D\u044C\u0448\u0435." },
  { id: "social", name: "\u041E\u0431\u0449\u0438\u0442\u0435\u043B\u044C\u043D\u044B\u0439", cost: -2, desc: "\u0421\u0442\u0440\u0430\u0434\u0430\u0435\u0442 \u043E\u0442 \u0437\u0430\u043C\u0435\u0442\u043E\u043A \u0431\u0435\u0437 \u0441\u0441\u044B\u043B\u043E\u043A \u0440\u0430\u043D\u044C\u0448\u0435 \u0434\u0440\u0443\u0433\u0438\u0445." },
  { id: "coffee", name: "\u041A\u043E\u0444\u0435\u043C\u0430\u043D", cost: -2, desc: "\u0415\u0441\u043B\u0438 \u0434\u043E 11:00 \u043D\u0435 \u043D\u0430\u043F\u0438\u0441\u0430\u043D\u043E \u043D\u0438 \u0441\u043B\u043E\u0432\u0430 \u2014 \u043B\u043E\u043C\u043A\u0430, \u043F\u043E\u043A\u0430 \u043D\u0435 \u043D\u0430\u043F\u0438\u0448\u0435\u0442\u0435." }
];
var START_POINTS = 2;
var traitDef = (id) => TRAITS.find((t) => t.id === id);
function pointsLeft(ids) {
  return START_POINTS - ids.reduce((sum, id) => sum + (traitDef(id)?.cost ?? 0), 0);
}
function toggleTrait(ids, id) {
  if (ids.includes(id)) return ids.filter((x) => x !== id);
  const def = traitDef(id);
  return [...ids.filter((x) => x !== def?.excl && traitDef(x)?.excl !== id), id];
}
var SKILLS = [
  { id: "write", name: "\u041F\u0438\u0441\u044C\u043C\u043E", how: "1 \u043E\u043F\u044B\u0442 \u0437\u0430 10 \u0441\u043B\u043E\u0432", perk: "\u0421\u043B\u043E\u0432\u0430 \u0441\u044B\u0442\u043D\u0435\u0435: +4 % \u0437\u0430 \u0443\u0440\u043E\u0432\u0435\u043D\u044C" },
  { id: "link", name: "\u0421\u0432\u044F\u0437\u0438", how: "4 \u043E\u043F\u044B\u0442\u0430 \u0437\u0430 \u043D\u043E\u0432\u0443\u044E \u0441\u0441\u044B\u043B\u043A\u0443", perk: "\u041E\u0434\u0438\u043D\u043E\u0447\u0435\u0441\u0442\u0432\u043E \u043D\u0430\u0441\u0442\u0443\u043F\u0430\u0435\u0442 \u043F\u043E\u0437\u0436\u0435: +8 % \u0437\u0430 \u0443\u0440\u043E\u0432\u0435\u043D\u044C" },
  { id: "order", name: "\u041F\u043E\u0440\u044F\u0434\u043E\u043A", how: "4 \u043E\u043F\u044B\u0442\u0430 \u0437\u0430 \u0437\u0430\u043C\u0435\u0442\u043A\u0443, \u0440\u0430\u0437\u043B\u043E\u0436\u0435\u043D\u043D\u0443\u044E \u043F\u043E \u043F\u0430\u043F\u043A\u0430\u043C", perk: "\u0411\u0435\u0441\u043F\u043E\u0440\u044F\u0434\u043E\u043A \u0442\u0435\u0440\u043F\u0438\u0442 \u0434\u043E\u043B\u044C\u0448\u0435: +10 % \u0437\u0430 \u0443\u0440\u043E\u0432\u0435\u043D\u044C" },
  { id: "explore", name: "\u0418\u0441\u0441\u043B\u0435\u0434\u043E\u0432\u0430\u043D\u0438\u0435", how: "10 \u043E\u043F\u044B\u0442\u0430 \u0437\u0430 \u043D\u043E\u0432\u0443\u044E \u0437\u0430\u043C\u0435\u0442\u043A\u0443, 12 \u2014 \u0437\u0430 \u043D\u043E\u0432\u044B\u0439 \u0442\u0435\u0433", perk: "\u0421\u043A\u0443\u043A\u0430 \u0440\u0430\u0441\u0442\u0451\u0442 \u043C\u0435\u0434\u043B\u0435\u043D\u043D\u0435\u0435: \u22124 % \u0437\u0430 \u0443\u0440\u043E\u0432\u0435\u043D\u044C" }
];
var MAX_SKILL = 10;
function skillLevel(xp) {
  let n = 0;
  while (n < MAX_SKILL && xp >= 50 * (n + 1) * (n + 2)) n++;
  return n;
}
function skillProgress(xp) {
  const n = skillLevel(xp);
  if (n >= MAX_SKILL) return 1;
  const from = 50 * n * (n + 1);
  const to = 50 * (n + 1) * (n + 2);
  return (xp - from) / (to - from);
}
var has = (s, id) => s.traits.includes(id);
var clamp2 = (v) => Math.min(100, Math.max(0, v));
var dayKey = (t) => toKey(new Date(t));
var JOURNAL_MAX = 40;
function createSurvivor(name, traits, hardcore, now) {
  const n = name.trim().slice(0, 24) || "\u041F\u0438\u0441\u0430\u0440\u044C";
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
    journal: [{ t: now, text: `${n} \u0437\u0430\u0441\u0435\u043B\u044F\u0435\u0442\u0441\u044F \u0432 \u0445\u0440\u0430\u043D\u0438\u043B\u0438\u0449\u0435.${hardcore ? " \u0420\u0435\u0436\u0438\u043C: \u0445\u0430\u0440\u0434\u043A\u043E\u0440." : ""}` }],
    flags: {}
  };
}
function loadSurvivor(raw) {
  if (!raw || typeof raw !== "object") return null;
  const r = raw;
  if (typeof r.name !== "string" || typeof r.born !== "number") return null;
  const base = createSurvivor(r.name, [], !!r.hardcore, r.born);
  const out = { ...base, ...r, v: 1 };
  out.traits = (Array.isArray(r.traits) ? r.traits : []).filter((t) => !!traitDef(t));
  out.needs = { ...base.needs, ...r.needs ?? {} };
  out.xp = { ...base.xp, ...r.xp ?? {} };
  out.env = { ...base.env, ...r.env ?? {} };
  out.journal = Array.isArray(r.journal) ? r.journal.slice(0, JOURNAL_MAX) : [];
  out.flags = { ...r.flags ?? {} };
  if (typeof out.lastTick !== "number" || !Number.isFinite(out.lastTick)) out.lastTick = out.born;
  return out;
}
function log(s, t, text) {
  s.journal.unshift({ t, text });
  if (s.journal.length > JOURNAL_MAX) s.journal.length = JOURNAL_MAX;
}
function daysAlive(s, now) {
  return Math.max(1, Math.floor(((s.dead?.at ?? now) - s.born) / DAY) + 1);
}
function sleepHours(s) {
  if (has(s, "lark")) return [22, 6];
  if (has(s, "nightowl")) return [3, 11];
  return [0, 7];
}
function inSleepHours(s, hour) {
  const [a, b] = sleepHours(s);
  return a < b ? hour >= a && hour < b : hour >= a || hour < b;
}
var lv = (v, th) => v >= th[3] ? 4 : v >= th[2] ? 3 : v >= th[1] ? 2 : v >= th[0] ? 1 : 0;
var NEED_TH = [25, 50, 75, 90];
function envLevels(s) {
  const e = s.env;
  const order = (has(s, "neat") ? 0.5 : 1) * (1 + 0.1 * skillLevel(s.xp.order));
  const link = (has(s, "social") ? 0.6 : 1) * (1 + 0.08 * skillLevel(s.xp.link));
  const share = e.notes >= 10 ? e.orphans / e.notes : 0;
  return {
    grime: lv(e.rootNotes, [5, 10, 20, 40].map((x) => x * order)),
    nausea: lv(e.unresolved, [10, 25, 50, 100]),
    stress: lv(e.tasksOpen, [15, 30, 60, 120]),
    lonely: lv(share, [0.15, 0.3, 0.45, 0.6].map((x) => x * link))
  };
}
function envLoad(s) {
  const e = envLevels(s);
  return e.grime + e.nausea + e.stress + e.lonely;
}
function withdrawal(s, t) {
  if (!has(s, "coffee")) return 0;
  const d = new Date(t);
  if (d.getHours() < 11 || s.coffeeDay === dayKey(t)) return 0;
  return d.getHours() - 11 + d.getMinutes() / 60;
}
function inspired(s, t) {
  const today = dayKey(t);
  return (s.goalDay === today ? 1 : 0) + (s.notesDay === today && s.notesToday >= 3 ? 1 : 0);
}
function moodles(s, now, w) {
  const out = [];
  const add2 = (id, level, names, good, desc) => {
    if (level > 0) out.push({ id, name: names[level - 1], level, good, desc });
  };
  if (s.dead) return out;
  const n = s.needs;
  const [sa, sb] = sleepHours(s);
  add2(
    "hunger",
    lv(n.hunger, NEED_TH),
    ["\u041F\u0440\u043E\u0433\u043E\u043B\u043E\u0434\u0430\u043B\u0441\u044F", "\u0413\u043E\u043B\u043E\u0434\u0435\u043D", "\u041E\u0447\u0435\u043D\u044C \u0433\u043E\u043B\u043E\u0434\u0435\u043D", "\u0418\u0441\u0442\u043E\u0449\u0451\u043D \u0433\u043E\u043B\u043E\u0434\u043E\u043C"],
    false,
    "\u0421\u043B\u043E\u0432\u0430 \u2014 \u0435\u0433\u043E \u0435\u0434\u0430: \u043F\u0438\u0448\u0438\u0442\u0435. \u0414\u043D\u0435\u0432\u043D\u0430\u044F \u0446\u0435\u043B\u044C \u043D\u0430\u0441\u044B\u0449\u0430\u0435\u0442 \u043F\u043E\u0447\u0442\u0438 \u043F\u043E\u043B\u043D\u043E\u0441\u0442\u044C\u044E."
  );
  add2(
    "fatigue",
    lv(n.fatigue, NEED_TH),
    ["\u0423\u0441\u0442\u0430\u043B", "\u041E\u0447\u0435\u043D\u044C \u0443\u0441\u0442\u0430\u043B", "\u0412\u0430\u043B\u0438\u0442\u0441\u044F \u0441 \u043D\u043E\u0433", "\u0418\u0437\u043D\u0443\u0440\u0451\u043D"],
    false,
    `\u0421\u043F\u0438\u0442 \u0441 ${sa} \u0434\u043E ${sb}, \u0435\u0441\u043B\u0438 \u0432 \u044D\u0442\u043E \u0432\u0440\u0435\u043C\u044F \u043D\u0435 \u043F\u0438\u0441\u0430\u0442\u044C. \u041D\u043E\u0447\u043D\u043E\u0435 \u043F\u0438\u0441\u044C\u043C\u043E \u0443\u0442\u043E\u043C\u043B\u044F\u0435\u0442.`
  );
  add2(
    "boredom",
    lv(n.boredom, NEED_TH),
    ["\u0421\u043A\u0443\u0447\u0430\u0435\u0442", "\u0421\u043A\u0443\u043A\u0430", "\u0421\u0438\u043B\u044C\u043D\u0430\u044F \u0441\u043A\u0443\u043A\u0430", "\u0421\u043C\u0435\u0440\u0442\u043D\u0430\u044F \u0441\u043A\u0443\u043A\u0430"],
    false,
    "\u0420\u0430\u0437\u0432\u043B\u0435\u043A\u0430\u044E\u0442 \u043D\u043E\u0432\u044B\u0435 \u0437\u0430\u043C\u0435\u0442\u043A\u0438, \u043D\u043E\u0432\u044B\u0435 \u0442\u0435\u043C\u044B \u0438 \u043B\u044E\u0431\u043E\u0435 \u043F\u0438\u0441\u044C\u043C\u043E."
  );
  add2(
    "unhappy",
    lv(n.unhappy, NEED_TH),
    ["\u0413\u0440\u0443\u0441\u0442\u0438\u0442", "\u041D\u0435\u0441\u0447\u0430\u0441\u0442\u0435\u043D", "\u041F\u043E\u0434\u0430\u0432\u043B\u0435\u043D", "\u0414\u0435\u043F\u0440\u0435\u0441\u0441\u0438\u044F"],
    false,
    "\u0413\u0440\u0443\u0441\u0442\u044C \u043A\u043E\u043F\u0438\u0442\u0441\u044F \u043E\u0442 \u0441\u043A\u0443\u043A\u0438, \u0433\u043E\u043B\u043E\u0434\u0430 \u0438 \u0431\u0435\u0441\u043F\u043E\u0440\u044F\u0434\u043A\u0430. \u0412\u044B\u043F\u043E\u043B\u043D\u0435\u043D\u043D\u0430\u044F \u0446\u0435\u043B\u044C \u0434\u043D\u044F \u043F\u043E\u0434\u043D\u0438\u043C\u0430\u0435\u0442 \u043D\u0430\u0441\u0442\u0440\u043E\u0435\u043D\u0438\u0435."
  );
  add2(
    "health",
    lv(100 - n.health, NEED_TH),
    ["\u0421\u043B\u0430\u0431\u043E\u0441\u0442\u044C", "\u0411\u043E\u043B\u0435\u043D", "\u0422\u044F\u0436\u0435\u043B\u043E \u0431\u043E\u043B\u0435\u043D", "\u041F\u0440\u0438 \u0441\u043C\u0435\u0440\u0442\u0438"],
    false,
    s.hardcore ? "\u0417\u0434\u043E\u0440\u043E\u0432\u044C\u0435 \u0442\u0430\u0435\u0442 \u043E\u0442 \u0441\u0438\u043B\u044C\u043D\u043E\u0433\u043E \u0433\u043E\u043B\u043E\u0434\u0430 \u0438 \u0434\u0435\u043F\u0440\u0435\u0441\u0441\u0438\u0438. \u041D\u0430 \u043D\u0443\u043B\u0435 \u2014 \u0441\u043C\u0435\u0440\u0442\u044C." : "\u0417\u0434\u043E\u0440\u043E\u0432\u044C\u0435 \u0442\u0430\u0435\u0442 \u043E\u0442 \u0441\u0438\u043B\u044C\u043D\u043E\u0433\u043E \u0433\u043E\u043B\u043E\u0434\u0430 \u0438 \u0434\u0435\u043F\u0440\u0435\u0441\u0441\u0438\u0438. \u041D\u0430 \u043D\u0443\u043B\u0435 \u2014 \u0441\u043F\u044F\u0447\u043A\u0430."
  );
  const e = envLevels(s);
  add2(
    "grime",
    e.grime,
    ["\u041F\u044B\u043B\u044C\u043D\u043E", "\u0413\u0440\u044F\u0437\u043D\u043E", "\u0417\u0430\u0445\u043B\u0430\u043C\u043B\u0435\u043D\u043E", "\u0421\u0432\u0430\u043B\u043A\u0430"],
    false,
    `${s.env.rootNotes} ${pluralRu(s.env.rootNotes, ["\u0437\u0430\u043C\u0435\u0442\u043A\u0430 \u043B\u0435\u0436\u0438\u0442", "\u0437\u0430\u043C\u0435\u0442\u043A\u0438 \u043B\u0435\u0436\u0430\u0442", "\u0437\u0430\u043C\u0435\u0442\u043E\u043A \u043B\u0435\u0436\u0430\u0442"])} \u0432 \u043A\u043E\u0440\u043D\u0435 \u0445\u0440\u0430\u043D\u0438\u043B\u0438\u0449\u0430. \u0420\u0430\u0437\u043B\u043E\u0436\u0438\u0442\u0435 \u043F\u043E \u043F\u0430\u043F\u043A\u0430\u043C.`
  );
  add2(
    "nausea",
    e.nausea,
    ["\u041F\u043E\u0434\u0442\u0430\u0448\u043D\u0438\u0432\u0430\u0435\u0442", "\u0422\u043E\u0448\u043D\u043E\u0442\u0430", "\u0421\u0438\u043B\u044C\u043D\u0430\u044F \u0442\u043E\u0448\u043D\u043E\u0442\u0430", "\u041E\u0442\u0440\u0430\u0432\u043B\u0435\u043D\u0438\u0435"],
    false,
    `${s.env.unresolved} ${pluralRu(s.env.unresolved, ["\u0441\u0441\u044B\u043B\u043A\u0430 \u0432\u0435\u0434\u0451\u0442", "\u0441\u0441\u044B\u043B\u043A\u0438 \u0432\u0435\u0434\u0443\u0442", "\u0441\u0441\u044B\u043B\u043E\u043A \u0432\u0435\u0434\u0443\u0442"])} \u0432 \u043D\u0438\u043A\u0443\u0434\u0430. \u0421\u043E\u0437\u0434\u0430\u0439\u0442\u0435 \u044D\u0442\u0438 \u0437\u0430\u043C\u0435\u0442\u043A\u0438 \u0438\u043B\u0438 \u0443\u0431\u0435\u0440\u0438\u0442\u0435 \u0441\u0441\u044B\u043B\u043A\u0438.`
  );
  add2(
    "stress",
    e.stress,
    ["\u0411\u0435\u0441\u043F\u043E\u043A\u043E\u0439\u0441\u0442\u0432\u043E", "\u0421\u0442\u0440\u0435\u0441\u0441", "\u0421\u0438\u043B\u044C\u043D\u044B\u0439 \u0441\u0442\u0440\u0435\u0441\u0441", "\u0417\u0430\u0432\u0430\u043B"],
    false,
    `${s.env.tasksOpen} \u043E\u0442\u043A\u0440\u044B\u0442\u044B\u0445 \u0437\u0430\u0434\u0430\u0447. \u0417\u0430\u043A\u0440\u044B\u0432\u0430\u0439\u0442\u0435 \u2014 [x].`
  );
  add2(
    "lonely",
    e.lonely,
    ["\u041E\u0434\u0438\u043D\u043E\u043A\u043E", "\u041E\u0434\u0438\u043D\u043E\u0447\u0435\u0441\u0442\u0432\u043E", "\u0422\u043E\u0441\u043A\u0430 \u043F\u043E \u0441\u0432\u044F\u0437\u044F\u043C", "\u0418\u0437\u043E\u043B\u044F\u0446\u0438\u044F"],
    false,
    `${s.env.orphans} ${pluralRu(s.env.orphans, ["\u0437\u0430\u043C\u0435\u0442\u043A\u0430", "\u0437\u0430\u043C\u0435\u0442\u043A\u0438", "\u0437\u0430\u043C\u0435\u0442\u043E\u043A"])} \u0431\u0435\u0437 \u0435\u0434\u0438\u043D\u043E\u0439 \u0441\u0441\u044B\u043B\u043A\u0438. \u0421\u0432\u044F\u0436\u0438\u0442\u0435 \u0438\u0445.`
  );
  const hour = new Date(now).getHours();
  if (w.streak > 0 && w.today === 0 && hour >= 19) {
    add2(
      "anxiety",
      hour >= 23 ? 4 : hour >= 22 ? 3 : hour >= 21 ? 2 : 1,
      ["\u0422\u0440\u0435\u0432\u043E\u0436\u043D\u043E", "\u0422\u0440\u0435\u0432\u043E\u0433\u0430", "\u0421\u0438\u043B\u044C\u043D\u0430\u044F \u0442\u0440\u0435\u0432\u043E\u0433\u0430", "\u041F\u0430\u043D\u0438\u043A\u0430"],
      false,
      `\u0421\u0435\u0440\u0438\u044F ${w.streak} ${pluralRu(w.streak, ["\u0434\u0435\u043D\u044C", "\u0434\u043D\u044F", "\u0434\u043D\u0435\u0439"])} \u0441\u0433\u043E\u0440\u0438\u0442 \u0432 \u043F\u043E\u043B\u043D\u043E\u0447\u044C. \u0425\u0432\u0430\u0442\u0438\u0442 \u043F\u0430\u0440\u044B \u0441\u0442\u0440\u043E\u043A.`
    );
  }
  const wd = withdrawal(s, now);
  if (wd > 0) add2(
    "coffee",
    wd < 2 ? 1 : wd < 4 ? 2 : wd < 7 ? 3 : 4,
    ["\u0425\u043E\u0447\u0435\u0442 \u043A\u043E\u0444\u0435", "\u041B\u043E\u043C\u043A\u0430", "\u0421\u0438\u043B\u044C\u043D\u0430\u044F \u043B\u043E\u043C\u043A\u0430", "\u041D\u0435\u0432\u044B\u043D\u043E\u0441\u0438\u043C\u0430\u044F \u043B\u043E\u043C\u043A\u0430"],
    false,
    "\u041A\u043E\u0444\u0435\u043C\u0430\u043D\u0443 \u0441 \u0443\u0442\u0440\u0430 \u043D\u0443\u0436\u043D\u0430 \u0445\u043E\u0442\u044C \u0441\u0442\u0440\u043E\u0447\u043A\u0430. \u041D\u0430\u043F\u0438\u0448\u0438\u0442\u0435 \u0447\u0442\u043E-\u043D\u0438\u0431\u0443\u0434\u044C."
  );
  const ti = w.trainIdle;
  if (ti !== void 0 && Number.isFinite(ti) && ti >= 3) {
    add2(
      "stiff",
      ti >= 14 ? 4 : ti >= 8 ? 3 : ti >= 5 ? 2 : 1,
      ["\u0417\u0430\u0441\u0438\u0434\u0435\u043B\u0441\u044F", "\u0417\u0430\u0442\u0451\u043A", "\u041B\u043E\u043C\u0438\u0442 \u0441\u043F\u0438\u043D\u0443", "\u041E\u043A\u043E\u0441\u0442\u0435\u043D\u0435\u043B"],
      false,
      `${ti} ${pluralRu(ti, ["\u0434\u0435\u043D\u044C", "\u0434\u043D\u044F", "\u0434\u043D\u0435\u0439"])} \u0431\u0435\u0437 \u0442\u0440\u0435\u043D\u0438\u0440\u043E\u0432\u043A\u0438. \u0417\u0430\u043F\u0438\u0448\u0438\u0442\u0435 \u0435\u0451 \u0432 \u0437\u0430\u043C\u0435\u0442\u043A\u0435 \u0434\u043D\u044F: \xAB- \u041E\u0442\u0436\u0438\u043C\u0430\u043D\u0438\u044F: \u0417\u0430\u0445\u043E\u0434\u043E\u0432 3 \u043F\u043E 15\xBB.`
    );
  }
  add2(
    "stuffed",
    lv(n.stuffed, [10, 35, 65, 90]),
    ["\u0421\u044B\u0442", "\u041D\u0430\u0435\u043B\u0441\u044F", "\u041E\u0431\u044A\u0435\u043B\u0441\u044F", "\u041F\u0438\u0440 \u0433\u043E\u0440\u043E\u0439"],
    true,
    "\u0421\u043B\u043E\u0432\u0430 \u0441\u0432\u0435\u0440\u0445 \u043D\u043E\u0440\u043C\u044B: \u043F\u043E\u043A\u0430 \u0441\u044B\u0442\u043E\u0441\u0442\u044C \u043D\u0435 \u043F\u0440\u043E\u0439\u0434\u0451\u0442, \u0433\u043E\u043B\u043E\u0434 \u043F\u043E\u0447\u0442\u0438 \u043D\u0435 \u0440\u0430\u0441\u0442\u0451\u0442."
  );
  const insp = inspired(s, now);
  if (insp) add2("inspired", insp, ["\u0412\u0434\u043E\u0445\u043D\u043E\u0432\u043B\u0451\u043D", "\u041E\u0447\u0435\u043D\u044C \u0432\u0434\u043E\u0445\u043D\u043E\u0432\u043B\u0451\u043D", "", ""], true, "\u0426\u0435\u043B\u044C \u0434\u043D\u044F \u0432\u044B\u043F\u043E\u043B\u043D\u0435\u043D\u0430 \u0438\u043B\u0438 \u0441\u043E\u0437\u0434\u0430\u043D\u043E 3+ \u0437\u0430\u043C\u0435\u0442\u043A\u0438: \u043E\u043F\u044B\u0442 +20 %.");
  if (ti === 0) add2("fit", (w.trainStreak ?? 0) >= 5 ? 2 : 1, ["\u0411\u043E\u0434\u0440", "\u041F\u043E\u043B\u043E\u043D \u0441\u0438\u043B"], true, "\u0421\u0435\u0433\u043E\u0434\u043D\u044F \u0431\u044B\u043B\u0430 \u0442\u0440\u0435\u043D\u0438\u0440\u043E\u0432\u043A\u0430. \u041A\u043E\u0441\u0442\u0451\u0440 \u0433\u043E\u0440\u0438\u0442!");
  if (s.asleep && !s.hibernating) add2("sleep", 1, ["\u0421\u043F\u0438\u0442"], true, "\u0421\u043E\u043D \u0441\u043D\u0438\u043C\u0430\u0435\u0442 \u0443\u0441\u0442\u0430\u043B\u043E\u0441\u0442\u044C.");
  if (!out.some((m) => !m.good) && n.health > 90) add2("content", 1, ["\u0414\u043E\u0432\u043E\u043B\u0435\u043D"], true, "\u0412\u0441\u0451 \u0445\u043E\u0440\u043E\u0448\u043E. \u0422\u0430\u043A \u0434\u0435\u0440\u0436\u0430\u0442\u044C!");
  return out.sort((a, b) => Number(a.good) - Number(b.good) || b.level - a.level);
}
function xpMul(s, t) {
  const hour = new Date(t).getHours();
  let m = has(s, "fast") ? 1.3 : has(s, "slow") ? 0.75 : 1;
  if (has(s, "lark") && hour >= 5 && hour < 11) m *= 1.25;
  if (has(s, "nightowl") && (hour >= 21 || hour < 3)) m *= 1.25;
  if (inspired(s, t)) m *= 1.2;
  const n = s.needs;
  const load = lv(n.hunger, NEED_TH) + lv(n.boredom, NEED_TH) + lv(n.unhappy, NEED_TH) + lv(n.fatigue, NEED_TH) + envLoad(s);
  return m * Math.max(0.5, 1 - 0.04 * load);
}
function gain(s, skill, base, t) {
  if (base <= 0) return;
  const before = skillLevel(s.xp[skill]);
  s.xp[skill] += base * xpMul(s, t);
  const after = skillLevel(s.xp[skill]);
  if (after > before) log(s, t, `\u041D\u0430\u0432\u044B\u043A \xAB${SKILLS.find((k) => k.id === skill).name}\xBB \u2014 \u0443\u0440\u043E\u0432\u0435\u043D\u044C ${after}!`);
}
var WARN = [
  { key: "hunger", at: 75, text: "\u041E\u0447\u0435\u043D\u044C \u043F\u0440\u043E\u0433\u043E\u043B\u043E\u0434\u0430\u043B\u0441\u044F." },
  { key: "boredom", at: 75, text: "\u0423\u043C\u0438\u0440\u0430\u0435\u0442 \u043E\u0442 \u0441\u043A\u0443\u043A\u0438." },
  { key: "unhappy", at: 75, text: "\u0421\u043E\u0432\u0441\u0435\u043C \u043F\u0430\u043B \u0434\u0443\u0445\u043E\u043C." },
  { key: "fatigue", at: 95, text: "\u0412\u0430\u043B\u0438\u0442\u0441\u044F \u0441 \u043D\u043E\u0433 \u043E\u0442 \u0443\u0441\u0442\u0430\u043B\u043E\u0441\u0442\u0438." }
];
function step(s, t, h) {
  const n = s.needs;
  if (s.hibernating) return;
  const hour = new Date(t).getHours();
  const writing = s.lastWords > 0 && t - s.lastWords < 30 * 6e4;
  if (n.fatigue >= 98 && !writing) s.nap = true;
  if (s.nap && n.fatigue < 40) s.nap = false;
  const wasAsleep = s.asleep;
  s.asleep = !writing && (inSleepHours(s, hour) || s.nap);
  if (s.asleep && !wasAsleep && s.nap) log(s, t, "\u0420\u0443\u0445\u043D\u0443\u043B \u043E\u0442 \u0443\u0441\u0442\u0430\u043B\u043E\u0441\u0442\u0438 \u043F\u0440\u044F\u043C\u043E \u0434\u043D\u0451\u043C.");
  const before = { ...n };
  const hungerMul = (has(s, "glutton") ? 1.4 : has(s, "smalleater") ? 0.7 : 1) * (n.stuffed > 0 ? 0.3 : 1);
  n.hunger += 100 / 48 * h * hungerMul * (s.asleep ? 0.6 : 1);
  n.fatigue += s.asleep ? -14 * h : 100 / 18 * h * (has(s, "diligent") ? 0.75 : 1);
  n.boredom += 100 / 48 * h * (1 - 0.04 * skillLevel(s.xp.explore)) * (s.asleep ? 0.3 : 1);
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
  for (const k of Object.keys(n)) n[k] = clamp2(n[k]);
  const today = dayKey(t);
  for (const w of WARN) {
    if (before[w.key] < w.at && n[w.key] >= w.at && s.flags[w.key] !== today) {
      s.flags[w.key] = today;
      log(s, t, w.text);
    }
  }
  if (n.health <= 0) {
    if (s.hardcore) {
      const cause = n.hunger >= 90 ? "\u0433\u043E\u043B\u043E\u0434\u0430" : n.unhappy >= 90 ? "\u0442\u043E\u0441\u043A\u0438" : "\u0438\u0441\u0442\u043E\u0449\u0435\u043D\u0438\u044F";
      s.dead = { at: t, cause };
      s.asleep = false;
      log(s, t, `\u0423\u043C\u0435\u0440 \u043E\u0442 ${cause}. \u041F\u0440\u043E\u0436\u0438\u043B ${daysAlive(s, t)} ${pluralRu(daysAlive(s, t), ["\u0434\u0435\u043D\u044C", "\u0434\u043D\u044F", "\u0434\u043D\u0435\u0439"])}.`);
    } else {
      s.hibernating = true;
      log(s, t, "\u0421\u0438\u043B\u044B \u043A\u043E\u043D\u0447\u0438\u043B\u0438\u0441\u044C \u2014 \u0432\u043F\u0430\u043B \u0432 \u0441\u043F\u044F\u0447\u043A\u0443. \u041D\u0430\u043F\u0438\u0448\u0438\u0442\u0435 \u0447\u0442\u043E-\u043D\u0438\u0431\u0443\u0434\u044C, \u0447\u0442\u043E\u0431\u044B \u0440\u0430\u0437\u0431\u0443\u0434\u0438\u0442\u044C.");
    }
  }
}
function advance(s, now) {
  if (s.dead || now <= s.lastTick) return;
  let t = Math.max(s.lastTick, now - 90 * DAY);
  while (t < now && !s.dead) {
    const dt = Math.min(STEP, now - t);
    t += dt;
    step(s, t, dt / HOUR);
  }
  s.lastTick = now;
}
function eat(s, words3, goal, now) {
  if (s.dead || !(words3 > 0)) return;
  advance(s, now);
  const n = s.needs;
  if (s.hibernating) {
    s.hibernating = false;
    n.health = Math.max(n.health, 35);
    n.hunger = Math.min(n.hunger, 70);
    log(s, now, "\u041F\u0440\u043E\u0441\u043D\u0443\u043B\u0441\u044F \u043F\u043E\u0441\u043B\u0435 \u0441\u043F\u044F\u0447\u043A\u0438. \u0415\u0441\u0442\u044C \u0445\u043E\u0447\u0435\u0442\u0441\u044F!");
  }
  const g = goal > 0 ? goal : 500;
  const food = words3 * (80 / g) * (1 + 0.04 * skillLevel(s.xp.write));
  const ate2 = Math.min(n.hunger, food);
  n.hunger -= ate2;
  n.stuffed = clamp2(n.stuffed + (food - ate2) * 0.5);
  n.boredom = clamp2(n.boredom - words3 / g * 25);
  const hour = new Date(now).getHours();
  if (inSleepHours(s, hour)) n.fatigue = clamp2(n.fatigue + words3 * 0.02);
  s.asleep = false;
  gain(s, "write", words3 / 10, now);
  s.eaten += words3;
  s.lastWords = now;
  s.coffeeDay = dayKey(now);
}
function goalMet(s, now) {
  if (s.dead) return;
  advance(s, now);
  s.needs.unhappy = clamp2(s.needs.unhappy - 20);
  if (s.goalDay !== dayKey(now)) log(s, now, "\u0426\u0435\u043B\u044C \u0434\u043D\u044F \u0432\u044B\u043F\u043E\u043B\u043D\u0435\u043D\u0430 \u2014 \u0441\u044B\u0442 \u0438 \u0434\u043E\u0432\u043E\u043B\u0435\u043D.");
  s.goalDay = dayKey(now);
}
function noteCreated(s, now) {
  if (s.dead) return;
  advance(s, now);
  s.needs.boredom = clamp2(s.needs.boredom - 20 * (has(s, "curious") ? 1.5 : 1));
  const today = dayKey(now);
  if (s.notesDay !== today) {
    s.notesDay = today;
    s.notesToday = 0;
  }
  s.notesToday++;
  if (s.notesToday === 3) log(s, now, "\u0422\u0440\u0438 \u043D\u043E\u0432\u044B\u0435 \u0437\u0430\u043C\u0435\u0442\u043A\u0438 \u0437\u0430 \u0434\u0435\u043D\u044C \u2014 \u0432\u0434\u043E\u0445\u043D\u043E\u0432\u0435\u043D\u0438\u0435!");
  gain(s, "explore", 10, now);
}
function observe(s, env, snap, now) {
  s.env = { ...env };
  if (s.dead) return;
  const prev = s.snap;
  s.snap = { ...snap };
  if (!prev) return;
  gain(s, "link", Math.max(0, snap.links - prev.links) * 4, now);
  gain(s, "order", (Math.max(0, snap.organized - prev.organized) + Math.max(0, prev.rootNotes - snap.rootNotes)) * 4, now);
  gain(s, "explore", Math.max(0, snap.tags - prev.tags) * 12, now);
}
var RW = 180;
var RH = 72;
function poseOf(s, now, ms) {
  const lvl = (id) => ms.find((m) => m.id === id)?.level ?? 0;
  if (s.dead) return "dead";
  if (s.hibernating) return "hibernate";
  if (s.asleep) return "sleep";
  if (s.lastWords > 0 && now - s.lastWords < 4e3) return "write";
  if (lvl("anxiety") >= 2 || lvl("coffee") >= 3) return "panic";
  if (lvl("nausea") >= 3 || lvl("health") >= 2) return "sick";
  if (lvl("unhappy") >= 2) return "sad";
  if (lvl("hunger") >= 3) return "hungry";
  if (lvl("fatigue") >= 3) return "tired";
  if (ms.some((m) => m.good && m.id !== "sleep")) return "happy";
  return "idle";
}
var POSE_TEXT = {
  dead: "\u041F\u043E\u043A\u043E\u0438\u0442\u0441\u044F \u0441 \u043C\u0438\u0440\u043E\u043C",
  hibernate: "\u0412 \u0441\u043F\u044F\u0447\u043A\u0435 \u2014 \u043D\u0430\u043F\u0438\u0448\u0438\u0442\u0435 \u0445\u043E\u0442\u044C \u0441\u0442\u0440\u043E\u0447\u043A\u0443, \u0447\u0442\u043E\u0431\u044B \u0440\u0430\u0437\u0431\u0443\u0434\u0438\u0442\u044C",
  sleep: "\u0421\u043F\u0438\u0442",
  write: "\u041F\u0438\u0448\u0435\u0442 \u0432\u043C\u0435\u0441\u0442\u0435 \u0441 \u0432\u0430\u043C\u0438\u2026",
  panic: "\u041C\u0435\u0447\u0435\u0442\u0441\u044F \u043F\u043E \u043A\u043E\u043C\u043D\u0430\u0442\u0435, \u0441\u0445\u0432\u0430\u0442\u0438\u0432\u0448\u0438\u0441\u044C \u0437\u0430 \u0433\u043E\u043B\u043E\u0432\u0443",
  sick: "\u0421\u0438\u0434\u0438\u0442, \u0441\u043E\u0433\u043D\u0443\u0432\u0448\u0438\u0441\u044C: \u0435\u043C\u0443 \u043F\u043B\u043E\u0445\u043E",
  sad: "\u0423\u0440\u043E\u043D\u0438\u043B \u0433\u043E\u043B\u043E\u0432\u0443 \u043D\u0430 \u0441\u0442\u043E\u043B",
  happy: "\u0421\u0442\u043E\u0438\u0442 \u0438 \u0440\u0430\u0434\u043E\u0441\u0442\u043D\u043E \u043C\u0430\u0448\u0435\u0442 \u0440\u0443\u043A\u0430\u043C\u0438",
  tired: "\u041A\u043B\u044E\u0451\u0442 \u043D\u043E\u0441\u043E\u043C \u0437\u0430 \u0441\u0442\u043E\u043B\u043E\u043C",
  hungry: "\u0414\u0435\u0440\u0436\u0438\u0442\u0441\u044F \u0437\u0430 \u0436\u0438\u0432\u043E\u0442: \u0433\u043E\u043B\u043E\u0434\u0435\u043D",
  idle: "\u0421\u0438\u0434\u0438\u0442 \u0437\u0430 \u0441\u0442\u043E\u043B\u043E\u043C, \u0436\u0434\u0451\u0442 \u0441\u043B\u043E\u0432"
};
function thoughtOf(ms, pose) {
  if (pose === "write" || pose === "dead") return "";
  if (pose === "sleep" || pose === "hibernate") return pose === "hibernate" ? "Zzz\u2026 \u0440\u0430\u0437\u0431\u0443\u0434\u0438 \u043C\u0435\u043D\u044F \u0441\u043B\u043E\u0432\u0430\u043C\u0438" : "Zzz\u2026";
  const THOUGHTS = {
    anxiety: "\u0421\u0435\u0440\u0438\u044F \u0441\u0433\u043E\u0440\u0438\u0442! \u041F\u0438\u0448\u0438 \u0441\u043A\u043E\u0440\u0435\u0435!",
    coffee: "\u041A\u043E\u0444\u0435\u2026 \u0442\u043E \u0435\u0441\u0442\u044C \u0441\u0442\u0440\u043E\u0447\u043A\u0443!",
    hunger: "\u0415\u0441\u0442\u044C \u0445\u043E\u0447\u0435\u0442\u0441\u044F\u2026 \u043D\u0430\u043F\u0438\u0448\u0438 \u0447\u0442\u043E-\u043D\u0438\u0431\u0443\u0434\u044C",
    health: "\u041C\u043D\u0435 \u0441\u043E\u0432\u0441\u0435\u043C \u043F\u043B\u043E\u0445\u043E\u2026",
    unhappy: "\u041C\u043D\u0435 \u0433\u0440\u0443\u0441\u0442\u043D\u043E\u2026",
    nausea: "\u0422\u043E\u0448\u043D\u0438\u0442 \u043E\u0442 \u0441\u0441\u044B\u043B\u043E\u043A \u0432 \u043D\u0438\u043A\u0443\u0434\u0430",
    fatigue: "\u0413\u043B\u0430\u0437\u0430 \u0441\u043B\u0438\u043F\u0430\u044E\u0442\u0441\u044F\u2026",
    boredom: "\u0421\u043A\u0443\u0447\u043D\u043E\u2026 \u0445\u043E\u0447\u0443 \u043D\u043E\u0432\u0443\u044E \u0437\u0430\u043C\u0435\u0442\u043A\u0443",
    grime: "\u041D\u0443 \u0438 \u0431\u0430\u0440\u0434\u0430\u043A \u0432 \u043A\u043E\u0440\u043D\u0435\u2026",
    stress: "\u0421\u0442\u043E\u043B\u044C\u043A\u043E \u0437\u0430\u0434\u0430\u0447 \u0432\u0438\u0441\u0438\u0442\u2026",
    lonely: "\u0417\u0430\u043C\u0435\u0442\u043A\u0430\u043C \u043E\u0434\u0438\u043D\u043E\u043A\u043E \u0431\u0435\u0437 \u0441\u0441\u044B\u043B\u043E\u043A",
    stiff: "\u0421\u043F\u0438\u043D\u0430 \u0437\u0430\u0442\u0435\u043A\u043B\u0430\u2026 \u043F\u043E\u0440\u0430 \u0440\u0430\u0437\u043C\u044F\u0442\u044C\u0441\u044F",
    fit: "\u041F\u043E\u0441\u043B\u0435 \u0442\u0440\u0435\u043D\u0438\u0440\u043E\u0432\u043A\u0438 \u0445\u043E\u0442\u044C \u0433\u043E\u0440\u044B \u0441\u0432\u043E\u0440\u0430\u0447\u0438\u0432\u0430\u0439!",
    inspired: "\u0412\u0434\u043E\u0445\u043D\u043E\u0432\u0435\u043D\u0438\u0435 \u043F\u0440\u0451\u0442!",
    stuffed: "\u041E\u0445, \u043D\u0430\u0435\u043B\u0441\u044F \u0441\u043B\u043E\u0432!",
    content: "\u0425\u043E\u0440\u043E\u0448\u043E-\u0442\u043E \u043A\u0430\u043A!"
  };
  const bad = ms.filter((m) => !m.good);
  const top = bad.length ? bad[0] : ms.find((m) => m.id !== "sleep");
  return top ? THOUGHTS[top.id] ?? "" : "";
}
var INK = { person: 1, far: 0.8, wood: 0.62, dark: 0.72, soft: 0.42, faint: 0.22, glass: 0.04 };
var add = (p, dx, dy) => [p[0] + dx, p[1] + dy];
var mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
function drawBody(r, b) {
  const shoulder = mix(b.neck, b.hip, 0.12);
  r.line([add(b.hip, -1, 0), b.kneeF, b.ankleF], 1.9, INK.far);
  r.capsule(b.ankleF, b.toeF, 1.3, INK.far);
  r.line([shoulder, b.elbowF, b.handF], 1.4, INK.far);
  r.disk(b.handF[0], b.handF[1], 1.6, INK.far);
  r.capsule(b.hip, mix(b.hip, b.neck, 0.55), 4, INK.person);
  r.capsule(mix(b.hip, b.neck, 0.45), shoulder, 3.6, INK.person);
  r.capsule(shoulder, b.neck, 1.6, INK.person);
  r.disk(b.head[0], b.head[1], 5, INK.person);
  r.line([add(b.hip, 1, 0), b.kneeN, b.ankleN], 2, INK.person);
  r.capsule(b.ankleN, b.toeN, 1.4, INK.person);
  r.line([shoulder, b.elbowN, b.handN], 1.5, INK.person);
  r.disk(b.handN[0], b.handN[1], 1.7, INK.person);
}
function sitting(t, pose) {
  const hip = [89, 73];
  let neck = [91, 51];
  let head = [93.5, 44.5];
  let elbowN = [98, 63];
  let handN = [110, 68];
  let elbowF = [97, 62];
  let handF = [106, 67.5];
  if (pose === "write") {
    head = [95, 46];
    const k = [0, 1, 2, 3, 2, 1][t % 6] / 3;
    handN = [112 + k * 10, 67.5 - t % 2 * 0.6];
    elbowN = [100 + k * 5, 63.5];
  } else if (pose === "sad") {
    neck = [99, 58];
    head = [105.5, 62.5];
    elbowN = [104, 67];
    handN = [114, 67.5];
    elbowF = [103, 66.5];
    handF = [112, 67];
  } else if (pose === "hungry") {
    elbowN = [96, 64];
    handN = [95, 66.5];
    head = t % 10 < 5 ? [93.5, 44.5] : [94.5, 45.5];
  } else if (pose === "tired") {
    const nod = t % 8 < 3;
    head = nod ? [96, 48.5] : [93.5, 44.5];
    neck = nod ? [92.5, 52.5] : neck;
  } else if (pose === "sick") {
    neck = [95, 54];
    head = [99.5, 48.5];
    elbowN = [100, 60];
    handN = [102.5, 50.5];
    elbowF = [95, 63];
    handF = [94, 66.5];
  } else {
    if (t % 20 >= 16) head = [92, 44.5];
  }
  return {
    head,
    neck,
    hip,
    elbowN,
    handN,
    elbowF,
    handF,
    kneeN: [104, 74.5],
    ankleN: [105, 94],
    toeN: [111, 95],
    kneeF: [103, 74],
    ankleF: [102, 94],
    toeF: [108, 95]
  };
}
function standing(x, w) {
  const swing = Math.sin(w) * 5;
  return {
    head: [x + 1, 41.5],
    neck: [x, 49],
    hip: [x, 71],
    elbowN: [x + 3, 61],
    handN: [x + 4, 70],
    elbowF: [x - 2, 61],
    handF: [x - 3, 70],
    // Feet a little apart even when still, so both legs show.
    kneeN: [x + 2.5 + swing / 2, 83],
    ankleN: [x + 4 + swing, 94.5],
    toeN: [x + swing + 9, 95.5],
    kneeF: [x - 2.5 - swing / 2, 83],
    ankleF: [x - 4 - swing, 94.5],
    toeF: [x - swing + 1, 95.5]
  };
}
function roomFrame(s, now, tick, w) {
  const r = new Raster(RW, RH);
  const ms = moodles(s, now, w);
  const pose = poseOf(s, now, ms);
  if (pose === "dead") return graveScene(r, s, tick);
  const lvl = (id) => ms.find((m) => m.id === id)?.level ?? 0;
  const date = new Date(now);
  const hour = date.getHours();
  const night = hour < 7 || hour >= 21;
  const inBed = pose === "sleep" || pose === "hibernate";
  const H3 = r.height;
  r.frame(0, 0, RW, H3, 0.7, INK.soft);
  r.rect(0.7, 96, RW - 0.7, H3 - 0.7, 0.07);
  r.rect(0.7, 95, RW - 0.7, 97, INK.soft);
  for (const y of [104, 112]) r.rect(0.7, y, RW - 0.7, y + 0.5, INK.faint);
  r.rect(12, 12, 52, 50, INK.glass);
  r.clip([14, 14, 50, 48]);
  if (night) {
    for (let i = 0; i < 26; i++) {
      const sx = 14 + noise(i, 1, 9) * 36;
      const sy = 14 + noise(i, 2, 9) * 34;
      if (noise(i, Math.floor(tick / 3), 4) > 0.3) r.disk(sx, sy, 0.45, 0.75);
    }
    r.disk(23, 22, 4.5, 0.95);
    r.disk(25.2, 20.8, 4.1, INK.glass);
  } else {
    r.disk(42, 22, 4, 0.95);
    for (let k = 0; k < 8; k++) {
      const a = k / 8 * Math.PI * 2 + tick * 0.05;
      r.capsule([42 + Math.cos(a) * 6, 22 + Math.sin(a) * 6], [42 + Math.cos(a) * 8, 22 + Math.sin(a) * 8], 0.35, 0.8);
    }
    const cx = 10 + tick * 0.4 % 50;
    for (const [dx, dy, rr] of [[0, 0, 3], [3.5, -1.5, 3.5], [7, 0, 3], [3.5, 1, 3]]) r.disk(cx + dx, 38 + dy, rr, 0.5);
  }
  r.clip(null);
  r.frame(12, 12, 52, 50, 2, INK.wood);
  r.rect(31, 12, 33, 50, INK.wood);
  r.rect(12, 30, 52, 32, INK.wood);
  r.rect(10, 50, 54, 52.5, INK.dark);
  r.frame(60, 10, 100, 25, 1.2, INK.wood);
  const hh = String(hour).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  const clock = `${hh}${tick % 2 ? ":" : " "}${mm}`;
  r.text(clock, 80 - Raster.textWidth(clock, 1.8) / 2, 13, 1.8, 0.9);
  r.rect(106, 10, 128, 36, 0.12);
  r.frame(106, 10, 128, 36, 1, INK.wood);
  r.rect(106, 10, 128, 16, INK.soft);
  for (const x of [110, 117, 124]) r.capsule([x, 8], [x, 12], 0.6, INK.dark);
  const day = String(Math.min(999, daysAlive(s, now)));
  r.text(day, 117 - Raster.textWidth(day, 1.6) / 2, 20, 1.6, 0.9);
  r.frame(136, 8, 175, 64, 1.5, INK.wood);
  const shelves = [26, 45, 64];
  for (const y of shelves.slice(0, 2)) r.rect(136, y - 0.8, 175, y + 0.8, INK.wood);
  const books = Math.min(42, Math.round(42 * Math.log1p(s.env.notes) / Math.log1p(3e3)));
  let placed = 0;
  for (let sh = 2; sh >= 0 && placed < books; sh--) {
    const floor = shelves[sh] - (sh === 2 ? 1.5 : 0.8);
    let x = 138;
    while (x < 172 && placed < books) {
      const bw = 2 + noise(placed, 5, 5) * 1.6;
      const bh = 10 + noise(placed, 6, 6) * 6;
      if (x + bw > 173) break;
      const lean = placed % 9 === 8;
      if (lean) r.poly([[x, floor], [x + bw, floor], [x + bw + 3, floor - bh + 1], [x + 3 - 0.2, floor - bh + 1]], 0.55);
      else r.rect(x, floor - bh, x + bw, floor, [0.48, 0.66, 0.56][placed % 3]);
      x += bw + (lean ? 3.4 : 0.45);
      placed++;
    }
  }
  const quiet = now - Math.max(s.lastWords, s.born) > 2 * 24 * HOUR;
  if (quiet || pose === "hibernate") {
    for (const [ox, dir] of [[1, 1], [RW - 1, -1]]) {
      const spokes = [[ox + dir * 16, 1], [ox + dir * 13, 8], [ox + dir * 7, 13], [ox + dir * 1, 16]];
      for (const p of spokes) r.capsule([ox, 1], p, 0.2, INK.soft);
      for (const f of [0.4, 0.75]) r.line(spokes.map((p) => mix([ox, 1], p, f)), 0.18, INK.soft);
    }
    const sy = 14 + (tick % 8 < 4 ? 0 : 2);
    r.capsule([RW - 10, 1], [RW - 10, sy], 0.15, INK.soft);
    r.disk(RW - 10, sy + 1, 1.1, 0.9);
  }
  r.rect(4, 60, 8, 96, INK.wood);
  r.disk(6, 60, 2, INK.wood);
  r.rect(58, 74, 62, 96, INK.wood);
  r.rect(4, 84, 62, 88, INK.wood);
  r.rect(8, 78, 58, 84, INK.soft);
  r.ellipse(16, 76.5, 7, 2.8, 0.55);
  r.ellipse(122, 103, 42, 4.5, INK.soft);
  r.ellipse(122, 103, 38, 3.2, INK.faint);
  r.rect(156, 81, 174, 83, INK.dark);
  r.poly([[157, 83], [173, 83], [171, 96], [159, 96]], INK.soft);
  for (const x of [161, 165, 169]) r.capsule([x, 85], [x - 0.5, 94], 0.3, INK.wood);
  const balls = Math.min(18, Math.ceil(s.env.rootNotes / 2));
  const SPOTS = [[160, 79], [165, 78.5], [170, 79], [162.5, 76], [167.5, 75.5], [152, 94], [176, 94], [148, 95], [164, 72.5], [155, 99.5], [143, 98.5], [170, 100], [150, 101], [138, 96], [176, 101], [158, 104], [132, 99], [166, 106]];
  for (let i = 0; i < balls; i++) {
    const [bx, by] = SPOTS[i];
    r.disk(bx, by, 2.2, 0.82);
    r.capsule([bx - 1, by - 0.5], [bx + 0.8, by + 0.6], 0.25, 0.35);
  }
  if (lvl("grime") >= 3) for (let k = 0; k < 4; k++) r.disk(152 + noise(k, tick, 1) * 26, 66 + noise(k, tick, 2) * 14, 0.5, 0.95);
  if (night && !inBed) r.poly([[129, 57], [140, 54], [154, 69], [114, 69]], 0.16);
  r.rect(100, 69, 152, 72, INK.dark);
  r.rect(102, 72, 105, 96, INK.wood);
  r.rect(147, 72, 150, 96, INK.wood);
  r.frame(126, 72, 146, 81, 1, INK.wood);
  r.disk(136, 76.5, 0.9, INK.dark);
  const prog = w.goal > 0 ? Math.min(1, w.today / w.goal) : w.today > 0 ? 1 : 0;
  const stack = 0.6 + prog * 6;
  for (let k = 0; k < Math.ceil(stack / 0.9); k++) {
    const y1 = 69 - k * 0.9;
    r.rect(113 + k % 2 * 0.6, Math.max(69 - stack, y1 - 0.9), 127 + k % 2 * 0.6, y1, k % 2 ? 0.78 : 0.9);
  }
  r.ellipse(146, 68.3, 4, 1.1, INK.dark);
  r.line([[146, 68], [142, 58], [135, 53]], 0.6, INK.dark);
  r.poly([[128, 50], [137, 47.5], [140.5, 54], [130, 57.5]], 0.88);
  r.rect(80, 54, 83, 79, INK.wood);
  r.rect(80, 76, 98, 79, INK.wood);
  r.rect(81, 79, 83, 96, INK.wood);
  r.rect(95, 79, 97, 96, INK.wood);
  if (inBed) {
    const b = {
      head: [15, 72.5],
      neck: [21, 74.5],
      hip: [38, 76.5],
      elbowN: [28, 77],
      handN: [34, 77],
      elbowF: [27, 76.5],
      handF: [33, 76.5],
      kneeN: [47, 76],
      ankleN: [55, 77],
      toeN: [56.5, 74],
      kneeF: [47, 77],
      ankleF: [55, 78],
      toeF: [56.5, 75]
    };
    drawBody(r, b);
    const breath = tick % 4 < 2 ? 0 : 0.6;
    r.poly([[22, 84], [22, 76], [30, 72.5 - breath], [44, 73], [56, 72.5], [58, 76], [58, 84]], 0.5);
    r.capsule([22, 76], [30, 72.5 - breath], 0.4, 0.7);
    r.line([[30, 72.5 - breath], [44, 73], [56, 72.5]], 0.4, 0.7);
    for (let k = 0; k < 3; k++) {
      const ph = (tick + k * 4) % 12;
      const px = pose === "hibernate" ? 1.4 : 0.9 + k * 0.25;
      if (ph < 10) r.text("Z", 20 + ph * 1.6 + k * 2, 62 - ph * 2.2, px, 0.9);
    }
  } else if (pose === "happy") {
    const b = standing(66, 0);
    const up = tick % 4 < 2;
    const hop = tick % 4 === 1 ? -1.5 : 0;
    const lift = (p) => add(p, 0, hop);
    drawBody(r, {
      ...b,
      head: lift(b.head),
      neck: lift(b.neck),
      hip: lift(b.hip),
      elbowN: lift([72, 44]),
      handN: lift(up ? [75, 34] : [77, 37]),
      elbowF: lift([60, 44]),
      handF: lift(up ? [57, 34] : [55, 37]),
      kneeN: lift(b.kneeN),
      kneeF: lift(b.kneeF)
    });
  } else if (pose === "panic") {
    const ping = Math.abs(tick * 2 % 24 - 12) / 12;
    const x = 54 + ping * 18;
    const b = standing(x, tick * 1.2);
    drawBody(r, { ...b, elbowN: [x + 10, 38], handN: [x + 6.8, 42], elbowF: [x - 9, 38], handF: [x - 5, 42] });
    if (tick % 2) {
      r.capsule([x + 1, 27], [x + 1, 31], 0.6, 1);
      r.disk(x + 1, 33.2, 0.6, 1);
      r.disk(x + 8, 36, 0.6, 0.8);
      r.disk(x - 7, 39, 0.6, 0.8);
    }
  } else {
    drawBody(r, sitting(tick, pose));
    if (pose === "write") {
      const hand = sitting(tick, pose).handN;
      r.capsule(hand, add(hand, 3, -3), 0.35, 1);
      if (tick % 2) r.disk(hand[0] + 4 + tick % 3, 64 - tick % 3, 0.4, 0.9);
    }
    if (pose === "sick") {
      for (let k = 0; k < 3; k++) {
        const y = 40 - (tick + k * 3) % 9 * 1.4;
        r.line([[106 + k * 2, y], [107.5 + k * 2, y - 1.5], [106 + k * 2, y - 3]], 0.3, 0.6);
      }
    }
    if (pose === "tired" && tick % 8 >= 3) r.text("Z", 101, 34 - tick % 8, 0.8, 0.8);
  }
  return r.toString();
}
function graveScene(r, s, t) {
  const H3 = r.height;
  for (let i = 0; i < 70; i++) if (noise(i, Math.floor(t / 3), 2) > 0.35) r.disk(noise(i, 1, 1) * RW, noise(i, 2, 1) * 60, 0.45, 0.7);
  r.disk(150, 20, 7, 0.95);
  r.disk(153.5, 18, 6.5, 0);
  r.rect(0, 90, RW, H3, 0.14);
  for (let x = 1; x < RW; x += 1.7) {
    const hgt = 2 + noise(Math.round(x * 3), 4, 4) * 3.5;
    const sway = Math.sin(t * 0.4 + x) * 0.6;
    r.capsule([x, 90.5], [x + sway, 90.5 - hgt], 0.25, 0.55);
  }
  r.ellipse(90, 93, 30, 5, INK.soft);
  r.rect(70, 42, 110, 91, INK.wood);
  r.disk(90, 42, 20, INK.wood);
  r.frame(73, 45, 107, 88, 0.6, INK.dark);
  r.text("RIP", 90 - Raster.textWidth("RIP", 3) / 2, 34, 3, 0.1);
  const days = String(Math.min(9999, daysAlive(s, s.dead.at)));
  r.text(days, 90 - Raster.textWidth(days, 2.2) / 2, 60, 2.2, 0.1);
  for (const [fx, fy] of [[64, 92], [116, 92], [122, 94]]) {
    r.capsule([fx, fy], [fx, fy - 6], 0.3, 0.6);
    r.disk(fx, fy - 7, 1.5, 0.9);
  }
  return r.toString();
}

// src/survivor-view.ts
var SAVE_EVERY = 15 * 6e4;
var ICONS = {
  hunger: "utensils",
  fatigue: "bed",
  boredom: "meh",
  unhappy: "frown",
  health: "heart-pulse",
  grime: "trash-2",
  nausea: "pill",
  stress: "list-todo",
  lonely: "user-x",
  anxiety: "alarm-clock",
  coffee: "coffee",
  stuffed: "cookie",
  inspired: "sparkles",
  sleep: "moon",
  content: "smile",
  stiff: "armchair",
  fit: "dumbbell"
};
var fmt2 = (n) => Math.round(n).toLocaleString("ru-RU");
var SurvivorManager = class {
  constructor(plugin) {
    this.plugin = plugin;
    this.state = null;
    /** The creation form survives terminal re-renders. */
    this.draft = { name: "", traits: [], hardcore: false };
    this.panels = /* @__PURE__ */ new Set();
    this.tick = 0;
    this.lastSave = 0;
    this.saveTimer = null;
    this.lastCreate = 0;
  }
  load(raw) {
    this.state = loadSurvivor(raw);
  }
  toJSON() {
    return this.state ?? void 0;
  }
  get animated() {
    return this.plugin.settings.animations && !this.plugin.motionReduced();
  }
  start() {
    const p = this.plugin;
    this.change((s) => advance(s, Date.now()));
    p.registerInterval(window.setInterval(() => this.minute(), 6e4));
    p.registerInterval(window.setInterval(() => this.frame(), 500));
    p.app.workspace.onLayoutReady(() => {
      p.registerEvent(
        p.app.vault.on("create", (f) => {
          if (!(f instanceof import_obsidian8.TFile) || f.extension !== "md") return;
          if (p.sync.isSyncWrite(f.path)) return;
          const now = Date.now();
          const burst = now - this.lastCreate < 3e3;
          this.lastCreate = now;
          if (!burst) this.change((s) => noteCreated(s, now), true, true);
        })
      );
    });
  }
  writeInfo() {
    const p = this.plugin;
    const today = todayKey();
    const w = {
      today: p.wordStats[today]?.added ?? 0,
      goal: p.settings.dailyGoal,
      streak: computeStreak(p.wordStats, today, p.settings.dailyGoal)
    };
    if (p.workouts.enabled && p.workouts.ready) {
      const st = p.workouts.stats();
      if (st.days > 0) {
        w.trainIdle = st.idle;
        w.trainStreak = st.streak;
      }
    }
    return w;
  }
  /** Workouts changed: moodles depend on them. */
  trainingChanged() {
    this.refresh();
  }
  /** Applies a change, announces death/hibernation, saves soon, refreshes the panels. */
  change(fn, save = true, real = false) {
    const s = this.state;
    if (!s) return;
    if (real) this.plugin.sync.touchSurvivor();
    const dead = !!s.dead;
    const hib = s.hibernating;
    fn(s);
    if (!dead && s.dead) new import_obsidian8.Notice(`\u{1F480} ${s.name} \u0443\u043C\u0435\u0440 \u043E\u0442 ${s.dead.cause}. \u0422\u0435\u0440\u043C\u0438\u043D\u0430\u043B \u2192 \u0416\u0418\u041B\u0415\u0426.`, 1e4);
    else if (!hib && s.hibernating) new import_obsidian8.Notice(`\u{1F4A4} ${s.name} \u0432\u043F\u0430\u043B \u0432 \u0441\u043F\u044F\u0447\u043A\u0443 \u043E\u0442 \u0433\u043E\u043B\u043E\u0434\u0430 \u0438 \u0442\u043E\u0441\u043A\u0438. \u041D\u0430\u043F\u0438\u0448\u0438\u0442\u0435 \u0445\u043E\u0442\u044C \u0441\u0442\u0440\u043E\u0447\u043A\u0443!`, 1e4);
    else if (hib && !s.hibernating) new import_obsidian8.Notice(`\u2600 ${s.name} \u043F\u0440\u043E\u0441\u043D\u0443\u043B\u0441\u044F!`);
    if (save) this.saveSoon();
    this.refresh();
  }
  onWords(delta) {
    if (delta > 0) this.change((s) => eat(s, delta, this.plugin.settings.dailyGoal, Date.now()), true, true);
  }
  onGoal() {
    this.change((s) => goalMet(s, Date.now()), true, true);
  }
  /** The other device has a newer resident (or moved out there). */
  adopt(raw, at) {
    const next = raw === null ? null : loadSurvivor(raw);
    if (raw !== null && !next) return;
    if (next) advance(next, Date.now());
    this.state = next;
    this.plugin.sync.st.survivorAt = at;
    this.plugin.sync.saveSoon();
    this.saveSoon();
    this.refresh();
    this.plugin.profile.refresh();
  }
  /** Called with every fresh vault scan of the owner terminal. */
  observe(f) {
    this.change(
      (s) => observe(
        s,
        { rootNotes: f.rootNotes, unresolved: f.unresolved, tasksOpen: f.tasksOpen, orphans: f.orphans, notes: f.notes },
        { links: f.links, organized: f.organized, rootNotes: f.rootNotes, tags: f.tags },
        Date.now()
      ),
      false
    );
  }
  create() {
    const d = this.draft;
    if (pointsLeft(d.traits) < 0) return;
    this.state = createSurvivor(d.name, d.traits, d.hardcore, Date.now());
    this.plugin.sync.touchSurvivor();
    this.draft = { name: "", traits: [], hardcore: false };
    void this.save();
    this.plugin.profile.refresh();
  }
  /** Moves out (after death, or on request): back to the creation screen. */
  reset() {
    this.state = null;
    this.plugin.sync.touchSurvivor();
    void this.save();
    this.plugin.profile.refresh();
  }
  minute() {
    const due = Date.now() - this.lastSave > SAVE_EVERY;
    this.change((s) => advance(s, Date.now()), due);
  }
  frame() {
    for (const p of this.panels) if (!p.alive) this.panels.delete(p);
    if (!this.panels.size || document.hidden || !this.animated) return;
    this.tick++;
    this.panels.forEach((p) => p.step());
  }
  refresh() {
    for (const p of this.panels) if (!p.alive) this.panels.delete(p);
    this.panels.forEach((p) => p.refresh());
  }
  saveSoon() {
    if (this.saveTimer !== null) window.clearTimeout(this.saveTimer);
    this.saveTimer = window.setTimeout(() => {
      this.saveTimer = null;
      void this.save();
    }, 5e3);
  }
  async save() {
    this.lastSave = Date.now();
    await this.plugin.persist();
  }
};
var LifePanel = class {
  constructor(m, room, status, health, healthText, list, info, thought) {
    this.m = m;
    this.room = room;
    this.status = status;
    this.health = health;
    this.healthText = healthText;
    this.list = list;
    this.info = info;
    this.thought = thought;
    this.selected = "";
    m.panels.add(this);
    this.refresh();
  }
  get alive() {
    return this.room.isConnected;
  }
  step() {
    const s = this.m.state;
    if (!s) return;
    const now = Date.now();
    const w = this.m.writeInfo();
    const ms = moodles(s, now, w);
    const pose = poseOf(s, now, ms);
    this.room.textContent = roomFrame(s, now, this.m.animated ? this.m.tick : 0, w);
    this.status.setText(POSE_TEXT[pose]);
    const t = thoughtOf(ms, pose);
    this.thought.setText(t ? `\xAB${t}\xBB` : "");
    this.thought.toggleClass("is-empty", !t);
  }
  refresh() {
    const s = this.m.state;
    if (!s) return;
    this.step();
    const now = Date.now();
    const ms = moodles(s, now, this.m.writeInfo());
    const hp = Math.round(s.needs.health);
    this.health.style.width = `${hp}%`;
    this.health.parentElement?.toggleClass("is-low", hp < 35);
    this.healthText.setText(s.dead ? "\u2014" : `${hp}%`);
    this.list.empty();
    if (!ms.length) this.list.createDiv({ cls: "fh-term-note", text: s.dead ? "\u2014" : "\u041D\u0438\u0447\u0435\u0433\u043E \u043D\u0435 \u0431\u0435\u0441\u043F\u043E\u043A\u043E\u0438\u0442." });
    for (const md of ms) {
      const row = this.list.createDiv({ cls: `fh-life-moodle is-l${md.level} ${md.good ? "is-good" : "is-bad"}`, attr: { tabindex: "0" } });
      (0, import_obsidian8.setIcon)(row.createSpan({ cls: "fh-life-moodle-icon" }), ICONS[md.id] ?? "circle");
      row.createSpan({ cls: "fh-life-moodle-name", text: md.name });
      row.createSpan({ cls: "fh-life-moodle-lv", text: (md.good ? "\u25B2" : "\u25BC").repeat(md.level) });
      const pick = () => {
        this.selected = md.id;
        this.list.querySelectorAll(".fh-life-moodle").forEach((r) => r.toggleClass("is-selected", r === row));
        this.info.empty();
        this.info.createDiv({ cls: "fh-term-info-title", text: md.name.toUpperCase() });
        this.info.createDiv({ text: md.desc });
      };
      row.addEventListener("click", pick);
      row.addEventListener("mouseenter", pick);
      row.addEventListener("focus", pick);
      if (md.id === this.selected) pick();
    }
    if (!ms.some((md) => md.id === this.selected)) {
      this.info.empty();
      this.info.createDiv({ cls: "fh-term-note", text: ms.length ? "\u041D\u0430\u0432\u0435\u0434\u0438\u0442\u0435 \u043D\u0430 \u043C\u0443\u0434\u043B, \u0447\u0442\u043E\u0431\u044B \u0443\u0437\u043D\u0430\u0442\u044C, \u0447\u0442\u043E \u0441 \u043D\u0438\u043C \u0434\u0435\u043B\u0430\u0442\u044C." : "" });
    }
  }
};
function renderLife(body, m) {
  const s = m.state;
  if (!s) {
    renderCreate(body, m);
    return;
  }
  const now = Date.now();
  const wrap = body.createDiv({ cls: "fh-life" });
  const stage = wrap.createDiv({ cls: "fh-life-stage" });
  const thought = stage.createDiv({ cls: "fh-life-thought", attr: { "aria-live": "polite" } });
  const room = stage.createEl("pre", { cls: "fh-life-room", attr: { "aria-hidden": "true" } });
  const w = m.writeInfo();
  const legend = stage.createDiv({ cls: "fh-life-legend" });
  const item = (what, means) => {
    const li = legend.createSpan({ cls: "fh-life-legend-item" });
    li.createSpan({ cls: "fh-life-legend-what", text: what });
    li.createSpan({ text: ` \u2014 ${means}` });
  };
  item("\u043A\u043D\u0438\u0433\u0438 \u043D\u0430 \u043F\u043E\u043B\u043A\u0435", `\u0437\u0430\u043C\u0435\u0442\u043A\u0438 \u0432 \u0445\u0440\u0430\u043D\u0438\u043B\u0438\u0449\u0435 (${fmt2(s.env.notes)})`);
  item("\u043A\u043E\u043C\u043A\u0438 \u0431\u0443\u043C\u0430\u0433\u0438 \u0443 \u043C\u0443\u0441\u043E\u0440\u043A\u0438", `\u0437\u0430\u043C\u0435\u0442\u043A\u0438 \u0432 \u043A\u043E\u0440\u043D\u0435, \u043D\u0435 \u0440\u0430\u0437\u043B\u043E\u0436\u0435\u043D\u044B (${fmt2(s.env.rootNotes)})`);
  item("\u0441\u0442\u043E\u043F\u043A\u0430 \u043B\u0438\u0441\u0442\u043E\u0432 \u043D\u0430 \u0441\u0442\u043E\u043B\u0435", w.goal > 0 ? `\u0440\u0430\u0441\u0442\u0451\u0442 \u0441\u043E \u0441\u043B\u043E\u0432\u0430\u043C\u0438 \u0437\u0430 \u0441\u0435\u0433\u043E\u0434\u043D\u044F (${fmt2(w.today)} \u0438\u0437 ${fmt2(w.goal)})` : `\u0440\u0430\u0441\u0442\u0451\u0442 \u0441\u043E \u0441\u043B\u043E\u0432\u0430\u043C\u0438 \u0437\u0430 \u0441\u0435\u0433\u043E\u0434\u043D\u044F (${fmt2(w.today)})`);
  item("\u0447\u0430\u0441\u044B", "\u043D\u0430\u0441\u0442\u043E\u044F\u0449\u0435\u0435 \u0432\u0440\u0435\u043C\u044F");
  item("\u043A\u0430\u043B\u0435\u043D\u0434\u0430\u0440\u044C", "\u0441\u043A\u043E\u043B\u044C\u043A\u043E \u0434\u043D\u0435\u0439 \u0436\u0438\u0432\u0451\u0442");
  item("\u043F\u0430\u0443\u0442\u0438\u043D\u0430", "\u0434\u0432\u0430 \u0434\u043D\u044F \u0431\u0435\u0437 \u0437\u0430\u043F\u0438\u0441\u0435\u0439");
  const main = wrap.createDiv({ cls: "fh-life-main" });
  const head = main.createDiv({ cls: "fh-life-head" });
  head.createSpan({ cls: "fh-life-name", text: s.name.toUpperCase() });
  const status = head.createSpan({ cls: "fh-life-status" });
  const days = daysAlive(s, now);
  main.createDiv({
    cls: "fh-life-meta",
    text: `\u0414\u0415\u041D\u042C ${days} \xB7 \u0421\u042A\u0415\u0414\u0415\u041D\u041E ${fmt2(s.eaten)} ${pluralRu(Math.round(s.eaten), ["\u0421\u041B\u041E\u0412\u041E", "\u0421\u041B\u041E\u0412\u0410", "\u0421\u041B\u041E\u0412"])} \xB7 ${s.hardcore ? "\u0425\u0410\u0420\u0414\u041A\u041E\u0420" : "\u041E\u0411\u042B\u0427\u041D\u042B\u0419"}`
  });
  const hpRow = main.createDiv({ cls: "fh-term-meter fh-life-hp", attr: { "aria-label": "\u0417\u0434\u043E\u0440\u043E\u0432\u044C\u0435: \u0442\u0430\u0435\u0442 \u043E\u0442 \u0441\u0438\u043B\u044C\u043D\u043E\u0433\u043E \u0433\u043E\u043B\u043E\u0434\u0430 \u0438 \u0434\u0435\u043F\u0440\u0435\u0441\u0441\u0438\u0438" } });
  hpRow.createSpan({ cls: "fh-term-meter-label", text: "\u0417\u0414\u0420" });
  const hpFill = hpRow.createDiv({ cls: "fh-term-meter-bar" }).createDiv({ cls: "fh-term-meter-fill" });
  const hpText = hpRow.createSpan({ cls: "fh-term-meter-text" });
  const side = wrap.createDiv({ cls: "fh-life-side" });
  side.createDiv({ cls: "fh-term-h", text: "\u0421\u041E\u0421\u0422\u041E\u042F\u041D\u0418\u0415" });
  const list = side.createDiv({ cls: "fh-life-moodles" });
  const info = side.createDiv({ cls: "fh-term-info fh-life-info" });
  new LifePanel(m, room, status, hpFill, hpText, list, info, thought);
  if (s.dead) {
    const box = wrap.createDiv({ cls: "fh-life-dead" });
    box.createDiv({ text: `${s.name} \u043F\u0440\u043E\u0436\u0438\u043B ${days} ${pluralRu(days, ["\u0434\u0435\u043D\u044C", "\u0434\u043D\u044F", "\u0434\u043D\u0435\u0439"])} \u0438 \u0441\u044A\u0435\u043B ${fmt2(s.eaten)} ${pluralRu(Math.round(s.eaten), ["\u0441\u043B\u043E\u0432\u043E", "\u0441\u043B\u043E\u0432\u0430", "\u0441\u043B\u043E\u0432"])}.` });
    const again = box.createEl("button", { cls: "fh-term-action", text: "\u25B6 \u041D\u041E\u0412\u042B\u0419 \u0416\u0418\u041B\u0415\u0426" });
    again.addEventListener("click", () => m.reset());
  }
  const bottom = wrap.createDiv({ cls: "fh-life-bottom" });
  const traits = bottom.createDiv({ cls: "fh-life-block" });
  traits.createDiv({ cls: "fh-term-h", text: "\u0427\u0415\u0420\u0422\u042B" });
  const chips = traits.createDiv({ cls: "fh-life-traits" });
  if (!s.traits.length) chips.createDiv({ cls: "fh-term-note", text: "\u0411\u0435\u0437 \u043E\u0441\u043E\u0431\u0435\u043D\u043D\u043E\u0441\u0442\u0435\u0439." });
  for (const id of s.traits) {
    const t = traitDef(id);
    if (t) chips.createSpan({ cls: `fh-life-trait ${t.cost > 0 ? "is-good" : "is-bad"}`, text: t.name, attr: { "aria-label": t.desc } });
  }
  const skills = bottom.createDiv({ cls: "fh-life-block" });
  skills.createDiv({ cls: "fh-term-h", text: "\u041D\u0410\u0412\u042B\u041A\u0418" });
  for (const k of SKILLS) {
    const xp = s.xp[k.id];
    const lvl = skillLevel(xp);
    const row = skills.createDiv({ cls: "fh-life-skill", attr: { "aria-label": `${k.how}. \u041F\u0435\u0440\u043A: ${k.perk}` } });
    row.createSpan({ cls: "fh-life-skill-name", text: k.name });
    const pips = row.createSpan({ cls: "fh-term-pips" });
    for (let i = 1; i <= MAX_SKILL; i++) {
      const pip = pips.createSpan({ cls: i <= lvl ? "fh-term-pip is-on" : "fh-term-pip" });
      if (i === lvl + 1) pip.style.setProperty("--fill", `${Math.round(skillProgress(xp) * 100)}%`), pip.addClass("is-next");
    }
    row.createSpan({ cls: "fh-life-skill-lv", text: String(lvl) });
  }
  const journal = bottom.createDiv({ cls: "fh-life-block fh-life-journal" });
  journal.createDiv({ cls: "fh-term-h", text: "\u0416\u0423\u0420\u041D\u0410\u041B" });
  for (const e of s.journal.slice(0, 8)) {
    const row = journal.createDiv({ cls: "fh-life-entry" });
    row.createSpan({ cls: "fh-life-entry-t", text: `\u0414${daysAlive({ ...s, dead: void 0 }, e.t)} ${window.moment(e.t).format("HH:mm")}` });
    row.createSpan({ text: e.text });
  }
  if (!s.dead) {
    const out = journal.createEl("button", { cls: "fh-life-leave", text: "\u0432\u044B\u0441\u0435\u043B\u0438\u0442\u044C \u0438 \u043D\u0430\u0447\u0430\u0442\u044C \u0437\u0430\u043D\u043E\u0432\u043E" });
    let armed = false;
    out.addEventListener("click", () => {
      if (!armed) {
        armed = true;
        out.setText(`\u0442\u043E\u0447\u043D\u043E? ${s.name} \u0438\u0441\u0447\u0435\u0437\u043D\u0435\u0442 \u043D\u0430\u0432\u0441\u0435\u0433\u0434\u0430 \u2014 \u043D\u0430\u0436\u043C\u0438\u0442\u0435 \u0435\u0449\u0451 \u0440\u0430\u0437`);
        window.setTimeout(() => {
          armed = false;
          if (out.isConnected) out.setText("\u0432\u044B\u0441\u0435\u043B\u0438\u0442\u044C \u0438 \u043D\u0430\u0447\u0430\u0442\u044C \u0437\u0430\u043D\u043E\u0432\u043E");
        }, 5e3);
        return;
      }
      m.reset();
    });
  }
}
var PREVIEW = ["  .--.  ", " ( o.o) ", " /|  |\\ ", "  |__|  ", "  /  \\  "].join("\n");
function renderCreate(body, m) {
  const box = body.createDiv({ cls: "fh-life-create" });
  const draw = () => {
    box.empty();
    const d = m.draft;
    const left = pointsLeft(d.traits);
    const top = box.createDiv({ cls: "fh-life-create-top" });
    top.createEl("pre", { cls: "fh-life-preview", text: PREVIEW });
    const intro = top.createDiv();
    intro.createDiv({ cls: "fh-term-h", text: "\u041D\u041E\u0412\u042B\u0419 \u0416\u0418\u041B\u0415\u0426 \u0425\u0420\u0410\u041D\u0418\u041B\u0418\u0429\u0410" });
    intro.createDiv({
      cls: "fh-term-note",
      text: "\u041F\u0438\u0441\u0430\u0440\u044C \u0436\u0438\u0432\u0451\u0442 \u043D\u0430 \u0432\u0430\u0448\u0438 \u0441\u043B\u043E\u0432\u0430: \u0433\u043E\u043B\u043E\u0434\u0430\u0435\u0442, \u0441\u043A\u0443\u0447\u0430\u0435\u0442, \u0433\u0440\u0443\u0441\u0442\u0438\u0442, \u0431\u043E\u043B\u0435\u0435\u0442 \u043E\u0442 \u0431\u0435\u0441\u043F\u043E\u0440\u044F\u0434\u043A\u0430 \u0432 \u0437\u0430\u043C\u0435\u0442\u043A\u0430\u0445 \u0438 \u0440\u0430\u0441\u0442\u0451\u0442, \u043A\u043E\u0433\u0434\u0430 \u0432\u044B \u043F\u0438\u0448\u0435\u0442\u0435. \u0412\u0440\u0435\u043C\u044F \u0438\u0434\u0451\u0442 \u0438 \u043F\u0440\u0438 \u0437\u0430\u043A\u0440\u044B\u0442\u043E\u043C Obsidian."
    });
    const nameRow = intro.createDiv({ cls: "fh-life-field" });
    nameRow.createSpan({ text: "\u0418\u041C\u042F: " });
    const input = nameRow.createEl("input", { cls: "fh-life-input", attr: { type: "text", maxlength: "24", placeholder: "\u041F\u0438\u0441\u0430\u0440\u044C" } });
    input.value = d.name;
    input.addEventListener("input", () => d.name = input.value);
    const diff = box.createDiv({ cls: "fh-life-field" });
    diff.createSpan({ text: "\u0421\u041B\u041E\u0416\u041D\u041E\u0421\u0422\u042C: " });
    for (const [hard, label, tip] of [
      [false, "\u041E\u0411\u042B\u0427\u041D\u0410\u042F", "\u0415\u0441\u043B\u0438 \u0434\u043E\u0432\u0435\u0441\u0442\u0438 \u0434\u043E \u043D\u0443\u043B\u044F \u0437\u0434\u043E\u0440\u043E\u0432\u044C\u044F \u2014 \u0441\u043F\u044F\u0447\u043A\u0430; \u043F\u0440\u043E\u0441\u043D\u0451\u0442\u0441\u044F \u043E\u0442 \u043F\u0435\u0440\u0432\u044B\u0445 \u0441\u043B\u043E\u0432."],
      [true, "\u0425\u0410\u0420\u0414\u041A\u041E\u0420", "\u0417\u0434\u043E\u0440\u043E\u0432\u044C\u0435 \u043D\u0430 \u043D\u0443\u043B\u0435 \u2014 \u0441\u043C\u0435\u0440\u0442\u044C. \u041E\u0441\u0442\u0430\u043D\u0435\u0442\u0441\u044F \u043D\u0430\u0434\u0433\u0440\u043E\u0431\u0438\u0435, \u043F\u0440\u0438\u0434\u0451\u0442\u0441\u044F \u043D\u0430\u0447\u0430\u0442\u044C \u0437\u0430\u043D\u043E\u0432\u043E."]
    ]) {
      const b = diff.createEl("button", { cls: "fh-term-tab" + (d.hardcore === hard ? " is-active" : ""), text: label, attr: { "aria-label": tip } });
      b.addEventListener("click", () => {
        d.hardcore = hard;
        draw();
      });
    }
    box.createDiv({ cls: "fh-term-note", text: d.hardcore ? "\u0425\u0430\u0440\u0434\u043A\u043E\u0440: \u043D\u0430 \u043D\u0443\u043B\u0435 \u0437\u0434\u043E\u0440\u043E\u0432\u044C\u044F \u0436\u0438\u043B\u0435\u0446 \u0443\u043C\u0438\u0440\u0430\u0435\u0442. \u0411\u0435\u0437 \u0437\u0430\u043F\u0438\u0441\u0435\u0439 \u2014 \u043E\u043A\u043E\u043B\u043E \u043D\u0435\u0434\u0435\u043B\u0438." : "\u041E\u0431\u044B\u0447\u043D\u0430\u044F: \u043D\u0430 \u043D\u0443\u043B\u0435 \u0437\u0434\u043E\u0440\u043E\u0432\u044C\u044F \u0436\u0438\u043B\u0435\u0446 \u0437\u0430\u0441\u044B\u043F\u0430\u0435\u0442 \u0432 \u0441\u043F\u044F\u0447\u043A\u0443 \u0438 \u0436\u0434\u0451\u0442, \u043F\u043E\u043A\u0430 \u0432\u044B \u0441\u043D\u043E\u0432\u0430 \u043D\u0430\u0447\u043D\u0451\u0442\u0435 \u043F\u0438\u0441\u0430\u0442\u044C." });
    const pts = box.createDiv({ cls: "fh-life-points" + (left < 0 ? " is-bad" : "") });
    pts.setText(`\u041E\u0427\u041A\u0418 \u0427\u0415\u0420\u0422: ${left}`);
    const cols = box.createDiv({ cls: "fh-life-trait-cols" });
    for (const [good, title] of [[true, "\u041F\u041E\u041B\u041E\u0416\u0418\u0422\u0415\u041B\u042C\u041D\u042B\u0415 \u2014 \u0441\u0442\u043E\u044F\u0442 \u043E\u0447\u043A\u0438"], [false, "\u041E\u0422\u0420\u0418\u0426\u0410\u0422\u0415\u041B\u042C\u041D\u042B\u0415 \u2014 \u0434\u0430\u044E\u0442 \u043E\u0447\u043A\u0438"]]) {
      const col = cols.createDiv();
      col.createDiv({ cls: "fh-term-h", text: title });
      for (const t of TRAITS.filter((x) => x.cost > 0 === good)) {
        const on = d.traits.includes(t.id);
        const row = col.createEl("button", { cls: `fh-life-trait-pick ${good ? "is-good" : "is-bad"}${on ? " is-on" : ""}` });
        row.createSpan({ cls: "fh-life-trait-name", text: `${on ? "\u25A0" : "\u25A1"} ${t.name}` });
        row.createSpan({ cls: "fh-life-trait-cost", text: good ? `\u2212${t.cost}` : `+${-t.cost}` });
        row.createDiv({ cls: "fh-life-trait-desc", text: t.desc });
        row.addEventListener("click", () => {
          d.traits = toggleTrait(d.traits, t.id);
          draw();
        });
      }
    }
    const go = box.createEl("button", { cls: "fh-term-action fh-life-go", text: "\u25B6 \u0417\u0410\u0421\u0415\u041B\u0418\u0422\u042C" });
    go.disabled = left < 0;
    if (left < 0) box.createDiv({ cls: "fh-term-note", text: "\u041D\u0435 \u0445\u0432\u0430\u0442\u0430\u0435\u0442 \u043E\u0447\u043A\u043E\u0432: \u0443\u0431\u0435\u0440\u0438\u0442\u0435 \u043F\u043E\u043B\u043E\u0436\u0438\u0442\u0435\u043B\u044C\u043D\u0443\u044E \u0447\u0435\u0440\u0442\u0443 \u0438\u043B\u0438 \u0432\u043E\u0437\u044C\u043C\u0438\u0442\u0435 \u043E\u0442\u0440\u0438\u0446\u0430\u0442\u0435\u043B\u044C\u043D\u0443\u044E." });
    go.addEventListener("click", () => m.create());
  };
  draw();
}

// src/profile-view.ts
var PROFILE_BLOCK = "obsorg-profile";
var TABS = [
  ["stat", "\u0421\u0422\u0410\u0422"],
  ["life", "\u0416\u0418\u041B\u0415\u0426"],
  ["train", "\u0422\u0420\u0415\u041D"],
  ["skills", "\u041D\u0410\u0412\u042B\u041A\u0418"],
  ["inv", "\u0418\u041D\u0412"],
  ["quests", "\u041A\u0412\u0415\u0421\u0422\u042B"],
  ["map", "\u041A\u0410\u0420\u0422\u0410"]
];
var KINDS = [
  { key: "md", name: "\u0417\u0430\u043C\u0435\u0442\u043A\u0438", icon: "file-text", ext: ["md"] },
  { key: "img", name: "\u0418\u0437\u043E\u0431\u0440\u0430\u0436\u0435\u043D\u0438\u044F", icon: "image", ext: ["png", "jpg", "jpeg", "gif", "webp", "svg", "bmp", "avif", "heic"] },
  { key: "pdf", name: "\u0414\u043E\u043A\u0443\u043C\u0435\u043D\u0442\u044B PDF", icon: "file-type", ext: ["pdf"] },
  { key: "audio", name: "\u0410\u0443\u0434\u0438\u043E", icon: "audio-lines", ext: ["mp3", "wav", "m4a", "ogg", "flac", "3gp"] },
  { key: "video", name: "\u0412\u0438\u0434\u0435\u043E", icon: "film", ext: ["mp4", "mov", "mkv", "webm", "ogv"] },
  { key: "canvas", name: "\u0425\u043E\u043B\u0441\u0442\u044B", icon: "layout-dashboard", ext: ["canvas"] },
  { key: "other", name: "\u041F\u0440\u043E\u0447\u0435\u0435", icon: "box", ext: [] }
];
var DAY2 = 24 * 60 * 60 * 1e3;
var ProfileCard = class extends import_obsidian9.MarkdownRenderChild {
  constructor(el, manager, options, exit) {
    super(el);
    this.manager = manager;
    this.options = options;
    this.exit = exit;
    this.selected = 0;
    this.booted = false;
    this.busy = false;
    this.again = false;
    this.tab = manager.lastTab;
  }
  /** Switches to the next/previous tab (keyboard in full screen). */
  step(delta) {
    const i = TABS.findIndex(([t]) => t === this.tab);
    this.go(TABS[(i + delta + TABS.length) % TABS.length][0]);
  }
  go(tab) {
    this.containerEl.querySelector(`.fh-term-tab[data-tab="${tab}"]`)?.click();
  }
  onload() {
    this.manager.cards.add(this);
    void this.update();
  }
  onunload() {
    this.manager.cards.delete(this);
  }
  tick() {
    this.containerEl.querySelector(".fh-term-clock")?.setText(window.moment().format("DD.MM.YYYY HH:mm"));
  }
  async update() {
    if (this.busy) {
      this.again = true;
      return;
    }
    const focused = document.activeElement;
    if (focused instanceof HTMLInputElement && this.containerEl.contains(focused)) {
      window.setTimeout(() => void this.update(), 3e3);
      return;
    }
    this.busy = true;
    try {
      const data = await this.manager.collect();
      this.render(data);
    } catch (e) {
      console.error("ObsOrg: owner page", e);
    } finally {
      this.busy = false;
      if (this.again) {
        this.again = false;
        void this.update();
      }
    }
  }
  get animate() {
    const p = this.manager.plugin;
    return p.settings.animations && !p.motionReduced();
  }
  render(d) {
    const p = this.manager.plugin;
    const s = p.settings;
    const el = this.containerEl;
    const theme = this.options["\u0442\u0435\u043C\u0430"] ?? this.options["theme"] ?? s.ownerTheme;
    const name = this.options["\u0438\u043C\u044F"] ?? this.options["name"] ?? s.ownerName ?? "\u0412\u043B\u0430\u0434\u0435\u043B\u0435\u0446";
    const first = !el.querySelector(".fh-term");
    if (first) el.empty();
    const term = first ? el.createDiv({ cls: "fh-term" }) : el.querySelector(".fh-term");
    term.className = `fh-term fh-term-${["green", "amber", "blue", "white"].includes(theme) ? theme : "green"}`;
    term.toggleClass("is-crt", s.ownerCrt);
    term.toggleClass("is-full", !!this.exit);
    term.toggleClass("fh-no-anim", !this.animate);
    term.empty();
    const screen = term.createDiv({ cls: "fh-term-screen" });
    const head = screen.createDiv({ cls: "fh-term-head" });
    head.createSpan({ cls: "fh-term-brand", text: "OBSORG-OS \xB7 \u0422\u0415\u0420\u041C\u0418\u041D\u0410\u041B \u0412\u041B\u0410\u0414\u0415\u041B\u042C\u0426\u0410" });
    const right = head.createSpan({ cls: "fh-term-head-right" });
    right.createSpan({ cls: "fh-term-clock", text: window.moment().format("DD.MM.YYYY HH:mm") });
    const action = right.createEl("button", {
      cls: "fh-term-action",
      text: this.exit ? "\u2715 \u0412\u042B\u0425\u041E\u0414" : "\u26F6 \u041D\u0410 \u0412\u0415\u0421\u042C \u042D\u041A\u0420\u0410\u041D",
      attr: { "aria-label": this.exit ? "\u0417\u0430\u043A\u0440\u044B\u0442\u044C (Esc)" : "\u041E\u0442\u043A\u0440\u044B\u0442\u044C \u0442\u0435\u0440\u043C\u0438\u043D\u0430\u043B \u043F\u043E\u0432\u0435\u0440\u0445 \u0432\u0441\u0435\u0433\u043E Obsidian" }
    });
    action.addEventListener("click", (e) => {
      e.preventDefault();
      if (this.exit) this.exit();
      else this.manager.openFullscreen(this.options);
    });
    const nav = screen.createDiv({ cls: "fh-term-tabs" });
    const body = screen.createDiv({ cls: "fh-term-body" });
    const show = (tab, flash) => {
      this.tab = tab;
      this.manager.lastTab = tab;
      nav.querySelectorAll(".fh-term-tab").forEach((b) => b.toggleClass("is-active", b.dataset.tab === tab));
      body.empty();
      body.toggleClass("is-flash", false);
      if (flash && this.animate) {
        void body.offsetWidth;
        body.addClass("is-flash");
      }
      this.renderTab(body, tab, d, name);
    };
    for (const [tab, label] of TABS) {
      const b = nav.createEl("button", { cls: "fh-term-tab", text: label });
      b.dataset.tab = tab;
      b.addEventListener("click", (e) => {
        e.preventDefault();
        show(tab, true);
      });
    }
    show(this.tab, false);
    const foot = screen.createDiv({ cls: "fh-term-foot" });
    this.meter(foot, "\u0417\u0414\u0420", d.profile.health / 100, `${d.profile.health}%`, "\u0417\u0434\u043E\u0440\u043E\u0432\u044C\u0435 \u0445\u0440\u0430\u043D\u0438\u043B\u0438\u0449\u0430: \u0437\u0430\u043C\u0435\u0442\u043A\u0438 \u0431\u0435\u0437 \u0441\u0441\u044B\u043B\u043E\u043A \u0438 \u0441\u0441\u044B\u043B\u043A\u0438 \u0432 \u043D\u0438\u043A\u0443\u0434\u0430 \u0435\u0433\u043E \u0441\u043D\u0438\u0436\u0430\u044E\u0442");
    this.meter(foot, `\u0423\u0420 ${d.profile.level.level}`, d.profile.level.progress, `${d.profile.level.xp.toLocaleString("ru-RU")} XP`, `\u0414\u043E ${d.profile.level.level + 1}-\u0433\u043E \u0443\u0440\u043E\u0432\u043D\u044F: ${(d.profile.level.next - d.profile.level.xp).toLocaleString("ru-RU")} XP`);
    this.meter(foot, "\u042D\u041D", d.profile.energy / 100, s.dailyGoal > 0 ? `${d.facts.today}/${s.dailyGoal}` : `${d.facts.today}`, "\u042D\u043D\u0435\u0440\u0433\u0438\u044F \u0434\u043D\u044F: \u0441\u043B\u043E\u0432\u0430 \u0441\u0435\u0433\u043E\u0434\u043D\u044F \u043E\u0442\u043D\u043E\u0441\u0438\u0442\u0435\u043B\u044C\u043D\u043E \u0446\u0435\u043B\u0438");
    if (!this.booted && this.animate) this.boot(term, name, d);
    this.booted = true;
  }
  /** Short power-on sequence the first time the page opens. */
  boot(term, name, d) {
    const overlay = term.createDiv({ cls: "fh-term-boot" });
    const lines = [
      "OBSORG-OS v" + this.manager.plugin.manifest.version,
      `\u041F\u0420\u041E\u0412\u0415\u0420\u041A\u0410 \u041F\u0410\u041C\u042F\u0422\u0418 \u2026 ${d.facts.notes} ${pluralRu(d.facts.notes, ["\u0417\u0410\u041C\u0415\u0422\u041A\u0410", "\u0417\u0410\u041C\u0415\u0422\u041A\u0418", "\u0417\u0410\u041C\u0415\u0422\u041E\u041A"])}`,
      `\u0421\u0412\u042F\u0417\u0418 \u2026 ${d.facts.links}`,
      `\u0418\u0414\u0415\u041D\u0422\u0418\u0424\u0418\u041A\u0410\u0426\u0418\u042F \u2026 ${name.toUpperCase()}`,
      "\u0414\u041E\u0421\u0422\u0423\u041F \u0420\u0410\u0417\u0420\u0415\u0428\u0401\u041D"
    ];
    lines.forEach((t, i) => {
      const l = overlay.createDiv({ cls: "fh-term-boot-line", text: t });
      l.style.animationDelay = `${i * 140}ms`;
    });
    window.setTimeout(() => overlay.addClass("is-done"), lines.length * 140 + 350);
    window.setTimeout(() => overlay.remove(), lines.length * 140 + 800);
  }
  meter(parent, label, value, text, tip) {
    const m = parent.createDiv({ cls: "fh-term-meter", attr: { "aria-label": tip } });
    m.createSpan({ cls: "fh-term-meter-label", text: label });
    const bar = m.createDiv({ cls: "fh-term-meter-bar" }).createDiv({ cls: "fh-term-meter-fill" });
    this.fill(bar, value);
    m.createSpan({ cls: "fh-term-meter-text", text });
  }
  /** Sets a bar's width, growing from 0 the first time. */
  fill(bar, value) {
    const pct = `${Math.round(Math.min(1, Math.max(0, value)) * 100)}%`;
    if (!this.booted && this.animate) {
      bar.style.width = "0%";
      window.setTimeout(() => bar.style.width = pct, 500);
    } else {
      bar.style.width = pct;
    }
  }
  renderTab(body, tab, d, name) {
    if (tab === "stat") this.renderStat(body, d, name);
    else if (tab === "life") renderLife(body, this.manager.plugin.survivor);
    else if (tab === "train") renderTraining(body, this.manager.plugin);
    else if (tab === "skills") this.renderSkills(body, d);
    else if (tab === "inv") this.renderInventory(body, d);
    else if (tab === "quests") this.renderQuests(body, d);
    else this.renderMap(body, d);
  }
  renderStat(body, d, name) {
    const p = this.manager.plugin;
    const grid = body.createDiv({ cls: "fh-term-stat" });
    const left = grid.createDiv({ cls: "fh-term-who" });
    left.appendChild(crystal(d.profile.level.level));
    left.createDiv({ cls: "fh-term-name", text: name });
    left.createDiv({ cls: "fh-term-title", text: `${d.profile.title} \xB7 \u0443\u0440\u043E\u0432\u0435\u043D\u044C ${d.profile.level.level}` });
    if (d.countingWords) left.createDiv({ cls: "fh-term-note", text: "\u041F\u043E\u0434\u0441\u0447\u0451\u0442 \u0441\u043B\u043E\u0432\u2026" });
    const moods = left.createDiv({ cls: "fh-term-moods" });
    for (const m of d.profile.moods) {
      const chip = moods.createDiv({ cls: `fh-term-mood is-${m.tone}`, attr: { "aria-label": m.desc } });
      (0, import_obsidian9.setIcon)(chip.createSpan({ cls: "fh-term-mood-icon" }), m.icon);
      chip.createSpan({ text: m.name });
    }
    if (p.settings.asciiScene !== "off" || this.options["\u0441\u0446\u0435\u043D\u0430"]) {
      new AsciiPlayer(left, this.manager.plugin.ascii, { scene: parseScene(this.options["\u0441\u0446\u0435\u043D\u0430"] ?? this.options["scene"]), cls: "fh-term-ascii", key: "terminal" });
    }
    const right = grid.createDiv({ cls: "fh-term-attrs" });
    right.createDiv({ cls: "fh-term-h", text: "\u041E.\u0411.\u0421.\u0418.\u0414.\u0418.\u0410.\u041D." });
    const list = right.createDiv({ cls: "fh-term-attr-list" });
    const info = right.createDiv({ cls: "fh-term-info" });
    const select = (i) => {
      this.selected = i;
      const a = d.profile.attributes[i];
      list.querySelectorAll(".fh-term-attr").forEach((r, j) => r.toggleClass("is-selected", j === i));
      info.empty();
      info.createDiv({ cls: "fh-term-info-title", text: `${a.letter} \u2014 ${a.name.toUpperCase()}: ${a.value}` });
      info.createDiv({ text: a.hint });
    };
    d.profile.attributes.forEach((a, i) => {
      const row = list.createDiv({ cls: "fh-term-attr", attr: { tabindex: "0" } });
      row.style.setProperty("--i", String(i));
      row.createSpan({ cls: "fh-term-attr-letter", text: a.letter });
      row.createSpan({ cls: "fh-term-attr-name", text: a.name });
      const pips = row.createSpan({ cls: "fh-term-pips" });
      for (let k = 1; k <= 10; k++) pips.createSpan({ cls: k <= a.value ? "fh-term-pip is-on" : "fh-term-pip" });
      row.createSpan({ cls: "fh-term-attr-value", text: String(a.value) });
      row.addEventListener("click", () => select(i));
      row.addEventListener("mouseenter", () => select(i));
      row.addEventListener("focus", () => select(i));
    });
    select(Math.min(this.selected, d.profile.attributes.length - 1));
  }
  renderSkills(body, d) {
    body.createDiv({ cls: "fh-term-h", text: "\u041D\u0410\u0412\u042B\u041A\u0418 \u2014 \u0412\u0415\u0422\u041A\u0418 \u0425\u0420\u0410\u041D\u0418\u041B\u0418\u0429\u0410" });
    if (!d.branches.length) {
      body.createDiv({ cls: "fh-term-note", text: "\u041F\u043E\u043A\u0430 \u043D\u0435\u0442 \u0432\u0435\u0442\u043E\u043A: \u0441\u043E\u0437\u0434\u0430\u0439\u0442\u0435 \u043F\u0430\u043F\u043A\u0443 \u2014 \u0443 \u043D\u0435\u0451 \u043F\u043E\u044F\u0432\u0438\u0442\u0441\u044F \u0433\u043B\u0430\u0432\u043D\u044B\u0439 \u0444\u0430\u0439\u043B \u0438 \u0441\u0432\u043E\u0439 \u0443\u0440\u043E\u0432\u0435\u043D\u044C." });
    }
    const list = body.createDiv({ cls: "fh-term-skills" });
    d.branches.slice(0, 16).forEach((b, i) => {
      const row = list.createDiv({ cls: "fh-term-skill", attr: { "aria-label": `${b.info.xp.toLocaleString("ru-RU")} XP \xB7 ${b.notes} ${pluralRu(b.notes, ["\u0437\u0430\u043C\u0435\u0442\u043A\u0430", "\u0437\u0430\u043C\u0435\u0442\u043A\u0438", "\u0437\u0430\u043C\u0435\u0442\u043E\u043A"])}` } });
      row.style.setProperty("--i", String(i));
      const name = row.createSpan({ cls: "fh-term-skill-name", text: b.folder.name });
      name.addEventListener("click", () => this.openFolder(b.folder));
      const boxes = row.createSpan({ cls: "fh-term-boxes" });
      const lvl = b.info.level;
      for (let k = 0; k < 10; k++) {
        const box = boxes.createSpan({ cls: "fh-term-box" });
        if (k < Math.min(lvl, 10)) box.addClass("is-full");
        else if (k === lvl && lvl < 10) box.createSpan({ cls: "fh-term-box-fill" }).style.width = `${Math.round(b.info.progress * 100)}%`;
      }
      row.createSpan({ cls: "fh-term-skill-level", text: lvl > 10 ? `${lvl} \u2605` : String(lvl) });
    });
    body.createDiv({ cls: "fh-term-h", text: "\u0427\u0415\u0420\u0422\u042B" });
    const traits = body.createDiv({ cls: "fh-term-traits" });
    if (!d.profile.traits.length) traits.createDiv({ cls: "fh-term-note", text: "\u0427\u0435\u0440\u0442\u044B \u043F\u043E\u044F\u0432\u044F\u0442\u0441\u044F, \u043A\u043E\u0433\u0434\u0430 \u0445\u0440\u0430\u043D\u0438\u043B\u0438\u0449\u0435 \u043F\u043E\u0434\u0440\u0430\u0441\u0442\u0451\u0442." });
    for (const t of [...d.profile.traits].sort((a, b) => Number(b.positive) - Number(a.positive))) {
      const chip = traits.createDiv({ cls: `fh-term-trait ${t.positive ? "is-good" : "is-bad"}`, attr: { "aria-label": t.desc } });
      (0, import_obsidian9.setIcon)(chip.createSpan({ cls: "fh-term-trait-icon" }), t.icon);
      chip.createSpan({ text: t.name });
    }
  }
  renderInventory(body, d) {
    body.createDiv({ cls: "fh-term-h", text: "\u0418\u041D\u0412\u0415\u041D\u0422\u0410\u0420\u042C" });
    const table = body.createDiv({ cls: "fh-term-inv" });
    let total = 0;
    for (const r of d.inventory) {
      if (!r.count) continue;
      total += r.bytes;
      const row = table.createDiv({ cls: "fh-term-inv-row" });
      (0, import_obsidian9.setIcon)(row.createSpan({ cls: "fh-term-inv-icon" }), r.icon);
      row.createSpan({ cls: "fh-term-inv-name", text: r.name });
      row.createSpan({ cls: "fh-term-inv-count", text: `\xD7${r.count.toLocaleString("ru-RU")}` });
      row.createSpan({ cls: "fh-term-inv-weight", text: formatBytes(r.bytes) });
    }
    body.createDiv({ cls: "fh-term-inv-total", text: `\u041E\u0411\u0429\u0418\u0419 \u0412\u0415\u0421: ${formatBytes(total)}` });
    if (d.heavy.length) {
      body.createDiv({ cls: "fh-term-h", text: "\u0421\u0410\u041C\u041E\u0415 \u0422\u042F\u0416\u0401\u041B\u041E\u0415" });
      const list = body.createDiv({ cls: "fh-term-list" });
      for (const f of d.heavy) {
        const row = list.createDiv({ cls: "fh-term-link" });
        row.createSpan({ text: f.name });
        row.createSpan({ cls: "fh-term-dim", text: formatBytes(f.stat.size) });
        row.addEventListener("click", () => void this.manager.plugin.app.workspace.getLeaf(false).openFile(f));
      }
    }
  }
  renderQuests(body, d) {
    const { tasksOpen, tasksDone } = d.facts;
    body.createDiv({ cls: "fh-term-h", text: `\u0410\u041A\u0422\u0418\u0412\u041D\u042B\u0415 \u041A\u0412\u0415\u0421\u0422\u042B \xB7 ${tasksOpen}` });
    const list = body.createDiv({ cls: "fh-term-list" });
    if (!d.quests.length) list.createDiv({ cls: "fh-term-note", text: "\u041A\u0432\u0435\u0441\u0442\u043E\u0432 \u043D\u0435\u0442. \u041B\u044E\u0431\u0430\u044F \u0437\u0430\u0434\u0430\u0447\u0430 \xAB- [ ] \u2026\xBB \u0432 \u0437\u0430\u043C\u0435\u0442\u043A\u0435 \u0441\u0442\u0430\u043D\u043E\u0432\u0438\u0442\u0441\u044F \u043A\u0432\u0435\u0441\u0442\u043E\u043C." });
    for (const q of d.quests) {
      const row = list.createDiv({ cls: "fh-term-link fh-term-quest" });
      row.createSpan({ cls: "fh-term-quest-mark", text: "\u25A2" });
      row.createSpan({ cls: "fh-term-quest-text", text: q.text });
      row.createSpan({ cls: "fh-term-dim", text: q.file.basename });
      row.addEventListener("click", () => void this.openAt(q.file, q.line));
    }
    const done = tasksOpen + tasksDone ? Math.round(tasksDone / (tasksOpen + tasksDone) * 100) : 0;
    body.createDiv({ cls: "fh-term-note", text: `\u0412\u044B\u043F\u043E\u043B\u043D\u0435\u043D\u043E: ${tasksDone.toLocaleString("ru-RU")} (${done}%)` });
    body.createDiv({ cls: "fh-term-h", text: "\u0416\u0423\u0420\u041D\u0410\u041B \u2014 \u041D\u0415\u0414\u0410\u0412\u041D\u0418\u0415 \u0417\u0410\u041F\u0418\u0421\u0418" });
    const log2 = body.createDiv({ cls: "fh-term-list" });
    for (const f of d.journal) {
      const row = log2.createDiv({ cls: "fh-term-link" });
      row.createSpan({ text: f.basename });
      row.createSpan({ cls: "fh-term-dim", text: window.moment(f.stat.mtime).fromNow() });
      row.addEventListener("click", () => void this.manager.plugin.app.workspace.getLeaf(false).openFile(f));
    }
  }
  renderMap(body, d) {
    body.createDiv({ cls: "fh-term-h", text: "\u041A\u0410\u0420\u0422\u0410 \u2014 \u041B\u041E\u041A\u0410\u0426\u0418\u0418" });
    const max = Math.max(1, ...d.locations.map((l) => l.notes));
    const list = body.createDiv({ cls: "fh-term-map" });
    if (!d.locations.length) list.createDiv({ cls: "fh-term-note", text: "\u041B\u043E\u043A\u0430\u0446\u0438\u0439 \u043D\u0435\u0442 \u2014 \u0432\u0441\u0451 \u043B\u0435\u0436\u0438\u0442 \u0432 \u043A\u043E\u0440\u043D\u0435 \u0445\u0440\u0430\u043D\u0438\u043B\u0438\u0449\u0430." });
    d.locations.forEach((l, i) => {
      const row = list.createDiv({ cls: "fh-term-loc" });
      row.style.setProperty("--i", String(i));
      const name = row.createSpan({ cls: "fh-term-loc-name", text: l.folder.name });
      name.addEventListener("click", () => this.openFolder(l.folder));
      const bar = row.createDiv({ cls: "fh-term-loc-bar" }).createDiv({ cls: "fh-term-loc-fill" });
      this.fill(bar, l.notes / max);
      row.createSpan({ cls: "fh-term-loc-count", text: String(l.notes) });
      row.createSpan({ cls: "fh-term-dim", text: l.last ? window.moment(l.last).fromNow() : "\u2014" });
    });
  }
  openFolder(folder) {
    const index = this.manager.plugin.findIndex(folder);
    if (index) void this.manager.plugin.app.workspace.getLeaf(false).openFile(index);
  }
  async openAt(file, line2) {
    const leaf = this.manager.plugin.app.workspace.getLeaf(false);
    await leaf.openFile(file, { eState: { line: line2 } });
  }
};
var TerminalModal = class extends import_obsidian9.Modal {
  constructor(manager, options) {
    super(manager.plugin.app);
    this.manager = manager;
    this.options = options;
    this.card = null;
    this.monitor = false;
    this.observer = null;
    this.moved = [];
  }
  onOpen() {
    this.modalEl.addClass("fh-term-modal");
    this.containerEl.addClass("fh-term-modal-container");
    this.contentEl.empty();
    this.card = new ProfileCard(this.contentEl.createDiv({ cls: "fh-term-host" }), this.manager, this.options, () => this.close());
    this.card.load();
    const key2 = (fn) => () => {
      const a = document.activeElement;
      if (a instanceof HTMLInputElement || a instanceof HTMLTextAreaElement) return true;
      fn();
      return false;
    };
    this.scope.register([], "ArrowRight", key2(() => this.card?.step(1)));
    this.scope.register([], "ArrowLeft", key2(() => this.card?.step(-1)));
    this.scope.register([], "e", key2(() => this.card?.step(1)));
    this.scope.register([], "q", key2(() => this.card?.step(-1)));
    TABS.forEach(([tab], i) => this.scope.register([], String(i + 1), key2(() => this.card?.go(tab))));
    this.containerEl.querySelectorAll(".modal-close-button").forEach((el) => el.remove());
    this.observer = new MutationObserver((records) => {
      for (const rec of records) rec.addedNodes.forEach((n) => this.adopt(n));
    });
    this.observer.observe(document.body, { childList: true });
    document.body.querySelectorAll(":scope > .notice-container").forEach((n) => this.adopt(n));
    if (this.manager.plugin.settings.ownerMonitor && import_obsidian9.Platform.isDesktopApp && this.containerEl.requestFullscreen) {
      this.monitor = true;
      this.containerEl.requestFullscreen().catch(() => this.monitor = false);
    }
  }
  adopt(n) {
    if (!(n instanceof HTMLElement) || n === this.containerEl) return;
    const cls = n.classList;
    if (cls.contains("modal-container") || cls.contains("menu") || cls.contains("suggestion-container") || cls.contains("notice-container") || cls.contains("tooltip")) {
      this.containerEl.appendChild(n);
      if (cls.contains("notice-container")) this.moved.push(n);
    }
  }
  onClose() {
    this.observer?.disconnect();
    this.observer = null;
    for (const n of this.moved) if (n.isConnected) document.body.appendChild(n);
    this.moved = [];
    this.containerEl.querySelectorAll(":scope > .modal-container, :scope > .menu").forEach((n) => document.body.appendChild(n));
    this.card?.unload();
    this.card = null;
    this.contentEl.empty();
    if (this.monitor && document.fullscreenElement) void document.exitFullscreen().catch(() => {
    });
    this.monitor = false;
    if (this.manager.modal === this) this.manager.modal = null;
  }
};
var OwnerProfile = class {
  constructor(plugin) {
    this.plugin = plugin;
    this.cards = /* @__PURE__ */ new Set();
    this.lastTab = "stat";
    this.modal = null;
    this.timer = null;
  }
  start() {
    const p = this.plugin;
    p.registerMarkdownCodeBlockProcessor(PROFILE_BLOCK, (src, el, ctx) => {
      ctx.addChild(new ProfileCard(el, this, parseOptions(src)));
    });
    const soon = () => this.scheduleRefresh();
    p.registerEvent(p.app.metadataCache.on("resolved", soon));
    p.registerEvent(p.app.vault.on("create", soon));
    p.registerEvent(p.app.vault.on("delete", soon));
    p.registerEvent(p.app.vault.on("rename", soon));
    p.registerInterval(window.setInterval(() => this.cards.forEach((c) => c.tick()), 3e4));
  }
  scheduleRefresh() {
    if (!this.cards.size) return;
    if (this.timer !== null) window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => {
      this.timer = null;
      this.refresh();
    }, 2e3);
  }
  refresh() {
    this.cards.forEach((c) => void c.update());
  }
  /** Opens the terminal over the whole Obsidian window. */
  openFullscreen(options = {}) {
    if (this.modal) return;
    this.modal = new TerminalModal(this, options);
    this.modal.open();
  }
  pagePath() {
    const raw = (this.plugin.settings.ownerPage || "\u0412\u043B\u0430\u0434\u0435\u043B\u0435\u0446.md").trim();
    return (0, import_obsidian9.normalizePath)(raw.endsWith(".md") ? raw : `${raw}.md`);
  }
  /** Opens the owner page (creating it the first time) in reading view. */
  async open(newLeaf = false) {
    const { vault, workspace } = this.plugin.app;
    const path = this.pagePath();
    let file = vault.getAbstractFileByPath(path);
    if (!file) {
      const dir = path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "";
      if (dir && !vault.getAbstractFileByPath(dir)) await vault.createFolder(dir);
      file = await vault.create(path, ["---", "cssclasses:", "  - obsorg-owner-page", "---", "", "```" + PROFILE_BLOCK, "```", ""].join("\n"));
      new import_obsidian9.Notice("ObsOrg: \u0441\u043E\u0437\u0434\u0430\u043D\u0430 \u0433\u043B\u0430\u0432\u043D\u0430\u044F \u0441\u0442\u0440\u0430\u043D\u0438\u0446\u0430 \u0432\u043B\u0430\u0434\u0435\u043B\u044C\u0446\u0430");
    }
    if (!(file instanceof import_obsidian9.TFile)) {
      new import_obsidian9.Notice(`ObsOrg: \xAB${path}\xBB \u2014 \u044D\u0442\u043E \u043F\u0430\u043F\u043A\u0430, \u0443\u043A\u0430\u0436\u0438\u0442\u0435 \u0434\u0440\u0443\u0433\u043E\u0439 \u043F\u0443\u0442\u044C \u0432 \u043D\u0430\u0441\u0442\u0440\u043E\u0439\u043A\u0430\u0445`);
      return;
    }
    const shown = workspace.getLeavesOfType("markdown").find((l) => l.view.file?.path === path);
    if (shown && !newLeaf) {
      workspace.setActiveLeaf(shown, { focus: true });
      return;
    }
    const leaf = workspace.getLeaf(newLeaf);
    await leaf.openFile(file, { state: { mode: "preview" } });
  }
  /** Gathers everything from the vault (metadata cache + word tracker; reads only notes with open tasks). */
  async collect() {
    const p = this.plugin;
    const { vault, metadataCache } = p.app;
    const page = this.pagePath();
    const now = Date.now();
    const dayStart = window.moment().startOf("day").valueOf();
    const inFolder = (f) => {
      for (let dir = f.parent; dir && !dir.isRoot(); dir = dir.parent) if (p.isExcluded(dir)) return false;
      return true;
    };
    const all = vault.getFiles().filter((f) => f.path !== page && inFolder(f));
    const notes = all.filter((f) => f.extension === "md" && !p.isIndexNote(f));
    const noteSet = new Set(notes.map((f) => f.path));
    let words3 = 0;
    let counting = !p.tracker.ready;
    const resolved = metadataCache.resolvedLinks ?? {};
    const unresolvedMap = metadataCache.unresolvedLinks ?? {};
    const incoming = /* @__PURE__ */ new Set();
    let links = 0;
    let unresolved = 0;
    for (const [src, dsts] of Object.entries(resolved)) {
      for (const dst of Object.keys(dsts)) {
        if (dst === src) continue;
        incoming.add(dst);
        if (noteSet.has(src) && noteSet.has(dst)) links++;
      }
    }
    const tags = /* @__PURE__ */ new Set();
    let tasksOpen = 0;
    let tasksDone = 0;
    const withTasks = [];
    let orphans = 0;
    let organized = 0;
    let rootNotes = 0;
    let created30 = 0;
    let createdToday = 0;
    const indexed = /* @__PURE__ */ new Map();
    const hasIndexAbove = (f) => {
      for (let dir = f.parent; dir && !dir.isRoot(); dir = dir.parent) {
        let v = indexed.get(dir.path);
        if (v === void 0) {
          v = !!p.findIndex(dir);
          indexed.set(dir.path, v);
        }
        if (v) return true;
      }
      return false;
    };
    for (const f of notes) {
      const w = p.tracker.wordsOf(f.path);
      if (w === void 0) counting = true;
      else words3 += w;
      const out = Object.keys(resolved[f.path] ?? {}).filter((d) => d !== f.path).length;
      if (!out && !incoming.has(f.path)) orphans++;
      unresolved += Object.keys(unresolvedMap[f.path] ?? {}).length;
      if (f.parent?.isRoot()) rootNotes++;
      else if (hasIndexAbove(f)) organized++;
      if (f.stat.ctime >= now - 30 * DAY2) created30++;
      if (f.stat.ctime >= dayStart) createdToday++;
      const cache = metadataCache.getFileCache(f);
      if (!cache) continue;
      for (const t of (0, import_obsidian9.getAllTags)(cache) ?? []) tags.add(t.toLowerCase());
      const open = [];
      for (const li of cache.listItems ?? []) {
        if (li.task === void 0) continue;
        if (li.task === " ") {
          tasksOpen++;
          open.push(li.position.start.line);
        } else tasksDone++;
      }
      if (open.length) withTasks.push({ file: f, lines: open });
    }
    withTasks.sort((a, b) => b.file.stat.mtime - a.file.stat.mtime);
    const quests = [];
    for (const { file, lines } of withTasks.slice(0, 12)) {
      const text = (await vault.cachedRead(file)).split("\n");
      for (const line2 of lines) {
        const t = (text[line2] ?? "").replace(/^\s*(?:[-*+]|\d+[.)])\s+\[ \]\s*/, "").trim();
        if (t) quests.push({ file, line: line2, text: t });
        if (quests.length >= 20) break;
      }
      if (quests.length >= 20) break;
    }
    const inventory = KINDS.map((k) => ({ key: k.key, name: k.name, icon: k.icon, count: 0, bytes: 0 }));
    const byExt = /* @__PURE__ */ new Map();
    KINDS.forEach((k, i) => k.ext.forEach((e) => byExt.set(e, inventory[i])));
    let attachments = 0;
    let attachmentBytes = 0;
    for (const f of all) {
      const row = byExt.get(f.extension.toLowerCase()) ?? inventory[inventory.length - 1];
      row.count++;
      row.bytes += f.stat.size;
      if (f.extension !== "md" && f.extension !== "canvas") {
        attachments++;
        attachmentBytes += f.stat.size;
      }
    }
    const heavy = [...all].sort((a, b) => b.stat.size - a.stat.size).slice(0, 5).filter((f) => f.stat.size > 0);
    const journal = [...notes].sort((a, b) => b.stat.mtime - a.stat.mtime).slice(0, 8);
    const locations = [];
    for (const child of vault.getRoot().children) {
      if (!(child instanceof import_obsidian9.TFolder) || p.isExcluded(child) || child.name.startsWith(".")) continue;
      let n = 0;
      let last2 = 0;
      const prefix = child.path + "/";
      for (const f of notes) {
        if (!f.path.startsWith(prefix)) continue;
        n++;
        last2 = Math.max(last2, f.stat.mtime);
      }
      locations.push({ folder: child, notes: n, last: last2 });
    }
    locations.sort((a, b) => b.notes - a.notes || a.folder.name.localeCompare(b.folder.name));
    const stats = p.wordStats;
    const today = todayKey();
    let sum7 = 0;
    for (let i = 0; i < 7; i++) sum7 += stats[addDays(today, -i)]?.added ?? 0;
    let active30 = 0;
    for (let i = 0; i < 30; i++) if ((stats[addDays(today, -i)]?.added ?? 0) > 0) active30++;
    const branches = p.levels.topBranches();
    const facts = {
      notes: notes.length,
      words: words3,
      links,
      unresolved,
      orphans,
      organized,
      rootNotes,
      tags: tags.size,
      branches: branches.length,
      tasksOpen,
      tasksDone,
      attachments,
      attachmentBytes,
      notesCreated30: created30,
      notesCreatedToday: createdToday,
      today: stats[today]?.added ?? 0,
      goal: p.settings.dailyGoal,
      avg7: sum7 / 7,
      activeDays30: active30,
      streak: computeStreak(stats, today, p.settings.dailyGoal),
      idleDays: idleDays(stats, today)
    };
    p.survivor.observe(facts);
    return {
      facts,
      profile: computeProfile(facts),
      countingWords: counting,
      branches,
      inventory,
      heavy,
      quests,
      journal,
      locations
    };
  }
};
function parseOptions(src) {
  const out = {};
  for (const line2 of src.split("\n")) {
    const m = line2.match(/^\s*([\p{L}\w-]+)\s*:\s*(.+?)\s*$/u);
    if (m) out[m[1].toLowerCase()] = m[2];
  }
  return out;
}
function crystal(level) {
  const ns = "http://www.w3.org/2000/svg";
  const svg2 = document.createElementNS(ns, "svg");
  svg2.setAttribute("viewBox", "0 0 100 120");
  svg2.setAttribute("class", "fh-term-crystal");
  const poly = (pts, cls) => {
    const el = document.createElementNS(ns, "polygon");
    el.setAttribute("points", pts);
    el.setAttribute("class", cls);
    svg2.appendChild(el);
  };
  const line2 = (x1, y1, x2, y2) => {
    const el = document.createElementNS(ns, "line");
    el.setAttribute("x1", String(x1));
    el.setAttribute("y1", String(y1));
    el.setAttribute("x2", String(x2));
    el.setAttribute("y2", String(y2));
    el.setAttribute("class", "fh-term-crystal-facet");
    svg2.appendChild(el);
  };
  poly("50,4 86,34 74,104 26,104 14,34", "fh-term-crystal-body");
  poly("50,4 62,40 50,104 38,40", "fh-term-crystal-core");
  const facets = [
    [14, 34, 38, 40],
    [86, 34, 62, 40],
    [26, 104, 38, 40],
    [74, 104, 62, 40],
    [38, 40, 62, 40],
    [14, 34, 26, 104]
  ];
  facets.slice(0, Math.min(facets.length, 2 + Math.floor(level / 3))).forEach((f) => line2(...f));
  return svg2;
}

// src/desk-theme.ts
var CW = 10;
var CH = 22;
var FPS3 = 8;
var MOUSE_R = 140;
var LEVELS = [
  [1, 0.2],
  [1, 0.32],
  [2, 0.45],
  [2, 0.66]
];
function hash(x, y) {
  let h = x * 374761393 + y * 668265263 | 0;
  h = Math.imul(h ^ h >>> 13, 1274126177);
  return ((h ^ h >>> 16) >>> 0) / 4294967295;
}
function vnoise2(x, y) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = x - xi;
  const fy = y - yi;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const a = hash(xi, yi);
  const b = hash(xi + 1, yi);
  const c = hash(xi, yi + 1);
  const d = hash(xi + 1, yi + 1);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}
function deskField(x, y, t) {
  const n = 0.62 * vnoise2(x / 15 + t * 0.018, y / 6.5 - t * 9e-3) + 0.38 * vnoise2(x / 5.5 - t * 0.03, y / 2.6 + t * 0.014);
  return Math.max(0, Math.min(1, (n - 0.5) * 1.7 + 0.5));
}
function deskLevel(b) {
  if (b < 0.3) return -1;
  if (b < 0.5) return 0;
  if (b < 0.63) return 1;
  if (b < 0.75) return 2;
  return 3;
}
var CLEAR = [
  ".workspace-leaf-content .cm-content",
  ".workspace-leaf-content .markdown-preview-sizer",
  ".tree-item-self",
  ".workspace-tab-header-inner",
  ".view-header-title-container",
  ".status-bar-item",
  ".modal",
  ".menu",
  ".popover",
  ".prompt",
  ".suggestion-container",
  ".notice"
].join(", ");
var AsciiDesk = class {
  constructor() {
    this.canvas = null;
    this.opts = null;
    this.raf = 0;
    this.last = 0;
    this.mx = -1e4;
    this.my = -1e4;
    this.t0 = performance.now();
    this.dirty = true;
    this.onResize = () => this.resize();
    this.onMouse = (e) => {
      this.mx = e.clientX;
      this.my = e.clientY;
      if (this.opts?.mouse) this.dirty = true;
    };
    this.onLeave = () => {
      this.mx = this.my = -1e4;
      this.dirty = true;
    };
    this.onVisible = () => {
      if (!document.hidden) this.loop();
    };
  }
  /** Turns the look on/off and applies the options; `motion` = animations allowed. */
  apply(on, opts, motion) {
    document.body.toggleClass("fh-desk", on);
    document.body.toggleClass("fh-desk-mono", on && opts.mono);
    if (!on || opts.dots <= 0) {
      this.stopField();
      return;
    }
    this.opts = { ...opts, animate: opts.animate && motion };
    if (!this.canvas) this.startField();
    this.dirty = true;
    this.loop();
  }
  stop() {
    this.stopField();
    document.body.removeClass("fh-desk");
    document.body.removeClass("fh-desk-mono");
  }
  startField() {
    const c = document.body.createEl("canvas", { cls: "fh-desk-field", attr: { "aria-hidden": "true" } });
    this.canvas = c;
    this.resize();
    window.addEventListener("resize", this.onResize);
    document.addEventListener("mousemove", this.onMouse, { passive: true });
    document.documentElement.addEventListener("mouseleave", this.onLeave);
    document.addEventListener("visibilitychange", this.onVisible);
  }
  stopField() {
    if (!this.canvas) return;
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.canvas?.remove();
    this.canvas = null;
    this.opts = null;
    window.removeEventListener("resize", this.onResize);
    document.removeEventListener("mousemove", this.onMouse);
    document.documentElement.removeEventListener("mouseleave", this.onLeave);
    document.removeEventListener("visibilitychange", this.onVisible);
  }
  resize() {
    const c = this.canvas;
    if (!c) return;
    const dpr = window.devicePixelRatio || 1;
    c.width = Math.round(window.innerWidth * dpr);
    c.height = Math.round(window.innerHeight * dpr);
    this.dirty = true;
    this.loop();
  }
  loop() {
    if (this.raf || !this.canvas) return;
    this.raf = requestAnimationFrame((now) => {
      this.raf = 0;
      if (!this.canvas || !this.opts || document.hidden) return;
      const due = now - this.last >= (this.opts.animate ? 1e3 / FPS3 : this.dirty ? 1e3 / FPS3 : 500);
      if (due) {
        this.last = now;
        this.dirty = false;
        this.draw((now - this.t0) / 1e3);
      }
      this.loop();
    });
  }
  /** Cells (cols × rows) under text — note columns, file names, tabs, windows — kept free of dots. */
  clearMask(cols, rows) {
    if (!this.opts?.clearText) return null;
    const mask = new Uint8Array(cols * rows);
    document.querySelectorAll(CLEAR).forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0 || r.bottom < 0 || r.top > window.innerHeight) return;
      const i0 = Math.max(0, Math.floor((r.left - 4) / CW));
      const i1 = Math.min(cols - 1, Math.floor((r.right + 4) / CW));
      const j0 = Math.max(0, Math.floor((r.top - 4) / CH));
      const j1 = Math.min(rows - 1, Math.floor((r.bottom + 4) / CH));
      for (let j = j0; j <= j1; j++) mask.fill(1, j * cols + i0, j * cols + i1 + 1);
    });
    return mask;
  }
  draw(t) {
    const c = this.canvas;
    const o = this.opts;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    const dpr = c.width / Math.max(1, window.innerWidth);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const cols = Math.ceil(window.innerWidth / CW);
    const rows = Math.ceil(window.innerHeight / CH);
    const clear = this.clearMask(cols, rows);
    const k = Math.max(0, Math.min(100, o.dots)) / 100;
    const s = Math.max(1, Math.round(1.6 * dpr)) / dpr;
    const paths = LEVELS.map(() => new Path2D());
    const tt = o.animate ? t : 0;
    for (let j = 0; j < rows; j++) {
      const y = j * CH;
      for (let i = 0; i < cols; i++) {
        const x = i * CW;
        const cx = x + CW / 2;
        const cy = y + CH / 2;
        if (clear?.[j * cols + i]) continue;
        let b = deskField(i, j, tt);
        if (o.mouse) {
          const d = Math.hypot(cx - this.mx, cy - this.my);
          if (d < MOUSE_R) b += 0.3 * (1 - d / MOUSE_R) ** 2;
        }
        const lv2 = deskLevel(b);
        if (lv2 < 0) continue;
        const p = paths[lv2];
        const px = Math.round((cx - s / 2) * dpr) / dpr;
        if (LEVELS[lv2][0] === 2) p.rect(px, Math.round((y + CH * 0.36) * dpr) / dpr, s, s);
        p.rect(px, Math.round((y + CH * 0.62) * dpr) / dpr, s, s);
      }
    }
    LEVELS.forEach(([, g], lv2) => {
      const v = Math.round(255 * g * k);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fill(paths[lv2]);
    });
  }
};

// src/sync-view.ts
var import_obsidian10 = require("obsidian");

// src/sync.ts
var SYNC_PORT = 27184;
var PROTOCOL = 1;
var MTIME_SLACK = 2e3;
var changed = (m, mtime, size) => m.size !== size || Math.abs(m.mtime - mtime) > MTIME_SLACK;
function planSync(local, remote, base) {
  const L2 = new Map(local.map((f) => [f.path, f]));
  const R = new Map(remote.map((f) => [f.path, f]));
  const paths = /* @__PURE__ */ new Set([...L2.keys(), ...R.keys(), ...Object.keys(base)]);
  const out = [];
  for (const path of [...paths].sort()) {
    const l = L2.get(path);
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
function summarizePlan(plan) {
  const s = { up: 0, down: 0, delLocal: 0, delRemote: 0, both: 0, work: 0 };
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
function suspiciousDeletes(plan, base) {
  const n = plan.filter((a) => a.kind === "deleteLocal" || a.kind === "deleteRemote").length;
  const known = Object.keys(base).length;
  return n > 20 && n > known * 0.3 ? n : 0;
}
function safePath(p) {
  if (typeof p !== "string" || !p || p.length > 1024) return false;
  if (p.startsWith("/") || p.includes("\\") || p.includes("\0") || /^[a-zA-Z]:/.test(p)) return false;
  return p.split("/").every((seg) => seg.length > 0 && seg !== "." && seg !== ".." && !seg.startsWith("."));
}
function parseExcludes(raw) {
  return raw.split(/[,\n]/).map((s) => s.trim().replace(/^\/+|\/+$/g, "")).filter(Boolean);
}
function excluded(path, prefixes) {
  return prefixes.some((p) => path === p || path.startsWith(p + "/"));
}
var pad2 = (n) => String(n).padStart(2, "0");
function conflictName(path, device, at, taken = () => false) {
  const slash = path.lastIndexOf("/");
  const dir = slash >= 0 ? path.slice(0, slash + 1) : "";
  const file = path.slice(slash + 1);
  const dot2 = file.lastIndexOf(".");
  const stem2 = dot2 > 0 ? file.slice(0, dot2) : file;
  const ext = dot2 > 0 ? file.slice(dot2) : "";
  const who = device.replace(/[\\/:*?"<>|#^[\]]/g, "").trim() || "\u0443\u0441\u0442\u0440\u043E\u0439\u0441\u0442\u0432\u043E";
  const stamp = `${at.getFullYear()}-${pad2(at.getMonth() + 1)}-${pad2(at.getDate())} ${pad2(at.getHours())}-${pad2(at.getMinutes())}`;
  let name = `${dir}${stem2} (\u043A\u043E\u043D\u0444\u043B\u0438\u043A\u0442 ${who} ${stamp})${ext}`;
  for (let i = 2; taken(name) && i < 100; i++) name = `${dir}${stem2} (\u043A\u043E\u043D\u0444\u043B\u0438\u043A\u0442 ${who} ${stamp} ${i})${ext}`;
  return name;
}
var isConflictCopy = (path) => /\(конфликт [^)]*\d{4}-\d\d-\d\d \d\d-\d\d(?: \d+)?\)(\.[^./]+)?$/.test(path);
function linesSubsequence(a, b) {
  let j = 0;
  for (let i = 0; i < a.length; i++) {
    while (j < b.length && b[j] !== a[i]) j++;
    if (j >= b.length) return false;
    j++;
  }
  return true;
}
function mergeText(a, b) {
  if (a === b) return a;
  const norm2 = (s) => s.replace(/\r\n/g, "\n").replace(/\n+$/, "");
  const al = norm2(a).split("\n");
  const bl = norm2(b).split("\n");
  if (linesSubsequence(al, bl)) return b;
  if (linesSubsequence(bl, al)) return a;
  return null;
}
function bytesEqual(a, b) {
  if (a.byteLength !== b.byteLength) return false;
  const x = new Uint8Array(a);
  const y = new Uint8Array(b);
  for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return false;
  return true;
}
function combineStats(parts) {
  const out = {};
  for (const part of parts) {
    for (const [k, v] of Object.entries(part ?? {})) {
      if (!v) continue;
      const d = out[k] ?? (out[k] = { added: 0, removed: 0 });
      d.added += v.added || 0;
      d.removed += v.removed || 0;
    }
  }
  return out;
}
function dedupStats(mine, theirs) {
  const stats = {};
  let dropped = 0;
  for (const [k, v] of Object.entries(mine)) {
    const t = theirs[k];
    if (t && (v.added > 0 || v.removed > 0) && t.added === v.added && t.removed === v.removed) dropped++;
    else stats[k] = v;
  }
  return { stats, dropped };
}
function trimStats(s) {
  const out = {};
  for (const [k, v] of Object.entries(s)) if (v && (v.added > 0 || v.removed > 0)) out[k] = { added: v.added, removed: v.removed };
  return out;
}
function isStatsData(x) {
  if (!x || typeof x !== "object" || Array.isArray(x)) return false;
  return Object.entries(x).every(
    ([k, v]) => /^\d{4}-\d\d-\d\d$/.test(k) && !!v && typeof v.added === "number" && typeof v.removed === "number"
  );
}
function sanitizeDevice(x, seen) {
  if (!x || typeof x !== "object") return null;
  const r = x;
  if (typeof r.id !== "string" || !/^[a-z0-9-]{4,64}$/i.test(r.id)) return null;
  const recent = Array.isArray(r.recent) ? r.recent.filter((f) => f && safePath(f.path) && typeof f.at === "number").slice(0, RECENT_MAX).map((f) => ({ path: f.path, at: f.at, kind: typeof f.kind === "string" ? f.kind.slice(0, 8) : "edit" })) : [];
  return {
    id: r.id,
    name: typeof r.name === "string" && r.name.trim() ? r.name.trim().slice(0, 40) : "\u0423\u0441\u0442\u0440\u043E\u0439\u0441\u0442\u0432\u043E",
    platform: r.platform === "mobile" ? "mobile" : "desktop",
    wordStats: isStatsData(r.wordStats) ? trimStats(r.wordStats) : {},
    recent,
    fileCount: typeof r.fileCount === "number" ? r.fileCount : 0,
    seen: typeof r.seen === "number" ? r.seen : seen
  };
}
var RECENT_MAX = 40;
function pushRecent(list, f, max = RECENT_MAX) {
  const out = [f, ...list.filter((x) => x.path !== f.path)];
  return out.slice(0, max);
}
function mergeRecent(lists, max = 60) {
  const all = [];
  for (const { device, recent } of lists) for (const f of recent) all.push({ ...f, device: device.id, deviceName: device.name, platform: device.platform });
  all.sort((a, b) => b.at - a.at);
  const seen = /* @__PURE__ */ new Set();
  const out = [];
  for (const f of all) {
    const key2 = `${f.device}\0${f.path}`;
    if (seen.has(key2)) continue;
    seen.add(key2);
    out.push(f);
    if (out.length >= max) break;
  }
  return out;
}
function randomId(bytes = 8) {
  const a = new Uint8Array(bytes);
  crypto.getRandomValues(a);
  return Array.from(a, (b) => b.toString(16).padStart(2, "0")).join("");
}
function pairingCode() {
  const a = new Uint32Array(1);
  crypto.getRandomValues(a);
  return String(a[0] % 1e6).padStart(6, "0");
}
function normalizeAddress(raw, port = SYNC_PORT) {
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
function subnetHosts(address) {
  const m = /^(?:https?:\/\/)?(\d+)\.(\d+)\.(\d+)\.(\d+)/.exec(address);
  if (!m) return [];
  const [a, b, c, d] = m.slice(1).map(Number);
  const out = [];
  for (let i = 1; i < 255; i++) out.push(`${a}.${b}.${c}.${i}`);
  out.sort((x, y) => Math.abs(+x.split(".")[3] - d) - Math.abs(+y.split(".")[3] - d));
  return out;
}
function ago(at, now = Date.now()) {
  const s = Math.max(0, Math.round((now - at) / 1e3));
  if (s < 45) return "\u0442\u043E\u043B\u044C\u043A\u043E \u0447\u0442\u043E";
  const m = Math.round(s / 60);
  if (m < 60) return `${m} \u043C\u0438\u043D \u043D\u0430\u0437\u0430\u0434`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} \u0447 \u043D\u0430\u0437\u0430\u0434`;
  const d = Math.round(h / 24);
  return `${d} \u0434\u043D \u043D\u0430\u0437\u0430\u0434`;
}

// src/sync-view.ts
var VIEW_TYPE_SYNC = "folder-hub-sync";
var fresh = () => ({
  v: 1,
  role: "off",
  name: import_obsidian10.Platform.isMobile ? "\u0422\u0435\u043B\u0435\u0444\u043E\u043D" : "\u041F\u041A",
  port: SYNC_PORT,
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
  lastOk: true
});
var ID_KEY = "obsorg-sync-device";
var AUTO_EVERY = 6e4;
var EDIT_DELAY = 2e4;
var MARK_MS = 6e3;
var LOG_MAX = 30;
var CONCURRENCY = 3;
var SyncError = class extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
};
var nodeRequire = (m) => {
  try {
    return import_obsidian10.Platform.isDesktopApp ? window.require?.(m) : null;
  } catch {
    return null;
  }
};
function withTimeout(p, ms, what) {
  return new Promise((resolve, reject) => {
    const t = window.setTimeout(() => reject(new SyncError("net", `${what}: \u043D\u0435\u0442 \u043E\u0442\u0432\u0435\u0442\u0430 ${Math.round(ms / 1e3)} \u0441`)), ms);
    p.then(
      (v) => {
        window.clearTimeout(t);
        resolve(v);
      },
      (e) => {
        window.clearTimeout(t);
        reject(e);
      }
    );
  });
}
var preferFetch = false;
var reply = (status, buf) => ({
  status,
  arrayBuffer: buf,
  get json() {
    return JSON.parse(new TextDecoder().decode(buf));
  }
});
async function viaRequestUrl(o) {
  const r = await (0, import_obsidian10.requestUrl)({ url: o.url, method: o.method, headers: o.headers, body: o.body, contentType: o.contentType, throw: false });
  return reply(r.status, r.arrayBuffer);
}
async function viaFetch(o) {
  const headers = { ...o.headers ?? {} };
  if (o.contentType) headers["content-type"] = o.contentType;
  const r = await window.fetch(o.url, { method: o.method ?? "GET", headers, body: o.body, cache: "no-store" });
  return reply(r.status, await r.arrayBuffer());
}
async function http(o, ms, what = "\u041F\u041A") {
  const first = preferFetch ? viaFetch : viaRequestUrl;
  const second = preferFetch ? viaRequestUrl : viaFetch;
  try {
    return await withTimeout(first(o), ms, what);
  } catch (e) {
    if (!import_obsidian10.Platform.isMobile || e instanceof SyncError && ms < 3e3) throw e;
    try {
      const r = await withTimeout(second(o), ms, what);
      preferFetch = !preferFetch;
      return r;
    } catch {
      throw e;
    }
  }
}
function explain(e) {
  if (e instanceof SyncError) return e.message;
  const msg = String(e?.message ?? e);
  if (/cleartext|CLEARTEXT/i.test(msg)) return "\u0422\u0435\u043B\u0435\u0444\u043E\u043D \u0437\u0430\u043F\u0440\u0435\u0442\u0438\u043B \u043D\u0435\u0437\u0430\u0448\u0438\u0444\u0440\u043E\u0432\u0430\u043D\u043D\u043E\u0435 \u0441\u043E\u0435\u0434\u0438\u043D\u0435\u043D\u0438\u0435 (http) \u2014 \u0441\u043C. \xAB\u0415\u0441\u043B\u0438 \u043D\u0435 \u043F\u043E\u0434\u043A\u043B\u044E\u0447\u0430\u0435\u0442\u0441\u044F\xBB";
  if (/ECONNREFUSED|refused/i.test(msg)) return "\u041F\u041A \u043E\u0442\u043A\u0430\u0437\u0430\u043B \u0432 \u0441\u043E\u0435\u0434\u0438\u043D\u0435\u043D\u0438\u0438: Obsidian \u043D\u0430 \u041F\u041A \u0437\u0430\u043A\u0440\u044B\u0442 \u0438\u043B\u0438 \u0441\u0435\u0440\u0432\u0435\u0440 \u043D\u0435 \u0432\u043A\u043B\u044E\u0447\u0451\u043D";
  if (/EHOSTUNREACH|ENETUNREACH|unreachable|No route/i.test(msg)) return "\u041F\u041A \u043D\u0435\u0434\u043E\u0441\u0442\u0443\u043F\u0435\u043D: \u0443\u0441\u0442\u0440\u043E\u0439\u0441\u0442\u0432\u0430 \u0432 \u0440\u0430\u0437\u043D\u044B\u0445 \u0441\u0435\u0442\u044F\u0445?";
  if (/ETIMEDOUT|timed? ?out/i.test(msg)) return "\u041F\u041A \u043D\u0435 \u043E\u0442\u0432\u0435\u0447\u0430\u0435\u0442: \u0431\u0440\u0430\u043D\u0434\u043C\u0430\u0443\u044D\u0440 Windows \u0438\u043B\u0438 \u0434\u0440\u0443\u0433\u043E\u0439 \u0430\u0434\u0440\u0435\u0441";
  if (/ENOTFOUND|resolve/i.test(msg)) return "\u0410\u0434\u0440\u0435\u0441 \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D \u2014 \u043F\u0440\u043E\u0432\u0435\u0440\u044C\u0442\u0435, \u0447\u0442\u043E \u043E\u043D \u0432\u0432\u0435\u0434\u0451\u043D \u043A\u0430\u043A \u043D\u0430 \u041F\u041A";
  return msg || "\u043D\u0435\u0438\u0437\u0432\u0435\u0441\u0442\u043D\u0430\u044F \u043E\u0448\u0438\u0431\u043A\u0430";
}
function lanAddresses() {
  const os = nodeRequire("os");
  if (!os) return [];
  const out = [];
  const ifs = os.networkInterfaces();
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
var SyncManager = class {
  constructor(plugin) {
    this.plugin = plugin;
    this.st = fresh();
    this.id = "";
    this.loaded = false;
    // Server
    this.server = null;
    this.serverError = "";
    this.listening = false;
    this.addresses = [];
    this.pair = null;
    // Client
    this.running = false;
    this.progress = { done: 0, total: 0, phase: "" };
    this.status = "";
    this.statusOk = true;
    this.pendingDeletes = 0;
    this.allowDeletes = false;
    this.scanned = false;
    this.scanning = false;
    this.writing = /* @__PURE__ */ new Map();
    this.editTimer = null;
    this.saveTimer = null;
    this.views = /* @__PURE__ */ new Set();
    this.statusEl = null;
    this.incomingTimer = null;
  }
  get role() {
    return this.st.role;
  }
  get platform() {
    return import_obsidian10.Platform.isMobile ? "mobile" : "desktop";
  }
  get canServe() {
    return import_obsidian10.Platform.isDesktopApp && !!nodeRequire("http");
  }
  dir() {
    const p = this.plugin;
    return p.manifest.dir ?? (0, import_obsidian10.normalizePath)(`${p.app.vault.configDir}/plugins/${p.manifest.id}`);
  }
  file() {
    return (0, import_obsidian10.normalizePath)(`${this.dir()}/sync-${this.id}.json`);
  }
  /** Per-device id, kept outside data.json so a copied vault doesn't clone it. */
  ensureId() {
    const app = this.plugin.app;
    const raw = app.loadLocalStorage(ID_KEY);
    this.id = typeof raw === "string" && /^[a-z0-9-]{4,64}$/i.test(raw) ? raw : randomId();
    if (this.id !== raw) app.saveLocalStorage(ID_KEY, this.id);
  }
  async load() {
    this.ensureId();
    try {
      const ad = this.plugin.app.vault.adapter;
      if (await ad.exists(this.file())) {
        const raw = JSON.parse(await ad.read(this.file()));
        this.st = { ...fresh(), ...raw, v: 1 };
        const others = {};
        for (const d of Object.values(this.st.others ?? {})) {
          const s = sanitizeDevice(d, 0);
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
    }, 2e3);
  }
  async save() {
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
    const onFile = (f, kind, path = f.path) => {
      if (!(f instanceof import_obsidian10.TFile) || this.isSyncWrite(path) || !safePath(path)) return;
      if (this.st.role === "off") return;
      this.st.recent = pushRecent(this.st.recent, { path, at: Date.now(), kind });
      this.saveSoon();
      this.scheduleEditSync();
      this.refreshViews(false);
    };
    p.registerEvent(p.app.vault.on("modify", (f) => onFile(f, "edit")));
    p.registerEvent(p.app.vault.on("create", (f) => onFile(f, "new")));
    p.registerEvent(p.app.vault.on("delete", (f) => onFile(f, "del")));
    p.registerEvent(
      p.app.vault.on("rename", (f, old) => {
        if (!(f instanceof import_obsidian10.TFile)) return;
        this.st.recent = this.st.recent.filter((r) => r.path !== old);
        onFile(f, "move");
      })
    );
    if (import_obsidian10.Platform.isDesktopApp) {
      this.statusEl = p.addStatusBarItem();
      this.statusEl.addClass("fh-sync-status", "mod-clickable");
      this.statusEl.addEventListener("click", () => void this.plugin.activateSync());
    }
    p.registerInterval(
      window.setInterval(() => {
        if (this.st.role === "client" && this.st.auto && this.st.token && !document.hidden) void this.syncNow(false);
        this.refreshViews(false);
      }, AUTO_EVERY)
    );
    p.registerDomEvent(document, "visibilitychange", () => {
      if (document.hidden || this.st.role !== "client" || !this.st.auto || !this.st.token) return;
      if (Date.now() - this.st.lastSync > 15e3) void this.syncNow(false);
    });
    if (this.st.role === "server") this.startServer();
    if (this.st.role === "client" && this.st.auto && this.st.token) window.setTimeout(() => void this.syncNow(false), 3e3);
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
  isSyncWrite(path) {
    const t = this.writing.get(path);
    if (t === void 0) return false;
    if (Date.now() - t < MARK_MS) return true;
    this.writing.delete(path);
    return false;
  }
  mark(path) {
    const now = Date.now();
    this.writing.set(path, now);
    for (let i = path.lastIndexOf("/"); i > 0; i = path.lastIndexOf("/", i - 1)) this.writing.set(path.slice(0, i), now);
    if (this.writing.size > 5e3) {
      for (const [k, t] of this.writing) if (now - t > MARK_MS) this.writing.delete(k);
    }
  }
  // -------------------------------------------------------------- files
  excludes() {
    return parseExcludes(this.plugin.settings.syncExclude ?? "");
  }
  maxBytes() {
    return Math.max(1, this.plugin.settings.syncMaxMB || 50) * 1024 * 1024;
  }
  allowed(path, size, ex = this.excludes()) {
    return safePath(path) && !excluded(path, ex) && size <= this.maxBytes();
  }
  localFiles() {
    const ex = this.excludes();
    return this.plugin.app.vault.getFiles().filter((f) => this.allowed(f.path, f.stat.size, ex)).map((f) => ({ path: f.path, mtime: f.stat.mtime, size: f.stat.size }));
  }
  async statOf(path) {
    const s = await this.plugin.app.vault.adapter.stat(path);
    if (s) return { mtime: s.mtime, size: s.size };
    const f = this.plugin.app.vault.getAbstractFileByPath(path);
    return f instanceof import_obsidian10.TFile ? { mtime: f.stat.mtime, size: f.stat.size } : { mtime: Date.now(), size: 0 };
  }
  async ensureFolder(path) {
    if (!path) return;
    const v = this.plugin.app.vault;
    const f = v.getAbstractFileByPath(path);
    if (f instanceof import_obsidian10.TFolder) return;
    if (f) throw new Error(`\xAB${path}\xBB \u2014 \u0444\u0430\u0439\u043B, \u0430 \u043D\u0443\u0436\u043D\u0430 \u043F\u0430\u043F\u043A\u0430`);
    await this.ensureFolder(path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "");
    this.mark(path);
    try {
      await v.createFolder(path);
    } catch (e) {
      if (!(v.getAbstractFileByPath(path) instanceof import_obsidian10.TFolder)) throw e;
    }
  }
  /** Writes a file as the sync (keeping the source's mtime) and returns its real stat. */
  async writeLocal(path, data, mtime) {
    const v = this.plugin.app.vault;
    this.mark(path);
    const opts = mtime ? { mtime } : void 0;
    const f = v.getAbstractFileByPath(path);
    if (f instanceof import_obsidian10.TFile) await v.modifyBinary(f, data, opts);
    else {
      if (f) throw new Error(`\xAB${path}\xBB \u2014 \u043F\u0430\u043F\u043A\u0430, \u0430 \u043F\u0440\u0438\u0448\u0451\u043B \u0444\u0430\u0439\u043B`);
      await this.ensureFolder(path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "");
      await v.createBinary(path, data, opts);
    }
    this.mark(path);
    return this.statOf(path);
  }
  async deleteLocal(path) {
    const v = this.plugin.app.vault;
    const f = v.getAbstractFileByPath(path);
    if (!(f instanceof import_obsidian10.TFile)) return;
    this.mark(path);
    await v.trash(f, false);
    let parent = f.parent;
    while (parent && !parent.isRoot() && parent.children.length === 0) {
      const up = parent.parent;
      this.mark(parent.path);
      try {
        await v.trash(parent, false);
      } catch {
        break;
      }
      parent = up;
    }
  }
  isIndexPath(path) {
    const f = this.plugin.app.vault.getAbstractFileByPath(path);
    return f instanceof import_obsidian10.TFile && this.plugin.isIndexNote(f);
  }
  // ---------------------------------------------------------- role, UI
  async setRole(role) {
    if (role === this.st.role) return;
    if (role === "server" && !this.canServe) {
      new import_obsidian10.Notice("\u0421\u0435\u0440\u0432\u0435\u0440 \u0440\u0430\u0431\u043E\u0442\u0430\u0435\u0442 \u0442\u043E\u043B\u044C\u043A\u043E \u0432 Obsidian \u043D\u0430 \u043A\u043E\u043C\u043F\u044C\u044E\u0442\u0435\u0440\u0435");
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
  async rename(name) {
    this.st.name = name.trim().slice(0, 40) || (import_obsidian10.Platform.isMobile ? "\u0422\u0435\u043B\u0435\u0444\u043E\u043D" : "\u041F\u041A");
    this.saveSoon();
    this.refreshViews(false);
  }
  refreshViews(full) {
    this.updateStatus();
    for (const v of this.views) v.refresh(full);
  }
  updateStatus() {
    const el = this.statusEl;
    if (!el) return;
    const s = this.st;
    el.toggle(s.role !== "off" && this.plugin.settings.syncStatusBar !== false);
    el.removeClass("is-error", "is-busy");
    if (s.role === "server") {
      const n = Object.keys(s.paired).length;
      const live = Object.values(s.paired).filter((d) => Date.now() - d.seen < 3 * 6e4).length;
      el.setText(this.listening ? `\u21C5 ${live ? `\u043D\u0430 \u0441\u0432\u044F\u0437\u0438: ${live}` : n ? "\u0436\u0434\u0451\u0442 \u0442\u0435\u043B\u0435\u0444\u043E\u043D" : "\u0441\u0435\u0440\u0432\u0435\u0440"}` : "\u21C5 \u0432\u044B\u043A\u043B");
      el.toggleClass("is-error", !!this.serverError);
      el.setAttr("aria-label", this.serverError || `\u0421\u0438\u043D\u0445\u0440\u043E\u043D\u0438\u0437\u0430\u0446\u0438\u044F: \u044D\u0442\u043E\u0442 \u041F\u041A \u2014 \u0441\u0435\u0440\u0432\u0435\u0440. \u0410\u0434\u0440\u0435\u0441: ${this.addresses[0] ?? "?"}:${s.port}`);
    } else if (s.role === "client") {
      if (this.running) {
        el.setText(`\u21C5 ${this.progress.done}/${this.progress.total || "\u2026"}`);
        el.addClass("is-busy");
      } else el.setText(s.lastSync ? `\u21C5 ${ago(s.lastSync)}` : "\u21C5 \u0435\u0449\u0451 \u043D\u0435 \u0431\u044B\u043B\u043E");
      el.toggleClass("is-error", !s.lastOk);
      el.setAttr("aria-label", this.status || "\u0421\u0438\u043D\u0445\u0440\u043E\u043D\u0438\u0437\u0430\u0446\u0438\u044F");
    }
  }
  log(text, ok = true) {
    this.st.log = [{ at: Date.now(), text, ok }, ...this.st.log].slice(0, LOG_MAX);
    this.saveSoon();
  }
  // ------------------------------------------------------------- server
  startServer() {
    this.serverError = "";
    this.addresses = lanAddresses();
    const http2 = nodeRequire("http");
    if (!http2) {
      this.serverError = "\u0421\u0435\u0440\u0432\u0435\u0440 \u0434\u043E\u0441\u0442\u0443\u043F\u0435\u043D \u0442\u043E\u043B\u044C\u043A\u043E \u0432 Obsidian \u043D\u0430 \u043A\u043E\u043C\u043F\u044C\u044E\u0442\u0435\u0440\u0435";
      return;
    }
    try {
      const srv = http2.createServer((req, res) => {
        this.handle(req, res).catch((e) => this.send(res, 500, { error: explain(e) }));
      });
      srv.on("error", (e) => {
        this.listening = false;
        this.serverError = e.code === "EADDRINUSE" ? `\u041F\u043E\u0440\u0442 ${this.st.port} \u0437\u0430\u043D\u044F\u0442 (\u043C\u043E\u0436\u0435\u0442, Obsidian \u043E\u0442\u043A\u0440\u044B\u0442 \u0434\u0432\u0430\u0436\u0434\u044B). \u0421\u043C\u0435\u043D\u0438\u0442\u0435 \u043F\u043E\u0440\u0442.` : e.code === "EACCES" ? `\u041D\u0435\u0442 \u0434\u043E\u0441\u0442\u0443\u043F\u0430 \u043A \u043F\u043E\u0440\u0442\u0443 ${this.st.port}. \u0421\u043C\u0435\u043D\u0438\u0442\u0435 \u043F\u043E\u0440\u0442.` : e.message ?? String(e);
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
    this.pair = { code: pairingCode(), until: Date.now() + 5 * 6e4, tries: 0 };
    this.addresses = lanAddresses();
    this.refreshViews(true);
  }
  unpair(id) {
    delete this.st.paired[id];
    void this.save();
    this.refreshViews(true);
  }
  send(res, status, body) {
    if (res.headersSent) {
      try {
        res.end();
      } catch {
      }
      return;
    }
    const data = JSON.stringify(body);
    res.writeHead(status, {
      "Content-Type": "application/json; charset=utf-8",
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "no-store"
    });
    res.end(data);
  }
  readBody(req, limit) {
    return new Promise((resolve, reject) => {
      const chunks = [];
      let size = 0;
      req.on("data", (c) => {
        size += c.length;
        if (size > limit) {
          reject(new SyncError("server", "\u0441\u043B\u0438\u0448\u043A\u043E\u043C \u0431\u043E\u043B\u044C\u0448\u043E\u0439 \u0444\u0430\u0439\u043B"));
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
  async readJson(req) {
    const buf = await this.readBody(req, 8 * 1024 * 1024);
    try {
      const v = JSON.parse(new TextDecoder().decode(buf));
      return v && typeof v === "object" ? v : {};
    } catch {
      return {};
    }
  }
  async handle(req, res) {
    const url = new URL(req.url ?? "/", "http://local");
    const method = String(req.method ?? "GET").toUpperCase();
    if (method === "OPTIONS") {
      res.writeHead(204, {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Headers": "content-type, x-obsorg-id, x-obsorg-token",
        "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE",
        "Access-Control-Allow-Private-Network": "true",
        "Access-Control-Max-Age": "600"
      });
      res.end();
      return;
    }
    const route = url.pathname;
    if (route === "/ping") return this.send(res, 200, { app: "obsorg", v: PROTOCOL, id: this.id, name: this.st.name });
    if (this.st.role !== "server") return this.send(res, 503, { error: "\u0441\u0438\u043D\u0445\u0440\u043E\u043D\u0438\u0437\u0430\u0446\u0438\u044F \u043D\u0430 \u041F\u041A \u0432\u044B\u043A\u043B\u044E\u0447\u0435\u043D\u0430" });
    if (route === "/pair" && method === "POST") return this.handlePair(req, res);
    const id = String(req.headers["x-obsorg-id"] ?? "");
    const token = String(req.headers["x-obsorg-token"] ?? "");
    const dev = this.st.paired[id];
    if (!dev || !token || dev.token !== token) return this.send(res, 401, { error: "\u0443\u0441\u0442\u0440\u043E\u0439\u0441\u0442\u0432\u043E \u043D\u0435 \u043F\u043E\u0434\u043A\u043B\u044E\u0447\u0435\u043D\u043E" });
    dev.seen = Date.now();
    this.updateStatus();
    const path = url.searchParams.get("path") ?? "";
    const v = this.plugin.app.vault;
    if (route === "/manifest" && method === "GET") {
      return this.send(res, 200, { id: this.id, name: this.st.name, files: this.localFiles() });
    }
    if (route === "/file") {
      if (!safePath(path) || excluded(path, this.excludes())) return this.send(res, 400, { error: "\u043D\u0435\u0434\u043E\u043F\u0443\u0441\u0442\u0438\u043C\u044B\u0439 \u043F\u0443\u0442\u044C" });
      if (method === "GET") {
        const f = v.getAbstractFileByPath(path);
        if (!(f instanceof import_obsidian10.TFile)) return this.send(res, 404, { error: "\u043D\u0435\u0442 \u0442\u0430\u043A\u043E\u0433\u043E \u0444\u0430\u0439\u043B\u0430" });
        const data = await v.readBinary(f);
        res.writeHead(200, {
          "Content-Type": "application/octet-stream",
          "Content-Length": data.byteLength,
          "X-Mtime": String(f.stat.mtime),
          "Access-Control-Allow-Origin": "*"
        });
        res.end(new Uint8Array(data));
        return;
      }
      if (method === "PUT") {
        const data = await this.readBody(req, this.maxBytes() + 1024);
        const mtime = Number(url.searchParams.get("mtime")) || void 0;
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
    this.send(res, 404, { error: "\u043D\u0435\u0442 \u0442\u0430\u043A\u043E\u0433\u043E \u0430\u0434\u0440\u0435\u0441\u0430" });
  }
  /** Files arrived from a device: show it in the panel soon (once per burst). */
  noteIncoming(dev) {
    if (this.incomingTimer !== null) window.clearTimeout(this.incomingTimer);
    this.incomingTimer = window.setTimeout(() => {
      this.incomingTimer = null;
      this.refreshViews(false);
    }, 1500);
    void dev;
  }
  async handlePair(req, res) {
    const b = await this.readJson(req);
    const p = this.pair;
    if (!p || Date.now() > p.until) return this.send(res, 403, { error: "\u041A\u043E\u0434 \u0443\u0441\u0442\u0430\u0440\u0435\u043B. \u041D\u0430 \u041F\u041A \u043D\u0430\u0436\u043C\u0438\u0442\u0435 \xAB\u041F\u043E\u0434\u043A\u043B\u044E\u0447\u0438\u0442\u044C \u0442\u0435\u043B\u0435\u0444\u043E\u043D\xBB \u0435\u0449\u0451 \u0440\u0430\u0437." });
    if (String(b.code ?? "").trim() !== p.code) {
      p.tries++;
      if (p.tries >= 5) this.pair = null;
      this.refreshViews(true);
      return this.send(res, 403, { error: p.tries >= 5 ? "\u0421\u043B\u0438\u0448\u043A\u043E\u043C \u043C\u043D\u043E\u0433\u043E \u043F\u043E\u043F\u044B\u0442\u043E\u043A \u2014 \u043F\u043E\u043B\u0443\u0447\u0438\u0442\u0435 \u043D\u043E\u0432\u044B\u0439 \u043A\u043E\u0434 \u043D\u0430 \u041F\u041A." : "\u041D\u0435\u0432\u0435\u0440\u043D\u044B\u0439 \u043A\u043E\u0434." });
    }
    let id = typeof b.id === "string" && /^[a-z0-9-]{4,64}$/i.test(b.id) ? b.id : randomId();
    if (id === this.id) id = randomId();
    const name = typeof b.name === "string" && b.name.trim() ? b.name.trim().slice(0, 40) : "\u0422\u0435\u043B\u0435\u0444\u043E\u043D";
    const token = randomId(16);
    this.st.paired[id] = { id, name, platform: b.platform === "desktop" ? "desktop" : "mobile", token, added: Date.now(), seen: Date.now() };
    this.pair = null;
    await this.save();
    new import_obsidian10.Notice(`\u21C5 \u041F\u043E\u0434\u043A\u043B\u044E\u0447\u0435\u043D\u043E: ${name}`);
    this.refreshViews(true);
    this.send(res, 200, { token, id, serverId: this.id, serverName: this.st.name });
  }
  /** Statistics, recent files and the resident travel with every sync. */
  handleState(b, dev, res) {
    const now = Date.now();
    const peek = b.peek === true;
    const info = sanitizeDevice({ ...b, id: dev.id, seen: now }, now);
    if (info && !peek) {
      dev.name = info.name;
      this.st.others[dev.id] = info;
    }
    const theirAt = typeof b.survivorAt === "number" ? b.survivorAt : 0;
    if (!peek && "survivor" in b && theirAt > this.st.survivorAt) this.plugin.survivor.adopt(b.survivor, theirAt);
    const me = {
      id: this.id,
      name: this.st.name,
      platform: "desktop",
      wordStats: trimStats(this.plugin.localStats),
      recent: this.st.recent,
      fileCount: this.localFiles().length,
      seen: now
    };
    const devices = [me, ...Object.values(this.st.others).filter((d) => d.id !== dev.id)];
    const out = { devices, survivorAt: this.st.survivorAt, serverId: this.id };
    if (this.st.survivorAt > theirAt) out.survivor = this.plugin.survivor.toJSON() ?? null;
    if (!peek) {
      this.saveSoon();
      this.plugin.recombine();
      this.refreshViews(false);
    }
    this.send(res, 200, out);
  }
  // ------------------------------------------------------------- client
  headers() {
    return { "x-obsorg-id": this.id, "x-obsorg-token": this.st.token };
  }
  async call(method, path, body, json = false, timeout = 3e4) {
    const base = this.st.address;
    if (!base) throw new SyncError("net", "\u043D\u0435 \u0443\u043A\u0430\u0437\u0430\u043D \u0430\u0434\u0440\u0435\u0441 \u041F\u041A");
    let res;
    try {
      res = await http(
        {
          url: base + path,
          method,
          headers: this.headers(),
          body,
          contentType: body === void 0 ? void 0 : json ? "application/json" : "application/octet-stream"
        },
        timeout
      );
    } catch (e) {
      if (e instanceof SyncError) throw e;
      throw new SyncError("net", explain(e));
    }
    if (res.status === 401) throw new SyncError("auth", "\u041F\u041A \u043D\u0435 \u0443\u0437\u043D\u0430\u043B \u044D\u0442\u043E \u0443\u0441\u0442\u0440\u043E\u0439\u0441\u0442\u0432\u043E \u2014 \u043F\u043E\u0434\u043A\u043B\u044E\u0447\u0438\u0442\u0435 \u0435\u0433\u043E \u0437\u0430\u043D\u043E\u0432\u043E (\u043D\u043E\u0432\u044B\u0439 \u043A\u043E\u0434 \u043D\u0430 \u041F\u041A)");
    if (res.status >= 400) {
      let msg = `\u043E\u0448\u0438\u0431\u043A\u0430 ${res.status}`;
      try {
        msg = res.json?.error ?? msg;
      } catch {
      }
      throw new SyncError("server", msg);
    }
    return res;
  }
  /** "Проверить связь": ping with a detailed answer. */
  async check(address = this.st.address) {
    const base = normalizeAddress(address, this.st.port);
    if (!base) return { ok: false, text: "\u0412\u0432\u0435\u0434\u0438\u0442\u0435 \u0430\u0434\u0440\u0435\u0441 \u041F\u041A, \u043D\u0430\u043F\u0440\u0438\u043C\u0435\u0440 192.168.43.17" };
    const t0 = Date.now();
    try {
      const res = await http({ url: `${base}/ping` }, 6e3);
      let j = {};
      try {
        j = res.json;
      } catch {
      }
      if (res.status !== 200 || j?.app !== "obsorg") return { ok: false, text: `\u041F\u043E \u0430\u0434\u0440\u0435\u0441\u0443 ${base} \u043E\u0442\u0432\u0435\u0447\u0430\u0435\u0442 \u043D\u0435 ObsOrg (\u043A\u043E\u0434 ${res.status})` };
      return { ok: true, text: `\u0421\u0432\u044F\u0437\u044C \u0435\u0441\u0442\u044C: \xAB${j.name}\xBB, ${Date.now() - t0} \u043C\u0441${preferFetch ? " (\u0447\u0435\u0440\u0435\u0437 \u0437\u0430\u043F\u0430\u0441\u043D\u043E\u0439 \u043A\u0430\u043D\u0430\u043B)" : ""}` };
    } catch (e) {
      return { ok: false, text: explain(e) };
    }
  }
  async pairWith(address, code) {
    const base = normalizeAddress(address, this.st.port);
    if (!base) {
      this.setStatus("\u0412\u0432\u0435\u0434\u0438\u0442\u0435 \u0430\u0434\u0440\u0435\u0441 \u041F\u041A, \u043D\u0430\u043F\u0440\u0438\u043C\u0435\u0440 192.168.43.17", false);
      return false;
    }
    this.setStatus("\u041F\u043E\u0434\u043A\u043B\u044E\u0447\u0430\u044E\u0441\u044C\u2026", true);
    try {
      const res = await http(
        {
          url: `${base}/pair`,
          method: "POST",
          contentType: "application/json",
          body: JSON.stringify({ code: code.trim(), id: this.id, name: this.st.name, platform: this.platform })
        },
        1e4
      );
      let j = {};
      try {
        j = res.json;
      } catch {
      }
      if (res.status !== 200 || !j?.token) {
        this.setStatus(j?.error ?? `\u041F\u041A \u043E\u0442\u0432\u0435\u0442\u0438\u043B \u043E\u0448\u0438\u0431\u043A\u043E\u0439 ${res.status}`, false);
        return false;
      }
      if (j.id && j.id !== this.id) {
        this.id = j.id;
        this.plugin.app.saveLocalStorage(ID_KEY, this.id);
      }
      const sameServer = this.st.serverId === j.serverId;
      Object.assign(this.st, {
        role: "client",
        address: base,
        token: j.token,
        serverId: j.serverId ?? "",
        serverName: j.serverName ?? "\u041F\u041A"
      });
      if (!sameServer) {
        this.st.base = {};
        this.st.others = {};
        this.st.deduped = false;
      }
      this.scanned = false;
      await this.save();
      this.log(`\u041F\u043E\u0434\u043A\u043B\u044E\u0447\u0435\u043D\u043E \u043A \xAB${this.st.serverName}\xBB`);
      this.setStatus(`\u041F\u043E\u0434\u043A\u043B\u044E\u0447\u0435\u043D\u043E \u043A \xAB${this.st.serverName}\xBB. \u041F\u0435\u0440\u0432\u0430\u044F \u0441\u0438\u043D\u0445\u0440\u043E\u043D\u0438\u0437\u0430\u0446\u0438\u044F\u2026`, true);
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
  setStatus(text, ok) {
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
  async findServer() {
    if (this.scanning || !this.st.serverId) return false;
    const hosts = subnetHosts(this.st.address.replace(/^https?:\/\//, ""));
    if (!hosts.length) return false;
    this.scanning = true;
    this.setStatus("\u0418\u0449\u0443 \u041F\u041A \u0432 \u0441\u0435\u0442\u0438\u2026", true);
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
              if (r.json?.id === want) found = base;
            } catch {
            }
          })
        );
        this.progress = { done: Math.min(hosts.length, i + 24), total: hosts.length, phase: "\u043F\u043E\u0438\u0441\u043A" };
        this.refreshViews(false);
      }
    } finally {
      this.scanning = false;
    }
    if (!found) {
      this.setStatus("\u041F\u041A \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D \u0432 \u044D\u0442\u043E\u0439 \u0441\u0435\u0442\u0438. \u041F\u0440\u043E\u0432\u0435\u0440\u044C\u0442\u0435, \u0447\u0442\u043E Obsidian \u043D\u0430 \u041F\u041A \u043E\u0442\u043A\u0440\u044B\u0442, \u0438 \u0432\u0432\u0435\u0434\u0438\u0442\u0435 \u0430\u0434\u0440\u0435\u0441 \u0432\u0440\u0443\u0447\u043D\u0443\u044E.", false);
      return false;
    }
    this.st.address = found;
    await this.save();
    this.log(`\u041F\u041A \u043D\u0430\u0448\u0451\u043B\u0441\u044F \u043F\u043E \u043D\u043E\u0432\u043E\u043C\u0443 \u0430\u0434\u0440\u0435\u0441\u0443 ${found.replace(/^http:\/\//, "")}`);
    this.setStatus(`\u041F\u041A \u043D\u0430\u0439\u0434\u0435\u043D: ${found.replace(/^http:\/\//, "")}`, true);
    this.refreshViews(true);
    return true;
  }
  async syncNow(manual) {
    const s = this.st;
    if (s.role !== "client" || !s.token) {
      if (manual) new import_obsidian10.Notice("\u0421\u043D\u0430\u0447\u0430\u043B\u0430 \u043F\u043E\u0434\u043A\u043B\u044E\u0447\u0438\u0442\u0435 \u044D\u0442\u043E \u0443\u0441\u0442\u0440\u043E\u0439\u0441\u0442\u0432\u043E \u043A \u041F\u041A");
      return;
    }
    if (this.running) return;
    this.running = true;
    const t0 = Date.now();
    this.progress = { done: 0, total: 0, phase: "\u0441\u043F\u0438\u0441\u043E\u043A \u0444\u0430\u0439\u043B\u043E\u0432" };
    this.setStatus("\u0421\u0438\u043D\u0445\u0440\u043E\u043D\u0438\u0437\u0430\u0446\u0438\u044F\u2026", true);
    let conflicts = 0;
    let merged = 0;
    try {
      const man = (await this.call("GET", "/manifest")).json;
      if (man?.name && man.name !== s.serverName) s.serverName = man.name;
      const ex = this.excludes();
      const remote = (man?.files ?? []).filter((f) => f && typeof f.mtime === "number" && this.allowed(f.path, f.size, ex));
      const local = this.localFiles();
      let plan = planSync(local, remote, s.base);
      const sus = suspiciousDeletes(plan, s.base);
      if (sus && !this.allowDeletes) {
        this.pendingDeletes = sus;
        plan = plan.filter((a) => a.kind !== "deleteLocal" && a.kind !== "deleteRemote");
        new import_obsidian10.Notice(`\u21C5 \u0421\u0438\u043D\u0445\u0440\u043E\u043D\u0438\u0437\u0430\u0446\u0438\u044F \u0445\u043E\u0447\u0435\u0442 \u0443\u0434\u0430\u043B\u0438\u0442\u044C ${sus} ${pluralRu(sus, ["\u0444\u0430\u0439\u043B", "\u0444\u0430\u0439\u043B\u0430", "\u0444\u0430\u0439\u043B\u043E\u0432"])}. \u041F\u043E\u0434\u0442\u0432\u0435\u0440\u0434\u0438\u0442\u0435 \u0432 \u043F\u0430\u043D\u0435\u043B\u0438 \u0441\u0438\u043D\u0445\u0440\u043E\u043D\u0438\u0437\u0430\u0446\u0438\u0438.`, 1e4);
      }
      this.allowDeletes = false;
      const sum = summarizePlan(plan);
      const quick = plan.filter((a) => a.kind === "adopt" || a.kind === "forget");
      const work = plan.filter((a) => a.kind !== "adopt" && a.kind !== "forget");
      for (const a of quick) {
        if (a.kind === "adopt") s.base[a.path] = { lm: a.local.mtime, ls: a.local.size, rm: a.remote.mtime, rs: a.remote.size };
        else delete s.base[a.path];
      }
      this.progress = { done: 0, total: work.length, phase: "\u0444\u0430\u0439\u043B\u044B" };
      const errors = [];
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
      this.progress.phase = "\u0441\u0442\u0430\u0442\u0438\u0441\u0442\u0438\u043A\u0430";
      await this.exchangeState();
      s.lastSync = Date.now();
      s.lastOk = errors.length === 0;
      const parts = [];
      if (sum.up) parts.push(`\u2191${sum.up}`);
      if (sum.down) parts.push(`\u2193${sum.down}`);
      if (sum.delLocal + sum.delRemote) parts.push(`\u2715${sum.delLocal + sum.delRemote}`);
      if (merged) parts.push(`\u0441\u043B\u0438\u0442\u043E ${merged}`);
      if (conflicts) parts.push(`\u043A\u043E\u043D\u0444\u043B\u0438\u043A\u0442\u043E\u0432 ${conflicts}`);
      const secs = ((Date.now() - t0) / 1e3).toFixed(1);
      if (parts.length || errors.length || manual) this.log(`${parts.join(" ") || "\u0432\u0441\u0451 \u0441\u043E\u0432\u043F\u0430\u0434\u0430\u0435\u0442"} \xB7 ${secs} \u0441${errors.length ? ` \xB7 \u043E\u0448\u0438\u0431\u043E\u043A ${errors.length}` : ""}`, !errors.length);
      if (errors.length) {
        console.warn("ObsOrg sync errors", errors);
        this.log(errors.slice(0, 3).join("; "), false);
      }
      this.setStatus(errors.length ? `\u0413\u043E\u0442\u043E\u0432\u043E \u0441 \u043E\u0448\u0438\u0431\u043A\u0430\u043C\u0438 (${errors.length}) \u2014 \u0441\u043C. \u0436\u0443\u0440\u043D\u0430\u043B` : `\u0413\u043E\u0442\u043E\u0432\u043E: ${parts.join(" ") || "\u0432\u0441\u0451 \u0441\u043E\u0432\u043F\u0430\u0434\u0430\u0435\u0442"}`, !errors.length);
      if (conflicts) new import_obsidian10.Notice(`\u21C5 \u041A\u043E\u043D\u0444\u043B\u0438\u043A\u0442\u043E\u0432: ${conflicts}. \u041E\u0431\u0435 \u0432\u0435\u0440\u0441\u0438\u0438 \u0441\u043E\u0445\u0440\u0430\u043D\u0435\u043D\u044B \u2014 \u0441\u043C. \u043F\u0430\u043D\u0435\u043B\u044C \u0441\u0438\u043D\u0445\u0440\u043E\u043D\u0438\u0437\u0430\u0446\u0438\u0438.`, 8e3);
      else if (manual) new import_obsidian10.Notice(`\u21C5 ${parts.join(" ") || "\u0412\u0441\u0451 \u0441\u043E\u0432\u043F\u0430\u0434\u0430\u0435\u0442"}`);
    } catch (e) {
      s.lastOk = false;
      const text = explain(e);
      this.log(text, false);
      this.setStatus(text, false);
      if (manual) new import_obsidian10.Notice(`\u21C5 ${text}`, 8e3);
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
  async getRemote(path) {
    const res = await this.call("GET", `/file?path=${encodeURIComponent(path)}`, void 0, false, 12e4);
    return res.arrayBuffer;
  }
  async putRemote(path, data, mtime) {
    const res = await this.call("PUT", `/file?path=${encodeURIComponent(path)}&mtime=${mtime}`, data, false, 12e4);
    const j = res.json;
    return { mtime: j.mtime, size: j.size };
  }
  async readLocal(path) {
    const v = this.plugin.app.vault;
    const f = v.getAbstractFileByPath(path);
    if (!(f instanceof import_obsidian10.TFile)) throw new Error("\u0444\u0430\u0439\u043B \u043F\u0440\u043E\u043F\u0430\u043B");
    const data = await v.readBinary(f);
    return { data, mtime: f.stat.mtime, size: data.byteLength };
  }
  async upload(path) {
    const l = await this.readLocal(path);
    const r = await this.putRemote(path, l.data, l.mtime);
    this.st.base[path] = { lm: l.mtime, ls: l.size, rm: r.mtime, rs: r.size };
  }
  async download(path, remote, data) {
    const buf = data ?? await this.getRemote(path);
    const l = await this.writeLocal(path, buf, remote.mtime);
    this.st.base[path] = { lm: l.mtime, ls: l.size, rm: remote.mtime, rs: remote.size };
  }
  async apply(a) {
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
  async resolve(path, remote) {
    const s = this.st;
    const rbuf = await this.getRemote(path);
    const l = await this.readLocal(path);
    if (bytesEqual(rbuf, l.data)) {
      s.base[path] = { lm: l.mtime, ls: l.size, rm: remote.mtime, rs: remote.size };
      return "ok";
    }
    const remoteNewer = remote.mtime > l.mtime;
    if (path.endsWith(".md")) {
      const dec = new TextDecoder();
      const lt = dec.decode(l.data);
      const rt = dec.decode(rbuf);
      const m = mergeText(lt, rt);
      if (m !== null) {
        if (m === rt) await this.download(path, remote, rbuf);
        else await this.upload(path);
        return "merged";
      }
    }
    if (this.isIndexPath(path) || isConflictCopy(path)) {
      if (remoteNewer) await this.download(path, remote, rbuf);
      else await this.upload(path);
      return "ok";
    }
    const v = this.plugin.app.vault;
    const taken = (p) => !!v.getAbstractFileByPath(p);
    let copy;
    if (remoteNewer) {
      copy = conflictName(path, s.name, new Date(l.mtime), taken);
      await this.writeLocal(copy, l.data, l.mtime);
      await this.download(path, remote, rbuf);
    } else {
      copy = conflictName(path, s.serverName || "\u041F\u041A", new Date(remote.mtime), taken);
      await this.upload(path);
      await this.writeLocal(copy, rbuf, remote.mtime);
    }
    await this.upload(copy);
    s.conflicts = [{ path: copy, at: Date.now() }, ...s.conflicts.filter((c) => c.path !== copy)].slice(0, 50);
    this.log(`\u041A\u043E\u043D\u0444\u043B\u0438\u043A\u0442: ${path} \u2192 \u043A\u043E\u043F\u0438\u044F \xAB${copy.split("/").pop()}\xBB`, false);
    return "conflict";
  }
  /** Swaps statistics, recent files and the resident with the PC. */
  async exchangeState() {
    const s = this.st;
    const p = this.plugin;
    const body = () => ({
      id: this.id,
      name: s.name,
      platform: this.platform,
      wordStats: trimStats(p.localStats),
      recent: s.recent,
      fileCount: this.localFiles().length,
      survivor: p.survivor.toJSON() ?? null,
      survivorAt: s.survivorAt
    });
    if (!s.deduped) {
      const peek = (await this.call("POST", "/state", JSON.stringify({ ...body(), peek: true }), true)).json;
      const theirs = combineStats((peek?.devices ?? []).map((d) => sanitizeDevice(d, 0)?.wordStats ?? {}));
      const { stats, dropped } = dedupStats(p.localStats, theirs);
      if (dropped) {
        p.localStats = stats;
        this.log(`\u041E\u0431\u0449\u0430\u044F \u0441\u0442\u0430\u0442\u0438\u0441\u0442\u0438\u043A\u0430: ${dropped} ${pluralRu(dropped, ["\u0434\u0435\u043D\u044C", "\u0434\u043D\u044F", "\u0434\u043D\u0435\u0439"])} \u0441\u043E\u0432\u043F\u0430\u043B\u0438 \u0441 \u041F\u041A \u0438 \u043F\u043E\u0441\u0447\u0438\u0442\u0430\u043D\u044B \u043E\u0434\u0438\u043D \u0440\u0430\u0437`);
        void p.persist();
      }
      s.deduped = true;
    }
    const res = (await this.call("POST", "/state", JSON.stringify(body()), true)).json;
    const now = Date.now();
    const others = {};
    for (const d of res?.devices ?? []) {
      const info = sanitizeDevice(d, now);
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
  devices() {
    const me = {
      id: this.id,
      name: this.st.name,
      platform: this.platform,
      wordStats: this.plugin.localStats,
      recent: this.st.recent,
      fileCount: this.plugin.app.vault.getFiles().length,
      seen: Date.now()
    };
    const rest = Object.values(this.st.others).sort((a, b) => b.seen - a.seen);
    return [me, ...rest];
  }
};
var COLORS = 4;
var SyncView = class extends import_obsidian10.ItemView {
  constructor(leaf, plugin) {
    super(leaf);
    this.plugin = plugin;
    this.filter = "all";
    this.draftAddress = "";
    this.draftCode = "";
    this.checkText = "";
    this.checkOk = true;
  }
  getViewType() {
    return VIEW_TYPE_SYNC;
  }
  getDisplayText() {
    return "\u0421\u0438\u043D\u0445\u0440\u043E\u043D\u0438\u0437\u0430\u0446\u0438\u044F";
  }
  getIcon() {
    return "refresh-cw";
  }
  get m() {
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
  refresh(full) {
    if (full || !this.formEl) {
      this.contentEl.empty();
      const head = this.contentEl.createDiv({ cls: "fh-sync-head" });
      (0, import_obsidian10.setIcon)(head.createSpan({ cls: "fh-sync-head-icon" }), "refresh-cw");
      head.createDiv({ cls: "fh-sync-title", text: "\u0421\u0438\u043D\u0445\u0440\u043E\u043D\u0438\u0437\u0430\u0446\u0438\u044F \u041F\u041A \u2194 \u0442\u0435\u043B\u0435\u0444\u043E\u043D" });
      this.formEl = this.contentEl.createDiv({ cls: "fh-sync-form" });
      this.liveEl = this.contentEl.createDiv({ cls: "fh-sync-live" });
      this.renderForm();
    }
    this.renderStatus();
    this.renderLive();
  }
  card(parent, title, icon) {
    const c = parent.createDiv({ cls: "fh-sync-card" });
    const h = c.createDiv({ cls: "fh-sync-card-head" });
    (0, import_obsidian10.setIcon)(h.createSpan({ cls: "fh-sync-card-icon" }), icon);
    h.createSpan({ text: title });
    return c;
  }
  button(parent, text, icon, onClick, cta = false) {
    const b = parent.createEl("button", { cls: `fh-sync-btn${cta ? " mod-cta" : ""}` });
    (0, import_obsidian10.setIcon)(b.createSpan({ cls: "fh-sync-btn-icon" }), icon);
    b.createSpan({ text });
    b.addEventListener("click", onClick);
    return b;
  }
  renderForm() {
    const m = this.m;
    const s = m.st;
    const el = this.formEl;
    el.empty();
    const seg = el.createDiv({ cls: "fh-seg fh-sync-roles" });
    const roles = [
      ["server", "\u041F\u041A \u2014 \u0433\u043B\u0430\u0432\u043D\u044B\u0439", "monitor"],
      ["client", "\u041F\u043E\u0434\u043A\u043B\u044E\u0447\u0438\u0442\u044C\u0441\u044F \u043A \u041F\u041A", "smartphone"],
      ["off", "\u0412\u044B\u043A\u043B\u044E\u0447\u0435\u043D\u043E", "power"]
    ];
    for (const [role, label, icon] of roles) {
      if (role === "server" && !m.canServe && s.role !== "server") continue;
      const b = seg.createEl("button", { cls: `fh-seg-btn${s.role === role ? " is-active" : ""}` });
      (0, import_obsidian10.setIcon)(b.createSpan({ cls: "fh-seg-icon" }), icon);
      b.createSpan({ text: label });
      b.addEventListener("click", () => void m.setRole(role));
    }
    const nameRow = el.createDiv({ cls: "fh-sync-row" });
    nameRow.createSpan({ cls: "fh-sync-label", text: "\u042D\u0442\u043E \u0443\u0441\u0442\u0440\u043E\u0439\u0441\u0442\u0432\u043E:" });
    const name = nameRow.createEl("input", { type: "text", cls: "fh-sync-input", value: s.name });
    name.addEventListener("change", () => void m.rename(name.value));
    if (s.role === "off") {
      const c = this.card(el, "\u041A\u0430\u043A \u044D\u0442\u043E \u0440\u0430\u0431\u043E\u0442\u0430\u0435\u0442", "info");
      c.createEl("p", {
        text: "\u0411\u0435\u0437 \u043E\u0442\u0434\u0435\u043B\u044C\u043D\u044B\u0445 \u043F\u0440\u0438\u043B\u043E\u0436\u0435\u043D\u0438\u0439: Obsidian \u043D\u0430 \u041F\u041A \u0441\u0442\u0430\u043D\u043E\u0432\u0438\u0442\u0441\u044F \u043C\u0430\u043B\u0435\u043D\u044C\u043A\u0438\u043C \u0441\u0435\u0440\u0432\u0435\u0440\u043E\u043C \u0432 \u0434\u043E\u043C\u0430\u0448\u043D\u0435\u0439 \u0441\u0435\u0442\u0438, \u0430 \u0442\u0435\u043B\u0435\u0444\u043E\u043D \u043F\u043E\u0434\u043A\u043B\u044E\u0447\u0430\u0435\u0442\u0441\u044F \u043A \u043D\u0435\u043C\u0443 \u043F\u043E \u043A\u043E\u0434\u0443. \u0420\u0430\u0431\u043E\u0442\u0430\u0435\u0442 \u0438 \u0447\u0435\u0440\u0435\u0437 \u0442\u043E\u0447\u043A\u0443 \u0434\u043E\u0441\u0442\u0443\u043F\u0430 \u0442\u0435\u043B\u0435\u0444\u043E\u043D\u0430 \u2014 \u041F\u041A \u0438 \u0442\u0435\u043B\u0435\u0444\u043E\u043D \u0442\u043E\u0433\u0434\u0430 \u0432 \u043E\u0434\u043D\u043E\u0439 \u0441\u0435\u0442\u0438."
      });
      const ol = c.createEl("ol", { cls: "fh-sync-steps" });
      ol.createEl("li", { text: "\u041D\u0430 \u041F\u041A: \xAB\u041F\u041A \u2014 \u0433\u043B\u0430\u0432\u043D\u044B\u0439\xBB \u2192 \xAB\u041F\u043E\u0434\u043A\u043B\u044E\u0447\u0438\u0442\u044C \u0442\u0435\u043B\u0435\u0444\u043E\u043D\xBB." });
      ol.createEl("li", { text: "\u041D\u0430 \u0442\u0435\u043B\u0435\u0444\u043E\u043D\u0435: \xAB\u041F\u043E\u0434\u043A\u043B\u044E\u0447\u0438\u0442\u044C\u0441\u044F \u043A \u041F\u041A\xBB, \u0432\u0432\u0435\u0441\u0442\u0438 \u0430\u0434\u0440\u0435\u0441 \u0438 6 \u0446\u0438\u0444\u0440 \u0441 \u044D\u043A\u0440\u0430\u043D\u0430 \u041F\u041A." });
      ol.createEl("li", { text: "\u0414\u0430\u043B\u044C\u0448\u0435 \u0432\u0441\u0451 \u0441\u0430\u043C\u043E: \u043F\u0440\u0438 \u043E\u0442\u043A\u0440\u044B\u0442\u0438\u0438 Obsidian, \u043A\u0430\u0436\u0434\u0443\u044E \u043C\u0438\u043D\u0443\u0442\u0443 \u0438 \u0447\u0435\u0440\u0435\u0437 20 \u0441 \u043F\u043E\u0441\u043B\u0435 \u043F\u0440\u0430\u0432\u043E\u043A." });
      c.createEl("p", { cls: "fh-sync-muted", text: "\u0421\u0447\u0451\u0442\u0447\u0438\u043A \u0441\u043B\u043E\u0432, \u0441\u0435\u0440\u0438\u0438, \u043A\u043E\u0441\u0442\u0451\u0440 \u0438 \u0436\u0438\u043B\u0435\u0446 \u2014 \u043E\u0431\u0449\u0438\u0435: \u0432\u044B \u043E\u0434\u0438\u043D \u0447\u0435\u043B\u043E\u0432\u0435\u043A \u043D\u0430 \u0432\u0441\u0435\u0445 \u0443\u0441\u0442\u0440\u043E\u0439\u0441\u0442\u0432\u0430\u0445." });
    } else if (s.role === "server") this.renderServerForm(el);
    else this.renderClientForm(el);
    this.renderGuide(el);
  }
  renderServerForm(el) {
    const m = this.m;
    const s = m.st;
    const c = this.card(el, "\u042D\u0442\u043E\u0442 \u041F\u041A \u2014 \u0433\u043B\u0430\u0432\u043D\u044B\u0439", "monitor");
    const st = c.createDiv({ cls: "fh-sync-server-state" });
    if (m.serverError) {
      st.addClass("is-error");
      st.setText(`\u26A0 ${m.serverError}`);
    } else if (m.listening) {
      st.addClass("is-ok");
      st.setText("\u25CF \u0421\u0435\u0440\u0432\u0435\u0440 \u0440\u0430\u0431\u043E\u0442\u0430\u0435\u0442, \u043F\u043E\u043A\u0430 \u043E\u0442\u043A\u0440\u044B\u0442 Obsidian");
    } else st.setText("\u2026 \u0437\u0430\u043F\u0443\u0441\u043A \u0441\u0435\u0440\u0432\u0435\u0440\u0430");
    const addr = c.createDiv({ cls: "fh-sync-addr" });
    addr.createDiv({ cls: "fh-sync-muted", text: "\u0410\u0434\u0440\u0435\u0441 \u0434\u043B\u044F \u0442\u0435\u043B\u0435\u0444\u043E\u043D\u0430:" });
    const list = m.addresses.length ? m.addresses : ["\u043D\u0435 \u043D\u0430\u0448\u0451\u043B \u0441\u0435\u0442\u044C \u2014 \u043F\u043E\u0434\u043A\u043B\u044E\u0447\u0438\u0442\u0435 \u041F\u041A \u043A \u0442\u043E\u0447\u043A\u0435 \u0434\u043E\u0441\u0442\u0443\u043F\u0430"];
    list.slice(0, 3).forEach((ip, i) => {
      const row = addr.createDiv({ cls: `fh-sync-ip${i === 0 ? " is-main" : ""}`, text: m.addresses.length ? ip : ip });
      if (m.addresses.length && s.port !== SYNC_PORT) row.appendText(`:${s.port}`);
    });
    if (m.pair && Date.now() < m.pair.until) {
      const box = c.createDiv({ cls: "fh-sync-code" });
      box.createDiv({ cls: "fh-sync-muted", text: "\u041A\u043E\u0434 \u0434\u043B\u044F \u0442\u0435\u043B\u0435\u0444\u043E\u043D\u0430 (5 \u043C\u0438\u043D\u0443\u0442):" });
      box.createDiv({ cls: "fh-sync-code-digits", text: `${m.pair.code.slice(0, 3)} ${m.pair.code.slice(3)}` });
      this.button(box, "\u041E\u0442\u043C\u0435\u043D\u0430", "x", () => {
        m.pair = null;
        this.refresh(true);
      });
    } else {
      this.button(c, "\u041F\u043E\u0434\u043A\u043B\u044E\u0447\u0438\u0442\u044C \u0442\u0435\u043B\u0435\u0444\u043E\u043D", "smartphone", () => m.startPairing(), true);
    }
    const devs = Object.values(s.paired);
    const pc = c.createDiv({ cls: "fh-sync-paired" });
    pc.createDiv({ cls: "fh-sync-muted", text: devs.length ? "\u041F\u043E\u0434\u043A\u043B\u044E\u0447\u0451\u043D\u043D\u044B\u0435 \u0443\u0441\u0442\u0440\u043E\u0439\u0441\u0442\u0432\u0430:" : "\u041F\u043E\u043A\u0430 \u043D\u0438 \u043E\u0434\u043D\u043E\u0433\u043E \u0443\u0441\u0442\u0440\u043E\u0439\u0441\u0442\u0432\u0430." });
    for (const d of devs) {
      const row = pc.createDiv({ cls: "fh-sync-paired-row" });
      (0, import_obsidian10.setIcon)(row.createSpan({ cls: "fh-sync-dev-icon" }), d.platform === "mobile" ? "smartphone" : "laptop");
      row.createSpan({ cls: "fh-sync-dev-name", text: d.name });
      const live = Date.now() - d.seen < 3 * 6e4;
      row.createSpan({ cls: `fh-sync-dev-seen${live ? " is-live" : ""}`, text: live ? "\u043D\u0430 \u0441\u0432\u044F\u0437\u0438" : ago(d.seen) });
      const x = row.createEl("button", { cls: "fh-sync-icon-btn", attr: { "aria-label": "\u041E\u0442\u043A\u043B\u044E\u0447\u0438\u0442\u044C" } });
      (0, import_obsidian10.setIcon)(x, "trash-2");
      x.addEventListener("click", () => {
        if (window.confirm(`\u041E\u0442\u043A\u043B\u044E\u0447\u0438\u0442\u044C \xAB${d.name}\xBB? \u041E\u043D\u043E \u0431\u043E\u043B\u044C\u0448\u0435 \u043D\u0435 \u0441\u043C\u043E\u0436\u0435\u0442 \u0441\u0438\u043D\u0445\u0440\u043E\u043D\u0438\u0437\u0438\u0440\u043E\u0432\u0430\u0442\u044C\u0441\u044F, \u043F\u043E\u043A\u0430 \u043D\u0435 \u043F\u043E\u0434\u043A\u043B\u044E\u0447\u0438\u0442\u0435 \u0437\u0430\u043D\u043E\u0432\u043E.`)) m.unpair(d.id);
      });
    }
    const portRow = c.createDiv({ cls: "fh-sync-row" });
    portRow.createSpan({ cls: "fh-sync-label", text: "\u041F\u043E\u0440\u0442:" });
    const port = portRow.createEl("input", { type: "number", cls: "fh-sync-input fh-sync-port", value: String(s.port) });
    port.addEventListener("change", () => {
      const n = Math.round(Number(port.value));
      if (n >= 1024 && n <= 65535 && n !== s.port) {
        s.port = n;
        m.saveSoon();
        m.restartServer();
      }
    });
    this.button(portRow, "\u041F\u0435\u0440\u0435\u0437\u0430\u043F\u0443\u0441\u0442\u0438\u0442\u044C", "rotate-ccw", () => m.restartServer());
  }
  renderClientForm(el) {
    const m = this.m;
    const s = m.st;
    const c = this.card(el, s.token ? `\u0421\u0432\u044F\u0437\u044C \u0441 \xAB${s.serverName || "\u041F\u041A"}\xBB` : "\u041F\u043E\u0434\u043A\u043B\u044E\u0447\u0435\u043D\u0438\u0435 \u043A \u041F\u041A", "smartphone");
    const row = c.createDiv({ cls: "fh-sync-row" });
    row.createSpan({ cls: "fh-sync-label", text: "\u0410\u0434\u0440\u0435\u0441 \u041F\u041A:" });
    const addr = row.createEl("input", { type: "text", cls: "fh-sync-input", value: this.draftAddress, attr: { placeholder: "192.168.43.17", inputmode: "decimal" } });
    addr.addEventListener("input", () => this.draftAddress = addr.value);
    if (!s.token) {
      const r2 = c.createDiv({ cls: "fh-sync-row" });
      r2.createSpan({ cls: "fh-sync-label", text: "\u041A\u043E\u0434 \u0441 \u041F\u041A:" });
      const code = r2.createEl("input", { type: "text", cls: "fh-sync-input fh-sync-code-input", value: this.draftCode, attr: { placeholder: "123 456", inputmode: "numeric", maxlength: "7" } });
      code.addEventListener("input", () => this.draftCode = code.value);
      const btns = c.createDiv({ cls: "fh-sync-btns" });
      this.button(btns, "\u041F\u043E\u0434\u043A\u043B\u044E\u0447\u0438\u0442\u044C", "link", () => void m.pairWith(this.draftAddress, this.draftCode.replace(/\s/g, "")), true);
      this.button(btns, "\u041F\u0440\u043E\u0432\u0435\u0440\u0438\u0442\u044C \u0441\u0432\u044F\u0437\u044C", "radar", () => void this.runCheck());
    } else {
      const btns = c.createDiv({ cls: "fh-sync-btns" });
      this.button(btns, "\u0421\u0438\u043D\u0445\u0440\u043E\u043D\u0438\u0437\u0438\u0440\u043E\u0432\u0430\u0442\u044C \u0441\u0435\u0439\u0447\u0430\u0441", "refresh-cw", () => void m.syncNow(true), true);
      this.button(btns, "\u041F\u0440\u043E\u0432\u0435\u0440\u0438\u0442\u044C \u0441\u0432\u044F\u0437\u044C", "radar", () => void this.runCheck());
      this.button(btns, "\u041D\u0430\u0439\u0442\u0438 \u041F\u041A \u0432 \u0441\u0435\u0442\u0438", "search", () => void m.findServer());
      addr.addEventListener("change", () => {
        const base = normalizeAddress(addr.value, s.port);
        if (base && base !== s.address) {
          s.address = base;
          m.saveSoon();
        }
      });
      const auto = c.createEl("label", { cls: "fh-sync-check" });
      const cb = auto.createEl("input", { type: "checkbox" });
      cb.checked = s.auto;
      auto.appendText(" \u0410\u0432\u0442\u043E\u043C\u0430\u0442\u0438\u0447\u0435\u0441\u043A\u0438 (\u043F\u0440\u0438 \u043E\u0442\u043A\u0440\u044B\u0442\u0438\u0438, \u0440\u0430\u0437 \u0432 \u043C\u0438\u043D\u0443\u0442\u0443 \u0438 \u043F\u043E\u0441\u043B\u0435 \u043F\u0440\u0430\u0432\u043E\u043A)");
      cb.addEventListener("change", () => {
        s.auto = cb.checked;
        m.saveSoon();
      });
      const forget = c.createEl("button", { cls: "fh-sync-link", text: "\u041E\u0442\u043A\u043B\u044E\u0447\u0438\u0442\u044C\u0441\u044F \u043E\u0442 \u041F\u041A" });
      forget.addEventListener("click", () => {
        if (window.confirm("\u041E\u0442\u043A\u043B\u044E\u0447\u0438\u0442\u044C \u044D\u0442\u043E \u0443\u0441\u0442\u0440\u043E\u0439\u0441\u0442\u0432\u043E \u043E\u0442 \u041F\u041A? \u0424\u0430\u0439\u043B\u044B \u043E\u0441\u0442\u0430\u043D\u0443\u0442\u0441\u044F, \u0441\u0438\u043D\u0445\u0440\u043E\u043D\u0438\u0437\u0430\u0446\u0438\u044F \u043E\u0441\u0442\u0430\u043D\u043E\u0432\u0438\u0442\u0441\u044F.")) m.forgetServer();
      });
    }
    c.createDiv({ cls: "fh-sync-check-result" });
  }
  async runCheck() {
    this.checkText = "\u041F\u0440\u043E\u0432\u0435\u0440\u044F\u044E\u2026";
    this.checkOk = true;
    this.renderStatus();
    const r = await this.m.check(this.draftAddress || this.m.st.address);
    this.checkText = r.text;
    this.checkOk = r.ok;
    this.renderStatus();
  }
  /** The live status line inside the form card (keeps inputs intact). */
  renderStatus() {
    const m = this.m;
    const box = this.formEl?.querySelector(".fh-sync-check-result");
    if (!box) return;
    box.empty();
    if (this.checkText) box.createDiv({ cls: `fh-sync-msg ${this.checkOk ? "is-ok" : "is-error"}`, text: this.checkText });
    if (m.status) box.createDiv({ cls: `fh-sync-msg ${m.statusOk ? "is-ok" : "is-error"}`, text: m.status });
    if (m.running || m.scanning) {
      const p = m.progress;
      const bar = box.createDiv({ cls: "fh-sync-progress" });
      const fill = bar.createDiv({ cls: "fh-sync-progress-fill" });
      fill.style.width = p.total ? `${Math.round(p.done / p.total * 100)}%` : "8%";
      box.createDiv({ cls: "fh-sync-muted", text: `${p.phase}: ${p.done}/${p.total || "\u2026"}` });
    }
    if (m.st.role === "client" && m.st.lastSync && !m.running) {
      box.createDiv({ cls: "fh-sync-muted", text: `\u041F\u043E\u0441\u043B\u0435\u0434\u043D\u044F\u044F \u0441\u0438\u043D\u0445\u0440\u043E\u043D\u0438\u0437\u0430\u0446\u0438\u044F: ${ago(m.st.lastSync)}` });
    }
    if (m.pendingDeletes) {
      const w = box.createDiv({ cls: "fh-sync-warn" });
      w.createDiv({ text: `\u0421\u0438\u043D\u0445\u0440\u043E\u043D\u0438\u0437\u0430\u0446\u0438\u044F \u0445\u043E\u0447\u0435\u0442 \u0443\u0434\u0430\u043B\u0438\u0442\u044C ${m.pendingDeletes} ${pluralRu(m.pendingDeletes, ["\u0444\u0430\u0439\u043B", "\u0444\u0430\u0439\u043B\u0430", "\u0444\u0430\u0439\u043B\u043E\u0432"])} \u2014 \u044D\u0442\u043E \u043C\u043D\u043E\u0433\u043E. \u0415\u0441\u043B\u0438 \u0432\u044B \u043F\u0440\u0430\u0432\u0434\u0430 \u0438\u0445 \u0443\u0434\u0430\u043B\u0438\u043B\u0438, \u043F\u043E\u0434\u0442\u0432\u0435\u0440\u0434\u0438\u0442\u0435. \u0423\u0434\u0430\u043B\u0451\u043D\u043D\u043E\u0435 \u043F\u043E\u043F\u0430\u0434\u0430\u0435\u0442 \u0432 \u043A\u043E\u0440\u0437\u0438\u043D\u0443 Obsidian (.trash).` });
      this.button(w, "\u0414\u0430, \u0443\u0434\u0430\u043B\u0438\u0442\u044C", "trash-2", () => m.confirmDeletes());
    }
  }
  renderLive() {
    const m = this.m;
    const el = this.liveEl;
    el.empty();
    if (m.st.role === "off") return;
    this.renderDevices(el);
    this.renderRecent(el);
    if (m.st.conflicts.length) this.renderConflicts(el);
    this.renderLog(el);
  }
  renderDevices(parent) {
    const m = this.m;
    const devs = m.devices();
    const c = this.card(parent, "\u0423\u0441\u0442\u0440\u043E\u0439\u0441\u0442\u0432\u0430 \u2014 \u043E\u0434\u0438\u043D \u0432\u043B\u0430\u0434\u0435\u043B\u0435\u0446", "users");
    const today = todayKey();
    const total = this.plugin.wordStats[today]?.added ?? 0;
    const sum = c.createDiv({ cls: "fh-sync-total" });
    sum.createSpan({ cls: "fh-sync-total-n", text: total.toLocaleString("ru-RU") });
    sum.createSpan({ cls: "fh-sync-muted", text: ` ${pluralRu(total, ["\u0441\u043B\u043E\u0432\u043E", "\u0441\u043B\u043E\u0432\u0430", "\u0441\u043B\u043E\u0432"])} \u0441\u0435\u0433\u043E\u0434\u043D\u044F \u043D\u0430 \u0432\u0441\u0435\u0445 \u0443\u0441\u0442\u0440\u043E\u0439\u0441\u0442\u0432\u0430\u0445` });
    devs.forEach((d, i) => {
      const row = c.createDiv({ cls: `fh-sync-dev fh-sync-c${i % COLORS}` });
      (0, import_obsidian10.setIcon)(row.createSpan({ cls: "fh-sync-dev-icon" }), d.platform === "mobile" ? "smartphone" : "laptop");
      const info = row.createDiv({ cls: "fh-sync-dev-info" });
      const top = info.createDiv({ cls: "fh-sync-dev-top" });
      top.createSpan({ cls: "fh-sync-dev-name", text: d.name });
      if (i === 0) top.createSpan({ cls: "fh-sync-badge", text: "\u044D\u0442\u043E \u0443\u0441\u0442\u0440\u043E\u0439\u0441\u0442\u0432\u043E" });
      const words3 = d.wordStats[today]?.added ?? 0;
      const all = Object.values(d.wordStats).reduce((a, x) => a + (x?.added ?? 0), 0);
      const meta = [`\u0441\u0435\u0433\u043E\u0434\u043D\u044F ${words3.toLocaleString("ru-RU")}`, `\u0432\u0441\u0435\u0433\u043E ${all.toLocaleString("ru-RU")}`];
      if (d.fileCount) meta.push(`${d.fileCount.toLocaleString("ru-RU")} ${pluralRu(d.fileCount, ["\u0444\u0430\u0439\u043B", "\u0444\u0430\u0439\u043B\u0430", "\u0444\u0430\u0439\u043B\u043E\u0432"])}`);
      if (i > 0) meta.push(ago(d.seen));
      info.createDiv({ cls: "fh-sync-muted", text: meta.join(" \xB7 ") });
    });
    const days = Array.from({ length: 7 }, (_, k) => addDays(today, k - 6));
    const vals = days.map((k) => devs.map((d) => d.wordStats[k]?.added ?? 0));
    const max = Math.max(1, ...vals.map((v) => v.reduce((a, b) => a + b, 0)));
    const chart = c.createDiv({ cls: "fh-sync-week" });
    days.forEach((k, di) => {
      const col = chart.createDiv({ cls: "fh-sync-week-col" });
      const stack = col.createDiv({ cls: "fh-sync-week-stack" });
      const sumDay = vals[di].reduce((a, b) => a + b, 0);
      stack.setAttr("aria-label", `${k}: ${sumDay.toLocaleString("ru-RU")} \u0441\u043B\u043E\u0432`);
      vals[di].forEach((v, i) => {
        if (!v) return;
        const seg = stack.createDiv({ cls: `fh-sync-week-seg fh-sync-c${i % COLORS}` });
        seg.style.height = `${v / max * 100}%`;
      });
      col.createDiv({ cls: "fh-sync-week-day", text: (0, import_obsidian10.moment)(k, "YYYY-MM-DD").format("dd") });
    });
  }
  renderRecent(parent) {
    const m = this.m;
    const devs = m.devices();
    const c = this.card(parent, "\u041F\u043E\u0441\u043B\u0435\u0434\u043D\u0438\u0435 \u0444\u0430\u0439\u043B\u044B \u2014 \u041F\u041A \u0438 \u0442\u0435\u043B\u0435\u0444\u043E\u043D", "files");
    const chips = c.createDiv({ cls: "fh-sync-chips" });
    const opts = [["all", "\u0412\u0441\u0435"], ...devs.map((d) => [d.id, d.name])];
    if (!opts.some(([id]) => id === this.filter)) this.filter = "all";
    for (const [id, label] of opts) {
      const b = chips.createEl("button", { cls: `fh-sync-chip${this.filter === id ? " is-active" : ""}`, text: label });
      b.addEventListener("click", () => {
        this.filter = id;
        this.renderLive();
      });
    }
    const idx = new Map(devs.map((d, i) => [d.id, i]));
    const list = mergeRecent(devs.map((d) => ({ device: d, recent: d.recent }))).filter((f) => this.filter === "all" || f.device === this.filter);
    if (!list.length) {
      c.createDiv({ cls: "fh-sync-muted", text: "\u041F\u043E\u043A\u0430 \u043F\u0443\u0441\u0442\u043E: \u0437\u0434\u0435\u0441\u044C \u043F\u043E\u044F\u0432\u044F\u0442\u0441\u044F \u0444\u0430\u0439\u043B\u044B, \u043A\u043E\u0442\u043E\u0440\u044B\u0435 \u0432\u044B \u043F\u0440\u0430\u0432\u0438\u0442\u0435 \u043D\u0430 \u043B\u044E\u0431\u043E\u043C \u0443\u0441\u0442\u0440\u043E\u0439\u0441\u0442\u0432\u0435." });
      return;
    }
    const ul = c.createDiv({ cls: "fh-sync-files" });
    const kinds = { edit: "pencil", new: "file-plus", del: "file-x", move: "file-symlink" };
    for (const f of list.slice(0, 25)) {
      const row = ul.createDiv({ cls: "fh-sync-file" });
      (0, import_obsidian10.setIcon)(row.createSpan({ cls: "fh-sync-file-icon" }), kinds[f.kind] ?? "file");
      const name = f.path.split("/").pop()?.replace(/\.md$/, "") ?? f.path;
      const body = row.createDiv({ cls: "fh-sync-file-body" });
      body.createDiv({ cls: "fh-sync-file-name", text: name });
      const dir = f.path.includes("/") ? f.path.slice(0, f.path.lastIndexOf("/")) : "";
      body.createDiv({ cls: "fh-sync-muted", text: `${dir ? dir + " \xB7 " : ""}${ago(f.at)}` });
      row.createSpan({ cls: `fh-sync-badge fh-sync-c${(idx.get(f.device) ?? 0) % COLORS}`, text: f.deviceName });
      const file = this.app.vault.getAbstractFileByPath(f.path);
      if (file instanceof import_obsidian10.TFile) {
        row.addClass("is-link");
        row.addEventListener("click", () => void this.app.workspace.getLeaf(false).openFile(file));
      } else row.addClass("is-gone");
    }
  }
  renderConflicts(parent) {
    const m = this.m;
    const c = this.card(parent, "\u041A\u043E\u043D\u0444\u043B\u0438\u043A\u0442\u044B \u2014 \u0441\u043E\u0445\u0440\u0430\u043D\u0435\u043D\u044B \u043E\u0431\u0435 \u0432\u0435\u0440\u0441\u0438\u0438", "git-compare");
    c.createDiv({ cls: "fh-sync-muted", text: "\u0424\u0430\u0439\u043B \u043C\u0435\u043D\u044F\u043B\u0438 \u043D\u0430 \u043E\u0431\u043E\u0438\u0445 \u0443\u0441\u0442\u0440\u043E\u0439\u0441\u0442\u0432\u0430\u0445. \u041E\u0441\u043D\u043E\u0432\u043D\u043E\u0439 \u2014 \u0431\u043E\u043B\u0435\u0435 \u043D\u043E\u0432\u0430\u044F \u0432\u0435\u0440\u0441\u0438\u044F, \u0432\u0442\u043E\u0440\u0430\u044F \u043B\u0435\u0436\u0438\u0442 \u0440\u044F\u0434\u043E\u043C \u043A\u043E\u043F\u0438\u0435\u0439. \u0421\u0440\u0430\u0432\u043D\u0438\u0442\u0435, \u043F\u0435\u0440\u0435\u043D\u0435\u0441\u0438\u0442\u0435 \u043D\u0443\u0436\u043D\u043E\u0435 \u0438 \u0443\u0434\u0430\u043B\u0438\u0442\u0435 \u043A\u043E\u043F\u0438\u044E." });
    for (const cf of m.st.conflicts.slice(0, 15)) {
      const row = c.createDiv({ cls: "fh-sync-file" });
      (0, import_obsidian10.setIcon)(row.createSpan({ cls: "fh-sync-file-icon" }), "copy");
      const body = row.createDiv({ cls: "fh-sync-file-body" });
      body.createDiv({ cls: "fh-sync-file-name", text: cf.path.split("/").pop() ?? cf.path });
      body.createDiv({ cls: "fh-sync-muted", text: ago(cf.at) });
      const file = this.app.vault.getAbstractFileByPath(cf.path);
      if (file instanceof import_obsidian10.TFile) {
        row.addClass("is-link");
        body.addEventListener("click", () => void this.app.workspace.getLeaf(false).openFile(file));
      }
      const x = row.createEl("button", { cls: "fh-sync-icon-btn", attr: { "aria-label": "\u0423\u0431\u0440\u0430\u0442\u044C \u0438\u0437 \u0441\u043F\u0438\u0441\u043A\u0430" } });
      (0, import_obsidian10.setIcon)(x, "x");
      x.addEventListener("click", () => {
        m.st.conflicts = m.st.conflicts.filter((y) => y.path !== cf.path);
        m.saveSoon();
        this.renderLive();
      });
    }
  }
  renderLog(parent) {
    const m = this.m;
    if (!m.st.log.length) return;
    const c = this.card(parent, "\u0416\u0443\u0440\u043D\u0430\u043B", "scroll-text");
    for (const e of m.st.log.slice(0, 12)) {
      const row = c.createDiv({ cls: `fh-sync-log${e.ok ? "" : " is-error"}` });
      row.createSpan({ cls: "fh-sync-log-time", text: (0, import_obsidian10.moment)(e.at).format("DD.MM HH:mm") });
      row.createSpan({ text: e.text });
    }
  }
  renderGuide(parent) {
    const d = parent.createEl("details", { cls: "fh-sync-guide" });
    d.createEl("summary", { text: "\u0415\u0441\u043B\u0438 \u043D\u0435 \u043F\u043E\u0434\u043A\u043B\u044E\u0447\u0430\u0435\u0442\u0441\u044F" });
    const ul = d.createEl("ul");
    const tips = [
      "Obsidian \u043D\u0430 \u041F\u041A \u0434\u043E\u043B\u0436\u0435\u043D \u0431\u044B\u0442\u044C \u043E\u0442\u043A\u0440\u044B\u0442: \u043E\u043D \u0438 \u0435\u0441\u0442\u044C \u0441\u0435\u0440\u0432\u0435\u0440. \u0422\u0435\u043B\u0435\u0444\u043E\u043D \u0441\u0438\u043D\u0445\u0440\u043E\u043D\u0438\u0437\u0438\u0440\u0443\u0435\u0442\u0441\u044F, \u043A\u043E\u0433\u0434\u0430 \u041F\u041A \u0440\u044F\u0434\u043E\u043C \u0438 \u0432\u043A\u043B\u044E\u0447\u0451\u043D.",
      "\u041F\u041A \u0438 \u0442\u0435\u043B\u0435\u0444\u043E\u043D \u0432 \u043E\u0434\u043D\u043E\u0439 \u0441\u0435\u0442\u0438: \u041F\u041A \u043F\u043E\u0434\u043A\u043B\u044E\u0447\u0451\u043D \u043A \u0442\u043E\u0447\u043A\u0435 \u0434\u043E\u0441\u0442\u0443\u043F\u0430 \u0442\u0435\u043B\u0435\u0444\u043E\u043D\u0430 (\u0438\u043B\u0438 \u043A \u043E\u0434\u043D\u043E\u043C\u0443 Wi-Fi).",
      "Windows \u043F\u0440\u0438 \u043F\u0435\u0440\u0432\u043E\u043C \u0437\u0430\u043F\u0443\u0441\u043A\u0435 \u0441\u043F\u0440\u043E\u0441\u0438\u0442 \u043F\u0440\u043E \u0431\u0440\u0430\u043D\u0434\u043C\u0430\u0443\u044D\u0440 \u2014 \u0440\u0430\u0437\u0440\u0435\u0448\u0438\u0442\u0435 Obsidian \u0434\u043E\u0441\u0442\u0443\u043F \u0432 \xAB\u0447\u0430\u0441\u0442\u043D\u044B\u0445 \u0441\u0435\u0442\u044F\u0445\xBB. \u0415\u0441\u043B\u0438 \u043E\u043A\u043D\u043E \u0437\u0430\u043A\u0440\u044B\u043B\u0438: \u041F\u0430\u0440\u0430\u043C\u0435\u0442\u0440\u044B \u2192 \u0411\u0440\u0430\u043D\u0434\u043C\u0430\u0443\u044D\u0440 \u2192 \u0420\u0430\u0437\u0440\u0435\u0448\u0438\u0442\u044C \u0432\u0437\u0430\u0438\u043C\u043E\u0434\u0435\u0439\u0441\u0442\u0432\u0438\u0435 \u0441 \u043F\u0440\u0438\u043B\u043E\u0436\u0435\u043D\u0438\u0435\u043C \u2192 Obsidian \u2192 \u0433\u0430\u043B\u043E\u0447\u043A\u0430 \xAB\u0427\u0430\u0441\u0442\u043D\u044B\u0435\xBB. \u0421\u0435\u0442\u044C \u0442\u043E\u0447\u043A\u0438 \u0434\u043E\u0441\u0442\u0443\u043F\u0430 \u0432 Windows \u0434\u043E\u043B\u0436\u043D\u0430 \u0431\u044B\u0442\u044C \xAB\u0427\u0430\u0441\u0442\u043D\u043E\u0439\xBB.",
      "\u0410\u0434\u0440\u0435\u0441 \u041F\u041A \u043C\u043E\u0436\u0435\u0442 \u0441\u043C\u0435\u043D\u0438\u0442\u044C\u0441\u044F \u043F\u043E\u0441\u043B\u0435 \u043F\u0435\u0440\u0435\u043F\u043E\u0434\u043A\u043B\u044E\u0447\u0435\u043D\u0438\u044F \u043A \u0442\u043E\u0447\u043A\u0435 \u0434\u043E\u0441\u0442\u0443\u043F\u0430 \u2014 \u043D\u0430\u0436\u043C\u0438\u0442\u0435 \xAB\u041D\u0430\u0439\u0442\u0438 \u041F\u041A \u0432 \u0441\u0435\u0442\u0438\xBB \u0438\u043B\u0438 \u0432\u0432\u0435\u0434\u0438\u0442\u0435 \u043D\u043E\u0432\u044B\u0439 \u0430\u0434\u0440\u0435\u0441 \u0441 \u044D\u043A\u0440\u0430\u043D\u0430 \u041F\u041A.",
      "\u041F\u0435\u0440\u0435\u0434 \u043F\u0435\u0440\u0432\u043E\u0439 \u0441\u0438\u043D\u0445\u0440\u043E\u043D\u0438\u0437\u0430\u0446\u0438\u0435\u0439 \u0441\u0434\u0435\u043B\u0430\u0439\u0442\u0435 \u043A\u043E\u043F\u0438\u044E \u0445\u0440\u0430\u043D\u0438\u043B\u0438\u0449\u0430. \u0415\u0441\u043B\u0438 \u043D\u0430 \u043E\u0431\u043E\u0438\u0445 \u0443\u0441\u0442\u0440\u043E\u0439\u0441\u0442\u0432\u0430\u0445 \u043E\u0434\u043D\u0430 \u0438 \u0442\u0430 \u0436\u0435 \u0437\u0430\u043C\u0435\u0442\u043A\u0430 \u0440\u0430\u0437\u043D\u0430\u044F \u2014 \u0441\u043E\u0445\u0440\u0430\u043D\u044F\u0442\u0441\u044F \u043E\u0431\u0435 \u0432\u0435\u0440\u0441\u0438\u0438 (\u043A\u043E\u043F\u0438\u044F \xAB\u043A\u043E\u043D\u0444\u043B\u0438\u043A\u0442 \u2026\xBB).",
      "\u0421\u0438\u043D\u0445\u0440\u043E\u043D\u0438\u0437\u0438\u0440\u0443\u044E\u0442\u0441\u044F \u0437\u0430\u043C\u0435\u0442\u043A\u0438 \u0438 \u0432\u043B\u043E\u0436\u0435\u043D\u0438\u044F. \u041F\u0430\u043F\u043A\u0430 \u043D\u0430\u0441\u0442\u0440\u043E\u0435\u043A .obsidian \u0438 \u043A\u043E\u0440\u0437\u0438\u043D\u0430 \u2014 \u043D\u0435\u0442. \u0418\u0441\u043A\u043B\u044E\u0447\u0438\u0442\u044C \u043F\u0430\u043F\u043A\u0438 \u0438 \u043E\u0433\u0440\u0430\u043D\u0438\u0447\u0438\u0442\u044C \u0440\u0430\u0437\u043C\u0435\u0440 \u0444\u0430\u0439\u043B\u0430 \u043C\u043E\u0436\u043D\u043E \u0432 \u043D\u0430\u0441\u0442\u0440\u043E\u0439\u043A\u0430\u0445 \u043F\u043B\u0430\u0433\u0438\u043D\u0430.",
      "\u0415\u0441\u043B\u0438 \xAB\u041F\u0440\u043E\u0432\u0435\u0440\u0438\u0442\u044C \u0441\u0432\u044F\u0437\u044C\xBB \u043F\u0438\u0448\u0435\u0442 \u043F\u0440\u043E \u0437\u0430\u043F\u0440\u0435\u0442 \u043D\u0435\u0437\u0430\u0448\u0438\u0444\u0440\u043E\u0432\u0430\u043D\u043D\u043E\u0433\u043E \u0441\u043E\u0435\u0434\u0438\u043D\u0435\u043D\u0438\u044F \u2014 \u0442\u0435\u043B\u0435\u0444\u043E\u043D \u043D\u0435 \u043F\u0443\u0441\u043A\u0430\u0435\u0442 http \u0432 \u043B\u043E\u043A\u0430\u043B\u044C\u043D\u0443\u044E \u0441\u0435\u0442\u044C; \u0442\u043E\u0433\u0434\u0430 \u043E\u0441\u0442\u0430\u0451\u0442\u0441\u044F Syncthing."
    ];
    for (const t of tips) ul.createEl("li", { text: t });
  }
};

// src/widget-export.ts
var import_obsidian11 = require("obsidian");
var WIDGET_FILE = "widget.json";
var WIDGET_VERSION = 1;
var WIDGET_FRAMES = 8;
var WIDGET_STEP = 3;
var COMPACT = { col: 1, row: 10, cols: 67, rows: 19 };
var FIRE_BOX = { col: 18, row: 0, cols: 25, rows: 30 };
function crop(frame, col, row, cols, rows) {
  return frame.split("\n").slice(row, row + rows).map((l) => [...l].slice(col, col + cols).join("").padEnd(cols, " ")).join("\n");
}
function keyOf(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function buildWidgetData(inp) {
  const { now, stats, log: log2, words: words3, goal } = inp;
  const today = keyOf(now);
  const frames = [];
  const masks = [];
  for (let i = 0; i < WIDGET_FRAMES; i++) {
    const l = campLayers(stats, i * WIDGET_STEP);
    frames.push(l.text);
    masks.push(l.mask);
  }
  const cut = (f) => crop(f, COMPACT.col, COMPACT.row, COMPACT.cols, COMPACT.rows);
  const first = frames[0].split("\n");
  const seed = Math.floor(now.getTime() / 6e4);
  const phrases = [];
  for (let i = 0; i < 6 && phrases.length < 4; i++) {
    const p = inp.phrase(seed + i * 7);
    if (!phrases.includes(p)) phrases.push(p);
  }
  const year = now.getFullYear();
  const month = now.getMonth();
  const daysIn = new Date(year, month + 1, 0).getDate();
  const days = [];
  for (let d = 1; d <= daysIn; d++) {
    const key2 = keyOf(new Date(year, month, d));
    const w = words3[key2]?.added ?? 0;
    days.push({ d, words: w, goal: goal > 0 && w >= goal, sets: (log2[key2] ?? []).reduce((a, e) => a + e.sets.length, 0) });
  }
  return {
    v: WIDGET_VERSION,
    at: now.getTime(),
    vault: inp.vault,
    date: today,
    camp: {
      cols: [...first[0]].length,
      rows: first.length,
      frames,
      masks,
      compact: { ...COMPACT, frames: frames.map(cut), masks: masks.map(cut) },
      fireBox: FIRE_BOX,
      stepMs: WIDGET_STEP * 125,
      streak: stats.streak,
      best: Math.max(stats.bestStreak, stats.streak),
      fire: fireLevel(stats),
      trainedToday: stats.trainedToday,
      idle: Number.isFinite(stats.idle) ? stats.idle : null,
      week: stats.week,
      today: stats.todayEntries.length ? summarize(stats.todayEntries, 3) : "",
      records: stats.records,
      phrases
    },
    words: { today: words3[today]?.added ?? 0, goal, streak: computeStreak(words3, today, goal) },
    // Monday = 0, like the plugin's calendar.
    month: { year, month: month + 1, firstWeekday: (new Date(year, month, 1).getDay() + 6) % 7, days }
  };
}
var WidgetExport = class {
  constructor(plugin) {
    this.plugin = plugin;
    this.timer = null;
  }
  /** Android only (that's where the widgets live); a setting can turn it off. */
  get enabled() {
    return import_obsidian11.Platform.isAndroidApp && this.plugin.settings.widgetExport;
  }
  get path() {
    return `${this.plugin.manifest.dir ?? `${this.plugin.app.vault.configDir}/plugins/${this.plugin.manifest.id}`}/${WIDGET_FILE}`;
  }
  start() {
    const p = this.plugin;
    p.registerInterval(window.setInterval(() => void this.write(), 5 * 6e4));
    p.register(p.workouts.onChange(() => this.soon()));
    p.registerDomEvent(document, "visibilitychange", () => {
      if (document.hidden) void this.write();
    });
    p.register(() => {
      if (this.timer !== null) window.clearTimeout(this.timer);
    });
    this.soon(3e3);
  }
  /** Something changed (words, workouts): write in a few seconds. */
  soon(ms = 8e3) {
    if (!this.enabled) return;
    if (this.timer !== null) window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => {
      this.timer = null;
      void this.write();
    }, ms);
  }
  async write() {
    if (!this.enabled) return;
    const p = this.plugin;
    const tr = p.workouts;
    if (!tr.ready) return;
    const data = buildWidgetData({
      now: /* @__PURE__ */ new Date(),
      vault: p.app.vault.getName(),
      stats: tr.stats(),
      log: tr.log(),
      words: p.wordStats,
      goal: p.settings.dailyGoal,
      phrase: (seed) => tr.source.phrase(seed)
    });
    try {
      await p.app.vault.adapter.write(this.path, JSON.stringify(data));
    } catch (e) {
      console.warn("ObsOrg: widget file not written", e);
    }
  }
};

// src/study.ts
var import_obsidian12 = require("obsidian");

// src/cards.ts
var BLANK = "\uFF3B \u2026 \uFF3D";
var MAX_CLOZE_PER_LINE = 3;
var MAX_ANSWER_LINES = 25;
function hash2(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}
var LIST = /^\s*(?:[-*+]|\d+[.)])\s+(?:\[[ xX]\]\s+)?/;
var words = (s) => s.trim().split(/\s+/).filter(Boolean).length;
var plain = (s) => s.replace(/\*\*([^*]+)\*\*/g, "$1").replace(/==([^=]+)==/g, "$1").replace(/__([^_]+)__/g, "$1").trim();
function bodyLines(md) {
  const lines = md.replace(/\r\n?/g, "\n").split("\n");
  let i = 0;
  if (lines[0]?.trim() === "---") {
    for (i = 1; i < lines.length && lines[i].trim() !== "---"; i++) lines[i] = "";
    if (i < lines.length) lines[i] = "";
    lines[0] = "";
  }
  let fence = null;
  let comment = false;
  let html = false;
  for (let k = 0; k < lines.length; k++) {
    let l = lines[k];
    const f = /^\s*(```+|~~~+)/.exec(l);
    if (fence) {
      if (f && f[1][0] === fence[0] && f[1].length >= fence.length) fence = null;
      lines[k] = "";
      continue;
    }
    if (f) {
      fence = f[1];
      lines[k] = "";
      continue;
    }
    let out = "";
    let rest = l;
    while (rest) {
      if (comment) {
        const e = rest.indexOf("%%");
        if (e < 0) {
          rest = "";
          break;
        }
        comment = false;
        rest = rest.slice(e + 2);
      } else if (html) {
        const e = rest.indexOf("-->");
        if (e < 0) {
          rest = "";
          break;
        }
        html = false;
        rest = rest.slice(e + 3);
      } else {
        const a = rest.indexOf("%%");
        const b = rest.indexOf("<!--");
        if (a < 0 && b < 0) {
          out += rest;
          break;
        }
        if (a >= 0 && (b < 0 || a < b)) {
          out += rest.slice(0, a);
          comment = true;
          rest = rest.slice(a + 2);
        } else {
          out += rest.slice(0, b);
          html = true;
          rest = rest.slice(b + 4);
        }
      }
    }
    l = out;
    lines[k] = l;
  }
  return lines;
}
var QA = /^(.*\S)\s+::\s+(\S.*)$/;
var DEF_DASH = /^(\*\*|__)?([^*_=—–]{1,60}?)\1?\s+[—–-]\s+(\S.{2,})$/;
var DEF_COLON = /^(\*\*|__)([^*_]{1,60}?)\1\s*:\s+(\S.{2,})$/;
var DEF_LIST = /^([A-ZА-ЯЁ][^*_=:]{0,40}?)\s*:\s+(\S+\s+\S.*)$/;
var MARK = /\*\*([^*\n]+?)\*\*|__([^_\n]+?)__|==([^=\n]+?)==/g;
var LINKS = /!?\[\[[^\]]*\]\]|!?\[[^\]]*\]\([^)]*\)/g;
function isLinkList(lines) {
  let content = 0;
  let links = 0;
  for (const raw of lines) {
    const t = raw.trim();
    if (!t || /^#{1,6}\s/.test(t) || /^(---|\*\*\*|___)$/.test(t)) continue;
    content++;
    if (!t.match(LINKS)) continue;
    const rest = t.replace(LIST, "").replace(LINKS, "").replace(/[\d.,;:()\-–—•*_|\s]/g, "");
    if (rest.length <= 3) links++;
  }
  return content >= 3 && links >= content * 0.7;
}
function makeCards(md, title) {
  const lines = bodyLines(md);
  if (isLinkList(lines)) return [];
  const cards = [];
  const seen = /* @__PURE__ */ new Set();
  const add2 = (kind, q, a, line2) => {
    const id = hash2(`${kind}|${q}`);
    if (seen.has(id)) return;
    seen.add(id);
    cards.push({ id, kind, q, a, line: line2 });
  };
  const sections = [];
  let cur = null;
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const h = /^(#{1,6})\s+(.+?)\s*#*\s*$/.exec(raw);
    if (h) {
      cur = { title: plain(h[2]), level: h[1].length, line: i, body: [], cards: 0 };
      sections.push(cur);
      continue;
    }
    if (cur) cur.body.push(raw);
    const text = raw.replace(LIST, "").trim();
    if (!text || /^>\s*\[!/.test(text)) continue;
    const before = cards.length;
    const qa = QA.exec(text);
    if (qa) {
      add2("qa", qa[1].trim(), qa[2].trim(), i);
    } else {
      const dl = LIST.test(raw) ? DEF_LIST.exec(text) : null;
      const d = DEF_COLON.exec(text) ?? DEF_DASH.exec(text) ?? (dl ? [dl[0], "", dl[1], dl[2]] : null);
      const term = d ? plain(d[2]) : "";
      if (d && term && words(term) <= 5 && !/[.!?,;:]$/.test(term) && (d[1] || LIST.test(raw) || /^[A-ZА-ЯЁ]/.test(term))) {
        add2("def", `\u0427\u0442\u043E \u0442\u0430\u043A\u043E\u0435 \xAB${term}\xBB?`, d[3].trim(), i);
      } else {
        const marks = [...text.matchAll(MARK)].filter((m) => words(m[1] ?? m[2] ?? m[3]) <= 8).slice(0, MAX_CLOZE_PER_LINE);
        if (marks.length && words(plain(text)) >= 3) {
          for (const m of marks) {
            const answer = (m[1] ?? m[2] ?? m[3]).trim();
            const at = m.index ?? 0;
            const q = plain(text.slice(0, at)) + (at > 0 ? " " : "") + BLANK + " " + plain(text.slice(at + m[0].length));
            add2("cloze", q.replace(/\s+/g, " ").replace(/ ([,.;:!?])/g, "$1").trim(), answer, i);
          }
        }
      }
    }
    if (cur && cards.length > before) cur.cards += cards.length - before;
  }
  for (const sec of sections) {
    const text = trimBlank(sec.body);
    if (sec.cards > 0 || plain(text.join(" ")).length < 15) continue;
    add2("head", `\u0427\u0442\u043E \u0442\u044B \u043F\u043E\u043C\u043D\u0438\u0448\u044C \u043F\u0440\u043E \xAB${sec.title}\xBB?`, clip(text), sec.line);
  }
  if (!cards.length) {
    const text = trimBlank(lines);
    if (plain(text.join(" ")).length >= 20) add2("note", `\u041E \u0447\u0451\u043C \u0437\u0430\u043C\u0435\u0442\u043A\u0430 \xAB${title}\xBB? \u0412\u0441\u043F\u043E\u043C\u043D\u0438 \u0433\u043B\u0430\u0432\u043D\u043E\u0435.`, clip(text), 0);
  }
  return cards;
}
function trimBlank(lines) {
  let a = 0;
  let b = lines.length;
  while (a < b && !lines[a].trim()) a++;
  while (b > a && !lines[b - 1].trim()) b--;
  return lines.slice(a, b);
}
function clip(lines) {
  const out = lines.slice(0, MAX_ANSWER_LINES).join("\n");
  return lines.length > MAX_ANSWER_LINES ? `${out}

\u2026` : out;
}
function pickCards(cards, max, turn, weak) {
  if (cards.length <= max) return cards;
  const w = cards.filter((c) => weak(c.id));
  const rest = cards.filter((c) => !weak(c.id));
  const out = w.slice(0, max);
  const start = rest.length ? turn * max % rest.length : 0;
  for (let i = 0; out.length < max && i < rest.length; i++) out.push(rest[(start + i) % rest.length]);
  return out.sort((a, b) => a.line - b.line);
}

// src/srs.ts
var GRADES = [
  { g: 0, label: "\u0417\u0430\u0431\u044B\u043B", key: "1" },
  { g: 1, label: "\u0421 \u0442\u0440\u0443\u0434\u043E\u043C", key: "2" },
  { g: 2, label: "\u041F\u043E\u043C\u043D\u044E", key: "3" },
  { g: 3, label: "\u041B\u0435\u0433\u043A\u043E", key: "4" }
];
var MAX_INTERVAL = 365;
var FIRE_MAX = 5;
var DAY3 = 864e5;
function dayNum(key2) {
  const [y, m, d] = key2.split("-").map(Number);
  return Math.round(Date.UTC(y, (m || 1) - 1, d || 1) / DAY3);
}
function keyOfDay(n) {
  const d = new Date(n * DAY3);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
}
var addDaysKey = (key2, n) => keyOfDay(dayNum(key2) + n);
var daysBetween3 = (from, to) => dayNum(to) - dayNum(from);
function readState(fm) {
  if (!fm) return null;
  const due = fm["sr-due"];
  const dueKey = typeof due === "string" ? due.slice(0, 10) : due instanceof Date ? due.toISOString().slice(0, 10) : "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dueKey)) return null;
  const num3 = (v, def) => {
    const n = typeof v === "number" ? v : parseFloat(String(v ?? ""));
    return Number.isFinite(n) ? n : def;
  };
  return {
    due: dueKey,
    interval: Math.max(0, Math.round(num3(fm["sr-interval"], 1))),
    ease: Math.max(130, Math.round(num3(fm["sr-ease"], 250))),
    streak: Math.max(0, Math.round(num3(fm["sr-streak"], 0)))
  };
}
function writeState(fm, st) {
  fm["sr-due"] = st.due;
  fm["sr-interval"] = st.interval;
  fm["sr-ease"] = st.ease;
  fm["sr-streak"] = st.streak;
}
function schedule(prev, g, today) {
  const ease0 = prev?.ease ?? 250;
  const streak0 = prev?.streak ?? 0;
  let base = prev?.interval ?? 0;
  if (prev && g >= 2) {
    const late = daysBetween3(prev.due, today);
    if (late > 0) base = Math.round((base + base + late) / 2);
  }
  let interval;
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
      interval = streak0 === 0 ? 1 : streak0 === 1 ? 3 : Math.max(base + 1, Math.round(base * ease0 / 100));
      streak = streak0 + 1;
      break;
    default:
      interval = streak0 === 0 ? 4 : Math.max(base + 2, Math.round(base * ease0 / 100 * 1.3));
      ease = ease0 + 15;
      streak = streak0 + 1;
  }
  interval = Math.min(MAX_INTERVAL, interval);
  return { due: addDaysKey(today, interval), interval, ease, streak };
}
function noteGrade(cardGrades) {
  if (!cardGrades.length) return 2;
  const avg = cardGrades.reduce((a, g) => a + g, 0) / cardGrades.length;
  return Math.max(0, Math.min(3, Math.floor(avg + 0.25)));
}
function fireOf(st, today) {
  if (!st) return { level: 0, state: "new", inDays: 0 };
  const inDays = daysBetween3(today, st.due);
  if (st.streak <= 0 && st.interval === 0) return { level: 0, state: "new", inDays };
  const full = Math.min(FIRE_MAX, st.streak);
  if (full <= 0) return { level: 0, state: "out", inDays };
  if (inDays > 0) return { level: full, state: "lit", inDays };
  if (inDays === 0) return { level: full, state: "due", inDays };
  const steps = Math.ceil(-inDays / Math.max(1, st.interval / 2));
  const level = full - steps;
  return level > 0 ? { level, state: "smolder", inDays } : { level: 0, state: "out", inDays };
}
function whenRu(days) {
  if (days <= 0) return "\u0441\u0435\u0433\u043E\u0434\u043D\u044F";
  if (days === 1) return "\u0437\u0430\u0432\u0442\u0440\u0430";
  if (days < 30) return `\u0447\u0435\u0440\u0435\u0437 ${days} \u0434\u043D.`;
  if (days < 365) return `\u0447\u0435\u0440\u0435\u0437 ${Math.round(days / 30)} \u043C\u0435\u0441.`;
  return "\u0447\u0435\u0440\u0435\u0437 \u0433\u043E\u0434";
}

// src/study.ts
function looksLikeIndex(cache) {
  if (!cache) return false;
  const fm = cache.frontmatter;
  if (fm?.["folder-index"] === true) return true;
  const css = fm?.cssclasses ?? fm?.cssclass;
  if ((Array.isArray(css) ? css : [css]).some((c) => c === "folder-hub-index")) return true;
  const items2 = cache.listItems?.length ?? 0;
  const links = (cache.links?.length ?? 0) + (cache.embeds?.length ?? 0);
  const prose = (cache.sections ?? []).some((s) => !["yaml", "heading", "list", "thematicBreak"].includes(s.type));
  return !prose && items2 >= 3 && links >= items2 * 0.7;
}
var emptyData = () => ({ days: {}, fresh: {}, weak: {} });
var StudyManager = class {
  constructor(plugin) {
    this.plugin = plugin;
    this.data = emptyData();
    this.listeners = /* @__PURE__ */ new Set();
    this.cache = null;
    /** States just written, until the metadata cache catches up with the frontmatter. */
    this.fresh = /* @__PURE__ */ new Map();
  }
  load(raw) {
    const d = raw ?? {};
    this.data = { days: { ...d.days ?? {} }, fresh: { ...d.fresh ?? {} }, weak: { ...d.weak ?? {} } };
  }
  toJSON() {
    return this.data;
  }
  get enabled() {
    return this.plugin.settings.studyEnabled;
  }
  start() {
    const p = this.plugin;
    const dirty = () => this.changed();
    p.registerEvent(p.app.metadataCache.on("changed", dirty));
    p.registerEvent(p.app.vault.on("delete", dirty));
    p.registerEvent(p.app.vault.on("rename", dirty));
  }
  onChange(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
  changed() {
    this.cache = null;
    for (const fn of this.listeners) fn();
  }
  // ------------------------------------------------------------ what
  /** Does this module (or a module above it) study? */
  isStudyModule(m) {
    const mods = this.plugin.modules;
    let cur = m;
    for (let i = 0; cur && i <= mods.list.length; i++) {
      if (cur.study) return true;
      cur = mods.parentOf(cur.id);
    }
    return false;
  }
  /** Full name with parents: "Биология / Клетка". */
  moduleName(m) {
    const names = [m.name];
    const mods = this.plugin.modules;
    let cur = mods.parentOf(m.id);
    for (let i = 0; cur && i < mods.list.length; i++) {
      names.unshift(cur.name);
      cur = mods.parentOf(cur.id);
    }
    return names.join(" / ");
  }
  tagged(file) {
    const tag = "#" + this.plugin.settings.studyTag.replace(/^#/, "").trim().toLowerCase();
    if (tag.length < 2) return false;
    const cache = this.plugin.app.metadataCache.getFileCache(file);
    const tags = cache ? (0, import_obsidian12.getAllTags)(cache) ?? [] : [];
    return tags.some((t) => t.toLowerCase() === tag || t.toLowerCase().startsWith(tag + "/"));
  }
  /** Every note being studied, with its fire. Cached for a few seconds. */
  items() {
    const p = this.plugin;
    const version = p.modules.version;
    if (this.cache && this.cache.version === version && Date.now() - this.cache.at < 5e3) return this.cache.items;
    const today = todayKey();
    const owner = /* @__PURE__ */ new Map();
    const members = p.modules.members();
    for (const m of p.modules.list) for (const path of members.get(m.id) ?? []) owner.set(path, m);
    const items2 = [];
    if (this.enabled) {
      for (const file of p.app.vault.getMarkdownFiles()) {
        const module2 = owner.get(file.path) ?? null;
        const fm = p.app.metadataCache.getFileCache(file)?.frontmatter;
        let state = readState(fm);
        const just = this.fresh.get(file.path);
        if (just) {
          if (state && state.due === just.due && state.streak === just.streak) this.fresh.delete(file.path);
          else state = just;
        }
        const inModule = !!module2 && this.isStudyModule(module2);
        if (!inModule && !state && !this.tagged(file)) continue;
        if (fm?.["sr-off"] === true) continue;
        if (p.isIndexNote(file) || looksLikeIndex(p.app.metadataCache.getFileCache(file))) continue;
        items2.push({ file, module: inModule || module2 ? module2 : null, state, fire: fireOf(state, today) });
      }
    }
    this.cache = { at: Date.now(), version, items: items2 };
    return items2;
  }
  itemFor(file) {
    return this.items().find((i) => i.file.path === file.path);
  }
  newLeftToday() {
    return Math.max(0, this.plugin.settings.studyNewPerDay - (this.data.fresh[todayKey()] ?? 0));
  }
  /**
   * Today's queue: due notes (the most overdue, relative to their interval,
   * first), then new ones up to the daily limit. `module` narrows it to one
   * module (with its sub-modules).
   */
  queue(module2, withNew = true) {
    const today = todayKey();
    const inScope = (i) => !module2 || i.module && (i.module.id === module2 || this.descends(i.module, module2));
    const all = this.items().filter(inScope);
    const due = all.filter((i) => i.state && daysBetween3(i.state.due, today) >= 0).sort((a, b) => overdue(b, today) - overdue(a, today));
    if (!withNew) return due;
    const fresh2 = all.filter((i) => !i.state).sort((a, b) => a.file.stat.ctime - b.file.stat.ctime);
    return [...due, ...fresh2.slice(0, this.newLeftToday())];
  }
  descends(m, ancestor) {
    const mods = this.plugin.modules;
    let cur = mods.parentOf(m.id);
    for (let i = 0; cur && i < mods.list.length; i++) {
      if (cur.id === ancestor) return true;
      cur = mods.parentOf(cur.id);
    }
    return false;
  }
  /** Notes due on each of the next `days` days (index 0 = today, overdue included). */
  forecast(days = 7) {
    const today = todayKey();
    const out = new Array(days).fill(0);
    for (const i of this.items()) {
      if (!i.state) continue;
      const d = Math.max(0, daysBetween3(today, i.state.due));
      if (d < days) out[d]++;
    }
    return out;
  }
  /** Days in a row with at least one review (today or ending yesterday). */
  streak() {
    const today = todayKey();
    let day = this.data.days[today] ? today : addDaysKey(today, -1);
    let n = 0;
    while (this.data.days[day]) {
      n++;
      day = addDaysKey(day, -1);
    }
    return n;
  }
  // ------------------------------------------------------------ review
  async cards(file) {
    return makeCards(await this.plugin.app.vault.cachedRead(file), file.basename);
  }
  isWeak(id) {
    return id in this.data.weak;
  }
  /** Saves one note's review: grades of its cards → the note's grade → new schedule. */
  async review(file, cards) {
    const p = this.plugin;
    const today = todayKey();
    const prev = readState(p.app.metadataCache.getFileCache(file)?.frontmatter);
    const before = fireOf(prev, today);
    const grade = noteGrade(cards.map((c) => c.g));
    const state = schedule(prev, grade, today);
    await p.app.fileManager.processFrontMatter(file, (fm) => writeState(fm, state));
    this.fresh.set(file.path, state);
    for (const c of cards) {
      if (c.g <= 1) this.data.weak[c.id] = today;
      else delete this.data.weak[c.id];
    }
    this.data.days[today] = (this.data.days[today] ?? 0) + 1;
    if (!prev) this.data.fresh[today] = (this.data.fresh[today] ?? 0) + 1;
    this.prune(today);
    await p.persist();
    this.changed();
    return { grade, before, after: fireOf(state, today), state };
  }
  /** Takes a note out of studying (`sr-off: true`), or puts it back. */
  async setOff(file, off) {
    await this.plugin.app.fileManager.processFrontMatter(file, (fm) => {
      if (off) fm["sr-off"] = true;
      else delete fm["sr-off"];
    });
    this.changed();
  }
  /** Starts studying a note outside study modules: due today. */
  async add(file) {
    const today = todayKey();
    await this.plugin.app.fileManager.processFrontMatter(file, (fm) => {
      delete fm["sr-off"];
      if (!readState(fm)) writeState(fm, { due: today, interval: 0, ease: 250, streak: 0 });
    });
    this.changed();
  }
  prune(today) {
    const old = addDaysKey(today, -400);
    for (const k of Object.keys(this.data.days)) if (k < old) delete this.data.days[k];
    for (const k of Object.keys(this.data.fresh)) if (k < addDaysKey(today, -7)) delete this.data.fresh[k];
    const weak = Object.entries(this.data.weak);
    if (weak.length > 2e3) {
      weak.sort((a, b) => a[1] < b[1] ? -1 : 1);
      for (const [k] of weak.slice(0, weak.length - 2e3)) delete this.data.weak[k];
    }
  }
};
function overdue(i, today) {
  if (!i.state) return -1;
  return daysBetween3(i.state.due, today) / Math.max(1, i.state.interval);
}

// src/ideas-view.ts
var import_obsidian13 = require("obsidian");

// src/stem.ts
var VOWELS = "\u0430\u0435\u0438\u043E\u0443\u044B\u044D\u044E\u044F";
var PERFECTIVE_1 = ["\u0432\u0448\u0438\u0441\u044C", "\u0432\u0448\u0438", "\u0432"];
var PERFECTIVE_2 = ["\u0438\u0432\u0448\u0438\u0441\u044C", "\u044B\u0432\u0448\u0438\u0441\u044C", "\u0438\u0432\u0448\u0438", "\u044B\u0432\u0448\u0438", "\u0438\u0432", "\u044B\u0432"];
var REFLEXIVE = ["\u0441\u044F", "\u0441\u044C"];
var ADJECTIVE = ["\u0438\u043C\u0438", "\u044B\u043C\u0438", "\u0435\u0433\u043E", "\u043E\u0433\u043E", "\u0435\u043C\u0443", "\u043E\u043C\u0443", "\u0435\u0435", "\u0438\u0435", "\u044B\u0435", "\u043E\u0435", "\u0435\u0439", "\u0438\u0439", "\u044B\u0439", "\u043E\u0439", "\u0435\u043C", "\u0438\u043C", "\u044B\u043C", "\u043E\u043C", "\u0438\u0445", "\u044B\u0445", "\u0443\u044E", "\u044E\u044E", "\u0430\u044F", "\u044F\u044F", "\u043E\u044E", "\u0435\u044E"];
var PARTICIPLE_1 = ["\u0435\u043C", "\u043D\u043D", "\u0432\u0448", "\u044E\u0449", "\u0449"];
var PARTICIPLE_2 = ["\u0438\u0432\u0448", "\u044B\u0432\u0448", "\u0443\u044E\u0449"];
var VERB_1 = ["\u0435\u0448\u044C", "\u043D\u043D\u043E", "\u0435\u0442\u0435", "\u0439\u0442\u0435", "\u043B\u0430", "\u043D\u0430", "\u043B\u0438", "\u0439", "\u043B", "\u0435\u043C", "\u043D", "\u043B\u043E", "\u043D\u043E", "\u0435\u0442", "\u044E\u0442", "\u043D\u044B", "\u0442\u044C"];
var VERB_2 = ["\u0443\u0439\u0442\u0435", "\u0435\u0439\u0442\u0435", "\u0438\u043B\u0430", "\u044B\u043B\u0430", "\u0435\u043D\u0430", "\u0438\u0442\u0435", "\u0438\u043B\u0438", "\u044B\u043B\u0438", "\u0438\u043B\u043E", "\u044B\u043B\u043E", "\u0435\u043D\u043E", "\u0443\u0435\u0442", "\u0443\u044E\u0442", "\u0435\u043D\u044B", "\u0438\u0442\u044C", "\u044B\u0442\u044C", "\u0438\u0448\u044C", "\u0435\u0439", "\u0443\u0439", "\u0438\u043B", "\u044B\u043B", "\u0438\u043C", "\u044B\u043C", "\u0435\u043D", "\u044F\u0442", "\u0438\u0442", "\u044B\u0442", "\u0443\u044E", "\u044E"];
var NOUN = ["\u0438\u044F\u043C\u0438", "\u044F\u043C\u0438", "\u0430\u043C\u0438", "\u0438\u0435\u0439", "\u0438\u044F\u043C", "\u0438\u0435\u043C", "\u0438\u044F\u0445", "\u0435\u0432", "\u043E\u0432", "\u0438\u0435", "\u044C\u0435", "\u0435\u0438", "\u0438\u0438", "\u0435\u0439", "\u043E\u0439", "\u0438\u0439", "\u044F\u043C", "\u0435\u043C", "\u0430\u043C", "\u043E\u043C", "\u044F\u0445", "\u0430\u0445", "\u0438\u044E", "\u044C\u044E", "\u0438\u044F", "\u044C\u044F", "\u0430", "\u0435", "\u0438", "\u0439", "\u043E", "\u0443", "\u044B", "\u044C", "\u044E", "\u044F"];
var byLength = (a) => [...a].sort((x, y) => y.length - x.length);
var P1 = byLength(PERFECTIVE_1);
var P2 = byLength(PERFECTIVE_2);
var ADJ = byLength(ADJECTIVE);
var PT1 = byLength(PARTICIPLE_1);
var PT2 = byLength(PARTICIPLE_2);
var V1 = byLength(VERB_1);
var V2 = byLength(VERB_2);
var N2 = byLength(NOUN);
function strip(w, start, list, afterAYa = false) {
  for (const e of list) {
    if (w.length - e.length < start || !w.endsWith(e)) continue;
    if (afterAYa) {
      const prev = w[w.length - e.length - 1];
      if (prev !== "\u0430" && prev !== "\u044F") continue;
    }
    return w.slice(0, w.length - e.length);
  }
  return null;
}
function regions(w) {
  let rv = w.length;
  for (let i = 0; i < w.length; i++)
    if (VOWELS.includes(w[i])) {
      rv = i + 1;
      break;
    }
  const after = (from) => {
    for (let i = from; i < w.length - 1; i++) if (VOWELS.includes(w[i]) && !VOWELS.includes(w[i + 1])) return i + 2;
    return w.length;
  };
  const r12 = after(0);
  return { rv, r2: after(r12) };
}
function stemRu(word) {
  let w = word.toLowerCase().replace(/ё/g, "\u0435");
  if (w.length < 3) return w;
  const { rv, r2 } = regions(w);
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
      else w = strip(w, rv, N2) ?? w;
    }
  }
  if (w.length > rv && w.endsWith("\u0438")) w = w.slice(0, -1);
  if (w.length - 4 >= r2 && w.endsWith("\u043E\u0441\u0442\u044C")) w = w.slice(0, -4);
  else if (w.length - 3 >= r2 && w.endsWith("\u043E\u0441\u0442")) w = w.slice(0, -3);
  if (w.endsWith("\u0435\u0439\u0448\u0435") && w.length - 4 >= rv) w = w.slice(0, -4);
  else if (w.endsWith("\u0435\u0439\u0448") && w.length - 3 >= rv) w = w.slice(0, -3);
  if (w.endsWith("\u043D\u043D")) w = w.slice(0, -1);
  else if (w.endsWith("\u044C") && w.length - 1 >= rv) w = w.slice(0, -1);
  return w;
}
function stemEn(word) {
  let w = word.toLowerCase();
  if (w.length < 4) return w;
  if (w.endsWith("ies") && w.length > 4) return w.slice(0, -3) + "y";
  if (/(ss|sh|ch|x|z)es$/.test(w)) return w.slice(0, -2);
  if (w.endsWith("ing") && w.length > 5) w = w.slice(0, -3);
  else if (w.endsWith("ed") && w.length > 4) w = w.slice(0, -2);
  else if (w.endsWith("ly") && w.length > 4) w = w.slice(0, -2);
  else if (w.endsWith("s") && !w.endsWith("ss") && !w.endsWith("us")) w = w.slice(0, -1);
  if (/([bdgmnprt])\1$/.test(w)) w = w.slice(0, -1);
  return w;
}
function sameStem(a, b) {
  if (a === b) return true;
  const [s, l] = a.length < b.length ? [a, b] : [b, a];
  return s.length >= 4 && l.length - s.length <= 2 && l.startsWith(s);
}
function stem(word) {
  return /[а-яё]/i.test(word) ? stemRu(word) : stemEn(word);
}
var STOP = new Set(
  "\u0438 \u0432 \u0432\u043E \u043D\u0435 \u0447\u0442\u043E \u043E\u043D \u043D\u0430 \u044F \u0441 \u0441\u043E \u043A\u0430\u043A \u0430 \u0442\u043E \u0432\u0441\u0435 \u043E\u043D\u0430 \u0442\u0430\u043A \u0435\u0433\u043E \u043D\u043E \u0434\u0430 \u0442\u044B \u043A \u0443 \u0436\u0435 \u0432\u044B \u0437\u0430 \u0431\u044B \u043F\u043E \u0442\u043E\u043B\u044C\u043A\u043E \u0435\u0435 \u043C\u043D\u0435 \u0431\u044B\u043B\u043E \u0432\u043E\u0442 \u043E\u0442 \u043C\u0435\u043D\u044F \u0435\u0449\u0435 \u043D\u0435\u0442 \u043E \u0438\u0437 \u0435\u043C\u0443 \u0442\u0435\u043F\u0435\u0440\u044C \u043A\u043E\u0433\u0434\u0430 \u0434\u0430\u0436\u0435 \u043D\u0443 \u0432\u0434\u0440\u0443\u0433 \u043B\u0438 \u0435\u0441\u043B\u0438 \u0443\u0436\u0435 \u0438\u043B\u0438 \u043D\u0438 \u0431\u044B\u0442\u044C \u0431\u044B\u043B \u043D\u0435\u0433\u043E \u0434\u043E \u0432\u0430\u0441 \u043D\u0438\u0431\u0443\u0434\u044C \u043E\u043F\u044F\u0442\u044C \u0443\u0436 \u0432\u0430\u043C \u0432\u0435\u0434\u044C \u0442\u0430\u043C \u043F\u043E\u0442\u043E\u043C \u0441\u0435\u0431\u044F \u043D\u0438\u0447\u0435\u0433\u043E \u0435\u0439 \u043C\u043E\u0436\u0435\u0442 \u043E\u043D\u0438 \u0442\u0443\u0442 \u0433\u0434\u0435 \u0435\u0441\u0442\u044C \u043D\u0430\u0434\u043E \u043D\u0435\u0439 \u0434\u043B\u044F \u043C\u044B \u0442\u0435\u0431\u044F \u0438\u0445 \u0447\u0435\u043C \u0431\u044B\u043B\u0430 \u0441\u0430\u043C \u0447\u0442\u043E\u0431 \u0431\u0435\u0437 \u0431\u0443\u0434\u0442\u043E \u0447\u0435\u0433\u043E \u0440\u0430\u0437 \u0442\u043E\u0436\u0435 \u0441\u0435\u0431\u0435 \u043F\u043E\u0434 \u0431\u0443\u0434\u0435\u0442 \u0436 \u0442\u043E\u0433\u0434\u0430 \u043A\u0442\u043E \u044D\u0442\u043E\u0442 \u0442\u043E\u0433\u043E \u043F\u043E\u0442\u043E\u043C\u0443 \u044D\u0442\u043E\u0433\u043E \u043A\u0430\u043A\u043E\u0439 \u0441\u043E\u0432\u0441\u0435\u043C \u043D\u0438\u043C \u0437\u0434\u0435\u0441\u044C \u044D\u0442\u043E\u043C \u043E\u0434\u0438\u043D \u043F\u043E\u0447\u0442\u0438 \u043C\u043E\u0439 \u0442\u0435\u043C \u0447\u0442\u043E\u0431\u044B \u043D\u0435\u0435 \u0441\u0435\u0439\u0447\u0430\u0441 \u0431\u044B\u043B\u0438 \u043A\u0443\u0434\u0430 \u0437\u0430\u0447\u0435\u043C \u0432\u0441\u0435\u0445 \u043D\u0438\u043A\u043E\u0433\u0434\u0430 \u043C\u043E\u0436\u043D\u043E \u043F\u0440\u0438 \u043D\u0430\u043A\u043E\u043D\u0435\u0446 \u0434\u0432\u0430 \u043E\u0431 \u0434\u0440\u0443\u0433\u043E\u0439 \u0445\u043E\u0442\u044C \u043F\u043E\u0441\u043B\u0435 \u043D\u0430\u0434 \u0431\u043E\u043B\u044C\u0448\u0435 \u0442\u043E\u0442 \u0447\u0435\u0440\u0435\u0437 \u044D\u0442\u0438 \u043D\u0430\u0441 \u043F\u0440\u043E \u0432\u0441\u0435\u0433\u043E \u043D\u0438\u0445 \u043A\u0430\u043A\u0430\u044F \u043C\u043D\u043E\u0433\u043E \u0440\u0430\u0437\u0432\u0435 \u0442\u0440\u0438 \u044D\u0442\u0443 \u043C\u043E\u044F \u0432\u043F\u0440\u043E\u0447\u0435\u043C \u0445\u043E\u0440\u043E\u0448\u043E \u0441\u0432\u043E\u044E \u044D\u0442\u043E\u0439 \u043F\u0435\u0440\u0435\u0434 \u0438\u043D\u043E\u0433\u0434\u0430 \u043B\u0443\u0447\u0448\u0435 \u0447\u0443\u0442\u044C \u0442\u043E\u043C \u043D\u0435\u043B\u044C\u0437\u044F \u0442\u0430\u043A\u043E\u0439 \u0438\u043C \u0431\u043E\u043B\u0435\u0435 \u0432\u0441\u0435\u0433\u0434\u0430 \u043A\u043E\u043D\u0435\u0447\u043D\u043E \u0432\u0441\u044E \u043C\u0435\u0436\u0434\u0443 \u044D\u0442\u043E \u044D\u0442\u0430 \u0442\u0430\u043A\u0436\u0435 \u043E\u0447\u0435\u043D\u044C \u043A\u043E\u0442\u043E\u0440\u044B\u0435 \u043A\u043E\u0442\u043E\u0440\u044B\u0439 \u043A\u043E\u0442\u043E\u0440\u0430\u044F \u043A\u043E\u0442\u043E\u0440\u043E\u0435 \u043A\u043E\u0442\u043E\u0440\u044B\u0445 \u0442\u0430\u043A\u0436\u0435 \u043B\u0438\u0448\u044C \u0432\u0435\u0441\u044C \u0432\u0441\u0451 \u0441\u0432\u043E\u0439 \u0435\u0433\u043E \u0435\u0451 their the a an and or of to in on at for is are was were be been it this that with as by from not but".split(" ")
);
function isStop(word) {
  return STOP.has(word.toLowerCase().replace(/ё/g, "\u0435"));
}
function tokens(text) {
  const out = [];
  const re = /[\p{L}\p{N}]+(?:[-'’][\p{L}\p{N}]+)*/gu;
  let m;
  while (m = re.exec(text)) out.push({ word: m[0], stem: stem(m[0]), start: m.index, end: m.index + m[0].length });
  return out;
}
function keyStems(text) {
  return tokens(text).filter((t) => t.word.length > 2 && !isStop(t.word) && !/^\d+$/.test(t.word)).map((t) => t.stem);
}

// src/ideas.ts
var DAY4 = 864e5;
var wordy = (s) => /\p{L}{2,}/u.test(s) && !/[\\$^{}_<>|]/.test(s);
var dateLike = (s) => /^\d{4}-\d{2}-\d{2}/.test(s) || /^\d+$/.test(s);
function maskText(text, keepLinks = false) {
  const blank = (m) => m.replace(/[^\n]/g, " ");
  let t = text.replace(/^---\r?\n[\s\S]*?\r?\n---(\r?\n|$)/, blank);
  t = t.replace(/```[\s\S]*?```/g, blank).replace(/`[^`\n]*`/g, blank);
  t = t.replace(/%%[\s\S]*?%%/g, blank).replace(/<!--[\s\S]*?-->/g, blank);
  t = t.replace(/\$\$[\s\S]*?\$\$/g, blank).replace(/\$(?!\s)(?:\\.|[^$\n\\])+?(?<!\s)\$(?!\d)/g, blank);
  if (!keepLinks) t = t.replace(/!?\[\[[^\]\n]*\]\]/g, blank).replace(/\[[^\]\n]*\]\([^)\n]*\)/g, blank);
  return t;
}
var words2 = (text) => (maskText(text, true).match(/[\p{L}\p{N}]+/gu) ?? []).length;
var ATTACHMENT = /\.(png|jpe?g|gif|svg|webp|bmp|pdf|mp3|mp4|webm|ogg|wav|m4a|mov|canvas|excalidraw|base)$/i;
function rankMissing(unresolved, notes, now) {
  const map = /* @__PURE__ */ new Map();
  for (const [src, links] of Object.entries(unresolved)) {
    for (const [raw, n] of Object.entries(links)) {
      const link = raw.replace(/\.md$/i, "").trim();
      if (!link || ATTACHMENT.test(link) || dateLike(link.split("/").pop() ?? "")) continue;
      let e = map.get(link);
      if (!e) map.set(link, e = { sources: /* @__PURE__ */ new Set(), count: 0, recent: 0 });
      e.sources.add(src);
      e.count += n;
      e.recent = Math.max(e.recent, notes.get(src)?.mtime ?? 0);
    }
  }
  const out = [];
  for (const [link, e] of map) {
    const sources = [...e.sources].sort((a, b) => (notes.get(b)?.mtime ?? 0) - (notes.get(a)?.mtime ?? 0));
    const age = (now - e.recent) / DAY4;
    const score = e.sources.size * 3 + Math.min(e.count, 10) + (age < 3 ? 4 : age < 14 ? 2 : 0);
    const topical = sources.filter((s) => !dateLike((s.split("/").pop() ?? "").replace(/\.md$/i, "")));
    out.push({ link, sources, count: e.count, score, folder: commonFolder(topical.map((s) => notes.get(s)?.folder ?? parentOf(s))) });
  }
  return out.sort((a, b) => b.score - a.score || a.link.localeCompare(b.link));
}
var parentOf = (path) => path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "";
function commonFolder(folders) {
  if (!folders.length) return "";
  const counts = /* @__PURE__ */ new Map();
  for (const f of folders) counts.set(f, (counts.get(f) ?? 0) + 1);
  const [best, n] = [...counts].sort((a, b) => b[1] - a[1])[0];
  return n * 2 >= folders.length ? best : "";
}
function mentionLines(text, link, max = 2) {
  const esc = link.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(`\\[\\[${esc}(?:[#|][^\\]]*)?\\]\\]`, "i");
  const out = [];
  for (const line2 of maskText(text, true).split("\n")) {
    if (!re.test(line2)) continue;
    const clean = line2.replace(/^\s*(?:[-*+]|\d+[.)]|#+|>)\s*/, "").trim();
    if (clean) out.push(clean.length > 220 ? clean.slice(0, 217) + "\u2026" : clean);
    if (out.length >= max) break;
  }
  return out;
}
function skeleton(siblings) {
  if (siblings.length < 2) return [];
  const seen = /* @__PURE__ */ new Map();
  for (const text of siblings) {
    const heads = [...maskText(text).matchAll(/^(#{2,4})\s+(.+?)\s*#*$/gm)];
    const mine = /* @__PURE__ */ new Set();
    heads.forEach((h, i) => {
      const key2 = h[2].toLowerCase().trim();
      if (mine.has(key2) || dateLike(key2)) return;
      mine.add(key2);
      const e = seen.get(key2) ?? { n: 0, pos: 0, level: h[1].length, text: h[2].trim() };
      e.n++;
      e.pos += i / Math.max(1, heads.length - 1);
      seen.set(key2, e);
    });
  }
  const need = Math.max(2, Math.ceil(siblings.length * 0.4));
  return [...seen.values()].filter((e) => e.n >= need).sort((a, b) => a.pos / a.n - b.pos / b.n).slice(0, 8).map((e) => `${"#".repeat(e.level)} ${e.text}`);
}
function draftNote(link, skel, mentions) {
  const parts = [];
  if (skel.length) parts.push(skel.map((h) => `${h}

`).join(""));
  const quoted = mentions.filter((m) => m.lines.length);
  if (quoted.length) {
    parts.push("## \u0423\u043F\u043E\u043C\u0438\u043D\u0430\u043D\u0438\u044F\n");
    for (const m of quoted.slice(0, 6)) for (const l of m.lines) parts.push(`- \u0438\u0437 [[${m.from}]]: ${l}`);
    parts.push("");
  }
  void link;
  return parts.join("\n").replace(/\n{3,}/g, "\n\n").trimStart();
}
function topics(notes, titles) {
  const titleStems = titles.map((t) => keyStems(t).join(" "));
  const map = /* @__PURE__ */ new Map();
  const DEF = /^\s*(?:[-*+]\s+)?\*\*([^*\n]{2,40})\*\*\s*[—–:-]/gm;
  const MARK2 = /\*\*([^*\n]{2,40}?)\*\*|==([^=\n]{2,40}?)==/g;
  for (const n of notes) {
    const text = maskText(n.text);
    const found = /* @__PURE__ */ new Set();
    for (const m of [...text.matchAll(DEF), ...text.matchAll(MARK2)]) {
      const term = (m[1] ?? m[2] ?? "").trim().replace(/[.,;:!?]+$/, "");
      const ws = term.split(/\s+/);
      if (ws.length > 4 || term.length < 3 || !wordy(term) || dateLike(term) || ws.every((w) => isStop(w))) continue;
      const key2 = keyStems(term).join(" ");
      if (!key2 || found.has(key2)) continue;
      found.add(key2);
      let e = map.get(key2);
      if (!e) map.set(key2, e = { term, notes: /* @__PURE__ */ new Set(), forms: /* @__PURE__ */ new Map() });
      e.notes.add(n.path);
      e.forms.set(term, (e.forms.get(term) ?? 0) + 1);
    }
  }
  const out = [];
  for (const [key2, e] of map) {
    if (e.notes.size < 2) continue;
    if (titleStems.some((t) => t === key2 || key2.split(" ").length === 1 && t.split(" ").length === 1 && sameStem(t, key2))) continue;
    const form = [...e.forms].sort((a, b) => b[1] - a[1])[0][0];
    out.push({ term: form[0].toUpperCase() + form.slice(1), notes: [...e.notes] });
  }
  return out.sort((a, b) => b.notes.length - a.notes.length || a.term.localeCompare(b.term));
}
function unlinkedMentions(notes, max = 50) {
  const byFirst = /* @__PURE__ */ new Map();
  for (const n of notes) {
    if (dateLike(n.title)) continue;
    const ts = tokens(n.title);
    const stems = ts.map((t) => t.stem);
    if (!stems.length || ts.length > 5 || ts.length === 1 && (ts[0].word.length < 4 || isStop(ts[0].word))) continue;
    const key2 = stems[0].slice(0, 4);
    const list = byFirst.get(key2) ?? [];
    list.push({ path: n.path, title: n.title, stems });
    byFirst.set(key2, list);
  }
  const out = [];
  for (const n of notes) {
    const text = maskText(n.text);
    const ts = tokens(text);
    const done = /* @__PURE__ */ new Set();
    for (let i = 0; i < ts.length; i++) {
      const cands = byFirst.get(ts[i].stem.slice(0, 4));
      if (!cands) continue;
      for (const c of cands) {
        if (c.path === n.path || done.has(c.path) || n.links.has(c.path)) continue;
        if (i + c.stems.length > ts.length) continue;
        let ok = true;
        for (let k = 0; k < c.stems.length && ok; k++) ok = sameStem(ts[i + k].stem, c.stems[k]);
        if (!ok) continue;
        const start = ts[i].start;
        const end = ts[i + c.stems.length - 1].end;
        if (n.text.slice(start, end).includes("\n")) continue;
        done.add(c.path);
        out.push({ source: n.path, target: c.path, title: c.title, start, end, found: n.text.slice(start, end) });
        if (out.length >= max) return out;
      }
    }
  }
  return out;
}
function linkMention(text, m) {
  if (text.slice(m.start, m.end) !== m.found) return null;
  const link = m.found.toLowerCase() === m.title.toLowerCase() ? `[[${m.title}]]` : `[[${m.title}|${m.found}]]`;
  return text.slice(0, m.start) + link + text.slice(m.end);
}
function hiddenPairs(notes, max = 8) {
  const nb = /* @__PURE__ */ new Map();
  const add2 = (a, b) => {
    if (a === b) return;
    (nb.get(a) ?? nb.set(a, /* @__PURE__ */ new Set()).get(a)).add(b);
  };
  const known = new Set(notes.map((n) => n.path));
  for (const n of notes) for (const l of n.links) if (known.has(l)) {
    add2(n.path, l);
    add2(l, n.path);
  }
  const pairs = /* @__PURE__ */ new Map();
  for (const [mid, set] of nb) {
    if (set.size < 2 || set.size > 60) continue;
    const w = 1 / Math.log(set.size + 1);
    const list = [...set];
    for (let i = 0; i < list.length; i++)
      for (let j = i + 1; j < list.length; j++) {
        const [a, b] = list[i] < list[j] ? [list[i], list[j]] : [list[j], list[i]];
        if (nb.get(a)?.has(b)) continue;
        const key2 = a + "\n" + b;
        const p = pairs.get(key2) ?? { a, b, common: [], score: 0 };
        p.common.push(mid);
        p.score += w;
        pairs.set(key2, p);
      }
  }
  return [...pairs.values()].filter((p) => p.common.length >= 2).sort((x, y) => y.score - x.score).slice(0, max);
}
function thinNotes(notes, max = 8) {
  const out = [];
  for (const n of notes) {
    if (dateLike(n.title)) continue;
    const text = maskText(n.text, true);
    const w = words2(n.text);
    const reasons = [];
    let score = 0;
    if (w < 40 && n.backlinks >= 2) {
      reasons.push(`\u0432\u0441\u0435\u0433\u043E ${w} \u0441\u043B., \u0430 \u0441\u0441\u044B\u043B\u0430\u044E\u0442\u0441\u044F ${n.backlinks}`);
      score += n.backlinks * 2;
    }
    const heads = [...text.matchAll(/^(#{1,6})\s+(.+)$/gm)];
    let empty = 0;
    heads.forEach((h, i) => {
      const from = (h.index ?? 0) + h[0].length;
      const next = heads.slice(i + 1).find((x) => x[1].length <= h[1].length);
      const body = text.slice(from, next?.index ?? text.length).replace(/^#{1,6}\s.*$/gm, "");
      if (!body.trim()) empty++;
    });
    if (empty) {
      reasons.push(`\u043F\u0443\u0441\u0442\u044B\u0445 \u0440\u0430\u0437\u0434\u0435\u043B\u043E\u0432: ${empty}`);
      score += empty * 2;
    }
    const todo = (text.match(/\b(?:TODO|FIXME)\b|дописать|доделать|\?\?\?|- \[ \]/gi) ?? []).length;
    if (todo) {
      reasons.push(`\u043E\u0442\u043C\u0435\u0442\u043E\u043A \xAB\u0434\u043E\u043F\u0438\u0441\u0430\u0442\u044C\xBB: ${todo}`);
      score += todo;
    }
    if (reasons.length) out.push({ path: n.path, reason: reasons.join(", "), score });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, max);
}
function staleNotes(notes, now, max = 5) {
  return notes.filter((n) => !dateLike(n.title) && n.backlinks >= 2 && now - n.mtime > 120 * DAY4).sort((a, b) => b.backlinks - a.backlinks || a.mtime - b.mtime).slice(0, max);
}
function onThisDay(notes, now) {
  const out = [];
  for (const n of notes) {
    const c = new Date(n.ctime);
    if (c.getDate() !== now.getDate()) continue;
    const months = (now.getFullYear() - c.getFullYear()) * 12 + now.getMonth() - c.getMonth();
    if (months === 1) out.push({ note: n, ago: "\u043C\u0435\u0441\u044F\u0446 \u043D\u0430\u0437\u0430\u0434" });
    else if (months === 6) out.push({ note: n, ago: "\u043F\u043E\u043B\u0433\u043E\u0434\u0430 \u043D\u0430\u0437\u0430\u0434" });
    else if (months > 0 && months % 12 === 0) out.push({ note: n, ago: months === 12 ? "\u0433\u043E\u0434 \u043D\u0430\u0437\u0430\u0434" : `${months / 12} ${[2, 3, 4].includes(months / 12) ? "\u0433\u043E\u0434\u0430" : "\u043B\u0435\u0442"} \u043D\u0430\u0437\u0430\u0434` });
  }
  return out.slice(0, 5);
}
var recallStems = (s) => tokens(s).filter((t) => /\d/.test(t.word) || t.word.length > 2 && !isStop(t.word)).map((t) => t.stem);
function keyTerms(text, title, cards = makeCards(text, title), max = 20) {
  const terms = [];
  const seen = [];
  const titleStems = recallStems(title);
  const push = (t) => {
    if (terms.length >= max) return;
    const clean = t.replace(/[*=_`[\]]/g, "").trim().replace(/[.,;:!?]+$/, "");
    if (!clean || !(wordy(clean) || /^\d+(?:[.,]\d+)?$/.test(clean)) || clean.split(/\s+/).length > 5) return;
    const st = recallStems(clean);
    const key2 = st.join(" ");
    if (!key2 || seen.includes(key2)) return;
    if (st.length === titleStems.length && st.every((x, i) => sameStem(x, titleStems[i]))) return;
    seen.push(key2);
    terms.push(clean);
  };
  const body = maskText(text, true);
  const gist = (s, n) => tokens(maskText(s, true)).filter((t) => t.word.length >= 5 && !isStop(t.word) && !/\d/.test(t.word)).sort((a, b) => b.word.length - a.word.length).slice(0, n).forEach((t) => push(t.word.toLowerCase()));
  for (const m of body.matchAll(/\*\*([^*\n]{2,40}?)\*\*|==([^=\n]{2,40}?)==/g)) push(m[1] ?? m[2]);
  for (const m of body.matchAll(/\[\[[^\]|#]+(?:#[^\]|]*)?\|([^\]]+)\]\]|\[\[([^\]|#]+)\]\]/g)) push(m[1] ?? m[2]);
  for (const c of cards) {
    const t = /«(.+)»/.exec(c.q)?.[1];
    if (c.kind === "def" && t) {
      push(t);
      gist(c.a, 2);
    } else if (c.kind === "cloze" || c.kind === "qa") push(c.a);
    else if (c.kind === "head" || c.kind === "note") gist(c.a, 3);
  }
  const freq = /* @__PURE__ */ new Map();
  for (const tk of tokens(body)) {
    if (tk.word.length < 5 || isStop(tk.word) || /\d/.test(tk.word)) continue;
    const e = freq.get(tk.stem) ?? { n: 0, form: tk.word.toLowerCase() };
    e.n++;
    freq.set(tk.stem, e);
  }
  for (const [, e] of [...freq].filter(([, e2]) => e2.n >= 2).sort((a, b) => b[1].n - a[1].n)) push(e.form);
  if (terms.length < 8) for (const [, e] of [...freq].filter(([, e2]) => e2.form.length >= 7)) push(e.form);
  return terms;
}
function recallCheck(terms, typed) {
  const mine = recallStems(typed);
  const has2 = (s) => mine.some((m) => sameStem(m, s));
  const covered = [];
  const missed = [];
  for (const t of terms) {
    const st = recallStems(t);
    const hit = st.length ? st.filter(has2).length / st.length : 0;
    (hit >= 0.6 ? covered : missed).push(t);
  }
  const score = terms.length ? covered.length / terms.length : mine.length ? 1 : 0;
  const grade = score >= 0.85 ? 3 : score >= 0.6 ? 2 : score >= 0.35 ? 1 : 0;
  return { covered, missed, score, grade };
}

// src/ideas-view.ts
var VIEW_TYPE_IDEAS = "obsorg-ideas";
var IdeasManager = class {
  constructor(plugin) {
    this.plugin = plugin;
    this.data = { snooze: {}, never: [], asked: "" };
    this.cache = /* @__PURE__ */ new Map();
    this.listeners = /* @__PURE__ */ new Set();
  }
  load(raw) {
    const d = raw ?? {};
    this.data = { snooze: { ...d.snooze ?? {} }, never: [...d.never ?? []], asked: d.asked ?? "" };
  }
  toJSON() {
    return this.data;
  }
  onChange(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
  changed() {
    for (const fn of this.listeners) fn();
  }
  /** Every note with its text and links (texts cached by modification time). Unreadable files are skipped. */
  async notes() {
    const app = this.plugin.app;
    const resolved = app.metadataCache.resolvedLinks ?? {};
    const back = /* @__PURE__ */ new Map();
    for (const [src, links] of Object.entries(resolved)) for (const t of Object.keys(links ?? {})) if (t !== src) back.set(t, (back.get(t) ?? 0) + 1);
    const files = app.vault.getMarkdownFiles();
    const alive = new Set(files.map((f) => f.path));
    const stale = files.filter((f) => this.cache.get(f.path)?.mtime !== f.stat.mtime);
    for (let i = 0; i < stale.length; i += 50) {
      await Promise.all(
        stale.slice(i, i + 50).map(async (f) => {
          try {
            this.cache.set(f.path, { mtime: f.stat.mtime, text: await app.vault.cachedRead(f) });
          } catch (e) {
            console.warn("ObsOrg: \u043D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u043F\u0440\u043E\u0447\u0438\u0442\u0430\u0442\u044C", f.path, e);
            this.cache.set(f.path, { mtime: f.stat.mtime, text: "" });
          }
        })
      );
    }
    for (const k of [...this.cache.keys()]) if (!alive.has(k)) this.cache.delete(k);
    return files.map((f) => ({
      path: f.path,
      title: f.basename,
      folder: !f.parent || f.parent.path === "/" ? "" : f.parent.path,
      text: this.cache.get(f.path)?.text ?? "",
      mtime: f.stat.mtime,
      ctime: f.stat.ctime,
      links: new Set(Object.keys(resolved[f.path] ?? {}).filter((t) => t.endsWith(".md"))),
      backlinks: back.get(f.path) ?? 0
    }));
  }
  /** Missing notes worth writing, without the snoozed and refused ones. */
  missing(notes) {
    const today = todayKey();
    const map = new Map(notes.map((n) => [n.path, n]));
    return rankMissing(this.plugin.app.metadataCache.unresolvedLinks ?? {}, map, Date.now()).filter(
      (m) => !this.data.never.includes(m.link) && !((this.data.snooze[m.link] ?? "") > today)
    );
  }
  async snooze(link) {
    this.data.snooze[link] = addDaysKey(todayKey(), 1);
    await this.plugin.persist();
    this.changed();
  }
  async refuse(link) {
    if (!this.data.never.includes(link)) this.data.never.push(link);
    delete this.data.snooze[link];
    await this.plugin.persist();
    this.changed();
  }
  /** Creates the missing note with a draft and opens it. */
  async create(link, sources = [], folderHint = "") {
    const app = this.plugin.app;
    const name = link.split("/").pop().replace(/[\\:*?"<>|#^[\]]/g, " ").trim();
    if (!name) return null;
    let folder = link.includes("/") ? link.slice(0, link.lastIndexOf("/")) : folderHint;
    if (!folder && !link.includes("/")) folder = app.fileManager.getNewFileParent(sources[0] ?? "").path;
    folder = folder === "/" ? "" : folder;
    const path = (0, import_obsidian13.normalizePath)(folder ? `${folder}/${name}.md` : `${name}.md`);
    const existing = app.vault.getAbstractFileByPath(path);
    if (existing instanceof import_obsidian13.TFile) {
      await app.workspace.getLeaf(false).openFile(existing);
      return existing;
    }
    if (folder && !(app.vault.getAbstractFileByPath(folder) instanceof import_obsidian13.TFolder)) await app.vault.createFolder(folder).catch(() => void 0);
    const parent = app.vault.getAbstractFileByPath(folder || "/");
    const siblings = parent instanceof import_obsidian13.TFolder ? parent.children.filter((c) => c instanceof import_obsidian13.TFile && c.extension === "md" && !this.plugin.isIndexNote(c)).slice(0, 30) : [];
    const skel = skeleton(await Promise.all(siblings.map((f) => app.vault.cachedRead(f))));
    const mentions = [];
    for (const src of sources.slice(0, 6)) {
      const f = app.vault.getAbstractFileByPath(src);
      if (f instanceof import_obsidian13.TFile) mentions.push({ from: f.basename, lines: mentionLines(await app.vault.cachedRead(f), link) });
    }
    const file = await app.vault.create(path, draftNote(link, skel, mentions));
    delete this.data.snooze[link];
    await this.plugin.persist();
    await app.workspace.getLeaf(false).openFile(file);
    new import_obsidian13.Notice(`\u0421\u043E\u0437\u0434\u0430\u043D\u0430 \u0437\u0430\u043C\u0435\u0442\u043A\u0430 \xAB${name}\xBB${skel.length ? " \u0441 \u0440\u0430\u0437\u0434\u0435\u043B\u0430\u043C\u0438, \u043A\u0430\u043A \u0443 \u0441\u043E\u0441\u0435\u0434\u043D\u0438\u0445" : ""}.`);
    this.changed();
    return file;
  }
  /** Turns one mention into a link in its note. */
  async link(m) {
    const f = this.plugin.app.vault.getAbstractFileByPath(m.source);
    if (!(f instanceof import_obsidian13.TFile)) return false;
    let ok = false;
    await this.plugin.app.vault.process(f, (text) => {
      const next = linkMention(text, m);
      ok = next !== null;
      return next ?? text;
    });
    if (!ok) new import_obsidian13.Notice("\u0417\u0430\u043C\u0435\u0442\u043A\u0430 \u0438\u0437\u043C\u0435\u043D\u0438\u043B\u0430\u0441\u044C \u2014 \u043E\u0431\u043D\u043E\u0432\u0438\u0442\u0435 \u0441\u043F\u0438\u0441\u043E\u043A.");
    this.changed();
    return ok;
  }
  /** Once a day: "write this note today?" for the most wanted missing note. */
  async askToday() {
    const p = this.plugin;
    const today = todayKey();
    if (!p.settings.ideasDaily || this.data.asked === today) return;
    let top;
    try {
      top = this.missing(await this.notes())[0];
    } catch (e) {
      console.error("ObsOrg: \u0432\u043E\u043F\u0440\u043E\u0441 \u0434\u043D\u044F", e);
      return;
    }
    if (!top) return;
    this.data.asked = today;
    await p.persist();
    const frag = createFragment((f) => {
      const box = f.createDiv({ cls: "fh-idea-notice" });
      box.createDiv({ text: `\u{1F4A1} \u041D\u0430\u043F\u0438\u0441\u0430\u0442\u044C \u0441\u0435\u0433\u043E\u0434\u043D\u044F \xAB${top.link}\xBB?` });
      box.createDiv({ cls: "fh-idea-notice-sub", text: `\u041D\u0430 \u043D\u0435\u0451 \u0441\u0441\u044B\u043B\u0430\u044E\u0442\u0441\u044F ${top.sources.length} ${pluralRu(top.sources.length, ["\u0437\u0430\u043C\u0435\u0442\u043A\u0430", "\u0437\u0430\u043C\u0435\u0442\u043A\u0438", "\u0437\u0430\u043C\u0435\u0442\u043E\u043A"])}, \u0430 \u0435\u0451 \u0441\u0430\u043C\u043E\u0439 \u043D\u0435\u0442.` });
      const row = box.createDiv({ cls: "fh-idea-notice-row" });
      const yes = row.createEl("button", { cls: "mod-cta", text: "\u0421\u043E\u0437\u0434\u0430\u0442\u044C" });
      const later = row.createEl("button", { text: "\u0417\u0430\u0432\u0442\u0440\u0430" });
      const no = row.createEl("button", { text: "\u041D\u0435 \u043F\u0440\u0435\u0434\u043B\u0430\u0433\u0430\u0442\u044C" });
      yes.addEventListener("click", () => {
        notice.hide();
        void this.create(top.link, top.sources, top.folder);
      });
      later.addEventListener("click", () => {
        notice.hide();
        void this.snooze(top.link);
      });
      no.addEventListener("click", () => {
        notice.hide();
        void this.refuse(top.link);
      });
    });
    const notice = new import_obsidian13.Notice(frag, 6e4);
  }
};
var IdeasView = class extends import_obsidian13.ItemView {
  constructor(leaf, plugin) {
    super(leaf);
    this.plugin = plugin;
    this.unsub = null;
    this.busy = false;
    this.again = false;
    this.rendered = false;
  }
  getViewType() {
    return VIEW_TYPE_IDEAS;
  }
  getDisplayText() {
    return "\u0418\u0434\u0435\u0438";
  }
  getIcon() {
    return "lightbulb";
  }
  async onOpen() {
    this.contentEl.empty();
    this.contentEl.addClass("fh-cal");
    this.contentEl.addClass("fh-ideas");
    this.contentEl.createDiv({ cls: "fh-card fh-muted", text: `\u041F\u043E\u043C\u043E\u0449\u043D\u0438\u043A ObsOrg ${this.plugin.manifest?.version ?? ""}: \u0438\u0449\u0443 \u0438\u0434\u0435\u0438\u2026` });
    try {
      this.unsub = this.plugin.ideas.onChange(() => void this.render());
      await this.render();
    } catch (e) {
      console.error("ObsOrg: \u041F\u043E\u043C\u043E\u0449\u043D\u0438\u043A", e);
      new import_obsidian13.Notice(`ObsOrg: \u041F\u043E\u043C\u043E\u0449\u043D\u0438\u043A \u043D\u0435 \u043E\u0442\u043A\u0440\u044B\u043B\u0441\u044F \u2014 ${e?.message ?? e}`, 15e3);
    }
  }
  async onClose() {
    this.unsub?.();
    this.contentEl.empty();
  }
  async render() {
    if (this.busy) {
      this.again = true;
      return;
    }
    this.busy = true;
    try {
      if (!this.rendered) {
        this.contentEl.empty();
        this.contentEl.createDiv({ cls: "fh-card fh-muted", text: `\u041F\u043E\u043C\u043E\u0449\u043D\u0438\u043A ObsOrg ${this.plugin.manifest?.version ?? ""}: \u0438\u0449\u0443 \u0438\u0434\u0435\u0438 \u0432 ${this.app.vault.getMarkdownFiles().length} \u0437\u0430\u043C\u0435\u0442\u043A\u0430\u0445\u2026` });
      }
      await this.draw();
    } catch (e) {
      console.error("ObsOrg: \u041F\u043E\u043C\u043E\u0449\u043D\u0438\u043A", e);
      this.contentEl.empty();
      const card = this.contentEl.createDiv({ cls: "fh-card fh-ideas-error" });
      card.createDiv({ cls: "fh-title", text: "\u041F\u043E\u043C\u043E\u0449\u043D\u0438\u043A \u043D\u0435 \u0441\u043C\u043E\u0433 \u043F\u043E\u0441\u0447\u0438\u0442\u0430\u0442\u044C \u0438\u0434\u0435\u0438" });
      card.createDiv({ cls: "fh-muted", text: String(e?.stack ?? e).slice(0, 600) });
      card.createEl("button", { text: "\u0415\u0449\u0451 \u0440\u0430\u0437" }).addEventListener("click", () => void this.render());
    } finally {
      this.busy = false;
    }
    if (this.again) {
      this.again = false;
      void this.render();
    }
  }
  openNote(path) {
    const f = this.app.vault.getAbstractFileByPath(path);
    if (f instanceof import_obsidian13.TFile) void this.app.workspace.getLeaf(false).openFile(f);
  }
  /** Runs one section; if it fails, the rest of the view still shows (with a note about the failed part). */
  section(root, name, fn) {
    try {
      fn();
    } catch (e) {
      console.error(`ObsOrg: \u041F\u043E\u043C\u043E\u0449\u043D\u0438\u043A, \u0440\u0430\u0437\u0434\u0435\u043B \xAB${name}\xBB`, e);
      const card = root.createDiv({ cls: "fh-card fh-ideas-error" });
      card.createDiv({ cls: "fh-muted", text: `\u0420\u0430\u0437\u0434\u0435\u043B \xAB${name}\xBB \u043D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u043F\u043E\u0441\u0447\u0438\u0442\u0430\u0442\u044C: ${e?.message ?? e}` });
    }
  }
  async draw() {
    const p = this.plugin;
    const ideas = p.ideas;
    const notes = await ideas.notes();
    const byPath = new Map(notes.map((n) => [n.path, n]));
    const name = (path) => byPath.get(path)?.title ?? path.split("/").pop().replace(/\.md$/, "");
    const root = this.contentEl;
    const scroll = root.scrollTop;
    root.empty();
    root.toggleClass("fh-no-anim", !p.settings.animations || p.motionReduced());
    root.toggleClass("is-live", this.rendered);
    this.rendered = true;
    const head = root.createDiv({ cls: "fh-card fh-ideas-hero" });
    const t = head.createDiv({ cls: "fh-title fh-study-title" });
    (0, import_obsidian13.setIcon)(t.createSpan({ cls: "fh-ideas-bulb" }), "lightbulb");
    t.createSpan({ text: "\u0418\u0434\u0435\u0438 \u043D\u0430 \u0441\u0435\u0433\u043E\u0434\u043D\u044F" });
    const refresh = t.createEl("button", { cls: "clickable-icon fh-ideas-refresh", attr: { "aria-label": "\u041E\u0431\u043D\u043E\u0432\u0438\u0442\u044C" } });
    (0, import_obsidian13.setIcon)(refresh, "refresh-cw");
    refresh.addEventListener("click", () => void this.render());
    this.section(root, "\u0418\u0434\u0435\u0438 \u043D\u0430 \u0441\u0435\u0433\u043E\u0434\u043D\u044F", () => {
      const missing = ideas.missing(notes);
      if (missing.length) {
        head.createDiv({ cls: "fh-muted", text: "\u0417\u0430\u043C\u0435\u0442\u043A\u0438, \u043D\u0430 \u043A\u043E\u0442\u043E\u0440\u044B\u0435 \u0443\u0436\u0435 \u0435\u0441\u0442\u044C \u0441\u0441\u044B\u043B\u043A\u0438, \u043D\u043E \u0441\u0430\u043C\u0438\u0445 \u0438\u0445 \u043D\u0435\u0442. \u041D\u0430\u043F\u0438\u0441\u0430\u0442\u044C \u0441\u0435\u0433\u043E\u0434\u043D\u044F?" });
        for (const m of missing.slice(0, 3)) this.missingCard(head, m, name);
      } else {
        head.createDiv({ cls: "fh-muted", text: "\u0412\u0441\u0435 \u0441\u0441\u044B\u043B\u043A\u0438 \u0432\u0435\u0434\u0443\u0442 \u043D\u0430 \u0441\u0443\u0449\u0435\u0441\u0442\u0432\u0443\u044E\u0449\u0438\u0435 \u0437\u0430\u043C\u0435\u0442\u043A\u0438." });
      }
      if (missing.length > 3) {
        const card = root.createDiv({ cls: "fh-card" });
        const det = card.createEl("details");
        det.createEl("summary", { cls: "fh-title", text: `\u0415\u0449\u0451 \u043D\u0435\u0441\u0443\u0449\u0435\u0441\u0442\u0432\u0443\u044E\u0449\u0438\u0435 \u0441\u0441\u044B\u043B\u043A\u0438 \xB7 ${missing.length - 3}` });
        for (const m of missing.slice(3, 80)) {
          const row = det.createDiv({ cls: "fh-study-note" });
          row.createSpan({ cls: "fh-study-note-name", text: m.link });
          row.createSpan({ cls: "fh-study-note-when", text: `${m.sources.length} ${pluralRu(m.sources.length, ["\u0441\u0441\u044B\u043B\u043A\u0430", "\u0441\u0441\u044B\u043B\u043A\u0438", "\u0441\u0441\u044B\u043B\u043E\u043A"])}` });
          const b = row.createEl("button", { cls: "fh-study-mod-go", text: "\u0421\u043E\u0437\u0434\u0430\u0442\u044C" });
          b.addEventListener("click", (e) => {
            e.stopPropagation();
            void ideas.create(m.link, m.sources, m.folder);
          });
          row.addEventListener("click", () => this.openNote(m.sources[0]));
          (0, import_obsidian13.setTooltip)(row, `\u0421\u0441\u044B\u043B\u0430\u044E\u0442\u0441\u044F: ${m.sources.map(name).join(", ")}`);
        }
      }
    });
    this.section(root, "\u0422\u0435\u043C\u044B \u0431\u0435\u0437 \u0441\u0432\u043E\u0435\u0439 \u0437\u0430\u043C\u0435\u0442\u043A\u0438", () => {
      const tps = topics(notes, notes.map((n) => n.title)).slice(0, 12);
      if (tps.length) {
        const card = root.createDiv({ cls: "fh-card" });
        card.createDiv({ cls: "fh-title", text: "\u0422\u0435\u043C\u044B \u0431\u0435\u0437 \u0441\u0432\u043E\u0435\u0439 \u0437\u0430\u043C\u0435\u0442\u043A\u0438" });
        card.createDiv({ cls: "fh-muted", text: "\u042D\u0442\u0438 \u0442\u0435\u0440\u043C\u0438\u043D\u044B \u0432\u044B\u0434\u0435\u043B\u0435\u043D\u044B \u0432 \u043D\u0435\u0441\u043A\u043E\u043B\u044C\u043A\u0438\u0445 \u0437\u0430\u043C\u0435\u0442\u043A\u0430\u0445. \u041D\u0430\u0436\u043C\u0438\u0442\u0435, \u0447\u0442\u043E\u0431\u044B \u0441\u043E\u0437\u0434\u0430\u0442\u044C \u0437\u0430\u043C\u0435\u0442\u043A\u0443 \u043E \u0442\u0435\u0440\u043C\u0438\u043D\u0435." });
        const chips = card.createDiv({ cls: "fh-ideas-chips" });
        for (const tp of tps) {
          const c = chips.createEl("button", { cls: "fh-ideas-chip" });
          c.createSpan({ text: tp.term });
          c.createSpan({ cls: "fh-ideas-chip-n", text: String(tp.notes.length) });
          (0, import_obsidian13.setTooltip)(c, `\u0412\u0441\u0442\u0440\u0435\u0447\u0430\u0435\u0442\u0441\u044F \u0432: ${tp.notes.map(name).join(", ")}`);
          c.addEventListener("click", () => void ideas.create(tp.term, tp.notes, ""));
        }
      }
    });
    this.section(root, "\u0421\u0432\u044F\u0437\u0430\u0442\u044C", () => {
      const ments = unlinkedMentions(notes, 40);
      const pairs = hiddenPairs(notes, 6);
      if (ments.length || pairs.length) {
        const card = root.createDiv({ cls: "fh-card" });
        card.createDiv({ cls: "fh-title", text: "\u0421\u0432\u044F\u0437\u0430\u0442\u044C" });
        if (ments.length) card.createDiv({ cls: "fh-muted", text: "\u041D\u0430\u0437\u0432\u0430\u043D\u0438\u0435 \u0434\u0440\u0443\u0433\u043E\u0439 \u0437\u0430\u043C\u0435\u0442\u043A\u0438 \u043D\u0430\u043F\u0438\u0441\u0430\u043D\u043E \u0432 \u0442\u0435\u043A\u0441\u0442\u0435 \u0431\u0435\u0437 \u0441\u0441\u044B\u043B\u043A\u0438:" });
        for (const m of ments.slice(0, 8)) {
          const row = card.createDiv({ cls: "fh-ideas-row" });
          const txt = row.createDiv({ cls: "fh-ideas-row-text" });
          txt.createSpan({ cls: "fh-ideas-strong", text: name(m.source) });
          txt.createSpan({ text: " \u0443\u043F\u043E\u043C\u0438\u043D\u0430\u0435\u0442 " });
          txt.createSpan({ cls: "fh-ideas-strong", text: `\xAB${m.found}\xBB` });
          txt.createSpan({ cls: "fh-muted", text: ` \u2192 [[${m.title}]]` });
          const b = row.createEl("button", { cls: "fh-study-mod-go", text: "\u0421\u0432\u044F\u0437\u0430\u0442\u044C" });
          b.addEventListener("click", () => void ideas.link(m));
          txt.addEventListener("click", () => this.openNote(m.source));
        }
        if (pairs.length) card.createDiv({ cls: "fh-muted fh-ideas-sub", text: "\u041D\u0435 \u0441\u0432\u044F\u0437\u0430\u043D\u044B, \u043D\u043E \u0443 \u043D\u0438\u0445 \u043E\u0431\u0449\u0438\u0435 \u0441\u043E\u0441\u0435\u0434\u0438 \u2014 \u043C\u043E\u0436\u0435\u0442, \u043C\u0435\u0436\u0434\u0443 \u043D\u0438\u043C\u0438 \u0435\u0441\u0442\u044C \u0441\u0432\u044F\u0437\u044C?" });
        for (const pr of pairs) {
          const row = card.createDiv({ cls: "fh-ideas-row" });
          const txt = row.createDiv({ cls: "fh-ideas-row-text" });
          const a = txt.createSpan({ cls: "fh-ideas-strong fh-ideas-link", text: name(pr.a) });
          txt.createSpan({ text: " \u0438 " });
          const b = txt.createSpan({ cls: "fh-ideas-strong fh-ideas-link", text: name(pr.b) });
          txt.createSpan({ cls: "fh-muted", text: ` \xB7 \u043E\u0431\u0449\u0438\u0435: ${pr.common.slice(0, 3).map(name).join(", ")}` });
          a.addEventListener("click", () => this.openNote(pr.a));
          b.addEventListener("click", () => this.openNote(pr.b));
        }
      }
    });
    this.section(root, "\u0414\u043E\u043F\u0438\u0441\u0430\u0442\u044C", () => {
      const thin = thinNotes(notes, 8);
      if (thin.length) {
        const card = root.createDiv({ cls: "fh-card" });
        card.createDiv({ cls: "fh-title", text: "\u0414\u043E\u043F\u0438\u0441\u0430\u0442\u044C" });
        for (const th of thin) {
          const row = card.createDiv({ cls: "fh-study-note" });
          (0, import_obsidian13.setIcon)(row.createSpan({ cls: "fh-ideas-ico" }), "pencil");
          row.createSpan({ cls: "fh-study-note-name", text: name(th.path) });
          row.createSpan({ cls: "fh-study-note-when", text: th.reason });
          row.addEventListener("click", () => this.openNote(th.path));
        }
      }
    });
    this.section(root, "\u0412\u0435\u0440\u043D\u0443\u0442\u044C\u0441\u044F", () => {
      const old = staleNotes(notes, Date.now(), 5);
      const day = onThisDay(notes, /* @__PURE__ */ new Date());
      if (old.length || day.length) {
        const card = root.createDiv({ cls: "fh-card" });
        card.createDiv({ cls: "fh-title", text: "\u0412\u0435\u0440\u043D\u0443\u0442\u044C\u0441\u044F" });
        for (const d of day) {
          const row = card.createDiv({ cls: "fh-study-note" });
          (0, import_obsidian13.setIcon)(row.createSpan({ cls: "fh-ideas-ico" }), "calendar-clock");
          row.createSpan({ cls: "fh-study-note-name", text: d.note.title });
          row.createSpan({ cls: "fh-study-note-when", text: `\u043D\u0430\u043F\u0438\u0441\u0430\u043D\u0430 ${d.ago}` });
          row.addEventListener("click", () => this.openNote(d.note.path));
        }
        for (const n of old) {
          const row = card.createDiv({ cls: "fh-study-note" });
          (0, import_obsidian13.setIcon)(row.createSpan({ cls: "fh-ideas-ico" }), "hourglass");
          row.createSpan({ cls: "fh-study-note-name", text: n.title });
          const months = Math.floor((Date.now() - n.mtime) / (30 * 864e5));
          row.createSpan({ cls: "fh-study-note-when", text: `\u043D\u0435 \u043E\u0442\u043A\u0440\u044B\u0432\u0430\u043B\u0438 ${months} \u043C\u0435\u0441., \u0441\u0441\u044B\u043B\u0430\u044E\u0442\u0441\u044F ${n.backlinks}` });
          row.addEventListener("click", () => this.openNote(n.path));
        }
      }
    });
    root.scrollTop = scroll;
  }
  missingCard(parent, m, name) {
    const ideas = this.plugin.ideas;
    const card = parent.createDiv({ cls: "fh-ideas-missing" });
    const top = card.createDiv({ cls: "fh-ideas-missing-top" });
    top.createSpan({ cls: "fh-ideas-missing-name", text: m.link });
    top.createSpan({ cls: "fh-muted", text: `\u0441\u0441\u044B\u043B\u0430\u044E\u0442\u0441\u044F ${m.sources.length}${m.folder ? ` \xB7 \u0432 \u043F\u0430\u043F\u043A\u0443 \xAB${m.folder}\xBB` : ""}` });
    const from = card.createDiv({ cls: "fh-ideas-missing-from" });
    m.sources.slice(0, 4).forEach((s, i) => {
      if (i) from.createSpan({ text: ", " });
      const a = from.createSpan({ cls: "fh-ideas-link", text: name(s) });
      a.addEventListener("click", () => this.openNote(s));
    });
    if (m.sources.length > 4) from.createSpan({ text: ` \u0438 \u0435\u0449\u0451 ${m.sources.length - 4}` });
    const row = card.createDiv({ cls: "fh-ideas-missing-row" });
    const yes = row.createEl("button", { cls: "mod-cta", text: "\u0421\u043E\u0437\u0434\u0430\u0442\u044C \u0441\u0435\u0433\u043E\u0434\u043D\u044F" });
    yes.addEventListener("click", () => void ideas.create(m.link, m.sources, m.folder));
    row.createEl("button", { text: "\u0417\u0430\u0432\u0442\u0440\u0430" }).addEventListener("click", () => void ideas.snooze(m.link));
    row.createEl("button", { text: "\u041D\u0435 \u043F\u0440\u0435\u0434\u043B\u0430\u0433\u0430\u0442\u044C" }).addEventListener("click", () => void ideas.refuse(m.link));
  }
};

// src/hide-markers.ts
var import_state = require("@codemirror/state");
var import_view = require("@codemirror/view");
var import_obsidian14 = require("obsidian");

// src/render.ts
var BLOCK_START = "%% folder-hub:start %%";
var BLOCK_END = "%% folder-hub:end %%";
function wikilink(linktext) {
  return `[[${linktext}]]`;
}
function sortItems(items2, sortBy, order, subfoldersFirst) {
  const dir = order === "asc" ? 1 : -1;
  const collator = new Intl.Collator(void 0, { numeric: true, sensitivity: "base" });
  return [...items2].sort((a, b) => {
    if (subfoldersFirst && a.isSubIndex !== b.isSubIndex) return a.isSubIndex ? -1 : 1;
    let cmp;
    if (sortBy === "ctime") cmp = a.ctime - b.ctime;
    else if (sortBy === "mtime") cmp = a.mtime - b.mtime;
    else cmp = collator.compare(a.name, b.name);
    if (cmp === 0) cmp = collator.compare(a.path, b.path);
    return cmp * dir;
  });
}
function renderLine(item, index, opts) {
  const link = wikilink(item.linktext);
  switch (opts.layout) {
    case "numbered":
      return `${index + 1}. ${link}`;
    case "custom":
      return applyItemTemplate(opts.itemTemplate, item, index, opts);
    case "list":
    case "table":
    default:
      return `- ${link}`;
  }
}
function applyItemTemplate(template, item, index, opts) {
  const values = {
    link: wikilink(item.linktext),
    linktext: item.linktext,
    name: item.name,
    ext: item.ext,
    path: item.path,
    n: String(index + 1),
    ctime: opts.formatDate(item.ctime),
    mtime: opts.formatDate(item.mtime),
    type: item.isSubIndex ? "folder" : "file"
  };
  return (template || "- {{link}}").replace(
    /\{\{(\w+)\}\}/g,
    (m, key2) => key2 in values ? values[key2] : m
  );
}
function renderItems(items2, opts) {
  if (opts.layout !== "table") return items2.map((it, i) => renderLine(it, i, opts));
  return renderTable(items2, opts);
}
function renderTable(items2, opts) {
  const cols = Math.max(1, Math.min(10, Math.floor(opts.columns) || 1));
  const headers = opts.tableHeaders.split(",").map((h) => h.trim());
  while (headers.length < cols) headers.push("");
  headers.length = cols;
  const lines = [];
  lines.push(`| ${headers.map((h) => h || " ").join(" | ")} |`);
  lines.push(`| ${headers.map(() => "---").join(" | ")} |`);
  const rows = Math.ceil(items2.length / cols);
  for (let r = 0; r < rows; r++) {
    const cells = [];
    for (let c = 0; c < cols; c++) {
      const it = items2[c * rows + r];
      cells.push(it ? wikilink(it.linktext) : " ");
    }
    lines.push(`| ${cells.join(" | ")} |`);
  }
  return lines;
}
function extractBlockBody(content) {
  const start = content.indexOf(BLOCK_START);
  if (start < 0) return null;
  const end = content.indexOf(BLOCK_END, start + BLOCK_START.length);
  if (end < 0) return null;
  const inner = content.slice(start + BLOCK_START.length, end);
  const lines = inner.split("\n");
  if (lines.length && lines[0].trim() === "") lines.shift();
  if (lines.length && lines[lines.length - 1].trim() === "") lines.pop();
  return lines;
}
function buildBlock(body) {
  return [BLOCK_START, ...body, BLOCK_END].join("\n");
}
function applyBlock(content, body) {
  const block = buildBlock(body);
  const start = content.indexOf(BLOCK_START);
  const end = start >= 0 ? content.indexOf(BLOCK_END, start + BLOCK_START.length) : -1;
  if (start >= 0 && end >= 0) {
    return content.slice(0, start) + block + content.slice(end + BLOCK_END.length);
  }
  const trimmed = content.replace(/\s+$/, "");
  return (trimmed ? trimmed + "\n\n" : "") + block + "\n";
}
var LINK_RE = /\[\[([^\]|#^]+)(?:[#^][^\]|]*)?(?:\|[^\]]*)?\]\]/g;
function extractLinkpaths(line2) {
  const out = [];
  for (const m of line2.matchAll(LINK_RE)) out.push(m[1].trim());
  return out;
}
function mergePreserving(existing, items2, resolve, opts) {
  const wanted = new Set(items2.map((i) => i.path));
  const linked = /* @__PURE__ */ new Set();
  const kept = [];
  let linkLines = 0;
  for (const line2 of existing) {
    const linkpaths = extractLinkpaths(line2);
    if (linkpaths.length === 0) {
      kept.push(line2);
      continue;
    }
    const targets = linkpaths.map(resolve).filter((p) => !!p && wanted.has(p));
    if (targets.length === 0) continue;
    targets.forEach((t) => linked.add(t));
    kept.push(line2);
    linkLines++;
  }
  while (kept.length && kept[kept.length - 1].trim() === "") kept.pop();
  for (const item of items2) {
    if (linked.has(item.path)) continue;
    kept.push(renderLine(item, linkLines++, opts));
  }
  return kept;
}
function fillNoteTemplate(template, vars, block) {
  let text = template.replace(/\{\{folder\}\}/g, vars.folder).replace(/\{\{date\}\}/g, vars.date);
  text = vars.tag ? text.replace(/\{\{tag\}\}/g, vars.tag) : text.replace(/^[ \t]*-[ \t]*\{\{tag\}\}[ \t]*\n?/gm, "").replace(/\{\{tag\}\}/g, "");
  if (text.includes("{{list}}")) return text.replace("{{list}}", block);
  return text.replace(/\s+$/, "") + (text.trim() ? "\n\n" : "") + block + "\n";
}
function parentPath(path) {
  const i = path.lastIndexOf("/");
  return i < 0 ? "" : path.slice(0, i);
}
function baseName(path) {
  const i = path.lastIndexOf("/");
  return i < 0 ? path : path.slice(i + 1);
}
function cssString(value) {
  return `"${value.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\a ")}"`;
}
function removeBlock(content) {
  const start = content.indexOf(BLOCK_START);
  if (start < 0) return content;
  const end = content.indexOf(BLOCK_END, start + BLOCK_START.length);
  if (end < 0) return content;
  const before = content.slice(0, start).replace(/[ \t]*\n?[ \t]*$/, "");
  const after = content.slice(end + BLOCK_END.length).replace(/^[ \t]*\n?/, "");
  const joined = before && after ? `${before.replace(/\n+$/, "")}

${after.replace(/^\n+/, "")}` : before + after;
  return joined.replace(/\n{3,}/g, "\n\n");
}

// src/hide-markers.ts
var hidden = import_view.Decoration.replace({ block: true });
function markerLines(text) {
  const out = [];
  if (!text.includes("folder-hub:")) return out;
  let pos = 0;
  for (const line2 of text.split("\n")) {
    const t = line2.trim();
    if (t === BLOCK_START || t === BLOCK_END) out.push([pos, pos + line2.length]);
    pos += line2.length + 1;
  }
  return out;
}
var isLive = (state) => state.field(import_obsidian14.editorLivePreviewField, false) ?? false;
function decorate(state, lines, live) {
  if (!live || !lines.length) return import_view.Decoration.none;
  const b = new import_state.RangeSetBuilder();
  const sel = state.selection.ranges;
  for (const [from, to] of lines) {
    if (sel.some((r) => r.from <= to && r.to >= from)) continue;
    b.add(from, to, hidden);
  }
  return b.finish();
}
function hideMarkersExtension() {
  const field = import_state.StateField.define({
    create(state) {
      const lines = markerLines(state.doc.toString());
      const live = isLive(state);
      return { lines, live, deco: decorate(state, lines, live) };
    },
    update(v, tr) {
      const live = isLive(tr.state);
      const lines = tr.docChanged ? markerLines(tr.state.doc.toString()) : v.lines;
      if (!tr.docChanged && !tr.selection && live === v.live) return v;
      return { lines, live, deco: decorate(tr.state, lines, live) };
    },
    provide: (f) => import_view.EditorView.decorations.from(f, (v) => v.deco)
  });
  return field;
}

// src/study-view.ts
var import_obsidian15 = require("obsidian");
var VIEW_TYPE_STUDY = "obsorg-study";
var STATE_TEXT = {
  new: "\u043D\u043E\u0432\u0430\u044F",
  lit: "\u0433\u043E\u0440\u0438\u0442",
  due: "\u043F\u043E\u0440\u0430 \u043F\u043E\u0432\u0442\u043E\u0440\u0438\u0442\u044C",
  smolder: "\u0442\u043B\u0435\u0435\u0442",
  out: "\u043F\u043E\u0433\u0430\u0441"
};
function renderFire(parent, fire2, opts = {}) {
  const el = parent.createSpan({ cls: `fh-nfire is-${fire2.state}${opts.big ? " is-big" : ""}` });
  el.style.setProperty("--lv", String(fire2.level / FIRE_MAX));
  (0, import_obsidian15.setIcon)(el.createSpan({ cls: "fh-nfire-icon" }), fire2.state === "new" ? "sprout" : "flame");
  if (fire2.level > 0) el.createSpan({ cls: "fh-nfire-n", text: String(fire2.level) });
  if (opts.label) el.createSpan({ cls: "fh-nfire-label", text: fireText(fire2) });
  return el;
}
function fireText(f) {
  if (f.state === "new") return "\u043D\u043E\u0432\u0430\u044F";
  if (f.state === "lit") return `\u0433\u043E\u0440\u0438\u0442 \xB7 \u043F\u043E\u0432\u0442\u043E\u0440\u0438\u0442\u044C ${whenRu(f.inDays)}`;
  if (f.state === "due") return "\u043F\u043E\u0440\u0430 \u043F\u043E\u0432\u0442\u043E\u0440\u0438\u0442\u044C";
  const late = -f.inDays;
  return `${STATE_TEXT[f.state]} \xB7 ${f.state === "out" && late <= 0 ? "\u0437\u0430\u0431\u044B\u0442\u0430" : `\u043F\u0440\u043E\u0441\u0440\u043E\u0447\u0435\u043D\u0430 \u043D\u0430 ${late} ${pluralRu(late, ["\u0434\u0435\u043D\u044C", "\u0434\u043D\u044F", "\u0434\u043D\u0435\u0439"])}`}`;
}
var StudyView = class extends import_obsidian15.ItemView {
  constructor(leaf, plugin) {
    super(leaf);
    this.plugin = plugin;
    this.unsub = null;
    this.timer = null;
    this.rendered = false;
  }
  getViewType() {
    return VIEW_TYPE_STUDY;
  }
  getDisplayText() {
    return "\u0423\u0447\u0451\u0431\u0430";
  }
  getIcon() {
    return "graduation-cap";
  }
  async onOpen() {
    this.contentEl.addClass("fh-cal");
    this.contentEl.addClass("fh-study");
    this.render();
    this.unsub = this.plugin.study.onChange(() => {
      if (this.timer !== null) window.clearTimeout(this.timer);
      this.timer = window.setTimeout(() => {
        this.timer = null;
        this.render();
      }, 300);
    });
    let day = todayKey();
    this.registerInterval(
      window.setInterval(() => {
        if (todayKey() !== day) {
          day = todayKey();
          this.render();
        }
      }, 6e4)
    );
  }
  async onClose() {
    this.unsub?.();
    if (this.timer !== null) window.clearTimeout(this.timer);
    this.contentEl.empty();
  }
  render() {
    const p = this.plugin;
    const st = p.study;
    const root = this.contentEl;
    const scroll = root.scrollTop;
    root.empty();
    root.toggleClass("fh-no-anim", !p.settings.animations || p.motionReduced());
    root.toggleClass("is-live", this.rendered);
    this.rendered = true;
    if (!st.enabled) {
      const card = root.createDiv({ cls: "fh-card" });
      card.createDiv({ cls: "fh-title", text: "\u0423\u0447\u0451\u0431\u0430 \u0432\u044B\u043A\u043B\u044E\u0447\u0435\u043D\u0430" });
      card.createDiv({ cls: "fh-muted", text: "\u0412\u043A\u043B\u044E\u0447\u0438\u0442\u0435 \u043F\u043E\u0432\u0442\u043E\u0440\u0435\u043D\u0438\u0435 \u0432 \u043D\u0430\u0441\u0442\u0440\u043E\u0439\u043A\u0430\u0445 ObsOrg \u2192 \xAB\u0423\u0447\u0451\u0431\u0430\xBB." });
      const b = card.createEl("button", { cls: "mod-cta", text: "\u0412\u043A\u043B\u044E\u0447\u0438\u0442\u044C" });
      b.addEventListener("click", async () => {
        p.settings.studyEnabled = true;
        await p.saveSettings();
        st.changed();
      });
      return;
    }
    const items2 = st.items();
    const today = todayKey();
    const queue = st.queue();
    const due = queue.filter((i) => i.state).length;
    const fresh2 = queue.length - due;
    const lit2 = items2.filter((i) => i.fire.state === "lit" || i.fire.state === "due").length;
    const started = items2.filter((i) => i.state).length;
    const hero = root.createDiv({ cls: "fh-card fh-study-hero" });
    const head = hero.createDiv({ cls: "fh-title fh-study-title" });
    (0, import_obsidian15.setIcon)(head.createSpan({ cls: "fh-study-cap" }), "graduation-cap");
    head.createSpan({ text: "\u0423\u0447\u0451\u0431\u0430" });
    const tiles = hero.createDiv({ cls: "fh-stats-tiles" });
    const tile = (n, label, i, cls = "") => {
      const t = tiles.createDiv({ cls: "fh-stats-tile " + cls });
      t.style.setProperty("--i", String(i));
      t.createDiv({ cls: "fh-stats-num", text: n });
      t.createDiv({ cls: "fh-stats-label", text: label });
    };
    tile(String(due), "\u043F\u043E\u0440\u0430", 0, "is-due");
    tile(String(fresh2), "\u043D\u043E\u0432\u044B\u0445", 1);
    tile(started ? `${lit2}/${started}` : "0", "\u0433\u043E\u0440\u044F\u0442", 2, "is-lit");
    tile(String(st.streak()), "\u0434\u043D\u0435\u0439 \u043F\u043E\u0434\u0440\u044F\u0434", 3);
    const go = hero.createEl("button", { cls: "mod-cta fh-study-go" });
    (0, import_obsidian15.setIcon)(go.createSpan(), "play");
    go.createSpan({ text: queue.length ? `\u041F\u043E\u0432\u0442\u043E\u0440\u0438\u0442\u044C \xB7 ${queue.length}` : "\u041D\u0430 \u0441\u0435\u0433\u043E\u0434\u043D\u044F \u0432\u0441\u0451" });
    go.disabled = !queue.length;
    go.addEventListener("click", () => new ReviewModal(p, queue).open());
    if (!queue.length && items2.length) {
      const next = items2.filter((i) => i.state).map((i) => daysBetween3(today, i.state.due)).filter((d) => d > 0);
      const n = next.length ? Math.min(...next) : 0;
      hero.createDiv({
        cls: "fh-stats-idle",
        text: n ? `\u0412\u0441\u0435 \u043E\u0433\u043D\u0438 \u0433\u043E\u0440\u044F\u0442. \u0421\u043B\u0435\u0434\u0443\u044E\u0449\u0435\u0435 \u043F\u043E\u0432\u0442\u043E\u0440\u0435\u043D\u0438\u0435 ${whenRu(n)}.` : "\u041D\u043E\u0432\u044B\u0435 \u0437\u0430\u043C\u0435\u0442\u043A\u0438 \u043D\u0430 \u0441\u0435\u0433\u043E\u0434\u043D\u044F \u0437\u0430\u043A\u043E\u043D\u0447\u0438\u043B\u0438\u0441\u044C \u2014 \u0437\u0430\u0432\u0442\u0440\u0430 \u0431\u0443\u0434\u0443\u0442 \u0435\u0449\u0451."
      });
    }
    if (!items2.length) {
      const help = root.createDiv({ cls: "fh-card" });
      help.createDiv({ cls: "fh-title", text: "\u0427\u0442\u043E \u0443\u0447\u0438\u0442\u044C?" });
      help.createDiv({
        cls: "fh-muted",
        text: "\u041E\u0442\u043C\u0435\u0442\u044C\u0442\u0435 \u043C\u043E\u0434\u0443\u043B\u0438 \u0433\u0440\u0430\u0444\u0430, \u043A\u043E\u0442\u043E\u0440\u044B\u0435 \u043D\u0443\u0436\u043D\u043E \u043F\u043E\u0432\u0442\u043E\u0440\u044F\u0442\u044C (\u041D\u0430\u0441\u0442\u0440\u043E\u0439\u043A\u0438 ObsOrg \u2192 \xAB\u0423\u0447\u0451\u0431\u0430\xBB \u0438\u043B\u0438 \xAB\u0413\u0440\u0430\u0444: \u043C\u043E\u0434\u0443\u043B\u0438\xBB \u2192 \xAB\u0423\u0447\u0438\u0442\u044C\xBB), \u0438\u043B\u0438 \u043F\u043E\u0441\u0442\u0430\u0432\u044C\u0442\u0435 \u0437\u0430\u043C\u0435\u0442\u043A\u0435 \u0442\u0435\u0433 #" + p.settings.studyTag + ". \u0412\u043E\u043F\u0440\u043E\u0441\u044B \u043F\u043B\u0430\u0433\u0438\u043D \u0441\u0434\u0435\u043B\u0430\u0435\u0442 \u0438\u0437 \u0442\u0435\u043A\u0441\u0442\u0430: \xAB\u0432\u043E\u043F\u0440\u043E\u0441 :: \u043E\u0442\u0432\u0435\u0442\xBB, \xAB**\u0422\u0435\u0440\u043C\u0438\u043D** \u2014 \u043E\u043F\u0440\u0435\u0434\u0435\u043B\u0435\u043D\u0438\u0435\xBB, **\u0436\u0438\u0440\u043D\u044B\u0435** \u0441\u043B\u043E\u0432\u0430, \u0437\u0430\u0433\u043E\u043B\u043E\u0432\u043A\u0438."
      });
      const b = help.createEl("button", { cls: "mod-cta", text: "\u041E\u0442\u043A\u0440\u044B\u0442\u044C \u043D\u0430\u0441\u0442\u0440\u043E\u0439\u043A\u0438" });
      b.addEventListener("click", () => p.openSettings("study"));
      this.renderModuleToggles(root);
      root.scrollTop = scroll;
      return;
    }
    const fc = st.forecast(7);
    const fcCard = root.createDiv({ cls: "fh-card" });
    fcCard.createDiv({ cls: "fh-title", text: "\u041F\u043E\u0432\u0442\u043E\u0440\u0435\u043D\u0438\u044F \u043D\u0430 \u043D\u0435\u0434\u0435\u043B\u044E" });
    const bars = fcCard.createDiv({ cls: "fh-study-fc" });
    const max = Math.max(1, ...fc);
    fc.forEach((n, i) => {
      const col = bars.createDiv({ cls: "fh-study-fc-col" + (i === 0 ? " is-today" : "") });
      col.createDiv({ cls: "fh-study-fc-n", text: n ? String(n) : "" });
      const bar = col.createDiv({ cls: "fh-study-fc-bar" });
      bar.style.setProperty("--h", String(n / max));
      const d = /* @__PURE__ */ new Date();
      d.setDate(d.getDate() + i);
      col.createDiv({ cls: "fh-study-fc-day", text: i === 0 ? "\u0441\u0435\u0433" : i === 1 ? "\u0437\u0430\u0432\u0442" : ["\u0432\u0441", "\u043F\u043D", "\u0432\u0442", "\u0441\u0440", "\u0447\u0442", "\u043F\u0442", "\u0441\u0431"][d.getDay()] });
    });
    const groups = this.groups(items2, queue);
    const sections = [
      ["due", "\u041F\u043E\u0440\u0430 \u043F\u043E\u0432\u0442\u043E\u0440\u044F\u0442\u044C", groups.filter((g) => g.due > 0)],
      ["new", "\u0416\u0434\u0443\u0442 \u0438\u0437\u0443\u0447\u0435\u043D\u0438\u044F", groups.filter((g) => !g.due && g.fresh > 0)],
      ["soon", "\u0421\u043A\u043E\u0440\u043E", groups.filter((g) => !g.due && !g.fresh && g.next <= 3 && g.next > 0)],
      ["ok", "\u0412\u0441\u0451 \u0433\u043E\u0440\u0438\u0442", groups.filter((g) => !g.due && !g.fresh && (g.next > 3 || g.next <= 0))]
    ];
    for (const [key2, title, list] of sections) {
      if (!list.length) continue;
      const card = root.createDiv({ cls: `fh-card fh-study-mods is-${key2}` });
      card.createDiv({ cls: "fh-title", text: title });
      for (const g of list) this.renderGroup(card, g, today);
    }
    const fading = items2.filter((i) => i.fire.state === "smolder" || i.fire.state === "out" && i.state).sort((a, b) => a.fire.inDays - b.fire.inDays).slice(0, 8);
    if (fading.length) {
      const card = root.createDiv({ cls: "fh-card" });
      card.createDiv({ cls: "fh-title", text: "\u0413\u0430\u0441\u043D\u0443\u0442" });
      for (const i of fading) {
        const row = card.createDiv({ cls: "fh-study-note" });
        renderFire(row, i.fire);
        row.createSpan({ cls: "fh-study-note-name", text: i.file.basename });
        row.createSpan({ cls: "fh-study-note-when", text: fireText(i.fire) });
        row.addEventListener("click", () => new ReviewModal(p, [i]).open());
        (0, import_obsidian15.setTooltip)(row, "\u041F\u043E\u0432\u0442\u043E\u0440\u0438\u0442\u044C \u0441\u0435\u0439\u0447\u0430\u0441");
      }
    }
    this.renderModuleToggles(root);
    root.scrollTop = scroll;
  }
  groups(items2, queue) {
    const st = this.plugin.study;
    const today = todayKey();
    const queued = new Set(queue.map((i) => i.file.path));
    const map = /* @__PURE__ */ new Map();
    for (const i of items2) {
      const key2 = i.module?.id ?? "\u2014";
      let g = map.get(key2);
      if (!g) {
        g = {
          key: key2,
          module: i.module,
          name: i.module ? st.moduleName(i.module) : `\u041E\u0442\u0434\u0435\u043B\u044C\u043D\u044B\u0435 \u0437\u0430\u043C\u0435\u0442\u043A\u0438 (#${this.plugin.settings.studyTag})`,
          color: i.module?.color ?? "var(--text-muted)",
          items: [],
          due: 0,
          fresh: 0,
          lit: 0,
          next: 0
        };
        map.set(key2, g);
      }
      g.items.push(i);
      if (queued.has(i.file.path)) {
        if (i.state) g.due++;
        else g.fresh++;
      }
      if (i.fire.state === "lit" || i.fire.state === "due") g.lit++;
      if (i.state) {
        const d = daysBetween3(today, i.state.due);
        if (d > 0 && (!g.next || d < g.next)) g.next = d;
      }
    }
    return [...map.values()].sort((a, b) => b.due - a.due || b.fresh - a.fresh || a.name.localeCompare(b.name));
  }
  renderGroup(parent, g, today) {
    const p = this.plugin;
    const row = parent.createDiv({ cls: "fh-study-mod" });
    row.style.setProperty("--mod", g.color);
    const top = row.createDiv({ cls: "fh-study-mod-top" });
    top.createSpan({ cls: "fh-study-mod-dot" });
    top.createSpan({ cls: "fh-study-mod-name", text: g.name });
    const started = g.items.filter((i) => i.state).length;
    const bits = [];
    if (g.due) bits.push(`${g.due} \u043F\u043E\u0440\u0430`);
    if (g.fresh) bits.push(`${g.fresh} ${pluralRu(g.fresh, ["\u043D\u043E\u0432\u0430\u044F", "\u043D\u043E\u0432\u044B\u0435", "\u043D\u043E\u0432\u044B\u0445"])}`);
    bits.push(`\u0433\u043E\u0440\u044F\u0442 ${g.lit}/${g.items.length}`);
    if (!g.due && g.next > 0) bits.push(`\u0434\u0430\u043B\u044C\u0448\u0435 ${whenRu(g.next)}`);
    top.createSpan({ cls: "fh-study-mod-meta", text: bits.join(" \xB7 ") });
    const scope = g.module?.id;
    if (g.due + g.fresh > 0) {
      const b = top.createEl("button", { cls: "fh-study-mod-go", text: "\u041F\u043E\u0432\u0442\u043E\u0440\u0438\u0442\u044C" });
      b.addEventListener("click", (e) => {
        e.stopPropagation();
        const q = scope ? p.study.queue(scope) : p.study.queue().filter((i) => !i.module);
        new ReviewModal(p, q).open();
      });
    }
    const bar = row.createDiv({ cls: "fh-study-mod-bar" });
    bar.createDiv({ cls: "fh-study-mod-fill" }).style.setProperty("--w", String(g.items.length ? g.lit / g.items.length : 0));
    void started;
    const strip2 = row.createDiv({ cls: "fh-study-strip" });
    for (const i of [...g.items].sort((a, b) => a.file.basename.localeCompare(b.file.basename))) {
      const f = renderFire(strip2, i.fire);
      (0, import_obsidian15.setTooltip)(f, `${i.file.basename} \u2014 ${fireText(i.fire)}`);
      f.addEventListener("click", () => new ReviewModal(p, [i]).open());
    }
    void today;
  }
  /** Quick on/off for modules right here, so nobody has to dig in the settings. */
  renderModuleToggles(root) {
    const p = this.plugin;
    const mods = p.modules.list;
    if (!mods.length) return;
    const card = root.createDiv({ cls: "fh-card fh-study-toggles" });
    const det = card.createEl("details");
    det.createEl("summary", { cls: "fh-title", text: "\u041A\u0430\u043A\u0438\u0435 \u043C\u043E\u0434\u0443\u043B\u0438 \u0443\u0447\u0438\u0442\u044C" });
    for (const m of mods) {
      const parent = p.modules.parentOf(m.id);
      const inherited = !m.study && !!parent && p.study.isStudyModule(parent);
      const lab = det.createEl("label", { cls: "fh-study-toggle" });
      const box = lab.createEl("input", { attr: { type: "checkbox" } });
      box.checked = !!m.study || inherited;
      box.disabled = inherited;
      lab.createSpan({ cls: "fh-study-mod-dot", attr: { style: `--mod:${m.color}` } });
      lab.createSpan({ text: p.study.moduleName(m) });
      box.addEventListener("change", async () => {
        m.study = box.checked;
        await p.saveSettings();
        p.study.changed();
      });
    }
  }
};
var ReviewModal = class _ReviewModal extends import_obsidian15.Modal {
  constructor(plugin, items2, opts = {}) {
    super(plugin.app);
    this.plugin = plugin;
    this.items = items2;
    this.opts = opts;
    this.i = 0;
    this.cards = [];
    this.c = 0;
    this.grades = [];
    this.phase = "question";
    this.result = null;
    this.comp = new import_obsidian15.Component();
    this.log = [];
    this.busy = false;
    /** "By memory": what was typed and how it compares with the note. */
    this.typed = "";
    this.recall = null;
    this.terms = [];
  }
  async onOpen() {
    this.modalEl.addClass("fh-review-modal");
    this.comp.load();
    this.scope.register([], " ", (e) => this.key(e, "space"));
    this.scope.register([], "Enter", (e) => this.key(e, "enter"));
    for (const g of GRADES) this.scope.register([], g.key, (e) => this.key(e, g.key));
    if (!this.items.length) {
      this.phase = "done";
      this.draw();
      return;
    }
    await this.loadNote();
  }
  onClose() {
    this.comp.unload();
    this.contentEl.empty();
    if (this.log.length) this.plugin.study.changed();
  }
  key(e, k) {
    if (e.target?.closest?.("input, textarea")) return true;
    e.preventDefault();
    if (this.phase === "question" && (k === "space" || k === "enter")) this.reveal();
    else if (this.phase === "answer" && /^[1-4]$/.test(k)) void this.grade(Number(k) - 1);
    else if (this.phase === "blurt-result" && /^[1-4]$/.test(k)) void this.gradeRecall(Number(k) - 1);
    else if (this.phase === "result" && (k === "space" || k === "enter")) void this.next();
    else if (this.phase === "done" && k === "enter") this.close();
    return false;
  }
  get item() {
    return this.items[this.i];
  }
  async loadNote() {
    const st = this.plugin.study;
    while (this.i < this.items.length) {
      const file = this.plugin.app.vault.getAbstractFileByPath(this.item.file.path);
      if (file instanceof import_obsidian15.TFile) {
        const all = await st.cards(file);
        const turn = this.item.state?.streak ?? 0;
        this.cards = pickCards(all, this.plugin.settings.studyCardsPerNote, turn, (id) => st.isWeak(id));
        if (this.cards.length) break;
      }
      this.i++;
    }
    if (this.i >= this.items.length) {
      this.phase = "done";
      this.draw();
      return;
    }
    this.c = 0;
    this.grades = [];
    this.result = null;
    this.typed = "";
    this.recall = null;
    this.phase = this.opts.recall ? "blurt" : "question";
    this.draw();
  }
  /** Switches this note to "write what you remember". */
  startBlurt() {
    this.phase = "blurt";
    this.draw();
  }
  async checkBlurt() {
    const file = this.item.file;
    const text = await this.plugin.app.vault.cachedRead(file);
    this.terms = keyTerms(text, file.basename);
    this.recall = recallCheck(this.terms, this.typed);
    this.phase = "blurt-result";
    this.draw();
  }
  async gradeRecall(g) {
    if (this.busy) return;
    this.busy = true;
    try {
      this.result = await this.plugin.study.review(this.item.file, [{ id: `recall:${this.item.file.path}`, g }]);
      this.log.push({ item: this.item, res: this.result });
    } catch (e) {
      console.error("ObsOrg: review not saved", e);
      new import_obsidian15.Notice("\u041D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u0441\u043E\u0445\u0440\u0430\u043D\u0438\u0442\u044C \u043F\u043E\u0432\u0442\u043E\u0440\u0435\u043D\u0438\u0435 \u0432 \u0441\u0432\u043E\u0439\u0441\u0442\u0432\u0430 \u0437\u0430\u043C\u0435\u0442\u043A\u0438.");
    } finally {
      this.busy = false;
    }
    this.phase = "result";
    this.draw();
  }
  reveal() {
    if (this.phase !== "question") return;
    this.phase = "answer";
    this.draw();
  }
  async grade(g) {
    if (this.phase !== "answer" || this.busy) return;
    this.grades.push({ id: this.cards[this.c].id, g });
    if (this.c + 1 < this.cards.length) {
      this.c++;
      this.phase = "question";
      this.draw();
      return;
    }
    this.busy = true;
    try {
      this.result = await this.plugin.study.review(this.item.file, this.grades);
      this.log.push({ item: this.item, res: this.result });
    } catch (e) {
      console.error("ObsOrg: review not saved", e);
      new import_obsidian15.Notice("\u041D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u0441\u043E\u0445\u0440\u0430\u043D\u0438\u0442\u044C \u043F\u043E\u0432\u0442\u043E\u0440\u0435\u043D\u0438\u0435 \u0432 \u0441\u0432\u043E\u0439\u0441\u0442\u0432\u0430 \u0437\u0430\u043C\u0435\u0442\u043A\u0438.");
    } finally {
      this.busy = false;
    }
    this.phase = "result";
    this.draw();
  }
  async next() {
    this.i++;
    await this.loadNote();
  }
  // ------------------------------------------------------------ drawing
  draw() {
    const el = this.contentEl;
    el.empty();
    el.addClass("fh-review");
    if (this.phase === "done") return this.drawDone(el);
    const item = this.item;
    const prog = el.createDiv({ cls: "fh-review-prog" });
    const doneShare = (this.i + (this.phase === "result" ? 1 : this.c / Math.max(1, this.cards.length))) / this.items.length;
    prog.createDiv({ cls: "fh-review-prog-fill" }).style.setProperty("--w", String(doneShare));
    const head = el.createDiv({ cls: "fh-review-head" });
    renderFire(head, this.result ? this.result.after : item.fire, { big: true });
    const names = head.createDiv({ cls: "fh-review-names" });
    const title = names.createEl("a", { cls: "fh-review-title", text: item.file.basename });
    (0, import_obsidian15.setTooltip)(title, "\u041E\u0442\u043A\u0440\u044B\u0442\u044C \u0437\u0430\u043C\u0435\u0442\u043A\u0443 (\u0441\u0435\u0430\u043D\u0441 \u0437\u0430\u043A\u0440\u043E\u0435\u0442\u0441\u044F)");
    title.addEventListener("click", () => {
      this.close();
      void this.plugin.app.workspace.getLeaf(false).openFile(item.file);
    });
    const sub = [];
    if (item.module) sub.push(this.plugin.study.moduleName(item.module));
    sub.push(`\u0437\u0430\u043C\u0435\u0442\u043A\u0430 ${this.i + 1} \u0438\u0437 ${this.items.length}`);
    if ((this.phase === "question" || this.phase === "answer") && this.cards.length > 1) sub.push(`\u0432\u043E\u043F\u0440\u043E\u0441 ${this.c + 1} \u0438\u0437 ${this.cards.length}`);
    names.createDiv({ cls: "fh-review-sub", text: sub.join(" \xB7 ") });
    if (item.module) names.style.setProperty("--mod", item.module.color);
    if (this.phase === "result") return this.drawResult(el);
    if (this.phase === "blurt") return this.drawBlurt(el);
    if (this.phase === "blurt-result") return this.drawRecall(el);
    const card = this.cards[this.c];
    const box = el.createDiv({ cls: `fh-review-card is-${card.kind}` });
    const q = box.createDiv({ cls: "fh-review-q markdown-rendered" });
    void import_obsidian15.MarkdownRenderer.render(this.app, card.q.split(BLANK).join('<span class="fh-blank">\u2026</span>'), q, item.file.path, this.comp);
    const foot = el.createDiv({ cls: "fh-review-foot" });
    if (this.phase === "question") {
      const b = foot.createEl("button", { cls: "mod-cta fh-review-show" });
      b.createSpan({ text: "\u041F\u043E\u043A\u0430\u0437\u0430\u0442\u044C \u043E\u0442\u0432\u0435\u0442" });
      b.createSpan({ cls: "fh-review-kbd", text: "\u043F\u0440\u043E\u0431\u0435\u043B" });
      b.addEventListener("click", () => this.reveal());
      const mem = foot.createEl("button", { cls: "fh-review-mem" });
      (0, import_obsidian15.setIcon)(mem.createSpan(), "pencil-line");
      mem.createSpan({ text: "\u041F\u043E \u043F\u0430\u043C\u044F\u0442\u0438" });
      (0, import_obsidian15.setTooltip)(mem, "\u041D\u0430\u043F\u0438\u0441\u0430\u0442\u044C \u0432\u0441\u0451, \u0447\u0442\u043E \u043F\u043E\u043C\u043D\u0438\u0442\u0435 \u043E \u0437\u0430\u043C\u0435\u0442\u043A\u0435, \u0438 \u0441\u0440\u0430\u0432\u043D\u0438\u0442\u044C \u0441 \u043D\u0435\u0439");
      mem.addEventListener("click", () => this.startBlurt());
      window.setTimeout(() => b.focus(), 0);
      return;
    }
    const a = box.createDiv({ cls: "fh-review-a markdown-rendered" });
    void import_obsidian15.MarkdownRenderer.render(this.app, card.a, a, item.file.path, this.comp);
    foot.addClass("is-grades");
    for (const g of GRADES) {
      const b = foot.createEl("button", { cls: `fh-review-grade is-g${g.g}` });
      b.createSpan({ text: g.label });
      b.createSpan({ cls: "fh-review-kbd", text: g.key });
      b.addEventListener("click", () => void this.grade(g.g));
    }
  }
  drawBlurt(el) {
    const box = el.createDiv({ cls: "fh-review-card is-blurt" });
    box.createDiv({ cls: "fh-review-q", text: `\u041D\u0430\u043F\u0438\u0448\u0438\u0442\u0435 \u0432\u0441\u0451, \u0447\u0442\u043E \u043F\u043E\u043C\u043D\u0438\u0442\u0435 \u043E \xAB${this.item.file.basename}\xBB` });
    box.createDiv({ cls: "fh-muted", text: "\u0421\u0432\u043E\u0438\u043C\u0438 \u0441\u043B\u043E\u0432\u0430\u043C\u0438, \u0432 \u043B\u044E\u0431\u043E\u043C \u043F\u043E\u0440\u044F\u0434\u043A\u0435: \u0442\u0435\u0440\u043C\u0438\u043D\u044B, \u043E\u043F\u0440\u0435\u0434\u0435\u043B\u0435\u043D\u0438\u044F, \u0447\u0438\u0441\u043B\u0430, \u0441\u0432\u044F\u0437\u0438. \u041F\u043E\u0442\u043E\u043C \u043F\u043B\u0430\u0433\u0438\u043D \u0441\u0440\u0430\u0432\u043D\u0438\u0442 \u0441 \u0437\u0430\u043C\u0435\u0442\u043A\u043E\u0439." });
    const ta = box.createEl("textarea", { cls: "fh-review-blurt", attr: { rows: "8", placeholder: "\u0427\u0442\u043E \u044F \u043F\u043E\u043C\u043D\u044E\u2026" } });
    ta.value = this.typed;
    ta.addEventListener("input", () => this.typed = ta.value);
    ta.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        void this.checkBlurt();
      }
    });
    const foot = el.createDiv({ cls: "fh-review-foot" });
    if (this.cards.length) {
      const back = foot.createEl("button", { text: "\u041A\u0430\u0440\u0442\u043E\u0447\u043A\u0430\u043C\u0438" });
      back.addEventListener("click", () => {
        this.opts.recall = false;
        this.phase = "question";
        this.draw();
      });
    }
    const b = foot.createEl("button", { cls: "mod-cta" });
    b.createSpan({ text: "\u041F\u0440\u043E\u0432\u0435\u0440\u0438\u0442\u044C" });
    b.createSpan({ cls: "fh-review-kbd", text: "ctrl+enter" });
    b.addEventListener("click", () => void this.checkBlurt());
    window.setTimeout(() => ta.focus(), 0);
  }
  drawRecall(el) {
    const r = this.recall;
    const box = el.createDiv({ cls: "fh-review-card is-recall" });
    const pct = Math.round(r.score * 100);
    const top = box.createDiv({ cls: "fh-review-recall-top" });
    top.createDiv({ cls: "fh-review-recall-pct", text: `${pct}%` });
    top.createDiv({ cls: "fh-muted", text: this.terms.length ? `\u0432\u0441\u043F\u043E\u043C\u043D\u0435\u043D\u043E ${r.covered.length} \u0438\u0437 ${this.terms.length} \u043A\u043B\u044E\u0447\u0435\u0432\u044B\u0445 \u0441\u043B\u043E\u0432 \u0437\u0430\u043C\u0435\u0442\u043A\u0438` : "\u0412 \u0437\u0430\u043C\u0435\u0442\u043A\u0435 \u043D\u0435 \u043D\u0430\u0448\u043B\u043E\u0441\u044C \u043A\u043B\u044E\u0447\u0435\u0432\u044B\u0445 \u0441\u043B\u043E\u0432 \u0434\u043B\u044F \u0441\u0440\u0430\u0432\u043D\u0435\u043D\u0438\u044F." });
    const chips = (title, list, cls) => {
      if (!list.length) return;
      box.createDiv({ cls: "fh-review-recall-h", text: title });
      const row = box.createDiv({ cls: "fh-ideas-chips" });
      for (const t of list) row.createSpan({ cls: `fh-ideas-chip ${cls}`, text: t });
    };
    chips("\u0412\u0441\u043F\u043E\u043C\u043D\u0438\u043B\u0438", r.covered, "is-ok");
    chips("\u0423\u043F\u0443\u0441\u0442\u0438\u043B\u0438", r.missed, "is-miss");
    const foot = el.createDiv({ cls: "fh-review-foot is-grades" });
    for (const g of GRADES) {
      const b = foot.createEl("button", { cls: `fh-review-grade is-g${g.g}${g.g === r.grade ? " is-suggested" : ""}` });
      b.createSpan({ text: g.label });
      b.createSpan({ cls: "fh-review-kbd", text: g.key });
      if (g.g === r.grade) (0, import_obsidian15.setTooltip)(b, "\u0422\u0430\u043A \u0441\u043E\u0432\u0435\u0442\u0443\u0435\u0442 \u0441\u0440\u0430\u0432\u043D\u0435\u043D\u0438\u0435 \u2014 \u043D\u043E \u0440\u0435\u0448\u0430\u0442\u044C \u0432\u0430\u043C");
      b.addEventListener("click", () => void this.gradeRecall(g.g));
    }
  }
  drawResult(el) {
    const r = this.result;
    const box = el.createDiv({ cls: "fh-review-result" });
    if (!r) {
      box.createDiv({ text: "\u041F\u043E\u0432\u0442\u043E\u0440\u0435\u043D\u0438\u0435 \u043D\u0435 \u0441\u043E\u0445\u0440\u0430\u043D\u0438\u043B\u043E\u0441\u044C." });
    } else {
      const fires = box.createDiv({ cls: "fh-review-fires" });
      renderFire(fires, r.before, { big: true });
      (0, import_obsidian15.setIcon)(fires.createSpan({ cls: "fh-review-arrow" }), "arrow-right");
      const after = renderFire(fires, r.after, { big: true });
      after.addClass(r.after.level > r.before.level ? "is-grow" : r.after.level < r.before.level || r.grade === 0 ? "is-drop" : "is-same");
      const word = ["\u041E\u0433\u043E\u043D\u044C \u043F\u043E\u0433\u0430\u0441 \u2014 \u0437\u0430\u0432\u0442\u0440\u0430 \u043F\u043E\u043F\u0440\u043E\u0431\u0443\u0435\u043C \u0441\u043D\u043E\u0432\u0430.", "\u0415\u043B\u0435 \u0442\u0435\u043F\u043B\u0438\u0442\u0441\u044F, \u043D\u043E \u0434\u0435\u0440\u0436\u0438\u0442\u0441\u044F.", "\u041E\u0433\u043E\u043D\u044C \u0440\u0430\u0437\u0433\u043E\u0440\u0430\u0435\u0442\u0441\u044F.", "\u041F\u044B\u043B\u0430\u0435\u0442!"][r.grade];
      box.createDiv({ cls: "fh-review-verdict", text: word });
      box.createDiv({ cls: "fh-muted", text: `\u0421\u043B\u0435\u0434\u0443\u044E\u0449\u0435\u0435 \u043F\u043E\u0432\u0442\u043E\u0440\u0435\u043D\u0438\u0435 ${whenRu(r.state.interval)} (${r.state.due}).` });
    }
    const foot = el.createDiv({ cls: "fh-review-foot" });
    const b = foot.createEl("button", { cls: "mod-cta" });
    b.createSpan({ text: this.i + 1 < this.items.length ? "\u0414\u0430\u043B\u044C\u0448\u0435" : "\u0413\u043E\u0442\u043E\u0432\u043E" });
    b.createSpan({ cls: "fh-review-kbd", text: "enter" });
    b.addEventListener("click", () => void this.next());
    window.setTimeout(() => b.focus(), 0);
  }
  drawDone(el) {
    const box = el.createDiv({ cls: "fh-review-done" });
    (0, import_obsidian15.setIcon)(box.createDiv({ cls: "fh-review-done-icon" }), this.log.length ? "flame" : "check");
    if (!this.log.length) {
      box.createDiv({ cls: "fh-review-verdict", text: this.items.length ? "\u0412 \u044D\u0442\u0438\u0445 \u0437\u0430\u043C\u0435\u0442\u043A\u0430\u0445 \u043D\u0435\u0447\u0435\u0433\u043E \u0441\u043F\u0440\u043E\u0441\u0438\u0442\u044C." : "\u041D\u0430 \u0441\u0435\u0433\u043E\u0434\u043D\u044F \u043F\u043E\u0432\u0442\u043E\u0440\u044F\u0442\u044C \u043D\u0435\u0447\u0435\u0433\u043E." });
    } else {
      const n = this.log.length;
      const up = this.log.filter((l) => l.res.grade >= 2).length;
      const out = this.log.filter((l) => l.res.grade === 0).length;
      box.createDiv({ cls: "fh-review-verdict", text: `\u041F\u043E\u0432\u0442\u043E\u0440\u0435\u043D\u043E ${n} ${pluralRu(n, ["\u0437\u0430\u043C\u0435\u0442\u043A\u0430", "\u0437\u0430\u043C\u0435\u0442\u043A\u0438", "\u0437\u0430\u043C\u0435\u0442\u043E\u043A"])}` });
      const bits = [`\u0440\u0430\u0437\u0433\u043E\u0440\u0435\u043B\u043E\u0441\u044C: ${up}`];
      if (out) bits.push(`\u043F\u043E\u0433\u0430\u0441\u043B\u043E: ${out}`);
      box.createDiv({ cls: "fh-muted", text: bits.join(" \xB7 ") });
      const list = box.createDiv({ cls: "fh-review-log" });
      for (const l of this.log) {
        const row = list.createDiv({ cls: "fh-study-note" });
        renderFire(row, l.res.after);
        row.createSpan({ cls: "fh-study-note-name", text: l.item.file.basename });
        row.createSpan({ cls: "fh-study-note-when", text: whenRu(l.res.state.interval) });
      }
    }
    const foot = el.createDiv({ cls: "fh-review-foot" });
    const left = this.plugin.study.queue();
    if (left.length && this.log.length) {
      const more = foot.createEl("button", { text: `\u0415\u0449\u0451 \xB7 ${left.length}` });
      more.addEventListener("click", () => {
        this.close();
        new _ReviewModal(this.plugin, left).open();
      });
    }
    const b = foot.createEl("button", { cls: "mod-cta", text: "\u0417\u0430\u043A\u0440\u044B\u0442\u044C" });
    b.addEventListener("click", () => this.close());
  }
};

// src/graph.ts
var import_obsidian16 = require("obsidian");

// src/skilltree.ts
var DIRECTIONS = {
  up: { label: "\u2191 \u0412\u0432\u0435\u0440\u0445", deg: -90 },
  "up-right": { label: "\u2197 \u0412\u0432\u0435\u0440\u0445-\u0432\u043F\u0440\u0430\u0432\u043E", deg: -45 },
  right: { label: "\u2192 \u0412\u043F\u0440\u0430\u0432\u043E", deg: 0 },
  "down-right": { label: "\u2198 \u0412\u043D\u0438\u0437-\u0432\u043F\u0440\u0430\u0432\u043E", deg: 45 },
  down: { label: "\u2193 \u0412\u043D\u0438\u0437", deg: 90 },
  "down-left": { label: "\u2199 \u0412\u043D\u0438\u0437-\u0432\u043B\u0435\u0432\u043E", deg: 135 },
  left: { label: "\u2190 \u0412\u043B\u0435\u0432\u043E", deg: 180 },
  "up-left": { label: "\u2196 \u0412\u0432\u0435\u0440\u0445-\u0432\u043B\u0435\u0432\u043E", deg: -135 }
};
var TAU = Math.PI * 2;
var rad = (deg) => deg * Math.PI / 180;
var norm = (a) => (a % TAU + TAU) % TAU;
function weightOf(n) {
  return 1 + Math.min(n.files.length, 20) * 0.1 + n.children.reduce((s, c) => s + weightOf(c), 0);
}
function branchAngles(roots, directions) {
  const n = roots.length;
  if (n === 0) return [];
  const fixed = roots.map((r) => directions[r.name]);
  const weights = roots.map(weightOf);
  if (fixed.every((d) => d === void 0)) {
    const total = weights.reduce((a, b) => a + b, 0);
    let acc = 0;
    return weights.map((w) => {
      const a = -Math.PI / 2 + (acc + w / 2) / total * TAU;
      acc += w;
      return norm(a);
    });
  }
  const angles = fixed.map((d) => d === void 0 ? void 0 : norm(rad(d)));
  const auto = roots.map((_, i) => i).filter((i) => angles[i] === void 0);
  auto.sort((a, b) => weights[b] - weights[a]);
  for (const i of auto) {
    const taken = angles.filter((a) => a !== void 0).sort((a, b) => a - b);
    let bestStart = taken[0];
    let bestSize = -1;
    for (let k = 0; k < taken.length; k++) {
      const start = taken[k];
      const end = k + 1 < taken.length ? taken[k + 1] : taken[0] + TAU;
      if (end - start > bestSize) {
        bestSize = end - start;
        bestStart = start;
      }
    }
    angles[i] = norm(bestStart + bestSize / 2);
  }
  return angles;
}
function branchSectors(centres, spread) {
  const n = centres.length;
  if (n === 1) {
    const half = Math.min(spread, TAU) / 2;
    return [[centres[0] - half, centres[0] + half]];
  }
  const order = centres.map((a, i) => ({ a, i })).sort((p, q) => p.a - q.a);
  const out = new Array(n);
  order.forEach(({ a, i }, k) => {
    const prev = order[(k - 1 + n) % n].a - (k === 0 ? TAU : 0);
    const next = order[(k + 1) % n].a + (k === n - 1 ? TAU : 0);
    const left = Math.min((a - prev) / 2, spread / 2);
    const right = Math.min((next - a) / 2, spread / 2);
    out[i] = [a - left * 0.92, a + right * 0.92];
  });
  return out;
}
function polar(r, a) {
  return { x: Math.cos(a) * r, y: Math.sin(a) * r };
}
function fanFiles(out, node, at, dir, step2) {
  const perRow = 9;
  node.files.forEach((id, i) => {
    const row = Math.floor(i / perRow);
    const inRow = Math.min(perRow, node.files.length - row * perRow);
    const k = i % perRow;
    const width = Math.min(rad(150), rad(18) * Math.max(inRow - 1, 0));
    const a = inRow === 1 ? dir : dir - width / 2 + width * k / (inRow - 1);
    const r = step2 * (0.38 + row * 0.16);
    out.set(id, { x: at.x + Math.cos(a) * r, y: at.y + Math.sin(a) * r });
  });
}
function layoutRadial(roots, o) {
  const out = /* @__PURE__ */ new Map();
  const centres = branchAngles(roots, o.directions);
  const sectors = branchSectors(centres, rad(Math.max(20, Math.min(360, o.spreadDeg))));
  const place = (node, depth, a0, a1) => {
    const a = (a0 + a1) / 2;
    const p = polar(depth * o.step, a);
    out.set(node.id, p);
    if (o.pinFiles && node.files.length) fanFiles(out, node, p, a, o.step);
    const total = node.children.reduce((s, c) => s + weightOf(c), 0);
    let cur = a0;
    for (const child of node.children) {
      const w = (a1 - a0) * weightOf(child) / total;
      place(child, depth + 1, cur, cur + w);
      cur += w;
    }
  };
  roots.forEach((r, i) => place(r, 1, sectors[i][0], sectors[i][1]));
  return out;
}
function layoutUp(roots, o) {
  const out = /* @__PURE__ */ new Map();
  const slot = o.step * 0.56;
  const rise = o.step * 1.1;
  let next = 0;
  const xs = /* @__PURE__ */ new Map();
  let maxDepth = 1;
  const assign = (node, depth) => {
    maxDepth = Math.max(maxDepth, depth);
    let x;
    if (node.children.length === 0) {
      x = next;
      next += slot * (o.pinFiles && node.files.length > 4 ? 1.6 : 1);
    } else {
      const cx2 = node.children.map((c) => assign(c, depth + 1));
      x = (cx2[0] + cx2[cx2.length - 1]) / 2;
    }
    xs.set(node.id, x);
    out.set(node.id, { x, y: -depth * rise });
    return x;
  };
  const sorted = [...roots].sort((a, b) => a.name.localeCompare(b.name));
  sorted.forEach((r, i) => {
    if (i > 0) next += slot * 0.8;
    assign(r, 1);
  });
  const cx = (Math.min(...xs.values()) + Math.max(...xs.values())) / 2;
  const cy = (-rise - maxDepth * rise) / 2;
  for (const [id, p] of out) out.set(id, { x: p.x - cx, y: p.y - cy });
  if (o.pinFiles) {
    const walk = (n) => {
      const p = out.get(n.id);
      if (n.files.length) fanFiles(out, n, p, -Math.PI / 2, o.step * 0.75);
      n.children.forEach(walk);
    };
    roots.forEach(walk);
  }
  return out;
}
function layoutSkillTree(roots, o) {
  if (roots.length === 0) return /* @__PURE__ */ new Map();
  return o.style === "up" ? layoutUp(roots, o) : layoutRadial(roots, o);
}

// src/module-shapes.ts
var LINE_STYLES = {
  zigzag: "\u0417\u0438\u0433\u0437\u0430\u0433",
  solid: "\u0421\u043F\u043B\u043E\u0448\u043D\u0430\u044F",
  dashed: "\u041F\u0443\u043D\u043A\u0442\u0438\u0440",
  dotted: "\u0422\u043E\u0447\u043A\u0438",
  wave: "\u0412\u043E\u043B\u043D\u0430",
  double: "\u0414\u0432\u043E\u0439\u043D\u0430\u044F",
  electric: "\u042D\u043B\u0435\u043A\u0442\u0440\u0438\u0447\u0435\u0441\u043A\u0430\u044F"
};
function convexHull(input) {
  const pts = [...input].sort((a, b) => a.x - b.x || a.y - b.y);
  if (pts.length < 3) return pts;
  const cross = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const lower = [];
  for (const p of pts) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop();
    lower.push(p);
  }
  const upper = [];
  for (let i = pts.length - 1; i >= 0; i--) {
    const p = pts[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop();
    upper.push(p);
  }
  upper.pop();
  lower.pop();
  return lower.concat(upper);
}
function centroid(pts) {
  let x = 0;
  let y = 0;
  for (const p of pts) {
    x += p.x;
    y += p.y;
  }
  return pts.length ? { x: x / pts.length, y: y / pts.length } : { x: 0, y: 0 };
}
function moduleRadius(n, size = 1) {
  return (110 + 42 * Math.sqrt(Math.max(1, n))) * size;
}
function moduleOutline(points, shape, pad3, minRadius) {
  if (!points.length) return [];
  const c = centroid(points);
  if (shape === "circle") {
    let r = minRadius;
    for (const p of points) r = Math.max(r, Math.hypot(p.x - c.x, p.y - c.y) + pad3);
    return circlePoints(c, r, 48);
  }
  const cloud = [];
  const K2 = 10;
  for (const p of points) {
    for (let k = 0; k < K2; k++) {
      const a = k / K2 * Math.PI * 2;
      cloud.push({ x: p.x + Math.cos(a) * pad3, y: p.y + Math.sin(a) * pad3 });
    }
  }
  for (const p of circlePoints(c, minRadius, 16)) cloud.push(p);
  return convexHull(cloud);
}
function circlePoints(c, r, n) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2;
    out.push({ x: c.x + Math.cos(a) * r, y: c.y + Math.sin(a) * r });
  }
  return out;
}
function resampleClosed(pts, spacing, offset = 0, maxPoints = 1200) {
  const n = pts.length;
  if (n < 2) return pts;
  let perimeter = 0;
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    perimeter += Math.hypot(b.x - a.x, b.y - a.y);
  }
  if (perimeter <= 0) return pts;
  const step2 = Math.max(spacing, perimeter / maxPoints);
  const count = Math.max(3, Math.floor(perimeter / step2));
  const out = [];
  let seg = 0;
  let segStart = 0;
  let segLen = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
  for (let k = 0; k < count; k++) {
    const d = ((offset % perimeter + perimeter) % perimeter + k * (perimeter / count)) % perimeter;
    if (d < segStart) {
      seg = 0;
      segStart = 0;
      segLen = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
    }
    while (d > segStart + segLen && seg < n - 1) {
      segStart += segLen;
      seg++;
      const a2 = pts[seg];
      const b2 = pts[(seg + 1) % n];
      segLen = Math.hypot(b2.x - a2.x, b2.y - a2.y);
    }
    const a = pts[seg];
    const b = pts[(seg + 1) % n];
    const k2 = segLen > 0 ? (d - segStart) / segLen : 0;
    out.push({ x: a.x + (b.x - a.x) * k2, y: a.y + (b.y - a.y) * k2 });
  }
  return out;
}
function normals(pts) {
  const n = pts.length;
  const c = centroid(pts);
  return pts.map((p, i) => {
    const a = pts[(i - 1 + n) % n];
    const b = pts[(i + 1) % n];
    let nx = -(b.y - a.y);
    let ny = b.x - a.x;
    const len2 = Math.hypot(nx, ny) || 1;
    nx /= len2;
    ny /= len2;
    if (nx * (p.x - c.x) + ny * (p.y - c.y) < 0) {
      nx = -nx;
      ny = -ny;
    }
    return { x: nx, y: ny };
  });
}
function tracePath(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
}
function drawBoundary(ctx, outline, b) {
  if (outline.length < 3) return;
  const t = b.animate ? b.t : 0;
  const w = b.width;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  switch (b.style) {
    case "zigzag": {
      const half = 6 * w;
      const pts = resampleClosed(outline, half, -t * 14);
      const nrm = normals(pts);
      const amp = 3.5 * w;
      const zz = pts.map((p, i) => ({ x: p.x + nrm[i].x * (i % 2 ? amp : -amp), y: p.y + nrm[i].y * (i % 2 ? amp : -amp) }));
      ctx.strokeStyle = b.color(0.85);
      ctx.lineWidth = 1.6 * w;
      tracePath(ctx, zz);
      ctx.stroke();
      break;
    }
    case "wave": {
      const pts = resampleClosed(outline, 3);
      const nrm = normals(pts);
      const amp = 3.5 * w;
      const lambda = 26 * w;
      let dist = 0;
      const wv = pts.map((p, i) => {
        if (i) dist += Math.hypot(p.x - pts[i - 1].x, p.y - pts[i - 1].y);
        const o = amp * Math.sin(dist / lambda * Math.PI * 2 - t * 3);
        return { x: p.x + nrm[i].x * o, y: p.y + nrm[i].y * o };
      });
      ctx.strokeStyle = b.color(0.85);
      ctx.lineWidth = 1.6 * w;
      tracePath(ctx, wv);
      ctx.stroke();
      break;
    }
    case "double": {
      const pts = resampleClosed(outline, 6);
      const nrm = normals(pts);
      ctx.strokeStyle = b.color(0.8);
      ctx.lineWidth = 1.2 * w;
      for (const o of [-2.6 * w, 2.6 * w]) {
        tracePath(ctx, pts.map((p, i) => ({ x: p.x + nrm[i].x * o, y: p.y + nrm[i].y * o })));
        ctx.stroke();
      }
      break;
    }
    case "electric": {
      const pts = resampleClosed(outline, 9);
      const nrm = normals(pts);
      let s = Math.floor(t * 12) * 9973 + b.seed * 7919 >>> 0;
      const rnd2 = () => {
        s = s * 1664525 + 1013904223 >>> 0;
        return s / 4294967296;
      };
      const el = pts.map((p, i) => {
        const o = (rnd2() * 2 - 1) * 3.2 * w;
        return { x: p.x + nrm[i].x * o, y: p.y + nrm[i].y * o };
      });
      ctx.strokeStyle = b.color(0.22);
      ctx.lineWidth = 5 * w;
      tracePath(ctx, el);
      ctx.stroke();
      ctx.strokeStyle = b.color(0.95);
      ctx.lineWidth = 1.3 * w;
      tracePath(ctx, el);
      ctx.stroke();
      break;
    }
    case "dashed":
    case "dotted": {
      const dotted = b.style === "dotted";
      ctx.setLineDash(dotted ? [0.1, 8 * w] : [11 * w, 7 * w]);
      ctx.lineDashOffset = -t * 18;
      ctx.strokeStyle = b.color(0.85);
      ctx.lineWidth = (dotted ? 3.2 : 1.8) * w;
      tracePath(ctx, outline);
      ctx.stroke();
      ctx.setLineDash([]);
      break;
    }
    default: {
      ctx.strokeStyle = b.color(0.85);
      ctx.lineWidth = 1.8 * w;
      tracePath(ctx, outline);
      ctx.stroke();
    }
  }
}
function fillOutline(ctx, outline, style) {
  if (outline.length < 3) return;
  ctx.fillStyle = style;
  tracePath(ctx, outline);
  ctx.fill();
}
function polarRadii(poly, c, n) {
  const out = new Float32Array(n);
  const m = poly.length;
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + i / n * Math.PI * 2;
    const dx = Math.cos(a);
    const dy = Math.sin(a);
    let best = 0;
    for (let j = 0; j < m; j++) {
      const p = poly[j];
      const q = poly[(j + 1) % m];
      const ex = q.x - p.x;
      const ey = q.y - p.y;
      const den = dx * ey - dy * ex;
      if (Math.abs(den) < 1e-9) continue;
      const wx = p.x - c.x;
      const wy = p.y - c.y;
      const t = (wx * ey - wy * ex) / den;
      const u = (wx * dy - wy * dx) / den;
      if (t > best && u >= -1e-6 && u <= 1 + 1e-6) best = t;
    }
    out[i] = best;
  }
  return out;
}
function elasticOut(x) {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  return Math.pow(2, -10 * x) * Math.sin((x * 10 - 0.75) * (2 * Math.PI / 3)) + 1;
}
function separateCircles(circles, gap, iterations = 300) {
  const n = circles.length;
  if (n < 2) return circles;
  const area = (c) => c.r * c.r + 1;
  const total = circles.reduce((s, c) => s + area(c), 0);
  const cx0 = circles.reduce((s, c) => s + c.x * area(c), 0) / total;
  const cy0 = circles.reduce((s, c) => s + c.y * area(c), 0) / total;
  for (let it = 0; it < iterations; it++) {
    let moved = false;
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const a = circles[i];
        const b = circles[j];
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        let d = Math.hypot(dx, dy);
        const need = a.r + b.r + gap;
        if (d >= need - 0.01) continue;
        if (d < 1e-6) {
          const ang = (i * 7 + j * 13) % 16 * (Math.PI / 8);
          dx = Math.cos(ang);
          dy = Math.sin(ang);
          d = 1;
        }
        const push = need - d;
        const wa = area(b) / (area(a) + area(b));
        const wb = 1 - wa;
        a.x -= dx / d * push * wa;
        a.y -= dy / d * push * wa;
        b.x += dx / d * push * wb;
        b.y += dy / d * push * wb;
        moved = true;
      }
    }
    if (!moved) break;
  }
  const cx1 = circles.reduce((s, c) => s + c.x * area(c), 0) / total;
  const cy1 = circles.reduce((s, c) => s + c.y * area(c), 0) / total;
  for (const c of circles) {
    c.x += cx0 - cx1;
    c.y += cy0 - cy1;
  }
  return circles;
}
function slimeClamp(c, R, a, r, neighbours, gap) {
  const ux = Math.cos(a);
  const uy = Math.sin(a);
  let out = r;
  for (const n of neighbours) {
    const dx = n.x - c.x;
    const dy = n.y - c.y;
    const d2 = dx * dx + dy * dy;
    const sum = R + n.R;
    if (d2 >= sum * sum) continue;
    const ud = ux * dx + uy * dy;
    if (ud <= 1e-9) continue;
    const t = (d2 + R * R - n.R * n.R) / (2 * ud) - gap / 2;
    if (t < out) out = Math.max(0, t);
  }
  return out;
}

// src/module-sim.ts
function bubbleRadius(count, unit, size = 1) {
  return unit * (1.5 + 0.6 * Math.sqrt(Math.max(1, count))) * size;
}
function spiralSpot(i, n, R) {
  const golden = Math.PI * (3 - Math.sqrt(5));
  const r = R * 0.8 * Math.sqrt((i + 0.5) / Math.max(1, n));
  return { x: Math.cos(i * golden) * r, y: Math.sin(i * golden) * r };
}
function stepBubbles(bubbles, dt, o) {
  const h = Math.min(0.05, Math.max(1e-3, dt));
  let maxMove = 0;
  for (const b of bubbles) {
    const k = 1.2;
    b.vx += (b.homeX - b.x) * k * h;
    b.vy += (b.homeY - b.y) * k * h;
    const damp = Math.exp(-3 * h);
    b.vx *= damp;
    b.vy *= damp;
    b.x += b.vx * h;
    b.y += b.vy * h;
  }
  for (let it = 0; it < 4; it++) {
    for (let i = 0; i < bubbles.length; i++) {
      for (let j = i + 1; j < bubbles.length; j++) {
        const a = bubbles[i];
        const b = bubbles[j];
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        let d = Math.hypot(dx, dy);
        const need = a.R + b.R + o.gap;
        if (d >= need) continue;
        if (d < 1e-6) {
          dx = 1;
          dy = 0;
          d = 1;
        }
        const push = need - d;
        const wa = b.R * b.R / (a.R * a.R + b.R * b.R);
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push * wa;
        a.y -= ny * push * wa;
        b.x += nx * push * (1 - wa);
        b.y += ny * push * (1 - wa);
        const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (rel < 0) {
          a.vx += nx * rel * wa;
          a.vy += ny * rel * wa;
          b.vx -= nx * rel * (1 - wa);
          b.vy -= ny * rel * (1 - wa);
        }
      }
    }
  }
  const u = o.unit;
  for (const b of bubbles) {
    const n = b.notes.length;
    const wall = Math.max(u * 0.3, b.R - u * 0.35);
    const minGap = Math.max(u * 0.75, b.R * 1.5 / Math.sqrt(Math.max(1, n)));
    for (const [i, j] of b.links ?? []) {
      const p = b.notes[i];
      const q = b.notes[j];
      if (!p || !q) continue;
      const dx = q.rx - p.rx;
      const dy = q.ry - p.ry;
      const d = Math.hypot(dx, dy) || 1e-3;
      const f = (d - u * 0.9) * 1.5;
      p.vx += dx / d * f * h;
      p.vy += dy / d * f * h;
      q.vx -= dx / d * f * h;
      q.vy -= dy / d * f * h;
    }
    const cell = minGap;
    const grid = /* @__PURE__ */ new Map();
    b.notes.forEach((p, i) => {
      const key2 = `${Math.floor(p.rx / cell)},${Math.floor(p.ry / cell)}`;
      const list = grid.get(key2);
      if (list) list.push(i);
      else grid.set(key2, [i]);
    });
    for (let i = 0; i < n; i++) {
      const p = b.notes[i];
      const gx = Math.floor(p.rx / cell);
      const gy = Math.floor(p.ry / cell);
      for (let ox = -1; ox <= 1; ox++) {
        for (let oy = -1; oy <= 1; oy++) {
          const list = grid.get(`${gx + ox},${gy + oy}`);
          if (!list) continue;
          for (const j of list) {
            if (j <= i) continue;
            const q = b.notes[j];
            let dx = q.rx - p.rx;
            let dy = q.ry - p.ry;
            let d = Math.hypot(dx, dy);
            if (d >= minGap) continue;
            if (d < 1e-6) {
              dx = Math.cos(i + j);
              dy = Math.sin(i + j);
              d = 1e-3;
            }
            const f = (minGap - d) / minGap * u * 6;
            p.vx -= dx / d * f * h;
            p.vy -= dy / d * f * h;
            q.vx += dx / d * f * h;
            q.vy += dy / d * f * h;
          }
        }
      }
    }
    for (const p of b.notes) {
      p.vx += -p.rx * 0.08 * h;
      p.vy += -p.ry * 0.08 * h;
      if (o.float > 0) {
        const s = p.seed;
        p.vx += Math.sin(o.t * 0.7 + s) * u * 0.9 * o.float * h;
        p.vy += Math.cos(o.t * 0.6 + s * 1.3) * u * 0.9 * o.float * h;
      }
      const damp = Math.exp(-2.5 * h);
      p.vx *= damp;
      p.vy *= damp;
      const ox = p.rx;
      const oy = p.ry;
      p.rx += p.vx * h;
      p.ry += p.vy * h;
      const d = Math.hypot(p.rx, p.ry);
      if (d > wall) {
        const nx = p.rx / d;
        const ny = p.ry / d;
        p.rx = nx * wall;
        p.ry = ny * wall;
        const vr = p.vx * nx + p.vy * ny;
        if (vr > 0) {
          p.vx -= 1.6 * vr * nx;
          p.vy -= 1.6 * vr * ny;
        }
      }
      maxMove = Math.max(maxMove, Math.hypot(p.rx - ox, p.ry - oy));
    }
  }
  return maxMove;
}

// src/graph.ts
var hexToRgb = (hex2) => {
  const h = hex2.replace("#", "");
  const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h.slice(0, 6);
  return parseInt(full, 16) || 0;
};
var GraphTree = class {
  constructor(plugin) {
    this.plugin = plugin;
    this.originals = /* @__PURE__ */ new Map();
    this.views = /* @__PURE__ */ new Map();
    this.pinned = /* @__PURE__ */ new Map();
    this.timers = /* @__PURE__ */ new Map();
    this.refreshTimer = null;
    /** Renderers that already played the "grow" animation. */
    this.grown = /* @__PURE__ */ new WeakSet();
    this.growing = /* @__PURE__ */ new Map();
    this.frozen = /* @__PURE__ */ new Map();
    this.freezeTimers = /* @__PURE__ */ new Map();
    this.depthCache = null;
    this.posCache = null;
    /** Pin targets including module placement; rebuilt when modules or the base layout change. */
    this.modLayout = null;
    this.holdTimer = null;
    /** Per graph: notes clamped on the last tick (released on the next one). */
    this.holdRelease = /* @__PURE__ */ new Map();
    /** How often each note had to be pulled back; repeat offenders widen the barrier instead. */
    this.holdStrikes = /* @__PURE__ */ new Map();
    this.holdStrikesReset = 0;
    /** Notes kept in place by their module (offset from the module centre), per graph. */
    this.held = /* @__PURE__ */ new Map();
    this.lastNudge = /* @__PURE__ */ new Map();
    /** Physics nudges left in this "episode"; when none are left, stubborn notes rest against the wall. */
    this.nudgeBudget = /* @__PURE__ */ new Map();
    /** Notes resting against a barrier (pinned until the layout changes). */
    this.resting = /* @__PURE__ */ new Map();
    this.lastNodeCount = /* @__PURE__ */ new Map();
    /** Target positions last sent to each graph, to skip no-op updates. */
    this.sent = /* @__PURE__ */ new Map();
    /** Graphs currently being sorted (button mode): pins and walls are active only then. */
    this.sorting = /* @__PURE__ */ new Map();
    /** Anchors kept pinned after a sort (one per module), so modules don't drift back together. */
    this.kept = /* @__PURE__ */ new Map();
    /** Anchor of each module from the last layout (module id → node id). */
    this.moduleAnchors = /* @__PURE__ */ new Map();
    /** Graphs already sorted automatically after opening. */
    this.autoSorted = /* @__PURE__ */ new WeakSet();
    /** "Sort graph" buttons added to graph view headers. */
    this.actions = /* @__PURE__ */ new Map();
    this.messagesSent = 0;
    this.lastApply = { at: 0, note: "\u0435\u0449\u0451 \u043D\u0435 \u0431\u044B\u043B\u043E" };
    this.quietSort = /* @__PURE__ */ new Map();
    // ------------------------------------------------------------- bubbles
    this.sim = /* @__PURE__ */ new Map();
    this.simTimer = null;
    /** Notes currently pinned by the bubble physics, per graph. */
    this.simPinned = /* @__PURE__ */ new Map();
    // ------------------------------------------------------------- modules
    /**
     * Gives every module its own place: module circles (barrier radius + padding)
     * are pushed apart until they don't overlap (touching is fine), starting from
     * where they are now so the layout only shifts as much as needed. A module
     * whose notes are pinned by the skill tree moves as a whole (the branch keeps
     * its shape); otherwise one anchor note (the folder's index note if it is in
     * the module) is pinned at the module's place and holding keeps the rest around it.
     */
    this.unitChanged = -Infinity;
    this.slimeFrame = 0;
    /** Where each resting note was pinned. */
    this.restAt = /* @__PURE__ */ new Map();
    /** When each note was last corrected by a wall (to calm notes that keep hitting it). */
    this.wallHits = /* @__PURE__ */ new Map();
    /** Smoothed module sizes for collisions, so jittering notes don't shake the modules. */
    this.slimeRadius = /* @__PURE__ */ new Map();
    this.lastSlimePush = 0;
    /** Pushes left in this episode; refilled when the layout changes. */
    this.slimeBudget = 12;
  }
  get app() {
    return this.plugin.app;
  }
  start() {
    const p = this.plugin;
    p.registerEvent(this.app.workspace.on("layout-change", () => this.scan()));
    const onTreeChange = (f) => {
      if (f instanceof import_obsidian16.TFolder || f instanceof import_obsidian16.TFile && f.extension === "md") {
        this.depthCache = null;
        this.posCache = null;
        this.refreshSoon();
      }
    };
    p.registerEvent(this.app.vault.on("create", onTreeChange));
    p.registerEvent(this.app.vault.on("delete", onTreeChange));
    p.registerEvent(this.app.vault.on("rename", onTreeChange));
    this.scan();
    void this.syncColorGroups(false, false);
    this.holdTimer = window.setInterval(() => this.holdTick(), 150);
    this.simTimer = window.setInterval(() => this.simTick(), 50);
    this.plugin.registerInterval(this.simTimer);
    this.plugin.registerInterval(this.holdTimer);
  }
  stop() {
    if (this.holdTimer !== null) window.clearInterval(this.holdTimer);
    if (this.simTimer !== null) window.clearInterval(this.simTimer);
    for (const [r, ids] of this.holdRelease) for (const id of ids) this.unpin(r, id);
    this.holdRelease.clear();
    for (const r of this.held.keys()) this.releaseHeld(r);
    for (const r of this.resting.keys()) this.releaseResting(r);
    for (const r of this.simPinned.keys()) this.releaseSim(r);
    this.growing.forEach((id) => window.cancelAnimationFrame(id));
    this.freezeTimers.forEach((t) => window.clearTimeout(t));
    for (const r of [...this.originals.keys()]) {
      this.unfreeze(r);
      this.unpinAll(r);
      const orig = this.originals.get(r);
      if (orig) r.setData = orig;
    }
    this.originals.clear();
    this.views.clear();
    this.actions.forEach((el) => el.remove());
    this.actions.clear();
    this.sorting.forEach((t) => window.clearTimeout(t));
    this.sorting.clear();
    this.timers.forEach((t) => window.clearTimeout(t));
    if (this.refreshTimer !== null) window.clearTimeout(this.refreshTimer);
  }
  /** Re-applies the layout to every open global graph. */
  refresh() {
    this.depthCache = null;
    this.posCache = null;
    this.modLayout = null;
    const resort = [...this.kept.entries()].filter(([, k]) => k.size).map(([r]) => r);
    this.kept.clear();
    this.scan();
    for (const r of this.originals.keys()) this.schedule(r);
    if (this.plugin.settings.layoutMode === "button") {
      for (const r of resort) window.setTimeout(() => this.originals.has(r) && this.sortOne(r, true), 400);
    }
  }
  refreshSoon() {
    if (this.refreshTimer !== null) window.clearTimeout(this.refreshTimer);
    this.refreshTimer = window.setTimeout(() => {
      this.refreshTimer = null;
      this.refresh();
    }, 1200);
  }
  /** Finds open graph views and hooks their renderer. */
  scan() {
    const alive = /* @__PURE__ */ new Set();
    for (const leaf of this.app.workspace.getLeavesOfType("graph")) {
      const view = leaf.view;
      const r = view.renderer;
      if (!r || typeof r.setData !== "function" || !r.worker) continue;
      alive.add(r);
      if (!this.originals.has(r)) {
        const orig = r.setData;
        this.originals.set(r, orig);
        this.views.set(r, view);
        r.setData = (data) => {
          orig.call(r, data);
          this.schedule(r);
        };
        try {
          const btn = view.addAction?.(
            "sparkles",
            "\u0423\u043F\u043E\u0440\u044F\u0434\u043E\u0447\u0438\u0442\u044C \u0433\u0440\u0430\u0444 (ObsOrg)",
            () => this.sortGraph()
          );
          if (btn) this.actions.set(r, btn);
        } catch {
        }
        this.schedule(r);
      }
    }
    for (const r of [...this.originals.keys()]) {
      if (alive.has(r)) continue;
      this.actions.get(r)?.remove();
      this.actions.delete(r);
      const t = this.sorting.get(r);
      if (t !== void 0) window.clearTimeout(t);
      this.sorting.delete(r);
      this.originals.delete(r);
      this.views.delete(r);
      this.pinned.delete(r);
      this.sent.delete(r);
    }
  }
  schedule(r, tries = 0, delay = 120) {
    const t = this.timers.get(r);
    if (t !== void 0) window.clearTimeout(t);
    this.timers.set(
      r,
      window.setTimeout(() => {
        this.timers.delete(r);
        this.apply(r, tries);
      }, delay)
    );
  }
  post(r, msg) {
    try {
      this.messagesSent++;
      r.worker?.postMessage(msg);
    } catch (e) {
      console.warn("ObsOrg: graph worker message failed", e);
    }
  }
  /**
   * Pins a node (x/y = null unpins). Same message shape the graph uses while
   * dragging and that working plugins use: the wake-up (alpha/alphaTarget/run)
   * travels in the SAME message as forceNode — a pin sent on its own may not
   * take effect on a graph that has already come to rest. fx/fy are also set
   * on the UI-side node object.
   */
  pin(r, id, x, y, wake = 0) {
    const msg = { forceNode: { id, x, y } };
    if (wake > 0) {
      msg.alpha = wake;
      msg.alphaTarget = 0;
      msg.run = true;
    }
    this.post(r, msg);
    const n = r.nodeLookup?.[id] ?? r.nodes?.find((m) => m.id === id);
    if (n && typeof n === "object") {
      n.fx = x;
      n.fy = y;
    }
  }
  unpin(r, id, wake = 0) {
    this.pin(r, id, null, null, wake);
  }
  hasNode(r, id) {
    if (r.nodeLookup) return id in r.nodeLookup;
    return !!r.nodes?.some((n) => n.id === id);
  }
  apply(r, tries) {
    if (!r.nodes || r.nodes.length === 0) {
      this.lastApply = { at: performance.now(), note: "\u0433\u0440\u0430\u0444 \u0435\u0449\u0451 \u0437\u0430\u0433\u0440\u0443\u0436\u0430\u0435\u0442 \u0434\u0430\u043D\u043D\u044B\u0435" };
      if (tries < 20) this.schedule(r, tries + 1, 250);
      return;
    }
    const s = this.plugin.settings;
    const prev = this.pinned.get(r) ?? /* @__PURE__ */ new Set();
    const buttonMode = s.layoutMode === "button";
    const active = !buttonMode || this.sorting.has(r);
    const base = active && s.skillTreeEnabled ? this.positions() : /* @__PURE__ */ new Map();
    let target;
    if (this.bubblesOn()) {
      const members = this.plugin.modules.members();
      target = new Map([...base].filter(([id]) => ![...members.values()].some((set) => set.has(id))));
    } else {
      target = active ? this.withModules(r, base) : new Map(this.kept.get(r) ?? []);
    }
    const reduced = this.plugin.motionReduced();
    if (!buttonMode && target.size && !this.grown.has(r) && s.graphGrow && s.animations && !reduced) {
      this.grown.add(r);
      this.animateGrow(r, target);
      return;
    }
    this.grown.add(r);
    if (this.growing.has(r)) return;
    if (buttonMode && s.sortOnOpen && !this.autoSorted.has(r) && this.canSort()) {
      this.autoSorted.add(r);
      window.setTimeout(() => this.originals.has(r) && !this.sorting.has(r) && this.sortOne(r, true), 1200);
    }
    const last2 = this.sent.get(r) ?? /* @__PURE__ */ new Map();
    const now = /* @__PURE__ */ new Set();
    let moved = false;
    for (const [id, p] of target) {
      if (!this.hasNode(r, id)) continue;
      now.add(id);
      const q = last2.get(id);
      if (!q || Math.abs(q.x - p.x) > 0.5 || Math.abs(q.y - p.y) > 0.5) moved = true;
    }
    for (const id of prev) {
      if (!now.has(id)) {
        this.unpin(r, id, 0.3);
        moved = true;
      }
    }
    this.pinned.set(r, now);
    this.lastApply = { at: performance.now(), note: `\u0437\u0430\u043A\u0440\u0435\u043F\u043B\u0435\u043D\u043E ${now.size}, ${moved ? "\u0440\u0430\u0441\u043A\u043B\u0430\u0434\u043A\u0430 \u0438\u0437\u043C\u0435\u043D\u0438\u043B\u0430\u0441\u044C" : "\u0431\u0435\u0437 \u0438\u0437\u043C\u0435\u043D\u0435\u043D\u0438\u0439"}` };
    if (moved || this.lastNodeCount.get(r) !== r.nodes.length) {
      this.lastNodeCount.set(r, r.nodes.length);
      this.releaseResting(r);
      this.nudgeBudget.set(r, 4);
      this.slimeBudget = 12;
    }
    if (moved && last2.size && s.animations && !reduced) {
      this.animatePins(r, last2, target, now);
      return;
    }
    for (const id of now) {
      const p = target.get(id);
      const q = last2.get(id);
      const changed2 = !q || Math.abs(q.x - p.x) > 0.5 || Math.abs(q.y - p.y) > 0.5;
      this.pin(r, id, p.x, p.y, changed2 ? 0.3 : 0);
    }
    this.sent.set(r, new Map([...now].map((id) => [id, target.get(id)])));
    if (moved) {
      this.reheat(r);
      this.scheduleFreeze(r);
    } else if (this.plugin.settings.graphFreeze && !this.frozen.has(r)) {
      this.scheduleFreeze(r);
    }
  }
  /** Moves pinned nodes from their old to their new places over ~0.6 s (ease-out-back). */
  animatePins(r, from, to, ids) {
    const list = [...ids].map((id) => ({ id, a: from.get(id) ?? to.get(id), b: to.get(id) }));
    const DUR = 600;
    const t0 = performance.now();
    const back = (k) => 1 + 2.70158 * Math.pow(k - 1, 3) + 1.70158 * Math.pow(k - 1, 2);
    this.reheat(r);
    const step2 = (now) => {
      const k = Math.min(1, (now - t0) / DUR);
      const e = back(k);
      for (const o of list) this.pin(r, o.id, o.a.x + (o.b.x - o.a.x) * e, o.a.y + (o.b.y - o.a.y) * e, 0.3);
      if (k < 1) {
        this.growing.set(r, window.requestAnimationFrame(step2));
      } else {
        this.growing.delete(r);
        this.sent.set(r, new Map(list.map((o) => [o.id, o.b])));
        this.scheduleFreeze(r);
        this.schedule(r);
      }
    };
    this.growing.set(r, window.requestAnimationFrame(step2));
  }
  /** Branch by branch, level by level: nodes glide from the centre to their places. */
  animateGrow(r, target) {
    const depth = this.depths().all;
    const ids = [...target.keys()].filter((id) => this.hasNode(r, id));
    const pinned = new Set(ids);
    for (const id of this.pinned.get(r) ?? []) {
      if (!pinned.has(id)) this.unpin(r, id, 0.3);
    }
    this.pinned.set(r, pinned);
    const DUR = 650;
    const STAGGER = 380;
    const t0 = performance.now();
    const ease = (k) => 1 - Math.pow(1 - k, 3);
    const step2 = (now) => {
      let done = true;
      for (const id of ids) {
        const p = target.get(id);
        const k = Math.min(1, Math.max(0, (now - t0 - ((depth.get(id) ?? 1) - 1) * STAGGER) / DUR));
        if (k < 1) done = false;
        const e = ease(k);
        this.pin(r, id, p.x * e, p.y * e, 0.3);
      }
      if (done) {
        this.growing.delete(r);
        this.sent.set(r, new Map(ids.map((id) => [id, target.get(id)])));
        this.scheduleFreeze(r);
        this.schedule(r);
      } else {
        this.growing.set(r, window.requestAnimationFrame(step2));
      }
    };
    this.reheat(r);
    this.growing.set(r, window.requestAnimationFrame(step2));
  }
  /** "Frozen" graph: once nodes have settled, pin every node where it is. */
  scheduleFreeze(r) {
    const t = this.freezeTimers.get(r);
    if (t !== void 0) window.clearTimeout(t);
    if (!this.plugin.settings.graphFreeze) {
      this.unfreeze(r);
      return;
    }
    this.freezeTimers.set(
      r,
      window.setTimeout(() => {
        this.freezeTimers.delete(r);
        const pins = this.pinned.get(r) ?? /* @__PURE__ */ new Set();
        const set = /* @__PURE__ */ new Set();
        for (const n of r.nodes ?? []) {
          if (pins.has(n.id) || typeof n.x !== "number") continue;
          this.pin(r, n.id, n.x, n.y);
          set.add(n.id);
        }
        this.frozen.set(r, set);
      }, 3e3)
    );
  }
  unfreeze(r) {
    const set = this.frozen.get(r);
    if (!set?.size) return;
    for (const id of set) this.unpin(r, id);
    this.frozen.delete(r);
    this.reheat(r);
  }
  unpinAll(r) {
    const prev = this.pinned.get(r);
    if (!prev?.size) return;
    for (const id of prev) this.unpin(r, id);
    this.pinned.set(r, /* @__PURE__ */ new Set());
    this.reheat(r);
  }
  /** Wakes the simulation up so nodes glide to their new places. */
  reheat(r) {
    this.post(r, { alpha: 0.3, alphaTarget: 0, run: true });
    try {
      r.changed?.();
    } catch {
    }
  }
  // ------------------------------------------------------------- sorting
  /**
   * "Sort graph" button: notes glide to their places (skill-tree branches,
   * separated modules, members into their barrier, others out of it), the
   * order is held for a few seconds while everything settles, then every note
   * is let go and floats freely again (in "by button" mode).
   */
  sortGraph() {
    this.scan();
    const s = this.plugin.settings;
    if (!this.originals.size) {
      new import_obsidian16.Notice("ObsOrg: \u043E\u0442\u043A\u0440\u043E\u0439\u0442\u0435 \u0433\u0440\u0430\u0444, \u0447\u0442\u043E\u0431\u044B \u0443\u043F\u043E\u0440\u044F\u0434\u043E\u0447\u0438\u0442\u044C \u0435\u0433\u043E.");
      return;
    }
    if (!this.canSort()) {
      new import_obsidian16.Notice("ObsOrg: \u043D\u0435\u0447\u0435\u0433\u043E \u0443\u043F\u043E\u0440\u044F\u0434\u043E\u0447\u0438\u0432\u0430\u0442\u044C \u2014 \u0432\u043A\u043B\u044E\u0447\u0438\u0442\u0435 \u0434\u0435\u0440\u0435\u0432\u043E \u043F\u0440\u043E\u043A\u0430\u0447\u043A\u0438 \u0438\u043B\u0438 \u0441\u043E\u0437\u0434\u0430\u0439\u0442\u0435 \u043C\u043E\u0434\u0443\u043B\u0438.");
      return;
    }
    if (this.bubblesOn()) {
      for (const st of this.sim.values()) {
        const circles = st.bubbles.map((b) => ({ x: b.x, y: b.y, r: b.R, b }));
        separateCircles(circles, s.moduleGap);
        for (const c of circles) {
          c.b.homeX = c.x;
          c.b.homeY = c.y;
          c.b.notes.forEach((p, i) => {
            const spot = spiralSpot(i, c.b.notes.length, c.b.R);
            p.vx += (spot.x - p.rx) * 2;
            p.vy += (spot.y - p.ry) * 2;
          });
        }
        st.still = 0;
      }
      if (s.skillTreeEnabled) for (const r of this.originals.keys()) this.sortOne(r);
      new import_obsidian16.Notice("ObsOrg: \u043C\u043E\u0434\u0443\u043B\u0438 \u0440\u0430\u0437\u043B\u043E\u0436\u0435\u043D\u044B.");
      return;
    }
    for (const r of this.originals.keys()) this.sortOne(r);
  }
  canSort() {
    const s = this.plugin.settings;
    return s.skillTreeEnabled || s.modulesEnabled && s.moduleSeparate && this.plugin.modules.list.length > 0;
  }
  sortOne(r, quiet = false) {
    this.quietSort.set(r, quiet);
    if (!r.nodes?.length) return;
    const s = this.plugin.settings;
    const prevTimer = this.sorting.get(r);
    if (prevTimer !== void 0) window.clearTimeout(prevTimer);
    this.posCache = null;
    this.modLayout = null;
    this.plugin.modules.centers.clear();
    this.sorting.set(r, -1);
    const base = s.skillTreeEnabled ? this.positions() : /* @__PURE__ */ new Map();
    let target;
    if (this.bubblesOn()) {
      const members = this.plugin.modules.members();
      target = new Map([...base].filter(([id]) => ![...members.values()].some((set) => set.has(id))));
    } else {
      target = this.withModules(r, base);
    }
    const ids = new Set([...target.keys()].filter((id) => this.hasNode(r, id)));
    const from = /* @__PURE__ */ new Map();
    for (const n of r.nodes) if (ids.has(n.id) && Number.isFinite(n.x)) from.set(n.id, { x: n.x, y: n.y });
    this.pinned.set(r, ids);
    this.releaseResting(r);
    this.nudgeBudget.set(r, 4);
    this.slimeBudget = 12;
    this.wallHits.clear();
    this.lastNodeCount.set(r, r.nodes.length);
    if (s.animations && !this.plugin.motionReduced()) {
      this.animatePins(r, from, target, ids);
    } else {
      for (const id of ids) {
        const p = target.get(id);
        this.pin(r, id, p.x, p.y, 0.3);
      }
      this.sent.set(r, new Map([...ids].map((id) => [id, target.get(id)])));
    }
    if (s.layoutMode === "button") {
      this.sorting.set(r, window.setTimeout(() => this.finishSort(r), 600 + 3200));
    } else {
      this.sorting.delete(r);
    }
  }
  finishSort(r) {
    this.sorting.delete(r);
    const quiet = this.quietSort.get(r) ?? false;
    this.quietSort.delete(r);
    if (this.growing.has(r)) {
      window.cancelAnimationFrame(this.growing.get(r));
      this.growing.delete(r);
    }
    const keep = /* @__PURE__ */ new Map();
    if (this.plugin.settings.afterSort === "anchors") {
      const sent = this.sent.get(r) ?? /* @__PURE__ */ new Map();
      const ids = new Set(this.moduleAnchors.values());
      if (!ids.size && this.plugin.settings.skillTreeEnabled) {
        for (const [id, d] of this.hubDepths()) if (d === 1) ids.add(id);
      }
      for (const id of ids) {
        const p = sent.get(id);
        if (p) keep.set(id, p);
      }
    }
    const pinned = this.pinned.get(r) ?? /* @__PURE__ */ new Set();
    for (const id of pinned) if (!keep.has(id)) this.unpin(r, id);
    this.pinned.set(r, new Set(keep.keys()));
    this.kept.set(r, keep);
    this.sent.set(r, new Map(keep));
    this.releaseResting(r);
    const release = this.holdRelease.get(r);
    if (release) {
      for (const id of release) this.unpin(r, id);
      release.clear();
    }
    this.plugin.modules.centers.clear();
    this.modLayout = null;
    this.post(r, { alpha: 0.1, alphaTarget: 0, run: true });
    try {
      r.changed?.();
    } catch {
    }
    if (!quiet) new import_obsidian16.Notice(
      keep.size ? `ObsOrg: \u0433\u0440\u0430\u0444 \u0443\u043F\u043E\u0440\u044F\u0434\u043E\u0447\u0435\u043D \u2014 \u0437\u0430\u043C\u0435\u0442\u043A\u0438 \u0441\u0432\u043E\u0431\u043E\u0434\u043D\u044B, \u043D\u0430 \u043C\u0435\u0441\u0442\u0435 \u0434\u0435\u0440\u0436\u0430\u0442\u0441\u044F \u0442\u043E\u043B\u044C\u043A\u043E ${keep.size} \u0433\u043B\u0430\u0432\u043D\u044B\u0445 \u0444\u0430\u0439\u043B\u043E\u0432 \u043C\u043E\u0434\u0443\u043B\u0435\u0439.` : "ObsOrg: \u0433\u0440\u0430\u0444 \u0443\u043F\u043E\u0440\u044F\u0434\u043E\u0447\u0435\u043D \u2014 \u0437\u0430\u043C\u0435\u0442\u043A\u0438 \u0441\u043D\u043E\u0432\u0430 \u0441\u0432\u043E\u0431\u043E\u0434\u043D\u044B."
    );
  }
  bubblesOn() {
    const s = this.plugin.settings;
    return s.moduleBubbles && s.modulesEnabled && this.plugin.modules.list.length > 0;
  }
  /** A module's bubble (for drawing), if the bubble physics is running. */
  bubbleOf(moduleId) {
    if (!this.bubblesOn()) return void 0;
    for (const st of this.sim.values()) {
      const b = st.bubbles.find((x) => x.id === moduleId);
      if (b) return b;
    }
    return void 0;
  }
  /** Builds (or rebuilds, keeping positions) the bubbles from the modules. */
  buildSim(r, prev) {
    const s = this.plugin.settings;
    const modules = this.plugin.modules;
    const nodes = r.nodes ?? [];
    const byId = new Map(nodes.map((n) => [n.id, n]));
    const median = (v) => v.length ? [...v].sort((a, b) => a - b)[v.length >> 1] : 0;
    const bubbles = [];
    const fresh2 = [];
    for (const m of modules.list) {
      if (modules.parentOf(m.id)) continue;
      const ids = [...modules.allMembers(m.id)].filter((id) => byId.has(id));
      if (!ids.length) continue;
      const R = bubbleRadius(ids.length, modules.unit, s.moduleSize);
      const old = prev?.bubbles.find((b2) => b2.id === m.id);
      const pts = ids.map((id) => byId.get(id)).filter((n) => Number.isFinite(n.x) && Number.isFinite(n.y));
      const cx = old?.x ?? median(pts.map((n) => n.x));
      const cy = old?.y ?? median(pts.map((n) => n.y));
      const oldNotes = new Map((old?.notes ?? []).map((p) => [p.id, p]));
      const notes = ids.map((id, i) => {
        const keep = oldNotes.get(id);
        if (keep) return keep;
        const n = byId.get(id);
        let rx = Number.isFinite(n.x) ? n.x - cx : spiralSpot(i, ids.length, R).x;
        let ry = Number.isFinite(n.y) ? n.y - cy : spiralSpot(i, ids.length, R).y;
        const d = Math.hypot(rx, ry);
        if (d > R * 0.85) {
          rx = rx / d * R * 0.85;
          ry = ry / d * R * 0.85;
        }
        return { id, rx, ry, vx: 0, vy: 0, seed: i * 2.399 % (Math.PI * 2) };
      });
      const idx = new Map(notes.map((p, i) => [p.id, i]));
      const links = [];
      for (const l of r.links ?? []) {
        const i = l.source.id !== void 0 ? idx.get(l.source.id) : void 0;
        const j = l.target.id !== void 0 ? idx.get(l.target.id) : void 0;
        if (i !== void 0 && j !== void 0 && i !== j) links.push([i, j]);
      }
      const b = old ? { ...old, R, notes, links } : { id: m.id, x: cx, y: cy, vx: 0, vy: 0, R, homeX: cx, homeY: cy, notes, links };
      bubbles.push(b);
      if (!old) fresh2.push(b);
    }
    if (fresh2.length) {
      const circles = bubbles.map((b) => ({ x: b.homeX, y: b.homeY, r: b.R, b }));
      separateCircles(circles, s.moduleGap);
      for (const c of circles) {
        c.b.homeX = c.x;
        c.b.homeY = c.y;
        if (fresh2.includes(c.b)) {
          c.b.x = c.x;
          c.b.y = c.y;
        }
      }
    }
    return {
      bubbles,
      key: this.simKey(r),
      last: performance.now(),
      t0: prev?.t0 ?? performance.now(),
      posted: prev?.posted ?? /* @__PURE__ */ new Map(),
      still: 0
    };
  }
  simKey(r) {
    const s = this.plugin.settings;
    return [this.plugin.modules.version, r.nodes?.length ?? 0, s.moduleSize, s.moduleGap, Math.round(this.plugin.modules.unit)].join("|");
  }
  /** One step of the bubble physics for every graph, then move the notes there. */
  simTick() {
    const s = this.plugin.settings;
    if (!this.bubblesOn()) {
      for (const r of [...this.simPinned.keys()]) this.releaseSim(r);
      this.sim.clear();
      return;
    }
    const now = performance.now();
    for (const r of this.originals.keys()) {
      if (!r.nodes?.length) continue;
      let st = this.sim.get(r);
      if (!st || st.key !== this.simKey(r)) {
        st = this.buildSim(r, st);
        this.sim.set(r, st);
      }
      const dt = (now - st.last) / 1e3;
      st.last = now;
      const moved = stepBubbles(st.bubbles, dt, {
        unit: this.plugin.modules.unit,
        gap: s.moduleGap,
        float: s.animations ? s.moduleFloat : 0,
        t: (now - st.t0) / 1e3
      });
      st.still = moved < 0.05 ? st.still + dt * 1e3 : 0;
      if (st.still > 1500) continue;
      const drag = r.dragNode?.id;
      const pinned = this.simPinned.get(r) ?? /* @__PURE__ */ new Set();
      const alive = /* @__PURE__ */ new Set();
      for (const b of st.bubbles) {
        for (const p of b.notes) {
          alive.add(p.id);
          if (p.id === drag) continue;
          const x = b.x + p.rx;
          const y = b.y + p.ry;
          const last2 = st.posted.get(p.id);
          if (last2 && Math.abs(last2.x - x) < 1.5 && Math.abs(last2.y - y) < 1.5 && pinned.has(p.id)) continue;
          this.pin(r, p.id, x, y, 0.05);
          st.posted.set(p.id, { x, y });
          pinned.add(p.id);
        }
      }
      for (const id of [...pinned]) {
        if (!alive.has(id)) {
          this.unpin(r, id, 0.1);
          pinned.delete(id);
          st.posted.delete(id);
        }
      }
      this.simPinned.set(r, pinned);
    }
  }
  releaseSim(r) {
    const pinned = this.simPinned.get(r);
    if (!pinned?.size) return;
    for (const id of pinned) this.unpin(r, id, 0.1);
    pinned.clear();
  }
  // ------------------------------------------------------------- layout
  /** Folder tree of index notes; folders without an index are skipped through. */
  buildTree() {
    const build = (folder) => {
      const childNodes = folder.children.filter((c) => c instanceof import_obsidian16.TFolder && !this.plugin.isExcluded(c)).flatMap(build);
      const index = folder.isRoot() ? null : this.plugin.findIndex(folder);
      if (!index) return childNodes;
      const files = folder.children.filter((c) => c instanceof import_obsidian16.TFile && c !== index).map((f) => f.path);
      return [{ id: index.path, name: folder.name, children: childNodes, files }];
    };
    return build(this.app.vault.getRoot());
  }
  layoutOptions() {
    const s = this.plugin.settings;
    const directions = {};
    for (const [name, key2] of Object.entries(s.branchDirections)) {
      if (DIRECTIONS[key2]) directions[name] = DIRECTIONS[key2].deg;
    }
    return {
      style: s.skillTreeStyle,
      step: s.skillTreeStep,
      spreadDeg: s.skillTreeSpread,
      pinFiles: s.skillTreePinFiles,
      directions
    };
  }
  /** Depth of every index note (1 = top-level branch) and of pinned files. */
  depths() {
    if (this.depthCache) return this.depthCache;
    const hubs = /* @__PURE__ */ new Map();
    const all = /* @__PURE__ */ new Map();
    const walk = (n, d) => {
      hubs.set(n.id, d);
      all.set(n.id, d);
      for (const f of n.files) all.set(f, d + 0.5);
      n.children.forEach((c) => walk(c, d + 1));
    };
    this.buildTree().forEach((r) => walk(r, 1));
    this.depthCache = { hubs, all };
    return this.depthCache;
  }
  /** Index notes and their depth in the folder tree (used by graph effects). */
  hubDepths() {
    return this.depths().hubs;
  }
  positions() {
    if (!this.posCache) this.posCache = layoutSkillTree(this.buildTree(), this.layoutOptions());
    return this.posCache;
  }
  /** Where a module's anchor (its pinned main file) currently is, if it has one. */
  anchorPosition(moduleId) {
    const aid = this.moduleAnchors.get(moduleId);
    if (!aid) return void 0;
    const buttonMode = this.plugin.settings.layoutMode === "button";
    for (const r of this.originals.keys()) {
      const p = (buttonMode ? this.kept.get(r) : this.sent.get(r))?.get(aid);
      if (p) return p;
    }
    return void 0;
  }
  /** Report for the diagnostics command: is the layout connected to the graph engine? */
  diagnose() {
    const s = this.plugin.settings;
    const leaves = this.app.workspace.getLeavesOfType("graph");
    const out = ["ObsOrg \u2014 \u0440\u0430\u0441\u043A\u043B\u0430\u0434\u043A\u0430 \u0433\u0440\u0430\u0444\u0430 (\u0434\u0435\u0440\u0435\u0432\u043E, \u043C\u043E\u0434\u0443\u043B\u0438):"];
    out.push(`\u2022 \u0414\u0435\u0440\u0435\u0432\u043E \u043F\u0440\u043E\u043A\u0430\u0447\u043A\u0438: ${s.skillTreeEnabled ? "\u0432\u043A\u043B" : "\u0432\u044B\u043A\u043B"}; \u043C\u043E\u0434\u0443\u043B\u0438: ${s.modulesEnabled ? "\u043F\u043E\u043A\u0430\u0437" : "\u0441\u043A\u0440\u044B\u0442\u044B"}, \u043E\u0442\u0434\u0435\u043B\u044C\u043D\u043E\u0435 \u043C\u0435\u0441\u0442\u043E: ${s.moduleSeparate ? "\u0434\u0430" : "\u043D\u0435\u0442"}, \u0442\u0432\u0451\u0440\u0434\u044B\u0435 \u0431\u0430\u0440\u044C\u0435\u0440\u044B: ${s.moduleSolid ? "\u0434\u0430" : "\u043D\u0435\u0442"}`);
    out.push(`\u2022 \u0413\u043B\u043E\u0431\u0430\u043B\u044C\u043D\u044B\u0445 \u0433\u0440\u0430\u0444\u043E\u0432 \u043E\u0442\u043A\u0440\u044B\u0442\u043E: ${leaves.length}, \u043F\u043E\u0434\u043A\u043B\u044E\u0447\u0435\u043D\u043E \u043A \u0434\u0432\u0438\u0436\u043A\u0443: ${this.originals.size}`);
    for (const leaf of leaves) {
      const r = leaf.view.renderer;
      if (!r) out.push("  \u2717 \u0443 \u0433\u0440\u0430\u0444\u0430 \u043D\u0435\u0442 renderer");
      else if (typeof r.setData !== "function") out.push("  \u2717 \u0443 renderer \u043D\u0435\u0442 setData");
      else if (!r.worker) out.push("  \u2717 \u0443 renderer \u043D\u0435\u0442 worker (\u0434\u0432\u0438\u0436\u043E\u043A \u0444\u0438\u0437\u0438\u043A\u0438 \u043D\u0435\u0434\u043E\u0441\u0442\u0443\u043F\u0435\u043D)");
      else out.push(`  \u2713 \u0443\u0437\u043B\u043E\u0432: ${r.nodes?.length ?? 0}, \u0437\u0430\u043A\u0440\u0435\u043F\u043B\u0435\u043D\u043E \u0440\u0430\u0441\u043A\u043B\u0430\u0434\u043A\u043E\u0439: ${this.pinned.get(r)?.size ?? 0}, \u043F\u0440\u0438\u0436\u0430\u0442\u043E \u043A \u0441\u0442\u0435\u043D\u043A\u0430\u043C: ${this.resting.get(r)?.size ?? 0}`);
    }
    const members = this.plugin.modules.members();
    const placed = this.plugin.settings.modules.map((m) => {
      const c = this.plugin.modules.centers.get(m.id);
      return `${m.name}: ${members.get(m.id)?.size ?? 0} \u0437\u0430\u043C\u0435\u0442\u043E\u043A, ${c ? `\u043C\u0435\u0441\u0442\u043E \u2713 (\u0440\u0430\u0434\u0438\u0443\u0441 ${Math.round(c.hold ?? 0)})` : "\u043C\u0435\u0441\u0442\u043E \u043D\u0435 \u043D\u0430\u0437\u043D\u0430\u0447\u0435\u043D\u043E"}`;
    });
    if (placed.length) out.push(`\u2022 \u041C\u043E\u0434\u0443\u043B\u0438: ${placed.join("; ")}`);
    out.push(`\u2022 \u041A\u043E\u043C\u0430\u043D\u0434 \u0434\u0432\u0438\u0436\u043A\u0443: ${this.messagesSent}; \u043F\u043E\u0441\u043B\u0435\u0434\u043D\u044F\u044F \u0440\u0430\u0441\u043A\u043B\u0430\u0434\u043A\u0430: ${this.lastApply.at ? `${Math.round((performance.now() - this.lastApply.at) / 1e3)} \u0441 \u043D\u0430\u0437\u0430\u0434 \u2014 ${this.lastApply.note}` : this.lastApply.note}`);
    return out;
  }
  withModules(r, base) {
    const s = this.plugin.settings;
    const modules = this.plugin.modules;
    if (!s.moduleSeparate || !s.modulesEnabled || !modules.list.length || !r.nodes?.length) {
      modules.centers.clear();
      return base;
    }
    const members = modules.members();
    const nodeById = new Map(r.nodes.map((n) => [n.id, n]));
    const pad3 = this.plugin.modules.unit * 0.6 * s.moduleSize;
    const owner = /* @__PURE__ */ new Map();
    for (const [id, set] of members) for (const p of set) owner.set(p, id);
    const lens = [];
    const links = r.links ?? [];
    for (let i = 0; i < links.length && lens.length < 400; i += Math.max(1, Math.floor(links.length / 400))) {
      const l = links[i];
      const a = l.source.id ? owner.get(l.source.id) : void 0;
      const b = l.target.id ? owner.get(l.target.id) : void 0;
      if (a && b && a !== b) continue;
      const d = Math.hypot(l.source.x - l.target.x, l.source.y - l.target.y);
      if (Number.isFinite(d) && d > 0) lens.push(d);
    }
    if (lens.length >= 5) {
      lens.sort((a, b) => a - b);
      const u = lens[lens.length >> 1];
      const now = performance.now();
      if (Math.abs(u - modules.unit) / modules.unit > 0.2) {
        if (u < modules.unit || this.unitChanged === -Infinity) {
          modules.unit = Math.max(10, u);
          this.unitChanged = now;
        } else if (now - this.unitChanged > 1e4) {
          modules.unit = Math.min(u, modules.unit * 1.3);
          this.unitChanged = now;
        }
      }
    }
    const pos = (id) => {
      const p = base.get(id) ?? nodeById.get(id);
      return Number.isFinite(p.x) && Number.isFinite(p.y) ? p : { x: 0, y: 0 };
    };
    const isIndex = (id) => {
      const f = this.app.vault.getAbstractFileByPath(id);
      return f instanceof import_obsidian16.TFile && this.plugin.isIndexNote(f);
    };
    const median = (v) => [...v].sort((a, b) => a - b)[v.length >> 1];
    const infos = /* @__PURE__ */ new Map();
    for (const m of modules.list) {
      const all = [...modules.allMembers(m.id)].filter((id) => nodeById.has(id));
      if (!all.length) continue;
      const own = [...members.get(m.id) ?? []].filter((id) => nodeById.has(id));
      const anchor = own.find(isIndex) ?? own[0] ?? "";
      const pinnedIds = all.filter((id) => base.has(id));
      const baseC = pinnedIds.length ? centroid(pinnedIds.map((id) => base.get(id))) : null;
      const cm = { x: median(all.map((id) => pos(id).x)), y: median(all.map((id) => pos(id).y)) };
      const c0 = baseC ?? cm;
      const dists = all.map((id) => Math.hypot(pos(id).x - cm.x, pos(id).y - cm.y));
      let extent = modules.barrierRadius(all.length, dists);
      if (baseC) for (const id of pinnedIds) extent = Math.max(extent, Math.hypot(base.get(id).x - baseC.x, base.get(id).y - baseC.y) + 30);
      const ownR = own.length ? modules.barrierRadius(own.length, own.map((id) => Math.hypot(pos(id).x - cm.x, pos(id).y - cm.y))) * 0.6 : 0;
      infos.set(m.id, { id: m.id, own, all, anchor, baseC, c0, extent, ownR, children: [], parent: null, R: extent, rel: { x: 0, y: 0 } });
    }
    for (const info of infos.values()) {
      const p = modules.parentOf(info.id);
      const pi = p ? infos.get(p.id) : void 0;
      if (pi) {
        info.parent = pi;
        pi.children.push(info);
      }
    }
    const quant = (r2) => Math.pow(1.25, Math.ceil(Math.log(Math.max(20, r2)) / Math.log(1.25)));
    const arrange = (info) => {
      for (const c of info.children) arrange(c);
      let R = info.extent;
      if (info.children.length) {
        const inner = pad3 * 0.5;
        const circles2 = info.children.map((c) => ({ x: c.c0.x, y: c.c0.y, r: c.R + inner, c }));
        const middle = info.ownR ? { x: info.c0.x, y: info.c0.y, r: info.ownR, c: null } : null;
        if (middle) circles2.push(middle);
        separateCircles(circles2, s.moduleGap * 0.5);
        const o = middle ?? info.c0;
        for (const k of circles2) {
          if (!k.c) continue;
          k.c.rel = { x: k.x - o.x, y: k.y - o.y };
          R = Math.max(R, Math.hypot(k.c.rel.x, k.c.rel.y) + k.r + inner);
        }
      }
      info.R = quant(R);
    };
    const roots = [...infos.values()].filter((i) => !i.parent);
    roots.forEach(arrange);
    const key2 = [
      modules.version,
      s.moduleSize,
      s.moduleGap,
      nodeById.size,
      [...infos.values()].map((i) => `${i.id}:${Math.round(i.R)}:${i.anchor}:${i.parent?.id ?? ""}`).join(",")
    ].join("|");
    if (this.modLayout && this.modLayout.key === key2 && this.modLayout.base === base) return this.modLayout.target;
    const circles = roots.map((info) => {
      const start = modules.centers.get(info.id) ?? info.c0;
      return { x: start.x, y: start.y, r: info.R + pad3, info };
    });
    separateCircles(circles, s.moduleGap);
    const target = new Map(base);
    const alive = /* @__PURE__ */ new Set();
    this.moduleAnchors.clear();
    const place = (info, x, y) => {
      alive.add(info.id);
      if (info.anchor) this.moduleAnchors.set(info.id, info.anchor);
      modules.centers.set(info.id, { x, y, hold: info.R });
      if (info.baseC) {
        const dx = x - info.c0.x;
        const dy = y - info.c0.y;
        for (const id of info.own) {
          const p = base.get(id);
          if (p) target.set(id, { x: p.x + dx, y: p.y + dy });
        }
      } else if (info.anchor) {
        target.set(info.anchor, { x, y });
      }
      for (const c of info.children) place(c, x + c.rel.x, y + c.rel.y);
    };
    for (const c of circles) place(c.info, c.x, c.y);
    for (const id of [...modules.centers.keys()]) if (!alive.has(id)) modules.centers.delete(id);
    this.modLayout = { key: key2, base, target };
    return target;
  }
  /**
   * Solid barriers. About 7 times a second: a member that left its module is
   * put back on the inner edge, a note from elsewhere that got inside is put
   * on the outer edge — pinned for one tick and released on the next, so it
   * keeps floating (nothing stays frozen). The physics is nudged at most every
   * 1.5 s and only while something is out of place, so the graph can settle.
   */
  holdTick() {
    const s = this.plugin.settings;
    const modules = this.plugin.modules;
    const now = performance.now();
    const median = (v) => {
      v.sort((p, q) => p - q);
      const mid = v.length >> 1;
      return v.length % 2 ? v[mid] : (v[mid - 1] + v[mid]) / 2;
    };
    for (const r of this.originals.keys()) {
      const release = this.holdRelease.get(r) ?? /* @__PURE__ */ new Set();
      const layoutPins = this.pinned.get(r);
      for (const id of release) if (!layoutPins?.has(id)) this.unpin(r, id);
      release.clear();
      this.holdRelease.set(r, release);
      this.releaseHeld(r);
      const buttonMode = s.layoutMode === "button";
      const sorting = this.sorting.has(r);
      const bubbles = this.bubblesOn() ? this.sim.get(r)?.bubbles : void 0;
      if (!bubbles && ++this.slimeFrame % 2 === 0) this.slimeTick(r);
      const anchors = buttonMode ? this.kept.get(r) : this.sent.get(r);
      const outsidersRule = !buttonMode || sorting || !!anchors?.size;
      const membersRule = !buttonMode || sorting;
      if (!s.moduleSolid || !s.modulesEnabled || !modules.list.length || !r.nodes?.length) {
        this.releaseResting(r);
        continue;
      }
      if (this.growing.has(r)) continue;
      const pinned = this.pinned.get(r);
      const frozen = this.frozen.get(r);
      const members = modules.members();
      const owner = /* @__PURE__ */ new Map();
      for (const [id, set] of members) for (const path of set) owner.set(path, id);
      const memberCount = /* @__PURE__ */ new Map();
      for (const n of r.nodes) {
        const o = owner.get(n.id);
        if (o) memberCount.set(o, (memberCount.get(o) ?? 0) + 1);
      }
      const pad3 = this.plugin.modules.unit * 0.6 * s.moduleSize;
      const walls = [];
      if (bubbles) for (const b of bubbles) walls.push({ id: b.id, x: b.x, y: b.y, R: b.R, pad: pad3, depth: 0 });
      for (const m of bubbles ? [] : modules.list) {
        const depth = modules.depth(m.id);
        const wpad = depth ? pad3 * 0.5 : pad3;
        const placed = s.moduleSeparate ? modules.centers.get(m.id) : void 0;
        if (placed?.hold) {
          walls.push({ id: m.id, x: placed.x, y: placed.y, R: placed.hold, pad: wpad, depth });
          continue;
        }
        const set = modules.allMembers(m.id);
        const nodes = set?.size ? r.nodes.filter((n) => set.has(n.id) && Number.isFinite(n.x)) : [];
        if (!nodes.length) continue;
        const anchorId = this.moduleAnchors.get(m.id);
        const ap = anchorId ? anchors?.get(anchorId) : void 0;
        const x = ap?.x ?? median(nodes.map((n) => n.x));
        const y = ap?.y ?? median(nodes.map((n) => n.y));
        walls.push({ id: m.id, x, y, R: modules.barrierRadius(nodes.length, nodes.map((n) => Math.hypot(n.x - x, n.y - y))), pad: wpad, depth });
      }
      if (!walls.length) continue;
      walls.sort((a, b) => a.depth - b.depth);
      const homeChain = /* @__PURE__ */ new Map();
      const chainOf = (own) => {
        let c = homeChain.get(own);
        if (!c) {
          c = /* @__PURE__ */ new Set([own]);
          for (let p = modules.parentOf(own); p && c.size <= modules.list.length; p = modules.parentOf(p.id)) c.add(p.id);
          homeChain.set(own, c);
        }
        return c;
      };
      const resting = this.resting.get(r) ?? /* @__PURE__ */ new Set();
      this.resting.set(r, resting);
      const linked = /* @__PURE__ */ new Set();
      for (const l of r.links ?? []) {
        if (l.source.id) linked.add(l.source.id);
        if (l.target.id) linked.add(l.target.id);
      }
      const fixes = [];
      for (const n of r.nodes) {
        const own = owner.get(n.id);
        if (resting.has(n.id) && own && !pinned?.has(n.id) && !bubbles && (membersRule || !linked.has(n.id) || (memberCount.get(own) ?? 0) < 6)) {
          const home2 = walls.find((w) => w.id === own);
          const at = this.restAt.get(n.id);
          if (home2 && at && Math.hypot(at.x - home2.x, at.y - home2.y) > home2.R * 1.1) {
            resting.delete(n.id);
            this.restAt.delete(n.id);
            this.unpin(r, n.id);
            continue;
          }
        }
        if (pinned?.has(n.id) || frozen?.has(n.id) || resting.has(n.id) || !Number.isFinite(n.x) || !Number.isFinite(n.y)) continue;
        const orphan = !linked.has(n.id);
        const small = own ? (memberCount.get(own) ?? 0) < 6 : false;
        if (bubbles && own) continue;
        const home = own && (membersRule || orphan || small) ? walls.find((w) => w.id === own) : void 0;
        if (home) {
          const dx = n.x - home.x;
          const dy = n.y - home.y;
          const d = Math.hypot(dx, dy) || 1e-3;
          if (d > home.R * 1.05) {
            const k = home.R * (orphan ? 0.55 : 0.96) / d;
            fixes.push({ id: n.id, x: home.x + dx * k, y: home.y + dy * k, depth: d - home.R });
            continue;
          }
        }
        if (!outsidersRule) continue;
        const chain = own ? chainOf(own) : void 0;
        for (const w of walls) {
          if (chain?.has(w.id)) continue;
          const dx = n.x - w.x;
          const dy = n.y - w.y;
          const d = Math.hypot(dx, dy) || 1e-3;
          if (d < (w.R + w.pad) * 0.95) {
            const k = (w.R + w.pad + 10) / d;
            fixes.push({ id: n.id, x: w.x + dx * k, y: w.y + dy * k, depth: w.R + w.pad - d });
            break;
          }
        }
      }
      if (!fixes.length) continue;
      fixes.sort((a, b) => b.depth - a.depth);
      const budget = this.nudgeBudget.get(r) ?? 4;
      const settle = budget <= 0;
      const nudge = !settle && now - (this.lastNudge.get(r) ?? 0) > 1500;
      const wake = nudge ? 0.04 : settle ? 0.02 : 0;
      for (const f of fixes.slice(0, 80)) {
        const hits = (this.wallHits.get(f.id) ?? []).filter((t) => now - t < 8e3);
        hits.push(now);
        this.wallHits.set(f.id, hits);
        const rest = settle || hits.length >= 3;
        this.pin(r, f.id, f.x, f.y, rest ? Math.max(wake, 0.02) : wake);
        if (rest) {
          resting.add(f.id);
          this.restAt.set(f.id, { x: f.x, y: f.y });
        } else release.add(f.id);
      }
      if (nudge) {
        this.lastNudge.set(r, now);
        this.nudgeBudget.set(r, budget - 1);
      }
    }
  }
  /**
   * Modules as soft bodies: when two modules (measured around their anchors
   * from where their notes really are) overlap, their anchors are pushed apart
   * a bit each tick — a springy shove rather than a jump. Notes follow their
   * anchor through their links. Small overlaps (<3 %) are ignored so the graph
   * can come to rest.
   */
  slimeTick(r) {
    const s = this.plugin.settings;
    const modules = this.plugin.modules;
    if (!s.modulesEnabled || !s.moduleSeparate || modules.list.length < 2 || !r.nodes?.length || this.growing.has(r)) return;
    const buttonMode = s.layoutMode === "button";
    const anchors = buttonMode ? this.kept.get(r) : this.sent.get(r);
    if (!anchors?.size) return;
    const pad3 = modules.unit * 0.6 * s.moduleSize;
    const nodeById = new Map(r.nodes.map((n) => [n.id, n]));
    const circles = [];
    for (const [mid, aid] of this.moduleAnchors) {
      const p = anchors.get(aid);
      if (!p) continue;
      const set = modules.allMembers(mid);
      const dists = [];
      for (const id of set) {
        const n = nodeById.get(id);
        if (n && Number.isFinite(n.x) && Number.isFinite(n.y)) dists.push(Math.hypot(n.x - p.x, n.y - p.y));
      }
      if (!dists.length) continue;
      const depth = modules.depth(mid);
      const raw = modules.barrierRadius(dists.length, dists) + (depth ? pad3 * 0.5 : pad3);
      const prev = this.slimeRadius.get(mid);
      let rad2 = prev === void 0 ? raw : prev + (raw - prev) * 0.2;
      this.slimeRadius.set(mid, rad2);
      const placed = modules.centers.get(mid);
      if (placed?.hold) rad2 = Math.max(rad2, placed.hold + (depth ? pad3 * 0.5 : pad3));
      circles.push({ x: p.x, y: p.y, r: rad2, aid, mid, ox: p.x, oy: p.y, parent: modules.parentOf(mid)?.id, depth });
    }
    const groups = /* @__PURE__ */ new Map();
    for (const c of circles) {
      const k = c.parent ?? "";
      const g = groups.get(k);
      if (g) g.push(c);
      else groups.set(k, [c]);
    }
    const gapOf = (parent) => parent ? s.moduleGap * 0.5 : s.moduleGap;
    const now = performance.now();
    if (now - this.lastSlimePush < 1200 || this.slimeBudget <= 0) return;
    const treeMode = !buttonMode && s.skillTreeEnabled;
    let overlap = false;
    for (const [k, g] of groups) {
      for (let i = 0; i < g.length && !overlap; i++) {
        for (let j = i + 1; j < g.length; j++) {
          if (Math.hypot(g[i].x - g[j].x, g[i].y - g[j].y) < (g[i].r + g[j].r + gapOf(k)) * 0.92) {
            overlap = true;
            break;
          }
        }
      }
      if (overlap) break;
    }
    if (!overlap) return;
    const byId = new Map(circles.map((c) => [c.mid, c]));
    const keys = [...groups.keys()].sort((a, b) => (a ? modules.depth(a) + 1 : 0) - (b ? modules.depth(b) + 1 : 0));
    for (const k of keys) {
      const g = groups.get(k);
      const parent = k ? byId.get(k) : void 0;
      if (parent) {
        const sx = parent.x - parent.ox;
        const sy = parent.y - parent.oy;
        for (const c of g) {
          c.x += sx;
          c.y += sy;
        }
      }
      separateCircles(g, gapOf(k), 40);
    }
    let moved = false;
    const own = modules.members();
    for (const c of circles) {
      const dx = c.x - c.ox;
      const dy = c.y - c.oy;
      if (Math.hypot(dx, dy) < 1) continue;
      const sx = dx * 0.35;
      const sy = dy * 0.35;
      const ids = treeMode ? [...own.get(c.mid) ?? []].filter((id) => anchors.has(id)) : [c.aid];
      for (const id of ids) {
        const old = anchors.get(id);
        const p = { x: old.x + sx, y: old.y + sy };
        this.pin(r, id, p.x, p.y, 0.05);
        anchors.set(id, p);
        if (buttonMode) this.sent.get(r)?.set(id, p);
        if (this.modLayout?.target.has(id)) this.modLayout.target.set(id, p);
      }
      const placed = modules.centers.get(c.mid);
      if (placed) modules.centers.set(c.mid, { ...placed, x: placed.x + sx, y: placed.y + sy });
      moved = true;
    }
    if (moved) {
      this.lastSlimePush = now;
      this.slimeBudget--;
      this.nudgeBudget.set(r, Math.max(this.nudgeBudget.get(r) ?? 0, 2));
    }
  }
  releaseResting(r) {
    const set = this.resting.get(r);
    if (!set?.size) return;
    const layoutPins = this.pinned.get(r);
    for (const id of set) if (!layoutPins?.has(id)) this.unpin(r, id);
    set.clear();
  }
  releaseHeld(r) {
    const held = this.held.get(r);
    if (!held?.size) return;
    for (const id of held.keys()) this.unpin(r, id);
    held.clear();
  }
  // ------------------------------------------------------------- colours
  /**
   * Keeps graph colour groups in line with the settings: the index-note tag
   * group (only once the user asked for it) and one group per module that
   * paints its nodes. Groups the user created are never touched; groups this
   * plugin wrote earlier but no longer wants are removed.
   */
  async syncColorGroups(addIndexGroup, notify) {
    const s = this.plugin.settings;
    const tag = s.tag.replace(/^#/, "").trim();
    if (addIndexGroup && !tag) {
      if (notify) new import_obsidian16.Notice("ObsOrg: \u0441\u043D\u0430\u0447\u0430\u043B\u0430 \u0443\u043A\u0430\u0436\u0438\u0442\u0435 \u0442\u0435\u0433 \u0433\u043B\u0430\u0432\u043D\u044B\u0445 \u0444\u0430\u0439\u043B\u043E\u0432.");
      return;
    }
    const adapter = this.app.vault.adapter;
    const path = (0, import_obsidian16.normalizePath)(`${this.app.vault.configDir}/graph.json`);
    let cfg = {};
    try {
      if (await adapter.exists(path)) cfg = JSON.parse(await adapter.read(path));
    } catch (e) {
      console.error("ObsOrg: cannot read graph.json", e);
      if (notify) new import_obsidian16.Notice("ObsOrg: \u043D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u043F\u0440\u043E\u0447\u0438\u0442\u0430\u0442\u044C \u043D\u0430\u0441\u0442\u0440\u043E\u0439\u043A\u0438 \u0433\u0440\u0430\u0444\u0430.");
      return;
    }
    const managed = new Set(s.managedGraphQueries);
    const tagQuery = tag ? `tag:#${tag}` : null;
    const desired = [];
    if (tagQuery && (addIndexGroup || managed.has(tagQuery))) {
      desired.push({ query: tagQuery, color: { a: 1, rgb: hexToRgb(s.highlightColor) } });
    }
    for (const g of this.plugin.modules.colorGroups()) {
      if (!desired.some((d) => d.query === g.query)) desired.push({ query: g.query, color: { a: 1, rgb: hexToRgb(g.color) } });
    }
    const desiredQ = new Set(desired.map((g) => g.query));
    const userGroups = (cfg.colorGroups ?? []).filter((g) => !managed.has(g.query) && !desiredQ.has(g.query));
    const groups = [...desired, ...userGroups];
    const nextManaged = desired.map((g) => g.query);
    if (JSON.stringify(groups) !== JSON.stringify(cfg.colorGroups ?? [])) {
      cfg.colorGroups = groups;
      await adapter.write(path, JSON.stringify(cfg, null, 2));
      try {
        const graph = this.app.internalPlugins?.getPluginById?.("graph");
        const opts = graph?.instance?.options;
        if (opts) opts.colorGroups = groups;
      } catch {
      }
    }
    if (JSON.stringify(nextManaged) !== JSON.stringify(s.managedGraphQueries)) {
      s.managedGraphQueries = nextManaged;
      await this.plugin.saveSettings();
    }
    if (notify) {
      new import_obsidian16.Notice("ObsOrg: \u0446\u0432\u0435\u0442 \u0433\u043B\u0430\u0432\u043D\u044B\u0445 \u0444\u0430\u0439\u043B\u043E\u0432 \u0434\u043E\u0431\u0430\u0432\u043B\u0435\u043D \u0432 \u0433\u0440\u0430\u0444. \u0417\u0430\u043A\u0440\u043E\u0439\u0442\u0435 \u0438 \u0441\u043D\u043E\u0432\u0430 \u043E\u0442\u043A\u0440\u043E\u0439\u0442\u0435 \u0433\u0440\u0430\u0444.", 8e3);
    }
  }
};

// src/graph-fx.ts
var import_obsidian17 = require("obsidian");

// src/rays.ts
var RAY_STYLES = {
  spark: "\u0418\u0441\u043A\u0440\u0430",
  beam: "\u041B\u0443\u0447",
  energy: "\u042D\u043D\u0435\u0440\u0433\u0438\u044F",
  lightning: "\u042D\u043B\u0435\u043A\u0442\u0440\u0438\u0447\u0435\u0441\u0442\u0432\u043E"
};
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = a + 1831565813 >>> 0;
    let t = a;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
var WHITE = (a) => `rgba(255,255,255,${a < 0 ? 0 : a > 1 ? 1 : a.toFixed(3)})`;
function drawRay(ctx, a, b, p) {
  const len2 = Math.hypot(b.x - a.x, b.y - a.y);
  if (len2 < 2 || p.alpha <= 0.01 || p.head <= 0) return;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  switch (p.style) {
    case "beam":
      drawBeam(ctx, a, b, p);
      break;
    case "energy":
      drawEnergy(ctx, a, b, len2, p);
      break;
    case "lightning":
      drawLightning(ctx, a, b, len2, p);
      break;
    default:
      drawSpark(ctx, a, b, p);
  }
}
function dot(ctx, x, y, r, style) {
  ctx.fillStyle = style;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}
function line(ctx, ax, ay, bx, by, width, style) {
  ctx.strokeStyle = style;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(bx, by);
  ctx.stroke();
}
function drawSpark(ctx, a, b, p) {
  const k = p.constant ? (p.t * 0.55 + p.seed * 0.137) % 1 : p.head;
  const x = a.x + (b.x - a.x) * k;
  const y = a.y + (b.y - a.y) * k;
  dot(ctx, x, y, 6 * p.width, p.color(0.25 * p.alpha));
  dot(ctx, x, y, 2.6 * p.width, p.color(0.95 * p.alpha));
}
function drawBeam(ctx, a, b, p) {
  let alpha = p.alpha;
  if (p.constant) alpha *= 0.55 + 0.45 * Math.sin(p.t * 3.2 + p.seed);
  const hk = p.head;
  const tk = p.constant ? 0 : Math.max(0, hk - 0.5);
  const hx = a.x + (b.x - a.x) * hk;
  const hy = a.y + (b.y - a.y) * hk;
  const tx = a.x + (b.x - a.x) * tk;
  const ty = a.y + (b.y - a.y) * tk;
  if ((p.quality ?? 2) === 2) line(ctx, tx, ty, hx, hy, 7 * p.width, p.color(0.12 * alpha));
  line(ctx, tx, ty, hx, hy, 3.5 * p.width, p.color(0.26 * alpha));
  const g = ctx.createLinearGradient(tx, ty, hx, hy);
  g.addColorStop(0, p.color(p.constant ? 0.5 * alpha : 0));
  g.addColorStop(0.7, p.color(0.9 * alpha));
  g.addColorStop(1, WHITE(alpha));
  line(ctx, tx, ty, hx, hy, 1.6 * p.width, g);
  if (!p.constant && hk < 1) {
    dot(ctx, hx, hy, 6 * p.width, p.color(0.3 * alpha));
    dot(ctx, hx, hy, 2.2 * p.width, WHITE(alpha));
  }
}
function drawEnergy(ctx, a, b, len2, p) {
  const q = p.quality ?? 2;
  const ux = (b.x - a.x) / len2;
  const uy = (b.y - a.y) / len2;
  const amp = 3.6 * p.width;
  const steps = Math.min(q === 2 ? 36 : q === 1 ? 24 : 14, Math.max(8, Math.round(len2 * p.head / 9)));
  const wave2 = (s, shift) => amp * Math.sin(Math.PI * Math.min(1, s)) * Math.sin(s * len2 / 9 - p.t * 7 + p.seed + shift);
  const strand = (shift, width, style) => {
    ctx.strokeStyle = style;
    ctx.lineWidth = width;
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const s = i / steps * p.head;
      const off = wave2(s, shift);
      const x = a.x + ux * s * len2 - uy * off;
      const y = a.y + uy * s * len2 + ux * off;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  };
  strand(0, (q === 2 ? 6 : 4) * p.width, p.color(0.16 * p.alpha));
  strand(0, 1.6 * p.width, p.color(0.95 * p.alpha));
  if (q > 0) strand(Math.PI, 1.1 * p.width, p.color(0.6 * p.alpha));
  const blobs = q === 0 ? 1 : 3;
  for (let j = 0; j < blobs; j++) {
    const s = (p.t * 0.7 + j / 3 + p.seed * 0.171) % 1;
    if (s > p.head) continue;
    const off = wave2(s, 0);
    const x = a.x + ux * s * len2 - uy * off;
    const y = a.y + uy * s * len2 + ux * off;
    dot(ctx, x, y, 5 * p.width, p.color(0.3 * p.alpha));
    dot(ctx, x, y, 2 * p.width, WHITE(0.9 * p.alpha));
  }
}
function drawLightning(ctx, a, b, len2, p) {
  const q = p.quality ?? 2;
  const r = rng(Math.floor(p.t * 18) * 9973 + p.seed * 7919);
  const ex = a.x + (b.x - a.x) * p.head;
  const ey = a.y + (b.y - a.y) * p.head;
  const segLen = Math.hypot(ex - a.x, ey - a.y);
  if (segLen < 2) return;
  const ux = (ex - a.x) / segLen;
  const uy = (ey - a.y) / segLen;
  const n = Math.min(q === 2 ? 18 : q === 1 ? 12 : 7, Math.max(4, Math.round(segLen / 14)));
  const jitter = Math.min(14, len2 * 0.08) * (0.7 + 0.3 * p.width);
  const xs = new Array(n + 1);
  const ys = new Array(n + 1);
  for (let i = 0; i <= n; i++) {
    const s = i / n;
    const off = i === 0 || i === n ? 0 : (r() * 2 - 1) * jitter * Math.sin(Math.PI * s);
    xs[i] = a.x + ux * s * segLen - uy * off;
    ys[i] = a.y + uy * s * segLen + ux * off;
  }
  const alpha = p.alpha * (0.55 + r() * 0.45);
  const path = (px, py, width, style) => {
    ctx.strokeStyle = style;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(px[0], py[0]);
    for (let i = 1; i < px.length; i++) ctx.lineTo(px[i], py[i]);
    ctx.stroke();
  };
  if (q === 2) path(xs, ys, 6 * p.width, p.color(0.16 * alpha));
  path(xs, ys, 2.6 * p.width, p.color(0.45 * alpha));
  path(xs, ys, 1.1 * p.width, WHITE(0.95 * alpha));
  if (q === 0) return;
  const chance = q === 2 ? 0.2 : 0.1;
  for (let i = 1; i < n; i++) {
    if (r() > chance) continue;
    const dir = Math.atan2(uy, ux) + (r() < 0.5 ? -1 : 1) * (0.4 + r() * 0.6);
    const bx = [xs[i]];
    const by = [ys[i]];
    const parts = 2 + Math.floor(r() * 2);
    for (let k = 0; k < parts; k++) {
      const l = 6 + r() * 10;
      const d = dir + (r() * 2 - 1) * 0.5;
      bx.push(bx[bx.length - 1] + Math.cos(d) * l);
      by.push(by[by.length - 1] + Math.sin(d) * l);
    }
    path(bx, by, 2.4 * p.width, p.color(0.3 * alpha));
    path(bx, by, 0.8 * p.width, WHITE(0.8 * alpha));
  }
}

// src/graph-fx.ts
function hashUnit(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967296;
}
var MOD_RAYS = 120;
var TRAVEL = 1.5;
var LINGER = 0.8;
var RING = 2.4;
var MAX_RAYS = [60, 180, 400];
var MAX_FLOW = [250, 700, 1500];
var DPR_CAP = import_obsidian17.Platform.isMobile ? 1 : 1.5;
var SPREAD = 0.85;
function parseHex(hex2) {
  const h = hex2.replace("#", "");
  const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h.slice(0, 6);
  const n = parseInt(full, 16);
  if (Number.isNaN(n)) return [229, 165, 10];
  return [n >> 16 & 255, n >> 8 & 255, n & 255];
}
var easeInOut = (k) => k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
var smooth = (k) => k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k);
var GraphFx = class {
  constructor(plugin) {
    this.plugin = plugin;
    this.layers = /* @__PURE__ */ new Map();
    this.raf = null;
    this.t0 = performance.now();
    this.bursts = [];
    // Adaptive quality
    // Phones start at medium detail; desktops at high. Adjusted every 1.5 s.
    this.quality = import_obsidian17.Platform.isMobile ? 1 : 2;
    this.costEma = 0;
    this.lastQualityChange = 0;
    // FPS meter
    this.lastFrame = 0;
    this.fpsEma = 60;
    // Diagnostics
    this.lastMapping = "";
    this.lastSkip = "";
    this.framesDrawn = 0;
    // Colour caches
    this.colorKey = "";
    this.colorFn = () => "";
    this.flowStyle = "";
    this.glowSprite = null;
    this.loop = (now) => {
      this.raf = window.requestAnimationFrame(this.loop);
      if (this.lastFrame) {
        const dt = now - this.lastFrame;
        if (dt > 0 && dt < 1e3) this.fpsEma = this.fpsEma * 0.92 + 1e3 / dt * 0.08;
      }
      this.lastFrame = now;
      if (document.hidden) return;
      if (this.bursts.length) this.bursts = this.bursts.filter((b) => now - b.start < 2600);
      const start = performance.now();
      for (const [r, layer] of this.layers) {
        try {
          this.draw(r, layer, now);
        } catch (e) {
          console.warn("ObsOrg: graph effects failed, turning them off for this view", e);
          layer.canvas.remove();
          this.layers.delete(r);
        }
      }
      this.adapt(performance.now() - start, now);
    };
    // ------------------------------------------------------------- nebula
    this.fog = null;
    this.fogCtx = null;
    this.puff = null;
    /** Smoothed label anchors (graph units) and first appearance, per module. */
    this.nebula = /* @__PURE__ */ new Map();
    /** Module labels wait for the end of the frame, so rays never cross them. */
    this.pendingLabels = [];
  }
  get app() {
    return this.plugin.app;
  }
  /** Pulses, rays, flow and glow (animations). */
  get effectsOn() {
    const s = this.plugin.settings;
    const anything = s.fxRing || s.fxWave || s.fxGlow || s.linkFlow !== "off" || s.fxShowFps;
    return s.fxEnabled && s.animations && !this.plugin.motionReduced() && anything;
  }
  /** Module barriers are structure, not decoration: shown even with animations off. */
  get modulesOn() {
    const s = this.plugin.settings;
    return s.modulesEnabled && s.modules.length > 0;
  }
  get active() {
    return this.effectsOn || this.modulesOn;
  }
  start() {
    this.plugin.registerEvent(this.app.workspace.on("layout-change", () => this.sync()));
    this.plugin.register(() => this.stop());
    this.sync();
  }
  stop() {
    if (this.raf !== null) window.cancelAnimationFrame(this.raf);
    this.raf = null;
    for (const l of this.layers.values()) l.canvas.remove();
    this.layers.clear();
  }
  /** Attaches/detaches overlay canvases to open graph views. */
  sync() {
    const alive = /* @__PURE__ */ new Set();
    if (this.active) {
      const leaves = [
        ...this.app.workspace.getLeavesOfType("graph"),
        ...this.app.workspace.getLeavesOfType("localgraph")
      ];
      for (const leaf of leaves) {
        const r = leaf.view.renderer;
        const host = r?.containerEl;
        if (!r || !host) continue;
        alive.add(r);
        if (!this.layers.has(r)) {
          if (getComputedStyle(host).position === "static") host.style.position = "relative";
          const canvas = host.createEl("canvas", { cls: "fh-graph-fx" });
          const ctx = canvas.getContext("2d");
          if (!ctx) {
            canvas.remove();
            continue;
          }
          this.layers.set(r, { canvas, ctx, lists: null, mods: null, modState: /* @__PURE__ */ new Map(), frame: 0, dirty: false });
        }
      }
    }
    for (const [r, l] of [...this.layers]) {
      if (alive.has(r)) continue;
      l.canvas.remove();
      this.layers.delete(r);
    }
    this.colorKey = "";
    for (const l of this.layers.values()) {
      l.lists = null;
      l.mods = null;
    }
    if (this.layers.size && this.raf === null) this.raf = window.requestAnimationFrame(this.loop);
    if (!this.layers.size && this.raf !== null) {
      window.cancelAnimationFrame(this.raf);
      this.raf = null;
    }
  }
  /** Human-readable report: what is on, what was found, why nothing may be drawn. */
  diagnose() {
    const s = this.plugin.settings;
    const os = !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const kinds = [s.fxRing && "\u043A\u043E\u043B\u044C\u0446\u043E", s.fxWave && `\u043B\u0443\u0447\u0438 (${s.rayStyle})`, s.fxGlow && "\u0441\u0432\u0435\u0447\u0435\u043D\u0438\u0435", s.linkFlow !== "off" && `\u043F\u043E\u0442\u043E\u043A (${s.linkFlow === "all" ? "\u0432\u0441\u0435 \u0441\u0432\u044F\u0437\u0438" : "\u043E\u0442 \u0433\u043B\u0430\u0432\u043D\u044B\u0445"})`].filter(Boolean);
    const leaves = [...this.app.workspace.getLeavesOfType("graph"), ...this.app.workspace.getLeavesOfType("localgraph")];
    const renderers = leaves.map((l) => l.view.renderer).filter((r2) => !!r2);
    const hubs = this.plugin.graphTree.hubDepths();
    const r = renderers[0];
    const nodes = r?.nodes ?? [];
    const hubCount = nodes.filter((n) => hubs.has(n.id)).length;
    const out = [
      "ObsOrg \u2014 \u044D\u0444\u0444\u0435\u043A\u0442\u044B \u0433\u0440\u0430\u0444\u0430:",
      `\u2022 \u042D\u0444\u0444\u0435\u043A\u0442\u044B: ${s.fxEnabled ? "\u0432\u043A\u043B" : "\u0412\u042B\u041A\u041B \u2014 \u041D\u0430\u0441\u0442\u0440\u043E\u0439\u043A\u0438 \u2192 \u0413\u0440\u0430\u0444: \u044D\u0444\u0444\u0435\u043A\u0442\u044B"}`,
      `\u2022 \u0410\u043D\u0438\u043C\u0430\u0446\u0438\u0438 \u043F\u043B\u0430\u0433\u0438\u043D\u0430: ${s.animations ? "\u0432\u043A\u043B" : "\u0412\u042B\u041A\u041B \u2014 \u041D\u0430\u0441\u0442\u0440\u043E\u0439\u043A\u0438 \u2192 \u0421\u0447\u0451\u0442\u0447\u0438\u043A \u0441\u043B\u043E\u0432 \u0438 \u043A\u0430\u043B\u0435\u043D\u0434\u0430\u0440\u044C \u2192 \u0410\u043D\u0438\u043C\u0430\u0446\u0438\u0438"}`,
      `\u2022 \u0421\u0438\u0441\u0442\u0435\u043C\u043D\u043E\u0435 \xAB\u0443\u043C\u0435\u043D\u044C\u0448\u0438\u0442\u044C \u0434\u0432\u0438\u0436\u0435\u043D\u0438\u0435\xBB: ${os ? s.respectReducedMotion ? "\u0432\u043A\u043B\u044E\u0447\u0435\u043D\u043E \u0438 \u0443\u0447\u0438\u0442\u044B\u0432\u0430\u0435\u0442\u0441\u044F \u2192 \u044D\u0444\u0444\u0435\u043A\u0442\u044B \u0432\u044B\u043A\u043B\u044E\u0447\u0435\u043D\u044B" : "\u0432\u043A\u043B\u044E\u0447\u0435\u043D\u043E, \u043D\u043E \u0438\u0433\u043D\u043E\u0440\u0438\u0440\u0443\u0435\u0442\u0441\u044F" : "\u043D\u0435\u0442"}`,
      `\u2022 \u0412\u0438\u0434\u044B: ${kinds.length ? kinds.join(", ") : "\u0432\u0441\u0435 \u0432\u044B\u043A\u043B\u044E\u0447\u0435\u043D\u044B"}`,
      `\u2022 \u041E\u0442\u043A\u0440\u044B\u0442\u043E \u0433\u0440\u0430\u0444\u043E\u0432: ${leaves.length}, \u0441 \u0434\u043E\u0441\u0442\u0443\u043F\u043E\u043C \u043A \u0434\u0432\u0438\u0436\u043A\u0443: ${renderers.length}, \u0441\u043B\u043E\u0451\u0432 \u044D\u0444\u0444\u0435\u043A\u0442\u043E\u0432: ${this.layers.size}`,
      `\u2022 \u0423\u0437\u043B\u043E\u0432 \u0432 \u0433\u0440\u0430\u0444\u0435: ${nodes.length}, \u0433\u043B\u0430\u0432\u043D\u044B\u0445 \u0444\u0430\u0439\u043B\u043E\u0432 \u0441\u0440\u0435\u0434\u0438 \u043D\u0438\u0445: ${hubCount}` + (nodes.length && !hubCount ? " \u2014 \u043A\u043E\u043B\u044C\u0446\u0430 \u0438 \u043B\u0443\u0447\u0438 \u0438\u0434\u0443\u0442 \u043E\u0442 \u0433\u043B\u0430\u0432\u043D\u044B\u0445 \u0444\u0430\u0439\u043B\u043E\u0432; \u0441\u043E\u0437\u0434\u0430\u0439\u0442\u0435 \u0438\u0445 \u0438\u043B\u0438 \u0432\u043A\u043B\u044E\u0447\u0438\u0442\u0435 \xAB\u0410\u043D\u0438\u043C\u0430\u0446\u0438\u044F \u0441\u0432\u044F\u0437\u0435\u0439: \u0412\u0441\u0435 \u0441\u0432\u044F\u0437\u0438\xBB" : ""),
      `\u2022 \u041F\u0440\u0438\u0432\u044F\u0437\u043A\u0430 \u043A\u043E\u043E\u0440\u0434\u0438\u043D\u0430\u0442: ${this.lastMapping || "\u0435\u0449\u0451 \u043D\u0435 \u0431\u044B\u043B\u043E \u043A\u0430\u0434\u0440\u043E\u0432"}`,
      `\u2022 \u041D\u0430\u0440\u0438\u0441\u043E\u0432\u0430\u043D\u043E \u043A\u0430\u0434\u0440\u043E\u0432: ${this.framesDrawn}, \u043A\u0430\u0434\u0440 ${this.costEma.toFixed(1)} \u043C\u0441, ${Math.round(this.fpsEma)} FPS, \u043A\u0430\u0447\u0435\u0441\u0442\u0432\u043E ${["\u043D\u0438\u0437\u043A\u043E\u0435", "\u0441\u0440\u0435\u0434\u043D\u0435\u0435", "\u0432\u044B\u0441\u043E\u043A\u043E\u0435"][this.quality]}`
    ];
    if (this.lastSkip) out.push(`\u2022 \u041F\u043E\u0441\u043B\u0435\u0434\u043D\u0438\u0439 \u043A\u0430\u0434\u0440 \u043F\u0440\u043E\u043F\u0443\u0449\u0435\u043D: ${this.lastSkip}`);
    if (!leaves.length) out.push("\u041E\u0442\u043A\u0440\u043E\u0439\u0442\u0435 \u0433\u0440\u0430\u0444 \u0438 \u0437\u0430\u043F\u0443\u0441\u0442\u0438\u0442\u0435 \u043F\u0440\u043E\u0432\u0435\u0440\u043A\u0443 \u0435\u0449\u0451 \u0440\u0430\u0437.");
    else if (!renderers.length) out.push("\u041D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u043F\u043E\u043B\u0443\u0447\u0438\u0442\u044C \u0434\u043E\u0441\u0442\u0443\u043F \u043A \u0434\u0432\u0438\u0436\u043A\u0443 \u0433\u0440\u0430\u0444\u0430 \u2014 \u0432\u043E\u0437\u043C\u043E\u0436\u043D\u043E, \u0438\u0437\u043C\u0435\u043D\u0438\u043B\u0441\u044F Obsidian. \u041D\u0430\u043F\u0438\u0448\u0438\u0442\u0435 \u0432\u0435\u0440\u0441\u0438\u044E Obsidian.");
    return out;
  }
  /** Big celebratory pulse on one node (e.g. a branch levelled up). */
  burst(id) {
    this.bursts.push({ id, start: performance.now() });
  }
  /**
   * Lowers detail when frames get expensive or the frame rate drops below
   * ~50 fps (the GPU can be the bottleneck even when our code is fast),
   * raises it again when there's clear headroom.
   */
  adapt(cost, now) {
    this.costEma = this.costEma * 0.9 + cost * 0.1;
    if (now - this.lastQualityChange < 5e3) return;
    if ((this.costEma > 6 || this.fpsEma < 50) && this.quality > 0) {
      this.quality = this.quality - 1;
      this.lastQualityChange = now;
    } else if (this.costEma < 2 && this.fpsEma > 57 && this.quality < 2) {
      this.quality = this.quality + 1;
      this.lastQualityChange = now;
    }
  }
  colors() {
    const s = this.plugin.settings;
    const key2 = `${s.fxColor}|${s.linkFlowColor}`;
    if (key2 !== this.colorKey) {
      this.colorKey = key2;
      const [r, g, b] = parseHex(s.fxColor);
      this.colorFn = (a) => `rgba(${r},${g},${b},${a < 0 ? 0 : a > 1 ? 1 : a.toFixed(3)})`;
      const [fr, fg, fb] = parseHex(s.linkFlowColor);
      this.flowStyle = `rgba(${fr},${fg},${fb},0.7)`;
      const sprite = document.createElement("canvas");
      sprite.width = sprite.height = 64;
      const sc = sprite.getContext("2d");
      if (sc) {
        const grad = sc.createRadialGradient(32, 32, 0, 32, 32, 32);
        grad.addColorStop(0, `rgba(${r},${g},${b},1)`);
        grad.addColorStop(0.4, `rgba(${r},${g},${b},0.45)`);
        grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
        sc.fillStyle = grad;
        sc.fillRect(0, 0, 64, 64);
      }
      this.glowSprite = sprite;
    }
    return this.colorFn;
  }
  lists(layer, r) {
    const hubs = this.plugin.graphTree.hubDepths();
    const nodes = r.nodes;
    const links = r.links;
    const l = layer.lists;
    if (l && l.nodesRef === nodes && l.linksRef === links && l.nodeCount === (nodes?.length ?? 0) && l.linkCount === (links?.length ?? 0) && l.hubsRef === hubs) {
      return l;
    }
    const byId = /* @__PURE__ */ new Map();
    const hubNodes = [];
    const hubDepth = [];
    for (const n of nodes ?? []) {
      byId.set(n.id, n);
      const d = hubs.get(n.id);
      if (d !== void 0) {
        hubNodes.push(n);
        hubDepth.push(d);
      }
    }
    const hubLinks = [];
    const hubLinkDepth = [];
    const hubLinkOffset = [];
    for (const link of links ?? []) {
      const d = hubs.get(link.source.id);
      if (d !== void 0) {
        hubLinks.push(link);
        hubLinkDepth.push(d);
        hubLinkOffset.push(hashUnit(link.source.id));
      }
    }
    const hubOffset = hubNodes.map((n) => hashUnit(n.id));
    layer.lists = {
      nodesRef: nodes,
      linksRef: links,
      nodeCount: nodes?.length ?? 0,
      linkCount: links?.length ?? 0,
      hubsRef: hubs,
      hubNodes,
      hubDepth,
      hubLinks,
      hubLinkDepth,
      hubOffset,
      hubLinkOffset,
      byId
    };
    return layer.lists;
  }
  rgbaFn(hex2) {
    const h = hex2.replace("#", "");
    const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h.slice(0, 6);
    const n = parseInt(full, 16);
    const [r, g, b] = Number.isNaN(n) ? [57, 135, 229] : [n >> 16 & 255, n >> 8 & 255, n & 255];
    return (a) => `rgba(${r},${g},${b},${a < 0 ? 0 : a > 1 ? 1 : a.toFixed(3)})`;
  }
  /** Module members present in this graph (rebuilt when graph data or modules change). */
  modEntries(layer, lists) {
    const modules = this.plugin.modules;
    const defs = this.plugin.settings.modules;
    const key2 = defs.map((d) => `${d.id}|${d.color}|${d.line}|${d.kind}|${d.value}|${d.parent ?? ""}`).join(";");
    const c = layer.mods;
    if (c && c.version === modules.version && c.defsRef === defs && c.defsKey === key2 && c.listsRef === lists) return c;
    const entries = [];
    for (const def of defs) {
      const set = modules.allMembers(def.id);
      if (!set.size) continue;
      const nodes = [];
      for (const [id, n] of lists.byId) if (set.has(id)) nodes.push(n);
      if (!nodes.length) continue;
      entries.push({ def, parent: modules.parentOf(def.id)?.id, depth: modules.depth(def.id), nodes, colorFn: this.rgbaFn(def.color) });
    }
    entries.sort((a, b) => a.depth - b.depth);
    const alive = new Set(entries.map((e) => e.def.id));
    for (const id of [...layer.modState.keys()]) if (!alive.has(id)) layer.modState.delete(id);
    layer.mods = { version: modules.version, defsRef: defs, defsKey: key2, listsRef: lists, entries };
    return layer.mods;
  }
  puffSprite() {
    if (this.puff) return this.puff;
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const g = c.getContext("2d");
    if (g) {
      const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      grad.addColorStop(0, "rgba(255,255,255,1)");
      grad.addColorStop(0.45, "rgba(255,255,255,0.75)");
      grad.addColorStop(0.75, "rgba(255,255,255,0.25)");
      grad.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = grad;
      g.fillRect(0, 0, 64, 64);
    }
    this.puff = c;
    return c;
  }
  /**
   * Modules as nebulae: every note of a module breathes out a soft puff of
   * the module's colour; puffs merge into one cloud that follows the notes
   * exactly, frame by frame (no barrier chasing them, nothing holding them).
   * A parent module is a wide faint haze, its sub-modules denser cores.
   */
  flushLabels(ctx) {
    if (!this.pendingLabels.length) return;
    ctx.save();
    ctx.globalCompositeOperation = "source-over";
    for (const draw of this.pendingLabels) draw();
    ctx.restore();
    this.pendingLabels = [];
  }
  drawNebula(ctx, layer, mods, v) {
    const s = this.plugin.settings;
    const { S, ox, oy, w, h, t, now } = v;
    const F = 0.25;
    const fw = Math.max(1, Math.ceil(w * F));
    const fh = Math.max(1, Math.ceil(h * F));
    if (!this.fog) {
      this.fog = document.createElement("canvas");
      this.fogCtx = this.fog.getContext("2d");
    }
    const fog = this.fog;
    const fc = this.fogCtx;
    if (!fc) return;
    if (fog.width !== fw || fog.height !== fh) {
      fog.width = fw;
      fog.height = fh;
    }
    const puff = this.puffSprite();
    const unit = this.plugin.modules.unit * s.moduleSize;
    const animate = s.animations && s.moduleAnimate;
    const hasKids = new Set(mods.entries.map((e) => e.parent).filter((x) => !!x));
    const labels = [];
    const alive = /* @__PURE__ */ new Set();
    const dark = document.body.classList.contains("theme-dark");
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    mods.entries.forEach((e, idx) => {
      alive.add(e.def.id);
      const parent = hasKids.has(e.def.id);
      const world = unit * (parent ? 0.95 : 0.6) * Math.pow(0.85, e.depth);
      const rS = Math.min(parent ? 420 : 260, Math.max(parent ? 34 : 22, world * S));
      const r = rS * F;
      fc.globalCompositeOperation = "source-over";
      fc.clearRect(0, 0, fw, fh);
      fc.globalAlpha = parent ? 0.35 : 0.5;
      let sx = 0;
      let sy = 0;
      let top = Infinity;
      let count = 0;
      for (const n of e.nodes) {
        if (!Number.isFinite(n.x) || !Number.isFinite(n.y)) continue;
        sx += n.x;
        sy += n.y;
        if (n.y < top) top = n.y;
        count++;
        const x = (n.x * S + ox) * F;
        const y = (n.y * S + oy) * F;
        if (x < -r || y < -r || x > fw + r || y > fh + r) continue;
        fc.drawImage(puff, x - r, y - r, r * 2, r * 2);
      }
      if (!count) return;
      fc.globalAlpha = 1;
      fc.globalCompositeOperation = "source-in";
      fc.fillStyle = e.colorFn(1);
      fc.fillRect(0, 0, fw, fh);
      fc.globalCompositeOperation = "source-over";
      const cx = sx / count;
      let st = this.nebula.get(e.def.id);
      if (!st) {
        st = { x: cx, y: top, born: now, last: now };
        this.nebula.set(e.def.id, st);
      } else {
        const k = 1 - Math.exp(-Math.min(100, now - st.last) / 260);
        st.x += (cx - st.x) * k;
        st.y += (top - st.y) * k;
        st.last = now;
      }
      const fade = s.animations ? smooth((now - st.born) / 900) : 1;
      const breathe = animate ? 0.93 + 0.07 * Math.sin(t * 0.45 + idx * 1.7) : 1;
      ctx.globalCompositeOperation = dark ? "screen" : "multiply";
      ctx.globalAlpha = fade * breathe * (parent ? 0.2 : e.depth ? 0.3 : 0.26) * (s.moduleFill ? 1 : 0.6) * (dark ? 1.5 : 1);
      ctx.drawImage(fog, 0, 0, fw, fh, 0, 0, fw / F, fh / F);
      ctx.globalCompositeOperation = "source-over";
      if (s.moduleLabels && fade > 0.05) {
        const colorFn = e.colorFn;
        const name = e.def.name;
        const size = e.nodes.length;
        const px0 = st.x * S + ox;
        const py0 = st.y * S + oy;
        this.pendingLabels.push(() => {
          const label = `${name} \xB7 ${size}`;
          ctx.globalAlpha = fade;
          ctx.font = `600 ${parent ? 12.5 : 11}px var(--font-interface, sans-serif)`;
          const tw = ctx.measureText(label).width;
          const lx = Math.min(Math.max(px0 - tw / 2, 4), w - tw - 4);
          let ly = Math.max(py0 - rS * 0.55, 16);
          if (ly > h + 20 || px0 < -200 || px0 > w + 200) return;
          const hit = (y) => labels.some((b) => lx - 6 < b.x + b.w && lx + tw + 6 > b.x && y - 13 < b.y + b.h && y + 5 > b.y);
          for (let k = 0; k < 8 && hit(ly); k++) ly += 18;
          labels.push({ x: lx - 6, y: ly - 13, w: tw + 12, h: 18 });
          ctx.fillStyle = "rgba(0,0,0,0.45)";
          const px = lx - 14;
          const pw = tw + 22;
          ctx.beginPath();
          const rr = 9;
          ctx.moveTo(px + rr, ly - 13);
          ctx.arcTo(px + pw, ly - 13, px + pw, ly + 5, rr);
          ctx.arcTo(px + pw, ly + 5, px, ly + 5, rr);
          ctx.arcTo(px, ly + 5, px, ly - 13, rr);
          ctx.arcTo(px, ly - 13, px + pw, ly - 13, rr);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = colorFn(1);
          ctx.beginPath();
          ctx.arc(lx - 6, ly - 4, 3, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = colorFn(0.95);
          ctx.fillText(label, lx, ly);
        });
      }
    });
    ctx.restore();
    for (const id of [...this.nebula.keys()]) if (!alive.has(id)) this.nebula.delete(id);
    void layer;
  }
  /** Moves the barrier's radii towards the current outline of its notes. */
  stepModule(layer, e, now, kids = []) {
    const s = this.plugin.settings;
    let st = layer.modState.get(e.def.id);
    const recompute = !st || e.nodes.length <= 400 || layer.frame % 3 === 0;
    if (recompute) {
      let pts = e.nodes.map((n) => ({ x: n.x, y: n.y })).filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y));
      const pad3 = this.plugin.modules.unit * 0.6 * s.moduleSize * (e.depth ? 0.5 : 1);
      const modules = this.plugin.modules;
      const placed = s.moduleSeparate ? modules.centers.get(e.def.id) : void 0;
      let cx = 0;
      let cy = 0;
      let R = 0;
      const aroundNotes = () => {
        const anchor = this.plugin.graphTree.anchorPosition(e.def.id);
        cx = anchor?.x ?? [...pts.map((p) => p.x)].sort((a, b) => a - b)[pts.length >> 1] ?? 0;
        cy = anchor?.y ?? [...pts.map((p) => p.y)].sort((a, b) => a - b)[pts.length >> 1] ?? 0;
        const dists = pts.map((p) => Math.hypot(p.x - cx, p.y - cy));
        R = modules.barrierRadius(pts.length, dists);
        void dists;
      };
      const bubble = this.plugin.graphTree.bubbleOf(e.def.id);
      if (bubble) {
        const pts2 = circlePoints({ x: bubble.x, y: bubble.y }, bubble.R, 48);
        const target = polarRadii(pts2, { x: bubble.x, y: bubble.y }, MOD_RAYS);
        if (!st) {
          st = { cx: bubble.x, cy: bubble.y, radii: target, born: now, last: now };
          layer.modState.set(e.def.id, st);
        } else {
          st.cx = bubble.x;
          st.cy = bubble.y;
          st.radii = target;
        }
        st.last = now;
        return st;
      }
      if (placed?.hold) {
        cx = placed.x;
        cy = placed.y;
        R = placed.hold;
        const inPlace = pts.filter((p) => Math.hypot(p.x - cx, p.y - cy) <= R).length;
        if (pts.length && inPlace < Math.max(1, Math.ceil(pts.length * 0.3))) aroundNotes();
      } else {
        aroundNotes();
      }
      for (const k of kids) {
        const kr = Math.max(...k.radii) + pad3 * 0.3;
        R = Math.max(R, Math.hypot(k.cx - cx, k.cy - cy) + kr);
        pts.push(...circlePoints({ x: k.cx, y: k.cy }, kr, 12));
      }
      const core = pts.filter((p) => Math.hypot(p.x - cx, p.y - cy) <= R);
      pts = core.length ? core : [{ x: cx, y: cy }];
      let outline = moduleOutline(pts, s.moduleShape, pad3, R * 0.45);
      const maxR = R + pad3;
      outline = outline.map((p) => {
        const dx = p.x - cx;
        const dy = p.y - cy;
        const d = Math.hypot(dx, dy);
        return d > maxR ? { x: cx + dx / d * maxR, y: cy + dy / d * maxR } : p;
      });
      if (outline.length >= 3) {
        const c = centroid(outline);
        const target = polarRadii(outline, c, MOD_RAYS);
        if (!st) {
          st = { cx: c.x, cy: c.y, radii: target, born: now, last: now };
          layer.modState.set(e.def.id, st);
        } else {
          const k = 1 - Math.exp(-Math.min(100, now - st.last) / 450);
          st.cx += (c.x - st.cx) * k;
          st.cy += (c.y - st.cy) * k;
          for (let i = 0; i < MOD_RAYS; i++) st.radii[i] += (target[i] - st.radii[i]) * k;
        }
      }
    }
    if (st) st.last = now;
    return st;
  }
  /**
   * World → screen mapping for this frame: screen = world · S + offset.
   * Calibrated from the node sprites' world transforms (read-only, no PIXI
   * calls), checked against a second node; falls back to pan/scale.
   */
  mapping(r, nodes, ratio) {
    const ht = r.hanger?.worldTransform;
    if (ht && Number.isFinite(ht.a) && ht.a > 0 && Number.isFinite(ht.tx) && Number.isFinite(ht.ty)) {
      this.lastMapping = "\u043F\u043E \u043A\u043E\u043D\u0442\u0435\u0439\u043D\u0435\u0440\u0443 \u0433\u0440\u0430\u0444\u0430";
      return { S: ht.a * ratio, ox: ht.tx * ratio, oy: ht.ty * ratio };
    }
    let S = r.scale ?? 1;
    let ox = r.panX ?? 0;
    let oy = r.panY ?? 0;
    const samples = [];
    for (let i = 0; i < nodes.length && samples.length < 4; i++) {
      const n = nodes[i];
      const wt = n.circle?.worldTransform;
      if (n.rendered !== false && wt && Number.isFinite(wt.tx) && Number.isFinite(wt.ty)) samples.push(n);
    }
    if (samples.length) {
      const a = samples[0];
      const wa = a.circle.worldTransform;
      let cS = S;
      const b = samples.find((n) => Math.abs(n.x - a.x) > 1);
      if (b) {
        const s2 = (b.circle.worldTransform.tx - wa.tx) / (b.x - a.x);
        if (Number.isFinite(s2) && s2 > 0) cS = s2;
      }
      const cx = wa.tx - a.x * cS;
      const cy = wa.ty - a.y * cS;
      const ok = samples.every((n) => {
        const wt = n.circle.worldTransform;
        return Math.abs(n.x * cS + cx - wt.tx) < 2 && Math.abs(n.y * cS + cy - wt.ty) < 2;
      });
      if (ok) {
        S = cS;
        ox = cx;
        oy = cy;
        this.lastMapping = "\u043F\u043E \u0443\u0437\u043B\u0430\u043C \u0433\u0440\u0430\u0444\u0430";
      } else {
        this.lastMapping = "\u043F\u043E pan/scale (\u0443\u0437\u043B\u044B \u043D\u0435 \u0441\u043E\u0448\u043B\u0438\u0441\u044C)";
      }
    } else {
      this.lastMapping = "\u043F\u043E pan/scale (\u043D\u0435\u0442 \u0434\u0430\u043D\u043D\u044B\u0445 \u0443\u0437\u043B\u043E\u0432)";
    }
    return { S: S * ratio, ox: ox * ratio, oy: oy * ratio };
  }
  draw(r, layer, now) {
    const { canvas, ctx } = layer;
    const host = r.containerEl;
    const w = host.clientWidth;
    const h = host.clientHeight;
    if (!w || !h || host.getClientRects().length === 0) {
      this.lastSkip = !w || !h ? "\u0443 \u0433\u0440\u0430\u0444\u0430 \u043D\u0443\u043B\u0435\u0432\u043E\u0439 \u0440\u0430\u0437\u043C\u0435\u0440" : "\u0432\u043A\u043B\u0430\u0434\u043A\u0430 \u0433\u0440\u0430\u0444\u0430 \u0441\u043A\u0440\u044B\u0442\u0430";
      return;
    }
    const s = this.plugin.settings;
    const t = (now - this.t0) / 1e3;
    const interval = Math.max(1, s.fxInterval);
    const phase = t % interval;
    const nodes = r.nodes ?? [];
    const lists = this.lists(layer, r);
    const q = this.quality;
    const fxOn = this.effectsOn;
    const modsOn = this.modulesOn;
    const busy = modsOn || fxOn && (s.fxGlow || s.fxShowFps || s.linkFlow !== "off" || s.fxWave && s.rayMode === "constant" || this.bursts.length > 0 || (s.fxRing || s.fxWave) && lists.hubNodes.length > 0);
    if (!busy) {
      if (layer.dirty) {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        layer.dirty = false;
      }
      return;
    }
    const dpr = Math.min(window.devicePixelRatio || 1, DPR_CAP);
    const cw = Math.round(w * dpr);
    const ch = Math.round(h * dpr);
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    layer.dirty = true;
    if (!nodes.length) {
      this.lastSkip = "\u0432 \u0433\u0440\u0430\u0444\u0435 \u043D\u0435\u0442 \u0443\u0437\u043B\u043E\u0432";
      return;
    }
    this.lastSkip = "";
    this.framesDrawn++;
    const color = this.colors();
    const ratio = w / (r.px?.screen?.width || w);
    const { S, ox, oy } = this.mapping(r, nodes, ratio);
    const X = (n) => n.x * S + ox;
    const Y = (n) => n.y * S + oy;
    const radius = (n) => Math.max(3, (n.getSize?.() ?? 6) * S);
    const PAD = 120;
    const visible = (x, y) => x > -PAD && y > -PAD && x < w + PAD && y < h + PAD;
    const segVisible = (ax, ay, bx, by) => !(ax < -PAD && bx < -PAD || ay < -PAD && by < -PAD || ax > w + PAD && bx > w + PAD || ay > h + PAD && by > h + PAD);
    const emitAt = (depth, off) => off * interval * SPREAD + (depth - 1) * (s.fxWave ? TRAVEL * 0.6 : 0);
    const ageOf = (depth, off) => {
      let a = phase - emitAt(depth, off);
      while (a < 0) a += interval;
      return a % interval;
    };
    if (modsOn && s.moduleLook !== "outline") {
      layer.frame++;
      this.drawNebula(ctx, layer, this.modEntries(layer, lists), { S, ox, oy, w, h, t, now });
    } else if (modsOn) {
      layer.frame++;
      const mods = this.modEntries(layer, lists);
      const animate = s.moduleAnimate && s.animations;
      const intro = s.animations ? s.moduleIntro : "none";
      const labelBoxes = [];
      const states = new Array(mods.entries.length);
      for (let i = mods.entries.length - 1; i >= 0; i--) {
        const e = mods.entries[i];
        const kids = [];
        for (let j = i + 1; j < mods.entries.length; j++) if (mods.entries[j].parent === e.def.id && states[j]) kids.push(states[j]);
        states[i] = this.stepModule(layer, e, now, kids);
      }
      const maxRad = states.map((st) => st ? Math.max(...st.radii) : 0);
      const slime = s.moduleSeparate && !this.plugin.graphTree.bubblesOn();
      const gapWorld = 3 / Math.max(S, 1e-6);
      mods.entries.forEach((e, idx) => {
        const st = states[idx];
        if (!st) return;
        const neighbours = slime ? states.flatMap((o, j) => o && j !== idx && mods.entries[j].parent === e.parent ? [{ x: o.cx, y: o.cy, R: maxRad[j] }] : []) : [];
        const age = (now - st.born) / 1e3;
        const scale = intro === "bubble" ? elasticOut(Math.min(1, age / 1.1)) : 1;
        let wobble = animate ? 0.012 : 0;
        if (intro === "bubble") wobble += 0.07 * Math.max(0, 1 - age / 1.4);
        const reveal = intro === "draw" ? Math.min(1, age / 1.2) : 1;
        const fade = intro === "none" ? 1 : Math.min(1, age / 0.6);
        const cxs = st.cx * S + ox;
        const cys = st.cy * S + oy;
        const screen = new Array(MOD_RAYS);
        let maxR = 0;
        for (let i = 0; i < MOD_RAYS; i++) {
          const a = -Math.PI / 2 + i / MOD_RAYS * Math.PI * 2;
          const wob = wobble ? 1 + wobble * (Math.sin(3 * a + t * 1.4 + idx) + 0.6 * Math.sin(5 * a - t * 1.1)) : 1;
          let rw = st.radii[i] * scale * wob;
          if (neighbours.length) rw = slimeClamp({ x: st.cx, y: st.cy }, maxRad[idx], a, rw, neighbours, gapWorld);
          const rr = rw * S;
          if (rr > maxR) maxR = rr;
          screen[i] = { x: cxs + Math.cos(a) * rr, y: cys + Math.sin(a) * rr };
        }
        if (cxs + maxR < -20 || cys + maxR < -20 || cxs - maxR > w + 20 || cys - maxR > h + 20) return;
        ctx.save();
        if (reveal < 1) {
          const start = -Math.PI / 2;
          ctx.beginPath();
          ctx.moveTo(cxs, cys);
          ctx.arc(cxs, cys, maxR * 1.3 + 20, start, start + reveal * Math.PI * 2);
          ctx.closePath();
          ctx.clip();
        }
        ctx.globalAlpha = fade;
        if (s.moduleFill) fillOutline(ctx, screen, e.colorFn(0.07));
        drawBoundary(ctx, screen, {
          style: e.def.line === "default" ? s.moduleLine : e.def.line,
          color: e.colorFn,
          t,
          animate,
          // Sub-modules: thinner lines, so chapters read as parts of the book.
          width: s.moduleLineWidth * Math.pow(0.7, e.depth),
          seed: idx + 1
        });
        ctx.restore();
        if (reveal < 1) {
          const k = Math.floor(reveal * MOD_RAYS) % MOD_RAYS;
          const head = screen[k];
          ctx.fillStyle = e.colorFn(0.3);
          ctx.beginPath();
          ctx.arc(head.x, head.y, 7, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "rgba(255,255,255,0.95)";
          ctx.beginPath();
          ctx.arc(head.x, head.y, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
        if (s.moduleLabels && fade > 0.05) {
          const top = screen[0];
          const label = `${e.def.name} \xB7 ${e.nodes.length}`;
          ctx.globalAlpha = fade;
          ctx.font = `600 ${e.depth ? 11 : 12}px var(--font-interface, sans-serif)`;
          const tw = ctx.measureText(label).width;
          const lx = Math.min(Math.max(top.x - tw / 2, 4), w - tw - 4);
          let ly = Math.max(top.y - 10, 16);
          const hit = (y) => labelBoxes.some((b) => lx - 6 < b.x + b.w && lx + tw + 6 > b.x && y - 13 < b.y + b.h && y + 5 > b.y);
          for (let k = 0; k < 8 && hit(ly); k++) ly += 20;
          labelBoxes.push({ x: lx - 6, y: ly - 13, w: tw + 12, h: 18 });
          ctx.fillStyle = "rgba(0,0,0,0.5)";
          ctx.fillRect(lx - 6, ly - 13, tw + 12, 18);
          ctx.fillStyle = e.colorFn(1);
          ctx.fillText(label, lx, ly);
          ctx.globalAlpha = 1;
        }
      });
    }
    if (!fxOn) {
      this.flushLabels(ctx);
      return;
    }
    if (s.linkFlow !== "off") {
      const source = s.linkFlow === "hubs" ? lists.hubLinks : r.links ?? [];
      const limit = MAX_FLOW[q];
      ctx.beginPath();
      let count = 0;
      for (let i = 0; i < source.length && count < limit; i++) {
        const l = source[i];
        const ax = X(l.source);
        const ay = Y(l.source);
        const bx = X(l.target);
        const by = Y(l.target);
        if (!segVisible(ax, ay, bx, by)) continue;
        ctx.moveTo(ax, ay);
        ctx.lineTo(bx, by);
        count++;
      }
      if (count) {
        ctx.setLineDash([3, 9]);
        ctx.lineDashOffset = -(t * s.linkFlowSpeed % 12);
        ctx.strokeStyle = this.flowStyle;
        ctx.lineWidth = 1.4;
        ctx.lineCap = "round";
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
    ctx.globalCompositeOperation = "lighter";
    if (s.fxGlow && this.glowSprite) {
      ctx.globalAlpha = 0.26 + 0.08 * Math.sin(t * Math.PI * 2 / 6);
      for (const n of lists.hubNodes) {
        const x = X(n);
        const y = Y(n);
        if (!visible(x, y)) continue;
        const rr = radius(n) * 3 + 8;
        ctx.drawImage(this.glowSprite, x - rr, y - rr, rr * 2, rr * 2);
      }
      ctx.globalAlpha = 1;
    }
    if (s.fxRing) {
      for (let i = 0; i < lists.hubNodes.length; i++) {
        const age = ageOf(lists.hubDepth[i], lists.hubOffset[i]);
        if (age > RING) continue;
        const n = lists.hubNodes[i];
        const x = X(n);
        const y = Y(n);
        if (!visible(x, y)) continue;
        const k = age / RING;
        const e = 1 - Math.pow(1 - k, 3);
        const base = radius(n);
        const a = smooth(k / 0.12) * Math.pow(1 - k, 2) * 0.55;
        ctx.beginPath();
        ctx.arc(x, y, base + 3 + e * (24 + base * 1.3), 0, Math.PI * 2);
        ctx.strokeStyle = color(a);
        ctx.lineWidth = 1.6 * (1 - k) + 0.5;
        ctx.stroke();
      }
    }
    if (s.fxWave) {
      const constant = s.rayMode === "constant";
      const limit = MAX_RAYS[q];
      let count = 0;
      const a = { x: 0, y: 0 };
      const b = { x: 0, y: 0 };
      for (let i = 0; i < lists.hubLinks.length && count < limit; i++) {
        let head = 1;
        let alpha = 1;
        if (!constant) {
          const age = ageOf(lists.hubLinkDepth[i], lists.hubLinkOffset[i]);
          if (age > TRAVEL + LINGER) continue;
          head = easeInOut(Math.min(1, age / TRAVEL));
          alpha = smooth(age / 0.25) * (age <= TRAVEL ? 1 : 1 - smooth((age - TRAVEL) / LINGER)) * 0.85;
        }
        const l = lists.hubLinks[i];
        a.x = X(l.source);
        a.y = Y(l.source);
        b.x = X(l.target);
        b.y = Y(l.target);
        if (!segVisible(a.x, a.y, b.x, b.y)) continue;
        count++;
        drawRay(ctx, a, b, { style: s.rayStyle, head, alpha, t, seed: i, color, width: s.rayWidth, constant, quality: q });
      }
    }
    for (const burst of this.bursts) {
      const n = lists.byId.get(burst.id);
      if (!n) continue;
      const x = X(n);
      const y = Y(n);
      const base = radius(n);
      for (let i = 0; i < 3; i++) {
        const age = (now - burst.start) / 1e3 - i * 0.35;
        if (age < 0 || age > 1.6) continue;
        const k = age / 1.6;
        ctx.beginPath();
        ctx.arc(x, y, base + 6 + k * 110, 0, Math.PI * 2);
        ctx.strokeStyle = color((1 - k) * 0.95);
        ctx.lineWidth = 4 * (1 - k) + 1;
        ctx.stroke();
      }
    }
    ctx.globalCompositeOperation = "source-over";
    this.flushLabels(ctx);
    if (s.fxShowFps) {
      const fps = Math.round(this.fpsEma);
      const label = `${fps} FPS \xB7 ${["\u043D\u0438\u0437\u043A\u043E\u0435", "\u0441\u0440\u0435\u0434\u043D\u0435\u0435", "\u0432\u044B\u0441\u043E\u043A\u043E\u0435"][q]}`;
      ctx.font = "600 12px var(--font-interface, sans-serif)";
      const tw = ctx.measureText(label).width;
      ctx.fillStyle = "rgba(0,0,0,0.55)";
      ctx.fillRect(w - tw - 22, 8, tw + 14, 22);
      ctx.fillStyle = fps >= 55 ? "#44cf6e" : fps >= 40 ? "#e0de71" : "#fb464c";
      ctx.fillText(label, w - tw - 15, 23);
    }
  }
};

// src/modules.ts
var import_obsidian18 = require("obsidian");
var MODULE_COLORS = ["#3987e5", "#d95926", "#199e70", "#c98500", "#d55181", "#0ca30c", "#9085e9", "#e66767"];
var escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
function newModuleId() {
  return Math.random().toString(36).slice(2, 10);
}
var GraphModules = class {
  constructor(plugin) {
    this.plugin = plugin;
    this.version = 0;
    this.cache = null;
    this.timer = null;
    /** Extra radius a barrier gained because notes kept escaping it (world units). */
    this.extra = /* @__PURE__ */ new Map();
    /** Where each module sits in the graph after separation (graph units). */
    this.centers = /* @__PURE__ */ new Map();
    this.allFor = null;
    this.allCache = /* @__PURE__ */ new Map();
    /** Typical link length of the current graph (graph units); measured by the layout. */
    this.unit = 60;
  }
  start() {
    const p = this.plugin;
    const dirty = () => this.invalidateSoon();
    p.registerEvent(p.app.vault.on("create", dirty));
    p.registerEvent(p.app.vault.on("delete", dirty));
    p.registerEvent(p.app.vault.on("rename", dirty));
    p.registerEvent(p.app.metadataCache.on("resolved", dirty));
  }
  get list() {
    return this.plugin.settings.modules;
  }
  invalidate() {
    this.cache = null;
    this.version++;
  }
  invalidateSoon() {
    if (!this.list.length) return;
    if (this.timer !== null) window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => {
      this.timer = null;
      this.invalidate();
    }, 800);
  }
  /** Module id → set of member paths. */
  members() {
    if (this.cache) return this.cache;
    const out = /* @__PURE__ */ new Map();
    const files = this.plugin.app.vault.getFiles();
    for (const m of this.list) {
      const set = /* @__PURE__ */ new Set();
      if (m.kind === "folder") {
        const folder = m.value.trim() ? (0, import_obsidian18.normalizePath)(m.value) : "";
        if (folder && folder !== "/") {
          const prefix = folder + "/";
          for (const f of files) if (f.path.startsWith(prefix)) set.add(f.path);
        }
      } else {
        const tag = "#" + m.value.replace(/^#/, "").trim().toLowerCase();
        if (tag.length > 1) {
          for (const f of files) {
            if (f.extension !== "md") continue;
            const cache = this.plugin.app.metadataCache.getFileCache(f);
            const tags = cache ? (0, import_obsidian18.getAllTags)(cache) ?? [] : [];
            if (tags.some((t) => t.toLowerCase() === tag || t.toLowerCase().startsWith(tag + "/"))) set.add(f.path);
          }
        }
      }
      const unresolved = this.plugin.app.metadataCache.unresolvedLinks ?? {};
      for (const path of [...set]) {
        const links = unresolved[path];
        if (!links) continue;
        for (const link of Object.keys(links)) {
          set.add(link);
          if (!link.endsWith(".md")) set.add(`${link}.md`);
        }
      }
      out.set(m.id, set);
    }
    for (const m of [...this.list].sort((a, b) => this.depth(a.id) - this.depth(b.id))) {
      const p = this.parentOf(m.id);
      if (!p) continue;
      const mine = out.get(m.id);
      const theirs = out.get(p.id);
      if (mine && theirs) {
        for (const path of [...mine]) if (!theirs.has(path)) mine.delete(path);
      }
    }
    const specificity = (m) => this.depth(m.id) * 1e4 + (m.kind === "tag" ? 1e3 : (0, import_obsidian18.normalizePath)(m.value || "/").split("/").length);
    const order = [...this.list].sort((a, b) => specificity(b) - specificity(a));
    const owner = /* @__PURE__ */ new Map();
    for (const m of order) for (const path of out.get(m.id) ?? []) if (!owner.has(path)) owner.set(path, m.id);
    for (const [id, set] of out) for (const path of [...set]) if (owner.get(path) !== id) set.delete(path);
    this.cache = out;
    return out;
  }
  // ------------------------------------------------------- module tree
  /** The parent module, if this is a sub-module (ignores broken or cyclic links). */
  parentOf(id) {
    const m = this.list.find((x) => x.id === id);
    if (!m?.parent) return void 0;
    const p = this.list.find((x) => x.id === m.parent);
    if (!p) return void 0;
    let cur = p;
    for (let i = 0; i <= this.list.length && cur; i++) {
      if (cur.id === id) return void 0;
      cur = cur.parent ? this.list.find((x) => x.id === cur.parent) : void 0;
    }
    return p;
  }
  /** 0 for top-level modules, 1 for their sub-modules, … */
  depth(id) {
    let d = 0;
    for (let p = this.parentOf(id); p && d <= this.list.length; p = this.parentOf(p.id)) d++;
    return d;
  }
  children(id) {
    return this.list.filter((m) => this.parentOf(m.id)?.id === id);
  }
  /** This module and every module below it. */
  descendants(id) {
    const out = [];
    const walk = (pid) => {
      for (const c of this.children(pid)) {
        out.push(c);
        walk(c.id);
      }
    };
    walk(id);
    return out;
  }
  /**
   * Notes of a module including those of its sub-modules (what its barrier
   * holds). Cached until membership changes — don't modify the returned set.
   */
  allMembers(id) {
    const members = this.members();
    if (this.allFor !== members) {
      this.allFor = members;
      this.allCache.clear();
    }
    let out = this.allCache.get(id);
    if (!out) {
      out = new Set(members.get(id) ?? []);
      for (const d of this.descendants(id)) for (const p of members.get(d.id) ?? []) out.add(p);
      this.allCache.set(id, out);
    }
    return out;
  }
  /** Deepest folder module whose folder contains `folder` (candidate parent for a sub-module). */
  moduleAroundFolder(folder) {
    let best;
    for (const m of this.list) {
      if (m.kind !== "folder" || !m.value.trim()) continue;
      const p = (0, import_obsidian18.normalizePath)(m.value);
      if (folder.path !== p && folder.path.startsWith(p + "/")) {
        if (!best || p.length > (0, import_obsidian18.normalizePath)(best.value).length) best = m;
      }
    }
    return best;
  }
  /** Barrier radius in graph units: grows with the number of notes, plus any widening. */
  radius(id, count) {
    return moduleRadius(count, this.plugin.settings.moduleSize) + (this.extra.get(id) ?? 0);
  }
  /**
   * Radius of a module's barrier around its centre (graph units). Shared by
   * the layout (to reserve room) and the overlay (to draw it), so a barrier
   * never pokes outside its reserved place. Mostly follows how far the notes
   * really are (80th percentile), within sensible bounds for the note count;
   * notes dragged far away by links to other modules simply stay outside.
   */
  barrierRadius(count, distances) {
    const u = this.unit * this.plugin.settings.moduleSize;
    const n = Math.max(1, count);
    const floor = u * (1.3 + 0.45 * Math.sqrt(n));
    const cap = u * (2.5 + 1.2 * Math.sqrt(n));
    const d = distances.filter((x) => Number.isFinite(x)).sort((a, b) => a - b);
    if (n < 6 || !d.length) return floor;
    const measured = d[Math.floor(0.8 * (d.length - 1))] * 1.3 + u * 0.5;
    return Math.min(cap, Math.max(floor, measured));
  }
  /** Lets a barrier grow when the layout keeps pushing notes out of it. */
  widen(id, by) {
    const cur = this.extra.get(id) ?? 0;
    this.extra.set(id, Math.min(cur + Math.max(0, by), 2e3));
  }
  /** Slowly gives the extra room back once notes stop escaping. */
  relax(id) {
    const cur = this.extra.get(id);
    if (!cur) return;
    const next = cur * 0.97;
    if (next < 1) this.extra.delete(id);
    else this.extra.set(id, next);
  }
  /** Coarse fingerprint of barrier sizes (for layout caches). */
  sizeKey() {
    return [...this.extra].map(([id, v]) => `${id}:${Math.round(v / 50)}`).join(",");
  }
  /** Graph search query that matches the module's members (for colour groups). */
  query(m) {
    if (m.kind === "folder") {
      const folder = m.value.trim() ? (0, import_obsidian18.normalizePath)(m.value) : "";
      if (!folder || folder === "/") return null;
      return `path:/^${escapeRegex(folder)}\\//`;
    }
    const tag = m.value.replace(/^#/, "").trim();
    return tag ? `tag:#${tag}` : null;
  }
  /** Colour groups for modules that paint their nodes, most specific first. */
  colorGroups() {
    const depth = (m) => this.depth(m.id) * 1e3 + (m.kind === "folder" ? m.value.split("/").length : 100);
    return this.list.filter((m) => m.colorNodes).sort((a, b) => depth(b) - depth(a)).map((m) => ({ query: this.query(m), color: m.color })).filter((g) => !!g.query);
  }
  /** Creates a module for a folder (or returns the existing one). */
  addFolderModule(folder, parent) {
    const existing = this.list.find((m2) => m2.kind === "folder" && m2.value === folder.path);
    if (existing) {
      const below = /* @__PURE__ */ new Set([existing.id, ...this.descendants(existing.id).map((d) => d.id)]);
      if (parent !== void 0 && !(parent && below.has(parent))) existing.parent = parent || void 0;
      this.invalidate();
      return existing;
    }
    const m = {
      id: newModuleId(),
      name: folder.name,
      kind: "folder",
      value: folder.path,
      color: MODULE_COLORS[this.list.length % MODULE_COLORS.length],
      colorNodes: true,
      line: "default",
      parent: parent || void 0
    };
    this.list.push(m);
    this.invalidate();
    return m;
  }
  findFolderModule(folder) {
    return this.list.find((m) => m.kind === "folder" && m.value === folder.path);
  }
  remove(id) {
    const m = this.list.find((x) => x.id === id);
    for (const c of this.list) if (c.parent === id) c.parent = m?.parent;
    const i = this.list.findIndex((x) => x.id === id);
    if (i >= 0) this.list.splice(i, 1);
    this.invalidate();
  }
  /** True if the file belongs to any module (used by tests / UI). */
  isMember(file) {
    for (const set of this.members().values()) if (set.has(file.path)) return true;
    return false;
  }
};

// src/settings.ts
var import_obsidian19 = require("obsidian");
var import_obsidian20 = require("obsidian");
var DEFAULT_NOTE_TEMPLATE = `---
tags:
  - {{tag}}
folder-index: true
cssclasses:
  - folder-hub-index
---

{{list}}
`;
var DEFAULT_SETTINGS = {
  autoCreate: true,
  indexName: "{{folder}}",
  newNoteTemplate: DEFAULT_NOTE_TEMPLATE,
  renameWithFolder: true,
  tag: "folder-index",
  layout: "list",
  columns: 3,
  tableHeaders: "\u0424\u0430\u0439\u043B\u044B",
  itemTemplate: "- {{link}}",
  dateFormat: "YYYY-MM-DD",
  preserveEdits: true,
  sortBy: "name",
  sortOrder: "asc",
  subfoldersFirst: true,
  includeNonMarkdown: true,
  excludedExtensions: "",
  linkSubfolderIndexes: true,
  includeNested: false,
  excludedFolders: "",
  highlightEnabled: true,
  highlightColor: "#e5a50a",
  highlightIcon: "\u2605",
  highlightBold: true,
  highlightFolders: false,
  wordCountEnabled: true,
  dailyGoal: 500,
  showStatusBar: true,
  animations: true,
  dailyFolder: "",
  dailyFormat: "",
  dailyTemplate: "",
  layoutMode: "button",
  afterSort: "all",
  sortOnOpen: true,
  skillTreeEnabled: true,
  skillTreeStyle: "radial",
  skillTreeStep: 300,
  skillTreeSpread: 110,
  skillTreePinFiles: false,
  branchDirections: {},
  managedGraphQueries: [],
  branchLevels: true,
  levelBarFx: "energy",
  weekBeakers: true,
  liquidColor: "",
  liquidRainbow: false,
  hideMarkers: true,
  ownerName: "\u0412\u043B\u0430\u0434\u0435\u043B\u0435\u0446",
  ownerPage: "\u0412\u043B\u0430\u0434\u0435\u043B\u0435\u0446.md",
  ownerTheme: "green",
  ownerCrt: true,
  ownerStart: "off",
  ownerMonitor: false,
  asciiScene: "auto",
  companion: "owl",
  phraseFx: "glitch",
  companionStyle: "ascii",
  campStyle: "ascii",
  pixelSize: "medium",
  widgetExport: true,
  studyEnabled: true,
  studyNewPerDay: 10,
  studyCardsPerNote: 4,
  studyTag: "\u043F\u043E\u0432\u0442\u043E\u0440\u0438\u0442\u044C",
  ideasDaily: true,
  workoutsEnabled: true,
  workoutHeading: "\u0422\u0440\u0435\u043D\u0438\u0440\u043E\u0432\u043A\u0430",
  workoutRest: 2,
  workoutMercury: true,
  workoutCalendar: true,
  workoutGood: "",
  workoutLazy: "",
  healthEnabled: true,
  dietHeading: "\u041F\u0438\u0442\u0430\u043D\u0438\u0435",
  weightGoal: 0,
  calorieGoal: 0,
  proteinGoal: 0,
  waterGoal: 0,
  syncExclude: "",
  syncMaxMB: 50,
  syncStatusBar: true,
  fxEnabled: true,
  fxColor: "#e5a50a",
  fxInterval: 4,
  fxRing: true,
  fxWave: true,
  rayStyle: "beam",
  rayMode: "pulse",
  rayWidth: 1,
  fxGlow: false,
  linkFlow: "hubs",
  linkFlowColor: "#9a9a9a",
  linkFlowSpeed: 30,
  graphGrow: true,
  graphFreeze: false,
  fxShowFps: false,
  respectReducedMotion: false,
  deskTheme: false,
  deskDots: 60,
  deskAnimate: true,
  deskMouse: true,
  deskClearText: true,
  deskMono: true,
  modulesEnabled: true,
  modules: [],
  moduleLook: "nebula",
  moduleShape: "cloud",
  moduleLine: "zigzag",
  moduleLineWidth: 1,
  moduleSolid: false,
  moduleBubbles: false,
  moduleFloat: 0.25,
  settingsRev: 3,
  moduleSize: 1,
  moduleFill: true,
  moduleLabels: true,
  moduleAnimate: true,
  moduleIntro: "bubble",
  moduleSeparate: true,
  moduleGap: 20
};
var SETTING_TABS = [
  { id: "general", label: "\u041E\u0431\u0449\u0435\u0435", icon: "settings" },
  { id: "folders", label: "\u041F\u0430\u043F\u043A\u0438", icon: "folder-tree" },
  { id: "writing", label: "\u041F\u0438\u0441\u044C\u043C\u043E", icon: "pen-line" },
  { id: "study", label: "\u0423\u0447\u0451\u0431\u0430", icon: "graduation-cap" },
  { id: "health", label: "\u0417\u0434\u043E\u0440\u043E\u0432\u044C\u0435", icon: "dumbbell" },
  { id: "graph", label: "\u0413\u0440\u0430\u0444", icon: "git-fork" },
  { id: "owner", label: "\u0422\u0435\u0440\u043C\u0438\u043D\u0430\u043B", icon: "terminal" },
  { id: "sync", label: "\u0421\u0438\u043D\u0445\u0440\u043E\u043D\u0438\u0437\u0430\u0446\u0438\u044F", icon: "refresh-cw" }
];
var TAB_KEY = "obsorg-settings-tab";
var FolderHubSettingTab = class extends import_obsidian19.PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
    /** The open tab; remembered between openings. */
    this.tab = "folders";
    const saved = app.loadLocalStorage(TAB_KEY);
    if (SETTING_TABS.some((t) => t.id === saved)) this.tab = saved;
  }
  display() {
    const { containerEl } = this;
    containerEl.empty();
    containerEl.addClass("fh-settings");
    const bar = containerEl.createDiv({ cls: "fh-set-tabs", attr: { role: "tablist" } });
    const pane = containerEl.createDiv({ cls: "fh-set-pane", attr: { role: "tabpanel" } });
    for (const t of SETTING_TABS) {
      const active = t.id === this.tab;
      const btn = bar.createEl("button", { cls: "fh-set-tab" + (active ? " is-active" : ""), attr: { role: "tab", "aria-selected": String(active), type: "button" } });
      (0, import_obsidian19.setIcon)(btn.createSpan({ cls: "fh-set-tab-icon" }), t.icon);
      btn.createSpan({ text: t.label });
      btn.onclick = () => {
        if (this.tab === t.id) return;
        this.tab = t.id;
        this.app.saveLocalStorage(TAB_KEY, t.id);
        this.display();
        containerEl.scrollTop = 0;
      };
    }
    const draw = {
      general: (el) => this.tabGeneral(el),
      folders: (el) => this.tabFolders(el),
      writing: (el) => this.tabWriting(el),
      study: (el) => this.tabStudy(el),
      health: (el) => this.tabHealth(el),
      graph: (el) => this.tabGraph(el),
      owner: (el) => this.tabOwner(el),
      sync: (el) => this.tabSync(el)
    };
    draw[this.tab](pane);
  }
  /** Общее: анимации и заметки дня. */
  tabGeneral(containerEl) {
    const s = this.plugin.settings;
    const save = () => this.plugin.saveSettings();
    new import_obsidian19.Setting(containerEl).setName("\u0410\u043D\u0438\u043C\u0430\u0446\u0438\u0438").setHeading();
    new import_obsidian19.Setting(containerEl).setName("\u0410\u043D\u0438\u043C\u0430\u0446\u0438\u0438").setDesc("\u041A\u043E\u043B\u044C\u0446\u043E \u043F\u0440\u043E\u0433\u0440\u0435\u0441\u0441\u0430, \u043A\u043E\u043D\u0444\u0435\u0442\u0442\u0438, \u043F\u0435\u0440\u0435\u043B\u0438\u0441\u0442\u044B\u0432\u0430\u043D\u0438\u0435 \u043C\u0435\u0441\u044F\u0446\u0435\u0432. \u0415\u0441\u043B\u0438 \u0432 \u0441\u0438\u0441\u0442\u0435\u043C\u0435 \u0432\u043A\u043B\u044E\u0447\u0435\u043D\u043E \xAB\u0443\u043C\u0435\u043D\u044C\u0448\u0438\u0442\u044C \u0434\u0432\u0438\u0436\u0435\u043D\u0438\u0435\xBB, \u0430\u043D\u0438\u043C\u0430\u0446\u0438\u0438 \u043E\u0442\u043A\u043B\u044E\u0447\u0430\u044E\u0442\u0441\u044F \u0441\u0430\u043C\u0438.").addToggle(
      (t) => t.setValue(s.animations).onChange(async (v) => {
        s.animations = v;
        await save();
      })
    );
    const osReduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    new import_obsidian19.Setting(containerEl).setName("\u0423\u0447\u0438\u0442\u044B\u0432\u0430\u0442\u044C \u0441\u0438\u0441\u0442\u0435\u043C\u043D\u043E\u0435 \xAB\u0423\u043C\u0435\u043D\u044C\u0448\u0438\u0442\u044C \u0434\u0432\u0438\u0436\u0435\u043D\u0438\u0435\xBB").setDesc(
      (osReduced ? "\u26A0 \u0421\u0435\u0439\u0447\u0430\u0441 \u0432 \u0441\u0438\u0441\u0442\u0435\u043C\u0435 \u0432\u043A\u043B\u044E\u0447\u0435\u043D\u043E \xAB\u0443\u043C\u0435\u043D\u044C\u0448\u0438\u0442\u044C \u0434\u0432\u0438\u0436\u0435\u043D\u0438\u0435\xBB (\u0432 Windows \u2014 \u0432\u044B\u043A\u043B\u044E\u0447\u0435\u043D\u044B \xAB\u042D\u0444\u0444\u0435\u043A\u0442\u044B \u0430\u043D\u0438\u043C\u0430\u0446\u0438\u0438\xBB). " : "") + "\u0412\u043A\u043B\u044E\u0447\u0435\u043D\u043E \u2014 \u0430\u043D\u0438\u043C\u0430\u0446\u0438\u0438 \u043F\u043B\u0430\u0433\u0438\u043D\u0430 \u0432\u044B\u043A\u043B\u044E\u0447\u0430\u044E\u0442\u0441\u044F, \u043A\u043E\u0433\u0434\u0430 \u0441\u0438\u0441\u0442\u0435\u043C\u0430 \u043F\u0440\u043E\u0441\u0438\u0442 \u043C\u0435\u043D\u044C\u0448\u0435 \u0434\u0432\u0438\u0436\u0435\u043D\u0438\u044F. \u0412\u044B\u043A\u043B\u044E\u0447\u0435\u043D\u043E \u2014 \u0440\u0430\u0431\u043E\u0442\u0430\u044E\u0442 \u0432\u0441\u0435\u0433\u0434\u0430, \u043F\u043E\u043A\u0430 \u0432\u043A\u043B\u044E\u0447\u0435\u043D\u044B \u0437\u0434\u0435\u0441\u044C."
    ).addToggle(
      (t) => t.setValue(s.respectReducedMotion).onChange(async (v) => {
        s.respectReducedMotion = v;
        await save();
      })
    );
    new import_obsidian19.Setting(containerEl).setName("\u041E\u0444\u043E\u0440\u043C\u043B\u0435\u043D\u0438\u0435 Obsidian").setHeading();
    new import_obsidian19.Setting(containerEl).setName("ASCII-\u0440\u0430\u0431\u043E\u0447\u0438\u0439 \u0441\u0442\u043E\u043B").setDesc("\u0412\u0435\u0441\u044C Obsidian \u0432 \u0447\u0451\u0440\u043D\u043E-\u0441\u0435\u0440\u044B\u0445 \u0442\u043E\u043D\u0430\u0445 \u0431\u0435\u0437 \u044F\u0440\u043A\u0438\u0445 \u0430\u043A\u0446\u0435\u043D\u0442\u043E\u0432, \u043F\u043E\u0432\u0435\u0440\u0445 \u2014 \u0442\u0438\u0445\u043E\u0435 \u043F\u043E\u043B\u0435 \u0438\u0437 \u0442\u043E\u0447\u0435\u043A \xAB.\xBB \u0438 \xAB:\xBB, \u043A\u0430\u043A ASCII-\u043E\u0431\u043E\u0438. \u0422\u043E\u0447\u043A\u0438 \u0432\u0438\u0434\u043D\u044B \u0442\u043E\u043B\u044C\u043A\u043E \u043D\u0430 \u0442\u0451\u043C\u043D\u043E\u043C, \u0442\u0435\u043A\u0441\u0442 \u0438 \u043A\u043D\u043E\u043F\u043A\u0438 \u043D\u0435 \u0442\u0440\u043E\u0433\u0430\u044E\u0442, \u043C\u044B\u0448\u044C \u043D\u0435 \u043B\u043E\u0432\u044F\u0442. \u0420\u0430\u0431\u043E\u0442\u0430\u0435\u0442 \u043F\u043E\u0432\u0435\u0440\u0445 \u043B\u044E\u0431\u043E\u0439 \u0442\u0435\u043C\u044B; \u0432\u044B\u043A\u043B\u044E\u0447\u0438\u0442\u0435 \u2014 \u0432\u0441\u0451 \u0432\u0435\u0440\u043D\u0451\u0442\u0441\u044F \u043A\u0430\u043A \u0431\u044B\u043B\u043E.").addToggle(
      (t) => t.setValue(s.deskTheme).onChange(async (v) => {
        s.deskTheme = v;
        await save();
        this.display();
      })
    );
    if (s.deskTheme) {
      new import_obsidian19.Setting(containerEl).setName("\u042F\u0440\u043A\u043E\u0441\u0442\u044C \u0442\u043E\u0447\u0435\u043A").setDesc("0 \u2014 \u0431\u0435\u0437 \u043F\u043E\u043B\u044F, \u0442\u043E\u043B\u044C\u043A\u043E \u0446\u0432\u0435\u0442\u0430 \u0438 \u0448\u0440\u0438\u0444\u0442.").addSlider(
        (sl) => sl.setLimits(0, 100, 5).setValue(s.deskDots).setDynamicTooltip().onChange(async (v) => {
          s.deskDots = v;
          await save();
        })
      );
      const toggle = (name, desc, key2) => new import_obsidian19.Setting(containerEl).setName(name).setDesc(desc).addToggle(
        (t) => t.setValue(s[key2]).onChange(async (v) => {
          s[key2] = v;
          await save();
        })
      );
      toggle("\u041F\u043E\u043B\u0435 \u0434\u0432\u0438\u0436\u0435\u0442\u0441\u044F", "\u0421\u0432\u0435\u0442\u043B\u044B\u0435 \u043F\u044F\u0442\u043D\u0430 \u043C\u0435\u0434\u043B\u0435\u043D\u043D\u043E \u043F\u043B\u044B\u0432\u0443\u0442 (8 \u043A\u0430\u0434\u0440\u043E\u0432 \u0432 \u0441\u0435\u043A\u0443\u043D\u0434\u0443, \u043D\u0430 \u043F\u0430\u0443\u0437\u0435, \u043A\u043E\u0433\u0434\u0430 \u043E\u043A\u043D\u043E \u0441\u0432\u0451\u0440\u043D\u0443\u0442\u043E).", "deskAnimate");
      toggle("\u041F\u043E\u0434\u0441\u0432\u0435\u0442\u043A\u0430 \u0443 \u043C\u044B\u0448\u0438", "\u0422\u043E\u0447\u043A\u0438 \u0432\u043E\u043A\u0440\u0443\u0433 \u0443\u043A\u0430\u0437\u0430\u0442\u0435\u043B\u044F \u0441\u0442\u0430\u043D\u043E\u0432\u044F\u0442\u0441\u044F \u044F\u0440\u0447\u0435.", "deskMouse");
      toggle("\u0427\u0438\u0441\u0442\u044B\u0439 \u0444\u043E\u043D \u043F\u043E\u0434 \u0442\u0435\u043A\u0441\u0442\u043E\u043C", "\u041D\u0435 \u0440\u0438\u0441\u043E\u0432\u0430\u0442\u044C \u0442\u043E\u0447\u043A\u0438 \u043F\u043E\u0434 \u0442\u0435\u043A\u0441\u0442\u043E\u043C \u043E\u0442\u043A\u0440\u044B\u0442\u044B\u0445 \u0437\u0430\u043C\u0435\u0442\u043E\u043A, \u0432 \u043E\u043A\u043D\u0430\u0445 \u0438 \u043C\u0435\u043D\u044E.", "deskClearText");
      toggle("\u041C\u043E\u043D\u043E\u0448\u0438\u0440\u0438\u043D\u043D\u044B\u0439 \u0448\u0440\u0438\u0444\u0442", "\u0418\u043D\u0442\u0435\u0440\u0444\u0435\u0439\u0441 \u0438 \u0437\u0430\u043C\u0435\u0442\u043A\u0438 \u0448\u0440\u0438\u0444\u0442\u043E\u043C \u0442\u0435\u0440\u043C\u0438\u043D\u0430\u043B\u0430 (Cascadia Mono, Consolas, JetBrains Mono \u2014 \u0447\u0442\u043E \u043D\u0430\u0439\u0434\u0451\u0442\u0441\u044F). \u0428\u0440\u0438\u0444\u0442\u044B \u0438\u0437 \u043D\u0430\u0441\u0442\u0440\u043E\u0435\u043A Obsidian \xAB\u0412\u043D\u0435\u0448\u043D\u0438\u0439 \u0432\u0438\u0434\xBB \u0432\u0430\u0436\u043D\u0435\u0435.", "deskMono");
    }
    new import_obsidian19.Setting(containerEl).setName("\u0417\u0430\u043C\u0435\u0442\u043A\u0438 \u0434\u043D\u044F").setHeading();
    containerEl.createEl("p", { cls: "setting-item-description", text: "\u041E\u0442\u043A\u0443\u0434\u0430 \u0431\u0440\u0430\u0442\u044C \u0437\u0430\u043C\u0435\u0442\u043A\u0438 \u0434\u043D\u044F: \u0438\u0437 \u043D\u0438\u0445 \u0441\u0447\u0438\u0442\u0430\u044E\u0442\u0441\u044F \u0442\u0440\u0435\u043D\u0438\u0440\u043E\u0432\u043A\u0438, \u0432\u0435\u0441 \u0438 \u043F\u0438\u0442\u0430\u043D\u0438\u0435, \u0438\u0445 \u0436\u0435 \u043E\u0442\u043A\u0440\u044B\u0432\u0430\u0435\u0442 \u043A\u0430\u043B\u0435\u043D\u0434\u0430\u0440\u044C." });
    new import_obsidian19.Setting(containerEl).setName("\u041F\u0430\u043F\u043A\u0430 \u0437\u0430\u043C\u0435\u0442\u043E\u043A \u0434\u043D\u044F").setDesc("\u041F\u0443\u0441\u0442\u043E \u2014 \u0432\u0437\u044F\u0442\u044C \u0438\u0437 \u0432\u0441\u0442\u0440\u043E\u0435\u043D\u043D\u043E\u0433\u043E \u043F\u043B\u0430\u0433\u0438\u043D\u0430 \xAB\u0415\u0436\u0435\u0434\u043D\u0435\u0432\u043D\u044B\u0435 \u0437\u0430\u043C\u0435\u0442\u043A\u0438\xBB.").addText(
      (t) => t.setPlaceholder("\u0414\u043D\u0435\u0432\u043D\u0438\u043A").setValue(s.dailyFolder).onChange(async (v) => {
        s.dailyFolder = v;
        await save();
      })
    );
    new import_obsidian19.Setting(containerEl).setName("\u0424\u043E\u0440\u043C\u0430\u0442 \u0438\u043C\u0435\u043D\u0438 \u0437\u0430\u043C\u0435\u0442\u043A\u0438 \u0434\u043D\u044F").setDesc("\u0424\u043E\u0440\u043C\u0430\u0442 moment.js, \u043D\u0430\u043F\u0440\u0438\u043C\u0435\u0440 YYYY-MM-DD \u0438\u043B\u0438 YYYY/MM/YYYY-MM-DD. \u041F\u0443\u0441\u0442\u043E \u2014 \u0438\u0437 \xAB\u0415\u0436\u0435\u0434\u043D\u0435\u0432\u043D\u044B\u0445 \u0437\u0430\u043C\u0435\u0442\u043E\u043A\xBB \u0438\u043B\u0438 YYYY-MM-DD.").addText(
      (t) => t.setPlaceholder("YYYY-MM-DD").setValue(s.dailyFormat).onChange(async (v) => {
        s.dailyFormat = v;
        await save();
      })
    );
    new import_obsidian19.Setting(containerEl).setName("\u0428\u0430\u0431\u043B\u043E\u043D \u0437\u0430\u043C\u0435\u0442\u043A\u0438 \u0434\u043D\u044F").setDesc("\u041F\u0443\u0442\u044C \u043A \u0444\u0430\u0439\u043B\u0443-\u0448\u0430\u0431\u043B\u043E\u043D\u0443. \u041F\u043E\u0434\u0434\u0435\u0440\u0436\u0438\u0432\u0430\u044E\u0442\u0441\u044F {{date}}, {{date:DD.MM}}, {{time}}, {{title}}.").addText(
      (t) => t.setPlaceholder("\u0428\u0430\u0431\u043B\u043E\u043D\u044B/\u0414\u0435\u043D\u044C").setValue(s.dailyTemplate).onChange(async (v) => {
        s.dailyTemplate = v;
        await save();
      })
    );
  }
  /** Папки: главные файлы. */
  tabFolders(containerEl) {
    const s = this.plugin.settings;
    const save = () => this.plugin.saveSettings();
    new import_obsidian19.Setting(containerEl).setName("\u0421\u043E\u0437\u0434\u0430\u043D\u0438\u0435 \u0433\u043B\u0430\u0432\u043D\u043E\u0433\u043E \u0444\u0430\u0439\u043B\u0430").setHeading();
    new import_obsidian19.Setting(containerEl).setName("\u0421\u043E\u0437\u0434\u0430\u0432\u0430\u0442\u044C \u0430\u0432\u0442\u043E\u043C\u0430\u0442\u0438\u0447\u0435\u0441\u043A\u0438").setDesc("\u041F\u0440\u0438 \u0441\u043E\u0437\u0434\u0430\u043D\u0438\u0438 \u043D\u043E\u0432\u043E\u0439 \u043F\u0430\u043F\u043A\u0438 \u0432\u043D\u0443\u0442\u0440\u0438 \u043D\u0435\u0451 \u0441\u0440\u0430\u0437\u0443 \u043F\u043E\u044F\u0432\u043B\u044F\u0435\u0442\u0441\u044F \u0433\u043B\u0430\u0432\u043D\u044B\u0439 \u0444\u0430\u0439\u043B.").addToggle(
      (t) => t.setValue(s.autoCreate).onChange(async (v) => {
        s.autoCreate = v;
        await save();
      })
    );
    new import_obsidian19.Setting(containerEl).setName("\u0418\u043C\u044F \u0433\u043B\u0430\u0432\u043D\u043E\u0433\u043E \u0444\u0430\u0439\u043B\u0430").setDesc("{{folder}} \u2014 \u0438\u043C\u044F \u043F\u0430\u043F\u043A\u0438. \u041D\u0430\u043F\u0440\u0438\u043C\u0435\u0440 \xAB{{folder}}\xBB \u0438\u043B\u0438 \xAB_{{folder}}\xBB \u0438\u043B\u0438 \xAB{{folder}} (\u043E\u0433\u043B\u0430\u0432\u043B\u0435\u043D\u0438\u0435)\xBB.").addText(
      (t) => t.setPlaceholder("{{folder}}").setValue(s.indexName).onChange(async (v) => {
        s.indexName = v || "{{folder}}";
        await save();
      })
    );
    new import_obsidian19.Setting(containerEl).setName("\u041F\u0435\u0440\u0435\u0438\u043C\u0435\u043D\u043E\u0432\u044B\u0432\u0430\u0442\u044C \u0432\u043C\u0435\u0441\u0442\u0435 \u0441 \u043F\u0430\u043F\u043A\u043E\u0439").setDesc("\u041F\u0435\u0440\u0435\u0438\u043C\u0435\u043D\u043E\u0432\u0430\u043B\u0438 \u043F\u0430\u043F\u043A\u0443 \u2014 \u0433\u043B\u0430\u0432\u043D\u044B\u0439 \u0444\u0430\u0439\u043B \u043F\u0435\u0440\u0435\u0438\u043C\u0435\u043D\u0443\u0435\u0442\u0441\u044F \u0441\u043B\u0435\u0434\u043E\u043C (\u0441\u0441\u044B\u043B\u043A\u0438 \u043D\u0430 \u043D\u0435\u0433\u043E \u043E\u0431\u043D\u043E\u0432\u044F\u0442\u0441\u044F).").addToggle(
      (t) => t.setValue(s.renameWithFolder).onChange(async (v) => {
        s.renameWithFolder = v;
        await save();
      })
    );
    new import_obsidian19.Setting(containerEl).setName("\u0422\u0435\u0433 \u0433\u043B\u0430\u0432\u043D\u044B\u0445 \u0444\u0430\u0439\u043B\u043E\u0432").setDesc("\u0414\u043E\u0431\u0430\u0432\u043B\u044F\u0435\u0442\u0441\u044F \u0432 \u0441\u0432\u043E\u0439\u0441\u0442\u0432\u0430 \u0433\u043B\u0430\u0432\u043D\u043E\u0433\u043E \u0444\u0430\u0439\u043B\u0430. \u041D\u0443\u0436\u0435\u043D \u0434\u043B\u044F \u0440\u0430\u0441\u043A\u0440\u0430\u0441\u043A\u0438 \u0432 \u0433\u0440\u0430\u0444\u0435 (\u0437\u0430\u043F\u0440\u043E\u0441 tag:#\u0442\u0435\u0433).").addText(
      (t) => t.setPlaceholder("folder-index").setValue(s.tag).onChange(async (v) => {
        s.tag = v.replace(/^#/, "").trim();
        await save();
      })
    );
    new import_obsidian19.Setting(containerEl).setName("\u0428\u0430\u0431\u043B\u043E\u043D \u043D\u043E\u0432\u043E\u0433\u043E \u0433\u043B\u0430\u0432\u043D\u043E\u0433\u043E \u0444\u0430\u0439\u043B\u0430").setDesc(
      "{{list}} \u2014 \u043C\u0435\u0441\u0442\u043E \u0434\u043B\u044F \u0441\u043F\u0438\u0441\u043A\u0430 \u0441\u0441\u044B\u043B\u043E\u043A, {{folder}} \u2014 \u0438\u043C\u044F \u043F\u0430\u043F\u043A\u0438, {{tag}} \u2014 \u0442\u0435\u0433, {{date}} \u2014 \u0434\u0430\u0442\u0430 \u0441\u043E\u0437\u0434\u0430\u043D\u0438\u044F. \u0412\u0441\u0451 \u0432\u043D\u0435 \u0441\u043F\u0438\u0441\u043A\u0430 \u043C\u043E\u0436\u043D\u043E \u0441\u0432\u043E\u0431\u043E\u0434\u043D\u043E \u0440\u0435\u0434\u0430\u043A\u0442\u0438\u0440\u043E\u0432\u0430\u0442\u044C."
    ).addTextArea((t) => {
      t.setValue(s.newNoteTemplate).onChange(async (v) => {
        s.newNoteTemplate = v;
        await save();
      });
      t.inputEl.rows = 9;
      t.inputEl.addClass("folder-hub-textarea");
    }).addExtraButton(
      (b) => b.setIcon("rotate-ccw").setTooltip("\u0412\u0435\u0440\u043D\u0443\u0442\u044C \u0448\u0430\u0431\u043B\u043E\u043D \u043F\u043E \u0443\u043C\u043E\u043B\u0447\u0430\u043D\u0438\u044E").onClick(async () => {
        s.newNoteTemplate = DEFAULT_NOTE_TEMPLATE;
        await save();
        this.display();
      })
    );
    new import_obsidian19.Setting(containerEl).setName("\u041A\u0430\u043A \u0432\u044B\u0433\u043B\u044F\u0434\u0438\u0442 \u0441\u043F\u0438\u0441\u043E\u043A").setHeading();
    new import_obsidian19.Setting(containerEl).setName("\u0420\u0430\u0441\u043A\u043B\u0430\u0434\u043A\u0430").setDesc("\u041A\u0430\u043A \u0437\u0430\u043F\u0438\u0441\u044B\u0432\u0430\u0442\u044C \u0441\u0441\u044B\u043B\u043A\u0438 [[...]] \u043D\u0430 \u0444\u0430\u0439\u043B\u044B \u043F\u0430\u043F\u043A\u0438.").addDropdown(
      (d) => d.addOptions({
        list: "\u0421\u0442\u043E\u043B\u0431\u0438\u043A (\u043C\u0430\u0440\u043A\u0438\u0440\u043E\u0432\u0430\u043D\u043D\u044B\u0439 \u0441\u043F\u0438\u0441\u043E\u043A)",
        numbered: "\u041D\u0443\u043C\u0435\u0440\u043E\u0432\u0430\u043D\u043D\u044B\u0439 \u0441\u043F\u0438\u0441\u043E\u043A",
        table: "\u0422\u0430\u0431\u043B\u0438\u0446\u0430 \u0432 \u043D\u0435\u0441\u043A\u043E\u043B\u044C\u043A\u043E \u043A\u043E\u043B\u043E\u043D\u043E\u043A",
        custom: "\u0421\u0432\u043E\u0439 \u0448\u0430\u0431\u043B\u043E\u043D \u0441\u0442\u0440\u043E\u043A\u0438"
      }).setValue(s.layout).onChange(async (v) => {
        s.layout = v;
        await save();
        this.display();
      })
    );
    if (s.layout === "table") {
      new import_obsidian19.Setting(containerEl).setName("\u041A\u043E\u043B\u0438\u0447\u0435\u0441\u0442\u0432\u043E \u043A\u043E\u043B\u043E\u043D\u043E\u043A").addSlider(
        (sl) => sl.setLimits(1, 6, 1).setValue(s.columns).setDynamicTooltip().onChange(async (v) => {
          s.columns = v;
          await save();
        })
      );
      new import_obsidian19.Setting(containerEl).setName("\u0417\u0430\u0433\u043E\u043B\u043E\u0432\u043A\u0438 \u043A\u043E\u043B\u043E\u043D\u043E\u043A").setDesc("\u0427\u0435\u0440\u0435\u0437 \u0437\u0430\u043F\u044F\u0442\u0443\u044E. \u041F\u0443\u0441\u0442\u044B\u0435 \u2014 \u0431\u0435\u0437 \u043F\u043E\u0434\u043F\u0438\u0441\u0438.").addText(
        (t) => t.setValue(s.tableHeaders).onChange(async (v) => {
          s.tableHeaders = v;
          await save();
        })
      );
    }
    if (s.layout === "custom") {
      new import_obsidian19.Setting(containerEl).setName("\u0428\u0430\u0431\u043B\u043E\u043D \u0441\u0442\u0440\u043E\u043A\u0438").setDesc(
        "{{link}} \u2014 \u0441\u0441\u044B\u043B\u043A\u0430 [[...]], {{name}} \u2014 \u0438\u043C\u044F, {{ext}} \u2014 \u0440\u0430\u0441\u0448\u0438\u0440\u0435\u043D\u0438\u0435, {{path}} \u2014 \u043F\u0443\u0442\u044C, {{n}} \u2014 \u043D\u043E\u043C\u0435\u0440, {{ctime}}/{{mtime}} \u2014 \u0434\u0430\u0442\u044B \u0441\u043E\u0437\u0434\u0430\u043D\u0438\u044F/\u0438\u0437\u043C\u0435\u043D\u0435\u043D\u0438\u044F, {{type}} \u2014 file/folder. \u041F\u0440\u0438\u043C\u0435\u0440: \xAB- [ ] {{link}} ({{ctime}})\xBB."
      ).addText(
        (t) => t.setValue(s.itemTemplate).onChange(async (v) => {
          s.itemTemplate = v;
          await save();
        })
      );
      new import_obsidian19.Setting(containerEl).setName("\u0424\u043E\u0440\u043C\u0430\u0442 \u0434\u0430\u0442\u044B").setDesc("\u0424\u043E\u0440\u043C\u0430\u0442 moment.js, \u043D\u0430\u043F\u0440\u0438\u043C\u0435\u0440 YYYY-MM-DD \u0438\u043B\u0438 DD.MM.YYYY.").addText(
        (t) => t.setValue(s.dateFormat).onChange(async (v) => {
          s.dateFormat = v;
          await save();
        })
      );
    }
    new import_obsidian19.Setting(containerEl).setName("\u0421\u043E\u0445\u0440\u0430\u043D\u044F\u0442\u044C \u0440\u0443\u0447\u043D\u044B\u0435 \u043F\u0440\u0430\u0432\u043A\u0438 \u0432\u043D\u0443\u0442\u0440\u0438 \u0441\u043F\u0438\u0441\u043A\u0430").setDesc(
      "\u041C\u043E\u0436\u043D\u043E \u043C\u0435\u043D\u044F\u0442\u044C \u043F\u043E\u0440\u044F\u0434\u043E\u043A \u0441\u0442\u0440\u043E\u043A, \u0434\u043E\u043F\u0438\u0441\u044B\u0432\u0430\u0442\u044C \u043F\u043E\u044F\u0441\u043D\u0435\u043D\u0438\u044F \u0440\u044F\u0434\u043E\u043C \u0441\u043E \u0441\u0441\u044B\u043B\u043A\u0430\u043C\u0438, \u0432\u0441\u0442\u0430\u0432\u043B\u044F\u0442\u044C \u0437\u0430\u0433\u043E\u043B\u043E\u0432\u043A\u0438 \u2014 \u043F\u043B\u0430\u0433\u0438\u043D \u0442\u043E\u043B\u044C\u043A\u043E \u0434\u043E\u0431\u0430\u0432\u0438\u0442 \u043D\u043E\u0432\u044B\u0435 \u0444\u0430\u0439\u043B\u044B \u0432 \u043A\u043E\u043D\u0435\u0446 \u0438 \u0443\u0431\u0435\u0440\u0451\u0442 \u0441\u0442\u0440\u043E\u043A\u0438 \u0443\u0434\u0430\u043B\u0451\u043D\u043D\u044B\u0445. \u0412\u044B\u043A\u043B\u044E\u0447\u0438\u0442\u0435, \u0447\u0442\u043E\u0431\u044B \u0441\u043F\u0438\u0441\u043E\u043A \u0432\u0441\u0435\u0433\u0434\u0430 \u043F\u0435\u0440\u0435\u0441\u043E\u0431\u0438\u0440\u0430\u043B\u0441\u044F \u0441 \u0441\u043E\u0440\u0442\u0438\u0440\u043E\u0432\u043A\u043E\u0439. (\u0414\u043B\u044F \u0442\u0430\u0431\u043B\u0438\u0446\u044B \u0432\u0441\u0435\u0433\u0434\u0430 \u043F\u0435\u0440\u0435\u0441\u043E\u0431\u0438\u0440\u0430\u0435\u0442\u0441\u044F.)"
    ).addToggle(
      (t) => t.setValue(s.preserveEdits).onChange(async (v) => {
        s.preserveEdits = v;
        await save();
      })
    );
    new import_obsidian19.Setting(containerEl).setName("\u041F\u0440\u044F\u0442\u0430\u0442\u044C \u0441\u043B\u0443\u0436\u0435\u0431\u043D\u044B\u0435 \u043C\u0435\u0442\u043A\u0438 \u043F\u0440\u0438 \u0440\u0435\u0434\u0430\u043A\u0442\u0438\u0440\u043E\u0432\u0430\u043D\u0438\u0438").setDesc(
      "\u0421\u0442\u0440\u043E\u043A\u0438 \xAB%% folder-hub:start %%\xBB \u0438 \xAB%% folder-hub:end %%\xBB \u043E\u0442\u043C\u0435\u0447\u0430\u044E\u0442, \u0433\u0434\u0435 \u043F\u043B\u0430\u0433\u0438\u043D \u043F\u0438\u0448\u0435\u0442 \u0441\u043F\u0438\u0441\u043E\u043A. \u0412 \u0440\u0435\u0436\u0438\u043C\u0435 \u0447\u0442\u0435\u043D\u0438\u044F \u043E\u043D\u0438 \u043D\u0435 \u0432\u0438\u0434\u043D\u044B \u0432\u0441\u0435\u0433\u0434\u0430; \u0441 \u044D\u0442\u043E\u0439 \u043E\u043F\u0446\u0438\u0435\u0439 \u0438\u0445 \u043D\u0435 \u0432\u0438\u0434\u043D\u043E \u0438 \u0432 \u0440\u0435\u0436\u0438\u043C\u0435 \u0440\u0435\u0434\u0430\u043A\u0442\u0438\u0440\u043E\u0432\u0430\u043D\u0438\u044F (Live Preview). \u0412 \u0440\u0435\u0436\u0438\u043C\u0435 \u0438\u0441\u0445\u043E\u0434\u043D\u043E\u0433\u043E \u043A\u043E\u0434\u0430 \u043E\u043D\u0438 \u0432\u0438\u0434\u043D\u044B."
    ).addToggle(
      (t) => t.setValue(s.hideMarkers).onChange(async (v) => {
        s.hideMarkers = v;
        await save();
        this.plugin.applyEditorExtensions();
      })
    );
    new import_obsidian19.Setting(containerEl).setName("\u0421\u043E\u0440\u0442\u0438\u0440\u043E\u0432\u043A\u0430").addDropdown(
      (d) => d.addOptions({ name: "\u041F\u043E \u0438\u043C\u0435\u043D\u0438", ctime: "\u041F\u043E \u0434\u0430\u0442\u0435 \u0441\u043E\u0437\u0434\u0430\u043D\u0438\u044F", mtime: "\u041F\u043E \u0434\u0430\u0442\u0435 \u0438\u0437\u043C\u0435\u043D\u0435\u043D\u0438\u044F" }).setValue(s.sortBy).onChange(async (v) => {
        s.sortBy = v;
        await save();
      })
    ).addDropdown(
      (d) => d.addOptions({ asc: "\u041F\u043E \u0432\u043E\u0437\u0440\u0430\u0441\u0442\u0430\u043D\u0438\u044E", desc: "\u041F\u043E \u0443\u0431\u044B\u0432\u0430\u043D\u0438\u044E" }).setValue(s.sortOrder).onChange(async (v) => {
        s.sortOrder = v;
        await save();
      })
    );
    new import_obsidian19.Setting(containerEl).setName("\u041F\u043E\u0434\u043F\u0430\u043F\u043A\u0438 \u0441\u043D\u0430\u0447\u0430\u043B\u0430").setDesc("\u0421\u0441\u044B\u043B\u043A\u0438 \u043D\u0430 \u0433\u043B\u0430\u0432\u043D\u044B\u0435 \u0444\u0430\u0439\u043B\u044B \u043F\u043E\u0434\u043F\u0430\u043F\u043E\u043A \u2014 \u0432 \u043D\u0430\u0447\u0430\u043B\u0435 \u0441\u043F\u0438\u0441\u043A\u0430.").addToggle(
      (t) => t.setValue(s.subfoldersFirst).onChange(async (v) => {
        s.subfoldersFirst = v;
        await save();
      })
    );
    new import_obsidian19.Setting(containerEl).setName("\u041A\u0430\u043A\u0438\u0435 \u0444\u0430\u0439\u043B\u044B \u043F\u043E\u043F\u0430\u0434\u0430\u044E\u0442 \u0432 \u0441\u043F\u0438\u0441\u043E\u043A").setHeading();
    new import_obsidian19.Setting(containerEl).setName("\u041D\u0435 \u0442\u043E\u043B\u044C\u043A\u043E \u0437\u0430\u043C\u0435\u0442\u043A\u0438").setDesc("\u0412\u043A\u043B\u044E\u0447\u0430\u0442\u044C \u043A\u0430\u0440\u0442\u0438\u043D\u043A\u0438, PDF, canvas \u0438 \u0442.\u0434. \u0412\u044B\u043A\u043B\u044E\u0447\u0435\u043D\u043E \u2014 \u0442\u043E\u043B\u044C\u043A\u043E .md.").addToggle(
      (t) => t.setValue(s.includeNonMarkdown).onChange(async (v) => {
        s.includeNonMarkdown = v;
        await save();
      })
    );
    new import_obsidian19.Setting(containerEl).setName("\u0418\u0441\u043A\u043B\u044E\u0447\u0438\u0442\u044C \u0440\u0430\u0441\u0448\u0438\u0440\u0435\u043D\u0438\u044F").setDesc("\u0427\u0435\u0440\u0435\u0437 \u0437\u0430\u043F\u044F\u0442\u0443\u044E, \u043D\u0430\u043F\u0440\u0438\u043C\u0435\u0440: png, jpg, pdf").addText(
      (t) => t.setValue(s.excludedExtensions).onChange(async (v) => {
        s.excludedExtensions = v;
        await save();
      })
    );
    new import_obsidian19.Setting(containerEl).setName("\u0421\u0432\u044F\u0437\u044B\u0432\u0430\u0442\u044C \u0441 \u043F\u043E\u0434\u043F\u0430\u043F\u043A\u0430\u043C\u0438").setDesc("\u0414\u043E\u0431\u0430\u0432\u043B\u044F\u0442\u044C \u0441\u0441\u044B\u043B\u043A\u0443 \u043D\u0430 \u0433\u043B\u0430\u0432\u043D\u044B\u0439 \u0444\u0430\u0439\u043B \u043A\u0430\u0436\u0434\u043E\u0439 \u043F\u043E\u0434\u043F\u0430\u043F\u043A\u0438 \u2014 \u0432 \u0433\u0440\u0430\u0444\u0435 \u043F\u043E\u043B\u0443\u0447\u0438\u0442\u0441\u044F \u0434\u0435\u0440\u0435\u0432\u043E: \u041C\u0435\u043D\u044E \u2192 \u041F\u043E\u0434\u043C\u0435\u043D\u044E \u2192 \u0444\u0430\u0439\u043B\u044B.").addToggle(
      (t) => t.setValue(s.linkSubfolderIndexes).onChange(async (v) => {
        s.linkSubfolderIndexes = v;
        await save();
      })
    );
    new import_obsidian19.Setting(containerEl).setName("\u0412\u043A\u043B\u044E\u0447\u0430\u0442\u044C \u0444\u0430\u0439\u043B\u044B \u0438\u0437 \u0432\u043B\u043E\u0436\u0435\u043D\u043D\u044B\u0445 \u043F\u0430\u043F\u043E\u043A").setDesc("\u041F\u0435\u0440\u0435\u0447\u0438\u0441\u043B\u044F\u0442\u044C \u0432 \u0433\u043B\u0430\u0432\u043D\u043E\u043C \u0444\u0430\u0439\u043B\u0435 \u0432\u043E\u043E\u0431\u0449\u0435 \u0432\u0441\u0435 \u0444\u0430\u0439\u043B\u044B, \u0432\u043A\u043B\u044E\u0447\u0430\u044F \u0444\u0430\u0439\u043B\u044B \u043F\u043E\u0434\u043F\u0430\u043F\u043E\u043A \u043B\u044E\u0431\u043E\u0439 \u0433\u043B\u0443\u0431\u0438\u043D\u044B.").addToggle(
      (t) => t.setValue(s.includeNested).onChange(async (v) => {
        s.includeNested = v;
        await save();
      })
    );
    new import_obsidian19.Setting(containerEl).setName("\u0418\u0441\u043A\u043B\u044E\u0447\u0451\u043D\u043D\u044B\u0435 \u043F\u0430\u043F\u043A\u0438").setDesc("\u041F\u043E \u043E\u0434\u043D\u043E\u0439 \u043D\u0430 \u0441\u0442\u0440\u043E\u043A\u0443 (\u043F\u0443\u0442\u044C \u043E\u0442 \u043A\u043E\u0440\u043D\u044F \u0445\u0440\u0430\u043D\u0438\u043B\u0438\u0449\u0430). \u0412 \u043D\u0438\u0445 \u0438 \u0438\u0445 \u043F\u043E\u0434\u043F\u0430\u043F\u043A\u0430\u0445 \u0433\u043B\u0430\u0432\u043D\u044B\u0435 \u0444\u0430\u0439\u043B\u044B \u043D\u0435 \u0441\u043E\u0437\u0434\u0430\u044E\u0442\u0441\u044F.").addTextArea((t) => {
      t.setPlaceholder("Templates\nAttachments").setValue(s.excludedFolders).onChange(async (v) => {
        s.excludedFolders = v;
        await save();
      });
      t.inputEl.rows = 4;
    });
    new import_obsidian19.Setting(containerEl).setName("\u0412\u044B\u0434\u0435\u043B\u0435\u043D\u0438\u0435 \u0433\u043B\u0430\u0432\u043D\u043E\u0433\u043E \u0444\u0430\u0439\u043B\u0430").setHeading();
    new import_obsidian19.Setting(containerEl).setName("\u0412\u044B\u0434\u0435\u043B\u044F\u0442\u044C \u0432 \u043F\u0440\u043E\u0432\u043E\u0434\u043D\u0438\u043A\u0435 \u0444\u0430\u0439\u043B\u043E\u0432").addToggle(
      (t) => t.setValue(s.highlightEnabled).onChange(async (v) => {
        s.highlightEnabled = v;
        await save();
      })
    );
    new import_obsidian19.Setting(containerEl).setName("\u0426\u0432\u0435\u0442").setDesc("\u0418\u0441\u043F\u043E\u043B\u044C\u0437\u0443\u0435\u0442\u0441\u044F \u0432 \u043F\u0440\u043E\u0432\u043E\u0434\u043D\u0438\u043A\u0435, \u0432 \u0437\u0430\u0433\u043E\u043B\u043E\u0432\u043A\u0435 \u0437\u0430\u043C\u0435\u0442\u043A\u0438 \u0438 \u0434\u043B\u044F \u0433\u0440\u0443\u043F\u043F\u044B \u0432 \u0433\u0440\u0430\u0444\u0435.").addColorPicker(
      (c) => c.setValue(s.highlightColor).onChange(async (v) => {
        s.highlightColor = v;
        await save();
      })
    );
    new import_obsidian19.Setting(containerEl).setName("\u0417\u043D\u0430\u0447\u043E\u043A").setDesc("\u0421\u0438\u043C\u0432\u043E\u043B \u043F\u0435\u0440\u0435\u0434 \u0438\u043C\u0435\u043D\u0435\u043C \u0433\u043B\u0430\u0432\u043D\u043E\u0433\u043E \u0444\u0430\u0439\u043B\u0430 (\u2605, \u{1F4CC}, \u{1F5C2}, \u25C6 \u2026). \u041F\u0443\u0441\u0442\u043E \u2014 \u0431\u0435\u0437 \u0437\u043D\u0430\u0447\u043A\u0430.").addText(
      (t) => t.setValue(s.highlightIcon).onChange(async (v) => {
        s.highlightIcon = v;
        await save();
      })
    );
    new import_obsidian19.Setting(containerEl).setName("\u0416\u0438\u0440\u043D\u044B\u0439 \u0448\u0440\u0438\u0444\u0442").addToggle(
      (t) => t.setValue(s.highlightBold).onChange(async (v) => {
        s.highlightBold = v;
        await save();
      })
    );
    new import_obsidian19.Setting(containerEl).setName("\u041F\u043E\u0434\u043A\u0440\u0430\u0448\u0438\u0432\u0430\u0442\u044C \u0438 \u0441\u0430\u043C\u0443 \u043F\u0430\u043F\u043A\u0443").setDesc("\u041F\u0430\u043F\u043A\u0438, \u0432 \u043A\u043E\u0442\u043E\u0440\u044B\u0445 \u0435\u0441\u0442\u044C \u0433\u043B\u0430\u0432\u043D\u044B\u0439 \u0444\u0430\u0439\u043B, \u0442\u043E\u0436\u0435 \u043E\u043A\u0440\u0430\u0448\u0438\u0432\u0430\u044E\u0442\u0441\u044F.").addToggle(
      (t) => t.setValue(s.highlightFolders).onChange(async (v) => {
        s.highlightFolders = v;
        await save();
      })
    );
    new import_obsidian19.Setting(containerEl).setName("\u0426\u0432\u0435\u0442 \u0432 \u0433\u0440\u0430\u0444\u0435").setDesc("\u0414\u043E\u0431\u0430\u0432\u0438\u0442\u044C \u0432 \u0433\u0440\u0430\u0444 \u0446\u0432\u0435\u0442\u043E\u0432\u0443\u044E \u0433\u0440\u0443\u043F\u043F\u0443 tag:#<\u0442\u0435\u0433> \u0432\u044B\u0431\u0440\u0430\u043D\u043D\u043E\u0433\u043E \u0446\u0432\u0435\u0442\u0430 \u2014 \u0433\u043B\u0430\u0432\u043D\u044B\u0435 \u0444\u0430\u0439\u043B\u044B \u0431\u0443\u0434\u0443\u0442 \u0432\u044B\u0434\u0435\u043B\u0435\u043D\u044B \u0432 \u0433\u0440\u0430\u0444\u0435.").addButton(
      (b) => b.setButtonText("\u0414\u043E\u0431\u0430\u0432\u0438\u0442\u044C \u0432 \u0433\u0440\u0430\u0444").onClick(() => this.plugin.addGraphColorGroup())
    );
    new import_obsidian19.Setting(containerEl).setName("\u0414\u0435\u0439\u0441\u0442\u0432\u0438\u044F").setHeading();
    new import_obsidian19.Setting(containerEl).setName("\u0421\u043E\u0437\u0434\u0430\u0442\u044C \u0433\u043B\u0430\u0432\u043D\u044B\u0435 \u0444\u0430\u0439\u043B\u044B \u0432\u043E \u0432\u0441\u0435\u0445 \u0441\u0443\u0449\u0435\u0441\u0442\u0432\u0443\u044E\u0449\u0438\u0445 \u043F\u0430\u043F\u043A\u0430\u0445").addButton((b) => b.setButtonText("\u0421\u043E\u0437\u0434\u0430\u0442\u044C").onClick(() => this.plugin.createAll()));
    new import_obsidian19.Setting(containerEl).setName("\u041F\u0435\u0440\u0435\u0441\u0442\u0440\u043E\u0438\u0442\u044C \u0432\u0441\u0435 \u0433\u043B\u0430\u0432\u043D\u044B\u0435 \u0444\u0430\u0439\u043B\u044B").setDesc("\u041F\u0440\u0438\u043C\u0435\u043D\u0438\u0442\u044C \u043D\u043E\u0432\u0443\u044E \u0440\u0430\u0441\u043A\u043B\u0430\u0434\u043A\u0443/\u0441\u043E\u0440\u0442\u0438\u0440\u043E\u0432\u043A\u0443 \u043A\u043E \u0432\u0441\u0435\u043C. \u0420\u0443\u0447\u043D\u044B\u0435 \u043F\u0440\u0430\u0432\u043A\u0438 \u0432\u043D\u0443\u0442\u0440\u0438 \u0441\u043F\u0438\u0441\u043A\u0430 \u0431\u0443\u0434\u0443\u0442 \u0441\u0431\u0440\u043E\u0448\u0435\u043D\u044B (\u0442\u0435\u043A\u0441\u0442 \u0432\u043D\u0435 \u0441\u043F\u0438\u0441\u043A\u0430 \u043D\u0435 \u0442\u0440\u043E\u0433\u0430\u0435\u0442\u0441\u044F).").addButton(
      (b) => b.setButtonText("\u041F\u0435\u0440\u0435\u0441\u0442\u0440\u043E\u0438\u0442\u044C").setWarning().onClick(async () => {
        await this.plugin.updateAll(true);
      })
    );
  }
  /** Письмо: счётчик слов и сценка. */
  tabWriting(containerEl) {
    const s = this.plugin.settings;
    const save = () => this.plugin.saveSettings();
    new import_obsidian19.Setting(containerEl).setName("\u0421\u0447\u0451\u0442\u0447\u0438\u043A \u0441\u043B\u043E\u0432 \u0438 \u043A\u0430\u043B\u0435\u043D\u0434\u0430\u0440\u044C").setHeading();
    new import_obsidian19.Setting(containerEl).setName("\u0421\u0447\u0438\u0442\u0430\u0442\u044C \u0441\u043B\u043E\u0432\u0430 \u0437\u0430 \u0434\u0435\u043D\u044C").setDesc(
      "\u0423\u0447\u0438\u0442\u044B\u0432\u0430\u044E\u0442\u0441\u044F \u0441\u043B\u043E\u0432\u0430, \u043A\u043E\u0442\u043E\u0440\u044B\u0435 \u0432\u044B \u043F\u0438\u0448\u0435\u0442\u0435 \u0432 \u043E\u0442\u043A\u0440\u044B\u0442\u043E\u0439 \u0437\u0430\u043C\u0435\u0442\u043A\u0435. \u0418\u0437\u043C\u0435\u043D\u0435\u043D\u0438\u044F \u043E\u0442 \u0441\u0438\u043D\u0445\u0440\u043E\u043D\u0438\u0437\u0430\u0446\u0438\u0438 \u0438 \u0434\u0440\u0443\u0433\u0438\u0445 \u043F\u043B\u0430\u0433\u0438\u043D\u043E\u0432 \u043D\u0435 \u0441\u0447\u0438\u0442\u0430\u044E\u0442\u0441\u044F. \u041A\u0430\u043B\u0435\u043D\u0434\u0430\u0440\u044C \u043E\u0442\u043A\u0440\u044B\u0432\u0430\u0435\u0442\u0441\u044F \u0437\u043D\u0430\u0447\u043A\u043E\u043C \u{1F4C5} \u043D\u0430 \u0431\u043E\u043A\u043E\u0432\u043E\u0439 \u043B\u0435\u043D\u0442\u0435 \u0438\u043B\u0438 \u043A\u043E\u043C\u0430\u043D\u0434\u043E\u0439 \xAB\u041E\u0442\u043A\u0440\u044B\u0442\u044C \u043A\u0430\u043B\u0435\u043D\u0434\u0430\u0440\u044C \u0438 \u0441\u0447\u0451\u0442\u0447\u0438\u043A \u0441\u043B\u043E\u0432\xBB."
    ).addToggle(
      (t) => t.setValue(s.wordCountEnabled).onChange(async (v) => {
        s.wordCountEnabled = v;
        await save();
      })
    );
    new import_obsidian19.Setting(containerEl).setName("\u0426\u0435\u043B\u044C \u043D\u0430 \u0434\u0435\u043D\u044C (\u0441\u043B\u043E\u0432)").setDesc("0 \u2014 \u0431\u0435\u0437 \u0446\u0435\u043B\u0438.").addText((t) => {
      t.inputEl.type = "number";
      t.inputEl.min = "0";
      t.setValue(String(s.dailyGoal)).onChange(async (v) => {
        const n = Math.max(0, Math.floor(Number(v)) || 0);
        s.dailyGoal = n;
        await save();
      });
    });
    new import_obsidian19.Setting(containerEl).setName("\u041C\u0435\u043D\u0437\u0443\u0440\u043A\u0438 \u0432 \xAB\u041F\u043E\u0441\u043B\u0435\u0434\u043D\u0438\u0445 7 \u0434\u043D\u044F\u0445\xBB").setDesc("\u0412\u043C\u0435\u0441\u0442\u043E \u0441\u0442\u043E\u043B\u0431\u0438\u043A\u043E\u0432 \u2014 \u043F\u0438\u043A\u0441\u0435\u043B\u044C\u043D\u044B\u0435 \u0441\u0442\u0435\u043A\u043B\u044F\u043D\u043D\u044B\u0435 \u043C\u0435\u043D\u0437\u0443\u0440\u043A\u0438 \u0441 \u0434\u0435\u043B\u0435\u043D\u0438\u044F\u043C\u0438: \u0436\u0438\u0434\u043A\u043E\u0441\u0442\u044C \u043D\u0430\u043B\u0438\u0442\u0430 \u043F\u043E \u0447\u0438\u0441\u043B\u0443 \u0441\u043B\u043E\u0432 \u0437\u0430 \u0434\u0435\u043D\u044C, \u043F\u043E \u043D\u0435\u0439 \u0438\u0434\u0451\u0442 \u0440\u044F\u0431\u044C, \u043F\u043E\u0434\u043D\u0438\u043C\u0430\u044E\u0442\u0441\u044F \u043F\u0443\u0437\u044B\u0440\u044C\u043A\u0438; \u043A\u043E\u0433\u0434\u0430 \u0446\u0435\u043B\u044C \u0434\u043D\u044F \u0432\u044B\u043F\u043E\u043B\u043D\u0435\u043D\u0430 \u2014 \u043F\u0435\u043D\u0430 \u0438 \u0431\u043E\u043B\u044C\u0448\u0435 \u043F\u0443\u0437\u044B\u0440\u044C\u043A\u043E\u0432. \u041D\u0430\u0432\u0435\u0434\u0438\u0442\u0435 \u043A\u0443\u0440\u0441\u043E\u0440 \u2014 \u0436\u0438\u0434\u043A\u043E\u0441\u0442\u044C \u043F\u043B\u0435\u0441\u043D\u0451\u0442.").addToggle(
      (t) => t.setValue(s.weekBeakers).onChange(async (v) => {
        s.weekBeakers = v;
        await save();
      })
    );
    const colorSetting = new import_obsidian19.Setting(containerEl).setName("\u0426\u0432\u0435\u0442 \u0436\u0438\u0434\u043A\u043E\u0441\u0442\u0438").setDesc("\u0414\u043B\u044F \u043C\u0435\u043D\u0437\u0443\u0440\u043E\u043A \u0438 \u043F\u0440\u043E\u0431\u0438\u0440\u043E\u043A \u0443\u0440\u043E\u0432\u043D\u044F \u0432\u0435\u0442\u043E\u043A. \u041F\u043E \u0443\u043C\u043E\u043B\u0447\u0430\u043D\u0438\u044E \u2014 \u0433\u043B\u0430\u0432\u043D\u044B\u0439 (\u0430\u043A\u0446\u0435\u043D\u0442\u043D\u044B\u0439) \u0446\u0432\u0435\u0442 Obsidian; \u043A\u043D\u043E\u043F\u043A\u0430 \u21BA \u0432\u043E\u0437\u0432\u0440\u0430\u0449\u0430\u0435\u0442 \u0435\u0433\u043E.");
    colorSetting.addColorPicker(
      (c) => c.setValue(s.liquidColor || "#8a5cf5").onChange(async (v) => {
        s.liquidColor = v;
        await save();
        this.plugin.levels.refreshViews();
      })
    );
    colorSetting.addExtraButton(
      (b) => b.setIcon("rotate-ccw").setTooltip("\u0426\u0432\u0435\u0442 Obsidian").onClick(async () => {
        s.liquidColor = "";
        await save();
        this.plugin.levels.refreshViews();
        this.display();
      })
    );
    new import_obsidian19.Setting(containerEl).setName("\u0420\u0430\u0437\u043D\u044B\u0435 \u0446\u0432\u0435\u0442\u0430 \u043F\u043E \u0434\u043D\u044F\u043C").setDesc("\u0423 \u043A\u0430\u0436\u0434\u043E\u0433\u043E \u0434\u043D\u044F \u0441\u0432\u043E\u044F \u0436\u0438\u0434\u043A\u043E\u0441\u0442\u044C: \u0446\u0432\u0435\u0442 \u043F\u043E\u0432\u043E\u0440\u0430\u0447\u0438\u0432\u0430\u0435\u0442\u0441\u044F \u043F\u043E \u043A\u0440\u0443\u0433\u0443 \u043E\u0442\u0442\u0435\u043D\u043A\u043E\u0432 \u043E\u0442 \u0432\u044B\u0431\u0440\u0430\u043D\u043D\u043E\u0433\u043E, \u0443 \u0441\u0435\u0433\u043E\u0434\u043D\u044F\u0448\u043D\u0435\u0433\u043E \u2014 \u0441\u0430\u043C \u0432\u044B\u0431\u0440\u0430\u043D\u043D\u044B\u0439.").addToggle(
      (t) => t.setValue(s.liquidRainbow).onChange(async (v) => {
        s.liquidRainbow = v;
        await save();
      })
    );
    new import_obsidian19.Setting(containerEl).setName("\u041F\u043E\u043A\u0430\u0437\u044B\u0432\u0430\u0442\u044C \u0432 \u0441\u0442\u0440\u043E\u043A\u0435 \u0441\u043E\u0441\u0442\u043E\u044F\u043D\u0438\u044F").setDesc("\u0422\u043E\u043B\u044C\u043A\u043E \u043D\u0430 \u043A\u043E\u043C\u043F\u044C\u044E\u0442\u0435\u0440\u0435: \xAB\u270D 342 / 500\xBB \u0432\u043D\u0438\u0437\u0443 \u043E\u043A\u043D\u0430.").addToggle(
      (t) => t.setValue(s.showStatusBar).onChange(async (v) => {
        s.showStatusBar = v;
        await save();
      })
    );
    new import_obsidian19.Setting(containerEl).setName("\u0421\u0446\u0435\u043D\u043A\u0430 \u0432 \u043A\u0430\u043B\u0435\u043D\u0434\u0430\u0440\u0435").setHeading();
    new import_obsidian19.Setting(containerEl).setName("ASCII-\u0441\u0446\u0435\u043D\u043A\u0430 \u0432 \u043A\u0430\u043B\u0435\u043D\u0434\u0430\u0440\u0435").setDesc("\u0416\u0438\u0432\u0430\u044F \u043A\u0430\u0440\u0442\u0438\u043D\u043A\u0430 \u0438\u0437 \u0441\u0438\u043C\u0432\u043E\u043B\u043E\u0432 \u0441 \u043F\u043E\u0434\u0431\u0430\u0434\u0440\u0438\u0432\u0430\u044E\u0449\u0435\u0439 \u0444\u0440\u0430\u0437\u043E\u0439. \xAB\u0410\u0432\u0442\u043E\xBB \u0441\u0430\u043C\u0430 \u0432\u044B\u0431\u0438\u0440\u0430\u0435\u0442 \u043F\u043E \u0442\u043E\u043C\u0443, \u043A\u0430\u043A \u0438\u0434\u0443\u0442 \u0434\u0435\u043B\u0430: \u0440\u043E\u0441\u0442\u043E\u043A \u2014 \u0434\u0435\u043D\u044C \u0435\u0449\u0451 \u043D\u0435 \u043D\u0430\u0447\u0430\u0442, \u0441\u043E\u0432\u0430 \u2014 \u043F\u0438\u0448\u0435\u0448\u044C, \u043A\u043E\u0441\u0442\u0451\u0440 \u2014 \u0441\u0435\u0440\u0438\u044F \u043E\u0442 \u0442\u0440\u0451\u0445 \u0434\u043D\u0435\u0439 \u0438 \u0446\u0435\u043B\u044C \u0432\u044B\u043F\u043E\u043B\u043D\u0435\u043D\u0430. \u0415\u0451 \u0436\u0435 \u043C\u043E\u0436\u043D\u043E \u0432\u0441\u0442\u0430\u0432\u0438\u0442\u044C \u0432 \u043B\u044E\u0431\u0443\u044E \u0437\u0430\u043C\u0435\u0442\u043A\u0443 \u0431\u043B\u043E\u043A\u043E\u043C ```obsorg-ascii```.").addDropdown(
      (d) => d.addOptions({ auto: "\u0410\u0432\u0442\u043E", owl: "\u0421\u043E\u0432\u0430-\u043F\u0438\u0441\u0430\u0440\u044C", plant: "\u0420\u043E\u0441\u0442\u043E\u043A", fire: "\u041A\u043E\u0441\u0442\u0451\u0440 \u0441\u0435\u0440\u0438\u0438", off: "\u041D\u0435 \u043F\u043E\u043A\u0430\u0437\u044B\u0432\u0430\u0442\u044C" }).setValue(s.asciiScene).onChange(async (v) => {
        s.asciiScene = v;
        await save();
      })
    );
    new import_obsidian19.Setting(containerEl).setName("\u0421\u043F\u0443\u0442\u043D\u0438\u043A \u043F\u0438\u0441\u0430\u0440\u044F").setDesc("\u041A\u0442\u043E \u0441\u0438\u0434\u0438\u0442 \u0432 \u0441\u0446\u0435\u043D\u043A\u0435 \u0432\u043C\u0435\u0441\u0442\u043E \u0441\u043E\u0432\u044B. \u0423 \u043A\u0430\u0436\u0434\u043E\u0433\u043E \u0441\u0432\u043E\u0439 \u0444\u043E\u043D: \u043D\u043E\u0447\u043D\u043E\u0439 \u043B\u0435\u0441, \u043A\u043B\u0430\u0434\u0431\u0438\u0449\u0435, \u0441\u043A\u0430\u043B\u044B, \u043A\u0440\u0443\u0433 \u043F\u0440\u0438\u0437\u044B\u0432\u0430, \u043B\u0443\u0433 \u0443 \u0447\u0430\u0441\u0442\u043E\u043A\u043E\u043B\u0430, \u0448\u0430\u0445\u0442\u0430. \u041D\u0430\u0441\u0442\u0440\u043E\u0435\u043D\u0438\u0435 \u0438 \u0444\u0440\u0430\u0437\u044B \u0442\u043E\u0436\u0435 \u0441\u0432\u043E\u0438.").addDropdown(
      (d) => d.addOptions(COMPANIONS).setValue(s.companion).onChange(async (v) => {
        s.companion = v;
        await save();
      })
    );
    new import_obsidian19.Setting(containerEl).setName("\u0421\u0442\u0438\u043B\u044C \u0441\u0446\u0435\u043D\u043A\u0438").setDesc("\u0422\u0430 \u0436\u0435 \u0441\u0446\u0435\u043D\u043A\u0430 \u0441\u043E \u0441\u043F\u0443\u0442\u043D\u0438\u043A\u043E\u043C (\u0438 \u0441\u043E\u0432\u043E\u0439) \u2014 \u0441\u0438\u043C\u0432\u043E\u043B\u0430\u043C\u0438 \u0438\u043B\u0438 \u043F\u0438\u043A\u0441\u0435\u043B\u044C-\u0430\u0440\u0442\u043E\u043C: \u0441\u0442\u0443\u043F\u0435\u043D\u0447\u0430\u0442\u044B\u0435 \u0442\u0435\u043D\u0438 \u0441 \u0434\u0438\u0437\u0435\u0440\u0438\u043D\u0433\u043E\u043C \u0438 \u043C\u0435\u0434\u043B\u0435\u043D\u043D\u044B\u0439 \u0431\u043B\u0438\u043A \u043F\u043E \u0441\u0432\u0435\u0442\u043B\u044B\u043C \u043C\u0435\u0441\u0442\u0430\u043C. \u0420\u043E\u0441\u0442\u043E\u043A \u0438 \u043C\u0430\u043B\u0435\u043D\u044C\u043A\u0438\u0439 \u043A\u043E\u0441\u0442\u0451\u0440 \u043E\u0441\u0442\u0430\u044E\u0442\u0441\u044F \u0441\u0438\u043C\u0432\u043E\u043B\u0430\u043C\u0438. \u0412 \u0437\u0430\u043C\u0435\u0442\u043A\u0435: \u0441\u0442\u0440\u043E\u043A\u0430 \xAB\u0441\u0442\u0438\u043B\u044C: \u043F\u0438\u043A\u0441\u0435\u043B\u044C\xBB \u0432 \u0431\u043B\u043E\u043A\u0435 ```obsorg-ascii```.").addDropdown(
      (d) => d.addOptions({ ascii: "ASCII \u2014 \u0441\u0438\u043C\u0432\u043E\u043B\u044B", pixel: "\u041F\u0438\u043A\u0441\u0435\u043B\u044C-\u0430\u0440\u0442" }).setValue(s.companionStyle).onChange(async (v) => {
        s.companionStyle = v;
        await save();
      })
    );
    new import_obsidian19.Setting(containerEl).setName("\u0420\u0430\u0437\u043C\u0435\u0440 \u043F\u0438\u043A\u0441\u0435\u043B\u044F").setDesc("\u0414\u043B\u044F \u043F\u0438\u043A\u0441\u0435\u043B\u044C-\u0430\u0440\u0442\u0430 \u0441\u043F\u0443\u0442\u043D\u0438\u043A\u0430 \u0438 \u043A\u043E\u0441\u0442\u0440\u0430 \u0442\u0440\u0435\u043D\u0438\u0440\u043E\u0432\u043E\u043A. \u041A\u0440\u0443\u043F\u043D\u044B\u0435 \u2014 \u0433\u0440\u0443\u0431\u043E \u0438 \u0438\u0437\u0434\u0430\u043B\u0435\u043A\u0430 \u0447\u0438\u0442\u0430\u0435\u043C\u043E, \u043C\u0435\u043B\u043A\u0438\u0435 \u2014 \u0431\u043E\u043B\u044C\u0448\u0435 \u0434\u0435\u0442\u0430\u043B\u0435\u0439 (\u043B\u0438\u0446\u043E, \u0441\u043A\u043B\u0430\u0434\u043A\u0438, \u043F\u043B\u0430\u043C\u044F).").addDropdown(
      (d) => d.addOptions(PIXEL_SIZES).setValue(s.pixelSize).onChange(async (v) => {
        s.pixelSize = v;
        await save();
      })
    );
    new import_obsidian19.Setting(containerEl).setName("\u042D\u0444\u0444\u0435\u043A\u0442 \u0444\u0440\u0430\u0437").setDesc("\u041A\u0430\u043A \u043F\u043E\u044F\u0432\u043B\u044F\u044E\u0442\u0441\u044F \u0444\u0440\u0430\u0437\u044B \u043F\u043E\u0434 \u0441\u0446\u0435\u043D\u043A\u0430\u043C\u0438 (\u043F\u0438\u0441\u0430\u0440\u044C \u0438 \u043A\u043E\u0441\u0442\u0451\u0440 \u0442\u0440\u0435\u043D\u0438\u0440\u043E\u0432\u043E\u043A). \xAB\u0413\u043B\u044E\u043A\xBB \u2014 \u0442\u0435\u043A\u0441\u0442 \u043F\u0440\u043E\u044F\u0432\u043B\u044F\u0435\u0442\u0441\u044F \u0438\u0437 \u043C\u0443\u0441\u043E\u0440\u043D\u044B\u0445 \u0441\u0438\u043C\u0432\u043E\u043B\u043E\u0432 \u0438 \u0438\u043D\u043E\u0433\u0434\u0430 \u043A\u043E\u0440\u043E\u0442\u043A\u043E \u0441\u0431\u043E\u0438\u0442. \u0411\u0435\u0437 \u0430\u043D\u0438\u043C\u0430\u0446\u0438\u0439 \u0444\u0440\u0430\u0437\u0430 \u043F\u043E\u043A\u0430\u0437\u044B\u0432\u0430\u0435\u0442\u0441\u044F \u0441\u0440\u0430\u0437\u0443.").addDropdown(
      (d) => d.addOptions({ glitch: "\u0413\u043B\u044E\u043A", type: "\u041F\u0435\u0447\u0430\u0442\u043D\u0430\u044F \u043C\u0430\u0448\u0438\u043D\u043A\u0430", none: "\u0421\u0440\u0430\u0437\u0443" }).setValue(s.phraseFx).onChange(async (v) => {
        s.phraseFx = v;
        await save();
      })
    );
    new import_obsidian19.Setting(containerEl).setName("\u0412\u0438\u0434\u0436\u0435\u0442\u044B \u043D\u0430 \u0440\u0430\u0431\u043E\u0447\u0435\u043C \u0441\u0442\u043E\u043B\u0435 (Android)").setDesc("\u041D\u0430 \u0442\u0435\u043B\u0435\u0444\u043E\u043D\u0435 \u043F\u043B\u0430\u0433\u0438\u043D \u043F\u0438\u0448\u0435\u0442 \u043D\u0435\u0431\u043E\u043B\u044C\u0448\u043E\u0439 \u0444\u0430\u0439\u043B widget.json \u0432 \u0441\u0432\u043E\u044E \u043F\u0430\u043F\u043A\u0443, \u0430 \u043F\u0440\u0438\u043B\u043E\u0436\u0435\u043D\u0438\u0435 \xABObsOrg \u0412\u0438\u0434\u0436\u0435\u0442\u044B\xBB \u043F\u043E\u043A\u0430\u0437\u044B\u0432\u0430\u0435\u0442 \u0438\u0437 \u043D\u0435\u0433\u043E \u043A\u043E\u0441\u0442\u0451\u0440 \u0442\u0440\u0435\u043D\u0438\u0440\u043E\u0432\u043E\u043A \u0438 \u043A\u0430\u043B\u0435\u043D\u0434\u0430\u0440\u044C \u043D\u0430 \u0440\u0430\u0431\u043E\u0447\u0435\u043C \u0441\u0442\u043E\u043B\u0435. APK \u043B\u0435\u0436\u0438\u0442 \u0432 \u0440\u0435\u043B\u0438\u0437\u0430\u0445 \u043D\u0430 GitHub. \u041D\u0430 \u043A\u043E\u043C\u043F\u044C\u044E\u0442\u0435\u0440\u0435 \u043D\u0438\u0447\u0435\u0433\u043E \u043D\u0435 \u0434\u0435\u043B\u0430\u0435\u0442.").addToggle(
      (t) => t.setValue(s.widgetExport).onChange(async (v) => {
        s.widgetExport = v;
        await save();
        if (v) this.plugin.widgets.soon(500);
      })
    );
    new import_obsidian19.Setting(containerEl).setName("\u0421\u0442\u0430\u0442\u0438\u0441\u0442\u0438\u043A\u0430").setHeading();
    let armed = false;
    new import_obsidian19.Setting(containerEl).setName("\u0421\u0431\u0440\u043E\u0441\u0438\u0442\u044C \u0441\u0442\u0430\u0442\u0438\u0441\u0442\u0438\u043A\u0443 \u0441\u043B\u043E\u0432").setDesc("\u0423\u0434\u0430\u043B\u044F\u0435\u0442 \u0438\u0441\u0442\u043E\u0440\u0438\u044E \u043F\u043E \u0432\u0441\u0435\u043C \u0434\u043D\u044F\u043C. \u0417\u0430\u043C\u0435\u0442\u043A\u0438 \u043D\u0435 \u0437\u0430\u0442\u0440\u0430\u0433\u0438\u0432\u0430\u044E\u0442\u0441\u044F.").addButton(
      (b) => b.setButtonText("\u0421\u0431\u0440\u043E\u0441\u0438\u0442\u044C").onClick(async () => {
        if (!armed) {
          armed = true;
          b.setButtonText("\u0422\u043E\u0447\u043D\u043E \u0441\u0431\u0440\u043E\u0441\u0438\u0442\u044C?").setWarning();
          window.setTimeout(() => {
            armed = false;
            b.setButtonText("\u0421\u0431\u0440\u043E\u0441\u0438\u0442\u044C").buttonEl.removeClass("mod-warning");
          }, 4e3);
          return;
        }
        armed = false;
        await this.plugin.resetStats();
        b.setButtonText("\u0421\u0431\u0440\u043E\u0448\u0435\u043D\u043E \u2713").buttonEl.removeClass("mod-warning");
      })
    );
  }
  /** Здоровье: тренировки, вес, питание. */
  tabHealth(containerEl) {
    const s = this.plugin.settings;
    const save = () => this.plugin.saveSettings();
    new import_obsidian19.Setting(containerEl).setName("\u0422\u0440\u0435\u043D\u0438\u0440\u043E\u0432\u043A\u0438").setHeading();
    new import_obsidian19.Setting(containerEl).setName("\u0421\u0447\u0438\u0442\u0430\u0442\u044C \u0442\u0440\u0435\u043D\u0438\u0440\u043E\u0432\u043A\u0438 \u0438\u0437 \u0437\u0430\u043C\u0435\u0442\u043E\u043A \u0434\u043D\u044F").setDesc("\u0421\u0442\u0440\u043E\u043A\u0438 \u0432\u0438\u0434\u0430 \xAB- \u041E\u0442\u0436\u0438\u043C\u0430\u043D\u0438\u044F: \u0417\u0430\u0445\u043E\u0434\u043E\u0432 3 \u043F\u043E 15\xBB, \xAB- \u041F\u0440\u0438\u0441\u0435\u0434\u0430\u043D\u0438\u044F: 4x20 \xB7 40 \u043A\u0433\xBB, \xAB- \u041F\u043B\u0430\u043D\u043A\u0430: 3 \u043F\u043E 60 \u0441\u0435\u043A\xBB, \xAB- \u0411\u0435\u0433: 5 \u043A\u043C\xBB \u0432 \u0437\u0430\u043C\u0435\u0442\u043A\u0430\u0445 \u0434\u043D\u044F \u043F\u043E\u043F\u0430\u0434\u0430\u044E\u0442 \u0432 \u0441\u0442\u0430\u0442\u0438\u0441\u0442\u0438\u043A\u0443, \u043A\u0430\u043B\u0435\u043D\u0434\u0430\u0440\u044C \u0438 \u0442\u0435\u0440\u043C\u0438\u043D\u0430\u043B (\u0432\u043A\u043B\u0430\u0434\u043A\u0430 \u0422\u0420\u0415\u041D).").addToggle(
      (t) => t.setValue(s.workoutsEnabled).onChange(async (v) => {
        s.workoutsEnabled = v;
        await save();
      })
    );
    new import_obsidian19.Setting(containerEl).setName("\u0417\u0430\u0433\u043E\u043B\u043E\u0432\u043E\u043A \u0440\u0430\u0437\u0434\u0435\u043B\u0430 \u0442\u0440\u0435\u043D\u0438\u0440\u043E\u0432\u043A\u0438").setDesc("\u041F\u043E\u0434 \u044D\u0442\u0438\u043C \u0437\u0430\u0433\u043E\u043B\u043E\u0432\u043A\u043E\u043C (## \u0422\u0440\u0435\u043D\u0438\u0440\u043E\u0432\u043A\u0430) \u0437\u0430\u0441\u0447\u0438\u0442\u044B\u0432\u0430\u044E\u0442\u0441\u044F \u0438 \u043A\u043E\u0440\u043E\u0442\u043A\u0438\u0435 \u0437\u0430\u043F\u0438\u0441\u0438: \xAB\u041F\u0440\u0435\u0441\u0441: 50\xBB, \xAB\u0421\u043A\u0430\u043A\u0430\u043B\u043A\u0430: 1:30\xBB, \xAB\u041E\u0442\u0436\u0438\u043C\u0430\u043D\u0438\u044F: 15, 12, 10\xBB. \u0421\u044E\u0434\u0430 \u0436\u0435 \u043A\u043D\u043E\u043F\u043A\u0430 \xAB\u0422\u0440\u0435\u043D\u0438\u0440\u043E\u0432\u043A\u0430\xBB \u0434\u043E\u043F\u0438\u0441\u044B\u0432\u0430\u0435\u0442 \u0441\u0442\u0440\u043E\u043A\u0438. \u0417\u0430\u0433\u043E\u043B\u043E\u0432\u043A\u0438 \u0441\u043E \u0441\u043B\u043E\u0432\u0430\u043C\u0438 \xAB\u0441\u043F\u043E\u0440\u0442\xBB, \xAB\u0437\u0430\u043B\xBB, \xAB\u0443\u043F\u0440\u0430\u0436\u043D\u0435\u043D\u0438\u044F\xBB \u0442\u043E\u0436\u0435 \u043F\u043E\u0434\u0445\u043E\u0434\u044F\u0442.").addText(
      (t) => t.setPlaceholder("\u0422\u0440\u0435\u043D\u0438\u0440\u043E\u0432\u043A\u0430").setValue(s.workoutHeading).onChange(async (v) => {
        s.workoutHeading = v.trim() || "\u0422\u0440\u0435\u043D\u0438\u0440\u043E\u0432\u043A\u0430";
        await save();
      })
    );
    new import_obsidian19.Setting(containerEl).setName("\u0414\u043D\u0435\u0439 \u043E\u0442\u0434\u044B\u0445\u0430 \u0431\u0435\u0437 \u043F\u043E\u0442\u0435\u0440\u0438 \u0441\u0435\u0440\u0438\u0438").setDesc("\u0421\u043A\u043E\u043B\u044C\u043A\u043E \u0434\u043D\u0435\u0439 \u043C\u043E\u0436\u043D\u043E \u043F\u0440\u043E\u043F\u0443\u0441\u0442\u0438\u0442\u044C \u043C\u0435\u0436\u0434\u0443 \u0442\u0440\u0435\u043D\u0438\u0440\u043E\u0432\u043A\u0430\u043C\u0438, \u0447\u0442\u043E\u0431\u044B \u043A\u043E\u0441\u0442\u0451\u0440 \u043D\u0435 \u043F\u043E\u0433\u0430\u0441.").addSlider(
      (sl) => sl.setLimits(0, 6, 1).setValue(s.workoutRest).setDynamicTooltip().onChange(async (v) => {
        s.workoutRest = v;
        await save();
      })
    );
    new import_obsidian19.Setting(containerEl).setName("\u0420\u0442\u0443\u0442\u043D\u0430\u044F \u0440\u044F\u0431\u044C \u0432 \xAB\u0410\u043A\u0442\u0438\u0432\u043D\u043E\u0441\u0442\u0438\xBB").setDesc(
      "\u0421\u0435\u0442\u043A\u0430 \u0430\u043A\u0442\u0438\u0432\u043D\u043E\u0441\u0442\u0438 \u0432 \u0441\u0442\u0430\u0442\u0438\u0441\u0442\u0438\u043A\u0435 \u0442\u0440\u0435\u043D\u0438\u0440\u043E\u0432\u043E\u043A \u2014 \u043B\u0443\u0436\u0438\u0446\u0430 \u0440\u0442\u0443\u0442\u0438: \u0432 \u043A\u043B\u0435\u0442\u043A\u0438 \u043F\u0430\u0434\u0430\u044E\u0442 \u043A\u0430\u043F\u043B\u0438, \u043A\u043E\u043B\u044C\u0446\u0430 \u0440\u044F\u0431\u0438 \u0440\u0430\u0441\u0445\u043E\u0434\u044F\u0442\u0441\u044F \u0438 \u043F\u0435\u0440\u0435\u043B\u0438\u0432\u0430\u044E\u0442\u0441\u044F \u043F\u0438\u043A\u0441\u0435\u043B\u044C\u043D\u044B\u043C\u0438 \u0431\u043B\u0438\u043A\u0430\u043C\u0438 (\u043D\u0430\u0432\u0435\u0434\u0438\u0442\u0435 \u043A\u0443\u0440\u0441\u043E\u0440 \u2014 \u0442\u043E\u0436\u0435 \u043A\u0430\u043F\u043D\u0435\u0442). \u0412\u044B\u043A\u043B\u044E\u0447\u0430\u0435\u0442\u0441\u044F \u0438 \u043E\u0431\u0449\u0438\u043C \u0432\u044B\u043A\u043B\u044E\u0447\u0430\u0442\u0435\u043B\u0435\u043C \u0430\u043D\u0438\u043C\u0430\u0446\u0438\u0439."
    ).addToggle(
      (t) => t.setValue(s.workoutMercury).onChange(async (v) => {
        s.workoutMercury = v;
        await save();
        document.querySelectorAll(".fh-stats").forEach((el) => el.dispatchEvent(new CustomEvent("fh-stats-rerender")));
      })
    );
    new import_obsidian19.Setting(containerEl).setName("\u0421\u0442\u0438\u043B\u044C \u043A\u043E\u0441\u0442\u0440\u0430 \u0442\u0440\u0435\u043D\u0438\u0440\u043E\u0432\u043E\u043A").setDesc("\u041B\u0430\u0433\u0435\u0440\u044C \u0441 \u043A\u043E\u0441\u0442\u0440\u043E\u043C \u0438 \u0442\u0440\u0435\u043D\u0438\u0440\u0443\u044E\u0449\u0438\u043C\u0441\u044F \u2014 \u0441\u0438\u043C\u0432\u043E\u043B\u0430\u043C\u0438 \u0438\u043B\u0438 \u043F\u0438\u043A\u0441\u0435\u043B\u044C-\u0430\u0440\u0442\u043E\u043C (\u043F\u043B\u0430\u043C\u044F \u0438 \u043E\u0442\u0441\u0432\u0435\u0442\u044B \u0441\u0432\u043E\u0435\u0439 \u043E\u0433\u043D\u0435\u043D\u043D\u043E\u0439 \u043F\u0430\u043B\u0438\u0442\u0440\u043E\u0439).").addDropdown(
      (d) => d.addOptions({ ascii: "ASCII \u2014 \u0441\u0438\u043C\u0432\u043E\u043B\u044B", pixel: "\u041F\u0438\u043A\u0441\u0435\u043B\u044C-\u0430\u0440\u0442" }).setValue(s.campStyle).onChange(async (v) => {
        s.campStyle = v;
        await save();
      })
    );
    new import_obsidian19.Setting(containerEl).setName("\u041A\u043E\u0441\u0442\u0451\u0440 \u0442\u0440\u0435\u043D\u0438\u0440\u043E\u0432\u043E\u043A \u0432 \u043A\u0430\u043B\u0435\u043D\u0434\u0430\u0440\u0435").setDesc("\u041A\u0430\u0440\u0442\u043E\u0447\u043A\u0430 \u0441 \u043A\u043E\u0441\u0442\u0440\u043E\u043C \u0441\u0435\u0440\u0438\u0438, \u0444\u0440\u0430\u0437\u043E\u0439 \u0438 \u043A\u043D\u043E\u043F\u043A\u043E\u0439 \u0434\u043E\u0431\u0430\u0432\u043B\u0435\u043D\u0438\u044F. \u0414\u043D\u0438 \u0441 \u0442\u0440\u0435\u043D\u0438\u0440\u043E\u0432\u043A\u043E\u0439 \u0432 \u043B\u044E\u0431\u043E\u043C \u0441\u043B\u0443\u0447\u0430\u0435 \u043E\u0442\u043C\u0435\u0447\u0430\u044E\u0442\u0441\u044F \u0432 \u0441\u0435\u0442\u043A\u0435 \u043C\u0435\u0441\u044F\u0446\u0430.").addToggle(
      (t) => t.setValue(s.workoutCalendar).onChange(async (v) => {
        s.workoutCalendar = v;
        await save();
      })
    );
    const phrases = (name, desc, key2, ph) => new import_obsidian19.Setting(containerEl).setName(name).setDesc(desc).addTextArea((t) => {
      t.setPlaceholder(ph).setValue(s[key2]).onChange(async (v) => {
        s[key2] = v;
        await save();
      });
      t.inputEl.rows = 4;
      t.inputEl.addClass("fh-wide-textarea");
    });
    phrases("\u0421\u0432\u043E\u0438 \u0444\u0440\u0430\u0437\u044B: \u043A\u043E\u0441\u0442\u0451\u0440 \u0433\u043E\u0440\u0438\u0442", "\u041F\u043E \u043E\u0434\u043D\u043E\u0439 \u043D\u0430 \u0441\u0442\u0440\u043E\u043A\u0443, \u0434\u043E\u0431\u0430\u0432\u043B\u044F\u044E\u0442\u0441\u044F \u043A \u0432\u0441\u0442\u0440\u043E\u0435\u043D\u043D\u044B\u043C (\u0432 \u0434\u0443\u0445\u0435 \u0413\u043E\u0442\u0438\u043A\u0438). \u041F\u043E\u0434\u0441\u0442\u0430\u043D\u043E\u0432\u043A\u0438: {n} \u2014 \u0441\u0435\u0440\u0438\u044F, {\u0434\u043D\u0435\u0439} \u2014 \xAB\u0434\u043D\u044F/\u0434\u043D\u0435\u0439\xBB, {w} \u2014 \u0442\u0440\u0435\u043D\u0438\u0440\u043E\u0432\u043E\u043A \u0437\u0430 \u043D\u0435\u0434\u0435\u043B\u044E.", "workoutGood", "\u0421\u043F\u044F\u0449\u0438\u0439 \u043D\u0435 \u043F\u0440\u043E\u0439\u0434\u0451\u0442!");
    phrases("\u0421\u0432\u043E\u0438 \u0444\u0440\u0430\u0437\u044B: \u0440\u0430\u0437\u043B\u0435\u043D\u0438\u043B\u0441\u044F", "\u041F\u043E \u043E\u0434\u043D\u043E\u0439 \u043D\u0430 \u0441\u0442\u0440\u043E\u043A\u0443. {i} \u2014 \u0441\u043A\u043E\u043B\u044C\u043A\u043E \u0434\u043D\u0435\u0439 \u0431\u0435\u0437 \u0442\u0440\u0435\u043D\u0438\u0440\u043E\u0432\u043A\u0438, {\u0434\u043D\u0435\u0439} \u2014 \u0441\u043A\u043B\u043E\u043D\u0435\u043D\u0438\u0435.", "workoutLazy", "\u0411\u0435\u043B\u0438\u0430\u0440 \u0443\u0436\u0435 \u0437\u0434\u0435\u0441\u044C\u2026 {i} {\u0434\u043D\u0435\u0439} \u0431\u0435\u0437 \u0442\u0440\u0435\u043D\u0438\u0440\u043E\u0432\u043A\u0438.");
    new import_obsidian19.Setting(containerEl).setName("\u0412\u0435\u0441 \u0442\u0435\u043B\u0430 \u0438 \u043F\u0438\u0442\u0430\u043D\u0438\u0435").setHeading();
    new import_obsidian19.Setting(containerEl).setName("\u0421\u0447\u0438\u0442\u0430\u0442\u044C \u0432\u0435\u0441 \u0438 \u043F\u0438\u0442\u0430\u043D\u0438\u0435 \u0438\u0437 \u0437\u0430\u043C\u0435\u0442\u043E\u043A \u0434\u043D\u044F").setDesc("\xAB\u0412\u0435\u0441 \u0442\u0435\u043B\u0430: 72,4\xBB \u0433\u0434\u0435 \u0443\u0433\u043E\u0434\u043D\u043E \u0432 \u0437\u0430\u043C\u0435\u0442\u043A\u0435 \u0434\u043D\u044F; \u043F\u043E\u0434 \u0437\u0430\u0433\u043E\u043B\u043E\u0432\u043A\u043E\u043C \xAB## \u041F\u0438\u0442\u0430\u043D\u0438\u0435\xBB \u2014 \u043F\u0440\u0438\u0451\u043C\u044B \u043F\u0438\u0449\u0438 (\xAB- \u041E\u0431\u0435\u0434: \u0433\u0440\u0435\u0447\u043A\u0430 \xB7 650 \u043A\u043A\u0430\u043B \xB7 \u0411 45 \u0416 15 \u0423 70\xBB), \xAB- \u0412\u043E\u0434\u0430: 1,5 \u043B\xBB, \xAB\u041A\u0430\u043B\u043E\u0440\u0438\u0438: 1900\xBB. \u0421\u0442\u0430\u0442\u0438\u0441\u0442\u0438\u043A\u0430 \u2014 \u0432\u043E \u0432\u043A\u043B\u0430\u0434\u043A\u0430\u0445 \xAB\u0412\u0435\u0441\xBB \u0438 \xAB\u041F\u0438\u0442\u0430\u043D\u0438\u0435\xBB.").addToggle(
      (t) => t.setValue(s.healthEnabled).onChange(async (v) => {
        s.healthEnabled = v;
        await save();
      })
    );
    new import_obsidian19.Setting(containerEl).setName("\u0417\u0430\u0433\u043E\u043B\u043E\u0432\u043E\u043A \u0440\u0430\u0437\u0434\u0435\u043B\u0430 \u043F\u0438\u0442\u0430\u043D\u0438\u044F").setDesc("\u041F\u043E\u0434 \u043D\u0438\u043C \u0441\u0447\u0438\u0442\u0430\u044E\u0442\u0441\u044F \u043F\u0440\u0438\u0451\u043C\u044B \u043F\u0438\u0449\u0438 \u0438 \u0411\u0416\u0423; \u0441\u044E\u0434\u0430 \u0436\u0435 \u043A\u043D\u043E\u043F\u043A\u0438 \u0434\u043E\u043F\u0438\u0441\u044B\u0432\u0430\u044E\u0442 \u0435\u0434\u0443 \u0438 \u0432\u0435\u0441. \u0417\u0430\u0433\u043E\u043B\u043E\u0432\u043A\u0438 \xAB\u0415\u0434\u0430\xBB, \xAB\u0414\u0438\u0435\u0442\u0430\xBB, \xAB\u0420\u0430\u0446\u0438\u043E\u043D\xBB \u0442\u043E\u0436\u0435 \u043F\u043E\u0434\u0445\u043E\u0434\u044F\u0442.").addText(
      (t) => t.setPlaceholder("\u041F\u0438\u0442\u0430\u043D\u0438\u0435").setValue(s.dietHeading).onChange(async (v) => {
        s.dietHeading = v.trim() || "\u041F\u0438\u0442\u0430\u043D\u0438\u0435";
        await save();
      })
    );
    const goal = (name, desc, key2, ph) => new import_obsidian19.Setting(containerEl).setName(name).setDesc(desc).addText((t) => {
      t.inputEl.type = "number";
      t.setPlaceholder(ph).setValue(s[key2] ? String(s[key2]) : "").onChange(async (v) => {
        const n = parseFloat(v.replace(",", "."));
        s[key2] = Number.isFinite(n) && n > 0 ? n : 0;
        await save();
      });
    });
    goal("\u0426\u0435\u043B\u044C \u043F\u043E \u0432\u0435\u0441\u0443, \u043A\u0433", "\u041F\u0443\u0441\u0442\u043E \u2014 \u0431\u0435\u0437 \u0446\u0435\u043B\u0438. \u041D\u0438\u0436\u0435 \u0441\u0442\u0430\u0440\u0442\u043E\u0432\u043E\u0433\u043E \u0432\u0435\u0441\u0430 \u2014 \u0445\u0443\u0434\u0435\u0435\u043C, \u0432\u044B\u0448\u0435 \u2014 \u043D\u0430\u0431\u0438\u0440\u0430\u0435\u043C.", "weightGoal", "70");
    goal("\u041A\u0430\u043B\u043E\u0440\u0438\u0438 \u0432 \u0434\u0435\u043D\u044C", "\u041D\u043E\u0440\u043C\u0430 \u0434\u043B\u044F \u0433\u0440\u0430\u0444\u0438\u043A\u0430 \u0438 \u043F\u043E\u0434\u0441\u043A\u0430\u0437\u043E\u043A (\xB110 % \u2014 \u0432 \u043D\u043E\u0440\u043C\u0435).", "calorieGoal", "2200");
    goal("\u0411\u0435\u043B\u043E\u043A \u0432 \u0434\u0435\u043D\u044C, \u0433", "", "proteinGoal", "120");
    goal("\u0412\u043E\u0434\u0430 \u0432 \u0434\u0435\u043D\u044C, \u043B", "", "waterGoal", "2");
  }
  /** Граф: дерево, модули, эффекты, уровни. */
  tabGraph(containerEl) {
    const s = this.plugin.settings;
    const save = () => this.plugin.saveSettings();
    new import_obsidian19.Setting(containerEl).setName("\u0413\u0440\u0430\u0444: \u0434\u0435\u0440\u0435\u0432\u043E \u043F\u0440\u043E\u043A\u0430\u0447\u043A\u0438").setHeading();
    containerEl.createEl("p", {
      cls: "setting-item-description",
      text: "\u041A\u0430\u0436\u0434\u0430\u044F \u043F\u0430\u043F\u043A\u0430 \u0432\u0435\u0440\u0445\u043D\u0435\u0433\u043E \u0443\u0440\u043E\u0432\u043D\u044F \u2014 \u0432\u0435\u0442\u043A\u0430, \u043A\u043E\u0442\u043E\u0440\u0430\u044F \u0440\u0430\u0441\u0442\u0451\u0442 \u0432 \u0441\u0432\u043E\u044E \u0441\u0442\u043E\u0440\u043E\u043D\u0443. \u0413\u043B\u0430\u0432\u043D\u044B\u0435 \u0444\u0430\u0439\u043B\u044B \u043F\u0430\u043F\u043E\u043A \u0437\u0430\u043A\u0440\u0435\u043F\u043B\u044F\u044E\u0442\u0441\u044F \u043A\u0430\u043A \u0443\u0437\u043B\u044B \u043D\u0430\u0432\u044B\u043A\u043E\u0432, \u0444\u0430\u0439\u043B\u044B \u0432\u0438\u0441\u044F\u0442 \u043D\u0430 \u043D\u0438\u0445 \u043B\u0438\u0441\u0442\u044C\u044F\u043C\u0438. \u0418\u0441\u043F\u043E\u043B\u044C\u0437\u0443\u0435\u0442 \u0432\u043D\u0443\u0442\u0440\u0435\u043D\u043D\u0438\u0435 \u043C\u0435\u0445\u0430\u043D\u0438\u0437\u043C\u044B \u0433\u0440\u0430\u0444\u0430 Obsidian: \u043F\u043E\u0441\u043B\u0435 \u043E\u0431\u043D\u043E\u0432\u043B\u0435\u043D\u0438\u044F Obsidian \u043C\u043E\u0436\u0435\u0442 \u043F\u0435\u0440\u0435\u0441\u0442\u0430\u0442\u044C \u0440\u0430\u0431\u043E\u0442\u0430\u0442\u044C \u2014 \u0442\u043E\u0433\u0434\u0430 \u043F\u0440\u043E\u0441\u0442\u043E \u0432\u044B\u043A\u043B\u044E\u0447\u0438\u0442\u0435."
    });
    new import_obsidian19.Setting(containerEl).setName("\u041A\u043E\u0433\u0434\u0430 \u0443\u043F\u043E\u0440\u044F\u0434\u043E\u0447\u0438\u0432\u0430\u0442\u044C \u0433\u0440\u0430\u0444").setDesc(
      "\xAB\u041F\u043E \u043A\u043D\u043E\u043F\u043A\u0435\xBB: \u0433\u0440\u0430\u0444 \u0436\u0438\u0432\u0451\u0442 \u0441\u0432\u043E\u0435\u0439 \u0444\u0438\u0437\u0438\u043A\u043E\u0439; \u043A\u043D\u043E\u043F\u043A\u0430 \u2728 \xAB\u0423\u043F\u043E\u0440\u044F\u0434\u043E\u0447\u0438\u0442\u044C \u0433\u0440\u0430\u0444\xBB \u0432 \u0437\u0430\u0433\u043E\u043B\u043E\u0432\u043A\u0435 \u0433\u0440\u0430\u0444\u0430 (\u0438\u043B\u0438 \u043A\u043E\u043C\u0430\u043D\u0434\u0430) \u043F\u043B\u0430\u0432\u043D\u043E \u0440\u0430\u0441\u043A\u043B\u0430\u0434\u044B\u0432\u0430\u0435\u0442 \u0432\u0435\u0442\u043A\u0438 \u0438 \u043C\u043E\u0434\u0443\u043B\u0438, \u0434\u0435\u0440\u0436\u0438\u0442 \u043F\u043E\u0440\u044F\u0434\u043E\u043A \u043F\u0430\u0440\u0443 \u0441\u0435\u043A\u0443\u043D\u0434 \u0438 \u043E\u0442\u043F\u0443\u0441\u043A\u0430\u0435\u0442 \u0437\u0430\u043C\u0435\u0442\u043A\u0438 \u2014 \u043E\u043D\u0438 \u0441\u043D\u043E\u0432\u0430 \u043F\u043B\u0430\u0432\u0430\u044E\u0442. \xAB\u0412\u0441\u0435\u0433\u0434\u0430\xBB: \u043F\u043E\u0440\u044F\u0434\u043E\u043A \u0434\u0435\u0440\u0436\u0438\u0442\u0441\u044F \u043F\u043E\u0441\u0442\u043E\u044F\u043D\u043D\u043E (\u0437\u0430\u043C\u0435\u0442\u043A\u0438 \u0437\u0430\u043A\u0440\u0435\u043F\u043B\u0435\u043D\u044B)."
    ).addDropdown(
      (d) => d.addOptions({ button: "\u041F\u043E \u043A\u043D\u043E\u043F\u043A\u0435 \u2014 \u0440\u0430\u0441\u0441\u043E\u0440\u0442\u0438\u0440\u043E\u0432\u0430\u0442\u044C \u0438 \u043E\u0442\u043F\u0443\u0441\u0442\u0438\u0442\u044C", always: "\u0412\u0441\u0435\u0433\u0434\u0430 \u0434\u0435\u0440\u0436\u0430\u0442\u044C \u043F\u043E\u0440\u044F\u0434\u043E\u043A" }).setValue(s.layoutMode).onChange(async (v) => {
        s.layoutMode = v;
        await save();
        this.display();
      })
    );
    if (s.layoutMode === "button") {
      new import_obsidian19.Setting(containerEl).setName("\u0423\u043F\u043E\u0440\u044F\u0434\u043E\u0447\u0438\u0432\u0430\u0442\u044C \u043F\u0440\u0438 \u043E\u0442\u043A\u0440\u044B\u0442\u0438\u0438 \u0433\u0440\u0430\u0444\u0430").setDesc("\u0427\u0435\u0440\u0435\u0437 \u0441\u0435\u043A\u0443\u043D\u0434\u0443 \u043F\u043E\u0441\u043B\u0435 \u043E\u0442\u043A\u0440\u044B\u0442\u0438\u044F \u0433\u0440\u0430\u0444 \u0443\u043F\u043E\u0440\u044F\u0434\u043E\u0447\u0438\u0432\u0430\u0435\u0442\u0441\u044F \u0441\u0430\u043C (\u0431\u0435\u0437 \u0443\u0432\u0435\u0434\u043E\u043C\u043B\u0435\u043D\u0438\u044F), \u0447\u0442\u043E\u0431\u044B \u043C\u043E\u0434\u0443\u043B\u0438 \u043D\u0435 \u0441\u0442\u043E\u044F\u043B\u0438 \u0432\u043D\u0430\u0445\u043B\u0451\u0441\u0442.").addToggle(
        (t) => t.setValue(s.sortOnOpen).onChange(async (v) => {
          s.sortOnOpen = v;
          await save();
        })
      );
      new import_obsidian19.Setting(containerEl).setName("\u041F\u043E\u0441\u043B\u0435 \u0441\u043E\u0440\u0442\u0438\u0440\u043E\u0432\u043A\u0438").setDesc(
        "\u0424\u0438\u0437\u0438\u043A\u0430 Obsidian \u0442\u044F\u043D\u0435\u0442 \u0432\u0441\u0451 \u043A \u0446\u0435\u043D\u0442\u0440\u0443, \u043F\u043E\u044D\u0442\u043E\u043C\u0443 \u043F\u043E\u043B\u043D\u043E\u0441\u0442\u044C\u044E \u043E\u0442\u043F\u0443\u0449\u0435\u043D\u043D\u044B\u0435 \u043C\u043E\u0434\u0443\u043B\u0438 \u0447\u0435\u0440\u0435\u0437 \u043F\u0430\u0440\u0443 \u0441\u0435\u043A\u0443\u043D\u0434 \u0441\u043D\u043E\u0432\u0430 \u0441\u0431\u0438\u0432\u0430\u044E\u0442\u0441\u044F \u0432 \u043A\u0443\u0447\u0443. \xAB\u0414\u0435\u0440\u0436\u0430\u0442\u044C \u044F\u043A\u043E\u0440\u044F\xBB: \u043D\u0430 \u043C\u0435\u0441\u0442\u0435 \u043E\u0441\u0442\u0430\u0451\u0442\u0441\u044F \u0442\u043E\u043B\u044C\u043A\u043E \u0433\u043B\u0430\u0432\u043D\u044B\u0439 \u0444\u0430\u0439\u043B \u043A\u0430\u0436\u0434\u043E\u0433\u043E \u043C\u043E\u0434\u0443\u043B\u044F, \u043E\u0441\u0442\u0430\u043B\u044C\u043D\u044B\u0435 \u0437\u0430\u043C\u0435\u0442\u043A\u0438 \u043F\u043B\u0430\u0432\u0430\u044E\u0442 \u0432\u043E\u043A\u0440\u0443\u0433 \u043D\u0435\u0433\u043E."
      ).addDropdown(
        (d) => d.addOptions({ all: "\u041E\u0442\u043F\u0443\u0441\u0442\u0438\u0442\u044C \u0432\u0441\u0451 \u2014 \u0436\u0438\u0432\u0430\u044F \u0444\u0438\u0437\u0438\u043A\u0430 (\u0440\u0435\u043A\u043E\u043C\u0435\u043D\u0434\u0443\u0435\u0442\u0441\u044F)", anchors: "\u0414\u0435\u0440\u0436\u0430\u0442\u044C \u0433\u043B\u0430\u0432\u043D\u044B\u0435 \u0444\u0430\u0439\u043B\u044B \u043C\u043E\u0434\u0443\u043B\u0435\u0439 \u043D\u0430 \u043C\u0435\u0441\u0442\u0435" }).setValue(s.afterSort).onChange(async (v) => {
          s.afterSort = v;
          await save();
        })
      );
    }
    new import_obsidian19.Setting(containerEl).setName("\u0420\u0430\u0441\u043A\u043B\u0430\u0434\u044B\u0432\u0430\u0442\u044C \u0433\u0440\u0430\u0444 \u0432\u0435\u0442\u043A\u0430\u043C\u0438").addToggle(
      (t) => t.setValue(s.skillTreeEnabled).onChange(async (v) => {
        s.skillTreeEnabled = v;
        await save();
      })
    );
    new import_obsidian19.Setting(containerEl).setName("\u0424\u043E\u0440\u043C\u0430").addDropdown(
      (d) => d.addOptions({ radial: "\u0417\u0432\u0435\u0437\u0434\u0430 \u2014 \u0432\u0435\u0442\u043A\u0438 \u0432\u043E \u0432\u0441\u0435 \u0441\u0442\u043E\u0440\u043E\u043D\u044B", up: "\u0414\u0435\u0440\u0435\u0432\u043E \u043F\u0440\u043E\u043A\u0430\u0447\u043A\u0438 \u2014 \u0432\u0435\u0442\u043A\u0438 \u0440\u0430\u0441\u0442\u0443\u0442 \u0432\u0432\u0435\u0440\u0445" }).setValue(s.skillTreeStyle).onChange(async (v) => {
        s.skillTreeStyle = v;
        await save();
        this.display();
      })
    );
    new import_obsidian19.Setting(containerEl).setName("\u0414\u043B\u0438\u043D\u0430 \u0432\u0435\u0442\u043A\u0438").setDesc("\u0420\u0430\u0441\u0441\u0442\u043E\u044F\u043D\u0438\u0435 \u043C\u0435\u0436\u0434\u0443 \u0443\u0440\u043E\u0432\u043D\u044F\u043C\u0438.").addSlider(
      (sl) => sl.setLimits(120, 700, 20).setValue(s.skillTreeStep).setDynamicTooltip().onChange(async (v) => {
        s.skillTreeStep = v;
        await save();
      })
    );
    if (s.skillTreeStyle === "radial") {
      new import_obsidian19.Setting(containerEl).setName("\u0428\u0438\u0440\u0438\u043D\u0430 \u0432\u0435\u0435\u0440\u0430 \u0432\u0435\u0442\u043A\u0438").setDesc("\u041D\u0430\u0441\u043A\u043E\u043B\u044C\u043A\u043E \u0448\u0438\u0440\u043E\u043A\u043E \u0440\u0430\u0441\u0445\u043E\u0434\u044F\u0442\u0441\u044F \u043F\u043E\u0434\u043F\u0430\u043F\u043A\u0438 \u043E\u0434\u043D\u043E\u0439 \u0432\u0435\u0442\u043A\u0438, \u0432 \u0433\u0440\u0430\u0434\u0443\u0441\u0430\u0445.").addSlider(
        (sl) => sl.setLimits(30, 180, 5).setValue(s.skillTreeSpread).setDynamicTooltip().onChange(async (v) => {
          s.skillTreeSpread = v;
          await save();
        })
      );
    }
    new import_obsidian19.Setting(containerEl).setName("\u0417\u0430\u043A\u0440\u0435\u043F\u043B\u044F\u0442\u044C \u0438 \u0444\u0430\u0439\u043B\u044B").setDesc("\u0412\u044B\u043A\u043B\u044E\u0447\u0435\u043D\u043E \u2014 \u0444\u0430\u0439\u043B\u044B \u0441\u0432\u043E\u0431\u043E\u0434\u043D\u043E \xAB\u043F\u043B\u0430\u0432\u0430\u044E\u0442\xBB \u0432\u043E\u043A\u0440\u0443\u0433 \u0441\u0432\u043E\u0435\u0433\u043E \u0443\u0437\u043B\u0430. \u0412\u043A\u043B\u044E\u0447\u0435\u043D\u043E \u2014 \u0432\u044B\u0441\u0442\u0440\u0430\u0438\u0432\u0430\u044E\u0442\u0441\u044F \u0430\u043A\u043A\u0443\u0440\u0430\u0442\u043D\u044B\u043C \u0432\u0435\u0435\u0440\u043E\u043C.").addToggle(
      (t) => t.setValue(s.skillTreePinFiles).onChange(async (v) => {
        s.skillTreePinFiles = v;
        await save();
      })
    );
    const roots = this.plugin.graphTree.buildTree().sort((a, b) => a.name.localeCompare(b.name));
    if (s.skillTreeStyle === "radial" && roots.length) {
      const dirOptions = { auto: "\u0410\u0432\u0442\u043E" };
      for (const [k, v] of Object.entries(DIRECTIONS)) dirOptions[k] = v.label;
      containerEl.createEl("div", { cls: "setting-item-name fh-subheading", text: "\u041D\u0430\u043F\u0440\u0430\u0432\u043B\u0435\u043D\u0438\u044F \u0432\u0435\u0442\u043E\u043A" });
      for (const root of roots) {
        new import_obsidian19.Setting(containerEl).setName(root.name).addDropdown(
          (d) => d.addOptions(dirOptions).setValue(s.branchDirections[root.name] ?? "auto").onChange(async (v) => {
            if (v === "auto") delete s.branchDirections[root.name];
            else s.branchDirections[root.name] = v;
            await save();
          })
        );
      }
    }
    this.displayModules(containerEl);
    new import_obsidian19.Setting(containerEl).setName("\u0413\u0440\u0430\u0444: \u044D\u0444\u0444\u0435\u043A\u0442\u044B").setHeading();
    new import_obsidian19.Setting(containerEl).setName("\u042D\u0444\u0444\u0435\u043A\u0442\u044B \u0432 \u0433\u0440\u0430\u0444\u0435").setDesc("\u0420\u0438\u0441\u0443\u044E\u0442\u0441\u044F \u043F\u043E\u0432\u0435\u0440\u0445 \u0433\u0440\u0430\u0444\u0430, \u0441\u0430\u043C \u0433\u0440\u0430\u0444 \u043D\u0435 \u043C\u0435\u043D\u044F\u0435\u0442\u0441\u044F. \u041E\u0442\u043A\u043B\u044E\u0447\u0430\u044E\u0442\u0441\u044F \u0432\u043C\u0435\u0441\u0442\u0435 \u0441 \u043E\u0431\u0449\u0438\u043C \u043F\u0435\u0440\u0435\u043A\u043B\u044E\u0447\u0430\u0442\u0435\u043B\u0435\u043C \xAB\u0410\u043D\u0438\u043C\u0430\u0446\u0438\u0438\xBB.").addToggle(
      (t) => t.setValue(s.fxEnabled).onChange(async (v) => {
        s.fxEnabled = v;
        await save();
      })
    );
    new import_obsidian19.Setting(containerEl).setName("\u0426\u0432\u0435\u0442 \u0438\u043C\u043F\u0443\u043B\u044C\u0441\u0430").addColorPicker(
      (c) => c.setValue(s.fxColor).onChange(async (v) => {
        s.fxColor = v;
        await save();
      })
    );
    new import_obsidian19.Setting(containerEl).setName("\u0418\u043D\u0442\u0435\u0440\u0432\u0430\u043B \u0438\u043C\u043F\u0443\u043B\u044C\u0441\u0430, \u0441\u0435\u043A\u0443\u043D\u0434").addSlider(
      (sl) => sl.setLimits(1, 20, 1).setValue(s.fxInterval).setDynamicTooltip().onChange(async (v) => {
        s.fxInterval = v;
        await save();
      })
    );
    new import_obsidian19.Setting(containerEl).setName("\u041A\u043E\u043B\u044C\u0446\u043E").setDesc("\u041E\u0442 \u0433\u043B\u0430\u0432\u043D\u043E\u0433\u043E \u0444\u0430\u0439\u043B\u0430 \u0440\u0430\u0441\u0445\u043E\u0434\u0438\u0442\u0441\u044F \u043A\u043E\u043B\u044C\u0446\u043E.").addToggle(
      (t) => t.setValue(s.fxRing).onChange(async (v) => {
        s.fxRing = v;
        await save();
      })
    );
    new import_obsidian19.Setting(containerEl).setName("\u041B\u0443\u0447\u0438 \u043F\u043E \u0441\u0432\u044F\u0437\u044F\u043C").setDesc("\u041E\u0442 \u0433\u043B\u0430\u0432\u043D\u043E\u0433\u043E \u0444\u0430\u0439\u043B\u0430 \u043F\u043E \u0441\u0432\u044F\u0437\u044F\u043C \u043A \u0444\u0430\u0439\u043B\u0430\u043C \u0438 \u043F\u043E\u0434\u043F\u0430\u043F\u043A\u0430\u043C \u0431\u0435\u0433\u0443\u0442 \u043B\u0443\u0447\u0438.").addToggle(
      (t) => t.setValue(s.fxWave).onChange(async (v) => {
        s.fxWave = v;
        await save();
        this.display();
      })
    );
    if (s.fxWave) {
      new import_obsidian19.Setting(containerEl).setName("\u0412\u0438\u0434 \u043B\u0443\u0447\u0430").setDesc("\u0418\u0441\u043A\u0440\u0430 \u2014 \u0441\u0432\u0435\u0442\u044F\u0449\u0430\u044F\u0441\u044F \u0442\u043E\u0447\u043A\u0430; \u041B\u0443\u0447 \u2014 \u043B\u0430\u0437\u0435\u0440 \u0441 \u044F\u0440\u043A\u0438\u043C \u043A\u043E\u043D\u0446\u043E\u043C; \u042D\u043D\u0435\u0440\u0433\u0438\u044F \u2014 \u0432\u043E\u043B\u043D\u0438\u0441\u0442\u044B\u0439 \u043F\u043E\u0442\u043E\u043A \u043F\u043B\u0430\u0437\u043C\u044B; \u042D\u043B\u0435\u043A\u0442\u0440\u0438\u0447\u0435\u0441\u0442\u0432\u043E \u2014 \u043C\u0435\u0440\u0446\u0430\u044E\u0449\u0430\u044F \u043C\u043E\u043B\u043D\u0438\u044F \u0441 \u0440\u0430\u0437\u0440\u044F\u0434\u0430\u043C\u0438.").addDropdown(
        (d) => d.addOptions(RAY_STYLES).setValue(s.rayStyle).onChange(async (v) => {
          s.rayStyle = v;
          await save();
        })
      );
      new import_obsidian19.Setting(containerEl).setName("\u0420\u0435\u0436\u0438\u043C \u043B\u0443\u0447\u0435\u0439").addDropdown(
        (d) => d.addOptions({
          pulse: "\u041F\u043E \u0438\u043C\u043F\u0443\u043B\u044C\u0441\u0443 \u2014 \u0432\u043E\u043B\u043D\u043E\u0439 \u043F\u043E \u0432\u0435\u0442\u043A\u0435",
          constant: "\u041F\u043E\u0441\u0442\u043E\u044F\u043D\u043D\u043E"
        }).setValue(s.rayMode).onChange(async (v) => {
          s.rayMode = v;
          await save();
        })
      );
      new import_obsidian19.Setting(containerEl).setName("\u0422\u043E\u043B\u0449\u0438\u043D\u0430 \u043B\u0443\u0447\u0435\u0439").addSlider(
        (sl) => sl.setLimits(0.5, 3, 0.25).setValue(s.rayWidth).setDynamicTooltip().onChange(async (v) => {
          s.rayWidth = v;
          await save();
        })
      );
    }
    new import_obsidian19.Setting(containerEl).setName("\u0421\u0432\u0435\u0447\u0435\u043D\u0438\u0435").setDesc("\u0413\u043B\u0430\u0432\u043D\u044B\u0435 \u0444\u0430\u0439\u043B\u044B \u043C\u044F\u0433\u043A\u043E \xAB\u0434\u044B\u0448\u0430\u0442\xBB \u0441\u0432\u0435\u0442\u043E\u043C.").addToggle(
      (t) => t.setValue(s.fxGlow).onChange(async (v) => {
        s.fxGlow = v;
        await save();
      })
    );
    new import_obsidian19.Setting(containerEl).setName("\u0410\u043D\u0438\u043C\u0430\u0446\u0438\u044F \u0441\u0432\u044F\u0437\u0435\u0439").setDesc("\u041F\u043E \u043B\u0438\u043D\u0438\u044F\u043C \u0431\u0435\u0433\u0443\u0442 \u0448\u0442\u0440\u0438\u0445\u0438 \u0432 \u043D\u0430\u043F\u0440\u0430\u0432\u043B\u0435\u043D\u0438\u0438 \u0441\u0441\u044B\u043B\u043A\u0438 \u2014 \u043A\u0430\u043A \u0430\u043D\u0438\u043C\u0438\u0440\u043E\u0432\u0430\u043D\u043D\u044B\u0435 \u0441\u0442\u0440\u0435\u043B\u043A\u0438.").addDropdown(
      (d) => d.addOptions({ off: "\u0421\u0442\u0430\u0442\u0438\u0447\u043D\u043E", hubs: "\u0422\u043E\u043B\u044C\u043A\u043E \u043E\u0442 \u0433\u043B\u0430\u0432\u043D\u044B\u0445 \u0444\u0430\u0439\u043B\u043E\u0432", all: "\u0412\u0441\u0435 \u0441\u0432\u044F\u0437\u0438" }).setValue(s.linkFlow).onChange(async (v) => {
        s.linkFlow = v;
        await save();
        this.display();
      })
    );
    if (s.linkFlow !== "off") {
      new import_obsidian19.Setting(containerEl).setName("\u0426\u0432\u0435\u0442 \u0438 \u0441\u043A\u043E\u0440\u043E\u0441\u0442\u044C \u043F\u043E\u0442\u043E\u043A\u0430").addColorPicker(
        (c) => c.setValue(s.linkFlowColor).onChange(async (v) => {
          s.linkFlowColor = v;
          await save();
        })
      ).addSlider(
        (sl) => sl.setLimits(5, 120, 5).setValue(s.linkFlowSpeed).setDynamicTooltip().onChange(async (v) => {
          s.linkFlowSpeed = v;
          await save();
        })
      );
    }
    new import_obsidian19.Setting(containerEl).setName("\u0420\u043E\u0441\u0442 \u0434\u0435\u0440\u0435\u0432\u0430 \u043F\u0440\u0438 \u043E\u0442\u043A\u0440\u044B\u0442\u0438\u0438").setDesc("\u0423\u0437\u043B\u044B \u0432\u044B\u0440\u0430\u0441\u0442\u0430\u044E\u0442 \u0438\u0437 \u0446\u0435\u043D\u0442\u0440\u0430 \u0432\u0435\u0442\u043A\u0430 \u0437\u0430 \u0432\u0435\u0442\u043A\u043E\u0439, \u0443\u0440\u043E\u0432\u0435\u043D\u044C \u0437\u0430 \u0443\u0440\u043E\u0432\u043D\u0435\u043C (\u043D\u0443\u0436\u043D\u0430 \u0440\u0430\u0441\u043A\u043B\u0430\u0434\u043A\u0430 \u0432\u0435\u0442\u043A\u0430\u043C\u0438).").addToggle(
      (t) => t.setValue(s.graphGrow).onChange(async (v) => {
        s.graphGrow = v;
        await save();
      })
    );
    new import_obsidian19.Setting(containerEl).setName("\u041F\u043E\u043A\u0430\u0437\u044B\u0432\u0430\u0442\u044C FPS").setDesc(
      "\u0421\u0447\u0451\u0442\u0447\u0438\u043A \u043A\u0430\u0434\u0440\u043E\u0432 \u0432 \u0443\u0433\u043B\u0443 \u0433\u0440\u0430\u0444\u0430 \u0438 \u0442\u0435\u043A\u0443\u0449\u0435\u0435 \u043A\u0430\u0447\u0435\u0441\u0442\u0432\u043E \u044D\u0444\u0444\u0435\u043A\u0442\u043E\u0432. \u041A\u0430\u0447\u0435\u0441\u0442\u0432\u043E \u043F\u043E\u0434\u0441\u0442\u0440\u0430\u0438\u0432\u0430\u0435\u0442\u0441\u044F \u0441\u0430\u043C\u043E: \u0435\u0441\u043B\u0438 \u043A\u0430\u0434\u0440 \u0440\u0438\u0441\u0443\u0435\u0442\u0441\u044F \u0441\u043B\u0438\u0448\u043A\u043E\u043C \u0434\u043E\u043B\u0433\u043E, \u044D\u0444\u0444\u0435\u043A\u0442\u044B \u0443\u043F\u0440\u043E\u0449\u0430\u044E\u0442\u0441\u044F, \u0447\u0442\u043E\u0431\u044B \u0434\u0435\u0440\u0436\u0430\u0442\u044C 60 FPS."
    ).addToggle(
      (t) => t.setValue(s.fxShowFps).onChange(async (v) => {
        s.fxShowFps = v;
        await save();
      })
    );
    new import_obsidian19.Setting(containerEl).setName("\u0417\u0430\u043C\u043E\u0440\u043E\u0437\u0438\u0442\u044C \u0433\u0440\u0430\u0444").setDesc("\u041A\u043E\u0433\u0434\u0430 \u0443\u0437\u043B\u044B \u0443\u043B\u044F\u0433\u0443\u0442\u0441\u044F, \u043E\u043D\u0438 \u043F\u0435\u0440\u0435\u0441\u0442\u0430\u044E\u0442 \u0434\u0432\u0438\u0433\u0430\u0442\u044C\u0441\u044F. \u041C\u0435\u043D\u044C\u0448\u0435 \u043D\u0430\u0433\u0440\u0443\u0437\u043A\u0430 \u043D\u0430 \u0442\u0435\u043B\u0435\u0444\u043E\u043D. \u042D\u0444\u0444\u0435\u043A\u0442\u044B \u043F\u0440\u043E\u0434\u043E\u043B\u0436\u0430\u044E\u0442 \u0440\u0430\u0431\u043E\u0442\u0430\u0442\u044C.").addToggle(
      (t) => t.setValue(s.graphFreeze).onChange(async (v) => {
        s.graphFreeze = v;
        await save();
      })
    );
    new import_obsidian19.Setting(containerEl).setName("\u0423\u0440\u043E\u0432\u043D\u0438 \u0432\u0435\u0442\u043E\u043A").setHeading();
    new import_obsidian19.Setting(containerEl).setName("\u041F\u043E\u043A\u0430\u0437\u044B\u0432\u0430\u0442\u044C \u0443\u0440\u043E\u0432\u0435\u043D\u044C \u0432\u0435\u0442\u043A\u0438").setDesc(
      "\u041E\u043F\u044B\u0442 \u0432\u0435\u0442\u043A\u0438 = \u0441\u043B\u043E\u0432\u0430 \u0432\u043E \u0432\u0441\u0435\u0445 \u0435\u0451 \u0437\u0430\u043C\u0435\u0442\u043A\u0430\u0445 + 25 \u0437\u0430 \u043A\u0430\u0436\u0434\u0443\u044E \u0437\u0430\u043C\u0435\u0442\u043A\u0443. \u041A\u0430\u0440\u0442\u043E\u0447\u043A\u0430 \u0443\u0440\u043E\u0432\u043D\u044F \u0441\u0442\u043E\u0438\u0442 \u0432 \u0441\u0430\u043C\u043E\u043C \u043D\u0430\u0447\u0430\u043B\u0435 \u0441\u043F\u0438\u0441\u043A\u0430 \u0433\u043B\u0430\u0432\u043D\u043E\u0433\u043E \u0444\u0430\u0439\u043B\u0430, \u0432 \u043F\u0430\u043D\u0435\u043B\u0438 \u043A\u0430\u043B\u0435\u043D\u0434\u0430\u0440\u044F \u2014 \u0441\u043F\u0438\u0441\u043E\u043A \u0432\u0435\u0442\u043E\u043A. \u041F\u0440\u0438 \u043F\u043E\u0432\u044B\u0448\u0435\u043D\u0438\u0438 \u0443\u0440\u043E\u0432\u043D\u044F \u2014 \u0443\u0432\u0435\u0434\u043E\u043C\u043B\u0435\u043D\u0438\u0435 \u0438 \u0432\u0441\u043F\u044B\u0448\u043A\u0430 \u0432 \u0433\u0440\u0430\u0444\u0435. \u0412\u044B\u043A\u043B\u044E\u0447\u0438\u0442\u0435, \u0447\u0442\u043E\u0431\u044B \u0443\u0431\u0440\u0430\u0442\u044C \u043A\u0430\u0440\u0442\u043E\u0447\u043A\u0443 \u0438\u0437 \u0432\u0441\u0435\u0445 \u0433\u043B\u0430\u0432\u043D\u044B\u0445 \u0444\u0430\u0439\u043B\u043E\u0432 \u043F\u043E\u043B\u043D\u043E\u0441\u0442\u044C\u044E."
    ).addToggle(
      (t) => t.setValue(s.branchLevels).onChange(async (v) => {
        s.branchLevels = v;
        await save();
        await this.plugin.updateAll(false);
      })
    );
    new import_obsidian19.Setting(containerEl).setName("\u0410\u043D\u0438\u043C\u0430\u0446\u0438\u044F \u043F\u043E\u043B\u043E\u0441\u044B \u0443\u0440\u043E\u0432\u043D\u044F").setDesc("\u0414\u043B\u044F \u043A\u0430\u0440\u0442\u043E\u0447\u043A\u0438 \u0443\u0440\u043E\u0432\u043D\u044F \u0432 \u0433\u043B\u0430\u0432\u043D\u044B\u0445 \u0444\u0430\u0439\u043B\u0430\u0445 \u0438 \u0441\u043F\u0438\u0441\u043A\u0430 \xAB\u0412\u0435\u0442\u043A\u0438\xBB \u0432 \u043A\u0430\u043B\u0435\u043D\u0434\u0430\u0440\u0435 (\u0442\u0430\u043C \u0435\u0433\u043E \u043C\u043E\u0436\u043D\u043E \u0441\u043C\u0435\u043D\u0438\u0442\u044C \u0438 \u043A\u043D\u043E\u043F\u043A\u043E\u0439 \u0432 \u0437\u0430\u0433\u043E\u043B\u043E\u0432\u043A\u0435). \u042D\u043D\u0435\u0440\u0433\u0438\u044F \u0442\u0435\u0447\u0451\u0442 \u043A \u043A\u0440\u0430\u044E \u043F\u043E\u043B\u043E\u0441\u044B, \u0440\u044F\u0431\u044C \u0431\u0435\u0436\u0438\u0442 \u043F\u043E \u043D\u0435\u0439 \u0432\u043E\u043B\u043D\u0430\u043C\u0438, \u0431\u043B\u0438\u043A \u0438\u0437\u0440\u0435\u0434\u043A\u0430 \u043F\u0440\u043E\u0431\u0435\u0433\u0430\u0435\u0442. \xAB\u041F\u0438\u043A\u0441\u0435\u043B\u044C\u043D\u0430\u044F \u0436\u0438\u0434\u043A\u043E\u0441\u0442\u044C\xBB \u2014 \u043F\u043E\u043B\u043E\u0441\u0430 \u0441\u0442\u0430\u043D\u043E\u0432\u0438\u0442\u0441\u044F \u0441\u0442\u0435\u043A\u043B\u044F\u043D\u043D\u043E\u0439 \u043F\u0440\u043E\u0431\u0438\u0440\u043A\u043E\u0439 \u0441 \u0436\u0438\u0434\u043A\u043E\u0441\u0442\u044C\u044E, \u0440\u044F\u0431\u044C\u044E \u0438 \u043F\u0443\u0437\u044B\u0440\u044C\u043A\u0430\u043C\u0438 (\u0446\u0432\u0435\u0442 \u2014 \u043A\u0430\u043A \u0443 \u043C\u0435\u043D\u0437\u0443\u0440\u043E\u043A \u0432 \u043A\u0430\u043B\u0435\u043D\u0434\u0430\u0440\u0435). \u0411\u0435\u0437 \u0430\u043D\u0438\u043C\u0430\u0446\u0438\u0438 \u2014 \u0441\u043F\u043E\u043A\u043E\u0439\u043D\u0430\u044F \u043F\u043E\u043B\u043E\u0441\u0430.").addDropdown(
      (d) => d.addOptions(BAR_FX).setValue(s.levelBarFx).onChange(async (v) => {
        s.levelBarFx = v;
        await save();
        this.plugin.levels.refreshViews();
      })
    );
  }
  /** Терминал владельца. */
  tabOwner(containerEl) {
    const s = this.plugin.settings;
    const save = () => this.plugin.saveSettings();
    new import_obsidian19.Setting(containerEl).setName("\u0413\u043B\u0430\u0432\u043D\u0430\u044F \u0441\u0442\u0440\u0430\u043D\u0438\u0446\u0430 \u0432\u043B\u0430\u0434\u0435\u043B\u044C\u0446\u0430").setHeading();
    containerEl.createEl("p", {
      cls: "setting-item-description",
      text: "\u041B\u0438\u0441\u0442 \u043F\u0435\u0440\u0441\u043E\u043D\u0430\u0436\u0430 \u0434\u043B\u044F \u0445\u0440\u0430\u043D\u0438\u043B\u0438\u0449\u0430 \u0432 \u0432\u0438\u0434\u0435 \u0440\u0435\u0442\u0440\u043E-\u0442\u0435\u0440\u043C\u0438\u043D\u0430\u043B\u0430: \u0445\u0430\u0440\u0430\u043A\u0442\u0435\u0440\u0438\u0441\u0442\u0438\u043A\u0438 \u041E.\u0411.\u0421.\u0418.\u0414.\u0418.\u0410.\u041D., \u0443\u0440\u043E\u0432\u0435\u043D\u044C, \u043D\u0430\u0432\u044B\u043A\u0438-\u0432\u0435\u0442\u043A\u0438, \u0447\u0435\u0440\u0442\u044B \u0438 \u0441\u043E\u0441\u0442\u043E\u044F\u043D\u0438\u044F, \u0438\u043D\u0432\u0435\u043D\u0442\u0430\u0440\u044C \u0444\u0430\u0439\u043B\u043E\u0432, \u043A\u0432\u0435\u0441\u0442\u044B \u0438\u0437 \u0437\u0430\u0434\u0430\u0447 \u0438 \u043A\u0430\u0440\u0442\u0430 \u043F\u0430\u043F\u043E\u043A. \u0411\u043B\u043E\u043A ```obsorg-profile``` \u043C\u043E\u0436\u043D\u043E \u0432\u0441\u0442\u0430\u0432\u0438\u0442\u044C \u0432 \u043B\u044E\u0431\u0443\u044E \u0437\u0430\u043C\u0435\u0442\u043A\u0443."
    });
    new import_obsidian19.Setting(containerEl).setName("\u0418\u043C\u044F \u0432\u043B\u0430\u0434\u0435\u043B\u044C\u0446\u0430").addText(
      (t) => t.setValue(s.ownerName).onChange(async (v) => {
        s.ownerName = v.trim() || "\u0412\u043B\u0430\u0434\u0435\u043B\u0435\u0446";
        await save();
        this.plugin.profile.refresh();
      })
    );
    new import_obsidian19.Setting(containerEl).setName("\u0421\u0442\u0440\u0430\u043D\u0438\u0446\u0430").setDesc("\u041F\u0443\u0442\u044C \u043A \u0437\u0430\u043C\u0435\u0442\u043A\u0435. \u0415\u0441\u043B\u0438 \u0435\u0451 \u043D\u0435\u0442 \u2014 \u043E\u043D\u0430 \u0441\u043E\u0437\u0434\u0430\u0451\u0442\u0441\u044F \u043F\u0440\u0438 \u043F\u0435\u0440\u0432\u043E\u043C \u043E\u0442\u043A\u0440\u044B\u0442\u0438\u0438.").addText(
      (t) => t.setPlaceholder("\u0412\u043B\u0430\u0434\u0435\u043B\u0435\u0446.md").setValue(s.ownerPage).onChange(async (v) => {
        s.ownerPage = v.trim() || "\u0412\u043B\u0430\u0434\u0435\u043B\u0435\u0446.md";
        await save();
      })
    ).addButton((b) => b.setButtonText("\u041E\u0442\u043A\u0440\u044B\u0442\u044C").setCta().onClick(() => void this.plugin.profile.open()));
    new import_obsidian19.Setting(containerEl).setName("\u0426\u0432\u0435\u0442 \u044D\u043A\u0440\u0430\u043D\u0430").addDropdown(
      (d) => d.addOptions({ green: "\u0417\u0435\u043B\u0451\u043D\u044B\u0439", amber: "\u042F\u043D\u0442\u0430\u0440\u043D\u044B\u0439", blue: "\u0413\u043E\u043B\u0443\u0431\u043E\u0439", white: "\u0411\u0435\u043B\u044B\u0439" }).setValue(s.ownerTheme).onChange(async (v) => {
        s.ownerTheme = v;
        await save();
        this.plugin.profile.refresh();
      })
    );
    new import_obsidian19.Setting(containerEl).setName("\u042D\u0444\u0444\u0435\u043A\u0442 \u0441\u0442\u0430\u0440\u043E\u0433\u043E \u043C\u043E\u043D\u0438\u0442\u043E\u0440\u0430").setDesc("\u0421\u0442\u0440\u043E\u043A\u0438 \u0440\u0430\u0437\u0432\u0451\u0440\u0442\u043A\u0438, \u0441\u0432\u0435\u0447\u0435\u043D\u0438\u0435 \u0442\u0435\u043A\u0441\u0442\u0430 \u0438 \u043B\u0451\u0433\u043A\u043E\u0435 \u043C\u0435\u0440\u0446\u0430\u043D\u0438\u0435.").addToggle(
      (t) => t.setValue(s.ownerCrt).onChange(async (v) => {
        s.ownerCrt = v;
        await save();
        this.plugin.profile.refresh();
      })
    );
    new import_obsidian19.Setting(containerEl).setName("\u0422\u0435\u0440\u043C\u0438\u043D\u0430\u043B \u043D\u0430 \u0432\u0435\u0441\u044C \u044D\u043A\u0440\u0430\u043D").setDesc(
      "\u041E\u0442\u043A\u0440\u044B\u0432\u0430\u0435\u0442\u0441\u044F \u043F\u043E\u0432\u0435\u0440\u0445 \u0432\u0441\u0435\u0433\u043E Obsidian, \u043A\u0430\u043A \u043E\u0442\u0434\u0435\u043B\u044C\u043D\u0430\u044F \u043F\u0440\u043E\u0433\u0440\u0430\u043C\u043C\u0430: \u0438\u043A\u043E\u043D\u043A\u0430 \u043C\u043E\u043D\u0438\u0442\u043E\u0440\u0430 \u043D\u0430 \u043B\u0435\u0432\u043E\u0439 \u043F\u0430\u043D\u0435\u043B\u0438 \u0438\u043B\u0438 \u043A\u043E\u043C\u0430\u043D\u0434\u0430. \u0412\u044B\u0445\u043E\u0434 \u2014 Esc, \u043A\u043D\u043E\u043F\u043A\u0430 \xAB\u041D\u0430\u0437\u0430\u0434\xBB \u0438\u043B\u0438 \xAB\u2715 \u0412\u042B\u0425\u041E\u0414\xBB. \u0412\u043A\u043B\u0430\u0434\u043A\u0438 \u2014 \u2190 \u2192 \u0438\u043B\u0438 \u0446\u0438\u0444\u0440\u044B 1\u20135."
    ).addButton((b) => b.setButtonText("\u041E\u0442\u043A\u0440\u044B\u0442\u044C").onClick(() => this.plugin.profile.openFullscreen()));
    new import_obsidian19.Setting(containerEl).setName("\u041D\u0430 \u0432\u0435\u0441\u044C \u043C\u043E\u043D\u0438\u0442\u043E\u0440 (\u041F\u041A)").setDesc("\u0422\u0435\u0440\u043C\u0438\u043D\u0430\u043B \u0437\u0430\u043D\u0438\u043C\u0430\u0435\u0442 \u0432\u0435\u0441\u044C \u044D\u043A\u0440\u0430\u043D \u043A\u043E\u043C\u043F\u044C\u044E\u0442\u0435\u0440\u0430, \u0431\u0435\u0437 \u0440\u0430\u043C\u043A\u0438 \u043E\u043A\u043D\u0430 \u0438 \u043F\u0430\u043D\u0435\u043B\u0438 \u0437\u0430\u0434\u0430\u0447.").addToggle(
      (t) => t.setValue(s.ownerMonitor).onChange(async (v) => {
        s.ownerMonitor = v;
        await save();
      })
    );
    new import_obsidian19.Setting(containerEl).setName("\u041E\u0442\u043A\u0440\u044B\u0432\u0430\u0442\u044C \u043F\u0440\u0438 \u0437\u0430\u043F\u0443\u0441\u043A\u0435").setDesc("\u0427\u0442\u043E \u043F\u043E\u043A\u0430\u0437\u0430\u0442\u044C, \u043A\u043E\u0433\u0434\u0430 \u0437\u0430\u043F\u0443\u0441\u043A\u0430\u0435\u0442\u0441\u044F Obsidian.").addDropdown(
      (d) => d.addOptions({ off: "\u041D\u0438\u0447\u0435\u0433\u043E", page: "\u0413\u043B\u0430\u0432\u043D\u0443\u044E \u0441\u0442\u0440\u0430\u043D\u0438\u0446\u0443", full: "\u0422\u0435\u0440\u043C\u0438\u043D\u0430\u043B \u043D\u0430 \u0432\u0435\u0441\u044C \u044D\u043A\u0440\u0430\u043D" }).setValue(s.ownerStart).onChange(async (v) => {
        s.ownerStart = v;
        await save();
      })
    );
  }
  /** Синхронизация. */
  /** Учёба: повторение заметок, карточки, огонь заметок. */
  tabStudy(containerEl) {
    const s = this.plugin.settings;
    const save = async () => {
      await this.plugin.saveSettings();
      this.plugin.study.changed();
    };
    new import_obsidian19.Setting(containerEl).setName("\u041F\u043E\u0432\u0442\u043E\u0440\u0435\u043D\u0438\u0435 \u0437\u0430\u043C\u0435\u0442\u043E\u043A").setDesc("\u0417\u0430\u043C\u0435\u0442\u043A\u0438 \u043C\u043E\u0434\u0443\u043B\u0435\u0439 \u0441 \u043F\u043E\u043C\u0435\u0442\u043A\u043E\u0439 \xAB\u0443\u0447\u0438\u0442\u044C\xBB (\u0438 \u0441 \u0442\u0435\u0433\u043E\u043C \u043D\u0438\u0436\u0435) \u043F\u043E\u0432\u0442\u043E\u0440\u044F\u044E\u0442\u0441\u044F \u0441\u043E \u0432\u0441\u0451 \u0431\u043E\u043B\u044C\u0448\u0438\u043C\u0438 \u043F\u0440\u043E\u043C\u0435\u0436\u0443\u0442\u043A\u0430\u043C\u0438, \u043A\u0430\u043A \u0432 Anki. \u0412\u043E\u043F\u0440\u043E\u0441\u044B \u043F\u043B\u0430\u0433\u0438\u043D \u0434\u0435\u043B\u0430\u0435\u0442 \u0438\u0437 \u0442\u0435\u043A\u0441\u0442\u0430 \u0437\u0430\u043C\u0435\u0442\u043A\u0438 \u0441\u0430\u043C. \u0420\u0430\u0441\u043F\u0438\u0441\u0430\u043D\u0438\u0435 \u043F\u0438\u0448\u0435\u0442\u0441\u044F \u0432 \u0441\u0432\u043E\u0439\u0441\u0442\u0432\u0430 \u0437\u0430\u043C\u0435\u0442\u043A\u0438 (sr-due, sr-interval, sr-ease, sr-streak \u2014 \u043A\u0430\u043A \u0443 \u043F\u043B\u0430\u0433\u0438\u043D\u0430 Spaced Repetition), \u043F\u043E\u044D\u0442\u043E\u043C\u0443 \u043F\u0435\u0440\u0435\u0435\u0437\u0436\u0430\u0435\u0442 \u0432\u043C\u0435\u0441\u0442\u0435 \u0441 \u0437\u0430\u043C\u0435\u0442\u043A\u043E\u0439 \u0438 \u0441\u0438\u043D\u0445\u0440\u043E\u043D\u0438\u0437\u0438\u0440\u0443\u0435\u0442\u0441\u044F.").addToggle(
      (t) => t.setValue(s.studyEnabled).onChange(async (v) => {
        s.studyEnabled = v;
        await save();
      })
    );
    new import_obsidian19.Setting(containerEl).setName("\u0427\u0442\u043E \u0443\u0447\u0438\u0442\u044C").setHeading();
    const mods = this.plugin.modules.list;
    if (!mods.length) {
      containerEl.createDiv({ cls: "setting-item-description fh-set-note", text: "\u041C\u043E\u0434\u0443\u043B\u0435\u0439 \u0433\u0440\u0430\u0444\u0430 \u043F\u043E\u043A\u0430 \u043D\u0435\u0442. \u0421\u043E\u0437\u0434\u0430\u0439\u0442\u0435 \u043C\u043E\u0434\u0443\u043B\u044C (\u043F\u0440\u0430\u0432\u044B\u0439 \u043A\u043B\u0438\u043A \u043F\u043E \u043F\u0430\u043F\u043A\u0435 \u2192 \xAB\u0421\u0434\u0435\u043B\u0430\u0442\u044C \u043C\u043E\u0434\u0443\u043B\u0435\u043C \u0433\u0440\u0430\u0444\u0430\xBB) \u0438 \u043E\u0442\u043C\u0435\u0442\u044C\u0442\u0435 \u0435\u0433\u043E \u0437\u0434\u0435\u0441\u044C \u2014 \u0438\u043B\u0438 \u0441\u0442\u0430\u0432\u044C\u0442\u0435 \u0437\u0430\u043C\u0435\u0442\u043A\u0430\u043C \u0442\u0435\u0433 \u043D\u0438\u0436\u0435." });
    }
    for (const m of mods) {
      const parent = this.plugin.modules.parentOf(m.id);
      const inherited = !m.study && !!parent && this.plugin.study.isStudyModule(parent);
      const item = new import_obsidian19.Setting(containerEl).setName(this.plugin.study.moduleName(m)).setDesc(inherited ? "\u0423\u0447\u0438\u0442\u0441\u044F \u0432\u043C\u0435\u0441\u0442\u0435 \u0441 \u0440\u043E\u0434\u0438\u0442\u0435\u043B\u044C\u0441\u043A\u0438\u043C \u043C\u043E\u0434\u0443\u043B\u0435\u043C." : m.kind === "tag" ? `\u0417\u0430\u043C\u0435\u0442\u043A\u0438 \u0441 \u0442\u0435\u0433\u043E\u043C #${m.value}` : `\u041F\u0430\u043F\u043A\u0430 ${m.value || "(\u043D\u0435 \u0432\u044B\u0431\u0440\u0430\u043D\u0430)"}`).addToggle(
        (t) => t.setValue(!!m.study || inherited).setDisabled(inherited).onChange(async (v) => {
          m.study = v;
          await save();
          this.display();
        })
      );
      item.nameEl.prepend(createSpan({ cls: "fh-set-dot", attr: { style: `background:${m.color}` } }));
    }
    new import_obsidian19.Setting(containerEl).setName("\u0422\u0435\u0433 \u0434\u043B\u044F \u043E\u0442\u0434\u0435\u043B\u044C\u043D\u044B\u0445 \u0437\u0430\u043C\u0435\u0442\u043E\u043A").setDesc("\u0417\u0430\u043C\u0435\u0442\u043A\u0430 \u0441 \u044D\u0442\u0438\u043C \u0442\u0435\u0433\u043E\u043C \u0443\u0447\u0438\u0442\u0441\u044F, \u0434\u0430\u0436\u0435 \u0435\u0441\u043B\u0438 \u043E\u043D\u0430 \u043D\u0435 \u0432 \u043C\u043E\u0434\u0443\u043B\u0435. \u0411\u0435\u0437 #.").addText(
      (t) => t.setValue(s.studyTag).onChange(async (v) => {
        s.studyTag = v.replace(/^#/, "").trim();
        await save();
      })
    );
    new import_obsidian19.Setting(containerEl).setName("\u041F\u043E\u0432\u0442\u043E\u0440\u0435\u043D\u0438\u0435").setHeading();
    new import_obsidian19.Setting(containerEl).setName("\u041D\u043E\u0432\u044B\u0445 \u0437\u0430\u043C\u0435\u0442\u043E\u043A \u0432 \u0434\u0435\u043D\u044C").setDesc("\u0421\u043A\u043E\u043B\u044C\u043A\u043E \u0435\u0449\u0451 \u043D\u0435 \u0438\u0437\u0443\u0447\u0435\u043D\u043D\u044B\u0445 \u0437\u0430\u043C\u0435\u0442\u043E\u043A \u0434\u043E\u0431\u0430\u0432\u043B\u044F\u0442\u044C \u0432 \u043F\u043E\u0432\u0442\u043E\u0440\u0435\u043D\u0438\u0435 \u0437\u0430 \u0434\u0435\u043D\u044C. \u041E\u0441\u0442\u0430\u043B\u044C\u043D\u044B\u0435 \u043F\u043E\u0434\u043E\u0436\u0434\u0443\u0442.").addSlider(
      (sl) => sl.setLimits(0, 50, 1).setValue(s.studyNewPerDay).setDynamicTooltip().onChange(async (v) => {
        s.studyNewPerDay = v;
        await save();
      })
    );
    new import_obsidian19.Setting(containerEl).setName("\u0412\u043E\u043F\u0440\u043E\u0441\u043E\u0432 \u043D\u0430 \u0437\u0430\u043C\u0435\u0442\u043A\u0443").setDesc("\u0421\u043A\u043E\u043B\u044C\u043A\u043E \u043A\u0430\u0440\u0442\u043E\u0447\u0435\u043A \u0441\u043F\u0440\u0430\u0448\u0438\u0432\u0430\u0442\u044C \u0437\u0430 \u043E\u0434\u043D\u043E \u043F\u043E\u0432\u0442\u043E\u0440\u0435\u043D\u0438\u0435 \u0437\u0430\u043C\u0435\u0442\u043A\u0438. \u0415\u0441\u043B\u0438 \u043A\u0430\u0440\u0442\u043E\u0447\u0435\u043A \u0431\u043E\u043B\u044C\u0448\u0435, \u043A\u0430\u0436\u0434\u044B\u0439 \u0440\u0430\u0437 \u0431\u0435\u0440\u0443\u0442\u0441\u044F \u0434\u0440\u0443\u0433\u0438\u0435, \u0430 \u0442\u0435, \u0447\u0442\u043E \u0432\u044B \u0437\u0430\u0431\u044B\u043B\u0438, \u2014 \u043F\u0435\u0440\u0432\u044B\u043C\u0438.").addSlider(
      (sl) => sl.setLimits(1, 10, 1).setValue(s.studyCardsPerNote).setDynamicTooltip().onChange(async (v) => {
        s.studyCardsPerNote = v;
        await save();
      })
    );
    new import_obsidian19.Setting(containerEl).setName("\u041F\u043E\u043C\u043E\u0449\u043D\u0438\u043A").setHeading();
    new import_obsidian19.Setting(containerEl).setName("\u0421\u043F\u0440\u0430\u0448\u0438\u0432\u0430\u0442\u044C \u0440\u0430\u0437 \u0432 \u0434\u0435\u043D\u044C \u043F\u0440\u043E \u043D\u0435\u0441\u0443\u0449\u0435\u0441\u0442\u0432\u0443\u044E\u0449\u0443\u044E \u0437\u0430\u043C\u0435\u0442\u043A\u0443").setDesc("\u041F\u0440\u0438 \u043E\u0442\u043A\u0440\u044B\u0442\u0438\u0438 Obsidian: \xAB\u041D\u0430\u043F\u0438\u0441\u0430\u0442\u044C \u0441\u0435\u0433\u043E\u0434\u043D\u044F \xAB\u2026\xBB? \u041D\u0430 \u043D\u0435\u0451 \u0441\u0441\u044B\u043B\u0430\u044E\u0442\u0441\u044F N \u0437\u0430\u043C\u0435\u0442\u043E\u043A\xBB. \u0421\u043E\u0437\u0434\u0430\u0442\u044C, \u0437\u0430\u0432\u0442\u0440\u0430 \u0438\u043B\u0438 \u043D\u0435 \u043F\u0440\u0435\u0434\u043B\u0430\u0433\u0430\u0442\u044C. \u0412\u0441\u0435 \u0438\u0434\u0435\u0438 \u2014 \u043D\u0430 \u044D\u043A\u0440\u0430\u043D\u0435 \xAB\u0418\u0434\u0435\u0438\xBB (\u043B\u0430\u043C\u043F\u043E\u0447\u043A\u0430 \u043D\u0430 \u043B\u0435\u043D\u0442\u0435).").addToggle(
      (t) => t.setValue(s.ideasDaily).onChange(async (v) => {
        s.ideasDaily = v;
        await this.plugin.saveSettings();
      })
    );
    containerEl.createDiv({
      cls: "setting-item-description fh-set-note",
      text: "\u041A\u0430\u0440\u0442\u043E\u0447\u043A\u0438 \u0438\u0437 \u0442\u0435\u043A\u0441\u0442\u0430: \xAB\u0432\u043E\u043F\u0440\u043E\u0441 :: \u043E\u0442\u0432\u0435\u0442\xBB; \xAB**\u0422\u0435\u0440\u043C\u0438\u043D** \u2014 \u043E\u043F\u0440\u0435\u0434\u0435\u043B\u0435\u043D\u0438\u0435\xBB \u0438\u043B\u0438 \xAB- \u0422\u0435\u0440\u043C\u0438\u043D: \u043E\u043F\u0440\u0435\u0434\u0435\u043B\u0435\u043D\u0438\u0435\xBB; \u043F\u0440\u0435\u0434\u043B\u043E\u0436\u0435\u043D\u0438\u0435 \u0441 **\u0436\u0438\u0440\u043D\u044B\u043C** \u0438\u043B\u0438 ==\u0432\u044B\u0434\u0435\u043B\u0435\u043D\u043D\u044B\u043C== \u0441\u043B\u043E\u0432\u043E\u043C (\u043E\u043D\u043E \u0441\u043A\u0440\u044B\u0432\u0430\u0435\u0442\u0441\u044F); \u0437\u0430\u0433\u043E\u043B\u043E\u0432\u043E\u043A \u0441 \u0442\u0435\u043A\u0441\u0442\u043E\u043C \u043F\u043E\u0434 \u043D\u0438\u043C; \u0435\u0441\u043B\u0438 \u043D\u0438\u0447\u0435\u0433\u043E \u0442\u0430\u043A\u043E\u0433\u043E \u043D\u0435\u0442 \u2014 \xAB\u043E \u0447\u0451\u043C \u0437\u0430\u043C\u0435\u0442\u043A\u0430?\xBB."
    });
  }
  tabSync(containerEl) {
    const s = this.plugin.settings;
    const save = () => this.plugin.saveSettings();
    new import_obsidian19.Setting(containerEl).setName("\u0421\u0438\u043D\u0445\u0440\u043E\u043D\u0438\u0437\u0430\u0446\u0438\u044F \u041F\u041A \u2194 \u0442\u0435\u043B\u0435\u0444\u043E\u043D").setHeading();
    new import_obsidian19.Setting(containerEl).setName("\u041F\u0430\u043D\u0435\u043B\u044C \u0441\u0438\u043D\u0445\u0440\u043E\u043D\u0438\u0437\u0430\u0446\u0438\u0438").setDesc("\u0412\u0441\u0442\u0440\u043E\u0435\u043D\u043D\u0430\u044F \u0441\u0438\u043D\u0445\u0440\u043E\u043D\u0438\u0437\u0430\u0446\u0438\u044F \u0431\u0435\u0437 \u043E\u0442\u0434\u0435\u043B\u044C\u043D\u044B\u0445 \u043F\u0440\u0438\u043B\u043E\u0436\u0435\u043D\u0438\u0439: Obsidian \u043D\u0430 \u041F\u041A \u2014 \u0441\u0435\u0440\u0432\u0435\u0440 \u0432 \u0434\u043E\u043C\u0430\u0448\u043D\u0435\u0439 \u0441\u0435\u0442\u0438 (\u0438\u043B\u0438 \u0432 \u0442\u043E\u0447\u043A\u0435 \u0434\u043E\u0441\u0442\u0443\u043F\u0430 \u0442\u0435\u043B\u0435\u0444\u043E\u043D\u0430), \u0442\u0435\u043B\u0435\u0444\u043E\u043D \u043F\u043E\u0434\u043A\u043B\u044E\u0447\u0430\u0435\u0442\u0441\u044F \u043F\u043E \u043A\u043E\u0434\u0443. \u0421\u043B\u043E\u0432\u0430, \u0441\u0435\u0440\u0438\u0438 \u0438 \u0436\u0438\u043B\u0435\u0446 \u0441\u0447\u0438\u0442\u0430\u044E\u0442\u0441\u044F \u043E\u0431\u0449\u0438\u043C\u0438. \u0420\u043E\u043B\u044C \u0443\u0441\u0442\u0440\u043E\u0439\u0441\u0442\u0432\u0430, \u0430\u0434\u0440\u0435\u0441 \u0438 \u043A\u043E\u0434 \u2014 \u0432 \u043F\u0430\u043D\u0435\u043B\u0438.").addButton(
      (b) => b.setButtonText("\u041E\u0442\u043A\u0440\u044B\u0442\u044C").setCta().onClick(() => void this.plugin.activateSync())
    );
    new import_obsidian19.Setting(containerEl).setName("\u041D\u0435 \u0441\u0438\u043D\u0445\u0440\u043E\u043D\u0438\u0437\u0438\u0440\u043E\u0432\u0430\u0442\u044C \u043F\u0430\u043F\u043A\u0438").setDesc("\u0427\u0435\u0440\u0435\u0437 \u0437\u0430\u043F\u044F\u0442\u0443\u044E \u0438\u043B\u0438 \u0441 \u043D\u043E\u0432\u043E\u0439 \u0441\u0442\u0440\u043E\u043A\u0438, \u043D\u0430\u043F\u0440\u0438\u043C\u0435\u0440: \u0410\u0440\u0445\u0438\u0432, \u0412\u0438\u0434\u0435\u043E. \u041F\u0430\u043F\u043A\u0430 \u043D\u0430\u0441\u0442\u0440\u043E\u0435\u043A .obsidian \u0438 \u0441\u043A\u0440\u044B\u0442\u044B\u0435 \u043F\u0430\u043F\u043A\u0438 \u043D\u0435 \u0441\u0438\u043D\u0445\u0440\u043E\u043D\u0438\u0437\u0438\u0440\u0443\u044E\u0442\u0441\u044F \u043D\u0438\u043A\u043E\u0433\u0434\u0430.").addTextArea(
      (t) => t.setPlaceholder("\u0410\u0440\u0445\u0438\u0432, \u0412\u0438\u0434\u0435\u043E").setValue(s.syncExclude).onChange(async (v) => {
        s.syncExclude = v;
        await save();
      })
    );
    new import_obsidian19.Setting(containerEl).setName("\u041C\u0430\u043A\u0441\u0438\u043C\u0430\u043B\u044C\u043D\u044B\u0439 \u0440\u0430\u0437\u043C\u0435\u0440 \u0444\u0430\u0439\u043B\u0430, \u041C\u0411").setDesc("\u0424\u0430\u0439\u043B\u044B \u043A\u0440\u0443\u043F\u043D\u0435\u0435 \u043F\u0440\u043E\u043F\u0443\u0441\u043A\u0430\u044E\u0442\u0441\u044F (\u0432\u0438\u0434\u0435\u043E, \u0430\u0440\u0445\u0438\u0432\u044B).").addText((t) => {
      t.inputEl.type = "number";
      t.setPlaceholder("50").setValue(String(s.syncMaxMB)).onChange(async (v) => {
        const n = parseFloat(v.replace(",", "."));
        s.syncMaxMB = Number.isFinite(n) && n > 0 ? n : 50;
        await save();
      });
    });
    new import_obsidian19.Setting(containerEl).setName("\u0421\u0442\u0430\u0442\u0443\u0441 \u0432 \u0441\u0442\u0440\u043E\u043A\u0435 \u0441\u043E\u0441\u0442\u043E\u044F\u043D\u0438\u044F (\u041F\u041A)").setDesc("\xAB\u21C5 \u043D\u0430 \u0441\u0432\u044F\u0437\u0438\xBB, \xAB\u21C5 2 \u043C\u0438\u043D \u043D\u0430\u0437\u0430\u0434\xBB \u0432\u043D\u0438\u0437\u0443 \u043E\u043A\u043D\u0430.").addToggle(
      (t) => t.setValue(s.syncStatusBar).onChange(async (v) => {
        s.syncStatusBar = v;
        await save();
        this.plugin.sync.refreshViews(false);
      })
    );
  }
  /** "Graph: modules" section with a small editor for each module. */
  displayModules(containerEl) {
    const s = this.plugin.settings;
    const changed2 = () => this.plugin.onModulesChanged();
    new import_obsidian19.Setting(containerEl).setName("\u0413\u0440\u0430\u0444: \u043C\u043E\u0434\u0443\u043B\u0438").setHeading();
    containerEl.createEl("p", {
      cls: "setting-item-description",
      text: "\u041C\u043E\u0434\u0443\u043B\u044C \u2014 \u0433\u0440\u0443\u043F\u043F\u0430 \u0437\u0430\u043C\u0435\u0442\u043E\u043A (\u043F\u0430\u043F\u043A\u0438 \u0438\u043B\u0438 \u0442\u0435\u0433\u0430), \u0432\u044B\u0434\u0435\u043B\u0435\u043D\u043D\u0430\u044F \u0441\u0432\u043E\u0438\u043C \u0446\u0432\u0435\u0442\u043E\u043C. \u041F\u043E \u0443\u043C\u043E\u043B\u0447\u0430\u043D\u0438\u044E \u044D\u0442\u043E \u043C\u044F\u0433\u043A\u0430\u044F \u0442\u0443\u043C\u0430\u043D\u043D\u043E\u0441\u0442\u044C, \u043A\u043E\u0442\u043E\u0440\u0430\u044F \u043F\u043E\u0432\u0442\u043E\u0440\u044F\u0435\u0442 \u0444\u043E\u0440\u043C\u0443 \u0433\u0440\u0443\u043F\u043F\u044B \u0438 \u0434\u0432\u0438\u0433\u0430\u0435\u0442\u0441\u044F \u0432\u043C\u0435\u0441\u0442\u0435 \u0441 \u0437\u0430\u043C\u0435\u0442\u043A\u0430\u043C\u0438: \u0433\u0440\u0430\u0444 \u0436\u0438\u0432\u0451\u0442 \u043E\u0431\u044B\u0447\u043D\u043E\u0439 \u0444\u0438\u0437\u0438\u043A\u043E\u0439 Obsidian, \u043D\u0438\u0447\u0435\u0433\u043E \u043D\u0435 \u0437\u0430\u043A\u0440\u0435\u043F\u043B\u0435\u043D\u043E. \u0411\u044B\u0441\u0442\u0440\u043E \u0441\u043E\u0437\u0434\u0430\u0442\u044C: \u043F\u0440\u0430\u0432\u044B\u0439 \u043A\u043B\u0438\u043A \u043F\u043E \u043F\u0430\u043F\u043A\u0435 \u2192 \xAB\u0421\u0434\u0435\u043B\u0430\u0442\u044C \u043C\u043E\u0434\u0443\u043B\u0435\u043C \u0433\u0440\u0430\u0444\u0430\xBB."
    });
    new import_obsidian19.Setting(containerEl).setName("\u041F\u043E\u043A\u0430\u0437\u044B\u0432\u0430\u0442\u044C \u043C\u043E\u0434\u0443\u043B\u0438").addToggle(
      (t) => t.setValue(s.modulesEnabled).onChange(async (v) => {
        s.modulesEnabled = v;
        await changed2();
      })
    );
    new import_obsidian19.Setting(containerEl).setName("\u0412\u0438\u0434 \u043C\u043E\u0434\u0443\u043B\u0435\u0439").setDesc("\u0422\u0443\u043C\u0430\u043D\u043D\u043E\u0441\u0442\u044C \u2014 \u043C\u044F\u0433\u043A\u043E\u0435 \u043E\u0431\u043B\u0430\u043A\u043E \u0446\u0432\u0435\u0442\u0430 \u043C\u043E\u0434\u0443\u043B\u044F \u0432\u043E\u043A\u0440\u0443\u0433 \u0435\u0433\u043E \u0437\u0430\u043C\u0435\u0442\u043E\u043A, \u043F\u043E\u0434\u043C\u043E\u0434\u0443\u043B\u0438 \u2014 \u043F\u043B\u043E\u0442\u043D\u044B\u0435 \u044F\u0434\u0440\u0430 \u0432\u043D\u0443\u0442\u0440\u0438. \u041A\u043E\u043D\u0442\u0443\u0440 \u2014 \u043F\u0440\u0435\u0436\u043D\u0438\u0439 \u0431\u0430\u0440\u044C\u0435\u0440 \u0441 \u043B\u0438\u043D\u0438\u0435\u0439 \u0433\u0440\u0430\u043D\u0438\u0446\u044B.").addDropdown(
      (d) => d.addOptions({ nebula: "\u0422\u0443\u043C\u0430\u043D\u043D\u043E\u0441\u0442\u044C (\u043D\u043E\u0432\u043E\u0435)", outline: "\u041A\u043E\u043D\u0442\u0443\u0440 \u0441 \u043B\u0438\u043D\u0438\u0435\u0439" }).setValue(s.moduleLook).onChange(async (v) => {
        s.moduleLook = v;
        await changed2();
        this.display();
      })
    );
    if (s.moduleLook === "outline") {
      new import_obsidian19.Setting(containerEl).setName("\u0424\u043E\u0440\u043C\u0430 \u0433\u0440\u0430\u043D\u0438\u0446\u044B").addDropdown(
        (d) => d.addOptions({ cloud: "\u041E\u0431\u043B\u0430\u043A\u043E \u2014 \u043F\u043E \u0444\u043E\u0440\u043C\u0435 \u0433\u0440\u0443\u043F\u043F\u044B", circle: "\u041A\u0440\u0443\u0433" }).setValue(s.moduleShape).onChange(async (v) => {
          s.moduleShape = v;
          await changed2();
        })
      );
      new import_obsidian19.Setting(containerEl).setName("\u041B\u0438\u043D\u0438\u044F \u0433\u0440\u0430\u043D\u0438\u0446\u044B \u043F\u043E \u0443\u043C\u043E\u043B\u0447\u0430\u043D\u0438\u044E").addDropdown(
        (d) => d.addOptions(LINE_STYLES).setValue(s.moduleLine).onChange(async (v) => {
          s.moduleLine = v;
          await changed2();
        })
      ).addSlider(
        (sl) => sl.setLimits(0.5, 3, 0.25).setValue(s.moduleLineWidth).setDynamicTooltip().onChange(async (v) => {
          s.moduleLineWidth = v;
          await changed2();
        })
      );
      new import_obsidian19.Setting(containerEl).setName("\u041F\u043E\u044F\u0432\u043B\u0435\u043D\u0438\u0435 \u043C\u043E\u0434\u0443\u043B\u044F").setDesc("\u041A\u0430\u043A \u0431\u0430\u0440\u044C\u0435\u0440 \u0432\u043E\u0437\u043D\u0438\u043A\u0430\u0435\u0442 \u043F\u0440\u0438 \u043E\u0442\u043A\u0440\u044B\u0442\u0438\u0438 \u0433\u0440\u0430\u0444\u0430 \u0438\u043B\u0438 \u0441\u043E\u0437\u0434\u0430\u043D\u0438\u0438 \u043C\u043E\u0434\u0443\u043B\u044F.").addDropdown(
        (d) => d.addOptions({ bubble: "\u041F\u0443\u0437\u044B\u0440\u044C \u2014 \u043D\u0430\u0434\u0443\u0432\u0430\u0435\u0442\u0441\u044F \u0438 \u043A\u043E\u043B\u044B\u0448\u0435\u0442\u0441\u044F", draw: "\u0417\u0430\u043A\u0440\u044B\u0432\u0430\u0435\u0442\u0441\u044F \u043F\u043E \u043A\u0440\u0443\u0433\u0443", none: "\u0411\u0435\u0437 \u0430\u043D\u0438\u043C\u0430\u0446\u0438\u0438" }).setValue(s.moduleIntro).onChange(async (v) => {
          s.moduleIntro = v;
          await changed2();
        })
      );
    }
    new import_obsidian19.Setting(containerEl).setName("\u0420\u0430\u0437\u043C\u0435\u0440 \u043C\u043E\u0434\u0443\u043B\u044F").setDesc("\u041E\u0431\u0449\u0438\u0439 \u043C\u0430\u0441\u0448\u0442\u0430\u0431 \u043E\u0431\u043B\u0430\u043A\u0430 (\u0438\u043B\u0438 \u0431\u0430\u0440\u044C\u0435\u0440\u0430).").addSlider(
      (sl) => sl.setLimits(0.5, 2.5, 0.1).setValue(s.moduleSize).setDynamicTooltip().onChange(async (v) => {
        s.moduleSize = v;
        await changed2();
      })
    );
    new import_obsidian19.Setting(containerEl).setName("\u041C\u043E\u0434\u0443\u043B\u0438-\u043F\u0443\u0437\u044B\u0440\u0438 (\u044D\u043A\u0441\u043F\u0435\u0440\u0438\u043C\u0435\u043D\u0442\u0430\u043B\u044C\u043D\u043E)").setDesc(
      "\u041C\u043E\u0434\u0443\u043B\u044C \u2014 \u043F\u0443\u0437\u044B\u0440\u044C \u0441\u0432\u043E\u0435\u0433\u043E \u0440\u0430\u0437\u043C\u0435\u0440\u0430 (\u043F\u043E \u0447\u0438\u0441\u043B\u0443 \u0437\u0430\u043C\u0435\u0442\u043E\u043A): \u0435\u0433\u043E \u0437\u0430\u043C\u0435\u0442\u043A\u0438 \u043F\u043B\u0430\u0432\u0430\u044E\u0442 \u0432\u043D\u0443\u0442\u0440\u0438 \u0438 \u043E\u0442\u0441\u043A\u0430\u043A\u0438\u0432\u0430\u044E\u0442 \u043E\u0442 \u0441\u0442\u0435\u043D\u043A\u0438, \u043F\u0443\u0437\u044B\u0440\u0438 \u0441\u0442\u0430\u043B\u043A\u0438\u0432\u0430\u044E\u0442\u0441\u044F \u0438 \u0440\u0430\u0441\u0442\u0430\u043B\u043A\u0438\u0432\u0430\u044E\u0442 \u0434\u0440\u0443\u0433 \u0434\u0440\u0443\u0433\u0430, \u043D\u0435 \u043D\u0430\u043A\u043B\u0430\u0434\u044B\u0432\u0430\u044F\u0441\u044C \u0438 \u043D\u0435 \u0441\u0436\u0438\u043C\u0430\u044F\u0441\u044C. \u0417\u0430\u043C\u0435\u0442\u043A\u0438 \u0432\u043D\u0435 \u043C\u043E\u0434\u0443\u043B\u0435\u0439 \u0436\u0438\u0432\u0443\u0442 \u043E\u0431\u044B\u0447\u043D\u043E\u0439 \u0444\u0438\u0437\u0438\u043A\u043E\u0439 \u0433\u0440\u0430\u0444\u0430."
    ).addToggle(
      (t) => t.setValue(s.moduleBubbles).onChange(async (v) => {
        s.moduleBubbles = v;
        await changed2();
        this.display();
      })
    );
    if (s.moduleBubbles) {
      new import_obsidian19.Setting(containerEl).setName("\u041F\u043B\u0430\u0432\u0430\u043D\u0438\u0435 \u0437\u0430\u043C\u0435\u0442\u043E\u043A").setDesc("\u041D\u0430\u0441\u043A\u043E\u043B\u044C\u043A\u043E \u0437\u0430\u043C\u0435\u0442\u043A\u0438 \u0434\u0440\u0435\u0439\u0444\u0443\u044E\u0442 \u0432\u043D\u0443\u0442\u0440\u0438 \u043F\u0443\u0437\u044B\u0440\u044F. 0 \u2014 \u0443\u0441\u043F\u043E\u043A\u0430\u0438\u0432\u0430\u044E\u0442\u0441\u044F \u0438 \u0437\u0430\u043C\u0438\u0440\u0430\u044E\u0442 (\u043C\u0435\u043D\u044C\u0448\u0435 \u043D\u0430\u0433\u0440\u0443\u0437\u043A\u0430, \u043E\u0441\u043E\u0431\u0435\u043D\u043D\u043E \u043D\u0430 \u0442\u0435\u043B\u0435\u0444\u043E\u043D\u0435).").addSlider(
        (sl) => sl.setLimits(0, 1, 0.05).setValue(s.moduleFloat).setDynamicTooltip().onChange(async (v) => {
          s.moduleFloat = v;
          await changed2();
        })
      );
    }
    new import_obsidian19.Setting(containerEl).setName("\u041E\u0442\u0434\u0435\u043B\u044C\u043D\u043E\u0435 \u043C\u0435\u0441\u0442\u043E \u0434\u043B\u044F \u043A\u0430\u0436\u0434\u043E\u0433\u043E \u043C\u043E\u0434\u0443\u043B\u044F").setDesc(
      "\u041C\u043E\u0434\u0443\u043B\u0438 \u043D\u0435 \u0437\u0430\u0445\u043E\u0434\u044F\u0442 \u0434\u0440\u0443\u0433 \u0432 \u0434\u0440\u0443\u0433\u0430: \u0438\u0445 \u0440\u0430\u0437\u0434\u0432\u0438\u0433\u0430\u0435\u0442, \u043F\u043E\u043A\u0430 \u0431\u0430\u0440\u044C\u0435\u0440\u044B \u043D\u0435 \u043F\u0435\u0440\u0435\u0441\u0442\u0430\u043D\u0443\u0442 \u043F\u0435\u0440\u0435\u0441\u0435\u043A\u0430\u0442\u044C\u0441\u044F (\u0441\u0442\u043E\u044F\u0442\u044C \u0432\u043F\u043B\u043E\u0442\u043D\u0443\u044E \u043C\u043E\u0436\u043D\u043E). \u0417\u0430\u043C\u0435\u0442\u043A\u0430 \u0432\u0445\u043E\u0434\u0438\u0442 \u0442\u043E\u043B\u044C\u043A\u043E \u0432 \u043E\u0434\u0438\u043D \u043C\u043E\u0434\u0443\u043B\u044C \u2014 \u0441\u0430\u043C\u044B\u0439 \u043A\u043E\u043D\u043A\u0440\u0435\u0442\u043D\u044B\u0439 (\u043F\u043E\u0434\u043F\u0430\u043F\u043A\u0430 \u0432\u0430\u0436\u043D\u0435\u0435 \u043F\u0430\u043F\u043A\u0438, \u0442\u0435\u0433 \u0432\u0430\u0436\u043D\u0435\u0435 \u043F\u0430\u043F\u043A\u0438). \u0427\u0443\u0436\u0438\u0435 \u0437\u0430\u043C\u0435\u0442\u043A\u0438 \u0432\u044B\u0442\u0430\u043B\u043A\u0438\u0432\u0430\u044E\u0442\u0441\u044F \u0437\u0430 \u0431\u0430\u0440\u044C\u0435\u0440."
    ).addToggle(
      (t) => t.setValue(s.moduleSeparate).onChange(async (v) => {
        s.moduleSeparate = v;
        await changed2();
      })
    ).addSlider(
      (sl) => sl.setLimits(0, 200, 5).setValue(s.moduleGap).setDynamicTooltip().onChange(async (v) => {
        s.moduleGap = v;
        await changed2();
      })
    );
    new import_obsidian19.Setting(containerEl).setName("\u0422\u0432\u0451\u0440\u0434\u044B\u0435 \u0431\u0430\u0440\u044C\u0435\u0440\u044B (\u0441\u0442\u0430\u0440\u044B\u0439 \u0440\u0435\u0436\u0438\u043C)").setDesc(
      "\u0417\u0430\u043C\u0435\u0442\u043A\u0438 \u043C\u043E\u0434\u0443\u043B\u044F \u043D\u0435 \u043C\u043E\u0433\u0443\u0442 \u0432\u044B\u0439\u0442\u0438 \u0437\u0430 \u0435\u0433\u043E \u0431\u0430\u0440\u044C\u0435\u0440, \u0430 \u0447\u0443\u0436\u0438\u0435 \u2014 \u0437\u0430\u0439\u0442\u0438 \u0432\u043D\u0443\u0442\u0440\u044C: \u043F\u043B\u0430\u0433\u0438\u043D \u043F\u043E\u0441\u0442\u043E\u044F\u043D\u043D\u043E \u0441\u0442\u0430\u0432\u0438\u0442 \u0438\u0445 \u043D\u0430 \u043A\u0440\u0430\u0439. \u0418\u0437-\u0437\u0430 \u044D\u0442\u043E\u0433\u043E \u0433\u0440\u0430\u0444 \u0434\u0432\u0438\u0433\u0430\u0435\u0442\u0441\u044F \u0440\u044B\u0432\u043A\u0430\u043C\u0438 \u0438 \u043C\u043E\u0434\u0443\u043B\u0438 \xAB\u043D\u0435 \u0448\u0435\u0432\u0435\u043B\u044F\u0442\u0441\u044F\xBB \u2014 \u043F\u043E \u0443\u043C\u043E\u043B\u0447\u0430\u043D\u0438\u044E \u0432\u044B\u043A\u043B\u044E\u0447\u0435\u043D\u043E."
    ).addToggle(
      (t) => t.setValue(s.moduleSolid).onChange(async (v) => {
        s.moduleSolid = v;
        await changed2();
      })
    );
    new import_obsidian19.Setting(containerEl).setName("\u0417\u0430\u043B\u0438\u0432\u043A\u0430, \u043F\u043E\u0434\u043F\u0438\u0441\u0438, \u0430\u043D\u0438\u043C\u0430\u0446\u0438\u044F").addToggle(
      (t) => t.setTooltip("\u041F\u043E\u043B\u0443\u043F\u0440\u043E\u0437\u0440\u0430\u0447\u043D\u0430\u044F \u0437\u0430\u043B\u0438\u0432\u043A\u0430").setValue(s.moduleFill).onChange(async (v) => {
        s.moduleFill = v;
        await changed2();
      })
    ).addToggle(
      (t) => t.setTooltip("\u041F\u043E\u0434\u043F\u0438\u0441\u044C \u0441 \u043D\u0430\u0437\u0432\u0430\u043D\u0438\u0435\u043C \u0438 \u0447\u0438\u0441\u043B\u043E\u043C \u0437\u0430\u043C\u0435\u0442\u043E\u043A").setValue(s.moduleLabels).onChange(async (v) => {
        s.moduleLabels = v;
        await changed2();
      })
    ).addToggle(
      (t) => t.setTooltip("\u041E\u0431\u043B\u0430\u043A\u043E \u043C\u0435\u0434\u043B\u0435\u043D\u043D\u043E \u0434\u044B\u0448\u0438\u0442; \u0443 \u043A\u043E\u043D\u0442\u0443\u0440\u0430 \u2014 \u0437\u0443\u0431\u0446\u044B/\u0448\u0442\u0440\u0438\u0445\u0438/\u0432\u043E\u043B\u043D\u0430 \u043F\u043E\u043B\u0437\u0443\u0442 \u0432\u0434\u043E\u043B\u044C \u0433\u0440\u0430\u043D\u0438\u0446\u044B").setValue(s.moduleAnimate).onChange(async (v) => {
        s.moduleAnimate = v;
        await changed2();
      })
    );
    const folders = this.app.vault.getAllLoadedFiles().filter((f) => f instanceof import_obsidian20.TFolder && !f.isRoot()).map((f) => f.path).sort((a, b) => a.localeCompare(b));
    const lineOptions = { default: `\u041F\u043E \u0443\u043C\u043E\u043B\u0447\u0430\u043D\u0438\u044E (${LINE_STYLES[s.moduleLine]})` };
    for (const [k, v] of Object.entries(LINE_STYLES)) lineOptions[k] = v;
    s.modules.forEach((m, i) => {
      const box = containerEl.createDiv({ cls: "fh-module-box" });
      box.style.setProperty("--fh-module-color", m.color);
      new import_obsidian19.Setting(box).setName(`\u041C\u043E\u0434\u0443\u043B\u044C ${i + 1}`).addText(
        (t) => t.setPlaceholder("\u041D\u0430\u0437\u0432\u0430\u043D\u0438\u0435").setValue(m.name).onChange(async (v) => {
          m.name = v;
          await changed2();
        })
      ).addColorPicker(
        (c) => c.setValue(m.color).onChange(async (v) => {
          m.color = v;
          box.style.setProperty("--fh-module-color", v);
          await changed2();
        })
      ).addExtraButton(
        (b) => b.setIcon("trash-2").setTooltip("\u0423\u0434\u0430\u043B\u0438\u0442\u044C \u043C\u043E\u0434\u0443\u043B\u044C").onClick(async () => {
          this.plugin.modules.remove(m.id);
          await changed2();
          this.display();
        })
      );
      const mods = this.plugin.modules;
      const below = /* @__PURE__ */ new Set([m.id, ...mods.descendants(m.id).map((d) => d.id)]);
      const parentOptions = { "": "\u2014 \u043D\u0435\u0442, \u043E\u0442\u0434\u0435\u043B\u044C\u043D\u044B\u0439 \u043C\u043E\u0434\u0443\u043B\u044C \u2014" };
      for (const o of s.modules) {
        if (below.has(o.id)) continue;
        parentOptions[o.id] = `${"\u203A ".repeat(mods.depth(o.id))}${o.name || "\u0411\u0435\u0437 \u043D\u0430\u0437\u0432\u0430\u043D\u0438\u044F"}`;
      }
      new import_obsidian19.Setting(box).setName("\u0412\u043D\u0443\u0442\u0440\u0438 \u043C\u043E\u0434\u0443\u043B\u044F").setDesc(
        m.parent && mods.parentOf(m.id) ? "\u041F\u043E\u0434\u043C\u043E\u0434\u0443\u043B\u044C: \u043B\u0435\u0436\u0438\u0442 \u0432\u043D\u0443\u0442\u0440\u0438 \u0431\u0430\u0440\u044C\u0435\u0440\u0430 \u0440\u043E\u0434\u0438\u0442\u0435\u043B\u044F \u0438 \u0431\u0435\u0440\u0451\u0442 \u0442\u043E\u043B\u044C\u043A\u043E \u0435\u0433\u043E \u0437\u0430\u043C\u0435\u0442\u043A\u0438 (\u0433\u043B\u0430\u0432\u0430, \u0442\u0435\u043C\u0430)." : "\u0421\u0434\u0435\u043B\u0430\u0442\u044C \u043F\u043E\u0434\u043C\u043E\u0434\u0443\u043B\u0435\u043C: \u043E\u043D \u0440\u0430\u0437\u0434\u0435\u043B\u0438\u0442 \u0432\u044B\u0431\u0440\u0430\u043D\u043D\u044B\u0439 \u043C\u043E\u0434\u0443\u043B\u044C \u043D\u0430 \u0447\u0430\u0441\u0442\u0438 \u0432\u043D\u0443\u0442\u0440\u0438 \u0435\u0433\u043E \u0431\u0430\u0440\u044C\u0435\u0440\u0430."
      ).addDropdown(
        (d) => d.addOptions(parentOptions).setValue(m.parent && parentOptions[m.parent] ? m.parent : "").onChange(async (v) => {
          m.parent = v || void 0;
          mods.invalidate();
          await changed2();
          this.display();
        })
      );
      const member = new import_obsidian19.Setting(box).setName("\u0421\u043E\u0441\u0442\u0430\u0432").addDropdown(
        (d) => d.addOptions({ folder: "\u041F\u0430\u043F\u043A\u0430", tag: "\u0422\u0435\u0433" }).setValue(m.kind).onChange(async (v) => {
          m.kind = v;
          m.value = "";
          await changed2();
          this.display();
        })
      );
      if (m.kind === "folder" && folders.length <= 400) {
        member.addDropdown((d) => {
          d.addOption("", "\u2014 \u0432\u044B\u0431\u0435\u0440\u0438\u0442\u0435 \u043F\u0430\u043F\u043A\u0443 \u2014");
          for (const f of folders) d.addOption(f, f);
          d.setValue(m.value).onChange(async (v) => {
            m.value = v;
            if (!m.name || m.name === "\u041D\u043E\u0432\u044B\u0439 \u043C\u043E\u0434\u0443\u043B\u044C") m.name = v.split("/").pop() ?? v;
            await changed2();
            this.display();
          });
        });
      } else {
        member.addText(
          (t) => t.setPlaceholder(m.kind === "tag" ? "\u0442\u0435\u0433 \u0431\u0435\u0437 #" : "\u041F\u0443\u0442\u044C \u043A \u043F\u0430\u043F\u043A\u0435").setValue(m.value).onChange(async (v) => {
            m.value = v.trim();
            await changed2();
          })
        );
      }
      new import_obsidian19.Setting(box).setName("\u0413\u0440\u0430\u043D\u0438\u0446\u0430 \u0438 \u0442\u043E\u0447\u043A\u0438").addDropdown(
        (d) => d.addOptions(lineOptions).setValue(m.line).onChange(async (v) => {
          m.line = v;
          await changed2();
        })
      ).addToggle(
        (t) => t.setTooltip("\u041A\u0440\u0430\u0441\u0438\u0442\u044C \u0442\u043E\u0447\u043A\u0438 \u043C\u043E\u0434\u0443\u043B\u044F \u0432 \u0435\u0433\u043E \u0446\u0432\u0435\u0442 (\u043F\u043E\u044F\u0432\u0438\u0442\u0441\u044F \u043F\u043E\u0441\u043B\u0435 \u043F\u043E\u0432\u0442\u043E\u0440\u043D\u043E\u0433\u043E \u043E\u0442\u043A\u0440\u044B\u0442\u0438\u044F \u0433\u0440\u0430\u0444\u0430)").setValue(m.colorNodes).onChange(async (v) => {
          m.colorNodes = v;
          await changed2();
        })
      );
      new import_obsidian19.Setting(box).setName("\u0423\u0447\u0438\u0442\u044C").setDesc("\u041F\u043E\u0432\u0442\u043E\u0440\u044F\u0442\u044C \u0437\u0430\u043C\u0435\u0442\u043A\u0438 \u043C\u043E\u0434\u0443\u043B\u044F (\u0432\u043A\u043B\u0430\u0434\u043A\u0430 \xAB\u0423\u0447\u0451\u0431\u0430\xBB). \u041F\u043E\u0434\u043C\u043E\u0434\u0443\u043B\u0438 \u0443\u0447\u0430\u0442\u0441\u044F \u0432\u043C\u0435\u0441\u0442\u0435 \u0441 \u043D\u0438\u043C.").addToggle(
        (t) => t.setValue(!!m.study).onChange(async (v) => {
          m.study = v;
          await changed2();
          this.plugin.study.changed();
        })
      );
    });
    new import_obsidian19.Setting(containerEl).addButton(
      (b) => b.setButtonText("\u0414\u043E\u0431\u0430\u0432\u0438\u0442\u044C \u043C\u043E\u0434\u0443\u043B\u044C").setCta().onClick(async () => {
        s.modules.push({
          id: newModuleId(),
          name: "\u041D\u043E\u0432\u044B\u0439 \u043C\u043E\u0434\u0443\u043B\u044C",
          kind: "folder",
          value: "",
          color: MODULE_COLORS[s.modules.length % MODULE_COLORS.length],
          colorNodes: true,
          line: "default"
        });
        await changed2();
        this.display();
      })
    );
  }
};

// src/main.ts
var INDEX_KEY = "folder-index";
var FolderHubPlugin = class extends import_obsidian21.Plugin {
  constructor() {
    super(...arguments);
    /** Words written on all devices together (the owner is one person). */
    this.wordStats = {};
    /** Words written on this device; saved in data.json. */
    this.localStats = {};
    this.tracker = new WordTracker(this);
    this.graphTree = new GraphTree(this);
    this.graphFx = new GraphFx(this);
    this.modules = new GraphModules(this);
    this.colorSyncTimer = null;
    this.levels = new BranchLevels(this);
    this.profile = new OwnerProfile(this);
    this.ascii = new AsciiScenes(this);
    this.desk = new AsciiDesk();
    this.survivor = new SurvivorManager(this);
    this.workouts = new WorkoutTracker(this);
    this.sync = new SyncManager(this);
    this.widgets = new WidgetExport(this);
    this.study = new StudyManager(this);
    this.ideas = new IdeasManager(this);
    this.studyEl = null;
    this.statusEl = null;
    this.saveStatsTimer = null;
    this.pending = /* @__PURE__ */ new Set();
    this.flushTimer = null;
    this.highlightTimer = null;
    this.queue = Promise.resolve();
    this.styleEl = null;
    this.lastCalendarSig = "";
    this.lastTreeSig = "";
    /** Editor extensions, switched on and off by settings (the array is registered once). */
    this.editorExtensions = [];
    this.markerExt = null;
    /** Folder path → index note path (null = none). Cleared on any vault/metadata change. */
    this.indexCache = /* @__PURE__ */ new Map();
    /** Choices made in this session, before the metadata cache has caught up. */
    this.indexOverride = /* @__PURE__ */ new Map();
  }
  async onload() {
    await this.loadSettings();
    await this.sync.load();
    this.recombine(false);
    this.addSettingTab(new FolderHubSettingTab(this.app, this));
    this.styleEl = document.head.createEl("style", { attr: { id: "folder-hub-dynamic" } });
    this.register(() => this.styleEl?.remove());
    document.body.toggleClass("fh-reduce-motion", this.motionReduced());
    this.register(() => document.body.removeClass("fh-reduce-motion"));
    this.applyDesk();
    this.register(() => this.desk.stop());
    this.levels.start();
    this.modules.start();
    this.profile.start();
    this.ascii.start();
    this.survivor.start();
    const clearIndex = () => this.invalidateIndexCache();
    this.registerEvent(this.app.vault.on("create", clearIndex));
    this.registerEvent(this.app.vault.on("delete", clearIndex));
    this.registerEvent(this.app.vault.on("rename", clearIndex));
    this.registerEvent(this.app.metadataCache.on("changed", clearIndex));
    this.registerView(VIEW_TYPE_CALENDAR, (leaf) => new CalendarView(leaf, this));
    this.addRibbonIcon("calendar-days", "ObsOrg: \u043A\u0430\u043B\u0435\u043D\u0434\u0430\u0440\u044C \u0438 \u0441\u0447\u0451\u0442\u0447\u0438\u043A \u0441\u043B\u043E\u0432", () => void this.activateCalendar());
    this.addRibbonIcon("monitor", "ObsOrg: \u0442\u0435\u0440\u043C\u0438\u043D\u0430\u043B \u0432\u043B\u0430\u0434\u0435\u043B\u044C\u0446\u0430 \u043D\u0430 \u0432\u0435\u0441\u044C \u044D\u043A\u0440\u0430\u043D", () => this.profile.openFullscreen());
    this.registerView(VIEW_TYPE_SYNC, (leaf) => new SyncView(leaf, this));
    this.addRibbonIcon("refresh-cw", "ObsOrg: \u0441\u0438\u043D\u0445\u0440\u043E\u043D\u0438\u0437\u0430\u0446\u0438\u044F \u041F\u041A \u2194 \u0442\u0435\u043B\u0435\u0444\u043E\u043D", () => void this.activateSync());
    this.addCommand({
      id: "sync-now",
      name: "\u0421\u0438\u043D\u0445\u0440\u043E\u043D\u0438\u0437\u0430\u0446\u0438\u044F: \u0441\u0438\u043D\u0445\u0440\u043E\u043D\u0438\u0437\u0438\u0440\u043E\u0432\u0430\u0442\u044C \u0441\u0435\u0439\u0447\u0430\u0441",
      callback: () => void this.sync.syncNow(true)
    });
    this.addCommand({
      id: "open-sync",
      name: "\u0421\u0438\u043D\u0445\u0440\u043E\u043D\u0438\u0437\u0430\u0446\u0438\u044F: \u043E\u0442\u043A\u0440\u044B\u0442\u044C \u043F\u0430\u043D\u0435\u043B\u044C",
      callback: () => void this.activateSync()
    });
    this.registerView(VIEW_TYPE_STUDY, (leaf) => new StudyView(leaf, this));
    this.addRibbonIcon("graduation-cap", "ObsOrg: \u0443\u0447\u0451\u0431\u0430 (\u043F\u043E\u0432\u0442\u043E\u0440\u0435\u043D\u0438\u0435)", () => void this.activateStudy());
    this.addCommand({ id: "study-open", name: "\u0423\u0447\u0451\u0431\u0430: \u043E\u0442\u043A\u0440\u044B\u0442\u044C", callback: () => void this.activateStudy() });
    this.addCommand({
      id: "study-review",
      name: "\u0423\u0447\u0451\u0431\u0430: \u043F\u043E\u0432\u0442\u043E\u0440\u0438\u0442\u044C (\u043E\u0447\u0435\u0440\u0435\u0434\u044C \u043D\u0430 \u0441\u0435\u0433\u043E\u0434\u043D\u044F)",
      callback: () => {
        const q = this.study.queue();
        if (!q.length) new import_obsidian21.Notice("\u041D\u0430 \u0441\u0435\u0433\u043E\u0434\u043D\u044F \u043F\u043E\u0432\u0442\u043E\u0440\u044F\u0442\u044C \u043D\u0435\u0447\u0435\u0433\u043E \u2014 \u0432\u0441\u0435 \u043E\u0433\u043D\u0438 \u0433\u043E\u0440\u044F\u0442.");
        else new ReviewModal(this, q).open();
      }
    });
    this.addCommand({
      id: "study-review-note",
      name: "\u0423\u0447\u0451\u0431\u0430: \u043F\u043E\u0432\u0442\u043E\u0440\u0438\u0442\u044C \u0442\u0435\u043A\u0443\u0449\u0443\u044E \u0437\u0430\u043C\u0435\u0442\u043A\u0443",
      checkCallback: (checking) => {
        const f = this.app.workspace.getActiveFile();
        const item = f ? this.study.itemFor(f) : void 0;
        if (!item) return false;
        if (!checking) new ReviewModal(this, [item]).open();
        return true;
      }
    });
    this.addCommand({
      id: "study-toggle-note",
      name: "\u0423\u0447\u0451\u0431\u0430: \u0443\u0447\u0438\u0442\u044C / \u043D\u0435 \u0443\u0447\u0438\u0442\u044C \u0442\u0435\u043A\u0443\u0449\u0443\u044E \u0437\u0430\u043C\u0435\u0442\u043A\u0443",
      checkCallback: (checking) => {
        const f = this.app.workspace.getActiveFile();
        if (!f || f.extension !== "md") return false;
        if (!checking) void this.toggleStudy(f);
        return true;
      }
    });
    this.addCommand({
      id: "study-recall-note",
      name: "\u0423\u0447\u0451\u0431\u0430: \u043F\u0440\u043E\u0432\u0435\u0440\u0438\u0442\u044C \u043F\u043E \u043F\u0430\u043C\u044F\u0442\u0438 \u0442\u0435\u043A\u0443\u0449\u0443\u044E \u0437\u0430\u043C\u0435\u0442\u043A\u0443",
      checkCallback: (checking) => {
        const f = this.app.workspace.getActiveFile();
        if (!f || f.extension !== "md") return false;
        if (!checking) {
          const item = this.study.itemFor(f) ?? { file: f, module: null, state: null, fire: { level: 0, state: "new", inDays: 0 } };
          new ReviewModal(this, [item], { recall: true }).open();
        }
        return true;
      }
    });
    this.registerEditorExtension(this.editorExtensions);
    this.applyEditorExtensions();
    this.registerView(VIEW_TYPE_IDEAS, (leaf) => new IdeasView(leaf, this));
    this.addRibbonIcon("lightbulb", "ObsOrg: \u0438\u0434\u0435\u0438 \u0434\u043B\u044F \u0437\u0430\u043C\u0435\u0442\u043E\u043A", () => void this.activateIdeas());
    this.addCommand({ id: "ideas-open", name: "\u041F\u043E\u043C\u043E\u0449\u043D\u0438\u043A: \u0438\u0434\u0435\u0438 \u0434\u043B\u044F \u0437\u0430\u043C\u0435\u0442\u043E\u043A", callback: () => void this.activateIdeas() });
    this.addCommand({
      id: "ideas-ask",
      name: "\u041F\u043E\u043C\u043E\u0449\u043D\u0438\u043A: \u043A\u0430\u043A\u0443\u044E \u0437\u0430\u043C\u0435\u0442\u043A\u0443 \u043D\u0430\u043F\u0438\u0441\u0430\u0442\u044C \u0441\u0435\u0433\u043E\u0434\u043D\u044F?",
      callback: async () => {
        this.ideas.data.asked = "";
        const before = this.settings.ideasDaily;
        this.settings.ideasDaily = true;
        await this.ideas.askToday();
        this.settings.ideasDaily = before;
        if (!this.ideas.data.asked) new import_obsidian21.Notice("\u0412\u0441\u0435 \u0441\u0441\u044B\u043B\u043A\u0438 \u0432\u0435\u0434\u0443\u0442 \u043D\u0430 \u0441\u0443\u0449\u0435\u0441\u0442\u0432\u0443\u044E\u0449\u0438\u0435 \u0437\u0430\u043C\u0435\u0442\u043A\u0438.");
      }
    });
    this.registerView(VIEW_TYPE_STATS, (leaf) => new StatsView(leaf, this));
    this.addRibbonIcon("dumbbell", "ObsOrg: \u0441\u0442\u0430\u0442\u0438\u0441\u0442\u0438\u043A\u0430 \u0442\u0440\u0435\u043D\u0438\u0440\u043E\u0432\u043E\u043A", () => void this.activateStats());
    this.registerObsidianProtocolHandler("obsorg", (params) => {
      const open = params.open ?? "";
      if (open === "calendar") void this.activateCalendar();
      else if (open === "day" && /^\d{4}-\d{2}-\d{2}$/.test(params.date ?? "")) void this.workouts.openDay(params.date);
      else void this.activateStats();
    });
    this.addCommand({
      id: "open-stats",
      name: "\u0421\u0442\u0430\u0442\u0438\u0441\u0442\u0438\u043A\u0430: \u043E\u0442\u043A\u0440\u044B\u0442\u044C \u0442\u0440\u0435\u043D\u0438\u0440\u043E\u0432\u043A\u0438",
      callback: () => void this.activateStats()
    });
    this.addCommand({
      id: "add-workout",
      name: "\u0422\u0440\u0435\u043D\u0438\u0440\u043E\u0432\u043A\u0430: \u0437\u0430\u043F\u0438\u0441\u0430\u0442\u044C \u0432 \u0437\u0430\u043C\u0435\u0442\u043A\u0443 \u0434\u043D\u044F",
      callback: () => new AddWorkoutModal(this).open()
    });
    this.addCommand({
      id: "add-weight",
      name: "\u0412\u0435\u0441: \u0437\u0430\u043F\u0438\u0441\u0430\u0442\u044C \u0432\u0435\u0441 \u0442\u0435\u043B\u0430",
      callback: () => new WeightModal(this, this.workouts.weight()?.current).open()
    });
    this.addCommand({
      id: "add-meal",
      name: "\u041F\u0438\u0442\u0430\u043D\u0438\u0435: \u0437\u0430\u043F\u0438\u0441\u0430\u0442\u044C \u043F\u0440\u0438\u0451\u043C \u043F\u0438\u0449\u0438",
      callback: () => new MealModal(this).open()
    });
    this.addCommand({
      id: "open-owner-terminal",
      name: "\u0412\u043B\u0430\u0434\u0435\u043B\u0435\u0446: \u043E\u0442\u043A\u0440\u044B\u0442\u044C \u0442\u0435\u0440\u043C\u0438\u043D\u0430\u043B \u043D\u0430 \u0432\u0435\u0441\u044C \u044D\u043A\u0440\u0430\u043D",
      callback: () => this.profile.openFullscreen()
    });
    this.addCommand({
      id: "open-owner-page",
      name: "\u0412\u043B\u0430\u0434\u0435\u043B\u0435\u0446: \u043E\u0442\u043A\u0440\u044B\u0442\u044C \u0433\u043B\u0430\u0432\u043D\u0443\u044E \u0441\u0442\u0440\u0430\u043D\u0438\u0446\u0443",
      callback: () => void this.profile.open()
    });
    this.addCommand({
      id: "set-current-note-as-index",
      name: "\u041F\u0430\u043F\u043A\u0438: \u0441\u0434\u0435\u043B\u0430\u0442\u044C \u0442\u0435\u043A\u0443\u0449\u0443\u044E \u0437\u0430\u043C\u0435\u0442\u043A\u0443 \u0433\u043B\u0430\u0432\u043D\u044B\u043C \u0444\u0430\u0439\u043B\u043E\u043C \u043F\u0430\u043F\u043A\u0438",
      checkCallback: (checking) => {
        const file = this.app.workspace.getActiveFile();
        if (!file || file.extension !== "md" || !file.parent || file.parent.isRoot()) return false;
        if (this.findIndex(file.parent) === file) return false;
        if (!checking) void this.setAsIndex(file);
        return true;
      }
    });
    this.addCommand({
      id: "module-from-current-folder",
      name: "\u0413\u0440\u0430\u0444: \u0441\u0434\u0435\u043B\u0430\u0442\u044C \u043F\u0430\u043F\u043A\u0443 \u0442\u0435\u043A\u0443\u0449\u0435\u0439 \u0437\u0430\u043C\u0435\u0442\u043A\u0438 \u043C\u043E\u0434\u0443\u043B\u0435\u043C",
      checkCallback: (checking) => {
        const folder = this.app.workspace.getActiveFile()?.parent;
        if (!folder || folder.isRoot()) return false;
        if (!checking) void this.toggleFolderModule(folder, true);
        return true;
      }
    });
    this.addCommand({
      id: "submodule-from-current-folder",
      name: "\u0413\u0440\u0430\u0444: \u0441\u0434\u0435\u043B\u0430\u0442\u044C \u043F\u0430\u043F\u043A\u0443 \u0442\u0435\u043A\u0443\u0449\u0435\u0439 \u0437\u0430\u043C\u0435\u0442\u043A\u0438 \u043F\u043E\u0434\u043C\u043E\u0434\u0443\u043B\u0435\u043C",
      checkCallback: (checking) => {
        const folder = this.app.workspace.getActiveFile()?.parent;
        if (!folder || folder.isRoot()) return false;
        const around = this.modules.moduleAroundFolder(folder);
        if (!around) return false;
        if (!checking) void this.toggleFolderModule(folder, true, around.id);
        return true;
      }
    });
    this.addCommand({
      id: "toggle-modules",
      name: "\u0413\u0440\u0430\u0444: \u043F\u043E\u043A\u0430\u0437\u0430\u0442\u044C/\u0441\u043A\u0440\u044B\u0442\u044C \u043C\u043E\u0434\u0443\u043B\u0438",
      callback: async () => {
        this.settings.modulesEnabled = !this.settings.modulesEnabled;
        await this.saveSettings();
        new import_obsidian21.Notice(`\u041C\u043E\u0434\u0443\u043B\u0438 \u0432 \u0433\u0440\u0430\u0444\u0435 ${this.settings.modulesEnabled ? "\u043F\u043E\u043A\u0430\u0437\u0430\u043D\u044B" : "\u0441\u043A\u0440\u044B\u0442\u044B"}`);
      }
    });
    this.addCommand({
      id: "diagnose-graph-effects",
      name: "\u0413\u0440\u0430\u0444: \u043F\u0440\u043E\u0432\u0435\u0440\u0438\u0442\u044C, \u043F\u043E\u0447\u0435\u043C\u0443 \u043D\u0435 \u0432\u0438\u0434\u043D\u043E \u044D\u0444\u0444\u0435\u043A\u0442\u043E\u0432",
      callback: () => {
        const report = [...this.graphFx.diagnose(), "", ...this.graphTree.diagnose()].join("\n");
        void navigator.clipboard?.writeText(report).catch(() => void 0);
        new import_obsidian21.Notice(report + "\n\n(\u041E\u0442\u0447\u0451\u0442 \u0441\u043A\u043E\u043F\u0438\u0440\u043E\u0432\u0430\u043D \u2014 \u043C\u043E\u0436\u043D\u043E \u0432\u0441\u0442\u0430\u0432\u0438\u0442\u044C \u0432 \u0441\u043E\u043E\u0431\u0449\u0435\u043D\u0438\u0435.)", 3e4);
      }
    });
    this.addCommand({
      id: "sort-graph",
      name: "\u0413\u0440\u0430\u0444: \u0443\u043F\u043E\u0440\u044F\u0434\u043E\u0447\u0438\u0442\u044C (\u0440\u0430\u0441\u0441\u043E\u0440\u0442\u0438\u0440\u043E\u0432\u0430\u0442\u044C \u0438 \u043E\u0442\u043F\u0443\u0441\u0442\u0438\u0442\u044C)",
      callback: () => this.graphTree.sortGraph()
    });
    this.addCommand({
      id: "toggle-skill-tree",
      name: "\u0413\u0440\u0430\u0444: \u0432\u043A\u043B\u044E\u0447\u0438\u0442\u044C/\u0432\u044B\u043A\u043B\u044E\u0447\u0438\u0442\u044C \u0434\u0435\u0440\u0435\u0432\u043E \u043F\u0440\u043E\u043A\u0430\u0447\u043A\u0438",
      callback: async () => {
        this.settings.skillTreeEnabled = !this.settings.skillTreeEnabled;
        await this.saveSettings();
        new import_obsidian21.Notice(`\u0414\u0435\u0440\u0435\u0432\u043E \u043F\u0440\u043E\u043A\u0430\u0447\u043A\u0438 \u0432 \u0433\u0440\u0430\u0444\u0435 ${this.settings.skillTreeEnabled ? "\u0432\u043A\u043B\u044E\u0447\u0435\u043D\u043E" : "\u0432\u044B\u043A\u043B\u044E\u0447\u0435\u043D\u043E"}`);
      }
    });
    this.addCommand({
      id: "open-calendar",
      name: "\u041A\u0430\u043B\u0435\u043D\u0434\u0430\u0440\u044C: \u043E\u0442\u043A\u0440\u044B\u0442\u044C \u043A\u0430\u043B\u0435\u043D\u0434\u0430\u0440\u044C \u0438 \u0441\u0447\u0451\u0442\u0447\u0438\u043A \u0441\u043B\u043E\u0432",
      callback: () => void this.activateCalendar()
    });
    this.statusEl = this.addStatusBarItem();
    this.statusEl.addClass("fh-status", "mod-clickable");
    this.statusEl.addEventListener("click", () => void this.activateCalendar());
    this.studyEl = this.addStatusBarItem();
    this.studyEl.addClass("fh-status", "fh-study-status", "mod-clickable");
    this.studyEl.addEventListener("click", () => {
      const f = this.app.workspace.getActiveFile();
      const item = f ? this.study.itemFor(f) : void 0;
      if (item) new ReviewModal(this, [item]).open();
    });
    this.registerEvent(this.app.workspace.on("file-open", () => this.updateStudyStatus()));
    this.register(this.study.onChange(() => this.updateStudyStatus()));
    this.addCommand({
      id: "create-index-current-folder",
      name: "\u041F\u0430\u043F\u043A\u0438: \u0441\u043E\u0437\u0434\u0430\u0442\u044C/\u043E\u0431\u043D\u043E\u0432\u0438\u0442\u044C \u0433\u043B\u0430\u0432\u043D\u044B\u0439 \u0444\u0430\u0439\u043B \u0432 \u043F\u0430\u043F\u043A\u0435 \u0442\u0435\u043A\u0443\u0449\u0435\u0439 \u0437\u0430\u043C\u0435\u0442\u043A\u0438",
      checkCallback: (checking) => {
        const folder = this.app.workspace.getActiveFile()?.parent;
        if (!folder || folder.isRoot()) return false;
        if (!checking) void this.createIndex(folder, true);
        return true;
      }
    });
    this.addCommand({
      id: "open-index-current-folder",
      name: "\u041F\u0430\u043F\u043A\u0438: \u043E\u0442\u043A\u0440\u044B\u0442\u044C \u0433\u043B\u0430\u0432\u043D\u044B\u0439 \u0444\u0430\u0439\u043B \u0442\u0435\u043A\u0443\u0449\u0435\u0439 \u043F\u0430\u043F\u043A\u0438",
      checkCallback: (checking) => {
        const folder = this.app.workspace.getActiveFile()?.parent;
        const index = folder && !folder.isRoot() ? this.findIndex(folder) : null;
        if (!index) return false;
        if (!checking) void this.app.workspace.getLeaf(false).openFile(index);
        return true;
      }
    });
    this.addCommand({
      id: "create-index-all-folders",
      name: "\u041F\u0430\u043F\u043A\u0438: \u0441\u043E\u0437\u0434\u0430\u0442\u044C \u0433\u043B\u0430\u0432\u043D\u044B\u0435 \u0444\u0430\u0439\u043B\u044B \u0432\u043E \u0432\u0441\u0435\u0445 \u043F\u0430\u043F\u043A\u0430\u0445 \u0445\u0440\u0430\u043D\u0438\u043B\u0438\u0449\u0430",
      callback: () => void this.createAll()
    });
    this.addCommand({
      id: "update-all-indexes",
      name: "\u041F\u0430\u043F\u043A\u0438: \u043E\u0431\u043D\u043E\u0432\u0438\u0442\u044C \u0432\u0441\u0435 \u0433\u043B\u0430\u0432\u043D\u044B\u0435 \u0444\u0430\u0439\u043B\u044B",
      callback: async () => {
        const n = await this.updateAll(false);
        new import_obsidian21.Notice(`ObsOrg: \u043E\u0431\u043D\u043E\u0432\u043B\u0435\u043D\u043E \u0444\u0430\u0439\u043B\u043E\u0432 \u2014 ${n}`);
      }
    });
    this.addCommand({
      id: "rebuild-all-indexes",
      name: "\u041F\u0430\u043F\u043A\u0438: \u043F\u0435\u0440\u0435\u0441\u0442\u0440\u043E\u0438\u0442\u044C \u0432\u0441\u0435 \u0433\u043B\u0430\u0432\u043D\u044B\u0435 \u0444\u0430\u0439\u043B\u044B \u0437\u0430\u043D\u043E\u0432\u043E (\u0441\u0431\u0440\u043E\u0441\u0438\u0442\u044C \u043F\u0440\u0430\u0432\u043A\u0438 \u0432\u043D\u0443\u0442\u0440\u0438 \u0431\u043B\u043E\u043A\u0430)",
      callback: async () => {
        const n = await this.updateAll(true);
        new import_obsidian21.Notice(`ObsOrg: \u043F\u0435\u0440\u0435\u0441\u0442\u0440\u043E\u0435\u043D\u043E \u0444\u0430\u0439\u043B\u043E\u0432 \u2014 ${n}`);
      }
    });
    this.registerEvent(
      this.app.workspace.on("file-menu", (menu, file) => {
        if (file instanceof import_obsidian21.TFile) {
          this.fileMenuForNote(menu, file);
          this.studyMenu(menu, file);
          return;
        }
        if (!(file instanceof import_obsidian21.TFolder) || file.isRoot()) return;
        const index = this.findIndex(file);
        if (index) {
          menu.addItem(
            (i) => i.setTitle("\u041E\u0442\u043A\u0440\u044B\u0442\u044C \u0433\u043B\u0430\u0432\u043D\u044B\u0439 \u0444\u0430\u0439\u043B \u043F\u0430\u043F\u043A\u0438").setIcon("star").onClick(() => this.app.workspace.getLeaf(false).openFile(index))
          );
          menu.addItem(
            (i) => i.setTitle("\u041E\u0431\u043D\u043E\u0432\u0438\u0442\u044C \u0433\u043B\u0430\u0432\u043D\u044B\u0439 \u0444\u0430\u0439\u043B \u043F\u0430\u043F\u043A\u0438").setIcon("refresh-cw").onClick(() => this.enqueue(() => this.updateFolder(file, false)))
          );
        } else {
          menu.addItem(
            (i) => i.setTitle("\u0421\u043E\u0437\u0434\u0430\u0442\u044C \u0433\u043B\u0430\u0432\u043D\u044B\u0439 \u0444\u0430\u0439\u043B \u043F\u0430\u043F\u043A\u0438").setIcon("star").onClick(() => this.createIndex(file, true))
          );
        }
        if (file.children.some((c) => c instanceof import_obsidian21.TFile && c.extension === "md")) {
          menu.addItem(
            (i) => i.setTitle("\u0412\u044B\u0431\u0440\u0430\u0442\u044C \u0433\u043B\u0430\u0432\u043D\u044B\u0439 \u0444\u0430\u0439\u043B\u2026").setIcon("list-checks").onClick(() => new ChooseIndexModal(this, file).open())
          );
        }
        const own = this.modules.findFolderModule(file);
        const isModule = !!own;
        menu.addItem(
          (i) => i.setTitle(isModule ? "\u0423\u0431\u0440\u0430\u0442\u044C \u043C\u043E\u0434\u0443\u043B\u044C \u0433\u0440\u0430\u0444\u0430" : "\u0421\u0434\u0435\u043B\u0430\u0442\u044C \u043C\u043E\u0434\u0443\u043B\u0435\u043C \u0433\u0440\u0430\u0444\u0430").setIcon(isModule ? "circle-off" : "circle-dashed").onClick(() => this.toggleFolderModule(file, !isModule))
        );
        if (own) {
          menu.addItem(
            (i) => i.setTitle(own.study ? "\u041D\u0435 \u0443\u0447\u0438\u0442\u044C \u044D\u0442\u043E\u0442 \u043C\u043E\u0434\u0443\u043B\u044C" : "\u0423\u0447\u0438\u0442\u044C \u044D\u0442\u043E\u0442 \u043C\u043E\u0434\u0443\u043B\u044C (\u043F\u043E\u0432\u0442\u043E\u0440\u0435\u043D\u0438\u0435)").setIcon("graduation-cap").onClick(async () => {
              own.study = !own.study;
              await this.saveSettings();
              this.study.changed();
              new import_obsidian21.Notice(own.study ? `\u041C\u043E\u0434\u0443\u043B\u044C \xAB${own.name}\xBB \u0442\u0435\u043F\u0435\u0440\u044C \u0432 \u0443\u0447\u0451\u0431\u0435.` : `\u041C\u043E\u0434\u0443\u043B\u044C \xAB${own.name}\xBB \u0431\u043E\u043B\u044C\u0448\u0435 \u043D\u0435 \u043F\u043E\u0432\u0442\u043E\u0440\u044F\u0435\u0442\u0441\u044F.`);
            })
          );
        }
        const around = this.modules.moduleAroundFolder(file);
        if (around && own?.parent !== around.id) {
          menu.addItem(
            (i) => i.setTitle(`\u0421\u0434\u0435\u043B\u0430\u0442\u044C \u043F\u043E\u0434\u043C\u043E\u0434\u0443\u043B\u0435\u043C \xAB${around.name}\xBB`).setIcon("circle-dot").onClick(() => this.toggleFolderModule(file, true, around.id))
          );
        }
      })
    );
    this.app.workspace.onLayoutReady(() => {
      this.registerEvent(this.app.vault.on("create", (f) => this.onCreate(f)));
      this.registerEvent(this.app.vault.on("delete", (f) => this.onDelete(f)));
      this.registerEvent(this.app.vault.on("rename", (f, old) => this.onRename(f, old)));
      this.tracker.start();
      this.workouts.start();
      this.sync.start();
      this.widgets.start();
      this.study.start();
      this.updateStudyStatus();
      const ask = window.setTimeout(() => void this.ideas.askToday(), 2e4);
      this.register(() => window.clearTimeout(ask));
      this.updateStatusBar();
      if (this.settings.ownerStart === "page") void this.profile.open();
      else if (this.settings.ownerStart === "full") this.profile.openFullscreen();
      this.graphTree.start();
      this.graphFx.start();
      void this.updateAll(false);
      this.refreshHighlight();
    });
  }
  onunload() {
    this.sync.stop();
    this.graphTree.stop();
    if (this.flushTimer !== null) window.clearTimeout(this.flushTimer);
    if (this.highlightTimer !== null) window.clearTimeout(this.highlightTimer);
    if (this.saveStatsTimer !== null) {
      window.clearTimeout(this.saveStatsTimer);
      void this.persist();
    }
  }
  async loadSettings() {
    const raw = await this.loadData() ?? {};
    const { wordStats, survivor, study, ideas, ...settings } = raw;
    this.study.load(study);
    this.ideas.load(ideas);
    this.localStats = wordStats ?? {};
    this.wordStats = this.localStats;
    this.survivor.load(survivor);
    this.settings = Object.assign({}, DEFAULT_SETTINGS, settings);
    this.settings.branchDirections = { ...settings.branchDirections ?? {} };
    this.settings.managedGraphQueries = [...settings.managedGraphQueries ?? []];
    this.settings.modules = (settings.modules ?? []).map((m) => ({ ...m }));
    if ((settings.settingsRev ?? 0) < 2) {
      this.settings.moduleBubbles = false;
      this.settings.settingsRev = 2;
    }
    if ((settings.settingsRev ?? 0) < 3) {
      this.settings.moduleSolid = false;
      this.settings.afterSort = "all";
      this.settings.moduleLook = "nebula";
      this.settings.settingsRev = 3;
    }
    if (settings.ownerStart === void 0 && raw.ownerOpenOnStart) this.settings.ownerStart = "page";
    delete this.settings.ownerOpenOnStart;
    this.lastCalendarSig = this.calendarSignature();
    this.lastTreeSig = this.treeSignature();
  }
  /** Settings and word statistics live together in data.json. */
  async persist() {
    await this.saveData({ ...this.settings, wordStats: this.localStats, survivor: this.survivor.toJSON(), study: this.study.toJSON(), ideas: this.ideas.toJSON() });
  }
  /** True when animations should be off because the OS asks for reduced motion and the user wants that respected. */
  motionReduced() {
    return this.settings.respectReducedMotion && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  }
  /** The ASCII-desktop look (colours, font, dot field). */
  applyDesk() {
    const s = this.settings;
    this.desk.apply(s.deskTheme, { dots: s.deskDots, animate: s.deskAnimate, mouse: s.deskMouse, clearText: s.deskClearText, mono: s.deskMono }, s.animations && !this.motionReduced());
  }
  async saveSettings() {
    document.body.toggleClass("fh-reduce-motion", this.motionReduced());
    this.applyDesk();
    await this.persist();
    this.refreshHighlight();
    this.updateStatusBar();
    this.graphFx.sync();
    const treeSig = this.treeSignature();
    if (treeSig !== this.lastTreeSig) {
      this.lastTreeSig = treeSig;
      this.graphTree.refresh();
    }
    const sig = this.calendarSignature();
    if (sig !== this.lastCalendarSig) {
      this.lastCalendarSig = sig;
      this.calendarViews().forEach((v) => v.render());
    }
    this.workouts.configChanged();
    this.ascii.redraw();
  }
  treeSignature() {
    const s = this.settings;
    return JSON.stringify([
      s.skillTreeEnabled,
      s.skillTreeStyle,
      s.skillTreeStep,
      s.skillTreeSpread,
      s.skillTreePinFiles,
      s.branchDirections,
      s.indexName,
      s.excludedFolders,
      s.graphFreeze,
      s.moduleSeparate,
      s.moduleGap,
      s.moduleSize,
      s.modulesEnabled,
      s.modules.map((m) => [m.id, m.kind, m.value, m.parent ?? ""]),
      s.layoutMode
    ]);
  }
  calendarSignature() {
    const s = this.settings;
    return JSON.stringify([s.dailyGoal, s.animations, s.dailyFolder, s.dailyFormat, s.tag, s.indexName, s.asciiScene, s.workoutsEnabled, s.workoutCalendar, s.healthEnabled, s.weekBeakers, s.liquidColor, s.liquidRainbow]);
  }
  // ------------------------------------------------------------ modules
  /** Call after editing modules: refreshes membership, colours and the graph overlay. */
  async onModulesChanged() {
    this.modules.invalidate();
    await this.saveSettings();
    this.graphFx.sync();
    if (this.colorSyncTimer !== null) window.clearTimeout(this.colorSyncTimer);
    this.colorSyncTimer = window.setTimeout(() => {
      this.colorSyncTimer = null;
      void this.graphTree.syncColorGroups(false, false);
    }, 1e3);
  }
  async toggleFolderModule(folder, on, parentId) {
    if (on) {
      const m = this.modules.addFolderModule(folder, parentId);
      const parent = this.modules.parentOf(m.id);
      new import_obsidian21.Notice(parent ? `\u041F\u043E\u0434\u043C\u043E\u0434\u0443\u043B\u044C \xAB${m.name}\xBB \u0434\u043E\u0431\u0430\u0432\u043B\u0435\u043D \u0432 \u043C\u043E\u0434\u0443\u043B\u044C \xAB${parent.name}\xBB` : `\u041C\u043E\u0434\u0443\u043B\u044C \xAB${m.name}\xBB \u0434\u043E\u0431\u0430\u0432\u043B\u0435\u043D \u0432 \u0433\u0440\u0430\u0444`);
    } else {
      const m = this.modules.findFolderModule(folder);
      if (m) this.modules.remove(m.id);
      new import_obsidian21.Notice(`\u041C\u043E\u0434\u0443\u043B\u044C \xAB${folder.name}\xBB \u0443\u0431\u0440\u0430\u043D \u0438\u0437 \u0433\u0440\u0430\u0444\u0430`);
    }
    await this.onModulesChanged();
  }
  // ------------------------------------------------------ words & calendar
  calendarViews() {
    return this.app.workspace.getLeavesOfType(VIEW_TYPE_CALENDAR).map((l) => l.view).filter((v) => v instanceof CalendarView);
  }
  async activateCalendar() {
    const { workspace } = this.app;
    let leaf = workspace.getLeavesOfType(VIEW_TYPE_CALENDAR)[0];
    if (!leaf) {
      leaf = workspace.getRightLeaf(false) ?? workspace.getLeaf(true);
      await leaf.setViewState({ type: VIEW_TYPE_CALENDAR, active: true });
    }
    await workspace.revealLeaf(leaf);
  }
  async activateSync() {
    const { workspace } = this.app;
    let leaf = workspace.getLeavesOfType(VIEW_TYPE_SYNC)[0];
    if (!leaf) {
      leaf = workspace.getLeaf("tab");
      await leaf.setViewState({ type: VIEW_TYPE_SYNC, active: true });
    }
    await workspace.revealLeaf(leaf);
  }
  /**
   * Rebuilds the combined word statistics from this device and the others.
   * With `announce`, words that arrived from another device update the
   * counters and may complete today's goal (the resident is synced itself).
   */
  recombine(announce = true) {
    const key2 = todayKey();
    const before = this.wordStats[key2]?.added ?? 0;
    const parts = this.sync.contributions();
    this.wordStats = parts.length ? combineStats([this.localStats, ...parts]) : this.localStats;
    if (!announce) return;
    const after = this.wordStats[key2]?.added ?? 0;
    if (after === before) return;
    this.widgets.soon();
    this.updateStatusBar(true);
    this.profile.scheduleRefresh();
    const views = this.calendarViews();
    views.forEach((v) => v.render());
    this.ascii.redraw();
    this.survivor.refresh();
    const goal = this.settings.dailyGoal;
    if (goal > 0 && before < goal && after >= goal) {
      views.forEach((v) => v.celebrate());
      this.ascii.celebrate();
      new import_obsidian21.Notice(`\u{1F389} \u0426\u0435\u043B\u044C \u043D\u0430 \u0441\u0435\u0433\u043E\u0434\u043D\u044F \u0432\u044B\u043F\u043E\u043B\u043D\u0435\u043D\u0430 \u0432\u043C\u0435\u0441\u0442\u0435 \u0441\u043E \u0432\u0441\u0435\u043C\u0438 \u0443\u0441\u0442\u0440\u043E\u0439\u0441\u0442\u0432\u0430\u043C\u0438: ${after.toLocaleString()} ${pluralRu(after, ["\u0441\u043B\u043E\u0432\u043E", "\u0441\u043B\u043E\u0432\u0430", "\u0441\u043B\u043E\u0432"])}!`);
    }
  }
  applyEditorExtensions() {
    this.markerExt ?? (this.markerExt = hideMarkersExtension());
    this.editorExtensions.length = 0;
    if (this.settings.hideMarkers) this.editorExtensions.push(this.markerExt);
    this.app.workspace.updateOptions();
  }
  async activateIdeas() {
    const { workspace } = this.app;
    let leaf = workspace.getLeavesOfType(VIEW_TYPE_IDEAS)[0];
    if (!leaf) {
      leaf = workspace.getLeaf("tab");
      await leaf.setViewState({ type: VIEW_TYPE_IDEAS, active: true });
    }
    await workspace.revealLeaf(leaf);
  }
  async activateStudy() {
    const { workspace } = this.app;
    let leaf = workspace.getLeavesOfType(VIEW_TYPE_STUDY)[0];
    if (!leaf) {
      leaf = workspace.getLeaf("tab");
      await leaf.setViewState({ type: VIEW_TYPE_STUDY, active: true });
    }
    await workspace.revealLeaf(leaf);
  }
  /** Starts or stops studying one note (outside modules: a due date; inside: sr-off). */
  async toggleStudy(file) {
    const item = this.study.itemFor(file);
    if (item) {
      await this.study.setOff(file, true);
      new import_obsidian21.Notice(`\xAB${file.basename}\xBB \u0431\u043E\u043B\u044C\u0448\u0435 \u043D\u0435 \u043F\u043E\u0432\u0442\u043E\u0440\u044F\u0435\u0442\u0441\u044F.`);
    } else {
      await this.study.add(file);
      new import_obsidian21.Notice(`\xAB${file.basename}\xBB \u0434\u043E\u0431\u0430\u0432\u043B\u0435\u043D\u0430 \u0432 \u0443\u0447\u0451\u0431\u0443 \u2014 \u043F\u043E\u0432\u0442\u043E\u0440\u0435\u043D\u0438\u0435 \u0441\u0435\u0433\u043E\u0434\u043D\u044F.`);
    }
  }
  /** The open note's fire in the status bar, if it's being studied. */
  updateStudyStatus() {
    const el = this.studyEl;
    if (!el) return;
    const f = this.app.workspace.getActiveFile();
    const item = f && this.study.enabled ? this.study.itemFor(f) : void 0;
    el.toggle(!!item);
    if (!item) return;
    el.empty();
    const fire2 = item.fire;
    el.toggleClass("is-due", fire2.state === "due" || fire2.state === "smolder" || fire2.state === "out");
    (0, import_obsidian21.setIcon)(el.createSpan({ cls: "fh-study-status-icon" }), fire2.state === "new" ? "sprout" : "flame");
    el.createSpan({ text: fire2.level > 0 ? `${fire2.level} \xB7 ${fireText(fire2)}` : fireText(fire2) });
    (0, import_obsidian21.setTooltip)(el, "\u041E\u0433\u043E\u043D\u044C \u0437\u0430\u043C\u0435\u0442\u043A\u0438: \u0440\u0430\u0441\u0442\u0451\u0442, \u043F\u043E\u043A\u0430 \u0432\u044B \u0435\u0451 \u043F\u0440\u0430\u0432\u0438\u043B\u044C\u043D\u043E \u0432\u0441\u043F\u043E\u043C\u0438\u043D\u0430\u0435\u0442\u0435. \u041D\u0430\u0436\u043C\u0438\u0442\u0435, \u0447\u0442\u043E\u0431\u044B \u043F\u043E\u0432\u0442\u043E\u0440\u0438\u0442\u044C \u0441\u0435\u0439\u0447\u0430\u0441.", { placement: "top" });
  }
  /** Opens the plugin's settings on a tab. */
  openSettings(tab) {
    this.app.saveLocalStorage("obsorg-settings-tab", tab);
    const setting = this.app.setting;
    setting?.open();
    setting?.openTabById(this.manifest.id);
  }
  async activateStats() {
    const { workspace } = this.app;
    let leaf = workspace.getLeavesOfType(VIEW_TYPE_STATS)[0];
    if (!leaf) {
      leaf = workspace.getLeaf("tab");
      await leaf.setViewState({ type: VIEW_TYPE_STATS, active: true });
    }
    await workspace.revealLeaf(leaf);
  }
  isIndexNote(file) {
    return !!file.parent && !file.parent.isRoot() && this.findIndex(file.parent) === file;
  }
  /** Called by the tracker after today's word count changed. */
  onWordsChanged(before, after) {
    if (this.saveStatsTimer !== null) window.clearTimeout(this.saveStatsTimer);
    this.saveStatsTimer = window.setTimeout(() => {
      this.saveStatsTimer = null;
      void this.persist();
    }, 3e3);
    this.updateStatusBar(true);
    this.profile.scheduleRefresh();
    const views = this.calendarViews();
    views.forEach((v) => v.updateToday());
    this.ascii.bump(after > before);
    this.survivor.onWords(after - before);
    this.widgets.soon();
    const goal = this.settings.dailyGoal;
    if (goal > 0 && before < goal && after >= goal) {
      views.forEach((v) => v.celebrate());
      this.ascii.celebrate();
      this.survivor.onGoal();
      new import_obsidian21.Notice(`\u{1F389} \u0426\u0435\u043B\u044C \u043D\u0430 \u0441\u0435\u0433\u043E\u0434\u043D\u044F \u0432\u044B\u043F\u043E\u043B\u043D\u0435\u043D\u0430: ${after.toLocaleString()} ${pluralRu(after, ["\u0441\u043B\u043E\u0432\u043E", "\u0441\u043B\u043E\u0432\u0430", "\u0441\u043B\u043E\u0432"])}!`);
    }
  }
  updateStatusBar(pulse = false) {
    const el = this.statusEl;
    if (!el) return;
    const show = this.settings.wordCountEnabled && this.settings.showStatusBar;
    el.toggle(show);
    if (!show) return;
    const added = this.tracker.today().added;
    const goal = this.settings.dailyGoal;
    el.setText(goal > 0 ? `\u270D ${added.toLocaleString()} / ${goal.toLocaleString()}` : `\u270D ${added.toLocaleString()}`);
    el.toggleClass("is-done", goal > 0 && added >= goal);
    (0, import_obsidian21.setTooltip)(el, "\u0421\u043B\u043E\u0432 \u043D\u0430\u043F\u0438\u0441\u0430\u043D\u043E \u0441\u0435\u0433\u043E\u0434\u043D\u044F. \u041D\u0430\u0436\u043C\u0438\u0442\u0435, \u0447\u0442\u043E\u0431\u044B \u043E\u0442\u043A\u0440\u044B\u0442\u044C \u043A\u0430\u043B\u0435\u043D\u0434\u0430\u0440\u044C.", { placement: "top" });
    if (pulse && this.settings.animations) {
      el.removeClass("fh-pulse");
      void el.offsetWidth;
      el.addClass("fh-pulse");
    }
  }
  async resetStats() {
    this.localStats = {};
    this.recombine(false);
    await this.persist();
    this.updateStatusBar();
    this.calendarViews().forEach((v) => v.render());
  }
  // ---------------------------------------------------------------- events
  onCreate(file) {
    if (file instanceof import_obsidian21.TFolder && this.settings.autoCreate && !this.isExcluded(file) && !this.sync.isSyncWrite(file.path)) {
      window.setTimeout(() => {
        const folder = this.app.vault.getAbstractFileByPath(file.path);
        if (folder instanceof import_obsidian21.TFolder && !this.findIndex(folder)) {
          void this.createIndex(folder, false);
        }
      }, 800);
    }
    this.scheduleAncestors(parentPath(file.path));
  }
  onDelete(file) {
    this.scheduleAncestors(parentPath(file.path));
    this.refreshHighlight();
  }
  onRename(file, oldPath) {
    if (file instanceof import_obsidian21.TFolder && this.settings.renameWithFolder) {
      const oldName = baseName(oldPath);
      if (oldName !== file.name) {
        window.setTimeout(() => void this.renameIndexWithFolder(file, oldName), 150);
      }
    }
    const oldParent = parentPath(oldPath);
    const newParent = parentPath(file.path);
    this.scheduleAncestors(oldParent);
    if (newParent !== oldParent) this.scheduleAncestors(newParent);
    this.refreshHighlight();
  }
  async renameIndexWithFolder(folder, oldFolderName) {
    if (!(this.app.vault.getAbstractFileByPath(folder.path) instanceof import_obsidian21.TFolder)) return;
    const oldIndex = this.app.vault.getAbstractFileByPath(
      (0, import_obsidian21.normalizePath)(`${folder.path}/${this.indexNameFor(oldFolderName)}.md`)
    );
    const newPath = this.expectedIndexPath(folder);
    if (!(oldIndex instanceof import_obsidian21.TFile) || oldIndex.path === newPath) return;
    if (this.app.vault.getAbstractFileByPath(newPath)) return;
    try {
      await this.app.fileManager.renameFile(oldIndex, newPath);
    } catch (e) {
      console.error("ObsOrg: failed to rename index", e);
    }
  }
  // ------------------------------------------------------------ scheduling
  /** Schedules an update for the folder at `path` and all its ancestors. */
  scheduleAncestors(path) {
    let p = path;
    while (p && p !== "/") {
      this.pending.add(p);
      p = parentPath(p);
    }
    if (this.flushTimer !== null) window.clearTimeout(this.flushTimer);
    this.flushTimer = window.setTimeout(() => {
      this.flushTimer = null;
      const paths = [...this.pending];
      this.pending.clear();
      paths.sort((a, b) => b.split("/").length - a.split("/").length);
      for (const p2 of paths) {
        const folder = this.app.vault.getAbstractFileByPath(p2);
        if (folder instanceof import_obsidian21.TFolder) this.enqueue(() => this.updateFolder(folder, false));
      }
    }, 400);
  }
  /** Serialises writes so two updates never race on the same note. */
  enqueue(task) {
    this.queue = this.queue.then(task).then(
      () => void 0,
      (e) => console.error("ObsOrg:", e)
    );
    return this.queue;
  }
  // --------------------------------------------------------- index lookup
  indexNameFor(folderName) {
    const name = this.settings.indexName.replace(/\{\{folder\}\}/g, folderName).trim();
    return name || folderName;
  }
  expectedIndexPath(folder) {
    return (0, import_obsidian21.normalizePath)(`${folder.path}/${this.indexNameFor(folder.name)}.md`);
  }
  /**
   * The folder's index note. An explicit choice wins (frontmatter
   * `folder-index: true`, or a choice just made from the menu); otherwise
   * the note named after the folder, unless it was explicitly demoted
   * (`folder-index: false`).
   */
  findIndex(folder) {
    if (folder.isRoot()) return null;
    const cached = this.indexCache.get(folder.path);
    if (cached !== void 0) {
      if (cached === null) return null;
      const f = this.app.vault.getAbstractFileByPath(cached);
      if (f instanceof import_obsidian21.TFile && f.parent === folder) return f;
    }
    const found = this.computeIndex(folder);
    this.indexCache.set(folder.path, found?.path ?? null);
    return found;
  }
  computeIndex(folder) {
    const flag = (f) => this.app.metadataCache.getFileCache(f)?.frontmatter?.[INDEX_KEY];
    const override = this.indexOverride.get(folder.path);
    if (override) {
      const f = this.app.vault.getAbstractFileByPath(override);
      if (f instanceof import_obsidian21.TFile && f.parent === folder && flag(f) !== false) return f;
      this.indexOverride.delete(folder.path);
    }
    const expected = this.expectedIndexPath(folder);
    const flagged = [];
    for (const child of folder.children) {
      if (child instanceof import_obsidian21.TFile && child.extension === "md" && flag(child) === true) flagged.push(child);
    }
    if (flagged.length) return flagged.find((f) => f.path === expected) ?? flagged[0];
    const byName = this.app.vault.getAbstractFileByPath(expected);
    if (byName instanceof import_obsidian21.TFile && flag(byName) !== false) return byName;
    return null;
  }
  invalidateIndexCache() {
    this.indexCache.clear();
  }
  /** Makes `file` the index note of its folder; the previous one becomes a plain note. */
  async setAsIndex(file) {
    const folder = file.parent;
    if (!folder || folder.isRoot() || file.extension !== "md") return;
    const old = this.findIndex(folder);
    if (old === file) {
      new import_obsidian21.Notice(`\xAB${file.basename}\xBB \u0443\u0436\u0435 \u0433\u043B\u0430\u0432\u043D\u044B\u0439 \u0444\u0430\u0439\u043B \u043F\u0430\u043F\u043A\u0438 \xAB${folder.name}\xBB`);
      return;
    }
    this.indexOverride.set(folder.path, file.path);
    this.invalidateIndexCache();
    if (old) await this.demoteIndex(old);
    await this.adoptExisting(file);
    this.invalidateIndexCache();
    await this.enqueue(() => this.updateFolder(folder, false));
    this.scheduleAncestors(parentPath(folder.path));
    this.afterIndexChange();
    new import_obsidian21.Notice(`\u0413\u043B\u0430\u0432\u043D\u044B\u0439 \u0444\u0430\u0439\u043B \u043F\u0430\u043F\u043A\u0438 \xAB${folder.name}\xBB: ${file.basename}`);
  }
  /** Stops `file` from being an index note (its list is removed, the rest of the note stays). */
  async unsetIndex(file) {
    const folder = file.parent;
    if (!folder) return;
    this.indexOverride.delete(folder.path);
    await this.demoteIndex(file);
    this.invalidateIndexCache();
    this.scheduleAncestors(parentPath(folder.path));
    this.afterIndexChange();
    new import_obsidian21.Notice(`\xAB${file.basename}\xBB \u0431\u043E\u043B\u044C\u0448\u0435 \u043D\u0435 \u0433\u043B\u0430\u0432\u043D\u044B\u0439 \u0444\u0430\u0439\u043B \u043F\u0430\u043F\u043A\u0438 \xAB${folder.name}\xBB`);
  }
  async demoteIndex(file) {
    const tag = this.settings.tag.replace(/^#/, "").trim();
    await this.app.fileManager.processFrontMatter(file, (fm) => {
      fm[INDEX_KEY] = false;
      if (tag && fm.tags !== void 0) {
        const list = Array.isArray(fm.tags) ? fm.tags.map(String) : String(fm.tags).split(/[,\s]+/).filter(Boolean);
        const rest = list.filter((t) => t.replace(/^#/, "") !== tag);
        if (rest.length) fm.tags = rest;
        else delete fm.tags;
      }
      if (Array.isArray(fm.cssclasses)) {
        const rest = fm.cssclasses.filter((c) => c !== "folder-hub-index");
        if (rest.length) fm.cssclasses = rest;
        else delete fm.cssclasses;
      }
    });
    await this.app.vault.process(file, (data) => removeBlock(data));
  }
  /** Right-click / long-press on a note: make it (or stop it being) the folder's index. */
  studyMenu(menu, file) {
    if (file.extension === "md" && this.study.enabled) {
      const item = this.study.itemFor(file);
      if (item)
        menu.addItem(
          (i) => i.setTitle("\u041F\u043E\u0432\u0442\u043E\u0440\u0438\u0442\u044C \u0441\u0435\u0439\u0447\u0430\u0441").setIcon("flame").onClick(() => new ReviewModal(this, [item]).open())
        );
      menu.addItem(
        (i) => i.setTitle(item ? "\u041D\u0435 \u043F\u043E\u0432\u0442\u043E\u0440\u044F\u0442\u044C \u044D\u0442\u0443 \u0437\u0430\u043C\u0435\u0442\u043A\u0443" : "\u0423\u0447\u0438\u0442\u044C \u044D\u0442\u0443 \u0437\u0430\u043C\u0435\u0442\u043A\u0443").setIcon(item ? "flame-kindling" : "graduation-cap").onClick(() => void this.toggleStudy(file))
      );
    }
  }
  fileMenuForNote(menu, file) {
    const folder = file.parent;
    if (file.extension !== "md" || !folder || folder.isRoot() || this.isExcluded(folder)) return;
    if (this.findIndex(folder) === file) {
      menu.addItem(
        (i) => i.setTitle("\u041F\u0435\u0440\u0435\u0441\u0442\u0430\u0442\u044C \u0431\u044B\u0442\u044C \u0433\u043B\u0430\u0432\u043D\u044B\u043C \u0444\u0430\u0439\u043B\u043E\u043C").setIcon("star-off").onClick(() => this.unsetIndex(file))
      );
    } else {
      menu.addItem(
        (i) => i.setTitle(`\u0421\u0434\u0435\u043B\u0430\u0442\u044C \u0433\u043B\u0430\u0432\u043D\u044B\u043C \u0444\u0430\u0439\u043B\u043E\u043C \u043F\u0430\u043F\u043A\u0438 \xAB${folder.name}\xBB`).setIcon("star").onClick(() => this.setAsIndex(file))
      );
    }
  }
  /** Everything that depends on which notes are index notes. */
  afterIndexChange() {
    this.refreshHighlight();
    this.graphTree.refresh();
    this.levels.scheduleRefresh();
  }
  isExcluded(folder) {
    if (folder.isRoot()) return true;
    const list = this.settings.excludedFolders.split("\n").map((s) => (0, import_obsidian21.normalizePath)(s.trim())).filter((s) => s && s !== "/");
    return list.some((p) => folder.path === p || folder.path.startsWith(p + "/"));
  }
  allFolders() {
    return this.app.vault.getAllLoadedFiles().filter((f) => f instanceof import_obsidian21.TFolder && !f.isRoot());
  }
  // -------------------------------------------------------- index content
  fileAllowed(file) {
    if (!this.settings.includeNonMarkdown && file.extension !== "md") return false;
    const excluded2 = this.settings.excludedExtensions.split(",").map((s) => s.trim().replace(/^\./, "").toLowerCase()).filter(Boolean);
    return !excluded2.includes(file.extension.toLowerCase());
  }
  collectItems(folder, index) {
    const files = /* @__PURE__ */ new Map();
    const walk = (dir) => {
      for (const child of dir.children) {
        if (child instanceof import_obsidian21.TFile) {
          if (child === index) continue;
          if (dir !== folder && this.findIndex(dir) === child) continue;
          if (this.fileAllowed(child)) files.set(child.path, { file: child, sub: false });
        } else if (child instanceof import_obsidian21.TFolder) {
          if (this.isExcluded(child)) continue;
          const sub = this.findIndex(child);
          if (sub && this.settings.linkSubfolderIndexes) {
            files.set(sub.path, { file: sub, sub: true });
          }
          if (this.settings.includeNested) walk(child);
        }
      }
    };
    walk(folder);
    const items2 = [];
    for (const { file, sub } of files.values()) {
      items2.push({
        linktext: this.app.metadataCache.fileToLinktext(file, index.path, true),
        name: file.basename,
        ext: file.extension,
        path: file.path,
        ctime: file.stat.ctime,
        mtime: file.stat.mtime,
        isSubIndex: sub
      });
    }
    return sortItems(items2, this.settings.sortBy, this.settings.sortOrder, this.settings.subfoldersFirst);
  }
  renderOptions() {
    const fmt3 = this.settings.dateFormat || "YYYY-MM-DD";
    return {
      layout: this.settings.layout,
      columns: this.settings.columns,
      tableHeaders: this.settings.tableHeaders,
      itemTemplate: this.settings.itemTemplate,
      formatDate: (ms) => (0, import_obsidian21.moment)(ms).format(fmt3)
    };
  }
  computeBody(index, items2, content, force) {
    const opts = this.renderOptions();
    const raw = extractBlockBody(content);
    const existing = raw ? stripLevelFence(raw) : null;
    const preserve = !force && this.settings.preserveEdits && this.settings.layout !== "table" && existing !== null;
    const body = preserve ? mergePreserving(
      existing,
      items2,
      (linkpath) => this.app.metadataCache.getFirstLinkpathDest(linkpath, index.path)?.path ?? null,
      opts
    ) : renderItems(items2, opts);
    return this.settings.branchLevels ? [...LEVEL_FENCE, ...body] : body;
  }
  /** Rewrites the managed block of the folder's index note. Returns true if it changed. */
  async updateFolder(folder, force) {
    if (!(this.app.vault.getAbstractFileByPath(folder.path) instanceof import_obsidian21.TFolder)) return false;
    if (this.isExcluded(folder)) return false;
    const index = this.findIndex(folder);
    if (!index) return false;
    const items2 = this.collectItems(folder, index);
    const current = await this.app.vault.read(index);
    const next = applyBlock(current, this.computeBody(index, items2, current, force));
    if (next === current) return false;
    await this.app.vault.process(
      index,
      (data) => applyBlock(data, this.computeBody(index, items2, data, force))
    );
    return true;
  }
  async updateAll(force) {
    let changed2 = 0;
    const folders = this.allFolders().sort(
      (a, b) => b.path.split("/").length - a.path.split("/").length
    );
    for (const folder of folders) {
      await this.enqueue(async () => {
        if (await this.updateFolder(folder, force)) changed2++;
      });
    }
    return changed2;
  }
  async createIndex(folder, open) {
    if (folder.isRoot()) return null;
    let index = this.findIndex(folder);
    if (!index) {
      const path = this.expectedIndexPath(folder);
      try {
        const content = fillNoteTemplate(
          this.settings.newNoteTemplate,
          {
            folder: folder.name,
            tag: this.settings.tag.replace(/^#/, "").trim(),
            date: (0, import_obsidian21.moment)().format(this.settings.dateFormat || "YYYY-MM-DD")
          },
          buildBlock([])
        );
        index = await this.app.vault.create(path, content);
      } catch (e) {
        const existing = this.app.vault.getAbstractFileByPath(path);
        if (!(existing instanceof import_obsidian21.TFile)) {
          console.error("ObsOrg: failed to create index", e);
          new import_obsidian21.Notice(`ObsOrg: \u043D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u0441\u043E\u0437\u0434\u0430\u0442\u044C ${path}`);
          return null;
        }
        index = existing;
      }
    } else {
      await this.adoptExisting(index);
    }
    await this.enqueue(() => this.updateFolder(folder, false));
    this.scheduleAncestors(parentPath(folder.path));
    this.refreshHighlight();
    if (open) await this.app.workspace.getLeaf(false).openFile(index);
    return index;
  }
  /** Makes an existing note a proper index: frontmatter flag, tag, block. */
  async adoptExisting(index) {
    const tag = this.settings.tag.replace(/^#/, "").trim();
    await this.app.fileManager.processFrontMatter(index, (fm) => {
      fm[INDEX_KEY] = true;
      if (tag) {
        const tags = fm.tags;
        const list = Array.isArray(tags) ? tags.map(String) : typeof tags === "string" ? tags.split(/[,\s]+/).filter(Boolean) : [];
        if (!list.map((t) => t.replace(/^#/, "")).includes(tag)) list.push(tag);
        fm.tags = list;
      }
      const css = Array.isArray(fm.cssclasses) ? fm.cssclasses.map(String) : fm.cssclasses ? [String(fm.cssclasses)] : [];
      if (!css.includes("folder-hub-index")) css.push("folder-hub-index");
      fm.cssclasses = css;
    });
    const content = await this.app.vault.read(index);
    if (!content.includes(BLOCK_START)) {
      await this.app.vault.process(index, (data) => applyBlock(data, []));
    }
  }
  async createAll() {
    let created = 0;
    for (const folder of this.allFolders()) {
      if (this.isExcluded(folder) || this.findIndex(folder)) continue;
      if (await this.createIndex(folder, false)) created++;
    }
    new import_obsidian21.Notice(`ObsOrg: \u0441\u043E\u0437\u0434\u0430\u043D\u043E \u0433\u043B\u0430\u0432\u043D\u044B\u0445 \u0444\u0430\u0439\u043B\u043E\u0432 \u2014 ${created}`);
  }
  // ------------------------------------------------------------ highlight
  refreshHighlight() {
    if (this.highlightTimer !== null) window.clearTimeout(this.highlightTimer);
    this.highlightTimer = window.setTimeout(() => {
      this.highlightTimer = null;
      if (this.styleEl) this.styleEl.textContent = this.buildCss();
    }, 200);
  }
  buildCss() {
    const s = this.settings;
    const color = /^#[0-9a-fA-F]{3,8}$/.test(s.highlightColor) ? s.highlightColor : "#e5a50a";
    const rules = [`body { --folder-hub-color: ${color}; }`];
    if (!s.highlightEnabled) return rules.join("\n");
    const filePaths = [];
    const folderPaths = [];
    for (const folder of this.allFolders()) {
      const index = this.findIndex(folder);
      if (!index) continue;
      filePaths.push(index.path);
      folderPaths.push(folder.path);
    }
    const weight = s.highlightBold ? "font-weight: 600;" : "";
    const icon = s.highlightIcon ? `content: ${cssString(s.highlightIcon + " ")};` : "";
    rules.push(`.folder-hub-index .inline-title { color: var(--folder-hub-color); }`);
    if (icon) rules.push(`.folder-hub-index .inline-title::before { ${icon} }`);
    if (filePaths.length) {
      const sel = (suffix) => filePaths.map((p) => `.nav-file-title[data-path=${cssString(p)}]${suffix}`).join(",\n");
      rules.push(`${sel("")} { color: var(--folder-hub-color); ${weight} }`);
      if (icon) rules.push(`${sel(" .nav-file-title-content::before")} { ${icon} }`);
    }
    if (s.highlightFolders && folderPaths.length) {
      const sel = folderPaths.map((p) => `.nav-folder-title[data-path=${cssString(p)}]`).join(",\n");
      rules.push(`${sel} { color: var(--folder-hub-color); }`);
    }
    return rules.join("\n");
  }
  // ---------------------------------------------------------------- graph
  /** Adds the index-note colour group ("tag:#<tag>") to the graph. */
  async addGraphColorGroup() {
    await this.graphTree.syncColorGroups(true, true);
  }
};
var ChooseIndexModal = class extends import_obsidian21.FuzzySuggestModal {
  constructor(plugin, folder) {
    super(plugin.app);
    this.plugin = plugin;
    this.folder = folder;
    this.setPlaceholder(`\u0413\u043B\u0430\u0432\u043D\u044B\u0439 \u0444\u0430\u0439\u043B \u043F\u0430\u043F\u043A\u0438 \xAB${folder.name}\xBB`);
  }
  getItems() {
    const current = this.plugin.findIndex(this.folder);
    return this.folder.children.filter((c) => c instanceof import_obsidian21.TFile && c.extension === "md").sort((a, b) => a === current ? -1 : b === current ? 1 : a.basename.localeCompare(b.basename));
  }
  getItemText(file) {
    return file === this.plugin.findIndex(this.folder) ? `\u2605 ${file.basename} (\u0441\u0435\u0439\u0447\u0430\u0441 \u0433\u043B\u0430\u0432\u043D\u044B\u0439)` : file.basename;
  }
  onChooseItem(file) {
    void this.plugin.setAsIndex(file);
  }
};
