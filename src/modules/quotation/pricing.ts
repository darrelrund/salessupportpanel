import type { PackagingCode } from "@/lib/odoo";

/**
 * Harga per baris Quotation (spesifikasi prototipe, "Aturan bisnis"):
 * - Harga PL per liter diambil dari database produk (Odoo) per family + variant.
 * - Isi kemasan: Pail 25 L, Drum 200 L, IBC 1.000 L.
 * - Initial price = harga PL per liter × isi kemasan (per kemasan).
 * - Final price = initial price × (1 − diskon %); subtotal = final price × qty.
 * Murni (tanpa I/O) supaya dipakai sama di form, server, RFQ, dan Penerimaan PO.
 */
export const PACKAGING_CODES = ["PAIL", "DRUM", "IBC"] as const satisfies readonly PackagingCode[];

export const PACKAGING_LITERS: Record<PackagingCode, number> = { PAIL: 25, DRUM: 200, IBC: 1000 };

export const PACKAGING_LABELS: Record<PackagingCode, string> = {
  PAIL: "Pail 25 L",
  DRUM: "Drum 200 L",
  IBC: "IBC 1.000 L",
};

export const isPackagingCode = (v: unknown): v is PackagingCode =>
  typeof v === "string" && (PACKAGING_CODES as readonly string[]).includes(v);

/** Harga awal per kemasan (Rupiah, dibulatkan). */
export function initialPrice(pricePerLiter: number, packaging: PackagingCode): number {
  return Math.round(pricePerLiter * PACKAGING_LITERS[packaging]);
}

/** Harga akhir per kemasan setelah diskon (%). */
export function finalPrice(initial: number, discountPct: number): number {
  return Math.round(initial * (1 - discountPct / 100));
}

export function lineSubtotal(final: number, qty: number): number {
  return Math.round(final * qty);
}

/** Berat untuk estimasi ongkir: liter × berat jenis × qty kemasan. */
export function lineWeightKg(packaging: PackagingCode, densityKgPerL: number, qty: number): number {
  return Math.round(PACKAGING_LITERS[packaging] * densityKgPerL * qty * 10) / 10;
}

/** PPN untuk Quotation Letter (11%). Total Quotation di aplikasi tetap sebelum PPN. */
export const VAT_RATE = 0.11;

export function withVat(totalBeforeVat: number) {
  const vat = Math.round(totalBeforeVat * VAT_RATE);
  return { subtotal: totalBeforeVat, vat, grandTotal: totalBeforeVat + vat };
}
