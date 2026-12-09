import { isEmpty, num, str, type FieldDef, type FormData, type FormDef, type FormFlag } from "@/lib/forms";
import { formatDate, formatDateTime, formatRupiah } from "@/lib/format";
import { ROLE_LABELS } from "@/lib/roles";
import { PACKAGING_LABELS } from "@/modules/quotation/pricing";

const SPAN = { 1: "", 2: "md:col-span-2", 3: "md:col-span-3" } as const;

function display(f: FieldDef, v: unknown, data: FormData): string {
  if (isEmpty(v)) return "";
  const s = str(v);
  switch (f.type) {
    case "customer":
      return data.lookup.customers[s]?.name ?? s;
    case "product": {
      const p = data.lookup.products[s];
      return p ? `${p.name} (${p.code})` : s;
    }
    case "packaging":
      return PACKAGING_LABELS[s as keyof typeof PACKAGING_LABELS] ?? s;
    case "money":
      return formatRupiah(num(v));
    case "number":
      return num(v).toLocaleString("id-ID");
    case "date":
      return formatDate(s);
    default:
      return s;
  }
}

export function FormFlags({ flags }: { flags: readonly FormFlag[] }) {
  return flags.map((f, i) => (
    <div key={i} className={`callout ${f.tone === "bad" ? "callout-bad" : f.tone === "info" ? "callout-info" : "callout-warn"}`}>
      {f.text}
    </div>
  ));
}

/** Tampilan baca formulir: header, tabel, dan bagian approver yang sudah diisi. */
export function FormView({ def, data }: { def: FormDef; data: FormData }) {
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <section className="card">
        <h2 className="section-title mb-3">{def.formNumber} · {def.title}</h2>
        <dl className="grid gap-x-6 gap-y-3 md:grid-cols-3">
          {def.fields.map((f) => {
            const v = display(f, data.fields[f.key], data);
            return (
              <div key={f.key} className={SPAN[f.span ?? 1]}>
                <dt className="text-[12.5px] text-mute">{f.label}</dt>
                <dd className={`font-medium ${f.type === "textarea" ? "whitespace-pre-line" : ""}`}>{v || <span className="text-mute">—</span>}</dd>
              </div>
            );
          })}
        </dl>
      </section>

      {def.tables.map((t) => {
        const list = data.tables[t.key] ?? [];
        return (
          <div key={t.key} className="table-card">
            <table className="tbl" style={{ minWidth: Math.max(560, t.columns.length * 120) }}>
              <thead>
                <tr>
                  <th className="w-8">#</th>
                  {t.columns.map((c) => (
                    <th key={c.key} className={c.type === "number" || c.type === "money" ? "num" : ""}>{c.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {list.length === 0 && (
                  <tr>
                    <td colSpan={t.columns.length + 1} className="text-center text-mute">Belum ada baris.</td>
                  </tr>
                )}
                {list.map((row, i) => (
                  <tr key={i}>
                    <td className="text-mute tabular-nums">{i + 1}</td>
                    {t.columns.map((c) => (
                      <td key={c.key} className={c.type === "number" || c.type === "money" ? "num" : ""}>
                        {display(c, row[c.key], data) || <span className="text-mute">—</span>}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      })}

      {def.sections.map((s) => {
        const filled = data.sections[s.key];
        return (
          <section key={s.key} className="card">
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="section-title">{s.title}</h2>
              <span className="text-[12.5px] text-mute">
                {filled ? `Diisi ${filled.byName} · ${formatDateTime(new Date(filled.at))}` : `Diisi ${ROLE_LABELS[s.fillBy]} saat gilirannya`}
              </span>
            </div>
            <dl className="grid gap-x-6 gap-y-3 md:grid-cols-3">
              {s.fields.map((f) => (
                <div key={f.key} className={SPAN[f.span ?? (f.type === "textarea" ? 3 : 1)]}>
                  <dt className="text-[12.5px] text-mute">{f.label}</dt>
                  <dd className="font-medium whitespace-pre-line">
                    {(filled && display(f, filled.values[f.key], data)) || <span className="text-mute">—</span>}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        );
      })}
    </div>
  );
}
