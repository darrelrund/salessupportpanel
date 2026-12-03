import { getCurrentUser } from "@/lib/auth";
import { getAttachmentForViewer } from "@/modules/customer-registration/attachments";

/** Isi lampiran dokumen legal. Otorisasi = visibilitas dokumennya (draf hanya pembuatnya). */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return new Response("Unauthorized", { status: 401 });
  const { id } = await params;
  const att = await getAttachmentForViewer(user, id);
  if (!att) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(att.data), {
    headers: {
      "Content-Type": att.mimeType,
      "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(att.filename)}`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
