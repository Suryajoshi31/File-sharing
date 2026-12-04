"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { formatBytes, getFileBadge } from "@/frontend/lib/format";
import {
  CheckIcon,
  CopyIcon,
  ExternalLinkIcon,
  EyeIcon,
  FileIcon,
  LockIcon,
  TrashIcon,
  UploadCloudIcon,
} from "./Icons";

const MAX_FILE_SIZE_BYTES = 100 * 1024 * 1024; // 100 MB per file
const MAX_FILES = 10;

const EXPIRATION_OPTIONS = [
  { value: "1h", label: "1 hour" },
  { value: "24h", label: "24 hours" },
  { value: "7d", label: "7 days" },
  { value: "30d", label: "30 days" },
];

const DOWNLOAD_LIMIT_OPTIONS = [
  { value: "unlimited", label: "Unlimited" },
  { value: "1", label: "1 download" },
  { value: "5", label: "5 downloads" },
  { value: "10", label: "10 downloads" },
];

/** Interactive file upload card connected to the MongoDB GridFS share API. */
export default function FileUploadCard({ isAuthenticated = false }) {
  const fileInputRef = useRef(null);
  const xhrRef = useRef(null);
  const itemsRef = useRef([]);

  const [items, setItems] = useState([]);
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState("");

  const [expiration, setExpiration] = useState("24h");
  const [downloadLimit, setDownloadLimit] = useState("unlimited");
  const [passwordEnabled, setPasswordEnabled] = useState(false);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [uploadState, setUploadState] = useState("idle"); // "idle" | "uploading" | "done"
  const [progress, setProgress] = useState(0);
  const [createdShare, setCreatedShare] = useState(null);
  const [shareUrl, setShareUrl] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  useEffect(() => {
    return () => {
      if (xhrRef.current) {
        xhrRef.current.abort();
      }
      itemsRef.current.forEach((item) => {
        if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
      });
    };
  }, []);

  const totalSize = useMemo(
    () => items.reduce((sum, item) => sum + item.file.size, 0),
    [items]
  );

  function addFiles(fileList) {
    const incoming = Array.from(fileList || []);
    if (incoming.length === 0) return;

    setError("");
    const rejected = [];
    const nextItems = [...items];

    for (const file of incoming) {
      if (nextItems.length >= MAX_FILES) {
        rejected.push(`Maximum of ${MAX_FILES} files allowed per share.`);
        break;
      }

      if (file.size <= 0) {
        rejected.push(`"${file.name}" is empty and cannot be uploaded.`);
        continue;
      }

      if (file.size > MAX_FILE_SIZE_BYTES) {
        rejected.push(
          `"${file.name}" exceeds the ${formatBytes(MAX_FILE_SIZE_BYTES)} limit.`
        );
        continue;
      }

      const duplicate = nextItems.some(
        (existing) =>
          existing.file.name === file.name &&
          existing.file.size === file.size &&
          existing.file.lastModified === file.lastModified
      );
      if (duplicate) continue;

      const previewUrl = file.type.startsWith("image/")
        ? URL.createObjectURL(file)
        : null;

      nextItems.push({
        id: `${file.name}-${file.size}-${file.lastModified}-${Math.random()
          .toString(36)
          .slice(2, 7)}`,
        file,
        previewUrl,
      });
    }

    if (rejected.length > 0) {
      setError(rejected[0]);
    }
    setItems(nextItems);
  }

  function removeItem(id) {
    setItems((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((item) => item.id !== id);
    });
    setError("");
  }

  function clearAll() {
    items.forEach((item) => {
      if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
    });
    setItems([]);
    setError("");
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  function handleReset() {
    if (xhrRef.current) {
      xhrRef.current.abort();
      xhrRef.current = null;
    }
    clearAll();
    setUploadState("idle");
    setProgress(0);
    setCreatedShare(null);
    setShareUrl("");
    setCopied(false);
    setPassword("");
    setPasswordEnabled(false);
  }

  function handleDrop(event) {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(false);
    if (uploadState === "uploading") return;
    addFiles(event.dataTransfer.files);
  }

  function handleDragOver(event) {
    event.preventDefault();
    event.stopPropagation();
    if (!isDragging && uploadState !== "uploading") {
      setIsDragging(true);
    }
  }

  function handleDragLeave(event) {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(false);
  }

  function handleStartUpload() {
    if (items.length === 0) {
      setError("Select at least one file to upload.");
      return;
    }
    if (passwordEnabled && password.trim().length < 4) {
      setError("Password must be at least 4 characters.");
      return;
    }

    setError("");
    setUploadState("uploading");
    setProgress(2);

    const formData = new FormData();
    items.forEach((item) => formData.append("files", item.file));
    formData.append("expiration", expiration);
    formData.append("downloadLimit", downloadLimit);
    if (passwordEnabled && password.trim()) {
      formData.append("password", password.trim());
    }

    const xhr = new XMLHttpRequest();
    xhrRef.current = xhr;
    xhr.open("POST", "/api/shares");

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        const pct = Math.min(Math.round((event.loaded / event.total) * 95), 95);
        setProgress(Math.max(pct, 5));
      }
    };

    xhr.onload = () => {
      xhrRef.current = null;
      let data = {};
      try {
        data = JSON.parse(xhr.responseText || "{}");
      } catch {
        data = {};
      }

      if (xhr.status >= 200 && xhr.status < 300 && data?.share?.shareId) {
        const origin =
          typeof window !== "undefined" ? window.location.origin : "";
        setProgress(100);
        setCreatedShare(data.share);
        setShareUrl(`${origin}/share/${data.share.shareId}`);
        setUploadState("done");
      } else {
        setError(data?.error || "Upload failed. Please try again.");
        setUploadState("idle");
        setProgress(0);
      }
    };

    xhr.onerror = () => {
      xhrRef.current = null;
      setError("Network error while uploading files.");
      setUploadState("idle");
      setProgress(0);
    };

    xhr.onabort = () => {
      xhrRef.current = null;
      setUploadState("idle");
      setProgress(0);
    };

    xhr.send(formData);
  }

  async function handleCopyLink() {
    if (!shareUrl || typeof navigator === "undefined") return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Could not copy automatically. Please copy the link manually.");
    }
  }

  if (uploadState === "done" && createdShare) {
    const expiryLabel =
      EXPIRATION_OPTIONS.find((opt) => opt.value === expiration)?.label ||
      expiration;
    const limitLabel =
      DOWNLOAD_LIMIT_OPTIONS.find((opt) => opt.value === downloadLimit)
        ?.label || downloadLimit;

    return (
      <section className="w-full rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur shadow-xl shadow-slate-900/5 dark:shadow-black/30 p-6 sm:p-8">
        <div className="flex flex-col items-center text-center">
          <div className="w-12 h-12 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-4">
            <CheckIcon className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
            Your files are ready to share
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {createdShare.files.length}{" "}
            {createdShare.files.length === 1 ? "file" : "files"} (
            {formatBytes(createdShare.totalSize)}) &middot; Expires in{" "}
            {expiryLabel} &middot; {limitLabel}
            {createdShare.passwordProtected ? " · Password protected" : ""}
          </p>

          <div className="mt-6 w-full flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              readOnly
              value={shareUrl}
              aria-label="Generated share link"
              onClick={(e) => e.target.select()}
              className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm font-mono text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 text-white text-sm font-medium px-4 py-2.5 transition-colors cursor-pointer"
            >
              {copied ? (
                <>
                  <CheckIcon className="w-4 h-4" />
                  Copied
                </>
              ) : (
                <>
                  <CopyIcon className="w-4 h-4" />
                  Copy link
                </>
              )}
            </button>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-4 text-sm">
            <Link
              href={`/share/${createdShare.shareId}`}
              className="inline-flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-200 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
            >
              <ExternalLinkIcon className="w-4 h-4" />
              Open share page
            </Link>
            {isAuthenticated && (
              <Link
                href="/dashboard"
                className="font-medium text-slate-700 dark:text-slate-200 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
              >
                Manage in My Shares
              </Link>
            )}
            <button
              type="button"
              onClick={handleReset}
              className="font-medium text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
            >
              Upload more files
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="w-full rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur shadow-xl shadow-slate-900/5 dark:shadow-black/30 p-6 sm:p-8">
      {/* Dropzone */}
      <div
        role="button"
        tabIndex={0}
        aria-label="Upload files by clicking or dragging and dropping"
        onClick={() => uploadState !== "uploading" && fileInputRef.current?.click()}
        onKeyDown={(e) => {
          if ((e.key === "Enter" || e.key === " ") && uploadState !== "uploading") {
            e.preventDefault();
            fileInputRef.current?.click();
          }
        }}
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        className={`group relative flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-10 text-center transition-all cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 dark:focus:ring-offset-slate-900 ${
          isDragging
            ? "border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/30 scale-[1.01]"
            : "border-slate-300 dark:border-slate-700 hover:border-indigo-400 dark:hover:border-indigo-500 hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          className="hidden"
          onChange={(e) => {
            addFiles(e.target.files);
            e.target.value = "";
          }}
        />

        <div
          className={`w-12 h-12 rounded-xl flex items-center justify-center mb-3 transition-colors ${
            isDragging
              ? "bg-indigo-600 text-white"
              : "bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 group-hover:bg-indigo-100 dark:group-hover:bg-indigo-900/60"
          }`}
        >
          <UploadCloudIcon className="w-6 h-6" />
        </div>

        <p className="text-sm sm:text-base font-medium text-slate-900 dark:text-slate-100">
          {isDragging
            ? "Drop your files here"
            : "Drag & drop files here, or click to browse"}
        </p>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Up to {MAX_FILES} files &middot; Max {formatBytes(MAX_FILE_SIZE_BYTES)}{" "}
          per file
        </p>
      </div>

      {/* Validation / Upload Error */}
      {error && (
        <div
          role="alert"
          className="mt-4 rounded-xl border border-rose-200 dark:border-rose-900/70 bg-rose-50 dark:bg-rose-950/40 px-4 py-2.5 text-sm text-rose-700 dark:text-rose-300"
        >
          {error}
        </div>
      )}

      {/* Selected Files Queue */}
      {items.length > 0 && (
        <div className="mt-6">
          <div className="flex items-center justify-between mb-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Selected Files ({items.length}) &middot; {formatBytes(totalSize)}
            </h3>
            {uploadState === "idle" && (
              <button
                type="button"
                onClick={clearAll}
                className="text-xs font-medium text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 transition-colors cursor-pointer"
              >
                Clear all
              </button>
            )}
          </div>

          <ul className="divide-y divide-slate-200/80 dark:divide-slate-800 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 max-h-60 overflow-y-auto">
            {items.map((item) => (
              <li
                key={item.id}
                className="flex items-center justify-between gap-3 px-3.5 py-2.5"
              >
                <div className="flex items-center gap-3 min-w-0">
                  {item.previewUrl ? (
                    <Image
                      src={item.previewUrl}
                      alt={item.file.name}
                      width={40}
                      height={40}
                      unoptimized
                      className="w-10 h-10 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-lg bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex flex-col items-center justify-center shrink-0">
                      <FileIcon className="w-4 h-4" />
                      <span className="text-[9px] font-bold leading-none mt-0.5">
                        {getFileBadge(item.file.name, item.file.type)}
                      </span>
                    </div>
                  )}

                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-800 dark:text-slate-200 truncate">
                      {item.file.name}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {formatBytes(item.file.size)}
                    </p>
                  </div>
                </div>

                {uploadState === "idle" && (
                  <button
                    type="button"
                    onClick={() => removeItem(item.id)}
                    aria-label={`Remove ${item.file.name}`}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:text-rose-400 dark:hover:bg-rose-950/50 transition-colors cursor-pointer shrink-0"
                  >
                    <TrashIcon className="w-4 h-4" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Share Settings */}
      <div className="mt-6 pt-5 border-t border-slate-200/80 dark:border-slate-800 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="expiration-select"
              className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5"
            >
              Link Expiration
            </label>
            <select
              id="expiration-select"
              value={expiration}
              disabled={uploadState === "uploading"}
              onChange={(e) => setExpiration(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-60"
            >
              {EXPIRATION_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="download-limit-select"
              className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5"
            >
              Download Limit
            </label>
            <select
              id="download-limit-select"
              value={downloadLimit}
              disabled={uploadState === "uploading"}
              onChange={(e) => setDownloadLimit(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-60"
            >
              {DOWNLOAD_LIMIT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Password toggle */}
        <div>
          <label className="inline-flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={passwordEnabled}
              disabled={uploadState === "uploading"}
              onChange={(e) => {
                setPasswordEnabled(e.target.checked);
                if (!e.target.checked) setPassword("");
              }}
              className="h-4 w-4 rounded border-slate-300 dark:border-slate-700 text-indigo-600 focus:ring-indigo-500"
            />
            <span className="inline-flex items-center gap-1.5 font-medium">
              <LockIcon className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
              Protect with password
            </span>
          </label>

          {passwordEnabled && (
            <div className="relative mt-2.5">
              <input
                type={showPassword ? "text" : "password"}
                value={password}
                disabled={uploadState === "uploading"}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter a password (min 4 characters)"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 pl-3.5 pr-10 py-2 text-sm text-slate-800 dark:text-slate-200 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-60"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                aria-pressed={showPassword}
                className="absolute inset-y-0 right-0 px-3 flex items-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 cursor-pointer"
              >
                <EyeIcon off={showPassword} className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Upload Progress or Submit Button */}
      <div className="mt-6">
        {uploadState === "uploading" ? (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-medium text-slate-600 dark:text-slate-300">
              <span>
                {progress >= 95
                  ? "Saving to MongoDB storage..."
                  : "Uploading files..."}
              </span>
              <span>{progress}%</span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-indigo-600 transition-all duration-150"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={handleStartUpload}
            disabled={items.length === 0}
            className="w-full rounded-xl bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 dark:disabled:text-slate-500 text-white font-medium text-sm sm:text-base py-3 px-5 transition-colors cursor-pointer disabled:cursor-not-allowed"
          >
            {items.length > 0
              ? `Upload ${items.length} ${items.length === 1 ? "file" : "files"} & Create Link`
              : "Select files to upload"}
          </button>
        )}
      </div>
    </section>
  );
}
