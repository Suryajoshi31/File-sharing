"use client";

import Link from "next/link";
import { useState } from "react";
import { formatBytes, formatExpiryDate } from "@/frontend/lib/format";
import {
  CheckIcon,
  CopyIcon,
  ExternalLinkIcon,
  FolderIcon,
  LockIcon,
  TrashIcon,
} from "./Icons";

/** Interactive dashboard list for managing shares owned by the logged-in user. */
export default function DashboardClient({ initialShares }) {
  const [shares, setShares] = useState(initialShares);
  const [copiedId, setCopiedId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [error, setError] = useState("");

  async function handleCopy(shareId) {
    if (typeof window === "undefined" || typeof navigator === "undefined") {
      return;
    }
    const url = `${window.location.origin}/share/${shareId}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(shareId);
      setTimeout(() => setCopiedId((prev) => (prev === shareId ? null : prev)), 2000);
    } catch {
      setError("Could not copy link automatically.");
    }
  }

  async function handleDelete(shareId) {
    setError("");
    setDeletingId(shareId);
    try {
      const res = await fetch(`/api/shares/${shareId}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data?.error || "Unable to delete share.");
        return;
      }
      setShares((prev) => prev.filter((item) => item.shareId !== shareId));
    } catch {
      setError("Network error while deleting share.");
    } finally {
      setDeletingId(null);
    }
  }

  const totalStorage = shares.reduce((sum, s) => sum + (s.totalSize || 0), 0);
  const activeCount = shares.filter(
    (s) => !s.isExpired && !s.isLimitReached
  ).length;

  return (
    <div className="w-full max-w-4xl space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            My Shares
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {activeCount} active {activeCount === 1 ? "link" : "links"} &middot;{" "}
            {shares.length} total &middot; {formatBytes(totalStorage)} stored
          </p>
        </div>
        <Link
          href="/"
          className="inline-flex items-center justify-center rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium px-4 py-2.5 transition-colors shadow-sm shadow-indigo-600/25"
        >
          New upload
        </Link>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 dark:border-rose-900/70 bg-rose-50 dark:bg-rose-950/40 px-4 py-2.5 text-sm text-rose-700 dark:text-rose-300"
        >
          {error}
        </div>
      )}

      {shares.length === 0 ? (
        <section className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur p-10 text-center shadow-lg shadow-slate-900/5">
          <div className="w-12 h-12 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mx-auto mb-4">
            <FolderIcon className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            No shared files yet
          </h2>
          <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
            Upload files while signed in and they will appear here for easy link
            copying and revocation.
          </p>
          <Link
            href="/"
            className="mt-6 inline-flex items-center justify-center rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium px-5 py-2.5 transition-colors"
          >
            Upload your first file
          </Link>
        </section>
      ) : (
        <ul className="space-y-3">
          {shares.map((share) => {
            const firstFilename = share.files[0]?.filename || "Shared files";
            const extraCount = share.files.length - 1;
            const statusBadge = share.isExpired
              ? {
                  label: "Expired",
                  cls: "bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-400",
                }
              : share.isLimitReached
                ? {
                    label: "Limit reached",
                    cls: "bg-amber-500/10 text-amber-700 dark:text-amber-400",
                  }
                : {
                    label: "Active",
                    cls: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
                  };

            return (
              <li
                key={share.shareId}
                className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur p-4 sm:p-5 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
              >
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white truncate max-w-xs sm:max-w-md">
                      {firstFilename}
                      {extraCount > 0 ? ` (+${extraCount} more)` : ""}
                    </span>
                    <span
                      className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${statusBadge.cls}`}
                    >
                      {statusBadge.label}
                    </span>
                    {share.passwordProtected && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-700 dark:text-indigo-300">
                        <LockIcon className="w-3 h-3" />
                        Protected
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {formatBytes(share.totalSize)} &middot; Downloads:{" "}
                    {share.downloadCount}
                    {share.maxDownloads !== null
                      ? ` / ${share.maxDownloads}`
                      : " / ∞"}{" "}
                    &middot; Expires {formatExpiryDate(share.expiresAt)}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleCopy(share.shareId)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 hover:bg-slate-100 dark:hover:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                  >
                    {copiedId === share.shareId ? (
                      <>
                        <CheckIcon className="w-3.5 h-3.5 text-emerald-500" />
                        Copied
                      </>
                    ) : (
                      <>
                        <CopyIcon className="w-3.5 h-3.5" />
                        Copy link
                      </>
                    )}
                  </button>

                  <Link
                    href={`/share/${share.shareId}`}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 hover:bg-slate-100 dark:hover:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors"
                  >
                    <ExternalLinkIcon className="w-3.5 h-3.5" />
                    Open
                  </Link>

                  <button
                    type="button"
                    disabled={deletingId === share.shareId}
                    onClick={() => handleDelete(share.shareId)}
                    aria-label={`Delete share ${share.shareId}`}
                    className="inline-flex items-center gap-1 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/30 hover:bg-rose-100 dark:hover:bg-rose-900/50 px-3 py-1.5 text-xs font-medium text-rose-700 dark:text-rose-300 transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <TrashIcon className="w-3.5 h-3.5" />
                    {deletingId === share.shareId ? "Deleting..." : "Delete"}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
