/**
 * Arrastre con listeners nativos en window: sigue funcionando aunque el puntero
 * salga del objeto o del canvas. Las coordenadas de cliente coinciden con las del
 * stage porque el canvas ocupa toda la ventana en (0,0).
 */
export function startDrag(
  e: { clientX: number; clientY: number },
  onMove: (dx: number, dy: number, ev: PointerEvent) => void,
  onEnd?: () => void,
  cursor?: string,
) {
  const sx = e.clientX;
  const sy = e.clientY;
  const prevCursor = document.body.style.cursor;
  if (cursor) document.body.style.cursor = cursor;
  const move = (ev: PointerEvent) => onMove(ev.clientX - sx, ev.clientY - sy, ev);
  const up = () => {
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', up);
    window.removeEventListener('pointercancel', up);
    document.body.style.cursor = prevCursor;
    onEnd?.();
  };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', up);
}
