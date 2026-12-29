import { motion } from 'framer-motion';
import { CheckCircle2, Receipt, UserPlus } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { InteractiveLedgerCard } from './InteractiveLedgerCard';

interface StepItem {
  number: string;
  icon: LucideIcon;
  title: string;
  description: string;
}

const STEPS: StepItem[] = [
  {
    number: '01',
    icon: UserPlus,
    title: 'Add your group',
    description:
      'Enter everyone’s name once. Add or remove participants anytime without losing your running tally.',
  },
  {
    number: '02',
    icon: Receipt,
    title: 'Log shared bills',
    description:
      'Record who paid and choose which friends shared each expense. Partial splits are handled automatically.',
  },
  {
    number: '03',
    icon: CheckCircle2,
    title: 'Settle in fewer transfers',
    description:
      'SplitLedger simplifies overlapping IOUs into the fewest possible payments, ready to copy and send.',
  },
];

export function HowItWorks() {
  return (
    <section
      id="how-it-works"
      className="scroll-mt-14 border-t border-[#EFECE6] bg-[#FAF9F5]/70 px-4 sm:px-8 lg:px-10 py-10 sm:py-12"
    >
      <div className="mx-auto max-w-[1180px]">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 'some' }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          className="mb-7"
        >
          <p className="text-[11px] font-medium uppercase tracking-wider text-[#5B5E56]">
            How It Works
          </p>
          <h2 className="mt-1 text-[28px] sm:text-[32px] leading-tight font-medium tracking-tight text-[#151615]">
            Three steps to{' '}
            <em className="font-serif text-[34px] sm:text-[38px] italic font-normal">even</em>
          </h2>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {STEPS.map((step, idx) => {
            const Icon = step.icon;
            return (
              <InteractiveLedgerCard
                key={step.title}
                surfaceClassName="bg-white"
                delay={idx * 0.07}
                tiltStrength={2}
                className="flex flex-col gap-3 rounded-xl p-5"
              >
                <div className="flex items-center justify-between">
                  <div className="grid h-9 w-9 place-items-center rounded-lg bg-[#EFF2E9] text-[#2C3426]">
                    <Icon className="h-[17px] w-[17px]" strokeWidth={1.6} aria-hidden="true" />
                  </div>
                  <span className="font-serif text-2xl italic leading-none text-[#5F635A]">
                    {step.number}
                  </span>
                </div>
                <h3 className="text-base font-medium tracking-tight text-[#151615]">
                  {step.title}
                </h3>
                <p className="text-[13px] leading-relaxed text-[#5B5E56] text-balance">
                  {step.description}
                </p>
              </InteractiveLedgerCard>
            );
          })}
        </div>
      </div>
    </section>
  );
}
