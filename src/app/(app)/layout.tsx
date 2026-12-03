import { requireUser } from "@/lib/auth";
import { getSideStack } from "@/lib/side-stack";
import { getTasks } from "@/lib/tasks";
import { ROLE_LABELS } from "@/lib/roles";
import { AppBar } from "@/components/shell/app-bar";
import { CockpitPanel } from "@/components/shell/cockpit-panel";
import { ContextBar } from "@/components/shell/context-bar";
import { InfoPanel } from "@/components/shell/info-panel";
import { StatusBar } from "@/components/shell/status-bar";
import { logoutAction } from "../login/actions";

/**
 * Layout gaya ERP: menu bar atas, Cockpit di kiri, konten di tengah, Dokumen & alarm di kanan, status bar di bawah.
 * Panel samping hanya di layar ≥ 1024 px; di HP navigasi lewat menu ☰.
 */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const tasks = await getTasks(user);
  const side = await getSideStack(user, tasks);
  const lateCount = tasks.filter((t) => t.sla?.state === "late").length;
  return (
    <div className="flex min-h-screen flex-col">
      <AppBar
        user={{ name: user.name, email: user.email, role: user.role, roleLabel: ROLE_LABELS[user.role] }}
        taskCount={tasks.length}
        lateCount={lateCount}
        alerts={side.alerts}
        alertTotal={side.alertTotal}
        logoutAction={logoutAction}
      />
      <div className="flex flex-1 items-start">
        <CockpitPanel taskCount={tasks.length} lateCount={lateCount} />
        <div className="flex min-w-0 flex-1 flex-col self-stretch">
          <ContextBar />
          <main className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col gap-4 px-4 pt-6 pb-12 sm:px-6 print:max-w-none print:p-0">{children}</main>
        </div>
        <InfoPanel openDocs={side.openDocs} alerts={side.alerts} alertTotal={side.alertTotal} />
      </div>
      <StatusBar userName={user.name} roleLabel={ROLE_LABELS[user.role]} />
    </div>
  );
}
