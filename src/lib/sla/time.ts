/**
 * Perhitungan jam kerja untuk SLA. Fungsi murni, mudah dites.
 *
 * Jam kerja: Senin–Jumat 08.00–17.00 WIB (Asia/Jakarta, UTC+7 tanpa DST) = 9 jam per hari kerja.
 * Hari libur nasional belum diperhitungkan (bisa ditambah lewat daftar tanggal nanti).
 */
export const WORK_START_HOUR = 8;
export const WORK_END_HOUR = 17;
export const WORK_HOURS_PER_DAY = WORK_END_HOUR - WORK_START_HOUR;

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** WIB = UTC+7. Waktu "lokal" di bawah dihitung sebagai ms UTC + offset. */
const WIB_OFFSET = 7 * HOUR;

function dayWindow(localDayStart: number): [number, number] | null {
  const dow = new Date(localDayStart).getUTCDay(); // 0 = Minggu, 6 = Sabtu
  if (dow === 0 || dow === 6) return null;
  return [localDayStart + WORK_START_HOUR * HOUR, localDayStart + WORK_END_HOUR * HOUR];
}

const startOfLocalDay = (local: number) => Math.floor(local / DAY) * DAY;

/** Tambah sejumlah jam kerja ke `start`. Hasilnya selalu di dalam jam kerja (kecuali hours = 0). */
export function addWorkingHours(start: Date, hours: number): Date {
  if (hours <= 0) return new Date(start);
  let remaining = hours * HOUR;
  let local = start.getTime() + WIB_OFFSET;
  for (let guard = 0; guard < 3660; guard++) {
    const dayStart = startOfLocalDay(local);
    const win = dayWindow(dayStart);
    if (win) {
      const cursor = Math.max(local, win[0]);
      if (cursor < win[1]) {
        const available = win[1] - cursor;
        if (remaining <= available) return new Date(cursor + remaining - WIB_OFFSET);
        remaining -= available;
      }
    }
    local = dayStart + DAY;
  }
  throw new Error("addWorkingHours: rentang terlalu panjang");
}

/** Jumlah ms jam kerja di antara `a` dan `b` (0 bila b <= a). */
export function workingMsBetween(a: Date, b: Date): number {
  let from = a.getTime() + WIB_OFFSET;
  const to = b.getTime() + WIB_OFFSET;
  let total = 0;
  for (let guard = 0; from < to && guard < 3660; guard++) {
    const dayStart = startOfLocalDay(from);
    const win = dayWindow(dayStart);
    if (win) {
      const s = Math.max(from, win[0]);
      const e = Math.min(to, win[1]);
      if (e > s) total += e - s;
    }
    from = dayStart + DAY;
  }
  return total;
}

/** "45 menit", "3 jam", "1 hari 2 jam" (dalam jam kerja bila `working`). */
export function formatDuration(ms: number, working: boolean): string {
  const minutes = Math.max(0, Math.round(ms / 60_000));
  const suffix = working ? " kerja" : "";
  if (minutes < 60) return `${minutes} menit${suffix}`;
  const hours = Math.floor(minutes / 60);
  const perDay = working ? WORK_HOURS_PER_DAY : 24;
  if (hours < perDay) return `${hours} jam${suffix}`;
  const days = Math.floor(hours / perDay);
  const rest = hours % perDay;
  return rest > 0 ? `${days} hari ${rest} jam${suffix}` : `${days} hari${suffix}`;
}
