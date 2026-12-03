import Link from "next/link";

export default function CustomerNotFound() {
  return (
    <div className="card mx-auto mt-10 max-w-md text-center">
      <h1 className="text-lg font-bold">Customer tidak ditemukan</h1>
      <p className="mt-1.5 text-[13.5px] text-mute">Customer ini tidak ada di data Odoo, atau tautannya salah.</p>
      <Link href="/customers" className="btn mt-4">Kembali ke Customer Database</Link>
    </div>
  );
}
