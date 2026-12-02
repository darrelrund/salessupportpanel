import "server-only";
import bcrypt from "bcryptjs";
import type { Role } from "@prisma/client";
import { redirect } from "next/navigation";
import { cache } from "react";
import { prisma } from "@/lib/db";
import { writeAudit } from "@/lib/audit";
import { UserFacingError } from "@/lib/errors";
import { getSession } from "./session";

export type CurrentUser = { id: string; name: string; email: string; role: Role };

export class AuthError extends UserFacingError {
  constructor(message = "Anda tidak memiliki akses untuk aksi ini.") {
    super(message);
    this.name = "AuthError";
  }
}

export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const session = await getSession();
  if (!session.userId) return null;
  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { id: true, name: true, email: true, role: true, active: true },
  });
  if (!user || !user.active) return null;
  return { id: user.id, name: user.name, email: user.email, role: user.role };
});

/** Untuk halaman: redirect ke /login jika belum login. */
export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

/** Untuk server action: lempar AuthError jika peran tidak sesuai. Selalu cek di server. */
export async function requireRole(...roles: Role[]): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) throw new AuthError("Sesi berakhir. Silakan login ulang.");
  if (roles.length > 0 && !roles.includes(user.role)) throw new AuthError();
  return user;
}

export async function login(email: string, password: string): Promise<boolean> {
  const user = await prisma.user.findUnique({ where: { email: email.trim().toLowerCase() } });
  const ok = !!user && user.active && (await bcrypt.compare(password, user.passwordHash));
  if (!ok || !user) return false;

  const session = await getSession();
  session.userId = user.id;
  await session.save();
  await prisma.$transaction((tx) =>
    writeAudit(tx, { actorId: user.id, action: "USER_LOGIN", entityType: "User", entityId: user.id }),
  );
  return true;
}

export async function logout(): Promise<void> {
  const session = await getSession();
  session.destroy();
}
