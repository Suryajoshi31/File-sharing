import { getShareViewState } from "@/backend/controllers/shareController";
import { getSessionUser } from "@/backend/lib/auth";
import PageShell from "@/frontend/components/PageShell";
import ShareDownloadCard from "@/frontend/components/ShareDownloadCard";

export const metadata = {
  title: "Download Shared Files — DropVault",
  description: "View and download files shared via DropVault.",
};

export default async function SharePage({ params }) {
  const { id } = await params;
  const [user, initialView] = await Promise.all([
    getSessionUser(),
    getShareViewState(id),
  ]);

  return (
    <PageShell user={user}>
      <div className="w-full max-w-xl">
        <ShareDownloadCard initialView={initialView} />
      </div>
    </PageShell>
  );
}
