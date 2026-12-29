import { ArrowLeftRight, Receipt, Users } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

interface StepItem {
  icon: LucideIcon;
  title: string;
  description: string;
}

const STEPS: StepItem[] = [
  {
    icon: Users,
    title: 'Add Your Group',
    description:
      'Build your roster in seconds with no accounts, sign-ups, or invite links required.',
  },
  {
    icon: Receipt,
    title: 'Log Shared Expenses',
    description:
      'Enter who paid, the exact total, and toggle which participants share each bill.',
  },
  {
    icon: ArrowLeftRight,
    title: 'Settle in Fewer Transfers',
    description:
      'Balances net in real time using greedy debt simplification to minimize payouts.',
  },
];

export function HowItWorks() {
  return (
    <section
      id="how-it-works"
      className="scroll-mt-14 border-t border-[#27272A]"
    >
      <div className="mx-auto max-w-[1160px] px-5 sm:px-6 py-14 sm:py-16">
        <div className="mb-8 flex flex-col gap-2">
          <h2 className="text-xl font-medium tracking-[-0.02em] text-[#FAFAFA]">
            How It Works
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {STEPS.map((step) => {
            const Icon = step.icon;
            return (
              <article
                key={step.title}
                className="flex flex-col gap-4 rounded-[10px] border border-[#27272A] bg-[#111113] p-6"
              >
                <Icon
                  className="h-5 w-5 text-[#A1A1AA]"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
                <div className="flex flex-col gap-1.5">
                  <h3 className="text-[15px] font-medium tracking-[-0.01em] text-[#FAFAFA]">
                    {step.title}
                  </h3>
                  <p className="text-sm leading-relaxed font-normal text-[#A1A1AA]">
                    {step.description}
                  </p>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
