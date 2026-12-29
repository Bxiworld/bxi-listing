import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { FormLoading, StepActions, confirmCancel } from '../../components/MediaFormFields';
import MediaStepShell, { LOAD_ERROR, useMediaListing } from '../../components/MediaStepShell';
import {
  SheetRowsCard,
  SheetUploadCard,
  getLowestPrices,
  isExcelFile,
  toCardPricing,
} from '../../components/ScreenSheet';
import api from '../../utils/api';
import { getApiErrorMessage } from '../../utils/apiError';
import { MEDIA_GST_RATE } from '../../utils/gstOptions';
import { SCREEN_COLUMNS, toScreenRows } from '../../utils/screenSheets';

const TEMPLATE_URL =
  'https://mediajourneyexcel.sfo3.cdn.digitaloceanspaces.com/Digital_Screens_Media_Template.xlsx';

const getScreens = async (product) => {
  if (product.DigitalAds_screen_id) {
    const response = await api.get(
      `/product/DigitalAdsScreenGetById/${product.DigitalAds_screen_id}`,
    );
    return toScreenRows(response?.data?.data?.digitalAdsScreens);
  }
  return [];
};

export default function DigitalScreensProductInfo() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { product, loadFailed } = useMediaListing(id);
  const [rows, setRows] = useState(null);
  const [rowsFailed, setRowsFailed] = useState(false);
  const [fileName, setFileName] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!product) return undefined;
    let isCurrent = true;
    getScreens(product)
      .then((screens) => isCurrent && setRows(screens))
      .catch(() => isCurrent && setRowsFailed(true));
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
      toast.error('Please upload a valid Excel file (.xls or .xlsx)');
      return;
    }
    const formData = new window.FormData();
    formData.append('file', file);
    formData.append('ProductId', id);
    formData.append('ProductType', 'Media');
    formData.append('ProductSubCategory', 'Digital ADs');
    formData.append('ProductCategory', 'MediaOnline');
    formData.append('ProductUploadStatus', 'productinformation');
    formData.append('ListingType', 'Media');
    setIsUploading(true);
    try {
      const response = await api.post('/product/DigitalAds_Excel_Process', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const screens = toScreenRows(response?.data?.data?.digitalAdsScreens);
      setRows(screens);
      setFileName(file.name);
      if (screens.length === 0) toast.error('The Excel file has no screen rows');
      else toast.success('File uploaded successfully');
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Upload failed'));
    } finally {
      setIsUploading(false);
    }
  };

  const stillNeeded = [
    rows.length === 0 && 'the Excel file',
    rows.length > 0 &&
      (!prices.mrp || !prices.offer) &&
      'MRP and Discounted Price in the Excel file',
  ].filter(Boolean);

  const save = async (e) => {
    e.preventDefault();
    if (stillNeeded.length > 0 || isSaving || isUploading) return;
    const first = rows[0];
    const saved = product.mediaVariation || {};
    const mediaVariation = {
      // Keeps what was filled in on the next step when a listing is edited.
      ...saved,
      location: first.location ?? '',
      city: first.city ?? '',
      state: first.state ?? '',
      propertyName: first.propertyName ?? '',
      mediaSiteCode: String(first.mediaSiteCode ?? ''),
      numberOfScreens: Number(first.numberOfScreens) || 1,
      remarks: first.remarks ?? '',
      mrp: prices.mrp,
      discountedPrice: prices.offer,
      repetition: saved.repetition || '',
      dimensionSize: saved.dimensionSize || '',
      minOrderQuantityunit: Number(saved.minOrderQuantityunit) || 1,
      maxOrderQuantityunit: Number(saved.maxOrderQuantityunit) || 1,
      GST: MEDIA_GST_RATE,
      HSN: saved.HSN || '',
      PricePerUnit: prices.mrp,
      DiscountedPrice: prices.offer,
      Timeline: 'Day',
      unit: 'Screen',
    };
    setIsSaving(true);
    try {
      await api.post('/product/product_mutation_digitalads', {
        id,
        ProductId: id,
        ProductUploadStatus: 'productinformation',
        ListingType: 'Media',
        tags: product.tags || [],
        mediaVariation,
        ProductsVariantions: [mediaVariation],
        ProductQuantity: mediaVariation.maxOrderQuantityunit,
        PricePerUnit: prices.mrp,
        DiscountedPrice: prices.offer,
        GST: mediaVariation.GST,
      });
      void navigate(`/mediaonline/mediaonlinedigitalscreenstechinfo/${id}`);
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
      title="Digital Screens – Media Information"
      product={product}
      pricing={toCardPricing(prices)}
    >
      <form onSubmit={save} className="grid grid-cols-[minmax(0,1fr)] gap-4">
        <SheetUploadCard
          title="Upload Excel (Digital Screens template)"
          desc="Every screen you want to sell, with its price."
          templateUrl={TEMPLATE_URL}
          note="Note: Inside uploaded excel rates should be as per min no. of days listed."
          noun="screens"
          count={rows.length}
          fileName={fileName}
          isUploading={isUploading}
          onFile={uploadSheet}
        />
        {rows.length > 0 && (
          <SheetRowsCard title="Digital Screens" rows={rows} columns={SCREEN_COLUMNS} prices={prices} />
        )}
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
