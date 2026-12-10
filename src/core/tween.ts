import { Ticker } from 'pixi.js';

export type Easing = (t: number) => number;

export const ease = {
  linear: (t: number) => t,
  outCubic: (t: number) => 1 - Math.pow(1 - t, 3),
  inCubic: (t: number) => t * t * t,
  inOutCubic: (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  outBack: (t: number) => {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  },
};

type Numeric = Record<string, number>;
const running = new WeakMap<object, () => void>();

/**
 * Interpola propiedades numéricas de `target` hacia `to`.
 * Un nuevo tween sobre el mismo objeto cancela el anterior (la promesa anterior se resuelve).
 */
export function tween(
  target: object,
  to: Numeric,
  ms: number,
  easing: Easing = ease.outCubic,
  onUpdate?: () => void,
): Promise<void> {
  running.get(target)?.();
  const obj = target as Numeric;
  const from: Numeric = {};
  for (const k in to) from[k] = obj[k];

  return new Promise((resolve) => {
    let elapsed = 0;
    const stop = () => {
      Ticker.shared.remove(tick);
      if (running.get(target) === stop) running.delete(target);
      resolve();
    };
    const tick = (t: Ticker) => {
      // el objeto pudo destruirse a mitad de animación (p. ej. un popup que se cierra)
      if ((target as { destroyed?: boolean }).destroyed) return stop();
      elapsed += t.deltaMS;
      const p = ms <= 0 ? 1 : Math.min(1, elapsed / ms);
      const e = easing(p);
      for (const k in to) obj[k] = from[k] + (to[k] - from[k]) * e;
      onUpdate?.();
      if (p >= 1) stop();
    };
    running.set(target, stop);
    Ticker.shared.add(tick);
  });
}
