import { z } from "zod";
import { TOP_OPTIONS } from "@/modules/quotation/top";

/** Pendaftaran Data Customer (F-P-BIS-06-01). Diisi SSS dari form & dokumen legal yang dikirim customer. */
export const registrationInputSchema = z.object({
  companyName: z.string().trim().min(3, "Nama perusahaan wajib diisi").max(200),
  npwp: z.string().trim().max(30).default(""),
  nib: z.string().trim().max(30).default(""),
  /** Customer berstatus PKP (wajib SPPKP). */
  pkp: z.boolean().default(false),
  address: z.string().trim().min(5, "Alamat wajib diisi").max(500),
  city: z.string().trim().min(2, "Kota wajib diisi").max(100),
  picName: z.string().trim().min(2, "Nama PIC wajib diisi").max(100),
  picPhone: z.string().trim().min(6, "Telepon PIC wajib diisi").max(30),
  picEmail: z.string().trim().email("Email PIC tidak valid").or(z.literal("")).default(""),
  requestedTop: z.enum(TOP_OPTIONS).default("CBD"),
  /** Dokumen legal yang sudah diterima dari customer. */
  documents: z
    .object({ nib: z.boolean().default(false), npwp: z.boolean().default(false), sppkp: z.boolean().default(false) })
    .default({}),
  notes: z.string().max(2000).optional().default(""),
});

export type RegistrationInput = z.infer<typeof registrationInputSchema>;
export const registrationDataSchema = registrationInputSchema;
export type RegistrationData = RegistrationInput;
