"use client";
import { useState } from "react";

export type VideoSource = { kind: "youtube" | "vimeo"; id: string } | { kind: "file"; src: string } | null;

export function parseVideoUrl(url: string | undefined): VideoSource {
  if (!url) return null;
  const yt = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{6,})/);
  if (yt) return { kind: "youtube", id: yt[1]! };
  const vm = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  if (vm) return { kind: "vimeo", id: vm[1]! };
  if (/^(https?:)?\/\/|^\//.test(url)) return { kind: "file", src: url };
  return null;
}

/** Client island: third-party players load only after a click (lazy embed); files use a native <video>. */
export function VideoEmbed({ url, poster, autoplay, title, editing }: { url?: string; poster?: string; autoplay: boolean; title: string; editing: boolean }) {
  const src = parseVideoUrl(url);
  const [active, setActive] = useState(false);
  if (!src) return <div className="flex size-full items-center justify-center text-sm text-pk-muted-fg">Add a YouTube, Vimeo or video file URL</div>;
  if (src.kind === "file") {
    return <video className="size-full object-cover" src={src.src} poster={poster || undefined} controls autoPlay={autoplay && !editing} muted={autoplay} playsInline />;
  }
  const embed = src.kind === "youtube"
    ? `https://www.youtube-nocookie.com/embed/${src.id}?autoplay=1`
    : `https://player.vimeo.com/video/${src.id}?autoplay=1`;
  if ((active || (autoplay && !editing))) {
    return <iframe className="size-full" src={embed} title={title} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" loading="lazy" />;
  }
  const thumb = poster || (src.kind === "youtube" ? `https://i.ytimg.com/vi/${src.id}/hqdefault.jpg` : undefined);
  return (
    <button type="button" aria-label={`Play ${title}`} disabled={editing} onClick={() => setActive(true)} className="group relative size-full bg-pk-fg/90">
      {thumb ? <img src={thumb} alt="" className="size-full object-cover opacity-80" loading="lazy" /> : null}
      <span className="absolute inset-0 m-auto flex size-16 items-center justify-center rounded-full bg-pk-bg/90 text-pk-fg shadow-pk-md transition-transform group-hover:scale-105">
        <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden><path d="M8 5v14l11-7z" fill="currentColor" /></svg>
      </span>
    </button>
  );
}
