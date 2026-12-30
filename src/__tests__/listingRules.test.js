import { canListProducts } from '../utils/memberAccess';
import { getSheetFileProblem, parseStoreLocations, readWorkbook } from '../utils/voucherSheets';
import { toWebLink } from '../utils/webLink';
import * as XLSX from 'xlsx';

test.each([
  ['www.brand.com', 'https://www.brand.com/'],
  ['https://brand.com/a?b=1', 'https://brand.com/a?b=1'],
  ['javascript:alert(1)', ''],
  ['data:text/html,x', ''],
  ['not a link', ''],
  [null, ''],
])('website link %s', (value, expected) => {
  expect(toWebLink(value)).toBe(expected);
});

test('who may list products', () => {
  expect(canListProducts(null)).toBe(false);
  expect(canListProducts({ superAdmin: true })).toBe(true);
  expect(canListProducts({ isAdminContext: true })).toBe(true);
  expect(canListProducts({ rightsarray: { PAGES: ['LIST_PRODUCTS'] } })).toBe(true);
  expect(canListProducts({ rightsarray: { PAGES: ['WALLET'] } })).toBe(false);
});

test('only Excel files up to 10MB are read', () => {
  expect(getSheetFileProblem({ name: 'stores.XLSX', size: 10 })).toBe('');
  expect(getSheetFileProblem({ name: 'stores.csv', size: 10 })).toMatch(/Excel/);
  expect(getSheetFileProblem({ name: 'stores.xlsx', size: 11 * 1024 * 1024 })).toMatch(/10MB/);
});

test('an uploaded store list is read', async () => {
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(
    book,
    XLSX.utils.json_to_sheet([{ Address: 'MG Road', City: 'Pune', State: 'Maharashtra', Pincode: 411001 }]),
    'Stores',
  );
  const bytes = XLSX.write(book, { type: 'array', bookType: 'xlsx' });
  const workbook = await readWorkbook({ arrayBuffer: async () => bytes });
  const rows = parseStoreLocations(workbook);
  expect(rows).toHaveLength(1);
  expect(JSON.stringify(rows[0])).toContain('Pune');
});
