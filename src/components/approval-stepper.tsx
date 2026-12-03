import type { DocumentStatus, Role } from "@prisma/client";
import { ROLE_LABELS } from "@/lib/roles";

export type StepState = "done" | "current" | "bad" | "pending";

/** Status tiap langkah: index 0 = pengaju, index 1.. = chain. */
export function stepStates(status: DocumentStatus, chainLength: number, currentStep: number): StepState[] {
  const n = chainLength + 1;
  return Array.from({ length: n }, (_, i): StepState => {
    if (status === "APPROVED") return "done";
    if (status === "DRAFT") return i === 0 ? "current" : "pending";
    if (status === "RETURNED") return i === 0 ? "bad" : "pending";
    const active = currentStep + 1;
    if (status === "REJECTED") return i < active ? "done" : i === active ? "bad" : "pending";
    return i < active ? "done" : i === active ? "current" : "pending";
  });
}

const DOT: Record<StepState, string> = {
  done: "bg-acc border-acc text-acc-ink",
  current: "bg-warn border-warn text-warn-soft animate-pulse-soft",
  bad: "bg-bad border-bad text-bad-soft",
  pending: "bg-card border-line text-transparent",
};
const CHIP: Record<StepState, string> = {
  done: "bg-acc-soft text-acc border-transparent",
  current: "bg-warn-soft text-warn border-warn/35 shadow-[0_0_0_3px_var(--warn-soft)]",
  bad: "bg-bad-soft text-bad border-transparent",
  pending: "bg-card text-mute border-line",
};
const WORD: Record<StepState, string> = { done: "selesai", current: "sedang di sini", bad: "dikembalikan/ditolak", pending: "belum" };

/** Stepper horizontal: SSS » Leader Bisnis » … */
export function ApprovalStepper({
  status,
  chain,
  currentStep,
  creatorRole = "SSS",
}: {
  status: DocumentStatus;
  chain: Role[];
  currentStep: number;
  creatorRole?: Role;
}) {
  const roles = [creatorRole, ...chain];
  const states = stepStates(status, chain.length, currentStep);
  return (
    <ol aria-label="Alur approval" className="flex flex-wrap items-center gap-1.5">
      {roles.map((role, i) => {
        const st = states[i]!;
        return (
          <li key={i} className="flex items-center gap-1.5">
            {i > 0 && <span aria-hidden="true" className="text-[13px] text-mute/70">»</span>}
            <span
              title={`${ROLE_LABELS[role]}: ${WORD[st]}`}
              className={`inline-flex items-center gap-1.5 rounded-full border py-1 pr-2.5 pl-1.5 text-[12.5px] font-semibold whitespace-nowrap ${CHIP[st]}`}
            >
              <i aria-hidden="true" className={`grid h-4 w-4 place-items-center rounded-full border-[1.5px] text-[10px] not-italic ${DOT[st]}`}>
                {st === "done" ? "✓" : st === "bad" ? "!" : ""}
              </i>
              {ROLE_LABELS[role]}
              <span className="sr-only"> ({WORD[st]})</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}
