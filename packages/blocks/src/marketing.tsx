import { animationAttrs, animationItemAttrs, defineComponent, gradientCss, interactionAttrs, isSafeHref, parallaxAttrs, type AnimationValue, type GradientValue, type Responsive } from "@pagekitjs/core";
import { CountUp } from "./CountUp";
import type { CSSProperties } from "react";
import { IconGlyph } from "./IconGlyph";
import { CarouselIsland, FormIsland, TabsIsland, type FormSubmitHandler } from "./islands";
import { Band, Cta, ctaFields, Intro, Media, TextLink, type CtaValue } from "./parts";
import { cn, columnOptions, opts, rcols, responsiveSelect, rvars, toggle, toneClass, toneOptions, type ImageValue, type LinkValue, type Tone, section, motionField } from "./util";

/* Extended block library (roadmap Phase 6b). Token-driven (no hard-coded colours), RSC-safe renders; the only
   client code is the Tabs/Form islands and lucide icons. Responsive props use the `responsive` field. */

type Cols = number | Responsive<number>;
const colsField = (label = "Columns") => responsiveSelect(label, columnOptions);
const introFields = {
  eyebrow: { type: "text" },
  title: { type: "text", contentEditable: true },
  intro: { type: "textarea" },
} as const;
const bandFields = {
  background: { type: "select", options: toneOptions, ...section("Background") },
  padding: { type: "radio", label: "Vertical padding", options: opts(["sm", "S"], ["md", "M"], ["lg", "L"]), ...section("Spacing") },
  anchorId: { type: "text", label: "Anchor ID", ...section("Content") },
} as const;
type BandProps = { background: Tone; padding: "sm" | "md" | "lg"; anchorId?: string; animation?: AnimationValue | null };

/* Motion (#28): entrances go on the band content (staggered blocks animate their intro + items), hover/tap on items.
   Defaults are subtle in-view reveals; the editor canvas keeps them static unless "Play animations" is on. */
type Anim = AnimationValue | null | undefined;
const enter = (a: Anim, stagger = false) => animationAttrs(a, { stagger, interactions: false });
const item = (a: Anim, i: number, interactive = false) => ({ ...animationItemAttrs(i, a), ...(interactive ? interactionAttrs(a) : {}) });
const reveal = (extra: Partial<AnimationValue> = {}): AnimationValue => ({ preset: "fade-up", trigger: "in-view", ...extra });
const lines = (s: string | undefined) => (s ?? "").split("\n").map((l) => l.trim()).filter(Boolean);
const link = (href: string): LinkValue => ({ href });

/* ---------------- Hero ---------------- */
type HeroLayout = "centered" | "split" | "background";
export interface HeroProps extends BandProps {
  layout: HeroLayout; eyebrow?: string; title: string; subtitle?: string;
  primary: CtaValue | null; secondary: CtaValue | null; image: ImageValue | null; gradient: GradientValue | null; minHeight: "auto" | "md" | "lg" | "screen";
}
const heroMinH = { auto: "", md: "min-h-[28rem]", lg: "min-h-[36rem]", screen: "min-h-[85vh]" } as const;
export const Hero = defineComponent<HeroProps>({
  name: "Hero",
  category: "marketing",
  icon: "panel-top",
  keywords: ["header", "banner", "landing", "intro"],
  fields: {
    layout: { type: "radio", options: opts<HeroLayout>(["centered", "Centered"], ["split", "Split"], ["background", "Image bg"]), ...section("Layout") },
    eyebrow: { type: "text" },
    title: { type: "textarea", contentEditable: true },
    subtitle: { type: "textarea" },
    primary: ctaFields("Primary action"),
    secondary: ctaFields("Secondary action"),
    image: { type: "image" } as never,
    gradient: { type: "gradient", label: "Background gradient", ...section("Background") } as never,
    minHeight: { type: "select", label: "Min height", options: opts(["auto", "Auto"], ["md", "M"], ["lg", "L"], ["screen", "Screen"]), ...section("Size") },
    ...bandFields,
    animation: motionField({ stagger: true, parallax: true, interactions: false }),
  },
  defaultProps: {
    layout: "centered", eyebrow: "New", title: "Build pages your team can actually ship", subtitle: "A visual editor that stays inside your design system.",
    primary: { label: "Get started", link: link("#") }, secondary: { label: "Learn more", link: link("#") }, image: null, gradient: null, minHeight: "auto",
    background: "none", padding: "lg", animation: { preset: "fade-up", trigger: "load", stagger: 90, duration: 700 },
  },
  render: ({ layout, eyebrow, title, subtitle, primary, secondary, image, gradient, minHeight, background, padding, anchorId, puck, animation }) => {
    const bg = layout === "background";
    const style: CSSProperties = gradient ? { backgroundImage: gradientCss(gradient) } : {};
    const px = parallaxAttrs(animation);
    const copy = (
      <div {...enter(animation, true)} className={cn("flex flex-col gap-5", layout === "split" ? "items-start text-left" : "mx-auto max-w-pk-md items-center text-center")}>
        {eyebrow ? <span {...item(animation, 0)} className={cn("inline-flex h-7 items-center rounded-full border px-3 text-xs font-semibold tracking-wide uppercase", bg ? "border-pk-bg/30 bg-pk-bg/10 text-pk-bg" : "border-pk-border bg-pk-surface text-pk-primary")}>{eyebrow}</span> : null}
        <h1 {...item(animation, 1)} className="font-pk-heading text-4xl leading-[1.05] font-bold tracking-tight text-balance sm:text-5xl lg:text-6xl">{title}</h1>
        {subtitle ? <p {...item(animation, 2)} className={cn("max-w-pk-sm text-lg leading-relaxed text-pretty sm:text-xl", bg ? "text-pk-bg/85" : "text-pk-muted-fg")}>{subtitle}</p> : null}
        {primary?.label || secondary?.label ? (
          <div {...item(animation, 3)} className="mt-2 flex flex-wrap items-center gap-3">
            <Cta cta={primary} size="lg" puck={puck} icon="arrow-right" />
            <Cta cta={secondary} size="lg" variant={bg ? "ghost" : "outline"} puck={puck} />
          </div>
        ) : null}
      </div>
    );
    if (bg) {
      return (
        <section data-pk="Hero" id={anchorId || undefined} className={cn("relative isolate flex w-full items-center overflow-hidden px-4 text-pk-bg sm:px-6", heroMinH[minHeight] || "min-h-[28rem]", padding === "sm" ? "py-12" : padding === "lg" ? "py-28" : "py-20")} style={style}>
          {/* Layered parallax (#28): the media layer is taller than the band so it can move without gaps. */}
          <div {...px} className={cn("absolute inset-x-0 -z-20", px["data-pk-parallax"] !== undefined ? "-inset-y-[12%]" : "inset-y-0")}>
            <Media puck={puck} image={image} eager className="size-full object-cover" />
          </div>
          <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-pk-fg/80 via-pk-fg/50 to-pk-fg/25" />
          <div className="mx-auto w-full max-w-pk-lg">{copy}</div>
        </section>
      );
    }
    return (
      <Band name="Hero" tone={toneClass[background]} pad={padding} id={anchorId} style={style} className={cn("flex items-center", heroMinH[minHeight])}>
        {layout === "split" ? (
          <div className="grid items-center gap-10 md:grid-cols-2 md:gap-14">
            {copy}
            <div {...px} className="w-full"><Media puck={puck} image={image} eager placeholderAspect="4/3" className="aspect-[4/3] w-full rounded-pk-xl object-cover shadow-pk-lg" /></div>
          </div>
        ) : (
          <>
            {copy}
            {image?.src ? <Media puck={puck} image={image} eager className="mx-auto mt-14 aspect-video w-full max-w-pk-lg rounded-pk-xl border border-pk-border object-cover shadow-pk-lg" /> : null}
          </>
        )}
      </Band>
    );
  },
});

/* ---------------- Cards ---------------- */
interface CardItem { image: ImageValue | null; title: string; body?: string; link?: LinkValue | null; linkLabel?: string }
export interface CardsProps extends BandProps { eyebrow?: string; title?: string; intro?: string; items: CardItem[]; columns: Cols; style: "elevated" | "outline" | "flat" }
const cardStyle = { elevated: "bg-pk-bg shadow-pk-md", outline: "border border-pk-border bg-pk-bg", flat: "bg-pk-surface" } as const;
export const Cards = defineComponent<CardsProps>({
  name: "Cards",
  category: "marketing",
  icon: "layout-panel-top",
  keywords: ["card", "blog", "posts", "grid"],
  fields: {
    ...introFields,
    items: {
      type: "array", label: "Cards",
      arrayFields: { image: { type: "image" }, title: { type: "text" }, body: { type: "textarea" }, link: { type: "link" }, linkLabel: { type: "text", label: "Link label" } },
      defaultItemProps: { image: null, title: "Card title", body: "A short description.", link: null, linkLabel: "Read more" },
      getItemSummary: (i: CardItem) => i.title,
    } as never,
    columns: colsField(),
    style: { type: "radio", options: opts(["elevated", "Elevated"], ["outline", "Outline"], ["flat", "Flat"]) },
    ...bandFields,
    animation: motionField({ stagger: true }),
  },
  defaultProps: {
    title: "From the blog", intro: "", columns: { base: 1, sm: 2, lg: 3 }, style: "outline", background: "none", padding: "md", animation: reveal({ stagger: 80, hover: "lift" }),
    items: [1, 2, 3].map((i) => ({ image: null, title: `Card ${i}`, body: "A short description of what this card is about.", link: null, linkLabel: "Read more" })),
  },
  render: ({ eyebrow, title, intro, items, columns, style, background, padding, anchorId, puck, animation }) => (
    <Band name="Cards" tone={toneClass[background]} pad={padding} id={anchorId} motion={enter(animation, true)}>
      <Intro eyebrow={eyebrow} title={title} intro={intro} item={item(animation, 0)} />
      <ul className={cn(rcols, "gap-6")} style={rvars("pk-c", columns) as CSSProperties}>
        {items.map((c, i) => (
          <li key={i} {...item(animation, i + 1, true)} className={cn("flex flex-col overflow-hidden rounded-pk-lg", cardStyle[style])}>
            {c.image?.src ? <Media puck={puck} image={c.image} className="aspect-[16/10] w-full object-cover" /> : null}
            <div className="flex flex-1 flex-col gap-2 p-6">
              <h3 className="font-pk-heading text-lg font-semibold">{c.title}</h3>
              {c.body ? <p className="text-sm leading-relaxed text-pk-muted-fg">{c.body}</p> : null}
              {c.link?.href && c.linkLabel ? (
                <TextLink puck={puck} link={c.link} className="mt-auto inline-flex items-center gap-1 pt-3 text-sm font-medium text-pk-primary hover:underline">
                  {c.linkLabel}<IconGlyph name="arrow-right" size={14} />
                </TextLink>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
    </Band>
  ),
});

/* ---------------- Feature grid ---------------- */
interface FeatureItem { icon: string; title: string; body?: string }
export interface FeatureGridProps extends BandProps { eyebrow?: string; title?: string; intro?: string; items: FeatureItem[]; columns: Cols; iconStyle: "tile" | "plain"; align: "left" | "center" }
export const FeatureGrid = defineComponent<FeatureGridProps>({
  name: "FeatureGrid",
  label: "Feature grid",
  category: "marketing",
  icon: "grid-2x2-check",
  keywords: ["features", "benefits", "icons"],
  fields: {
    ...introFields,
    items: {
      type: "array", label: "Features",
      arrayFields: { icon: { type: "icon" }, title: { type: "text" }, body: { type: "textarea" } },
      defaultItemProps: { icon: "sparkles", title: "Feature", body: "Explain the benefit in one sentence." },
      getItemSummary: (i: FeatureItem) => i.title,
    } as never,
    columns: colsField(),
    iconStyle: { type: "radio", label: "Icon style", options: opts(["tile", "Tile"], ["plain", "Plain"]) },
    align: { type: "radio", options: opts(["left", "Left"], ["center", "Center"]) },
    ...bandFields,
    animation: motionField({ stagger: true }),
  },
  defaultProps: {
    eyebrow: "Features", title: "Everything you need", intro: "Blocks, fields and themes that stay consistent with your brand.", columns: { base: 1, sm: 2, md: 3 }, iconStyle: "tile", align: "left", background: "none", padding: "md", animation: reveal({ stagger: 60 }),
    items: [["zap", "Fast"], ["shield-check", "Safe"], ["palette", "On brand"], ["layers", "Composable"], ["globe", "Anywhere"], ["sparkles", "Delightful"]].map(([icon, title]) => ({ icon: icon!, title: title!, body: "Explain the benefit in one sentence." })),
  },
  render: ({ eyebrow, title, intro, items, columns, iconStyle, align, background, padding, anchorId, animation }) => (
    <Band name="FeatureGrid" tone={toneClass[background]} pad={padding} id={anchorId} motion={enter(animation, true)}>
      <Intro eyebrow={eyebrow} title={title} intro={intro} item={item(animation, 0)} />
      <ul className={cn(rcols, "gap-x-8 gap-y-10")} style={rvars("pk-c", columns) as CSSProperties}>
        {items.map((f, i) => (
          <li key={i} {...item(animation, i + 1, true)} className={cn("flex flex-col gap-3", align === "center" && "items-center text-center")}>
            {f.icon ? (
              <span className={cn("inline-flex text-pk-primary", iconStyle === "tile" && "size-11 items-center justify-center rounded-pk-md bg-pk-primary/10")}><IconGlyph name={f.icon} size={iconStyle === "tile" ? 22 : 28} /></span>
            ) : null}
            <h3 className="font-pk-heading text-lg font-semibold">{f.title}</h3>
            {f.body ? <p className="text-sm leading-relaxed text-pk-muted-fg">{f.body}</p> : null}
          </li>
        ))}
      </ul>
    </Band>
  ),
});

/* ---------------- Accordion & FAQ (native <details>, no JS) ---------------- */
interface QA { title: string; content: string }
function Disclosures({ items, exclusive, group, firstOpen }: { items: QA[]; exclusive: boolean; group: string; firstOpen: boolean }) {
  return (
    <div data-pk-disclosures="" className="divide-y divide-pk-border border-y border-pk-border">
      {items.map((q, i) => (
        <details key={i} name={exclusive ? group : undefined} open={firstOpen && i === 0} className="group">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-left font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pk-primary [&::-webkit-details-marker]:hidden">
            <span>{q.title}</span>
            <span aria-hidden className="flex size-6 shrink-0 items-center justify-center rounded-full border border-pk-border text-pk-muted-fg transition-transform group-open:rotate-45">
              <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round"><path d="M8 3v10M3 8h10" /></svg>
            </span>
          </summary>
          <div className="pb-5 leading-relaxed whitespace-pre-line text-pk-muted-fg">{q.content}</div>
        </details>
      ))}
    </div>
  );
}
const qaArray = (label: string, a: string, b: string) => ({
  type: "array", label,
  arrayFields: { title: { type: "text", label: a }, content: { type: "textarea", label: b } },
  defaultItemProps: { title: "Question", content: "Answer." },
  getItemSummary: (i: QA) => i.title,
}) as never;

export interface AccordionProps { items: QA[]; exclusive: boolean; firstOpen: boolean }
export const Accordion = defineComponent<AccordionProps>({
  name: "Accordion",
  category: "marketing",
  icon: "chevrons-up-down",
  keywords: ["collapse", "disclosure", "expand"],
  fields: { items: qaArray("Items", "Title", "Content"), exclusive: toggle("One open at a time"), firstOpen: toggle("First item open") },
  defaultProps: { exclusive: true, firstOpen: true, items: [{ title: "First item", content: "Content for the first item." }, { title: "Second item", content: "Content for the second item." }, { title: "Third item", content: "Content for the third item." }] },
  render: ({ items, exclusive, firstOpen, id }) => <div data-pk="Accordion" className="w-full"><Disclosures items={items} exclusive={exclusive} group={`pk-acc-${id}`} firstOpen={firstOpen} /></div>,
});

export interface FAQProps extends BandProps { eyebrow?: string; title?: string; intro?: string; items: QA[]; structuredData: boolean }
export const FAQ = defineComponent<FAQProps>({
  name: "FAQ",
  category: "marketing",
  icon: "message-circle-question",
  keywords: ["questions", "help", "support"],
  fields: { ...introFields, items: qaArray("Questions", "Question", "Answer"), structuredData: toggle("FAQPage structured data"), ...bandFields, animation: motionField({ interactions: false }) },
  defaultProps: {
    title: "Frequently asked questions", structuredData: true, background: "none", padding: "md", animation: reveal(),
    items: [
      { title: "Do I need a backend?", content: "No. pagekit ships storage contracts and reference adapters; bring your own." },
      { title: "Can I use my own components?", content: "Yes. Register them in a kit and they appear in the editor." },
      { title: "Does it work with Next.js?", content: "Yes, rendering is RSC-safe." },
    ],
  },
  render: ({ eyebrow, title, intro, items, structuredData, background, padding, anchorId, id, animation }) => (
    <Band name="FAQ" tone={toneClass[background]} pad={padding} width="md" id={anchorId} motion={enter(animation)}>
      <Intro eyebrow={eyebrow} title={title} intro={intro} />
      <Disclosures items={items} exclusive={false} group={`pk-faq-${id}`} firstOpen={false} />
      {structuredData ? (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: items.map((q) => ({ "@type": "Question", name: q.title, acceptedAnswer: { "@type": "Answer", text: q.content } })) }).replace(/</g, "\\u003c") }} />
      ) : null}
    </Band>
  ),
});

/* ---------------- Tabs ---------------- */
interface TabItem { label: string; title?: string; body: string; image: ImageValue | null }
export interface TabsProps { items: TabItem[]; variant: "underline" | "pills"; align: "left" | "center" }
export const Tabs = defineComponent<TabsProps>({
  name: "Tabs",
  category: "marketing",
  icon: "folder-kanban",
  keywords: ["tabbed", "switcher", "panels"],
  fields: {
    items: {
      type: "array", label: "Tabs",
      arrayFields: { label: { type: "text" }, title: { type: "text" }, body: { type: "textarea" }, image: { type: "image" } },
      defaultItemProps: { label: "Tab", title: "", body: "Panel content.", image: null },
      getItemSummary: (i: TabItem) => i.label,
    } as never,
    variant: { type: "radio", options: opts(["underline", "Underline"], ["pills", "Pills"]) },
    align: { type: "radio", options: opts(["left", "Left"], ["center", "Center"]) },
  },
  defaultProps: {
    variant: "underline", align: "left",
    items: [{ label: "Design", title: "Design in context", body: "Edit on the real page with your real components.", image: null }, { label: "Publish", title: "Publish safely", body: "Drafts, previews and revisions.", image: null }, { label: "Scale", title: "Scale with confidence", body: "Typed content and migrations.", image: null }],
  },
  render: ({ items, variant, align, puck }) => (
    <div data-pk="Tabs" className={cn("w-full", align === "center" && "[&_[role=tablist]]:mx-auto [&_[role=tablist]]:w-fit [&_[role=tablist]]:justify-center")}>
      <TabsIsland variant={variant} editing={!!puck?.isEditing} labels={items.map((t) => t.label)}
        panels={items.map((t, i) => (
          <div key={i} className={cn("grid items-center gap-8", t.image?.src && "md:grid-cols-2")}>
            <div className="flex flex-col gap-3">
              {t.title ? <h3 className="font-pk-heading text-2xl font-semibold tracking-tight">{t.title}</h3> : null}
              <p className="leading-relaxed whitespace-pre-line text-pk-muted-fg">{t.body}</p>
            </div>
            {t.image?.src ? <Media puck={puck} image={t.image} className="aspect-[4/3] w-full rounded-pk-lg object-cover" /> : null}
          </div>
        ))} />
    </div>
  ),
});

/* ---------------- Testimonial ---------------- */
export interface TestimonialProps extends BandProps { quote: string; name: string; role?: string; avatar: ImageValue | null; rating: number; layout: "centered" | "card" }
export const Testimonial = defineComponent<TestimonialProps>({
  name: "Testimonial",
  category: "marketing",
  icon: "message-square-quote",
  keywords: ["review", "quote", "social proof"],
  fields: {
    quote: { type: "textarea", contentEditable: true }, name: { type: "text" }, role: { type: "text", label: "Role / company" }, avatar: { type: "image" } as never,
    rating: { type: "number", label: "Rating (0–5)", min: 0, max: 5 }, layout: { type: "radio", options: opts(["centered", "Centered"], ["card", "Card"]) }, ...bandFields,
    animation: motionField({ interactions: false }),
  },
  defaultProps: { quote: "We shipped our new marketing site in a week, and the team edits it without filing tickets.", name: "Ada Lovelace", role: "Head of Growth, Analytical", avatar: null, rating: 5, layout: "centered", background: "none", padding: "md", animation: reveal({ preset: "zoom-in" }) },
  render: ({ quote, name, role, avatar, rating, layout, background, padding, anchorId, puck, animation }) => {
    const r = Math.max(0, Math.min(5, Math.round(rating || 0)));
    return (
      <Band name="Testimonial" tone={toneClass[background]} pad={padding} width="md" id={anchorId} motion={enter(animation)}>
        <figure className={cn("flex flex-col gap-6", layout === "card" ? "rounded-pk-xl border border-pk-border bg-pk-bg p-8 shadow-pk-sm sm:p-10" : "items-center text-center")}>
          {r ? (
            <div className="flex gap-0.5 text-pk-accent" role="img" aria-label={`${r} out of 5 stars`}>
              {Array.from({ length: 5 }, (_, i) => <svg key={i} viewBox="0 0 20 20" width="18" height="18" aria-hidden fill={i < r ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.25"><path d="M10 1.8l2.5 5.2 5.7.8-4.1 4 1 5.6L10 14.7l-5.1 2.7 1-5.6-4.1-4 5.7-.8z" /></svg>)}
            </div>
          ) : null}
          <blockquote className={cn("font-pk-heading leading-snug font-medium text-balance", layout === "card" ? "text-xl" : "text-2xl sm:text-3xl")}>“{quote}”</blockquote>
          <figcaption className={cn("flex items-center gap-3", layout === "centered" && "justify-center")}>
            {avatar?.src ? <Media puck={puck} image={avatar} className="size-11 rounded-full object-cover" /> : <span aria-hidden className="flex size-11 items-center justify-center rounded-full bg-pk-muted font-semibold text-pk-muted-fg">{name.slice(0, 1)}</span>}
            <span className="flex flex-col text-left"><span className="font-semibold">{name}</span>{role ? <span className="text-sm text-pk-muted-fg">{role}</span> : null}</span>
          </figcaption>
        </figure>
      </Band>
    );
  },
});

/* ---------------- Testimonials (grid / carousel) ---------------- */
interface Quote { quote: string; name: string; role?: string; avatar: ImageValue | null }
export interface TestimonialsProps extends BandProps { eyebrow?: string; title?: string; intro?: string; items: Quote[]; layout: "grid" | "carousel"; autoplay: boolean; interval: number }
export const Testimonials = defineComponent<TestimonialsProps>({
  name: "Testimonials",
  category: "marketing",
  icon: "messages-square",
  keywords: ["reviews", "quotes", "carousel", "slider", "social proof"],
  fields: {
    ...introFields,
    items: {
      type: "array", label: "Quotes",
      arrayFields: { quote: { type: "textarea" }, name: { type: "text" }, role: { type: "text", label: "Role / company" }, avatar: { type: "image" } },
      defaultItemProps: { quote: "A short, specific quote.", name: "Name", role: "", avatar: null },
      getItemSummary: (q: Quote) => q.name,
    } as never,
    layout: { type: "radio", options: opts(["grid", "Grid"], ["carousel", "Carousel"]), ...section("Layout") },
    autoplay: { ...toggle("Autoplay (carousel)"), ...section("Motion") },
    interval: { type: "number", label: "Autoplay interval (s)", min: 2, max: 20, ...section("Motion") },
    ...bandFields,
    animation: motionField({ stagger: true }),
  },
  defaultProps: {
    title: "Loved by teams", layout: "carousel", autoplay: false, interval: 6, background: "none", padding: "md", animation: reveal({ stagger: 80 }),
    items: [
      { quote: "We shipped our new marketing site in a week.", name: "Ada Lovelace", role: "Head of Growth, Analytical", avatar: null },
      { quote: "Our editors stopped filing tickets for copy changes.", name: "Grace Hopper", role: "CTO, Compiler Co.", avatar: null },
      { quote: "It stays inside our design system, which is the whole point.", name: "Alan Turing", role: "Design lead, Enigma", avatar: null },
      { quote: "Revisions and previews made publishing boring, in a good way.", name: "Katherine Johnson", role: "Content, Orbit", avatar: null },
    ],
  },
  render: ({ eyebrow, title, intro, items, layout, autoplay, interval, background, padding, anchorId, puck, animation }) => {
    const cards = items.map((q, i) => (
      <li key={i} {...item(animation, i + 1, true)} className={cn("flex flex-col justify-between gap-6 rounded-pk-xl border border-pk-border bg-pk-bg p-6 sm:p-8", layout === "carousel" && "shrink-0 basis-[85%] snap-start sm:basis-[calc(50%-0.75rem)] lg:basis-[calc((100%-3rem)/3)]")}>
        <blockquote className="font-pk-heading text-lg leading-snug font-medium text-pretty">“{q.quote}”</blockquote>
        <div className="flex items-center gap-3">
          {q.avatar?.src ? <Media puck={puck} image={q.avatar} className="size-10 rounded-full object-cover" /> : <span aria-hidden className="flex size-10 items-center justify-center rounded-full bg-pk-muted font-semibold text-pk-muted-fg">{q.name.slice(0, 1)}</span>}
          <span className="flex flex-col"><span className="font-semibold">{q.name}</span>{q.role ? <span className="text-sm text-pk-muted-fg">{q.role}</span> : null}</span>
        </div>
      </li>
    ));
    return (
      <Band name="Testimonials" tone={toneClass[background]} pad={padding} id={anchorId} motion={enter(animation, true)}>
        <Intro eyebrow={eyebrow} title={title} intro={intro} item={item(animation, 0)} />
        {layout === "carousel" ? (
          <CarouselIsland label={title || "Testimonials"} autoplay={autoplay} interval={interval} editing={!!puck?.isEditing}>{cards}</CarouselIsland>
        ) : (
          <ul className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">{cards}</ul>
        )}
      </Band>
    );
  },
});

/* ---------------- Pricing ---------------- */
interface Plan { name: string; price: string; period?: string; description?: string; features: string; cta: CtaValue | null; highlighted: boolean; badge?: string }
export interface PricingProps extends BandProps { eyebrow?: string; title?: string; intro?: string; plans: Plan[] }
export const Pricing = defineComponent<PricingProps>({
  name: "Pricing",
  category: "marketing",
  icon: "badge-dollar-sign",
  keywords: ["plans", "tiers", "price"],
  fields: {
    ...introFields,
    plans: {
      type: "array", label: "Plans",
      arrayFields: {
        name: { type: "text" }, price: { type: "text" }, period: { type: "text", label: "Period (e.g. /month)" }, description: { type: "textarea" },
        features: { type: "textarea", label: "Features (one per line)" }, cta: ctaFields("Action"), highlighted: toggle("Highlighted"), badge: { type: "text" },
      },
      defaultItemProps: { name: "Plan", price: "$0", period: "/month", description: "", features: "Feature", cta: { label: "Choose", link: link("#") }, highlighted: false, badge: "" },
      getItemSummary: (p: Plan) => p.name,
    } as never,
    ...bandFields,
    animation: motionField({ stagger: true }),
  },
  defaultProps: {
    eyebrow: "Pricing", title: "Simple, honest pricing", intro: "Start free. Upgrade when you grow.", background: "none", padding: "md", animation: reveal({ stagger: 80 }),
    plans: [
      { name: "Starter", price: "$0", period: "/month", description: "For side projects.", features: "1 site\nCommunity support\nCore blocks", cta: { label: "Start free", link: link("#") }, highlighted: false, badge: "" },
      { name: "Team", price: "$29", period: "/month", description: "For growing teams.", features: "10 sites\nRevision history\nAll blocks\nTheme builder", cta: { label: "Start trial", link: link("#") }, highlighted: true, badge: "Popular" },
      { name: "Enterprise", price: "Custom", period: "", description: "For large organisations.", features: "Unlimited sites\nSSO\nPriority support", cta: { label: "Contact sales", link: link("#") }, highlighted: false, badge: "" },
    ],
  },
  render: ({ eyebrow, title, intro, plans, background, padding, anchorId, puck, animation }) => (
    <Band name="Pricing" tone={toneClass[background]} pad={padding} id={anchorId} motion={enter(animation, true)}>
      <Intro eyebrow={eyebrow} title={title} intro={intro} item={item(animation, 0)} />
      <ul className="grid items-stretch gap-6 md:grid-cols-[repeat(var(--pk-n),minmax(0,1fr))]" style={{ "--pk-n": Math.max(1, Math.min(4, plans.length)) } as CSSProperties}>
        {plans.map((p, i) => (
          <li key={i} {...item(animation, i + 1, true)} className={cn("relative flex flex-col gap-6 rounded-pk-xl border p-8", p.highlighted ? "border-pk-primary bg-pk-bg shadow-pk-lg ring-1 ring-pk-primary" : "border-pk-border bg-pk-bg")}>
            {p.badge ? <span className="absolute -top-3 left-8 rounded-full bg-pk-primary px-3 py-1 text-xs font-semibold text-pk-primary-fg">{p.badge}</span> : null}
            <div className="flex flex-col gap-2">
              <h3 className="font-pk-heading text-lg font-semibold">{p.name}</h3>
              {p.description ? <p className="text-sm text-pk-muted-fg">{p.description}</p> : null}
            </div>
            <p className="flex items-baseline gap-1"><span className="font-pk-heading text-4xl font-bold tracking-tight">{p.price}</span>{p.period ? <span className="text-sm text-pk-muted-fg">{p.period}</span> : null}</p>
            <ul className="flex flex-1 flex-col gap-3 text-sm">
              {lines(p.features).map((f, j) => <li key={j} className="flex items-start gap-2"><span className="mt-0.5 text-pk-primary"><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3.5 8.5l3 3 6-7" /></svg></span>{f}</li>)}
            </ul>
            <Cta cta={p.cta} puck={puck} variant={p.highlighted ? "primary" : "outline"} className="w-full" />
          </li>
        ))}
      </ul>
    </Band>
  ),
});

/* ---------------- Nav / header ---------------- */
interface NavLink { label: string; link: LinkValue | null }
export interface NavHeaderProps { brand: string; logo: ImageValue | null; links: NavLink[]; cta: CtaValue | null; sticky: boolean; background: Tone; border: boolean }
const navArray = { type: "array", label: "Links", arrayFields: { label: { type: "text" }, link: { type: "link" } }, defaultItemProps: { label: "Link", link: null }, getItemSummary: (l: NavLink) => l.label } as never;
export const NavHeader = defineComponent<NavHeaderProps>({
  name: "NavHeader",
  label: "Header / nav",
  category: "marketing",
  icon: "panel-top-open",
  keywords: ["navigation", "menu", "navbar", "header"],
  fields: { brand: { type: "text" }, logo: { type: "image" } as never, links: navArray, cta: ctaFields("Action"), sticky: toggle("Sticky"), background: { type: "select", options: toneOptions }, border: toggle("Bottom border") },
  defaultProps: { brand: "pagekit", logo: null, links: ["Product", "Pricing", "Docs", "Blog"].map((l) => ({ label: l, link: link("#") })), cta: { label: "Sign up", link: link("#") }, sticky: false, background: "bg", border: true },
  render: ({ brand, logo, links, cta, sticky, background, border, puck }) => {
    const items = links.map((l, i) => <li key={i}><TextLink puck={puck} link={l.link} className="block rounded-pk-md px-3 py-2 text-sm font-medium text-pk-muted-fg transition-colors hover:text-pk-fg">{l.label}</TextLink></li>);
    return (
      <header data-pk="NavHeader" className={cn("z-30 w-full px-4 sm:px-6", toneClass[background], sticky && !puck?.isEditing && "sticky top-0", border && "border-b border-pk-border")}>
        <div className="mx-auto flex h-16 w-full max-w-pk-xl items-center justify-between gap-6">
          <TextLink puck={puck} link={link("/")} className="flex shrink-0 items-center gap-2 font-pk-heading text-lg font-bold tracking-tight">
            {logo?.src ? <Media puck={puck} image={logo} eager className="h-8 w-auto" /> : null}{brand}
          </TextLink>
          <nav aria-label="Main" className="hidden md:block"><ul className="flex items-center gap-1">{items}</ul></nav>
          <div className="hidden md:block"><Cta cta={cta} size="sm" puck={puck} /></div>
          <details className="group relative md:hidden">
            <summary aria-label="Menu" className="flex size-10 cursor-pointer list-none items-center justify-center rounded-pk-md hover:bg-pk-muted focus-visible:outline-2 focus-visible:outline-pk-primary [&::-webkit-details-marker]:hidden">
              <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round"><path className="group-open:hidden" d="M3 6h14M3 10h14M3 14h14" /><path className="hidden group-open:block" d="M5 5l10 10M15 5L5 15" /></svg>
            </summary>
            <div className="absolute top-12 right-0 flex w-64 flex-col gap-2 rounded-pk-lg border border-pk-border bg-pk-bg p-2 text-pk-fg shadow-pk-lg">
              <nav aria-label="Mobile"><ul>{items}</ul></nav>
              {cta?.label ? <Cta cta={cta} size="sm" puck={puck} className="w-full" /> : null}
            </div>
          </details>
        </div>
      </header>
    );
  },
});

/* ---------------- Footer ---------------- */
interface FooterColumn { title: string; links: NavLink[] }
export interface FooterProps { brand: string; tagline?: string; columns: FooterColumn[]; copyright: string; background: Tone }
export const Footer = defineComponent<FooterProps>({
  name: "Footer",
  category: "marketing",
  icon: "panel-bottom",
  keywords: ["bottom", "sitemap", "links"],
  fields: {
    brand: { type: "text" }, tagline: { type: "textarea" },
    columns: { type: "array", label: "Columns", arrayFields: { title: { type: "text" }, links: navArray }, defaultItemProps: { title: "Column", links: [] }, getItemSummary: (c: FooterColumn) => c.title } as never,
    copyright: { type: "text" }, background: { type: "select", options: toneOptions },
  },
  defaultProps: {
    brand: "pagekit", tagline: "Pages that stay in their box.", copyright: "© 2026 pagekit. All rights reserved.", background: "surface",
    columns: [
      { title: "Product", links: ["Features", "Pricing", "Changelog"].map((l) => ({ label: l, link: link("#") })) },
      { title: "Company", links: ["About", "Careers", "Contact"].map((l) => ({ label: l, link: link("#") })) },
      { title: "Resources", links: ["Docs", "Guides", "Support"].map((l) => ({ label: l, link: link("#") })) },
    ],
  },
  render: ({ brand, tagline, columns, copyright, background, puck }) => (
    <footer data-pk="Footer" className={cn("w-full border-t border-pk-border px-4 pt-14 pb-8 sm:px-6", toneClass[background])}>
      <div className="mx-auto grid w-full max-w-pk-xl gap-10 md:grid-cols-[1.5fr_repeat(var(--pk-n),minmax(0,1fr))]" style={{ "--pk-n": Math.max(1, columns.length) } as CSSProperties}>
        <div className="flex flex-col gap-3">
          <span className="font-pk-heading text-lg font-bold tracking-tight">{brand}</span>
          {tagline ? <p className="max-w-xs text-sm text-pk-muted-fg">{tagline}</p> : null}
        </div>
        <div className="grid grid-cols-2 gap-8 sm:grid-cols-[repeat(var(--pk-n),minmax(0,1fr))] md:contents">
          {columns.map((c, i) => (
            <nav key={i} aria-label={c.title} className="flex flex-col gap-3">
              <h3 className="text-sm font-semibold">{c.title}</h3>
              <ul className="flex flex-col gap-2">{c.links.map((l, j) => <li key={j}><TextLink puck={puck} link={l.link} className="text-sm text-pk-muted-fg transition-colors hover:text-pk-fg">{l.label}</TextLink></li>)}</ul>
            </nav>
          ))}
        </div>
      </div>
      <div className="mx-auto mt-12 w-full max-w-pk-xl border-t border-pk-border pt-6 text-sm text-pk-muted-fg">{copyright}</div>
    </footer>
  ),
});

/* ---------------- Form ---------------- */
type InputKind = "text" | "email" | "tel" | "textarea" | "select" | "checkbox";
interface FormFieldItem { name: string; label: string; kind: InputKind; required: boolean; placeholder?: string; options?: string; width: "full" | "half" }
export interface FormProps { formId: string; title?: string; intro?: string; fields: FormFieldItem[]; submitLabel: string; action?: string; successMessage: string }
const inputCls = "h-10 w-full rounded-pk-md border border-pk-border bg-pk-bg px-3 text-sm text-pk-fg placeholder:text-pk-muted-fg focus:outline-2 focus:outline-offset-0 focus:outline-pk-primary";
export const Form = defineComponent<FormProps>({
  name: "Form",
  category: "marketing",
  icon: "clipboard-list",
  keywords: ["contact", "signup", "newsletter", "lead"],
  fields: {
    formId: { type: "text", label: "Form ID (sent to the submit handler)" }, title: { type: "text" }, intro: { type: "textarea" },
    fields: {
      type: "array", label: "Fields",
      arrayFields: {
        label: { type: "text" }, name: { type: "text", label: "Name (key)" },
        kind: { type: "select", label: "Type", options: opts<InputKind>(["text", "Text"], ["email", "Email"], ["tel", "Phone"], ["textarea", "Long text"], ["select", "Select"], ["checkbox", "Checkbox"]) },
        required: toggle("Required"), placeholder: { type: "text" }, options: { type: "text", label: "Options (comma-separated, select only)" },
        width: { type: "radio", options: opts(["full", "Full"], ["half", "Half"]) },
      },
      defaultItemProps: { label: "Field", name: "field", kind: "text", required: false, placeholder: "", options: "", width: "full" },
      getItemSummary: (f: FormFieldItem) => f.label,
    } as never,
    submitLabel: { type: "text", label: "Submit label" }, action: { type: "text", label: "Fallback action URL (no JS handler)" }, successMessage: { type: "textarea", label: "Success message" },
  },
  defaultProps: {
    formId: "contact", title: "Get in touch", intro: "We usually reply within a day.", submitLabel: "Send message", action: "", successMessage: "Thanks! We’ll be in touch.",
    fields: [
      { label: "First name", name: "firstName", kind: "text", required: true, placeholder: "", options: "", width: "half" },
      { label: "Last name", name: "lastName", kind: "text", required: false, placeholder: "", options: "", width: "half" },
      { label: "Email", name: "email", kind: "email", required: true, placeholder: "you@company.com", options: "", width: "full" },
      { label: "Message", name: "message", kind: "textarea", required: false, placeholder: "", options: "", width: "full" },
    ],
  },
  render: ({ formId, title, intro, fields, submitLabel, action, successMessage, puck, id }) => {
    const onSubmit = puck?.metadata?.onFormSubmit as FormSubmitHandler | undefined;
    return (
      <div data-pk="Form" className="w-full">
        {title || intro ? <div className="mb-6 flex flex-col gap-2">{title ? <h2 className="font-pk-heading text-2xl font-bold tracking-tight">{title}</h2> : null}{intro ? <p className="text-pk-muted-fg">{intro}</p> : null}</div> : null}
        <FormIsland formId={formId} action={action && isSafeHref(action) ? action : undefined} onSubmit={onSubmit} editing={!!puck?.isEditing} success={successMessage} submitLabel={submitLabel} className="grid gap-4 sm:grid-cols-2">
          {fields.map((f, i) => {
            const fid = `${id}-${f.name || i}`;
            const span = f.width === "half" ? "" : "sm:col-span-2";
            if (f.kind === "checkbox") {
              return <label key={i} className={cn("flex items-start gap-2 text-sm", span)}><input id={fid} name={f.name} type="checkbox" value="yes" required={f.required} className="mt-0.5 size-4 accent-pk-primary" />{f.label}</label>;
            }
            const label = <label htmlFor={fid} className="text-sm font-medium">{f.label}{f.required ? <span aria-hidden className="ml-0.5 text-pk-primary">*</span> : null}</label>;
            const common = { id: fid, name: f.name, required: f.required, placeholder: f.placeholder || undefined };
            return (
              <div key={i} className={cn("flex flex-col gap-1.5", span)}>
                {label}
                {f.kind === "textarea" ? <textarea {...common} rows={4} className={cn(inputCls, "h-auto py-2")} />
                  : f.kind === "select" ? <select {...common} className={inputCls}>{(f.options ?? "").split(",").map((o) => o.trim()).filter(Boolean).map((o) => <option key={o}>{o}</option>)}</select>
                  : <input {...common} type={f.kind} autoComplete={f.kind === "email" ? "email" : undefined} className={inputCls} />}
              </div>
            );
          })}
        </FormIsland>
      </div>
    );
  },
});

/* ---------------- CTA ---------------- */
export interface CTAProps extends BandProps { title: string; body?: string; primary: CtaValue | null; secondary: CtaValue | null; layout: "centered" | "inline"; style: "band" | "card"; gradient: GradientValue | null }
export const CTA = defineComponent<CTAProps>({
  name: "CTA",
  label: "Call to action",
  category: "marketing",
  icon: "megaphone",
  keywords: ["call to action", "signup", "conversion"],
  fields: {
    title: { type: "text", contentEditable: true }, body: { type: "textarea" }, primary: ctaFields("Primary action"), secondary: ctaFields("Secondary action"),
    layout: { type: "radio", options: opts(["centered", "Centered"], ["inline", "Inline"]) }, style: { type: "radio", options: opts(["band", "Band"], ["card", "Card"]) },
    gradient: { type: "gradient", label: "Background gradient" } as never, ...bandFields,
    animation: motionField({ interactions: false }),
  },
  defaultProps: { title: "Ready to build your next page?", body: "Start in minutes, no credit card required.", primary: { label: "Get started", link: link("#") }, secondary: { label: "Talk to sales", link: link("#") }, layout: "centered", style: "card", gradient: null, background: "primary", padding: "md", animation: reveal({ preset: "zoom-in" }) },
  render: ({ title, body, primary, secondary, layout, style, gradient, background, padding, anchorId, puck, animation }) => {
    const bg: CSSProperties = gradient ? { backgroundImage: gradientCss(gradient) } : {};
    const inner = (
      <div className={cn("flex flex-col gap-6", layout === "inline" ? "md:flex-row md:items-center md:justify-between" : "items-center text-center")}>
        <div className={cn("flex flex-col gap-3", layout === "centered" && "max-w-pk-sm items-center")}>
          <h2 className="font-pk-heading text-3xl font-bold tracking-tight text-balance sm:text-4xl">{title}</h2>
          {body ? <p className="text-lg">{body}</p> : null}
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-3">
          <Cta cta={primary} size="lg" puck={puck} variant={background === "primary" ? "secondary" : "primary"} />
          <Cta cta={secondary} size="lg" puck={puck} variant="outline" />
        </div>
      </div>
    );
    return style === "card" ? (
      <Band name="CTA" tone="" pad={padding} id={anchorId} motion={enter(animation)}>
        <div className={cn("rounded-pk-xl px-6 py-12 sm:px-12 sm:py-16", toneClass[background])} style={bg}>{inner}</div>
      </Band>
    ) : (
      <Band name="CTA" tone={toneClass[background]} pad={padding} id={anchorId} style={bg} motion={enter(animation)}>{inner}</Band>
    );
  },
});

/* ---------------- Stats ---------------- */
interface Stat { value: string; label: string; description?: string }
export interface StatsProps extends BandProps { eyebrow?: string; title?: string; intro?: string; items: Stat[]; columns: Cols; dividers: boolean; countUp?: boolean }
export const Stats = defineComponent<StatsProps>({
  name: "Stats",
  category: "marketing",
  icon: "chart-no-axes-column",
  keywords: ["numbers", "metrics", "kpi"],
  fields: {
    ...introFields,
    items: { type: "array", label: "Stats", arrayFields: { value: { type: "text" }, label: { type: "text" }, description: { type: "text" } }, defaultItemProps: { value: "99%", label: "Metric", description: "" }, getItemSummary: (s: Stat) => `${s.value} ${s.label}` } as never,
    columns: colsField(), dividers: toggle("Dividers"), ...bandFields,
    countUp: { ...toggle("Count up numbers"), ...section("Motion") },
    animation: motionField({ stagger: true, interactions: false }),
  },
  defaultProps: {
    columns: { base: 2, md: 4 }, dividers: true, background: "none", padding: "md", countUp: true, animation: reveal({ stagger: 70 }),
    items: [{ value: "12k+", label: "Pages published" }, { value: "99.9%", label: "Uptime" }, { value: "4.9/5", label: "Average rating" }, { value: "< 50ms", label: "Render time" }],
  },
  render: ({ eyebrow, title, intro, items, columns, dividers, background, padding, anchorId, animation, countUp, puck }) => (
    <Band name="Stats" tone={toneClass[background]} pad={padding} id={anchorId} motion={enter(animation, true)}>
      <Intro eyebrow={eyebrow} title={title} intro={intro} item={item(animation, 0)} />
      <dl className={cn(rcols, "gap-x-6 gap-y-10")} style={rvars("pk-c", columns) as CSSProperties}>
        {items.map((s, i) => (
          <div key={i} {...item(animation, i + 1)} className={cn("flex flex-col gap-1", dividers && "border-l-2 border-pk-primary pl-5")}>
            <dt className="order-2 text-sm font-medium text-pk-muted-fg">{s.label}</dt>
            <dd className="order-1 font-pk-heading text-4xl font-bold tracking-tight">{countUp ? <CountUp value={s.value} editing={!!puck?.isEditing} /> : s.value}</dd>
            {s.description ? <dd className="order-3 text-sm text-pk-muted-fg">{s.description}</dd> : null}
          </div>
        ))}
      </dl>
    </Band>
  ),
});

/* ---------------- Logo cloud ---------------- */
interface Logo { image: ImageValue | null; name: string; link?: LinkValue | null }
export interface LogoCloudProps extends BandProps { title?: string; logos: Logo[]; columns: Cols; grayscale: boolean; layout?: "grid" | "marquee"; speed?: "slow" | "normal" | "fast" }
const marqueeDur = { slow: "48s", normal: "32s", fast: "20s" } as const;
export const LogoCloud = defineComponent<LogoCloudProps>({
  name: "LogoCloud",
  label: "Logo cloud",
  category: "marketing",
  icon: "building-2",
  keywords: ["logos", "customers", "partners", "trusted by"],
  fields: {
    title: { type: "text" },
    logos: { type: "array", label: "Logos", arrayFields: { image: { type: "image" }, name: { type: "text" }, link: { type: "link" } }, defaultItemProps: { image: null, name: "Company", link: null }, getItemSummary: (l: Logo) => l.name } as never,
    layout: { type: "radio", options: opts(["grid", "Grid"], ["marquee", "Marquee"]), ...section("Layout") },
    columns: colsField(), grayscale: toggle("Grayscale"),
    speed: { type: "radio", label: "Marquee speed", options: opts(["slow", "Slow"], ["normal", "Normal"], ["fast", "Fast"]), ...section("Motion") },
    ...bandFields,
    animation: motionField({ interactions: false }),
  },
  defaultProps: { title: "Trusted by teams at", layout: "grid", speed: "normal", columns: { base: 2, sm: 3, lg: 6 }, grayscale: true, background: "none", padding: "sm", animation: reveal({ preset: "fade-in" }), logos: ["Acme", "Globex", "Initech", "Umbrella", "Hooli", "Stark"].map((name) => ({ image: null, name, link: null })) },
  render: ({ title, logos, columns, grayscale, background, padding, anchorId, puck, animation, layout = "grid", speed = "normal" }) => {
    const logo = (l: Logo, i: number, dup = false) => (
      <li key={i} className={cn("flex h-12 items-center justify-center", layout === "marquee" && "shrink-0", grayscale && "grayscale transition hover:grayscale-0")}>
        <TextLink puck={puck} link={l.link} className="flex h-full items-center">
          {l.image?.src ? <Media puck={puck} image={{ ...l.image, alt: dup ? "" : l.image.alt || l.name }} className={cn("max-h-10 w-auto object-contain", grayscale && "opacity-70 transition hover:opacity-100")} /> : <span className="font-pk-heading text-xl font-bold tracking-tight text-pk-muted-fg">{l.name}</span> /* text logos keep full contrast (axe) */}
        </TextLink>
      </li>
    );
    return (
      <Band name="LogoCloud" tone={toneClass[background]} pad={padding} id={anchorId} motion={enter(animation)}>
        {title ? <p className="mb-8 text-center text-sm font-medium text-pk-muted-fg">{title}</p> : null}
        {layout === "marquee" ? (
          // CSS keyframes marquee (#28): a second, inert copy makes the loop seamless; paused on hover/focus, static
          // (wrapped, copy hidden) under reduced motion and in the editor canvas.
          <div data-pk-marquee="" className="overflow-hidden" style={{ "--pk-marquee-dur": marqueeDur[speed] } as CSSProperties}>
            <div data-pk-marquee-track="" className="flex w-max motion-reduce:w-auto motion-reduce:justify-center">
              <ul className="flex items-center gap-12 pr-12 motion-reduce:flex-wrap motion-reduce:justify-center motion-reduce:gap-y-6 motion-reduce:pr-0">{logos.map((l, i) => logo(l, i))}</ul>
              <ul className="flex items-center gap-12 pr-12 motion-reduce:hidden" aria-hidden data-pk-marquee-dup="" inert>{logos.map((l, i) => logo(l, i, true))}</ul>
            </div>
          </div>
        ) : (
          <ul className={cn(rcols, "items-center gap-x-8 gap-y-6")} style={rvars("pk-c", columns) as CSSProperties}>
            {logos.map((l, i) => logo(l, i))}
          </ul>
        )}
      </Band>
    );
  },
});

/* ---------------- Steps ---------------- */
interface Step { title: string; body?: string }
export interface StepsProps extends BandProps { eyebrow?: string; title?: string; intro?: string; items: Step[] }
export const Steps = defineComponent<StepsProps>({
  name: "Steps",
  category: "marketing",
  icon: "list-ordered",
  keywords: ["process", "how it works", "timeline"],
  fields: { ...introFields, items: { type: "array", label: "Steps", arrayFields: { title: { type: "text" }, body: { type: "textarea" } }, defaultItemProps: { title: "Step", body: "" }, getItemSummary: (s: Step) => s.title } as never, ...bandFields, animation: motionField({ stagger: true }) },
  defaultProps: { eyebrow: "How it works", title: "Three steps to launch", background: "none", padding: "md", animation: reveal({ stagger: 100 }), items: [{ title: "Install", body: "Add the editor to your app." }, { title: "Compose", body: "Drag blocks onto the page." }, { title: "Publish", body: "Ship it, with a revision history." }] },
  render: ({ eyebrow, title, intro, items, background, padding, anchorId, animation }) => (
    <Band name="Steps" tone={toneClass[background]} pad={padding} id={anchorId} motion={enter(animation, true)}>
      <Intro eyebrow={eyebrow} title={title} intro={intro} item={item(animation, 0)} />
      <ol className="grid gap-8 md:grid-cols-[repeat(var(--pk-n),minmax(0,1fr))]" style={{ "--pk-n": Math.max(1, Math.min(4, items.length)) } as CSSProperties}>
        {items.map((s, i) => (
          <li key={i} {...item(animation, i + 1, true)} className="flex flex-col gap-3">
            <span className="flex size-10 items-center justify-center rounded-full bg-pk-primary font-semibold text-pk-primary-fg">{i + 1}</span>
            <h3 className="font-pk-heading text-lg font-semibold">{s.title}</h3>
            {s.body ? <p className="text-sm leading-relaxed text-pk-muted-fg">{s.body}</p> : null}
          </li>
        ))}
      </ol>
    </Band>
  ),
});

/* ---------------- Banner ---------------- */
export interface BannerProps { text: string; cta: CtaValue | null; background: Tone; icon?: string }
export const Banner = defineComponent<BannerProps>({
  name: "Banner",
  label: "Announcement banner",
  category: "marketing",
  icon: "flag",
  keywords: ["announcement", "notice", "bar"],
  fields: { text: { type: "text", contentEditable: true }, cta: ctaFields("Link"), icon: { type: "icon" } as never, background: { type: "select", options: toneOptions } },
  defaultProps: { text: "pagekit 1.0 is here: theme builder, revisions and 20+ new blocks.", cta: { label: "Read the post", link: link("#") }, icon: "sparkles", background: "primary" },
  render: ({ text, cta, icon, background, puck }) => (
    <div data-pk="Banner" role="region" aria-label="Announcement" className={cn("flex w-full flex-wrap items-center justify-center gap-x-3 gap-y-1 px-4 py-2.5 text-center text-sm", toneClass[background])}>
      {icon ? <IconGlyph name={icon} size={16} /> : null}
      <span className="font-medium">{text}</span>
      {cta?.label ? <TextLink puck={puck} link={cta.link} className="inline-flex items-center gap-1 font-semibold underline underline-offset-4">{cta.label}<IconGlyph name="arrow-right" size={14} /></TextLink> : null}
    </div>
  ),
});

export const marketingBlocks = [Hero, NavHeader, Footer, Banner, Cards, FeatureGrid, Steps, Stats, LogoCloud, Testimonial, Testimonials, Pricing, CTA, FAQ, Accordion, Tabs, Form];
export type { FormSubmitHandler };
