import Link from "next/link";

/** Tombol "Detail →" di kolom terakhir tabel daftar. */
export function DetailLink({ href, label }: { href: string; label?: string }) {
  return (
    <Link href={href} className="btn btn-sm" aria-label={label ? `Detail ${label}` : undefined}>
      Detail
      <svg aria-hidden="true" viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
        <path d="M5 12h14M13 6l6 6-6 6" />
      </svg>
    </Link>
  );
}
