import type { Texture } from 'pixi.js';
import type { AppWindow } from './AppWindow';
import type { Desktop } from './Desktop';

export interface AppContext {
  win: AppWindow;
  desktop: Desktop;
  /** Argumentos de lanzamiento (p. ej. { path } para abrir un archivo). */
  args?: Record<string, unknown>;
}

/** Instancia viva de una aplicación dentro de una ventana. */
export interface AppInstance {
  /** Monta su UI en `ctx.win.content`. */
  mount(ctx: AppContext): void;
  /** Tamaño útil del área de contenido. */
  resize(w: number, h: number): void;
  focus?(): void;
  blur?(): void;
  /** Devuelve false para cancelar el cierre. */
  beforeClose?(): boolean;
  destroy?(): void;
}

export interface AppDefinition {
  id: string;
  name: string;
  icon: () => Texture;
  width: number;
  height: number;
  /** Si es true, al lanzarla de nuevo se enfoca la ventana existente. */
  single?: boolean;
  create(): AppInstance;
}

const registry = new Map<string, AppDefinition>();

export const apps = {
  register(def: AppDefinition) {
    registry.set(def.id, def);
  },
  get: (id: string) => registry.get(id),
  all: () => [...registry.values()],
};
