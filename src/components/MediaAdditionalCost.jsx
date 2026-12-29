import React, { useState } from 'react';
import { Plus, ReceiptText } from 'lucide-react';
import bxitoken from '../assets/Images/CommonImages/BXIToken.png';
import {
  LISTING_GST_RATE_OPTIONS,
  formatListingGstPercentLabel,
  normalizeListingGstRate,
} from '../utils/gstOptions';
import { formatAmount } from '../utils/listingCardPrice';
import {
  ChoiceChip,
  DASHED_BUTTON,
  FormCard,
  InfoTip,
  OptionalTag,
  OUTLINE_BUTTON,
  PRIMARY_BUTTON,
  SavedRow,
} from './ListingFormParts';
import { FixedField } from './MediaFormFields';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';

const EMPTY = {
  ReasonOfCost: '',
  AdCostApplicableOn: 'All',
  CostPrice: '',
  currencyType: '₹',
  AdCostHSN: '',
  AdCostGST: '',
};
const FIELD = 'grid grid-cols-[minmax(0,1fr)] content-start gap-2';

const toDraft = (cost) => ({
  ...EMPTY,
  ...cost,
  CostPrice: String(cost.CostPrice ?? ''),
  AdCostHSN: String(cost.AdCostHSN ?? ''),
  AdCostGST: normalizeListingGstRate(cost.AdCostGST),
});

const getHsnProblem = (hsn) => {
  if (!/^(\d{4}|\d{6}|\d{8})$/.test(hsn)) return 'HSN must be 4, 6, or 8 digits';
  return /^0+$/.test(hsn) ? 'HSN cannot be all zeros' : '';
};

const getErrors = (draft, checkHsn) => {
  const errors = {};
  if (!draft.ReasonOfCost.trim()) errors.ReasonOfCost = 'Reason of cost is required';
  if (draft.CostPrice === '') errors.CostPrice = 'Cost price is required';
  else if (!(Number(draft.CostPrice) > 0)) errors.CostPrice = 'Cost price cannot be zero';
  const hsnProblem = checkHsn(draft.AdCostHSN);
  if (hsnProblem) errors.AdCostHSN = hsnProblem;
  if (draft.AdCostGST === '') errors.AdCostGST = 'Select GST rate';
  return errors;
};

const Problem = ({ text }) => (text ? <p className="text-sm text-red-600">{text}</p> : null);

/** Extra charges of a listing. With `fixedGst` the seller cannot choose the rate. `onSave(cost, index)`: index is null for a new one. */
export default function MediaAdditionalCost({
  costs,
  onSave,
  onRemove,
  checkHsn = getHsnProblem,
  applicableLabel = 'Applicable on (per insertion)',
  fixedGst,
}) {
  const [draft, setDraft] = useState(null);
  const [editIndex, setEditIndex] = useState(null);
  const [errors, setErrors] = useState({});
  const set = (key, value) => setDraft((prev) => ({ ...prev, [key]: value }));

  const open = (index) => {
    setEditIndex(index);
    setErrors({});
    setDraft({
      ...(index === null ? EMPTY : toDraft(costs[index])),
      ...(fixedGst && { AdCostGST: fixedGst }),
    });
  };
  const close = () => {
    setDraft(null);
    setEditIndex(null);
  };
  const save = () => {
    const found = getErrors(draft, checkHsn);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    onSave(draft, editIndex);
    close();
  };
  // Enter saves this cost instead of the whole page.
  const onKeyDown = (e) => {
    if (e.key === 'Enter' && e.target.tagName === 'INPUT') {
      e.preventDefault();
      save();
    }
  };

  return (
    <FormCard
      icon={ReceiptText}
      title="Additional Cost"
      desc="Additional cost is not mandatory."
      aside={<OptionalTag />}
    >
      {costs.length > 0 && (
        <ul className="grid grid-cols-[minmax(0,1fr)] gap-3">
          {costs.map((cost, index) => (
            <SavedRow
              key={cost.id || index}
              testId="other-cost-row"
              title={cost.ReasonOfCost}
              price={
                cost.currencyType === 'BXITokens' ? (
                  <span className="inline-flex items-center gap-1">
                    <img src={bxitoken} alt="Trade Credits" className="h-4 w-4" />
                    {formatAmount(Number(String(cost.CostPrice).replace(/,/g, '')))}
                  </span>
                ) : (
                  `₹${formatAmount(Number(String(cost.CostPrice).replace(/,/g, '')))}`
                )
              }
              facts={[
                ['Applicable on', cost.AdCostApplicableOn === 'PerUnit' ? 'Per Unit' : 'One Time Cost'],
                ['HSN', cost.AdCostHSN],
                ['GST', formatListingGstPercentLabel(cost.AdCostGST)],
              ]}
              active={editIndex === index}
              onEdit={() => open(index)}
              onRemove={() => {
                close();
                onRemove(index);
              }}
              removeLabel={`Remove ${cost.ReasonOfCost}`}
            />
          ))}
        </ul>
      )}

      {draft ? (
        <div onKeyDown={onKeyDown} className="grid grid-cols-[minmax(0,1fr)] gap-4">
          <div className={FIELD}>
            <Label htmlFor="cost-reason">
              Reason Of Cost <span className="text-red-500">*</span>
            </Label>
            <Input
              id="cost-reason"
              maxLength={75}
              placeholder="e.g. content management, printing & mounting, conversion charges"
              value={draft.ReasonOfCost}
              onChange={(e) => set('ReasonOfCost', e.target.value)}
            />
            <Problem text={errors.ReasonOfCost} />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className={FIELD}>
              <Label>{applicableLabel}</Label>
              <div className="flex gap-2">
                {[
                  ['All', 'One Time Cost'],
                  ['PerUnit', 'Per Unit'],
                ].map(([value, label]) => (
                  <ChoiceChip
                    key={value}
                    className="h-11 px-3"
                    selected={draft.AdCostApplicableOn === value}
                    onClick={() => set('AdCostApplicableOn', value)}
                  >
                    {label}
                  </ChoiceChip>
                ))}
              </div>
            </div>
            <div className={FIELD}>
              <div className="flex items-center text-sm">
                <Label htmlFor="cost-price">
                  Cost (excl. GST) <span className="text-red-500">*</span>
                </Label>
                <InfoTip label="About the cost currency">
                  Do you wish to collect this as Trade Credits OR INR?
                </InfoTip>
              </div>
              <div className="flex gap-2">
                <Input
                  id="cost-price"
                  inputMode="decimal"
                  maxLength={15}
                  placeholder="Eg. 1000"
                  value={draft.CostPrice}
                  onChange={(e) => {
                    const [whole, ...rest] = e.target.value.replace(/[^0-9.]+/g, '').split('.');
                    set('CostPrice', rest.length ? `${whole}.${rest.join('')}` : whole);
                  }}
                />
                <ChoiceChip
                  aria-label="INR"
                  className="h-11 shrink-0"
                  selected={draft.currencyType === '₹'}
                  onClick={() => set('currencyType', '₹')}
                >
                  ₹
                </ChoiceChip>
                <ChoiceChip
                  aria-label="Trade Credits"
                  className="h-11 shrink-0"
                  selected={draft.currencyType === 'BXITokens'}
                  onClick={() => set('currencyType', 'BXITokens')}
                >
                  <img src={bxitoken} alt="" className="h-5 w-5" />
                </ChoiceChip>
              </div>
              <Problem text={errors.CostPrice} />
            </div>
            <div className={FIELD}>
              <Label htmlFor="cost-hsn">
                HSN <span className="text-red-500">*</span>
              </Label>
              <Input
                id="cost-hsn"
                inputMode="numeric"
                maxLength={8}
                placeholder="998346"
                value={draft.AdCostHSN}
                onChange={(e) => set('AdCostHSN', e.target.value.replace(/\D/g, ''))}
              />
              <Problem text={errors.AdCostHSN} />
            </div>
            {fixedGst ? (
              <FixedField label="GST" value={`${fixedGst}%`} />
            ) : (
              <div className={FIELD}>
                <Label htmlFor="cost-gst">
                  GST <span className="text-red-500">*</span>
                </Label>
                <Select value={draft.AdCostGST} onValueChange={(value) => set('AdCostGST', value)}>
                  <SelectTrigger id="cost-gst">
                    <SelectValue placeholder="Select GST rate" />
                  </SelectTrigger>
                  <SelectContent>
                    {LISTING_GST_RATE_OPTIONS.map((rate) => (
                      <SelectItem key={rate} value={rate}>
                        {formatListingGstPercentLabel(rate)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Problem text={errors.AdCostGST} />
              </div>
            )}
          </div>
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" onClick={close} className={OUTLINE_BUTTON}>
              Cancel
            </Button>
            <Button type="button" onClick={save} className={PRIMARY_BUTTON}>
              {editIndex === null ? 'Add Additional Cost' : 'Update Additional Cost'}
            </Button>
          </div>
        </div>
      ) : (
        <Button
          type="button"
          variant="outline"
          onClick={() => open(null)}
          className={DASHED_BUTTON}
          data-testid="btn-open-cost"
        >
          <Plus aria-hidden />
          {costs.length > 0 ? 'Add another cost' : 'Add a cost'}
        </Button>
      )}
    </FormCard>
  );
}
