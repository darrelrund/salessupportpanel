import { describe, expect, it } from "vitest";
import { matchesQuery, normalizeSearch } from "@/lib/search/match";

describe("pencarian global", () => {
  it("abaikan huruf besar, titik, strip, garis miring", () => {
    expect(normalizeSearch("QUO/2026/12-0001")).toBe("quo2026120001");
    expect(matchesQuery(["01.234.567.8-901.000"], "012345678")).toBe(true);
    expect(matchesQuery(["QUO/2026/12/0003"], "quo/2026/12")).toBe(true);
  });

  it("semua kata harus ada, urutan bebas, boleh di field berbeda", () => {
    expect(matchesQuery(["PT Tirta Lestari", "Surabaya"], "lestari surabaya")).toBe(true);
    expect(matchesQuery(["PT Tirta Lestari", "Surabaya"], "lestari jakarta")).toBe(false);
  });

  it("query kosong tidak cocok dengan apa pun", () => {
    expect(matchesQuery(["apa saja"], "   ")).toBe(false);
  });
});
