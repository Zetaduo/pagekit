import { UnauthorizedError, fetchTransport } from "@pagekitjs/persistence";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { readEditorToken, writeEditorToken } from "../editor/session";
import { getSiteUrl } from "../server/fns";

export const Route = createFileRoute("/")({
  loader: () => getSiteUrl(),
  component: Home,
});

function Home() {
  const { siteUrl } = Route.useLoaderData();
  const navigate = useNavigate();
  const [ready, setReady] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [pages, setPages] = useState<Array<{ id: string; title: string; slug: string }> | null>(null);
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setToken(readEditorToken());
    setReady(true);
  }, []);

  useEffect(() => {
    if (!token) return;
    const transport = fetchTransport({ baseUrl: "/api/pagekit", headers: { authorization: `Bearer ${token}` } });
    let cancel = false;
    void transport.listPages?.().then((items) => {
      if (!cancel) setPages(items);
    }).catch((e: unknown) => {
      if (cancel) return;
      if (UnauthorizedError.is(e)) {
        writeEditorToken(null);
        setToken(null);
        setPages(null);
        setError("That token was rejected.");
        return;
      }
      setError(e instanceof Error ? e.message : "Could not list pages");
    });
    return () => {
      cancel = true;
    };
  }, [token]);

  if (!ready) return <p style={{ font: "14px/1.4 sans-serif", padding: 24 }}>Loading…</p>;

  return (
    <main style={{ font: "15px/1.5 system-ui, sans-serif", maxWidth: 640, margin: "0 auto", padding: 24 }}>
      <h1 style={{ fontSize: 22 }}>Pages</h1>
      <p>This admin owns the editor and the content API. The public site is a separate server{siteUrl ? ` at ${siteUrl}` : ""}.</p>
      {error ? <p role="alert">{error}</p> : null}
      {!token ? (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            const next = draft.trim();
            if (!next) return;
            writeEditorToken(next);
            setError(null);
            setToken(next);
          }}
        >
          <p>Enter the editor bearer. The server does not send it to the browser. Writes use the same check as the API.</p>
          <p>
            <label>
              Editor token <input value={draft} onChange={(event) => setDraft(event.target.value)} name="token" type="password" autoComplete="current-password" required />
            </label>
          </p>
          <button type="submit">Continue</button>
        </form>
      ) : (
        <>
          <p>
            <button
              type="button"
              onClick={() => {
                writeEditorToken(null);
                setToken(null);
                setPages(null);
              }}
            >
              Forget token
            </button>
          </p>
          <ul>
            {(pages ?? []).map((page) => (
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
              const transport = fetchTransport({ baseUrl: "/api/pagekit", headers: { authorization: `Bearer ${token}` } });
              void transport.create?.({ title, slug }).then(async (page) => {
                await navigate({ to: "/pages/$id", params: { id: page.id } });
              }).catch((e: unknown) => {
                if (UnauthorizedError.is(e)) {
                  writeEditorToken(null);
                  setToken(null);
                  setError("That token was rejected.");
                  return;
                }
                setError(e instanceof Error ? e.message : "Could not create the page");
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
            <button type="submit">Create</button>
          </form>
        </>
      )}
    </main>
  );
}
