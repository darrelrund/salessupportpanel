import { getCurrentUser } from "@/lib/auth";
import { getRecordNav } from "@/lib/record-nav";

/** Posisi dokumen aktif untuk tombol ⏮ ◀ ▶ ⏭ di toolbar. */
export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return new Response("Unauthorized", { status: 401 });
  const path = new URL(req.url).searchParams.get("path") ?? "";
  return Response.json(await getRecordNav(user, path), { headers: { "Cache-Control": "private, no-store" } });
}
