import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { Ruler } from 'lucide-react';
import { useScrollToTopOnStepEnter } from '../hooks/useScrollToTopOnStepEnter';
import { useUpdateProductQuery } from '../pages/MediaOnline/ProductHooksQuery';
import { Stepper } from '../pages/AddProduct/AddProductSteps';
import api from '../utils/api';
import { getApiErrorMessage } from '../utils/apiError';
import { getListingCardPrice } from '../utils/listingCardPrice';
import {
  checkboxStateToSupportingArray,
  emptySupportingCheckboxState,
  supportingDocsToCheckboxState,
} from '../utils/supportingBuyerDocs';
import { FieldNote, FormCard, InfoTip } from './ListingFormParts';
import ListingPreviewCard from './ListingPreviewCard';
import {
  FormLoading,
  Required,
  StepActions,
  SupportingDocsCard,
  confirmCancel,
} from './MediaFormFields';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Textarea } from './ui/textarea';

const MAX_DIMENSIONS = 500;
const MIN_LOOP_SECONDS = 10;

/**
 * Step 3 of a media listing. Online and offline media share this screen.
 * `getRules(product)` returns { docKeys, dropsOtherDocs, isRadio, hasLoopTime }.
 */
export default function MediaTechInfoForm({ category, getRules, getExtraPayload }) {
  useScrollToTopOnStepEnter();
  const { id } = useParams();
  const navigate = useNavigate();
  const [product, setProduct] = useState(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [docs, setDocs] = useState(emptySupportingCheckboxState);
  const [dimensions, setDimensions] = useState('');
  const [loopTime, setLoopTime] = useState('');
  const { mutate: updateProduct, isPending } = useUpdateProductQuery();

  useEffect(() => {
    let isCurrent = true;
    const loadProduct = async () => {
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
        setDocs(supportingDocsToCheckboxState(data.WhatSupportingYouWouldGiveToBuyer));
        setDimensions(data.Dimensions ?? '');
        setLoopTime(String(data.loopTimeMinutes ?? ''));
        setProduct(data);
      } catch {
        if (isCurrent) setLoadFailed(true);
      }
    };
    void loadProduct();
    return () => {
      isCurrent = false;
    };
  }, [id]);

  // Saving before the listing is here could overwrite it with blanks.
  if (!product) {
    return (
      <FormLoading
        error={loadFailed && 'We could not load this listing. Please refresh the page.'}
      />
    );
  }

  const { docKeys, dropsOtherDocs, isRadio, hasLoopTime } = getRules(product);
  const chosenDocs = checkboxStateToSupportingArray(docs).filter(
    (key) => !dropsOtherDocs || docKeys.includes(key),
  );
  const loopSeconds = Math.round(Number(loopTime));
  const isLoopTooShort = loopTime !== '' && loopSeconds < MIN_LOOP_SECONDS;
  const savedSize = String(product.mediaVariation?.dimensionSize ?? '').trim();

  const stillNeeded = [
    chosenDocs.length === 0 && 'a supporting document',
    !isRadio && !dimensions.trim() && 'Dimensions of Ad',
    hasLoopTime && (loopTime === '' || isLoopTooShort) && 'Loop time',
  ].filter(Boolean);

  const save = (e) => {
    e.preventDefault();
    if (stillNeeded.length > 0 || isPending) return;
    updateProduct(
      {
        Dimensions: dimensions,
        id,
        WhatSupportingYouWouldGiveToBuyer: chosenDocs,
        calender: product.calender ?? [],
        ProductUploadStatus: 'technicalinformation',
        ...getExtraPayload(product),
        ...(hasLoopTime ? { loopTimeSeconds: loopSeconds, loopTimeMinutes: loopSeconds } : {}),
      },
      {
        onSuccess: (response) => {
          if (response.status === 200) void navigate(`/${category}/go-live/${id}`);
        },
        onError: (error) =>
          toast.error(getApiErrorMessage(error, 'Could not save. Please try again.')),
      },
    );
  };

  return (
    <div className="min-h-screen py-4">
      <div className="form-container">
        <div className="stepper-layout">
          <aside className="stepper-rail">
            <Stepper currentStep={3} category={category} completedSteps={[1, 2]} />
            <ListingPreviewCard
              category={category}
              name={product.ProductName}
              subtitle={product.ProductSubtitle}
              subcategory={product.ProductSubCategoryName}
              pricing={getListingCardPrice(product)}
            />
          </aside>
          <main className="stepper-content">
            <h2 className="mb-4 font-[Inter] text-xl font-bold tracking-[-0.01em] text-[#0F172A]">
              Technical Information
              <InfoTip label="More about Technical Information">
                Technical Information refers to specific details and specifications about a
                product&apos;s technical aspects, packaging Material, packing size, Dimensions,
                logistic or go live information for your offered product. This is Critical
                Information from Logistic &amp; Buying Perspective for Making Informed Decisions.
              </InfoTip>
            </h2>

            <form onSubmit={save} className="grid grid-cols-[minmax(0,1fr)] gap-4">
              <SupportingDocsCard
                title="What supporting document would you like to give to the Buyer?"
                docKeys={docKeys}
                docs={docs}
                onChange={setDocs}
              />

              <FormCard
                icon={Ruler}
                title="Ad details"
                desc="Tells buyers what kind of file to prepare for their ad."
              >
                <div className="grid grid-cols-[minmax(0,1fr)] gap-2">
                  <Label htmlFor="dimensions">
                    {isRadio ? (
                      'AD Duration'
                    ) : (
                      <>
                        Dimensions of Ad / Content Needed <Required />
                      </>
                    )}
                  </Label>
                  <Textarea
                    id="dimensions"
                    rows={3}
                    maxLength={MAX_DIMENSIONS}
                    placeholder="Eg. 30 Sec"
                    value={dimensions}
                    onChange={(e) => setDimensions(e.target.value)}
                  />
                  <FieldNote count={dimensions.length} max={MAX_DIMENSIONS} />
                  {!dimensions && savedSize && (
                    <button
                      type="button"
                      onClick={() => setDimensions(savedSize.slice(0, MAX_DIMENSIONS))}
                      className="justify-self-start break-words text-left text-[13px] font-semibold text-[#C64091] hover:text-[#A03375] hover:underline"
                    >
                      Use &quot;{savedSize}&quot; from Media Information
                    </button>
                  )}
                </div>
                {hasLoopTime && (
                  <div className="grid grid-cols-[minmax(0,1fr)] gap-2 sm:max-w-[50%]">
                    <Label htmlFor="loop-time">
                      Loop time (seconds) <Required />
                    </Label>
                    <Input
                      id="loop-time"
                      inputMode="numeric"
                      placeholder="At least 10"
                      value={loopTime}
                      onChange={(e) => setLoopTime(e.target.value.replace(/\D/g, ''))}
                      className={isLoopTooShort ? 'border-red-500' : ''}
                    />
                    {isLoopTooShort && (
                      <p className="text-sm text-red-600">Loop time must be at least 10 seconds</p>
                    )}
                  </div>
                )}
              </FormCard>

              <StepActions
                stillNeeded={stillNeeded}
                isSaving={isPending}
                onBack={() => navigate(`/${category}/product-info/${id}`)}
                onCancel={() => confirmCancel(navigate)}
                submitLabel="Next"
              />
            </form>
          </main>
        </div>
      </div>
    </div>
  );
}
