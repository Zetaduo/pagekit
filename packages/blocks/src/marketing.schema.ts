import { defineComponentSchema } from "@pagekitjs/core/schema";
import { columnOptions, ctaFields, motionField, opts, responsiveSelect, section, toggle, toneOptions } from "./schema-options";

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
const link = (href: string) => ({ href });
const reveal = (extra: Record<string, unknown> = {}) => ({ preset: "fade-up", trigger: "in-view", ...extra });
const qaArray = (label: string, a: string, b: string) => ({
  type: "array",
  label,
  arrayFields: { title: { type: "text", label: a }, content: { type: "textarea", label: b } },
  defaultItemProps: { title: "Question", content: "Answer." },
  getItemSummary: (i: { title?: string }) => i.title,
});
const navArray = {
  type: "array",
  label: "Links",
  arrayFields: { label: { type: "text" }, link: { type: "link" } },
  defaultItemProps: { label: "Link", link: null },
  getItemSummary: (l: { label?: string }) => l.label,
};

export const heroSchema = defineComponentSchema({
  name: "Hero",
  category: "marketing",
  icon: "panel-top",
  keywords: ["header", "banner", "landing", "intro"],
  fields: {
    layout: { type: "radio", options: opts(["centered", "Centered"], ["split", "Split"], ["background", "Image bg"]), ...section("Layout") },
    eyebrow: { type: "text" },
    title: { type: "textarea", contentEditable: true },
    subtitle: { type: "textarea" },
    primary: ctaFields("Primary action"),
    secondary: ctaFields("Secondary action"),
    image: { type: "image" },
    gradient: { type: "gradient", label: "Background gradient", ...section("Background") },
    minHeight: { type: "select", label: "Min height", options: opts(["auto", "Auto"], ["md", "M"], ["lg", "L"], ["screen", "Screen"]), ...section("Size") },
    ...bandFields,
    animation: motionField({ stagger: true, parallax: true, interactions: false }),
  },
  defaultProps: {
    layout: "centered", eyebrow: "New", title: "Build pages your team can actually ship", subtitle: "A visual editor that stays inside your design system.",
    primary: { label: "Get started", link: link("#") }, secondary: { label: "Learn more", link: link("#") }, image: null, gradient: null, minHeight: "auto",
    background: "none", padding: "lg", animation: { preset: "fade-up", trigger: "load", stagger: 90, duration: 700 },
  },
});

export const cardsSchema = defineComponentSchema({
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
      getItemSummary: (i: { title?: string }) => i.title,
    },
    columns: colsField(),
    style: { type: "radio", options: opts(["elevated", "Elevated"], ["outline", "Outline"], ["flat", "Flat"]) },
    ...bandFields,
    animation: motionField({ stagger: true }),
  },
  defaultProps: {
    title: "From the blog", intro: "", columns: { base: 1, sm: 2, lg: 3 }, style: "outline", background: "none", padding: "md", animation: reveal({ stagger: 80, hover: "lift" }),
    items: [1, 2, 3].map((i) => ({ image: null, title: `Card ${i}`, body: "A short description of what this card is about.", link: null, linkLabel: "Read more" })),
  },
});

export const featureGridSchema = defineComponentSchema({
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
      getItemSummary: (i: { title?: string }) => i.title,
    },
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
});

export const accordionSchema = defineComponentSchema({
  name: "Accordion",
  category: "marketing",
  icon: "chevrons-up-down",
  keywords: ["collapse", "disclosure", "expand"],
  fields: { items: qaArray("Items", "Title", "Content"), exclusive: toggle("One open at a time"), firstOpen: toggle("First item open") },
  defaultProps: { exclusive: true, firstOpen: true, items: [{ title: "First item", content: "Content for the first item." }, { title: "Second item", content: "Content for the second item." }, { title: "Third item", content: "Content for the third item." }] },
});

export const faqSchema = defineComponentSchema({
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
});

export const tabsSchema = defineComponentSchema({
  name: "Tabs",
  category: "marketing",
  icon: "folder-kanban",
  keywords: ["tabbed", "switcher", "panels"],
  fields: {
    items: {
      type: "array", label: "Tabs",
      arrayFields: { label: { type: "text" }, title: { type: "text" }, body: { type: "textarea" }, image: { type: "image" } },
      defaultItemProps: { label: "Tab", title: "", body: "Panel content.", image: null },
      getItemSummary: (i: { label?: string }) => i.label,
    },
    variant: { type: "radio", options: opts(["underline", "Underline"], ["pills", "Pills"]) },
    align: { type: "radio", options: opts(["left", "Left"], ["center", "Center"]) },
  },
  defaultProps: {
    variant: "underline", align: "left",
    items: [{ label: "Design", title: "Design in context", body: "Edit on the real page with your real components.", image: null }, { label: "Publish", title: "Publish safely", body: "Drafts, previews and revisions.", image: null }, { label: "Scale", title: "Scale with confidence", body: "Typed content and migrations.", image: null }],
  },
});

export const testimonialSchema = defineComponentSchema({
  name: "Testimonial",
  category: "marketing",
  icon: "message-square-quote",
  keywords: ["review", "quote", "social proof"],
  fields: {
    quote: { type: "textarea", contentEditable: true }, name: { type: "text" }, role: { type: "text", label: "Role / company" }, avatar: { type: "image" },
    rating: { type: "number", label: "Rating (0–5)", min: 0, max: 5 }, layout: { type: "radio", options: opts(["centered", "Centered"], ["card", "Card"]) }, ...bandFields,
    animation: motionField({ interactions: false }),
  },
  defaultProps: { quote: "We shipped our new marketing site in a week, and the team edits it without filing tickets.", name: "Ada Lovelace", role: "Head of Growth, Analytical", avatar: null, rating: 5, layout: "centered", background: "none", padding: "md", animation: reveal({ preset: "zoom-in" }) },
});

export const testimonialsSchema = defineComponentSchema({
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
      getItemSummary: (q: { name?: string }) => q.name,
    },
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
});

export const pricingSchema = defineComponentSchema({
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
      getItemSummary: (p: { name?: string }) => p.name,
    },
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
});

export const navHeaderSchema = defineComponentSchema({
  name: "NavHeader",
  label: "Header / nav",
  category: "marketing",
  icon: "panel-top-open",
  keywords: ["navigation", "menu", "navbar", "header"],
  fields: { brand: { type: "text" }, logo: { type: "image" }, links: navArray, cta: ctaFields("Action"), sticky: toggle("Sticky"), background: { type: "select", options: toneOptions }, border: toggle("Bottom border") },
  defaultProps: { brand: "pagekit", logo: null, links: ["Product", "Pricing", "Docs", "Blog"].map((l) => ({ label: l, link: link("#") })), cta: { label: "Sign up", link: link("#") }, sticky: false, background: "bg", border: true },
});

export const footerSchema = defineComponentSchema({
  name: "Footer",
  category: "marketing",
  icon: "panel-bottom",
  keywords: ["bottom", "sitemap", "links"],
  fields: {
    brand: { type: "text" }, tagline: { type: "textarea" },
    columns: { type: "array", label: "Columns", arrayFields: { title: { type: "text" }, links: navArray }, defaultItemProps: { title: "Column", links: [] }, getItemSummary: (c: { title?: string }) => c.title },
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
});

export const formSchema = defineComponentSchema({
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
        kind: { type: "select", label: "Type", options: opts(["text", "Text"], ["email", "Email"], ["tel", "Phone"], ["textarea", "Long text"], ["select", "Select"], ["checkbox", "Checkbox"]) },
        required: toggle("Required"), placeholder: { type: "text" }, options: { type: "text", label: "Options (comma-separated, select only)" },
        width: { type: "radio", options: opts(["full", "Full"], ["half", "Half"]) },
      },
      defaultItemProps: { label: "Field", name: "field", kind: "text", required: false, placeholder: "", options: "", width: "full" },
      getItemSummary: (f: { label?: string }) => f.label,
    },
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
});

export const ctaSchema = defineComponentSchema({
  name: "CTA",
  label: "Call to action",
  category: "marketing",
  icon: "megaphone",
  keywords: ["call to action", "signup", "conversion"],
  fields: {
    title: { type: "text", contentEditable: true }, body: { type: "textarea" }, primary: ctaFields("Primary action"), secondary: ctaFields("Secondary action"),
    layout: { type: "radio", options: opts(["centered", "Centered"], ["inline", "Inline"]) }, style: { type: "radio", options: opts(["band", "Band"], ["card", "Card"]) },
    gradient: { type: "gradient", label: "Background gradient" }, ...bandFields,
    animation: motionField({ interactions: false }),
  },
  defaultProps: { title: "Ready to build your next page?", body: "Start in minutes, no credit card required.", primary: { label: "Get started", link: link("#") }, secondary: { label: "Talk to sales", link: link("#") }, layout: "centered", style: "card", gradient: null, background: "primary", padding: "md", animation: reveal({ preset: "zoom-in" }) },
});

export const statsSchema = defineComponentSchema({
  name: "Stats",
  category: "marketing",
  icon: "chart-no-axes-column",
  keywords: ["numbers", "metrics", "kpi"],
  fields: {
    ...introFields,
    items: { type: "array", label: "Stats", arrayFields: { value: { type: "text" }, label: { type: "text" }, description: { type: "text" } }, defaultItemProps: { value: "99%", label: "Metric", description: "" }, getItemSummary: (s: { value?: string; label?: string }) => `${s.value} ${s.label}` },
    columns: colsField(), dividers: toggle("Dividers"), ...bandFields,
    countUp: { ...toggle("Count up numbers"), ...section("Motion") },
    animation: motionField({ stagger: true, interactions: false }),
  },
  defaultProps: {
    columns: { base: 2, md: 4 }, dividers: true, background: "none", padding: "md", countUp: true, animation: reveal({ stagger: 70 }),
    items: [{ value: "12k+", label: "Pages published" }, { value: "99.9%", label: "Uptime" }, { value: "4.9/5", label: "Average rating" }, { value: "< 50ms", label: "Render time" }],
  },
});

export const logoCloudSchema = defineComponentSchema({
  name: "LogoCloud",
  label: "Logo cloud",
  category: "marketing",
  icon: "building-2",
  keywords: ["logos", "customers", "partners", "trusted by"],
  fields: {
    title: { type: "text" },
    logos: { type: "array", label: "Logos", arrayFields: { image: { type: "image" }, name: { type: "text" }, link: { type: "link" } }, defaultItemProps: { image: null, name: "Company", link: null }, getItemSummary: (l: { name?: string }) => l.name },
    layout: { type: "radio", options: opts(["grid", "Grid"], ["marquee", "Marquee"]), ...section("Layout") },
    columns: colsField(), grayscale: toggle("Grayscale"),
    speed: { type: "radio", label: "Marquee speed", options: opts(["slow", "Slow"], ["normal", "Normal"], ["fast", "Fast"]), ...section("Motion") },
    ...bandFields,
    animation: motionField({ interactions: false }),
  },
  defaultProps: { title: "Trusted by teams at", layout: "grid", speed: "normal", columns: { base: 2, sm: 3, lg: 6 }, grayscale: true, background: "none", padding: "sm", animation: reveal({ preset: "fade-in" }), logos: ["Acme", "Globex", "Initech", "Umbrella", "Hooli", "Stark"].map((name) => ({ image: null, name, link: null })) },
});

export const stepsSchema = defineComponentSchema({
  name: "Steps",
  category: "marketing",
  icon: "list-ordered",
  keywords: ["process", "how it works", "timeline"],
  fields: { ...introFields, items: { type: "array", label: "Steps", arrayFields: { title: { type: "text" }, body: { type: "textarea" } }, defaultItemProps: { title: "Step", body: "" }, getItemSummary: (s: { title?: string }) => s.title }, ...bandFields, animation: motionField({ stagger: true }) },
  defaultProps: { eyebrow: "How it works", title: "Three steps to launch", background: "none", padding: "md", animation: reveal({ stagger: 100 }), items: [{ title: "Install", body: "Add the editor to your app." }, { title: "Compose", body: "Drag blocks onto the page." }, { title: "Publish", body: "Ship it, with a revision history." }] },
});

export const bannerSchema = defineComponentSchema({
  name: "Banner",
  label: "Announcement banner",
  category: "marketing",
  icon: "flag",
  keywords: ["announcement", "notice", "bar"],
  fields: { text: { type: "text", contentEditable: true }, cta: ctaFields("Link"), icon: { type: "icon" }, background: { type: "select", options: toneOptions } },
  defaultProps: { text: "pagekit 1.0 is here: theme builder, revisions and 20+ new blocks.", cta: { label: "Read the post", link: link("#") }, icon: "sparkles", background: "primary" },
});

export const marketingSchemas = [
  heroSchema, navHeaderSchema, footerSchema, bannerSchema, cardsSchema, featureGridSchema, stepsSchema, statsSchema,
  logoCloudSchema, testimonialSchema, testimonialsSchema, pricingSchema, ctaSchema, faqSchema, accordionSchema, tabsSchema, formSchema,
];
