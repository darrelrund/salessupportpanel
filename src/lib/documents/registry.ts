import type { DocumentStatus, DocumentType, Role } from "@prisma/client";
import { SLA_RULES, type SlaRule } from "@/lib/sla";
import { FORMS } from "@/modules/forms/definitions";

/**
 * Konfigurasi per jenis dokumen approval: rute UI, siapa yang membuat, dan langkah manual setelah approval
 * (flowchart SOP: "Kirim ke customer / PPIC" lalu "Simpan ≤ 1 minggu" di DMS atau Odoo).
 * Langkah setelah approval selalu diklik personel. Sistem tidak mengirim apa pun sendiri.
 */
type FollowupConfig = {
  /** Teks di antrean tugas. */
  todo: string;
  /** Label tombol. */
  action: string;
  /** Label status setelah selesai (pendek, untuk pill). */
  done: string;
  /** "creator" = pembuat dokumen; selain itu peran yang mengerjakan. */
  by: "creator" | Role;
};

export type DocTypeConfig = {
  label: string;
  basePath: string;
  creatorRoles: Role[];
  send?: FollowupConfig;
  archive: FollowupConfig;
};

/** Formulir online (Tahap B): setelah disetujui hanya disimpan di DMS oleh pembuatnya (klik manual). */
const FORM_DOC_TYPES = Object.fromEntries(
  FORMS.map((f) => [
    f.type,
    {
      label: f.title,
      basePath: `/forms/${f.code}`,
      creatorRoles: [...f.creatorRoles],
      archive: { todo: "Simpan formulir di DMS", action: "Tandai sudah disimpan di DMS", done: "Diarsipkan", by: "creator" },
    } satisfies DocTypeConfig,
  ]),
) as Record<(typeof FORMS)[number]["type"], DocTypeConfig>;

export const DOC_TYPES: Record<DocumentType, DocTypeConfig> = {
  ...FORM_DOC_TYPES,
  QUOTATION: {
    label: "Quotation",
    basePath: "/quotations",
    creatorRoles: ["SSS"],
    send: { todo: "Kirim Quotation ke customer", action: "Tandai terkirim ke customer", done: "Terkirim", by: "creator" },
    archive: { todo: "Simpan di DMS", action: "Tandai sudah disimpan di DMS", done: "Diarsipkan", by: "creator" },
  },
  CREDIT_LIMIT: {
    label: "Pengajuan Credit Limit",
    basePath: "/credit-limits",
    creatorRoles: ["SALES"],
    archive: { todo: "Simpan credit limit di Odoo", action: "Tandai sudah disimpan di Odoo", done: "Tersimpan di Odoo", by: "LEADER_SS" },
  },
  CUSTOMER_REGISTRATION: {
    label: "Pendaftaran Customer",
    basePath: "/customer-registrations",
    creatorRoles: ["SSS"],
    archive: { todo: "Simpan data customer di Odoo", action: "Tandai sudah disimpan di Odoo", done: "Tersimpan di Odoo", by: "LEADER_SS" },
  },
  PURCHASE_ORDER: {
    label: "Penerimaan PO",
    basePath: "/purchase-orders",
    creatorRoles: ["SSS"],
    send: {
      todo: "Kirim PO ke PPIC & balas customer",
      action: "Tandai terkirim ke PPIC & customer",
      done: "Terkirim ke PPIC",
      by: "creator",
    },
    archive: { todo: "Simpan PO (DMS)", action: "Tandai sudah diarsip", done: "Diarsipkan", by: "creator" },
  },
};

export function documentHref(doc: { type: DocumentType; id: string }): string {
  return `${DOC_TYPES[doc.type].basePath}/${doc.id}`;
}

export type FollowupStep = "SEND" | "ARCHIVE";

export type FollowupDoc = {
  type: DocumentType;
  status: DocumentStatus;
  createdById: string;
  approvedAt: Date | null;
  sentAt: Date | null;
  archivedAt: Date | null;
};

/** Langkah berikutnya setelah approval, atau null bila belum disetujui / sudah selesai semua. */
export function nextFollowup(doc: Pick<FollowupDoc, "type" | "status" | "sentAt" | "archivedAt">): FollowupStep | null {
  if (doc.status !== "APPROVED") return null;
  if (DOC_TYPES[doc.type].send && !doc.sentAt) return "SEND";
  if (!doc.archivedAt) return "ARCHIVE";
  return null;
}

export function followupConfig(type: DocumentType, step: FollowupStep): FollowupConfig {
  const cfg = DOC_TYPES[type];
  const c = step === "SEND" ? cfg.send : cfg.archive;
  if (!c) throw new Error(`Langkah ${step} tidak berlaku untuk ${type}`);
  return c;
}

/** Siapa yang boleh mengerjakan langkah setelah approval ini. Dicek di server. */
export function canDoFollowup(doc: FollowupDoc, actor: { id: string; role: Role }, step: FollowupStep): boolean {
  if (nextFollowup(doc) !== step) return false;
  const by = followupConfig(doc.type, step).by;
  return by === "creator" ? doc.createdById === actor.id : actor.role === by;
}

export function followupSla(step: FollowupStep): SlaRule {
  return step === "SEND" ? SLA_RULES.send : SLA_RULES.archive;
}

/** Titik mulai SLA langkah setelah approval. */
export function followupStart(doc: Pick<FollowupDoc, "approvedAt" | "sentAt">, step: FollowupStep): Date | null {
  return step === "SEND" ? doc.approvedAt : (doc.sentAt ?? doc.approvedAt);
}

/** Label status lengkap: setelah APPROVED, tampilkan tahap kirim/arsip. */
export function lifecycleLabel(doc: Pick<FollowupDoc, "type" | "status" | "sentAt" | "archivedAt">): string | null {
  if (doc.status !== "APPROVED") return null;
  const cfg = DOC_TYPES[doc.type];
  if (doc.archivedAt) return cfg.archive.done;
  if (cfg.send && doc.sentAt) return cfg.send.done;
  return null;
}
