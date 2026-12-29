import React from 'react';
import { useQuery } from '@tanstack/react-query';
import api from '../utils/api';
import {
  CINEMA_COLUMNS,
  HOARDING_COLUMNS,
  SCREEN_COLUMNS,
  getCinemaState,
  toCinemaRows,
  toHoardingRows,
  toScreenRows,
} from '../utils/screenSheets';
import { SheetRowsCard } from './ScreenSheet';

const DOOH_SUBCATEGORIES = [
  'led ooh', 'scala tv', 'led pillar', 'easel standee', 'ccd ads', 'residential screen',
  'corporate park screens', 'gym digital screens', 'mall digital media',
];

const SHEETS = {
  multiplex: { title: 'Multiplex Screens', columns: CINEMA_COLUMNS, getState: getCinemaState },
  dooh: { title: 'Digital Screens', columns: SCREEN_COLUMNS },
  hoarding: { title: 'Hoarding sites', columns: HOARDING_COLUMNS },
};

/** Which Excel sheet a listing is made from, or null when it has none. */
export function getSheetKind(product) {
  const category = String(product.mediaCategory || '').toLowerCase().trim();
  const subcategory = String(product.ProductSubCategoryName || '').toLowerCase().trim();
  if (category === 'multiplex' || product.MultiplexScreenId) return 'multiplex';
  if (category === 'hoarding') return 'hoarding';
  if (category === 'dooh' || product.DigitalAds_screen_id) return 'dooh';
  if (product.Hoarding_list_id) return 'hoarding';
  return DOOH_SUBCATEGORIES.includes(subcategory) ? 'dooh' : null;
}

const readScreens = (data) =>
  toScreenRows(data?.digitalAdsScreens ?? data?.screens ?? data?.DigitalAdsScreens?.digitalAdsScreens);

const readHoardings = (data) =>
  toHoardingRows(data?.hoardings_list ?? data?.HoardingLists?.hoardings_list);

const priceOf = (row) => Number(row.discountedPrice ?? row.DiscountedPrice) || 0;

async function loadSheet(product) {
  const id = product._id;
  const dooh = [
    product.DigitalAds_screen_id && [
      'dooh', `product/DigitalAdsScreenGetById/${product.DigitalAds_screen_id}`, readScreens,
    ],
    ['dooh', `product/get_digitalads_products/${id}`, readScreens],
  ];
  const hoarding = [
    product.Hoarding_list_id && [
      'hoarding', `product/HoardingListGetById/${product.Hoarding_list_id}`, readHoardings,
    ],
    ['hoarding', `product/get_hoarding_products/${id}`, readHoardings],
  ];
  // Some older listings were saved under the other kind, so that one is tried last.
  const sources = {
    multiplex: [
      ['multiplex', `product/MultiplexScreenGetById/${product.MultiplexScreenId || id}`, toCinemaRows],
    ],
    dooh: [...dooh, ...hoarding],
    hoarding: [...hoarding, ...dooh],
  }[getSheetKind(product)].filter(Boolean);

  let failure = null;
  for (const [kind, url, read] of sources) {
    try {
      const response = await api.get(url);
      const rows = read(response?.data?.data ?? response?.data);
      if (rows.length) return { kind, rows: rows.sort((a, b) => priceOf(a) - priceOf(b)) };
    } catch (error) {
      if (error?.response?.status !== 404) failure = error;
    }
  }
  if (failure) throw failure;
  return { kind: getSheetKind(product), rows: [] };
}

/** Every screen or site in the listing, cheapest first. */
export default function ListingScreens({ product, aside }) {
  const { data, isError } = useQuery({
    queryKey: ['listing-screens', product._id, product.updatedAt],
    queryFn: () => loadSheet(product),
    retry: false,
  });
  if (isError || data?.rows.length === 0) {
    return (
      <p role="status" className="rounded-xl border border-[#E2E8F0] bg-white p-4 text-sm text-[#334155]">
        {isError
          ? 'We could not load the screens in this listing. Please refresh the page.'
          : 'No screens or sites have been added to this listing yet.'}
      </p>
    );
  }
  if (!data) {
    return <div className="h-40 animate-pulse rounded-2xl border border-[#E2E8F0] bg-white" aria-hidden />;
  }
  return (
    <SheetRowsCard
      {...SHEETS[data.kind]}
      rows={data.rows}
      desc="Buyers choose from this list. The cheapest is shown first."
      aside={aside}
    />
  );
}
