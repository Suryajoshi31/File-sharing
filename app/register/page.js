import { redirect } from "next/navigation";
import AuthForm from "@/frontend/components/AuthForm";
import PageShell from "@/frontend/components/PageShell";
import { getSessionUser } from "@/backend/lib/auth";

export const metadata = {
  title: "Create account — DropVault",
  description: "Create a new DropVault account.",
};

export default async function RegisterPage() {
  const user = await getSessionUser();
  if (user) {
    redirect("/");
  }

  return (
    <PageShell user={null}>
      <div className="w-full max-w-md">
        <AuthForm mode="register" />
      </div>
    </PageShell>
  );
}
