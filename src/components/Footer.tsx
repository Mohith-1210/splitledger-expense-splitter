import { SplitLedgerLogo } from './SplitLedgerLogo';

export function Footer() {
  return (
    <footer className="relative z-10 border-t border-[#27272A] bg-[#09090B]/95 backdrop-blur-[2px]">
      <div className="mx-auto flex max-w-[1160px] flex-col sm:flex-row items-center justify-between gap-4 px-5 sm:px-6 py-6">
        <div className="flex items-center gap-2.5">
          <SplitLedgerLogo className="h-4 w-4 shrink-0" />
          <span className="text-sm font-medium tracking-[-0.02em] text-[#FAFAFA]">
            SplitLedger
          </span>
          <span className="hidden sm:inline text-sm text-[#71717A]">
            Fair splits. Zero friction.
          </span>
        </div>

        <span className="text-xs font-normal text-[#71717A]">
          © 2026 SplitLedger
        </span>
      </div>
    </footer>
  );
}
