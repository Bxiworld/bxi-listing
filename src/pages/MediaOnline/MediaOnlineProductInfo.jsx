import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useFieldArray, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { CalendarClock, IndianRupee, MonitorPlay } from 'lucide-react';
import { FormCard, FormGroup, InfoTip } from '../../components/ListingFormParts';
import ListingPreviewCard from '../../components/ListingPreviewCard';
import MediaAdditionalCost from '../../components/MediaAdditionalCost';
import {
  ChipField,
  FIELD,
  FeaturesCard,
  FixedField,
  FormLoading,
  Problem,
  RemarksCard,
  Required,
  StepActions,
  TagsCard,
  blockLeadingSpace,
  confirmCancel,
  isBlank,
  missingFeaturesText,
  toFeatureOptions,
  useMediaFeatureRows,
} from '../../components/MediaFormFields';
import {
  LocationCard,
  NumberField,
  PickField,
  TIMELINES,
  TaxFields,
  UNITS,
  atLeastOne,
  hsnRule,
  locationRule,
  missingLocation,
  price,
  pricePerDay,
  stripCommas,
  text,
  toAmount,
} from '../../components/MediaPriceFields';
import { Input } from '../../components/ui/input';
import { Label } from '../../components/ui/label';
import {
  AIRPORT_TIMELINE_OPTIONS,
  getMediaListingProfile,
  isTirupatiAirportSubcategory,
} from '../../config/mediaListingProfiles';
import { useScrollToTopOnStepEnter } from '../../hooks/useScrollToTopOnStepEnter';
import { cn } from '../../lib/utils';
import api from '../../utils/api';
import { getApiErrorMessage } from '../../utils/apiError';
import { listingGstCoerceNumberZodSchema, MEDIA_GST_RATE } from '../../utils/gstOptions';
import { buildMediaOnlineGeneralInfoPath } from '../../utils/mediaOnlineListingPaths';
import { Stepper } from '../AddProduct/AddProductSteps';
import { useUpdateProductQuery } from './ProductHooksQuery';

/** Older subcategories with their own rules: priced per screen per week, and per month. */
const MULTIPLEX_SUBCATEGORY_ID = '643cda0c53068696706e3951';
const MONTHLY_SUBCATEGORY_ID = '65029534eaa5251874e8c6b4';

const TIMESLOTS = [10, 20, 30, 40, 50, 60];
const AD_TYPES = [
  'Specific',
  'Position',
  'Main area',
  'Lobby',
  'Foyer',
  'Wall area',
  'Washrooms',
  'Billing counter',
  'Passage',
  'On screen',
  'On Air',
  'Other',
];

const NUMBER_KEYS = [
  'PricePerUnit',
  'DiscountedPrice',
  'minOrderQuantityunit',
  'maxOrderQuantityunit',
  'minOrderQuantitytimeline',
  'maxOrderQuantitytimeline',
];

const airportTimeline = (value) => {
  const text = String(value ?? '').trim();
  return AIRPORT_TIMELINE_OPTIONS.some((option) => option.value === text) ? text : '';
};

const timelineWord = (timeline) => (timeline === 'One Time' ? 'One time' : timeline || '—');

const buildSchema = ({ isMultiplexSub, isAirport }) =>
  z.object({
    medianame: isMultiplexSub ? z.any() : text('Media Name is required'),
    offerningbrandat: isMultiplexSub ? z.any() : text('This field is required'),
    multiplexScreenName: isMultiplexSub ? text('This field is required') : z.any(),
    loopTimeSeconds: z.any().optional(),
    mediaVariation: z.object({
      location: text('Ad Type is required'),
      unit: text('Unit is required'),
      Timeline: text('Timeline is required'),
      repetition: z.any(),
      dimensionSize: z.any(),
      PricePerUnit: price('Price'),
      DiscountedPrice: price('Discounted price'),
      GST: listingGstCoerceNumberZodSchema(),
      HSN: hsnRule,
      minOrderQuantityunit: isMultiplexSub
        ? z.any()
        : atLeastOne(isAirport ? 'Total quantity' : 'Min order quantity'),
      maxOrderQuantityunit:
        isMultiplexSub || isAirport ? z.any() : atLeastOne('Max order quantity'),
      minOrderQuantitytimeline: atLeastOne('Min order timeline'),
      maxOrderQuantitytimeline: atLeastOne('Max order timeline'),
      seatingCapacity: z.any(),
      maxTimeslotSeconds: atLeastOne('Timeslot'),
      minTimeslotSeconds: atLeastOne('Timeslot'),
    }),
    GeographicalData: locationRule,
  });

const MediaProductInfo = () => {
  useScrollToTopOnStepEnter();
  const { id: ProductId } = useParams();
  const navigate = useNavigate();
  const [product, setProduct] = useState(null);
  const [fetchError, setFetchError] = useState(null);
  const [items, setItems] = useState([]);
  const [remarks, setRemarks] = useState([]);
  const [tags, setTags] = useState([]);
  const featureRows = useMediaFeatureRows();
  const { mutate: updateProduct, isPending: isSubmitting } = useUpdateProductQuery();

  const profile = useMemo(() => getMediaListingProfile(product || {}), [product]);
  const isMultiplexSub = product?.ProductSubCategory === MULTIPLEX_SUBCATEGORY_ID;
  const isMonthlySub = product?.ProductSubCategory === MONTHLY_SUBCATEGORY_ID;
  const isAirport = profile.key === 'airport';
  const hasFixedSpotUnit = ['television', 'otherMedia', 'radio'].includes(profile.key);
  const hasLoopTime = isAirport && profile.loopTimeField;

  const {
    register,
    handleSubmit,
    setValue,
    getValues,
    watch,
    control,
    setError,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(buildSchema({ isMultiplexSub, isAirport })),
    defaultValues: { mediaVariation: { GST: Number(MEDIA_GST_RATE) } },
  });

  const {
    fields: otherCosts,
    append: addOtherCost,
    remove: removeOtherCost,
    update: updateOtherCost,
    replace: replaceOtherCosts,
  } = useFieldArray({ control, name: 'Othercost' });

  const values = watch();
  const media = values.mediaVariation || {};
  const geo = values.GeographicalData || {};
  const mediaErrors = errors.mediaVariation || {};
  const geoErrors = errors.GeographicalData || {};

  const setMedia = (key, value, options) => setValue(`mediaVariation.${key}`, value, options);
  const pickMedia = (key, value) =>
    setMedia(key, value, { shouldValidate: true, shouldDirty: true });

  const fillForm = (data) => {
    const saved = data.mediaVariation || {};
    const kind = getMediaListingProfile(data);
    setValue('medianame', String(data.medianame ?? data.ProductName ?? '').trim());
    setTags(data.tags || []);
    setItems(data.ProductFeatures || []);
    setRemarks(data.OtherInformationBuyerMustKnowOrRemarks || []);
    replaceOtherCosts(
      (data.OtherCost || [])
        .filter(Boolean)
        .map((cost) => ({ ...cost, AdCostGST: Number(MEDIA_GST_RATE) })),
    );

    setValue('offerningbrandat', data.offerningbrandat);
    setValue('multiplexScreenName', data.multiplexScreenName);
    setValue('loopTimeSeconds', data.loopTimeSeconds ?? data.loopTimeMinutes ?? '');
    [
      'location',
      'repetition',
      'dimensionSize',
      'HSN',
      'seatingCapacity',
      'minTimeslotSeconds',
      'maxTimeslotSeconds',
      ...NUMBER_KEYS,
    ].forEach((key) => setMedia(key, saved[key]));
    setMedia('GST', Number(MEDIA_GST_RATE));

    let unit = String(saved.unit ?? '').trim();
    let timeline = saved.Timeline;
    if (['television', 'otherMedia', 'radio'].includes(kind.key)) {
      unit = 'Spot';
      timeline = 'Day';
    } else if (kind.key === 'airport') {
      unit = 'Screen';
      timeline = 'Days';
      const total = saved.maxOrderQuantityunit ?? saved.minOrderQuantityunit;
      setMedia('minOrderQuantityunit', total);
      setMedia('maxOrderQuantityunit', total);
      const min = airportTimeline(saved.minOrderQuantitytimeline);
      const max = airportTimeline(saved.maxOrderQuantitytimeline);
      setMedia('minOrderQuantitytimeline', min);
      setMedia('maxOrderQuantitytimeline', Number(max) < Number(min) ? min : max);
    } else if (data.ProductSubCategory === MULTIPLEX_SUBCATEGORY_ID) {
      unit = 'Screen';
      timeline = 'Week';
      if (!data.offerningbrandat) setValue('offerningbrandat', 'BMP');
    } else if (data.ProductSubCategory === MONTHLY_SUBCATEGORY_ID) {
      timeline = 'Month';
    }
    setMedia('unit', unit);
    setMedia('Timeline', timeline);

    if (isTirupatiAirportSubcategory(data)) {
      setMedia('minOrderQuantityunit', 1);
      setMedia('maxOrderQuantityunit', 1);
    }

    ['region', 'state', 'city', 'landmark'].forEach((key) =>
      setValue(`GeographicalData.${key}`, data.GeographicalData?.[key]),
    );
  };

  useEffect(() => {
    let isCurrent = true;
    const loadProduct = async () => {
      try {
        const response = await api.get(`product/get_product_byId/${ProductId}`);
        const data = response?.data ?? response;
        if (!isCurrent) return;
        // Pages after this one read the media type from storage.
        ['mediaJourney', 'mediaCategory'].forEach((key) => {
          if (!data?.[key]) return;
          sessionStorage.setItem(key, data[key]);
          localStorage.setItem(key, data[key]);
        });
        fillForm(data);
        setProduct(data);
      } catch {
        if (isCurrent) setFetchError('Failed to load product data. Please try again.');
      }
    };
    if (ProductId) void loadProduct();
    return () => {
      isCurrent = false;
    };
  }, [ProductId]);

  const adTypes = useMemo(() => {
    const names = (profile.adTypeOptions || AD_TYPES).slice();
    if (media.location && !names.includes(media.location)) names.push(media.location);
    return names.sort((a, b) => a.localeCompare(b)).map((name) => ({ value: name, label: name }));
  }, [profile.adTypeOptions, media.location]);

  const units = useMemo(() => {
    const choices = profile.unitOptions?.length ? profile.unitOptions : UNITS;
    return media.unit && !choices.some((option) => option.value === media.unit)
      ? [...choices, { value: media.unit, label: media.unit }]
      : choices;
  }, [profile.unitOptions, media.unit]);

  const timeslots = useMemo(() => {
    const seconds = profile.key === 'multiplex' ? TIMESLOTS.filter((s) => s >= 60) : TIMESLOTS;
    const saved = [media.minTimeslotSeconds, media.maxTimeslotSeconds].map(Number);
    return [...new Set([...seconds, ...saved.filter((s) => s > 0)])]
      .sort((a, b) => a - b)
      .map((s) => ({ value: s, label: String(s) }));
  }, [profile.key, media.minTimeslotSeconds, media.maxTimeslotSeconds]);

  const pickMinTimeslot = (seconds) => {
    pickMedia('minTimeslotSeconds', seconds);
    // Most media sell one slot length. The rest only need a max that is not below the min.
    if (profile.syncTimeslots || Number(media.maxTimeslotSeconds) < seconds) {
      pickMedia('maxTimeslotSeconds', seconds);
    }
  };

  const pickAirportMinTimeline = (days) => {
    pickMedia('minOrderQuantitytimeline', days);
    const max = Number(media.maxOrderQuantitytimeline);
    if (max > 0 && max < Number(days)) pickMedia('maxOrderQuantitytimeline', days);
  };

  const saveProduct = (data) => {
    const mediaData = data.mediaVariation;
    const fail = (field, message) => {
      setError(field, { type: 'custom', message });
      toast.error(message);
    };

    if (isMultiplexSub) {
      setMedia('MaxOrderQuantity', '1');
      setMedia('MinOrderQuantity', '1');
    }
    if (isMonthlySub) {
      const quantity = stripCommas(getValues('mediaVariation.minOrderQuantityunit'));
      setMedia('MaxOrderQuantity', quantity);
      setMedia('MinOrderQuantity', quantity);
      setMedia('maxOrderQuantityunit', quantity);
      mediaData.maxOrderQuantityunit = Number(quantity);
    }

    const variation = { ...getValues('mediaVariation') };
    NUMBER_KEYS.forEach((key) => {
      variation[key] = stripCommas(variation[key]);
    });
    if (profile.syncTimeslots) {
      variation.minTimeslotSeconds = Number(variation.minTimeslotSeconds) || 0;
      variation.maxTimeslotSeconds = variation.minTimeslotSeconds;
    } else if (mediaData.maxTimeslotSeconds < mediaData.minTimeslotSeconds) {
      fail(
        'mediaVariation.maxTimeslotSeconds',
        'Max timeslot cannot be less than min timeslot',
      );
      return;
    }

    let loopTime = {};
    if (hasLoopTime) {
      const seconds = Math.round(Number(String(getValues('loopTimeSeconds') ?? '').trim()));
      if (!Number.isFinite(seconds) || seconds < 10) {
        fail('loopTimeSeconds', 'Loop time must be a whole number of at least 10 seconds');
        return;
      }
      loopTime = { loopTimeSeconds: seconds, loopTimeMinutes: seconds };
    }

    if (isAirport) {
      for (const [key, label] of [
        ['minOrderQuantitytimeline', 'Min'],
        ['maxOrderQuantitytimeline', 'Max'],
      ]) {
        if (!airportTimeline(variation[key])) {
          fail(`mediaVariation.${key}`, `${label} Order Timeline must be 10, 20 or 30 Days`);
          return;
        }
      }
      variation.minOrderQuantityunit = mediaData.minOrderQuantityunit;
      variation.maxOrderQuantityunit = mediaData.minOrderQuantityunit;
    } else if (
      !isMultiplexSub &&
      mediaData.minOrderQuantityunit > mediaData.maxOrderQuantityunit
    ) {
      fail(
        'mediaVariation.maxOrderQuantityunit',
        'Max Order Quantity can not be less than Min Order Quantity',
      );
      return;
    }
    if (mediaData.minOrderQuantitytimeline > mediaData.maxOrderQuantitytimeline) {
      fail(
        'mediaVariation.maxOrderQuantitytimeline',
        'Max Order Timeline can not be less than Min Order Timeline',
      );
      return;
    }
    if (toAmount(mediaData.DiscountedPrice) > toAmount(mediaData.PricePerUnit)) {
      fail(
        'mediaVariation.DiscountedPrice',
        'Discounted Price can not be greater than Price Per Unit',
      );
      return;
    }

    updateProduct(
      {
        ...data,
        id: ProductId,
        ...loopTime,
        OtherCost: otherCosts,
        ProductFeatures: items,
        GeographicalData: {
          region: getValues('GeographicalData.region'),
          state: getValues('GeographicalData.state'),
          city: getValues('GeographicalData.city'),
          landmark: getValues('GeographicalData.landmark'),
        },
        ProductsVariantions: [variation],
        OtherInformationBuyerMustKnowOrRemarks: remarks,
        mediaVariation: variation,
        ProductUploadStatus: 'productinformation',
        ListingType: 'Media',
        tags,
        DiscountePricePerDay: Math.round(
          Number(pricePerDay(variation.DiscountedPrice, variation.Timeline)),
        ),
      },
      {
        onSuccess: (response) => {
          if (response.status === 200) void navigate(`/mediaonline/tech-info/${ProductId}`);
        },
        onError: (error) =>
          toast.error(getApiErrorMessage(error, 'Could not save. Please try again.')),
      },
    );
  };

  if (fetchError || !product) {
    return <FormLoading error={fetchError} />;
  }

  const mrp = toAmount(media.PricePerUnit);
  const offer = toAmount(media.DiscountedPrice);
  const discount = mrp && offer && offer < mrp ? Math.round(((mrp - offer) / mrp) * 100) : 0;
  const mrpLabel = isMultiplexSub ? 'Rate / Screen / Week' : 'MRP (Excl of GST)';
  const showsUnitQuantity = !isMultiplexSub;
  const timelineSuffix = isAirport ? 'Days' : timelineWord(media.Timeline);

  const stillNeeded = [
    ...(isMultiplexSub
      ? [isBlank(values.multiplexScreenName) && 'Screen Name']
      : [
          isBlank(values.medianame) && 'Media Name',
          isBlank(values.offerningbrandat) && 'Offering this branding at',
        ]),
    isBlank(media.location) && 'Ad Type',
    profile.dimensionRequired && isBlank(media.dimensionSize) && profile.dimensionLabel,
    profile.repetitionRequired && isBlank(media.repetition) && 'Repetition',
    isBlank(media.unit) && 'Unit',
    isBlank(media.Timeline) && 'Timeline',
    !mrp && (isMultiplexSub ? 'Rate' : 'MRP'),
    !offer && 'Discounted MRP',
    isBlank(media.HSN) && 'HSN',
    showsUnitQuantity &&
      (!toAmount(media.minOrderQuantityunit) || !toAmount(media.maxOrderQuantityunit)) &&
      (isAirport ? 'Total quantity' : 'Order QTY'),
    (!toAmount(media.minOrderQuantitytimeline) || !toAmount(media.maxOrderQuantitytimeline)) &&
      'Order Timeline',
    (!toAmount(media.minTimeslotSeconds) || !toAmount(media.maxTimeslotSeconds)) &&
      'Order Timeslot',
    hasLoopTime && isBlank(values.loopTimeSeconds) && 'Loop time',
    ...missingLocation(geo),
    missingFeaturesText(items),
    tags.length === 0 && 'Tags',
  ].filter(Boolean);

  return (
    <div className="min-h-screen py-4">
      <div className="form-container">
        <div className="stepper-layout">
          <aside className="stepper-rail">
            <Stepper currentStep={2} category="mediaonline" completedSteps={[1]} />
            <ListingPreviewCard
              category="mediaonline"
              name={values.medianame || product.ProductName}
              subtitle={product.ProductSubtitle}
              subcategory={product.ProductSubCategoryName}
              pricing={{ price: offer || mrp, discountPercent: discount }}
            />
          </aside>
          <main className="stepper-content">
            <h2 className="mb-4 font-[Inter] text-xl font-bold tracking-[-0.01em] text-[#0F172A]">
              Media Information
              <InfoTip label="About Media Information">
                Media Information encompasses essential details and specifications about a specific
                media, including its name, description, features, pricing, and other relevant data,
                facilitating informed purchasing decisions for potential buyers.
              </InfoTip>
            </h2>

            <form
              onSubmit={handleSubmit(saveProduct, () =>
                toast.error('Please check the fields marked in red'),
              )}
              className="grid grid-cols-[minmax(0,1fr)] gap-4"
            >
              <FormCard
                icon={MonitorPlay}
                title="About this media"
                desc="What it is called and where the ad will be seen."
              >
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {isMultiplexSub ? (
                    <>
                      <div className={FIELD}>
                        <Label htmlFor="multiplexScreenName">
                          Screen Number / Name / Location <Required />
                        </Label>
                        <Input
                          id="multiplexScreenName"
                          placeholder="Eg, Screen 3 PVR Inorbit Malad"
                          {...register('multiplexScreenName')}
                          onKeyDown={blockLeadingSpace}
                          className={errors.multiplexScreenName ? 'border-red-500' : ''}
                        />
                        <Problem error={errors.multiplexScreenName} />
                      </div>
                      <ChipField
                        label="Offering this Branding at ?"
                        options={['BMP', 'Interval', 'Both'].map((v) => ({ value: v, label: v }))}
                        value={values.offerningbrandat}
                        onPick={(value) => setValue('offerningbrandat', value)}
                      />
                    </>
                  ) : (
                    <>
                      <div className={FIELD}>
                        <Label htmlFor="medianame">
                          Media Name <Required />
                        </Label>
                        <Input
                          id="medianame"
                          placeholder="Eg, Screen 3 PVR Inorbit Malad"
                          {...register('medianame')}
                          onKeyDown={blockLeadingSpace}
                          className={errors.medianame ? 'border-red-500' : ''}
                        />
                        <Problem error={errors.medianame} />
                      </div>
                      <div className={FIELD}>
                        <Label htmlFor="offerningbrandat">
                          Offering this branding at ? <Required />
                        </Label>
                        <Input
                          id="offerningbrandat"
                          placeholder={profile.offeringPlaceholder}
                          {...register('offerningbrandat')}
                          onKeyDown={blockLeadingSpace}
                          className={errors.offerningbrandat ? 'border-red-500' : ''}
                        />
                        <Problem error={errors.offerningbrandat} />
                      </div>
                    </>
                  )}
                </div>

                <ChipField
                  label="Ad Type"
                  options={adTypes}
                  value={media.location}
                  error={mediaErrors.location}
                  onPick={(value) => pickMedia('location', value)}
                />

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className={FIELD}>
                    <Label htmlFor="dimensionSize">
                      {profile.dimensionLabel} {profile.dimensionRequired && <Required />}
                    </Label>
                    <Input
                      id="dimensionSize"
                      placeholder={profile.key === 'radio' ? 'Eg. 30 seconds' : '2048 X 998'}
                      {...register('mediaVariation.dimensionSize')}
                      onKeyDown={blockLeadingSpace}
                    />
                  </div>
                  <div className={FIELD}>
                    <Label htmlFor="repetition">
                      Repetition {profile.repetitionRequired && <Required />}
                    </Label>
                    <Input
                      id="repetition"
                      placeholder="28 Per week"
                      {...register('mediaVariation.repetition')}
                      onKeyDown={blockLeadingSpace}
                    />
                  </div>
                  {isMultiplexSub && (
                    <div className={FIELD}>
                      <Label htmlFor="seatingCapacity">Seating Capacity</Label>
                      <Input
                        id="seatingCapacity"
                        placeholder="256"
                        {...register('mediaVariation.seatingCapacity')}
                        onKeyDown={blockLeadingSpace}
                      />
                    </div>
                  )}
                </div>
              </FormCard>

              <FormCard
                icon={IndianRupee}
                title="Price and order size"
                desc="What buyers pay and how much they can book."
              >
                <FormGroup title="Price and tax" highlight>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {hasFixedSpotUnit || isAirport || isMultiplexSub ? (
                      <FixedField
                        label="Unit"
                        value={hasFixedSpotUnit ? 'Per Spot' : 'Per Screen'}
                      />
                    ) : (
                      <PickField
                        control={control}
                        name="mediaVariation.unit"
                        label="Unit"
                        placeholder="Select unit"
                        options={units}
                      />
                    )}
                    {hasFixedSpotUnit || isMultiplexSub || isMonthlySub ? (
                      <FixedField
                        label="Timeline"
                        value={`Per ${hasFixedSpotUnit ? 'Day' : isMultiplexSub ? 'Week' : 'Month'}`}
                      />
                    ) : (
                      !profile.timelineHidden && (
                        <PickField
                          control={control}
                          name="mediaVariation.Timeline"
                          label="Timeline"
                          placeholder="Select timeline"
                          options={TIMELINES.filter(
                            (option) =>
                              option.value !== 'One Time' || !profile.timelineHideOneTime,
                          )}
                        />
                      )
                    )}
                  </div>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <NumberField
                      control={control}
                      name="mediaVariation.PricePerUnit"
                      label={mrpLabel}
                      placeholder="3000"
                      isMoney
                    />
                    <div>
                      <NumberField
                        control={control}
                        name="mediaVariation.DiscountedPrice"
                        label="Discounted MRP"
                        placeholder="2000"
                        isMoney
                        problem={
                          mrp && offer > mrp ? 'This price cannot be more than the first one.' : ''
                        }
                      />
                      {discount > 0 && (
                        <p className="mt-2 text-[13px] font-semibold text-[#15803D]">
                          Buyers will see {discount}% off
                        </p>
                      )}
                    </div>
                    <TaxFields control={control} errors={mediaErrors} />
                  </div>
                </FormGroup>

                {showsUnitQuantity && (
                  <FormGroup title="Order quantity">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      {isAirport ? (
                        <NumberField
                          control={control}
                          name="mediaVariation.minOrderQuantityunit"
                          label="Total quantity"
                          placeholder="100"
                          suffix={media.unit}
                          onValue={(value) => setMedia('maxOrderQuantityunit', value)}
                        />
                      ) : (
                        <>
                          <NumberField
                            control={control}
                            name="mediaVariation.minOrderQuantityunit"
                            label="Min Order QTY Unit"
                            placeholder="100"
                            suffix={media.unit}
                            onValue={(value) =>
                              isMonthlySub && setMedia('maxOrderQuantityunit', value)
                            }
                          />
                          <NumberField
                            control={control}
                            name="mediaVariation.maxOrderQuantityunit"
                            label="Max Order QTY Unit"
                            placeholder="200"
                            suffix={media.unit}
                            disabled={isMonthlySub}
                            problem={
                              toAmount(media.maxOrderQuantityunit) &&
                              toAmount(media.maxOrderQuantityunit) <
                                toAmount(media.minOrderQuantityunit)
                                ? 'Max cannot be less than Min.'
                                : ''
                            }
                          />
                        </>
                      )}
                    </div>
                  </FormGroup>
                )}

                <FormGroup title="Order timeline">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {isAirport ? (
                      <>
                        <ChipField
                          label="Min Order Timeline"
                          options={AIRPORT_TIMELINE_OPTIONS}
                          value={media.minOrderQuantitytimeline}
                          error={mediaErrors.minOrderQuantitytimeline}
                          onPick={pickAirportMinTimeline}
                        />
                        <ChipField
                          label="Max Order Timeline"
                          options={AIRPORT_TIMELINE_OPTIONS}
                          value={media.maxOrderQuantitytimeline}
                          error={mediaErrors.maxOrderQuantitytimeline}
                          isDisabled={(days) =>
                            Number(days) < Number(media.minOrderQuantitytimeline || 0)
                          }
                          onPick={(days) => pickMedia('maxOrderQuantitytimeline', days)}
                        />
                      </>
                    ) : (
                      <>
                        <NumberField
                          control={control}
                          name="mediaVariation.minOrderQuantitytimeline"
                          label="Min Order QTY Timeline"
                          placeholder="Min"
                          suffix={timelineSuffix}
                        />
                        <NumberField
                          control={control}
                          name="mediaVariation.maxOrderQuantitytimeline"
                          label="Max Order QTY Timeline"
                          placeholder="Max"
                          suffix={timelineSuffix}
                          problem={
                            toAmount(media.maxOrderQuantitytimeline) &&
                            toAmount(media.maxOrderQuantitytimeline) <
                              toAmount(media.minOrderQuantitytimeline)
                              ? 'Max cannot be less than Min.'
                              : ''
                          }
                        />
                      </>
                    )}
                  </div>
                </FormGroup>
              </FormCard>

              <FormCard
                icon={CalendarClock}
                title="Ad timeslot"
                desc="How long one ad runs, in seconds."
              >
                <ChipField
                  label={profile.syncTimeslots ? 'Order Timeslot' : 'Min Order Timeslot'}
                  options={timeslots}
                  suffix="s"
                  value={media.minTimeslotSeconds}
                  error={mediaErrors.minTimeslotSeconds}
                  onPick={pickMinTimeslot}
                />
                {!profile.syncTimeslots && (
                  <ChipField
                    label="Max Order Timeslot"
                    options={timeslots}
                    suffix="s"
                    value={media.maxTimeslotSeconds}
                    error={mediaErrors.maxTimeslotSeconds}
                    isDisabled={(seconds) => seconds < Number(media.minTimeslotSeconds || 0)}
                    onPick={(seconds) => pickMedia('maxTimeslotSeconds', seconds)}
                  />
                )}
                {hasLoopTime && (
                  <div className={cn(FIELD, 'sm:max-w-[50%]')}>
                    <Label htmlFor="loopTimeSeconds">
                      Loop time (seconds) <Required />
                    </Label>
                    <Input
                      id="loopTimeSeconds"
                      type="number"
                      min={10}
                      step={1}
                      placeholder="At least 10"
                      {...register('loopTimeSeconds')}
                      className={errors.loopTimeSeconds ? 'border-red-500' : ''}
                    />
                    <Problem error={errors.loopTimeSeconds} />
                  </div>
                )}
              </FormCard>

              <MediaAdditionalCost
                fixedGst={MEDIA_GST_RATE}
                costs={otherCosts}
                onSave={(cost, index) =>
                  index === null ? addOtherCost(cost) : updateOtherCost(index, cost)
                }
                onRemove={removeOtherCost}
              />

              <LocationCard
                control={control}
                register={register}
                setValue={setValue}
                geo={geo}
                errors={geoErrors}
              />

              <FeaturesCard
                items={items}
                onChange={setItems}
                options={toFeatureOptions(
                  featureRows,
                  items,
                  profile.featureAllowlist,
                  profile.featureBlocklist,
                )}
                hasList={featureRows.length > 0}
              />
              <TagsCard tags={tags} onChange={setTags} />
              <RemarksCard remarks={remarks} onChange={setRemarks} />

              <StepActions
                stillNeeded={stillNeeded}
                isSaving={isSubmitting}
                onBack={() => navigate(buildMediaOnlineGeneralInfoPath(ProductId, product))}
                onCancel={() => confirmCancel(navigate)}
              />
            </form>
          </main>
        </div>
      </div>
    </div>
  );
};

export default MediaProductInfo;
