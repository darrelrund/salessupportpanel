/** Navigasi rekaman ala SAP (⏮ ◀ ▶ ⏭): posisi dokumen aktif dalam urutan halaman daftarnya. Murni. */
export type RecordNav = {
  /** Nama section, mis. "Quotation". */
  label: string;
  /** Posisi 1-based dokumen aktif; null bila sedang di halaman daftar. */
  index: number | null;
  total: number;
  first: string | null;
  prev: string | null;
  next: string | null;
  last: string | null;
};

export function recordPosition(label: string, base: string, ids: readonly string[], currentId: string | null): RecordNav {
  const href = (id: string | undefined) => (id ? `${base}/${id}` : null);
  const i = currentId ? ids.indexOf(currentId) : -1;
  const found = i >= 0;
  return {
    label,
    index: found ? i + 1 : null,
    total: ids.length,
    first: found && i === 0 ? null : href(ids[0]),
    prev: found ? href(ids[i - 1]) : null,
    next: found ? href(ids[i + 1]) : null,
    last: found && i === ids.length - 1 ? null : href(ids[ids.length - 1]),
  };
}

/** Pecah path menjadi section + id detail. "/quotations/abc" → { base: "/quotations", id: "abc" }. */
export function parseRecordPath(path: string): { base: string; id: string | null } | null {
  // Formulir punya section dua tingkat: "/forms/pcl/abc" → { base: "/forms/pcl", id: "abc" }.
  const m = path.match(/^(\/forms\/[a-z-]+|\/[a-z-]+)(?:\/([^/]+))?(?:\/edit)?\/?$/);
  if (!m) return null;
  const id = m[2] ?? null;
  return { base: m[1]!, id: id === "new" ? null : id };
}
