/** Pencarian sederhana lewat query string (?q=), tanpa JavaScript. */
export function SearchBox({
  placeholder,
  defaultValue,
  children,
}: {
  placeholder: string;
  defaultValue?: string;
  children?: React.ReactNode;
}) {
  return (
    <form role="search" className="flex flex-wrap items-center gap-2">
      <input
        type="search"
        name="q"
        defaultValue={defaultValue}
        placeholder={placeholder}
        aria-label={placeholder}
        className="input max-w-xs"
      />
      {children}
      <button type="submit" className="btn">Cari</button>
    </form>
  );
}
