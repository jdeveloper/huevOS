/**
 * Sistema de archivos virtual mínimo persistido en localStorage.
 * Rutas absolutas tipo "/home/notas.txt". Las carpetas se infieren de las rutas.
 * El futuro gestor de archivos trabajará sobre esta misma API.
 */
export interface VfsFile {
  content: string;
  mtime: number;
}

const KEY = 'huevos:vfs';

const seed: Record<string, VfsFile> = {
  '/home/bienvenida.txt': {
    mtime: Date.now(),
    content: [
      '¡Bienvenido a huevOS! 🥚',
      '',
      'Un escritorio web minimalista inspirado en Enlightenment,',
      'renderizado sobre WebGL con PixiJS.',
      '',
      'Atajos del editor:',
      '  Ctrl+S        guardar',
      '  Ctrl+Z / Y    deshacer / rehacer',
      '  Tab           indentar',
      '  Doble clic    seleccionar palabra',
      '',
      'Arrastra las ventanas por su barra de título, redimensiónalas',
      'desde los bordes y haz doble clic en el título para maximizar.',
      '',
    ].join('\n'),
  },
};

function load(): Record<string, VfsFile> {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    /* almacenamiento corrupto o no disponible: se vuelve a sembrar */
  }
  return structuredClone(seed);
}

let files = load();

function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(files));
  } catch {
    /* cuota excedida o modo privado: se mantiene en memoria */
  }
}

export const vfs = {
  exists: (path: string) => path in files,
  read: (path: string): string | null => files[path]?.content ?? null,
  write(path: string, content: string) {
    files[path] = { content, mtime: Date.now() };
    persist();
  },
  remove(path: string) {
    delete files[path];
    persist();
  },
  /** Lista las entradas directas de una carpeta. */
  list(dir: string): { name: string; path: string; isDir: boolean }[] {
    const prefix = dir.endsWith('/') ? dir : dir + '/';
    const seen = new Map<string, boolean>();
    for (const p of Object.keys(files)) {
      if (!p.startsWith(prefix)) continue;
      const rest = p.slice(prefix.length);
      const [name, ...more] = rest.split('/');
      seen.set(name, more.length > 0 || seen.get(name) === true);
    }
    return [...seen].map(([name, isDir]) => ({ name, path: prefix + name, isDir }));
  },
  /** Primera ruta libre del tipo /home/documento-N.txt */
  freeName(dir: string, base: string, ext: string): string {
    for (let n = 1; ; n++) {
      const p = `${dir}/${base}-${n}.${ext}`;
      if (!(p in files)) return p;
    }
  },
};

export const basename = (path: string) => path.slice(path.lastIndexOf('/') + 1);
