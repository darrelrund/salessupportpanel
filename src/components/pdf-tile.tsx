/** Placeholder lampiran PDF (tanpa pratinjau gambar). Dipakai di form dan halaman detail. */
export function PdfTile({ className = "h-36" }: { className?: string }) {
  return (
    <span className={`flex w-full flex-col items-center justify-center gap-1 text-mute ${className}`}>
      <svg aria-hidden="true" viewBox="0 0 24 24" className="h-9 w-9" fill="none" stroke="currentColor" strokeWidth="1.5">
        <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5Z" strokeLinejoin="round" />
        <path d="M14 3v5h5" strokeLinejoin="round" />
      </svg>
      <span className="text-xs font-semibold tracking-wide">PDF · klik untuk membuka</span>
    </span>
  );
}
