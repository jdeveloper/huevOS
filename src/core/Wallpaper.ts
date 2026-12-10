import { Container, Sprite, Texture, Ticker } from 'pixi.js';
import { icons } from '../ui/icons';

interface Mote {
  sprite: Sprite;
  vx: number;
  vy: number;
  phase: number;
  speed: number;
  base: number;
}

/**
 * Fondo de escritorio: degradado pintado en Canvas2D + motas de luz animadas en GPU
 * (guiño a los fondos animados de Enlightenment).
 */
export class Wallpaper extends Container {
  private bg = new Sprite();
  private motes: Mote[] = [];
  private w = 0;
  private h = 0;
  private time = 0;

  constructor() {
    super();
    this.addChild(this.bg);
    const glow = icons.glow();
    for (let i = 0; i < 46; i++) {
      const s = new Sprite(glow);
      s.anchor.set(0.5);
      s.blendMode = 'add';
      const size = 4 + Math.random() * Math.random() * 26;
      s.width = s.height = size;
      s.tint = Math.random() < 0.22 ? 0xffc46b : 0x7fbcff;
      this.addChild(s);
      this.motes.push({
        sprite: s,
        vx: (Math.random() - 0.5) * 0.12,
        vy: -(0.05 + Math.random() * 0.22),
        phase: Math.random() * Math.PI * 2,
        speed: 0.4 + Math.random() * 1.2,
        base: 0.15 + Math.random() * 0.5,
      });
    }
    Ticker.shared.add(this.tick, this);
  }

  resize(w: number, h: number) {
    const first = this.w === 0;
    this.w = w;
    this.h = h;
    this.paint();
    if (first) for (const m of this.motes) m.sprite.position.set(Math.random() * w, Math.random() * h);
  }

  private paint() {
    const { w, h } = this;
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(w));
    canvas.height = Math.max(1, Math.round(h));
    const ctx = canvas.getContext('2d')!;

    const base = ctx.createLinearGradient(0, 0, 0, h);
    base.addColorStop(0, '#0c1422');
    base.addColorStop(0.55, '#070b13');
    base.addColorStop(1, '#040509');
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);

    const glow = (x: number, y: number, r: number, color: string) => {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    };
    const d = Math.max(w, h);
    glow(w * 0.28, h * 0.32, d * 0.55, 'rgba(46,108,200,0.32)');
    glow(w * 0.78, h * 0.82, d * 0.45, 'rgba(255,150,30,0.13)');
    glow(w * 0.62, h * 0.18, d * 0.3, 'rgba(90,160,255,0.10)');

    // líneas orbitales muy sutiles
    ctx.strokeStyle = 'rgba(140,190,255,0.05)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.ellipse(w * 0.5, h * 1.05, d * (0.35 + i * 0.09), d * (0.18 + i * 0.05), -0.08, 0, Math.PI * 2);
      ctx.stroke();
    }

    // viñeteado
    const v = ctx.createRadialGradient(w / 2, h / 2, d * 0.3, w / 2, h / 2, d * 0.75);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(1, 'rgba(0,0,0,0.55)');
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, w, h);

    const old = this.bg.texture;
    this.bg.texture = Texture.from(canvas);
    if (old !== Texture.EMPTY) old.destroy(true);
  }

  private tick(t: Ticker) {
    this.time += t.deltaMS / 1000;
    for (const m of this.motes) {
      const s = m.sprite;
      s.x += m.vx * t.deltaTime + Math.sin(this.time * 0.5 + m.phase) * 0.08;
      s.y += m.vy * t.deltaTime;
      s.alpha = m.base * (0.55 + 0.45 * Math.sin(this.time * m.speed + m.phase));
      if (s.y < -20) {
        s.y = this.h + 20;
        s.x = Math.random() * this.w;
      }
      if (s.x < -20) s.x = this.w + 20;
      else if (s.x > this.w + 20) s.x = -20;
    }
  }
}
