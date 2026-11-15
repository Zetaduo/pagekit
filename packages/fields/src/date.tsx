"use client";
import { defineField, formatDate, type FieldRenderProps } from "@pagekitjs/core";
import { dateFieldSchema, type DateOptions } from "./date.schema";
import { cx, helperClass, iconButtonClass, monoInputClass } from "./ui";

export { formatDate };
export type { DateOptions };

const pad = (n: number) => String(n).padStart(2, "0");
/** ISO → value for <input type="datetime-local"> in local time. */
const toLocalInput = (iso: string) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
/** Local datetime input → ISO with the local offset (`2026-10-10T09:30:00-05:00`). */
export const localToIso = (local: string) => {
  const d = new Date(local);
  if (Number.isNaN(d.getTime())) return "";
  const off = -d.getTimezoneOffset();
  const sign = off >= 0 ? "+" : "-";
  return `${local.length === 16 ? `${local}:00` : local}${sign}${pad(Math.floor(Math.abs(off) / 60))}:${pad(Math.abs(off) % 60)}`;
};

export function DateInput({ field, name, id, value, onChange, readOnly }: FieldRenderProps<string, DateOptions>) {
  const v = value ?? "";
  const label = field.label ?? name;
  const today = () => {
    const d = new Date();
    onChange(field.time ? localToIso(toLocalInput(d.toISOString())) : `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`);
  };
  return (
    <div className="flex flex-col gap-1.5" data-pk-field="date">
      <div className="flex items-center gap-1">
        <input id={id} aria-label={label} type={field.time ? "datetime-local" : "date"} readOnly={readOnly}
          min={field.min ? (field.time ? toLocalInput(field.min) : field.min) : undefined} max={field.max ? (field.time ? toLocalInput(field.max) : field.max) : undefined}
          className={monoInputClass}
          value={field.time ? (v ? toLocalInput(v) : "") : v}
          onChange={(e) => onChange(field.time ? (e.currentTarget.value ? localToIso(e.currentTarget.value) : "") : e.currentTarget.value)} />
        {!readOnly ? (
          <button type="button" className={cx(iconButtonClass, "w-auto px-2 text-ui-helper font-medium")} onClick={today}>{field.time ? "Now" : "Today"}</button>
        ) : null}
      </div>
      {v ? <span className={helperClass} data-pk-date-preview="">{formatDate(v, field.locale, field.time)}</span> : null}
    </div>
  );
}

export const dateField = defineField<string, DateOptions>({ ...dateFieldSchema, render: DateInput });
