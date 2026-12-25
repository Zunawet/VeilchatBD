import { useId } from 'react';

/**
 * Document-unique id for SVG <defs>. Screens stay mounted under each other in the stack, and on web
 * `url(#id)` resolves to the FIRST element with that id — a gradient inside a hidden screen paints nothing.
 */
export function useSvgId(prefix: string): string {
  return `${prefix}-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
}
