/**
 * Batang horizontal satu warna untuk membandingkan nilai dalam satu kolom tabel.
 * Satu seri, jadi tanpa legenda; angka tetap ditulis di sel sebelahnya (tabel = tampilan data).
 */
export function ValueBar({ value, max, label }: { value: number; max: number; label: string }) {
  const pct = max > 0 ? Math.max(2, (value / max) * 100) : 0;
  return (
    <div className="h-2 w-full min-w-24 rounded-full bg-soft" title={label} role="img" aria-label={label}>
      <div className="h-2 rounded-full bg-acc" style={{ width: `${pct}%` }} />
    </div>
  );
}
