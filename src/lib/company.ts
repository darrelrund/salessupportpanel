import "server-only";

/**
 * Profil perusahaan untuk Quotation Letter (F-P-BIS-01-01). Diambil dari env supaya rekening & alamat
 * tidak tertanam di kode. Field kosong ditampilkan sebagai tanda "belum diatur".
 */
export type CompanyProfile = {
  name: string;
  address: string;
  phone: string;
  email: string;
  npwp: string;
  bank: { name: string; account: string; holder: string };
};

const env = (key: string) => process.env[key]?.trim() ?? "";

export function companyProfile(): CompanyProfile {
  return {
    name: env("COMPANY_NAME") || "PT Green Chemicals Indonesia",
    address: env("COMPANY_ADDRESS"),
    phone: env("COMPANY_PHONE"),
    email: env("COMPANY_EMAIL"),
    npwp: env("COMPANY_NPWP"),
    bank: { name: env("COMPANY_BANK_NAME"), account: env("COMPANY_BANK_ACCOUNT"), holder: env("COMPANY_BANK_HOLDER") },
  };
}
