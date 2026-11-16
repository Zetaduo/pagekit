/** Editor input for the `rating` field schema. The public site does not load this. */
export function RatingInput({
  value,
  onChange,
  readOnly,
  field,
}: {
  value?: number;
  onChange: (value: number) => void;
  readOnly?: boolean;
  field?: { label?: string };
}) {
  const current = typeof value === "number" ? value : 0;
  return (
    <div role="radiogroup" aria-label={field?.label ?? "Rating"} style={{ display: "flex", gap: 4 }}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={current === n}
          aria-label={`${n} star${n > 1 ? "s" : ""}`}
          disabled={readOnly}
          onClick={() => onChange(n)}
          style={{ font: "16px/1 sans-serif", background: "none", border: 0, cursor: "pointer" }}
        >
          {n <= current ? "★" : "☆"}
        </button>
      ))}
    </div>
  );
}
