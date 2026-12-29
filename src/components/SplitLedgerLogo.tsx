interface SplitLedgerLogoProps {
  className?: string;
}

/**
 * Custom two-bar split ledger brand mark styled in the warm editorial olive & coral palette.
 */
export function SplitLedgerLogo({ className = 'w-5 h-5' }: SplitLedgerLogoProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect x="2" y="5.5" width="13.5" height="4.25" rx="1.25" fill="#2C3426" />
      <rect x="8.5" y="14.25" width="13.5" height="4.25" rx="1.25" fill="#FE8A70" />
    </svg>
  );
}
