import React, { useEffect, useState } from 'react';
import { toast } from 'sonner';
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Bus,
  Camera,
  Check,
  CircleEllipsis,
  ClipboardList,
  FileText,
  Map as MapIcon,
  MessageSquareText,
  MonitorDown,
  Radio,
  Sparkles,
  Tag,
  Ticket,
  Tv,
  Video,
  X,
} from 'lucide-react';
import { filterFeatureDropdownRows } from '../config/mediaListingProfiles';
import { cn } from '../lib/utils';
import api from '../utils/api';
import {
  ChoiceChip,
  ERROR_BOX,
  FormActionBar,
  FormCard,
  OptionalTag,
  OUTLINE_BUTTON,
  PRIMARY_BUTTON,
} from './ListingFormParts';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';

export const FIELD = 'grid grid-cols-[minmax(0,1fr)] content-start gap-2';
export const FEATURE_MIN = 5;
export const FEATURE_MAX = 20;

export const isBlank = (value) =>
  value === undefined || value === null || String(value).trim() === '';

export const blockLeadingSpace = (e) => {
  if (e.key === ' ' && e.target.selectionStart === 0) e.preventDefault();
};

const onEnter = (action) => (e) => {
  if (e.key !== 'Enter') return;
  e.preventDefault();
  action();
};

export const Required = () => <span className="text-red-500">*</span>;

/** `error` is a message, or a react-hook-form error. */
export const Problem = ({ error }) => {
  const message = typeof error === 'string' ? error : error?.message;
  return message ? <p className="text-sm text-red-600">{message}</p> : null;
};

/** Text field for forms that keep their values in one `form` state object. */
export const TextField = ({ id, label, required = true, error, hint, className, ...props }) => (
  <div className={FIELD}>
    <Label htmlFor={id}>
      {label} {required && <Required />}
    </Label>
    <Input
      id={id}
      onKeyDown={blockLeadingSpace}
      className={cn(error && 'border-red-500', className)}
      {...props}
    />
    {hint && !error && <p className="text-[13px] leading-5 text-[#334155]">{hint}</p>}
    <Problem error={error} />
  </div>
);

/** `options` are plain texts or { value, label, disabled }. */
export const SelectField = ({
  id,
  label,
  required = true,
  value,
  onChange,
  options,
  placeholder,
  disabled,
  error,
}) => (
  <div className={FIELD}>
    <Label htmlFor={id}>
      {label} {required && <Required />}
    </Label>
    {/* Radix can report an empty value while its options load, so empty picks are ignored. */}
    <Select
      value={isBlank(value) ? '' : String(value)}
      disabled={disabled}
      onValueChange={(next) => next && onChange(next)}
    >
      <SelectTrigger id={id} className={error ? 'border-red-500' : ''}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => {
          const item = typeof option === 'object' ? option : { value: option, label: option };
          return (
            <SelectItem key={item.value} value={item.value} disabled={item.disabled}>
              {item.label}
            </SelectItem>
          );
        })}
      </SelectContent>
    </Select>
    <Problem error={error} />
  </div>
);

/** Keeps a saved value on screen when it is not one of today's choices. */
export const withSaved = (options, value) =>
  isBlank(value) || options.some((option) => String(option.value) === String(value))
    ? options
    : [...options, { value, label: String(value) }];

export const ChipField = ({
  label,
  options,
  value,
  error,
  onPick,
  isDisabled,
  suffix = '',
  required = true,
}) => (
  <div className={FIELD} role="group" aria-label={label}>
    <p className="text-sm font-medium text-[#0F172A]">
      {label} {required && <Required />}
    </p>
    <div className="flex flex-wrap gap-2">
      {options.map((option) => (
        <ChoiceChip
          key={option.value}
          selected={!isBlank(value) && String(value) === String(option.value)}
          disabled={isDisabled?.(option.value)}
          onClick={() => onPick(option.value)}
        >
          {option.label}
          {suffix}
        </ChoiceChip>
      ))}
    </div>
    <Problem error={error} />
  </div>
);

/** A value this kind of media always has, so there is nothing to choose. */
export const FixedField = ({ label, value }) => (
  <div className={FIELD}>
    <p className="text-sm font-medium text-[#0F172A]">{label}</p>
    <p className="flex h-11 items-center rounded-lg border border-dashed border-[#E2E8F0] px-3 text-sm font-semibold text-[#0F172A]">
      {value}
    </p>
  </div>
);

export const RemoveButton = ({ label, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    aria-label={label}
    className="shrink-0 rounded p-1 text-[#334155] hover:text-[#B91C1C]"
  >
    <X className="h-4 w-4" />
  </button>
);

/** Shown until the listing has loaded, so a blank form can never be saved over it. */
export const FormLoading = ({ error }) => (
  <div className="flex min-h-[50vh] items-center justify-center px-4 text-sm font-medium text-[#334155]">
    {error ? <p className={ERROR_BOX}>{error}</p> : 'Loading...'}
  </div>
);

const DOCS = {
  Videos: { icon: Video, label: 'Videos', hint: 'Clips of the ad running' },
  Pictures: { icon: Camera, label: 'Pictures', hint: 'Photos of the ad on display' },
  LogReport: { icon: ClipboardList, label: 'Log Report', hint: 'When and how often the ad ran' },
  plottingReport: {
    icon: MapIcon,
    label: 'Plotting report',
    hint: 'Which screens the ad ran on',
  },
  estimatedFleets: {
    icon: Bus,
    label: 'Estimated Fleets',
    hint: 'How many vehicles carried the ad',
  },
  telecastCertificate: {
    icon: Tv,
    label: 'Telecast Certificate',
    hint: 'Proof from the channel that it aired',
  },
  broadcastCertificate: {
    icon: Radio,
    label: 'Broadcast Certificate',
    hint: 'Proof from the station that it aired',
  },
  inspectionPass: {
    icon: Ticket,
    label: 'Inspection pass',
    hint: 'Entry to check the ad on site',
  },
  ExhibitionCertificate: {
    icon: BadgeCheck,
    label: 'Exhibition Certificate',
    hint: 'Proof that the ad was shown',
  },
  DigitalCopy: { icon: MonitorDown, label: 'Digital Copy', hint: 'A soft copy of the printed ad' },
  HardCopy: { icon: FileText, label: 'Hard Copy', hint: 'The printed copy itself' },
  Other: { icon: CircleEllipsis, label: 'Other', hint: 'Any other proof you can share' },
};

const DocTile = ({ docKey, checked, onChange }) => {
  const { icon: Icon, label, hint } = DOCS[docKey];
  return (
    <label
      className={cn(
        'flex cursor-pointer items-center gap-3 rounded-xl border p-3 transition-colors focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[#C64091]',
        checked ? 'border-[#C64091] bg-[#FEF7FC]' : 'border-[#E2E8F0] bg-white hover:border-[#C64091]',
      )}
    >
      <input
        type="checkbox"
        aria-label={label}
        className="sr-only"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span
        className={cn(
          'grid h-10 w-10 shrink-0 place-items-center rounded-lg',
          checked ? 'bg-[#C64091] text-white' : 'bg-[#FCE7F3] text-[#C64091]',
        )}
      >
        <Icon className="h-5 w-5" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-[#0F172A]">{label}</span>
        <span className="block text-[13px] leading-5 text-[#334155]">{hint}</span>
      </span>
      <span
        aria-hidden
        className={cn(
          'grid h-5 w-5 shrink-0 place-items-center rounded-md border',
          checked ? 'border-[#C64091] bg-[#C64091] text-white' : 'border-[#94A3B8] bg-white',
        )}
      >
        {checked && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
      </span>
    </label>
  );
};

/** `docs` is the checkbox state from utils/supportingBuyerDocs. */
export const SupportingDocsCard = ({ title, docKeys, docs, onChange }) => {
  const count = docKeys.filter((key) => docs[key]).length;
  return (
    <FormCard
      icon={BadgeCheck}
      title={
        <>
          {title} <Required />
        </>
      }
      desc="Proof that the ad ran. Choose one or more."
      aside={
        count > 0 && (
          <span className="shrink-0 rounded-md bg-[#DCFCE7] px-2 text-xs font-semibold leading-6 text-[#15803D]">
            {count} selected
          </span>
        )
      }
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {docKeys.map((key) => (
          <DocTile
            key={key}
            docKey={key}
            checked={Boolean(docs[key])}
            onChange={(checked) => onChange({ ...docs, [key]: checked })}
          />
        ))}
      </div>
    </FormCard>
  );
};

/** The feature names sellers can pick from. An empty list means they type their own. */
export function useMediaFeatureRows() {
  const [rows, setRows] = useState([]);
  useEffect(() => {
    let isCurrent = true;
    const load = async () => {
      try {
        const response = await api.get('mediaonlinesinfeature/Get_media_onlinesinglefea');
        const raw = response?.data ?? response;
        const list = Array.isArray(raw) ? raw : (raw?.data ?? []);
        if (!isCurrent) return;
        setRows(
          list
            .slice()
            .sort((a, b) =>
              (a.MediaonlineFeaturesingle || '').localeCompare(b.MediaonlineFeaturesingle || ''),
            ),
        );
      } catch {
        // The seller can still type a feature name.
      }
    };
    void load();
    return () => {
      isCurrent = false;
    };
  }, []);
  return rows;
}

/** "Other" can be added more than once. Every other feature only once. */
const isRepeatableFeature = (name) => /^others?$/i.test(String(name ?? '').trim());

export const usedFeatureNames = (items) =>
  items.map((item) => item.name).filter((name) => !isRepeatableFeature(name));

export const toFeatureOptions = (rows, items, allowlist, blocklist) =>
  filterFeatureDropdownRows(rows, allowlist, usedFeatureNames(items), blocklist)
    .filter((row) => row.MediaonlineFeaturesingle)
    .map((row) => ({
      value: row.MediaonlineFeaturesingle,
      label: row.MediaonlineFeaturesingle,
      disabled: Boolean(row.IsHead),
    }));

export const missingFeaturesText = (items) => {
  const missing = FEATURE_MIN - items.length;
  return missing > 0 && `${missing} more feature${missing > 1 ? 's' : ''}`;
};

export const FeaturesCard = ({
  items,
  onChange,
  options,
  hasList,
  title = 'Key Features',
  desc = 'Select the best features that describe your brand/media. The more features you write the more you are discovered.',
  example = 'Eg. Larger then Life Ads Across the Large Screens',
}) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const missing = FEATURE_MIN - items.length;

  const add = () => {
    const text = description.trim();
    if (items.length >= FEATURE_MAX) {
      toast.error('Features cannot be more than 20');
      return;
    }
    if (!name.trim() || !text) {
      toast.error('Please fill the proper features and description');
      return;
    }
    if (!isRepeatableFeature(name) && items.some((item) => item.name === name.trim())) {
      toast.error('Please fill the unique key feature');
      return;
    }
    onChange([...items, { name: name.trim(), description: text }]);
    setName('');
    setDescription('');
  };

  return (
    <FormCard
      icon={Sparkles}
      title={title}
      desc={desc}
      aside={
        <span
          className={cn(
            'shrink-0 rounded-md px-2 text-xs font-semibold leading-6',
            missing > 0 ? 'bg-[#FEF3C7] text-[#92400E]' : 'bg-[#DCFCE7] text-[#15803D]',
          )}
        >
          {missing > 0 ? `${items.length} of ${FEATURE_MIN} needed` : `${items.length} added`}
        </span>
      }
    >
      <div aria-hidden className="grid grid-cols-5 gap-1.5">
        {Array.from({ length: FEATURE_MIN }, (_, i) => (
          <span
            key={i}
            className={cn('h-1.5 rounded-full', i < items.length ? 'bg-[#C64091]' : 'bg-[#E2E8F0]')}
          />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
        <div className={FIELD}>
          <Label htmlFor="feature-name">Select Best Features</Label>
          {hasList ? (
            <Select value={name} onValueChange={setName}>
              <SelectTrigger id="feature-name">
                <SelectValue placeholder="Select a feature" />
              </SelectTrigger>
              <SelectContent>
                {options.map((option, index) => (
                  <SelectItem
                    key={`${option.value}-${index}`}
                    value={option.value}
                    disabled={option.disabled}
                  >
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : (
            <Input
              id="feature-name"
              placeholder="Eg. Reach"
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={onEnter(add)}
            />
          )}
        </div>
        <div className={FIELD}>
          <Label htmlFor="feature-description">Feature Description</Label>
          <Input
            id="feature-description"
            maxLength={75}
            placeholder={example}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            onKeyDown={onEnter(add)}
          />
        </div>
        <div className="flex items-end">
          <Button
            type="button"
            onClick={add}
            disabled={items.length >= FEATURE_MAX || !name.trim() || !description.trim()}
            className={cn(PRIMARY_BUTTON, 'w-full')}
          >
            Add Feature
          </Button>
        </div>
      </div>
      {items.length > 0 && (
        <ul className="grid gap-3 md:grid-cols-2">
          {items.map((item, index) => (
            <li
              key={`${item.name}-${index}`}
              className="flex min-w-0 items-start justify-between gap-3 rounded-xl border border-[#E2E8F0] px-4 py-3"
            >
              <div className="min-w-0">
                <p className="break-words text-sm font-semibold text-[#0F172A]">{item.name}</p>
                <p className="mt-0.5 break-words text-[13px] leading-5 text-[#334155]">
                  {item.description}
                </p>
              </div>
              <RemoveButton
                label={`Remove ${item.name}`}
                onClick={() => onChange(items.filter((_, i) => i !== index))}
              />
            </li>
          ))}
        </ul>
      )}
    </FormCard>
  );
};

/** A box that adds one text at a time to a list, without repeats. */
const AddTextRow = ({ label, placeholder, maxLength, list, onChange }) => {
  const [text, setText] = useState('');
  const add = () => {
    const next = text.trim();
    if (!next) return;
    if (!list.includes(next)) onChange([...list, next]);
    setText('');
  };
  return (
    <div className="flex gap-2">
      <Input
        aria-label={label}
        placeholder={placeholder}
        maxLength={maxLength}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={onEnter(add)}
      />
      <Button
        type="button"
        variant="outline"
        onClick={add}
        disabled={!text.trim()}
        className={OUTLINE_BUTTON}
      >
        Add
      </Button>
    </div>
  );
};

export const TagsCard = ({ tags, onChange }) => (
  <FormCard
    icon={Tag}
    title={
      <>
        Tags <Required />
      </>
    }
    desc="Keywords that can improve your search visibility on marketplace"
  >
    <AddTextRow label="Add Tags" placeholder="Add Tags" maxLength={15} list={tags} onChange={onChange} />
    {tags.length > 0 && (
      <ul className="flex flex-wrap gap-2">
        {tags.map((tag) => (
          <li
            key={tag}
            className="inline-flex max-w-full items-center gap-1 rounded-lg bg-[#FCE7F3] py-1 pl-3 pr-1.5 text-sm font-medium text-[#A03375]"
          >
            <span className="truncate">{tag}</span>
            <RemoveButton
              label={`Remove tag ${tag}`}
              onClick={() => onChange(tags.filter((t) => t !== tag))}
            />
          </li>
        ))}
      </ul>
    )}
  </FormCard>
);

export const RemarksCard = ({ remarks, onChange }) => (
  <FormCard
    icon={MessageSquareText}
    title="Other information buyer must know/ Remarks"
    aside={<OptionalTag />}
  >
    <AddTextRow
      label="Remark"
      placeholder="Eg. Technical Charges to be Paid on Extra on actual"
      list={remarks}
      onChange={onChange}
    />
    {remarks.length > 0 && (
      <ul className="grid grid-cols-[minmax(0,1fr)] gap-2">
        {remarks.map((remark) => (
          <li
            key={remark}
            className="flex items-start justify-between gap-3 rounded-xl border border-[#E2E8F0] px-4 py-3 text-sm text-[#0F172A]"
          >
            <span className="min-w-0 break-words">{remark}</span>
            <RemoveButton
              label="Remove remark"
              onClick={() => onChange(remarks.filter((r) => r !== remark))}
            />
          </li>
        ))}
      </ul>
    )}
  </FormCard>
);

export const confirmCancel = (navigate) => {
  if (window.confirm('Are you sure you want to cancel the product?')) void navigate('/sellerhub');
};

/** Back, Cancel and the submit button. Goes inside the form it saves. */
export const StepActions = ({
  stillNeeded,
  isSaving,
  isBusy,
  onBack,
  onCancel,
  submitLabel = 'Save & Next',
}) => (
  <FormActionBar stillNeeded={stillNeeded}>
    <div className="flex gap-2">
      <Button
        type="button"
        variant="outline"
        onClick={onBack}
        className={cn(OUTLINE_BUTTON, 'px-3 sm:px-5')}
      >
        <ArrowLeft className="mr-1 h-4 w-4 sm:mr-2" />
        Back
      </Button>
      <Button
        type="button"
        variant="outline"
        onClick={onCancel}
        className={cn(OUTLINE_BUTTON, 'px-3 sm:px-5')}
      >
        Cancel
      </Button>
    </div>
    <Button
      type="submit"
      disabled={isSaving || isBusy || stillNeeded.length > 0}
      className={cn(PRIMARY_BUTTON, 'flex-1 px-3 sm:min-w-[140px] sm:flex-none sm:px-6')}
    >
      {isSaving ? 'Saving...' : submitLabel}
      <ArrowRight className="ml-2 h-4 w-4" />
    </Button>
  </FormActionBar>
);
