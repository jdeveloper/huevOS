import { fpsWidget } from './FpsWidget';
import { netWidget } from './NetWidget';
import type { WidgetDefinition } from './types';

/** Catálogo de widgets disponibles en el toolbox. */
export const widgetCatalog: WidgetDefinition[] = [netWidget, fpsWidget];
