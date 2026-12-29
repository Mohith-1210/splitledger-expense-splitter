interface SplitLedgerLogoProps {
  className?: string;
}

/**
 * Custom monochrome brand mark: two offset geometric bars symbolizing a balanced split ledger.
 * Pure solid vector fills on a 24x24 optical grid for razor-sharp rendering down to 16px.
 */
export function SplitLedgerLogo({ className = 'w-5 h-5' }: SplitLedgerLogoProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect x="2" y="5.5" width="13.5" height="4.25" rx="1.25" fill="#FAFAFA" />
      <rect x="8.5" y="14.25" width="13.5" height="4.25" rx="1.25" fill="#FAFAFA" />
    </svg>
  );
}
