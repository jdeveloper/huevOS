import { Container } from 'pixi.js';
import { dockReserve, theme } from '../theme';
import { AppWindow } from './AppWindow';
import type { AppDefinition } from './apps';
import type { Desktop } from './Desktop';
import { Emitter } from './emitter';
import { ease, tween } from './tween';

type WmEvents = { change: undefined };

/** Crea, ordena, enfoca, minimiza, maximiza y cierra ventanas. */
export class WindowManager extends Emitter<WmEvents> {
  readonly layer = new Container();
  active: AppWindow | null = null;
  private cascade = 0;

  constructor(private desktop: Desktop) {
    super();
  }

  /** Ventanas en orden Z (de abajo a arriba). */
  get windows(): AppWindow[] {
    return this.layer.children as AppWindow[];
  }

  windowsOf(appId: string) {
    return this.windows.filter((w) => w.appId === appId);
  }

  screen() {
    return { w: this.desktop.width, h: this.desktop.height };
  }

  /** Zona útil entre la barra de estado y el dock. */
  workArea() {
    const { w, h } = this.screen();
    return { x: 0, y: theme.statusH, w, h: h - theme.statusH - dockReserve };
  }

  open(def: AppDefinition, args?: Record<string, unknown>): AppWindow {
    const area = this.workArea();
    const w = Math.min(def.width, area.w - 40);
    const h = Math.min(def.height, area.h - 20);
    const step = this.cascade++ % 8;
    const x = Math.max(10, (area.w - w) / 2 - 120 + step * 30);
    const y = Math.max(area.y + 10, area.y + (area.h - h) / 2 - 60 + step * 26);

    const win = new AppWindow(this, def.id, def.name, def.icon(), w, h);
    win.setRect(x, y, w, h);
    win.app = def.create();
    this.layer.addChild(win);
    win.app.mount({ win, desktop: this.desktop, args });
    win.app.resize(win.contentWidth, win.contentHeight);

    win.alpha = 0;
    win.y += 14;
    void tween(win, { alpha: 1, y: win.y - 14 }, 220, ease.outCubic);
    this.focus(win);
    return win;
  }

  focus(win: AppWindow | null): void {
    if (win?.minimized) {
      void this.restore(win);
      return;
    }
    if (win === this.active) {
      if (win && this.layer.children[this.layer.children.length - 1] !== win) this.layer.addChild(win);
      return;
    }
    const prev = this.active;
    this.active = win;
    if (prev && !prev.destroyed) {
      prev.setFocused(false);
      prev.app.blur?.();
    }
    if (win) {
      this.layer.addChild(win); // al frente
      win.setFocused(true);
      win.app.focus?.();
    }
    this.emit('change', undefined);
  }

  /** Enfoca la ventana visible más alta (o ninguna). */
  focusTopmost(except?: AppWindow) {
    const top = [...this.windows].reverse().find((w) => w !== except && !w.minimized);
    this.focus(top ?? null);
  }

  async close(win: AppWindow) {
    if (win.app.beforeClose?.() === false) return;
    if (this.active === win) {
      this.active = null;
      win.app.blur?.();
      this.focusTopmost(win);
    }
    win.eventMode = 'none';
    await tween(win, { alpha: 0, y: win.y + 10 }, 140, ease.inCubic);
    win.app.destroy?.();
    win.destroy({ children: true });
    this.emit('change', undefined);
  }

  async minimize(win: AppWindow) {
    if (win.minimized) return;
    win.minimized = true;
    if (!win.restoreRect || !win.maximized) win.restoreRect = { x: win.x, y: win.y, w: win.w, h: win.h };
    if (this.active === win) {
      this.active = null;
      win.setFocused(false);
      win.app.blur?.();
      this.focusTopmost(win);
    }
    win.eventMode = 'none';
    const target = this.desktop.dock.iconCenter(win.appId);
    const s = 0.06;
    await tween(win, { x: target.x - (win.w * s) / 2, y: target.y - (win.h * s) / 2, sc: s, alpha: 0.2 }, 300, ease.inOutCubic);
    if (win.minimized) win.visible = false;
    this.emit('change', undefined);
  }

  async restore(win: AppWindow): Promise<void> {
    if (!win.minimized) return this.focus(win);
    win.minimized = false;
    win.visible = true;
    win.eventMode = 'static';
    const r = win.restoreRect!;
    const area = this.workArea();
    const to = win.maximized ? { x: area.x, y: area.y } : { x: r.x, y: r.y };
    if (!win.maximized) win.restoreRect = null;
    this.focus(win);
    await tween(win, { ...to, sc: 1, alpha: 1 }, 280, ease.outCubic);
  }

  toggleMaximize(win: AppWindow) {
    const area = this.workArea();
    const from = { x: win.x, y: win.y, w: win.w, h: win.h };
    let to: typeof from;
    if (win.maximized) {
      to = win.restoreRect ?? { x: area.x + 60, y: area.y + 40, w: 720, h: 480 };
      win.restoreRect = null;
      win.maximized = false;
    } else {
      win.restoreRect = { ...from };
      win.maximized = true;
      to = { x: area.x, y: area.y, w: area.w, h: area.h };
    }
    const p = { ...from };
    void tween(p, to, 200, ease.outCubic, () => {
      win.setRect(p.x, p.y, p.w, p.h);
      win.app.resize(win.contentWidth, win.contentHeight);
    });
    win.redraw();
    this.focus(win);
  }

  /** Recoloca ventanas cuando cambia el tamaño de la pantalla. */
  onScreenResize() {
    const area = this.workArea();
    for (const win of this.windows) {
      if (win.minimized) continue;
      if (win.maximized) win.setRect(area.x, area.y, area.w, area.h);
      else
        win.setRect(
          Math.min(Math.max(win.x, 80 - win.w), area.w - 80),
          Math.min(Math.max(win.y, area.y), area.y + area.h - theme.window.titleH),
          win.w,
          win.h,
        );
      win.app.resize(win.contentWidth, win.contentHeight);
    }
  }
}
