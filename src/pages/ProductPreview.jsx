import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  Scale,
  Package,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Check,
} from "lucide-react";
import CloseIcon from "@mui/icons-material/Close";
import {
  Box,
  Button,
  Chip,
  Paper,
  Typography,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tabs,
  Tab,
  Stack,
  Grid,
  IconButton,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Dialog,
  DialogTitle,
  DialogContent,
  useMediaQuery,
  useTheme,
  Popover,
  Divider,
} from "@mui/material";
import RealEstateSummary from "../components/realestate/RealEstateSummary";
import { productApi, keyFeatureApi } from "../utils/api";
import useAuthUser from "../hooks/useAuthUser";
import { toast } from "sonner";
import BXIIcon from "../assets/BXI_COIN.png";
import BXITokenIcon from "../assets/bxi-token.svg";
import { getMediaListingProfile } from "../config/mediaListingProfiles";
import { formatCampaignDurationPreview } from "../utils/digitalAdsCampaignDuration";
import * as XLSX from "xlsx";
import { isMediaListing } from "../utils/listingProductFields";
import {
  VOUCHER_LOCATION_ADDRESS_MODE,
  inferVoucherLocationModesFromProduct,
  normalizeManualStoreLocations,
} from "../utils/voucherLocation";
import { formatHsnForDisplay } from "../utils/hsnValidation";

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

const defaultImage =
  "https://images.unsplash.com/photo-1612538498488-226257115cc4?w=400&h=400&fit=crop";

const CATEGORY_TO_SLUG = {
  Textile: "textile",
  "Office Supply": "officesupply",
  Lifestyle: "lifestyle",
  Others: "others",
  Electronics: "electronics",
  "Real Estate": "realestate",
  FMCG: "fmcg",
  Mobility: "mobility",
  QSR: "restaurant",
  Media: "mediaonline",
};

function formatPrice(value) {
  if (value == null || value === "") return "N/A";
  const num = typeof value === "number" ? value : Number.parseFloat(value);
  if (Number.isNaN(num)) return String(value);
  return num.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function FeatureItem({ name, description }) {
  const [iconUrl, setIconUrl] = useState(null);
  const [imgError, setImgError] = useState(false);
  useEffect(() => {
    if (!name) return;
    keyFeatureApi
      .getByName(name)
      .then((res) => {
        const data = res?.data ?? res;
        const url = data?.URL ?? data?.url;
        if (url) setIconUrl(url);
      })
      .catch(() => {});
  }, [name]);
  const showImg = iconUrl && !imgError;
  return (
    <Stack direction="row" spacing={2} alignItems="flex-start">
      <Box
        sx={{
          width: 40,
          height: 40,
          flexShrink: 0,
          borderRadius: 1,
          bgcolor: "grey.100",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {showImg ? (
          <img
            src={iconUrl}
            alt={name}
            style={{ width: 40, height: 40, objectFit: "contain" }}
            onError={() => setImgError(true)}
          />
        ) : (
          <Package style={{ width: 24, height: 24, color: "grey.500" }} />
        )}
      </Box>
      <Box>
        <Typography variant="body2" fontWeight="medium" color="text.secondary">
          {name}
        </Typography>
        <Typography variant="caption" color="text.secondary" display="block">
          {description}
        </Typography>
      </Box>
    </Stack>
  );
}

function DiscountedPriceDisplay({
  regularPrice,
  discountPrice,
  percentage,
  priceBasis = "inclusive",
}) {
  const reg = Number(regularPrice) || 0;
  const disc = Number(discountPrice) || 0;
  const pct = Number(percentage) || 0;
  const discount = reg - disc;
  const discountPercent = reg > 0 ? (discount / reg) * 100 : 0;
  const gstPrice = pct > 0 ? disc / (1 + pct / 100) : disc;
  const gstAmountInclusive = disc - gstPrice;
  const gstOnTopExclusive = pct > 0 ? (disc * pct) / 100 : 0;

  if (priceBasis === "exclusive") {
    return (
      <Stack spacing={0.5}>
        <Stack
          direction="row"
          flexWrap="wrap"
          alignItems="baseline"
          spacing={1}
        >
          {discountPercent > 0 && (
            <Typography variant="body1" fontWeight="bold" color="error.main">
              -{discountPercent.toFixed(2)}%
            </Typography>
          )}
          <Typography
            variant="h5"
            fontWeight="bold"
            color="text.primary"
            sx={{ fontSize: { md: "1.75rem" } }}
          >
            {formatPrice(disc)}
          </Typography>
          {pct > 0 && (
            <Typography variant="h6" color="text.secondary" component="span">
              (+ {formatPrice(gstOnTopExclusive)}₹ GST @ {pct}%)
            </Typography>
          )}
        </Stack>
        {discountPercent > 0 && (
          <Typography variant="body2" color="text.disabled">
            MRP:{" "}
            <Typography
              component="span"
              sx={{ textDecoration: "line-through" }}
            >
              {formatPrice(reg)}
            </Typography>
          </Typography>
        )}
        <Typography variant="caption" color="text.secondary">
          Media Listing prices are exclusive of GST.
        </Typography>
      </Stack>
    );
  }

  return (
    <Stack spacing={0.5}>
      <Stack direction="row" flexWrap="wrap" alignItems="baseline" spacing={1}>
        {discountPercent > 0 && (
          <Typography variant="body1" fontWeight="bold" color="error.main">
            -{discountPercent.toFixed(2)}%
          </Typography>
        )}
        <Typography
          variant="h5"
          fontWeight="bold"
          color="text.primary"
          sx={{ fontSize: { md: "1.75rem" } }}
        >
          {formatPrice(disc)}
        </Typography>
        <Stack direction="row" alignItems="center" spacing={0.5}>
          <Typography variant="h6" color="text.secondary">
            ({formatPrice(gstPrice)}
          </Typography>
          <img src={BXIIcon} alt="" style={{ height: 16, width: 16 }} />
          <Typography variant="h6" color="text.secondary">
            + {formatPrice(gstAmountInclusive)}₹ GST)
          </Typography>
        </Stack>
      </Stack>
      {discountPercent > 0 && (
        <Typography variant="body2" color="text.disabled">
          MRP:{" "}
          <Typography component="span" sx={{ textDecoration: "line-through" }}>
            {formatPrice(reg)}
          </Typography>
        </Typography>
      )}
      <Typography variant="caption" color="text.secondary">
        All prices are inclusive of Taxes
      </Typography>
    </Stack>
  );
}

function TabPanel({ children, value, index, ...rest }) {
  return (
    <div role="tabpanel" hidden={value !== index} {...rest}>
      {value === index && (
        <Box
          sx={{
            pt: 2,
            minWidth: index === 1 ? { xs: 600, sm: "auto" } : "100%",
          }}
        >
          {children}
        </Box>
      )}
    </div>
  );
}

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

function variantQtyHasValue(q) {
  return q != null && q !== "" && !Number.isNaN(Number(q));
}

function formatMinMaxOrderQtySummary(minVal, maxVal) {
  const hasMin = minVal != null && String(minVal).trim() !== "";
  const hasMax = maxVal != null && String(maxVal).trim() !== "";
  if (!hasMin && !hasMax) return null;
  const minPart = hasMin ? String(minVal).trim() : "—";
  const maxPart = hasMax ? String(maxVal).trim() : "—";
  return `${minPart} - ${maxPart}`;
}

/** Newline-separated voucher points from tech info → visible bullet list. */
function renderVoucherPoints(text) {
  const points = String(text ?? "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (!points.length) return null;
  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
      {points.map((point, index) => (
        <Box
          key={`${index}-${point.slice(0, 24)}`}
          sx={{
            display: "flex",
            alignItems: "flex-start",
            gap: 1,
          }}
        >
          <Box
            component="span"
            aria-hidden
            sx={{
              width: 6,
              height: 6,
              borderRadius: "50%",
              bgcolor: "text.secondary",
              mt: "8px",
              flexShrink: 0,
            }}
          />
          <Typography variant="body1" color="text.secondary" sx={{ lineHeight: 1.5 }}>
            {point}
          </Typography>
        </Box>
      ))}
    </Box>
  );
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

function StoreLocationDetailGrid({ location, compact = false }) {
  const loc = normalizeStoreLocationRow(location);
  const fields = [
    { label: "Pincode", value: loc.pincode },
    { label: "State", value: loc.state },
    { label: "City", value: loc.city },
    { label: "Area", value: loc.area },
    { label: "Landmark", value: loc.landmark },
    { label: "Address", value: loc.address },
  ].filter((row) => String(row.value || "").trim());

  if (!fields.length) {
    return (
      <Typography variant="body2" color="text.secondary">
        Details not provided
      </Typography>
    );
  }

  return (
    <Grid container spacing={compact ? 1.5 : 2}>
      {fields.map(({ label, value }) => (
        <Grid item xs={6} sm={compact ? 6 : 4} key={label}>
          <Typography variant="caption" color="text.secondary" display="block">
            {label}
          </Typography>
          <Typography variant="body2" fontWeight={500} color="#111827">
            {value}
          </Typography>
        </Grid>
      ))}
    </Grid>
  );
}

function parseStoreLocationsFromWorkbook(workbook) {
  if (!workbook?.SheetNames?.length) return [];
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  if (!sheet) return [];
  const rows = XLSX.utils.sheet_to_json(sheet, { defval: "" });
  return rows
    .map(normalizeStoreLocationRow)
    .filter((row) => hasStoreLocationContent(row));
}

/** Columns for variant preview table: only shown when hasValue(variant); minWidth kept stable per column type. */
function getVariantPreviewTableColumns(
  selectedVariantData,
  BXIIconSrc,
  product,
) {
  if (!selectedVariantData) return [];
  const v = selectedVariantData;
  const hideOrderQtyCols = shouldHideMinMaxOrderQtyForMediaPreview(product);
  const cols = [];

  const discRaw = v.DiscountedPrice;
  const hasDisc =
    discRaw != null &&
    discRaw !== "" &&
    !(typeof discRaw === "number" && Number.isNaN(discRaw));
  if (hasDisc) {
    cols.push({
      id: "discountedMrp",
      heading: "Disc. MRP",
      minWidth: 128,
      cell: (
        <Stack
          direction="row"
          alignItems="center"
          justifyContent="center"
          spacing={1}
        >
          <img src={BXIIconSrc} alt="BXI" style={{ height: 16, width: 16 }} />
          <Typography variant="body2" fontWeight="600">
            {formatPrice(v.DiscountedPrice) || "N/A"}
          </Typography>
        </Stack>
      ),
    });
  }

  const sizesText = getVariantSizesDisplay(v);
  if (sizesText) {
    cols.push({
      id: "sizes",
      heading: "Sizes",
      minWidth: 112,
      cell: <Typography variant="body2">{sizesText}</Typography>,
    });
  }

  if (!hideOrderQtyCols) {
    const minMaxOrderQty = formatMinMaxOrderQtySummary(
      v.MinOrderQuantity,
      v.MaxOrderQuantity,
    );
    if (minMaxOrderQty) {
      cols.push({
        id: "minMaxQty",
        heading: "Min - Max QTY",
        minWidth: 120,
        cell: (
          <Chip
            label={minMaxOrderQty}
            size="small"
            color="primary"
            variant="outlined"
          />
        ),
      });
    }
  }

  if (
    v.GST != null &&
    v.GST !== "" &&
    !(typeof v.GST === "number" && Number.isNaN(v.GST))
  ) {
    cols.push({
      id: "gst",
      heading: "GST",
      minWidth: 72,
      cell: <Typography variant="body2">{`${v.GST}%`}</Typography>,
    });
  }

  if (v.HSN != null && v.HSN !== "") {
    cols.push({
      id: "hsn",
      heading: "HSN",
      minWidth: 88,
      cell: <Typography variant="body2">{formatHsnForDisplay(v.HSN)}</Typography>,
    });
  }

  if (v.ProductIdType != null && v.ProductIdType !== "") {
    cols.push({
      id: "productId",
      heading: "Product ID",
      minWidth: 120,
      cell: <Typography variant="body2">{v.ProductIdType}</Typography>,
    });
  }

  const colorValue = String(v.ProductColor || "").trim();
  if (colorValue) {
    cols.push({
      id: "color",
      heading: "Color",
      minWidth: 88,
      cell: (
        <Stack
          direction="row"
          alignItems="center"
          justifyContent="center"
          spacing={1}
        >
          <Box
            sx={{
              width: 18,
              height: 18,
              borderRadius: "4px",
              border: "1px solid",
              borderColor: "grey.300",
              bgcolor: colorValue,
            }}
          />
          <Typography variant="body2">{colorValue}</Typography>
        </Stack>
      ),
    });
  }

  return cols;
}

export default function ProductPreview() {
  const theme = useTheme();
  const sizeChartFullScreen = useMediaQuery(theme.breakpoints.down("sm"));
  const navigate = useNavigate();
  const { id } = useParams();
  const { isAdmin, companyAvatar } = useAuthUser();
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedVariant, setSelectedVariant] = useState(null);
  const [tabValue, setTabValue] = useState(0);
  const [carouselIndex, setCarouselIndex] = useState(0);
  const [sizeChartDialogOpen, setSizeChartDialogOpen] = useState(false);
  const [storeLocationsDialogOpen, setStoreLocationsDialogOpen] =
    useState(false);
  const [multipleStoreLocations, setMultipleStoreLocations] = useState([]);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (!id) {
      setError("No product ID");
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    productApi
      .getProductById(id)
      .then((res) => {
        const raw = res?.data ?? res;
        const data = raw?.body ?? raw?.data ?? raw;
        if (cancelled) return;
        setProduct(data);
        const rawVariants = data?.ProductsVariantions;
        const variants = Array.isArray(rawVariants) ? rawVariants : [];
        if (variants.length > 0) {
          setSelectedVariant(variants[0]?._id ?? variants[0]?.id);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err?.message || "Failed to load product");
          setProduct(null);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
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

      if (Array.isArray(product?.OfflineAddressList)) {
        setMultipleStoreLocations(
          normalizeManualStoreLocations(product.OfflineAddressList),
        );
        return;
      }
      if (typeof product?.OfflineAddressList === "string") {
        try {
          const parsed = JSON.parse(product.OfflineAddressList);
          if (Array.isArray(parsed)) {
            setMultipleStoreLocations(normalizeManualStoreLocations(parsed));
            return;
          }
        } catch {
          // noop, fallback to file parse.
        }
      }

      const fileUrl = getStoreListUrl(product);
      if (!fileUrl) {
        setMultipleStoreLocations([]);
        return;
      }

      try {
        const response = await fetch(fileUrl);
        const blob = await response.blob();
        const arrayBuffer = await blob.arrayBuffer();
        const workbook = XLSX.read(arrayBuffer, { type: "array" });
        const parsedLocations = parseStoreLocationsFromWorkbook(workbook);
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

  const handleBack = () => {
    if (
      product &&
      (product.Hoarding_list_id ||
        String(product.ProductSubCategoryName || "")
          .toLowerCase()
          .includes("hoard"))
    ) {
      void navigate(`/mediaonline/go-live/${id}?from=hoarding`);
      return;
    }
    const cat = product?.ProductCategoryName;
    const slug = CATEGORY_TO_SLUG[cat];
    if (slug) {
      void navigate(`/${slug}/go-live/${id}`);
    } else {
      void navigate("/sellerhub");
    }
  };

  const handleUpload = () => {
    if (!id || uploading) return;
    if (
      !window.confirm(
        "Submit this listing for admin approval? You can go back to edit if you select Cancel.",
      )
    ) {
      return;
    }
    setUploading(true);
    const isVoucherListing = product?.ListingType === "Voucher";
    productApi
      .productMutation({ id, ProductUploadStatus: "pendingapproval" })
      .then(() => {
        toast.success(
          "Once uploaded, changes are subject to approval and edits can be made later.",
        );
        setTimeout(() => navigate("/sellerhub"), 2000);
      })
      .catch(() => {
        toast.error(
          isVoucherListing
            ? "Failed to upload voucher"
            : "Failed to upload products",
        );
      })
      .finally(() => setUploading(false));
  };

  const rawVariantsList = product?.ProductsVariantions;
  const variants = Array.isArray(rawVariantsList) ? rawVariantsList : [];
  const uniqueProductColors = [
    ...new Set(
      variants.map((v) => String(v?.ProductColor || "").trim()).filter(Boolean),
    ),
  ];
  const isVoucherListing = product?.ListingType === "Voucher";
  const isMediaProduct = isMediaListing(product);
  const selectedVariantData =
    variants.find((v) => (v._id ?? v.id) === selectedVariant) ||
    variants[0] ||
    (isMediaProduct && product?.mediaVariation
      ? { ...product.mediaVariation }
      : undefined);
  const rawImages =
    product?.ListingType === "Product" || isMediaProduct
      ? product?.ProductImages
      : product?.VoucherImages;
  const images = Array.isArray(rawImages) ? rawImages : [];
  const sizeChartUrl = product?.SizeChart?.[0]?.url;
  const canShowUpload =
    product?.ProductUploadStatus !== "Approved" &&
    product?.ProductUploadStatus !== "pendingapproval" &&
    images?.length > 0;
  const canShowComplete =
    isAdmin && product?.ProductUploadStatus === "Approved";
  const uploadCtaLabel = isMediaProduct
    ? "Upload Media"
    : isVoucherListing
      ? "Upload Voucher"
      : "Upload Product";

  const primaryColor = "#C64091";
  const primaryDark = "#A03375";

  if (loading) {
    return (
      <Box
        sx={{
          minHeight: "100vh",
          bgcolor: "#f8fafc",
          py: 3,
          pb: 6,
          px: { xs: 2, sm: 3, lg: 4 },
        }}
      >
        <Box sx={{ maxWidth: 1152, mx: "auto", width: "100%" }}>
          <Skeleton
            variant="rectangular"
            height={40}
            width={192}
            sx={{ mb: 3 }}
          />
          <Paper
            elevation={0}
            sx={{
              overflow: "hidden",
              border: "1px solid",
              borderColor: "grey.200",
            }}
          >
            <Grid container>
              <Grid item xs={12} md={6}>
                <Skeleton variant="rectangular" sx={{ aspectRatio: "1" }} />
              </Grid>
              <Grid item xs={12} md={6}>
                <Box sx={{ p: { xs: 3, md: 4 } }}>
                  <Stack spacing={2}>
                    <Skeleton variant="text" width="75%" height={32} />
                    <Skeleton variant="text" width="50%" height={24} />
                    <Skeleton variant="text" width="33%" height={48} />
                  </Stack>
                </Box>
              </Grid>
            </Grid>
          </Paper>
        </Box>
      </Box>
    );
  }

  if (error || !product) {
    return (
      <Box
        sx={{
          minHeight: "100vh",
          bgcolor: "#f8fafc",
          py: 3,
          pb: 6,
          px: { xs: 2, sm: 3, lg: 4 },
        }}
      >
        <Box sx={{ maxWidth: 1152, mx: "auto", width: "100%" }}>
          <Button
            startIcon={<ArrowLeft size={20} />}
            onClick={() => navigate("/sellerhub")}
            sx={{
              mb: 3,
              color: "grey.600",
              "&:hover": { color: primaryColor, bgcolor: "transparent" },
            }}
          >
            Back to My Products
          </Button>
          <Paper
            elevation={0}
            sx={{
              p: 4,
              textAlign: "center",
              border: "1px solid",
              borderColor: "error.light",
            }}
          >
            <Typography color="error" fontWeight="medium" sx={{ mb: 2 }}>
              {error || "Product not found"}
            </Typography>
            <Button variant="outlined" onClick={() => navigate("/sellerhub")}>
              Go to Seller Hub
            </Button>
          </Paper>
        </Box>
      </Box>
    );
  }

  const isTextileStyle =
    ["Textile", "Lifestyle", "Office Supply", "Others"].includes(
      product?.ProductCategoryName,
    ) || !product?.ProductCategoryName;

  const variantPreviewColumns = getVariantPreviewTableColumns(
    selectedVariantData,
    BXIIcon,
    product,
  );
  const variantTableMinTotal = variantPreviewColumns.reduce(
    (sum, c) => sum + c.minWidth,
    0,
  );

  return (
    <Box
      sx={{
        minHeight: "100vh",
        bgcolor: "#f8fafc",
        py: 3,
        pb: 6,
        px: { xs: 2, sm: 3, lg: 4 },
        "@media (max-width: 599.95px)": {
          py: 1,
          pb: 2,
          px: 1,
          "& .MuiTypography-root": { fontSize: "0.875rem !important" },
          "& .MuiTypography-h4": { fontSize: "1.2rem !important" },
          "& .MuiTypography-h5": { fontSize: "1.2rem !important" },
          "& .MuiTypography-h6": { fontSize: "1rem !important" },
        },
      }}
      data-testid="product-preview-page"
    >
      <Box sx={{ maxWidth: "100vw", mx: "auto", width: "100%" }}>
        {/* Header */}
        <Paper
          elevation={0}
          sx={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            position: "relative",
            py: { xs: 1.25, sm: 3 },
            borderBottom: "1px solid",
            borderColor: "grey.100",
            p: { xs: 1.25, sm: 3 },
            borderRadius: 2,
          }}
        >
          <IconButton
            onClick={() => navigate(-1)}
            sx={{
              position: "absolute",
              left: 0,
              color: "grey.600",
              "&:hover": { color: primaryColor },
            }}
          >
            <ArrowLeft size={24} />
          </IconButton>
          <Typography variant="h5" fontWeight="600" color="text.primary">
            Preview Page
          </Typography>
        </Paper>

        {/* Main content */}
        <Grid
          container
          spacing={{ xs: 1, sm: 4 }}
          sx={{ mt: { xs: 0, sm: 3 } }}
        >
          {/* Image carousel */}
          <Grid item xs={12} lg={6}>
            <Paper
              elevation={0}
              sx={{
                p: { xs: 0.75, sm: 3 },
                border: "1px solid",
                borderColor: "grey.200",
                height: "100%",
                borderRadius: 2,
              }}
            >
              <Stack alignItems="center">
                {images?.length === 0 ? (
                  <Paper
                    elevation={0}
                    sx={{
                      width: "100%",
                      maxWidth: 450,
                      aspectRatio: "1",
                      borderRadius: 2,
                      border: "2px dashed",
                      borderColor: "grey.300",
                      bgcolor: "grey.50",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Typography color="text.secondary" fontWeight="medium">
                      No Image Uploaded
                    </Typography>
                  </Paper>
                ) : (
                  <Paper
                    elevation={0}
                    sx={{ width: "100%", maxWidth: 450, position: "relative" }}
                  >
                    {isVoucherListing ? (
                      <Box sx={{ position: "relative", aspectRatio: "1" }}>
                        <Box
                          sx={{
                            position: "absolute",
                            left: 0,
                            right: 0,
                            top: "50%",
                            transform: "translateY(-50%)",
                            aspectRatio: "3 / 2",
                            overflow: "hidden",
                            borderRadius: 2,
                            backgroundImage: `url(${images?.[carouselIndex]?.url || defaultImage})`,
                            backgroundSize: "contain",
                            backgroundPosition: "center",
                            backgroundRepeat: "no-repeat",
                          }}
                        >
                          {carouselIndex === 0 && companyAvatar && (
                            <Box
                              component="img"
                              src={companyAvatar}
                              alt="Company logo"
                              sx={{
                                position: "absolute",
                                left: "5%",
                                top: "6.5%",
                                width: "8.5%",
                                aspectRatio: "1",
                                borderRadius: "50%",
                                objectFit: "cover",
                                bgcolor: "#fff",
                                boxShadow: "0 1px 4px rgba(0,0,0,0.25)",
                              }}
                            />
                          )}
                        </Box>
                      </Box>
                    ) : (
                      <Box
                        sx={{
                          aspectRatio: "1",
                          borderRadius: 2,
                          backgroundSize: product?.ListingType === "Product" ? "cover" : "contain",
                          backgroundPosition: "center",
                          backgroundRepeat: "no-repeat",
                          backgroundImage: `url(${images?.[carouselIndex]?.url || defaultImage})`,
                        }}
                      />
                    )}
                    {images?.length > 1 && (
                      <>
                        <IconButton
                          onClick={() =>
                            setCarouselIndex((i) =>
                              i === 0 ? images?.length - 1 : i - 1,
                            )
                          }
                          sx={{
                            position: "absolute",
                            left: 8,
                            top: "50%",
                            transform: "translateY(-50%)",
                            bgcolor: "rgba(255,255,255,0.9)",
                            "&:hover": { bgcolor: "white" },
                          }}
                        >
                          <ChevronLeft size={24} />
                        </IconButton>
                        <IconButton
                          onClick={() =>
                            setCarouselIndex((i) =>
                              i === images?.length - 1 ? 0 : i + 1,
                            )
                          }
                          sx={{
                            position: "absolute",
                            right: 8,
                            top: "50%",
                            transform: "translateY(-50%)",
                            bgcolor: "rgba(255,255,255,0.9)",
                            "&:hover": { bgcolor: "white" },
                          }}
                        >
                          <ChevronRight size={24} />
                        </IconButton>
                      </>
                    )}
                  </Paper>
                )}
              </Stack>
            </Paper>
          </Grid>

          {/* Product info */}
          <Grid item xs={12} lg={6}>
            <Paper
              elevation={0}
              sx={{
                p: { xs: 1.5, sm: 4 },
                backgroundImage: "linear-gradient(to bottom, #ffffff, #F3F6F9)",
                border: "1px solid",
                borderColor: "grey.200",
                height: "100%",
                borderRadius: 2,
              }}
            >
              <Stack spacing={2}>
                <Box>
                  <Chip
                    label={product?.ProductUploadStatus || "Draft"}
                    size="small"
                    sx={{
                      mb: 1,
                      bgcolor:
                        product?.ProductUploadStatus === "Approved"
                          ? "success.light"
                          : "warning.light",
                      color: "#ffffff",
                      fontWeight: 500,
                      p: 1,
                    }}
                  />
                  <Typography
                    variant="h4"
                    fontWeight="600"
                    color="text.primary"
                    data-testid="product-name"
                    sx={{ mt: 1 }}
                  >
                    {product?.ProductName}
                  </Typography>
                  <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{ mt: 0.5 }}
                  >
                    {[
                      product?.ProductCategoryName,
                      product?.ProductSubCategoryName,
                    ]
                      .filter(Boolean)
                      .join(" / ")}
                  </Typography>
                </Box>

                {variants?.length > 1 && (
                  <FormControl size="small" sx={{ minWidth: 280 }}>
                    <InputLabel>Select Variant</InputLabel>
                    <Select
                      value={selectedVariant ?? ""}
                      label="Select Variant"
                      onChange={(e) => setSelectedVariant(e.target.value)}
                    >
                      {variants?.map((v) => (
                        <MenuItem key={v._id ?? v.id} value={v._id ?? v.id}>
                          {v.VariantName?.trim() ||
                            v.Flavor ||
                            v.ProductIdType ||
                            v.ProductSize ||
                            v.NutritionInfo ||
                            "N/A"}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                )}

                <DiscountedPriceDisplay
                  regularPrice={selectedVariantData?.PricePerUnit}
                  discountPrice={selectedVariantData?.DiscountedPrice}
                  percentage={selectedVariantData?.GST}
                  priceBasis={isMediaProduct ? "exclusive" : "inclusive"}
                />

                {!isVoucherListing &&
                  !isMediaProduct &&
                  uniqueProductColors.length > 0 && (
                    <Box>
                      <Typography
                        variant="body2"
                        fontWeight="medium"
                        color="text.secondary"
                        sx={{ mb: 1 }}
                      >
                        Available Color
                      </Typography>
                      <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
                        {uniqueProductColors.map((color) => (
                          <Box
                            key={color}
                            sx={{
                              width: 40,
                              height: 40,
                              borderRadius: 2,
                              border: "2px solid",
                              borderColor:
                                selectedVariantData?.ProductColor === color
                                  ? "primary.main"
                                  : "grey.300",
                              bgcolor: color,
                            }}
                          />
                        ))}
                      </Box>
                    </Box>
                  )}

                {/* Variant table — only columns with values; each column keeps a fixed minWidth */}
                {selectedVariantData && variantPreviewColumns.length > 0 && (
                  <>
                    <Divider sx={{ borderColor: "grey.200", my: 2 }} />
                    <TableContainer
                      component={Paper}
                      elevation={0}
                      sx={{
                        border: "1px solid",
                        borderColor: "grey.200",
                        borderRadius: 2,
                        overflowX: "auto",
                      }}
                    >
                      <Table
                        size="small"
                        sx={{
                          tableLayout: "fixed",
                          width: "100%",
                          minWidth: Math.max(variantTableMinTotal, 320),
                        }}
                      >
                        <colgroup>
                          {variantPreviewColumns.map((col) => (
                            <col
                              key={col.id}
                              style={{
                                width: `${(col.minWidth / variantTableMinTotal) * 100}%`,
                              }}
                            />
                          ))}
                        </colgroup>
                        <TableHead>
                          <TableRow>
                            {variantPreviewColumns.map((col) => (
                              <TableCell
                                key={col.id}
                                align="center"
                                sx={{
                                  fontWeight: 600,
                                  py: 1.5,
                                  bgcolor: "grey.50",
                                }}
                              >
                                {col.heading}
                              </TableCell>
                            ))}
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          <TableRow
                            hover
                            sx={{ "&:hover": { bgcolor: "grey.50" } }}
                          >
                            {variantPreviewColumns.map((col) => (
                              <TableCell
                                key={col.id}
                                align="center"
                                sx={{ py: 2 }}
                              >
                                {col.cell}
                              </TableCell>
                            ))}
                          </TableRow>
                        </TableBody>
                      </Table>
                    </TableContainer>
                  </>
                )}

                {/* Size chart */}
                {!isVoucherListing &&
                  (isTextileStyle ||
                    product?.ProductCategoryName === "Textile") && (
                    <Box>
                      <Typography
                        component="button"
                        type="button"
                        variant="body2"
                        fontWeight="600"
                        sx={{
                          color: "#1A56DB",
                          cursor: "pointer",
                          border: "none",
                          background: "none",
                          "&:hover": { textDecoration: "underline" },
                        }}
                        onClick={() => setSizeChartDialogOpen(true)}
                      >
                        Size Chart
                      </Typography>
                      <Dialog
                        open={sizeChartDialogOpen}
                        onClose={() => setSizeChartDialogOpen(false)}
                        fullScreen={sizeChartFullScreen}
                        maxWidth="md"
                        fullWidth
                        aria-labelledby="size-chart-dialog-title"
                        slotProps={{
                          paper: {
                            sx: sizeChartFullScreen
                              ? {
                                m: 0,
                                maxHeight: "100%",
                                height: "100%",
                                borderRadius: 0,
                                pt: "env(safe-area-inset-top)",
                                pb: "env(safe-area-inset-bottom)",
                              }
                              : undefined,
                          },
                        }}
                      >
                        <DialogTitle
                          id="size-chart-dialog-title"
                          sx={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: 1,
                            pr: 1,
                            flexShrink: 0,
                          }}
                        >
                          Size chart
                          <IconButton
                            type="button"
                            onClick={() => setSizeChartDialogOpen(false)}
                            aria-label="Close size chart"
                            size="large"
                            edge="end"
                          >
                            <CloseIcon />
                          </IconButton>
                        </DialogTitle>
                        <DialogContent
                          sx={{
                            display: "flex",
                            justifyContent: "center",
                            alignItems: "flex-start",
                            overflow: "auto",
                            pt: 1,
                            pb: 2,
                            minHeight: 0,
                          }}
                        >
                          {sizeChartUrl ? (
                            <Box
                              component="img"
                              src={sizeChartUrl}
                              alt="Size chart"
                              sx={{
                                maxWidth: "100%",
                                width: "auto",
                                height: "auto",
                                maxHeight: sizeChartFullScreen
                                  ? "calc(100vh - 140px - env(safe-area-inset-top) - env(safe-area-inset-bottom))"
                                  : "min(70vh, 520px)",
                                objectFit: "contain",
                              }}
                            />
                          ) : (
                            <Typography
                              variant="body2"
                              color="text.secondary"
                              sx={{ py: 2 }}
                            >
                              Size Chart Unavailable
                            </Typography>
                          )}
                        </DialogContent>
                      </Dialog>
                    </Box>
                  )}
              </Stack>
            </Paper>
          </Grid>
        </Grid>

        {/* Tabs */}
        <Paper
          elevation={0}
          sx={{
            mt: { xs: 2, sm: 5 },
            border: "1px solid",
            borderColor: "grey.200",
            borderRadius: 2,
            overflow: "hidden",
            p: { xs: 0.5, sm: 1 },
          }}
        >
          <Tabs
            value={tabValue}
            onChange={(_, v) => setTabValue(v)}
            variant="scrollable"
            scrollButtons={false}
            sx={{
              borderBottom: "1px solid",
              borderColor: "divider",
              bgcolor: "#ffffff",
              px: { xs: 0, sm: 2 },
              minHeight: 56,

              "& .MuiTabs-scroller": {
                overflowX: "auto !important",
              },

              "& .MuiTabs-flexContainer": {
                width: "max-content",
              },

              "& .MuiTab-root": {
                fontWeight: 600,
                fontSize: { xs: "0.95rem", sm: "1.1rem" },
                minWidth: { xs: "auto", sm: 90 },
                px: { xs: 1.5, sm: 2 },
                textTransform: "none",
                whiteSpace: "nowrap",
              },

              "& .Mui-selected": {
                color: "#1E40AF",
                fontWeight: 700,
              },

              "& .MuiTabs-indicator": {
                backgroundColor: "#1E40AF",
                height: 3,
              },
            }}
          >
            <Tab label="Description" />
            <Tab label="Technical Information" />
            <Tab label="Key Features" />
          </Tabs>
          <Box
            sx={{
              p: { xs: 1.5, sm: 3 },
              overflowX: "auto",
              WebkitOverflowScrolling: "touch",
              "& .MuiTableContainer-root": { maxWidth: "100%" },
            }}
          >
            <TabPanel value={tabValue} index={0}>
              {(() => {
                const loc =
                  product?.LocationDetails ||
                  product?.locationDetails ||
                  product?.GeographicalData ||
                  {};
                const hasLoc =
                  loc.region ||
                  loc.state ||
                  loc.city ||
                  loc.landmark ||
                  loc.pincode;
                const mediaSubtitle =
                  product?.ProductSubtittle ||
                  product?.ProductSubtitle ||
                  product?.productSubtitle ||
                  "";
                const mediaDescriptionBody =
                  product?.ProductDescription ||
                  product?.productDescription ||
                  "";
                const onlineProfile = isMediaProduct
                  ? getMediaListingProfile(product || {})
                  : null;
                const mediaNameForDescription =
                  product?.medianame || product?.ProductName || "";
                const productSubtitle = String(mediaSubtitle).trim();
                return (
                  <Stack spacing={isMediaProduct ? 2 : 3}>
                    {isMediaProduct &&
                      onlineProfile?.previewHideMediaNameFromTech &&
                      String(mediaNameForDescription).trim() !== "" && (
                        <Box>
                          <Typography
                            variant="body2"
                            fontWeight="600"
                            color="#1E40AF"
                            sx={{ mb: 0.5 }}
                          >
                            Media name
                          </Typography>
                          <Typography variant="body1" color="text.secondary">
                            {String(mediaNameForDescription).trim()}
                          </Typography>
                        </Box>
                      )}
                    {productSubtitle !== "" && (
                      <Box>
                        <Typography
                          variant="body2"
                          fontWeight="600"
                          color="#1E40AF"
                          sx={{ mb: 0.5 }}
                        >
                          Product subtitle
                        </Typography>
                        <Typography variant="body1" color="text.secondary">
                          {productSubtitle}
                        </Typography>
                      </Box>
                    )}
                    <Box>
                      <Typography
                        variant="body2"
                        fontWeight="600"
                        color="#1E40AF"
                        sx={{ mb: 0.5 }}
                      >
                        Product Description
                      </Typography>
                      <Box
                        sx={{
                          width: "100%",
                          maxWidth: "100%",
                          overflowX: { xs: "auto", sm: "visible" },
                          WebkitOverflowScrolling: "touch",
                          "&::-webkit-scrollbar": { height: 6 },
                        }}
                      >
                        <Typography
                          variant="body1"
                          color="text.secondary"
                          sx={{
                            width: { xs: "max-content", sm: "auto" },
                            maxWidth: { xs: "none", sm: "100%" },
                            whiteSpace: { xs: "pre", sm: "normal" },
                          }}
                        >
                          {(() => {
                            const body = String(
                              mediaDescriptionBody || "",
                            ).trim();
                            if (body !== "") return body;
                            return "No description available.";
                          })()}
                        </Typography>
                      </Box>
                    </Box>
                    {product?.ProductsVariantions.at(0).OfferingType && (
                      <Box>
                        <Typography
                          variant="body2"
                          fontWeight="600"
                          color="#1E40AF"
                          sx={{ mb: 0.5 }}
                        >
                          Offering Type
                        </Typography>
                        <Typography variant="body1" color="text.secondary">
                          {product?.ProductsVariantions.at(0).OfferingType}
                        </Typography>
                      </Box>
                    )}
                    <Box></Box>
                    {product?.ModelName && (
                      <Box>
                        <Typography
                          variant="body2"
                          fontWeight="600"
                          color="#1E40AF"
                          sx={{ mb: 0.5 }}
                        >
                          Model Name
                        </Typography>
                        <Typography variant="body1" color="text.secondary">
                          {product.ModelName}
                        </Typography>
                      </Box>
                    )}
                    {!isMediaProduct && (
                      <Box>
                        <Typography
                          variant="body2"
                          fontWeight="600"
                          color="#1E40AF"
                          sx={{ mb: 1 }}
                        >
                          Sample Details
                        </Typography>
                        <Grid container spacing={2}>
                          <Grid item xs={6} md={4}>
                            <Typography
                              variant="caption"
                              color="text.secondary"
                            >
                              Sample Available
                            </Typography>
                            <Typography variant="body2" display="block">
                              {variants.some((v) => v.SampleQty > 0)
                                ? "Yes"
                                : "No"}
                            </Typography>
                          </Grid>
                          {variants.some((v) => v.SampleQty > 0) && (
                            <Grid item xs={6} md={4}>
                              <Typography
                                variant="caption"
                                color="text.secondary"
                              >
                                Sample Quantity
                              </Typography>
                              <Typography variant="body2" display="block">
                                {variants.at(0).SampleQty}
                              </Typography>
                            </Grid>
                          )}
                          {variants.some((v) => v.SamplePrice > 0) && (
                            <Grid item xs={6} md={4}>
                              <Typography
                                variant="caption"
                                color="text.secondary"
                              >
                                Sample Price
                              </Typography>
                              <Typography variant="body2" display="block">
                                {variants.at(0).SamplePrice}
                              </Typography>
                            </Grid>
                          )}
                        </Grid>
                      </Box>
                    )}
                    {hasLoc && (
                      <Box>
                        <Typography
                          variant="body2"
                          fontWeight="600"
                          color="#1E40AF"
                          sx={{ mb: 2, mt: 2 }}
                        >
                          {isMediaProduct
                            ? "Geographic coverage"
                            : "Product Pickup Location & Pincode"}
                        </Typography>
                        <Grid container spacing={2}>
                          {loc.region && (
                            <Grid item xs={6} md={4}>
                              <Typography
                                variant="caption"
                                color="text.secondary"
                              >
                                Region
                              </Typography>
                              <Typography variant="body2" display="block">
                                {loc.region}
                              </Typography>
                            </Grid>
                          )}
                          {loc.state && (
                            <Grid item xs={6} md={4}>
                              <Typography
                                variant="caption"
                                color="text.secondary"
                              >
                                State
                              </Typography>
                              <Typography variant="body2" display="block">
                                {loc.state}
                              </Typography>
                            </Grid>
                          )}
                          {loc.city && (
                            <Grid item xs={6} md={4}>
                              <Typography
                                variant="caption"
                                color="text.secondary"
                              >
                                City
                              </Typography>
                              <Typography variant="body2" display="block">
                                {loc.city}
                              </Typography>
                            </Grid>
                          )}
                          {loc.landmark && (
                            <Grid item xs={6} md={4}>
                              <Typography
                                variant="caption"
                                color="text.secondary"
                              >
                                Landmark
                              </Typography>
                              <Typography variant="body2" display="block">
                                {loc.landmark}
                              </Typography>
                            </Grid>
                          )}
                          {loc.pincode && (
                            <Grid item xs={6} md={4}>
                              <Typography
                                variant="caption"
                                color="text.secondary"
                              >
                                Pincode
                              </Typography>
                              <Typography variant="body2" display="block">
                                {loc.pincode}
                              </Typography>
                            </Grid>
                          )}
                        </Grid>
                      </Box>
                    )}
                    {product?.listperiod && !isMediaProduct && (
                      <Box>
                        <Typography
                          variant="body2"
                          fontWeight="600"
                          color="#1E40AF"
                          sx={{ mb: 0.5, mt: 2 }}
                        >
                          This product is listed for
                        </Typography>
                        <Typography variant="body1" color="text.secondary">
                          {product.listperiod} Days
                        </Typography>
                      </Box>
                    )}
                    <Box>
                      <Typography
                        variant="body2"
                        fontWeight="600"
                        color="#1E40AF"
                        sx={{ mb: 2, mt: 2 }}
                      >
                        Additional Cost
                      </Typography>
                      {product?.OtherCost?.length > 0 ? (
                        <TableContainer
                          component={Paper}
                          elevation={0}
                          sx={{
                            border: "1px solid",
                            borderColor: "grey.200",
                            borderRadius: 1,
                            width: "100%",
                            maxWidth: "100%",
                          }}
                        >
                          <Table size="small" sx={{ width: "100%", tableLayout: "fixed" }}>
                            <TableHead>
                              <TableRow sx={{ bgcolor: "grey.50" }}>
                                <TableCell sx={{ width: "26%", fontWeight: 600 }}>
                                  Applicable on
                                </TableCell>
                                <TableCell sx={{ width: "25%", fontWeight: 600 }}>
                                  Reason
                                </TableCell>
                                <TableCell sx={{ width: "17%", fontWeight: 600 }}>
                                  HSN
                                </TableCell>
                                <TableCell sx={{ width: "24%", fontWeight: 600 }}>
                                  GST
                                </TableCell>
                                <TableCell
                                  sx={{ width: "8%", fontWeight: 600 }}
                                  align="right"
                                >
                                  Cost
                                </TableCell>
                              </TableRow>
                            </TableHead>
                            <TableBody>
                              {product.OtherCost.map((cost, i) => (
                                <TableRow key={cost._id ?? cost.id ?? i}>
                                  <TableCell>{cost.AdCostApplicableOn ?? '—'}</TableCell>
                                  <TableCell>{cost.ReasonOfCost ?? '—'}</TableCell>
                                  <TableCell>{cost.AdCostHSN != null && cost.AdCostHSN !== '' ? formatHsnForDisplay(cost.AdCostHSN) : '—'}</TableCell>
                                  <TableCell>
                                    {cost.AdCostGST != null &&
                                      cost.AdCostGST !== ""
                                      ? `${cost.AdCostGST}%`
                                      : "—"}
                                  </TableCell>
                                  <TableCell align="right">
                                    {cost.CostPrice != null &&
                                      cost.CostPrice !== "" ? (
                                      <Box
                                        sx={{
                                          display: "inline-flex",
                                          alignItems: "center",
                                          gap: 0.5,
                                          justifyContent: "flex-end",
                                        }}
                                      >
                                        <Typography
                                          variant="body2"
                                          component="span"
                                          fontWeight="medium"
                                        >
                                          {formatPrice(cost.CostPrice)}
                                        </Typography>
                                        {cost.currencyType === "BXITokens" ? (
                                          <Box
                                            component="img"
                                            src={BXITokenIcon}
                                            alt=""
                                            sx={{ width: 16, height: 16 }}
                                          />
                                        ) : (
                                          <Typography
                                            variant="body2"
                                            component="span"
                                          >
                                            ₹
                                          </Typography>
                                        )}
                                      </Box>
                                    ) : (
                                      "—"
                                    )}
                                  </TableCell>
                                </TableRow>
                              ))}
                            </TableBody>
                          </Table>
                        </TableContainer>
                      ) : (
                        <Typography variant="body1" color="text.secondary">
                          No
                        </Typography>
                      )}
                    </Box>
                    {(product?.ManufacturingDate ||
                      product?.ManufacturingData) && (
                        <Stack direction="row" flexWrap="wrap" spacing={4}>
                          <Box>
                            <Typography
                              variant="body2"
                              fontWeight="600"
                              color="#1E40AF"
                              sx={{ mb: 0.5, mt: 2 }}
                            >
                              Manufacturing Date
                            </Typography>
                            <Typography variant="body1" color="text.secondary">
                              {new Date(
                                product.ManufacturingDate ||
                                product.ManufacturingData,
                              ).toLocaleDateString()}
                            </Typography>
                          </Box>
                          <Box>
                            <Typography
                              variant="body2"
                              fontWeight="600"
                              color="#1E40AF"
                              sx={{ mb: 0.5, mt: 2 }}
                            >
                              Expiry Date
                            </Typography>
                            <Typography variant="body1" color="text.secondary">
                              {product?.ExpiryDate
                                ? new Date(
                                  product.ExpiryDate,
                                ).toLocaleDateString()
                                : "Not Given"}
                            </Typography>
                          </Box>
                        </Stack>
                      )}
                  </Stack>
                );
              })()}
            </TabPanel>

            <TabPanel value={tabValue} index={1}>
              {(() => {
                if (isVoucherListing) {
                  const inclusions = product?.Inclusions || product?.inclusions;
                  const exclusions = product?.Exclusions || product?.exclusions;
                  const termsAndConditions =
                    product?.TermConditions || product?.termsAndConditions;
                  const redemptionSteps =
                    product?.RedemptionSteps || product?.redemptionSteps;
                  const redemptionType = product?.redemptionType;
                  const normalizedRedemptionType = String(redemptionType || "")
                    .trim()
                    .toLowerCase();
                  const redemptionUrl = product?.Link || product?.redemptionURL;
                  const storeListUrl = getStoreListUrl(product);
                  const offlineAddress = getVoucherOfflineAddress(product);
                  const locationModes =
                    inferVoucherLocationModesFromProduct(product);
                  const normalizedMultipleLocations =
                    normalizeManualStoreLocations(
                      multipleStoreLocations,
                    ).filter(hasStoreLocationContent);
                  const hasMultipleStoreLocations =
                    normalizedMultipleLocations.length > 0;
                  const isMultipleLocationMode =
                    locationModes.voucherLocationAddressMode ===
                    VOUCHER_LOCATION_ADDRESS_MODE.MULTIPLE ||
                    normalizedMultipleLocations.length > 1;
                  const hasSingleStoreAddress =
                    hasStoreLocationContent(offlineAddress);
                  const showSingleStoreAddress =
                    hasSingleStoreAddress && !isMultipleLocationMode;
                  const showMultipleStoreLocations =
                    isMultipleLocationMode ||
                    (hasMultipleStoreLocations && !showSingleStoreAddress) ||
                    Boolean(storeListUrl);
                  const inlineLocationPreviewCount = Math.min(
                    normalizedMultipleLocations.length,
                    2,
                  );
                  const voucherTagsRaw = product?.ProductTags ?? product?.Tags;
                  const voucherValidity = product?.ListThisProductForAmount;
                  const voucherValidityUnit =
                    product?.ListThisProductForUnitOfTime;
                  const voucherTags = Array.isArray(voucherTagsRaw)
                    ? voucherTagsRaw
                    : voucherTagsRaw != null && String(voucherTagsRaw).trim()
                      ? [String(voucherTagsRaw).trim()]
                      : [];

                  const hasVoucherTechInfo =
                    inclusions ||
                    exclusions ||
                    termsAndConditions ||
                    redemptionSteps ||
                    redemptionType ||
                    redemptionUrl ||
                    showSingleStoreAddress ||
                    showMultipleStoreLocations ||
                    voucherTags.length > 0;

                  if (!hasVoucherTechInfo) {
                    return (
                      <Typography color="text.secondary">
                        No technical information available.
                      </Typography>
                    );
                  }

                  return (
                    <Stack spacing={3}>
                      <Grid container spacing={3}>
                        {/* Left Column */}
                        <Grid item xs={12} md={6}>
                          <Stack spacing={3}>
                            {inclusions && (
                              <Box>
                                <Typography
                                  variant="body2"
                                  fontWeight="600"
                                  color="#1E40AF"
                                  sx={{ mb: 1 }}
                                >
                                  Inclusions
                                </Typography>
                                {renderVoucherPoints(inclusions)}
                              </Box>
                            )}
                            {exclusions && (
                              <Box>
                                <Typography
                                  variant="body2"
                                  fontWeight="600"
                                  color="#1E40AF"
                                  sx={{ mb: 1 }}
                                >
                                  Exclusions
                                </Typography>
                                {renderVoucherPoints(exclusions)}
                              </Box>
                            )}
                            {termsAndConditions && (
                              <Box>
                                <Typography
                                  variant="body2"
                                  fontWeight="600"
                                  color="#1E40AF"
                                  sx={{ mb: 1 }}
                                >
                                  Terms and Conditions
                                </Typography>
                                {renderVoucherPoints(termsAndConditions)}
                              </Box>
                            )}
                          </Stack>
                        </Grid>

                        {/* Right Column */}
                        <Grid item xs={12} md={6}>
                          <Stack spacing={3}>
                            {redemptionSteps && (
                              <Box>
                                <Typography
                                  variant="body2"
                                  fontWeight="600"
                                  color="#1E40AF"
                                  sx={{ mb: 1 }}
                                >
                                  Redemption Steps
                                </Typography>
                                {renderVoucherPoints(redemptionSteps)}
                              </Box>
                            )}
                            {redemptionType && (
                              <Box>
                                <Typography
                                  variant="body2"
                                  fontWeight="600"
                                  color="#1E40AF"
                                  sx={{ mb: 1 }}
                                >
                                  Redemption Type
                                </Typography>
                                <Typography fontWeight="500">
                                  {redemptionType}
                                </Typography>
                              </Box>
                            )}
                            {redemptionUrl && (
                              <Box>
                                <Typography
                                  variant="body2"
                                  fontWeight="600"
                                  color="#1E40AF"
                                  sx={{ mb: 1 }}
                                >
                                  Redemption URL
                                </Typography>
                                <Typography
                                  component="a"
                                  href={redemptionUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  sx={{
                                    color: "#1A56DB",
                                    textDecoration: "underline",
                                  }}
                                >
                                  {redemptionUrl}
                                </Typography>
                              </Box>
                            )}
                            {(showSingleStoreAddress ||
                              showMultipleStoreLocations) && (
                                <Box>
                                  <Typography
                                    variant="body2"
                                    fontWeight="600"
                                    color="#1E40AF"
                                    sx={{ mb: 1 }}
                                  >
                                    {showMultipleStoreLocations &&
                                      !showSingleStoreAddress
                                      ? "Applicable locations"
                                      : "Store address"}
                                  </Typography>

                                  {showSingleStoreAddress && (
                                    <Box
                                      sx={{
                                        bgcolor: "#F9FAFB",
                                        p: 2,
                                        borderRadius: "12px",
                                        border: "1px solid #E5E8EB",
                                      }}
                                    >
                                      <StoreLocationDetailGrid
                                        location={offlineAddress}
                                      />
                                    </Box>
                                  )}

                                  {showMultipleStoreLocations && (
                                    <Box
                                      sx={{ mt: showSingleStoreAddress ? 2 : 0 }}
                                    >
                                      {hasMultipleStoreLocations ? (
                                        <Stack spacing={1.5}>
                                          {normalizedMultipleLocations
                                            .slice(0, inlineLocationPreviewCount)
                                            .map((loc, idx) => (
                                              <Box
                                                key={`preview-loc-${idx}`}
                                                sx={{
                                                  p: 1.5,
                                                  border: "1px solid #E5E8EB",
                                                  borderRadius: 1,
                                                  bgcolor: "#FAFBFC",
                                                }}
                                              >
                                                <Typography
                                                  variant="body2"
                                                  fontWeight={600}
                                                  color="#111827"
                                                  sx={{ mb: 1 }}
                                                >
                                                  Location {idx + 1}
                                                </Typography>
                                                <StoreLocationDetailGrid
                                                  location={loc}
                                                  compact
                                                />
                                              </Box>
                                            ))}
                                          {normalizedMultipleLocations.length >
                                            inlineLocationPreviewCount && (
                                              <Button
                                                type="button"
                                                variant="outlined"
                                                size="small"
                                                onClick={() =>
                                                  setStoreLocationsDialogOpen(true)
                                                }
                                                sx={{
                                                  alignSelf: "flex-start",
                                                  textTransform: "none",
                                                  borderColor: "#2563EB",
                                                  color: "#2563EB",
                                                }}
                                              >
                                                View all{" "}
                                                {normalizedMultipleLocations.length}{" "}
                                                locations
                                              </Button>
                                            )}
                                        </Stack>
                                      ) : storeListUrl ? (
                                        <Typography
                                          component="a"
                                          href={storeListUrl}
                                          target="_blank"
                                          rel="noreferrer"
                                          sx={{
                                            color: "#1A56DB",
                                            textDecoration: "underline",
                                          }}
                                        >
                                          Download uploaded store list
                                        </Typography>
                                      ) : (
                                        <Typography
                                          variant="body1"
                                          color="text.secondary"
                                        >
                                          No store locations available.
                                        </Typography>
                                      )}
                                    </Box>
                                  )}
                                </Box>
                              )}
                          </Stack>
                        </Grid>
                        {/* Tags at Bottom */}
                        {voucherTags.length > 0 && (
                          <Grid item>
                            <Box>
                              <Typography
                                variant="body2"
                                fontWeight="600"
                                color="#1E40AF"
                                sx={{ mb: 1 }}
                              >
                                Tags
                              </Typography>
                              <Box
                                sx={{
                                  display: "flex",
                                  flexWrap: "wrap",
                                  gap: 1,
                                }}
                              >
                                {voucherTags.map((tag, index) => (
                                  <Chip
                                    key={index}
                                    label={String(tag)}
                                    size="small"
                                  />
                                ))}
                              </Box>
                            </Box>
                          </Grid>
                        )}
                        {voucherValidity && voucherValidityUnit && (
                          <Grid item>
                            <Box>
                              <Typography
                                variant="body2"
                                fontWeight="600"
                                color="#1E40AF"
                                sx={{ mb: 1 }}
                              >
                                Validity
                              </Typography>
                            </Box>
                            <Typography variant="body1" color="text.secondary">
                              {voucherValidity + " " + voucherValidityUnit}
                            </Typography>
                          </Grid>
                        )}
                      </Grid>
                    </Stack>
                  );
                }

                if (isMediaProduct) {
                  const mv = product?.mediaVariation || {};
                  const v0 =
                    selectedVariantData ||
                    (Array.isArray(product?.ProductsVariantions) &&
                      product.ProductsVariantions[0]) ||
                    {};
                  const pick = (a, b) => {
                    const isFilled = (x) =>
                      x != null && String(x).trim() !== "";
                    if (isFilled(a)) return a;
                    if (isFilled(b)) return b;
                    return null;
                  };
                  /** Prefer mediaVariation then variant (matches listing forms). */
                  const pickOrderQty = () =>
                    pick(
                      mv.minOrderQuantityunit,
                      v0.minOrderQuantityunit ??
                      v0.MinOrderQuantity ??
                      mv.MinOrderQuantity,
                    );
                  const pickMaxOrderQty = () =>
                    pick(
                      mv.maxOrderQuantityunit,
                      v0.maxOrderQuantityunit ?? v0.MaxOrderQuantity,
                    );
                  const orderQtySummary = formatMinMaxOrderQtySummary(
                    pickOrderQty(),
                    pickMaxOrderQty(),
                  );
                  const pickUnit = () => pick(mv.unit, v0.unit);
                  const minTs = pick(
                    mv.minTimeslotSeconds,
                    v0.minTimeslotSeconds,
                  );
                  const maxTs = pick(
                    mv.maxTimeslotSeconds,
                    v0.maxTimeslotSeconds,
                  );
                  const timeslotSummary =
                    minTs != null || maxTs != null
                      ? `${minTs != null && String(minTs).trim() !== "" ? String(minTs) : "—"} - ${maxTs != null && String(maxTs).trim() !== ""
                        ? String(maxTs)
                        : "—"
                      } seconds`
                      : null;
                  const minOrderTimeline = pick(
                    mv.minOrderQuantitytimeline,
                    v0.minOrderQuantitytimeline,
                  );
                  const maxOrderTimeline = pick(
                    mv.maxOrderQuantitytimeline,
                    v0.maxOrderQuantitytimeline,
                  );
                  const timelineUnit = pick(
                    mv.Timeline,
                    v0.Timeline,
                  );
                  const isDigitalAdsPreview =
                    String(product?.mediaJourney || "").toLowerCase() ===
                    "digital-ads";
                  const orderTimelineSummary = isDigitalAdsPreview
                    ? formatCampaignDurationPreview(product, mv, v0)
                    : minOrderTimeline != null || maxOrderTimeline != null
                      ? `${minOrderTimeline != null && String(minOrderTimeline).trim() !== "" ? String(minOrderTimeline) : "—"} - ${maxOrderTimeline != null && String(maxOrderTimeline).trim() !== "" ? String(maxOrderTimeline) : "—"}${timelineUnit ? ` / ${timelineUnit}` : ""}`
                      : null;
                  const loopSeconds =
                    product?.loopTimeSeconds != null &&
                      String(product.loopTimeSeconds).trim() !== ""
                      ? String(product.loopTimeSeconds).trim()
                      : product?.loopTimeMinutes != null &&
                        String(product.loopTimeMinutes).trim() !== ""
                        ? String(product.loopTimeMinutes).trim()
                        : null;
                  const geo = product?.GeographicalData || {};
                  const tags = product?.tags || [];
                  const prevProfile = getMediaListingProfile(product || {});
                  const hideOrderQty =
                    shouldHideMinMaxOrderQtyForMediaPreview(product);
                  const hideOrderTimeline =
                    shouldHideMinMaxOrderTimelineForMediaPreview(product) ||
                    prevProfile.hideMinMaxOrderQtyTimelineInPreview === true;
                  const dimLabel =
                    prevProfile.dimensionLabel === "AD Duration"
                      ? "AD Duration"
                      : "Dimension (creative)";
                  const hideInsertions =
                    prevProfile.hideAvailableInsertionsInTechPreview === true;
                  const techRows = [
                    ...(prevProfile.previewHideMediaNameFromTech
                      ? []
                      : [
                        [
                          "Media name",
                          product?.medianame || product?.ProductName,
                        ],
                      ]),
                    // ...(prevProfile.previewHideMediaMetaFromTech
                    //   ? []
                    //   : [
                    //       ['Media category', product?.mediaCategory],
                    //       ['Media journey', product?.mediaJourney],
                    //     ]
                    //   ),
                    [
                      "Offering this media at",
                      pick(mv.offerningbrandat, product?.offerningbrandat),
                    ],
                    ["Ad position", product?.adPosition],
                    ["Edition", pick(mv.edition, v0.edition)],
                    ["Language", pick(mv.language, v0.language)],
                    ["Type", pick(mv.Type, v0.Type)],
                    [
                      "Release details",
                      pick(mv.releasedetails, v0.releasedetails),
                    ],
                    ...(hideInsertions
                      ? []
                      : [
                        [
                          "Available insertions",
                          pick(
                            mv.availableInsertions,
                            v0.availableInsertions,
                          ),
                        ],
                      ]),
                    [dimLabel, pick(mv.dimensionSize, v0.dimensionSize)],
                    ["Ad type", pick(mv.adType, v0.adType)],
                    ["Placement / ad type", pick(mv.location, v0.location)],
                    ["Timeline", `Per ${pick(mv.Timeline, v0.Timeline)}`],
                    ...(hideOrderQty
                      ? []
                      : [["Min - Max Order Qty", orderQtySummary]]),
                    [
                      "Repetition",
                      pick(mv.repetition, v0.repetition ?? product?.repetition),
                    ],
                    ...(hideOrderTimeline
                      ? []
                      : [
                        [
                          isDigitalAdsPreview
                            ? "Campaign duration"
                            : "Min - Max order (timeline)",
                          orderTimelineSummary,
                        ],
                      ]),
                    ["Order unit", "Per " + pickUnit()],
                    ...(String(product?.estimatedFleets || "").trim()
                      ? [
                        [
                          "Estimated fleets",
                          String(product.estimatedFleets).trim(),
                        ],
                      ]
                      : []),
                    ["Min - Max timeslot (seconds)", timeslotSummary],
                    ...(prevProfile.loopTimeField && loopSeconds
                      ? [["Loop time (seconds)", loopSeconds]]
                      : []),
                    ["Other dimensions", product?.Dimensions],
                  ];
                  const hasGeo =
                    (geo.region && String(geo.region).trim()) ||
                    (geo.state && String(geo.state).trim()) ||
                    (geo.city && String(geo.city).trim()) ||
                    (geo.landmark && String(geo.landmark).trim());
                  const filledRows = techRows.filter(
                    ([, val]) => val != null && String(val).trim() !== "",
                  );
                  if (!filledRows.length && !hasGeo) {
                    return (
                      <Typography color="text.secondary">
                        No technical information available.
                      </Typography>
                    );
                  }
                  return (
                    <Stack spacing={3}>
                      {filledRows.length > 0 && (
                        <Grid container spacing={2}>
                          {filledRows.map(([label, val]) => (
                            <Grid item xs={12} sm={6} md={4} key={label}>
                              <Typography
                                variant="caption"
                                color="text.secondary"
                                display="block"
                              >
                                {label}
                              </Typography>
                              <Typography variant="body2" fontWeight={500}>
                                {String(val)}
                              </Typography>
                            </Grid>
                          ))}
                        </Grid>
                      )}
                      {hasGeo && (
                        <Box>
                          <Typography
                            variant="body2"
                            fontWeight="600"
                            color="#1E40AF"
                            sx={{ mb: 1 }}
                          >
                            Geographic coverage
                          </Typography>
                          <Grid container spacing={2}>
                            {geo.region && String(geo.region).trim() && (
                              <Grid item xs={6} md={4}>
                                <Typography
                                  variant="caption"
                                  color="text.secondary"
                                >
                                  Region
                                </Typography>
                                <Typography
                                  variant="body2"
                                  display="block"
                                  fontWeight={500}
                                >
                                  {geo.region}
                                </Typography>
                              </Grid>
                            )}
                            {geo.state && String(geo.state).trim() && (
                              <Grid item xs={6} md={4}>
                                <Typography
                                  variant="caption"
                                  color="text.secondary"
                                >
                                  State
                                </Typography>
                                <Typography
                                  variant="body2"
                                  display="block"
                                  fontWeight={500}
                                >
                                  {geo.state}
                                </Typography>
                              </Grid>
                            )}
                            {geo.city && String(geo.city).trim() && (
                              <Grid item xs={6} md={4}>
                                <Typography
                                  variant="caption"
                                  color="text.secondary"
                                >
                                  City
                                </Typography>
                                <Typography
                                  variant="body2"
                                  display="block"
                                  fontWeight={500}
                                >
                                  {geo.city}
                                </Typography>
                              </Grid>
                            )}
                            {geo.landmark && String(geo.landmark).trim() && (
                              <Grid item xs={12} sm={6} md={4}>
                                <Typography
                                  variant="caption"
                                  color="text.secondary"
                                >
                                  Landmark
                                </Typography>
                                <Typography
                                  variant="body2"
                                  display="block"
                                  fontWeight={500}
                                >
                                  {geo.landmark}
                                </Typography>
                              </Grid>
                            )}
                          </Grid>
                        </Box>
                      )}
                      {tags.length > 0 && (
                        <Box>
                          <Typography
                            variant="body2"
                            fontWeight="600"
                            color="#1E40AF"
                            sx={{ mb: 1 }}
                          >
                            Tags
                          </Typography>
                          <Box
                            sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}
                          >
                            {tags.map((tag, index) => (
                              <Chip
                                key={index}
                                label={String(tag)}
                                size="small"
                              />
                            ))}
                          </Box>
                        </Box>
                      )}
                      {product?.OtherInformationBuyerMustKnowOrRemarks && (
                        <Box>
                          <Typography
                            variant="body2"
                            fontWeight="600"
                            color="#1E40AF"
                            sx={{ mb: 1 }}
                          >
                            Other Information Buyer Must Know/ Remarks
                          </Typography>
                          <Typography variant="body1" color="text.secondary">
                            {product?.OtherInformationBuyerMustKnowOrRemarks.map(
                              (remark, index) => (
                                <Typography key={index}>
                                  {index + 1}. {remark}
                                </Typography>
                              ),
                            )}
                          </Typography>
                        </Box>
                      )}
                    </Stack>
                  );
                }

                const ti = product?.ProductTechInfo;
                const t2 = product;
                const hasAny =
                  ti?.WeightBeforePackingPerUnit ||
                  ti?.WeightAfterPackingPerUnit ||
                  ti?.Height ||
                  ti?.Width ||
                  ti?.Length ||
                  ti?.Warranty ||
                  ti?.GuaranteePeriod ||
                  ti?.PackagingDetails ||
                  ti?.LegalCompliance ||
                  ti?.PackagingType ||
                  ti?.UsageInstructions ||
                  ti?.CareInstructions ||
                  ti?.SafetyWarnings ||
                  ti?.Certifications;
                const reDetails = product?.RealEstateDetails;
                const isRealEstateListing =
                  product?.ProductType === "Real Estate" &&
                  reDetails &&
                  typeof reDetails === "object";
                if (!hasAny && !isRealEstateListing) {
                  return (
                    <Typography color="text.secondary">
                      No technical information available.
                    </Typography>
                  );
                }
                if (isRealEstateListing && !hasAny) {
                  return (
                    <RealEstateSummary
                      details={reDetails}
                      subcategoryName={product?.ProductSubCategoryName}
                      location={product?.LocationDetails}
                    />
                  );
                }
                return (
                  <Stack spacing={3}>
                    {isRealEstateListing ? (
                      <RealEstateSummary
                        details={reDetails}
                        subcategoryName={product?.ProductSubCategoryName}
                        location={product?.LocationDetails}
                      />
                    ) : null}
                    <Grid container spacing={2}>
                      {ti?.Warranty && (
                        <Grid item xs={12} sm={6}>
                          <Typography
                            variant="body2"
                            fontWeight="600"
                            color="#1E40AF"
                            sx={{ mb: 1 }}
                          >
                            Warranty
                          </Typography>
                          <Typography fontWeight="500">
                            {ti.Warranty}
                          </Typography>
                        </Grid>
                      )}
                      {ti?.Guarantee && (
                        <Grid item xs={12} sm={6}>
                          <Typography
                            variant="body2"
                            fontWeight="600"
                            color="#1E40AF"
                            sx={{ mb: 1 }}
                          >
                            Guarantee Period
                          </Typography>
                          <Typography fontWeight="500">
                            {ti.Guarantee}
                          </Typography>
                        </Grid>
                      )}
                    </Grid>
                    {product?.redemptionType && (
                      <Box>
                        <Typography
                          variant="body2"
                          fontWeight="600"
                          color="#1E40AF"
                          sx={{ mb: 1 }}
                        >
                          Redemption Type
                        </Typography>
                        <Typography fontWeight="500">
                          {product?.redemptionType}
                        </Typography>
                      </Box>
                    )}
                    {(ti?.Height || ti?.Width || ti?.Length) && (
                      <Box>
                        <Typography
                          variant="body2"
                          fontWeight="600"
                          color="#1E40AF"
                          sx={{ mb: 1 }}
                        >
                          Dimensions
                        </Typography>
                        <Grid container spacing={2}>
                          {ti?.Height && (
                            <Grid item xs={4}>
                              <Typography
                                variant="body2"
                                color="text.secondary"
                              >
                                Height
                              </Typography>
                              <Typography fontWeight="500">
                                {ti.Height}
                              </Typography>
                            </Grid>
                          )}
                          {ti?.Width && (
                            <Grid item xs={4}>
                              <Typography
                                variant="body2"
                                color="text.secondary"
                              >
                                Width
                              </Typography>
                              <Typography fontWeight="500">
                                {ti.Width}
                              </Typography>
                            </Grid>
                          )}
                          {ti?.Length && (
                            <Grid item xs={4}>
                              <Typography
                                variant="body2"
                                color="text.secondary"
                              >
                                Length
                              </Typography>
                              <Typography fontWeight="500">
                                {ti?.Length}
                              </Typography>
                            </Grid>
                          )}
                        </Grid>
                      </Box>
                    )}
                    {(ti?.WeightBeforePackingPerUnit ||
                      ti?.WeightAfterPackingPerUnit) && (
                        <Box>
                          <Typography
                            variant="body2"
                            fontWeight="600"
                            color="#1E40AF"
                            sx={{ mb: 1 }}
                          >
                            Product weight
                          </Typography>
                          <Stack
                            direction="row"
                            spacing={2}
                            alignItems="flex-start"
                          >
                            <Stack spacing={1.5} sx={{ flex: 1, minWidth: 0 }}>
                              {ti?.WeightBeforePackingPerUnit && (
                                <Box>
                                  <Typography
                                    variant="body2"
                                    color="text.secondary"
                                  >
                                    Before packaging
                                  </Typography>
                                  <Typography fontWeight="500">
                                    {ti.WeightBeforePackingPerUnit}{" "}
                                    {product.WeightBeforePackingPerUnitMeasurUnit ||
                                      product.UnitOfWeight ||
                                      "Kg"}
                                  </Typography>
                                </Box>
                              )}
                              {ti?.WeightAfterPackingPerUnit && (
                                <Box>
                                  <Typography
                                    variant="body2"
                                    color="text.secondary"
                                  >
                                    After packaging
                                  </Typography>
                                  <Typography fontWeight="500">
                                    {ti.WeightAfterPackingPerUnit}{" "}
                                    {product.WeightAfterPackingPerUnitMeasurUnit ||
                                      product.UnitOfWeight ||
                                      "Kg"}
                                  </Typography>
                                </Box>
                              )}
                            </Stack>
                          </Stack>
                        </Box>
                      )}
                    {ti?.InstructionsToUseProduct && (
                      <Box>
                        <Typography
                          variant="body2"
                          fontWeight="600"
                          color="#1E40AF"
                          sx={{ mb: 1 }}
                        >
                          Instructions to Use Product
                        </Typography>
                        <Typography variant="body1" color="text.secondary">
                          {ti.InstructionsToUseProduct}
                        </Typography>
                      </Box>
                    )}
                    {ti?.PackagingAndDeliveryInstructionsIfAny && (
                      <Box>
                        <Typography
                          variant="body2"
                          fontWeight="600"
                          color="#1E40AF"
                          sx={{ mb: 1 }}
                        >
                          Packaging and Delivery Instructions
                        </Typography>
                        <Typography variant="body1" color="text.secondary">
                          {ti.PackagingAndDeliveryInstructionsIfAny}
                        </Typography>
                      </Box>
                    )}
                    {Array.isArray(ti?.Tags) && ti.Tags.length > 0 && (
                      <Box>
                        <Typography
                          variant="body2"
                          fontWeight="600"
                          color="#1E40AF"
                          sx={{ mb: 1 }}
                        >
                          Tags
                        </Typography>

                        <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
                          {ti.Tags.map((tag) => (
                            <Box
                              key={tag}
                              sx={{
                                px: 1.5,
                                py: 0.5,
                                borderRadius: "999px",
                                backgroundColor: "#FCE7F3",
                                color: "#C64091",
                                fontSize: "0.8rem",
                                fontWeight: 500,
                              }}
                            >
                              {tag}
                            </Box>
                          ))}
                        </Box>
                      </Box>
                    )}
                  </Stack>
                );
              })()}
            </TabPanel>

            <TabPanel value={tabValue} index={2}>
              <Box>
                <Typography
                  variant="body2"
                  fontWeight="600"
                  color="#156DB6"
                  sx={{ mb: 2 }}
                >
                  Key Features
                </Typography>
                {(() => {
                  const amenityNames = Array.isArray(
                    product?.RealEstateDetails?.amenities,
                  )
                    ? product.RealEstateDetails.amenities.filter(Boolean)
                    : [];
                  const isRealEstatePreview =
                    product?.ProductType === "Real Estate";
                  const featureItems = isRealEstatePreview
                    ? amenityNames.map((name) => ({
                        name,
                        description: name,
                      }))
                    : Array.isArray(product?.ProductFeatures)
                      ? product.ProductFeatures.map((f) => ({
                          name: f?.FeatureName || f?.name,
                          description:
                            f?.FeatureDesc ||
                            f?.FeatureDescription ||
                            f?.description ||
                            "",
                        }))
                      : [];
                  if (featureItems.length === 0) {
                    return (
                      <Typography color="text.secondary">
                        No key features available.
                      </Typography>
                    );
                  }
                  return (
                    <Grid container spacing={3}>
                      {featureItems.map((feature, i) => (
                        <Grid item xs={6} sm={6} lg={4} key={`${feature.name}-${i}`}>
                          <FeatureItem
                            name={feature.name}
                            description={feature.description}
                          />
                        </Grid>
                      ))}
                    </Grid>
                  );
                })()}
              </Box>
            </TabPanel>
          </Box>
        </Paper>

        {(canShowUpload || canShowComplete) && (
          <Box
            sx={{ mt: 4, display: "flex", justifyContent: "center", gap: 2 }}
          >
            {canShowUpload && (
              <Button
                variant="contained"
                onClick={handleUpload}
                disabled={uploading}
                sx={{
                  bgcolor: primaryColor,
                  px: 4,
                  minWidth: 140,
                  minHeight: 40,
                  "&:hover": { bgcolor: primaryDark },
                }}
              >
                {uploading ? "Uploading..." : uploadCtaLabel}
              </Button>
            )}
            {canShowComplete && (
              <Button
                variant="contained"
                onClick={() => navigate("/sellerhub")}
                data-testid="admin-listing-complete-btn"
                sx={{
                  bgcolor: primaryColor,
                  px: 4,
                  minWidth: 140,
                  minHeight: 40,
                  "&:hover": { bgcolor: primaryDark },
                }}
              >
                Complete
              </Button>
            )}
          </Box>
        )}

        <Dialog
          open={storeLocationsDialogOpen}
          onClose={() => setStoreLocationsDialogOpen(false)}
          fullWidth
          maxWidth="md"
        >
          <DialogTitle>
            {multipleStoreLocations.length > 1
              ? `Store locations (${multipleStoreLocations.length})`
              : "Store location"}
          </DialogTitle>
          <DialogContent dividers>
            {multipleStoreLocations.length === 0 ? (
              <Typography color="text.secondary">
                No store locations available.
              </Typography>
            ) : (
              <Stack spacing={1.5}>
                {normalizeManualStoreLocations(multipleStoreLocations)
                  .filter(hasStoreLocationContent)
                  .map((loc, idx) => (
                    <Box
                      key={`${loc.address || loc.pincode || "location"}-${idx}`}
                      sx={{
                        p: 2,
                        border: "1px solid #E5E8EB",
                        borderRadius: 1,
                        bgcolor: "#FAFBFC",
                      }}
                    >
                      <Typography
                        variant="body2"
                        fontWeight={600}
                        color="#111827"
                        sx={{ mb: 1 }}
                      >
                        Location {idx + 1}
                      </Typography>
                      <StoreLocationDetailGrid location={loc} compact />
                    </Box>
                  ))}
              </Stack>
            )}
            <Box sx={{ mt: 2, display: "flex", justifyContent: "flex-end" }}>
              <Button
                type="button"
                variant="outlined"
                onClick={() => setStoreLocationsDialogOpen(false)}
              >
                Close
              </Button>
            </Box>
          </DialogContent>
        </Dialog>
      </Box>
    </Box>
  );
}
