import { Application, Container, Graphics } from 'pixi.js';
import { Dock } from '../ui/Dock';
import { StatusBar } from '../ui/StatusBar';
import { apps } from './apps';
import { ease, tween } from './tween';
import { Wallpaper } from './Wallpaper';
import { WindowManager } from './WindowManager';

/**
 * Raíz del escritorio. Capas (de abajo a arriba):
 * fondo → ventanas → dock → barra de estado → popups.
 */
export class Desktop {
  readonly app = new Application();
  readonly wm = new WindowManager(this);
  wallpaper!: Wallpaper;
  dock!: Dock;
  status!: StatusBar;

  private overlay = new Container();
  private catcher = new Graphics();
  private popup: Container | null = null;

  get width() {
    return this.app.screen.width;
  }
  get height() {
    return this.app.screen.height;
  }

  async boot(host: HTMLElement) {
    await this.app.init({
      resizeTo: host,
      antialias: true,
      autoDensity: true,
      resolution: Math.min(window.devicePixelRatio || 1, 2),
      background: 0x05070b,
      sharedTicker: true,
      preference: 'webgl',
    });
    host.appendChild(this.app.canvas);

    // Evita que un clic en el canvas robe el foco al <textarea> oculto de las apps.
    this.app.canvas.addEventListener('mousedown', (e) => e.preventDefault());
    this.app.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    const stage = this.app.stage;
    this.wallpaper = new Wallpaper();
    this.wallpaper.eventMode = 'static';
    this.wallpaper.on('pointerdown', () => this.wm.focus(null));

    this.dock = new Dock(this);
    this.status = new StatusBar(this);

    this.catcher.eventMode = 'static';
    this.catcher.on('pointerdown', () => this.closePopup());
    this.overlay.addChild(this.catcher);
    this.overlay.visible = false;

    stage.addChild(this.wallpaper, this.wm.layer, this.dock, this.status, this.overlay);

    this.dock.setApps(apps.all());
    this.app.renderer.on('resize', () => this.layout());
    this.layout();

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.popup) this.closePopup();
    });
  }

  /** Lanza una app nueva (o enfoca la existente si es de instancia única). */
  launch(appId: string, args?: Record<string, unknown>) {
    const def = apps.get(appId);
    if (!def) return;
    this.closePopup();
    const existing = this.wm.windowsOf(appId);
    if (def.single && existing.length) return this.wm.focus(existing[existing.length - 1]);
    this.dock.bounce(appId);
    return this.wm.open(def, args);
  }

  openPopup(view: Container, x: number, y: number) {
    this.closePopup();
    this.popup = view;
    this.overlay.visible = true;
    this.overlay.addChild(view);
    view.position.set(Math.round(x), Math.round(y) - 6);
    view.alpha = 0;
    void tween(view, { alpha: 1, y: Math.round(y) }, 140, ease.outCubic);
  }

  closePopup() {
    if (!this.popup) return;
    this.popup.destroy({ children: true });
    this.popup = null;
    this.overlay.visible = false;
  }

  private layout() {
    const { width: w, height: h } = this;
    this.wallpaper.resize(w, h);
    this.status.resize(w);
    this.dock.resize(w, h);
    this.catcher.clear().rect(0, 0, w, h).fill({ color: 0x000000, alpha: 0.0001 });
    this.wm.onScreenResize();
  }
}
