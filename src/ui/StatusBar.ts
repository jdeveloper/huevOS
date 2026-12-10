import { Container, Graphics, Rectangle, Sprite, Text, Ticker } from 'pixi.js';
import { apps } from '../core/apps';
import type { Desktop } from '../core/Desktop';
import { theme } from '../theme';
import { widgetCatalog } from '../widgets';
import type { StatusWidget, WidgetDefinition } from '../widgets/types';
import { Calendar } from './Calendar';
import { icons } from './icons';
import { Menu, type MenuItem } from './Menu';

const H = theme.statusH;
const STORE = 'huevos:widgets';

interface Mounted {
  def: WidgetDefinition;
  widget: StatusWidget;
  holder: Container;
}

/**
 * Barra superior: toolbox (huevo) a la izquierda, app activa, y a la derecha los
 * widgets seguidos del reloj. No es un menú de apps al estilo macOS, es un "shelf".
 */
export class StatusBar extends Container {
  private bg = new Graphics();
  private toolbox = new Container();
  private toolboxHl = new Graphics();
  private appName = new Text({ text: '', style: { fontFamily: theme.font, fontSize: 13, fontWeight: '600', fill: theme.text } });
  private clock = new Container();
  private clockHl = new Graphics();
  private clockText = new Text({ text: '', style: { fontFamily: theme.font, fontSize: 13, fill: theme.text } });
  private widgetLayer = new Container();
  private mounted: Mounted[] = [];
  private w = 0;
  private lastMinute = -1;
  private redrawClockHl = () => {};

  constructor(private desktop: Desktop) {
    super();
    this.addChild(this.bg, this.widgetLayer);

    // toolbox
    const egg = new Sprite(icons.egg());
    egg.width = egg.height = 20;
    egg.position.set(8, (H - 20) / 2);
    const brand = new Text({ text: 'huevOS', style: { fontFamily: theme.font, fontSize: 13, fontWeight: '700', fill: theme.text } });
    brand.position.set(31, Math.round((H - brand.height) / 2));
    this.toolbox.addChild(this.toolboxHl, egg, brand);
    this.toolbox.position.set(6, 0);
    this.hoverable(this.toolbox, this.toolboxHl, () => 31 + brand.width + 10, () => this.openToolbox());
    this.addChild(this.toolbox);

    this.appName.position.set(0, Math.round((H - this.appName.height) / 2));
    this.addChild(this.appName);

    // reloj
    this.clock.addChild(this.clockHl, this.clockText);
    this.redrawClockHl = this.hoverable(this.clock, this.clockHl, () => this.clockText.width + 20, () => this.openCalendar());
    this.addChild(this.clock);

    desktop.wm.on('change', () => this.updateAppName());

    const saved = this.loadEnabled();
    for (const def of widgetCatalog) if (saved.includes(def.id)) this.addWidget(def);

    Ticker.shared.add(this.tick, this);
    this.updateClock();
    this.updateAppName();
  }

  resize(w: number) {
    this.w = w;
    const g = this.bg.clear();
    g.rect(0, 0, w, H).fill({ color: 0x0b0d12, alpha: 0.82 });
    g.rect(0, H - 1, w, 1).fill({ color: 0xffffff, alpha: 0.07 });
    g.rect(0, H, w, 1).fill({ color: 0x000000, alpha: 0.4 });
    g.rect(0, 0, w, 1).fill({ color: 0xffffff, alpha: 0.05 });
    this.layout();
  }

  // ───────────────────────── widgets ─────────────────────────

  hasWidget(id: string) {
    return this.mounted.some((m) => m.def.id === id);
  }

  addWidget(def: WidgetDefinition) {
    if (this.hasWidget(def.id)) return;
    const widget = def.create(this.desktop);
    const holder = new Container();
    holder.addChild(widget.view);
    if (widget.onClick) {
      holder.eventMode = 'static';
      holder.cursor = 'pointer';
      holder.on('pointertap', () => widget.onClick!(holder.x));
    }
    this.widgetLayer.addChild(holder);
    this.mounted.push({ def, widget, holder });
    this.saveEnabled();
    this.layout();
  }

  removeWidget(id: string) {
    const i = this.mounted.findIndex((m) => m.def.id === id);
    if (i < 0) return;
    const [m] = this.mounted.splice(i, 1);
    m.widget.destroy?.();
    m.holder.destroy({ children: true });
    this.saveEnabled();
    this.layout();
  }

  toggleWidget(def: WidgetDefinition) {
    if (this.hasWidget(def.id)) this.removeWidget(def.id);
    else this.addWidget(def);
  }

  private loadEnabled(): string[] {
    try {
      const raw = localStorage.getItem(STORE);
      if (raw) return JSON.parse(raw);
    } catch {
      /* valor inválido: se usan los de por defecto */
    }
    return ['net'];
  }

  private saveEnabled() {
    try {
      localStorage.setItem(STORE, JSON.stringify(this.mounted.map((m) => m.def.id)));
    } catch {
      /* sin persistencia */
    }
  }

  // ───────────────────────── popups ─────────────────────────

  private openToolbox() {
    const items: MenuItem[] = [{ header: 'Aplicaciones' }];
    for (const def of apps.all()) items.push({ label: def.name, action: () => this.desktop.launch(def.id) });
    items.push({ separator: true }, { header: 'Widgets' });
    for (const def of widgetCatalog)
      items.push({ label: def.name, checked: this.hasWidget(def.id), action: () => this.toggleWidget(def) });
    items.push(
      { separator: true },
      { label: 'Minimizar todo', action: () => this.desktop.wm.windows.forEach((w) => void this.desktop.wm.minimize(w)) },
      { label: 'Reiniciar escritorio', hint: 'F5', action: () => location.reload() },
    );
    const menu = new Menu(items, () => this.desktop.closePopup());
    this.desktop.openPopup(menu, 6, H + 4);
  }

  private openCalendar() {
    const cal = new Calendar();
    this.desktop.openPopup(cal, this.w - cal.w - 6, H + 4);
  }

  // ───────────────────────── layout ─────────────────────────

  private hoverable(c: Container, hl: Graphics, width: () => number, onTap: () => void) {
    c.eventMode = 'static';
    c.cursor = 'pointer';
    const draw = (on: boolean) => {
      hl.clear().roundRect(0, 3, width(), H - 6, 6).fill({ color: 0xffffff, alpha: on ? 0.09 : 0.0001 });
      c.hitArea = new Rectangle(0, 0, width(), H);
    };
    c.on('pointerover', () => draw(true));
    c.on('pointerout', () => draw(false));
    c.on('pointertap', onTap);
    draw(false);
    return () => draw(false);
  }

  private updateAppName() {
    const win = this.desktop.wm.active;
    this.appName.text = win ? (apps.get(win.appId)?.name ?? '') : 'Escritorio';
    this.appName.style.fill = win ? theme.text : theme.textDim;
  }

  private updateClock() {
    const now = new Date();
    if (now.getMinutes() === this.lastMinute) return;
    this.lastMinute = now.getMinutes();
    const day = new Intl.DateTimeFormat('es-ES', { weekday: 'short', day: 'numeric', month: 'short' }).format(now).replace(/[.,]/g, '');
    const time = new Intl.DateTimeFormat('es-ES', { hour: '2-digit', minute: '2-digit' }).format(now);
    this.clockText.text = `${day}   ${time}`;
    this.clockText.position.set(10, Math.round((H - this.clockText.height) / 2));
    this.redrawClockHl();
    this.layout();
  }

  private tick(t: Ticker) {
    this.updateClock();
    for (const m of this.mounted) m.widget.update?.(t.deltaMS);
    this.layout();
  }

  private layout() {
    if (!this.w) return;
    const toolboxW = this.toolbox.getLocalBounds().width;
    this.appName.x = this.toolbox.x + toolboxW + 14;

    let x = this.w - 6 - (this.clockText.width + 20);
    this.clock.x = x;
    for (let i = this.mounted.length - 1; i >= 0; i--) {
      const { widget, holder } = this.mounted[i];
      const ww = widget.width();
      x -= ww + 18;
      holder.x = Math.round(x);
      holder.hitArea = new Rectangle(0, 0, ww, H);
    }
  }
}
