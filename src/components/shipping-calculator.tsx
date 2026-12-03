"use client";

import { useState } from "react";
import { formatRupiah } from "@/lib/format";
import { estimateShipping } from "@/modules/shipping/calc";

/** Kalkulator ongkir untuk satu tarif. Hanya alat bantu hitung; tidak mengubah harga Quotation. */
export function ShippingCalculator({ capacityKg, cost }: { capacityKg: number; cost: number }) {
  const [weight, setWeight] = useState(String(capacityKg));
  const est = estimateShipping({ capacityKg, cost }, Number(weight) || 0);
  return (
    <section className="card">
      <h2 className="section-title mb-3">Kalkulator ongkir</h2>
      <div className="grid gap-4 md:grid-cols-[220px_minmax(0,1fr)]">
        <div>
          <label htmlFor="calc-weight" className="field-label">Berat kiriman (kg)</label>
          <input id="calc-weight" type="number" min="0" step="any" className="input" value={weight} onChange={(e) => setWeight(e.target.value)} />
          <p className="mt-1 text-xs text-mute">Kapasitas armada {capacityKg.toLocaleString("id-ID")} kg per trip.</p>
        </div>
        <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4" aria-live="polite">
          <div>
            <dt className="text-[12.5px] text-mute">Jumlah trip</dt>
            <dd className="text-xl font-bold tabular-nums">{est.trips}</dd>
          </div>
          <div>
            <dt className="text-[12.5px] text-mute">Total ongkir</dt>
            <dd className="text-xl font-bold tabular-nums">{formatRupiah(est.total)}</dd>
          </div>
          <div>
            <dt className="text-[12.5px] text-mute">Per kg sebenarnya</dt>
            <dd className="text-xl font-bold tabular-nums">{formatRupiah(Math.round(est.perKg))}</dd>
          </div>
          <div>
            <dt className="text-[12.5px] text-mute">Muatan terpakai</dt>
            <dd className="text-xl font-bold tabular-nums">{Math.round(est.utilization * 100)}%</dd>
          </div>
        </dl>
      </div>
      {est.trips > 0 && est.utilization < 0.6 && (
        <p className="mt-3 text-[13px] text-warn">
          Muatan hanya {Math.round(est.utilization * 100)}% terisi; biaya per kg {formatRupiah(Math.round(est.perKg))} jauh di atas tarif muatan
          penuh {formatRupiah(Math.round(est.fullLoadPerKg))}. Pertimbangkan armada lebih kecil di bawah.
        </p>
      )}
    </section>
  );
}
