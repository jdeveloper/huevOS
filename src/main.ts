import { registerApps } from './apps';
import { Desktop } from './core/Desktop';
import { vfs } from './core/vfs';

registerApps();

const desktop = new Desktop();
await desktop.boot(document.getElementById('desktop')!);

// Primer arranque: abre el archivo de bienvenida en el editor.
if (!localStorage.getItem('huevos:booted')) {
  localStorage.setItem('huevos:booted', '1');
  if (vfs.exists('/home/bienvenida.txt')) desktop.launch('editor', { path: '/home/bienvenida.txt' });
}

// Acceso desde la consola para depurar: window.huevos.launch('editor')
Object.assign(window, { huevos: desktop });
