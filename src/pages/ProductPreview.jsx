import React, { useEffect, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Coins,
  FileText,
  ImagePlus,
  Package,
  Pencil,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import BXIIcon from "../assets/BXI_COIN.png";
import { FactGrid, FactSection } from "../components/ListingFacts";
import {
  ERROR_BOX,
  FormActionBar,
  FormCard,
  OUTLINE_BUTTON,
  PRIMARY_BUTTON,
} from "../components/ListingFormParts";
import ListingScreens, { getSheetKind } from "../components/ListingScreens";
import RealEstateSummary from "../components/realestate/RealEstateSummary";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "../components/ui/alert-dialog";
import { Button } from "../components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "../components/ui/dialog";
import { Label } from "../components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../components/ui/select";
import { getMediaListingProfile } from "../config/mediaListingProfiles";
import useAuthUser from "../hooks/useAuthUser";
import { cn } from "../lib/utils";
import { keyFeatureApi, productApi } from "../utils/api";
import { getApiErrorMessage } from "../utils/apiError";
import { formatCampaignDurationPreview } from "../utils/digitalAdsCampaignDuration";
import { formatHsnForDisplay } from "../utils/hsnValidation";
import { formatAmount } from "../utils/listingCardPrice";
import { getProductSubCategoryName, isMediaListing } from "../utils/listingProductFields";
import { resolveSellerHubRoute } from "../utils/sellerHubNavigation";
import {
  SUPPORTING_DOC_LABELS,
  checkboxStateToSupportingArray,
  supportingDocsToCheckboxState,
} from "../utils/supportingBuyerDocs";
import {
  VOUCHER_LOCATION_ADDRESS_MODE,
  inferVoucherLocationModesFromProduct,
  normalizeManualStoreLocations,
} from "../utils/voucherLocation";
import { toWebLink } from "../utils/webLink";

function shouldHideMinMaxOrderQtyForMediaPreview(product) {
  if (!isMediaListing(product)) return false;
  const mc = String(product?.mediaCategory || "")
    .toLowerCase()
    .trim();
  if (mc === "print") return true;
  const journey = String(product?.mediaJourney || "")
    .toLowerCase()
    .trim();
  if (journey === "newspaper") return true;
  const sub = String(
    product?.ProductSubCategoryName ?? product?.productSubCategoryName ?? "",
  )
    .toLowerCase()
    .trim();
  if (sub === "static") return true;
  return false;
}

function shouldHideMinMaxOrderTimelineForMediaPreview(product) {
  if (!isMediaListing(product)) return false;
  const mc = String(product?.mediaCategory || "")
    .toLowerCase()
    .trim();
  if (mc === "print" || mc === "hoarding") return true;
  const journey = String(product?.mediaJourney || "")
    .toLowerCase()
    .trim();
  if (journey === "newspaper" || journey === "hoarding") return true;
  if (product?.Hoarding_list_id) return true;
  const sub = String(product?.ProductSubCategoryName || "").toLowerCase();
  if (sub.includes("hoarding")) return true;
  return false;
}

/** Statuses with their own label. Every other status is a listing step, so still a draft. */
const STATUS = {
  approved: { label: "Approved", className: "bg-[#DCFCE7] text-[#15803D]" },
  pendingapproval: { label: "Admin Review", className: "bg-[#FEF3C7] text-[#92400E]" },
  rejected: { label: "Rejected", className: "bg-[#FEE2E2] text-[#B91C1C]" },
  delist: { label: "Delisted", className: "bg-[#FEE2E2] text-[#B91C1C]" },
  expiry: { label: "Expired", className: "bg-[#FEE2E2] text-[#B91C1C]" },
};
const DRAFT_STATUS = { label: "In Draft", className: "bg-[#FCE7F3] text-[#A03375]" };

const isFilled = (value) => value != null && String(value).trim() !== "";

const firstFilled = (...values) => values.find(isFilled) ?? null;

/** Older listings can hold prices as text with commas. */
const toAmount = (value) => {
  const amount = Number(String(value ?? "").replace(/,/g, ""));
  return Number.isFinite(amount) ? amount : 0;
};

const toList = (value) => {
  const list = Array.isArray(value) ? value : [value];
  return list.filter(isFilled).map((item) => String(item).trim());
};

const formatDate = (value) =>
  new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

/** "Day" -> "Per Day". Airport listings store a number of days instead. */
const formatPer = (value) => {
  if (!isFilled(value)) return null;
  const text = String(value).trim();
  if (/^\d+$/.test(text)) return `${text} Days`;
  // "Annoucment" is how the unit is saved.
  return `Per ${text === "Annoucment" ? "Announcement" : text}`;
};

function getVariantSizesDisplay(v) {
  if (!v) return "";
  if (v.ShoeSize != null && v.ShoeSize !== "") {
    return `${v.ShoeSize} ${v.MeasurementUnit || ""}`.trim();
  }
  if (v.NutritionInfo != null && v.NutritionInfo !== "")
    return String(v.NutritionInfo);
  const lenDim = v?.Length ?? v?.length;
  if (lenDim != null && lenDim !== "" && v?.MeasurementUnit) {
    return `${lenDim} ${v.MeasurementUnit}`;
  }
  return "";
}

function formatMinMaxOrderQtySummary(minVal, maxVal) {
  const hasMin = minVal != null && String(minVal).trim() !== "";
  const hasMax = maxVal != null && String(maxVal).trim() !== "";
  if (!hasMin && !hasMax) return null;
  const minPart = hasMin ? String(minVal).trim() : "—";
  const maxPart = hasMax ? String(maxVal).trim() : "—";
  return `${minPart} - ${maxPart}`;
}

function getVoucherOfflineAddress(product) {
  const empty = {
    address: "",
    area: "",
    landmark: "",
    city: "",
    state: "",
    pincode: "",
  };
  if (!product) return empty;

  if (product.OfflineAddress) {
    try {
      const parsed =
        typeof product.OfflineAddress === "string"
          ? JSON.parse(product.OfflineAddress)
          : product.OfflineAddress;
      return {
        address: parsed?.address ?? "",
        area: parsed?.area ?? "",
        landmark: parsed?.landmark ?? "",
        city: parsed?.city ?? "",
        state: parsed?.state ?? "",
        pincode: parsed?.pincode ?? parsed?.Pincode ?? product.Pincode ?? "",
      };
    } catch {
      return empty;
    }
  }

  return {
    address: product.Address ?? "",
    area: product.Area ?? "",
    landmark: product.Landmark ?? "",
    city: product.City ?? "",
    state: product.State ?? "",
    pincode: product.Pincode ?? "",
  };
}

function getStoreListUrl(product) {
  const list = product?.HotelsListUrls;
  if (!Array.isArray(list) || list.length === 0) return "";
  const first = list[0];
  if (typeof first === "string") return first;
  return first?.url || "";
}

function normalizeStoreLocationRow(row = {}) {
  const read = (keys = []) => {
    for (const key of keys) {
      const value = row?.[key];
      if (value != null && String(value).trim() !== "")
        return String(value).trim();
    }
    return "";
  };
  return {
    address: read(["address", "Address", "ADDRESS"]),
    area: read(["area", "Area", "AREA"]),
    landmark: read(["landmark", "Landmark", "LANDMARK"]),
    city: read(["city", "City", "CITY"]),
    state: read(["state", "State", "STATE"]),
    pincode: read(["pincode", "Pincode", "PINCODE"]),
  };
}

function hasStoreLocationContent(location = {}) {
  const loc = normalizeStoreLocationRow(location);
  return [
    loc.pincode,
    loc.address,
    loc.area,
    loc.landmark,
    loc.city,
    loc.state,
  ].some((v) => String(v || "").trim() !== "");
}

function parseStoreLocations(XLSX, workbook) {
  const sheet = workbook?.Sheets?.[workbook.SheetNames?.[0]];
  if (!sheet) return [];
  return XLSX.utils
    .sheet_to_json(sheet, { defval: "" })
    .map(normalizeStoreLocationRow)
    .filter(hasStoreLocationContent);
}

/** The product with the media details as its first variant, which is where media prices live. */
function getMediaDetails(product) {
  const saved = product.mediaVariation || {};
  const media = { ...saved, ...saved.mediaVariation };
  const variant = product.ProductsVariantions?.[0] || {};
  const details = { ...variant };
  Object.entries(media).forEach(([key, value]) => {
    if (isFilled(value)) details[key] = value;
  });
  return details;
}

function getMediaRows(product, media, sheetKind) {
  const profile = getMediaListingProfile(product);
  const isDigitalAds = String(product.mediaJourney || "").toLowerCase() === "digital-ads";
  const hideOrderTimeline =
    shouldHideMinMaxOrderTimelineForMediaPreview(product) ||
    profile.hideMinMaxOrderQtyTimelineInPreview === true;
  const orderTimeline = formatMinMaxOrderQtySummary(
    media.minOrderQuantitytimeline,
    media.maxOrderQuantitytimeline,
  );
  const timeslot = formatMinMaxOrderQtySummary(
    firstFilled(media.minTimeslotSeconds, product.minOrderTimeslot),
    firstFilled(media.maxTimeslotSeconds, product.maxOrderTimeslot),
  );
  // Cinemas are booked by the week and digital screens by the day.
  const sheetTimelineUnit = { multiplex: "Week", dooh: "Days" }[sheetKind];

  const orderRows = [
    ["Order unit", formatPer(media.unit)],
    ["Timeline", formatPer(firstFilled(media.Timeline, media.timeline))],
    [
      "Min - Max Order Qty",
      shouldHideMinMaxOrderQtyForMediaPreview(product)
        ? null
        : formatMinMaxOrderQtySummary(
            firstFilled(media.minOrderQuantityunit, media.MinOrderQuantity),
            firstFilled(media.maxOrderQuantityunit, media.MaxOrderQuantity),
          ),
    ],
    hideOrderTimeline
      ? ["", null]
      : sheetTimelineUnit
        ? ["Min - Max order (timeline)", orderTimeline && `${orderTimeline} / ${sheetTimelineUnit}`]
        : isDigitalAds
        ? ["Campaign duration", formatCampaignDurationPreview(product, media, media)]
        : [
            "Min - Max order (timeline)",
            orderTimeline && isFilled(media.Timeline)
              ? `${orderTimeline} / ${/^\d+$/.test(media.Timeline) ? "Days" : media.Timeline}`
              : orderTimeline,
          ],
    ["GST", isFilled(media.GST) ? `${media.GST}%` : null],
    ["HSN", isFilled(media.HSN) ? formatHsnForDisplay(media.HSN) : null],
  ];

  const mediaName = firstFilled(product.medianame, product.mediaName, product.multiplexScreenName);
  const detailRows = [
    ["Media name", mediaName !== product.ProductName ? mediaName : null],
    [
      "Offering this media at",
      firstFilled(
        media.offerningbrandat,
        media.offeringbrandat,
        product.offeringbrandat,
        product.offerningbrandat,
      ),
    ],
    ["Ad position", product.adPosition],
    ["Edition", media.edition],
    ["Language", media.language],
    ["Type", media.Type],
    ["Release details", media.releasedetails],
    [
      "Available insertions",
      profile.hideAvailableInsertionsInTechPreview === true ? null : media.availableInsertions,
    ],
    [
      profile.dimensionLabel === "AD Duration" ? "AD Duration" : "Dimension (creative)",
      firstFilled(media.dimensionSize, product.dimensionSize),
    ],
    ["Ad type", firstFilled(media.adType, product.adType)],
    sheetKind === "multiplex"
      ? ["Location", firstFilled(product.Location, product.location, media.location)]
      : ["Placement / ad type", media.location],
    ["Repetition", firstFilled(media.repetition, product.repetition)],
    ["Seating capacity", media.seatingCapacity],
    ["Estimated fleets", product.estimatedFleets],
    ["Min - Max timeslot (seconds)", timeslot],
    [
      "Loop time (seconds)",
      profile.loopTimeField || sheetKind === "dooh"
        ? firstFilled(product.loopTimeSeconds, media.loopTimeSeconds, product.loopTimeMinutes)
        : null,
    ],
    ["Dimensions of Ad / Content Needed", product.Dimensions],
  ];
  return { orderRows, detailRows };
}

const Chips = ({ items }) => (
  <ul className="flex flex-wrap gap-2">
    {items.map((item, index) => (
      <li
        key={`${item}-${index}`}
        className="max-w-full break-words rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-[13px] font-medium text-[#0F172A]"
      >
        {item}
      </li>
    ))}
  </ul>
);

/** One bullet for each line the seller typed. */
const Points = ({ text }) => (
  <ul className="grid list-disc gap-2 pl-5 text-sm leading-6 text-[#334155] marker:text-[#C64091]">
    {(Array.isArray(text) ? text : String(text).split(/\r?\n/)).filter(isFilled).map((point, index) => (
      <li key={index} className="break-words">
        {String(point).trim()}
      </li>
    ))}
  </ul>
);

const EmptyNote = ({ children }) => <p className="text-sm text-[#334155]">{children}</p>;

/** A link typed by the seller. Shown as plain text when it is not a web address. */
const SellerLink = ({ value }) => {
  const href = toWebLink(value);
  return href ? (
    <ExternalLink href={href}>{value}</ExternalLink>
  ) : (
    <p className="break-all text-sm text-[#334155]">{value}</p>
  );
};

const ExternalLink = ({ href, children }) => (
  <a
    href={href}
    target="_blank"
    rel="noreferrer"
    className="break-all text-sm font-semibold text-[#C64091] hover:text-[#A03375] hover:underline"
  >
    {children}
  </a>
);

const locationRows = (location) => [
  ["Region", location.region],
  ["Pincode", location.pincode],
  ["State", location.state],
  ["City", location.city],
  ["Area", location.area],
  ["Landmark", location.landmark],
  ["Address", location.address],
];

const StoreLocation = ({ title, location }) => (
  <div className="grid gap-3 rounded-xl border border-[#E2E8F0] p-4">
    {title && <p className="text-sm font-semibold text-[#0F172A]">{title}</p>}
    <FactGrid rows={locationRows(normalizeStoreLocationRow(location))} />
  </div>
);

const FeatureItem = ({ name, description }) => {
  const [isIconBroken, setIsIconBroken] = useState(false);
  const { data: iconUrl } = useQuery({
    queryKey: ["key-feature-icon", name],
    queryFn: async () => {
      const response = await keyFeatureApi.getByName(name);
      const feature = response?.data ?? response;
      return feature?.URL ?? feature?.url ?? null;
    },
    enabled: Boolean(name),
    staleTime: Infinity,
    retry: false,
  });
  return (
    <li className="flex items-start gap-3 rounded-xl border border-[#E2E8F0] p-3">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-[#FCE7F3] text-[#C64091]">
        {iconUrl && !isIconBroken ? (
          <img
            src={iconUrl}
            alt=""
            className="h-7 w-7 object-contain"
            onError={() => setIsIconBroken(true)}
          />
        ) : (
          <Sparkles className="h-5 w-5" aria-hidden />
        )}
      </span>
      <div className="min-w-0">
        <p className="break-words text-sm font-semibold text-[#0F172A]">{name}</p>
        {description && (
          <p className="mt-0.5 break-words text-[13px] leading-5 text-[#334155]">{description}</p>
        )}
      </div>
    </li>
  );
};

const Gallery = ({ images, name }) => {
  const [index, setIndex] = useState(0);
  if (images.length === 0) {
    return (
      <div className="grid aspect-[4/3] place-content-center justify-items-center gap-2 rounded-2xl border border-dashed border-[#E2E8F0] bg-white text-sm font-medium text-[#334155]">
        <Package className="h-8 w-8 text-[#C64091]" aria-hidden />
        No Image Uploaded
      </div>
    );
  }
  const show = (next) => setIndex((next + images.length) % images.length);
  const arrow =
    "absolute top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full border border-[#E2E8F0] bg-white text-[#0F172A] hover:border-[#C64091] hover:text-[#C64091]";
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-3">
      <div className="relative aspect-[4/3] overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white">
        <img
          src={images[index]}
          alt={`${name || "Listing"}, photo ${index + 1} of ${images.length}`}
          className="h-full w-full object-contain"
        />
        {images.length > 1 && (
          <>
            <button
              type="button"
              aria-label="Previous photo"
              onClick={() => show(index - 1)}
              className={cn(arrow, "left-3")}
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              aria-label="Next photo"
              onClick={() => show(index + 1)}
              className={cn(arrow, "right-3")}
            >
              <ChevronRight className="h-5 w-5" />
            </button>
            <span className="absolute bottom-3 right-3 rounded-md border border-[#E2E8F0] bg-white px-2 text-xs font-semibold leading-6 text-[#0F172A]">
              {index + 1} / {images.length}
            </span>
          </>
        )}
      </div>
      {images.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {images.map((url, position) => (
            <button
              key={`${url}-${position}`}
              type="button"
              aria-label={`Show photo ${position + 1}`}
              aria-pressed={position === index}
              onClick={() => setIndex(position)}
              className={cn(
                "h-16 w-20 shrink-0 overflow-hidden rounded-lg border bg-white",
                position === index ? "border-[#C64091]" : "border-[#E2E8F0] hover:border-[#C64091]",
              )}
            >
              <img src={url} alt="" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

/** Media prices are before GST. Product and voucher prices already include it. */
const PriceBlock = ({ details, isMedia, isFrom }) => {
  const mrp = toAmount(details?.PricePerUnit);
  const price = toAmount(details?.DiscountedPrice) || mrp;
  const gst = toAmount(details?.GST);
  if (!price) return <EmptyNote>Price not added yet</EmptyNote>;
  const beforeGst = isMedia ? price : price / (1 + gst / 100);
  const gstAmount = formatAmount(isMedia ? (price * gst) / 100 : price - beforeGst);
  const discount = mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0;
  return (
    <div className="grid gap-1.5">
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="inline-flex items-center gap-2 text-[28px] font-bold leading-none tracking-[-0.02em] text-[#0F172A] sm:text-[32px]">
          <img src={BXIIcon} alt="Trade credits" className="h-6 w-6" />
          {formatAmount(price)}
          {isFrom && <span className="text-sm font-medium tracking-normal">onwards</span>}
        </span>
        {discount > 0 && (
          <>
            <span className="text-sm text-[#334155]">
              MRP: <s>{formatAmount(mrp)}</s>
            </span>
            <span className="rounded-md bg-[#DCFCE7] px-2 text-[13px] font-semibold leading-6 text-[#15803D]">
              {discount}% off
            </span>
          </>
        )}
      </p>
      {gst > 0 && (
        <p className="text-sm font-medium text-[#0F172A]">
          {isMedia ? (
            <>
              + ₹{gstAmount} GST @ {gst}%
            </>
          ) : (
            <span className="inline-flex flex-wrap items-center gap-1">
              <img src={BXIIcon} alt="Trade credits" className="h-4 w-4" />
              {formatAmount(beforeGst)} + ₹{gstAmount} GST
            </span>
          )}
        </p>
      )}
      <p className="text-[13px] text-[#334155]">
        {isMedia
          ? "Media Listing prices are exclusive of GST."
          : "All prices are inclusive of Taxes"}
      </p>
    </div>
  );
};

const CostList = ({ costs }) => (
  <ul className="grid grid-cols-[minmax(0,1fr)] gap-3">
    {costs.map((cost, index) => (
      <li
        key={cost._id ?? cost.id ?? index}
        className="grid gap-3 rounded-xl border border-[#E2E8F0] p-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="min-w-0 break-words text-[15px] font-semibold text-[#0F172A]">
            {firstFilled(cost.ReasonOfCost) ?? "Additional Cost"}
          </p>
          {isFilled(cost.CostPrice) && (
            <p className="inline-flex items-center gap-1 text-lg font-bold text-[#0F172A]">
              {cost.currencyType === "BXITokens" ? (
                <img src={BXIIcon} alt="Trade credits" className="h-4 w-4" />
              ) : (
                "₹"
              )}
              {formatAmount(toAmount(cost.CostPrice))}
            </p>
          )}
        </div>
        <FactGrid
          rows={[
            ["Applicable on", cost.AdCostApplicableOn === "All" ? "One Time Cost" : String(cost.AdCostApplicableOn ?? "").replace(/^Per(?=[A-Z])/, "Per ")],
            ["HSN", isFilled(cost.AdCostHSN) ? formatHsnForDisplay(cost.AdCostHSN) : null],
            ["GST", isFilled(cost.AdCostGST) ? `${cost.AdCostGST}%` : null],
          ]}
        />
      </li>
    ))}
  </ul>
);

const VoucherDetails = ({ product, storeLocations }) => {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const storeListUrl = getStoreListUrl(product);
  const singleAddress = getVoucherOfflineAddress(product);
  const locations = storeLocations.filter(hasStoreLocationContent);
  const hasManyLocations =
    inferVoucherLocationModesFromProduct(product).voucherLocationAddressMode ===
      VOUCHER_LOCATION_ADDRESS_MODE.MULTIPLE || locations.length > 1;
  const showSingle = hasStoreLocationContent(singleAddress) && !hasManyLocations;
  const showMany =
    hasManyLocations || (locations.length > 0 && !showSingle) || Boolean(storeListUrl);
  const redemptionUrl = product.Link || product.redemptionURL;
  // Hotel vouchers keep their tags in Tags, the others in ProductTags.
  const tags = [...new Set([...toList(product.ProductTags), ...toList(product.Tags)])];
  const pointSections = [
    ["Inclusions", product.Inclusions || product.inclusions],
    ["Exclusions", product.Exclusions || product.exclusions],
    ["Terms and Conditions", product.TermConditions || product.termsAndConditions],
    ["Redemption Steps", product.RedemptionSteps || product.redemptionSteps],
  ].filter(([, text]) => toList(text).length > 0);
  const hasValidity =
    product.ListThisProductForAmount && isFilled(product.ListThisProductForUnitOfTime);

  if (
    !pointSections.length && !product.redemptionType && !redemptionUrl &&
    !showSingle && !showMany && !tags.length && !hasValidity
  ) {
    return <EmptyNote>No technical information available.</EmptyNote>;
  }
  return (
    <>
      <FactGrid
        rows={[
          ["Redemption Type", product.redemptionType],
          [
            "Validity",
            hasValidity
              ? `${product.ListThisProductForAmount} ${product.ListThisProductForUnitOfTime}`
              : null,
          ],
        ]}
      />
      {pointSections.map(([title, text]) => (
        <FactSection key={title} title={title}>
          <Points text={text} />
        </FactSection>
      ))}
      {redemptionUrl && (
        <FactSection title="Redemption URL">
          <SellerLink value={redemptionUrl} />
        </FactSection>
      )}
      {(showSingle || showMany) && (
        <FactSection title={showSingle ? "Store address" : "Applicable locations"}>
          {showSingle && <StoreLocation location={singleAddress} />}
          {showMany && locations.slice(0, 2).map((location, index) => (
            <StoreLocation key={index} title={`Location ${index + 1}`} location={location} />
          ))}
          {showMany && locations.length > 2 && (
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsDialogOpen(true)}
              className={cn(OUTLINE_BUTTON, "justify-self-start px-4")}
            >
              View all {locations.length} locations
            </Button>
          )}
          {showMany && locations.length === 0 && (
            storeListUrl
              ? <ExternalLink href={storeListUrl}>Download uploaded store list</ExternalLink>
              : <EmptyNote>No store locations available.</EmptyNote>
          )}
        </FactSection>
      )}
      {tags.length > 0 && (
        <FactSection title="Tags">
          <Chips items={tags} />
        </FactSection>
      )}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-h-[85vh] w-[calc(100%-32px)] max-w-2xl grid-cols-[minmax(0,1fr)] overflow-y-auto rounded-2xl bg-white">
          <DialogTitle>Store locations ({locations.length})</DialogTitle>
          <DialogDescription className="sr-only">Every store that accepts this voucher</DialogDescription>
          {locations.map((location, index) => (
            <StoreLocation key={index} title={`Location ${index + 1}`} location={location} />
          ))}
        </DialogContent>
      </Dialog>
    </>
  );
};

const MediaDetails = ({ product, rows }) => {
  const docs = checkboxStateToSupportingArray(
    supportingDocsToCheckboxState(product.WhatSupportingYouWouldGiveToBuyer),
  );
  const tags = [product.tags, product.Tags, product.ProductTechInfo?.tags].map(toList).find((l) => l.length) ?? [];
  const uploadLink = String(product.UploadLink ?? "").trim();
  const remarks = toList(product.OtherInformationBuyerMustKnowOrRemarks);
  const hasRows = rows.some(([, value]) => isFilled(value));
  if (!hasRows && !docs.length && !tags.length && !remarks.length && !uploadLink) {
    return <EmptyNote>No technical information available.</EmptyNote>;
  }
  return (
    <>
      <FactGrid rows={rows} />
      {docs.length > 0 && (
        <FactSection title="Supporting documents for the Buyer">
          <Chips items={docs.map((key) => SUPPORTING_DOC_LABELS[key] || key)} />
        </FactSection>
      )}
      {uploadLink && (
        <FactSection title="Content Upload Link">
          <SellerLink value={uploadLink} />
        </FactSection>
      )}
      {remarks.length > 0 && (
        <FactSection title="Other Information Buyer Must Know/ Remarks">
          <Points text={remarks} />
        </FactSection>
      )}
      {tags.length > 0 && (
        <FactSection title="Tags">
          <Chips items={tags} />
        </FactSection>
      )}
    </>
  );
};

const ProductDetails = ({ product }) => {
  const tech = product.ProductTechInfo || {};
  const tags = toList(tech.Tags);
  const weight = (value, unit) =>
    isFilled(value) ? `${value} ${unit || product.UnitOfWeight || "Kg"}` : null;
  const rows = [
    ["Warranty", tech.Warranty],
    ["Guarantee Period", tech.Guarantee],
    ["Redemption Type", product.redemptionType],
    ["Height", tech.Height],
    ["Width", tech.Width],
    ["Length", tech.Length],
    [
      "Weight before packaging",
      weight(tech.WeightBeforePackingPerUnit, product.WeightBeforePackingPerUnitMeasurUnit),
    ],
    [
      "Weight after packaging",
      weight(tech.WeightAfterPackingPerUnit, product.WeightAfterPackingPerUnitMeasurUnit),
    ],
  ];
  const property =
    product.ProductType === "Real Estate" && typeof product.RealEstateDetails === "object"
      ? product.RealEstateDetails
      : null;
  const notes = [
    ["Instructions to Use Product", tech.InstructionsToUseProduct],
    ["Packaging and Delivery Instructions", tech.PackagingAndDeliveryInstructionsIfAny],
  ].filter(([, text]) => isFilled(text));
  if (!property && !notes.length && !tags.length && !rows.some(([, value]) => isFilled(value))) {
    return <EmptyNote>No technical information available.</EmptyNote>;
  }
  return (
    <>
      <RealEstateSummary
        details={property}
        subcategoryName={getProductSubCategoryName(product)}
        location={product.LocationDetails}
      />
      <FactGrid rows={rows} />
      {notes.map(([title, text]) => (
        <FactSection key={title} title={title}>
          <p className="whitespace-pre-line break-words text-sm leading-6 text-[#334155]">{text}</p>
        </FactSection>
      ))}
      {tags.length > 0 && (
        <FactSection title="Tags">
          <Chips items={tags} />
        </FactSection>
      )}
    </>
  );
};

const PageShell = ({ children }) => (
  <div className="product-step-layout min-h-[calc(100vh-65px)]" data-testid="product-preview-page">
    <div className="form-container">{children}</div>
  </div>
);

export default function ProductPreview() {
  const navigate = useNavigate();
  const location = useLocation();
  const { id } = useParams();
  const { isAdmin } = useAuthUser();
  const [product, setProduct] = useState(null);
  const [error, setError] = useState(null);
  const [selectedVariant, setSelectedVariant] = useState(null);
  const [isSizeChartOpen, setIsSizeChartOpen] = useState(false);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [multipleStoreLocations, setMultipleStoreLocations] = useState([]);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setProduct(null);
    setError(null);
    productApi
      .getProductById(id)
      .then((res) => {
        if (cancelled) return;
        const raw = res?.data ?? res;
        const data = raw?.body ?? raw?.data ?? raw;
        if (!data?._id) {
          setError("Product not found");
          return;
        }
        const firstVariant = data.ProductsVariantions?.[0];
        setProduct(data);
        setSelectedVariant(firstVariant?._id ?? firstVariant?.id ?? null);
      })
      .catch((err) => {
        if (!cancelled) setError(err?.message || "Failed to load product");
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  useEffect(() => {
    let cancelled = false;

    const hydrateStoreLocations = async () => {
      if (!product) {
        setMultipleStoreLocations([]);
        return;
      }

      // Saved list wins when it has rows; an empty saved list falls back to the
      // uploaded Excel file (older saves dropped partially-filled Excel rows).
      if (Array.isArray(product?.OfflineAddressList) && product.OfflineAddressList.length) {
        setMultipleStoreLocations(normalizeManualStoreLocations(product.OfflineAddressList));
        return;
      }
      if (typeof product?.OfflineAddressList === "string") {
        try {
          const parsed = JSON.parse(product.OfflineAddressList);
          if (Array.isArray(parsed) && parsed.length) {
            setMultipleStoreLocations(normalizeManualStoreLocations(parsed));
            return;
          }
        } catch {
          // noop, fallback to file parse.
        }
      }

      const fileUrl = getStoreListUrl(product);
      const savedMode = String(product?.voucherLocationAddressMode || '').trim().toLowerCase();
      if (!fileUrl || savedMode === VOUCHER_LOCATION_ADDRESS_MODE.SINGLE) {
        setMultipleStoreLocations([]);
        return;
      }

      try {
        const response = await window.fetch(fileUrl);
        const blob = await response.blob();
        const arrayBuffer = await blob.arrayBuffer();
        // Only a few vouchers need the spreadsheet reader, so load it here.
        const XLSX = await import("xlsx");
        const workbook = XLSX.read(arrayBuffer, { type: "array" });
        const parsedLocations = parseStoreLocations(XLSX, workbook);
        if (!cancelled) setMultipleStoreLocations(parsedLocations);
      } catch {
        if (!cancelled) setMultipleStoreLocations([]);
      }
    };

    void hydrateStoreLocations();

    return () => {
      cancelled = true;
    };
  }, [product]);

  /** A preview opened from a link has no earlier page to go back to. */
  const handleBack = () => {
    if (location.key === "default") void navigate("/sellerhub");
    else void navigate(-1);
  };

  if (error) {
    return (
      <PageShell>
        <div className="mx-auto grid max-w-md justify-items-center gap-4 py-16">
          <p className={cn(ERROR_BOX, "w-full text-center")}>{error}</p>
          <Button
            type="button"
            variant="outline"
            onClick={() => navigate("/sellerhub")}
            className={cn(OUTLINE_BUTTON, "px-5")}
          >
            Go to Seller Hub
          </Button>
        </div>
      </PageShell>
    );
  }

  if (!product) {
    return (
      <PageShell>
        <p role="status" className="sr-only">Loading...</p>
        <div className="grid gap-6 lg:grid-cols-2" aria-hidden>
          <div className="aspect-[4/3] animate-pulse rounded-2xl border border-[#E2E8F0] bg-white" />
          <div className="min-h-[280px] animate-pulse rounded-2xl border border-[#E2E8F0] bg-white" />
        </div>
      </PageShell>
    );
  }

  const variants = Array.isArray(product.ProductsVariantions) ? product.ProductsVariantions : [];
  const isVoucher = product.ListingType === "Voucher";
  const isMedia = isMediaListing(product);
  const sheetKind = isMedia ? getSheetKind(product) : null;
  // Screen and hoarding listings add these two on their third step.
  const extrasStep = sheetKind ? "technicalinformation" : "productinformation";
  const media = isMedia ? getMediaDetails(product) : null;
  const chosenVariant = variants.find((v) => (v._id ?? v.id) === selectedVariant) || variants[0];
  const details = isMedia && variants.length < 2 ? media : chosenVariant;
  const { orderRows, detailRows } = isMedia ? getMediaRows(product, details, sheetKind) : {};
  const summaryRows = orderRows ?? [
    ["Sizes", getVariantSizesDisplay(details)],
    ["Min - Max QTY", formatMinMaxOrderQtySummary(details?.MinOrderQuantity, details?.MaxOrderQuantity)],
    ["GST", isFilled(details?.GST) ? `${details.GST}%` : null],
    ["HSN", isFilled(details?.HSN) ? formatHsnForDisplay(details.HSN) : null],
    ["Product ID", details?.ProductIdType],
  ];
  const colors = isVoucher || isMedia ? [] : [...new Set(variants.flatMap((v) => toList(v?.ProductColor)))];
  const savedImages = isVoucher ? product.VoucherImages : product.ProductImages;
  const images = (Array.isArray(savedImages) ? savedImages : []).map((image) => image?.url).filter(Boolean);
  const sizeChartUrl = isVoucher || isMedia ? null : product.SizeChart?.[0]?.url;

  const statusKey = String(product.ProductUploadStatus || "").toLowerCase();
  const status = STATUS[statusKey] || DRAFT_STATUS;
  const canEdit = status === DRAFT_STATUS || statusKey === "rejected";
  const canSend = statusKey !== "approved" && statusKey !== "pendingapproval";
  const uploadLabel = isMedia ? "Upload Media" : isVoucher ? "Upload Voucher" : "Upload Product";

  const editStep = (step) =>
    navigate(resolveSellerHubRoute({ product, companyType: "", action: "edit", reviewReasonNavigation: step }));
  const editButton = (step, what) =>
    canEdit && (
      <button
        type="button"
        aria-label={`Edit ${what}`}
        onClick={() => editStep(step)}
        className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 text-[13px] font-semibold text-[#0F172A] hover:border-[#C64091] hover:text-[#C64091]"
      >
        <Pencil className="h-3.5 w-3.5" aria-hidden /> Edit
      </button>
    );

  // A screen or hoarding listing sent by an admin goes live without a second approval.
  const goesLiveNow = isAdmin && Boolean(sheetKind);

  const sendForApproval = () => {
    if (uploading) return;
    setUploading(true);
    productApi
      .productMutation({ id, ProductUploadStatus: goesLiveNow ? "Approved" : "pendingapproval" })
      .then((res) => {
        const saved = res?.data?.body ?? res?.data ?? res;
        const isLive = Boolean(sheetKind) && saved?.ProductUploadStatus === "Approved";
        toast.success(isLive ? "Your listing is now live." : "Once uploaded, changes are subject to approval and edits can be made later.");
        // The button stays off until the page changes, so it cannot be sent twice.
        setTimeout(() => navigate("/sellerhub"), 2000);
      })
      .catch((err) => {
        setUploading(false);
        toast.error(
          getApiErrorMessage(err, isVoucher ? "Failed to upload voucher" : "Failed to upload products"),
        );
      });
  };

  const area = [product.LocationDetails, product.locationDetails, product.GeographicalData].find(
    (place) => place && locationRows(place).some(([, value]) => isFilled(value)),
  );
  const subtitle = firstFilled(product.ProductSubtittle, product.ProductSubtitle, product.productSubtitle);
  const description = firstFilled(product.ProductDescription, product.productDescription);
  const madeOn = product.ManufacturingDate || product.ManufacturingData;
  const sampleVariant = variants.find((v) => toAmount(v?.SampleQty) > 0);
  const descriptionRows = [
    ["Offering Type", variants[0]?.OfferingType],
    ["Model Name", product.ModelName],
    ...(isMedia
      ? []
      : [
          ["Sample Available", sampleVariant ? "Yes" : "No"],
          ["Sample Quantity", sampleVariant?.SampleQty],
          [
            "Sample Price",
            toAmount(sampleVariant?.SamplePrice) > 0 ? formatAmount(toAmount(sampleVariant.SamplePrice)) : null,
          ],
          ["This product is listed for", isFilled(product.listperiod) ? `${product.listperiod} Days` : null],
        ]),
    ["Manufacturing Date", madeOn ? formatDate(madeOn) : null],
    [
      "Expiry Date",
      product.ExpiryDate ? formatDate(product.ExpiryDate) : madeOn ? "Not Given" : null,
    ],
  ];
  const costs = (Array.isArray(product.OtherCost) ? product.OtherCost : []).filter(Boolean);
  const features =
    product.ProductType === "Real Estate"
      ? toList(product.RealEstateDetails?.amenities).map((name) => ({ name }))
      : (Array.isArray(product.ProductFeatures) ? product.ProductFeatures : [])
          .map((feature) => ({
            name: feature?.FeatureName || feature?.name,
            description: feature?.FeatureDesc || feature?.FeatureDescription || feature?.description,
          }))
          .filter((feature) => isFilled(feature.name));
  const categoryLine = [...new Set([product.ProductCategoryName, getProductSubCategoryName(product)])]
    .filter(Boolean)
    .join(" / ");

  return (
    <PageShell>
      <div className="mb-5 flex items-center gap-3">
        <button
          type="button"
          aria-label="Go back"
          onClick={handleBack}
          className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-[#E2E8F0] bg-white text-[#0F172A] hover:border-[#C64091] hover:text-[#C64091]"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div className="min-w-0">
          <h1 className="font-[Inter] text-xl font-bold tracking-[-0.01em] text-[#0F172A] sm:text-2xl">
            Preview Page
          </h1>
          {canEdit && (
            <p className="text-sm text-[#334155]">Check every detail, then send your listing for approval.</p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-2 lg:gap-6">
          <div className="relative">
            <Gallery key={id} images={images} name={product.ProductName} />
            {canEdit && (
              <Button
                type="button"
                variant="outline"
                onClick={() => editStep("golive")}
                className={cn(OUTLINE_BUTTON, "absolute right-3 top-3 h-9 px-3 text-[13px]")}
              >
                <ImagePlus className="mr-2 h-4 w-4" />
                {images.length > 0 ? "Change photos" : "Add photos"}
              </Button>
            )}
          </div>

          <section className="grid grid-cols-[minmax(0,1fr)] gap-5 rounded-2xl border border-[#E2E8F0] bg-white p-4 sm:p-6">
            <div>
              <div className="flex items-start justify-between gap-3">
                <span className={cn("rounded-md px-2 text-xs font-semibold leading-6", status.className)}>
                  {status.label}
                </span>
                {editButton("generalinformation", "General Information")}
              </div>
              {categoryLine && (
                <p className="mt-2 break-words text-[13px] font-semibold text-[#C64091]">{categoryLine}</p>
              )}
              <h2
                data-testid="product-name"
                className="mt-1 break-words font-[Inter] text-[22px] font-bold leading-tight tracking-[-0.02em] text-[#0F172A] sm:text-[26px]"
              >
                {product.ProductName}
              </h2>
              {subtitle && <p className="mt-1.5 break-words text-sm leading-6 text-[#334155]">{subtitle}</p>}
            </div>

            {variants.length > 1 && (
              <div className="grid grid-cols-[minmax(0,1fr)] gap-2">
                <Label htmlFor="variant">Select Variant</Label>
                <Select value={selectedVariant ?? undefined} onValueChange={setSelectedVariant}>
                  <SelectTrigger id="variant" className="h-11 rounded-lg border-[#E2E8F0] bg-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {variants.map((v, index) => (
                      <SelectItem key={v._id ?? v.id ?? index} value={v._id ?? v.id ?? String(index)}>
                        {firstFilled(v.VariantName, v.Flavor, v.ProductIdType, v.ProductSize, v.NutritionInfo) ??
                          `Variant ${index + 1}`}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="border-t border-[#E2E8F0] pt-5">
              <PriceBlock details={details} isMedia={isMedia} isFrom={Boolean(sheetKind)} />
            </div>

            {colors.length > 0 && (
              <div>
                <p className="text-[13px] text-[#334155]">Available Color</p>
                <ul className="mt-2 flex flex-wrap gap-2">
                  {colors.map((color) => (
                    <li
                      key={color}
                      title={color}
                      className={cn(
                        "h-9 w-9 rounded-lg border-2 bg-clip-content p-0.5",
                        String(details?.ProductColor || "").trim() === color
                          ? "border-[#C64091]"
                          : "border-[#E2E8F0]",
                      )}
                      style={{ backgroundColor: color }}
                    >
                      <span className="sr-only">{color}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {summaryRows.some(([, value]) => isFilled(value)) && (
              <div className="border-t border-[#E2E8F0] pt-5">
                <FactGrid rows={summaryRows} />
              </div>
            )}

            {sizeChartUrl && (
              <button
                type="button"
                onClick={() => setIsSizeChartOpen(true)}
                className="justify-self-start text-sm font-semibold text-[#C64091] hover:text-[#A03375] hover:underline"
              >
                Size Chart
              </button>
            )}
          </section>
        </div>

        <FormCard
          icon={FileText}
          title="Description"
          aside={editButton("generalinformation", "Description")}
        >
          <p className="whitespace-pre-line break-words text-sm leading-6 text-[#334155]">
            {description ?? "No description available."}
          </p>
          <FactGrid rows={descriptionRows} />
          {area && (
            <FactSection
              title={isMedia ? "Geographic coverage" : "Product Pickup Location & Pincode"}
            >
              <FactGrid rows={locationRows(area)} />
            </FactSection>
          )}
        </FormCard>

        {sheetKind && (
          <ListingScreens product={product} aside={editButton("productinformation", "screens")} />
        )}

        <FormCard
          icon={SlidersHorizontal}
          title="Technical Information"
          aside={editButton("technicalinformation", "Technical Information")}
        >
          {isVoucher ? (
            <VoucherDetails
              product={product}
              storeLocations={normalizeManualStoreLocations(multipleStoreLocations)}
            />
          ) : isMedia ? (
            <MediaDetails product={product} rows={detailRows} />
          ) : (
            <ProductDetails product={product} />
          )}
        </FormCard>

        <FormCard
          icon={Sparkles}
          title="Key Features"
          aside={editButton(extrasStep, "Key Features")}
        >
          {features.length > 0 ? (
            <ul className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {features.map((feature, index) => (
                <FeatureItem key={`${feature.name}-${index}`} {...feature} />
              ))}
            </ul>
          ) : (
            <EmptyNote>No key features available.</EmptyNote>
          )}
        </FormCard>

        <FormCard
          icon={Coins}
          title="Additional Cost"
          aside={editButton(extrasStep, "Additional Cost")}
        >
          {costs.length > 0 ? <CostList costs={costs} /> : <EmptyNote>No</EmptyNote>}
        </FormCard>

        {(canSend || isAdmin) && (
          <FormActionBar stillNeeded={canSend && images.length === 0 ? ["a photo"] : []}>
            <Button
              type="button"
              variant="outline"
              onClick={handleBack}
              className={cn(OUTLINE_BUTTON, "px-3 sm:px-5")}
            >
              <ArrowLeft className="mr-1 h-4 w-4 sm:mr-2" />
              Back
            </Button>
            {canSend ? (
              <Button
                type="button"
                onClick={() => setIsConfirmOpen(true)}
                disabled={uploading || images.length === 0}
                className={cn(PRIMARY_BUTTON, "flex-1 px-3 sm:min-w-[160px] sm:flex-none sm:px-6")}
              >
                {uploading ? "Uploading..." : uploadLabel}
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            ) : (
              <Button
                type="button"
                onClick={() => navigate("/sellerhub")}
                data-testid="admin-listing-complete-btn"
                className={cn(PRIMARY_BUTTON, "flex-1 px-3 sm:min-w-[160px] sm:flex-none sm:px-6")}
              >
                Complete
              </Button>
            )}
          </FormActionBar>
        )}
      </div>

      <Dialog open={isSizeChartOpen} onOpenChange={setIsSizeChartOpen}>
        <DialogContent className="max-h-[90vh] w-[calc(100%-32px)] max-w-3xl overflow-y-auto rounded-2xl bg-white">
          <DialogTitle>Size chart</DialogTitle>
          <DialogDescription className="sr-only">The size chart for this product</DialogDescription>
          <img src={sizeChartUrl} alt="Size chart" className="mx-auto max-h-[70vh] object-contain" />
        </DialogContent>
      </Dialog>

      <AlertDialog open={isConfirmOpen} onOpenChange={setIsConfirmOpen}>
        <AlertDialogContent className="w-[calc(100%-32px)] max-w-md rounded-2xl bg-white">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-[Inter] text-lg font-bold text-[#0F172A]">{goesLiveNow ? "Publish this listing now?" : "Submit this listing for admin approval?"}</AlertDialogTitle>
            <AlertDialogDescription className="text-sm leading-6 text-[#334155]">
              You can go back to edit if you select Cancel.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className={cn(OUTLINE_BUTTON, "px-5")}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={sendForApproval} className={cn(PRIMARY_BUTTON, "px-6")}>
              Submit
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </PageShell>
  );
}
