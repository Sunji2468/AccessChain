export function Logo({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <path d="M16 2.5c-5.8 0-10 4.2-10 9.6 0 6.6 7.4 13.6 9.2 15.2a1.2 1.2 0 001.6 0C18.6 25.7 26 18.7 26 12.1c0-5.4-4.2-9.6-10-9.6z" fill="currentColor" />
      <circle cx="16" cy="12" r="5.2" fill="var(--c-bg)" />
      <path d="M12.6 12h6.8" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeDasharray="0.1 3.6" />
      <circle cx="16" cy="12" r="1.7" fill="currentColor" />
    </svg>
  );
}
