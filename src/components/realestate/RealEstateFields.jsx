import { Building2, Car, Sparkles } from "lucide-react";
import { ChoiceChip, FormCard } from "../ListingFormParts";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Checkbox } from "../ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";
import {
  BHK_OPTIONS,
  BUILT_AMENITIES,
  FACING_OPTIONS,
  FURNISHING_OPTIONS,
  LAND_AMENITIES,
  OWNERSHIP_OPTIONS,
  PREFERRED_TENANTS,
  PROPERTY_AGE_OPTIONS,
  classifyRealEstateListing,
  subtypesForListing,
} from "./realEstateOptions";

function FieldSelect({ id, label, value, placeholder, options, onChange, required }) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>
        {label} {required ? <span className="text-red-500">*</span> : null}
      </Label>
      <Select
        key={options.join("\0")}
        value={value ?? ""}
        onValueChange={onChange}
      >
        <SelectTrigger id={id}>
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option} value={option}>
              {option}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function TextField({ id, label, value, onChange, required, type = "text", placeholder }) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>
        {label} {required ? <span className="text-red-500">*</span> : null}
      </Label>
      <Input
        id={id}
        type={type}
        placeholder={placeholder}
        value={value ?? ""}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}

function YesNo({ id, label, checked, onChange }) {
  return (
    <div className="flex items-center gap-2 pt-6">
      <Checkbox
        id={id}
        checked={Boolean(checked)}
        onCheckedChange={(next) => onChange(Boolean(next))}
      />
      <Label htmlFor={id} className="font-normal">
        {label}
      </Label>
    </div>
  );
}

export function RealEstateGeneralFields({ subcategoryLabel, details, onChange }) {
  if (!subcategoryLabel) return null;
  const kind = classifyRealEstateListing(subcategoryLabel);
  const set = (key, value) =>
    onChange((current) => ({ ...current, [key]: value }));
  return (
    <div className="flex flex-col gap-5">
      <FieldSelect
        id="propertySubtype"
        label="Property subtype"
        required
        value={details.propertySubtype}
        placeholder="Select property subtype"
        options={subtypesForListing(subcategoryLabel)}
        onChange={(value) => set("propertySubtype", value)}
      />
      {kind.isResidential ? (
        <FieldSelect
          id="bhk"
          label="BHK"
          required
          value={details.bhk}
          placeholder="Select BHK"
          options={BHK_OPTIONS}
          onChange={(value) => set("bhk", value)}
        />
      ) : null}
    </div>
  );
}

export function RealEstateProductFields({ subcategoryLabel, details, onChange }) {
  const kind = classifyRealEstateListing(subcategoryLabel);
  const set = (key, value) => onChange({ ...details, [key]: value });
  return (
    <FormCard icon={Building2} title="Property details">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <TextField
          id="locality"
          label="Locality"
          required
          value={details.locality}
          placeholder="e.g. Andheri West"
          onChange={(value) => set("locality", value)}
        />
        <TextField
          id="societyOrBuilding"
          label="Society / building"
          value={details.societyOrBuilding}
          placeholder="e.g. Oberoi Springs"
          onChange={(value) => set("societyOrBuilding", value)}
        />
        {kind.isLand ? (
          <TextField
            id="plotArea"
            label="Plot area (sq ft)"
            required
            type="number"
            value={details.plotArea}
            onChange={(value) => set("plotArea", value)}
          />
        ) : (
          <TextField
            id="builtUpArea"
            label="Built-up area (sq ft)"
            required
            type="number"
            value={details.builtUpArea}
            onChange={(value) => set("builtUpArea", value)}
          />
        )}
        {kind.isCommercial ? (
          <TextField
            id="carpetArea"
            label="Carpet area (sq ft)"
            type="number"
            value={details.carpetArea}
            onChange={(value) => set("carpetArea", value)}
          />
        ) : null}
        {kind.isBuilt ? (
          <>
            <FieldSelect
              id="furnishing"
              label="Furnishing"
              required
              value={details.furnishing}
              placeholder="Select furnishing"
              options={FURNISHING_OPTIONS}
              onChange={(value) => set("furnishing", value)}
            />
            <FieldSelect
              id="propertyAge"
              label="Property age"
              required
              value={details.propertyAge}
              placeholder="Select age"
              options={PROPERTY_AGE_OPTIONS}
              onChange={(value) => set("propertyAge", value)}
            />
            <FieldSelect
              id="facing"
              label="Facing"
              required
              value={details.facing}
              placeholder="Select facing"
              options={FACING_OPTIONS}
              onChange={(value) => set("facing", value)}
            />
            <TextField
              id="floor"
              label="Floor"
              required
              value={details.floor}
              placeholder="e.g. 3"
              onChange={(value) => set("floor", value)}
            />
            <TextField
              id="totalFloors"
              label="Total floors"
              required
              type="number"
              value={details.totalFloors}
              onChange={(value) => set("totalFloors", value)}
            />
            <TextField
              id="bathrooms"
              label="Bathrooms"
              required
              type="number"
              value={details.bathrooms}
              onChange={(value) => set("bathrooms", value)}
            />
            {kind.isResidential ? (
              <TextField
                id="balconies"
                label="Balconies"
                type="number"
                value={details.balconies}
                onChange={(value) => set("balconies", value)}
              />
            ) : null}
            {kind.isCommercial ? (
              <TextField
                id="washrooms"
                label="Washrooms"
                type="number"
                value={details.washrooms}
                onChange={(value) => set("washrooms", value)}
              />
            ) : null}
          </>
        ) : (
          <>
            <TextField
              id="length"
              label="Length"
              value={details.length}
              onChange={(value) => set("length", value)}
            />
            <TextField
              id="width"
              label="Width"
              value={details.width}
              onChange={(value) => set("width", value)}
            />
            <TextField
              id="roadWidth"
              label="Road width"
              value={details.roadWidth}
              onChange={(value) => set("roadWidth", value)}
            />
            <YesNo
              id="boundaryWall"
              label="Boundary wall"
              checked={details.boundaryWall}
              onChange={(value) => set("boundaryWall", value)}
            />
            <YesNo
              id="gatedCommunity"
              label="Gated community"
              checked={details.gatedCommunity}
              onChange={(value) => set("gatedCommunity", value)}
            />
            <YesNo
              id="cornerPlot"
              label="Corner plot"
              checked={details.cornerPlot}
              onChange={(value) => set("cornerPlot", value)}
            />
          </>
        )}
        {kind.isRent ? (
          <>
            <TextField
              id="securityDeposit"
              label="Security deposit"
              required
              type="number"
              value={details.securityDeposit}
              onChange={(value) => set("securityDeposit", value)}
            />
            <TextField
              id="availableFrom"
              label="Available from"
              required
              type="date"
              value={details.availableFrom}
              onChange={(value) => set("availableFrom", value)}
            />
            <YesNo
              id="maintenanceIncluded"
              label="Maintenance included in rent"
              checked={details.maintenanceIncluded}
              onChange={(value) => set("maintenanceIncluded", value)}
            />
            {details.maintenanceIncluded === false ? (
              <TextField
                id="maintenanceAmount"
                label="Monthly maintenance"
                required
                type="number"
                value={details.maintenanceAmount}
                onChange={(value) => set("maintenanceAmount", value)}
              />
            ) : null}
            {kind.isResidential ? (
              <FieldSelect
                id="preferredTenants"
                label="Preferred tenants"
                required
                value={details.preferredTenants}
                placeholder="Select tenants"
                options={PREFERRED_TENANTS}
                onChange={(value) => set("preferredTenants", value)}
              />
            ) : null}
            {kind.isCommercial ? (
              <TextField
                id="lockInMonths"
                label="Lock-in (months)"
                type="number"
                value={details.lockInMonths}
                onChange={(value) => set("lockInMonths", value)}
              />
            ) : null}
          </>
        ) : null}
        {kind.isSale ? (
          <>
            <YesNo
              id="priceNegotiable"
              label="Price negotiable"
              checked={details.priceNegotiable}
              onChange={(value) => set("priceNegotiable", value)}
            />
            <YesNo
              id="underLoan"
              label="Currently under loan"
              checked={details.underLoan}
              onChange={(value) => set("underLoan", value)}
            />
            <div className="md:col-span-2">
              <FieldSelect
                id="ownership"
                label="Ownership"
                required
                value={details.ownership}
                placeholder="Select ownership"
                options={OWNERSHIP_OPTIONS}
                onChange={(value) => set("ownership", value)}
              />
            </div>
          </>
        ) : null}
      </div>
      <p className="text-xs text-[#6B7A99]">
        City, state, and landmark are filled in Property location below. Add one price row with GST. Quantity is 1.
      </p>
    </FormCard>
  );
}

export function RealEstateTechFields({
  subcategoryLabel,
  details,
  onChange,
  amenityOptions,
}) {
  const kind = classifyRealEstateListing(subcategoryLabel);
  const set = (key, value) => onChange({ ...details, [key]: value });
  const options =
    amenityOptions?.length > 0
      ? amenityOptions
      : kind.isLand
        ? LAND_AMENITIES
        : BUILT_AMENITIES;
  const selected = Array.isArray(details.amenities) ? details.amenities : [];
  const toggle = (name) => {
    const next = selected.includes(name)
      ? selected.filter((item) => item !== name)
      : [...selected, name];
    set("amenities", next);
  };
  return (
    <>
      <FormCard
        icon={Sparkles}
        title={<>Amenities <span className="text-red-500">*</span></>}
        desc="Select everything this property offers."
        aside={
          selected.length > 0 ? (
            <span className="shrink-0 rounded-md bg-[#DCFCE7] px-2 text-xs font-semibold leading-6 text-[#15803D]">
              {selected.length} selected
            </span>
          ) : null
        }
      >
        <div className="flex flex-wrap gap-2">
          {options.map((name) => (
            <ChoiceChip key={name} selected={selected.includes(name)} onClick={() => toggle(name)}>
              {name}
            </ChoiceChip>
          ))}
        </div>
      </FormCard>
      {kind.isBuilt ? (
        <FormCard icon={Car} title="Parking">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <TextField
              id="bikeParking"
              label="Bike parking"
              type="number"
              value={details.bikeParking}
              placeholder="0"
              onChange={(value) => set("bikeParking", value)}
            />
            <TextField
              id="carParking"
              label="Car parking"
              type="number"
              value={details.carParking}
              placeholder="0"
              onChange={(value) => set("carParking", value)}
            />
          </div>
        </FormCard>
      ) : null}
    </>
  );
}
