/**
 * Porishor mark: horizon arc, open book page and sound bars.
 * Same drawing as the loading animation in index.html, with the viewBox
 * tightened to the artwork and the strokes thickened so it still reads at 28px.
 * Ink uses currentColor, accents use var(--accent), so it follows the theme.
 */
const MARK_PATHS: ReadonlyArray<{ d: string; w: number; stroke: string; fill?: number }> = [
  { d: 'M28 52C28 34.3269 42.3269 20 60 20C77.6731 20 92 34.3269 92 52', w: 4.5, stroke: 'currentColor' },
  { d: 'M38 52C38 39.8497 47.8497 30 60 30C72.1503 30 82 39.8497 82 52', w: 3.5, stroke: 'var(--accent)' },
  { d: 'M24 54C35 50 48 53 60 61V94C48 86 35 83 24 87V54Z', w: 4.5, stroke: 'currentColor', fill: 0.08 },
  { d: 'M32 66C39 64 46 66 53 70', w: 3.5, stroke: 'var(--accent)' },
  { d: 'M32 76C39 74 46 76 53 80', w: 3, stroke: 'currentColor' },
  { d: 'M70 62V86', w: 4.5, stroke: 'currentColor' },
  { d: 'M80 54V94', w: 4.5, stroke: 'var(--accent)' },
  { d: 'M90 60V88', w: 4.5, stroke: 'currentColor' },
  { d: 'M99 68V80', w: 4, stroke: 'currentColor' },
];

export function renderBrandMark(size: 'sm' | 'md' | 'lg' = 'sm'): string {
  const weight = 1.25;
  const paths = MARK_PATHS.map(
    (p) =>
      `<path d="${p.d}" stroke="${p.stroke}" stroke-width="${(p.w * weight).toFixed(2)}" stroke-linecap="round" stroke-linejoin="round"${
        p.fill ? ` fill="currentColor" fill-opacity="${p.fill}"` : ''
      } />`,
  ).join('');
  return `<svg class="porishor-brand-mark porishor-brand-mark--${size}" viewBox="20 16 82 82" fill="none" aria-hidden="true" focusable="false">${paths}</svg>`;
}
