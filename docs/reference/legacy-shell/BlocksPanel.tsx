"use client";

// Left-rail "Blocks" tab: pinned search + a scroll area that owns its own
// height. No max-h-[calc(100vh-…)] hack: the parent (EditorShell) is a flex
// column with min-h-0, so `flex-1 min-h-0 overflow-y-auto` is enough.

import { Drawer, createUsePuck } from "@puckeditor/core";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { SearchIcon } from "lucide-react";
import { useMemo, useState } from "react";

import { DrawerItemOverride } from "./ComponentIcons";

const usePuck = createUsePuck();

type Group = { key: string; title: string; components: string[] };

function useBlockGroups(): Group[] {
  const config = usePuck((s) => s.config);

  return useMemo(() => {
    const all = Object.keys(config.components);
    const categories = config.categories ?? {};
    const used = new Set<string>();

    const groups: Group[] = Object.entries(categories)
      .filter(([, category]) => category.visible !== false)
      .map(([key, category]) => {
        const components = (category.components ?? []).filter(
          (name) => name in config.components,
        );
        components.forEach((name) => used.add(name));
        return { key, title: category.title ?? key, components };
      });

    const rest = all.filter((name) => !used.has(name));
    if (rest.length > 0) {
      groups.push({
        key: "__other",
        title: groups.length > 0 ? "Other" : "Blocks",
        components: rest,
      });
    }
    return groups.filter((group) => group.components.length > 0);
  }, [config]);
}

export function BlocksPanel() {
  const groups = useBlockGroups();
  const config = usePuck((s) => s.config);
  const [query, setQuery] = useState("");

  const labelOf = (name: string) =>
    (config.components as Record<string, { label?: string } | undefined>)[name]
      ?.label ?? name;

  const needle = query.trim().toLowerCase();
  const matches = (name: string) =>
    needle === "" || labelOf(name).toLowerCase().includes(needle);

  const visibleGroups = groups
    .map((group) => ({ ...group, components: group.components.filter(matches) }))
    .filter((group) => group.components.length > 0);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="shrink-0">
        <TextInput
          label="Search blocks"
          isLabelHidden
          size="sm"
          placeholder="Search blocks…"
          startIcon={SearchIcon}
          value={query}
          onChange={setQuery}
        />
      </div>

      {/* The one scroller. Scrollbar is hidden, so nothing can shift width. */}
      <div className="hide-scrollbar flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain">
        {visibleGroups.length === 0 ? (
          <Text type="supporting" color="secondary">
            No blocks match “{query}”.
          </Text>
        ) : (
          visibleGroups.map((group) => (
            <section key={group.key} className="flex flex-col gap-2">
              <Text
                type="supporting"
                color="secondary"
                weight="semibold"
                className="tracking-wide"
              >
                {group.title}
              </Text>
              <Drawer>
                <div className="grid w-full grid-cols-2 gap-2">
                  {group.components.map((name) => (
                    <Drawer.Item key={name} name={name}>
                      {() => <DrawerItemOverride name={name} />}
                    </Drawer.Item>
                  ))}
                </div>
              </Drawer>
            </section>
          ))
        )}
      </div>
    </div>
  );
}