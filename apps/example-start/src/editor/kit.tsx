import { basicBlockRenders, pageRoot } from "@pagekitjs/blocks";
import { basicBlockSchemas } from "@pagekitjs/blocks/schema";
import { createPagekit, isSafeHref, type HostLinkProps } from "@pagekitjs/core";
import { defaultFields } from "@pagekitjs/fields";
import { Link } from "@tanstack/react-router";
import { AdminCallout } from "../content/callout";
import { RatingInput } from "../content/rating";
import { calloutSchema, ratingSchema } from "../content/schema";

/** TanStack's `<Link>` takes `to`. Reference blocks pass `href`, so the adapter wraps it. */
function AdminLink({ href, children, className, target, rel, title }: HostLinkProps) {
  const internal = href.startsWith("/") && !href.startsWith("//");
  if (!internal) return <a href={href} className={className} target={target} rel={rel} title={title}>{children}</a>;
  return <Link to={href as never} className={className} target={target} rel={rel} title={title}>{children}</Link>;
}

/** Editor kit: shared schemas, admin renders, and the rating input. Not imported by the public site. */
export const editorKit = createPagekit({
  presets: [defaultFields],
  schema: { components: [...basicBlockSchemas, calloutSchema], fields: [ratingSchema] },
  components: { ...basicBlockRenders, Callout: AdminCallout },
  fields: { rating: RatingInput },
  root: pageRoot as never,
  adapters: {
    link: {
      resolve(value) {
        const href = value?.href && isSafeHref(value.href) ? value.href : "";
        return { href, ...(value?.target ? { target: value.target } : {}), ...(value?.rel ? { rel: value.rel } : {}), Link: AdminLink };
      },
    },
  },
});
