export function Logo({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <circle cx="6" cy="16" r="4" fill="none" stroke="currentColor" strokeWidth="3" />
      <circle cx="26" cy="16" r="4" fill="currentColor" />
      <path d="M10 16h12" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeDasharray="1 5.2" />
      <path d="M10.5 16h4.5M17 16h4.5" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}
