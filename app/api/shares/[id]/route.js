import {
  deleteUserShare,
  getShareMetadata,
} from "@/backend/controllers/shareController";

export async function GET(_request, { params }) {
  const { id } = await params;
  return getShareMetadata(id);
}

export async function DELETE(_request, { params }) {
  const { id } = await params;
  return deleteUserShare(id);
}
