import { Container, Graphics, Sprite, Text, Ticker } from 'pixi.js';
import type { AppDefinition } from '../core/apps';
import type { Desktop } from '../core/Desktop';
import { theme } from '../theme';
import { icons } from './icons';

const D = theme.dock;
const PANEL_H = D.base + D.pad * 2;

interface DockItem {
  def: AppDefinition;
  view: Container;
  sprite: Sprite;
  dot: Sprite;
  scale: number;
  /** centro x actual, relativo al centro de la pantalla */
  cx: number;
  bounce: number;
}

/**
 * Dock inferior con magnificación (las vecinas crecen en curva), indicador de
 * apps abiertas, rebote al lanzar y etiqueta flotante.
 */
export class Dock extends Container {
  private panel = new Graphics();
  private icons = new Container();
  private items: DockItem[] = [];
  private tip = new Container();
  private tipBg = new Graphics();
  private tipText = new Text({ text: '', style: { fontFamily: theme.font, fontSize: 12, fill: theme.text } });
  private screenW = 0;
  private screenH = 0;
  private hoverX: number | null = null;

  constructor(private desktop: Desktop) {
    super();
    this.tip.addChild(this.tipBg, this.tipText);
    this.tip.alpha = 0;
    this.addChild(this.panel, this.icons, this.tip);
    desktop.wm.on('change', () => this.refreshRunning());
    Ticker.shared.add(this.tick, this);
  }

  setApps(defs: AppDefinition[]) {
    for (const it of this.items) it.view.destroy({ children: true });
    this.items = defs.map((def) => {
      const view = new Container();
      const sprite = new Sprite(def.icon());
      sprite.anchor.set(0.5, 1);
      const dot = new Sprite(icons.glow());
      dot.anchor.set(0.5);
      dot.width = dot.height = 9;
      dot.tint = theme.accent;
      dot.blendMode = 'add';
      dot.visible = false;
      view.addChild(sprite, dot);
      sprite.eventMode = 'static';
      sprite.cursor = 'pointer';
      const item: DockItem = { def, view, sprite, dot, scale: 1, cx: 0, bounce: 0 };
      sprite.on('pointertap', () => this.onClick(item));
      this.icons.addChild(view);
      return item;
    });
    this.refreshRunning();
    this.layout();
  }

  resize(w: number, h: number) {
    this.screenW = w;
    this.screenH = h;
    this.layout();
  }

  /** Centro global del icono de una app (destino de la animación de minimizar). */
  iconCenter(appId: string) {
    const it = this.items.find((i) => i.def.id === appId);
    const y = this.screenH - D.margin - PANEL_H / 2;
    return { x: this.screenW / 2 + (it?.cx ?? 0), y };
  }

  bounce(appId: string) {
    const it = this.items.find((i) => i.def.id === appId);
    if (it) it.bounce = 1;
  }

  private onClick(item: DockItem) {
    const { wm } = this.desktop;
    const wins = wm.windowsOf(item.def.id);
    if (wins.length === 0) {
      item.bounce = 1;
      this.desktop.launch(item.def.id);
      return;
    }
    // ya abierta: enfoca la más alta; si todas están minimizadas, restaura la última
    const visible = wins.filter((w) => !w.minimized);
    if (visible.length) {
      const top = visible[visible.length - 1];
      if (wm.active === top) void wm.minimize(top);
      else wm.focus(top);
    } else void wm.restore(wins[wins.length - 1]);
  }

  private refreshRunning() {
    for (const it of this.items) it.dot.visible = this.desktop.wm.windowsOf(it.def.id).length > 0;
  }

  /** Distancia de reposo (sin magnificar) del centro del icono i al centro del dock. */
  private restCenter(i: number) {
    const n = this.items.length;
    return (i - (n - 1) / 2) * (D.base + D.gap);
  }

  private tick(t: Ticker) {
    const g = this.desktop.app.renderer.events.pointer.global;
    const restW = this.items.length * (D.base + D.gap) - D.gap + D.pad * 2;
    const left = (this.screenW - restW) / 2;
    const top = this.screenH - D.margin - PANEL_H;
    const inside =
      g.x >= left - 10 &&
      g.x <= left + restW + 10 &&
      g.y >= top - D.base * (D.maxScale - 1) &&
      g.y <= this.screenH;
    this.hoverX = inside ? g.x - this.screenW / 2 : null;

    const k = 1 - Math.pow(0.0001, t.deltaMS / 1000); // suavizado independiente del framerate
    let changed = false;
    this.items.forEach((it, i) => {
      let target = 1;
      if (this.hoverX !== null) {
        const d = Math.abs(this.hoverX - this.restCenter(i)) / D.range;
        if (d < 1) target = 1 + (D.maxScale - 1) * (Math.cos(d * Math.PI) + 1) / 2;
      }
      const next = it.scale + (target - it.scale) * k;
      if (Math.abs(next - it.scale) > 0.0005) changed = true;
      it.scale = Math.abs(next - target) < 0.001 ? target : next;
      if (it.bounce > 0) {
        it.bounce = Math.max(0, it.bounce - t.deltaMS / 900);
        changed = true;
      }
    });
    if (changed || this.hoverX !== null || this.tip.alpha > 0) this.layout(t.deltaMS);
  }

  private layout(dtMs = 16) {
    if (!this.screenW) return;
    const widths = this.items.map((it) => D.base * it.scale);
    const total = widths.reduce((a, b) => a + b, 0) + D.gap * Math.max(0, this.items.length - 1);
    const panelW = total + D.pad * 2;
    const bottom = this.screenH - D.margin;
    const panelX = (this.screenW - panelW) / 2;

    const p = this.panel.clear();
    p.roundRect(panelX - 1, bottom - PANEL_H - 1 + 4, panelW + 2, PANEL_H + 2, 18).fill({ color: 0x000000, alpha: 0.35 });
    p.roundRect(panelX, bottom - PANEL_H, panelW, PANEL_H, 17).fill({ color: 0x12151b, alpha: 0.78 });
    p.roundRect(panelX + 0.5, bottom - PANEL_H + 0.5, panelW - 1, PANEL_H - 1, 17).stroke({ color: 0xffffff, alpha: 0.1, width: 1 });
    p.rect(panelX + 16, bottom - PANEL_H + 1, panelW - 32, 1).fill({ color: 0xffffff, alpha: 0.12 });
    // reflejo azul en la base, tipo "shelf" de E17
    p.rect(panelX + 24, bottom - 2, panelW - 48, 1).fill({ color: theme.accent, alpha: 0.35 });

    let x = panelX + D.pad;
    let hovered: DockItem | null = null;
    this.items.forEach((it, i) => {
      const w = widths[i];
      const cx = x + w / 2;
      it.cx = cx - this.screenW / 2;
      const jump = Math.abs(Math.sin(it.bounce * Math.PI * 3)) * 22 * it.bounce;
      it.sprite.width = it.sprite.height = w;
      it.sprite.position.set(cx, bottom - D.pad - jump);
      it.dot.position.set(cx, bottom - 5);
      if (this.hoverX !== null && Math.abs(this.hoverX - it.cx) <= w / 2 + D.gap / 2) hovered = it;
      x += w + D.gap;
    });

    this.layoutTip(hovered, bottom, dtMs);
  }

  private layoutTip(it: DockItem | null, bottom: number, dtMs: number) {
    const step = dtMs / 120; // fundido de ~120 ms, independiente del framerate
    this.tip.alpha = it ? Math.min(1, this.tip.alpha + step) : Math.max(0, this.tip.alpha - step);
    if (!it) return;
    if (this.tipText.text !== it.def.name) {
      this.tipText.text = it.def.name;
      const w = this.tipText.width + 18;
      const h = 22;
      this.tipBg.clear().roundRect(0, 0, w, h, 6).fill({ color: 0x0d1015, alpha: 0.92 }).stroke({ color: theme.accent, alpha: 0.4, width: 1 });
      this.tipText.position.set(9, Math.round((h - this.tipText.height) / 2));
    }
    const sx = this.screenW / 2 + it.cx;
    this.tip.position.set(Math.round(sx - this.tipBg.width / 2), Math.round(bottom - D.pad - D.base * it.scale - 34));
  }
}
