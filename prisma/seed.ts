import { PrismaClient, type Role } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

// Akun development. Password sama untuk semua: "password123". JANGAN dipakai di produksi.
const USERS: { email: string; name: string; role: Role }[] = [
  { email: "sales@greenchem.test", name: "Sari (Sales)", role: "SALES" },
  { email: "sales2@greenchem.test", name: "Budi (Sales)", role: "SALES" },
  { email: "sss@greenchem.test", name: "Dewi (SSS)", role: "SSS" },
  { email: "leader.ss@greenchem.test", name: "Rina (Leader SS)", role: "LEADER_SS" },
  { email: "sss2@greenchem.test", name: "Andi (SSS)", role: "SSS" },
  { email: "leader.bisnis@greenchem.test", name: "Hendra (Leader Bisnis)", role: "LEADER_BISNIS" },
  { email: "cco@greenchem.test", name: "Wulan (CCO)", role: "CCO" },
  { email: "ceo@greenchem.test", name: "Agus (CEO)", role: "CEO" },
  { email: "finance@greenchem.test", name: "Maya (Finance)", role: "FINANCE" },
  { email: "ppic@greenchem.test", name: "Yudi (PPIC)", role: "PPIC" },
  { email: "supply.chain@greenchem.test", name: "Lina (Supply Chain)", role: "SUPPLY_CHAIN" },
  { email: "fat@greenchem.test", name: "Tono (FAT)", role: "FAT" },
  { email: "sr.fte@greenchem.test", name: "Bayu (Sr. FTE)", role: "SR_FTE" },
  { email: "fte@greenchem.test", name: "Gita (FTE)", role: "FTE" },
  { email: "deputy@greenchem.test", name: "Rudi (Deputy)", role: "DEPUTY" },
];

async function main() {
  if (process.env.NODE_ENV === "production") throw new Error("Seed development tidak boleh dijalankan di produksi.");
  const passwordHash = await bcrypt.hash("password123", 10);
  for (const u of USERS) {
    await prisma.user.upsert({
      where: { email: u.email },
      update: { name: u.name, role: u.role },
      create: { ...u, passwordHash },
    });
  }
  console.log(`Seed selesai: ${USERS.length} user (password: password123).`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
