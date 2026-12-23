import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, Pencil, Trash2, RotateCcw, Archive } from 'lucide-react';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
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
import bxitoken from '../../assets/bxi-token.svg';

const statusConfig = {
  'Approved': { label: 'Live', className: 'live', color: 'bg-emerald-100 text-emerald-700' },
  'Live': { label: 'Live', className: 'live', color: 'bg-emerald-100 text-emerald-700' },
  'In Draft': { label: 'Draft', className: 'draft', color: 'bg-amber-100 text-amber-700' },
  'Draft': { label: 'Draft', className: 'draft', color: 'bg-amber-100 text-amber-700' },
  'In Review': { label: 'In Review', className: 'pending', color: 'bg-blue-100 text-blue-700' },
  'indraft': { label: 'In Review', className: 'pending', color: 'bg-blue-100 text-blue-700' },
  'Indraft': { label: 'In Review', className: 'pending', color: 'bg-blue-100 text-blue-700' },
  'pendingapproval': { label: 'Admin Review', className: 'pending', color: 'bg-blue-100 text-blue-700' },
  'Pending': { label: 'Admin Review', className: 'pending', color: 'bg-blue-100 text-blue-700' },
  'Review': { label: 'Changes needed', className: 'pending', color: 'bg-amber-100 text-amber-800' },
  'Rejected': { label: 'Rejected', className: 'rejected', color: 'bg-red-100 text-red-700' },
  'delist': { label: 'Delisted', className: 'delist', color: 'bg-gray-100 text-gray-600' },
  'Delist': { label: 'Delisted', className: 'delist', color: 'bg-gray-100 text-gray-600' },
  'Expiry': { label: 'Expired', className: 'delist', color: 'bg-gray-100 text-gray-600' },
};

const defaultImage = 'https://bxi-icons.sfo3.cdn.digitaloceanspaces.com/brandWorldLogoWithBG.png';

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
        className: 'bg-gray-50 border-gray-200 text-gray-800',
      };
    case 'Delist':
      return product.DelistedBy === 'admin'
        ? {
            title: 'Delisted by BXI',
            text: 'Please contact BXI support to list it again.',
            className: 'bg-gray-50 border-gray-200 text-gray-800',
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

  const {
    _id,
    ProductName,
    ProductUploadStatus,
    ProductImages,
    VoucherImages,
    ProductsVariantions,
    reviewReasonNavigation,
  } = product || {};

  const voucherRow = isVoucherListing(product);
  // Prefer voucher artwork on voucher rows when both image fields are present.
  const imageUrl = voucherRow
    ? VoucherImages?.[0]?.url || ProductImages?.[0]?.url || defaultImage
    : ProductImages?.[0]?.url || VoucherImages?.[0]?.url || defaultImage;

  // Get price
  const price = ProductsVariantions?.[0]?.DiscountedPrice || ProductsVariantions?.[0]?.PricePerUnit;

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
    <div className="product-card fade-in" data-testid={`product-card-${_id}`}>
      {/* Image */}
      <div className="relative overflow-hidden group">
        <img
          src={imageUrl}
          alt={ProductName || 'Product'}
          className="product-card-image group-hover:scale-105 transition-transform duration-300"
          style={{ objectPosition: voucherRow ? 'center bottom' : 'center' }}
          onError={(e) => {
            e.target.src = defaultImage;
          }}
        />
        {voucherRow && (
          <div className="absolute right-3 top-3">
            <Badge className="bg-[#C64091] text-white text-xs">
              Voucher
            </Badge>
          </div>
        )}
        {tabType === 'Live' && pendingAdminChange && onReviewPendingChange ? (
          <button
            type="button"
            onClick={() => onReviewPendingChange(product, pendingAdminChange)}
            className="absolute top-3 right-3 inline-flex items-center justify-center rounded-full border border-[#C64091]/30 bg-white/95 p-2 text-[#C64091] shadow-sm transition hover:bg-[#FFF5FB]"
            title="Review admin suggested changes"
            data-testid={`pending-admin-change-btn-${_id}`}
          >
            <Pencil className="w-4 h-4" />
          </button>
        ) : null}
      </div>

      {/* Content */}
      <div className="product-card-content">
        <h3 className="product-card-name" title={ProductName}>
          {ProductName || 'Untitled Product'}
        </h3>

        <p className="product-card-category">
          {subcategoryLabel || categoryLabel || getListingType(product) || 'Uncategorized'}
        </p>

        {price && (
          <p className="product-card-price flex items-center">
            <img src={bxitoken} alt="BXI Token" className="w-5 h-5 mr-1" />
            {price.toLocaleString('en-IN')}
          </p>
        )}

        {tabType === 'All' && (
          <Badge className={cn('product-card-status', status.color)}>
            {status.label}
          </Badge>
        )}

        {/* Actions */}
        {showActions && (
          <div className="product-card-actions">
            <Button
              variant="outline"
              size="sm"
              onClick={handleView}
              className="flex-1 text-xs"
              data-testid={`view-btn-${_id}`}
            >
              <Eye className="w-3 h-3 mr-1" />
              View
            </Button>

            {showDelistButton && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleDelist}
                className="flex-1 text-xs text-orange-600 border-orange-200 hover:bg-orange-50"
                data-testid={`delist-btn-${_id}`}
              >
                <Archive className="w-3 h-3 mr-1" />
                Delist
              </Button>
            )}

            {showEditButton && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleEdit}
                className="flex-1 text-xs"
                data-testid={`edit-btn-${_id}`}
              >
                <Pencil className="w-3 h-3 mr-1" />
                Edit
              </Button>
            )}

            {showRelistButton && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleRelist}
                className="flex-1 text-xs text-[#C64091] border-[#C64091] hover:bg-[#FCE7F3]"
                data-testid={`relist-btn-${_id}`}
              >
                <RotateCcw className="w-3 h-3 mr-1" />
                Relist
              </Button>
            )}

            {(tabType === 'Draft' || tabType === 'In Draft' || tabType === 'Rejected') && onDelete && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleDelete}
                className="text-xs text-red-600 border-red-200 hover:bg-red-50"
                data-testid={`delete-btn-${_id}`}
              >
                <Trash2 className="w-3 h-3" />
              </Button>
            )}
          </div>
        )}

        {statusNote && (
          <div
            className={cn('mt-4 p-3 rounded-lg border', statusNote.className)}
            data-testid={`status-note-${_id}`}
          >
            <h4 className="text-sm font-semibold mb-1">{statusNote.title}</h4>
            <p className="text-sm whitespace-pre-line break-words">{statusNote.text}</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default ProductCard;
