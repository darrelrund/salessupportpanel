import { afterAll, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";
import { nextDocumentNumber } from "@/lib/numbering";

// Test integrasi: butuh PostgreSQL yang sudah di-migrate. Jalankan dengan RUN_DB_TESTS=1 npm test.
const run = process.env.RUN_DB_TESTS === "1";

describe.skipIf(!run)("nextDocumentNumber (PostgreSQL)", () => {
  const prisma = new PrismaClient();
  const date = new Date("2099-01-15T00:00:00Z"); // periode khusus test supaya tidak bentrok data dev

  afterAll(async () => {
    await prisma.documentCounter.deleteMany({ where: { key: "QUO-2099-01" } });
    await prisma.$disconnect();
  });

  it("request paralel menghasilkan nomor unik dan berurutan", async () => {
    await prisma.documentCounter.deleteMany({ where: { key: "QUO-2099-01" } });
    const n = 25;
    const numbers = await Promise.all(
      Array.from({ length: n }, () => prisma.$transaction((tx) => nextDocumentNumber(tx, "QUOTATION", date))),
    );
    expect(new Set(numbers).size).toBe(n);
    expect([...numbers].sort()).toEqual(
      Array.from({ length: n }, (_, i) => `QUO/2099/01/${String(i + 1).padStart(4, "0")}`),
    );
  });
});
