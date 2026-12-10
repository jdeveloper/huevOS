# huevOS 🥚

Escritorio web minimalista inspirado en **Enlightenment** y en la idea de eyeOS, renderizado
íntegramente sobre **WebGL con PixiJS 8**. Ventanas, dock, barra de estado y aplicaciones se
dibujan en un único `<canvas>`, sin DOM para la interfaz.

Incluye un dock con magnificación, una barra de estado con toolbox, reloj y widgets, un gestor de
ventanas (arrastrar, redimensionar, maximizar, minimizar al dock) y un editor de textos. El gestor
de archivos y el mini navegador están en camino.

## Requisitos

- Node.js 20 o superior
- Un navegador con WebGL

## Instalación

```bash
git clone git@github.com:jdeveloper/huevOS.git
cd huevOS
npm install
```

## Uso

```bash
npm run dev       # servidor de desarrollo en http://localhost:5173
npm run build     # comprobación de tipos + build de producción en dist/
npm run preview   # sirve el build de producción
```

Los archivos y preferencias se guardan en el `localStorage` del navegador.

## Estructura

```
src/
  core/      escritorio, gestor de ventanas, ventanas, registro de apps, sistema de archivos virtual
  ui/        dock, barra de estado, menús, calendario, iconos
  widgets/   widgets de la barra de estado (red, FPS)
  apps/      editor de textos y apps provisionales
```

## Extender

- **Nueva app:** implementa `AppInstance` (`src/core/apps.ts`), dibuja en `ctx.win.content` y
  regístrala en `src/apps/index.ts`. El orden de registro es el orden del dock.
- **Nuevo widget:** implementa `StatusWidget` (`src/widgets/types.ts`) y añádelo a
  `src/widgets/index.ts`.
