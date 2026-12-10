import { Container, Graphics, Text } from 'pixi.js';
import { theme } from '../theme';
import type { StatusWidget, WidgetDefinition } from './types';

const SAMPLES = 32;

/** Medidor de FPS con mini gráfica: útil para vigilar el render WebGL. */
class FpsWidget implements StatusWidget {
  readonly view = new Container();
  private graph = new Graphics();
  private label = new Text({ text: '60', style: { fontFamily: theme.mono, fontSize: 11, fill: theme.textDim } });
  private history: number[] = new Array(SAMPLES).fill(60);
  private acc = 0;
  private frames = 0;

  constructor() {
    this.view.addChild(this.graph, this.label);
    this.label.position.set(SAMPLES + 6, Math.round((theme.statusH - this.label.height) / 2));
  }

  width() {
    return SAMPLES + 6 + 34;
  }

  update(dt: number) {
    this.acc += dt;
    this.frames++;
    if (this.acc < 250) return;
    const fps = (this.frames * 1000) / this.acc;
    this.acc = this.frames = 0;
    this.history.push(fps);
    this.history.shift();
    this.label.text = `${Math.round(fps)} fps`;
    const g = this.graph.clear();
    const h = 14;
    const y0 = (theme.statusH - h) / 2;
    g.rect(0, y0, SAMPLES, h).fill({ color: 0xffffff, alpha: 0.04 });
    this.history.forEach((v, i) => {
      const bh = Math.max(1, Math.min(1, v / 60) * h);
      g.rect(i, y0 + h - bh, 1, bh).fill({ color: v < 40 ? theme.yolk : theme.accent, alpha: 0.85 });
    });
  }
}

export const fpsWidget: WidgetDefinition = { id: 'fps', name: 'Monitor FPS', create: () => new FpsWidget() };
