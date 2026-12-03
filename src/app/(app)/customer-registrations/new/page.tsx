import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { PageHeader } from "@/components/page-header";
import { RegistrationForm } from "@/components/registration-form";

export const metadata: Metadata = { title: "Daftarkan customer" };

export default async function NewRegistrationPage() {
  const user = await requireUser();
  if (user.role !== "SSS") redirect("/customer-registrations");
  return (
    <>
      <PageHeader back={{ href: "/customer-registrations", label: "Pendaftaran Customer" }} eyebrow="Customer" title="Pendaftaran customer baru">
        Isi dari form pendaftaran & dokumen legal (NIB, NPWP, SPPKP) yang dikirim customer.
      </PageHeader>
      <RegistrationForm />
    </>
  );
}
