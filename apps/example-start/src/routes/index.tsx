import { createFileRoute, Link, useNavigate, useRouter } from "@tanstack/react-router";
import { useState } from "react";
import { createAdminPage, listAdminPages } from "../server/fns";

export const Route = createFileRoute("/")({
  loader: () => listAdminPages(),
  component: Home,
});

function Home() {
  const pages = Route.useLoaderData();
  const navigate = useNavigate();
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [error, setError] = useState<string | null>(null);

  return (
    <main style={{ font: "15px/1.5 system-ui, sans-serif", maxWidth: 640, margin: "0 auto", padding: 24 }}>
      <h1 style={{ fontSize: 22 }}>Pages</h1>
      <p>This admin owns the editor and the content API. The public site is a separate server.</p>
      <ul>
        {pages.map((page) => (
          <li key={page.id}>
            <Link to="/pages/$id" params={{ id: page.id }}>{page.title}</Link>
            <span> /{page.slug}</span>
          </li>
        ))}
      </ul>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          setError(null);
          void createAdminPage({ data: { title, slug } }).then(async (result) => {
            if ("error" in result && result.error) {
              setError(result.error);
              return;
            }
            if ("id" in result && result.id) {
              await router.invalidate();
              await navigate({ to: "/pages/$id", params: { id: result.id } });
            }
          });
        }}
      >
        <h2 style={{ fontSize: 16 }}>New page</h2>
        <p>
          <label>
            Title <input value={title} onChange={(event) => setTitle(event.target.value)} name="title" required />
          </label>
        </p>
        <p>
          <label>
            Slug <input value={slug} onChange={(event) => setSlug(event.target.value)} name="slug" required placeholder="about" />
          </label>
        </p>
        {error ? <p role="alert">{error}</p> : null}
        <button type="submit">Create</button>
      </form>
    </main>
  );
}
