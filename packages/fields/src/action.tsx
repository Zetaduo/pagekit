"use client";
import { defineField, type ActionDefinition, type ActionValue, type FieldRenderProps } from "@pagekitjs/core";
import { actionFieldSchema } from "./action.schema";
import { useEffect, useState } from "react";
import { controlClass, editableClass } from "./builtin/text";
import { cx } from "./ui";

/**
 * Editor input for the `action` field. Lists whatever `ActionAdapter.list` returns and stores a serializable
 * `ActionValue`. Render hosts never import this; they validate with `actionFieldSchema` and call `runAction`.
 */
export function ActionInput({ field, name, id, value, onChange, readOnly, ctx }: FieldRenderProps<ActionValue | null>) {
  const [items, setItems] = useState<readonly ActionDefinition[]>([]);
  useEffect(() => {
    const list = ctx.adapters?.action?.list;
    if (!list) return;
    const ac = new AbortController();
    Promise.resolve(list({ signal: ac.signal }))
      .then((next) => { if (!ac.signal.aborted) setItems(next); })
      .catch(() => { /* keep the previous list */ });
    return () => ac.abort();
  }, [ctx.adapters]);
  const current = value ?? null;
  const pick = (id: string) => {
    const def = items.find((item) => item.id === id);
    onChange(def ? { type: def.type, id: def.id, ...(current?.href ? { href: current.href } : {}), ...(current?.payload ? { payload: current.payload } : {}) } : null);
  };
  const selected = items.find((item) => item.id === current?.id);
  const showHref = (selected?.type ?? current?.type) === "navigate";
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <select
        id={id}
        name={name}
        aria-label={field.label ?? name}
        disabled={readOnly}
        value={current?.id ?? ""}
        onChange={(e) => pick(e.currentTarget.value)}
        className={cx(controlClass, editableClass, "h-(--pagekit-ui-control-h) px-2")}
      >
        <option value="">None</option>
        {current?.id && !items.some((item) => item.id === current.id) ? <option value={current.id}>{current.id}</option> : null}
        {items.map((item) => (
          <option key={item.id} value={item.id}>{item.label}</option>
        ))}
      </select>
      {showHref ? (
        <input
          aria-label={`${field.label ?? name} URL`}
          disabled={readOnly}
          value={current?.href ?? ""}
          placeholder="/pricing"
          onChange={(e) => onChange({ type: "navigate", ...(current?.id ? { id: current.id } : {}), href: e.currentTarget.value })}
          className={cx(controlClass, editableClass, "h-(--pagekit-ui-control-h) px-2")}
        />
      ) : null}
    </div>
  );
}

export const actionField = defineField<ActionValue | null>({ ...actionFieldSchema, render: ActionInput });
