import React from 'react';

/** Label and value pairs. Rows without a value are left out. */
export function FactGrid({ rows, className = 'grid-cols-1 min-[360px]:grid-cols-2 md:grid-cols-3' }) {
  const shown = rows.filter(([, value]) => value != null && String(value).trim() !== '');
  if (shown.length === 0) return null;
  return (
    <dl className={`grid gap-x-6 gap-y-4 ${className}`}>
      {shown.map(([label, value]) => (
        <div key={label} className="min-w-0">
          <dt className="text-[13px] text-[#334155]">{label}</dt>
          <dd className="mt-0.5 break-words text-sm font-semibold text-[#0F172A]">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** A small heading with its content, used inside a card. */
export function FactSection({ title, children }) {
  return (
    <section className="grid grid-cols-[minmax(0,1fr)] gap-3 border-t border-[#E2E8F0] pt-4 first:border-t-0 first:pt-0">
      <h3 className="font-[Inter] text-sm font-semibold text-[#0F172A]">{title}</h3>
      {children}
    </section>
  );
}
