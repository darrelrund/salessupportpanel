import { describe, expect, it } from "vitest";
import { parseRecordPath, recordPosition } from "@/lib/record-nav/position";

describe("navigasi rekaman (⏮ ◀ ▶ ⏭)", () => {
  const ids = ["a", "b", "c"];
  it("di tengah: semua arah aktif", () => {
    expect(recordPosition("Quotation", "/quotations", ids, "b")).toEqual({
      label: "Quotation", index: 2, total: 3, first: "/quotations/a", prev: "/quotations/a", next: "/quotations/c", last: "/quotations/c",
    });
  });
  it("di ujung: tombol ke dirinya sendiri nonaktif", () => {
    const first = recordPosition("Q", "/q", ids, "a");
    expect([first.first, first.prev, first.next]).toEqual([null, null, "/q/b"]);
    const last = recordPosition("Q", "/q", ids, "c");
    expect([last.next, last.last]).toEqual([null, null]);
  });
  it("di halaman daftar (atau id tak terlihat): hanya lompat ke pertama / terakhir", () => {
    const r = recordPosition("Q", "/q", ids, null);
    expect([r.index, r.first, r.prev, r.next, r.last]).toEqual([null, "/q/a", null, null, "/q/c"]);
    expect(recordPosition("Q", "/q", ids, "zzz").index).toBeNull();
  });
  it("parse path detail / ubah / baru / daftar", () => {
    expect(parseRecordPath("/quotations/abc")).toEqual({ base: "/quotations", id: "abc" });
    expect(parseRecordPath("/quotations/abc/edit")).toEqual({ base: "/quotations", id: "abc" });
    expect(parseRecordPath("/quotations/new")).toEqual({ base: "/quotations", id: null });
    expect(parseRecordPath("/quotations")).toEqual({ base: "/quotations", id: null });
    expect(parseRecordPath("/a/b/c/d")).toBeNull();
  });
});
