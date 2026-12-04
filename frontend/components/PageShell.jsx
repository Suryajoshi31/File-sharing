import Navbar from "./Navbar";

/** Shared page shell with decorative background glow and top navbar. */
export default function PageShell({ user, children }) {
  return (
    <div className="relative min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-[family-name:var(--font-geist-sans)] overflow-x-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 -top-40 -z-0 flex justify-center overflow-hidden blur-3xl"
      >
        <div className="h-72 w-[42rem] rounded-full bg-gradient-to-tr from-indigo-400/25 via-sky-400/20 to-purple-400/25 dark:from-indigo-500/20 dark:via-sky-500/10 dark:to-purple-500/20" />
      </div>

      <Navbar user={user} />

      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 sm:px-6 py-8 sm:py-12">
        {children}
      </main>
    </div>
  );
}
