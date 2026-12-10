import { Container, Graphics, Sprite, Text, type Texture } from 'pixi.js';
import type { AppContext, AppInstance } from '../../core/apps';
import { theme } from '../../theme';

/** Contenido provisional para apps aún no implementadas (gestor de archivos, navegador). */
export class Placeholder implements AppInstance {
  private root = new Container();
  private bg = new Graphics();
  private icon: Sprite;
  private title: Text;
  private sub: Text;

  constructor(icon: Texture, title: string, subtitle: string) {
    this.icon = new Sprite(icon);
    this.icon.anchor.set(0.5);
    this.icon.width = this.icon.height = 72;
    this.title = new Text({ text: title, style: { fontFamily: theme.font, fontSize: 16, fontWeight: '600', fill: theme.text } });
    this.sub = new Text({ text: subtitle, style: { fontFamily: theme.font, fontSize: 12, fill: theme.textDim, align: 'center' } });
    this.title.anchor.set(0.5, 0);
    this.sub.anchor.set(0.5, 0);
    this.root.addChild(this.bg, this.icon, this.title, this.sub);
  }

  mount({ win }: AppContext) {
    win.content.addChild(this.root);
  }

  resize(w: number, h: number) {
    this.bg.clear().rect(0, 0, w, h).fill(theme.panelLo);
    const cy = h / 2 - 30;
    this.icon.position.set(w / 2, cy);
    this.title.position.set(w / 2, cy + 48);
    this.sub.position.set(w / 2, cy + 74);
  }
}
