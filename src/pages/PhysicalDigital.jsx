/**
 * Physical vs Digital (Product vs Voucher) selection - matches bxi-dashboard /physical route.
 * When user clicks "Add Product", they land here to choose Product or Voucher, then proceed.
 */
import React, { useState, useEffect } from "react";
import { useNavigate, Navigate } from "react-router-dom";
import {
  ListingChoiceCard,
  ListingChoiceGroup,
  ListingChoicePage,
} from "../components/ListingChoice";
import {
  MultiSkuArt,
  PhotoArt,
  SingleSkuArt,
  VOUCHER_TYPE_OPTIONS,
  VoucherArt,
} from "../components/ListingChoiceArt";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "../components/ui/tooltip";
import { Info } from "lucide-react";
import { toast } from "sonner";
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
    Art: SingleSkuArt,
    name: "Single SKU- Multiple QTY",
    desc: "One Product , Multiple Qty , Single SKU & Multiple Colours to be uploaded here",
    bulkupload: false,
  },
  {
    id: 2,
    Art: MultiSkuArt,
    name: "Multiple SKU & Bulk QTY",
    desc: "Multiple Products, Multiple Designs, Multiple Sizes and Colours to be uploaded here",
    bulkupload: true,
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
      setDigitalData((current) => current ?? VOUCHER_TYPE_OPTIONS[0]);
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

  const showProductOptions = openView === 0 && selectedProduct && hasProductAccess;
  const showVoucherOptions =
    hasVoucherAccess && (isVoucherOnly || (openView === 1 && selectedVoucher));
  const actionLabel =
    selectedProduct && !isVoucherOnly
      ? "List Product"
      : selectedVoucher || isVoucherOnly
        ? "List Voucher"
        : "Continue";

  const infoTooltip = (
    <TooltipProvider delayDuration={200}>
      <Tooltip open={infoOpen} onOpenChange={setInfoOpen}>
        <TooltipTrigger asChild>
          <button
            type="button"
            onClick={() => setInfoOpen((open) => !open)}
            className="inline-flex shrink-0 rounded-full p-1 text-[#334155] hover:text-[#C64091] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#C64091]"
            aria-label="More about Product vs Voucher"
            aria-expanded={infoOpen}
          >
            <Info className="h-5 w-5" />
          </button>
        </TooltipTrigger>
        <TooltipContent
          side="bottom"
          className="max-w-[min(20rem,calc(100vw-2rem))] whitespace-pre-line rounded-lg border-0 bg-[#0F172A] px-3 py-2.5 text-left text-xs leading-relaxed text-white"
        >
          {genericInfoTooltipText}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );

  return (
    <ListingChoicePage
      testId="physical-digital-page"
      crumb={pageHeaderText}
      title={isVoucherOnly ? "How are you offering this Voucher?" : genericOneLineTitle}
      titleExtra={isVoucherOnly ? null : infoTooltip}
      subtitle={
        isVoucherOnly
          ? voucherSubtitle
          : DeliveryCompanyType.find((item) => item.CompanyType === effectiveCompanyType)?.text
      }
      actionLabel={actionLabel}
      onAction={handleList}
    >
      {/* Product or voucher */}
      {!isVoucherOnly && (
        <ListingChoiceGroup className="mt-6">
          {hasProductAccess && (
            <ListingChoiceCard
              art={<PhotoArt companyType={effectiveCompanyType} />}
              title="Product"
              desc="If your product is tangible and needs to be physically shipped or delivered, please click here to upload."
              selected={selectedProduct}
              onClick={() => {
                setOpenView(0);
                setSelectedProduct(true);
                setSelectedVoucher(false);
                setPhysicalData(null);
              }}
            />
          )}
          {hasVoucherAccess && (
            <ListingChoiceCard
              art={<VoucherArt companyType={effectiveCompanyType} />}
              title="Voucher"
              desc="If your products can be redeemed through voucher / codes / gift cards, please click here to upload."
              selected={selectedVoucher}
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
            />
          )}
        </ListingChoiceGroup>
      )}

      {showProductOptions && (
        <ListingChoiceGroup title="Availability of Product SKU / TYPE">
          {PHYSICAL_OPTIONS.map((item) => (
            <ListingChoiceCard
              key={item.id}
              compact
              art={<item.Art companyType={effectiveCompanyType} />}
              title={item.name}
              desc={item.desc}
              selected={physicalData?.id === item.id}
              onClick={() => {
                setPhysicalData(item);
                setSelectedBulkUpload(item.bulkupload);
              }}
            />
          ))}
        </ListingChoiceGroup>
      )}

      {showVoucherOptions && (
        <ListingChoiceGroup
          title={isVoucherOnly ? undefined : "Please Select the Type of Voucher You are Offering"}
        >
          {VOUCHER_TYPE_OPTIONS.map((item) => (
            <ListingChoiceCard
              key={item.id}
              compact={!isVoucherOnly}
              art={
                isVoucherOnly ? (
                  <VoucherArt
                    companyType={effectiveCompanyType}
                    label={item.id === 1 ? "One-time code" : "Gift card"}
                    {...(item.id === 1 ? {} : { from: "#DDF1FB", to: "#FBE3F0" })}
                  />
                ) : (
                  <item.Art companyType={effectiveCompanyType} />
                )
              }
              title={item.name}
              desc={item.desc}
              selected={digitalData?.id === item.id}
              onClick={() => setDigitalData(item)}
            />
          ))}
        </ListingChoiceGroup>
      )}
    </ListingChoicePage>
  );
}
