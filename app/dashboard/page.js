import { redirect } from "next/navigation";
import { getUserSharesList } from "@/backend/controllers/shareController";
import { getSessionUser } from "@/backend/lib/auth";
import DashboardClient from "@/frontend/components/DashboardClient";
import PageShell from "@/frontend/components/PageShell";

export const metadata = {
  title: "My Shares — DropVault",
  description: "Manage your uploaded files and shareable links.",
};

export default async function DashboardPage() {
  const user = await getSessionUser();
  if (!user) {
    redirect("/login");
  }

  const shares = await getUserSharesList(user.id);

  return (
    <PageShell user={user}>
      <DashboardClient initialShares={shares} />
    </PageShell>
  );
}
