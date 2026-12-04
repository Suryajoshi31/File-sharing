import FileUploadCard from "@/frontend/components/FileUploadCard";
import PageShell from "@/frontend/components/PageShell";
import { getSessionUser } from "@/backend/lib/auth";

const HIGHLIGHTS = [
  "Drag & drop multi-file queue",
  "Custom link expiration",
  "Optional password protection",
];

export default async function Home() {
  const user = await getSessionUser();

  return (
    <PageShell user={user}>
      <div className="w-full max-w-xl">
        <div className="text-center mb-8">
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
            Share files in seconds
          </h1>
          <p className="mt-3 text-sm sm:text-base text-slate-600 dark:text-slate-400">
            {user
              ? `Welcome back, ${user.name || user.email}. Drop your files below to generate a shareable link.`
              : "Drop your files below to configure access rules and generate a shareable download link."}
          </p>
        </div>

        <FileUploadCard isAuthenticated={Boolean(user)} />

        <ul className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-slate-500 dark:text-slate-400">
          {HIGHLIGHTS.map((item) => (
            <li key={item} className="flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-indigo-500" />
              {item}
            </li>
          ))}
        </ul>
      </div>
    </PageShell>
  );
}
