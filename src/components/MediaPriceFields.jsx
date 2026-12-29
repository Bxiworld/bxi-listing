import React from 'react';
import { Controller } from 'react-hook-form';
import { z } from 'zod';
import { MapPin } from 'lucide-react';
import bxitoken from '../assets/Images/CommonImages/BXIToken.png';
import { cn } from '../lib/utils';
import { MEDIA_GST_RATE } from '../utils/gstOptions';
import StateData from '../utils/StateCityArray.json';
import { buildCitySelectOptions, getCitiesForState } from '../utils/stateCityOptions';
import { FormCard } from './ListingFormParts';
import { ChipField, FIELD, FixedField, Problem, Required, blockLeadingSpace, isBlank } from './MediaFormFields';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';

// Price, tax and location fields shared by the online and offline Media Information steps.

export const PAN_INDIA = 'PAN India';
/** "East " is saved with a space in existing listings and read that way elsewhere. */
const REGIONS = ['Central', 'East ', 'North', PAN_INDIA, 'South', 'West'];
const STATES = StateData.map((state) => state.name).sort((a, b) => a.localeCompare(b));

export const UNITS = [
  { value: 'Screen', label: 'Per Screen' },
  { value: 'Unit', label: 'Per Unit' },
  { value: 'Spot', label: 'Per Spot' },
  { value: 'Sq cm', label: 'Per Sq cm' },
  { value: 'Display', label: 'Per Display' },
  { value: 'Location', label: 'Per Location' },
  { value: 'Release', label: 'Per Release' },
  { value: 'Annoucment', label: 'Per Announcement' },
  { value: 'Video', label: 'Per Video' },
];

export const TIMELINES = [
  { value: 'Day', label: 'Per Day' },
  { value: 'Week', label: 'Per Week' },
  { value: 'Month', label: 'Per Month' },
  { value: 'One Time', label: 'Per One Time' },
  { value: 'Year', label: 'Per Year' },
];

export const stripCommas = (value) => (typeof value === 'string' ? value.replace(/,/g, '') : value);
export const toAmount = (value) => Number(stripCommas(value ?? '')) || 0;
const withCommas = (value) =>
  isBlank(value) || Number.isNaN(Number(stripCommas(value)))
    ? ''
    : Number(stripCommas(value)).toLocaleString('en-IN', { maximumFractionDigits: 2 });

export const pricePerDay = (price, timeline) => {
  if (timeline === 'Day') return price;
  if (timeline === 'Week') return Number(price) / 7;
  if (timeline === 'Month') return Number(price) / 30;
  if (timeline === 'Year') return Number(price) / 365;
  return undefined;
};

export const text = (message) => z.preprocess((v) => String(v ?? ''), z.string().min(1, message));
export const price = (label) =>
  z
    .preprocess((v) => String(v ?? ''), z.string().min(1, `${label} is required`))
    .refine((v) => Number.parseFloat(v.replace(/,/g, '')) > 0, `${label} cannot be zero`);
export const atLeastOne = (label) =>
  z.preprocess(
    (v) => Number(stripCommas(v ?? '')),
    z.number({ message: `${label} must be greater than 0` }).min(1, `${label} must be greater than 0`),
  );

export const hsnRule = z
  .preprocess(
    (v) => String(v ?? '').trim(),
    z.string().regex(/^\d{4}$|^\d{6}$|^\d{8}$/, 'HSN must be 4, 6, or 8 digits'),
  )
  .refine((v) => !/^0+$/.test(v), 'HSN cannot be all zeros');

// PAN India needs no state, city or landmark.
export const locationRule = z
  .object({
    region: z.any(),
    state: z.any(),
    city: z.any(),
    landmark: z.any(),
  })
  .superRefine((geo, ctx) => {
    const need = (key, label) => {
      if (isBlank(geo[key])) {
        ctx.addIssue({ code: 'custom', path: [key], message: `${label} is required` });
      }
    };
    need('region', 'Region');
    if (geo.region === PAN_INDIA) return;
    need('state', 'State');
    need('city', 'City');
    need('landmark', 'Landmark');
  });

/** Whole number with commas on screen, saved without them. */
export const NumberField = ({
  control,
  name,
  label,
  placeholder,
  suffix,
  isMoney,
  allowsDecimals,
  disabled,
  problem,
  onValue,
}) => (
  <Controller
    name={name}
    control={control}
    render={({ field, fieldState }) => {
      const error = fieldState.error || (problem && { message: problem });
      return (
        <div className={FIELD}>
          <Label htmlFor={name}>
            {label} <Required />
          </Label>
          <div className="relative">
            <Input
              id={name}
              name={name}
              ref={field.ref}
              inputMode={allowsDecimals ? 'decimal' : 'numeric'}
              autoComplete="off"
              placeholder={placeholder}
              disabled={disabled}
              value={allowsDecimals ? (field.value ?? '') : withCommas(field.value)}
              onBlur={field.onBlur}
              onChange={(e) => {
                const [whole, ...rest] = e.target.value.split('.');
                let next = whole.replace(/\D/g, '').replace(/^0+(?=\d)/, '');
                if (allowsDecimals && rest.length) next += `.${rest.join('').replace(/\D/g, '')}`;
                field.onChange(next);
                onValue?.(next);
              }}
              className={cn(suffix && 'pr-20', isMoney && 'pr-10', error && 'border-red-500')}
            />
            {isMoney && (
              <img
                src={bxitoken}
                alt="Trade Credits"
                className="pointer-events-none absolute right-3 top-1/2 h-5 w-5 -translate-y-1/2"
              />
            )}
            {suffix && (
              <span className="pointer-events-none absolute right-3 top-1/2 max-w-[64px] -translate-y-1/2 truncate text-[13px] font-medium text-[#334155]">
                {suffix}
              </span>
            )}
          </div>
          <Problem error={error} />
        </div>
      );
    }}
  />
);

/** Radix can report an empty value while its options load, so empty picks are ignored. */
export const PickField = ({ control, name, label, placeholder, options, disabled, onPick }) => (
  <Controller
    name={name}
    control={control}
    render={({ field, fieldState }) => (
      <div className={FIELD}>
        <Label htmlFor={name}>
          {label} <Required />
        </Label>
        <Select
          value={isBlank(field.value) ? '' : String(field.value)}
          disabled={disabled}
          onValueChange={(value) => {
            if (!value) return;
            field.onChange(value);
            onPick?.(value);
          }}
        >
          <SelectTrigger id={name} className={fieldState.error ? 'border-red-500' : ''}>
            <SelectValue placeholder={placeholder} />
          </SelectTrigger>
          <SelectContent>
            {options.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Problem error={fieldState.error} />
      </div>
    )}
  />
);

/** HSN and GST, side by side in the price grid. */
export const TaxFields = ({ control, errors }) => (
  <>
    <div className={FIELD}>
      <Label htmlFor="hsn">
        HSN <Required />
      </Label>
      <Controller
        name="mediaVariation.HSN"
        control={control}
        render={({ field }) => (
          <Input
            id="hsn"
            ref={field.ref}
            inputMode="numeric"
            maxLength={8}
            placeholder="998346"
            value={field.value ?? ''}
            onBlur={field.onBlur}
            onChange={(e) => field.onChange(e.target.value.replace(/\D/g, ''))}
            className={errors.HSN ? 'border-red-500' : ''}
          />
        )}
      />
      <Problem error={errors.HSN} />
    </div>
    <FixedField label="GST" value={`${MEDIA_GST_RATE}%`} />
  </>
);

export const LocationCard = ({ control, register, setValue, geo, errors }) => {
  const cities = geo.state
    ? buildCitySelectOptions(getCitiesForState(geo.state, StateData), geo.city).map((name) => ({
        value: name,
        label: name,
      }))
    : [];
  const pickRegion = (region) => {
    setValue('GeographicalData.region', region, { shouldValidate: true, shouldDirty: true });
    ['state', 'city', 'landmark'].forEach((key) => setValue(`GeographicalData.${key}`, ''));
  };
  return (
    <FormCard
      icon={MapPin}
      title="Location"
      desc="Where in India this media can be seen."
    >
      <ChipField
        label="Region"
        options={REGIONS.map((value) => ({ value, label: value.trim() }))}
        value={REGIONS.find((value) => value.trim() === String(geo.region ?? '').trim())}
        error={errors.region}
        onPick={pickRegion}
      />
      {geo.region === PAN_INDIA ? (
        <p className="text-[13px] leading-5 text-[#334155]">
          PAN India covers every state, so State, City and Landmark are not needed.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <PickField
            control={control}
            name="GeographicalData.state"
            label="State"
            placeholder="Select state"
            options={STATES.map((name) => ({ value: name, label: name }))}
            onPick={() => setValue('GeographicalData.city', '')}
          />
          <PickField
            control={control}
            name="GeographicalData.city"
            label="City"
            placeholder={geo.state ? 'Select city' : 'Select state first'}
            options={cities}
            disabled={!geo.state}
          />
          <div className={FIELD}>
            <Label htmlFor="landmark">
              Landmark <Required />
            </Label>
            <Input
              id="landmark"
              placeholder="Eg. Juhu"
              {...register('GeographicalData.landmark')}
              onKeyDown={blockLeadingSpace}
              className={errors.landmark ? 'border-red-500' : ''}
            />
            <Problem error={errors.landmark} />
          </div>
        </div>
      )}
    </FormCard>
  );
};

/** What is still missing in the location, in words. */
export const missingLocation = (geo) => [
  isBlank(geo.region) && 'Region',
  ...(geo.region === PAN_INDIA
    ? []
    : [
        isBlank(geo.state) && 'State',
        isBlank(geo.city) && 'City',
        isBlank(geo.landmark) && 'Landmark',
      ]),
];
