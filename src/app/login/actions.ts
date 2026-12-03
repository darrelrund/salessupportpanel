"use server";

import { redirect } from "next/navigation";
import { login, logout } from "@/lib/auth";

export type LoginState = { error?: string };

export async function loginAction(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "");
  const password = String(formData.get("password") ?? "");
  if (!email || !password) return { error: "Email dan password wajib diisi." };
  if (!(await login(email, password))) return { error: "Email atau password salah." };
  redirect("/overview");
}

export async function logoutAction() {
  await logout();
  redirect("/login");
}
