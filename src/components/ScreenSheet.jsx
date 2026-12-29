import React, { useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  Download,
  FileSpreadsheet,
  Loader2,
  Table2,
  Upload,
} from 'lucide-react';
import coins from '../assets/stack-of-coins.svg';
import { cn } from '../lib/utils';
import { formatAmount } from '../utils/listingCardPrice';
import { FormCard, OUTLINE_BUTTON, PRIMARY_BUTTON } from './ListingFormParts';
import { Button } from './ui/button';
import { Label } from './ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';

const ALL_STATES = '__all_states__';
const PAGE_SIZE = 10;

const toPrice = (value) => {
  const n = Number(String(value ?? '').replace(/,/g, '').trim());
  return Number.isFinite(n) && n > 0 ? n : null;
};

/** A listing made from a sheet is sold at the lowest price of each column. */
export function getLowestPrices(rows, mrpKey, offerKey) {
  const lowest = (key) => {
    const prices = rows.map((row) => toPrice(row[key])).filter(Boolean);
    return prices.length ? Math.min(...prices) : null;
  };
  return { mrp: lowest(mrpKey), offer: lowest(offerKey) };
}

export const toCardPricing = ({ mrp, offer }) => ({
  price: offer || mrp || 0,
  discountPercent: mrp && offer && offer < mrp ? Math.round(((mrp - offer) / mrp) * 100) : 0,
});

const StepNumber = ({ children }) => (
  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#C64091] text-xs font-bold text-white">
    {children}
  </span>
);

/** Download the template, then upload the filled file. `noun` is e.g. "screens". */
export function SheetUploadCard({
  title,
  desc,
  templateUrl,
  note,
  noun,
  count,
  fileName,
  isUploading,
  isLocked,
  lockedText,
  onFile,
}) {
  const inputRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);
  const isDone = count > 0 && !isUploading;
  const isDisabled = isUploading || isLocked;

  const take = (file) => {
    if (file && !isDisabled) onFile(file);
  };

  return (
    <FormCard icon={FileSpreadsheet} title={title} desc={desc}>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="flex flex-col items-start gap-3 rounded-xl border border-[#E2E8F0] p-4">
          <p className="flex items-center gap-2 text-sm font-semibold text-[#0F172A]">
            <StepNumber>1</StepNumber> Download template
          </p>
          <p className="text-[13px] leading-5 text-[#334155]">{note}</p>
          <Button asChild variant="outline" className={cn(OUTLINE_BUTTON, 'mt-auto w-full')}>
            <a href={templateUrl} target="_blank" rel="noopener noreferrer">
              <Download className="mr-2 h-4 w-4" aria-hidden />
              Download template
            </a>
          </Button>
        </div>

        <div
          data-testid="sheet-drop"
          onDragOver={(e) => {
            e.preventDefault();
            if (!isDisabled) setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            take(e.dataTransfer.files?.[0]);
          }}
          className={cn(
            'flex flex-col items-start gap-3 rounded-xl border p-4',
            isDragging && 'border-[#C64091] bg-[#FCE7F3]',
            !isDragging && isDone && 'border-[#BBF7D0] bg-[#F0FDF4]',
            !isDragging && !isDone && 'border-dashed border-[#C64091] bg-[#FEF7FC]',
          )}
        >
          <p className="flex items-center gap-2 text-sm font-semibold text-[#0F172A]">
            <StepNumber>2</StepNumber> Upload Excel
          </p>
          <p
            role="status"
            className="flex min-w-0 max-w-full items-start gap-2 text-[13px] leading-5 text-[#334155]"
          >
            {isUploading && (
              <>
                <Loader2 className="mt-0.5 h-4 w-4 shrink-0 animate-spin text-[#C64091]" aria-hidden />
                Reading your file…
              </>
            )}
            {isDone && (
              <>
                <CircleCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D]" aria-hidden />
                <span className="min-w-0 break-words">
                  <b className="font-semibold text-[#15803D]">
                    {count} {noun} added
                  </b>
                  {fileName && <span className="block break-all">{fileName}</span>}
                </span>
              </>
            )}
            {!isUploading &&
              !isDone &&
              (isLocked ? lockedText : 'Fill in the template, then drop it here or choose the file.')}
          </p>
          <input
            ref={inputRef}
            type="file"
            accept=".xlsx,.xls"
            aria-label="Excel file"
            className="hidden"
            onChange={(e) => {
              take(e.target.files?.[0]);
              // So that choosing the same file again still counts as a change.
              e.target.value = '';
            }}
          />
          <Button
            type="button"
            variant={isDone ? 'outline' : 'default'}
            disabled={isDisabled}
            onClick={() => inputRef.current?.click()}
            className={cn(isDone ? OUTLINE_BUTTON : PRIMARY_BUTTON, 'mt-auto w-full')}
          >
            <Upload className="mr-2 h-4 w-4" aria-hidden />
            {isDone ? 'Change File' : 'Upload Excel'}
          </Button>
        </div>
      </div>
    </FormCard>
  );
}

const PriceBox = ({ label, amount }) => (
  <div className="min-w-0 flex-1 basis-36">
    <p className="text-[13px] text-[#334155]">{label}</p>
    <p className="mt-0.5 flex items-center gap-1.5 text-xl font-bold text-[#0F172A]">
      {amount ? (
        <>
          <img src={coins} alt="Trade credits" className="h-5 w-5" />
          {formatAmount(amount)}
        </>
      ) : (
        <span className="text-sm font-semibold text-[#B91C1C]">Not in the file</span>
      )}
    </p>
  </div>
);

const Cell = ({ column, row }) => {
  const value = row[column.field];
  if (column.isMoney) return toPrice(value) ? formatAmount(toPrice(value)) : '—';
  return value === undefined || value === null || value === '' ? '—' : String(value);
};

/** `columns`: { field, label, isMoney, isMain }. `getState(row)` is what the filter uses. */
export function SheetRowsCard({
  title,
  rows,
  columns,
  prices,
  desc = 'This is what we read from your file.',
  aside,
  getState = (row) => String(row.state ?? '').trim(),
}) {
  const [state, setState] = useState(ALL_STATES);
  const [page, setPage] = useState(0);

  const states = [...new Set(rows.map(getState).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b),
  );
  const activeState = states.includes(state) ? state : ALL_STATES;
  const shown = activeState === ALL_STATES ? rows : rows.filter((row) => getState(row) === activeState);
  const lastPage = Math.max(0, Math.ceil(shown.length / PAGE_SIZE) - 1);
  const current = Math.min(page, lastPage);
  const start = current * PAGE_SIZE;

  return (
    <FormCard
      icon={Table2}
      title={
        <>
          {title} ({shown.length})
        </>
      }
      desc={desc}
      aside={aside}
    >
      {prices && (
        <div className="rounded-xl border border-[#F3C6E0] bg-[#FEF7FC] p-4">
          <p className="text-sm font-semibold text-[#A03375]">Listing price</p>
          <div className="mt-2 flex flex-wrap gap-4">
            <PriceBox label="MRP" amount={prices.mrp} />
            <PriceBox label="Discounted MRP" amount={prices.offer} />
          </div>
          <p className="mt-3 text-[13px] leading-5 text-[#334155]">
            MRP and discounted listing prices are taken as the lowest value in each column across
            all Excel rows.
          </p>
        </div>
      )}

      {states.length > 1 && (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-2 sm:max-w-[280px]">
          <Label htmlFor="sheet-state">Filter by State</Label>
          <Select
            value={activeState}
            onValueChange={(value) => {
              if (!value) return;
              setState(value);
              setPage(0);
            }}
          >
            <SelectTrigger id="sheet-state">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_STATES}>All States</SelectItem>
              {states.map((name) => (
                <SelectItem key={name} value={name}>
                  {name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-[#E2E8F0]">
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={title}>
          <table className="w-full border-collapse text-left text-[13px] text-[#334155]">
            <thead>
              <tr className="border-b border-[#E2E8F0]">
                {columns.map((column) => (
                  <th
                    key={column.field}
                    scope="col"
                    className={cn(
                      'whitespace-nowrap px-3 py-3 font-semibold text-[#0F172A]',
                      column.isMoney && 'text-right',
                    )}
                  >
                    {column.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {shown.slice(start, start + PAGE_SIZE).map((row, index) => (
                <tr
                  key={row.id ?? start + index}
                  className="border-b border-[#E2E8F0] last:border-b-0 hover:bg-[#FEF7FC]"
                >
                  {columns.map((column) => (
                    <td
                      key={column.field}
                      className={cn(
                        'px-3 py-2.5 align-top',
                        column.isMoney && 'whitespace-nowrap text-right font-semibold text-[#0F172A]',
                        column.isMain && 'min-w-[180px] font-semibold text-[#0F172A]',
                      )}
                    >
                      <Cell column={column} row={row} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {lastPage > 0 && (
          <div className="flex items-center justify-between gap-3 border-t border-[#E2E8F0] px-3 py-2">
            <p className="text-[13px] text-[#334155]">
              {start + 1} to {Math.min(start + PAGE_SIZE, shown.length)} of {shown.length}
            </p>
            <div className="flex gap-2">
              {[
                ['Previous rows', ChevronLeft, current - 1],
                ['Next rows', ChevronRight, current + 1],
              ].map(([label, Icon, target]) => (
                <button
                  key={label}
                  type="button"
                  aria-label={label}
                  disabled={target < 0 || target > lastPage}
                  onClick={() => setPage(target)}
                  className="grid h-9 w-9 place-items-center rounded-lg border border-[#E2E8F0] text-[#0F172A] enabled:hover:border-[#C64091] enabled:hover:text-[#C64091] disabled:opacity-40"
                >
                  <Icon className="h-4 w-4" aria-hidden />
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </FormCard>
  );
}

export const isExcelFile = (file) => /\.xlsx?$/i.test(file.name);
