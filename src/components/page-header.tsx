import Link from "next/link";

export function PageHeader({
  back,
  eyebrow,
  title,
  actions,
  children,
}: {
  /** Tombol kembali di atas judul, mis. ke daftar induk. */
  back?: { href: string; label: string };
  eyebrow?: React.ReactNode;
  title: React.ReactNode;
  actions?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4 pb-1.5">
      <div className="min-w-0">
        {back && (
          <Link
            href={back.href}
            className="-ml-2 mb-2 inline-flex min-h-8 items-center gap-1.5 rounded-md px-2 text-[13px] font-medium text-mute hover:bg-soft hover:text-ink"
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
              <path d="M15 18l-6-6 6-6" />
            </svg>
            {back.label}
          </Link>
        )}
        {eyebrow && <div className="text-[12.5px] font-medium text-acc">{eyebrow}</div>}
        <h1 className="mt-1 text-[clamp(22px,2.4vw,26px)] leading-tight font-bold">{title}</h1>
        {children && <div className="mt-1.5 text-[13.5px] text-mute">{children}</div>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}
