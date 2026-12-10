import { Container, Graphics, Text } from 'pixi.js';
import { theme } from '../theme';
import type { StatusWidget, WidgetDefinition } from './types';

/** Estado de la conexión (navigator.onLine). */
class NetWidget implements StatusWidget {
  readonly view = new Container();
  private dot = new Graphics();
  private label = new Text({ text: '', style: { fontFamily: theme.font, fontSize: 12, fill: theme.textDim } });
  private online = navigator.onLine;
  private sync = () => this.set(navigator.onLine);

  constructor() {
    this.view.addChild(this.dot, this.label);
    window.addEventListener('online', this.sync);
    window.addEventListener('offline', this.sync);
    this.set(this.online, true);
  }

  private set(on: boolean, force = false) {
    if (on === this.online && !force) return;
    this.online = on;
    const cy = theme.statusH / 2;
    const col = on ? 0x4ade80 : theme.danger;
    this.dot.clear().circle(4, cy, 6).fill({ color: col, alpha: 0.18 }).circle(4, cy, 3).fill(col);
    this.label.text = on ? 'En línea' : 'Sin red';
    this.label.position.set(14, Math.round((theme.statusH - this.label.height) / 2));
  }

  width() {
    return 14 + this.label.width;
  }

  destroy() {
    window.removeEventListener('online', this.sync);
    window.removeEventListener('offline', this.sync);
  }
}

export const netWidget: WidgetDefinition = { id: 'net', name: 'Estado de red', create: () => new NetWidget() };
