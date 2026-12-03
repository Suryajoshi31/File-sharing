import FileUploadCard from "@/components/FileUploadCard";
import { UploadCloudIcon } from "@/components/Icons";

const HIGHLIGHTS = [
  "Drag & drop multi-file queue",
  "Custom link expiration",
  "Optional password protection",
];

export default function Home() {
  return (
    <div className="relative min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-[family-name:var(--font-geist-sans)] overflow-x-hidden">
      {/* Subtle decorative background glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 -top-40 -z-0 flex justify-center overflow-hidden blur-3xl"
      >
        <div className="h-72 w-[42rem] rounded-full bg-gradient-to-tr from-indigo-400/25 via-sky-400/20 to-purple-400/25 dark:from-indigo-500/20 dark:via-sky-500/10 dark:to-purple-500/20" />
      </div>

      {/* Top Navigation */}
      <header className="relative z-10 w-full max-w-5xl mx-auto px-6 py-5 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-sm shadow-indigo-600/30">
            <UploadCloudIcon className="w-5 h-5" />
          </div>
          <span className="text-lg font-semibold tracking-tight">DropVault</span>
        </div>

        <span className="text-xs font-medium px-2.5 py-1 rounded-full border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 text-slate-600 dark:text-slate-400">
          Fast File Sharing
        </span>
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 sm:px-6 py-8 sm:py-12">
        <div className="w-full max-w-xl">
          <div className="text-center mb-8">
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
              Share files in seconds
            </h1>
            <p className="mt-3 text-sm sm:text-base text-slate-600 dark:text-slate-400">
              Drop your files below to configure access rules and generate a
              shareable download link.
            </p>
          </div>

          <FileUploadCard />

          <ul className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-slate-500 dark:text-slate-400">
            {HIGHLIGHTS.map((item) => (
              <li key={item} className="flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-indigo-500" />
                {item}
              </li>
            ))}
          </ul>
        </div>
      </main>
    </div>
  );
}
