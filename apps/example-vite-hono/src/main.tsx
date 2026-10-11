import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@puckeditor/core/puck.css";
import "@pagekitjs/editor/styles.css";
import "@pagekitjs/fields/styles.css";
import "@pagekitjs/blocks/styles.css";
import { PageEditor } from "@pagekitjs/editor";
import { fetchTransport } from "@pagekitjs/persistence";
import { useEffect, useState, type FormEvent } from "react";
import { createRoot } from "react-dom/client";
import { kit } from "./kit";
import { productLinks } from "./links";

// Demo auth: the token comes from ?token= (or localStorage). Real hosts use their session cookie.
const params = new URLSearchParams(location.search);
if (params.get("token")) localStorage.setItem("pk-token", params.get("token")!);
const token = localStorage.getItem("pk-token") ?? "dev-token";
const transport = fetchTransport({ baseUrl: "/api", headers: { authorization: `Bearer ${token}` } });

function Pages() {
  const [items, setItems] = useState<Array<{ id: string; title: string; slug: string }> | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => void transport.listPages!().then(setItems, (e: Error) => setError(e.message)), []);
  const create = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    try {
      const p = await transport.create!({ title: String(f.get("title")), slug: String(f.get("slug")) });
      location.assign(`/edit/${p.id}`);
    } catch (err) {
      setError((err as Error).message);
    }
  };
  return (
    <main style={{ font: "14px/1.5 Inter, system-ui, sans-serif", maxWidth: 640, margin: "48px auto", padding: "0 16px" }}>
      <h1 style={{ fontSize: 20 }}>Pages</h1>
      {error ? <p role="alert" style={{ color: "#b42318" }}>{error}</p> : null}
      <ul>
        {items?.map((p) => (
          <li key={p.id}>
            <a href={`/edit/${p.id}`}>{p.title}</a> <a href={p.slug === "home" ? "/" : `/${p.slug}`} style={{ color: "#667" }}>/{p.slug === "home" ? "" : p.slug}</a>
          </li>
        ))}
      </ul>
      <form onSubmit={create} style={{ display: "flex", gap: 8 }}>
        <input name="title" placeholder="Title" required aria-label="Title" />
        <input name="slug" placeholder="slug" required aria-label="Slug" pattern="[a-z0-9]+(-[a-z0-9]+)*(/[a-z0-9]+(-[a-z0-9]+)*)*" />
        <button type="submit">Create page</button>
      </form>
    </main>
  );
}

function App() {
  const id = decodeURIComponent(location.pathname.replace(/^\/edit\/?/, "").replace(/\/$/, ""));
  if (!id) return <Pages />;
  return (
    <PageEditor
      kit={kit}
      transport={transport}
      pageId={id}
      linkProviders={[productLinks]}
      autosave={{ debounceMs: Number(params.get("debounce") ?? 800) }}
      onExit={() => location.assign("/edit")}
    />
  );
}

createRoot(document.getElementById("root")!).render(<App />);
