import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useFieldArray, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { IndianRupee, Megaphone, Newspaper } from 'lucide-react';
import { FormCard, FormGroup } from '../../components/ListingFormParts';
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
  usedFeatureNames,
  withSaved,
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
import MediaStepShell, { LOAD_ERROR, useMediaListing } from '../../components/MediaStepShell';
import { Input } from '../../components/ui/input';
import { Label } from '../../components/ui/label';
import {
  FEATURE_ALLOWLIST_BY_KEY,
  filterOfflineFeatureOptions,
  resolveOfflineBtlProfile,
} from '../../config/mediaListingProfiles';
import { resolveMediaOfflinePrintSubcategoryId } from '../../config/mediaSubcategories';
import { getApiErrorMessage } from '../../utils/apiError';
import { listingGstCoerceNumberZodSchema, MEDIA_GST_RATE } from '../../utils/gstOptions';
import { useUpdateProductQuery } from './ProductHooksQuery';

const NEWSPAPER_SUBCATEGORY_ID = '647713dcb530d22fce1f6c36';
const PRINT_SUBCATEGORY_NAMES = [
  'News Papers / Magazines',
  'Newspaper',
  'Magazines',
  'Flyers',
  'Electricity bills',
  'Boarding Pass',
];
/** Sold one at a time, so there is no order quantity to fill in. */
const ONE_UNIT_SUBCATEGORY_IDS = [
  '643cdf01779bc024c189cf95',
  '643ce635e424a0b8fcbba6d6',
  '643ce648e424a0b8fcbba710',
  '643ce6fce424a0b8fcbbad42',
  '643ce707e424a0b8fcbbad4c',
  '650296faeaa5251874e8c716',
];

const toOptions = (names) => names.map((name) => ({ value: name, label: name }));

const PAGE_TYPES = toOptions(['Full Page', 'Half Page', 'Quarter Page', 'Custom Size']);
const RELEASE_DETAILS = toOptions(['Per Insertion']);
const PRINT_AD_TYPES = toOptions(['Color', 'Black & White']);
const AD_TYPES = toOptions([
  'All Locations',
  'Arrival',
  'Café Wall Branding',
  'Coffee Tables',
  'Concession Counter',
  'Conveyor Belt',
  'Departure',
  'Entry Gate',
  'Exit Gate',
  'Handles of the Bus',
  'Highway',
  'Lobby',
  'Mall Atrium',
  'Near Parking Area',
  'Out Side Airport',
  'Parking Area',
  'Tent Cards',
  'Waiting Area',
  'main road',
  'others',
]);

const FEATURES = [
  'AD Type', 'Audio', 'Average Like', 'Branding', 'Category', 'Cinematic', 'Circulation',
  'Content Creation', 'Contest', 'CPM', 'CPCV', 'Creative', 'CTR', 'Duration', 'Editions',
  'Engagement Rate', 'Event Sponsoring Brand', 'Eyeball Reach', 'Eyeballs', 'Footfall',
  'Frequency', 'Gender Reach', 'Gold', 'Landmark', 'Lead Time', 'Like Time', 'Media Location',
  'Near by', 'No of Seats', 'Occasion', 'Other', 'Platform', 'Placement', 'Platinum', 'Position',
  'Prime Time', 'Property Name', 'Quality', 'Reach', 'Readership', 'Roadblock', 'Screen Type',
  'Silver', 'Sponsor Tags', 'Studio Shift', 'Time Check', 'Time slot', 'Used for', 'Video',
];

const NUMBER_KEYS = [
  'PricePerUnit',
  'DiscountedPrice',
  'minOrderQuantityunit',
  'maxOrderQuantityunit',
  'minOrderQuantitytimeline',
  'maxOrderQuantitytimeline',
];

const firstFilled = (...values) => values.find((value) => !isBlank(value));

/** Which of the offline kinds this listing is. Each kind asks for different fields. */
function getKind(product) {
  const category = String(
    product.mediaCategory || sessionStorage.getItem('mediaCategory') || '',
  ).toLowerCase();
  const journey = String(
    product.mediaJourney || (product.mediaCategory ? '' : sessionStorage.getItem('mediaJourney')) || '',
  ).toLowerCase();
  const isPrint =
    category === 'print' ||
    journey === 'newspaper' ||
    product.ProductSubCategory === NEWSPAPER_SUBCATEGORY_ID ||
    PRINT_SUBCATEGORY_NAMES.includes(product.ProductSubCategoryName) ||
    // Older listings can hold the name where the id belongs.
    PRINT_SUBCATEGORY_NAMES.includes(product.ProductSubCategory);
  const isBtl = !isPrint && (category === 'offlinebtl' || journey === 'btl');
  const btlProfile = isBtl ? resolveOfflineBtlProfile(product) : null;
  return {
    isPrint,
    isBtl,
    btlProfile,
    isOneUnit: ONE_UNIT_SUBCATEGORY_IDS.includes(product.ProductSubCategory),
    needsDimension: btlProfile?.dimensionRequired !== false,
    featureNames:
      (isPrint ? FEATURE_ALLOWLIST_BY_KEY.print : btlProfile?.featureAllowlist) || FEATURES,
  };
}

const buildSchema = ({ isPrint, isOneUnit, needsDimension }) => {
  const forPrint = (rule) => (isPrint ? rule : z.any());
  const notForPrint = (rule) => (isPrint ? z.any() : rule);
  return z.object({
    medianame: text('Media Name is required'),
    offerningbrandat: notForPrint(text('This field is required')),
    adPosition: forPrint(text('Position of the Ad is required')),
    mediaVariation: z.object({
      adType: text('Ad type is required'),
      unit: isPrint || isOneUnit ? z.any() : text('Unit is required'),
      Timeline: text('Timeline is required'),
      repetition: z.any(),
      dimensionSize: needsDimension ? text('Dimension size is required') : z.any(),
      PricePerUnit: price('Price'),
      DiscountedPrice: price('Discounted price'),
      GST: listingGstCoerceNumberZodSchema(),
      HSN: hsnRule,
      minOrderQuantityunit: isPrint || isOneUnit ? z.any() : atLeastOne('Min order quantity'),
      maxOrderQuantityunit: isPrint || isOneUnit ? z.any() : atLeastOne('Max order quantity'),
      minOrderQuantitytimeline: notForPrint(atLeastOne('Min order timeline')),
      maxOrderQuantitytimeline: notForPrint(atLeastOne('Max order timeline')),
      edition: forPrint(text('Edition is required')),
      language: forPrint(text('Language is required')),
      Type: forPrint(text('Type is required')),
      releasedetails: forPrint(text('Release details are required')),
      availableInsertions: forPrint(atLeastOne('Insertions')),
    }),
    GeographicalData: locationRule,
  });
};

/** The saved listing as form values. */
function readForm(product, { isPrint, isBtl, isOneUnit }) {
  const saved = product.mediaVariation || {};
  const variant = product.ProductsVariantions?.[0] || {};
  const read = (...keys) =>
    String(firstFilled(...keys.map((k) => saved[k]), ...keys.map((k) => variant[k])) ?? '').trim();

  const media = {
    adType: read('adType') || String(product.adType ?? '').trim(),
    location: saved.location,
    unit: isBtl ? 'Unit' : saved.unit,
    Timeline: isPrint || isBtl ? 'Day' : saved.Timeline || 'Day',
    repetition: saved.repetition,
    dimensionSize: saved.dimensionSize,
    HSN: saved.HSN,
    GST: Number(MEDIA_GST_RATE),
    minTimeslotSeconds: saved.minTimeslotSeconds,
    maxTimeslotSeconds: saved.maxTimeslotSeconds,
    PricePerUnit: saved.PricePerUnit,
    DiscountedPrice: saved.DiscountedPrice,
  };
  NUMBER_KEYS.slice(2).forEach((key) => {
    media[key] = isPrint ? saved[key] : firstFilled(saved[key], '1');
  });
  if (isOneUnit) {
    media.minOrderQuantityunit = '1';
    media.maxOrderQuantityunit = '1';
  }
  if (isPrint) {
    media.edition = read('edition') || read('editionLanguage');
    media.language = read('language');
    media.Type = read('Type', 'type');
    media.releasedetails = read('releasedetails', 'releaseDetails');
    media.availableInsertions = read('availableInsertions', 'minOrderQuantityunit') || '1';
  }
  // A listing with no price yet can come back as 0, which is not a price.
  ['PricePerUnit', 'DiscountedPrice'].forEach((key) => {
    if (!toAmount(media[key])) media[key] = '';
  });

  return {
    medianame: String(product.medianame ?? product.ProductName ?? '').trim(),
    offerningbrandat: product.offerningbrandat,
    adPosition: product.adPosition,
    mediaVariation: media,
    GeographicalData: {
      region: product.GeographicalData?.region,
      state: product.GeographicalData?.state,
      city: product.GeographicalData?.city,
      landmark: product.GeographicalData?.landmark,
    },
    Othercost: (product.OtherCost || [])
      .filter(Boolean)
      .map((cost) => ({ ...cost, AdCostGST: Number(MEDIA_GST_RATE) })),
  };
}

const EditMediaInfo = ({ product }) => {
  const navigate = useNavigate();
  const [kind] = useState(() => getKind(product));
  const { isPrint, isBtl, isOneUnit, btlProfile, needsDimension } = kind;
  const [items, setItems] = useState(product.ProductFeatures || []);
  const [remarks, setRemarks] = useState(product.OtherInformationBuyerMustKnowOrRemarks || []);
  const [tags, setTags] = useState(product.tags || []);
  const { mutate: updateProduct, isPending } = useUpdateProductQuery();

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
    resolver: zodResolver(buildSchema(kind)),
    defaultValues: readForm(product, kind),
  });
  const {
    fields: otherCosts,
    append: addOtherCost,
    remove: removeOtherCost,
    update: updateOtherCost,
  } = useFieldArray({ control, name: 'Othercost' });

  const values = watch();
  const media = values.mediaVariation;
  const geo = values.GeographicalData || {};
  const mediaErrors = errors.mediaVariation || {};
  const mrp = toAmount(media.PricePerUnit);
  const offer = toAmount(media.DiscountedPrice);
  const discount = mrp && offer && offer < mrp ? Math.round(((mrp - offer) / mrp) * 100) : 0;
  const hasUnitQuantity = !isPrint && !isOneUnit;

  const pickMedia = (key, value) =>
    setValue(`mediaVariation.${key}`, value, { shouldValidate: true, shouldDirty: true });

  /** An input kept in the form under `name`, which is also its id. */
  const field = (name, label, { required = true, ...props }) => {
    const [key, child] = name.split('.');
    const error = child ? errors[key]?.[child] : errors[key];
    return (
      <div className={FIELD}>
        <Label htmlFor={name}>
          {label} {required && <Required />}
        </Label>
        <Input
          id={name}
          {...register(name)}
          onKeyDown={blockLeadingSpace}
          className={error ? 'border-red-500' : ''}
          {...props}
        />
        <Problem error={error} />
      </div>
    );
  };

  const save = (data) => {
    const fail = (key, message) => {
      setError(`mediaVariation.${key}`, { type: 'custom', message });
      toast.error(message);
    };
    const checked = data.mediaVariation;
    if (hasUnitQuantity && checked.minOrderQuantityunit > checked.maxOrderQuantityunit) {
      fail('maxOrderQuantityunit', 'Max Order Quantity can not be less than Min Order Quantity');
      return;
    }
    if (!isPrint && checked.minOrderQuantitytimeline > checked.maxOrderQuantitytimeline) {
      fail('maxOrderQuantitytimeline', 'Max Order Timeline can not be less than Min Order Timeline');
      return;
    }
    if (offer > mrp) {
      fail('DiscountedPrice', 'Discounted Price can not be greater than Price Per Unit');
      return;
    }

    const variation = { ...getValues('mediaVariation') };
    NUMBER_KEYS.forEach((key) => {
      variation[key] = stripCommas(variation[key]);
    });
    if (isPrint) {
      variation.maxOrderQuantityunit = '1';
      variation.maxOrderQuantitytimeline = '1';
      variation.MinOrderQuantity = '1';
    }
    if (isOneUnit) {
      variation.MinOrderQuantity = '1';
      variation.MaxOrderQuantity = '1';
    }

    updateProduct(
      {
        ...data,
        id: product._id,
        ProductSubCategory: resolveMediaOfflinePrintSubcategoryId(
          product.ProductSubCategory,
          product.ProductSubCategoryName,
        ),
        ProductSubCategoryName: product.ProductSubCategoryName,
        OtherCost: otherCosts,
        GeographicalData: getValues('GeographicalData'),
        ProductFeatures: items,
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
          if (response.status === 200) void navigate(`/mediaoffline/tech-info/${product._id}`);
        },
        onError: (error) =>
          toast.error(getApiErrorMessage(error, 'Could not save. Please try again.')),
      },
    );
  };

  const stillNeeded = [
    isBlank(values.medianame) && 'Media Name',
    ...(isPrint
      ? [
          isBlank(values.adPosition) && 'Position of the Ad',
          isBlank(media.edition) && 'Edition',
          isBlank(media.language) && 'Language',
          isBlank(media.Type) && 'Type',
          isBlank(media.releasedetails) && 'Release Details',
          !toAmount(media.availableInsertions) && 'Insertions',
        ]
      : [isBlank(values.offerningbrandat) && 'Offering this branding at']),
    isBlank(media.adType) && 'Ad Type',
    needsDimension && isBlank(media.dimensionSize) && 'Dimension Size',
    hasUnitQuantity && isBlank(media.unit) && 'Unit',
    !mrp && (isPrint ? 'Price per insertion' : 'MRP'),
    !offer && (isPrint ? 'Discounted price' : 'Discounted MRP'),
    isBlank(media.HSN) && 'HSN',
    isBlank(media.GST) && 'GST',
    hasUnitQuantity &&
      (!toAmount(media.minOrderQuantityunit) || !toAmount(media.maxOrderQuantityunit)) &&
      'Order QTY',
    !isPrint &&
      (!toAmount(media.minOrderQuantitytimeline) || !toAmount(media.maxOrderQuantitytimeline)) &&
      'Order Timeline',
    ...missingLocation(geo),
    missingFeaturesText(items),
    tags.length === 0 && 'Tags',
  ].filter(Boolean);

  const maxProblem = (min, max) =>
    toAmount(max) && toAmount(max) < toAmount(min) ? 'Max cannot be less than Min.' : '';

  return (
    <MediaStepShell
      category="mediaoffline"
      step={2}
      title="Media Information"
      info="Media Information encompasses essential details and specifications about a specific media, including its name, description, features, pricing, and other relevant data, facilitating informed purchasing decisions for potential buyers."
      product={{ ...product, ProductName: values.medianame || product.ProductName }}
      pricing={{ price: offer || mrp, discountPercent: discount }}
    >
      <form
        onSubmit={handleSubmit(save, () => toast.error('Please check the fields marked in red'))}
        className="grid grid-cols-[minmax(0,1fr)] gap-4"
      >
        <FormCard
          icon={isPrint ? Newspaper : Megaphone}
          title="About this media"
          desc="What it is called and where the ad will be seen."
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {field('medianame', 'Media Name', { placeholder: 'Eg. Khushi Advertising' })}
            {isPrint
              ? field('adPosition', 'Position of the Ad ?', {
                  placeholder: 'Cover Page, Left Side, Right Side',
                })
              : field('offerningbrandat', 'Offering this branding at ?', {
                  placeholder:
                    btlProfile?.offeringPlaceholder || 'Pan India national TV during morning show',
                })}
            {isPrint && (
              <>
                {field('mediaVariation.edition', 'Edition', { placeholder: 'Mumbai' })}
                {field('mediaVariation.language', 'Language', { placeholder: 'English' })}
              </>
            )}
          </div>

          {isPrint && (
            <ChipField
              label="Type"
              options={withSaved(PAGE_TYPES, media.Type)}
              value={media.Type}
              error={mediaErrors.Type}
              onPick={(value) => pickMedia('Type', value)}
            />
          )}
          <ChipField
            label="Ad Type"
            options={withSaved(isPrint ? PRINT_AD_TYPES : AD_TYPES, media.adType)}
            value={media.adType}
            error={mediaErrors.adType}
            onPick={(value) => pickMedia('adType', value)}
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {field('mediaVariation.dimensionSize', 'Dimension Size', {
              required: needsDimension,
              placeholder: '2048 X 998',
            })}
            {!isPrint &&
              !isBtl &&
              field('mediaVariation.repetition', 'Repetition Of Ads', {
                required: false,
                placeholder: '28 Per week',
              })}
          </div>
        </FormCard>

        <FormCard
          icon={IndianRupee}
          title={isPrint ? 'Price and insertions' : 'Price and order size'}
          desc="What buyers pay and how much they can book."
        >
          <FormGroup title="Price and tax" highlight>
            {!isPrint && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {isBtl && <FixedField label="Unit" value="Per Unit" />}
                {!isBtl && !isOneUnit && (
                  <PickField
                    control={control}
                    name="mediaVariation.unit"
                    label="Unit"
                    placeholder="Select unit"
                    options={withSaved(UNITS, media.unit)}
                  />
                )}
                {isBtl ? (
                  <FixedField label="Timeline" value="Per Day" />
                ) : (
                  <PickField
                    control={control}
                    name="mediaVariation.Timeline"
                    label="Timeline"
                    placeholder="Select timeline"
                    options={TIMELINES}
                  />
                )}
              </div>
            )}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <NumberField
                control={control}
                name="mediaVariation.PricePerUnit"
                label={isPrint ? 'Price per insertion' : 'MRP (Excl of GST)'}
                placeholder="3000"
                isMoney
                allowsDecimals={isPrint}
              />
              <div>
                <NumberField
                  control={control}
                  name="mediaVariation.DiscountedPrice"
                  label={isPrint ? 'Discounted price' : 'Discounted MRP'}
                  placeholder="2000"
                  isMoney
                  allowsDecimals={isPrint}
                  problem={mrp && offer > mrp ? 'This price cannot be more than the first one.' : ''}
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

          {isPrint && (
            <FormGroup title="Insertions">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <ChipField
                  label="Release Details"
                  options={withSaved(RELEASE_DETAILS, media.releasedetails)}
                  value={media.releasedetails}
                  error={mediaErrors.releasedetails}
                  onPick={(value) => pickMedia('releasedetails', value)}
                />
                <NumberField
                  control={control}
                  name="mediaVariation.availableInsertions"
                  label="No. of insertions available"
                  placeholder="28"
                />
              </div>
            </FormGroup>
          )}

          {hasUnitQuantity && (
            <FormGroup title="Order quantity">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <NumberField
                  control={control}
                  name="mediaVariation.minOrderQuantityunit"
                  label="Min Order QTY Unit"
                  placeholder="100"
                  suffix={media.unit}
                />
                <NumberField
                  control={control}
                  name="mediaVariation.maxOrderQuantityunit"
                  label="Max Order QTY Unit"
                  placeholder="200"
                  suffix={media.unit}
                  problem={maxProblem(media.minOrderQuantityunit, media.maxOrderQuantityunit)}
                />
              </div>
            </FormGroup>
          )}

          {!isPrint && (
            <FormGroup title="Order timeline">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <NumberField
                  control={control}
                  name="mediaVariation.minOrderQuantitytimeline"
                  label="Min Order QTY Timeline"
                  placeholder="Min"
                  suffix={media.Timeline}
                />
                <NumberField
                  control={control}
                  name="mediaVariation.maxOrderQuantitytimeline"
                  label="Max Order QTY Timeline"
                  placeholder="Max"
                  suffix={media.Timeline}
                  problem={maxProblem(
                    media.minOrderQuantitytimeline,
                    media.maxOrderQuantitytimeline,
                  )}
                />
              </div>
            </FormGroup>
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
          errors={errors.GeographicalData || {}}
        />

        <FeaturesCard
          items={items}
          onChange={setItems}
          options={toOptions(
            filterOfflineFeatureOptions(
              kind.featureNames.map((name) => ({ name })),
              null,
              usedFeatureNames(items),
            ).map((row) => row.name),
          )}
          hasList
        />
        <TagsCard tags={tags} onChange={setTags} />
        <RemarksCard remarks={remarks} onChange={setRemarks} />

        <StepActions
          stillNeeded={stillNeeded}
          isSaving={isPending}
          onBack={() => navigate(`/mediaoffline/general-info/${product._id}`)}
          onCancel={() => confirmCancel(navigate)}
        />
      </form>
    </MediaStepShell>
  );
};

export default function MediaOfflineProductInfo() {
  const { id } = useParams();
  const { product, loadFailed } = useMediaListing(id);
  if (!product) return <FormLoading error={loadFailed && LOAD_ERROR} />;
  return <EditMediaInfo key={id} product={{ ...product, _id: product._id || id }} />;
}
