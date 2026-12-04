"use client";

import Link from "next/link";
import { useState } from "react";
import {
  formatBytes,
  formatExpiryDate,
  getFileBadge,
} from "@/frontend/lib/format";
import {
  DownloadIcon,
  EyeIcon,
  FileIcon,
  LockIcon,
  UploadCloudIcon,
} from "./Icons";

function StatusUnavailableCard({ title, message }) {
  return (
    <section className="w-full rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur shadow-xl shadow-slate-900/5 dark:shadow-black/30 p-6 sm:p-8 text-center">
      <div className="w-12 h-12 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 flex items-center justify-center mx-auto mb-4">
        <UploadCloudIcon className="w-6 h-6" />
      </div>
      <h1 className="text-xl font-semibold text-slate-900 dark:text-white">
        {title}
      </h1>
      <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
        {message}
      </p>
      <Link
        href="/"
        className="mt-6 inline-flex items-center justify-center rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium px-5 py-2.5 transition-colors"
      >
        Upload new files
      </Link>
    </section>
  );
}

/** Public share view supporting password unlock and GridFS file downloads. */
export default function ShareDownloadCard({ initialView }) {
  const [view, setView] = useState(initialView);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [unlocking, setUnlocking] = useState(false);
  const [error, setError] = useState("");

  async function refreshMetadata(shareId) {
    try {
      const res = await fetch(`/api/shares/${shareId}`, { cache: "no-store" });
      if (res.status === 404) {
        setView({ status: "not_found" });
        return;
      }
      if (res.status === 410) {
        const data = await res.json().catch(() => ({}));
        setView({
          status: data?.error?.includes("limit") ? "limit_reached" : "expired",
        });
        return;
      }
      if (res.ok) {
        const data = await res.json();
        setView(data);
      }
    } catch {
      // Keep current view on transient network error
    }
  }

  async function handleUnlock(event) {
    event.preventDefault();
    if (!password.trim()) {
      setError("Please enter the share password.");
      return;
    }

    setError("");
    setUnlocking(true);
    try {
      const res = await fetch(`/api/shares/${view.shareId}/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error || "Incorrect password.");
        setUnlocking(false);
        return;
      }

      await refreshMetadata(view.shareId);
    } catch {
      setError("Network error while verifying password.");
    } finally {
      setUnlocking(false);
    }
  }

  if (view.status === "not_found") {
    return (
      <StatusUnavailableCard
        title="Share link not found"
        message="This link may be invalid or may have been deleted by its owner."
      />
    );
  }

  if (view.status === "expired") {
    return (
      <StatusUnavailableCard
        title="This share link has expired"
        message="The expiration time for these files has passed and they are no longer available."
      />
    );
  }

  if (view.status === "limit_reached") {
    return (
      <StatusUnavailableCard
        title="Download limit reached"
        message="This share has reached the maximum number of downloads allowed by the sender."
      />
    );
  }

  if (view.status === "locked") {
    return (
      <section className="w-full rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur shadow-xl shadow-slate-900/5 dark:shadow-black/30 p-6 sm:p-8">
        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-12 h-12 rounded-full bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mb-4">
            <LockIcon className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-semibold text-slate-900 dark:text-white">
            Password required
          </h1>
          <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
            {view.fileCount} {view.fileCount === 1 ? "file" : "files"} (
            {formatBytes(view.totalSize)}) &middot; Expires{" "}
            {formatExpiryDate(view.expiresAt)}
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-rose-200 dark:border-rose-900/70 bg-rose-50 dark:bg-rose-950/40 px-4 py-2.5 text-sm text-rose-700 dark:text-rose-300"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleUnlock} className="space-y-4">
          <div className="relative">
            <input
              type={showPassword ? "text" : "password"}
              value={password}
              disabled={unlocking}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter share password"
              aria-label="Share password"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 pl-3.5 pr-10 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-60"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
              className="absolute inset-y-0 right-0 px-3 flex items-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
            >
              <EyeIcon off={showPassword} className="w-4 h-4" />
            </button>
          </div>

          <button
            type="submit"
            disabled={unlocking}
            className="w-full rounded-xl bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 disabled:opacity-60 text-white text-sm sm:text-base font-medium py-2.5 px-5 transition-colors cursor-pointer"
          >
            {unlocking ? "Verifying..." : "Unlock files"}
          </button>
        </form>
      </section>
    );
  }

  const share = view.share;
  const remainingDownloads =
    share.maxDownloads === null
      ? "Unlimited downloads"
      : `${Math.max(share.maxDownloads - share.downloadCount, 0)} of ${share.maxDownloads} downloads left`;

  return (
    <section className="w-full rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur shadow-xl shadow-slate-900/5 dark:shadow-black/30 p-6 sm:p-8">
      <div className="mb-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Shared Files
          </h1>
          <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-400">
            {remainingDownloads}
          </span>
        </div>
        <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
          {share.files.length} {share.files.length === 1 ? "file" : "files"} (
          {formatBytes(share.totalSize)}) &middot; Expires{" "}
          {formatExpiryDate(share.expiresAt)}
        </p>
      </div>

      <ul className="divide-y divide-slate-200/80 dark:divide-slate-800 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40">
        {share.files.map((file) => (
          <li
            key={file.fileId}
            className="flex items-center justify-between gap-3 px-4 py-3"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-lg bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex flex-col items-center justify-center shrink-0">
                <FileIcon className="w-4 h-4" />
                <span className="text-[9px] font-bold leading-none mt-0.5">
                  {getFileBadge(file.filename, file.contentType)}
                </span>
              </div>
              <div className="min-w-0">
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                  {file.filename}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {formatBytes(file.size)}
                </p>
              </div>
            </div>

            <a
              href={`/api/shares/${share.shareId}/download?fileId=${encodeURIComponent(
                file.fileId
              )}`}
              onClick={() => {
                setTimeout(() => refreshMetadata(share.shareId), 900);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 text-white text-xs sm:text-sm font-medium px-3.5 py-2 transition-colors shrink-0"
            >
              <DownloadIcon className="w-4 h-4" />
              Download
            </a>
          </li>
        ))}
      </ul>

      <div className="mt-6 text-center">
        <Link
          href="/"
          className="text-sm font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
        >
          Share your own files
        </Link>
      </div>
    </section>
  );
}
