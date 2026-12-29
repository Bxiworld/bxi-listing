import React from 'react';
import MediaTechInfoForm from '../../components/MediaTechInfoForm';
import { RADIO_SUPPORTING_DOC_KEYS, getMediaListingProfile } from '../../config/mediaListingProfiles';

const RADIO_SUBCATEGORY_ID = '65029534eaa5251874e8c6c1';

const DOC_ORDER = [
  'Videos',
  'Pictures',
  'LogReport',
  'telecastCertificate',
  'broadcastCertificate',
  'inspectionPass',
  'ExhibitionCertificate',
  'Other',
];

const getRules = (product) => {
  const profile = getMediaListingProfile(product);
  const isRadio =
    profile.key === 'radio' ||
    product.ProductSubCategoryName === 'Radio' ||
    product.ProductSubCategory === RADIO_SUBCATEGORY_ID;
  const allowed = profile.supportingDocKeys || (isRadio ? RADIO_SUPPORTING_DOC_KEYS : null);
  return {
    docKeys: DOC_ORDER.filter((key) =>
      allowed ? allowed.includes(key) : key !== 'telecastCertificate',
    ),
    dropsOtherDocs: Boolean(allowed),
    isRadio,
    // Airport listings give the loop time in the step before this one.
    hasLoopTime: profile.loopTimeField && profile.key !== 'airport',
  };
};

const getExtraPayload = () => ({ BXISpace: false, UploadLink: '' });

const MediaOnlineTechInfo = () => (
  <MediaTechInfoForm
    category="mediaonline"
    getRules={getRules}
    getExtraPayload={getExtraPayload}
  />
);

export default MediaOnlineTechInfo;
