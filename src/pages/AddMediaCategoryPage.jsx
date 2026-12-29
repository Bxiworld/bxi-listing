import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { ListingChoicePage } from "../components/ListingChoice";
import { Button } from "../components/ui/button";
import useListingEntryContext from "../hooks/useListingEntryContext";
import api from "../utils/api";
import { normalizeLabel, normalizeListingPayload } from "../utils/mediaSubcategoryListing";

/**
 * Offline listing flows use /mediaoffline/general-info; online use /mediaonline/general-info.
 * After general info, MediaGeneralInfo / GeneralInformation route by `journey`:
 * - multiplex → Excel/screens step (mediaonlinemultiplexproductinfo)
 * - digital-ads → digital screens Excel flow (DOOH)
 * - television-ads → generic media online product-info / tech-info (Television)
 * - hoarding → hoarding Excel flow (mediaofflinehoardinginfo)
 * - newspaper / btl → offline product-info style flows
 */
function generalInfoPathForJourney(journey) {
  const offlineJourneys = new Set(["newspaper", "hoarding", "btl"]);
  const base = offlineJourneys.has(journey) ? "/mediaoffline" : "/mediaonline";
  return `${base}/general-info`;
}

const MEDIA_CATEGORIES = [
  {
    id: 1,
    key: "television",
    label: "Television",
    desc: "Ad spots on TV channels",
    icon: "https://bxi-icons.sfo3.cdn.digitaloceanspaces.com/Television.webp",
    subcategoryHint: "Digital ADs",
    journey: "television-ads",
  },
  {
    id: 2,
    key: "print",
    label: "Print Media",
    desc: "Newspapers and magazines",
    icon: "https://bxi-icons.sfo3.cdn.digitaloceanspaces.com/Print%20Media.webp",
    subcategoryHint: "News Papers / Magazines",
    journey: "newspaper",
  },
  {
    id: 3,
    key: "radio",
    label: "Radio",
    desc: "Ad spots on radio stations",
    icon: "https://bxi-icons.sfo3.cdn.digitaloceanspaces.com/Radio.webp",
    subcategoryHint: "Display Video",
    journey: "display-video",
  },
  {
    id: 4,
    key: "hoarding",
    label: "Hoarding",
    desc: "Billboards on roads and buildings",
    icon: "https://bxi-icons.sfo3.cdn.digitaloceanspaces.com/Hoardings.webp",
    subcategoryHint: "Hoardings",
    journey: "hoarding",
  },
  {
    id: 5,
    key: "multiplex",
    label: "Multiplex",
    desc: "Ads on cinema screens",
    icon: "https://bxi-icons.sfo3.cdn.digitaloceanspaces.com/Multiplex.webp",
    subcategoryHint: "Multiplex ADs",
    journey: "multiplex",
  },
  {
    id: 6,
    key: "dooh",
    label: "DOOH",
    desc: "Digital screens in public places",
    icon: "https://bxi-icons.sfo3.cdn.digitaloceanspaces.com/DOOH.webp",
    subcategoryHint: "Digital ADs",
    journey: "digital-ads",
  },
  {
    id: 7,
    key: "airport",
    label: "Airport",
    desc: "Screens and branding at airports",
    icon: "https://bxi-icons.sfo3.cdn.digitaloceanspaces.com/Airport.webp",
    subcategoryHint: "Airport",
    journey: "airport",
  },
  {
    id: 8,
    key: "offlinebtl",
    label: "Offline BTL",
    desc: "Car wraps and on-ground branding",
    icon: "https://bxi-icons.sfo3.cdn.digitaloceanspaces.com/Offline%20BTL.webp",
    subcategoryHint: "Car Wrap",
    journey: "btl",
  },
  {
    id: 9,
    key: "other",
    label: "Other",
    desc: "Any other kind of media",
    icon: "https://bxi-icons.sfo3.cdn.digitaloceanspaces.com/Others.webp",
    subcategoryHint: "Display Video",
    journey: "display-video",
  },
];

const LABEL_ALIASES = {
  [normalizeLabel("Digital Out-of-Home")]: normalizeLabel("DOOH"),
  [normalizeLabel("Digital Out Of Home")]: normalizeLabel("DOOH"),
  [normalizeLabel("BTL")]: normalizeLabel("Offline BTL"),
  [normalizeLabel("Multiplex ADs")]: normalizeLabel("Multiplex"),
  [normalizeLabel("Multiplex Ads")]: normalizeLabel("Multiplex"),
};

const OFFLINE_JOURNEYS = new Set(["newspaper", "hoarding", "btl"]);

/**
 * Pick one API row for a canonical tile. API often has many leaf subcategories; we only show 9 top-level tiles.
 * 1) Subdocument whose name matches the canonical label (or alias → canonical).
 * 2) Else first sub under a parent whose categoryName matches the canonical label.
 */
function matchApiRowForCanonical(flat, cat) {
  if (!Array.isArray(flat) || flat.length === 0) return null;
  const target = normalizeLabel(cat.label);

  const bySubName = flat.find((r) => {
    const n = normalizeLabel(r.subCategoryName);
    const resolved = LABEL_ALIASES[n] || n;
    return resolved === target || n === target;
  });
  if (bySubName) return bySubName;

  const underParent = flat.filter(
    (r) => normalizeLabel(r.categoryName) === target
  );
  if (underParent.length) return underParent[0];

  return null;
}

export default function AllMediaCategories() {
  const navigate = useNavigate();
  const { source } = useListingEntryContext();
  const [flatRows, setFlatRows] = useState([]);
  const [fetchState, setFetchState] = useState({ loading: true, error: "" });

  /** Always 9 UI tiles; `apiRow` links to backend when names align. */
  const tiles = useMemo(
    () =>
      MEDIA_CATEGORIES.map((meta) => ({
        meta,
        apiRow: matchApiRowForCanonical(flatRows, meta),
      })),
    [flatRows]
  );

  const loadCategories = useCallback(async () => {
    setFetchState({ loading: true, error: "" });
    try {
      const res = await api.get("/mediasubcategory/for_listing");
      setFlatRows(normalizeListingPayload(res?.data));
      setFetchState({ loading: false, error: "" });
    } catch (e) {
      setFlatRows([]);
      setFetchState({
        loading: false,
        error:
          e?.response?.data?.message || e?.message || "Failed to load categories",
      });
    }
  }, []);

  useEffect(() => {
    void loadCategories();
  }, [loadCategories]);

  const handleCategoryClick = (apiRow, meta) => {
    const journey = meta.journey;
    const isOffline = OFFLINE_JOURNEYS.has(journey);
    const hasOnlineLink =
      Boolean(apiRow?._id && apiRow?.categoryName) && !isOffline;

    if (typeof localStorage !== "undefined") {
      localStorage.setItem("mediaCategory", meta.key);
      localStorage.setItem("mediaSubcategoryHint", meta.subcategoryHint);
      localStorage.setItem("mediaJourney", journey);
      if (hasOnlineLink) {
        localStorage.setItem("mediaParent", apiRow.categoryName);
        localStorage.setItem("preselectedSubcategoryId", apiRow._id);
      } else {
        localStorage.removeItem("mediaParent");
        localStorage.removeItem("preselectedSubcategoryId");
      }
    }
    if (typeof sessionStorage !== "undefined") {
      sessionStorage.setItem("mediaCategory", meta.key);
      sessionStorage.setItem("mediaSubcategoryHint", meta.subcategoryHint);
      sessionStorage.setItem("mediaJourney", journey);
      if (hasOnlineLink) {
        sessionStorage.setItem("mediaParent", apiRow.categoryName);
        sessionStorage.setItem("preselectedSubcategoryId", apiRow._id);
      } else {
        sessionStorage.removeItem("mediaParent");
        sessionStorage.removeItem("preselectedSubcategoryId");
      }
    }

    const params = new URLSearchParams();
    if (source === "admin") {
      params.set("source", "admin");
    }
    params.set("mediaCategory", meta.key);
    params.set("journey", journey);
    if (hasOnlineLink) {
      params.set("mediaParent", apiRow.categoryName);
      params.set("preselectedSubcategoryId", apiRow._id);
    }

    const basePath = generalInfoPathForJourney(journey);
    void navigate(`${basePath}?${params.toString()}`);
  };

  return (
    <ListingChoicePage
      crumb="Add Media"
      title="Choose Any Media Category"
      subtitle="You can add a media in any of the categories below"
      testId="all-categories-admin-page"
    >
      {fetchState.error ? (
        <div
          role="alert"
          className="mx-auto mt-8 max-w-[480px] rounded-2xl border border-[#E2E8F0] bg-white p-6 text-center"
        >
          <p className="text-base font-bold text-[#0F172A]">
            We could not load the media categories
          </p>
          <p className="mt-1 text-sm text-[#334155]">{fetchState.error}</p>
          <Button
            type="button"
            onClick={loadCategories}
            className="mt-4 h-11 rounded-lg bg-[#C64091] px-6 font-semibold text-white shadow-none hover:bg-[#A03375]"
          >
            Try again
          </Button>
        </div>
      ) : (
        <div
          aria-busy={fetchState.loading}
          className="mt-6 grid grid-cols-2 gap-3 sm:mt-7 sm:gap-5 md:grid-cols-3"
        >
          {tiles.map(({ meta, apiRow }) => (
            <button
              key={meta.key}
              type="button"
              // The next page needs the category ids that are still loading.
              disabled={fetchState.loading}
              onClick={() => handleCategoryClick(apiRow, meta)}
              className="group flex w-full flex-col overflow-hidden rounded-2xl border-2 border-[#E2E8F0] bg-white text-left hover:border-[#C64091] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C64091] disabled:cursor-progress"
              data-testid={`admin-category-${meta.key}`}
            >
              <span className="block h-[92px] w-full overflow-hidden bg-[#FCE7F3] sm:h-[136px]">
                <img
                  src={meta.icon || apiRow?.iconUrl}
                  alt=""
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none"
                />
              </span>
              <span className="flex w-full flex-1 items-start gap-2 px-3 py-2.5 sm:px-4 sm:py-3">
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-bold leading-6 text-[#0F172A] sm:text-base">
                    {meta.label}
                  </span>
                  <span className="block text-xs leading-[18px] text-[#334155] sm:text-[13px]">
                    {meta.desc}
                  </span>
                </span>
                <span
                  aria-hidden
                  className="mt-1 hidden h-8 w-8 shrink-0 place-items-center rounded-full border border-[#E2E8F0] text-[#C64091] group-hover:border-[#C64091] group-hover:bg-[#C64091] group-hover:text-white sm:grid"
                >
                  <ArrowRight className="h-4 w-4" />
                </span>
              </span>
            </button>
          ))}
        </div>
      )}
    </ListingChoicePage>
  );
}
