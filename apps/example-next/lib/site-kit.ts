import { basicBlockRenders, basicBlocks, pageRoot } from "@pagekitjs/blocks";
import { basicBlockSchemas } from "@pagekitjs/blocks/schema";
import { createPagekit, defineComponentSchema, type ComponentSchema, type Pagekit, type PagekitAdapters, type SchemaDocument } from "@pagekitjs/core";
import { SiteCallout } from "./callout";

const builtins = new Map(basicBlockSchemas.map((schema) => [schema.name, schema]));

/** Turn a `GET /schema` document into component schemas. Built-ins keep their local migrations. */
export function schemasFromDocument(doc: SchemaDocument): ComponentSchema[] {
  return doc.components.map((component) => {
    const local = component.name === "Callout" ? undefined : builtins.get(component.name);
    if (local) return local;
    return defineComponentSchema({
      name: component.name,
      label: component.label,
      keywords: component.keywords,
      version: component.version,
      fields: component.fields,
      ...(component.category ? { category: component.category } : {}),
      ...(component.icon ? { icon: component.icon } : {}),
      ...(component.description ? { description: component.description } : {}),
      ...(component.defaultProps ? { defaultProps: component.defaultProps } : {}),
      ...(component.data ? { data: component.data } : {}),
    });
  });
}

/**
 * Public-site kit. `doc` is the admin API's schema (null = this Next app's own built-ins, no remote API).
 * Custom blocks in the document are rendered here; blocks this site does not implement are skipped.
 */
export function buildSiteKit(doc: SchemaDocument | null, adapters?: Partial<PagekitAdapters>): Pagekit {
  const adapterOpts = adapters ? { adapters } : {};
  if (!doc) {
    return createPagekit({ presets: [basicBlocks], root: pageRoot as never, unknownFieldTypes: "ignore", ...adapterOpts });
  }
  const renders = {
    ...basicBlockRenders,
    ...(doc.components.some((component) => component.name === "Callout") ? { Callout: SiteCallout } : {}),
  };
  const skipped = doc.components.filter((component) => typeof renders[component.name as keyof typeof renders] !== "function").map((component) => component.name);
  if (skipped.length) console.warn(`example-next: no render for ${skipped.join(", ")}; those blocks are skipped`);
  const components = schemasFromDocument(doc).filter((schema) => typeof renders[schema.name as keyof typeof renders] === "function");
  return createPagekit({
    schema: { components },
    // Puck's component props and a host render don't share a provable parameter type.
    components: renders as never,
    root: pageRoot as never,
    unknownFieldTypes: "ignore",
    ...adapterOpts,
  });
}
