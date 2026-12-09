"use client";

/** Tombol cetak (dialog cetak browser; pilih "Simpan sebagai PDF" untuk file PDF). */
export function PrintButton({ label = "Cetak" }: { label?: string }) {
  return (
    <button type="button" className="btn btn-primary" onClick={() => window.print()}>
      {label}
    </button>
  );
}
