import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Indikator dev Next.js dipindah ke kanan bawah agar tidak menutupi kartu pengguna di sidebar.
  devIndicators: { position: "bottom-right" },
  // Lampiran dokumen legal (JPG / PNG / PDF NIB, NPWP, SPPKP, maks 10 MB) dikirim lewat server action.
  experimental: { serverActions: { bodySizeLimit: "11mb" } },
};

export default nextConfig;
