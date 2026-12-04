import { downloadShareFile } from "@/backend/controllers/shareController";

export async function GET(request, { params }) {
  const { id } = await params;
  return downloadShareFile(request, id);
}
