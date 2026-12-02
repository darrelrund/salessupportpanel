/** Default masa berlaku SPH: 14 hari dari hari ini (zona Asia/Jakarta), format YYYY-MM-DD. */
export function defaultValidUntil(now: Date = new Date()): string {
  const d = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(d);
}
