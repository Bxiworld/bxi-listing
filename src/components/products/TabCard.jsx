import React from 'react';
import { cn } from '../../lib/utils';
import {
  CheckCircle2,
  FileEdit,
  Clock,
  XCircle,
  Archive,
  Layers
} from 'lucide-react';

const tabStyles = {
  'Live': { Icon: CheckCircle2, color: '#059669' },
  'In Draft': { Icon: FileEdit, color: '#D97706' },
  'Admin Review': { Icon: Clock, color: '#2563EB' },
  'Delist': { Icon: Archive, color: '#334155' },
  'Rejected': { Icon: XCircle, color: '#DC2626' },
  'All': { Icon: Layers, color: '#C64091' },
};

const tabName = (tab) => (tab === 'Delist' ? 'Delisted' : tab);

/** Heading above the list: "Live Products", "Delisted Media"… */
export const getTabLabel = (tab, isMedia = false) =>
  `${tabName(tab)} ${isMedia ? 'Media' : 'Products'}`;

export const TabCard = ({
  tab,
  count = 0,
  isActive,
  onClick,
  isMedia = false
}) => {
  const { Icon, color } = tabStyles[tab] || tabStyles.All;

  return (
    <button
      type="button"
      aria-pressed={isActive}
      className={cn(
        'flex w-full items-center gap-3 rounded-xl border p-3 text-left sm:p-4',
        'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C64091]',
        isActive ? 'border-[#C64091] bg-[#FEF7FC]' : 'border-[#E2E8F0] bg-white hover:border-[#C64091]'
      )}
      onClick={onClick}
      data-testid={`tab-card-${tab.toLowerCase().replace(' ', '-')}`}
    >
      <span
        className="grid h-10 w-10 shrink-0 place-items-center rounded-lg sm:h-11 sm:w-11"
        style={{ backgroundColor: `${color}14` }}
      >
        <Icon className="h-5 w-5" style={{ color }} />
      </span>
      <span className="min-w-0">
        <span className="block text-[22px] font-bold leading-7 text-[#0F172A]">{count}</span>
        <span className={cn('block text-[13px] leading-[18px]', isActive ? 'font-semibold text-[#A03375]' : 'font-medium text-[#334155]')}>
          {/* The short name fits on one line at every size. */}
          {tab === 'All' ? getTabLabel(tab, isMedia) : tabName(tab)}
        </span>
      </span>
    </button>
  );
};

export default TabCard;
