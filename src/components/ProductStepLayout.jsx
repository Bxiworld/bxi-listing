import React from "react";
import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { getCategoryPhoto, VoucherArt } from "./ListingChoiceArt";

/** Route category (without "Voucher") -> display name. */
const CATEGORY_NAMES = {
  textile: "Textile",
  electronics: "Electronics",
  realestate: "Real Estate",
  fmcg: "FMCG",
  officesupply: "Office Supply",
  lifestyle: "Lifestyle",
  mobility: "Mobility",
  restaurant: "QSR",
  qsr: "QSR",
  others: "Others",
  other: "Others",
  hotels: "Hotel",
  airline: "Airline Tickets",
  ee: "Entertainment & Events",
  mediaonline: "Media Online",
  mediaoffline: "Media Offline",
};

export const getStepCategoryName = (category = "") =>
  // The server also sends the display form, for example "Office Supply".
  CATEGORY_NAMES[category.replace(/Voucher$/, "").replace(/\s/g, "").toLowerCase()] || "Others";

export const getStepCategoryPhoto = (category = "") =>
  getCategoryPhoto(category.startsWith("media") ? "Media" : getStepCategoryName(category));

/**
 * ProductStepLayout - Wrapper component for product/voucher steps
 * Displays "My Product" or "My Voucher" title based on category
 */
export const ProductStepLayout = ({ category = "", children }) => {
  const kind = category.endsWith("Voucher")
    ? "Voucher"
    : category.startsWith("media")
      ? "Media"
      : "Product";

  return (
    <div className="product-step-layout min-h-[calc(100vh-65px)] w-full min-w-0">
      <div className="mx-auto w-full max-w-[1200px] px-4 pt-5 sm:px-6 sm:pt-6">
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-[13px] font-medium">
          <Link to="/sellerhub" className="text-[#334155] hover:text-[#C64091]">Seller Hub</Link>
          <ChevronRight className="h-3.5 w-3.5 text-[#334155]" aria-hidden />
          <span aria-current="page" className="text-[#C64091]">My {kind}</span>
        </nav>

        <div className="relative mt-4 overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white">
          {kind === "Voucher" ? (
            <div className="absolute inset-y-0 right-0 w-[42%] [clip-path:ellipse(100%_140%_at_100%_50%)] sm:w-[46%]">
              <VoucherArt companyType={getStepCategoryName(category)} size="scale-[0.55] sm:scale-90" />
            </div>
          ) : (
            <>
              <img
                src={getStepCategoryPhoto(category)}
                alt=""
                className="absolute inset-y-0 right-0 h-full w-[45%] object-cover sm:w-[52%]"
              />
              <div className="absolute inset-0 bg-[linear-gradient(90deg,#FFFFFF_56%,rgba(255,255,255,0.35)_80%,rgba(255,255,255,0)_100%)] sm:bg-[linear-gradient(90deg,#FFFFFF_48%,rgba(255,255,255,0.4)_66%,rgba(255,255,255,0)_84%)]" />
            </>
          )}
          <div className="relative px-4 py-4 sm:px-6 sm:py-6">
            <span className="inline-block rounded-md bg-[#FCE7F3] px-2 text-xs font-semibold leading-6 text-[#A03375]">
              {getStepCategoryName(category)}
            </span>
            <h1 className="mt-1.5 font-[Inter] text-[22px] font-bold leading-tight tracking-[-0.02em] text-[#0F172A] sm:text-[28px]">
              My {kind}
            </h1>
            <p className="mt-1 max-w-[56%] text-[13px] leading-5 text-[#334155] sm:text-sm">
              Create and manage your {kind.toLowerCase()} listings
            </p>
          </div>
        </div>
      </div>
      <div className="product-step-body min-w-0">{children}</div>
    </div>
  );
};
