import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import api from '../utils/api';
import { getApiErrorMessage } from '../utils/apiError';
import {
  checkboxStateToSupportingArray,
  supportingDocsToCheckboxState,
} from '../utils/supportingBuyerDocs';
import MediaAdditionalCost from './MediaAdditionalCost';
import {
  FeaturesCard,
  FormLoading,
  RemarksCard,
  StepActions,
  SupportingDocsCard,
  TagsCard,
  confirmCancel,
  isBlank,
  missingFeaturesText,
  toFeatureOptions,
  useMediaFeatureRows,
} from './MediaFormFields';
import MediaStepShell, { LOAD_ERROR, useMediaListing } from './MediaStepShell';

/** HSN is 4, 6 or 8 digits and not all zeros. Empty while typing is not an error. */
export const getHsnProblem = (hsn) => {
  if (!hsn) return '';
  if (/^0+$/.test(hsn)) return 'HSN cannot be all zeros';
  return /^(\d{4}|\d{6}|\d{8})$/.test(hsn) ? '' : 'HSN must be 4, 6, or 8 digits';
};

const toList = (value) => {
  if (Array.isArray(value)) return value;
  return isBlank(value) ? [] : [value];
};

/**
 * Step 3 of listings that are made from an Excel file (multiplex, digital screens, hoardings).
 * They differ only in the ad details, which each page passes in:
 * - `readForm(product)`: the starting values
 * - `getMissing(form, product)`: names of what is not filled in yet
 * - `getPayload(form, product)`: what this page adds to the saved body
 * - `children({ form, set, change, product })`: the fields
 */
export default function ScreensTechInfoForm({
  category,
  title,
  info,
  docKeys,
  docOptions,
  featureAllowlist,
  readForm,
  getMissing,
  getPayload,
  saveUrl,
  getBackPath,
  getNextPath,
  children,
}) {
  const { id } = useParams();
  const navigate = useNavigate();
  const { product, loadFailed } = useMediaListing(id);
  const featureRows = useMediaFeatureRows();
  const [form, setForm] = useState(null);
  const [docs, setDocs] = useState({});
  const [costs, setCosts] = useState([]);
  const [features, setFeatures] = useState([]);
  const [remarks, setRemarks] = useState([]);
  const [tags, setTags] = useState([]);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!product) return;
    setForm(readForm(product));
    setDocs(supportingDocsToCheckboxState(product.WhatSupportingYouWouldGiveToBuyer, docOptions));
    setCosts(toList(product.OtherCost).filter(Boolean));
    setFeatures(toList(product.ProductFeatures));
    setRemarks(toList(product.OtherInformationBuyerMustKnowOrRemarks));
    setTags(toList(product.tags));
    // The form is filled once, when the listing arrives.
  }, [product]);

  if (!form) return <FormLoading error={loadFailed && LOAD_ERROR} />;

  const change = (values) => setForm((prev) => ({ ...prev, ...values }));
  const set = (key) => (value) => change({ [key]: value?.target ? value.target.value : value });

  const chosenDocs = checkboxStateToSupportingArray(docs, docOptions).filter((key) =>
    docKeys.includes(key),
  );
  const stillNeeded = [
    ...getMissing(form, product),
    chosenDocs.length === 0 && 'a supporting document',
    missingFeaturesText(features),
    tags.length === 0 && 'Tags',
  ].filter(Boolean);

  const save = async (e) => {
    e.preventDefault();
    if (stillNeeded.length > 0 || isSaving) return;
    setIsSaving(true);
    try {
      await api.post(saveUrl, {
        id,
        ProductId: id,
        ProductQuantity: 0,
        WhatSupportingYouWouldGiveToBuyer: chosenDocs,
        OtherCost: costs,
        ProductFeatures: features,
        OtherInformationBuyerMustKnowOrRemarks: remarks,
        ProductUploadStatus: 'technicalinformation',
        ListingType: 'Media',
        tags,
        ...getPayload(form, product),
      });
      void navigate(getNextPath(id));
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Could not save. Please try again.'));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <MediaStepShell category={category} step={3} title={title} info={info} product={product}>
      <form onSubmit={save} className="grid grid-cols-[minmax(0,1fr)] gap-4">
        {children({ form, set, change, product })}

        <SupportingDocsCard
          title="What supporting document would you give to the Buyer?"
          docKeys={docKeys}
          docs={docs}
          onChange={setDocs}
        />
        <MediaAdditionalCost
          costs={costs}
          onSave={(cost, index) =>
            setCosts(
              index === null ? [...costs, cost] : costs.map((c, i) => (i === index ? cost : c)),
            )
          }
          onRemove={(index) => setCosts(costs.filter((_, i) => i !== index))}
        />
        <FeaturesCard
          items={features}
          onChange={setFeatures}
          options={toFeatureOptions(featureRows, features, featureAllowlist)}
          hasList={featureRows.length > 0}
        />
        <TagsCard tags={tags} onChange={setTags} />
        <RemarksCard remarks={remarks} onChange={setRemarks} />

        <StepActions
          stillNeeded={stillNeeded}
          isSaving={isSaving}
          onBack={() => navigate(getBackPath(id))}
          onCancel={() => confirmCancel(navigate)}
        />
      </form>
    </MediaStepShell>
  );
}
