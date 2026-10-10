"use client";
import { fetchTransport } from "@pagekitjs/persistence";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

export function CreatePage({ token }: { token: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    try {
      const t = fetchTransport({ baseUrl: "/api/pagekit", headers: { authorization: `Bearer ${token}` } });
      const p = await t.create!({ title: String(f.get("title")), slug: String(f.get("slug")) });
      router.push(`/edit/${p.id}`);
    } catch (err) {
      setError((err as Error).message);
    }
  };
  return (
    <form onSubmit={submit} style={{ display: "flex", gap: 8 }}>
      {error ? <p role="alert">{error}</p> : null}
      <input name="title" placeholder="Title" aria-label="Title" required />
      <input name="slug" placeholder="slug" aria-label="Slug" required />
      <button type="submit">Create page</button>
    </form>
  );
}
