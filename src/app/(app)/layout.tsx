import { requireUser } from "@/lib/auth";
import { getTasks } from "@/lib/tasks";
import { ROLE_LABELS } from "@/lib/roles";
import { Sidebar } from "@/components/shell/sidebar";
import { Topbar } from "@/components/shell/topbar";
import { logoutAction } from "../login/actions";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const tasks = await getTasks(user);
  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      <Sidebar
        userName={user.name}
        roleLabel={ROLE_LABELS[user.role]}
        taskCount={tasks.length}
        lateCount={tasks.filter((t) => t.sla?.state === "late").length}
        logoutAction={logoutAction}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar />
        <main className="mx-auto flex w-full max-w-[1280px] flex-col gap-4 px-4 pt-7 pb-12 sm:px-8">{children}</main>
      </div>
    </div>
  );
}
