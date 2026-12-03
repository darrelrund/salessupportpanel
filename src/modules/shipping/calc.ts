import type { OdooShippingRate } from "@/lib/odoo";

/**
 * Estimasi ongkir per tarif (alat bantu hitung harga Franco). Fungsi murni.
 * Tarif dihitung per trip; jumlah trip = berat ÷ kapasitas armada, dibulatkan ke atas.
 * Estimasi ini hanya acuan: tidak mengubah harga atau total Quotation.
 */
export type ShippingEstimate = {
  weightKg: number;
  trips: number;
  total: number;
  /** Biaya per kg sebenarnya untuk berat ini. */
  perKg: number;
  /** Biaya per kg bila armada terisi penuh. */
  fullLoadPerKg: number;
  /** Persentase kapasitas terpakai (0–1). */
  utilization: number;
};

export function estimateShipping(rate: Pick<OdooShippingRate, "capacityKg" | "cost">, weightKg: number): ShippingEstimate {
  const weight = Number.isFinite(weightKg) && weightKg > 0 ? weightKg : 0;
  const trips = weight > 0 ? Math.ceil(weight / rate.capacityKg) : 0;
  const total = trips * rate.cost;
  return {
    weightKg: weight,
    trips,
    total,
    perKg: weight > 0 ? total / weight : 0,
    fullLoadPerKg: rate.cost / rate.capacityKg,
    utilization: trips > 0 ? weight / (trips * rate.capacityKg) : 0,
  };
}

/** Tarif ke kota yang sama, termurah dulu untuk berat ini (atau per kg muatan penuh bila berat 0). */
export function alternativesFor(rates: readonly OdooShippingRate[], city: string, weightKg: number) {
  return rates
    .filter((r) => r.destinationCity.toLowerCase() === city.toLowerCase())
    .map((r) => ({ rate: r, estimate: estimateShipping(r, weightKg) }))
    .sort((a, b) =>
      weightKg > 0 ? a.estimate.total - b.estimate.total : a.estimate.fullLoadPerKg - b.estimate.fullLoadPerKg,
    );
}

export function shippingCities(rates: readonly OdooShippingRate[]): string[] {
  return [...new Set(rates.map((r) => r.destinationCity))].sort((a, b) => a.localeCompare(b));
}
