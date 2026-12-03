import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Indikator dev Next.js dipindah ke kanan bawah agar tidak menutupi kartu pengguna di sidebar.
  devIndicators: { position: "bottom-right" },
  // Lampiran dokumen legal (gambar NIB / NPWP / SPPKP, maks 5 MB) dikirim lewat server action.
  experimental: { serverActions: { bodySizeLimit: "6mb" } },
};

export default nextConfig;
