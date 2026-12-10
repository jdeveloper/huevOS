/** Paleta y medidas globales: oscuro, metálico y con brillos azules, al estilo Enlightenment. */
export const theme = {
  font: 'Inter, "Segoe UI", Ubuntu, "Helvetica Neue", system-ui, sans-serif',
  mono: '"JetBrains Mono", "Fira Code", "DejaVu Sans Mono", Menlo, Consolas, monospace',

  bg: 0x05070b,
  panel: 0x16191f,
  panelHi: 0x20242c,
  panelLo: 0x101318,
  border: 0x2c313b,
  text: 0xe6e9ef,
  textDim: 0x8b94a5,
  accent: 0x4fa8ff, // glow azul E17
  yolk: 0xffb02e, // la yema de huevOS
  danger: 0xff5c5c,
  selection: 0x2a5d9a,

  statusH: 28,
  dock: { base: 48, maxScale: 1.6, gap: 10, pad: 11, margin: 8, range: 130 },
  window: { titleH: 30, radius: 9, minW: 260, minH: 160 },
} as const;

/** Espacio que el dock reserva abajo (ventanas maximizadas no lo tapan). */
export const dockReserve = theme.dock.base + theme.dock.pad * 2 + theme.dock.margin;
