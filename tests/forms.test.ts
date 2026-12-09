import { describe, expect, it } from "vitest";
import { FormError, formGaps, formInputSchema, parseSectionValues, sectionFor, type FormDef } from "@/lib/forms";
import { formatDocumentNumber } from "@/lib/numbering/format";
import { parseRecordPath } from "@/lib/record-nav/position";
import { FORMS, formByCode } from "@/modules/forms/definitions";

const def = (code: string): FormDef => formByCode(code)!;
const at = (iso: string) => new Date(`${iso}T03:00:00Z`); // 10.00 WIB

describe("mesin formulir: schema & kekurangan", () => {
  it("draf boleh kosong; format dicek bila terisi", () => {
    const schema = formInputSchema(def("pcl"));
    expect(schema.parse({}).fields).toEqual({ occasion: "", year: "", budgetPerParcel: "", notes: "" });
    expect(schema.safeParse({ fields: { year: "-5" } }).error?.issues[0]?.message).toBe("Tahun: tidak boleh negatif");
    expect(schema.safeParse({ fields: { year: "abc" } }).success).toBe(false);
    expect(schema.safeParse({ fields: { occasion: "Imlek" } }).success).toBe(false);
    expect(schema.parse({ fields: { occasion: "Natal", year: "2027" } }).fields).toMatchObject({ occasion: "Natal", year: 2027 });
  });

  it("field wajib & minimal baris masuk kekurangan", () => {
    const gaps = formGaps(def("pcl"), { fields: {}, tables: {} });
    expect(gaps).toContain("Acara");
    expect(gaps).toContain("Tahun");
    expect(gaps).toContain("Penerima: minimal 1 baris");
  });

  it("kolom wajib per baris dilaporkan dengan nomor baris", () => {
    const gaps = formGaps(def("pcl"), {
      fields: { occasion: "Natal", year: 2027 },
      tables: { recipients: [{ recipientName: "Budi", company: "PT A", address: "Jl. X", phone: "08", value: 500000 }, { recipientName: "Ani" }] },
    });
    expect(gaps).toEqual(["Penerima baris 2: Perusahaan, Alamat kirim, Telepon, Nilai parcel (Rp)"]);
  });

  it("wajib bersyarat: alamat kirim hanya untuk Franco (PPB), kemasan tujuan hanya untuk Repacking (PPR)", () => {
    const base = { customerId: "C001", neededDate: "2026-12-20", recipientPic: "Budi", recipientPhone: "08" };
    const items = { items: [{ productId: "P1", packaging: "DRUM", qty: 2, prNumber: "PR-1" }] };
    expect(formGaps(def("ppb"), { fields: { ...base, deliveryTerms: "Franco" }, tables: items })).toEqual(["Alamat kirim"]);
    expect(formGaps(def("ppb"), { fields: { ...base, deliveryTerms: "FOB" }, tables: items })).toEqual([]);

    const ppr = { customerId: "C001", neededDate: "2026-12-20", reason: "Stok tertahan" };
    const row = { items: [{ productId: "P1", packaging: "DRUM", qty: 1 }] };
    expect(formGaps(def("ppr"), { fields: { ...ppr, kind: "Repacking" }, tables: row })).toEqual(["Barang baris 1: Kemasan tujuan"]);
    expect(formGaps(def("ppr"), { fields: { ...ppr, kind: "Penarikan" }, tables: row })).toEqual([]);
  });

  it("min-max: max harus ≥ min", () => {
    const d = { fields: { customerId: "C001", periodMonths: 6, reason: "Kontrak" }, tables: { items: [{ productId: "P1", packaging: "DRUM", min: 10, max: 5, usagePerMonth: 4 }] } };
    expect(formGaps(def("mm"), d)).toEqual(["Produk baris 1: max harus ≥ min"]);
  });
});

describe("jalur approval formulir", () => {
  it("PPB: semua baris punya PR/RO → SSS » PPIC", () => {
    expect(def("ppb").chain({ fields: {}, tables: { items: [{ prNumber: "PR-1" }, { prNumber: "RO-2" }] } })).toEqual(["SSS", "PPIC"]);
  });

  it("PPB: ada baris tanpa PR/RO → SSS » Leader Bisnis » CCO » PPIC", () => {
    expect(def("ppb").chain({ fields: {}, tables: { items: [{ prNumber: "PR-1" }, { prNumber: " " }] } })).toEqual(["SSS", "LEADER_BISNIS", "CCO", "PPIC"]);
  });

  it("jalur tetap sesuai spesifikasi", () => {
    const empty = { fields: {}, tables: {} };
    expect(def("pcl").chain(empty)).toEqual(["LEADER_BISNIS"]);
    expect(def("mon").chain(empty)).toEqual(["LEADER_BISNIS"]);
    expect(def("mm").chain(empty)).toEqual(["LEADER_SS", "LEADER_BISNIS", "FINANCE", "PPIC"]);
    expect(def("ppr").chain(empty)).toEqual(["LEADER_BISNIS", "SUPPLY_CHAIN", "FAT", "PPIC"]);
    expect(def("dt").chain(empty)).toEqual(["SR_FTE", "FTE"]);
    expect(def("trl").chain(empty)).toEqual(["LEADER_BISNIS", "DEPUTY"]);
  });

  it("peran pembuat tidak pernah ada di jalurnya, jalur tidak pernah kosong", () => {
    for (const f of FORMS) {
      for (const tables of [{}, { items: [{ prNumber: "" }] }, { items: [{ prNumber: "PR" }] }] as Record<string, Record<string, unknown>[]>[]) {
        const chain = f.chain({ fields: {}, tables });
        expect(chain.length).toBeGreaterThan(0);
        for (const r of f.creatorRoles) expect(chain, `${f.code}: ${r}`).not.toContain(r);
      }
    }
  });

  it("setiap bagian approver diisi peran yang ada di jalurnya", () => {
    for (const f of FORMS) for (const s of f.sections) expect(f.chain({ fields: {}, tables: { items: [{}] } })).toContain(s.fillBy);
  });
});

describe("bagian yang diisi approver", () => {
  it("sectionFor memilih bagian sesuai peran langkah aktif", () => {
    expect(sectionFor(def("ppb"), "SSS")?.key).toBe("sss");
    expect(sectionFor(def("ppb"), "PPIC")).toBeUndefined();
    expect(sectionFor(def("ppr"), "SUPPLY_CHAIN")?.key).toBe("supplyChain");
    expect(sectionFor(def("ppr"), null)).toBeUndefined();
  });

  it("Setujui tanpa isian wajib → gagal dengan pesan jelas", () => {
    const s = sectionFor(def("ppr"), "SUPPLY_CHAIN")!;
    expect(() => parseSectionValues(s, {})).toThrow(FormError);
    expect(() => parseSectionValues(s, { available: "Ya", warehouse: "  " })).toThrow(/Lokasi gudang, Kondisi barang/);
    expect(() => parseSectionValues(s, { available: "Mungkin", warehouse: "WH", condition: "Baik" })).toThrow(/pilihan tidak valid/);
    expect(parseSectionValues(s, { available: "Ya", warehouse: "WH Cikarang", condition: "Baik" })).toMatchObject({ available: "Ya", warehouse: "WH Cikarang" });
  });

  it("PPB: due date awal = tanggal diajukan + 7 hari kerja", () => {
    const s = sectionFor(def("ppb"), "SSS")!;
    // Senin 7 Des 2026 10.00 WIB + 7 hari kerja → Rabu 16 Des 2026.
    expect(s.defaults?.({ data: { fields: {}, tables: {}, sections: {}, lookup: { customers: {}, products: {} } }, submittedAt: at("2026-12-07") })).toEqual({ dueDate: "2026-12-16" });
  });
});

describe("tanda tanggal (hanya menandai)", () => {
  const dt = (neededDate: string, submitted: string) => def("dt").flags!({ fields: { neededDate }, tables: {} }, { submittedAt: at(submitted), now: at(submitted) });
  const trl = (trialDate: string, submitted: string) => def("trl").flags!({ fields: { trialDate }, tables: {} }, { submittedAt: at(submitted), now: at(submitted) });

  it("Dukungan Teknis: < H-3 ditandai, ≥ H-3 tidak", () => {
    expect(dt("2026-12-10", "2026-12-08")).toEqual([{ tone: "warn", text: "Diajukan H-2: kurang dari standar minimal H-3." }]);
    expect(dt("2026-12-11", "2026-12-08")).toEqual([]);
    expect(dt("2026-12-07", "2026-12-08")[0]?.tone).toBe("bad");
  });

  it("Laporan Trial: < H+7 ditandai, ≥ H+7 tidak", () => {
    expect(trl("2026-12-03", "2026-12-08")).toEqual([{ tone: "warn", text: "Dilaporkan H+5 setelah trial: kurang dari standar minimal H+7." }]);
    expect(trl("2026-12-01", "2026-12-08")).toEqual([]);
    expect(trl("2026-12-09", "2026-12-08")[0]?.tone).toBe("bad");
  });

  it("Monitoring min-max: di bawah min, di atas max, Waspada > 120 hari, Deadstock > 180 hari", () => {
    const flags = def("mon").flags!(
      {
        fields: {},
        tables: {
          stock: [
            { productId: "A", min: 10, max: 50, stock: 5 },
            { productId: "B", min: 10, max: 50, stock: 60 },
            { productId: "C", min: 10, max: 50, stock: 20, lastDelivery: "2026-07-01" },
            { productId: "D", min: 10, max: 50, stock: 20, lastDelivery: "2026-05-01" },
            { productId: "E", min: 10, max: 50, stock: 20, lastDelivery: "2026-11-01" },
          ],
        },
      },
      { submittedAt: at("2026-12-08"), now: at("2026-12-08") },
    );
    expect(flags.map((f) => f.text)).toEqual([
      "A: stok di bawah min",
      "B: stok di atas max",
      "C: Waspada (160 hari sejak kirim terakhir)",
      "D: Deadstock (221 hari sejak kirim terakhir)",
    ]);
  });
});

describe("nomor & navigasi formulir", () => {
  it("prefix per jenis formulir", () => {
    const d = at("2026-12-08");
    expect(formatDocumentNumber("PARCEL_LIST", d, 1)).toBe("PCL/2026/12/0001");
    expect(formatDocumentNumber("MINMAX_MONITORING", d, 2)).toBe("MON/2026/12/0002");
    expect(formatDocumentNumber("GOODS_REQUEST", d, 3)).toBe("PPB/2026/12/0003");
    expect(formatDocumentNumber("MINMAX_STOCK_REQUEST", d, 4)).toBe("MM/2026/12/0004");
    expect(formatDocumentNumber("STOCK_MOVEMENT", d, 5)).toBe("PPR/2026/12/0005");
    expect(formatDocumentNumber("TECH_SUPPORT", d, 6)).toBe("DT/2026/12/0006");
    expect(formatDocumentNumber("TRIAL_REPORT", d, 7)).toBe("TRL/2026/12/0007");
  });

  it("record-nav memahami section dua tingkat /forms/<kode>", () => {
    expect(parseRecordPath("/forms/pcl/abc")).toEqual({ base: "/forms/pcl", id: "abc" });
    expect(parseRecordPath("/forms/pcl/abc/edit")).toEqual({ base: "/forms/pcl", id: "abc" });
    expect(parseRecordPath("/forms/pcl/new")).toEqual({ base: "/forms/pcl", id: null });
    expect(parseRecordPath("/forms/pcl")).toEqual({ base: "/forms/pcl", id: null });
  });
});
