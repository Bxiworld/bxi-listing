import React, { useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { CalendarClock, Check, ImagePlus, Images, Palette, Pencil } from 'lucide-react';
import { toast } from 'sonner';
import { DASHED_BUTTON, FormCard, OptionalTag, OUTLINE_BUTTON } from '../../../components/ListingFormParts';
import {
  ChipField,
  FIELD,
  FormLoading,
  RemoveButton,
  SelectField,
  StepActions,
  TextField,
  confirmCancel,
} from '../../../components/MediaFormFields';
import MediaStepShell, { LOAD_ERROR, useMediaListing } from '../../../components/MediaStepShell';
import VoucherCoverPreview, { CARD_HEIGHT, CARD_WIDTH } from '../../../components/VoucherCoverCard';
import { Button } from '../../../components/ui/button';
import { Label } from '../../../components/ui/label';
import { cn } from '../../../lib/utils';
import api from '../../../utils/api';
import { shrinkPhoto } from '../../../utils/shrinkPhoto';
import { fitPhotoToVoucher, takeCardPicture } from '../../../utils/voucherImages';
import { getVoucherJourneyTypeFromStorage, isOfferSpecificVoucherJourney } from '../../../utils/voucherType';

const MAX_EXTRA_PHOTOS = 2;
const PHOTO_TYPES = ['image/jpeg', 'image/png'];
/** Longest time a voucher can stay listed, per unit. */
const MAX_LISTED = { Days: 365, Months: 12 };

const GRADIENTS = [
  { name: 'Purple/Blue', start: '#7c3aed', end: '#3b82f6' },
  { name: 'Pink/Orange', start: '#ec4899', end: '#f97316' },
  { name: 'Green/Teal', start: '#10b981', end: '#14b8a6' },
  { name: 'Red/Pink', start: '#ef4444', end: '#ec4899' },
  { name: 'Blue/Cyan', start: '#3b82f6', end: '#06b6d4' },
  { name: 'Purple/Pink', start: '#a855f7', end: '#ec4899' },
  { name: 'Gold/Orange', start: '#f59e0b', end: '#f97316' },
  { name: 'Dark/Purple', start: '#1e293b', end: '#7c3aed' },
];

const COLORS = [
  // Soft
  '#FFE5E580', '#FFE5CC80', '#FFF9E580', '#E5FFE580', '#E5F9FF80', '#E5E5FF80', '#FFE5F980', '#F0F0F080', '#E5FFCC80',
  // Bright
  '#FF6B9D', '#FF8C42', '#FFD93D', '#6BCF7F', '#4ECDC4', '#5B8DEF', '#A78BFA', '#EC4899', '#F59E0B',
  // Rich
  '#DC2626', '#EA580C', '#CA8A04', '#16A34A', '#0891B2', '#2563EB', '#7C3AED', '#BE185D', '#64748B',
  // Earth
  '#92400E', '#78350F', '#713F12', '#365314', '#134E4A', '#1E3A8A', '#581C87', '#831843', '#1E293B',
  // Neutral
  '#FFFFFF', '#F8FAFC', '#E2E8F0', '#94A3B8', '#475569', '#1F2937', '#111827', '#000000',
];

const isPhoto = (file) => {
  if (PHOTO_TYPES.includes(file.type)) return true;
  toast.error(`${file.name}: choose a JPEG or PNG image.`);
  return false;
};

const readSavedPhotos = (product) => {
  const saved = (Array.isArray(product.VoucherImages) ? product.VoucherImages : []).filter(
    (image) => image?.url,
  );
  const cover = saved.find((image) => image.id === 'front') ?? saved[0] ?? null;
  return { cover, extras: saved.filter((image) => image !== cover) };
};

/** Starts from the saved listing time, or from the validity given in step 2. */
const readListedFor = (product) => {
  const variant = product.ProductsVariantions?.[0];
  const hasSaved = Number(product.ListThisProductForAmount) > 0;
  const amount = hasSaved ? product.ListThisProductForAmount : variant?.validityOfVoucherValue;
  const unit = hasSaved ? product.ListThisProductForUnitOfTime : variant?.validityOfVoucherUnit;
  const known = MAX_LISTED[unit] ? unit : 'Days';
  return { unit: known, amount: limitAmount(amount, known) };
};

const limitAmount = (value, unit) => {
  const digits = String(value ?? '').replace(/\D/g, '');
  return digits && Number(digits) > MAX_LISTED[unit] ? String(MAX_LISTED[unit]) : digits;
};

/** A dashed box that takes photos by click or by drop. */
const PhotoDrop = ({ id, label, hint, multiple = false, onFiles }) => {
  const [isOver, setIsOver] = useState(false);
  return (
    <label
      htmlFor={id}
      onDragOver={(e) => {
        e.preventDefault();
        setIsOver(true);
      }}
      onDragLeave={() => setIsOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsOver(false);
        if (e.dataTransfer.files.length) onFiles([...e.dataTransfer.files]);
      }}
      className={cn(
        'flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border border-dashed border-[#C64091] px-4 py-6 text-center focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[#C64091] hover:bg-[#FEF7FC]',
        isOver ? 'bg-[#FCE7F3]' : 'bg-white',
      )}
    >
      <ImagePlus className="h-7 w-7 text-[#C64091]" aria-hidden />
      <span className="text-sm font-semibold text-[#A03375]">{label}</span>
      <span className="text-[13px] leading-5 text-[#334155]">{hint}</span>
      <input
        id={id}
        type="file"
        multiple={multiple}
        accept="image/jpeg,image/png"
        className="sr-only"
        onChange={(e) => {
          const files = [...e.target.files];
          e.target.value = '';
          if (files.length) onFiles(files);
        }}
      />
    </label>
  );
};

const Swatch = ({ label, background, selected, onClick }) => (
  <button
    type="button"
    aria-label={label}
    title={label}
    aria-pressed={selected}
    onClick={onClick}
    style={{ background }}
    className={cn(
      'grid h-9 w-9 place-items-center rounded-lg border border-[#E2E8F0]',
      selected && 'outline outline-2 outline-offset-2 outline-[#C64091]',
    )}
  >
    {selected && (
      <span className="grid h-5 w-5 place-items-center rounded-full bg-white text-[#C64091]">
        <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden />
      </span>
    )}
  </button>
);

const ColorPick = ({ id, label, value, onChange }) => (
  <div className={FIELD}>
    <Label htmlFor={id}>{label}</Label>
    <input
      id={id}
      type="color"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="h-11 w-full cursor-pointer rounded-lg border border-[#E2E8F0] bg-white p-1"
    />
  </div>
);

const ColorsCard = ({ design, onChange, hasPhoto }) => {
  const { background } = design;
  const gradient = background.color ? GRADIENTS[0] : background;
  const pick = (next) => onChange({ background: next, hasPickedColor: true });
  return (
    <FormCard
      icon={Palette}
      title="Voucher colours"
      desc={
        hasPhoto
          ? 'Your photo covers the card, so the colour shows on the small line and behind see-through PNG photos.'
          : 'The colour behind your photo and the colour of the text.'
      }
      aside={<OptionalTag />}
    >
      <ChipField
        label="Text Color"
        required={false}
        options={[
          { value: 'white', label: 'White' },
          { value: 'black', label: 'Black' },
        ]}
        value={design.whiteText ? 'white' : 'black'}
        onPick={(value) => onChange({ whiteText: value === 'white' })}
      />
      <div role="group" aria-label="Gradient Colors" className={FIELD}>
        <p className="text-sm font-medium text-[#0F172A]">Gradient Colors</p>
        <div className="flex flex-wrap gap-2.5">
          {GRADIENTS.map(({ name, start, end }) => (
            <Swatch
              key={name}
              label={name}
              background={`linear-gradient(135deg, ${start}, ${end})`}
              selected={background.start === start && background.end === end}
              onClick={() => pick({ start, end })}
            />
          ))}
        </div>
      </div>
      <div className="grid max-w-[320px] grid-cols-2 gap-4">
        <ColorPick
          id="gradient-start"
          label="Start Color"
          value={gradient.start}
          onChange={(start) => pick({ start, end: gradient.end })}
        />
        <ColorPick
          id="gradient-end"
          label="End Color"
          value={gradient.end}
          onChange={(end) => pick({ start: gradient.start, end })}
        />
      </div>
      <div role="group" aria-label="Background color" className={FIELD}>
        <p className="text-sm font-medium text-[#0F172A]">Choose Background color</p>
        <div className="flex flex-wrap gap-2.5">
          {COLORS.map((color) => (
            <Swatch
              key={color}
              label={`Colour ${color.slice(0, 7)}`}
              background={color}
              selected={background.color === color}
              onClick={() => pick({ color })}
            />
          ))}
        </div>
      </div>
    </FormCard>
  );
};

const uploadPhoto = async (file) => {
  const data = new window.FormData();
  data.append('file', file, file.name);
  const response = await api.post('file/upload', data);
  if (!response?.data?.file) throw new Error(`Upload failed for ${file.name}`);
  return response.data.file;
};

const DesignForm = ({ category, id, product }) => {
  const navigate = useNavigate();
  const cardRef = useRef(null);
  const [saved] = useState(() => readSavedPhotos(product));
  const isOffer = product.VoucherType
    ? isOfferSpecificVoucherJourney(product.VoucherType)
    : isOfferSpecificVoucherJourney(getVoucherJourneyTypeFromStorage());

  // A voucher that already has a picture keeps it until the seller asks for a new design.
  const [isDesigning, setIsDesigning] = useState(!saved.cover);
  const [design, setDesign] = useState({
    background: { start: GRADIENTS[0].start, end: GRADIENTS[0].end },
    hasPickedColor: false,
    whiteText: true,
    photo: '',
    name: product.ProductName || '',
    kind: isOffer ? 'Offer Specific' : 'Gift Card',
  });
  const [extras, setExtras] = useState(saved.extras);
  const [listedFor, setListedFor] = useState(() => readListedFor(product));
  const [isReading, setIsReading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const change = (values) => setDesign((prev) => ({ ...prev, ...values }));

  const pickCover = async ([file]) => {
    if (!isPhoto(file)) return;
    setIsReading(true);
    try {
      const { preview } = await fitPhotoToVoucher(file);
      change({ photo: preview });
    } catch {
      toast.error('The selected image could not be loaded. Please choose another image.');
    } finally {
      setIsReading(false);
    }
  };

  const addExtras = async (files) => {
    const room = MAX_EXTRA_PHOTOS - extras.length;
    const good = files.filter(isPhoto);
    if (good.length > room) {
      toast.error('The gallery allows up to 3 images total, including the voucher cover.');
    }
    setIsReading(true);
    const read = await Promise.all(
      good.slice(0, room).map(async (file) => {
        try {
          const photo = await fitPhotoToVoucher(file);
          return {
            ...photo,
            id: `extra-${window.crypto.randomUUID()}`,
            file: await shrinkPhoto(photo.file),
          };
        } catch {
          toast.error(`${file.name}: image could not be loaded.`);
          return null;
        }
      }),
    );
    setExtras((prev) => [...prev, ...read.filter(Boolean)].slice(0, MAX_EXTRA_PHOTOS));
    setIsReading(false);
  };

  const stillNeeded = [
    isDesigning && !design.photo && 'Voucher photo',
    isDesigning && design.name.trim().length < 5 && 'Product Name',
    !(Number(listedFor.amount) > 0) && 'How long to list it',
  ].filter(Boolean);

  const hasNewPhotos = isDesigning || extras.some((image) => image.file) ||
    extras.length !== saved.extras.length;

  const uploadPhotos = async () => {
    const cover = isDesigning
      ? {
          id: 'front',
          url: await uploadPhoto(await takeCardPicture(cardRef.current, CARD_WIDTH, CARD_HEIGHT)),
          typeOfFile: 'image',
        }
      : saved.cover;
    const uploaded = await Promise.all(
      extras.map(async (image) =>
        image.file
          ? { id: image.id, url: await uploadPhoto(image.file), typeOfFile: 'image' }
          : image,
      ),
    );
    return [cover, ...uploaded];
  };

  const save = async (e) => {
    e.preventDefault();
    if (isSaving || isReading || stillNeeded.length > 0) return;
    setIsSaving(true);
    try {
      const payload = {
        id,
        ListThisProductForAmount: listedFor.amount,
        ListThisProductForUnitOfTime: listedFor.unit,
      };
      if (hasNewPhotos) payload.VoucherImages = await uploadPhotos();
      const response = await api.post('product/product_mutation', payload);
      if (!response?.data?._id) throw new Error('The voucher was not saved');
      toast.success('Voucher design saved!');
      void navigate(`/${isOffer ? 'spacificvoucher' : 'valueandgiftvoucher'}/${response.data._id}`);
    } catch (err) {
      toast.error(
        err?.response?.data?.message || 'Failed to upload voucher images. Please try again.',
      );
      setIsSaving(false);
    }
  };

  const validity = product.ProductsVariantions?.[0];
  const room = MAX_EXTRA_PHOTOS - extras.length;

  return (
    <form onSubmit={save} noValidate className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <FormCard
        icon={ImagePlus}
        title="Voucher Template"
        desc="This is the cover buyers see first on the marketplace."
        aside={
          saved.cover && !isDesigning && (
            <span className="shrink-0 rounded-md bg-[#DCFCE7] px-2 text-xs font-semibold leading-6 text-[#15803D]">
              Saved
            </span>
          )
        }
      >
        {isDesigning ? (
          <>
            <VoucherCoverPreview
              ref={cardRef}
              background={design.background}
              accentFrom={
                design.hasPickedColor && (design.background.color || design.background.start)
              }
              photo={design.photo}
              name={design.name.trim()}
              kind={design.kind}
              whiteText={design.whiteText}
            />
            <PhotoDrop
              id="voucher-photo"
              label={design.photo ? 'Change the photo' : 'Upload Image *'}
              hint="A photo of what you offer. JPEG or PNG, fitted to the voucher shape."
              onFiles={(files) => void pickCover(files)}
            />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <TextField
                id="voucher-name"
                label="Product Name"
                hint="Changes the text on the card only."
                maxLength={60}
                value={design.name}
                error={
                  design.name.trim().length < 5 &&
                  'Product name should be at least 5 characters long'
                }
                onChange={(e) => change({ name: e.target.value })}
              />
              {!isOffer && (
                <SelectField
                  id="voucher-kind"
                  label="Voucher Type"
                  options={['Gift Card', 'Value Voucher', 'Specific Voucher']}
                  value={design.kind}
                  onChange={(kind) => change({ kind })}
                />
              )}
            </div>
          </>
        ) : (
          <>
            <img
              src={saved.cover.url}
              alt="Your saved voucher cover"
              className="w-full max-w-[480px] rounded-2xl border border-[#E2E8F0]"
            />
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsDesigning(true)}
              className={cn(OUTLINE_BUTTON, 'justify-self-start')}
            >
              <Pencil className="mr-2 h-4 w-4" aria-hidden />
              Make a new design
            </Button>
          </>
        )}
        {isDesigning && saved.cover && (
          <Button
            type="button"
            variant="outline"
            onClick={() => setIsDesigning(false)}
            className={DASHED_BUTTON}
          >
            Keep my saved voucher
          </Button>
        )}
      </FormCard>

      {isDesigning && (
        <ColorsCard design={design} onChange={change} hasPhoto={Boolean(design.photo)} />
      )}

      <FormCard
        icon={Images}
        title="Want to add more images for your product?"
        desc="Upload additional photos to show after your voucher image."
        aside={<OptionalTag />}
      >
        {extras.length > 0 && (
          <ul className="flex flex-wrap gap-3">
            {extras.map((image, index) => (
              <li
                key={image.id || index}
                className="w-[150px] overflow-hidden rounded-xl border border-[#E2E8F0]"
              >
                <img
                  src={image.preview || image.url}
                  alt={`Additional photo ${index + 1}`}
                  className="aspect-[3/2] w-full object-cover"
                />
                <div className="flex items-center justify-between px-2 py-1 text-[13px] text-[#334155]">
                  Photo {index + 1}
                  <RemoveButton
                    label={`Remove photo ${index + 1}`}
                    onClick={() => setExtras(extras.filter((_, i) => i !== index))}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
        {room > 0 ? (
          <PhotoDrop
            id="extra-photos"
            multiple
            label="Click to upload or drag and drop images here"
            hint={`JPEG or PNG, any size. You can add ${room} more.`}
            onFiles={(files) => void addExtras(files)}
          />
        ) : (
          <p className="text-[13px] leading-5 text-[#334155]">
            Maximum reached: 3 images total, including the voucher cover.
          </p>
        )}
      </FormCard>

      <FormCard
        icon={CalendarClock}
        title="List voucher for no of days on platform"
        desc="Note: Activation of Voucher after you sell is when the expiry should start"
      >
        <div className="grid max-w-[420px] grid-cols-[minmax(0,1fr)_auto] items-start gap-4">
          <TextField
            id="list-voucher-days"
            label="Listed for"
            inputMode="numeric"
            placeholder={String(MAX_LISTED[listedFor.unit])}
            hint={`Up to ${MAX_LISTED[listedFor.unit]} ${listedFor.unit.toLowerCase()}`}
            value={listedFor.amount}
            onChange={(e) =>
              setListedFor({ ...listedFor, amount: limitAmount(e.target.value, listedFor.unit) })
            }
          />
          <ChipField
            label="Unit"
            options={Object.keys(MAX_LISTED).map((unit) => ({ value: unit, label: unit }))}
            value={listedFor.unit}
            onPick={(unit) => setListedFor({ unit, amount: limitAmount(listedFor.amount, unit) })}
          />
        </div>
        {validity?.validityOfVoucherValue && (
          <p className="text-[13px] leading-5 text-[#334155]">
            You have already added validity of Voucher of{' '}
            <strong className="text-[#0F172A]">
              {validity.validityOfVoucherValue} {validity.validityOfVoucherUnit || 'Days'}
            </strong>
            .
          </p>
        )}
      </FormCard>

      <StepActions
        stillNeeded={stillNeeded}
        isSaving={isSaving}
        isBusy={isReading}
        submitLabel="Next"
        onBack={() =>
          navigate(
            `/${category}/${category === 'hotelsVoucher' ? 'hotelstechinfo' : 'vouchertechinfo'}/${id}`,
          )
        }
        onCancel={() => confirmCancel(navigate)}
      />
    </form>
  );
};

export default function VoucherDesign({ category }) {
  const { id } = useParams();
  const { product, loadFailed } = useMediaListing(id);
  if (!product) return <FormLoading error={loadFailed && LOAD_ERROR} />;
  return (
    <MediaStepShell
      category={category}
      step={4}
      title="Voucher Design & Preview"
      info="Design the cover of your voucher, add more photos and choose how long it stays listed."
      product={product}
    >
      <DesignForm key={id} category={category} id={id} product={product} />
    </MediaStepShell>
  );
}
