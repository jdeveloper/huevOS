import { Container, Graphics, Text } from 'pixi.js';
import { theme } from '../theme';

export type MenuItem =
  | { label: string; action: () => void; checked?: boolean; hint?: string }
  | { header: string }
  | { separator: true };

const ROW_H = 26;

/** Menú desplegable genérico (lo usa el toolbox; servirá para menús contextuales). */
export class Menu extends Container {
  readonly w: number;
  readonly h: number;

  constructor(items: MenuItem[], onPick: () => void, width = 230) {
    super();
    this.w = width;
    const bg = new Graphics();
    this.addChild(bg);
    this.eventMode = 'static';

    let y = 6;
    for (const item of items) {
      if ('separator' in item) {
        const sep = new Graphics().rect(10, y + 4, width - 20, 1).fill({ color: 0xffffff, alpha: 0.08 });
        this.addChild(sep);
        y += 9;
        continue;
      }
      if ('header' in item) {
        const t = new Text({
          text: item.header.toUpperCase(),
          style: { fontFamily: theme.font, fontSize: 10, fontWeight: '700', fill: theme.textDim, letterSpacing: 1 },
        });
        t.position.set(12, y + 7);
        this.addChild(t);
        y += 24;
        continue;
      }
      const row = new Container();
      row.position.set(0, y);
      row.eventMode = 'static';
      row.cursor = 'pointer';
      const hl = new Graphics().roundRect(5, 0, width - 10, ROW_H, 5).fill({ color: theme.accent, alpha: 0.85 });
      hl.visible = false;
      const label = new Text({ text: item.label, style: { fontFamily: theme.font, fontSize: 13, fill: theme.text } });
      label.position.set(28, Math.round((ROW_H - label.height) / 2));
      row.addChild(hl, label);
      if (item.checked !== undefined) {
        const check = new Graphics();
        if (item.checked) check.moveTo(11, 13).lineTo(14, 16).lineTo(19, 9).stroke({ color: theme.yolk, width: 2 });
        else check.circle(15, 13, 3).stroke({ color: theme.textDim, width: 1 });
        row.addChild(check);
      }
      if (item.hint) {
        const hint = new Text({ text: item.hint, style: { fontFamily: theme.font, fontSize: 11, fill: theme.textDim } });
        hint.position.set(width - 12 - hint.width, Math.round((ROW_H - hint.height) / 2));
        row.addChild(hint);
      }
      row.on('pointerover', () => (hl.visible = true));
      row.on('pointerout', () => (hl.visible = false));
      row.on('pointertap', () => {
        onPick();
        item.action();
      });
      this.addChild(row);
      y += ROW_H;
    }
    this.h = y + 6;

    bg.roundRect(-1, 3, width + 2, this.h + 2, 10).fill({ color: 0x000000, alpha: 0.35 });
    bg.roundRect(0, 0, width, this.h, 9).fill({ color: 0x15181e, alpha: 0.96 });
    bg.roundRect(0.5, 0.5, width - 1, this.h - 1, 9).stroke({ color: 0xffffff, alpha: 0.1, width: 1 });
    bg.rect(12, 1, width - 24, 1).fill({ color: theme.accent, alpha: 0.4 });
  }
}
