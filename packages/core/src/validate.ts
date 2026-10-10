import type { Data } from "@puckeditor/core";
import type { Pagekit } from "./kit";
import { eachNode } from "./tree";
import { flattenIssues } from "./issues";

/* eslint-disable @typescript-eslint/no-explicit-any -- page data is dynamic */
type AnyRecord = Record<string, any>;

export interface PropIssue {
  /** Path in the page data, e.g. `content[0].props.items[1].image`. */
  path: string;
  component: string;
  prop: string;
  message: string;
}

export interface ValidatePageOptions {
  /** Unknown component types are an issue unless allowed (default: allowed; migrations report them). */
  allowMissing?: boolean;
  /** Stop after this many issues. Default 100. */
  maxIssues?: number;
}

const isEmpty = (v: unknown) => v === undefined || v === null || v === "" || (Array.isArray(v) && v.length === 0);

/**
 * Validate every node's props against the kit (server side, before saving): custom field `value` schemas
 * (Standard Schema), manifest rules (required, maxLength, pattern, min/max), select/radio options, array min/max,
 * recursively through arrays and objects; slots are walked as nodes. Root props are checked against `root.fields`.
 */
export async function validatePage(data: Data, kit: Pagekit, opts: ValidatePageOptions = {}): Promise<PropIssue[]> {
  const issues: PropIssue[] = [];
  const max = opts.maxIssues ?? 100;
  const pending: Array<Promise<void>> = [];
  const add = (i: PropIssue) => { if (issues.length < max) issues.push(i); };

  const checkField = (f: AnyRecord, v: unknown, path: string, component: string, prop: string) => {
    if (!f || typeof f !== "object") return;
    const rules: AnyRecord = f.metadata?.pagekit ?? {};
    if (isEmpty(v)) {
      if (rules.required) add({ path, component, prop, message: "Required" });
      return;
    }
    const type: string = f.pagekitType ?? f.type;
    switch (type) {
      case "text": case "textarea":
        if (typeof v !== "string") return add({ path, component, prop, message: "Expected text" });
        if (rules.maxLength !== undefined && v.length > rules.maxLength) add({ path, component, prop, message: `Max ${rules.maxLength} characters` });
        if (rules.pattern) { try { if (!new RegExp(rules.pattern).test(v)) add({ path, component, prop, message: "Invalid format" }); } catch { /* ignore bad pattern */ } }
        return;
      case "number":
        if (typeof v !== "number" || !Number.isFinite(v)) return add({ path, component, prop, message: "Expected a number" });
        if (f.min !== undefined && v < f.min) add({ path, component, prop, message: `Min ${f.min}` });
        if (f.max !== undefined && v > f.max) add({ path, component, prop, message: `Max ${f.max}` });
        return;
      case "select": case "radio":
        if (Array.isArray(f.options) && !f.options.some((o: AnyRecord) => o.value === v)) add({ path, component, prop, message: `Not one of the options (${JSON.stringify(v)})` });
        return;
      case "array":
        if (!Array.isArray(v)) return add({ path, component, prop, message: "Expected a list" });
        if (f.min !== undefined && v.length < f.min) add({ path, component, prop, message: `At least ${f.min} items` });
        if (f.max !== undefined && v.length > f.max) add({ path, component, prop, message: `At most ${f.max} items` });
        v.forEach((item, i) => {
          for (const [k, sf] of Object.entries((f.arrayFields ?? {}) as AnyRecord)) checkField(sf, (item as AnyRecord)?.[k], `${path}[${i}].${k}`, component, `${prop}[${i}].${k}`);
        });
        return;
      case "object":
        if (typeof v !== "object" || Array.isArray(v)) return add({ path, component, prop, message: "Expected an object" });
        for (const [k, sf] of Object.entries((f.objectFields ?? {}) as AnyRecord)) checkField(sf, (v as AnyRecord)[k], `${path}.${k}`, component, `${prop}.${k}`);
        return;
      case "slot": case "richtext": case "external": case "custom":
        return;
      default: {
        const schema = kit.fields.get(type)?.value;
        if (!schema) return;
        const r = schema["~standard"].validate(v);
        const report = (res: Awaited<typeof r>) => {
          if (res.issues) add({ path, component, prop, message: flattenIssues(res.issues as never).map((i) => (i.path ? `${i.path}: ${i.message}` : i.message)).join("; ") });
        };
        if (r instanceof Promise) pending.push(r.then(report));
        else report(r);
      }
    }
  };

  const components = kit.editorConfig.components as AnyRecord;
  eachNode(data as AnyRecord, (node, path) => {
    const cfg = components[node.type];
    if (!cfg) {
      if (opts.allowMissing === false) add({ path, component: node.type, prop: "", message: `Unknown component "${node.type}"` });
      return;
    }
    for (const [prop, f] of Object.entries((cfg.fields ?? {}) as AnyRecord)) checkField(f, node.props[prop], `${path}.props.${prop}`, node.type, prop);
  });
  const rootFields = (kit.editorConfig.root as AnyRecord | undefined)?.fields as AnyRecord | undefined;
  const rootProps = ((data as AnyRecord).root?.props ?? {}) as AnyRecord;
  for (const [prop, f] of Object.entries(rootFields ?? {})) checkField(f, rootProps[prop], `root.props.${prop}`, "root", prop);
  await Promise.all(pending);
  return issues;
}
