import React from 'react';
import MediaTechInfoForm from '../../components/MediaTechInfoForm';

const NEWSPAPER_SUBCATEGORY_ID = '647713dcb530d22fce1f6c36';
const PRINT_SUBCATEGORY_NAMES = [
  'News Papers / Magazines',
  'Newspaper',
  'Magazines',
  'Flyers',
  'Electricity bills',
  'Boarding Pass',
];

const PRINT_DOCS = ['Videos', 'Pictures', 'DigitalCopy', 'HardCopy', 'Other'];
const BTL_DOCS = ['Videos', 'Pictures', 'Other'];
const DEFAULT_DOCS = [
  'Videos',
  'Pictures',
  'LogReport',
  'inspectionPass',
  'ExhibitionCertificate',
  'Other',
];

/** Older listings may have no media type saved. Storage then holds the one just chosen. */
const readStored = (key) => sessionStorage.getItem(key) || localStorage.getItem(key) || '';

const getRules = (product) => {
  const hasOwnType = Boolean(product.mediaCategory || product.mediaJourney);
  const mediaCategory = hasOwnType ? product.mediaCategory : readStored('mediaCategory');
  const mediaJourney = hasOwnType ? product.mediaJourney : readStored('mediaJourney');
  const isPrint =
    mediaCategory === 'print' ||
    mediaJourney === 'newspaper' ||
    product.ProductSubCategory === NEWSPAPER_SUBCATEGORY_ID ||
    PRINT_SUBCATEGORY_NAMES.includes(product.ProductSubCategoryName) ||
    PRINT_SUBCATEGORY_NAMES.includes(product.ProductSubCategory);
  const isBtl = mediaCategory === 'offlinebtl' || mediaJourney === 'btl';
  return {
    docKeys: isPrint ? PRINT_DOCS : isBtl ? BTL_DOCS : DEFAULT_DOCS,
    dropsOtherDocs: isPrint || isBtl,
    isRadio: false,
    hasLoopTime: false,
  };
};

const getExtraPayload = (product) => {
  const copyType = product.mediaVariation?.copyType || product.copyType || 'digital';
  return { copyType, mediaVariation: { copyType } };
};

const MediaOfflineTechInfo = () => (
  <MediaTechInfoForm
    category="mediaoffline"
    getRules={getRules}
    getExtraPayload={getExtraPayload}
  />
);

export default MediaOfflineTechInfo;
