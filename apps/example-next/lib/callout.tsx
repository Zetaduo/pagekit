/** Public-site render of Callout. The admin app uses a different component for the same schema. */
export function SiteCallout({ title, body, tone, rating }: { title?: string; body?: string; tone?: string; rating?: number }) {
  const n = Math.max(0, Math.min(5, Math.round(Number(rating) || 0)));
  const toneClass = tone === "warning" ? "bg-pk-secondary text-pk-secondary-fg" : "bg-pk-muted text-pk-fg";
  return (
    <aside data-pk="Callout" data-host="next" data-tone={tone ?? "info"} data-rating={n} className={`rounded-pk-md p-4 ${toneClass}`}>
      {title ? <h2 className="text-xl font-semibold">{title}</h2> : null}
      {body ? <p className="mt-2">{body}</p> : null}
      <p className="mt-2" aria-label={`${n} out of 5`}>
        {"★".repeat(n)}
        {"☆".repeat(5 - n)}
      </p>
    </aside>
  );
}
