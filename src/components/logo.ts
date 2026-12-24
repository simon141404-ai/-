/**
 * Square "প" badge that sits left of the wordmark in the header and footer.
 * Kept as plain Tailwind classes so both places share one definition.
 */
export function renderBrandBadge(size: 'sm' | 'lg' = 'sm'): string {
  const scale = size === 'lg' ? 'text-[22px] px-3 py-1.5' : 'text-[17px] px-2.5 py-1';
  return `<span class="porishor-brand-badge inline-flex items-center justify-center rounded-md bg-emerald-800 ${scale} font-bold leading-none text-white">প</span>`;
}

/**
 * Inline Porishor mark: horizon arc, open book page, sound bars.
 * Strokes use currentColor and var(--accent) so one file works in light and dark themes.
 */
export function renderBrandMark(className = ''): string {
  return `<svg class="porishor-mark ${className}" viewBox="0 0 120 120" fill="none" aria-hidden="true" focusable="false">
    <path d="M28 52C28 34.3269 42.3269 20 60 20C77.6731 20 92 34.3269 92 52" stroke="currentColor" stroke-width="4.5" stroke-linecap="round" />
    <path d="M38 52C38 39.8497 47.8497 30 60 30C72.1503 30 82 39.8497 82 52" stroke="var(--accent)" stroke-width="3.5" stroke-linecap="round" />
    <path d="M24 54C35 50 48 53 60 61V94C48 86 35 83 24 87V54Z" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="4.5" stroke-linejoin="round" />
    <path d="M32 66C39 64 46 66 53 70" stroke="var(--accent)" stroke-width="3.5" stroke-linecap="round" />
    <path d="M32 76C39 74 46 76 53 80" stroke="currentColor" stroke-width="3" stroke-linecap="round" />
    <path d="M70 62V86" stroke="currentColor" stroke-width="4.5" stroke-linecap="round" />
    <path d="M80 54V94" stroke="var(--accent)" stroke-width="4.5" stroke-linecap="round" />
    <path d="M90 60V88" stroke="currentColor" stroke-width="4.5" stroke-linecap="round" />
    <path d="M99 68V80" stroke="currentColor" stroke-width="4" stroke-linecap="round" />
  </svg>`;
}
