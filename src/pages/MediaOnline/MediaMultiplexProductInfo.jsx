import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { MonitorPlay } from 'lucide-react';
import { FormCard } from '../../components/ListingFormParts';
import {
  FormLoading,
  RemoveButton,
  StepActions,
  TagsCard,
  TextField,
  confirmCancel,
  FixedField,
  isBlank,
} from '../../components/MediaFormFields';
import MediaStepShell, { LOAD_ERROR, useMediaListing } from '../../components/MediaStepShell';
import {
  SheetRowsCard,
  SheetUploadCard,
  getLowestPrices,
  isExcelFile,
  toCardPricing,
} from '../../components/ScreenSheet';
import api, { mediaApi } from '../../utils/api';
import { getApiErrorMessage } from '../../utils/apiError';
import { MEDIA_GST_RATE } from '../../utils/gstOptions';
import { CINEMA_COLUMNS, getCinemaState, toCinemaRows } from '../../utils/screenSheets';

const TEMPLATE_URL =
  'https://mediajourneyexcel.sfo3.cdn.digitaloceanspaces.com/Cinema_excel_template.xlsx';
const DEFAULT_MIN_QUANTITY = 1;
const DEFAULT_MAX_QUANTITY = 100;

const getScreens = async (id) => {
  try {
    const response = await mediaApi.getMultiplexScreensById(id);
    return toCinemaRows(response?.data?.data);
  } catch (error) {
    // Nothing uploaded yet.
    if (error?.response?.status === 404) return [];
    throw error;
  }
};

// Older screen lists are linked by their own id and not by the listing's id.
const getListingScreens = async (linkedScreenId, id) => {
  const linked = linkedScreenId ? await getScreens(linkedScreenId) : [];
  return linked.length ? linked : getScreens(id);
};

const firstText = (...values) => String(values.find((value) => !isBlank(value)) ?? '').trim();

const readForm = (product) => {
  const media = product.mediaVariation || {};
  const row = product.MediaVariation?.[0] || {};
  return {
    location: firstText(product.Location, product.location, row.location),
    repetition: firstText(product.repetition, media.repetition, row.repetition),
    dimensionSize: firstText(product.dimensionSize, media.dimensionSize, row.dimensionSize),
    GST: MEDIA_GST_RATE,
    minOrderQuantity:
      Number(media.minOrderQuantityunit ?? row.minOrderQuantity) || DEFAULT_MIN_QUANTITY,
    maxOrderQuantity:
      Number(media.maxOrderQuantityunit ?? row.maxOrderQuantity) || DEFAULT_MAX_QUANTITY,
  };
};

export default function MediaMultiplexProductInfo() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { product, setProduct, loadFailed } = useMediaListing(id);
  const isLoaded = Boolean(product);
  const linkedScreenId = product?.MultiplexScreenId;
  const [rows, setRows] = useState(null);
  const [rowsFailed, setRowsFailed] = useState(false);
  const [form, setForm] = useState(null);
  const [otherVariations, setOtherVariations] = useState([]);
  const [tags, setTags] = useState([]);
  const [fileName, setFileName] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const set = (key) => (value) =>
    setForm((prev) => ({ ...prev, [key]: value?.target ? value.target.value : value }));

  useEffect(() => {
    if (!product || form) return;
    setForm(readForm(product));
    setTags(product.tags || []);
    // The first variation is the one edited on this page.
    setOtherVariations((product.MediaVariation || []).slice(1));
  }, [product, form]);

  useEffect(() => {
    if (!isLoaded) return undefined;
    let isCurrent = true;
    getListingScreens(linkedScreenId, id)
      .then((screens) => isCurrent && setRows(screens))
      .catch(() => isCurrent && setRowsFailed(true));
    return () => {
      isCurrent = false;
    };
  }, [id, isLoaded, linkedScreenId]);

  if (!form || !rows) {
    return <FormLoading error={(loadFailed || rowsFailed) && LOAD_ERROR} />;
  }

  const prices = getLowestPrices(rows, 'PricePerUnit', 'DiscountedPrice');

  const uploadSheet = async (file) => {
    if (!isExcelFile(file)) {
      toast.error('Please upload a valid Excel file (.xls or .xlsx)');
      return;
    }
    const formData = new window.FormData();
    formData.append('file', file);
    formData.append('ProductId', id);
    setIsUploading(true);
    try {
      const response = await mediaApi.uploadMultiplexExcel(formData);
      let screens = toCinemaRows(response?.data?.data);
      if (screens.length === 0) screens = await getScreens(id);
      setRows(screens);
      setFileName(file.name);
      const listed = response?.data?.listingPriceFromScreens;
      if (listed) {
        setProduct((prev) => ({
          ...prev,
          mediaVariation: {
            ...prev.mediaVariation,
            ...(listed.PricePerUnit != null && { PricePerUnit: listed.PricePerUnit }),
            ...(listed.DiscountedPrice != null && { DiscountedPrice: listed.DiscountedPrice }),
          },
        }));
      }
      if (screens.length === 0) toast.error('The Excel file has no screen rows');
      else toast.success('Excel processed successfully!');
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Failed to process Excel'));
    } finally {
      setIsUploading(false);
    }
  };

  const stillNeeded = [
    rows.length === 0 && 'the Excel file',
    rows.length > 0 && (!prices.mrp || !prices.offer) && 'MRP and Discounted MRP in the Excel file',
    !form.location.trim() && 'Location',
    !form.repetition.trim() && 'Repetition',
    !form.dimensionSize.trim() && 'Dimension Size',
    tags.length === 0 && 'Tags',
  ].filter(Boolean);

  const save = async (e) => {
    e.preventDefault();
    if (stillNeeded.length > 0 || isSaving || isUploading) return;
    const primary = {
      location: form.location.trim(),
      repetition: form.repetition.trim(),
      dimensionSize: form.dimensionSize.trim(),
      minOrderQuantity: form.minOrderQuantity,
      maxOrderQuantity: form.maxOrderQuantity,
    };
    setIsSaving(true);
    try {
      await api.post('/product/product_mutation', {
        _id: id,
        ProductUploadStatus: 'technicalinformation',
        GST: form.GST,
        tags,
        MediaVariation: [primary, ...otherVariations],
        Location: primary.location,
        // The next step reads these from the listing itself, not from MediaVariation.
        dimensionSize: primary.dimensionSize,
        repetition: primary.repetition,
        mediaVariation: {
          ...product.mediaVariation,
          dimensionSize: primary.dimensionSize,
          repetition: primary.repetition,
          minOrderQuantityunit: primary.minOrderQuantity,
          maxOrderQuantityunit: primary.maxOrderQuantity,
          GST: form.GST,
        },
      });
      void navigate(`/mediaonline/mediamultiplextechinfo/${id}`);
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Could not save. Please try again.'));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <MediaStepShell
      category="mediaonline"
      step={2}
      title="Multiplex Product Information"
      product={product}
      pricing={toCardPricing(prices)}
    >
      <form onSubmit={save} className="grid grid-cols-[minmax(0,1fr)] gap-4">
        <SheetUploadCard
          title="Upload Multiplex Screens"
          desc="Download the template, fill in screen details, and upload the Excel file"
          templateUrl={TEMPLATE_URL}
          note="One row for each screen, with its MRP and discounted MRP."
          noun="screens"
          count={rows.length}
          fileName={fileName}
          isUploading={isUploading}
          onFile={uploadSheet}
        />

        {rows.length > 0 && (
          <SheetRowsCard
            title="Multiplex Screens"
            rows={rows}
            columns={CINEMA_COLUMNS}
            prices={prices}
            getState={getCinemaState}
          />
        )}

        <FormCard
          icon={MonitorPlay}
          title="Ad details"
          desc="Where the ad is shown, how often, and the size buyers should prepare."
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <TextField
              id="location"
              label="Location"
              placeholder="e.g. Mumbai"
              value={form.location}
              onChange={set('location')}
            />
            <TextField
              id="repetition"
              label="Repetition"
              placeholder="e.g. 10 times/day"
              value={form.repetition}
              onChange={set('repetition')}
            />
            <TextField
              id="dimensionSize"
              label="Dimension Size"
              placeholder="e.g. 1920x1080"
              value={form.dimensionSize}
              onChange={set('dimensionSize')}
            />
            <FixedField label="GST" value={`${MEDIA_GST_RATE}%`} />
          </div>
          {otherVariations.length > 0 && (
            <div className="grid grid-cols-[minmax(0,1fr)] gap-2">
              <p className="text-sm font-medium text-[#0F172A]">
                Added Variations ({otherVariations.length})
              </p>
              <ul className="grid grid-cols-[minmax(0,1fr)] gap-2">
                {otherVariations.map((variation, index) => (
                  <li
                    key={`${variation.location}-${index}`}
                    className="flex items-start justify-between gap-3 rounded-xl border border-[#E2E8F0] px-4 py-3 text-sm text-[#0F172A]"
                  >
                    <span className="min-w-0 break-words">
                      {[variation.location, variation.repetition, variation.dimensionSize]
                        .filter(Boolean)
                        .join(' | ')}
                    </span>
                    <RemoveButton
                      label={`Remove ${variation.location}`}
                      onClick={() =>
                        setOtherVariations(otherVariations.filter((_, i) => i !== index))
                      }
                    />
                  </li>
                ))}
              </ul>
            </div>
          )}
        </FormCard>

        <TagsCard tags={tags} onChange={setTags} />

        <StepActions
          stillNeeded={stillNeeded}
          isSaving={isSaving}
          isBusy={isUploading}
          onBack={() => navigate(`/mediaonline/general-info/${id}`)}
          onCancel={() => confirmCancel(navigate)}
        />
      </form>
    </MediaStepShell>
  );
}
