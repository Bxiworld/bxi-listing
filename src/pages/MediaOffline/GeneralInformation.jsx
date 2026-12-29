import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import MediaGeneralInfoForm from '../../components/MediaGeneralInfoForm';
import { toast } from 'sonner';
import api from '../../utils/api';
import {
  getMediaSubcategories,
  MEDIA_OFFLINE_PRINT_PRODUCT_SUBCATEGORY_ID_BY_LABEL,
  resolveMediaOfflinePrintSubcategoryId,
} from '../../config/mediaSubcategories';
import {
  normalizeListingPayload,
  buildOfflineResolvedOptionsFromListing,
  filterFlatRowsForOfflineMediaCategory,
} from '../../utils/mediaSubcategoryListing';
import { getMediaJourney } from '../../constants/mediaMapping';

/**
 * Journey type determines the flow after general info:
 * - hoarding → Hoarding flow
 * - newspaper → News Papers / Magazines flow (product-info)
 * - btl (Car wrap/Bus wrap/Train wrap) → Generic product info flow
 */
const getJourneyRoute = (journey, productId) => {
  switch (journey) {
    case 'hoarding':
      return `/mediaoffline/mediaofflinehoardinginfo/${productId}`;
    case 'newspaper':
    case 'btl':
    default:
      return `/mediaoffline/product-info/${productId}`;
  }
};

const TITLES = { hoarding: 'Hoarding', print: 'Print Media', offlinebtl: 'Offline BTL' };

const PLACEHOLDERS = {
  productname: 'Enter media name',
  productsubtitle: 'Enter subtitle',
  productdescription:
    'Describe your media...',
};

const schema = z.object({
  subcategory: z.string().min(1, 'Subcategory is required'),
  productname: z.string().min(5, 'Minimum 5 characters').max(50, 'Maximum 50 characters'),
  productsubtitle: z.string().min(10, 'Minimum 10 characters').max(75, 'Maximum 75 characters'),
  productdescription: z.string().min(20, 'Minimum 20 characters').max(1000, 'Maximum 1000 characters'),
});

const OID_HEX = /^[a-f0-9]{24}$/i;

export default function MediaOfflineGeneralInfo() {
  const navigate = useNavigate();
  const location = useLocation();
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [subcategories, setSubcategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [productData, setProductData] = useState(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [resolvedStaticOptions, setResolvedStaticOptions] = useState([]);

  // A saved listing decides its own media category. Storage holds the last one
  // that was opened, so it only helps a new listing.
  const mediaCategory = useMemo(() => {
    return productData?.mediaCategory ||
      searchParams.get('mediaCategory') ||
      sessionStorage.getItem('mediaCategory') ||
      localStorage.getItem('mediaCategory') ||
      '';
  }, [searchParams, productData?.mediaCategory]);

  const journey = useMemo(() => {
    return getMediaJourney(mediaCategory) ||
      searchParams.get('journey') ||
      sessionStorage.getItem('mediaJourney') ||
      localStorage.getItem('mediaJourney') ||
      '';
  }, [searchParams, mediaCategory]);

  const staticSubcategories = useMemo(
    () => getMediaSubcategories(mediaCategory),
    [mediaCategory]
  );
  // Use static subcategories when we have them for this category (including Print Media)
  const useStaticSubcategories = staticSubcategories.length > 0;

  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      subcategory: '',
      productname: '',
      productsubtitle: '',
      productdescription: '',
    },
  });

  const { handleSubmit, setValue } = form;

  // Non-static: load subcategories from /mediasubcategory/for_listing (scoped by offline media key)
  useEffect(() => {
    if (useStaticSubcategories) {
      return;
    }
    const fetchSubcategories = async () => {
      try {
        const res = await api.get('/mediasubcategory/for_listing');
        const flat = normalizeListingPayload(res?.data);
        const scoped = filterFlatRowsForOfflineMediaCategory(flat, mediaCategory);
        setSubcategories(
          scoped.map((r) => ({
            _id: r._id,
            Mediaofflinecategory: r.subCategoryName,
          })),
        );
      } catch (error) {
        toast.error('Failed to load subcategories');
      } finally {
        setLoading(false);
      }
    };
    void fetchSubcategories();
  }, [useStaticSubcategories, mediaCategory]);

  // Static list: map each label to subcategory _id from /mediasubcategory/for_listing
  useEffect(() => {
    if (!useStaticSubcategories) {
      setResolvedStaticOptions([]);
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const res = await api.get('/mediasubcategory/for_listing');
        const flat = filterFlatRowsForOfflineMediaCategory(
          normalizeListingPayload(res?.data),
          mediaCategory,
        );
        const opts = buildOfflineResolvedOptionsFromListing(
          staticSubcategories,
          flat,
          mediaCategory,
          MEDIA_OFFLINE_PRINT_PRODUCT_SUBCATEGORY_ID_BY_LABEL,
        );
        if (!cancelled) setResolvedStaticOptions(opts);
      } catch {
        if (!cancelled) {
          const isPrint = mediaCategory.toLowerCase().trim() === 'print';
          setResolvedStaticOptions(
            staticSubcategories.map((name) => ({
              label: name,
              value:
                isPrint && MEDIA_OFFLINE_PRINT_PRODUCT_SUBCATEGORY_ID_BY_LABEL[name]
                  ? MEDIA_OFFLINE_PRINT_PRODUCT_SUBCATEGORY_ID_BY_LABEL[name]
                  : name,
            })),
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [useStaticSubcategories, staticSubcategories, mediaCategory]);

  // Fetch existing product data if editing
  useEffect(() => {
    const fetchProduct = async () => {
      const productId = id || location?.state?.id;
      if (!productId) return;
      
      try {
        const res = await api.get(`/product/get_product_byId/${productId}`);
        const data = res?.data;
        setProductData(data);
        if (data) {
          setValue('productname', data.ProductName || '');
          setValue('productsubtitle', data.ProductSubtitle || '');
          setValue('productdescription', data.ProductDescription || '');
          if (!useStaticSubcategories) {
            setValue('subcategory', data.ProductSubCategory || '');
          }
        }
      } catch (error) {
        setLoadFailed(true);
      }
    };
    void fetchProduct();
  }, [id, location?.state?.id, setValue, useStaticSubcategories]);

  // Static path: after options + product load, set subcategory to Mongo id (or legacy name → id)
  useEffect(() => {
    if (!useStaticSubcategories || !productData) return;
    if (resolvedStaticOptions.length === 0) return;

    const raw = productData.ProductSubCategory;
    const rawStr = raw != null ? String(raw) : '';

    if (OID_HEX.test(rawStr)) {
      setValue('subcategory', rawStr);
      return;
    }

    const byNameFromDb =
      productData.ProductSubCategoryName &&
      resolvedStaticOptions.find((o) => o.label === productData.ProductSubCategoryName);
    if (byNameFromDb) {
      setValue('subcategory', byNameFromDb.value);
      return;
    }

    const legacyName = rawStr && staticSubcategories.includes(rawStr);
    if (legacyName) {
      const opt = resolvedStaticOptions.find((o) => o.label === rawStr);
      setValue('subcategory', opt ? opt.value : rawStr);
      return;
    }

    setValue('subcategory', '');
  }, [
    useStaticSubcategories,
    productData,
    resolvedStaticOptions,
    staticSubcategories,
    setValue,
  ]);

  const getSubcategoryName = (subcategoryValue) => {
    if (!subcategoryValue) return '';
    const v = String(subcategoryValue);
    if (useStaticSubcategories) {
      const fromResolved = resolvedStaticOptions.find((o) => String(o.value) === v);
      if (fromResolved) return fromResolved.label;
      if (staticSubcategories.includes(v)) return v;
    }
    if (productData?.ProductSubCategory === v && productData?.ProductSubCategoryName) {
      return productData.ProductSubCategoryName;
    }
    const found = subcategories.find((item) => String(item._id) === v);
    return found?.Mediaofflinecategory || v;
  };

  const onSubmit = async (data) => {
    if (!data.subcategory) {
      toast.error('Please select a subcategory');
      return;
    }

    setIsSubmitting(true);
    try {
      const subcategoryId =
        mediaCategory.toLowerCase().trim() === 'print'
          ? resolveMediaOfflinePrintSubcategoryId(data.subcategory)
          : data.subcategory;
      const subcategoryName = getSubcategoryName(subcategoryId);
      const productId = id || location?.state?.id;

      const payload = {
        ProductName: data.productname,
        ProductSubtitle: data.productsubtitle,
        ProductDescription: data.productdescription,
        ProductSubCategory: subcategoryId,
        ProductType: 'MediaOffline',
        id: productId,
        ProductUploadStatus: 'productinformation',
        ListingType: 'Media',
        ProductCategoryName:
          journey === 'hoarding'
            ? 'MediaOffline'
            : journey === 'newspaper' ||
                subcategoryName === 'News Papers / Magazines' ||
                subcategoryName === 'Newspaper'
              ? 'News Papers / Magazines'
              : subcategoryName === 'Hoardings'
                ? 'MediaOffline'
                : subcategoryName,
        ProductSubCategoryName: subcategoryName,
        // Store media category for downstream pages
        mediaCategory: mediaCategory,
        mediaJourney: journey,
      };

      const res = await api.post('/product/product_mutation', payload);
      const responseData = res?.data;
      // Product id: from response (top level or .body / .data) or use existing id when updating
      const savedProductId =
        responseData?._id ||
        responseData?.body?._id ||
        responseData?.data?._id ||
        productId;

      if (!savedProductId) {
        toast.error('Save succeeded but product ID was not returned. Please try again or contact support.');
        return;
      }

      toast.success('General information saved!');

      // Route based on journey type (priority) or fallback to subcategory
      if (journey) {
        const nextRoute = getJourneyRoute(journey, savedProductId);
        void navigate(nextRoute);
      } else if (subcategoryName === 'Hoardings') {
        void navigate(`/mediaoffline/mediaofflinehoardinginfo/${savedProductId}`);
      } else {
        void navigate(`/mediaoffline/product-info/${savedProductId}`);
      }
    } catch (error) {
      toast.error(error?.response?.data?.message || 'Failed to save. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCancel = () => {
    if (window.confirm('Are you sure you want to cancel?')) {
      void navigate('/sellerhub');
    }
  };

  // Saving before the listing is here could overwrite it with another media type.
  const isWaitingForListing = Boolean(id || location?.state?.id) && !productData;
  if (loading || isWaitingForListing) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center px-4 text-sm font-medium text-[#334155]">
        <div className="text-center">
          {loadFailed
            ? 'We could not load this listing. Please refresh the page.'
            : 'Loading...'}
        </div>
      </div>
    );
  }

  return (
    <MediaGeneralInfoForm
      category="mediaoffline"
      title={TITLES[mediaCategory] || 'Media Offline'}
      form={form}
      subcategories={
        useStaticSubcategories
          ? resolvedStaticOptions
          : subcategories.map((item) => ({
              value: item._id,
              label: item.Mediaofflinecategory || '',
            }))
      }
      savedSubcategory={productData?.ProductSubCategoryName}
      placeholders={PLACEHOLDERS}
      isSubmitting={isSubmitting}
      onSubmit={handleSubmit(onSubmit)}
      onCancel={handleCancel}
    />
  );
}
