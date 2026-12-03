/** Normalisasi untuk pencarian: huruf kecil, tanpa titik/strip/garis miring (NPWP & nomor dokumen). */
export function normalizeSearch(s: string): string {
  return s.toLowerCase().replace(/[.\-/_]+/g, "").replace(/\s+/g, " ").trim();
}

/** Semua kata pada `query` harus muncul di salah satu field (urutan bebas). */
export function matchesQuery(fields: readonly (string | null | undefined)[], query: string): boolean {
  const tokens = normalizeSearch(query).split(" ").filter(Boolean);
  if (tokens.length === 0) return false;
  const hay = normalizeSearch(fields.filter(Boolean).join(" "));
  return tokens.every((t) => hay.includes(t));
}
