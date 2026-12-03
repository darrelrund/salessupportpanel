export function Kpi({ label, value, sub }: { label: string; value: React.ReactNode; sub?: string }) {
  return (
    <div className="card flex flex-col gap-0.5 !px-4 !py-3.5">
      <span className="text-[12.5px] font-medium text-mute">{label}</span>
      <span className="text-[24px] leading-tight font-bold tracking-tight tabular-nums">{value}</span>
      {sub && <span className="text-xs text-mute">{sub}</span>}
    </div>
  );
}
