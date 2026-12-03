import { describe, expect, it } from "vitest";
import { buildAlerts } from "@/lib/side-stack/alerts";

const task = (over: Partial<Parameters<typeof buildAlerts>[0]["tasks"][number]>) => ({
  key: "t1",
  category: "approval",
  todo: "Approval Leader Bisnis",
  title: "Quotation PT A",
  number: "QUO/2026/12/0001",
  href: "/quotations/1",
  sla: null,
  status: { label: "Menunggu Leader Bisnis" },
  ...over,
});

describe("buildAlerts (panel Pesan & alarm)", () => {
  it("lewat SLA merah di atas, hampir lewat kuning, SLA aman tidak muncul", () => {
    const alerts = buildAlerts({
      tasks: [
        task({ key: "a", sla: { state: "soon", label: "Sisa 1 jam kerja" } }),
        task({ key: "b", sla: { state: "late", label: "Lewat 2 jam kerja" } }),
        task({ key: "c", sla: { state: "ok", label: "Sisa 1 hari kerja" } }),
      ],
      overLimitPos: [],
      recentlyRejected: [],
    });
    expect(alerts.map((a) => [a.key, a.tone])).toEqual([
      ["late:b", "bad"],
      ["soon:a", "warn"],
    ]);
  });

  it("dokumen dikembalikan, PO over limit, dan penolakan ikut tampil", () => {
    const alerts = buildAlerts({
      tasks: [task({ key: "d", category: "draft", number: null, status: { label: "Dikembalikan" } })],
      overLimitPos: [{ id: "po1", title: "PO PT B", number: "POA/2026/12/0002", href: "/purchase-orders/po1" }],
      recentlyRejected: [{ id: "q9", title: "Quotation PT C", number: "QUO/2026/12/0009", href: "/quotations/q9" }],
    });
    expect(alerts.map((a) => a.title)).toEqual(["Dikembalikan untuk revisi", "PO melebihi credit limit", "Ditolak"]);
    expect(alerts[0]!.detail).toBe("Draf · Quotation PT A");
  });

  it("balasan SSS yang belum dibaca muncul sebagai info dan menaut ke bagian balasan", () => {
    const alerts = buildAlerts({
      tasks: [task({ key: "x", sla: { state: "late", label: "Lewat 1 jam kerja" } })],
      overLimitPos: [],
      recentlyRejected: [],
      unreadReplies: [
        { rfqId: "r1", rfqNumber: "RFQ/2026/12/0001", customerName: "PT A", label: "Konfirmasi diterima", count: 1 },
        { rfqId: "r2", rfqNumber: "RFQ/2026/12/0002", customerName: "PT B", label: "Update progres", count: 3 },
      ],
    });
    expect(alerts[0]!.tone).toBe("bad");
    expect(alerts.slice(1).map((a) => [a.title, a.tone, a.href])).toEqual([
      ["Balasan SSS: Konfirmasi diterima", "info", "/rfq/r1#balas"],
      ["3 balasan baru dari SSS", "info", "/rfq/r2#balas"],
    ]);
  });
});
