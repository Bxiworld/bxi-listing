/**
 * Resolves the route path for Edit or View actions from Seller Hub
 * Based on product type, company type, listing type, and action
 */
import { getVoucherJourneyType, VOUCHER_JOURNEY_TYPE } from './voucherType';
import { getMediaJourney } from '../constants/mediaMapping';
import { buildMediaOnlineGeneralInfoPath } from './mediaOnlineListingPaths';
import {
  getProductType,
  getProductCategoryName,
  getVoucherVertical,
  isVoucherListing,
  isMediaListing,
} from './listingProductFields';

// Category route mappings for products
const categoryRoutes = {
  'Textile': '/textile',
  'Electronics': '/electronics',
  'Real Estate': '/realestate',
  'FMCG': '/fmcg',
  'Office Supply': '/officesupply',
  'Lifestyle': '/lifestyle',
  'Mobility': '/mobility',
  'Others': '/others',
  'QSR': '/restaurant',
  'Hotel': '/hotelsVoucher',
  'Airline Tickets': '/airlineVoucher',
  'Entertainment & Events': '/eeVoucher',
};

// Voucher route mappings
const voucherRoutes = {
  'Textile': '/textileVoucher',
  'Electronics': '/electronicsVoucher',
  'Real Estate': '/realestateVoucher',
  'FMCG': '/fmcgVoucher',
  'Office Supply': '/officesupplyVoucher',
  'Lifestyle': '/lifestyleVoucher',
  'Mobility': '/mobilityVoucher',
  'Others': '/otherVoucher',
  'QSR': '/qsrVoucher',
  'Hotel': '/hotelsVoucher',
  'Airline Tickets': '/airlineVoucher',
  'Entertainment & Events': '/eeVoucher',
};

// Normalized aliases seen across APIs/auth payloads to keep voucher edit routing stable.
const voucherRouteAliases = {
  textile: '/textileVoucher',
  textilevoucher: '/textileVoucher',
  electronics: '/electronicsVoucher',
  electronicsvoucher: '/electronicsVoucher',
  realestate: '/realestateVoucher',
  realestatevoucher: '/realestateVoucher',
  fmcg: '/fmcgVoucher',
  fmcgvoucher: '/fmcgVoucher',
  officesupply: '/officesupplyVoucher',
  officesupplyvoucher: '/officesupplyVoucher',
  lifestyle: '/lifestyleVoucher',
  lifestylevoucher: '/lifestyleVoucher',
  mobility: '/mobilityVoucher',
  mobilityvoucher: '/mobilityVoucher',
  others: '/otherVoucher',
  other: '/otherVoucher',
  othervoucher: '/otherVoucher',
  qsr: '/qsrVoucher',
  qsrvoucher: '/qsrVoucher',
  restaurantqsr: '/qsrVoucher',
  restaurant: '/qsrVoucher',
  restaurants: '/qsrVoucher',
  hotel: '/hotelsVoucher',
  hotels: '/hotelsVoucher',
  hotelsvoucher: '/hotelsVoucher',
  airlinetickets: '/airlineVoucher',
  airlinestickets: '/airlineVoucher',
  airline: '/airlineVoucher',
  airlinevoucher: '/airlineVoucher',
  entertainmentevents: '/eeVoucher',
  entertainmentandevents: '/eeVoucher',
  eevoucher: '/eeVoucher',
};

// Media category mappings
const mediaRoutes = {
  'Multiplex ADs': '/mediaonline',
  'Digital ADs': '/mediaonline',
  'Hoardings': '/mediaoffline',
  'News Paper & Magazine': '/mediaoffline',
};

// Preview route mappings
const previewRoutes = {
  'Textile': '/textilepreviewpage',
  'Electronics': '/electronicsproductpreview',
  'Real Estate': '/realestateproductpreview',
  'FMCG': '/fmcgproductpreview',
  'Office Supply': '/allproductpreview',
  'Lifestyle': '/allproductpreview',
  'Mobility': '/mobilityproductpreview',
  'Others': '/allproductpreview',
  'QSR': '/RestaurantProductPreview',
  'Hotel': '/allvoucherpreview',
  'Media': '/mediaonlineproductpreview',
};

// Step mappings for edit navigation (based on reviewReasonNavigation)
const stepMappings = {
  generalinformation: '/general-info',
  productinformation: '/product-info',
  technicalinformation: '/tech-info',
  golive: '/go-live',
  productpreview: '/product-preview',
  // Voucher-only status: same path segment as go-live; voucherStepMap maps to /voucherdesign
  voucherdesign: '/go-live',
};

/** Order for picking the furthest known step from multiple API fields */
const STEP_PROGRESS_ORDER = {
  generalinformation: 1,
  productinformation: 2,
  technicalinformation: 3,
  golive: 4,
  voucherdesign: 5,
  productpreview: 6,
};

/** Normalized labels that are not real step keys — ignore for routing */
const GENERIC_UPLOAD_STATUS_KEYS = new Set(['draft', 'indraft']);

/**
 * Resolve which listing step key (generalinformation, productinformation, …) edit should open.
 * Unmapped reviewReasonNavigation is ignored so ProductUploadStatus / nested tech can be used.
 */
const resolveListingStepKey = (product, reviewReasonNavigation, normalizeKey) => {
  const normReview = normalizeKey(reviewReasonNavigation);
  const normRoot = normalizeKey(product?.ProductUploadStatus);
  const normNested = normalizeKey(product?.ProductTechInfo?.ProductUploadStatus);

  if (normReview && stepMappings[normReview]) {
    return normReview;
  }

  const candidates = [];
  if (normRoot && !GENERIC_UPLOAD_STATUS_KEYS.has(normRoot) && stepMappings[normRoot]) {
    candidates.push(normRoot);
  }
  if (normNested && !GENERIC_UPLOAD_STATUS_KEYS.has(normNested) && stepMappings[normNested]) {
    candidates.push(normNested);
  }

  let bestKey = '';
  let bestOrder = 0;
  for (const k of candidates) {
    const ord = STEP_PROGRESS_ORDER[k] || 0;
    if (ord > bestOrder) {
      bestOrder = ord;
      bestKey = k;
    }
  }

  if (!bestKey && Array.isArray(product?.ProductsVariantions) && product.ProductsVariantions.length > 0) {
    bestKey = 'productinformation';
  }
  if (!bestKey) {
    bestKey = 'generalinformation';
  }
  return bestKey;
};

// Hotel voucher uses different step names (per bxi-dashboard)
const hotelVoucherStepMappings = {
  'generalinformation': '/generalinformation',
  'productinformation': '/hotelsproductinfo',
  'technicalinformation': '/hotelstechinfo',
  'golive': '/voucherdesign',
  'voucherdesign': '/voucherdesign',
};

/**
 * Resolve the route for Edit or View action from Seller Hub
 * @param {Object} params
 * @param {Object} params.product - The product object
 * @param {string} params.companyType - Company type name (e.g., 'Textile', 'Media')
 * @param {string} params.action - 'edit' or 'view'
 * @param {string} params.reviewReasonNavigation - Optional step for edit navigation
 * @returns {string} - The route path
 */
export const resolveSellerHubRoute = ({ product, companyType, action, reviewReasonNavigation }) => {
  const productId = product?._id;
  const productCategory = getProductCategoryName(product);
  const productSubCategory =
    product?.ProductSubCategoryName ?? product?.productSubCategoryName ?? '';
  const isBulkUpload = !!product?.bulk_upload_res_id;

  if (!productId) {
    console.warn('No product ID found');
    return '/sellerhub';
  }

  // Handle View action
  if (action === 'view') {
    return resolveViewRoute({ product, companyType, productCategory, productSubCategory, productId });
  }

  // Handle Edit action
  if (action === 'edit') {
    return resolveEditRoute({ 
      product, 
      companyType, 
      productCategory, 
      productSubCategory, 
      productId, 
      reviewReasonNavigation,
      isBulkUpload 
    });
  }

  return '/sellerhub';
};

/**
 * Media preview (multiplex, digital, hoarding, default online) from saved product fields.
 * Must not depend on seller companyType — Admin view uses `companyType === 'Admin'`.
 */
const normalizeKeyForMediaPreview = (key) => {
  if (!key) return '';
  return String(key).trim().toLowerCase().replace(/[^a-z0-9]/g, '');
};

const DOOH_PREVIEW_SUBCATEGORIES = new Set([
  'led ooh',
  'scala tv',
  'led pillar',
  'easel standee',
  'ccd ads',
  'residential screen',
  'corporate park screens',
  'gym digital screens',
  'mall digital media',
]);

const HOARDING_PREVIEW_SUBCATEGORIES = new Set([
  'ooh',
  'metro station',
  'mall hoardings',
  'bus shelters',
  'railway station boards',
  'hoardings',
]);

const resolveMediaViewRoute = (product, productId) => {
  const mediaCategory = String(product?.mediaCategory || '').toLowerCase().trim();
  const mediaJourney = String(
    product?.mediaJourney || getMediaJourney(mediaCategory) || '',
  ).toLowerCase();
  const sub = String(
    product?.ProductSubCategoryName ?? product?.productSubCategoryName ?? '',
  )
    .toLowerCase()
    .trim();
  const pc = normalizeKeyForMediaPreview(getProductCategoryName(product));
  const isDooh =
    mediaCategory === 'dooh' || DOOH_PREVIEW_SUBCATEGORIES.has(sub);
  const isHoarding =
    mediaCategory === 'hoarding' ||
    mediaJourney === 'hoarding' ||
    HOARDING_PREVIEW_SUBCATEGORIES.has(sub) ||
    Boolean(product?.Hoarding_list_id);

  // Hoarding and DOOH Excel live on the hoarding-style preview, not the generic media page.
  if (isDooh || isHoarding) {
    return `/hoardingmediaofflineproductpreview/${productId}`;
  }
  if (mediaJourney === 'multiplex' || pc === 'multiplexads' || mediaCategory === 'multiplex') {
    return `/multiplexmediaonlineproductpreview/${productId}`;
  }
  return `/mediaonlineproductpreview/${productId}`;
};

/**
 * Resolve View route
 */
const resolveViewRoute = ({ product, companyType, productCategory, productSubCategory, productId }) => {
  if (product?.bulk_upload_res_id) {
    return `/mediaSheetsProductsPreview/${productId}`;
  }
  if (isMediaListing(product)) {
    return resolveMediaViewRoute(product, productId);
  }

  // Handle Voucher listing type
  if (isVoucherListing(product)) {
    const voucherType = getVoucherJourneyType(
      product?.VoucherType ?? product?.voucherType
    );
    if (voucherType === VOUCHER_JOURNEY_TYPE.VALUE_GIFT) {
      return `/valueandgiftvoucher/${productId}`;
    }
    if (voucherType === VOUCHER_JOURNEY_TYPE.OFFER_SPECIFIC) {
      return `/spacificvoucher/${productId}`;
    }
    return `/allvoucherpreview/${productId}`;
  }

  // Handle Product listing type
  const normalizeKeyForCategoryCompare = (key) => {
    if (!key) return '';
    return String(key).trim().toLowerCase().replace(/[^a-z0-9]/g, '');
  };

  const categoryCandidate =
    productCategory || getProductType(product) || companyType;
  const previewRouteFromExact =
    previewRoutes[categoryCandidate] || previewRoutes[productCategory] || previewRoutes[companyType];

  const normalizedCategoryCandidate = normalizeKeyForCategoryCompare(categoryCandidate);
  const previewRouteFromFuzzy = !previewRouteFromExact && normalizedCategoryCandidate
    ? Object.keys(previewRoutes).find((k) => normalizeKeyForCategoryCompare(k) === normalizedCategoryCandidate)
    : null;

  const previewRoute = previewRouteFromExact || (previewRouteFromFuzzy ? previewRoutes[previewRouteFromFuzzy] : null) || '/allproductpreview';
  return `${previewRoute}/${productId}`;
};

/**
 * Resolve Edit route
 * For drafts, step is taken from ProductUploadStatus when reviewReasonNavigation is missing
 * so the user returns to the page where they left off.
 */
const resolveEditRoute = ({ 
  product, 
  companyType, 
  productCategory, 
  productSubCategory,
  productId, 
  reviewReasonNavigation,
  isBulkUpload 
}) => {
  const normalizeReviewKey = (key) => {
    if (!key) return '';
    return String(key)
      .trim()
      .toLowerCase()
      .replace(/[\s_-]+/g, '') // remove spaces/underscores/hyphens
      .replace(/[^\w]/g, ''); // remove any other unexpected chars
  };

  const normalizedReviewKey = normalizeReviewKey(reviewReasonNavigation);
  const listingStepKey = resolveListingStepKey(product, reviewReasonNavigation, normalizeReviewKey);
  // Reaching preview stores ProductUploadStatus as productpreview and keeps the
  // listing in draft. Edit must reopen that preview, not a wizard step.
  if (listingStepKey === 'productpreview') {
    return resolveViewRoute({
      product,
      companyType,
      productCategory,
      productSubCategory,
      productId,
    });
  }
  const step = stepMappings[listingStepKey] || '/general-info';

  const normalizeKeyForCategoryCompare = (key) => {
    if (!key) return '';
    return String(key).trim().toLowerCase().replace(/[^a-z0-9]/g, '');
  };
  const resolveVoucherRouteByValue = (value) => {
    if (!value) return null;
    const raw = String(value).trim();
    if (voucherRoutes[raw]) return voucherRoutes[raw];
    const normalized = normalizeKeyForCategoryCompare(raw);
    if (voucherRouteAliases[normalized]) return voucherRouteAliases[normalized];
    const fuzzyKey = Object.keys(voucherRoutes).find(
      (k) => normalizeKeyForCategoryCompare(k) === normalized
    );
    return fuzzyKey ? voucherRoutes[fuzzyKey] : null;
  };

  // Handle bulk upload products
  if (isBulkUpload) {
    return `/mediaSheetsProductsPreview/${productId}`;
  }

  // Media journeys (and legacy Media company) — use product shape so Admin view routes correctly.
  // Media-company **voucher** rows must use the voucher branch below, not this block.
  if (!isVoucherListing(product) && (isMediaListing(product) || String(companyType) === 'Media')) {
    const reviewKey = listingStepKey;
    const mediaJourney = getMediaJourney(product?.mediaCategory);
    const mediaCategory = String(product?.mediaCategory || '').toLowerCase().trim();

    const pcNormForMedia = normalizeKeyForCategoryCompare(productCategory);
    let effectiveMediaJourney = mediaJourney;
    if (!effectiveMediaJourney) {
      if (pcNormForMedia === 'multiplexads') {
        effectiveMediaJourney = 'multiplex';
      } else if (pcNormForMedia === 'digitalads') {
        effectiveMediaJourney = 'digital-ads';
      }
    }

    if (reviewKey === 'productpreview') {
      const isMultiplexLike =
        effectiveMediaJourney === 'multiplex' ||
        pcNormForMedia === 'multiplexads' ||
        normalizeKeyForCategoryCompare(productSubCategory || '') === 'multiplexads';
      if (isMultiplexLike) {
        return `/multiplexmediaonlineproductpreview/${productId}`;
      }
      if (effectiveMediaJourney === 'digital-ads' || pcNormForMedia === 'digitalads') {
        if (mediaCategory === 'dooh') {
          return `/hoardingmediaofflineproductpreview/${productId}`;
        }
        return `/mediaonlineproductpreview/${productId}`;
      }
      if (effectiveMediaJourney === 'hoarding') {
        return `/hoardingmediaofflineproductpreview/${productId}`;
      }
      return `/mediaonlineproductpreview/${productId}`;
    }

    if (effectiveMediaJourney === 'television-ads') {
      const steps = { generalinformation: 'general-info', productinformation: 'product-info', technicalinformation: 'tech-info', golive: 'go-live' };
      return `/mediaonline/${steps[reviewKey] || 'product-info'}/${productId}`;
    }

    if (effectiveMediaJourney === 'multiplex') {
      const steps = {
        generalinformation: 'general-info',
        productinformation: 'mediaonlinemultiplexproductinfo',
        technicalinformation: 'mediamultiplextechinfo',
        golive: 'multiplexgolive',
      };
      return `/mediaonline/${steps[reviewKey] || 'mediaonlinemultiplexproductinfo'}/${productId}`;
    }

    if (effectiveMediaJourney === 'display-video') {
      const isMultiplexCategory = mediaCategory === 'multiplex';
      const steps = isMultiplexCategory
        ? { generalinformation: 'general-info', productinformation: 'mediaonlinemultiplexproductinfo', technicalinformation: 'mediamultiplextechinfo', golive: 'multiplexgolive' }
        : { generalinformation: 'general-info', productinformation: 'product-info', technicalinformation: 'tech-info', golive: 'go-live' };
      const fallbackStep = isMultiplexCategory ? 'mediaonlinemultiplexproductinfo' : 'product-info';
      return `/mediaonline/${steps[reviewKey] || fallbackStep}/${productId}`;
    }

    if (effectiveMediaJourney === 'digital-ads') {
      const steps = { generalinformation: 'general-info', productinformation: 'mediaonlinedigitalscreensinfo', technicalinformation: 'mediaonlinedigitalscreenstechinfo', golive: 'digitalscreensgolive' };
      return `/mediaonline/${steps[reviewKey] || 'mediaonlinedigitalscreensinfo'}/${productId}`;
    }

    if (effectiveMediaJourney === 'hoarding') {
      if (reviewKey === 'golive') return `/mediaonline/go-live/${productId}?from=hoarding`;
      const steps = { generalinformation: 'general-info', productinformation: 'mediaofflinehoardinginfo', technicalinformation: 'mediaofflinehoardingtechinfo' };
      return `/mediaoffline/${steps[reviewKey] || 'mediaofflinehoardinginfo'}/${productId}`;
    }

    if (effectiveMediaJourney === 'airport') {
      const steps = {
        generalinformation: null,
        productinformation: 'product-info',
        technicalinformation: 'tech-info',
        golive: 'go-live',
      };
      if (reviewKey === 'generalinformation') {
        return buildMediaOnlineGeneralInfoPath(productId, product);
      }
      return `/mediaonline/${steps[reviewKey] || 'product-info'}/${productId}`;
    }

    if (effectiveMediaJourney === 'newspaper' || effectiveMediaJourney === 'btl') {
      if (reviewKey === 'generalinformation') return `/mediaoffline/general-info/${productId}`;
      return `/mediaoffline/product-info/${productId}`;
    }

    // Default fallback
    if (reviewKey === 'generalinformation') return `/mediaoffline/general-info/${productId}`;
    return `/mediaoffline/product-info/${productId}`;
  }

  // Handle Voucher listing type — use getVoucherVertical: ProductType may be wrongly "Others" while
  // ProductCategoryName has the real vertical (e.g. Textile).
  if (isVoucherListing(product)) {
    const isGenericOthersCategory = (val) => {
      const n = normalizeKeyForCategoryCompare(val);
      return n === '' || n === 'others' || n === 'other' || n === 'othervoucher';
    };
    const isAdminLikeCompanyType = (val) => {
      const n = normalizeKeyForCategoryCompare(val);
      return n === 'admin' || n === 'media' || n === '';
    };
    const voucherVertical = getVoucherVertical(product);
    const companyTypePreferred =
      !isAdminLikeCompanyType(companyType) && !isGenericOthersCategory(companyType);
    // Non-admin seller flows are guarded by companyType-allowed voucher categories.
    // So prioritize concrete companyType first to avoid seller-hub redirect loops.
    const voucherCategoryCandidate = companyTypePreferred
      ? companyType
      : (
        !isGenericOthersCategory(voucherVertical)
          ? voucherVertical
          : (!isGenericOthersCategory(companyType) ? companyType : (voucherVertical || companyType))
      );
    const voucherRouteFromExactMatch =
      resolveVoucherRouteByValue(voucherCategoryCandidate) ||
      resolveVoucherRouteByValue(productCategory) ||
      resolveVoucherRouteByValue(getProductType(product)) ||
      resolveVoucherRouteByValue(companyType);

    const isHotelCategory = (val) => {
      const n = normalizeKeyForCategoryCompare(val);
      return n === 'hotel' || n === 'hotels';
    };
    // Map key is "Hotel" only; API may send "Hotels" — align with hotels voucher route.
    const voucherRouteFromHotelSynonym =
      !voucherRouteFromExactMatch && !voucherRouteFromFuzzyMatch && isHotelCategory(voucherCategoryCandidate)
        ? voucherRoutes.Hotel
        : null;

    const voucherRoute =
      voucherRouteFromExactMatch ||
      voucherRouteFromHotelSynonym ||
      voucherRoutes.Others;
    const isHotel =
      companyType === 'Hotel' ||
      companyType === 'Hotels' ||
      isHotelCategory(productCategory) ||
      isHotelCategory(getVoucherVertical(product));

    // Hotel voucher uses different step names (hotelsproductinfo, hotelstechinfo, hotelsgolive)
    const hotelStepKey =
      normalizedReviewKey && hotelVoucherStepMappings[normalizedReviewKey]
        ? normalizedReviewKey
        : listingStepKey;
    if (isHotel && hotelVoucherStepMappings[hotelStepKey]) {
      return `${voucherRoute}${hotelVoucherStepMappings[hotelStepKey]}/${productId}`;
    }
    // Generic voucher step mapping aligned to voucher route table in App.js.
    // Resolve from normalized listing step key to avoid ambiguity where multiple
    // statuses previously collapsed onto the same generic step path.
    const voucherStepByKey = {
      generalinformation: '/generalinformation',
      productinformation: '/techinfo',
      technicalinformation: '/vouchertechinfo',
      voucherdesign: '/voucherdesign',
      golive: '/voucherdesign',
    };
    const voucherStep = voucherStepByKey[listingStepKey] || '/generalinformation';
    return `${voucherRoute}${voucherStep}/${productId}`;
  }

  // Handle Product listing type
  // In Admin view, `companyType` is often "Admin", so prefer the actual saved product category.

  // Some draft/listing items may not have `ProductCategoryName` populated consistently.
  // Fall back to other fields used elsewhere in the page (ProductType / Type).
  const categoryCandidate = productCategory || getProductType(product);

  const categoryRouteFromExactMatch =
    categoryRoutes[categoryCandidate] || categoryRoutes[productCategory] || categoryRoutes[companyType];
  const normalizedProductCategory = normalizeKeyForCategoryCompare(categoryCandidate);
  const categoryRouteFromFuzzyMatch = !categoryRouteFromExactMatch && normalizedProductCategory
    ? Object.keys(categoryRoutes).find((k) => normalizeKeyForCategoryCompare(k) === normalizedProductCategory)
    : null;

  const categoryRoute = categoryRouteFromExactMatch || (categoryRouteFromFuzzyMatch ? categoryRoutes[categoryRouteFromFuzzyMatch] : null);
  if (categoryRoute) {
    return `${categoryRoute}${step}/${productId}`;
  }

  // Default fallback
  return `/others${step}/${productId}`;
};

/**
 * Get category options based on company type
 */
export const getCategoryOptions = (companyType) => {
  if (companyType === 'Media') {
    return [
      { value: 'mediaonline', label: 'Media Online' },
      { value: 'mediaoffline', label: 'Media Offline' },
    ];
  }

  return [
    { value: 'textile', label: 'Textile' },
    { value: 'electronics', label: 'Electronics' },
    { value: 'realestate', label: 'Real Estate' },
    { value: 'fmcg', label: 'FMCG' },
    { value: 'officesupply', label: 'Office Supply' },
    { value: 'lifestyle', label: 'Lifestyle' },
    { value: 'mobility', label: 'Mobility' },
    { value: 'others', label: 'Others' },
    { value: 'restaurant', label: 'Restaurant/QSR' },
  ];
};

/**
 * Get voucher options based on company type
 */
export const getVoucherOptions = (companyType) => {
  return [
    { value: 'electronicsVoucher', label: 'Electronics Voucher' },
    { value: 'realestateVoucher', label: 'Real Estate Voucher' },
    { value: 'fmcgVoucher', label: 'FMCG Voucher' },
    { value: 'mobilityVoucher', label: 'Mobility Voucher' },
    { value: 'officesupplyVoucher', label: 'Office Supply Voucher' },
    { value: 'eeVoucher', label: 'Entertainment & Events Voucher' },
    { value: 'textileVoucher', label: 'Textile Voucher' },
    { value: 'lifestyleVoucher', label: 'Lifestyle Voucher' },
    { value: 'airlineVoucher', label: 'Airline Voucher' },
    { value: 'qsrVoucher', label: 'QSR Voucher' },
    { value: 'otherVoucher', label: 'Other Voucher' },
    { value: 'hotelsVoucher', label: 'Hotels Voucher' },
  ];
};

export default resolveSellerHubRoute;
