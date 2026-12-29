import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, Pencil, Trash2, RotateCcw, Archive } from 'lucide-react';
import { Button } from '../ui/button';
import { cn } from '../../lib/utils';
import { resolveSellerHubRoute } from '../../utils/sellerHubNavigation';
import {
  getListingType,
  getProductType,
  getProductCategoryName,
  getProductSubCategoryName,
  getVoucherVertical,
  isVoucherListing,
} from '../../utils/listingProductFields';
import { formatAmount, getListingCardPrice } from '../../utils/listingCardPrice';
import coins from '../../assets/stack-of-coins.svg';

const statusConfig = {
  'Approved': { label: 'Live', color: 'bg-emerald-100 text-emerald-700' },
  'Live': { label: 'Live', color: 'bg-emerald-100 text-emerald-700' },
  'In Draft': { label: 'Draft', color: 'bg-amber-100 text-amber-700' },
  'Draft': { label: 'Draft', color: 'bg-amber-100 text-amber-700' },
  'In Review': { label: 'In Review', color: 'bg-blue-100 text-blue-700' },
  'indraft': { label: 'In Review', color: 'bg-blue-100 text-blue-700' },
  'Indraft': { label: 'In Review', color: 'bg-blue-100 text-blue-700' },
  'pendingapproval': { label: 'Admin Review', color: 'bg-blue-100 text-blue-700' },
  'Pending': { label: 'Admin Review', color: 'bg-blue-100 text-blue-700' },
  'Review': { label: 'Changes needed', color: 'bg-amber-100 text-amber-800' },
  'Rejected': { label: 'Rejected', color: 'bg-red-100 text-red-700' },
  'delist': { label: 'Delisted', color: 'bg-[#EEF4FB] text-[#334155]' },
  'Delist': { label: 'Delisted', color: 'bg-[#EEF4FB] text-[#334155]' },
  'Expiry': { label: 'Expired', color: 'bg-[#EEF4FB] text-[#334155]' },
};

const CHIP = 'rounded-md px-1.5 text-[11px] font-semibold leading-[18px]';
const ACTION = 'h-8 min-w-0 flex-1 gap-1 border-[#E2E8F0] px-1.5 text-xs shadow-none [&_svg]:size-3.5';

const isLiveListingStatus = (uploadStatus) => {
  const status = String(uploadStatus || '').trim();
  return status === 'Approved' || status === 'Live';
};

const isDelistedListingStatus = (uploadStatus) =>
  String(uploadStatus || '').trim().toLowerCase() === 'delist';

/** What BXI said about this listing, or why it is off the marketplace. */
const getStatusNote = (product) => {
  const status = String(product?.ProductUploadStatus || '').trim();
  switch (status) {
    case 'Rejected':
      return {
        title: 'Why BXI rejected it',
        text: product.rejectionReason || 'No reason was given. Please contact BXI support.',
        className: 'bg-red-50 border-red-200 text-red-900',
      };
    case 'Review':
      return {
        title: 'BXI asked for changes',
        text: product.reviewReason || 'No details were given. Please contact BXI support.',
        className: 'bg-amber-50 border-amber-200 text-amber-900',
      };
    case 'Expiry':
      return {
        title: 'Listing period ended',
        text: 'Edit this listing and submit it again to sell it.',
        className: 'bg-white border-[#E2E8F0] text-[#334155]',
      };
    case 'Delist':
      return product.DelistedBy === 'admin'
        ? {
            title: 'Delisted by BXI',
            text: 'Please contact BXI support to list it again.',
            className: 'bg-white border-[#E2E8F0] text-[#334155]',
          }
        : null;
    default:
      return null;
  }
};

export const ProductCard = ({
  product,
  companyType = 'Others',
  onDelete,
  onRelist,
  onDelist,
  pendingAdminChange,
  onReviewPendingChange,
  showActions = true,
  isAdmin = false,
  tabType = 'Live'
}) => {
  const navigate = useNavigate();
  const [imageFailed, setImageFailed] = useState(false);

  const {
    _id,
    ProductName,
    ProductUploadStatus,
    ProductImages,
    VoucherImages,
    reviewReasonNavigation,
  } = product || {};

  const voucherRow = isVoucherListing(product);
  // Prefer voucher artwork on voucher rows when both image fields are present.
  const imageUrl = voucherRow
    ? VoucherImages?.[0]?.url || ProductImages?.[0]?.url
    : ProductImages?.[0]?.url || VoucherImages?.[0]?.url;

  const { price, regularPrice, discountPercent, isMedia, isOutOfStock, variantCount } =
    getListingCardPrice(product);

  // Get status config
  const status = statusConfig[ProductUploadStatus] || statusConfig['Draft'];

  const categoryLabel = voucherRow
    ? getVoucherVertical(product)
    : getProductCategoryName(product) || getProductType(product);
  const subcategoryLabel = getProductSubCategoryName(product);

  // Handle View
  const handleView = () => {
    const path = resolveSellerHubRoute({
      product,
      companyType,
      action: 'view',
    });
    void navigate(path);
  };

  // Handle Edit
  const handleEdit = () => {
    const path = resolveSellerHubRoute({
      product,
      companyType,
      action: 'edit',
      reviewReasonNavigation,
    });
    void navigate(path);
  };

  // Handle Delete
  const handleDelete = () => {
    if (onDelete) {
      onDelete(product);
    }
  };

  // Handle Relist
  const handleRelist = () => {
    if (onRelist) {
      onRelist(product);
    }
  };

  // Handle Delist
  const handleDelist = () => {
    if (onDelist) {
      onDelist(product);
    }
  };

  const showDelistButton =
    Boolean(onDelist) &&
    (tabType === 'Live' || (tabType === 'All' && isLiveListingStatus(ProductUploadStatus)));
  const showRelistButton =
    Boolean(onRelist) &&
    isDelistedListingStatus(ProductUploadStatus) &&
    (isAdmin || product?.DelistedBy !== 'admin') &&
    (tabType === 'Delist' || tabType === 'All');
  const showEditButton =
    !isDelistedListingStatus(ProductUploadStatus) && !showDelistButton;
  const statusNote = getStatusNote(product);

  return (
    <div
      className="fade-in flex h-full min-w-0 flex-col overflow-hidden rounded-xl border border-[#E2E8F0] bg-white hover:border-[#BFD3EA]"
      data-testid={`product-card-${_id}`}
    >
      {/* Image */}
      <div className="relative h-[150px] shrink-0 border-b border-[#E2E8F0] bg-white">
        {imageUrl && !imageFailed ? (
          <img
            src={imageUrl}
            alt={ProductName || 'Product'}
            loading="lazy"
            className="block h-full w-full object-contain"
            onError={() => setImageFailed(true)}
          />
        ) : (
          <div className="grid h-full place-items-center text-xs text-[#334155]">No image</div>
        )}
        <div className="absolute left-2 top-2 flex flex-col items-start gap-1">
          {tabType === 'All' && <span className={cn(CHIP, status.color)}>{status.label}</span>}
          {voucherRow && <span className={cn(CHIP, 'bg-[#C64091] text-white')}>Voucher</span>}
          {isOutOfStock && isLiveListingStatus(ProductUploadStatus) && (
            <span className={cn(CHIP, 'bg-[#FEF2F2] text-[#B91C1C]')}>Out of stock</span>
          )}
        </div>
        {tabType === 'Live' && pendingAdminChange && onReviewPendingChange ? (
          <button
            type="button"
            onClick={() => onReviewPendingChange(product, pendingAdminChange)}
            className="absolute right-2 top-2 inline-flex items-center justify-center rounded-full border border-[#C64091] bg-white p-2 text-[#C64091] hover:bg-[#FEF7FC]"
            title="Review admin suggested changes"
            aria-label="Review admin suggested changes"
            data-testid={`pending-admin-change-btn-${_id}`}
          >
            <Pencil className="w-4 h-4" />
          </button>
        ) : null}
      </div>

      {/* Content */}
      <div className="flex min-w-0 flex-1 flex-col gap-0.5 px-3 pb-3 pt-2.5">
        <p className="truncate text-[11.5px] font-medium leading-4 text-[#334155]">
          {subcategoryLabel || categoryLabel || getListingType(product) || 'Uncategorized'}
        </p>

        {/* Two lines are always kept free so the cards in a row line up. */}
        <h3
          className="line-clamp-2 min-h-[2.7em] break-words font-[Inter] text-[13px] font-medium leading-[1.35] text-[#0F172A]"
          title={ProductName}
        >
          {ProductName || 'Untitled Product'}
        </h3>

        <div className="mt-auto min-h-[44px] pt-1.5 text-[11.5px] leading-4 text-[#334155]">
          {price > 0 ? (
            <>
              <p className="flex h-[22px] flex-wrap items-center gap-x-1.5 overflow-hidden whitespace-nowrap leading-[22px]">
                <span className="flex items-center gap-1 text-base font-bold tabular-nums tracking-[-0.01em] text-[#0F172A]">
                  <img src={coins} alt="Trade credits" className="w-[15px]" />
                  {formatAmount(price)}
                </span>
                {voucherRow && variantCount > 1 && <span>onwards</span>}
                {discountPercent > 0 && (
                  <span className={cn(CHIP, 'bg-[#F0FDF4] text-[#15803D]')}>{discountPercent}% off</span>
                )}
              </p>
              <p className="tabular-nums">
                {discountPercent > 0 ? (
                  <>MRP <span className="line-through">{formatAmount(regularPrice)}</span></>
                ) : isMedia ? '+ GST' : 'Incl. GST'}
              </p>
            </>
          ) : (
            <p>No price added</p>
          )}
        </div>

        {/* Actions */}
        {showActions && (
          <div className="mt-2.5 flex gap-1.5">
            <Button
              variant="outline"
              size="sm"
              onClick={handleView}
              className={ACTION}
              data-testid={`view-btn-${_id}`}
            >
              <Eye />
              View
            </Button>

            {showDelistButton && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleDelist}
                className={cn(ACTION, 'text-orange-700 hover:bg-orange-50')}
                data-testid={`delist-btn-${_id}`}
              >
                <Archive />
                Delist
              </Button>
            )}

            {showEditButton && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleEdit}
                className={ACTION}
                data-testid={`edit-btn-${_id}`}
              >
                <Pencil />
                Edit
              </Button>
            )}

            {showRelistButton && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleRelist}
                className={cn(ACTION, 'border-[#C64091] text-[#C64091] hover:bg-[#FCE7F3]')}
                data-testid={`relist-btn-${_id}`}
              >
                <RotateCcw />
                Relist
              </Button>
            )}

            {(tabType === 'Draft' || tabType === 'In Draft' || tabType === 'Rejected') && onDelete && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleDelete}
                aria-label="Delete"
                className="h-8 w-8 shrink-0 border-[#E2E8F0] p-0 text-red-600 shadow-none hover:bg-red-50"
                data-testid={`delete-btn-${_id}`}
              >
                <Trash2 />
              </Button>
            )}
          </div>
        )}

        {statusNote && (
          <div
            className={cn('mt-2.5 rounded-lg border p-2.5', statusNote.className)}
            data-testid={`status-note-${_id}`}
          >
            <h4 className="mb-0.5 font-[Inter] text-xs font-semibold">{statusNote.title}</h4>
            <p className="text-xs whitespace-pre-line break-words">{statusNote.text}</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default ProductCard;
