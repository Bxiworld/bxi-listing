import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { MapPin } from 'lucide-react';
import { FormCard } from '../../components/ListingFormParts';
import {
  FormLoading,
  SelectField,
  StepActions,
  TagsCard,
  confirmCancel,
} from '../../components/MediaFormFields';
import MediaStepShell, { LOAD_ERROR, useMediaListing } from '../../components/MediaStepShell';
import {
  SheetRowsCard,
  SheetUploadCard,
  getLowestPrices,
  isExcelFile,
  toCardPricing,
} from '../../components/ScreenSheet';
import { mediaApi } from '../../utils/api';
import { getApiErrorMessage } from '../../utils/apiError';
import { MEDIA_GST_RATE } from '../../utils/gstOptions';
import { HOARDING_COLUMNS, toHoardingRows } from '../../utils/screenSheets';

const TEMPLATE_URL =
  'https://mediajourneyexcel.sfo3.cdn.digitaloceanspaces.com/HoardingExcelTemplate.xlsx';
const DEFAULT_SUBCATEGORY_ID = '650296faeaa5251874e8c716';

const STATES = [
  'Andaman and Nicobar', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar',
  'Chandigarh', 'Chhattisgarh', 'Dadra and Nagar Haveli', 'Daman and Diu', 'Delhi',
  'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jammu and Kashmir',
  'Jharkhand', 'Karnataka', 'Kerala', 'Ladakh', 'Lakshadweep',
  'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram',
  'Nagaland', 'Odisha', 'Puducherry', 'Punjab', 'Rajasthan',
  'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh',
  'Uttarakhand', 'West Bengal',
];

export default function HoardingProductInfo() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { product, loadFailed } = useMediaListing(id);
  const [rows, setRows] = useState(null);
  const [rowsFailed, setRowsFailed] = useState(false);
  const [listId, setListId] = useState(null);
  const [state, setState] = useState('');
  const [tags, setTags] = useState([]);
  const [fileName, setFileName] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!product) return undefined;
    let isCurrent = true;
    const loadSaved = async () => {
      const savedId = product.Hoarding_list_id;
      const response = savedId ? await mediaApi.getHoardingListById(savedId) : null;
      if (!isCurrent) return;
      setTags(product.tags || []);
      setState(product.GeographicalData?.state || '');
      setListId(savedId || null);
      setRows(toHoardingRows(response?.data?.data?.hoardings_list));
    };
    loadSaved().catch(() => isCurrent && setRowsFailed(true));
    return () => {
      isCurrent = false;
    };
  }, [product]);

  if (!product || !rows) {
    return <FormLoading error={(loadFailed || rowsFailed) && LOAD_ERROR} />;
  }

  const prices = getLowestPrices(rows, 'mrp', 'discountedPrice');

  const uploadSheet = async (file) => {
    if (!isExcelFile(file)) {
      toast.error('Please upload an Excel file (.xlsx or .xls)');
      return;
    }
    const formData = new window.FormData();
    formData.append('file', file);
    formData.append('ProductId', id);
    formData.append('ProductType', 'Media');
    formData.append('ProductCategory', 'MediaOffline');
    formData.append('ProductSubCategory', product.ProductSubCategory || DEFAULT_SUBCATEGORY_ID);
    formData.append('ProductUploadStatus', 'productinformation');
    formData.append('ListingType', 'Media');
    setIsUploading(true);
    try {
      const response = await mediaApi.uploadHoardingExcel(formData);
      const list = response?.data?.data;
      const hoardings = toHoardingRows(list?.hoardings_list);
      if (!list?._id || hoardings.length === 0) {
        toast.error('Excel file is empty');
        return;
      }
      setListId(list._id);
      setRows(hoardings);
      setFileName(file.name);
      toast.success('Hoarding data uploaded successfully!');
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Failed to upload hoarding data'));
    } finally {
      setIsUploading(false);
    }
  };

  const hasList = Boolean(listId) && rows.length > 0;
  const stillNeeded = [
    !state && 'State',
    !hasList && 'the Excel file',
    hasList && (!prices.mrp || !prices.offer) && 'MRP and Discounted MRP in the Excel file',
    tags.length === 0 && 'Tags',
  ].filter(Boolean);

  const save = async (e) => {
    e.preventDefault();
    if (stillNeeded.length > 0 || isSaving || isUploading) return;
    setIsSaving(true);
    try {
      await mediaApi.updateHoardingProduct({
        id,
        ProductUploadStatus: 'technicalinformation',
        ListingType: 'Media',
        Hoarding_list_id: listId,
        hoardings_list: rows.map((row) => ({ ...row, state: row.state || state })),
        GeographicalData: { state, region: '', city: '', landmark: '' },
        mediaVariation: {
          // Keeps what was filled in on the next step when a listing is edited.
          ...product.mediaVariation,
          GST: MEDIA_GST_RATE,
          unit: 'Screen',
          Timeline: 'Week',
          MinOrderQuantity: '1',
          MaxOrderQuantity: '1',
          PricePerUnit: prices.mrp,
          DiscountedPrice: prices.offer,
        },
        tags,
      });
      void navigate(`/mediaoffline/mediaofflinehoardingtechinfo/${id}`);
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Could not save. Please try again.'));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <MediaStepShell
      category="mediaoffline"
      step={2}
      title="Hoarding Product Information"
      product={product}
      pricing={toCardPricing(prices)}
    >
      <form onSubmit={save} className="grid grid-cols-[minmax(0,1fr)] gap-4">
        <FormCard
          icon={MapPin}
          title="Select State"
          desc="The state your hoardings stand in. Used for rows that have no state in the file."
        >
          <div className="sm:max-w-[320px]">
            <SelectField
              id="hoarding-state"
              label="State"
              placeholder="Select state"
              value={state}
              onChange={setState}
              options={state && !STATES.includes(state) ? [state, ...STATES] : STATES}
            />
          </div>
        </FormCard>

        <SheetUploadCard
          title="Upload your hoardings"
          desc="Download the Excel template, fill in your hoarding details, and upload it back."
          templateUrl={TEMPLATE_URL}
          note="Note: Inside uploaded excel rates should be as per day."
          noun="hoardings"
          count={hasList ? rows.length : 0}
          fileName={fileName}
          isUploading={isUploading}
          isLocked={!state}
          lockedText="Please select a state first"
          onFile={uploadSheet}
        />

        {rows.length > 0 && (
          <SheetRowsCard
            title="Hoarding Data Preview"
            rows={rows}
            columns={HOARDING_COLUMNS}
            prices={prices}
          />
        )}

        <TagsCard tags={tags} onChange={setTags} />

        <StepActions
          stillNeeded={stillNeeded}
          isSaving={isSaving}
          isBusy={isUploading}
          onBack={() => navigate(`/mediaoffline/general-info/${id}`)}
          onCancel={() => confirmCancel(navigate)}
        />
      </form>
    </MediaStepShell>
  );
}
