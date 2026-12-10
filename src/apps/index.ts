import { apps } from '../core/apps';
import { icons } from '../ui/icons';
import { TextEditor } from './editor/TextEditor';
import { Placeholder } from './placeholder/Placeholder';

/** Registro de las aplicaciones del sistema (orden = orden en el dock). */
export function registerApps() {
  apps.register({
    id: 'files',
    name: 'Archivos',
    icon: icons.files,
    width: 760,
    height: 480,
    single: true,
    create: () => new Placeholder(icons.files(), 'Gestor de archivos', 'Próximamente: navegará el sistema de archivos virtual de huevOS.'),
  });
  apps.register({
    id: 'editor',
    name: 'Editor de textos',
    icon: icons.editor,
    width: 720,
    height: 500,
    create: () => new TextEditor(),
  });
  apps.register({
    id: 'browser',
    name: 'Navegador',
    icon: icons.browser,
    width: 900,
    height: 600,
    single: true,
    create: () => new Placeholder(icons.browser(), 'Mini navegador', 'Próximamente.'),
  });
}
