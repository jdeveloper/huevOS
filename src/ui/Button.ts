import { Container, Graphics, Text } from 'pixi.js';
import { theme } from '../theme';

export interface ButtonOptions {
  height?: number;
  padX?: number;
  fontSize?: number;
}

/** Botón de texto plano con estado hover, usado en barras de herramientas. */
export class Button extends Container {
  readonly bg = new Graphics();
  readonly caption: Text;
  private hover = false;
  private pressed = false;
  private h: number;
  private padX: number;

  constructor(text: string, onClick: () => void, opts: ButtonOptions = {}) {
    super();
    this.h = opts.height ?? 24;
    this.padX = opts.padX ?? 10;
    this.caption = new Text({
      text,
      style: { fontFamily: theme.font, fontSize: opts.fontSize ?? 12, fill: theme.text },
    });
    this.caption.position.set(this.padX, Math.round((this.h - this.caption.height) / 2));
    this.addChild(this.bg, this.caption);
    this.eventMode = 'static';
    this.cursor = 'pointer';
    this.on('pointerover', () => ((this.hover = true), this.draw()));
    this.on('pointerout', () => ((this.hover = this.pressed = false), this.draw()));
    this.on('pointerdown', () => ((this.pressed = true), this.draw()));
    this.on('pointerup', () => ((this.pressed = false), this.draw()));
    this.on('pointertap', onClick);
    this.draw();
  }

  get w() {
    return Math.ceil(this.caption.width + this.padX * 2);
  }

  setText(text: string) {
    this.caption.text = text;
    this.draw();
  }

  private draw() {
    const g = this.bg.clear();
    g.roundRect(0, 0, this.w, this.h, 5);
    if (this.pressed) g.fill({ color: theme.accent, alpha: 0.28 });
    else if (this.hover) g.fill({ color: 0xffffff, alpha: 0.08 });
    else g.fill({ color: 0xffffff, alpha: 0.0001 });
    if (this.hover) g.roundRect(0.5, 0.5, this.w - 1, this.h - 1, 5).stroke({ color: theme.accent, alpha: 0.45, width: 1 });
  }
}
