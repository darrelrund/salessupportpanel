import type { DocumentType, Role } from "@prisma/client";

export type FlowStep = { role: Role; label: string };

/**
 * Alur approval per jenis dokumen. Setiap step harus disetujui manual oleh pengguna
 * dengan peran yang tercantum. Tidak ada step yang bisa dilewati atau disetujui otomatis.
 */
export const APPROVAL_FLOWS: Record<DocumentType, readonly FlowStep[]> = {
  SPH: [
    { role: "SSS", label: "Verifikasi SSS" },
    { role: "LEADER_BISNIS", label: "Approval Leader Bisnis" },
  ],
};

export function getFlow(type: DocumentType): readonly FlowStep[] {
  const flow = APPROVAL_FLOWS[type];
  if (flow.length === 0) throw new Error(`Alur approval untuk ${type} kosong`);
  return flow;
}

/** Index step pada alur `type` yang ditangani oleh `role`. */
export function stepIndexesForRole(type: DocumentType, role: Role): number[] {
  return getFlow(type).flatMap((step, i) => (step.role === role ? [i] : []));
}
