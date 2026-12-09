/** Input teks berlabel; `required` hanya menandai (*) karena draf boleh belum lengkap. */
export function Field({
  id,
  label,
  value,
  onChange,
  required,
  type = "text",
  placeholder,
  list,
  className = "",
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  required?: boolean;
  type?: string;
  placeholder?: string;
  list?: string;
  className?: string;
}) {
  return (
    <div className={className}>
      <label htmlFor={id} className="field-label">
        {label}
        {required && <span className="text-bad"> *</span>}
      </label>
      <input id={id} type={type} className="input" value={value} placeholder={placeholder} list={list} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}
