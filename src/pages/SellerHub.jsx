import React, { useCallback, useEffect, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Plus, Package, Search, X } from 'lucide-react';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../components/ui/select';
import { ProductCard } from '../components/products/ProductCard';
import { TabCard, getTabLabel } from '../components/products/TabCard';
import { DeleteDialog } from '../components/products/DeleteDialog';
import AdminListingChangeDialog from '../components/products/AdminListingChangeDialog';
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from '../components/ui/pagination';
import { toast } from 'sonner';
import {
  fetchLiveProducts,
  fetchDraftProducts,
  fetchAllProducts,
  fetchRejectedProducts,
  fetchDelistProducts,
  fetchPendingProducts,
  fetchPendingAdminListingChanges,
  acceptAdminListingChange,
  rejectAdminListingChange,
  deleteProduct,
  deleteDraftProduct,
  relistProduct,
  delistProduct,
  setActiveTab,
  triggerRefresh,
} from '../redux/slices/productSlice';
import { useAuthUser } from '../hooks/useAuthUser';
import useListingEntryContext from '../hooks/useListingEntryContext';
import BulkUploadJobsBanner from '../components/BulkUploadJobsBanner';
import { getAllowedCategories, getAllowedVouchers } from '../config/categories';
import { PRODUCT_TYPE_BY_CATEGORY } from '../config/categoryFormConfig';
import { isMediaListing, isVoucherListing, passesSellerHubDraftTabListing, getProductSubCategoryName, getVoucherVertical } from '../utils/listingProductFields';
import { getSellerHubCategoryFromSubcategory } from '../utils/sellerHubCategory';
import { productApi } from '../utils/api';
import { cn } from '../lib/utils';

const HUB_PAGE_SIZE = 20;
const HUB_CATALOG_MAX = 5000;

/** Per tab: the thunk, its place in the store, and the plain request. */
const TAB_SOURCES = {
  Live: { fetch: fetchLiveProducts, key: 'liveProducts', request: productApi.getLiveProducts },
  'In Draft': { fetch: fetchDraftProducts, key: 'draftProducts', request: productApi.getDraftProducts },
  'Admin Review': { fetch: fetchPendingProducts, key: 'pendingProducts', request: productApi.getPendingProducts },
  Delist: { fetch: fetchDelistProducts, key: 'delistProducts', request: productApi.getDelistProducts },
  Rejected: { fetch: fetchRejectedProducts, key: 'rejectedProducts', request: productApi.getRejectedProducts },
  All: { fetch: fetchAllProducts, key: 'allProducts', request: productApi.getAllProducts },
};

const TABS = ['Live', 'In Draft', 'Admin Review', 'Delist', 'Rejected', 'All'];
const CATEGORY_FILTER_OPTIONS = Array.from(
  new Set(Object.values(PRODUCT_TYPE_BY_CATEGORY))
).sort((a, b) => a.localeCompare(b));
const LISTING_TYPE_FILTER_OPTIONS = ['Product', 'Voucher', 'Media'];
const normalizeCategory = (value = '') =>
  String(value).toLowerCase().replace(/[^a-z0-9&]+/g, ' ').trim();

const CATEGORY_FILTER_ALIASES = {
  'QSR': ['qsr', 'restaurant', 'restaurant / qsr'],
  'Office Supply': ['office supply', 'officesupply'],
  'Entertainment & Events': ['entertainment & events', 'entertainment and events', 'ee'],
  'Airline Tickets': ['airline tickets', 'airlines tickets', 'airline'],
  'Hotel': ['hotel', 'hotels'],
};
const LISTING_TYPE_API_VALUES = new Set(['Product', 'Voucher']);

/** Backend `Type` query only supports ListingType Product/Voucher — not category names. */
const resolveApiListingTypeParam = (selectedListingType) =>
  LISTING_TYPE_API_VALUES.has(selectedListingType) ? selectedListingType : '';

const productMatchesCategoryFilter = (product, selectedType) => {
  if (!selectedType) return true;
  const subcategoryCategory = normalizeCategory(
    getSellerHubCategoryFromSubcategory(getProductSubCategoryName(product))
  );
  if (selectedType === 'Media') {
    return isMediaListing(product) || subcategoryCategory === 'media';
  }
  if (isMediaListing(product) || subcategoryCategory === 'media') return false;

  const aliasPool = new Set([
    normalizeCategory(selectedType),
    ...(CATEGORY_FILTER_ALIASES[selectedType] || []).map((a) => normalizeCategory(a)),
  ]);

  const category =
    subcategoryCategory || normalizeCategory(getVoucherVertical(product));
  return Boolean(category) && aliasPool.has(category);
};

/** Shared page width, so every section starts and ends on the same line. */
const WRAP = 'mx-auto w-full max-w-[1360px] px-4 sm:px-6 lg:px-8';

const GridSkeleton = () => (
  <div className="product-grid" aria-busy="true" aria-label="Loading listings">
    {Array.from({ length: 6 }, (_, i) => (
      <div key={i} className="h-[300px] animate-pulse rounded-xl border border-[#E2E8F0]">
        <div className="h-[150px] rounded-t-xl bg-[#EEF4FB]" />
        <div className="m-4 h-4 w-3/4 rounded bg-[#EEF4FB]" />
        <div className="m-4 h-4 w-1/2 rounded bg-[#EEF4FB]" />
      </div>
    ))}
  </div>
);

function filterSellerHubProducts(
  source,
  { activeTab, selectedType, selectedListingType }
) {
  let list =
    activeTab !== 'In Draft'
      ? source || []
      : (source || []).filter(passesSellerHubDraftTabListing);

  if (selectedType) {
    list = list.filter((product) => productMatchesCategoryFilter(product, selectedType));
  }

  if (selectedListingType) {
    list = list.filter((product) => {
      const isMedia = isMediaListing(product);
      const isVoucher = isVoucherListing(product);

      switch (selectedListingType) {
        case 'Product':
          return !isVoucher && !isMedia;
        case 'Voucher':
          return isVoucher;
        case 'Media':
          return isMedia;
        default:
          return true;
      }
    });
  }

  return list;
}

function getVisiblePages(currentPage, totalPages, maxVisible = 7) {
  if (!totalPages || totalPages < 1) return [];
  if (totalPages <= maxVisible) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }

  const half = Math.floor(maxVisible / 2);
  let start = Math.max(1, currentPage - half);
  let end = Math.min(totalPages, start + maxVisible - 1);

  if (end - start + 1 < maxVisible) {
    start = Math.max(1, end - maxVisible + 1);
  }

  return Array.from({ length: end - start + 1 }, (_, index) => start + index);
}

export default function SellerHub() {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  useListingEntryContext();
  const {
    companyType: companyTypeName,
    isAdmin,
    loading: authLoading,
    isAuthenticated,
  } = useAuthUser();

  const [currentPage, setCurrentPage] = useState(1);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [productToDelete, setProductToDelete] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [pendingChangeDialogOpen, setPendingChangeDialogOpen] = useState(false);
  const [selectedPendingChange, setSelectedPendingChange] = useState(null);
  const [isSubmittingPendingChange, setIsSubmittingPendingChange] = useState(false);
  const [selectedType, setSelectedType] = useState('');
  const [selectedListingType, setSelectedListingType] = useState('');
  const [hubSearch, setHubSearch] = useState('');
  const [debouncedHubSearch, setDebouncedHubSearch] = useState('');
  const [hubCatalog, setHubCatalog] = useState([]);
  const [hubCatalogLoading, setHubCatalogLoading] = useState(false);

  // Redux state
  const productsState = useSelector((state) => state.products);
  const { pendingAdminListingChanges, activeTab, refreshTrigger } = productsState;

  const companyType = companyTypeName || 'Others';
  const isMedia = companyType === 'Media';
  // Treat either a true admin flag or an explicit admin source as admin view
  const showAdminView = isAdmin;
  const allowedCategories = getAllowedCategories(companyType, showAdminView);
  const allowedVouchers = getAllowedVouchers(companyType, showAdminView);
  const hasProductAccess = allowedCategories.length > 0;
  const hasVoucherAccess = allowedVouchers.length > 0;
  // Match bxi-dashboard: EE uses eephysical (Entertainment vs Events); Media uses media-physical; others use physical
  const addListingPath = isMedia
    ? '/media-physical'
    : companyType === 'Entertainment & Events' && hasVoucherAccess
      ? '/eephysical'
      : (hasProductAccess || hasVoucherAccess) ? '/physical' : '/sellerhub';
  const addListingLabel = hasProductAccess
    ? (isMedia ? 'Add Media' : 'Add Product')
    : 'Add Voucher';
  const listingTypeLabel = isMedia ? 'media listings' : (hasVoucherAccess && !hasProductAccess ? 'voucher listings' : 'product listings');

  const apiListingTypeParam = useMemo(
    () => resolveApiListingTypeParam(selectedListingType),
    [selectedListingType]
  );
  const isHubFilterActive = Boolean(selectedType || selectedListingType);
  const search = debouncedHubSearch.trim();
  const isReady = !authLoading && isAuthenticated;
  // The server cannot filter by category, so only that filter needs every listing.
  const needsHubCatalog = isHubFilterActive;

  // Numbers on the tabs. The open tab gets its own from the listings request.
  useEffect(() => {
    if (!isReady) return;
    TABS.forEach((tab) => {
      if (tab === activeTab && !search && !needsHubCatalog) return;
      dispatch(TAB_SOURCES[tab].fetch({ type: apiListingTypeParam, countOnly: true }));
    });
    // Switching tabs or searching does not change the numbers.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dispatch, refreshTrigger, isReady, apiListingTypeParam]);

  useEffect(() => {
    if (!isReady) return;
    dispatch(fetchPendingAdminListingChanges());
  }, [dispatch, refreshTrigger, isReady]);

  useEffect(() => {
    if (hubSearch === debouncedHubSearch) return undefined;
    const timer = setTimeout(() => {
      setDebouncedHubSearch(hubSearch);
      setCurrentPage(1);
    }, 400);
    return () => clearTimeout(timer);
  }, [hubSearch, debouncedHubSearch]);

  const loadCurrentTab = useCallback(() => {
    dispatch(
      TAB_SOURCES[activeTab].fetch({ page: currentPage, type: apiListingTypeParam, search })
    );
  }, [dispatch, activeTab, currentPage, apiListingTypeParam, search]);

  // Listings of the open tab (skipped while a filter works on the full list)
  useEffect(() => {
    if (!isReady || needsHubCatalog) return;
    loadCurrentTab();
  }, [isReady, needsHubCatalog, loadCurrentTab, refreshTrigger]);

  const currentTabData = productsState[TAB_SOURCES[activeTab].key];
  const { data: products, totalPages, loading, error: loadError } = currentTabData;

  // Deleting the last listing of the last page leaves that page empty.
  useEffect(() => {
    if (!needsHubCatalog && !loading && totalPages > 0 && currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [needsHubCatalog, loading, totalPages, currentPage]);

  const tabProducts = useMemo(() => {
    if (activeTab !== 'In Draft') return products || [];
    return (products || []).filter(passesSellerHubDraftTabListing);
  }, [activeTab, products]);

  const hubFilterOptions = useMemo(
    () => ({ activeTab, selectedType, selectedListingType }),
    [activeTab, selectedType, selectedListingType]
  );

  const tabCounts = Object.fromEntries(
    TABS.map((tab) => [tab, productsState[TAB_SOURCES[tab].key].totalProducts])
  );
  const catalogLimit = Math.min(
    Math.max(tabCounts[activeTab], HUB_PAGE_SIZE),
    HUB_CATALOG_MAX
  );

  useEffect(() => {
    if (!isReady) return undefined;

    if (!needsHubCatalog) {
      setHubCatalog([]);
      setHubCatalogLoading(false);
      return undefined;
    }

    let cancelled = false;

    void (async () => {
      setHubCatalogLoading(true);
      try {
        const response = await TAB_SOURCES[activeTab].request({
          type: apiListingTypeParam,
          limit: catalogLimit,
          search,
        });
        if (cancelled) return;
        const items = response.data?.products || response.data?.product || [];
        setHubCatalog(Array.isArray(items) ? items : []);
        setCurrentPage(1);
      } catch {
        if (!cancelled) {
          setHubCatalog([]);
        }
      } finally {
        if (!cancelled) {
          setHubCatalogLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [
    needsHubCatalog,
    search,
    activeTab,
    apiListingTypeParam,
    isReady,
    refreshTrigger,
    catalogLimit,
  ]);

  const matchedProducts = useMemo(
    () => filterSellerHubProducts(needsHubCatalog ? hubCatalog : tabProducts, hubFilterOptions),
    [needsHubCatalog, hubCatalog, tabProducts, hubFilterOptions]
  );
  const matchTotal = needsHubCatalog ? matchedProducts.length : currentTabData.matchCount;

  const displayProducts = useMemo(() => {
    if (!needsHubCatalog) {
      return matchedProducts;
    }
    const start = (currentPage - 1) * HUB_PAGE_SIZE;
    return matchedProducts.slice(start, start + HUB_PAGE_SIZE);
  }, [needsHubCatalog, matchedProducts, currentPage]);

  const activeTotalPages = needsHubCatalog
    ? Math.max(1, Math.ceil(matchedProducts.length / HUB_PAGE_SIZE))
    : totalPages;

  const activeLoading = needsHubCatalog ? hubCatalogLoading : loading;

  const pendingAdminChangeByProductId = useMemo(() => {
    const requestMap = {};
    (pendingAdminListingChanges?.data || []).forEach((request) => {
      const productId = String(request?.productId || request?.productId?._id || '');
      if (productId) {
        requestMap[productId] = request;
      }
    });
    return requestMap;
  }, [pendingAdminListingChanges?.data]);

  // Handle tab change
  const handleTabChange = (tab) => {
    dispatch(setActiveTab(tab));
    setCurrentPage(1);
    setHubSearch('');
    setDebouncedHubSearch('');
  };

  // Handle page change
  const handlePageChange = (page) => {
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Handle delete
  const handleDeleteClick = (product) => {
    setProductToDelete(product);
    setDeleteDialogOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!productToDelete?._id) return;

    const isDraft = activeTab === 'In Draft';
    setIsDeleting(true);
    try {
      if (isDraft) {
        await dispatch(deleteDraftProduct(productToDelete._id)).unwrap();
      } else {
        await dispatch(deleteProduct(productToDelete._id)).unwrap();
      }
      toast.success('Product deleted successfully');
      setDeleteDialogOpen(false);
      setProductToDelete(null);
      dispatch(triggerRefresh());
    } catch (error) {
      toast.error(error || 'Failed to delete product');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleRelist = async (product) => {
    if (!product?._id) return;
    if (
      !window.confirm('Relist this listing? Buyers will see it in the marketplace again.')
    ) {
      return;
    }
    try {
      await dispatch(relistProduct({
        productId: product._id,
        ProductUploadStatus: 'Approved',
      })).unwrap();
      toast.success('Product relisted successfully');
      dispatch(triggerRefresh());
    } catch (error) {
      toast.error(error || 'Failed to relist product');
    }
  };

  const handleDelist = async (product) => {
    if (!product?._id) return;
    if (!window.confirm('Delist this listing? Buyers will no longer see it in the marketplace.')) {
      return;
    }
    try {
      await dispatch(delistProduct({
        productId: product._id,
        ProductUploadStatus: 'Delist',
      })).unwrap();
      toast.success('Product delisted successfully');
      dispatch(triggerRefresh());
    } catch (error) {
      toast.error(error || 'Failed to delist product');
    }
  };

  const handleReviewPendingChange = (product, request) => {
    if (!request?._id) return;
    setSelectedPendingChange({
      ...request,
      product,
    });
    setPendingChangeDialogOpen(true);
  };

  const handlePendingChangeDialogOpenChange = (open) => {
    if (isSubmittingPendingChange) return;
    setPendingChangeDialogOpen(open);
    if (!open) {
      setSelectedPendingChange(null);
    }
  };

  const handleAcceptPendingChange = async () => {
    if (!selectedPendingChange?._id) return;
    setIsSubmittingPendingChange(true);
    try {
      await dispatch(acceptAdminListingChange(selectedPendingChange._id)).unwrap();
      toast.success('Admin changes accepted successfully');
      setPendingChangeDialogOpen(false);
      setSelectedPendingChange(null);
      dispatch(triggerRefresh());
    } catch (error) {
      toast.error(error || 'Failed to accept admin changes');
    } finally {
      setIsSubmittingPendingChange(false);
    }
  };

  const handleRejectPendingChange = async () => {
    if (!selectedPendingChange?._id) return;
    setIsSubmittingPendingChange(true);
    try {
      await dispatch(rejectAdminListingChange(selectedPendingChange._id)).unwrap();
      toast.success('Admin changes rejected successfully');
      setPendingChangeDialogOpen(false);
      setSelectedPendingChange(null);
      dispatch(triggerRefresh());
    } catch (error) {
      toast.error(error || 'Failed to reject admin changes');
    } finally {
      setIsSubmittingPendingChange(false);
    }
  };

  // Calculate total products for hero
  const totalProductsCount = tabCounts['All'] || 0;
  const draftCount = tabCounts['In Draft'] || 0;
  const sectionTitle = getTabLabel(activeTab, isMedia);
  const openAddListing = () =>
    navigate(showAdminView ? '/allcategoriesadmin' : addListingPath);

  return (
    <div className="min-h-screen bg-white pb-10" data-testid="seller-hub-page">
      {/* Hero Section */}
      <div className="seller-hero">
        <div className={cn(WRAP, 'relative flex flex-wrap items-center justify-between gap-x-6 gap-y-4')}>
          <div>
            <h1 className="font-[Inter] text-[26px] font-bold leading-tight tracking-[-0.02em] text-white sm:text-[32px]">
              {showAdminView ? 'Ready Stock Listings' : 'Sell with BXI'}
            </h1>
            <p className="mt-1.5 text-[15px] text-white sm:text-base">
              Manage your {totalProductsCount} {listingTypeLabel}{showAdminView ? ' (Admin view)' : ''}
            </p>
          </div>
          <Button
            onClick={openAddListing}
            className="h-11 rounded-lg bg-white px-5 font-semibold text-[#C64091] shadow-none hover:bg-[#FEF7FC]"
            data-testid="add-product-btn"
          >
            <Plus className="mr-1 h-5 w-5" />
            {addListingLabel}
          </Button>
        </div>
      </div>

      <div className={cn(WRAP, 'space-y-6 pt-6')}>
        {/* Status cards */}
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          {TABS.map((tab) => (
            <TabCard
              key={tab}
              tab={tab}
              count={tabCounts[tab]}
              isActive={activeTab === tab}
              onClick={() => handleTabChange(tab)}
              isMedia={isMedia}
            />
          ))}
        </div>

        {/* Bulk upload recovery: resume/download in-flight or finished jobs without re-uploading */}
        <BulkUploadJobsBanner />
      </div>

      {/* Heading, filters and search */}
      <div className={cn(WRAP, 'flex flex-col gap-3 pb-5 pt-8 md:flex-row md:flex-wrap md:items-center md:justify-between')}>
        <h2 className="font-[Inter] text-xl font-bold tracking-[-0.01em] text-[#0F172A]" data-testid="section-title">
          {sectionTitle}
        </h2>

        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap md:items-center">
        {showAdminView && (
          <>
            <div className="w-full sm:w-[190px]">
              <Select
                value={selectedType || undefined}
                onValueChange={(value) => {
                  // Radix Select doesn't allow empty-string SelectItem values.
                  // Map our "All Categories" sentinel back to empty string state.
                  setSelectedType(value === '__all__' ? '' : value);
                  setSelectedListingType('');
                  setCurrentPage(1);
                }}
              >
                <SelectTrigger
                  data-testid="sellerhub-category-filter"
                  aria-label="Category filter"
                  className="h-11 rounded-lg border-[#E2E8F0] bg-white"
                >
                  <SelectValue placeholder="All Categories" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__all__">All Categories</SelectItem>
                  {CATEGORY_FILTER_OPTIONS.map((type) => (
                    <SelectItem key={type} value={type}>
                      {type}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="w-full sm:w-[210px]">
              <Select
                value={selectedListingType || undefined}
                onValueChange={(value) => {
                  // Allow clearing back to "All Types"
                  setSelectedListingType(value === '__all_types__' ? '' : value);
                  setCurrentPage(1);
                }}
              >
                <SelectTrigger
                  data-testid="sellerhub-listing-type-filter"
                  aria-label="Listing type filter"
                  disabled={!selectedType}
                  className="h-11 rounded-lg border-[#E2E8F0] bg-white"
                >
                  <SelectValue
                    placeholder={selectedType ? 'All Types' : 'Select Category First'}
                  />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__all_types__">All Types</SelectItem>
                  {LISTING_TYPE_FILTER_OPTIONS.map((type) => (
                    <SelectItem key={type} value={type}>
                      {type}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </>
        )}
          <div className="relative w-full sm:w-[320px]">
          <Search
            className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#334155] pointer-events-none"
            aria-hidden
          />
          <Input
            value={hubSearch}
            onChange={(e) => setHubSearch(e.target.value)}
            placeholder="Search by name, category, ID…"
            className="h-11 rounded-lg border-[#E2E8F0] bg-white pl-9 pr-9 shadow-none"
            data-testid="sellerhub-search"
            aria-label="Search listings in this tab"
          />
          {hubSearch ? (
            <button
              type="button"
              onClick={() => setHubSearch('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted/60"
              aria-label="Clear search"
              data-testid="sellerhub-search-clear"
            >
              <X className="h-4 w-4" />
            </button>
          ) : null}
        </div>
        </div>
        {hubSearch.trim() || isHubFilterActive ? (
          <p className="w-full text-[13px] text-[#334155]" role="status">
            {activeLoading
              ? 'Loading listings for search and filters…'
              : `Showing ${matchTotal} match${matchTotal === 1 ? '' : 'es'} in this tab${isHubFilterActive && !hubSearch.trim() ? ' for the selected filters' : ''}.`}
          </p>
        ) : null}
      </div>

      <div className={WRAP}>
      {/* Product Grid */}
      {activeLoading || authLoading ? (
        <GridSkeleton />
      ) : displayProducts && displayProducts.length > 0 ? (
        <>
          <div className="product-grid" data-testid="product-grid">
            {displayProducts.map((product) => (
              <ProductCard
                key={product._id}
                product={product}
                companyType={companyType}
                tabType={activeTab}
                isAdmin={isAdmin}
                pendingAdminChange={pendingAdminChangeByProductId[String(product?._id)]}
                onReviewPendingChange={handleReviewPendingChange}
                onDelete={handleDeleteClick}
                onRelist={handleRelist}
                onDelist={handleDelist}
              />
            ))}
          </div>

          {/* Pagination */}
          {activeTotalPages > 1 && (
            <div className="pagination-container">
              <Pagination>
                <PaginationContent className="flex-wrap justify-center">
                  <PaginationItem>
                    <PaginationPrevious
                      onClick={() => currentPage > 1 && handlePageChange(currentPage - 1)}
                      className={currentPage === 1 ? 'pointer-events-none opacity-50' : 'cursor-pointer'}
                      data-testid="pagination-prev"
                    />
                  </PaginationItem>

                  {getVisiblePages(currentPage, activeTotalPages).map((pageNum) => (
                    <PaginationItem key={pageNum}>
                      <PaginationLink
                        onClick={() => handlePageChange(pageNum)}
                        isActive={currentPage === pageNum}
                        className="cursor-pointer"
                        data-testid={`pagination-${pageNum}`}
                      >
                        {pageNum}
                      </PaginationLink>
                    </PaginationItem>
                  ))}

                  <PaginationItem>
                    <PaginationNext
                      onClick={() => currentPage < activeTotalPages && handlePageChange(currentPage + 1)}
                      className={currentPage === activeTotalPages ? 'pointer-events-none opacity-50' : 'cursor-pointer'}
                      data-testid="pagination-next"
                    />
                  </PaginationItem>
                </PaginationContent>
              </Pagination>
            </div>
          )}
        </>
      ) : !loadError && hubSearch.trim() ? (
        <div className="empty-state" data-testid="sellerhub-search-empty">
          <Package className="empty-state-icon" />
          <p className="empty-state-text">No listings match your search.</p>
          <Button
            type="button"
            variant="outline"
            onClick={() => setHubSearch('')}
            className="mt-4"
            data-testid="sellerhub-search-clear-btn"
          >
            Clear search
          </Button>
        </div>
      ) : !loadError && isHubFilterActive ? (
        <div className="empty-state" data-testid="sellerhub-filter-empty">
          <Package className="empty-state-icon" />
          <p className="empty-state-text">No listings match your filters.</p>
        </div>
      ) : loadError ? (
        <div className="empty-state" data-testid="sellerhub-load-error">
          <Package className="empty-state-icon" />
          <p className="empty-state-text">We could not load your listings. Please try again.</p>
          <Button
            type="button"
            variant="outline"
            onClick={loadCurrentTab}
            className="mt-4"
          >
            Try again
          </Button>
        </div>
      ) : (
        <div className="empty-state" data-testid="empty-state">
          <Package className="empty-state-icon" />
          <p className="empty-state-text">
            No {hasVoucherAccess && !hasProductAccess ? 'vouchers' : sectionTitle.toLowerCase()} yet.
          </p>
          {activeTab === 'Live' && draftCount > 0 ? (
            <>
              <p className="mt-1 text-sm text-[#334155]">
                You have {draftCount} in draft. Finish one and send it for review to go live.
              </p>
              <Button
                onClick={() => handleTabChange('In Draft')}
                className="mt-4 h-11 rounded-lg bg-[#C64091] px-5 shadow-none hover:bg-[#A03375]"
                data-testid="empty-view-drafts-btn"
              >
                View drafts
              </Button>
            </>
          ) : totalProductsCount === 0 ? (
            <Button
              onClick={openAddListing}
              className="mt-4 h-11 rounded-lg bg-[#C64091] px-5 shadow-none hover:bg-[#A03375]"
              data-testid="empty-add-product-btn"
            >
              <Plus className="mr-1 h-4 w-4" />
              Add Your First {hasProductAccess ? (isMedia ? 'Media' : 'Product') : 'Voucher'}
            </Button>
          ) : null}
        </div>
      )}
      </div>

      {/* Delete Dialog */}
      <DeleteDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        onConfirm={handleDeleteConfirm}
        productName={productToDelete?.ProductName}
        isDeleting={isDeleting}
      />

      <AdminListingChangeDialog
        open={pendingChangeDialogOpen}
        onOpenChange={handlePendingChangeDialogOpenChange}
        request={selectedPendingChange}
        onAccept={handleAcceptPendingChange}
        onReject={handleRejectPendingChange}
        isSubmitting={isSubmittingPendingChange}
      />
    </div>
  );
}
