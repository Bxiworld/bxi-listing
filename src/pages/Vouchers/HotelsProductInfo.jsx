import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { IndianRupee, Plus } from 'lucide-react';
import { toast } from 'sonner';
import bxitoken from '../../assets/bxi-token.svg';
import {
  DASHED_BUTTON,
  FormCard,
  FormGroup,
  OUTLINE_BUTTON,
  PRIMARY_BUTTON,
  SavedRow,
} from '../../components/ListingFormParts';
import MediaAdditionalCost from '../../components/MediaAdditionalCost';
import {
  FeaturesCard,
  FormLoading,
  SelectField,
  StepActions,
  TagsCard,
  TextField,
  confirmCancel,
  isBlank,
  missingFeaturesText,
  usedFeatureNames,
} from '../../components/MediaFormFields';
import MediaStepShell, { LOAD_ERROR, useMediaListing } from '../../components/MediaStepShell';
import { Button } from '../../components/ui/button';
import { useAuthUser } from '../../hooks/useAuthUser';
import api, { productApi } from '../../utils/api';
import {
  LISTING_GST_RATE_OPTIONS,
  formatListingGstPercentLabel,
  isAllowedListingGstRate,
} from '../../utils/gstOptions';
import {
  getHsnInputMaxLength,
  getRequiredHsnDigitLength,
  hsnRequirementHint,
  sanitizeHsnInput,
  validateListingHsn,
} from '../../utils/hsnValidation';
import { formatAmount } from '../../utils/listingCardPrice';
import { getVoucherJourneyTypeFromStorage, isOfferSpecificVoucherJourney } from '../../utils/voucherType';

const PREV_PATH = 'generalinformation';
const NEXT_PATH = 'hotelstechinfo';
const MAX_NAME = 120;
const MAX_OFFERING = 25;

const VALIDITY_OPTIONS = Array.from({ length: 18 }, (_, i) => ({
  value: String(i + 1),
  label: `${i + 1} Month${i ? 's' : ''}`,
}));
const GST_OPTIONS = LISTING_GST_RATE_OPTIONS.map((rate) => ({
  value: rate,
  label: formatListingGstPercentLabel(rate),
}));

const EMPTY_VARIANT = {
  VariantName: '',
  PricePerUnit: '',
  TotalAvailableQty: '',
  HSN: '',
  GST: '',
  MinOrderQuantity: '1',
  MaxOrderQuantity: '',
  validityOfVoucherValue: '12',
  validityOfVoucherUnit: 'Months',
  OfferingType: '',
};

const toNumber = (value) => Number(String(value ?? '').replace(/,/g, '') || NaN);
const onlyDigits = (text) => text.replace(/\D/g, '');
const onlyPrice = (text) => {
  const [whole, ...rest] = text.replace(/[^0-9.]/g, '').split('.');
  return rest.length ? `${whole}.${rest.join('')}` : whole;
};

const getUploadedValue = (variant) => {
  const total = toNumber(variant.PricePerUnit) * toNumber(variant.TotalAvailableQty);
  return Number.isFinite(total) ? total : 0;
};

const getVariantErrors = (variant, { isOffer, checkHsn }) => {
  const errors = {};
  const total = toNumber(variant.TotalAvailableQty);
  const min = toNumber(variant.MinOrderQuantity);
  const max = toNumber(variant.MaxOrderQuantity);
  if (!variant.VariantName.trim()) errors.VariantName = 'Variant name is required';
  if (!(toNumber(variant.PricePerUnit) > 0)) errors.PricePerUnit = 'Price must be greater than 0';
  if (!(total > 0)) errors.TotalAvailableQty = 'Value must be greater than 0';
  const hsnProblem = checkHsn(variant.HSN);
  if (hsnProblem) errors.HSN = hsnProblem;
  if (isBlank(variant.GST)) errors.GST = 'GST is required';
  else if (!isAllowedListingGstRate(Number(variant.GST))) errors.GST = 'Select a valid GST rate';
  if (!(min > 0)) errors.MinOrderQuantity = 'Minimum Quantity must be greater than 0';
  if (!isBlank(variant.MaxOrderQuantity)) {
    if (!(max > 0)) errors.MaxOrderQuantity = 'Maximum Quantity must be greater than 0';
    else if (max < min) {
      errors.MaxOrderQuantity = 'Max Order Quantity cannot be less than Min Order Quantity';
    } else if (max > total) {
      errors.MaxOrderQuantity = 'Max Order Quantity cannot be greater than Total Quantity';
    }
  } else if (min > total) {
    errors.MinOrderQuantity = 'Min Order Quantity cannot be greater than Total Quantity';
  }
  if (isBlank(variant.validityOfVoucherValue)) {
    errors.validityOfVoucherValue = 'Validity is required';
  }
  if (isOffer && !variant.OfferingType.trim()) errors.OfferingType = 'Offering Type is required';
  return errors;
};

const toDraft = (row) => ({
  ...Object.fromEntries(
    Object.entries(EMPTY_VARIANT).map(([key, empty]) => [
      key,
      isBlank(row[key]) ? empty : String(row[key]),
    ]),
  ),
  // 0 means "no limit was set".
  MaxOrderQuantity: Number(row.MaxOrderQuantity) > 0 ? String(row.MaxOrderQuantity) : '',
});

const toSavedVariant = (draft, isOffer) => ({
  VariantName: draft.VariantName.trim(),
  PricePerUnit: draft.PricePerUnit.replace(/,/g, ''),
  TotalAvailableQty: draft.TotalAvailableQty.replace(/,/g, ''),
  HSN: draft.HSN,
  GST: draft.GST,
  MinOrderQuantity: draft.MinOrderQuantity.replace(/,/g, ''),
  MaxOrderQuantity: draft.MaxOrderQuantity.replace(/,/g, ''),
  TotalValueUploaded: getUploadedValue(draft).toFixed(2),
  validityOfVoucherValue: draft.validityOfVoucherValue,
  validityOfVoucherUnit: draft.validityOfVoucherUnit,
  ...(isOffer ? { OfferingType: draft.OfferingType.trim() } : {}),
});

const Credits = ({ amount }) => (
  <span className="inline-flex items-center gap-1">
    <img src={bxitoken} alt="Trade Credits" className="h-4 w-4" />
    {formatAmount(amount)}
  </span>
);

/** `lockedHsn` is the first variant's code: every variant of a listing shares one. */
const VariantEditor = ({ start, isEdit, lockedHsn, isOffer, hsn, onSave, onCancel }) => {
  const [draft, setDraft] = useState(start);
  const [errors, setErrors] = useState({});
  const set = (key, value) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: '' }));
  };
  const field = (key, clean = (text) => text) => ({
    id: `variant-${key}`,
    value: draft[key],
    error: errors[key],
    onChange: (e) => set(key, clean(e.target.value)),
  });
  const save = () => {
    const found = getVariantErrors(draft, { isOffer, checkHsn: hsn.check });
    setErrors(found);
    if (Object.keys(found).length > 0) {
      toast.error('Please fix variant errors before adding.');
      return;
    }
    onSave(toSavedVariant(draft, isOffer));
  };

  return (
    <div
      className="grid grid-cols-[minmax(0,1fr)] gap-4"
      onKeyDown={(e) => {
        // Enter saves this variant instead of the whole page.
        if (e.key !== 'Enter' || e.target.tagName !== 'INPUT') return;
        e.preventDefault();
        save();
      }}
    >
      <TextField
        label="Variant Name"
        maxLength={MAX_NAME}
        placeholder="e.g. Deluxe Room, Weekend Package"
        {...field('VariantName')}
      />
      {isOffer && (
        <TextField
          label="Offering Type"
          maxLength={MAX_OFFERING}
          placeholder="e.g. Deluxe Room"
          {...field('OfferingType')}
        />
      )}
      <FormGroup title="Price and tax" highlight>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <TextField
            label={
              <>
                Price/Voucher <img src={bxitoken} alt="in Trade Credits" className="inline h-4 w-4" />
              </>
            }
            inputMode="decimal"
            maxLength={10}
            placeholder="e.g. 1000"
            {...field('PricePerUnit', onlyPrice)}
          />
          <SelectField
            id="variant-GST"
            label="GST"
            placeholder="GST"
            options={GST_OPTIONS}
            value={draft.GST}
            error={errors.GST}
            onChange={(value) => set('GST', value)}
          />
          <TextField
            label="HSN"
            inputMode="numeric"
            maxLength={hsn.maxLength}
            disabled={Boolean(lockedHsn)}
            hint={lockedHsn ? 'Same as your first variant' : hsn.hint}
            {...field('HSN', (text) => sanitizeHsnInput(text, hsn.maxLength))}
          />
          <SelectField
            id="variant-validity"
            label="Validity of Voucher"
            placeholder="Validity"
            options={VALIDITY_OPTIONS}
            value={draft.validityOfVoucherValue}
            error={errors.validityOfVoucherValue}
            onChange={(value) => set('validityOfVoucherValue', value)}
          />
        </div>
      </FormGroup>
      <FormGroup title="Order quantity">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <TextField
            label="Total Available QTY"
            inputMode="numeric"
            maxLength={10}
            placeholder="e.g. 10"
            {...field('TotalAvailableQty', onlyDigits)}
          />
          <TextField
            label="Min Order Quantity"
            inputMode="numeric"
            maxLength={10}
            placeholder="1"
            {...field('MinOrderQuantity', onlyDigits)}
          />
          <TextField
            label="Max Order Quantity"
            required={false}
            inputMode="numeric"
            maxLength={10}
            placeholder="Optional"
            {...field('MaxOrderQuantity', onlyDigits)}
          />
        </div>
      </FormGroup>
      <p className="flex flex-wrap items-center gap-2 text-sm text-[#334155]">
        Total Uploaded Value
        <strong className="text-base text-[#0F172A]">
          <Credits amount={getUploadedValue(draft)} />
        </strong>
      </p>
      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        {onCancel && (
          <Button type="button" variant="outline" onClick={onCancel} className={OUTLINE_BUTTON}>
            Cancel
          </Button>
        )}
        <Button
          type="button"
          onClick={save}
          className={PRIMARY_BUTTON}
          data-testid="btn-add-variation"
        >
          {isEdit ? 'Update variation' : 'Add variation'}
        </Button>
      </div>
    </div>
  );
};

/** `openIndex`: null when closed, `variants.length` for a new one. */
const VariantsCard = ({ variants, onChange, openIndex, setOpenIndex, isOffer, hsn }) => {
  const isEdit = openIndex !== null && openIndex < variants.length;
  const lockedHsn = openIndex > 0 ? String(variants[0]?.HSN ?? '') : '';

  const save = (saved) => {
    const next = isEdit
      ? variants.map((row, i) => (i === openIndex ? { ...row, ...saved } : row))
      : [...variants, saved];
    // A new code on the first variant goes to all of them.
    onChange(next.map((row) => ({ ...row, HSN: next[0].HSN })));
    setOpenIndex(null);
    toast.success(isEdit ? 'Variant updated' : 'Variant added');
  };
  const remove = (index) => {
    const next = variants.filter((_, i) => i !== index);
    onChange(next);
    setOpenIndex(next.length ? null : 0);
  };

  return (
    <FormCard
      icon={IndianRupee}
      title="Variants"
      desc="Each room or package buyers can choose, with its price and quantity."
    >
      {variants.length > 0 && (
        <ul className="grid grid-cols-[minmax(0,1fr)] gap-3">
          {variants.map((row, index) => (
            <SavedRow
              key={row._id || index}
              testId="variant-row"
              title={row.VariantName?.trim() || row.OfferingType || `Variant ${index + 1}`}
              price={<Credits amount={toNumber(row.PricePerUnit) || 0} />}
              facts={[
                ['Total QTY', row.TotalAvailableQty],
                ['Min', row.MinOrderQuantity],
                ['Max', Number(row.MaxOrderQuantity) > 0 && row.MaxOrderQuantity],
                ['HSN', row.HSN],
                ['GST', !isBlank(row.GST) && `${row.GST}%`],
                ['Offering Type', row.OfferingType],
                [
                  'Validity',
                  row.validityOfVoucherValue &&
                    `${row.validityOfVoucherValue} ${row.validityOfVoucherUnit || 'Months'}`,
                ],
                ['Total Uploaded Value', formatAmount(getUploadedValue(row))],
              ].map(([label, value]) => [label, value || ''])}
              active={openIndex === index}
              onEdit={() => setOpenIndex(index)}
              onRemove={() => remove(index)}
              removeLabel={`Remove variation ${index + 1}`}
            />
          ))}
        </ul>
      )}
      {openIndex === null ? (
        <Button
          type="button"
          variant="outline"
          onClick={() => setOpenIndex(variants.length)}
          className={DASHED_BUTTON}
        >
          <Plus aria-hidden />
          Add another variant
        </Button>
      ) : (
        <VariantEditor
          key={openIndex}
          start={isEdit ? toDraft(variants[openIndex]) : { ...EMPTY_VARIANT, HSN: lockedHsn }}
          isEdit={isEdit}
          lockedHsn={lockedHsn}
          isOffer={isOffer}
          hsn={hsn}
          onSave={save}
          onCancel={variants.length > 0 ? () => setOpenIndex(null) : undefined}
        />
      )}
    </FormCard>
  );
};

/** Hotel feature names sellers can pick from. An empty list means they type their own. */
const useHotelFeatures = () => {
  const [names, setNames] = useState([]);
  useEffect(() => {
    let isCurrent = true;
    api
      .get('hotelfeature/Get_hotel_feature', { withCredentials: true })
      .then((res) => {
        const raw = res?.data?.data ?? res?.data;
        const list = (Array.isArray(raw) ? raw : [])
          .map((row) => String(row?.SampleCategoryFeature ?? row?.name ?? '').trim())
          .filter(Boolean);
        if (isCurrent) setNames([...new Set(list)].sort((a, b) => a.localeCompare(b)));
      })
      .catch(() => {
        // The seller can still type a feature name.
      });
    return () => {
      isCurrent = false;
    };
  }, []);
  return names;
};

const HotelForm = ({ category, id, product, onVariants }) => {
  const navigate = useNavigate();
  const { company, isAdmin } = useAuthUser();
  const featureNames = useHotelFeatures();
  const isOffer = isOfferSpecificVoucherJourney(
    product.VoucherType || getVoucherJourneyTypeFromStorage(),
  );
  const requiredLength = isAdmin ? null : getRequiredHsnDigitLength(company);
  const hsn = {
    maxLength: getHsnInputMaxLength({ isAdmin, company }),
    hint: hsnRequirementHint(requiredLength, { isAdmin }),
    check: (value) =>
      validateListingHsn(value, isAdmin ? { isAdmin: true } : { requiredLength }).message || '',
  };

  const [variants, setVariants] = useState(() => product.ProductsVariantions ?? []);
  const [openIndex, setOpenIndex] = useState(() => (variants.length ? null : 0));
  const [costs, setCosts] = useState(() =>
    // Rupee costs were saved as "INR" here before, but orders only know "₹".
    (product.OtherCost ?? []).map((cost) => ({
      ...cost,
      currencyType: cost.currencyType === 'BXITokens' ? 'BXITokens' : '₹',
    })),
  );
  const [features, setFeatures] = useState(() =>
    (product.ProductFeatures ?? []).map((item) => ({
      name: item.name || item.featureName,
      description: item.description || '',
    })),
  );
  const [tags, setTags] = useState(() => product.Tags ?? []);
  const [isSaving, setIsSaving] = useState(false);

  const updateVariants = (next) => {
    setVariants(next);
    onVariants(next);
  };
  const badHsn = variants.some((row) => hsn.check(row.HSN) || String(row.HSN) !== String(variants[0].HSN));
  const hasZeroGst = variants.some((row) => String(row.GST) === '0');
  const stillNeeded = [
    variants.length === 0 && 'A variant',
    variants.length > 0 && openIndex !== null && 'Save or cancel the open variant',
    badHsn && 'One valid HSN for all variants',
    missingFeaturesText(features),
    tags.length === 0 && 'Tags',
  ].filter(Boolean);
  const used = new Set(usedFeatureNames(features).map((name) => name.toLowerCase()));

  const save = async (e) => {
    e.preventDefault();
    if (isSaving || stillNeeded.length > 0) return;
    setIsSaving(true);
    try {
      await productApi.productMutation({
        _id: id,
        ProductsVariantions: variants,
        OtherCost: hasZeroGst ? [] : costs,
        ProductFeatures: features,
        Tags: tags,
        ProductUploadStatus: 'productinformation',
      });
      toast.success('Saved. Proceeding to Technical Information.');
      void navigate(`/${category}/${NEXT_PATH}/${id}`);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to save. Please try again.');
      setIsSaving(false);
    }
  };

  return (
    <form onSubmit={save} noValidate className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <VariantsCard
        variants={variants}
        onChange={updateVariants}
        openIndex={openIndex}
        setOpenIndex={setOpenIndex}
        isOffer={isOffer}
        hsn={hsn}
      />
      {!hasZeroGst && (
        <MediaAdditionalCost
          costs={costs}
          checkHsn={hsn.check}
          applicableLabel="Applicable On"
          onSave={(draft, index) => {
            const cost = {
              ...draft,
              ReasonOfCost: draft.ReasonOfCost.trim(),
              AdCostGST: Number(draft.AdCostGST),
            };
            setCosts(index === null ? [...costs, cost] : costs.map((c, i) => (i === index ? cost : c)));
          }}
          onRemove={(index) => setCosts(costs.filter((_, i) => i !== index))}
        />
      )}
      <FeaturesCard
        title="Voucher Features"
        desc="Select the best features that describe your brand/product. The more features you write, the more you are discovered."
        example="Eg. Free breakfast for two"
        items={features}
        onChange={setFeatures}
        hasList={featureNames.length > 0}
        options={featureNames
          .filter((name) => !used.has(name.toLowerCase()))
          .map((name) => ({ value: name, label: name }))}
      />
      <TagsCard tags={tags} onChange={setTags} />
      <StepActions
        stillNeeded={stillNeeded}
        isSaving={isSaving}
        onBack={() => navigate(`/${category}/${PREV_PATH}/${id}`)}
        onCancel={() => confirmCancel(navigate)}
      />
    </form>
  );
};

export default function HotelsProductInfo({ category }) {
  const { id } = useParams();
  const { product, setProduct, loadFailed } = useMediaListing(id);
  if (!product) return <FormLoading error={loadFailed && LOAD_ERROR} />;
  return (
    <MediaStepShell
      category={category}
      step={2}
      title="Voucher Information"
      info="Complete your product details to make it discoverable."
      product={product}
    >
      <HotelForm
        key={id}
        category={category}
        id={id}
        product={product}
        onVariants={(ProductsVariantions) => setProduct((prev) => ({ ...prev, ProductsVariantions }))}
      />
    </MediaStepShell>
  );
}
