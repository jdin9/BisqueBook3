/** A glazed bowl: the BisqueBook mark. */
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <rect width="64" height="64" rx="14" fill="#b4532a" />
      <path d="M12 26h40c0 12-9 22-20 22S12 38 12 26z" fill="#faf6f0" />
      <path d="M12 26h40c-.4 4-1.6 7.6-3.4 10.6C44 33 38 31 32 31s-12 2-16.6 5.6C13.6 33.6 12.4 30 12 26z" fill="#3f7d8c" />
      <rect x="24" y="48" width="16" height="4" rx="2" fill="#faf6f0" />
    </svg>
  );
}
