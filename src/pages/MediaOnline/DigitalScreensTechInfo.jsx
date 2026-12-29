import React from 'react';
import { CalendarClock, IndianRupee, MonitorPlay } from 'lucide-react';
import { FormCard } from '../../components/ListingFormParts';
import { ChipField, FixedField, SelectField, TextField, withSaved } from '../../components/MediaFormFields';
import ScreensTechInfoForm, { getHsnProblem } from '../../components/ScreensTechInfoForm';
import {
  DOOH_AD_TYPE_OPTIONS_FILTERED,
  DOOH_SUPPORTING_DOC_KEYS,
  FEATURE_ALLOWLIST_BY_KEY,
} from '../../config/mediaListingProfiles';
import { MEDIA_GST_RATE } from '../../utils/gstOptions';

const AD_TYPES = DOOH_AD_TYPE_OPTIONS_FILTERED.map((value) => ({ value, label: value }));
const DAYS = [10, 20, 30].map((value) => ({ value, label: `${value} days` }));
const TIMESLOTS = [10, 20, 30, 40, 50, 60].map((value) => ({ value, label: String(value) }));
const LOOP_TIMES = Array.from({ length: 18 }, (_, i) => ({
  value: String((i + 1) * 10),
  label: `${(i + 1) * 10} seconds`,
}));

const digits = (value) => String(value ?? '').replace(/\D/g, '');

/** Older listings can hold any number of days. Screens are sold in blocks of 10, 20 or 30. */
const toDays = (value) => {
  const n = Number(value);
  if (!(n >= 10)) return '';
  return n >= 30 ? 30 : Math.floor(n / 10) * 10;
};
const toTimeslot = (value) => {
  const n = Number(value);
  return n > 0 ? Math.min(60, Math.max(10, Math.round(n / 10) * 10)) : '';
};
/** Saved as 0 when it was never filled in. */
const toCount = (value) => (Number(value) > 0 ? String(value) : '');

const readForm = (product) => {
  const media = product.mediaVariation || {};
  const minSlot = toTimeslot(media.minTimeslotSeconds ?? product.minOrderTimeslot);
  const maxSlot = toTimeslot(media.maxTimeslotSeconds ?? product.maxOrderTimeslot);
  const minDays = toDays(media.minOrderQuantitytimeline);
  const maxDays = toDays(media.maxOrderQuantitytimeline);
  return {
    mediaName: String(product.mediaName ?? product.medianame ?? product.ProductName ?? '').trim(),
    offering: product.offeringbrandat ?? product.offerningbrandat ?? '',
    repetition: toCount(media.repetition),
    dimensionSize: media.dimensionSize || product.dimensionSize || '',
    loopTime: toCount(
      media.loopTimeSeconds ??
        product.loopTimeSeconds ??
        media.minTimeslotSeconds ??
        product.minOrderTimeslot,
    ),
    minSlot,
    maxSlot: maxSlot && maxSlot >= minSlot ? maxSlot : minSlot,
    minDays,
    maxDays: maxDays && maxDays >= minDays ? maxDays : minDays,
    uploadLink: product.UploadLink ?? '',
    HSN: digits(media.HSN ?? media.hsn),
    adType: media.adType || product.adType || '',
    GST: MEDIA_GST_RATE,
  };
};

const getMissing = (form) => [
  !form.mediaName.trim() && 'Media name',
  !form.offering.trim() && 'Offering this branding at',
  !form.adType && 'Ad type / placement',
  !Number(form.repetition) && 'Repetition',
  !form.dimensionSize.trim() && 'Dimension size',
  !form.loopTime && 'Looptime',
  (!form.minSlot || !form.maxSlot) && 'Min and Max Time Seconds',
  (!form.minDays || !form.maxDays) && 'Min and Max Days',
  (!form.HSN || getHsnProblem(form.HSN)) && 'HSN',
];

const getPayload = (form, product) => {
  const repetition = Number(form.repetition);
  const loopTimeSeconds = Number(form.loopTime);
  const dimensionSize = form.dimensionSize.trim();
  const offering = form.offering.trim();
  const mediaVariation = {
    ...product.mediaVariation,
    minOrderQuantityunit: 1,
    maxOrderQuantityunit: 1,
    minOrderQuantitytimeline: form.minDays,
    maxOrderQuantitytimeline: form.maxDays,
    campaignDurationQuantity: form.maxDays,
    minTimeslotSeconds: form.minSlot,
    maxTimeslotSeconds: form.maxSlot,
    loopTimeSeconds,
    GST: form.GST,
    HSN: form.HSN,
    Timeline: 'Day',
    timeline: 'Day',
    repetition,
    dimensionSize,
    adType: form.adType,
  };
  return {
    mediaName: form.mediaName.trim(),
    offeringbrandat: offering,
    // Older pages read this spelling.
    offerningbrandat: offering,
    adType: form.adType,
    repetition,
    GST: form.GST,
    ProductsVariantions: [mediaVariation],
    mediaVariation,
    minOrderQuantityunit: 1,
    maxOrderQuantityunit: 1,
    dimensionSize,
    minOrderQtyTimeline: form.minDays,
    maxOrderQtyTimeline: form.maxDays,
    minOrderTimeslot: form.minSlot,
    maxOrderTimeslot: form.maxSlot,
    loopTimeSeconds,
    timeline: 'Day',
    Timeline: 'Day',
    campaignDurationQuantity: form.maxDays,
    UploadLink: form.uploadLink.trim(),
  };
};

export default function DigitalScreensTechInfo() {
  return (
    <ScreensTechInfoForm
      category="mediaonline"
      title="Digital Screens – Technical Information"
      docKeys={DOOH_SUPPORTING_DOC_KEYS}
      featureAllowlist={FEATURE_ALLOWLIST_BY_KEY.dooh}
      readForm={readForm}
      getMissing={getMissing}
      getPayload={getPayload}
      saveUrl="product/product_mutation_digitalads"
      getBackPath={(id) => `/mediaonline/mediaonlinedigitalscreensinfo/${id}`}
      getNextPath={(id) => `/mediaonline/digitalscreensgolive/${id}`}
    >
      {({ form, set, change, product }) => (
        <>
          <FormCard
            icon={MonitorPlay}
            title="About these screens"
            desc="What the media is called and where the ad will be seen."
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <TextField
                id="media-name"
                label="Media name"
                placeholder="e.g. Mumbai airport digital network"
                value={form.mediaName}
                onChange={set('mediaName')}
              />
              <TextField
                id="offering"
                label="Offering this branding at?"
                placeholder="e.g. Near departure gate digital totems"
                value={form.offering}
                onChange={set('offering')}
              />
            </div>
            <ChipField
              label="Ad type / placement"
              options={withSaved(AD_TYPES, form.adType)}
              value={form.adType}
              onPick={set('adType')}
            />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <TextField
                id="dimension"
                label="Dimension size"
                placeholder="e.g. 1920 x 1080 px"
                value={form.dimensionSize}
                onChange={set('dimensionSize')}
              />
              {String(product.mediaJourney || '').toLowerCase() !== 'digital-ads' && (
                <TextField
                  id="upload-link"
                  label="Creative / upload link"
                  required={false}
                  placeholder="https://..."
                  value={form.uploadLink}
                  onChange={set('uploadLink')}
                />
              )}
            </div>
          </FormCard>

          <FormCard
            icon={CalendarClock}
            title="Ad time"
            desc="How long one ad runs, how often it repeats and how many days buyers can book."
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <TextField
                id="repetition"
                label="Repetition"
                placeholder="e.g. 5"
                inputMode="numeric"
                maxLength={6}
                value={form.repetition}
                onChange={(e) => change({ repetition: digits(e.target.value) })}
              />
              <SelectField
                id="loop-time"
                label="Looptime (In Seconds)"
                placeholder="Select loop time"
                value={form.loopTime}
                onChange={set('loopTime')}
                options={
                  form.loopTime && !LOOP_TIMES.some((o) => o.value === form.loopTime)
                    ? [{ value: form.loopTime, label: `${form.loopTime} seconds` }, ...LOOP_TIMES]
                    : LOOP_TIMES
                }
              />
            </div>
            <ChipField
              label="Min Time Seconds"
              options={TIMESLOTS}
              suffix="s"
              value={form.minSlot}
              onPick={(minSlot) =>
                change({ minSlot, maxSlot: form.maxSlot >= minSlot ? form.maxSlot : minSlot })
              }
            />
            <ChipField
              label="Max Time Seconds"
              options={TIMESLOTS}
              suffix="s"
              value={form.maxSlot}
              isDisabled={(seconds) => seconds < form.minSlot}
              onPick={set('maxSlot')}
            />
            <ChipField
              label="Min Days"
              options={DAYS}
              value={form.minDays}
              onPick={(minDays) =>
                change({ minDays, maxDays: form.maxDays >= minDays ? form.maxDays : minDays })
              }
            />
            <ChipField
              label="Max Days"
              options={DAYS}
              value={form.maxDays}
              isDisabled={(days) => days < form.minDays}
              onPick={set('maxDays')}
            />
            <p className="text-[13px] leading-5 text-[#334155]">
              DOOH is sold in 10 / 20 / 30 day blocks.
            </p>
          </FormCard>

          <FormCard icon={IndianRupee} title="Tax" desc="Used on the invoice.">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <TextField
                id="hsn"
                label="HSN"
                placeholder="e.g. 998314"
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
