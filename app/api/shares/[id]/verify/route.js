import { verifySharePassword } from "@/backend/controllers/shareController";

export async function POST(request, { params }) {
  const { id } = await params;
  return verifySharePassword(request, id);
}
