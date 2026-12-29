import React from 'react';
import { CalendarClock, MonitorPlay } from 'lucide-react';
import { FormCard } from '../../components/ListingFormParts';
import { ChipField, TextField, isBlank } from '../../components/MediaFormFields';
import ScreensTechInfoForm, { getHsnProblem } from '../../components/ScreensTechInfoForm';
import { SUPPORTING_DOC_KEYS_FORM_ORDER_MULTIPLEX } from '../../utils/supportingBuyerDocs';

/** Older subcategory that cannot be saved without a repetition. */
const REPETITION_SUBCATEGORY_ID = '643cda0c53068696706e3951';
const PLACEMENTS = ['BMP', 'Interval'].map((value) => ({ value, label: value }));
const TIMESLOTS = [10, 20, 30, 40, 50, 60].map((value) => ({ value, label: String(value) }));
const MULTIPLEX_DOCS = { mediaProfile: 'multiplex' };

const toTimeslot = (value) => {
  const n = Number(value);
  return n > 0 ? Math.min(60, Math.max(10, Math.round(n / 10) * 10)) : '';
};

const digits = (value) => String(value ?? '').replace(/\D/g, '');
/** Saved as 0 when it was never filled in. */
const toWeeks = (value) => (Number(value) > 0 ? String(value) : '');

const readForm = (product) => {
  const media = product.mediaVariation || {};
  const minSlot = toTimeslot(product.minOrderTimeslot ?? media.minTimeslotSeconds);
  const maxSlot = toTimeslot(product.maxOrderTimeslot ?? media.maxTimeslotSeconds);
  return {
    placement: product.offerningbrandat ?? '',
    repetition: String(product.repetition ?? ''),
    HSN: digits(media.HSN ?? product.ProductsVariantions?.[0]?.HSN),
    minSlot,
    maxSlot: maxSlot && maxSlot >= minSlot ? maxSlot : minSlot,
    minWeeks: toWeeks(product.minOrderQtyTimeline ?? media.minOrderQuantitytimeline),
    maxWeeks: toWeeks(product.maxOrderQtyTimeline ?? media.maxOrderQuantitytimeline),
  };
};

const isMaxWeeksLow = (form) =>
  form.maxWeeks !== '' && Number(form.maxWeeks) < Number(form.minWeeks);

const getMissing = (form, product) => [
  isBlank(form.placement) && 'Offering this Branding at',
  isBlank(form.repetition) &&
    product.ProductSubCategory === REPETITION_SUBCATEGORY_ID &&
    'Repetition',
  (!form.HSN || getHsnProblem(form.HSN)) && 'HSN',
  (!form.minSlot || !form.maxSlot) && 'Timeslot',
  (!Number(form.minWeeks) || !Number(form.maxWeeks) || isMaxWeeksLow(form)) &&
    'Order QTY timeline',
];

const getPayload = (form, product) => {
  const mediaVariation = {
    ...product.mediaVariation,
    minOrderQuantityunit: 1,
    maxOrderQuantityunit: 1,
    minOrderQuantitytimeline: form.minWeeks,
    maxOrderQuantitytimeline: form.maxWeeks,
    minTimeslotSeconds: form.minSlot,
    maxTimeslotSeconds: form.maxSlot,
    repetition: form.repetition,
    dimensionSize: product.dimensionSize ?? '',
    GST: '18',
    Timeline: 'Week',
    HSN: form.HSN,
  };
  return {
    BXISpace: product.BXISpace ?? false,
    GST: 18,
    ProductsVariantions: [mediaVariation],
    mediaVariation,
    minOrderQuantityunit: 0,
    maxOrderQuantityunit: 0,
    repetition: form.repetition,
    dimensionSize: product.dimensionSize ?? '',
    minOrderQtyTimeline: form.minWeeks,
    maxOrderQtyTimeline: form.maxWeeks,
    minOrderTimeslot: form.minSlot,
    maxOrderTimeslot: form.maxSlot,
    offerningbrandat: form.placement,
  };
};

export default function MediaMultiplexTechInfo() {
  return (
    <ScreensTechInfoForm
      category="mediaonline"
      title="Technical information"
      info="Technical information covers specs, supporting documents, timeslots, timelines, and features buyers need before your multiplex listing goes live."
      docKeys={SUPPORTING_DOC_KEYS_FORM_ORDER_MULTIPLEX}
      docOptions={MULTIPLEX_DOCS}
      readForm={readForm}
      getMissing={getMissing}
      getPayload={getPayload}
      saveUrl="product/product_mutation_multimedia"
      getBackPath={(id) => `/mediaonline/mediaonlinemultiplexproductinfo/${id}`}
      getNextPath={(id) => `/mediaonline/multiplexgolive/${id}`}
    >
      {({ form, set, change }) => (
        <>
          <FormCard
            icon={MonitorPlay}
            title="Ad details"
            desc="When the ad is played and how often."
          >
            <ChipField
              label="Offering this Branding at ?"
              options={PLACEMENTS}
              value={form.placement}
              onPick={set('placement')}
            />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <TextField
                id="repetition"
                label="Repetition"
                required={false}
                placeholder="28 Per week"
                value={form.repetition}
                onChange={set('repetition')}
              />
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
            </div>
          </FormCard>

          <FormCard
            icon={CalendarClock}
            title="Timeslot and timeline"
            desc="How long one ad runs, and how many weeks buyers can book."
          >
            <ChipField
              label="Min Timeslot"
              options={TIMESLOTS}
              suffix="s"
              value={form.minSlot}
              onPick={(minSlot) =>
                change({ minSlot, maxSlot: form.maxSlot >= minSlot ? form.maxSlot : minSlot })
              }
            />
            <ChipField
              label="Max Timeslot"
              options={TIMESLOTS}
              suffix="s"
              value={form.maxSlot}
              isDisabled={(seconds) => seconds < form.minSlot}
              onPick={set('maxSlot')}
            />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <TextField
                id="min-weeks"
                label="Min Order QTY timeline (weeks)"
                placeholder="Min"
                inputMode="numeric"
                maxLength={3}
                value={form.minWeeks}
                onChange={(e) => change({ minWeeks: digits(e.target.value) })}
              />
              <TextField
                id="max-weeks"
                label="Max Order QTY timeline (weeks)"
                placeholder="Max"
                inputMode="numeric"
                maxLength={3}
                value={form.maxWeeks}
                error={isMaxWeeksLow(form) ? 'Max cannot be less than Min.' : ''}
                onChange={(e) => change({ maxWeeks: digits(e.target.value) })}
              />
            </div>
          </FormCard>
        </>
      )}
    </ScreensTechInfoForm>
  );
}
