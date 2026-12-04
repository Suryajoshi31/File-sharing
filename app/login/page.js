import { redirect } from "next/navigation";
import AuthForm from "@/components/AuthForm";
import PageShell from "@/components/PageShell";
import { getSessionUser } from "@/lib/auth";

export const metadata = {
  title: "Log in — DropVault",
  description: "Sign in to your DropVault account.",
};

export default async function LoginPage() {
  const user = await getSessionUser();
  if (user) {
    redirect("/");
  }

  return (
    <PageShell user={null}>
      <div className="w-full max-w-md">
        <AuthForm mode="login" />
      </div>
    </PageShell>
  );
}
