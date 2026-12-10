import {
  CanvasTextMetrics,
  Container,
  Graphics,
  Rectangle,
  Text,
  TextStyle,
  Ticker,
  type FederatedPointerEvent,
  type FederatedWheelEvent,
  type PointData,
} from 'pixi.js';
import type { AppWindow } from '../../core/AppWindow';
import type { AppContext, AppInstance } from '../../core/apps';
import type { Desktop } from '../../core/Desktop';
import { basename, vfs } from '../../core/vfs';
import { theme } from '../../theme';
import { Button } from '../../ui/Button';
import { startDrag } from '../../ui/drag';
import { Menu } from '../../ui/Menu';

const FONT_SIZE = 14;
const LINE_H = 21;
const TOOLBAR_H = 36;
const STATUS_H = 24;
const TEXT_PAD = 10;
const TAB = '  ';

interface Row {
  text: Text;
  num: Text;
}

/**
 * Editor de texto mínimo renderizado en WebGL.
 *
 * La entrada de teclado la recibe un <textarea> invisible (así funcionan IME,
 * portapapeles, deshacer/rehacer y atajos nativos); el editor solo lee su valor
 * y selección cada frame y los pinta con PixiJS. Solo se rasterizan las líneas visibles.
 */
export class TextEditor implements AppInstance {
  private win!: AppWindow;
  private desktop!: Desktop;
  private ta!: HTMLTextAreaElement;

  private root = new Container();
  private bg = new Graphics();
  private toolbarBg = new Graphics();
  private fileLabel = new Text({ text: '', style: { fontFamily: theme.font, fontSize: 12, fill: theme.textDim } });
  private buttons: Button[] = [];

  private view = new Container();
  private viewMask = new Graphics();
  private gutterBg = new Graphics();
  private lineHl = new Graphics();
  private textClip = new Container();
  private textMask = new Graphics();
  private selection = new Graphics();
  private lineLayer = new Container();
  private numLayer = new Container();
  private caret = new Graphics();

  private statusBg = new Graphics();
  private statusLeft = new Text({ text: '', style: { fontFamily: theme.font, fontSize: 11, fill: theme.textDim } });
  private statusRight = new Text({ text: '', style: { fontFamily: theme.font, fontSize: 11, fill: theme.textDim } });

  private style = new TextStyle({ fontFamily: theme.mono, fontSize: FONT_SIZE, fill: theme.text });
  private numStyle = new TextStyle({ fontFamily: theme.mono, fontSize: FONT_SIZE - 2, fill: 0x566072 });
  private numStyleActive = new TextStyle({ fontFamily: theme.mono, fontSize: FONT_SIZE - 2, fill: theme.textDim });
  private charW = CanvasTextMetrics.measureText('M'.repeat(64), this.style).width / 64;

  private path: string | null = null;
  private savedValue = '';
  private lines: string[] = [''];
  private starts: number[] = [0];
  private maxCols = 0;
  private rows = new Map<number, Row>();
  private pool: Row[] = [];

  private w = 0;
  private h = 0;
  private scrollX = 0;
  private scrollY = 0;
  private gutterW = 40;
  private focused = false;
  private dirty = true;
  private blink = 0;
  private goalCol: number | null = null;
  private keepGoal = false;
  private last = { value: '\u0000', start: -1, end: -1 };
  private lastDown = { t: 0, count: 0, idx: -1 };
  private message = '';
  private messageTimer = 0;

  // ───────────────────────── ciclo de vida ─────────────────────────

  mount({ win, desktop, args }: AppContext) {
    this.win = win;
    this.desktop = desktop;

    const ta = (this.ta = document.createElement('textarea'));
    ta.className = 'huevos-input';
    ta.wrap = 'off';
    ta.spellcheck = false;
    ta.autocapitalize = 'off';
    ta.setAttribute('autocomplete', 'off');
    ta.style.font = `${FONT_SIZE}px ${theme.mono}`;
    ta.addEventListener('keydown', (e) => this.onKey(e));
    ta.addEventListener('input', () => this.normalizeTabs());
    document.body.appendChild(ta);

    const path = typeof args?.path === 'string' ? args.path : null;
    if (path) this.load(path);
    else this.updateTitle();

    this.buildToolbar();
    this.textClip.mask = this.textMask;
    this.textClip.addChild(this.selection, this.lineLayer, this.caret);
    this.view.addChild(this.gutterBg, this.lineHl, this.textClip, this.numLayer, this.textMask);
    this.view.mask = this.viewMask;
    this.view.y = TOOLBAR_H;
    this.view.eventMode = 'static';
    this.view.cursor = 'text';
    this.view.on('pointerdown', this.onPointerDown, this);
    this.view.on('wheel', this.onWheel, this);

    this.root.addChild(this.bg, this.view, this.viewMask, this.toolbarBg, this.statusBg, this.statusLeft, this.statusRight);
    for (const b of this.buttons) this.root.addChild(b);
    this.root.addChild(this.fileLabel);
    win.content.addChild(this.root);

    Ticker.shared.add(this.tick, this);
  }

  resize(w: number, h: number) {
    this.w = w;
    this.h = h;
    const viewH = this.viewH;

    this.bg.clear().rect(0, 0, w, h).fill(0x0e1116);

    const tb = this.toolbarBg.clear();
    tb.rect(0, 0, w, TOOLBAR_H).fill(theme.panel);
    tb.rect(0, TOOLBAR_H - 1, w, 1).fill({ color: 0x000000, alpha: 0.5 });
    this.fileLabel.position.set(Math.max(this.toolbarRight + 12, w - this.fileLabel.width - 12), Math.round((TOOLBAR_H - this.fileLabel.height) / 2));
    this.fileLabel.visible = this.fileLabel.x >= this.toolbarRight + 12;

    const sy = h - STATUS_H;
    this.statusBg.clear().rect(0, sy, w, STATUS_H).fill(theme.panel).rect(0, sy, w, 1).fill({ color: 0xffffff, alpha: 0.05 });
    this.statusLeft.position.set(12, sy + Math.round((STATUS_H - this.statusLeft.height) / 2));

    this.viewMask.clear().rect(0, TOOLBAR_H, w, viewH).fill(0xffffff);
    this.view.hitArea = new Rectangle(0, 0, w, viewH);
    this.clampScroll();
    this.dirty = true;
  }

  focus() {
    this.focused = true;
    this.ta.focus({ preventScroll: true });
    this.blink = 0;
    this.dirty = true;
  }

  blur() {
    this.focused = false;
    this.ta.blur();
    this.dirty = true;
  }

  beforeClose() {
    if (!this.modified) return true;
    return confirm(`«${this.displayName}» tiene cambios sin guardar. ¿Cerrar de todos modos?`);
  }

  destroy() {
    Ticker.shared.remove(this.tick, this);
    this.ta.remove();
  }

  // ───────────────────────── documento ─────────────────────────

  private get modified() {
    return this.ta.value !== this.savedValue;
  }

  private get displayName() {
    return this.path ? basename(this.path) : 'sin título';
  }

  private load(path: string) {
    const text = vfs.read(path) ?? '';
    this.path = path;
    this.ta.value = this.savedValue = text;
    this.ta.setSelectionRange(0, 0);
    this.scrollX = this.scrollY = 0;
    this.updateTitle();
    this.dirty = true;
  }

  private save() {
    if (!this.path) this.path = vfs.freeName('/home', 'documento', 'txt');
    vfs.write(this.path, this.ta.value);
    this.savedValue = this.ta.value;
    this.flash(`Guardado en ${this.path}`);
    this.updateTitle();
  }

  private flash(msg: string) {
    this.message = msg;
    this.messageTimer = 2500;
    this.dirty = true;
  }

  private updateTitle() {
    this.win.setTitle(`${this.displayName}${this.modified ? ' •' : ''} — Editor`);
    this.fileLabel.text = this.path ?? 'Documento nuevo';
    if (this.w) this.resize(this.w, this.h);
  }

  private openMenu(x: number, y: number) {
    const files = vfs.list('/home').filter((f) => !f.isDir);
    const items = files.length
      ? files.map((f) => ({ label: f.name, action: () => this.open(f.path) }))
      : [{ header: 'No hay archivos en /home' }];
    const menu = new Menu([{ header: '/home' }, ...items], () => this.desktop.closePopup(), 240);
    this.desktop.openPopup(menu, x, y);
  }

  private open(path: string) {
    // Reutiliza esta ventana si está vacía y sin cambios; si no, abre otra.
    if (!this.path && !this.ta.value) {
      this.load(path);
      this.focus();
    } else this.desktop.launch('editor', { path });
  }

  // ───────────────────────── modelo ─────────────────────────

  /** Lee el textarea; recalcula líneas si cambió el texto. */
  private sync() {
    const { value, selectionStart: start, selectionEnd: end } = this.ta;
    const textChanged = value !== this.last.value;
    const selChanged = start !== this.last.start || end !== this.last.end;
    if (!textChanged && !selChanged) return;

    if (textChanged) {
      this.lines = value.split('\n');
      this.starts = new Array(this.lines.length);
      let acc = 0;
      this.maxCols = 0;
      for (let i = 0; i < this.lines.length; i++) {
        this.starts[i] = acc;
        acc += this.lines[i].length + 1;
        if (this.lines[i].length > this.maxCols) this.maxCols = this.lines[i].length;
      }
      const wasModified = this.last.value !== '\u0000' && this.last.value !== this.savedValue;
      if (wasModified !== this.modified) this.updateTitle();
    }
    if (!this.keepGoal) this.goalCol = null;
    this.keepGoal = false;
    this.last = { value, start, end };
    this.blink = 0;
    this.revealCaret();
    this.dirty = true;
  }

  private get head() {
    return this.ta.selectionDirection === 'backward' ? this.ta.selectionStart : this.ta.selectionEnd;
  }

  private get anchor() {
    return this.ta.selectionDirection === 'backward' ? this.ta.selectionEnd : this.ta.selectionStart;
  }

  private pos(index: number) {
    let lo = 0;
    let hi = this.starts.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (this.starts[mid] <= index) lo = mid;
      else hi = mid - 1;
    }
    return { line: lo, col: index - this.starts[lo] };
  }

  private select(anchor: number, head: number) {
    if (head < anchor) this.ta.setSelectionRange(head, anchor, 'backward');
    else this.ta.setSelectionRange(anchor, head, 'forward');
  }

  private normalizeTabs() {
    const ta = this.ta;
    if (!ta.value.includes('\t')) return;
    const before = ta.value.slice(0, ta.selectionStart).split('\t').length - 1;
    const caret = ta.selectionStart + before * (TAB.length - 1);
    ta.value = ta.value.replaceAll('\t', TAB);
    ta.setSelectionRange(caret, caret);
  }

  private insert(text: string) {
    // execCommand mantiene la pila de deshacer nativa; setRangeText como respaldo.
    if (!document.execCommand('insertText', false, text)) {
      this.ta.setRangeText(text, this.ta.selectionStart, this.ta.selectionEnd, 'end');
    }
  }

  // ───────────────────────── entrada ─────────────────────────

  private onKey(e: KeyboardEvent) {
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.key.toLowerCase() === 's') {
      e.preventDefault();
      this.save();
    } else if (mod && e.key.toLowerCase() === 'o') {
      e.preventDefault();
      this.openMenu(this.win.x + 8, this.win.y + theme.window.titleH + TOOLBAR_H);
    } else if (mod && e.key.toLowerCase() === 'n') {
      e.preventDefault();
      this.desktop.launch('editor');
    } else if (e.key === 'Tab' && !mod && !e.altKey) {
      e.preventDefault();
      if (!e.shiftKey) this.insert(TAB);
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown' || e.key === 'PageUp' || e.key === 'PageDown') {
      if (mod || e.altKey) return;
      e.preventDefault();
      const page = Math.max(1, Math.floor(this.viewH / LINE_H) - 1);
      const delta = { ArrowUp: -1, ArrowDown: 1, PageUp: -page, PageDown: page }[e.key]!;
      this.moveVertical(delta, e.shiftKey);
    }
  }

  /** Movimiento vertical propio: conserva la columna deseada entre líneas cortas. */
  private moveVertical(delta: number, extend: boolean) {
    this.sync();
    const { line, col } = this.pos(this.head);
    this.goalCol ??= col;
    const target = line + delta;
    let idx: number;
    if (target < 0) idx = 0;
    else if (target >= this.lines.length) idx = this.ta.value.length;
    else idx = this.starts[target] + Math.min(this.goalCol, this.lines[target].length);
    this.select(extend ? this.anchor : idx, idx);
    this.keepGoal = true;
  }

  private indexAt(global: PointData) {
    const p = this.view.toLocal(global);
    const line = Math.max(0, Math.min(this.lines.length - 1, Math.floor((p.y + this.scrollY) / LINE_H)));
    const col = Math.max(0, Math.min(this.lines[line].length, Math.round((p.x - this.textX + this.scrollX) / this.charW)));
    return this.starts[line] + col;
  }

  private onPointerDown(e: FederatedPointerEvent) {
    if (e.button !== 0) return;
    this.desktop.wm.focus(this.win);
    this.focus();
    this.sync();

    const idx = this.indexAt(e.global);
    const now = performance.now();
    const ld = this.lastDown;
    ld.count = now - ld.t < 350 && Math.abs(idx - ld.idx) <= 1 ? ld.count + 1 : 1;
    ld.t = now;
    ld.idx = idx;

    if (ld.count === 2) return this.selectWord(idx);
    if (ld.count >= 3) {
      const { line } = this.pos(idx);
      const end = line + 1 < this.lines.length ? this.starts[line + 1] : this.ta.value.length;
      return this.select(this.starts[line], end);
    }

    const anchor = e.shiftKey ? this.anchor : idx;
    this.select(anchor, idx);
    startDrag(e, (_dx, _dy, ev) => this.select(anchor, this.indexAt({ x: ev.clientX, y: ev.clientY })));
  }

  private selectWord(idx: number) {
    const v = this.ta.value;
    const isWord = (c: string) => /[\p{L}\p{N}_]/u.test(c);
    let s = idx;
    let e = idx;
    while (s > 0 && isWord(v[s - 1])) s--;
    while (e < v.length && isWord(v[e])) e++;
    this.select(s, e);
  }

  private onWheel(e: FederatedWheelEvent) {
    const unit = e.deltaMode === 1 ? LINE_H : 1;
    const dx = e.shiftKey ? e.deltaY : e.deltaX;
    const dy = e.shiftKey ? 0 : e.deltaY;
    this.scrollX += dx * unit;
    this.scrollY += dy * unit;
    this.clampScroll();
    this.dirty = true;
  }

  // ───────────────────────── layout / scroll ─────────────────────────

  private get viewH() {
    return Math.max(0, this.h - TOOLBAR_H - STATUS_H);
  }

  private get textX() {
    return this.gutterW + TEXT_PAD;
  }

  private get textW() {
    return Math.max(0, this.w - this.textX);
  }

  private clampScroll() {
    const maxY = Math.max(0, this.lines.length * LINE_H - this.viewH + LINE_H);
    const maxX = Math.max(0, this.maxCols * this.charW + 40 - this.textW);
    this.scrollY = Math.max(0, Math.min(maxY, this.scrollY));
    this.scrollX = Math.max(0, Math.min(maxX, this.scrollX));
  }

  private revealCaret() {
    const { line, col } = this.pos(this.head);
    const y = line * LINE_H;
    if (y < this.scrollY) this.scrollY = y;
    else if (y + LINE_H > this.scrollY + this.viewH) this.scrollY = y + LINE_H - this.viewH;
    const x = col * this.charW;
    if (x < this.scrollX) this.scrollX = Math.max(0, x - 40);
    else if (x > this.scrollX + this.textW - 24) this.scrollX = x - this.textW + 60;
    this.clampScroll();
  }

  private buildToolbar() {
    const add = (label: string, fn: (b: Button) => void) => {
      const b: Button = new Button(label, () => fn(b), { height: 24 });
      this.buttons.push(b);
    };
    add('Nuevo', () => this.desktop.launch('editor'));
    add('Abrir', (b) => {
      const g = b.getGlobalPosition();
      this.openMenu(g.x, g.y + 28);
    });
    add('Guardar', () => this.save());
    let x = 8;
    for (const b of this.buttons) {
      b.position.set(x, (TOOLBAR_H - 24) / 2);
      x += b.w + 4;
    }
  }

  private get toolbarRight() {
    const last = this.buttons[this.buttons.length - 1];
    return last ? last.x + last.w : 0;
  }

  // ───────────────────────── render ─────────────────────────

  private tick(t: Ticker) {
    this.sync();
    if (this.focused) {
      const before = this.blink < 530;
      this.blink = (this.blink + t.deltaMS) % 1060;
      if (before !== this.blink < 530) this.caret.visible = this.blink < 530;
    }
    if (this.messageTimer > 0) {
      this.messageTimer -= t.deltaMS;
      if (this.messageTimer <= 0) {
        this.message = '';
        this.dirty = true;
      }
    }
    if (this.dirty) this.render();
  }

  private render() {
    this.dirty = false;
    const { charW, viewH, w } = this;
    const digits = Math.max(2, String(this.lines.length).length);
    this.gutterW = Math.ceil(digits * charW * 0.9 + 22);
    const textX = this.textX;

    this.gutterBg.clear().rect(0, 0, this.gutterW, viewH).fill(0x12151b).rect(this.gutterW - 1, 0, 1, viewH).fill({ color: 0xffffff, alpha: 0.04 });
    this.textMask.clear().rect(this.gutterW, 0, w - this.gutterW, viewH).fill(0xffffff);

    const head = this.pos(this.head);
    const first = Math.max(0, Math.floor(this.scrollY / LINE_H));
    const last = Math.min(this.lines.length - 1, Math.floor((this.scrollY + viewH) / LINE_H));

    // reciclar filas fuera de vista
    for (const [i, row] of this.rows) {
      if (i < first || i > last) {
        row.text.visible = row.num.visible = false;
        this.rows.delete(i);
        this.pool.push(row);
      }
    }

    // recorte horizontal: solo se rasteriza la parte visible de cada línea
    const c0 = Math.max(0, Math.floor(this.scrollX / charW) - 1);
    const cols = Math.ceil(this.textW / charW) + 3;
    for (let i = first; i <= last; i++) {
      let row = this.rows.get(i);
      if (!row) {
        row = this.pool.pop() ?? this.newRow();
        this.rows.set(i, row);
      }
      const y = i * LINE_H - this.scrollY;
      const textY = Math.round(y + (LINE_H - FONT_SIZE * 1.25) / 2);
      row.text.visible = row.num.visible = true;
      row.text.text = this.lines[i].slice(c0, c0 + cols);
      row.text.position.set(Math.round(textX + c0 * charW - this.scrollX), textY);
      row.num.text = String(i + 1);
      const numStyle = i === head.line ? this.numStyleActive : this.numStyle;
      if (row.num.style !== numStyle) row.num.style = numStyle;
      row.num.position.set(this.gutterW - 10, textY + 1);
    }

    // línea actual
    const hlY = head.line * LINE_H - this.scrollY;
    this.lineHl.clear();
    if (this.ta.selectionStart === this.ta.selectionEnd)
      this.lineHl.rect(this.gutterW, hlY, w - this.gutterW, LINE_H).fill({ color: 0xffffff, alpha: this.focused ? 0.035 : 0.02 });

    // selección
    const sel = this.selection.clear();
    const { selectionStart: s, selectionEnd: e } = this.ta;
    if (s !== e) {
      const a = this.pos(s);
      const b = this.pos(e);
      const color = this.focused ? theme.selection : 0x3a404c;
      for (let l = Math.max(a.line, first); l <= Math.min(b.line, last); l++) {
        const from = l === a.line ? a.col : 0;
        const to = l === b.line ? b.col : this.lines[l].length + 0.6;
        sel.rect(textX + from * charW - this.scrollX, l * LINE_H - this.scrollY, Math.max(2, (to - from) * charW), LINE_H).fill({ color, alpha: 0.85 });
      }
    }

    // cursor
    this.caret.clear();
    if (this.focused) {
      this.caret.rect(Math.round(textX + head.col * charW - this.scrollX) - 1, hlY + 2, 2, LINE_H - 4).fill(theme.yolk);
      this.caret.visible = this.blink < 530;
    }

    // barra de estado
    this.statusLeft.text = this.message || (this.modified ? 'Cambios sin guardar' : this.path ? 'Guardado' : '');
    this.statusLeft.style.fill = this.message ? theme.accent : theme.textDim;
    const chars = this.ta.value.length;
    const selInfo = s !== e ? `   ·   ${e - s} sel.` : '';
    this.statusRight.text = `Ln ${head.line + 1}, Col ${head.col + 1}${selInfo}   ·   ${chars.toLocaleString('es-ES')} caracteres   ·   UTF-8`;
    this.statusRight.position.set(w - this.statusRight.width - 12, this.h - STATUS_H + Math.round((STATUS_H - this.statusRight.height) / 2));
  }

  private newRow(): Row {
    const text = new Text({ text: '', style: this.style });
    const num = new Text({ text: '', style: this.numStyle });
    num.anchor.set(1, 0);
    this.lineLayer.addChild(text);
    this.numLayer.addChild(num);
    return { text, num };
  }
}
