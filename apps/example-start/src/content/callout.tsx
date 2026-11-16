/** Admin render of the shared Callout block. The public site uses a different component. */
export function AdminCallout({ title, body, tone, rating }: { title?: string; body?: string; tone?: string; rating?: number }) {
  const n = Math.max(0, Math.min(5, Math.round(Number(rating) || 0)));
  return (
    <aside data-pk="Callout" data-host="admin" data-tone={tone ?? "info"}>
      {title ? <strong>{title}</strong> : null}
      {body ? <p>{body}</p> : null}
      <p>{n}/5</p>
    </aside>
  );
}
