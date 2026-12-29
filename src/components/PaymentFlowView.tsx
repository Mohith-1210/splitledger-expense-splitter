import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Check, CheckCircle2, Copy } from 'lucide-react';
import {
  buildSummaryText,
  formatCents,
  formatSignedCents,
} from '../lib/settlement';
import type { Expense, LedgerSummary, SettlementTransfer } from '../types/ledger';
import { InteractiveLedgerCard } from './InteractiveLedgerCard';

interface PaymentFlowViewProps {
  participants: string[];
  expenses: Expense[];
  summary: LedgerSummary;
  settledTransferKeys: Set<string>;
  onToggleTransferSettled: (key: string) => void;
  onGoToSplitter: () => void;
}

export function getTransferKey(transfer: SettlementTransfer): string {
  return `${transfer.from}->${transfer.to}:${transfer.amountCents}`;
}

interface PositionedNode {
  name: string;
  balanceCents: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

export function PaymentFlowView({
  participants,
  expenses,
  summary,
  settledTransferKeys,
  onToggleTransferSettled,
  onGoToSplitter,
}: PaymentFlowViewProps) {
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const [hoveredPerson, setHoveredPerson] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  const debtors = useMemo(
    () =>
      summary.balances
        .filter((b) => b.balanceCents < 0)
        .sort((a, b) => a.balanceCents - b.balanceCents || a.name.localeCompare(b.name)),
    [summary.balances]
  );

  const creditors = useMemo(
    () =>
      summary.balances
        .filter((b) => b.balanceCents > 0)
        .sort((a, b) => b.balanceCents - a.balanceCents || a.name.localeCompare(b.name)),
    [summary.balances]
  );

  const settledPeople = useMemo(
    () => summary.balances.filter((b) => b.balanceCents === 0),
    [summary.balances]
  );

  const naiveEdgeCount = useMemo(() => {
    const pairSet = new Set<string>();
    const participantSet = new Set(participants);
    for (const exp of expenses) {
      if (!participantSet.has(exp.paidBy)) continue;
      for (const member of exp.splitBetween) {
        if (participantSet.has(member) && member !== exp.paidBy) {
          pairSet.add(`${member}->${exp.paidBy}`);
        }
      }
    }
    return Math.max(pairSet.size, summary.transfers.length);
  }, [expenses, participants, summary.transfers.length]);

  const totalToSettleCents = useMemo(
    () => summary.transfers.reduce((acc, t) => acc + t.amountCents, 0),
    [summary.transfers]
  );

  const settledCount = useMemo(
    () =>
      summary.transfers.filter((t) => settledTransferKeys.has(getTransferKey(t))).length,
    [summary.transfers, settledTransferKeys]
  );

  const settledAmountCents = useMemo(
    () =>
      summary.transfers
        .filter((t) => settledTransferKeys.has(getTransferKey(t)))
        .reduce((acc, t) => acc + t.amountCents, 0),
    [summary.transfers, settledTransferKeys]
  );

  const settlementProgress =
    totalToSettleCents > 0 ? settledAmountCents / totalToSettleCents : 1;

  const layout = useMemo(() => {
    const svgWidth = 860;
    const nodeWidth = 196;
    const nodeHeight = 60;
    const rowGap = 24;
    const padY = 36;
    const leftX = 24;
    const rightX = svgWidth - nodeWidth - 24;

    const maxRows = Math.max(debtors.length, creditors.length, 1);
    const contentHeight = maxRows * nodeHeight + (maxRows - 1) * rowGap;
    const svgHeight = Math.max(260, contentHeight + padY * 2);

    const placeColumn = (items: typeof debtors, x: number): PositionedNode[] => {
      const colHeight = items.length * nodeHeight + Math.max(0, items.length - 1) * rowGap;
      const startY = (svgHeight - colHeight) / 2;
      return items.map((item, idx) => ({
        name: item.name,
        balanceCents: item.balanceCents,
        x,
        y: startY + idx * (nodeHeight + rowGap),
        width: nodeWidth,
        height: nodeHeight,
      }));
    };

    const debtorNodes = placeColumn(debtors, leftX);
    const creditorNodes = placeColumn(creditors, rightX);
    const debtorMap = new Map(debtorNodes.map((n) => [n.name, n]));
    const creditorMap = new Map(creditorNodes.map((n) => [n.name, n]));

    const maxTransfer = Math.max(1, ...summary.transfers.map((t) => t.amountCents));

    const edges = summary.transfers
      .map((transfer, idx) => {
        const fromNode = debtorMap.get(transfer.from);
        const toNode = creditorMap.get(transfer.to);
        if (!fromNode || !toNode) return null;

        const x1 = fromNode.x + fromNode.width;
        const y1 = fromNode.y + fromNode.height / 2;
        const x2 = toNode.x - 6;
        const y2 = toNode.y + toNode.height / 2;
        const cpOffset = Math.max(100, (x2 - x1) * 0.48);
        const path = `M ${x1} ${y1} C ${x1 + cpOffset} ${y1}, ${x2 - cpOffset} ${y2}, ${x2} ${y2}`;

        const midX = (x1 + x2) / 2;
        const t = 0.5;
        const bezierY =
          (1 - t) ** 3 * y1 +
          3 * (1 - t) ** 2 * t * y1 +
          3 * (1 - t) * t ** 2 * y2 +
          t ** 3 * y2;
        const strokeWidth = 1.75 + (transfer.amountCents / maxTransfer) * 2.5;

        return {
          key: getTransferKey(transfer),
          transfer,
          path,
          midX,
          midY: bezierY,
          strokeWidth,
          idx,
        };
      })
      .filter((edge): edge is NonNullable<typeof edge> => edge !== null);

    return { svgWidth, svgHeight, debtorNodes, creditorNodes, edges };
  }, [debtors, creditors, summary.transfers]);

  const handleCopySummary = async () => {
    const text = buildSummaryText(summary);
    let success = false;

    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(text);
        success = true;
      } catch {
        success = false;
      }
    }

    if (!success) {
      try {
        const textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        success = document.execCommand('copy');
        document.body.removeChild(textarea);
      } catch {
        success = false;
      }
    }

    if (success) {
      setCopied(true);
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopied(false), 1800);
    }
  };

  const isEdgeHighlighted = (edge: { key: string; transfer: SettlementTransfer }) => {
    if (hoveredKey) return hoveredKey === edge.key;
    if (hoveredPerson) {
      return edge.transfer.from === hoveredPerson || edge.transfer.to === hoveredPerson;
    }
    return true;
  };

  const isNodeHighlighted = (name: string) => {
    if (hoveredKey) {
      const target = summary.transfers.find((t) => getTransferKey(t) === hoveredKey);
      return target ? target.from === name || target.to === name : true;
    }
    if (hoveredPerson) {
      if (hoveredPerson === name) return true;
      return summary.transfers.some(
        (t) =>
          (t.from === hoveredPerson && t.to === name) ||
          (t.to === hoveredPerson && t.from === name)
      );
    }
    return true;
  };

  const savedTransfers = Math.max(0, naiveEdgeCount - summary.transfers.length);

  return (
    <section className="mx-auto max-w-[1180px] px-4 sm:px-8 lg:px-10 py-10 sm:py-14 flex flex-col gap-8">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-wider text-[#5B5E56]">
            Settlement Graph
          </p>
          <h1 className="mt-1 text-3xl sm:text-[38px] leading-tight font-medium tracking-tight text-[#151615]">
            Payment{' '}
            <em className="font-serif text-4xl sm:text-[42px] italic font-normal">flow</em>
          </h1>
          <p className="mt-1.5 max-w-2xl text-[13.5px] text-[#5B5E56]">
            Interactive payout graph mapping debtors to creditors in the fewest transfers.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleCopySummary()}
          disabled={summary.transfers.length === 0}
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#EFF2E9] px-3.5 py-2 text-xs font-medium text-[#232921] transition-colors hover:bg-[#E4E9DC] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-[#3F6212]" strokeWidth={2} aria-hidden="true" />
              <span className="text-[#3F6212]">Copied!</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
              <span>Copy summary</span>
            </>
          )}
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <InteractiveLedgerCard
          reveal="mount"
          delay={0.02}
          tiltStrength={2}
          surfaceClassName="bg-[#FE8A70] border-[#FE8A70]"
          className="p-5 flex flex-col gap-1.5"
        >
          <span className="text-[10.5px] font-medium uppercase tracking-wider text-[#3A1F17]">
            Total to Settle
          </span>
          <span className="font-mono text-[28px] leading-[1.2] font-medium tracking-tight text-[#1F110C] tabular-nums">
            {formatCents(totalToSettleCents)}
          </span>
          <span className="text-xs text-[#4A2419]">
            {formatCents(totalToSettleCents - settledAmountCents)} remaining
          </span>
        </InteractiveLedgerCard>

        <InteractiveLedgerCard
          reveal="mount"
          delay={0.07}
          tiltStrength={2}
          surfaceClassName="bg-[#EFF2E9]"
          className="p-5 flex flex-col gap-1.5"
        >
          <span className="text-[10.5px] font-medium uppercase tracking-wider text-[#5B5E56]">
            Transfers Required
          </span>
          <span className="font-mono text-[28px] leading-[1.2] font-medium tracking-tight text-[#151615] tabular-nums">
            {summary.transfers.length}
          </span>
          <span className="text-xs text-[#5B5E56]">
            {savedTransfers > 0
              ? `${savedTransfers} fewer than ${naiveEdgeCount} direct edges`
              : summary.transfers.length === 0
                ? 'Zero payouts needed'
                : 'Already minimal'}
          </span>
        </InteractiveLedgerCard>

        <InteractiveLedgerCard
          reveal="mount"
          delay={0.12}
          tiltStrength={2}
          surfaceClassName="bg-[#FAF9F5]"
          className="p-5 flex flex-col gap-2"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10.5px] font-medium uppercase tracking-wider text-[#5B5E56]">
              Settlement Progress
            </span>
            <span className="font-mono text-xs text-[#5B5E56] tabular-nums">
              {settledCount}/{summary.transfers.length}
            </span>
          </div>
          <span className="font-mono text-[28px] leading-[1.2] font-medium tracking-tight text-[#151615] tabular-nums">
            {Math.round(settlementProgress * 100)}%
          </span>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E2E5DC]">
            <motion.div
              className="h-full origin-left rounded-full bg-[#5F7A52]"
              initial={{ scaleX: 0 }}
              animate={{ scaleX: settlementProgress }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            />
          </div>
        </InteractiveLedgerCard>
      </div>

      {/* Empty State */}
      {summary.transfers.length === 0 ? (
        <div className="flex flex-col items-center rounded-2xl border border-[#E2E5DC] bg-[#FAF9F5] px-6 py-16 text-center gap-4">
          <CheckCircle2 className="h-7 w-7 text-[#3F6212]" strokeWidth={1.6} aria-hidden="true" />
          <div className="flex flex-col gap-1">
            <h2 className="text-base font-medium text-[#151615]">All settled up</h2>
            <p className="max-w-sm text-sm text-[#5B5E56]">
              Every participant balance is zero. Log expenses in the splitter to generate a payout graph.
            </p>
          </div>
          <button
            type="button"
            onClick={onGoToSplitter}
            className="cta-pill mt-1 inline-flex h-10 items-center justify-center rounded-xl px-4 text-xs font-medium cursor-pointer"
          >
            Go to splitter
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Interactive SVG Flow Graph */}
          <article className="lg:col-span-8 flex flex-col gap-5 rounded-2xl border border-[#E2E5DC] bg-[#FAF9F5] p-5 sm:p-6">
            <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E5DC] pb-4">
              <div>
                <h2 className="text-base font-medium tracking-tight text-[#151615]">
                  Simplified Payout Paths
                </h2>
                <p className="mt-0.5 text-xs text-[#5B5E56]">
                  Hover a node or checklist row to trace its exact route. Click to mark settled.
                </p>
              </div>
              <div className="flex items-center gap-4 text-xs text-[#5B5E56]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[#B93822]" aria-hidden="true" />
                  Pays out
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[#3F6212]" aria-hidden="true" />
                  Receives
                </span>
              </div>
            </header>

            <div className="overflow-x-auto">
              <svg
                viewBox={`0 0 ${layout.svgWidth} ${layout.svgHeight}`}
                className="w-full min-w-[540px] h-auto select-none"
                role="img"
                aria-label="Settlement flow diagram connecting debtors to creditors"
              >
                <defs>
                  <marker
                    id="flow-arrow-active"
                    viewBox="0 0 10 10"
                    refX="7"
                    refY="5"
                    markerWidth="6"
                    markerHeight="6"
                    orient="auto-start-reverse"
                  >
                    <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill="#2C3426" />
                  </marker>
                  <marker
                    id="flow-arrow-muted"
                    viewBox="0 0 10 10"
                    refX="7"
                    refY="5"
                    markerWidth="6"
                    markerHeight="6"
                    orient="auto-start-reverse"
                  >
                    <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill="#9BA892" />
                  </marker>
                  <marker
                    id="flow-arrow-settled"
                    viewBox="0 0 10 10"
                    refX="7"
                    refY="5"
                    markerWidth="6"
                    markerHeight="6"
                    orient="auto-start-reverse"
                  >
                    <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill="#3F6212" />
                  </marker>
                </defs>

                <text x={24} y={18} fill="#5B5E56" fontSize="11" fontWeight="600" fontFamily="Instrument Sans, sans-serif">
                  Debtors
                </text>
                <text x={layout.svgWidth - 24} y={18} fill="#5B5E56" fontSize="11" fontWeight="600" textAnchor="end" fontFamily="Instrument Sans, sans-serif">
                  Creditors
                </text>

                {layout.edges.map((edge) => {
                  const active = isEdgeHighlighted(edge);
                  const isSettled = settledTransferKeys.has(edge.key);
                  const isFocused = hoveredKey === edge.key || hoveredPerson !== null;
                  const strokeColor = isSettled
                    ? '#3F6212'
                    : active && isFocused
                      ? '#2C3426'
                      : '#9BA892';
                  const markerId = isSettled
                    ? 'url(#flow-arrow-settled)'
                    : active && isFocused
                      ? 'url(#flow-arrow-active)'
                      : 'url(#flow-arrow-muted)';

                  return (
                    <g
                      key={edge.key}
                      onMouseEnter={() => setHoveredKey(edge.key)}
                      onMouseLeave={() => setHoveredKey(null)}
                      onClick={() => onToggleTransferSettled(edge.key)}
                      className="cursor-pointer"
                    >
                      <path d={edge.path} fill="none" stroke="transparent" strokeWidth={18} />
                      <motion.path
                        d={edge.path}
                        fill="none"
                        stroke={strokeColor}
                        strokeWidth={edge.strokeWidth}
                        strokeDasharray={isSettled ? '5 5' : undefined}
                        strokeLinecap="round"
                        markerEnd={markerId}
                        initial={{ pathLength: 0, opacity: 0 }}
                        animate={{
                          pathLength: 1,
                          opacity: active ? (isSettled ? 0.72 : 0.95) : 0.16,
                        }}
                        transition={{
                          pathLength: { duration: 0.55, delay: edge.idx * 0.08, ease: [0.22, 1, 0.36, 1] },
                          opacity: { duration: 0.18 },
                        }}
                      />

                      {(layout.edges.length <= 5 || hoveredKey === edge.key) && (
                        <motion.g
                          initial={{ opacity: 0 }}
                          animate={{ opacity: active ? 1 : 0.2 }}
                          transition={{ duration: 0.2, delay: edge.idx * 0.08 + 0.15 }}
                        >
                          <rect
                            x={edge.midX - 42}
                            y={edge.midY - 12}
                            width={84}
                            height={24}
                            rx={6}
                            fill={isSettled ? '#EFF2E9' : '#FFFFFF'}
                            stroke={isSettled ? '#5F7A52' : hoveredKey === edge.key ? '#2C3426' : '#D8DDD0'}
                            strokeWidth={1}
                          />
                          <text
                            x={edge.midX}
                            y={edge.midY + 4}
                            textAnchor="middle"
                            fontSize="11.5"
                            fontWeight="500"
                            fontFamily="JetBrains Mono, monospace"
                            fill={isSettled ? '#3F6212' : '#151615'}
                            style={{ fontVariantNumeric: 'tabular-nums' }}
                          >
                            {formatCents(edge.transfer.amountCents)}
                          </text>
                        </motion.g>
                      )}
                    </g>
                  );
                })}

                {layout.debtorNodes.map((node, idx) => {
                  const highlighted = isNodeHighlighted(node.name);
                  return (
                    <motion.g
                      key={`debtor-${node.name}`}
                      initial={{ opacity: 0, x: -12 }}
                      animate={{ opacity: highlighted ? 1 : 0.32, x: 0 }}
                      transition={{ duration: 0.3, delay: idx * 0.06, ease: [0.22, 1, 0.36, 1] }}
                      onMouseEnter={() => setHoveredPerson(node.name)}
                      onMouseLeave={() => setHoveredPerson(null)}
                      className="cursor-pointer"
                    >
                      <rect
                        x={node.x}
                        y={node.y}
                        width={node.width}
                        height={node.height}
                        rx={10}
                        fill="#FFFFFF"
                        stroke={hoveredPerson === node.name ? '#2C3426' : '#D8DDD0'}
                        strokeWidth={1}
                      />
                      <circle cx={node.x + 16} cy={node.y + node.height / 2} r={3.5} fill="#B93822" />
                      <text x={node.x + 30} y={node.y + 26} fill="#151615" fontSize="13.5" fontWeight="500" fontFamily="Instrument Sans, sans-serif">
                        {node.name.length > 15 ? `${node.name.slice(0, 14)}…` : node.name}
                      </text>
                      <text
                        x={node.x + 30}
                        y={node.y + 44}
                        fill="#B93822"
                        fontSize="12"
                        fontWeight="500"
                        fontFamily="JetBrains Mono, monospace"
                        style={{ fontVariantNumeric: 'tabular-nums' }}
                      >
                        {formatSignedCents(node.balanceCents)}
                      </text>
                    </motion.g>
                  );
                })}

                {layout.creditorNodes.map((node, idx) => {
                  const highlighted = isNodeHighlighted(node.name);
                  return (
                    <motion.g
                      key={`creditor-${node.name}`}
                      initial={{ opacity: 0, x: 12 }}
                      animate={{ opacity: highlighted ? 1 : 0.32, x: 0 }}
                      transition={{ duration: 0.3, delay: idx * 0.06, ease: [0.22, 1, 0.36, 1] }}
                      onMouseEnter={() => setHoveredPerson(node.name)}
                      onMouseLeave={() => setHoveredPerson(null)}
                      className="cursor-pointer"
                    >
                      <rect
                        x={node.x}
                        y={node.y}
                        width={node.width}
                        height={node.height}
                        rx={10}
                        fill="#EFF2E9"
                        stroke={hoveredPerson === node.name ? '#2C3426' : '#C8CFC0'}
                        strokeWidth={1}
                      />
                      <circle cx={node.x + node.width - 16} cy={node.y + node.height / 2} r={3.5} fill="#3F6212" />
                      <text x={node.x + 18} y={node.y + 26} fill="#151615" fontSize="13.5" fontWeight="500" fontFamily="Instrument Sans, sans-serif">
                        {node.name.length > 15 ? `${node.name.slice(0, 14)}…` : node.name}
                      </text>
                      <text
                        x={node.x + 18}
                        y={node.y + 44}
                        fill="#3F6212"
                        fontSize="12"
                        fontWeight="500"
                        fontFamily="JetBrains Mono, monospace"
                        style={{ fontVariantNumeric: 'tabular-nums' }}
                      >
                        {formatSignedCents(node.balanceCents)}
                      </text>
                    </motion.g>
                  );
                })}
              </svg>
            </div>

            {settledPeople.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 border-t border-[#E2E5DC] pt-4 text-xs text-[#5B5E56]">
                <span>Already settled:</span>
                {settledPeople.map((person) => (
                  <span
                    key={person.name}
                    className="rounded-md border border-[#E2E5DC] bg-white px-2 py-0.5 text-[#232921]"
                  >
                    {person.name}
                  </span>
                ))}
              </div>
            )}
          </article>

          {/* Right Column: Dark Olive Settlement Checklist + Transfer Efficiency */}
          <div className="lg:col-span-4 flex flex-col gap-5">
            <article className="flex flex-col gap-4 rounded-2xl bg-[#2C3426] p-5 text-[#F1F3ED]">
              <header className="flex items-center justify-between border-b border-white/15 pb-3">
                <h2 className="text-base font-medium tracking-tight text-[#EBF4D5]">
                  Settlement Checklist
                </h2>
                <span className="font-mono text-xs text-[#D8DDD0] tabular-nums">
                  {settledCount}/{summary.transfers.length}
                </span>
              </header>

              <ul className="flex flex-col gap-2">
                {summary.transfers.map((transfer) => {
                  const key = getTransferKey(transfer);
                  const isSettled = settledTransferKeys.has(key);
                  const isHovered = hoveredKey === key;

                  return (
                    <li
                      key={key}
                      onMouseEnter={() => setHoveredKey(key)}
                      onMouseLeave={() => setHoveredKey(null)}
                      className={`flex items-center justify-between gap-3 rounded-lg bg-white/10 px-3 py-2.5 transition-opacity duration-150 ${
                        hoveredKey && !isHovered ? 'opacity-50' : 'opacity-100'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onToggleTransferSettled(key)}
                        aria-pressed={isSettled}
                        className="group flex min-w-0 flex-1 items-center gap-2.5 text-left cursor-pointer"
                      >
                        <span
                          className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] border transition-colors ${
                            isSettled
                              ? 'border-[#EBF4D5] bg-[#EBF4D5] text-[#2C3426]'
                              : 'border-white/40 bg-transparent text-transparent group-hover:border-[#EBF4D5]'
                          }`}
                        >
                          <Check className="h-2.5 w-2.5" strokeWidth={2.75} aria-hidden="true" />
                        </span>

                        <div className="flex min-w-0 items-center gap-1.5 text-[13px]">
                          <span className={`truncate font-medium ${isSettled ? 'line-through text-[#D8DDD0]/60' : 'text-[#F1F3ED]'}`}>
                            {transfer.from}
                          </span>
                          <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#D8DDD0]" strokeWidth={1.6} aria-hidden="true" />
                          <span className={`truncate font-medium ${isSettled ? 'line-through text-[#D8DDD0]/60' : 'text-[#F1F3ED]'}`}>
                            {transfer.to}
                          </span>
                        </div>
                      </button>

                      <span className={`shrink-0 font-mono text-[13px] font-medium tabular-nums ${isSettled ? 'text-[#EBF4D5]' : 'text-[#FFB4A2]'}`}>
                        {formatCents(transfer.amountCents)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </article>

            <article className="flex flex-col gap-4 rounded-2xl border border-[#E2E5DC] bg-[#FAF9F5] p-5">
              <h3 className="text-sm font-medium text-[#151615]">Transfer Efficiency</h3>

              <div className="flex flex-col gap-3">
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#5B5E56]">Direct pairwise edges</span>
                    <span className="font-mono text-[#5B5E56] tabular-nums">{naiveEdgeCount}</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#E2E5DC]">
                    <motion.div
                      className="h-full origin-left rounded-full bg-[#9BA892]"
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: 1 }}
                      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#151615]">SplitLedger simplified</span>
                    <span className="font-mono font-medium text-[#151615] tabular-nums">
                      {summary.transfers.length}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#E2E5DC]">
                    <motion.div
                      className="h-full origin-left rounded-full bg-[#2C3426]"
                      initial={{ scaleX: 0 }}
                      animate={{
                        scaleX: naiveEdgeCount > 0 ? summary.transfers.length / naiveEdgeCount : 0,
                      }}
                      transition={{ duration: 0.45, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
                    />
                  </div>
                </div>
              </div>
            </article>
          </div>
        </div>
      )}
    </section>
  );
}
