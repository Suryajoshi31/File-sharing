import { Readable } from "node:stream";
import mongoose from "mongoose";
import { connectDB } from "@/backend/config/mongodb";

const BUCKET_NAME = "sharedFiles";

/** Return an initialized MongoDB GridFSBucket for shared files. */
export async function getGridFSBucket() {
  await connectDB();
  return new mongoose.mongo.GridFSBucket(mongoose.connection.db, {
    bucketName: BUCKET_NAME,
  });
}

/** Stream a Web File object into MongoDB GridFS and return its ObjectId. */
export async function uploadFileToGridFS(file) {
  const bucket = await getGridFSBucket();
  const nodeStream = Readable.fromWeb(file.stream());
  const contentType = file.type || "application/octet-stream";

  return new Promise((resolve, reject) => {
    const uploadStream = bucket.openUploadStream(file.name, {
      contentType,
      metadata: {
        originalName: file.name,
        size: file.size,
      },
    });

    nodeStream.on("error", (err) => {
      uploadStream.destroy(err);
      reject(err);
    });
    uploadStream.on("error", reject);
    uploadStream.on("finish", () => resolve(uploadStream.id));

    nodeStream.pipe(uploadStream);
  });
}

/** Delete a file from GridFS by ObjectId, ignoring missing-file errors. */
export async function deleteFileFromGridFS(fileId) {
  if (!fileId) return;
  try {
    const bucket = await getGridFSBucket();
    const objectId =
      typeof fileId === "string"
        ? new mongoose.Types.ObjectId(fileId)
        : fileId;
    await bucket.delete(objectId);
  } catch (error) {
    if (error?.message?.includes("File not found")) return;
    console.error("GridFS delete error:", error);
  }
}
