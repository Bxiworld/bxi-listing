/**
 * Price shown on a listing card. Same rules as the marketplace card in
 * bxi-dashboard (utils/marketplaceListingPricing.js), so a seller sees the
 * price buyers see. Change both together.
 */
import { isMediaListing } from './listingProductFields';

const toAmount = (value) => {
  const n = Number(String(value ?? '').replace(/[,%]/g, '').trim());
  return Number.isFinite(n) ? n : 0;
};

const firstPositive = (rows, keys) => {
  for (const row of rows) {
    for (const key of keys) {
      const n = toAmount(row[key]);
      if (n > 0) return n;
    }
  }
  return 0;
};

export function getListingCardPrice(product = {}) {
  const isMedia = isMediaListing(product);
  const media = product.mediaVariation && {
    ...product.mediaVariation,
    ...product.mediaVariation.mediaVariation,
  };
  const variations = Array.isArray(product.ProductsVariantions) ? product.ProductsVariantions : [];
  const rows = [...(isMedia ? [media, ...variations] : [...variations, media]), product].filter(Boolean);

  const discounted = firstPositive(rows, ['DiscountedPrice', 'discountedPrice']);
  const regular = firstPositive(rows, [
    'PricePerUnit', 'pricePerUnit', 'MRP', 'mrp', 'ProductPrice', 'productPrice',
  ]);
  const price = discounted || regular;

  return {
    price,
    regularPrice: regular || price,
    discountPercent: price < regular ? Math.round(((regular - price) / regular) * 100) : 0,
    isMedia,
    isOutOfStock:
      !isMedia &&
      variations.length > 0 &&
      variations.every(
        (v) =>
          Number(v?.MaxOrderQuantity) === 0 ||
          Number(v?.MaxOrderQuantity) < Number(v?.MinOrderQuantity)
      ),
    variantCount: variations.length,
  };
}

const inr = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 });
export const formatAmount = (value) => inr.format(value);
