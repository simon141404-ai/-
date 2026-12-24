/**
 * Porishor emblem: a horizon arc rising over an open book.
 * Drawn as solid shapes on an emerald tile so it stays legible at 28px,
 * where the earlier hairline line-art mark disappeared.
 * The splash in index.html and public/porishor-mark.svg carry the same geometry.
 */
export function renderBrandEmblem(size: 'sm' | 'md' | 'lg' = 'sm'): string {
  return `<svg class="porishor-emblem porishor-emblem--${size}" viewBox="0 0 48 48" fill="none" aria-hidden="true" focusable="false">
    <rect width="48" height="48" rx="12" fill="#065f46" />
    <path d="M11.5 22.5a12.5 12.5 0 0 1 25 0" stroke="#ffffff" stroke-width="2.9" stroke-linecap="round" />
    <path d="M17.5 22.5a6.5 6.5 0 0 1 13 0" stroke="#d9f0e4" stroke-width="2.2" stroke-linecap="round" />
    <path d="M9.6 28.8c4.7-1.7 9.7-.4 14.4 2.5v9.5c-4.7-2.9-9.7-4.2-14.4-2.5z" fill="#ffffff" />
    <path d="M38.4 28.8c-4.7-1.7-9.7-.4-14.4 2.5v9.5c4.7-2.9 9.7-4.2 14.4-2.5z" fill="#ffffff" />
  </svg>`;
}
