import React, { useState } from "react";
import { Info, Pencil, Trash2 } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "./ui/tooltip";
import { cn } from "../lib/utils";

/** One topic of a listing form, in its own white card. */
export function FormCard({ icon: Icon, title, desc, aside, children }) {
  return (
    <section className="form-section !mb-0">
      <div className="grid grid-cols-[40px_minmax(0,1fr)_auto] items-center gap-x-3">
        <span
          className={cn(
            "grid h-10 w-10 place-items-center rounded-xl bg-[#FCE7F3] text-[#C64091]",
            desc && "sm:row-span-2",
          )}
        >
          <Icon className="h-5 w-5" aria-hidden />
        </span>
        <h3 className="font-[Inter] text-base font-bold leading-6 text-[#0F172A]">{title}</h3>
        {aside}
        {desc && (
          <p className="col-span-full mt-2 text-[13px] leading-5 text-[#334155] sm:col-span-2 sm:col-start-2 sm:mt-0">
            {desc}
          </p>
        )}
      </div>
      <div className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-5 empty:hidden">
        {children}
      </div>
    </section>
  );
}

/** A named part of a card. `highlight` is for the one part that matters most. */
export function FormGroup({ title, highlight = false, children }) {
  return (
    <div
      role="group"
      aria-label={typeof title === "string" ? title : undefined}
      className={cn(
        "grid grid-cols-[minmax(0,1fr)] gap-4 rounded-xl border p-4",
        highlight ? "border-[#F3C6E0] bg-[#FEF7FC]" : "border-[#E2E8F0]",
      )}
    >
      <p
        className={cn(
          "text-sm font-semibold",
          highlight ? "text-[#A03375]" : "text-[#0F172A]",
        )}
      >
        {title}
      </p>
      {children}
    </div>
  );
}

export function ChoiceChip({ selected, className, ...props }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cn(
        "h-10 rounded-lg border px-4 text-sm font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C64091]",
        selected
          ? "border-[#C64091] bg-[#FCE7F3] font-semibold text-[#A03375]"
          : "border-[#E2E8F0] bg-white text-[#0F172A] enabled:hover:border-[#C64091] disabled:opacity-50",
        "disabled:cursor-not-allowed",
        className,
      )}
      {...props}
    />
  );
}

/** A saved variant or cost: name and price first, the small facts below. */
export function SavedRow({
  title,
  swatch,
  facts,
  price,
  oldPrice,
  active,
  onEdit,
  onRemove,
  removeLabel,
  testId,
}) {
  const shown = facts.filter(
    ([, value]) => value !== undefined && value !== null && value !== "",
  );
  return (
    <li
      data-testid={testId}
      className={cn(
        "rounded-xl border bg-white p-4",
        active ? "border-[#C64091] bg-[#FEF7FC]" : "border-[#E2E8F0]",
      )}
    >
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <p className="flex min-w-0 flex-1 basis-40 items-center gap-2 text-[15px] font-semibold text-[#0F172A]">
          {swatch && (
            <span
              className="h-4 w-4 shrink-0 rounded-full border border-[#E2E8F0]"
              style={{ backgroundColor: swatch }}
              title={swatch}
            />
          )}
          <span className="min-w-0 break-words">{title}</span>
        </p>
        <p className="flex items-baseline gap-2 whitespace-nowrap">
          <span className="text-lg font-bold text-[#0F172A]">{price}</span>
          {oldPrice && (
            <span className="text-[13px] text-[#334155] line-through">
              {oldPrice}
            </span>
          )}
        </p>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onEdit}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 text-[13px] font-semibold text-[#0F172A] hover:border-[#C64091] hover:text-[#C64091]"
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden /> Edit
          </button>
          <button
            type="button"
            onClick={onRemove}
            aria-label={removeLabel}
            className="grid h-9 w-9 place-items-center rounded-lg border border-[#E2E8F0] bg-white text-[#B91C1C] hover:border-[#B91C1C]"
          >
            <Trash2 className="h-4 w-4" aria-hidden />
          </button>
        </div>
      </div>
      <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-2 border-t border-[#E2E8F0] pt-3">
        {shown.map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="text-xs text-[#334155]">{label}</dt>
            <dd className="break-words text-[13px] font-semibold text-[#0F172A]">
              {value}
            </dd>
          </div>
        ))}
      </dl>
    </li>
  );
}

/** Keeps Back and Save in view and says what is missing. Children: Back, then Save. */
export function FormActionBar({ stillNeeded, children }) {
  const [back, save] = React.Children.toArray(children);
  const more = stillNeeded.length - 3;
  return (
    <div className="sticky bottom-3 z-10 flex flex-wrap items-center gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-3">
      {back}
      <p
        role="status"
        data-testid="still-needed"
        className="order-first w-full text-center text-[13px] text-[#334155] empty:hidden sm:order-none sm:block sm:w-auto sm:flex-1 sm:text-right sm:empty:block"
      >
        {stillNeeded.length > 0 && (
          <>
            Still needed:{" "}
            <span className="font-semibold text-[#A03375]">{stillNeeded.slice(0, 3).join(", ")}
              {more > 0 && ` and ${more} more`}</span>
          </>
        )}
      </p>
      {save}
    </div>
  );
}

/** Line under a text field: the problem or the minimum length, and the counter. */
export const FieldNote = ({ error, min, count, max }) => (
  <div className="flex items-start justify-between gap-3 text-xs leading-5">
    {error ? (
      <p className="text-red-600">{error.message}</p>
    ) : (
      <p className="text-[#334155]">{min && count < min ? `At least ${min} characters` : ""}</p>
    )}
    <p className="shrink-0 tabular-nums text-[#334155]">
      {count} / {max}
    </p>
  </div>
);

export const PRIMARY_BUTTON =
  "h-11 rounded-lg bg-[#C64091] px-6 font-semibold text-white shadow-none hover:bg-[#A03375]";
export const OUTLINE_BUTTON =
  "h-11 rounded-lg border-[#E2E8F0] bg-white px-5 font-semibold text-[#0F172A] shadow-none hover:border-[#C64091] hover:bg-white hover:text-[#C64091]";
export const DASHED_BUTTON =
  "h-12 w-full rounded-xl border-dashed border-[#C64091] bg-white font-semibold text-[#C64091] shadow-none hover:bg-[#FEF7FC] hover:text-[#A03375]";

export const OptionalTag = () => (
  <span className="shrink-0 rounded-md border border-[#E2E8F0] px-2 text-xs font-semibold leading-6 text-[#334155]">
    Optional
  </span>
);

export const ERROR_BOX =
  "rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-4 text-sm text-[#B91C1C]";

/** Small "i" that explains a title on hover or tap. */
export function InfoTip({ label, children }) {
  const [open, setOpen] = useState(false);
  return (
    <TooltipProvider>
      <Tooltip open={open} onOpenChange={setOpen}>
        <TooltipTrigger asChild>
          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            className="ml-1 inline-flex align-[-2px] text-[#334155] hover:text-[#C64091]"
            aria-label={label}
            aria-expanded={open}
          >
            <Info className="h-4 w-4" />
          </button>
        </TooltipTrigger>
        <TooltipContent className="w-64 rounded-lg px-3 py-2 text-xs font-normal leading-relaxed text-white">
          {children}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
