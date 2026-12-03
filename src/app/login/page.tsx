import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Masuk" };

const POINTS = [
  "Quotation dengan aturan TOP dan jalur approval otomatis",
  "Antrean tugas per peran, tanpa approve otomatis",
  "Penomoran dokumen dan jejak audit lengkap",
];

export default async function LoginPage() {
  if (await getCurrentUser()) redirect("/overview");
  return (
    <main className="grid min-h-screen lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <section className="hidden flex-col justify-between bg-side p-12 text-side-ink lg:flex">
        <div className="flex items-center gap-3">
          <div className="grid h-10 w-10 place-items-center rounded-[10px] bg-gradient-to-br from-[#2fa889] to-[#0e6b5a] text-xs font-bold tracking-wide text-white">
            GCI
          </div>
          <div>
            <div className="text-base font-bold text-white">Sales Support Hub</div>
            <div className="text-xs text-side-mute">PT Green Chemicals Indonesia</div>
          </div>
        </div>
        <div className="max-w-md">
          <h1 className="text-3xl leading-tight font-bold text-white">Satu tempat untuk penawaran, approval, dan jejaknya.</h1>
          <ul className="mt-6 space-y-3 text-[14.5px]">
            {POINTS.map((p) => (
              <li key={p} className="flex gap-3">
                <span aria-hidden="true" className="mt-[7px] h-1.5 w-1.5 flex-none rounded-full bg-[#3db89d]" />
                {p}
              </li>
            ))}
          </ul>
        </div>
        <p className="text-xs text-side-mute">Departemen Bisnis · SOP P-BIS revisi 202609</p>
      </section>

      <section className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <div className="grid h-9 w-9 place-items-center rounded-[9px] bg-gradient-to-br from-[#2fa889] to-[#0e6b5a] text-xs font-bold text-white">
              GCI
            </div>
            <div className="font-bold">Sales Support Hub</div>
          </div>
          <h2 className="text-2xl font-bold">Masuk</h2>
          <p className="mt-1 mb-6 text-[13.5px] text-mute">Gunakan akun kantor Anda.</p>
          <LoginForm />
          {process.env.NODE_ENV !== "production" && (
            <div className="mt-8 rounded-lg border border-dashed border-line p-3 text-xs text-mute">
              <div className="font-semibold text-ink">Akun development</div>
              sss@, leader.bisnis@, leader.ss@, cco@, ceo@greenchem.test · password <code>password123</code>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
