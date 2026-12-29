import React from 'react';

/** Grid of categories to choose from. `items` are { id, label, picture }. */
export default function CategoryTiles({ items, onPick, testIdPrefix }) {
  return (
    <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
      {items.map(({ id, label, picture }) => (
        <button
          key={id}
          type="button"
          onClick={() => onPick(id)}
          data-testid={`${testIdPrefix}-${id}`}
          className="group flex flex-col overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white text-center hover:border-[#C64091] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C64091]"
        >
          <span
            aria-hidden
            className="grid h-[104px] w-full place-items-center overflow-hidden border-b border-[#E2E8F0] sm:h-[124px]"
          >
            {picture}
          </span>
          <span className="grid flex-1 place-items-center px-3 py-3 text-sm font-semibold leading-5 text-[#0F172A] group-hover:text-[#C64091]">
            {label}
          </span>
        </button>
      ))}
    </div>
  );
}
