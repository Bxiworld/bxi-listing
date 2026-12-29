import React, {
  useState,
  useEffect,
  useMemo,
  useRef,
  useCallback,
} from "react";
import { getApiErrorMessage } from '../../utils/apiError';
import {
  useNavigate,
  useParams,
  useLocation,
  useSearchParams,
} from "react-router-dom";
import { useForm } from "react-hook-form";
import { format } from "date-fns";
import {
  ArrowLeft,
  ArrowRight,
  Save,
  Check,
  Info,
  X,
  CloudUpload,
  ImageIcon,
  Trash2,
  Tag,
  CalendarDays,
  FileText,
  IndianRupee,
  Layers,
  MapPin,
  Plane,
  Plus,
  ReceiptText,
  Shapes,
  Sparkles,
  PackageOpen,
  Scale,
  ShieldCheck,
  RefreshCw,
  LayoutGrid,
  PenLine,
  Ruler,
} from "lucide-react";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import { Textarea } from "../../components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../components/ui/select";
import { toast } from "sonner";
import { cn } from "../../lib/utils";
import { productApi } from "../../utils/api";
import api from "../../utils/api";
import {
  PRODUCT_TYPE_BY_CATEGORY,
  getGeneralInfoConfig,
  getProductInfoConfig,
  getTechInfoConfig,
  getSubcategoryEndpoint,
  getFeatureEndpoint,
  getPrevNextStepPaths,
  getVoucherProductInfoConfig,
  getValidationSchema,
  QSR_HARDCODED_FEATURES,
} from "../../config/categoryFormConfig";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "../../components/ui/tooltip";
import { Checkbox } from "../../components/ui/checkbox";
import StateData from "../../utils/StateCityArray.json";
import {
  buildCitySelectOptions,
  getCitiesForState,
} from "../../utils/stateCityOptions";
import { resolveLocationFromPincode } from "../../utils/pincodeLookup";
import { shrinkPhoto } from "../../utils/shrinkPhoto";
import {
  supportsBulkUpload,
  downloadBulkUploadTemplate,
} from "../../utils/excelTemplates";
import { InfoIcon } from "lucide-react";
import bxitoken from "../../assets/bxi-token.svg";
import {
  getVoucherJourneyTypeFromStorage,
  getVoucherJourneyLabel,
  VOUCHER_JOURNEY_TYPE,
} from "../../utils/voucherType";
import {
  ChoiceChip,
  DASHED_BUTTON,
  ERROR_BOX,
  FieldNote,
  FormActionBar,
  FormCard,
  FormGroup,
  InfoTip,
  OptionalTag,
  OUTLINE_BUTTON,
  PRIMARY_BUTTON,
  SavedRow,
} from "../../components/ListingFormParts";
import { formatAmount, getListingCardPrice } from "../../utils/listingCardPrice";
import ListingPreviewCard from "../../components/ListingPreviewCard";
import { getStepCategoryName } from "../../components/ProductStepLayout";
import { useScrollToTopOnStepEnter } from "../../hooks/useScrollToTopOnStepEnter";
import {
  LISTING_GST_RATE_OPTIONS,
  LISTING_NON_ZERO_GST_RATE_OPTIONS,
  formatListingGstPercentLabel,
  isAllowedListingGstRate,
} from "../../utils/gstOptions";
import {
  getRequiredHsnDigitLength,
  getHsnInputMaxLength,
  hsnLengthLabel,
  hsnRequirementHint,
  sanitizeHsnInput,
  validateListingHsn,
  validateVariantsShareSameHsn,
} from "../../utils/hsnValidation";
import { useAuthUser } from "../../hooks/useAuthUser";
import {
  RealEstateGeneralFields,
  RealEstateProductFields,
  RealEstateTechFields,
} from "../../components/realestate/RealEstateFields";
import {
  classifyRealEstateListing,
  mergePlaceTags,
  normalizeRealEstateDetails,
  serializeRealEstateDetails,
  subtypesForListing,
  validateRealEstateGeneral,
  validateRealEstateProduct,
} from "../../components/realestate/realEstateOptions";

/** Label for dimension option buttons: keeps values as-is for form state, splits camelCase for display. */
function formatSizeOptionButtonLabel(opt) {
  if (typeof opt !== "string") return opt;
  if (opt.includes(" ")) return opt;
  return opt.replace(/([a-z])([A-Z])/g, "$1 $2");
}

/** Utility function to count letters/characters in a string */
function countLetters(text) {
  if (!text || typeof text !== "string") return 0;
  return text.length;
}

const STATE_REGION_MAP = {
  Delhi: "North",
  Haryana: "North",
  Punjab: "North",
  "Uttar Pradesh": "North",
  Rajasthan: "North",
  "Himachal Pradesh": "North",
  Uttarakhand: "North",
  "Jammu Kashmir": "North",
  Chandigarh: "North",
  Ladakh: "North",
  Maharashtra: "West",
  Gujarat: "West",
  Goa: "West",
  "Madhya Pradesh": "Central",
  Chhattisgarh: "Central",
  "West Bengal": "East",
  Bihar: "East",
  Jharkhand: "East",
  Odisha: "East",
  Assam: "East",
  Sikkim: "East",
  Meghalaya: "East",
  Tripura: "East",
  Mizoram: "East",
  Manipur: "East",
  Nagaland: "East",
  "Arunachal Pradesh": "East",
  "Tamil Nadu": "South",
  Karnataka: "South",
  Kerala: "South",
  "Andhra Pradesh": "South",
  Telangana: "South",
  Puducherry: "South",
  "Andaman Nicobar Islands": "South",
  Lakshadweep: "South",
};

const getSubcategoryOptions = (responseData) => {
  // Most BXI endpoints return data[0].SubcategoryValue
  const root = responseData?.data ?? responseData;
  const nestedList =
    root?.[0]?.SubcategoryValue ??
    root?.SubcategoryValue ??
    root?.subcategories;

  // FMCG / Mobility return flat rows, not nested SubcategoryValue arrays.
  const list = Array.isArray(nestedList)
    ? nestedList
    : Array.isArray(root)
      ? root
      : [];

  if (!Array.isArray(list)) {
    return [];
  }

  return list
    .map((item) => {
      if (typeof item === "string") {
        return { label: item, value: item };
      }
      if (!item || typeof item !== "object") {
        return null;
      }
      // Display label: the first recognized name field on the row.
      const label =
        item.SubcategoryType ||
        item.name ||
        item.value ||
        item.SampleFmcgCategoryType ||
        item.SampleMobilityCategoryType ||
        item.SampleCategoryType ||
        item.RestuarantQsrCategoryType ||
        item.EntertainmentFeature ||
        item.entertainmentSubcategory ||
        item.OtherSub ||
        item.SampleAirlineFeature ||
        item.TextileNestedSubType ||
        item.Mediaonlinecategorysingle ||
        item.Mediaofflinecategory ||
        item.SubcategoryName ||
        // Final fallback: first non-id string field in object
        Object.entries(item).find(
          ([key, val]) =>
            typeof val === "string" &&
            val.trim() &&
            key !== "_id" &&
            key !== "id",
        )?.[1];
      if (!label) {
        return null;
      }
      // Always prefer the subdocument _id so listings reference the same key the
      // marketplace subcategory filters/count APIs match on; fall back to the display
      // string only when the row genuinely has no id.
      return { label, value: item._id ?? label };
    })
    .filter(Boolean);
};

const STEPS = [
  { id: 1, name: "General Information", path: "general-info" },
  { id: 2, name: "Product Information", path: "product-info" },
  { id: 3, name: "Technical Information", path: "tech-info" },
  { id: 4, name: "Go Live", path: "go-live" },
];

// Helper to get step name based on category type
const getStepName = (stepId, category) => {
  if (stepId !== 2) return STEPS[stepId - 1].name;
  const isVoucherCategory = category?.endsWith?.("Voucher");
  if (isVoucherCategory) return "Voucher Information";
  const isMediaCategory =
    category === "mediaonline" ||
    category === "mediaoffline" ||
    category === "media";
  if (isMediaCategory) return "Media Information";
  return "Product Information";
};

// Stepper Component – exported for use in voucher pages (HotelsProductInfo, VoucherTechInfo, VoucherDesign)
export const Stepper = ({
  currentStep,
  completedSteps = [],
  category = "",
}) => {
  return (
    <div
      className="rounded-2xl border border-[#E2E8F0] bg-white p-4 lg:p-5"
      data-testid="add-product-stepper"
    >
      <p className="text-[13px] font-medium text-[#334155]">
        Step {currentStep} of {STEPS.length}
        <span className="font-semibold text-[#0F172A] lg:hidden">
          {" "}· {getStepName(currentStep, category)}
        </span>
      </p>
      {/* Bars on phones and tablets, a list beside the form on larger screens. */}
      <ol className="mt-3 flex gap-1.5 lg:mt-4 lg:block">
        {STEPS.map((step, index) => {
          const isActive = currentStep === step.id;
          const isCompleted =
            completedSteps.includes(step.id) || currentStep > step.id;

          return (
            <li
              key={step.id}
              aria-current={isActive ? "step" : undefined}
              className="relative flex-1 lg:flex lg:items-center lg:gap-3 lg:pb-6 lg:last:pb-0"
            >
              <span
                className={cn(
                  "block h-1.5 rounded-full lg:hidden",
                  isActive || isCompleted ? "bg-[#C64091]" : "bg-[#E2E8F0]",
                )}
              />
              {index < STEPS.length - 1 && (
                <span
                  className={cn(
                    "absolute bottom-0 left-[17px] top-9 hidden w-0.5 lg:block",
                    isCompleted ? "bg-[#C64091]" : "bg-[#E2E8F0]",
                  )}
                />
              )}
              <span
                className={cn(
                  "hidden h-9 w-9 shrink-0 place-items-center rounded-full border-2 text-sm font-semibold lg:grid",
                  isActive || isCompleted
                    ? "border-[#C64091] bg-[#C64091] text-white"
                    : "border-[#E2E8F0] bg-white text-[#334155]",
                  isActive && "ring-4 ring-[#FCE7F3]",
                )}
              >
                {isCompleted ? <Check className="h-4 w-4" strokeWidth={3} /> : step.id}
              </span>
              <span
                className={cn(
                  "sr-only text-sm lg:not-sr-only",
                  isActive ? "font-semibold text-[#C64091]" : "font-medium text-[#0F172A]",
                )}
              >
                {getStepName(step.id, category)}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
};

// General Information Step
export const GeneralInformation = ({ category }) => {
  useScrollToTopOnStepEnter();
  const navigate = useNavigate();
  const { id } = useParams();
  const [pendingTextileGenderHydrate, setPendingTextileGenderHydrate] =
    useState(null);
  const [
    pendingTextileSubcategoryHydrate,
    setPendingTextileSubcategoryHydrate,
  ] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [subcategoryOptions, setSubcategoryOptions] = useState([]);
  const [subcategoriesLoading, setSubcategoriesLoading] = useState(false);
  const [genderCategoryData, setGenderCategoryData] = useState([]);
  const [selectedGenderId, setSelectedGenderId] = useState(null);
  const [selectedGender, setSelectedGender] = useState("Unisex");
  const [realEstateDetails, setRealEstateDetails] = useState(() =>
    normalizeRealEstateDetails(),
  );
  const isRealEstate = category === "realestate";

  const giConfig = getGeneralInfoConfig(category);
  const valSchema = getValidationSchema(category, "generalInfo");
  const isVoucherCategory = category?.endsWith?.("Voucher");
  const voucherJourneyType = isVoucherCategory
    ? getVoucherJourneyTypeFromStorage()
    : null;
  const kindName = isVoucherCategory
    ? "Voucher"
    : isRealEstate
      ? "Property"
      : "Product";
  const nextStepPath = isVoucherCategory
    ? category === "hotelsVoucher"
      ? "hotelsproductinfo"
      : "techinfo"
    : "product-info";

  const {
    register,
    handleSubmit,
    formState: { errors },
    setValue,
    watch,
  } = useForm({
    defaultValues: {
      productName: "",
      productSubtitle: "",
      subcategory: "",
      description: "",
      hasRegistrationProcess: "Yes",
      HotelStars: "5",
      gender: "",
    },
  });

  // Hydrate draft / edit when URL includes product id (parity with ProductInfo / TechInfo / GoLive)
  useEffect(() => {
    if (!id) {
      setPendingTextileGenderHydrate(null);
      setPendingTextileSubcategoryHydrate(null);
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const res = await productApi.getProductById(id);
        const raw = res?.data ?? res;
        const data = raw?.body ?? raw?.data ?? raw;
        if (cancelled || !data) return;

        setValue("productName", data.ProductName || "", { shouldDirty: false });
        setValue("description", data.ProductDescription || "", {
          shouldDirty: false,
        });
        if (giConfig.hasSubtitle) {
          setValue("productSubtitle", data.ProductSubtitle || "", {
            shouldDirty: false,
          });
        }
        if (giConfig.hasRadioButtons && !isVoucherCategory) {
          const v = data.HasRegistrationProcess;
          if (v === "Yes" || v === "No") {
            setValue("hasRegistrationProcess", v, { shouldDirty: false });
          }
        }
        if (
          giConfig.hasStarRating &&
          data.HotelStars != null &&
          String(data.HotelStars).trim() !== ""
        ) {
          setValue("HotelStars", String(data.HotelStars), {
            shouldDirty: false,
          });
        }

        const subVal = data.ProductSubCategory ?? data.productSubCategory;
        const subStr = subVal != null && subVal !== "" ? String(subVal) : "";

        if (giConfig.hasGenderSelection && data.Gender) {
          setPendingTextileGenderHydrate(String(data.Gender));
          setPendingTextileSubcategoryHydrate(subStr || null);
          setValue("gender", data.Gender, { shouldDirty: false });
        } else {
          setPendingTextileGenderHydrate(null);
          setPendingTextileSubcategoryHydrate(null);
          if (category !== "airlineVoucher" && subStr) {
            setValue("subcategory", subStr, { shouldDirty: false });
          }
        }
        if (category === "realestate") {
          setRealEstateDetails(
            normalizeRealEstateDetails(data.RealEstateDetails),
          );
        }
      } catch {
        toast.error("Failed to load product details.");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [
    id,
    category,
    isVoucherCategory,
    setValue,
    giConfig.hasSubtitle,
    giConfig.hasRadioButtons,
    giConfig.hasStarRating,
    giConfig.hasGenderSelection,
  ]);

  const normalizeCategoryLabel = (cat) => {
    if (!cat) return "Product";
    const cleaned = cat.replace(/voucher$/i, "");
    if (!cleaned) return "Product";
    return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
  };

  const categoryLabel = normalizeCategoryLabel(category);
  const selectedSubcategory = watch("subcategory");
  const watchedProductName = watch("productName") || "";
  const watchedProductSubtitle = watch("productSubtitle") || "";
  const watchedDescription = watch("description") || "";
  const textileGenderDisplayOrder = [
    "kids",
    "female",
    "male",
    "unisex",
    "others",
  ];
  const orderedGenderCategoryData =
    giConfig.hasGenderSelection && Array.isArray(genderCategoryData)
      ? [...genderCategoryData].sort((a, b) => {
          const aLabel = String(a?.SubcategoryName || "").toLowerCase();
          const bLabel = String(b?.SubcategoryName || "").toLowerCase();
          const aIdx = textileGenderDisplayOrder.indexOf(aLabel);
          const bIdx = textileGenderDisplayOrder.indexOf(bLabel);
          const safeA = aIdx === -1 ? textileGenderDisplayOrder.length : aIdx;
          const safeB = bIdx === -1 ? textileGenderDisplayOrder.length : bIdx;
          if (safeA !== safeB) return safeA - safeB;
          return aLabel.localeCompare(bLabel);
        })
      : genderCategoryData;

  useEffect(() => {
    if (category === "airlineVoucher") {
      setSubcategoryOptions([]);
      setGenderCategoryData([]);
      setSelectedGenderId(null);
      setSelectedGender("Unisex");
      setSubcategoriesLoading(false);
      if (!id) setValue("subcategory", "");
      return;
    }
    if (isVoucherCategory) {
      const currentVoucherJourneyType = getVoucherJourneyTypeFromStorage();

      if (currentVoucherJourneyType === VOUCHER_JOURNEY_TYPE.VALUE_GIFT) {
        const curatedLabels =
          category === "hotelsVoucher"
            ? [
                "Value Voucher",
                "Gift Cards",
                "Valid on All",
                "Valid on Limited",
                "Others",
              ]
            : ["Value Voucher", "Gift Cards"];
        setGenderCategoryData([]);
        setSelectedGenderId(null);
        setSelectedGender("Unisex");
        setSubcategoriesLoading(true);
        // Value-journey subcategories ("Value Voucher"/"Gift Cards") are seeded as real
        // tiles in each category's subcategory collection, so fetch and map each curated
        // label to its _id (what the marketplace subcategory filter matches on). Fall back
        // to a label-valued option only if a label isn't seeded yet / the fetch fails.
        const endpoint = getSubcategoryEndpoint(category);
        api
          .get(endpoint || "hotelsub/Get_hotel_subcategory")
          .then((res) => {
            const root = res?.data?.body ?? res?.data?.data ?? res?.data;
            const all = getSubcategoryOptions({ data: root });
            const options = curatedLabels.map((lbl) => {
              const hit = all.find(
                (o) => String(o.label).toLowerCase() === lbl.toLowerCase(),
              );
              return hit || { value: lbl, label: lbl };
            });
            setSubcategoryOptions(options);
            if (!id) setValue("subcategory", "");
          })
          .catch(() => {
            setSubcategoryOptions(
              curatedLabels.map((s) => ({ value: s, label: s })),
            );
            if (!id) setValue("subcategory", "");
          })
          .finally(() => setSubcategoriesLoading(false));
        return;
      }

      if (category === "hotelsVoucher") {
        setSubcategoriesLoading(true);
        setGenderCategoryData([]);
        setSelectedGenderId(null);
        setSelectedGender("Unisex");
        const endpoint = getSubcategoryEndpoint(category);
        api
          .get(endpoint || "hotelsub/Get_hotel_subcategory")
          .then((res) => {
            const raw = res?.data?.data ?? res?.data;
            const list = Array.isArray(raw)
              ? raw
              : raw?.data
                ? [].concat(raw.data)
                : [];
            const options = list
              .map((el) => ({
                value: el?._id ?? el?.SubcategoryType ?? el,
                label:
                  el?.SampleCategoryType ??
                  el?.SubcategoryType ??
                  (typeof el === "string" ? el : String(el?._id ?? "")),
              }))
              .filter((o) => o.value != null && o.label != null);
            options.sort((a, b) =>
              String(a.label).localeCompare(String(b.label)),
            );
            setSubcategoryOptions(options);
            if (!id) setValue("subcategory", "");
          })
          .catch(() => {
            setSubcategoryOptions([]);
            toast.error("Unable to load hotel subcategories.");
          })
          .finally(() => setSubcategoriesLoading(false));
        return;
      }
    }

    const endpoint = getSubcategoryEndpoint(category);
    if (!endpoint) {
      setSubcategoryOptions([]);
      setGenderCategoryData([]);
      setSelectedGenderId(null);
      setSelectedGender("Unisex");
      if (!id) setValue("subcategory", "");
      return;
    }

    const fetchSubcategories = async () => {
      setSubcategoriesLoading(true);
      try {
        const res = await api.get(endpoint);
        const root = res?.data?.data ?? res?.data;

        // Textile-specific shape: [{ SubcategoryName, SubcategoryValue: [...] }, ...]
        if (
          category === "textile" &&
          Array.isArray(root) &&
          root.length > 0 &&
          Array.isArray(root[0]?.SubcategoryValue)
        ) {
          setGenderCategoryData(root);
          if (id) {
            // Editing: hydrate effect + textileGenderHydrateRef apply saved gender/subcategory
          } else {
            const defaultGenderGroup =
              root.find(
                (item) =>
                  String(item?.SubcategoryName || "").toLowerCase() ===
                  "unisex",
              ) || root[0];
            const defaultGenderName =
              defaultGenderGroup?.SubcategoryName || "Unisex";
            setSelectedGenderId(defaultGenderGroup?._id || null);
            setSelectedGender(defaultGenderName);
            setValue("gender", defaultGenderName);
            const options = getSubcategoryOptions({
              data: [
                {
                  SubcategoryValue: defaultGenderGroup?.SubcategoryValue || [],
                },
              ],
            });
            options.sort((a, b) =>
              String(a.label).localeCompare(String(b.label)),
            );
            setSubcategoryOptions(options);
            setValue("subcategory", "");
          }
        } else {
          setGenderCategoryData([]);
          setSelectedGenderId(null);
          setSelectedGender("Unisex");
          const root = res?.data?.body ?? res?.data?.data ?? res?.data;
          const options = getSubcategoryOptions({ data: root });
          options.sort((a, b) =>
            String(a.label).localeCompare(String(b.label)),
          );
          setSubcategoryOptions(options);
        }
      } catch (error) {
        setSubcategoryOptions([]);
        toast.error("Unable to load subcategories for this category.");
      } finally {
        setSubcategoriesLoading(false);
      }
    };

    void fetchSubcategories();
  }, [category, isVoucherCategory, id, setValue]);

  const handleTextileGenderSelect = useCallback(
    (genderGroup) => {
      setSelectedGenderId(genderGroup?._id || null);
      const name = genderGroup?.SubcategoryName || "Unisex";
      setSelectedGender(name);
      setValue("gender", name, { shouldValidate: true });
      const options = getSubcategoryOptions({
        data: [{ SubcategoryValue: genderGroup?.SubcategoryValue || [] }],
      });
      options.sort((a, b) => String(a.label).localeCompare(String(b.label)));
      setSubcategoryOptions(options);
      setValue("subcategory", "", { shouldValidate: true });
    },
    [setValue],
  );

  useEffect(() => {
    if (
      !giConfig.hasGenderSelection ||
      !genderCategoryData.length ||
      !pendingTextileGenderHydrate
    ) {
      return;
    }
    const g = pendingTextileGenderHydrate;
    const match = genderCategoryData.find(
      (item) =>
        String(item?.SubcategoryName || "").toLowerCase() === g.toLowerCase(),
    );
    if (!match) {
      setPendingTextileGenderHydrate(null);
      setPendingTextileSubcategoryHydrate(null);
      return;
    }
    handleTextileGenderSelect(match);
    const pend = pendingTextileSubcategoryHydrate;
    setPendingTextileGenderHydrate(null);
    setPendingTextileSubcategoryHydrate(null);
    if (pend) {
      setValue("subcategory", pend, { shouldDirty: false });
    }
  }, [
    genderCategoryData,
    giConfig.hasGenderSelection,
    pendingTextileGenderHydrate,
    pendingTextileSubcategoryHydrate,
    setValue,
    handleTextileGenderSelect,
  ]);

  const onSubmit = async (data) => {
    setIsSubmitting(true);
    try {
      let productId = id;
      const normalizedSubcategory = data.subcategory || "";
      const subcategoryName =
        subcategoryOptions.find((o) => o.value === normalizedSubcategory)
          ?.label || normalizedSubcategory;
      if (category === "realestate") {
        const propertyMessage = validateRealEstateGeneral(
          realEstateDetails,
          subcategoryName,
        );
        if (propertyMessage) {
          toast.error(propertyMessage);
          setIsSubmitting(false);
          return;
        }
      }
      const airlineSubcategoryValue =
        PRODUCT_TYPE_BY_CATEGORY[category] || "Airline Tickets";

      const resolvedVerticalType =
        PRODUCT_TYPE_BY_CATEGORY[category] || categoryLabel || "Others";
      const payload = {
        ProductName: data.productName,
        ProductDescription: data.description,
        ProductUploadStatus: "productinformation",
        ListingType: isVoucherCategory ? "Voucher" : "Product",
        ProductType: resolvedVerticalType,
        // API defaults ProductCategoryName to "Others" when omitted; Seller Hub and filters use it first.
        ...(isVoucherCategory && {
          ProductCategoryName: resolvedVerticalType,
        }),
        // ProductSubCategory must carry the subcategory _id (what the marketplace
        // category/subcategory filters match on); the human label lives in ...Name.
        ProductSubCategory:
          category === "airlineVoucher"
            ? airlineSubcategoryValue
            : normalizedSubcategory,
        ProductSubCategoryName:
          category === "airlineVoucher"
            ? airlineSubcategoryValue
            : subcategoryName,
        Gender: giConfig.hasGenderSelection ? selectedGender : undefined,
        gender: giConfig.hasGenderSelection ? selectedGender : undefined,
        ProductSubtitle: giConfig.hasSubtitle
          ? data.productSubtitle
          : undefined,
        HasRegistrationProcess: giConfig.hasRadioButtons
          ? data.hasRegistrationProcess
          : undefined,
        HotelStars: giConfig.hasStarRating ? data.HotelStars : undefined,
        ...(category === "realestate" && {
          RealEstateDetails: serializeRealEstateDetails(realEstateDetails),
        }),
      };
      // bxi-dashboard GeneralInfoTemplate: VoucherType from localStorage (Offer Specific | Value Voucher / Gift Cards )
      if (isVoucherCategory && typeof localStorage !== "undefined") {
        payload.VoucherType = getVoucherJourneyLabel(
          getVoucherJourneyTypeFromStorage(),
        );
      }

      // bxi-dashboard uses product_mutation for all voucher steps (AddVoucherPages/TextileVoucher ProductHooksQuery)
      if (id && isVoucherCategory) {
        await productApi.productMutation({ _id: id, ...payload });
        toast.success("General information updated!");
      } else if (!id && isVoucherCategory) {
        const res = await productApi.productMutation(payload);
        const created =
          res?.data?.body ?? res?.data?.data ?? res?.data?.product ?? res?.data;
        if (created?.name === "ValidationError" || created?.errors) {
          const firstError = created?.errors
            ? Object.values(created.errors)?.[0]?.message
            : null;
          throw new Error(
            firstError || created?.message || "Validation failed",
          );
        }
        productId =
          created?._id ??
          created?.id ??
          created?.product?._id ??
          created?.ProductData?._id;
        if (!productId) {
          throw new Error(
            "Product was not created. Please check required fields and try again.",
          );
        }
        toast.success("General information saved!");
      } else if (id) {
        await productApi.updateProduct({ _id: id, ...payload });
        toast.success("General information updated!");
      } else {
        const res = await productApi.createProduct(payload);
        const created =
          res?.data?.body || res?.data?.data || res?.data?.product || res?.data;
        if (created?.name === "ValidationError" || created?.errors) {
          const firstError = created?.errors
            ? Object.values(created.errors)?.[0]?.message
            : null;
          throw new Error(
            firstError || created?.message || "Validation failed",
          );
        }
        productId =
          created?._id ||
          created?.id ||
          created?.product?._id ||
          created?.ProductData?._id;
        if (!productId) {
          throw new Error(
            "Product was not created. Please check required fields and try again.",
          );
        }
        toast.success("General information saved!");
      }

      void navigate(`/${category}/${nextStepPath}/${productId}`);
    } catch (error) {
      const errorText = getApiErrorMessage(
        error,
        error?.message || "Failed to save. Please try again.",
      );
      if (
        String(errorText).includes("SellerCompanyId") ||
        String(errorText).includes("PostedBy")
      ) {
        toast.error(
          "Your session is missing. Please login from dashboard again and retry.",
        );
      } else {
        toast.error(errorText);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const hasCategoryCard = category !== "airlineVoucher";
  const stillNeeded = [
    hasCategoryCard && !watch("subcategory") && "a subcategory",
    !watch("productName")?.trim() && "a name",
    giConfig.hasSubtitle && !watch("productSubtitle")?.trim() && "a subtitle",
    !watch("description")?.trim() && "a description",
  ].filter(Boolean);

  return (
    <div className="min-h-screen py-4" data-testid="general-info-page">
      <div className="form-container">
        <div className="stepper-layout">
          <aside className="stepper-rail">
            <Stepper currentStep={1} category={category} />
            <ListingPreviewCard
              category={category}
              name={watchedProductName}
              subtitle={watchedProductSubtitle}
              subcategory={
                subcategoryOptions.find((o) => o.value === selectedSubcategory)
                  ?.label
              }
            />
          </aside>

          <main className="stepper-content">
            <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2">
              <h2 className="font-[Inter] text-xl font-bold tracking-[-0.01em] text-[#0F172A]">
                General Information - {getStepCategoryName(category)}{" "}
                <InfoTip label="More about General Information">
                  General Information refers to broad and fundamental knowledge
                  or facts about a particular Product OR Vouchers.
                </InfoTip>
              </h2>
              {/* The stored choice belongs to a new voucher, not to one being edited. */}
              {isVoucherCategory && !id && (
                <span
                  data-testid="voucher-type"
                  className="rounded-md bg-[#FCE7F3] px-2 text-xs font-semibold leading-6 text-[#A03375]"
                >
                  {getVoucherJourneyLabel(voucherJourneyType)}
                </span>
              )}
            </div>

            <form
              onSubmit={handleSubmit(onSubmit)}
              className="grid grid-cols-[minmax(0,1fr)] gap-4"
            >
              {hasCategoryCard && (
                <FormCard
                  icon={LayoutGrid}
                  title="Category"
                  desc={`Helps buyers find your ${kindName.toLowerCase()}.`}
                >
                  {/* Subcategory */}
                  <div className="grid grid-cols-[minmax(0,1fr)] gap-2">
                    {giConfig.hasGenderSelection &&
                      genderCategoryData.length > 0 && (
                        <div className="mb-3 grid grid-cols-[minmax(0,1fr)] gap-2">
                          <Label>
                            Gender (Textile){" "}
                            <span className="text-red-500">*</span>
                          </Label>
                          <input
                            type="hidden"
                            {...register("gender", {
                              required: valSchema?.gender?.required
                                ? "Please select gender"
                                : false,
                            })}
                          />
                          <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 sm:gap-3">
                            {orderedGenderCategoryData.map((item) => {
                              const rawLabel =
                                item?.SubcategoryName || "Unisex";
                              const normalizedLabelMap = {
                                kids: "Kids",
                                female: "Female",
                                male: "Male",
                                unisex: "Unisex",
                                others: "Others",
                              };
                              const label =
                                normalizedLabelMap[
                                  String(rawLabel).toLowerCase()
                                ] ||
                                String(rawLabel).charAt(0).toUpperCase() +
                                  String(rawLabel).slice(1).toLowerCase();
                              const isActive = selectedGenderId === item?._id;
                              return (
                                <Button
                                  key={item?._id || label}
                                  type="button"
                                  variant="outline"
                                  className={cn(
                                    "h-11 justify-center rounded-lg shadow-none hover:border-[#C64091] hover:bg-white",
                                    isActive
                                      ? "border-[#C64091] bg-[#FCE7F3] text-[#C64091]"
                                      : "",
                                  )}
                                  onClick={() =>
                                    handleTextileGenderSelect(item)
                                  }
                                  data-testid={`textile-gender-${String(label).toLowerCase()}`}
                                >
                                  {label}
                                </Button>
                              );
                            })}
                          </div>
                          {errors.gender && (
                            <p className="text-sm text-red-500">
                              {errors.gender.message}
                            </p>
                          )}
                        </div>
                      )}

                    <input
                      type="hidden"
                      {...register(
                        "subcategory",
                        (() => {
                          const p = valSchema?.subcategory;
                          if (!p)
                            return { required: "Subcategory is required" };
                          return {
                            required: p.required
                              ? "Please select a subcategory"
                              : false,
                          };
                        })(),
                      )}
                    />
                    {category !== "airlineVoucher" && (
                      <>
                        <Label htmlFor="subcategory">
                          {isVoucherCategory
                            ? "Voucher Subcategory"
                            : isRealEstate
                              ? "Property Subcategory"
                              : "Subcategory"}{" "}
                          <span className="text-red-500">*</span>
                        </Label>
                        <Select
                          value={selectedSubcategory || ""}
                          onValueChange={(value) => {
                            setValue("subcategory", value, {
                              shouldValidate: true,
                            });
                            if (isRealEstate) {
                              const nextLabel =
                                subcategoryOptions.find(
                                  (option) => option.value === value,
                                )?.label || "";
                              const allowed = subtypesForListing(nextLabel);
                              const nextKind =
                                classifyRealEstateListing(nextLabel);
                              setRealEstateDetails((prev) => ({
                                ...prev,
                                propertySubtype: allowed.includes(
                                  prev.propertySubtype,
                                )
                                  ? prev.propertySubtype
                                  : "",
                                bhk: nextKind.isResidential ? prev.bhk : "",
                              }));
                            }
                          }}
                        >
                          <SelectTrigger
                            id="subcategory"
                            data-testid="select-subcategory"
                          >
                            <SelectValue
                              placeholder={
                                subcategoriesLoading
                                  ? "Loading subcategories..."
                                  : isRealEstate
                                    ? "Select property subcategory"
                                    : "Select subcategory"
                              }
                            />
                          </SelectTrigger>
                          <SelectContent>
                            {subcategoryOptions.length > 0 ? (
                              subcategoryOptions.map((option) => (
                                <SelectItem
                                  key={option.value}
                                  value={option.value}
                                >
                                  {option.label}
                                </SelectItem>
                              ))
                            ) : (
                              <SelectItem value="__no_subcategory__" disabled>
                                No subcategories found
                              </SelectItem>
                            )}
                          </SelectContent>
                        </Select>
                        {errors.subcategory && (
                          <p className="text-sm text-red-500">
                            {errors.subcategory.message}
                          </p>
                        )}
                      </>
                    )}
                  </div>
                  {isRealEstate && (
                    <RealEstateGeneralFields
                      subcategoryLabel={
                        subcategoryOptions.find(
                          (option) => option.value === selectedSubcategory,
                        )?.label || ""
                      }
                      details={realEstateDetails}
                      onChange={setRealEstateDetails}
                    />
                  )}
                  {/* Mobility: Registration process radio */}
                  {giConfig.hasRadioButtons && !isVoucherCategory && (
                    <div className="grid grid-cols-[minmax(0,1fr)] gap-2">
                      <Label>
                        {giConfig.radioButtonLabel}{" "}
                        <span className="text-red-500">*</span>
                      </Label>
                      <div className="flex gap-2">
                        {["Yes", "No"].map((answer) => (
                          <ChoiceChip
                            key={answer}
                            selected={
                              watch(giConfig.radioButtonField) === answer
                            }
                            onClick={() =>
                              setValue(giConfig.radioButtonField, answer, {
                                shouldValidate: true,
                              })
                            }
                          >
                            {answer}
                          </ChoiceChip>
                        ))}
                      </div>
                      <input
                        type="hidden"
                        {...register(giConfig.radioButtonField, {
                          required: valSchema?.hasRegistrationProcess?.required
                            ? "Please select an option"
                            : false,
                        })}
                      />
                      {errors[giConfig.radioButtonField] && (
                        <p className="text-sm text-red-500">
                          {errors[giConfig.radioButtonField].message}
                        </p>
                      )}
                    </div>
                  )}

                  {/* Hotels: Star rating – validation from schema when HotelStars required */}
                  {giConfig.hasStarRating && (
                    <div className="grid grid-cols-[minmax(0,1fr)] gap-2">
                      <Label>
                        {giConfig.starRatingLabel}{" "}
                        <span className="text-red-500">*</span>
                      </Label>
                      <input
                        type="hidden"
                        {...register(giConfig.starRatingField, {
                          required: valSchema?.HotelStars?.required
                            ? "Please select hotel star rating"
                            : false,
                        })}
                      />
                      <div className="flex flex-wrap gap-2">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <ChoiceChip
                            key={n}
                            selected={
                              (watch(giConfig.starRatingField) || "5") ===
                              String(n)
                            }
                            onClick={() =>
                              setValue(giConfig.starRatingField, String(n), {
                                shouldValidate: true,
                              })
                            }
                          >
                            {n} Star{n > 1 ? "s" : ""}
                          </ChoiceChip>
                        ))}
                      </div>
                      {errors[giConfig.starRatingField] && (
                        <p className="text-sm text-red-500">
                          {errors[giConfig.starRatingField].message}
                        </p>
                      )}
                    </div>
                  )}
                </FormCard>
              )}

              <FormCard
                icon={PenLine}
                title="Name and description"
                desc={`The first things buyers read about your ${kindName.toLowerCase()}.`}
              >
                {/* Product Name – validation from getValidationSchema (bxi parity) */}
                <div className="grid grid-cols-[minmax(0,1fr)] gap-2">
                  <Label htmlFor="productName">
                    {isVoucherCategory
                      ? "Voucher Name"
                      : isRealEstate
                        ? "Property Name"
                        : "Product Name"}{" "}
                    <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="productName"
                    placeholder={
                      isVoucherCategory
                        ? "Enter Voucher Name"
                        : isRealEstate
                          ? "Enter Property Name"
                          : "Enter Product Name"
                    }
                    {...register(
                      "productName",
                      (() => {
                        const p = valSchema?.productname;
                        if (!p)
                          return { required: `${kindName} name is required` };
                        const r = {};
                        if (p.required)
                          r.required = p.min
                            ? `${kindName} name must be at least ${p.min} characters`
                            : `${kindName} name is required`;
                        if (p.min)
                          r.minLength = {
                            value: p.min,
                            message: `${kindName} name must be at least ${p.min} characters`,
                          };
                        if (p.max)
                          r.maxLength = {
                            value: p.max,
                            message: `${kindName} name must be at most ${p.max} characters`,
                          };
                        return r;
                      })(),
                    )}
                    className={errors.productName ? "border-red-500" : ""}
                    data-testid="input-product-name"
                  />
                  <FieldNote
                    error={errors.productName}
                    min={valSchema?.productname?.min}
                    count={countLetters(watchedProductName)}
                    max={50}
                  />
                </div>

                {/* Subtitle – shown when config.hasSubtitle; validation from getValidationSchema */}
                {giConfig.hasSubtitle && (
                  <div className="grid grid-cols-[minmax(0,1fr)] gap-2">
                    <Label htmlFor="productSubtitle">
                      {isVoucherCategory
                        ? "Voucher Subtitle"
                        : isRealEstate
                          ? "Property Subtitle"
                          : "Product Subtitle"}{" "}
                      <span className="text-red-500">*</span>
                    </Label>
                    <Input
                      id="productSubtitle"
                      placeholder={
                        isVoucherCategory
                          ? "Enter Voucher Subtitle"
                          : isRealEstate
                            ? "Enter Property Subtitle"
                            : "Enter Product Subtitle"
                      }
                      {...register(
                        "productSubtitle",
                        (() => {
                          const p = valSchema?.productsubtitle;
                          if (!p)
                            return {
                              required: `${kindName} subtitle is required`,
                              minLength: 10,
                              maxLength: 75,
                            };
                          const r = {};
                          if (p.required)
                            r.required = p.min
                              ? `${kindName} subtitle must be at least ${p.min} characters`
                              : `${kindName} subtitle is required`;
                          if (p.min)
                            r.minLength = {
                              value: p.min,
                              message: `${kindName} subtitle must be at least ${p.min} characters`,
                            };
                          if (p.max)
                            r.maxLength = {
                              value: p.max,
                              message: `${kindName} subtitle must be at most ${p.max} characters`,
                            };
                          return r;
                        })(),
                      )}
                      className={errors.productSubtitle ? "border-red-500" : ""}
                    />
                    <FieldNote
                      error={errors.productSubtitle}
                      min={valSchema?.productsubtitle?.min}
                      count={countLetters(watchedProductSubtitle)}
                      max={75}
                    />
                  </div>
                )}

                {/* Listing Type – only for product categories */}

                {/* Description – validation from getValidationSchema (bxi productdescription min/max) */}
                <div className="grid grid-cols-[minmax(0,1fr)] gap-2">
                  <Label htmlFor="description">
                    {isVoucherCategory ? "Voucher Description" : "Description"}{" "}
                    <span className="text-red-500">*</span>
                  </Label>
                  <Textarea
                    id="description"
                    placeholder={`Describe your ${kindName.toLowerCase()}...`}
                    rows={5}
                    {...register(
                      "description",
                      (() => {
                        const p = valSchema?.productdescription;
                        if (!p)
                          return {
                            required: "Description is required",
                            maxLength: {
                              value: 1000,
                              message:
                                "Description cannot exceed 1000 characters",
                            },
                          };
                        const r = {};
                        if (p.required)
                          r.required = p.min
                            ? `Description must be at least ${p.min} characters`
                            : "Description is required";
                        if (p.min)
                          r.minLength = {
                            value: p.min,
                            message: `Description must be at least ${p.min} characters`,
                          };
                        if (p.max)
                          r.maxLength = {
                            value: p.max,
                            message: `Description cannot exceed ${p.max} characters`,
                          };
                        return r;
                      })(),
                    )}
                    className={errors.description ? "border-red-500" : ""}
                    data-testid="input-description"
                  />
                  <FieldNote
                    error={errors.description}
                    min={valSchema?.productdescription?.min}
                    count={countLetters(watchedDescription)}
                    max={1000}
                  />
                </div>
              </FormCard>

              <FormActionBar stillNeeded={stillNeeded}>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() =>
                    navigate(
                      category === "eeVoucher" ? "/eephysical" : "/sellerhub",
                    )
                  }
                  className={cn(OUTLINE_BUTTON, "px-3 sm:px-5")}
                  aria-label="Back to Seller Hub"
                  data-testid="btn-back"
                >
                  <ArrowLeft className="w-4 h-4 mr-2" />
                  <span>
                    Back<span className="hidden sm:inline"> to Seller Hub</span>
                  </span>
                </Button>
                <Button
                  type="submit"
                  disabled={isSubmitting || stillNeeded.length > 0}
                  className={cn(
                    PRIMARY_BUTTON,
                    "flex-1 px-3 sm:min-w-[180px] sm:flex-none sm:px-6",
                  )}
                  data-testid="btn-save-next"
                >
                  {isSubmitting ? "Saving..." : "Save & Next"}
                  <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
              </FormActionBar>
            </form>
          </main>
        </div>
      </div>
    </div>
  );
};

// Product Information Step – category-specific fields via config
const PRODUCT_FEATURE_MIN = 5;
const PRODUCT_FEATURE_MAX = 20;

/** 0% is a real rate, so only a missing one falls back to 18. */
const toGstRate = (value) => {
  const rate = Number(value);
  return value === "" || value == null || Number.isNaN(rate) ? 18 : rate;
};

const CLOTHING_SIZES = ["XS", "S", "M", "L", "XL", "XXL", "XXXL", "XXXXL"];
const US_SHOE_SIZES = [
  30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48,
  49, 50,
];
const UK_SHOE_SIZES = [
  2.5, 3, 3.5, 4, 4.5, 5, 5.5, 6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10, 10.5, 11,
  11.5,
];
const EU_SHOE_SIZES = [35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48];
const inferSelectedSizeFromVariation = (row, options = []) => {
  if (!row) return "";
  if (row.ShoeSize) return "Shoes Size";

  const rawSize = String(row.ProductSize || "").trim();
  const normalized = rawSize.toLowerCase();

  // Priority 1: direct match of ProductSize against known options (e.g. "GSM", "Weight")
  if (rawSize) {
    const directMatch = options.find(
      (opt) => String(opt).toLowerCase() === normalized,
    );
    if (directMatch) return directMatch;
  }

  // Priority 2: infer from L/W/H/Weight fields only when no ProductSize option matched,
  // so stale dimension fields from legacy variants don't override the actual dimension.
  if (row.Length && row.Height && row.Width) return "Length x Height x Width";
  if (row.Length && row.Height) return "Length x Height";
  if (row.Length) return "Length";
  if (row.Weight) return "Weight";

  if (!rawSize) return "";

  // Priority 3: heuristic inference from ProductSize string
  if (
    options.includes("Custom Size") &&
    !row.ShoeSize &&
    !(row.Length || row.Height || row.Width || row.Weight)
  ) {
    const mu = String(row.MeasurementUnit || "").trim();
    const parts = rawSize.split(/\s+/).filter(Boolean);
    if (mu && parts.length >= 2 && parts[parts.length - 1] === mu) {
      return "Custom Size";
    }
  }
  if (
    normalized.includes("ml") ||
    normalized.includes("cl") ||
    normalized.endsWith("l")
  )
    return "Volume";
  if (
    normalized.includes("kg") ||
    normalized.includes(" g") ||
    normalized.includes("lb")
  )
    return "Weight";
  return "";
};

const formatVariationSize = (row) => {
  if (!row) return "";
  // `MeasurementUnit` is shared across size types. For shoe sizes, default to US.
  // For length-based sizes, default to cm.
  const defaultUnit = row.ShoeSize ? "US" : "cm";
  const unit = String(row.MeasurementUnit || defaultUnit).trim();
  if (row.ShoeSize) return `${row.ShoeSize} (${unit || "US"})`;
  if (row.Length && row.Height && row.Width)
    return `${row.Length} x ${row.Height} x ${row.Width} ${unit}`.trim();
  if (row.Length && row.Height)
    return `${row.Length} x ${row.Height} ${unit}`.trim();
  if (row.Length) return `${row.Length} ${unit}`.trim();
  if (row.Weight) return `${row.Weight} ${unit || "kg"}`.trim();
  return row.ProductSize || "";
};

const isOtherFeatureOption = (value) => {
  const normalized = String(value || "")
    .trim()
    .toLowerCase();
  return normalized === "other" || normalized === "others";
};

export const ProductInfo = ({ category }) => {
  useScrollToTopOnStepEnter();
  const [productInfoOpen, setProductInfoOpen] = useState(false);
  const [hsnInfoOpen, setHsnInfoOpen] = useState(false);
  const [gstInfoOpen, setGstInfoOpen] = useState(false);
  const [mrpInfoOpen, setMrpInfoOpen] = useState(false);
  const [discountedMrpInfoOpen, setDiscountedMrpInfoOpen] = useState(false);
  const navigate = useNavigate();
  const { id } = useParams();
  const location = useLocation();
  const { company: authCompany, isAdmin } = useAuthUser();
  const requiredHsnLength = useMemo(
    () => (isAdmin ? null : getRequiredHsnDigitLength(authCompany)),
    [isAdmin, authCompany],
  );
  const hsnMaxLength = useMemo(
    () => getHsnInputMaxLength({ isAdmin, company: authCompany }),
    [isAdmin, authCompany],
  );
  const hsnValidateOpts = useMemo(
    () => (isAdmin ? { isAdmin: true } : { requiredLength: requiredHsnLength }),
    [isAdmin, requiredHsnLength],
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [featureOptions, setFeatureOptions] = useState([]);
  const [featuresLoading, setFeaturesLoading] = useState(false);
  const [featureList, setFeatureList] = useState([]);
  const [selectedFeature, setSelectedFeature] = useState("");
  const [featureDescription, setFeatureDescription] = useState("");
  const [locationDetails, setLocationDetails] = useState({
    region: "",
    state: "",
    city: "",
    landmark: "",
    pincode: "",
  });
  const [cityArray, setCityArray] = useState([]);
  const pincodeLookupRequestRef = useRef(0);
  const [otherCosts, setOtherCosts] = useState([]);
  const [otherCostForm, setOtherCostForm] = useState({
    AdCostApplicableOn: "All",
    CostPrice: "",
    currencyType: "₹",
    AdCostHSN: "",
    AdCostGST: 18,
    ReasonOfCost: "",
  });
  const [editOtherCostIndex, setEditOtherCostIndex] = useState(null);
  const [productsVariations, setProductsVariations] = useState([]);
  const [productData, setProductData] = useState(null);
  const descriptionRef = useRef(null);
  const isVoucherCategory = category?.endsWith?.("Voucher");
  const isRealEstate = category === "realestate";
  const [realEstateDetails, setRealEstateDetails] = useState(() =>
    normalizeRealEstateDetails(),
  );
  const voucherJourneyType = isVoucherCategory
    ? getVoucherJourneyTypeFromStorage()
    : null;
  const isOfferSpecificVoucher =
    voucherJourneyType === VOUCHER_JOURNEY_TYPE.OFFER_SPECIFIC;
  const shouldUseDiscountedPrice = !isVoucherCategory;

  // Manufacturing & Expiry Dates
  const [manufacturingDate, setManufacturingDate] = useState(null);
  const manufacturingDateInputRef = useRef(null);
  const [hasExpiryDate, setHasExpiryDate] = useState(false);
  const [expiryDate, setExpiryDate] = useState(null);
  const expiryDateInputRef = useRef(null);

  // Variation edit state
  const [editVariationIndex, setEditVariationIndex] = useState(null);
  // The variant and cost forms fold away once something is saved.
  const [addingVariant, setAddingVariant] = useState(false);
  const [addingCost, setAddingCost] = useState(false);
  const variantFormRef = useRef(null);
  const variantFormOpen =
    addingVariant ||
    editVariationIndex !== null ||
    productsVariations.length === 0;
  useEffect(() => {
    if (addingVariant || editVariationIndex !== null) {
      variantFormRef.current?.scrollIntoView({
        block: "start",
        behavior: "smooth",
      });
    }
  }, [addingVariant, editVariationIndex]);

  // Tags (voucher categories)
  const [tags, setTags] = useState([]);
  const [tagInput, setTagInput] = useState("");

  // Airline voucher fields
  const [fromLocation, setFromLocation] = useState("");
  const [destinationLocation, setDestinationLocation] = useState("");
  const [redeemedValue, setRedeemedValue] = useState("");

  // Mobility Registration Details (managed by react-hook-form)

  const piConfig = getProductInfoConfig(category);
  const requiresProductId = piConfig.hasProductId && !isVoucherCategory;
  const VARIATION_DRAFT_FIELDS = [
    "productIdType",
    "variantName",
    "price",
    "discountedPrice",
    "hsn",
    "minOrderQty",
    "maxOrderQty",
    "length",
    "width",
    "height",
    "weight",
    "volume",
    "sizeValue",
    "shoeSize",
    "sampleAvailability",
    "priceOfSample",
    "flavor",
    "offeringType",
    "dateOfEvent",
    "selectedSize",
    "productColor",
  ];
  const voucherPiConfig = isVoucherCategory
    ? getVoucherProductInfoConfig(category)
    : null;
  const activeVoucherConfig =
    isVoucherCategory && isOfferSpecificVoucher ? voucherPiConfig : null;
  // EE: Date of the Event only when user chose "Events" on eephysical (bxi-dashboard parity)
  const showDateOfEvent =
    activeVoucherConfig?.extraVariantColumn === "dateOfEvent" &&
    (category !== "eeVoucher" ||
      (typeof localStorage !== "undefined" &&
        localStorage.getItem("eevoucherdata") === "event"));
  const { prev: prevStepPath, next: nextStepPath } = getPrevNextStepPaths(
    category,
    "productInfo",
    location?.pathname,
  );
  const prevPath = prevStepPath || "general-info";
  const nextPath = nextStepPath || "tech-info";

  const effectiveSizeOptions = isVoucherCategory
    ? activeVoucherConfig?.sizeOptions || []
    : piConfig.sizeOptions || [];
  const hasSizeOptions =
    effectiveSizeOptions.length > 0 && category !== "restaurant";
  const showProductColor = !isVoucherCategory && !!piConfig.hasColorPicker;

  const getSizeUnitOptions = (sizeType) => {
    if (!sizeType)
      return ["in", "cm", "mm", "m", "km", "ft", "yd", "mi", "nmi"];

    const normalized = sizeType.toLowerCase();
    if (normalized.includes("weight")) {
      return ["oz", "g", "kg", "lb", "l", "ml", "cu ft"];
    }
    if (sizeType === "GSM") {
      return ["gsm"];
    }
    if (normalized.includes("battery")) {
      return ["mAh", "Ah", "Kwh"];
    }
    if (normalized.includes("power")) {
      return ["W", "KW", "HP", "V", "A"];
    }
    if (normalized.includes("volume") || normalized.includes("capacity")) {
      return [
        "in",
        "cm",
        "oz",
        "g",
        "gb",
        "tb",
        "lb",
        "kg",
        "mah",
        "w",
        "pixels",
        "hz",
        "db",
      ];
    }
    if (normalized.includes("calorie")) {
      return ["kcal", "kJ", "cal"];
    }
    if (normalized.includes("nutritional")) {
      return ["g", "mg", "kcal"];
    }
    if (normalized.includes("shelf life") || normalized.includes("shelflife")) {
      return ["Days", "Months", "Years"];
    }
    if (
      normalized.includes("temprature") ||
      normalized.includes("temperature") ||
      normalized.includes("temp")
    ) {
      return ["°C", "°F", "K"];
    }
    // Default for length/style dimensions
    return ["in", "cm", "mm", "m", "km", "ft", "yd", "mi", "nmi"];
  };
  const formatIndianCurrencyInput = (rawValue) => {
    const cleaned = String(rawValue || "")
      .replace(/,/g, "")
      .replace(/[^\d.]/g, "");
    const [integerPartRaw, ...rest] = cleaned.split(".");
    const decimalPart = rest.join("").slice(0, 2);
    const normalizedInt = integerPartRaw
      ? integerPartRaw.replace(/^0+(?=\d)/, "")
      : "";
    const formattedInt = normalizedInt
      ? new Intl.NumberFormat("en-IN").format(Number(normalizedInt))
      : "";
    if (decimalPart.length > 0) return `${formattedInt || "0"}.${decimalPart}`;
    return formattedInt;
  };
  const handleIndianCurrencyChange = (field, value) => {
    setValue(field, formatIndianCurrencyInput(value), {
      shouldDirty: true,
      shouldValidate: true,
    });
  };

  const hasHsn = piConfig.commonFields?.includes?.("hsn") ?? true;

  const hasSampleCheckbox = !isVoucherCategory && !isRealEstate;
  const hasGenderInProductInfo = isVoucherCategory
    ? voucherPiConfig?.hasGender || false
    : ["lifestyle", "others", "lifestyleVoucher"].includes(category);
  const hasFeatures = isVoucherCategory
    ? !!getFeatureEndpoint(category)
    : !isRealEstate;
  const hasOtherCosts = true;
  const hasLocationDetails = !isVoucherCategory;
  const hasManufacturingDates = !isVoucherCategory;
  const hasVariationButton = true;
  const featureEndpoint = getFeatureEndpoint(category);
  const tiConfig = getTechInfoConfig(category);
  const featureNameField =
    tiConfig?.featureNameField || "SampleLifestyleFeature";

  useEffect(() => {
    if (!hasFeatures || !featureEndpoint) return;
    const fetchFeatures = async () => {
      setFeaturesLoading(true);
      try {
        const res = await api.get(featureEndpoint);
        const root = res?.data?.data ?? res?.data?.body ?? res?.data;
        const list = Array.isArray(root) ? root : root?.data ? root.data : [];
        let opts = list
          .map((item) => {
            const label =
              item?.[featureNameField] ||
              item?.name ||
              item?.value ||
              item?.FmcgproductinfoType ||
              item?.OtherFeature ||
              item?.OfficesupplyFeature ||
              item?.TextileFeature;
            return label ? { label, value: label } : null;
          })
          .filter(Boolean);
        if (category === "qsrVoucher") {
          const hardcoded = QSR_HARDCODED_FEATURES.map((f) => ({
            label: f,
            value: f,
          }));
          const existing = new Set(opts.map((o) => o.value));
          opts = [...opts, ...hardcoded.filter((h) => !existing.has(h.value))];
        }
        opts.sort((a, b) => a.label.localeCompare(b.label));
        setFeatureOptions(opts);
      } catch {
        if (category === "qsrVoucher") {
          setFeatureOptions(
            QSR_HARDCODED_FEATURES.map((f) => ({ label: f, value: f })),
          );
        } else {
          setFeatureOptions([]);
        }
      } finally {
        setFeaturesLoading(false);
      }
    };
    void fetchFeatures();
  }, [category, hasFeatures, featureEndpoint, featureNameField]);

  useEffect(() => {
    if (locationDetails.state && StateData?.length) {
      const baseCities = getCitiesForState(locationDetails.state, StateData);
      setCityArray(buildCitySelectOptions(baseCities, locationDetails.city));
    } else {
      setCityArray([]);
    }
  }, [locationDetails.state, locationDetails.city]);

  useEffect(() => {
    if (selectedFeature) {
      descriptionRef.current.focus();
    }
  }, []);

  const handlePincodeLookup = async (pincode) => {
    const digits = String(pincode || "").replace(/\D/g, "");
    if (digits.length !== 6) return;
    const requestId = ++pincodeLookupRequestRef.current;
    try {
      const resolved = await resolveLocationFromPincode(digits, {
        StateData,
        STATE_REGION_MAP,
      });
      // Ignore an older response if the user has entered a different pincode
      // while this lookup was still in flight.
      if (requestId !== pincodeLookupRequestRef.current) return;
      if (!resolved) {
        toast.error("Invalid pincode or no data found");
        return;
      }
      if (resolved.unmatchedState) {
        toast.warning(
          `State "${resolved.unmatchedState}" not found. Please select manually.`,
        );
        return;
      }
      setLocationDetails((prev) => ({
        ...prev,
        pincode: digits,
        region: resolved.region || "North",
        state: resolved.state,
        city: resolved.city,
        landmark: resolved.landmark || prev.landmark,
      }));
      setCityArray(resolved.cityOptions || []);
      toast.success("Location auto-filled!");
    } catch {
      if (requestId !== pincodeLookupRequestRef.current) return;
      toast.error("Failed to fetch location data");
    }
  };

  const handleAddFeature = () => {
    const featureToAdd = selectedFeature || featureDescription?.trim();
    if (!featureToAdd) {
      toast.error("Please select a feature or enter a custom feature name");
      return;
    }
    if (featureList.length >= PRODUCT_FEATURE_MAX) {
      toast.error(`Maximum ${PRODUCT_FEATURE_MAX} features allowed`);
      return;
    }
    if (
      !isOtherFeatureOption(featureToAdd) &&
      featureList.some((f) => f.name === featureToAdd)
    ) {
      toast.error("This feature is already added");
      return;
    }
    const desc = featureDescription?.trim() || featureToAdd;
    if (desc.length > 75) {
      toast.error("Feature description cannot exceed 75 characters");
      return;
    }
    setFeatureList((prev) => [
      ...prev,
      { name: featureToAdd, description: desc },
    ]);
    setSelectedFeature("");
    setFeatureDescription("");
  };

  const handleRemoveFeature = (idx) => {
    setFeatureList((prev) => prev.filter((_, i) => i !== idx));
  };

  const emptyOtherCostForm = {
    AdCostApplicableOn: "All",
    CostPrice: "",
    currencyType: "₹",
    AdCostHSN: "",
    AdCostGST: 18,
    ReasonOfCost: "",
  };

  const handleAddOtherCost = () => {
    const cp =
      Number.parseFloat(String(otherCostForm.CostPrice).replace(/,/g, "")) || 0;
    if (cp <= 0) {
      toast.error("Cost price must be greater than 0");
      return;
    }
    if (!otherCostForm.ReasonOfCost?.trim()) {
      toast.error("Reason of cost is required");
      return;
    }
    const reason = otherCostForm.ReasonOfCost?.trim() || "";
    if (reason.length > 75) {
      toast.error("Reason of cost cannot exceed 75 characters");
      return;
    }
    const hsnCheck = validateListingHsn(
      otherCostForm.AdCostHSN,
      hsnValidateOpts,
    );
    if (!hsnCheck.ok) {
      toast.error(hsnCheck.message);
      return;
    }
    const payload = {
      AdCostApplicableOn: otherCostForm.AdCostApplicableOn || "All",
      CostPrice: cp,
      currencyType: otherCostForm.currencyType || "₹",
      AdCostHSN: hsnCheck.value,
      AdCostGST: toGstRate(otherCostForm.AdCostGST),
      ReasonOfCost: otherCostForm.ReasonOfCost?.trim() || "",
    };
    const wasEdit = editOtherCostIndex !== null;
    if (wasEdit) {
      setOtherCosts((prev) =>
        prev.map((row, i) => (i === editOtherCostIndex ? payload : row)),
      );
      setEditOtherCostIndex(null);
      toast.success("Additional cost updated");
    } else {
      setOtherCosts((prev) => [...prev, payload]);
      toast.success("Additional cost added");
    }
    setOtherCostForm({ ...emptyOtherCostForm });
    setAddingCost(false);
  };

  const handleEditOtherCost = (idx) => {
    const row = otherCosts[idx];
    if (!row) return;
    setOtherCostForm({
      AdCostApplicableOn: row.AdCostApplicableOn || "All",
      CostPrice: row.CostPrice ?? "",
      currencyType: row.currencyType || "₹",
      AdCostHSN: row.AdCostHSN || "",
      AdCostGST: toGstRate(row.AdCostGST),
      ReasonOfCost: row.ReasonOfCost || "",
    });
    setEditOtherCostIndex(idx);
  };

  const handleRemoveOtherCost = (idx) => {
    setOtherCosts((prev) => prev.filter((_, i) => i !== idx));
    setEditOtherCostIndex((prev) => {
      if (prev === null) return null;
      if (prev === idx) return null;
      if (prev > idx) return prev - 1;
      return prev;
    });
  };

  const handleAddVariation = () => {
    const d = getValues();
    if (
      isRealEstate &&
      editVariationIndex === null &&
      productsVariations.length >= 1
    ) {
      toast.error("A property listing uses one price row");
      return;
    }
    const price =
      Number.parseFloat(String(d.price || 0).replace(/,/g, "")) || 0;
    const discountedPrice = shouldUseDiscountedPrice
      ? Number.parseFloat(String(d.discountedPrice || 0).replace(/,/g, "")) || 0
      : price;
    if (hasSizeOptions && !d.selectedSize) {
      setError("selectedSize", {
        type: "required",
        message: "Please select at least one dimension/description option.",
      });
      toast.error("Please select at least one dimension/description option.");
      return;
    }
    if (price <= 0) {
      toast.error("MRP is required and must be greater than 0");
      return;
    }
    if (shouldUseDiscountedPrice && discountedPrice <= 0) {
      toast.error("Discounted MRP is required and must be greater than 0");
      return;
    }
    if (hasHsn && !(isRealEstate && !String(d.hsn || "").trim())) {
      const hsnCheck = validateListingHsn(d.hsn, hsnValidateOpts);
      if (!hsnCheck.ok) {
        toast.error(hsnCheck.message);
        return;
      }
      const firstHsn = String(productsVariations[0]?.HSN ?? "").trim();
      if (productsVariations.length >= 1) {
        if (editVariationIndex === null || editVariationIndex > 0) {
          if (firstHsn && hsnCheck.value !== firstHsn) {
            toast.error("HSN code must be the same for all variants");
            return;
          }
        }
      }
      d.hsn = hsnCheck.value;
    }
    const chosenGst = String(d.gst ?? "18");
    if (!isAllowedListingGstRate(chosenGst)) {
      toast.error("Please select a valid GST rate");
      return;
    }
    const firstGst = String(productsVariations[0]?.GST ?? "");
    if (productsVariations.length >= 1) {
      if (editVariationIndex === null || editVariationIndex > 0) {
        if (firstGst === "0" && chosenGst !== "0") {
          toast.error(
            "GST must be 0% for all variants when the first variant is 0%.",
          );
          return;
        }
        if (firstGst !== "0" && firstGst !== "" && chosenGst === "0") {
          toast.error(
            "GST cannot be 0% when the first variant uses a non-zero rate.",
          );
          return;
        }
      }
      if (editVariationIndex === 0) {
        const others = productsVariations.slice(1);
        if (chosenGst === "0" && others.some((r) => String(r.GST) !== "0")) {
          toast.error(
            "Set all other variants to 0% GST, or remove them, before the first variant can be 0%.",
          );
          return;
        }
        if (chosenGst !== "0" && others.some((r) => String(r.GST) === "0")) {
          toast.error(
            "Update or remove variants that use 0% GST before the first variant can use a non-zero rate.",
          );
          return;
        }
      }
    }
    if (d.selectedSize === "Shoes Size" && !d.shoeSize) {
      toast.error("Please select a shoe size");
      return;
    }
    if (d.selectedSize === "Volume" && !d.volume) {
      toast.error("Please enter volume");
      return;
    }
    if (d.selectedSize === "Custom Size" && !String(d.sizeValue || "").trim()) {
      toast.error("Please enter a custom size or description");
      return;
    }
    let productSize = d.selectedSize || "";
    let measurementUnit = d.sizeUnit || "cm";
    let shoeSize = "";
    if (d.selectedSize === "Shoes Size" && d.shoeSize) {
      shoeSize = String(d.shoeSize);
      measurementUnit = d.shoeMeasurementUnit || "US";
      productSize = shoeSize;
    } else if (CLOTHING_SIZES.includes(d.selectedSize)) {
      productSize = d.selectedSize;
    } else if (d.selectedSize === "Volume" && d.volume) {
      productSize = `${d.volume}${d.sizeUnit || "L"}`;
    } else if (d.selectedSize === "Custom Size") {
      const v = String(d.sizeValue || "").trim();
      const u = String(d.sizeUnit || "").trim();
      productSize = u ? `${v} ${u}` : v;
      measurementUnit = u || "cm";
    } else if (d.selectedSize && d.sizeValue) {
      productSize = `${d.sizeValue}${d.sizeUnit || "cm"}`;
    } else if (d.selectedSize) {
      productSize = d.selectedSize;
    }

    if (shouldUseDiscountedPrice && discountedPrice > price) {
      toast.error("Discounted MRP cannot be greater than MRP");
      return;
    }
    const minQty = isRealEstate ? 1 : Number.parseInt(d.minOrderQty, 10);
    const maxQty = isRealEstate ? 1 : Number.parseInt(d.maxOrderQty, 10);
    if (!Number.isFinite(minQty) || minQty < 1) {
      toast.error("Minimum Order Quantity must be greater than 0");
      return;
    }
    if (!Number.isFinite(maxQty) || maxQty < 1) {
      toast.error("Maximum Order Quantity must be greater than 0");
      return;
    }
    if (minQty > maxQty) {
      toast.error(
        "Min Order Quantity cannot be greater than Max Order Quantity",
      );
      return;
    }
    const variantNameTrimmed = isRealEstate
      ? String(d.variantName || "Property").trim() || "Property"
      : String(d.variantName ?? "").trim();
    if (!variantNameTrimmed) {
      toast.error("Variant name is required");
      return;
    }
    if (variantNameTrimmed.length > 120) {
      toast.error("Variant name must be 120 characters or less");
      return;
    }

    const productIdTrimmed = String(d.productIdType ?? "").trim();
    if (requiresProductId && !productIdTrimmed) {
      setError("productIdType", {
        type: "required",
        message: "Product Id is required",
      });
      toast.error("Product Id is required");
      return;
    }
    if (requiresProductId) {
      clearErrors("productIdType");
    }

    const wantsSample = !!d.isSample;
    const sampleQty = wantsSample
      ? Number.parseInt(d.sampleAvailability, 10)
      : 0;
    const samplePrice = wantsSample
      ? Number.parseFloat(String(d.priceOfSample || 0).replace(/,/g, ""))
      : 0;
    if (wantsSample) {
      if (!Number.isFinite(sampleQty) || sampleQty <= 0) {
        toast.error("Sample quantity must be greater than 0");
        return;
      }
      if (!Number.isFinite(samplePrice) || samplePrice <= 0) {
        toast.error("Sample price must be greater than 0");
        return;
      }
    }
    const extraCol = activeVoucherConfig?.extraVariantColumn;
    const existingRow =
      editVariationIndex !== null
        ? productsVariations[editVariationIndex]
        : null;
    const variation = {
      ...(existingRow?._id ? { _id: existingRow._id } : {}),
      VariantName: variantNameTrimmed,
      PricePerUnit: price,
      ...(isRealEstate ? { ProductQuantity: 1 } : {}),
      ...(shouldUseDiscountedPrice ? { DiscountedPrice: discountedPrice } : {}),
      MinOrderQuantity: minQty,
      MaxOrderQuantity: maxQty,
      GST: String(d.gst || "18"),
      ...(isRealEstate && !String(d.hsn || "").trim()
        ? {}
        : { HSN: d.hsn || "" }),
      ProductSize: productSize,

      ...(requiresProductId ? { ProductIdType: productIdTrimmed } : {}),
      Length: ["Length", "Length x Height", "Length x Height x Width"].includes(
        d.selectedSize,
      )
        ? d.length || ""
        : "",
      Width: d.selectedSize === "Length x Height x Width" ? d.width || "" : "",
      Height: ["Length x Height", "Length x Height x Width"].includes(
        d.selectedSize,
      )
        ? d.height || ""
        : "",
      Weight: d.selectedSize === "Weight" ? d.weight || "" : "",
      MeasurementUnit: measurementUnit,
      ...(wantsSample && {
        SampleQty: sampleQty,
        SamplePrice: samplePrice,
      }),
      ...(shoeSize && { ShoeSize: shoeSize }),
      ...(showProductColor
        ? { ProductColor: String(d.productColor || "").trim() }
        : {}),
      ...(isVoucherCategory && {
        validityOfVoucherValue: d.validityOfVoucherValue ?? 12,
        validityOfVoucherUnit: d.validityOfVoucherUnit || "Months",
      }),
      ...(extraCol === "flavor" && { Flavor: d.flavor || "" }),
      ...(extraCol === "offeringType" && {
        OfferingType: d.offeringType || "",
      }),
      ...(extraCol === "dateOfEvent" &&
        (category !== "eeVoucher" ||
          (typeof localStorage !== "undefined" &&
            localStorage.getItem("eevoucherdata") === "event")) && {
          DateOfTheEvent: d.dateOfEvent || "",
        }),
    };
    if (editVariationIndex !== null) {
      setProductsVariations((prev) => {
        const next = prev.map((row, i) =>
          i === editVariationIndex ? variation : row,
        );
        if (hasHsn && editVariationIndex === 0) {
          const syncedHsn = String(variation.HSN || "").trim();
          return next.map((row, i) =>
            i === 0 ? row : { ...row, HSN: syncedHsn },
          );
        }
        return next;
      });
      setEditVariationIndex(null);
      toast.success("Variation updated");
      setAddingVariant(false);
    } else {
      setProductsVariations((prev) => [...prev, variation]);
      toast.success("Variation added");
      setAddingVariant(false);
    }
    // Size requirement is satisfied once at least one variation exists.
    clearErrors(["selectedSize", ...VARIATION_DRAFT_FIELDS]);
    setValue("price", "");
    setValue("discountedPrice", "");
    setValue("productIdType", "");
    setValue("length", "");
    setValue("width", "");
    setValue("height", "");
    setValue("weight", "");
    setValue("sizeValue", "");
    setValue("volume", "");
    setValue("shoeSize", "");
    setValue("minOrderQty", "");
    if (isVoucherCategory) {
      setValue("maxOrderQty", "");
      clearErrors(["maxOrderQty"]);
    } else {
      setValue("maxOrderQty", "");
    }
    setValue("gst", "");
    // HSN must stay identical across variants — keep the shared code filled for the next row.
    if (hasHsn) {
      const sharedHsn =
        editVariationIndex === 0
          ? String(variation.HSN || "")
          : String(productsVariations[0]?.HSN || variation.HSN || "");
      setValue("hsn", sharedHsn);
    } else {
      setValue("hsn", "");
    }
    setValue("productSize", "");
    setValue("measurementUnit", "");
    setValue("flavor", "");
    setValue("offeringType", "");
    setValue("dateOfEvent", "");
    setValue("variantName", "");
    setValue("productColor", "");
    // Keep size selection & unit fixed once variants exist (BXI Frontend parity).
    // Don't reset sizeUnit to 'cm' unconditionally — re-derive from the locked dimension
    // so subsequent variants keep the correct unit (e.g. 'gsm' for GSM, 'kg' for Weight).
    const lockedSize = (getValues("selectedSize") || "").toLowerCase();
    if (lockedSize.includes("weight") || lockedSize === "gsm") {
      setValue("sizeUnit", lockedSize === "gsm" ? "gsm" : "kg");
    } else if (lockedSize.includes("battery") || lockedSize.includes("power")) {
      setValue("sizeUnit", lockedSize.includes("battery") ? "mAh" : "W");
    } else if (
      lockedSize.includes("volume") ||
      lockedSize.includes("capacity")
    ) {
      setValue("sizeUnit", "ml");
    } else if (lockedSize.includes("calorie")) {
      setValue("sizeUnit", "kcal");
    } else if (lockedSize.includes("nutritional")) {
      setValue("sizeUnit", "g");
    } else if (
      lockedSize.includes("shelf life") ||
      lockedSize.includes("shelflife")
    ) {
      setValue("sizeUnit", "Months");
    } else if (
      lockedSize.includes("temprature") ||
      lockedSize.includes("temperature") ||
      lockedSize.includes("temp")
    ) {
      setValue("sizeUnit", "°C");
    } else {
      setValue("sizeUnit", "cm");
    }
    setValue("shoeMeasurementUnit", "US");
    setValue("isSample", false);
    setValue("sampleAvailability", "");
    setValue("priceOfSample", "");
  };

  const handleEditVariation = (idx) => {
    const row = productsVariations[idx];
    if (!row) return;
    setEditVariationIndex(idx);

    setValue("variantName", row.VariantName ?? "");
    setValue("price", row.PricePerUnit ?? "");
    setValue(
      "discountedPrice",
      shouldUseDiscountedPrice ? (row.DiscountedPrice ?? "") : "",
    );
    setValue("gst", String(row.GST ?? "18"));
    setValue("hsn", row.HSN ?? "");
    setValue("minOrderQty", String(row.MinOrderQuantity ?? "1"));
    setValue("maxOrderQty", String(row.MaxOrderQuantity ?? "100"));
    setValue("productIdType", row.ProductIdType ?? "");
    setValue("productColor", row.ProductColor ?? "");

    setValue("isSample", !!(row.SampleQty || row.SamplePrice));
    setValue("sampleAvailability", row.SampleQty ? String(row.SampleQty) : "");
    setValue("priceOfSample", row.SamplePrice ? String(row.SamplePrice) : "");

    // Size/dimensions — use the currently locked dimension if variants exist,
    // so editing doesn't flip the dimension to a wrong type from stale L/W/H/Weight fields.
    const currentLockedSize = getValues("selectedSize");
    const derivedSelectedSize =
      isDimensionSelectionLocked && currentLockedSize
        ? currentLockedSize
        : inferSelectedSizeFromVariation(row, effectiveSizeOptions) ||
          row.ProductSize ||
          "";
    setValue("selectedSize", derivedSelectedSize);

    setValue("length", row.Length ?? "");
    setValue("width", row.Width ?? "");
    setValue("height", row.Height ?? "");
    setValue("weight", row.Weight ?? "");

    if (derivedSelectedSize === "Custom Size") {
      const rawPs = String(row.ProductSize || "").trim();
      const mu = String(row.MeasurementUnit || "").trim();
      const parts = rawPs.split(/\s+/).filter(Boolean);
      if (mu && parts.length >= 2 && parts[parts.length - 1] === mu) {
        setValue("sizeValue", parts.slice(0, -1).join(" "));
        setValue("sizeUnit", mu);
      } else {
        setValue("sizeValue", rawPs);
        setValue("sizeUnit", mu || "cm");
      }
    } else if (
      ![
        "Length",
        "Length x Height",
        "Length x Height x Width",
        "Weight",
        "Shoes Size",
      ].includes(derivedSelectedSize)
    ) {
      const sizeField =
        derivedSelectedSize === "Volume" ? "volume" : "sizeValue";
      // For non-L/W/H/Weight dimensions (e.g. GSM, Battery Capacity), populate sizeValue
      // from ProductSize by stripping the unit suffix if present.
      const rawPs = String(row.ProductSize || "").trim();
      const mu = String(row.MeasurementUnit || "").trim();
      if (mu && rawPs.endsWith(mu)) {
        setValue(sizeField, rawPs.slice(0, -mu.length).trim());
      } else {
        setValue(sizeField, rawPs);
      }
      setValue("sizeUnit", mu || "cm");
    }
    if (row.ShoeSize) {
      setValue("shoeSize", String(row.ShoeSize));
      setValue("shoeMeasurementUnit", row.MeasurementUnit || "US");
    }

    // Voucher fields
    if (isVoucherCategory) {
      setValue(
        "validityOfVoucherValue",
        String(row.validityOfVoucherValue ?? "12"),
      );
      setValue("validityOfVoucherUnit", row.validityOfVoucherUnit || "Months");
    }
    if (activeVoucherConfig?.extraVariantColumn === "flavor")
      setValue("flavor", row.Flavor ?? "");
    if (activeVoucherConfig?.extraVariantColumn === "offeringType")
      setValue("offeringType", row.OfferingType ?? "");
    if (activeVoucherConfig?.extraVariantColumn === "dateOfEvent")
      setValue("dateOfEvent", row.DateOfTheEvent ?? "");
  };

  const handleCancelEdit = () => {
    setEditVariationIndex(null);
    setValue("price", "");
    setValue("discountedPrice", "");
    setValue("productIdType", "");
    setValue("length", "");
    setValue("width", "");
    setValue("height", "");
    setValue("weight", "");
    setValue("sizeValue", "");
    setValue("volume", "");
    setValue("shoeSize", "");
    setValue("minOrderQty", "1");
    if (isVoucherCategory) {
      setValue("maxOrderQty", "1");
      clearErrors(["maxOrderQty"]);
    } else {
      setValue("maxOrderQty", "100");
    }
    setValue("gst", "");
    if (hasHsn) {
      setValue("hsn", String(productsVariations[0]?.HSN ?? "").trim());
    } else {
      setValue("hsn", "");
    }
    setValue("productSize", "");
    setValue("measurementUnit", "");
    setValue("flavor", "");
    setValue("offeringType", "");
    setValue("dateOfEvent", "");
    setValue("variantName", "");
    setValue("productColor", "");
    const lockedSize = (getValues("selectedSize") || "").toLowerCase();
    if (lockedSize.includes("weight") || lockedSize === "gsm") {
      setValue("sizeUnit", lockedSize === "gsm" ? "gsm" : "kg");
    } else if (lockedSize.includes("battery") || lockedSize.includes("power")) {
      setValue("sizeUnit", lockedSize.includes("battery") ? "mAh" : "W");
    } else if (
      lockedSize.includes("volume") ||
      lockedSize.includes("capacity")
    ) {
      setValue("sizeUnit", "ml");
    } else if (lockedSize.includes("calorie")) {
      setValue("sizeUnit", "kcal");
    } else if (lockedSize.includes("nutritional")) {
      setValue("sizeUnit", "g");
    } else if (
      lockedSize.includes("shelf life") ||
      lockedSize.includes("shelflife")
    ) {
      setValue("sizeUnit", "Months");
    } else if (
      lockedSize.includes("temprature") ||
      lockedSize.includes("temperature") ||
      lockedSize.includes("temp")
    ) {
      setValue("sizeUnit", "°C");
    } else {
      setValue("sizeUnit", "cm");
    }
    setValue("shoeMeasurementUnit", "US");
    setValue("isSample", false);
    setValue("sampleAvailability", "");
    setValue("priceOfSample", "");
  };

  const handleRemoveVariation = (idx) => {
    setProductsVariations((prev) => {
      const next = prev.filter((_, i) => i !== idx);
      if (hasHsn) {
        const shared = String(next[0]?.HSN ?? "").trim();
        setValue("hsn", shared);
      }
      return next;
    });
    if (editVariationIndex === idx) {
      setEditVariationIndex(null);
    } else if (editVariationIndex != null && editVariationIndex > idx) {
      setEditVariationIndex(editVariationIndex - 1);
    }
  };

  // Date requirements per category
  const dateRequirements = {
    electronics: { manufacturing: "mandatory", expiry: "optional" },
    fmcg: { manufacturing: "mandatory", expiry: "mandatory" },
    officesupply: { manufacturing: "optional", expiry: "optional" },
    mobility: { manufacturing: "optional", expiry: "optional" },
    restaurant: { manufacturing: "optional", expiry: "optional" },
    others: { manufacturing: "mandatory", expiry: "optional" },
    lifestyle: { manufacturing: "mandatory", expiry: "optional" },
  };
  const currentDateReqs = dateRequirements[category] || {
    manufacturing: "optional",
    expiry: "optional",
  };
  const toInputDateValue = (dateValue) =>
    dateValue instanceof Date && !Number.isNaN(dateValue.getTime())
      ? format(dateValue, "yyyy-MM-dd")
      : "";
  const parseInputDate = (value) => {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ""));
    if (!match) return null;
    const [, yearText, monthText, dayText] = match;
    const year = Number(yearText);
    const month = Number(monthText);
    const day = Number(dayText);
    const parsed = new Date(year, month - 1, day);
    return parsed.getFullYear() === year &&
      parsed.getMonth() === month - 1 &&
      parsed.getDate() === day
      ? parsed
      : null;
  };

  const {
    register,
    formState: { errors },
    setValue,
    watch,
    getValues,
    setError,
    clearErrors,
    trigger,
  } = useForm({
    defaultValues: {
      price: "",
      discountedPrice: "",
      minOrderQty: "",
      gst: "18",
      hsn: "",
      selectedSize: "",
      sizeValue: "",
      sizeUnit: "cm",
      productForm: "Dry",

      productIdType: "",
      length: "",
      width: "",
      height: "",
      weight: "",
      isSample: "",
      gender: "Unisex",
      shoeSize: "",
      shoeMeasurementUnit: "US",
      sampleAvailability: "",
      priceOfSample: "",
      volume: "",
      registrationDetails: "",
      insuranceDetails: "",
      taxesDetails: "",
      validityOfVoucherValue: "12",
      validityOfVoucherUnit: "Months",
      flavor: "",
      offeringType: "",
      dateOfEvent: "",
      variantName: "",
      productColor: "",
    },
  });

  useEffect(() => {
    if (!id) return;
    const fetchProduct = async () => {
      try {
        const res = await productApi.getProductById(id);
        const data = res?.data;
        if (!data) return;

        setProductData(data);

        // Sync local states
        if (data.RealEstateDetails) {
          setRealEstateDetails(
            normalizeRealEstateDetails(data.RealEstateDetails),
          );
        }
        if (data.ProductFeatures && Array.isArray(data.ProductFeatures)) {
          setFeatureList(data.ProductFeatures);
        }
        if (data.OtherCost && Array.isArray(data.OtherCost)) {
          setOtherCosts(
            data.OtherCost.map((oc) => ({
              AdCostApplicableOn: oc.AdCostApplicableOn || "All",
              CostPrice: oc.CostPrice || 0,
              currencyType: oc.currencyType || "₹",
              AdCostHSN: oc.AdCostHSN || "",
              AdCostGST: toGstRate(oc.AdCostGST),
              ReasonOfCost: oc.ReasonOfCost || "",
            })),
          );
        }
        if (data.LocationDetails) {
          setLocationDetails((prev) => ({
            ...prev,
            ...data.LocationDetails,
          }));
        }
        if (
          data.ProductsVariantions &&
          Array.isArray(data.ProductsVariantions)
        ) {
          setProductsVariations(data.ProductsVariantions);
        }
        if (data.ManufacturingDate) {
          const savedManufacturingDate = new Date(data.ManufacturingDate);
          setManufacturingDate(savedManufacturingDate);
          if (manufacturingDateInputRef.current) {
            manufacturingDateInputRef.current.value = format(
              savedManufacturingDate,
              "yyyy-MM-dd",
            );
          }
        }
        if (data.ExpiryDate) {
          const savedExpiryDate = new Date(data.ExpiryDate);
          setExpiryDate(savedExpiryDate);
          if (expiryDateInputRef.current) {
            expiryDateInputRef.current.value = format(
              savedExpiryDate,
              "yyyy-MM-dd",
            );
          }
          setHasExpiryDate(true);
        }

        // Populate registration details from existing data
        if (
          data.RegistrationDetails ||
          data.InsuranceDetails ||
          data.TaxesDetails
        ) {
          setValue("registrationDetails", data.RegistrationDetails || "");
          setValue("insuranceDetails", data.InsuranceDetails || "");
          setValue("taxesDetails", data.TaxesDetails || "");
        }

        if (data.ProductTags && Array.isArray(data.ProductTags)) {
          setTags(data.ProductTags);
        }
        if (data.fromLocation) setFromLocation(data.fromLocation);
        if (data.destinationLocation)
          setDestinationLocation(data.destinationLocation);
        if (data.redeemedValue) setRedeemedValue(data.redeemedValue);

        if (data.Gender) {
          setValue("gender", data.Gender);
        }
        if (data.ProductForm) {
          setValue("productForm", data.ProductForm);
        }
      } catch (error) {
        toast.error("We could not load this listing. Please refresh the page.");
      }
    };
    void fetchProduct();
  }, [id, category, setValue]);

  const isGstChained = useMemo(() => {
    if (editVariationIndex === 0) return false;
    if (productsVariations.length === 0) return false;
    if (editVariationIndex === null && productsVariations.length >= 1)
      return true;
    if (editVariationIndex != null && editVariationIndex > 0) return true;
    return false;
  }, [editVariationIndex, productsVariations]);

  const isHsnChained = useMemo(() => {
    if (!hasHsn) return false;
    if (editVariationIndex === 0) return false;
    if (productsVariations.length === 0) return false;
    if (editVariationIndex === null && productsVariations.length >= 1)
      return true;
    if (editVariationIndex != null && editVariationIndex > 0) return true;
    return false;
  }, [hasHsn, editVariationIndex, productsVariations]);

  const firstVariantGst = useMemo(
    () => String(productsVariations[0]?.GST ?? "18"),
    [productsVariations],
  );

  const firstVariantHsn = useMemo(
    () => String(productsVariations[0]?.HSN ?? "").trim(),
    [productsVariations],
  );

  const gstFormOptions = useMemo(() => {
    if (!isGstChained) return LISTING_GST_RATE_OPTIONS;
    return firstVariantGst === "0" ? ["0"] : LISTING_NON_ZERO_GST_RATE_OPTIONS;
  }, [isGstChained, firstVariantGst]);

  useEffect(() => {
    if (!isGstChained) return;
    if (firstVariantGst === "0") {
      setValue("gst", "0");
      return;
    }
    const cur = getValues("gst");
    if (cur === "0" || cur === "" || cur === undefined) {
      setValue("gst", firstVariantGst);
    }
  }, [
    isGstChained,
    firstVariantGst,
    editVariationIndex,
    setValue,
    getValues,
    productsVariations.length,
  ]);

  useEffect(() => {
    if (!isHsnChained || !firstVariantHsn) return;
    setValue("hsn", firstVariantHsn, {
      shouldDirty: false,
      shouldValidate: true,
    });
  }, [
    isHsnChained,
    firstVariantHsn,
    editVariationIndex,
    setValue,
    productsVariations.length,
  ]);

  const selectedSize = watch("selectedSize");
  const isDimensionSelectionLocked =
    hasSizeOptions && productsVariations.length > 0;

  useEffect(() => {
    // BXI Frontend parity: once one variant exists, keep the selected dimension fixed.
    if (!isDimensionSelectionLocked || selectedSize) return;
    const inferred = inferSelectedSizeFromVariation(
      productsVariations[0],
      effectiveSizeOptions,
    );
    if (inferred) setValue("selectedSize", inferred);
  }, [
    isDimensionSelectionLocked,
    selectedSize,
    productsVariations,
    effectiveSizeOptions,
    setValue,
  ]);

  useEffect(() => {
    if (!selectedSize) return;
    const s = selectedSize.toLowerCase();
    if (s.includes("weight") || s === "gsm") {
      setValue("sizeUnit", s === "gsm" ? "gsm" : "kg");
    } else if (s.includes("battery") || s.includes("power")) {
      setValue("sizeUnit", s.includes("battery") ? "mAh" : "W");
    } else if (s.includes("volume") || s.includes("capacity")) {
      setValue("sizeUnit", "ml");
    } else if (s.includes("calorie")) {
      setValue("sizeUnit", "kcal");
    } else if (s.includes("nutritional")) {
      setValue("sizeUnit", "g");
    } else if (s.includes("shelf life") || s.includes("shelflife")) {
      setValue("sizeUnit", "Months");
    } else if (
      s.includes("temprature") ||
      s.includes("temperature") ||
      s.includes("temp")
    ) {
      setValue("sizeUnit", "°C");
    } else {
      setValue("sizeUnit", "cm");
    }
  }, [selectedSize, setValue]);

  const handleSaveAndNext = async () => {
    if (productsVariations.length > 0) {
      clearErrors(VARIATION_DRAFT_FIELDS);
    }

    const saveFieldsToValidate = [];
    if (
      category === "mobility" &&
      productData?.HasRegistrationProcess === "Yes"
    ) {
      saveFieldsToValidate.push(
        "registrationDetails",
        "insuranceDetails",
        "taxesDetails",
      );
    }
    if (saveFieldsToValidate.length > 0) {
      const ok = await trigger(saveFieldsToValidate);
      if (!ok) return;
    }

    await onSubmit(getValues());
  };

  const onSubmit = async (data) => {
    if (!id) {
      toast.error("Product ID missing. Please start from General Information.");
      return;
    }
    if (productsVariations.length === 0) {
      toast.error(
        isRealEstate
          ? 'Please save the price using "Save price"'
          : 'Please add at least one variation using "Add this variant"',
      );
      return;
    }
    if (
      hasHsn &&
      !(
        isRealEstate &&
        productsVariations.every((row) => !String(row?.HSN || "").trim())
      )
    ) {
      const sharedCheck = validateVariantsShareSameHsn(productsVariations);
      if (!sharedCheck.ok) {
        toast.error(sharedCheck.message);
        return;
      }
      for (let i = 0; i < productsVariations.length; i += 1) {
        const rowCheck = validateListingHsn(
          productsVariations[i]?.HSN,
          hsnValidateOpts,
        );
        if (!rowCheck.ok) {
          toast.error(`Variation ${i + 1}: ${rowCheck.message}`);
          return;
        }
      }
    }
    if (requiresProductId) {
      clearErrors("productIdType");
    }
    if (
      requiresProductId &&
      productsVariations.some((v) => !String(v.ProductIdType ?? "").trim())
    ) {
      toast.error("Each variation must have a Product Id");
      return;
    }
    if (hasFeatures && featureList.length < PRODUCT_FEATURE_MIN) {
      toast.error(
        `Minimum ${PRODUCT_FEATURE_MIN} features required. Add ${PRODUCT_FEATURE_MIN - featureList.length} more.`,
      );
      return;
    }
    if (hasFeatures && featureList.length > PRODUCT_FEATURE_MAX) {
      toast.error(`Maximum ${PRODUCT_FEATURE_MAX} features allowed.`);
      return;
    }
    if (isVoucherCategory && tags.length < 1) {
      toast.error("Please add at least one tag");
      return;
    }

    if (productsVariations.length > 0) {
      clearErrors(["selectedSize"]);
    }
    if (
      hasSizeOptions &&
      productsVariations.length === 0 &&
      !watch("selectedSize")
    ) {
      setError("selectedSize", {
        type: "required",
        message: "Please select at least one dimension/description option.",
      });
      toast.error("Please select at least one dimension/description option.");
      return;
    }

    // Validate Manufacturing Date (mandatory for electronics, fmcg, others)
    if (currentDateReqs.manufacturing === "mandatory" && !manufacturingDate) {
      toast.error("Manufacturing date is required for this category");
      return;
    }

    // Validate Expiry Date (mandatory for FMCG, optional for others if checkbox checked)
    if (category === "fmcg" && !expiryDate) {
      toast.error("Expiry date is required for FMCG products");
      return;
    }
    if (hasExpiryDate && !expiryDate && category !== "fmcg") {
      toast.error(
        "Please select an expiry date or uncheck the expiry date option",
      );
      return;
    }
    if (isRealEstate) {
      const propertyMessage = validateRealEstateProduct(
        realEstateDetails,
        productData?.ProductSubCategoryName,
        locationDetails,
      );
      if (propertyMessage) {
        toast.error(propertyMessage);
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const variants = productsVariations;
      const sampleVariant = variants.find((v) => v.SampleQty || v.SamplePrice);
      const anySample = !!sampleVariant;
      const payload = {
        _id: id,
        ProductUploadStatus: isVoucherCategory
          ? "technicalinformation"
          : "productinformation",
        ProductsVariantions: variants,
        IsSample: anySample,
        ...(anySample && {
          SampleAvailability: sampleVariant.SampleQty || 0,
          PriceOfSample: sampleVariant.SamplePrice || 0,
        }),
        ...(hasGenderInProductInfo && {
          Gender: data.gender,
          gender: data.gender,
        }),
        ...(hasFeatures && { ProductFeatures: featureList }),
        ...(hasOtherCosts && { OtherCost: otherCosts }),
        ...(hasLocationDetails && { LocationDetails: locationDetails }),
        ...(isRealEstate && {
          RealEstateDetails: serializeRealEstateDetails(realEstateDetails),
        }),
        ...(isVoucherCategory && { ProductTags: tags }),
        ...(category === "airlineVoucher" && {
          fromLocation,
          destinationLocation,
          redeemedValue,
        }),
        ...(manufacturingDate && {
          ManufacturingDate: format(manufacturingDate, "yyyy-MM-dd"),
        }),
        ...(!isVoucherCategory && {
          // null clears a date the seller removed.
          ExpiryDate:
            expiryDate && (hasExpiryDate || category === "fmcg")
              ? format(expiryDate, "yyyy-MM-dd")
              : null,
        }),
        ...(category === "fmcg" &&
          data.productForm && { ProductForm: data.productForm }),
        ...(category === "mobility" &&
          productData?.HasRegistrationProcess === "Yes" && {
            RegistrationDetails: data.registrationDetails || "",
            InsuranceDetails: data.insuranceDetails || "",
            TaxesDetails: data.taxesDetails || "",
          }),
      };

      if (isVoucherCategory) {
        const voucherPayload = {
          ...payload,
          id: id,
          ProductUploadStatus: "productinformation",
        };
        await productApi.productMutation(voucherPayload);
      } else {
        await productApi.updateProduct(payload);
      }
      toast.success("Product information saved!");
      void navigate(`/${category}/${nextPath}/${id}`);
    } catch (error) {
      toast.error(
        getApiErrorMessage(
          error,
          error?.message || "Failed to save. Please try again.",
        ),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const toDraftAmount = (value) =>
    Number.parseFloat(String(value || "").replace(/,/g, "")) || 0;
  const draftMrp = toDraftAmount(watch("price"));
  const draftOffer = shouldUseDiscountedPrice
    ? toDraftAmount(watch("discountedPrice"))
    : 0;
  const draftDiscount = Math.round(((draftMrp - draftOffer) / draftMrp) * 100);
  const discountNote =
    !shouldUseDiscountedPrice || !draftMrp || !draftOffer
      ? null
      : draftOffer > draftMrp
        ? { bad: true, text: "This price cannot be more than the first one." }
        : draftDiscount > 0
          ? { text: `Buyers will see ${draftDiscount}% off` }
          : null;

  const missingFeatures = hasFeatures
    ? PRODUCT_FEATURE_MIN - featureList.length
    : 0;
  const stillNeeded = [
    productsVariations.length === 0 &&
      (isRealEstate ? "the price" : "a variant"),
    hasLocationDetails &&
      !/^\d{6}$/.test(String(locationDetails.pincode ?? "").trim()) &&
      "pincode",
    category === "mobility" &&
      productData?.HasRegistrationProcess === "Yes" &&
      !["registrationDetails", "insuranceDetails", "taxesDetails"].every((f) =>
        watch(f)?.trim(),
      ) &&
      "registration details",
    hasManufacturingDates &&
      currentDateReqs.manufacturing === "mandatory" &&
      !manufacturingDate &&
      "manufacturing date",
    hasManufacturingDates &&
      (category === "fmcg" || hasExpiryDate) &&
      !expiryDate &&
      "expiry date",
    missingFeatures > 0 &&
      `${missingFeatures} feature${missingFeatures > 1 ? "s" : ""}`,
    isVoucherCategory && tags.length < 1 && "a tag",
  ].filter(Boolean);

  return (
    <div
      className="min-h-screen bg-[#F8F9FA] py-8"
      data-testid="product-info-page"
    >
      <div className="form-container">
        <div className="stepper-layout">
          <aside className="stepper-rail">
            <Stepper currentStep={2} category={category} completedSteps={[1]} />
            <ListingPreviewCard
              category={category}
              name={productData?.ProductName}
              subtitle={productData?.ProductSubtitle}
              subcategory={productData?.ProductSubCategoryName}
              photo={
                productData?.ProductImages?.[0]?.url ||
                productData?.VoucherImages?.[0]?.url
              }
              pricing={getListingCardPrice({
                ProductsVariantions:
                  productsVariations.length > 0
                    ? productsVariations
                    : [{ PricePerUnit: draftMrp, DiscountedPrice: draftOffer }],
              })}
            />
          </aside>

          <main className="stepper-content">
            <div>
              <div className="mb-3 flex items-center gap-2">
                <h2 className="font-[Inter] text-xl font-bold tracking-[-0.01em] text-[#0F172A]">
                  {isVoucherCategory
                    ? "Voucher Information"
                    : "Product Information"}{" "}
                  - {getStepCategoryName(category)}
                </h2>
                <TooltipProvider>
                  <Tooltip
                    open={productInfoOpen}
                    onOpenChange={setProductInfoOpen}
                  >
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        onClick={() => setProductInfoOpen((open) => !open)}
                        className="text-[#334155] hover:text-[#C64091]"
                        aria-label="More about Product Information"
                        aria-expanded={productInfoOpen}
                      >
                        <Info className="w-4 h-4" />
                      </button>
                    </TooltipTrigger>
                    <TooltipContent className="w-56 rounded-lg px-3 py-2 text-white">
                      <p>
                        Product Information encompasses essential details and
                        specifications about a specific product/vouchers,
                        including its name, description, features, pricing, and
                        other relevant data.
                      </p>
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              </div>

              {/* Template Download for Bulk Upload Categories */}
              {/* {supportsBulkUpload(category) && (
            <div className="mb-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <h3 className="text-sm font-semibold text-blue-900 mb-1">
                    Bulk Upload Available
                  </h3>
                  <p className="text-xs text-blue-700 mb-3">
                    Upload multiple products at once using our Excel template. Download the template, fill in your product details, and upload.
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const success = downloadBulkUploadTemplate(category);
                    if (success) {
                      toast.success('Template downloaded successfully!');
                    } else {
                      toast.error('Failed to download template');
                    }
                  }}
                  className="border-blue-500 text-blue-700 hover:bg-blue-100 whitespace-nowrap ml-4"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                  Download Template
                </Button>
              </div>
            </div>
          )} */}

              <form
                noValidate
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleSaveAndNext();
                }}
                className="grid grid-cols-[minmax(0,1fr)] gap-4"
              >
                {isRealEstate && (
                  <RealEstateProductFields
                    subcategoryLabel={productData?.ProductSubCategoryName || ""}
                    details={realEstateDetails}
                    onChange={setRealEstateDetails}
                  />
                )}
                {(hasGenderInProductInfo ||
                  hasSizeOptions ||
                  (piConfig.hasFormSelection && !isVoucherCategory)) && (
                  <FormCard
                    icon={Shapes}
                    title={
                      isVoucherCategory
                        ? "About this voucher"
                        : "About this product"
                    }
                    desc="These choices apply to every variant."
                  >
                    {/* Gender selection – for textile */}
                    {hasGenderInProductInfo && (
                      <div className="grid grid-cols-[minmax(0,1fr)] content-start gap-2">
                        <Label>
                          Gender (Which gender is your product designed for?)
                        </Label>
                        <div className="flex flex-wrap gap-2">
                          {["Male", "Female", "Kids", "Unisex", "Other"].map(
                            (g) => (
                              <ChoiceChip
                                key={g}
                                selected={watch("gender") === g}
                                onClick={() => setValue("gender", g)}
                              >
                                {g}
                              </ChoiceChip>
                            ),
                          )}
                        </div>
                      </div>
                    )}

                    {/* Dimensions/Description – as clickable cards */}
                    {hasSizeOptions && (
                      <div className="grid grid-cols-[minmax(0,1fr)] content-start gap-2">
                        <Label>
                          Select what best suits your{" "}
                          {isVoucherCategory ? "voucher" : "product"}{" "}
                          Dimensions/Description?
                        </Label>
                        <div className="flex flex-wrap gap-2">
                          {effectiveSizeOptions.map((opt) => (
                            <ChoiceChip
                              key={opt}
                              selected={selectedSize === opt}
                              disabled={isDimensionSelectionLocked}
                              onClick={() => {
                                if (isDimensionSelectionLocked) return;
                                setValue("selectedSize", opt);
                                setValue("length", "");
                                setValue("width", "");
                                setValue("height", "");
                                setValue("weight", "");
                                setValue("sizeValue", "");
                                setValue("volume", "");
                                setValue("shoeSize", "");
                                if (errors.selectedSize) {
                                  setError("selectedSize", {
                                    type: "manual",
                                    message: "",
                                  });
                                }
                              }}
                            >
                              {opt === "Length x Height"
                                ? "L x H"
                                : opt === "Length x Height x Width"
                                  ? "L x H x W"
                                  : formatSizeOptionButtonLabel(opt)}
                            </ChoiceChip>
                          ))}
                        </div>
                        {isDimensionSelectionLocked && (
                          <p className="text-xs text-[#334155]">
                            All variants use the same size type. Remove the
                            variants to change it.
                          </p>
                        )}
                        {errors.selectedSize && (
                          <p className="text-sm text-red-600">
                            {errors.selectedSize.message}
                          </p>
                        )}
                      </div>
                    )}

                    {/* FMCG: Dry/Wet form selection (not for vouchers) */}
                    {piConfig.hasFormSelection && !isVoucherCategory && (
                      <div className="grid grid-cols-[minmax(0,1fr)] content-start gap-2">
                        <Label>Product Form</Label>
                        <div className="flex gap-2">
                        {["Dry", "Wet"].map((form) => (
                          <ChoiceChip
                            key={form}
                            selected={(watch("productForm") || "Dry") === form}
                            onClick={() => setValue("productForm", form)}
                          >
                            {form}
                          </ChoiceChip>
                        ))}
                      </div>
                      </div>
                    )}
                  </FormCard>
                )}

                {/* Airline Voucher: Airport selectors */}
                {voucherPiConfig?.hasAirportSelectors && (
                  <FormCard icon={Plane} title="Route Details" desc="">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="grid grid-cols-[minmax(0,1fr)] content-start gap-2">
                        <Label>
                          From (Origin) <span className="text-red-500">*</span>
                        </Label>
                        <Input
                          placeholder="e.g. Mumbai (BOM)"
                          value={fromLocation}
                          onChange={(e) => setFromLocation(e.target.value)}
                        />
                      </div>
                      <div className="grid grid-cols-[minmax(0,1fr)] content-start gap-2">
                        <Label>
                          Destination <span className="text-red-500">*</span>
                        </Label>
                        <Input
                          placeholder="e.g. Delhi (DEL)"
                          value={destinationLocation}
                          onChange={(e) =>
                            setDestinationLocation(e.target.value)
                          }
                        />
                      </div>
                    </div>
                    {voucherPiConfig?.hasRedeemedValue && (
                      <div className="grid grid-cols-[minmax(0,1fr)] content-start gap-2">
                        <Label>Redeemed Value</Label>
                        <div className="flex gap-4">
                          {["Domestic", "International", "Both"].map((opt) => (
                            <label
                              key={opt}
                              className="flex items-center gap-2 cursor-pointer"
                            >
                              <input
                                type="radio"
                                name="redeemedValue"
                                value={opt}
                                checked={redeemedValue === opt}
                                onChange={() => setRedeemedValue(opt)}
                                className="h-4 w-4 accent-[#C64091]"
                              />
                              <span className="text-sm">{opt}</span>
                            </label>
                          ))}
                        </div>
                      </div>
                    )}
                  </FormCard>
                )}

                <FormCard
                  icon={isRealEstate ? IndianRupee : Layers}
                  title={isRealEstate ? "Price" : "Variants and price"}
                  desc={
                    isRealEstate
                      ? "Set the price for this property."
                      : "Add one variant for each size or color you sell."
                  }
                  aside={
                    productsVariations.length > 0 && !isRealEstate ? (
                      <span className="shrink-0 rounded-md bg-[#DCFCE7] px-2 text-xs font-semibold leading-6 text-[#15803D]">
                        {productsVariations.length} added
                      </span>
                    ) : null
                  }
                >
                  {productsVariations.length > 0 && (
                    <ul className="grid grid-cols-[minmax(0,1fr)] gap-3">
                      {productsVariations.map((v, idx) => (
                        <SavedRow
                          key={v._id || `${v.ProductIdType}-${idx}`}
                          testId="variation-row"
                          title={v.VariantName?.trim() || "Variant"}
                          swatch={v.ProductColor}
                          price={formatAmount(
                            (shouldUseDiscountedPrice && v.DiscountedPrice) ||
                              v.PricePerUnit ||
                              0,
                          )}
                          oldPrice={
                            shouldUseDiscountedPrice &&
                            Number(v.DiscountedPrice) > 0 &&
                            Number(v.PricePerUnit) > Number(v.DiscountedPrice)
                              ? formatAmount(v.PricePerUnit)
                              : null
                          }
                          facts={[
                            [
                              "Size",
                              !isVoucherCategory || hasSizeOptions
                                ? formatVariationSize(v)
                                : "",
                            ],
                            ["Color", v.ProductColor],
                            ["Flavor", v.Flavor],
                            ["Offering Type", v.OfferingType],
                            ["Event Date", v.DateOfTheEvent],
                            ["Product ID", v.ProductIdType],
                            ["HSN", v.HSN],
                            ["GST", v.GST ? `${v.GST}%` : ""],
                            [
                              "Order quantity",
                              isRealEstate
                                ? ""
                                : `${v.MinOrderQuantity ?? "—"} to ${v.MaxOrderQuantity ?? "—"}`,
                            ],
                            [
                              "Validity",
                              isVoucherCategory && v.validityOfVoucherValue
                                ? `${v.validityOfVoucherValue} Month${v.validityOfVoucherValue > 1 ? "s" : ""}`
                                : "",
                            ],
                            [
                              "Sample",
                              v.SampleQty
                                ? `${formatAmount(v.SampleQty)} at ${formatAmount(v.SamplePrice)}`
                                : "",
                            ],
                          ]}
                          active={editVariationIndex === idx}
                          onEdit={() => handleEditVariation(idx)}
                          onRemove={() => handleRemoveVariation(idx)}
                          removeLabel="Remove variation"
                        />
                      ))}
                    </ul>
                  )}
                  {variantFormOpen && (
                    <div
                      ref={variantFormRef}
                      className="grid scroll-mt-6 grid-cols-[minmax(0,1fr)] gap-4"
                    >
                      {!isRealEstate && (
                        <FormGroup
                          title={
                            editVariationIndex !== null
                              ? "Edit variant"
                              : "Variant details"
                          }
                        >
                          {!isRealEstate && (
                            <div className="grid grid-cols-[minmax(0,1fr)] content-start gap-2">
                              <Label htmlFor="variantName">
                                Variant Name{" "}
                                <span className="text-red-500">*</span>
                              </Label>
                              <Input
                                id="variantName"
                                placeholder="e.g. Small — Navy, 500ml Pack"
                                maxLength={120}
                                {...register("variantName", {
                                  maxLength: {
                                    value: 120,
                                    message: "Maximum 120 characters",
                                  },
                                })}
                              />
                              {errors.variantName && (
                                <p className="text-sm text-red-600">
                                  {errors.variantName.message}
                                </p>
                              )}
                            </div>
                          )}

                          {/* Shoes size – ShoeSize dropdown + MeasurementUnit (US/UK/EU) */}
                          {hasSizeOptions && selectedSize === "Shoes Size" && (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              <div className="grid grid-cols-[minmax(0,1fr)] content-start gap-2">
                                <Label>
                                  Shoe Size{" "}
                                  <span className="text-red-500">*</span>
                                </Label>
                                <div className="flex gap-2">
                                  <Select
                                    value={watch("shoeMeasurementUnit")}
                                    onValueChange={(v) => {
                                      setValue("shoeMeasurementUnit", v);
                                      setValue("shoeSize", "");
                                    }}
                                  >
                                    <SelectTrigger className="w-24">
                                      <SelectValue placeholder="Unit" />
                                    </SelectTrigger>
                                    <SelectContent>
                                      <SelectItem value="US">US</SelectItem>
                                      <SelectItem value="UK">UK</SelectItem>
                                      <SelectItem value="EU">EU</SelectItem>
                                    </SelectContent>
                                  </Select>
                                  <Select
                                    value={watch("shoeSize")}
                                    onValueChange={(v) =>
                                      setValue("shoeSize", v)
                                    }
                                  >
                                    <SelectTrigger className="flex-1">
                                      <SelectValue placeholder="Select size" />
                                    </SelectTrigger>
                                    <SelectContent>
                                      {((watch("shoeMeasurementUnit") ||
                                        "US") === "US"
                                        ? US_SHOE_SIZES
                                        : (watch("shoeMeasurementUnit") ||
                                              "US") === "UK"
                                          ? UK_SHOE_SIZES
                                          : EU_SHOE_SIZES
                                      ).map((s) => (
                                        <SelectItem key={s} value={String(s)}>
                                          {s}
                                        </SelectItem>
                                      ))}
                                    </SelectContent>
                                  </Select>
                                </div>
                              </div>
                            </div>
                          )}

                          {/* Generic size value + unit – For any size option not caught by specialized blocks (incl. Custom Size: free-text value + unit) */}
                          {hasSizeOptions &&
                            selectedSize &&
                            !CLOTHING_SIZES.includes(selectedSize) &&
                            selectedSize !== "Shoes Size" &&
                            ![
                              "Length",
                              "Length x Height",
                              "Length x Height x Width",
                              "Weight",
                              "Volume",
                            ].includes(selectedSize) && (
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div className="grid grid-cols-[minmax(0,1fr)] content-start gap-2">
                                  <Label>
                                    {selectedSize === "Custom Size"
                                      ? "Custom size / description"
                                      : selectedSize}{" "}
                                    <span className="text-red-500">*</span>
                                  </Label>
                                  <div className="flex gap-2 items-end">
                                    <Input
                                      type={
                                        selectedSize === "Custom Size"
                                          ? "text"
                                          : "number"
                                      }
                                      placeholder={
                                        selectedSize === "Custom Size"
                                          ? "e.g. 10 x 12, Large, As per spec"
                                          : "e.g. 10"
                                      }
                                      {...register("sizeValue")}
                                      className="flex-1"
                                    />
                                    <div
                                      className={
                                        selectedSize === "Custom Size"
                                          ? "w-40"
                                          : "w-28"
                                      }
                                    >
                                      <Label htmlFor="sizeUnit">Unit</Label>
                                      {selectedSize === "Custom Size" ? (
                                        <Input
                                          id="sizeUnit"
                                          type="text"
                                          placeholder="e.g. cm, pcs"

                                          {...register("sizeUnit")}
                                        />
                                      ) : (
                                        <Select
                                          value={watch("sizeUnit")}
                                          onValueChange={(v) =>
                                            setValue("sizeUnit", v)
                                          }
                                        >
                                          <SelectTrigger className="w-full">
                                            <SelectValue placeholder="Unit" />
                                          </SelectTrigger>
                                          <SelectContent>
                                            {getSizeUnitOptions(
                                              selectedSize,
                                            ).map((unit) => (
                                              <SelectItem
                                                key={unit}
                                                value={unit}
                                              >
                                                {unit}
                                              </SelectItem>
                                            ))}
                                          </SelectContent>
                                        </Select>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              </div>
                            )}

                          {/* Clothing sizes (XS, S, M, L, etc.) – ProductSize = selectedSize, no extra input */}
                          {hasSizeOptions &&
                            selectedSize &&
                            CLOTHING_SIZES.includes(selectedSize) && (
                              <div className="grid grid-cols-[minmax(0,1fr)] content-start gap-2">
                                <Label>Selected Size</Label>
                                <p className="text-sm text-[#334155]">
                                  Size:{" "}
                                  <span className="font-medium text-[#111827]">
                                    {selectedSize}
                                  </span>
                                </p>
                              </div>
                            )}

                          {/* Dimension fields – Length / L×H / L×H×W / Weight (Custom Size uses free-text value + unit above) */}
                          {hasSizeOptions &&
                            selectedSize &&
                            [
                              "Length",
                              "Length x Height",
                              "Length x Height x Width",
                              "Weight",
                            ].includes(selectedSize) && (
                              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                {(selectedSize === "Length" ||
                                  selectedSize === "Length x Height" ||
                                  selectedSize ===
                                    "Length x Height x Width") && (
                                  <div className="grid grid-cols-[minmax(0,1fr)] content-start gap-2">
                                    <Label>
                                      Length ({watch("sizeUnit") || "cm"})
                                    </Label>
                                    <Input
                                      type="number"
                                      step="0.01"
                                      placeholder="0"
                                      {...register("length")}
                                    />
                                  </div>
                                )}

                                {/* Height should appear for both LxH and LxHxW */}
                                {(selectedSize === "Length x Height" ||
                                  selectedSize ===
                                    "Length x Height x Width") && (
                                  <div className="grid grid-cols-[minmax(0,1fr)] content-start gap-2">
                                    <Label>
                                      Height ({watch("sizeUnit") || "cm"})
                                    </Label>
                                    <Input
                                      type="number"
                                      step="0.01"
                                      placeholder="0"
                                      {...register("height")}
                                    />
                                  </div>
                                )}

                                {selectedSize === "Length x Height x Width" && (
                                  <div className="grid grid-cols-[minmax(0,1fr)] content-start gap-2">
                                    <Label>
                                      Width ({watch("sizeUnit") || "cm"})
                                    </Label>
                                    <Input
                                      type="number"
                                      step="0.01"
                                      placeholder="0"
                                      {...register("width")}
                                    />
                                  </div>
                                )}

                                {selectedSize === "Weight" && (
                                  <div className="grid grid-cols-[minmax(0,1fr)] content-start gap-2">
                                    <Label>Weight</Label>
                                    <Input
                                      type="number"
                                      step="0.01"
                                      placeholder="0"
                                      {...register("weight")}
                                    />
                                  </div>
                                )}

                                <div className="grid grid-cols-[minmax(0,1fr)] content-start gap-2">
                                  <Label htmlFor="sizeUnit">Unit</Label>
                                  <Select
                                    value={watch("sizeUnit")}
                                    onValueChange={(v) =>
                                      setValue("sizeUnit", v)
                                    }
                                  >
                                    <SelectTrigger className="w-full">
                                      <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                      {getSizeUnitOptions(selectedSize).map(
                                        (unit) => (
                                          <SelectItem key={unit} value={unit}>
                                            {unit}
                                          </SelectItem>
                                        ),
                                      )}
                                    </SelectContent>
                                  </Select>
                                </div>
                              </div>
                            )}

                          {/* Volume – for lifestyle, others, fmcg, restaurant, mobility */}
                          {hasSizeOptions && selectedSize === "Volume" && (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              <div className="grid grid-cols-[minmax(0,1fr)] content-start gap-2">
                                <Label>
                                  Volume <span className="text-red-500">*</span>
                                </Label>
                                <div className="flex gap-2 items-end">
                                  <Input
                                    type="number"
                                    step="0.01"
                                    placeholder="e.g. 500"
                                    {...register("volume")}
                                    className="flex-1"
                                  />
                                  <div className="w-24 grid grid-cols-[minmax(0,1fr)] content-start gap-2">
                                    <Label htmlFor="sizeUnit">Unit</Label>
                                    <Select
                                      value={watch("sizeUnit")}
                                      onValueChange={(v) =>
                                        setValue("sizeUnit", v)
                                      }
                                    >
                                      <SelectTrigger className="w-full">
                                        <SelectValue />
                                      </SelectTrigger>
                                      <SelectContent>
                                        {getSizeUnitOptions(selectedSize).map(
                                          (unit) => (
                                            <SelectItem key={unit} value={unit}>
                                              {unit}
                                            </SelectItem>
                                          ),
                                        )}
                                      </SelectContent>
                                    </Select>
                                  </div>
                                </div>
                              </div>
                            </div>
                          )}

                          {/* Product ID + optional color */}
                          {(requiresProductId || showProductColor) && (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                              {requiresProductId && (
                                <div className="grid grid-cols-[minmax(0,1fr)] content-start gap-2">
                                  <Label htmlFor="productIdType">
                                    Product Id{" "}
                                    <span className="text-red-500">*</span>
                                  </Label>
                                  <Input
                                    id="productIdType"
                                    placeholder="e.g. 1910WH23"
                                    {...register("productIdType")}
                                  />
                                  {errors.productIdType && (
                                    <p className="text-sm text-red-600">
                                      {errors.productIdType.message}
                                    </p>
                                  )}
                                </div>
                              )}
                              {showProductColor && (
                                <div
                                  className={cn(
                                    "grid grid-cols-[minmax(0,1fr)] content-start gap-2",
                                    !requiresProductId && "md:col-span-2",
                                  )}
                                >
                                  <Label htmlFor="productColor">
                                    Color{" "}
                                    <span className="text-[#334155] font-normal">
                                      (optional)
                                    </span>
                                  </Label>
                                  <div className="flex gap-3 items-center">
                                    <input
                                      id="productColor"
                                      type="color"
                                      value={watch("productColor") || "#ffffff"}
                                      onChange={(e) =>
                                        setValue("productColor", e.target.value)
                                      }
                                      className="w-12 h-12 rounded cursor-pointer border border-gray-300 bg-white"
                                      aria-label="Product color"
                                    />
                                    {watch("productColor") ? (
                                      <>
                                        <span className="text-sm text-[#334155] font-mono">
                                          {watch("productColor")}
                                        </span>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setValue("productColor", "")
                                          }
                                          className="text-xs text-[#334155] hover:text-[#C64091] underline"
                                        >
                                          Clear
                                        </button>
                                      </>
                                    ) : (
                                      <span className="text-sm text-[#334155]">
                                        No color selected
                                      </span>
                                    )}
                                  </div>
                                </div>
                              )}
                            </div>
                          )}

                          {/* Voucher extra variant column: Flavor (FMCG) */}
                          {activeVoucherConfig?.extraVariantColumn ===
                            "flavor" && (
                            <div className="grid grid-cols-[minmax(0,1fr)] content-start gap-2">
                              <Label htmlFor="flavor">Flavor</Label>
                              <Input
                                id="flavor"
                                placeholder="e.g. Chocolate"
                                {...register("flavor")}
                              />
                            </div>
                          )}

                          {/* Voucher extra variant column: Offering Type (QSR) */}
                          {activeVoucherConfig?.extraVariantColumn ===
                            "offeringType" && (
                            <div className="grid grid-cols-[minmax(0,1fr)] content-start gap-2">
                              <Label htmlFor="offeringType">
                                Offering Type
                              </Label>
                              <Input
                                id="offeringType"
                                placeholder="e.g. Single Room, Buffet"
                                {...register("offeringType")}
                              />
                            </div>
                          )}

                          {/* Voucher extra variant column: Date of Event (EE Events only, per bxi) */}
                          {showDateOfEvent && (
                            <div className="grid grid-cols-[minmax(0,1fr)] content-start gap-2">
                              <Label htmlFor="dateOfEvent">
                                Date of the Event
                              </Label>
                              <Input
                                id="dateOfEvent"
                                type="date"
                                {...register("dateOfEvent")}
                              />
                            </div>
                          )}
                        </FormGroup>
                      )}

                      <FormGroup title="Price and tax" highlight>
                        {/* Pricing */}
                        <div
                          className={cn(
                            "grid grid-cols-1 gap-6",
                            shouldUseDiscountedPrice && "md:grid-cols-2",
                          )}
                        >
                          <div className="grid grid-cols-[minmax(0,1fr)] content-start gap-2">
                            <div className="flex items-center gap-1">
                              <Label htmlFor="price">
                                {isRealEstate
                                  ? classifyRealEstateListing(
                                      productData?.ProductSubCategoryName,
                                    ).isSale
                                    ? "Expected price"
                                    : "Monthly rent"
                                  : isVoucherCategory
                                    ? "Price / Voucher"
                                    : "MRP"}{" "}
                                <span className="text-red-500">*</span>{" "}
                                {isVoucherCategory ? "" : "(Incl of GST)"}
                              </Label>
                              <TooltipProvider>
                                <Tooltip
                                  open={mrpInfoOpen}
                                  onOpenChange={setMrpInfoOpen}
                                >
                                  <TooltipTrigger asChild>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setMrpInfoOpen((open) => !open)
                                      }
                                      className="text-[#334155] hover:text-[#C64091]"
                                      aria-label="More about MRP including GST"
                                      aria-expanded={mrpInfoOpen}
                                    >
                                      <Info className="w-3.5 h-3.5" />
                                    </button>
                                  </TooltipTrigger>
                                  <TooltipContent>
                                    <p>Maximum Retail Price including GST</p>
                                  </TooltipContent>
                                </Tooltip>
                              </TooltipProvider>
                            </div>
                            <Input
                              id="price"
                              type="text"
                              inputMode="decimal"
                              placeholder="1000"
                              {...register("price", { min: 0 })}
                              value={watch("price") || ""}
                              onChange={(e) =>
                                handleIndianCurrencyChange(
                                  "price",
                                  e.target.value,
                                )
                              }
                              className={cn(
                                "text-base font-semibold md:text-base",
                                errors.price && "border-red-500",
                              )}
                              data-testid="input-price"
                            />
                          </div>

                          {shouldUseDiscountedPrice && (
                            <div className="grid grid-cols-[minmax(0,1fr)] content-start gap-2">
                              <div className="flex items-center gap-1">
                                <Label htmlFor="discountedPrice">
                                  {isRealEstate
                                    ? classifyRealEstateListing(
                                        productData?.ProductSubCategoryName,
                                      ).isSale
                                      ? "Offered price"
                                      : "Offered rent"
                                    : "Discounted MRP"}{" "}
                                  <span className="text-red-500">*</span>
                                </Label>
                                <TooltipProvider>
                                  <Tooltip
                                    open={discountedMrpInfoOpen}
                                    onOpenChange={setDiscountedMrpInfoOpen}
                                  >
                                    <TooltipTrigger asChild>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setDiscountedMrpInfoOpen(
                                            (open) => !open,
                                          )
                                        }
                                        className="text-[#334155] hover:text-[#C64091]"
                                        aria-label="More about Discounted MRP"
                                        aria-expanded={discountedMrpInfoOpen}
                                      >
                                        <Info className="w-3.5 h-3.5" />
                                      </button>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                      <p>Discounted price after any offers</p>
                                    </TooltipContent>
                                  </Tooltip>
                                </TooltipProvider>
                              </div>
                              <Input
                                id="discountedPrice"
                                type="text"
                                inputMode="decimal"
                                placeholder="900"
                                {...register("discountedPrice", { min: 0 })}
                                value={watch("discountedPrice") || ""}
                                onChange={(e) =>
                                  handleIndianCurrencyChange(
                                    "discountedPrice",
                                    e.target.value,
                                  )
                                }
                                className="text-base font-semibold md:text-base"
                                data-testid="input-discounted-price"
                              />
                            </div>
                          )}
                        </div>
                        {discountNote && (
                          <p
                            role="status"
                            className={cn(
                              "text-[13px] font-semibold",
                              discountNote.bad
                                ? "text-red-600"
                                : "text-[#15803D]",
                            )}
                          >
                            {discountNote.text}
                          </p>
                        )}
                        {/* HSN + GST (same row) */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                          {/* HSN – when config has HSN */}
                          {hasHsn && (
                            <div className="grid grid-cols-[minmax(0,1fr)] content-start gap-2">
                              <div className="flex items-center gap-1">
                                <Label htmlFor="hsn">
                                  HSN{" "}
                                  {isRealEstate ? (
                                    <span className="text-[#334155] font-normal">
                                      (optional)
                                    </span>
                                  ) : (
                                    <span className="text-red-500">*</span>
                                  )}
                                </Label>
                                <TooltipProvider>
                                  <Tooltip
                                    open={hsnInfoOpen}
                                    onOpenChange={setHsnInfoOpen}
                                  >
                                    <TooltipTrigger asChild>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setHsnInfoOpen((open) => !open)
                                        }
                                        className="text-[#334155] hover:text-[#C64091]"
                                        aria-label="More about HSN"
                                        aria-expanded={hsnInfoOpen}
                                      >
                                        <Info className="w-3.5 h-3.5" />
                                      </button>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                      <p>
                                        {hsnRequirementHint(requiredHsnLength, {
                                          isAdmin,
                                        })}
                                        . Same HSN applies to all variants.
                                      </p>
                                    </TooltipContent>
                                  </Tooltip>
                                </TooltipProvider>
                              </div>
                              <Input
                                id="hsn"
                                type="text"
                                inputMode="numeric"
                                pattern="[0-9]*"
                                maxLength={hsnMaxLength}
                                placeholder={
                                  isAdmin || requiredHsnLength !== 6
                                    ? "e.g. 9983"
                                    : "e.g. 998346"
                                }
                                disabled={isHsnChained}
                                {...register("hsn", {
                                  setValueAs: (v) =>
                                    sanitizeHsnInput(v, hsnMaxLength),
                                  onChange: (e) => {
                                    if (isHsnChained) return;
                                    const next = sanitizeHsnInput(
                                      e?.target?.value,
                                      hsnMaxLength,
                                    );
                                    setValue("hsn", next, {
                                      shouldValidate: true,
                                      shouldDirty: true,
                                    });
                                  },
                                })}
                              />
                              <p className="text-xs text-[#334155]">
                                {hsnLengthLabel(requiredHsnLength, { isAdmin })}{" "}
                                required
                                {isHsnChained
                                  ? " · locked to first variant"
                                  : ""}
                              </p>
                            </div>
                          )}

                          {/* GST */}
                          <div className="grid grid-cols-[minmax(0,1fr)] content-start gap-2">
                            <div className="flex items-center gap-1">
                              <Label>
                                GST <span className="text-red-500">*</span>
                              </Label>
                              <TooltipProvider>
                                <Tooltip
                                  open={gstInfoOpen}
                                  onOpenChange={setGstInfoOpen}
                                >
                                  <TooltipTrigger asChild>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setGstInfoOpen((open) => !open)
                                      }
                                      className="text-[#334155] hover:text-[#C64091]"
                                      aria-label="More about GST"
                                      aria-expanded={gstInfoOpen}
                                    >
                                      <Info className="w-3.5 h-3.5" />
                                    </button>
                                  </TooltipTrigger>
                                  <TooltipContent>
                                    <p>
                                      Collecting maximum GST of the entire
                                      product range is recommended
                                    </p>
                                  </TooltipContent>
                                </Tooltip>
                              </TooltipProvider>
                            </div>
                            <Select
                              value={
                                watch("gst") || (gstFormOptions[0] ?? "18")
                              }
                              onValueChange={(value) => setValue("gst", value)}
                              disabled={isGstChained && firstVariantGst === "0"}
                            >
                              <SelectTrigger data-testid="select-gst">
                                <SelectValue placeholder="Select GST rate" />
                              </SelectTrigger>
                              <SelectContent>
                                {gstFormOptions.map((rate) => (
                                  <SelectItem key={rate} value={rate}>
                                    {formatListingGstPercentLabel(rate)}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                        </div>
                      </FormGroup>

                      {!isRealEstate && (
                        <FormGroup title="Order quantity">
                          {/* Quantity */}
                          {!isRealEstate && (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                              <div className="grid grid-cols-[minmax(0,1fr)] content-start gap-2">
                                <Label htmlFor="minOrderQty">
                                  Minimum Order Quantity
                                </Label>
                                <Input
                                  id="minOrderQty"
                                  type="number"
                                  placeholder="1"
                                  min={1}
                                  {...register("minOrderQty", { min: 1 })}
                                  onWheel={(e) => e.target.blur()}
                                  data-testid="input-min-qty"
                                />
                              </div>

                              <div className="grid grid-cols-[minmax(0,1fr)] content-start gap-2">
                                <Label htmlFor="maxOrderQty">
                                  Maximum Order Quantity
                                </Label>
                                <Input
                                  id="maxOrderQty"
                                  type="number"
                                  placeholder="100"
                                  min={1}
                                  {...register("maxOrderQty", { min: 1 })}
                                  onWheel={(e) => e.target.blur()}
                                  data-testid="input-max-qty"
                                />
                                {errors.maxOrderQty && (
                                  <p className="text-sm text-red-600">
                                    {errors.maxOrderQty.message}
                                  </p>
                                )}
                              </div>
                            </div>
                          )}

                          {/* Sample provision */}
                          {hasSampleCheckbox && (
                            <div className="grid gap-4">
                              <div className="flex items-center gap-3">
                                <input
                                  type="checkbox"
                                  id="isSample"
                                  {...register("isSample")}
                                  className="h-4 w-4 accent-[#C64091]"
                                />
                                <Label
                                  htmlFor="isSample"
                                  className="cursor-pointer font-normal"
                                >
                                  Do you wish to provide a Sample?
                                </Label>
                              </div>
                              {watch("isSample") && (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                  <div className="grid grid-cols-[minmax(0,1fr)] content-start gap-2">
                                    <Label htmlFor="sampleAvailability">
                                      Sample Availability (Quantity)
                                    </Label>
                                    <Input
                                      id="sampleAvailability"
                                      type="number"
                                      placeholder="e.g. 5"
                                      min={1}
                                      {...register("sampleAvailability", {
                                        validate: (value) => {
                                          if (!watch("isSample")) return true;
                                          const qty = Number.parseInt(
                                            value,
                                            10,
                                          );
                                          return Number.isFinite(qty) && qty > 0
                                            ? true
                                            : "Sample quantity must be greater than 0";
                                        },
                                      })}
                                    />
                                  </div>
                                  <div className="grid grid-cols-[minmax(0,1fr)] content-start gap-2">
                                    <Label
                                      htmlFor="priceOfSample"
                                      className="flex items-center "
                                    >
                                      Price of Sample (
                                      <img
                                        src={bxitoken}
                                        alt="BXI Token"
                                        className="w-4 h-4"
                                      />
                                      )
                                    </Label>
                                    <Input
                                      id="priceOfSample"
                                      type="text"
                                      inputMode="decimal"
                                      placeholder="e.g. 100"
                                      min={0.01}
                                      step="0.01"
                                      {...register("priceOfSample", {
                                        validate: (value) => {
                                          if (!watch("isSample")) return true;
                                          const amount = Number.parseFloat(
                                            String(value || "").replace(
                                              /,/g,
                                              "",
                                            ),
                                          );
                                          return Number.isFinite(amount) &&
                                            amount > 0
                                            ? true
                                            : "Sample price must be greater than 0";
                                        },
                                      })}
                                      value={watch("priceOfSample") || ""}
                                      onChange={(e) =>
                                        handleIndianCurrencyChange(
                                          "priceOfSample",
                                          e.target.value,
                                        )
                                      }
                                    />
                                  </div>
                                </div>
                              )}
                            </div>
                          )}
                          {/* Voucher extra fields: Validity */}
                          {isVoucherCategory && (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                              <div className="grid grid-cols-[minmax(0,1fr)] content-start gap-2">
                                <Label>Validity of Voucher</Label>
                                <Select
                                  value={watch("validityOfVoucherValue")}
                                  onValueChange={(v) =>
                                    setValue("validityOfVoucherValue", v)
                                  }
                                >
                                  <SelectTrigger>
                                    <SelectValue placeholder="Select validity" />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {Array.from(
                                      { length: 12 },
                                      (_, i) => i + 1,
                                    ).map((n) => (
                                      <SelectItem key={n} value={String(n)}>
                                        {n} Month{n > 1 ? "s" : ""}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                                <p className="text-[#334155] text-xs">
                                  Should start from the date buyer activate the
                                  voucher after purchase.
                                </p>
                              </div>
                            </div>
                          )}
                        </FormGroup>
                      )}
                    </div>
                  )}
                  {variantFormOpen ? (
                    <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                      {(editVariationIndex !== null ||
                        productsVariations.length > 0) && (
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => {
                            if (editVariationIndex !== null) handleCancelEdit();
                            setAddingVariant(false);
                          }}
                          className={OUTLINE_BUTTON}
                        >
                          Cancel
                        </Button>
                      )}
                      <Button
                        type="button"
                        onClick={handleAddVariation}
                        className={cn(PRIMARY_BUTTON, "sm:min-w-[200px]")}
                        data-testid="btn-add-variation"
                      >
                        {editVariationIndex !== null
                          ? isRealEstate
                            ? "Update price"
                            : "Update variant"
                          : isRealEstate
                            ? "Save price"
                            : "Add this variant"}
                      </Button>
                    </div>
                  ) : (
                    !isRealEstate && (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setAddingVariant(true)}
                        className={DASHED_BUTTON}
                        data-testid="btn-another-variation"
                      >
                        <Plus aria-hidden /> Add another variant
                      </Button>
                    )
                  )}
                </FormCard>

                {/* Mobility Registration & Compliance Details – only when hasRegistrationProcess === 'Yes' */}
                {category === "mobility" &&
                  productData?.HasRegistrationProcess === "Yes" && (
                    <FormCard
                      icon={FileText}
                      title="Registration & Compliance Details"
                      desc="Provide registration, insurance, and tax details for this mobility product"
                    >
                      <div className="space-y-4">
                        <div className="grid grid-cols-[minmax(0,1fr)] content-start gap-2">
                          <Label htmlFor="registrationDetails">
                            Registration Details{" "}
                            <span className="text-red-500">*</span>
                          </Label>
                          <Textarea
                            id="registrationDetails"
                            placeholder="Enter registration requirements and process details..."
                            rows={3}
                            {...register("registrationDetails", {
                              validate: (value) => {
                                if (
                                  category === "mobility" &&
                                  productData?.HasRegistrationProcess ===
                                    "Yes" &&
                                  !value?.trim()
                                ) {
                                  return "Registration details are required";
                                }
                                return true;
                              },
                            })}
                          />
                          {errors.registrationDetails && (
                            <p className="text-sm text-red-600">
                              {errors.registrationDetails.message}
                            </p>
                          )}
                        </div>

                        <div className="grid grid-cols-[minmax(0,1fr)] content-start gap-2">
                          <Label htmlFor="insuranceDetails">
                            Insurance Details{" "}
                            <span className="text-red-500">*</span>
                          </Label>
                          <Textarea
                            id="insuranceDetails"
                            placeholder="Enter insurance requirements and coverage details..."
                            rows={3}
                            {...register("insuranceDetails", {
                              validate: (value) => {
                                if (
                                  category === "mobility" &&
                                  productData?.HasRegistrationProcess ===
                                    "Yes" &&
                                  !value?.trim()
                                ) {
                                  return "Insurance details are required";
                                }
                                return true;
                              },
                            })}
                          />
                          {errors.insuranceDetails && (
                            <p className="text-sm text-red-600">
                              {errors.insuranceDetails.message}
                            </p>
                          )}
                        </div>

                        <div className="grid grid-cols-[minmax(0,1fr)] content-start gap-2">
                          <Label htmlFor="taxesDetails">
                            Taxes Details{" "}
                            <span className="text-red-500">*</span>
                          </Label>
                          <Textarea
                            id="taxesDetails"
                            placeholder="Enter applicable taxes and related information..."
                            rows={3}
                            {...register("taxesDetails", {
                              validate: (value) => {
                                if (
                                  category === "mobility" &&
                                  productData?.HasRegistrationProcess ===
                                    "Yes" &&
                                  !value?.trim()
                                ) {
                                  return "Taxes details are required";
                                }
                                return true;
                              },
                            })}
                          />
                          {errors.taxesDetails && (
                            <p className="text-sm text-red-600">
                              {errors.taxesDetails.message}
                            </p>
                          )}
                        </div>
                      </div>
                    </FormCard>
                  )}

                {/* Product Pickup Location */}
                {hasLocationDetails && (
                  <FormCard
                    icon={MapPin}
                    title={
                      isRealEstate
                        ? "Property location"
                        : "Product Pickup Location"
                    }
                    desc="Enter the pincode and we fill in the region, state and city."
                  >
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      <div className="grid grid-cols-[minmax(0,1fr)] content-start gap-2">
                        <Label htmlFor="pickup-pincode">
                          Pincode <span className="text-red-500">*</span>
                        </Label>
                        <Input
                          id="pickup-pincode"
                          inputMode="numeric"
                          placeholder="Enter 6-digit pincode"
                          maxLength={6}
                          value={locationDetails.pincode}
                          onChange={(e) => {
                            const v = e.target.value.replace(/\D/g, "");
                            setLocationDetails((prev) => ({
                              ...prev,
                              pincode: v,
                            }));
                            // Invalidate a pending lookup as soon as the user
                            // edits the pincode, so stale results cannot replace
                            // the location for the latest value.
                            pincodeLookupRequestRef.current += 1;
                            if (v.length === 6) void handlePincodeLookup(v);
                          }}
                        />
                      </div>
                      <div className="grid grid-cols-[minmax(0,1fr)] content-start gap-2">
                        <Label>Region</Label>
                        <Select
                          value={locationDetails.region}
                          onValueChange={(v) =>
                            setLocationDetails((prev) => ({
                              ...prev,
                              region: v,
                            }))
                          }
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Select region" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="North">North</SelectItem>
                            <SelectItem value="South">South</SelectItem>
                            <SelectItem value="East">East</SelectItem>
                            <SelectItem value="West">West</SelectItem>
                            <SelectItem value="Central">Central</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="grid grid-cols-[minmax(0,1fr)] content-start gap-2">
                        <Label>State</Label>
                        <Select
                          value={locationDetails.state}
                          onValueChange={(v) =>
                            setLocationDetails((prev) => ({
                              ...prev,
                              state: v,
                            }))
                          }
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Select state" />
                          </SelectTrigger>
                          <SelectContent>
                            {StateData?.map((s, i) => (
                              <SelectItem key={i} value={s.name}>
                                {s.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="grid grid-cols-[minmax(0,1fr)] content-start gap-2">
                        <Label>City</Label>
                        <Input
                          list="product-pickup-city-options"
                          placeholder={
                            locationDetails.state
                              ? "Select or enter city"
                              : "City is filled from pincode"
                          }
                          value={locationDetails.city}
                          onChange={(e) =>
                            setLocationDetails((prev) => ({
                              ...prev,
                              city: e.target.value,
                            }))
                          }
                        />
                        <datalist id="product-pickup-city-options">
                          {(Array.isArray(cityArray) ? cityArray : [])
                            .filter((city) => city && city !== "All cities")
                            .map((city) => (
                              <option key={city} value={city} />
                            ))}
                        </datalist>
                      </div>
                      <div className="grid grid-cols-[minmax(0,1fr)] content-start gap-2 md:col-span-2">
                        <Label>Landmark</Label>
                        <Input
                          placeholder="Eg. Near Metro Station"
                          value={locationDetails.landmark}
                          onChange={(e) =>
                            setLocationDetails((prev) => ({
                              ...prev,
                              landmark: e.target.value,
                            }))
                          }
                        />
                      </div>
                    </div>
                  </FormCard>
                )}

                {/* Manufacturing & Expiry Dates – for electronics, fmcg, officesupply, mobility, restaurant, others */}
                {hasManufacturingDates &&
                  [
                    "electronics",
                    "fmcg",
                    "officesupply",
                    "mobility",
                    "restaurant",
                    "others",
                    "lifestyle",
                  ].includes(category) && (
                    <FormCard icon={CalendarDays} title="Product Dates" desc="">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-4 gap-y-2">
                        {/* Row 1 / mobile: manufacturing label */}
                        <div className="md:col-start-1 md:row-start-1">
                          <Label>
                            Manufacturing Date{" "}
                            {currentDateReqs.manufacturing === "mandatory" && (
                              <span className="text-red-500">*</span>
                            )}
                          </Label>
                        </div>
                        {/* Row 2 / mobile: manufacturing date */}
                        <div className="md:col-start-1 md:row-start-2">
                          <Input
                            ref={manufacturingDateInputRef}
                            type="date"
                            className="w-full"
                            max={format(new Date(), "yyyy-MM-dd")}
                            defaultValue={toInputDateValue(manufacturingDate)}
                            onChange={(e) => {
                              const parsedDate = parseInputDate(e.target.value);
                              if (parsedDate) setManufacturingDate(parsedDate);
                            }}
                            onBlur={(e) => {
                              if (!e.target.value) setManufacturingDate(null);
                            }}
                          />
                        </div>

                        {/* Row 1 col 2 / mobile: expiry label or checkbox */}
                        <div className="md:col-start-2 md:row-start-1">
                          {category === "fmcg" ? (
                            <Label>
                              Expiry Date{" "}
                              <span className="text-red-500">*</span>
                            </Label>
                          ) : (
                            <div className="h-6 flex items-center gap-2">
                              <Checkbox
                                id="has-expiry"
                                checked={hasExpiryDate}
                                onCheckedChange={setHasExpiryDate}
                              />
                              <Label
                                htmlFor="has-expiry"
                                className="cursor-pointer leading-none"
                              >
                                This product has an expiry date
                              </Label>
                            </div>
                          )}
                        </div>
                        {/* Row 2 col 2 / mobile: expiry date */}
                        <div className="md:col-start-2 md:row-start-2">
                          {(category === "fmcg" || hasExpiryDate) && (
                            <Input
                              ref={expiryDateInputRef}
                              type="date"
                              className="w-full"
                              min={
                                toInputDateValue(manufacturingDate) ||
                                format(new Date(), "yyyy-MM-dd")
                              }
                              defaultValue={toInputDateValue(expiryDate)}
                              onChange={(e) => {
                                const parsedDate = parseInputDate(
                                  e.target.value,
                                );
                                if (parsedDate) setExpiryDate(parsedDate);
                              }}
                              onBlur={(e) => {
                                if (!e.target.value) setExpiryDate(null);
                              }}
                            />
                          )}
                        </div>
                      </div>
                    </FormCard>
                  )}

                {/* Additional Cost */}
                {hasOtherCosts && (
                  <FormCard
                    icon={ReceiptText}
                    title="Additional Cost"
                    desc="Packaging, delivery or any other charge. Additional cost is not mandatory."
                    aside={<OptionalTag />}
                  >
                    {otherCosts.length > 0 && (
                      <ul className="grid grid-cols-[minmax(0,1fr)] gap-3">
                        {otherCosts.map((oc, idx) => (
                          <SavedRow
                            key={idx}
                            testId="other-cost-row"
                            title={oc.ReasonOfCost}
                            price={
                              oc.currencyType === "BXITokens" ? (
                                <span className="inline-flex items-center gap-1">
                                  <img
                                    src={bxitoken}
                                    alt="Trade Credits"
                                    className="h-4 w-4"
                                  />
                                  {formatAmount(oc.CostPrice)}
                                </span>
                              ) : (
                                `₹${formatAmount(oc.CostPrice)}`
                              )
                            }
                            facts={[
                              [
                                "Applicable On",
                                oc.AdCostApplicableOn === "All"
                                  ? "One Time"
                                  : "Per Unit",
                              ],
                              ["HSN", oc.AdCostHSN],
                              ["GST", `${oc.AdCostGST}%`],
                            ]}
                            active={editOtherCostIndex === idx}
                            onEdit={() => handleEditOtherCost(idx)}
                            onRemove={() => handleRemoveOtherCost(idx)}
                            removeLabel="Remove additional cost"
                          />
                        ))}
                      </ul>
                    )}
                    {addingCost || editOtherCostIndex !== null ? (
                      <>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                          <div className="grid grid-cols-[minmax(0,1fr)] content-start gap-2">
                            <Label>Applicable On</Label>
                            <Select
                              value={otherCostForm.AdCostApplicableOn}
                              onValueChange={(v) =>
                                setOtherCostForm((prev) => ({
                                  ...prev,
                                  AdCostApplicableOn: v,
                                }))
                              }
                            >
                              <SelectTrigger>
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="All">
                                  One Time Cost
                                </SelectItem>
                                <SelectItem value="PerUnit">
                                  Per Unit
                                </SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="grid grid-cols-[minmax(0,1fr)] content-start gap-2">
                            <Label>Cost Price</Label>
                            <Input
                              type="number"
                              placeholder="0"
                              value={otherCostForm.CostPrice}
                              onChange={(e) =>
                                setOtherCostForm((prev) => ({
                                  ...prev,
                                  CostPrice: e.target.value,
                                }))
                              }
                            />
                          </div>
                          <div className="grid grid-cols-[minmax(0,1fr)] content-start gap-2">
                            <Label>Currency</Label>
                            <Select
                              value={otherCostForm.currencyType}
                              onValueChange={(v) =>
                                setOtherCostForm((prev) => ({
                                  ...prev,
                                  currencyType: v,
                                }))
                              }
                            >
                              <SelectTrigger>
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="₹">INR (₹)</SelectItem>
                                <SelectItem value="BXITokens">
                                  Trade Credits{" "}
                                  <img
                                    src={bxitoken}
                                    alt="Trade Credits"
                                    className="w-4 h-4 inline-block ml-1"
                                  />
                                </SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="grid grid-cols-[minmax(0,1fr)] content-start gap-2">
                            <Label>
                              HSN (
                              {hsnLengthLabel(requiredHsnLength, { isAdmin })})
                            </Label>
                            <Input
                              placeholder={
                                isAdmin || requiredHsnLength !== 6
                                  ? "e.g. 9983"
                                  : "e.g. 998346"
                              }
                              maxLength={hsnMaxLength}
                              value={otherCostForm.AdCostHSN}
                              onChange={(e) =>
                                setOtherCostForm((prev) => ({
                                  ...prev,
                                  AdCostHSN: sanitizeHsnInput(
                                    e.target.value,
                                    hsnMaxLength,
                                  ),
                                }))
                              }
                            />
                          </div>
                          <div className="grid grid-cols-[minmax(0,1fr)] content-start gap-2">
                            <Label>GST %</Label>
                            <Select
                              value={String(otherCostForm.AdCostGST)}
                              onValueChange={(v) =>
                                setOtherCostForm((prev) => ({
                                  ...prev,
                                  AdCostGST: Number(v),
                                }))
                              }
                            >
                              <SelectTrigger>
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {LISTING_GST_RATE_OPTIONS.map((n) => (
                                  <SelectItem key={n} value={n}>
                                    {formatListingGstPercentLabel(n)}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="grid grid-cols-[minmax(0,1fr)] content-start gap-2 md:col-span-2 lg:col-span-1">
                            <Label>Reason of Cost</Label>
                            <Input
                              placeholder="Describe the cost"
                              value={otherCostForm.ReasonOfCost}
                              onChange={(e) =>
                                setOtherCostForm((prev) => ({
                                  ...prev,
                                  ReasonOfCost: e.target.value,
                                }))
                              }
                            />
                          </div>
                        </div>
                        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => {
                              setEditOtherCostIndex(null);
                              setOtherCostForm({ ...emptyOtherCostForm });
                              setAddingCost(false);
                            }}
                            className={OUTLINE_BUTTON}
                          >
                            Cancel
                          </Button>
                          <Button
                            type="button"
                            onClick={handleAddOtherCost}
                            className={PRIMARY_BUTTON}
                          >
                            {editOtherCostIndex !== null
                              ? "Update Additional Cost"
                              : "Add Additional Cost"}
                          </Button>
                        </div>
                      </>
                    ) : (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setAddingCost(true)}
                        className={DASHED_BUTTON}
                        data-testid="btn-open-cost"
                      >
                        <Plus aria-hidden />
                        {otherCosts.length > 0
                          ? "Add another cost"
                          : "Add a cost"}
                      </Button>
                    )}
                  </FormCard>
                )}

                {/* Product Features */}
                {hasFeatures && (
                  <FormCard
                    icon={Sparkles}
                    title={
                      isVoucherCategory
                        ? "Voucher Features"
                        : "Product Features"
                    }
                    desc="Select the best features that describe your brand/product. The more features you write, the more you are discovered."
                    aside={
                      <span
                        className={cn(
                          "shrink-0 rounded-md px-2 text-xs font-semibold leading-6",
                          featureList.length >= PRODUCT_FEATURE_MIN
                            ? "bg-[#DCFCE7] text-[#15803D]"
                            : "bg-[#FEF3C7] text-[#92400E]",
                        )}
                      >
                        {featureList.length >= PRODUCT_FEATURE_MIN
                          ? `${featureList.length} added`
                          : `${featureList.length} of ${PRODUCT_FEATURE_MIN} needed`}
                      </span>
                    }
                  >
                    <div
                      aria-hidden
                      className="grid gap-1.5"
                      style={{
                        gridTemplateColumns: `repeat(${PRODUCT_FEATURE_MIN}, 1fr)`,
                      }}
                    >
                      {Array.from({ length: PRODUCT_FEATURE_MIN }, (_, i) => (
                        <span
                          key={i}
                          className={cn(
                            "h-1.5 rounded-full",
                            i < featureList.length
                              ? "bg-[#C64091]"
                              : "bg-[#E2E8F0]",
                          )}
                        />
                      ))}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] gap-4">
                      {featureOptions.length > 0 ? (
                        <div className="grid grid-cols-[minmax(0,1fr)] content-start gap-2">
                          <Label className="text-sm font-medium">
                            Select Best Features
                          </Label>
                          <Select
                            value={selectedFeature}
                            onValueChange={setSelectedFeature}
                            disabled={featuresLoading}
                          >
                            <SelectTrigger>
                              <SelectValue
                                placeholder={
                                  featuresLoading
                                    ? "Loading..."
                                    : "Select a feature"
                                }
                              />
                            </SelectTrigger>
                            <SelectContent>
                              {featureOptions
                                .filter(
                                  (o) =>
                                    isOtherFeatureOption(o.value) ||
                                    !featureList.some(
                                      (f) => f.name === o.value,
                                    ),
                                )
                                .map((o) => (
                                  <SelectItem key={o.value} value={o.value}>
                                    {o.label}
                                  </SelectItem>
                                ))}
                            </SelectContent>
                          </Select>
                        </div>
                      ) : (
                        <div className="grid grid-cols-[minmax(0,1fr)] content-start gap-2">
                          <Label className="text-sm font-medium">
                            Feature Name
                          </Label>
                          <Input
                            placeholder="e.g. Water Resistant"
                            value={selectedFeature}
                            onChange={(e) => setSelectedFeature(e.target.value)}
                          />
                        </div>
                      )}

                      <div className="grid grid-cols-[minmax(0,1fr)] content-start gap-2">
                        <Label className="text-sm font-medium">
                          Feature Description{" "}
                          <span className="text-red-500">*</span>
                        </Label>
                        <Input
                          ref={descriptionRef}
                          placeholder="Eg. Smart watch (max 75 characters)"
                          maxLength={75}
                          value={featureDescription}
                          onChange={(e) =>
                            setFeatureDescription(e.target.value)
                          }
                        />
                      </div>

                      <div className="flex items-end">
                        <Button
                          type="button"
                          onClick={handleAddFeature}
                          disabled={
                            featureList.length >= PRODUCT_FEATURE_MAX ||
                            !selectedFeature ||
                            !featureDescription?.trim()
                          }
                          className={cn(PRIMARY_BUTTON, "w-full")}
                        >
                          Add Feature
                        </Button>
                      </div>
                    </div>

                    {featureList.length > 0 && (
                      <ul className="grid gap-3 md:grid-cols-2">
                        {featureList.map((f, idx) => (
                          <li
                            key={idx}
                            className="flex min-w-0 items-start justify-between gap-3 rounded-xl border border-[#E2E8F0] px-4 py-3"
                          >
                            <div className="min-w-0">
                              <p className="break-words text-sm font-semibold text-[#0F172A]">
                                {f.name}
                              </p>
                              {f.description && f.description !== f.name && (
                                <p className="mt-0.5 break-words text-[13px] leading-5 text-[#334155]">
                                  {f.description}
                                </p>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => handleRemoveFeature(idx)}
                              aria-label={`Remove ${f.name}`}
                              className="shrink-0 rounded p-1 text-[#334155] hover:text-[#B91C1C]"
                            >
                              <X className="h-4 w-4" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </FormCard>
                )}

                {/* Tags – voucher categories */}
                {isVoucherCategory && (
                  <FormCard
                    icon={Tag}
                    title={
                      <>
                        Tags <span className="text-red-500">*</span>
                      </>
                    }
                    desc="Keywords that improve search visibility"
                  >
                    <div className="flex gap-2">
                      <Input
                        placeholder="Enter a tag (max 15 chars)"
                        maxLength={15}
                        value={tagInput}
                        onChange={(e) => setTagInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            const t = tagInput.trim();
                            if (t && !tags.includes(t)) {
                              setTags((prev) => [...prev, t]);
                              setTagInput("");
                            }
                          }
                        }}
                      />
                      <Button
                        type="button"
                        variant="outline"
                        className={OUTLINE_BUTTON}
                        onClick={() => {
                          const t = tagInput.trim();
                          if (t && !tags.includes(t)) {
                            setTags((prev) => [...prev, t]);
                            setTagInput("");
                          }
                        }}
                        disabled={
                          !tagInput.trim() || tags.includes(tagInput.trim())
                        }
                      >
                        <Tag className="w-4 h-4 mr-1" /> Add
                      </Button>
                    </div>
                    {tags.length === 0 && (
                      <p className="text-sm text-[#334155]">
                        Add at least one tag to continue.
                      </p>
                    )}
                    {tags.length > 0 && (
                      <div className="flex flex-wrap gap-2 mt-2">
                        {tags.map((t, i) => (
                          <div
                            key={i}
                            className="inline-flex items-center gap-2 rounded-lg bg-[#FCE7F3] px-3 py-1.5 text-sm font-medium text-[#A03375]"
                          >
                            <span className="truncate max-w-[140px]">{t}</span>

                            <button
                              type="button"
                              onClick={() =>
                                setTags((prev) =>
                                  prev.filter((_, idx) => idx !== i),
                                )
                              }
                              aria-label={`Remove ${t}`}
                              className="hover:text-[#B91C1C]"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </FormCard>
                )}
                {/* Actions */}
                <FormActionBar stillNeeded={stillNeeded}>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() =>
                      navigate(`/${category}/${prevPath}${id ? `/${id}` : ""}`)
                    }
                    className={cn(OUTLINE_BUTTON, "px-3 sm:px-5")}
                    data-testid="btn-back"
                  >
                    <ArrowLeft className="w-4 h-4 mr-2" />
                    Back
                  </Button>
                  <Button
                    type="button"
                    onClick={handleSaveAndNext}
                    disabled={
                      isSubmitting ||
                      productsVariations.length === 0 ||
                      (hasFeatures &&
                        featureList.length < PRODUCT_FEATURE_MIN) ||
                      (isVoucherCategory && tags.length < 1) ||
                      (category === "mobility" &&
                        productData?.HasRegistrationProcess === "Yes" &&
                        (!watch("registrationDetails")?.trim() ||
                          !watch("insuranceDetails")?.trim() ||
                          !watch("taxesDetails")?.trim()))
                    }
                    className={cn(
                      PRIMARY_BUTTON,
                      "flex-1 px-3 sm:min-w-[180px] sm:px-6 sm:flex-none",
                    )}
                    data-testid="btn-save-next"
                  >
                    {isSubmitting ? "Saving..." : "Save & Next"}
                    <ArrowRight className="w-4 h-4 ml-2" />
                  </Button>
                </FormActionBar>
              </form>
            </div>
          </main>
        </div>
      </div>
    </div>
  );
};

const QUICK_PERIODS = [
  { text: "None", value: "0", period: "Year" },
  { text: "6 months", value: "6", period: "Month" },
  { text: "1 year", value: "1", period: "Year" },
  { text: "2 years", value: "2", period: "Year" },
];

// Technical Information Step – weight, dimensions, warranty, additional info
export const TechInfo = ({ category }) => {
  useScrollToTopOnStepEnter();
  const [techInfoOpen, setTechInfoOpen] = useState(false);
  const navigate = useNavigate();
  const { id } = useParams();
  const location = useLocation();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [productData, setProductData] = useState(null);
  const [tags, setTags] = useState([]);
  const [currentTag, setCurrentTag] = useState("");
  const [amenityOptions, setAmenityOptions] = useState([]);
  const [realEstateDetails, setRealEstateDetails] = useState(() =>
    normalizeRealEstateDetails(),
  );
  const isRealEstate = category === "realestate";

  const { prev: prevPath, next: nextPath } = getPrevNextStepPaths(
    category,
    "techInfo",
    location?.pathname,
  );
  const prevStepPath = prevPath || "product-info";
  const nextStepPath = nextPath || "go-live";

  const {
    register,
    handleSubmit,
    formState: { errors },
    setValue,
    watch,
  } = useForm({
    defaultValues: {
      warrantyValue: "",
      warrantyPeriod: "Year",
      guaranteeValue: "",
      guaranteePeriod: "Year",
      weightBeforePacking: "",
      weightUnit: "Grams",
      packagingInstructions: "",
      usageInstructions: "",
    },
  });

  // Fetch product data
  useEffect(() => {
    if (!id) return;
    const fetchProduct = async () => {
      try {
        const res = await productApi.getProductById(id);
        const raw = res?.data ?? res;
        const data = raw?.body ?? raw?.data ?? raw;
        setProductData(data);
        if (category === "realestate") {
          setRealEstateDetails(normalizeRealEstateDetails(data?.RealEstateDetails));
        }
        const techInfo = data?.ProductTechInfo || {};
        if (techInfo) {
          if (techInfo.Warranty != null)
            setValue("warrantyValue", String(techInfo.Warranty));
          if (data?.WarrantyPeriod)
            setValue("warrantyPeriod", data.WarrantyPeriod);
          if (techInfo.Guarantee != null)
            setValue("guaranteeValue", String(techInfo.Guarantee));
          if (data?.GuaranteePeriod)
            setValue("guaranteePeriod", data.GuaranteePeriod);
          if (techInfo.WeightBeforePackingPerUnit != null)
            setValue(
              "weightBeforePacking",
              String(techInfo.WeightBeforePackingPerUnit),
            );
          if (data?.WeightBeforePackingPerUnitMeasurUnit)
            setValue("weightUnit", data.WeightBeforePackingPerUnitMeasurUnit);
          setValue(
            "packagingInstructions",
            techInfo.PackagingAndDeliveryInstructionsIfAny || "",
          );
          setValue(
            "usageInstructions",
            techInfo.InstructionsToUseProduct || "",
          );
          if (Array.isArray(techInfo.Tags) && techInfo.Tags.length > 0)
            setTags(techInfo.Tags);
        }
      } catch (error) {
        toast.error("We could not load this listing. Please refresh the page.");
      }
    };
    void fetchProduct();
  }, [id, setValue, category]);

  useEffect(() => {
    if (!isRealEstate) return;
    let cancelled = false;
    const loadAmenities = async () => {
      try {
        const endpoint = getFeatureEndpoint("realestate");
        const res = await api.get(endpoint);
        const root = res?.data?.data ?? res?.data?.body ?? res?.data;
        const list = Array.isArray(root) ? root : [];
        const kind = classifyRealEstateListing(
          productData?.ProductSubCategoryName,
        );
        const want = kind.isLand ? "land" : "built";
        const names = list
          .filter((item) => (item?.AppliesTo || "built") === want)
          .map((item) => item?.RealEstateFeature)
          .filter(Boolean);
        if (!cancelled) setAmenityOptions(names);
      } catch {
        if (!cancelled) setAmenityOptions([]);
      }
    };
    void loadAmenities();
    return () => {
      cancelled = true;
    };
  }, [isRealEstate, productData?.ProductSubCategoryName]);

  const onSubmit = async (data) => {
    if (!id) {
      toast.error("Product ID missing. Please start from General Information.");
      return;
    }
    if (!tags || tags.length < 1) {
      toast.error("Please add at least one tag");
      return;
    }
    if (isRealEstate && (!realEstateDetails.amenities || realEstateDetails.amenities.length < 1)) {
      toast.error("Select at least one amenity");
      return;
    }
    setIsSubmitting(true);
    try {
      const mergedTags = isRealEstate
        ? mergePlaceTags(tags, realEstateDetails)
        : tags;
      const payload = isRealEstate
        ? {
            _id: id,
            ProductUploadStatus: "technicalinformation",
            RealEstateDetails: serializeRealEstateDetails(realEstateDetails),
            ProductTechInfo: {
              ...(productData?.ProductTechInfo || {}),
              Tags: mergedTags,
              ProductUploadStatus: "technicalinformation",
            },
          }
        : {
        _id: id,
        // Save the last completed step as "Technical Information" so "Edit" routes correctly.
        ProductUploadStatus: "technicalinformation",
        WarrantyPeriod: data.warrantyPeriod,
        GuaranteePeriod: data.guaranteePeriod,
        WeightBeforePackingPerUnitMeasurUnit: data.weightUnit,
        ProductTechInfo: {
          Warranty: Number(data.warrantyValue),
          Guarantee: Number(data.guaranteeValue),
          WeightBeforePackingPerUnit: Number(data.weightBeforePacking),
          PackagingAndDeliveryInstructionsIfAny: data.packagingInstructions,
          InstructionsToUseProduct: data.usageInstructions,
          Tags: tags,
          // Keep nested status aligned with root so Seller Hub routing does not read "golive" before Go Live is saved.
          ProductUploadStatus: "technicalinformation",
        },
      };
      await productApi.updateProduct(payload);
      toast.success("Technical information saved!");
      const targetPath = `/${category}/${nextStepPath}/${id}`;
      void navigate(targetPath);
    } catch (error) {
      toast.error(
        getApiErrorMessage(error, error?.message || "Failed to save. Please try again."),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const pickPeriod = (name, value, period) => {
    setValue(`${name}Value`, value, { shouldValidate: true, shouldDirty: true });
    setValue(`${name}Period`, period, { shouldDirty: true });
  };
  const addTag = (value) => {
    const tag = value.trim();
    if (!tag || tags.includes(tag)) return false;
    setTags((prev) => [...prev, tag]);
    return true;
  };
  const addTypedTag = () => {
    if (addTag(currentTag)) setCurrentTag("");
  };
  const usedTags = tags.map((tag) => tag.toLowerCase());
  const suggestedTags = [
    productData?.ProductSubCategoryName,
    getStepCategoryName(category),
    ...(productData?.ProductFeatures || []).map((feature) => feature?.name),
  ]
    .map((tag) => String(tag || "").trim())
    .filter(
      (tag, i, all) =>
        tag &&
        tag.length <= 20 &&
        !isOtherFeatureOption(tag) &&
        !usedTags.includes(tag.toLowerCase()) &&
        all.indexOf(tag) === i,
    )
    .slice(0, 6);

  const isMissingNumber = (name) => {
    const value = watch(name);
    return value === "" || value == null || !(Number(value) >= 0);
  };
  const stillNeeded = [
    ...(isRealEstate
      ? [!realEstateDetails.amenities?.length && "an amenity"]
      : [
          isMissingNumber("warrantyValue") && "warranty",
          isMissingNumber("guaranteeValue") && "guarantee",
          !watch("weightBeforePacking") && "weight",
          !watch("packagingInstructions")?.trim() && "packaging instructions",
          !watch("usageInstructions")?.trim() && "instructions to use",
        ]),
    tags.length < 1 && "a tag",
  ].filter(Boolean);

  return (
    <div
      className="min-h-screen bg-[#F8F9FA] py-4"
      data-testid="tech-info-page"
    >
      <div className="form-container">
        <div className="stepper-layout">
          <aside className="stepper-rail">
            <Stepper
              currentStep={3}
              category={category}
              completedSteps={[1, 2]}
            />
            <ListingPreviewCard
              category={category}
              name={productData?.ProductName}
              subtitle={productData?.ProductSubtitle}
              subcategory={productData?.ProductSubCategoryName}
              photo={productData?.ProductImages?.[0]?.url}
              pricing={getListingCardPrice(productData || {})}
            />
          </aside>

          <main className="stepper-content">
            <div>
              <div className="mb-3 flex items-center gap-2">
                <h2 className="font-[Inter] text-xl font-bold tracking-[-0.01em] text-[#0F172A]">
                  Technical Information - {getStepCategoryName(category)}
                </h2>
                <TooltipProvider>
                  <Tooltip open={techInfoOpen} onOpenChange={setTechInfoOpen}>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        onClick={() => setTechInfoOpen((open) => !open)}
                        className="inline-flex text-[#334155] hover:text-[#C64091]"
                        aria-label="More about Technical Information"
                        aria-expanded={techInfoOpen}
                      >
                        <InfoIcon className="w-4 h-4" />
                      </button>
                    </TooltipTrigger>
                    <TooltipContent className="w-64 rounded-lg px-3 py-2 text-xs leading-relaxed text-white">
                      Technical Information refers to specific details and
                      specifications about a product's technical aspects,
                      packaging material, packaging size, Dimensions, logistics,
                      go live information for your offered product, This is
                      Crucial Information from Logistics and Buying Perspective
                      for making Informed Decisions.
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              </div>

              <form
                onSubmit={handleSubmit(onSubmit)}
                className="grid grid-cols-[minmax(0,1fr)] gap-4"
              >
                {isRealEstate ? (
                  <RealEstateTechFields
                    subcategoryLabel={productData?.ProductSubCategoryName || ""}
                    details={realEstateDetails}
                    onChange={setRealEstateDetails}
                    amenityOptions={amenityOptions}
                  />
                ) : (
                  <>
                    <FormCard
                      icon={ShieldCheck}
                      title="Warranty & Guarantee"
                      desc="Not offering one? Choose None."
                    >
                      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                      <div className="grid grid-cols-[minmax(0,1fr)] content-start gap-2">
                        <Label htmlFor="warrantyValue">
                          Warranty <span className="text-red-500">*</span>
                        </Label>
                        <div className="flex gap-2">
                          <Input
                            id="warrantyValue"
                            type="number"
                            min={0}
                            placeholder="1"
                            {...register("warrantyValue", {
                              required: "Warranty is required",
                              min: 0,
                            })}
                            className={errors.warrantyValue ? "border-red-500" : ""}
                          />
                          <Select
                            value={watch("warrantyPeriod")}
                            onValueChange={(v) => setValue("warrantyPeriod", v)}
                          >
                            <SelectTrigger className="w-28 shrink-0" aria-label="Warranty period">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="Year">Year</SelectItem>
                              <SelectItem value="Month">Month</SelectItem>
                              <SelectItem value="Days">Days</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {QUICK_PERIODS.map(({ text, value, period }) => (
                            <ChoiceChip
                              key={text}
                              className="h-8 px-3 text-[13px]"
                              selected={
                                watch("warrantyValue") === value &&
                                (value === "0" || watch("warrantyPeriod") === period)
                              }
                              onClick={() => pickPeriod("warranty", value, period)}
                            >
                              {text}
                            </ChoiceChip>
                          ))}
                        </div>
                        {errors.warrantyValue && (
                          <p className="text-xs text-red-600">{errors.warrantyValue.message}</p>
                        )}
                      </div>
                      <div className="grid grid-cols-[minmax(0,1fr)] content-start gap-2">
                        <Label htmlFor="guaranteeValue">
                          Guarantee <span className="text-red-500">*</span>
                        </Label>
                        <div className="flex gap-2">
                          <Input
                            id="guaranteeValue"
                            type="number"
                            min={0}
                            placeholder="1"
                            {...register("guaranteeValue", {
                              required: "Guarantee is required",
                              min: 0,
                            })}
                            className={errors.guaranteeValue ? "border-red-500" : ""}
                          />
                          <Select
                            value={watch("guaranteePeriod")}
                            onValueChange={(v) => setValue("guaranteePeriod", v)}
                          >
                            <SelectTrigger className="w-28 shrink-0" aria-label="Guarantee period">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="Year">Year</SelectItem>
                              <SelectItem value="Month">Month</SelectItem>
                              <SelectItem value="Days">Days</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {QUICK_PERIODS.map(({ text, value, period }) => (
                            <ChoiceChip
                              key={text}
                              className="h-8 px-3 text-[13px]"
                              selected={
                                watch("guaranteeValue") === value &&
                                (value === "0" || watch("guaranteePeriod") === period)
                              }
                              onClick={() => pickPeriod("guarantee", value, period)}
                            >
                              {text}
                            </ChoiceChip>
                          ))}
                        </div>
                        {errors.guaranteeValue && (
                          <p className="text-xs text-red-600">{errors.guaranteeValue.message}</p>
                        )}
                      </div>
                      </div>
                    </FormCard>

                    <FormCard
                      icon={Scale}
                      title="Weight Before Packing (per unit)"
                      desc="The weight of one piece, without its box."
                    >
                      <div className="grid grid-cols-[minmax(0,1fr)] content-start gap-2 md:max-w-[50%]">
                        <Label htmlFor="weightBeforePacking">
                          Weight <span className="text-red-500">*</span>
                        </Label>
                        <div className="flex gap-2">
                          <Input
                            id="weightBeforePacking"
                            type="number"
                            min={1}
                            step="any"
                            placeholder="1"
                            {...register("weightBeforePacking", {
                              required: "Weight is required",
                              min: 1,
                            })}
                            className={errors.weightBeforePacking ? "border-red-500" : ""}
                          />
                          <Select
                            value={watch("weightUnit")}
                            onValueChange={(v) => setValue("weightUnit", v)}
                          >
                            <SelectTrigger className="w-32 shrink-0" aria-label="Weight unit">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="Grams">Grams</SelectItem>
                              <SelectItem value="KiloGrams">KiloGrams</SelectItem>
                              <SelectItem value="ml">ml</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        {errors.weightBeforePacking && (
                          <p className="text-xs text-red-600">{errors.weightBeforePacking.message}</p>
                        )}
                        {watch("weightUnit") === "KiloGrams" &&
                          Number(watch("weightBeforePacking")) > 0 &&
                          Number(watch("weightBeforePacking")) < 1 && (
                            <p role="status" className="text-xs text-red-600">
                              For less than 1 kg, enter the weight in Grams.
                            </p>
                          )}
                      </div>
                    </FormCard>

                    <FormCard
                      icon={PackageOpen}
                      title="Packing and use"
                      desc="Help the buyer receive it safely and use it well."
                    >
                      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                      <div className="grid grid-cols-[minmax(0,1fr)] content-start gap-2">
                        <Label htmlFor="packagingInstructions">
                          Packaging instructions <span className="text-red-500">*</span>
                        </Label>
                        <Textarea
                          id="packagingInstructions"
                          rows={4}
                          placeholder="Add packaging and delivery instructions..."
                          {...register("packagingInstructions", {
                            required: "Packaging instructions are required",
                          })}
                          className={errors.packagingInstructions ? "border-red-500" : ""}
                        />
                        {errors.packagingInstructions && (
                          <p className="text-xs text-red-600">{errors.packagingInstructions.message}</p>
                        )}
                      </div>
                      <div className="grid grid-cols-[minmax(0,1fr)] content-start gap-2">
                        <Label htmlFor="usageInstructions">
                          Instructions to use product <span className="text-red-500">*</span>
                        </Label>
                        <Textarea
                          id="usageInstructions"
                          rows={4}
                          placeholder="Add instructions to use this product..."
                          {...register("usageInstructions", {
                            required: "Instructions are required",
                          })}
                          className={errors.usageInstructions ? "border-red-500" : ""}
                        />
                        {errors.usageInstructions && (
                          <p className="text-xs text-red-600">{errors.usageInstructions.message}</p>
                        )}
                      </div>
                      </div>
                    </FormCard>
                  </>
                )}

                {/* Tags (min 1) */}
                <FormCard
                  icon={Tag}
                  title={
                    <>
                      Tags <span className="text-red-500">*</span>
                    </>
                  }
                  desc="Words buyers may search for. Add at least one tag to continue."
                >
                  <div className="flex gap-2">
                    <Input
                      aria-label="Tag"
                      value={currentTag}
                      onChange={(e) => setCurrentTag(e.target.value.slice(0, 20))}
                      onKeyDown={(e) => {
                        if (e.key === " " && e.target.selectionStart === 0) e.preventDefault();
                        if (e.key === "Enter") {
                          e.preventDefault();
                          addTypedTag();
                        }
                      }}
                      placeholder="Type a tag and press Enter"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      className={OUTLINE_BUTTON}
                      disabled={!currentTag.trim()}
                      onClick={addTypedTag}
                    >
                      Add
                    </Button>
                  </div>
                  {tags.length > 0 && (
                    <ul className="flex flex-wrap gap-2" aria-label="Added tags">
                      {tags.map((t) => (
                        <li
                          key={t}
                          className="inline-flex max-w-full items-center gap-2 rounded-lg bg-[#FCE7F3] px-3 py-1.5 text-sm font-medium text-[#A03375]"
                        >
                          <span className="min-w-0 break-words">{t}</span>
                          <button
                            type="button"
                            onClick={() => setTags((p) => p.filter((x) => x !== t))}
                            aria-label={`Remove ${t}`}
                            className="hover:text-[#B91C1C]"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                  {suggestedTags.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[13px] text-[#334155]">Suggested:</span>
                      {suggestedTags.map((t) => (
                        <ChoiceChip
                          key={t}
                          className="inline-flex h-8 items-center gap-1 px-3 text-[13px]"
                          onClick={() => addTag(t)}
                        >
                          <Plus className="h-3.5 w-3.5 text-[#C64091]" aria-hidden /> {t}
                        </ChoiceChip>
                      ))}
                    </div>
                  )}
                </FormCard>

                {/* Actions */}
                <FormActionBar stillNeeded={stillNeeded}>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() =>
                      navigate(
                        `/${category}/${prevStepPath}${id ? `/${id}` : ""}`,
                      )
                    }
                    className={cn(OUTLINE_BUTTON, "px-3 sm:px-5")}
                    data-testid="btn-back"
                  >
                    <ArrowLeft className="w-4 h-4 mr-2" />
                    Back
                  </Button>
                  <Button
                    type="submit"
                    disabled={
                      isSubmitting ||
                      tags.length < 1 ||
                      (isRealEstate
                        ? !realEstateDetails.amenities?.length
                        : watch("warrantyValue") === "" ||
                          watch("warrantyValue") === undefined ||
                          watch("warrantyValue") === null ||
                          Number.isNaN(Number(watch("warrantyValue"))) ||
                          Number(watch("warrantyValue")) < 0 ||
                          watch("guaranteeValue") === "" ||
                          watch("guaranteeValue") === undefined ||
                          watch("guaranteeValue") === null ||
                          Number.isNaN(Number(watch("guaranteeValue"))) ||
                          Number(watch("guaranteeValue")) < 0 ||
                          !watch("weightBeforePacking") ||
                          !watch("packagingInstructions")?.trim() ||
                          !watch("usageInstructions")?.trim())
                    }
                    className={cn(PRIMARY_BUTTON, "flex-1 px-3 sm:min-w-[180px] sm:flex-none sm:px-6")}
                    data-testid="btn-save-next"
                  >
                    {isSubmitting ? "Saving..." : "Save & Next"}
                    <ArrowRight className="w-4 h-4 ml-2" />
                  </Button>
                </FormActionBar>
              </form>
            </div>
          </main>
        </div>
      </div>
    </div>
  );
};

// Go Live Step – Product Images, Size Chart, Listing Period (from bxi-dashboard GoLive)
const MEDIA_CATEGORIES = ["mediaonline", "mediaoffline"];
const RESTRICTED_ASPECT_CATEGORIES = [
  "textile",
  "officesupply",
  "lifestyle",
  "others",
];
const MIN_GO_LIVE_IMAGES = 3;
const MAX_GO_LIVE_IMAGES = 6;
const SIZE_CHART_TYPES = ["image/jpeg", "image/png", "image/webp"];
const LISTING_PERIODS = [
  { text: "30 days", days: 30 },
  { text: "90 days", days: 90 },
  { text: "180 days", days: 180 },
  { text: "1 year", days: 365 },
];

function isHoardingMediaProduct(data) {
  if (!data) return false;
  if (data.Hoarding_list_id) return true;
  const sub = String(data.ProductSubCategoryName || "").toLowerCase();
  if (sub.includes("hoard")) return true;
  const cat = String(data.ProductCategoryName || "").toLowerCase();
  if (cat.includes("hoard")) return true;
  return false;
}

export const GoLive = ({ category, mediaOnlinePreviewPath }) => {
  useScrollToTopOnStepEnter();
  const navigate = useNavigate();
  const { id } = useParams();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  /** In display order. Saved photos have only a url; new ones also a file. */
  const [photos, setPhotos] = useState([]);
  const [loadFailed, setLoadFailed] = useState(false);
  const [sizechart, setSizechart] = useState(null);
  const [sizeChartPreview, setSizeChartPreview] = useState(null);
  const [productData, setProductData] = useState(null);
  const [failedPreviewSources, setFailedPreviewSources] = useState([]);
  const [isPreparing, setIsPreparing] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadError, setUploadError] = useState(null);
  const inputRef = React.useRef(null);
  const sizechartRef = React.useRef(null);
  const changeRef = React.useRef(null);
  const changeIndexRef = React.useRef(null);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
  } = useForm({
    defaultValues: {
      listPeriod: "",
    },
  });

  const isMediaCategory = MEDIA_CATEGORIES.includes(category);
  const requiresListingPeriod = !isMediaCategory;
  const hasRestrictedAspect = RESTRICTED_ASPECT_CATEGORIES.includes(category);
  const goLiveImagesStillNeeded = Math.max(0, MIN_GO_LIVE_IMAGES - photos.length);

  const isVoucherDesignStep = location.pathname.includes("voucherdesign");
  const stepKey = isVoucherDesignStep ? "voucherDesign" : "goLive";
  const fromHoarding = searchParams.get("from") === "hoarding";
  const treatAsHoardingGoLive =
    Boolean(id) &&
    category === "mediaonline" &&
    (fromHoarding || isHoardingMediaProduct(productData));
  const { prev: prevStepPath } = getPrevNextStepPaths(
    category,
    stepKey,
    location?.pathname,
  );
  const goLiveBackPath = treatAsHoardingGoLive
    ? "mediaofflinehoardingtechinfo"
    : prevStepPath || "tech-info";
  const goLiveBackCategory = treatAsHoardingGoLive ? "mediaoffline" : category;

  useEffect(() => {
    if (!id) return;
    productApi
      .getProductById(id)
      .then((res) => {
        const data = res?.data?.body ?? res?.data ?? res;
        setProductData(data);
        if (data?.listperiod) setValue("listPeriod", String(data.listperiod));
        const saved = (data?.ProductImages || [])
          .map((img) => ({ url: typeof img === "string" ? img : img?.url }))
          .filter((photo) => photo.url);
        setPhotos(saved);
        const existingSizeChartUrl = data?.SizeChart?.[0]?.url;
        if (existingSizeChartUrl) {
          setSizeChartPreview(existingSizeChartUrl);
        }
      })
      .catch(() => setLoadFailed(true));
  }, [id, setValue]);

  /** The usable image files of a selection, or null after telling what is wrong. */
  const getValidImages = (selected) => {
    const images = Array.from(selected).filter((f) =>
      f.type?.startsWith("image/"),
    );
    if (images.length === 0) {
      toast.error("Only image files are allowed");
      return null;
    }

    if (images.some((f) => photos.some((p) => p.name === f.name))) {
      toast.error("Duplicate files are not allowed");
      return null;
    }
    return images;
  };

  /** Photos over 1 MB are made smaller here, so the seller never has to do it. */
  const toPhotos = async (images) => {
    setIsPreparing(true);
    try {
      // One by one: many large photos at once can run a phone out of memory.
      const ready = [];
      for (const image of images) {
        try {
          const file = await shrinkPhoto(image);
          ready.push({ file, name: image.name, url: URL.createObjectURL(file) });
        } catch (err) {
          toast.error(err.message);
        }
      }
      return ready;
    } finally {
      setIsPreparing(false);
    }
  };

  const processFiles = async (selected) => {
    if (!productData || isPreparing) return;
    const images = getValidImages(selected);
    if (!images) return;
    if (photos.length + images.length > MAX_GO_LIVE_IMAGES) {
      toast.error(
        `You can have up to ${MAX_GO_LIVE_IMAGES} photos. Remove or change one first.`,
      );
      return;
    }
    const added = await toPhotos(images);
    setPhotos((current) => [...current, ...added]);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    const dropped = e.dataTransfer?.files;
    if (dropped?.length) void processFiles(dropped);
  };

  const handleFileChange = (e) => {
    // Copied first: clearing the input also empties its list.
    const selected = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (selected.length) void processFiles(selected);
  };

  const releasePhoto = (photo) => {
    if (photo?.file) URL.revokeObjectURL(photo.url);
  };

  const handleRemovePhoto = (index) => {
    releasePhoto(photos[index]);
    setPhotos(photos.filter((_, i) => i !== index));
  };

  /** Buyers see the first photo on the marketplace card. */
  const handleMakeCover = (index) =>
    setPhotos([photos[index], ...photos.filter((_, i) => i !== index)]);

  const handleChangePhotoClick = (index) => {
    changeIndexRef.current = index;
    changeRef.current?.click();
  };

  /** The new photo takes the place of the old one. */
  const handleChangePhoto = async (e) => {
    const index = changeIndexRef.current;
    const images = e.target.files?.length ? getValidImages(e.target.files) : null;
    e.target.value = "";
    if (!images || !photos[index] || isPreparing) return;
    const replaced = photos[index];
    const [photo] = await toPhotos(images.slice(0, 1));
    if (!photo) return;
    releasePhoto(replaced);
    setPhotos((current) => current.map((p) => (p === replaced ? photo : p)));
  };

  const handleSizeChartChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!SIZE_CHART_TYPES.includes(file.type)) {
      toast.error("The size chart must be a JPG, PNG or WEBP image");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Size chart max 5MB");
      return;
    }
    setSizechart(file);
    const reader = new FileReader();
    reader.onloadend = () => setSizeChartPreview(reader.result);
    reader.readAsDataURL(file);
    if (sizechartRef.current) sizechartRef.current.value = "";
  };

  const handleSizeChartDrop = (e) => {
    e.preventDefault();
    const f = e.dataTransfer?.files?.[0];
    if (f) handleSizeChartChange({ target: { files: [f] } });
  };

  const handleRemoveSizeChart = () => {
    setSizechart(null);
    setSizeChartPreview(productData?.SizeChart?.[0]?.url || null);
  };

  const coverPhoto = photos[0]?.url;
  const daysToExpiry =
    requiresListingPeriod && productData?.ExpiryDate
      ? Math.floor(
          (new Date(productData.ExpiryDate) - Date.now()) / (1000 * 3600 * 24),
        )
      : null;
  const maxListingDays =
    daysToExpiry === null ? 365 : Math.min(365, daysToExpiry);
  const listPeriod = String(watch("listPeriod") ?? "").trim();
  const listPeriodDays = Number(listPeriod);
  const getListPeriodError = () => {
    if (!requiresListingPeriod) return "";
    if (maxListingDays < 1)
      return "This product has expired. Please update its expiry date.";
    if (!listPeriod) return "";
    if (
      Number.isInteger(listPeriodDays) &&
      listPeriodDays >= 1 &&
      listPeriodDays <= maxListingDays
    )
      return "";
    return `Enter a whole number from 1 to ${maxListingDays}.`;
  };
  const listPeriodError = getListPeriodError();
  const stillNeeded = [
    goLiveImagesStillNeeded > 0 &&
      `${goLiveImagesStillNeeded} ${photos.length ? "more " : ""}photo${goLiveImagesStillNeeded > 1 ? "s" : ""}`,
    requiresListingPeriod &&
      (!listPeriod || listPeriodError) &&
      (maxListingDays < 1 ? "a new expiry date" : "listing period"),
  ].filter(Boolean);

  const handleGoToPreview = async (data) => {
    setUploadError(null);
    if (!productData) return;
    if (photos.length < MIN_GO_LIVE_IMAGES) {
      toast.error(`Please upload at least ${MIN_GO_LIVE_IMAGES} images`);
      return;
    }
    if (requiresListingPeriod) {
      const val = data.listPeriod?.toString()?.trim();
      if (!val && !productData?.listperiod) {
        toast.error("Please enter the listing period (days)");
        return;
      }
      const num = Number.parseInt(val || productData?.listperiod || "0", 10);
      if (num < 1 || num > 365) {
        toast.error("Listing period must be between 1 and 365 days");
        return;
      }
      if (productData?.ExpiryDate) {
        const daysToExpiry = Math.floor(
          (new Date(productData.ExpiryDate) - Date.now()) / (1000 * 3600 * 24),
        );
        if (daysToExpiry < 1) {
          toast.error("This product has expired. Please update its expiry date.");
          return;
        }
        if (num > daysToExpiry) {
          toast.error(
            `The product expires in ${daysToExpiry} days, so it cannot be listed for longer than that.`,
          );
          return;
        }
      }
    }
    const formData = new FormData();
    formData.append("id", id);
    formData.append("ProductUploadStatus", "golive");
    // Media is not delisted by listing period; do not send listperiod (avoids legacy "1 day" payloads).
    if (!isMediaCategory) {
      formData.append(
        "listperiod",
        data.listPeriod || productData?.listperiod || "70",
      );
    }
    formData.append("ListingType", productData?.ListingType || "Product");
    formData.append("productName", productData?.ProductName || "");
    formData.append(
      "productSubCategory",
      productData?.ProductSubCategory || "",
    );
    formData.append(
      "productDescription",
      productData?.ProductDescription || "",
    );
    // Tells the server the order, and which saved photos were removed.
    let newPhotoCount = 0;
    const photoLayout = photos.map((photo) => {
      if (!photo.file) return photo.url;
      formData.append("files", photo.file);
      newPhotoCount += 1;
      return `new:${newPhotoCount - 1}`;
    });
    formData.append("photoLayout", JSON.stringify(photoLayout));
    if (sizechart) formData.append("sizechart", sizechart);
    setIsUploading(true);
    setUploadProgress(0);
    try {
      const response = await productApi.productMutationFormData(
        formData,
        (ev) => {
          if (ev.total)
            setUploadProgress(Math.round((ev.loaded * 100) / ev.total));
        },
      );
      toast.success("Photos saved! Redirecting to preview.");
      if (isMediaCategory) {
        const base = treatAsHoardingGoLive
          ? "/hoardingmediaofflineproductpreview"
          : (mediaOnlinePreviewPath || "/mediaonlineproductpreview").replace(
            /\/$/,
            "",
          );
        void navigate(`${base}/${id}`);
      } else {
        void navigate(`/allproductpreview/${id}`);
      }
    } catch (err) {
      const apiMessage = err?.response?.data?.message || "";
      const apiError = err?.response?.data?.error || "";
      const rawMessage = String(err?.message || "");
      const isFileTooLarge =
        /file too large/i.test(apiMessage) ||
        /file too large/i.test(apiError) ||
        /file too large/i.test(rawMessage) ||
        err?.response?.data?.code === "LIMIT_FILE_SIZE";
      const friendlyMessage = isFileTooLarge
        ? "One or more files are too large. Please choose smaller files and try again."
        : apiMessage || rawMessage || "Upload failed. Please try again.";
      setUploadError(friendlyMessage);
      toast.error(friendlyMessage);
    } finally {
      setIsUploading(false);
      setUploadProgress(0);
    }
  };

  return (
    <div className="min-h-screen py-4" data-testid="go-live-page">
      <div className="form-container">
        <div className="stepper-layout">
          <aside className="stepper-rail">
            <Stepper
              currentStep={4}
              category={category}
              completedSteps={[1, 2, 3]}
            />
            <ListingPreviewCard
              category={category}
              name={productData?.ProductName}
              subtitle={productData?.ProductSubtitle}
              subcategory={productData?.ProductSubCategoryName}
              photo={
                failedPreviewSources.includes(coverPhoto) ? undefined : coverPhoto
              }
              onPhotoError={() =>
                setFailedPreviewSources((prev) => [...prev, coverPhoto])
              }
              pricing={getListingCardPrice(productData || {})}
              largePhoto
            />
          </aside>

          <main className="stepper-content">
            <div className="mb-3 flex items-center gap-2">
              <h2 className="font-[Inter] text-xl font-bold tracking-[-0.01em] text-[#0F172A]">
                Go Live - Product Images
              </h2>
              <InfoTip label="More about Go Live">
                Go to preview at which something becomes available to use and
                purchased by other members on the platform.
              </InfoTip>
            </div>

            <form
              noValidate
              onSubmit={handleSubmit(handleGoToPreview)}
              className="grid grid-cols-[minmax(0,1fr)] gap-4"
            >
              {loadFailed && (
                <p role="alert" className={ERROR_BOX}>
                  We could not load this listing. Please refresh the page.
                </p>
              )}

              <FormCard
                icon={ImageIcon}
                title={
                  <span>
                    Product Images <span className="text-red-500">*</span>{" "}
                    <InfoTip label="More about Product Images">
                      Mandatory Photos: Please upload 3 clear product photos
                      with a white background, high resolution, including both
                      close and distant views. If the product is on display or
                      shown in use, kindly include those views as well.
                    </InfoTip>
                  </span>
                }
                desc="Upload high-quality product images to showcase your product"
                aside={
                  <span
                    data-testid="photo-count"
                    className={cn(
                      "shrink-0 rounded-md px-2 text-xs font-semibold leading-6",
                      goLiveImagesStillNeeded > 0
                        ? "bg-[#FEF3C7] text-[#92400E]"
                        : "bg-[#DCFCE7] text-[#15803D]",
                    )}
                  >
                    {goLiveImagesStillNeeded > 0
                      ? `${photos.length} of ${MIN_GO_LIVE_IMAGES} needed`
                      : `${photos.length} of ${MAX_GO_LIVE_IMAGES} photos`}
                  </span>
                }
              >
                <input
                  ref={inputRef}
                  type="file"
                  multiple
                  accept="image/png,image/jpeg,image/gif,image/webp,image/jpg"
                  onChange={handleFileChange}
                  className="hidden"
                  data-testid="add-photos-input"
                />
                <input
                  ref={changeRef}
                  type="file"
                  accept="image/png,image/jpeg,image/gif,image/webp,image/jpg"
                  onChange={handleChangePhoto}
                  className="hidden"
                  data-testid="change-photo-input"
                />

                {photos.length === 0 ? (
                  <button
                    type="button"
                    disabled={!productData}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={handleDrop}
                    onClick={() => inputRef.current?.click()}
                    className="w-full rounded-xl border-2 border-dashed border-[#E9A8CF] bg-[#FEF7FC] px-4 py-9 text-center enabled:hover:border-[#C64091] disabled:opacity-60"
                  >
                    <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[#FCE7F3] text-[#C64091]">
                      <CloudUpload className="h-7 w-7" aria-hidden />
                    </span>
                    <span className="mt-4 block text-base font-bold text-[#0F172A]">
                      Drag & Drop images here
                    </span>
                    <span className="mt-1 block text-sm text-[#334155]">
                      or{" "}
                      <span className="font-semibold text-[#C64091] underline">
                        browse files
                      </span>{" "}
                      (Select multiple)
                    </span>
                  </button>
                ) : (
                  <ul
                    aria-label="Your photos"
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={handleDrop}
                    className="grid grid-cols-2 gap-3 sm:grid-cols-3"
                  >
                    {photos.map((photo, idx) => (
                      <li
                        key={photo.url}
                        data-testid="listing-photo"
                        className={cn(
                          "overflow-hidden rounded-xl border bg-white",
                          idx === 0 ? "border-[#C64091]" : "border-[#E2E8F0]",
                        )}
                      >
                        <div className="relative aspect-square">
                          <img
                            src={photo.url}
                            alt={`Listing ${idx + 1}`}
                            className="h-full w-full object-contain"
                          />
                          {photo.file && (
                            <span className="absolute left-2 top-2 rounded-md bg-[#15803D] px-2 text-[11px] font-semibold leading-5 text-white">
                              New
                            </span>
                          )}
                        </div>
                        <div className="flex items-center justify-between border-t border-[#E2E8F0] py-1 pl-2.5 pr-1 text-xs font-semibold">
                          {idx === 0 ? (
                            <span className="text-[#A03375]">Cover photo</span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleMakeCover(idx)}
                              aria-label={`Make photo ${idx + 1} the cover`}
                              className="h-8 text-left text-[#0F172A] hover:text-[#C64091]"
                            >
                              Make cover
                            </button>
                          )}
                          <span className="flex shrink-0">
                            <button
                              type="button"
                              onClick={() => handleChangePhotoClick(idx)}
                              aria-label={`Change photo ${idx + 1}`}
                              title="Change"
                              className="grid h-8 w-7 place-items-center rounded-md text-[#0F172A] hover:text-[#C64091]"
                            >
                              <RefreshCw className="h-3.5 w-3.5" aria-hidden />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemovePhoto(idx)}
                              aria-label={`Remove photo ${idx + 1}`}
                              title="Remove"
                              className="grid h-8 w-7 place-items-center rounded-md text-[#B91C1C] hover:bg-[#FEF2F2]"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden />
                            </button>
                          </span>
                        </div>
                      </li>
                    ))}
                    {photos.length < MAX_GO_LIVE_IMAGES && (
                      <li>
                        <button
                          type="button"
                          onClick={() => inputRef.current?.click()}
                          className="flex h-full min-h-[150px] w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#E9A8CF] bg-[#FEF7FC] p-3 text-sm font-semibold text-[#C64091] hover:border-[#C64091]"
                        >
                          <CloudUpload className="h-6 w-6" aria-hidden />
                          Add photos
                          {goLiveImagesStillNeeded > 0 && (
                            <span className="text-xs font-medium text-[#334155]">
                              {goLiveImagesStillNeeded} more required
                            </span>
                          )}
                        </button>
                      </li>
                    )}
                  </ul>
                )}

                <dl className="flex flex-wrap gap-x-6 gap-y-2 text-[13px]">
                  {[
                    ["Photos", `${MIN_GO_LIVE_IMAGES} to ${MAX_GO_LIVE_IMAGES}`],
                    ["Type", "JPEG, PNG, GIF, WEBP"],
                    ["Size", "Over 1 MB is made smaller for you"],
                    [
                      "Shape",
                      hasRestrictedAspect
                        ? "4:3, 3:2, 16:9"
                        : "4:3, 3:2, 16:9 or 32:9",
                    ],
                  ].map(([label, value]) => (
                    <div key={label} className="flex gap-1.5">
                      <dt className="text-[#334155]">{label}:</dt>
                      <dd className="font-semibold text-[#0F172A]">{value}</dd>
                    </div>
                  ))}
                </dl>
              </FormCard>

              {!isMediaCategory && (
                <FormCard
                  icon={Ruler}
                  title={
                    <span>
                      Size Chart & Additional Documents{" "}
                      <InfoTip label="More about Size Chart and Additional Documents">
                        Size Chart & Additional Documents: upload clear
                        dimension/size chart files and any product packing or
                        logistics documents. Include details on dimensions,
                        material, and assembly instructions for accurate listing
                        and buyer confidence.
                      </InfoTip>
                    </span>
                  }
                  aside={<OptionalTag />}
                >
                  <input
                    ref={sizechartRef}
                    type="file"
                    accept=".png,.jpeg,.jpg,.webp"
                    onChange={handleSizeChartChange}
                    className="hidden"
                    data-testid="size-chart-input"
                  />
                  {sizeChartPreview ? (
                    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[#E2E8F0] p-3">
                      <img
                        src={sizeChartPreview}
                        alt="Size chart"
                        className="h-16 w-16 shrink-0 rounded-lg border border-[#E2E8F0] object-contain"
                      />
                      <p className="min-w-0 flex-1 basis-24 break-words text-sm font-semibold text-[#0F172A]">
                        {sizechart?.name || "Size chart"}
                      </p>
                      <div className="flex gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          className={cn(OUTLINE_BUTTON, "h-9 px-3 text-[13px]")}
                          onClick={() => sizechartRef.current?.click()}
                        >
                          Change
                        </Button>
                        {sizechart && (
                          <button
                            type="button"
                            onClick={handleRemoveSizeChart}
                            aria-label="Remove size chart"
                            className="grid h-9 w-9 place-items-center rounded-lg border border-[#E2E8F0] bg-white text-[#B91C1C] hover:border-[#B91C1C]"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden />
                          </button>
                        )}
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={handleSizeChartDrop}
                      onClick={() => sizechartRef.current?.click()}
                      className="flex w-full flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-xl border-2 border-dashed border-[#E2E8F0] px-4 py-5 text-center hover:border-[#C64091]"
                    >
                      <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#C64091]">
                        <CloudUpload className="h-5 w-5" aria-hidden />
                        Upload Size Chart / Dimensions
                      </span>
                      <span className="text-[13px] text-[#334155]">
                        JPG, PNG, JPEG, WEBP (Max 5 MB)
                      </span>
                    </button>
                  )}
                </FormCard>
              )}

              {requiresListingPeriod && (
                <FormCard
                  icon={CalendarDays}
                  title={
                    <>
                      Listing Period <span className="text-red-500">*</span>
                    </>
                  }
                  desc="How many days buyers can see this listing."
                >
                  <div className="grid grid-cols-[minmax(0,1fr)] gap-3">
                    <div className="flex flex-wrap gap-2">
                      {LISTING_PERIODS.map(({ text, days }) => (
                        <ChoiceChip
                          key={days}
                          selected={listPeriodDays === days}
                          disabled={days > maxListingDays}
                          onClick={() => setValue("listPeriod", String(days))}
                        >
                          {text}
                        </ChoiceChip>
                      ))}
                    </div>
                    <div className="flex items-center gap-2">
                      <Label htmlFor="listPeriod" className="shrink-0">
                        Or enter days
                      </Label>
                      <Input
                        id="listPeriod"
                        type="number"
                        min={1}
                        max={Math.max(1, maxListingDays)}
                        placeholder="70"
                        aria-describedby="listPeriodHelp"
                        aria-invalid={Boolean(listPeriodError)}
                        {...register("listPeriod")}
                        className={cn(
                          "max-w-[120px]",
                          listPeriodError && "border-red-500",
                        )}
                      />
                    </div>
                    <p
                      id="listPeriodHelp"
                      role={listPeriodError ? "alert" : undefined}
                      className={cn(
                        "text-[13px]",
                        listPeriodError ? "text-red-600" : "text-[#334155]",
                      )}
                    >
                      {listPeriodError ||
                        (maxListingDays < 365
                          ? `Maximum ${maxListingDays} days, because the product expires then.`
                          : "Maximum 365 days")}
                    </p>
                  </div>
                </FormCard>
              )}

              {uploadError && (
                <p role="alert" className={ERROR_BOX}>
                  {uploadError}
                </p>
              )}

              {isUploading && (
                <div
                  role="progressbar"
                  aria-label="Uploading photos"
                  aria-valuenow={uploadProgress}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  className="h-2 overflow-hidden rounded-full bg-[#E2E8F0]"
                >
                  <div
                    className="h-full bg-[#C64091]"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              )}

              <FormActionBar stillNeeded={productData ? stillNeeded : []}>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() =>
                    navigate(
                      `/${goLiveBackCategory}/${goLiveBackPath}${id ? `/${id}` : ""}`,
                    )
                  }
                  className={cn(OUTLINE_BUTTON, "px-3 sm:px-5")}
                  data-testid="btn-back"
                >
                  <ArrowLeft className="w-4 h-4 mr-2" />
                  Back
                </Button>
                <Button
                  type="submit"
                  disabled={isUploading || isPreparing || !productData || stillNeeded.length > 0}
                  className={cn(
                    PRIMARY_BUTTON,
                    "flex-1 px-3 sm:min-w-[180px] sm:flex-none sm:px-6",
                  )}
                  data-testid="btn-go-preview"
                >
                  {isUploading
                    ? `Uploading ${uploadProgress}%...`
                    : isPreparing
                      ? "Preparing photos..."
                      : "Go to Preview"}
                  <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
              </FormActionBar>
            </form>
          </main>
        </div>
      </div>
    </div>
  );
};

export { STEPS };
export default { GeneralInformation, ProductInfo, TechInfo, GoLive, Stepper };
