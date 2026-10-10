import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { Puck } from "@puckeditor/core";
import { compileManifest, createPagekit, defineField, type Data, type FieldRenderProps } from "@pagekitjs/core";
import { parse as parseYaml } from "yaml";
import { PageEditor } from "../src/PageEditor";

// Phase 1 exit criterion: a YAML component compiles to a Config that <Puck> accepts (and <Render>: see @pagekitjs/render).
const Hero = ({ title }: { title: string }) => <h1 data-testid="hero">{title}</h1>;
const Swatch = ({ name, value }: FieldRenderProps<string>) => <output aria-label={`swatch:${name}`}>{value}</output>;
const swatch = defineField<string>({ type: "swatch", render: Swatch });

const manifest = parseYaml(`
name: Hero
category: marketing
fields:
  title: { type: text, default: Welcome }
  tint: { type: swatch, default: "#123456" }
`);

describe("kit in the editor", () => {
  it("mounts <Puck> with a YAML-compiled component, root fields and native custom field types", async () => {
    const kit = createPagekit({
      components: [compileManifest(manifest, Hero, {}, { fields: createPagekit({ fields: [swatch] }).fields })],
      fields: [swatch],
      root: { fields: { accent: { type: "swatch" } as never } },
    });
    render(
      <PageEditor
        kit={kit}
        initialData={{ root: { props: { accent: "#ff0000" } }, content: [{ type: "Hero", props: { id: "h", title: "From YAML", tint: "#123456" } }] } as unknown as Data}
      />,
    );
    // Root field rendered by our field-types plugin (PageEditor adds it automatically).
    expect((await screen.findAllByLabelText("swatch:accent"))[0]!.textContent).toBe("#ff0000");
    expect(kit.categories.marketing!.components).toEqual(["Hero"]);
  });

  it("raw <Puck> accepts the editor config", () => {
    const kit = createPagekit({ components: [compileManifest(manifest, Hero, {}, { fields: createPagekit({ fields: [swatch] }).fields })], fields: [swatch] });
    expect(() => render(<Puck config={kit.editorConfig} data={{ root: { props: {} }, content: [] }} />)).not.toThrow();
  });
});
