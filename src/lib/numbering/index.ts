import type { Tx } from "@/lib/db";
import { counterKey, formatDocumentNumber, type NumberSeries } from "./format";

export { formatDocumentNumber, counterKey, type NumberSeries } from "./format";

/**
 * Mengambil nomor dokumen berikutnya secara atomik.
 * INSERT ... ON CONFLICT DO UPDATE ... RETURNING mengunci baris counter, jadi request bersamaan
 * tidak akan mendapat nomor yang sama. Jika transaksi pemanggil gagal, counter ikut di-rollback.
 */
export async function nextDocumentNumber(
  tx: Tx,
  type: NumberSeries,
  date: Date = new Date(),
): Promise<string> {
  const key = counterKey(type, date);
  const rows = await tx.$queryRaw<{ lastSeq: number }[]>`
    INSERT INTO "DocumentCounter" ("key", "lastSeq") VALUES (${key}, 1)
    ON CONFLICT ("key") DO UPDATE SET "lastSeq" = "DocumentCounter"."lastSeq" + 1
    RETURNING "lastSeq"`;
  const seq = rows[0]?.lastSeq;
  if (seq === undefined) throw new Error("Gagal mengambil nomor dokumen");
  return formatDocumentNumber(type, date, seq);
}
