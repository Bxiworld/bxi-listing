import React, { useEffect, useState } from 'react';
import { useScrollToTopOnStepEnter } from '../hooks/useScrollToTopOnStepEnter';
import { Stepper } from '../pages/AddProduct/AddProductSteps';
import api from '../utils/api';
import { getListingCardPrice } from '../utils/listingCardPrice';
import { InfoTip } from './ListingFormParts';
import ListingPreviewCard from './ListingPreviewCard';

export const LOAD_ERROR = 'We could not load this listing. Please refresh the page.';

/** Loads the listing a step works on. Keep the form hidden until `product` is set. */
export function useMediaListing(id) {
  const [product, setProduct] = useState(null);
  const [loadFailed, setLoadFailed] = useState(false);

  useEffect(() => {
    let isCurrent = true;
    const load = async () => {
      try {
        const response = await api.get(`product/get_product_byId/${id}`);
        const data = response?.data ?? response;
        if (!isCurrent) return;
        // Pages after this one read the media type from storage.
        ['mediaJourney', 'mediaCategory'].forEach((key) => {
          if (!data?.[key]) return;
          sessionStorage.setItem(key, data[key]);
          localStorage.setItem(key, data[key]);
        });
        setProduct(data);
      } catch {
        if (isCurrent) setLoadFailed(true);
      }
    };
    void load();
    return () => {
      isCurrent = false;
    };
  }, [id]);

  return { product, setProduct, loadFailed };
}

/** Steps on the left, the page title and its form on the right. */
export default function MediaStepShell({ category, step, title, info, product, pricing, children }) {
  useScrollToTopOnStepEnter();
  return (
    <div className="min-h-screen py-4">
      <div className="form-container">
        <div className="stepper-layout">
          <aside className="stepper-rail">
            <Stepper
              currentStep={step}
              category={category}
              completedSteps={Array.from({ length: step - 1 }, (_, i) => i + 1)}
            />
            <ListingPreviewCard
              category={category}
              name={product.ProductName}
              subtitle={product.ProductSubtitle || product.ProductSubtittle}
              subcategory={product.ProductSubCategoryName}
              photo={product.ListingType === 'Voucher' ? product.VoucherImages?.[0]?.url : undefined}
              pricing={pricing ?? getListingCardPrice(product)}
            />
          </aside>
          <main className="stepper-content">
            <h2 className="mb-4 font-[Inter] text-xl font-bold tracking-[-0.01em] text-[#0F172A]">
              {title}
              {info && <InfoTip label={`More about ${title}`}>{info}</InfoTip>}
            </h2>
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
