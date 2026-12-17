export const RESIDENTIAL_SUBTYPES = [
  "Apartment",
  "Independent House/Villa",
  "Gated Community Villa",
  "Independent / Builder Floor",
];

export const COMMERCIAL_SUBTYPES = [
  "Office Space",
  "Co-working",
  "Shop",
  "Showroom",
  "Warehouse/Godown",
  "Industrial Building",
  "Industrial Shed",
];

export const LAND_SUBTYPES = [
  "Residential Plot",
  "Commercial Plot",
  "Agricultural Land",
  "Industrial Plot",
];

export const BHK_OPTIONS = [
  "1 RK",
  "1 BHK",
  "2 BHK",
  "3 BHK",
  "4 BHK",
  "4+ BHK",
];

export const FURNISHING_OPTIONS = [
  "Fully furnished",
  "Semi furnished",
  "Unfurnished",
];

export const PROPERTY_AGE_OPTIONS = [
  "Under 1 year",
  "1-3 years",
  "3-5 years",
  "5-10 years",
  "10+ years",
];

export const FACING_OPTIONS = [
  "North",
  "South",
  "East",
  "West",
  "North-East",
  "North-West",
  "South-East",
  "South-West",
];

export const PREFERRED_TENANTS = ["Family", "Bachelor", "Company", "Anyone"];

export const OWNERSHIP_OPTIONS = [
  "Freehold",
  "Leasehold",
  "Cooperative Society",
  "Power of Attorney",
];

export const BUILT_AMENITIES = [
  "Lift",
  "Power backup",
  "Security",
  "Reserved parking",
  "Visitor parking",
  "Gym",
  "Swimming pool",
  "Club house",
  "Park",
  "Gas pipeline",
  "Internet",
  "Intercom",
  "Fire safety",
  "Water supply",
  "Rainwater harvesting",
];

export const LAND_AMENITIES = ["Water", "Electricity", "Road access", "Drainage"];

export function classifyRealEstateListing(subcategoryName = "") {
  const name = String(subcategoryName || "").toLowerCase();
  const isLand = name.includes("land");
  const isCommercial = name.includes("commercial");
  const isResidential = name.includes("residential") || (!isLand && !isCommercial);
  const isRent = name.includes("rent");
  const isSale = name.includes("resale") || name.includes("sale");
  return {
    isLand,
    isCommercial,
    isResidential: isResidential && !isLand,
    isRent,
    isSale: isSale && !isRent,
    isBuilt: !isLand,
  };
}

export function subtypesForListing(subcategoryName) {
  const kind = classifyRealEstateListing(subcategoryName);
  if (kind.isLand) return LAND_SUBTYPES;
  if (kind.isCommercial) return COMMERCIAL_SUBTYPES;
  return RESIDENTIAL_SUBTYPES;
}

export function emptyRealEstateDetails() {
  return {
    propertySubtype: "",
    bhk: "",
    locality: "",
    societyOrBuilding: "",
    builtUpArea: "",
    plotArea: "",
    areaUnit: "sq ft",
    length: "",
    width: "",
    furnishing: "",
    propertyAge: "",
    facing: "",
    floor: "",
    totalFloors: "",
    bathrooms: "",
    balconies: "",
    carpetArea: "",
    washrooms: "",
    boundaryWall: false,
    gatedCommunity: false,
    cornerPlot: false,
    roadWidth: "",
    securityDeposit: "",
    maintenanceIncluded: true,
    maintenanceAmount: "",
    availableFrom: "",
    preferredTenants: "",
    lockInMonths: "",
    ownership: "",
    priceNegotiable: false,
    underLoan: false,
    bikeParking: "",
    carParking: "",
    amenities: [],
  };
}

export function normalizeRealEstateDetails(raw) {
  const base = emptyRealEstateDetails();
  if (!raw || typeof raw !== "object") return base;
  return {
    ...base,
    ...raw,
    amenities: Array.isArray(raw.amenities) ? raw.amenities : [],
    boundaryWall: Boolean(raw.boundaryWall),
    gatedCommunity: Boolean(raw.gatedCommunity),
    cornerPlot: Boolean(raw.cornerPlot),
    maintenanceIncluded: raw.maintenanceIncluded !== false,
    priceNegotiable: Boolean(raw.priceNegotiable),
    underLoan: Boolean(raw.underLoan),
  };
}

function numberOrNull(value) {
  if (value === "" || value == null) return null;
  const n = Number(String(value).replace(/,/g, ""));
  return Number.isFinite(n) ? n : null;
}

export function serializeRealEstateDetails(details) {
  const src = normalizeRealEstateDetails(details);
  return {
    ...src,
    builtUpArea: numberOrNull(src.builtUpArea),
    plotArea: numberOrNull(src.plotArea),
    carpetArea: numberOrNull(src.carpetArea),
    securityDeposit: numberOrNull(src.securityDeposit),
    maintenanceAmount: numberOrNull(src.maintenanceAmount),
    bikeParking: numberOrNull(src.bikeParking),
    carParking: numberOrNull(src.carParking),
  };
}

export function validateRealEstateGeneral(details, subcategoryName) {
  const kind = classifyRealEstateListing(subcategoryName);
  if (!String(details?.propertySubtype || "").trim()) {
    return "Select a property subtype";
  }
  if (kind.isResidential && !String(details?.bhk || "").trim()) {
    return "Select BHK";
  }
  return "";
}

export function validateRealEstateProduct(details, subcategoryName, location) {
  const kind = classifyRealEstateListing(subcategoryName);
  const src = details || {};
  if (!String(location?.pincode || "").trim() || String(location.pincode).length !== 6) {
    return "Enter a 6-digit pincode";
  }
  if (!String(location?.state || "").trim() || !String(location?.city || "").trim()) {
    return "Select state and city";
  }
  if (!String(src.locality || "").trim()) {
    return "Enter the locality";
  }
  if (kind.isLand) {
    if (!(numberOrNull(src.plotArea) > 0)) return "Enter the plot area";
  } else if (!(numberOrNull(src.builtUpArea) > 0)) {
    return "Enter the built-up area";
  }
  if (kind.isBuilt) {
    if (!src.furnishing) return "Select furnishing";
    if (!src.propertyAge) return "Select property age";
    if (!src.facing) return "Select facing";
    if (src.floor === "" || src.floor == null) return "Enter the floor";
    if (!String(src.totalFloors || "").trim()) return "Enter total floors";
    if (!String(src.bathrooms || "").trim()) return "Enter bathrooms";
  }
  if (kind.isRent) {
    if (numberOrNull(src.securityDeposit) == null) return "Enter the security deposit";
    if (!src.availableFrom) return "Select available from";
    if (src.maintenanceIncluded === false && !(numberOrNull(src.maintenanceAmount) > 0)) {
      return "Enter the monthly maintenance amount";
    }
    if (kind.isResidential && !src.preferredTenants) return "Select preferred tenants";
  }
  if (kind.isSale && !src.ownership) return "Select ownership";
  return "";
}

export function placeTagsFromDetails(details) {
  return [details?.locality, details?.societyOrBuilding]
    .map((value) => String(value || "").trim())
    .filter(Boolean);
}

export function mergePlaceTags(tags, details) {
  const next = Array.isArray(tags) ? [...tags] : [];
  placeTagsFromDetails(details).forEach((tag) => {
    if (!next.some((existing) => existing.toLowerCase() === tag.toLowerCase())) {
      next.push(tag);
    }
  });
  return next;
}

export function realEstateFactRows(details, subcategoryName, location) {
  const src = details || {};
  const kind = classifyRealEstateListing(subcategoryName);
  const area = kind.isLand ? src.plotArea : src.builtUpArea;
  const areaLabel = kind.isLand ? "Plot area" : "Built-up area";
  const rows = [
    ["Listing", subcategoryName],
    ["Property type", src.propertySubtype],
    ["BHK", kind.isResidential ? src.bhk : ""],
    [areaLabel, area ? `${area} ${src.areaUnit || "sq ft"}` : ""],
    ["Carpet area", src.carpetArea ? `${src.carpetArea} sq ft` : ""],
    ["Furnishing", src.furnishing],
    ["Property age", src.propertyAge],
    ["Facing", src.facing],
    ["Floor", src.floor !== "" && src.floor != null && src.totalFloors ? `${src.floor} of ${src.totalFloors}` : src.floor],
    ["Bathrooms", src.bathrooms],
    ["Balconies", src.balconies],
    ["Washrooms", src.washrooms],
    ["Locality", src.locality],
    ["Society / building", src.societyOrBuilding],
    ["City", location?.city || location?.City],
    ["Landmark", location?.landmark || location?.Landmark],
    ["Security deposit", src.securityDeposit != null && src.securityDeposit !== "" ? src.securityDeposit : ""],
    ["Maintenance", src.maintenanceIncluded === false ? (src.maintenanceAmount ? `Extra ${src.maintenanceAmount}` : "Extra") : (kind.isRent ? "Included" : "")],
    ["Available from", src.availableFrom],
    ["Preferred tenants", src.preferredTenants],
    ["Lock-in (months)", src.lockInMonths],
    ["Ownership", src.ownership],
    ["Price negotiable", src.priceNegotiable ? "Yes" : ""],
    ["Under loan", src.underLoan ? "Yes" : ""],
    ["Bike parking", src.bikeParking],
    ["Car parking", src.carParking],
    ["Boundary wall", src.boundaryWall ? "Yes" : ""],
    ["Gated community", src.gatedCommunity ? "Yes" : ""],
    ["Corner plot", src.cornerPlot ? "Yes" : ""],
    ["Road width", src.roadWidth],
    ["Length x width", src.length || src.width ? `${src.length || "-"} x ${src.width || "-"}` : ""],
  ];
  return rows.filter(([, value]) => value != null && String(value).trim() !== "");
}
