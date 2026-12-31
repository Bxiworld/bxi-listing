import React, { useState } from 'react';
import { Download, FileSpreadsheet, Loader2, MapPin, Plus, Store, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '../lib/utils';
import StateData from '../utils/StateCityArray.json';
import { buildCitySelectOptions, getCitiesForState } from '../utils/stateCityOptions';
import { resolveLocationFromPincode } from '../utils/pincodeLookup';
import {
  EMPTY_STORE_ADDRESS,
  VOUCHER_LOCATION_ADDRESS_MODE as MODE,
  VOUCHER_MULTIPLE_LOCATION_INPUT as INPUT,
  isCompleteStoreAddress,
} from '../utils/voucherLocation';
import {
  downloadStoreSample,
  getSheetFileProblem,
  parseStoreLocations,
  readWorkbook,
} from '../utils/voucherSheets';
import { DASHED_BUTTON, FormCard, FormGroup, OUTLINE_BUTTON } from './ListingFormParts';
import { ChipField, FIELD, RemoveButton, Required, SelectField, TextField } from './MediaFormFields';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';

const STATE_NAMES = StateData.map((state) => state.name);

/** A button that opens the file picker, with the chosen file next to it. */
export const FilePick = ({
  id,
  label,
  fileName,
  onPick,
  onClear,
  accept = '.xlsx,.xls',
  disabled = false,
}) => (
  <div className="flex min-w-0 flex-wrap items-center gap-3">
    <label
      htmlFor={id}
      className={cn(
        OUTLINE_BUTTON,
        'inline-flex cursor-pointer items-center justify-center gap-2 border text-sm focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[#C64091]',
        disabled && 'pointer-events-none opacity-60',
      )}
    >
      <Upload className="h-4 w-4" aria-hidden />
      {fileName ? 'Change File' : label}
      <input
        id={id}
        type="file"
        accept={accept}
        disabled={disabled}
        className="sr-only"
        onChange={(e) => {
          const file = e.target.files?.[0];
          // Lets the seller choose the same file again after fixing it.
          e.target.value = '';
          if (file) onPick(file);
        }}
      />
    </label>
    {fileName && (
      <span className="inline-flex min-w-0 items-center gap-2 text-sm font-medium text-[#0F172A]">
        <FileSpreadsheet className="h-4 w-4 shrink-0 text-[#15803D]" aria-hidden />
        <span className="min-w-0 break-all">{fileName}</span>
        {!disabled && <RemoveButton label={`Remove ${fileName}`} onClick={onClear} />}
      </span>
    )}
  </div>
);

export const SampleButton = ({ onClick, children }) => (
  <Button type="button" variant="outline" onClick={onClick} className={OUTLINE_BUTTON}>
    <Download className="mr-2 h-4 w-4" aria-hidden />
    {children}
  </Button>
);

/** `onChange` takes a function that gets the latest address, because the pincode answer comes later. */
const StoreAddress = ({ id, address, onChange }) => {
  const [isLooking, setIsLooking] = useState(false);
  const set = (values) => onChange((prev) => ({ ...prev, ...values }));
  const cities = address.state
    ? buildCitySelectOptions(getCitiesForState(address.state, StateData), address.city)
    : [];

  const lookUp = async (pincode) => {
    setIsLooking(true);
    try {
      const found = await resolveLocationFromPincode(pincode, { StateData });
      if (!found) {
        toast.error('Invalid pincode or no data found');
        return;
      }
      if (found.unmatchedState) {
        toast.warning(`State "${found.unmatchedState}" not found in list. Please select manually.`);
        return;
      }
      onChange((prev) =>
        // The seller may have typed another pincode while this one was loading.
        prev.pincode !== pincode
          ? prev
          : {
              ...prev,
              state: found.state || prev.state,
              city: found.city || prev.city,
              area: found.landmark || prev.area,
              landmark: found.landmark || prev.landmark,
            },
      );
      toast.success('Location auto-filled from pincode!');
    } catch {
      toast.error('Failed to fetch pincode data');
    } finally {
      setIsLooking(false);
    }
  };

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2">
      <div className={cn(FIELD, 'sm:col-span-2')}>
        <Label htmlFor={`${id}-pincode`}>
          Pincode <Required />
        </Label>
        <div className="relative max-w-[240px]">
          <Input
            id={`${id}-pincode`}
            inputMode="numeric"
            maxLength={6}
            placeholder="Enter 6-digit pincode"
            value={address.pincode || ''}
            onChange={(e) => {
              const pincode = e.target.value.replace(/\D/g, '');
              set({ pincode });
              if (pincode.length === 6) void lookUp(pincode);
            }}
          />
          {isLooking && (
            <Loader2 className="absolute right-3 top-3.5 h-4 w-4 animate-spin text-[#C64091]" />
          )}
        </div>
        <p className="text-[13px] leading-5 text-[#334155]">
          We fill in the rest from the pincode. You can change it.
        </p>
      </div>
      <SelectField
        id={`${id}-state`}
        label="State"
        value={address.state}
        options={
          address.state && !STATE_NAMES.includes(address.state)
            ? [...STATE_NAMES, address.state]
            : STATE_NAMES
        }
        placeholder="Select state"
        onChange={(state) => set({ state, city: '' })}
      />
      <div className={FIELD}>
        <Label htmlFor={`${id}-city`}>
          City <Required />
        </Label>
        <Input
          id={`${id}-city`}
          list={`${id}-city-options`}
          disabled={!address.state}
          placeholder={address.state ? 'Select or enter city' : 'Select a state first'}
          value={address.city || ''}
          onChange={(e) => set({ city: e.target.value })}
        />
        <datalist id={`${id}-city-options`}>
          {cities.map((city) => (
            <option key={city} value={city} />
          ))}
        </datalist>
      </div>
      <TextField
        id={`${id}-area`}
        label="Area"
        maxLength={500}
        placeholder="Area / locality"
        value={address.area || ''}
        onChange={(e) => set({ area: e.target.value })}
      />
      <TextField
        id={`${id}-landmark`}
        label="Landmark"
        maxLength={500}
        placeholder="Eg. Near Metro Station"
        value={address.landmark || ''}
        onChange={(e) => set({ landmark: e.target.value })}
      />
    </div>
  );
};

const StoreSheet = ({ file, rows, onChange }) => {
  const complete = rows.filter(isCompleteStoreAddress).length;
  const pick = async (next) => {
    const problem = getSheetFileProblem(next);
    if (problem) {
      toast.error(problem);
      return;
    }
    try {
      const locations = parseStoreLocations(await readWorkbook(next));
      if (locations.length === 0) {
        toast.error('No store found in this file. Please use the sample format.');
        return;
      }
      onChange({ storeFile: next, sheetRows: locations });
      toast.success('Store list file added');
    } catch {
      toast.error('Invalid store list format. Please use the sample file format.');
    }
  };
  return (
    <>
      <p className="text-[13px] leading-5 text-[#334155]">
        Upload Excel with store locations when you have multiple outlets.
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <SampleButton onClick={downloadStoreSample}>Download Store List Sample</SampleButton>
        <FilePick
          id="store-list-file"
          label="Upload Store List"
          fileName={file?.name}
          onPick={(next) => void pick(next)}
          onClear={() => onChange({ storeFile: null, sheetRows: [] })}
        />
      </div>
      {rows.length > 0 && (
        <p role="status" className="text-sm font-semibold text-[#15803D]">
          {rows.length} store{rows.length === 1 ? '' : 's'} {file ? 'found in your file' : 'saved'}
        </p>
      )}
      {complete < rows.length && (
        <p className="text-sm text-[#92400E]">
          {rows.length - complete} row{rows.length - complete === 1 ? ' has' : 's have'} an empty
          area, landmark, city or state. Buyers will see {rows.length - complete === 1 ? 'it' : 'them'} as
          uploaded.
        </p>
      )}
    </>
  );
};

/** Where buyers can use the voucher: one address, a sheet of stores, or typed addresses. */
export const StoreLocationsCard = ({ value, onChange }) => {
  const { mode, input, address, sheetRows, storeFile, manualRows } = value;
  const set = (values) => onChange((prev) => ({ ...prev, ...values }));
  const setManualRow = (index, update) =>
    onChange((prev) => ({
      ...prev,
      manualRows: prev.manualRows.map((row, i) => (i === index ? update(row) : row)),
    }));

  return (
    <FormCard
      icon={MapPin}
      title="Location coverage"
      desc="Where can this voucher be redeemed? Buyers can filter the marketplace by location."
    >
      <ChipField
        label="Number of stores"
        options={[
          { value: MODE.SINGLE, label: 'Single address' },
          { value: MODE.MULTIPLE, label: 'Multiple address' },
        ]}
        value={mode}
        onPick={(next) => set({ mode: next })}
      />
      {mode === MODE.SINGLE ? (
        <StoreAddress
          id="store"
          address={address}
          onChange={(update) => onChange((prev) => ({ ...prev, address: update(prev.address) }))}
        />
      ) : (
        <>
          <ChipField
            label="How do you want to add locations?"
            options={[
              { value: INPUT.EXCEL, label: 'Excel upload' },
              { value: INPUT.MANUAL, label: 'Enter multiple addresses' },
            ]}
            value={input}
            onPick={(next) => set({ input: next })}
          />
          {input === INPUT.EXCEL ? (
            <StoreSheet file={storeFile} rows={sheetRows} onChange={set} />
          ) : (
            <>
              {manualRows.map((row, index) => (
                <FormGroup
                  key={index}
                  title={
                    <span className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2">
                        <Store className="h-4 w-4 text-[#C64091]" aria-hidden />
                        Location {index + 1}
                      </span>
                      {manualRows.length > 2 && (
                        <RemoveButton
                          label={`Remove location ${index + 1}`}
                          onClick={() => set({ manualRows: manualRows.filter((_, i) => i !== index) })}
                        />
                      )}
                    </span>
                  }
                >
                  <StoreAddress
                    id={`store-${index}`}
                    address={row}
                    onChange={(update) => setManualRow(index, update)}
                  />
                </FormGroup>
              ))}
              <Button
                type="button"
                variant="outline"
                onClick={() => set({ manualRows: [...manualRows, EMPTY_STORE_ADDRESS()] })}
                className={DASHED_BUTTON}
              >
                <Plus aria-hidden />
                Add another location
              </Button>
            </>
          )}
        </>
      )}
    </FormCard>
  );
};
