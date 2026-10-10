import Link from "next/link";
import { editorToken, getStorage } from "@/lib/server";
import { CreatePage } from "./create-page";

export const dynamic = "force-dynamic";

/** Server Component: lists pages straight from Storage (no API round trip). */
export default async function Pages() {
  const { items } = await (await getStorage()).list({ limit: 100 });
  return (
    <main style={{ font: "14px/1.5 system-ui, sans-serif", maxWidth: 640, margin: "48px auto", padding: "0 16px" }}>
      <h1 style={{ fontSize: 20 }}>Pages</h1>
      <ul>
        {items.map((p) => (
          <li key={p.id}>
            <Link href={`/edit/${p.id}`}>{p.title}</Link> <span style={{ color: "#667" }}>/{p.slug === "home" ? "" : p.slug}</span>
          </li>
        ))}
      </ul>
      <CreatePage token={editorToken()} />
    </main>
  );
}
