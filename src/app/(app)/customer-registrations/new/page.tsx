import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { PageHeader } from "@/components/page-header";
import { RegistrationForm } from "@/components/registration-form";
import { canRegisterFromRfq, registrationInputFromRfq } from "@/modules/rfq/rules";
import { parseRfqData } from "@/modules/rfq/service";

export const metadata: Metadata = { title: "Daftarkan customer" };

export default async function NewRegistrationPage({ searchParams }: { searchParams: Promise<{ rfq?: string }> }) {
  const user = await requireUser();
  if (user.role !== "SSS") redirect("/customer-registrations");
  const { rfq: rfqParam } = await searchParams;
  // Dari RFQ customer baru: isi awal dari data prospek; RFQ ditautkan saat draf pertama disimpan (dicek ulang di server).
  const rfq = rfqParam ? await prisma.quotationRequest.findUnique({ where: { id: rfqParam } }) : null;
  if (rfqParam && (!rfq || !canRegisterFromRfq(rfq, user))) redirect(rfq ? `/rfq/${rfq.id}` : "/customer-registrations");
  const initial = rfq ? registrationInputFromRfq(parseRfqData(rfq.data)) : null;
  return (
    <>
      <PageHeader
        back={rfq ? { href: `/rfq/${rfq.id}`, label: rfq.number } : { href: "/customer-registrations", label: "Pendaftaran Customer" }}
        eyebrow="Customer"
        title="Pendaftaran customer baru"
      >
        {rfq
          ? `Terisi dari data prospek ${rfq.number}. Lengkapi nomor & dokumen legal (NIB, NPWP, SPPKP) dari customer.`
          : "Isi dari form pendaftaran & dokumen legal (NIB, NPWP, SPPKP) yang dikirim customer."}
      </PageHeader>
      <RegistrationForm initial={initial ?? undefined} rfqId={rfq?.id} />
    </>
  );
}
