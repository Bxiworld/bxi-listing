import React from "react";
import coins from "../assets/stack-of-coins.svg";
import { formatAmount } from "../utils/listingCardPrice";
import { VoucherArt } from "./ListingChoiceArt";
import { getStepCategoryName, getStepCategoryPhoto } from "./ProductStepLayout";

/** Shows the seller what buyers will see, updating while they type. */
export default function ListingPreviewCard({
  category,
  name = "",
  subtitle = "",
  subcategory,
  photo,
  pricing,
  largePhoto = false,
  onPhotoError,
}) {
  const kind = category?.endsWith("Voucher")
    ? "voucher"
    : category === "realestate"
      ? "property"
      : category?.startsWith("media")
        ? "media"
        : "product";
  return (
    <section
      aria-label="Listing preview"
      data-testid="listing-preview"
      className="mt-4 hidden rounded-2xl border border-[#E2E8F0] bg-white p-4 lg:block"
    >
      <h3 className="font-[Inter] text-sm font-semibold text-[#0F172A]">
        What buyers will see
      </h3>
      <div className="mt-3 overflow-hidden rounded-xl border border-[#E2E8F0]">
        <div
          className={`relative border-b border-[#E2E8F0] ${largePhoto ? "aspect-square" : "h-[130px]"}`}
        >
          {!photo && kind === "voucher" ? (
            <VoucherArt companyType={getStepCategoryName(category)} size="scale-[0.72]" />
          ) : (
            <img
              src={photo || getStepCategoryPhoto(category)}
              alt=""
              onError={photo ? onPhotoError : undefined}
              className={`h-full w-full ${photo ? "object-contain" : "object-cover"}`}
            />
          )}
          {!photo && (
            <span className="absolute bottom-2 left-2 rounded-md bg-white px-2 text-[11px] font-semibold leading-5 text-[#0F172A]">
              Sample photo
            </span>
          )}
        </div>
        <div className="p-3">
          <p className="truncate text-[11px] font-semibold text-[#C64091]">
            {subcategory || getStepCategoryName(category)}
          </p>
          <p className="mt-0.5 line-clamp-2 break-words text-[13px] font-semibold leading-[18px] text-[#0F172A]">
            {name.trim() || `Your ${kind} name`}
          </p>
          <p className="mt-0.5 line-clamp-2 break-words text-xs leading-[17px] text-[#334155]">
            {subtitle.trim() || "A short line about it"}
          </p>
          {pricing?.price > 0 && (
            <p className="mt-2 flex flex-wrap items-center gap-x-2 text-base font-bold text-[#0F172A]">
              <span className="inline-flex items-center gap-1">
                <img src={coins} alt="Trade credits" className="h-4 w-4" />
                {formatAmount(pricing.price)}
              </span>
              {pricing.discountPercent > 0 && (
                <span className="text-xs font-semibold text-[#15803D]">
                  {pricing.discountPercent}% off
                </span>
              )}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
