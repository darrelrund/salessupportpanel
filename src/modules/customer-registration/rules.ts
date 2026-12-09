import type { Role } from "@prisma/client";
import type { RegistrationData } from "./schema";

/**
 * Pendaftaran customer baru (SOP P-BIS-06):
 * SSS mengisi dari form & dokumen legal customer → Leader SS (lengkapi, kirim ke Finance) → Finance (proses).
 * Setelah disetujui, Leader SS menyimpan data customer di Odoo (langkah manual, ≤ 1 minggu).
 * TOP kredit untuk customer baru tetap butuh Pengajuan Credit Limit oleh Sales (dokumen terpisah).
 */
export const REGISTRATION_CHAIN: readonly Role[] = ["LEADER_SS", "FINANCE"];

/** Kekurangan yang harus dilengkapi sebelum pendaftaran bisa diajukan. Kosong = lengkap. */
export function registrationGaps(d: RegistrationData): string[] {
  const gaps: string[] = [];
  if (!d.npwp) gaps.push("Nomor NPWP belum diisi");
  if (!d.nib) gaps.push("Nomor NIB belum diisi");
  if (!d.documents.npwp) gaps.push("Dokumen NPWP belum diterima");
  if (!d.documents.nib) gaps.push("Dokumen NIB belum diterima");
  if (d.pkp && !d.documents.sppkp) gaps.push("Dokumen SPPKP belum diterima (customer PKP)");
  if (d.ocrFields.length > 0 && !d.ocrVerified) gaps.push("Isian hasil OCR belum dicocokkan dengan dokumen asli");
  return gaps;
}
