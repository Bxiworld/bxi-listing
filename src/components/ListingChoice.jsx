import React, { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Check, ChevronRight } from "lucide-react";
import { Button } from "./ui/button";
import { cn } from "../lib/utils";

/**
 * Page frame for the "what are you listing?" screens before the listing forms.
 * Without `onAction` there is no bottom bar: the cards themselves go to the next page.
 */
export function ListingChoicePage({ crumb, title, titleExtra, subtitle, actionLabel, onAction, testId, children }) {
  return (
    <div
      className="flex min-h-[calc(100vh-65px)] flex-col"
      style={{ background: "linear-gradient(110deg, #FDF1F8 0%, #FFFFFF 45%, #EDF7FD 100%)" }}
      data-testid={testId}
    >
      <div className="mx-auto w-full max-w-[960px] flex-1 px-4 pb-10 pt-6 sm:px-6 sm:pt-8">
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-[13px] font-medium">
          <Link to="/sellerhub" className="text-[#334155] hover:text-[#C64091]">Seller Hub</Link>
          <ChevronRight className="h-3.5 w-3.5 text-[#334155]" aria-hidden />
          <span aria-current="page" className="text-[#C64091]">{crumb}</span>
        </nav>

        <div className="mt-6 flex items-center justify-center gap-2 text-center">
          <h1 className="font-[Inter] text-[22px] font-bold leading-tight tracking-[-0.02em] text-[#0F172A] sm:text-[32px]">
            {title}
          </h1>
          {titleExtra}
        </div>
        {subtitle && (
          <p className="mx-auto mt-2 max-w-[640px] text-center text-sm leading-6 text-[#334155] sm:text-[15px]">{subtitle}</p>
        )}

        {children}

      </div>

      {/* Always in view, so the next step is never below the fold. */}
      {onAction && (
        <div className="sticky bottom-0 z-10 border-t border-[#E2E8F0] bg-white">
          <div className="mx-auto flex w-full max-w-[960px] items-center justify-between gap-3 px-4 py-3 sm:px-6 sm:py-4">
            <Button
              asChild
              variant="outline"
              className="h-11 rounded-lg border-[#E2E8F0] px-5 font-semibold text-[#0F172A] shadow-none hover:border-[#C64091] hover:bg-white hover:text-[#C64091]"
            >
              <Link to="/sellerhub">
                <span className="sm:hidden">Back</span>
                <span className="hidden sm:inline">Back to Seller Hub</span>
              </Link>
            </Button>
            <Button
              type="button"
              onClick={onAction}
              className="h-11 rounded-lg bg-[#C64091] flex-1 px-6 font-semibold text-white shadow-none hover:bg-[#A03375] sm:min-w-[200px] sm:flex-none"
            >
              {actionLabel}
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

export function ListingChoiceGroup({ title, className, children }) {
  // A question that opens after a choice scrolls into view by itself.
  const ref = useRef(null);
  useEffect(() => {
    if (!title) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    ref.current?.scrollIntoView({ block: "nearest", behavior: calm ? "auto" : "smooth" });
  }, [title]);

  return (
    <section ref={ref} className={cn("mt-8 scroll-mb-28 scroll-mt-4", className)} aria-label={title}>
      {title && (
        <h2 className="mb-4 text-center font-[Inter] text-lg font-semibold text-[#0F172A]">{title}</h2>
      )}
      <div className="grid gap-4 sm:grid-cols-2 sm:gap-6">{children}</div>
    </section>
  );
}

const CARD =
  "group w-full overflow-hidden rounded-2xl border-2 bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C64091]";
const cardBorder = (selected) =>
  selected ? "border-[#C64091]" : "border-[#E2E8F0] hover:border-[#C64091]";

const Tick = ({ selected, className }) => (
  <span
    aria-hidden
    className={cn(
      "grid h-6 w-6 shrink-0 place-items-center rounded-full border-2",
      selected ? "border-[#C64091] bg-[#C64091] text-white" : "border-[#CBD5E1] bg-white",
      className,
    )}
  >
    {selected && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
  </span>
);

/** `compact` puts the picture beside the text, for the second question on a page. */
export function ListingChoiceCard({ art, compact = false, title, desc, selected, onClick }) {
  if (!compact) {
    return (
      <button type="button" aria-pressed={selected} onClick={onClick} className={cn(CARD, cardBorder(selected), "relative flex flex-col text-center")}>
        <span aria-hidden className="block h-[150px] w-full overflow-hidden sm:h-[200px]">{art}</span>
        <Tick selected={selected} className="absolute right-3 top-3" />
        <span className={cn("block w-full flex-1 px-5 pb-5 pt-4 sm:px-8 sm:pb-6", selected && "bg-[#FEF7FC]")}>
          <span className="block text-lg font-bold leading-7 text-[#0F172A]">{title}</span>
          <span className="mt-1 block text-sm leading-[22px] text-[#334155]">{desc}</span>
        </span>
      </button>
    );
  }

  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(CARD, cardBorder(selected), "relative flex flex-col text-left sm:min-h-[172px] sm:flex-row", selected && "bg-[#FEF7FC]")}
    >
      <span aria-hidden className="block h-[132px] w-full shrink-0 sm:h-auto sm:w-[164px]">{art}</span>
      <Tick selected={selected} className="absolute right-3 top-3" />
      <span className="flex min-w-0 flex-1 flex-col justify-center p-4 sm:py-5">
        <span className="block pr-7 text-base font-bold leading-6 text-[#0F172A]">{title}</span>
        <span className="mt-1 block text-[13px] leading-5 text-[#334155]">{desc}</span>
      </span>
    </button>
  );
}
