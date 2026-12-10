/**
 * Physical vs Digital (Product vs Voucher) selection - matches bxi-dashboard /physical route.
 * When user clicks "Add Product", they land here to choose Product or Voucher, then proceed.
 */
import React, { useState, useEffect } from "react";
import { useNavigate, Navigate } from "react-router-dom";
import BreadCrumbHeader from "../components/layout/BreadCrumbHeader";
import { Button } from "../components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "../components/ui/tooltip";
import { ArrowLeft, Package, Gift, Info } from "lucide-react";
import { toast } from "sonner";
import { cn } from "../lib/utils";
import { useAuthUser } from "../hooks/useAuthUser";
import useListingEntryContext from "../hooks/useListingEntryContext";
import { getAllowedCategories, getAllowedVouchers } from "../config/categories";
import {
  getVoucherJourneyType,
  getVoucherJourneyLabel,
} from "../utils/voucherType";

const PHYSICAL_OPTIONS = [
  {
    id: 1,
    name: "Single SKU- Multiple QTY",
    desc: "One Product , Multiple Qty , Single SKU & Multiple Colours to be uploaded here",
    bulkupload: false,
  },
  {
    id: 2,
    name: "Multiple SKU & Bulk QTY",
    desc: "Multiple Products, Multiple Designs, Multiple Sizes and Colours to be uploaded here",
    bulkupload: true,
  },
];

const DIGITAL_OPTIONS = [
  {
    id: 1,
    name: "Offer Specific",
    desc: "Specific / Code ( One Time | Single Use | Specific to Something | Only That is Available )",
  },
  {
    id: 2,
    name: "Value Voucher / Gift Cards ",
    desc: "Value voucher - This can be used for multiple services or products in only a single transaction. Gift Card / Wallet - This can be used for multiple services or products in multiple transactions.",
  },
];

const COMPANY_TYPE_TO_PRODUCT_PATH = {
  Textile: "/textile/general-info",
  Electronics: "/electronics/general-info",
  "Real Estate": "/realestate/general-info",
  FMCG: "/fmcg/general-info",
  "Office Supply": "/officesupply/general-info",
  Lifestyle: "/lifestyle/general-info",
  Mobility: "/mobility/general-info",
  QSR: "/restaurant/general-info",
  Others: "/others/general-info",
  Hotel: "/hotelsVoucher/generalinformation",
};

/** Slug passed to /productbulkupload for template + header (matches BulkUpload category prop). */
const COMPANY_TYPE_TO_BULK_CATEGORY = {
  Textile: "textile",
  Electronics: "electronics",
  "Real Estate": "realestate",
  FMCG: "fmcg",
  "Office Supply": "officesupply",
  Lifestyle: "lifestyle",
  Mobility: "mobility",
  QSR: "restaurant",
  Others: "others",
};

const COMPANY_TYPE_TO_VOUCHER_PATH = {
  Textile: "/textileVoucher/generalinformation",
  Electronics: "/electronicsVoucher/generalinformation",
  "Real Estate": "/realestateVoucher/generalinformation",
  FMCG: "/fmcgVoucher/generalinformation",
  "Office Supply": "/officesupplyVoucher/generalinformation",
  Lifestyle: "/lifestyleVoucher/generalinformation",
  Mobility: "/mobilityVoucher/generalinformation",
  QSR: "/qsrVoucher/generalinformation",
  Others: "/otherVoucher/generalinformation",
  Hotel: "/hotelsVoucher/generalinformation",
  "Entertainment & Events": "/eeVoucher/generalinformation",
  "Airline Tickets": "/airlineVoucher/generalinformation",
  "Airlines Tickets": "/airlineVoucher/generalinformation",
};

const DeliveryCompanyType = [
  {
    CompanyType: "Textile",
    text: "Discover the perfect blend of comfort and style in our textile products, showcasing your favorite brands.",
  },
  {
    CompanyType: "Hotel",
    text: "Let buyer Experience luxury and comfort of your premium hotel",
  },
  {
    CompanyType: "Lifestyle",
    text: "Style Your Buyers and Make Them FAMOUS.",
  },
  {
    CompanyType: "Mobility",
    text: "Let Them Discover the Freedom to Go Where Ever They Want with Your Mobility Products, Make Your Listing Count !",
  },
  {
    CompanyType: "Electronics",
    text: "Let the Buyer Experience, The Latest in Technology with Your Cutting Edge Electronic Offerings !",
  },
  {
    CompanyType: "Real Estate",
    text: "List your Real Estate offerings as products or vouchers and reach BXI buyers across the platform.",
  },
  {
    CompanyType: "Office Supply",
    text: "Office Essentials Redefined: Help Elevate the Workspace with Your Quality Selection!",
  },
  {
    CompanyType: "FMCG",
    text: "Revolutionizing the way your brand’s everyday essentials are made available to buyers. Lets begin to list.",
  },
  {
    CompanyType: "QSR",
    text: "The future of dining out: ordering in. Start to List!",
  },
  {
    CompanyType: "Entertainment & Events",
    text: "Let Your Offering of Entertainment and Recreation, Keep the Buyers Engaged, Active & Entertained !",
  },
  {
    CompanyType: "Others",
    text: "Transforming the way Buyers shop. Let's start listing!",
  },
];

const GENERIC_LISTING_INFO_TOOLTIP =
  "Choose Product if you're listing a physical item that gets shipped or delivered.\nChoose Voucher if buyers redeem it using a code, gift card, or similar.\nPick the option that best matches your listing.";

const VOUCHER_ONLY_COMPANY_TYPES = new Set([
  "Hotel",
  "Hotels",
  "Airline Tickets",
  "Airlines Tickets",
]);

function isVoucherOnlyCompanyType(companyType) {
  return VOUCHER_ONLY_COMPANY_TYPES.has(companyType);
}

export default function PhysicalDigital() {
  const navigate = useNavigate();
  const { companyType, isAdmin } = useAuthUser();
  const { source, entryCompanyType } = useListingEntryContext();
  const adminContext = isAdmin || source === "admin";
  // When admin context with URL companyType, prioritize entryCompanyType over logged-in user's type
  const effectiveCompanyType =
    adminContext && entryCompanyType
      ? entryCompanyType
      : companyType || entryCompanyType || "Others";
  const [selectedProduct, setSelectedProduct] = useState(false);
  const [selectedVoucher, setSelectedVoucher] = useState(false);
  const [physicalData, setPhysicalData] = useState(null);
  const [digitalData, setDigitalData] = useState(null);
  const [selectedBulkUpload, setSelectedBulkUpload] = useState(false);
  const [openView, setOpenView] = useState(0);
  const [infoOpen, setInfoOpen] = useState(false);

  const showAdminView = adminContext;
  const isVoucherOnly = isVoucherOnlyCompanyType(effectiveCompanyType);
  const scopeAccessToCompanyType =
    isVoucherOnly || Boolean(adminContext && entryCompanyType);
  const allowedCategories = getAllowedCategories(
    effectiveCompanyType,
    showAdminView && !scopeAccessToCompanyType,
  );
  const allowedVouchers = getAllowedVouchers(
    effectiveCompanyType,
    showAdminView && !scopeAccessToCompanyType,
  );
  const hasProductAccess = allowedCategories.length > 0;
  const hasVoucherAccess = allowedVouchers.length > 0;
  const pageHeaderText = isVoucherOnly ? "Voucher" : "Add Product";
  const voucherSubtitle =
    "Select the Best Voucher Type that describes your voucher offering";
  const genericOneLineTitle =
    hasProductAccess && hasVoucherAccess
      ? "Choose how your offering will be delivered"
      : hasProductAccess
        ? "Select Product to continue."
        : "Select Voucher to continue.";
  const genericInfoTooltipText =
    hasProductAccess && hasVoucherAccess
      ? GENERIC_LISTING_INFO_TOOLTIP
      : hasProductAccess
        ? "Select Product below. You will then choose how your item is delivered or fulfilled."
        : "Select Voucher below. You will then choose the type of voucher you are offering.";

  useEffect(() => {
    if (isVoucherOnly) {
      setSelectedVoucher(true);
      setSelectedProduct(false);
      setOpenView(1);
      setDigitalData((current) => current ?? DIGITAL_OPTIONS[0]);
    }
  }, [isVoucherOnly, effectiveCompanyType]);

  if (!hasProductAccess && !hasVoucherAccess) {
    return <Navigate to="/sellerhub" replace />;
  }

  const openListingPath = (path, state) => {
    const params = new URLSearchParams();
    if (effectiveCompanyType) params.set("companyType", effectiveCompanyType);
    if (source === "admin") params.set("source", "admin");
    const query = params.toString();
    void navigate(query ? `${path}?${query}` : path, state ? { state } : undefined);
  };

  const handleList = () => {
    if (selectedVoucher) {
      if (!digitalData) {
        toast.error(
          "Please select the type of voucher (Offer Specific or Value Voucher).",
        );
        return;
      }
      const path = COMPANY_TYPE_TO_VOUCHER_PATH[effectiveCompanyType];
      if (path) {
        // Match bxi-dashboard: store voucher type and company for general-info and downstream steps
        if (typeof localStorage !== "undefined") {
          const voucherJourneyType = getVoucherJourneyType(
            digitalData?.name ?? "Offer Specific",
          );
          localStorage.setItem("digitalDataType", voucherJourneyType);
          localStorage.setItem(
            "digitalData",
            getVoucherJourneyLabel(voucherJourneyType),
          );
          localStorage.setItem("companyType", effectiveCompanyType ?? "");
        }
        openListingPath(path);
      } else {
        toast.error("Voucher listing is not available for your company type.");
      }
      return;
    }

    if (selectedProduct) {
      if (!physicalData) {
        toast.error("Please select Product SKU / Type (Single or Bulk).");
        return;
      }
      if (selectedBulkUpload) {
        const bulkUploadCategory =
          COMPANY_TYPE_TO_BULK_CATEGORY[effectiveCompanyType] ?? "textile";
        openListingPath("/productbulkupload", { bulkUploadCategory });
      } else {
        const path = COMPANY_TYPE_TO_PRODUCT_PATH[effectiveCompanyType];
        if (path && path.includes("general")) {
          openListingPath(path);
        } else if (effectiveCompanyType === "Hotel") {
          openListingPath("/hotelsVoucher/generalinformation");
        } else {
          toast.error(
            "Product listing is not available for your company type.",
          );
        }
      }
      return;
    }

    toast.error("Please select Product or Voucher.");
  };

  const showProductStepCopy =
    !isVoucherOnly && selectedProduct && openView === 0;
  const showVoucherStepCopy =
    isVoucherOnly || (selectedVoucher && openView === 1);
  const showListingTypeCards = !isVoucherOnly;
  const showVoucherOptions =
    hasVoucherAccess && (isVoucherOnly || (openView === 1 && selectedVoucher));

  return (
    <div
      className="min-h-screen bg-[#f5f5f7] py-4 px-4"
      data-testid="physical-digital-page"
    >
      <div className="max-w-5xl mx-auto">
        <BreadCrumbHeader MainText={pageHeaderText} showbreadcrumb={true} />

        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-6 sm:p-8">
          {/* Back Button */}
          <div className="text-left mb-6">
            <Button
              variant="ghost"
              className="flex items-center gap-2 text-gray-600"
              onClick={() => navigate(-1)}
            >
              <ArrowLeft className="w-5 h-5" />
              Back
            </Button>
          </div>

          {/* Title and Subtitle */}
          <div className="text-center mb-10">
            {showProductStepCopy || showVoucherStepCopy ? (
              <>
                <h1 className="text-xl font-bold text-[#374151] mb-3">
                  {showProductStepCopy
                    ? "How would you deliver this to buyer?"
                    : "How are you offering this Voucher?"}
                </h1>
                <p className="text-[#6b7280] max-w-2xl mx-auto text-sm sm:text-base leading-relaxed">
                  {showProductStepCopy
                    ? DeliveryCompanyType.find(
                        (item) => item.CompanyType === effectiveCompanyType,
                      )?.text ||
                      "Select the best option that describes your product delivery."
                    : voucherSubtitle}
                </p>
              </>
            ) : (
              <TooltipProvider delayDuration={200}>
                <div className="flex flex-wrap items-center justify-center gap-2 mb-3">
                  <h1 className="text-md sm:text-xl md:text-2xl lg:text-3xl font-bold text-[#374151]">
                    {genericOneLineTitle}
                  </h1>

                  <Tooltip open={infoOpen} onOpenChange={setInfoOpen}>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        onClick={() => setInfoOpen((open) => !open)}
                        className="inline-flex shrink-0 rounded-full text-[#6b7280] outline-none transition-colors hover:text-[#C64091] focus-visible:ring-2 focus-visible:ring-[#C64091]/40 focus-visible:ring-offset-2"
                        aria-label="More about Product vs Voucher"
                        aria-expanded={infoOpen}
                      >
                        <Info className="h-5 w-5" strokeWidth={2} />
                      </button>
                    </TooltipTrigger>
                    <TooltipContent
                      side="bottom"
                      className="max-w-[min(20rem,calc(100vw-2rem))] whitespace-pre-line bg-[#1f2937] px-3 py-2.5 text-left text-xs leading-relaxed text-white border-0 shadow-lg"
                    >
                      {genericInfoTooltipText}
                    </TooltipContent>
                  </Tooltip>
                </div>
              </TooltipProvider>
            )}
          </div>

          {/* Product/Voucher Selection Cards */}
          {showListingTypeCards ? (
            <div className="flex flex-wrap justify-center gap-8 mb-12">
              {hasProductAccess && (
                <button
                  type="button"
                  onClick={() => {
                    setOpenView(0);
                    setSelectedProduct(true);
                    setSelectedVoucher(false);
                    setPhysicalData(null);
                  }}
                  className={cn(
                    "w-[340px] h-[210px] bg-white rounded-2xl border-2 transition-all flex flex-col items-center justify-center px-8 text-center",
                    selectedProduct
                      ? "border-[#C64091] shadow-md"
                      : "border-gray-200 hover:border-[#C64091] hover:shadow-lg",
                  )}
                >
                  <div className="w-14 h-14 rounded-full bg-[rgba(198,64,145,0.1)] flex items-center justify-center mb-2">
                    <Package className="w-7 h-7 text-[#C64091]" />
                  </div>

                  <h3 className="font-semibold text-lg text-[#374151] mb-2">
                    Product
                  </h3>

                  <p className="text-sm text-[#6b7280] leading-relaxed">
                    If your product is tangible and needs to be physically
                    shipped or delivered, please click here to upload.
                  </p>
                </button>
              )}

              {hasVoucherAccess && (
                <button
                  type="button"
                  onClick={() => {
                    if (effectiveCompanyType === "Entertainment & Events") {
                      void navigate("/eephysical");
                      return;
                    }
                    setOpenView(1);
                    setSelectedVoucher(true);
                    setSelectedProduct(false);
                    setDigitalData(null);
                  }}
                  className={cn(
                    "w-[340px] h-[210px] bg-white rounded-2xl border-2 transition-all flex flex-col items-center justify-center px-8 text-center",
                    selectedVoucher
                      ? "border-[#C64091] shadow-md"
                      : "border-gray-200 hover:border-[#C64091] hover:shadow-lg",
                  )}
                >
                  <div className="w-14 h-14 rounded-full bg-[rgba(198,64,145,0.1)] flex items-center justify-center mb-2">
                    <Gift className="w-7 h-7 text-[#C64091]" />
                  </div>

                  <h3 className="font-semibold text-lg text-[#374151] mb-2">
                    Voucher
                  </h3>

                  <p className="text-sm text-[#6b7280] leading-relaxed">
                    If your products can be redeemed through voucher / codes /
                    gift cards, please click here to upload.
                  </p>
                </button>
              )}
            </div>
          ) : null}

          {/* Physical Product Options */}
          {openView === 0 && selectedProduct && hasProductAccess && (
            <div className="mb-12">
              <div className="relative mb-8">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-gray-200" />
                </div>
                <div className="relative flex justify-center">
                  <span className="bg-white px-4 text-sm font-medium text-[#374151]">
                    Availability of Product SKU / TYPE
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap justify-center gap-8">
                {PHYSICAL_OPTIONS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setPhysicalData(item);
                      setSelectedBulkUpload(item.bulkupload);
                    }}
                    className={cn(
                      "w-[320px] h-[160px] bg-white rounded-2xl border-2 transition-all flex flex-col justify-center px-6 text-center",
                      physicalData?.id === item.id
                        ? "border-[#C64091] shadow-md"
                        : "border-gray-200 hover:border-[#C64091] hover:shadow-lg",
                    )}
                  >
                    <h3 className="font-semibold text-[#374151] mb-2">
                      {item.name}
                    </h3>
                    <p className="text-sm text-[#6b7280]">{item.desc}</p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Voucher Type Options */}
          {showVoucherOptions && (
            <div className="mb-12">
              <div className="relative mb-8">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-gray-200" />
                </div>
                <div className="relative flex justify-center">
                  <span className="bg-white px-4 text-sm font-medium text-[#374151]">
                    Please Select the Type of Voucher You are Offering
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap justify-center gap-8">
                {DIGITAL_OPTIONS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setDigitalData(item)}
                    className={cn(
                      "w-[320px] h-[160px] bg-white rounded-2xl border-2 transition-all flex flex-col justify-center px-6 text-center",
                      digitalData?.id === item.id
                        ? "border-[#C64091] shadow-md"
                        : "border-gray-200 hover:border-[#C64091] hover:shadow-lg",
                    )}
                  >
                    <h3 className="font-semibold text-[#374151] mb-2">
                      {item.name}
                    </h3>
                    <p className="text-sm text-[#6b7280]">{item.desc}</p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex flex-col items-center gap-5 mt-12 pt-8 border-t border-gray-200">
            <Button
              type="button"
              className="bg-[#C64091] hover:bg-[#a53575] text-white font-semibold px-12 py-6 rounded-xl text-base shadow-md"
              onClick={handleList}
            >
              {selectedProduct && !isVoucherOnly
                ? "List Product"
                : selectedVoucher || isVoucherOnly
                  ? "List Voucher"
                  : "Continue"}
            </Button>

            <Button
              type="button"
              variant="ghost"
              className="text-[#C64091] font-medium"
              onClick={() => navigate("/sellerhub")}
            >
              Back to Seller Hub
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
