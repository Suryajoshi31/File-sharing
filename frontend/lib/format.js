/** Format a byte count into a human-readable file size string. */
export function formatBytes(bytes) {
  if (!bytes || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const index = Math.min(
    Math.floor(Math.log(bytes) / Math.log(1024)),
    units.length - 1
  );
  const value = bytes / Math.pow(1024, index);
  return `${value >= 10 || index === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[index]}`;
}

/** Return a short badge label based on MIME type or filename extension. */
export function getFileBadge(filename = "", contentType = "") {
  if (contentType.startsWith("image/")) return "IMG";
  if (contentType.startsWith("video/")) return "VID";
  if (contentType.startsWith("audio/")) return "AUD";
  if (contentType === "application/pdf") return "PDF";
  if (
    contentType.includes("zip") ||
    contentType.includes("tar") ||
    contentType.includes("compressed")
  ) {
    return "ZIP";
  }
  const ext = filename.split(".").pop();
  return ext && ext.length <= 4 ? ext.toUpperCase() : "FILE";
}

/** Format an ISO date or Date object into a concise local date/time string. */
export function formatExpiryDate(dateValue) {
  if (!dateValue) return "";
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}
