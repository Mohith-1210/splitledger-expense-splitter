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

  // Count naive direct pairwise edges (every debtor paying each creditor for each shared bill)
  // to highlight how much the greedy simplification reduces transfers.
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

  // Dynamic SVG coordinate layout for debtors (left) → creditors (right)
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

    const placeColumn = (
      items: typeof debtors,
      x: number
    ): PositionedNode[] => {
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

    const maxTransfer = Math.max(
      1,
      ...summary.transfers.map((t) => t.amountCents)
    );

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
        // Slight vertical offset when multiple edges share the center to keep labels readable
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
      return (
        edge.transfer.from === hoveredPerson || edge.transfer.to === hoveredPerson
      );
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
    <section className="mx-auto max-w-[1160px] px-5 sm:px-6 py-10 sm:py-14 flex flex-col gap-8">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div className="flex flex-col gap-1.5">
          <h1 className="text-[28px] sm:text-[32px] leading-[1.16] font-semibold tracking-[-0.02em] text-[#FAFAFA]">
            Payment Flow
          </h1>
          <p className="max-w-2xl text-sm font-normal text-[#A1A1AA]">
            Simplified payout graph mapping debtors to creditors in the fewest transfers.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleCopySummary()}
          disabled={summary.transfers.length === 0}
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md border border-[#27272A] bg-transparent px-3.5 py-2 text-xs font-medium text-[#FAFAFA] transition-colors duration-150 hover:border-[#3F3F46] hover:bg-[#18181B] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#3F3F46] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-[#4ADE80]" strokeWidth={1.75} aria-hidden="true" />
              <span className="text-[#4ADE80]">Copied!</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5 text-[#A1A1AA]" strokeWidth={1.5} aria-hidden="true" />
              <span>Copy Settlement Summary</span>
            </>
          )}
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <InteractiveLedgerCard reveal="mount" delay={0.02} tiltStrength={2} className="p-5 flex flex-col gap-1.5">
          <span className="text-xs font-medium text-[#A1A1AA]">Total to Settle</span>
          <span className="font-mono text-[26px] leading-[1.2] font-medium tracking-[-0.02em] text-[#FAFAFA] tabular-nums">
            {formatCents(totalToSettleCents)}
          </span>
          <span className="text-xs text-[#71717A]">
            {formatCents(totalToSettleCents - settledAmountCents)} remaining
          </span>
        </InteractiveLedgerCard>

        <InteractiveLedgerCard reveal="mount" delay={0.07} tiltStrength={2} className="p-5 flex flex-col gap-1.5">
          <span className="text-xs font-medium text-[#A1A1AA]">Transfers Required</span>
          <span className="font-mono text-[26px] leading-[1.2] font-medium tracking-[-0.02em] text-[#FAFAFA] tabular-nums">
            {summary.transfers.length}
          </span>
          <span className="text-xs text-[#71717A]">
            {savedTransfers > 0
              ? `${savedTransfers} fewer than ${naiveEdgeCount} direct edges`
              : summary.transfers.length === 0
                ? 'Zero payouts needed'
                : 'Already minimal'}
          </span>
        </InteractiveLedgerCard>

        <InteractiveLedgerCard reveal="mount" delay={0.12} tiltStrength={2} className="p-5 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#A1A1AA]">Settlement Progress</span>
            <span className="font-mono text-xs text-[#A1A1AA] tabular-nums">
              {settledCount}/{summary.transfers.length}
            </span>
          </div>
          <span className="font-mono text-[26px] leading-[1.2] font-medium tracking-[-0.02em] text-[#FAFAFA] tabular-nums">
            {Math.round(settlementProgress * 100)}%
          </span>
          <div className="h-1 w-full overflow-hidden rounded-full bg-[#27272A]">
            <motion.div
              className="h-full origin-left rounded-full bg-[#4ADE80]"
              initial={{ scaleX: 0 }}
              animate={{ scaleX: settlementProgress }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            />
          </div>
        </InteractiveLedgerCard>
      </div>

      {/* Empty State */}
      {summary.transfers.length === 0 ? (
        <div className="rounded-[10px] border border-[#27272A] bg-[#111113] px-6 py-16 flex flex-col items-center text-center gap-4">
          <CheckCircle2 className="h-6 w-6 text-[#4ADE80]" strokeWidth={1.5} aria-hidden="true" />
          <div className="flex flex-col gap-1">
            <h2 className="text-base font-medium text-[#FAFAFA]">All settled up</h2>
            <p className="max-w-sm text-sm text-[#A1A1AA]">
              Every participant balance is zero. Add expenses in the splitter to generate a payout graph.
            </p>
          </div>
          <button
            type="button"
            onClick={onGoToSplitter}
            className="mt-1 inline-flex items-center justify-center rounded-md bg-[#FAFAFA] px-4 py-2 text-xs font-medium text-[#09090B] transition-colors duration-150 hover:bg-[#E4E4E7] cursor-pointer"
          >
            Go to Splitter
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Interactive SVG Flow Graph */}
          <article className="lg:col-span-8 rounded-[10px] border border-[#27272A] bg-[#111113] p-5 sm:p-6 flex flex-col gap-5">
            <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#27272A] pb-4">
              <div className="flex flex-col gap-0.5">
                <h2 className="text-base font-medium tracking-[-0.01em] text-[#FAFAFA]">
                  Settlement Graph
                </h2>
                <p className="text-xs text-[#A1A1AA]">
                  Hover a node or transfer row to trace its exact payout path.
                </p>
              </div>
              <div className="flex items-center gap-4 text-xs text-[#A1A1AA]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#F87171]" aria-hidden="true" />
                  Pays out
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#4ADE80]" aria-hidden="true" />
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
                    <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill="#FAFAFA" />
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
                    <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill="#52525B" />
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
                    <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill="#4ADE80" />
                  </marker>
                </defs>

                {/* Column labels */}
                <text
                  x={24}
                  y={18}
                  fill="#71717A"
                  fontSize="11"
                  fontWeight="500"
                  fontFamily="Inter, sans-serif"
                >
                  Debtors
                </text>
                <text
                  x={layout.svgWidth - 24}
                  y={18}
                  fill="#71717A"
                  fontSize="11"
                  fontWeight="500"
                  textAnchor="end"
                  fontFamily="Inter, sans-serif"
                >
                  Creditors
                </text>

                {/* Connecting Bézier flow paths */}
                {layout.edges.map((edge) => {
                  const active = isEdgeHighlighted(edge);
                  const isSettled = settledTransferKeys.has(edge.key);
                  const strokeColor = isSettled
                    ? '#4ADE80'
                    : active && (hoveredKey === edge.key || hoveredPerson !== null)
                      ? '#FAFAFA'
                      : '#52525B';
                  const markerId = isSettled
                    ? 'url(#flow-arrow-settled)'
                    : active && (hoveredKey === edge.key || hoveredPerson !== null)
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
                      {/* Invisible wider hit target for effortless hovering */}
                      <path
                        d={edge.path}
                        fill="none"
                        stroke="transparent"
                        strokeWidth={18}
                      />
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
                          opacity: active ? (isSettled ? 0.65 : 0.92) : 0.14,
                        }}
                        transition={{
                          pathLength: {
                            duration: 0.55,
                            delay: edge.idx * 0.08,
                            ease: [0.22, 1, 0.36, 1],
                          },
                          opacity: { duration: 0.18 },
                        }}
                      />

                      {/* Amount badge positioned along curve midpoint */}
                      {(layout.edges.length <= 5 || hoveredKey === edge.key) && (
                        <motion.g
                          initial={{ opacity: 0 }}
                          animate={{ opacity: active ? 1 : 0.16 }}
                          transition={{ duration: 0.2, delay: edge.idx * 0.08 + 0.15 }}
                        >
                          <rect
                            x={edge.midX - 42}
                            y={edge.midY - 12}
                            width={84}
                            height={24}
                            rx={6}
                            fill="#09090B"
                            stroke={
                              isSettled
                                ? '#4ADE80'
                                : hoveredKey === edge.key
                                  ? '#FAFAFA'
                                  : '#27272A'
                            }
                            strokeWidth={1}
                          />
                          <text
                            x={edge.midX}
                            y={edge.midY + 4}
                            textAnchor="middle"
                            fontSize="11.5"
                            fontWeight="500"
                            fontFamily="JetBrains Mono, monospace"
                            fill={isSettled ? '#4ADE80' : '#FAFAFA'}
                            style={{ fontVariantNumeric: 'tabular-nums' }}
                          >
                            {formatCents(edge.transfer.amountCents)}
                          </text>
                        </motion.g>
                      )}
                    </g>
                  );
                })}

                {/* Debtor Nodes (Left) */}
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
                        rx={8}
                        fill="#0E0E10"
                        stroke={hoveredPerson === node.name ? '#FAFAFA' : '#27272A'}
                        strokeWidth={1}
                      />
                      <circle cx={node.x + 16} cy={node.y + node.height / 2} r={3.5} fill="#F87171" />
                      <text
                        x={node.x + 30}
                        y={node.y + 26}
                        fill="#FAFAFA"
                        fontSize="13.5"
                        fontWeight="500"
                        fontFamily="Inter, sans-serif"
                      >
                        {node.name.length > 15 ? `${node.name.slice(0, 14)}…` : node.name}
                      </text>
                      <text
                        x={node.x + 30}
                        y={node.y + 44}
                        fill="#F87171"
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

                {/* Creditor Nodes (Right) */}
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
                        rx={8}
                        fill="#0E0E10"
                        stroke={hoveredPerson === node.name ? '#FAFAFA' : '#27272A'}
                        strokeWidth={1}
                      />
                      <circle
                        cx={node.x + node.width - 16}
                        cy={node.y + node.height / 2}
                        r={3.5}
                        fill="#4ADE80"
                      />
                      <text
                        x={node.x + 18}
                        y={node.y + 26}
                        fill="#FAFAFA"
                        fontSize="13.5"
                        fontWeight="500"
                        fontFamily="Inter, sans-serif"
                      >
                        {node.name.length > 15 ? `${node.name.slice(0, 14)}…` : node.name}
                      </text>
                      <text
                        x={node.x + 18}
                        y={node.y + 44}
                        fill="#4ADE80"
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
              <div className="flex flex-wrap items-center gap-2 border-t border-[#27272A] pt-4 text-xs text-[#71717A]">
                <span>Already settled:</span>
                {settledPeople.map((person) => (
                  <span
                    key={person.name}
                    className="rounded-md border border-[#27272A] bg-[#0E0E10] px-2 py-0.5 text-[#A1A1AA]"
                  >
                    {person.name}
                  </span>
                ))}
              </div>
            )}
          </article>

          {/* Interactive Payout Checklist + Efficiency Breakdown */}
          <div className="lg:col-span-4 flex flex-col gap-6">
            <article className="rounded-[10px] border border-[#27272A] bg-[#111113] p-5 flex flex-col gap-4">
              <header className="flex items-center justify-between border-b border-[#27272A] pb-3">
                <h2 className="text-base font-medium tracking-[-0.01em] text-[#FAFAFA]">
                  Settlement Checklist
                </h2>
                <span className="font-mono text-xs text-[#71717A] tabular-nums">
                  {settledCount}/{summary.transfers.length}
                </span>
              </header>

              <ul className="divide-y divide-[#27272A]">
                {summary.transfers.map((transfer) => {
                  const key = getTransferKey(transfer);
                  const isSettled = settledTransferKeys.has(key);
                  const isHovered = hoveredKey === key;

                  return (
                    <li
                      key={key}
                      onMouseEnter={() => setHoveredKey(key)}
                      onMouseLeave={() => setHoveredKey(null)}
                      className={`py-3 flex items-center justify-between gap-3 transition-opacity duration-150 ${
                        hoveredKey && !isHovered ? 'opacity-45' : 'opacity-100'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onToggleTransferSettled(key)}
                        aria-pressed={isSettled}
                        className="group flex min-w-0 flex-1 items-center gap-3 text-left focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#3F3F46] rounded-md cursor-pointer"
                      >
                        <span
                          className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] border transition-colors duration-150 ${
                            isSettled
                              ? 'border-[#4ADE80] bg-[#4ADE80] text-[#09090B]'
                              : 'border-[#3F3F46] bg-[#09090B] text-transparent group-hover:border-[#A1A1AA]'
                          }`}
                        >
                          <Check className="h-2.5 w-2.5" strokeWidth={2.75} aria-hidden="true" />
                        </span>

                        <div className="min-w-0 flex items-center gap-1.5 text-sm">
                          <span
                            className={`truncate font-medium ${
                              isSettled ? 'line-through text-[#71717A]' : 'text-[#FAFAFA]'
                            }`}
                          >
                            {transfer.from}
                          </span>
                          <ArrowRight
                            className="h-3.5 w-3.5 shrink-0 text-[#71717A]"
                            strokeWidth={1.5}
                            aria-hidden="true"
                          />
                          <span
                            className={`truncate font-medium ${
                              isSettled ? 'line-through text-[#71717A]' : 'text-[#FAFAFA]'
                            }`}
                          >
                            {transfer.to}
                          </span>
                        </div>
                      </button>

                      <span
                        className={`shrink-0 font-mono text-sm font-medium tabular-nums ${
                          isSettled ? 'text-[#4ADE80]' : 'text-[#FAFAFA]'
                        }`}
                      >
                        {formatCents(transfer.amountCents)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </article>

            {/* Direct vs Simplified Transfer Efficiency */}
            <article className="rounded-[10px] border border-[#27272A] bg-[#111113] p-5 flex flex-col gap-4">
              <h3 className="text-sm font-medium text-[#FAFAFA]">
                Transfer Efficiency
              </h3>

              <div className="flex flex-col gap-3">
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#A1A1AA]">Direct pairwise edges</span>
                    <span className="font-mono text-[#A1A1AA] tabular-nums">
                      {naiveEdgeCount}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-sm bg-[#27272A]">
                    <motion.div
                      className="h-full origin-left rounded-sm bg-[#52525B]"
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: 1 }}
                      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#FAFAFA]">SplitLedger simplified</span>
                    <span className="font-mono text-[#FAFAFA] tabular-nums">
                      {summary.transfers.length}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-sm bg-[#27272A]">
                    <motion.div
                      className="h-full origin-left rounded-sm bg-[#FAFAFA]"
                      initial={{ scaleX: 0 }}
                      animate={{
                        scaleX:
                          naiveEdgeCount > 0
                            ? summary.transfers.length / naiveEdgeCount
                            : 0,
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
