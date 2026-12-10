import type { Container } from 'pixi.js';
import type { Desktop } from '../core/Desktop';

/** Un widget vive en la barra de estado, a la izquierda del reloj. */
export interface StatusWidget {
  readonly view: Container;
  /** Ancho actual en px (la barra recoloca cada frame). */
  width(): number;
  update?(dtMs: number): void;
  /** Clic sobre el widget; `x` es el borde izquierdo global del widget. */
  onClick?(x: number): void;
  destroy?(): void;
}

export interface WidgetDefinition {
  id: string;
  name: string;
  create(desktop: Desktop): StatusWidget;
}
