import { Container, Graphics, Rectangle, Sprite, Text, type FederatedPointerEvent, type Texture } from 'pixi.js';
import { theme } from '../theme';
import { startDrag } from '../ui/drag';
import type { AppInstance } from './apps';
import type { WindowManager } from './WindowManager';

const { titleH: TITLE_H, radius: R, minW: MIN_W, minH: MIN_H } = theme.window;
const GRIP = 6;

type Edge = 'l' | 'r' | 'b' | 'bl' | 'br';
const EDGE_CURSOR: Record<Edge, string> = {
  l: 'ew-resize',
  r: 'ew-resize',
  b: 'ns-resize',
  bl: 'nesw-resize',
  br: 'nwse-resize',
};

type BtnKind = 'min' | 'max' | 'close';

let nextId = 1;

/**
 * Ventana con marco, sombra suave, brillo de foco, barra de título arrastrable,
 * botones (minimizar/maximizar/cerrar) y bordes redimensionables.
 * Las apps dibujan dentro de `content`, cuyo origen es la esquina superior izquierda útil.
 */
export class AppWindow extends Container {
  readonly winId = nextId++;
  readonly content = new Container();
  app!: AppInstance;

  w: number;
  h: number;
  focused = false;
  minimized = false;
  maximized = false;
  /** Rectángulo previo a maximizar/minimizar. */
  restoreRect: { x: number; y: number; w: number; h: number } | null = null;

  private frame = new Graphics();
  private titleBar = new Graphics();
  private titleText: Text;
  private icon: Sprite;
  private contentMask = new Graphics();
  private buttons = new Map<BtnKind, { view: Graphics; hover: boolean }>();
  private grips = new Map<Edge, Container>();
  private fullTitle: string;
  private lastTitleTap = 0;

  constructor(
    private wm: WindowManager,
    readonly appId: string,
    title: string,
    iconTex: Texture,
    w: number,
    h: number,
  ) {
    super();
    this.w = w;
    this.h = h;
    this.fullTitle = title;
    this.eventMode = 'static';
    this.sortableChildren = false;

    this.icon = new Sprite(iconTex);
    this.icon.width = this.icon.height = 16;
    this.icon.position.set(10, (TITLE_H - 16) / 2);

    this.titleText = new Text({
      text: title,
      style: { fontFamily: theme.font, fontSize: 12, fontWeight: '600', fill: theme.text },
    });
    this.titleText.y = Math.round((TITLE_H - this.titleText.height) / 2);
    this.titleText.x = 34;

    this.content.y = TITLE_H;
    this.content.mask = this.contentMask;
    this.content.eventMode = 'static';

    this.titleBar.eventMode = 'static';
    this.titleBar.on('pointerdown', this.onTitleDown, this);

    this.addChild(this.frame, this.titleBar, this.icon, this.titleText, this.content, this.contentMask);

    for (const kind of ['min', 'max', 'close'] as BtnKind[]) {
      const view = new Graphics();
      view.eventMode = 'static';
      view.cursor = 'pointer';
      const state = { view, hover: false };
      view.on('pointerover', () => ((state.hover = true), this.drawButtons()));
      view.on('pointerout', () => ((state.hover = false), this.drawButtons()));
      view.on('pointerdown', (e) => e.stopPropagation());
      view.on('pointertap', () => this.onButton(kind));
      this.buttons.set(kind, state);
      this.addChild(view);
    }

    for (const edge of Object.keys(EDGE_CURSOR) as Edge[]) {
      const grip = new Container();
      grip.eventMode = 'static';
      grip.cursor = EDGE_CURSOR[edge];
      grip.on('pointerdown', (e) => this.onGripDown(e, edge));
      this.grips.set(edge, grip);
      this.addChild(grip);
    }

    this.on('pointerdown', () => this.wm.focus(this));
    this.redraw();
  }

  /** Escala uniforme interpolable por `tween`. */
  get sc() {
    return this.scale.x;
  }
  set sc(v: number) {
    this.scale.set(v);
  }

  get contentWidth() {
    return this.w;
  }
  get contentHeight() {
    return this.h - TITLE_H;
  }

  get title() {
    return this.fullTitle;
  }

  setTitle(title: string) {
    if (title === this.fullTitle) return;
    this.fullTitle = title;
    this.layoutTitle();
    this.wm.emit('change', undefined);
  }

  setRect(x: number, y: number, w: number, h: number) {
    this.position.set(Math.round(x), Math.round(y));
    const nw = Math.max(MIN_W, Math.round(w));
    const nh = Math.max(MIN_H, Math.round(h));
    if (nw !== this.w || nh !== this.h) {
      this.w = nw;
      this.h = nh;
      this.redraw();
    }
  }

  setFocused(f: boolean) {
    if (this.focused === f) return;
    this.focused = f;
    this.redraw();
  }

  // ───────────────────────── dibujo ─────────────────────────

  redraw() {
    const { w, h, focused } = this;
    const f = this.frame.clear();

    // sombra suave por capas (más barata que un BlurFilter por ventana)
    for (let i = 8; i >= 1; i--) {
      const s = i * 2.2;
      f.roundRect(-s, -s + 5, w + s * 2, h + s * 2, R + s).fill({ color: 0x000000, alpha: focused ? 0.045 : 0.03 });
    }
    // halo de foco estilo E17
    if (focused) {
      f.roundRect(-3, -3, w + 6, h + 6, R + 3).stroke({ color: theme.accent, alpha: 0.12, width: 2 });
      f.roundRect(-1.5, -1.5, w + 3, h + 3, R + 1.5).stroke({ color: theme.accent, alpha: 0.35, width: 1 });
    }
    // cuerpo
    f.roundRect(0, 0, w, h, R).fill(theme.panelLo);

    // barra de título
    const t = this.titleBar.clear();
    t.roundRect(0, 0, w, TITLE_H, R).fill(focused ? theme.panelHi : theme.panel);
    t.rect(0, R, w, TITLE_H - R).fill(focused ? theme.panelHi : theme.panel);
    t.rect(R, 1, w - R * 2, 1).fill({ color: 0xffffff, alpha: focused ? 0.1 : 0.05 });
    t.rect(0, TITLE_H - 1, w, 1).fill({ color: 0x000000, alpha: 0.45 });
    t.hitArea = new Rectangle(0, 0, w, TITLE_H);

    // borde
    f.roundRect(0.5, 0.5, w - 1, h - 1, R).stroke({ color: focused ? 0x3a4250 : theme.border, width: 1 });

    // máscara del contenido (esquinas inferiores redondeadas)
    const ch = h - TITLE_H;
    const m = this.contentMask.clear();
    m.roundRect(0, TITLE_H, w, ch, R).fill(0xffffff);
    m.rect(0, TITLE_H, w, Math.min(R, ch)).fill(0xffffff);
    this.content.hitArea = new Rectangle(0, 0, w, ch);

    this.titleText.style.fill = focused ? theme.text : theme.textDim;
    this.icon.alpha = focused ? 1 : 0.6;
    this.layoutTitle();
    this.drawButtons();
    this.layoutGrips();
  }

  private layoutTitle() {
    const max = this.w - 34 - 3 * 26 - 16;
    let text = this.fullTitle;
    this.titleText.text = text;
    while (this.titleText.width > max && text.length > 1) {
      text = text.slice(0, -1);
      this.titleText.text = text.trimEnd() + '…';
    }
  }

  private drawButtons() {
    const kinds: BtnKind[] = ['min', 'max', 'close'];
    const bw = 24;
    const bh = 18;
    let x = this.w - 8 - kinds.length * (bw + 2) + 2;
    for (const kind of kinds) {
      const { view: g, hover } = this.buttons.get(kind)!;
      g.clear();
      g.position.set(x, (TITLE_H - bh) / 2);
      x += bw + 2;
      const danger = kind === 'close';
      g.roundRect(0, 0, bw, bh, 5).fill(
        hover ? { color: danger ? theme.danger : theme.accent, alpha: danger ? 0.85 : 0.3 } : { color: 0xffffff, alpha: 0.0001 },
      );
      if (hover) g.roundRect(0.5, 0.5, bw - 1, bh - 1, 5).stroke({ color: 0xffffff, alpha: 0.12, width: 1 });
      const col = hover ? 0xffffff : this.focused ? 0xb9c1cf : 0x6c7484;
      const cx = bw / 2;
      const cy = bh / 2;
      if (kind === 'min') {
        g.moveTo(cx - 4.5, cy + 3).lineTo(cx + 4.5, cy + 3).stroke({ color: col, width: 1.5 });
      } else if (kind === 'max') {
        if (this.maximized) {
          g.rect(cx - 2.5, cy - 4.5, 7, 7).stroke({ color: col, width: 1.2 });
          g.rect(cx - 4.5, cy - 2.5, 7, 7).fill(hover ? theme.accent : theme.panelHi).stroke({ color: col, width: 1.2 });
        } else {
          g.rect(cx - 4.5, cy - 4.5, 9, 9).stroke({ color: col, width: 1.3 });
        }
      } else {
        g.moveTo(cx - 4, cy - 4).lineTo(cx + 4, cy + 4).moveTo(cx + 4, cy - 4).lineTo(cx - 4, cy + 4).stroke({ color: col, width: 1.5 });
      }
    }
  }

  private layoutGrips() {
    const { w, h } = this;
    const set = (e: Edge, x: number, y: number, gw: number, gh: number) => (this.grips.get(e)!.hitArea = new Rectangle(x, y, gw, gh));
    set('l', -GRIP, TITLE_H, GRIP * 2, h - TITLE_H - GRIP * 2);
    set('r', w - GRIP, TITLE_H, GRIP * 2, h - TITLE_H - GRIP * 2);
    set('b', GRIP * 2, h - GRIP, w - GRIP * 4, GRIP * 2);
    set('bl', -GRIP, h - GRIP * 2, GRIP * 3, GRIP * 3);
    set('br', w - GRIP * 2, h - GRIP * 2, GRIP * 3, GRIP * 3);
    for (const g of this.grips.values()) g.visible = !this.maximized;
  }

  // ───────────────────────── interacción ─────────────────────────

  private onButton(kind: BtnKind) {
    if (kind === 'close') this.wm.close(this);
    else if (kind === 'min') this.wm.minimize(this);
    else this.wm.toggleMaximize(this);
  }

  private onTitleDown(e: FederatedPointerEvent) {
    if (e.button !== 0) return;
    const now = performance.now();
    if (now - this.lastTitleTap < 320) {
      this.lastTitleTap = 0;
      this.wm.toggleMaximize(this);
      return;
    }
    this.lastTitleTap = now;

    let sx = this.x;
    let sy = this.y;
    startDrag(e, (dx, dy, ev) => {
      // arrastrar una ventana maximizada la restaura bajo el cursor
      if (this.maximized && Math.hypot(dx, dy) > 6 && this.restoreRect) {
        const ratio = (ev.clientX - this.x) / this.w;
        const r = this.restoreRect;
        this.maximized = false;
        this.restoreRect = null;
        this.setRect(this.x, this.y, r.w, r.h);
        this.redraw();
        sx = ev.clientX - this.w * ratio - dx;
        sy = this.y - dy;
        this.app.resize(this.contentWidth, this.contentHeight);
        this.wm.emit('change', undefined);
      }
      if (this.maximized) return;
      const area = this.wm.screen();
      const x = Math.min(area.w - 80, Math.max(80 - this.w, sx + dx));
      const y = Math.min(area.h - TITLE_H - 4, Math.max(theme.statusH, sy + dy));
      this.position.set(Math.round(x), Math.round(y));
    }, undefined, 'grabbing');
  }

  private onGripDown(e: FederatedPointerEvent, edge: Edge) {
    e.stopPropagation();
    this.wm.focus(this);
    const r0 = { x: this.x, y: this.y, w: this.w, h: this.h };
    startDrag(
      e,
      (dx, dy) => {
        let { x, w, h } = r0;
        if (edge.includes('r')) w = r0.w + dx;
        if (edge.includes('b')) h = r0.h + dy;
        if (edge.includes('l')) {
          w = Math.max(MIN_W, r0.w - dx);
          x = r0.x + r0.w - w;
        }
        this.setRect(x, r0.y, w, h);
        this.app.resize(this.contentWidth, this.contentHeight);
      },
      undefined,
      EDGE_CURSOR[edge],
    );
  }
}
