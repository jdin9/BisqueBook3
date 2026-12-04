/** Tap-to-select chips: radio (one) or checkbox (many). Works in server and client components. */
export function Chips({
  name,
  options,
  selected,
  type = "checkbox",
  format,
}: {
  name: string;
  options: readonly ({ value: string; label: string } | string)[];
  selected: readonly (string | null | undefined)[];
  type?: "checkbox" | "radio";
  format?: (value: string) => string;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => {
        const value = typeof o === "string" ? o : o.value;
        const label = typeof o === "string" ? (format ? format(o) : o) : o.label;
        return (
          <label key={value} className="chip">
            <input type={type} name={name} value={value} defaultChecked={selected.includes(value)}
              className="peer sr-only" />
            <span className="chip-body">{label.charAt(0).toUpperCase() + label.slice(1)}</span>
          </label>
        );
      })}
    </div>
  );
}
