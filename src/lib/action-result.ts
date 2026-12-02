import { UserFacingError } from "@/lib/errors";

export type ActionResult = { ok: true } | { ok: false; error: string };

/** Ubah error menjadi pesan untuk UI. Hanya UserFacingError yang pesannya ditampilkan apa adanya. */
export function toActionError(e: unknown): ActionResult {
  if (e instanceof UserFacingError) return { ok: false, error: e.message };
  console.error(e);
  return { ok: false, error: "Terjadi kesalahan pada server. Coba lagi." };
}
