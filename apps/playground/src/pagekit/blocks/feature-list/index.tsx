export interface FeatureListProps {
  title: string;
  rating: number;
  features: Array<{ label: string }>;
}

/** Host code: styled with site tokens inline (the playground has no Tailwind build of its own). */
export default function FeatureList({ title, rating, features }: FeatureListProps) {
  return (
    <section data-pk="FeatureList" style={{ padding: "var(--pagekit-space-8) var(--pagekit-space-4)", color: "var(--pagekit-color-fg)" }}>
      <h2 style={{ margin: 0, fontFamily: "var(--pagekit-font-heading)" }}>{title}</h2>
      <p aria-label={`Rated ${rating} of 5`} style={{ color: "var(--pagekit-color-primary)", margin: "var(--pagekit-space-2) 0" }}>
        {"★".repeat(rating)}
        {"☆".repeat(Math.max(0, 5 - rating))}
      </p>
      <ul style={{ margin: 0, paddingLeft: "1.25em" }}>
        {(features ?? []).map((f, i) => (
          <li key={i}>{f.label}</li>
        ))}
      </ul>
    </section>
  );
}
