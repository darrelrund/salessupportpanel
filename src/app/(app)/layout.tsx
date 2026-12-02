import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { ROLE_LABELS } from "@/lib/roles";
import { logoutAction } from "../login/actions";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  return (
    <div className="min-h-screen">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <Link href="/tasks" className="font-semibold text-emerald-700">
            Sales Support Hub
          </Link>
          <nav className="flex gap-4 text-sm">
            <Link href="/tasks" className="hover:underline">Antrean Tugas</Link>
            <Link href="/quotations" className="hover:underline">Penawaran (SPH)</Link>
            {user.role === "SALES" && (
              <Link href="/quotations/new" className="hover:underline">+ Buat SPH</Link>
            )}
          </nav>
          <div className="ml-auto flex items-center gap-3 text-sm">
            <span>
              {user.name} · <span className="text-slate-500">{ROLE_LABELS[user.role]}</span>
            </span>
            <form action={logoutAction}>
              <button className="text-slate-500 hover:text-slate-900 hover:underline">Keluar</button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>
    </div>
  );
}
