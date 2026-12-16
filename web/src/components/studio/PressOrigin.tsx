'use client';

import { useEffect } from 'react';

/**
 * Tiles grow from where they were pressed: one listener records the pointer's
 * position inside the tile as --mx/--my, and the CSS scales from that point.
 */
export function PressOrigin() {
  useEffect(() => {
    const set = (e: PointerEvent) => {
      const tile = (e.target as Element | null)?.closest?.<HTMLElement>('.st-tile');
      if (!tile || tile.dataset.move) return;
      const r = tile.getBoundingClientRect();
      tile.style.setProperty('--mx', `${(((e.clientX - r.left) / r.width) * 100).toFixed(1)}%`);
      tile.style.setProperty('--my', `${(((e.clientY - r.top) / r.height) * 100).toFixed(1)}%`);
    };
    document.addEventListener('pointerover', set);
    document.addEventListener('pointerdown', set);
    return () => {
      document.removeEventListener('pointerover', set);
      document.removeEventListener('pointerdown', set);
    };
  }, []);
  return null;
}
