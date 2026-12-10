import { CanvasSource, Texture } from 'pixi.js';

/**
 * Iconos generados con Canvas2D (degradados reales) y subidos como texturas WebGL.
 * Se dibujan a 128px con mipmaps para que la magnificación del dock se vea nítida.
 */
const SIZE = 128;
const cache = new Map<string, Texture>();

type Draw = (ctx: CanvasRenderingContext2D, s: number) => void;

function make(key: string, draw: Draw, size = SIZE): Texture {
  const hit = cache.get(key);
  if (hit) return hit;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  draw(ctx, size);
  const tex = new Texture({ source: new CanvasSource({ resource: canvas, autoGenerateMipmaps: true }) });
  cache.set(key, tex);
  return tex;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/** Baldosa base: degradado vertical, brillo superior y filo claro (look "glossy" E17). */
function tile(ctx: CanvasRenderingContext2D, s: number, top: string, bottom: string) {
  const m = s * 0.06;
  const r = s * 0.24;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = s * 0.06;
  ctx.shadowOffsetY = s * 0.02;
  const g = ctx.createLinearGradient(0, m, 0, s - m);
  g.addColorStop(0, top);
  g.addColorStop(1, bottom);
  roundRect(ctx, m, m, s - 2 * m, s - 2 * m, r);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.restore();

  // brillo
  ctx.save();
  roundRect(ctx, m, m, s - 2 * m, s - 2 * m, r);
  ctx.clip();
  const gl = ctx.createLinearGradient(0, m, 0, s * 0.55);
  gl.addColorStop(0, 'rgba(255,255,255,0.28)');
  gl.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gl;
  ctx.fillRect(0, 0, s, s * 0.55);
  ctx.restore();

  roundRect(ctx, m + 0.5, m + 0.5, s - 2 * m - 1, s - 2 * m - 1, r);
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = s * 0.012;
  ctx.stroke();
}

export function eggPath(ctx: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number) {
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry * 1.18, 0, Math.PI, Math.PI * 2);
  ctx.ellipse(cx, cy, rx, ry * 0.9, 0, 0, Math.PI);
  ctx.closePath();
}

export const icons = {
  egg: () =>
    make('egg', (ctx, s) => {
      ctx.shadowColor = 'rgba(255,176,46,0.6)';
      ctx.shadowBlur = s * 0.08;
      eggPath(ctx, s / 2, s * 0.56, s * 0.3, s * 0.36);
      const g = ctx.createLinearGradient(0, s * 0.1, 0, s * 0.9);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(1, '#d9d2c4');
      ctx.fillStyle = g;
      ctx.fill();
      ctx.shadowBlur = 0;
      const y = ctx.createRadialGradient(s * 0.47, s * 0.6, s * 0.02, s / 2, s * 0.63, s * 0.15);
      y.addColorStop(0, '#ffd36b');
      y.addColorStop(1, '#ff9d00');
      ctx.beginPath();
      ctx.arc(s / 2, s * 0.63, s * 0.15, 0, Math.PI * 2);
      ctx.fillStyle = y;
      ctx.fill();
    }),

  files: () =>
    make('files', (ctx, s) => {
      tile(ctx, s, '#4c86f0', '#1d3f94');
      ctx.fillStyle = '#ffd77a';
      roundRect(ctx, s * 0.22, s * 0.3, s * 0.24, s * 0.12, s * 0.03);
      ctx.fill();
      const g = ctx.createLinearGradient(0, s * 0.34, 0, s * 0.76);
      g.addColorStop(0, '#ffe39b');
      g.addColorStop(1, '#f0a92a');
      ctx.fillStyle = g;
      roundRect(ctx, s * 0.22, s * 0.36, s * 0.56, s * 0.38, s * 0.05);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fillRect(s * 0.26, s * 0.4, s * 0.48, s * 0.02);
    }),

  editor: () =>
    make('editor', (ctx, s) => {
      tile(ctx, s, '#4a5263', '#1b1f27');
      ctx.fillStyle = '#f4f1ea';
      ctx.beginPath();
      ctx.moveTo(s * 0.3, s * 0.22);
      ctx.lineTo(s * 0.6, s * 0.22);
      ctx.lineTo(s * 0.72, s * 0.34);
      ctx.lineTo(s * 0.72, s * 0.78);
      ctx.lineTo(s * 0.3, s * 0.78);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#c9c3b6';
      ctx.beginPath();
      ctx.moveTo(s * 0.6, s * 0.22);
      ctx.lineTo(s * 0.6, s * 0.34);
      ctx.lineTo(s * 0.72, s * 0.34);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#6b7385';
      for (let i = 0; i < 5; i++) {
        const w = [0.3, 0.26, 0.3, 0.18, 0.24][i];
        ctx.fillRect(s * 0.36, s * (0.42 + i * 0.07), s * w, s * 0.025);
      }
      // cursor de texto en yema
      ctx.fillStyle = '#ffb02e';
      ctx.fillRect(s * 0.56, s * 0.62, s * 0.03, s * 0.09);
    }),

  browser: () =>
    make('browser', (ctx, s) => {
      tile(ctx, s, '#2fc2b0', '#0f5f6a');
      const cx = s / 2;
      const cy = s / 2;
      const r = s * 0.26;
      ctx.strokeStyle = '#eafffb';
      ctx.lineWidth = s * 0.03;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(cx, cy, r * 0.45, r, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - r, cy);
      ctx.lineTo(cx + r, cy);
      ctx.moveTo(cx - r * 0.86, cy - r * 0.5);
      ctx.lineTo(cx + r * 0.86, cy - r * 0.5);
      ctx.moveTo(cx - r * 0.86, cy + r * 0.5);
      ctx.lineTo(cx + r * 0.86, cy + r * 0.5);
      ctx.stroke();
    }),

  /** Punto difuso para partículas y brillos (blend "add"). */
  glow: () =>
    make(
      'glow',
      (ctx, s) => {
        const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
        g.addColorStop(0, 'rgba(255,255,255,1)');
        g.addColorStop(0.25, 'rgba(255,255,255,0.45)');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, s, s);
      },
      64,
    ),
};
