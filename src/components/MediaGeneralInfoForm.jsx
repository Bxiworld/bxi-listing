import React from 'react';
import { ArrowLeft, ArrowRight, LayoutGrid, PenLine } from 'lucide-react';
import { useScrollToTopOnStepEnter } from '../hooks/useScrollToTopOnStepEnter';
import { cn } from '../lib/utils';
import { Stepper } from '../pages/AddProduct/AddProductSteps';
import {
  FieldNote,
  FormActionBar,
  FormCard,
  InfoTip,
  OUTLINE_BUTTON,
  PRIMARY_BUTTON,
} from './ListingFormParts';
import ListingPreviewCard from './ListingPreviewCard';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Textarea } from './ui/textarea';

const TEXT_FIELDS = [
  { name: 'productname', label: 'Media Name', min: 5, max: 50 },
  { name: 'productsubtitle', label: 'Subtitle', min: 10, max: 75 },
  { name: 'productdescription', label: 'Description', min: 20, max: 1000, multiline: true },
];

const blockLeadingSpace = (e) => {
  if (e.key === ' ' && e.target.selectionStart === 0) e.preventDefault();
};

/** Step 1 of a media listing. Online and offline media share this screen. */
export default function MediaGeneralInfoForm({
  category,
  title,
  form,
  subcategories,
  savedSubcategory,
  placeholders,
  isSubmitting,
  onSubmit,
  onCancel,
}) {
  useScrollToTopOnStepEnter();
  const {
    register,
    watch,
    setValue,
    formState: { errors },
  } = form;
  const values = watch();
  const isListed = subcategories.some((option) => option.value === values.subcategory);
  // An older listing can hold a subcategory that is no longer offered.
  const saved =
    values.subcategory && !isListed && savedSubcategory
      ? [{ value: values.subcategory, label: savedSubcategory }]
      : [];
  const options = [...subcategories, ...saved]
    .sort((a, b) => a.label.toLowerCase().localeCompare(b.label.toLowerCase()));
  const chosen = options.find((option) => option.value === values.subcategory);

  const stillNeeded = [
    !values.subcategory && 'Subcategory',
    ...TEXT_FIELDS.map(({ name, label, min }) => (values[name] || '').length < min && label),
  ].filter(Boolean);

  return (
    <div className="min-h-screen py-4">
      <div className="form-container">
        <div className="stepper-layout">
          <aside className="stepper-rail">
            <Stepper currentStep={1} category={category} />
            <ListingPreviewCard
              category={category}
              name={values.productname}
              subtitle={values.productsubtitle}
              subcategory={chosen?.label}
            />
          </aside>
          <main className="stepper-content">
            <h2 className="mb-4 font-[Inter] text-xl font-bold tracking-[-0.01em] text-[#0F172A]">
              General Information - {title}
              <InfoTip label="About General Information">
                General Information refers to broad and fundamental knowledge or facts about a
                particular Media. It includes Basic details, features, or descriptions that will
                provide overview to the Buyer.
              </InfoTip>
            </h2>

            <form onSubmit={onSubmit} className="grid grid-cols-[minmax(0,1fr)] gap-4">
              <FormCard
                icon={LayoutGrid}
                title="Category"
                desc="Helps buyers find your media on the marketplace."
              >
                <div className="grid grid-cols-[minmax(0,1fr)] gap-2">
                  <Label htmlFor="subcategory">
                    Subcategory <span className="text-red-500">*</span>
                  </Label>
                  <Select
                    value={values.subcategory}
                    onValueChange={(value) =>
                      setValue('subcategory', value, { shouldValidate: true, shouldDirty: true })
                    }
                  >
                    <SelectTrigger
                      id="subcategory"
                      className={errors.subcategory ? 'border-red-500' : ''}
                    >
                      <SelectValue placeholder="Select subcategory" />
                    </SelectTrigger>
                    <SelectContent>
                      {options.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {errors.subcategory && (
                    <p className="text-sm text-red-600">{errors.subcategory.message}</p>
                  )}
                </div>
              </FormCard>

              <FormCard
                icon={PenLine}
                title="Name and description"
                desc="The first things buyers read about your media."
              >
                {TEXT_FIELDS.map(({ name, label, min, max, multiline }) => {
                  const Field = multiline ? Textarea : Input;
                  return (
                    <div key={name} className="grid grid-cols-[minmax(0,1fr)] gap-2">
                      <Label htmlFor={name}>
                        {label} <span className="text-red-500">*</span>
                      </Label>
                      <Field
                        id={name}
                        placeholder={placeholders[name]}
                        {...(multiline ? { rows: 5 } : {})}
                        {...register(name)}
                        className={errors[name] ? 'border-red-500' : ''}
                        onKeyDown={blockLeadingSpace}
                      />
                      <FieldNote
                        error={errors[name]}
                        min={min}
                        count={(values[name] || '').length}
                        max={max}
                      />
                    </div>
                  );
                })}
              </FormCard>

              <FormActionBar stillNeeded={stillNeeded}>
                <Button
                  type="button"
                  variant="outline"
                  onClick={onCancel}
                  className={cn(OUTLINE_BUTTON, 'px-3 sm:px-5')}
                >
                  <ArrowLeft className="mr-2 h-4 w-4" />
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={isSubmitting || stillNeeded.length > 0}
                  className={cn(PRIMARY_BUTTON, 'flex-1 px-3 sm:min-w-[180px] sm:flex-none sm:px-6')}
                >
                  {isSubmitting ? 'Saving...' : 'Next'}
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </FormActionBar>
            </form>
          </main>
        </div>
      </div>
    </div>
  );
}
