import React from 'react';
import { CalendarClock, MapPin } from 'lucide-react';
import { FormCard } from '../../components/ListingFormParts';
import { ChipField, FixedField, TextField, withSaved } from '../../components/MediaFormFields';
import ScreensTechInfoForm, { getHsnProblem } from '../../components/ScreensTechInfoForm';
import { FEATURE_ALLOWLIST_BY_KEY } from '../../config/mediaListingProfiles';
import { MEDIA_GST_RATE } from '../../utils/gstOptions';
import { SUPPORTING_DOC_KEYS_FORM_ORDER_HOARDING } from '../../utils/supportingBuyerDocs';

const TIMELINES = ['10', '20', '30'].map((value) => ({ value, label: `${value} days` }));
const AD_TYPES = [
  'All Locations',
  'Concession Counter',
  'Entry Gate',
  'Exit Gate',
  'Highway',
  'Lobby',
  'Mall Atrium',
  'Near Parking Area',
  'Out Side Airport',
  'Parking Area',
  'Waiting Area',
  'main road',
  'others',
].map((value) => ({ value, label: value }));

const digits = (value) => String(value ?? '').replace(/\D/g, '');

const readForm = (product) => {
  const media = product.mediaVariation || {};
  return {
    mediaName: product.mediaName ?? product.ProductName ?? '',
    offeringbrandat: product.offeringbrandat ?? '',
    adType: media.adType || product.adType || '',
    timeline: String(media.timeline ?? '').replace(/\D/g, ''),
    HSN: digits(media.HSN),
    GST: MEDIA_GST_RATE,
  };
};

const getMissing = (form) => [
  !form.mediaName.trim() && 'Media Name',
  !form.offeringbrandat.trim() && 'Offering this Branding at',
  !form.adType && 'Ad Type',
  !form.timeline && 'Timeline',
  (!form.HSN || getHsnProblem(form.HSN)) && 'HSN',
];

const getPayload = (form, product) => {
  const saved = product.mediaVariation || {};
  const variation = { timeline: form.timeline, GST: form.GST, adType: form.adType };
  return {
    mediaName: form.mediaName.trim(),
    offeringbrandat: form.offeringbrandat.trim(),
    adType: form.adType,
    GST: form.GST,
    ProductsVariantions: [
      {
        ...variation,
        PricePerUnit: saved.PricePerUnit,
        DiscountedPrice: saved.DiscountedPrice,
      },
    ],
    mediaVariation: {
      ...variation,
      minOrderQuantityunit: 1,
      maxOrderQuantityunit: 1,
      minOrderQuantitytimeline: saved.minOrderQuantitytimeline ?? '',
      maxOrderQuantitytimeline: saved.maxOrderQuantitytimeline ?? '',
      Timeline: `${form.timeline} days`,
      HSN: form.HSN,
    },
    minOrderQuantityunit: 1,
    maxOrderQuantityunit: 1,
    repetition: 0,
    dimensionSize: '',
    minOrderQtyTimeline: saved.minOrderQuantitytimeline ?? '',
    maxOrderQtyTimeline: saved.maxOrderQuantitytimeline ?? '',
  };
};

export default function HoardingTechInfo() {
  return (
    <ScreensTechInfoForm
      category="mediaoffline"
      title="Technical Information"
      info="Technical Information refers to specific details and specifications about a product's technical aspects, packaging Material, packing size, Dimensions, logistic or go live information for your offered product. This is Critical Information from Logistic & Buying Perspective for Making Informed Decisions."
      docKeys={SUPPORTING_DOC_KEYS_FORM_ORDER_HOARDING}
      featureAllowlist={FEATURE_ALLOWLIST_BY_KEY.hoarding}
      readForm={readForm}
      getMissing={getMissing}
      getPayload={getPayload}
      saveUrl="product/product_mutation_hoardings"
      getBackPath={(id) => `/mediaoffline/mediaofflinehoardinginfo/${id}`}
      getNextPath={(id) => `/mediaonline/go-live/${id}?from=hoarding`}
    >
      {({ form, set, change }) => (
        <>
          <FormCard
            icon={MapPin}
            title="About this hoarding"
            desc="What it is called and where the ad will be seen."
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <TextField
                id="media-name"
                label="Media Name"
                maxLength={50}
                placeholder="mumbai airport hoarding"
                value={form.mediaName}
                onChange={set('mediaName')}
              />
              <TextField
                id="offering"
                label="Offering this Branding at ?"
                placeholder="Near mumbai airport exit gate"
                value={form.offeringbrandat}
                onChange={set('offeringbrandat')}
              />
            </div>
            <ChipField
              label="Ad Type"
              options={withSaved(AD_TYPES, form.adType)}
              value={form.adType}
              onPick={set('adType')}
            />
          </FormCard>

          <FormCard
            icon={CalendarClock}
            title="Timeline and tax"
            desc="How many days one booking runs, and the tax on the invoice."
          >
            <ChipField
              label="Timeline"
              options={withSaved(TIMELINES, form.timeline)}
              value={form.timeline}
              onPick={set('timeline')}
            />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <TextField
                id="hsn"
                label="HSN"
                placeholder="123456"
                inputMode="numeric"
                maxLength={8}
                value={form.HSN}
                error={getHsnProblem(form.HSN)}
                onChange={(e) => change({ HSN: digits(e.target.value) })}
              />
              <FixedField label="GST" value={`${MEDIA_GST_RATE}%`} />
            </div>
          </FormCard>
        </>
      )}
    </ScreensTechInfoForm>
  );
}
