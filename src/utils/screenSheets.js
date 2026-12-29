import StateData from './StateCityArray.json';

// The tables made from a seller's Excel file: used by the upload step and by the preview.

export const CINEMA_COLUMNS = [
  { field: 'srNo', label: 'Sr No' },
  { field: 'cinema', label: 'Cinema', isMain: true },
  { field: 'city', label: 'City' },
  { field: 'state', label: 'State' },
  { field: 'cinemaCategory', label: 'Cinema category' },
  { field: 'audiNum', label: 'Audi #' },
  { field: 'seatingCapacity', label: 'Seating capacity' },
  { field: 'screenCode', label: 'Screen code' },
  { field: 'casCodes', label: 'CAS codes' },
  { field: 'uploadCodes', label: 'Upload codes' },
  { field: 'audiForm', label: 'Audi form' },
  { field: 'PricePerUnit', label: 'MRP', isMoney: true },
  { field: 'DiscountedPrice', label: 'Discounted MRP', isMoney: true },
];

export const toCinemaRows = (doc) =>
  (Array.isArray(doc?.screens) ? doc.screens : []).map((screen, index) => ({
    ...screen,
    id: screen._id || `row-${index}`,
    srNo: screen.srNo ?? index + 1,
    casCodes: screen.casCodes ?? screen.CASCodes,
    uploadCodes: screen.uploadCodes ?? screen.UploadCodes,
  }));

/** Older sheets have no State column, so the state comes from the city. */
export const getCinemaState = (row) => {
  const state = String(row.state ?? '').trim();
  if (state) return state;
  const city = String(row.city ?? '').trim().toLowerCase();
  if (!city) return '';
  return StateData.find((s) => s.data.some((c) => c.toLowerCase() === city))?.name || '';
};

export const SCREEN_COLUMNS = [
  { field: 'srNo', label: 'Sr No' },
  { field: 'propertyName', label: 'Property Name', isMain: true },
  { field: 'location', label: 'Location' },
  { field: 'city', label: 'City' },
  { field: 'state', label: 'State' },
  { field: 'mediaSiteCode', label: 'Media/Site Code' },
  { field: 'numberOfScreens', label: 'Number Of Screens' },
  { field: 'remarks', label: 'Remarks' },
  { field: 'mrp', label: 'MRP', isMoney: true },
  { field: 'discountedPrice', label: 'Discounted Price', isMoney: true },
];

export const toScreenRows = (screens) =>
  (Array.isArray(screens) ? screens : []).map((screen, index) => ({
    ...screen,
    id: screen._id || `row-${index}`,
    srNo: screen.srNo ?? index + 1,
  }));

export const HOARDING_COLUMNS = [
  { field: 'id', label: 'Sr No' },
  { field: 'name', label: 'Media Name', isMain: true },
  { field: 'area', label: 'Site Name/Location' },
  { field: 'width', label: 'Width' },
  { field: 'height', label: 'Height' },
  { field: 'size', label: 'Total Sq. ft' },
  { field: 'landmark', label: 'Traffic' },
  { field: 'mediaType', label: 'Type' },
  { field: 'latitude', label: 'Lat' },
  { field: 'longitude', label: 'Long' },
  { field: 'mrp', label: 'MRP', isMoney: true },
  { field: 'discountedPrice', label: 'Discounted MRP', isMoney: true },
];

/** Works for the saved list and for rows kept on the listing itself. */
export const toHoardingRows = (list) =>
  (Array.isArray(list) ? list : []).map((row, index) => ({
    id: index + 1,
    name: row.name || '',
    area: row.area || '',
    landmark: row.landmark || '',
    state: row.state || '',
    city: row.city || '',
    latitude: row.latitude || '',
    longitude: row.longitude || '',
    mediaVehicle: row.mediaVehicle || 'Hoarding',
    mediaCategory: row.mediaCategory || 'Outdoor',
    mediaType: row.mediaType || 'Static',
    quantity: row.quantity || 1,
    size: Number(row.size) || 0,
    width: Number(row.Width ?? row.width) || 0,
    height: Number(row.Height ?? row.height) || 0,
    mrp: Number(row.mrp) || 0,
    discountedPrice: Number(row.DiscountedPrice ?? row.discountedPrice) || 0,
  }));
