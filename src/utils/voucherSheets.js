import { hasStoreLocationContent } from './voucherLocation';
import * as XLSX from 'xlsx';

export const MAX_SHEET_BYTES = 10 * 1024 * 1024;

/** Returns what is wrong with a chosen file, or an empty text. */
export const getSheetFileProblem = (file) => {
  if (!/\.(xlsx|xls)$/i.test(file.name)) return 'Please upload an Excel file (.xlsx or .xls)';
  if (file.size > MAX_SHEET_BYTES) return 'File size must be less than 10MB';
  return '';
};

export const readWorkbook = async (file) =>
  XLSX.read(await file.arrayBuffer(), { type: 'array' });

const firstSheet = (workbook) => workbook?.Sheets?.[workbook?.SheetNames?.[0]];

/** Column names are matched without caring about capitals or extra spaces. */
export function parseStoreLocations(workbook) {
  const sheet = firstSheet(workbook);
  if (!sheet) return [];
  return XLSX.utils
    .sheet_to_json(sheet, { defval: '' })
    .map((row) => {
      const read = {};
      Object.entries(row).forEach(([key, value]) => {
        read[key.trim().toLowerCase()] = String(value ?? '').trim();
      });
      return {
        address: read.address || '',
        area: read.area || '',
        landmark: read.landmark || '',
        city: read.city || '',
        state: read.state || '',
        pincode: (read.pincode || '').replace(/\D/g, ''),
      };
    })
    .filter(hasStoreLocationContent);
}

/** Throws a message for the seller when the sheet can't be used. */
export function parseVoucherCodes(workbook) {
  const sheet = firstSheet(workbook);
  if (!sheet) throw new Error('Excel file has no sheets');
  const column = XLSX.utils
    .sheet_to_json(sheet, { header: 1, raw: false })
    .map((row) => (Array.isArray(row) && row[0] != null ? String(row[0]).trim() : ''));
  if (column[0] !== 'UniqueVoucherCodes') {
    throw new Error('Invalid voucher file: cell A1 must be exactly UniqueVoucherCodes');
  }
  const codes = column.slice(1).filter(Boolean);
  if (!codes.length) throw new Error('No voucher codes found under UniqueVoucherCodes header');
  const repeated = findRepeatedCodes(codes);
  if (repeated.length) {
    throw new Error(`Duplicate codes found in file: ${repeated.slice(0, 5).join(', ')}`);
  }
  return codes;
}

export function findRepeatedCodes(codes) {
  const seen = new Set();
  return codes.filter((code) => {
    const key = code.toLowerCase();
    if (seen.has(key)) return true;
    seen.add(key);
    return false;
  });
}

const saveSheet = (rows, sheetName, fileName) => {
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(rows), sheetName);
  XLSX.writeFile(workbook, fileName);
};

export const downloadStoreSample = () =>
  saveSheet(
    [
      ['Address', 'Area', 'Landmark', 'City', 'State', 'Pincode'],
      ['Shop 12, High Street Plaza', 'Andheri East', 'Near Metro Station', 'Mumbai', 'Maharashtra', '400069'],
      ['Unit 5, Central Mall', 'MG Road', 'Opp City Square', 'Bengaluru', 'Karnataka', '560001'],
    ],
    'Store Locations',
    'sample_store_locations.xlsx',
  );

export const downloadCodesSample = () =>
  saveSheet(
    [
      ['UniqueVoucherCodes'],
      ...Array.from({ length: 10 }, (_, i) => [`VOUCHER${String(i + 1).padStart(3, '0')}`]),
    ],
    'Voucher Codes',
    'sample_voucher_codes.xlsx',
  );
