"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { FolderIcon, LogOutIcon, UploadCloudIcon } from "./Icons";

/** Top navigation bar showing brand link and current auth actions. */
export default function Navbar({ user }) {
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);

  async function handleLogout() {
    setSigningOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <header className="relative z-10 w-full max-w-5xl mx-auto px-6 py-5 flex items-center justify-between gap-4">
      <Link href="/" className="flex items-center gap-2.5">
        <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-sm shadow-indigo-600/30">
          <UploadCloudIcon className="w-5 h-5" />
        </div>
        <span className="text-lg font-semibold tracking-tight text-slate-900 dark:text-white">
          DropVault
        </span>
      </Link>

      <nav className="flex items-center gap-2.5">
        {user ? (
          <>
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800/70 transition-colors"
            >
              <FolderIcon className="w-4 h-4" />
              My Shares
            </Link>
            <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 text-xs font-medium text-slate-700 dark:text-slate-200">
              <span className="w-5 h-5 rounded-full bg-indigo-600 text-white flex items-center justify-center text-[11px] font-semibold uppercase">
                {(user.name || user.email || "U")[0]}
              </span>
              <span className="max-w-[160px] truncate">
                {user.name || user.email}
              </span>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              disabled={signingOut}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 hover:bg-slate-100 dark:hover:bg-slate-800 px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 transition-colors cursor-pointer disabled:opacity-60"
            >
              <LogOutIcon className="w-4 h-4" />
              {signingOut ? "Signing out..." : "Sign out"}
            </button>
          </>
        ) : (
          <>
            <Link
              href="/login"
              className="rounded-xl px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800/70 transition-colors"
            >
              Log in
            </Link>
            <Link
              href="/register"
              className="rounded-xl bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 text-white px-3.5 py-2 text-xs sm:text-sm font-medium transition-colors shadow-sm shadow-indigo-600/25"
            >
              Create account
            </Link>
          </>
        )}
      </nav>
    </header>
  );
}
