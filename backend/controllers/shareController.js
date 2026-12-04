import crypto from "node:crypto";
import { Readable } from "node:stream";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { NextResponse } from "next/server";
import {
  deleteFileFromGridFS,
  getGridFSBucket,
  uploadFileToGridFS,
} from "@/backend/config/gridfs";
import { connectDB } from "@/backend/config/mongodb";
import {
  attachShareUnlockCookie,
  getSessionUser,
  hasShareUnlockCookie,
  signShareUnlockToken,
} from "@/backend/lib/auth";
import Share from "@/backend/models/Share";

const MAX_FILES = 10;
const MAX_FILE_SIZE_BYTES = 100 * 1024 * 1024; // 100 MB per file

const EXPIRATION_MS = {
  "1h": 60 * 60 * 1000,
  "24h": 24 * 60 * 60 * 1000,
  "7d": 7 * 24 * 60 * 60 * 1000,
  "30d": 30 * 24 * 60 * 60 * 1000,
};

const ALLOWED_DOWNLOAD_LIMITS = new Set(["unlimited", "1", "5", "10"]);
const SHARE_ID_ALPHABET =
  "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function generateShareId(length = 10) {
  const bytes = crypto.randomBytes(length);
  let id = "";
  for (let i = 0; i < length; i += 1) {
    id += SHARE_ID_ALPHABET[bytes[i] % SHARE_ID_ALPHABET.length];
  }
  return id;
}

function encodeContentDispositionFilename(filename) {
  const safeAscii = filename.replace(/[^\x20-\x7E]/g, "_").replace(/["\\]/g, "_");
  const encoded = encodeURIComponent(filename);
  return `attachment; filename="${safeAscii}"; filename*=UTF-8''${encoded}`;
}

async function deleteShareAndFiles(share) {
  if (!share) return;
  await Promise.all(
    (share.files || []).map((item) => deleteFileFromGridFS(item.fileId))
  );
  await Share.deleteOne({ _id: share._id });
}

function serializeShareSummary(share) {
  const now = Date.now();
  const isExpired = new Date(share.expiresAt).getTime() <= now;
  const isLimitReached =
    share.maxDownloads !== null &&
    share.maxDownloads !== undefined &&
    share.downloadCount >= share.maxDownloads;

  return {
    shareId: share.shareId,
    files: (share.files || []).map((f) => ({
      fileId: String(f.fileId),
      filename: f.filename,
      contentType: f.contentType,
      size: f.size,
    })),
    totalSize: share.totalSize,
    expiresAt: share.expiresAt ? new Date(share.expiresAt).toISOString() : null,
    maxDownloads: share.maxDownloads,
    downloadCount: share.downloadCount,
    passwordProtected: Boolean(share.passwordProtected),
    createdAt: share.createdAt ? new Date(share.createdAt).toISOString() : null,
    isExpired,
    isLimitReached,
  };
}

/** Upload files into GridFS and create a Share record in MongoDB. */
export async function createShare(request) {
  let formData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Invalid multipart upload request." },
      { status: 400 }
    );
  }

  const rawFiles = formData
    .getAll("files")
    .filter((entry) => entry && typeof entry.arrayBuffer === "function");

  if (rawFiles.length === 0) {
    return NextResponse.json(
      { error: "Select at least one file to upload." },
      { status: 400 }
    );
  }

  if (rawFiles.length > MAX_FILES) {
    return NextResponse.json(
      { error: `Maximum of ${MAX_FILES} files allowed per share.` },
      { status: 400 }
    );
  }

  for (const file of rawFiles) {
    if (file.size <= 0) {
      return NextResponse.json(
        { error: `"${file.name}" is empty and cannot be uploaded.` },
        { status: 400 }
      );
    }
    if (file.size > MAX_FILE_SIZE_BYTES) {
      return NextResponse.json(
        { error: `"${file.name}" exceeds the 100 MB per-file limit.` },
        { status: 413 }
      );
    }
  }

  const expirationKey = String(formData.get("expiration") || "24h");
  const expirationMs = EXPIRATION_MS[expirationKey];
  if (!expirationMs) {
    return NextResponse.json(
      { error: "Invalid expiration option." },
      { status: 400 }
    );
  }

  const limitRaw = String(formData.get("downloadLimit") || "unlimited");
  if (!ALLOWED_DOWNLOAD_LIMITS.has(limitRaw)) {
    return NextResponse.json(
      { error: "Invalid download limit option." },
      { status: 400 }
    );
  }
  const maxDownloads = limitRaw === "unlimited" ? null : Number(limitRaw);

  const passwordRaw = formData.get("password");
  const password = typeof passwordRaw === "string" ? passwordRaw.trim() : "";
  if (password && (password.length < 4 || password.length > 72)) {
    return NextResponse.json(
      { error: "Share password must be between 4 and 72 characters." },
      { status: 400 }
    );
  }

  const uploadedGridIds = [];
  try {
    await connectDB();
    const sessionUser = await getSessionUser();

    const uploadedFiles = [];
    let totalSize = 0;

    for (const file of rawFiles) {
      const fileId = await uploadFileToGridFS(file);
      uploadedGridIds.push(fileId);
      uploadedFiles.push({
        fileId,
        filename: file.name || "untitled",
        contentType: file.type || "application/octet-stream",
        size: file.size,
      });
      totalSize += file.size;
    }

    const passwordHash = password ? await bcrypt.hash(password, 10) : null;
    const expiresAt = new Date(Date.now() + expirationMs);
    const shareId = generateShareId(10);

    const share = await Share.create({
      shareId,
      owner: sessionUser?.id || null,
      files: uploadedFiles,
      totalSize,
      expiresAt,
      maxDownloads,
      passwordHash,
      passwordProtected: Boolean(passwordHash),
    });

    return NextResponse.json(
      { share: serializeShareSummary(share) },
      { status: 201 }
    );
  } catch (error) {
    await Promise.all(uploadedGridIds.map((id) => deleteFileFromGridFS(id)));
    console.error("Create share error:", error);
    return NextResponse.json(
      { error: "Unable to upload files right now. Please try again." },
      { status: 500 }
    );
  }
}

/** Fetch serialized share summaries owned by a given user ID. */
export async function getUserSharesList(userId) {
  await connectDB();
  const shares = await Share.find({ owner: userId })
    .sort({ createdAt: -1 })
    .lean();
  return shares.map((share) => serializeShareSummary(share));
}

/** List all shares created by the currently signed-in user. */
export async function listUserShares() {
  const sessionUser = await getSessionUser();
  if (!sessionUser) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  try {
    const shares = await getUserSharesList(sessionUser.id);
    return NextResponse.json({ shares });
  } catch (error) {
    console.error("List shares error:", error);
    return NextResponse.json(
      { error: "Unable to load shares." },
      { status: 500 }
    );
  }
}

/** Delete a share and its GridFS files if requested by its authenticated owner. */
export async function deleteUserShare(shareId) {
  const sessionUser = await getSessionUser();
  if (!sessionUser) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  try {
    await connectDB();
    const share = await Share.findOne({ shareId });
    if (!share) {
      return NextResponse.json({ error: "Share not found." }, { status: 404 });
    }

    if (!share.owner || String(share.owner) !== sessionUser.id) {
      return NextResponse.json({ error: "Forbidden." }, { status: 403 });
    }

    await deleteShareAndFiles(share);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Delete share error:", error);
    return NextResponse.json(
      { error: "Unable to delete share." },
      { status: 500 }
    );
  }
}

/** Server helper for /share/[id] page and metadata API to resolve share state. */
export async function getShareViewState(shareId) {
  await connectDB();
  const share = await Share.findOne({ shareId }).lean();
  if (!share) {
    return { status: "not_found" };
  }

  if (new Date(share.expiresAt).getTime() <= Date.now()) {
    await deleteShareAndFiles(share);
    return { status: "expired" };
  }

  if (
    share.maxDownloads !== null &&
    share.maxDownloads !== undefined &&
    share.downloadCount >= share.maxDownloads
  ) {
    return { status: "limit_reached" };
  }

  const sessionUser = await getSessionUser();
  const isOwner =
    Boolean(sessionUser?.id) &&
    Boolean(share.owner) &&
    String(share.owner) === sessionUser.id;
  const unlocked =
    !share.passwordProtected ||
    isOwner ||
    (await hasShareUnlockCookie(shareId));

  if (!unlocked) {
    return {
      status: "locked",
      shareId: share.shareId,
      expiresAt: share.expiresAt
        ? new Date(share.expiresAt).toISOString()
        : null,
      maxDownloads: share.maxDownloads,
      downloadCount: share.downloadCount,
      fileCount: share.files.length,
      totalSize: share.totalSize,
    };
  }

  return {
    status: "ready",
    share: serializeShareSummary(share),
  };
}

/** Return JSON metadata for a share link. */
export async function getShareMetadata(shareId) {
  try {
    const view = await getShareViewState(shareId);
    if (view.status === "not_found") {
      return NextResponse.json({ error: "Share not found." }, { status: 404 });
    }
    if (view.status === "expired") {
      return NextResponse.json(
        { error: "This share link has expired." },
        { status: 410 }
      );
    }
    if (view.status === "limit_reached") {
      return NextResponse.json(
        { error: "This share link has reached its download limit." },
        { status: 410 }
      );
    }
    return NextResponse.json(view);
  } catch (error) {
    console.error("Get share metadata error:", error);
    return NextResponse.json(
      { error: "Unable to load share details." },
      { status: 500 }
    );
  }
}

/** Verify share password and issue a short-lived HTTP-only unlock cookie. */
export async function verifySharePassword(request, shareId) {
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid request payload." },
      { status: 400 }
    );
  }

  const password = typeof body?.password === "string" ? body.password : "";
  if (!password) {
    return NextResponse.json(
      { error: "Password is required." },
      { status: 400 }
    );
  }

  try {
    await connectDB();
    const share = await Share.findOne({ shareId }).select("+passwordHash");
    if (!share) {
      return NextResponse.json({ error: "Share not found." }, { status: 404 });
    }

    if (new Date(share.expiresAt).getTime() <= Date.now()) {
      await deleteShareAndFiles(share);
      return NextResponse.json(
        { error: "This share link has expired." },
        { status: 410 }
      );
    }

    if (
      share.maxDownloads !== null &&
      share.maxDownloads !== undefined &&
      share.downloadCount >= share.maxDownloads
    ) {
      return NextResponse.json(
        { error: "This share link has reached its download limit." },
        { status: 410 }
      );
    }

    if (share.passwordProtected && share.passwordHash) {
      const isMatch = await bcrypt.compare(password, share.passwordHash);
      if (!isMatch) {
        return NextResponse.json(
          { error: "Incorrect password." },
          { status: 401 }
        );
      }
    }

    const token = await signShareUnlockToken(shareId);
    const response = NextResponse.json({ unlocked: true });
    return attachShareUnlockCookie(response, shareId, token);
  } catch (error) {
    console.error("Verify share password error:", error);
    return NextResponse.json(
      { error: "Unable to verify password." },
      { status: 500 }
    );
  }
}

/** Stream a file from GridFS as a download after enforcing expiry, password, and limit. */
export async function downloadShareFile(request, shareId) {
  try {
    await connectDB();
    const share = await Share.findOne({ shareId }).lean();
    if (!share) {
      return NextResponse.json({ error: "Share not found." }, { status: 404 });
    }

    if (new Date(share.expiresAt).getTime() <= Date.now()) {
      await deleteShareAndFiles(share);
      return NextResponse.json(
        { error: "This share link has expired." },
        { status: 410 }
      );
    }

    const sessionUser = await getSessionUser();
    const isOwner =
      Boolean(sessionUser?.id) &&
      Boolean(share.owner) &&
      String(share.owner) === sessionUser.id;
    const unlocked =
      !share.passwordProtected ||
      isOwner ||
      (await hasShareUnlockCookie(shareId));

    if (!unlocked) {
      return NextResponse.json(
        { error: "Password verification required." },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const requestedFileId = searchParams.get("fileId");
    const targetFile = requestedFileId
      ? share.files.find((f) => String(f.fileId) === requestedFileId)
      : share.files[0];

    if (!targetFile) {
      return NextResponse.json({ error: "File not found." }, { status: 404 });
    }

    const filter = {
      _id: share._id,
      expiresAt: { $gt: new Date() },
    };
    if (share.maxDownloads !== null && share.maxDownloads !== undefined) {
      filter.downloadCount = { $lt: share.maxDownloads };
    }

    const updated = await Share.findOneAndUpdate(
      filter,
      { $inc: { downloadCount: 1 } },
      { new: true }
    );

    if (!updated) {
      return NextResponse.json(
        { error: "This share link has expired or reached its download limit." },
        { status: 410 }
      );
    }

    const bucket = await getGridFSBucket();
    const fileObjectId = new mongoose.Types.ObjectId(targetFile.fileId);
    const downloadStream = bucket.openDownloadStream(fileObjectId);
    const webStream = Readable.toWeb(downloadStream);

    return new NextResponse(webStream, {
      status: 200,
      headers: {
        "Content-Type": targetFile.contentType || "application/octet-stream",
        "Content-Length": String(targetFile.size),
        "Content-Disposition": encodeContentDispositionFilename(
          targetFile.filename
        ),
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("Download share file error:", error);
    return NextResponse.json(
      { error: "Unable to download file." },
      { status: 500 }
    );
  }
}
