import { Container, Graphics, Text } from 'pixi.js';
import { theme } from '../theme';

const CELL = 30;

/** Calendario mensual que se despliega desde el reloj. */
export class Calendar extends Container {
  readonly w = CELL * 7 + 24;
  readonly h: number;

  constructor(date = new Date()) {
    super();
    this.eventMode = 'static';
    const bg = new Graphics();
    this.addChild(bg);

    const y = date.getFullYear();
    const m = date.getMonth();
    const title = new Text({
      text: new Intl.DateTimeFormat('es-ES', { month: 'long', year: 'numeric' }).format(date),
      style: { fontFamily: theme.font, fontSize: 14, fontWeight: '600', fill: theme.text },
    });
    title.text = title.text.charAt(0).toUpperCase() + title.text.slice(1);
    title.position.set(14, 12);
    this.addChild(title);

    const days = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
    days.forEach((d, i) => {
      const t = new Text({ text: d, style: { fontFamily: theme.font, fontSize: 11, fontWeight: '700', fill: theme.textDim } });
      t.anchor.set(0.5, 0);
      t.position.set(12 + i * CELL + CELL / 2, 42);
      this.addChild(t);
    });

    const first = (new Date(y, m, 1).getDay() + 6) % 7; // lunes = 0
    const count = new Date(y, m + 1, 0).getDate();
    const today = date.getDate();
    const marks = new Graphics();
    this.addChild(marks);
    for (let d = 1; d <= count; d++) {
      const idx = first + d - 1;
      const cx = 12 + (idx % 7) * CELL + CELL / 2;
      const cy = 62 + Math.floor(idx / 7) * CELL + CELL / 2;
      const isToday = d === today;
      if (isToday) marks.circle(cx, cy, 12).fill({ color: theme.accent, alpha: 0.9 });
      const t = new Text({
        text: String(d),
        style: { fontFamily: theme.font, fontSize: 12, fontWeight: isToday ? '700' : '400', fill: isToday ? 0xffffff : idx % 7 >= 5 ? theme.textDim : theme.text },
      });
      t.anchor.set(0.5);
      t.position.set(cx, cy);
      this.addChild(t);
    }
    const rows = Math.ceil((first + count) / 7);
    this.h = 62 + rows * CELL + 12;

    bg.roundRect(-1, 3, this.w + 2, this.h + 2, 10).fill({ color: 0x000000, alpha: 0.35 });
    bg.roundRect(0, 0, this.w, this.h, 9).fill({ color: 0x15181e, alpha: 0.96 });
    bg.roundRect(0.5, 0.5, this.w - 1, this.h - 1, 9).stroke({ color: 0xffffff, alpha: 0.1, width: 1 });
    bg.rect(12, 1, this.w - 24, 1).fill({ color: theme.accent, alpha: 0.4 });
  }
}
