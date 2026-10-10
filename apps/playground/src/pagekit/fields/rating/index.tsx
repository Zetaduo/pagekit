"use client";
import { defineField } from "@pagekitjs/core";

/** Host field discovered from fields/rating: 0–5 stars. */
export default defineField<number>({
  type: "rating",
  defaultValue: 0,
  render: ({ name, value, onChange, readOnly }) => (
    <div role="radiogroup" aria-label={name} style={{ display: "flex", gap: 4 }}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={`${n} star${n > 1 ? "s" : ""}`}
          disabled={readOnly}
          onClick={() => onChange(n)}
          style={{ font: "16px/1 sans-serif", background: "none", border: 0, cursor: "pointer", color: (value ?? 0) >= n ? "var(--pagekit-ui-accent)" : "var(--pagekit-ui-text-tertiary)" }}
        >
          ★
        </button>
      ))}
    </div>
  ),
});
