import { describe, expect, it } from "vitest";
import { detectKind, formatNpwp, ocrChanges, parseLegalDocText } from "@/modules/customer-registration/ocr";

const NPWP_CARD = `
KEMENTERIAN KEUANGAN REPUBLIK INDONESIA
DIREKTORAT JENDERAL PAJAK
NPWP : 01.234.567.8-901.OOO
PT SINAR KIMIA ABADI
JL. RAYA SERANG KM 12 NO. 5, KAB. TANGERANG, BANTEN
KPP PRATAMA TIGARAKSA
Tanggal Terdaftar 12/03/2015
`;

const NIB_DOC = `
PERIZINAN BERUSAHA BERBASIS RISIKO
NOMOR INDUK BERUSAHA: 9120001234567
Nama Pelaku Usaha : PT SINAR KIMIA ABADI
Alamat Kantor : Jl. Raya Serang Km 12 No. 5
Kabupaten/Kota : Kab. Tangerang
NPWP : 01.234.567.8-901.000 2023
`;

const SPPKP_DOC = `
SURAT PENGUKUHAN PENGUSAHA KENA PAJAK
Nomor: PEM-01234/WPJ.08/KP.0303/2015
Nama PKP : PT SINAR KIMIA ABADI
NPWP : 0012 3456 7890 1000
Alamat : Jl. Industri Raya No. 8, Kota Bekasi
`;

describe("detectKind", () => {
  it("mengenali jenis dokumen dari teks", () => {
    expect(detectKind(NPWP_CARD)).toBe("NPWP");
    expect(detectKind(NIB_DOC)).toBe("NIB");
    expect(detectKind(SPPKP_DOC)).toBe("SPPKP");
    expect(detectKind("faktur penjualan")).toBeNull();
  });
});

describe("parseLegalDocText", () => {
  it("kartu NPWP: nomor (huruf O dibaca 0), nama PT, alamat, kota dari KAB.", () => {
    const r = parseLegalDocText(NPWP_CARD, "NPWP");
    expect(r.detectedKind).toBe("NPWP");
    expect(r.fields.npwp).toBe("01.234.567.8-901.000");
    expect(r.fields.companyName).toBe("PT SINAR KIMIA ABADI");
    expect(r.fields.city).toBe("Tangerang");
    expect(r.fields.pkp).toBeUndefined();
  });

  it("NIB: 13 digit, nama pelaku usaha, alamat kantor, kota dari label; NPWP tidak ikut tahun di belakangnya", () => {
    const r = parseLegalDocText(NIB_DOC, "NIB");
    expect(r.fields.nib).toBe("9120001234567");
    expect(r.fields.companyName).toBe("PT SINAR KIMIA ABADI");
    expect(r.fields.address).toBe("Jl. Raya Serang Km 12 No. 5");
    expect(r.fields.city).toBe("Tangerang");
    expect(r.fields.npwp).toBe("01.234.567.8-901.000");
  });

  it("SPPKP: menandai PKP dan membaca NPWP 16 digit", () => {
    const r = parseLegalDocText(SPPKP_DOC, "SPPKP");
    expect(r.fields.pkp).toBe(true);
    expect(r.fields.npwp).toBe("0012345678901000");
    expect(r.fields.companyName).toBe("PT SINAR KIMIA ABADI");
    expect(r.fields.city).toBe("Bekasi");
  });

  it("teks acak tidak menghasilkan nomor", () => {
    const r = parseLegalDocText("halo dunia\ntelepon 0812 3456 789", "NIB");
    expect(r.fields.nib).toBeUndefined();
    expect(r.fields.npwp).toBeUndefined();
    expect(r.detectedKind).toBeNull();
  });
});

describe("formatNpwp & ocrChanges", () => {
  it("format 15 digit, 16 digit polos", () => {
    expect(formatNpwp("012345678901000")).toBe("01.234.567.8-901.000");
    expect(formatNpwp("0012345678901000")).toBe("0012345678901000");
  });

  it("hanya field yang berbeda dihitung sebagai perubahan", () => {
    expect(ocrChanges({ companyName: "PT A", npwp: "", pkp: false }, { companyName: "PT A", npwp: "1", pkp: true })).toEqual(["npwp", "pkp"]);
  });
});

describe("lampiran: jenis file dari isinya", () => {
  const bytes = (...b: number[]) => new Uint8Array([...b, ...new Array(12).fill(0)]);
  it("JPG, PNG, PDF diterima; WEBP & teks ditolak", async () => {
    const { sniffMime } = await import("@/modules/customer-registration/attachment-rules");
    expect(sniffMime(bytes(0xff, 0xd8, 0xff))).toBe("image/jpeg");
    expect(sniffMime(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a))).toBe("image/png");
    expect(sniffMime(new TextEncoder().encode("%PDF-1.7\n..."))).toBe("application/pdf");
    expect(sniffMime(new TextEncoder().encode("RIFF\0\0\0\0WEBPVP8 "))).toBeNull();
    expect(sniffMime(new TextEncoder().encode("hello %PDF-"))).toBeNull();
  });
});
