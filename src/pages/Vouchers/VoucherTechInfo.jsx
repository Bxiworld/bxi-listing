import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Barcode,
  CircleCheck,
  CircleX,
  Link2,
  ListOrdered,
  Plus,
  ScrollText,
  Smartphone,
  TicketCheck,
  Truck,
} from 'lucide-react';
import { toast } from 'sonner';
import { FieldNote, FormCard, OUTLINE_BUTTON } from '../../components/ListingFormParts';
import {
  ChipField,
  FormLoading,
  Problem,
  RemoveButton,
  Required,
  StepActions,
  TextField,
  confirmCancel,
} from '../../components/MediaFormFields';
import MediaStepShell, { LOAD_ERROR, useMediaListing } from '../../components/MediaStepShell';
import { FilePick, SampleButton, StoreLocationsCard } from '../../components/VoucherStoreFields';
import { Button } from '../../components/ui/button';
import { Textarea } from '../../components/ui/textarea';
import { getPrevNextStepPaths } from '../../config/categoryFormConfig';
import { cn } from '../../lib/utils';
import api from '../../utils/api';
import {
  VOUCHER_DELIVERY_TYPE as DELIVERY,
  deliveryToRedemptionType,
  normalizeVoucherDeliveryTypeFromProduct,
} from '../../utils/voucherDelivery';
import {
  EMPTY_STORE_ADDRESS,
  VOUCHER_LOCATION_ADDRESS_MODE as MODE,
  VOUCHER_MULTIPLE_LOCATION_INPUT as INPUT,
  buildOfflineAddressListForSubmit,
  hasValidDigitalLocation,
  inferVoucherLocationModesFromProduct,
  normalizeManualStoreLocations,
} from '../../utils/voucherLocation';
import {
  downloadCodesSample,
  findRepeatedCodes,
  getSheetFileProblem,
  parseVoucherCodes,
  readWorkbook,
} from '../../utils/voucherSheets';
import {
  getVoucherJourneyLabel,
  getVoucherJourneyType,
  getVoucherJourneyTypeFromStorage,
} from '../../utils/voucherType';

const NEXT_PATH = 'voucherdesign';

/** Lists the seller writes one point at a time. Saved as text with one point per line. */
const POINT_FIELDS = [
  {
    key: 'inclusions',
    label: 'Inclusions',
    desc: 'What the buyer gets with this voucher.',
    icon: CircleCheck,
    max: 500,
    placeholder: 'Inclusion',
    read: (p) => p.Inclusions,
    payloadKey: 'Inclusions',
  },
  {
    key: 'exclusions',
    label: 'Exclusions',
    desc: 'What this voucher does not cover.',
    icon: CircleX,
    max: 500,
    placeholder: 'Exclusion',
    read: (p) => p.Exclusions,
    payloadKey: 'Exclusions',
  },
  {
    key: 'terms',
    label: 'Terms & Conditions',
    desc: 'The rules the buyer agrees to.',
    icon: ScrollText,
    max: 8000,
    placeholder: 'Term / condition',
    read: (p) => p.TermConditions ?? p.TermsAndConditions,
    payloadKey: 'TermConditions',
  },
  {
    key: 'steps',
    label: 'Redemption Steps',
    desc: 'How the buyer uses the voucher, in order.',
    icon: ListOrdered,
    max: 500,
    placeholder: 'Step',
    read: (p) => p.RedemptionSteps,
    payloadKey: 'RedemptionSteps',
  },
];

const splitLines = (text) =>
  String(text ?? '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

const toPoints = (value) => {
  const lines = Array.isArray(value) ? value.flatMap(splitLines) : splitLines(value);
  return lines.length ? lines : [''];
};

const toText = (points) => points.flatMap(splitLines).join('\n');

const parseJson = (value, fallback) => {
  if (typeof value !== 'string') return value ?? fallback;
  try {
    return JSON.parse(value) ?? fallback;
  } catch {
    return fallback;
  }
};

const readAddress = (product) => {
  const saved = product.OfflineAddress
    ? parseJson(product.OfflineAddress, {})
    : {
        address: product.Address,
        area: product.Area,
        landmark: product.Landmark,
        city: product.City,
        state: product.State,
      };
  const [address] = normalizeManualStoreLocations([{ pincode: product.Pincode, ...saved }]);
  return address;
};

const readStores = (product) => {
  const modes = inferVoucherLocationModesFromProduct(product);
  const list = parseJson(product.OfflineAddressList, []);
  const rows = normalizeManualStoreLocations(list);
  const isManual =
    modes.voucherLocationAddressMode === MODE.MULTIPLE &&
    modes.voucherMultipleLocationInput === INPUT.MANUAL;
  return {
    mode: modes.voucherLocationAddressMode,
    input: modes.voucherMultipleLocationInput,
    address: readAddress(product),
    storeFile: null,
    sheetRows: isManual || modes.voucherLocationAddressMode === MODE.SINGLE ? [] : rows,
    manualRows:
      isManual && rows.length >= 2 ? rows : [EMPTY_STORE_ADDRESS(), EMPTY_STORE_ADDRESS()],
  };
};

const readForm = (product) => ({
  delivery: normalizeVoucherDeliveryTypeFromProduct(product),
  url: String(product.Link ?? product.OnlineRedemptionURL ?? '').trim(),
  codeSource: String(product.CodeGenerationType ?? '').toLowerCase() === 'self' ? 'self' : 'bxi',
  ...Object.fromEntries(POINT_FIELDS.map(({ key, read }) => [key, toPoints(read(product))])),
});

const getUrlProblem = (value) => {
  const text = value.trim();
  if (!text) return '';
  if (text.toLowerCase().includes('bxiworld')) {
    return 'You can not use BXI world in Website Link';
  }
  try {
    const { protocol, hostname } = new window.URL(text);
    if (['http:', 'https:'].includes(protocol) && /\.[a-z]{2,}$/i.test(hostname)) return '';
  } catch {
    // Falls through to the message below.
  }
  return 'Enter a valid URL starting with http:// or https://';
};

/**
 * The listed quantity may be saved as the total stock or as the maximum order,
 * and the missing one is saved as 0, so the larger one counts.
 */
const getExpectedCodes = (variant) =>
  Math.max(Number(variant?.TotalAvailableQty) || 0, Number(variant?.MaxOrderQuantity) || 0);

const getCodesProblem = (codes, expected) =>
  codes && expected > 0 && codes.length !== expected
    ? `This voucher requires ${expected} codes, found ${codes.length}. Upload exactly ${expected} unique codes or adjust the quantity.`
    : '';

const PointsCard = ({ field, points, onChange }) => {
  const { key, label, desc, icon, max, placeholder } = field;
  const count = toText(points).length;
  const setPoint = (index, value) =>
    onChange(points.map((point, i) => (i === index ? value : point)));
  const focusPoint = (index) =>
    setTimeout(() => document.getElementById(`${key}-${index}`)?.focus(), 0);
  const addAfter = (index) => {
    onChange([...points.slice(0, index + 1), '', ...points.slice(index + 1)]);
    focusPoint(index + 1);
  };

  return (
    <FormCard
      icon={icon}
      title={
        <>
          {label} <Required />
        </>
      }
      desc={desc}
    >
      <ol className="grid grid-cols-[minmax(0,1fr)] gap-3">
        {points.map((point, index) => (
          <li key={index} className="flex items-start gap-2">
            <span
              aria-hidden
              className="mt-2 grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-[#FCE7F3] text-[13px] font-semibold text-[#A03375]"
            >
              {index + 1}
            </span>
            <Textarea
              id={`${key}-${index}`}
              aria-label={`${placeholder} ${index + 1}`}
              placeholder={`${placeholder} ${index + 1}`}
              rows={Math.min(8, Math.max(1, Math.ceil(point.length / 70)))}
              value={point}
              className="min-h-[44px] resize-none py-2.5 text-sm leading-[22px]"
              onChange={(e) => setPoint(index, e.target.value.replace(/\r?\n/g, ' '))}
              onKeyDown={(e) => {
                if (e.key !== 'Enter') return;
                e.preventDefault();
                if (point.trim()) addAfter(index);
              }}
              onPaste={(e) => {
                // A pasted list becomes one point per line.
                const lines = splitLines(e.clipboardData.getData('text'));
                if (lines.length < 2) return;
                e.preventDefault();
                const kept = point.trim() ? [point] : [];
                onChange([...points.slice(0, index), ...kept, ...lines, ...points.slice(index + 1)]);
              }}
            />
            {points.length > 1 && (
              <span className="mt-2">
                <RemoveButton
                  label={`Remove ${placeholder} ${index + 1}`}
                  onClick={() => onChange(points.filter((_, i) => i !== index))}
                />
              </span>
            )}
          </li>
        ))}
      </ol>
      <div className="grid gap-3">
        <FieldNote
          error={count > max ? { message: `This field cannot exceed ${max} characters` } : null}
          count={count}
          max={max}
        />
        <Button
          type="button"
          variant="outline"
          onClick={() => addAfter(points.length - 1)}
          disabled={!points[points.length - 1].trim()}
          className={cn(OUTLINE_BUTTON, 'justify-self-start')}
        >
          <Plus className="mr-2 h-4 w-4" aria-hidden />
          Add more
        </Button>
      </div>
    </FormCard>
  );
};

const DELIVERY_CHOICES = [
  {
    value: DELIVERY.DIGITAL,
    icon: Smartphone,
    label: 'Ecodes Delivery',
    desc: 'Online voucher: the buyer gets the code or link after payment.',
  },
  {
    value: DELIVERY.PHYSICAL,
    icon: Truck,
    label: 'Physical delivery',
    desc: 'Physical voucher: you ship it or hand it over in store.',
  },
];

const DeliveryCard = ({ value, onChange }) => (
  <FormCard
    icon={TicketCheck}
    title={
      <>
        Voucher delivery type <Required />
      </>
    }
    desc="How the buyer receives the voucher."
  >
    <div role="group" aria-label="Voucher delivery type" className="grid gap-3 sm:grid-cols-2">
      {DELIVERY_CHOICES.map(({ value: choice, icon: Icon, label, desc }) => {
        const isChosen = value === choice;
        return (
          <button
            key={choice}
            type="button"
            aria-pressed={isChosen}
            onClick={() => onChange(choice)}
            className={cn(
              'flex items-start gap-3 rounded-xl border p-4 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C64091]',
              isChosen
                ? 'border-[#C64091] bg-[#FEF7FC]'
                : 'border-[#E2E8F0] bg-white hover:border-[#C64091]',
            )}
          >
            <span
              className={cn(
                'grid h-10 w-10 shrink-0 place-items-center rounded-lg',
                isChosen ? 'bg-[#C64091] text-white' : 'bg-[#FCE7F3] text-[#C64091]',
              )}
            >
              <Icon className="h-5 w-5" aria-hidden />
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-[#0F172A]">{label}</span>
              <span className="mt-0.5 block text-[13px] leading-5 text-[#334155]">{desc}</span>
            </span>
          </button>
        );
      })}
    </div>
  </FormCard>
);

const CodesCard = ({ source, onSource, variants, files, onFiles, hasSavedCodes }) => {
  const pick = async (key, file) => {
    const problem = getSheetFileProblem(file);
    if (problem) {
      toast.error(problem);
      return;
    }
    try {
      const codes = parseVoucherCodes(await readWorkbook(file));
      onFiles((prev) => ({ ...prev, [key]: { file, codes } }));
      toast.success('Code file added');
    } catch (err) {
      toast.error(err?.message || 'Invalid voucher code file format');
    }
  };
  const clear = (key) =>
    onFiles((prev) => Object.fromEntries(Object.entries(prev).filter(([k]) => k !== key)));

  return (
    <FormCard icon={Barcode} title="Voucher codes" desc="Each buyer gets their own code.">
      <ChipField
        label="How do you want to upload your voucher codes?"
        options={[
          { value: 'bxi', label: 'BXI makes the codes' },
          { value: 'self', label: 'Upload Now' },
        ]}
        value={source}
        onPick={onSource}
      />
      {source === 'self' && (
        <>
          <p className="text-[13px] leading-5 text-[#334155]">
            {variants.length > 1
              ? 'Upload separate Excel files for each variant.'
              : 'Upload Excel with voucher codes.'}{' '}
            Cell A1 must be exactly <strong>UniqueVoucherCodes</strong>.
            {hasSavedCodes &&
              ' Your unsold codes are saved. Upload a file only if you want to replace them.'}
          </p>
          <div>
            <SampleButton onClick={downloadCodesSample}>Download Sample</SampleButton>
          </div>
          <ul className="grid grid-cols-[minmax(0,1fr)] gap-3">
            {variants.map(({ key, variant }, index) => {
              const expected = getExpectedCodes(variant);
              const chosen = files[key];
              const problem = getCodesProblem(chosen?.codes, expected);
              return (
                <li key={key} className="grid gap-3 rounded-xl border border-[#E2E8F0] p-4">
                  <div>
                    <p className="text-sm font-semibold text-[#0F172A]">
                      {variant?.VariantName?.trim() ||
                        variant?.OfferingType ||
                        (variants.length > 1 ? `Variant ${index + 1}` : 'Your voucher')}
                    </p>
                    {expected > 0 && (
                      <p className="text-[13px] leading-5 text-[#334155]">
                        {expected.toLocaleString('en-IN')} codes needed
                        {variant?.PricePerUnit &&
                          `, worth ${Number(String(variant.PricePerUnit).replace(/,/g, '')).toLocaleString('en-IN')} each`}
                      </p>
                    )}
                  </div>
                  <FilePick
                    id={`voucher-codes-${index}`}
                    label="Upload Codes"
                    fileName={chosen?.file.name}
                    onPick={(file) => void pick(key, file)}
                    onClear={() => clear(key)}
                  />
                  {chosen && !problem && (
                    <p className="text-sm font-semibold text-[#15803D]">
                      {chosen.codes.length.toLocaleString('en-IN')} codes found
                    </p>
                  )}
                  <Problem error={problem} />
                </li>
              );
            })}
          </ul>
        </>
      )}
    </FormCard>
  );
};

const TechInfoForm = ({ category, id, product }) => {
  const navigate = useNavigate();
  const [form, setForm] = useState(() => readForm(product));
  const [stores, setStores] = useState(() => readStores(product));
  const [codeFiles, setCodeFiles] = useState({});
  const [isSaving, setIsSaving] = useState(false);
  const set = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  const isDigital = form.delivery === DELIVERY.DIGITAL;
  const savedVariants = Array.isArray(product.ProductsVariantions)
    ? product.ProductsVariantions
    : [];
  const hasManyVariants = savedVariants.length > 1;
  const variants = hasManyVariants
    ? savedVariants.map((variant) => ({ key: String(variant._id || ''), variant }))
    : [{ key: 'single', variant: savedVariants[0] }];
  // Codes uploaded earlier stay in place, so an edit needs no new file.
  const hasSavedCodes = String(product.CodeGenerationType || '').toLowerCase() === 'self';
  const usesOwnCodes = isDigital && form.codeSource === 'self';

  const urlProblem = getUrlProblem(form.url);
  const texts = Object.fromEntries(POINT_FIELDS.map(({ key }) => [key, toText(form[key])]));
  const hasStores = hasValidDigitalLocation({
    mode: stores.mode,
    input: stores.input,
    singleAddress: stores.address,
    parsedExcel: stores.sheetRows,
    manualRows: stores.manualRows,
    storeListFile: stores.storeFile,
  });
  const repeatedCodes = usesOwnCodes
    ? findRepeatedCodes(variants.flatMap(({ key }) => codeFiles[key]?.codes ?? []))
    : [];
  const missingCodes =
    usesOwnCodes &&
    (variants.some(({ key, variant }) =>
      codeFiles[key]
        ? getCodesProblem(codeFiles[key].codes, getExpectedCodes(variant))
        : !hasSavedCodes,
    ) ||
      repeatedCodes.length > 0);
  const locationNeeded =
    stores.mode === MODE.SINGLE
      ? 'Store address'
      : stores.input === INPUT.MANUAL
        ? 'Two complete store locations'
        : 'Store list';

  const stillNeeded = [
    (!form.url.trim() || urlProblem) && 'Redemption URL',
    !hasStores && locationNeeded,
    ...POINT_FIELDS.map(
      ({ key, label, max }) =>
        (!texts[key] && label) || (texts[key].length > max && `Shorter ${label}`),
    ),
    missingCodes && 'Voucher codes',
  ].filter(Boolean);

  const buildPayload = () => {
    const data = new window.FormData();
    const isMultiple = stores.mode === MODE.MULTIPLE;
    const add = (values) => Object.entries(values).forEach(([key, value]) => data.append(key, value));
    add({
      _id: id,
      ProductUploadStatus: NEXT_PATH,
      ...Object.fromEntries(POINT_FIELDS.map(({ key, payloadKey }) => [payloadKey, texts[key]])),
      voucherDeliveryType: form.delivery,
      redemptionType: deliveryToRedemptionType(form.delivery),
      VoucherType: getVoucherJourneyLabel(
        product.VoucherType
          ? getVoucherJourneyType(product.VoucherType)
          : getVoucherJourneyTypeFromStorage(),
      ),
      CodeGenerationType: usesOwnCodes ? 'self' : 'bxi',
      Link: form.url.trim(),
      voucherLocationAddressMode: stores.mode,
      voucherMultipleLocationInput: isMultiple ? stores.input : '',
      OfflineAddressList: JSON.stringify(
        buildOfflineAddressListForSubmit({
          mode: stores.mode,
          input: stores.input,
          parsedExcel: stores.sheetRows,
          manualRows: stores.manualRows,
        }),
      ),
    });
    if (!isMultiple) {
      const { address } = stores;
      add({
        Address: address.address || '',
        Area: address.area || '',
        Landmark: address.landmark || '',
        Pincode: address.pincode || '',
        City: address.city || '',
        State: address.state || '',
      });
    } else if (stores.input === INPUT.EXCEL && stores.storeFile) {
      data.append('HotelLocations', stores.storeFile);
    }

    if (usesOwnCodes && hasManyVariants) {
      const chosen = variants.filter(({ key }) => codeFiles[key]);
      chosen.forEach(({ key }) => data.append('voucherCodesByVariant', codeFiles[key].file));
      if (chosen.length) {
        const manifest = chosen.map(({ key, variant }, fileIndex) => ({
          variationId: key,
          fileIndex,
          expectedQty: getExpectedCodes(variant),
        }));
        data.append('voucherCodeManifest', JSON.stringify(manifest));
      }
    } else if (usesOwnCodes && codeFiles.single) {
      data.append('voucherCodes', codeFiles.single.file);
    }
    return data;
  };

  const save = async (e) => {
    e.preventDefault();
    if (isSaving || stillNeeded.length > 0) return;
    setIsSaving(true);
    try {
      await api.post('/product/product_mutation', buildPayload(), {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      toast.success('Voucher technical information saved!');
      void navigate(`/${category}/${NEXT_PATH}/${id}`);
    } catch (err) {
      const answer = err?.response?.data;
      const message = [answer?.message, answer?.body?.message, answer?.body, answer?.error].find(
        (text) => typeof text === 'string' && text,
      );
      toast.error(message || 'Failed to save. Please try again.');
      setIsSaving(false);
    }
  };

  const prevPath = getPrevNextStepPaths(category, 'techInfo').prev || 'hotelsproductinfo';

  return (
    <form onSubmit={save} noValidate className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <DeliveryCard value={form.delivery} onChange={(value) => set('delivery', value)} />
      <FormCard
        icon={Link2}
        title="Redemption URL"
        desc="Link where buyers redeem or access the voucher after purchase."
      >
        <TextField
          id="onlineRedemptionUrl"
          label="Add URL"
          inputMode="url"
          maxLength={500}
          placeholder="https://..."
          value={form.url}
          error={urlProblem}
          onChange={(e) => set('url', e.target.value)}
        />
      </FormCard>
      <StoreLocationsCard value={stores} onChange={setStores} />
      {POINT_FIELDS.map((field) => (
        <PointsCard
          key={field.key}
          field={field}
          points={form[field.key]}
          onChange={(points) => set(field.key, points)}
        />
      ))}
      {isDigital && (
        <CodesCard
          source={form.codeSource}
          onSource={(value) => set('codeSource', value)}
          variants={variants}
          files={codeFiles}
          onFiles={setCodeFiles}
          hasSavedCodes={hasSavedCodes}
        />
      )}
      {repeatedCodes.length > 0 && (
        <Problem
          error={`Duplicate voucher codes found across variants: ${repeatedCodes.slice(0, 5).join(', ')}`}
        />
      )}
      <StepActions
        stillNeeded={stillNeeded}
        isSaving={isSaving}
        onBack={() => navigate(`/${category}/${prevPath}/${id}`)}
        onCancel={() => confirmCancel(navigate)}
      />
    </form>
  );
};

export default function VoucherTechInfo({ category }) {
  const { id } = useParams();
  const { product, loadFailed } = useMediaListing(id);
  if (!product) return <FormLoading error={loadFailed && LOAD_ERROR} />;
  return (
    <MediaStepShell
      category={category}
      step={3}
      title="Technical Information"
      info="How the buyer receives and uses the voucher: delivery, link, stores, rules and codes."
      product={product}
    >
      <TechInfoForm key={id} category={category} id={id} product={product} />
    </MediaStepShell>
  );
}
