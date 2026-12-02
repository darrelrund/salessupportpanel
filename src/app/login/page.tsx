import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { LoginForm } from "./login-form";

export default async function LoginPage() {
  if (await getCurrentUser()) redirect("/tasks");
  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="text-xl font-semibold">Sales Support Hub</h1>
        <p className="mb-6 text-sm text-slate-500">Masuk dengan akun Anda.</p>
        <LoginForm />
        {process.env.NODE_ENV !== "production" && (
          <p className="mt-6 text-xs text-slate-500">
            Dev: sales@ / sss@ / leader.ss@ / leader.bisnis@greenchem.test, password <code>password123</code>
          </p>
        )}
      </div>
    </main>
  );
}
