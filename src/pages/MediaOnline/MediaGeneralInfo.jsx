import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import MediaGeneralInfoForm from '../../components/MediaGeneralInfoForm';
import { toast } from 'sonner';
import api from '../../utils/api';
import { getMediaSubcategories } from '../../config/mediaSubcategories';
import { normalizeLabel, normalizeListingPayload } from '../../utils/mediaSubcategoryListing';

import { getMediaJourney } from '../../constants/mediaMapping';

/**
 * Journey type determines the flow after general info
 */
const getJourneyRoute = (journey, productId, mediaCategory = '') => {
  const normalizedCategory = String(mediaCategory).toLowerCase().trim();
  switch (journey) {
    case 'multiplex':
      return `/mediaonline/mediaonlinemultiplexproductinfo/${productId}`;
    case 'digital-ads':
      return `/mediaonline/mediaonlinedigitalscreensinfo/${productId}`;
    case 'display-video':
      return normalizedCategory === 'multiplex'
        ? `/mediaonline/mediaonlinemultiplexproductinfo/${productId}`
        : `/mediaonline/product-info/${productId}`;
    case 'television-ads':
    case 'airport':
    case 'hoarding':
    case 'newspaper':
    default:
      return `/mediaonline/product-info/${productId}`;
  }
};

const TITLES = { television: 'Television', multiplex: 'Multiplex', dooh: 'DOOH', radio: 'Radio', airport: 'Airport', other: 'Other' };

const PLACEHOLDERS = {
  productname: 'Eg. Cafe coffee Day Juhu (8 keywords max)',
  productsubtitle: 'Eg. Digital Ads inside cafe on 64 inch TV (24 keywords max)',
  productdescription:
    'Eg. Big Brands Need Big digital 64 inch Screens, strategically placed inside cafeteria at a prominent location...',
};

const schema = z.object({
  subcategory: z.string().min(1, 'Subcategory is required'),
  productname: z.string().min(5, 'Minimum 5 characters').max(50, 'Maximum 50 characters'),
  productsubtitle: z.string().min(10, 'Minimum 10 characters').max(75, 'Maximum 75 characters'),
  productdescription: z.string().min(20, 'Minimum 20 characters').max(1000, 'Maximum 1000 characters'),
});

export default function MediaGeneralInfo() {
  const navigate = useNavigate();
  const location = useLocation();
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [productData, setProductData] = useState(null);
  const [loadFailed, setLoadFailed] = useState(false);

  // A saved listing decides its own media category. Storage holds the last one
  // that was opened, so it only helps a new listing.
  const mediaCategory = useMemo(() => {
    return productData?.mediaCategory ||
      searchParams.get('mediaCategory') ||
      sessionStorage.getItem('mediaCategory') ||
      localStorage.getItem('mediaCategory') ||
      '';
  }, [searchParams, productData?.mediaCategory]);

  /** Parent document `categoryName` from /mediasubcategory/for_listing (tile click). */
  const listingParent = useMemo(() => {
    return (
      searchParams.get('mediaParent') ||
      sessionStorage.getItem('mediaParent') ||
      localStorage.getItem('mediaParent') ||
      ''
    );
  }, [searchParams]);

  const journey = useMemo(() => getMediaJourney(mediaCategory), [mediaCategory]);

  const staticSubcategories = useMemo(
    () => getMediaSubcategories(mediaCategory),
    [mediaCategory]
  );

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
          // The form works with names; older listings saved the name as the id.
          const options = getMediaSubcategories(data.mediaCategory || mediaCategory);
          setValue(
            'subcategory',
            [data.ProductSubCategoryName, data.ProductSubCategory].find((name) =>
              options.includes(name),
            ) || '',
          );
          setValue('productname', data.ProductName || '');
          setValue('productsubtitle', data.ProductSubtitle || '');
          setValue('productdescription', data.ProductDescription || '');
        }
      } catch (error) {
        setLoadFailed(true);
      }
    };
    void fetchProduct();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, location?.state?.id, setValue]);

  /** Id behind the chosen name. The name itself is kept if the list is not reachable. */
  const findSubcategoryId = async (name) => {
    try {
      const res = await api.get('/mediasubcategory/for_listing');
      const rows = normalizeListingPayload(res?.data);
      const wanted = normalizeLabel(name);
      const matches = rows.filter((row) => normalizeLabel(row.subCategoryName) === wanted);
      // The clicked tile (listingParent) belongs to a new listing, not to an edit.
      const groups = [productData ? '' : listingParent, mediaCategory]
        .map(normalizeLabel)
        .filter(Boolean);
      const inGroup = groups
        .map((group) => matches.find((row) => normalizeLabel(row.categoryName).includes(group)))
        .find(Boolean);
      return (inGroup || matches[0])?._id || name;
    } catch {
      return name;
    }
  };

  const onSubmit = async (data) => {
    if (!data.subcategory) {
      toast.error('Please select a subcategory');
      return;
    }

    setIsSubmitting(true);
    try {
      const subcategoryName = data.subcategory;
      const subcategoryId = await findSubcategoryId(subcategoryName);
      const productId = id || location?.state?.id;

      // Determine ProductCategoryName based on journey or subcategory
      let productCategoryName = 'MediaOnline';
      if (journey === 'multiplex' || subcategoryName === 'Multiplex ADs') {
        productCategoryName = 'Multiplex ADs';
      }

      const payload = {
        ProductName: data.productname,
        ProductSubtitle: data.productsubtitle,
        ProductDescription: data.productdescription,
        ProductSubCategory: subcategoryId,
        id: productId,
        ProductUploadStatus: 'productinformation',
        ListingType: 'Media',
        ProductCategoryName: productCategoryName,
        ProductSubCategoryName: subcategoryName,
        // Store media category for downstream pages
        mediaCategory: mediaCategory,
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
        const nextRoute = getJourneyRoute(journey, savedProductId, mediaCategory);
        void navigate(nextRoute);
      } else if (responseData?.ProductSubCategoryName === 'Digital ADs') {
        if (mediaCategory === 'television' || journey === 'television-ads') {
          void navigate(`/mediaonline/product-info/${savedProductId}`);
        } else {
          void navigate(`/mediaonline/mediaonlinedigitalscreensinfo/${savedProductId}`);
        }
      } else if (responseData?.ProductCategoryName === 'Multiplex ADs') {
        void navigate(`/mediaonline/mediaonlinemultiplexproductinfo/${savedProductId}`);
      } else {
        void navigate(`/mediaonline/product-info/${savedProductId}`);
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
  if (isWaitingForListing) {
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
      category="mediaonline"
      title={TITLES[mediaCategory] || 'Media Online'}
      form={form}
      subcategories={staticSubcategories.map((name) => ({ value: name, label: name }))}
      placeholders={PLACEHOLDERS}
      isSubmitting={isSubmitting}
      onSubmit={handleSubmit(onSubmit)}
      onCancel={handleCancel}
    />
  );
}
