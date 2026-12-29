import { motion } from 'framer-motion';
import { ArrowLeftRight, Receipt, Users } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { InteractiveLedgerCard } from './InteractiveLedgerCard';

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
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 'some' }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          className="mb-8 flex flex-col gap-2"
        >
          <h2 className="text-xl font-medium tracking-[-0.02em] text-[#FAFAFA]">
            How It Works
          </h2>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {STEPS.map((step, idx) => {
            const Icon = step.icon;
            return (
              <InteractiveLedgerCard
                key={step.title}
                delay={idx * 0.07}
                tiltStrength={2.2}
                className="flex flex-col gap-4 p-6"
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
              </InteractiveLedgerCard>
            );
          })}
        </div>
      </div>
    </section>
  );
}
